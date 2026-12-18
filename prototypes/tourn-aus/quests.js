// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-14 (catch steps: 2026-12-15)
//
// The quest engine: jobs, their steps, rewards and reputation. Data-driven: the jobs are
// CATALOGUE.quests (data.js); this file only knows the kinds of step. The game hands it what
// it needs (positions, named tests, the reward payout) so it runs, and can be tested, alone.
//
// A step finishes on one of:
//   { ev: 'fuel' }                       an event the game reports with Quests.note({ ev: 'fuel', ... });
//                                        any other key on the step (npc, item, id) must match the event's
//   { ev: 'camp', before: 17.5 }         the same, and the event's hour must be earlier than 'before'
//   { reach: 'sign', r: 40 }             the player (in the car or on foot) is within r m of a place
//   { test: 'psiAtMost', value: 18 }     a named test the game supplies returns true
//   count: 3                             (with ev) the event must happen this many times
//   { ev: 'catch', what: 'mulloway', where: 'surf', atLeast: { len: 90 } }
//                                        keys must match; atLeast: each number on the event must be at least this
// A quest may carry limitHours: past that many in-game hours since it was taken, it fails and
// can be taken again from its giver.
'use strict';

window.Quests = (() => {
  let defs = {}, env = null;
  // st: plain data only, so it saves as JSON
  let st = { active: {}, done: {}, failed: {}, rep: 0, tracked: '', runs: {} };

  /**
   * Starts the engine. env supplies: place(key) -> {x, z, r} or null, pos() -> {x, z}, hour() -> number
   * (hours since day 1 started, so limits span days), tests (name -> fn(step, id) -> bool), pay(reward, id)
   * to hand out the reward (returns a line saying what was paid), hook(name, id) for a quest's side
   * effects (a vehicle appears), say(text, kind) for messages, and log(event) for the run's event list.
   */
  function init(questDefs, environment) { defs = questDefs; env = environment; reset(); }
  function reset() { st = { active: {}, done: {}, failed: {}, rep: 0, tracked: '', runs: {} }; }

  /** True when the quest can be offered: not active, not done (unless repeatable), its prerequisites done. */
  function available(id) {
    const q = defs[id]; if (!q || st.active[id]) return false;
    if (st.done[id] && !q.repeatable) return false;
    for (const r of q.requires || []) if (!st.done[r]) return false;
    if (q.repMin && st.rep < q.repMin) return false;
    return true;
  }
  /** Takes the quest: its first step becomes current and it becomes the tracked job. */
  function start(id) {
    if (!available(id)) return false;
    const q0 = defs[id], h = env.hour();
    st.active[id] = { step: 0, count: 0, t0: h, data: {}, until: q0.untilHour !== undefined ? Math.floor(h / 24) * 24 + q0.untilHour : -1 };
    st.tracked = id; delete st.failed[id];
    const q = defs[id]; env.log({ quest: id, started: 1 });
    env.say('New job: ' + q.name + '. ' + q.steps[0].text, 'quest');
    if (q.onStart) env.hook(q.onStart, id);
    settle(id);
    return true;
  }
  function stepOf(id) { const a = st.active[id]; return a ? defs[id].steps[a.step] : null; }
  function advance(id) {
    const a = st.active[id], q = defs[id], s = q.steps[a.step];
    env.log({ quest: id, step: a.step });
    if (s.done) env.say(s.done, 'quest');
    if (s.hook) env.hook(s.hook, id);
    a.step++; a.count = 0; a.data = {};
    if (s.start && available(s.start) && (!env.canStart || env.canStart(s.start))) start(s.start);
    if (a.step >= q.steps.length) return finish(id);
    env.say(q.name + ': ' + q.steps[a.step].text, 'quest');
    settle(id);
  }
  function finish(id) {
    const q = defs[id];
    delete st.active[id]; st.done[id] = (st.done[id] || 0) + 1; st.runs[id] = (st.runs[id] || 0) + 1;
    st.rep += q.reward.rep || 0;
    const paid = env.pay(q.reward, id);
    env.say('Job done: ' + q.name + (paid ? '. ' + paid : '') + '.', 'quest');
    env.log({ quest: id, done: 1, rep: st.rep });
    if (st.tracked === id) st.tracked = Object.keys(st.active)[0] || '';
    if (q.next) for (const n of [].concat(q.next)) if (available(n) && !defs[n].giver) start(n);
  }
  function fail(id, why) {
    const q = defs[id]; delete st.active[id]; st.failed[id] = 1;
    env.say('Job failed: ' + q.name + '. ' + why, 'warn');
    env.log({ quest: id, failed: 1 });
    if (q.onFail) env.hook(q.onFail, id);
    if (st.tracked === id) st.tracked = Object.keys(st.active)[0] || '';
  }
  // a step that is already true the moment it becomes current (the tank is already full,
  // the tyres are already down) finishes straight away
  function settle(id) {
    const s = stepOf(id); if (!s) return;
    if ((s.test && env.tests[s.test] && env.tests[s.test](s, id)) || (s.reach && near(s))) advance(id);
  }
  function near(s) {
    const p = typeof s.reach === 'object' ? s.reach : env.place(s.reach), me = env.pos();
    return !!p && Math.hypot(me.x - p.x, me.z - p.z) < (s.r || p.r || 20);
  }

  /** The game reports something that happened: { ev: 'talk', npc: 'shaz' }, { ev: 'fuel' }, ... */
  function note(ev) {
    for (const id of Object.keys(st.active)) {
      const s = stepOf(id); if (!s || !s.ev || s.ev !== ev.ev) continue;
      let ok = true;
      for (const k of ['npc', 'item', 'id', 'what', 'where']) if (s[k] !== undefined && s[k] !== ev[k]) ok = false;
      if (s.atLeast) for (const k of Object.keys(s.atLeast)) if (!(ev[k] >= s.atLeast[k])) ok = false;
      if (s.before !== undefined && !(ev.hour < s.before)) ok = false;
      if (!ok) continue;
      const a = st.active[id]; a.count++;
      if (a.count >= (s.count || 1)) advance(id);
    }
  }
  /** Called every step: position and test steps, and time limits. */
  function tick() {
    for (const id of Object.keys(st.active)) {
      const q = defs[id], a = st.active[id];
      if (q.limitHours && env.hour() - a.t0 > q.limitHours) { fail(id, q.failText || 'Out of time.'); continue; }
      if (a.until >= 0 && env.hour() > a.until) { fail(id, q.failText || 'Out of time.'); continue; }
      const s = stepOf(id);
      if (s && s.reach && near(s)) advance(id);
      else if (s && s.test && env.tests[s.test] && env.tests[s.test](s, id)) advance(id);
    }
  }

  /** Where the current step of a quest points: { x, z } or null. */
  function target(id) {
    const s = stepOf(id); if (!s) return null;
    const key = s.at || s.reach || (s.npc ? 'npc:' + s.npc : null);
    if (!key) return null;
    if (typeof key === 'object') return key;
    return env.place(key);
  }
  const TITLES = [[0, 'Blow-in'], [20, 'Regular'], [45, 'Local'], [80, 'Pindan legend']];
  function title(rep = st.rep) { let t = TITLES[0][1]; for (const [n, name] of TITLES) if (rep >= n) t = name; return t; }
  function nextTitle(rep = st.rep) { for (const [n, name] of TITLES) if (rep < n) return { at: n, name }; return null; }

  return {
    init, reset, available, start, note, tick, target, stepOf, title, nextTitle, fail,
    /** Moves the tracked job (the one on the HUD and the markers) to the next active one. */
    cycleTracked() { const ids = Object.keys(st.active); if (!ids.length) return ''; st.tracked = ids[(ids.indexOf(st.tracked) + 1) % ids.length]; return st.tracked; },
    track(id) { if (st.active[id]) st.tracked = id; },
    isActive: id => !!st.active[id], isDone: id => !!st.done[id], data: id => (st.active[id] ? st.active[id].data : null),
    get defs() { return defs; }, get state() { return st; },
    get rep() { return st.rep; }, set rep(v) { st.rep = v; },
    get tracked() { return st.tracked; },
    activeIds: () => Object.keys(st.active), doneIds: () => Object.keys(st.done),
    save() { return JSON.parse(JSON.stringify(st)); },
    load(s) { reset(); if (s) Object.assign(st, JSON.parse(JSON.stringify(s))); },
  };
})();
