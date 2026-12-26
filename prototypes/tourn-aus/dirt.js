// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// dirt.js: everything you do on two wheels. The bikes you own and the one anybody can borrow; getting on and off; riding,
// falling off and getting back on; the rack behind the wagon; flying laps, races off the start gate, the locals; Pindan Dirt
// Bikes (buy, build, repair); the camera, the dials, the save. bikes.js has the physics, bikekit.js draws the bikes, mx.js is
// the track and the locals' riding, park.js the place itself, comps.js the lap clock. Uses the game's globals when called.
const Dirt = (() => {
  'use strict';
  const C = CATALOGUE, DEFS = C.bikes, PARTS = C.bikeParts, MX = World.MX, TR = World.TRAIL, CIRC = { pindanMx: MX, spinifex: TR }, MID = { x: 800, z: 420 };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const money = n => '$' + Math.round(n).toLocaleString('en-AU');
  const LAPS = Object.keys(C.comps).filter(id => C.comps[id].kind === 'lap' && !C.comps[id].car), MAX_FLEET = 4, STORE = [0, 1, 2, 3].map(i => ({ x: 892, z: 408.8 + i * 1.75, yaw: -Math.PI / 2 }));
  const nearPark = (x, z, r = 260) => Math.hypot(x - MID.x, z - MID.z) < r, atShed = (x, z, r = 7) => Math.hypot(x - Park.SHED.x, z - (Park.FRONT - 2)) < r;
  const SURF = Object.fromEntries(Object.entries(C.surfaces).map(([id, s]) => [id, Object.assign({ id }, s)]));

  // ---- The bikes -----------------------------------------------------------------------------------------------------------
  // a bike's record: { id, kind, name, num, engine, susp, tyres, gearing (part ids), clicks, extras, paint, fuel, cond (0..100),
  // odo (m), at: 'park' (standing somewhere) | 'shed' (stored at the track) | 'rack' (behind your vehicle), x, z, yaw }.
  // loan: the club's Joey, id 0, for anybody.
  let fleet = [], seq = 1, loan = null, on = null, last = null, seen = {}, prize = {};   // on: the bike under you; last: the one you were last on
  const FIELDS = ['id', 'kind', 'name', 'num', 'engine', 'susp', 'tyres', 'gearing', 'clicks', 'extras', 'paint', 'fuel', 'cond', 'odo', 'at', 'x', 'z', 'yaw'];
  const all = () => (loan ? [loan] : []).concat(fleet), byId = id => all().find(r => r.id === id) || null, racked = () => fleet.find(r => r.at === 'rack') || null;
  const short = r => (r.loan ? 'Joey 110' : r.name.replace(/^Magpie /, '')), tankOf = r => live(r).b.d.tank;
  function newRec(kind, o = {}) {
    const d = DEFS[kind], id = o.id === undefined ? seq++ : o.id;
    return Object.assign({ id, kind, name: d.name, num: 3 + (id * 17) % 96, engine: 'stock', susp: 'stock', tyres: d.tyres, gearing: 'standard', clicks: 0, extras: {}, paint: d.colours[0], fuel: d.tank, cond: 100, odo: 0, at: 'park', x: 0, z: 0, yaw: 0 }, o);
  }
  const buildOf = r => ({ engine: r.engine, susp: r.susp, tyres: r.tyres, gearing: r.gearing, clicks: r.clicks, extras: r.extras, cond: r.cond });
  /** The live side of a record: the bike itself and what is drawn of it. */
  function live(r) {
    if (r.L) return r.L;
    const b = Bikes.create(DEFS[r.kind], PARTS, { build: buildOf(r), x: r.x, z: r.z, yaw: r.yaw, fuel: r.fuel }); b.odo = r.odo;
    Object.defineProperty(r, 'L', { value: { b, root: null, still: null, stillAt: '', prev: null, col: null }, enumerable: false, writable: true, configurable: true }); return r.L;
  }
  /** Copies what the ride did to a bike back into its record. */
  function keep(r) { if (!r.L) return r; const b = r.L.b; r.fuel = b.fuel; r.odo = b.odo; if (r === on) { r.x = b.x; r.z = b.z; r.yaw = b.yaw; } return r; }
  function undraw(r) { if (!r.L) return; for (const k of ['root', 'still']) if (r.L[k]) { r.L[k].removeFromParent(); r.L[k] = null; } }
  function refit(r) { if (!r.L) return; r.L.b.build = buildOf(r); r.L.b.fuel = r.fuel; Bikes.rebuild(r.L.b); undraw(r); }
  function drop(r) { if (!r.L) return; keep(r); undraw(r); col(r, false); r.L = null; }
  /** Stands a bike somewhere: at 'park', 'shed' or 'rack'. */
  function stand(r, at, x, z, yaw) { r.at = at; r.x = x; r.z = z; r.yaw = yaw; const L = live(r); Bikes.place(L.b, x, z, yaw, gh); L.b.odo = r.odo; L.prev = null; L.stillAt = ''; col(r, at !== 'rack'); }
  function shedIt(r) { const used = fleet.filter(q => q !== r && q.at === 'shed').map(q => Math.round((q.z - STORE[0].z) / 1.75)), i = [0, 1, 2, 3].find(k => !used.includes(k)) || 0, s = STORE[i]; stand(r, 'shed', s.x, s.z, s.yaw); }
  function newLoan() { const h = Park.HOME; return newRec('joey', { id: 0, name: "The club's Joey 110", num: 110, x: h.x, z: h.z, yaw: h.yaw, loan: true }); }
  /** A parked bike is something to steer round. */
  function col(r, want) { const L = r.L; if (!L) return; if (L.col) { const i = extraColliders.indexOf(L.col); if (i >= 0) extraColliders.splice(i, 1); L.col = null; } if (want && r !== on) extraColliders.push(L.col = { x: r.x, z: r.z, r: 0.3, kind: 'bike' }); }
  function reset() {
    if (on) { on = null; gone(); } for (const r of all()) drop(r); fleet = []; seq = 1; seen = {}; prize = {}; endRace(); fly = null; cones.length = 0; prac.length = 0; loan = newLoan(); live(loan); stand(loan, 'park', loan.x, loan.z, loan.yaw);
  }

  // ---- The ground under the wheels -------------------------------------------------------------------------------------------------
  // World.height is asked many times a step, so the heights of a 0.25 m grid round the bike are remembered.
  const GN = 256, CELL = 0.25, gi = new Int32Array(GN * GN).fill(1 << 30), gj = new Int32Array(GN * GN), gv = new Float32Array(GN * GN);
  function gAt(i, j) { const k = (i & 255) | ((j & 255) << 8); if (gi[k] !== i || gj[k] !== j) { gi[k] = i; gj[k] = j; gv[k] = World.height(i * CELL, j * CELL); } return gv[k]; }
  function gh(x, z) { const u = x / CELL, v = z / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (gAt(i, j) * (1 - a) + gAt(i + 1, j) * a) * (1 - b) + (gAt(i, j + 1) * (1 - a) + gAt(i + 1, j + 1) * a) * b; }
  const env = { h: gh, surf: (x, z) => SURF[World.sample(x, z).surf] || SURF.dirt, water: (x, z) => Math.max(0, World.waterAt(x, z) - gh(x, z)), T: null, assist: 1, wet: 0 }, inp = { gas: 0, brake: 0, steer: 0, wt: 0, walk: false };
  const list = [], box = { x: 0, z: 0, yaw: 0, box: [0.9, 1, 2.3], kind: 'car', r: 0 };
  /** Keeps the bike out of trees, posts, sheds, people and parked cars. Returns the speed it hit at. */
  function bumps(b) {
    World.collidersNear(b.x, b.z, list); for (const c of extraColliders) if (Math.abs(c.x - b.x) < 30 && Math.abs(c.z - b.z) < 30) list.push(c);
    { const D = car.d.v.dims; box.x = car.pos.x; box.z = car.pos.z; box.yaw = Vehicle.yawOf(car); box.box[0] = D.width / 2; box.box[2] = D.length / 2; list.push(box); }
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), up = b.y - b.d.hc - gh(b.x, b.z); let hit = 0;
    for (const c of list) {
      if ((c.kind === 'stone' && c.r < 0.5) || (up > 0.5 && (c.kind === 'stone' || c.kind === 'bale')) || (c.top && up > c.top)) continue;
      for (const o of [b.d.a * 0.85, -b.d.a * 0.85]) {
        const px = b.x + fx * o, pz = b.z + fz * o; let dx = px - c.x, dz = pz - c.z, R = 0.3;
        if (c.box) { const cs = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0), la = dx * cs - dz * sn, lb = dx * sn + dz * cs, qa = cl(la, -c.box[0], c.box[0]), qb = cl(lb, -c.box[2], c.box[2]); let ea = la - qa, eb = lb - qb; if (!ea && !eb) { if (c.box[0] - Math.abs(la) < c.box[2] - Math.abs(lb)) { ea = Math.sign(la) || 1; R += c.box[0] - Math.abs(la) + 1; } else { eb = Math.sign(lb) || 1; R += c.box[2] - Math.abs(lb) + 1; } } dx = ea * cs + eb * sn; dz = -ea * sn + eb * cs; } else R += c.r;
        const d = Math.hypot(dx, dz); if (d >= R || d < 1e-5) continue; const v = Bikes.bump(b, dx / d, dz / d, R - d, tune.bikeBounce); hit = Math.max(hit, c.kind === 'person' || c.kind === 'npc' ? 0 : c.kind === 'bale' ? v * 0.5 : v);
      }
    }
    return hit;
  }

  // ---- Riding ---------------------------------------------------------------------------------------------------------------------------
  let fallT = 0, body = null, safe = [], safeT = 0, dusk = 0, callT = 0, clockT = 0, shook = 0;
  /** Every fixed step of play. drive: your hands are on the bars (not talking). */
  function step(dt, drive) {
    callT = Math.max(0, callT - dt); const me = where();
    weigh(); if (on) riding(dt, drive); stepLocals(dt, me); stepCones();
    if (on !== loan && loan && Math.hypot(me.x - loan.x, me.z - loan.z) > tune.bikeLoanM && Math.hypot(loan.x - Park.HOME.x, loan.z - Park.HOME.z) > 3) { const h = Park.HOME; live(loan).b.fuel = loan.fuel = DEFS.joey.tank; loan.cond = 100; stand(loan, 'park', h.x, h.z, h.yaw); }   // somebody always brings it back
    if (!on && !seen.park && !easyOn() && Math.hypot(me.x - 885, me.z - 412) < 70) { seen.park = 1; msg('Pindan Motocross Park: borrow a bike, buy one, or line up for a race. Talk to Nugget at the shed.', '', 8); }
  }
  const where = () => (state.onFoot ? person : car.pos);
  function keepPrev(L) { const b = L.b, p = L.prev || (L.prev = {}); for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'lean']) p[k] = b[k]; }
  function riding(dt, drive) {
    const r = on, L = live(r), b = L.b; keepPrev(L); env.wet = wx ? wx.wet : 0; env.assist = tune.bikeAssist; env.T = tune;
    const up = drive ? upIn() : 0, dn = drive ? downIn() : 0, held0 = race && race.run.phase !== 'race' && race.run.phase !== 'done';
    inp.gas = up; inp.steer = drive ? steerIn() : 0; inp.walk = dn > 0.3 && !up && b.vf < 0.4 && !held0; inp.brake = !drive ? 1 : inp.walk ? 0 : dn; inp.wt = drive ? (held('ShiftLeft', 'ShiftRight') ? 1 : 0) - (held('Space', 'KeyG') ? 1 : 0) : 0;
    Bikes.step(b, inp, env, dt);
    if (held0) { const s = race.slot; b.x = s.x; b.z = s.z; b.yaw = s.yaw; b.vx = b.vz = b.lean = b.lq = b.r = 0; b.odo = r.odo; }   // your front wheel is against the gate; hold the throttle and it spins up
    if (!b.down) { const v = bumps(b); if (v > tune.bikeHitV) Bikes.fall(b, 'hit'); else if (v > 1.5) Sound.thunk(); }
    for (const e of b.events) {
      if (e.crash) crashed(r, b, e);
      else if (e.land !== undefined) { if (e.air > 0.25) { Sound.thunk(); shook = Math.min(1, e.land / 9); puff(b, 6 + e.land); } if (e.dist > Math.max(9, (seen.jump || 0) + 0.5) && !b.down) { seen.jump = Math.round(e.dist * 10) / 10; msg('Longest jump yet: ' + e.dist.toFixed(1) + ' m, ' + e.air.toFixed(1) + ' s in the air.', '', 4); events.push({ jump: seen.jump, air: e.air }); } }
      else if (e.wheelie > Math.max(12, (seen.wheelie || 0) + 2)) { seen.wheelie = Math.round(e.wheelie); msg('Longest wheelie yet: ' + seen.wheelie + ' m.', '', 4); events.push({ wheelie: seen.wheelie }); }
    }
    b.events.length = 0; shook *= Math.exp(-dt * 6); r.fuel = b.fuel; r.odo = b.odo;
    if (b.down) lying(dt, up); else { safeT -= dt; if (safeT <= 0 && b.air === 0 && b.water < 0.2) { safeT = 0.5; safe.push([b.x, b.z, b.yaw]); if (safe.length > 4) safe.shift(); } }
    if (!on) return;
    person.x = b.x; person.z = b.z; person.yaw = person.camYaw = b.yaw; person.spd = 0;
    roost(b, dt); laps(dt); if (!on) return;
    { const n = nightness(state.hour); if (n > 0.2 && dusk <= 0.2 && hasLight(r)) { r.lights = 1; msg('Getting dark: headlight on.', '', 4); } dusk = n; if (n > 0.3 && !hasLight(r) && !seen.noLight) { seen.noLight = 1; msg('No headlight on this bike. Head back, or have one fitted at the shed.', 'warn', 6); } }
    if (b.fuel <= 0 && !seen.dry) { seen.dry = 1; msg('Out of fuel. Press K and a mate brings you and the bike back to the ' + ride() + '.', 'warn', 8); events.push({ bikeDry: 1 }); } if (b.fuel > 0.5) seen.dry = 0;
  }
  const hasLight = r => !!(r.extras.light || DEFS[r.kind].kind === 'Trail bike');
  /** Off you come: the bike takes its share, you are thrown clear, and you are always all right. */
  function crashed(r, b, e) {
    const wear = r.loan ? 0 : Math.round(Bikes.crashWear(e.v, b.d, tune)); r.cond = Math.max(5, r.cond - wear); if (wear) { b.build.cond = r.cond; Bikes.rebuild(b); }
    fallT = tune.bikeDownSec; const out = tune.bikeThrow, sd = (b.down.side || 1) * -0.55, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), lob = e.crash === 'endo' || e.crash === 'hit' ? 2.6 : 1.4;
    body = { x: b.x + fx * 0.3 + fz * sd, y: b.y + 0.35, z: b.z + fz * 0.3 - fx * sd, vx: (b.down.vx || 0) * out, vy: Math.max(0, (b.down.vy || 0) * 0.3) + lob, vz: (b.down.vz || 0) * out, yaw: b.yaw, tip: 0.2, roll: b.lean, t: 0, rest: 0 };
    if (e.crash === 'hit') { body.vx = fx * e.v * 0.15; body.vz = fz * e.v * 0.15; }
    Sound.clang(); shook = 1; puff(b, 26); events.push({ bikeCrash: e.crash, v: Math.round(e.v * 10) / 10, wear });
    msg(Bikes.WHY[e.crash] + '. ' + (e.crash === 'water' ? 'Too deep for a bike: find a shallower way.' : e.crash === 'hard' ? 'Bring it down on the far slope, or roll it slower.' : e.crash === 'loop' ? 'Ease the throttle when the front comes up.' : e.crash === 'endo' ? 'Lean back over the drops (Space).' : e.crash === 'slide' ? 'Ease off the gas in the corner.' : 'Look where you want to go.') + (wear > 1 ? ' The bike lost ' + wear + '%.' : ''), 'warn', 5);
  }
  function lying(dt, up) {
    const b = on.L.b, o = body; if (!o) { body = { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, yaw: b.yaw, tip: 1.5, roll: 0, t: 0, rest: 1 }; return; }
    o.t += dt; o.vy -= 9.81 * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt; const g = gh(o.x, o.z) + 0.2; if (o.y < g) { o.y = g; o.vy = o.vy < -2 ? -o.vy * 0.2 : 0; const v = Math.hypot(o.vx, o.vz), k = Math.max(0, 1 - tune.bikeSkid * dt / Math.max(0.01, v)); o.vx *= k; o.vz *= k; if (!o.rest) { o.rest = 1; Sound.thunk(); for (let i = 0; i < 8; i++) dust.emit(o.x, g, o.z, (wxRand() - 0.5) * 2, 0.6 + wxRand(), (wxRand() - 0.5) * 2, 1.2, DUSTCOL[b.surf] || DUSTCOL.dirt); } } o.tip += (1.45 - o.tip) * Math.min(1, dt * 5); o.roll *= Math.exp(-dt * 3);
    fallT -= dt; if (fallT <= 0 || (up > 0.5 && fallT < tune.bikeDownSec - 1.1)) upAgain();
  }
  /** Picks the bike up and gets back on: on the track where you came off it, or the last good ground. */
  function upAgain() {
    const r = on, b = r.L.b, why = b.down ? b.down.why : '', S = race || fly; let x = b.x, z = b.z, yaw = b.yaw; body = null;
    const q = S && S.run.u !== null && S.run.phase !== 'done' ? spotOn(S, b) : null, wall = () => { World.collidersNear(x, z, list); return list.some(c => c.kind !== 'stone' && Math.hypot(c.x - x, c.z - z) < c.r + 1); };
    if (q) ({ x, z, yaw } = q); else if (safe.length && (why === 'water' || env.water(x, z) > 0.2 || Math.abs(gh(x + 0.6, z) - gh(x - 0.6, z)) > 1 || Math.abs(gh(x, z + 0.6) - gh(x, z - 0.6)) > 1 || wall())) [x, z, yaw] = safe[0];
    Bikes.place(b, x, z, yaw, gh); r.L.prev = null; safe.length = 0; safeT = 0.5; cam.init = false; seen.fell = (seen.fell || 0) + 1;
  }
  /** Where to go back on to a circuit: where you left it; if that is halfway up a jump, just past it. */
  function spotOn(S, b) { const T = S.T; Mx.at(T, b.x, b.z, tmp); let s = S.run.u; for (const j of T.jumps) if (j.kind !== 'whoops') { const a = ((s - j.s) % T.len + T.len) % T.len; if (a < j.len + 1) s += j.len + 1.5 - a; } return Mx.point(T, s, tmp.on ? cl(tmp.v, -T.w * 0.6, T.w * 0.6) : 0); }
  const tmp = {};
  /** What the back wheel throws up. */
  function roost(b, dt) {
    const S = SURF[b.surf] || SURF.dirt, wet = env.water(b.x, b.z) > 0.05, col = wet ? DUSTCOL.water : DUSTCOL[b.surf] || DUSTCOL.dirt; if (b.air > 0 || b.down) return;
    let n = (wet ? 26 * Math.min(1, b.v / 5) : ((S.dust || 0) * Math.min(1, b.v / 13) * 15 + Math.min(1, b.spin / 5) * (b.surf === 'bitumen' ? 4 : 32) + b.slide * 16) * (1 - 0.7 * env.wet)) * tune.bikeDust * tune.dustRate * dt;
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), x = b.x - fx * (b.d.a + 0.2), z = b.z - fz * (b.d.a + 0.2), y = gh(x, z), k = 0.25 + 0.75 * Math.min(1, b.spin / 5);
    while (n > 0) { if (n < 1 && wxRand() > n) break; n--; dust.emit(x, y + 0.12, z, b.vx * 0.15 - fx * (1 + 4 * k * wxRand()) + (wxRand() - 0.5) * 1.2, 0.5 + wxRand() * (0.8 + 2.2 * k), b.vz * 0.15 - fz * (1 + 4 * k * wxRand()) + (wxRand() - 0.5) * 1.2, 0.7 + wxRand() * 1.1, col); }
  }
  function puff(b, n) { for (let i = 0; i < n; i++) dust.emit(b.x + (wxRand() - 0.5) * 1.2, gh(b.x, b.z) + 0.1, b.z + (wxRand() - 0.5) * 1.2, b.vx * 0.2 + (wxRand() - 0.5) * 3, 0.5 + wxRand() * 1.6, b.vz * 0.2 + (wxRand() - 0.5) * 3, 1 + wxRand(), DUSTCOL[b.surf] || DUSTCOL.dirt); }

  /** On you get. */
  function mount(r) {
    if (r.at === 'rack') unload(r); keep(r); const L = live(r); col(r, false); on = last = r; r.at = 'park'; if (r.loan) { r.cond = 100; if (r.fuel < 1) r.fuel = L.b.fuel = DEFS.joey.tank; }
    Bikes.place(L.b, r.x, r.z, r.yaw, gh); L.prev = null; state.onFoot = 1; person.root.visible = false; cam.init = false; orbit.yaw = orbit.pitch = 0; body = null; safe.length = 0; fly = null; dusk = 0; L.b.events.length = 0;
    if (nightness(state.hour) > 0.2 && hasLight(r)) r.lights = 1; Sound.thunk(); events.push({ mount: r.id, bike: r.kind }); Quests.note({ ev: 'mount', what: r.kind });
    if (!seen.first) { seen.first = 1; msg('W to go, S to stop, A and D to steer. It balances itself, so just lean on it. Hold Space to lean back.', '', 9); }
  }
  /** What to put away when nobody is riding. */
  function gone() { if (race) endRace(); fly = null; body = null; Sound.thunk(); }
  /** Off, beside it. */
  function getOff() {
    const r = on, b = live(r).b; keep(r); r.lights = 0; on = null; gone(); let x = b.x + Math.cos(b.yaw) * 0.95, z = b.z - Math.sin(b.yaw) * 0.95; if (Towns.solidAt(x, z)) { x = b.x - Math.cos(b.yaw) * 0.95; z = b.z + Math.sin(b.yaw) * 0.95; }
    if (r.L.root) r.L.root.visible = false; stand(r, 'park', b.x, b.z, b.yaw); state.onFoot = 1; person.root.visible = true; person.x = x; person.z = z; person.yaw = person.camYaw = b.yaw; person.spd = 0; cam.init = false; orbit.yaw = 0; events.push({ off: r.id });
  }
  /** You and the bike, beside your own vehicle. */
  function bringHome() {
    const r = on, a = Vehicle.yawOf(car), w = car.d.v.dims.width / 2 + 1.8, x = car.pos.x + Math.cos(a) * w, z = car.pos.z - Math.sin(a) * w; getOff(); stand(r, 'park', x, z, a); person.x = x + Math.cos(a) * 0.95; person.z = z - Math.sin(a) * 0.95; person.yaw = person.camYaw = a;
  }
  /** K: a mate with a trailer brings you and the bike back to your own vehicle, wherever you left it. */
  function fetchKey() {
    if (!callT) { callT = 3; const c = homeCost(); msg('Press K again: a mate brings you and the bike back to the ' + ride() + (c ? ' for ' + money(c) : '') + '.', 'warn', 3); return; }
    callT = 0; const c = homeCost(), r = on, km = Math.hypot(car.pos.x - person.x, car.pos.z - person.z) / 1000;
    state.cash = Math.round(state.cash - c); state.hour += Math.min(3, km / 60); bringHome(); events.push({ fetched: r.id, cost: c }); msg('Back at the ' + ride() + ', bike and all.', '', 5);
  }
  const homeCost = () => { const d = Math.hypot(car.pos.x - person.x, car.pos.z - person.z); return on && on.loan || d < 350 ? 0 : Math.round((tune.bikeFetch + Math.max(0, d / 1000 - 4) * tune.bikeFetchKm) / 5) * 5; };

  // ---- The rack -------------------------------------------------------------------------------------------------------------------------
  const rackF = { f: new THREE.Vector3(), at: new THREE.Vector3() }, RACK_KG = 24, RACK_OUT = 0.52;
  /** Where the bike stands on the rack, in the vehicle's own frame. */
  function rackAt(o) { const d = car.d, up = d.liftH + (d.r - d.shape.tyreR0) - d.cgH; return o.set(0, 0.5 + up, -(d.v.dims.length / 2 + RACK_OUT) - d.cgZ); }
  const rackSpot = () => { rackAt(_a).applyQuaternion(car.quat); return { x: car.pos.x + _a.x, z: car.pos.z + _a.z }; };
  /** The bike's weight, out behind the back wheels. */
  function weigh() { const r = racked(); if (!r || Marine.towing()) return; rackAt(rackF.at); rackF.f.set(0, -(live(r).b.d.kg + RACK_KG) * 9.81, 0); car.towF = rackF; }
  /** Up on the rack; you end up at the driver's door. */
  function load(r) { if (r === on) { getOff(); const a = Vehicle.yawOf(car), w = car.d.v.dims.width / 2 + 0.7; person.x = car.pos.x + Math.cos(a) * w + Math.sin(a) * 0.4; person.z = car.pos.z - Math.sin(a) * w + Math.cos(a) * 0.4; person.yaw = person.camYaw = a; } keep(r); stand(r, 'rack', 0, 0, 0); Sound.clang(); events.push({ racked: r.id }); msg('Strapped down on the rack behind the ' + ride() + '.', '', 5); save(); }
  function unload(r) { const s = rackSpot(), a = Vehicle.yawOf(car), x = s.x - Math.sin(a) * 1.1, z = s.z - Math.cos(a) * 1.1; stand(r, 'park', x, z, a + Math.PI / 2); Sound.thunk(); events.push({ unracked: r.id }); }

  // ---- Laps and races ------------------------------------------------------------------------------------------------------------------------
  let fly = null, race = null;   // fly: { name, T, run, q, m, left } your laps against the clock; race: the one on now
  const rules = () => ({ cutM: tune.mxCutM, gateSec: tune.mxGateSec, maxSec: tune.mxMaxSec }), edge = T => T.w + tune.mxEdge * (T.def.flat ? 1.4 : 1);
  /** Which board a bike's laps of a circuit go on. */
  const classOf = (name, r) => LAPS.find(id => C.comps[id].circuit === name && (!C.comps[id].bikes || C.comps[id].bikes.includes(r.kind))) || null;
  /** Your bike in a few words, for a board. */
  function rigText(r = on || last || loan) { const e = PARTS.engine[r.engine], t = PARTS.tyres[r.tyres]; return short(r) + (r.engine !== 'stock' ? ', ' + e.name.toLowerCase() : '') + (r.tyres === 'paddle' ? ', paddle tyre' : r.tyres !== DEFS[r.kind].tyres ? ', ' + t.name.split(' ')[0].toLowerCase() + ' tyres' : ''); }
  function laps(dt) {
    const b = on.L.b; if (race) { racing(dt); return; }
    if (!fly) { for (const name of Object.keys(CIRC)) { const T = CIRC[name]; Mx.at(T, b.x, b.z, tmp); if (tmp.on && tmp.d < edge(T) && b.v > 1) { fly = { name, T, run: Comps.lapCreate(T.len), q: {}, m: 0, left: 0, round: false }; break; } } if (!fly) return; }
    const T = fly.T, q = Mx.at(T, b.x, b.z, fly.q), ok = q.on && q.d < edge(T), u0 = fly.run.u; fly.left = ok ? 0 : fly.left + dt; if (fly.left > 9) { fly = null; return; }
    const ev = Comps.lapStep(fly.run, { on: ok, s: q.s, dt, away: !!b.down }, rules()); if (u0 !== null && fly.run.u !== null) { const d = Comps.unwrap(fly.run.u, u0, T.len) - u0; fly.m = Math.max(0, fly.m + d); }
    if (!fly.round && fly.m > T.len - 4) { fly.round = true; round(fly.name); }
    if (ev === 'start') { Sound.tap(); events.push({ lapStart: fly.name }); } else if (ev === 'lap') lapDone(fly); else if (ev === 'cut') events.push({ cut: fly.name });
  }
  /** Once all the way round, timed or not: what the jobs ask for. */
  function round(name) { events.push({ round: name }); Quests.note({ ev: 'lap', what: name }); }
  function lapDone(S) {
    const t = S.run.laps[S.run.laps.length - 1], id = classOf(S.name, on); if (!S.round) round(S.name); S.round = false; S.m = 0; if (!id) return; Sound.tap(); Sound.tap();
    msg('Lap ' + Comps.clock(t) + '.' + posted(id, t), '', 7); events.push({ lap: S.name, time: Math.round(t * 100) / 100 });
  }
  /** Puts a lap on its board and pays what a first lap or a record brings. Returns the words for it. */
  function posted(id, time) {
    const cp = C.comps[id], b = boards[id] || (boards[id] = { mine: null }), p = Comps.post(b, { ok: true, time }, rigText(), cp.locals); let t = p.improved ? ' Your best: ' + ordinal(p.rank) + ' on the ' + cp.name + ' board.' : ' Your best is ' + Comps.score(b.mine, 'lap') + '.';
    if (p.firstFinish && cp.first) { const cash = cp.first.cash ? Math.round(tune[cp.first.cash]) : 0; state.cash += cash; addRep(cp.first.rep); t += ' First one on the board: $' + cash + ' from the club.'; }
    if (p.record && !flags['record_' + id]) { flags['record_' + id] = 1; addRep(tune[cp.record.rep]); t += ' Fastest of the lot: ' + cp.record.title + '! +' + tune[cp.record.rep] + ' reputation.'; }
    World.drawCompBoard(id, boardRows(id)); save(); return t;
  }
  const raceFor = r => LAPS.find(id => C.comps[id].racers && C.comps[id].bikes.includes(r.kind));
  /** Lines up under the gate with the locals and starts the wait. */
  function startRace(id = raceFor(on)) {
    const cp = C.comps[id], n = Math.max(1, Math.round(tune[cp.laps])), slot = Park.slot(0), b = live(on).b; fly = null; prac.length = 0; Bikes.place(b, slot.x, slot.z, slot.yaw, gh); on.L.prev = null; cam.init = false; orbit.yaw = 0;
    race = { id, cp, n, T: MX, slot, q: {}, run: Comps.lapCreate(MX.len, n), locals: cp.racers.map((s, i) => local(s, Park.slot(i + 1), i)), place: 0, after: 0, wait: tune.mxGateSec + rng() * tune.mxGateVar };
    Park.setGate(0); Park.setLights('red'); events.push({ grid: id }); Quests.note({ ev: 'grid', what: id }); msg(cp.name + ': ' + n + (n > 1 ? ' laps' : ' lap') + '. When the gate drops, go!', '', 5); Sound.click();
  }
  /** A local on their bike: what they can do comes from the bike they ride. */
  function local(s, slot, i) {
    const d = Bikes.derive(DEFS[s.bike], PARTS, { tyres: 'soft', engine: s.skill > 0.8 ? 'race' : 'stock' }), acc = Math.min(8, d.hp * 745.7 / d.m / 9.7), R = Mx.rider(MX, { skill: s.skill, top: d.top * 0.95, acc, v: slot.v, s0: slot.s, line: [0.9, -0.9, 0][i % 3], wide: 0.4 + 0.3 * (i % 3) });
    for (let k = 0; k < R.pace.length; k++) R.pace[k] *= tune.mxPace; R.pass = 0; return { s, R, A: actor(s), wait: 0, prev: null, done: 0 };
  }
  function racing(dt) {
    const X = race, b = on.L.b, q = Mx.at(MX, b.x, b.z, X.q), ok = q.on && q.d < edge(MX), run = X.run, was = run.phase;
    const ev = Comps.lapStep(run, { on: ok, s: q.s, dt, away: !!b.down }, Object.assign(rules(), { gateSec: X.wait }));
    if (ev === 'gate') { Park.setGate(1); Park.setLights('green'); Sound.clang(); X.t0 = state.t; for (const l of X.locals) l.wait = 0.12 + rng() * 0.5 * (1.2 - l.s.skill); events.push({ gate: X.id }); }
    if (run.phase === 'race') { X.place = Comps.placeOf(run.u, X.locals.map(l => l.R.s)); if (run.t > 5) Park.setLights(''); if (Math.hypot(b.x - MID.x, b.z - MID.z) > 300) { msg('Out of the race: you left the track.', 'warn', 5); endRace(); return; } }
    if (ev === 'lap') { Sound.tap(); events.push({ raceLap: run.lap, place: X.place }); if (run.lap === X.n - 1 && X.n > 1) msg('Last lap!', '', 3); }
    else if (ev === 'finish') finish(X); else if (ev === 'out') { msg('Out of time. The club calls it a day.', 'warn', 6); endRace(); return; }
    if (was === 'done') { X.after += dt; if (X.after > 9) endRace(); }
  }
  function finish(X) {
    const run = X.run, cp = X.cp, place = 1 + X.locals.filter(l => l.done).length, of = X.locals.length + 1, r = on; X.place = place; Sound.tap(); Sound.tap(); if (place === 1) Sound.clang();
    let t = place === 1 ? 'You won the ' + cp.name + '!' : ordinal(place) + ' of ' + of + ' in the ' + cp.name + '.'; const paid = prize[X.id] === state.day, pay = place > 3 || paid ? 0 : Math.round(tune['mxPrize' + place] * (cp.junior ? tune.mxPrizeJunior : 1) / 5) * 5;
    if (pay) { state.cash += pay; prize[X.id] = state.day; t += ' ' + money(pay) + ' prize money.'; } else if (place <= 3) t += " Today's prize money is already yours.";
    if (place === 1 && !flags['won_' + X.id]) { flags['won_' + X.id] = 1; addRep(tune.repMxWin); t += ' +' + tune.repMxWin + ' reputation.'; }
    events.push({ raceDone: X.id, place, time: Math.round(run.result.time * 100) / 100, pay }); Quests.note({ ev: 'race', what: X.id }); if (place <= 3) Quests.note({ ev: 'podium', what: X.id }); if (r) t += ' Best lap ' + Comps.clock(run.result.best) + '.' + posted(X.id, run.result.best); round('pindanMx'); msg(t, '', 10);
  }
  function endRace() { if (!race) return; race = null; Park.setGate(1); Park.setLights(''); }

  // ---- The locals ----------------------------------------------------------------------------------------------------------------------------------
  const pool = new Map(), prac = [];   // pool: every local drawn so far, by name; prac: the ones out practising
  function actor(s) { const k = s.name + s.bike; let A = pool.get(k); if (!A) pool.set(k, A = { s, g: null, ch: null, used: 0 }); return A; }
  function stepLocals(dt, me) {
    const L = race ? race.locals : prac;
    if (!race) {
      const want = nearPark(me.x, me.z, 210) && profileName !== 'LOW' && state.hour > 7.4 && state.hour < sunDay().set - 0.6 && !Quests.isActive('firstRide') && !(easyOn() && !on) ? Math.round(tune.mxPractice) : 0;
      if (want && !prac.length) { C.comps.mxOpen.racers.slice(-want).forEach((s, i) => { const l = local(s, { s: 150 + i * 260, v: 0 }, i); for (let k = 0; k < l.R.pace.length; k++) l.R.pace[k] *= 0.9; l.R.go = true; prac.push(l); }); } else if (prac.length && (!want && !nearPark(me.x, me.z, 330) || Quests.isActive('firstRide'))) prac.length = 0;
    }
    if (!L.length) return; let mine = null; if (on) { Mx.at(MX, on.L.b.x, on.L.b.z, tmp); if (tmp.on) mine = { s: tmp.s, lat: tmp.v, v: on.L.b.vf || 0 }; }
    for (const l of L) {
      const R = l.R; if (!R.go && race && race.run.phase === 'race') { l.wait -= dt; if (l.wait <= 0) R.go = true; }
      let slow = 0, pass = 0; const look = o => { const d = Comps.unwrap(o.s, 0, MX.len) - Comps.unwrap(((R.s % MX.len) + MX.len) % MX.len, 0, MX.len), ds = d < -MX.len / 2 ? d + MX.len : d > MX.len / 2 ? d - MX.len : d; if (ds > 0 && ds < 3 + R.v * 0.6 && R.v > o.v - 0.5 && Math.abs(o.lat - R.lat) < 1.3) { pass = o.lat > 0 ? -1.9 : 1.9; if (ds < 2.4 && Math.abs(o.lat - R.lat) < 0.9) slow = 1; } };
      if (mine) look(mine); for (const o of L) if (o !== l) look({ s: ((o.R.s % MX.len) + MX.len) % MX.len, lat: o.R.lat, v: o.R.v });
      if (race && race.cp.junior && race.run.phase === 'race') slow = Math.max(slow, ss(12, 60, R.s - race.run.u));   // the Joey Cup keeps together: whoever is well in front sits up and waits a bit
      for (const o of L) if (o !== l && !o.R.air === !R.air) { const ds = Math.abs(Bikes.wrap((o.R.s - R.s) / MX.len * Math.PI * 2)) * MX.len / Math.PI / 2, dl = R.lat - o.R.lat, room = tune.mxElbow - Math.abs(dl); if (ds < 1.9 && room > 0) R.lat = cl(R.lat + (dl > 0 || (dl === 0 && L.indexOf(l) > L.indexOf(o)) ? 1 : -1) * Math.min(room, dt * 2.6), -MX.w * 0.8, MX.w * 0.8); }   // handlebars need room: side by side, never through each other
      if (l.done) slow = 1; const p = l.prev || (l.prev = {}); p.s = R.s; p.lat = R.lat; p.y = R.y; p.lean = R.lean; p.pitch = R.pitch;
      R.pass += (pass - R.pass) * Math.min(1, dt * 2.5); Mx.ride(R, dt, slow); if (race && !l.done && R.s >= MX.len * race.n) l.done = 1;
      if (on && !on.L.b.down) { const b = on.L.b, at = Mx.point(MX, R.s, R.lat), dx = b.x - at.x, dz = b.z - at.z, d = Math.hypot(dx, dz); if (d < 0.95 && d > 0.01 && Math.abs(b.y - b.d.hc - R.y) < 0.9) Bikes.bump(b, dx / d, dz / d, (0.95 - d) * 0.5, 0.1); }   // elbows: a shove, never a crash
      if (!R.air && R.v > 4 && wxRand() < dt * 9 * tune.bikeDust) { const at = Mx.point(MX, R.s - 0.9, R.lat); dust.emit(at.x, R.y + 0.1, at.z, -Math.sin(at.yaw) * 2, 0.8 + wxRand(), -Math.cos(at.yaw) * 2, 1 + wxRand() * 0.8, DUSTCOL.loam); }
    }
  }

  // ---- The first ride's cones -------------------------------------------------------------------------------------------------------------------------
  const CONES = [[876, 411.5], [882.5, 403.5], [887.3, 412], [874, 417], [870.6, 443]], cones = []; let coneG = null;
  /** The next cone, or null when they are all done. */
  const nextCone = () => { const i = seen.cones || 0; return i < CONES.length ? { x: CONES[i][0], z: CONES[i][1] } : null; };
  function stepCones() {
    if (!on || !Quests.isActive('firstRide')) return; const c = nextCone(); if (!c || (seen.coning !== 1)) return;
    if (Math.hypot(on.L.b.x - c.x, on.L.b.z - c.z) < 2.7) { seen.cones = (seen.cones || 0) + 1; Sound.click(); Sound.tap(); events.push({ cone: seen.cones }); const n = CONES.length - seen.cones; msg(n ? ['Nice. ', 'Too easy. ', 'Beauty. ', 'You are a natural. '][seen.cones % 4] + n + ' to go.' : 'That is all five. Now for a lap: follow the pegs.', '', 4); }
  }
  function startCones() { seen.coning = 1; seen.cones = 0; }
  function drawCones() {
    const act = Quests.isActive('firstRide') && seen.coning === 1 && (seen.cones || 0) < CONES.length; if (!act) { if (coneG) coneG.visible = false; return; }
    if (!coneG) { coneG = new THREE.Group(); World.root.add(coneG); for (const [x, z] of CONES) { const k = BikeKit.Kit(), P = BikeKit.P; k.box(P('matte', '#d8531c'), 0.42, 0.04, 0.42, 0, 0.02, 0); k.cyl(P('gloss', '#e8641f'), 0.05, 0.16, 0.62, 0, 0.35, 0, { seg: 14 }); k.cyl(P('gloss', '#f4f1e8'), 0.083, 0.115, 0.17, 0, 0.42, 0, { seg: 14 }); const g = k.mesh('cone'); g.position.set(x, World.height(x, z), z); coneG.add(g); } }
    coneG.visible = true; coneG.children.forEach((g, i) => { g.rotation.z = i < (seen.cones || 0) ? 1.35 : 0; });   // done ones lie down
  }

  // ---- What Enter does -------------------------------------------------------------------------------------------------------------------------------------
  const free = r => (r.loan || fleet.includes(r));
  /** On a bike: { text, act } for the prompt, or null. */
  function rideContext() {
    const b = live(on).b; if (b.down || b.v > 1.3 || (race && race.run.phase !== 'done')) return null;
    const g = Mx.at(MX, b.x, b.z, tmp), s = Comps.unwrap(g.s || 0, 0, MX.len); if (g.on && g.d < MX.w + 1 && s > Park.GATE_S - 9 && s < Park.GATE_S + 1.5) { const id = raceFor(on), cp = C.comps[id], n = Math.round(tune[cp.laps]); return { text: 'line up: ' + cp.name + ', ' + n + (n > 1 ? ' laps' : ' lap') + ' against ' + cp.racers.length, act: () => startRace(id) }; }
    if (!on.loan && !racked() && !Marine.towing()) { const k = rackSpot(); if (Math.hypot(k.x - b.x, k.z - b.z) < tune.bikeRackR) return { text: 'load the bike on the rack', act: () => load(on) }; }
    if (Math.hypot(b.x - P.bowser.x, b.z - P.bowser.z) < P.bowser.r + 2 && !on.loan) { const f = fillText(on, tune.fuelPrice); if (f) return f; }
    { const rh = stopAt(b.x, b.z); if (rh && rh.part === 'pump' && !on.loan) { const f = fillText(on, tune.fuelPrice * stopMark(rh.stop.p)); if (f) return f; } }
    if (atShed(b.x, b.z)) return { text: 'Pindan Dirt Bikes: the shed', act: open };
    if (comp.run && comp.run.phase === 'staged') { const cp = C.comps[comp.id]; return { text: cp.name + ': the rules', act: () => msg(cp.rules, '', 8) }; }
    return { text: 'get off', act: getOff };
  }
  function fillText(r, price) { const b = live(r).b, L = b.d.tank - b.fuel; if (L < 0.4) return null; const c = Math.max(1, Math.round(L * price)); return { text: 'fill the bike: ' + L.toFixed(1) + ' L, $' + c, act: () => { if (state.cash < c) { msg('Not enough cash for that.', 'warn', 4); return; } state.cash -= c; b.fuel = r.fuel = b.d.tank; Sound.click(); msg('Full tank.', '', 3); } }; }
  /** On foot: a bike to get on, one to lift off the rack, or the shed. */
  function footContext() {
    let best = null, bd = tune.bikeReach; for (const r of all()) if (r.at !== 'rack') { const d = Math.hypot(r.x - person.x, r.z - person.z); if (d < bd) { bd = d; best = r; } }
    if (best) return { text: best.loan ? 'ride the Joey 110: free to borrow' : 'ride the ' + short(best), act: () => mount(best) };
    const k = racked(); if (k) { const s = rackSpot(); if (Math.hypot(s.x - person.x, s.z - person.z) < tune.bikeRackR * 0.8) return { text: 'unload the ' + short(k), act: () => { unload(k); msg('On its wheels. Press Enter beside it to ride.', '', 4); save(); } }; }
    if (atShed(person.x, person.z, 6.5)) return { text: 'Pindan Dirt Bikes: bikes, parts, repairs', act: open }; return null;
  }
  const carContext = () => (atShed(car.pos.x, car.pos.z, 12) ? { text: 'Pindan Dirt Bikes: bikes, parts, repairs', act: open } : null);
  /** The keys in the saddle. */
  function keys() {
    if (pressed('KeyK')) fetchKey(); if (pressed('KeyR') || pressed('KeyF')) { const S = race && race.run.phase === 'race' ? race : fly, b = on.L.b; if (S && S.run.u !== null && !b.down) { const q = spotOn(S, b); Bikes.place(b, q.x, q.z, q.yaw, gh); on.L.prev = null; cam.init = false; msg('Back on the track where you left it.', '', 3); events.push({ backOn: 1 }); } }
  }

  // ---- Pindan Dirt Bikes --------------------------------------------------------------------------------------------------------------------------------------
  let shop = null, shopT = 0; const loanFor = r => Garage.loanOn(Trade.G, 'bike:' + r.id), here = r => r.at === 'shed' || (r.at === 'rack' ? nearPark(car.pos.x, car.pos.z, 170) : nearPark(r.x, r.z, 170));
  const whereIs = r => (r.at === 'rack' ? 'on the rack behind your ' + Trade.shortName(car.build.vehicle || 'brumby') : r.at === 'shed' ? 'under the shelter' : nearPark(r.x, r.z, 170) ? 'here at the track' : 'parked away from here');
  function open() {
    if (on) { const r = on; getOff(); if (!r.loan) shedIt(r); } for (const r of fleet) keep(r); shop = { tab: fleet.length ? 'mine' : 'new', kind: shop && shop.kind || 'joey', id: fleet.length ? fleet[0].id : 0, paint: {}, part: 'care' }; shopT = 0; counter(); events.push({ dirtShop: 1 });
  }
  /** Puts the shed's screen up. */
  function counter() {
    Trade.open({ kind: 'dirt', eyebrow: 'Pindan Motocross Park', title: 'Pindan Dirt Bikes', say: fleet.length ? 'Nugget wheels it in. What are we doing to it?' : 'Pick a bike to walk round it.', body: page, cam: shopCam });
  }
  const pay = n => { state.cash = Math.round(state.cash - n); }, after = t => { Trade.ui.say(t); save(); Trade.render(); };
  function buy(kind, fin) {
    const d = DEFS[kind], q = Garage.financeQuote(d.price, tune), first = !fleet.length, r = newRec(kind, { paint: shop.paint[kind] || d.colours[0] });
    pay(fin ? q.deposit : d.price); if (fin) Trade.G.loans.push({ on: 'bike:' + r.id, name: d.name, left: q.total, daily: q.daily, own: q.total > 0 ? q.principal / q.total : 1 });
    fleet.push(r); live(r); shedIt(r); state.hour += tune.dealHours; Sound.clang(); events.push({ boughtBike: kind, cash: state.cash }); Quests.note({ ev: 'boughtBike', what: kind }); shop.tab = 'mine'; shop.id = r.id; shop.part = 'care'; counter();
    after('She is yours, full tank. ' + (first ? 'Nugget throws in a rack for the back of your ' + ride() + ': ride up behind it to load.' : 'It is under the shelter with your others.'));
  }
  function sell(r) {
    keep(r); const v = Bikes.value(DEFS[r.kind], PARTS, r, tune), l = loanFor(r), net = v - Garage.payout(l); if (net < 0 && -net > state.cash) { Trade.ui.say('You owe more on it than you have.'); return; }
    pay(-net); if (l) Trade.G.loans.splice(Trade.G.loans.indexOf(l), 1); if (r.at === 'rack') car.towF = null; drop(r); fleet.splice(fleet.indexOf(r), 1); events.push({ soldBike: r.kind, price: v }); shop.id = fleet.length ? fleet[0].id : 0; if (!fleet.length) shop.tab = 'new'; after('Sold for ' + money(v) + (l ? ', the loan paid out.' : '.'));
  }
  const fetchCost = r => { if (here(r)) return 0; const x = r.at === 'rack' ? car.pos.x : r.x, z = r.at === 'rack' ? car.pos.z : r.z, d = Math.hypot(x - PIT.x, z - PIT.z); return Math.round((tune.bikeFetch + Math.max(0, d / 1000 - 4) * tune.bikeFetchKm) / 5) * 5; }, PIT = World.PLACES.mxPits;
  function fit(r, fn, cost, t) { keep(r); pay(cost); fn(); r.L.b.cond = r.cond; refit(r); Sound.weld(); events.push({ bikeWork: t, cost }); after(t); }
  const PARTS_TABS = [['care', 'Look after it'], ['engine', 'Engine and gearing'], ['susp', 'Suspension'], ['tyres', 'Tyres'], ['extras', 'Extras and plastics']];
  function page() {
    const { btn, spec, swatch } = Trade.ui; let h = ''; const tab = (id, nm, px) => btn({ nm, px, on: shop.tab === id, car: true, act: () => { shop.tab = id; shopT = 0; orbit.yaw = 0; Trade.render(); } });
    if (fleet.length) h += tab('mine', 'Your bikes', fleet.length) + tab('new', 'Bikes for sale', '');
    if (shop.tab === 'new') {
      h += '<h3>OUT THE FRONT</h3>'; for (const k of Object.keys(DEFS)) { const d = DEFS[k]; h += btn({ nm: swatch(shop.paint[k] || d.colours[0]) + d.name, px: money(d.price), fx: d.kind + ', ' + d.cc + ' cc', car: true, on: shop.kind === k, act: () => { shop.kind = k; shopT = 0; orbit.yaw = 0; Trade.render(); } }); }
      const d = DEFS[shop.kind], s = Bikes.derive(d, PARTS, {}), q = Garage.financeQuote(d.price, tune), full = fleet.length >= MAX_FLEET;
      h += spec(d.name, [['Power', Math.round(s.hp) + ' hp'], ['Weight', Math.round(s.kg) + ' kg'], ['Top speed', Math.round(s.top * 3.6) + ' km/h'], ['Suspension', Math.round(d.travel * 1000) + ' mm of travel'], ['Tank', d.tank + ' L']], d.blurb + ' Fictional bike; every figure and price is simulated.');
      const L = d.colours, c = shop.paint[shop.kind] || L[0], nx = L[(L.indexOf(c) + 1) % L.length]; h += btn({ nm: 'Colour', px: L.map(q => '<i class="sw" style="background:' + q + (q === c ? ';box-shadow:0 0 0 2px #fff' : ';opacity:.45') + '"></i>').join(''), fx: 'Press for the next one.', act: () => { shop.paint[shop.kind] = nx; showDirty = true; Trade.render(); } });
      h += '<h3>THE DEAL</h3>' + (full ? '<div class="warnline">Four bikes is all the shed will hold. Sell one first.</div>' : '') + btn({ nm: 'Buy it', px: money(d.price), can: !full && state.cash >= d.price, two: true, act: () => buy(shop.kind, false) });
      return h + btn({ nm: 'Finance it', px: money(q.deposit) + ' now', fx: 'Then ' + money(q.daily) + ' each morning for ' + q.days + ' days.', can: !full && !Trade.G.arrears && state.cash >= q.deposit, two: true, act: () => buy(shop.kind, true) });
    }
    if (fleet.length > 1) { h += '<h3>YOUR BIKES</h3>'; for (const r of fleet) h += btn({ nm: swatch(r.paint) + r.name, fx: whereIs(r), on: shop.id === r.id, car: true, act: () => { shop.id = r.id; shopT = 0; Trade.render(); } }); }
    const r = byId(shop.id) || fleet[0]; keep(r); const d = DEFS[r.kind], s = Bikes.derive(d, PARTS, buildOf(r)), l = loanFor(r), cost = fetchCost(r), can = n => n <= state.cash;
    h += spec(r.name, [['Power', Math.round(s.hp) + ' hp'], ['Weight', Math.round(s.kg) + ' kg'], ['Top speed', Math.round(s.top * 3.6) + ' km/h'], ['Condition', Math.round(r.cond) + '%'], ['Fuel', r.fuel.toFixed(1) + ' of ' + s.tank + ' L'], ['Ridden', (r.odo / 1000).toFixed(1) + ' km'], ['Where', whereIs(r)]].concat(l ? [['Owing', money(l.left)]] : []), '');
    if (!here(r)) return h + btn({ nm: 'Bring it here', px: money(cost), fx: 'Nugget sends the ute out for it.', can: can(cost), act: () => { pay(cost); if (r.at === 'rack') car.towF = null; shedIt(r); state.hour += 0.25; events.push({ fetchedBike: r.id, cost }); after('It is under the shelter.'); } });
    h += '<h3>WORK ON IT</h3>'; for (const [id, nm] of PARTS_TABS) h += btn({ nm, px: '', on: shop.part === id, car: true, act: () => { shop.part = id; Trade.render(); } });
    const part = (slot, set, note) => { for (const id of Object.keys(PARTS[slot])) { const p = PARTS[slot][id], is = r[slot] === id, px = p.price ? money(p.price) : 'free'; h += btn({ nm: p.name, px: is ? 'fitted' : px, fx: is ? p.fx : note(id, p), on: is, can: !is && can(p.price), act: () => fit(r, () => { r[slot] = id; }, p.price, p.name + ' on. ' + (set || '')) }); } };
    const w = (k, id) => Bikes.derive(d, PARTS, Object.assign(buildOf(r), { [k]: id }));
    if (shop.part === 'care') {
      h += '<h3>LOOK AFTER IT</h3>'; const L = s.tank - r.fuel, fc = Math.max(1, Math.round(L * tune.fuelPrice)), rep = Bikes.repairCost(d, r.cond, tune); if (r.at !== 'shed') h += btn({ nm: 'Leave it under the shelter', px: 'free', act: () => { if (r.at === 'rack') car.towF = null; shedIt(r); after('Under the shelter, out of the sun.'); } });
      if (L > 0.3) h += btn({ nm: 'Fill the tank', px: money(fc), fx: L.toFixed(1) + ' L', can: can(fc), act: () => fit(r, () => { r.fuel = s.tank; }, fc, 'Full tank.') }); if (rep) h += btn({ nm: 'Fix it up', px: money(rep), fx: 'Straight bars, new levers, fresh plastics.', can: can(rep), act: () => fit(r, () => { r.cond = 100; }, rep, 'Good as new.') });
      const v = Bikes.value(d, PARTS, r, tune); h += btn({ nm: 'Sell it to Nugget', px: money(v - Garage.payout(l)), fx: l ? money(v) + ', less the ' + money(Garage.payout(l)) + ' owing.' : '', two: true, act: () => sell(r) });
    } else if (shop.part === 'engine') { h += '<h3>ENGINE</h3>'; part('engine', '', (id, p) => Math.round(w('engine', id).hp) + ' hp. ' + p.fx); h += '<h3>GEARING</h3>'; part('gearing', '', (id, p) => Math.round(w('gearing', id).top * 3.6) + ' km/h flat out. ' + p.fx); }
    else if (shop.part === 'susp') {
      h += '<h3>FORK AND SHOCK</h3>'; part('susp', 'Set to your weight.', (id, p) => p.fx); const NM = ['very soft', 'soft', 'middle', 'firm', 'very firm']; h += '<h3>CLICKERS</h3>' + btn({ nm: 'Damping: ' + NM[r.clicks + 2], px: 'free', fx: 'Soft for bumps and whoops, firm for big jumps. Press for the next setting.', act: () => fit(r, () => { r.clicks = r.clicks >= 2 ? -2 : r.clicks + 1; }, 0, 'Clickers set ' + NM[(r.clicks >= 2 ? -2 : r.clicks + 1) + 2] + '.') });
    } else if (shop.part === 'tyres') { h += '<h3>TYRES</h3>'; part('tyres', '', (id, p) => p.fx); }
    else {
      h += '<h3>EXTRAS</h3>'; for (const id of Object.keys(PARTS.extras)) { const o = PARTS.extras[id], has = !!r.extras[id] || (id === 'light' && d.kind === 'Trail bike'); h += btn({ nm: o.name, px: has ? 'fitted' : money(o.price), fx: o.fx, on: has, can: !has && can(o.price), act: () => fit(r, () => { r.extras[id] = true; }, o.price, o.name + ' fitted.') }); }
      h += '<h3>PLASTICS</h3>'; for (const c of d.colours) if (c !== r.paint) h += btn({ nm: swatch(c) + 'This colour', px: money(tune.bikePaint), can: can(tune.bikePaint), act: () => fit(r, () => { r.paint = c; }, tune.bikePaint, 'New plastics, same scratches in the rider.') });
    }
    return h;
  }
  /** Where the shed's screen looks: the bike you are talking about. */
  function shopCam(dt) {
    shopT += dt; let q; if (shop.tab === 'new') q = Park.STANDS[Object.keys(DEFS).indexOf(shop.kind)]; else { const r = byId(shop.id) || fleet[0]; q = r && r.at !== 'rack' && here(r) ? r : r && r.at === 'rack' && here(r) ? Object.assign(rackSpot(), { yaw: Vehicle.yawOf(car) + Math.PI / 2 }) : Park.STANDS[1]; }
    look = { x: q.x, y: World.height(q.x, q.z), z: q.z }; const stored = shop.tab !== 'new', bay = stored ? STORE.findIndex(s => Math.hypot(s.x - q.x, s.z - q.z) < 0.6) : -1;   // under the shelter: look in between the posts, from whichever side is open
    return { x: q.x, z: q.z, y: look.y, a: q.yaw + (bay >= 0 ? (bay % 2 ? -0.66 : 0.66) + Math.sin(shopT * 0.25) * 0.08 : (stored ? -0.7 : 0.75) + Math.sin(shopT * 0.25) * 0.3), r: 3.5, up: 1.15, look: 0.62 };
  }
  let look = null, showDirty = true;

  // ---- What you see -------------------------------------------------------------------------------------------------------------------------------------------------
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), pts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let me = null, showG = null, rackG = null; const drawnMid = { x: 0, y: 0, z: 0 };
  const lookOf = (r, lo) => ({ paint: r.paint, num: r.num, tyres: r.tyres, engine: r.engine, susp: r.susp, extras: r.extras, lo });
  function rider(rig, shell, stripe) { if (!Chars.has(rig)) return null; const ch = Chars.make(rig); if (!ch) return null; scene3.add(ch.root); ch.root.visible = false; BikeKit.dress(ch, { shell, stripe }); return ch; }
  /** Once, with the world: the park, and what stands in it. */
  function init() { Park.init(LAPS.map(id => [id, C.comps[id].name.toUpperCase(), C.comps[id].sub])); loan = newLoan(); live(loan); stand(loan, 'park', loan.x, loan.z, loan.yaw); }
  /** A bike standing still as few meshes: { group }. */
  function stillOf(def, o) { const g = BikeKit.build(def, o); g.userData.pose({ cF: 0, cR: 0, sag: 0, parked: true, steer: 0.28 }); return Trade.bake(g); }
  function showroom() {   // the four for sale, as one set of meshes
    showDirty = false; if (showG) showG.removeFromParent(); const root = new THREE.Group(); Object.keys(DEFS).forEach((k, i) => { const s = Park.STANDS[i], d = DEFS[k], g = BikeKit.build(d, { paint: shop && shop.paint[k] || d.colours[0], num: [110, 23, 88, 45][i], tyres: d.tyres }); g.userData.pose({ cF: 0, cR: 0, sag: 0, parked: true, steer: -0.3 }); g.rotation.set(0, s.yaw, -0.03, 'YXZ'); g.position.set(s.x, World.height(s.x, s.z) + 0.01, s.z); root.add(g); });
    showG = Trade.bake(root); World.root.add(showG);
  }
  /**
   * A bike and its rider at p = { x, y (the ground under it), z, yaw, pitch, lean, hc, up (1 lying down), stand (0 sitting .. 1),
   * wt, steer, foot, bars } in the drawn frame.
   */
  function pose(g, ch, p, dt) {
    _q.setFromEuler(_e.set(-p.pitch, p.yaw, 0, 'YXZ')); _a.set(0, p.hc, 0).applyQuaternion(_q); g.quaternion.setFromEuler(_e.set(-p.pitch, p.yaw, -p.lean, 'YXZ')); if (p.up) { _b.set(0, 0.5 * p.scale, 0).applyQuaternion(g.quaternion); _a.lerp(_b, p.up); }
    g.position.set(p.x, p.y, p.z).sub(_a); g.updateMatrixWorld(true); if (!ch || p.up) return; const U = g.userData;
    U.seat.getWorldPosition(_b); U.stand.getWorldPosition(_c); _b.lerp(_c, p.stand); _c.set(0, p.wt < 0 ? 0.05 * p.wt : 0, p.wt < 0 ? 0.2 * p.wt : 0.12 * p.wt).applyQuaternion(g.quaternion); _b.add(_c);
    const gr = [U.grips[0].getWorldPosition(pts[0]), U.grips[1].getWorldPosition(pts[1])], pg = [U.pegs[0].getWorldPosition(pts[2]), U.pegs[1].getWorldPosition(pts[3])];
    if (p.foot > 0.02) { _c.set(0.36, 0.1, 0.02).applyQuaternion(_q); _c.add(_a.set(p.x, p.y, p.z)); _c.y = p.ground + 0.11; pg[0].lerp(_c, p.foot); }   // a boot down when it stops
    ch.root.visible = true; Chars.update(ch, dt); Chars.ride(ch, { q: g.quaternion, hips: _b, fold: 0.5 + 0.32 * p.stand + 0.14 * p.wt, twist: 0, look: p.steer * 0.45, grips: gr, pegs: pg, out: cl(p.lean * 1.7 * (1 - p.stand), -1, 1) });
  }
  /** Every frame, before the camera: alpha of the way through the step. */
  function draw(dt, alpha) {
    const px = state.onFoot ? person.x : car.pos.x, pz = state.onFoot ? person.z : car.pos.z, ox = World.origin.x, oz = World.origin.z; let built = false; Park.draw(dt, px, pz); drawCones();
    const nearShow = nearPark(px, pz, 400); if (nearShow && (!showG || showDirty)) { showroom(); built = true; } if (showG) showG.visible = nearShow;
    for (const r of all()) {   // standing about
      if (r === on || r.at === 'rack') { if (r.L && r.L.still && r === on) r.L.still.visible = false; continue; } const d = Math.hypot(r.x - px, r.z - pz), L = live(r); if (L.root) L.root.visible = false;
      if (!L.still && d < tune.bikeViewM && !built) { L.still = stillOf(DEFS[r.kind], lookOf(r)); World.root.add(L.still); L.stillAt = ''; built = true; } if (!L.still) continue; L.still.visible = d < tune.bikeViewM * 1.1;
      const at = r.x.toFixed(2) + r.z.toFixed(2) + r.yaw.toFixed(2); if (L.stillAt !== at) { L.stillAt = at; Bikes.place(L.b, r.x, r.z, r.yaw, gh); if (L.still.parent !== World.root) World.root.add(L.still); L.still.position.set(r.x, L.b.y - L.b.d.hc, r.z); L.still.rotation.set(-L.b.pitch, r.yaw, -0.14, 'YXZ'); }   // leant over on its stand
    }
    drawRack(built); drawMine(dt, alpha, ox, oz); drawLocals(dt, alpha, ox, oz, px, pz); lightUp(nightness(state.hour));
  }
  function drawRack() {
    const r = racked(), y = Marine.towing(); if (!r || y) { if (rackG) rackG.visible = false; if (r && r.L && r.L.still) r.L.still.visible = false; if (!r) return; }
    if (!rackG) { const k = BikeKit.Kit(), P = BikeKit.P, S = P('matte', '#1b1c1e'), Y = P('gloss', '#e8641f'); k.box(S, 1.95, 0.05, 0.16, 0, -0.03, 0).box(S, 1.95, 0.07, 0.02, 0, 0, 0.08).box(S, 1.95, 0.07, 0.02, 0, 0, -0.08).box(S, 0.06, 0.06, RACK_OUT + 0.1, 0, -0.05, RACK_OUT / 2).box(S, 0.05, 0.75, 0.05, 0, 0.33, 0.24, { rx: 0.12 }); for (const s of [1, -1]) { k.box(Y, 0.028, 0.86, 0.01, s * 0.34, 0.5, 0.12, { rz: s * 0.5, rx: 0.14 }); k.box(P('gloss', '#c8301f'), 0.12, 0.06, 0.03, s * 0.9, -0.03, -0.1); } rackG = k.mesh('rack'); }
    const L = live(r); if (!L.still) { L.still = stillOf(DEFS[r.kind], lookOf(r)); } if (rackG.parent !== rig.root) rig.root.add(rackG); if (L.still.parent !== rackG) { rackG.add(L.still); L.still.position.set(0, 0, 0); L.still.rotation.set(0, Math.PI / 2, 0); L.stillAt = 'rack'; }
    rackG.visible = L.still.visible = !y; rackAt(rackG.position);
  }
  function drawMine(dt, alpha, ox, oz) {
    if (!on) { if (me) me.root.visible = false; return; } const r = on, L = live(r), b = L.b; if (!L.root) { L.root = BikeKit.build(DEFS[r.kind], lookOf(r)); scene3.add(L.root); L.root.userData.gloves('#202328', '#2f6fb5'); } if (!me) me = rider('player', '#f0eee6', '#2f6fb5');
    const p = L.prev, k = p && scene === 'play' ? alpha : 1, a = p || b, X = { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), yaw: a.yaw + Bikes.wrap(b.yaw - a.yaw) * k, pitch: mix(a.pitch, b.pitch, k), lean: mix(a.lean, b.lean, k) }, v = Math.abs(b.vf || 0), U = L.root.userData;
    Object.assign(drawnMid, X); const ground = gh(X.x, X.z); L.root.visible = true; U.pose({ cF: b.cF, cR: b.cR, sag: b.d.sag, steer: b.steer * 0.55 * (1 - 0.82 * ss(2.5, 11, v)) - Math.sign(b.lean) * b.slide * 0.35, aF: b.aF, aR: b.aR, light: r.lights && hasLight(r) ? 1 : 0 });
    pose(L.root, me, { x: X.x - ox, y: X.y, z: X.z - oz, yaw: X.yaw, pitch: X.pitch, lean: X.lean, hc: b.d.hc, scale: b.def.scale, up: b.down ? Math.min(1, b.down.t * 4 + 0.05) : 0, stand: b.stand, wt: b.wt, steer: b.steer, foot: b.foot, ground }, dt);
    if (!me) return; if (b.down && body) lieDown(dt, ox, oz); me.root.visible = !(cam.bonnet && !b.down && scene === 'play' && Math.abs(orbit.yaw) < 0.01 && !orbit.dragging);
  }
  /** Thrown clear: rolling to a stop on your front, then up on your elbows. */
  function lieDown(dt, ox, oz) {
    const o = body, up = ss(tune.bikeDownSec - 0.9, tune.bikeDownSec, o.t) * 0.5, q = _q.setFromEuler(_e.set(o.tip * (1 - up * 0.45), o.yaw, -o.roll, 'YXZ')), at = (v, x, y, z) => v.set(x, y, z).applyQuaternion(q).add(_a), k = Math.min(1, o.t * 3);
    _a.set(o.x - ox, o.y + up * 0.3, o.z - oz); me.root.visible = true; Chars.update(me, dt);
    Chars.ride(me, { q: q.clone(), hips: _a.clone(), fold: 0.12 + 0.3 * (1 - k), twist: 0.15 * k, look: 0.5 * k, grips: [at(pts[0], mix(0.35, 0.42, k), mix(0.35, 0.62, k), 0.3 * (1 - k) + 0.12), at(pts[1], -mix(0.35, 0.3, k), mix(0.35, 0.25, k), 0.3 * (1 - k) + 0.16)], pegs: [at(pts[2], 0.17, mix(-0.6, -0.86, k), mix(0.1, 0.03, k)), at(pts[3], -0.26, mix(-0.55, -0.8, k), mix(0.22, 0.05, k))], out: 0 });
  }
  function drawLocals(dt, alpha, ox, oz, px, pz) {
    const L = race ? race.locals : prac; let one = false; for (const A of pool.values()) A.used = 0;
    for (const l of L) {
      const A = l.A, R = l.R, p = l.prev, k = p && scene === 'play' ? alpha : 1, s = p ? mix(p.s, R.s, k) : R.s, lat = p ? mix(p.lat, R.lat, k) : R.lat, q = Mx.point(MX, s, lat); l.x = q.x; l.z = q.z; A.used = 1; const d = Math.hypot(q.x - px, q.z - pz);
      if (!A.g && !one && d < 320) { one = true; A.g = BikeKit.build(DEFS[A.s.bike], { paint: A.s.shell, num: A.s.num, tyres: 'soft', lo: true }); A.g.userData.gloves('#1d1f22', A.s.shell); scene3.add(A.g); A.ch = rider(A.s.rig, A.s.shell, '#f0eee6'); } if (!A.g) continue;
      const vis = d < 420; A.g.visible = vis; if (A.ch) A.ch.root.visible = vis; if (!vis) continue; const def = DEFS[A.s.bike], g0 = Mx.level(MX, s), y = p ? mix(p.y, R.y, k) : R.y, h = gh(q.x, q.z), drawY = R.air ? Math.max(h, y + (h - g0) * 0.5) : h, U = A.g.userData, rough = R.air ? 1 : Math.min(1, Math.abs(R.pitch) * 3);
      A.stand = (A.stand || 0) + ((Math.abs(R.lean) < 0.4 && R.v > 3 ? Math.max(rough, 0.25) : 0) - (A.stand || 0)) * Math.min(1, dt * 5); A.spin = (A.spin || 0) + R.v / (def.r) * dt; const sq = R.air ? 0 : def.travel * (0.34 + 0.35 * Math.min(1, Math.max(0, R.land || 0) / 7)); if (R.land) R.land *= Math.exp(-dt * 6);
      U.pose({ cF: sq, cR: sq, sag: def.travel * 0.34, steer: R.go ? -R.lean * 0.08 : 0, aF: A.spin, aR: A.spin }); pose(A.g, d < 160 ? A.ch : A.ch, { x: q.x - ox, y: drawY + def.hc, z: q.z - oz, yaw: q.yaw + Math.atan2(R.lat - (p ? p.lat : R.lat), Math.max(0.05, R.v / 60)) * 0.6, pitch: p ? mix(p.pitch, R.pitch, k) : R.pitch, lean: p ? mix(p.lean, R.lean, k) : R.lean, hc: def.hc, scale: def.scale, up: 0, stand: A.stand, wt: 0, steer: cl(R.lean, -1, 1), foot: R.go ? 0 : 1, ground: h }, dt);
    }
    for (const A of pool.values()) if (!A.used && A.g) { A.g.visible = false; if (A.ch) A.ch.root.visible = false; }
  }
  /** After dark one of the wagon's two headlight beams rides on the bike instead, so the scene never has more lights in it. */
  function lightUp(night) {
    const want = on && on.lights && hasLight(on) && night > 0.02 && live(on).root ? on.L.root : null, q = (rig.beams || [])[0]; if (!q) return;
    if (want) { if (q.s.parent !== want) want.add(q.s, q.tgt); q.bike = 1; q.s.position.set(0, 1.0 * on.L.b.def.scale, 0.75); q.tgt.position.set(0, -1.7, 22); q.s.angle = 0.52; q.s.intensity = tune.bikeLight * night; }
    else if (q.bike) { q.bike = 0; rig.bodyG.add(q.s, q.tgt); q.s.angle = 0.42; rig.key = ''; fitRig(); }
  }
  /** The camera in the saddle: low behind the bike, or through the helmet. Returns false when you are not on one. */
  function camera_(dt, ox, oz) {
    if (!on || !live(on).root) return false; const b = on.L.b, X = drawnMid, sp = Math.min(1, b.v / 28), jolt = shook * 0.05;
    if (cam.bonnet && !b.down && !orbit.dragging && Math.abs(orbit.yaw) < 0.01) {
      const g = on.L.root; on.L.root.userData.eye.getWorldPosition(camera.position); camera.position.y += (wxRand() - 0.5) * jolt; _q.setFromEuler(_e.set(-X.pitch * 0.55, X.yaw + b.steer * 0.12, -X.lean * 0.6, 'YXZ')); _a.set(0, -0.2, 1).applyQuaternion(_q); camera.up.set(0, 1, 0).applyQuaternion(_q); camera.lookAt(_b.copy(camera.position).add(_a)); camera.up.set(0, 1, 0); fov(74 + 8 * sp); cam.init = false; return true;
    }
    const face = b.down ? X.yaw : b.v > 3 ? Math.atan2(b.vx, b.vz) : X.yaw, want = X.yaw + Bikes.wrap(face - X.yaw) * 0.6; if (!cam.init) { cam.byaw = want; cam.roll = 0; } cam.byaw += Bikes.wrap(want - cam.byaw) * (1 - Math.exp(-dt * tune.bikeCamLag * 0.55));
    const off = b.down && body, apart = off ? Math.hypot(body.x - X.x, body.z - X.z) : 0; cam.fell = cam.init && cam.fell ? cam.fell + ((off ? 1 : 0) - cam.fell) * (1 - Math.exp(-dt * 5)) : off ? 0.02 : 0; if (cam.fell < 0.01 && !off) cam.fell = 0;   // a fall: draw back until bike and rider are both in the picture
    const fk = cam.fell, yaw = cam.byaw + orbit.yaw, r = tune.bikeCamDist * (innerWidth < innerHeight ? 1.35 : 1) + 1.1 * sp + fk * (1.2 + apart * 0.8), tx = X.x - ox + (off ? (body.x - X.x) * 0.5 * fk : 0), tz = X.z - oz + (off ? (body.z - X.z) * 0.5 * fk : 0), ty = X.y, up = tune.bikeCamHeight - 0.62 + orbit.pitch * 4 + fk * (0.5 + apart * 0.18); _c.set(tx - Math.sin(yaw) * r * Math.cos(orbit.pitch), ty + up, tz - Math.cos(yaw) * r * Math.cos(orbit.pitch)); const g = gh(_c.x + ox, _c.z + oz) + 0.55; if (_c.y < g) _c.y = g;
    if (!cam.init) { cam.pos.copy(_c); cam.init = true; cam.pos.lag = 0; } const f = 1 - Math.exp(-dt * tune.bikeCamLag * (1 + sp)); cam.pos.x += (_c.x - cam.pos.x) * (1 - Math.exp(-dt * 26)); cam.pos.z += (_c.z - cam.pos.z) * (1 - Math.exp(-dt * 26)); cam.pos.y += (_c.y - cam.pos.y) * f; if (cam.pos.y < g - 0.1) cam.pos.y = g - 0.1;
    camera.position.copy(cam.pos); camera.position.y += (wxRand() - 0.5) * jolt; cam.roll += (X.lean * tune.bikeCamTilt * (b.down ? 0 : 1) - cam.roll) * (1 - Math.exp(-dt * 5)); camera.up.set(Math.cos(yaw) * Math.sin(cam.roll), Math.cos(cam.roll), -Math.sin(yaw) * Math.sin(cam.roll)); const fwd = 1.8 * (1 - fk); _b.set(tx + Math.sin(yaw) * fwd, ty + 0.32 - 0.2 * fk, tz + Math.cos(yaw) * fwd); camera.lookAt(_b); camera.up.set(0, 1, 0); fov(58 + 14 * sp);
    if (!orbit.dragging) { orbit.idle += dt; if (orbit.idle > 1.6) { orbit.yaw *= 1 - Math.min(1, dt * 2); orbit.pitch *= 1 - Math.min(1, dt * 2); } } orbit.yaw -= pad.ox * dt * 2; orbit.pitch = cl(orbit.pitch + pad.oy * dt, -0.25, 0.9); if (pad.ox || pad.oy) orbit.idle = 0; return true;
  }
  function fov(f) { if (Math.abs(camera.fov - f) > 0.1) { camera.fov = f; camera.updateProjectionMatrix(); } }

  // ---- The dials, the words -----------------------------------------------------------------------------------------------------------------------------------------------
  /** The gauges bottom left while you ride: revs round the dial, fuel and condition beside it. */
  function dash(g, W) {
    const r = on, b = live(r).b, cx = 74, cy = 76, R = 58, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, max = Math.ceil(b.def.redline / 1000 + 0.6) * 1000, at = v => a0 + (a1 - a0) * cl(v / max, 0, 1); g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    g.strokeStyle = 'rgba(255,90,60,0.6)'; g.beginPath(); g.arc(cx, cy, R, at(b.def.redline), a1); g.stroke(); const ak = at(b.rpm), gr = g.createLinearGradient(cx - R, 0, cx + R, 0); gr.addColorStop(0, '#b8711c'); gr.addColorStop(1, '#f0b25a'); g.strokeStyle = gr; g.beginPath(); g.arc(cx, cy, R, a0, Math.max(a0 + 0.01, ak)); g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,0.45)'; for (let k = 0; k <= max; k += 2000) { const a = at(k); g.beginPath(); g.moveTo(cx + Math.cos(a) * (R - 12), cy + Math.sin(a) * (R - 12)); g.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); g.stroke(); }
    g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx + Math.cos(ak) * 20, cy + Math.sin(ak) * 20); g.lineTo(cx + Math.cos(ak) * (R - 4), cy + Math.sin(ak) * (R - 4)); g.stroke();
    const bar = (y, label, val, f, low) => { g.font = '600 9.5px system-ui, sans-serif'; g.fillStyle = 'rgba(185,178,166,0.95)'; g.textAlign = 'left'; g.fillText(label, 152, y - 5); g.font = '600 11px system-ui, sans-serif'; g.fillStyle = low ? '#ffb4a0' : '#f2ede4'; g.textAlign = 'right'; g.fillText(val, W - 14, y - 4); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(152, y, W - 166, 4); g.fillStyle = low ? '#ff6b4a' : '#d9902f'; g.fillRect(152, y, (W - 166) * cl(f, 0, 1), 4); };
    bar(112, 'FUEL', b.fuel.toFixed(1) + ' L', b.fuel / b.d.tank, b.fuel / b.d.tank < 0.12); bar(134, 'BIKE', Math.round(r.cond) + '%', r.cond / 100, r.cond < 40);
  }
  const speed = () => Math.round(live(on).b.kmh), gear = () => { const b = live(on).b; return b.down ? 'off' : b.air > 0.15 ? 'air' : b.v < 0.5 && b.thr < 0.05 ? 'N' : 'gear ' + (b.gear + 1); };
  function chips(c) { const b = live(on).b, f = b.fuel / b.d.tank, sf = SURF[b.surf] || SURF.dirt; c(sf.name + (env.wet > 0.5 ? ', wet' : env.wet > 0.15 ? ', damp' : '')); if (f < 0.12) c('Low fuel', f < 0.05 ? 'warn' : 'amber'); if (on.cond < 60) c('Bike ' + Math.round(on.cond) + '%', on.cond < 30 ? 'warn' : 'amber'); }
  function goal() {
    const b = live(on).b; if (b.down) return 'Dust yourself off.'; if (b.fuel <= 0) return 'Out of fuel: press K and a mate brings you both back to the ' + ride() + '.';
    if (race) return race.run.phase === 'done' ? 'Good racing. Ride back to the gate for another go.' : race.run.cut ? 'Off the track: get back on where you left it, or press R.' : race.run.phase === 'race' ? 'Slow before the corner, then hard on the gas out of it.' : 'Hold the throttle. When the gate drops, go!'; if (fly && fly.run.cut) return 'Off the track: get back on where you left it, or press R.';
    const id = Quests.tracked, st = id && Quests.defs[id].dirt && Quests.stepOf(id); if (st) return st.text; if (nearPark(b.x, b.z)) return 'Cross the chequered line for a timed lap, or stop at the start gate for a race.';
    return 'Out for a ride. Stand on the pegs, look well ahead. K brings you back to the ' + ride() + '.';
  }
  const hints = k => (hintT < 60 || (seen.fell || 0) < 3 ? k('W S', 'gas, brake') + k('A D', 'steer') + k('Space', 'lean back') : '') + (fly && fly.run.cut || race && race.run.cut ? k('R', 'back on track') : '') + k('C', 'view') + k('K', 'home') + k('Esc', 'menu');
  /** The lap clock for the comp panel: { name, clock, cls, line }, or null. */
  function hud() {
    if (!on) return null; if (race) { const X = race, run = X.run, of = X.locals.length + 1; if (run.phase === 'done') return { name: X.cp.name, clock: ordinal(X.place), cls: X.place <= 3 ? 'go' : 'bad', line: run.result && run.result.time ? Comps.clock(run.result.time) + ' . best lap ' + Comps.clock(run.result.best) : 'Out of time' }; if (run.phase !== 'race') return { name: X.cp.name, clock: 'READY', cls: 'bad', line: 'Watch the gate' }; return { name: X.cp.name, clock: ordinal(X.place), cls: run.t < 1.2 ? 'go' : '', line: run.cut ? 'Off the track' : 'Lap ' + Math.min(X.n, run.lap + 1) + ' of ' + X.n + ' . ' + Comps.clock(Math.max(0, run.t)) }; }
    if (!fly || comp.run && comp.run.phase !== 'idle') return null; const id = classOf(fly.name, on); if (!id) return null; const best = boards[id] && boards[id].mine, bt = best ? 'Best ' + Comps.score(best, 'lap') : 'No time yet', run = fly.run, last = run.laps.length ? run.laps[run.laps.length - 1] : 0;
    if (run.phase === 'out') return fly.name === 'spinifex' && fly.m < 8 ? null : { name: C.comps[id].name, clock: 'WARM-UP', cls: '', line: 'Clock starts at the ' + (fly.name === 'spinifex' ? 'sign' : 'chequered line') }; if (last && run.lapT < 3.5) return { name: C.comps[id].name, clock: Comps.clock(last), cls: 'go', line: bt }; return { name: C.comps[id].name, clock: Comps.clock(run.lapT), cls: run.cut ? 'bad' : '', line: run.cut ? 'Off the track' : bt };
  }
  /** Your bike's state for the pause menu, as [label, value, level] rows. */
  function rows() { const r = on, b = live(r).b, f = b.fuel / b.d.tank, lv = (v, a, w) => (v < w ? 'warn' : v < a ? 'amber' : ''); return [['Fuel', b.fuel.toFixed(1) + ' of ' + b.d.tank + ' L', lv(f, 0.2, 0.08)], ['Condition', Math.round(r.cond) + '%', lv(r.cond, 70, 30)], ['Engine', PARTS.engine[r.engine].name + ', ' + Math.round(b.d.hp) + ' hp', ''], ['Suspension', PARTS.susp[r.susp].name, ''], ['Tyres', PARTS.tyres[r.tyres].name, ''], ['Ground', (SURF[b.surf] || SURF.dirt).name, ''], ['Longest jump', seen.jump ? seen.jump.toFixed(1) + ' m' : 'none yet', '']]; }
  /** What the phone's buttons need to know. */
  const phone = () => { if (!on) return null; const b = live(on).b; return { slow: b.v < 1.5, lights: !!on.lights, lamp: hasLight(on), cut: !!(race && race.run.cut || fly && fly.run.cut), dry: b.fuel <= 0, soft: !!(SURF[b.surf] || SURF.dirt).soft, climb: !!(comp.run && comp.run.phase !== 'idle' && comp.run.phase !== 'done') }; };
  /** What the ears need: { hz (firing), rpm 0..1, thr, two (a two-stroke), run, near 0..1 (another bike), nearHz }. */
  function noise() {
    const L = race ? race.locals : prac, px = where().x, pz = where().z; let nd = 1e9, n = null; for (const l of L) if (l.x !== undefined) { const d = Math.hypot(l.x - px, l.z - pz); if (d < nd) { nd = d; n = l; } } const near = n ? Math.pow(cl(1 - nd / tune.mxHearM, 0, 1), 1.6) : 0; if (!on && near <= 0) return null;
    const b = on ? live(on).b : null, d = n && DEFS[n.s.bike], rpmN = n ? cl(2600 + (n.R.v % 9) / 9 * d.redline * 0.62, 0, d.redline) : 0; return { run: b && b.fuel > 0 && !b.down ? 1 : 0, hz: b ? b.rpm / 60 / (b.def.stroke === 2 ? 1 : 2) : 30, rpm: b ? b.rpm / b.def.redline : 0, thr: b ? b.thr : 0, big: b ? cl(b.def.cc / 450, 0.25, 1) : 0, near, nearHz: n ? rpmN / 60 / (d.stroke === 2 ? 1 : 2) : 30 };
  }
  /** What the sun's shadow box should sit over: your bike, or the one you are looking at in the shed. */
  const subject = () => (on ? drawnMid : scene === 'deal' && Trade.deal && Trade.deal.kind === 'dirt' ? look : null);

  // ---- Jobs, maps, saving ------------------------------------------------------------------------------------------------------------------------------------------------------
  /** Places a job can point at. */
  function place(key) {
    const ahead = (name, T, s0) => { if (on && fly && fly.name === name && fly.run.u !== null && !fly.round) { const q = Mx.point(T, fly.run.u + 24, 0); return { x: q.x, z: q.z, r: 6, name: 'the track' }; } const q = Mx.point(T, s0, 0); return { x: q.x, z: q.z, r: 8, name: name === 'spinifex' ? 'the trail' : 'the start line' }; };
    if (key === 'loanBike') return { x: loan.x, z: loan.z, r: 3, name: 'the Joey 110' }; if (key === 'cone') { const c = nextCone() || { x: 852, z: 446 }; return { x: c.x, z: c.z, r: 2.5, name: 'the next cone' }; }
    if (key === 'mxLap') return ahead('pindanMx', MX, 4); if (key === 'trailLap') return ahead('spinifex', TR, 20); if (key === 'spinifex') { const q = Mx.point(TR, 0, 0); return { x: q.x, z: q.z, r: 12, name: 'the Spinifex Loop' }; } if (key === 'mxGate') { const q = Park.slot(0, 2); return { x: q.x, z: q.z, r: 6, name: 'the start gate' }; } return null;
  }
  const tests = { conesDone: () => seen.coning === 1 && (seen.cones || 0) >= CONES.length, hasBike: () => fleet.length > 0 };
  const pins = () => all().filter(r => r !== on && r.at !== 'rack' && !r.loan).map(r => ({ x: r.x, z: r.z, col: '#ffb347', name: r.name }));
  /** The two circuits drawn on a map: fx, fz turn metres into its pixels. */
  function trace(g, fx, fz, w) { for (const T of [MX, TR]) { g.strokeStyle = T.flat ? 'rgba(255,190,120,0.75)' : 'rgba(255,150,70,0.95)'; g.lineWidth = T.flat ? w * 0.7 : w; g.beginPath(); for (let i = 0; i <= T.n; i += T.flat ? 4 : 8) { const k = i % T.n; i ? g.lineTo(fx(T.x[k]), fz(T.z[k])) : g.moveTo(fx(T.x[k]), fz(T.z[k])); } g.closePath(); g.stroke(); } }
  const num = Number.isFinite;
  function save_() { const pick = r => { const o = {}; for (const k of FIELDS) o[k] = r[k]; return o; }; for (const r of all()) keep(r); return { v: 1, seq, bikes: fleet.map(pick), loan: pick(loan), on: on ? on.id : null, prize, seen: { first: seen.first, park: seen.park, cones: seen.cones, coning: seen.coning, jump: seen.jump, wheelie: seen.wheelie, fell: seen.fell } }; }
  /** A bike from a save, or null when it does not make sense. */
  function check(o) {
    if (!o || !DEFS[o.kind] || !num(o.id) || !num(o.x) || !num(o.z) || !['park', 'shed', 'rack'].includes(o.at)) return null; const d = DEFS[o.kind], r = newRec(o.kind, { id: o.id, at: o.at, x: o.x, z: o.z, yaw: num(o.yaw) ? o.yaw : 0 });
    for (const k of ['engine', 'susp', 'tyres', 'gearing']) if (PARTS[k][o[k]]) r[k] = o[k]; r.clicks = num(o.clicks) ? cl(Math.round(o.clicks), -2, 2) : 0; for (const k of Object.keys(PARTS.extras)) if (o.extras && o.extras[k]) r.extras[k] = true; if (d.colours.includes(o.paint)) r.paint = o.paint; if (num(o.num)) r.num = cl(Math.round(o.num), 1, 999); if (num(o.odo) && o.odo >= 0) r.odo = o.odo;
    r.cond = num(o.cond) ? cl(o.cond, 5, 100) : 100; r.fuel = num(o.fuel) ? cl(o.fuel, 0, Bikes.derive(d, PARTS, buildOf(r)).tank) : d.tank; return r;
  }
  function load_(o) {
    reset(); const loans = () => { Trade.G.loans = Trade.G.loans.filter(l => !l.on.startsWith('bike:') || (byId(+l.on.slice(5)) && +l.on.slice(5) > 0)); }; if (!o || typeof o !== 'object') { loans(); return; }
    for (const q of Array.isArray(o.bikes) ? o.bikes.slice(0, MAX_FLEET) : []) { const r = check(q); if (!r || r.id < 1 || byId(r.id) || (r.at === 'rack' && racked())) continue; fleet.push(r); live(r); if (r.at === 'shed') shedIt(r); else stand(r, r.at, r.x, r.z, r.yaw); }
    seq = Math.max(num(o.seq) ? o.seq : 1, 1, ...fleet.map(r => r.id + 1)); const l = check(o.loan); if (l && l.kind === 'joey' && l.at === 'park') stand(loan, 'park', l.x, l.z, l.yaw); if (o.seen && typeof o.seen === 'object') for (const k of ['first', 'park', 'cones', 'coning', 'jump', 'wheelie', 'fell']) if (num(o.seen[k])) seen[k] = o.seen[k]; if (o.prize && typeof o.prize === 'object') for (const id of LAPS) if (num(o.prize[id])) prize[id] = o.prize[id]; loans(); if (num(o.on) && byId(o.on) && byId(o.on).at === 'park') mount(byId(o.on));
  }

  return { init, reset, step, draw, camera: camera_, rideContext, footContext, carContext, keys, open, mount, getOff, unload, startRace, startCones, dash, speed, gear, chips, goal, hints, hud, rows, phone, noise, subject, place, tests, pins, trace, save: save_, load: load_, sleep: bringHome, rigText, ground: gh,
    toggleLights() { if (!hasLight(on)) { msg('No headlight on this bike. They fit one at the shed.', '', 4); return; } on.lights = on.lights ? 0 : 1; },
    get on() { return on; }, get bike() { return on ? live(on).b : null; }, get fleet() { return fleet; }, get loan() { return loan; }, get race() { return race; }, get fly() { return fly; }, get prac() { return prac; }, get seen() { return seen; }, get racked() { return racked(); }, get shop() { return shop; }, live, STORE, CONES };
})();
if (typeof window !== 'undefined') window.Dirt = Dirt;
