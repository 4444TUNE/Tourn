/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: one lobby, one Node process, up to cfg.server.maxPlayers players on a
 * whole-of-Australia world in metres.
 *
 *   node lib/server.js [--server.port=8787] [--interest.deltaBaseline=sent] [--server.maxPlayers=3100] ...
 *
 * Any config.json key can be overridden as --section.key=value. Binds to 127.0.0.1 only.
 * HTTP on the same port: GET / (browser page), /health, /metrics, /metrics/reset. WebSocket on /ws.
 *
 * Authority split: movement is client-simulated and server-validated (tolerance band, validate.js);
 * everything that matters (money, ownership, rewards) would be server-decided - not in this spike.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { performance, monitorEventLoopDelay } = require('perf_hooks');
const { WebSocketServer } = require('ws');
const P = require('./protocol');
const Geo = require('./geo');
const { SpatialGrid } = require('./interest');
const { ViewerRep, buildSnapshot, tiersFromConfig } = require('./replication');
const { TokenBucket, MovementBudget, ViolationScore, inBounds } = require('./validate');
const { RateLog } = require('./ratelog');

// ---- config ----------------------------------------------------------------------------------
/** config.json plus --section.key=value overrides */
function loadConfig(argv) {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8'));
  for (const a of argv) {
    const m = /^--([\w.]+)=(.*)$/.exec(a);
    if (!m) continue;
    const keys = m[1].split('.');
    let o = cfg;
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]] = o[keys[i]] || {};
    let v = m[2];
    try { v = JSON.parse(v); } catch (_) { /* a plain string */ }
    o[keys[keys.length - 1]] = v;
  }
  return cfg;
}
const cfg = loadConfig(process.argv.slice(2));
const SC = cfg.server, IC = cfg.interest, VC = cfg.validation, QC = cfg.quant;
const S = P.POS_SCALE;
if (QC.posScale !== S) throw new Error('quant.posScale must match protocol POS_SCALE');
const MAXP = Math.min(SC.maxPlayers, P.MAX_SLOTS - 1);
const rlog = new RateLog(cfg.log.perKeyPer10s);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// ---- world state -----------------------------------------------------------------------------
const Q = new Int32Array(P.MAX_ENTITIES * P.STRIDE);   // replicated, quantized
const alive = new Uint8Array(P.MAX_ENTITIES);
const players = new Array(P.MAX_SLOTS).fill(null);
const live = [];                                          // dense list of player objects
const gen = new Uint16Array(P.MAX_SLOTS), model = new Uint8Array(P.MAX_SLOTS), colour = new Uint8Array(P.MAX_SLOTS);
const EMPTY = new Uint8Array(0);
const infoName = new Array(P.MAX_SLOTS).fill(EMPTY);
const tokens = new Map();
const freeSlots = [];
for (let s = 0; s < MAXP; s++) freeSlots.push({ slot: s, at: -1e12 });
const aliveIds = new Int32Array(P.MAX_ENTITIES);
const tiers = tiersFromConfig(IC, S);
const grid = new SpatialGrid(IC.cellSize, S, tiers.maxRange);
const writer = new P.Writer(65536), small = new P.Writer(256);
let tick = 0;
const ctx = {
  Q, gen, infoName, model, colour, grid, tiers, budget: IC.snapshotByteBudget, scale: S, tick: 0, now: 0,
  keepaliveMs: SC.emptySnapshotKeepaliveMs, deltaMode: IC.deltaBaseline,
};
const DEFAULT_SPAWN = Geo.placeXZ('alice');
const REASON = { bounds: 1, teleport: 2, speed: 3, rise: 4, 'ghost-drive': 5, 'exit-distance': 6, 'board-distance': 7 };

