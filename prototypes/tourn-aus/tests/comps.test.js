// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for comps.js: run with `node tests/comps.test.js` from the game's folder. No framework, no
// browser, no world: a run is driven by plain observations (where the car is, how fast, how high), and
// the fixtures are the game's own catalogue (data.js) and rules (config.js), so every case gives the same
// answer every run.
'use strict';
global.window = {};
require('../config.js'); require('../data.js'); require('../comps.js');
const C = window.Comps, CAT = window.CATALOGUE.comps, CIRC = window.CATALOGUE.circuits;
const TUNE = new Proxy({}, { get: (_, k) => window.CONFIG[k].value });
let fails = 0, runs = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } }
function ok(name, cond) { eq(name, !!cond, true); }
function near(name, got, want, tol) { runs++; if (!(Math.abs(got - want) <= tol)) { fails++; console.log('FAIL', name, 'got', got, 'want', want, '+-', tol); } }

/** The rules the game passes, from config.js, with overrides. */
function rules(over = {}) {
  return Object.assign({ stageKmh: TUNE.compStageKmh, boxLen: TUNE.compBoxLen, stallKmh: TUNE.compStallKmh, stallSec: TUNE.compStallSec,
    rollBack: TUNE.compRollBack, maxSec: TUNE.compMaxSec, coolSec: TUNE.compCoolSec }, over);
}
/** A course like Beer Hill's, at an odd angle so the frame is really tested: line at (100, -50), 70 m up, 40 m run-up. */
function course() { return C.course({ x: 100, z: -50, yaw: 0.7, len: 70, lane: 12, box: 40 }); }
/** Where (u along, v across) the course puts a point in the world. */
function at(c, u, v = 0) { return { x: c.x + u * c.ux + v * c.vx, z: c.z + u * c.uz + v * c.vz }; }
const DT = 1 / 60;
/** One observation: the car at (u, v) on the course, at kmh, height h above the line. */
function obs(c, u, v, kmh, h = 0, away = false) { const p = at(c, u, v); return { x: p.x, z: p.z, kmh, h, dt: DT, away }; }
/** Drives the run along u from u0 to u1 at kmh (straight up the middle) and returns every event on the way. */
function drive(run, c, u0, u1, kmh, r = rules(), hOf = () => 0) {
  const evs = [], step = kmh / 3.6 * DT * Math.sign(u1 - u0 || 1);
  for (let u = u0; step > 0 ? u <= u1 : u >= u1; u += step) { const e = C.step(run, c, obs(c, u, 0, kmh, hOf(u)), r); if (e) evs.push(e); }
  return evs;
}
/** Sits still at u for secs. */
function sit(run, c, u, secs, r = rules(), kmh = 0) { const evs = []; for (let t = 0; t < secs; t += DT) { const e = C.step(run, c, obs(c, u, 0, kmh), r); if (e) evs.push(e); } return evs; }
/** A run staged in the box and ready to go. */
function staged(c = course()) { const run = C.create(); sit(run, c, -c.box, 0.5); return run; }

