const $ = (id) => document.getElementById(id);
let sessionToken = localStorage.getItem("rem_session") || "";
let socket = null;
let deferredInstall = null;

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstall = e;
  $("installBtn").hidden = false;
});

$("installBtn").onclick = async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice.catch(() => {});
  deferredInstall = null;
  $("installBtn").hidden = true;
};

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (sessionToken) headers.Authorization = "Bearer " + sessionToken;
  if (options.body && typeof options.body === "object") {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch(path, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    sessionToken = "";
    localStorage.removeItem("rem_session");
    showLock();
    const err = Error(data.error || "Session expired. Enter PIN again.");
    err.auth = true;
    throw err;
  }
  if (!res.ok) throw Error(data.error || "Request failed.");
  return data;
}

function showLock(message = "") {
  $("pairView").hidden = false;
  $("deckView").hidden = true;
  $("unpairBtn").hidden = true;
  $("connStatus").textContent = "Locked · Pair required";
  if (message) {
    $("pairError").textContent = message;
    $("pairError").hidden = false;
  }
  if (socket) {
    socket.close();
    socket = null;
  }
}

function renderStatus(s) {
  if (!s) return;
  document.documentElement.dataset.theme = s.theme || "normal";
  $("pairView").hidden = true;
  $("deckView").hidden = false;
  $("unpairBtn").hidden = false;

  const badge = $("remBadge");
  badge.textContent = !s.remRunning
    ? "REM OFF"
    : s.voice
      ? "Listening"
      : s.busy
        ? "Working"
        : "REM ON";
  badge.classList.toggle("on", !!s.remRunning);

  $("connStatus").textContent =
    (s.tunnelUrl ? "Connected Anywhere" : "Connected on LAN") +
    " · " +
    (s.remRunning ? s.lastStatus || "Ready" : "Bridge standing by");
  $("modelMeta").textContent = [s.provider, s.model]
    .filter(Boolean)
    .join(" · ");
  $("laptopVoiceBtn").textContent = s.voice
    ? "Stop Laptop Mic"
    : "Start Laptop Mic";
  $("powerMeta").textContent = s.macAddress
    ? `Laptop NIC ${s.macAddress}${s.wolNote ? " · " + s.wolNote : ""}`
    : s.wolNote || "";

  if (s.lastReply) {
    $("replyBox").textContent = s.lastReply;
    $("replyBox").hidden = false;
  } else {
    $("replyBox").hidden = true;
  }

  if (Array.isArray(s.themes)) {
    const grid = $("themeGrid");
    if (!grid.childElementCount) {
      for (const item of s.themes) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.themeId = item.id;
        btn.textContent = `${item.name} · ${item.label.split("·")[0].trim()}`;
        btn.onclick = () =>
          api("/api/theme", { method: "POST", body: { theme: item.id } })
            .then((r) => renderStatus(r.status))
            .catch((e) => showToast(e.message));
        grid.appendChild(btn);
      }
    }
    for (const btn of grid.children) {
      btn.classList.toggle("active-theme", btn.dataset.themeId === s.theme);
    }
  }
}

function showToast(text) {
  $("replyBox").textContent = text;
  $("replyBox").hidden = false;
}

let pollTimer = null;
function startStatusPoll() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    if ($("deckView").hidden || socket?.readyState === 1) return;
    api("/api/status")
      .then(renderStatus)
      .catch(() => {});
  }, 3000);
}
function connectWs() {
  startStatusPoll();
  if (socket && socket.readyState <= 1) return;
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const qs = sessionToken ? `?token=${encodeURIComponent(sessionToken)}` : "";
  socket = new WebSocket(`${proto}//${location.host}/ws${qs}`);
  socket.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg?.type === "status" && msg.data) renderStatus(msg.data);
    } catch {}
  };
  socket.onclose = (ev) => {
    if (ev.code === 4001) return showLock("Pairing reset on laptop.");
    if (!$("deckView").hidden) setTimeout(connectWs, 2500);
  };
}

async function completePair(payload) {
  stopBootRetry();
  $("pairError").hidden = true;
  const res = await fetch("/api/pair", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.error || "Invalid PIN or pairing link.");
  if (data.session) {
    sessionToken = data.session;
    localStorage.setItem("rem_session", sessionToken);
  }
  renderStatus(data.status);
  connectWs();
}

$("pairForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await completePair({ pin: $("pinInput").value.trim() });
    $("pinInput").value = "";
  } catch (err) {
    $("pairError").textContent = err.message;
    $("pairError").hidden = false;
  }
};

