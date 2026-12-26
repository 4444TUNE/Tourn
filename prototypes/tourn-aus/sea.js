// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-26
//
// sea.js: the ocean. One table of waves drives both what you see and what a boat feels:
//   - the waves: swell plus wind waves (sums of sines in deep water), sized by the wind, fading out in the shallows
//   - the seabed offshore: reef patches, drop-offs and holes on top of the coast's own slope, and where fish school
//   - the water's surface: a disc of water round the camera, finest near you, displaced by the same waves, coloured by
//     the depth under it (clear over the sand, turquoise, then deep blue), with reef showing through, surf and whitecaps
// The first two are pure (Node tests them); create() needs THREE. Every size here is simulated, not a sea forecast.
// Loads in the browser as window.Sea and in Node as module.exports.
(function () {
  'use strict';
  const TAU = Math.PI * 2, G = 9.81;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- Waves ----------------------------------------------------------------------------------------
  // len: crest to crest (m); ang: the way it runs, radians from east toward south; share: of its group's energy.
  const WAVES = [
    { len: 64, ang: 0.12, share: 0.6, swell: true }, { len: 41, ang: -0.32, share: 0.4, swell: true },
    { len: 23, ang: 0.45, share: 0.42 }, { len: 14.5, ang: -0.62, share: 0.28 }, { len: 9.2, ang: 0.95, share: 0.19 }, { len: 6.1, ang: -0.15, share: 0.11 },
  ].map(w => { const k = TAU / w.len; return Object.assign(w, { k, kx: k * Math.cos(w.ang), kz: k * Math.sin(w.ang), om: Math.sqrt(G * k) }); });
  const N = WAVES.length, amp = new Float64Array(N);
  const cfg = { swell: 0.34, windK: 0.0055, max: 1.9 };   // significant heights in metres: the swell always there, the wind's per (m/s) squared, the most
  let hs = 0, windNow = 0;
  /** Sizes the waves for a wind (m/s). Call it every step: the wind drifts slowly, so the sea builds and settles smoothly. */
  function setWind(u) {
    windNow = u; const a = cfg.swell * (1 + 0.05 * u), b = Math.min(cfg.max, cfg.windK * u * u);
    WAVES.forEach((w, i) => { amp[i] = Math.sqrt(2 * w.share) * (w.swell ? a : b) / 4; });   // four standard deviations make the significant height
    hs = Math.hypot(a, b);
  }
  /** What is left of the waves over a depth of water (m): nothing at the edge, all of them past about 4 m. */
  const shoal = d => smooth(0.05, 4, d);
  /**
   * The water's surface at a world point: fills out { h (m above the still level), sx, sz (slopes), v (m/s upward) } and
   * returns it. depth: still water there (m); leave it out for deep water.
   */
  function at(x, z, t, depth, out = {}) {
    const s = depth === undefined ? 1 : shoal(depth); let h = 0, sx = 0, sz = 0, v = 0;
    if (s > 0) for (let i = 0; i < N; i++) {
      const w = WAVES[i], p = w.kx * x + w.kz * z - w.om * t, S = Math.sin(p), c = Math.cos(p) * amp[i];
      h += amp[i] * S; sx += w.kx * c; sz += w.kz * c; v -= w.om * c;
    }
    out.h = h * s; out.sx = sx * s; out.sz = sz * s; out.v = v * s; return out;
  }
  const _o = {};
  const height = (x, z, t, depth) => at(x, z, t, depth, _o).h;
  /** A word for the sea state, from the significant wave height (m), as a boatie would say it. */
  function describe(h = hs) { return h < 0.45 ? 'calm' : h < 0.75 ? 'slight sea' : h < 1.15 ? 'choppy' : h < 1.7 ? 'rough' : 'very rough'; }

  // ---- The seabed offshore ---------------------------------------------------------------------------
  function hash(i, j) { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function noise(x, z) {   // value noise, -1..1
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
  }
  /** Reef under a point, 0 (sand) to 1 (solid reef). depth: still water (m): reef grows from about 1.5 m down. X, Z: continental metres. */
  function reefAt(X, Z, depth) {
    if (depth < 1.2) return 0;
    const a = noise(X / 210 + 3.1, Z / 260 - 7.7), b = noise(X / 38 - 1.3, Z / 41 + 9.2), c = noise(X / 11 + 4.4, Z / 12 - 2.6);
    return smooth(0.3, 0.52, a * 0.75 + b * 0.4 + c * 0.12) * smooth(1.2, 2.6, depth) * (1 - smooth(34, 55, depth));
  }
  /**
   * The depth of the seabed (m, positive down) given the coast's own depth there: past the shelf it falls away in
   * drop-offs to 18-60 m, and reef stands up off the bottom. shelf: the coast's own depth where the drop-off begins.
   */
  function bedDepth(X, Z, coast, shelf = 7.5) {
    if (coast <= 0) return coast;
    const off = smooth(shelf, shelf + 1.4, coast); let d = coast;
    if (off > 0) d += off * (11 + 15 * (0.5 + 0.5 * noise(X / 2300 + 11, Z / 2600)) + 16 * smooth(0.15, 0.6, noise(X / 5200 - 4, Z / 4700 + 6)) + 3 * noise(X / 340, Z / 310));
    return d - reefAt(X, Z, d) * Math.min(5, d * 0.32) * (0.55 + 0.45 * noise(X / 9, Z / 8));
  }
  /**
   * How many fish are under a point, 0 to 1.5: thick over reef, FADs and wrecks, thin over bare sand, in schools that
   * wander. marks: [{ x, z, r }] things that hold fish. The sounder draws it and the bites follow it.
   */
  function fishAt(X, Z, depth, tHours, marks) {
    if (depth < 1) return 0;
    let k = 0.16 + 0.8 * reefAt(X, Z, depth) + 0.18 * smooth(18, 30, depth);
    const school = noise(X / 46 + tHours * 0.9, Z / 52 - tHours * 0.6);
    k += 0.55 * smooth(0.35, 0.8, school);
    for (const m of marks || []) { const d = Math.hypot(m.x - X, m.z - Z); if (d < m.r * 1.6) k = Math.max(k, 1.25 * (1 - smooth(m.r * 0.5, m.r * 1.6, d))); }
    return Math.min(1.5, k);
  }

  // ---- What you see -----------------------------------------------------------------------------------
  const f3 = n => { const s = n.toFixed(6); return s.includes('.') ? s : s + '.0'; };
  /** The waves as GLSL, written from the same table the boats use. fade: drops the short ones far off, where the disc is too coarse for them. */
  function glsl() {
    let s = 'uniform float uAmp[' + N + '];\nuniform float uPh[' + N + '];\nuniform float uSmall;\n';
    s += 'float shoal(float d) { float t = clamp((d - 0.05) / 3.95, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }\n';
    s += 'vec3 seaWave(vec2 p, float dist) {\n  vec3 o = vec3(0.0); float a, c, f;\n';
    WAVES.forEach((w, i) => {
      s += (i >= 4 ? '  if (uSmall > 0.5) {\n' : '  {\n') + '  f = 1.0 - smoothstep(' + f3(w.len * 2.6) + ', ' + f3(w.len * 5.5) + ', dist); a = ' + f3(w.kx) + ' * p.x + ' + f3(w.kz) + ' * p.y + uPh[' + i + '];\n' +
        '  c = cos(a) * uAmp[' + i + '] * f; o += vec3(' + f3(w.kx) + ' * c, sin(a) * uAmp[' + i + '] * f, ' + f3(w.kz) + ' * c); }\n';
    });
    return s + '  return o;\n}\n';
  }
  /** A disc of rings: closest together at the camera, out to R. */
  function disc(THREE, rings, segs, R) {
    const pos = [0, 0, 0], idx = [], r0 = 0.7, q = Math.pow(R / r0, 1 / (rings - 1));
    for (let i = 0; i < rings; i++) { const r = r0 * Math.pow(q, i); for (let j = 0; j < segs; j++) { const a = (j + (i % 2) * 0.5) / segs * TAU; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let j = 0; j < segs; j++) idx.push(0, 1 + (j + 1) % segs, 1 + j);
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < segs; j++) {
      const a = 1 + i * segs + j, b = 1 + i * segs + (j + 1) % segs, c = a + segs, d = b + segs;
      if (i % 2) idx.push(a, d, c, a, b, d); else idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    return g;
  }
  /** One square of the seabed as a texture: depth (m, land negative) and reef, filled a few rows at a time so it never stalls a frame. */
  function chart(THREE, n, span) {
    const mk = () => { const a = new Uint16Array(n * n * 2), t = new THREE.DataTexture(a, n, n, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return { a, t, x: 1e9, z: 1e9 }; };
    const c = { n, span, cur: mk(), next: mk(), job: null, ready: false };
    /** Moves the chart to follow a point, spending at most ms. probe(x, z) -> [depth, reef]. Returns true when it is up to date. */
    c.step = (x, z, ms, probe) => {
      const far = Math.max(Math.abs(x - c.cur.x), Math.abs(z - c.cur.z)) > span * 0.13;
      if (!c.job && far) { const q = span / n; c.job = { x: Math.round(x / q) * q, z: Math.round(z / q) * q, j: 0 }; }
      const J = c.job; if (!J) return true;
      const t0 = performance.now(), H = THREE.DataUtils.toHalfFloat;
      while (J.j < n) {
        for (let i = 0; i < n; i++) { const v = probe(J.x + ((i + 0.5) / n - 0.5) * span, J.z + ((J.j + 0.5) / n - 0.5) * span), o = (J.j * n + i) * 2; c.next.a[o] = H(v[0]); c.next.a[o + 1] = H(v[1]); }
        J.j++; if (performance.now() - t0 > ms) break;
      }
      if (J.j < n) return false;
      c.next.x = J.x; c.next.z = J.z; c.next.t.needsUpdate = true; const s = c.cur; c.cur = c.next; c.next = s; c.job = null; c.ready = true; return true;
    };
    return c;
  }

  /**
   * The sea itself. opts: { ripple (a tiling normal texture), low (cheap profile), probe(x, z) -> [depth, reef] }.
   * Returns { mesh, uniforms, update, settle }.
   */
  function create(THREE, opts) {
    const low = !!opts.low, near = chart(THREE, low ? 80 : 144, low ? 300 : 420), wide = chart(THREE, low ? 72 : 144, 3000);
    const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
    const U = {
      uAmp: { value: Array.from(amp) }, uPh: { value: new Array(N).fill(0) }, uSmall: { value: low ? 0 : 1 }, uT: { value: 0 }, uWind: { value: 0 }, uRipple: { value: opts.ripple },
      uD0: { value: near.cur.t }, uD1: { value: wide.cur.t }, uC0: { value: new THREE.Vector4(1e9, 1e9, 1 / near.span, 0) }, uC1: { value: new THREE.Vector4(1e9, 1e9, 1 / wide.span, 0) },
      uCam: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector2() }, uDeep: { value: lin(0.03, 0.25, 0.37) }, uMid: { value: lin(0.04, 0.5, 0.58) }, uShal: { value: lin(0.36, 0.86, 0.8) }, uReef: { value: lin(0.13, 0.24, 0.17) },
      uSky: { value: lin(0.72, 0.84, 0.92) }, uNight: { value: new THREE.Vector3() }, uFlat: { value: low ? 1 : 0 }, uMirror: { value: low ? 1 : 0.5 }, uFill: { value: low ? 1 : 0.42 }, uHole: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uHoleD: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
    };
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.07, metalness: 0, transparent: true, envMapIntensity: 1 });
    const HEAD = 'uniform sampler2D uD0; uniform sampler2D uD1; uniform vec4 uC0; uniform vec4 uC1;\n' + glsl() +
      'vec2 seaBed(vec2 p) {\n  vec2 a = (p - uC1.xy) * uC1.z + 0.5; vec2 b = (p - uC0.xy) * uC0.z + 0.5;\n' +
      '  vec2 e = abs(a - 0.5); float ka = uC1.w * (1.0 - smoothstep(0.42, 0.5, max(e.x, e.y))); vec2 v = mix(vec2(22.0, 0.0), texture2D(uD1, clamp(a, 0.0, 1.0)).rg, ka);\n' +
      '  e = abs(b - 0.5); float kb = uC0.w * (1.0 - smoothstep(0.42, 0.5, max(e.x, e.y))); return mix(v, texture2D(uD0, clamp(b, 0.0, 1.0)).rg, kb);\n}\n';
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD + 'uniform vec3 uCam; varying vec3 vSea;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position; vec2 sp = (modelMatrix * vec4(position, 1.0)).xz; float sd = distance(sp, uCam.xz);\n' +
          '  vec3 sw = seaWave(sp, sd) * shoal(seaBed(sp).x); transformed.y += sw.y; vSea = vec3(sp, sw.y);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD +
        'uniform float uT; uniform float uWind; uniform sampler2D uRipple; uniform vec3 uCam; uniform vec2 uOff; uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uShal; uniform vec3 uReef; uniform vec3 uSky; uniform vec3 uNight; uniform float uFlat; uniform float uMirror; uniform float uFill; uniform vec4 uHole[4]; uniform vec4 uHoleD[4];\nvarying vec3 vSea; float seaFoam; vec3 seaN; float seaFres;')
        .replace('#include <color_fragment>', `
          vec2 sp = vSea.xy; float sd = distance(sp, uCam.xz); vec2 rp = sp + uOff;   // rp: world metres modulo 240, which every ripple tile divides, so the pattern stays put when the origin moves
          // no water inside the boats near you
          for (int i = 0; i < 4; i++) { if (uHoleD[i].x <= 0.0) break; vec2 hp = sp - uHole[i].xy; float hu = dot(hp, uHole[i].zw), hv = dot(hp, vec2(uHole[i].w, -uHole[i].z)), nose = clamp((hu + 0.1 * uHoleD[i].x) / max(0.1, uHoleD[i].z + 0.1 * uHoleD[i].x), 0.0, 1.0); if (hu > -uHoleD[i].x && hu < uHoleD[i].z && abs(hv) < uHoleD[i].y * (1.0 - pow(nose, uHoleD[i].w))) discard; }
          vec2 bed = seaBed(sp); float sh0 = shoal(bed.x); vec3 w = seaWave(sp, sd) * sh0; float dep = bed.x + vSea.z;
          vec2 r1 = texture2D(uRipple, rp / 7.5 + vec2(uT * 0.021, uT * 0.013)).xy - 0.5, r2 = texture2D(uRipple, rp.yx / 2.5 - vec2(uT * 0.03, uT * -0.024)).yx - 0.5, r3 = texture2D(uRipple, rp / 48.0 + vec2(uT * 0.004, uT * 0.006)).xy - 0.5, r4 = texture2D(uRipple, rp.yx / 240.0 + vec2(uT * 0.0007, 0.0)).yx - 0.5;
          float calm = 0.35 + 0.65 * smoothstep(0.0, 9.0, uWind), edge = 0.35 + 0.65 * smoothstep(0.0, 1.2, bed.x);
          vec2 rip = (r1 * 0.34 + r2 * 0.22 * (1.0 - smoothstep(20.0, 90.0, sd)) + (r3 * 0.3 + r4 * 0.22) * smoothstep(20.0, 200.0, sd)) * calm * edge;
          seaN = normalize(vec3(-w.x - rip.x, 1.0, -w.z - rip.y));
          vec3 V = normalize(uCam - vec3(sp.x, vSea.z, sp.y));
          { vec3 R = reflect(-V, seaN); if (R.y < 0.06) seaN = normalize(V + normalize(vec3(R.x, 0.06, R.z))); }   // the far side of a wave mirrors the sky, never the dark under it
          seaFres = 0.02 + 0.98 * pow(1.0 - clamp(dot(seaN, V), 0.0, 1.0), 5.0);
          // colour by depth: what the sand gives back through the water, then the water's own blue
          float dd = max(dep, 0.0), kd = 1.0 - exp(-dd * 0.52), kb = 1.0 - exp(-max(dd - 1.6, 0.0) * 0.115);
          vec3 col = mix(mix(uShal, uMid, kd), uDeep, kb);
          float mott = 0.5 + r3.x * 1.6 + r1.y * 0.5; float reef = clamp(bed.y * (0.75 + 0.6 * mott), 0.0, 1.0) * exp(-dd * 0.07);
          col = mix(col, uReef, reef * 0.8);
          col += uShal * 0.10 * clamp(w.y * 1.6, 0.0, 1.0) * (1.0 - kb * 0.6);   // light through the backs of the waves
          float al = clamp(0.10 + 0.9 * (1.0 - exp(-dd * 0.55)), 0.0, 0.985); al = max(al, reef * 0.6 * step(0.8, dd));
          // foam: the lap at the edge, the waves that stand up and break in the shallows, whitecaps when it blows
          float n1 = texture2D(uRipple, rp / 5.0 + vec2(-uT * 0.02, uT * 0.011)).x, n2 = texture2D(uRipple, rp / 1.6).y, lace = smoothstep(0.47, 0.56, n1 * 0.6 + n2 * 0.4);
          float lap = bed.x + 0.10 * sin(uT * 0.75 + r3.x * 9.0 + rp.y * 0.05236) - 0.02; float foam = (1.0 - smoothstep(0.02, 0.11, lap)) * 0.9 + (1.0 - smoothstep(0.08, 0.42, lap)) * lace * 0.8;
          float roll = fract(bed.x * 0.62 + uT * 0.085 + r3.y * 0.9); float brk = smoothstep(0.0, 0.10, roll) * (1.0 - smoothstep(0.10, 0.62, roll)); float band = smoothstep(0.12, 0.35, bed.x) * (1.0 - smoothstep(0.8, 1.9, bed.x));
          foam += brk * band * (0.45 + 0.9 * lace) * (0.8 + 0.4 * smoothstep(3.0, 10.0, uWind));
          float caps = smoothstep(5.5, 13.0, uWind); foam += caps * smoothstep(0.16, 0.42, w.y + r1.x * 0.25 + r3.x * 0.55 * caps) * lace * 0.9 * (1.0 - smoothstep(180.0, 700.0, sd));
          seaFoam = clamp(foam, 0.0, 1.0) * step(-0.25, bed.x);
          col = mix(col, vec3(0.93, 0.96, 0.96), seaFoam); al = mix(al, 0.95, seaFoam);
          col = mix(col, uSky, seaFres * 0.85 * uFlat * (1.0 - seaFoam));   // the cheap profile has no sky to reflect: tint it
          diffuseColor.rgb = col; diffuseColor.a = max(al, seaFres * 0.7) * smoothstep(-0.12, 0.05, dep);`)
        // after dark the water still gives back the night sky: dim blue, brighter toward the horizon and on broken water
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * (0.32 + 0.9 * seaFres + 0.9 * seaFoam) * (0.75 + 0.9 * clamp(seaN.x * 1.5 + seaN.z, -0.4, 0.6));')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + 0.10 * smoothstep(60.0, 900.0, sd), 0.95, seaFoam);')
        // broken water mirrors less of the sky than glass does, and its own colour comes from the sun more than from the sky
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= uMirror * (0.22 + 0.78 * smoothstep(0.03, 0.4, seaFres)) * (1.0 - seaFoam); reflectedLight.indirectDiffuse *= uFill; reflectedLight.directSpecular *= 1.0 - seaFoam;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize((viewMatrix * vec4(seaN, 0.0)).xyz);');
      if (opts.haze) opts.haze(sh);   // on a clear day the sea stays darker than the sky, right out to the horizon
      sh.fragmentShader = sh.fragmentShader.replace('fogColor, fogFactor)', 'fogColor, fogFactor * mix(0.5, 1.0, smoothstep(0.74, 0.95, uHazeCap)))');
    };
    const mesh = new THREE.Mesh(disc(THREE, low ? 58 : 84, low ? 72 : 128, 11000), mat);
    mesh.frustumCulled = false; mesh.renderOrder = 3;
    const place = (c, u, ox, oz) => { u.value.set(c.cur.x - ox, c.cur.z - oz, 1 / c.span, c.ready ? 1 : 0); };
    const api = {
      mesh, uniforms: U, near, wide,
      /** Every frame. cam: the camera (scene metres); ox, oz: the floating origin (world metres); t: seconds; ms: the most to spend reading the seabed. */
      update(cam, ox, oz, t, ms = 1.2) {
        const x = cam.position.x + ox, z = cam.position.z + oz;
        const q = 1.4; mesh.position.set(Math.round(cam.position.x / q) * q, 0, Math.round(cam.position.z / q) * q);
        if (near.step(x, z, ms, opts.probe)) wide.step(x, z, ms, opts.probe);
        U.uD0.value = near.cur.t; U.uD1.value = wide.cur.t; place(near, U.uC0, ox, oz); place(wide, U.uC1, ox, oz);
        for (let i = 0; i < N; i++) { const w = WAVES[i]; U.uAmp.value[i] = amp[i]; U.uPh.value[i] = (w.kx * ox + w.kz * oz - w.om * t) % TAU; }
        const T = 240; U.uOff.value.set(((ox % T) + T) % T, ((oz % T) + T) % T);
        U.uT.value = t % 10000; U.uWind.value = windNow; U.uCam.value.copy(cam.position);
      },
      /** The light the water gives back when there is no sun: k 0 (day) to 1 (a clear night), g 0 to 1 a heavy sky by day. */
      night(k, g = 0) { U.uNight.value.set(0.03 * k + 0.05 * g, 0.05 * k + 0.068 * g, 0.1 * k + 0.078 * g); },
      /** The seabed for 3 km round you: { a: half floats [depth, reef] by rows, x, z (the middle, world metres), n, span }, or null before it is read. */
      get chart() { return wide.ready ? { a: wide.cur.a, x: wide.cur.x, z: wide.cur.z, n: wide.n, span: wide.span } : null; },
      /** Cuts the water out of up to four hulls so it does not show inside them: [{ x, z (scene), yaw, hl (how far aft), hb (half width), hf (how far forward), n (how full the bow is) }], nearest first. */
      holes(list) { for (let i = 0; i < 4; i++) { const q = list[i]; if (q) { U.uHole.value[i].set(q.x, q.z, Math.sin(q.yaw), Math.cos(q.yaw)); U.uHoleD.value[i].set(q.hl, q.hb, q.hf, q.n); } else U.uHoleD.value[i].set(0, 0, 0, 0); } },
      /** Reads the seabed round a point at once (a jump to somewhere new, or a test). */
      settle(x, z) { for (const c of [near, wide]) { c.job = null; c.cur.x = 1e9; while (!c.step(x, z, 1e9, opts.probe)); } },
    };
    return api;
  }

  setWind(3);
  const api = { WAVES, cfg, setWind, at, height, shoal, describe, reefAt, bedDepth, fishAt, noise, glsl, disc, chart, create, get hs() { return hs; }, get wind() { return windNow; }, get amps() { return Array.from(amp); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Sea = api;
})();
