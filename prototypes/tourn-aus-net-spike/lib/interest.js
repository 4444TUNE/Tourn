/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: interest management. A uniform spatial hash grid (500 m cells by default),
 * rebuilt every tick from the quantized entity positions. Viewers in the same cell share one
 * candidate list (every entity in the cells that could be inside the interest radius); each viewer
 * then filters that list by exact distance in replication.js.
 */
'use strict';
const P = require('./protocol');

const OFF = 16384, MUL = 32768; // cell coords +-16384 -> key < 2^30 (stays a small integer)

class SpatialGrid {
  /**
   * @param {number} cellSize metres @param {number} scale quantization units per metre
   * @param {number} maxRange metres: the largest distance a viewer may see (last tier + hysteresis)
   */
  constructor(cellSize, scale, maxRange) {
    this.cellQ = cellSize * scale; this.cellSize = cellSize; this.maxRange = maxRange;
    this.r = Math.ceil(maxRange / cellSize);
    this.cells = new Map();   // key -> {ids: Int32Array, n}
    this.cand = new Map();    // viewer cell key -> {ids, n}, valid for one tick
    this.pool = [];
    this.stats = { cells: 0, candLists: 0, candTotal: 0 };
  }
  key(cx, cz) { return (cx + OFF) * MUL + (cz + OFF); }
  cellCoord(q) { return Math.floor(q / this.cellQ); }
  /** Rebuild from the dense list of live entity ids. Q is the replicated state array. */
  rebuild(Q, ids, n) {
    for (const c of this.cells.values()) c.n = 0;
    for (const c of this.cand.values()) this.pool.push(c);
    this.cand.clear();
    const S = P.STRIDE;
    for (let i = 0; i < n; i++) {
      const e = ids[i], o = e * S;
      const k = this.key(this.cellCoord(Q[o]), this.cellCoord(Q[o + 2]));
      let c = this.cells.get(k);
      if (!c) { c = { ids: new Int32Array(16), n: 0 }; this.cells.set(k, c); }
      if (c.n === c.ids.length) { const g = new Int32Array(c.n * 2); g.set(c.ids); c.ids = g; }
      c.ids[c.n++] = e;
    }
    for (const [k, c] of this.cells) if (c.n === 0) this.cells.delete(k);
    this.stats.cells = this.cells.size; this.stats.candLists = 0; this.stats.candTotal = 0;
  }
  /** Every entity that may be within maxRange of any point of the cell holding (qx, qz). Cached per tick. */
  candidatesAt(qx, qz) {
    const cx = this.cellCoord(qx), cz = this.cellCoord(qz), key = this.key(cx, cz);
    let out = this.cand.get(key);
    if (out) return out;
    out = this.pool.pop() || { ids: new Int32Array(64), n: 0 };
    out.n = 0;
    const r = this.r, cs = this.cellSize, max2 = this.maxRange * this.maxRange;
    for (let dx = -r; dx <= r; dx++) {
      const gx = Math.max(0, Math.abs(dx) - 1) * cs;
      for (let dz = -r; dz <= r; dz++) {
        const gz = Math.max(0, Math.abs(dz) - 1) * cs;
        if (gx * gx + gz * gz > max2) continue;
        const c = this.cells.get(this.key(cx + dx, cz + dz));
        if (!c) continue;
        if (out.n + c.n > out.ids.length) { const g = new Int32Array(Math.max(out.ids.length * 2, out.n + c.n)); g.set(out.ids.subarray(0, out.n)); out.ids = g; }
        out.ids.set(c.ids.subarray(0, c.n), out.n); out.n += c.n;
      }
    }
    this.cand.set(key, out);
    this.stats.candLists++; this.stats.candTotal += out.n;
    return out;
  }
}

module.exports = { SpatialGrid };
