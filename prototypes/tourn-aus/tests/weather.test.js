// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for weather.js: run with `node tests/weather.test.js` from the game's folder. No framework, no
// browser. The fixtures are the game's own catalogue (data.js) and tuning (config.js); the weather carries
// its own seeded dice, so every case gives the same answer every run.
'use strict';
global.window = {};
require('../config.js'); require('../data.js'); require('../weather.js');
const W = window.Weather, CAT = window.CATALOGUE.weather;
const TUNE = new Proxy({}, { get: (_, k) => window.CONFIG[k].value });
let fails = 0, runs = 0;
function eq(name, got, want) { runs++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } }
function ok(name, cond) { eq(name, !!cond, true); }
/** The step settings the game passes, with overrides. */
function cfg(over = {}) {
  return Object.assign({ kinds: CAT.kinds, next: CAT.next, hours: TUNE.weatherHours, blendHours: TUNE.weatherBlendHours, wetHours: TUNE.wetHours, dryHours: TUNE.dryHours, sun: 1 }, over);
}
/** Steps a state hour by hour and returns the kind each hour. */
function run(w, hours, c = cfg()) { const out = []; for (let h = 0; h < hours; h++) { W.step(w, 1, c); out.push(w.kind); } return out; }

{ // the catalogue: every kind has a row, every row is a probability table over known kinds
  for (const k of Object.keys(CAT.kinds)) {
    const row = CAT.next[k]; ok('kind ' + k + ' has a next row', row);
    const sum = Object.values(row).reduce((a, b) => a + b, 0);
    ok('next row for ' + k + ' sums to 1', Math.abs(sum - 1) < 1e-9);
    ok('next row for ' + k + ' names only known kinds', Object.keys(row).every(n => CAT.kinds[n]));
  }
  ok('the start kind exists', CAT.kinds[CAT.start]);
}
{ // a new state is settled on its kind with dry ground
  const w = W.create(7, 'clear', CAT.kinds);
  eq('starts on its kind', w.kind, 'clear'); eq('cloud is the kind\'s cloud', w.cloud, CAT.kinds.clear.cloud);
  eq('ground starts dry', w.wet, 0); eq('no rain', w.rain, 0);
}
{ // the same seed gives the same weather; another seed gives another
  const a = run(W.create(42, 'clear', CAT.kinds), 240), b = run(W.create(42, 'clear', CAT.kinds), 240), c = run(W.create(43, 'clear', CAT.kinds), 240);
  eq('same seed, same ten days', a, b);
  ok('another seed, other weather', JSON.stringify(a) !== JSON.stringify(c));
  ok('the weather changes over ten days', new Set(a).size >= 3);
}
{ // the kind only turns on the hour mark set by weatherHours
  const w = W.create(5, 'clear', CAT.kinds), c = cfg({ hours: 4 }), seen = [];
  for (let h = 0; h < 40; h++) { const before = w.kind; W.step(w, 1, c); if (w.kind !== before) seen.push(h + 1); }
  ok('changes fall on multiples of 4 h', seen.every(h => h % 4 === 0));
}
{ // rain never comes out of a clear sky: showers and storms follow only cloud or rain
  const w = W.create(99, 'clear', CAT.kinds), rainy = k => CAT.kinds[k].rain > 0;
  let prev = w.kind, bad = 0, rainTurns = 0;
  for (let h = 0; h < 24 * 60; h++) { W.step(w, 1, cfg()); if (w.kind !== prev && rainy(w.kind)) { rainTurns++; if (!(prev === 'overcast' || rainy(prev))) bad++; } prev = w.kind; }
  eq('no rain straight after a clear or dusty sky', bad, 0);
  ok('it does rain in sixty days', rainTurns > 0);
}
{ // the sky blends to a new kind rather than jumping
  const w = W.create(1, 'clear', CAT.kinds); W.force(w, 'storm');
  W.step(w, 0.05, cfg());
  ok('a moment after a storm is forced the sky is still mostly clear', w.cloud < 0.3);
  for (let i = 0; i < 60; i++) W.step(w, 0.05, cfg({ hours: 99 }));
  ok('three hours on the cloud has closed in', Math.abs(w.cloud - CAT.kinds.storm.cloud) < 0.01);
  ok('and the rain is falling', Math.abs(w.rain - CAT.kinds.storm.rain) < 0.01);
}
{ // the ground soaks in rain, no wetter than 1, and dries in sun and wind
  const w = W.create(1, 'storm', CAT.kinds); const c = cfg({ hours: 99 });
  W.step(w, TUNE.wetHours * 0.5, c);
  ok('half a soak in full rain is about half wet', Math.abs(w.wet - 0.5) < 0.02);
  W.step(w, TUNE.wetHours * 3, c); eq('soaked ground stops at 1', w.wet, 1);
  W.force(w, 'clear'); w.rain = 0; w.wind = CAT.kinds.clear.wind;
  const day = JSON.parse(JSON.stringify(w)), night = JSON.parse(JSON.stringify(w));
  W.step(day, 1, cfg({ hours: 99, sun: 1 })); W.step(night, 1, cfg({ hours: 99, sun: 0 }));
  ok('an hour of sun dries it', day.wet < 1);
  ok('it dries slower at night', night.wet > day.wet);
  for (let i = 0; i < 48; i++) W.step(day, 1, cfg({ hours: 99 }));
  eq('two days of sun dries it out', day.wet, 0);
}
{ // a forecast reads ahead on a copy: the weather that comes is the one forecast, and nothing changes
  const w = W.create(12, 'overcast', CAT.kinds), before = JSON.stringify(w);
  const f = W.forecast(w, 24, cfg());
  eq('forecasting leaves the state alone', JSON.stringify(w), before);
  eq('the forecast comes true', run(w, 24), f);
}
{ // a saved state (JSON) carries on exactly where it left off
  const w = W.create(3, 'breezy', CAT.kinds); run(w, 17);
  const back = JSON.parse(JSON.stringify(w));
  eq('a reloaded save has the same weather ahead', run(back, 48), run(w, 48));
}
{ // gusts wander around the mean and never blow backwards
  const w = W.create(1, 'dusty', CAT.kinds); let lo = 1e9, sum = 0, n = 0;
  for (let t = 0; t < 3600; t += 0.5) { const g = W.windAt(w, t); lo = Math.min(lo, g); sum += g; n++; }
  ok('gusts never go below zero', lo >= 0);
  ok('gusts average out near the mean wind', Math.abs(sum / n - w.wind) < w.wind * 0.1);
}
{ // words for the HUD and the journal
  const w = W.create(1, 'storm', CAT.kinds);
  eq('describe names the kind and the wind', W.describe(w, CAT.kinds), 'Thunderstorm, wind ' + Math.round(CAT.kinds.storm.wind * 3.6) + ' km/h');
  eq('the short form fits the HUD', W.describe(w, CAT.kinds, true), CAT.kinds.storm.short + ' ' + Math.round(CAT.kinds.storm.wind * 3.6) + ' km/h');
  ok('every kind has a short name of at most 7 letters', Object.values(CAT.kinds).every(k => k.short && k.short.length <= 7));
  w.wet = 0.8; ok('describe says when the ground is wet', W.describe(w, CAT.kinds).endsWith('ground wet'));
  w.wet = 0.3; ok('and when it is damp', W.describe(w, CAT.kinds).endsWith('ground damp'));
  ok('the outlook in rain talks about it easing or setting in', /Rain/.test(W.outlook(w, cfg())));
  const fine = W.create(1, 'clear', CAT.kinds);
  const words = W.outlook(fine, cfg({ next: { clear: { clear: 1 } } }));
  eq('a sky that can only stay clear is fine all day', words, 'Fine for the next twelve hours.');
  const wet = W.create(1, 'overcast', CAT.kinds);
  ok('cloud that must turn to storms says so', /^Storms likely in about \d+ h\.$/.test(W.outlook(wet, cfg({ next: Object.assign({}, CAT.next, { overcast: { storm: 1 } }) }))));
}
console.log(fails ? fails + ' of ' + runs + ' failed' : 'all ' + runs + ' passed');
process.exit(fails ? 1 : 0);
