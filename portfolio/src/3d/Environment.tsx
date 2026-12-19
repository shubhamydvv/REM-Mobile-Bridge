import { MeshReflectorMaterial } from "@react-three/drei";
import type { QualityTier } from "../utils/webglDetect";

interface EnvironmentProps {
  qualityTier: QualityTier;
}

export function Environment({ qualityTier }: EnvironmentProps) {
  return (
    <>
      <color attach="background" args={["#03050a"]} />
      <fog attach="fog" args={["#03050a", 3.6, 11.5]} />

      {/* Grounded obsidian studio floor at base of desk legs (y = -0.78) */}
      <mesh
        position={[0, -0.78, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow={qualityTier !== "LOW"}
      >
        <planeGeometry args={[24, 24]} />
        {qualityTier === "HIGH" ? (
          <MeshReflectorMaterial
            blur={[280, 90]}
            resolution={512}
            mixBlur={1}
            mixStrength={14}
            roughness={0.85}
            depthScale={1.1}
            minDepthThreshold={0.45}
            maxDepthThreshold={1.4}
            color="#050811"
            metalness={0.45}
            mirror={0.35}
          />
        ) : (
          <meshStandardMaterial
            color="#050811"
            roughness={0.62}
            metalness={0.35}
          />
        )}
      </mesh>
    </>
  );
}