{ // the course frame: along the yaw is up the course, across is square to it, and it maps both ways
  const c = course();
  const f = C.frame(c, c.x, c.z); near('the start line is u 0', f.u, 0, 1e-9); near('and v 0', f.v, 0, 1e-9);
  const p = at(c, 33, -7), g = C.frame(c, p.x, p.z);
  near('a point 33 m up comes back 33 m up', g.u, 33, 1e-9); near('and 7 m to the side', g.v, -7, 1e-9);
  near('up the course is along the yaw (x)', c.ux, Math.sin(0.7), 1e-12); near('up the course is along the yaw (z)', c.uz, Math.cos(0.7), 1e-12);
  near('across is square to up', c.ux * c.vx + c.uz * c.vz, 0, 1e-12);
}
{ // a clean run: stop in the box, go, cross the line, reach the finish
  const c = course(), run = C.create();
  eq('a new run is idle', run.phase, 'idle');
  eq('stopping in the box stages', sit(run, c, -c.box, 0.5), ['staged']); eq('phase staged', run.phase, 'staged');
  const evs = drive(run, c, -c.box, c.len + 1, 36, rules(), u => Math.max(0, u) * 0.3);
  eq('the run goes at the line and finishes at the top', evs, ['go', 'finish']);
  eq('the run is done', run.phase, 'done');
  ok('the result is a finish', run.result.ok);
  near('the clock runs from line to finish: 70 m at 10 m/s', run.result.time, 7, 0.02);
  eq('a finish is the whole course', run.result.frac, 1);
  near('it records the height climbed', run.result.rise, 21, 0.2);
}
{ // the clock starts at the line, not at the box
  const c = course(), run = staged(c);
  drive(run, c, -c.box, -1, 20); eq('still staged short of the line', run.phase, 'staged'); eq('no time yet', run.t, 0);
  drive(run, c, -1, 5, 36); eq('running past the line', run.phase, 'running'); ok('the clock has started', run.t > 0 && run.t < 0.7);
}
{ // the clock is exact between steps: it starts and stops where the line and the finish were crossed
  const c = course(), run = staged(c), o = (u, dt) => Object.assign(obs(c, u, 0, 36), { dt });
  C.step(run, c, o(-2.5, 0.5), rules());
  eq('a coarse step across the line goes', C.step(run, c, o(2.5, 0.5), rules()), 'go');
  near('and has run only since the line: 2.5 m at 10 m/s', run.t, 0.25, 1e-9);
  for (let u = 7.5; u < 70; u += 5) C.step(run, c, o(u, 0.5), rules());
  eq('a coarse step across the finish finishes', C.step(run, c, o(72.5, 0.5), rules()), 'finish');
  near('70 m at 10 m/s is 7 s exactly', run.result.time, 7, 1e-9);
}
{ // no stage, no run: flying through the line without stopping in the box does nothing
  const c = course(), run = C.create();
  const evs = drive(run, c, -c.box - 20, 20, 50);
  eq('no events without staging', evs, []); eq('still idle', run.phase, 'idle');
  eq('rolling through the box too fast does not stage', drive(C.create(), c, -c.box - 5, -c.box + 5, TUNE.compStageKmh + 5), []);
}
{ // backing out of the box, or out to the side, unstages
  const c = course(), run = staged(c);
  eq('reversing out of the box unstages', drive(run, c, -c.box, -c.box - TUNE.compBoxLen - 2, 5), ['unstaged']); eq('idle again', run.phase, 'idle');
  const run2 = staged(c); let e = '';
  for (let v = 0; v < c.lane + 2 && !e; v += 0.1) e = C.step(run2, c, obs(c, -c.box, v, 3), rules());
  eq('leaving the box sideways unstages', e, 'unstaged');
}
{ // a stall: stopped for stallSec part way up ends the run, graded by how far it got
  const c = course(), run = staged(c);
  drive(run, c, -c.box, 28, 30, rules(), u => Math.max(0, u) * 0.3);
  eq('stopped at 40% for the stall time fails the run', sit(run, c, 28, TUNE.compStallSec + 0.1), ['fail']);
  eq('why: stalled', run.result.why, 'stall'); ok('not a finish', !run.result.ok);
  near('graded by its best point: 40% up', run.result.frac, 0.4, 0.01);
  near('and its best height', run.result.rise, 8.4, 0.2);
  const r2 = staged(c); drive(r2, c, -c.box, 28, 30);
  eq('a stop shorter than the stall time is not a stall', sit(r2, c, 28, TUNE.compStallSec - 0.5), []); eq('still running', r2.phase, 'running');
  drive(r2, c, 28, 30, 10);
  eq('moving again starts the stall clock over', sit(r2, c, 30, TUNE.compStallSec - 0.5), []); eq('still running after two short stops', r2.phase, 'running');
}
{ // sliding back down past rollBack ends it; a little slide does not
  const c = course(), run = staged(c);
  drive(run, c, -c.box, 40, 30);
  eq('a short slide back is not the end', drive(run, c, 40, 40 - TUNE.compRollBack + 1, 5), []);
  eq('sliding back further fails the run', drive(run, c, 40 - TUNE.compRollBack + 1, 30, 5), ['fail']);
  eq('why: slid back', run.result.why, 'back'); near('still graded by the best point', run.result.frac, 40 / 70, 0.01);
}
{ // leaving the lane ends the run
  const c = course(), run = staged(c);
  drive(run, c, -c.box, 20, 30); let e = '';
  for (let v = 0; v < c.lane + 3 && !e; v += 0.2) e = C.step(run, c, obs(c, 20, v, 20), rules());
  eq('wide of the pegs fails the run', e, 'fail'); eq('why: out of the lane', run.result.why, 'lane');
}
{ // the time limit, and getting out of the car
  const c = course(), run = staged(c), r = rules({ maxSec: 5, stallSec: 100 });
  drive(run, c, -c.box, 10, 30, r);
  eq('crawling past the time limit fails the run', sit(run, c, 10, 6, r, 5), ['fail']); eq('why: out of time', run.result.why, 'time');
  const r2 = staged(c); drive(r2, c, -c.box, 10, 30);
  eq('getting out (or a tow) ends the run', C.step(r2, c, obs(c, 10, 0, 0, 0, true), rules()), 'fail'); eq('why: left', r2.result.why, 'left');
}
{ // after a run the result stays up for coolSec, then the course is ready again
  const c = course(), run = staged(c);
  drive(run, c, -c.box, c.len + 1, 40);
  eq('nothing until the cool-down is over', sit(run, c, c.len + 1, TUNE.compCoolSec - 0.5, rules(), 0), []);
  eq('then ready', sit(run, c, c.len + 1, 1), ['ready']); eq('idle', run.phase, 'idle');
  ok('the last result is kept to show', run.result && run.result.ok);
  eq('and you can stage again', sit(run, c, -c.box, 0.5), ['staged']);
}
{ // who beats whom: a finish beats any failed run, a faster finish beats a slower one, higher beats lower
  ok('a finish beats a failed run', C.better({ time: 15 }, { frac: 0.99 }));
  ok('a failed run never beats a finish', !C.better({ frac: 0.99 }, { time: 15 }));
  ok('faster beats slower', C.better({ time: 9 }, { time: 9.5 }));
  ok('higher beats lower', C.better({ frac: 0.6 }, { frac: 0.5 }));
  ok('equal is not better', !C.better({ time: 9 }, { time: 9 }));
  ok('anything beats nothing', C.better({ frac: 0.1 }, null));
}
{ // the board: finishers by time, then the rest by how far they got; your best goes in among the locals
  const locals = CAT.beerHill.locals;
  const b = C.board(locals, { name: 'You', rig: 'stock', frac: 0.5 });
  eq('everyone is on it', b.length, locals.length + 1);
  const times = b.filter(e => e.time !== undefined).map(e => e.time);
  eq('finishers come first, fastest at the top', times, times.slice().sort((a, c) => a - c));
  const fracs = b.filter(e => e.time === undefined).map(e => e.frac);
  eq('then the rest, highest first', fracs, fracs.slice().sort((a, c) => c - a));
  ok('finishers all sit above the failed runs', b.findIndex(e => e.time === undefined) === times.length);
  eq('you are marked', b.filter(e => e.me).length, 1);
  eq('no best of yours, no row for you', C.board(locals, null).length, locals.length);
  eq('the locals list is not reordered', locals.map(e => e.name), CAT.beerHill.locals.map(e => e.name));
}
{ // posting a result: it counts only when it beats your best, and says where you came
  const locals = CAT.beerHill.locals, b = { mine: null };
  const p1 = C.post(b, { ok: false, frac: 0.4, why: 'stall' }, 'stock wagon', locals);
  ok('a first run always goes up', p1.improved); eq('kept as a failed run', b.mine.frac, 0.4); eq('with no time', b.mine.time, undefined);
  const p2 = C.post(b, { ok: false, frac: 0.3, why: 'back' }, 'stock wagon', locals);
  ok('a lower run is not kept', !p2.improved); eq('the best stays', b.mine.frac, 0.4);
  const fastest = Math.min(...locals.filter(e => e.time).map(e => e.time));
  const p3 = C.post(b, { ok: true, time: fastest + 5, frac: 1 }, 'diesel wagon', locals);
  ok('a first finish is kept', p3.improved); ok('and counts as a first finish', p3.firstFinish); eq('with its rig', b.mine.rig, 'diesel wagon');
  ok('rank is 1-based and below the faster locals', p3.rank > 1); ok('not the record', !p3.record);
  const p4 = C.post(b, { ok: true, time: fastest - 0.01, frac: 1 }, 'diesel wagon', locals);
  ok('a faster finish than every local takes the record', p4.record); eq('rank 1', p4.rank, 1); ok('not a first finish any more', !p4.firstFinish);
  ok('the board is plain data that survives a save', JSON.stringify(JSON.parse(JSON.stringify(b))) === JSON.stringify(b));
}
{ // words for the HUD and the board
  eq('a finish shows its time', C.score({ time: 9.456 }), '9.46 s');
  eq('a failed climb shows how far up', C.score({ frac: 0.574 }, 'climb'), '57% up');
  eq('a failed sprint shows how far along', C.score({ frac: 0.574 }, 'sprint'), '57% along');
  eq('the reasons read as words', ['stall', 'back', 'lane', 'time', 'left'].map(w => typeof C.WHY[w]), ['string', 'string', 'string', 'string', 'string']);
}
{ // the catalogue: every comp names a course, a kind the module knows, and locals with exactly one score each
  for (const [id, cp] of Object.entries(CAT)) {
    ok(id + ' has a course, or a circuit that is there', cp.kind === 'lap' || cp.kind === 'trial' ? !!CIRC[cp.circuit] : typeof cp.course === 'string' && cp.course);
    ok(id + ' is a kind comps.js scores', C.KINDS.includes(cp.kind));
    ok(id + ' locals each have a time or a height, not both', cp.locals.every(e => (e.time !== undefined) !== (e.frac !== undefined)));
    ok(id + ' locals that failed got part way', cp.locals.every(e => e.frac === undefined || (e.frac > 0 && e.frac < 1)));
    ok(id + ' first prize names a config value', !cp.first || !cp.first.cash || window.CONFIG[cp.first.cash]);
  }
}
{ // laps: round a 700 m circuit, against the clock
  const L = 700, r = { cutM: 25, gateSec: 2, maxSec: 600 }, w = s => ((s % L) + L) % L;
  /** Rides from u0 to u1 metres at v m/s and returns the events. */
  const ride = (run, u0, u1, v, over = {}) => { const evs = [], n = Math.round((u1 - u0) / v / DT); for (let i = 1; i <= n; i++) { const e = C.lapStep(run, Object.assign({ on: true, s: w(u0 + (u1 - u0) * i / n), dt: DT, away: false }, over), r); if (e) evs.push(e); } return evs; };
  { const run = C.lapCreate(L); eq('rolling up to the line is not a lap', ride(run, -60, -5, 10), []); eq('over it, the clock starts', ride(run, -5, 5, 10), ['start']); near('from the moment you crossed', run.t, 0.5, 0.02);
    eq('once round is a lap', ride(run, 5, 705, 10), ['lap']); near('timed line to line', run.laps[0], 70, 0.02); eq('and the next one is running', run.phase, 'lap'); near('from the line', run.lapT, 0.5, 0.02);
    eq('a second lap', ride(run, 705, 1405, 14), ['lap']); near('the best of them is kept', run.best, 50.0, 0.4); }
  { const run = C.lapCreate(L); eq('joining half way round, the lap starts at the line', ride(run, 300, 710, 12), ['start']); const q = C.lapCreate(L); eq('and from further round', ride(q, 500, 710, 12), ['start']); }
  { const run = C.lapCreate(L); ride(run, -20, 100, 12); const u = run.u; const e = ride(run, 400, 500, 12); eq('cutting across the infield is called', e, ['cut']); near('and gains nothing', run.u, u, 0.5);
    eq('back on where you left it, on you go', ride(run, 100, 130, 12), ['back']); eq('and the lap still counts', ride(run, 130, 705, 12), ['lap']); }
  { const run = C.lapCreate(L); ride(run, -20, 100, 12); eq('riding on past the cut to the line is no lap', ride(run, 400, 1390, 12).filter(e => e === 'lap').length, 0); }
  { const run = C.lapCreate(L); ride(run, -20, 100, 12); ride(run, 100, 60, -12); eq('turning back over the line does not start another', ride(run, 60, -30, -12).filter(e => e !== 'cut'), []); }
  { const run = C.lapCreate(L); ride(run, -20, 100, 12); eq('off the bike, you go nowhere', ride(run, 100, 160, 12, { away: true }), ['cut']); near('', run.u, 100, 0.5); }
  { // a race: the gate, two laps, the finish
    const run = C.lapCreate(L, 2); eq('held at the gate', ride(run, -6, -6 + 1e-9, 1e-9 / 1.9), []); eq('until it drops', run.phase, 'gate');
    const held = C.lapCreate(L, 2); let e = '', t = 0; while (!e && t < 5) { e = C.lapStep(held, { on: true, s: w(-6), dt: DT, away: false }, r); t += DT; } eq('the gate drops', e, 'gate'); near('when it should', t, 2, 0.03); eq('and you are racing', held.phase, 'race');
    const evs = ride(held, -6, 1410, 14); eq('a lap, then the flag', evs, ['lap', 'finish']); near('the race time', held.result.time, 1406 / 14, 0.05); eq('with both laps', held.result.laps.length, 2); near('that add up to it', held.result.laps[0] + held.result.laps[1], held.result.time, 0.001); eq('and it is over', ride(held, 1410, 2200, 14), []); }
  { const run = C.lapCreate(L, 3); for (let i = 0; i < 125; i++) C.lapStep(run, { on: true, s: 690, dt: DT, away: false }, r); let e = '', n = 0; while (!e.includes('out') && n++ < 60 * 700) e = C.lapStep(run, { on: true, s: 690, dt: DT, away: false }, r); eq('a race nobody finishes is called off', [e, run.phase, run.result.out], ['out', 'done', true]); }
  eq('your place', [C.placeOf(500, [510, 480, 620]), C.placeOf(500, []), C.placeOf(500, [1, 2])], [3, 1, 1]);
  eq('lap times read like lap times', [C.score({ time: 63.42 }, 'lap'), C.score({ time: 58.1 }, 'lap'), C.score({ time: 119.999 }, 'lap'), C.score({ time: 605.004 }, 'lap')], ['1:03.42', '58.10', '2:00.00', '10:05.00']);
}
{ // a run is pure: the same observations give the same result
  const a = staged(), b = staged(), c = course();
  drive(a, c, -c.box, c.len + 1, 33); drive(b, c, -c.box, c.len + 1, 33);
  eq('same drive, same result', a.result, b.result);
}

