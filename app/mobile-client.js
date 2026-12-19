const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");
const WebSocket = require("ws");
const { loadOrCreateBridgeConfig } = require("./bridge-core");

function pingBridge(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/health`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.setTimeout(900, () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

function createBridgeClient({ userData, getState, onRequest }) {
  const configPath = path.join(userData, "bridge.json");
  let ws = null;
  let retryTimer = null;
  let closed = false;

  async function ensureDaemonRunning() {
    const cfg = loadOrCreateBridgeConfig(configPath);
    if (await pingBridge(cfg.port)) return cfg;
    const daemonScript = path.join(__dirname, "bridge-daemon.js");
    const isElectronExe = /electron|rem/i.test(path.basename(process.execPath));
    const bin = process.execPath;
    const args = isElectronExe ? [daemonScript] : [daemonScript];
    const env = { ...process.env, REM_USER_DATA: userData };
    if (isElectronExe) env.ELECTRON_RUN_AS_NODE = "1";
    if (/REM\.exe$/i.test(process.execPath)) env.REM_EXE = process.execPath;
    const child = spawn(bin, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
      env,
    });
    child.unref();
    for (let i = 0; i < 15; i++) {
      if (await pingBridge(cfg.port)) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    return cfg;
  }

  function requestJson(method, route, cfg, body) {
    return new Promise((resolve, reject) => {
      const payload = body === undefined ? null : JSON.stringify(body);
      const req = http.request(
        {
          hostname: "127.0.0.1",
          port: cfg.port,
          path: route,
          method,
          headers: {
            "x-rem-internal": cfg.internalSecret,
            ...(payload
              ? {
                  "Content-Type": "application/json",
                  "Content-Length": Buffer.byteLength(payload),
                }
              : {}),
          },
        },
        (res) => {
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            try {
              const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
              if (res.statusCode >= 400) reject(Error(data.error || "Failed"));
              else resolve(data);
            } catch {
              reject(Error("Invalid bridge response"));
            }
          });
        },
      );
      req.setTimeout(3000, () => {
        req.destroy(Error("Bridge request timed out"));
      });
      req.on("error", reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  async function connect() {
    if (closed) return;
    clearTimeout(retryTimer);
    let cfg;
    try {
      cfg = await ensureDaemonRunning();
    } catch {
      scheduleReconnect();
      return;
    }
    const socket = new WebSocket(`ws://127.0.0.1:${cfg.port}/internal`, {
      headers: { "x-rem-internal": cfg.internalSecret },
    });
    ws = socket;
    socket.on("open", () => {
      if (ws !== socket || closed) return;
      socket.send(JSON.stringify({ type: "state", data: getState() }));
    });
    socket.on("message", async (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!msg?.id || !msg.action) return;
      try {
        const data = await onRequest(msg.action, msg.payload || {});
        if (socket.readyState === 1)
          socket.send(JSON.stringify({ id: msg.id, data }));
      } catch (err) {
        if (socket.readyState === 1)
          socket.send(
            JSON.stringify({
              id: msg.id,
              error: err?.message || "Action failed",
            }),
          );
      }
    });
    socket.on("close", () => {
      if (ws === socket) {
        ws = null;
        scheduleReconnect();
      }
    });
    socket.on("error", () => {});
  }

  function scheduleReconnect() {
    if (closed) return;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => connect().catch(() => {}), 2500);
    retryTimer.unref?.();
  }

  return {
    start() {
      return connect();
    },
    pushState(patch) {
      if (ws?.readyState === 1)
        ws.send(JSON.stringify({ type: "state", data: patch }));
    },
    async info() {
      const cfg = await ensureDaemonRunning();
      return requestJson("GET", "/internal/info", cfg);
    },
    async rotate(pin) {
      const cfg = await ensureDaemonRunning();
      return requestJson(
        "POST",
        "/internal/rotate",
        cfg,
        pin ? { pin: String(pin) } : undefined,
      );
    },
    async refreshTunnel() {
      const cfg = await ensureDaemonRunning();
      return requestJson("POST", "/internal/tunnel/refresh", cfg);
    },
    stop() {
      closed = true;
      clearTimeout(retryTimer);
      try {
        ws?.close();
      } catch {}
      ws = null;
    },
  };
}

module.exports = { createBridgeClient, pingBridge };
