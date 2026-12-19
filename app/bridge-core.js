const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { WebSocketServer } = require("ws");
const { characterThemes, themes, normalizeTheme } = require("./providers");

const DEFAULT_PORT = 3847;
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 32 * 1024;
const ALLOWED_POWER = new Set(["on", "off", "show", "hide", "restart"]);
const ALLOWED_VOICE = new Set(["start", "stop", "toggle"]);
const ALLOWED_QUICK = new Set([
  "play_pause",
  "vol_up",
  "vol_down",
  "mute",
  "next_track",
  "prev_track",
  "open_youtube",
  "youtube_search",
  "screenshot",
  "pulse",
  "release_gravity",
]);

function randomHex(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}

function randomPin() {
  return String(crypto.randomInt(100000, 1000000));
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ""), "utf8");
  const right = Buffer.from(String(b || ""), "utf8");
  const len = Math.max(left.length, right.length, 1);
  const padL = Buffer.alloc(len);
  const padR = Buffer.alloc(len);
  left.copy(padL);
  right.copy(padR);
  return left.length === right.length && crypto.timingSafeEqual(padL, padR);
}

function loadOrCreateBridgeConfig(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  let existing = null;
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(
        fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""),
      );
      if (parsed && typeof parsed === "object") existing = parsed;
    }
  } catch {}
  const next = {
    secret:
      typeof existing?.secret === "string" && existing.secret.length >= 32
        ? existing.secret
        : randomHex(32),
    internalSecret:
      typeof existing?.internalSecret === "string" &&
      existing.internalSecret.length >= 32
        ? existing.internalSecret
        : randomHex(32),
    pairToken:
      typeof existing?.pairToken === "string" && existing.pairToken.length >= 24
        ? existing.pairToken
        : randomHex(24),
    pin:
      typeof existing?.pin === "string" && /^\d{6}$/.test(existing.pin)
        ? existing.pin
        : randomPin(),
    port:
      Number.isInteger(existing?.port) &&
      existing.port >= 1024 &&
      existing.port <= 65535
        ? existing.port
        : DEFAULT_PORT,
    enabled: existing?.enabled !== false,
  };
  if (
    !existing ||
    existing.secret !== next.secret ||
    existing.internalSecret !== next.internalSecret ||
    existing.pairToken !== next.pairToken ||
    existing.pin !== next.pin
  ) {
    fs.writeFileSync(filePath, JSON.stringify(next, null, 2), { mode: 0o600 });
  }
  return next;
}

const WEAK_PINS = new Set(["123456", "654321", "012345", "543210"]);

function validateCustomPin(raw) {
  const pin = String(raw || "").trim();
  if (!/^\d{6}$/.test(pin)) throw Error("Enter a valid 6-digit numeric PIN.");
  if (/^(\d)\1{5}$/.test(pin) || WEAK_PINS.has(pin)) {
    throw Error(
      "Choose a stronger 6-digit PIN (000000 or 123456 are blocked on public tunnels).",
    );
  }
  return pin;
}

function rotateBridgePair(filePath, customPin) {
  const current = loadOrCreateBridgeConfig(filePath);
  const pin =
    customPin !== undefined && String(customPin).trim() !== ""
      ? validateCustomPin(customPin)
      : randomPin();
  const next = {
    ...current,
    secret: randomHex(32),
    pairToken: randomHex(24),
    pin,
  };
  fs.writeFileSync(filePath, JSON.stringify(next, null, 2), { mode: 0o600 });
  return next;
}

function signSession(secret, ttlMs = SESSION_TTL_MS, now = Date.now()) {
  const exp = String(now + ttlMs);
  const sig = crypto.createHmac("sha256", secret).update(exp).digest("hex");
  return `${exp}.${sig}`;
}

