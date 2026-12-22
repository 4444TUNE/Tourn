// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for lamps.js's pure helpers (the street lights' switching on, handing the real lights from lamp to
// lamp, where a head and a pool of light are, and a pool lying on a slope): run with `node tests/lamps.test.js`
// from the game's folder. No browser: the drawing is checked in the browser probes.
'use strict';
const L = require('../lamps.js');
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// ---- switching on at dusk ----------------------------------------------------------------------------------
{
  ok('the street lights are off by day', L.lampOn(0) === 0);
  ok('they stay off until the photocell sees dusk', L.lampOn(0.05) === 0 && L.lampOn(0.06) === 0);
  ok('they are fully on before full dark', L.lampOn(0.3) === 1 && L.lampOn(0.6) === 1 && L.lampOn(1) === 1);
  ok('they come on smoothly in between', near(L.lampOn(0.18), 0.5) && L.lampOn(0.1) > 0 && L.lampOn(0.1) < L.lampOn(0.2));
  let rising = true; for (let n = 0; n < 1; n += 0.01) if (L.lampOn(n + 0.01) < L.lampOn(n)) rising = false;
  ok('they never dim as the night deepens', rising);
  ok('the dusk band can be tuned', L.lampOn(0.2, 0.1, 0.5) > 0 && L.lampOn(0.2, 0.1, 0.5) < 0.5 && L.lampOn(0.05, 0.1, 0.5) === 0);
}

// ---- handing the real lights from lamp to lamp -------------------------------------------------------------
{
  // a street of lamps every 30 m along x
  const street = []; for (let i = 0; i < 12; i++) street.push({ x: i * 30, z: 0 });
  const p = L.pickNearest(street, 58, 4, 2, 12);
  ok('it picks as many lamps as there are real lights', p.length === 2, p);
  ok('the nearest lamp comes first', p[0].i === 2 && p[1].i === 1, p);
  ok('the distances are to the lamps', near(p[0].d, Math.hypot(2, 4)) && near(p[1].d, Math.hypot(28, 4)), p);
  ok('the nearest is at full strength when the next is far behind', p[0].w === 1, p);
  ok('a light fades as the lamp beyond it closes in', p[1].w < 1 && p[1].w >= 0, p);
  // walking down the street: a light's weight is 0 at the moment its lamp drops out of the n nearest, so the
  // light never jumps (the weight of each lamp, followed step by step, never changes by more than a little)
  let maxJump = 0, last = null;
  for (let x = 0; x <= 330; x += 0.5) {
    const now = new Map(); for (const q of L.pickNearest(street, x, 3, 2, 12)) now.set(q.i, q.w);
    if (last) for (const i of new Set([...last.keys(), ...now.keys()])) maxJump = Math.max(maxJump, Math.abs((now.get(i) || 0) - (last.get(i) || 0)));
    last = now;
  }
  ok('walking down the street, no real light ever pops on or off', maxJump < 0.1, maxJump);
  ok('with fewer lamps than lights, each is used at full strength', L.pickNearest([{ x: 0, z: 0 }], 5, 5, 3, 10).length === 1 && L.pickNearest([{ x: 0, z: 0 }], 5, 5, 3, 10)[0].w === 1);
  ok('with no lamps there is nothing to light', L.pickNearest([], 0, 0, 2, 10).length === 0);
  ok('no real lights asked for: none picked', L.pickNearest(street, 0, 0, 0, 10).length === 0);
  // the picks are the true nearest whatever order the list is in
  const shuffled = street.slice().reverse(), q = L.pickNearest(shuffled, 95, 0, 3, 12);
  ok('the list\'s order does not matter', q.map(o => shuffled[o.i].x).join() === '90,120,60', q.map(o => shuffled[o.i].x));
}

// ---- heads and pools ---------------------------------------------------------------------------------------
{
  const K = { h: 10, arm: 2.4, off: 4.6, r: 16 }, lamp = { x: 100, z: 50, dx: 0, dz: -1 };
  const h = L.headOf(lamp, 3, K);
  ok('a lamp\'s head is at the end of its arm, over the road', near(h.x, 100) && near(h.z, 47.6) && near(h.y, 13), h);
  const pl = L.poolOf(lamp, K);
  ok('its pool of light lies a little further out toward the middle of the road', pl.z < h.z && pl.z > lamp.z - K.off - 1, pl);
  ok('the pool is longer along the road than across it', pl.along > pl.across && near(pl.along, K.r), pl);
  ok('a pool reaches the kerb beneath the pole', lamp.z - pl.z < pl.across, [lamp.z - pl.z, pl.across]);
}

// ---- a pool lies on the slope of the street ---------------------------------------------------------------
{
  const flat = L.planeOf(() => 7, 0, 0, 5);
  ok('on flat ground the pool is level at the ground\'s height', flat.y === 7 && flat.sx === 0 && flat.sz === 0, flat);
  const hill = L.planeOf((x, z) => 2 + 0.1 * x - 0.05 * z, 10, 20, 5);
  ok('on a slope it takes the slope', near(hill.sx, 0.1) && near(hill.sz, -0.05) && near(hill.y, 2 + 1 - 1), hill);
}

console.log(fails ? 'FAILED ' + fails + ' of ' + runs + ' lamps tests' : 'all ' + runs + ' lamps tests pass');
process.exit(fails ? 1 : 0);
