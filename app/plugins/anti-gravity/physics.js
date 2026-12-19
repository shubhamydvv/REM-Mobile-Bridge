/**
 * Core localized gravity manipulation physics using pre-allocated typed arrays.
 * Zero per-step heap allocations.
 */
class GravityField {
  constructor({
    maxBodies = 24,
    maxWells = 6,
    gravityX = 0,
    gravityY = -420,
    damping = 0.985,
    maxSpeed = 900,
    width = 1000,
    height = 1000,
  } = {}) {
    this.maxBodies = maxBodies;
    this.maxWells = maxWells;
    this.gravityX = gravityX;
    this.gravityY = gravityY;
    this.damping = damping;
    this.maxSpeed = maxSpeed;
    this.width = width;
    this.height = height;

    // Flat Stride-6 body buffer: [x, y, vx, vy, invMass, gravityScale]
    this.bodies = new Float64Array(maxBodies * 6);
    this.bodyActive = new Uint8Array(maxBodies);
    this.bodyCount = 0;

    // Flat Stride-5 well buffer: [x, y, radiusSq, strength, softening]
    this.wells = new Float64Array(maxWells * 5);
    this.wellActive = new Uint8Array(maxWells);
    this.wellCount = 0;
  }

  setGravity(gx, gy) {
    this.gravityX = Number.isFinite(gx) ? gx : 0;
    this.gravityY = Number.isFinite(gy) ? gy : 0;
  }

  setBounds(width, height) {
    if (width > 0) this.width = width;
    if (height > 0) this.height = height;
  }

  spawnBody(x, y, vx = 0, vy = 0, mass = 1, gravityScale = 1) {
    for (let i = 0; i < this.maxBodies; i++) {
      if (this.bodyActive[i]) continue;
      const o = i * 6;
      this.bodies[o] = x;
      this.bodies[o + 1] = y;
      this.bodies[o + 2] = vx;
      this.bodies[o + 3] = vy;
      this.bodies[o + 4] = mass > 0 ? 1 / mass : 1;
      this.bodies[o + 5] = gravityScale;
      this.bodyActive[i] = 1;
      this.bodyCount++;
      return i;
    }
    return -1;
  }

  releaseBody(id) {
    if (id < 0 || id >= this.maxBodies || !this.bodyActive[id]) return false;
    this.bodyActive[id] = 0;
    this.bodyCount--;
    return true;
  }

  addWell(x, y, radius = 260, strength = -900000, softening = 400) {
    for (let i = 0; i < this.maxWells; i++) {
      if (this.wellActive[i]) continue;
      const o = i * 5;
      this.wells[o] = x;
      this.wells[o + 1] = y;
      this.wells[o + 2] = radius * radius;
      this.wells[o + 3] = strength;
      this.wells[o + 4] = Math.max(1, softening);
      this.wellActive[i] = 1;
      this.wellCount++;
      return i;
    }
    return -1;
  }

  removeWell(id) {
    if (id < 0 || id >= this.maxWells || !this.wellActive[id]) return false;
    this.wellActive[id] = 0;
    this.wellCount--;
    return true;
  }

  clearAll() {
    this.bodyActive.fill(0);
    this.wellActive.fill(0);
    this.bodyCount = 0;
    this.wellCount = 0;
  }

  /**
   * Advance simulation by dt seconds. Returns total kinetic energy.
   */
  step(dt) {
    if (!this.bodyCount || dt <= 0) return 0;
    const clampedDt = dt > 0.05 ? 0.05 : dt;
    const damp = Math.pow(this.damping, clampedDt * 60);
    const maxSpdSq = this.maxSpeed * this.maxSpeed;
    const b = this.bodies;
    const w = this.wells;
    let totalEnergy = 0;

    for (let i = 0; i < this.maxBodies; i++) {
      if (!this.bodyActive[i]) continue;
      const o = i * 6;
      let x = b[o];
      let y = b[o + 1];
      let vx = b[o + 2];
      let vy = b[o + 3];
      const invMass = b[o + 4];
      const gScale = b[o + 5];

      let ax = this.gravityX * gScale;
      let ay = this.gravityY * gScale;

      if (this.wellCount) {
        for (let j = 0; j < this.maxWells; j++) {
          if (!this.wellActive[j]) continue;
          const wo = j * 5;
          const dx = w[wo] - x;
          const dy = w[wo + 1] - y;
          const distSq = dx * dx + dy * dy;
          if (distSq >= w[wo + 2] || distSq < 1e-6) continue;
          const invDist = 1 / Math.sqrt(distSq);
          const force = (w[wo + 3] / (distSq + w[wo + 4])) * invMass;
          ax += dx * invDist * force;
          ay += dy * invDist * force;
        }
      }

      vx = (vx + ax * clampedDt) * damp;
      vy = (vy + ay * clampedDt) * damp;

      const spdSq = vx * vx + vy * vy;
      if (spdSq > maxSpdSq) {
        const s = this.maxSpeed / Math.sqrt(spdSq);
        vx *= s;
        vy *= s;
      }

      x += vx * clampedDt;
      y += vy * clampedDt;

      if (x < 0) {
        x = 0;
        vx = Math.abs(vx) * 0.72;
      } else if (x > this.width) {
        x = this.width;
        vx = -Math.abs(vx) * 0.72;
      }
      if (y < 0) {
        y = 0;
        vy = Math.abs(vy) * 0.72;
      } else if (y > this.height) {
        y = this.height;
        vy = -Math.abs(vy) * 0.72;
      }

      b[o] = x;
      b[o + 1] = y;
      b[o + 2] = vx;
      b[o + 3] = vy;
      totalEnergy += vx * vx + vy * vy;
    }

    return totalEnergy;
  }
}

module.exports = { GravityField };
