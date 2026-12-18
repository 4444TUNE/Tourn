/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: a bot worker process. Runs many WebSocket bots in one Node process.
 *
 *   forked by tools/loadtest.js (IPC: start / reset / stats / stop), or standalone:
 *   node lib/bots.js --url=ws://127.0.0.1:8787/ws --bots=200 --scenario=australia
 *
 * Each bot: HELLO with a dev spawn, then STATE at sendHz on a phase-spread schedule, acks the newest
 * snapshot it received at least ackDelayMs ago (models a real round trip for the acked-baseline
 * cost), drops and resumes its session now and then (reconnect churn), and - for a subset - fully
 * decodes every snapshot against its baselines and checks the result is sane.
 */
'use strict';
const { performance } = require('perf_hooks');
const WebSocket = require('ws');
const P = require('./protocol');
const { RoadNet, makeScenario, makeBrains, rng } = require('./botsim');

const opts = { url: 'ws://127.0.0.1:8787/ws', sendHz: 20, ackDelayMs: 100, churnPerMin: 0.01, rampPerSec: 100 };
const W = new P.Writer(64);
const net = new RoadNet();
const bots = [];
let C = newCounters();
function newCounters() {
  return {
    t0: performance.now(), cpu0: process.cpuUsage(), sent: 0, sentBytes: 0, recv: 0, recvBytes: 0, snaps: 0, overviewBytes: 0, decoded: 0, decodeErrors: 0,
    farAnomalies: 0, reconnectAttempts: 0, reconnectOk: 0, reconnectFail: 0, correctionsHonest: 0, correctionsCheat: 0, kicks: {}, kickedHonest: 0, wsErrors: 0, lagMaxMs: 0,
  };
}

