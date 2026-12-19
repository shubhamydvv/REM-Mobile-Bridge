import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Minus, Square, X } from "lucide-react";
import { useOsStore, type AppId } from "../../store/useOsStore";

interface AppWindowProps {
  id: AppId;
  children: ReactNode;
}

export function AppWindow({ id, children }: AppWindowProps) {
  const win = useOsStore((s) => s.windows[id]);
  const activeApp = useOsStore((s) => s.activeApp);
  const reducedMotion = useOsStore((s) => s.reducedMotion);
  const closeApp = useOsStore((s) => s.closeApp);
  const minimizeApp = useOsStore((s) => s.minimizeApp);
  const toggleMaximizeApp = useOsStore((s) => s.toggleMaximizeApp);
  const focusApp = useOsStore((s) => s.focusApp);
  const moveApp = useOsStore((s) => s.moveApp);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  if (!win || !win.isOpen || win.isMinimized) return null;

  const isFocused = activeApp === id;

  function onTitlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    focusApp(id);
    if (win.isMaximized || window.innerWidth < 768) return;

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: win.x,
      originY: win.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onTitlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d) return;
    const nextX = Math.max(
      12,
      Math.min(window.innerWidth - 220, d.originX + (e.clientX - d.startX)),
    );
    const nextY = Math.max(
      44,
      Math.min(window.innerHeight - 120, d.originY + (e.clientY - d.startY)),
    );
    moveApp(id, nextX, nextY);
  }

  function onTitlePointerUp() {
    dragRef.current = null;
  }

  const windowStyle = win.isMaximized
    ? { zIndex: win.zIndex }
    : {
        zIndex: win.zIndex,
        left: `${win.x}px`,
        top: `${win.y}px`,
        width: `min(${win.width}px, calc(100vw - 24px))`,
        height: `min(${win.height}px, calc(100vh - 134px))`,
      };

  return (
    <motion.section
      className={`os-window ${win.isMaximized ? "maximized" : ""} ${isFocused ? "focused" : ""}`}
      style={windowStyle}
      onPointerDown={() => focusApp(id)}
      initial={reducedMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.24, ease: "easeOut" }}
      aria-label={win.title}
    >
      <div
        className="window-titlebar"
        onPointerDown={onTitlePointerDown}
        onPointerMove={onTitlePointerMove}
        onPointerUp={onTitlePointerUp}
      >
        <div className="window-controls">
          <button
            type="button"
            className="win-btn close"
            onClick={() => closeApp(id)}
            aria-label={`Close ${win.title}`}
            title="Close"
          >
            <X size={10} />
          </button>
          <button
            type="button"
            className="win-btn minimize"
            onClick={() => minimizeApp(id)}
            aria-label={`Minimize ${win.title}`}
            title="Minimize"
          >
            <Minus size={10} />
          </button>
          <button
            type="button"
            className="win-btn maximize"
            onClick={() => toggleMaximizeApp(id)}
            aria-label={
              win.isMaximized ? `Restore ${win.title}` : `Maximize ${win.title}`
            }
            title={win.isMaximized ? "Restore" : "Maximize"}
          >
            <Square size={8} />
          </button>
        </div>

        <span className="window-title">{win.title}</span>
        <span className="window-spacer" aria-hidden="true" />
      </div>

      <div className="window-body">{children}</div>
    </motion.section>
  );
}
