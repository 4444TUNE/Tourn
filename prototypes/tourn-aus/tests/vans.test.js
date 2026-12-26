// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for vans.js (what a caravan weighs, tows like, sways like, uses and cooks): run with `node tests/vans.test.js` from
// the game's folder. No framework, no browser. The vans and vehicles are the game's own catalogue and tuning.
'use strict';
global.window = {};
require('../config.js'); require('../data.js');
const V = require('../vans.js'), C = window.CATALOGUE, D = C.vans, O = C.vanOpts, W = C.vehicles;
const T = new Proxy({}, { get: (_, k) => { if (!window.CONFIG[k]) throw new Error('no knob ' + String(k)); return window.CONFIG[k].value; } });
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
const rec = (id, o = {}) => Object.assign({ kind: id, pack: 'mid', opts: {}, water: D[id].water, batt: D[id].ah, fridge: true, lights: false, cond: 100, nights: 0 }, o);
const kerb = { brumby: 2250, banjo: 2150, troopy: 2350, kestrel: 2200, monarch: 2750 };   // roughly, with a driver
/** Drives a van for some seconds: v(t) km/h, brake(t) 0..1; returns the biggest wag in the last second and the state. */
function drive(def, r, car, sec, v, brake = () => 0, s = { a: 0, w: 0 }) {
  const vc = V.swaySpeed(def, r, car, T, O); let top = 0;
  for (let i = 0; i < sec * 60; i++) { const t = i / 60, push = T.swayRoad * Math.sin(t * 5.1) + T.swayRoad * Math.sin(t * 2.3) + T.swayGust * 4 * Math.sin(t * 0.9); V.swayStep(s, v(t), vc, push, brake(t), T, 1 / 60); if (t > sec - 1.5) top = Math.max(top, V.swaySize(s)); }
  return { top, s, vc };
}

// ---- The catalogue: nothing weighs more than its own plate, and every van has something that can pull it ----
for (const id of Object.keys(D)) { const d = D[id], n = d.name, full = Object.keys(O).reduce((a, k) => (a[k] = true, a), {}), m = V.mass(d, rec(id), T, O), mm = V.mass(d, rec(id, { opts: full }), T, O), g = V.derive(d);
  ok(n + ': loaded and full of water it is under its plate', m <= d.atm && m > d.tare + 100, [m, d.atm]); ok(n + ': with every extra too', mm <= d.atm, [mm, d.atm]);
  ok(n + ': the wheels sit a touch behind the middle', g.nose > g.tail && g.tow === g.nose + d.bar && g.tail > 0.5, g);
  const tows = Object.keys(W).filter(k => V.mayTow(W[k].towKg, d, W[k].name).ok); ok(n + ': something can tow it', tows.length > 0, tows);
  const b = k => V.ball(d, rec(id, { pack: k }), T); ok(n + ': gear up front loads the ball, down the back lifts it', b('front') > b('mid') && b('mid') > b('back') && b('back') >= 5, [b('front'), b('mid'), b('back')]);
  const car = Math.max(...tows.map(k => kerb[k])), share = b('mid') / m; ok(n + ': packed right, about a tenth is on the ball', share > 0.075 && share < 0.125, share);
  const vc = k => V.swaySpeed(d, rec(id, { pack: k }), car, T, O); ok(n + ': packed right it is steady at 100', vc('mid') > 104, vc('mid')); ok(n + ': packed at the back it starts to wag a good deal sooner', vc('back') < vc('mid') - 15 && vc('back') > 55, vc('back')); ok(n + ': the front is steadiest', vc('front') > vc('mid'), vc('front'));
  { const a = V.swaySpeed(d, rec(id, { pack: 'back' }), car, T, O), c = V.swaySpeed(d, rec(id, { pack: 'back', opts: { sway: true } }), car, T, O); ok(n + ': sway control buys speed', Math.abs(c - a - T.swayCtlKmh) < 1.5, [a, c]); }
  const v0 = V.value(d, rec(id), O, T); ok(n + ': sells for less than new, more than scrap', v0 < d.price && v0 > d.price * 0.6, v0); ok(n + ': a knocked-about, much-slept-in one for less', V.value(d, rec(id, { cond: 40, nights: 80 }), O, T) < v0 * 0.75); ok(n + ': extras add to it', V.value(d, rec(id, { opts: { solar: true } }), O, T) > v0);
  ok(n + ': sound needs no repair, damage costs and more costs more', V.repairCost(d, rec(id), T) === 0 && V.repairCost(d, rec(id, { cond: 90 }), T) > 0 && V.repairCost(d, rec(id, { cond: 40 }), T) > V.repairCost(d, rec(id, { cond: 90 }), T));
  ok(n + ': fit for the bitumen', V.safeKmh(d, 'bitumen') === Infinity && V.shake(d, 'bitumen', 130, T) === 0); ok(n + ': gravel is fine at a sensible speed', V.safeKmh(d, 'gravel') >= 55 && V.shake(d, 'gravel', 50, T) === 0, V.safeKmh(d, 'gravel')); ok(n + ': flat out on dirt it is not', V.shake(d, 'dirt', 110, T) > 0);
}
{ const no = V.mayTow(W.brumby.towKg, D.wallaroo, W.brumby.name); ok('the old wagon may not tow the big one, and says why', !no.ok && no.why.includes('3,300') && no.why.includes('2,500') && no.why.includes(W.brumby.name), no); ok('but may tow the family van', V.mayTow(W.brumby.towKg, D.wombat, 'x').ok); }
{ const v = kg => V.swaySpeed(D.wombat, rec('wombat'), kg, T, O); ok('the same van wags sooner behind something light', v(1800) < v(2350) - 3 && v(2350) < v(2750) - 3, [v(1800), v(2350), v(2750)]); }
{ const over = d => V.shake(d, 'gravel', V.safeKmh(d, 'gravel') + 20, T); ok('as far over its own speed, a tough van shakes itself about less', over(D.wallaroo) < over(D.wombat) * 0.8 && over(D.wallaroo) > 0, [over(D.wallaroo), over(D.wombat)]); }
{ const go = (dark) => { const r = rec('wombat', { fridge: false, lights: true }), b = r.batt; V.hours(D.wombat, r, 4, { hour: 12, sun: () => 0, dark: () => dark }, T); return b - r.batt; }; ok('lights left on draw nothing by day, and do by night', go(0) === 0 && Math.abs(go(1) - 4 * T.vanLightA) < 0.01, [go(0), go(1)]); }
{ const a = D.wallaroo, b = D.wombat; ok('the outback van takes a dirt road the road van does not', V.shake(a, 'dirt', 60, T) === 0 && V.shake(b, 'dirt', 60, T) > 0); }
{ const d = D.wombat, r = rec('wombat', { water: 0 }); ok('water is weight: a litre a kilo', V.mass(d, rec('wombat'), T, O) - V.mass(d, r, T, O) === d.water); }