class Bot {
  constructor(spec, brain, index) {
    this.spec = spec; this.brain = brain; this.index = index; this.phase = index % 10; this.r = rng(spec.seed ^ 0x9e3779b9);
    this.ws = null; this.ready = false; this.slot = -1; this.epoch = 0; this.token = ''; this.seq = 0; this.ack = 0; this.ackQ = [];
    this.kicked = false; this.stopped = false; this.reconnectAt = 0; this.lastStep = 0; this.lastSent = null; this.expectRestore = false;
    this.states = spec.fullDecode ? new Map() : null;
    this.obs = { bytes: 0, snaps: 0, visSum: 0, visMax: 0, decoded: 0 };
    this.honest = spec.role !== 'cheat'; this.nextJump = 8;
  }
  connect() {
    const ws = new WebSocket(opts.url, { perMessageDeflate: false });
    this.ws = ws; this.ready = false;
    ws.on('open', () => {
      const st = this.brain.st;
      ws.send(P.encodeHello(W, { flags: this.spec.overview ? 1 : 0, model: this.spec.model, colour: this.spec.colour, name: this.spec.name, token: this.token, spawnX: st.vx, spawnY: st.vy, spawnZ: st.vz }).copy());
    });
    ws.on('message', (d) => this.onMessage(d));
    ws.on('close', () => {
      if (this.ws !== ws) return;
      this.ready = false; this.ws = null;
      if (!this.stopped && !this.kicked && !this.reconnectAt) this.reconnectAt = performance.now() + 1000 + this.r() * 2000;
    });
    ws.on('error', () => { C.wsErrors++; });
  }
  onMessage(d) {
    C.recv++; C.recvBytes += d.length;
    const now = performance.now();
    switch (d[0]) {
      case P.MSG.WELCOME: {
        const m = P.decodeWelcome(new P.Reader(d));
        if (this.expectRestore) {
          const ls = this.lastSent;
          const ok = m.restored && ls && Math.hypot(m.qx - ls.qx, m.qz - ls.qz) / P.POS_SCALE < 5 && m.slot === this.slot;
          if (ok) C.reconnectOk++; else C.reconnectFail++;
          this.expectRestore = false;
        }
        this.slot = m.slot; this.epoch = m.epoch; this.token = m.token; this.ready = true; this.ack = 0; this.ackQ.length = 0;
        if (this.states) this.states.clear();
        return;
      }
      case P.MSG.SNAPSHOT: {
        C.snaps++; this.obs.bytes += d.length; this.obs.snaps++;
        const seq = d.readUInt32LE(3);
        if (this.states) this.decode(d, seq);
        this.ackQ.push(now, seq);
        return;
      }
      case P.MSG.OVERVIEW: C.overviewBytes += d.length; return;
      case P.MSG.CORRECTION: {
        const c = P.decodeCorrection(new P.Reader(d));
        this.epoch = c.epoch;
        if (this.honest) C.correctionsHonest++; else C.correctionsCheat++;
        return;
      }
      case P.MSG.KICK: {
        const k = P.decodeKick(new P.Reader(d));
        C.kicks[k.code] = (C.kicks[k.code] || 0) + 1;
        if (k.code !== P.KICK.TAKEOVER && k.code !== P.KICK.SHUTDOWN) { this.kicked = true; if (this.honest) C.kickedHonest++; }
        return;
      }
      default: return;
    }
  }
  decode(d, seq) {
    const s = P.decodeSnapshot(d, (q) => this.states.get(q) || null);
    if (s.error) { C.decodeErrors++; this.ack = 0; this.ackQ.length = 0; this.states.clear(); return; }
    C.decoded++; this.obs.decoded++;
    this.states.set(seq, s);
    if (this.states.size > 40) for (const k of this.states.keys()) { if (k < seq - 40) this.states.delete(k); else break; }
    this.obs.visSum += s.n; if (s.n > this.obs.visMax) this.obs.visMax = s.n;
    const st = this.brain.st, foot = st.mode !== P.MODE.DRIVING;
    const ox = P.qPos(foot ? st.px : st.vx), oz = P.qPos(foot ? st.pz : st.vz), lim = (2100 + 300) * P.POS_SCALE;
    for (let i = 0; i < s.n; i++) {
      const o = i * P.STRIDE, dx = s.vals[o] - ox, dz = s.vals[o + 2] - oz;
      if (dx * dx + dz * dz > lim * lim) { C.farAnomalies++; break; }
    }
  }
  /** Advance the brain and send one STATE. */
  tick(now) {
    if (this.stopped || this.kicked) return;
    if (!this.ws) {
      if (this.reconnectAt && now >= this.reconnectAt) { this.reconnectAt = 0; C.reconnectAttempts++; this.expectRestore = !!this.token; this.connect(); }
      return;
    }
    if (!this.ready) return;
    const dt = this.lastStep ? Math.min(0.25, (now - this.lastStep) / 1000) : 0.05;
    this.lastStep = now;
    const b = this.brain;
    b.step(dt, now / 1000);
    if (this.spec.cheat === 'teleport' && now / 1000 > this.nextJump) { b.jump(3000); this.nextJump = now / 1000 + 8; }
    while (this.ackQ.length && now - this.ackQ[0] >= opts.ackDelayMs) { this.ack = this.ackQ[1]; this.ackQ.splice(0, 2); }
    const st = b.st, foot = st.mode !== P.MODE.DRIVING;
    const s = {
      seq: ++this.seq, ack: this.ack, epoch: this.epoch, flags: st.mode | st.flags, lights: st.lights,
      qx: P.qPos(st.vx), qy: P.qPos(st.vy), qz: P.qPos(st.vz), yaw: P.qYaw(st.vyaw), pitch: P.qPitch(st.vpitch), roll: P.qRoll(st.vroll),
      speed: P.qSpeed(st.vspeed), steer: P.qSteer(st.steer), wheels: P.packWheels(st.w[0], st.w[1], st.w[2], st.w[3]),
      pqx: foot ? P.qPos(st.px) : 0, pqy: foot ? P.qPos(st.py) : 0, pqz: foot ? P.qPos(st.pz) : 0, pyaw: foot ? P.qYaw(st.pyaw) : 0, pspeed: foot ? P.qSpeed(st.pspeed) : 0,
    };
    this.lastSent = s;
    const n = this.spec.cheat === 'flood' ? 8 : 1;
    for (let i = 0; i < n; i++) {
      if (!this.ws || this.ws.readyState !== 1) break;
      P.encodeState(W, s); this.ws.send(W.copy()); C.sent++; C.sentBytes += W.o;
    }
    // reconnect churn: drop the socket without a goodbye, come back with the token
    if (this.honest && this.r() < (opts.churnPerMin / 60) * dt) { const ws = this.ws; this.ws = null; this.ready = false; ws.terminate(); this.reconnectAt = now + 1000 + this.r() * 2000; }
  }
  stop() { this.stopped = true; if (this.ws && this.ws.readyState === 1) { this.ws.send(P.encodeLeave(W).copy()); this.ws.close(); } }
}

