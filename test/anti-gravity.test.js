const test = require("node:test");
const assert = require("node:assert/strict");
const {
  GravityField,
  ResourceManager,
  createAntiGravityBridge,
  parseAntiGravityCommand,
} = require("../app/plugins/anti-gravity");

test("GravityField applies localized anti-gravity repulsion and bounds", () => {
  const field = new GravityField({
    maxBodies: 4,
    maxWells: 2,
    gravityX: 0,
    gravityY: 0,
    width: 1000,
    height: 1000,
  });
  const id = field.spawnBody(500, 500, 0, 0, 1, 1);
  assert.equal(id, 0);
  const well = field.addWell(500, 560, 200, -1000000, 100);
  assert.equal(well, 0);

  const energy = field.step(0.016);
  assert(energy > 0);
  // Repulsion well below body (y=560) accelerates body upward (decreasing y).
  assert(field.bodies[1] < 500);
  assert(field.bodies[3] < 0);
});

test("ResourceManager sleeps automatically when idle and disposes cleanly", () => {
  const field = new GravityField({
    maxBodies: 2,
    maxWells: 1,
    gravityX: 0,
    gravityY: 0,
    damping: 0.1,
  });
  field.spawnBody(100, 100, 0.01, 0, 1, 1);
  const rm = new ResourceManager(field, {
    sleepEpsilon: 1,
    idleTicksToSleep: 3,
    tickMs: 1000,
  });
  let sleptCount = 0;
  rm.wake((_, slept) => {
    if (slept) sleptCount++;
  });
  assert.equal(rm.awake, true);
  let t = performance.now();
  rm.tick((t += 16));
  rm.tick((t += 16));
  rm.tick((t += 16));
  assert.equal(rm.awake, false);
  assert.equal(sleptCount, 1);
  rm.dispose();
  assert.equal(rm.disposed, true);
  assert.equal(field.bodyCount, 0);
});

test("Anti-gravity bridge parses commands, manages lifecycle, and emits snapshots", () => {
  const frames = [];
  const bridge = createAntiGravityBridge({
    onRender: (orbs) => frames.push(orbs.length),
  });
  assert.deepEqual(parseAntiGravityCommand("antigravity pulse"), {
    mode: "pulse",
  });
  assert.deepEqual(parseAntiGravityCommand("hey rem, antigravity off"), {
    mode: "off",
  });
  assert.equal(parseAntiGravityCommand("open notepad"), null);

  assert.equal(bridge.execute("antigravity on"), "Anti-gravity active");
  assert.equal(bridge.stats().active, true);
  assert(bridge.stats().bodies > 0);
  assert(frames.at(-1) > 0);

  assert.equal(bridge.execute("antigravity invert"), "Gravity inverted");
  assert.equal(bridge.execute("antigravity off"), "Anti-gravity off (0% idle)");
  assert.equal(bridge.stats().active, false);
  assert.equal(bridge.stats().awake, false);
  assert.equal(bridge.stats().bodies, 0);
  assert.equal(frames.at(-1), 0);

  bridge.dispose();
  assert.equal(bridge.stats().disposed, true);
});
