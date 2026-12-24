// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for damage.js: run with `node tests/damage.test.js` from the game's folder. No framework, no browser.
// The fixtures are the game's own tuning (config.js) and a fixed-seed random source, so every case gives the same
// answer every run. A hit is described the way vehicle.js hands it over: speed into the surface (m/s), where it
// landed and the push into the body in the wagon's frame (x its left, y up, z its front), and the axles' z.
'use strict';
global.window = {};
require('../config.js');
const D = require('../damage.js');
const TUNE = new Proxy({}, { get: (_, k) => window.CONFIG[k].value });
let fails = 0, runs = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } }
function ok(name, cond) { eq(name, !!cond, true); }
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const tune = (over = {}) => new Proxy({}, { get: (_, k) => (k in over ? over[k] : TUNE[k]) });
const AX = { zF: 1.35, zR: -1.35 };                    // the wagon's axles, as vehicle.js reports them
// hits by face: just over the threshold (a), and hard enough to cross every step (b)
const speedOver = (T, frac) => T.dmgMinSpeed + T.dmgScale * frac;
const front = (speed, x = 0.6) => ({ speed, p: [x, 0.6, 2.3], n: [0, 0, -1], ...AX });
const side = (speed, s, z) => ({ speed, p: [s * 0.95, 0.7, z], n: [-s, 0, 0], ...AX });
const roof = speed => ({ speed, p: [0, 1.9, 0.2], n: [0, -1, 0], ...AX });
const under = (speed, z) => ({ speed, p: [0, 0.2, z], n: [0, 1, 0], ...AX });

