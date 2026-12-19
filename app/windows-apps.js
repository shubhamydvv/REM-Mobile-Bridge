const { spawn, execFile } = require("node:child_process");
const { once } = require("node:events");
const { statSync, realpathSync, readdirSync } = require("node:fs");
const { win32: path, join, basename, extname } = require("node:path");
const { promisify } = require("node:util");

const execFileAsync = promisify(execFile);

const office = (exe) => [
  "Microsoft Office/root/Office16/" + exe,
  "Microsoft Office/Office16/" + exe,
];
const apps = {
  edge: {
    label: "Microsoft Edge",
    paths: ["Microsoft/Edge/Application/msedge.exe"],
  },
  word: { label: "Word", paths: office("WINWORD.EXE") },
  excel: { label: "Excel", paths: office("EXCEL.EXE") },
  vscode: {
    label: "VS Code",
    paths: ["Microsoft VS Code/Code.exe"],
    user: "Programs/Microsoft VS Code/Code.exe",
  },
  whatsapp: {
    label: "WhatsApp",
    id: "5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App",
  },
  teams: { label: "Teams", id: "MSTeams_8wekyb3d8bbwe!MSTeams" },
};
const windowsApps = Object.freeze(Object.keys(apps));

function isFile(file) {
  try {
    // Do not follow an install directory or executable redirected elsewhere.
    return (
      statSync(file).isFile() &&
      realpathSync.native(file).toLowerCase() === file.toLowerCase()
    );
  } catch {
    return false;
  }
}

let getPackages;
function registered(family) {
  // A size query checks registration for this user without listing their apps.
  getPackages ??= require("koffi")
    .load("kernel32.dll")
    .func(
      "int GetPackagesByPackageFamily(const char16_t *, void *, void *, void *, void *)",
    );
  const count = Buffer.alloc(4);
  const result = getPackages(family, count, null, Buffer.alloc(4), null);
  return result === 122 && count.readUInt32LE() > 0; // ERROR_INSUFFICIENT_BUFFER
}

// No PATH search. Only fixed locations or an exact packaged app ID can launch.
async function openWindowsApp(
  name,
  {
    env = process.env,
    exists = isFile,
    installed = registered,
    run = spawn,
  } = {},
) {
  if (!windowsApps.includes(name)) throw Error("Unsupported app");
  const app = apps[name];
  const candidates = [];
  const add = (root, relative) => {
    if (/^[a-z]:[\\/]/i.test(root) && !root.split(/[\\/]/).includes(".."))
      candidates.push(path.join(root, relative));
  };
  const args = [];
  if (app.id) {
    try {
      if (installed(app.id.split("!")[0])) add(env.SystemRoot, "explorer.exe");
    } catch {
      throw Error("Could not check whether " + app.label + " is installed.");
    }
    args.push("shell:AppsFolder\\" + app.id);
  } else {
    for (const root of new Set([
      env.ProgramFiles,
      env.ProgramW6432,
      env["ProgramFiles(x86)"],
    ]))
      for (const relative of app.paths) add(root, relative);
    if (app.user) add(env.LOCALAPPDATA, app.user);
  }
  const file = candidates.find(exists);
  if (!file)
    throw Error(
      app.label + " was not found in a standard Windows installation.",
    );
  try {
    const child = run(file, args, {
      detached: true,
      stdio: "ignore",
      shell: false,
    });
    await once(child, "spawn");
    child.unref();
  } catch {
    // A spawn error can contain the user's full installation path.
    throw Error("Could not open " + app.label + ".");
  }
}

let cachedDynamicApps = null;
function normalizeAppKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\.app$/i, "")
    .replace(/\s+app$/i, "")
    .replace(/\s+/g, " ");
}

function scanStartMenuDir(dir, entries) {
  let items;
  try {
    items = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const item of items) {
    const full = join(dir, item.name);
    if (item.isDirectory()) {
      scanStartMenuDir(full, entries);
    } else if (/\.(lnk|url)$/i.test(item.name)) {
      const label = basename(item.name, extname(item.name));
      const key = normalizeAppKey(label);
      if (key && !entries.has(key))
        entries.set(key, { type: "shortcut", target: full, label });
    }
  }
}

async function discoverWindowsApps(force = false) {
  if (process.platform !== "win32") return new Map();
  if (cachedDynamicApps && !force) return cachedDynamicApps;
  const entries = new Map();
  try {
    const { stdout } = await execFileAsync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "Get-StartApps | ConvertTo-Json -Compress",
      ],
      { timeout: 6000, windowsHide: true },
    );
    const parsed = JSON.parse(stdout || "[]");
    const list = Array.isArray(parsed) ? parsed : [parsed];
    for (const item of list) {
      if (!item?.Name || !item?.AppID) continue;
      const key = normalizeAppKey(item.Name);
      if (key && !entries.has(key)) {
        entries.set(key, {
          type: "appid",
          target: item.AppID,
          label: item.Name,
        });
      }
    }
  } catch {
    // Fall back to Start Menu scan if PowerShell is unavailable.
  }
  for (const root of [
    process.env.APPDATA &&
      join(
        process.env.APPDATA,
        "Microsoft",
        "Windows",
        "Start Menu",
        "Programs",
      ),
    process.env.ProgramData &&
      join(
        process.env.ProgramData,
        "Microsoft",
        "Windows",
        "Start Menu",
        "Programs",
      ),
  ]) {
    if (root) scanStartMenuDir(root, entries);
  }
  cachedDynamicApps = entries;
  return entries;
}

function findBestDynamicMatch(entries, key) {
  if (entries.has(key)) return entries.get(key);
  const compact = key.replace(/\s+/g, "");
  for (const [k, v] of entries) {
    if (k.replace(/\s+/g, "") === compact) return v;
  }
  for (const [k, v] of entries) {
    if (k.startsWith(key + " ") || k.includes(key)) return v;
  }
  return null;
}

async function openDynamicWindowsApp(name, openPath) {
  const key = normalizeAppKey(name);
  if (!key) throw Error("Unsupported app");
  let entries = await discoverWindowsApps(false);
  let match = findBestDynamicMatch(entries, key);
  if (!match) {
    entries = await discoverWindowsApps(true);
    match = findBestDynamicMatch(entries, key);
  }
  if (match?.type === "appid") {
    const explorer = join(
      process.env.SystemRoot || "C:\\Windows",
      "explorer.exe",
    );
    const child = spawn(explorer, ["shell:AppsFolder\\" + match.target], {
      detached: true,
      stdio: "ignore",
      shell: false,
    });
    await once(child, "spawn");
    child.unref();
    return;
  }
  if (match?.type === "shortcut" && typeof openPath === "function") {
    const err = await openPath(match.target);
    if (err) throw Error("Could not open " + match.label + ".");
    return;
  }
  if (/^[a-z0-9._+-]+$/i.test(key)) {
    try {
      const { stdout } = await execFileAsync("where.exe", [key], {
        timeout: 3000,
        windowsHide: true,
      });
      const exe = String(stdout || "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find((s) => /\.(exe|cmd|bat)$/i.test(s) && isFile(s));
      if (exe) {
        const child = spawn(exe, [], {
          detached: true,
          stdio: "ignore",
          shell: false,
        });
        await once(child, "spawn");
        child.unref();
        return;
      }
    } catch {
      // Not found on PATH.
    }
  }
  throw Error("Could not find " + name + " on Windows.");
}

module.exports = {
  windowsApps,
  openWindowsApp,
  discoverWindowsApps,
  openDynamicWindowsApp,
};