// ---- metrics ---------------------------------------------------------------------------------
const elDelay = monitorEventLoopDelay({ resolution: 10 });
elDelay.enable();
let M;
function resetMetrics(now) {
  M = {
    t0: now, wall0: Date.now(), ticks: [], tickCpu: [], tickLate: [], perSec: [],
    snapsSent: 0, skippedEmpty: 0, skippedBackpressure: 0, capped: 0, full: 0, records: 0, removed: 0, infos: 0, visible: 0,
    payloadOut: 0, wsHdrOut: 0, tcpipOut: 0, tlsOut: 0, framesOut: 0, segsOut: 0, overviewBytes: 0, overviewFrames: 0,
    bytesIn: 0, msgsIn: 0, statesIn: 0, rateDrops: 0, staleEpoch: 0, badMsgs: 0,
    joins: 0, reconnects: 0, leaves: 0, disconnects: 0, graceExpired: 0, rejectedFull: 0, kicks: {}, violations: {}, corrections: 0,
    candCellsAvg: 0, candTotal: 0, candLists: 0,
  };
  elDelay.reset();
  for (const p of live) { p.m = newPlayerMetrics(); p.m.windowOk = !!p.ws; }
  prevCpu = process.cpuUsage(); prevElu = performance.eventLoopUtilization();
}
function newPlayerMetrics() { return { bytes: 0, wire: 0, frames: 0, snaps: 0, visSum: 0, recSum: 0, capped: 0, windowOk: false }; }
let prevCpu = process.cpuUsage(), prevElu = performance.eventLoopUtilization();
resetMetrics(performance.now());
const wsHdr = (n) => (n < 126 ? 2 : n < 65536 ? 4 : 10);
/** Count one outgoing frame: payload, WS header, estimated TCP/IP headers (52 B per 1448 B segment) and TLS 1.3 record overhead (22 B). */
function countOut(p, n) {
  const h = wsHdr(n), segs = Math.ceil((n + h + 22) / 1448), tcpip = segs * 52;
  M.payloadOut += n; M.wsHdrOut += h; M.tcpipOut += tcpip; M.tlsOut += 22; M.framesOut++; M.segsOut += segs;
  if (p) { p.m.bytes += n + h; p.m.wire += n + h + tcpip; p.m.frames++; }
}
setInterval(() => {
  const c = process.cpuUsage(prevCpu); prevCpu = process.cpuUsage();
  const e = performance.eventLoopUtilization(prevElu); prevElu = performance.eventLoopUtilization();
  const mu = process.memoryUsage();
  M.perSec.push({ cpuPct: (c.user + c.system) / 10000, elu: e.utilization, rss: mu.rss, heap: mu.heapUsed, ext: mu.external, ab: mu.arrayBuffers, players: live.length });
  housekeeping(performance.now());
}, 1000).unref();

// ---- players ---------------------------------------------------------------------------------
function takeSlot(now) {
  if (!freeSlots.length || freeSlots[0].at + SC.slotQuarantineMs > now) return -1;
  return freeSlots.shift().slot;
}
function send(p, buf) { if (p.ws && p.ws.readyState === 1) { p.ws.send(buf, { binary: true, compress: false }); countOut(p, buf.length); } }
function viewEntity(p) { return p.foot ? p.slot + P.PERSON_OFFSET : p.slot; }

/** Write a replicated entity; parked entities (speed 0) go through a deadband so physics jitter is free. */
function writeQ(e, qx, qy, qz, yaw, pitch, roll, speed, steer, wheels, lights, flags) {
  const o = e * P.STRIDE;
  if (speed === 0 && Q[o + 6] === 0 && alive[e]) {
    const db = QC.deadbandPos;
    if (Math.abs(qx - Q[o]) > db || Math.abs(qy - Q[o + 1]) > db || Math.abs(qz - Q[o + 2]) > db) { Q[o] = qx; Q[o + 1] = qy; Q[o + 2] = qz; }
    let dy = Math.abs(yaw - Q[o + 3]); if (dy > 32768) dy = 65536 - dy;
    if (dy > QC.deadbandYaw) Q[o + 3] = yaw;
    if (Math.abs(pitch - Q[o + 4]) > QC.deadbandTilt || Math.abs(roll - Q[o + 5]) > QC.deadbandTilt) { Q[o + 4] = pitch; Q[o + 5] = roll; }
    if (Math.abs(steer - Q[o + 7]) > 2) Q[o + 7] = steer;
    let wd = 0; for (let i = 0; i < 16; i += 4) wd = Math.max(wd, Math.abs(((wheels >> i) & 15) - ((Q[o + 8] >> i) & 15)));
    if (wd > 1) Q[o + 8] = wheels;
  } else {
    Q[o] = qx; Q[o + 1] = qy; Q[o + 2] = qz; Q[o + 3] = yaw; Q[o + 4] = pitch; Q[o + 5] = roll; Q[o + 7] = steer; Q[o + 8] = wheels;
  }
  Q[o + 6] = speed; Q[o + 9] = lights; Q[o + 10] = flags;
}
function setAway(p, on) {
  for (const e of [p.slot, p.slot + P.PERSON_OFFSET]) { const o = e * P.STRIDE + 10; Q[o] = on ? Q[o] | P.FLAG.AWAY : Q[o] & ~P.FLAG.AWAY; }
}

