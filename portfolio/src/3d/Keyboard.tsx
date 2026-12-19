import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const KEY_COLS = 14;
const KEY_ROWS = 4;

export function Keyboard() {
  const keysRef = useRef<THREE.InstancedMesh>(null);

  const keyTransforms = useMemo(() => {
    const list: Array<{ pos: [number, number, number]; scaleX: number }> = [];
    const startX = -0.235;
    const startZ = -0.052;
    const stepX = 0.036;
    const stepZ = 0.034;

    for (let r = 0; r < KEY_ROWS; r++) {
      for (let c = 0; c < KEY_COLS; c++) {
        list.push({
          pos: [startX + c * stepX, 0.016, startZ + r * stepZ],
          scaleX: 1,
        });
      }
    }

    // Bottom modifier + spacebar row
    const modX = [-0.235, -0.195, -0.155, 0.0, 0.145, 0.188, 0.233];
    const modW = [1.1, 1.0, 1.1, 5.4, 1.1, 1.0, 1.1];
    modX.forEach((x, idx) => {
      list.push({
        pos: [x, 0.016, startZ + 4 * stepZ],
        scaleX: modW[idx],
      });
    });

    return list;
  }, []);

  useEffect(() => {
    const mesh = keysRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    keyTransforms.forEach((k, idx) => {
      dummy.position.set(k.pos[0], k.pos[1], k.pos[2]);
      dummy.scale.set(k.scaleX, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [keyTransforms]);

  return (
    <group position={[-0.08, 0.016, 0.16]} rotation={[0.08, 0, 0]}>
      {/* CNC brushed-aluminum body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.02, 0.21]} />
        <meshStandardMaterial
          color="#131926"
          roughness={0.34}
          metalness={0.78}
        />
      </mesh>

      {/* Soft electric-blue underglow plate */}
      <mesh position={[0, 0.009, 0]}>
        <boxGeometry args={[0.525, 0.003, 0.178]} />
        <meshStandardMaterial
          color="#1d4ed8"
          emissive="#3b82f6"
          emissiveIntensity={1.25}
          roughness={0.25}
        />
      </mesh>

      {/* All mechanical keycaps in a single instanced draw call */}
      <instancedMesh
        ref={keysRef}
        args={[undefined, undefined, keyTransforms.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.028, 0.012, 0.026]} />
        <meshStandardMaterial
          color="#182032"
          roughness={0.42}
          metalness={0.22}
        />
      </instancedMesh>
    </group>
  );
}
