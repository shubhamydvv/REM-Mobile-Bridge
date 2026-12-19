export function Mouse() {
  return (
    <group position={[0.38, 0.016, 0.18]} rotation={[0, -0.08, 0]}>
      {/* Sculpted matte obsidian chassis */}
      <mesh scale={[0.92, 0.56, 1.48]} castShadow receiveShadow>
        <sphereGeometry args={[0.044, 28, 20]} />
        <meshStandardMaterial
          color="#121724"
          roughness={0.3}
          metalness={0.45}
        />
      </mesh>

      {/* Metallic anodized scroll accent */}
      <mesh position={[0, 0.021, -0.024]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.006, 0.006, 0.014, 18]} />
        <meshStandardMaterial
          color="#60a5fa"
          emissive="#3b82f6"
          emissiveIntensity={0.85}
          roughness={0.2}
          metalness={0.8}
        />
      </mesh>
    </group>
  );
}
