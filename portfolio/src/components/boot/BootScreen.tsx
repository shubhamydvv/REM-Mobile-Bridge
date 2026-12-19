import { AnimatePresence, motion } from "framer-motion";
import { FastForward } from "lucide-react";
import { useOsStore } from "../../store/useOsStore";
import { BootSequence } from "./BootSequence";
import { WelcomeScreen } from "./WelcomeScreen";

export function BootScreen() {
  const phase = useOsStore((s) => s.phase);
  const skipBoot = useOsStore((s) => s.skipBoot);
  const reducedMotion = useOsStore((s) => s.reducedMotion);

  const visible = phase === "booting" || phase === "welcome";
  if (!visible) return null;

  return (
    <motion.section
      className={`boot-overlay ${phase === "welcome" ? "welcome-tint" : "boot-black"}`}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.45 }}
      aria-label="REM OS Startup Sequence"
    >
      <AnimatePresence mode="wait">
        {phase === "booting" ? (
          <BootSequence key="seq" />
        ) : (
          <WelcomeScreen key="welcome" />
        )}
      </AnimatePresence>

      <button
        type="button"
        className="skip-boot-btn"
        onClick={skipBoot}
        aria-label="Skip startup sequence and open workspace"
      >
        <span>Skip Boot</span>
        <FastForward size={13} aria-hidden="true" />
      </button>
    </motion.section>
  );
}
