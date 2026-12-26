// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// vans.js: the rules caravans and camper trailers go by. What one weighs and how much of that sits on the ball, whether a
// vehicle may tow it, when it starts to sway and what stops it, what a rough road does to it, its water, battery and sun,
// the cooking, a night's rest, and the touring log. Pure rules, no page and no THREE, so Node tests them; touring.js runs
// the game on them and vankit.js draws the vans. Every weight, price and figure is SIMULATED.
// Loads in the browser as window.Vans and in Node as module.exports.
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, G = 9.81;
  const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

  /** Where you put the heavy gear, and how far ahead of the wheels that is as a share of the body's length. */
  const PACK = { front: { name: 'up front', arm: 0.2 }, mid: { name: 'over the wheels', arm: 0.02 }, back: { name: 'down the back', arm: -0.25 } };

  /** What follows from a van's own figures: tow is coupling to axle, nose and tail are the body's ends from the axle (m). */
  function derive(def) { const off = def.len * 0.05; return { off, nose: def.len / 2 + off, tail: def.len / 2 - off, tow: def.len / 2 + off + def.bar }; }
  /** What fitted extras make of the van: water (L), battery (Ah), solar (W). */
  function gear(def, opts = {}) { return { water: def.water, ah: def.ah + (opts.battery ? 100 : 0), solar: def.solar + (opts.solar ? 200 : 0), fridge: def.fridge }; }
  /** All up, kg: the van, its extras, the water in it and your gear. */
  const extraKg = (opts, O) => Object.keys(opts || {}).reduce((a, k) => a + (opts[k] && O && O[k] ? O[k].kg : 0), 0);
  function mass(def, r, T, O) { return def.tare + extraKg(r.opts, O) + r.water + T.vanGearKg * def.gear; }
  /** kg on the tow ball: the van's own, moved by where the gear is packed. Never under nothing. */
  function ball(def, r, T) { const d = derive(def); return Math.max(5, def.ball + T.vanGearKg * def.gear * PACK[r.pack || 'mid'].arm * def.len / d.tow + r.water * 0.06 * def.len / d.tow); }
  /** Whether a vehicle may tow it: { ok, why }. towKg is the vehicle's rating. */
  function mayTow(towKg, def, name) { return def.atm <= towKg ? { ok: true, why: '' } : { ok: false, why: 'Too heavy: the ' + def.name + ' is rated to ' + def.atm.toLocaleString('en-AU') + ' kg and the ' + name + ' may tow ' + towKg.toLocaleString('en-AU') + ' kg.' }; }

  // ---- Sway ---------------------------------------------------------------------------------------------------------------
  /** The speed it starts to wag by itself (km/h): more weight on the ball is steadier, a van heavier than what tows it is not. */
  function swaySpeed(def, r, carKg, T, O) { const m = mass(def, r, T, O), share = ball(def, r, T) / m; return clamp(T.swayBase + T.swayPerShare * share + 40 * clamp(0.8 - m / carKg, -0.6, 0.6) + (r.opts && r.opts.sway ? T.swayCtlKmh : 0), 55, 190); }
  /**
   * One step of the wag: s = { a: how far off straight (rad), w: rad/s }. v km/h, vc the speed from swaySpeed, push rad/s2 from
   * wind and wheel, brake 0..1. Under vc it dies away; over it, it builds. Braking feeds it, easing off starves it.
   */
  function swayStep(s, v, vc, push, brake, T, dt) {
    const w0 = 3.3, k = v / vc, z = clamp(T.swayDamp * (1 - k * k) - 0.16 * brake * clamp(k - 0.55, 0, 0.5) * 2, -0.13, 0.5);
    const stiff = 1 + 1.4 * Math.min(1, s.a * s.a * 14);
    s.w += (-w0 * w0 * s.a * stiff - 2 * z * w0 * s.w + push * clamp(v / 60, 0, 1.4)) * dt; s.a += s.w * dt;
    if (v < 12) { const q = Math.exp(-dt * 4); s.a *= q; s.w *= q; } if (Math.abs(s.a) > 0.42) { s.a = Math.sign(s.a) * 0.42; s.w *= 0.4; } return s;
  }
  /** How big the wag is, 0 (none) to 1 (losing it), from both where it is and how fast it is going. */
  const swaySize = s => clamp(Math.hypot(s.a, s.w / 3.3) / 0.3, 0, 1);
  /** Newtons the wag puts sideways on the ball (+ to the vehicle's left). */
  const swayPull = (s, kg, tow, T) => -kg * 3.3 * 3.3 * s.a * tow * T.swayPull;
  /** Newtons of air it drags along at v m/s. */
  const drag = (def, v) => 0.6 * def.cda * v * Math.abs(v);
  /** How much more fuel a long run takes with it behind: x the usual. */
  const fuelFactor = (def, kg) => 1 + kg / 1000 * 0.16 + def.cda * 0.055;

  // ---- Rough roads -----------------------------------------------------------------------------------------------------------
  const ROUGH = { gravel: 1, dirt: 0.78, grass: 0.7, sand: 0.85, wetsand: 0.85, mud: 0.7, rock: 0.4 };
  /** km/h it can take on a surface without shaking loose; Infinity on the bitumen. */
  function safeKmh(def, surf) { const f = ROUGH[surf]; return f ? (34 + 66 * def.tough) * f : Infinity; }
  /** Percent of its condition it loses a second at v km/h. */
  function shake(def, surf, v, T) { const over = v - safeKmh(def, surf); return over > 0 ? T.vanShake * over / 10 * (1 - 0.7 * def.tough) : 0; }
  /** What it would sell for now. */
  function value(def, r, O, T) { let p = def.price; for (const k of Object.keys(r.opts || {})) if (r.opts[k] && O[k]) p += O[k].price * 0.6; return Math.round(p * T.vanSell * (0.5 + 0.5 * r.cond / 100) * Math.exp(-(r.nights || 0) / 600) / 10) * 10; }
  function repairCost(def, r, T) { const h = 100 - r.cond; return h < 0.5 ? 0 : Math.ceil(h * Math.max(T.vanRepairMin, def.price * T.vanRepair) / 5) * 5; }

  // ---- Water, battery, sun -------------------------------------------------------------------------------------------------------
  /**
   * Lets h hours go by. r: { water, batt, fridge (on), lights (on) }; c: { hour (now), sun(hour) 0..1, dark(hour) 0..1, mains, driving }.
   * The battery (Ah) loses what the fridge and lights draw, and gains sun, mains, or the vehicle's alternator. Returns r, with
   * r.warm: hours the fridge has been without power.
   */
  function hours(def, r, h, c, T) {
    const g = gear(def, r.opts); let left = Math.max(0, h), t = c.hour;
    while (left > 1e-6) {
      const s = Math.min(1, left), m = t + s / 2, out = (r.fridge ? T.vanFridgeA : 0) + (r.lights ? T.vanLightA * c.dark(m % 24) : 0), inn = c.mains ? 25 : g.solar * c.sun(m % 24) * 0.055 + (c.driving ? 14 : 0);
      r.batt = clamp(r.batt + (inn - out) * s, 0, g.ah); if (r.batt <= 0.01 && r.fridge && inn < out) r.warm = (r.warm || 0) + s; else r.warm = 0; left -= s; t += s;
    }
    return r;
  }
  /** Whether what is in the fridge is staying cold. */
  const cold = r => !!r.fridge && !(r.warm > 2);
  /** Uses water if there is enough: true when there was. */
  function use(r, litres) { if (r.water < litres) return false; r.water = Math.max(0, r.water - litres); return true; }

  // ---- Cooking ---------------------------------------------------------------------------------------------------------------------
  const COOK = { raw: 0.5, good: 0.58, from: 0.68, to: 0.8, over: 0.92 };   // how done a side is, 0..1.2: under raw it is raw, from..to is just right
  /** Something in the pan: two sides, a hot plate. rate: how fast a side cooks (1 a second would be done in one). */
  const cookStart = (rate = 0.17) => ({ side: 0, heat: 0, done: [], rate, t: 0 });
  /** The pan sizzles on; past black it stays black. */
  function cookStep(c, dt) { if (c.done.length >= 2) return c; c.t += dt; c.heat = Math.min(1.2, c.heat + dt * c.rate * (1 + 0.22 * Math.sin(c.t * 2.1))); return c; }
  /** Turns it, or takes it off once both sides have had their go. Returns true when it is ready to eat. */
  function cookTurn(c) { if (c.done.length >= 2) return true; c.done.push(c.heat); c.heat = 0; c.side++; return c.done.length >= 2; }
  /** 0..1 for a side: 1 just right, falling away on both sides of it. */
  function sideScore(h) { return h < COOK.from ? clamp((h - 0.25) / (COOK.from - 0.25), 0, 1) : h <= COOK.to ? 1 : clamp(1 - (h - COOK.to) / 0.3, 0, 1); }
  /** What came off the plate: { score 0..1, word }. */
  function cookResult(c) {
    const s = c.done.map(sideScore), score = s.length ? s.reduce((a, b) => a + b, 0) / 2 : 0, burnt = c.done.some(h => h > COOK.over), raw = c.done.some(h => h < COOK.raw);
    return { score, word: score >= 0.99 ? 'perfect' : burnt ? 'burnt' : raw ? 'raw in the middle' : score > 0.75 ? 'good' : 'all right' };
  }

  // ---- A night ------------------------------------------------------------------------------------------------------------------------
  /** Hours later than usual your eyes get heavy tomorrow: a proper bed, a good dinner, someone to share the fire with. */
  const rest = (dinner, company, T) => Math.round((T.vanRestBed + T.vanRestMeal * clamp(dinner || 0, 0, 1) + (company ? 0.4 : 0)) * 100) / 100;
  /** The touring log: { nights, km, places: [{ name, x, z, n }] }. */
  const newLog = () => ({ nights: 0, km: 0, places: [] });
  /** Writes a night in: true when it is somewhere new (further than apart m from everywhere before). x, z: game metres, any frame that does not move. */
  function logNight(L, name, x, z, apart) { L.nights++; const p = L.places.find(q => Math.hypot(q.x - x, q.z - z) < apart); if (p) { p.n++; p.at = L.nights; return false; } L.places.push({ name, x: Math.round(x), z: Math.round(z), n: 1, at: L.nights }); if (L.places.length > 60) L.places.shift(); return true; }

  // ---- Backing onto a site --------------------------------------------------------------------------------------------------------------
  /** How well a van stands on a site: { d (m off the middle), turn (rad off square, either way round), ok }. site: { x, z, yaw, hw, hd }. */
  function siteFit(x, z, yaw, site, T) {
    const s = Math.sin(site.yaw), c = Math.cos(site.yaw), dx = x - site.x, dz = z - site.z, a = dx * c - dz * s, b = dx * s + dz * c; let turn = Math.abs(wrap(yaw - site.yaw)); turn = Math.min(turn, Math.PI - turn);
    return { d: Math.hypot(dx, dz), side: a, along: b, turn, ok: Math.abs(a) < T.siteSide && Math.abs(b) < T.siteAlong && turn < T.siteTurn };
  }

  /** How many different camps since the log stood at n0 nights: a place you go back to counts again. */
  const campsSince = (L, n0) => L.places.filter(p => p.at > n0).length;

  const api = { PACK, COOK, ROUGH, derive, gear, mass, ball, mayTow, swaySpeed, swayStep, swaySize, swayPull, drag, fuelFactor, safeKmh, shake, value, repairCost, hours, cold, use, cookStart, cookStep, cookTurn, sideScore, cookResult, rest, newLog, logNight, campsSince, siteFit, wrap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Vans = api;
})();
