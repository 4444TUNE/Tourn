// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-14
//
// world.js: the WA coast. Part 1 is pure geography (height, surface, water, roads, places) that
// physics and the map read. Part 2 streams it into three.js in 256 m cells with distance LOD,
// vegetation instancing, colliders and a floating origin; no loading screens.
'use strict';

const World = (function () {
  const HALF = 2048, CELL = 256, NCELL = 16;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---- Deterministic noise (geography, not gameplay randomness) -----------------------------
  function hash2(i, j) {
    let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, z) {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  function fbm(x, z, oct) {
    let s = 0, a = 1, f = 1, n = 0;
    for (let k = 0; k < oct; k++) { s += a * vnoise(x * f + k * 17.3, z * f - k * 9.1); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  }

  // ---- Big shapes ---------------------------------------------------------------------------
  function coastX(z) { return -1210 + 55 * vnoise(z / 420, 7.7) + 20 * vnoise(z / 120, 2.3); }
  function creekX(z) { return -120 + 32 * Math.sin(z / 140) + 12 * Math.sin(z / 47 + 1); }
  const inlandRise = x => 4 + 16 * smooth(-1300, 1300, x);   // the plain tilts up from the coast
  const FP = inlandRise(-120) - 1.2;           // creek floodplain height
  const CREEK_WATER = FP - 0.9, CREEK_BED = FP - 1.6;
  const FORD_Z = 0, FORD_X = creekX(0);

  const PLACES = {
    roadhouse: { x: 952, z: 330, r: 46, name: 'Pindan Roadhouse' },
    camp: { x: -1035, z: -262, r: 22, name: 'Hidden beach camp' },
    sign: { x: 343, z: 131 },
    start: { x: 906, z: 318, yaw: Math.PI },
    bay: { x: 974, z: 352, r: 5.5 },          // workshop bay: stop here to open the workshop
    bowser: { x: 934, z: 318, r: 6 },         // fuel and free air
    bwSign: { x: 400, z: 405 },               // the Breakaway 4WD track's trailhead sign
    bwTop: { x: 263, z: 621, r: 16, name: 'Breakaway summit' },   // the cairn and logbook on top
  };
  const LOOKOUT = { x: coastX(560) + 75, z: 560 };
  // ---- The boat ramp: a concrete slab down the beach into a dredged pocket, a jetty beside it, a level yard behind ---
  // x: the water's edge there; ramp: from (above the edge) to (below it), its half width and how steep; yard: the level pad.
  const MARINA = (() => { const z = 1020, x = coastX(z); return { x, z, ramp: { up: 38, down: 24, hw: 5.5, grade: 0.082, top: 2.7 }, yard: { x: x + 72, z, r: 50, h: 2.75 }, jetty: { z: z - 11, x0: x + 30, x1: x - 46, hw: 1.3, top: 1.5 } }; })();
  PLACES.marina = { x: MARINA.yard.x, z: MARINA.yard.z, r: 40, name: 'Pindan boat ramp' };
  PLACES.ramp = { x: MARINA.x + 18, z: MARINA.z, r: 12, name: 'the ramp' };
  // ---- Pindan Caravan Park: a flat hollow in the dunes behind the boat ramp, and two free camps in the bush ---------
  // x, z: the middle; hw, hd: half its size; h: its level; blend: m the banks take to meet the dunes. In park metres (u east,
  // v south): loop: the raked road's rectangle and half width; drive: the way in off the ramp road; sites: a van's axle and
  // which way its nose points; bays: where Merle parks yours; show: the vans for sale; taken: someone is already on it.
  const VANPARK = {
    x: -1000, z: 948, hw: 70, hd: 40, h: 6.25, blend: 24, loop: { u: 46, v0: -16, v1: 17, w: 3 }, drive: { u: 46, w: 3.4, v1: 64 },
    sites: [-57, -41, -25, -9, 9, 25, 41].map((u, i) => ({ n: i + 1, u, v: -28.5, yaw: 0, hw: 7.4, hd: 8.5, taken: [0, 3].includes(i) })),
    bays: [-50, -36, -22, -8, 6].map(u => ({ u, v: 28, yaw: Math.PI })), show: [32, 21.5, 11, 0.5].map(v => ({ u: 59.5, v, yaw: -Math.PI / 2 - 0.42 })),
    office: { u: 30, v: 30.5, w: 10, d: 6 }, kitchen: { u: 23, v: 0.5 }, amenities: { u: -4, v: 1 }, pillow: { u: -29, v: 0.5 }, fire: { u: 36.5, v: 0.5 },
  };
  const VANCAMPS = [
    { id: 'paperbark', x: -160, z: 986, r: 21, name: 'Paperbark Crossing', note: 'Free camp under the river gums, by the creek.', drive: [[-166, 922], [-163, 966]] },
    { id: 'ironstone', x: 938, z: -440, r: 23, name: 'Ironstone Rest', note: 'Free 24-hour rest area off the highway.', drive: [[890, -440], [918, -440]] },
  ];
  PLACES.vanpark = { x: VANPARK.x + 10, z: VANPARK.z + 4, r: 58, name: 'Pindan Caravan Park' };
  for (const c of VANCAMPS) PLACES[c.id] = { x: c.x, z: c.z, r: c.r, name: c.name };
  /** What the ground is at (x, z) in the caravan park or a bush camp: { lawn 0..1, road (raked gravel), bare 0..1 (scraped dirt) }. */
  function campGround(x, z, out) {
    out.on = false; out.lawn = 0; out.road = false; out.bare = 0; const V = VANPARK, u = x - V.x, v = z - V.z, L = V.loop, D = V.drive;
    if (Math.abs(u) < V.hw + 4 && v > -V.hd - 4 && v < D.v1) {
      const du = Math.abs(u) - V.hw, dv = Math.abs(v) - V.hd, d = Math.max(du, dv), au = Math.abs(u), in1 = au < L.u + L.w && v > L.v0 - L.w && v < L.v1 + L.w, in0 = au < L.u - L.w && v > L.v0 + L.w && v < L.v1 - L.w, way = Math.abs(u - D.u) < D.w + 9 * smooth(D.v1 - 15, D.v1, v) ** 2 && v > L.v1;   // splayed where it meets the road, so a van's wheels stay on the gravel
      if (d < 3) { out.on = true; out.lawn = 1 - smooth(-2, 3, d); }
      if (in1 && !in0 || way || (u > 21 && u < D.u && v > 19 && v < 27) || (u > 50 && Math.abs(v - 16) < 23)) { out.on = true; out.road = true; }
    }
    for (const c of VANCAMPS) {
      const dx = x - c.x, dz = z - c.z, r = c.r + 70; if (dx * dx + dz * dz > r * r) continue;
      let d = Math.hypot(dx, dz) - c.r * (0.94 + 0.12 * Math.sin(Math.atan2(dx, dz) * 3 + c.x)); const [a, b] = c.drive, ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) - 2.6);
      const k = 1 - smooth(-1.5, 1.2, d); if (k > 0) { out.on = true; out.bare = Math.max(out.bare, k); }
    }
    return out;
  }
  // ---- Turtle Cay: a sand island on its own reef flat, out in the bay. Only a boat gets you there. ---
  const CAY = { x: -1800, z: 700, r: 230 };
  function cayH(x, z) {
    const dx = x - CAY.x, dz = z - CAY.z, d = Math.hypot(dx, dz); if (d >= CAY.r * 1.25) return -Infinity;
    const r = d / (1 + 0.17 * vnoise(dx / 60 + 2.2, dz / 60 - 5.1) + 0.07 * vnoise(dx / 17, dz / 17));
    return 2.5 * (1 - smooth(4, 52, r)) + 0.35 * vnoise(x / 13, z / 13) * (1 - smooth(20, 45, r)) - 1.55 * smooth(38, 78, r) - 34 * smooth(112, 232, r);
  }
  const DISCOVERIES = [
    { id: 'hut', x: 430, z: -640, r: 30, name: "Old shearers' hut", note: 'Stone walls from a sheep station long gone.' },
    { id: 'lookout', x: LOOKOUT.x, z: LOOKOUT.z, r: 34, name: 'Pindan cliff lookout', note: 'Red cliffs over a turquoise bay.' },
    { id: 'boiler', x: coastX(-980) + 14, z: -980, r: 26, name: 'Wreck boiler', note: 'A rusted steam boiler from an old wreck.' },
    { id: 'cay', x: CAY.x, z: CAY.z, r: 44, name: 'Turtle Cay', note: 'White sand on its own reef, a boat ride from anywhere.', sea: true },
  ];
  // Soft sand pockets on the track: the first one teaches airing down.
  const POCKETS = [
    { x: 300, z: 108, r: 36, rise: 3.4 },
    { x: 100, z: 78, r: 24, rise: 1.2 },
    { x: -28, z: 24, r: 26, rise: 1.6 },
  ];

  // ---- Beer Hill: the big sandhill off the beach track, and its timed climb --------------------
  // x, z: the middle of the start line; yaw: the bearing up the hill (0 = +z); runUp: m of flat sand
  // from the start box to the line; len: m from the line to the lip. The face steepens from grade g0
  // to gMax at gAt of the way up, rolls over the lip onto the top (top m long) and goes down the back
  // at grade back. Off the line the face curls forward round the run-up (wing: m per m squared) and
  // drops away (by wingDrop); it is gone by fade m either side. whoopH and whoopLen: the chop that
  // earlier runs have dug across the run-up and the lower face. finish: m past the lip.
  const BEER_HILL = { x: -712, z: -100, yaw: -0.2, runUp: 42, len: 74, g0: 0.1, gMax: 0.52, gAt: 0.78, top: 24, back: 0.34,
    wing: 0.0035, wingDrop: 0.45, width: 70, fade: 140, whoopH: 0.14, whoopLen: 8, finish: 6, lane: 14 };
  {
    const B = BEER_HILL;
    B.ux = Math.sin(B.yaw); B.uz = Math.cos(B.yaw);   // up the hill
    B.vx = B.uz; B.vz = -B.ux;                        // across it
    B.u0 = -B.runUp - 50; B.du = 0.5;
    const n = Math.ceil((B.len + B.top + 160 - B.u0) / B.du) + 1, a = B.gAt * B.len;
    B.hU = new Float32Array(n);
    let h = 0, top = 0;
    B.uEnd = B.u0 + (n - 1) * B.du;
    for (let i = 1; i < n; i++) {
      const u = B.u0 + (i - 0.5) * B.du;
      let g = 0;
      if (u >= 0 && u < a) g = B.g0 + (B.gMax - B.g0) * smooth(0, a, u);
      else if (u >= a && u < B.len) g = B.gMax * (1 - smooth(a, B.len, u));
      else if (u >= B.len && u < B.len + B.top) g = -0.02;
      else if (u >= B.len + B.top) g = -B.back * smooth(B.len + B.top, B.len + B.top + 14, u);
      h = Math.max(0, h + g * B.du); B.hU[i] = h; top = Math.max(top, h);
      if (u > B.len + B.top && h === 0 && B.uEnd > u) B.uEnd = u;
    }
    B.height = top;
  }
  const BH = { k: 0, h: 0, chop: 0, lane: 0, sand: 0 };
  /** Beer Hill's shape at (x, z): BH.k how much of it is there (0 outside), BH.h its height above the run-up,
   *  BH.chop how churned its sand is (1 up the middle of the face, where every run digs); BH.sand how
   *  much it looks like a sand hill (the rise itself and the run-up lane), for the ground layers. */
  function beerHill(x, z) {
    const B = BEER_HILL, dx = x - B.x, dz = z - B.z;
    const u = dx * B.ux + dz * B.uz, v = dx * B.vx + dz * B.vz, av = Math.abs(v);
    BH.k = 0; BH.h = 0; BH.chop = 0; BH.lane = 0; BH.sand = 0;
    if (av >= B.fade || u <= B.u0 - 20 || u >= B.uEnd + 40) return BH;
    const uu = u + B.wing * v * v;
    const f = clamp((uu - B.u0) / B.du, 0, B.hU.length - 1.001), i = Math.floor(f);
    let rel = lerp(B.hU[i], B.hU[i + 1], f - i) * (1 - B.wingDrop * smooth(20, 110, av));
    // the chop: whoops across the line, deepest on the run-up and the bottom of the face
    const wk = smooth(-B.runUp + 4, -B.runUp + 12, u) * (1 - smooth(0.25 * B.len, 0.45 * B.len, u)) * (1 - smooth(9, 18, av));
    if (wk > 0) rel += B.whoopH * wk * Math.sin((u + 2.2 * vnoise(v / 7, 3.3)) * 2 * Math.PI / B.whoopLen);
    BH.k = (1 - smooth(B.width, B.fade, av)) * smooth(B.u0 - 20, B.u0 + 10, uu) * (1 - smooth(B.uEnd - 10, B.uEnd + 40, u));
    BH.h = rel;
    BH.lane = u > -B.runUp - 12 && u < B.len + B.finish + 12 && av < B.lane + 5 ? 1 : 0;   // kept clear of bushes
    BH.chop = BH.k * smooth(-8, 10, u) * (1 - smooth(B.len + 4, B.len + 14, u)) * (1 - 0.6 * smooth(10, 28, av));
    const ragged = 1.6 * vnoise(x / 11, z / 11) + 0.7 * vnoise(x / 4.3 + 9, z / 4.3);   // sand drifts onto the dirt in tongues
    BH.sand = BH.k * Math.max(smooth(0.5, 3.2, rel + ragged * smooth(0.2, 2.2, rel)), (1 - smooth(B.lane - 6, B.lane + 6, av - 3 * ragged)) * smooth(-B.runUp - 16, -B.runUp - 2, u + 6 * ragged));
    return BH;
  }
  let bhBase = null;   // the run-up's level: the ground there before the hill, averaged
  /** A point on Beer Hill's course: u m up it from the start line, v m across. */
  const bhAt = (u, v = 0) => ({ x: BEER_HILL.x + u * BEER_HILL.ux + v * BEER_HILL.vx, z: BEER_HILL.z + u * BEER_HILL.uz + v * BEER_HILL.vz });
  PLACES.bhStart = Object.assign(bhAt(-BEER_HILL.runUp), { r: 10, name: 'Beer Hill start box' });
  PLACES.bhTop = Object.assign(bhAt(BEER_HILL.len + BEER_HILL.finish), { r: 14, name: 'Beer Hill lip' });
  PLACES.bhPits = Object.assign(bhAt(-22, 36), { r: 13, name: 'Beer Hill' });
  PLACES.bhSign = bhAt(-59, 11);
  // Courses for comps.js: the start line, the bearing up, line to finish, the lane either side, line back to the start box
  const COURSES = { beerHill: { x: BEER_HILL.x, z: BEER_HILL.z, yaw: BEER_HILL.yaw, len: BEER_HILL.len + BEER_HILL.finish, lane: BEER_HILL.lane, box: BEER_HILL.runUp } };

  // The highway's line, for the corridor it runs along (the road itself is built from the same points below).
  const HWY_PTS = [[905, -2100], [902, -1300], [884, -500], [896, 120], [906, 360], [930, 950], [918, 1600], [902, 2100]];
  function highwayX(z) {
    const P = HWY_PTS;
    if (z <= P[0][1]) return P[0][0];
    for (let i = 1; i < P.length; i++) if (z <= P[i][1]) return lerp(P[i - 1][0], P[i][0], (z - P[i - 1][1]) / (P[i][1] - P[i - 1][1]));
    return P[P.length - 1][0];
  }
  // ---- Pindan Motocross Park: over the highway from the roadhouse. The track's shape comes from mx.js; the shed and the
  // board stand on a level pad between it and the road. ---
  const MXD = (typeof window !== 'undefined' ? window : globalThis).CATALOGUE.circuits.pindanMx;
  PLACES.mxPits = { x: 882, z: 412, r: 17, name: 'Pindan Motocross Park' };
  PLACES.mxGate = { x: MXD.x + MXD.pts[0][0], z: MXD.z + MXD.pts[0][1] + MXD.box, r: 7, name: 'the start gate' };
  // ---- Pindan Motorsport Ground: the old airstrip north of the gravel turn-off (sport.js cuts it into the land) ---
  const CATA = (typeof window !== 'undefined' ? window : globalThis).CATALOGUE, SPD = CATA.sport;
  PLACES.msPits = { x: SPD.pits.x, z: SPD.pits.z, r: 26, name: 'Pindan Motorsport Ground' };
  PLACES.msLine = { x: SPD.strip.x, z: SPD.strip.z + 4, r: 9, name: 'the drag strip' };
  PLACES.msBog = { x: SPD.bog.x, z: SPD.bog.z + SPD.bog.box, r: 8, name: 'the mud pit' };
  PLACES.msTrial = { x: CATA.circuits.pindanTrial.pts[0][0], z: CATA.circuits.pindanTrial.pts[0][1] + 4, r: 7, name: 'the trial start' };
  PLACES.msDash = { x: CATA.circuits.butteDash.pts[0][0], z: CATA.circuits.butteDash.pts[0][1] + 9, r: 9, name: 'the Butte Dash grid' };
  COURSES.quarter = { x: SPD.strip.x, z: SPD.strip.z, yaw: SPD.strip.yaw, len: SPD.strip.len, lane: SPD.strip.lane, lanes: SPD.strip.lanes, box: 6 };
  COURSES.mudBog = { x: SPD.bog.x, z: SPD.bog.z, yaw: SPD.bog.yaw, len: SPD.bog.len, lane: SPD.bog.hw + 0.6, box: SPD.bog.box };
  // Pads: ground levelled for a building or a camp (height taken before the pad is cut).
  const PADS = [
    { key: 'roadhouse', x: PLACES.roadhouse.x, z: PLACES.roadhouse.z, r: PLACES.roadhouse.r, drop: 0 },
    { key: 'camp', x: PLACES.camp.x, z: PLACES.camp.z, r: PLACES.camp.r, drop: 0.8 },
    { key: 'hut', x: 430, z: -640, r: 17, drop: 0 },
    { key: 'bhPits', x: PLACES.bhPits.x, z: PLACES.bhPits.z, r: PLACES.bhPits.r, drop: 0 },
    { key: 'mxPits', x: PLACES.mxPits.x, z: PLACES.mxPits.z, r: 27, drop: 0 },
    { key: 'marina', x: MARINA.yard.x, z: MARINA.yard.z, r: MARINA.yard.r, h: MARINA.yard.h },
    ...VANCAMPS.map(c => ({ key: c.id, x: c.x, z: c.z, r: c.r * 1.75, drop: 0 })),
  ];

  // ---- Relief: rolling country, rocky ridges, washouts, breakaways and the ranges -------------
  // Breakaways (mesas): a flat top, a sheer cap rock, then a talus apron down to the plain.
  // r is the cap's radius in metres, h its height above the country around it.
  const MESAS = [
    { id: 'breakaway', x: 300, z: 560, r: 130, h: 26, asp: 0.7, rot: 0.5 },
    { x: 1470, z: 640, r: 230, h: 30, asp: 0.6, rot: -0.3 },
    { x: 1560, z: -720, r: 170, h: 34, asp: 0.8, rot: 0.9 },
    { x: 640, z: -820, r: 105, h: 22, asp: 0.55, rot: 1.2 },
    { x: 230, z: 1060, r: 125, h: 24, asp: 0.75, rot: -0.8 },
    { x: 240, z: -1190, r: 170, h: 30, asp: 0.6, rot: 0.2 },
    { x: 560, z: 1540, r: 150, h: 30, asp: 0.7, rot: 1.6 },
    { x: 520, z: -1660, r: 150, h: 28, asp: 0.65, rot: -1.1 },
    { x: 430, z: 690, r: 34, h: 22, asp: 1, rot: 0 },        // buttes: pieces the breakaway has lost
    { x: 150, z: 470, r: 26, h: 17, asp: 1, rot: 0 },
    { x: 790, z: -720, r: 30, h: 19, asp: 1, rot: 0 },
    { x: 380, z: -1040, r: 40, h: 25, asp: 1, rot: 0 },
    { x: 690, z: 1420, r: 28, h: 21, asp: 1, rot: 0 },
  ];
  MESAS.forEach(m => { m.c = Math.cos(m.rot); m.s = Math.sin(m.rot); });
  const RH = { rock: 0, micro: 0 };   // rawH's side outputs: how rocky the last point was (cap rock, talus, ridge crest), and its small humps
  function ridged(x, z, oct) {
    let s = 0, a = 1, f = 1, n = 0;
    for (let k = 0; k < oct; k++) { const v = 1 - Math.abs(vnoise(x * f + k * 31.7, z * f - k * 12.9)); s += a * v * v; n += a; a *= 0.5; f *= 2.1; }
    return s / n;
  }
  /** A breakaway's cross-section: e is distance from the middle in cap radii (1 = the cliff's foot).
   *  Returns the height as a share of the cap's, and puts how rocky it is in RH.rock. */
  function capProfile(e) {
    if (e < 0.88) { RH.rock = Math.max(RH.rock, 0.2); return 1; }                       // the top: stony, nearly flat
    if (e < 0.94) { RH.rock = 1; return 1 - 0.38 * smooth(0.88, 0.94, e); }             // cap rock: a sheer face
    const u = Math.min(1, (e - 0.94) / 0.46);                                             // talus apron
    RH.rock = Math.max(RH.rock, 0.85 * (1 - u));
    return 0.62 * (1 - u) * (1 - u);
  }
  /** Height the breakaways add at (x, z): mesas and buttes with ragged outlines, and the long scarp
   *  east of the highway where the plain steps up to the tableland under the ranges. */
  function mesaH(x, z) {
    let best = 0;
    for (let i = 0; i < MESAS.length; i++) {
      const m = MESAS[i], dx = x - m.x, dz = z - m.z, R = m.r * 1.75;
      if (dx * dx + dz * dz > R * R) continue;
      const u = (dx * m.c + dz * m.s) / m.r, v = (-dx * m.s + dz * m.c) / (m.r * m.asp);
      const e = Math.sqrt(u * u + v * v) + 0.3 * fbm(x / 70 + i * 13.1, z / 70 - i * 7.7, 3) + 0.22 * vnoise(x / 190 - i * 5.3, z / 190 + i * 3.9);
      if (e >= 1.4) continue;
      const rk = RH.rock, ph = capProfile(e) * m.h;
      if (ph > best) best = ph; else RH.rock = rk;
    }
    // the eastern scarp: a cliff line running north-south, notched by gullies
    const xe = 1240 + 70 * fbm(z / 330 + 4.4, 1.3, 3) + 22 * vnoise(z / 61, 8.8);
    const dxe = xe - x;                                                                   // > 0: below the scarp, to the west
    if (dxe < 60) {
      const gn = Math.abs(vnoise(z / 95 + 2.2, 5.1 + x / 400));                                    // gullies cut back into it
      const notch = 1 - 0.7 * (1 - smooth(0.03, 0.1, gn)) * (1 - smooth(-20, 110, -dxe));
      const e = dxe <= 0 ? 0 : 0.88 + dxe / 60 * 0.52;
      const rk = RH.rock, sh = capProfile(e) * 20 * notch;
      if (sh > best) best = sh; else RH.rock = rk;
    }
    return best;
  }
  /** Rolling country, ridges, washouts and the ranges, eased off along the creek valley, the
   *  highway's corridor and the roadhouse flat. Before the coast blends it out. */
  function reliefH(x, z) {
    const dc = Math.abs(x - creekX(z)), dh = Math.abs(x - highwayX(z));
    const rx = x - PLACES.roadhouse.x, rz = z - PLACES.roadhouse.z, dr = Math.sqrt(rx * rx + rz * rz);
    const valley = smooth(40, 430, dc), corridor = 0.28 + 0.72 * smooth(45, 340, dh), flat = 0.12 + 0.88 * smooth(110, 400, dr);
    const m = valley * corridor * flat;
    let h = 26 * fbm(x / 820 + 3.1, z / 820 - 1.7, 4) * m;                               // rolling country
    const where = smooth(-0.3, 0.2, vnoise(x / 1100 - 4, z / 1100 + 9));               // where the ridges run
    if (where > 0) {
      const r = ridged(x / 400 + 7, z / 400 - 3, 3), r3 = r * r * r;
      h += 26 * r3 * where * m;
      if (r3 * where > 0.5) RH.rock = Math.max(RH.rock, smooth(0.5, 0.75, r3 * where));
    }
    const cut = smooth(-0.1, 0.3, vnoise(x / 900 + 21, z / 900 - 8)) * valley * flat;  // washouts, in some country
    if (cut > 0) {
      const g = Math.abs(vnoise(x / 300 + 0.7 * vnoise(z / 170, x / 170 + 3), z / 300 - 5.3));
      if (g < 0.075) { const q = 1 - g / 0.075; h -= 3.4 * q * q * cut; }
    }
    const east = smooth(1300, 2500, x), ns = smooth(1450, 2500, Math.abs(z)), rng = Math.max(east, ns);
    if (rng > 0) { const r = ridged(x / 560 - 11, z / 560 + 4, 4); h += rng * (24 + 90 * r * r) * (0.2 + 0.8 * smooth(60, 600, dh)); }
    return h;
  }
  function baseH(x, z) {
    const t = smooth(-1300, 700, x);
    let h = inlandRise(x);
    h += 4.5 * fbm(x / 420, z / 420, 3) * (0.4 + 0.6 * t);
    h += 1.2 * fbm(x / 90, z / 90, 2);
    RH.micro = 0.7 * fbm(x / 11 + 5.5, z / 11 - 2.2, 2);           // small humps and hollows: the sampler takes them off the roads
    h += RH.micro;
    return h + reliefH(x, z) + mesaH(x, z);
  }
  function duneH(x, z) {
    const u = (x * 0.8 + z * 0.6) / 46 + 0.9 * vnoise(x / 180, z / 180);
    const ph = u - Math.floor(u);
    const p = ph < 0.72 ? smooth(0, 1, ph / 0.72) : 1 - smooth(0, 1, (ph - 0.72) / 0.28);
    return p * 7.0 * (0.6 + 0.4 * vnoise(x / 260 + 5, z / 260));
  }

  // Height before roads. places: false while computing a place's own pad height.
  function rawH(x, z, places = true) {
    const xc = coastX(z), s = x - xc;
    RH.rock = 0;
    let h = baseH(x, z);
    if (s < 950) {
      const w = 1 - smooth(520, 950, s);
      let coastal;
      if (s >= 40) {
        const md = smooth(45, 120, s) * (1 - smooth(560, 760, s));
        const fore = 6.0 * Math.exp(-((s - 100) * (s - 100)) / (2 * 22 * 22));
        coastal = 2.6 + (s - 40) * 0.006 + fore + md * duneH(x, z);
      } else if (s >= 0) {
        coastal = (s / 40) * 2.6;
      } else {
        const d = -s;
        coastal = -Sea.bedDepth(x, z, Math.min(16, d * 0.035 + d * d * 0.00004), 14);   // past the shelf: drop-offs and reef (sea.js)
      }
      h = lerp(h, coastal, w);
      RH.rock *= 1 - w; RH.micro *= 1 - w;
      if (s < 0) h = Math.max(h, cayH(x, z));
    }
    // the lookout: a red rock bluff on the coast
    const ldx = x - LOOKOUT.x, ldz = z - LOOKOUT.z, ld2 = ldx * ldx + ldz * ldz;
    if (ld2 < 140 * 140) h += 15 * Math.exp(-ld2 / (2 * 48 * 48)) * (0.85 + 0.15 * vnoise(x / 9, z / 9));
    // Beer Hill stands on the run-up's level; its edges ease into the dunes round it
    if (bhBase !== null) {
      const b = beerHill(x, z);
      if (b.k > 0) { h = lerp(h, bhBase + b.h, b.k); RH.rock *= 1 - b.k; RH.micro *= 1 - b.k; }
    }
    // the creek: floodplain and channel
    const dc = Math.abs(x - creekX(z));
    if (dc < 150) {
      const f = 1 - smooth(30, 150, dc);
      h = lerp(h, FP + 0.35 * vnoise(x / 30, z / 30), f); RH.micro *= 1 - f;
      if (dc < 18) {
        const t = dc / 18;
        let bed = CREEK_BED + (FP + 0.3 - CREEK_BED) * t * t;
        const fz = Math.abs(z - FORD_Z);
        if (fz < 14) bed += 0.15 * (1 - smooth(8, 14, fz)); // gravel ford, a little shallower
        h = Math.min(h, bed);
      }
    }
    for (let i = 0; i < POCKETS.length; i++) {
      const p = POCKETS[i], dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < p.r * p.r) { const q = 1 - d2 / (p.r * p.r); h += p.rise * q * q; }
    }
    if (places) {
      for (let i = 0; i < PADS.length; i++) {
        const p = PADS[i], dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
        if (d2 < p.r * p.r) { const k = 1 - smooth(p.r * 0.6, p.r, Math.sqrt(d2)); h = lerp(h, padH[p.key], k); RH.rock *= 1 - k; RH.micro *= 1 - k; }
      }
      const V = VANPARK, vu = Math.max(0, Math.abs(x - V.x) - V.hw), vv = Math.max(0, Math.abs(z - V.z) - V.hd);   // the caravan park's level
      if (vu < V.blend && vv < V.blend) { const k = Math.max(1 - smooth(0, V.blend, Math.hypot(vu, vv)), z > V.z ? 1 - smooth(4.5, 15, Math.abs(x - V.x - V.drive.u)) : 0); h = lerp(h, V.h, k); RH.rock *= 1 - k; RH.micro *= 1 - k; }
      const M = MARINA, R = M.ramp, u = x - M.x, dz = Math.abs(z - M.z);   // the ramp's slope, and the pocket dug off its foot
      if (dz < R.hw + 7 && u < R.up + 8 && u > -82) {
        const k = (1 - smooth(R.hw, R.hw + 7, dz)) * (1 - smooth(R.up, R.up + 8, u)) * smooth(-82, -58, u);
        h = lerp(h, R.top - (R.up - Math.max(u, -R.down)) * R.grade, k); RH.rock *= 1 - k; RH.micro *= 1 - k;
      }
    }
    return h;
  }
  {
    const B = BEER_HILL; let sum = 0, n = 0;
    for (let u = -B.runUp - 10; u <= 0; u += 2) for (let v = -12; v <= 12; v += 6) { sum += rawH(B.x + u * B.ux + v * B.vx, B.z + u * B.uz + v * B.vz, false); n++; }
    bhBase = sum / n;
  }
  const padH = {};
  for (const p of PADS) padH[p.key] = p.h !== undefined ? p.h : rawH(p.x, p.z, false) - p.drop;

  // ---- Roads: Catmull-Rom centrelines, densified, with a lookup grid -------------------------
  // smoothM: the design profile averages the ground this far either way (metres); grade: steepest
  // allowed (rise over run); cut and fill: batter slopes beside the road; reach: how far out they go.
  const ROADS = [
    { id: 'highway', surface: 'bitumen', width: 7.6, shoulder: 1.4, blend: 10, flatten: 1, smoothM: 150, grade: 0.06, cut: 0.9, fill: 0.5, reach: 22,
      pts: HWY_PTS },
    { id: 'gravel', surface: 'gravel', width: 6.2, shoulder: 0, blend: 8, flatten: 0.95, smoothM: 70, grade: 0.1, cut: 0.95, fill: 0.55, reach: 22, join: 'highway',
      pts: [[897, 198], [800, 196], [700, 186], [590, 170], [470, 150], [352, 119]] },
    { id: 'track', surface: 'dirt', width: 3.4, shoulder: 0, blend: 4, flatten: 0.55, smoothM: 8, grade: 0.32, cut: 0, fill: 0, reach: 4, join: 'gravel',
      pts: [[352, 119], [300, 108], [240, 92], [170, 96], [100, 78], [40, 40], [-28, 24], [-70, 10],
        [FORD_X, FORD_Z], [-150, -8], [-210, -30], [-290, -52], [-380, -80], [-470, -110], [-560, -150],
        [-660, -170], [-760, -160], [-850, -200], [-930, -236], [-990, -252], [-1035, -262]] },
    // The Breakaway: off the gravel, across the plain, an off-camber traverse along the talus, then
    // the Steps, a ramp cut up through the cap rock in rock ledges, and over the top to the cairn.
    // camber: the traverse's cross-fall (rise over run); stepH and stepLen: the ledges on the Steps.
    { id: 'breakaway', surface: 'dirt', width: 3.2, shoulder: 0, blend: 3, flatten: 0.92, smoothM: 6, grade: 0.36, cut: 1.6, fill: 1.0, reach: 9, join: 'gravel',
      camber: 0.26, stepH: 0.2, stepLen: 4,
      sections: { traverse: [[378, 438], [250, 472]], steps: [[236, 477], [214, 506]] },
      pts: [[470, 150], [458, 215], [432, 290], [410, 360], [393, 415], [378, 438], [352, 450], [322, 458], [292, 464], [264, 469], [244, 474], [230, 481],
        [220, 492], [215, 506], [219, 528], [238, 565], [255, 598], [263, 617]] },
    // The boat ramp road: graded gravel off the highway south of the roadhouse, a causeway over the creek, down to the coast.
    { id: 'ramprd', surface: 'gravel', width: 7, shoulder: 0, blend: 9, flatten: 1, smoothM: 90, grade: 0.07, cut: 0.7, fill: 0.5, reach: 26, join: 'highway', causeway: true, end: { h: MARINA.yard.h, flat: 40, ease: 130 },
      pts: [[927, 905], [860, 899], [760, 878], [600, 838], [432, 806], [240, 796], [80, 832], [-30, 884], [-104, 908], [-200, 930], [-330, 954], [-480, 984], [-640, 1000],
        [-800, 1004], [-960, 1012], [-1060, 1018], [MARINA.yard.x + 4, MARINA.z]] },
  ];
  const GRID = 64, grid = new Map(), ROAD_PAD = 30;
  /**
   * A road's design profile, road.hc: the ground along it averaged with Gaussian weights over
   * smoothM either way, eased into the road it leaves (join), then relaxed until no step is
   * steeper than its grade (cuts the crests, fills the dips, keeps the average).
   */
  function roadProfile(road) {
    const n = road.x.length, raw = road.raw, hc = road.hc, sig = road.smoothM / 2;
    for (let i = 0; i < n; i++) {
      let s = 0, w = 0;
      for (let j = i; j >= 0 && road.along[i] - road.along[j] <= road.smoothM; j--) { const d = road.along[i] - road.along[j], k = Math.exp(-d * d / (2 * sig * sig)); s += raw[j] * k; w += k; }
      for (let j = i + 1; j < n && road.along[j] - road.along[i] <= road.smoothM; j++) { const d = road.along[j] - road.along[i], k = Math.exp(-d * d / (2 * sig * sig)); s += raw[j] * k; w += k; }
      hc[i] = s / w;
    }
    if (road.join) {
      const host = ROADS.find(r => r.id === road.join);
      let best = 0, bd = Infinity;
      for (let j = 0; j < host.x.length; j++) { const d = Math.hypot(host.x[j] - road.x[0], host.z[j] - road.z[0]); if (d < bd) { bd = d; best = j; } }
      const jh = host.hc[best], ease = Math.max(40, road.smoothM);
      for (let i = 0; i < n && road.along[i] < ease; i++) hc[i] = lerp(jh, hc[i], smooth(0, ease, road.along[i]));
    }
    // a road that ends on level ground comes down to it: level for its last `flat` metres, eased in over `ease` before that
    if (road.end) for (let i = 0; i < n; i++) hc[i] = lerp(road.end.h, hc[i], smooth(road.end.flat, road.end.flat + road.end.ease, road.along[n - 1] - road.along[i]));
    for (let it = 0; it < 400; it++) {
      let worst = 0;
      for (let i = 1; i < n; i++) {
        const ds = road.along[i] - road.along[i - 1], lim = road.grade * ds, dh = hc[i] - hc[i - 1];
        if (Math.abs(dh) > lim) {
          const ex = (Math.abs(dh) - lim) * Math.sign(dh);
          if (i === 1 && road.join) hc[i] -= ex; else { hc[i] -= ex * 0.5; hc[i - 1] += ex * 0.5; }
          worst = Math.max(worst, Math.abs(ex));
        }
      }
      if (worst < 0.002) break;
    }
  }
  function catmull(pts, spacing) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const n = Math.max(1, Math.ceil(len / spacing));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(pts[pts.length - 1].slice());
    return out;
  }
  ROADS.forEach((road, ri) => {
    const p = catmull(road.pts, 6);
    road.x = new Float64Array(p.length); road.z = new Float64Array(p.length);
    road.along = new Float64Array(p.length); road.hc = new Float64Array(p.length);
    let acc = 0;
    for (let i = 0; i < p.length; i++) {
      road.x[i] = p[i][0]; road.z[i] = p[i][1];
      if (i) acc += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      road.along[i] = acc;
    }
    road.length = acc;
    const raw = new Float64Array(p.length);
    for (let i = 0; i < p.length; i++) { raw[i] = rawH(road.x[i], road.z[i]); if (road.causeway && Math.abs(road.x[i] - creekX(road.z[i])) < 34) raw[i] = FP + 0.5; }
    road.raw = raw;
    roadProfile(road);
    if (road.sections) {      // where each named stretch starts and ends, in metres along the road
      road.sec = {};
      const at = (pt) => { let best = 0, bd = Infinity; for (let i = 0; i < p.length; i++) { const d = Math.hypot(p[i][0] - pt[0], p[i][1] - pt[1]); if (d < bd) { bd = d; best = i; } } return road.along[best]; };
      for (const [k, [a, b]] of Object.entries(road.sections)) road.sec[k] = [at(a), at(b)];
    }
    const pad = ROAD_PAD;
    for (let i = 0; i < p.length - 1; i++) {
      const minx = Math.min(road.x[i], road.x[i + 1]) - pad, maxx = Math.max(road.x[i], road.x[i + 1]) + pad;
      const minz = Math.min(road.z[i], road.z[i + 1]) - pad, maxz = Math.max(road.z[i], road.z[i + 1]) + pad;
      for (let gx = Math.floor(minx / GRID); gx <= Math.floor(maxx / GRID); gx++)
        for (let gz = Math.floor(minz / GRID); gz <= Math.floor(maxz / GRID); gz++) {
          const key = gx * 100000 + gz;
          let list = grid.get(key); if (!list) grid.set(key, list = []);
          list.push(ri, i);
        }
    }
  });
  const ROAD = Object.fromEntries(ROADS.map(r => [r.id, r]));
  // The motocross track, built on the land as it lies: its line, its jumps and its banked corners (mx.js)
  const MX = Mx.build(MXD, (x, z) => rawH(x, z) - RH.micro), mxq = {}, MXB = { x0: MX.box.x0 - 14, x1: Math.max(MX.box.x1, 896), z0: MX.box.z0 - 14, z1: MX.box.z1 + 14 };
  // The motorsport ground: strip, mud pit, trial ring and the circuit round the butte (sport.js)
  const SP = Sport.build(SPD, { race: CATA.circuits.butteDash, trial: CATA.circuits.pindanTrial }, (x, z) => rawH(x, z) - RH.micro), spo = {}, cgo = { on: false, lawn: 0, road: false, bare: 0 };
  // Beer Hill's lane: wheel ruts from every run before yours, fanning a little either side of the line.
  // Drawn with the track ribbon only: they are not roads (no profile, no surface, no lookup).
  const LANE_RUTS = [[-2.4, 0.5, 0.3], [0.3, 0.4, 2.1], [2.8, 0.6, 4.4]].map(([off, amp, ph]) => {
    const B = BEER_HILL, x = [], z = [], along = [];
    for (let u = -B.runUp - 6, a = 0; u <= B.len + B.finish + 8; u += 2) {
      const v = off + amp * Math.sin(u / 17 + ph), px = B.x + u * B.ux + v * B.vx, pz = B.z + u * B.uz + v * B.vz;
      if (x.length) a += Math.hypot(px - x[x.length - 1], pz - z[z.length - 1]);
      x.push(px); z.push(pz); along.push(a);
    }
    return { id: 'track', width: 2.6, x, z, along };
  });
  // The Spinifex loop: a single track worn into the bush west of the motocross park. The land under it is left as it lies (def.flat).
  const TRAIL = Mx.build((typeof window !== 'undefined' ? window : globalThis).CATALOGUE.circuits.spinifex, (x, z) => rawH(x, z)), trq = {};
  const TRAIL_RUT = (() => { const x = [], z = [], along = []; for (let s = 0, n = Math.round(TRAIL.len / 2.5), i = 0; i <= n; i++, s = i / n * TRAIL.len) { const q = Mx.point(TRAIL, s % TRAIL.len, 0.25 * Math.sin(s / 11)); x.push(q.x); z.push(q.z); along.push(s); } return { id: 'single', width: 0.7, x, z, along }; })();
  /** How far (m) a spot is from the middle of the Spinifex loop; Infinity well away from it. */
  function trailD(x, z) { const b = TRAIL.box; if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return Infinity; Mx.at(TRAIL, x, z, trq); return trq.on ? trq.d : Infinity; }
  const RIBBONS = ROADS.concat(LANE_RUTS, [TRAIL_RUT]);
  const nearRes = ROADS.map(() => ({ d: Infinity, t: 0, i: 0, side: 0 }));
  // Nearest point on every road near (x, z); fills nearRes. Returns nearRes.
  function nearRoads(x, z) {
    for (let r = 0; r < ROADS.length; r++) nearRes[r].d = Infinity;
    const list = grid.get(Math.floor(x / GRID) * 100000 + Math.floor(z / GRID));
    if (!list) return nearRes;
    for (let k = 0; k < list.length; k += 2) {
      const r = list[k], i = list[k + 1], road = ROADS[r];
      const ax = road.x[i], az = road.z[i], bx = road.x[i + 1], bz = road.z[i + 1];
      const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
      let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
      t = clamp(t, 0, 1);
      const px = ax + ex * t, pz = az + ez * t, dx = x - px, dz = z - pz;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < nearRes[r].d) { const q = nearRes[r]; q.d = d; q.t = t; q.i = i; q.side = ex * dz - ez * dx >= 0 ? 1 : -1; }
    }
    return nearRes;
  }

  // ---- The sampler: height and surface in one pass ------------------------------------------
  const S = { h: 0, surf: 'dirt', water: -Infinity, road: '', roadD: Infinity, dune: 0, s: 0, rock: 0, gc: 0, chop: 0, lane: 0, bh: 0, mx: 0, park: 0, deep: 0, top: 0, grade: 0, wet: 0, mown: false, cover: 0, lawn: 0 };   // deep: metres of mud standing over the firm ground, top: its level; grade: scraped bare, wet: dark and damp (0-1), mown: kept low, cover: metres inside the motorsport ground's finer mesh; mx: motocross track, 0-1; park: in the motocross park; chop: churned sand (Beer Hill's face), 0-1; lane: in its lane; bh: Beer Hill's sand look
  /** Straw cover 0..1 from the cover noise: soft-edged, so ground layers and colours blend rather than switch. */
  const cover = (g) => smooth(0.02, 0.34, g);
  // ---- The continent around the map (aus.js) ----------------------------------------------------
  // Outside the hand-built square the ground comes from Australia's real heights; over CONT_BAND metres past
  // the square's edge the two are blended, so the square itself (and every route in it) is exactly as built.
  let cont = null, contT = 0;
  const CONT_BAND = 600;
  function setContinent(c) { cont = c; }
  function sample(x, z) {
    const e = Math.max(Math.abs(x), Math.abs(z)) - HALF;
    if (e <= 0 || !cont || !cont.ready) { contT = 0; return heroSample(x, z); }
    const t = smooth(0, CONT_BAND, e), g = cont.groundAt(x + cont.ANCHOR.x, z + cont.ANCHOR.z);
    contT = t;
    if (t < 1) {
      heroSample(x, z);
      S.h = lerp(S.h, g.h, t);
      if (t > 0.5) Object.assign(S, { surf: g.surf, water: g.water, road: '', roadD: Infinity, rock: g.rock, dune: g.dune, s: g.sea ? -1 : 999 });
      else if (g.roadOn && !S.road) S.surf = g.surf;   // a continent road running in to meet the map's own drives on its own surface
      return S;
    }
    return Object.assign(S, { h: g.h, surf: g.surf, water: g.water, road: '', roadD: Infinity, dune: g.dune, s: g.sea ? -1 : 999, rock: g.rock, gc: 0, chop: 0, lane: 0, bh: 0, mx: 0, park: 0, deep: 0, top: 0, grade: 0, wet: 0, mown: false, cover: 0, lawn: 0 });
  }
  function heroSample(x, z) {
    let h = rawH(x, z);
    const rock = RH.rock; S.rock = rock; S.gc = fbm(x / 40, z / 40, 2); S.chop = BH.chop; S.lane = BH.lane; S.bh = BH.sand;
    const rs = nearRoads(x, z);
    S.road = ''; S.roadD = Infinity;
    let onRoad = 0;   // the small humps fade out across a road's verge, so roads and tracks stay as they were laid
    for (let r = 0; r < ROADS.length; r++) {
      const d = rs[r].d; if (d === Infinity) continue;
      const road = ROADS[r], e = road.width / 2 + road.shoulder;
      onRoad = Math.max(onRoad, 1 - smooth(e, e + road.blend + 3, d));
    }
    h -= RH.micro * onRoad;
    for (let r = 0; r < ROADS.length; r++) {
      const q = rs[r]; if (q.d === Infinity) continue;
      const road = ROADS[r], hw = road.width / 2, e = hw + road.shoulder;
      if (q.d > e + Math.max(road.blend, road.reach)) continue;
      let target = lerp(road.hc[q.i], road.hc[q.i + 1], q.t);
      const along = lerp(road.along[q.i], road.along[q.i + 1], q.t);
      if (road.id === 'gravel') target += 0.012 * Math.sin(along * 7.85);              // corrugations
      if (road.id === 'track') {
        const off = q.d; // two wheel ruts at about 0.8 m either side of the centre
        target -= 0.07 * Math.exp(-((off - 0.8) * (off - 0.8)) / 0.05);
        target += 0.018 * Math.sin(along * 6.3);
      } else if (road.id === 'breakaway') {
        const off = q.d, tv = road.sec.traverse, st = road.sec.steps;
        target -= 0.05 * Math.exp(-((off - 0.8) * (off - 0.8)) / 0.05);
        // the traverse leans the road out over the drop: the uphill side stands higher
        const kt = smooth(tv[0], tv[0] + 12, along) * (1 - smooth(tv[1] - 12, tv[1], along));
        if (kt > 0) target += road.camber * kt * Math.min(off, road.width / 2) * clamp((h - target) / 0.6, -1, 1);
        // the Steps: treads and rock ledges climbing through the cap rock
        const ks = smooth(st[0], st[0] + 5, along) * (1 - smooth(st[1] - 5, st[1], along));
        if (ks > 0) { const u = (along - st[0]) / road.stepLen; target += road.stepH * ks * (0.5 - (u - Math.floor(u))); }
      }
      const m = 1 - smooth(e, e + road.blend, q.d);
      h = lerp(h, target, m * road.flatten);
      if (road.cut) {                       // cuttings and embankments: batters at a set slope
        const run = Math.max(0, q.d - e);
        if (h > target + run * road.cut) h = target + run * road.cut;
        else if (h < target - run * road.fill) h = target - run * road.fill;
      }
      if (q.d < hw + road.shoulder && q.d < S.roadD) { S.roadD = q.d; S.road = road.id; }
    }
    S.mx = S.park = 0;
    if (x > MXB.x0 && x < MXB.x1 && z > MXB.z0 && z < MXB.z1) {   // the motocross park: humps scraped off, then the track
      S.park = 1; h -= RH.micro * 0.7 * (1 - onRoad); const q = Mx.shape(MX, x, z, mxq);
      if (q.on) { h = lerp(h, q.h, q.k); S.mx = 1 - smooth(MX.w - 0.4, MX.w + 2.6, q.d); if (q.d < MX.w + 5) S.lane = 1; }
    }
    SP.shape(x, z, h, spo); S.deep = spo.deep; S.top = spo.top; S.grade = spo.grade; S.wet = spo.wet; S.mown = spo.mown; S.cover = spo.cover;
    if (spo.on) { h = spo.h; if (spo.clear) { S.lane = 1; S.rock = 0; } }
    campGround(x, z, cgo); S.lawn = cgo.lawn; if (cgo.on) { S.lane = 1; S.rock = 0; S.grade = Math.max(S.grade, cgo.bare * 0.8); }
    S.h = h;
    // water
    const xc = coastX(z), s = x - xc; S.s = s;
    let water = -Infinity;
    if (s < 80) water = 0;
    const dc = Math.abs(x - creekX(z));
    if (dc < 20) water = Math.max(water, CREEK_WATER);
    S.water = water;
    // surface
    const md = smooth(45, 120, s) * (1 - smooth(560, 760, s));
    S.dune = md;
    let surf;
    const M = MARINA, mu = x - M.x;
    if (mu < M.ramp.up && mu > -M.ramp.down && Math.abs(z - M.z) < M.ramp.hw) surf = 'ramp';   // grooved concrete, wet or dry
    else if (water > h + 0.06) surf = 'water';
    else if (S.road === 'highway') surf = S.roadD < ROAD.highway.width / 2 ? 'bitumen' : 'gravel';
    else if (S.road === 'gravel' || S.road === 'ramprd') surf = 'gravel';
    else if (S.road === 'breakaway') surf = rock > 0.35 ? 'rock' : 'dirt';
    else if (S.road === 'track') surf = md > 0.25 || inPocket(x, z) ? 'sand' : (dc < 22 ? 'mud' : 'dirt');
    else if (s < 0) surf = h > 0.45 ? 'sand' : 'wetsand';   // dry land out here: Turtle Cay
    else if (s < 9) surf = 'wetsand';
    else if (s < 45 || md > 0.25) surf = 'sand';
    else if (dc < 22 && h < FP + 0.25) surf = 'mud';
    else if (inPocket(x, z)) surf = 'sand';
    else if (S.mx > 0.4) surf = 'loam';
    else {
      const ldx = x - LOOKOUT.x, ldz = z - LOOKOUT.z;
      if (ldx * ldx + ldz * ldz < 70 * 70 || rock > 0.5) surf = 'rock';
      else surf = S.gc > 0.18 ? 'grass' : 'dirt';
    }
    const pr = PLACES.roadhouse, dpx = x - pr.x, dpz = z - pr.z;
    if (dpx * dpx + dpz * dpz < (pr.r - 8) * (pr.r - 8) && surf !== 'bitumen') surf = 'gravel';
    if (Math.hypot(x - M.yard.x, z - M.yard.z) < 34 && surf !== 'ramp') surf = 'gravel';
    if (S.park && S.mx < 0.4 && inPits(x, z)) surf = 'gravel';
    if (spo.on && spo.surf) surf = spo.surf;
    if (cgo.on && S.road === '') surf = cgo.road ? 'gravel' : cgo.lawn > 0.5 ? 'grass' : cgo.bare > 0.4 ? 'dirt' : surf;
    S.surf = surf;
    return S;
  }
  /** On the motocross park's gravel: round the shed, and the drive in off the highway. */
  const inPits = (x, z) => (Math.abs(x - PLACES.mxPits.x) < 11 && Math.abs(z - PLACES.mxPits.z) < 21) || (x > PLACES.mxPits.x && Math.abs(z - PLACES.mxPits.z + 10) < 4.5);
  function inPocket(x, z) {
    for (let i = 0; i < POCKETS.length; i++) {
      const p = POCKETS[i], dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz < p.r * p.r * 0.85) return true;
    }
    return false;
  }
  const height = (x, z) => sample(x, z).h;
  // Slabs people stand on (the fuel island, the shed floor): axis-aligned rectangles with a top height in world metres.
  const floors = [];
  /** Where a person's feet go: the ground, or the top of a slab they are on. */
  const floorAt = (x, z) => { let h = height(x, z); for (const f of floors) if (Math.abs(x - f.x) <= f.hw && Math.abs(z - f.z) <= f.hd) h = Math.max(h, f.top); return h; };
  function normalAt(x, z, out) {
    const e = 0.6;
    const h0 = height(x, z), hx = height(x + e, z), hz = height(x, z + e);
    out.x = -(hx - h0) / e; out.y = 1; out.z = -(hz - h0) / e;
    const l = Math.hypot(out.x, out.y, out.z); out.x /= l; out.y /= l; out.z /= l;
    return out;
  }
  function waterAt(x, z) {
    if (cont && cont.ready && Math.max(Math.abs(x), Math.abs(z)) > HALF + CONT_BAND / 2) return cont.groundAt(x + cont.ANCHOR.x, z + cont.ANCHOR.z, false).water;
    const s = x - coastX(z);
    let w = s < 80 ? 0 : -Infinity;
    if (Math.abs(x - creekX(z)) < 20) w = Math.max(w, CREEK_WATER);
    return w;
  }

  /** Reef under a point of the sea, 0 to 1 (sea.js), in whichever frame the seabed there is built in. */
  function reefAt(x, z, depth) {
    const e = Math.max(Math.abs(x), Math.abs(z)), t = cont && cont.ready ? smooth(0, CONT_BAND, e - HALF) : 0;   // the two seabeds cross-fade as their depths do in sample()
    const far = t > 0 ? Sea.reefAt(x + cont.ANCHOR.x, z + cont.ANCHOR.z, depth) : 0; if (t >= 1) return far;
    let r = Sea.reefAt(x, z, depth); const d = Math.hypot(x - CAY.x, z - CAY.z);
    if (d > 74 && d < 190 && depth > 0.9) r = Math.max(r, smooth(0.12, 0.4, Sea.noise(x / 17, z / 19) + 0.25) * smooth(74, 96, d) * (1 - smooth(150, 190, d)));
    return t > 0 ? lerp(r, far, t) : r;
  }

  // ---- Colours --------------------------------------------------------------------------------
  const C = (hex) => { const v = parseInt(hex.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
  const COL = {
    dirt: C('#a5482b'), dirtDark: C('#7e3420'), grass: C('#8f6e3a'), sand: C('#ead9b6'), duneSand: C('#e8d2a6'),
    wetsand: C('#c3aa83'), mud: C('#5e4a32'), gravel: C('#a8916f'), bitumen: C('#3a3a3d'), rock: C('#8b3a21'),
    rockDark: C('#5d2716'), loam: C('#4b2c1d'), loamLight: C('#6d3f29'), shallow: C('#bfe2d2'), mid: C('#4cb3be'), deep: C('#1d5a86'), creekBed: C('#5d5238'), lawn: C('#5f7a34'), lawnDry: C('#8b8a4a'),
  };
  /** How much of the ground here is the track's loam, 0-1: ragged and soft at the edge, never a line. Reads the last sample(). */
  const loamK = (x, z) => smooth(0.12, 0.72, S.mx + 0.16 * vnoise(x / 1.9, z / 1.9) + 0.1 * vnoise(x / 0.7, z / 0.7));
  function colorAt(x, z, h, slope, out) {
    if (contT >= 1) return cont.colorOf(x + cont.ANCHOR.x, z + cont.ANCHOR.z, out);   // sample() just ran here
    const s = S; // sample() already ran for this point
    let c;
    const n = vnoise(x / 7, z / 7) * 0.5 + vnoise(x / 31, z / 31) * 0.5;
    if (s.water > h + 0.06) {
      if (s.water === 0) {
        const depth = -h;
        if (depth < 1.2) c = mix(COL.shallow, COL.mid, depth / 1.2);
        else c = mix(COL.mid, COL.deep, clamp((depth - 1.2) / 6, 0, 1));
      } else c = COL.creekBed;
    } else {
      switch (s.surf === 'loam' ? 'dirt' : s.surf) {
        case 'sand': c = s.dune > 0.25 ? COL.duneSand : s.s > 300 ? mix(COL.sand, COL.dirt, 0.8) : COL.sand; break;   // inland pockets: pindan sand
        case 'wetsand': c = s.s < 0 ? mix(COL.wetsand, COL.sand, 0.6 + 0.4 * smooth(0.1, 0.7, h)) : COL.wetsand; break;   // the cay dries out gradually above the lap
        case 'mud': c = COL.mud; break;
        case 'gravel': case 'ramp': c = COL.gravel; break;
        case 'bitumen': c = COL.bitumen; break;
        case 'rock': c = mix(COL.rock, COL.rockDark, clamp(slope * 1.5, 0, 1)); break;
        default: {                                   // red dirt with straw cover blended in, never a hard edge
          const d = mix(COL.dirt, COL.dirtDark, clamp(0.35 - n * 0.5 + slope, 0, 1));
          c = mix(d, mix(COL.dirt, COL.grass, 0.55 + 0.3 * n), cover(s.gc) * 0.85);
        }
      }
    }
    if (s.mx > 0.02) c = mix(c, mix(COL.loam, COL.loamLight, 0.4 + 0.45 * n), loamK(x, z));
    if (s.grade > 0.02 && s.surf !== 'mud') c = mix(c, mix(COL.dirt, COL.dirtDark, 0.45 + 0.4 * n), s.grade * 0.9);
    if (s.wet > 0.02) c = mix(c, COL.mud, s.wet * 0.75);
    if (s.lawn > 0.02 && s.surf !== 'gravel') c = mix(c, mix(COL.lawn, COL.lawnDry, clamp(0.35 + n * 0.8, 0, 1)), s.lawn);
    const k = 0.92 + 0.12 * n;
    out[0] = c[0] * k; out[1] = c[1] * k; out[2] = c[2] * k;
    if (contT > 0) {   // the blend past the square's edge: into the continent's colour
      const t = contT, cc = cont.colorOf(x + cont.ANCHOR.x, z + cont.ANCHOR.z, [0, 0, 0]);
      out[0] = lerp(out[0], cc[0], t); out[1] = lerp(out[1], cc[1], t); out[2] = lerp(out[2], cc[2], t);
    }
    return out;
  }
  function mix(a, b, t) { t = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  // ---- Ground layers (the terrain shader's splat weights) -------------------------------------
  // Eight photographed ground layers, blended per vertex here and sharpened by height in the shader
  // (the Terrain3D way: a control map of weights, height blending, an auto-shader for steep rock).
  const LAYERS = ['pindan', 'rock', 'sand', 'wetsand', 'grass', 'mud', 'gravel', 'creekbed'];
  const LI = {}; LAYERS.forEach((n, i) => { LI[n] = i; });
  /**
   * Splat weights for the point sample() last ran on: out[0..7] in LAYERS order, summing to 1,
   * and returns wetness 0..1 (wet sand, creek banks, mud).
   */
  function layerWeights(x, z, h, out) {
    const s = S; out.fill(0);
    const n1 = vnoise(x / 23, z / 23), n2 = vnoise(x / 9 + 40, z / 9 - 7), n3 = vnoise(x / 61 - 13, z / 61 + 5);
    const dc = Math.abs(x - creekX(z));
    let wet = 0;
    if (s.water > h + 0.06) {
      if (s.water === 0) { out[LI.sand] = 0.6; out[LI.wetsand] = 0.4; }
      else { out[LI.creekbed] = 0.75; out[LI.mud] = 0.25; }
      return 1;
    }
    switch (s.surf) {
      case 'sand': out[LI.sand] = 1; if (s.s < 60 && s.dune < 0.25) out[LI.pindan] = smooth(30, 60, s.s) * 0.6; if (s.s > 300) { out[LI.sand] = 0.25 + 0.15 * n2; out[LI.pindan] = 0.9 + 0.2 * n1; } break;
      case 'wetsand': out[LI.wetsand] = 1; out[LI.sand] = smooth(3, 9, s.s) * 0.7; wet = 0.6 * (1 - smooth(0, 9, s.s)); break;
      case 'mud': out[LI.mud] = 0.65 + 0.3 * n2; out[LI.creekbed] = 0.35 - 0.3 * n2; wet = 0.45 + 0.25 * n1; break;
      case 'gravel': case 'bitumen': case 'ramp': out[LI.gravel] = 1; out[LI.pindan] = 0.25 + 0.2 * n2; break;
      case 'rock': out[LI.rock] = 0.75 + 0.2 * n1; out[LI.pindan] = 0.25; out[LI.gravel] = 0.15 * (n2 + 1); break;
      default: { // red dirt: ironstone gravel patches, straw cover blended by the same soft noise as the colours
        const g = cover(s.gc);
        out[LI.pindan] = 1 - 0.55 * g;
        out[LI.gravel] = Math.max(0, n2 - 0.3) * 1.6 * (1 - g);
        out[LI.grass] = g * (0.75 + 0.25 * n1) + Math.max(0, n1 + 0.15 * n3) * 0.35 * (1 - g);
      }
    }
    if (s.s < 0 && (s.surf === 'sand' || s.surf === 'wetsand')) { const k = smooth(0.12, 0.8, h + 0.12 * n2); out[LI.sand] = 0.6 + 0.4 * k; out[LI.pindan] = 0; out[LI.wetsand] = 0.4 * (1 - k); wet = 0.3 * (1 - k); }   // the cay: coral sand, only damp at the edge
    if (s.mx > 0.02) {   // the motocross track: dark loam carted in, ripped, watered and rolled, thinning into the red dirt at its edges
      const b = loamK(x, z); for (let q = 0; q < out.length; q++) out[q] *= 1 - b; out[LI.pindan] += 0.78 * b; out[LI.mud] += (0.2 + 0.12 * n1) * b; wet = lerp(wet, 0.16 + 0.12 * n1, b);
    }
    if (s.grade > 0.02 || s.wet > 0.02) {   // the motorsport ground: straw scraped off, packed red dirt, turning to mud round the pit
      const b = clamp(s.grade + 0.12 * n2 * s.grade, 0, 1), m = clamp(s.wet * (1 + 0.35 * n2), 0, 1); for (let q = 0; q < out.length; q++) out[q] *= (1 - b * 0.92) * (1 - m); out[LI.pindan] += b * (1 - m); out[LI.gravel] += b * (1 - m) * (0.12 + 0.2 * Math.max(0, n2)); out[LI.mud] += m * 0.35; out[LI.pindan] += m * 0.65; wet = Math.max(wet, m * 0.55);
    }
    if (s.lawn > 0.02 && s.surf !== 'gravel') { const k = s.lawn; for (let q = 0; q < out.length; q++) out[q] *= 1 - k; out[LI.grass] += k * (0.9 + 0.1 * n1); out[LI.sand] += k * Math.max(0, n2 - 0.45) * 0.5; wet *= 1 - k; }   // the caravan park's lawn, worn to sand here and there
    // Beer Hill: a blown sand hill on the red country, pale sand with the pindan showing through in patches
    if (s.bh > 0.01) {
      const b = s.bh;
      out[LI.sand] += (1 - out[LI.sand]) * b; out[LI.pindan] = lerp(out[LI.pindan], 0.22 + 0.22 * n1, b);
      out[LI.grass] *= 1 - b; out[LI.gravel] *= 1 - b; out[LI.rock] *= 1 - b;
    }
    // creek banks: pebbles and damp ground in a band beside the water
    if (dc < 34) { const b = 1 - smooth(16, 34, dc); out[LI.creekbed] += b * 0.7 * (0.6 + 0.4 * n2); wet = Math.max(wet, b * 0.35); }
    // back-beach: sand drifts onto the dirt
    if (s.s > 40 && s.s < 90 && s.surf !== 'sand') out[LI.sand] += (1 - smooth(40, 90, s.s)) * 0.8;
    let sum = 0; for (let k = 0; k < 8; k++) sum += out[k];
    for (let k = 0; k < 8; k++) out[k] /= sum;
    return wet;
  }

  // =================================================================================================
  // Part 2: streaming into three.js
  // =================================================================================================
  let scene, root, quality, terrainMat, roadMats, vegGeo, vegMat, landmarkColliders = [], anchors = [];
  const vegMats = {}; // per-kind material when a ForgeGUI model replaces the code-drawn one
  const vegLod = {};  // per-kind cheaper stand-ins (lod.js): { mid: { geo, mat }, far: { geo, mat } }
  const cells = new Map(); // key -> cell
  const queue = [];
  const origin = { x: 0, z: 0 };
  const stats = { cells: 0, building: 0, tris: 0 };

  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    t.anisotropy = 4;
    return t;
  }
  function speckle(g, w, h, n, colors, rmin, rmax, seedv) {
    let sd = seedv;
    const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[(r() * colors.length) | 0];
      const rr = rmin + r() * (rmax - rmin);
      g.beginPath(); g.arc(r() * w, r() * h, rr, 0, Math.PI * 2); g.fill();
    }
  }

  // ---- Terrain material: a port of Terrain3D's shader ideas (MIT, Cory Petkovsek, Roope Palmroos
  // and contributors; github.com/TokisanGames/Terrain3D) to a three.js standard material:
  // texture-array layers, height blending, detiling at two rotated scales plus a far scale,
  // an auto-shader that turns steep ground to rock, macro colour variation, and wetness.
  // Layer roughness and size in metres per tile repeat, in LAYERS order (simulated look, tuned by eye).
  const LAYER_ROUGH = [0.92, 0.8, 0.95, 0.5, 0.9, 0.42, 0.88, 0.72];
  const LAYER_SIZE = [4.5, 7.5, 5.5, 6.5, 3.6, 4.2, 3.2, 3.4];
  const TEX = { alb: null, nrm: null, ready: 0 };
  const terrainUniforms = {
    tAlb: { value: null }, tNrm: { value: null }, uReady: { value: 0 },
    uRough: { value: LAYER_ROUGH }, uSize: { value: LAYER_SIZE },
    uMacroA: { value: new THREE.Vector3(1.07, 1.0, 0.95) }, uMacroB: { value: new THREE.Vector3(0.84, 0.82, 0.86) },
    uHB: { value: 0.65 }, uHBDepth: { value: 0.22 }, uNStr: { value: 1.6 }, uDetail: { value: 0.72 },
    uWetAll: { value: 0 },   // rain on everything (0..1), set by the weather; vWet is the creek's own wet ground
  };
  function dummyArray() { // 1 x 1 per layer until the photographs are decoded
    const d = new Uint8Array(4 * 8).fill(200), t = new THREE.DataArrayTexture(d, 1, 1, 8); t.needsUpdate = true; return t;
  }
  const TERRAIN_GLSL = /* glsl */`
    uniform sampler2DArray tAlb; uniform sampler2DArray tNrm; uniform float uReady;
    uniform float uRough[8]; uniform float uSize[8]; uniform vec3 uMacroA; uniform vec3 uMacroB;
    uniform float uHB; uniform float uHBDepth; uniform float uNStr; uniform float uDetail; uniform float uWetAll;
    varying vec4 vW0; varying vec4 vW1; varying float vWet; varying vec3 vTPos; varying vec3 vTNrm; varying float vRock;
    float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float tNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(tHash(i), tHash(i + vec2(1, 0)), f.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), f.x), f.y); }
    // one layer at a point: albedo, and (normal x, normal y, height); detiled by blending a second,
    // rotated and rescaled lookup, and faded toward a much larger scale with distance
    void tLayer(int i, vec2 xz, float detil, float far, out vec3 alb, out vec3 nh) {
      float sc = uSize[i], L = float(i), a = 1.7 + L * 0.9, c = cos(a), s = sin(a);
      vec2 uvA = xz / sc, uvB = mat2(c, -s, s, c) * xz / (sc * 1.93) + vec2(0.37, 0.71);
      alb = texture(tAlb, vec3(uvA, L)).rgb; nh = texture(tNrm, vec3(uvA, L)).rgb;
      #ifndef TERRAIN_LQ
        vec3 a2 = texture(tAlb, vec3(uvB, L)).rgb, n2 = texture(tNrm, vec3(uvB, L)).rgb;
        vec2 d2 = mat2(c, s, -s, c) * (n2.xy * 2.0 - 1.0); n2.xy = d2 * 0.5 + 0.5; // rotate the normal back
        alb = mix(alb, a2, detil); nh = mix(nh, n2, detil);
        if (far > 0.001) alb = mix(alb, texture(tAlb, vec3(xz / (sc * 7.3), L)).rgb, far * 0.55);
      #endif
      alb = mix(textureLod(tAlb, vec3(uvA, L), 8.0).rgb, alb, uDetail);   // softer repeat: keep the colour, ease the pattern
    }
  `;
  const TERRAIN_MAIN = /* glsl */`
    vec3 tAlbedo = vec3(1.0); vec2 tNXY = vec2(0.0); float tRough = 1.0; float tUW = 0.0;
    if (uReady > 0.5) {
      float w[8]; w[0] = vW0.x; w[1] = vW0.y; w[2] = vW0.z; w[3] = vW0.w; w[4] = vW1.x; w[5] = vW1.y; w[6] = vW1.z; w[7] = vW1.w;
      vec2 xz = vTPos.xz;
      float slope = 1.0 - normalize(vTNrm).y;                                     // auto-shader: steep = rock
      w[1] += smoothstep(0.2, 0.42, slope) * (1.0 - w[2] - w[3]) * 1.4;
      float detil = smoothstep(0.25, 0.75, tNoise(xz / 19.0));
      float far = smoothstep(35.0, 170.0, length(vViewPosition));
      vec3 albs[8]; vec3 nhs[8]; float hw[8]; float hmax = 0.0;
      for (int i = 0; i < 8; i++) {
        hw[i] = -1.0;
        if (w[i] > 0.02) { tLayer(i, xz, detil, far, albs[i], nhs[i]); hw[i] = w[i] + nhs[i].b * uHB; hmax = max(hmax, hw[i]); }
      }
      float sum = 0.0; vec3 alb = vec3(0.0); vec2 nxy = vec2(0.0); float rough = 0.0;
      for (int i = 0; i < 8; i++) {                                                 // height blend
        if (hw[i] < 0.0) continue;
        float b = max(hw[i] - (hmax - uHBDepth), 0.0);
        alb += albs[i] * b; nxy += (nhs[i].xy * 2.0 - 1.0) * b; rough += uRough[i] * (1.0 + (0.5 - nhs[i].b) * 0.25) * b; sum += b;
      }
      alb /= max(sum, 1e-4); nxy /= max(sum, 1e-4); rough /= max(sum, 1e-4);
      alb *= mix(vec3(1.0), vec3(1.1, 0.87, 0.72), clamp(vW0.x * vW0.z * 4.5, 0.0, 0.8));   // sand on the red country: stained by the pindan
      if (vW0.z > 0.05) {                                                          // wind ripples on dry sand
        vec2 wd = vec2(0.92, 0.38); float ph = dot(xz, wd) * 7.5 + tNoise(xz * 0.35) * 6.0 + tNoise(xz * 1.3) * 1.5;
        float near = 1.0 - smoothstep(6.0, 28.0, length(vViewPosition));             // fine ripples fade before they alias
        nxy += wd * cos(ph) * 0.12 * vW0.z * near;
      }
      float steep = smoothstep(0.22, 0.5, slope);
      if (steep > 0.01) {                       // cliffs: the rock seen side-on (no stretching), in strata
        vec3 an = abs(normalize(vTNrm)); vec3 a1, n1, a2, n2;
        tLayer(1, vec2(vTPos.z, vTPos.y * 1.15), detil, far, a1, n1);
        tLayer(1, vec2(vTPos.x, vTPos.y * 1.15), detil, far, a2, n2);
        vec3 side = (a1 * an.x + a2 * an.z) / max(an.x + an.z, 1e-3);
        float band = vTPos.y + 1.4 * tNoise(xz / 31.0) + 0.5 * tNoise(xz / 6.0);
        float s1 = 0.5 + 0.5 * sin(band * 2.3), s2 = 0.5 + 0.5 * sin(band * 0.83 + 1.7);
        vec3 strata = mix(vec3(1.2, 0.95, 0.78), vec3(0.66, 0.38, 0.3), s1 * 0.65 + s2 * 0.35);
        float cap = smoothstep(0.88, 1.0, vRock);                                   // the cap rock: paler, harder
        strata = mix(strata, vec3(1.3, 1.16, 1.02), cap * (0.55 + 0.45 * s2));
        alb = mix(alb, side * strata, steep); nxy *= 1.0 - steep * 0.65; rough = mix(rough, 0.86, steep);
      }
      float mv = tNoise(xz / 97.0) * 0.6 + tNoise(xz / 29.0 + 7.0) * 0.4;            // macro variation
      alb *= mix(uMacroA, uMacroB, mv);
      // wetness darkens and glosses: the creek's banks always, everything after rain; steep rock sheds
      // water fastest, and hollows (a noise field) hold puddles that read as mirrors in the low light
      float rainWet = uWetAll * (1.0 - steep * 0.45);
      float wet = clamp(max(vWet, rainWet), 0.0, 1.0);
      alb = mix(alb, alb * alb * 1.3, wet * 0.55) * mix(1.0, 0.7, wet); rough = mix(rough, 0.18, wet * 0.8);   // wet pindan: deeper, redder
      float pud = smoothstep(0.66, 0.8, tNoise(xz / 3.1) * 0.7 + tNoise(xz / 0.9) * 0.3) * smoothstep(0.55, 0.95, uWetAll) * smoothstep(0.07, 0.02, slope) * (1.0 - vW0.z);
      alb *= 1.0 - pud * 0.35; rough = mix(rough, 0.04, pud); nxy *= 1.0 - pud;
      tAlbedo = alb; tNXY = nxy * (1.0 - far * 0.6); tRough = rough;
      tUW = clamp(-vTPos.y * 0.7, 0.0, 0.9);                                        // under the sea: let the water colour show
    }
  `;
  /**
   * The terrain material: three.js's standard lighting with the layered ground shader injected.
   * tiled: for the continent's tiles (aus.js), whose vertices are local to the tile. Their ground position comes
   * from an aTP attribute (the hero frame wrapped every TP_WRAP metres, so the numbers stay small anywhere in
   * Australia), and the vertex colour is a tint on the photographed layers rather than a colour of its own.
   */
  function makeTerrainMaterial(tiled = false) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 });
    m.defines = m.defines || {};
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, terrainUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aW0; attribute vec4 aW1; attribute float aWet; attribute float aRock;' + (tiled ? ' attribute vec2 aTP;' : '') + '\nvarying vec4 vW0; varying vec4 vW1; varying float vWet; varying vec3 vTPos; varying vec3 vTNrm; varying float vRock;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW0 = aW0; vW1 = aW1; vWet = aWet; vTPos = ' + (tiled ? 'vec3(aTP.x, position.y, aTP.y)' : 'position') + '; vTNrm = normal; vRock = aRock;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + TERRAIN_GLSL)
        .replace('#include <map_fragment>', TERRAIN_MAIN)
        .replace('#include <color_fragment>', '#ifdef USE_COLOR\n diffuseColor.rgb *= mix(vColor.rgb, mix(tAlbedo' + (tiled ? ' * vColor.rgb' : '') + ', vColor.rgb, tUW), uReady);\n#endif')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, tRough, uReady);')
        .replace('#include <normal_fragment_maps>', '#ifndef TERRAIN_LQ\n if (uReady > 0.5) { vec3 tN = normalize(vTNrm); vec2 d = tNXY * uNStr;\n  normal = normalize((viewMatrix * vec4(normalize(vec3(tN.x + d.x, tN.y, tN.z + d.y)), 0.0)).xyz); }\n#endif');
      hazeFog(sh);
    };
    m.customProgramCacheKey = () => tiled ? 'terrain-tiled' : 'terrain';   // the two variants share this function's source
    return m;
  }
  /** Track and gravel-road ribbons: the same photographed layers, masked into wheel ruts or a road
   *  bed by the ribbon's across-coordinate, so they sit in the ground rather than on it. */
  function makeRibbonMaterial(kind, fallbackMap) {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: fallbackMap });
    m.defines = { RIB_TRACK: kind === 'gravel' ? 0 : 1, RIB_ONE: kind === 'single' ? 1 : 0 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, terrainUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aMix; varying vec2 vMix; varying vec2 vRibUv; varying vec4 vW0; varying vec4 vW1; varying float vWet; varying vec3 vTPos; varying vec3 vTNrm; varying float vRock;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = aMix; vRibUv = uv; vTPos = position; vTNrm = normal; vW0 = vec4(0.0); vW1 = vec4(0.0); vWet = 0.0; vRock = 0.0;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vMix; varying vec2 vRibUv;\n' + TERRAIN_GLSL)
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 rNXY = vec2(0.0); float rRough = 1.0;
          if (uReady > 0.5) {
            vec2 xz = vTPos.xz; float detil = smoothstep(0.25, 0.75, tNoise(xz / 19.0)); float far = smoothstep(35.0, 170.0, length(vViewPosition));
            float x = vRibUv.x; vec3 a, n; vec3 alb; float alpha;
            #if RIB_TRACK == 1
              #if RIB_ONE == 1
                float rut = exp(-pow(x - 0.5, 2.0) / 0.03);   // one wheel wide
              #else
                float rut = max(exp(-pow(x - 0.27, 2.0) / 0.0045), exp(-pow(x - 0.73, 2.0) / 0.0045));
              #endif
              tLayer(0, xz, detil, far, a, n); alb = a * vec3(0.66, 0.6, 0.58); rNXY = (n.xy * 2.0 - 1.0) * 0.4;
              if (vMix.x > 0.01) { tLayer(2, xz, detil, far, a, n); alb = mix(alb, a * 0.78, vMix.x); }
              if (vMix.y > 0.01) { tLayer(5, xz, detil, far, a, n); alb = mix(alb, a * 0.85, vMix.y); }
              float edge = smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.88, x);
              alpha = (rut * 0.85 + 0.18) * edge * (0.85 + 0.15 * tNoise(xz * 1.7)); rRough = 0.78;
              float pud = rut * smoothstep(0.45, 0.7, tNoise(xz * 0.45)) * smoothstep(0.5, 0.9, uWetAll);   // water lying in the wheel ruts
              alb *= 1.0 - pud * 0.4; rRough = mix(rRough, 0.03, pud); rNXY *= 1.0 - pud; alpha = max(alpha, pud * 0.9);
            #else
              tLayer(6, xz, detil, far, a, n); alb = a; rNXY = n.xy * 2.0 - 1.0;
              float band = max(exp(-pow(x - 0.3, 2.0) / 0.006), exp(-pow(x - 0.7, 2.0) / 0.006));
              alb *= 1.0 - 0.16 * band; rNXY *= 1.0 - 0.6 * band;
              alpha = smoothstep(0.0, 0.14, x) * smoothstep(1.0, 0.86, x) * (0.8 + 0.2 * tNoise(xz * 0.9)); rRough = 0.86;
            #endif
            alb *= mix(1.0, 0.62, uWetAll); rRough = mix(rRough, 0.22, uWetAll * 0.8);
            diffuseColor = vec4(alb, alpha);
          }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, rRough, uReady);')
        .replace('#include <normal_fragment_maps>', 'if (uReady > 0.5) { vec3 tN = normalize(vTNrm); vec2 d = rNXY * uNStr;\n normal = normalize((viewMatrix * vec4(normalize(vec3(tN.x + d.x, tN.y, tN.z + d.y)), 0.0)).xyz); }');
      hazeFog(sh);
    };
    return m;
  }
  /** Decodes the packed ground photographs into two texture arrays (albedo; normal and height). */
  async function loadTerrainLayers() {
    const data = (window.ASSET_DATA && window.ASSET_DATA.terrain) || {};
    if (!LAYERS.every(n => data[n + '_a'] && data[n + '_n'])) return false;
    const decode = async (b64) => {
      const bin = atob(b64), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
      return createImageBitmap(new Blob([u], { type: 'image/webp' }), { colorSpaceConversion: 'none' });
    };
    const imgs = await Promise.all(LAYERS.flatMap(n => [decode(data[n + '_a']), decode(data[n + '_n'])]));
    const S0 = imgs[0].width, c = document.createElement('canvas'); c.width = c.height = S0;
    const g = c.getContext('2d', { willReadFrequently: true });
    const A = new Uint8Array(S0 * S0 * 4 * 8), N = new Uint8Array(S0 * S0 * 4 * 8);
    imgs.forEach((im, k) => { g.clearRect(0, 0, S0, S0); g.drawImage(im, 0, 0, S0, S0); (k % 2 ? N : A).set(g.getImageData(0, 0, S0, S0).data, (k >> 1) * S0 * S0 * 4); im.close && im.close(); });
    const mk = (arr, srgb) => {
      const t = new THREE.DataArrayTexture(arr, S0, S0, 8);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
    };
    // each layer's mean colour (linear, with the shader's average macro tint): the far country's vertex colours
    // are mixed from these, so it matches the photographed ground close in
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const mA = terrainUniforms.uMacroA.value, mB = terrainUniforms.uMacroB.value, means = [];
    for (let L = 0; L < 8; L++) {
      let r = 0, gg = 0, b = 0, n = 0;
      for (let k = L * S0 * S0 * 4; k < (L + 1) * S0 * S0 * 4; k += 4 * 37) { r += lin(A[k]); gg += lin(A[k + 1]); b += lin(A[k + 2]); n++; }
      means.push([r / n * (mA.x + mB.x) / 2, gg / n * (mA.y + mB.y) / 2, b / n * (mA.z + mB.z) / 2]);
    }
    layerMeans = means;
    TEX.alb = mk(A, true); TEX.nrm = mk(N, false); TEX.ready = 1;
    terrainUniforms.tAlb.value = TEX.alb; terrainUniforms.tNrm.value = TEX.nrm; terrainUniforms.uReady.value = 1;
    return true;
  }
  let layerMeans = null;   // [r, g, b] a layer, linear, once the photographed layers are decoded
  /** The tiled variant of the terrain material (aus.js's near tiles), made once and kept at the same quality. */
  let terrainMatTiled = null;
  function tiledTerrainMaterial() {
    if (!terrainMatTiled) { terrainMatTiled = makeTerrainMaterial(true); if (quality) setTerrainQuality(quality); }
    return terrainMatTiled;
  }
  function setTerrainQuality(q) {
    for (const m of [terrainMat, terrainMatTiled, loamMat, roadMats && roadMats.track, roadMats && roadMats.gravel, roadMats && roadMats.single]) {
      if (!m) continue; m.defines = m.defines || {};
      if (q.terrainLQ) m.defines.TERRAIN_LQ = ''; else delete m.defines.TERRAIN_LQ;
      m.needsUpdate = true;
    }
  }

  // A ForgeGUI model for a vegetation kind: geometry already scaled to metres, base at y = 0.
  const pendingModels = {};
  /** Use a ForgeGUI model for a vegetation kind; meshes already built swap to it in place (no rebuild, no hitch).
   *  lods: its mid and far stand-ins from lod.js (or none: the model is drawn at every distance). */
  function useModel(kind, geo, mat, lods) {
    pendingModels[kind] = { geo, mat };
    if (lods) vegLod[kind] = lods; else delete vegLod[kind];
    if (!vegGeo) return;
    vegGeo[kind] = geo; vegMats[kind] = mat;
    if (root) root.traverse(o => { if (o.isInstancedMesh && o.userData.kind === kind) { o.geometry = geo; o.material = mat; o.computeBoundingSphere(); } });
  }
  function init(_scene, _quality) {
    scene = _scene; quality = _quality;
    root = new THREE.Group(); root.name = 'worldRoot'; scene.add(root);
    terrainMat = makeTerrainMaterial();
    terrainUniforms.tAlb.value = dummyArray(); terrainUniforms.tNrm.value = dummyArray();
    loadTerrainLayers().then(ok => { stats.layers = ok ? 'photographed ground layers' : 'vertex colours (no layer images packed)'; }).catch(e => { stats.layers = 'layer decode failed: ' + e.message; });
    roadMats = {
      highway: new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        map: canvasTex(128, 512, (g, w, h) => {
          g.fillStyle = '#38383b'; g.fillRect(0, 0, w, h);
          speckle(g, w, h, 1800, ['#2e2e31', '#444448', '#4d4d52', '#323235'], 0.5, 1.4, 5);
          g.fillStyle = '#d9d6cc'; g.fillRect(6, 0, 4, h); g.fillRect(w - 10, 0, 4, h);
          g.fillStyle = '#d9d6cc'; for (let y = 0; y < h; y += 128) g.fillRect(w / 2 - 2, y, 4, 64);
          g.fillStyle = 'rgba(160,70,40,0.25)'; g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
        }, true) }),
      gravel: makeRibbonMaterial('gravel', canvasTex(128, 256, (g, w, h) => {
          const gr = g.createLinearGradient(0, 0, w, 0);
          gr.addColorStop(0, 'rgba(168,145,111,0)'); gr.addColorStop(0.12, 'rgba(168,145,111,1)');
          gr.addColorStop(0.88, 'rgba(168,145,111,1)'); gr.addColorStop(1, 'rgba(168,145,111,0)');
          g.fillStyle = gr; g.fillRect(0, 0, w, h);
          g.globalCompositeOperation = 'source-atop';
          speckle(g, w, h, 1600, ['#8f7a5c', '#bfa985', '#7a654a', '#c9b694', '#9c4a2c'], 0.6, 1.8, 7);
          g.fillStyle = 'rgba(120,95,65,0.35)'; g.fillRect(w * 0.22, 0, w * 0.12, h); g.fillRect(w * 0.66, 0, w * 0.12, h);
        }, true)),
      track: makeRibbonMaterial('track', canvasTex(128, 256, (g, w, h) => {
          g.clearRect(0, 0, w, h);
          const rut = (cx) => {
            const gr = g.createLinearGradient(cx - 18, 0, cx + 18, 0);
            gr.addColorStop(0, 'rgba(110,42,22,0)'); gr.addColorStop(0.5, 'rgba(110,42,22,0.85)'); gr.addColorStop(1, 'rgba(110,42,22,0)');
            g.fillStyle = gr; g.fillRect(cx - 18, 0, 36, h);
          };
          rut(w * 0.27); rut(w * 0.73);
          g.globalCompositeOperation = 'source-atop';
          speckle(g, w, h, 500, ['#5e2414', '#8a3a20', '#a24a2a'], 0.6, 1.6, 3);
        }, true)),
    };
    roadMats.breakaway = roadMats.track; roadMats.ramprd = roadMats.gravel; roadMats.single = makeRibbonMaterial('single', roadMats.track.map);
    roadMats.highway.map.anisotropy = 8;
    roadMats.highway.onBeforeCompile = hazeFog;
    // towns.js's streets: plain asphalt with no lines (the streets across the main road sit a hair lower, so where
    // two cross neither flickers), and under them the kerbs, grass verges and concrete footpaths
    const asphalt = canvasTex(128, 512, (g, w, h) => {
      g.fillStyle = '#343538'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 1500, ['#2c2d30', '#3e3f43', '#47484c', '#303134'], 0.5, 1.3, 11);
      g.fillStyle = 'rgba(20,20,22,0.18)'; for (let y = 40; y < h; y += 173) g.fillRect(18 + (y % 37), y, 34, 22);   // patched potholes
    }, true);
    asphalt.anisotropy = 8;
    const streetMat = (units) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, map: asphalt, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: units }); m.onBeforeCompile = hazeFog; return m; };
    roadMats.street = streetMat(-4); roadMats.streetX = streetMat(-3);
    roadMats.footpath = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      map: canvasTex(512, 512, (g, W, H) => {
        // across 13.8 m, on a plan 128 wide: footpath, verge, kerb, (asphalt, hidden under the street), kerb, verge, footpath
        const w = 128, h = 128; g.save(); g.scale(W / w, H / h);
        const band = (x0, x1, col) => { g.fillStyle = col; g.fillRect(x0, 0, x1 - x0, h); };
        band(0, w, '#343538'); band(0, 2, '#8d8b80'); band(2, 15, '#bdb9ae'); band(15, 27, '#7f8455'); band(27, 30, '#d3d0c8');
        band(98, 101, '#d3d0c8'); band(101, 113, '#7f8455'); band(113, 126, '#bdb9ae'); band(126, 128, '#8d8b80');
        g.fillStyle = 'rgba(70,70,64,0.5)'; for (let y = 0; y < h; y += 16) { g.fillRect(2, y, 13, 0.4); g.fillRect(113, y, 13, 0.4); }   // the slabs' joints
        let q = 4711; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
        for (const x0 of [2, 113]) for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.6 ? 'rgba(70,64,54,0.10)' : 'rgba(255,252,240,0.12)'; const s = 0.2 + 1.1 * r(); g.fillRect(x0 + r() * (13 - s), r() * h, s, s * 0.7); }
        for (const x0 of [15, 101]) for (let i = 0; i < 3800; i++) { const v = r(); g.strokeStyle = v < 0.45 ? 'rgba(70,78,40,0.6)' : v < 0.75 ? 'rgba(168,168,104,0.55)' : 'rgba(178,152,98,0.5)'; g.lineWidth = 0.16; const x = x0 + r() * 12, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 0.9, y - 0.3 - 1.1 * r()); g.stroke(); }   // grass, a little of it dead
        for (const x0 of [15, 101]) for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(150,104,70,0.16)'; g.beginPath(); g.ellipse(x0 + 2 + r() * 8, 8 + r() * (h - 16), 1.8 * r() + 0.6, 4 * r() + 1, 0, 0, 7); g.fill(); }
        g.restore();
      }, true) });
    roadMats.footpath.map.anisotropy = 8;
    roadMats.footpath.onBeforeCompile = hazeFog;
    setTerrainQuality(quality);
    buildVegetation(); rockMat = makeRockMaterial();
    for (const k in pendingModels) { vegGeo[k] = pendingModels[k].geo; vegMats[k] = pendingModels[k].mat; }
    buildCreekWater();
    buildLandmarks(); buildTrack();
    const mt = new THREE.DataTexture(farMaskData, NCELL, NCELL, THREE.RedFormat, THREE.UnsignedByteType);
    mt.magFilter = mt.minFilter = THREE.NearestFilter; mt.generateMipmaps = false; mt.needsUpdate = true; farU.tLoaded.value = mt;
    farJob = buildFar();
  }

  // ---- Small geometry kit: merge coloured pieces into one mesh ------------------------------
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  function piece(g, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    g = g.index ? g.toNonIndexed() : g;
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
    g.applyMatrix4(_m);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(hex);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }
  function merge(list) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const g of list) {
      if (!g.attributes.normal) g.computeVertexNormals();
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count; g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }
  function jitter(g, amt, sd) {
    const p = g.attributes.position; let k = sd;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = hash2(Math.round(x * 97) + k, Math.round((y + z) * 89)) - 0.5;
      p.setXYZ(i, x * (1 + r * amt), y * (1 + r * amt * 0.6), z * (1 + r * amt));
    }
    g.computeVertexNormals();
    return g;
  }

  // ---- Vegetation and rocks: built once, instanced per cell ---------------------------------
  const ROCK_N = 6;
  // Each shape: a lumpy ball cut by a few random planes (flat fracture faces), squashed into a boulder,
  // a slab or a block, flat-shaded, a fifth of it buried. Desert varnish darkens faces that see the sky.
  const ROCK_SHAPE = [[1.15, 0.72, 0.95], [1.35, 0.42, 1.05], [0.85, 1.0, 0.8], [1.1, 0.8, 0.9], [1.4, 0.55, 0.8], [0.95, 0.85, 1.05]];
  const ROCK_TINT = ['#c98a62', '#b97a58', '#d29a70', '#ad6e50', '#c4906c', '#b8805e'];
  function makeRock(v) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, h = (k) => hash2(v * 7919 + k, 4111);
    const cuts = [];
    for (let k = 0; k < 4 + (v % 3); k++) {
      const th = h(k * 3) * Math.PI * 2, ph = Math.acos(1 - 2 * h(k * 3 + 1));
      cuts.push([Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th), 0.55 + 0.3 * h(k * 3 + 2)]);
    }
    const sh = ROCK_SHAPE[v % ROCK_SHAPE.length], q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      q.set(p.getX(i), p.getY(i), p.getZ(i));
      q.multiplyScalar(1 + 0.16 * vnoise(q.x * 1.9 + v * 3.1, q.z * 1.9 + q.y * 1.3) + 0.06 * vnoise(q.x * 4.7 - v, q.y * 4.7 + q.z));
      for (const c of cuts) { const d = q.x * c[0] + q.y * c[1] + q.z * c[2] - c[3]; if (d > 0) { q.x -= d * c[0]; q.y -= d * c[1]; q.z -= d * c[2]; } }
      p.setXYZ(i, q.x * sh[0], q.y * sh[1], q.z * sh[2]);
    }
    g.computeBoundingBox();
    const bb = g.boundingBox; g.translate(0, -bb.min.y - (bb.max.y - bb.min.y) * 0.2, 0);
    g.computeVertexNormals();                      // not indexed: every face flat
    const n = g.attributes.normal, col = new Float32Array(p.count * 3), base = new THREE.Color(ROCK_TINT[v % ROCK_TINT.length]);
    for (let i = 0; i < p.count; i++) {
      const varnish = smooth(0.25, 0.95, n.getY(i)) * 0.32, dust = 1 - smooth(-0.1, 0.3, p.getY(i));
      const k = 1 - varnish;
      col[i * 3] = base.r * k * (1 - dust * 0.15) + dust * 0.08; col[i * 3 + 1] = base.g * k * (1 - dust * 0.25); col[i * 3 + 2] = base.b * k * (1 - dust * 0.3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingSphere(); g.userData.radius = Math.max(sh[0], sh[2]);
    return g;
  }
  /** Rock material: the photographed rock layer projected three ways in map space (no stretching on any face). */
  const rockU = { uOrigin: { value: new THREE.Vector3() } };
  function makeRockMaterial() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, terrainUniforms, rockU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uOrigin; varying vec3 vRW; varying vec3 vRN;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            mat4 rM = modelMatrix * instanceMatrix;
          #else
            mat4 rM = modelMatrix;
          #endif
          vRW = (rM * vec4(transformed, 1.0)).xyz + uOrigin; vRN = normalize(mat3(rM) * objectNormal);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2DArray tAlb; uniform float uReady; uniform float uWetAll; varying vec3 vRW; varying vec3 vRN;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          if (uReady > 0.5) {
            vec3 bw = pow(abs(normalize(vRN)), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
            vec3 tx = texture(tAlb, vec3(vRW.zy / 2.4, 1.0)).rgb, ty = texture(tAlb, vec3(vRW.xz / 2.4, 1.0)).rgb, tz = texture(tAlb, vec3(vRW.xy / 2.4, 1.0)).rgb;
            diffuseColor.rgb *= (tx * bw.x + ty * bw.y + tz * bw.z) * 2.4;
          }
          diffuseColor.rgb *= 1.0 - 0.38 * uWetAll;   // rain-dark rock`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.3, uWetAll * 0.85);');
      hazeFog(sh);
    };
    return m;
  }
  let rockMat = null;
  function buildVegetation() {
    vegMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: false });
    vegGeo = {};
    // Spinifex: a hummock of needle cones, darker at the base, straw-gold at the tips.
    {
      const parts = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + hash2(i, 3) * 0.6, r = 0.18 + hash2(i, 7) * 0.32;
        const tilt = 0.35 + r * 1.1;
        const cone = new THREE.ConeGeometry(0.09, 0.55 + hash2(i, 9) * 0.25, 4, 1, true);
        cone.translate(0, 0.28, 0);
        const g = piece(cone, i % 3 ? '#a58f4a' : '#c2a95e', Math.cos(a) * r, 0, Math.sin(a) * r, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
        parts.push(g);
      }
      parts.push(piece(new THREE.SphereGeometry(0.42, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#6f6a35', 0, 0, 0, 0, 0, 0, 1, 0.55, 1));
      vegGeo.spinifex = merge(parts);
    }
    // Wattle shrub: a low, open clump of grey-green blobs on thin stems.
    {
      const parts = [];
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3, r = 0.3 + hash2(i, 11) * 0.4;
        parts.push(piece(jitter(new THREE.IcosahedronGeometry(0.55 + hash2(i, 5) * 0.3, 1), 0.35, i), i % 2 ? '#5f6b45' : '#76804f',
          Math.cos(a) * r, 0.75 + hash2(i, 2) * 0.5, Math.sin(a) * r, 0, 0, 0, 1, 0.7, 1));
        parts.push(piece(new THREE.CylinderGeometry(0.02, 0.035, 0.8, 4), '#5a4632', Math.cos(a) * r * 0.5, 0.35, Math.sin(a) * r * 0.5, 0, 0, (hash2(i, 4) - 0.5) * 0.6));
      }
      vegGeo.shrub = merge(parts);
      vegGeo.saltbush = vegGeo.shrub;   // stand-in until the ForgeGUI saltbush is decoded
    }
    // Coastal gum: pale leaning trunk, sparse olive crown clumps.
    {
      const parts = [];
      const trunk = new THREE.CylinderGeometry(0.16, 0.3, 4.4, 7, 4);
      trunk.translate(0, 2.2, 0);
      const tp = trunk.attributes.position;
      for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + 0.05 * y * y); }
      parts.push(piece(trunk, '#d8d2c4'));
      const br = new THREE.CylinderGeometry(0.06, 0.12, 2.2, 5); br.translate(0, 1.1, 0);
      parts.push(piece(br.clone(), '#cfc7b6', 0.7, 3.4, 0.1, 0, 0, -0.75));
      parts.push(piece(br.clone(), '#cfc7b6', 0.9, 3.6, 0, 0.6, 0, 0.55));
      parts.push(piece(br, '#cfc7b6', 0.95, 3.8, -0.2, -0.7, 0, 0.3));
      const clumps = [[1.6, 5.4, 0.2, 1.3], [0.2, 5.9, 0.6, 1.1], [1.0, 5.0, -1.0, 1.0], [2.3, 4.7, -0.3, 0.9], [-0.1, 5.2, -0.7, 0.95], [1.3, 6.2, -0.2, 0.9]];
      clumps.forEach((c, i) => parts.push(piece(jitter(new THREE.IcosahedronGeometry(c[3], 1), 0.4, i + 30), i % 2 ? '#6e7a43' : '#58663a', c[0], c[1], c[2], 0, 0, 0, 1.2, 0.62, 1.2)));
      vegGeo.tree = merge(parts);
    }
    // River red gum: taller, darker crown, for the creek banks (winch anchors).
    {
      const parts = [];
      const trunk = new THREE.CylinderGeometry(0.22, 0.42, 5.5, 8, 3); trunk.translate(0, 2.75, 0);
      parts.push(piece(trunk, '#bdb3a2'));
      const clumps = [[0.6, 6.6, 0.3, 1.8], [-1.1, 6.0, 0.4, 1.5], [0.3, 7.4, -0.9, 1.5], [1.6, 6.0, -0.6, 1.4], [-0.4, 7.0, 1.2, 1.3]];
      clumps.forEach((c, i) => parts.push(piece(jitter(new THREE.IcosahedronGeometry(c[3], 1), 0.4, i + 60), i % 2 ? '#4b5a33' : '#5d6b3c', c[0], c[1], c[2], 0, 0, 0, 1.25, 0.7, 1.25)));
      vegGeo.gum = merge(parts);
    }
    // Rocks: fractured sandstone, made here so no two look alike (ROCK_N shapes, each tinted, tilted and
    // sized per instance). Dune grass below.
    vegGeo.rocks = []; for (let v = 0; v < ROCK_N; v++) vegGeo.rocks.push(makeRock(v));
    vegGeo.boulder = vegGeo.rocks[0];
    // Ground-cover tuft: a fan of thin blades, cheap enough to scatter thickly near the camera.
    {
      const parts = [];
      for (let i = 0; i < 10; i++) {
        const a = i * 0.68 + 0.3, t = 0.2 + hash2(i, 41) * 0.55;
        const blade = new THREE.ConeGeometry(0.05, 0.42 + hash2(i, 43) * 0.3, 3, 1, true); blade.translate(0, 0.22, 0);
        parts.push(piece(blade, i % 3 ? '#b59a55' : '#8c8a4c', Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06, Math.sin(a) * t, 0, -Math.cos(a) * t));
      }
      vegGeo.tuft = merge(parts);
    }
    {
      const parts = [];
      for (let i = 0; i < 12; i++) {
        const a = i * 0.52, r = hash2(i, 31) * 0.25;
        const blade = new THREE.ConeGeometry(0.03, 0.7, 3, 1, true); blade.translate(0, 0.35, 0);
        parts.push(piece(blade, i % 2 ? '#b7b06a' : '#9fa25a', Math.cos(a) * r, 0, Math.sin(a) * r, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4));
      }
      vegGeo.duneGrass = merge(parts);
    }
  }

  function buildCreekWater() {
    const segs = 512, half = 22;
    const pos = new Float32Array((segs + 1) * 2 * 3), uv = new Float32Array((segs + 1) * 2 * 2), idx = [];
    for (let i = 0; i <= segs; i++) {
      const z = -HALF + (i / segs) * HALF * 2, cx = creekX(z);
      pos.set([cx - half, CREEK_WATER, z, cx + half, CREEK_WATER, z], i * 6);
      uv.set([0, z / 9, half * 2 / 9, z / 9], i * 4);     // ripple normals at about 9 m a repeat
      if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    // tannin-stained creek water: dark tea-green body, glossy, the sky map gives it its reflections
    waterMat = new THREE.MeshStandardMaterial({ color: '#2a3322', roughness: 0.14, metalness: 0.0, transparent: true, opacity: 0.86, envMapIntensity: 0.42 });
    waterMat.onBeforeCompile = hazeFog;
    const mesh = new THREE.Mesh(g, waterMat); mesh.name = 'creek'; mesh.renderOrder = 2;
    root.add(mesh);
  }
  let waterMat = null;
  /** Gives the creek a scrolling ripple normal map (the game owns the clock that scrolls it). */
  function setWaterNormals(tex) {
    if (!waterMat || !tex) return;
    waterMat.normalMap = tex; waterMat.normalScale = new THREE.Vector2(0.45, 0.45); waterMat.needsUpdate = true;
  }
  function setWaterEnv(tex) { if (waterMat) { waterMat.envMap = tex; waterMat.needsUpdate = true; } }

  // ---- Hand-placed landmarks: roadhouse, workshop bay, sign, camp, discoveries ---------------
  const landmarks = {};
  function corrugatedTex(base, rust) {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) {
        const gr = g.createLinearGradient(x, 0, x + 8, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0.18)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)');
        g.fillStyle = gr; g.fillRect(x, 0, 8, h);
      }
      for (let i = 0; i < 26; i++) {
        const x = (hash2(i, 1) * w) | 0, len = 30 + hash2(i, 2) * 120;
        const gr = g.createLinearGradient(0, 0, 0, len);
        gr.addColorStop(0, rust); gr.addColorStop(1, 'rgba(120,50,20,0)');
        g.fillStyle = gr; g.fillRect(x, hash2(i, 3) * 60, 3 + hash2(i, 4) * 6, len);
      }
    }, true);
  }
  function signTex(lines, bg, fg) {
    return canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((l, i) => { g.font = `bold ${l[1]}px Arial, Helvetica, sans-serif`; g.fillText(l[0], w / 2, l[2]); });
    });
  }
  // Comp boards in the world: a canvas each, redrawn when a result goes up (index.html calls drawCompBoard)
  const compBoards = {};
  /** A results board of its own: { canvas (1024 by 640 or so), tex, title, sub }. Its owner hangs tex on something. */
  function addCompBoard(id, title, sub) { const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; compBoards[id] = { canvas: c, tex, title, sub }; drawCompBoard(id, []); return tex; }
  /** Redraws comp id's board: rows = [{ rank, name, rig, score, me }], best first. Only the top nine fit. */
  function drawCompBoard(id, rows) {
    const b = compBoards[id]; if (!b) return;
    const g = b.canvas.getContext('2d'), w = b.canvas.width, h = b.canvas.height;
    g.fillStyle = '#16181b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e0562a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#f2e6c8'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = 'bold 62px Arial, Helvetica, sans-serif'; g.fillText(b.title, w / 2, 62);
    g.fillStyle = '#e8a64a'; g.font = 'bold 24px Arial, Helvetica, sans-serif'; g.fillText(b.sub || 'LINE TO LIP  .  BEST RUN EACH', w / 2, 112);
    g.textAlign = 'left'; g.font = 'bold 34px Arial, Helvetica, sans-serif';
    rows.slice(0, 9).forEach((r, i) => {
      const y = 166 + i * 49;
      if (r.me) { g.fillStyle = 'rgba(224,86,42,0.28)'; g.fillRect(24, y - 23, w - 48, 46); }
      g.fillStyle = r.me ? '#ffd9a0' : '#e8e2d2';
      g.fillText(String(r.rank), 44, y); g.fillText(r.name, 100, y);
      g.fillStyle = r.me ? '#ffd9a0' : '#9aa3a8'; g.font = '26px Arial, Helvetica, sans-serif'; g.fillText(r.rig.length > 30 ? r.rig.slice(0, 29) + '…' : r.rig, 300, y);
      g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.fillStyle = r.me ? '#ffd9a0' : '#f2e6c8'; g.textAlign = 'right'; g.fillText(r.score, w - 44, y); g.textAlign = 'left';
    });
    if (!rows.length) { g.textAlign = 'center'; g.fillStyle = '#9aa3a8'; g.fillText('No runs yet', w / 2, h / 2); }
    g.textAlign = 'center'; g.fillStyle = '#6f777c'; g.font = '20px Arial, Helvetica, sans-serif'; g.fillText("locals' times are simulated", w / 2, h - 34);
    b.tex.needsUpdate = true;
  }
  function addCollider(x, z, r, kind) { const c = { x, z, r, kind }; landmarkColliders.push(c); if (kind === 'tree') anchors.push(c); return c; }

  function buildLandmarks() {
    const rh = PLACES.roadhouse, y0 = padH.roadhouse;
    const grp = new THREE.Group(); grp.name = 'roadhouse'; root.add(grp);
    const ironRed = new THREE.MeshStandardMaterial({ map: corrugatedTex('#9b4a32', 'rgba(110,45,20,0.55)'), roughness: 0.7, metalness: 0.35 });
    const ironCream = new THREE.MeshStandardMaterial({ map: corrugatedTex('#d9cdb0', 'rgba(140,70,30,0.45)'), roughness: 0.65, metalness: 0.3 });
    const roofMat = new THREE.MeshStandardMaterial({ map: corrugatedTex('#9ea3a3', 'rgba(120,60,30,0.5)'), roughness: 0.5, metalness: 0.6 });
    ironRed.map.repeat.set(3, 1); ironCream.map.repeat.set(4, 1); roofMat.map.repeat.set(1, 4);
    const timber = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: 0.6 });
    const steel = new THREE.MeshStandardMaterial({ color: '#8b9094', roughness: 0.4, metalness: 0.8 });
    const yellow = new THREE.MeshStandardMaterial({ color: '#d4a63a', roughness: 0.5, metalness: 0.2 });
    const concrete = new THREE.MeshStandardMaterial({ color: '#a49a8c', roughness: 0.95 });
    const box = (w, h, d, mat, x, y, z, ry = 0, parent = grp) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry;
      m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
    };
    grp.position.set(rh.x, y0, rh.z);
    // Shop building (cream) with a verandah facing the highway (-x)
    box(12, 4, 9, ironCream, 6, 2, -8);
    box(13, 0.3, 10.5, roofMat, 6, 4.3, -8);
    box(3, 0.15, 11, roofMat, -1.4, 3.3, -8, 0).rotation.z = 0.12;
    for (let k = 0; k < 4; k++) box(0.18, 3.2, 0.18, timber, -2.6, 1.6, -12.5 + k * 3);
    box(0.1, 2.2, 1.6, dark, -0.02, 1.1, -9);            // door
    box(0.1, 1.4, 3.4, dark, -0.02, 1.9, -5.4);          // window
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6), new THREE.MeshStandardMaterial({
      map: signTex([['ROADHOUSE', 92, 92], ['FUEL  .  FOOD  .  MECHANIC', 46, 186]], '#f1e6c8', '#8e2f1c'), roughness: 0.8 }));
    sign.position.set(-0.08, 5.2, -8); sign.rotation.y = -Math.PI / 2; grp.add(sign);
    box(0.2, 1.2, 0.2, timber, -0.1, 4.6, -10.8); box(0.2, 1.2, 0.2, timber, -0.1, 4.6, -5.2);
    // Workshop shed (rust red), open bay facing -x, at the bay trigger
    const bay = PLACES.bay, bx = bay.x - rh.x, bz = bay.z - rh.z;
    const shed = new THREE.Group(); shed.position.set(bx + 3, 0, bz); grp.add(shed);
    box(0.2, 5, 10, ironRed, 5, 2.5, 0, 0, shed);          // back wall
    box(10, 5, 0.2, ironRed, 0, 2.5, -5, 0, shed);         // side walls
    box(10, 5, 0.2, ironRed, 0, 2.5, 5, 0, shed);
    box(0.2, 1.2, 10, ironRed, -5, 4.4, 0, 0, shed);       // header over the open door
    box(10.8, 0.25, 11, roofMat, 0, 5.15, 0, 0, shed);
    box(10, 0.06, 10, concrete, 0, 0.03, 0, 0, shed); floors.push({ x: bay.x + 3, z: bay.z, hw: 5, hd: 5, top: y0 + 0.06 });
    // 2-post hoist, workbench, engine hoist, tyre stack, drums, tool board
    box(0.35, 4, 0.35, yellow, 0, 2, -2.6, 0, shed); box(0.35, 4, 0.35, yellow, 0, 2, 2.6, 0, shed);
    box(0.25, 0.25, 5.4, yellow, 0, 3.9, 0, 0, shed);
    box(1, 0.9, 3.2, timber, 4.2, 0.45, -2.8, 0, shed); box(1.05, 0.08, 3.3, steel, 4.2, 0.92, -2.8, 0, shed);
    box(0.05, 1.4, 2.6, new THREE.MeshStandardMaterial({ color: '#3a3f44', roughness: 0.7 }), 4.85, 1.9, -2.8, 0, shed);
    for (let k = 0; k < 7; k++) box(0.06, 0.32, 0.05, k % 2 ? steel : dark, 4.8, 1.6 + (k % 3) * 0.35, -3.8 + k * 0.33, 0, shed);
    const ehoist = new THREE.Group(); ehoist.position.set(2.6, 0, 3.2); shed.add(ehoist);
    box(0.14, 2.6, 0.14, steel, 0, 1.3, 0, 0, ehoist).rotation.z = 0.05;
    box(1.8, 0.14, 0.14, steel, -0.8, 2.6, 0, 0, ehoist);
    box(1.2, 0.1, 0.1, steel, 0, 0.1, 0, 0, ehoist);
    landmarks.engineHoist = ehoist;
    for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.13, 8, 16), dark); t.rotation.x = Math.PI / 2; t.position.set(3.9, 0.13 + k * 0.26, 3.6); shed.add(t); }
    for (let k = 0; k < 3; k++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), k ? ironRed : steel); d.position.set(4.3, 0.45, 1.2 - k * 0.7); shed.add(d); }
    landmarks.shed = shed;
    // Fuel bowsers and the air hose
    const bw = PLACES.bowser;
    for (let k = 0; k < 2; k++) {
      const b = new THREE.Group(); b.position.set(bw.x - rh.x, 0, bw.z - rh.z + (k ? 4 : -4)); grp.add(b);
      box(0.7, 1.9, 0.5, new THREE.MeshStandardMaterial({ color: k ? '#b0392a' : '#2e6b4f', roughness: 0.5, metalness: 0.2 }), 0, 0.95, 0, 0, b);
      box(0.72, 0.5, 0.52, new THREE.MeshStandardMaterial({ color: '#e8e2d2', roughness: 0.4 }), 0, 1.55, 0, 0, b);
      box(0.08, 0.6, 0.08, dark, -0.4, 0.9, 0.15, 0, b);
    }
    box(2.4, 0.25, 12, concrete, bw.x - rh.x, 0.12, bw.z - rh.z); floors.push({ x: bw.x, z: bw.z, hw: 1.2, hd: 6, top: y0 + 0.245 });
    box(5, 0.15, 14, roofMat, bw.x - rh.x, 5, bw.z - rh.z);
    box(0.25, 5, 0.25, steel, bw.x - rh.x, 2.5, bw.z - rh.z - 6.5); box(0.25, 5, 0.25, steel, bw.x - rh.x, 2.5, bw.z - rh.z + 6.5);
    addCollider(bw.x, bw.z - 4, 0.6, 'bowser'); addCollider(bw.x, bw.z + 4, 0.6, 'bowser');
    for (let k = 0; k < 4; k++) addCollider(rh.x + 6 + (k - 1.5) * 3.6, rh.z - 8, 3.2, 'building');
    addCollider(rh.x + 6, rh.z - 4, 3.2, 'building'); addCollider(rh.x + 6, rh.z - 12, 3.2, 'building');
    // shed walls as a ring of colliders (sides and back), leaving the bay door open
    for (let k = -4; k <= 4; k += 2) { addCollider(bay.x + 3 + k, bay.z - 5.2, 0.6, 'wall'); addCollider(bay.x + 3 + k, bay.z + 5.2, 0.6, 'wall'); addCollider(bay.x + 8.2, bay.z + k, 0.6, 'wall'); }
    addCollider(bay.x + 3, bay.z - 2.6, 0.3, 'post'); addCollider(bay.x + 3, bay.z + 2.6, 0.3, 'post');

    // The beach-track sign
    {
      const s = PLACES.sign, y = sample(s.x, s.z).h;
      const g = new THREE.Group(); g.position.set(s.x, y, s.z); g.rotation.y = -0.35; root.add(g);
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.06), [dark, dark, dark, dark,
        new THREE.MeshStandardMaterial({ map: signTex([['BEACH TRACK', 74, 70], ['4WD ONLY', 64, 140], ['AIR DOWN  18 PSI', 46, 208]], '#e9c341', '#1d1d1d'), roughness: 0.7 }), dark]);
      board.position.y = 1.9; board.rotation.y = Math.PI / 2 + 0.6; board.castShadow = true; g.add(board);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), steel); post.position.y = 0.8; g.add(post);
    }
    // The Breakaway: trailhead sign, marker posts up the climb, the summit cairn with its logbook tin
    {
      const bw = ROAD.breakaway, s = PLACES.bwSign, y = sample(s.x, s.z).h;
      const g = new THREE.Group(); g.position.set(s.x, y, s.z); g.rotation.y = 0.5; root.add(g);
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 0.07), [dark, dark, dark, dark,
        new THREE.MeshStandardMaterial({ map: signTex([['THE BREAKAWAY', 66, 62], ['4WD TRACK  .  DIFFICULT', 40, 124], ['LOW RANGE ONLY', 44, 178], ['NO TRAILERS  .  NO CARAVANS', 32, 230]], '#5b3a22', '#f1e3c2'), roughness: 0.75 }), dark]);
      board.position.y = 1.95; board.rotation.y = Math.PI / 2 + 0.35; board.castShadow = true; g.add(board);
      for (const px of [-1.1, 1.1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 6), timber); post.position.set(0, 0.7, px * 0.35); g.add(post); }
      addCollider(s.x, s.z, 0.5, 'post');
      // marker posts on the outside of the climb, so you can see the line from below
      const a0 = bw.sec.traverse[0] - 10, a1 = bw.sec.steps[1] + 20, pts = [];
      for (let a = a0; a < a1; a += 16) pts.push(roadPoint(bw, a, 2.9));   // + is left: the drop side on the traverse
      const postM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.05, 1.1, 6).translate(0, 0.55, 0), steel, pts.length);
      const capM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.18, 0.11).translate(0, 1.12, 0), new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5, emissive: '#3a2a00' }), pts.length);
      pts.forEach((p, k) => { _m.makeTranslation(p[0], sample(p[0], p[1]).h - 0.05, p[1]); postM.setMatrixAt(k, _m); capM.setMatrixAt(k, _m); });
      for (const im of [postM, capM]) { im.castShadow = true; im.computeBoundingSphere(); root.add(im); }
      // the summit cairn, a tin with the logbook on top
      const t = PLACES.bwTop, ty = sample(t.x, t.z).h;
      const cairn = new THREE.Group(); cairn.position.set(t.x, ty, t.z); root.add(cairn); landmarks.bwCairn = cairn;
      const cstone = new THREE.MeshStandardMaterial({ color: '#8e4329', roughness: 1, flatShading: true });
      for (let k = 0; k < 11; k++) {
        const r = 0.55 - k * 0.04, st = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), cstone);
        st.position.set(Math.sin(k * 2.4) * 0.12, 0.25 + k * 0.17, Math.cos(k * 2.4) * 0.12); st.scale.y = 0.62; st.rotation.y = k; st.castShadow = true; cairn.add(st);
      }
      const tin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.16), new THREE.MeshStandardMaterial({ color: '#4c5a2c', roughness: 0.6, metalness: 0.5 }));
      tin.position.set(0, 2.2, 0); tin.castShadow = true; cairn.add(tin);
      addCollider(t.x, t.z, 0.9, 'rock');
    }
    // Beer Hill: the gate and banner over the start line, the start box, pennant pegs up both sides of
    // the lane, chequered flags on the lip, the board and a gazebo at the pits, and a sign off the track.
    // Groups face up the hill: their x is across the lane, their z is up it.
    {
      const B = BEER_HILL, bfire = new THREE.MeshStandardMaterial({ color: '#e0562a', roughness: 0.6 });
      const put = (obj, u, v, rotY = 0) => { const p = bhAt(u, v); obj.position.set(p.x, sample(p.x, p.z).h, p.z); obj.rotation.y = B.yaw + rotY; root.add(obj); return obj; };
      const shadows = g => { g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; };
      // the start gate: two poles and a banner over the line
      const gate = new THREE.Group();
      for (const sv of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.4, 8), steel); pole.position.set(sv * 7.6, 3.2, 0); gate.add(pole);
        const p = bhAt(0, sv * 7.6); addCollider(p.x, p.z, 0.25, 'post');
      }
      const bannerTex = canvasTex(1024, 128, (g, w, h) => {
        g.fillStyle = '#1b1d20'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#e0562a'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#f2e6c8'; g.font = 'bold 78px Arial, Helvetica, sans-serif'; g.fillText('BEER  HILL', w * 0.36, h / 2 + 3);
        g.fillStyle = '#e8a64a'; g.font = 'bold 30px Arial, Helvetica, sans-serif'; g.fillText('CLOCK STARTS HERE', w * 0.8, h / 2 + 2);
      });
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 1.9), new THREE.MeshStandardMaterial({ map: bannerTex, side: THREE.DoubleSide, roughness: 0.85 }));
      banner.position.y = 5.3; banner.rotation.y = Math.PI; gate.add(banner);   // reads from the run-up
      put(shadows(gate), 0, 0);
      // the start box: four yellow-capped posts at the foot of the run-up
      const capMat = new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5, emissive: '#3a2a00' });
      for (const du of [-4, 4]) for (const sv of [-1, 1]) {
        const post = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.0, 6), steel); shaft.position.y = 0.5; post.add(shaft);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 0.13), capMat); cap.position.y = 1.05; post.add(cap);
        put(shadows(post), -B.runUp + du, sv * 4.5);
      }
      // pegs up both sides of the lane, each with a pennant
      const pegs = [];
      for (let u = -B.runUp + 8; u <= B.len + B.finish + 4; u += 9) for (const sv of [-1, 1]) pegs.push(bhAt(u, sv * B.lane));
      const pegM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.035, 1.5, 5).translate(0, 0.75, 0), timber, pegs.length);
      const flagG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.48, 0), new THREE.Vector3(0, 1.12, 0), new THREE.Vector3(0.55, 1.3, 0.05)]);
      flagG.computeVertexNormals();
      const flagM = new THREE.InstancedMesh(flagG, new THREE.MeshStandardMaterial({ color: '#e0562a', side: THREE.DoubleSide, roughness: 0.8 }), pegs.length);
      pegs.forEach((p, k) => { _q.setFromAxisAngle(_v.set(0, 1, 0), B.yaw + 2.4 + 0.3 * Math.sin(k * 1.7)); _m.compose(_s.set(p.x, sample(p.x, p.z).h - 0.05, p.z), _q, _v.set(1, 1, 1)); pegM.setMatrixAt(k, _m); flagM.setMatrixAt(k, _m); });
      for (const im of [pegM, flagM]) { im.castShadow = true; im.computeBoundingSphere(); root.add(im); }
      // the lip: chequered flags either side of the finish line
      const chequer = canvasTex(128, 96, (g, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f0'; g.fillRect(i * 16, j * 16, 16, 16); } });
      for (const sv of [-1, 1]) {
        const f = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.4, 6), steel); pole.position.y = 1.7; f.add(pole);
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.95), new THREE.MeshStandardMaterial({ map: chequer, side: THREE.DoubleSide, roughness: 0.8 }));
        cloth.position.set(sv * 0.68, 2.9, 0); cloth.rotation.y = sv * 0.25; f.add(cloth);
        put(shadows(f), B.len + B.finish, sv * 6.5);
        const p = bhAt(B.len + B.finish, sv * 6.5); addCollider(p.x, p.z, 0.2, 'post');
      }
      // the pits: the board, a gazebo, chairs and an esky
      const pits = new THREE.Group(); put(pits, -22, 36, -Math.PI / 2);   // facing the lane
      const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 640;
      const boardTex = new THREE.CanvasTexture(bc); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 4;
      compBoards.beerHill = { canvas: bc, tex: boardTex, title: 'BEER HILL' };
      drawCompBoard('beerHill', []);
      const board = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 0.08), [dark, dark, dark, dark, new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.8 }), dark]);
      board.position.set(-3.5, 2.3, 4.5); board.rotation.y = -0.35; pits.add(board);
      for (const sx of [-1.9, 1.9]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), timber); leg.position.set(-3.5 + sx * Math.cos(0.35), 0.55, 4.5 + sx * Math.sin(0.35)); pits.add(leg); }
      const canopy = new THREE.MeshStandardMaterial({ color: '#c8402a', roughness: 0.85, side: THREE.DoubleSide });
      for (const [gx, gz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 6), steel); leg.position.set(gx + 2.5, 1.15, gz - 2); pits.add(leg); }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.25, 0.8, 4, 1, true), canopy); roof.position.set(2.5, 2.7, -2); roof.rotation.y = Math.PI / 4; pits.add(roof);
      const valance = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 3.1), canopy); valance.position.set(2.5, 2.25, -2); pits.add(valance);
      const fab = new THREE.MeshStandardMaterial({ color: '#2b4f6e', roughness: 0.85 });
      for (let k = 0; k < 4; k++) {
        const ch = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.5), fab); seat.position.y = 0.45; ch.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.05), fab); back.position.set(0, 0.75, -0.25); back.rotation.x = -0.15; ch.add(back);
        for (const lx of [-0.25, 0.25]) for (const lz of [-0.22, 0.22]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 4), steel); l.position.set(lx, 0.22, lz); ch.add(l); }
        ch.position.set(1.2 + k * 0.85, 0, -3.2 + (k % 2) * 0.3); ch.rotation.y = 0.1 * k; pits.add(ch);   // facing the lane
      }
      const esky = new THREE.Group();
      const eb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.45), new THREE.MeshStandardMaterial({ color: '#eef0ec', roughness: 0.5 })); eb.position.y = 0.21; esky.add(eb);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.48), bfire); lid.position.y = 0.46; esky.add(lid);
      esky.position.set(2.6, 0, -1.4); pits.add(esky);
      shadows(pits);
      for (const [gx, gz] of [[1, -3.5], [4, -3.5], [1, -0.5], [4, -0.5]]) { const w = pits.localToWorld(_v.set(gx, 0, gz)); addCollider(w.x, w.z, 0.12, 'post'); }
      { const w = pits.localToWorld(_v.set(-3.5, 0, 4.5)); addCollider(w.x, w.z, 1.2, 'post'); }
      // the sign off the beach track
      const sg = new THREE.Group(), sp = PLACES.bhSign;
      const sboard = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 0.07), [dark, dark, dark, dark,
        new THREE.MeshStandardMaterial({ map: signTex([['BEER HILL', 74, 66], ['SAND HILL CLIMB', 40, 128], ['AIR DOWN  .  4WD  .  ONE AT A TIME', 28, 180], ['STOP IN THE BOX TO START THE CLOCK', 26, 224]], '#1f3b5a', '#f1e3c2'), roughness: 0.75 }), dark]);
      sboard.position.y = 1.95; sboard.rotation.y = Math.PI; sg.add(sboard);   // faces the track
      for (const px of [-1.1, 1.1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 6), timber); post.position.set(px, 0.7, 0); sg.add(post); }
      put(shadows(sg), -59, 11, 0.25); addCollider(sp.x, sp.z, 0.5, 'post');
    }
    // Camp: the hidden beach's old fire ring and logs
    {
      const c = PLACES.camp, y = sample(c.x, c.z).h;
      const g = new THREE.Group(); g.position.set(c.x, y, c.z); root.add(g); landmarks.camp = g;
      const stone = new THREE.MeshStandardMaterial({ color: '#7d6a5a', roughness: 0.95 });
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * Math.PI * 2, s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), stone);
        s.position.set(Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6); g.add(s);
      }
      const logs = new THREE.Group(); g.add(logs);
      for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6), timber); l.rotation.z = Math.PI / 2; l.rotation.y = k * 1.05; l.position.y = 0.1; logs.add(l); }
      // the swag, chairs and fire are the game's camp kit (index.html), pitched here or anywhere you camp
    }
    // Discoveries
    {
      const hut = DISCOVERIES[0], y = sample(hut.x, hut.z).h;
      const g = new THREE.Group(); g.position.set(hut.x, y, hut.z); g.rotation.y = 0.4; root.add(g);
      const stoneMat = new THREE.MeshStandardMaterial({ color: '#a47d5e', roughness: 1 });
      const walls = [[0, 0, -3, 7, 1.8], [0, 0, 3, 7, 1.2], [-3.5, 0, 0, 0.5, 2.4, 6], [3.5, 0, 0, 0.5, 0.9, 6]];
      walls.forEach(w => { const m = new THREE.Mesh(new THREE.BoxGeometry(w[5] ? w[3] : w[3], w[4], w[5] || 0.5), stoneMat); m.position.set(w[0], w[4] / 2, w[2]); m.castShadow = true; g.add(m); });
      const chim = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.6, 1), stoneMat); chim.position.set(-3.5, 1.8, 0); g.add(chim);
      addCollider(hut.x, hut.z, 4.2, 'building');
      const bo = DISCOVERIES[2], by = sample(bo.x, bo.z).h;
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 4.2, 16, 1), new THREE.MeshStandardMaterial({ color: '#6a3a22', roughness: 0.9, metalness: 0.4 }));
      boiler.rotation.z = Math.PI / 2; boiler.rotation.y = 0.5; boiler.position.set(bo.x, by + 0.6, bo.z); boiler.castShadow = true; root.add(boiler);
      addCollider(bo.x, bo.z, 2.2, 'building');
      const lk = DISCOVERIES[1], ly = sample(lk.x, lk.z).h;
      const cairn = new THREE.Group(); cairn.position.set(lk.x, ly, lk.z); root.add(cairn);
      for (let k = 0; k < 7; k++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 - k * 0.04, 0), new THREE.MeshStandardMaterial({ color: '#9c4a2c', roughness: 1 })); s.position.set((k % 2) * 0.1, 0.3 + k * 0.42, 0); cairn.add(s); }
      addCollider(lk.x, lk.z, 0.8, 'rock');
    }
    // Winch anchors: hand-placed trees beside every sand pocket and through the dunes
    const tr = ROAD.track;
    const anchorPts = [];
    for (const p of POCKETS) anchorPts.push([p.x + 6, p.z + 19], [p.x - 18, p.z - 16]);
    { // on the Breakaway: above the traverse and at the head of the Steps, where a winch can reach
      const bw = ROAD.breakaway, tv = bw.sec.traverse, st = bw.sec.steps;
      anchorPts.push(roadPoint(bw, (tv[0] + tv[1]) / 2 + 22, -7), roadPoint(bw, tv[1] - 6, -7.5), roadPoint(bw, st[1] + 14, 5), roadPoint(bw, st[1] + 16, -5.5));
    }
    for (let a = 1000; a < tr.length; a += 70) {
      const i = Math.min(tr.x.length - 2, Math.floor(indexAtAlong(tr, a)));
      const dx = tr.x[i + 1] - tr.x[i], dz = tr.z[i + 1] - tr.z[i], l = Math.hypot(dx, dz) || 1;
      const side = (a / 70) % 2 < 1 ? 1 : -1, off = 14 + (a % 9);
      anchorPts.push([tr.x[i] - dz / l * off * side, tr.z[i] + dx / l * off * side]);
    }
    const geo = vegGeo.tree, im = new THREE.InstancedMesh(geo, vegMats.tree || vegMat, anchorPts.length); im.castShadow = true; im.userData.kind = 'tree';
    anchorPts.forEach((p, k) => {
      const y = sample(p[0], p[1]).h;
      _e.set(0, k * 1.7, 0); _q.setFromEuler(_e); _m.compose(_v.set(p[0], y - 0.1, p[1]), _q, _s.set(1.15, 1.15, 1.15));
      im.setMatrixAt(k, _m); addCollider(p[0], p[1], 0.4, 'tree');
    });
    im.computeBoundingSphere(); root.add(im);
  }
  function indexAtAlong(road, a) {
    let lo = 0, hi = road.along.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (road.along[mid] < a) lo = mid; else hi = mid; }
    return lo;
  }
  /** True when (x, z) is within margin metres of any road's running surface. */
  function onRoadway(x, z, margin) {
    const rs = nearRoads(x, z);
    for (let r = 0; r < ROADS.length; r++) if (rs[r].d < ROADS[r].width / 2 + ROADS[r].shoulder + margin) return true;
    return false;
  }
  /** A point beside a road: along metres in, off metres to the left (+) or right (-) of the centreline. */
  function roadPoint(road, along, off) {
    const i = Math.min(road.x.length - 2, indexAtAlong(road, along));
    const t = clamp((along - road.along[i]) / Math.max(1e-6, road.along[i + 1] - road.along[i]), 0, 1);
    const dx = road.x[i + 1] - road.x[i], dz = road.z[i + 1] - road.z[i], l = Math.hypot(dx, dz) || 1;
    return [lerp(road.x[i], road.x[i + 1], t) - dz / l * off, lerp(road.z[i], road.z[i + 1], t) + dx / l * off];
  }
  // The Breakaway's rocks: flat slabs bedded in the wheel tracks on the traverse and the Steps, so
  // you pick a line and crawl a wheel up over them ([x, y, z, scale, shape, yaw, tilt x, tilt z]).
  const BW_ROCKS = [];
  {
    const bw = ROAD.breakaway, a0 = bw.sec.traverse[0] + 14, a1 = bw.sec.steps[1] - 4;
    for (let a = a0, k = 0; a < a1; a += 6.5 + 3 * hash2(k, 401), k++) {
      const side = hash2(k, 403) < 0.5 ? 1 : -1, off = side * (0.7 + 0.5 * hash2(k, 405));
      const [x, z] = roadPoint(bw, a, off);
      BW_ROCKS.push([x, 0, z, 0.36 + 0.14 * hash2(k, 407), hash2(k, 409) < 0.5 ? 1 : 4, hash2(k, 411) * 6.283, (hash2(k, 413) - 0.5) * 0.25, (hash2(k, 415) - 0.5) * 0.25]);
    }
  }

  // ---- Haze: distant ground keeps some of its colour, so ridgelines stand against the sky --------
  // three.js fog washes everything to the fog colour by fogFar. Ground, roads and water cap it at
  // uHazeCap there, then thicken slowly out to uHazeFar (aerial perspective), so the far country and
  // the ranges show as pale shapes on the horizon instead of a wall of fog.
  const hazeU = { uHazeCap: { value: 0.72 }, uHazeFar: { value: 9000 } };
  const HAZE_FOG = `#ifdef USE_FOG
      float fogFactor = min(smoothstep(fogNear, fogFar, vFogDepth), uHazeCap) + (1.0 - uHazeCap) * 0.8 * smoothstep(fogFar, uHazeFar, vFogDepth);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
    #endif`;
  function hazeFog(sh) {
    Object.assign(sh.uniforms, hazeU);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uHazeCap; uniform float uHazeFar;')
      .replace('#include <fog_fragment>', HAZE_FOG);
  }
  /** Rain on the ground (0 dry .. 1 soaked): darkens and glosses the terrain, the tracks and the bitumen. */
  function setWet(w) {
    w = Math.max(0, Math.min(1, w));
    if (Math.abs(terrainUniforms.uWetAll.value - w) < 0.002) return;
    terrainUniforms.uWetAll.value = w;
    if (roadMats) { roadMats.highway.roughness = 0.9 - 0.72 * w; roadMats.highway.color.setScalar(1 - 0.35 * w); }
  }
  /** Haze settings: cap (0..1) is how washed out ground is at the fog's far distance. */
  function setHaze(cap, far) { hazeU.uHazeCap.value = cap; if (far) hazeU.uHazeFar.value = far; }

  // ---- The far country: one coarse mesh out to the horizon -----------------------------------------
  // 32 m squares over the map, then squares that grow 1.25x a step out to about 9 km. A 16 x 16 mask
  // of loaded cells (one texel a cell) discards it wherever a streamed cell is drawn, so the two never
  // fight; while a cell is still being built the far mesh stands in for it, so there are no holes.
  let farMesh = null, farJob = null, maskKey = '';
  const farMaskData = new Uint8Array(NCELL * NCELL);
  const farU = { tLoaded: { value: null }, uFarTint: { value: new THREE.Vector3(0.36, 0.33, 0.32) }, uHalf: { value: HALF } };
  function farCoords() {
    const inner = [], outer = [];
    for (let k = 0; k <= 128; k++) inner.push(-HALF + k * (2 * HALF / 128));
    for (let x = HALF, st = 40; x < 8500; st *= 1.25) { x += st; outer.push(x); }
    return [...outer.map(v => -v).reverse(), ...inner, ...outer];
  }
  function makeFarMaterial() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, farU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFarXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFarXZ = position.xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFarXZ; uniform sampler2D tLoaded; uniform vec3 uFarTint; uniform float uHalf;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          vec2 cuv = (vFarXZ + uHalf) / (2.0 * uHalf);
          if (cuv.x > 0.0 && cuv.y > 0.0 && cuv.x < 1.0 && cuv.y < 1.0 && texture2D(tLoaded, cuv).r > 0.5) discard;`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= uFarTint;');
      hazeFog(sh);
    };
    return m;
  }
  function* buildFar() {
    const xs = farCoords(), n = xs.length, pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), tmp = [0, 0, 0];
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = xs[i], z = xs[j], sm = sample(x, z), k = (j * n + i) * 3;
        const wet = sm.water > sm.h + 0.06;
        pos[k] = x; pos[k + 1] = wet ? Math.min(sm.h, sm.water - 0.8) : sm.h; pos[k + 2] = z;
        colorAt(x, z, sm.h, 0, tmp); col[k] = tmp[0]; col[k + 1] = tmp[1]; col[k + 2] = tmp[2];
      }
      if (j % 6 === 5) yield;
    }
    const idx = new Uint32Array((n - 1) * (n - 1) * 6);
    let o = 0;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const v = j * n + i; idx[o++] = v; idx[o++] = v + n; idx[o++] = v + 1; idx[o++] = v + 1; idx[o++] = v + n; idx[o++] = v + n + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); g.computeBoundingSphere();
    farMesh = new THREE.Mesh(g, makeFarMaterial()); farMesh.name = 'farCountry'; farMesh.frustumCulled = false; farMesh.renderOrder = -1;
    root.add(farMesh); stats.far = n * n;
  }
  /** Marks which cells are drawn, for the far mesh's mask. */
  function updateFarMask() {
    let key = '';
    for (const [k] of cells) key += k + ',';
    if (key === maskKey) return;
    maskKey = key; farMaskData.fill(0);
    for (const [, c] of cells) farMaskData[c.j * NCELL + c.i] = 255;
    farU.tLoaded.value.needsUpdate = true;
  }

  /** True when every streamed cell under the rectangle (hero frame) is drawn, so nothing beneath it can show. */
  function isCovered(x0, z0, x1, z1) {
    if (x0 < -HALF || z0 < -HALF || x1 > HALF || z1 > HALF) return false;
    const i0 = Math.floor((x0 + HALF) / CELL), j0 = Math.floor((z0 + HALF) / CELL);
    const i1 = Math.min(NCELL - 1, Math.ceil((x1 + HALF) / CELL) - 1), j1 = Math.min(NCELL - 1, Math.ceil((z1 + HALF) / CELL) - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!farMaskData[j * NCELL + i]) return false;
    return true;
  }

  // ---- Streaming -----------------------------------------------------------------------------
  const LOD_SEG = [64, 32, 16];
  function cellKey(i, j) { return i * 100 + j; }
  function lodFor(dist) { return dist < quality.lod0 ? 0 : dist < quality.lod1 ? 1 : 2; }

  function update(px, pz, budgetMs) {
    const R = quality.view;
    const ci = Math.floor((px + HALF) / CELL), cj = Math.floor((pz + HALF) / CELL);
    const span = Math.ceil(R / CELL) + 1;
    const want = new Set();
    for (let i = ci - span; i <= ci + span; i++) for (let j = cj - span; j <= cj + span; j++) {
      if (i < 0 || j < 0 || i >= NCELL || j >= NCELL) continue;
      const cx = -HALF + (i + 0.5) * CELL, cz = -HALF + (j + 0.5) * CELL;
      const d = Math.max(0, Math.hypot(cx - px, cz - pz) - CELL * 0.7);
      if (d > R) continue;
      const key = cellKey(i, j), lod = lodFor(d), veg = d < quality.vegDist;
      want.add(key);
      const c = cells.get(key);
      if (!c || ((c.lod !== lod || c.veg !== veg) && !c.pending)) {
        if (!queue.some(q => q.key === key)) queue.push({ key, i, j, lod, veg, d });
        else { const q = queue.find(q => q.key === key); q.lod = lod; q.veg = veg; q.d = d; }
      }
    }
    for (const [key, c] of cells) if (!want.has(key)) { disposeCell(c); cells.delete(key); }
    for (let k = queue.length - 1; k >= 0; k--) if (!want.has(queue[k].key)) queue.splice(k, 1);
    queue.sort((a, b) => a.d - b.d);
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < budgetMs) {
      const job = queue[0];
      if (!job.gen) job.gen = buildCell(job);
      const r = job.gen.next();
      if (r.done) queue.shift();
    }
    if (farJob && performance.now() - t0 < budgetMs) {
      const t1 = performance.now();
      while (farJob && performance.now() - t1 < Math.max(2, budgetMs - (t1 - t0))) if (farJob.next().done) farJob = null;
    }
    sortVeg(px, pz);
    updateFarMask();
    if (farMesh) farMesh.visible = !(cont && cont.ready && cont.state.covered);   // the continent's tiles stand in for it
    stats.cells = cells.size; stats.building = queue.length;
  }

  function* buildCell(job) {
    const { i, j, lod } = job, N = lod === 0 ? (quality.seg0 || LOD_SEG[0]) : LOD_SEG[lod], step = CELL / N;
    const x0 = -HALF + i * CELL, z0 = -HALF + j * CELL;
    const W = N + 3; // grid with a one-sample margin for normals
    const hs = new Float32Array(W * W), dip = x0 < MXB.x1 && x0 + CELL > MXB.x0 && z0 < MXB.z1 && z0 + CELL > MXB.z0 || (x0 < SP.box.x1 && x0 + CELL > SP.box.x0 && z0 < SP.box.z1 && z0 + CELL > SP.box.z0) ? new Float32Array(W * W) : null, cols = new Float32Array((N + 1) * (N + 1) * 3);
    const tmp = [0, 0, 0], lw = new Float32Array(8), wts = new Float32Array((N + 1) * (N + 1) * 8), wets = new Float32Array((N + 1) * (N + 1)), rocks = new Float32Array((N + 1) * (N + 1));
    for (let b = 0; b < W; b++) {
      for (let a = 0; a < W; a++) {
        const x = x0 + (a - 1) * step, z = z0 + (b - 1) * step;
        const s = sample(x, z); hs[b * W + a] = s.h;
        if (dip && s.park && s.lane && mxq.d < MX.w + 6 - step * 1.5) dip[b * W + a] = 1.1;   // the track has a finer mesh of its own on top
        if (dip && s.cover > step * 1.5) dip[b * W + a] = 1.1;                                   // and so have the strip, the pit, the trial and the circuit
        if (a >= 1 && b >= 1 && a <= N + 1 && b <= N + 1) {
          const k = ((b - 1) * (N + 1) + (a - 1)) * 3;
          cols[k] = s.surf.charCodeAt(0); cols[k + 1] = s.water; cols[k + 2] = s.dune; // stash, coloured below
          colorAt(x, z, s.h, 0, tmp); cols[k] = tmp[0]; cols[k + 1] = tmp[1]; cols[k + 2] = tmp[2];
          const vi = k / 3; rocks[vi] = s.rock; wets[vi] = layerWeights(x, z, s.h, lw); wts.set(lw, vi * 8);
        }
      }
      if (b % 12 === 11) yield;
    }
    const nv = (N + 1) * (N + 1), skirt = 4 * N;
    const w0 = new Float32Array((nv + skirt * 2) * 4), w1 = new Float32Array((nv + skirt * 2) * 4), wet = new Float32Array(nv + skirt * 2), rk = new Float32Array(nv + skirt * 2);
    for (let v = 0; v < nv; v++) { w0.set(wts.subarray(v * 8, v * 8 + 4), v * 4); w1.set(wts.subarray(v * 8 + 4, v * 8 + 8), v * 4); wet[v] = wets[v]; rk[v] = rocks[v]; }
    const pos = new Float32Array((nv + skirt * 2) * 3), nor = new Float32Array((nv + skirt * 2) * 3), col = new Float32Array((nv + skirt * 2) * 3), uv = new Float32Array((nv + skirt * 2) * 2);
    for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) {
      const v = b * (N + 1) + a, x = x0 + a * step, z = z0 + b * step, h = hs[(b + 1) * W + (a + 1)];
      pos[v * 3] = x; pos[v * 3 + 1] = h - (dip ? dip[(b + 1) * W + (a + 1)] : 0); pos[v * 3 + 2] = z;
      const hx = (hs[(b + 1) * W + a + 2] - hs[(b + 1) * W + a]) / (2 * step), hz = (hs[(b + 2) * W + a + 1] - hs[b * W + a + 1]) / (2 * step);
      const l = Math.hypot(hx, 1, hz); nor[v * 3] = -hx / l; nor[v * 3 + 1] = 1 / l; nor[v * 3 + 2] = -hz / l;
      const slope = 1 - 1 / l;
      col[v * 3] = cols[v * 3] * (1 - slope * 0.35); col[v * 3 + 1] = cols[v * 3 + 1] * (1 - slope * 0.45); col[v * 3 + 2] = cols[v * 3 + 2] * (1 - slope * 0.45);
      uv[v * 2] = x / 7; uv[v * 2 + 1] = z / 7;
    }
    const idx = [];
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const v = b * (N + 1) + a;
      idx.push(v, v + N + 1, v + 1, v + 1, v + N + 1, v + N + 2);
    }
    // skirts hide cracks between cells of different detail
    const edge = [];
    for (let a = 0; a < N; a++) edge.push(a);
    for (let b = 0; b < N; b++) edge.push(b * (N + 1) + N);
    for (let a = N; a > 0; a--) edge.push(N * (N + 1) + a);
    for (let b = N; b > 0; b--) edge.push(b * (N + 1));
    let o = nv;
    for (let k = 0; k < edge.length; k++) {
      const v = edge[k], w = edge[(k + 1) % edge.length];
      for (const src of [v]) {
        pos[o * 3] = pos[src * 3]; pos[o * 3 + 1] = pos[src * 3 + 1] - 14; pos[o * 3 + 2] = pos[src * 3 + 2];
        nor.set(nor.subarray(src * 3, src * 3 + 3), o * 3); col.set(col.subarray(src * 3, src * 3 + 3), o * 3);
        w0.set(w0.subarray(src * 4, src * 4 + 4), o * 4); w1.set(w1.subarray(src * 4, src * 4 + 4), o * 4); wet[o] = wet[src]; rk[o] = rk[src];
        uv[o * 2] = uv[src * 2]; uv[o * 2 + 1] = uv[src * 2 + 1];
      }
      const lo = o, nlo = nv + ((k + 1) % edge.length);
      idx.push(v, lo, w, w, lo, nlo);
      o++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, o * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, o * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, o * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, o * 2), 2));
    g.setAttribute('aW0', new THREE.BufferAttribute(w0.subarray(0, o * 4), 4));
    g.setAttribute('aW1', new THREE.BufferAttribute(w1.subarray(0, o * 4), 4));
    g.setAttribute('aWet', new THREE.BufferAttribute(wet.subarray(0, o), 1));
    g.setAttribute('aRock', new THREE.BufferAttribute(rk.subarray(0, o), 1));
    g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
    yield;
    const group = new THREE.Group(); group.name = `cell ${i},${j} lod${lod}`;
    const mesh = new THREE.Mesh(g, terrainMat); mesh.receiveShadow = true; group.add(mesh);
    // road ribbons in this cell
    for (const road of RIBBONS) {
      const rib = roadRibbon(road, x0, z0, lod);
      if (rib) group.add(rib);
    }
    yield;
    const cell = { key: job.key, i, j, lod, veg: job.veg, group, colliders: [] };
    if (job.veg) { yield* plantCell(cell, x0, z0); }
    const old = cells.get(job.key);
    if (old) disposeCell(old);
    root.add(group); cells.set(job.key, cell);
  }

  function roadRibbon(road, x0, z0, lod) {
    const xs = road.x, zs = road.z, n = xs.length, hw = road.id === 'highway' ? road.width / 2 + 0.2 : road.width / 2 + 0.6;
    const lift = lod === 0 ? 0.05 : lod === 1 ? 0.18 : 0.4;
    const pos = [], uv = [], idx = [], mixA = [];
    let started = false, base = 0;
    for (let k = 0; k < n; k++) {
      const inCell = xs[k] >= x0 - 6 && xs[k] < x0 + CELL + 6 && zs[k] >= z0 - 6 && zs[k] < z0 + CELL + 6;
      if (!inCell || (road.sec && road.along[k] > road.sec.traverse[0] + 6)) { started = false; continue; }
      const kp = Math.max(0, k - 1), kn = Math.min(n - 1, k + 1);
      let dx = xs[kn] - xs[kp], dz = zs[kn] - zs[kp]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const lx = xs[k] - dz * hw, lz = zs[k] + dx * hw, rx = xs[k] + dz * hw, rz = zs[k] - dx * hw;
      const v = pos.length / 3;
      const sl = sample(lx, lz), hl = sl.h, ml = [sl.surf === 'sand' || sl.surf === 'wetsand' ? 1 : 0, sl.surf === 'mud' ? 1 : 0];
      const sr = sample(rx, rz), hr = sr.h, mr = [sr.surf === 'sand' || sr.surf === 'wetsand' ? 1 : 0, sr.surf === 'mud' ? 1 : 0];
      pos.push(lx, hl + lift, lz, rx, hr + lift, rz); mixA.push(ml[0], ml[1], mr[0], mr[1]);
      const along = road.along[k] / (road.id === 'highway' ? 16 : 8);
      uv.push(0, along, 1, along);
      if (started) idx.push(v - 2, v, v - 1, v - 1, v, v + 1);
      started = true; base++;
    }
    if (idx.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aMix', new THREE.Float32BufferAttribute(mixA, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, roadMats[road.id]); m.receiveShadow = true; m.renderOrder = 1;
    return m;
  }

  /** The motocross track's own ground: a strip along its line, fine enough for the lips and the banks to read as built. */
  /** Tyre marks: ruts a hand wide wandering down the line, knobbly prints between them, clear at the edges. */
  function rutTexture() {
    return canvasTex(512, 1024, (g, w, h) => {
      const R = ((q) => () => (q = (q * 16807) % 2147483647) / 2147483647)(4711), wave = (x0, a, f, p) => y => x0 + a * Math.sin(y / h * Math.PI * 2 * f + p) + a * 0.4 * Math.sin(y / h * Math.PI * 4 * f + p * 2);
      for (let i = 0; i < 46; i++) {
        const q = (R() + R() + R()) / 3, x = wave(w * (0.06 + 0.88 * q), 8 + R() * 20, 1 + Math.floor(R() * 2), R() * 7), wd = 5 + R() * 9, dark = R() < 0.72, a = 0.16 + R() * 0.3;
        g.strokeStyle = dark ? `rgba(28,14,8,${a})` : `rgba(168,104,70,${a * 0.55})`; g.lineWidth = wd; g.beginPath(); for (let y = -10; y <= h + 10; y += 8) y < 0 ? g.moveTo(x(y), y) : g.lineTo(x(y), y); g.stroke();
        if (i % 2 === 0) { g.fillStyle = `rgba(20,10,6,${a + 0.12})`; for (let y = 0; y < h; y += 9) { const X = x(y); g.fillRect(X - wd * 0.45, y, wd * 0.34, 4.4); g.fillRect(X + wd * 0.12, y + 4.5, wd * 0.34, 4.4); } }
        else { g.strokeStyle = `rgba(190,122,84,${a * 0.5})`; g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); for (let y = -10; y <= h + 10; y += 8) y < 0 ? g.moveTo(x(y) + s * wd * 0.62, y) : g.lineTo(x(y) + s * wd * 0.62, y); g.stroke(); } }   // the lip thrown up beside a rut
      }
      for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.6 ? `rgba(30,16,10,${0.2 + R() * 0.4})` : `rgba(158,98,66,${0.15 + R() * 0.3})`; const r = 0.8 + R() * 2.6; g.fillRect(R() * w, R() * h, r, r); }   // clods
      const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.12, 'rgba(0,0,0,1)'); e.addColorStop(0.88, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = e; g.fillRect(0, 0, w, h);
    }, true);
  }
  let loamMat = null;   // the ground's own photographs under a tint: aus.js makes the other tinted ground material its own
  function buildTrack() {
    loamMat = makeTerrainMaterial(true); setTerrainQuality(quality);
    const rutMat = new THREE.MeshStandardMaterial({ map: rutTexture(), transparent: true, depthWrite: false, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); rutMat.onBeforeCompile = hazeFog;
    const V = [], n = Math.round(MX.len / 0.75), P = 8, tmp = [0, 0, 0], lw = new Float32Array(8), g0 = new THREE.Group(); g0.name = 'mxTrack';
    for (const v of [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.3, 6.1, 7, 8.2, 9.4, 10.6]) { V.push(v); if (v) V.unshift(-v); } const K = V.length;
    for (let p = 0; p < P; p++) {
      const a = Math.floor(p * n / P), b = Math.floor((p + 1) * n / P), rows = b - a + 1, m = rows * K, pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), col = new Float32Array(m * 3), uv = new Float32Array(m * 2), w0 = new Float32Array(m * 4), w1 = new Float32Array(m * 4), wet = new Float32Array(m), rk = new Float32Array(m), idx = [];
      for (let i = 0; i < rows; i++) for (let j = 0; j < K; j++) {
        const sAt = (a + i) / n * MX.len, q = Mx.point(MX, sAt, V[j]), o = i * K + j, s = sample(q.x, q.z), h = s.h, on = s.mx, lk = loamK(q.x, q.z); wet[o] = layerWeights(q.x, q.z, h, lw); tmp[0] = lerp(1, 0.5, lk); tmp[1] = lerp(1, 0.44, lk); tmp[2] = lerp(1, 0.42, lk);   // a tint on the ground's own photographs (loamMat): red dirt to dark loam
        // the racing line: packed and polished down the middle, soft and thrown up at the sides
        const line = 0.5 + 0.5 * Math.cos((V[j] + 1.1 * Math.sin(sAt / 21) + 0.35 * vnoise(sAt / 3, 4)) * 2.3), k = on * (0.2 * line + 0.1 * vnoise(sAt / 1.7, V[j] * 1.3)), dk = 1.04 - k;
        pos[o * 3] = q.x; pos[o * 3 + 1] = h - (j === 0 || j === K - 1 ? 0.3 : 0); pos[o * 3 + 2] = q.z; col[o * 3] = tmp[0] * dk; col[o * 3 + 1] = tmp[1] * dk; col[o * 3 + 2] = tmp[2] * dk; uv[o * 2] = q.x; uv[o * 2 + 1] = q.z; w0.set(lw.subarray(0, 4), o * 4); w1.set(lw.subarray(4, 8), o * 4);
        const e = 0.35, hx = (sample(q.x + e, q.z).h - sample(q.x - e, q.z).h) / (2 * e), hz = (sample(q.x, q.z + e).h - sample(q.x, q.z - e).h) / (2 * e), l = Math.hypot(hx, 1, hz); nor[o * 3] = -hx / l; nor[o * 3 + 1] = 1 / l; nor[o * 3 + 2] = -hz / l;
        if (i < rows - 1 && j < K - 1) idx.push(o, o + K, o + 1, o + 1, o + K, o + K + 1);
      }
      const g = new THREE.BufferGeometry(); for (const [nm, arr, sz] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aTP', uv, 2], ['aW0', w0, 4], ['aW1', w1, 4], ['aWet', wet, 1], ['aRock', rk, 1]]) g.setAttribute(nm, new THREE.BufferAttribute(arr, sz));
      g.setIndex(idx); g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, loamMat); mesh.receiveShadow = true; mesh.castShadow = false; g0.add(mesh);
      const J0 = V.indexOf(-4.5), J1 = V.indexOf(4.5), rk2 = J1 - J0 + 1, p2 = [], n2 = [], u2 = [], i2 = []; for (let i = 0; i < rows; i++) for (let j = J0; j <= J1; j++) { const o = (i * K + j) * 3; p2.push(pos[o] + nor[o] * 0.012, pos[o + 1] + nor[o + 1] * 0.012, pos[o + 2] + nor[o + 2] * 0.012); n2.push(nor[o], nor[o + 1], nor[o + 2]); u2.push(V[j] / 9 + 0.5, (a + i) / n * Math.round(MX.len / 16)); if (i < rows - 1 && j < J1) { const q = i * rk2 + j - J0; i2.push(q, q + rk2, q + 1, q + 1, q + rk2, q + rk2 + 1); } }
      const gr = new THREE.BufferGeometry(); gr.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); gr.setAttribute('normal', new THREE.Float32BufferAttribute(n2, 3)); gr.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2)); gr.setIndex(i2); gr.computeBoundingSphere(); const ruts = new THREE.Mesh(gr, rutMat); ruts.receiveShadow = true; ruts.renderOrder = 1; g0.add(ruts);
    }
    root.add(g0); landmarks.mxTrack = g0; return g0;
  }

  /**
   * A finely drawn piece of ground laid over the coarse one: o = { rows, cols, at(i, j) -> { x, z }, wrap (the last row meets the first),
   * pieces (how many meshes, so the far ones can be skipped), tint(i, j, sample) -> brightness, sink (m its edge columns are tucked under), ends (tuck the first and last rows too) }.
   * Returns { group, pos, nor } with every point's position and normal, for laying marks on top of it.
   */
  function groundMesh(o) {
    const { rows, cols } = o, m = rows * cols, pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), col = new Float32Array(m * 3), w0 = new Float32Array(m * 4), w1 = new Float32Array(m * 4), wet = new Float32Array(m), rk = new Float32Array(m), lw = new Float32Array(8), group = new THREE.Group();
    if (!loamMat) { loamMat = makeTerrainMaterial(true); setTerrainQuality(quality); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const q = o.at(i, j), k = i * cols + j, s = sample(q.x, q.z), t = o.tint ? o.tint(i, j, s) : 1; pos[k * 3] = q.x; pos[k * 3 + 1] = s.h; pos[k * 3 + 2] = q.z; const g = s.grade, d = s.wet; wet[k] = layerWeights(q.x, q.z, s.h, lw); w0.set(lw.subarray(0, 4), k * 4); w1.set(lw.subarray(4, 8), k * 4);
      col[k * 3] = t * lerp(lerp(1, 0.93, g), 0.86, d); col[k * 3 + 1] = t * lerp(lerp(1, 0.85, g), 0.52, d); col[k * 3 + 2] = t * lerp(lerp(1, 0.8, g), 0.32, d);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const k = (i * cols + j) * 3, a = o.wrap ? ((i + rows - 1) % rows) * cols + j : Math.max(0, i - 1) * cols + j, b = o.wrap ? ((i + 1) % rows) * cols + j : Math.min(rows - 1, i + 1) * cols + j, c = i * cols + Math.max(0, j - 1), d = i * cols + Math.min(cols - 1, j + 1);
      const ax = pos[b * 3] - pos[a * 3], ay = pos[b * 3 + 1] - pos[a * 3 + 1], az = pos[b * 3 + 2] - pos[a * 3 + 2], bx = pos[d * 3] - pos[c * 3], by = pos[d * 3 + 1] - pos[c * 3 + 1], bz = pos[d * 3 + 2] - pos[c * 3 + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = (y < 0 ? -1 : 1) * (Math.hypot(x, y, z) || 1); nor[k] = x / l; nor[k + 1] = y / l; nor[k + 2] = z / l;
    }
    const draw = Float32Array.from(pos), sink = o.sink === undefined ? 0.3 : o.sink; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (j === 0 || j === cols - 1 || (o.ends && (i === 0 || i === rows - 1))) draw[(i * cols + j) * 3 + 1] -= sink;
    const P = o.pieces || 1, last = o.wrap ? rows : rows - 1; let flip = null;
    for (let p = 0; p < P; p++) {
      const a = Math.floor(p * last / P), b = Math.floor((p + 1) * last / P), n = b - a + 1, idx = [], take = (src, sz) => { const out = new Float32Array(n * cols * sz); for (let i = 0; i < n; i++) { const r = (a + i) % rows; out.set(src.subarray(r * cols * sz, (r + 1) * cols * sz), i * cols * sz); } return out; };
      if (flip === null) { const k = cols, A = draw, ux = A[k * 3] - A[0], uz = A[k * 3 + 2] - A[2], vx = A[3] - A[0], vz = A[5] - A[2]; flip = uz * vx - ux * vz < 0; }   // whichever way round faces the sky
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < cols - 1; j++) { const v = i * cols + j; if (flip) idx.push(v, v + 1, v + cols, v + 1, v + cols + 1, v + cols); else idx.push(v, v + cols, v + 1, v + 1, v + cols, v + cols + 1); }
      const g = new THREE.BufferGeometry(), P3 = take(draw, 3), uv = new Float32Array(n * cols * 2); for (let k = 0; k < n * cols; k++) { uv[k * 2] = P3[k * 3]; uv[k * 2 + 1] = P3[k * 3 + 2]; }
      for (const [nm, arr, sz] of [['position', P3, 3], ['normal', take(nor, 3), 3], ['color', take(col, 3), 3], ['aTP', uv, 2], ['aW0', take(w0, 4), 4], ['aW1', take(w1, 4), 4], ['aWet', take(wet, 1), 1], ['aRock', take(rk, 1), 1]]) g.setAttribute(nm, new THREE.BufferAttribute(arr, sz));
      g.setIndex(idx); g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, loamMat); mesh.receiveShadow = true; group.add(mesh);
    }
    return { group, pos, nor, rows, cols, flip };
  }

  const _nv = { x: 0, y: 1, z: 0 };
  function* plantCell(cell, x0, z0) {
    const d = quality.vegDensity;
    const kinds = { spinifex: [], shrub: [], saltbush: [], tree: [], gum: [], duneGrass: [] }, rocks = [], tufts = [];
    const tries = Math.round(1400 * d);
    for (let k = 0; k < tries; k++) {
      const x = x0 + hash2(cell.i * 7919 + k, cell.j * 104729) * CELL, z = z0 + hash2(cell.j * 3571 + k, cell.i * 7727 + 3) * CELL;
      const r = hash2(k * 31 + cell.i, k * 17 + cell.j), s = sample(x, z);
      if (s.roadD < 9 || s.water > s.h - 0.1) continue;
      const pr = PLACES.roadhouse, cp = PLACES.camp;
      if ((x - pr.x) ** 2 + (z - pr.z) ** 2 < 60 * 60 || (x - cp.x) ** 2 + (z - cp.z) ** 2 < 26 * 26) continue;
      if (s.park && (inPits(x, z) || r > 0.55)) continue;                                               // the park is slashed: tussocks, and no trees in the way
      if (s.mown && r > 0.42 && r < 0.98) continue;
      if (s.lane || (x - PLACES.bhPits.x) ** 2 + (z - PLACES.bhPits.z) ** 2 < 18 * 18) continue;   // Beer Hill's lane and pits are driven bare
      const dc = Math.abs(x - creekX(z));
      let kind = null;
      if (s.surf === 'grass') kind = r < 0.8 ? 'spinifex' : r < 0.88 ? 'saltbush' : r < 0.95 ? 'shrub' : r < 0.975 ? 'boulder' : 'tree';
      else if (s.surf === 'dirt') kind = r < 0.25 ? 'spinifex' : r < 0.3 ? 'saltbush' : r < 0.33 ? 'shrub' : r < 0.355 ? 'boulder' : r < 0.365 ? 'tree' : null;
      else if (s.surf === 'sand' && s.dune > 0.25) kind = r < 0.16 ? 'duneGrass' : r < 0.21 ? 'saltbush' : null;
      else if (s.surf === 'mud' || (dc > 18 && dc < 40)) kind = r < 0.12 ? 'gum' : r < 0.3 ? 'shrub' : r < 0.4 ? 'saltbush' : null;
      else if (s.surf === 'rock') kind = r < 0.2 ? 'boulder' : r < 0.32 ? 'spinifex' : null;   // talus and ridge crests
      if (!kind) continue;
      const sh = s.h, srock = s.rock;
      if (trailD(x, z) < (kind === 'tree' || kind === 'gum' ? 2.6 : 1.3)) continue;   // the single track is ridden bare
      normalAt(x, z, _nv);
      if (_nv.y < 0.8 && kind !== 'boulder') continue;      // nothing grows on a cliff face
      if (_nv.y < 0.55) continue;
      if (kind === 'boulder') {                               // rocks lie in groups: a big one and what broke off it
        const n = srock > 0.3 ? 2 + Math.floor(hash2(k, 71) * 5) : 1 + Math.floor(hash2(k, 73) * 2.2);
        for (let q = 0; q < n; q++) {
          const a = hash2(k * 13 + q, 77) * 6.283, dd = q ? 1 + hash2(k * 17 + q, 5) * 3.4 : 0;
          const rx = x + Math.cos(a) * dd, rz = z + Math.sin(a) * dd, u = hash2(k * 29 + q, cell.i + 3);
          if (onRoadway(rx, rz, 1.6) || trailD(rx, rz) < 2.4 || sample(rx, rz).lane) continue;
          const sc = q ? 0.25 + u * 0.75 : 0.55 + u * 1.35;
          rocks.push([rx, q ? height(rx, rz) : sh, rz, sc, Math.floor(hash2(k + q * 7, 91) * ROCK_N), hash2(k, q + 1) * 6.283, (hash2(q, k + 5) - 0.5) * 0.6, (hash2(k + 9, q) - 0.5) * 0.6]);
        }
      } else kinds[kind].push([x, sh, z, hash2(k, cell.i + cell.j * 16)]);
      if (k % 200 === 199) yield;
    }
    for (const r of SP.stones) if (r.x >= x0 && r.x < x0 + CELL && r.z >= z0 && r.z < z0 + CELL) rocks.push([r.x, height(r.x, r.z) - 0.05, r.z, r.sc, Math.floor(r.k * ROCK_N), r.turn, (r.k - 0.5) * 0.5, (r.k - 0.5) * 0.4]);   // the trial's rock garden
    for (const r of BW_ROCKS) if (r[0] >= x0 && r[0] < x0 + CELL && r[2] >= z0 && r[2] < z0 + CELL) rocks.push([r[0], height(r[0], r[2]), r[2], r[3], r[4], r[5], r[6], r[7]]);
    // loose stones and ground cover close in: cheap, many, no colliders
    if (cell.lod === 0) {
      const nt = Math.round(5200 * d);
      for (let k = 0; k < nt; k++) {
        const x = x0 + hash2(cell.i * 131 + k, cell.j * 977 + 1) * CELL, z = z0 + hash2(cell.j * 613 + k, cell.i * 389 + 2) * CELL;
        const s = sample(x, z), r = hash2(k * 7 + cell.j, k * 3 + cell.i);
        if (s.roadD < 4 || s.lane || (s.park && inPits(x, z)) || s.water > s.h - 0.1 || (s.surf !== 'dirt' && s.surf !== 'grass' && s.surf !== 'rock')) continue;
        if (r < 0.12) rocks.push([x, s.h, z, 0.1 + r * 1.6, k % ROCK_N, r * 52, (r - 0.06) * 6, 0.2]);
        else if (r < 0.2 + 0.7 * cover(s.gc)) tufts.push([x, s.h, z, r]);
        if (k % 400 === 399) yield;
      }
    }
    if (rocks.length) {
      const byV = []; for (let v = 0; v < ROCK_N; v++) byV.push([]);
      for (const p of rocks) byV[p[4]].push(p);
      const tint = new THREE.Color();
      byV.forEach((list, v) => {
        if (!list.length) return;
        const im = new THREE.InstancedMesh(vegGeo.rocks[v], rockMat, list.length); im.userData.kind = 'rock';
        const rad = vegGeo.rocks[v].userData.radius;
        list.forEach((p, n) => {
          const sc = p[3];
          _e.set(p[6], p[5], p[7], 'YXZ'); _q.setFromEuler(_e); _m.compose(_v.set(p[0], p[1], p[2]), _q, _s.set(sc, sc, sc));
          im.setMatrixAt(n, _m);
          const t = hash2(n * 3 + v, p[0] | 0); tint.setRGB(0.85 + t * 0.3, 0.82 + t * 0.26, 0.8 + t * 0.22); im.setColorAt(n, tint);
          // big rocks block the classic sim; with Jolt every rock you could feel is a solid you can put a tyre on
          if (sc >= 0.45) cell.colliders.push({ x: p[0], z: p[2], r: 0.8 * sc * rad, kind: sc * rad > 1.25 ? 'rock' : 'stone', y: p[1], sc, v, q: [_q.x, _q.y, _q.z, _q.w], yaw: p[5] });
        });
        im.castShadow = quality.shadows; im.receiveShadow = true; im.computeBoundingSphere(); cell.group.add(im);
      });
    }
    if (tufts.length) {
      const im = new THREE.InstancedMesh(vegGeo.tuft, vegMat, tufts.length); im.userData.kind = 'tuft';
      const tint = new THREE.Color();
      tufts.forEach((p, n) => {
        const sc = 0.7 + p[3] * 0.9;
        _e.set(0, p[3] * 40, 0); _q.setFromEuler(_e); _m.compose(_v.set(p[0], p[1] - 0.03, p[2]), _q, _s.set(sc, sc * (0.8 + p[3] * 0.5), sc));
        im.setMatrixAt(n, _m); tint.setRGB(0.8 + p[3] * 0.4, 0.8 + p[3] * 0.3, 0.75 + p[3] * 0.2); im.setColorAt(n, tint);
      });
      im.castShadow = false; im.receiveShadow = false; im.computeBoundingSphere(); cell.group.add(im);
    }
    cell.lodVeg = [];
    for (const kind in kinds) {
      const list = kinds[kind]; if (!list.length) continue;
      const im = new THREE.InstancedMesh(vegGeo[kind], vegMats[kind] || vegMat, list.length); im.userData.kind = kind;
      const lodOk = !!LOD_SHARE[kind], mats = lodOk ? new Float32Array(list.length * 16) : null, pts = lodOk ? new Float32Array(list.length * 2) : null;
      list.forEach((p, n) => {
        const sc = kind === 'tree' || kind === 'gum' ? 0.85 + p[3] * 0.5 : 0.7 + p[3] * 0.7;
        _e.set(0, p[3] * 6.28, 0); _q.setFromEuler(_e); _m.compose(_v.set(p[0], p[1] - 0.05, p[2]), _q, _s.set(sc, sc, sc));
        im.setMatrixAt(n, _m);
        if (lodOk) { _m.toArray(mats, n * 16); pts[n * 2] = p[0]; pts[n * 2 + 1] = p[2]; }
        if (kind === 'tree' || kind === 'gum') cell.colliders.push({ x: p[0], z: p[2], r: 0.35 * sc, kind: 'tree' });
      });
      im.castShadow = quality.shadows && kind !== 'duneGrass' && kind !== 'spinifex';
      im.receiveShadow = false;
      im.computeBoundingSphere();
      cell.group.add(im);
      // sorted by distance into near, mid and far once the kind has stand-ins (see sortVeg); band -1: not yet
      if (lodOk) cell.lodVeg.push({ kind, near: im, mid: null, far: null, src: null, mats, pts, band: -1, shadow: im.castShadow });
    }
  }

  // ---- the start map's plants by distance: each LOD kind's instances in a near mesh (the full model, shadows), a
  // mid mesh (simplified) and a far mesh (crossed cards), from vegLod (lod.js via useModel). Like aus.js's bush.
  const LOD_SHARE = { spinifex: 0.5, saltbush: 0.5, shrub: 0.7, tree: 1, gum: 1 };   // small plants change sooner
  let lodBands = { near: 60, mid: 170, step: 16 }, lodAt = { x: NaN, z: NaN }, lodSeen = -1;
  const lodStats = { sorts: 0, ms: 0 };
  /** Sets the distance bands (metres): { near, mid, step }; the plants are sorted again at the next update. */
  function setVegBands(b) {
    if (!b || (b.near === lodBands.near && b.mid === lodBands.mid && b.step === lodBands.step)) return;
    lodBands = { near: b.near, mid: b.mid, step: b.step }; lodAt.x = NaN;
  }
  const bandOf = (d2, n2, m2) => d2 < n2 ? 0 : d2 < m2 ? 1 : 2;
  function sortCellVeg(c, v, px, pz, force) {
    const L = vegLod[v.kind];
    if (v.src !== L) {   // stand-ins arrived, changed or went: (re)make this cell's mid and far meshes
      for (const im of [v.mid, v.far]) if (im) { c.group.remove(im); im.dispose(); }
      v.mid = v.far = null; v.src = L; v.band = -1;
      if (L) {
        const n = v.pts.length / 2, mk = (part, name) => {
          const im = new THREE.InstancedMesh(part.geo, part.mat, n); im.count = 0; im.userData.kind = v.kind + '/' + name; im.userData.lod = name;
          im.castShadow = false; im.receiveShadow = false; c.group.add(im); return im;
        };
        v.mid = mk(L.mid, 'mid'); v.far = mk(L.far, 'far');
      }
    }
    const n = v.pts.length / 2, ms = [v.near, v.mid, v.far];
    let all;   // the band every instance falls in, if one does
    if (!L) all = 0;
    else {
      const sh = LOD_SHARE[v.kind], n2 = (lodBands.near * sh) ** 2, m2 = (lodBands.mid * sh) ** 2;
      const x0 = -HALF + c.i * CELL, z0 = -HALF + c.j * CELL;
      const dxn = Math.max(0, x0 - px, px - x0 - CELL), dzn = Math.max(0, z0 - pz, pz - z0 - CELL);
      const dxf = Math.max(Math.abs(px - x0), Math.abs(px - x0 - CELL)), dzf = Math.max(Math.abs(pz - z0), Math.abs(pz - z0 - CELL));
      const b0 = bandOf(dxn * dxn + dzn * dzn, n2, m2), b1 = bandOf(dxf * dxf + dzf * dzf, n2, m2);
      if (b0 === b1) all = b0;
      else {
        const cnt = [0, 0, 0];
        for (let k = 0; k < n; k++) {
          const dx = v.pts[k * 2] - px, dz = v.pts[k * 2 + 1] - pz, b = bandOf(dx * dx + dz * dz, n2, m2);
          ms[b].instanceMatrix.array.set(v.mats.subarray(k * 16, k * 16 + 16), cnt[b]++ * 16);
        }
        for (let b = 0; b < 3; b++) { ms[b].count = cnt[b]; ms[b].instanceMatrix.needsUpdate = true; if (cnt[b]) ms[b].computeBoundingSphere(); }
        v.band = 3; return;
      }
    }
    if (v.band === all && !force) return;   // already all in that band
    for (let b = 0; b < 3; b++) {
      const im = ms[b]; if (!im) continue;
      if (b === all) { im.instanceMatrix.array.set(v.mats); im.count = n; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
      else im.count = 0;
    }
    v.band = all;
  }
  /** Sorts the start map's plants into their distance bands when you have moved a step, when stand-ins arrive,
   *  and for cells just built. */
  function sortVeg(px, pz) {
    const nl = Object.keys(vegLod).length;
    let force = false;
    if (nl !== lodSeen) { lodSeen = nl; force = true; }
    const st = Math.max(4, lodBands.step || 16), moved = force || !(Math.abs(px - lodAt.x) < st && Math.abs(pz - lodAt.z) < st);
    if (moved) { lodAt.x = px; lodAt.z = pz; }
    const t0 = performance.now(); let any = false;
    for (const [, c] of cells) if (c.lodVeg) for (const v of c.lodVeg) if (moved || v.band === -1 || v.src !== vegLod[v.kind]) { sortCellVeg(c, v, lodAt.x, lodAt.z, force); any = true; }
    if (any) { lodStats.sorts++; lodStats.ms = performance.now() - t0; }
  }

  function disposeCell(c) {
    root.remove(c.group);
    // the mid and far meshes share their geometry with every cell (vegLod): not this cell's to throw away
    c.group.traverse(o => { if (o.geometry && !(o.userData && o.userData.lod) && !Object.values(vegGeo).includes(o.geometry) && !vegGeo.rocks.includes(o.geometry)) o.geometry.dispose(); });
    c.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
  }

  // Colliders and winch anchors near a point
  function collidersNear(x, z, out) {
    out.length = 0;
    for (const c of landmarkColliders) if (Math.abs(c.x - x) < 40 && Math.abs(c.z - z) < 40) out.push(c);
    const ci = Math.floor((x + HALF) / CELL), cj = Math.floor((z + HALF) / CELL);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const c = cells.get(cellKey(i, j)); if (!c) continue;
      for (const k of c.colliders) if (Math.abs(k.x - x) < 40 && Math.abs(k.z - z) < 40) out.push(k);
    }
    if (cont && cont.collidersNear) cont.collidersNear(x, z, out);   // the continent's trees and boulders
    return out;
  }

  function setOrigin(x, z) { origin.x = x; origin.z = z; rockU.uOrigin.value.set(x, 0, z); if (root) root.position.set(-x, 0, -z); }

  // Coarse map image for the GPS and the full map (built in slices, never all at once).
  const MAP_N = 256;
  let mapCanvas = null, mapRow = 0;
  function mapStep(rows) {
    if (!mapCanvas) { mapCanvas = document.createElement('canvas'); mapCanvas.width = mapCanvas.height = MAP_N; }
    if (mapRow >= MAP_N) return true;
    const g = mapCanvas.getContext('2d'), img = g.createImageData(MAP_N, 1), tmp = [0, 0, 0];
    for (let r = 0; r < rows && mapRow < MAP_N; r++, mapRow++) {
      for (let a = 0; a < MAP_N; a++) {
        const x = -HALF + (a + 0.5) * (2 * HALF / MAP_N), z = -HALF + (mapRow + 0.5) * (2 * HALF / MAP_N);
        const s = sample(x, z); colorAt(x, z, s.h, 0, tmp);
        const sh = 0.85 + 0.15 * clamp((s.h - sample(x - 16, z - 16).h) * 0.5 + 0.5, 0, 1.6);
        img.data[a * 4] = Math.min(255, tmp[0] * 255 * sh); img.data[a * 4 + 1] = Math.min(255, tmp[1] * 255 * sh);
        img.data[a * 4 + 2] = Math.min(255, tmp[2] * 255 * sh); img.data[a * 4 + 3] = 255;
      }
      g.putImageData(img, 0, mapRow);
    }
    return mapRow >= MAP_N;
  }

  return {
    HALF, CELL, PLACES, DISCOVERIES, POCKETS, ROADS, ROAD, FORD_X, FORD_Z, CREEK_WATER, FP,
    sample, height, floors, floorAt, normalAt, waterAt, reefAt, MARINA, CAY, VANPARK, VANCAMPS, MX, TRAIL, SP, trailD, addCollider, coastX, creekX, rawH, nearRoads, LAYERS, layerWeights, setWaterNormals, setWaterEnv, setHaze, setWet, MESAS, highwayX, BEER_HILL, COURSES, drawCompBoard, addCompBoard, groundMesh, canvasTex, rutTexture, isCell: () => cells.size,
    init, useModel, update, collidersNear, setOrigin, origin, stats, landmarks, anchors: () => anchors,
    mapStep, get mapCanvas() { return mapCanvas; }, get root() { return root; }, get vegGeo() { return vegGeo; },
    get vegMat() { return vegMat; }, get vegMats() { return vegMats; }, indexAtAlong, setQuality(q) { quality = q; setTerrainQuality(q); },
    rebuildAll() { for (const [, c] of cells) disposeCell(c); cells.clear(); queue.length = 0; },
    get farMesh() { return farMesh; }, farU, hazeFog, setContinent, CONT_BAND, roadMaterial: (id) => roadMats && roadMats[id], colorAt, tiledTerrainMaterial, isCovered, get layerMeans() { return layerMeans; }, get rockMat() { return rockMat; }, vegLod, setVegBands, lodStats, get quality() { return quality; },
  };
})();
