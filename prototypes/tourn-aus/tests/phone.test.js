// PROTOTYPE - NOT FOR PRODUCTION
// Unit tests for phone.js (what a touch screen shows while you drive): run with `node tests/phone.test.js` from the
// game's folder. No framework, no browser.
'use strict';
const fs = require('fs'), path = require('path'), Phone = require('../phone.js'), C = require('./vehicle-ctx.js')([]).CATALOGUE;
let fails = 0, runs = 0;
function ok(name, cond, info) { runs++; if (!cond) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } }
const S = (o) => Object.assign({ onFoot: false, bogged: false, surface: 'bitumen', kmh: 60, drive4: false, low: false, psi: 36, roadPsi: 36, dark: false, lights: false, winching: false, stuckNear: false, flat: false, spares: 1 }, o);
const q = (o) => Phone.quick(S(o)).join(' ');
const W0 = (a, b) => ok('"' + a.slice(0, 44) + '" reads right on a phone', Phone.words(a) === b, Phone.words(a));

// ---- what shows when ------------------------------------------------------------------------------------------
ok('the open road is empty', q({}) === '', q({}));
ok('so is stopping on it', q({ kmh: 0 }) === '');
ok('dusk brings up the lights, and turning them on puts them away', q({ dark: true }) === 'lights' && q({ dark: true, lights: true }) === '');
ok('sand brings up 4WD, and 4WD brings up low range', q({ surface: 'sand', kmh: 20 }) === '4wd' && q({ surface: 'sand', kmh: 20, drive4: true }) === '4wd low');
ok('gravel at speed asks for nothing, stopped it offers air and 4WD', q({ surface: 'gravel' }) === '' && q({ surface: 'gravel', kmh: 0 }) === 'air 4wd');
ok('4WD can always be turned off again', q({ drive4: true }) === '4wd' && q({ low: true, drive4: true }) === '4wd low');
ok('soft tyres on the bitumen can be pumped up when you stop, not while you drive', q({ psi: 18, kmh: 0 }) === 'air' && q({ psi: 18 }) === '');
ok('tyres already at sand pressure are left alone on the sand', !q({ surface: 'sand', kmh: 0, psi: 18 }).includes('air'));
ok('bogged brings up everything that gets you out', q({ bogged: true, surface: 'sand', kmh: 0 }) === 'air 4wd low winch tow');
ok('a stuck vehicle in reach brings up the winch when you stop, and it stays while the line is on', q({ stuckNear: true, kmh: 0 }) === 'winch' && q({ stuckNear: true }) === '' && q({ winching: true, kmh: 10 }) === 'winch');
ok('a flat with no spare left brings up the tow', q({ flat: true, spares: 0 }) === 'tow' && q({ flat: true }) === '');
ok('on foot there are none', q({ onFoot: true, bogged: true, dark: true }) === '');
{ let most = 0, bad = []; const ids = Phone.BUTTONS.map(b => b.id), never = Phone.BUTTONS.filter(b => b.quick === false).map(b => b.id), B = [false, true];
  for (const surface of Object.keys(C.surfaces)) for (const kmh of [0, 3, 10, 80]) for (const psi of [15, 18, 26, 36]) for (let k = 0; k < 256; k++) { const f = (i) => B[k >> i & 1], s = S({ surface, kmh, psi, bogged: f(0), drive4: f(1), low: f(1) && f(2), dark: f(3), lights: f(4), winching: f(5), stuckNear: f(6), flat: f(7), spares: 0 }), r = Phone.quick(s); most = Math.max(most, r.length); if (new Set(r).size !== r.length || r.some(id => !ids.includes(id) || never.includes(id)) || (s.bogged && ['4wd', 'low', 'winch', 'tow'].some(id => !r.includes(id)))) bad.push(s); }
  ok('never more than five, in any state', most === 5, most); ok('never one twice, one unknown or one that belongs behind More', bad.length === 0, bad[0]); }

// ---- More --------------------------------------------------------------------------------------------------------
ok('More holds every button but Sleep, which is for a boat, and Reset, which is for an event', Phone.tray(S()).join() === Phone.BUTTONS.map(b => b.id).filter(id => id !== 'sleep' && id !== 'reset').join());
ok('in a trial or a race Reset is under More, and comes up when it is some use', Phone.tray(S({ sport: { reset: false } }))[0] === 'reset' && q({ surface: 'dirt', sport: { reset: false } }) === '4wd' && q({ surface: 'dirt', kmh: 1, sport: { reset: true } }) === 'reset 4wd', q({ surface: 'dirt', kmh: 1, sport: { reset: true } }));
ok('and it survives the crush when you are bogged in the dark', q({ surface: 'mud', kmh: 0, bogged: true, dark: true, sport: { reset: true } }).startsWith('reset'), q({ surface: 'mud', kmh: 0, bogged: true, dark: true, sport: { reset: true } }));
W0('If one beats you, press R: Nev lifts you past it.', 'If one beats you, tap Reset: Nev lifts you past it.');
ok('on foot it leaves out the vehicle', Phone.tray(S({ onFoot: true })).join() === 'view,map,jobs,pause');
ok('each button presses a key of its own', new Set(Phone.BUTTONS.map(b => b.code)).size === Phone.BUTTONS.length);
ok('the air button says the pressure, and what is on is lit', Phone.face('air', S({ psi: 18 })).text === 'Air 18' && Phone.face('4wd', S({ drive4: true })).lit && !Phone.face('4wd', S()).lit && Phone.face('low', S({ low: true })).lit && Phone.face('winch', S({ winching: true })).lit && Phone.face('lights', S({ lights: true })).lit && Phone.face('map', S()).text === 'Map');

