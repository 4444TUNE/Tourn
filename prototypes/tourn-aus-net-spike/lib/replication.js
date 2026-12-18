/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: per-viewer snapshot building.
 *
 * For each viewer the server keeps a ring of the states it sent (ids + quantized values). A new
 * snapshot is a delta against the newest one the client acked ('acked' mode - survives a later move to
 * unreliable datagrams), or against the last one sent ('sent' mode - valid because WebSocket/TCP never
 * drops or reorders). Entities unchanged against the baseline cost nothing; entities 300 m - 2 km away
 * are only refreshed every Nth snapshot; a byte budget per snapshot caps the worst case, filled in
 * priority order (position error / distance), and what does not fit stays at its baseline and is
 * sent next time with a larger error.
 */
'use strict';
const P = require('./protocol');
const { STRIDE, MASK_SIZE, MAX_ENTITIES, MAX_SLOTS, M } = P;

/** Replication state the server keeps per connected viewer. */
class ViewerRep {
  constructor(ringSize) {
    this.ring = [];
    for (let i = 0; i < ringSize; i++) this.ring.push({ seq: 0, n: 0, ids: new Uint16Array(16), vals: new Int32Array(16 * STRIDE) });
    this.infoSent = new Uint16Array(MAX_SLOTS); // gen + 1 of the info last sent per slot
    this.reset();
  }
  /** Forget everything the client holds (join, reconnect, client resync). */
  reset() {
    for (const r of this.ring) { r.seq = 0; r.n = 0; }
    this.nextSeq = 1; this.ackedSeq = 0; this.snapIndex = 0; this.lastSentAt = 0; this.infoSent.fill(0);
  }
  /** Client ack: 0 means 'I hold nothing'. Only seqs we sent and still hold are accepted. */
  ack(seq) {
    if (seq === 0) { this.ackedSeq = 0; return; }
    if (seq > this.ackedSeq && seq < this.nextSeq) this.ackedSeq = seq;
  }
  baseline() {
    const a = this.ackedSeq;
    if (!a || this.nextSeq - a >= this.ring.length || this.nextSeq - a > 255) return null;
    const e = this.ring[a % this.ring.length];
    return e.seq === a ? e : null;
  }
}

// scratch, sized for the whole world; reused by every build (single-threaded)
const S = {
  stamp: 0,
  vis: new Int32Array(MAX_ENTITIES), sent: new Int32Array(MAX_ENTITIES), baseIdx: new Int32Array(MAX_ENTITIES),
  cId: new Int32Array(MAX_ENTITIES), cMask: new Uint8Array(MAX_ENTITIES), cBase: new Int32Array(MAX_ENTITIES),
  cPri: new Float64Array(MAX_ENTITIES), cSize: new Uint16Array(MAX_ENTITIES), cBucket: new Uint8Array(MAX_ENTITIES),
  sel: new Uint8Array(MAX_ENTITIES), rm: new Uint16Array(MAX_ENTITIES), newIds: new Uint16Array(MAX_ENTITIES),
  infoSlots: new Uint16Array(MAX_SLOTS), bucketBytes: new Float64Array(64),
};

/**
 * Prepare the interest tiers from config: radii squared in quantized units.
 * @returns {{r2: Float64Array, every: Int32Array, maxR2: number, hystR2: number, maxRange: number}}
 */
function tiersFromConfig(interest, scale) {
  const t = interest.tiers;
  const r2 = new Float64Array(t.length), every = new Int32Array(t.length);
  t.forEach((x, i) => { r2[i] = (x.r * scale) ** 2; every[i] = Math.max(1, x.every | 0); });
  const maxR = t[t.length - 1].r, h = maxR + interest.hysteresis;
  return { r2, every, maxR2: (maxR * scale) ** 2, hystR2: (h * scale) ** 2, maxRange: h };
}

