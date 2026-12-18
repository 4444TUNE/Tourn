/* PROTOTYPE - NOT FOR PRODUCTION
 * TOUR'N AUS net spike: what the bots do. No physics - plausible motion on the real-place road network:
 *   RoadDriver  - drives the network at the surface's speed, sometimes stops for a stretch on foot
 *   Follower    - a convoy member 60 m behind the one ahead, on the leader's recorded path
 *   Camper      - parked at a camp; sits, walks, fishes at the water, sits in the car, or takes a short drive
 * Every brain fills the same state object `st`, which bots.js quantizes into a STATE message.
 */
'use strict';
const Geo = require('./geo');
const P = require('./protocol');

/** Deterministic PRNG (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const TAU = Math.PI * 2;
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** The road graph built from geo.js. */
class RoadNet {
  constructor() {
    this.nodes = {}; this.edges = []; this.nodeList = [];
    for (const name of Object.keys(Geo.PLACES)) { const p = Geo.placeXZ(name); this.nodes[name] = { name, x: p.x, z: p.z, edges: [] }; }
    Geo.ROADS.forEach(([a, b, surf], i) => {
      const A = this.nodes[a], B = this.nodes[b], len = Math.hypot(B.x - A.x, B.z - A.z);
      const e = { i, A, B, len, sp: Geo.SURFACE[surf], surf, ux: (B.x - A.x) / len, uz: (B.z - A.z) / len, phase: (i * 2.399) % TAU };
      this.edges.push(e); A.edges.push(e); B.edges.push(e);
    });
    this.nodeList = Object.values(this.nodes).filter((n) => n.edges.length);
  }
  /** Position at distance s along edge e travelling from A (fromA) or from B. Writes out.x/z. */
  pos(e, fromA, s, out) {
    const sA = fromA ? s : e.len - s, t = Math.min(1, Math.max(0, sA / e.len));
    const lat = e.sp.amp * Math.sin(Math.PI * t) * Math.sin((TAU * sA) / e.sp.wave + e.phase);
    out.x = e.A.x + e.ux * sA - e.uz * lat; out.z = e.A.z + e.uz * sA + e.ux * lat;
    return out;
  }
}

/** Fill the vehicle part of st from a ground position, heading and speed. */
function placeVehicle(st, x, z, yaw, speed, rough, t, r) {
  const h = (a, b) => Geo.height(a, b);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  st.vx = x; st.vz = z; st.vy = h(x, z) + 0.5; st.vyaw = yaw;
  st.vpitch = Math.atan2(h(x + fx * 2, z + fz * 2) - h(x - fx * 2, z - fz * 2), 4);
  st.vroll = Math.atan2(h(x + fz, z - fx) - h(x - fz, z + fx), 2);
  st.vspeed = speed;
  if (speed > 0.3) {
    for (let i = 0; i < 4; i++) st.w[i] = Math.min(1, Math.max(0, 0.45 + rough * (Math.sin(t * (7 + i * 1.7) + i) + (r() - 0.5))));
    st.vpitch += rough * 0.05 * Math.sin(t * 3.1); st.vroll += rough * 0.05 * Math.sin(t * 2.3 + 1);
  } else for (let i = 0; i < 4; i++) st.w[i] = 0.45;
}
function newState() {
  return { vx: 0, vy: 0, vz: 0, vyaw: 0, vpitch: 0, vroll: 0, vspeed: 0, steer: 0, w: [0.45, 0.45, 0.45, 0.45], lights: 0, mode: P.MODE.DRIVING, flags: 0, px: 0, py: 0, pz: 0, pyaw: 0, pspeed: 0 };
}

