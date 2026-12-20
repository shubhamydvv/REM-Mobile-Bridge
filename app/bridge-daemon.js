const fs = require("node:fs");
const https = require("node:https");
const os = require("node:os");
const path = require("node:path");
const { spawn, execFile } = require("node:child_process");
const { createBridgeServer } = require("./bridge-core");

function defaultUserData() {
  if (process.env.REM_USER_DATA) return process.env.REM_USER_DATA;
  if (process.platform === "win32")
    return path.join(
      process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"),
      "REM",
    );
  if (process.platform === "darwin")
    return path.join(os.homedir(), "Library", "Application Support", "REM");
  return path.join(
    process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"),
    "REM",
  );
}

function resolveRemLaunch() {
  if (process.env.REM_EXE && fs.existsSync(process.env.REM_EXE))
    return { bin: process.env.REM_EXE, args: [] };
  if (
    process.platform === "win32" &&
    /REM\.exe$/i.test(process.execPath) &&
    fs.existsSync(process.execPath)
  )
    return { bin: process.execPath, args: [] };
  const installed = path.join(
    process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
    "Programs",
    "REM",
    "REM.exe",
  );
  if (process.platform === "win32" && fs.existsSync(installed))
    return { bin: installed, args: [] };
  const localElectron = path.join(
    __dirname,
    "../node_modules/electron/dist/electron.exe",
  );
  if (process.platform === "win32" && fs.existsSync(localElectron))
    return { bin: localElectron, args: [path.join(__dirname, "main.js")] };
  return null;
}

function findExecutable(names, candidates) {
  for (const file of candidates.filter(Boolean)) {
    try {
      if (fs.existsSync(file)) return file;
    } catch {}
  }
  const pathDirs = String(process.env.PATH || "").split(path.delimiter);
  for (const dir of pathDirs) {
    for (const name of names) {
      const file = path.join(dir, name);
      try {
        if (fs.existsSync(file)) return file;
      } catch {}
    }
  }
  return "";
}

function findCloudflared() {
  return findExecutable(
    [process.platform === "win32" ? "cloudflared.exe" : "cloudflared"],
    [
      process.env.CLOUDFLARED_PATH,
      path.join(
        process.env.LOCALAPPDATA || "",
        "cloudflared",
        "cloudflared.exe",
      ),
      path.join(
        process.env.LOCALAPPDATA || "",
        "Programs",
        "REM",
        "cloudflared.exe",
      ),
      path.join(
        process.env.ProgramFiles || "",
        "cloudflared",
        "cloudflared.exe",
      ),
      path.join(
        process.env["ProgramFiles(x86)"] || "",
        "cloudflared",
        "cloudflared.exe",
      ),
      path.join(
        process.env.LOCALAPPDATA || "",
        "Microsoft",
        "WinGet",
        "Links",
        "cloudflared.exe",
      ),
    ],
  );
}

function findTailscale() {
  return findExecutable(
    [process.platform === "win32" ? "tailscale.exe" : "tailscale"],
    [
      process.env.TAILSCALE_PATH,
      path.join(process.env.ProgramFiles || "", "Tailscale", "tailscale.exe"),
      path.join(
        process.env["ProgramFiles(x86)"] || "",
        "Tailscale",
        "tailscale.exe",
      ),
    ],
  );
}

function parseTailscaleState(statusJson, funnelJson, port) {
  const tailscaleState = String(statusJson?.BackendState || "");
  if (tailscaleState !== "Running") {
    return {
      tailscaleState,
      tailscaleMagicUrl: "",
      tailscaleFunnelUrl: "",
    };
  }
  const dnsHost = String(statusJson?.Self?.DNSName || "")
    .trim()
    .replace(/\.+$/, "");
  const ip4 = (statusJson?.Self?.TailscaleIPs || []).find((ip) =>
    /^\d+\.\d+\.\d+\.\d+$/.test(String(ip)),
  );
  const tailscaleMagicUrl = dnsHost ? `http://${dnsHost}:${port}` : "";
  const tailscaleUrl = ip4 ? `http://${ip4}:${port}` : tailscaleMagicUrl;
  const allow = funnelJson?.AllowFunnel || {};
  const funnelOn =
    Boolean(dnsHost && allow[`${dnsHost}:443`]) ||
    Object.entries(allow).some(([k, v]) => k.endsWith(":443") && v === true);
  const tailscaleFunnelUrl = funnelOn && dnsHost ? `https://${dnsHost}` : "";
  return {
    tailscaleState,
    ...(tailscaleUrl ? { tailscaleUrl } : {}),
    tailscaleMagicUrl,
    tailscaleFunnelUrl,
  };
}

function execJson(bin, args) {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout: 2000, windowsHide: true }, (err, out) => {
      if (err || !out) return resolve(null);
      try {
        resolve(JSON.parse(out));
      } catch {
        resolve(null);
      }
    });
  });
}