{ // which face a push lands on
  eq('push back from the nose is the front', D.zone([0, 0, -1]), 'front');
  eq('push forward from the tail is the rear', D.zone([0, 0, 1]), 'rear');
  eq('push to the right on the left flank is left', D.zone([-1, 0, 0]), 'left');
  eq('push to the left on the right flank is right', D.zone([1, 0, 0]), 'right');
  eq('push down is the roof', D.zone([0, -1, 0]), 'roof');
  eq('push up is the underbody', D.zone([0, 1, 0]), 'under');
  eq('a glancing front quarter goes to the larger axis', D.zone([-0.3, 0.2, -0.9]), 'front');
}
{ // grades
  eq('0 is fine', D.grade(0), 'fine'); eq('0.2 is scuffed', D.grade(0.2), 'scuffed');
  eq('0.35 is damaged', D.grade(0.35), 'damaged'); eq('0.7 is wrecked', D.grade(0.7), 'wrecked');
}
{ // below the threshold nothing bends
  const T = tune(), W = D.create();
  eq('a nudge says nothing', D.hit(W, front(T.dmgMinSpeed - 0.1), T, seeded(1)), []);
  eq('a nudge leaves the wagon whole', W, D.create());
  eq('a nudge makes no dent', D.dent(W, [0, 0, 0], [0, 0, -1], T.dmgMinSpeed, T), null);
  eq('condition of a new wagon is 100', D.condition(D.create()), 100);
}
{ // a front hit: radiator, the headlight on that side, body; off-centre bends the steering toward that side
  const T = tune(), W = D.create();
  const msgs = D.hit(W, front(speedOver(T, 0.5), 0.6), T, seeded(1));
  ok('radiator took it', W.radiator > 0.5);
  ok('left headlight took it (x>0 is the left)', W.lightL > 0.9 && W.lightR === 0);
  ok('body took a share', W.body > 0 && W.body < W.radiator);
  ok('steering bent', W.steering > 0); eq('it pulls left', W.pull, 1);
  ok('the radiator message is there', msgs.some(m => /radiator/.test(m)));
  ok('the headlight message names the side', msgs.some(m => /left headlight/.test(m)));
  eq('the hit is counted', W.hits, 1);
  const W2 = D.create(); D.hit(W2, front(speedOver(T, 0.5), -0.1), T, seeded(1));
  eq('a dead-centre nose hit leaves the steering', W2.steering, 0);
  ok('both lights take a share, the nearer one more', W2.lightR > W2.lightL && W2.lightL > 0);
}
{ // a hit into the front wheel from the side bends the steering; one at the rear door does not
  const T = tune(), W = D.create();
  D.hit(W, side(speedOver(T, 0.6), -1, 1.4), T, seeded(1));
  ok('right front wheel strike bends the steering', W.steering > 0.4); eq('it pulls right', W.pull, -1);
  eq('no radiator damage from the side', W.radiator, 0);
  const W2 = D.create(); D.hit(W2, side(speedOver(T, 0.6), 1, -0.8), T, seeded(1));
  eq('a rear door hit leaves the steering', W2.steering, 0); ok('but dents the body', W2.body > 0);
}
{ // the roof: windscreen, and the body twice; the underbody: the sump, only forward of mid-wheelbase
  const T = tune(), W = D.create();
  D.hit(W, roof(speedOver(T, 0.3)), T, seeded(1));
  ok('a roll cracks the windscreen', W.windscreen > 0.35);
  ok('the roof takes the body share twice', Math.abs(W.body - 2 * 0.3 * T.dmgBodyShare) < 1e-9);
  const W2 = D.create(); D.hit(W2, under(speedOver(T, 0.5), 0.9), T, seeded(1));
  ok('a rock under the engine dents the sump', W2.sump > 0.35);
  const W3 = D.create(); D.hit(W3, under(speedOver(T, 0.5), -0.9), T, seeded(1));
  eq('a rock under the tub leaves the sump', W3.sump, 0);
}
{ // parts stop at wrecked, and messages come once per step crossed
  const T = tune(), W = D.create(); let all = [];
  for (let i = 0; i < 10; i++) all = all.concat(D.hit(W, front(speedOver(T, 0.4), 0.6), T, seeded(i)));
  eq('radiator stops at 1', W.radiator, 1); ok('body never passes 1', W.body <= 1);
  eq('one holed and one smashed radiator message', all.filter(m => /radiator/.test(m)).length, 2);
  eq('steering pull keeps its first side', W.pull, 1);
  ok('condition falls hard', D.condition(W) < 40);
}
{ // wheel hits: a bump stop slam bends the shock; a rock face bends the rim and may tear the tyre
  const T = tune(), W = D.create();
  eq('a soft bump stop is nothing', D.wheelHit(W, 0, 'bottom', T.dmgShockMin - 0.1, T, seeded(1)), { msgs: [], puncture: false });
  const r = D.wheelHit(W, 2, 'bottom', T.dmgShockMin + T.dmgShockScale * 0.8, T, seeded(1));
  ok('the rear left shock is blown', W.shock[2] >= 0.7); ok('it says so', /rear left shock blown/.test(r.msgs[0]));
  eq('other shocks are fine', [W.shock[0], W.shock[1], W.shock[3]], [0, 0, 0]);
  const Tp = tune({ dmgPunctureChance: 1 }), W2 = D.create();
  const r2 = D.wheelHit(W2, 1, 'rock', Tp.dmgRimMin + 1, Tp, seeded(1));
  eq('certain puncture tears the tyre', r2.puncture, true); ok('flat message first', /sidewall torn/.test(r2.msgs[0]));
  const Tn = tune({ dmgPunctureChance: 0 }), W3 = D.create();
  eq('no puncture chance, no flat', D.wheelHit(W3, 1, 'rock', Tn.dmgRimMin + 3, Tn, seeded(1)).puncture, false);
  ok('the rim bent anyway', W3.rim[1] > 0.35);
  // the same seed gives the same flats
  const flats = s => { const T2 = tune(), X = D.create(); let n = 0; for (let i = 0; i < 40; i++) if (D.wheelHit(X, i % 4, 'rock', T2.dmgRimMin + 1.5, T2, s).puncture) n++; return n; };
  eq('punctures repeat with the seed', flats(seeded(7)), flats(seeded(7)));
}
{ // effects for the sim
  const T = tune(), W = D.create();
  const e0 = D.effects(W, T);
  eq('a whole wagon cools fully', e0.cool, 1); eq('and drives straight', e0.pull, 0);
  eq('full damping', e0.damp, [1, 1, 1, 1]); eq('no sag', e0.sag, [0, 0, 0, 0]); eq('both beams', e0.beams, [1, 1]); eq('no oil leak', e0.leak, 0);
  W.radiator = 1; W.steering = 1; W.pull = -1; W.shock[3] = 1; W.rim[0] = 1; W.lightL = 1; W.lightR = 0.4; W.sump = 1;
  const e = D.effects(W, T);
  ok('a smashed radiator keeps only what is left', Math.abs(e.cool - (1 - T.dmgRadiatorLoss)) < 1e-9);
  ok('pull is to the right at full', Math.abs(e.pull + T.dmgSteerPull) < 1e-9);
  ok('blown shock loses damping and sags', e.damp[3] < 0.5 && e.sag[3] === T.dmgShockSag);
  ok('wrecked rim wobbles', e.wobble[0] === T.dmgRimWobble);
  eq('smashed left beam is out, cracked right is dim', [e.beams[0], +e.beams[1].toFixed(2)], [0, 0.76]);
  ok('a split sump leaks the oil', e.leak === T.dmgSumpLeak);
}
{ // faults, the repair list and repairs
  const T = tune(), W = D.create();
  eq('nothing wrong, nothing to fix', D.repairs(W, T), []); eq('and no faults', D.faults(W), []);
  D.hit(W, front(speedOver(T, 0.5), 0.6), T, seeded(1));
  D.wheelHit(W, 0, 'bottom', T.dmgShockMin + 2, T, seeded(1));
  D.dent(W, [0.6, 0.6, 2.3], [0, 0, -1], speedOver(T, 0.5), T);
  const f = D.faults(W);
  ok('faults are worst first', f.every((x, i) => i === 0 || f[i - 1].level >= x.level));
  const list = D.repairs(W, T), ids = list.map(x => x.id).sort();
  eq('Kev lists what is wrong', ids, ['align', 'lights', 'panel', 'radiator', 'shocks']);
  ok('every job has a price and hours', list.every(x => x.cost > 0 && x.hours > 0));
  const rad = list.find(x => x.id === 'radiator');
  eq('a holed radiator is soldered, not replaced', rad.name, 'Radiator: solder the core');
  for (const x of list) D.repair(W, x.id);
  eq('all fixed, no faults', D.faults(W), []); eq('dents pulled', W.dents.length, 0);
  eq('pull cleared with the alignment', W.pull, 0); eq('as good as new', D.condition(W), 100);
}
{ // dents: deeper and wider with speed, capped, and the oldest go first
  const T = tune({ dentKeep: 3 }), W = D.create();
  const a = D.dent(W, [0, 0, 0], [0, 0, -1], T.dmgMinSpeed + 1, T), b = D.dent(W, [0, 0, 0], [0, 0, -1], T.dmgMinSpeed + 4, T);
  ok('a harder hit dents deeper', b.depth > a.depth); ok('and wider', b.r > a.r);
  const c = D.dent(W, [0, 0, 0], [0, 0, -1], 200, T); eq('depth is capped', c.depth, T.dentMax);
  D.dent(W, [9, 9, 9], [0, 1, 0], T.dmgMinSpeed + 2, T);
  eq('only dentKeep kept', W.dents.length, 3); eq('the oldest went first', W.dents[0], b);
}
{ // save and load
  const T = tune(), W = D.create();
  D.hit(W, roof(speedOver(T, 0.4)), T, seeded(1)); D.dent(W, [0, 1.9, 0], [0, -1, 0], speedOver(T, 0.4), T);
  const back = D.load(JSON.parse(JSON.stringify(D.save(W))));
  eq('a save comes back the same', back, W);
  eq('a missing save is a whole wagon', D.load(null), D.create());
  eq('an old save without damage keys loads clean', D.load({ body: 0.2 }).radiator, 0);
}
{ // a used vehicle's wear matches the condition it is sold with, and nothing on it is broken
  for (const id of [0, 1, 2, 3, 7]) for (let c = 60; c <= 100; c += 4) {
    const W = D.worn(c, id); ok('worn to ' + c + '% (id ' + id + ') is what the workshop finds, got ' + D.condition(W), Math.abs(D.condition(W) - c) <= 2.5);
    ok('nothing holed or bent at ' + c + '%', Math.max(W.radiator, W.sump, W.steering, W.lightL, W.lightR, ...W.rim) < 0.35);
    ok('no part outside 0 to 1 at ' + c + '%', [W.body, W.windscreen, ...W.shock, ...W.rim].every(v => v >= 0 && v <= 1));
  }
  eq('a perfect one has nothing wrong', D.worn(100, 3), D.create());
  ok('a tired one costs money to put right', D.repairs(D.worn(75, 1), TUNE).reduce((a, r) => a + r.cost, 0) > 200);
}
console.log(fails ? `${fails} of ${runs} FAILED` : `all ${runs} passed`);
process.exit(fails ? 1 : 0);
