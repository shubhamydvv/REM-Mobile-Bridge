import { useEffect, useState } from "react";
import { Eye, RotateCcw, Sliders, Volume2, VolumeX } from "lucide-react";
import { useOsStore } from "../../store/useOsStore";

export function Taskbar() {
  const activeApp = useOsStore((s) => s.activeApp);
  const windows = useOsStore((s) => s.windows);
  const phase = useOsStore((s) => s.phase);
  const qualityTier = useOsStore((s) => s.qualityTier);
  const soundEnabled = useOsStore((s) => s.soundEnabled);
  const webglSupported = useOsStore((s) => s.webglSupported);
  const webglFailed = useOsStore((s) => s.webglFailed);
  const openApp = useOsStore((s) => s.openApp);
  const setCameraMode = useOsStore((s) => s.setCameraMode);
  const replayBoot = useOsStore((s) => s.replayBoot);
  const toggleSound = useOsStore((s) => s.toggleSound);

  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const canInspect = webglSupported && !webglFailed;
  const activeTitle = windows[activeApp]?.title ?? "REM OS";

  return (
    <header className="os-taskbar" aria-label="REM OS Top Bar">
      <div className="taskbar-left">
        <button
          type="button"
          className="taskbar-brand"
          onClick={() => openApp("overview")}
          aria-label="Focus REM OS Overview"
        >
          <img src="/assets/icon.png" alt="" width={18} height={18} />
          <strong>REM OS</strong>
        </button>
        <span className="taskbar-sep" aria-hidden="true" />
        <span className="taskbar-active-app">{activeTitle}</span>
      </div>

      <div className="taskbar-right">
        {canInspect && (
          <button
            type="button"
            className={`taskbar-pill ${phase === "inspect" ? "active" : ""}`}
            onClick={() =>
              setCameraMode(phase === "inspect" ? "desktop" : "inspect")
            }
            aria-label={
              phase === "inspect"
                ? "Return to desktop interface"
                : "Inspect 3D workstation environment"
            }
          >
            <Eye size={13} aria-hidden="true" />
            <span>{phase === "inspect" ? "Return to OS" : "3D Desk"}</span>
          </button>
        )}

        <button
          type="button"
          className="taskbar-pill"
          onClick={() => openApp("settings")}
          aria-label={`Visual quality ${qualityTier}. Open settings`}
        >
          <Sliders size={13} aria-hidden="true" />
          <span>{qualityTier}</span>
        </button>

        <button
          type="button"
          className="taskbar-icon-btn"
          onClick={toggleSound}
          aria-label={soundEnabled ? "Mute audio" : "Unmute audio"}
          title={soundEnabled ? "Mute UI sounds" : "Enable UI sounds"}
        >
          {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>

        <button
          type="button"
          className="taskbar-icon-btn"
          onClick={replayBoot}
          aria-label="Replay REM OS boot sequence"
          title="Replay Boot Sequence"
        >
          <RotateCcw size={13} />
        </button>

        <time className="taskbar-clock">{clock}</time>
      </div>
    </header>
  );
}