async function inspectTailscale(port) {
  const bin = findTailscale();
  if (!bin) return null;
  const statusJson = await execJson(bin, ["status", "--json"]);
  if (!statusJson) return null;
  const funnelJson =
    statusJson.BackendState === "Running"
      ? await execJson(bin, ["funnel", "status", "--json"])
      : null;
  return parseTailscaleState(statusJson, funnelJson, port);
}

function extractTunnelUrl(text) {
  const matches = String(text || "").match(
    /https:\/\/[a-z0-9-]+\.trycloudflare\.com/gi,
  );
  if (!matches) return "";
  for (const url of matches) {
    if (!/^https:\/\/api\.trycloudflare\.com$/i.test(url)) return url;
  }
  return "";
}

function resolveTunnelSpec({
  cloudflaredDir = path.join(os.homedir(), ".cloudflared"),
  userData = defaultUserData(),
  port = 3847,
} = {}) {
  const relay = loadWorkerRelayConfig({ cloudflaredDir, userData });
  const metaPath = path.join(cloudflaredDir, "rem-tunnel.json");
  const ymlPath = path.join(cloudflaredDir, "rem-tunnel.yml");
  try {
    if (fs.existsSync(metaPath) && fs.existsSync(ymlPath)) {
      const meta = JSON.parse(
        fs.readFileSync(metaPath, "utf8").replace(/^\uFEFF/, ""),
      );
      const url = String(meta?.url || "").trim();
      const target = String(meta?.name || meta?.tunnelId || "").trim();
      if (/^https:\/\/[a-z0-9.-]+$/i.test(url) && target) {
        return {
          mode: "named",
          fixedUrl: url,
          relay: null,
          args: [
            "tunnel",
            "--config",
            ymlPath,
            "--no-autoupdate",
            "--protocol",
            "http2",
            "run",
            target,
          ],
        };
      }
    }
  } catch {}
  return {
    mode: "quick",
    fixedUrl: relay?.url || "",
    relay,
    args: [
      "tunnel",
      "--no-autoupdate",
      "--protocol",
      "http2",
      "--url",
      `http://127.0.0.1:${port}`,
    ],
  };
}

function loadWorkerRelayConfig({
  cloudflaredDir = path.join(os.homedir(), ".cloudflared"),
  userData = defaultUserData(),
} = {}) {
  for (const dir of [userData, cloudflaredDir]) {
    const file = path.join(dir, "worker-relay.json");
    try {
      if (!fs.existsSync(file)) continue;
      const parsed = JSON.parse(
        fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""),
      );
      const url = String(parsed?.url || "")
        .trim()
        .replace(/\/+$/, "");
      const registerSecret = String(parsed?.registerSecret || "").trim();
      if (/^https:\/\/[a-z0-9.-]+$/i.test(url) && registerSecret.length >= 24) {
        return { url, registerSecret };
      }
    } catch {}
  }
  return null;
}