// ---- The drag strip: two lanes 7.4 m apart on a 400 m course at an odd angle ------------------------------------------------
const LANES = { lane: 3.3, lanes: [3.7, -3.7] };
function strip() { return Object.assign(C.course({ x: 40, z: 9, yaw: 2.1, len: 400, lane: 3.3, box: 40 }), LANES); }
function dragRules(over = {}) { return Object.assign({ stageM: 1.7, stageKmh: 3, holdSec: 1, amberSec: 0.5, rollM: 0.35, stallKmh: 3, stallSec: 2, maxSec: 60, coolSec: 5 }, over); }
/** Steps a drag with the front axle at (u, v) doing kmh. */
function dstep(run, c, u, v, kmh, r = dragRules(), dt = DT, away = false) { const p = at(c, u, v); return C.dragStep(run, c, { x: p.x, z: p.z, kmh, dt, away }, r); }
/** Stages in a lane and holds until the light wanted ('tree', 'amber', 'green'). */
function toLight(run, c, v, want, r = dragRules()) { const evs = []; for (let i = 0; i < 1200; i++) { const e = dstep(run, c, -0.5, v, 0, r); if (e) evs.push(e); if (e === want) break; } return evs; }
/** Leaves at u0 and holds kmh to the end. Returns the events. */
function dash(run, c, v, kmh, u0 = -0.5, r = dragRules()) { const evs = []; for (let u = u0; u < c.len + 4 && run.phase !== 'done'; u += kmh / 3.6 * DT) { const e = dstep(run, c, u, v, kmh, r); if (e) evs.push(e); } return evs; }
{ // staging and the lights
  const c = strip(), run = C.dragCreate();
  eq('rolling up is not staging', dstep(run, c, -0.5, 3.7, 20), ''); eq('short of the line is not staging', dstep(run, c, -4, 3.7, 0), ''); eq('over the line is not staging', dstep(run, c, 1, 3.7, 0), '');
  eq('between the lanes is not staging', dstep(run, c, -0.5, 0.2, 0), ''); eq('stopped on the line stages', dstep(run, c, -0.5, 3.7, 0), 'staged'); eq('and says which lane', run.lane, 0);
  eq('three ambers and a green', toLight(run, c, 3.7, 'green'), ['tree', 'amber', 'amber', 'green']); eq('green is lamp 4', run.lights, 4);
  const b = C.dragCreate(); dstep(b, c, -0.5, -3.7, 0); eq('the other lane is lane 1', b.lane, 1); eq('rolling back off the line unstages', dstep(b, c, -6, -3.7, 0), 'unstaged');
  const w = C.dragCreate(), R = dragRules({ holdSec: 1e9 }); for (let i = 0; i < 900; i++) dstep(w, c, -0.5, 3.7, 0, R); eq('the lights wait for the other lane', w.phase, 'staged');
}
{ // a clean run: the time is line to line, whatever you did at the lights
  const c = strip(), run = C.dragCreate(); toLight(run, c, 3.7, 'green'); for (let i = 0; i < 30; i++) dstep(run, c, -0.5, 3.7, 0);
  const evs = dash(run, c, 3.7, 144); eq('go, sixty feet, finish', evs, ['go', 'sixty', 'finish']); const q = run.result;
  near('400 m at 40 m/s is 10 s', q.time, 10, 0.002); near('60 feet on the way', q.sixty, (18.3 - 0.35) / 40, 0.002); near('half a second late off the line, and the roll', q.rt, 0.5 + 2 * DT + 0.85 / 40, 0.01); near('the heat counts from the green', q.total, q.rt + q.time, 1e-9); eq('no red light', q.foul, false); eq('the speed at the finish', q.kmh, 144);
  const slow = C.dragCreate(); toLight(slow, c, 3.7, 'green'); for (let i = 0; i < 30; i++) dstep(slow, c, -0.5, 3.7, 0); let u = -0.5, dt = 1 / 20; while (slow.phase !== 'done') { u += 40 * dt; dstep(slow, c, u, 3.7, 144, dragRules(), dt); } near('the same time at 20 steps a second', slow.result.time, q.time, 0.002);
  const odd = C.dragCreate(); toLight(odd, c, 3.7, 'green'); dash(odd, c, 3.7, 37 * 3.6); near('to the thousandth, wherever the line falls between two steps', odd.result.time, 400 / 37, 0.001);
}
{ // leaving early: a red light, but the clock still runs
  const c = strip(), run = C.dragCreate(); toLight(run, c, -3.7, 'tree'); const evs = dash(run, c, -3.7, 144); eq('the foul comes first', evs[0], 'foul'); ok('early by a second and a half or so', run.result.rt < -1.2); eq('red', run.result.foul, true); near('the time stands', run.result.time, 10, 0.002);
}
{ // ways to lose a run
  const c = strip(); let run = C.dragCreate(); toLight(run, c, 3.7, 'green'); dstep(run, c, 1, 3.7, 60); let e = ''; for (let u = 1; u < 200 && e !== 'fail'; u += 1) e = dstep(run, c, u, 3.7 - u * 0.1, 60); eq('over the centre line ends it', [e, run.result.why], ['fail', 'cross']);
  run = C.dragCreate(); toLight(run, c, 3.7, 'green'); dstep(run, c, 1, 3.7, 60); e = ''; for (let i = 0; i < 400 && e !== 'fail'; i++) e = dstep(run, c, 120, 3.7, 0); eq('stopping ends it', [e, run.result.why, Math.round(run.result.frac * 100)], ['fail', 'stall', 30]);
  run = C.dragCreate(); toLight(run, c, 3.7, 'green'); eq('getting out ends it', [dstep(run, c, -0.5, 3.7, 0, dragRules(), DT, true), run.result.why], ['fail', 'left']);
  e = ''; for (let i = 0; i < 400 && e !== 'ready'; i++) e = dstep(run, c, -30, 3.7, 0) || e; eq('then the lane opens again', [e, run.phase], ['ready', 'idle']);
}
{ // the other lane
  near('starts from rest', C.dragAt(16, 400, 0).u, 0, 0); near('reaches the finish on its time', C.dragAt(16, 400, 16).u, 400, 1e-6); near('and has no jump there', C.dragAt(16, 400, 16.001).u - C.dragAt(16, 400, 15.999).u, 0.076, 0.01);
  let last = -1, up = true; for (let t = 0; t < 16; t += 0.1) { const q = C.dragAt(16, 400, t); if (q.u < last) up = false; last = q.u; } ok('never goes backwards', up); eq('rolls to a stop', C.dragAt(16, 400, 60).v, 0); near('stays where it stopped', C.dragAt(16, 400, 60).u, C.dragAt(16, 400, 90).u, 1e-9);
  const L = [{ name: 'A', time: 15 }, { name: 'B', time: 17 }, { name: 'C', time: 20 }]; eq('first up is the slowest', C.rival(L, null).name, 'C'); eq('then the next one you have not beaten', C.rival(L, { time: 18 }).name, 'B'); eq('beat them all and it is the quickest', C.rival(L, { time: 14 }).name, 'A'); eq('a run that never finished moves you nowhere', C.rival(L, { frac: 0.4 }).name, 'C');
}