function verifySession(secret, token, now = Date.now()) {
  if (typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [expStr, sig] = parts;
  if (!/^\d+$/.test(expStr)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= now) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(expStr)
    .digest("hex");
  return safeEqual(sig, expected);
}

function parseCookies(header) {
  const out = Object.create(null);
  for (const part of String(header || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function clientKey(req) {
  const fwd = String(req.headers["cf-connecting-ip"] || "")
    .split(",")[0]
    .trim();
  if (fwd) return fwd;
  return req.socket?.remoteAddress || "unknown";
}

function isLoopback(address) {
  return (
    address === "127.0.0.1" ||
    address === "::1" ||
    address === "::ffff:127.0.0.1"
  );
}

function createRateLimiter({
  maxAttempts = 5,
  windowMs = 300_000,
  now = () => Date.now(),
} = {}) {
  const buckets = new Map();
  const cleanup = (key, t) => {
    const entry = buckets.get(key);
    if (entry && t - entry.firstAt > windowMs && t >= entry.blockedUntil)
      buckets.delete(key);
  };
  return {
    isBlocked(key) {
      const t = now();
      cleanup(key, t);
      const entry = buckets.get(key);
      return Boolean(entry && t < entry.blockedUntil);
    },
    recordFailure(key) {
      const t = now();
      cleanup(key, t);
      const entry = buckets.get(key) || {
        count: 0,
        firstAt: t,
        blockedUntil: 0,
      };
      entry.count++;
      if (entry.count >= maxAttempts) entry.blockedUntil = t + windowMs;
      buckets.set(key, entry);
      return entry.blockedUntil > t;
    },
    reset(key) {
      buckets.delete(key);
    },
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        req.destroy();
        reject(Object.assign(Error("Payload too large."), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        resolve(parsed && typeof parsed === "object" ? parsed : {});
      } catch {
        reject(Object.assign(Error("Invalid JSON body."), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(body);
}

function sendFile(res, filePath, contentType) {
  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

function createBridgeServer({
  configPath,
  staticDir = path.join(__dirname, "mobile"),
  iconPath = path.join(__dirname, "../assets/icon.png"),
  onPower,
  onCommand,
  onVoice,
  onTheme,
  onQuick,
  onScreen,
  onTunnelRefresh,
  initialState = {},
} = {}) {
  let config = loadOrCreateBridgeConfig(configPath);
  const limiter = createRateLimiter();
  const state = {
    remRunning: false,
    barVisible: false,
    theme: "normal",
    themes: themes.map((id) => ({
      id,
      name: characterThemes[id].name,
      label: characterThemes[id].label,
    })),
    provider: "gemini",
    model: "gemini-4-live",
    busy: false,
    voice: false,
    lastStatus: "Ready",
    lastReply: "",
    tunnelUrl: "",
    tunnelFixed: false,
    lanUrl: "",
    tailscaleUrl: "",
    tailscaleMagicUrl: "",
    tailscaleFunnelUrl: "",
    tailscaleState: "",
    macAddress: "",
    wolNote: "",
    ...initialState,
  };

  let internalClient = null;
  const mobileClients = new Set();
  const pendingInternal = new Map();
  let internalSeq = 0;

  function publicStatus() {
    return {
      remRunning: !!state.remRunning,
      barVisible: !!state.barVisible,
      theme: state.theme,
      themes: state.themes,
      provider: state.provider,
      model: state.model,
      busy: !!state.busy,
      voice: !!state.voice,
      lastStatus: state.lastStatus,
      lastReply: state.lastReply,
      tunnelUrl: state.tunnelUrl,
      tunnelFixed: !!state.tunnelFixed,
      lanUrl: state.lanUrl,
      tailscaleUrl: state.tailscaleUrl,
      tailscaleMagicUrl: state.tailscaleMagicUrl,
      tailscaleFunnelUrl: state.tailscaleFunnelUrl,
      tailscaleState: state.tailscaleState,
      macAddress: state.macAddress,
      wolNote: state.wolNote,
    };
  }

  function broadcast(type, payload = publicStatus()) {
    const msg = JSON.stringify({ type, data: payload });
    for (const ws of mobileClients) {
      if (ws.readyState === 1) ws.send(msg);
    }
  }

  function updateState(patch = {}) {
    Object.assign(state, patch);
    broadcast("status", publicStatus());
  }

  function callInternal(action, payload = {}, timeoutMs = 15000) {
    if (!internalClient || internalClient.readyState !== 1)
      return Promise.reject(
        Object.assign(Error("REM desktop app is not running yet."), {
          status: 503,
        }),
      );
    const id = ++internalSeq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingInternal.delete(id);
        reject(
          Object.assign(Error("REM desktop request timed out."), {
            status: 504,
          }),
        );
      }, timeoutMs);
      pendingInternal.set(id, (res) => {
        clearTimeout(timer);
        if (res?.error)
          reject(
            Object.assign(Error(res.error), { status: res.status || 400 }),
          );
        else resolve(res?.data || { ok: true });
      });
      internalClient.send(JSON.stringify({ id, action, payload }));
    });
  }

  function extractSession(req, allowQuery = false) {
    const auth = String(req.headers.authorization || "");
    if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
    const cookies = parseCookies(req.headers.cookie);
    if (cookies.rem_session) return cookies.rem_session;
    if (allowQuery && req.url) {
      try {
        return (
          new URL(req.url, "http://127.0.0.1").searchParams.get("token") || ""
        );
      } catch {}
    }
    return "";
  }

  function isAuthenticated(req, allowQuery = false) {
    return verifySession(config.secret, extractSession(req, allowQuery));
  }

  function isSecureReq(req) {
    return (
      Boolean(req.socket?.encrypted) ||
      req.headers["x-forwarded-proto"] === "https"
    );
  }

  const staticRoutes = {
    "/": [path.join(staticDir, "index.html"), "text/html; charset=utf-8"],
    "/index.html": [
      path.join(staticDir, "index.html"),
      "text/html; charset=utf-8",
    ],
    "/app.js": [
      path.join(staticDir, "app.js"),
      "application/javascript; charset=utf-8",
    ],
    "/style.css": [
      path.join(staticDir, "style.css"),
      "text/css; charset=utf-8",
    ],
    "/manifest.webmanifest": [
      path.join(staticDir, "manifest.webmanifest"),
      "application/manifest+json; charset=utf-8",
    ],
    "/sw.js": [
      path.join(staticDir, "sw.js"),
      "application/javascript; charset=utf-8",
    ],
    "/icon.png": [iconPath, "image/png"],
  };

  const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (req.method === "GET" && Object.hasOwn(staticRoutes, urlPath)) {
      const [file, mime] = staticRoutes[urlPath];
      return sendFile(res, file, mime);
    }

    if (urlPath === "/health") return sendJson(res, 200, { ok: true });

    if (urlPath === "/internal/info" && req.method === "GET") {
      if (
        !isLoopback(req.socket?.remoteAddress) ||
        !safeEqual(req.headers["x-rem-internal"], config.internalSecret)
      )
        return sendJson(res, 403, { error: "Forbidden" });
      return sendJson(res, 200, {
        ...publicStatus(),
        pin: config.pin,
        pairToken: config.pairToken,
        port: config.port,
      });
    }

    if (urlPath === "/internal/rotate" && req.method === "POST") {
      if (
        !isLoopback(req.socket?.remoteAddress) ||
        !safeEqual(req.headers["x-rem-internal"], config.internalSecret)
      )
        return sendJson(res, 403, { error: "Forbidden" });
      let body = {};
      try {
        body = await readJsonBody(req);
      } catch (e) {
        return sendJson(res, e.status || 400, { error: e.message });
      }
      try {
        config = rotateBridgePair(configPath, body?.pin);
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
      for (const ws of mobileClients)
        ws.close(4001, "Paired credentials reset");
      mobileClients.clear();
      return sendJson(res, 200, {
        pin: config.pin,
        pairToken: config.pairToken,
        port: config.port,
      });
    }

    if (urlPath === "/internal/tunnel/refresh" && req.method === "POST") {
      if (
        !isLoopback(req.socket?.remoteAddress) ||
        !safeEqual(req.headers["x-rem-internal"], config.internalSecret)
      )
        return sendJson(res, 403, { error: "Forbidden" });
      const result = onTunnelRefresh ? await onTunnelRefresh() : {};
      return sendJson(res, 200, { ...publicStatus(), ...result });
    }

    if (urlPath === "/api/pair" && req.method === "POST") {
      const ip = clientKey(req);
      if (limiter.isBlocked(ip))
        return sendJson(res, 429, {
          error: "Too many invalid attempts. Wait 5 minutes.",
        });
      let body;
      try {
        body = await readJsonBody(req);
      } catch (e) {
        return sendJson(res, e.status || 400, { error: e.message });
      }
      const pinOk =
        typeof body.pin === "string" && safeEqual(body.pin.trim(), config.pin);
      const tokenOk =
        typeof body.pairToken === "string" &&
        safeEqual(body.pairToken.trim(), config.pairToken);
      if (!pinOk && !tokenOk) {
        const blocked = limiter.recordFailure(ip);
        return sendJson(res, blocked ? 429 : 401, {
          error: blocked
            ? "Too many invalid attempts. Wait 5 minutes."
            : "Invalid pairing PIN or link.",
        });
      }
      limiter.reset(ip);
      const session = signSession(config.secret);
      const cookie = `rem_session=${encodeURIComponent(session)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${isSecureReq(req) ? "; Secure" : ""}`;
      return sendJson(
        res,
        200,
        { ok: true, session, status: publicStatus() },
        { "Set-Cookie": cookie },
      );
    }

    if (urlPath === "/api/unpair" && req.method === "POST") {
      return sendJson(
        res,
        200,
        { ok: true },
        {
          "Set-Cookie":
            "rem_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
        },
      );
    }

    if (!urlPath.startsWith("/api/")) {
      res.writeHead(404);
      return res.end("Not found");
    }

    if (!isAuthenticated(req))
      return sendJson(res, 401, { error: "Pair your phone first." });

    if (urlPath === "/api/status" && req.method === "GET")
      return sendJson(res, 200, publicStatus());

    if (urlPath === "/api/screen" && req.method === "GET") {
      try {
        const result = onScreen
          ? await onScreen()
          : await callInternal("screen");
        return sendJson(res, 200, { ok: true, image: result?.image || "" });
      } catch (e) {
        return sendJson(res, e.status || 500, { error: e.message });
      }
    }

    if (req.method !== "POST")
      return sendJson(res, 405, { error: "Method not allowed" });

    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendJson(res, e.status || 400, { error: e.message });
    }

    try {
      if (urlPath === "/api/power") {
        const action = String(body.action || "").trim();
        if (!ALLOWED_POWER.has(action))
          return sendJson(res, 400, { error: "Unsupported power action." });
        const result = onPower
          ? await onPower(action, { callInternal, state })
          : await callInternal("power", { action });
        return sendJson(res, 200, {
          ok: true,
          ...result,
          status: publicStatus(),
        });
      }
      if (urlPath === "/api/command") {
        const text = String(body.text || "").trim();
        if (!text || text.length > 2000)
          return sendJson(res, 400, {
            error: "Enter a command (1-2000 characters).",
          });
        const result = onCommand
          ? await onCommand(text, { callInternal, state })
          : await callInternal("command", { text });
        return sendJson(res, 200, {
          ok: true,
          ...result,
          status: publicStatus(),
        });
      }
      if (urlPath === "/api/voice") {
        const action = String(body.action || "").trim();
        if (!ALLOWED_VOICE.has(action))
          return sendJson(res, 400, { error: "Unsupported voice action." });
        const result = onVoice
          ? await onVoice(action, { callInternal, state })
          : await callInternal("voice", { action });
        return sendJson(res, 200, {
          ok: true,
          ...result,
          status: publicStatus(),
        });
      }
      if (urlPath === "/api/theme") {
        const theme = normalizeTheme(body.theme);
        const result = onTheme
          ? await onTheme(theme, { callInternal, state })
          : await callInternal("theme", { theme });
        updateState({ theme });
        return sendJson(res, 200, {
          ok: true,
          theme,
          ...result,
          status: publicStatus(),
        });
      }
      if (urlPath === "/api/quick") {
        const action = String(body.action || "").trim();
        const query = String(body.query || "")
          .trim()
          .slice(0, 200);
        if (!ALLOWED_QUICK.has(action))
          return sendJson(res, 400, { error: "Unsupported quick action." });
        const result = onQuick
          ? await onQuick({ action, query }, { callInternal, state })
          : await callInternal("quick", { action, query });
        return sendJson(res, 200, {
          ok: true,
          ...result,
          status: publicStatus(),
        });
      }
      if (urlPath === "/api/tunnel/refresh") {
        const result = onTunnelRefresh ? await onTunnelRefresh() : {};
        return sendJson(res, 200, {
          ok: true,
          ...result,
          status: publicStatus(),
        });
      }
      return sendJson(res, 404, { error: "Unknown endpoint." });
    } catch (e) {
      return sendJson(res, e.status || 500, { error: e.message });
    }
  });

  const mobileWss = new WebSocketServer({ noServer: true });
  const internalWss = new WebSocketServer({ noServer: true });

  mobileWss.on("connection", (ws) => {
    mobileClients.add(ws);
    ws.send(JSON.stringify({ type: "status", data: publicStatus() }));
    ws.on("close", () => mobileClients.delete(ws));
    ws.on("error", () => mobileClients.delete(ws));
  });

  internalWss.on("connection", (ws) => {
    if (internalClient && internalClient.readyState === 1)
      internalClient.close();
    internalClient = ws;
    updateState({ remRunning: true });
    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (msg?.id && pendingInternal.has(msg.id)) {
        const resolve = pendingInternal.get(msg.id);
        pendingInternal.delete(msg.id);
        resolve(msg);
      } else if (msg?.type === "state" && msg.data) {
        updateState({ remRunning: true, ...msg.data });
      } else if (msg?.type === "event") {
        broadcast(msg.event || "update", msg.data);
      }
    });
    ws.on("close", () => {
      if (internalClient === ws) {
        internalClient = null;
        for (const resolve of pendingInternal.values())
          resolve({ error: "REM closed.", status: 503 });
        pendingInternal.clear();
        updateState({
          remRunning: false,
          barVisible: false,
          busy: false,
          voice: false,
        });
      }
    });
  });

  server.on("upgrade", (req, socket, head) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath === "/internal") {
      if (
        !isLoopback(req.socket?.remoteAddress) ||
        !safeEqual(req.headers["x-rem-internal"], config.internalSecret)
      ) {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
      }
      internalWss.handleUpgrade(req, socket, head, (ws) =>
        internalWss.emit("connection", ws, req),
      );
      return;
    }
    if (urlPath === "/ws") {
      if (!isAuthenticated(req, true)) {
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        return;
      }
      mobileWss.handleUpgrade(req, socket, head, (ws) =>
        mobileWss.emit("connection", ws, req),
      );
      return;
    }
    socket.destroy();
  });

  return {
    server,
    getConfig: () => config,
    getState: publicStatus,
    updateState,
    broadcast,
    callInternal,
    listen(host = "0.0.0.0", port = config.port) {
      return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          server.removeListener("error", reject);
          resolve(server.address());
        });
      });
    },
    close() {
      for (const ws of mobileClients) ws.close();
      internalClient?.close();
      mobileWss.close();
      internalWss.close();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

module.exports = {
  DEFAULT_PORT,
  loadOrCreateBridgeConfig,
  validateCustomPin,
  rotateBridgePair,
  signSession,
  verifySession,
  createRateLimiter,
  createBridgeServer,
};