function pushWorkerRelay(relay, quickUrl) {
  return new Promise((resolve) => {
    if (!relay?.url || !quickUrl) return resolve(false);
    let target;
    try {
      target = new URL("/_rem/register", relay.url);
    } catch {
      return resolve(false);
    }
    const payload = JSON.stringify({ url: quickUrl });
    const req = https.request(
      {
        hostname: target.hostname,
        port: target.port || 443,
        path: target.pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
          "x-rem-register": relay.registerSecret,
        },
        timeout: 8000,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
    req.write(payload);
    req.end();
  });
}

function probeTunnelHealth(baseUrl, timeoutMs = 6000) {
  return new Promise((resolve) => {
    let target;
    try {
      target = new URL("/health", baseUrl);
    } catch {
      return resolve(false);
    }
    const req = https.get(
      {
        hostname: target.hostname,
        port: target.port || 443,
        path: target.pathname,
        timeout: timeoutMs,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

function createTunnelWatchdog({
  probeTunnel = probeTunnelHealth,
  restartTunnel,
  appendLog = () => {},
  now = () => Date.now(),
  graceMs = 20_000,
  sleepJumpMs = 90_000,
} = {}) {
  let liveAt = 0;
  let lastTickAt = now();
  let failCount = 0;

  return {
    markLive(ts = now()) {
      liveAt = ts;
      lastTickAt = ts;
      failCount = 0;
    },
    reset(ts = now()) {
      liveAt = 0;
      lastTickAt = ts;
      failCount = 0;
    },
    async tick(url) {
      if (!url) return "idle";
      const ts = now();
      const sleepJump = ts - lastTickAt > sleepJumpMs;
      lastTickAt = ts;

      if (!sleepJump && (!liveAt || ts - liveAt < graceMs)) {
        return "grace";
      }

      const healthy = await probeTunnel(url).catch(() => false);
      if (healthy) {
        failCount = 0;
        return "ok";
      }

      failCount += 1;
      if (sleepJump || failCount >= 2) {
        failCount = 0;
        appendLog(
          sleepJump
            ? "Tunnel health check failed after wake; recycling cloudflared"
            : "Tunnel health check failed consecutively; recycling cloudflared",
        );
        restartTunnel?.();
        return "restarted";
      }
      return "warn";
    },
  };
}

function networkSnapshot(port) {
  const ifaces = os.networkInterfaces();
  let lanIp = "";
  let tailscaleIp = "";
  let macAddress = "";
  for (const [name, list] of Object.entries(ifaces)) {
    for (const info of list || []) {
      if (info.internal || info.family !== "IPv4") continue;
      if (info.address.startsWith("169.254.")) continue;
      if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(info.address)) {
        if (!tailscaleIp) tailscaleIp = info.address;
        continue;
      }
      if (!lanIp || /wi-?fi|ethernet/i.test(name)) {
        lanIp = info.address;
        macAddress = info.mac || macAddress;
      }
    }
  }
  return {
    lanUrl: lanIp ? `http://${lanIp}:${port}` : "",
    tailscaleUrl: tailscaleIp ? `http://${tailscaleIp}:${port}` : "",
    macAddress: macAddress ? macAddress.toUpperCase() : "",
    wolNote: macAddress
      ? "Remote REM startup works whenever your laptop is awake; hardware Wake-on-LAN from full sleep also requires BIOS/NIC Magic Packet support."
      : "",
  };
}

function startBridgeDaemon({
  userData = defaultUserData(),
  probeTunnel = probeTunnelHealth,
} = {}) {
  const configPath = path.join(userData, "bridge.json");
  const pidPath = path.join(userData, "bridge.pid");
  const logPath = path.join(userData, "bridge-daemon.log");

  const appendLog = (line) => {
    try {
      fs.appendFileSync(
        logPath,
        `[${new Date().toISOString()}] ${line}\n`,
        "utf8",
      );
    } catch {}
  };

  let launchPromise = null;
  let tunnelProc = null;
  let tunnelTimer = null;
  let currentQuickUrl = "";
  let syncedRelayForUrl = "";
  let activeNamedUrl = "";
  let closing = false;
  let watchdog = null;

  const bridge = createBridgeServer({
    configPath,
    onPower: async (action) => {
      if (action === "on") {
        await ensureRemRunning();
        return bridge.callInternal("power", { action: "show" });
      }
      if (action === "restart") {
        if (bridge.getState().remRunning)
          await bridge.callInternal("power", { action: "off" }).catch(() => {});
        await new Promise((r) => setTimeout(r, 900));
        await ensureRemRunning();
        return { restarted: true };
      }
      return bridge.callInternal("power", { action });
    },
    onCommand: async (text) => {
      await ensureRemRunning();
      return bridge.callInternal("command", { text });
    },
    onVoice: async (action) => {
      await ensureRemRunning();
      return bridge.callInternal("voice", { action });
    },
    onTheme: async (theme) => {
      await ensureRemRunning();
      return bridge.callInternal("theme", { theme });
    },
    onQuick: async (payload) => {
      await ensureRemRunning();
      return bridge.callInternal("quick", payload);
    },
    onScreen: async () => {
      await ensureRemRunning();
      return bridge.callInternal("screen", {});
    },
    onTunnelRefresh: async () => {
      restartTunnel();
      return { refreshing: true };
    },
  });

  async function ensureRemRunning() {
    if (bridge.getState().remRunning) return true;
    if (launchPromise) return launchPromise;
    launchPromise = (async () => {
      const target = resolveRemLaunch();
      if (!target) throw Error("REM executable not found on this laptop.");
      const env = { ...process.env };
      delete env.ELECTRON_RUN_AS_NODE;
      const child = spawn(target.bin, target.args, {
        detached: true,
        stdio: "ignore",
        env,
        cwd: path.dirname(target.bin),
      });
      child.unref();
      const deadline = Date.now() + 9000;
      while (Date.now() < deadline) {
        if (bridge.getState().remRunning) return true;
        await new Promise((r) => setTimeout(r, 200));
      }
      throw Error("REM started, waiting for desktop bridge connection.");
    })().finally(() => {
      launchPromise = null;
    });
    return launchPromise;
  }

  function startTunnel() {
    if (closing) return;
    clearTimeout(tunnelTimer);
    if (tunnelProc) {
      try {
        tunnelProc.kill();
      } catch {}
      tunnelProc = null;
    }
    const bin = findCloudflared();
    if (!bin) {
      bridge.updateState({ tunnelUrl: "", tunnelFixed: false });
      return;
    }
    const port = bridge.getConfig().port;
    const spec = resolveTunnelSpec({ userData, port });
    const proc = spawn(bin, spec.args, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    tunnelProc = proc;
    const scanUrl = (chunk) => {
      const text = chunk.toString("utf8");
      if (spec.mode === "named") {
        if (
          /Registered tunnel connection/i.test(text) &&
          tunnelProc === proc &&
          bridge.getState().tunnelUrl !== spec.fixedUrl
        ) {
          activeNamedUrl = spec.fixedUrl;
          watchdog?.markLive();
          bridge.updateState({ tunnelUrl: spec.fixedUrl, tunnelFixed: true });
          appendLog("Fixed tunnel live: " + spec.fixedUrl);
        }
        return;
      }
      const url = extractTunnelUrl(text);
      if (url && tunnelProc === proc) {
        currentQuickUrl = url;
        syncedRelayForUrl = "";
        watchdog?.markLive();
        const relay = loadWorkerRelayConfig({ userData });
        if (relay) {
          bridge.updateState({ tunnelUrl: relay.url, tunnelFixed: true });
          pushWorkerRelay(relay, url).then((ok) => {
            if (ok && currentQuickUrl === url) {
              syncedRelayForUrl = url;
              appendLog(`Fixed relay linked: ${relay.url} -> ${url}`);
            }
          });
        } else {
          bridge.updateState({ tunnelUrl: url, tunnelFixed: false });
        }
        appendLog("Tunnel live: " + url);
      }
    };
    proc.stdout.on("data", scanUrl);
    proc.stderr.on("data", scanUrl);
    proc.on("error", (err) => appendLog("cloudflared error: " + err.message));
    proc.on("exit", (code) => {
      if (tunnelProc === proc) {
        tunnelProc = null;
        currentQuickUrl = "";
        syncedRelayForUrl = "";
        activeNamedUrl = "";
        watchdog?.reset();
        bridge.updateState({ tunnelUrl: "", tunnelFixed: false });
        appendLog("cloudflared exited: " + code);
        if (!closing) {
          tunnelTimer = setTimeout(startTunnel, 5000);
          tunnelTimer.unref?.();
        }
      }
    });
  }

  function restartTunnel() {
    currentQuickUrl = "";
    syncedRelayForUrl = "";
    activeNamedUrl = "";
    watchdog?.reset();
    bridge.updateState({ tunnelUrl: "", tunnelFixed: false });
    startTunnel();
  }

  watchdog = createTunnelWatchdog({
    probeTunnel,
    restartTunnel,
    appendLog,
  });

  return {
    bridge,
    async start() {
      const refreshSnapshot = async () => {
        const port = bridge.getConfig().port;
        const net = networkSnapshot(port);
        const ts = await inspectTailscale(port).catch(() => null);
        const relay = loadWorkerRelayConfig({ userData });
        if (relay && currentQuickUrl && syncedRelayForUrl !== currentQuickUrl) {
          const ok = await pushWorkerRelay(relay, currentQuickUrl);
          if (ok) syncedRelayForUrl = currentQuickUrl;
        }
        const probeTarget = activeNamedUrl || currentQuickUrl;
        if (tunnelProc && probeTarget) {
          await watchdog.tick(probeTarget);
        }
        const relayPatch =
          relay && currentQuickUrl
            ? { tunnelUrl: relay.url, tunnelFixed: true }
            : {};
        bridge.updateState({ ...net, ...(ts || {}), ...relayPatch });
      };
      await refreshSnapshot();
      const addr = await bridge.listen();
      try {
        fs.writeFileSync(pidPath, String(process.pid), "utf8");
      } catch {}
      appendLog(`Bridge listening on port ${addr.port}`);
      startTunnel();
      const refreshNet = setInterval(() => {
        refreshSnapshot().catch(() => {});
      }, 30000);
      refreshNet.unref?.();
      return { addr, stop: () => this.stop(refreshNet) };
    },
    async stop(netTimer) {
      closing = true;
      clearInterval(netTimer);
      clearTimeout(tunnelTimer);
      try {
        tunnelProc?.kill();
      } catch {}
      tunnelProc = null;
      try {
        fs.unlinkSync(pidPath);
      } catch {}
      await bridge.close();
    },
  };
}

if (require.main === module) {
  const daemon = startBridgeDaemon();
  daemon.start().catch((err) => {
    console.error("Failed to start REM bridge daemon:", err.message);
    process.exit(1);
  });
  process.on("SIGINT", () => daemon.stop().then(() => process.exit(0)));
  process.on("SIGTERM", () => daemon.stop().then(() => process.exit(0)));
}

module.exports = {
  startBridgeDaemon,
  findCloudflared,
  findTailscale,
  parseTailscaleState,
  extractTunnelUrl,
  resolveTunnelSpec,
  loadWorkerRelayConfig,
  networkSnapshot,
  probeTunnelHealth,
  createTunnelWatchdog,
};