// ---- aboard a boat -----------------------------------------------------------------------------------------------
{ const B = (o, s) => S(Object.assign({ onFoot: true, boat: Object.assign({ anchored: false, trolling: false, slow: false, lights: false, dry: false, late: false }, o) }, s)), k = (o, s) => Phone.quick(B(o, s)).join(' ');
  ok('under way you can troll; slowed down you can anchor', k({}) === 'air' && k({ slow: true }) === 'air 4wd');
  ok('anchored you can lift it, and late in the day turn in', k({ anchored: true, slow: true }) === '4wd' && k({ anchored: true, slow: true, late: true }) === '4wd sleep');
  ok('dark brings up the lights until they are on', k({}, { dark: true }) === 'lights air' && k({ lights: true }, { dark: true }) === 'air');
  ok('out of fuel brings up rescue, not trolling', k({ dry: true }) === 'tow');
  ok('the vehicle\'s own troubles never show aboard', k({}, { bogged: true, flat: true, spares: 0, stuckNear: true, drive4: true, winching: true }) === 'air');
  ok('More holds the boat\'s jobs and the maps, nothing of the vehicle\'s', Phone.tray(B({})).map(id => Phone.face(id, B({})).text).join() === 'Lights,Troll,Anchor,Rescue,Sleep,View,Map,Jobs,Pause', Phone.tray(B({})).map(id => Phone.face(id, B({})).text));
  ok('what is on is lit', Phone.face('4wd', B({ anchored: true })).lit && !Phone.face('4wd', B({}, { drive4: true })).lit && Phone.face('air', B({ trolling: true })).lit && Phone.face('lights', B({ lights: true })).lit); }

// ---- on a dirt bike ----------------------------------------------------------------------------------------------
{ const B = (o, s) => S(Object.assign({ onFoot: true, bike: Object.assign({ slow: false, lights: false, lamp: true, cut: false, dry: false }, o) }, s)), k = (o, s) => Phone.quick(B(o, s)).join(' ');
  ok('riding, the only extra button is Lean', k({}) === 'winch' && Phone.face('winch', B({})).text === 'Lean');
  ok('off the track brings up Reset', k({ cut: true }) === '4wd winch' && Phone.face('4wd', B({})).text === 'Reset');
  ok('out of fuel brings up Home, and there is nothing to lean for', k({ dry: true }) === 'tow' && Phone.face('tow', B({})).text === 'Home');
  ok('dark brings up the lights if it has one, until it is on', k({}, { dark: true }) === 'lights winch' && k({ lamp: false }, { dark: true }) === 'winch' && k({ lights: true }, { dark: true }) === 'winch');
  ok('the wagon\'s own troubles never show on a bike', k({}, { bogged: true, flat: true, spares: 0, stuckNear: true, drive4: true, winching: true }) === 'winch');
  ok('More holds the bike\'s buttons and the maps', Phone.tray(B({})).map(id => Phone.face(id, B({})).text).join() === 'Lights,Reset,Lean,Home,View,Map,Jobs,Pause', Phone.tray(B({})).map(id => Phone.face(id, B({})).text));
  ok('what is on is lit', Phone.face('lights', B({ lights: true })).lit && !Phone.face('lights', B({})).lit && !Phone.face('4wd', B({}, { drive4: true })).lit); }