/** On-foot time near a parked car: wander, sit, and walk back when told to end. */
class FootTime {
  constructor(st, r, area) { this.st = st; this.r = r; this.area = area || 30; this.phase = 'sit'; this.until = 0; this.tx = 0; this.tz = 0; this.ending = false; this.done = false; }
  begin(t) {
    const st = this.st, side = st.vyaw + Math.PI / 2;
    st.px = st.vx + Math.sin(side) * 2; st.pz = st.vz + Math.cos(side) * 2; st.py = Geo.height(st.px, st.pz); st.pyaw = st.vyaw;
    st.mode = P.MODE.ON_FOOT; st.vspeed = 0; st.lights &= ~(P.LIGHT.BRAKE | P.LIGHT.LOW | P.LIGHT.HIGH); this.phase = 'sit'; this.until = t + 3; this.done = false; this.ending = false;
  }
  end() { this.ending = true; }
  step(dt, t) {
    const st = this.st, r = this.r;
    if (this.ending) { this.tx = st.vx + Math.sin(st.vyaw + Math.PI / 2) * 2; this.tz = st.vz + Math.cos(st.vyaw + Math.PI / 2) * 2; this.phase = 'walk'; }
    if (this.phase === 'walk') {
      const dx = this.tx - st.px, dz = this.tz - st.pz, d = Math.hypot(dx, dz), sp = 1.35;
      if (d < 0.5) {
        if (this.ending) { this.done = true; st.mode = P.MODE.DRIVING; st.pspeed = 0; return; }
        this.phase = 'sit'; this.until = t + 10 + r() * 50; st.pspeed = 0; st.mode = r() < 0.5 ? P.MODE.RESTING : P.MODE.ON_FOOT;
      } else {
        const k = Math.min(1, (sp * dt) / d);
        st.px += dx * k; st.pz += dz * k; st.py = Geo.height(st.px, st.pz); st.pyaw = Math.atan2(dx, dz); st.pspeed = sp; st.mode = P.MODE.ON_FOOT;
      }
    } else if (t > this.until) {
      const a = r() * TAU, rr = this.area * Math.sqrt(r());
      this.tx = st.vx + Math.sin(a) * rr; this.tz = st.vz + Math.cos(a) * rr; this.phase = 'walk';
    }
  }
}

/** Drives the road network. Also the leader of a convoy (keeps a path history for followers). */
class RoadDriver {
  constructor(net, r, opts) {
    opts = opts || {};
    this.net = net; this.r = r; this.st = newState(); this.factor = (opts.factor || 1) * (0.88 + r() * 0.2);
    this.night = r() < 0.25; this.stopChance = opts.stopChance == null ? 0.25 : opts.stopChance;
    this.timeScale = opts.timeScale || 1; // a speed hack runs the client simulation faster than real time
    if (opts.startSurface) {
      const es = net.edges.filter((e) => e.surf === opts.startSurface);
      this.edge = es[(r() * es.length) | 0]; this.fromA = r() < 0.5;
    } else {
      const n = net.nodeList[(r() * net.nodeList.length) | 0];
      this.edge = n.edges[(r() * n.edges.length) | 0]; this.fromA = this.edge.A === n;
    }
    this.s = opts.randomStart === false ? 0 : r() * this.edge.len * 0.9; this.v = this.edge.sp.speed * this.factor * 0.8;
    this.sCum = 0; this.foot = null; this.footUntil = 0; this.tmp = { x: 0, z: 0 };
    this.history = opts.history ? new PathHistory(8192) : null;
    this.prevYaw = null; this.t = 0;
    this._place(0);
    if (this.history) this.history.prefill(this.st, 800);
  }
  _place(dt) {
    const e = this.edge, p = this.net.pos(e, this.fromA, this.s, this.tmp), x = p.x, z = p.z;
    const q = this.net.pos(e, this.fromA, Math.min(e.len, this.s + 2), { x: 0, z: 0 });
    let yaw = Math.atan2(q.x - x, q.z - z);
    if (this.s + 2 > e.len) yaw = this.prevYaw == null ? yaw : this.prevYaw;
    const st = this.st;
    st.steer = this.prevYaw == null || dt <= 0 ? 0 : Math.max(-1, Math.min(1, (angDiff(yaw, this.prevYaw) / dt) * 4));
    this.prevYaw = yaw;
    placeVehicle(st, x, z, yaw, this.v, e.sp.rough, this.t, this.r);
    let L = this.night ? P.LIGHT.LOW : 0;
    if (this.braking) L |= P.LIGHT.BRAKE;
    st.lights = L;
  }
  /** Teleport cheat helper: jump ahead along the road. */
  jump(m) { this.s = Math.min(this.edge.len - 1, this.s + m); this.sCum += m; }
  step(dt, t) {
    this.t = t; dt *= this.timeScale;
    if (this.foot) {
      if (t > this.footUntil) this.foot.end();
      this.foot.step(dt, t);
      if (this.foot.done) { this.foot = null; this.v = 0; }
      return;
    }
    const target = this.edge.sp.speed * this.factor;
    const prevV = this.v;
    this.v = this.v < target ? Math.min(target, this.v + 1.8 * dt) : Math.max(target, this.v - 3 * dt);
    this.braking = this.v < prevV - 0.01;
    this.s += this.v * dt; this.sCum += this.v * dt;
    if (this.s >= this.edge.len) {
      const node = this.fromA ? this.edge.B : this.edge.A;
      const choices = node.edges.length > 1 ? node.edges.filter((e) => e !== this.edge) : node.edges;
      this.edge = choices[(this.r() * choices.length) | 0]; this.fromA = this.edge.A === node; this.s = 0;
      if (this.r() < this.stopChance) { this.v = 0; this._place(dt); this.foot = new FootTime(this.st, this.r, 25); this.foot.begin(t); this.footUntil = t + 20 + this.r() * 70; return; }
    }
    this._place(dt);
    if (this.history) this.history.push(this.sCum, this.st);
  }
}

