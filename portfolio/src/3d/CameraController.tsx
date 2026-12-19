import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OsPhase } from "../store/useOsStore";

interface CameraControllerProps {
  phase: OsPhase;
  reducedMotion: boolean;
  onTransitionComplete: () => void;
}

const WELCOME_POS = new THREE.Vector3(0.42, 0.44, 1.98);
const WELCOME_TARGET = new THREE.Vector3(0, 0.25, -0.1);

const ENTER_POS = new THREE.Vector3(0, 0.38, 0.62);
const ENTER_TARGET = new THREE.Vector3(0, 0.37, -0.25);

const DESKTOP_POS = new THREE.Vector3(-0.24, 0.42, 1.72);
const DESKTOP_TARGET = new THREE.Vector3(0, 0.28, -0.14);

export function CameraController({
  phase,
  reducedMotion,
  onTransitionComplete,
}: CameraControllerProps) {
  const { camera } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const lookTargetRef = useRef(WELCOME_TARGET.clone());
  const enterTimerRef = useRef(0);
  const completedRef = useRef(false);

  useEffect(() => {
    if (phase === "entering") {
      enterTimerRef.current = 0;
      completedRef.current = false;
    }
  }, [phase]);

  useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      pointerRef.current.x = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      pointerRef.current.y =
        (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  useFrame((_, delta) => {
    if (phase === "inspect") return;

    const px = reducedMotion ? 0 : pointerRef.current.x;
    const py = reducedMotion ? 0 : pointerRef.current.y;

    let desiredPos = WELCOME_POS;
    let desiredTarget = WELCOME_TARGET;
    let dampSpeed = 3.2;

    if (phase === "booting" || phase === "welcome") {
      desiredPos = new THREE.Vector3(
        WELCOME_POS.x + px * 0.14,
        WELCOME_POS.y - py * 0.08,
        WELCOME_POS.z,
      );
      desiredTarget = WELCOME_TARGET;
    } else if (phase === "entering") {
      desiredPos = ENTER_POS;
      desiredTarget = ENTER_TARGET;
      dampSpeed = 4.6;
      enterTimerRef.current += delta;
      if (enterTimerRef.current >= 0.85 && !completedRef.current) {
        completedRef.current = true;
        onTransitionComplete();
      }
    } else if (phase === "desktop") {
      desiredPos = new THREE.Vector3(
        DESKTOP_POS.x + px * 0.07,
        DESKTOP_POS.y - py * 0.04,
        DESKTOP_POS.z,
      );
      desiredTarget = DESKTOP_TARGET;
      dampSpeed = 2.4;
    }

    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      desiredPos.x,
      dampSpeed,
      delta,
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      desiredPos.y,
      dampSpeed,
      delta,
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      desiredPos.z,
      dampSpeed,
      delta,
    );

    lookTargetRef.current.x = THREE.MathUtils.damp(
      lookTargetRef.current.x,
      desiredTarget.x,
      dampSpeed,
      delta,
    );
    lookTargetRef.current.y = THREE.MathUtils.damp(
      lookTargetRef.current.y,
      desiredTarget.y,
      dampSpeed,
      delta,
    );
    lookTargetRef.current.z = THREE.MathUtils.damp(
      lookTargetRef.current.z,
      desiredTarget.z,
      dampSpeed,
      delta,
    );

    camera.lookAt(lookTargetRef.current);
  });

  if (phase === "inspect") {
    return (
      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        minDistance={1.05}
        maxDistance={2.85}
        minPolarAngle={Math.PI * 0.22}
        maxPolarAngle={Math.PI * 0.49}
        minAzimuthAngle={-Math.PI * 0.36}
        maxAzimuthAngle={Math.PI * 0.36}
        target={[0, 0.24, -0.1]}
      />
    );
  }

  return null;
}
