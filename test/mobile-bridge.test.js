const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const WebSocket = require("ws");
const { qrMatrix, qrSvg } = require("../app/bridge-qr");
const {
  loadOrCreateBridgeConfig,
  rotateBridgePair,
  signSession,
  verifySession,
  createRateLimiter,
  createBridgeServer,
} = require("../app/bridge-core");
const {
  extractTunnelUrl,
  parseTailscaleState,
  resolveTunnelSpec,
  loadWorkerRelayConfig,
  networkSnapshot,
  createTunnelWatchdog,
} = require("../app/bridge-daemon");
const { pingBridge } = require("../app/mobile-client");

function httpReq(baseUrl, route, { method = "GET", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(route, baseUrl);
    const payload = body === undefined ? null : JSON.stringify(body);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: {
          ...(payload
            ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
              }
            : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {}
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      },
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test("qrMatrix and qrSvg build valid finder patterns and SVG without scripts", () => {
  const shortQr = qrMatrix("https://rem.example/#pair=abc123");
  assert.equal(shortQr.size, shortQr.version * 4 + 17);
  // Top-left finder corners and dark module must be 1.
  assert.equal(shortQr.grid[0][0], 1);
  assert.equal(shortQr.grid[0][6], 1);
  assert.equal(shortQr.grid[6][0], 1);
  assert.equal(shortQr.grid[shortQr.size - 8][8], 1);

  const longUrl =
    "https://long-tunnel-subdomain-check.trycloudflare.com/#pair=" +
    "a".repeat(90);
  const longQr = qrMatrix(longUrl);
  assert(longQr.version >= 7);
  const svg = qrSvg(longUrl);
  assert(svg.startsWith("<svg "));
  assert(!svg.includes("<script"));
});

test("bridge-core credentials, HMAC sessions, and rate limiter enforce security bounds", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rem-bridge-"));
  const cfgFile = path.join(dir, "bridge.json");
  try {
    const cfg = loadOrCreateBridgeConfig(cfgFile);
    assert.match(cfg.pin, /^\d{6}$/);
    assert(cfg.pairToken.length >= 48);
    assert(cfg.secret.length >= 64);

    // BOM tolerance check
    fs.writeFileSync(cfgFile, "\uFEFF" + JSON.stringify(cfg), "utf8");
    const reloaded = loadOrCreateBridgeConfig(cfgFile);
    assert.equal(reloaded.pin, cfg.pin);

    const now = 1_700_000_000_000;
    const tok = signSession(cfg.secret, 60_000, now);
    assert.equal(verifySession(cfg.secret, tok, now + 1000), true);
    assert.equal(verifySession(cfg.secret, tok, now + 61_000), false);
    assert.equal(verifySession(cfg.secret, tok + "0", now + 1000), false);

    let clock = 1000;
    const lim = createRateLimiter({
      maxAttempts: 5,
      windowMs: 60_000,
      now: () => clock,
    });
    for (let i = 0; i < 4; i++)
      assert.equal(lim.recordFailure("1.2.3.4"), false);
    assert.equal(lim.recordFailure("1.2.3.4"), true);
    assert.equal(lim.isBlocked("1.2.3.4"), true);
    clock += 61_000;
    assert.equal(lim.isBlocked("1.2.3.4"), false);

    const rotated = rotateBridgePair(cfgFile);
    assert.notEqual(rotated.secret, cfg.secret);
    assert.notEqual(rotated.pairToken, cfg.pairToken);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("createBridgeServer serves PWA, protects endpoints, pairs with PIN/QR, and streams WS status", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rem-srv-"));
  const cfgFile = path.join(dir, "bridge.json");
  const calls = [];
  const bridge = createBridgeServer({
    configPath: cfgFile,
    onPower: async (action) => {
      calls.push(["power", action]);
      return { action };
    },
    onCommand: async (text) => {
      calls.push(["command", text]);
      return { started: true };
    },
    onVoice: async (action) => {
      calls.push(["voice", action]);
      return { voiceWanted: action !== "stop" };
    },
    onTheme: async (theme) => {
      calls.push(["theme", theme]);
      return { theme };
    },
    onQuick: async (payload) => {
      calls.push(["quick", payload]);
      return { message: payload.action };
    },
    onScreen: async () => ({ image: "data:image/jpeg;base64,ZmFrZQ==" }),
  });

  try {
    const addr = await bridge.listen("127.0.0.1", 0);
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    assert.equal(await pingBridge(addr.port), true);

    const home = await httpReq(baseUrl, "/");
    assert.equal(home.status, 200);
    assert(home.text.includes("REM Mobile"));

    const unauth = await httpReq(baseUrl, "/api/status");
    assert.equal(unauth.status, 401);

    const badInternal = await httpReq(baseUrl, "/internal/info", {
      headers: { "x-rem-internal": "wrong" },
    });
    assert.equal(badInternal.status, 403);

    const cfg = bridge.getConfig();
    const goodInternal = await httpReq(baseUrl, "/internal/info", {
      headers: { "x-rem-internal": cfg.internalSecret },
    });
    assert.equal(goodInternal.status, 200);
    assert.equal(goodInternal.json.pin, cfg.pin);

    // Pair with valid PIN
    const paired = await httpReq(baseUrl, "/api/pair", {
      method: "POST",
      body: { pin: cfg.pin },
    });
    assert.equal(paired.status, 200);
    assert(paired.json.session);
    assert(
      String(paired.headers["set-cookie"]?.[0] || "").includes("HttpOnly"),
    );

    const authHeader = { Authorization: "Bearer " + paired.json.session };
    const statusRes = await httpReq(baseUrl, "/api/status", {
      headers: authHeader,
    });
    assert.equal(statusRes.status, 200);

    // WebSocket connects with token and gets live broadcast
    const ws = new WebSocket(
      `ws://127.0.0.1:${addr.port}/ws?token=${encodeURIComponent(paired.json.session)}`,
    );
    const firstMsg = await new Promise((resolve, reject) => {
      ws.once("message", (d) => resolve(JSON.parse(d.toString())));
      ws.once("error", reject);
    });
    assert.equal(firstMsg.type, "status");
    ws.close();

    await httpReq(baseUrl, "/api/power", {
      method: "POST",
      headers: authHeader,
      body: { action: "on" },
    });
    await httpReq(baseUrl, "/api/command", {
      method: "POST",
      headers: authHeader,
      body: { text: "open notepad" },
    });
    await httpReq(baseUrl, "/api/theme", {
      method: "POST",
      headers: authHeader,
      body: { theme: "sasuke" },
    });
    await httpReq(baseUrl, "/api/quick", {
      method: "POST",
      headers: authHeader,
      body: { action: "youtube_search", query: "lofi" },
    });
    const scr = await httpReq(baseUrl, "/api/screen", { headers: authHeader });
    assert.equal(scr.status, 200);
    assert(scr.json.image.startsWith("data:image/jpeg;base64,"));

    assert.equal(calls.length, 4);
    assert.deepEqual(calls[0], ["power", "on"]);
    assert.deepEqual(calls[1], ["command", "open notepad"]);
    assert.deepEqual(calls[2], ["theme", "sasuke"]);
    assert.deepEqual(calls[3], [
      "quick",
      { action: "youtube_search", query: "lofi" },
    ]);

    // Rotate invalidates previous bearer token
    const weakPinRes = await httpReq(baseUrl, "/internal/rotate", {
      method: "POST",
      headers: { "x-rem-internal": cfg.internalSecret },
      body: { pin: "000000" },
    });
    assert.equal(weakPinRes.status, 400);

    const rot = await httpReq(baseUrl, "/internal/rotate", {
      method: "POST",
      headers: { "x-rem-internal": cfg.internalSecret },
      body: { pin: "482910" },
    });
    assert.equal(rot.status, 200);
    assert.equal(rot.json.pin, "482910");
    const stale = await httpReq(baseUrl, "/api/status", {
      headers: authHeader,
    });
    assert.equal(stale.status, 401);

    // Rate limit brute force after 5 bad PINs from same IP
    for (let i = 0; i < 4; i++) {
      const bad = await httpReq(baseUrl, "/api/pair", {
        method: "POST",
        headers: { "cf-connecting-ip": "203.0.113.99" },
        body: { pin: "000000" },
      });
      assert.equal(bad.status, 401);
    }
    const locked = await httpReq(baseUrl, "/api/pair", {
      method: "POST",
      headers: { "cf-connecting-ip": "203.0.113.99" },
      body: { pin: "000000" },
    });
    assert.equal(locked.status, 429);

    const net = networkSnapshot(addr.port);
    assert.equal(typeof net.lanUrl, "string");
    assert.equal(
      extractTunnelUrl("error reaching https://api.trycloudflare.com/tunnels"),
      "",
    );
    assert.equal(
      extractTunnelUrl("|  https://sample-rem-tunnel.trycloudflare.com  |"),
      "https://sample-rem-tunnel.trycloudflare.com",
    );
    const tsWithFunnel = parseTailscaleState(
      {
        BackendState: "Running",
        Self: {
          DNSName: "rem-pc.tailnet123.ts.net.",
          TailscaleIPs: ["100.88.12.4", "fd7a:115c::1"],
        },
      },
      { AllowFunnel: { "rem-pc.tailnet123.ts.net:443": true } },
      3847,
    );
    assert.deepEqual(tsWithFunnel, {
      tailscaleState: "Running",
      tailscaleUrl: "http://100.88.12.4:3847",
      tailscaleMagicUrl: "http://rem-pc.tailnet123.ts.net:3847",
      tailscaleFunnelUrl: "https://rem-pc.tailnet123.ts.net",
    });

    const cfDir = fs.mkdtempSync(path.join(os.tmpdir(), "rem-cf-"));
    try {
      const quickSpec = resolveTunnelSpec({
        cloudflaredDir: cfDir,
        userData: cfDir,
        port: 3847,
      });
      assert.equal(quickSpec.mode, "quick");
      assert.equal(quickSpec.fixedUrl, "");
      fs.writeFileSync(
        path.join(cfDir, "rem-tunnel.json"),
        JSON.stringify({ name: "rem-bridge", url: "https://rem.example.com" }),
      );
      fs.writeFileSync(
        path.join(cfDir, "rem-tunnel.yml"),
        "tunnel: rem-bridge\n",
      );
      const namedSpec = resolveTunnelSpec({
        cloudflaredDir: cfDir,
        userData: cfDir,
        port: 3847,
      });
      assert.equal(namedSpec.mode, "named");
      assert.equal(namedSpec.fixedUrl, "https://rem.example.com");
      assert(namedSpec.args.includes("rem-bridge"));

      fs.writeFileSync(
        path.join(cfDir, "worker-relay.json"),
        JSON.stringify({
          url: "https://rem-mobile-relay.example.workers.dev/",
          registerSecret: "a".repeat(32),
        }),
      );
      const relayCfg = loadWorkerRelayConfig({
        cloudflaredDir: cfDir,
        userData: cfDir,
      });
      assert.deepEqual(relayCfg, {
        url: "https://rem-mobile-relay.example.workers.dev",
        registerSecret: "a".repeat(32),
      });
    } finally {
      fs.rmSync(cfDir, { recursive: true, force: true });
    }
  } finally {
    await bridge.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("createTunnelWatchdog recycles stale tunnels after two failures or a sleep jump", async () => {
  let clock = 100_000;
  let healthy = true;
  let restarted = 0;

  const wd = createTunnelWatchdog({
    probeTunnel: async () => healthy,
    restartTunnel: () => {
      restarted += 1;
      wd.markLive(clock);
    },
    now: () => clock,
    graceMs: 20_000,
    sleepJumpMs: 90_000,
  });

  wd.markLive(clock);

  // Within grace window: failed probes must not trigger early restart.
  healthy = false;
  clock += 10_000;
  assert.equal(await wd.tick("https://example.trycloudflare.com"), "grace");
  assert.equal(restarted, 0);

  // Single transient failure past grace window resets when next probe passes.
  clock += 15_000;
  assert.equal(await wd.tick("https://example.trycloudflare.com"), "warn");
  assert.equal(restarted, 0);

  healthy = true;
  clock += 30_000;
  assert.equal(await wd.tick("https://example.trycloudflare.com"), "ok");
  assert.equal(restarted, 0);

  // Two consecutive failures past grace window trigger restart.
  healthy = false;
  clock += 30_000;
  assert.equal(await wd.tick("https://example.trycloudflare.com"), "warn");
  clock += 30_000;
  assert.equal(await wd.tick("https://example.trycloudflare.com"), "restarted");
  assert.equal(restarted, 1);

  // Laptop sleep/wake jump recycles immediately on a single failed probe.
  healthy = false;
  clock += 120_000;
  assert.equal(await wd.tick("https://example.trycloudflare.com"), "restarted");
  assert.equal(restarted, 2);
});
