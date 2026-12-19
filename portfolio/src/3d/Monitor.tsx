import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface MonitorProps {
  hovered: boolean;
  onHoverChange: (hovered: boolean) => void;
  reducedMotion: boolean;
}

function drawRemOsScreen(ctx: CanvasRenderingContext2D, pulse = 0.5) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  // Midnight backdrop gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#030712");
  bg.addColorStop(0.5, "#081229");
  bg.addColorStop(1, "#0b0f24");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient blue and violet glows
  const blueGlow = ctx.createRadialGradient(
    w * 0.28,
    h * 0.35,
    10,
    w * 0.28,
    h * 0.35,
    240,
  );
  blueGlow.addColorStop(0, "rgba(56, 189, 248, 0.26)");
  blueGlow.addColorStop(1, "transparent");
  ctx.fillStyle = blueGlow;
  ctx.fillRect(0, 0, w, h);

  const violetGlow = ctx.createRadialGradient(
    w * 0.78,
    h * 0.65,
    10,
    w * 0.78,
    h * 0.65,
    220,
  );
  violetGlow.addColorStop(0, "rgba(139, 92, 246, 0.22)");
  violetGlow.addColorStop(1, "transparent");
  ctx.fillStyle = violetGlow;
  ctx.fillRect(0, 0, w, h);

  // Top translucent VisionOS menu strip
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = "#93c5fd";
  ctx.font = "600 14px 'Segoe UI', sans-serif";
  ctx.fillText("REM OS  ·  PERSONAL DIGITAL WORKSPACE", 22, 22);
  ctx.fillStyle = "#34d399";
  ctx.fillText("● RELAY ONLINE", w - 135, 22);

  // Central glassmorphic OS preview card
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(70, 74, w - 140, h - 150, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#38bdf8";
  ctx.font = "600 13px Consolas, monospace";
  ctx.fillText("VOICE-FIRST DESKTOP + CLOUDFLARE WORKERS BRIDGE", 104, 114);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 32px 'Segoe UI', sans-serif";
  ctx.fillText("REM Mobile Bridge", 104, 156);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "400 16px 'Segoe UI', sans-serif";
  ctx.fillText(
    "Shubham Yadav · Permanent KV Relay · HMAC-SHA256 · 437 Tests",
    104,
    186,
  );

  // Subtle animated acoustic frequency bars
  const bars = 24;
  for (let i = 0; i < bars; i++) {
    const wave =
      Math.abs(Math.sin(i * 0.45 + pulse * 3.1)) * 34 +
      Math.abs(Math.cos(i * 0.2)) * 12;
    ctx.fillStyle = i % 3 === 0 ? "#60a5fa" : "#38bdf8";
    ctx.fillRect(104 + i * 24, 260 - wave, 12, wave);
  }

  // Bottom dock silhouette
  ctx.fillStyle = "rgba(30, 41, 59, 0.78)";
  ctx.beginPath();
  ctx.roundRect(w * 0.25, h - 54, w * 0.5, 34, 16);
  ctx.fill();
}

export function Monitor({
  hovered,
  onHoverChange,
  reducedMotion,
}: MonitorProps) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  const { screenCanvas, screenTexture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 384;
    const ctx = canvas.getContext("2d");
    if (ctx) drawRemOsScreen(ctx, 0.4);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { screenCanvas: canvas, screenTexture: texture };
  }, []);

  useEffect(() => {
    return () => {
      screenTexture.dispose();
    };
  }, [screenTexture]);

  useFrame((state, delta) => {
    if (matRef.current) {
      const targetEmissive = hovered ? 1.05 : 0.72;
      matRef.current.emissiveIntensity = THREE.MathUtils.damp(
        matRef.current.emissiveIntensity,
        targetEmissive,
        6,
        delta,
      );
    }

    if (!reducedMotion && Math.floor(state.clock.elapsedTime * 15) !== Math.floor((state.clock.elapsedTime - delta) * 15)) {
      const ctx = screenCanvas.getContext("2d");
      if (ctx) {
        drawRemOsScreen(ctx, state.clock.elapsedTime);
        screenTexture.needsUpdate = true;
      }
    }
  });

  return (
    <group position={[0, 0, -0.26]}>
      {/* Sculpted anodized aluminum base foot */}
      <mesh position={[0, 0.008, -0.02]} receiveShadow castShadow>
        <boxGeometry args={[0.38, 0.014, 0.22]} />
        <meshStandardMaterial color="#161c2c" roughness={0.28} metalness={0.84} />
      </mesh>

      {/* Tapered vertical spine neck */}
      <mesh position={[0, 0.19, -0.08]} rotation={[-0.08, 0, 0]} castShadow>
        <boxGeometry args={[0.078, 0.36, 0.028]} />
        <meshStandardMaterial color="#1b2336" roughness={0.25} metalness={0.85} />
      </mesh>

      {/* Ultrawide Monitor Assembly */}
      <group
        position={[0, 0.39, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHoverChange(true);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          onHoverChange(false);
        }}
      >
        {/* Brushed aluminum outer chassis */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.38, 0.62, 0.024]} />
          <meshStandardMaterial
            color="#101624"
            roughness={0.26}
            metalness={0.82}
          />
        </mesh>

        {/* Soft architectural electric-blue rear bias halo */}
        <mesh position={[0, 0, -0.014]}>
          <boxGeometry args={[1.18, 0.018, 0.006]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#2563eb"
            emissiveIntensity={hovered ? 2.1 : 1.35}
          />
        </mesh>

        {/* Live REM OS Display Screen */}
        <mesh position={[0, 0, 0.013]}>
          <planeGeometry args={[1.33, 0.575]} />
          <meshStandardMaterial
            ref={matRef}
            map={screenTexture}
            emissiveMap={screenTexture}
            emissive="#ffffff"
            emissiveIntensity={0.72}
            roughness={0.14}
            metalness={0.08}
          />
        </mesh>
      </group>
    </group>
  );
}
