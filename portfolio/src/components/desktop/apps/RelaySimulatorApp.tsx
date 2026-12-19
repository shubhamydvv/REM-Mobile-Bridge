import { useState } from "react";
import { ArrowRight } from "lucide-react";

interface SimPreset {
  id: string;
  label: string;
  cmd: string;
  route: string;
  result: string;
}

const PRESETS: SimPreset[] = [
  {
    id: "wake",
    label: "Wake REM Desktop",
    cmd: "Wake REM Desktop & verify tunnel health",
    route: "Cloudflare KV -> Loopback /internal -> Electron Spawn",
    result:
      "REM desktop window launched in 140ms; WebSocket heartbeat synchronized.",
  },
  {
    id: "voice",
    label: "Voice App Launch",
    cmd: "Open YouTube Music & play Lo-Fi focus mix",
    route: "PWA Mic -> WSS Frame -> Voice Alias Router -> App Launcher",
    result:
      "Matched Windows application alias; dispatched native media control.",
  },
  {
    id: "peek",
    label: "Live Screen Peek",
    cmd: "Capture encrypted live desktop screen frame",
    route: "Phone Request -> HMAC Cookie Verify -> Electron DesktopCapturer",
    result:
      "Streamed compressed viewport frame over same-origin WSS relay.",
  },
  {
    id: "pin",
    label: "Rotate PIN Policy",
    cmd: "Update custom 6-digit pairing PIN policy",
    route: "Desktop Deck -> Trivial PIN Guard -> Timing-Safe Hash -> Cookie Reset",
    result:
      "Rejected trivial patterns; issued fresh cryptographic session salt.",
  },
];

export function RelaySimulatorApp() {
  const [selectedId, setSelectedId] = useState(PRESETS[0].id);
  const current = PRESETS.find((p) => p.id === selectedId) ?? PRESETS[0];

  return (
    <div className="app-pane">
      <div className="sim-header">
        <h3>Interactive Architecture Simulation</h3>
        <p>
          Select a command below to inspect how mobile PWA prompts traverse the
          permanent Cloudflare edge relay to Windows execution.
        </p>
      </div>

      <div className="sim-chips">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`tab-pill ${preset.id === current.id ? "active" : ""}`}
            onClick={() => setSelectedId(preset.id)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="sim-pipeline" aria-live="polite">
        <div className="sim-stage-card">
          <span className="node-kicker">01 · MOBILE PWA</span>
          <strong>Input Captured</strong>
          <p>{current.cmd}</p>
        </div>

        <ArrowRight className="sim-arrow" size={18} aria-hidden="true" />

        <div className="sim-stage-card">
          <span className="node-kicker">02 · CLOUDFLARE EDGE</span>
          <strong>Workers + KV Relay</strong>
          <p>{current.route}</p>
        </div>

        <ArrowRight className="sim-arrow" size={18} aria-hidden="true" />

        <div className="sim-stage-card">
          <span className="node-kicker">03 · WINDOWS DAEMON</span>
          <strong>Verified Execution</strong>
          <p>{current.result}</p>
        </div>
      </div>
    </div>
  );
}