function newPlayer(slot, h, now) {
  const p = {
    slot, name: h.name || 'player', token: crypto.randomBytes(16).toString('hex'), ws: null, conn: null, state: 'active',
    graceUntil: 0, epoch: 0, foot: false, joinedAt: now, lastMsgAt: now, staleSince: 0,
    rate: new TokenBucket(VC.msgRatePerSec, VC.msgBurst, now), floodDrops: 0, floodT0: now,
    score: new ViolationScore(VC.violationDecayPerSec, VC.violationKickScore, now), violations: 0,
    rep: new ViewerRep(IC.baselineRing), wantOverview: false, v: { rep: null, vqx: 0, vqz: 0, selfA: slot, selfB: slot + P.PERSON_OFFSET },
    m: newPlayerMetrics(), group: groupOf(h.name || ''), kicked: false, leaving: false,
  };
  p.v.rep = p.rep;
  return p;
}
function groupOf(name) { const s = name.split(':'); return s[0] === 'camp' ? 'camp:' + s[1] : s[0] || 'other'; }

function onHello(conn, h, now) {
  const ws = conn.ws;
  if (h.proto !== P.PROTOCOL_VERSION) return kickConn(ws, P.KICK.VERSION, 'protocol ' + h.proto + ' != ' + P.PROTOCOL_VERSION);
  let p = h.token ? players[tokens.get(h.token)] : null;
  let restored = false;
  if (p && p.token === h.token) {
    if (p.conn) { const old = p.conn; old.p = null; kickConn(old.ws, P.KICK.TAKEOVER, 'session taken over'); }
    restored = true; M.reconnects++;
    p.state = 'active'; p.graceUntil = 0; setAway(p, false);
    p.rep.reset(); p.epoch = (p.epoch + 1) & 255; p.staleSince = 0;
    const vo = p.slot * P.STRIDE;
    p.vmove.reset(now, Q[vo] / S, Q[vo + 1] / S, Q[vo + 2] / S);
    if (p.foot) { const po = (p.slot + P.PERSON_OFFSET) * P.STRIDE; p.pmove.reset(now, Q[po] / S, Q[po + 1] / S, Q[po + 2] / S); }
  } else {
    if (live.length >= MAXP) { M.rejectedFull++; return kickConn(ws, P.KICK.FULL, 'lobby full'); }
    const slot = takeSlot(now);
    if (slot < 0) { M.rejectedFull++; return kickConn(ws, P.KICK.FULL, 'no free slot'); }
    p = newPlayer(slot, h, now);
    gen[slot] = (gen[slot] + 1) & 0xffff; model[slot] = h.model; colour[slot] = h.colour; infoName[slot] = P.strBytes(p.name, 24);
    players[slot] = p; live.push(p); tokens.set(p.token, slot); M.joins++;
    let x = DEFAULT_SPAWN.x, z = DEFAULT_SPAWN.z, y = Geo.height(x, z);
    if (SC.allowDevSpawn && Number.isFinite(h.spawnX) && Number.isFinite(h.spawnZ)) { x = h.spawnX; z = h.spawnZ; y = Number.isFinite(h.spawnY) ? h.spawnY : Geo.height(x, z); }
    alive[slot] = 0; alive[slot + P.PERSON_OFFSET] = 0;
    writeQ(slot, P.qPos(x), P.qPos(y), P.qPos(z), 0, 0, 0, 0, 0, 0, 0, 0);
    alive[slot] = 1;
    p.vmove = new MovementBudget(VC.maxSpeedVehicle, VC.burstSecondsVehicle, VC.teleportMetres, VC.maxRiseSpeed, now, x, y, z);
    p.pmove = new MovementBudget(VC.maxSpeedFoot, VC.burstSecondsFoot, VC.teleportMetres, VC.maxRiseSpeed, now, x, y, z);
  }
  p.conn = conn; p.ws = ws; conn.p = p; p.lastMsgAt = now; p.wantOverview = !!(h.flags & 1); p.m.windowOk = false;
  const ve = viewEntity(p) * P.STRIDE;
  const vo = p.slot * P.STRIDE;
  send(p, P.encodeWelcome(small, {
    slot: p.slot, tick, tickHz: SC.tickHz, snapshotHz: SC.snapshotHz, sendHz: cfg.client.sendHz, interpDelayMs: cfg.client.interpDelayMs,
    epoch: p.epoch, qx: Q[vo], qy: Q[vo + 1], qz: Q[vo + 2], yaw: Q[vo + 3], restored, nearR: IC.tiers[0].r, farR: IC.tiers[IC.tiers.length - 1].r, token: p.token,
  }).copy());
  if (restored) rlog.log('reconnect', `slot ${p.slot} ${p.name} back at ${(Q[ve] / S).toFixed(0)},${(Q[ve + 2] / S).toFixed(0)}`);
}

