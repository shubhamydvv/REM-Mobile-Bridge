import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { useOsStore } from "../store/useOsStore";
import { CameraController } from "./CameraController";
import { Environment } from "./Environment";
import { Lighting } from "./Lighting";
import { Particles } from "./Particles";
import { SceneFallback } from "./SceneFallback";
import { WorkstationModel } from "./WorkstationModel";

interface BoundaryProps {
  onFail: () => void;
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export default function WorkstationScene() {
  const phase = useOsStore((s) => s.phase);
  const qualityTier = useOsStore((s) => s.qualityTier);
  const reducedMotion = useOsStore((s) => s.reducedMotion);
  const monitorHovered = useOsStore((s) => s.monitorHovered);
  const setMonitorHovered = useOsStore((s) => s.setMonitorHovered);
  const completeTransition = useOsStore((s) => s.completeTransition);
  const markMilestone = useOsStore((s) => s.markMilestone);
  const setSceneMounted = useOsStore((s) => s.setSceneMounted);
  const setEngineReady = useOsStore((s) => s.setEngineReady);
  const setWebglFailed = useOsStore((s) => s.setWebglFailed);

  const [tabVisible, setTabVisible] = useState(
    () => typeof document === "undefined" || !document.hidden,
  );

  useEffect(() => {
    setSceneMounted();
    markMilestone("workstation");
    function onVis() {
      setTabVisible(!document.hidden);
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [markMilestone, setSceneMounted]);

  const dpr: [number, number] =
    qualityTier === "HIGH"
      ? [1, 2]
      : qualityTier === "MEDIUM"
        ? [1, 1.5]
        : [0.75, 1];

  const isInteractiveInspect = phase === "inspect";

  return (
    <SceneErrorBoundary onFail={() => setWebglFailed(true)}>
      <div
        className={`scene-layer ${isInteractiveInspect ? "inspecting" : ""}`}
        aria-hidden={!isInteractiveInspect}
      >
        <Canvas
          shadows={qualityTier !== "LOW"}
          dpr={dpr}
          frameloop={tabVisible ? "always" : "never"}
          camera={{ position: [0.42, 0.44, 1.98], fov: 42, near: 0.1, far: 30 }}
          gl={{
            antialias: qualityTier !== "LOW",
            powerPreference: "high-performance",
            alpha: false,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              setWebglFailed(true);
            });
            setEngineReady();
            markMilestone("visualEngine");
          }}
        >
          <Suspense fallback={<SceneFallback />}>
            <Environment qualityTier={qualityTier} />
            <Lighting
              qualityTier={qualityTier}
              monitorHovered={monitorHovered}
            />
            <WorkstationModel
              monitorHovered={monitorHovered}
              onMonitorHoverChange={setMonitorHovered}
              reducedMotion={reducedMotion}
            />
            <Particles
              qualityTier={qualityTier}
              reducedMotion={reducedMotion}
            />
            <CameraController
              phase={phase}
              reducedMotion={reducedMotion}
              onTransitionComplete={completeTransition}
            />
          </Suspense>
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
