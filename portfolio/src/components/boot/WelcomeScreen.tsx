import { motion } from "framer-motion";
import { ArrowRight, Volume2, VolumeX } from "lucide-react";
import { useOsStore } from "../../store/useOsStore";

export function WelcomeScreen() {
  const enterSystem = useOsStore((s) => s.enterSystem);
  const soundEnabled = useOsStore((s) => s.soundEnabled);
  const toggleSound = useOsStore((s) => s.toggleSound);
  const webglSupported = useOsStore((s) => s.webglSupported);
  const webglFailed = useOsStore((s) => s.webglFailed);
  const reducedMotion = useOsStore((s) => s.reducedMotion);

  const engineLabel =
    webglSupported && !webglFailed ? "3D Visual Engine Active" : "2D Glass Mode";

  return (
    <motion.div
      className="welcome-card"
      initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="welcome-badge">
        <span className="status-dot" />
        <span>{engineLabel}</span>
      </div>

      <h1 className="welcome-title">REM OS</h1>
      <p className="welcome-kicker">PERSONAL DIGITAL ENVIRONMENT</p>
      <p className="welcome-subtitle">
        Welcome to my digital workspace — featuring{" "}
        <strong>REM Mobile Bridge</strong> by Shubham Yadav.
      </p>

      <div className="welcome-actions">
        <motion.button
          type="button"
          className="enter-btn"
          onClick={enterSystem}
          whileHover={reducedMotion ? undefined : { scale: 1.02 }}
          whileTap={reducedMotion ? undefined : { scale: 0.98 }}
          aria-label="Enter REM OS workspace"
        >
          <span className="enter-sheen" aria-hidden="true" />
          <span>ENTER SYSTEM</span>
          <ArrowRight size={16} aria-hidden="true" />
        </motion.button>

        <button
          type="button"
          className="ghost-pill-btn"
          onClick={toggleSound}
          aria-label={soundEnabled ? "Mute system audio" : "Enable subtle UI audio"}
        >
          {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          <span>Audio: {soundEnabled ? "On" : "Off"}</span>
        </button>
      </div>
    </motion.div>
  );
}
