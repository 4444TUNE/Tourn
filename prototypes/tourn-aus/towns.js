// PROTOTYPE - NOT FOR PRODUCTION
// towns.js: towns and cities on the continent, laid out from each place's point in assets/places.js. A town is a
// street grid lined up with the highway through it (or square to north where no highway comes near), its blocks
// zoned by how far they are from the middle: city towers, a ring of offices and flats, a main street of shops with
// verandahs along the highway, then suburbs of brick and iron houses on their own lots, with parks here and there.
// Every layout is GENERATED from the town's point, its kind and the ground: the streets, blocks and buildings are
// not traced from maps and do not match the real towns. Skyline heights for the big cities are approximate.
// Part 1 is pure (no THREE, no DOM, no clock): it lays a town out and says what stands on each block, in the
// continental game frame (x east, z south, metres). Part 2 (browser) draws the buildings near the player, keeps
// the street network for aus.js, and hands out colliders. Loads as window.Towns in the browser and module.exports
// in Node.
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hash2(i, j) {
    let h = (i * 374761393 + j * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function strHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

  // ---- Part 1: laying a town out (pure) ------------------------------------------------------------------------------
  /** Sizes by the kind of place. R: radius of the grid (m); B: block, street centre to street centre (m); cbd, ring:
   *  radius of the towers and of the offices and flats around them (m); main: half the length of the main street of
   *  shops (m); lane: gravel streets; sparse: share of empty lots. Scaled by opt (config knobs). */
  const KINDS = {
    capital: { R: 3600, B: 140, cbd: 1000, ring: 1900, main: 0, lane: false, sparse: 0.05, tower: 120 },
    city: { R: 1900, B: 120, cbd: 380, ring: 760, main: 0, lane: false, sparse: 0.06, tower: 34 },
    town: { R: 800, B: 110, cbd: 0, ring: 0, main: 420, lane: false, sparse: 0.08, tower: 0 },
    locality: { R: 300, B: 100, cbd: 0, ring: 0, main: 110, lane: true, sparse: 0.45, tower: 0 },
  };
  /** The tallest towers of the cities with a real skyline (m, approximate; the rest use their kind's). */
  const SKYLINES = { sydney: 230, melbourne: 220, gold_coast: 200, brisbane: 190, perth: 180, adelaide: 105, darwin: 70, canberra: 55,
    hobart: 50, newcastle: 55, wollongong: 50, geelong: 45, townsville: 55, cairns: 45, parramatta: 120, mandurah: 30 };
  const STREET = { w: 7.4, verge: 3.2 }, LANE = { w: 6, verge: 1 };
  /** Street name words (common Australian plants and birds) and endings, for names that read like a real town's. */
  const NAMES = ['Banksia', 'Wattle', 'Acacia', 'Grevillea', 'Jarrah', 'Karri', 'Marri', 'Tuart', 'Melaleuca', 'Boronia', 'Kurrajong', 'Ironbark',
    'Bottlebrush', 'Hakea', 'Casuarina', 'Waratah', 'Coolibah', 'Mulga', 'Brolga', 'Jabiru', 'Galah', 'Kookaburra', 'Rosella', 'Magpie', 'Currawong',
    'Wren', 'Pardalote', 'Lorikeet', 'Corella', 'Cockatoo', 'Bilby', 'Quokka', 'Numbat', 'Wombat', 'Possum', 'Echidna', 'Gecko', 'Saltbush',
    'Bluebush', 'Spinifex', 'Paperbark', 'Blackbutt', 'Spotted Gum', 'Red Gum', 'Box', 'Myall', 'Gidgee', 'Lignum', 'Quandong', 'Lilly Pilly'];
  const ENDS = ['Street', 'Road', 'Avenue', 'Crescent', 'Drive', 'Way', 'Parade', 'Terrace', 'Place', 'Court'];

  /** The size of a town of this kind, scaled by opt: { rScale: { capital, city, town, locality } (m), blockScale,
   *  skyScale, parkShare }. */
  function sizeOf(place, opt = {}) {
    const K = KINDS[place.kind]; if (!K) return null;
    const r = (opt.radius && opt.radius[place.kind]) || K.R, bs = opt.blockScale || 1, sky = (SKYLINES[place.id] || K.tower) * (opt.skyScale === undefined ? 1 : opt.skyScale);
    const k = r / K.R;
    return { R: r, B: Math.round(K.B * bs), cbd: K.cbd * k, ring: K.ring * k, main: K.main * Math.min(1.6, Math.max(0.6, k)), lane: K.lane, sparse: K.sparse, sky,
      park: opt.parkShare === undefined ? 0.07 : opt.parkShare, street: K.lane ? LANE : STREET };
  }

  /** Lays a town out, a step at a time (a generator: yield between lines so a big city spreads over frames). env:
   *  { ground(X, Z) -> { h, sea, slope, water } (continental frame), roads: roads.js net or null (the highways),
   *  others: [{ x, z, R }] (other towns nearby, by their own points), skip(X, Z) -> true where nothing goes (the
   *  hand-built map), opt (sizeOf's), toGame(lat, lon) }. Returns the plan, or null when the place has no ground. */
  function* planGen(place, env) {
    const S = sizeOf(place, env.opt); if (!S) return null;
    const c = env.toGame(place.lat, place.lon), cx = c.x, cz = c.z, seed = strHash(place.id);
    if (env.skip && env.skip(cx, cz)) return null;
    const others = (env.others || []).filter(o => Math.hypot(o.x - cx, o.z - cz) < (o.R + S.R) * 1.05);
    // a smaller place inside a bigger town is part of it (a suburb with its own name), not a town of its own
    for (const o of others) if (o.R > S.R && Math.hypot(o.x - cx, o.z - cz) < o.R * 0.9) return null;
    // the grid lines up with the nearest highway within 1.5 km, with its origin on the highway; else it squares to north
    let ox = cx, oz = cz, ux = 1, uz = 0, hwy = false;
    const n = env.roads && env.roads.nearest(cx, cz, 1500);
    const hwyRoute = n ? n.route : null, hwyAlong = n ? n.along : 0;   // kept now: nearest() hands back one shared object
    if (n) { ox = n.x; oz = n.z; ux = n.ux; uz = n.uz; hwy = true; }
    const vx = -uz, vz = ux, R = S.R, B = S.B, sw = S.street;
    const P = (a, b) => [ox + a * ux + b * vx, oz + a * uz + b * vz];
    const mine = (X, Z) => { const d = Math.hypot(X - cx, Z - cz) / R; for (const o of others) if (Math.hypot(X - o.x, Z - o.z) / o.R < d) return false; return true; };
    const land = (X, Z) => { const g = env.ground(X, Z); return !g.sea && g.h > 1.0 && g.slope < 0.25 && !(g.water > g.h - 0.2); };
    const hwyClear = (X, Z, need) => !env.roads || !env.roads.nearest(X, Z, need);
    const ok = (X, Z) => !(env.skip && env.skip(X, Z)) && mine(X, Z) && land(X, Z);
    const plan = { id: place.id, name: place.name, kind: place.kind, state: place.state, cx, cz, ox, oz, ux, uz, vx, vz, R, B, cbd: S.cbd, ring: S.ring,
      main: S.main, sky: S.sky, lane: S.lane, sparse: S.sparse, park: S.park, edge: sw.w / 2 + sw.verge, sw, hwy, seed, streets: [], blocks: new Map(), stop: null };
    const K = Math.floor(R / B), STEPL = 20, hwyNeed = 4.2 + sw.w / 2 + 6;
    // streets: lines along the highway (b = k B) and across it (a = m B), each cut into runs over good ground
    const names = new Map(), nameOf = (key) => {
      if (!names.has(key)) { const h = strHash(place.id + key); names.set(key, NAMES[h % NAMES.length] + ' ' + ENDS[(h >>> 8) % ENDS.length]); }
      return names.get(key);
    };
    for (const cross of [false, true]) {
      for (let k = -K; k <= K; k++) {
        if (!cross && k === 0 && hwy) continue;   // the highway is the main street
        const off = k * B, ext = Math.sqrt(Math.max(0, R * R - off * off)) * (0.86 + 0.14 * hash2(seed + k * 7, cross ? 3 : 5));
        if (ext < 60) continue;
        const nS = Math.floor(ext / STEPL), good = [];
        for (let s = -nS; s <= nS; s++) {
          const a = cross ? off : s * STEPL, b = cross ? s * STEPL : off, [X, Z] = P(a, b);
          good.push(ok(X, Z) && (cross || hwyClear(X, Z, hwyNeed)));
        }
        let run = -1, nr = 0;
        for (let i = 0; i <= good.length; i++) {
          if (i < good.length && good[i]) { if (run < 0) run = i; continue; }
          if (run >= 0 && (i - 1 - run) * STEPL >= 60) {
            const s0 = (run - nS) * STEPL, s1 = (i - 1 - nS) * STEPL;
            const p0 = cross ? P(off, s0) : P(s0, off), p1 = cross ? P(off, s1) : P(s1, off);
            plan.streets.push({ id: place.id + ':' + (cross ? 'x' : 'a') + k + ':' + nr++, name: nameOf((cross ? 'x' : 'a') + k), kind: S.lane ? 'lane' : 'street',
              cross, pts: [p0, p1] });
          }
          run = -1;
        }
        yield;   // a line a step: a capital's line is a few hundred ground samples
      }
    }
    // the main street of a town with no highway: the b = 0 street is it (already a street above); name it
    if (!hwy) for (const s of plan.streets) if (!s.cross && s.id.indexOf(':a0:') > 0) s.name = 'Main Street';
    // blocks: kept where their ground suits and no highway cuts through them, zoned by distance from the origin
    for (let m = -K - 1; m <= K; m++) {
      for (let k = -K - 1; k <= K; k++) {
        const ac = (m + 0.5) * B, bc = (k + 0.5) * B, d = Math.hypot(ac, bc);
        if (d > R * 0.96) continue;
        let good = true;
        for (const [fa, fb] of [[0, 0], [-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35], [0, -0.35], [0, 0.35], [-0.35, 0], [0.35, 0]]) {
          const [X, Z] = P(ac + fa * B, bc + fb * B);
          if (!ok(X, Z) || !hwyClear(X, Z, 14)) { good = false; break; }
        }
        if (!good) continue;
        const h = hash2(seed + m * 131, k * 977 + 17);
        let zone;
        if (d < plan.cbd) zone = 'cbd';
        else if (d < plan.ring) zone = h < plan.park * 0.6 ? 'park' : 'mid';
        else if (plan.main > 0 && (k === 0 || k === -1) && Math.abs(ac) < plan.main) zone = 'main';
        else zone = h < plan.park ? 'park' : 'suburb';
        const [X, Z] = P(ac, bc);
        plan.blocks.set(m + ':' + k, { m, k, a0: m * B, b0: k * B, zone, x: X, z: Z, seed: strHash(place.id + ':' + m + ':' + k) });
      }
      yield;
    }
    // the roadhouse or service station: a block beside the main road (the highway, or the b = 0 street), at the
    // edge of the shops or the city centre, its forecourt facing the road and 30 m back from its centre line
    const near = plan.main > 0 ? plan.main : plan.cbd > 0 ? plan.cbd * 1.05 : 0, cands = [];
    for (const [, bl] of plan.blocks) if ((bl.k === 0 || bl.k === -1) && bl.zone !== 'cbd') cands.push(bl);
    cands.sort((p, q) => {
      const dp = Math.abs(p.a0 + B / 2), dq = Math.abs(q.a0 + B / 2), fp = dp - B / 2 >= near ? 0 : 1, fq = dq - B / 2 >= near ? 0 : 1;
      return fp - fq || dp - dq || p.k - q.k;
    });
    for (const bl of cands) {
      const side = bl.k === 0 ? 1 : -1, ac = bl.a0 + B / 2, yaw = Math.atan2(-side * vx, -side * vz), [X, Z] = P(ac, side * 30);
      // the yard's corners and back stay on good ground and off every other road
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      let fine = true;
      for (const [lx, lz] of [[-23, -14], [21, -14], [-23, 23], [21, 23], [0, 5]]) {
        const wx = X + lx * cs + lz * sn, wz = Z - lx * sn + lz * cs;
        if (!ok(wx, wz) || (env.roads && lz < 10 && !hwyClear(wx, wz, 9))) { fine = false; break; }
      }
      if (!fine) continue;
      bl.zone = 'stop'; plan.stop = { x: X, z: Z, yaw, m: bl.m, k: bl.k };
      break;
    }
    // the car yard (a town, city or capital): the next block along the main road the same way, its lot facing the
    // road like the roadhouse's forecourt, 30 m back from its centre line
    plan.sale = env.opt.sale === undefined ? 0.04 : env.opt.sale;
    if (place.kind !== 'locality') for (const bl of cands) {
      if (bl.zone === 'stop' || bl.zone === 'cbd') continue;
      const side = bl.k === 0 ? 1 : -1, ac = bl.a0 + B / 2, yaw = Math.atan2(-side * vx, -side * vz), [X, Z] = P(ac, side * 30);
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      let fine = true;
      for (const [lx, lz] of YARD_CORNERS) {
        const wx = X + lx * cs + lz * sn, wz = Z - lx * sn + lz * cs;
        if (!ok(wx, wz) || (env.roads && lz < 10 && !hwyClear(wx, wz, 9))) { fine = false; break; }
      }
      if (!fine) continue;
      bl.zone = 'yard'; plan.yard = { x: X, z: Z, yaw, m: bl.m, k: bl.k, a: ac, side, name: plan.name + ' Motors' };
      break;
    }
    // how far the highway wanders off the plan's own line, every 10 m along it (null where it leaves town)
    if (hwy) { plan.hwyB = []; for (let i = -Math.ceil(R / 10); i <= Math.ceil(R / 10); i++) { const X = ox + i * 10 * ux, Z = oz + i * 10 * uz, n = env.roads.nearest(X, Z, 34); plan.hwyB.push(n && n.route.cls === 'bitumen' && Math.abs(n.ux * ux + n.uz * uz) > 0.75 ? (n.x - ox) * plan.vx + (n.z - oz) * plan.vz : null); } }
    plan.hwyLamps = hwy && hwyRoute && env.roads.pointAt ? highwayLamps(plan, env.roads, hwyRoute, hwyAlong) : [];
    return plan;
  }
  /** Lays a town out in one go (planGen run to the end). */
  function plan(place, env) { const g = planGen(place, env); let r = g.next(); while (!r.done) r = g.next(); return r.value; }

  /** Plan-local (a along the main road, b across it) from the continental frame. */
  function toLocal(pl, X, Z) { const dx = X - pl.ox, dz = Z - pl.oz; return { a: dx * pl.ux + dz * pl.uz, b: dx * pl.vx + dz * pl.vz }; }
  /** The block a point is in, or null. */
  function blockAt(pl, X, Z) {
    const l = toLocal(pl, X, Z);
    return pl.blocks.get(Math.floor(l.a / pl.B) + ':' + Math.floor(l.b / pl.B)) || null;
  }

  // ---- What stands on a block (pure) ----------------------------------------------------------------------------
  // Palettes, sRGB hex: Colorbond-like roof and fence colours, brick and render walls, shopfront paint, tower glass.
  const ROOFS = ['#3c3d3f', '#4c4f53', '#5b6066', '#d3d1c8', '#cbc1ab', '#8f867a', '#6e443a', '#8f5442', '#93604a', '#3a434c', '#5f6e64', '#b2ab9c'];
  const WALLS = ['#b98f68', '#9f6a50', '#c8a681', '#dcd2be', '#e6e1d6', '#d0c6b2', '#a4947e', '#b98264', '#8b5b49', '#d6cebd', '#bbb09e'];
  const FENCES = ['#5d5f5c', '#b7ab90', '#6f7c67', '#4d5157', '#8c8a83'];
  const SHOPS = ['#e8dcc0', '#c25b3c', '#9db7a4', '#e7d38f', '#d8a46e', '#f1ede3', '#7f9fb5', '#b9473b', '#cdb89b'];
  const GLASS = ['#6d7a84', '#66736f', '#7d868d', '#84796a', '#9aa4aa', '#5b6873', '#adb3b4', '#c4c0b5'];
  const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];

  /** The buildings and yard details of a block, in plan-local coordinates (a, b, metres), deterministic from the
   *  block's seed. Each item: { t, a, b, w (along a), d (along b), h, ... }:
   *   house { roof, wall, face ('n'|'s'|'e'|'w': the side the front door looks out of), pitch, carport/garage side }
   *   shop { wall, h, verandah: depth toward the road, face }, office { wall, h, floors }, tower { wall, h, crown },
   *   park (nothing built), slab { col } (a car park or driveway), fence { col }, carport, garage. */
  /** The strip between the highway's edge and a block that fronts it, from the road out to b = kerb: angled parking
   *  outside the shops, plain asphalt in the city. It lies under the highway's own surface where the road bends. */
  function apron(pl, bl, kerb, bays) {
    const side = bl.k === 0 ? 1 : -1, d = kerb - ROADSIDE, w = pl.B - 2 * pl.edge + 0.3, n = Math.max(2, Math.round(w / 8)), inner = [];   // from side street to side street
    for (let i = 0; i <= n; i++) { const h = hwyAt(pl, bl.a0 + pl.B / 2 - w / 2 + w * i / n); inner.push(h === null ? null : side * Math.min(kerb, side * h + ROADSIDE)); }
    return { t: 'slab', a: bl.a0 + pl.B / 2, b: side * (ROADSIDE + d / 2), w, d, col: '#3a3b3e', lift: 0.045, side, kerb: side * kerb, inner, bays: !!bays, apron: true };
  }
  /** Where the highway's middle runs at a along the plan (its b), or null where it has left. */
  function hwyAt(pl, a) {
    const L = pl.hwyB; if (!L) return null;
    const f = clamp(a / 10 + (L.length - 1) / 2, 0, L.length - 1), i = Math.min(L.length - 2, Math.floor(f)), p = L[i], q = L[i + 1];
    return p === null || q === null ? null : p + (q - p) * (f - i);
  }
  /** Street trees round a block's edge, about every 18 m, wherever nothing stands within 2.6 m of them. */
  function streetTrees(out, r, a0, a1, b0, b1, sides, inset) {
    const solid = out.filter(o => SOLID[o.t]), L = a1 - a0, n = Math.max(1, Math.floor((L - 10) / 18)), W = b1 - b0, nw = Math.max(1, Math.floor((W - 10) / 18)); let i = 0;
    const put = (a, b) => { i++; if (r(i + 700) < 0.2 || solid.some(o => Math.abs(a - o.a) < o.w / 2 + 2.6 && Math.abs(b - o.b) < o.d / 2 + 2.6)) return; out.push({ t: 'tree', a, b, w: 0.4, d: 0.4, h: 3.4 + 2.2 * r(i + 760), pick: r(i + 820) }); };
    for (const s of sides) for (let k = 0; k < (s === 'e' || s === 'w' ? nw : n); k++) { const f = (k + 0.5) / (s === 'e' || s === 'w' ? nw : n); if (s === 's') put(a0 + L * f, b0 + inset); else if (s === 'n') put(a0 + L * f, b1 - inset); else if (s === 'w') put(a0 + inset, b0 + W * f); else put(a1 - inset, b0 + W * f); }
  }
  const ROADSIDE = 3.6;   // m from the highway's middle to where an apron starts, tucked under its edge
  function blockItems(pl, bl) {
    const out = [], B = pl.B, e = pl.edge, r = (i) => hash2(bl.seed + i * 7919, i * 31 + 5);
    const a0 = bl.a0 + e, a1 = bl.a0 + B - e, b0 = bl.b0 + e, b1 = bl.b0 + B - e, L = B - 2 * e;
    const z = bl.zone;
    if (z === 'park' || z === 'stop') return out;
    if (z === 'yard') return yardItems(pl, bl, out);
    if (z === 'cbd' || z === 'mid') {
      // four quarters: towers in the centre falling away to the edge of the CBD; offices and flats around it
      const d = Math.hypot(bl.a0 + B / 2, bl.b0 + B / 2), half = L / 2;
      out.push({ t: 'slab', a: (a0 + a1) / 2, b: (b0 + b1) / 2, w: L + 0.6, d: L + 0.6, col: z === 'cbd' ? '#a7a49d' : '#9d9a92', lift: 0.16 });   // the block paved, tucked 0.3 m under the footpath's edge and high enough that the street's raised verge never pokes through
      for (let q = 0; q < 4; q++) {
        const qa = q & 1 ? a0 + half * 1.5 : a0 + half * 0.5, qb = q & 2 ? b0 + half * 1.5 : b0 + half * 0.5, rr = r(q + 1), rs = r(q + 11);
        if (z === 'cbd') {
          if (rr < 0.12) { out.push({ t: 'slab', a: qa, b: qb, w: half - 2, d: half - 2, col: '#55575a', lift: 0.24 }); continue; }   // a plaza or car park, on the paving
          const f = Math.pow(clamp(1 - d / pl.cbd, 0, 1), 1.4), h = Math.max(14, 12 + pl.sky * f * (0.35 + 0.65 * rs));
          const w = Math.min(half - 3, 24 + 18 * r(q + 21)), dd = Math.min(half - 3, 24 + 18 * r(q + 31));
          out.push({ t: 'tower', a: qa, b: qb, w, d: dd, h, wall: pick(GLASS, r(q + 41)), crown: h > 60 ? 0.12 + 0.1 * r(q + 51) : 0 });
        } else {
          if (rr < 0.2) { out.push({ t: 'slab', a: qa, b: qb, w: half - 2, d: half - 2, col: '#4f5154', lift: 0.24 }); continue; }
          const floors = pl.kind === 'capital' ? 3 + Math.floor(rs * 6) : 2 + Math.floor(rs * 3), h = floors * 3.4 + 0.6;
          const w = half - 4 - 6 * r(q + 21), dd = half - 4 - 6 * r(q + 31);
          out.push({ t: 'office', a: qa, b: qb, w, d: dd, h, floors, wall: pick(rs < 0.5 ? GLASS : WALLS, r(q + 41)) });
        }
      }
      streetTrees(out, r, a0, a1, b0, b1, ['n', 's', 'e', 'w'], 1.1);
      if (pl.hwy && (bl.k === 0 || bl.k === -1)) out.push(apron(pl, bl, e, false));
      return out;
    }
    const lots = (sides, b0r, b1r, a0r, a1r) => lotsOn(pl, bl, out, sides, b0r, b1r, a0r, a1r);
    if (z === 'main') {
      // a row of shops facing the main road, a verandah over the footpath; behind them a car park and a few houses
      const side = bl.k === 0 ? 1 : -1, front = pl.hwy ? 14.5 : e + 1.2, kerb = pl.hwy ? 11.4 : e - 0.2, face = side > 0 ? 'n' : 's';
      const bFront = side > 0 ? bl.b0 + front : bl.b0 + B - front;   // the line the shopfronts stand on
      let a = a0 + 1;
      for (let i = 0; a < a1 - 6 && i < 30; i++) {
        const fw = 8 + 5 * r(i + 100), w = Math.min(fw, a1 - a), dep = 16 + 4 * r(i + 140), two = r(i + 160) < 0.35, h = two ? 7.6 : 4.4;
        if (r(i + 180) < 0.08) { a += w; continue; }   // a laneway
        out.push({ t: 'shop', a: a + w / 2, b: bFront + side * dep / 2, w: w - 0.2, d: dep, h, wall: pick(SHOPS, r(i + 120)), face, verandah: front - kerb, two });
        a += w;
      }
      out.push({ t: 'slab', a: (a0 + a1) / 2, b: bFront + side * 27, w: L / 2 - 4, d: 7.4, col: '#3f4043', bays: true });   // the car park behind
      if (pl.hwy) out.push(apron(pl, bl, kerb, true));
      if (side > 0) lots(['n'], b0 + L * 0.55, b1, a0, a1); else lots(['s'], b0, b1 - L * 0.55, a0, a1);
      return out;
    }
    lots(['n', 's', 'e', 'w'], b0, b1, a0, a1);
    return out;
  }
  /** House lots along the named sides of a block ('s': the side at low b, its houses face -b; 'n' high b; 'w' low a;
   *  'e' high a). Corner lots belong to the n and s sides. */
  function lotsOn(pl, bl, out, sides, b0, b1, a0, a1) {
    const D = Math.min(38, (pl.B - 2 * pl.edge) / 2 - 1), r = (i) => hash2(bl.seed + i * 104729, i * 13 + 3);
    const fence = pick(FENCES, r(999)), dry = pl.lane;
    let n = 0;
    for (const sd of sides) {
      const alongA = sd === 'n' || sd === 's', lo = alongA ? a0 : b0 + D, hi = alongA ? a1 : b1 - D;
      if (hi - lo < 10) continue;
      let s = lo;
      while (s < hi - 9) {
        const i = n++, F = Math.min(15 + 6 * r(i), hi - s);
        if (F < 10) break;
        const mid = s + F / 2; s += F;
        if (r(i + 50) < pl.sparse) continue;   // an empty lot
        const w = Math.max(8.5, F - 4.6 - 1.6 * r(i + 60)), d = Math.min(D - 12, 10 + 5 * r(i + 70)), set = 6 + 3 * r(i + 80), shift = (F - w) / 2 - 0.9;
        const dside = r(i + 90) < 0.5 ? -1 : 1;   // the driveway's side of the lot
        // the lot's frame: along = position along the street, inward = distance in from the front boundary
        const at = (along, inward) => {
          if (sd === 's') return [along, b0 + inward]; if (sd === 'n') return [along, b1 - inward];
          if (sd === 'w') return [a0 + inward, along]; return [a1 - inward, along];
        };
        const swap = !alongA, hc = at(mid - dside * shift, set + d / 2);
        const roof = pick(ROOFS, r(i + 100)), wall = dry && r(i + 115) < 0.5 ? '#c9c4b8' : pick(WALLS, r(i + 110));
        const hs = { t: 'house', a: hc[0], b: hc[1], w: swap ? d : w, d: swap ? w : d, h: 2.7 + 0.3 * r(i + 120), roof, wall, face: sd, pitch: 0.36 + 0.12 * r(i + 125),
          id: bl.m + ':' + bl.k + ':' + i, F, D, set, lane: !!pl.lane, gar: '' };
        out.push(hs);
        // for sale: a share of the houses, a board on the front boundary on the other side from the driveway
        if (r(i + 200) < (pl.sale || 0)) { const sg = at(mid - dside * (F / 2 - 1.2), 0.6); hs.sale = true; hs.sa = sg[0]; hs.sb = sg[1]; }
        const dr = at(mid + dside * (F / 2 - 1.9), set + 1.5); hs.da = dr[0]; hs.db = dr[1];   // the driveway, where a car parks
        // the driveway, and a carport or a garage over it beside the house
        const dw = at(mid + dside * (F / 2 - 1.9), set / 2 + 1.5);
        out.push({ t: 'slab', a: dw[0], b: dw[1], w: swap ? set + 3 : 3, d: swap ? 3 : set + 3, col: '#b9b4aa', thin: true });
        const kind = r(i + 130);
        if (F - w < 4.4) { /* no room beside the house */ } else if (kind < 0.35) { const g = at(mid + dside * (F / 2 - 1.9), set + 3); out.push({ t: 'carport', a: g[0], b: g[1], w: swap ? 6 : 3.2, d: swap ? 3.2 : 6, h: 2.4, col: roof, face: sd }); hs.gar = 'carport'; }
        else if (kind < 0.6) { const g = at(mid + dside * (F / 2 - 1.9), set + 3); out.push({ t: 'garage', a: g[0], b: g[1], w: swap ? 6 : 3.2, d: swap ? 3.2 : 6, h: 2.6, col: wall, roof, face: sd }); hs.gar = 'garage'; }
        // a garden shed in the back corner of the deeper yards, on the side away from the driveway
        if (D - (set + d) > 6.5 && F > 12 && r(i + 150) < 0.4) { const g = at(mid - dside * (F / 2 - 2.1), D - 1.9); out.push({ t: 'shed', a: g[0], b: g[1], w: swap ? 2.4 : 3, d: swap ? 3 : 2.4, h: 2.0, col: pick(FENCES, r(i + 155)), face: sd }); }
        // the back fence and the side fences of the back yard
        if (!dry || r(i + 140) < 0.5) {
          const yb = set + d + 1, depth = D - yb;
          if (depth > 2) {
            const b1p = at(mid, D), sL = at(s - F + 0.05, yb + depth / 2), sR = at(s - 0.05, yb + depth / 2);
            out.push({ t: 'fence', a: b1p[0], b: b1p[1], w: swap ? 0.06 : F, d: swap ? F : 0.06, h: 1.8, col: fence });
            out.push({ t: 'fence', a: sL[0], b: sL[1], w: swap ? depth : 0.06, d: swap ? 0.06 : depth, h: 1.8, col: fence });
            out.push({ t: 'fence', a: sR[0], b: sR[1], w: swap ? depth : 0.06, d: swap ? 0.06 : depth, h: 1.8, col: fence });
          }
        }
      }
    }
    return out;
  }
  /** The car yard lot's corners in its own frame (x along the road, z back from it; m), checked for good ground. */
  const YARD_CORNERS = [[-23, -14], [21, -14], [-23, 23], [21, 23], [0, 5]];
  /** The car yard's lot: paving, the sales office at the back with its verandah facing the road, a fence on three
   *  sides. Its vehicles and signs are the game's (they change as stock sells). */
  function yardItems(pl, bl, out) {
    const y = pl.yard, s = y.side, ac = y.a;
    out.push({ t: 'slab', a: ac, b: s * 34.5, w: 44, d: 37, col: '#8e8c87', lift: 0.12 });
    out.push({ t: 'shop', a: ac + 13, b: s * 48, w: 13, d: 8, h: 4.2, wall: '#e9e4d6', face: s > 0 ? 'n' : 's', verandah: 2.6, two: false, yard: true });
    out.push({ t: 'fence', a: ac, b: s * 53, w: 44, d: 0.06, h: 1.4, col: '#8b9196' });
    for (const ea of [-22, 22]) out.push({ t: 'fence', a: ac + ea, b: s * 34.5, w: 0.06, d: 37, h: 1.4, col: '#8b9196' });
    return out;
  }
  /** True for the items that are solid (a car stops against them). */
  const SOLID = { house: 1, shop: 1, office: 1, tower: 1, garage: 1, shed: 1, tree: 1 };

  // ---- Street lights (pure) -----------------------------------------------------------------------------------
  /** Street lights by kind. h: pole height (m); arm: how far its arm reaches out over the road (m); off: how far from
   *  the road's centre line the pole stands (m: the middle of a street's grass verge, a lane's edge, a highway's
   *  shoulder); r: the radius of its pool of light on the road (m); col: its light (sRGB): warm-white LED in the
   *  suburbs (about 3000 K), neutral-white LED on main streets and in the city (about 4000 K), and orange
   *  high-pressure sodium on a highway through town. */
  const LAMPS = {
    res: { h: 7.5, arm: 1.6, off: 4.6, r: 13, col: '#ffd6a0' },
    main: { h: 10, arm: 2.4, off: 4.6, r: 16, col: '#fff0da' },
    lane: { h: 7, arm: 1.2, off: 3.4, r: 12, col: '#ffd6a0' },
    hwy: { h: 11, arm: 3, off: 7, r: 18, col: '#ffad55' },
  };
  /** Lamps a block along a street: one on each corner and two between (about 37 to 47 m apart); a locality's lanes
   *  have a lamp on each corner only. */
  const LAMP_EVERY = 3;
  /** Zones whose streets take the taller lamps on both sides. */
  const BRIGHT = { cbd: 1, mid: 1, main: 1 };
  const lampRuns = new WeakMap();
  /** A plan's street runs, by line: { a: Map(k -> [[a0, a1]]) for the streets along the main road at b = kB,
   *  x: Map(m -> [[b0, b1]]) for those across it at a = mB } (plan-local metres). */
  function runsOf(pl) {
    let r = lampRuns.get(pl); if (r) return r;
    r = { a: new Map(), x: new Map() };
    for (const s of pl.streets) {
      const mt = /:(a|x)(-?\d+):\d+$/.exec(s.id); if (!mt) continue;
      const l0 = toLocal(pl, s.pts[0][0], s.pts[0][1]), l1 = toLocal(pl, s.pts[1][0], s.pts[1][1]);
      const u0 = mt[1] === 'x' ? l0.b : l0.a, u1 = mt[1] === 'x' ? l1.b : l1.a, map = mt[1] === 'x' ? r.x : r.a, key = +mt[2];
      if (!map.has(key)) map.set(key, []);
      map.get(key).push([Math.min(u0, u1), Math.max(u0, u1)]);
    }
    lampRuns.set(pl, r);
    return r;
  }
  const onRun = (runs, u) => !!runs && runs.some(r => u >= r[0] - 0.5 && u <= r[1] + 0.5);
  /** The street lights on one block cell's two near edges, appended to out: the street along the main road at
   *  b = kB (a from mB to (m + 1)B) and the street across it at a = mB (b from kB to (k + 1)B), so each lamp belongs
   *  to exactly one cell. A lamp stands only on a street that runs there and beside a block; on the cell's corner
   *  it stands on the verge of both streets. A suburban street has its lamps down one side; a main street or the
   *  city's, down both sides in turn. Each: { X, Z (continental), dx, dz (the way its arm reaches: across to the
   *  road's centre line), kind }. Pure and deterministic. */
  function lampsIn(pl, m, k, out = []) {
    const B = pl.B, runs = runsOf(pl), per = pl.lane ? 1 : LAMP_EVERY;
    const zone = (mm, kk) => { const b = pl.blocks.get(mm + ':' + kk); return b ? b.zone : null; };
    const kindOf = (z1, z2) => pl.lane ? 'lane' : BRIGHT[z1] || BRIGHT[z2] ? 'main' : 'res';
    const put = (a, b, da, db, kind) => out.push({ X: pl.ox + a * pl.ux + b * pl.vx, Z: pl.oz + a * pl.uz + b * pl.vz,
      dx: da * pl.ux + db * pl.vx, dz: da * pl.uz + db * pl.vz, kind });
    // the side a lamp stands on: a suburban street's lamps keep to one side (chosen per street); a main street's
    // alternate; and a lamp moves across when no block stands on its side
    const side = (zp, zm, kind, line, i) => {
      let s = kind === 'main' ? ((i % 2) + 2) % 2 ? -1 : 1 : hash2(pl.seed + line, 7) < 0.5 ? 1 : -1;
      if ((s > 0 ? zp : zm) === null) s = -s;
      return (s > 0 ? zp : zm) === null ? 0 : s;
    };
    // along the main road, b = kB: block (m, k) on its + side, (m, k - 1) on its - side
    const ra = runs.a.get(k);
    if (ra) for (let j = 0; j < per; j++) {
      const zp = zone(m, k), zm = zone(m, k - 1), kind = kindOf(zp, zm), L = LAMPS[kind];
      const a = m * B + (j === 0 ? L.off : j * B / per);
      if (!onRun(ra, a)) continue;
      const s = side(zp, zm, kind, k * 31 + 1, m * per + j); if (!s) continue;
      put(a, k * B + s * L.off, 0, -s, kind);
    }
    // across it, a = mB: block (m, k) on its + side, (m - 1, k) on its - side; its corner lamp is the one above
    const rx = runs.x.get(m);
    if (rx) for (let j = 1; j < per; j++) {
      const zp = zone(m, k), zm = zone(m - 1, k), kind = kindOf(zp, zm), L = LAMPS[kind];
      const b = k * B + j * B / per;
      if (!onRun(rx, b)) continue;
      const s = side(zp, zm, kind, m * 37 + 2, k * per + j); if (!s) continue;
      put(m * B + s * L.off, b, -s, 0, kind);
    }
    return out;
  }
  /** The street lights along a highway where it runs through a town: both sides in turn, a lamp every third of a
   *  block, set 6 m along so the ones at a cross street stand on its corner, not in it; only beside the town's
   *  blocks and within its radius. roads: roads.js net; route, along: the highway, and the distance along it of the
   *  plan's origin. */
  function highwayLamps(pl, roads, route, along) {
    const out = [], L = LAMPS.hwy, step = pl.B / LAMP_EVERY, n = Math.ceil(pl.R / step);
    for (let i = -n; i <= n; i++) {
      const u = along + i * step + 6; if (u < 0 || u > route.len) continue;
      const p = roads.pointAt(route, u, 10), nx = -p.uz, nz = p.ux, s = ((i % 2) + 2) % 2 ? -1 : 1;
      const X = p.x + nx * s * L.off, Z = p.z + nz * s * L.off;
      if (Math.hypot(X - pl.cx, Z - pl.cz) > pl.R) continue;
      if (!blockAt(pl, p.x + nx * pl.B * 0.5, p.z + nz * pl.B * 0.5) && !blockAt(pl, p.x - nx * pl.B * 0.5, p.z - nz * pl.B * 0.5)) continue;
      out.push({ X, Z, dx: -nx * s, dz: -nz * s, kind: 'hwy' });
    }
    return out;
  }

  /** What the ground is like at a point inside a plan: { zone, built (0..1: lawns and gardens), paved (0..1), veg
   *  (0: nothing grows, 1: a few trees, 2: the bush as usual) } into a shared object, or null outside its blocks. */
  const GI = { zone: '', built: 0, paved: 0, veg: 2, plan: null };
  function groundInfo(pl, X, Z) {
    const l = toLocal(pl, X, Z), m = Math.floor(l.a / pl.B), k = Math.floor(l.b / pl.B), bl = pl.blocks.get(m + ':' + k);
    if (!bl) return null;
    GI.zone = bl.zone; GI.plan = pl;
    const ea = Math.min(l.a - bl.a0, bl.a0 + pl.B - l.a), eb = Math.min(l.b - bl.b0, bl.b0 + pl.B - l.b), edge = Math.min(ea, eb);
    switch (bl.zone) {
      case 'cbd': case 'mid': GI.built = 1; GI.paved = 0.85; GI.veg = 0; break;
      case 'main': GI.built = 1; GI.paved = 0.6; GI.veg = 0; break;
      case 'stop': GI.built = 0.4; GI.paved = 0.3; GI.veg = 0; break;
      case 'yard': GI.built = 0.6; GI.paved = 0.6; GI.veg = 0; break;
      case 'park': GI.built = 1; GI.paved = 0; GI.veg = 1; break;
      default: GI.built = pl.lane ? 0.45 : 1; GI.paved = 0; GI.veg = edge > pl.edge + 24 ? 1 : 0;   // gums in the back yards
    }
    return GI;
  }

  // ---- Part 2: drawing the towns near the player (browser) ------------------------------------------------------
  let env = null, net = null, A = { x: 0, z: 0 };
  const plans = new Map(), gens = new Map(), active = new Map(), cache = new Map(), itemCache = new Map();
  const state = { planned: 0, active: 0, chunks: 0, near: 0, building: 0, skylines: 0, planMs: 0, netSegs: 0, changed: 0 };
  /** Starts the towns: e: { Roads, Places, ground, roadsNet, toGame, skip, anchor: { x, z }, opt }. Returns the
   *  street network (a roads.js net of its own) for aus.js. */
  function init(e) {
    env = e; A = e.anchor || A; net = e.Roads.create(256, 40);
    reset();
    return net;
  }
  /** Updates the sizes and knobs (config) without dropping anything already laid out. */
  function setOpt(opt) { if (env) env.opt = opt; }
  /** The plan of a place, laid out now if need be (null for a place that is not a town or has no ground). */
  function planOf(p) {
    if (plans.has(p.id)) return plans.get(p.id);
    const g = gens.get(p.id); let r;
    if (g) { r = g.next(); while (!r.done) r = g.next(); gens.delete(p.id); plans.set(p.id, r.value); return r.value; }
    const t0 = now(), pl = plan(p, planEnv(p)); state.planMs = now() - t0; plans.set(p.id, pl); state.planned++;
    if (plans.size > 24) for (const [k] of plans) { if (!active.has(k)) { plans.delete(k); break; } }
    return pl;
  }
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  function planEnv(p) {
    const others = [];
    for (const e of env.Places.within(p.lat, p.lon, 12)) {
      if (e.p.id === p.id || !KINDS[e.p.kind]) continue;
      const s = sizeOf(e.p, env.opt), c = env.toGame(e.p.lat, e.p.lon);
      others.push({ x: c.x, z: c.z, R: s.R });
    }
    return { ground: env.ground, roads: env.roadsNet, others, skip: env.skip, opt: env.opt, toGame: env.toGame };
  }
  /** True when a place's point lies inside a bigger town (a suburb with its own name), which serves it. */
  function inBigger(p) {
    const s = sizeOf(p, env.opt); if (!s) return false;
    const c = env.toGame(p.lat, p.lon);
    for (const e of env.Places.within(p.lat, p.lon, 8)) {
      if (e.p.id === p.id || !KINDS[e.p.kind]) continue;
      const o = sizeOf(e.p, env.opt), oc = env.toGame(e.p.lat, e.p.lon);
      if (o.R > s.R && Math.hypot(oc.x - c.x, oc.z - c.z) < o.R * 0.9) return true;
    }
    return false;
  }
  /** How far out a town is laid out and shown: its radius, the knob's km, and more for a tall skyline. */
  function reach(p) { const s = sizeOf(p, env.opt); return s ? s.R + (env.opt.km || 5) * 1000 + s.sky * 90 : 0; }
  /** Chooses the towns to keep laid out around (X, Z) (continental frame). sync: lay them out now (after a jump). */
  function want(X, Z, lat, lon, sync = false) {
    if (!env || env.opt.on === 0) { if (active.size) dropAll(); return; }
    const keep = new Set();
    for (const e of env.Places.within(lat, lon, 45)) {
      const p = e.p; if (!KINDS[p.kind]) continue;
      if (e.km * 1000 > reach(p) * (active.has(p.id) ? 1.15 : 1)) continue;
      keep.add(p.id);
      if (active.has(p.id) || (gens.has(p.id) && !sync)) continue;
      if (sync || plans.has(p.id)) { activate(p, planOf(p)); continue; }
      gens.set(p.id, planGen(p, planEnv(p)));
    }
    for (const id of [...gens.keys()]) if (!keep.has(id)) gens.delete(id);
    let dropped = false;
    for (const id of [...active.keys()]) if (!keep.has(id)) { deactivate(id); dropped = true; }
    if (dropped) rebuildNet();
  }
  const listeners = [];
  /** Calls fn(plan) whenever a town's streets join the network (aus.js reshapes the ground under them). */
  function onChange(fn) { listeners.push(fn); }
  function activate(p, pl) {
    if (!pl) { active.set(p.id, null); return; }
    active.set(p.id, { pl, chunks: new Map(), queue: [], skyline: null, skyGen: null, skyJob: false });
    rebuildNet();
    for (const fn of listeners) fn(pl);
  }
  function deactivate(id) {
    const t = active.get(id); active.delete(id);
    if (!t) return;
    for (const [, c] of t.chunks) dropChunk(c);
    if (t.near) for (const [, c] of t.near) dropChunk(c);
    if (t.skyline) { t.skyline.parent && t.skyline.parent.remove(t.skyline); t.skyline.geometry.dispose(); }
    for (const k of [...itemCache.keys()]) if (k.startsWith(id + ':')) itemCache.delete(k);
    for (const k of [...lampCache.keys()]) if (k.startsWith(id + ':')) lampCache.delete(k);
  }
  function dropAll() { for (const id of [...active.keys()]) deactivate(id); rebuildNet(); }
  function rebuildNet() {
    const rs = [];
    for (const [, t] of active) if (t) rs.push(...t.pl.streets);
    state.netSegs = net.init(rs, (x, z) => ({ x, z })); state.changed++;
    state.active = [...active.values()].filter(Boolean).length;
  }
  /** Drops every town (a new game). */
  function reset() { for (const id of [...active.keys()]) deactivate(id); active.clear(); gens.clear(); itemCache.clear(); lampCache.clear(); if (net) rebuildNet(); }

  /** The plan whose blocks a point is in (continental frame), or null. */
  function planAt(X, Z) {
    for (const [, t] of active) if (t && Math.abs(X - t.pl.cx) < t.pl.R * 1.6 && Math.abs(Z - t.pl.cz) < t.pl.R * 1.6 && blockAt(t.pl, X, Z)) return t.pl;
    return null;
  }
  /** groundInfo for whichever active town a point is in (continental frame), or null. For aus.js. */
  function infoAt(X, Z) {
    for (const [, t] of active) {
      if (!t) continue; const pl = t.pl;
      if (Math.abs(X - pl.ox) > pl.R * 1.3 || Math.abs(Z - pl.oz) > pl.R * 1.3) continue;
      const g = groundInfo(pl, X, Z); if (g) return g;
    }
    return null;
  }
  /** How much bush may grow at a point (continental frame): 0 none, 1 a few trees, 2 as usual. For aus.js. */
  function vegAt(X, Z) {
    const g = infoAt(X, Z); if (!g) return 2; if (g.veg !== 1 || g.zone === 'park') return g.veg;
    // a gum in a back yard: not through the shed, nor hard up against the house
    const pl = g.plan, l = toLocal(pl, X, Z), bl = pl.blocks.get(Math.floor(l.a / pl.B) + ':' + Math.floor(l.b / pl.B));
    if (!bl.solids) bl.solids = blockItems(pl, bl).filter(o => SOLID[o.t]).map(o => [o.a, o.b, o.w / 2 + 1.8, o.d / 2 + 1.8]);
    for (const s of bl.solids) if (Math.abs(l.a - s[0]) < s[2] && Math.abs(l.b - s[1]) < s[3]) return 0;
    return g.veg;
  }
  /** The items of a block, cached (they need the ground under them, so this is the browser's cache). */
  function itemsOf(pl, bl) {
    const key = pl.id + ':' + bl.m + ':' + bl.k;
    let it = itemCache.get(key);
    if (!it) {
      it = blockItems(pl, bl);
      for (const o of it) {
        const [X, Z] = [pl.ox + o.a * pl.ux + o.b * pl.vx, pl.oz + o.a * pl.uz + o.b * pl.vz]; o.X = X; o.Z = Z;
        if (SOLID[o.t] || o.t === 'carport' || o.t === 'slab' || o.t === 'fence') {
          // the ground under its corners: its floor stands level on the highest, its walls reach down to the lowest
          let lo = Infinity, hi = -Infinity;
          for (const [sa, sb] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
            const h = env.ground(X + (sa * o.w / 2) * pl.ux + (sb * o.d / 2) * pl.vx, Z + (sa * o.w / 2) * pl.uz + (sb * o.d / 2) * pl.vz).h;
            lo = Math.min(lo, h); hi = Math.max(hi, h);
          }
          o.lo = lo; o.hi = hi;
        }
      }
      itemCache.set(key, it);
      if (itemCache.size > 900) itemCache.delete(itemCache.keys().next().value);
    }
    return it;
  }
  /** The solid buildings within 40 m of (x, z) (hero frame) as box colliders, appended to out: { x, z, r, kind:
   *  'building', box: [hw, hh, hd], yaw, y0 } (r: the radius of a circle the box fits in, for older checks); and the
   *  street light poles (polesNear). */
  function collidersNear(x, z, out) {
    if (!active.size) return out;
    const X = x + A.x, Z = z + A.z;
    for (const [, t] of active) {
      if (!t) continue; const pl = t.pl;
      if (Math.abs(X - pl.cx) > pl.R * 1.6 || Math.abs(Z - pl.cz) > pl.R * 1.6) continue;
      const l = toLocal(pl, X, Z), m0 = Math.floor((l.a - 60) / pl.B), m1 = Math.floor((l.a + 60) / pl.B), k0 = Math.floor((l.b - 60) / pl.B), k1 = Math.floor((l.b + 60) / pl.B);
      for (let m = m0; m <= m1; m++) for (let k = k0; k <= k1; k++) {
        const bl = pl.blocks.get(m + ':' + k); if (!bl) continue;
        for (const o of itemsOf(pl, bl)) {
          if (!SOLID[o.t]) continue;
          if (!o.hit) {   // not o.col: that is a garage's or shed's paint
            const hh = (o.hi - o.lo + o.h + 1) / 2;
            o.hit = { x: o.X - A.x, z: o.Z - A.z, r: Math.min(o.w, o.d) / 2, kind: 'building', box: [o.w / 2, hh, o.d / 2], yaw: Math.atan2(-pl.uz, pl.ux), y0: o.lo - 0.5, town: pl.id };
          }
          const c = o.hit, ext = Math.max(o.w, o.d) / 2 + 40;
          if (Math.abs(c.x - x) < ext && Math.abs(c.z - z) < ext) out.push(c);
        }
      }
    }
    return polesNear(x, z, out);
  }
  const lampCache = new Map();
  /** The street lights within R metres of (x, z) (hero frame), appended to out: each block cell's (cached) and the
   *  highways' through town, each as towns.js's lamp with x, z (hero frame) added. The objects are kept, so a
   *  drawing or a collider can hang off them. */
  function lampsNear(x, z, R, out) {
    if (!active.size) return out;
    const X = x + A.x, Z = z + A.z, R2 = R * R;
    for (const [, t] of active) {
      if (!t) continue; const pl = t.pl;
      if (Math.hypot(X - pl.cx, Z - pl.cz) > pl.R + R + pl.B) continue;
      const l = toLocal(pl, X, Z), lim = Math.ceil(pl.R / pl.B) + 1;
      const m0 = Math.max(-lim, Math.floor((l.a - R) / pl.B)), m1 = Math.min(lim, Math.floor((l.a + R) / pl.B));
      const k0 = Math.max(-lim, Math.floor((l.b - R) / pl.B)), k1 = Math.min(lim, Math.floor((l.b + R) / pl.B));
      for (let m = m0; m <= m1; m++) for (let k = k0; k <= k1; k++) {
        const key = pl.id + ':' + m + ':' + k;
        let c = lampCache.get(key);
        if (!c) {
          c = lampsIn(pl, m, k, []);
          for (const o of c) { o.x = o.X - A.x; o.z = o.Z - A.z; }
          lampCache.set(key, c);
          if (lampCache.size > 20000) lampCache.delete(lampCache.keys().next().value);
        }
        for (const o of c) if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < R2) out.push(o);
      }
      for (const o of pl.hwyLamps || []) {
        if (o.x === undefined) { o.x = o.X - A.x; o.z = o.Z - A.z; }
        if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < R2) out.push(o);
      }
    }
    return out;
  }
  /** A house's listing for the game: where it is (hero frame), its board and driveway, its lot, and its town. */
  function listingOf(pl, o) {
    const W = (a, b) => [pl.ox + a * pl.ux + b * pl.vx - A.x, pl.oz + a * pl.uz + b * pl.vz - A.z];
    const [x, z] = W(o.a, o.b), dw = W(o.da, o.db), sg = o.sale ? W(o.sa, o.sb) : dw;
    // the yaw a car on the driveway faces: out toward the street (the front boundary's side)
    const f = o.face, nb = f === 's' ? -1 : f === 'n' ? 1 : 0, na = f === 'w' ? -1 : f === 'e' ? 1 : 0;
    const ox = na * pl.ux + nb * pl.vx, oz = na * pl.uz + nb * pl.vz;
    return { id: pl.id + ':' + o.id, town: pl.name, place: pl.id, kind: pl.kind, state: pl.state, x, z, signX: sg[0], signZ: sg[1], driveX: dw[0], driveZ: dw[1],
      yaw: Math.atan2(ox, oz), w: o.w, d: o.d, F: o.F, D: o.D, gar: o.gar, sale: !!o.sale, address: addressOf(pl, o) };
  }
  /** A house's street address: its number along the street it fronts (odd one side, even the other) and the street. */
  function addressOf(pl, o) {
    const [m, k] = o.id.split(':').map(Number), alongA = o.face === 'n' || o.face === 's', high = o.face === 'n' || o.face === 'e';
    const line = (alongA ? 'a' + (high ? k + 1 : k) : 'x' + (high ? m + 1 : m)), pre = pl.id + ':' + line + ':';
    const st = pl.streets.find(s => s.id.startsWith(pre));
    return (Math.floor(((alongA ? o.a : o.b) + pl.R) / 10) * 2 + (high ? 1 : 2)) + ' ' + (st ? st.name : 'Main Road');
  }
  /** The houses for sale within R metres of (x, z) (hero frame), appended to out as listingOf's. */
  function listingsNear(x, z, R, out = []) {   // only houses with a road past the gate: a few on a town's ragged edge have none
    if (!active.size) return out;
    const X = x + A.x, Z = z + A.z;
    for (const [, t] of active) {
      if (!t) continue; const pl = t.pl;
      if (Math.hypot(X - pl.cx, Z - pl.cz) > pl.R + R + pl.B) continue;
      const l = toLocal(pl, X, Z);
      for (let m = Math.floor((l.a - R) / pl.B); m <= Math.floor((l.a + R) / pl.B); m++) for (let k = Math.floor((l.b - R) / pl.B); k <= Math.floor((l.b + R) / pl.B); k++) {
        const bl = pl.blocks.get(m + ':' + k); if (!bl || (bl.zone !== 'suburb' && bl.zone !== 'main')) continue;
        for (const o of itemsOf(pl, bl)) if (o.t === 'house' && o.sale && Math.hypot(o.X - X, o.Z - Z) < R) { const h = listingOf(pl, o); if (roadBy(h.signX, h.signZ, FRONT)) out.push(h); }
      }
    }
    return out;
  }
  const FRONT = 12;   // m: a house fronts a road when one passes this close to its boundary
  /** The nearest of several road nets' roads within R of (X, Z), as the nets give it (a fresh copy), or null. Pure. */
  function nearestRoad(nets, X, Z, R) {
    let best = null; for (const n of nets) { const q = n && n.nearest(X, Z, best ? best.d : R); if (q) { const d = Math.hypot(q.x - X, q.z - Z); if (d < (best ? best.d : R)) best = { x: q.x, z: q.z, ux: q.ux, uz: q.uz, d }; } }
    return best;
  }
  /** The street or highway passing within R of (x, z) (hero frame): { x, z, yaw, d } on its centre line, or null. */
  function roadBy(x, z, R) {
    const n = env ? nearestRoad([net, env.roadsNet], x + A.x, z + A.z, R) : null;
    return n && { x: n.x - A.x, z: n.z - A.z, yaw: Math.atan2(n.ux, n.uz), d: n.d };
  }
  /** A house by its listing id ('place:m:k:i') if its town is laid out, sale or not, else null. */
  function houseById(id) {
    const p = id.split(':'), t = active.get(p[0]); if (!t || p.length !== 4) return null;
    const bl = t.pl.blocks.get(p[1] + ':' + p[2]); if (!bl) return null;
    const o = itemsOf(t.pl, bl).find(q => q.t === 'house' && q.id === p[1] + ':' + p[2] + ':' + p[3]);
    return o ? listingOf(t.pl, o) : null;
  }
  /** The car yards of the towns laid out within R metres of (x, z) (hero frame): { id, name, town, kind, x, z, yaw, office }
   *  with the lot's centre 30 m back from the road, yaw facing out of the lot toward it, and office +1 or -1 for
   *  the side of the lot (its own x) the sales office is on. */
  function yardsNear(x, z, R, out = []) {
    const X = x + A.x, Z = z + A.z;
    for (const [, t] of active) {
      if (!t || !t.pl.yard) continue; const y = t.pl.yard;
      if (Math.hypot(y.x - X, y.z - Z) < R) out.push({ id: t.pl.id, name: y.name, town: t.pl.name, kind: t.pl.kind, state: t.pl.state, x: y.x - A.x, z: y.z - A.z, yaw: y.yaw, office: Math.sign(t.pl.ux * Math.cos(y.yaw) - t.pl.uz * Math.sin(y.yaw)) || 1 });
    }
    return out;
  }
  const _poles = [];
  /** The street light poles within 40 m of (x, z) (hero frame) as thin solid posts, appended to out: { x, z, r,
   *  kind: 'pole' } (one object a pole, kept, so the physics keeps its body); none with the option lamps 0. */
  function polesNear(x, z, out) {
    if (env && env.opt.lamps === 0) return out;   // the street lights switched off: not there at all
    _poles.length = 0; lampsNear(x, z, 40, _poles);
    for (const o of _poles) out.push(o.col || (o.col = { x: o.x, z: o.z, r: 0.16, kind: 'pole' }));
    return out;
  }
  /** True when a point (hero frame) is inside a solid building's walls (for walking). */
  function solidAt(x, z, pad = 0.3) {
    const X = x + A.x, Z = z + A.z, pl = planAt(X, Z); if (!pl) return false;
    const bl = blockAt(pl, X, Z); if (!bl) return false;
    const l = toLocal(pl, X, Z);
    for (const o of itemsOf(pl, bl)) if (SOLID[o.t] && Math.abs(l.a - o.a) < o.w / 2 + pad && Math.abs(l.b - o.b) < o.d / 2 + pad) return true;
    return false;
  }
  /** The street and town at a point (continental frame): { street, town } or null (for the where-am-I line). */
  function streetAt(X, Z, maxD = 12) {
    const n = net && net.nearest(X, Z, maxD); if (!n) return null;
    const id = n.route.id, pid = id.slice(0, id.indexOf(':')), t = active.get(pid);
    return { street: n.route.name, town: t ? t.pl.name : '' };
  }

  // ---- meshes --------------------------------------------------------------------------------------------------
  let mats = null, group = null, night = 0;
  const CHUNK = 4;   // blocks a side per chunk of houses
  function makeMats(world) {
    const T = THREE, size = (env.opt && env.opt.texPx) || 512, tex = Facades.makeTexture(size), bump = size >= 512;
    const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05, emissive: 0x000000 });
    const slab = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    mats = [solid, slab].map(m => Facades.patch(m, tex, bump, world.hazeFog));
  }
  /** Lights the windows: n is how dark it is, 0 by day to 1 at night. */
  function setNight(n) { night = n; if (typeof Facades !== 'undefined') Facades.setNight(n); }
  const groundH = (X, Z) => env.ground(X, Z).h;

  /** Adds one item to a buffer (facades.js draws it). detail: its windows, gutters, verandah, fences and driveway too. */
  function addItem(buf, pl, o, detail) {
    switch (o.t) {
      case 'house': Facades.house(buf, pl, o, detail, groundH); break;
      case 'shop': Facades.shop(buf, pl, o, detail, groundH); break;
      case 'garage': Facades.garage(buf, pl, o, detail); break;
      case 'shed': if (detail) Facades.shed(buf, pl, o, true); break;
      case 'tree': if (detail) Facades.tree(buf, pl, o, groundH); break;
      case 'carport': if (detail) Facades.carport(buf, pl, o, groundH); break;
      case 'fence': if (detail) Facades.fence(buf, pl, o); break;
      case 'slab': if (!o.thin || detail) Facades.slab(buf, pl, o, groundH); break;
    }
  }
  const newBuf = (x, z) => { const ox = Math.round(x / 64) * 64, oz = Math.round(z / 64) * 64, b = Facades.Buf(ox, oz); return { b, done: (name) => { const m = b.mesh(name, mats); if (m) m.position.set(ox - A.x, 0, oz - A.z); return m; } }; };
  const BIG = { tower: 1, office: 1 };
  /** Builds a chunk of a town (CHUNK x CHUNK blocks) a block at a time: its houses, shops and yards (not the towers
   *  and offices, which the skyline holds). detail: fences, windows, carports and driveways too. */
  function* buildChunk(t, c, detail) {
    const pl = t.pl, nb = newBuf(c.x, c.z), buf = nb.b;
    for (let m = c.m0; m < c.m0 + CHUNK; m++) for (let k = c.k0; k < c.k0 + CHUNK; k++) {
      const bl = pl.blocks.get(m + ':' + k); if (!bl) continue;
      for (const o of itemsOf(pl, bl)) { if (!BIG[o.t]) addItem(buf, pl, o, detail); else if (detail) Facades.office(buf, pl, o, true); }   // a tower's shell is the skyline's
      yield;
    }
    c.mesh = nb.done('town ' + pl.id + ' ' + c.key + (detail ? ' detail' : ''));
  }
  /** One block's close-up things (letterboxes, bins, garden beds, side windows; benches and tubs outside shops). */
  function* buildNear(t, c) {
    const pl = t.pl, nb = newBuf(c.x, c.z); let n = 0;
    for (const o of itemsOf(pl, c.bl)) { if (o.t === 'house') Facades.houseNear(nb.b, pl, o, groundH); else if (o.t === 'shop') Facades.shopNear(nb.b, pl, o, groundH); else if (o.t === 'tree') Facades.treeNear(nb.b, pl, o, groundH); else continue; if (++n % 3 === 0) yield; }
    c.mesh = nb.done('town ' + pl.id + ' ' + c.key + ' near');
  }
  /** The towers and offices of a town in one mesh, seen from far off. */
  function* buildSkyline(t) {
    const pl = t.pl, nb = newBuf(pl.ox, pl.oz), buf = nb.b;
    let n = 0, nb6 = 0;
    for (const [, bl] of pl.blocks) {
      if (bl.zone !== 'cbd' && bl.zone !== 'mid') continue;
      for (const o of itemsOf(pl, bl)) if (BIG[o.t]) { Facades.office(buf, pl, o, false); n++; }
      if (++nb6 % 6 === 0) yield;
    }
    t.skyline = nb.done('skyline ' + pl.id); t.skyN = n;
  }
  /** Builds and drops a town's close-up blocks round (X, Z), nearest first; how many are still to build. */
  function stepNear(t, X, Z, nearM, more) {
    const pl = t.pl, near = t.near || (t.near = new Map()), l = toLocal(pl, X, Z), away = (bl) => Math.hypot(Math.max(0, bl.a0 - l.a, l.a - bl.a0 - pl.B), Math.max(0, bl.b0 - l.b, l.b - bl.b0 - pl.B));
    for (const [k, c] of near) if (away(c.bl) > nearM + 30) { dropChunk(c); near.delete(k); }
    if (!(nearM > 0) || Math.hypot(X - pl.ox, Z - pl.oz) > pl.R + nearM + pl.B) return 0;
    const todo = [];
    for (let m = Math.floor((l.a - nearM) / pl.B); m <= Math.floor((l.a + nearM) / pl.B); m++) for (let k = Math.floor((l.b - nearM) / pl.B); k <= Math.floor((l.b + nearM) / pl.B); k++) {
      const key = m + ':' + k, c = near.get(key), bl = pl.blocks.get(key); if (!bl || (c && c.done)) continue; const d = away(bl); if (d > nearM) continue;
      todo.push([d, c || { key, bl, x: pl.ox + (bl.a0 + pl.B / 2) * pl.ux + (bl.b0 + pl.B / 2) * pl.vx, z: pl.oz + (bl.a0 + pl.B / 2) * pl.uz + (bl.b0 + pl.B / 2) * pl.vz, gen: null, mesh: null, done: false }]);
    }
    todo.sort((p, q) => p[0] - q[0]);
    while (todo.length && more()) {
      const c = todo[0][1]; if (!c.gen) { c.gen = buildNear(t, c); near.set(c.key, c); }
      if (c.gen.next().done) { todo.shift(); c.gen = null; c.done = true; if (c.mesh) group.add(c.mesh); }
    }
    return todo.length;
  }
  function dropChunk(c) { if (c.mesh) { c.mesh.parent && c.mesh.parent.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; } }
  /** Keeps the towns' buildings drawn around the player (hero frame px, pz), within budgetMs: lays out the towns
   *  being planned, the skylines of those laid out, and the chunks of houses within drawM (with their fences and
   *  windows within detailM), nearest first; and the blocks within nearM with their close-up things. */
  function update(world, px, pz, budgetMs, drawM, detailM, nearM = (env && env.opt && env.opt.nearM) || 0) {
    if (!env) return;
    if (!mats) { makeMats(world); group = new THREE.Group(); group.name = 'towns'; world.root.add(group); }
    const t0 = now(), X = px + A.x, Z = pz + A.z;
    // towns being laid out, a few lines a frame
    for (const [id, g] of gens) {
      if (now() - t0 > budgetMs * 0.5) break;
      let r = g.next();
      while (!r.done && now() - t0 < budgetMs * 0.5) r = g.next();
      if (r.done) { gens.delete(id); plans.set(id, r.value); state.planned++; const p = env.Places.get(id); if (p) activate(p, r.value); }
    }
    let building = 0;
    for (const [, t] of active) {
      if (!t) continue; const pl = t.pl;
      if (!t.skyline && !t.skyJob) { t.skyGen = buildSkyline(t); t.skyJob = true; }
      if (t.skyGen) {
        let r = t.skyGen.next(); while (!r.done && now() - t0 < budgetMs) r = t.skyGen.next();
        if (r.done) { t.skyGen = null; if (t.skyline) group.add(t.skyline); state.skylines++; } else building++;
      }
      // chunks within reach of the player
      const l = toLocal(pl, X, Z), span = CHUNK * pl.B, want = new Set();
      if (Math.hypot(X - pl.ox, Z - pl.oz) < pl.R + drawM + span) {
        const m0 = Math.floor((l.a - drawM) / span), m1 = Math.floor((l.a + drawM) / span), k0 = Math.floor((l.b - drawM) / span), k1 = Math.floor((l.b + drawM) / span);
        for (let i = m0; i <= m1; i++) for (let j = k0; j <= k1; j++) {
          const ca = (i + 0.5) * span, cb = (j + 0.5) * span, d = Math.max(0, Math.hypot(ca - l.a, cb - l.b) - span * 0.7);
          if (d > drawM || Math.hypot(ca, cb) > pl.R + span) continue;
          const det = d < detailM, key = i + ':' + j + (det ? 'd' : '');
          want.add(key);
          if (!t.chunks.has(key) && !t.queue.some(q => q.key === key)) {
            const [cx, cz] = [pl.ox + ca * pl.ux + cb * pl.vx, pl.oz + ca * pl.uz + cb * pl.vz];
            t.queue.push({ key, m0: i * CHUNK, k0: j * CHUNK, x: cx, z: cz, det, d, gen: null, mesh: null });
          }
        }
      }
      t.queue = t.queue.filter(q => want.has(q.key));
      for (const q of t.queue) q.d = Math.hypot(q.x - X, q.z - Z);
      t.queue.sort((p, q) => p.d - q.d);
      while (t.queue.length && now() - t0 < budgetMs) {
        const q = t.queue[0]; if (!q.gen) q.gen = buildChunk(t, q, q.det);
        if (q.gen.next().done) {
          t.queue.shift(); q.gen = null; t.chunks.set(q.key, q); if (q.mesh) group.add(q.mesh);
          // its other-detail twin goes once this one is drawn
          const twin = q.det ? q.key.slice(0, -1) : q.key + 'd', o = t.chunks.get(twin); if (o) { dropChunk(o); t.chunks.delete(twin); }
        }
      }
      // drop chunks no longer wanted, unless their replacement is still to come
      for (const [k, c] of t.chunks) if (!want.has(k)) {
        const twin = c.det ? k.slice(0, -1) : k + 'd';
        if (!want.has(twin) || t.chunks.has(twin)) { dropChunk(c); t.chunks.delete(k); }
      }
      building += t.queue.length + stepNear(t, X, Z, nearM, () => now() - t0 < budgetMs);
    }
    state.chunks = state.near = 0; for (const [, t] of active) if (t) { state.chunks += t.chunks.size; state.near += t.near ? t.near.size : 0; }
    state.building = building + gens.size;
  }

  const api = {
    KINDS, SKYLINES, sizeOf, planGen, plan, toLocal, blockAt, blockItems, groundInfo, SOLID, hash2, LAMPS, LAMP_EVERY, lampsIn, highwayLamps, YARD_CORNERS,
    init, setOpt, planOf, inBigger, want, onChange, reset, planAt, infoAt, vegAt, collidersNear, lampsNear, polesNear, listingOf, listingsNear, nearestRoad, roadBy, houseById, yardsNear, solidAt, streetAt, update, setNight, state,
    get streets() { return net; }, get active() { return active; }, get plans() { return plans; },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Towns = api;
})();
