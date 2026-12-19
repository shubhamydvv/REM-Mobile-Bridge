import { create } from "zustand";
import { soundEngine } from "../audio/soundEngine";
import {
  detectRecommendedQuality,
  detectWebGLSupport,
  prefersReducedMotion,
  type QualityTier,
} from "../utils/webglDetect";

export type AppId =
  | "overview"
  | "showcase"
  | "simulator"
  | "architecture"
  | "resume"
  | "contact"
  | "settings";

export type OsPhase = "booting" | "welcome" | "entering" | "desktop" | "inspect";

export interface BootMilestones {
  environment: boolean;
  uiInterface: boolean;
  workstation: boolean;
  visualEngine: boolean;
}

export interface WindowState {
  id: AppId;
  title: string;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

const BOOT_STORAGE_KEY = "rem_os_boot_completed_v1";

function readCompletedSession(): boolean {
  try {
    return window.sessionStorage.getItem(BOOT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCompletedSession(done: boolean): void {
  try {
    if (done) {
      window.sessionStorage.setItem(BOOT_STORAGE_KEY, "1");
    } else {
      window.sessionStorage.removeItem(BOOT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

function createInitialWindows(): Record<AppId, WindowState> {
  return {
    overview: {
      id: "overview",
      title: "REM OS · Overview",
      isOpen: true,
      isMinimized: false,
      isMaximized: false,
      zIndex: 12,
      x: 56,
      y: 62,
      width: 780,
      height: 540,
    },
    showcase: {
      id: "showcase",
      title: "REM Showcase · Visual Deck",
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 110,
      y: 78,
      width: 820,
      height: 560,
    },
    simulator: {
      id: "simulator",
      title: "Neural Relay Simulator",
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 148,
      y: 92,
      width: 790,
      height: 480,
    },
    architecture: {
      id: "architecture",
      title: "System Architecture",
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 132,
      y: 84,
      width: 780,
      height: 520,
    },
    resume: {
      id: "resume",
      title: "Resume & Verified Stack",
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 164,
      y: 76,
      width: 760,
      height: 530,
    },
    contact: {
      id: "contact",
      title: "Connect · Shubham Yadav",
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 200,
      y: 110,
      width: 640,
      height: 420,
    },
    settings: {
      id: "settings",
      title: "Visual Engine Settings",
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 220,
      y: 96,
      width: 640,
      height: 490,
    },
  };
}

export function computeBootProgress(m: BootMilestones): number {
  let score = 0;
  if (m.environment) score += 25;
  if (m.uiInterface) score += 25;
  if (m.workstation) score += 25;
  if (m.visualEngine) score += 25;
  return score;
}

interface OsStoreState {
  phase: OsPhase;
  bootStage: 0 | 1 | 2;
  milestones: BootMilestones;
  qualityTier: QualityTier;
  webglSupported: boolean;
  webglFailed: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
  monitorHovered: boolean;
  sceneMounted: boolean;
  engineReady: boolean;
  topZIndex: number;
  activeApp: AppId;
  windows: Record<AppId, WindowState>;

  setBootStage: (stage: 0 | 1 | 2) => void;
  markMilestone: (key: keyof BootMilestones) => void;
  setEngineReady: () => void;
  setSceneMounted: () => void;
  reachWelcome: () => void;
  enterSystem: () => void;
  completeTransition: () => void;
  skipBoot: () => void;
  replayBoot: () => void;
  setCameraMode: (mode: "desktop" | "inspect") => void;
  setQualityTier: (tier: QualityTier) => void;
  setWebglFailed: (failed: boolean) => void;
  setMonitorHovered: (hovered: boolean) => void;
  toggleSound: () => void;
  openApp: (id: AppId) => void;
  closeApp: (id: AppId) => void;
  minimizeApp: (id: AppId) => void;
  toggleMaximizeApp: (id: AppId) => void;
  focusApp: (id: AppId) => void;
  moveApp: (id: AppId, x: number, y: number) => void;
}

const initialWebGL = detectWebGLSupport();
const initialReduced = prefersReducedMotion();
const skippedBefore = readCompletedSession();

export const useOsStore = create<OsStoreState>((set, get) => ({
  phase: skippedBefore ? "desktop" : "booting",
  bootStage: skippedBefore ? 2 : 0,
  milestones: {
    environment: skippedBefore,
    uiInterface: skippedBefore,
    workstation: skippedBefore,
    visualEngine: skippedBefore,
  },
  qualityTier: detectRecommendedQuality(),
  webglSupported: initialWebGL,
  webglFailed: false,
  reducedMotion: initialReduced,
  soundEnabled: false,
  monitorHovered: false,
  sceneMounted: false,
  engineReady: false,
  topZIndex: 14,
  activeApp: "overview",
  windows: createInitialWindows(),

  setBootStage: (stage) => set({ bootStage: stage }),

  setSceneMounted: () => set({ sceneMounted: true }),
  setEngineReady: () => set({ engineReady: true }),

  markMilestone: (key) =>
    set((state) => {
      if (state.milestones[key]) return state;
      soundEngine.playInitStep(state.soundEnabled);
      return {
        milestones: { ...state.milestones, [key]: true },
      };
    }),

  reachWelcome: () =>
    set((state) => {
      if (state.phase !== "booting") return state;
      return { phase: "welcome", bootStage: 2 };
    }),

  enterSystem: () => {
    const state = get();
    soundEngine.playDesktopEntrance(state.soundEnabled);
    writeCompletedSession(true);
    if (state.reducedMotion || !state.webglSupported || state.webglFailed) {
      set({ phase: "desktop", bootStage: 2 });
      return;
    }
    set({ phase: "entering", bootStage: 2 });
  },

  completeTransition: () =>
    set((state) =>
      state.phase === "entering" ? { phase: "desktop" } : state,
    ),

  skipBoot: () => {
    const state = get();
    soundEngine.playButtonClick(state.soundEnabled);
    writeCompletedSession(true);
    set({
      phase: "desktop",
      bootStage: 2,
      milestones: {
        environment: true,
        uiInterface: true,
        workstation: true,
        visualEngine: true,
      },
    });
  },

  replayBoot: () => {
    const state = get();
    soundEngine.playButtonClick(state.soundEnabled);
    writeCompletedSession(false);
    set({
      phase: "booting",
      bootStage: 0,
      milestones: {
        environment: false,
        uiInterface: false,
        workstation: false,
        visualEngine: false,
      },
    });
  },

  setCameraMode: (mode) => {
    soundEngine.playButtonClick(get().soundEnabled);
    set({ phase: mode });
  },

  setQualityTier: (tier) => {
    soundEngine.playButtonClick(get().soundEnabled);
    set({ qualityTier: tier });
  },

  setWebglFailed: (failed) => set({ webglFailed: failed }),

  setMonitorHovered: (hovered) => set({ monitorHovered: hovered }),

  toggleSound: () =>
    set((state) => {
      const next = !state.soundEnabled;
      if (next) soundEngine.playButtonClick(true);
      return { soundEnabled: next };
    }),

  openApp: (id) =>
    set((state) => {
      soundEngine.playButtonClick(state.soundEnabled);
      const nextZ = state.topZIndex + 1;
      return {
        phase: state.phase === "inspect" ? "desktop" : state.phase,
        topZIndex: nextZ,
        activeApp: id,
        windows: {
          ...state.windows,
          [id]: {
            ...state.windows[id],
            isOpen: true,
            isMinimized: false,
            zIndex: nextZ,
          },
        },
      };
    }),

  closeApp: (id) =>
    set((state) => {
      soundEngine.playButtonClick(state.soundEnabled);
      return {
        windows: {
          ...state.windows,
          [id]: {
            ...state.windows[id],
            isOpen: false,
            isMinimized: false,
            isMaximized: false,
          },
        },
      };
    }),

  minimizeApp: (id) =>
    set((state) => {
      soundEngine.playButtonClick(state.soundEnabled);
      return {
        windows: {
          ...state.windows,
          [id]: { ...state.windows[id], isMinimized: true },
        },
      };
    }),

  toggleMaximizeApp: (id) =>
    set((state) => {
      soundEngine.playButtonClick(state.soundEnabled);
      const nextZ = state.topZIndex + 1;
      return {
        topZIndex: nextZ,
        activeApp: id,
        windows: {
          ...state.windows,
          [id]: {
            ...state.windows[id],
            isMaximized: !state.windows[id].isMaximized,
            zIndex: nextZ,
          },
        },
      };
    }),

  focusApp: (id) =>
    set((state) => {
      const nextZ = state.topZIndex + 1;
      return {
        topZIndex: nextZ,
        activeApp: id,
        windows: {
          ...state.windows,
          [id]: { ...state.windows[id], zIndex: nextZ, isMinimized: false },
        },
      };
    }),

  moveApp: (id, x, y) =>
    set((state) => ({
      windows: {
        ...state.windows,
        [id]: { ...state.windows[id], x, y },
      },
    })),
}));
