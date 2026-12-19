const { GravityField } = require("./physics");
const { ResourceManager } = require("./resources");

const commandPattern =
  /^(?:hey\s+(?:rem|opensky),?\s+)?antigravity(?:\s+(on|off|pulse|invert|reset))?$/i;

function parseAntiGravityCommand(input) {
  const m = commandPattern.exec(String(input || "").trim());
  if (!m) return null;
  return { mode: (m[1] || "on").toLowerCase() };
}

/**
 * Lightweight bridge integrating localized anti-gravity physics into REM.
 */
function createAntiGravityBridge(host = {}) {
  const field = new GravityField({ maxBodies: 18, maxWells: 4 });
  const resources = new ResourceManager(field, { tickMs: 33 });
  let active = false;

  const emitSnapshot = (slept = false) => {
    if (typeof host.onRender !== "function") return;
    if (!active || slept || !field.bodyCount) {
      host.onRender([]);
      return;
    }
    const items = [];
    const b = field.bodies;
    for (let i = 0; i < field.maxBodies; i++) {
      if (!field.bodyActive[i]) continue;
      const o = i * 6;
      items.push({
        id: i,
        x: Math.round(b[o]),
        y: Math.round(b[o + 1]),
        vx: Math.round(b[o + 2]),
        vy: Math.round(b[o + 3]),
      });
    }
    host.onRender(items);
  };

  const seedOrbs = (count = 10) => {
    field.clearAll();
    for (let i = 0; i < count; i++) {
      const x = 140 + ((i * 83) % 720);
      const y = 760 + (i % 3) * 60;
      field.spawnBody(
        x,
        y,
        (i % 2 ? 1 : -1) * (25 + i * 7),
        -140 - i * 12,
        1,
        1,
      );
    }
    field.addWell(500, 480, 380, -780000, 600);
  };

  const wake = () => resources.wake((_, slept) => emitSnapshot(slept));

  return {
    parseCommand: parseAntiGravityCommand,
    enable() {
      if (resources.disposed) return false;
      active = true;
      field.setGravity(0, -320);
      if (!field.bodyCount) seedOrbs(10);
      wake();
      emitSnapshot(false);
      return true;
    },
    disable() {
      active = false;
      resources.sleep();
      field.clearAll();
      emitSnapshot(true);
      return true;
    },
    pulse(x = 500, y = 500, strength = -1400000) {
      if (resources.disposed) return false;
      active = true;
      if (!field.bodyCount) seedOrbs(12);
      field.clearAll();
      seedOrbs(12);
      field.addWell(x, y, 450, strength, 450);
      wake();
      emitSnapshot(false);
      return true;
    },
    invert() {
      if (!active) return this.enable();
      field.setGravity(-field.gravityX, -field.gravityY || 320);
      wake();
      return true;
    },
    execute(input) {
      const cmd =
        typeof input === "string" ? parseAntiGravityCommand(input) : input;
      if (!cmd) return null;
      if (cmd.mode === "off") {
        this.disable();
        return "Anti-gravity off (0% idle)";
      }
      if (cmd.mode === "pulse") {
        this.pulse();
        return "Anti-gravity pulse active";
      }
      if (cmd.mode === "invert") {
        this.invert();
        return "Gravity inverted";
      }
      if (cmd.mode === "reset") {
        this.disable();
        this.enable();
        return "Anti-gravity reset";
      }
      this.enable();
      return "Anti-gravity active";
    },
    snapshot() {
      const items = [];
      const b = field.bodies;
      for (let i = 0; i < field.maxBodies; i++) {
        if (!field.bodyActive[i]) continue;
        const o = i * 6;
        items.push({ id: i, x: b[o], y: b[o + 1], vx: b[o + 2], vy: b[o + 3] });
      }
      return items;
    },
    stats: () => ({ active, ...resources.stats() }),
    step: (dt) => field.step(dt),
    dispose() {
      active = false;
      resources.dispose();
      emitSnapshot(true);
    },
  };
}

module.exports = { createAntiGravityBridge, parseAntiGravityCommand };