function kickConn(ws, code, reason) {
  M.kicks[code] = (M.kicks[code] || 0) + 1;
  try { if (ws.readyState === 1) { const b = P.encodeKick(small, code, reason).copy(); ws.send(b); countOut(null, b.length); ws.close(4000 + code, reason.slice(0, 60)); } else ws.terminate(); } catch (_) { /* gone */ }
}
function kick(p, code, reason) {
  p.kicked = true;
  rlog.log('kick:' + code, `slot ${p.slot} ${p.name}: ${reason}`);
  if (p.ws) kickConn(p.ws, code, reason); else removePlayer(p);
}
function removePlayer(p) {
  if (players[p.slot] !== p) return;
  alive[p.slot] = 0; alive[p.slot + P.PERSON_OFFSET] = 0;
  players[p.slot] = null; tokens.delete(p.token);
  const i = live.indexOf(p); if (i >= 0) { live[i] = live[live.length - 1]; live.pop(); }
  freeSlots.push({ slot: p.slot, at: performance.now() });
}

function violation(p, kind, ent, now) {
  M.violations[kind] = (M.violations[kind] || 0) + 1; p.violations++;
  rlog.log('violation:' + kind, `slot ${p.slot} ${p.name} ${kind} (${ent ? 'person' : 'vehicle'})`);
  if (p.score.add(now)) return kick(p, P.KICK.CHEAT, 'movement: ' + kind);
  // snap the client back to its last valid position under a new epoch; in-flight states are ignored until echoed
  const mb = ent ? p.pmove : p.vmove;
  p.epoch = (p.epoch + 1) & 255; M.corrections++;
  const o = (ent ? p.slot + P.PERSON_OFFSET : p.slot) * P.STRIDE;
  send(p, P.encodeCorrection(small, { epoch: p.epoch, reason: REASON[kind] || 0, kind: ent, qx: P.qPos(mb.x), qy: P.qPos(mb.y), qz: P.qPos(mb.z), yaw: Q[o + 3] }).copy());
  mb.reset(now, mb.x, mb.y, mb.z);
}

