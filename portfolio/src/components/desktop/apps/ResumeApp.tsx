import { useState } from "react";
import { Check, Copy } from "lucide-react";

const RESUME_BULLETS = [
  "REM Mobile Bridge — Engineered an installable cross-device PWA and Electron companion daemon enabling remote PC power control, voice dictation, media keys, and live screen peek over authenticated WebSockets with HTTP polling fallback.",
  "Built a permanent zero-domain Cloudflare Workers + KV relay with automatic tunnel re-registration on reboot, eliminating ephemeral URL rotation while preserving same-origin session cookies.",
  "Implemented defense-in-depth security: HMAC-SHA256 sessions, URL-fragment QR pairing (zero-dependency ISO/IEC 18004 SVG encoder), custom PIN strength enforcement, 5-attempt lockout, and loopback-only RPC control backed by 437 passing automated tests.",
];

const STACK_GROUPS = [
  {
    title: "Desktop & Runtime",
    items: [
      "Node.js",
      "Electron 45",
      "JavaScript / TypeScript",
      "Koffi FFI",
      "Windows API",
      "PowerShell",
    ],
  },
  {
    title: "3D Web & Mobile",
    items: [
      "Three.js / R3F",
      "React + Zustand",
      "Framer Motion",
      "Progressive Web App",
      "WebSocket",
      "Web Speech API",
    ],
  },
  {
    title: "Cloud & Networking",
    items: [
      "Cloudflare Workers",
      "Workers KV",
      "cloudflared HTTP/2",
      "Reverse Proxying",
      "Tailscale Detection",
      "REST APIs",
    ],
  },
  {
    title: "Security & Quality",
    items: [
      "HMAC-SHA256",
      "Timing-Safe Compare",
      "Rate Limiting",
      "node:test",
      "Prettier",
      "Git / GitHub",
    ],
  },
];

export function ResumeApp() {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const text = RESUME_BULLETS.map((b) => `- ${b}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="app-pane">
      <div className="glass-card">
        <div className="card-header-row">
          <div>
            <h3>Ready-to-Paste Resume Bullets</h3>
            <p className="muted-sm">
              Copy verified engineering impact points straight into your CV or
              LinkedIn.
            </p>
          </div>
          <button type="button" className="primary-btn" onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? "Copied!" : "Copy Bullets"}</span>
          </button>
        </div>

        <ul className="resume-bullets">
          {RESUME_BULLETS.map((bullet, i) => (
            <li key={i}>{bullet}</li>
          ))}
        </ul>
      </div>

      <div className="two-col-grid">
        {STACK_GROUPS.map((group) => (
          <div key={group.title} className="glass-card">
            <h3>{group.title}</h3>
            <div className="chip-list">
              {group.items.map((item) => (
                <span key={item} className="stack-chip">
                  {item}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="two-col-grid">
        <div className="glass-card dashed">
          <span className="node-kicker">SLOT 02 // AVAILABLE</span>
          <h3>Upcoming Build Placeholder</h3>
          <p>
            Swap in your next full-stack or AI project title, live link, and
            key engineering metrics inside REM OS apps.
          </p>
        </div>
        <div className="glass-card dashed">
          <span className="node-kicker">SLOT 03 // AVAILABLE</span>
          <h3>Additional Repository Placeholder</h3>
          <p>
            Highlight another shipped backend, CLI, or cloud automation tool to
            round out your portfolio.
          </p>
        </div>
      </div>
    </div>
  );
}
