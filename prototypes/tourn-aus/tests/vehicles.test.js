// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for the vehicle roster (data.js vehicles, vehicle.js derive and bodyBoxes): run with
// `node tests/vehicles.test.js` from the game's folder. vehicle.js runs in a Node vm with three.js and a flat World
// (tests/vehicle-ctx.js). The Gibber Wagon's numbers are compared with fixtures written from iteration 22's code, so
// making the vehicle data-driven cannot change how the wagon drives.
'use strict';
const load = require('./vehicle-ctx.js');
const OLD_DERIVE = require('./fixtures/brumby-derive-22.json'), OLD_BOXES = require('./fixtures/brumby-boxes-22.json');
let fails = 0, runs = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got).slice(0, 300), 'want', JSON.stringify(want).slice(0, 300)); } }
function ok(name, cond) { eq(name, !!cond, true); }
const ctx = load(), V = ctx.Vehicle, C = ctx.CATALOGUE, T = ctx.tune;
const plain = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) {
  if (k === 'v' || k === 'e' || k === 'gb' || k === 't') continue;
  if (v && v.isVector3) r[k] = [v.x, v.y, v.z];
  else if (Array.isArray(v)) r[k] = v.map(x => x && x.isVector3 ? [x.x, x.y, x.z] : (x && typeof x === 'object' ? plain(x) : x));
  else if (v && typeof v === 'object') r[k] = plain(v); else r[k] = v; } return r; };
const build = (b, id) => Object.assign(V.newBuild(id), b);
const IDS = Object.keys(C.vehicles);

