// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-17
//
// The weather: a small seeded state machine stepped in game hours. Each kind (clear, breezy, dust,
// overcast, showers, storm) is a set of targets the sky drifts towards; every few hours it rolls the
// next kind from a table. Rain wets the ground, sun and wind dry it. The kinds and the table are
// CATALOGUE.weather (data.js), the rates are tuning values (config.js). It owns its own random
// stream (state.r, plain data, so it saves as JSON), touches no page and no world, and a forecast
// runs on a copy, so looking ahead never changes what comes. Tested in tests/weather.test.js.
'use strict';

window.Weather = (() => {
  /** One step of mulberry32 on the state's own seed; returns 0..1. */
  function roll(w) {
    w.r = (w.r + 0x6D2B79F5) | 0;
    let t = Math.imul(w.r ^ (w.r >>> 15), w.r | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /**
   * A new weather state. kinds and next: CATALOGUE.weather; tune: { hours, blendHours, wetHours, dryHours }.
   * Starts settled on `kind`, with the ground dry.
   */
  function create(seed, kind, kinds) {
    const k = kinds[kind];
    return { kind, t: 0, r: (seed ^ 0x5eed1e) | 0, cloud: k.cloud, wind: k.wind, dust: k.dust, rain: k.rain, wet: 0, dir: 1.1, gust: 0 };
  }
  /** Picks the next kind from the table with the state's own dice. */
  function pick(w, next) {
    const row = next[w.kind], u = roll(w);
    let acc = 0;
    for (const [k, p] of Object.entries(row)) { acc += p; if (u < acc) return k; }
    return Object.keys(row)[0];
  }
  /**
   * Advances the weather by dtHours. cfg: { kinds, next, hours, blendHours, wetHours, dryHours, sun }
   * where sun is 0 at night and 1 in full day (drying is slower without it).
   */
  function step(w, dtHours, cfg) {
    w.t += dtHours;
    if (w.t >= cfg.hours) { w.t -= cfg.hours; w.kind = pick(w, cfg.next); w.dir += (roll(w) - 0.5) * 1.2; }
    const k = cfg.kinds[w.kind], a = 1 - Math.exp(-dtHours / cfg.blendHours);
    w.cloud += (k.cloud - w.cloud) * a; w.wind += (k.wind - w.wind) * a; w.dust += (k.dust - w.dust) * a; w.rain += (k.rain - w.rain) * a;
    if (w.rain < 0.002) w.rain = 0;
    // the ground: rain wets it, sun and wind dry it
    const sun = cfg.sun === undefined ? 1 : cfg.sun;
    w.wet += w.rain * dtHours / cfg.wetHours;
    w.wet -= (1 - w.rain) * dtHours / cfg.dryHours * (0.35 + 0.65 * sun) * (1 + w.wind / 12);
    w.wet = clamp(w.wet, 0, 1);
    return w;
  }
  /** Gusts on top of the mean wind, in m/s: a slow wander, never below zero. t: game seconds. */
  function windAt(w, t) { return Math.max(0, w.wind * (1 + 0.35 * Math.sin(t * 0.21) * Math.sin(t * 0.073 + 1.3))); }
  /** The kinds for the next `hours`, one a game hour, from a copy: the real weather is not touched. */
  function forecast(w, hours, cfg) {
    const c = JSON.parse(JSON.stringify(w)), out = [];
    for (let h = 0; h < hours; h++) { step(c, 1, cfg); out.push(c.kind); }
    return out;
  }
  /** Sets the kind at once (a test, or a probe): the sky still blends towards it. */
  function force(w, kind) { w.kind = kind; w.t = 0; return w; }
  /** "Fresh sea breeze, wind 31 km/h", with the ground when it is wet; short: "Breezy 31 km/h" for the HUD. */
  function describe(w, kinds, short) {
    const k = kinds[w.kind], kmh = Math.round(w.wind * 3.6);
    if (short) return (k.short || k.name) + ' ' + kmh + ' km/h';
    return k.name + ', wind ' + kmh + ' km/h' + (w.wet > 0.5 ? ', ground wet' : w.wet > 0.15 ? ', ground damp' : '');
  }
  /** A line for the journal: what the next hours hold, in words. */
  function outlook(w, cfg) {
    const f = forecast(w, 12, cfg), first = (k) => f.indexOf(k);
    const rainAt = Math.min(...['showers', 'storm'].map(first).filter(i => i >= 0), 99);
    if (w.rain > 0.05) { const dry = f.findIndex(k => cfg.kinds[k].rain === 0); return dry < 0 ? 'Rain set in for the day.' : 'Rain easing in about ' + (dry + 1) + ' h.'; }
    if (rainAt < 99) return (f[rainAt] === 'storm' ? 'Storms' : 'Showers') + ' likely in about ' + (rainAt + 1) + ' h.';
    if (first('dusty') >= 0) return 'Dusty winds coming in about ' + (first('dusty') + 1) + ' h.';
    return 'Fine for the next twelve hours.';
  }
  return { create, step, windAt, forecast, force, describe, outlook, roll };
})();
