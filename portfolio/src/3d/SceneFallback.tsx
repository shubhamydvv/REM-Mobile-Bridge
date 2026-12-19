export function SceneFallback() {
  return (
    <mesh position={[0, 0.32, -0.25]}>
      <boxGeometry args={[1.2, 0.56, 0.04]} />
      <meshBasicMaterial color="#1d4ed8" wireframe transparent opacity={0.25} />
    </mesh>
  );
}