const st = {};
function onState(p, data, now) {
  M.statesIn++;
  if (!P.decodeStateInto(new P.Reader(data), st)) return badMsg(p, 'state length ' + data.length);
  if (IC.deltaBaseline === 'acked') p.rep.ack(st.ack);
  if (st.epoch !== p.epoch) {
    M.staleEpoch++;
    if (!p.staleSince) p.staleSince = now; else if (now - p.staleSince > 10000) kick(p, P.KICK.STALE, 'never acknowledged a correction');
    return;
  }
  p.staleSince = 0;
  const mode = st.flags & P.FLAG.MODE_MASK, foot = mode !== P.MODE.DRIVING, wasFoot = p.foot;
  if (!inBounds(st.qx, st.qy, st.qz, S, VC) || (foot && !inBounds(st.pqx, st.pqy, st.pqz, S, VC))) return violation(p, 'bounds', 0, now);
  const vx = st.qx / S, vy = st.qy / S, vz = st.qz / S;
  if (wasFoot && foot) {
    const mb = p.vmove, d = Math.hypot(vx - mb.x, vy - mb.y, vz - mb.z);
    if (d > VC.parkedDriftMetres) return violation(p, 'ghost-drive', 0, now);
    mb.t = now;
  } else {
    const v = p.vmove.check(now, vx, vy, vz);
    if (v) return violation(p, v, 0, now);
  }
  if (foot) {
    const px = st.pqx / S, py = st.pqy / S, pz = st.pqz / S;
    if (!wasFoot) {
      if (Math.hypot(px - vx, pz - vz) > VC.boardDistanceMetres) return violation(p, 'exit-distance', 1, now);
      p.pmove.reset(now, px, py, pz);
    } else {
      const v = p.pmove.check(now, px, py, pz);
      if (v) return violation(p, v, 1, now);
    }
  } else if (wasFoot && Math.hypot(p.pmove.x - vx, p.pmove.z - vz) > VC.boardDistanceMetres) return violation(p, 'board-distance', 1, now);
  const flags = st.flags & ~P.FLAG.AWAY;
  p.foot = foot;
  writeQ(p.slot, st.qx, st.qy, st.qz, st.yaw, st.pitch, st.roll, st.speed, st.steer, st.wheels, st.lights, flags);
  const pe = p.slot + P.PERSON_OFFSET;
  if (foot) { if (!alive[pe]) Q[pe * P.STRIDE + 6] = 1; writeQ(pe, st.pqx, st.pqy, st.pqz, st.pyaw, 0, 0, st.pspeed, 0, 0, 0, flags); alive[pe] = 1; }
  else alive[pe] = 0;
}
function badMsg(p, why) {
  M.badMsgs++; rlog.log('bad-msg', `slot ${p.slot} ${p.name}: ${why}`);
  if (p.score.add(performance.now(), 2)) kick(p, P.KICK.BAD_MSG, why);
}

function onMessage(conn, data, isBinary) {
  const now = performance.now();
  M.msgsIn++; M.bytesIn += data.length;
  const p = conn.p;
  if (!isBinary || data.length < 2) { if (p) badMsg(p, 'not binary'); else kickConn(conn.ws, P.KICK.BAD_MSG, 'not binary'); return; }
  const type = data[0];
  if (!p) {
    if (type !== P.MSG.HELLO) return kickConn(conn.ws, P.KICK.BAD_MSG, 'expected HELLO');
    clearTimeout(conn.helloTimer);
    const h = P.decodeHello(new P.Reader(data));
    if (!h) return kickConn(conn.ws, P.KICK.BAD_MSG, 'bad HELLO');
    return onHello(conn, h, now);
  }
  if (p.kicked || p.leaving) return; // closing: ignore what was already in flight
  if (!p.rate.take(now)) {
    M.rateDrops++;
    if (now - p.floodT0 > 5000) { p.floodT0 = now; p.floodDrops = 0; }
    if (++p.floodDrops >= VC.floodDropsToKick) kick(p, P.KICK.FLOOD, 'message flood');
    else rlog.log('rate-limit', `slot ${p.slot} ${p.name} over ${VC.msgRatePerSec} msg/s`);
    return;
  }
  p.lastMsgAt = now;
  switch (type) {
    case P.MSG.STATE: return onState(p, data, now);
    case P.MSG.PING: if (data.length === 10) send(p, P.encodePong(small, data.readDoubleLE(2), tick).copy()); return;
    case P.MSG.LEAVE: p.leaving = true; M.leaves++; p.ws.close(1000, 'bye'); return;
    default: return badMsg(p, 'type ' + type);
  }
}
function onClose(conn) {
  const p = conn.p;
  if (!p || p.conn !== conn) return;
  p.conn = null; p.ws = null; p.m.windowOk = false;
  if (p.leaving || p.kicked) return removePlayer(p);
  M.disconnects++;
  p.state = 'grace'; p.graceUntil = performance.now() + SC.reconnectGraceMs; setAway(p, true);
}
function housekeeping(now) {
  for (let i = live.length - 1; i >= 0; i--) {
    const p = live[i];
    if (p.state === 'grace' && now > p.graceUntil) { M.graceExpired++; removePlayer(p); }
    else if (p.ws && now - p.lastMsgAt > SC.idleTimeoutMs) { rlog.log('idle', `slot ${p.slot} ${p.name} silent ${(now - p.lastMsgAt) | 0} ms`); p.ws.terminate(); }
  }
}

