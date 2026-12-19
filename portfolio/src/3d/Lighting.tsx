import type { QualityTier } from "../utils/webglDetect";

interface LightingProps {
  qualityTier: QualityTier;
  monitorHovered: boolean;
}

export function Lighting({ qualityTier, monitorHovered }: LightingProps) {
  const shadowsEnabled = qualityTier !== "LOW";
  const shadowSize = qualityTier === "HIGH" ? 2048 : 1024;

  return (
    <>
      <ambientLight intensity={0.26} color="#93c5fd" />

      {/* Overhead studio softbox key light */}
      <directionalLight
        position={[1.8, 3.2, 2.4]}
        intensity={1.35}
        color="#e2e8f0"
        castShadow={shadowsEnabled}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={0.5}
        shadow-camera-far={9}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={2}
        shadow-camera-bottom={-2}
        shadow-bias={-0.0005}
      />

      {/* Soft electric-blue studio rim light */}
      <spotLight
        position={[-2.2, 2.1, -1.6]}
        angle={0.55}
        penumbra={0.85}
        intensity={monitorHovered ? 3.1 : 2.3}
        color="#38bdf8"
      />

      {/* Subtle violet secondary edge fill */}
      <pointLight
        position={[2.1, 1.1, -1.3]}
        intensity={1.15}
        distance={6}
        color="#8b5cf6"
      />

      {/* Responsive screen glow bounce onto desk mat */}
      <pointLight
        position={[0, 0.42, 0.22]}
        intensity={monitorHovered ? 0.95 : 0.52}
        distance={2.2}
        color="#60a5fa"
      />
    </>
  );
}
