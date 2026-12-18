/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: a rate-limited logger. Each key prints at most N lines per 10 s window; the
 * suppressed count is printed once when the window rolls over, so a flood of anomalies stays readable.
 */
'use strict';

class RateLog {
  /** @param {number} perKey lines per key per window @param {(s:string)=>void} sink */
  constructor(perKey, sink, windowMs) {
    this.perKey = perKey; this.sink = sink || ((s) => console.log(s)); this.windowMs = windowMs || 10000;
    this.keys = new Map(); this.t0 = Date.now(); this.total = 0; this.suppressed = 0;
  }
  /** Log msg under key (e.g. 'violation:speed'). */
  log(key, msg) {
    const now = Date.now();
    if (now - this.t0 >= this.windowMs) this.flush(now);
    let k = this.keys.get(key);
    if (!k) { k = { n: 0, dropped: 0 }; this.keys.set(key, k); }
    this.total++;
    if (k.n < this.perKey) { k.n++; this.sink(`${new Date(now).toISOString()} [${key}] ${msg}`); }
    else { k.dropped++; this.suppressed++; }
  }
  flush(now) {
    for (const [key, k] of this.keys) if (k.dropped) this.sink(`${new Date(now).toISOString()} [${key}] ... ${k.dropped} more suppressed in the last ${this.windowMs / 1000}s`);
    this.keys.clear(); this.t0 = now;
  }
}

module.exports = { RateLog };