let phase = 0, lastLoop = performance.now();
function loop() {
  const now = performance.now();
  C.lagMaxMs = Math.max(C.lagMaxMs, now - lastLoop - 5); lastLoop = now;
  const period = 1000 / opts.sendHz, buckets = 10;
  phase = (phase + 1) % buckets;
  for (let i = phase; i < bots.length; i += buckets) bots[i].tick(now);
  setTimeout(loop, period / buckets);
}

function start(groups) {
  let index = 0;
  const pending = [];
  for (const g of groups) makeBrains(g, net).forEach((brain, i) => pending.push(new Bot(g.members[i], brain, index++)));
  const perTick = Math.max(1, Math.round(opts.rampPerSec / 10));
  const ramp = setInterval(() => {
    for (let i = 0; i < perTick && pending.length; i++) { const b = pending.shift(); bots.push(b); b.connect(); }
    if (!pending.length) clearInterval(ramp);
  }, 100);
  setTimeout(loop, 10);
}

function stats() {
  const now = performance.now(), sec = (now - C.t0) / 1000, cpu = process.cpuUsage(C.cpu0);
  const observers = bots.filter((b) => b.spec.observer).map((b) => ({
    name: b.spec.name, recvBytesPerSec: Math.round(b.obs.bytes / sec), snapshotsPerSec: Math.round((b.obs.snaps / sec) * 100) / 100,
    avgVisible: Math.round((b.obs.visSum / Math.max(1, b.obs.decoded)) * 10) / 10, maxVisible: b.obs.visMax,
  }));
  return {
    pid: process.pid, bots: bots.length, ready: bots.filter((b) => b.ready).length, kicked: bots.filter((b) => b.kicked).length, windowSec: sec,
    cpuPct: Math.round(((cpu.user + cpu.system) / 1000 / (sec * 1000)) * 1000) / 10, rssMB: Math.round(process.memoryUsage().rss / 1048576),
    counters: C, observers,
  };
}
function resetStats() { C = newCounters(); for (const b of bots) b.obs = { bytes: 0, snaps: 0, visSum: 0, visMax: 0, decoded: 0 }; }

if (process.send) {
  process.on('message', (m) => {
    if (m.cmd === 'start') { Object.assign(opts, m.opts || {}); start(m.groups); process.send({ ev: 'started', n: m.groups.reduce((s, g) => s + g.members.length, 0) }); }
    else if (m.cmd === 'reset') { resetStats(); process.send({ ev: 'reset' }); }
    else if (m.cmd === 'stats') process.send({ ev: 'stats', stats: stats() });
    else if (m.cmd === 'stop') { for (const b of bots) b.stop(); setTimeout(() => process.exit(0), 500); }
  });
} else {
  const a = Object.fromEntries(process.argv.slice(2).map((x) => /^--([\w]+)=(.*)$/.exec(x)).filter(Boolean).map((m) => [m[1], m[2]]));
  if (a.url) opts.url = a.url;
  const groups = makeScenario(a.scenario || 'australia', Number(a.bots || 200), Number(a.seed || 1));
  start(groups);
  setInterval(() => { const s = stats(); console.log(`[bots] ready ${s.ready}/${s.bots} snaps ${s.counters.snaps} recv ${(s.counters.recvBytes / s.windowSec / 1024).toFixed(1)} KiB/s decodeErrors ${s.counters.decodeErrors} cpu ${s.cpuPct}%`); }, 5000);
  process.on('SIGINT', () => { for (const b of bots) b.stop(); setTimeout(() => process.exit(0), 300); });
}
