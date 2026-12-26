// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-24
//
// trade.js: car yards, houses and your garage in the world. garage.js has the money rules (pure, unit tested); this file
// puts them in front of the player:
//   - a yard in every town, city and capital: its week's cars on the lot (real rigs, baked to a few meshes each), price
//     boards, the yard's sign and bunting, and the deal screen (specs, trade-in, finance, keep both, sell one you keep)
//   - For Sale boards outside houses, and the screen to rent or buy the house
//   - your places: sleep there, swap vehicles kept there (one is parked on the driveway), end the lease or sell
//   - the bills each morning, the vehicle you are in as a record in the garage, and the garage in the save
// It is loaded before the game's own script and uses its globals (car, state, tune, msg, World...) only when called.
'use strict';

const Trade = (() => {
  const C = CATALOGUE;
  let G = Garage.create(1), odoAt = 0;         // the garage; the trip odometer when the current vehicle's km was last brought up to date
  const yards = new Map(), homes = new Map();  // what is drawn: yard id -> its lot; place id -> the vehicle on its driveway
  let sales = [], boards = null, seen = {};    // the listings near you, the For Sale boards, and what you have been told about once
  let deal = null, items = [], sel = 0, sure = '', camT = 0;   // the open screen: { kind: 'yard' | 'house' | 'home', ... }; its buttons; the one pressed once

  const money = n => dollars(n);
  const vOf = vid => C.vehicles[vid] || C.vehicles.brumby;
  /** A vehicle's name without its year: 'Mulga Troopy'. */
  const shortName = vid => vOf(vid).name.replace(/ '\d+$/, '');
  const cur = () => Garage.carOf(G, G.cur);
  const swatch = p => '<i class="sw" style="background:' + p + '"></i>';

  // ---- the vehicle you are in, as a record -------------------------------------------------------------------------
  /** A build fit to drive: the vehicle's own stock build with only choices the catalogue has laid over it. */
  function cleanBuild(vid, b, paint) {
    const v = vOf(vid), out = Vehicle.newBuild(C.vehicles[vid] ? vid : 'brumby', paint || (b && b.paint));
    if (!b || typeof b !== 'object') return out;
    if (C.engines[b.engine] && (b.engine === v.stockEngine || C.swapJobs[b.engine])) out.engine = b.engine;
    if (C.tyres[b.tyres]) out.tyres = b.tyres;
    for (const k of ['lift', 'snorkel', 'compressor', 'radiatorHD', 'fuelScrew']) out[k] = !!b[k];
    return out;
  }
  /** Starts a new trip's garage: the old wagon, and nothing owed. */
  function reset() {
    G = Garage.create(1); odoAt = 0; seen = {}; deal = null;
    G.cars.push({ id: 1, vid: 'brumby', build: null, km: Garage.typicalKm(C.vehicles.brumby, tune), cond: 100, at: null, paid: 0, day: 1 }); G.cur = 1; G.next = 2;
    drop();
  }
  /** Brings the current vehicle's record up to date from the car itself (km, condition, build, fuel, wear). */
  function sync() {
    const r = cur(); if (!r || !car) return r;
    r.km += Math.max(0, car.odo - odoAt) / 1000; odoAt = car.odo; r.cond = Damage.condition(car.dmg); r.build = Object.assign({}, car.build);
    r.st = { fuel: car.fuel, psi: car.psi, dmg: Damage.save(car.dmg), oil: car.oilLost, flat: car.flat, spares: car.spares, gbw: car.gearboxWear, ew: car.engineWear };
    return r;
  }
  /** Puts you in a vehicle of the garage: its build, fuel, wear and body on the car, standing where the car stands. */
  function drive(rec) {
    const s = rec.st || {}, n = (v, d) => (Number.isFinite(v) ? v : d), x = car.pos.x, z = car.pos.z, yaw = Vehicle.yawOf(car);
    car.build = cleanBuild(rec.vid, rec.build); Vehicle.rebuild(car);
    Object.assign(car, { fuel: Math.min(car.d.tank, n(s.fuel, car.d.tank * tune.yardFuel)), psi: n(s.psi, tune.roadPsi), oilLost: n(s.oil, 0), flat: n(s.flat, -1), spares: n(s.spares, 1), gearboxWear: n(s.gbw, 0), engineWear: n(s.ew, 0),
      failure: '', running: true, temp: 84, tyreHeat: 0, clutchHeat: 0, dust: 0, gear: 1, drive4: false, low: false, winch: null, events: [], dmgMsgs: [],
      dmg: s.dmg ? Damage.load(s.dmg) : Damage.worn(rec.cond, rec.id), dentGen: car.dentGen + 1 });
    odoAt = car.odo; Vehicle.place(car, x, z, yaw); fitRig(); cam.init = false;
  }
  /** The garage for the save, the current vehicle's record brought up to date first. */
  function save() { sync(); return Garage.save(G); }
  /** The garage from a save (or, for a save from before the yards, one with just its vehicle); returns the build to
   *  drive. Call it once the car's odometer and damage are loaded. */
  function load(s) {
    G = Garage.load(s.gar, C, s.day); odoAt = car.odo; drop();
    let r = cur();
    if (!r) {
      const vid = s.build && C.vehicles[s.build.vehicle] ? s.build.vehicle : 'brumby';
      r = { id: G.next++, vid, build: null, km: Garage.typicalKm(vOf(vid), tune) + (Number.isFinite(s.km) ? s.km : 0), cond: 100, at: null, paid: 0, day: 1 }; G.cars.push(r); G.cur = r.id;
    }
    r.build = cleanBuild(r.vid, s.build && (s.build.vehicle || 'brumby') === r.vid ? s.build : r.build);
    return Object.assign({}, r.build);
  }

  // ---- drawn vehicles --------------------------------------------------------------------------------------------------
  /** Every mesh under a root as one mesh a material, in the root's own frame: a parked vehicle in about ten draws. */
  function bake(root) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), by = new Map();
    const walk = o => {
      if (!o.visible) return;
      if (o.isMesh && !Array.isArray(o.material)) {
        const g = o.geometry, P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M);
        let b = by.get(o.material); if (!b) by.set(o.material, b = { p: [], n: [], u: [], c: C ? [] : null, i: [], cast: false, order: o.renderOrder }); b.cast = b.cast || o.castShadow;
        const at = b.p.length / 3, flip = M.determinant() < 0;
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); b.p.push(v.x, v.y, v.z); if (Q) v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); else v.set(0, 1, 0); b.n.push(v.x, v.y, v.z); b.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); if (b.c) b.c.push(C ? C.getX(i) : 1, C ? C.getY(i) : 1, C ? C.getZ(i) : 1); }
        const n = g.index ? g.index.count : P.count;
        for (let i = 0; i + 2 < n; i += 3) { const q = [0, 1, 2].map(k => at + (g.index ? g.index.getX(i + k) : i + k)); if (flip) b.i.push(q[0], q[2], q[1]); else b.i.push(q[0], q[1], q[2]); }
      }
      for (const c of o.children) walk(c);
    };
    walk(root);
    const out = new THREE.Group();
    for (const [m, b] of by) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); if (b.c) g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
      const o = new THREE.Mesh(g, m); o.renderOrder = b.order; o.castShadow = b.cast; o.receiveShadow = true; out.add(o);
    }
    return out;
  }
  const _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0);
  /** A parked vehicle at (x, z) facing yaw, sitting on the slope, solid: { root, cols, x, z, yaw }. */
  function parkRig(build, x, z, yaw, lift = 0) {
    const c = Vehicle.create(build, 0, 0, 0), r = Vehicle.buildRig(c, { body: models.brumby_body, wheel: models.wheel_at }, { cheap: true });
    c.pos.set(0, 0, 0); c.prevPos.set(0, 0, 0); Vehicle.syncRig(r, { x: 0, z: 0 }, 1); r.root.position.set(0, c.d.cgH, 0);
    const hold = new THREE.Group(); hold.add(r.root); const root = bake(hold); root.name = 'parked ' + (build.vehicle || 'brumby');
    World.normalAt(x, z, _n); root.quaternion.setFromUnitVectors(_y, _n).multiply(_q.setFromAxisAngle(_y, yaw)); root.position.set(x, World.height(x, z) + lift, z); World.root.add(root);
    const L = c.d.v.dims.length / 2 - 1.05, fx = Math.sin(yaw), fz = Math.cos(yaw), cols = [L, 0, -L].map(k => ({ x: x + fx * k, z: z + fz * k, r: 1.02, kind: 'parked' }));
    extraColliders.push(...cols);
    return { root, cols, x, z, yaw, d: c.d };
  }
  function free(o) {
    if (!o) return; o.root.parent && o.root.parent.remove(o.root);
    o.root.traverse(m => { if (m.isMesh) { m.geometry.dispose(); if (m.userData.own) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } } });
    for (const c of o.cols || []) { const i = extraColliders.indexOf(c); if (i >= 0) extraColliders.splice(i, 1); }
  }

  // ---- signs ---------------------------------------------------------------------------------------------------------
  /** A painted board's texture: draw(g, w, h) paints it. */
  function board(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  /** Text shrunk to fit a width. */
  function fitText(g, t, x, y, w, px, wt = 'bold') { do g.font = wt + ' ' + px + 'px Arial, Helvetica, sans-serif'; while (g.measureText(t).width > w && (px -= 2) > 10); g.fillText(t, x, y); }
  const boardMat = (map, glow = 0.25) => new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow * 0.4 });
  function tagTexture(o) {
    const v = vOf(o.vid);
    return board(256, 176, (g, w, h) => {
      g.fillStyle = '#f5f0df'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3261e'; g.fillRect(0, 0, w, 44); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff'; fitText(g, v.name.toUpperCase(), w / 2, 23, w - 16, 26); g.fillStyle = '#16181a'; fitText(g, money(o.price), w / 2, 90, w - 20, 62);
      g.fillStyle = '#4a4a46'; fitText(g, Math.round(o.km / 1000).toLocaleString('en-AU') + ',000 km', w / 2, 150, w - 20, 26);
    });
  }
  /** The bunting along a yard's front, its poles, and the board over the entry, as one group. Local lot frame. */
  function yardDressing(y, W, base) {
    const root = new THREE.Group(), pos = [], col = [], cols = [], hAt = (lx, lz) => { const w = W(lx, lz); return World.height(w[0], w[1]) - base; };
    const flags = ['#d5342b', '#f2c230', '#2f6db5', '#f3f1ea', '#3f8f4f'].map(c => new THREE.Color(c)), s = Math.sign(y.office) || 1, xs = [-20.5 * s, -7 * s, 0, 20.5 * s], z0 = 13.4;
    const post = new THREE.MeshStandardMaterial({ color: '#d7d9da', roughness: 0.4, metalness: 0.6 });
    const add = (geo, m, x, yy, z, own) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, z); o.castShadow = true; o.userData.own = own; root.add(o); return o; };
    let first = true;
    for (const x of xs) if (x) { const h = hAt(x, z0); add(new THREE.CylinderGeometry(0.05, 0.06, 5, 8), post, x, h + 2.5, z0, first); first = false; cols.push([x, z0]); }
    const run = (xa, xb) => {   // a sagging line of pennants between two poles
      const ha = hAt(xa, z0) + 4.8, hb = hAt(xb, z0) + 4.8, n = Math.max(4, Math.round(Math.abs(xb - xa) / 0.55)), at = i => { const t = i / n; return [xa + (xb - xa) * t, ha + (hb - ha) * t - Math.sin(t * Math.PI) * 0.6]; };
      for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), c = flags[i % flags.length]; pos.push(a[0], a[1], z0, b[0], b[1], z0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.42, z0 + 0.03); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); }
    };
    run(xs[0], xs[1]); run(xs[1], xs[3]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    add(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), 0, 0, 0, true);
    // the yard's own board on two posts at the entry corner, read from the road
    const bx = 15.5 * s, bz = 12.6, bh = hAt(bx, bz), tex = board(768, 192, (q, w, h) => {
      q.fillStyle = '#12304f'; q.fillRect(0, 0, w, h); q.fillStyle = '#f2c230'; q.fillRect(0, h - 22, w, 22); q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff'; fitText(q, y.name.toUpperCase(), w / 2, 66, w - 50, 84);
      q.fillStyle = '#f2c230'; fitText(q, 'USED 4WDS AND UTES  .  TRADE-INS  .  FINANCE', w / 2, 134, w - 60, 32); });
    const bm = boardMat(tex); add(new THREE.BoxGeometry(6.4, 1.6, 0.14), [post, post, post, post, bm, bm], bx, bh + 3.6, bz, false); add(new THREE.PlaneGeometry(0.001, 0.001), bm, bx, bh + 3.6, bz, true).castShadow = false;
    for (const k of [-2.6, 2.6]) { add(new THREE.CylinderGeometry(0.08, 0.09, 4.4, 8), post, bx + k, bh + 2.2, bz, false); cols.push([bx + k, bz]); }
    return { root, cols };
  }

  // ---- yards ------------------------------------------------------------------------------------------------------------
  /** Where the lot's vehicles stand, in the lot's frame (x along the road, z toward it; s: the office's side): a row at
   *  the front and one down the side away from the office, so the way in beside the office stays wide open. */
  const spotsOf = s => [[-18.3 * s, 8.2, 0.32 * s], [-12.4 * s, 8.2, 0.32 * s], [-6.5 * s, 8.2, 0.32 * s], [-17 * s, 1.2, Math.PI / 2 * s], [-17 * s, -3.6, Math.PI / 2 * s], [-17 * s, -8.4, Math.PI / 2 * s], [-17 * s, -13.2, Math.PI / 2 * s], [-17 * s, -18, Math.PI / 2 * s]];
  /** The yard's stock this week less what has been sold. */
  const stockOf = y => Garage.stock(y.id, state.day, C, tune).filter(o => !G.sold[o.id]);
  function openYard(y) {
    const cs = Math.cos(y.yaw), sn = Math.sin(y.yaw), W = (lx, lz) => [y.x + lx * cs + lz * sn, y.z - lx * sn + lz * cs], base = World.height(y.x, y.z);
    const dress = yardDressing(y, W, base), o = { y, W, week: Garage.weekOf(state.day), root: dress.root, cols: [], cars: new Map(), queue: [] };
    o.root.position.set(y.x, base, y.z); o.root.rotation.y = y.yaw; World.root.add(o.root);
    for (const [lx, lz] of dress.cols) { const w = W(lx, lz); o.cols.push({ x: w[0], z: w[1], r: 0.14, kind: 'pole' }); } extraColliders.push(...o.cols);
    Lamps.setExtra('yard:' + y.id, [[-13, 6], [-13, -7], [2, 2], [13, 6]].map(([lx, lz]) => { const w = W(lx * (Math.sign(y.office) || 1), lz); return { x: w[0], z: w[1], y: World.height(w[0], w[1]) + 5, kind: 'canopy' }; }));
    fillYard(o); yards.set(y.id, o); return o;
  }
  /** The cars still to put on the lot, one a tick (each is a real rig built once). */
  function fillYard(o) {
    const sp = spotsOf(Math.sign(o.y.office) || 1), all = Garage.stock(o.y.id, state.day, C, tune);
    o.queue = all.map((s, i) => ({ s, i })).filter(q => !G.sold[q.s.id] && !o.cars.has(q.s.id) && sp[q.i]).map(q => ({ s: q.s, at: sp[q.i] }));
  }
  function placeNext(o) {
    const q = o.queue.shift(); if (!q) return false;
    const w = o.W(q.at[0], q.at[1]), yaw = o.y.yaw + q.at[2], p = parkRig(Vehicle.newBuild(q.s.vid, q.s.paint), w[0], w[1], yaw, 0.1);
    // its price board, standing at the front corner
    const L = p.d.v.dims.length / 2, fx = Math.sin(yaw), fz = Math.cos(yaw), bx = w[0] + fx * (L + 0.55) + fz * 0.45, bz = w[1] + fz * (L + 0.55) - fx * 0.45;
    const g = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.7, 0.03), boardMat(tagTexture(q.s))); g.userData.own = true; g.castShadow = true;
    _q.setFromAxisAngle(_y, -yaw); const lp = new THREE.Vector3(bx - w[0], 0, bz - w[1]).applyQuaternion(_q); g.position.set(lp.x, World.height(bx, bz) - World.height(w[0], w[1]) + 0.42, lp.z); g.rotation.x = -0.16; p.root.add(g);
    p.offer = q.s; o.cars.set(q.s.id, p); return true;
  }
  function closeYard(id) { const o = yards.get(id); if (!o) return; yards.delete(id); Lamps.setExtra('yard:' + id, null); for (const p of o.cars.values()) free(p); free(o); }

  // ---- For Sale boards ------------------------------------------------------------------------------------------------
  const MAXB = 32, _m = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
  function makeBoards() {
    const tex = board(256, 192, (g, w, h) => {
      g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3261e'; g.fillRect(0, 0, w, 92); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; fitText(g, 'FOR SALE', w / 2, 48, w - 24, 54);
      g.fillStyle = '#16181a'; fitText(g, 'OR LEASE', w / 2, 118, w - 40, 34); g.fillStyle = '#4a4a46'; fitText(g, 'WATTLEBIRD REALTY', w / 2, 162, w - 30, 21); });
    const face = new THREE.BoxGeometry(1.3, 0.96, 0.04); face.translate(0, 1.35, 0);
    const a = new THREE.BoxGeometry(0.07, 1.9, 0.07), pa = [], na = [], ia = [];
    for (const k of [-0.6, 0.6]) { const at = pa.length / 3, P = a.attributes.position, N = a.attributes.normal; for (let i = 0; i < P.count; i++) { pa.push(P.getX(i) + k, P.getY(i) + 0.92, P.getZ(i) - 0.05); na.push(N.getX(i), N.getY(i), N.getZ(i)); } for (let i = 0; i < a.index.count; i++) ia.push(at + a.index.getX(i)); }
    const posts = new THREE.BufferGeometry(); posts.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); posts.setAttribute('normal', new THREE.Float32BufferAttribute(na, 3)); posts.setIndex(ia);
    const root = new THREE.Group(); root.name = 'for sale';
    for (const [g, m] of [[face, boardMat(tex, 0.2)], [posts, new THREE.MeshStandardMaterial({ color: '#e9e6dc', roughness: 0.8 })]]) { const im = new THREE.InstancedMesh(g, m, MAXB); im.count = 0; im.frustumCulled = false; im.castShadow = true; root.add(im); }
    World.root.add(root); return { root, key: '' };
  }
  function setBoards(px, pz) {
    if (!boards) boards = makeBoards();
    const key = sales.map(h => h.id).join(); if (key === boards.key) return; boards.key = key;
    const bx = Math.round(px), bz = Math.round(pz); boards.root.position.set(bx, 0, bz);
    sales.forEach((h, i) => { _m.compose(_p.set(h.signX - bx, World.height(h.signX, h.signZ), h.signZ - bz), _q.setFromAxisAngle(_y, h.yaw), _s); for (const im of boards.root.children) im.setMatrixAt(i, _m); });
    for (const im of boards.root.children) { im.count = sales.length; im.instanceMatrix.needsUpdate = true; }
  }

  // ---- your places in the world ------------------------------------------------------------------------------------
  /** The vehicle to show on a place's driveway (the last one left there), or null. */
  function onDrive(p) { const c = Garage.storedAt(G, p.id); return c.length ? c[c.length - 1] : null; }
  function stepHomes(px, pz) {
    for (const [id, o] of homes) { const p = Garage.propOf(G, id), r = p && onDrive(p); if (!r || r.id !== o.rec || Math.hypot(p.x - px, p.z - pz) > tune.saleDrawM * 1.2) { free(o); homes.delete(id); } }
    for (const p of G.props) {
      if (homes.has(p.id) || Math.hypot(p.x - px, p.z - pz) > tune.saleDrawM) continue;
      const r = onDrive(p); if (!r) continue;
      const at = Garage.parkAt(p, vOf(r.vid).dims.length), o = parkRig(cleanBuild(r.vid, r.build), at[0], at[1], p.yaw, 0.12); o.rec = r.id; homes.set(p.id, o); return;   // one a tick
    }
  }
  /** Takes everything down (a new trip, a load, or the models arriving); it is put up again as you come near. */
  function drop() { for (const id of [...yards.keys()]) closeYard(id); for (const o of homes.values()) free(o); homes.clear(); sales = []; if (boards) { boards.key = '-'; for (const im of boards.root.children) im.count = 0; } }
  /** The yards, boards and driveways near you, a little each tick (from drawWorld, twice a second). */
  function step(px, pz) {
    if (!Aus.ready || !tune.townOn) return;
    const near = Towns.yardsNear(px, pz, tune.yardDrawM);
    for (const [id, o] of yards) if (Math.hypot(o.y.x - px, o.y.z - pz) > tune.yardDrawM * 1.15) closeYard(id);
    for (const y of near) if (!yards.has(y.id)) { openYard(y); return; }
    for (const o of yards.values()) {
      if (o.week !== Garage.weekOf(state.day)) { o.week = Garage.weekOf(state.day); for (const p of o.cars.values()) free(p); o.cars.clear(); fillYard(o); }   // a new week's stock
      if (placeNext(o)) return;
    }
    sales = tune.houseSaleShare > 0 ? Towns.listingsNear(px, pz, tune.saleDrawM).filter(h => !Garage.propOf(G, h.id)).sort((a, b) => Math.hypot(a.signX - px, a.signZ - pz) - Math.hypot(b.signX - px, b.signZ - pz)).slice(0, MAXB) : [];
    setBoards(px, pz); stepHomes(px, pz);
    if (scene !== 'play') return;
    if (near.length && !seen['y' + near[0].id]) { seen['y' + near[0].id] = 1; if (Quests.available('settle')) Quests.start('settle'); else msg(near[0].name + ' is on the main road: used 4WDs and utes, trade-ins and finance. Pull onto the lot and stop.', '', 9); }
    else if (sales.length && !seen.sale && Math.hypot(sales[0].signX - px, sales[0].signZ - pz) < 60) { seen.sale = 1; msg('A For Sale board. Stop beside one to look the house over: rent it, buy it, keep vehicles there.', '', 8); }
  }

  // ---- bills --------------------------------------------------------------------------------------------------------
  /** The mornings since the bills were last paid (from the play update): rent and loan instalments out of your cash. */
  function bills() {
    if (state.day <= G.billed) return;
    const b = Garage.bill(G, state.day, state.cash, tune); state.cash = Math.round(b.cash);
    if (b.due > 0 || b.paid > 0) { msg('Bills this morning: ' + money(b.paid) + ' paid' + (G.arrears > 0 ? ', ' + money(G.arrears) + ' overdue. No finance or new lease until it is cleared.' : '.'), G.arrears > 0 ? 'warn' : '', 7); events.push({ bills: b.paid, overdue: G.arrears }); }
    for (const n of b.closed) { msg('Paid off: the loan on the ' + n + '. It is all yours.', '', 7); events.push({ paidOff: n }); }
  }

  // ---- what you can do here ---------------------------------------------------------------------------------------
  const onLot = (o, x, z) => { const dx = x - o.y.x, dz = z - o.y.z, cs = Math.cos(o.y.yaw), sn = Math.sin(o.y.yaw), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; return Math.abs(lx) < 22 && lz > -22 && lz < 15; };
  /** The yard, house or home at (x, z) as a context action { text, act }, or null. */
  function context(x, z, foot) {
    for (const o of yards.values()) if (onLot(o, x, z)) return { text: 'look over the cars: ' + o.y.name, act: () => open({ kind: 'yard', y: o.y, o }) };
    const R = foot ? 9 : 13;
    for (const p of G.props) if (Math.min(Math.hypot(p.driveX - x, p.driveZ - z), Math.hypot(p.x + Math.sin(p.yaw) * 14 - x, p.z + Math.cos(p.yaw) * 14 - z)) < R) return { text: 'home: ' + p.name, act: () => open({ kind: 'home', p }) };
    const h = sales[0] && Math.hypot(sales[0].signX - x, sales[0].signZ - z) < (foot ? 5 : R) ? sales[0] : sales.find(q => Math.hypot(q.signX - x, q.signZ - z) < (foot ? 5 : R));
    if (h) { const f = Garage.houseOffer(h, tune); return { text: 'for sale: ' + h.address + ' (' + f.beds + ' bed, ' + money(f.price) + ' or ' + money(f.rent) + ' a day)', act: () => open({ kind: 'house', h, f }) }; }
    return null;
  }

  // ---- the deal screen ----------------------------------------------------------------------------------------------
  function open(d) {
    deal = d; sel = 0; sure = ''; camT = 0; car.vel.set(0, 0, 0); car.throttle = 0; orbit.yaw = 0; orbit.pitch = 0; scene = 'deal';
    if (d.kind === 'yard') { while (placeNext(d.o)); d.car = 0; Quests.note({ ev: 'yard' }); events.push({ yard: d.y.id }); }
    if (d.body) { $('dealeb').textContent = d.eyebrow; $('dealt').textContent = d.title; $('dealmsg').textContent = d.say; render(); return; }   // a screen of someone else's (marine.js): { kind, eyebrow, title, say, body(), cam(dt) }
    $('dealeb').textContent = d.kind === 'yard' ? d.y.town + ', ' + (Places.STATES[d.y.state] || d.y.state) : d.kind === 'house' ? d.h.town + '. For sale or lease' : d.p.town + (d.p.mode === 'own' ? '. Your place' : '. Your lease');
    $('dealt').textContent = d.kind === 'yard' ? d.y.name : d.kind === 'house' ? d.h.address : d.p.name;
    $('dealmsg').textContent = d.kind === 'yard' ? 'Pick a vehicle to walk round it.' : d.kind === 'house' ? 'The agent left the keys under the mat.' : 'Home. Boots off.';
    render();
  }
  function close() { scene = 'play'; deal = null; cam.init = false; save_(); }
  const save_ = () => window.save();   // the game's own save (index.html)
  const say = t => { $('dealmsg').textContent = t; };
  /** What your vehicle would fetch here now. */
  function myValue() { const r = sync(), v = Garage.marketValue(r.vid, r.km, r.cond, car.build, C, tune); return { r, value: v, trade: Garage.tradeIn(v, tune) }; }

  /** Drives the yard's vehicle away on the terms picked. */
  function signCar(offer, opt) {
    const me = myValue(), name = shortName(offer.vid), was = shortName(me.r.vid);
    const res = Garage.buyCar(G, state.cash, offer, Object.assign({ tradeValue: me.trade, name, curName: was, day: state.day }, opt), C, tune);
    if (!res.ok) { say('No deal: ' + res.why + '.'); return; }
    res.car.build = Vehicle.newBuild(offer.vid, offer.paint); state.cash = Math.round(res.cash); state.hour += tune.dealHours;
    const p = deal.o.cars.get(offer.id); if (p) { free(p); deal.o.cars.delete(offer.id); }
    if (state.onFoot) { state.onFoot = 0; person.root.visible = false; }
    drive(res.car); Sound.clang(); events.push({ bought: offer.vid, price: offer.price, cash: state.cash }); Quests.note({ ev: 'bought', what: offer.vid });
    close(); msg('The ' + vOf(offer.vid).name + ' is yours. ' + res.lines.join('. ') + '.', '', 11);
  }
  function sellStored(r) {
    const v = Garage.tradeIn(Garage.marketValue(r.vid, r.km, r.cond, cleanBuild(r.vid, r.build), C, tune), tune), res = Garage.sellCar(G, state.cash, r.id, v);
    if (!res.ok) { say('No deal: ' + res.why + '.'); return; }
    state.cash = Math.round(res.cash); events.push({ sold: r.vid, price: v }); say('The yard sent a truck for the ' + shortName(r.vid) + '. ' + res.lines.join('. ') + '.'); save_(); render();
  }
  function signHouse(kind) {
    const { h, f } = deal, L = Object.assign({ }, h);
    const res = kind === 'rent' ? Garage.rentHouse(G, state.cash, L, f, state.day) : Garage.buyHouse(G, state.cash, L, f, kind === 'loan', state.day, tune);
    if (!res.ok) { say('No deal: ' + res.why + '.'); return; }
    state.cash = Math.round(res.cash); state.hour += tune.dealHours; sales = sales.filter(q => q.id !== h.id); Sound.clang();
    events.push({ home: h.id, mode: res.prop.mode, cash: state.cash }); Quests.note({ ev: 'home', what: res.prop.mode });
    save_(); open({ kind: 'home', p: res.prop }); say(res.lines.join('. ') + '.');
  }
  function sleepHome() {
    const p = deal.p; state.day++; state.hour = tune.campWakeHour; flags.tired = 0; flags.duskTip = 0; state.failure = '';
    events.push({ slept: p.id }); Quests.note({ ev: 'homeNight' }); close(); msg('Day ' + state.day + '. A hot shower and a real bed at ' + p.name + '. ' + fmtHour(state.hour) + ', kettle on.', '', 8);
  }
  function swapTo(r) {
    const was = shortName(cur().vid), p = deal.p; sync();
    const res = Garage.swap(G, p.id, r.id); if (!res.ok) { say(res.why); return; }
    if (state.onFoot) { state.onFoot = 0; person.root.visible = false; }
    for (const [id, o] of homes) if (id === p.id) { free(o); homes.delete(id); }   // it left the driveway: yours goes there next tick
    drive(r); Sound.clang(); events.push({ swapped: r.vid }); close(); msg('You take the ' + shortName(r.vid) + ' out and leave the ' + was + ' on the driveway.', '', 7);
  }
  function leaveHome() {
    const p = deal.p, res = Garage.leave(G, state.cash, p.id, tune);
    if (!res.ok) { say('Not yet: ' + res.why + '.'); return; }
    state.cash = Math.round(res.cash); events.push({ left: p.id, cash: state.cash }); close(); msg(p.name + ': ' + res.lines.join('. ') + '.', '', 8);
  }

  /** A button in the panel. o: { nm, px, fx, can, act, two (press twice: it signs something), on (picked) }. */
  const btn = o => { items.push(o); const i = items.length - 1, n = i < 9 ? '<span class="k">' + (i + 1) + '</span>' : ''; return `<button class="item${o.car ? ' car' : ''}${o.on || sel === i ? ' sel' : ''}" data-i="${i}" ${o.can === false ? 'disabled' : ''}><span class="nm">${n}${sure === o.nm ? 'Press again to sign: ' : ''}${o.nm}</span><span class="px">${o.px || ''}</span>${o.fx ? '<span class="fx">' + o.fx + '</span>' : ''}</button>`; };
  const sheet = rows => '<div class="sheet">' + rows.map(r => '<span>' + r[0] + '</span><span>' + r[1] + '</span>').join('') + '</div>';
  /** The figures a buyer compares, from the vehicle's own physics (vehicle.js derive), not typed in. */
  function specs(build) {
    const d = Vehicle.derive(build), e = d.e, v = d.v;
    return [['Engine', e.name], ['Gearbox', C.gearboxes[build.gearbox || v.gearbox].name], ['Peak torque', Math.round(d.peakTorque) + ' N m (simulated)'], ['Mass', Math.round(d.mass).toLocaleString('en-AU') + ' kg'],
      ['Clearance', 'body ' + Math.round((d.shape.bellyY + d.liftH + d.r - d.shape.tyreR0) * 1000) + ' mm, diffs ' + Math.round((d.r - d.diffDrop) * 1000) + ' mm'], ['Length', v.dims.length.toFixed(2) + ' m, wheelbase ' + v.wheelbase.toFixed(2) + ' m'], ['Fuel tank', d.tank + ' L']];
  }
  const kmText = km => Math.round(km / 100) * 100 >= 1000 ? (Math.round(km / 1000) * 1000).toLocaleString('en-AU') + ' km' : Math.round(km) + ' km';
  function overdue() { return G.arrears > 0 ? '<h3>OVERDUE</h3>' + btn({ nm: 'Pay what you owe', px: money(G.arrears), can: state.cash > 0, act: () => { state.cash = Math.round(Garage.payArrears(G, state.cash)); say(G.arrears > 0 ? money(G.arrears) + ' still to go.' : 'All square.'); save_(); render(); } }) : ''; }

  /** The card of facts at the bottom left (on a phone it goes in the panel instead: returned as its first lines). */
  function spec(title, rows, note) { const h = '<b>' + title + '</b>' + sheet(rows) + (note ? '<div class="steps">' + note + '</div>' : ''); $('dealspec').innerHTML = h; $('dealspec').classList.remove('hide'); return '<div class="inspec">' + h + '</div>'; }
  function yardBody() {
    const list = stockOf(deal.y), me = myValue(), loan = Garage.loanOn(G, 'car:' + me.r.id), near = Math.hypot(car.pos.x - deal.y.x, car.pos.z - deal.y.z) < 60;
    deal.car = Math.min(deal.car, Math.max(0, list.length - 1));
    let h = list.length ? '<h3>ON THE LOT</h3>' : '<div class="steps">Sold out. New stock comes in at the start of each week.</div>';
    list.forEach((o, i) => { const v = vOf(o.vid); h += btn({ nm: swatch(o.paint) + v.name, px: money(o.price), car: true, fx: kmText(o.km) + ', ' + o.cond + '%', on: deal.car === i, act: () => { deal.car = i; sure = ''; orbit.yaw = 0; camT = 0; render(); } }); });
    const o = list[deal.car];
    if (o) {
      const v = vOf(o.vid), owe = o.price - me.trade + Garage.payout(loan), qT = Garage.financeQuote(owe, tune), qK = Garage.financeQuote(o.price, tune), room = Garage.freeSpace(G), nm = shortName(me.r.vid);
      h += spec(v.name, [['Odometer', kmText(o.km) + ', condition ' + o.cond + '%']].concat(specs(Vehicle.newBuild(o.vid, o.paint))), v.blurb + ' Fictional vehicle; every figure and price is simulated.');
      h += '<h3>THE DEAL</h3><div class="steps">Your ' + nm + ': ' + kmText(me.r.km) + ', condition ' + me.r.cond + '%. The yard gives ' + money(me.trade) + ' for it' + (loan ? ', less the ' + money(Garage.payout(loan)) + ' still owed on it' : '') + '. You have ' + money(state.cash) + '.</div>';
      if (!near) h += '<div class="warnline">Bring your ' + nm + ' onto the lot to trade it in or drive away from here.</div>';
      const ok = near && !swap.on;
      h += btn({ nm: owe >= 0 ? 'Trade yours in, pay the difference' : 'Trade yours in, pocket the change', px: money(Math.abs(owe)), can: ok && owe <= state.cash, two: true, act: () => signCar(o, { trade: true }) });
      if (owe > 0) h += btn({ nm: 'Trade yours in, finance the rest', px: money(qT.deposit) + ' now', fx: 'Then ' + money(qT.daily) + ' each morning for ' + qT.days + ' days.', can: ok && !G.arrears && qT.deposit <= state.cash, two: true, act: () => signCar(o, { trade: true, finance: true }) });
      if (room) {
        h += btn({ nm: 'Buy it and keep yours', px: money(o.price), fx: 'Your ' + nm + ' goes to ' + room.name + '.', can: ok && o.price <= state.cash, two: true, act: () => signCar(o, { keepAt: room.id }) });
        h += btn({ nm: 'Finance it and keep yours', px: money(qK.deposit) + ' now', fx: 'Then ' + money(qK.daily) + ' each morning for ' + qK.days + ' days. Your ' + nm + ' goes to ' + room.name + '.', can: ok && !G.arrears && qK.deposit <= state.cash, two: true, act: () => signCar(o, { finance: true, keepAt: room.id }) });
      } else h += '<div class="steps">To keep both you need somewhere to park one: ' + (G.props.length ? 'your places are full.' : 'rent or buy a house (For Sale boards in the suburbs).') + '</div>';
    }
    const kept = G.cars.filter(c => c.id !== G.cur);
    if (kept.length) { h += '<h3>SELL ONE YOU KEEP</h3>'; for (const r of kept) { const l = Garage.loanOn(G, 'car:' + r.id), v = Garage.tradeIn(Garage.marketValue(r.vid, r.km, r.cond, cleanBuild(r.vid, r.build), C, tune), tune), p = Garage.propOf(G, r.at); h += btn({ nm: 'Sell the ' + shortName(r.vid), px: money(v), fx: kmText(r.km) + ', condition ' + r.cond + '%, at ' + (p ? p.name : 'home') + (l ? '. ' + money(Garage.payout(l)) + ' of it pays out its loan' : '') + '. The yard sends a truck.', two: true, act: () => sellStored(r) }); } }
    return h + overdue() + (state.onFoot ? '' : '<h3>OR</h3>' + btn({ nm: 'Get out and walk round the lot', act: () => { close(); getOut(); } }));
  }
  const GAR = { garage: 'a double garage and the driveway', carport: 'a carport and the driveway', '': 'the driveway' };
  function houseBody() {
    const { h: L, f } = deal, q = Garage.homeLoanQuote(f.price, tune), duty = Math.round(f.price * tune.stampDuty), day = Garage.dailyOut(G);
    let h = spec(L.address, [['Bedrooms', f.beds], ['Inside', f.area + ' m2 on a ' + Math.round(L.F * L.D) + ' m2 block'], ['Parking', f.spaces + (f.spaces > 1 ? ' vehicles: ' : ' vehicle: ') + GAR[L.gar || '']], ['Price', money(f.price)], ['Rent', money(f.rent) + ' a day']], 'Prices are simulated.');
    h += '<h3>YOURS TONIGHT?</h3><div class="steps">A place gives you a bed, somewhere to keep more vehicles, and a spot on the map to drive home to. You have ' + money(state.cash) + (day ? ', and ' + money(day) + ' goes out each morning now' : '') + '.</div><h3>TERMS</h3>';
    h += btn({ nm: 'Rent it', px: money(f.bond) + ' bond', fx: 'Then ' + money(f.rent) + ' each morning. The bond comes back when you leave.', can: f.bond <= state.cash && !G.arrears, two: true, act: () => signHouse('rent') });
    h += btn({ nm: 'Buy it on a home loan', px: money(q.deposit + q.duty) + ' now', fx: money(q.deposit) + ' deposit and ' + money(q.duty) + ' transfer duty, then ' + money(q.daily) + ' each morning for ' + q.days + ' days.', can: q.deposit + q.duty <= state.cash && !G.arrears, two: true, act: () => signHouse('loan') });
    h += btn({ nm: 'Buy it outright', px: money(f.price + duty), fx: 'The price and ' + money(duty) + ' transfer duty. Nothing to pay after that but the paint.', can: f.price + duty <= state.cash, two: true, act: () => signHouse('own') });
    return h + overdue();
  }
  function homeBody() {
    const p = deal.p, kept = Garage.storedAt(G, p.id), l = Garage.loanOn(G, 'prop:' + p.id), nm = shortName(cur().vid);
    let h = spec(p.name, [['Bedrooms', p.beds], ['Parking', kept.length + ' of ' + p.spaces + ' taken: ' + GAR[p.gar || '']], p.mode === 'rent' ? ['Rent', money(p.rent) + ' a day'] : l ? ['Home loan', money(l.left) + ' left, ' + money(l.daily) + ' a day'] : ['Owned', 'outright'], ['Each morning', money(Garage.dailyOut(G))]]);
    h += '<h3>TONIGHT</h3>' + btn({ nm: 'Sleep till morning', px: 'day ' + (state.day + 1), fx: 'Up at ' + fmtHour(tune.campWakeHour) + ', fresh. The bills go out each morning.', act: sleepHome });
    h += '<h3>IN THE GARAGE</h3>';
    if (!kept.length) h += '<div class="steps">Nothing parked here yet. At a car yard you can buy another vehicle and keep this one: it goes here.</div>';
    for (const r of kept) h += btn({ nm: swatch((r.build && r.build.paint) || vOf(r.vid).colours[0]) + 'Take the ' + vOf(r.vid).name, px: kmText(r.km), fx: 'Condition ' + r.cond + '%' + (r.st && Number.isFinite(r.st.fuel) ? ', ' + Math.round(r.st.fuel) + ' L in the tank' : '') + '. Your ' + nm + ' stays here.', can: !swap.on, act: () => swapTo(r) });
    const get = p.mode === 'rent' ? p.bond : Math.round(p.price * tune.homeSell) - Garage.payout(l);
    h += overdue() + '<h3>MOVING ON</h3>' + btn({ nm: p.mode === 'rent' ? 'End the lease' : 'Sell the house', px: money(get), fx: (p.mode === 'rent' ? 'Your bond back.' : 'At today\'s simulated price' + (l ? ', the loan paid out.' : '.')) + (kept.length ? ' Move your vehicles out first.' : ''), can: !kept.length && !(get < 0 && -get > state.cash), two: true, act: leaveHome });
    return h;
  }
  function render() {
    if (!deal) return; items = []; $('dealspec').classList.add('hide');
    const b = $('dealbody'), at = b.scrollTop; b.innerHTML = deal.body ? deal.body() : deal.kind === 'yard' ? yardBody() : deal.kind === 'house' ? houseBody() : homeBody(); b.scrollTop = at; clockLine();
    $('deal').classList.toggle('touch', touch.on);
    b.querySelectorAll('button.item').forEach(el => el.addEventListener('click', () => { sel = +el.dataset.i; press(); }));
  }
  function clockLine() { $('dealclock').innerHTML = 'Day ' + state.day + ', ' + fmtHour(state.hour) + SEP + money(state.cash); }
  /** The picked button: one that signs something asks to be pressed twice. */
  function press() {
    const it = items[sel]; if (!it || it.can === false) return;
    if (it.two && sure !== it.nm) { sure = it.nm; say('Press it again to sign, or pick something else.'); render(); return; }
    sure = ''; it.act();
  }
  function update() {
    if (pressed('Escape')) { if (sure) { sure = ''; render(); } else close(); return; }
    for (let i = 1; i <= 9; i++) if (pressed('Digit' + i) && items[i - 1]) { sel = i - 1; press(); return; }
    const mv = d => { let k = sel; do k += d; while (items[k] && items[k].can === false); if (items[k]) { sel = k; sure = ''; render(); const el = $('dealbody').querySelector('[data-i="' + k + '"]'); if (el) el.scrollIntoView({ block: 'nearest' }); } };
    if (pressed('ArrowDown')) mv(1); if (pressed('ArrowUp')) mv(-1);
    if (pressed('Enter')) press();
  }
  const _t = new THREE.Vector3(), _r = new THREE.Vector3();
  /** Where to look at a house from: the angle and distance over its street with the fewest trees in the way ({ a, r }). */
  function clearView(q) {
    const x = (q.x + q.driveX) / 2, z = (q.z + q.driveZ) / 2, trees = []; Aus.collidersNear(x, z, trees);
    let best = { a: q.yaw, r: 31 }, bs = Infinity;
    for (const r of [31, 27, 23]) for (const off of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75]) {
      const a = q.yaw + off, ux = Math.sin(a), uz = Math.cos(a); let s = Math.abs(off) * 0.8 + (31 - r) * 0.06;
      for (const t of trees) { if (t.kind !== 'tree') continue; const dx = t.x - x, dz = t.z - z, along = dx * ux + dz * uz, side = Math.abs(dx * uz - dz * ux); if (along > 3 && along < r + 3) s += Math.max(0, 1.6 + along * 0.16 - side); }   // a crown near the camera hides more
      if (s < bs - 1e-6) { bs = s; best = { a, r }; }
    }
    return best;
  }
  /** The deal screen's camera: a slow look round the picked vehicle, or the house from its street; the subject kept in
   *  the part of the screen the panel does not cover. */
  function camera_(dt, ox, oz) {
    camT += dt; let x, z, y, a, r, up, look, at = null;
    if (deal.cam) { at = deal.cam(dt); ({ x, z, a, r, up, look } = at); if (innerWidth < innerHeight) r *= 1.25; }
    else if (deal.kind === 'yard') {
      const o = stockOf(deal.y)[deal.car], p = o && deal.o.cars.get(o.id);
      if (p) { x = p.x; z = p.z; a = p.yaw + 0.62 * (Math.sign(deal.y.office) || 1) + Math.sin(camT * 0.25) * 0.3; r = 9.2; up = 2.3; look = 0.8; } else { x = deal.y.x; z = deal.y.z; a = deal.y.yaw + 0.4; r = 26; up = 7; look = 1.5; }
    } else { const q = deal.h || deal.p, w = deal.view || (deal.view = clearView(q)); x = (q.x + q.driveX) / 2; z = (q.z + q.driveZ) / 2; a = w.a + 0.07 * Math.sin(camT * 0.2); r = w.r; up = 6.5; look = 1.4; }
    if (innerWidth < innerHeight && deal.kind === 'yard') r *= 1.25;   // upright phones: the whole vehicle in a narrow view
    a += orbit.yaw; y = at ? at.y : World.height(x, z);
    const wide = innerWidth > innerHeight, k = wide ? r * 0.36 : 0, cx = x + Math.sin(a) * r, cz = z + Math.cos(a) * r, gy = Math.max(y, World.height(cx, cz) + 0.3);
    _r.set(Math.cos(a), 0, -Math.sin(a));   // the view's right-hand side
    camera.position.set(cx - ox, gy + up + orbit.pitch * 6, cz - oz); _t.set(x - ox + _r.x * k, y + look - r * (wide ? (innerHeight > 480 ? 0.12 : 0) : 0.28), z - oz + _r.z * k); camera.lookAt(_t);
    if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
  }

  let far = { x: NaN, z: NaN, n: -1, list: [] };
  /** The nearest For Sale boards out of sight of you: looked for in widening rings, again only when you have moved on. */
  function farSales(me) {
    if (!Aus.ready || !(tune.houseSaleShare > 0)) return [];
    if (Math.hypot(me.x - far.x, me.z - far.z) < 250 && far.n === Towns.state.active) return far.list;
    let list = []; for (const R of [500, 1000, 2000, 3500]) { list = Towns.listingsNear(me.x, me.z, R).filter(h => !Garage.propOf(G, h.id)); if (list.length) break; }
    far = { x: me.x, z: me.z, n: Towns.state.active, list }; return list;
  }
  /** Where a job points: the nearest car yard, or the nearest For Sale board ({ x, z, r, name }), or null. */
  function spot(kind) {
    const me = state.onFoot ? person : car.pos, near = kind === 'yard' ? (Aus.ready ? Towns.yardsNear(me.x, me.z, 4000) : []) : (sales.length ? sales : farSales(me)).map(h => ({ x: h.signX, z: h.signZ, name: h.address }));
    let best = null, bd = Infinity; for (const q of near) { const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < bd) { bd = d; best = q; } }
    return best && { x: best.x, z: best.z, r: kind === 'yard' ? 15 : 9, name: best.name };
  }
  /** True when a bill can go on your account: you have a place or another vehicle behind you. */
  const credit = () => G.props.length > 0 || G.cars.length > 1;
  function owe(n) { if (n > 0) { G.arrears += Math.round(n); msg(money(n) + ' of the tow went on your account. Pay it at home, at a yard, or from tomorrow\'s cash.', 'warn', 9); } }

  // ---- maps ------------------------------------------------------------------------------------------------------------
  /** Your places as destinations for the map: { id, name, kind: 'home', state, lat, lon, note, prop }. */
  function dests() { return Aus.ready ? G.props.map(p => { const g = Aus.toGeoHero(p.x, p.z); return { id: 'prop:' + p.id, name: p.name, kind: 'home', state: p.state, lat: g.lat, lon: g.lon, note: (p.mode === 'own' ? 'Your house in ' : 'Your rental in ') + p.town, prop: p }; }) : []; }
  /** The street outside one of your places (hero frame): [x, z, yaw], pulled up facing along it. */
  function outside(p) {
    const n = Towns.roadBy(p.driveX + Math.sin(p.yaw) * 10, p.driveZ + Math.cos(p.yaw) * 10, 40);
    return n ? [n.x, n.z, n.yaw] : [p.driveX + Math.sin(p.yaw) * 16, p.driveZ + Math.cos(p.yaw) * 16, p.yaw + Math.PI / 2];
  }

  return { reset, sync, drive, save, load, cleanBuild, step, bills, context, open, close, update, render, clockLine, camera: camera_, dests, outside, spot, credit, owe, drop, shortName, money, bake, ui: { btn, sheet, spec, swatch, say },
    get G() { return G; }, get current() { return cur() || {}; }, get deal() { return deal; }, get items() { return items; }, get yards() { return yards; }, get homes() { return homes; }, get sales() { return sales; }, dailyOut: () => Garage.dailyOut(G) };
})();
if (typeof window !== 'undefined') window.Trade = Trade;