// ---- The trial: a 300 m circuit -----------------------------------------------------------------------------------------------
function trialRules(over = {}) { return Object.assign({ boxM: 11, stageKmh: 3, pegSec: 5, pullSec: 20, cutM: 16, maxSec: 600, coolSec: 5 }, over); }
/** One step of a trial at circuit metre s (less than 0: before the line). */
function tstep(run, s, kmh, more = {}, r = trialRules()) { return C.trialStep(run, Object.assign({ on: true, s: ((s % run.len) + run.len) % run.len, kmh, dt: DT, away: false, pegs: 0, pull: false }, more), r); }
function round(run, s0, s1, kmh, r = trialRules(), more = () => ({})) { const evs = []; for (let s = s0; s < s1 && run.phase !== 'done'; s += kmh / 3.6 * DT) { const e = tstep(run, s, kmh, more(s), r); if (e) evs.push(e); } return evs; }
{ // a clean round
  const run = C.trialCreate(300); eq('driving through the box is not staging', tstep(run, -6, 20), ''); eq('stopped in the box is', tstep(run, -6, 0), 'staged'); for (let i = 0; i < 600; i++) tstep(run, -6, 0); eq('it waits for you', run.phase, 'staged'); eq('the clock has not started', run.t, 0);
  eq('go, then finish', round(run, -6, 303, 36), ['go', 'finish']); near('300 m at 10 m/s', run.result.time, 30, 0.002); eq('nothing added', [run.result.pen, run.result.pegs, run.result.pulls], [0, 0, 0]);
}
{ // penalties go on the time
  const run = C.trialCreate(300); let n = 0, p = 0; tstep(run, -6, 0); const evs = round(run, -6, 303, 36, trialRules(), s => ({ pegs: s > 50 && !n++ ? 2 : 0, pull: s > 120 && !p++ })); eq('a peg call and a pull call', evs, ['go', 'peg', 'pull', 'finish']); eq('two pegs and a pull', run.result.pen, 30); near('time with, clean without', run.result.time - run.result.clean, 30, 1e-9); eq('counted', [run.result.pegs, run.result.pulls], [2, 1]);
}
{ // off the track, and cutting across it
  const run = C.trialCreate(300); tstep(run, -6, 0); round(run, -6, 60, 36); let e = ''; for (let i = 0; i < 60 && !e; i++) e = tstep(run, 60, 10, { on: false }); eq('off it is called', e, 'cut'); eq('coming back on far ahead does not count', tstep(run, 200, 10), ''); ok('still where you left', run.u < 62); eq('coming back where you left does', tstep(run, 62, 10), 'back');
  eq('finish the rest', round(run, 62, 303, 36).pop(), 'finish');
}
{ // the ways a trial ends early
  let run = C.trialCreate(300); tstep(run, -6, 0); round(run, -6, 150, 36); eq('getting out ends it', [tstep(run, 150, 0, { away: true }), run.result.why, Math.round(run.result.frac * 10)], ['fail', 'left', 5]);
  run = C.trialCreate(300); tstep(run, -6, 0); round(run, -6, 30, 36); let e = ''; for (let i = 0; i < 6000 && !e; i++) e = tstep(run, 30, 0, {}, trialRules({ maxSec: 20 })); eq('so does the time limit', [e, run.result.why], ['fail', 'time']); e = ''; for (let i = 0; i < 400 && e !== 'ready'; i++) e = tstep(run, 30, 0) || e; eq('then it is ready again', [e, run.phase], ['ready', 'idle']);
  run = C.trialCreate(300); tstep(run, -6, 0); eq('backing out of the box unstages', tstep(run, -40, 5), 'unstaged');
}

