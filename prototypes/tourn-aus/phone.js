// PROTOTYPE - NOT FOR PRODUCTION
// phone.js: what a touch screen shows while you drive. Pure rules, no page and no THREE, so Node tests them; index.html
// draws the buttons. The aim is an empty road: only the buttons this moment needs, everything else behind More, one
// message at a time, and no line that names a keyboard key.
// Loads in the browser as window.Phone and in Node as module.exports.
(function () {
  'use strict';

  /** Every button, in the order they stand. code: the key it presses. quick: false for those only ever behind More. */
  const BUTTONS = [
    { id: 'reset', label: 'Reset', code: 'KeyR' }, { id: 'lights', label: 'Lights', code: 'KeyH' }, { id: 'air', label: 'Air', code: 'KeyT' }, { id: '4wd', label: '4WD', code: 'KeyF' },
    { id: 'low', label: 'Low', code: 'KeyL' }, { id: 'winch', label: 'Winch', code: 'KeyG' }, { id: 'tow', label: 'Tow', code: 'KeyK' }, { id: 'sleep', label: 'Sleep', code: 'KeyZ' },
    { id: 'view', label: 'View', code: 'KeyC', quick: false }, { id: 'map', label: 'Map', code: 'KeyM', quick: false },
    { id: 'jobs', label: 'Jobs', code: 'KeyJ', quick: false }, { id: 'pause', label: 'Pause', code: 'Escape', quick: false },
  ];
  const VEHICLE = ['lights', 'air', '4wd', 'low', 'winch', 'tow'];
  // aboard a boat the same places on the screen do a boat's jobs: the keys are the same ones
  const BOAT = { lights: 'Lights', air: 'Troll', '4wd': 'Anchor', tow: 'Rescue', sleep: 'Sleep' };
  // in the saddle: a lean back for the jumps, back on the track, the lamp, and home
  const BIKE = { lights: 'Lights', '4wd': 'Reset', winch: 'Lean', tow: 'Home' };
  const MAX_QUICK = 5, HARD = ['bitumen'], FIRM = ['bitumen', 'gravel', 'ramp'];

  /**
   * The ids of the buttons to show now, without More. s: { onFoot, bogged, surface, kmh, drive4, low, psi, roadPsi, dark,
   * lights, winching (hooked on), stuckNear (a vehicle to pull out is in reach), flat, spares, boat (null, or { anchored, trolling, slow,
   * lights, dry (no fuel, or sinking), late (dark enough to turn in) }), bike (null, or { slow, lights, lamp (it has
   * one), cut (off the track in a lap or a race), dry }), sport (null, or { reset (being put back on the track is some use now) }) }.
   */
  function quick(s) {
    if (s.boat) {
      const b = s.boat, on = new Set(); if (b.anchored || b.slow) on.add('4wd'); if (!b.anchored && !b.dry) on.add('air');
      if (s.dark && !b.lights) on.add('lights'); if (b.dry) on.add('tow'); if (b.anchored && b.late) on.add('sleep');
      return BUTTONS.filter(q => on.has(q.id)).map(q => q.id);
    }
    if (s.bike) { const b = s.bike, on = new Set(); if (!b.dry) on.add('winch'); if (b.cut) on.add('4wd'); if (b.dry) on.add('tow'); if (s.dark && b.lamp && !b.lights) on.add('lights'); return BUTTONS.filter(q => on.has(q.id)).map(q => q.id); }
    if (s.onFoot) return [];
    const on = new Set(), slow = s.kmh < 4, loose = !FIRM.includes(s.surface), sealed = HARD.includes(s.surface);
    if (s.bogged) for (const id of ['air', '4wd', 'low', 'winch', 'tow']) on.add(id);
    if (s.dark && !s.lights) on.add('lights');
    if (s.drive4 || loose || (!sealed && slow)) on.add('4wd');
    if (s.low || (s.drive4 && !sealed && s.kmh < 25)) on.add('low');
    if (slow && (sealed ? s.psi < s.roadPsi - 6 : s.psi > 18)) on.add('air');   // tyres are only let down or pumped up standing still
    if (s.winching || (s.stuckNear && slow)) on.add('winch');
    if (s.sport && s.sport.reset) { on.add('reset'); on.delete('air'); }
    if (s.flat && s.spares <= 0) on.add('tow');
    const out = BUTTONS.filter(b => on.has(b.id)).map(b => b.id);
    if (out.length > MAX_QUICK) return out.filter(id => id !== 'lights').slice(0, MAX_QUICK);
    return out;
  }
  /** The ids behind More: on foot, the vehicle's own buttons are left out. */
  function tray(s) { return BUTTONS.filter(b => (s.boat ? BOAT[b.id] || b.quick === false : s.bike ? BIKE[b.id] || b.quick === false : b.id !== 'sleep' && (b.id !== 'reset' || !!s.sport) && (!s.onFoot || !VEHICLE.includes(b.id)))).map(b => b.id); }
  /** What a button says and whether it is lit: { text, lit }. */
  function face(id, s) {
    const b = BUTTONS.find(q => q.id === id);
    if (s.boat && BOAT[id]) return { text: BOAT[id], lit: id === '4wd' ? !!s.boat.anchored : id === 'air' ? !!s.boat.trolling : id === 'lights' ? !!s.boat.lights : false };
    if (s.bike && BIKE[id]) return { text: BIKE[id], lit: id === 'lights' ? !!s.bike.lights : false };
    if (id === 'air') return { text: 'Air ' + s.psi, lit: false };
    return { text: b.label, lit: id === '4wd' ? !!s.drive4 : id === 'low' ? !!s.low : id === 'lights' ? !!s.lights : id === 'winch' ? !!s.winching : false };
  }

  const NAME = { F: '4WD', L: 'Low', T: 'Air', G: 'Winch', K: 'Tow', H: 'Lights', J: 'Jobs', M: 'Map', R: 'Reset' };
  const RULES = [
    [/<span class="k">([^<]*)<\/span>/g, '$1'],
    [/press F for 4WD, then L for low range/g, 'tap 4WD, then Low'],
    [/: F, then L\b/g, ': tap 4WD, then Low'],
    [/W pushes the lever ahead, S pulls it back\. A and D steer\./g, 'GO pushes the lever ahead, BACK pulls it back.'], [/\bEase back with S\b/g, 'Ease back with BACK'], [/: W to go, A and D to steer\./g, ': GO, and steer with the wheel.'],
    [/W to go, S to stop, A and D to steer\./g, 'GO, BRAKE, and the wheel to steer.'], [/\bHold Space to lean back\b/g, 'Hold Lean to lean back'], [/, or press R\b/g, ', or tap Reset'], [/ \(Shift\)/g, ''], [/\bK brings you back\b/g, 'Home (under More) brings you back'], [/\bpress K and a mate\b/g, 'tap Home and a mate'], [/\bPress K and a mate\b/g, 'Tap Home and a mate'], [/\bPress K again: a mate\b/g, 'Tap Home again: a mate'],
    [/\(M, then Tab\)/g, '(tap the round map, then Australia)'],
    [/air down with T \(stopped\)/g, 'stop and tap Air to let the tyres down'],
    [/\(Enter beside ([^)]+)\)/g, '(walk up beside $1)'],
    [/\s*\((?:Enter|Esc|Space|[A-Z](?:,? (?:then )?[A-Z])?)\)/g, ''],
    [/\bEnter by\b/g, 'tap the yellow button by'],
    [/\b(then|and) Enter\b/g, '$1 tap the yellow button'],
    [/, and press Enter\.$/, ', and tap the yellow button.'],   // "stop, and press Enter": the stopping is only half of it
    [/(?:,| and) press Enter\.$/, '.'],   // the end of a job's line: the yellow button is up by then, and says what it does
    [/\bpress Enter\b/g, 'tap the yellow button'], [/\bPress Enter\b/g, 'Tap the yellow button'],
    [/\bpress ([FLTGKHJMR])\b/g, (_, k) => 'tap ' + NAME[k]], [/\bPress ([FLTGKHJMR])\b/g, (_, k) => 'Tap ' + NAME[k]],
    [/\b([Hh]old|with) G\b/g, '$1 Winch'],
    [/\bWalk with W A S D\b/g, 'Walk with the wheel'],
    [/; jobs on J\b/g, ': tap them for your jobs'], [/\bJobs: J\./g, 'Your jobs: tap the top left.'], [/ more on J\b/g, ' more'],
    [/\bM for the map\b/g, 'tap the round map'],
    [/\bHold Space to cast, let go to send it\. B changes bait, W and S set the drag\./g, 'Hold Cast, let go to send it. The other buttons change the bait and the drag.'],
    [/\bA and D aim\b/g, 'The arrows aim'],
    [/\bSpace or tap\b/g, 'tap the picture'], [/\bSpace now\b/g, 'tap Strike now'], [/\b([Hh])old Space\b/g, '$1old the button'],
    [/\bClick a job, or press its number,/g, 'Tap a job'], [/\bClick a job, or press its number\./g, 'Tap a job.'],
  ];
  /** A line of the game's text as a touch player should read it: no keyboard keys. */
  function words(t) { let s = String(t); for (const [a, b] of RULES) s = s.replace(a, b); return s; }

  /** Which of the waiting messages to show when there is room for one: a warning first, else the oldest. -1: none. */
  function shown(msgs) { const w = msgs.findIndex(m => m.kind === 'warn'); return w >= 0 ? w : msgs.length ? 0 : -1; }
  /** Seconds to take off each waiting message in a step of dt: only the one on show runs down, faster when others wait. */
  function tick(msgs, dt) { const k = shown(msgs), rate = msgs.length > 1 ? 1.5 : 1; return msgs.map((_, i) => (i === k ? dt * rate : 0)); }

  /** The controls page on a touch screen. */
  const CONTROLS = [
    ['Wheel', 'steer; on foot, walk'], ['GO / BRAKE', 'throttle, brake and reverse'], ['Yellow button', 'talk, fuel, workshop, camp, fish'],
    ['Round map', 'tap for the big map'], ['Your job', 'tap it for all your jobs'], ['Drag', 'look around'],
    ['4WD, Low, Air', 'come up when you leave the road'], ['Lights', 'comes up at dusk'], ['Winch, Tow', 'come up when you are bogged'], ['More', 'every button, and pause'],
  ];

  const api = { BUTTONS, MAX_QUICK, CONTROLS, quick, tray, face, words, shown, tick };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Phone = api;
})();