// ---- Sway ----
{ const d = D.wombat, good = rec('wombat'), bad = rec('wombat', { pack: 'back' });
  { const q = drive(d, good, 2250, 40, () => 95); ok('packed right at 95: no wag to speak of', q.top < 0.12, q); }
  { const q = drive(d, bad, 2250, 25, () => 105); ok('packed at the back at 105: it takes over', q.top > 0.7, q); ok('and stays finite', Number.isFinite(q.s.a) && Math.abs(q.s.a) < 0.43, q.s);
    const ease = drive(d, bad, 2250, 14, t => Math.max(45, 105 - 6 * t), () => 0, { a: q.s.a, w: q.s.w }); ok('ease off and it settles', ease.top < 0.15, ease);
    const at = (br) => { const s = { a: 0.2, w: 0 }, vc = q.vc; let m = 0; for (let i = 0; i < 300; i++) { V.swayStep(s, vc * 0.96, vc, 0, br, T, 1 / 60); if (i > 200) m = Math.max(m, V.swaySize(s)); } return m; }; ok('braking feeds it, coasting does not', at(1) > at(0) * 1.3, [at(1), at(0)]); }
  { const s = { a: 0.3, w: 1 }; for (let i = 0; i < 240; i++) V.swayStep(s, 5, 100, 0, 0, T, 1 / 60); ok('at a crawl it just follows', V.swaySize(s) < 0.02, s); }
  ok('it pulls the tail of the vehicle the way it swings', V.swayPull({ a: 0.2, w: 0 }, 2000, 4.5, T) < 0 && V.swayPull({ a: -0.2, w: 0 }, 2000, 4.5, T) > 0); }
ok('wind drag grows with the square of speed, and always holds you back', Math.abs(V.drag(D.wombat, 30) / V.drag(D.wombat, 15) - 4) < 1e-9 && V.drag(D.wombat, -10) < 0);
ok('a van drinks fuel, a big one more', V.fuelFactor(D.bandicoot, 1200) > 1.15 && V.fuelFactor(D.wallaroo, 3200) > V.fuelFactor(D.bandicoot, 1200) + 0.3 && V.fuelFactor(D.wallaroo, 3200) < 2.1, [V.fuelFactor(D.bandicoot, 1200), V.fuelFactor(D.wallaroo, 3200)]);

