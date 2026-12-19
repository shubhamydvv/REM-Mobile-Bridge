import { useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { soundEngine } from "../../audio/soundEngine";
import { computeBootProgress, useOsStore } from "../../store/useOsStore";
import { LoadingIndicator } from "./LoadingIndicator";

export function BootSequence() {
  const bootStage = useOsStore((s) => s.bootStage);
  const setBootStage = useOsStore((s) => s.setBootStage);
  const milestones = useOsStore((s) => s.milestones);
  const reachWelcome = useOsStore((s) => s.reachWelcome);
  const reducedMotion = useOsStore((s) => s.reducedMotion);
  const soundEnabled = useOsStore((s) => s.soundEnabled);

  const progress = computeBootProgress(milestones);

  useEffect(() => {
    soundEngine.playBootReveal(soundEnabled);
    const stageTimer = window.setTimeout(
      () => {
        setBootStage(1);
      },
      reducedMotion ? 80 : 650,
    );
    return () => window.clearTimeout(stageTimer);
  }, [reducedMotion, setBootStage, soundEnabled]);

  useEffect(() => {
    if (progress < 100 || bootStage < 1) return;
    const readyTimer = window.setTimeout(
      () => {
        reachWelcome();
      },
      reducedMotion ? 100 : 520,
    );
    return () => window.clearTimeout(readyTimer);
  }, [progress, bootStage, reachWelcome, reducedMotion]);

  const statusMessage = useMemo(() => {
    if (!milestones.environment) return "Initializing environment...";
    if (!milestones.uiInterface) return "Loading interface...";
    if (!milestones.workstation) return "Preparing workstation...";
    if (!milestones.visualEngine) return "Initializing visual engine...";
    return "System ready.";
  }, [milestones]);

  return (
    <div className="boot-sequence">
      <div className="boot-ambient-blue" aria-hidden="true" />

      <motion.div
        className="boot-emblem"
        initial={reducedMotion ? false : { opacity: 0, scale: 0.88 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reducedMotion ? 0.1 : 0.75, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="boot-logo-ring" aria-hidden="true" />
        <img src="/assets/icon.png" alt="REM OS emblem" width={64} height={64} />
        <span className="boot-reflection" aria-hidden="true" />
      </motion.div>

      <motion.h1
        className="boot-wordmark"
        initial={reducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0.1 : 0.55, delay: reducedMotion ? 0 : 0.18 }}
      >
        REM OS
      </motion.h1>

      {bootStage >= 1 && (
        <motion.div
          className="boot-init-panel"
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <ul className="boot-checklist" aria-label="Initialization steps">
            <li className={milestones.environment ? "done" : "active"}>
              Initializing environment...
            </li>
            <li
              className={
                milestones.uiInterface
                  ? "done"
                  : milestones.environment
                    ? "active"
                    : ""
              }
            >
              Loading interface...
            </li>
            <li
              className={
                milestones.workstation
                  ? "done"
                  : milestones.uiInterface
                    ? "active"
                    : ""
              }
            >
              Preparing workstation...
            </li>
            <li
              className={
                milestones.visualEngine
                  ? "done"
                  : milestones.workstation
                    ? "active"
                    : ""
              }
            >
              Initializing visual engine...
            </li>
            {progress === 100 && <li className="done">System ready.</li>}
          </ul>

          <LoadingIndicator progress={progress} statusMessage={statusMessage} />
        </motion.div>
      )}
    </div>
  );
}
