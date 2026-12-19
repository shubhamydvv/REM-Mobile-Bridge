import { lazy, Suspense, useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import { BootScreen } from "./components/boot/BootScreen";
import { Desktop } from "./components/desktop/Desktop";
import { FallbackWorkstation2D } from "./components/fallback/FallbackWorkstation2D";
import { useOsStore } from "./store/useOsStore";

const WorkstationScene = lazy(() => import("./3d/WorkstationScene"));

export function App() {
  const phase = useOsStore((s) => s.phase);
  const webglSupported = useOsStore((s) => s.webglSupported);
  const webglFailed = useOsStore((s) => s.webglFailed);
  const sceneMounted = useOsStore((s) => s.sceneMounted);
  const engineReady = useOsStore((s) => s.engineReady);
  const markMilestone = useOsStore((s) => s.markMilestone);

  const use3D = webglSupported && !webglFailed;

  useEffect(() => {
    if (phase !== "booting") return;

    markMilestone("environment");
    const uiTimer = window.setTimeout(() => markMilestone("uiInterface"), 220);

    const extraTimers: number[] = [];
    if (!use3D || sceneMounted) {
      extraTimers.push(
        window.setTimeout(() => markMilestone("workstation"), 420),
      );
    }
    if (!use3D || engineReady) {
      extraTimers.push(
        window.setTimeout(() => markMilestone("visualEngine"), 620),
      );
    }

    return () => {
      window.clearTimeout(uiTimer);
      for (const t of extraTimers) window.clearTimeout(t);
    };
  }, [phase, use3D, sceneMounted, engineReady, markMilestone]);

  return (
    <div className={`rem-os-root phase-${phase}`}>
      {use3D ? (
        <Suspense fallback={<FallbackWorkstation2D />}>
          <WorkstationScene />
        </Suspense>
      ) : (
        <FallbackWorkstation2D />
      )}

      <AnimatePresence>
        {(phase === "booting" || phase === "welcome") && <BootScreen />}
      </AnimatePresence>

      <Desktop />
    </div>
  );
}
