// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// motorsport.js: a day out at Pindan Motorsport Ground, in whatever you drive. The drag strip and the local in the other lane;
// the mud pit, the mud on your doors and Nev's tractor; the 4WD trial and its pegs; the Butte Dash against three locals; the day's
// meet, the Pindan Shield and the journal's page of boards. comps.js has the rules, sport.js the ground, sportkit.js draws the
// place, mx.js drives the locals round. Uses the game's globals when called. A new event is a new entry in CATALOGUE.comps, and
// it joins the Shield by being named in CATALOGUE.shield.
const Motor = (() => {
  'use strict';
  const C = CATALOGUE, SP = World.SP, S = SP.strip, B = SP.bog, TRY = SP.trial, RACE = SP.race, QUARTER = Comps.course(World.COURSES.quarter), DASH = 'butteDash';
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const money = n => '$' + Math.round(n).toLocaleString('en-AU'), num = Number.isFinite, best = id => (boards[id] ? boards[id].mine : null), kmh = () => Math.abs(car.kmh);
  const inBox = (T, x, z, m = 0) => x > T.box.x0 - m && x < T.box.x1 + m && z > T.box.z0 - m && z < T.box.z1 + m;
  /** At the wheel of your own vehicle, not on foot, on a bike or at sea. */
  const driving = () => !state.onFoot && !Dirt.on && !Marine.on;
  let prize = {}, seen = {}, open = '', here = false;   // prize: the day each prize was last paid; open: the board opened on the journal's page
  const tmp = {}, front = { x: 0, z: 0 };
  /** Your front axle: what breaks the beam at a start line. */
  function axle() { const y = Vehicle.yawOf(car), f = car.d.v.wheelbase / 2; front.x = car.pos.x + Math.sin(y) * f; front.z = car.pos.z + Math.cos(y) * f; return front; }
  /** Puts your vehicle down somewhere on the ground, stopped, facing yaw. */
  function put(x, z, yaw) { Vehicle.place(car, x, z, yaw); car.bogT = 0; car.bogged = false; cam.init = false; orbit.yaw = 0; }

  // ---- What the locals turn up in ------------------------------------------------------------------------------------------------------
  const pool = new Map(), SPOTS = { Smithy: [758.5, 131.5, 2.2], Dazza: [783.5, 137.5, -1.9], Jacko: [788, 131.6, -1.8], Kev: [790.4, 125.4, -1.7] };   // where the regulars park in the pits
  /** A local's rig: { name, g, wheels, r (the tyre's radius), half (m, middle to nose), cols, on }. Drawn once and kept. */
  function actor(name) {
    const d = C.sportRigs[name], key = d.v === 'brumby' ? !!models.brumby_body : d.draw === 'van' ? !!models.campervan : true; let A = pool.get(name); if (A && A.key === key) return A; if (A) { A.g.removeFromParent(); clear(A); }
    const g = new THREE.Group(); A = { name, key, g, wheels: [], r: 0.39, half: 2.4, spin: 0, cols: [], on: false, x: 0, z: 0, y: 0, yaw: 0, pitch: 0, roll: 0 };
    if (d.draw === 'van') g.add(vanModel()); else if (d.draw === 'buggy') { const b = SportKit.buggy(); g.add(b.g); A.wheels = b.wheels; A.r = 0.46; A.half = 1.9; } else if (d.v) {
      const c = Vehicle.create(Object.assign(Vehicle.newBuild(d.v, d.paint), { tyres: d.tyres || 'at31', lift: !!d.lift, snorkel: !!d.snorkel }), 0, 0, 0), R = Vehicle.buildRig(c, { body: models.brumby_body, wheel: models.wheel_at }, { cheap: true });
      c.pos.set(0, 0, 0); c.prevPos.set(0, 0, 0); Vehicle.syncRig(R, { x: 0, z: 0 }, 1); R.root.position.set(0, c.d.cgH, 0); if (R.driver) R.driver.visible = true; if (d.v === 'brumby') for (const m of R.bodyMats) if (m.color && !m.map) m.color.set(d.paint); else if (m.color) m.color.lerp(new THREE.Color(d.paint), 0.85);
      g.add(R.root); A.wheels = R.wheels.map(w => w.spin); A.r = c.d.t.radius; A.half = c.d.v.dims.length / 2;
    }
    const lamps = []; g.traverse(o => { if (o.isLight) lamps.push(o); else if (o.isMesh && d.draw === 'van') o.castShadow = true; }); for (const l of lamps) l.parent.remove(l);   // no beams: the scene's lights stay as they were
    g.visible = false; World.root.add(g); pool.set(name, A); return A;
  }
  /** Something solid to run into, front and back, that knows how fast it is going. */
  function solidify(A, want) { if (want === A.cols.length > 0) return; if (!want) { clear(A); return; } for (let i = 0; i < 2; i++) { const c = { x: A.x, z: A.z, r: 1.02, kind: 'truck', vx: 0, vz: 0 }; A.cols.push(c); extraColliders.push(c); } }
  function clear(A) { for (const c of A.cols) { const i = extraColliders.indexOf(c); if (i >= 0) extraColliders.splice(i, 1); } A.cols.length = 0; }
  /** Moves a rig: v (m/s) along yaw turns its wheels and is what you feel if you hit it. */
  function move(A, x, z, yaw, v, dt, y) {
    A.x = x; A.z = z; A.yaw = yaw; A.v = v; A.y = y === undefined ? null : y; A.spin += v / A.r * dt; A.on = true; solidify(A, true); const fx = Math.sin(yaw), fz = Math.cos(yaw), o = A.half - 1.05; A.cols.forEach((c, i) => { const s = i ? -o : o; c.x = x + fx * s; c.z = z + fz * s; c.vx = fx * v; c.vz = fz * v; });
  }
  function hide(A) { A.on = false; A.g.visible = false; clear(A); }
  function pose(A, dt) {
    if (!A.on) { A.g.visible = false; return; } A.g.visible = true; const fx = Math.sin(A.yaw), fz = Math.cos(A.yaw), h = World.height, L = 1.35, w = 0.75, f = h(A.x + fx * L, A.z + fz * L), b = h(A.x - fx * L, A.z - fz * L), l = h(A.x + fz * w, A.z - fx * w), r = h(A.x - fz * w, A.z + fx * w), air = A.y === null ? 0 : Math.max(0, A.y - h(A.x, A.z));
    const k = Math.min(1, dt * (air > 0.1 ? 2.5 : 14)); A.pitch += (Math.atan2(f - b, 2 * L) + (A.squat || 0) - A.pitch) * k; A.roll += (Math.atan2(l - r, 2 * w) + (A.sway || 0) - A.roll) * k;
    A.g.position.set(A.x, (f + b + l + r) / 4 + air, A.z); A.g.rotation.set(-A.pitch, A.yaw, A.roll, 'YXZ'); for (const q of A.wheels) q.rotation.x = A.spin;
  }
  const busy = new Set();   // the rigs out on a track this step
  /** The regulars' rigs in the pits, when they are not out on a track. */
  function pitted() {
    const show = here && profileName !== 'LOW' ? 1 : 0; for (const n of Object.keys(SPOTS)) { if (busy.has(n)) continue; const [x, z, yaw] = SPOTS[n]; if (!show) { const A = pool.get(n); if (A && A.on) hide(A); continue; } const A = actor(n); if (!A.on || A.x !== x) { A.squat = A.sway = 0; move(A, x, z, yaw, 0, 0); } }
  }

  // ---- Boards, prizes and the Shield --------------------------------------------------------------------------------------------------------
  /** Today's meet: the board whose prizes are up for grabs. */
  const meet = () => Comps.today(state.day - 1, C.shield), shield = () => Comps.shield(C.shield.map(id => ({ locals: C.comps[id].locals, mine: best(id) })));
  /** Prize money when e is good enough for the first three at today's meet. Paid once a day, for the best place so far. Returns the words. */
  function meetPay(id, e) {
    if (id !== meet()) return ''; const p = Comps.placeAmong(e, C.comps[id].locals), had = prize.meet === state.day ? prize.meetAt : 9; if (p > 3 || p >= had) return ''; const due = Math.round(tune['meetPrize' + p] - (had <= 3 ? tune['meetPrize' + had] : 0)); prize.meet = state.day; prize.meetAt = p; state.cash += due; events.push({ meet: id, place: p, pay: due });
    return " Good enough for " + ordinal(p) + " at today's meet: " + money(due) + '.';
  }
  /** A result on to its board, with whatever it earns. entry: { ok, time } or { ok: false, frac }. Returns { p (comps.js post), text }. */
  function post(id, r) {
    const cp = C.comps[id], b = boards[id] || (boards[id] = { mine: null }), top = shieldWon(), p = Comps.post(b, r, rigText(), cp.locals); let t = p.improved ? ' ' + ordinal(p.rank) + ' on the board.' : ' Your best is still ' + Comps.score(b.mine, cp.kind) + '.';
    if (p.firstFinish && cp.first) { const cash = Math.round(tune[cp.first.cash]); state.cash += cash; addRep(cp.first.rep); t += ' First one on the board: ' + money(cash) + '.'; }
    if (p.record && !flags['record_' + id]) { flags['record_' + id] = 1; addRep(tune[cp.record.rep]); t += ' Best on the board: ' + cp.record.title + '! +' + tune[cp.record.rep] + ' reputation.'; }
    t += meetPay(id, r.ok ? { time: r.time } : { frac: r.frac }) + shieldText(top); World.drawCompBoard(id, boardRows(id)); return { p, text: t };
  }
  const shieldWon = () => { const q = shield()[0]; return !!(q && q.me); };
  /** Said once, the day you go top of the Shield. */
  function shieldText(before) { if (before || !shieldWon() || flags.shield) return ''; flags.shield = 1; addRep(tune.repSportWin * 2); events.push({ shield: 1 }); return ' That puts you on top of the Pindan Shield!'; }
  /** For the jobs: a go at one, and getting to the end of it. */
  const told = (id, ok) => { Quests.note({ ev: 'comp', id, what: 'run' }); if (ok) Quests.note({ ev: 'comp', id, what: 'finish' }); };

  // ---- The drag strip ---------------------------------------------------------------------------------------------------------------------------------
  // the other lane: mate is the local on the board you are up against, k how far they have come from their spot by the barrier to the line (0..1)
  const drag = { run: Comps.dragCreate(), mate: null, k: 0, lane: 1, t: 0, u: 0, v: 0, et: 0, rt: 0, off: false, told: false, last: null };
  const strip = (x, z) => ({ u: SP.U(S, x, z), v: SP.V(S, x, z) }), REST = { u: -38, v: S.hw + 3.2 };
  const dragRules = () => ({ stageM: tune.dragStageM, stageKmh: tune.compStageKmh, holdSec: drag.k >= 1 ? tune.dragHoldSec : 1e9, amberSec: tune.dragAmberSec, rollM: tune.dragRollM, stallKmh: tune.compStallKmh, stallSec: tune.compStallSec + 1, maxSec: tune.dragMaxSec, coolSec: tune.compCoolSec + 4 });
  function mateRest() { const m = Comps.rival(C.comps.quarter.locals, best('quarter')); if (drag.mate && drag.mate !== m) { const A = pool.get(drag.mate.name); if (A) hide(A); } drag.mate = m; Object.assign(drag, { k: 0, t: 0, off: false, u: REST.u, v: 0 }); }
  /** Where the other lane's rig is: rolling up to the line, or on its way down the strip. */
  function mateStep(dt) {
    const A = actor(drag.mate.name), want = S.lanes[drag.lane]; busy.add(drag.mate.name); let u, v, yaw = S.yaw, sp;
    if (drag.off) { const q = Comps.dragAt(drag.et, S.len, drag.t - drag.rt); u = q.u; sp = q.v; v = want; A.squat = drag.t > drag.rt && q.u < S.len ? 0.035 * Math.exp(-q.u / 60) : q.u >= S.len && q.v > 1 ? -0.03 : 0; }
    else { const t = drag.k, e = t * t * (3 - 2 * t); u = mix(REST.u, -0.4, e); v = mix(REST.v, want, ss(0.05, 0.62, t)); sp = t > 0 && t < 1 ? 6 * t * (1 - t) * (-0.4 - REST.u) / 7 : 0; const e2 = ss(0.05, 0.62, t + 0.02), t2 = Math.min(1, t + 0.02), du = mix(REST.u, -0.4, t2 * t2 * (3 - 2 * t2)) - u, dv = mix(REST.v, want, e2) - v; if (t > 0.03 && t < 0.97) yaw += Math.atan2(dv, Math.max(0.05, du)); A.squat = 0; }
    drag.u = u; const p = SP.spot(S, u - (A.wheels.length ? 1.4 : 1.5), v); move(A, p.x, p.z, yaw, sp, dt);
  }
  function stepDrag(dt) {
    const p = strip(car.pos.x, car.pos.z), run = drag.run, on = driving() && p.u > -60 && p.u < S.len + S.shut + 30 && Math.abs(p.v) < S.hw + 7; if (!drag.mate) mateRest();
    if (!on && run.phase === 'idle') { if (Math.hypot(car.pos.x - S.x, car.pos.z - S.z) < 330 || drag.k > 0) { if (drag.off && (drag.t += dt) > drag.et + 14 || !drag.off && drag.k > 0 && Math.abs(p.u) > 80) mateRest(); mateStep(dt); } return; }
    const f = axle(), up = strip(f.x, f.z), was = run.phase, ev = Comps.dragStep(run, QUARTER, { x: f.x, z: f.z, kmh: kmh(), dt, away: !driving() || !!car.failure }, dragRules());
    // the other lane rolls up once you are nearly at the line, and takes whichever lane you leave
    if (run.phase === 'idle' || run.phase === 'staged') { if (!drag.off && up.u > -13 && up.u < 4 && Math.abs(up.v) < S.hw) { drag.lane = up.v > 0 ? 1 : 0; drag.k = Math.min(1, drag.k + dt / 5); } else if (!drag.off && drag.k > 0 && up.u < -45) mateRest(); }
    if (drag.off) drag.t += dt; else if (run.phase !== 'idle' && run.phase !== 'staged' && run.since >= 0) { drag.off = true; drag.t = run.since; }
    if (run.phase === 'idle' && drag.off && drag.t > drag.et + 6 && (up.u < S.len / 2 || drag.t > drag.et + 30)) mateRest();
    mateStep(dt); const me = run.lane, L = [{}, {}]; if (me >= 0) L[me] = { stage: run.phase === 'staged' || run.phase === 'tree', n: run.phase === 'running' || run.phase === 'done' ? (run.foul ? 5 : run.since < 6 ? 4 : 0) : run.lights }; L[drag.lane] = { stage: drag.k >= 1 && !drag.off, n: run.phase === 'tree' || run.phase === 'running' ? (run.since < 0 ? Math.min(3, 1 + Math.floor((run.since + 3 * tune.dragAmberSec) / tune.dragAmberSec)) : run.since < 6 ? 4 : 0) : 0 }; SportKit.setTree(L);
    if (drag.off && !drag.said && drag.t > drag.rt + drag.et) { drag.said = true; SportKit.setClock(drag.lane, drag.et.toFixed(2), Math.round(S.len * 1.52 / drag.et * 3.6 * 0.94) + ' KM/H', drag.last ? !drag.last.won : false); }
    if (!ev) return; events.push({ drag: ev, t: Math.round((run.et || 0) * 100) / 100 });
    if (ev === 'staged') { Sound.click(); if (!seen.drag) { seen.drag = 1; msg('Staged. Hold still: three ambers count down, then green means go.', '', 6); } }
    else if (ev === 'tree') { drag.rt = tune.dragReact + rng() * 0.35; drag.et = drag.mate.time + rng() * tune.dragSlack; drag.said = false; drag.last = null; for (const i of [0, 1]) SportKit.setClock(i, '--.--', '--- KM/H', false); tone(392, 0.12, 'sine', 0.25); }
    else if (ev === 'amber') tone(392, 0.12, 'sine', 0.25); else if (ev === 'green') tone(784, 0.35, 'sine', 0.3);
    else if (ev === 'foul') { tone(160, 0.5, 'square', 0.18); msg('Red light! You left ' + Math.abs(run.rt).toFixed(2) + ' s early. The heat is gone, but the clock is still running.', 'warn', 6); }
    else if (ev === 'finish' || ev === 'fail') dragDone(run.result, was);
  }
  function dragDone(r) {
    const m = drag.mate, theirs = drag.rt + drag.et; if (!r.ok) { if (!r.frac) { msg('Run called off.', 'warn', 4); return; } const q = post('quarter', r); msg(Comps.WHY[r.why] + ' ' + Math.round(r.frac * 100) + '% of the way down.' + q.text, 'warn', 7); told('quarter', false); events.push({ compResult: 'quarter', ok: 0, why: r.why }); save(); return; }
    const won = !r.foul && r.total < theirs, q = post('quarter', r); drag.last = { won, name: m.name, time: r.time }; SportKit.setClock(drag.run.lane, r.time.toFixed(2), Math.round(r.kmh) + ' KM/H', won); let t = r.time.toFixed(2) + ' s at ' + Math.round(r.kmh) + ' km/h. ' + (won ? 'You beat ' + m.name + '!' : r.foul ? 'Red light, so ' + m.name + ' takes the heat.' : m.name + ' got there first.');
    if (won && !flags['beat_' + m.name]) { flags['beat_' + m.name] = 1; const all = C.comps.quarter.locals, pay = tune.dragRung * (all.length - all.findIndex(e => e.name === m.name)); state.cash += pay; t += ' ' + money(pay) + ' from the tin.'; }
    msg(t + q.text, won ? '' : 'warn', 10); if (won) Sound.clang(); else Sound.tap(); tip('drag', r); told('quarter', true); events.push({ compResult: 'quarter', ok: 1, time: Math.round(r.time * 100) / 100, rt: Math.round(r.rt * 1000) / 1000, won: won ? 1 : 0, against: m.name, rank: q.p.rank }); save();
  }
  /** Back to the start line for another go: the return road is not worth driving twice. */
  function dragAgain() { const lane = drag.run.lane >= 0 ? drag.run.lane : 1, q = SP.spot(S, -9 - car.d.v.wheelbase / 2, S.lanes[lane]); drag.run = Comps.dragCreate(); mateRest(); put(q.x, q.z, S.yaw); state.hour += tune.sportAgainMin / 60; Sound.click(); }
  /** Rolls you up to stop dead on the line. */
  function dragLine(lane) { const q = SP.spot(S, -0.35 - car.d.v.wheelbase / 2, S.lanes[lane]); put(q.x, q.z, S.yaw); drag.run = Comps.dragCreate(); Sound.click(); }

  // ---- The 4WD trial ------------------------------------------------------------------------------------------------------------------------------------
  const trial = { run: Comps.trialCreate(TRY.len), q: {}, winch: false, pull: false, past: undefined, logs: false };
  const trialRules = () => ({ boxM: tune.trialBoxM, stageKmh: tune.compStageKmh, pegSec: tune.trialPegSec, pullSec: tune.trialPullSec, cutM: tune.trialCutM, maxSec: tune.trialMaxSec, coolSec: tune.compCoolSec + 4 });
  /** The pegs your bodywork is on now, knocked flat away from you. Returns how many went down this step. */
  function pegs() {
    const y = Vehicle.yawOf(car), s = Math.sin(y), c = Math.cos(y), L = car.d.v.dims.length / 2 - 0.05, w = car.d.v.dims.width / 2 - 0.02; let n = 0; for (const p of SportKit.pegs) { if (p.hit) continue; const dx = p.x - car.pos.x, dz = p.z - car.pos.z; if (Math.abs(dx * s + dz * c) > L || Math.abs(dx * c - dz * s) > w) continue; p.hit = true; p.down = 0.02; p.dir = Math.atan2(dx * c - dz * s > 0 ? c : -c, dx * c - dz * s > 0 ? -s : s); n++; }
    return n;
  }
  function pegsUp() { for (const p of SportKit.pegs) { p.hit = false; p.down = 0; } }
  /** The logs are solid: eight-sided, sunk a little, one physics body each. */
  function logs() { if (trial.logs) return; let ok = true; SP.logs.forEach((l, i) => { const P3 = [], a = l.yaw + l.skew, ax = Math.cos(a), az = -Math.sin(a), y = l.r * 0.72; for (const s of [-1, 1]) for (let k = 0; k < 10; k++) { const q = k / 10 * Math.PI * 2; P3.push([ax * l.half * s + Math.sin(a) * Math.cos(q) * l.r, y + Math.sin(q) * l.r, az * l.half * s + Math.cos(a) * Math.cos(q) * l.r]); } if (!Phys.addFeature('sportlog' + i, { shape: 'hull', points: P3, x: l.x, y: World.height(l.x, l.z), z: l.z, friction: 0.8 })) ok = false; }); trial.logs = ok; }
  function stepTrial(dt) {
    const run = trial.run, x = car.pos.x, z = car.pos.z; if (!inBox(TRY, x, z, 4) && run.phase === 'idle') return; logs(); const q = Mx.at(TRY, x, z, trial.q), hit = pegs(), hook = !!car.winch, pull = hook && !trial.winch || trial.pull; trial.winch = hook; trial.pull = false;
    const ev = Comps.trialStep(run, { on: q.on && q.d < TRY.w + tune.trialEdge, s: q.s, kmh: kmh(), dt, away: !driving() || !!car.failure, pegs: hit, pull }, trialRules()); if (hit) Sound.thunk(); if (!ev) return; events.push({ trial: ev, t: Math.round(run.t * 10) / 10 });
    if (ev === 'staged') { pegsUp(); Sound.click(); msg('On the line. Go when you like: the clock starts as you cross it.' + (car.drive4 && car.low ? '' : ' Four-wheel drive and low range first (F, L).'), '', 6); } else if (ev === 'go') Sound.tap();
    else if (ev === 'peg') msg((hit > 1 ? hit + ' pegs' : 'Peg') + ' down: ' + hit * tune.trialPegSec + ' seconds.', 'warn', 3); else if (ev === 'pull') { msg((trial.past === undefined ? 'A pull: ' : trial.past ? 'Lifted past ' + trial.past.replace(/^The /, 'the ') + ': ' : 'Back on the track: ') + tune.trialPullSec + ' seconds.', 'warn', 4); trial.past = undefined; } else if (ev === 'cut') msg('Off the trial. Go back to where you left it, or press R.', 'warn', 5);
    else if (ev === 'finish') { const r = run.result, p = post('pindanTrial', r); msg('Round in ' + Comps.clock(r.clean) + (r.pen ? ' plus ' + r.pen + ' s for ' + bits(r) + ': ' + Comps.clock(r.time) : ' and not a peg touched') + '.' + p.text, '', 10); Sound.clang(); told('pindanTrial', true); events.push({ compResult: 'pindanTrial', ok: 1, time: Math.round(r.time * 100) / 100, pegs: r.pegs, pulls: r.pulls, rank: p.p.rank }); save(); }
    else if (ev === 'fail') { const r = run.result; if (r.frac < 0.02) { msg('Trial called off.', '', 4); return; } const p = post('pindanTrial', r); msg(Comps.WHY[r.why] + ', ' + Math.round(r.frac * 100) + '% of the way round.' + p.text, 'warn', 8); told('pindanTrial', false); events.push({ compResult: 'pindanTrial', ok: 0, why: r.why }); save(); }
  }
  const bits = r => [r.pegs ? r.pegs + (r.pegs > 1 ? ' pegs' : ' peg') : '', r.pulls ? r.pulls + (r.pulls > 1 ? ' pulls' : ' pull') : ''].filter(Boolean).join(' and ');

  // ---- The Butte Dash ---------------------------------------------------------------------------------------------------------------------------------------
  let race = null, fly = null; const raceRules = () => ({ cutM: tune.raceCutM, gateSec: tune.raceGateSec, maxSec: tune.raceMaxSec }), onTrack = q => q.on && q.d < RACE.w + tune.raceEdge;
  function startRace() {
    const cp = C.comps[DASH], n = Math.max(1, Math.round(tune[cp.laps])), g = SportKit.slot(0); fly = null; put(g.x, g.z, g.yaw); car.throttle = 0;
    race = { cp, n, q: {}, run: Comps.lapCreate(RACE.len, n), place: 0, after: 0, wait: tune.raceGateSec + rng() * 1.4, locals: cp.racers.map((r, i) => { const p = SportKit.slot(i + 1), R = Mx.rider(RACE, { skill: r.skill, top: r.top, acc: r.acc, v: p.v, s0: p.s, line: [1.6, -1.6, 0][i % 3], wide: 0.6 }); for (let k = 0; k < R.pace.length; k++) R.pace[k] *= tune.racePace; R.pass = 0; return { r, R, wait: 0, done: 0 }; }) };
    SportKit.setGrid('red'); events.push({ grid: DASH }); Quests.note({ ev: 'grid', what: DASH }); msg(cp.name + ': ' + n + (n > 1 ? ' laps' : ' lap') + '. Go when the lights turn green!', '', 5); Sound.click();
  }
  function endRace() { if (!race) return; for (const l of race.locals) { const A = pool.get(l.r.name); if (A) hide(A); } race = null; SportKit.setGrid(''); }
  function stepRace(dt) {
    const x = car.pos.x, z = car.pos.z, away = !driving() || !!car.failure;
    if (!race) {   // any time over the line is a flying lap
      if (!fly) { if (!inBox(RACE, x, z) || away) return; const q = Mx.at(RACE, x, z, tmp); if (!onTrack(q) || q.d > RACE.w || kmh() < 8) return; fly = { run: Comps.lapCreate(RACE.len), q: {}, left: 0 }; }
      const q = Mx.at(RACE, x, z, fly.q), ok = onTrack(q) && !away; fly.left = ok ? 0 : fly.left + dt; if (fly.left > 9) { fly = null; return; } const ev = Comps.lapStep(fly.run, { on: ok, s: q.s, dt, away }, raceRules());
      if (ev === 'start') { Sound.tap(); events.push({ lapStart: DASH }); } else if (ev === 'lap') { const t = fly.run.laps[fly.run.laps.length - 1], p = post(DASH, { ok: true, time: t }); msg('Lap ' + Comps.clock(t) + '.' + p.text, '', 7); Sound.tap(); told(DASH, true); events.push({ lap: DASH, time: Math.round(t * 100) / 100 }); save(); } return;
    }
    const X = race, run = X.run, q = Mx.at(RACE, x, z, X.q), was = run.phase, ev = Comps.lapStep(run, { on: onTrack(q), s: q.s, dt, away }, Object.assign(raceRules(), { gateSec: X.wait }));
    if (ev === 'gate') { SportKit.setGrid('green'); tone(784, 0.4, 'sine', 0.3); for (const l of X.locals) l.wait = 0.2 + rng() * 0.6 * (1.2 - l.r.skill); events.push({ gate: DASH }); }
    if (run.phase === 'gate' && q.on && Comps.unwrap(q.s, 0, RACE.len) > -3.5) { const g = SportKit.slot(0); put(g.x, g.z, g.yaw); msg('Wait for the green. Back on your spot.', 'warn', 3); }
    if (run.phase === 'race') { X.place = Comps.placeOf(run.u, X.locals.map(l => l.R.s)); if (run.t > 5) SportKit.setGrid(''); if (!inBox(RACE, x, z, 90)) { msg('Out of the race: you left the circuit.', 'warn', 5); endRace(); return; } }
    if (ev === 'lap') { Sound.tap(); events.push({ raceLap: run.lap, place: X.place }); if (run.lap === X.n - 1 && X.n > 1) msg('Last lap!', '', 3); } else if (ev === 'finish') raceDone(X); else if (ev === 'out') { msg('Out of time. Bev waves everybody in.', 'warn', 6); endRace(); return; } else if (ev === 'cut') msg('Off the circuit. Go back to where you left it, or press R.', 'warn', 5);
    if (was === 'done') { X.after += dt; if (X.after > 12) { endRace(); return; } } stepLocals(dt, q);
  }
  function stepLocals(dt, q) {
    const X = race, L = X.locals, len = RACE.len, mine = q.on ? { s: q.s, lat: q.v, v: car.speed } : null, gap = (a, b) => { const d = (a - b) % len; return d > len / 2 ? d - len : d < -len / 2 ? d + len : d; };
    for (const l of L) {
      const R = l.R, A = actor(l.r.name); busy.add(l.r.name); if (!R.go && X.run.phase === 'race') { l.wait -= dt; if (l.wait <= 0) R.go = true; }
      let slow = 0, pass = 0; const look = o => { const ds = gap(o.s, R.s); if (ds > 0 && ds < 7 + R.v * 0.7 && R.v > o.v - 0.6 && Math.abs(o.lat - R.lat) < 2.6) { pass = o.lat > 0 ? -3 : 3; if (ds < 7.5 && Math.abs(o.lat - R.lat) < 2.1) slow = 1; } }; if (mine) look(mine); for (const o of L) if (o !== l) look({ s: o.R.s, lat: o.R.lat, v: o.R.v });
      if (X.run.phase === 'race') slow = Math.max(slow, 0.8 * ss(tune.raceKeepM, tune.raceKeepM * 2.5, R.s - X.run.u)); if (l.done) slow = 1; for (const o of L) if (o !== l) { const room = 2.3 - Math.abs(R.lat - o.R.lat); if (Math.abs(gap(o.R.s, R.s)) < 5 && room > 0) R.lat = cl(R.lat + (R.lat > o.R.lat || (R.lat === o.R.lat && L.indexOf(l) > L.indexOf(o)) ? 1 : -1) * Math.min(room, dt * 2.4), -RACE.w * 0.8, RACE.w * 0.8); }
      const lat0 = R.lat; R.pass += (pass - R.pass) * Math.min(1, dt * 2); Mx.ride(R, dt, slow); if (!l.done && R.s >= len * X.n) l.done = 1; const p = Mx.point(RACE, R.s, R.lat); A.sway = cl(-R.lean * 0.13, -0.09, 0.09); move(A, p.x, p.z, p.yaw + Math.atan2(R.lat - lat0, Math.max(0.05, R.v * dt)) * 0.7 + cl(R.lean, -1, 1) * 0.12, R.v, dt, R.y);
      if (!R.air && R.v > 5 && wxRand() < dt * 16 * tune.dustRate) for (const w of [0.7, -0.7]) dust.emit(p.x - Math.sin(p.yaw) * 1.6 + Math.cos(p.yaw) * w, R.y + 0.2, p.z - Math.cos(p.yaw) * 1.6 - Math.sin(p.yaw) * w, -Math.sin(p.yaw) * 1.5, 0.8 + wxRand(), -Math.cos(p.yaw) * 1.5, 1.4 + wxRand() * 1.3, wx.wet > 0.4 ? DUSTCOL.mud : DUSTCOL.dirt);
    }
  }
  function raceDone(X) {
    const run = X.run, place = 1 + X.locals.filter(l => l.done).length, paid = prize.race === state.day, pay = place > 3 || paid ? 0 : Math.round(tune['racePrize' + place]); X.place = place; Sound.tap(); if (place === 1) Sound.clang(); let t = place === 1 ? 'You won the Butte Dash!' : ordinal(place) + ' of ' + (X.locals.length + 1) + ' in the Butte Dash.';
    if (pay) { state.cash += pay; prize.race = state.day; t += ' ' + money(pay) + ' prize money.'; } else if (place <= 3) t += " Today's prize money is already yours."; if (place === 1 && !flags.won_butteDash) { flags.won_butteDash = 1; addRep(tune.repSportWin); t += ' +' + tune.repSportWin + ' reputation.'; }
    events.push({ raceDone: DASH, place, time: Math.round(run.result.time * 100) / 100, best: Math.round(run.result.best * 100) / 100, pay }); Quests.note({ ev: 'race', what: DASH }); if (place <= 3) Quests.note({ ev: 'podium', what: DASH }); const p = post(DASH, { ok: true, time: run.result.best }); told(DASH, true); msg(t + ' Best lap ' + Comps.clock(run.result.best) + '.' + p.text, '', 10); save();
  }

  // ---- Mud, and getting out of it ---------------------------------------------------------------------------------------------------------------------------
  const wheels = [], CLOD = [0.23, 0.13, 0.075]; let muddy = false;
  /** Wheels in deep mud: the trough they push through it, what they throw, and what sticks to the doors. */
  function stepMud(dt) {
    wheels.length = 0; const deep = car.mudDeep > 0.03; for (let i = 0; i < 4; i++) { const w = car.wheels[i]; if (!w.ground || !(w.deep > 0.02)) continue; _v.copy(car.d.wheels[i].mount).applyQuaternion(car.quat).add(car.pos); wheels.push({ x: _v.x, z: _v.z, sink: Math.min(0.42, 0.1 + w.deep * 0.8) }); const sp = Math.abs(w.w) * car.d.t.radius; if (sp > 3 && wxRand() < dt * Math.min(40, 6 + sp * 3)) { const y = Vehicle.yawOf(car), a = wxRand() * 0.9 - 0.45, k = 0.12 + wxRand() * 0.2; dust.emit(_v.x, w.top + 0.1, _v.z, -Math.sin(y + a) * sp * k, 1.6 + wxRand() * sp * 0.2, -Math.cos(y + a) * sp * k, 0.45 + wxRand() * 0.5, CLOD); } }
    if (wheels.length || SportKit.mud.hot > 0) SportKit.plough(wheels, dt);
    if (deep) car.mud = Math.min(1, (car.mud || 0) + dt * (0.03 + 0.02 * Math.min(12, car.speed) + 0.012 * Math.max(...car.wheels.map(w => Math.abs(w.w)))) * Math.min(1, car.mudDeep * 4)); else if (car.mud > 0) car.mud = Math.max(0, car.mud - dt * (0.0006 + 0.006 * wx.rain + (car.waterDepth > 0.25 ? 0.08 : 0)));
    if (deep !== muddy) { muddy = deep; if (deep) Sound.splash(); }
  }
  const inPit = (x, z) => { const u = SP.U(B, x, z), v = SP.V(B, x, z); return u > -3 && u < B.len + 16 && Math.abs(v) < B.hw + 2.5; };
  /** On one of the events: the full simulation for everybody, so the boards mean something, and the first mission's help stays out of it. */
  const fair = () => { if (!here || !driving()) return false; const x = car.pos.x, z = car.pos.z, p = strip(x, z); return inPit(x, z) || inBox(TRY, x, z, 2) || inBox(RACE, x, z) || p.u > -20 && p.u < S.len + S.shut && Math.abs(p.v) < S.hw + 3; };
  /** On your roof at the ground: the crowd rolls you back over. What you bent stays bent. */
  function helpUp() { placeOnGround(car.pos.x, car.pos.z, Vehicle.yawOf(car)); Object.assign(car, { failure: '', running: true, throttle: 0 }); car.events.length = 0; state.failure = ''; cam.init = false; if (trial.run.phase === 'running') trial.pull = true; Sound.clang(); msg('Half the pits run over and roll you back on your wheels. Nobody charges for that here.', '', 7); events.push({ righted: 1 }); }
  /** Nev hooks the tractor on and drags you back round to the start box. */
  function pullOut() { const s = kmh() < 3 && (car.mudDeep > 0.05 || car.bogged), q = SP.spot(B, -B.box - 1.5, 0); if (comp.id === 'mudBog') comp.run = Comps.create(); put(q.x, q.z, B.yaw); state.hour += (s ? tune.sportPullMin : tune.sportAgainMin) / 60; Sound.clang(); if (s && !flags.nev) { flags.nev = 1; msg('Nev hooks the grey tractor on, looks at nobody, and drags you back round to the start. No charge.', '', 7); } events.push({ pulled: s ? 1 : 0 }); }
  /** What somebody in the pits calls out after a run: the first thing worth fixing. */
  function tip(what, r) {
    let t = ''; if (what === 'bog') t = r.why === 'lane' ? 'Straight ahead, mate! The banks are only for watching from.' : car.psi > 24 ? 'Let those tyres down before you go in! Stop, then press T until they read sixteen or eighteen.' : !car.drive4 ? 'Try all four wheels next time! (F)' : r.frac < 0.35 ? 'Never lift! Once the wheels stop throwing mud you are finished.' : !car.low ? 'Low range keeps her spinning when it gets deep. (L)' : r.frac < 0.85 ? 'More tyre and more grunt gets you the rest of the way. Kev can sort you out.' : 'So close! Keep it pinned and saw the wheel.';
    else if (r.rt > tune.dragReact + 0.8 && !seen.rt) { seen.rt = 1; t = 'You were asleep at the lights! Watch for the third amber, green is right behind it.'; } else if (!car.drive4 && !seen.d4) { seen.d4 = 1; t = 'Half of that went up in smoke. Four-wheel drive gets you off the line. (F)'; } else if (car.psi < 28 && !seen.psi) { seen.psi = 1; t = 'Those soft tyres are dragging. Stop, then press T until they are back up.'; }
    if (t) msg('From the pits: "' + t + '"', 'radio', 8);
  }
  /** The mud pit's result: the run itself is stepComps' (index.html), like any straight course. */
  const bogText = r => (r.ok ? 'Right across, in ' + r.time.toFixed(2) + ' s! Not many can say that.' : r.why === 'lane' ? 'Out of the pit at ' + Math.round(r.frac * B.len) + ' metres.' : Math.round(r.frac * B.len) + ' metres, and that is as far as she goes.');

  // ---- Every step, every frame ----------------------------------------------------------------------------------------------------------------------------------
  const nearGround = (x, z, m = 260) => x > SP.box.x0 - m && x < SP.box.x1 + m && z > SP.box.z0 - m && z < SP.box.z1 + m;
  function step(dt) {
    busy.clear(); const x = state.onFoot ? person.x : car.pos.x, z = state.onFoot ? person.z : car.pos.z; here = nearGround(x, z); if (car.mudDeep > 0.02 || car.mud > 0 || SportKit.mud.hot > 0) stepMud(dt);
    if (!here) { if (race) endRace(); fly = null; if (pool.size) for (const A of pool.values()) if (A.on) hide(A); return; } stepDrag(dt); stepTrial(dt); stepRace(dt); pitted();
  }
  const wind = { x: 0, z: 0 };
  function draw(dt, px, pz) { const v = Weather.windAt(wx, state.t); wind.x = Math.cos(wx.dir) * v; wind.z = Math.sin(wx.dir) * v; if (!SportKit.draw(dt, px, pz, wind) && !here) return; for (const A of pool.values()) pose(A, dt); }
  /** R: back on the track where you left it. */
  function keys() {
    if (!pressed('KeyR')) return; const T = trial.run; if (T.phase === 'running') { let s = Math.max(0, T.u); const f = SP.obsAt(s); if (f) s = f.s + f.len + 2.5; trial.past = f ? f.name : ''; const q = Mx.point(TRY, Math.max(-1, s), 0); T.u = Math.max(-1, s); put(q.x, q.z, q.yaw); trial.pull = true; events.push({ backOn: 'trial' }); return; }
    const X = race && race.run.phase === 'race' ? race : fly; if (!X || X.run.u === null || !X.run.cut && kmh() > 6) return; const q = Mx.point(RACE, X.run.u, 0); put(q.x, q.z, q.yaw); msg('Back on the track where you left it.', '', 3); events.push({ backOn: 'dash' });
  }

  // ---- What Enter does, and the words -------------------------------------------------------------------------------------------------------------------------------
  /** At the wheel: { text, act } for the prompt, or null. */
  function carContext() {
    const x = car.pos.x, z = car.pos.z, v = kmh(); if (!nearGround(x, z, 40) || Marine.towing()) return null; if (race && race.run.phase !== 'done') return { text: '', act: () => {} };
    if (v < 16) { const p = strip(axle().x, front.z), D = drag.run; if (Math.abs(p.v) < S.hw + 2 && p.u > -46 && p.u < S.len + S.shut) {
      if (p.u > 25 && (D.phase === 'idle' || D.phase === 'done')) return { text: 'back to the start line', act: dragAgain };
      if (D.phase === 'staged' || D.phase === 'tree') return { text: '', act: () => {} };   // nobody gets out at the lights
      if (D.phase === 'idle' && p.u <= 12) { const lane = p.v > 0 ? 0 : 1; return { text: 'line up in lane ' + (lane + 1) + (drag.mate ? ' against ' + drag.mate.name : ''), act: () => dragLine(lane) }; } } }
    if (v < 5) {
      if (inPit(x, z) && (!comp.run || comp.run.phase !== 'running')) return { text: car.mudDeep > 0.05 || car.bogged ? "wave to Nev: he'll pull you out (free)" : 'back to the start for another go', act: pullOut };
      if (!race) { const g = SportKit.slot(0), q = Mx.at(RACE, x, z, tmp), s = q.on ? Comps.unwrap(q.s, 0, RACE.len) : 99; if (Math.hypot(x - g.x, z - g.z) < 7 || q.on && q.d < RACE.w + 2 && s > -26 && s < 3) { const n = Math.round(tune.raceLaps); return { text: 'line up: Butte Dash, ' + n + (n > 1 ? ' laps' : ' lap') + ' against ' + C.comps[DASH].racers.length, act: startRace }; } }
      if (Math.hypot(x - SportKit.WASH.x, z - SportKit.WASH.z) < 5 && ((car.mud || 0) > 0.04 || car.dust > 0.2)) return { text: 'hose the mud off (free)', act: () => { car.mud = 0; car.dust = 0; state.hour += 5 / 60; Sound.splash(); msg('Clean as the day you bought it.', '', 3); events.push({ washed: 1 }); } };
      if (trial.run.phase === 'staged') return { text: 'the trial: the rules', act: () => msg(C.comps.pindanTrial.rules, '', 9) };
    }
    return null;
  }
  /** Where the lap clock, the lights or the trial's clock is up to, for the comp panel: { name, clock, cls, line }, or null. */
  function hud() {
    if (!here || !driving()) return null; const D = drag.run, T = trial.run, bt = (id, no) => (best(id) ? 'Best ' + Comps.score(best(id), C.comps[id].kind) : no);
    if (race) { const X = race, r = X.run, of = X.locals.length + 1, name = X.cp.name; if (r.phase === 'done') return { name, clock: ordinal(X.place), cls: X.place <= 3 ? 'go' : 'bad', line: r.result && r.result.time ? Comps.clock(r.result.time) + ' . best lap ' + Comps.clock(r.result.best) : 'Out of time' }; if (r.phase !== 'race') return { name, clock: 'READY', cls: 'bad', line: 'Watch the lights' }; return { name, clock: ordinal(X.place) + ' of ' + of, cls: r.t < 1.2 ? 'go' : r.cut ? 'bad' : '', line: r.cut ? 'Off the circuit' : 'Lap ' + Math.min(X.n, r.lap + 1) + ' of ' + X.n + ' . ' + Comps.clock(r.t) }; }
    if (D.phase !== 'idle') { const name = 'Pindan Quarter', vs = 'Against ' + drag.mate.name; if (D.phase === 'staged') return { name, clock: 'HOLD', cls: '', line: drag.k < 1 ? drag.mate.name + ' is rolling up' : vs + ', ' + drag.mate.rig }; if (D.phase === 'tree') return D.lights === 4 ? { name, clock: 'GO!', cls: 'go', line: vs } : { name, clock: '\u25CF'.repeat(D.lights), cls: 'amb', line: 'Wait for green' };
      if (D.phase === 'running') return { name, clock: D.et.toFixed(2), cls: D.foul ? 'bad' : D.et < 0.8 ? 'go' : '', line: D.foul ? 'Red light' : drag.off && drag.u > D.lastU + 1 ? drag.mate.name + ' is in front' : 'You are in front' }; const r = D.result; return { name, clock: r.ok ? r.time.toFixed(2) + ' s' : Math.round(r.frac * 100) + '%', cls: drag.last && drag.last.won ? 'go' : 'bad', line: !r.ok ? Comps.WHY[r.why] : (drag.last.won ? 'You won' : drag.last.name + ' won') + ' . reaction ' + r.rt.toFixed(2) + ' s' }; }
    if (T.phase !== 'idle') { const name = 'Pindan 4WD Trial'; if (T.phase === 'staged') return { name, clock: 'READY', cls: 'go', line: 'Clock starts at the line' }; if (T.phase === 'running') { const f = SP.obsAt(Math.max(0, T.u)); return { name, clock: Comps.clock(T.t + T.pen), cls: T.cut ? 'bad' : '', line: T.cut ? 'Off the trial' : (f ? f.name : Math.round(Math.max(0, T.u) / TRY.len * 100) + '% round') + (T.pen ? ' . ' + T.pen + ' s in penalties' : '') }; } const r = T.result; return { name, clock: r.ok ? Comps.clock(r.time) : Math.round(r.frac * 100) + '%', cls: r.ok ? 'go' : 'bad', line: r.ok ? (r.pen ? r.pen + ' s in penalties' : 'Not a peg touched') : Comps.WHY[r.why] }; }
    if (comp.run && comp.id === 'mudBog' && comp.run.phase === 'running') return { name: 'Pindan Mud Pit', clock: Math.max(0, Math.round(comp.run.best)) + ' m', cls: '', line: 'of ' + B.len + ' . ' + bt('mudBog', 'first go') };
    if (fly && fly.run.phase === 'lap') { const r = fly.run, last = r.laps.length ? r.laps[r.laps.length - 1] : 0; return last && r.lapT < 3.5 ? { name: 'Butte Dash', clock: Comps.clock(last), cls: 'go', line: bt(DASH, '') } : { name: 'Butte Dash', clock: Comps.clock(r.lapT), cls: r.cut ? 'bad' : '', line: r.cut ? 'Off the circuit' : bt(DASH, 'No lap yet') }; }
    const p = strip(axle().x, front.z); if (Math.abs(p.v) < S.hw && p.u > -46 && p.u < 12 && kmh() < 25) return { name: 'Pindan Quarter', clock: p.u > tune.dragRollM ? 'BACK UP' : 'STAGE', cls: p.u > tune.dragRollM ? 'bad' : '', line: p.u > tune.dragRollM ? 'You are over the line' : 'Stop on the line . ' + bt('quarter', 'no run yet') };
    if (inBox(TRY, car.pos.x, car.pos.z)) { const q = Mx.at(TRY, car.pos.x, car.pos.z, tmp), s = q.on ? Comps.unwrap(q.s, 0, TRY.len) : 99; if (q.d < TRY.w + 2 && s < 2 && s > -tune.trialBoxM - 12 && kmh() < 25) return { name: 'Pindan 4WD Trial', clock: 'STAGE', cls: '', line: 'Stop before the line . ' + bt('pindanTrial', 'no run yet') }; } return null;
  }
  /** The tip over the road while you are at one of the events, or ''. */
  function goal() {
    if (!here || !driving()) return ''; if (race) return race.run.phase === 'done' ? 'Good racing. Stop on the grid for another go.' : race.run.cut ? 'Off the circuit: go back to where you left it, or press R.' : race.run.phase === 'race' ? 'Brake in a straight line, then power through the bend.' : 'Wait for the green light.';
    const D = drag.run; if (D.phase === 'staged' || D.phase === 'tree') return 'Hold still. Three ambers, then green: go!'; if (D.phase === 'running') return 'Flat to the floor, and keep it in your lane.'; if (D.phase === 'done') return 'Brake now, then press Enter for another go.'; if (trial.run.phase === 'running') return trial.run.cut ? 'Off the trial: go back to where you left it, or press R.' : 'Between the red and white pegs, slow and tidy.'; return '';
  }
  const hints = k => (trial.run.phase === 'running' ? k('F L', '4WD, low') + k('G', 'winch') + k('R', 'past this one, 20 s') + k('Esc', 'menu') : race && race.run.phase === 'race' ? k('W S', 'drive') + k('A D', 'steer') + k('R', 'back on track') + k('Esc', 'menu') : '');
  /** What the phone's buttons need to know: reset, whether a Reset button is any use now. */
  const phone = () => (here && driving() && (trial.run.phase === 'running' || race && race.run.phase === 'race' || fly && fly.run.cut) ? { reset: !!(trial.run.phase === 'running' ? trial.run.cut || kmh() < 4 : (race || fly).run.cut || kmh() < 4) } : null);
  /** The nearest other engine, for the ears: { near 0..1, nearHz }, or null. */
  function noise() { if (!here) return null; const v = viewer(); let nd = 1e9, n = null; for (const name of busy) { const A = pool.get(name); if (!A || !A.on) continue; const d = Math.hypot(A.x - v.x, A.z - v.z); if (d < nd) { nd = d; n = A; } } const near = n ? Math.pow(cl(1 - nd / tune.sportHearM, 0, 1), 1.6) : 0; if (near <= 0) return null; const g = n.v < 11 ? n.v / 11 : n.v < 21 ? 0.5 + (n.v - 11) / 20 : 0.55 + (n.v - 21) / 30; return { run: 0, hz: 30, rpm: 0, thr: 0, big: 0, near: near * (n.name === 'Smithy' ? 1.3 : 0.9), nearHz: 26 + 105 * cl(g, 0, 1.1) }; }

  // ---- Jobs, maps, the journal, saving ----------------------------------------------------------------------------------------------------------------------------------
  /** Places a job can point at that move while you are at it. */
  const place = key => { if (key === 'msDash') { const g = SportKit.slot(0); return { x: g.x, z: g.z, r: 9, name: 'the Butte Dash grid' }; } if (key === 'msTrial' && trial.run.phase === 'running') { const q = Mx.point(TRY, trial.run.u + 14, 0); return { x: q.x, z: q.z, r: 4, name: 'the trial' }; } return null; };
  const tests = { shieldTop3: () => { const i = shield().findIndex(q => q.me); return i >= 0 && i < 3; } };
  /** The strip, the pit and the two circuits drawn on a map: fx, fz turn metres into its pixels. */
  function trace(g, fx, fz, w) {
    g.lineCap = 'butt'; g.lineWidth = w * 2.2; g.strokeStyle = 'rgba(210,210,215,0.9)'; g.beginPath(); const a = SP.spot(S, -S.back, 0), b = SP.spot(S, S.len + S.shut, 0); g.moveTo(fx(a.x), fz(a.z)); g.lineTo(fx(b.x), fz(b.z)); g.stroke(); g.lineWidth = w * 2.6; g.strokeStyle = 'rgba(110,66,40,0.95)'; const c = SP.spot(B, 0, 0), d = SP.spot(B, B.len, 0); g.beginPath(); g.moveTo(fx(c.x), fz(c.z)); g.lineTo(fx(d.x), fz(d.z)); g.stroke();
    for (const [T, col, q] of [[RACE, 'rgba(255,150,70,0.95)', 10], [TRY, 'rgba(255,205,120,0.95)', 4]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= T.n; i += q) { const k = i % T.n; i ? g.lineTo(fx(T.x[k]), fz(T.z[k])) : g.moveTo(fx(T.x[k]), fz(T.z[k])); } g.closePath(); g.stroke(); }
  }
  /** The journal's comps page: today's meet, the Shield, then every board as one line, opened with a click. */
  function page() {
    const id = meet(), cp = C.comps[id], T = shield(), me = T.findIndex(q => q.me), rows = T.slice(0, 5).map((q, i) => [q, i]); if (me > 4) rows[4] = [T[me], me]; const paid = prize.meet === state.day, SHOW = [['PINDAN MOTORSPORT GROUND', ['quarter', 'mudBog', 'pindanTrial', DASH]], ['BEER HILL', ['beerHill', 'beerHillBike']], ['ON TWO WHEELS', ['mxOpen', 'joeyCup', 'spinifex']]];
    let h = '<div class="meet"><div><span class="ey">TODAY\'S MEET</span><b>' + cp.name + '</b><span>' + (paid ? 'You have had ' + ordinal(prize.meetAt) + ' prize today.' : 'Beat the third best on the board: ' + money(tune.meetPrize3) + '. Second ' + money(tune.meetPrize2) + ', first ' + money(tune.meetPrize1) + '.') + '</span></div>';
    h += '<div><span class="ey">THE PINDAN SHIELD</span><div class="sh">' + rows.map(([q, i]) => '<span' + (q.me ? ' class="me"' : '') + '>' + (i + 1) + '</span><b' + (q.me ? ' class="me"' : '') + '>' + q.name + '</b><span' + (q.me ? ' class="me"' : '') + '>' + q.pts + ' pts</span>').join('') + '</div>' + (me < 0 ? '<span>Post a score on any board with a diamond to join.</span>' : '') + '</div></div>';
    for (const [title, ids] of SHOW) { h += '<h3>' + title + '</h3>'; for (const k of ids) { const q = C.comps[k], m = best(k), R = boardRows(k), at = R.findIndex(e => e.me), on = open === k; h += '<button class="cb' + (on ? ' sel' : '') + '" data-comp="' + k + '"><b>' + (C.shield.includes(k) ? '<i class="dia"></i>' : '') + q.name + '</b><span>' + (m ? Comps.score(m, q.kind) : 'no run yet') + '</span><span class="' + (at >= 0 ? 'me' : '') + '">' + (at >= 0 ? ordinal(at + 1) : R.length + ' to beat') + '</span></button>'; if (on) h += '<div class="cbo"><p>' + q.blurb + ' ' + q.rules + '</p><div class="cbt">' + R.map(r => { const z = r.me ? ' class="me"' : ''; return '<span' + z + '>' + r.rank + '</span><b' + z + '>' + r.name + '</b><span' + z + '>' + r.rig + '</span><span' + z + '>' + r.score + '</span>'; }).join('') + '</div></div>'; } }
    return h + '<div class="doneq" style="margin-top:12px">Boards are kept on this device. The locals\' times and rigs are simulated.' + (touch.on ? '' : ' <span class="k">B</span>jobs') + '</div>';
  }
  /** Makes the page's lines open and shut. */
  function wire(el, again) { el.querySelectorAll('button.cb').forEach(b => b.addEventListener('click', () => { open = open === b.dataset.comp ? '' : b.dataset.comp; again(); })); }
  function reset() { endRace(); fly = null; drag.run = Comps.dragCreate(); drag.last = null; mateRest(); trial.run = Comps.trialCreate(TRY.len); trial.winch = trial.pull = false; pegsUp(); prize = {}; seen = {}; open = ''; car.mud = 0; for (const A of pool.values()) hide(A); }
  const save_ = () => ({ v: 1, prize, seen, mud: Math.round((car.mud || 0) * 100) / 100 });
  function load(o) { reset(); if (!o || typeof o !== 'object') return; if (o.prize && typeof o.prize === 'object') for (const k of ['meet', 'meetAt', 'race']) if (num(o.prize[k])) prize[k] = o.prize[k]; if (o.seen && typeof o.seen === 'object') for (const k of ['drag', 'rt', 'd4', 'psi']) if (num(o.seen[k])) seen[k] = o.seen[k]; if (num(o.mud)) car.mud = cl(o.mud, 0, 1); }
  const BOARDS = [['quarter', 'THE QUARTER', C.comps.quarter.sub], ['mudBog', 'THE MUD PIT', C.comps.mudBog.sub], ['pindanTrial', '4WD TRIAL', C.comps.pindanTrial.sub], [DASH, 'BUTTE DASH', C.comps.butteDash.sub]];
  /** The day's words on Bev's door. */
  const init = () => { SportKit.init(BOARDS); mateRest(); };

  return { init, fair, helpUp, reset, step, draw, keys, carContext, hud, goal, hints, phone, noise, place, tests, trace, page, wire, meet, shield, meetPay, shieldWon, shieldText, bogText, tip, startRace, dragAgain, dragLine, pullOut, save: save_, load,
    get drag() { return drag; }, get trial() { return trial; }, get race() { return race; }, get fly() { return fly; }, get prize() { return prize; }, get here() { return here; }, pool, actor };
})();
if (typeof window !== 'undefined') window.Motor = Motor;
