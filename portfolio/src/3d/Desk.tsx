import { useEffect, useMemo } from "react";
import * as THREE from "three";

export function Desk() {
  const materials = useMemo(() => {
    return {
      top: new THREE.MeshStandardMaterial({
        color: "#0b101b",
        roughness: 0.32,
        metalness: 0.28,
      }),
      trim: new THREE.MeshStandardMaterial({
        color: "#1b2438",
        roughness: 0.25,
        metalness: 0.78,
      }),
      leg: new THREE.MeshStandardMaterial({
        color: "#0f1522",
        roughness: 0.38,
        metalness: 0.72,
      }),
      mat: new THREE.MeshStandardMaterial({
        color: "#060911",
        roughness: 0.9,
        metalness: 0.05,
      }),
      accentGlow: new THREE.MeshStandardMaterial({
        color: "#38bdf8",
        emissive: "#2563eb",
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  return (
    <group position={[0, 0, 0]}>
      {/* Main tabletop */}
      <mesh
        position={[0, -0.028, 0]}
        receiveShadow
        castShadow
        material={materials.top}
      >
        <boxGeometry args={[2.5, 0.055, 1.15]} />
      </mesh>

      {/* Beveled dark-aluminum front trim strip */}
      <mesh position={[0, -0.054, 0.565]} material={materials.trim}>
        <boxGeometry args={[2.46, 0.012, 0.025]} />
      </mesh>

      {/* Subtle architectural rear bias rail */}
      <mesh position={[0, -0.054, -0.565]} material={materials.trim}>
        <boxGeometry args={[2.46, 0.012, 0.025]} />
      </mesh>

      {/* Desk legs grounded flush at studio floor (y = -0.78) */}
      <mesh
        position={[-1.06, -0.415, 0]}
        castShadow
        receiveShadow
        material={materials.leg}
      >
        <boxGeometry args={[0.065, 0.73, 0.88]} />
      </mesh>
      <mesh
        position={[1.06, -0.415, 0]}
        castShadow
        receiveShadow
        material={materials.leg}
      >
        <boxGeometry args={[0.065, 0.73, 0.88]} />
      </mesh>

      {/* Crossbar structural beam */}
      <mesh position={[0, -0.62, -0.25]} material={materials.trim}>
        <boxGeometry args={[2.06, 0.032, 0.045]} />
      </mesh>

      {/* Wide acoustic/felt desk mat */}
      <mesh
        position={[0, 0.004, 0.14]}
        receiveShadow
        material={materials.mat}
      >
        <boxGeometry args={[1.28, 0.006, 0.52]} />
      </mesh>

      {/* Minimal wireless dock puck on right side of desk */}
      <group position={[0.78, 0.006, 0.06]}>
        <mesh receiveShadow castShadow material={materials.trim}>
          <cylinderGeometry args={[0.075, 0.082, 0.012, 36]} />
        </mesh>
        <mesh position={[0, 0.007, 0]} material={materials.accentGlow}>
          <torusGeometry args={[0.052, 0.0022, 12, 40]} />
        </mesh>
      </group>
    </group>
  );
}
