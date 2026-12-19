let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!sharedCtx) {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === "suspended") {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = "sine",
  delaySec = 0,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // Ignore restricted autoplay contexts cleanly
  }
}

export const soundEngine = {
  playBootReveal(enabled: boolean) {
    if (!enabled) return;
    playTone(220, 0.55, 0.035, "sine", 0);
    playTone(329.63, 0.65, 0.028, "triangle", 0.08);
  },

  playInitStep(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 0.14, 0.018, "sine", 0);
  },

  playButtonClick(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.11, 0.025, "triangle", 0);
    playTone(659.25, 0.12, 0.016, "sine", 0.03);
  },

  playDesktopEntrance(enabled: boolean) {
    if (!enabled) return;
    playTone(261.63, 0.7, 0.032, "sine", 0);
    playTone(392.0, 0.75, 0.028, "sine", 0.09);
    playTone(523.25, 0.9, 0.024, "triangle", 0.18);
  },
};