$("unpairBtn").onclick = async () => {
  await api("/api/unpair", { method: "POST" }).catch(() => {});
  sessionToken = "";
  localStorage.removeItem("rem_session");
  showLock();
};

$("powerOnBtn").onclick = () =>
  api("/api/power", { method: "POST", body: { action: "on" } })
    .then((r) => renderStatus(r.status))
    .catch((e) => showToast(e.message));
$("powerOffBtn").onclick = () =>
  api("/api/power", { method: "POST", body: { action: "off" } })
    .then((r) => renderStatus(r.status))
    .catch((e) => showToast(e.message));
$("showBarBtn").onclick = () =>
  api("/api/power", { method: "POST", body: { action: "show" } })
    .then((r) => renderStatus(r.status))
    .catch((e) => showToast(e.message));
$("hideBarBtn").onclick = () =>
  api("/api/power", { method: "POST", body: { action: "hide" } })
    .then((r) => renderStatus(r.status))
    .catch((e) => showToast(e.message));

$("cmdForm").onsubmit = async (e) => {
  e.preventDefault();
  const text = $("cmdInput").value.trim();
  if (!text) return;
  $("cmdInput").value = "";
  try {
    const r = await api("/api/command", { method: "POST", body: { text } });
    renderStatus(r.status);
  } catch (err) {
    showToast(err.message);
  }
};

$("laptopVoiceBtn").onclick = () =>
  api("/api/voice", { method: "POST", body: { action: "toggle" } })
    .then((r) => renderStatus(r.status))
    .catch((e) => showToast(e.message));

$("stopTaskBtn").onclick = () =>
  api("/api/voice", { method: "POST", body: { action: "stop" } })
    .then((r) => renderStatus(r.status))
    .catch((e) => showToast(e.message));

$("ytForm").onsubmit = async (e) => {
  e.preventDefault();
  const query = $("ytInput").value.trim();
  try {
    const action = query ? "youtube_search" : "open_youtube";
    const r = await api("/api/quick", {
      method: "POST",
      body: { action, query },
    });
    $("ytInput").value = "";
    renderStatus(r.status);
  } catch (err) {
    showToast(err.message);
  }
};

for (const btn of document.querySelectorAll("[data-quick]")) {
  btn.onclick = () =>
    api("/api/quick", {
      method: "POST",
      body: { action: btn.dataset.quick },
    })
      .then((r) => renderStatus(r.status))
      .catch((e) => showToast(e.message));
}

$("peekBtn").onclick = async () => {
  $("screenHint").textContent = "Capturing laptop screen…";
  try {
    const r = await api("/api/screen");
    if (r.image) {
      $("screenImg").src = r.image;
      $("screenImg").hidden = false;
      $("screenHint").textContent =
        "Captured " + new Date().toLocaleTimeString();
    }
  } catch (err) {
    $("screenHint").textContent = err.message;
  }
};

const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SpeechRec) {
  $("dictateBtn").hidden = true;
} else {
  let rec = null;
  $("dictateBtn").onclick = () => {
    if (rec) {
      rec.stop();
      return;
    }
    rec = new SpeechRec();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = false;
    $("dictateBtn").textContent = "⏹";
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        $("cmdInput").value = spoken;
        $("cmdForm").requestSubmit();
      }
    };
    rec.onend = () => {
      rec = null;
      $("dictateBtn").textContent = "🎙";
    };
    rec.onerror = () => {
      rec = null;
      $("dictateBtn").textContent = "🎙";
    };
    rec.start();
  };
}

let bootRetryTimer = null;

function stopBootRetry() {
  if (bootRetryTimer) {
    clearTimeout(bootRetryTimer);
    bootRetryTimer = null;
  }
}

async function bootSession() {
  stopBootRetry();
  try {
    const s = await api("/api/status");
    renderStatus(s);
    connectWs();
  } catch (err) {
    if (!err?.auth && sessionToken) {
      showLock(err?.message || "Reconnecting to REM laptop bridge…");
      $("connStatus").textContent = "Reconnecting…";
      bootRetryTimer = setTimeout(() => {
        if ($("deckView").hidden && sessionToken) bootSession();
      }, 2500);
      return;
    }
    showLock();
  }
}

(async () => {
  const pairSource = `${location.hash || ""} ${location.search || ""}`;
  const m = /pair=([a-f0-9]+)/i.exec(pairSource);
  if (m) {
    history.replaceState(null, "", location.pathname);
    try {
      await completePair({ pairToken: m[1] });
      return;
    } catch (err) {
      showLock(err.message);
      return;
    }
  }
  await bootSession();
})();
