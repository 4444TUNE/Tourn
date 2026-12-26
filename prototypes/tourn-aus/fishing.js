// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-15
//
// The fishing engine: which fish bites, when, and the fight on the line. Data-driven: the species,
// baits and rods are CATALOGUE.fish / .baits / .rods (data.js), every number is a tuning value
// (config.js). It touches no page and no world: the game hands it the spot (habitat, cast distance,
// the clock) and a seeded rng, so it runs, and is tested, on its own (tests/fishing.test.js).
//
// All fish sizes, weights, legal lengths and bag limits are SIMULATED game values, not real rules.
'use strict';

window.Fishing = (() => {
  let SP = {}, BAITS = {}, RODS = {}, T = null, rng = () => 0.5;

  /** catalogue: { fish, baits, rods }; tuning: an object of numbers (tune); random: () => [0, 1). */
  function init(catalogue, tuning, random) { SP = catalogue.fish; BAITS = catalogue.baits; RODS = catalogue.rods; T = tuning; rng = random; }

  // ---- The clock and the tide ----------------------------------------------------------------
  /** Part of the day for a clock hour: 'dawn', 'day', 'dusk' or 'night'. */
  function period(hour) {
    const h = ((hour % 24) + 24) % 24;
    if (h >= 5 && h < 8.5) return 'dawn';
    if (h >= 8.5 && h < 16.5) return 'day';
    if (h >= 16.5 && h < 20) return 'dusk';
    return 'night';
  }
  /** Simulated semi-diurnal tide. abs: hours since day 1 began. h in m about mean sea level. */
  function tide(abs) {
    const p = 2 * Math.PI * abs / T.tidePeriod + T.tidePhase;
    return { h: Math.sin(p) * T.tideRange / 2, rising: Math.cos(p) > 0 };
  }

  // ---- What bites ------------------------------------------------------------------------------
  /**
   * Each species' share of the bites for a spot. ctx: { habitat, bait, hour (clock), abs (hours since
   * day 1), dist (m of line out) }. A species needs the habitat and to take the bait; its time of day,
   * whether the cast reaches where it feeds, and how rare it is scale it.
   */
  function weights(ctx) {
    const out = [];
    for (const id of Object.keys(SP)) {
      const s = SP[id], hw = s.habitats[ctx.habitat] || 0, bw = s.baits[ctx.bait] || 0;
      if (!hw || !bw) continue;
      const tw = s.when[period(ctx.hour)] !== undefined ? s.when[period(ctx.hour)] : 1;
      const rw = ctx.boat || (ctx.dist >= s.range[0] && ctx.dist <= s.range[1]) ? 1 : T.offRangeMul;   // over the side of a boat you are on top of them
      out.push([id, hw * bw * tw * rw * (s.rarity || 1)]);
    }
    return out;
  }
  /** Bites a second for a spot: the sum of the weights, the bait's scent and a rising tide. */
  function biteRate(ctx) {
    const sum = weights(ctx).reduce((a, w) => a + w[1], 0);
    const b = BAITS[ctx.bait] || {};
    return T.biteBase * Math.min(T.biteCap, sum) * (b.scent || 1) * (tide(ctx.abs).rising ? T.risingTideMul : 1) * (ctx.mul === undefined ? 1 : ctx.mul);
  }
  /** The species that bites, by weight; '' when nothing lives here for this bait. */
  function pick(ctx) {
    const w = weights(ctx); let tot = 0;
    for (const x of w) tot += x[1];
    if (tot <= 0) return '';
    let r = rng() * tot;
    for (const x of w) { r -= x[1]; if (r <= 0) return x[0]; }
    return w[w.length - 1][0];
  }
  /** A fish of a species: length (cm) skewed toward the small end, weight from length. */
  function makeFish(id) {
    const s = SP[id], u = Math.pow(rng(), T.sizeSkew);
    const len = Math.round(s.len[0] + (s.len[1] - s.len[0]) * u);
    return { sp: id, len, kg: weightOf(id, len) };
  }
  /** Weight in kg for a length in cm: kg = wa * (len / 100)^3 (simulated). */
  function weightOf(id, len) { return Math.round(SP[id].wa * Math.pow(len / 100, 3) * 100) / 100; }
  /** Why a fish must go back ('' if you may keep it). bagCount: how many of this species kept today. */
  function mustRelease(fish, bagCount) {
    const s = SP[fish.sp];
    if (s.release) return s.releaseWhy || 'Release only.';
    if (s.legal && fish.len < s.legal) return 'Undersize: the legal length is ' + s.legal + ' cm (simulated).';
    if (s.bag !== undefined && bagCount >= s.bag) return 'Bag limit: ' + s.bag + ' a day (simulated).';
    return '';
  }

  // ---- Waiting for a bite --------------------------------------------------------------------------
  /**
   * A line in the water. ctx as for weights; lure: true when the bait is a lure (bites come while
   * you work it in, not while it sits). Phases: wait -> nibble -> take -> (strike) or gone.
   */
  function newWait(ctx) { return { ctx, phase: 'wait', sp: '', phT: 0, tapT: 0 }; }
  /**
   * One step of waiting. moving: the line is being wound in (a lure only gets hit moving).
   * Returns '' or 'bite' (nibbles begin), 'tap', 'take' (strike now), 'steal' (bait stolen),
   * 'selfhook' (it hooked itself), 'dropped' (it let go).
   */
  function stepWait(w, dt, moving) {
    const lure = !!(BAITS[w.ctx.bait] || {}).lure;
    if (w.phase === 'wait') {
      const k = lure ? (moving ? T.lureMoveMul : T.lureStillMul) : (moving ? 0.5 : 1);
      if (rng() < biteRate(w.ctx) * k * dt) {
        w.sp = pick(w.ctx); if (!w.sp) return '';
        const s = SP[w.sp];
        w.phase = 'nibble'; w.phT = (lure ? 0.15 : s.nibble) * (0.5 + rng()); w.tapT = 0;
        return 'bite';
      }
      return '';
    }
    if (w.phase === 'nibble') {
      w.phT -= dt; w.tapT -= dt;
      let ev = '';
      if (w.tapT <= 0) { w.tapT = 0.25 + rng() * 0.6; ev = 'tap'; }
      if (w.phT <= 0) {
        const s = SP[w.sp];
        if (s.thief && rng() < s.thief) { w.phase = 'gone'; return 'steal'; }
        w.phase = 'take'; w.phT = T.strikeWindow; return 'take';
      }
      return ev;
    }
    if (w.phase === 'take') {
      w.phT -= dt;
      if (w.phT <= 0) { w.phase = 'gone'; return rng() < (SP[w.sp].selfHook || 0) ? 'selfhook' : 'dropped'; }
    }
    return '';
  }
  /** The player strikes: 'hooked', 'missed' (in the window but no hook-up), 'early' (only nibbling), or 'nothing'. */
  function strike(w, bonus = 0) {
    if (w.phase === 'take') { w.phase = 'gone'; return rng() < T.hookChance + bonus ? 'hooked' : 'missed'; }
    if (w.phase === 'nibble') { w.phase = 'gone'; return 'early'; }
    return 'nothing';
  }

  // ---- The fight -------------------------------------------------------------------------------------
  /** Drag as a fraction of the line's breaking strain, for drag levels 1 to 5. */
  function dragFrac(level) { return T.dragMin + (T.dragMax - T.dragMin) * (Math.max(1, Math.min(5, level)) - 1) / 4; }
  /**
   * A hooked fish on a rod. dist: m of line out. drag: level 1-5. habitat: for snags.
   * P is the fish's pull in kg-force at full strength; S its stamina, 0 to 1.
   */
  function newFight(fish, rodId, dist, drag, habitat) {
    const s = SP[fish.sp];
    return { fish, s, rod: RODS[rodId], D: dist, S: 1, P: Math.max(0.25, fish.kg * s.fight), mode: 'run', modeT: 0.8 + rng() * 1.2,
      drag, habitat, tension: 0, snapT: 0, slackT: 0, shoreRun: false, jumps: 0, t: 0, slipping: false };
  }
  /**
   * One step of the fight. reel: the reel is being wound. Returns '' or an event: 'run', 'jump',
   * 'snap' (line broke), 'slack' (hook pulled on a slack line), 'tear' (hook tore out of a soft mouth),
   * 'snag' (busted off in structure),
   * 'spooled' (ran out of line), 'landed'.
   *
   * Forces in kg-force. The fish pulls hard on a run, gently when holding, barely when tired, not at
   * all mid-jump. If its pull plus your winding beats the drag, the drag slips: no line comes back,
   * and on a run line goes out. Winding against a run, or through a jump, jolts the line in proportion
   * to the fish's pull: on a big fish that is more than the line can hold. A soft-mouthed fish held hard
   * (a high drag) can tear the hook out.
   */
  function stepFight(f, reel, dt) {
    const s = f.s, line = f.rod.lineKg, drag = dragFrac(f.drag) * line;
    f.t += dt; f.modeT -= dt;
    let ev = '';
    if (f.mode !== 'tired' && f.S < T.tiredAt) f.mode = 'tired';
    if (f.modeT <= 0 && f.mode !== 'tired') {
      if (f.mode === 'jump') { f.mode = 'run'; f.modeT = 0.4 + rng() * 0.8; }
      else if (f.mode === 'run') { f.mode = 'hold'; f.modeT = 1 + rng() * 2.5; }
      else f.modeT = 0.5;
    }
    if (f.mode === 'hold' && rng() < s.runs * T.runRate * (0.25 + 0.75 * f.S) * dt) { f.mode = 'run'; f.modeT = (1 + rng() * 2) * (0.5 + 0.5 * f.S); ev = 'run'; }
    if (f.mode !== 'tired' && !f.shoreRun && f.D < T.shoreRunDist && f.S > T.shoreRunAt) { f.shoreRun = true; f.mode = 'run'; f.modeT = 1.5; ev = 'run'; }
    if (f.mode === 'run' && s.jumps && rng() < s.jumps * T.jumpRate * dt) { f.mode = 'jump'; f.modeT = 0.7; f.jumps++; ev = 'jump'; }

    const pull = f.mode === 'run' ? f.P * (0.55 + 0.45 * f.S) : f.mode === 'hold' ? f.P * 0.3 * f.S : f.mode === 'tired' ? f.P * 0.06 : 0;
    const speed = T.runSpeed * (s.dash || 1) * (0.6 + 0.4 * f.S);
    const want = pull + (reel ? T.reelLoad * line : 0);
    let tension, dD = 0;
    f.slipping = false;
    if (f.mode === 'jump') {
      tension = reel ? drag + T.reelJolt * 1.5 * f.P : 0.03 * line;   // cranking through a head-shake
    } else if (want > drag) {
      f.slipping = pull > drag;
      tension = drag + (reel && f.mode === 'run' ? T.reelJolt * pull : 0); // cranking against a run: worse the bigger the fish
      dD = f.slipping ? speed * (1 - 0.7 * drag / pull) * dt : 0;
    } else {
      tension = want;
      dD = reel ? -T.reelSpeed * (f.rod.reelMul || 1) * (1 - 0.7 * pull / drag) * dt : (f.mode === 'hold' ? 0.4 * f.S * dt : 0);
    }
    f.D = Math.max(0, f.D + dD); f.tension = tension;
    f.S = Math.max(0, f.S - dt * tension / (f.P * T.staminaK) * (f.mode === 'run' ? 1.4 : 1));
    if (tension < 0.15 * f.P) f.S = Math.min(1, f.S + dt * T.staminaBack);

    if (tension > line) f.snapT += dt; else f.snapT = Math.max(0, f.snapT - dt * 2);
    if (f.snapT > T.snapTime) return 'snap';
    if (tension < T.slackKg) f.slackT += dt; else f.slackT = 0;
    if (f.slackT > T.slackTime) return 'slack';
    if (f.D > f.rod.spool) return 'spooled';
    if (s.softMouth && tension > T.tearFrom * line && rng() < T.tearChance * s.softMouth * (tension / line - T.tearFrom) * dt) return 'tear';
    if (f.mode === 'run' && s.snag && ['creek', 'wreck', 'rocks', 'reef', 'ship'].includes(f.habitat) && tension < 0.5 * line && rng() < T.snagChance * s.snag * dt) return 'snag';
    if (f.D <= T.landDist) return 'landed';
    return ev;
  }

  // ---- The esky and the counter ------------------------------------------------------------------------
  /** What the counter pays for a kept fish: $ per kg, less when a day old (simulated prices). */
  function value(f, today) {
    const s = SP[f.sp], age = today - f.day;
    if (!s.price || age >= T.spoilDays) return 0;
    return Math.round(f.kg * s.price * (age >= 1 ? T.staleMul : 1));
  }

  return { init, period, tide, weights, biteRate, pick, makeFish, weightOf, mustRelease, newWait, stepWait, strike, dragFrac, newFight, stepFight, value,
    get species() { return SP; }, get baits() { return BAITS; }, get rods() { return RODS; } };
})();