/** Ring buffer of (distance travelled, pose) samples a convoy follows. */
class PathHistory {
  constructor(cap) { this.cap = cap; this.s = new Float64Array(cap); this.d = new Float64Array(cap * 6); this.head = 0; this.n = 0; }
  push(s, st) {
    if (this.n && s - this.s[(this.head - 1 + this.cap) % this.cap] < 0.5) return;
    const i = this.head, o = i * 6;
    this.s[i] = s; this.d[o] = st.vx; this.d[o + 1] = st.vz; this.d[o + 2] = st.vyaw; this.d[o + 3] = st.vy; this.d[o + 4] = st.vpitch; this.d[o + 5] = st.vroll;
    this.head = (i + 1) % this.cap; this.n = Math.min(this.cap, this.n + 1);
  }
  /** A straight run behind the start so followers can start behind the leader. */
  prefill(st, metres) {
    const bx = -Math.sin(st.vyaw), bz = -Math.cos(st.vyaw), tmp = Object.assign({}, st);
    for (let m = metres; m > 0; m -= 2) { tmp.vx = st.vx + bx * m; tmp.vz = st.vz + bz * m; tmp.vy = Geo.height(tmp.vx, tmp.vz) + 0.5; this.push(-m, tmp); }
    this.push(0, st);
  }
  /** Pose at distance s (clamped to what is recorded). */
  at(s, out) {
    const n = this.n, cap = this.cap, first = (this.head - n + cap) % cap;
    let lo = 0, hi = n - 1;
    const S = (k) => this.s[(first + k) % cap];
    if (s <= S(0)) hi = 0; else if (s >= S(n - 1)) lo = hi = n - 1;
    else { while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (S(mid) <= s) lo = mid; else hi = mid; } }
    const i0 = (first + lo) % cap, i1 = (first + hi) % cap, s0 = this.s[i0], s1 = this.s[i1];
    const f = s1 > s0 ? (s - s0) / (s1 - s0) : 0, a = i0 * 6, b = i1 * 6;
    out.x = this.d[a] + (this.d[b] - this.d[a]) * f; out.z = this.d[a + 1] + (this.d[b + 1] - this.d[a + 1]) * f;
    out.yaw = this.d[a + 2] + angDiff(this.d[b + 2], this.d[a + 2]) * f;
    return out;
  }
}

/** A convoy member following the leader's path at index * spacing behind. */
class Follower {
  constructor(leader, index, r) {
    this.leader = leader; this.index = index; this.r = r; this.st = newState(); this.spacing = 55 + r() * 15;
    this.sF = leader.sCum - index * this.spacing; this.v = 0; this.foot = null; this.tmp = { x: 0, z: 0, yaw: 0 }; this.t = 0; this.prevYaw = null;
    this.night = leader.night; this._place(0);
  }
  _place(dt) {
    const p = this.leader.history.at(this.sF, this.tmp), st = this.st;
    st.steer = this.prevYaw == null || dt <= 0 ? 0 : Math.max(-1, Math.min(1, (angDiff(p.yaw, this.prevYaw) / dt) * 4));
    this.prevYaw = p.yaw;
    placeVehicle(st, p.x, p.z, p.yaw, this.v, this.leader.edge.sp.rough, this.t, this.r);
    st.lights = (this.night ? P.LIGHT.LOW : 0) | (this.braking ? P.LIGHT.BRAKE : 0);
  }
  step(dt, t) {
    this.t = t;
    const L = this.leader;
    if (this.foot) {
      if (!L.foot) this.foot.end();
      this.foot.step(dt, t);
      if (this.foot.done) { this.foot = null; this.v = 0; }
      return;
    }
    const target = L.sCum - this.index * this.spacing, gap = target - this.sF;
    if (L.foot && gap < 3) { this.v = 0; this._place(dt); this.foot = new FootTime(this.st, this.r, 20); this.foot.begin(t); return; }
    const want = gap <= 0 ? 0 : Math.min(L.v * 1.15 + 3, gap / Math.max(dt, 0.02));
    const prev = this.v;
    this.v = this.v < want ? Math.min(want, this.v + 2.2 * dt) : Math.max(want, this.v - 4 * dt);
    this.braking = this.v < prev - 0.01;
    this.sF += this.v * dt;
    this._place(dt);
  }
}

