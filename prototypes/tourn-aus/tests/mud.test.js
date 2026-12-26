// PROTOTYPE - NOT FOR PRODUCTION
// Question: does what you build decide how far you get in the mud, and how quick you are down the strip?
// Date: 2026-12-26
// Run: node tests/mud.test.js
// The game's own vehicles (vehicle.js) on its own ground (world.js, sport.js) in Node: full throttle, straight ahead. No browser and no
// Jolt, so the ground is the height field alone. Every figure is SIMULATED and only compared with the others here.
'use strict';
const load = require('./vehicle-ctx.js'), vm = require('vm');
const c = load(['sea.js', 'mx.js', 'sport.js', 'world.js', 'vehicle.js']); vm.runInContext('this.World = World;', c);
const { Vehicle, World } = c, DT = 1 / 60;
let runs = 0, fails = 0;
function ok(name, pass) { runs++; if (!pass) { fails++; console.log('FAIL ' + name); } }

/** Full throttle down a course from back metres short of its line. o: { build, back, psi, low, drive4, assist, v (metres left) }. Returns { t, far (m), kmh, shifts }. */
function run(id, o) {
  const C = World.COURSES[id], car = Vehicle.create(Object.assign(Vehicle.newBuild(o.v || 'brumby'), o.build), C.x, C.z, C.yaw), f = car.d.v.wheelbase / 2, s = Math.sin(C.yaw), k = Math.cos(C.yaw), lane = o.lane || 0;
  Vehicle.place(car, C.x - s * (f + o.back) + k * lane, C.z - k * (f + o.back) - s * lane, C.yaw); car.drive4 = o.drive4 !== false; car.low = !!o.low; car.psi = o.psi; car.assist = o.assist || 0; let t = 0, t0 = null, far = 0, still = 0, shifts = 0, gear = car.gear, sank = 0;
  for (let i = 0; i < 60 * 60; i++) {
    const x = car.pos.x + s * f - C.x, z = car.pos.z + k * f - C.z, u = x * s + z * k, v = x * k - z * s; let e = Vehicle.yawOf(car) - C.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); car.steer = Math.max(-0.5, Math.min(0.5, -e * 1.4 - (v - lane) * 0.09));
    Vehicle.control(car, { up: 1, down: 0, hand: false }, DT); Vehicle.step(car, DT); t += DT; if (t0 === null && u > 0.3) t0 = t; far = Math.max(far, u); sank = Math.max(sank, car.mudDeep); if (car.gear !== gear) { shifts++; gear = car.gear; }
    if (u >= C.len) return { t: t - t0, far: C.len, kmh: car.kmh, shifts, sank }; still = car.speed < 0.35 ? still + DT : 0; if (still > 1.6 && t > 3 || car.failure) break;
  }
  return { t: null, far, kmh: car.kmh, shifts, sank };
}
const V8 = { engine: 'redline60', tyres: 'at33', lift: true, fuelScrew: true };
{ // the mud pit
  const stock = run('mudBog', { back: 12, psi: 20 }), hard = run('mudBog', { back: 12, psi: 36 }), two = run('mudBog', { back: 12, psi: 20, drive4: false }), built = run('mudBog', { back: 12, psi: 20, build: V8 }), easy = run('mudBog', { back: 12, psi: 20, assist: 0.7 }), say = q => (q.t ? 'out in ' + q.t.toFixed(1) + ' s' : q.far.toFixed(0) + ' m');
  console.log('mud: stock ' + say(stock) + ', at road pressure ' + say(hard) + ', in two-wheel drive ' + say(two) + ', V8 on 33s ' + say(built) + ', with the first run\'s help ' + say(easy));
  ok('a stock wagon gets a fair way and stops', !stock.t && stock.far > 22 && stock.far < 45); ok('soft tyres are no worse', stock.far >= hard.far - 1); ok('two-wheel drive stops well short', two.far < stock.far * 0.75); ok('it gets deep under the wheels', stock.sank > 0.2);
  ok('a built V8 on 33s and soft tyres gets right across', built.t !== null && built.t < 12); ok("the first run's help would cross it, which is why the events turn it off (Motor.fair)", easy.t !== null);
}
{ // the quarter mile
  const stock = run('quarter', { back: 0.3, psi: 36, lane: 3.7, drive4: false }), built = run('quarter', { back: 0.3, psi: 36, lane: 3.7, build: V8 }), spin = run('quarter', { back: 0.3, psi: 36, lane: 3.7, build: V8, drive4: false });
  console.log('quarter: stock ' + stock.t.toFixed(2) + ' s, V8 ' + built.t.toFixed(2) + ' s, V8 in two-wheel drive ' + spin.t.toFixed(2) + ' s at ' + spin.kmh.toFixed(0) + ' km/h in ' + spin.shifts + ' changes');
  ok('a stock wagon takes about twenty seconds', stock.t > 18 && stock.t < 21.5); ok('the V8 is three seconds quicker or more', stock.t - built.t > 3); ok('four-wheel drive gets it off the line', built.t < spin.t); ok('wheelspin does not send the gearbox hunting: ' + spin.shifts, spin.shifts <= 5);
}
console.log(fails ? fails + ' of ' + runs + ' failed' : 'all ' + runs + ' passed'); process.exit(fails ? 1 : 0);
