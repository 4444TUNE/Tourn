// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for fishing.js: run with `node tests/fishing.test.js` from the game's folder. No framework, no
// browser. The fixtures are the game's own catalogue (data.js) and tuning (config.js); the random source is
// a fixed-seed generator, so every case gives the same answer every run.
'use strict';
global.window = {};
require('../config.js'); require('../data.js'); require('../fishing.js');
const F = window.Fishing, CAT = window.CATALOGUE;
const TUNE = new Proxy({}, { get: (_, k) => window.CONFIG[k].value });
let fails = 0, runs = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } }
function ok(name, cond) { eq(name, !!cond, true); }
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function fresh(seed = 1, over = {}) { // a tuning copy with overrides, and a seeded rng
  const t = new Proxy({}, { get: (_, k) => (k in over ? over[k] : TUNE[k]) });
  F.init(CAT, t, seeded(seed));
}
/** Runs a fight to its end with a fixed reel pattern; returns the end event and the fight. */
function fightOut(fish, rod, drag, habitat, reelFn, maxT = 600) {
  const f = F.newFight(fish, rod, 40, drag, habitat); let ev = '', t = 0;
  while (t < maxT) { ev = F.stepFight(f, reelFn(f, t), 1 / 60); t += 1 / 60; if (['snap', 'slack', 'tear', 'snag', 'spooled', 'landed'].includes(ev)) break; }
  return { ev, f, t };
}