// ---- tick ------------------------------------------------------------------------------------
const tickMs = 1000 / SC.tickHz;
const snapEvery = Math.max(1, Math.round(SC.tickHz / SC.snapshotHz));
const overviewEvery = Math.max(1, Math.round(SC.tickHz / SC.overviewHz));
function runTick(now, late) {
  const c0 = process.cpuUsage(), t0 = performance.now();
  tick++; ctx.tick = tick; ctx.now = now;
  let n = 0;
  for (let i = 0; i < live.length; i++) {
    const s = live[i].slot;
    if (alive[s]) aliveIds[n++] = s;
    if (alive[s + P.PERSON_OFFSET]) aliveIds[n++] = s + P.PERSON_OFFSET;
  }
  grid.rebuild(Q, aliveIds, n);
  for (let i = 0; i < live.length; i++) {
    const p = live[i];
    if (!p.ws || (tick + p.slot) % snapEvery !== 0) continue;
    if (p.ws.bufferedAmount > SC.backpressureBytes) { M.skippedBackpressure++; rlog.log('backpressure', `slot ${p.slot} ${p.name} ${p.ws.bufferedAmount} B queued`); continue; }
    const vo = viewEntity(p) * P.STRIDE;
    p.v.vqx = Q[vo]; p.v.vqz = Q[vo + 2];
    const r = buildSnapshot(ctx, p.v, writer);
    if (!r) { M.skippedEmpty++; continue; }
    send(p, writer.copy());
    M.snapsSent++; M.records += r.records; M.removed += r.removed; M.infos += r.infos; M.visible += r.visible;
    if (r.capped) { M.capped++; p.m.capped++; }
    if (r.full) M.full++;
    p.m.snaps++; p.m.visSum += r.visible; p.m.recSum += r.records;
  }
  M.candLists += grid.stats.candLists; M.candTotal += grid.stats.candTotal;
  if (tick % overviewEvery === 0) sendOverview();
  const c = process.cpuUsage(c0);
  if (M.ticks.length < SC.metricsWindowMaxTicks) { M.ticks.push(performance.now() - t0); M.tickCpu.push((c.user + c.system) / 1000); M.tickLate.push(late); }
}
function sendOverview() {
  let subs = 0;
  for (const p of live) if (p.wantOverview && p.ws) subs++;
  if (!subs) return;
  const w = writer.reset();
  w.ensure(8 + live.length * 7);
  w.u8(P.MSG.OVERVIEW); w.u8(P.MSG_VER); w.u32(tick); w.u16(live.length);
  for (const p of live) {
    const o = viewEntity(p) * P.STRIDE;
    w.u16(p.slot); w.i16(Math.round(Q[o] / S / P.OVERVIEW_UNIT)); w.i16(Math.round(Q[o + 2] / S / P.OVERVIEW_UNIT)); w.u8(Q[o + 10]);
  }
  const buf = w.copy(); // one buffer shared by every subscriber
  for (const p of live) if (p.wantOverview && p.ws) { send(p, buf); M.overviewBytes += buf.length; M.overviewFrames++; }
}
let nextAt = performance.now() + tickMs, ticksMissed = 0;
function loop() {
  const now = performance.now();
  runTick(now, now - nextAt);
  nextAt += tickMs;
  const after = performance.now();
  if (after > nextAt + 5 * tickMs) { ticksMissed += Math.floor((after - nextAt) / tickMs); nextAt = after + tickMs; }
  setTimeout(loop, Math.max(0, nextAt - after));
}

