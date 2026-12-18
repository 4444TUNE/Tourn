/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: server-side sanity checks on client-reported state.
 *
 * Movement is client-simulated (Jolt runs in the browser), so the server applies a tolerance band:
 * a token bucket of metres refilled at the mode's max speed. Network jitter (two states arriving
 * together) spends the burst; a sustained over-speed drains it; a single jump over the teleport
 * distance is rejected outright. Pure functions/classes, no sockets: unit-tested in tests/.
 */
'use strict';

/** Token bucket for message rate limits. */
class TokenBucket {
  /** @param {number} ratePerSec refill rate @param {number} burst capacity @param {number} now ms */
  constructor(ratePerSec, burst, now) { this.rate = ratePerSec; this.burst = burst; this.tokens = burst; this.t = now; }
  /** Take one token; false when empty (drop the message). */
  take(now) {
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.t) / 1000) * this.rate);
    this.t = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

/**
 * Movement budget for one moving body (a vehicle or a person).
 * check() returns null when the move is plausible, else a violation name: 'teleport', 'speed', 'rise'.
 */
class MovementBudget {
  /**
   * @param {number} maxSpeed m/s @param {number} burstSeconds bucket size in seconds of max speed
   * @param {number} teleport metres @param {number} maxRise m/s upward
   */
  constructor(maxSpeed, burstSeconds, teleport, maxRise, now, x, y, z) {
    this.vmax = maxSpeed; this.cap = maxSpeed * burstSeconds; this.teleport = teleport;
    this.riseCap = maxRise * burstSeconds; this.maxRise = maxRise;
    this.reset(now, x, y, z);
  }
  /** Server-initiated move (spawn, correction, reconnect): trust this position. */
  reset(now, x, y, z) { this.x = x; this.y = y; this.z = z; this.t = now; this.budget = this.cap; this.rise = this.riseCap; }
  /** Check a reported position at time now (ms, server clock). Accepts it into the budget when valid. */
  check(now, x, y, z) {
    const dt = Math.max(0, (now - this.t) / 1000);
    this.t = now;
    this.budget = Math.min(this.cap, this.budget + this.vmax * dt);
    this.rise = Math.min(this.riseCap, this.rise + this.maxRise * dt);
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > this.teleport) return 'teleport';
    if (d > this.budget) return 'speed';
    if (dy > 0 && dy > this.rise) return 'rise';
    this.budget -= d;
    if (dy > 0) this.rise -= dy;
    this.x = x; this.y = y; this.z = z;
    return null;
  }
}

/** A violation score that decays over time; over the threshold the player is kicked. */
class ViolationScore {
  constructor(decayPerSec, kickScore, now) { this.decay = decayPerSec; this.kick = kickScore; this.score = 0; this.t = now; }
  /** Add a violation; returns true when the player should be kicked. */
  add(now, weight) {
    this.score = Math.max(0, this.score - ((now - this.t) / 1000) * this.decay) + (weight || 1);
    this.t = now;
    return this.score > this.kick;
  }
}

/** Bounds check on quantized world positions. */
function inBounds(qx, qy, qz, scale, v) {
  const h = v.worldHalfExtent * scale;
  return qx > -h && qx < h && qz > -h && qz < h && qy >= v.minHeight * scale && qy <= v.maxHeight * scale;
}

module.exports = { TokenBucket, MovementBudget, ViolationScore, inBounds };
