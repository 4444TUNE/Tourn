/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: the wire protocol, shared by the server, the bots, the tests and the browser page.
 * Loads as CommonJS in Node and as window.NetProto in a browser.
 *
 * All multi-byte values are little-endian. Every message starts with [u8 type][u8 messageVersion];
 * the connection itself is versioned by PROTOCOL_VERSION in HELLO/WELCOME.
 *
 * Positions are int32 in 1/256 m (POS_SCALE), absolute in the projected world (geo.js, metres east
 * and south of 27S 134E). +-2,600 km fits in 30 bits, so the whole continent fits one int32 per axis.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NetProto = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PROTOCOL_VERSION = 1;
  const MSG_VER = 1;
  const MSG = {
    HELLO: 0x01, STATE: 0x02, PING: 0x03, LEAVE: 0x04,
    WELCOME: 0x81, SNAPSHOT: 0x82, OVERVIEW: 0x83, CORRECTION: 0x84, PONG: 0x85, KICK: 0x86,
  };
  /** Entity ids on the wire: a player's vehicle is its slot, the player on foot is slot + PERSON_OFFSET. */
  const PERSON_OFFSET = 4096;
  const MAX_SLOTS = 4096;
  const MAX_ENTITIES = 8192;
  const POS_SCALE = 256;

  /** Replicated value layout: one int32 per field, STRIDE fields per entity. */
  const F = { QX: 0, QY: 1, QZ: 2, YAW: 3, PITCH: 4, ROLL: 5, SPEED: 6, STEER: 7, WHEELS: 8, LIGHTS: 9, FLAGS: 10 };
  const STRIDE = 11;
  /** Snapshot record field mask. */
  const M = { POS_D: 1, POS_A: 2, YAW: 4, PR: 8, SPEED: 16, SW: 32, LIGHTS: 64, FLAGS: 128 };
  const MODE = { DRIVING: 0, ON_FOOT: 1, FISHING: 2, RESTING: 3 };
  const FLAG = { MODE_MASK: 3, AWAY: 4, BOGGED: 8, WINCH: 16, HORN: 32, TRAILER: 64 };
  const LIGHT = { LOW: 1, HIGH: 2, BRAKE: 4, REVERSE: 8, IND_L: 16, IND_R: 32, BAR: 64, CAMP: 128 };
  const KICK = { FULL: 1, VERSION: 2, BAD_MSG: 3, FLOOD: 4, CHEAT: 5, TIMEOUT: 6, TAKEOVER: 7, SHUTDOWN: 8, STALE: 9 };
  const STATE_LEN_DRIVE = 31, STATE_LEN_FOOT = 46;

  /** Bytes a snapshot record of each mask takes: u16 id + u8 mask + fields. */
  const MASK_SIZE = new Uint8Array(256);
  for (let m = 0; m < 256; m++) {
    let s = 3;
    if (m & M.POS_A) s += 9; else if (m & M.POS_D) s += 6;
    if (m & M.YAW) s += 2;
    if (m & M.PR) s += 2;
    if (m & M.SPEED) s += 1;
    if (m & M.SW) s += 3;
    if (m & M.LIGHTS) s += 1;
    if (m & M.FLAGS) s += 1;
    MASK_SIZE[m] = s;
  }

  // ---- quantization -------------------------------------------------------------------------
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** metres -> 1/256 m int */
  const qPos = (m) => Math.round(m * POS_SCALE);
  const dqPos = (q) => q / POS_SCALE;
  /** radians -> u16 (0.0055 deg) */
  const qYaw = (r) => ((Math.round((r / TAU) * 65536) % 65536) + 65536) % 65536;
  const dqYaw = (q) => (q / 65536) * TAU;
  /** pitch radians (+-90 deg) -> i8, 0.71 deg */
  const qPitch = (r) => clamp(Math.round((r / (Math.PI / 2)) * 127), -127, 127);
  const dqPitch = (q) => (q / 127) * (Math.PI / 2);
  /** roll radians (+-180 deg) -> i8, 1.42 deg */
  const qRoll = (r) => clamp(Math.round((r / Math.PI) * 127), -127, 127);
  const dqRoll = (q) => (q / 127) * Math.PI;
  /** speed m/s -> i8 in 0.5 m/s, +-63.5 m/s (228 km/h) */
  const qSpeed = (v) => clamp(Math.round(v * 2), -127, 127);
  const dqSpeed = (q) => q / 2;
  /** steer -1..1 -> i8 */
  const qSteer = (s) => clamp(Math.round(s * 127), -127, 127);
  /** four suspension compressions 0..1 -> one u16 of nibbles */
  function packWheels(c0, c1, c2, c3) {
    const n = (c) => clamp(Math.round(c * 15), 0, 15);
    return n(c0) | (n(c1) << 4) | (n(c2) << 8) | (n(c3) << 12);
  }
  function unpackWheels(w, out) {
    out = out || [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) out[i] = ((w >> (i * 4)) & 15) / 15;
    return out;
  }

  // ---- byte writer / reader ------------------------------------------------------------------
  /** A growable little-endian byte writer over one ArrayBuffer. */
  class Writer {
    constructor(size) { this._alloc(size || 4096); this.o = 0; }
    _alloc(n) { this.buf = new ArrayBuffer(n); this.dv = new DataView(this.buf); this.b = new Uint8Array(this.buf); }
    reset() { this.o = 0; return this; }
    ensure(n) {
      if (this.o + n <= this.buf.byteLength) return;
      const old = this.b, o = this.o;
      this._alloc(Math.max(this.buf.byteLength * 2, o + n));
      this.b.set(old.subarray(0, o));
    }
    u8(v) { this.b[this.o++] = v; }
    i8(v) { this.dv.setInt8(this.o, v); this.o += 1; }
    u16(v) { this.dv.setUint16(this.o, v, true); this.o += 2; }
    i16(v) { this.dv.setInt16(this.o, v, true); this.o += 2; }
    i24(v) { const b = this.b, o = this.o; b[o] = v & 255; b[o + 1] = (v >> 8) & 255; b[o + 2] = (v >> 16) & 255; this.o += 3; }
    u32(v) { this.dv.setUint32(this.o, v >>> 0, true); this.o += 4; }
    i32(v) { this.dv.setInt32(this.o, v, true); this.o += 4; }
    f64(v) { this.dv.setFloat64(this.o, v, true); this.o += 8; }
    bytes(u8) { this.ensure(u8.length); this.b.set(u8, this.o); this.o += u8.length; }
    /** a copy of what was written, as a Uint8Array (a Node Buffer when Buffer exists) */
    copy() {
      const n = this.o;
      if (typeof Buffer !== 'undefined') { const out = Buffer.allocUnsafe(n); out.set(this.b.subarray(0, n)); return out; }
      return this.b.slice(0, n);
    }
  }

  /** A little-endian reader over a Uint8Array / Buffer / ArrayBuffer. */
  class Reader {
    constructor(data) {
      const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
      this.b = u8; this.dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); this.o = 0; this.n = u8.byteLength;
    }
    left() { return this.n - this.o; }
    u8() { return this.b[this.o++]; }
    i8() { const v = this.dv.getInt8(this.o); this.o += 1; return v; }
    u16() { const v = this.dv.getUint16(this.o, true); this.o += 2; return v; }
    i16() { const v = this.dv.getInt16(this.o, true); this.o += 2; return v; }
    i24() { const b = this.b, o = this.o; let v = b[o] | (b[o + 1] << 8) | (b[o + 2] << 16); if (v & 0x800000) v -= 0x1000000; this.o += 3; return v; }
    u32() { const v = this.dv.getUint32(this.o, true); this.o += 4; return v; }
    i32() { const v = this.dv.getInt32(this.o, true); this.o += 4; return v; }
    f64() { const v = this.dv.getFloat64(this.o, true); this.o += 8; return v; }
    bytes(n) { const v = this.b.subarray(this.o, this.o + n); this.o += n; return v; }
  }

  const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  const dec = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;
  /** utf-8 bytes of a string, cut to max bytes */
  function strBytes(s, max) { const b = enc.encode(String(s || '')); return b.length > max ? b.subarray(0, max) : b; }
  const bytesStr = (b) => dec.decode(b);

  // ---- HELLO (client -> server) ----------------------------------------------------------------
  /**
   * HELLO: u16 protocol, u8 flags (1 = wants the continent overview), u8 vehicle model, u8 colour,
   * str8 name, str8 reconnect token, f64 x/y/z dev spawn (NaN = let the server choose).
   */
  function encodeHello(w, h) {
    w.reset(); w.ensure(128);
    w.u8(MSG.HELLO); w.u8(MSG_VER); w.u16(h.proto == null ? PROTOCOL_VERSION : h.proto);
    w.u8(h.flags | 0); w.u8(h.model | 0); w.u8(h.colour | 0);
    const nb = strBytes(h.name, 24); w.u8(nb.length); w.bytes(nb);
    const tb = strBytes(h.token || '', 48); w.u8(tb.length); w.bytes(tb);
    w.f64(h.spawnX == null ? NaN : h.spawnX); w.f64(h.spawnY == null ? NaN : h.spawnY); w.f64(h.spawnZ == null ? NaN : h.spawnZ);
    return w;
  }
  function decodeHello(r) {
    if (r.left() < 2 + 2 + 3 + 1) return null;
    r.u8(); r.u8();
    const proto = r.u16(), flags = r.u8(), model = r.u8(), colour = r.u8();
    const nl = r.u8(); if (r.left() < nl + 1) return null;
    const name = bytesStr(r.bytes(nl));
    const tl = r.u8(); if (r.left() < tl + 24) return null;
    const token = bytesStr(r.bytes(tl));
    return { proto, flags, model, colour, name, token, spawnX: r.f64(), spawnY: r.f64(), spawnZ: r.f64() };
  }

  // ---- STATE (client -> server, 20-30 Hz) ------------------------------------------------------
  /**
   * STATE: u16 seq, u32 ack (latest snapshot seq the client holds, 0 = none), u8 epoch, u8 flags, u8 lights,
   * vehicle [i32 x y z, u16 yaw, i8 pitch, i8 roll, i8 speed, i8 steer, u16 wheels],
   * and when the mode is not DRIVING the person [i32 x y z, u16 yaw, i8 speed]. 31 or 46 bytes.
   */
  function encodeState(w, s) {
    w.reset(); w.ensure(STATE_LEN_FOOT);
    w.u8(MSG.STATE); w.u8(MSG_VER); w.u16(s.seq & 0xffff); w.u32(s.ack); w.u8(s.epoch & 255); w.u8(s.flags & 255); w.u8(s.lights & 255);
    w.i32(s.qx); w.i32(s.qy); w.i32(s.qz); w.u16(s.yaw); w.i8(s.pitch); w.i8(s.roll); w.i8(s.speed); w.i8(s.steer); w.u16(s.wheels);
    if ((s.flags & FLAG.MODE_MASK) !== MODE.DRIVING) { w.i32(s.pqx); w.i32(s.pqy); w.i32(s.pqz); w.u16(s.pyaw); w.i8(s.pspeed); }
    return w;
  }
  /** Decode a STATE into a preallocated object; returns false when the length does not match the mode. */
  function decodeStateInto(r, s) {
    const n = r.n;
    if (n !== STATE_LEN_DRIVE && n !== STATE_LEN_FOOT) return false;
    r.o = 2;
    s.seq = r.u16(); s.ack = r.u32(); s.epoch = r.u8(); s.flags = r.u8(); s.lights = r.u8();
    s.qx = r.i32(); s.qy = r.i32(); s.qz = r.i32(); s.yaw = r.u16(); s.pitch = r.i8(); s.roll = r.i8(); s.speed = r.i8(); s.steer = r.i8(); s.wheels = r.u16();
    const foot = (s.flags & FLAG.MODE_MASK) !== MODE.DRIVING;
    if (foot !== (n === STATE_LEN_FOOT)) return false;
    if (foot) { s.pqx = r.i32(); s.pqy = r.i32(); s.pqz = r.i32(); s.pyaw = r.u16(); s.pspeed = r.i8(); }
    return true;
  }

  // ---- WELCOME / CORRECTION / KICK / PING / PONG / LEAVE ---------------------------------------
  function encodeWelcome(w, m) {
    w.reset(); w.ensure(96);
    w.u8(MSG.WELCOME); w.u8(MSG_VER); w.u16(PROTOCOL_VERSION); w.u16(m.slot); w.u32(m.tick);
    w.u8(m.tickHz); w.u8(m.snapshotHz); w.u8(m.sendHz); w.u16(m.interpDelayMs); w.u8(m.epoch);
    w.i32(m.qx); w.i32(m.qy); w.i32(m.qz); w.u16(m.yaw); w.u8(m.restored ? 1 : 0);
    w.u16(m.nearR); w.u16(m.farR);
    const tb = strBytes(m.token, 48); w.u8(tb.length); w.bytes(tb);
    return w;
  }
  function decodeWelcome(r) {
    r.o = 2;
    const m = { proto: r.u16(), slot: r.u16(), tick: r.u32(), tickHz: r.u8(), snapshotHz: r.u8(), sendHz: r.u8(), interpDelayMs: r.u16(), epoch: r.u8() };
    m.qx = r.i32(); m.qy = r.i32(); m.qz = r.i32(); m.yaw = r.u16(); m.restored = r.u8() === 1;
    m.nearR = r.u16(); m.farR = r.u16();
    m.token = bytesStr(r.bytes(r.u8()));
    return m;
  }
  /** CORRECTION: the server rejected movement; snap entity (0 vehicle, 1 person) to this and echo the new epoch. */
  function encodeCorrection(w, c) {
    w.reset(); w.ensure(24);
    w.u8(MSG.CORRECTION); w.u8(MSG_VER); w.u8(c.epoch); w.u8(c.reason); w.u8(c.kind);
    w.i32(c.qx); w.i32(c.qy); w.i32(c.qz); w.u16(c.yaw);
    return w;
  }
  function decodeCorrection(r) {
    r.o = 2;
    return { epoch: r.u8(), reason: r.u8(), kind: r.u8(), qx: r.i32(), qy: r.i32(), qz: r.i32(), yaw: r.u16() };
  }
  function encodeKick(w, code, reason) {
    w.reset(); w.ensure(80); w.u8(MSG.KICK); w.u8(MSG_VER); w.u8(code);
    const b = strBytes(reason, 64); w.u8(b.length); w.bytes(b); return w;
  }
  function decodeKick(r) { r.o = 2; const code = r.u8(); return { code, reason: bytesStr(r.bytes(r.u8())) }; }
  function encodePing(w, t) { w.reset(); w.ensure(10); w.u8(MSG.PING); w.u8(MSG_VER); w.f64(t); return w; }
  function encodePong(w, t, tick) { w.reset(); w.ensure(16); w.u8(MSG.PONG); w.u8(MSG_VER); w.f64(t); w.u32(tick); return w; }
  function encodeLeave(w) { w.reset(); w.ensure(2); w.u8(MSG.LEAVE); w.u8(MSG_VER); return w; }

  // ---- OVERVIEW (server -> map subscribers, ~1 Hz) ----------------------------------------------
  /** OVERVIEW: u32 tick, u16 n, n x [u16 slot, i16 x/128 m, i16 z/128 m, u8 flags]: 7 bytes a player. */
  const OVERVIEW_UNIT = 128;
  function decodeOverview(r, out) {
    r.o = 2;
    const tick = r.u32(), n = r.u16();
    out = out || { slots: new Uint16Array(MAX_SLOTS), x: new Float32Array(MAX_SLOTS), z: new Float32Array(MAX_SLOTS), flags: new Uint8Array(MAX_SLOTS) };
    for (let i = 0; i < n; i++) {
      out.slots[i] = r.u16(); out.x[i] = r.i16() * OVERVIEW_UNIT; out.z[i] = r.i16() * OVERVIEW_UNIT; out.flags[i] = r.u8();
    }
    out.n = n; out.tick = tick;
    return out;
  }

  // ---- SNAPSHOT (server -> client, 10-20 Hz) -----------------------------------------------------
  /*
   * SNAPSHOT
   *   u8 type, u8 ver, u8 hflags (1 = origin present), u32 seq, u8 baseDelta (0 = no baseline, else seq - baseSeq),
   *   u32 serverTick, [i32 originQx, i32 originQz], u16 nRemoved, nRemoved x u16 id,
   *   u16 nInfo, nInfo x [u16 slot, u16 gen, u8 model, u8 colour, str8 name],
   *   u16 nRec, nRec x record
   * record: u16 id, u8 mask, then by mask bit:
   *   POS_D i16 dx dy dz (vs baseline) | POS_A i24 x-originQx, i24 y, i24 z-originQz
   *   YAW u16 | PR i8 pitch, i8 roll | SPEED i8 | SW i8 steer, u16 wheels | LIGHTS u8 | FLAGS u8
   * An entity in the baseline that is neither removed nor in a record is unchanged.
   * A record for an id not in the baseline starts from an all-zero entity.
   */
  const fits16 = (d) => d >= -32768 && d <= 32767;

  /** The record mask that brings a client from base (offset bo, -1 = absent) to cur (offset co). 0 = unchanged. */
  function recordMask(cur, co, base, bo) {
    let m = 0;
    if (bo < 0) {
      m = M.POS_A;
      if (cur[co + 3] !== 0) m |= M.YAW;
      if (cur[co + 4] !== 0 || cur[co + 5] !== 0) m |= M.PR;
      if (cur[co + 6] !== 0) m |= M.SPEED;
      if (cur[co + 7] !== 0 || cur[co + 8] !== 0) m |= M.SW;
      if (cur[co + 9] !== 0) m |= M.LIGHTS;
      if (cur[co + 10] !== 0) m |= M.FLAGS;
      return m;
    }
    const dx = cur[co] - base[bo], dy = cur[co + 1] - base[bo + 1], dz = cur[co + 2] - base[bo + 2];
    if (dx !== 0 || dy !== 0 || dz !== 0) m |= fits16(dx) && fits16(dy) && fits16(dz) ? M.POS_D : M.POS_A;
    if (cur[co + 3] !== base[bo + 3]) m |= M.YAW;
    if (cur[co + 4] !== base[bo + 4] || cur[co + 5] !== base[bo + 5]) m |= M.PR;
    if (cur[co + 6] !== base[bo + 6]) m |= M.SPEED;
    if (cur[co + 7] !== base[bo + 7] || cur[co + 8] !== base[bo + 8]) m |= M.SW;
    if (cur[co + 9] !== base[bo + 9]) m |= M.LIGHTS;
    if (cur[co + 10] !== base[bo + 10]) m |= M.FLAGS;
    return m;
  }

  /** Write the snapshot header up to (not including) the removed list. */
  function writeSnapshotHeader(w, seq, baseDelta, tick, hasOrigin, ox, oz) {
    w.reset(); w.ensure(64);
    w.u8(MSG.SNAPSHOT); w.u8(MSG_VER); w.u8(hasOrigin ? 1 : 0); w.u32(seq); w.u8(baseDelta); w.u32(tick);
    if (hasOrigin) { w.i32(ox); w.i32(oz); }
  }
  /** Write one record; cur/co is the new value, base/bo the baseline (-1 = none, implicit zeros). */
  function writeRecord(w, id, mask, cur, co, base, bo, ox, oz) {
    w.ensure(24);
    w.u16(id); w.u8(mask);
    if (mask & M.POS_A) { w.i24(cur[co] - ox); w.i24(cur[co + 1]); w.i24(cur[co + 2] - oz); }
    else if (mask & M.POS_D) { w.i16(cur[co] - base[bo]); w.i16(cur[co + 1] - base[bo + 1]); w.i16(cur[co + 2] - base[bo + 2]); }
    if (mask & M.YAW) w.u16(cur[co + 3]);
    if (mask & M.PR) { w.i8(cur[co + 4]); w.i8(cur[co + 5]); }
    if (mask & M.SPEED) w.i8(cur[co + 6]);
    if (mask & M.SW) { w.i8(cur[co + 7]); w.u16(cur[co + 8]); }
    if (mask & M.LIGHTS) w.u8(cur[co + 9]);
    if (mask & M.FLAGS) w.u8(cur[co + 10]);
  }
  /** Bytes of one info entry for a name of nameLen bytes. */
  const infoSize = (nameLen) => 7 + nameLen;

  const _idx = new Int32Array(MAX_ENTITIES); // id -> output index + 1, kept all-zero between calls
  const _rm = new Uint8Array(MAX_ENTITIES);

  /**
   * Decode a SNAPSHOT against the baseline the header names.
   * getBase(seq) returns a previously decoded state {seq, n, ids, vals} or null.
   * Returns {seq, baseSeq, tick, n, ids: Uint16Array, vals: Int32Array, removed, infos, nRec, bytes}
   * or {error} when the baseline is missing or the message is malformed.
   */
  function decodeSnapshot(data, getBase) {
    const r = data instanceof Reader ? data : new Reader(data);
    r.o = 2;
    const hflags = r.u8(), seq = r.u32(), baseDelta = r.u8(), tick = r.u32();
    let ox = 0, oz = 0;
    if (hflags & 1) { ox = r.i32(); oz = r.i32(); }
    const baseSeq = baseDelta ? (seq - baseDelta) >>> 0 : 0;
    let base = null;
    if (baseDelta) { base = getBase(baseSeq); if (!base || base.seq !== baseSeq) return { error: 'missing-baseline', seq, baseSeq }; }
    const nRemoved = r.u16();
    const removed = new Uint16Array(nRemoved);
    for (let i = 0; i < nRemoved; i++) { removed[i] = r.u16(); _rm[removed[i]] = 1; }
    const nInfo = r.u16();
    const infos = [];
    for (let i = 0; i < nInfo; i++) {
      const slot = r.u16(), gen = r.u16(), model = r.u8(), colour = r.u8(), nl = r.u8();
      infos.push({ slot, gen, model, colour, name: bytesStr(r.bytes(nl)) });
    }
    const nRec = r.u16();
    const bn = base ? base.n : 0;
    const cap = bn + nRec;
    let ids = new Uint16Array(cap), vals = new Int32Array(cap * STRIDE), n = 0;
    for (let i = 0; i < bn; i++) {
      const id = base.ids[i];
      if (_rm[id]) continue;
      ids[n] = id; vals.set(base.vals.subarray(i * STRIDE, i * STRIDE + STRIDE), n * STRIDE); _idx[id] = n + 1; n++;
    }
    let appended = false, bad = false;
    for (let k = 0; k < nRec; k++) {
      if (r.left() < 3) { bad = true; break; }
      const id = r.u16(), mask = r.u8();
      if (id >= MAX_ENTITIES || r.left() < MASK_SIZE[mask] - 3) { bad = true; break; }
      let j = _idx[id] - 1;
      if (j < 0) { j = n++; ids[j] = id; _idx[id] = j + 1; appended = true; }
      const o = j * STRIDE;
      if (mask & M.POS_A) { vals[o] = r.i24() + ox; vals[o + 1] = r.i24(); vals[o + 2] = r.i24() + oz; }
      else if (mask & M.POS_D) { vals[o] += r.i16(); vals[o + 1] += r.i16(); vals[o + 2] += r.i16(); }
      if (mask & M.YAW) vals[o + 3] = r.u16();
      if (mask & M.PR) { vals[o + 4] = r.i8(); vals[o + 5] = r.i8(); }
      if (mask & M.SPEED) vals[o + 6] = r.i8();
      if (mask & M.SW) { vals[o + 7] = r.i8(); vals[o + 8] = r.u16(); }
      if (mask & M.LIGHTS) vals[o + 9] = r.u8();
      if (mask & M.FLAGS) vals[o + 10] = r.u8();
    }
    for (let i = 0; i < n; i++) _idx[ids[i]] = 0;
    for (let i = 0; i < nRemoved; i++) _rm[removed[i]] = 0;
    if (bad) return { error: 'malformed', seq };
    if (appended) {
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => ids[a] - ids[b]);
      const ids2 = new Uint16Array(n), vals2 = new Int32Array(n * STRIDE);
      for (let i = 0; i < n; i++) { ids2[i] = ids[order[i]]; vals2.set(vals.subarray(order[i] * STRIDE, order[i] * STRIDE + STRIDE), i * STRIDE); }
      ids = ids2; vals = vals2;
    }
    return { seq, baseSeq, tick, n, ids, vals, removed, infos, nRec, bytes: r.n };
  }

  return {
    PROTOCOL_VERSION, MSG_VER, MSG, PERSON_OFFSET, MAX_SLOTS, MAX_ENTITIES, POS_SCALE, F, STRIDE, M, MODE, FLAG, LIGHT, KICK,
    STATE_LEN_DRIVE, STATE_LEN_FOOT, MASK_SIZE, OVERVIEW_UNIT,
    clamp, qPos, dqPos, qYaw, dqYaw, qPitch, dqPitch, qRoll, dqRoll, qSpeed, dqSpeed, qSteer, packWheels, unpackWheels,
    Writer, Reader, strBytes, bytesStr,
    encodeHello, decodeHello, encodeState, decodeStateInto, encodeWelcome, decodeWelcome, encodeCorrection, decodeCorrection,
    encodeKick, decodeKick, encodePing, encodePong, encodeLeave, decodeOverview,
    recordMask, writeSnapshotHeader, writeRecord, infoSize, decodeSnapshot,
  };
});
