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
// left the track. Pure: no page,
// no world, no clock of its own. Tested in tests/comps.test.js.
'use strict';
window.Comps = (() => {
  /** The kinds of comp a run can be scored as: a climb fails by how high it got, a sprint by how far; a lap is only ever a time. */
  const KINDS = ['climb', 'sprint', 'lap'];
  /** Why a run ended early, in words for the HUD. */
  const WHY = { stall: 'Stalled', back: 'Slid back down', lane: 'Out of the pegs', time: 'Out of time', left: 'Out of the car' };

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
  /** An entry's score in words: '9.46 s' for a finish, '1:03.42' for a lap, '57% up' for a failed climb, '57% along' for a failed sprint. */
  function score(e, kind = 'climb') {
    if (kind === 'lap' && e.time !== undefined) return clock(e.time);
    if (e.time !== undefined) return e.time.toFixed(2) + ' s';
    return Math.round(e.frac * 100) + '% ' + (kind === 'sprint' ? 'along' : 'up');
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
  return { KINDS, WHY, course, frame, create, step, better, board, post, score, clock, lapCreate, lapStep, unwrap, placeOf };
})();
