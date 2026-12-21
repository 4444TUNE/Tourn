// PROTOTYPE - NOT FOR PRODUCTION
// roads.js: the highways, gravel roads and 4WD tracks of assets/places.js laid on the continent as roads you can
// drive. Routes are straight lines between waypoints (approximate, not traced from maps). This module only knows
// lines in the continental game frame (x east, z south, metres): which road is nearest a point, how the ground
// blends into it, and where its centre line runs. aus.js shapes the ground with it; aus.js and index.html draw it.
// Pure: no THREE, no DOM, no clock. Loads in the browser as window.Roads and in Node as module.exports.
(function () {
  'use strict';
  /** Road classes by a route's kind and whether it is sealed. w: carriageway width (m); shoulder: the bank where the
   *  ground blends back (m); keepDunes: the road rides over the dunes instead of cutting them; surf: its surface. */
  const CLASSES = {
    bitumen: { w: 8.4, shoulder: 7, keepDunes: false, surf: 'bitumen', mat: 'highway' },
    gravel: { w: 7.5, shoulder: 6, keepDunes: false, surf: 'gravel', mat: 'gravel' },
    track: { w: 4.6, shoulder: 3, keepDunes: true, surf: 'gravel', mat: 'track' },
    street: { w: 7.4, shoulder: 3.5, keepDunes: false, surf: 'bitumen', mat: 'street' },   // a town's streets (towns.js)
    lane: { w: 6, shoulder: 2.5, keepDunes: false, surf: 'gravel', mat: 'lane' },          // a small place's gravel streets
  };
  /** The class of a route from assets/places.js. */
  function classOf(r) {
    if (r.kind === 'street') return 'street';
    if (r.kind === 'lane') return 'lane';
    if (r.kind === '4wd_track') return 'track';
    return r.sealed ? 'bitumen' : 'gravel';
  }
  const key = (i, j) => i * 100003 + j;
  /** A road network of its own: the highways use one (4 km cells, answers out to 1.5 km), the towns' streets another
   *  (fine cells, answers only close in). CELL: index cell (m); REACH: nearest() answers out to this far (m). */
  function makeNet(CELL = 4000, REACH = 1500) {
  let routes = [], segs = [], grid = new Map();
  const STEP = Math.min(1000, CELL / 2, REACH);   // samples along a segment for the index, close enough to miss no cell

  /** Lays the routes out: rs [{ id, name, kind, sealed, pts: [[lat, lon], ...] }], toGame(lat, lon) -> { x, z }.
   *  opt.skip(x, z) -> true drops waypoints there (none by default). Returns the number of segments. */
  function init(rs, toGame, opt = {}) {
    routes = []; segs = []; grid = new Map();
    return add(rs, toGame, opt);
  }
  /** Adds routes to those laid out already (a town's streets as you come near). Returns the number of segments. */
  function add(rs, toGame, opt = {}) {
    const widths = opt.widths || {};
    for (const r of rs || []) {
      const cls = classOf(r), C = Object.assign({}, CLASSES[cls], widths[cls] || {});
      const xs = [], zs = [];
      for (const p of r.pts) { const g = toGame(p[0], p[1]); if (opt.skip && opt.skip(g.x, g.z)) continue; xs.push(g.x); zs.push(g.z); }
      if (xs.length < 2) continue;
      const along = [0];
      for (let i = 1; i < xs.length; i++) along.push(along[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]));
      const route = { id: r.id, name: r.name, kind: r.kind, sealed: !!r.sealed, cls, C, xs, zs, along, len: along[along.length - 1], index: routes.length };
      routes.push(route);
      for (let i = 0; i + 1 < xs.length; i++) {
        const len = along[i + 1] - along[i]; if (len < 1) continue;
        const s = { r: route, i, x0: xs[i], z0: zs[i], x1: xs[i + 1], z1: zs[i + 1], a0: along[i], len, ux: (xs[i + 1] - xs[i]) / len, uz: (zs[i + 1] - zs[i]) / len };
        segs.push(s);
        // every cell that comes within REACH of the segment, from samples STEP apart
        const seen = new Set(), n = Math.ceil(len / STEP);
        for (let k = 0; k <= n; k++) {
          const t = len * k / n, x = s.x0 + s.ux * t, z = s.z0 + s.uz * t;
          for (let i2 = Math.floor((x - REACH) / CELL); i2 <= Math.floor((x + REACH) / CELL); i2++)
            for (let j2 = Math.floor((z - REACH) / CELL); j2 <= Math.floor((z + REACH) / CELL); j2++) {
              const kk = key(i2, j2); if (seen.has(kk)) continue; seen.add(kk);
              let list = grid.get(kk); if (!list) grid.set(kk, list = []); list.push(s);
            }
        }
      }
    }
    return segs.length;
  }

  const NEAR = { d: Infinity, seg: null, route: null, t: 0, along: 0, x: 0, z: 0, ux: 0, uz: 0, side: 0 };
  /** The road nearest a point within maxD (<= 1500 m), into a shared object (do not keep it), or null. side: which side
   *  of the centre line the point is on (+1 right of the direction of travel, -1 left). */
  function nearest(X, Z, maxD = 60) {
    const list = grid.get(key(Math.floor(X / CELL), Math.floor(Z / CELL)));
    if (!list) return null;
    let best = null, bd = Math.min(maxD, REACH), bt = 0;
    for (const s of list) {
      const dx = X - s.x0, dz = Z - s.z0;
      let t = dx * s.ux + dz * s.uz; t = t < 0 ? 0 : t > s.len ? s.len : t;
      const ex = dx - s.ux * t, ez = dz - s.uz * t, d = Math.sqrt(ex * ex + ez * ez);
      if (d < bd) { bd = d; best = s; bt = t; }
    }
    if (!best) return null;
    NEAR.d = bd; NEAR.seg = best; NEAR.route = best.r; NEAR.t = bt; NEAR.along = best.a0 + bt;
    NEAR.x = best.x0 + best.ux * bt; NEAR.z = best.z0 + best.uz * bt; NEAR.ux = best.ux; NEAR.uz = best.uz;
    NEAR.side = ((X - NEAR.x) * -best.uz + (Z - NEAR.z) * best.ux) >= 0 ? 1 : -1;
    return NEAR;
  }

  /** How much of the ground at distance d from a road's centre line is the road: 1 on the carriageway, easing to 0
   *  across the shoulder. */
  function blend(d, C) {
    const a = C.w / 2, b = a + C.shoulder;
    if (d <= a) return 1;
    if (d >= b) return 0;
    const t = (d - a) / (b - a);
    return 1 - t * t * (3 - 2 * t);
  }
  /** True when a point at distance d is on the carriageway itself. */
  function onRoad(d, C) { return d <= C.w / 2; }

  /** A point on a route at distance `along` from its start, and the direction there, eased round the corners over
   *  `ease` metres so a ribbon turns smoothly. Returns { x, z, ux, uz }. */
  function pointAt(route, along, ease = 0) {
    const p = at(route, along);
    if (ease > 0) {
      const a = at(route, along - ease), b = at(route, along + ease), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
      if (l > 1e-6) { p.ux = dx / l; p.uz = dz / l; }
    }
    return p;
  }
  function at(route, along) {
    const A = route.along, n = A.length;
    along = along < 0 ? 0 : along > route.len ? route.len : along;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= along) lo = m; else hi = m; }
    const L = A[hi] - A[lo] || 1, t = (along - A[lo]) / L;
    const ux = (route.xs[hi] - route.xs[lo]) / L, uz = (route.zs[hi] - route.zs[lo]) / L;
    return { x: route.xs[lo] + (route.xs[hi] - route.xs[lo]) * t, z: route.zs[lo] + (route.zs[hi] - route.zs[lo]) * t, ux, uz };
  }

  /** The stretches of road within R metres of a point: [{ route, a0, a1 }] (distances along each route), merged per
   *  route. For drawing the roads near the player. */
  function stretches(X, Z, R) {
    const out = new Map(), seen = new Set();
    for (let i = Math.floor((X - R) / CELL); i <= Math.floor((X + R) / CELL); i++)
      for (let j = Math.floor((Z - R) / CELL); j <= Math.floor((Z + R) / CELL); j++) {
        const list = grid.get(key(i, j)); if (!list) continue;
        for (const s of list) {
          if (seen.has(s)) continue; seen.add(s);
          // where the segment's line comes within R: |p0 + u t - c| <= R
          const dx = s.x0 - X, dz = s.z0 - Z, b = dx * s.ux + dz * s.uz, c = dx * dx + dz * dz - R * R, disc = b * b - c;
          if (disc < 0) continue;
          const q = Math.sqrt(disc), t0 = Math.max(0, -b - q), t1 = Math.min(s.len, -b + q);
          if (t1 <= t0) continue;
          let arr = out.get(s.r); if (!arr) out.set(s.r, arr = []);
          arr.push([s.a0 + t0, s.a0 + t1]);
        }
      }
    const res = [];
    for (const [route, arr] of out) {
      arr.sort((a, b) => a[0] - b[0]);
      let cur = arr[0].slice();
      for (let k = 1; k < arr.length; k++) { if (arr[k][0] <= cur[1] + 1) cur[1] = Math.max(cur[1], arr[k][1]); else { res.push({ route, a0: cur[0], a1: cur[1] }); cur = arr[k].slice(); } }
      res.push({ route, a0: cur[0], a1: cur[1] });
    }
    return res;
  }

  /** Where a roadside stop for a place goes: beside the nearest road within maxD of the place's point, set back
   *  `back` metres from the centre line on the place's side, facing the road. Returns { x, z, yaw, route, along } or
   *  null when no road comes that close. yaw: the stop's front faces the road (atan2 convention of the game: x, z). */
  function roadside(X, Z, maxD, back) {
    const n = nearest(X, Z, maxD); if (!n) return null;
    const side = n.d < 1 ? 1 : n.side, nx = -n.uz * side, nz = n.ux * side;
    return { x: n.x + nx * back, z: n.z + nz * back, yaw: Math.atan2(-nx, -nz), route: n.route, along: n.along };
  }

  return { init, add, nearest, stretches, roadside, blend, onRoad, pointAt, CLASSES, classOf,
    get routes() { return routes; }, get segments() { return segs.length; }, CELL, REACH };
  }
  const api = Object.assign(makeNet(4000, 1500), { create: makeNet });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Roads = api;
})();
