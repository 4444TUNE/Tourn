// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-18
//
// The map of all Australia in one flat metric frame (design/research/world-australia-plan.md, section 1).
// Everything authored (places, hero sites, quests, saves) is stored as latitude and longitude; the game runs
// in metres on GDA2020 / GA LCC (EPSG:7845): Lambert Conformal Conic on the GRS80 ellipsoid, standard
// parallels 18 S and 36 S, origin 0 N 134 E, no false easting or northing. Snyder's ellipsoidal formulas
// (Map Projections: A Working Manual, USGS 1987, pp. 107-109). The game frame shifts it so x runs east and
// z runs south from the north-west corner of a 2^22 m root square that holds the whole mainland and
// Tasmania; y is height above sea level. The same square is the root of the tile quadtree (section 1.7).
// Plain maths, double precision, no page and no game state. Checked against PROJ in tests/geo.test.js.
'use strict';
(function () {
  const D = Math.PI / 180;
  const A = 6378137, F = 1 / 298.257222101, E2 = 2 * F - F * F, E = Math.sqrt(E2);   // GRS80
  const LAT1 = -18 * D, LAT2 = -36 * D, LAT0 = 0, LON0 = 134 * D;
  const E0 = -2200000, ROOT = 4194304, N1 = -5100000 + ROOT;   // the root square: x = E - E0, z = N1 - N
  const mf = (p) => Math.cos(p) / Math.sqrt(1 - E2 * Math.sin(p) ** 2);
  const tf = (p) => Math.tan(Math.PI / 4 - p / 2) / Math.pow((1 - E * Math.sin(p)) / (1 + E * Math.sin(p)), E / 2);
  const m1 = mf(LAT1), m2 = mf(LAT2), t1 = tf(LAT1), t2 = tf(LAT2);
  const N = (Math.log(m1) - Math.log(m2)) / (Math.log(t1) - Math.log(t2));   // the cone constant (negative: a southern cone)
  const FF = m1 / (N * Math.pow(t1, N)), RHO0 = A * FF * Math.pow(tf(LAT0), N);

  /** Latitude, longitude (degrees, GDA2020 = WGS84 for a game) to projected easting and northing (metres). */
  function lccForward(lat, lon) {
    const rho = A * FF * Math.pow(tf(lat * D), N), th = N * (lon * D - LON0);
    return { E: rho * Math.sin(th), N: RHO0 - rho * Math.cos(th) };
  }
  /** Projected easting and northing (metres) back to latitude and longitude (degrees). */
  function lccInverse(e, n) {
    const dy = RHO0 - n, rho = Math.sign(N) * Math.hypot(e, dy);
    const th = N < 0 ? Math.atan2(-e, -dy) : Math.atan2(e, dy);
    const t = Math.pow(rho / (A * FF), 1 / N);
    let p = Math.PI / 2 - 2 * Math.atan(t);
    for (let i = 0; i < 12; i++) {
      const q = Math.PI / 2 - 2 * Math.atan(t * Math.pow((1 - E * Math.sin(p)) / (1 + E * Math.sin(p)), E / 2));
      if (Math.abs(q - p) < 1e-13) { p = q; break; }
      p = q;
    }
    return { lat: p / D, lon: (th / N + LON0) / D };
  }
  /** Latitude, longitude (degrees) to the game frame: { x east, z south } in metres from the root's north-west corner. */
  function toGame(lat, lon) { const p = lccForward(lat, lon); return { x: p.E - E0, z: N1 - p.N }; }
  /** The game frame (metres) back to latitude and longitude (degrees). */
  function toGeo(x, z) { return lccInverse(x + E0, N1 - z); }
  /**
   * Scale factor k at a game position: one real metre on the ground is k game metres. Below 1 between
   * the standard parallels, above 1 outside them (0.988 to 1.035 over Australia). The odometer, fuel burn
   * per kilometre and distance signs divide game metres by k.
   */
  function scale(x, z) { const g = toGeo(x, z), p = g.lat * D; return Math.abs(A * FF * Math.pow(tf(p), N) * N / (A * mf(p))); }
  /**
   * Meridian convergence (degrees) at a game position, with PROJ's sign: positive when true north lies
   * anticlockwise of grid north (-z), which is west of 134 E (+9.06 at Exmouth). True north is at grid
   * bearing -gamma, so a true bearing b is grid bearing b - gamma.
   */
  function gamma(x, z) { return N * (toGeo(x, z).lon - LON0 / D); }
  /** A unit vector toward true north in the game frame, { x, z }, by finite difference (no sign to get wrong). */
  function trueNorth(x, z) {
    const g = toGeo(x, z), a = toGame(g.lat + 1e-4, g.lon), dx = a.x - x, dz = a.z - z, l = Math.hypot(dx, dz);
    return { x: dx / l, z: dz / l };
  }
  /** A true bearing (degrees clockwise from true north) to a grid bearing (degrees clockwise from -z). */
  function gridBearing(trueDeg, x, z) { return (((trueDeg - gamma(x, z)) % 360) + 360) % 360; }

  // ---- Tiles: the quadtree over the root square (plan section 1.7) -----------------------------
  // Level L has tiles 2^(22-L) m on a side: L0 is the whole root, L9 is 8192 m (a "world cell"), L14 is 256 m.
  // A key is L * 2^28 + i * 2^14 + j: a whole number below 2^32 for L <= 14, exact in a JS number. Never
  // put a key through a bitwise operator (they are signed 32 bit).
  const MAX_LEVEL = 14;
  /** The side of a level-L tile in metres. */
  function tileSize(L) { return Math.pow(2, 22 - L); }
  /** The level-L tile holding game point x, z: { L, i, j }. */
  function tileOf(x, z, L) { const s = tileSize(L); return { L, i: Math.floor(x / s), j: Math.floor(z / s) }; }
  /** The numeric key of tile L, i, j. */
  function tileKey(L, i, j) { return L * 268435456 + i * 16384 + j; }
  /** A key back to { L, i, j }. */
  function tileFromKey(k) { const L = Math.floor(k / 268435456), r = k - L * 268435456, i = Math.floor(r / 16384); return { L, i, j: r - i * 16384 }; }
  /** The game-frame box of a tile: { x0, z0, x1, z1 } (x0, z0 the north-west corner). */
  function tileBounds(L, i, j) { const s = tileSize(L); return { x0: i * s, z0: j * s, x1: (i + 1) * s, z1: (j + 1) * s }; }
  /** The tile one level up that holds this one. */
  function tileParent(L, i, j) { return { L: L - 1, i: Math.floor(i / 2), j: Math.floor(j / 2) }; }
  /** The four tiles one level down, north-west first, row by row. */
  function tileChildren(L, i, j) { return [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => ({ L: L + 1, i: 2 * i + a, j: 2 * j + b })); }
  /** The URL path of a tile: "L/i/j". */
  function tilePath(L, i, j) { return L + '/' + i + '/' + j; }

  window.Geo = {
    lccForward, lccInverse, toGame, toGeo, scale, gamma, trueNorth, gridBearing,
    tileSize, tileOf, tileKey, tileFromKey, tileBounds, tileParent, tileChildren, tilePath,
    ROOT, E0, N1, MAX_LEVEL, CONE: N,
  };
})();