// ---- words: nothing on a phone names a keyboard key ------------------------------------------------------------
const KEYISH = /\b(Enter|Space|Esc|Tab|W A S D)\b|\b([Pp]ress|[Hh]old|with|on|then|for) [A-Z]\b(?! )|\b([Pp]ress|[Hh]old|with) [A-Z]\b|\([A-Z](,? (then )?[A-Z])?\)|: [A-Z]\.|\b[A-Z] for the map|\bClick\b|class="k"/;
ok('the check itself knows a key when it sees one', ['press Enter.', 'air down (T)', 'low (F then L)', 'jobs on J.', 'hold G to reel', 'M for the map.', 'Jobs: J.', 'Click a job', 'press T until'].every(t => KEYISH.test(t)));
const lines = []; (function walk(o) { if (typeof o === 'string') lines.push(o); else if (o && typeof o === 'object') for (const k in o) walk(o[k]); })(C);
const src = ['index.html', 'motorsport.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n').split('\n').filter(l => /\b(msg\(|return '|fish\.hint =|txt = )|say\(|class="doneq"/.test(l) && !/CONTROLS|function keyStrip|return k\(/.test(l)).join('\n');
for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (/ /.test(m[1]) && /[a-z]{3}/.test(m[1])) lines.push(m[1].replace(/\\'/g, "'"));
const keyed = lines.filter(t => KEYISH.test(t) && !/^ ?<span class="k">|^<span class="k">/.test(t)), left = keyed.filter(t => KEYISH.test(Phone.words(t)));
ok('the game has lines that name keys, and on a phone none does', keyed.length > 25 && left.length === 0, [keyed.length, left.slice(0, 4).map(t => [t, Phone.words(t)])]);
const W = (a, b) => ok('"' + a.slice(0, 44) + '" reads right on a phone', Phone.words(a) === b, Phone.words(a));
// the caravan jobs and messages
W('Hitch up the camper: pull up just in front of it, stop, and press Enter.', 'Hitch up the camper: pull up just in front of it, stop, and tap the yellow button.');
W('Unhitch: stop, and press Enter.', 'Unhitch: stop, and tap the yellow button.');
W('Go up to the camper, press Enter and pick what goes in the pan.', 'Go up to the camper, tap the yellow button and pick what goes in the pan.');
W('Turn in for the night: go up to the camper and press Enter.', 'Turn in for the night: go up to the camper.');
W('Pull up in front of it, stop and press Enter to hitch on.', 'Pull up in front of it, stop and tap the yellow button to hitch on.');
W('Camp is still set up behind you. Get out (Enter), go to the van and pack up first.', 'Camp is still set up behind you. Get out, go to the van and pack up first.');
W('Spot on. Stop, then press Enter.', 'Spot on. Stop, then tap the yellow button.');
W("Say g'day to Shaz out by the bowser: stop or walk up beside her and press Enter.", "Say g'day to Shaz out by the bowser: stop or walk up beside her.");
W('Fill up at the bowser: stop beside it and press Enter. Fuel is 20 L.', 'Fill up at the bowser: stop beside it and tap the yellow button. Fuel is 20 L.');
W('Air down to 18 psi for the sand: stop, then press T until it reads 18.', 'Air down to 18 psi for the sand: stop, then tap Air until it reads 18.');
W('Lock it in: stop, press F for 4WD, then L for low range.', 'Lock it in: stop, tap 4WD, then Low.');
W('Bogged: reverse out, air down (T), 4WD low (F then L), winch (G) or tow (K).', 'Bogged: reverse out, air down, 4WD low, winch or tow.');
W('Winch the ute out: face it, hook on with G, hold G to reel.', 'Winch the ute out: face it, hook on with Winch, hold Winch to reel.');
W('On foot. Walk with W A S D; Enter by the ute to get back in.', 'On foot. Walk with the wheel; tap the yellow button by the ute to get back in.');
W('Flat tyre: stop, then Enter to fit the spare.', 'Flat tyre: stop, then tap the yellow button to fit the spare.');
W('Pack the swag (Enter beside it) and the coast is yours. Jobs: J.', 'Pack the swag (walk up beside it) and the coast is yours. Your jobs: tap the top left.');
W('Fill the tank. The Low Range Cafe is open; Kev has the K-series parts.', 'Fill the tank. The Low Range Cafe is open; Kev has the K-series parts.');

W('W pushes the lever ahead, S pulls it back. A and D steer. There are no brakes on a boat: ease off early.', 'GO pushes the lever ahead, BACK pulls it back. There are no brakes on a boat: ease off early.');
W('She has touched bottom on the sand. Ease back with S.', 'She has touched bottom on the sand. Ease back with BACK.');
W('Strike when the arc is in the green: Space or tap. A miss is ground out.', 'Strike when the arc is in the green: tap the picture. A miss is ground out.');

// ---- one message at a time -----------------------------------------------------------------------------------------
{ const a = { kind: '', t: 5 }, b = { kind: 'radio', t: 7 }, w = { kind: 'warn', t: 4 };
  ok('the oldest message shows first, a warning before it', Phone.shown([]) === -1 && Phone.shown([a, b]) === 0 && Phone.shown([a, w, b]) === 1);
  ok('only the one on show runs down, faster when others wait', Phone.tick([a], 0.1).join() === '0.1' && Math.abs(Phone.tick([a, b], 0.1)[0] - 0.15) < 1e-9 && Phone.tick([a, b], 0.1)[1] === 0 && Phone.tick([a, w], 0.1)[0] === 0);
  const q = [{ ...a }, { ...b }, { ...w }]; let t = 0; const seen = []; while (q.length && t < 60) { const k = Phone.shown(q); if (seen[seen.length - 1] !== q[k].kind) seen.push(q[k].kind); Phone.tick(q, 0.1).forEach((d, i) => { q[i].t -= d; }); const e = q.findIndex(m => m.t <= 0); if (e >= 0) q.splice(e, 1); t += 0.1; }
  ok('so every one is read in turn', seen.join() === 'warn,,radio' && t < 16, [seen, t]); }

console.log(fails ? fails + ' of ' + runs + ' FAILED' : 'all ' + runs + ' passed'); process.exit(fails ? 1 : 0);