// ---- The championship -----------------------------------------------------------------------------------------------------------
{
  const A = [{ name: 'Al', time: 10 }, { name: 'Bo', time: 12 }, { name: 'Cy', frac: 0.5 }], B = [{ name: 'Bo', time: 30 }, { name: 'Al', time: 40 }];
  let T = C.shield([{ locals: A, mine: null }, { locals: B, mine: null }]); eq('the locals alone', T.map(q => q.name + q.pts), ['Al18', 'Bo18', 'Cy6']); eq('one win each, so the first board breaks it', T.map(q => q.wins), [1, 1, 0]);
  T = C.shield([{ locals: A, mine: { time: 9 } }, { locals: B, mine: null }]); eq('your win pushes them down', T.map(q => q.name + q.pts), ['Bo16', 'Al16', 'You10', 'Cy5']); eq('a board you have not run gives you nothing', T.find(q => q.me).starts, 1);
  T = C.shield([{ locals: A, mine: { time: 9 } }, { locals: B, mine: { time: 20 } }]); eq('two wins is the Shield', [T[0].me, T[0].pts, T[0].wins], [true, 20, 2]); eq('nobody twice', new Set(T.map(q => q.name)).size, T.length);
  eq('what a day pays on', [C.placeAmong({ time: 9 }, A), C.placeAmong({ time: 11 }, A), C.placeAmong({ frac: 0.6 }, A), C.placeAmong({ frac: 0.2 }, A)], [1, 2, 3, 4]);
  eq('a different meet each day, then round again', [0, 1, 2, 3].map(d => C.today(d, ['x', 'y', 'z'])), ['x', 'y', 'z', 'x']); eq('nothing on is nothing on', C.today(3, []), null);
}
{ // the motorsport ground's boards: everything the Shield counts is there, and every local who turns up has something to drive
  const D = window.CATALOGUE, S = D.shield; ok('the Shield counts boards that exist', S.length >= 4 && S.every(id => CAT[id])); ok('and each has eight or fewer locals, so everybody scores', S.every(id => CAT[id].locals.length <= 8));
  for (const id of ['quarter', 'butteDash']) for (const l of (id === 'quarter' ? CAT[id].locals : CAT[id].racers)) { const r = D.sportRigs[l.name]; ok(l.name + ' has a rig', r && (r.draw || D.vehicles[r.v])); ok(l.name + "'s tyres are sold", !r.tyres || !!D.tyres[r.tyres]); }
  ok('a car race is not a bike race', CAT.butteDash.car === true && !CAT.mxOpen.car); ok('the race asks for laps by a setting that is there', !!window.CONFIG[CAT.butteDash.laps]);
}
console.log(fails ? fails + ' of ' + runs + ' failed' : 'all ' + runs + ' passed');
process.exit(fails ? 1 : 0);
