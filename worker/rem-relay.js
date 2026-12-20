const QUICK_TUNNEL_RE = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i;

async function timingSafeEqualStr(a, b) {
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(String(a || ""))),
    crypto.subtle.digest("SHA-256", enc.encode(String(b || ""))),
  ]);
  const va = new Uint8Array(da);
  const vb = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

function unavailableResponse(request, message) {
  const accept = request.headers.get("accept") || "";
  if (
    (request.method === "GET" || request.method === "HEAD") &&
    accept.includes("text/html") &&
    !new URL(request.url).pathname.startsWith("/api/")
  ) {
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="3"><title>REM Mobile · Reconnecting</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#06080f;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:24px}.card{max-width:360px;padding:24px;border-radius:18px;background:rgba(15,23,42,.8);border:1px solid rgba(255,255,255,.12)}.muted{color:#94a3b8;font-size:14px;line-height:1.5}</style></head><body><div class="card"><h3>REM Mobile</h3><p class="muted">${message}</p><p class="muted">Retrying automatically…</p></div></body></html>`;
    return new Response(html, {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
  return new Response(JSON.stringify({ error: message }), {
    status: 503,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/_rem/register" && request.method === "POST") {
      if (!env.REM_REGISTER_SECRET) {
        return Response.json(
          { error: "Relay secret not configured." },
          { status: 500 },
        );
      }
      const provided = request.headers.get("x-rem-register") || "";
      if (!(await timingSafeEqualStr(provided, env.REM_REGISTER_SECRET))) {
        return Response.json({ error: "Forbidden" }, { status: 403 });
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "Invalid JSON" }, { status: 400 });
      }
      const upstream = String(body?.url || "").trim();
      if (!QUICK_TUNNEL_RE.test(upstream)) {
        return Response.json({ error: "Invalid tunnel URL" }, { status: 400 });
      }
      await env.REM_KV.put(
        "upstream",
        JSON.stringify({ url: upstream, updatedAt: Date.now() }),
      );
      return Response.json({ ok: true, upstream });
    }

    const stored = await env.REM_KV.get("upstream", "json");
    if (url.pathname === "/_rem/health") {
      return Response.json({ ok: true, linked: Boolean(stored?.url) });
    }

    const upstreamBase = String(stored?.url || "").trim();
    if (!QUICK_TUNNEL_RE.test(upstreamBase)) {
      return unavailableResponse(
        request,
        "REM laptop bridge is starting up. Retry in a few seconds.",
      );
    }

    const target = new URL(url.pathname + url.search, upstreamBase);
    const headers = new Headers(request.headers);
    headers.delete("host");

    const init = {
      method: request.method,
      headers,
      redirect: "manual",
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
    }

    try {
      const upstreamRes = await fetch(target.toString(), init);
      if (upstreamRes.status === 530 || upstreamRes.status === 502) {
        return unavailableResponse(
          request,
          "REM laptop bridge is reconnecting. Retry in a few seconds.",
        );
      }
      return upstreamRes;
    } catch {
      return unavailableResponse(request, "Unable to reach REM laptop bridge.");
    }
  },
};
