// PROTOTYPE - NOT FOR PRODUCTION
// damage.js: what a hit does to the wagon. Pure rules, no three.js and no DOM, so tests/damage.test.js runs in node:
// where on the wagon a hit landed, how hard (m/s into the surface), what that dents, bends, cracks or holes; what each
// damaged part then does to the drive; and what Kev charges to put it right. The game dents the mesh at the same spot.
// Every number is a game value (config.js), not a crash-test figure.
'use strict';
const Damage = (() => {
  const SIDE = { L: 'left', R: 'right' }, LIGHT_X = 0.58;   // the headlights sit 0.58 m either side of the centre line
  /** A wagon with nothing wrong. Parts run 0 (fine) to 1 (wrecked); shocks and rims are per wheel (FL, FR, RL, RR). */
  function create() {
    return { body: 0, radiator: 0, steering: 0, pull: 0, lightL: 0, lightR: 0, windscreen: 0, sump: 0,
      shock: [0, 0, 0, 0], rim: [0, 0, 0, 0], dents: [], hits: 0 };
  }
  const clamp01 = x => Math.max(0, Math.min(1, x));
  /**
   * Which face of the wagon took the hit, from the push into the body in the wagon's own frame (x its left, y up,
   * z its front): from above is the roof, from below the underbody, else front, rear, left or right.
   */
  function zone(n) {
    if (n[1] < -0.6) return 'roof';
    if (n[1] > 0.6) return 'under';
    if (Math.abs(n[2]) >= Math.abs(n[0])) return n[2] < 0 ? 'front' : 'rear';
    return n[0] < 0 ? 'left' : 'right';
  }
  /** The word for how bad a part is. */
  function grade(v) { return v >= 0.7 ? 'wrecked' : v >= 0.35 ? 'damaged' : v > 0.05 ? 'scuffed' : 'fine'; }
  // a part's level crossing one of these is worth a message
  const STEPS = [0.35, 0.7];
  function crossed(before, after) { return STEPS.some(s => before < s && after >= s); }

  /**
   * A hit on the body. h: { speed (m/s into the surface), p: [x, y, z] where it landed and n: [x, y, z] the push
   * into the body, both in the wagon's frame; zF, zR: the axles' z }. rnd(): a seeded random number in [0, 1).
   * Returns what it broke, as short clauses the game joins into one line ("radiator holed (it will run hot)").
   */
  function hit(D, h, T, rnd) {
    const over = h.speed - T.dmgMinSpeed; if (over <= 0) return [];
    const k = over / T.dmgScale, z = zone(h.n), out = [], p = h.p, side = p[0] >= 0 ? 'L' : 'R';
    const bump = (key, amt, say) => { const b = D[key]; D[key] = clamp01(b + amt); if (say && crossed(b, D[key])) out.push(say(D[key])); };
    const body0 = D.body; D.hits++;
    bump('body', k * T.dmgBodyShare);
    if (z === 'front') {
      bump('radiator', k * 1.1, v => v >= 0.7 ? 'radiator smashed (it will boil fast)' : 'radiator holed (it will run hot)');
      for (const s of ['L', 'R']) {                                      // each headlight by how near the hit was to it
        const near = Math.max(0, 1 - Math.abs(p[0] - (s === 'L' ? LIGHT_X : -LIGHT_X)) / 0.9);
        if (near > 0) bump('light' + s, k * 2.2 * near, v => SIDE[s] + ' headlight ' + (v >= 0.7 ? 'smashed' : 'cracked'));
      }
      if (Math.abs(p[0]) > 0.35) steer(D, k * 0.7, side, out);           // off-centre into the front: the arm on that side bends
    } else if (z === 'left' || z === 'right') {
      if (Math.abs(p[2] - h.zF) < 0.6) steer(D, k * 0.9, z === 'left' ? 'L' : 'R', out); // into the front wheel
    } else if (z === 'roof') {
      bump('windscreen', k * 1.6, v => v >= 0.7 ? 'windscreen caved in' : 'windscreen cracked');
      bump('body', k * T.dmgBodyShare);                                  // a roof takes it twice
    } else if (z === 'under') {
      if (p[2] > (h.zF + h.zR) / 2) bump('sump', k * 0.9, v => v >= 0.7 ? 'sump split (losing oil fast)' : 'sump dented (weeping oil)');
    }
    if (crossed(body0, D.body)) out.push(D.body >= 0.7 ? 'body wrecked' : 'panels badly bent');
    return out;
  }
  function steer(D, amt, side, out) {
    const b = D.steering; D.steering = clamp01(b + amt);
    if (D.pull === 0) D.pull = side === 'L' ? 1 : -1;                      // it pulls toward the bent side
    if (crossed(b, D.steering)) out.push('steering out of line (pulls ' + (D.pull > 0 ? 'left' : 'right') + ')');
  }
  /**
   * A hit on a wheel. kind 'bottom': the suspension slammed into its bump stop at speed (m/s); 'rock': the tyre struck a
   * rock face at speed. Returns { msgs, puncture } (msgs: short clauses, as hit(); puncture: this hit tore the tyre).
   */
  function wheelHit(D, i, kind, speed, T, rnd) {
    const out = { msgs: [], puncture: false }, name = ['front left', 'front right', 'rear left', 'rear right'][i];
    if (kind === 'bottom') {
      const over = speed - T.dmgShockMin; if (over <= 0) return out;
      const b = D.shock[i]; D.shock[i] = clamp01(b + over / T.dmgShockScale);
      if (crossed(b, D.shock[i])) out.msgs.push(name + ' shock ' + (D.shock[i] >= 0.7 ? 'blown (that corner bounces and sags)' : 'bent (that corner floats)'));
    } else {
      const over = speed - T.dmgRimMin; if (over <= 0) return out;
      const b = D.rim[i]; D.rim[i] = clamp01(b + over / T.dmgRimScale);
      if (crossed(b, D.rim[i])) out.msgs.push(name + ' rim bent (it wobbles)');
      if (rnd() < Math.min(0.9, over * T.dmgPunctureChance)) { out.puncture = true; out.msgs.unshift(name + ' sidewall torn (flat)'); }
    }
    return out;
  }
  /** What the damage does to the drive, for the sim. */
  function effects(D, T) {
    return {
      cool: 1 - T.dmgRadiatorLoss * D.radiator,                         // radiator: share of its cooling left
      pull: D.pull * D.steering * T.dmgSteerPull,                       // rad of steer the wheels hold off-centre
      damp: D.shock.map(s => 1 - T.dmgShockDamp * s),                   // shock: share of damping left
      sag: D.shock.map(s => s * T.dmgShockSag),                         // m the corner sits lower
      wobble: D.rim.map(r => r * T.dmgRimWobble),                       // rad of wobble per turn of the wheel
      beams: [D.lightL < 0.7 ? 1 - D.lightL * 0.6 : 0, D.lightR < 0.7 ? 1 - D.lightR * 0.6 : 0],
      leak: D.sump * T.dmgSumpLeak,                                     // share of the engine's oil lost a second while it runs
    };
  }
  /** Condition out of 100: the body and every part, for the HUD and the resale talk. */
  function condition(D) {
    const parts = [D.body, D.radiator, D.steering, (D.lightL + D.lightR) / 2, D.windscreen, D.sump, ...D.shock, ...D.rim];
    const worst = Math.max(...parts), mean = parts.reduce((a, b) => a + b, 0) / parts.length;
    return Math.round(100 * (1 - 0.6 * worst - 0.4 * mean));
  }
  // how a used vehicle's wear is spread: panels and glass first, then shocks and rims, the running gear least
  const WORN = { body: 1, windscreen: 0.35, lightL: 0.3, lightR: 0.3, radiator: 0.2, sump: 0.1, steering: 0.1, shock: 0.55, rim: 0.3 };
  /** The damage of a used vehicle in this condition (percent): worn all over, tired panels most, so its advertised
   *  condition is what the workshop finds. id varies which corner is worst. */
  function worn(cond, id = 0) {
    const D = create(), share = Object.keys(WORN).reduce((a, k) => a + (k === 'lightL' || k === 'lightR' ? WORN[k] / 2 : WORN[k] * (Array.isArray(D[k]) ? 4 : 1)), 0) / 14;
    const w = clamp01((1 - Math.max(0, Math.min(100, cond)) / 100) / (0.6 + 0.4 * share));
    for (const k of Object.keys(WORN)) if (!Array.isArray(D[k])) D[k] = WORN[k] * w;
    const tilt = [1.25, 0.75, 1.1, 0.9];
    for (let i = 0; i < 4; i++) { const t = tilt[(i + Math.abs(id | 0)) % 4]; D.shock[i] = WORN.shock * w * t; D.rim[i] = WORN.rim * w * t; }
    if (D.steering > 0) D.pull = id % 2 ? 1 : -1;
    return D;
  }
  /** The worst things wrong, as short words, for the HUD. */
  function faults(D) {
    const f = [];
    if (D.radiator > 0.05) f.push(['Radiator', D.radiator]);
    if (D.steering > 0.05) f.push(['Steering', D.steering]);
    D.shock.forEach((s, i) => { if (s > 0.05) f.push(['Shock ' + ['FL', 'FR', 'RL', 'RR'][i], s]); });
    D.rim.forEach((s, i) => { if (s > 0.05) f.push(['Rim ' + ['FL', 'FR', 'RL', 'RR'][i], s]); });
    if (D.sump > 0.05) f.push(['Sump', D.sump]);
    if (D.windscreen > 0.05) f.push(['Windscreen', D.windscreen]);
    if (Math.max(D.lightL, D.lightR) > 0.05) f.push(['Headlights', Math.max(D.lightL, D.lightR)]);
    if (D.body > 0.05) f.push(['Panels', D.body]);
    return f.sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ name: n, level: v, grade: grade(v) }));
  }
  /** Kev's repair list: only what is wrong, each with a price ($) and hours in the bay. */
  function repairs(D, T) {
    const r = [], add = (id, name, cost, hours) => r.push({ id, name, cost: Math.round(cost), hours: Math.round(hours * 4) / 4 });
    if (D.body > 0.03 || D.dents.length) add('panel', 'Panel beating: pull the dents, fill and paint', T.dmgPanelCost * Math.max(0.15, D.body), 1 + 6 * D.body);
    if (D.radiator > 0.03) add('radiator', D.radiator >= 0.7 ? 'New radiator' : 'Radiator: solder the core', T.dmgRadiatorCost * (D.radiator >= 0.7 ? 1 : 0.45), D.radiator >= 0.7 ? 1.5 : 0.75);
    if (D.steering > 0.03) add('align', 'Straighten the tie rod and align the front end', T.dmgAlignCost * (1 + D.steering), 1);
    const sh = D.shock.filter(s => s > 0.03).length; if (sh) add('shocks', 'Replace ' + sh + ' shock' + (sh > 1 ? 's' : ''), T.dmgShockCost * sh, 0.75 * sh);
    const rm = D.rim.filter(s => s > 0.03).length; if (rm) add('rims', 'Replace ' + rm + ' bent rim' + (rm > 1 ? 's' : ''), T.dmgRimCost * rm, 0.5 * rm);
    if (Math.max(D.lightL, D.lightR) > 0.03) add('lights', 'Headlight' + (D.lightL > 0.03 && D.lightR > 0.03 ? 's' : '') + ': new lens and globe', T.dmgLightCost * ((D.lightL > 0.03) + (D.lightR > 0.03)), 0.5);
    if (D.windscreen > 0.03) add('screen', 'New windscreen', T.dmgScreenCost, 2);
    if (D.sump > 0.03) add('sump', 'Weld the sump, new oil', T.dmgSumpCost, 1.5);
    return r;
  }
  /** Do one repair from the list. */
  function repair(D, id) {
    if (id === 'panel') { D.body = 0; D.dents = []; }
    else if (id === 'radiator') D.radiator = 0;
    else if (id === 'align') { D.steering = 0; D.pull = 0; }
    else if (id === 'shocks') D.shock = [0, 0, 0, 0];
    else if (id === 'rims') D.rim = [0, 0, 0, 0];
    else if (id === 'lights') { D.lightL = 0; D.lightR = 0; }
    else if (id === 'screen') D.windscreen = 0;
    else if (id === 'sump') D.sump = 0;
  }
  /**
   * A dent to press into the body mesh: where (model space), which way, how wide and how deep, from the hit's speed.
   * Kept on the damage so the dents come back when the wagon is rebuilt or loaded.
   */
  function dent(D, p, n, speed, T) {
    const over = speed - T.dmgMinSpeed; if (over <= 0) return null;
    const d = { p, n, r: T.dentRadius + T.dentRadiusPerMs * over, depth: Math.min(T.dentMax, T.dentDepthPerMs * over) };
    D.dents.push(d); if (D.dents.length > T.dentKeep) D.dents.shift();
    return d;
  }
  /** Plain data for the save. */
  function save(D) { return JSON.parse(JSON.stringify(D)); }
  function load(o) { const D = create(); if (o && typeof o === 'object') for (const k of Object.keys(D)) if (k in o) D[k] = o[k]; return D; }
  return { create, worn, zone, grade, hit, wheelHit, effects, condition, faults, repairs, repair, dent, save, load };
})();
if (typeof module !== 'undefined') module.exports = Damage;
