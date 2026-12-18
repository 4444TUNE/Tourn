/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: protocol, delta replication, interest, validation and projection tests.
 * Run: node --test tests/
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../lib/protocol');
const Geo = require('../lib/geo');
const { SpatialGrid } = require('../lib/interest');
const { ViewerRep, buildSnapshot, tiersFromConfig } = require('../lib/replication');
const { MovementBudget, TokenBucket, ViolationScore } = require('../lib/validate');

/** Deterministic PRNG (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SCALE = P.POS_SCALE;
const INTEREST = { cellSize: 500, tiers: [{ r: 300, every: 1 }, { r: 2000, every: 4 }], hysteresis: 100 };

/** A small world of n entities scattered within spread metres of the origin. */
function makeWorld(n, spread, seed) {
  const r = rng(seed);
  const Q = new Int32Array(P.MAX_ENTITIES * P.STRIDE);
  const alive = new Uint8Array(P.MAX_ENTITIES);
  const ids = [];
  for (let i = 0; i < n; i++) {
    const e = i < n / 2 ? i : P.PERSON_OFFSET + i;
    const o = e * P.STRIDE;
    Q[o] = P.qPos((r() - 0.5) * spread); Q[o + 1] = P.qPos(200 + r() * 20); Q[o + 2] = P.qPos((r() - 0.5) * spread);
    Q[o + 3] = (r() * 65536) | 0; Q[o + 4] = ((r() - 0.5) * 40) | 0; Q[o + 5] = ((r() - 0.5) * 40) | 0;
    Q[o + 6] = ((r() - 0.3) * 60) | 0; Q[o + 7] = 0; Q[o + 8] = (r() * 65535) | 0; Q[o + 9] = (r() * 8) | 0; Q[o + 10] = (r() * 4) | 0;
    alive[e] = 1; ids.push(e);
  }
  const ctx = {
    Q, gen: new Uint16Array(P.MAX_SLOTS), infoName: Array.from({ length: P.MAX_SLOTS }, (_, s) => P.strBytes('p' + s, 24)),
    model: new Uint8Array(P.MAX_SLOTS), colour: new Uint8Array(P.MAX_SLOTS),
    grid: new SpatialGrid(INTEREST.cellSize, SCALE, 2100), tiers: tiersFromConfig(INTEREST, SCALE),
    budget: 1 << 20, scale: SCALE, tick: 0, now: 0, keepaliveMs: 1000, deltaMode: 'acked',
  };
  return { Q, alive, ids, ctx, r };
}
function rebuild(world) {
  const live = Int32Array.from(world.ids.filter((e) => world.alive[e]));
  world.ctx.grid.rebuild(world.Q, live, live.length);
}
/** Client side: a ring of decoded states. */
function makeClient() {
  const states = new Map();
  return {
    states,
    apply(buf) {
      const s = P.decodeSnapshot(buf, (seq) => states.get(seq) || null);
      assert.equal(s.error, undefined, 'decode error ' + s.error);
      states.set(s.seq, s);
      for (const k of states.keys()) if (k < s.seq - 40) states.delete(k);
      return s;
    },
  };
}
function sameState(decoded, entry) {
  assert.equal(decoded.n, entry.n, 'entity count');
  for (let i = 0; i < entry.n; i++) {
    assert.equal(decoded.ids[i], entry.ids[i], 'id at ' + i);
    for (let f = 0; f < P.STRIDE; f++) assert.equal(decoded.vals[i * P.STRIDE + f], entry.vals[i * P.STRIDE + f], `id ${entry.ids[i]} field ${f}`);
  }
}

test('quantization round-trips within its resolution', () => {
  for (const m of [0, 1.234, -2000000.5, 1999999.996]) assert.ok(Math.abs(P.dqPos(P.qPos(m)) - m) <= 0.5 / SCALE + 1e-9);
  for (const a of [0, 1, -1, 3.1, -3.1, 6.2]) {
    const back = P.dqYaw(P.qYaw(a)), d = Math.atan2(Math.sin(back - a), Math.cos(back - a));
    assert.ok(Math.abs(d) < (Math.PI * 2) / 65536);
  }
  assert.equal(P.qSpeed(200), 127);
  assert.deepEqual(P.unpackWheels(P.packWheels(0, 1, 0.4, 0.8)).map((x) => Math.round(x * 15)), [0, 15, 6, 12]);
});

