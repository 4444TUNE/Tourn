// PROTOTYPE - NOT FOR PRODUCTION
// Street lights near the player (lamps.js). towns.js says where each lamp stands (lampsIn, lampsNear); this draws
// them: the poles with their arms and heads, by day and night; and at night the lit lenses, a soft pool of light on
// the road under each, a glow round each lens that stays a couple of pixels wide far off (so a town at night shows
// as a grid of lights across the dark), and a few real lights at the lamps nearest the player, so the wagon and the
// people are lit as they pass under them. Lights placed by others join in (a roadhouse's canopy: setExtra). Loads as
// window.Lamps in the browser and module.exports in Node, where its pure helpers are tested.
(function () {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---- Pure helpers ------------------------------------------------------------------------------------------
  /** How lit the lamps are at a nightness n (0 by day to 1 at night): a photocell turns them on at dusk, a little
   *  before full dark, and off again at dawn. on0, on1: the nightness they start and finish coming on at. */
  function lampOn(n, on0 = 0.06, on1 = 0.3) { return clamp((n - on0) / (on1 - on0), 0, 1); }

  /** The n lamps nearest (x, z) in list ([{ x, z }]), nearest first, each with a weight that fades it out as the
   *  next nearest closes on it: w = (d(n + 1) - d) / fade, clamped to 0..1. A real light handed from lamp to lamp by
   *  this never pops: by the time a lamp drops out of the n nearest its weight is 0. Returns [{ i, d, w }]. */
  function pickNearest(list, x, z, n, fade) {
    const ds = [], is = [];   // the n + 1 nearest so far, sorted
    for (let i = 0; i < list.length; i++) {
      const d = Math.hypot(list[i].x - x, list[i].z - z);
      if (ds.length > n && d >= ds[ds.length - 1]) continue;
      let j = ds.length; ds.push(d); is.push(i);
      while (j > 0 && ds[j - 1] > d) { ds[j] = ds[j - 1]; is[j] = is[j - 1]; j--; }
      ds[j] = d; is[j] = i;
      if (ds.length > n + 1) { ds.pop(); is.pop(); }
    }
    const next = ds.length > n ? ds[n] : Infinity, out = [];
    for (let j = 0; j < Math.min(n, ds.length); j++) out.push({ i: is[j], d: ds[j], w: next === Infinity ? 1 : clamp((next - ds[j]) / Math.max(1e-6, fade), 0, 1) });
    return out;
  }

  /** Where a lamp's light comes from, its head at the end of its arm: { x, y, z } (hero frame), from its foot (x, z,
   *  ground height gy), the way its arm reaches (dx, dz) and its kind's pole height and arm. */
  function headOf(o, gy, K) { return { x: o.x + o.dx * K.arm, y: gy + K.h, z: o.z + o.dz * K.arm }; }

  /** A pool of light's ellipse: its centre a little out from under the head toward the middle of the road, longer
   *  along the road than across it. Returns { x, z, along, across } (metres; radii). */
  function poolOf(o, K) { return { x: o.x + o.dx * (K.arm + K.r * 0.12), z: o.z + o.dz * (K.arm + K.r * 0.12), along: K.r, across: K.r * 0.72 }; }

  /** The plane through four heights round a point (h(x +- s, z), h(x, z +- s)): { y at the middle, slope along x,
   *  slope along z }, so a pool of light can lie on a sloping street instead of cutting into it. */
  function planeOf(h, x, z, s) {
    const hx0 = h(x - s, z), hx1 = h(x + s, z), hz0 = h(x, z - s), hz1 = h(x, z + s);
    return { y: (hx0 + hx1 + hz0 + hz1) / 4, sx: (hx1 - hx0) / (2 * s), sz: (hz1 - hz0) / (2 * s) };
  }

  // ---- Drawing (browser) -------------------------------------------------------------------------------------
  let T = null, root = null, group = null, kinds = null, poleMeshes = {}, lens = null, pools = null, glow = null, glowMat = null;
  let spots = [], lights = 0, lit = [];
  let list = [], poles = [], extraNear = [], pending = [], seen = { x: NaN, z: NaN, changed: -1, extra: -1, night: false }, extraV = 0;
  let _m, _q, _q2, _v, _s, _up, _n;   // scratch, made in init (THREE is the page's)
  const extras = new Map();
  const stats = { waiting: 0, lamps: 0, poles: 0, pools: 0, glows: 0, refills: 0, ms: 0, lit: [] };
  const CAP = { poles: 2500, pools: 1500, glows: 24000 };
  /** Kinds of light that stand on no pole (placed by others: setExtra). canopy: a roadhouse's downlights. */
  const EXTRA_KINDS = { canopy: { h: 0, arm: 0, off: 0, r: 8, col: '#eef2ff', extra: true } };

  /** Puts a list of geometries together as one (positions and normals), for a pole, its arm and its head. */
  function merge(parts) {
    const ps = parts.map(g => (g.index ? g.toNonIndexed() : g));
    let n = 0; for (const g of ps) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let o = 0;
    for (const g of ps) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.computeBoundingSphere();
    return g;
  }
  /** A galvanised pole of a kind: a tapered post on a footing, an arm rising a little as it reaches out over the
   *  road (+z), and the light's housing at its end. */
  function poleGeometry(K) {
    const h = K.h, arm = K.arm, big = K.h >= 10, rise = 0.35;
    const post = new T.CylinderGeometry(0.055, 0.1, h, 8, 1, true); post.translate(0, h / 2, 0);
    const foot = new T.CylinderGeometry(0.15, 0.17, 0.6, 8); foot.translate(0, 0.3, 0);
    const len = Math.hypot(arm, rise), a = new T.CylinderGeometry(0.04, 0.045, len, 6, 1, true);
    a.rotateX(Math.atan2(arm, rise)); a.translate(0, h - rise / 2, arm / 2);
    const head = new T.BoxGeometry(big ? 0.4 : 0.32, big ? 0.15 : 0.12, big ? 0.9 : 0.66); head.translate(0, h + 0.02, arm - 0.04);
    return merge([post, foot, a, head]);
  }
  /** The texture of a pool of light: bright under the lamp, fading smoothly to nothing at its edge. */
  function poolTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), im = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const u = (x + 0.5) / 64 - 1, v = (y + 0.5) / 64 - 1, r2 = u * u + v * v;
      const a = r2 >= 1 ? 0 : (Math.exp(-r2 * 3.2) - Math.exp(-3.2)) / (1 - Math.exp(-3.2));   // a soft bell, nothing at the rim
      const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.round(255 * a); im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; return t;
  }

  /** Sets up the drawing: THREE, the root the lamps hang under (hero frame), the lamp kinds (towns.js LAMPS) and
   *  how many real lights may follow the player (0 to 4; fixed from now on: changing the scene's light count makes
   *  every material build its shaders again). */
  function init(THREE, rootObj, lampKinds, nLights) {
    T = THREE; root = rootObj;
    _m = new T.Matrix4(); _q = new T.Quaternion(); _q2 = new T.Quaternion(); _v = new T.Vector3(); _s = new T.Vector3(); _up = new T.Vector3(0, 1, 0); _n = new T.Vector3();
    kinds = Object.assign({}, lampKinds, EXTRA_KINDS);
    for (const k in kinds) kinds[k].c = new T.Color(kinds[k].col);
    group = new T.Group(); group.name = 'street lights'; root.add(group);
    const metal = new T.MeshStandardMaterial({ color: '#a3a8ab', roughness: 0.45, metalness: 0.7 });
    for (const k in lampKinds) {
      const m = new T.InstancedMesh(poleGeometry(kinds[k]), metal, CAP.poles); m.count = 0; m.name = 'street light poles ' + k;
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m); poleMeshes[k] = m;
    }
    // the lenses: a diffuser under each head, pale by day and lit at night
    const lg = new T.PlaneGeometry(0.26, 0.56); lg.rotateX(Math.PI / 2);
    lens = new T.InstancedMesh(lg, new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), CAP.poles);
    lens.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP.poles * 3), 3); lens.count = 0; lens.frustumCulled = false; lens.name = 'street light lenses'; group.add(lens);
    // the pools of light: added over the road, lying on it
    const pg = new T.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    pools = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: poolTexture(), color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), CAP.pools);
    pools.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP.pools * 3), 3); pools.count = 0; pools.frustumCulled = false; pools.renderOrder = 3; pools.name = 'street light pools'; group.add(pools);
    // the glows: one point a lamp, at least uMin pixels wide however far, dimmed by the night air with distance
    const gg = new T.BufferGeometry();
    gg.setAttribute('position', new T.BufferAttribute(new Float32Array(CAP.glows * 3), 3));
    gg.setAttribute('aCol', new T.BufferAttribute(new Float32Array(CAP.glows * 3), 3));
    gg.setDrawRange(0, 0);
    glowMat = new T.ShaderMaterial({
      uniforms: { uOn: { value: 0 }, uScale: { value: 600 }, uSize: { value: 3 }, uMin: { value: 2 }, uMax: { value: 64 }, uHaze: { value: 6000 }, uGain: { value: 1 } },
      vertexShader: 'attribute vec3 aCol; uniform float uOn, uScale, uSize, uMin, uMax, uHaze, uGain; varying vec3 vC; varying float vPx;\n' +
        'void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(-mv.z, 0.5); float px = uSize * uScale / d;\n' +
        '  float k = px < uMin ? px / uMin : 1.0;   // far off: kept uMin pixels wide, a little dimmer for it\n' +
        '  vPx = clamp(px, uMin, uMax); gl_PointSize = vPx; vC = aCol * uOn * uGain * (0.5 + 0.5 * k) * exp(-d / uHaze); gl_Position = projectionMatrix * mv; }',
      // a few pixels wide: an even dot, as a far light is; wider: a bright core in a soft halo
      fragmentShader: 'varying vec3 vC; varying float vPx; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p); if (r2 > 1.0) discard;\n' +
        '  float halo = exp(-r2 * 5.0) * 0.55 + exp(-r2 * 45.0); gl_FragColor = vec4(vC * mix(1.0 - 0.4 * r2, halo, smoothstep(3.0, 9.0, vPx)), 1.0); }',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    glow = new T.Points(gg, glowMat); glow.frustumCulled = false; glow.renderOrder = 4; glow.name = 'street light glows'; group.add(glow);
    setLights(nLights);
  }
  /** How many real lights follow the player from lamp to lamp (0 to 4). Changing it changes the scene's light count,
   *  so every material builds its shaders again: only at start and with a change of graphics profile. */
  function setLights(n) {
    n = Math.max(0, Math.min(4, n | 0));
    if (!root || n === lights) return;
    for (const s of spots) { root.remove(s.target); root.remove(s); s.dispose(); }
    spots = []; lights = n;
    for (let i = 0; i < n; i++) {
      const s = new T.SpotLight(0xffffff, 0, 30, 1, 0.65, 1.6); s.castShadow = false;
      const tg = new T.Object3D(); root.add(tg); s.target = tg; root.add(s); spots.push(s);
    }
  }
  /** Lights placed by others under key (null drops them): [{ x, z, y (the light's height, hero frame), kind }]. */
  function setExtra(key, items) {
    if (items) extras.set(key, items.map(o => Object.assign({ dx: 0, dz: 0, extra: true }, o))); else extras.delete(key);
    extraV++;
  }
  /** Fills the poles, lenses, pools and glows from the lamps near the player. */
  function refill(px, pz, h, near, opt, night) {
    const t0 = performance.now();
    list.length = 0;
    near(px, pz, night ? Math.max(opt.glowM, opt.poleM) : opt.poleM, list);
    for (const [, it] of extras) for (const o of it) if (Math.hypot(o.x - px, o.z - pz) < (night ? opt.glowM : opt.poleM)) list.push(o);
    const P2 = opt.poleM * opt.poleM, Q2 = opt.poolM * opt.poolM;
    poles.length = 0; extraNear.length = 0;
    const cx = Math.round(px / 64) * 64, cz = Math.round(pz / 64) * 64;
    for (const k in poleMeshes) { poleMeshes[k].count = 0; poleMeshes[k].position.set(cx, 0, cz); }
    lens.position.set(cx, 0, cz); pools.position.set(cx, 0, cz); glow.position.set(cx, 0, cz);
    let nl = 0, np = 0, ng = 0;
    const gp = glow.geometry.attributes.position.array, gc = glow.geometry.attributes.aCol.array;
    for (const o of list) {
      const K = kinds[o.kind]; if (!K) continue;
      const d2 = (o.x - px) * (o.x - px) + (o.z - pz) * (o.z - pz);
      if (o.gy === undefined) {   // the ground at its foot (kept: the ground does not move): far lamps' a few a frame (update)
        if (d2 > P2 && !o.extra) { if (!o.queued) { o.queued = true; pending.push(o); } continue; }
        o.gy = h(o.x, o.z);
      }
      const hd = o.head || (o.head = o.extra ? { x: o.x, y: o.y, z: o.z } : headOf(o, o.gy, K));
      if (!o.extra && d2 < P2) {
        const pm = poleMeshes[o.kind];
        if (pm && pm.count < CAP.poles && nl < CAP.poles) {
          const yaw = Math.atan2(o.dx, o.dz);
          _q.setFromAxisAngle(_up, yaw); _v.set(o.x - cx, o.gy, o.z - cz); _s.set(1, 1, 1); _m.compose(_v, _q, _s); pm.setMatrixAt(pm.count++, _m);
          const big = K.h >= 10 ? 1.3 : 1;
          _v.set(hd.x - cx, hd.y - (K.h >= 10 ? 0.06 : 0.045), hd.z - cz); _s.set(big, 1, big); _m.compose(_v, _q, _s); lens.setMatrixAt(nl, _m);
          lens.instanceColor.setXYZ(nl, K.c.r, K.c.g, K.c.b); nl++;
          poles.push(o);
        }
      }
      if (o.extra && d2 < P2) extraNear.push(o);
      if (night && d2 < Q2 && np < CAP.pools) {
        const pl = o.extra ? { x: o.x, z: o.z, along: K.r, across: K.r } : poolOf(o, K);
        if (!o.pl) { o.pl = planeOf(h, pl.x, pl.z, K.r * 0.6); }
        // the quad turned to the road (its across axis along the arm), tilted to the street's slope, just above it
        const yaw = Math.atan2(o.dx || 0, o.dz || 1);
        _n.set(-o.pl.sx, 1, -o.pl.sz).normalize(); _q.setFromUnitVectors(_up, _n); _q.multiply(_q2.setFromAxisAngle(_up, yaw));
        _v.set(pl.x - cx, o.pl.y + 0.14, pl.z - cz); _s.set(pl.along * 2, 1, pl.across * 2); _m.compose(_v, _q, _s); pools.setMatrixAt(np, _m);
        const g = K.extra ? 0.75 : 1; pools.instanceColor.setXYZ(np, K.c.r * g, K.c.g * g, K.c.b * g); o.pi = np; np++;
      } else o.pi = -1;
      if (night && ng < CAP.glows) {
        gp[ng * 3] = hd.x - cx; gp[ng * 3 + 1] = hd.y - 0.12; gp[ng * 3 + 2] = hd.z - cz;
        const g = o.kind === 'res' || o.kind === 'lane' ? 0.8 : o.extra ? 0.55 : 1;
        gc[ng * 3] = K.c.r * g; gc[ng * 3 + 1] = K.c.g * g; gc[ng * 3 + 2] = K.c.b * g; ng++;
      }
    }
    for (const k in poleMeshes) poleMeshes[k].instanceMatrix.needsUpdate = true;
    lens.count = nl; lens.instanceMatrix.needsUpdate = true; lens.instanceColor.needsUpdate = true;
    pools.count = np; pools.instanceMatrix.needsUpdate = true; pools.instanceColor.needsUpdate = true;
    glow.geometry.setDrawRange(0, ng); glow.geometry.attributes.position.needsUpdate = true; glow.geometry.attributes.aCol.needsUpdate = true;
    lit.length = 0;
    Object.assign(stats, { waiting: pending.length, lamps: list.length, poles: nl, pools: np, glows: ng, refills: stats.refills + 1, ms: +(performance.now() - t0).toFixed(2) });
  }
  /** Keeps the street lights drawn round the player. a: { px, pz (hero frame: where to draw round), fx, fz (where the
   *  real lights follow: the wagon or the person on foot), on (lampOn: 0 day to 1 lit), height(x, z), near(x, z, R,
   *  out) (towns.js lampsNear), changed (a number that changes when the towns do), camera, renderer, opt: { poleM,
   *  poolM, glowM, step, pool (pool brightness), glow (glow brightness), light (a real light's strength), swap
   *  (how far, m, a real light fades over as it is handed on), comp (how much of a pool a real light takes over),
   *  minPx (a far glow's width, pixels), glowSize (a near glow's width, m), heightMs (ms a frame for far lamps'
   *  ground heights) } }. */
  function update(a) {
    if (!group) return;
    const opt = a.opt, night = a.on > 0.001;
    if (pending.length) {   // the far lamps' ground heights, within a few tenths of a millisecond a frame; then drawn
      const t0 = performance.now(); let n = 0;
      while (pending.length && ((++n & 15) || performance.now() - t0 < opt.heightMs)) { const o = pending.pop(); o.queued = false; if (o.gy === undefined) o.gy = a.height(o.x, o.z); }
      if (!pending.length) seen.x = NaN;
    }
    if (Math.hypot(a.px - seen.x, a.pz - seen.z) > opt.step || a.changed !== seen.changed || extraV !== seen.extra || night !== seen.night) {
      seen.x = a.px; seen.z = a.pz; seen.changed = a.changed; seen.extra = extraV; seen.night = night;
      refill(a.px, a.pz, a.height, a.near, opt, night);
    }
    lens.material.color.setScalar(0.42 + 0.58 * a.on);
    pools.visible = glow.visible = night;
    pools.material.color.setScalar(a.on * opt.pool);
    glowMat.uniforms.uOn.value = a.on; glowMat.uniforms.uGain.value = opt.glow;
    if (a.renderer && a.camera) {
      const hgt = a.renderer.getDrawingBufferSize(_s).y;
      glowMat.uniforms.uScale.value = hgt / (2 * Math.tan(a.camera.fov * Math.PI / 360));
      glowMat.uniforms.uMin.value = opt.minPx * a.renderer.getPixelRatio(); glowMat.uniforms.uMax.value = 64 * a.renderer.getPixelRatio();
      glowMat.uniforms.uSize.value = opt.glowSize;
    }
    // the real lights: handed along the lamps nearest the wagon; each takes over that much of its lamp's pool
    for (const o of lit) if (o.pi >= 0 && o.pi < pools.count) { const K = kinds[o.kind], g = K.extra ? 0.75 : 1; pools.instanceColor.setXYZ(o.pi, K.c.r * g, K.c.g * g, K.c.b * g); }
    const dirty = lit.length > 0; lit = [];
    const cand = extraNear.length ? poles.concat(extraNear) : poles;
    const pick = night && lights ? pickNearest(cand, a.fx, a.fz, lights, opt.swap) : [];
    stats.lit = [];
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i], p = pick[i];
      if (!p || !night) { s.intensity = 0; continue; }
      const o = cand[p.i], K = kinds[o.kind], hd = o.head, H = Math.max(2, hd.y - o.gy);
      // from the head down onto the road; as bright on the ground under it whatever the pole's height
      s.position.set(hd.x, hd.y - 0.15, hd.z); s.target.position.set(hd.x + o.dx * K.r * 0.15, o.gy, hd.z + o.dz * K.r * 0.15);
      s.color.copy(K.c); s.intensity = opt.light * a.on * p.w * Math.pow(H / 7.5, 1.6) * (K.extra ? 0.6 : 1);
      s.distance = K.r * 2.2; s.angle = Math.min(1.3, Math.atan2(K.r * 1.05, H)); s.penumbra = 0.7; s.decay = 1.6;
      if (o.pi >= 0) { const g = (K.extra ? 0.75 : 1) * (1 - opt.comp * p.w); pools.instanceColor.setXYZ(o.pi, K.c.r * g, K.c.g * g, K.c.b * g); lit.push(o); }
      stats.lit.push({ kind: o.kind, d: +p.d.toFixed(1), w: +p.w.toFixed(2) });
    }
    if (dirty || lit.length) pools.instanceColor.needsUpdate = true;
  }
  /** Drops every lamp drawn (a jump across the country); the next update fills them again. */
  function clear() { seen.x = NaN; for (const o of pending) o.queued = false; pending.length = 0; for (const k in poleMeshes) poleMeshes[k].count = 0; if (lens) lens.count = 0; if (pools) pools.count = 0; if (glow) glow.geometry.setDrawRange(0, 0); lit = []; }

  const api = { lampOn, pickNearest, headOf, poolOf, planeOf, EXTRA_KINDS, init, setLights, setExtra, update, clear, stats, get lights() { return lights; }, get spots() { return spots; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Lamps = api;
})();
