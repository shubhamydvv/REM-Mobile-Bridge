import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { useOsStore } from "../../store/useOsStore";

interface DesktopTransitionProps {
  children: ReactNode;
}

export function DesktopTransition({ children }: DesktopTransitionProps) {
  const phase = useOsStore((s) => s.phase);
  const reducedMotion = useOsStore((s) => s.reducedMotion);

  const visible = phase === "desktop" || phase === "inspect";
  if (!visible) return null;

  return (
    <motion.div
      className="desktop-transition"
      initial={reducedMotion ? false : { opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
