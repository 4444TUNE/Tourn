// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// sport.js: how the ground lies at Pindan Motorsport Ground. A sealed drag strip on the old airstrip, a mud pit that gets
// deeper as it goes, a ring of built obstacles for the four-wheel-drive trial, and an off-road circuit out round the
// butte, all cut into the land as it is. world.js asks shape() for every spot in the box and gets back its height, what it is made of,
// how deep any mud is and what has to be kept clear. The layout is CATALOGUE.sport and two of CATALOGUE.circuits
// (data.js). Pure: no page, no randomness. Tested in tests/sport.test.js.
(function () {
  'use strict';
  const Mx = typeof module !== 'undefined' && module.exports ? require('./mx.js') : window.Mx;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- The trial's obstacles: u is metres past where one starts, v metres left of the middle. Each gives a height ---------------
  const SHAPES = {
    // humps under one side at a time, so the wheels hang in turn
    moguls: { len: f => (f.n + 0.5) * f.gap, h: (f, u, v) => { const a = ss(-0.5, 0.5, v), H = w => (w > 0 && w < f.n * f.gap ? 0.5 - 0.5 * Math.cos(w / f.gap * 2 * Math.PI) : 0); return f.h * (a * H(u) + (1 - a) * H(u - f.gap / 2)); } },
    // up, over and down the other side
    climb: { len: f => f.up + f.top + f.down, h: (f, u) => f.h * ss(0, f.up, u) * (1 - ss(f.up + f.top, f.up + f.top + f.down, u)) },
    // the whole track leans
    slope: { len: f => f.len, h: (f, u, v) => f.tilt * cl(v, -4.6, 4.6) * ss(0, 6, u) * (1 - ss(f.len - 6, f.len, u)) },
    // a hole with soup in it: drop in, cross the bottom, climb out
    hole: { len: f => f.len, h: (f, u) => -f.d * ss(0, 4.5, u) * (1 - ss(f.len - 4.5, f.len, u)) },
    // two washouts running across at an angle: one front wheel drops, then the other
    trench: { len: f => f.len, h: (f, u, v) => { let h = 0; for (const c of [0.3, 0.7]) { const q = (u - f.len * c + (c < 0.5 ? 1 : -1) * v * 0.85) / f.w; h -= f.d * Math.exp(-q * q); } return h; } },
    // stones to pick a way through (solid ones, put there by world.js) on lumpy ground
    rocks: { len: f => f.len, h: (f, u, v) => 0.07 * Math.sin(u * 1.9 + v) * Math.sin(v * 1.7 - u * 0.6) * ss(0, 2, u) * (1 - ss(f.len - 2, f.len, u)) },
    logs: { len: f => f.len, h: () => 0 },
  };

  /**
   * The whole ground from its layout D (CATALOGUE.sport) and circuits { race, trial }, on the land ground(x, z).
   * Returns { D, box, race, trial (circuits, mx.js), obs, gates, stones, logs, strip, bog, shape(x, z, h, out), deepAt }.
   */
  function build(D, circuits, ground) {
    const frame = c => { const ux = Math.sin(c.yaw), uz = Math.cos(c.yaw); return Object.assign({}, c, { ux, uz, vx: uz, vz: -ux }); };
    const U = (c, x, z) => (x - c.x) * c.ux + (z - c.z) * c.uz, V = (c, x, z) => (x - c.x) * c.vx + (z - c.z) * c.vz, spot = (c, u, v) => ({ x: c.x + u * c.ux + v * c.vx, z: c.z + u * c.uz + v * c.vz });
    const S = frame(D.strip), B = frame(D.bog), P = D.pits, prof = S.level;

    /** The strip's level u metres past its start line: straight grades between a few set heights. */
    function level(u) { if (u <= prof[0][0]) return prof[0][1]; for (let i = 1; i < prof.length; i++) if (u < prof[i][0]) { const a = prof[i - 1], b = prof[i]; return mix(a[1], b[1], ss(a[0], b[0], u) * 0.35 + 0.65 * (u - a[0]) / (b[0] - a[0])); } return prof[prof.length - 1][1]; }
    // the pits and the strip, levelled
    function cut(x, z, h) {
      const d = Math.hypot(x - P.x, z - P.z); if (d < P.r + P.ease) h = mix(P.h, h, ss(P.r, P.r + P.ease, d));
      const u = U(S, x, z), v = Math.abs(V(S, x, z)), hw = S.hw + S.verge; if (v < hw + S.batter && u > -S.back - 24 && u < S.len + S.shut + 40) h = mix(h, level(u), (1 - ss(hw, hw + S.batter, v)) * ss(-S.back - 24, -S.back, u) * (1 - ss(S.len + S.shut, S.len + S.shut + 40, u)));
      return h;
    }
    const g1 = (x, z) => cut(x, z, ground(x, z)), race = Mx.build(circuits.race, g1), trial = Mx.build(circuits.trial, g1);

    // the mud pit: level banks round a pit whose firm floor falls away
    const bogTop = (() => { let s = 0, n = 0; for (let u = -6; u <= B.len + 6; u += 6) for (const v of [-8, 0, 8]) { const q = spot(B, u, v); s += g1(q.x, q.z); n++; } return s / n; })(), mudTop = bogTop - B.lip;
    /** How deep the firm floor is below the mud, u metres in. */
    const bogDeep = (u, v) => { const t = cl(u / B.len, 0, 1.06); return Math.max(0, (mix(B.d0, B.d1, Math.pow(t, B.pow)) + 0.05 * Math.sin(u / 2.3) * Math.min(1, u / 8) + 0.04 * Math.sin(u / 5.1 + 1) - 0.05 * ss(2.6, 5.5, Math.abs(v))) * ss(-1.5, 2.5, u) * (1 - ss(B.len + 3, B.len + 9, u))); };

    // the trial's obstacles and what stands on them
    const obs = circuits.trial.obstacles.map(f => Object.assign({ len: SHAPES[f.kind].len(f) }, f)), w = circuits.trial.w;
    const gates = []; for (const f of obs) for (const s of f.gates || [0, f.len]) gates.push({ s: f.s + s, half: f.half || D.gateHalf, ob: f });
    const on = (s, v, y = 0) => { const q = Mx.point(trial, s, v); return { x: q.x, z: q.z, yaw: q.yaw, s, v }; };
    const stones = [], logs = [], R = i => { const q = Math.sin(i * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); };
    for (const f of obs) {
      if (f.kind === 'rocks') for (let i = 0, u = 1.2; u < f.len - 1; i++, u += f.gap) for (const v of [-2.4, -1.25, -0.1, 1.1, 2.3]) { const k = i * 7 + Math.round(v * 3); if (R(k) > 0.16) stones.push(Object.assign(on(f.s + u + (R(k + 50) - 0.5) * 0.9, v + (R(k + 90) - 0.5) * 0.7), { sc: mix(f.sc[0], f.sc[1], R(k + 130)), k: R(k + 170), turn: R(k + 210) * 6.283 })); }
      if (f.kind === 'logs') f.at.forEach((u, i) => logs.push(Object.assign(on(f.s + u, 0), { r: f.r[i], half: 2.9, skew: f.skew[i] })));
    }
    const obsAt = s => obs.find(f => s >= f.s && s <= f.s + f.len) || null;
    const trialH = (s, v) => { const f = obsAt(s); return f ? SHAPES[f.kind].h(f, s - f.s, v) * (1 - ss(w + 0.3, w + 3, Math.abs(v))) : 0; };
    /** How far below the ground round it the trial's hole is filled to; it is only mud where the floor is lower than that. */
    const holeDeep = (s, v) => { const f = obsAt(s); return f && f.kind === 'hole' && Math.abs(v) < w + 0.6 ? Math.max(0, -trialH(s, v) - f.lip) : 0; };

    const box = { x0: D.box[0], z0: D.box[1], x1: D.box[2], z1: D.box[3] }, qr = {}, qt = {};
    /**
     * The ground at (x, z), h high before any of this: out = { on, h, surf ('' the land's own), deep (m of mud over it), top (the mud's level), clear (nothing
     * grows here), mown (hardly anything does), grade 0-1 (scraped bare), wet 0-1 (dark and damp), cover (m inside the finely drawn ground) }.
     */
    function shape(x, z, h, out) {
      out.on = false; out.h = h; out.surf = ''; out.deep = 0; out.top = 0; out.clear = false; out.mown = false; out.grade = 0; out.wet = 0; out.cover = 0;
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return out;
      out.on = true; h = cut(x, z, h); out.mown = x > D.mown[0] && x < D.mown[2] && z > D.mown[1] && z < D.mown[3];
      const pd = Math.hypot(x - P.x, z - P.z); if (pd < P.r || P.gravel.some(q => x > q[0] && x < q[2] && z > q[1] && z < q[3])) { out.surf = 'gravel'; out.clear = true; }
      // the circuit round the butte
      Mx.shape(race, x, z, qr); if (qr.on) { h = mix(h, qr.h, qr.k); const g = 1 - ss(race.w - 0.6, race.w + 2.2, qr.d); if (g > 0.02) { out.grade = g; out.clear = true; if (g > 0.4) out.surf = 'dirt'; } out.cover = Math.max(out.cover, race.w + D.skirt - qr.d); }
      // the trial
      Mx.shape(trial, x, z, qt);
      if (qt.on) {
        const f = trialH(qt.s, qt.v), d = holeDeep(qt.s, qt.v); h = mix(h, qt.h, qt.k) + f; const g = 1 - ss(w - 0.4, w + 1.8, qt.d); if (g > 0.02) { out.grade = Math.max(out.grade, g * 0.9); out.clear = true; if (g > 0.4) out.surf = 'dirt'; }
        if (d > 0.01) { out.deep = d; out.top = h + d; out.surf = 'mud'; out.wet = 1; } else if (f < -0.02) out.wet = Math.max(out.wet, 0.5 * ss(0.02, 0.2, -f)); out.cover = Math.max(out.cover, w + D.skirt - qt.d);
      }
      // the mud pit, and the spoil heaped up along both sides of it
      const bu = U(B, x, z), bv = V(B, x, z), av = Math.abs(bv);
      if (av < B.hw + 12 && bu > -22 && bu < B.len + 26) {
        const k = (1 - ss(B.hw + 5, B.hw + 12, av)) * ss(-22, -8, bu) * (1 - ss(B.len + 14, B.len + 26, bu)); h = mix(h, bogTop, k);
        const d = bogDeep(bu, bv), wall = ss(B.hw + 0.9, B.hw - 0.3, av), bank = 0.85 * ss(B.hw + 0.4, B.hw + 1.7, av) * (1 - ss(B.hw + 2.4, B.hw + 5, av)) * ss(-3, 2, bu) * (1 - ss(B.len + 4, B.len + 10, bu)); h += bank;
        if (d > 0) h -= (d + B.lip * Math.min(1, d * 6)) * wall; const deep = mudTop - h; if (av < B.hw + 0.5 && deep > 0.01 && d > 0) { out.deep = deep; out.top = mudTop; out.surf = 'mud'; }
        if (av < B.hw + 6) { out.clear = true; if (bu > -20 && bu < B.len + 24) { out.wet = Math.max(out.wet, (1 - ss(B.hw, B.hw + 4, av)) * ss(-16, 0, bu) * (1 - ss(B.len + 8, B.len + 22, bu))); out.grade = Math.max(out.grade, k * (1 - ss(B.hw + 3, B.hw + 6, av))); } }
        out.cover = Math.max(out.cover, Math.min(B.hw + D.bogSkirt - av, bu + 8, B.len + 16 - bu));
      }
      // the strip: seal, then a graded verge
      const su = U(S, x, z), sv = Math.abs(V(S, x, z));
      if (su > -S.back && su < S.len + S.shut && sv < S.hw + S.verge + 1.5) { out.clear = true; out.surf = sv < S.hw ? 'bitumen' : 'gravel'; out.cover = Math.max(out.cover, Math.min(S.hw - sv, su + S.back, S.len + S.shut - su)); }
      out.h = h; return out;
    }
    return { D, box, race, trial, obs, gates, stones, logs, strip: S, bog: Object.assign(B, { top: bogTop, mudTop }), pits: P, level, U, V, spot, shape, obsAt, bogDeep, skirt: D.skirt, bogSkirt: D.bogSkirt };
  }

  const api = { build, SHAPES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Sport = api;
})();
