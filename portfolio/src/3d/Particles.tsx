import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { QualityTier } from "../utils/webglDetect";

interface ParticlesProps {
  qualityTier: QualityTier;
  reducedMotion: boolean;
}

export function Particles({ qualityTier, reducedMotion }: ParticlesProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const count = qualityTier === "HIGH" ? 85 : qualityTier === "MEDIUM" ? 42 : 14;

  const { positions, spriteTexture } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 4.4;
      pos[i * 3 + 1] = -0.3 + Math.random() * 2.1;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 3.2;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
      grad.addColorStop(0, "rgba(147, 197, 253, 0.9)");
      grad.addColorStop(0.4, "rgba(59, 130, 246, 0.35)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 32, 32);
    }
    const texture = new THREE.CanvasTexture(canvas);
    return { positions: pos, spriteTexture: texture };
  }, [count]);

  useEffect(() => {
    return () => {
      spriteTexture.dispose();
    };
  }, [spriteTexture]);

  useFrame((_, delta) => {
    if (reducedMotion || !pointsRef.current) return;
    pointsRef.current.rotation.y += delta * 0.025;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.032}
        map={spriteTexture}
        transparent
        opacity={0.48}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
