import { motion } from "framer-motion";

interface LoadingIndicatorProps {
  progress: number;
  statusMessage: string;
}

export function LoadingIndicator({
  progress,
  statusMessage,
}: LoadingIndicatorProps) {
  const clamped = Math.max(0, Math.min(100, progress));

  return (
    <div className="boot-progress-wrap">
      <div
        className="boot-progress-track"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="REM OS initialization progress"
      >
        <motion.div
          className="boot-progress-fill"
          initial={{ width: "0%" }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        />
      </div>
      <div className="boot-status-row" aria-live="polite">
        <span className="boot-status-msg">{statusMessage}</span>
        <span className="boot-status-pct">{clamped}%</span>
      </div>
    </div>
  );
}