/** A camper at a camp: car parked at a spot, the person doing camp things. */
class Camper {
  constructor(camp, r, radius) {
    this.r = r; this.st = newState(); this.t = 0;
    const c = Geo.placeXZ(camp.place);
    this.cx = c.x; this.cz = c.z; this.R = radius || camp.radius;
    const a = r() * TAU, rr = this.R * Math.sqrt(r());
    this.spotX = this.cx + Math.sin(a) * rr; this.spotZ = this.cz + Math.cos(a) * rr; this.spotYaw = r() * TAU;
    const b = (camp.water * Math.PI) / 180;
    this.waterX = this.cx + Math.sin(b) * (this.R + 25); this.waterZ = this.cz - Math.cos(b) * (this.R + 25); this.waterLat = { x: Math.cos(b), z: Math.sin(b) };
    this.night = r() < 0.25;
    placeVehicle(this.st, this.spotX, this.spotZ, this.spotYaw, 0, 0, 0, r);
    this.foot = new FootTime(this.st, r, 30); this.foot.begin(0);
    this.plan = 'foot'; this.until = 5 + r() * 60; this.drive = null; this.prevYaw = this.spotYaw;
  }
  step(dt, t) {
    this.t = t;
    const st = this.st, r = this.r;
    if (this.plan === 'foot') {
      this.foot.step(dt, t);
      if (this.fishing) { st.mode = P.MODE.FISHING; st.pspeed = 0; }
      if (t > this.until && !this.foot.ending) { this.foot.end(); this.fishing = false; }
      if (this.foot.done) this._next(t);
      return;
    }
    if (this.plan === 'fishwalk') {
      const dx = this.fx - st.px, dz = this.fz - st.pz, d = Math.hypot(dx, dz);
      if (d < 0.6) { this.plan = 'foot'; this.fishing = true; this.foot.phase = 'sit'; this.foot.until = 1e9; st.mode = P.MODE.FISHING; st.pspeed = 0; return; }
      const k = Math.min(1, (1.3 * dt) / d);
      st.px += dx * k; st.pz += dz * k; st.py = Geo.height(st.px, st.pz); st.pyaw = Math.atan2(dx, dz); st.pspeed = 1.3; st.mode = P.MODE.ON_FOOT;
      return;
    }
    if (this.plan === 'car') { st.vspeed = 0; st.lights = this.night ? P.LIGHT.CAMP : 0; if (t > this.until) this._exit(t); return; }
    if (this.plan === 'drive') {
      const d = this.drive, dx = d.tx - st.vx, dz = d.tz - st.vz, dist = Math.hypot(dx, dz);
      if (d.pause > 0) { d.pause -= dt; st.vspeed = 0; placeVehicle(st, st.vx, st.vz, st.vyaw, 0, 0, t, r); if (d.pause <= 0) { d.tx = this.spotX; d.tz = this.spotZ; d.back = true; } return; }
      if (dist < 3) {
        if (d.back) { placeVehicle(st, this.spotX, this.spotZ, st.vyaw, 0, 0, t, r); this._exit(t); return; }
        d.pause = 30 + r() * 30; return;
      }
      const target = Math.min(d.speed, dist / 2 + 1);
      d.v = d.v < target ? Math.min(target, d.v + 2 * dt) : Math.max(target, d.v - 4 * dt);
      const turn = dist < 15 ? Math.PI : 0.6 * dt; // near the target steer straight at it so it cannot orbit
      const want = Math.atan2(dx, dz), yaw = st.vyaw + Math.max(-turn, Math.min(turn, angDiff(want, st.vyaw)));
      const step = Math.min(dist, d.v * dt);
      st.steer = Math.max(-1, Math.min(1, (angDiff(yaw, st.vyaw) / Math.max(dt, 0.02)) * 4));
      placeVehicle(st, st.vx + Math.sin(yaw) * step, st.vz + Math.cos(yaw) * step, yaw, d.v, 0.3, t, r);
      st.lights = this.night ? P.LIGHT.LOW | P.LIGHT.BAR : 0;
    }
  }
  _exit(t) { this.plan = 'foot'; this.foot.begin(t); this.until = t + 30 + this.r() * 150; }
  _next(t) {
    const r = this.r, u = r(), st = this.st;
    st.mode = P.MODE.DRIVING; st.lights = 0;
    if (u < 0.55) { this.foot.begin(t); this.plan = 'foot'; this.until = t + 30 + r() * 150; }
    else if (u < 0.7) { // go fishing at the water's edge
      this.foot.begin(t); this.plan = 'fishwalk'; const lat = (r() - 0.5) * this.R;
      this.fx = this.waterX + this.waterLat.x * lat; this.fz = this.waterZ + this.waterLat.z * lat; this.until = t + 60 + r() * 240;
    } else if (u < 0.9) { this.plan = 'car'; this.until = t + 20 + r() * 90; }
    else { // a short drive out of camp and back
      const a = r() * TAU, dist = 1000 + r() * 3000;
      this.plan = 'drive'; this.drive = { tx: this.spotX + Math.sin(a) * dist, tz: this.spotZ + Math.cos(a) * dist, speed: 8 + r() * 6, v: 0, pause: 0, back: false };
    }
  }
}

