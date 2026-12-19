import { Eye, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useOsStore } from "../../../store/useOsStore";
import type { QualityTier } from "../../../utils/webglDetect";

const TIERS: Array<{
  id: QualityTier;
  desc: string;
}> = [
  {
    id: "HIGH",
    desc: "High DPR, 2048px shadows, floor reflections, 85 dust motes",
  },
  {
    id: "MEDIUM",
    desc: "Balanced DPR, 1024px shadows, matte studio floor, 42 dust motes",
  },
  {
    id: "LOW",
    desc: "Battery/mobile optimized DPR, minimal shadows, 14 dust motes",
  },
];

export function SettingsApp() {
  const qualityTier = useOsStore((s) => s.qualityTier);
  const setQualityTier = useOsStore((s) => s.setQualityTier);
  const soundEnabled = useOsStore((s) => s.soundEnabled);
  const toggleSound = useOsStore((s) => s.toggleSound);
  const webglSupported = useOsStore((s) => s.webglSupported);
  const webglFailed = useOsStore((s) => s.webglFailed);
  const reducedMotion = useOsStore((s) => s.reducedMotion);
  const setCameraMode = useOsStore((s) => s.setCameraMode);
  const replayBoot = useOsStore((s) => s.replayBoot);

  const webglActive = webglSupported && !webglFailed;

  return (
    <div className="app-pane">
      <div className="glass-card">
        <h3>Graphics Quality</h3>
        <p className="muted-sm">
          Adjust Three.js rendering resolution, shadow buffers, floor
          reflections, and studio particles in real time.
        </p>

        <div className="quality-options">
          {TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`quality-btn ${qualityTier === t.id ? "active" : ""}`}
              onClick={() => setQualityTier(t.id)}
              disabled={!webglActive}
            >
              <strong>{t.id}</strong>
              <span>{t.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="two-col-grid">
        <div className="glass-card">
          <h3>System Preferences</h3>
          <div className="settings-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={toggleSound}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>UI Sound Effects: {soundEnabled ? "On" : "Muted"}</span>
            </button>

            {webglActive && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setCameraMode("inspect")}
              >
                <Eye size={14} />
                <span>Inspect 3D Workstation</span>
              </button>
            )}

            <button
              type="button"
              className="secondary-btn"
              onClick={replayBoot}
            >
              <RotateCcw size={14} />
              <span>Replay Boot Sequence</span>
            </button>
          </div>
        </div>

        <div className="glass-card">
          <h3>Visual Engine Status</h3>
          <dl className="diag-list">
            <div>
              <dt>Renderer Mode</dt>
              <dd>{webglActive ? "Three.js WebGL Active" : "2D Glass Fallback"}</dd>
            </div>
            <div>
              <dt>Active Profile</dt>
              <dd>{qualityTier}</dd>
            </div>
            <div>
              <dt>Reduced Motion</dt>
              <dd>{reducedMotion ? "Enabled" : "Standard Motion"}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
