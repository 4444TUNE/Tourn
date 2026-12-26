// PROTOTYPE - NOT FOR PRODUCTION
// Australia: the real ground of the whole continent, in geo.js's game frame (GDA2020 / GA Lambert, metres).
// Heights come from packed grids (assets/dem-*.js): Copernicus DEM GLO-90 averaged to 30 arc-seconds (about
// 920 m) for the continent, and GLO-30 averaged to 3 arc-seconds (about 92 m) for the North West Cape. Small
// detail, climate, beaches, dunefields and surfaces are synthesised on top: they follow the real shape and are
// labelled approximate. The hand-built 4 km map (world.js) is placed on the Ningaloo coast at ANCHOR; its own
// x, z (hero frame) are this frame minus ANCHOR. Everything outside it comes from here.
//
// Part 1 (pure, node-testable): unpacking, sampling, climate, surfaces. Part 2 (browser): loading the packs and
// the streamed terrain tiles, a quadtree of 33 x 33 meshes from 128 m to 32 km around the player.
const Aus = (() => {
  // ---- Part 1: data and ground ------------------------------------------------------------------
  /** The hand-built map's (0, 0) in the continental game frame: the Ningaloo coast between Osprey Bay and Yardie
   *  Creek (22.27 S, 113.84 E), where the real coastline runs within 350 m of straight grid north for 4 km, as the
   *  hand-built coast does at x = -1210. Found by scratchpad geo/anchor/find.py from the GLO-30 sea mask. */
  const ANCHOR = { x: 149645, z: 1802101 };
  const LAND_MIN = 0.3;      // land below sea level (Lake Eyre, Lake MacLeod, open-cut mines) is held just above it
  const SEA_FLOOR = -9;      // the sea's cells are 0 in the DEM; the seabed shelves to this under them
  const grids = [];          // decoded grids, finest first: { id, w, h, lat0, lon0, step, scale, offset, v }
  let coastD = null;         // coarse distance to the sea in km, on an 1/8 degree grid (climate and beaches)
  const CD = { lat0: -9, lon0: 112, step: 0.125, w: 336, h: 280 };
  const state = { ready: false, covered: false, error: '', loadMs: 0, tiles: 0, building: 0, phase: '', worker: null, workerWhy: '', fetchMs: 0, decodeMs: [] };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  function hash2(i, j) {
    let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
  }
  /** Value noise in -1..1. Arguments are taken modulo 2^20 cells so 32-bit hashing never wraps oddly. */
  function vnoise(x, z) {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), I = i & 1048575, J = j & 1048575;
    const a = hash2(I, J), b = hash2(I + 1, J), c = hash2(I, J + 1), d = hash2(I + 1, J + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  function fbm(x, z, oct) {
    let s = 0, a = 1, f = 1, n = 0;
    for (let k = 0; k < oct; k++) { s += a * vnoise(x * f + k * 17.3, z * f - k * 9.1); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  }

  /** The packer's predictor undone: v = residual + left + up - up-left (mod 65536). Pure. */
  function unpredict(res, w, h) {
    const v = new Uint16Array(w * h);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) {
        const a = x ? v[o + x - 1] : 0, u = y ? v[o - w + x] : 0, c = x && y ? v[o - w + x - 1] : 0;
        v[o + x] = (res[o + x] + a + u - c) & 0xffff;
      }
    }
    return v;
  }
  /** Adds a decoded grid (meta from the pack, v the u16 values). Finer grids win where they cover. */
  function addGrid(meta, v) {
    const g = Object.assign({}, meta, { v });
    g.lat1 = g.lat0 - (g.h - 1) * g.step; g.lon1 = g.lon0 + (g.w - 1) * g.step;
    grids.push(g); grids.sort((a, b) => a.step - b.step);
    if (!coastD || g.step > 0.005) buildCoast();
    return g;
  }
  function val(g, i, j) {
    i = i < 0 ? 0 : i >= g.w ? g.w - 1 : i; j = j < 0 ? 0 : j >= g.h ? g.h - 1 : j;
    const v = g.v[j * g.w + i];
    return v ? Math.max(LAND_MIN, (v - 1) * g.scale + g.offset) : SEA_FLOOR;
  }
  const cubic = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  /** Catmull-Rom height of one grid at a latitude and longitude (degrees). */
  function sampleGrid(g, lat, lon) {
    const fx = (lon - g.lon0) / g.step, fy = (g.lat0 - lat) / g.step, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
    const r = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) r[k] = cubic(val(g, i - 1, j - 1 + k), val(g, i, j - 1 + k), val(g, i + 1, j - 1 + k), val(g, i + 2, j - 1 + k), tx);
    return cubic(r[0], r[1], r[2], r[3], ty);
  }
  /** How far inside a grid a point is, as a 0..1 weight that fades over its outer 12 cells. */
  function cover(g, lat, lon) {
    const fx = (lon - g.lon0) / g.step, fy = (g.lat0 - lat) / g.step;
    const e = Math.min(fx, fy, g.w - 1 - fx, g.h - 1 - fy);
    return smooth(2, 14, e);
  }
  /** Height above sea level (m) at a latitude and longitude, coarse grids blended into finer ones. */
  function heightLL(lat, lon) {
    let h = null;
    for (let k = grids.length - 1; k >= 0; k--) {
      const g = grids[k], w = cover(g, lat, lon);
      if (w <= 0) continue;
      const v = sampleGrid(g, lat, lon);
      h = h === null ? v : lerp(h, v, w);
    }
    return h === null ? SEA_FLOOR : h;
  }
  /** True where the coarsest grid says sea (no land cell among the four around the point). */
  function seaLL(lat, lon) {
    const g = grids[grids.length - 1]; if (!g) return true;
    const fx = (lon - g.lon0) / g.step, fy = (g.lat0 - lat) / g.step, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= g.w - 1 || j >= g.h - 1) return true;
    const o = j * g.w + i;
    return !g.v[o] && !g.v[o + 1] && !g.v[o + g.w] && !g.v[o + g.w + 1];
  }
  /** Coarse distance to the sea (km) on an 1/8 degree grid, from the coarsest grid's land cells. */
  function buildCoast() {
    const g = grids[grids.length - 1]; if (!g) return;
    const land = new Uint8Array(CD.w * CD.h);
    for (let j = 0; j < CD.h; j++) for (let i = 0; i < CD.w; i++) {
      const lat = CD.lat0 - (j + 0.5) * CD.step, lon = CD.lon0 + (i + 0.5) * CD.step;
      const gi = Math.round((lon - g.lon0) / g.step), gj = Math.round((g.lat0 - lat) / g.step);
      land[j * CD.w + i] = gi >= 0 && gj >= 0 && gi < g.w && gj < g.h && g.v[gj * g.w + gi] ? 1 : 0;
    }
    // two-pass chamfer distance in cells, then km (one cell is about 13.9 km north-south)
    const d = new Float32Array(CD.w * CD.h);
    for (let k = 0; k < d.length; k++) d[k] = land[k] ? 1e9 : 0;
    const pass = (j0, j1, dj, i0, i1, di) => {
      for (let j = j0; j !== j1; j += dj) for (let i = i0; i !== i1; i += di) {
        const k = j * CD.w + i; if (!d[k]) continue;
        let m = d[k];
        const a = i - di, b = j - dj;
        if (a >= 0 && a < CD.w) m = Math.min(m, d[j * CD.w + a] + 1);
        if (b >= 0 && b < CD.h) { m = Math.min(m, d[b * CD.w + i] + 1); if (a >= 0 && a < CD.w) m = Math.min(m, d[b * CD.w + a] + 1.414); }
        d[k] = m;
      }
    };
    pass(0, CD.h, 1, 0, CD.w, 1); pass(CD.h - 1, -1, -1, CD.w - 1, -1, -1);
    for (let k = 0; k < d.length; k++) d[k] = Math.min(d[k], 999) * 13.9;
    coastD = d;
  }
  function coastKm(lat, lon) {
    if (!coastD) return 0;
    const fx = (lon - CD.lon0) / CD.step - 0.5, fy = (CD.lat0 - lat) / CD.step - 0.5;
    const i = clamp(Math.floor(fx), 0, CD.w - 2), j = clamp(Math.floor(fy), 0, CD.h - 2), tx = clamp(fx - i, 0, 1), ty = clamp(fy - j, 0, 1);
    const o = j * CD.w + i;
    return lerp(lerp(coastD[o], coastD[o + 1], tx), lerp(coastD[o + CD.w], coastD[o + CD.w + 1], tx), ty);
  }

  // Sand-ridge deserts, as soft boxes (lat N, lat S, lon W, lon E): approximate outlines, for dunes only.
  const DUNEFIELDS = [
    [-24.0, -27.6, 135.6, 139.2],   // Simpson Desert
    [-18.6, -22.8, 121.0, 127.0],   // Great Sandy Desert
    [-22.6, -25.8, 121.0, 127.5],   // Little Sandy and Gibson Deserts
    [-27.2, -30.8, 124.0, 134.0],   // Great Victoria Desert
    [-27.0, -29.8, 139.4, 142.0],   // Strzelecki Desert
    [-18.8, -21.6, 128.8, 132.4],   // Tanami (sand plains)
    [-26.0, -28.5, 141.6, 144.0],   // south-west Queensland sand ridges
  ];
  function dunefield(lat, lon) {
    let k = 0;
    for (const [n, s, w, e] of DUNEFIELDS) k = Math.max(k, smooth(0, 0.6, Math.min(n - lat, lat - s, lon - w, e - lon)));
    return k;
  }
  /** Rainfall index 0 (desert) .. 1 (wet forest), from latitude, longitude and distance to the sea. A rough
   *  stand-in for real climate data (BoM normals are a later layer): it puts the tropics, the east coast ranges,
   *  the south-west and Tasmania wet, and the interior and the Pilbara and Ningaloo coasts dry. */
  function rainAt(lat, lon, ckm) {
    let r = 0.08 + 0.3 * (1 - smooth(40, 450, ckm));
    if (lat > -19.5) r = Math.max(r, lerp(0.75, 0.2, smooth(120, 650, ckm)) * smooth(-21, -17, lat));
    if (lon > 145 && lat < -15) r = Math.max(r, lerp(0.85, 0.15, smooth(60, 420, ckm)));
    if (lon < 119.5 && lat < -29.5) r = Math.max(r, lerp(0.8, 0.12, smooth(40, 330, ckm)));
    if (lat < -33.5 && lon > 135) r = Math.max(r, lerp(0.7, 0.15, smooth(50, 320, ckm)));
    if (lat < -40) r = Math.max(r, 0.9);
    if (lat < -19.5 && lat > -26.5 && lon < 121) r = Math.min(r, 0.3);   // Pilbara, Ningaloo, Gascoyne: dry coasts
    return clamp(r, 0, 1);
  }

  const P = { lat: 0, lon: 0, h: 0, base: 0, slope: 0, sea: false, rain: 0, dune: 0, ridge: 0, ckm: 0, surf: 'dirt', rock: 0, beach: 0, water: -Infinity,
    road: 0, roadOn: false, roadCls: '', roadD: Infinity, built: 0, paved: 0 };
  // roads.js (set by setRoads): the highways and tracks flatten the ground under them and give it their surface
  let roads = null;
  /** Hands aus.js the road network (roads.js, already laid out in the continental frame), or null for none. */
  function setRoads(r) { roads = r; }
  // sea.js (set by setSea): the seabed past the shelf
  let sea3 = null; const tune3 = { shelf: 7.5 };
  /** Hands aus.js the sea's floor (sea.js), or null for the plain shelf. */
  function setSea(s) { sea3 = s; }
  // towns.js (set by setTowns): their streets flatten and pave the ground like the roads; their blocks give lawns,
  // paving, and say where the bush may grow
  let streets = null, townInfo = null, townVeg = null, townCols = null;
  /** Hands aus.js the towns' street network (a roads.js net), what the ground is like in town (X, Z -> { built,
   *  paved } or null), where the bush may grow (X, Z -> 0 none, 1 a few trees, 2 as usual) and the buildings' solids
   *  near a point (x, z, out in the hero frame, as collidersNear); nulls for none. */
  function setTowns(net, info, veg, cols) { streets = net; townInfo = info; townVeg = veg; townCols = cols; }
  /** The ground at a point of the continental game frame (X east, Z south, metres): fills and returns P. */
  function groundAt(X, Z, needSurface = true) {
    const g = Geo.toGeo(X, Z), lat = g.lat, lon = g.lon;
    const base = heightLL(lat, lon);
    // slope of the real shape, from two more samples a quarter of a coarse cell away
    const e = 0.0005, dE = Math.cos(lat * Math.PI / 180) * 111320 * e, dN = 110570 * e;
    const hx = heightLL(lat, lon + e), hz = heightLL(lat + e, lon);
    const slope = Math.hypot((hx - base) / dE, (hz - base) / dN);
    const ckm = coastKm(lat, lon), rain = rainAt(lat, lon, ckm), dune = dunefield(lat, lon) * (1 - smooth(0.3, 0.55, rain));
    // detail that follows the shape: rugged where the land is steep, gentle on the plains, none at the waterline
    const amp = (0.5 + 9 * smooth(0.02, 0.3, slope)) * smooth(0.4, 5, Math.abs(base));
    let d = amp * (fbm(X / 260, Z / 260, 3) * 0.75 + fbm(X / 47, Z / 47, 2) * 0.25), ridge = 0, dd = 0;
    if (dune > 0) {   // linear dunes running about NNW-SSE, 350 m apart, about 15 m high with sharp crests that wander
      const a = (X * 0.94 + Z * 0.34) / 350 + 0.35 * fbm(X / 900, Z / 900, 2);
      ridge = Math.pow(1 - Math.abs(Math.sin(a * Math.PI)), 2);
      dd = dune * (15 * ridge - 4) * smooth(0.5, 3, base); d += dd;
    }
    let h = base + d, road = 0, roadOn = false, roadCls = '', roadD = Infinity;
    // a road: its bed follows the real shape (and the dunes, for a 4WD track) without the small bumps, and the
    // ground eases back to the bush across its shoulders
    if (roads && base > 0.4) {
      const n = roads.nearest(X, Z, 24);
      if (n) {
        const C = n.route.C, b = roads.blend(n.d, C);
        if (b > 0) { h += (base + (C.keepDunes ? dd : 0) + 0.12 - h) * b; road = b; roadOn = roads.onRoad(n.d, C); roadCls = n.route.cls; roadD = n.d; }
      }
    }
    // a town's street: its bed level with the real shape too; its footpaths and verges count as the street
    let built = 0, paved = 0;
    if (streets && base > 0.4) {
      const n = streets.nearest(X, Z, 12);
      if (n) {
        const C = n.route.C, b = streets.blend(n.d, C);
        if (b > 0) {
          h += (base + 0.12 - h) * b;
          if (b > road) { road = b; roadCls = n.route.cls; roadD = n.d; roadOn = n.d <= C.w / 2 + (n.route.cls === 'street' ? 3.2 : 0.6); }
        }
      }
    }
    if (townInfo && base > 0.4) { const t = townInfo(X, Z); if (t) { built = t.built; paved = t.paved; } }
    const sea = h < 0 && ckm < 25;                  // a low spot far inland is a dry lake bed, not the sea
    if (!sea) h = Math.max(h, LAND_MIN); else if (sea3) h = -sea3.bedDepth(X, Z, -h, tune3.shelf);   // drop-offs and reef past the shelf (sea.js)
    Object.assign(P, { lat, lon, h, base, slope, rain, dune, ridge, ckm, sea, water: sea ? 0 : -Infinity, rock: smooth(0.32, 0.6, slope) * (1 - road) * (1 - built), road, roadOn, roadCls, roadD, built, paved });
    if (needSurface) {
      P.beach = P.sea ? 0 : (1 - smooth(1.2, 3.2, h)) * (1 - smooth(0.04, 0.12, slope)) * (ckm < 20 ? 1 : 0);
      P.surf = surfaceOf(P);
    }
    return P;
  }
  function surfaceOf(p) {
    if (p.sea) return 'water';
    if (p.roadOn) {
      if (p.roadCls === 'bitumen' || p.roadCls === 'street') return 'bitumen';
      if (p.roadCls === 'gravel' || p.roadCls === 'lane') return 'gravel';
      if (p.beach > 0.5) return p.h < 0.8 ? 'wetsand' : 'sand';   // a 4WD track: the beach, the dunes, or red dirt
      return p.dune > 0.35 ? 'sand' : 'dirt';
    }
    if (p.beach > 0.5) return p.h < 0.8 ? 'wetsand' : 'sand';
    if (p.paved > 0.7) return 'bitumen';                 // a city's plazas and car parks
    if (p.built > 0.5 && p.rain > 0.2) return 'grass';    // lawns and gardens
    if (p.rock > 0.5) return 'rock';
    if (p.dune > 0.35) return 'sand';
    if (p.rain > 0.45) return 'grass';
    return 'dirt';
  }
  const COL = {
    red: [0.62, 0.27, 0.15], redDark: [0.45, 0.19, 0.11], ochre: [0.70, 0.45, 0.25], spinifex: [0.62, 0.55, 0.33],
    dryGrass: [0.62, 0.55, 0.36], green: [0.30, 0.38, 0.19], forest: [0.18, 0.26, 0.14], beach: [0.92, 0.86, 0.72],
    wet: [0.66, 0.60, 0.48], rock: [0.55, 0.42, 0.33], rockGrey: [0.48, 0.46, 0.43], duneRed: [0.80, 0.42, 0.20],
    alpine: [0.40, 0.44, 0.30], shallow: [0.50, 0.78, 0.74], deep: [0.10, 0.28, 0.36],
  };
  const mixc = (a, b, t) => { t = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  /** Ground colour (linear 0..1 RGB) for the point groundAt last filled, into out. */
  function colorOf(X, Z, out) {
    const p = P, n = vnoise(X / 9, Z / 9) * 0.5 + vnoise(X / 70, Z / 70) * 0.5;
    let c;
    if (p.sea) c = mixc(COL.shallow, COL.deep, -p.h / 8);
    else {
      // soil: red in the dry north and centre, browner and greyer to the south and east
      const soil = mixc(mixc(COL.red, COL.redDark, 0.3 + 0.3 * n), COL.ochre, smooth(-28, -37, p.lat) * 0.7);
      let veg = p.rain < 0.35 ? mixc(COL.spinifex, COL.dryGrass, p.rain / 0.35) : mixc(COL.dryGrass, COL.green, (p.rain - 0.35) / 0.4);
      if (p.rain > 0.72) veg = mixc(veg, COL.forest, (p.rain - 0.72) / 0.2);
      c = mixc(soil, veg, clamp(0.25 + p.rain * 0.9 + 0.2 * n, 0, 0.92));
      if (p.dune > 0) c = mixc(c, COL.duneRed, p.dune * 0.8);
      if (p.h > 1300) c = mixc(c, COL.alpine, smooth(1300, 1700, p.h));
      c = mixc(c, p.lat < -30 ? COL.rockGrey : COL.rock, p.rock);
      if (p.beach > 0) c = mixc(c, p.h < 0.8 ? COL.wet : COL.beach, smooth(0.2, 0.7, p.beach));
    }
    const k = 0.92 + 0.12 * n;
    out[0] = c[0] * k; out[1] = c[1] * k; out[2] = c[2] * k;
    return out;
  }
  // The near tiles wear world.js's photographed ground layers. LAYERS is world.js's order (checked when drawing).
  const LAYERS = ['pindan', 'rock', 'sand', 'wetsand', 'grass', 'mud', 'gravel', 'creekbed'];
  /** How much the ground at a point is a city's or a main street's grey crushed rock rather than its red dirt: what
   *  shows in the seams between the asphalt, the kerbs and the paving. */
  function crushed(p) { return p.sea ? 0 : smooth(0.35, 0.6, p.paved); }
  /** The tint that turns the red gravel photograph grey (vertex colours, linear, may pass 1). */
  const CRUSHED = [0.52, 1.24, 2.2];
  /** Layer weights (LAYERS order, summing to 1) for the point groundAt last filled; returns its wetness 0..1. Pure. */
  function weightsOf(p, X, Z, out) {
    out.fill(0);
    if (p.sea) { out[2] = 0.6; out[3] = 0.4; return 1; }
    if (p.beach > 0.5) { if (p.h < 0.8) { out[3] = 1; return 0.5; } out[2] = 1; return 0; }
    const n1 = vnoise(X / 23, Z / 23), n2 = vnoise(X / 9 + 40, Z / 9 - 7);
    const straw = clamp(smooth(0.12, 0.55, p.rain) * (0.75 + 0.35 * n1) + smooth(0.5, 0.8, p.rain) * 0.5, 0, 0.97);   // grass cover thickens with rain
    out[0] = 1 - straw * (0.7 + 0.3 * smooth(0.45, 0.7, p.rain)); out[4] = straw;       // and hides the red soil in the wet out[6] = Math.max(0, n2 - 0.3) * 1.2 * (1 - p.rain);
    if (p.dune > 0) {                                     // bare sand crests, spinifex and pindan in the swales
      const sd = clamp(p.dune * (0.35 + 0.75 * p.ridge), 0, 1), red = 1 - smooth(-29, -32, p.lat);
      for (let k = 0; k < 8; k++) out[k] *= 1 - sd;
      // the inland ridges are iron-stained red sand: the pale layer mixed with pindan (which world.js's shader
      // also stains where the two meet); the southern dunefields keep paler sand
      out[2] += sd * (1 - 0.6 * red); out[0] += sd * 0.6 * red;
    }
    if (p.rock > 0) { for (let k = 0; k < 8; k++) out[k] *= 1 - p.rock; out[1] += p.rock; }
    if (p.road > 0 && p.roadCls !== 'track') { const r = p.road * 0.9; for (let k = 0; k < 8; k++) out[k] *= 1 - r; out[6] += r; }
    if (p.built > 0) {   // in town: lawns where it rains enough to water them, grey paving in the city
      const lawn = p.built * (1 - p.paved) * (0.3 + 0.7 * smooth(0.15, 0.55, p.rain)) * (1 - p.road), pv = p.paved * (1 - p.road);
      for (let k = 0; k < 8; k++) out[k] *= 1 - lawn - pv * 0.9;
      out[4] += lawn; out[6] += pv * 0.9;
      const cr = crushed(p); if (cr > 0) { for (let k = 0; k < 8; k++) out[k] *= 1 - cr; out[6] += cr; }   // up to the asphalt's edge, road shoulders too
    }
    let sum = 0; for (let k = 0; k < 8; k++) sum += out[k];
    for (let k = 0; k < 8; k++) out[k] /= sum;
    return 0;
  }
  /** A tint on the photographed layers (the near tiles' vertex colour), for the point groundAt last filled. Pure.
   *  The layers are photographs of Pilbara red country; this greens the wet tropics and the east, browns the
   *  south, reddens the desert sand, and gives the sea floor its colour. */
  function tintOf(p, out) {
    if (p.sea) { const c = mixc(COL.shallow, COL.deep, -p.h / 8); out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; return out; }
    let c = [1, 1, 1];
    c = mixc(c, [0.6, 0.88, 0.52], smooth(0.4, 0.85, p.rain));
    c = mixc(c, [0.5, 0.72, 0.42], smooth(0.75, 0.95, p.rain));   // forest floor, darker
    c = mixc(c, [0.88, 0.97, 1.08], smooth(-29, -36, p.lat) * 0.7);
    // the inland dunefields' sand is deep orange-red: crests full, swales a little. Vertex colours are linear,
    // so this is a gentle-looking number that reads strongly on screen
    if (p.dune > 0) c = mixc(c, [1.0, 0.6, 0.4], p.dune * (0.3 + 0.7 * p.ridge) * (1 - smooth(-29, -32, p.lat)));
    if (p.h > 1100) c = mixc(c, [0.85, 0.98, 0.85], smooth(1100, 1600, p.h));
    if (p.road > 0 && p.roadCls !== 'track') c = mixc(c, [1, 1, 1], p.road * 0.8);   // road gravel is not greened
    if (p.built > 0) {   // watered lawns are greener than the bush around them; paving is grey
      c = mixc(c, [0.62, 0.92, 0.5], p.built * (1 - p.paved) * (1 - p.road) * (0.25 + 0.6 * smooth(0.15, 0.55, p.rain)));
      c = mixc(c, [0.92, 0.92, 0.95], p.paved * (1 - p.road) * 0.8);
      c = mixc(c, CRUSHED, crushed(p));
    }
    out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
    return out;
  }
  /** How much of the ground trees hide when seen from afar, 0..1, for the point groundAt last filled. Pure. */
  function treeCover(p) {
    if (p.sea || p.beach > 0.5) return 0;
    return clamp(0.04 + 0.8 * smooth(0.5, 0.92, p.rain) * (1 - p.rock * 0.6) * (1 - p.dune), 0, 0.85);
  }
  const CANOPY = [0.05, 0.075, 0.04];   // eucalypt canopy from afar, linear
  /** A far tile's vertex colour: the layers' mean colours by weight, times the tint (into tint). Pure. */
  function mixMeans(means, w, tint, sea) {
    if (sea) return tint;   // the sea floor: the tint is its colour
    let r = 0, g = 0, b = 0;
    for (let k = 0; k < 8; k++) { r += w[k] * means[k][0]; g += w[k] * means[k][1]; b += w[k] * means[k][2]; }
    tint[0] *= r; tint[1] *= g; tint[2] *= b;
    return tint;
  }
  /** The layers' ground position: the hero frame wrapped every TP_WRAP metres, unwrapped over the 4 km map
   *  (whose own cells use plain hero coordinates) so the two meet without a seam. */
  const TP_WRAP = 7168, TP_HALF = 3584;
  const wrapTP = (v) => (((v + TP_HALF) % TP_WRAP) + TP_WRAP) % TP_WRAP - TP_HALF;
  /** Hero frame (world.js x, z) to latitude and longitude. */
  function toGeoHero(x, z) { return Geo.toGeo(x + ANCHOR.x, z + ANCHOR.z); }
  /** Latitude and longitude to the hero frame. */
  function toHero(lat, lon) { const p = Geo.toGame(lat, lon); return { x: p.x - ANCHOR.x, z: p.z - ANCHOR.z }; }

  // ---- Part 2: loading and drawing (browser) --------------------------------------------------------
  async function decodeHere(pack) {
    const blob = await (await fetch('data:application/octet-stream;base64,' + pack.data)).blob();
    const buf = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return unpredict(new Uint16Array(buf), pack.meta.w, pack.meta.h);
  }
  // Decoding on the page's own thread runs as hundreds of small steps, each waiting behind a frame of the game, so a
  // pack took minutes while the game drew. A worker (made from this source, so it also works from file://) does it
  // in one go off the page; where workers are not allowed it falls back to decoding here.
  let decoder = null;
  function makeDecoder() {
    const src = 'const unpredict = ' + unpredict.toString() + ';\n' +
      'self.onmessage = async (e) => { const { id, data, w, h } = e.data; try {' +
      ' const t0 = performance.now(); let u8;' +
      ' if (Uint8Array.fromBase64) u8 = Uint8Array.fromBase64(data);' +
      ' else { const bin = atob(data); u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); }' +
      " const t1 = performance.now(), buf = await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();" +
      ' const t2 = performance.now(), v = unpredict(new Uint16Array(buf), w, h), t3 = performance.now();' +
      ' self.postMessage({ id, v, ms: [Math.round(t1 - t0), Math.round(t2 - t1), Math.round(t3 - t2)] }, [v.buffer]);' +
      ' } catch (err) { self.postMessage({ id, error: String((err && err.message) || err) }); } };';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url); URL.revokeObjectURL(url);
    return w;
  }
  function decodeAway(pack) {
    return new Promise((ok, no) => {
      if (!decoder) decoder = makeDecoder();
      const id = pack.meta.id;
      const on = (e) => { if (e.data.id !== id) return; decoder.removeEventListener('message', on); if (e.data.error) no(new Error(e.data.error)); else { state.decodeMs.push(e.data.ms); ok(e.data.v); } };
      decoder.addEventListener('message', on);
      decoder.onerror = (e) => { e.preventDefault && e.preventDefault(); no(new Error('decoder worker failed')); };
      decoder.postMessage({ id, data: pack.data, w: pack.meta.w, h: pack.meta.h });
    });
  }
  async function decodePack(pack) {
    if (typeof Worker !== 'undefined' && state.worker !== false) {
      try { const v = await decodeAway(pack); state.worker = true; return v; }
      catch (e) { state.worker = false; state.workerWhy = e.message || String(e); }
    }
    return decodeHere(pack);
  }
  /** The height packs, coarse first. Each is a script that adds itself to window.DEM_PACKS (file:// safe). */
  const PACKS = ['assets/dem-aus30.js', 'assets/dem-cape3.js'];
  function addScript(src) {
    return new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src + ' did not load'));
      document.body.appendChild(s);
    });
  }
  /** Loads the packs in the background, then decodes every pack in window.DEM_PACKS, coarse first. */
  async function load(srcs = PACKS) {
    const t0 = performance.now();
    try {
      state.phase = 'download';
      for (const src of srcs) await addScript(src);
      const packs = Object.values(window.DEM_PACKS || {}).sort((a, b) => b.meta.step - a.meta.step);
      if (!packs.length) throw new Error('no height packs loaded');
      state.phase = 'decode'; state.fetchMs = Math.round(performance.now() - t0);
      for (const p of packs) { addGrid(p.meta, await decodePack(p)); p.data = null; }
      if (decoder) { decoder.terminate(); decoder = null; }
      state.ready = true; state.phase = 'ready';
    } catch (e) { state.error = e.message || String(e); }
    state.loadMs = Math.round(performance.now() - t0);
    return state.ready;
  }

  // Terrain tiles: a quadtree around the player. A tile splits while the player is nearer than SPLIT x its size;
  // leaves are 33 x 33 vertex meshes with skirts, built in world.js's hero frame with local vertices (the mesh
  // sits at its corner), so the numbers stay small wherever in Australia it is.
  const ROOT = 32768, LEAF = 128, SEG = 32, SPLIT = 1.1;   // leaves near the player: 4 m between vertices
  const tiles = new Map();          // key -> { key, x0, z0, size, mesh, pending }
  const stale = new Set();          // keys of tiles to build again: the ground under them changed (refreshNear)
  let queue = [], mat = null, nearMat = null, group = null;
  const uniforms = { uOrigin: { value: null }, tDetail: { value: null } };
  function tileKey(x0, z0, size) { return size + ':' + x0 + ':' + z0; }
  /** The quadtree's leaves around (px, pz) out to view metres: { x0, z0, size, d }. Pure. */
  function leaves(px, pz, out, view = ROOT * 1.5, split = SPLIT) {
    const r0i = Math.floor(px / ROOT), r0j = Math.floor(pz / ROOT);
    const walk = (x0, z0, size) => {
      const dx = Math.max(x0 - px, 0, px - (x0 + size)), dz = Math.max(z0 - pz, 0, pz - (z0 + size)), d = Math.hypot(dx, dz);
      if (d > view) return;
      if (size > LEAF && d < size * split) { const h = size / 2; walk(x0, z0, h); walk(x0 + h, z0, h); walk(x0, z0 + h, h); walk(x0 + h, z0 + h, h); }
      else out.push({ x0, z0, size, d });
    };
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) walk((r0i + i) * ROOT, (r0j + j) * ROOT, ROOT);
    return out;
  }
  // Wherever a streamed cell of the 4 km map is drawn, the tiles step aside (world.js's 16 x 16 loaded-cell mask).
  const MASK_V = ['#include <common>\nvarying vec2 vHero; uniform vec2 uOrigin;', '#include <begin_vertex>\nvHero = (modelMatrix * vec4(position, 1.0)).xz + uOrigin;'];
  const MASK_F = ['#include <common>\nvarying vec2 vHero; uniform sampler2D tLoaded; uniform float uHalf;', `#include <clipping_planes_fragment>
          vec2 cuv = (vHero + uHalf) / (2.0 * uHalf);
          if (cuv.x > 0.0 && cuv.y > 0.0 && cuv.x < 1.0 && cuv.y < 1.0 && texture2D(tLoaded, cuv).r > 0.5) discard;`];
  function addMask(sh, world) {
    Object.assign(sh.uniforms, world.farU, { uOrigin: uniforms.uOrigin });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', MASK_V[0]).replace('#include <begin_vertex>', MASK_V[1]);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', MASK_F[0]).replace('#include <clipping_planes_fragment>', MASK_F[1]);
  }
  /** world.js's tiled terrain material with the loaded-cell mask added. */
  function maskMaterial(m, world) {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { prev(sh, r); addMask(sh, world); };
    m.customProgramCacheKey = () => 'aus-near-terrain';
    return m;
  }
  function makeMaterial(world) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {   // tileable grain for the ground at any distance
      const n = 0.5 + 0.22 * vnoise(x / 4 % 64, y / 4 % 64) + 0.14 * vnoise(x / 1.3, y / 1.3) + 0.08 * hash2(x, y);
      const o = (y * 256 + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = clamp(n, 0, 1) * 255; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
    uniforms.tDetail.value = t; uniforms.uOrigin.value = new THREE.Vector2();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      addMask(sh, world);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aDuv; varying vec2 vDuv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDuv = aDuv;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vDuv; uniform sampler2D tDetail;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float gr = texture2D(tDetail, vDuv).r * 0.6 + texture2D(tDetail, vDuv * 0.137).r * 0.4;
          diffuseColor.rgb *= 0.78 + 0.44 * gr;`);
      if (world.hazeFog) world.hazeFog(sh);
    };
    m.customProgramCacheKey = () => 'aus-far-terrain';
    return m;
  }
  /** Builds one tile's mesh over a few frames (a generator, like world.js's cells). Tiles up to NEAR metres wear the
   *  photographed ground layers (world.js's terrain shader); bigger, farther ones are vertex-coloured. */
  const NEAR = 256;
  function* buildTile(t, world) {
    const N = SEG, sp = t.size / N, W = N + 3, hs = new Float64Array(W * W), tmp = [0, 0, 0], near = t.size <= NEAR;
    const nv = (N + 1) * (N + 1), skirt = 4 * N, tot = nv + skirt;
    const pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), col = new Float32Array(tot * 3), duv = new Float32Array(tot * 2);
    const w0 = near ? new Float32Array(tot * 4) : null, w1 = near ? new Float32Array(tot * 4) : null;
    const wet = near ? new Float32Array(tot) : null, rk = near ? new Float32Array(tot) : null, lw = new Float32Array(8);
    const H = world.HALF, band = H + world.CONT_BAND;
    for (let b = 0; b < W; b++) {
      for (let a = 0; a < W; a++) {
        const x = t.x0 + (a - 1) * sp, z = t.z0 + (b - 1) * sp, s = world.sample(x, z);
        hs[b * W + a] = s.h;
        if (a >= 1 && b >= 1 && a <= N + 1 && b <= N + 1) {
          const v = (b - 1) * (N + 1) + (a - 1);
          if (near) {
            const e = Math.max(Math.abs(x), Math.abs(z));
            if (e < band) {   // on the map or its blend: the map's own weights, the tint fading in
              wet[v] = world.layerWeights(x, z, s.h, lw); rk[v] = s.rock;
              const k = smooth(H, band, e); if (k > 0) { tintOf(P, tmp); tmp[0] = lerp(1, tmp[0], k); tmp[1] = lerp(1, tmp[1], k); tmp[2] = lerp(1, tmp[2], k); } else tmp[0] = tmp[1] = tmp[2] = 1;
            } else { wet[v] = weightsOf(P, x + ANCHOR.x, z + ANCHOR.z, lw); rk[v] = P.rock; tintOf(P, tmp); }
            w0.set(lw.subarray(0, 4), v * 4); w1.set(lw.subarray(4, 8), v * 4);
          } else if (world.layerMeans && Math.max(Math.abs(x), Math.abs(z)) >= band) {   // the near tiles' look, averaged
            weightsOf(P, x + ANCHOR.x, z + ANCHOR.z, lw); tintOf(P, tmp); mixMeans(world.layerMeans, lw, tmp, P.sea);
            const tc = treeCover(P); tmp[0] = lerp(tmp[0], CANOPY[0], tc); tmp[1] = lerp(tmp[1], CANOPY[1], tc); tmp[2] = lerp(tmp[2], CANOPY[2], tc);
          } else world.colorAt(x, z, s.h, 0, tmp);
          col[v * 3] = tmp[0]; col[v * 3 + 1] = tmp[1]; col[v * 3 + 2] = tmp[2];
        }
      }
      if (b % 8 === 7) yield;
    }
    const rep = Math.max(1, Math.round(t.size / 64));   // detail grain repeats a whole number of times a tile
    const tx0 = wrapTP(t.x0), tz0 = wrapTP(t.z0);
    for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) {
      const v = b * (N + 1) + a, h = hs[(b + 1) * W + a + 1];
      pos[v * 3] = a * sp; pos[v * 3 + 1] = h; pos[v * 3 + 2] = b * sp;
      const hx = (hs[(b + 1) * W + a + 2] - hs[(b + 1) * W + a]) / (2 * sp), hz = (hs[(b + 2) * W + a + 1] - hs[b * W + a + 1]) / (2 * sp);
      const l = Math.hypot(hx, 1, hz); nor[v * 3] = -hx / l; nor[v * 3 + 1] = 1 / l; nor[v * 3 + 2] = -hz / l;
      if (!near) { const sl = 1 - 1 / l; col[v * 3] *= 1 - sl * 0.3; col[v * 3 + 1] *= 1 - sl * 0.4; col[v * 3 + 2] *= 1 - sl * 0.4; }
      if (near) { duv[v * 2] = tx0 + a * sp; duv[v * 2 + 1] = tz0 + b * sp; }   // the layers' ground position (aTP)
      else { duv[v * 2] = a / N * rep; duv[v * 2 + 1] = b / N * rep; }
    }
    const idx = [];
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const v = b * (N + 1) + a; idx.push(v, v + N + 1, v + 1, v + 1, v + N + 1, v + N + 2); }
    const edge = [];
    for (let a = 0; a < N; a++) edge.push(a);
    for (let b = 0; b < N; b++) edge.push(b * (N + 1) + N);
    for (let a = N; a > 0; a--) edge.push(N * (N + 1) + a);
    for (let b = N; b > 0; b--) edge.push(b * (N + 1));
    const drop = Math.max(6, t.size / 24);
    for (let k = 0; k < edge.length; k++) {
      const v = edge[k], w = edge[(k + 1) % edge.length], o = nv + k;
      pos[o * 3] = pos[v * 3]; pos[o * 3 + 1] = pos[v * 3 + 1] - drop; pos[o * 3 + 2] = pos[v * 3 + 2];
      nor.set(nor.subarray(v * 3, v * 3 + 3), o * 3); col.set(col.subarray(v * 3, v * 3 + 3), o * 3); duv.set(duv.subarray(v * 2, v * 2 + 2), o * 2);
      if (near) { w0.set(w0.subarray(v * 4, v * 4 + 4), o * 4); w1.set(w1.subarray(v * 4, v * 4 + 4), o * 4); wet[o] = wet[v]; rk[o] = rk[v]; }
      idx.push(v, o, w, w, o, nv + (k + 1) % edge.length);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (near) {
      geo.setAttribute('aTP', new THREE.BufferAttribute(duv, 2)); geo.setAttribute('aW0', new THREE.BufferAttribute(w0, 4));
      geo.setAttribute('aW1', new THREE.BufferAttribute(w1, 4)); geo.setAttribute('aWet', new THREE.BufferAttribute(wet, 1));
      geo.setAttribute('aRock', new THREE.BufferAttribute(rk, 1));
    } else geo.setAttribute('aDuv', new THREE.BufferAttribute(duv, 2));
    geo.setIndex(idx); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, near ? nearMat : mat); mesh.position.set(t.x0, 0, t.z0); mesh.receiveShadow = t.size <= 1024;
    mesh.name = 'aus ' + t.key; mesh.renderOrder = -1;
    t.mesh = mesh;
  }
  /** Works through queue from the front for up to budgetMs, a slice at a time: make(job) returns the generator that
   *  builds a job, done(job) takes it once built. The builder belongs to its own job, so one dropped half built and
   *  asked for again starts afresh. (Told apart by name, the old builder finished the dropped copy and handed over
   *  the new one empty.) */
  function work(queue, make, done, budgetMs, now = () => performance.now()) {
    const t0 = now();
    while (queue.length && now() - t0 < budgetMs) {
      const job = queue[0]; if (!job.gen) job.gen = make(job);
      if (job.gen.next().done) { queue.shift(); job.gen = null; done(job); }
    }
  }
  /** Keeps the tiles around the player (hero frame px, pz), building nearest first within budgetMs. */
  function update(world, px, pz, budgetMs, view, split) {
    if (!state.ready) return;
    if (!mat) {
      mat = makeMaterial(world); nearMat = maskMaterial(world.tiledTerrainMaterial(), world);
      group = new THREE.Group(); group.name = 'australia'; world.root.add(group);
      if (world.LAYERS.join() !== LAYERS.join()) console.warn('aus.js: world.js ground layers changed order', world.LAYERS);
    }
    uniforms.uOrigin.value.set(world.origin.x, world.origin.z);
    const want = leaves(px, pz, [], view, split), wantKeys = new Set();
    for (const w of want) {
      w.key = tileKey(w.x0, w.z0, w.size); wantKeys.add(w.key);
      if ((!tiles.has(w.key) || stale.has(w.key)) && !queue.some(q => q.key === w.key)) queue.push(w);
    }
    queue = queue.filter(q => wantKeys.has(q.key));
    for (const q of queue) q.d = Math.max(0, Math.hypot(q.x0 + q.size / 2 - px, q.z0 + q.size / 2 - pz) - q.size * 0.7);
    queue.sort((a, b) => a.d - b.d);
    work(queue, job => buildTile(job, world), job => {
      group.add(job.mesh);
      const old = tiles.get(job.key); if (old && old !== job) { group.remove(old.mesh); old.mesh.geometry.dispose(); }   // a rebuilt tile replaces the old
      tiles.set(job.key, job); stale.delete(job.key);
    }, budgetMs);
    // drop tiles no longer wanted once whatever replaces them is drawn (no holes while the queue catches up)
    if (!queue.length) for (const [k, t] of tiles) if (!wantKeys.has(k)) { group.remove(t.mesh); t.mesh.geometry.dispose(); tiles.delete(k); stale.delete(k); }
    for (const [, t] of tiles) t.mesh.visible = !world.isCovered(t.x0, t.z0, t.x0 + t.size, t.z0 + t.size);   // under the map's own cells
    if (!queue.length) state.covered = true;   // every wanted tile has been drawn once: the old far country can go
    state.tiles = tiles.size; state.building = queue.length;
  }

  // ---- Part 2b: the roads (browser) ---------------------------------------------------------------
  // The highways, gravel roads and tracks near the player as ribbons laid on the ground: 256 m pieces of each route,
  // sampled every few metres, built nearest first and dropped when far. Each piece sits at an origin snapped to the
  // ground layers' 7168 m repeat, so the photographed gravel and ruts run on without a seam and the numbers stay small.
  const RCHUNK = 256;
  /** One ribbon along a route from a0 to a1 (m along it), hw metres each side of its centre line, lifted over the
   *  ground; null when all of it lies on the map (which draws its own roads). Built at an origin snapped to the
   *  ground layers' repeat so the textures run on without a seam. */
  const EDGES = [-1, 1], FOOT = [-1, -0.77, -0.54, 0.54, 0.77, 1];   // a footpath's: its kerbs and the verge's outer edge
  function strip(world, route, a0, a1, hw, lift, step, mat, div, cols = EDGES) {
    // cols: where the ribbon has vertices across it, -1 (left edge) to 1 (right edge); a wide ribbon over ground
    // that is not flat across (a street's raised crown) needs some between its edges or the ground shows through
    const nets = route.net, H = world.HALF - 2, C = cols.length;
    const mid = nets.pointAt(route, (a0 + a1) / 2), ox = Math.round((mid.x - ANCHOR.x) / TP_WRAP) * TP_WRAP, oz = Math.round((mid.z - ANCHOR.z) / TP_WRAP) * TP_WRAP;
    const pos = [], uv = [], mix = [], idx = [], n = Math.max(1, Math.ceil((a1 - a0) / step));
    let prev = false;
    for (let k = 0; k <= n; k++) {
      const a = a0 + (a1 - a0) * k / n, p = nets.pointAt(route, a, 10), x = p.x - ANCHOR.x, z = p.z - ANCHOR.z;
      if (Math.max(Math.abs(x), Math.abs(z)) < H) { prev = false; continue; }   // the map draws its own roads
      const v = pos.length / 3, vv = ((a0 % 4096) + (a - a0)) / div;
      for (const f of cols) {
        const px = x + f * p.uz * hw, pz = z - f * p.ux * hw, sp = world.sample(px, pz);
        pos.push(px - ox, sp.h + lift, pz - oz); uv.push((f + 1) / 2, vv); mix.push(sp.surf === 'sand' || sp.surf === 'wetsand' ? 1 : 0, 0);
      }
      if (prev) for (let c = 0; c < C - 1; c++) { const q = v - C + c; idx.push(q, v + c, q + 1, q + 1, v + c, v + c + 1); }
      prev = true;
    }
    if (!idx.length || !mat) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aMix', new THREE.Float32BufferAttribute(mix, 2)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.position.set(ox, 0, oz); m.receiveShadow = true; m.renderOrder = 1;
    return m;
  }
  /** A highway, gravel road or track: one ribbon a little wider than its carriageway. */
  function buildRoadPiece(q, world, step) {
    const route = q.route, C = route.C, a0 = q.k * RCHUNK, a1 = Math.min(route.len, a0 + RCHUNK);
    const hw = C.mat === 'highway' ? C.w / 2 + 0.25 : C.mat === 'gravel' ? C.w / 2 + 1.4 : C.w / 2 + 0.8;
    const m = strip(world, route, a0, a1, hw, C.mat === 'highway' ? 0.06 : 0.04, step, world.roadMaterial(C.mat), C.mat === 'highway' ? 16 : 8);
    if (m) m.name = 'road ' + route.id + ' ' + q.k;
    return m;
  }
  /** A town's street: the footpaths and verges under it, then the asphalt (streets across the main road a hair
   *  lower than those along it, so where they cross neither flickers); a locality's lane is one gravel ribbon. */
  function buildStreetPiece(q, world, step) {
    const route = q.route, C = route.C, a0 = q.k * RCHUNK, a1 = Math.min(route.len, a0 + RCHUNK);
    if (route.cls === 'lane') { const m = strip(world, route, a0, a1, C.w / 2 + 0.6, 0.04, step, world.roadMaterial('gravel'), 8); if (m) m.name = 'lane ' + route.id; return m; }
    const g = new THREE.Group(); g.name = 'street ' + route.id + ' ' + q.k;
    const foot = strip(world, route, a0, a1, C.w / 2 + 3.2, 0.05, step, world.roadMaterial('footpath'), 2 * (C.w / 2 + 3.2), FOOT);
    const top = strip(world, route, a0, a1, C.w / 2, 0.08, step, world.roadMaterial(route.id.indexOf(':x') > 0 ? 'streetX' : 'street'), 8);
    if (foot) g.add(foot); if (top) g.add(top);
    return g.children.length ? g : null;
  }
  /** A set of ribbons kept around the player for one road network (the highways, or the towns' streets). */
  function ribbons(name, netOf, build) {
    const pieces = new Map();
    let queue = [], grp = null;
    const drop = (m) => { if (!m) return; grp.remove(m); m.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); };
    /** Keeps the pieces within dist metres of (px, pz) (hero frame), building nearest first within budgetMs. */
    function update(world, px, pz, budgetMs, dist, step = 6) {
      const net = netOf();
      if (!state.ready || !net || !world.roadMaterial) return 0;
      if (!grp) { grp = new THREE.Group(); grp.name = name; world.root.add(grp); }
      const want = new Set();
      for (const s of net.stretches(px + ANCHOR.x, pz + ANCHOR.z, dist)) {
        s.route.net = net;
        for (let k = Math.floor(s.a0 / RCHUNK); k <= Math.floor(Math.min(s.a1, s.route.len - 0.01) / RCHUNK); k++) {
          const key = s.route.id + ':' + k; want.add(key);
          if (!pieces.has(key) && !queue.some(q => q.key === key)) queue.push({ key, route: s.route, k, d: 0 });
        }
      }
      for (const [k, m] of pieces) if (!want.has(k)) { drop(m); pieces.delete(k); }
      queue = queue.filter(q => want.has(q.key));
      for (const q of queue) { const p = net.pointAt(q.route, (q.k + 0.5) * RCHUNK); q.d = Math.hypot(p.x - ANCHOR.x - px, p.z - ANCHOR.z - pz); }
      queue.sort((a, b) => a.d - b.d);
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < budgetMs) {
        const q = queue.shift(), m = build(q, world, step);
        if (m) { const c = net.pointAt(q.route, (q.k + 0.5) * RCHUNK); m.userData.c = [c.x - ANCHOR.x, c.z - ANCHOR.z]; }
        pieces.set(q.key, m); if (m) grp.add(m);
      }
      return pieces.size;
    }
    /** Drops every piece (the network changed, or a jump across the country). */
    function clear() { for (const [, m] of pieces) if (grp) drop(m); pieces.clear(); queue = []; }
    /** Drops the pieces within r metres of (x, z) (hero frame): the ground under them changed. */
    function clearNear(x, z, r) {
      for (const [k, m] of pieces) if (m && m.userData.c && Math.hypot(m.userData.c[0] - x, m.userData.c[1] - z) < r + RCHUNK) { drop(m); pieces.delete(k); }
    }
    return { update, clear, clearNear, get size() { return pieces.size; } };
  }
  const roadRibbons = ribbons('australia roads', () => roads, buildRoadPiece), streetRibbons = ribbons('town streets', () => streets, buildStreetPiece);
  /** Keeps the highway, gravel road and track pieces within dist metres of (px, pz) (hero frame). */
  function updateRoads(world, px, pz, budgetMs, dist, step = 6) { return roadRibbons.update(world, px, pz, budgetMs, dist, step); }
  /** Keeps the towns' street pieces within dist metres of (px, pz) (hero frame). */
  function updateStreets(world, px, pz, budgetMs, dist, step = 6) { return streetRibbons.update(world, px, pz, budgetMs, dist, step); }
  /** Drops every road piece (after the ground under them changed, or a jump across the country). */
  function clearRoads() { roadRibbons.clear(); streetRibbons.clear(); }
  /** The ground within r metres of (x, z) (hero frame) changed (a town laid out over it): its near tiles are built
   *  again (the old ones stay until the new are drawn), its bush replanted and the roads over it laid again. */
  function refreshNear(x, z, r, maxSize = 1024) {
    for (const [k, t] of tiles) if (t.size <= maxSize && x + r > t.x0 && x - r < t.x0 + t.size && z + r > t.z0 && z - r < t.z0 + t.size) stale.add(k);
    for (const q of queue) if (x + r > q.x0 && x - r < q.x0 + q.size && z + r > q.z0 && z - r < q.z0 + q.size) q.gen = null;   // a tile half built over the old ground starts again
    for (const [k, c] of vchunks) if (x + r > c.x0 && x - r < c.x0 + VCHUNK && z + r > c.z0 && z - r < c.z0 + VCHUNK) { vchunks.delete(k); vdirty = true; }
    for (const q of vqueue) q.gen = null; roadRibbons.clearNear(x, z, r); streetRibbons.clearNear(x, z, r);
    return stale.size;
  }

  // ---- Part 3: the bush (browser) -----------------------------------------------------------------
  // Spinifex, saltbush, shrubs, trees, gums, dune grass and boulders scattered over 128 m chunks around the player,
  // chosen by rainfall, dunes, rock and the coast. One instanced mesh a kind, refilled when the chunks change, sits
  // at a snapped centre near the player so its numbers stay small. Trees and big boulders are solid (collidersNear).
  const VCHUNK = 128, VKINDS = ['spinifex', 'saltbush', 'shrub', 'tree', 'gum', 'duneGrass', 'rock'];
  const VCAP = { spinifex: 9000, saltbush: 3000, shrub: 3000, tree: 1600, gum: 3000, duneGrass: 3000, rock: 2000 };
  const vchunks = new Map();
  let vqueue = [], vmeshes = null, vgroup = null, vdirty = false, vcentre = { x: NaN, z: NaN };
  // distance bands: each plant within near m is its full model (and casts shadows), to mid m its simplified
  // model, beyond that its picture on crossed cards (lod.js); small plants change sooner (x their share). step:
  // how far you move before the plants are sorted again
  let vlod = { near: 60, mid: 170, step: 16 }, vlodSeen = -1, vlodMeshes = {};
  const VNEAR = { spinifex: 0.5, saltbush: 0.5, shrub: 0.7, tree: 1, gum: 1 };   // kinds with stand-ins, and their share
  const VFARX = 4;   // a far card costs 8 triangles: its band may hold this many times a kind's cap
  /** What grows at the point groundAt last filled, for a uniform random r in 0..1 (null: nothing). Pure. */
  function plantOf(p, r) {
    if (p.sea || p.h < 0.5 || p.road > 0.01) return null;   // nothing grows on a road or its shoulders
    if (p.beach > 0.5) return r < 0.05 ? 'duneGrass' : null;
    if (p.rock > 0.5) return r < 0.14 ? 'rock' : r < 0.3 ? 'spinifex' : r < 0.33 ? 'shrub' : null;
    if (p.dune > 0.3) {
      if (p.ridge > 0.55) return r < 0.07 ? 'duneGrass' : null;   // bare red crests
      return r < 0.34 ? 'spinifex' : r < 0.37 ? 'shrub' : r < 0.385 ? 'tree' : null;   // spinifex swales, a desert oak
    }
    const w = p.rain;
    if (w <= 0.32) return r < 0.28 ? 'spinifex' : r < 0.34 ? 'saltbush' : r < 0.38 ? 'shrub' : r < 0.392 ? 'tree' : r < 0.405 ? 'rock' : null;
    if (w < 0.55) return r < 0.2 ? 'spinifex' : r < 0.26 ? 'shrub' : r < 0.3 ? 'saltbush' : r < 0.33 ? 'tree' : r < 0.36 ? 'gum' : r < 0.37 ? 'rock' : null;
    const g = 0.36 + 0.4 * smooth(0.55, 0.95, w);     // wet: gums thicken toward forest
    return r < 0.08 ? 'shrub' : r < 0.12 ? 'tree' : r < g ? 'gum' : r < g + 0.04 ? 'rock' : null;
  }
  function* buildChunk(c, world, density) {
    const items = {}; for (const k of VKINDS) items[k] = [];
    const cols = [], H = world.HALF, n = Math.round(320 * density), _n = { x: 0, y: 1, z: 0 };
    for (let k = 0; k < n; k++) {
      const x = c.x0 + hash2(c.i * 7919 + k, c.j * 104729 + 11) * VCHUNK, z = c.z0 + hash2(c.j * 3571 + k, c.i * 7727 + 13) * VCHUNK;
      if (Math.max(Math.abs(x), Math.abs(z)) < H + 4) continue;   // the map plants its own cells
      if (vclear.length && vclear.some(q => (x - q.x) * (x - q.x) + (z - q.z) * (z - q.z) < q.r * q.r)) continue;   // a roadhouse's yard
      const s = world.sample(x, z); if (s.water > s.h - 0.1) continue;
      const r = hash2(k * 31 + c.i, k * 17 + c.j), kind = plantOf(P, r);
      if (!kind) continue;
      if (townVeg && P.built > 0) {   // in town: nothing in the streets, the yards' fronts or the city; a few gums out the back
        const tv = townVeg(x + ANCHOR.x, z + ANCHOR.z);
        if (tv === 0 || (tv === 1 && ((kind !== 'gum' && kind !== 'tree') || hash2(k * 7 + c.j, c.i * 3 + k) > 0.45))) continue;
      }
      world.normalAt(x, z, _n); if (_n.y < (kind === 'rock' ? 0.55 : 0.8)) continue;
      const u = hash2(k, c.i + c.j * 131);
      const sc = kind === 'rock' ? 0.5 + u * 1.5 : kind === 'tree' || kind === 'gum' ? 0.8 + u * 0.6 : 0.65 + u * 0.75;
      items[kind].push(x - c.x0, s.h, z - c.z0, sc, u * 6.283);
      if (kind === 'tree' || kind === 'gum') cols.push({ x, z, r: 0.35 * sc, kind: 'tree' });
      else if (kind === 'rock' && sc > 0.9) cols.push({ x, z, r: 0.8 * sc, kind: 'rock', y: s.h, sc, v: 0, yaw: u * 6.283 });
      if (k % 80 === 79) yield;
    }
    c.items = items; c.colliders = cols;
  }
  function vegMeshes(world) {
    vgroup = new THREE.Group(); vgroup.name = 'australia bush'; world.root.add(vgroup);
    vmeshes = {};
    const q = world.quality || {};
    for (const k of VKINDS) {
      const geo = k === 'rock' ? world.vegGeo.rocks[0] : world.vegGeo[k], m = k === 'rock' ? world.rockMat : (world.vegMats[k] || world.vegMat);
      if (!geo || !m) continue;
      const im = new THREE.InstancedMesh(geo, m, VCAP[k]); im.count = 0; im.userData.kind = k === 'rock' ? 'rock' : k;
      im.frustumCulled = false; im.castShadow = !!q.shadows && (k === 'tree' || k === 'gum' || k === 'rock'); im.receiveShadow = k === 'rock';
      vgroup.add(im); vmeshes[k] = im;
    }
    vlodMeshes = {};
  }
  /** The mid and far meshes of a kind, made once its stand-ins exist (null until then: all of it drawn near). */
  function lodMeshesOf(world, k) {
    const L = world.vegLod && world.vegLod[k], had = vlodMeshes[k];
    if (had && had.src === L) return had;
    if (had) { for (const im of [had.mid, had.far]) { vgroup.remove(im); im.dispose(); } delete vlodMeshes[k]; }   // gone, or new ones
    if (!L || !VNEAR[k] || !vmeshes[k]) return null;
    const mk = (part, name) => {
      const im = new THREE.InstancedMesh(part.geo, part.mat, VCAP[k] * (name === 'far' ? VFARX : 1)); im.count = 0; im.frustumCulled = false;
      im.userData.kind = k + '/' + name; im.userData.lod = name;   // not the plain kind: a new model swaps only the near mesh
      im.castShadow = false; im.receiveShadow = false; vgroup.add(im); return im;
    };
    return (vlodMeshes[k] = { mid: mk(L.mid, 'mid'), far: mk(L.far, 'far'), src: L });
  }
  const _m4 = typeof THREE !== 'undefined' ? new THREE.Matrix4() : null, _q4 = typeof THREE !== 'undefined' ? new THREE.Quaternion() : null;
  const _p3 = typeof THREE !== 'undefined' ? new THREE.Vector3() : null, _s3 = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const _up = typeof THREE !== 'undefined' ? new THREE.Vector3(0, 1, 0) : null;
  /** Lays every planted chunk's plants into the meshes, around (cx, cz) (the group's origin), each in the mesh for
   *  its distance from the player at (px, pz): near, mid or far (hero frame). Returns the counts, for the tests. */
  function refillVeg(world, cx, cz, px, pz) {
    vgroup.position.set(cx, 0, cz);
    const cnt = {}, total = {};
    for (const k of VKINDS) { cnt[k] = [0, 0, 0]; total[k] = 0; }
    const meshes = {}, bands = {}, caps = {};
    for (const k of VKINDS) {
      const L = lodMeshesOf(world, k), sh = VNEAR[k] || 1;
      meshes[k] = [vmeshes[k], L && L.mid, L && L.far];
      bands[k] = L ? [(vlod.near * sh) ** 2, (vlod.mid * sh) ** 2] : [Infinity, Infinity];
      // each band its own cap, so a dense forest's far cards cannot crowd out the trees beside the road
      caps[k] = L ? [VCAP[k], VCAP[k], VCAP[k] * VFARX] : [VCAP[k], 0, 0];
    }
    for (const [, c] of vchunks) {
      if (!c.items) continue;
      for (const k of VKINDS) {
        const ms = meshes[k], a = c.items[k], bd = bands[k], cp = caps[k], n = cnt[k]; if (!ms[0]) continue;
        for (let o = 0; o < a.length; o += 5) {
          const wx = c.x0 + a[o], wz = c.z0 + a[o + 2], d2 = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
          const b = d2 < bd[0] ? 0 : d2 < bd[1] ? 1 : 2;
          if (n[b] >= cp[b]) continue;
          _q4.setFromAxisAngle(_up, a[o + 4]); _s3.set(a[o + 3], a[o + 3], a[o + 3]);
          _p3.set(wx - cx, a[o + 1] - (k === 'rock' ? 0.1 * a[o + 3] : 0.05), wz - cz);
          _m4.compose(_p3, _q4, _s3); ms[b].setMatrixAt(cnt[k][b]++, _m4); total[k]++;
        }
      }
    }
    for (const k of VKINDS) for (let b = 0; b < 3; b++) {
      const im = meshes[k][b]; if (!im) continue;
      im.count = cnt[k][b]; im.instanceMatrix.needsUpdate = true;
    }
    vstats.refills++; vstats.counts = cnt;
    return cnt;
  }
  const vstats = { refills: 0, counts: null, ms: 0 };
  /** Keeps the bush off a circle (hero frame): a roadhouse's yard. The chunks it touches are replanted. */
  const vclear = [];
  function keepClear(x, z, r) {
    vclear.push({ x, z, r }); if (vclear.length > 64) vclear.shift();
    for (const [k, c] of vchunks) if (x + r > c.x0 && x - r < c.x0 + VCHUNK && z + r > c.z0 && z - r < c.z0 + VCHUNK) { vchunks.delete(k); vdirty = true; }
    for (const q of vqueue) q.gen = null;   // a chunk half built restarts with the yard in it
  }
  /** Lets the bush grow back over the circles near (x, z) (a roadhouse taken down). */
  function unclear(x, z) { for (let i = vclear.length - 1; i >= 0; i--) if (Math.hypot(vclear[i].x - x, vclear[i].z - z) < 1) vclear.splice(i, 1); }
  /** Keeps the bush planted within dist metres of (px, pz), building chunks nearest first within budgetMs. lod:
   *  { near, mid, step } (metres; see vlod), or leave it out to keep the last. */
  function updateVeg(world, px, pz, budgetMs, dist, density, lod) {
    if (!state.ready || !world.vegGeo) return;
    if (!vmeshes) vegMeshes(world);
    if (lod && (lod.near !== vlod.near || lod.mid !== vlod.mid || lod.step !== vlod.step)) { vlod = Object.assign({}, lod); vdirty = true; }
    const nl = world.vegLod ? Object.keys(world.vegLod).length : 0;
    if (nl !== vlodSeen) { vlodSeen = nl; vdirty = true; }   // stand-ins arrived (or went): sort the plants again
    const ci = Math.floor(px / VCHUNK), cj = Math.floor(pz / VCHUNK), span = Math.ceil(dist / VCHUNK) + 1, want = new Set(), H = world.HALF;
    for (let i = ci - span; i <= ci + span; i++) for (let j = cj - span; j <= cj + span; j++) {
      const x0 = i * VCHUNK, z0 = j * VCHUNK;
      if (x0 >= -H && z0 >= -H && x0 + VCHUNK <= H && z0 + VCHUNK <= H) continue;   // wholly on the map
      const d = Math.hypot(Math.max(x0 - px, 0, px - x0 - VCHUNK), Math.max(z0 - pz, 0, pz - z0 - VCHUNK));
      if (d > dist) continue;
      const key = i + ':' + j; want.add(key);
      if (!vchunks.has(key) && !vqueue.some(q => q.key === key)) vqueue.push({ key, i, j, x0, z0, d });
    }
    for (const [k] of vchunks) if (!want.has(k)) { vchunks.delete(k); vdirty = true; }
    vqueue = vqueue.filter(q => want.has(q.key));
    for (const q of vqueue) q.d = Math.hypot(q.x0 + VCHUNK / 2 - px, q.z0 + VCHUNK / 2 - pz);
    vqueue.sort((a, b) => a.d - b.d);
    work(vqueue, job => buildChunk(job, world, density), job => { vchunks.set(job.key, job); vdirty = true; }, budgetMs);
    const st = Math.max(4, vlod.step || 16), sx = Math.round(px / st) * st, sz = Math.round(pz / st) * st;
    if (vdirty || sx !== vcentre.x || sz !== vcentre.z) {
      vcentre.x = sx; vcentre.z = sz; vdirty = false;
      const t1 = performance.now(); refillVeg(world, sx, sz, sx, sz); vstats.ms = performance.now() - t1;
    }
  }
  /** The continent's solid trees and boulders within 40 m of (x, z) (hero frame), appended to out. */
  function collidersNear(x, z, out) {
    const ci = Math.floor(x / VCHUNK), cj = Math.floor(z / VCHUNK);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const c = vchunks.get(i + ':' + j); if (!c || !c.colliders) continue;
      for (const k of c.colliders) if (Math.abs(k.x - x) < 40 && Math.abs(k.z - z) < 40) out.push(k);
    }
    if (townCols) townCols(x, z, out);   // the towns' houses, shops and towers
    return out;
  }

  return {
    updateVeg, keepClear, unclear, collidersNear, vstats, plantOf, setRoads, setSea, setTowns, updateRoads, updateStreets, clearRoads, refreshNear,
    get roadPieces() { return roadRibbons.size; }, get streetPieces() { return streetRibbons.size; }, get staleTiles() { return stale.size; },
    ANCHOR, state, grids, work, unpredict, addGrid, sampleGrid, heightLL, seaLL, coastKm, rainAt, dunefield, groundAt, colorOf, surfaceOf,
    toGeoHero, toHero, load, update, leaves, weightsOf, tintOf, mixMeans, treeCover, wrapTP, LAYERS, get ready() { return state.ready; },
  };
})();
if (typeof module !== 'undefined') module.exports = Aus;
