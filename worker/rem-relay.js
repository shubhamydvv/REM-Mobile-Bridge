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
      return new Response(
        JSON.stringify({
          error: "REM laptop bridge is starting up. Retry in a few seconds.",
        }),
        {
          status: 503,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        },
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
        return new Response(
          JSON.stringify({
            error: "REM laptop bridge is reconnecting. Retry in a few seconds.",
          }),
          {
            status: 503,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          },
        );
      }
      return upstreamRes;
    } catch {
      return new Response(
        JSON.stringify({ error: "Unable to reach REM laptop bridge." }),
        {
          status: 503,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        },
      );
    }
  },
};
