import { ExternalLink, Layers, PlayCircle, ShieldCheck } from "lucide-react";
import { useOsStore } from "../../../store/useOsStore";

export function OverviewApp() {
  const openApp = useOsStore((s) => s.openApp);

  return (
    <div className="app-pane">
      <div className="hero-banner-card">
        <div className="hero-banner-copy">
          <span className="pill-tag">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>FLAGSHIP PROJECT · SHUBHAM YADAV</span>
          </span>
          <h2>REM Mobile Bridge</h2>
          <p>
            A voice-first Windows AI desktop agent bridged to an installable
            mobile PWA through a permanent, zero-domain Cloudflare Workers + KV
            relay with HMAC-SHA256 sessions and encrypted QR/PIN pairing.
          </p>
          <div className="app-btn-row">
            <button
              type="button"
              className="primary-btn"
              onClick={() => openApp("showcase")}
            >
              <Layers size={15} aria-hidden="true" />
              <span>Open Visual Showcase</span>
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => openApp("simulator")}
            >
              <PlayCircle size={15} aria-hidden="true" />
              <span>Try Relay Simulator</span>
            </button>
            <a
              className="secondary-btn"
              href="https://github.com/shubhamydvv/REM-Mobile-Bridge"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>GitHub Repo</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      <div className="metrics-row">
        <div className="metric-box">
          <strong>437</strong>
          <span>Automated Tests Passing</span>
        </div>
        <div className="metric-box">
          <strong>0</strong>
          <span>Paid Domains Needed</span>
        </div>
        <div className="metric-box">
          <strong>HMAC</strong>
          <span>Signed Cookies &amp; Lockout</span>
        </div>
        <div className="metric-box">
          <strong>7</strong>
          <span>Adaptive Theme Personas</span>
        </div>
      </div>

      <div className="three-col-cards">
        <article className="glass-card">
          <h3>The Problem</h3>
          <p>
            Desktop AI assistants stay locked to the laptop desk, while free
            anonymous tunnels rotate their URL on every reboot—breaking mobile
            bookmarks and active PWA sessions.
          </p>
        </article>
        <article className="glass-card">
          <h3>The Architecture</h3>
          <p>
            An always-on Windows loopback daemon registers fresh tunnels into
            Cloudflare Workers KV silently on boot while the phone connects to
            one permanent relay origin forever.
          </p>
        </article>
        <article className="glass-card">
          <h3>Delivered Craft</h3>
          <p>
            Supports remote desktop wake, live screen peek, native media keys
            via <code>koffi</code>, custom PIN policy, zero-dependency QR SVG,
            and MIT OpenSky lineage credit.
          </p>
        </article>
      </div>
    </div>
  );
}
