/**
 * Resource & lifecycle governor ensuring zero CPU/timer usage when idle.
 */
class ResourceManager {
  constructor(
    field,
    { sleepEpsilon = 2.5, idleTicksToSleep = 20, tickMs = 16 } = {},
  ) {
    this.field = field;
    this.sleepEpsilon = sleepEpsilon;
    this.idleTicksToSleep = idleTicksToSleep;
    this.tickMs = tickMs;
    this.awake = false;
    this.disposed = false;
    this.idleTicks = 0;
    this.timer = null;
    this.onFrame = null;
    this.lastTime = 0;
  }

  wake(onFrame) {
    if (this.disposed) return false;
    if (onFrame) this.onFrame = onFrame;
    this.idleTicks = 0;
    if (this.awake) return true;
    this.awake = true;
    this.lastTime = performance.now();
    this.timer = setInterval(() => this.tick(), this.tickMs);
    this.timer.unref?.();
    return true;
  }

  sleep() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.awake = false;
    this.idleTicks = 0;
  }

  tick(now = performance.now()) {
    if (!this.awake || this.disposed) return 0;
    const dt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const energy = this.field.step(dt);

    if (
      !this.field.bodyCount ||
      (energy < this.sleepEpsilon && !this.field.wellCount)
    ) {
      this.idleTicks++;
      if (this.idleTicks >= this.idleTicksToSleep) {
        this.sleep();
        this.onFrame?.(null, true);
        return energy;
      }
    } else {
      this.idleTicks = 0;
    }

    this.onFrame?.(energy, false);
    return energy;
  }

  stats() {
    return {
      awake: this.awake,
      disposed: this.disposed,
      bodies: this.field.bodyCount,
      wells: this.field.wellCount,
      capacity: this.field.maxBodies,
    };
  }

  dispose() {
    this.sleep();
    this.field.clearAll();
    this.onFrame = null;
    this.disposed = true;
  }
}

module.exports = { ResourceManager };