test('STATE and HELLO encode/decode', () => {
  const w = new P.Writer(64);
  const s = { seq: 7, ack: 123456, epoch: 3, flags: P.MODE.ON_FOOT, lights: 5, qx: -500000000, qy: 51200, qz: 400000000, yaw: 65535, pitch: -127, roll: 127, speed: -3, steer: 64, wheels: 0xbeef, pqx: 1, pqy: 2, pqz: 3, pyaw: 9, pspeed: 4 };
  P.encodeState(w, s);
  assert.equal(w.o, P.STATE_LEN_FOOT);
  const out = {};
  assert.ok(P.decodeStateInto(new P.Reader(w.copy()), out));
  for (const k of Object.keys(s)) assert.equal(out[k], s[k], k);
  P.encodeHello(w, { flags: 1, model: 3, colour: 9, name: 'camp:bigred:1', token: 'abc', spawnX: 1.5, spawnY: 2, spawnZ: -3 });
  const h = P.decodeHello(new P.Reader(w.copy()));
  assert.equal(h.name, 'camp:bigred:1'); assert.equal(h.token, 'abc'); assert.equal(h.spawnZ, -3); assert.equal(h.proto, P.PROTOCOL_VERSION);
});

for (const mode of ['acked', 'sent']) {
  test(`delta snapshots decode to exactly the server's view of the client (${mode}, lagged acks, churn)`, () => {
    const world = makeWorld(400, 4000, 42);
    world.ctx.deltaMode = mode;
    const rep = new ViewerRep(16);
    const client = makeClient();
    const viewer = { rep, vqx: 0, vqz: 0, selfA: -1, selfB: -1 };
    const w = new P.Writer(65536);
    const pendingAcks = [];
    let sent = 0;
    for (let tick = 1; tick <= 200; tick++) {
      world.ctx.tick = tick; world.ctx.now = tick * 50;
      for (const e of world.ids) { // move some, kill and revive a few
        const o = e * P.STRIDE;
        if (world.r() < 0.3) { Q_move(world.Q, o, world.r); }
        if (world.r() < 0.01) world.alive[e] ^= 1;
      }
      rebuild(world);
      const st = buildSnapshot(world.ctx, viewer, w);
      if (!st) continue;
      sent++;
      const decoded = client.apply(w.copy());
      sameState(decoded, rep.ring[st.seq % rep.ring.length]);
      pendingAcks.push(st.seq);
      if (pendingAcks.length > 3) rep.ack(pendingAcks.shift()); // ack ~3 snapshots late
    }
    assert.ok(sent > 150);
  });
}
function Q_move(Q, o, r) {
  Q[o] += ((r() - 0.5) * 6 * SCALE) | 0; Q[o + 2] += ((r() - 0.5) * 6 * SCALE) | 0; Q[o + 1] += ((r() - 0.5) * 0.2 * SCALE) | 0;
  if (r() < 0.5) Q[o + 3] = (Q[o + 3] + 100) & 0xffff;
  if (r() < 0.2) Q[o + 9] ^= 1;
}

test('a tight byte budget caps every snapshot and still converges to the truth', () => {
  const world = makeWorld(600, 1200, 7);
  world.ctx.budget = 1400;
  const rep = new ViewerRep(16);
  const client = makeClient();
  const viewer = { rep, vqx: 0, vqz: 0, selfA: -1, selfB: -1 };
  const w = new P.Writer(65536);
  let last = null;
  for (let tick = 1; tick <= 120; tick++) {
    world.ctx.tick = tick; world.ctx.now = tick * 50;
    rebuild(world);
    const st = buildSnapshot(world.ctx, viewer, w);
    if (!st) continue;
    assert.ok(st.bytes <= 1400, 'snapshot ' + st.bytes + ' bytes');
    last = client.apply(w.copy());
    rep.ack(st.seq);
  }
  // nothing moved: after enough snapshots the client holds every visible entity at its true value
  rebuild(world);
  const visible = world.ids.filter((e) => world.alive[e] && Math.hypot(world.Q[e * P.STRIDE], world.Q[e * P.STRIDE + 2]) <= 2000 * SCALE);
  assert.equal(last.n, visible.length);
  for (let i = 0; i < last.n; i++) {
    const e = last.ids[i];
    for (let f = 0; f < P.STRIDE; f++) assert.equal(last.vals[i * P.STRIDE + f], world.Q[e * P.STRIDE + f]);
  }
});