{ // the Gibber Wagon derives exactly as it did before the roster
  for (const { build: b, d } of OLD_DERIVE) {
    const now = plain(V.derive(build(b)));
    const was = {}; for (const k of Object.keys(d)) was[k] = now[k];
    eq('wagon derive unchanged: ' + JSON.stringify(b), was, d);
  }
  for (const { build: b, boxes } of OLD_BOXES) eq('wagon collision boxes unchanged: ' + JSON.stringify(b), V.bodyBoxes(V.derive(build(b))), boxes);
  eq('an old save\'s build (no vehicle key) is the wagon', V.vehicleOf({ engine: 'coastline42' }), C.vehicles.brumby);
  eq('the wagon\'s new build has no vehicle key (old saves and new ones match)', 'vehicle' in V.newBuild(), false);
}
{ // every vehicle in the roster is complete and drivable
  ok('at least five vehicles', IDS.length >= 5);
  for (const id of IDS) {
    const v = C.vehicles[id], e = C.engines[v.stockEngine], gb = C.gearboxes[v.gearbox];
    ok(id + ': has a stock engine and a gearbox in the catalogue', e && gb);
    ok(id + ': has a price knob in config.js', v.price && T[v.price] > 0);
    ok(id + ': has a year and a kind', v.year > 1950 && (v.kind === 'wagon' || v.kind === 'ute'));
    ok(id + ': its name is labelled fictional or it is the wagon', id === 'brumby' || /Fictional/.test(v.note));
    const d = V.derive(build({}, id));
    ok(id + ': mass is sane (1.4 to 3 t)', d.mass > 1400 && d.mass < 3000);
    ok(id + ': front axle carries 45-65%', d.frontShare > 0.45 && d.frontShare < 0.65);
    ok(id + ': springs hold it up at rest (static sag under the travel)', d.wheels.every(w => w.c0 > 0.05 && w.c0 < v.susTravel));
    ok(id + ': the belly is above the ground at rest', d.contacts[0].y + d.cgH > 0.15);
    ok(id + ': the roof is above the belt line', d.shape.roofY > d.shape.beltY);
    ok(id + ': the intake is above the belly', d.intake.y > d.contacts[0].y);
    eq(id + ': gears come from its gearbox', d.gears, gb.ratios.length);
    eq(id + ': the tank is its own (or the knob for the wagon)', d.tank, v.tank || T.tankSize);
    const B = V.bodyBoxes(d);
    ok(id + ': every collision box has size', B.every(b => b[0] > 0 && b[1] > 0 && b[2] > 0));
    ok(id + ': the boxes reach the bumpers (within 0.2 m of each end)', Math.abs(Math.max(...B.map(b => b[5] + b[2])) - (v.dims.length / 2 - d.cgZ)) < 0.2 && Math.abs(Math.min(...B.map(b => b[5] - b[2])) + (v.dims.length / 2 + d.cgZ)) < 0.2);
    ok(id + ': the boxes reach the roof', Math.abs(Math.max(...B.map(b => b[4] + b[1])) - (d.shape.roofY - d.cgH)) < 0.02);
    const pk = Math.max(...e.torque.map(p => p[1])) * (e.boost ? 1 + e.boost.torqueGain : 1);
    ok(id + ': the stock engine is inside its gearbox\'s rating', pk <= gb.torqueRating * 1.02);
  }
  ok('a ute has tray corners as contacts', V.derive(build({}, 'banjo')).contacts.length === V.derive(build({}, 'brumby')).contacts.length + 2);
  for (const id of IDS.filter(i => C.vehicles[i].kind === 'ute')) { const d = V.derive(build({}, id)), t = V.bodyBoxes(d)[5]; ok(id + ': the tray box runs from the cab to the tail', Math.abs((t[5] - t[2]) + (C.vehicles[id].dims.length / 2 - 0.06 + d.cgZ)) < 0.02 && Math.abs((t[5] + t[2]) - (d.shape.cab[0] - d.cgZ)) < 0.02); }
  ok('a ute has a tray collision box', V.bodyBoxes(V.derive(build({}, 'kestrel'))).length === 6);
  ok('the six-speed autos have six gears', V.derive(build({}, 'kestrel')).gears === 6 && V.derive(build({}, 'monarch')).gears === 6);
  ok('the troopy\'s intake sits higher than the wagon\'s', V.derive(build({}, 'troopy')).intake.y + V.derive(build({}, 'troopy')).cgH > V.derive(build({})).intake.y + V.derive(build({})).cgH);
  ok('the heavy V8 wagon is the heaviest', IDS.every(id => V.derive(build({}, id)).mass <= V.derive(build({}, 'monarch')).mass));
  ok('the old single-cab is the lightest', IDS.every(id => V.derive(build({}, id)).mass >= V.derive(build({}, 'banjo')).mass));
  eq('a new build of another vehicle takes its stock engine', V.newBuild('kestrel').engine, 'kestrel28');
  eq('a new build takes its first colour when none is given', V.newBuild('troopy').paint, C.vehicles.troopy.colours[0]);
  eq('a new build keeps the colour it is given', V.newBuild('troopy', '#a43a2a').paint, '#a43a2a');
}
{ // a lift and bigger tyres raise every vehicle the same way they raise the wagon
  for (const id of IDS) {
    const a = V.derive(build({}, id)), b = V.derive(build({ lift: true, tyres: 'at33' }, id));
    ok(id + ': lift and 33s raise the belly', b.contacts[0].y + b.cgH > a.contacts[0].y + a.cgH + 0.05);
    ok(id + ': a snorkel raises the intake', V.derive(build({ snorkel: true }, id)).intake.y > a.intake.y + 0.8);
  }
}
{ // changing vehicle under the driver: every per-contact list follows the new body
  const car = V.create(V.newBuild(), 0, 0, 0), n0 = car.cgh.length;
  for (const id of IDS) { car.build = V.newBuild(id); V.rebuild(car); eq(id + ': one ground sample a contact point after a swap', car.cgh.length, car.d.contacts.length); }
  car.build = V.newBuild(); V.rebuild(car); eq('and back to the wagon', car.cgh.length, n0);
  const keep = car.cgh; car.build.lift = true; V.rebuild(car); ok('a refit of the same vehicle keeps its samples', car.cgh === keep);
}
{ // engine swaps: an adapter fits a gearbox that exists, and the Troopy can take the Ironbark
  const bells = new Set(Object.values(C.gearboxes).map(g => g.bellPattern));
  for (const a of C.adapters) ok('adapter "' + a.name + '" fits a gearbox in the catalogue', bells.has(a.to));
  const fits = id => C.adapters.some(a => a.from === C.engines.ironbark59.bellPattern && a.to === C.gearboxes[C.vehicles[id].gearbox].bellPattern && a.stocked);
  ok('the Ironbark goes into the wagon and the Troopy', fits('brumby') && fits('troopy'));
}
{ // water: only what the wagon stands in can drown it, and deep water floats it instead of throwing it about
  const world = (bed, water) => ({ height: () => bed, waterAt: () => water, normalAt: (x, z, o) => { o.x = 0; o.y = 1; o.z = 0; return o; }, sample: () => ({ h: bed, surf: 'gravel', water, road: '', rock: 0, dune: 0 }) });
  const at = (water, kmh, sec, b = {}) => { const c = load(['vehicle.js'], {}); c.World = world(0, water); const W = c.Vehicle, car = W.create(Object.assign(W.newBuild(), b), 0, 0, 0); car.running = true; let top = -9, low = 9; for (let i = 0; i < sec * 60; i++) { if (kmh) { car.vel.z = kmh / 3.6; car.vel.x = 0; } W.step(car, 1 / 60); top = Math.max(top, car.pos.y); low = Math.min(low, car.pos.y); } return { car, top, low }; };
  ok('60 on a causeway with the creek half a metre below it never floods the engine', !at(-0.5, 60, 2).car.failure, at(-0.5, 60, 2).car.failure);
  ok('flat out beside the sea on dry sand it never does either', !at(-0.05, 90, 2).car.failure);
  ok('charging into half a metre of water still does', at(0.5, 40, 2).car.failure === 'flooded', at(0.5, 40, 2).car.failure);
  ok('walked in, it does not', !at(0.5, 6, 2).car.failure);
  ok('and a snorkel lets it go faster', !at(0.5, 25, 2, { snorkel: true }).car.failure);
  const f = at(2.5, 0, 8); ok('in deep water it bobs near the surface and is not thrown out of it', Number.isFinite(f.car.pos.y) && f.top < 3.2, [f.car.pos.y, f.top]);
}
{ // the automatic on gravel, pedal to the floor: the gap in the drive while it changes is not a hill, so it must not drop straight back down
  const drive = (id, surf, slope, sec, v0 = 0) => { const c = load(['vehicle.js'], {}), n = Math.hypot(1, slope); c.World = { height: (x, z) => z * slope, waterAt: () => -99, normalAt: (x, z, o) => { o.x = 0; o.y = 1 / n; o.z = -slope / n; return o; }, sample: (x, z) => ({ h: z * slope, surf, water: -99, road: '', rock: 0, dune: 0 }) };
    const W = c.Vehicle, car = W.create(W.newBuild(id), 0, 0, 0); car.running = true; car.vel.z = v0 / 3.6; let shifts = 0, g = car.gear, held = false; for (let i = 0; i < sec * 60; i++) { car.throttle = 1; car.brake = 0; car.handbrake = 0; W.step(car, 1 / 60); if (car.holdT > 0) held = true; if (car.gear !== g) { shifts++; g = car.gear; } } return { kmh: car.speed * 3.6, shifts, gear: car.gear, held }; };
  for (const id of IDS) { const r = drive(id, 'gravel', 0.01, 20); ok(id + ': a gentle rise on gravel, flat out for 20 s, gets well past second gear without hunting ' + JSON.stringify(r), r.kmh > 60 && r.shifts <= 5); }
  { const r = drive('brumby', 'grass', 0.02, 20); ok('and the same across spinifex ' + JSON.stringify(r), r.kmh > 60 && r.shifts <= 8); }
  { const r = drive('brumby', 'sand', 0.05, 12, 45); ok('in soft sand it changes down as it always did, with no holding on: Beer Hill was built round that ' + JSON.stringify(r), r.shifts > 0 && !r.held); }
  for (const id of ['brumby', 'troopy']) { const hill = drive(id, 'gravel', 0.12, 20); ok(id + ': up a long hill it holds a low gear and does not hunt ' + JSON.stringify(hill), hill.gear <= 2 && hill.shifts <= 8 && hill.kmh > 15); }
}
console.log(fails ? fails + ' of ' + runs + ' FAILED' : 'all ' + runs + ' passed');
process.exit(fails ? 1 : 0);
