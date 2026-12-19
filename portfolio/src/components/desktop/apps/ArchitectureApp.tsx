export function ArchitectureApp() {
  return (
    <div className="app-pane">
      <div className="two-col-grid">
        <article className="glass-card">
          <span className="node-kicker">01 // CLOUD RELAY</span>
          <h3>Permanent Zero-Domain Relay</h3>
          <p>
            <code>worker/rem-relay.js</code> proxies HTTPS and WebSocket
            requests from a single fixed <code>*.workers.dev</code> origin to
            the latest <code>cloudflared</code> tunnel URL stored in Workers KV.
            Tunnel re-registration uses timing-safe secrets and strict upstream
            allow-patterns.
          </p>
        </article>

        <article className="glass-card">
          <span className="node-kicker">02 // CRYPTOGRAPHY</span>
          <h3>Defense-in-Depth Pairing</h3>
          <p>
            HMAC-SHA256 signed cookies (<code>HttpOnly; SameSite=Strict; Secure</code>),
            URL-fragment QR tokens (<code>/#pair=…</code>), custom 6-digit PIN
            policy blocking weak codes (<code>000000</code>, <code>123456</code>),
            and 5-attempt lockout protection.
          </p>
        </article>

        <article className="glass-card">
          <span className="node-kicker">03 // NATIVE CONTROL</span>
          <h3>Always-On Daemon &amp; Windows FFI</h3>
          <p>
            Runs quietly from Windows startup on loopback <code>/internal</code>{" "}
            RPC so mobile wake launches Electron even after full close. Drives
            system media and volume keys natively through <code>koffi</code> FFI.
          </p>
        </article>

        <article className="glass-card">
          <span className="node-kicker">04 // MODULAR QUALITY</span>
          <h3>Plugins, Voice Tuning &amp; Checks</h3>
          <p>
            Includes an idle-sleeping anti-gravity overlay plugin (0% idle CPU),
            dynamic installed-app discovery, tuned voice alias routing, Gemini
            Live reconnect handling, and automated Prettier +{" "}
            <code>node:test</code> checks.
          </p>
        </article>
      </div>
    </div>
  );
}
