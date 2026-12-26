// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-17
//
// Competitions: timed runs on a course laid out in the world, and the board they go on. A course is a
// start line, a bearing and a length, with a lane either side and a start box a run-up behind the line
// (World.COURSES). A run is a small state machine fed one observation a step (where the car is, how
// fast, how high above the line): stop in the box to stage, the clock starts at the line, and the run
// ends at the finish, or when it stalls, slides back, leaves the lane, runs out of time or the driver
// gets out. A run that fails is still graded by how far up (a climb) or along (a sprint) it got. The
// comps themselves (name, kind, locals' results, prizes) are CATALOGUE.comps (data.js) and the rules
// are tuning values (config.js), so a new comp is a new course and a new catalogue entry. A 'lap' comp is
// round a circuit (mx.js): either a flying lap against the clock, any time you like, or a race of so many
// laps from behind a start gate against the locals. Cutting a corner does not count: you carry on from where you
// left the track. A 'drag' is two lanes side by side: roll up to the line and stop, watch the lights, go on green; the
// other lane is the next local up the board (rival). A 'trial' is a slow obstacle course round a circuit, scored as the
// time plus penalty seconds for every peg touched and every pull on the winch. Every board also feeds one championship
// (shield), and one comp a day is the day's meet (today). Pure: no page,
// no world, no clock of its own. Tested in tests/comps.test.js.
'use strict';
window.Comps = (() => {
  /** The kinds of comp a run can be scored as: a climb fails by how high it got, a sprint, a drag or a trial by how far; a lap is only ever a time. */
  const KINDS = ['climb', 'sprint', 'lap', 'drag', 'trial'];
  /** Why a run ended early, in words for the HUD. */
  const WHY = { stall: 'Stalled', back: 'Slid back down', lane: 'Out of the pegs', time: 'Out of time', left: 'Out of the car', cross: 'Crossed the centre line' };

  /**
   * A course from its definition: def = { x, z (the middle of the start line), yaw (the bearing up the
   * course, 0 = +z), len (m, line to finish), lane (m either side of the middle), box (m from the line
   * back to the middle of the start box) }. Adds the frame: ux, uz up the course, vx, vz across it.
   */
  function course(def) {
    const ux = Math.sin(def.yaw), uz = Math.cos(def.yaw);
    return Object.assign({}, def, { ux, uz, vx: uz, vz: -ux });
  }
  /** A world point in the course's frame: u metres up the course from the line, v across it. */
  function frame(c, x, z) {
    const dx = x - c.x, dz = z - c.z;
    return { u: dx * c.ux + dz * c.uz, v: dx * c.vx + dz * c.vz };
  }
  /** A fresh run: idle until the car stops in the start box. */
  function create() {
    return { phase: 'idle', t: 0, best: 0, rise: 0, still: 0, cool: 0, lastU: null, result: null };
  }
  function end(run, ok, why, r) {
    run.phase = 'done'; run.cool = r.coolSec;
    run.result = ok ? { ok: true, time: run.t, frac: 1, rise: run.rise } : { ok: false, frac: Math.min(0.999, Math.max(0, run.best) / run.len), rise: run.rise, why };
    return ok ? 'finish' : 'fail';
  }
  /**
   * Steps a run with one observation o = { x, z, kmh, h (m above the start line), dt (s), away (out of
   * the car, being towed) } under rules r = { stageKmh, boxLen, stallKmh, stallSec, rollBack, maxSec,
   * coolSec }. Returns what happened this step: 'staged', 'unstaged', 'go', 'finish', 'fail', 'ready'
   * or ''. On 'finish' and 'fail' run.result holds { ok, time (finish only), frac, rise, why (fail only) }.
   */
  function step(run, c, o, r) {
    const { u, v } = frame(c, o.x, o.z), lastU = run.lastU === null ? u : run.lastU;
    run.lastU = u; run.len = c.len;
    const inLane = Math.abs(v) <= c.lane;
    switch (run.phase) {
      case 'idle':
        if (!o.away && inLane && Math.abs(u + c.box) <= r.boxLen && o.kmh < r.stageKmh) { run.phase = 'staged'; return 'staged'; }
        return '';
      case 'staged':
        if (o.away || !inLane || u < -c.box - r.boxLen) { run.phase = 'idle'; return 'unstaged'; }
        if (u >= 0) {
          // the clock started when the line was crossed, part way through this step
          run.phase = 'running'; run.t = lastU < 0 && u > lastU ? o.dt * u / (u - lastU) : 0;
          run.best = u; run.rise = Math.max(0, o.h); run.still = 0;
          return 'go';
        }
        return '';
      case 'running': {
        run.t += o.dt;
        if (o.away) return end(run, false, 'left', r);
        run.rise = Math.max(run.rise, o.h);
        if (u >= c.len) {
          if (u > lastU) run.t -= o.dt * (u - c.len) / (u - lastU);   // back to the moment it crossed the finish
          return end(run, true, '', r);
        }
        run.best = Math.max(run.best, u);
        if (!inLane) return end(run, false, 'lane', r);
        if (u < run.best - r.rollBack) return end(run, false, 'back', r);
        run.still = o.kmh < r.stallKmh ? run.still + o.dt : 0;
        if (run.still >= r.stallSec) return end(run, false, 'stall', r);
        if (run.t > r.maxSec) return end(run, false, 'time', r);
        return '';
      }
      case 'done':
        run.cool -= o.dt;
        if (run.cool <= 0) { run.phase = 'idle'; run.t = 0; return 'ready'; }
        return '';
    }
    return '';
  }
  /** Does entry a beat entry b? A finish ({ time }) beats any failed run ({ frac }); faster or higher wins; anything beats nothing. */
  function better(a, b) {
    if (!b) return !!a;
    const af = a.time !== undefined, bf = b.time !== undefined;
    if (af !== bf) return af;
    return af ? a.time < b.time : a.frac > b.frac;
  }
  /** The board: the locals and your best (marked me), finishers fastest first, then the rest highest first. A new list; locals untouched. */
  function board(locals, mine) {
    const rows = locals.map(e => Object.assign({}, e));
    if (mine) rows.push(Object.assign({}, mine, { me: true }));
    return rows.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
  }
  /**
   * Posts a finished run to a board state b = { mine } (saved with the game) for a rig. Keeps it only if
   * it beats your best. Returns { improved, firstFinish (your first ever finish), rank (1 = top),
   * record (improved, and now top of the board) }.
   */
  function post(b, result, rig, locals) {
    const entry = result.ok ? { name: 'You', rig, time: Math.round(result.time * 100) / 100 } : { name: 'You', rig, frac: Math.round(result.frac * 1000) / 1000 };
    const firstFinish = !!result.ok && !(b.mine && b.mine.time !== undefined);
    const improved = better(entry, b.mine);
    if (improved) b.mine = entry;
    const rank = board(locals, b.mine).findIndex(e => e.me) + 1;
    return { improved, firstFinish, rank, record: improved && rank === 1 };
  }
  /** A lap time in words: 63.42 -> '1:03.42', under a minute '58.10'. */
  const clock = t => { const c = Math.round(t * 100), m = Math.floor(c / 6000), s = ((c - m * 6000) / 100).toFixed(2); return m ? m + ':' + s.padStart(5, '0') : s; };
  /** An entry's score in words: '9.46 s' for a finish, '1:03.42' for a lap, '57% up' for a failed climb, '57% along' for a failed sprint or drag, '57% round' for a trial. */
  function score(e, kind = 'climb') {
    if ((kind === 'lap' || kind === 'trial') && e.time !== undefined) return clock(e.time);
    if (e.time !== undefined) return e.time.toFixed(2) + ' s';
    return Math.round(e.frac * 100) + '% ' + (kind === 'climb' ? 'up' : kind === 'trial' ? 'round' : 'along');
  }

  // ---- Laps and races -----------------------------------------------------------------------------------------------------
  /**
   * A session on a circuit len metres round. race: 0 for flying laps against the clock, else the number of laps in a race.
   * u: metres ridden from the start line, counting only track actually covered in order (it is below 0 behind the line);
   * lap: laps done; t: the race clock, or this lap's; cut: true while you are somewhere else, or going the wrong way.
   */
  function lapCreate(len, race = 0) { return { len, race, phase: race ? 'grid' : 'out', u: null, lap: 0, t: 0, lapT: 0, laps: [], best: 0, wait: 0, cut: false, away: 0, place: 0, result: null }; }
  /** Where on the circuit s (0..len) is for a rider who has done u metres: the nearest it could be. */
  const unwrap = (s, u, len) => u + (((s - u) % len) + len * 1.5) % len - len / 2;
  /**
   * Steps a session with o = { on (on the track), s (m round from the line), dt, away (off the bike) } under rules
   * r = { cutM (how far ahead of where you left it you may come back on), gateSec (the wait under the gate), maxSec }.
   * Returns '', 'gate' (it drops), 'start' (a flying lap begins), 'lap' (one done: run.laps has it), 'finish' (a race is
   * run: run.result = { time, laps, best }), 'cut' and 'back' (off the track, and on it again), or 'out' (out of time).
   */
  function lapStep(run, o, r) {
    if (run.phase === 'done') return '';
    if (run.phase === 'grid') { run.phase = 'gate'; run.wait = r.gateSec; }
    if (run.phase === 'gate') { run.wait -= o.dt; if (run.wait > 0) return ''; run.phase = 'race'; run.t = run.lapT = -run.wait; run.u = o.on ? unwrap(o.s, 0, run.len) : 0; return 'gate'; }
    const going = run.phase === 'race' || run.phase === 'lap'; if (going) { run.t += o.dt; run.lapT += o.dt; }
    if (run.phase === 'race' && run.t > r.maxSec) { run.phase = 'done'; run.result = { out: true, laps: run.laps }; return 'out'; }
    if (run.u === null) { if (o.on) run.u = unwrap(o.s, 0, run.len); return ''; }
    let ev = '';
    const n = o.on && !o.away ? unwrap(o.s, run.u, run.len) : null, ok = n !== null && n - run.u < r.cutM && n - run.u > -r.cutM * 1.5;
    if (ok) {
      const u0 = run.u; run.u = n; run.away = 0; if (run.cut) { run.cut = false; ev = 'back'; }
      const line = run.phase === 'out' ? (u0 < 0 ? 0 : run.len) : run.len * (run.lap + 1);              // the next time over the start line that means something
      if (u0 < line && n >= line) {
        const over = o.dt * (n - line) / (n - u0);                                                    // back to the moment it was crossed
        if (run.phase === 'out') { run.phase = 'lap'; run.u = n - line; run.t = run.lapT = over; return 'start'; }
        const t = run.lapT - over; run.laps.push(t); run.lap++; run.lapT = over; if (!run.best || t < run.best) run.best = t;
        if (run.phase === 'race' && run.lap >= run.race) { run.phase = 'done'; run.t -= over; run.result = { time: run.t, laps: run.laps, best: run.best }; return 'finish'; }
        return 'lap';
      }
    } else { run.away += o.dt; if (!run.cut && run.away > 0.6) { run.cut = true; ev = 'cut'; } }
    return ev;
  }
  /** Your place in a race, 1 the leader: u metres done against everyone else's. */
  const placeOf = (u, others) => 1 + others.filter(v => v > u).length;

  // ---- Drag racing ----------------------------------------------------------------------------------------------------------
  /** A drag race's lanes: a course (above) whose lane is one lane's half width, with lanes: where the middle of each one is across it. */
  function dragCreate() { return { phase: 'idle', lane: -1, t: 0, still: 0, lights: 0, foul: false, rt: 0, et: 0, sixty: 0, best: 0, lastU: null, cool: 0, slow: 0, result: null }; }
  function dragEnd(run, c, res, r) { run.phase = 'done'; run.cool = r.coolSec; run.result = res; return res.ok ? 'finish' : 'fail'; }
  /**
   * Steps a drag with o = { x, z (the front axle), kmh, dt, away } under r = { stageM (how close to the line counts), stageKmh,
   * holdSec (still before the lights start), amberSec (between the lamps), rollM (off the line before the clock starts),
   * stallKmh, stallSec, maxSec, coolSec }. Returns '', 'staged', 'unstaged', 'tree' (the lights start), 'amber' (each
   * lamp), 'green', 'go' (you left: run.rt, below 0 if early), 'foul' (you left before the green), 'sixty' (18.3 m), 'finish', 'fail' or
   * 'ready'. run.lights: 0 none, 1-3 ambers, 4 green, 5 red. run.since: seconds since the green, for the other lane.
   * run.result = { ok, time (line to line), rt, total (from the green), kmh (at the finish), sixty, foul } or { ok: false, frac, why, rt }.
   */
  function dragStep(run, c, o, r) {
    const { u, v } = frame(c, o.x, o.z), lastU = run.lastU === null ? u : run.lastU, green = 3 * r.amberSec; run.lastU = u;
    const over = m => (u > lastU ? o.dt * Math.min(1, Math.max(0, (u - m) / (u - lastU))) : 0);   // since the front wheels passed m
    if (run.phase === 'idle' || run.phase === 'staged') {
      const lane = c.lanes.findIndex(w => Math.abs(v - w) <= c.lane), set = !o.away && lane >= 0 && u > -r.stageM && u <= r.rollM;
      if (run.phase === 'idle') { if (set && o.kmh < r.stageKmh) { run.phase = 'staged'; run.lane = lane; run.still = 0; return 'staged'; } return ''; }
      if (!set || lane !== run.lane) { run.phase = 'idle'; run.lane = -1; return 'unstaged'; }
      run.still = o.kmh < r.stageKmh ? run.still + o.dt : 0; if (run.still < r.holdSec) return '';
      run.phase = 'tree'; run.t = 0; run.lights = 1; run.since = -green; return 'tree';
    }
    if (run.phase === 'done') { run.since += o.dt; run.cool -= o.dt; if (run.cool > 0) return ''; Object.assign(run, dragCreate()); return 'ready'; }
    run.t += o.dt; run.since += o.dt; let ev = '';
    if (run.phase === 'tree') {
      if (o.away) return dragEnd(run, c, { ok: false, frac: 0, why: 'left', rt: 0 }, r);
      if (u > r.rollM) {   // gone: early is a red light, but the clock still runs
        const ov = over(r.rollM); run.phase = 'running'; run.rt = run.since - ov; run.et = ov; run.foul = run.rt < 0; run.lights = run.foul ? 5 : 4; run.best = u; run.slow = 0; return run.foul ? 'foul' : 'go';
      }
      const n = run.since >= 0 ? 4 : Math.min(3, 1 + Math.floor(run.t / r.amberSec)); if (n !== run.lights) { run.lights = n; ev = n === 4 ? 'green' : 'amber'; }
      if (run.since > r.maxSec) return dragEnd(run, c, { ok: false, frac: 0, why: 'time', rt: 0 }, r);
      return ev;
    }
    run.et += o.dt; run.best = Math.max(run.best, u); const frac = Math.min(0.999, Math.max(0, run.best) / c.len), out = why => dragEnd(run, c, { ok: false, frac, why, rt: run.rt }, r);
    if (o.away) return out('left');
    if (!run.sixty && u >= 18.3) { run.sixty = run.et - over(18.3); ev = 'sixty'; }
    if (u >= c.len + r.rollM) { const t = run.et - over(c.len + r.rollM); return dragEnd(run, c, { ok: true, time: t, rt: run.rt, total: run.rt + t, kmh: o.kmh, sixty: run.sixty, foul: run.foul }, r); }
    if (Math.abs(v - c.lanes[run.lane]) > c.lane + 0.6) return out('cross');
    run.slow = o.kmh < r.stallKmh ? run.slow + o.dt : 0; if (run.slow > r.stallSec) return out('stall'); if (run.et > r.maxSec) return out('time');
    return ev;
  }
  /** Where someone who runs len metres in et seconds is t seconds after leaving: { u (m from the line), v (m/s) }. Past the finish they roll to a stop. */
  function dragAt(et, len, t) {
    const p = 1.52; if (t <= 0) return { u: 0, v: 0 }; if (t < et) { const k = Math.pow(t / et, p - 1); return { u: len * k * t / et, v: len * p * k / et }; }
    const v0 = len * p / et, a = 3.4, w = Math.min(t - et, v0 / a); return { u: len + v0 * w - 0.5 * a * w * w, v: v0 - a * w };
  }
  /** Who lines up beside you: the slowest local still quicker than your best, the quickest of all once you have beaten everyone. */
  function rival(locals, mine) {
    const l = locals.filter(e => e.time !== undefined).sort((a, b) => b.time - a.time), t = mine && mine.time !== undefined ? mine.time : Infinity;
    return l.find(e => e.time < t) || l[l.length - 1] || null;
  }

  // ---- The obstacle trial -----------------------------------------------------------------------------------------------------
  /** A go at a trial on a circuit len metres round: idle until you stop in the box before the line. */
  function trialCreate(len) { return { len, phase: 'idle', u: null, t: 0, pen: 0, pegs: 0, pulls: 0, cut: false, away: 0, still: 0, cool: 0, result: null }; }
  /**
   * Steps a trial with o = { on (between the edges), s (m round from the line), kmh, dt, away, pegs (touched this step, each
   * counted once by whoever watches them), pull (a winch line went tight this step) } under r = { boxM (how far back from the line
   * the start box reaches), stageKmh, pegSec, pullSec, cutM, maxSec, coolSec }. Returns '', 'staged', 'unstaged', 'go', 'peg', 'pull', 'cut', 'back',
   * 'finish', 'fail' or 'ready'. run.result = { ok, time (with penalties), clean (without), pen, pegs, pulls } or { ok: false, frac, why }.
   */
  function trialStep(run, o, r) {
    if (run.phase === 'done') { run.cool -= o.dt; if (run.cool > 0) return ''; Object.assign(run, trialCreate(run.len)); return 'ready'; }
    const end = res => { run.phase = 'done'; run.cool = r.coolSec; run.result = res; return res.ok ? 'finish' : 'fail'; };
    if (run.phase !== 'running') {
      const u = o.on ? unwrap(o.s, 0, run.len) : null, box = u !== null && !o.away && u > -r.boxM && u < 0;
      if (run.phase === 'idle') { if (box && o.kmh < r.stageKmh) { run.phase = 'staged'; run.u = u; return 'staged'; } return ''; }
      if (u !== null && !o.away && u >= 0 && u < r.cutM) { const u0 = run.u; run.phase = 'running'; run.t = u > u0 ? o.dt * u / (u - u0) : 0; run.u = u; return 'go'; }
      if (!box) { run.phase = 'idle'; run.u = null; return 'unstaged'; }
      run.u = u; return '';
    }
    run.t += o.dt; if (o.away) return end({ ok: false, frac: Math.max(0, run.u) / run.len, why: 'left' }); if (run.t > r.maxSec) return end({ ok: false, frac: Math.max(0, run.u) / run.len, why: 'time' });
    let ev = ''; if (o.pegs) { run.pegs += o.pegs; run.pen += o.pegs * r.pegSec; ev = 'peg'; } if (o.pull) { run.pulls++; run.pen += r.pullSec; ev = 'pull'; }
    const n = o.on ? unwrap(o.s, run.u, run.len) : null;
    if (n !== null && n - run.u < r.cutM && n - run.u > -run.len / 4) {
      const u0 = run.u; run.u = Math.max(n, -1); run.away = 0; if (run.cut) { run.cut = false; ev = ev || 'back'; }
      if (n >= run.len) { const t = run.t - (n > u0 ? o.dt * (n - run.len) / (n - u0) : 0); return end({ ok: true, time: t + run.pen, clean: t, pen: run.pen, pegs: run.pegs, pulls: run.pulls }); }
    } else { run.away += o.dt; if (!run.cut && run.away > 0.5) { run.cut = true; ev = ev || 'cut'; } }
    return ev;
  }

  // ---- The championship -----------------------------------------------------------------------------------------------------------
  /** Points for a place on a board, first to eighth. */
  const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
  /**
   * The championship over any number of boards ([{ locals, mine }]): everyone's points added up, most first (more wins breaks
   * a tie, then the locals had it first). Rows: { name, me, pts, wins, starts }. You are on it from your first result.
   */
  function shield(list) {
    const T = new Map();
    for (const b of list) board(b.locals, b.mine).forEach((e, i) => { const key = e.me ? ' me' : e.name; let q = T.get(key); if (!q) T.set(key, q = { name: e.me ? 'You' : e.name, me: !!e.me, pts: 0, wins: 0, starts: 0 }); q.pts += POINTS[i] || 0; q.wins += i === 0 ? 1 : 0; q.starts++; });
    return [...T.values()].sort((a, b) => b.pts - a.pts || b.wins - a.wins || (a.me ? 1 : 0) - (b.me ? 1 : 0));
  }
  /** Where one result would place against the locals on its own, 1 the best: what a day's prize is paid on. */
  const placeAmong = (e, locals) => 1 + locals.filter(l => better(l, e)).length;
  /** The day's meet: one comp a day, round the list in turn. */
  const today = (day, ids) => (ids.length ? ids[((Math.floor(day) % ids.length) + ids.length) % ids.length] : null);
  return { KINDS, WHY, POINTS, dragCreate, dragStep, dragAt, rival, trialCreate, trialStep, shield, placeAmong, today, course, frame, create, step, better, board, post, score, clock, lapCreate, lapStep, unwrap, placeOf };
})();
