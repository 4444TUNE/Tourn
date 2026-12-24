// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-22
//
// bodies.js: the car yards' vehicles, drawn in code (no generated model for them yet). Each body is lofted from
// cross-sections along its length (rounded shoulders, a little tumblehome, wheel arches cut by the arch's own curve),
// with a glasshouse lofted the same way, glass panes laid on its sides, windscreen and rear window, and the parts
// that make each one itself: a steel bar, round lamps, a roof rack and a spare on the back door; chrome and roof rails;
// a tonneau and a sports bar; an alloy tray with a headboard. The panels are dense enough that vehicle.js's dents
// crumple them. Sizes come from the vehicle's data.js dims and its shape (the same numbers the physics uses), so what
// you see is what hits the ground.
// Frame: x to the vehicle's left, y up from the ground at stock ride height, z forward from the middle of the
// wheelbase. The rig places the group (vehicle.js applyBuild); anchors say where its lamps and snorkel go.
'use strict';

const Bodies = (() => {
  const R0 = 0.394, ARCH = 0.47;   // the stock tyre's radius; the wheel arch's radius about the axle (m)
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** Linear interpolation over [[z, value], ...], clamped at both ends. */
  function pw(keys, z) {
    if (z <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (z <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return a[1] + (b[1] - a[1]) * (z - a[0]) / Math.max(1e-6, b[0] - a[0]); }
    return keys[keys.length - 1][1];
  }

  // ---- the loft ----------------------------------------------------------------------------------------------------
  /** A cross-section's outline, all the way round: bottom centre, out along the floor, up the side (leaning in by
   *  `tb` at the top), over the shoulder (radius rt) and across the top; then the other side. 24 points, the same
   *  count every station so neighbours join up. */
  function section(hw, y0, y1, tb, rt, rb, out) {
    const h = Math.max(1e-4, y1 - y0); rt = Math.min(rt, h * 0.45); rb = Math.min(rb, h * 0.25);
    const half = [[0, y0], [hw * 0.5, y0]];
    half.push([hw - rb, y0], [hw, y0 + rb]);
    const sx0 = hw, sy0 = y0 + rb, sx1 = hw - tb, sy1 = y1 - rt;
    for (const t of [0.25, 0.5, 0.75]) half.push([sx0 + (sx1 - sx0) * t, sy0 + (sy1 - sy0) * t]);
    half.push([sx1, sy1]);
    for (const a of [Math.PI / 6, Math.PI / 3]) half.push([sx1 - rt + rt * Math.cos(a), sy1 + rt * Math.sin(a)]);
    half.push([sx1 - rt, y1], [(sx1 - rt) * 0.5, y1], [0, y1]);
    out.length = 0;
    for (const p of half) out.push(p);
    for (let i = half.length - 2; i >= 1; i--) out.push([-half[i][0], half[i][1]]);
    return out;
  }
  /** Where the side of a section is at height y (its outer face), for laying glass and seams on it. */
  function sideX(hw, y0, y1, tb, rt, rb, y) {
    const h = Math.max(1e-4, y1 - y0); rt = Math.min(rt, h * 0.45); rb = Math.min(rb, h * 0.25);
    const sy0 = y0 + rb, sy1 = y1 - rt, t = clamp((y - sy0) / Math.max(1e-4, sy1 - sy0), 0, 1);
    return hw - tb * t;
  }
  /** The z stations: every `step` metres, closer near the arches and the ends, and at each named z exactly. */
  function stations(z0, z1, step, fine, extra) {
    const zs = new Set();
    for (let z = z0; z < z1; z += step) zs.add(+z.toFixed(4));
    for (const [c, r, s] of fine) for (let z = Math.max(z0, c - r); z <= Math.min(z1, c + r); z += s) zs.add(+z.toFixed(4));
    for (const z of extra) if (z >= z0 && z <= z1) zs.add(+z.toFixed(4));
    zs.add(z0); zs.add(z1);
    return [...zs].sort((a, b) => a - b);
  }
  /**
   * A lofted shell: at each z, prof(z) -> { hw, y0, y1, tb, rt, rb }. Its sides are one smooth surface; its two ends
   * are flat caps with their own vertices, so they shade flat.
   */
  function loft(zs, prof) {
    const pos = [], idx = [], ring = [];
    let n = 0;
    for (const z of zs) {
      const p = prof(z); section(p.hw, p.y0, p.y1, p.tb, p.rt, p.rb, ring); n = ring.length;
      for (const [x, y] of ring) pos.push(x, y, z);
    }
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + (j + 1) % n, c = (i + 1) * n + (j + 1) % n, d = (i + 1) * n + j;
      idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // the caps
    const cp = [], ci = [];
    for (const [si, sgn] of [[0, -1], [zs.length - 1, 1]]) {
      const base = cp.length / 3; let cx = 0, cy = 0;
      for (let j = 0; j < n; j++) { const k = (si * n + j) * 3; cp.push(pos[k], pos[k + 1], pos[k + 2]); cx += pos[k]; cy += pos[k + 1]; }
      cp.push(cx / n, cy / n, zs[si]); const c = base + n;
      for (let j = 0; j < n; j++) { const a = base + j, b = base + (j + 1) % n; if (sgn > 0) ci.push(c, a, b); else ci.push(c, b, a); }
    }
    const caps = new THREE.BufferGeometry();
    caps.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); caps.setIndex(ci); caps.computeVertexNormals();
    return { sides: g, caps };
  }
  /** A flat polygon (convex, corners in order) as a geometry. */
  function poly(pts) {
    const pos = []; for (const p of pts) pos.push(p[0], p[1], p[2]);
    const idx = []; for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  /** A pane laid on a curved side as a grid: z from za to zb, y from yb up to top(z), x from side(z, y) (mirrored
   *  by sx), so it follows the panel everywhere and not just at its corners. */
  function pane(za, zb, yb, top, side, sx, nz = 10, ny = 5) {
    const pos = [], idx = [];
    for (let i = 0; i <= nz; i++) {
      const z = za + (zb - za) * i / nz, yt = top(z);
      for (let j = 0; j <= ny; j++) { const y = yb + (yt - yb) * j / ny; pos.push(sx * side(z, y), y, z); }
    }
    for (let i = 0; i < nz; i++) for (let j = 0; j < ny; j++) {
      const a = i * (ny + 1) + j, b = a + 1, c = a + ny + 2, d = a + ny + 1;
      if (sx > 0) idx.push(a, d, c, a, c, b); else idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // ---- the styles --------------------------------------------------------------------------------------------------
  /** How each body differs: bonnet height at the windscreen and at the nose, sill height, side lean and shoulder
   *  radius, how many side windows, and its parts. */
  const STYLES = {
    troopy: { bonnet: [1.1, 1.03], sill: 0.5, tb: 0.05, rt: 0.06, gtb: 0.06, grt: 0.07, wins: 3, bar: 'steel', lamps: 'round', grille: 'bars', rack: true, spare: true, flare: 0.05, step: true },
    luxwagon: { bonnet: [1.13, 1.0], rearRake: [0.16, 0.32], sill: 0.52, tb: 0.1, rt: 0.12, gtb: 0.13, grt: 0.12, wins: 3, bar: 'bumper', lamps: 'led', grille: 'chrome', rails: true, flare: 0.03, step: true, clad: true },
    dual: { bonnet: [1.09, 0.99], sill: 0.5, tb: 0.09, rt: 0.1, gtb: 0.11, grt: 0.1, wins: 2, bar: 'bumper', lamps: 'led', grille: 'black', tonneau: true, sportsbar: true, flare: 0.045, step: true },
    single: { bonnet: [1.03, 0.97], sill: 0.48, tb: 0.06, rt: 0.08, gtb: 0.07, grt: 0.08, wins: 1, bar: 'steel', lamps: 'square', grille: 'bars', tray: true, flare: 0.035 },
  };

  /**
   * The body of vehicle v (data.js) in a paint colour. S: its shape (vehicle.js shapeOf). opts.cheap: fewer shadows
   * (a parked or yard car). Returns { group, mats (every material, the rig's own copies), paintMats, anchors: { head,
   * tail, beam, snork, eye } } with anchors as [x (of the right-hand side's mirror, so use +-x), y, z] in the body frame.
   */
  function build(v, S, paint, opts = {}) {
    const st = STYLES[v.body && v.body.style] || STYLES.troopy;
    const L = v.dims.length, hw = v.dims.width / 2 - 0.015, wb = v.wheelbase, zN = L / 2, zT = -L / 2;
    const belt = S.beltY, roof = S.roofY, cab0 = S.cab[0], cab1 = S.cab[1], rf0 = S.roofZ[0], rf1 = S.roofZ[1];
    const group = new THREE.Group(); group.name = 'body-code';
    const paintM = new THREE.MeshPhysicalMaterial({ color: paint || '#e8e2d2', roughness: 0.36, metalness: 0.25, clearcoat: 0.7, clearcoatRoughness: 0.14 });
    const glass = new THREE.MeshStandardMaterial({ color: '#141c24', roughness: 0.06, metalness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const black = new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.85, metalness: 0.05 });
    const satin = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.5, metalness: 0.4 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#d6d9dc', roughness: 0.12, metalness: 1.0 });
    const alloy = new THREE.MeshStandardMaterial({ color: '#a9adb0', roughness: 0.4, metalness: 0.85 });
    const seamM = new THREE.MeshStandardMaterial({ color: '#0f1011', roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const lampM = new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.08, metalness: 0.9 });
    const mats = [paintM, glass, black, satin, chrome, alloy, seamM, lampM];
    const add = (geo, m, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow && !opts.cheap; o.receiveShadow = !opts.cheap; group.add(o); return o; };
    const box = (w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = add(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
    const cyl = (r, len, m, x, y, z, rx = 0, ry = 0, rz = 0, seg = 12) => { const o = add(new THREE.CylinderGeometry(r, r, len, seg), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
    const axles = [wb / 2, -wb / 2];

    // ---- the lower body: sills to the belt, bonnet over the engine, arches over the wheels ----
    const lz0 = st.tray ? cab0 - 0.02 : zT, lz1 = zN;
    const bon = [[lz0, belt], [cab1, belt], [cab1 + 0.06, st.bonnet[0]], [zN - 0.22, st.bonnet[1]], [zN - 0.05, st.bonnet[1] - 0.04], [zN, st.bonnet[1] - 0.1]];
    const lowProf = z => {
      let y0 = st.sill;
      for (const za of axles) { const dz = z - za; if (Math.abs(dz) < ARCH) y0 = Math.max(y0, R0 + Math.sqrt(ARCH * ARCH - dz * dz)); }
      const endN = clamp((zN - z) / 0.2, 0, 1), endT = clamp((z - lz0) / 0.1, 0, 1);
      y0 += (1 - endN) * 0.05;
      return { hw: hw - (1 - endN) * 0.05 - (1 - endT) * 0.02, y0, y1: pw(bon, z), tb: st.tb, rt: st.rt, rb: 0.05 };
    };
    const zsLow = stations(lz0, lz1, 0.14, axles.map(a => [a, ARCH + 0.04, 0.04]).concat([[zN, 0.22, 0.04], [lz0, 0.1, 0.04]]), [cab1, cab1 + 0.06]);
    const low = loft(zsLow, lowProf);
    add(low.sides, paintM); add(low.caps, paintM);
    // under the guards: black wheel-well liners and the engine bay's underside between the arches
    for (const za of axles) if (za > lz0) box(v.track - 0.5, 0.5, ARCH * 2 - 0.1, black, 0, 0.78, za);
    box(hw * 2 - 0.3, 0.12, Math.max(0.2, Math.min(zN, lz1) - Math.max(lz0, -wb / 2) - 0.5), black, 0, st.sill + 0.02, (Math.max(lz0, -wb / 2) + zN) / 2);

    // ---- the glasshouse: belt to roof, windscreen raked from the roof's front to the bonnet ----
    const rr = st.rearRake || [0.05, 0.1];   // how far the roof drops at the back, and over what length
    const roofK = [[cab0, roof - rr[0]], [cab0 + rr[1], roof], [rf1, roof], [cab1, belt + 0.03]];
    if (rf0 > cab0 + rr[1]) roofK.splice(1, 0, [rf0, roof]);
    const ghw = hw - st.tb - 0.01;
    const gProf = z => ({ hw: ghw, y0: belt - 0.03, y1: pw(roofK, z), tb: st.gtb, rt: st.grt, rb: 0.01 });
    const zsG = stations(cab0, cab1, 0.12, [[cab0, rr[1] + 0.04, 0.04], [rf1, 0.1, 0.05]], [rf1, cab0 + rr[1]]);
    const gh = loft(zsG, gProf);
    add(gh.sides, paintM); add(gh.caps, paintM);
    const gSide = (z, y) => { const p = gProf(z); return sideX(p.hw, p.y0, p.y1, p.tb, p.rt, p.rb, y) + 0.007; };
    const gTop = z => Math.min(roof - 0.07, pw(roofK, z) - st.grt - 0.02);
    // side windows: wins panes between the B pillars, the front one cut by the windscreen's rake
    const wz0 = cab0 + (st.tray ? 0.12 : 0.22), wz1 = cab1 - 0.1, gap = 0.12, wl = (wz1 - wz0 - gap * (st.wins - 1)) / st.wins, yb = belt + 0.05;
    const pillars = [];
    for (let i = 0; i < st.wins; i++) {
      const za = wz0 + i * (wl + gap), zb = za + wl; if (i) pillars.push(za - gap / 2);
      for (const sx of [-1, 1]) add(pane(za, zb, yb, z => Math.max(yb + 0.06, gTop(z)), gSide, sx), glass, false);
    }
    // windscreen and rear window
    { const wTop = roof - 0.06, zt = rf1 + 0.06, zb = cab1 - 0.08, yb2 = pw(roofK, zb) + 0.004, yt = pw(roofK, zt) + 0.004, xt = ghw - st.gtb - st.grt - 0.02, xb = xt + 0.02;
      add(poly([[-xb, yb2, zb], [xb, yb2, zb], [xt, Math.min(yt, wTop), zt], [-xt, Math.min(yt, wTop), zt]]), glass, false); }
    { const z = cab0 - 0.004, xt = ghw - st.gtb - 0.12, top = roof - rr[0] - 0.08, bot = st.tray || st.tonneau ? belt + 0.14 : belt + 0.08;
      add(poly([[xt, bot, z], [-xt, bot, z], [-xt + 0.03, top, z], [xt - 0.03, top, z]]), glass, false); }

    // ---- seams, handles, mirrors ----
    const lSide = (z, y) => { const p = lowProf(z); return sideX(p.hw, p.y0, p.y1, p.tb, p.rt, p.rb, y) + 0.003; };
    const seam = (z, y0, y1) => { for (const sx of [-1, 1]) { const a = lSide(z, y0), b = lSide(z, y1); add(poly(sx > 0 ? [[sx * a, y0, z - 0.006], [sx * a, y0, z + 0.006], [sx * b, y1, z + 0.006], [sx * b, y1, z - 0.006]] : [[sx * a, y0, z + 0.006], [sx * a, y0, z - 0.006], [sx * b, y1, z - 0.006], [sx * b, y1, z + 0.006]]), seamM, false); } };
    const doorTop = belt - 0.02, doorBot = st.sill + 0.06;
    seam(cab1 - 0.04, Math.max(doorBot, lowProf(cab1 - 0.04).y0 + 0.04), doorTop);
    for (const z of pillars) seam(z, doorBot, doorTop);
    const lastDoor = st.wins > 1 ? (st.wins >= 3 ? pillars[pillars.length - 1] - 0.02 : wz0 - 0.02) : wz0 - 0.04;
    seam(lastDoor, Math.max(doorBot, lowProf(lastDoor).y0 + 0.04), doorTop);
    for (const z of [cab1 - 0.28].concat(pillars.slice(0, 1).map(p => p - 0.2))) for (const sx of [-1, 1]) box(0.03, 0.035, 0.14, satin, sx * (lSide(z, belt - 0.12) + 0.01), belt - 0.12, z);
    for (const sx of [-1, 1]) {   // mirrors on short stalks at the foot of the A pillar
      box(0.04, 0.04, 0.12, satin, sx * (hw + 0.04), belt + 0.1, cab1 - 0.2);
      box(0.06, 0.2, 0.24, black, sx * (hw + 0.11), belt + 0.16, cab1 - 0.22);
    }

    // ---- front: grille, lamps, bar or bumper ----
    const yL = st.bonnet[1] - 0.2;   // lamp centre height
    const head = st.lamps === 'round' ? [hw - 0.28, yL, zN + 0.012] : [hw - 0.24, yL + 0.02, zN + 0.012];
    if (st.grille === 'chrome') {
      box(hw * 1.05, 0.34, 0.05, satin, 0, yL - 0.02, zN - 0.01);
      for (let i = 0; i < 5; i++) box(hw * 1.05, 0.025, 0.03, chrome, 0, yL - 0.15 + i * 0.07, zN + 0.02);
      box(hw * 1.1, 0.05, 0.04, chrome, 0, yL + 0.17, zN + 0.01);
    } else if (st.grille === 'black') {
      box(hw * 1.0, 0.36, 0.05, black, 0, yL - 0.04, zN - 0.01);
      for (let i = 0; i < 3; i++) box(hw * 1.0, 0.03, 0.03, satin, 0, yL - 0.13 + i * 0.1, zN + 0.02);
    } else {
      box(hw * 0.95, 0.3, 0.05, black, 0, yL, zN - 0.01);
      for (let i = 0; i < 4; i++) box(hw * 0.95, 0.03, 0.03, st.bar === 'steel' ? alloy : satin, 0, yL - 0.1 + i * 0.07, zN + 0.02);
    }
    for (const sx of [-1, 1]) {
      if (st.lamps === 'round') { cyl(0.12, 0.05, chrome, sx * head[0], head[1], zN, Math.PI / 2, 0, 0, 20); }
      else if (st.lamps === 'led') { box(0.34, 0.13, 0.06, lampM, sx * (hw - 0.26), yL + 0.04, zN - 0.005); box(0.32, 0.018, 0.02, new THREE.MeshBasicMaterial({ color: '#f4f8ff' }), sx * (hw - 0.26), yL - 0.01, zN + 0.03); }
      else box(0.26, 0.17, 0.05, lampM, sx * head[0], head[1], zN - 0.005);
      box(0.1, 0.05, 0.04, new THREE.MeshStandardMaterial({ color: '#d98a1a', emissive: '#5a3000', roughness: 0.3 }), sx * (hw - 0.07), yL - 0.02, zN + 0.005);   // indicators
    }
    if (st.bar === 'steel') {   // a steel bullbar: the bar across, the uprights and the loop over the grille
      box(hw * 2 + 0.04, 0.2, 0.18, satin, 0, 0.58, zN + 0.12);
      for (const sx of [-0.55, 0.55]) { cyl(0.032, 0.62, satin, sx, 0.98, zN + 0.16); }
      cyl(0.032, 1.16, satin, 0, 1.28, zN + 0.16, 0, 0, Math.PI / 2);
      box(0.5, 0.05, 0.05, satin, 0, 0.84, zN + 0.17);
    } else {
      box(hw * 2 + 0.02, 0.24, 0.2, st.grille === 'chrome' ? satin : black, 0, 0.6, zN + 0.02);
      box(hw * 1.2, 0.08, 0.06, black, 0, 0.5, zN + 0.12);
    }
    // number plate front
    box(0.37, 0.12, 0.01, new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.6 }), 0, 0.6, zN + 0.13 + (st.bar === 'steel' ? 0.08 : 0));

    // ---- wheel arch flares and side steps ----
    for (const za of axles) {
      if (st.tray && za < lz0) continue;
      for (const sx of [-1, 1]) {
        const t = add(new THREE.TorusGeometry(ARCH + 0.01, st.flare, 6, 18, Math.PI), black);
        t.rotation.y = Math.PI / 2; t.scale.set(1, 1, 2.2); t.position.set(sx * (hw + 0.005), R0, za);
      }
    }
    if (st.step) for (const sx of [-1, 1]) box(0.16, 0.05, wb - ARCH * 2 - 0.1, st.clad ? alloy : black, sx * (hw - 0.02), st.sill - 0.08, 0);
    if (st.clad) for (const sx of [-1, 1]) { const z0 = -wb / 2 + ARCH + 0.04, z1 = wb / 2 - ARCH - 0.04; box(0.03, 0.12, z1 - z0, satin, sx * (lSide(0, st.sill + 0.08) + 0.012), st.sill + 0.08, (z0 + z1) / 2); }

    // ---- rear ----
    const tail = [hw - 0.08, belt - 0.12, zT - 0.012];
    if (st.tray) {
      // an alloy tray on the chassis: deck, drop sides, tailgate, a headboard with a mesh guard
      const tz0 = zT + 0.02, tz1 = cab0 - 0.08, tl = tz1 - tz0, deck = S.trayY - 0.24, tw = hw * 2 + 0.06;
      box(0.18, 0.16, tl + 0.6, satin, 0.45, deck - 0.2, (tz0 + tz1) / 2 + 0.3); box(0.18, 0.16, tl + 0.6, satin, -0.45, deck - 0.2, (tz0 + tz1) / 2 + 0.3);   // chassis rails
      box(tw, 0.06, tl, alloy, 0, deck, (tz0 + tz1) / 2);
      for (const sx of [-1, 1]) box(0.05, 0.26, tl, alloy, sx * tw / 2, deck + 0.15, (tz0 + tz1) / 2);
      box(tw, 0.26, 0.05, alloy, 0, deck + 0.15, tz0);
      box(tw, 0.05, 0.08, alloy, 0, S.trayY + 0.38, tz1); box(tw, 0.05, 0.08, alloy, 0, deck + 0.29, tz1);
      for (let i = 0; i <= 8; i++) box(0.035, 0.36, 0.035, alloy, -tw / 2 + 0.03 + i * (tw - 0.06) / 8, S.trayY + 0.2, tz1);
      for (const sx of [-1, 1]) box(0.05, 0.05, 0.22, alloy, sx * (tw / 2 - 0.02), deck + 0.3, tz1 + 0.1);
      box(0.24, 0.18, 0.03, new THREE.MeshStandardMaterial({ color: '#d0d4d6', roughness: 0.5 }), 0, deck - 0.12, tz0 - 0.03);
      for (const sx of [-1, 1]) box(0.3, 0.3, 0.02, black, sx * 0.72, 0.32, -wb / 2 - 0.55);   // mudflaps
      tail[0] = tw / 2 - 0.08; tail[1] = deck - 0.1; tail[2] = tz0 - 0.02;
    } else {
      box(hw * 2 + 0.02, 0.2, 0.18, black, 0, 0.58, zT - 0.02);
      box(0.37, 0.12, 0.01, new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.6 }), 0, st.tonneau ? 0.88 : 0.82, zT - 0.012);
      box(0.12, 0.1, 0.3, satin, 0, 0.46, zT - 0.1);   // tow hitch
    }
    if (st.tonneau) {   // the tub: a black tonneau over it, the tailgate's seam, and a sports bar behind the cab
      const z0 = zT + 0.06, z1 = cab0 - 0.06, y = belt + 0.004;
      add(poly([[hw - 0.06, y, z0], [-(hw - 0.06), y, z0], [-(hw - 0.06), y, z1], [hw - 0.06, y, z1]]), black, false);
      for (const sx of [-1, 1]) {
        cyl(0.035, 0.62, chrome, sx * (hw - 0.12), belt + 0.3, cab0 - 0.18);
        cyl(0.03, 0.75, chrome, sx * (hw - 0.12), belt + 0.3, cab0 - 0.5, 0.95, 0, 0);   // the stay back to the tub
      }
      cyl(0.035, (hw - 0.12) * 2, chrome, 0, belt + 0.6, cab0 - 0.18, 0, 0, Math.PI / 2);
      const tz = zT + 0.01; add(poly([[hw - 0.04, belt - 0.05, tz - 0.004], [-(hw - 0.04), belt - 0.05, tz - 0.004], [-(hw - 0.04), belt - 0.06, tz - 0.004], [hw - 0.04, belt - 0.06, tz - 0.004]]), seamM, false);
    }
    if (st.spare) {   // a spare on the back door, in a black cover
      cyl(0.37, 0.24, black, -0.32, 1.12, zT - 0.15, Math.PI / 2, 0, 0, 22);
      cyl(0.2, 0.25, satin, -0.32, 1.12, zT - 0.15, Math.PI / 2, 0, 0, 16);
      add(poly([[0.004, st.sill + 0.08, zT - 0.004], [-0.004, st.sill + 0.08, zT - 0.004], [-0.004, roof - 0.1, zT - 0.004], [0.004, roof - 0.1, zT - 0.004]]), seamM, false);   // barn doors' split
    }
    if (st.rack) {   // a roof rack: rails round the edge and bars across
      const y = roof + 0.08, rz0 = rf0 + 0.05, rz1 = rf1 - 0.1, rw = ghw - st.gtb - 0.02;
      for (const sx of [-1, 1]) { box(0.04, 0.04, rz1 - rz0, black, sx * rw, y, (rz0 + rz1) / 2); for (let i = 0; i < 4; i++) box(0.04, 0.08, 0.04, black, sx * rw, roof + 0.03, rz0 + 0.1 + i * (rz1 - rz0 - 0.2) / 3); }
      for (let i = 0; i < 6; i++) box(rw * 2, 0.03, 0.05, black, 0, y, rz0 + 0.05 + i * (rz1 - rz0 - 0.1) / 5);
    }
    if (st.rails) for (const sx of [-1, 1]) box(0.04, 0.04, rf1 - rf0 - 0.1, alloy, sx * (ghw - st.gtb - 0.06), roof + 0.04, (rf0 + rf1) / 2);

    const beam = [head[0], head[1], zN + 0.03];
    const snork = [-(hw + 0.035), roof - 1.1, cab1 - 0.25];
    // the bonnet camera: over the middle of the bonnet, clear of the windscreen's glass (which is dark from both sides)
    const eye = [0, Math.max(st.bonnet[0] + 0.3, st.bar === 'steel' ? 1.38 : 0), cab1 + 0.12];
    return { group, mats, paintMats: [paintM], anchors: { head, tail, beam, snork, eye } };
  }

  return { build, STYLES, section, sideX, stations, loft, pw };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Bodies;