// ---- metrics report --------------------------------------------------------------------------
function pct(arr, q) {
  if (!arr.length) return 0;
  const a = Float64Array.from(arr).sort();
  return a[Math.min(a.length - 1, Math.floor(q * (a.length - 1) + 0.5))];
}
const r2 = (x) => Math.round(x * 100) / 100;
function report() {
  const now = performance.now(), sec = (now - M.t0) / 1000;
  const per = M.perSec, last = per[per.length - 1] || {};
  const clients = live.filter((p) => p.m.windowOk && p.ws);
  const bps = clients.map((p) => p.m.bytes / sec);
  const worst = clients.slice().sort((a, b) => b.m.bytes - a.m.bytes).slice(0, 5).map((p) => ({
    slot: p.slot, name: p.name, appBytesPerSec: Math.round(p.m.bytes / sec), wireBytesPerSecEst: Math.round(p.m.wire / sec),
    snapshotsPerSec: r2(p.m.snaps / sec), avgVisible: r2(p.m.visSum / Math.max(1, p.m.snaps)), avgRecords: r2(p.m.recSum / Math.max(1, p.m.snaps)), cappedSnapshots: p.m.capped,
  }));
  const groups = {};
  for (const p of clients) (groups[p.group] = groups[p.group] || []).push(p);
  const byGroup = {};
  for (const [g, ps] of Object.entries(groups)) {
    const b = ps.map((p) => p.m.bytes / sec);
    byGroup[g] = { n: ps.length, medianBps: Math.round(pct(b, 0.5)), p90Bps: Math.round(pct(b, 0.9)), maxBps: Math.round(Math.max(...b)), avgVisible: r2(ps.reduce((s, p) => s + p.m.visSum / Math.max(1, p.m.snaps), 0) / ps.length) };
  }
  const dist = (a) => ({ p50: r2(pct(a, 0.5)), p90: r2(pct(a, 0.9)), p95: r2(pct(a, 0.95)), p99: r2(pct(a, 0.99)), max: r2(a.length ? Math.max(...a) : 0), mean: r2(a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)) });
  const out = M.payloadOut + M.wsHdrOut;
  return {
    windowSec: r2(sec), config: { maxPlayers: MAXP, tickHz: SC.tickHz, snapshotHz: SC.snapshotHz, deltaBaseline: IC.deltaBaseline, tiers: IC.tiers, budget: IC.snapshotByteBudget, cellSize: IC.cellSize },
    players: { live: live.length, connected: live.filter((p) => p.ws).length, grace: live.filter((p) => p.state === 'grace').length, measuredClients: clients.length },
    tick: { count: M.ticks.length, targetMs: tickMs, wallMs: dist(M.ticks), cpuMs: dist(M.tickCpu), lateMs: dist(M.tickLate), missedTotal: ticksMissed },
    process: {
      cpuPctOfOneCore: dist(per.map((x) => x.cpuPct)), eventLoopUtilization: dist(per.map((x) => x.elu)),
      loopDelayMs: { p50: r2(elDelay.percentile(50) / 1e6), p99: r2(elDelay.percentile(99) / 1e6), max: r2(elDelay.max / 1e6) },
      rssMB: r2((last.rss || 0) / 1048576), heapUsedMB: r2((last.heap || 0) / 1048576), externalMB: r2((last.ext || 0) / 1048576), arrayBuffersMB: r2((last.ab || 0) / 1048576),
      rssMaxMB: r2(Math.max(0, ...per.map((x) => x.rss)) / 1048576),
    },
    egress: {
      appBytesPerSec: Math.round(out / sec), payloadBytesPerSec: Math.round(M.payloadOut / sec), framesPerSec: r2(M.framesOut / sec),
      wireBytesPerSecEst: Math.round((out + M.tcpipOut) / sec), wireTlsBytesPerSecEst: Math.round((out + M.tcpipOut + M.tlsOut) / sec),
      overviewBytesPerSec: Math.round(M.overviewBytes / sec), overviewFramesPerSec: r2(M.overviewFrames / sec),
    },
    ingress: { bytesPerSec: Math.round(M.bytesIn / sec), msgsPerSec: Math.round(M.msgsIn / sec), statesPerSec: Math.round(M.statesIn / sec) },
    perClient: {
      appBytesPerSec: { p50: Math.round(pct(bps, 0.5)), p90: Math.round(pct(bps, 0.9)), p95: Math.round(pct(bps, 0.95)), p99: Math.round(pct(bps, 0.99)), max: Math.round(bps.length ? Math.max(...bps) : 0), mean: Math.round(bps.reduce((s, x) => s + x, 0) / Math.max(1, bps.length)) },
      worst, byGroup,
    },
    snapshots: {
      sentPerSec: r2(M.snapsSent / sec), skippedEmptyPerSec: r2(M.skippedEmpty / sec), skippedBackpressure: M.skippedBackpressure, capped: M.capped, fullNoBaseline: M.full,
      avgRecords: r2(M.records / Math.max(1, M.snapsSent)), avgVisible: r2(M.visible / Math.max(1, M.snapsSent)), avgBytes: r2(M.payloadOut / Math.max(1, M.framesOut)),
      gridCells: grid.stats.cells, avgCandidatesPerList: r2(M.candTotal / Math.max(1, M.candLists)),
    },
    anomalies: { violations: M.violations, corrections: M.corrections, kicks: M.kicks, rateDrops: M.rateDrops, staleEpoch: M.staleEpoch, badMsgs: M.badMsgs, logLinesTotal: rlog.total, logLinesSuppressed: rlog.suppressed },
    lifecycle: { joins: M.joins, reconnects: M.reconnects, leaves: M.leaves, disconnects: M.disconnects, graceExpired: M.graceExpired, rejectedFull: M.rejectedFull },
  };
}