test('interest tiers: near every snapshot, far every 4th, nothing past 2 km', () => {
  const world = makeWorld(0, 0, 1);
  const put = (e, m) => { const o = e * P.STRIDE; world.Q[o] = P.qPos(m); world.Q[o + 1] = P.qPos(100); world.alive[e] = 1; world.ids.push(e); };
  put(1, 250); put(2, 1500); put(3, 2600);
  const rep = new ViewerRep(16), client = makeClient(), w = new P.Writer(4096);
  const viewer = { rep, vqx: 0, vqz: 0, selfA: -1, selfB: -1 };
  const updates = { 1: 0, 2: 0 };
  for (let tick = 1; tick <= 40; tick++) {
    world.ctx.tick = tick; world.ctx.now = tick * 50;
    world.Q[1 * P.STRIDE + 3] = tick; world.Q[2 * P.STRIDE + 3] = tick; // both change every tick
    rebuild(world);
    const st = buildSnapshot(world.ctx, viewer, w);
    const s = client.apply(w.copy());
    rep.ack(st.seq);
    assert.ok(!Array.from(s.ids).includes(3), 'entity beyond 2 km was sent');
    if (tick > 1) for (const e of [1, 2]) if (s.vals[Array.from(s.ids).indexOf(e) * P.STRIDE + 3] === tick) updates[e]++;
  }
  assert.equal(updates[1], 39);
  assert.ok(updates[2] >= 9 && updates[2] <= 10, 'far entity updates ' + updates[2]);
});

test('movement budget: honest jitter passes, speed hacks and teleports fail', () => {
  const vmax = 55;
  const mb = new MovementBudget(vmax, 1, 120, 25, 0, 0, 0, 0);
  let x = 0, t = 0;
  // honest 36 m/s with bunched arrivals: pairs 0 ms apart every 100 ms
  for (let i = 0; i < 400; i++) { t += i % 2 ? 0 : 100; x += 1.8; assert.equal(mb.check(t, x, 0, 0), null, 'honest step ' + i); }
  const cheat = new MovementBudget(vmax, 1, 120, 25, 0, 0, 0, 0);
  let bad = null; x = 0; t = 0;
  for (let i = 0; i < 100 && !bad; i++) { t += 50; x += 75 * 0.05; bad = cheat.check(t, x, 0, 0); } // 75 m/s
  assert.equal(bad, 'speed');
  const tp = new MovementBudget(vmax, 1, 120, 25, 0, 0, 0, 0);
  assert.equal(tp.check(50, 5000, 0, 0), 'teleport');
  const fly = new MovementBudget(vmax, 1, 120, 25, 0, 0, 0, 0);
  let r = null; for (let i = 1; i < 60 && !r; i++) r = fly.check(i * 50, 0, i * 2.5, 0); // rising 50 m/s
  assert.equal(r, 'rise');
});

test('rate limit and violation score', () => {
  const b = new TokenBucket(35, 70, 0);
  let ok = 0; for (let i = 0; i < 200; i++) if (b.take(0)) ok++;
  assert.equal(ok, 70);
  const v = new ViolationScore(0.2, 10, 0);
  let kicked = false; for (let i = 0; i < 11; i++) kicked = v.add(i * 10);
  assert.ok(kicked);
});

test('projection: real distances within 1% and exact round trip', () => {
  const d = (a, b) => { const p = Geo.placeXZ(a), q = Geo.placeXZ(b); return Math.hypot(p.x - q.x, p.z - q.z) / 1000; };
  assert.ok(Math.abs(d('sydney', 'melbourne') - 713) / 713 < 0.01);
  for (const k of ['darwin', 'perth', 'thetip', 'adelaide']) {
    const p = Geo.placeXZ(k), ll = Geo.toLatLon(p.x, p.z);
    assert.ok(Math.abs(ll.lat - Geo.PLACES[k][0]) < 1e-9 && Math.abs(ll.lon - Geo.PLACES[k][1]) < 1e-9);
  }
  const north = Geo.placeXZ('darwin'), south = Geo.placeXZ('adelaide');
  assert.ok(north.z < south.z, 'north is -z');
});