{ // the clock: parts of the day
  fresh();
  eq('6am is dawn', F.period(6), 'dawn'); eq('noon is day', F.period(12), 'day'); eq('6pm is dusk', F.period(18), 'dusk'); eq('11pm is night', F.period(23), 'night');
  eq('hours wrap past midnight', F.period(24 + 6), 'dawn');
}
{ // the tide rises and falls across its period
  fresh(); const p = TUNE.tidePeriod;
  const a = F.tide(0).rising, b = F.tide(p / 2).rising;
  ok('tide is rising half the period and falling the other half', a !== b);
  ok('tide height stays inside its range', Math.abs(F.tide(3.1).h) <= TUNE.tideRange / 2 + 1e-9);
}
{ // only species that live in the habitat and take the bait can bite
  fresh();
  const surf = F.weights({ habitat: 'surf', bait: 'pilchard', hour: 18, abs: 18, dist: 50 }).map(w => w[0]);
  ok('surf with pilchard includes tailor', surf.includes('tailor'));
  ok('surf has no barramundi', !surf.includes('barramundi'));
  const creekLure = F.weights({ habitat: 'creek', bait: 'lure', hour: 6, abs: 6, dist: 20 }).map(w => w[0]);
  ok('creek with a lure includes barramundi', creekLure.includes('barramundi'));
  ok('no whiting weight where whiting do not live', !F.weights({ habitat: 'wreck', bait: 'prawn', hour: 12, abs: 12, dist: 20 }).some(w => w[0] === 'whiting'));
}
{ // tailor bite best at the change of light
  fresh();
  const w = h => F.weights({ habitat: 'surf', bait: 'pilchard', hour: h, abs: h, dist: 60 }).find(x => x[0] === 'tailor')[1];
  ok('tailor weigh more at dusk than at noon', w(18) > w(12) * 3);
}
{ // a cast outside a species' range counts for less
  fresh();
  const w = d => F.weights({ habitat: 'surf', bait: 'squid', hour: 22, abs: 22, dist: d }).find(x => x[0] === 'mulloway')[1];
  ok('mulloway weigh less on a short cast', w(15) < w(80));
}
{ // pick only ever returns a species that can bite here
  fresh(7);
  const seen = new Set(); for (let i = 0; i < 500; i++) seen.add(F.pick({ habitat: 'creek', bait: 'prawn', hour: 7, abs: 7, dist: 15 }));
  const allowed = new Set(F.weights({ habitat: 'creek', bait: 'prawn', hour: 7, abs: 7, dist: 15 }).map(w => w[0]));
  ok('every picked species is allowed here', [...seen].every(s => allowed.has(s)));
  ok('more than one species turns up', seen.size > 3);
  eq('nothing bites with a bait nothing takes', F.pick({ habitat: 'rocks', bait: 'nothing', hour: 7, abs: 7, dist: 15 }), '');
}
{ // sizes stay in range and weight follows length
  fresh(3);
  for (let i = 0; i < 200; i++) { const f = F.makeFish('barramundi'); if (f.len < 45 || f.len > 120) { ok('barramundi length in range', false); break; } }
  eq('a 100 cm mulloway weighs wa kg', F.weightOf('mulloway', 100), CAT.fish.mulloway.wa);
  ok('a longer fish is heavier', F.weightOf('tailor', 60) > F.weightOf('tailor', 40));
}
{ // what must go back: undersize, release-only, bag limit
  fresh();
  eq('undersize tailor goes back', F.mustRelease({ sp: 'tailor', len: 28 }, 0).startsWith('Undersize'), true);
  eq('legal tailor can be kept', F.mustRelease({ sp: 'tailor', len: 45 }, 0), '');
  eq('a shark is release only', F.mustRelease({ sp: 'shark', len: 150 }, 0), CAT.fish.shark.releaseWhy);
  eq('past the bag limit goes back', F.mustRelease({ sp: 'mulloway', len: 100 }, 2).startsWith('Bag limit'), true);
}
{ // waiting: a bait sitting in a good spot gets a bite, then a take you can strike
  fresh(11);
  const w = F.newWait({ habitat: 'surf', bait: 'pilchard', hour: 18, abs: 18, dist: 60 });
  let ev = '', t = 0; while (t < 120 && ev !== 'bite') { ev = F.stepWait(w, 1 / 60, false); t += 1 / 60; }
  eq('a bite comes within two minutes', ev, 'bite');
  let takeAt = -1; t = 0; while (t < 10) { const e = F.stepWait(w, 1 / 60, false); t += 1 / 60; if (e === 'take') { takeAt = t; break; } if (e === 'steal') break; }
  if (takeAt >= 0) eq('a strike in the take window is not early', ['hooked', 'missed'].includes(F.strike(w)), true);
}
{ // a strike while it is only nibbling is early
  fresh(5);
  const w = F.newWait({ habitat: 'surf', bait: 'prawn', hour: 10, abs: 10, dist: 15 }); w.phase = 'nibble'; w.sp = 'whiting'; w.phT = 2;
  eq('strike on a nibble is early', F.strike(w), 'early');
}
{ // a lure sitting still hardly gets touched; a lure worked in gets hit
  const count = moving => { fresh(9); let bites = 0; for (let i = 0; i < 40; i++) { const w = F.newWait({ habitat: 'creek', bait: 'lure', hour: 6, abs: 6, dist: 20 }); for (let t = 0; t < 30; t += 1 / 30) if (F.stepWait(w, 1 / 30, moving) === 'bite') { bites++; break; } } return bites; };
  ok('a moving lure gets more bites than a still one', count(true) > count(false) * 2);
}
{ // the fight: a small fish wound in steadily is landed
  fresh(2);
  const r = fightOut({ sp: 'whiting', len: 30, kg: F.weightOf('whiting', 30) }, 'starter', 3, 'surf', () => true);
  eq('a whiting wound in steadily is landed', r.ev, 'landed');
}
{ // winding flat out against a big fish on a locked-up drag breaks the line
  fresh(4);
  const r = fightOut({ sp: 'mulloway', len: 120, kg: F.weightOf('mulloway', 120) }, 'starter', 5, 'surf', () => true);
  eq('cranking a 120 cm mulloway on drag 5 snaps the line', r.ev, 'snap');
}
{ // a big fish on a drag too light empties the spool
  fresh(4);
  const r = fightOut({ sp: 'shark', len: 220, kg: F.weightOf('shark', 220) }, 'starter', 1, 'surf', () => false);
  eq('a 220 cm shark on drag 1 spools the old rod', r.ev, 'spooled');
}
{ // a big fish fought properly (wind only when it is not running, mid drag, heavy rod) is landed
  fresh(6);
  const r = fightOut({ sp: 'mulloway', len: 105, kg: F.weightOf('mulloway', 105) }, 'heavy', 3, 'surf', f => f.mode !== 'run' && f.mode !== 'jump');
  eq('a 105 cm mulloway fought with patience is landed', r.ev, 'landed');
  ok('and it took a while', r.t > 15);
}
{ // a soft-mouthed mulloway held on a locked-up drag tears free far more often than on a light drag
  const tears = drag => { let n = 0; for (let seed = 1; seed <= 20; seed++) { fresh(seed); if (fightOut({ sp: 'mulloway', len: 110, kg: F.weightOf('mulloway', 110) }, 'starter', drag, 'surf', f => f.mode !== 'run' && f.mode !== 'jump').ev === 'tear') n++; } return n; };
  const hard = tears(5), soft = tears(2);
  ok('drag 5 tears more mulloway than drag 2 (' + hard + ' vs ' + soft + ')', hard > soft + 8);
}
{ // stopping winding on a small fish lets the line go slack and the hook fall out
  fresh(2);
  const f = F.newFight({ sp: 'whiting', len: 26, kg: F.weightOf('whiting', 26) }, 'starter', 30, 3, 'surf'); f.S = 0.05; f.mode = 'tired';
  let ev = ''; for (let t = 0; t < 5 && ev !== 'slack'; t += 1 / 60) ev = F.stepFight(f, false, 1 / 60);
  eq('a slack line loses the fish', ev, 'slack');
}
{ // drag levels map onto the configured fractions
  fresh();
  eq('drag 1 is dragMin', F.dragFrac(1), TUNE.dragMin); eq('drag 5 is dragMax', F.dragFrac(5), TUNE.dragMax);
}
{ // the sea: every place a boat can stop has fish that live there, and they bite something you can buy
  fresh();
  const at = (habitat, bait, o) => Object.assign({ habitat, bait, hour: 8, dist: 20, abs: 8, boat: true }, o);
  for (const h of ['flats', 'reef', 'fad', 'ship', 'deep']) { const live = Object.keys(CAT.fish).filter(id => CAT.fish[id].habitats[h]); ok('at least two kinds live at ' + h + ': ' + live, live.length >= 2); ok('they bite something at ' + h, Object.keys(CAT.baits).some(b => F.biteRate(at(h, b)) > 0)); }
  ok('mahi mahi come to a FAD and not the flats', F.weights(at('fad', 'lure')).some(w => w[0] === 'mahi') && !F.weights(at('flats', 'lure')).some(w => w[0] === 'mahi'));
  ok('coral trout live on the reef', ['pilchard', 'lure'].every(b => F.weights(at('reef', b)).some(w => w[0] === 'trout')));
  const w = (o) => F.weights(at('reef', 'pilchard', Object.assign({ dist: 1 }, o))).reduce((a, q) => a + q[1], 0);
  ok('over the side of a boat a short drop still finds them', w({ boat: true }) > w({ boat: false }));
  eq('half the fish under the boat, half the bites', Math.round(F.biteRate(at('reef', 'pilchard', { mul: 0.5 })) / F.biteRate(at('reef', 'pilchard')) * 1000), 500);
  eq('off the beach nothing changed: no share given means all of them', F.biteRate({ habitat: 'surf', bait: 'prawn', hour: 8, dist: 25, abs: 8 }), F.biteRate({ habitat: 'surf', bait: 'prawn', hour: 8, dist: 25, abs: 8, mul: 1 }));
}
{ // the counter pays less for a day-old fish and nothing for a spoiled or release-only one
  fresh();
  const f = { sp: 'whiting', len: 32, kg: 0.3, day: 1 };
  eq('fresh whiting price', F.value(f, 1), Math.round(0.3 * CAT.fish.whiting.price));
  eq('day-old whiting price', F.value(f, 2), Math.round(0.3 * CAT.fish.whiting.price * TUNE.staleMul));
  eq('spoiled fish is worth nothing', F.value(f, 1 + TUNE.spoilDays), 0);
}
console.log(fails ? fails + ' of ' + runs + ' failed' : 'all ' + runs + ' passed');
process.exit(fails ? 1 : 0);