// ---- http + ws -------------------------------------------------------------------------------
const STATIC = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/lib/protocol.js': ['../lib/protocol.js', 'text/javascript'], '/lib/geo.js': ['../lib/geo.js', 'text/javascript'] };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') { res.writeHead(200); return res.end('ok'); }
  if (url.pathname === '/metrics') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(report(), null, 1)); }
  if (url.pathname === '/metrics/reset') { resetMetrics(performance.now()); res.writeHead(200); return res.end('reset'); }
  const s = STATIC[url.pathname];
  if (s && fs.existsSync(path.join(PUBLIC_DIR, s[0]))) { res.writeHead(200, { 'content-type': s[1], 'cache-control': 'no-store' }); return fs.createReadStream(path.join(PUBLIC_DIR, s[0])).pipe(res); }
  res.writeHead(404); res.end('not found');
});
const wss = new WebSocketServer({ noServer: true, maxPayload: SC.maxPayloadBytes, perMessageDeflate: false, clientTracking: false });
let openConns = 0;
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws' || openConns >= MAXP + 64) { socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n'); socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => {
    openConns++;
    const conn = { ws, p: null, helloTimer: setTimeout(() => { if (!conn.p) ws.terminate(); }, SC.handshakeTimeoutMs) };
    ws.on('message', (d, bin) => onMessage(conn, d, bin));
    ws.on('close', () => { openConns--; clearTimeout(conn.helloTimer); onClose(conn); });
    ws.on('error', (e) => rlog.log('ws-error', e.message));
  });
});
server.listen(SC.port, SC.host, () => {
  console.log(`[server] TOUR'N AUS net spike on http://${SC.host}:${SC.port}  maxPlayers=${MAXP} tick=${SC.tickHz}Hz snapshots=${SC.snapshotHz}Hz delta=${IC.deltaBaseline} tiers=${JSON.stringify(IC.tiers)} budget=${IC.snapshotByteBudget}B pid=${process.pid}`);
  setTimeout(loop, tickMs);
});
function shutdown() {
  for (const p of live) if (p.ws) kickConn(p.ws, P.KICK.SHUTDOWN, 'server shutting down');
  setTimeout(() => process.exit(0), 200);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