/**
 * Who the bots are. scenario 'australia': the five camps at their lobby shares, ~20% in convoys of
 * 5-10, the rest driving solo, plus three cheaters. scenario 'bash': everyone camped at Big Red
 * within radius 1 km (the Big Red Bash), the worst case for interest management.
 * Returns groups; a group's members must live in the same bot process (convoys share a leader).
 */
function makeScenario(name, n, seed) {
  const r = rng(seed || 1);
  const groups = [];
  let k = 0;
  const spec = (nm, extra) => Object.assign({ name: nm, seed: ((seed || 1) * 7919 + k++) >>> 0, model: (r() * 12) | 0, colour: (r() * 16) | 0, fullDecode: k % 20 === 0, overview: false }, extra);
  if (name === 'bash') {
    for (let i = 0; i < n; i++) groups.push({ kind: 'camp', members: [spec(`camp:bigred:${i}`, { role: 'camp', camp: 'bigred', radius: 1000, fullDecode: i < 3 || i % 20 === 0, observer: i < 3 })] });
    return groups;
  }
  const cheats = n >= 100 ? ['speed', 'teleport', 'flood'] : [];
  for (const c of cheats) groups.push({ kind: 'cheat', members: [spec(`cheat:${c}`, { role: 'cheat', cheat: c })] });
  let used = cheats.length;
  for (const camp of Geo.CAMPS) {
    const m = Math.round(camp.share * n);
    for (let i = 0; i < m; i++) groups.push({ kind: 'camp', members: [spec(`camp:${camp.id}:${i}`, { role: 'camp', camp: camp.id, fullDecode: (camp.id === 'bigred' && i < 3) || k % 20 === 0, observer: camp.id === 'bigred' && i < 3, overview: camp.id === 'bigred' && i === 0 })] });
    used += m;
  }
  const convoyTarget = Math.round(0.2 * n);
  let cid = 0, inConvoys = 0;
  while (inConvoys + 5 <= convoyTarget && used + 5 <= n) {
    const len = Math.min(5 + ((r() * 6) | 0), convoyTarget - inConvoys, n - used);
    const members = [];
    for (let i = 0; i < len; i++) members.push(spec(`convoy:${cid}:${i}`, { role: 'convoy', convoy: cid, index: i, observer: cid === 0 && i === len - 1, fullDecode: (cid === 0 && i === len - 1) || k % 20 === 0 }));
    groups.push({ kind: 'convoy', members });
    cid++; inConvoys += len; used += len;
  }
  for (let i = 0; used < n; i++, used++) groups.push({ kind: 'solo', members: [spec(`solo:${i}`, { role: 'solo', observer: i === 0, fullDecode: i === 0 || k % 20 === 0 })] });
  return groups;
}

/** Create the brains for one group. Returns brains in member order. */
function makeBrains(group, net) {
  const out = [];
  if (group.kind === 'convoy') {
    const lead = group.members[0];
    const leader = new RoadDriver(net, rng(lead.seed), { history: true, stopChance: 0.3 });
    out.push(leader);
    for (let i = 1; i < group.members.length; i++) out.push(new Follower(leader, i, rng(group.members[i].seed)));
    return out;
  }
  for (const m of group.members) {
    const r = rng(m.seed);
    if (m.role === 'camp') out.push(new Camper(Geo.CAMPS.find((c) => c.id === m.camp), r, m.radius));
    else if (m.role === 'cheat') out.push(new RoadDriver(net, r, m.cheat === 'speed' ? { timeScale: 3, startSurface: 'hwy', stopChance: 0 } : { stopChance: 0 }));
    else out.push(new RoadDriver(net, r, {}));
  }
  return out;
}

module.exports = { rng, RoadNet, RoadDriver, Follower, Camper, FootTime, PathHistory, makeScenario, makeBrains, newState };
