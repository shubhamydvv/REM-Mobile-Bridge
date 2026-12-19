import { motion } from "framer-motion";
import {
  Activity,
  Cpu,
  FileText,
  Layers,
  Mail,
  Monitor,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { useOsStore, type AppId } from "../../store/useOsStore";

interface DockItem {
  id: AppId;
  label: string;
  icon: LucideIcon;
}

const DOCK_ITEMS: DockItem[] = [
  { id: "overview", label: "Overview", icon: Monitor },
  { id: "showcase", label: "Showcase", icon: Layers },
  { id: "simulator", label: "Relay Sim", icon: Activity },
  { id: "architecture", label: "Architecture", icon: Cpu },
  { id: "resume", label: "Resume & Stack", icon: FileText },
  { id: "contact", label: "Contact", icon: Mail },
  { id: "settings", label: "Visual Engine", icon: Settings },
];

export function Dock() {
  const windows = useOsStore((s) => s.windows);
  const activeApp = useOsStore((s) => s.activeApp);
  const openApp = useOsStore((s) => s.openApp);
  const reducedMotion = useOsStore((s) => s.reducedMotion);

  return (
    <nav className="os-dock-wrap" aria-label="Application dock">
      <div className="os-dock">
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const win = windows[item.id];
          const isOpen = win?.isOpen;
          const isFocused = activeApp === item.id && isOpen && !win?.isMinimized;

          return (
            <motion.button
              key={item.id}
              type="button"
              className={`dock-item ${isFocused ? "focused" : ""}`}
              onClick={() => openApp(item.id)}
              whileHover={reducedMotion ? undefined : { y: -6, scale: 1.08 }}
              whileTap={reducedMotion ? undefined : { scale: 0.94 }}
              aria-label={`Open ${item.label}`}
              title={item.label}
            >
              <span className="dock-icon-box">
                <Icon size={19} aria-hidden="true" />
              </span>
              <span className="dock-tooltip">{item.label}</span>
              <span className={`dock-dot ${isOpen ? "on" : ""}`} />
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