/**
 * Build one viewer's snapshot into writer w.
 * ctx: {Q, gen, infoName (array of Uint8Array per slot), model, colour, grid, tiers, budget, scale, tick, now, keepaliveMs}
 * v:   {rep, vqx, vqz, selfA, selfB}
 * Returns null when there is nothing to send (and the keepalive is not due); otherwise stats, with w holding the bytes.
 */
function buildSnapshot(ctx, v, w) {
  const rep = v.rep, Q = ctx.Q, scale = ctx.scale;
  const B = rep.baseline();
  const bn = B ? B.n : 0, bids = B ? B.ids : null, bvals = B ? B.vals : null;
  const stamp = ++S.stamp;
  for (let i = 0; i < bn; i++) S.baseIdx[bids[i]] = i + 1;

  const cand = ctx.grid.candidatesAt(v.vqx, v.vqz);
  const T = ctx.tiers, nT = T.r2.length, maxR2 = T.maxR2, hystR2 = T.hystR2;
  const snapIdx = rep.snapIndex++;
  let nc = 0, est = 0, visible = 0;
  const cids = cand.ids;
  for (let k = 0, kn = cand.n; k < kn; k++) {
    const e = cids[k];
    if (e === v.selfA || e === v.selfB) continue;
    const eo = e * STRIDE;
    const dx = Q[eo] - v.vqx, dz = Q[eo + 2] - v.vqz;
    const d2 = dx * dx + dz * dz;
    const bi = S.baseIdx[e] - 1;
    if (d2 > maxR2 && (bi < 0 || d2 > hystR2)) continue;
    S.vis[e] = stamp; visible++;
    let tier = 0;
    while (tier < nT - 1 && d2 > T.r2[tier]) tier++;
    const bo = bi >= 0 ? bi * STRIDE : -1;
    const mask = P.recordMask(Q, eo, bvals, bo);
    if (mask === 0) continue;
    let err;
    if (bi >= 0) {
      if ((snapIdx + e) % T.every[tier] !== 0) continue; // a far entity, not its turn
      const ex = Q[eo] - bvals[bo], ey = Q[eo + 1] - bvals[bo + 1], ez = Q[eo + 2] - bvals[bo + 2];
      err = Math.sqrt(ex * ex + ey * ey + ez * ez) / scale;
    } else err = 64; // new to this viewer: as urgent as being 64 m wrong
    let size = MASK_SIZE[mask];
    if (bi < 0) { const slot = e & (MAX_SLOTS - 1); if (rep.infoSent[slot] !== ((ctx.gen[slot] + 1) & 0xffff)) size += P.infoSize(ctx.infoName[slot].length); }
    S.cId[nc] = e; S.cMask[nc] = mask; S.cBase[nc] = bi; S.cSize[nc] = size;
    S.cPri[nc] = (err + 1) / Math.max(Math.sqrt(d2) / scale, 5);
    est += size; nc++;
  }
  // removals: in the baseline, no longer visible (left, out of range, or gone from the world)
  let nRm = 0;
  for (let i = 0; i < bn; i++) { const id = bids[i]; if (S.vis[id] !== stamp) S.rm[nRm++] = id; }

  // budget: when the changes do not fit, keep the highest-priority ones (O(n) log-bucket select)
  const room = ctx.budget - 32 - nRm * 2;
  let capped = false;
  if (est > room) {
    capped = true;
    S.bucketBytes.fill(0);
    for (let k = 0; k < nc; k++) {
      let b = Math.floor(Math.log2(S.cPri[k]) * 2) + 40;
      b = b < 0 ? 0 : b > 63 ? 63 : b;
      S.cBucket[k] = b; S.bucketBytes[b] += S.cSize[k];
    }
    let acc = 0, cut = -1;
    for (let b = 63; b >= 0; b--) { if (acc + S.bucketBytes[b] > room) { cut = b; break; } acc += S.bucketBytes[b]; }
    for (let k = 0; k < nc; k++) {
      const b = S.cBucket[k];
      if (b > cut) S.sel[k] = 1;
      else if (b === cut && acc + S.cSize[k] <= room) { S.sel[k] = 1; acc += S.cSize[k]; }
      else S.sel[k] = 0;
    }
  } else for (let k = 0; k < nc; k++) S.sel[k] = 1;

  let nSel = 0, nNew = 0, nInfo = 0, hasOrigin = false;
  for (let k = 0; k < nc; k++) {
    if (!S.sel[k]) continue;
    nSel++;
    const e = S.cId[k];
    S.sent[e] = stamp;
    if (S.cMask[k] & M.POS_A) hasOrigin = true;
    if (S.cBase[k] < 0) {
      S.newIds[nNew++] = e;
      const slot = e & (MAX_SLOTS - 1), g = (ctx.gen[slot] + 1) & 0xffff;
      if (rep.infoSent[slot] !== g) { rep.infoSent[slot] = g; S.infoSlots[nInfo++] = slot; }
    }
  }

  if (nSel === 0 && nRm === 0 && ctx.now - rep.lastSentAt < ctx.keepaliveMs) {
    for (let i = 0; i < bn; i++) S.baseIdx[bids[i]] = 0;
    return null;
  }

  // ---- write
  const seq = rep.nextSeq++;
  const ox = v.vqx, oz = v.vqz;
  P.writeSnapshotHeader(w, seq, B ? seq - B.seq : 0, ctx.tick, hasOrigin, ox, oz);
  w.ensure(6 + nRm * 2);
  w.u16(nRm);
  for (let i = 0; i < nRm; i++) w.u16(S.rm[i]);
  w.u16(nInfo);
  for (let i = 0; i < nInfo; i++) {
    const slot = S.infoSlots[i], nb = ctx.infoName[slot];
    w.ensure(7 + nb.length);
    w.u16(slot); w.u16(ctx.gen[slot]); w.u8(ctx.model[slot]); w.u8(ctx.colour[slot]); w.u8(nb.length); w.bytes(nb);
  }
  w.u16(nSel);
  for (let k = 0; k < nc; k++) {
    if (!S.sel[k]) continue;
    const e = S.cId[k], bi = S.cBase[k];
    P.writeRecord(w, e, S.cMask[k], Q, e * STRIDE, bvals, bi >= 0 ? bi * STRIDE : -1, ox, oz);
  }

  // ---- remember what the client will hold after this snapshot: baseline - removed + sent
  const entry = rep.ring[seq % rep.ring.length];
  const need = bn - nRm + nNew;
  if (entry.ids.length < need) { const c = Math.max(need, entry.ids.length * 2); entry.ids = new Uint16Array(c); entry.vals = new Int32Array(c * STRIDE); }
  if (nNew > 1) S.newIds.subarray(0, nNew).sort();
  let i = 0, j = 0, n = 0;
  const eids = entry.ids, ev = entry.vals;
  while (i < bn || j < nNew) {
    let id, fromBase;
    if (i < bn && S.vis[bids[i]] !== stamp) { i++; continue; }
    if (j >= nNew || (i < bn && bids[i] < S.newIds[j])) { id = bids[i]; fromBase = S.sent[id] !== stamp ? i : -1; i++; }
    else { id = S.newIds[j++]; fromBase = -1; }
    eids[n] = id;
    const src = fromBase >= 0 ? bvals : Q, so = fromBase >= 0 ? fromBase * STRIDE : id * STRIDE, d = n * STRIDE;
    for (let f = 0; f < STRIDE; f++) ev[d + f] = src[so + f];
    n++;
  }
  entry.seq = seq; entry.n = n;
  for (let x = 0; x < bn; x++) S.baseIdx[bids[x]] = 0;
  rep.lastSentAt = ctx.now;
  if (ctx.deltaMode === 'sent') rep.ackedSeq = seq;
  return { seq, visible, changed: nc, records: nSel, removed: nRm, infos: nInfo, capped, full: !B, bytes: w.o };
}

module.exports = { ViewerRep, buildSnapshot, tiersFromConfig };