// ---- Battery, sun, water ----
{ const sun = h => Math.max(0, Math.sin((h - 6) / 12 * Math.PI)), dark = h => (h < 6 || h > 18 ? 1 : 0), c = o => Object.assign({ hour: 17, sun, dark, mains: false, driving: false }, o);
  { const r = V.hours(D.wombat, rec('wombat', { lights: true }), 14, c(), T); ok('a night out runs the battery down, not flat', r.batt < 150 - 20 && r.batt > 60 && V.cold(r), r.batt); }
  { const r = V.hours(D.bandicoot, rec('bandicoot'), 72, c(), T); ok('no sun on the lid: three days and the fridge is warm', r.batt === 0 && !V.cold(r), [r.batt, r.warm]); }
  { const r = V.hours(D.wallaroo, rec('wallaroo', { lights: true }), 240, c(), T); ok('the outback van lives off the sun', r.batt > 100 && V.cold(r), r.batt); }
  { const r = V.hours(D.bandicoot, rec('bandicoot', { batt: 10 }), 8, c({ mains: true }), T); ok('power at the site fills it', r.batt === D.bandicoot.ah && V.cold(r), r.batt); }
  { const r = V.hours(D.bandicoot, rec('bandicoot', { batt: 10 }), 3, c({ hour: 22, driving: true }), T); ok('so does a drive', r.batt > 40, r.batt); }
  { const a = V.hours(D.wombat, rec('wombat', { fridge: false }), 24, c(), T); ok('switched off, nothing drains', a.batt === 150); }
  { const a = V.hours(D.wombat, rec('wombat', { lights: true }), 14, c(), T).batt, r = rec('wombat', { lights: true }); for (let i = 0; i < 14; i++) V.hours(D.wombat, r, 1, c({ hour: (17 + i) % 24 }), T); ok('an hour at a time is the same as all at once', Math.abs(a - r.batt) < 0.5, [a, r.batt]); }
  { const g = V.gear(D.quokka, { battery: true, solar: true }); ok('extras add up', g.ah === 200 && g.solar === 360, g); }
  { const r = rec('quokka', { water: 10 }); ok('water runs out, and never goes below nothing', V.use(r, 6) && !V.use(r, 6) && r.water === 4, r.water); } }

// ---- Cooking ----
{ const cook = (rate, at) => { const c = V.cookStart(rate); let i = 0; while (c.done.length < 2 && i++ < 9000) { V.cookStep(c, 1 / 60); if (c.heat >= at) V.cookTurn(c); } return Object.assign(V.cookResult(c), { t: i / 60 }); };
  for (const k of Object.keys(C.tucker)) { const q = C.tucker[k], a = cook(q.rate, 0.74); ok(q.name + ': turned on time is perfect', a.word === 'perfect' && a.score === 1, a); ok(q.name + ': takes a few seconds, not a minute', a.t > 4 && a.t < 16, a.t); }
  { const a = cook(0.2, 1.1), b = cook(0.2, 0.3), g = cook(0.2, 0.62); ok('left too long it burns', a.word === 'burnt' && a.score < 0.2, a); ok('rushed it is raw', b.word === 'raw in the middle' && b.score < 0.3, b); ok('near enough is good', g.score > 0.75 && g.score < 1, g); }
  { const c = V.cookStart(0.2); V.cookTurn(c); V.cookTurn(c); const n = c.done.length; V.cookTurn(c); V.cookStep(c, 1); ok('done is done', n === 2 && c.done.length === 2 && c.heat === 0); }
  ok('no side is worth more than one', [0, 0.3, 0.68, 0.74, 0.8, 0.9, 1.2].every(h => V.sideScore(h) >= 0 && V.sideScore(h) <= 1) && V.sideScore(0.74) === 1 && V.sideScore(0) === 0 && V.sideScore(1.2) === 0); }

// ---- A night, the log, a site ----
ok('a bed, a feed and company, each worth something', V.rest(1, true, T) > V.rest(1, false, T) && V.rest(1, false, T) > V.rest(0, false, T) && V.rest(0, false, T) > 0 && V.rest(5, false, T) === V.rest(1, false, T));
{ const L = V.newLog(); ok('a new place counts once', V.logNight(L, 'A', 0, 0, 400) && !V.logNight(L, 'A', 90, 0, 400) && V.logNight(L, 'B', 900, 0, 400) && L.nights === 3 && L.places.length === 2 && L.places[0].n === 2, L); for (let i = 0; i < 90; i++) V.logNight(L, 'p' + i, 5000 * i + 9000, 0, 400); ok('and the log does not grow for ever', L.places.length <= 60); }
{ const L = V.newLog(), at = (x) => V.logNight(L, 'c' + x, x, 0, 400); at(0); at(2000); const n0 = L.nights; ok('a job counts camps from when it starts', V.campsSince(L, n0) === 0 && V.campsSince(L, 0) === 2, L); at(0); at(0); ok('two nights in one place is one camp, and an old camp counts again', V.campsSince(L, n0) === 1, L); at(4000); at(6000); ok('three nights in three places is three', V.campsSince(L, n0) === 3 && L.nights === 6, L); }
{ const s = { x: 100, z: 50, yaw: 0.6 }, f = (a, b, t) => V.siteFit(100 + a * Math.cos(0.6) + b * Math.sin(0.6), 50 - a * Math.sin(0.6) + b * Math.cos(0.6), 0.6 + t, s, T);
  ok('square in the middle is in', f(0, 0, 0).ok && f(1, -2, 0.1).ok); ok('off to the side is not', !f(1.6, 0, 0).ok && !f(-1.6, 0, 0).ok && f(1.6, 0, 0).side > 1.5); ok('nor half out of it', !f(0, 3.2, 0).ok); ok('nor crooked', !f(0, 0, 0.4).ok); ok('nose out or nose in, either will do', f(0, 0, Math.PI).ok && f(0, 0, -Math.PI + 0.1).ok); }

console.log(fails ? fails + ' of ' + runs + ' FAILED' : 'all ' + runs + ' passed'); process.exit(fails ? 1 : 0);
