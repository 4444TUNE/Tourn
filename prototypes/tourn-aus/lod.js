// PROTOTYPE - NOT FOR PRODUCTION
// lod.js: cheaper stand-ins for the bush's plant models, so the country can stay full of trees without drawing
// thousands of 3,000-triangle models. Each plant gets three versions:
//   near: the ForgeGUI model itself (close by, and the only one that casts shadows),
//   mid:  the same model simplified by vertex clustering to a fraction of its triangles (the middle distance),
//   far:  a cut-out picture of the plant on two crossed cards, front and side, 8 triangles (out to the horizon).
// Part 1 (cluster, decimate, thin, crossCards, arraysOf) is pure: plain arrays in and out, no THREE, so Node tests it. Part 2
// (make) bakes the far card's picture with the game's renderer, so it runs in the browser only.
// Loads in the browser as window.Lod and in Node as module.exports.
(function () {
  'use strict';

  // ---- Part 1: pure geometry ------------------------------------------------------------------------------------
  /**
   * Simplifies a mesh by vertex clustering: the model's box is cut into cells (cells along its longest side, and at
   * least 3 along every axis), every
   * vertex in a cell (and in the same patch of the texture, uvCells x uvCells over [0, 1]) becomes one vertex at
   * their average, and triangles that collapse or repeat are dropped. Keeping texture patches apart stops one
   * colour bleeding across a seam of the texture atlas. (Patches coarser than 1/8, or keeping a leaf's two sides
   * apart by the way they face, were tried: coarse patches smear the atlas into chrome-like blotches, and facings
   * keep too many triangles.)
   * pos, nor: flat [x, y, z, ...]; uv: flat [u, v, ...] or null; idx: triangle indices or null (unindexed).
   * Returns { pos, nor, uv (Float32Array or null), idx (Uint32Array), tris, verts }.
   */
  function cluster(pos, nor, uv, idx, cells, uvCells = 8) {
    const nv = pos.length / 3;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < nv; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z; if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z;
    }
    // cells of one size, except that every axis gets at least 3 across: a thin trunk keeps its girth while its height
    // is simplified, instead of the whole trunk falling into one column of cells
    const cs = Math.max(x1 - x0, y1 - y0, z1 - z0, 1e-6) / Math.max(1, cells);
    const ca = [x1 - x0, y1 - y0, z1 - z0].map(e => Math.max(1e-6, Math.min(cs, e / 3)));
    const cm = [x1 - x0, y1 - y0, z1 - z0].map((e, k) => Math.max(0, Math.ceil(e / ca[k]) - 1));
    const ids = new Map(), cid = new Int32Array(nv), acc = [];
    for (let i = 0; i < nv; i++) {
      // the far faces of the box belong to the last cell, not a layer of their own
      const ix = Math.min(cm[0], Math.floor((pos[i * 3] - x0) / ca[0])), iy = Math.min(cm[1], Math.floor((pos[i * 3 + 1] - y0) / ca[1])), iz = Math.min(cm[2], Math.floor((pos[i * 3 + 2] - z0) / ca[2]));
      const iu = uv ? Math.floor(uv[i * 2] * uvCells) + 32 : 0, iw = uv ? Math.floor(uv[i * 2 + 1] * uvCells) + 32 : 0;
      const key = (((ix * 1031 + iy) * 1031 + iz) * 131 + iu) * 131 + iw;
      let c = ids.get(key);
      if (c === undefined) { c = ids.size; ids.set(key, c); acc.push([0, 0, 0, 0, 0, 0, 0, 0, 0, Infinity, iy]); }
      cid[i] = c;
      const a = acc[c]; if (pos[i * 3 + 1] < a[9]) a[9] = pos[i * 3 + 1];
      a[0] += pos[i * 3]; a[1] += pos[i * 3 + 1]; a[2] += pos[i * 3 + 2];
      if (nor) { a[3] += nor[i * 3]; a[4] += nor[i * 3 + 1]; a[5] += nor[i * 3 + 2]; }
      if (uv) { a[6] += uv[i * 2]; a[7] += uv[i * 2 + 1]; }
      a[8]++;
    }
    const n = acc.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = uv ? new Float32Array(n * 2) : null;
    for (let c = 0; c < n; c++) {
      const a = acc[c], k = a[8];
      // the bottom layer keeps its lowest point: averaged, a trunk's foot would lift off the ground and the tree float
      P[c * 3] = a[0] / k; P[c * 3 + 1] = a[10] === 0 ? a[9] : a[1] / k; P[c * 3 + 2] = a[2] / k;
      const l = Math.hypot(a[3], a[4], a[5]) || 1; N[c * 3] = nor ? a[3] / l : 0; N[c * 3 + 1] = nor ? a[4] / l : 1; N[c * 3 + 2] = nor ? a[5] / l : 0;
      if (U) { U[c * 2] = a[6] / k; U[c * 2 + 1] = a[7] / k; }
    }
    const nt = idx ? idx.length / 3 : nv / 3, out = [], seen = new Set();
    for (let t = 0; t < nt; t++) {
      const a = cid[idx ? idx[t * 3] : t * 3], b = cid[idx ? idx[t * 3 + 1] : t * 3 + 1], c = cid[idx ? idx[t * 3 + 2] : t * 3 + 2];
      if (a === b || b === c || a === c) continue;
      // the same three corners twice (either winding) would flicker against itself
      const lo = Math.min(a, b, c), hi = Math.max(a, b, c), md = a + b + c - lo - hi, key = (lo * n + md) * n + hi;
      if (seen.has(key)) continue;
      seen.add(key); out.push(a, b, c);
    }
    return { pos: P, nor: N, uv: U, idx: Uint32Array.from(out), tris: out.length / 3, verts: n };
  }

  /** The finest clustering with at most target triangles (cells searched from 2 to 96; if even 2 cells keep more,
   *  that coarsest one). Same arguments as cluster. */
  function decimate(pos, nor, uv, idx, target, uvCells = 8) {
    let lo = 2, hi = 96, best = cluster(pos, nor, uv, idx, lo, uvCells);
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, r = cluster(pos, nor, uv, idx, mid, uvCells);
      if (r.tris <= target) { best = r; lo = mid + 1; } else hi = mid - 1;
    }
    return best;
  }

  /**
   * Simplifies a plant the way foliage is best simplified: by having fewer, bigger leaves. The mesh is split into its
   * loose parts (welded where corners meet). Parts with at least bigShare of the triangles (the trunk and its
   * branches), or spread across more than wideShare of the plant's footprint (the mound a clump sits on), are
   * clustered (decimate) to structShare of the budget. Of the rest (leaves, sprigs, blades), an even
   * spread is kept to fill the budget, and each kept one grows about its centre so the leaves left cover what all of
   * them did: by 1 / sqrt(share) in every direction, or for a tall part (a blade as tall as a fair part of the plant)
   * by 1 / share across its own length only (base to tip), so a clump keeps its height and its spread. Growth is
   * capped at maxGrow.
   * Same arrays as cluster; opt: { bigShare 0.08, structShare 0.4, tallShare 0.3, wideShare 0.6, maxGrow 2.6, uvCells 8 }.
   * Returns { pos, nor, uv, idx, tris, verts, parts, kept, grow }.
   */
  function thin(pos, nor, uv, idx, target, opt = {}) {
    const bigShare = opt.bigShare || 0.08, structShare = opt.structShare || 0.4, tallShare = opt.tallShare || 0.3, maxGrow = opt.maxGrow || 2.6, wideShare = opt.wideShare || 0.6;
    const nv = pos.length / 3, I = idx || Uint32Array.from({ length: nv }, (_, i) => i), nt = I.length / 3;
    // loose parts: corners at the same place count as joined (a leaf split along a seam of its texture is one leaf)
    const rep = new Int32Array(nv), at = new Map();
    for (let i = 0; i < nv; i++) { const k = pos[i * 3] + ',' + pos[i * 3 + 1] + ',' + pos[i * 3 + 2]; let r = at.get(k); if (r === undefined) { r = i; at.set(k, i); } rep[i] = r; }
    const par = new Int32Array(nv); for (let i = 0; i < nv; i++) par[i] = i;
    const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const join = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
    for (let t = 0; t < nt; t++) { join(rep[I[t * 3]], rep[I[t * 3 + 1]]); join(rep[I[t * 3 + 1]], rep[I[t * 3 + 2]]); }
    let ymin = Infinity, ymax = -Infinity;
    for (let i = 0; i < nv; i++) { const y = pos[i * 3 + 1]; if (y < ymin) ymin = y; if (y > ymax) ymax = y; }
    const H = Math.max(ymax - ymin, 1e-6), partOf = new Map(), parts = [];
    for (let t = 0; t < nt; t++) {   // in the order of each part's first triangle: the same every time
      const r = find(rep[I[t * 3]]); let p = partOf.get(r);
      if (p === undefined) { p = parts.length; partOf.set(r, p); parts.push({ tris: [], c: [0, 0, 0], n: 0, y0: Infinity, y1: -Infinity }); }
      const P = parts[p]; P.tris.push(t);
      for (let k = 0; k < 3; k++) { const v = I[t * 3 + k], y = pos[v * 3 + 1]; P.c[0] += pos[v * 3]; P.c[1] += y; P.c[2] += pos[v * 3 + 2]; P.n++; if (y < P.y0) P.y0 = y; if (y > P.y1) P.y1 = y; }
    }
    // structure: parts with many triangles (the trunk) and parts spread across most of the plant's footprint (the
    // mound a clump of spinifex sits on), which must not grow like a leaf
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < nv; i++) { const x = pos[i * 3], z = pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const span = Math.hypot(x1 - x0, z1 - z0) || 1e-6;
    for (const P of parts) { let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const t of P.tris) for (let k = 0; k < 3; k++) { const v = I[t * 3 + k], x = pos[v * 3], z = pos[v * 3 + 2]; if (x < a0) a0 = x; if (x > a1) a1 = x; if (z < b0) b0 = z; if (z > b1) b1 = z; }
      P.wide = Math.hypot(a1 - a0, b1 - b0) > wideShare * span; }
    const big = Math.max(8, bigShare * nt), isStruct = (P) => P.tris.length >= big || P.wide;
    const struct = parts.filter(isStruct), loose = parts.filter(P => !isStruct(P));
    const out = { pos: [], nor: [], uv: [], idx: [] };
    const sub = (list) => {   // the triangles of some parts as their own indexed mesh
      const map = new Map(), sp = [], sn = [], su = [], si = [];
      for (const P of list) for (const t of P.tris) for (let k = 0; k < 3; k++) {
        const v = I[t * 3 + k]; let m = map.get(v);
        if (m === undefined) { m = sp.length / 3; map.set(v, m); sp.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); if (nor) sn.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); if (uv) su.push(uv[v * 2], uv[v * 2 + 1]); }
        si.push(m);
      }
      return { pos: Float32Array.from(sp), nor: nor ? Float32Array.from(sn) : null, uv: uv ? Float32Array.from(su) : null, idx: Uint32Array.from(si) };
    };
    const append = (m, tris) => {
      const base = out.pos.length / 3;
      for (let i = 0; i < m.pos.length; i++) out.pos.push(m.pos[i]);
      for (let i = 0; i < m.pos.length; i++) out.nor.push(m.nor ? m.nor[i] : (i % 3 === 1 ? 1 : 0));
      if (uv) for (let i = 0; i < m.uv.length; i++) out.uv.push(m.uv[i]);
      for (let i = 0; i < tris * 3; i++) out.idx.push(base + m.idx[i]);
    };
    // the trunk and branches: clustered to their share
    const structTris = struct.reduce((n, P) => n + P.tris.length, 0), looseTris = nt - structTris;
    if (structTris) {
      const m = sub(struct), want = looseTris ? Math.round(target * structShare) : target;
      const r = structTris <= want ? Object.assign(m, { tris: structTris }) : decimate(m.pos, m.nor, m.uv, m.idx, want, opt.uvCells || 8);
      append(r, r.tris);
    }
    // the leaves: a fair draw of them (by a hash of each one's number: a model's own order of leaves can follow a
    // pattern, as a golden-angle spiral does, and a pattern-based pick would take them all from one side) up to the
    // budget left, each grown to cover for the rest
    const mix = (j) => { let h = Math.imul(j ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
    const budget = Math.max(0, target - out.idx.length / 3), order = loose.map((P, j) => [mix(j + 1), P]).sort((a, b) => a[0] - b[0]);
    const kept = []; let used = 0;
    for (const [, P] of order) if (used + P.tris.length <= budget) { kept.push(P); used += P.tris.length; }
    const share = looseTris ? Math.max(used / looseTris, 1e-6) : 1;
    const growAll = Math.min(maxGrow, 1 / Math.sqrt(share)), growAcross = Math.min(maxGrow, 1 / share);
    for (const P of kept) {
      const m = sub([P]), cx = P.c[0] / P.n, cy = P.c[1] / P.n, cz = P.c[2] / P.n, tall = P.y1 - P.y0 > tallShare * H;
      if (!tall) {   // a leaf: grown about its centre
        for (let i = 0; i < m.pos.length; i += 3) { m.pos[i] = cx + (m.pos[i] - cx) * growAll; m.pos[i + 1] = cy + (m.pos[i + 1] - cy) * growAll; m.pos[i + 2] = cz + (m.pos[i + 2] - cz) * growAll; }
      } else {       // a blade: widened across its own length (base to tip) only, so it neither grows taller nor leans out further
        const lo = P.y0 + 0.2 * (P.y1 - P.y0), hi = P.y1 - 0.2 * (P.y1 - P.y0), b = [0, 0, 0, 0], t = [0, 0, 0, 0];
        for (let i = 0; i < m.pos.length; i += 3) { const y = m.pos[i + 1], q = y <= lo ? b : y >= hi ? t : null; if (q) { q[0] += m.pos[i]; q[1] += y; q[2] += m.pos[i + 2]; q[3]++; } }
        let ax = t[0] / t[3] - b[0] / b[3], ay = t[1] / t[3] - b[1] / b[3], az = t[2] / t[3] - b[2] / b[3]; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
        for (let i = 0; i < m.pos.length; i += 3) {
          const dx = m.pos[i] - cx, dy = m.pos[i + 1] - cy, dz = m.pos[i + 2] - cz, along = dx * ax + dy * ay + dz * az;
          m.pos[i] = cx + along * ax + (dx - along * ax) * growAcross; m.pos[i + 1] = cy + along * ay + (dy - along * ay) * growAcross; m.pos[i + 2] = cz + along * az + (dz - along * az) * growAcross;
        }
      }
      append(m, P.tris.length);
    }
    return { pos: Float32Array.from(out.pos), nor: Float32Array.from(out.nor), uv: uv ? Float32Array.from(out.uv) : null, idx: Uint32Array.from(out.idx),
      tris: out.idx.length / 3, verts: out.pos.length / 3, parts: parts.length, kept: kept.length, grow: +growAll.toFixed(2) };
  }

  /**
   * Two crossed cards for a plant w wide (x), d deep (z) and h tall, base at y = 0: the front card in the x-y plane
   * shows the left half of the picture (u 0 to 0.5), the side card in the z-y plane the right half. Each card is
   * two-faced (a back face of its own), 8 triangles in all. Each face's normal is straight out of its own side: the
   * normal map baked with the picture (make) turns that into the model's own leaves' normals, so a card lights as
   * the plant it pictures would under any sun.
   */
  function crossCards(w, d, h) {
    const pos = [], nor = [], uv = [], idx = [];
    const card = (axis, half, u0) => {
      for (const back of [false, true]) {
        const v = pos.length / 3, out = back ? -1 : 1;   // the side this face looks out of: +z (or +x) for the front
        for (const [s, y] of [[-1, 0], [1, 0], [1, h], [-1, h]]) {
          const along = s * half;
          pos.push(axis === 'x' ? along : 0, y, axis === 'x' ? 0 : along);
          nor.push(axis === 'x' ? 0 : out, 0, axis === 'x' ? out : 0);
          // the side picture is taken from +x, where +z is on the camera's left: its u runs the other way
          uv.push(u0 + (axis === 'x' ? s + 1 : 1 - s) / 2 * 0.5, y / h);
        }
        // the front faces +z (or +x), the back the other way
        const ccw = axis === 'x' ? !back : back;
        if (ccw) idx.push(v, v + 1, v + 2, v, v + 2, v + 3); else idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
      }
    };
    card('x', w / 2, 0); card('z', d / 2, 0.5);
    return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), idx: Uint32Array.from(idx), tris: idx.length / 3 };
  }

  /**
   * A geometry's vertices as plain packed arrays: { pos, nor, uv, idx } (nor, uv, idx null when it has none).
   * Reads through each attribute's getX/getY/getZ, because a glTF model's attributes can be interleaved (several
   * attributes sharing one array with a stride) or normalised integers, where the raw array is not the values.
   */
  function arraysOf(geo) {
    const at = geo.attributes, pack = (a, n) => {
      if (!a) return null;
      const c = a.count, o = new Float32Array(c * n);
      for (let i = 0; i < c; i++) { o[i * n] = a.getX(i); o[i * n + 1] = a.getY(i); if (n > 2) o[i * n + 2] = a.getZ(i); }
      return o;
    };
    return { pos: pack(at.position, 3), nor: pack(at.normal, 3), uv: pack(at.uv, 2), idx: geo.index ? geo.index.array : null };
  }

  // ---- Part 2: the browser's versions (THREE and the renderer) -------------------------------------------------
  /**
   * The mid and far versions of a plant model (mid: thinned, see thin). geo: its BufferGeometry (base at y = 0, centred on x and z, metres);
   * mat: its material; opt: { midFrac (share of triangles the mid version keeps), size (the picture's pixels a
   * card), shade (the cards' brightness, 0 to 1), midShade (the simplified model's), alphaTest }. Returns
   * { mid: { geo, mat }, far: { geo, mat }, tris: { near, mid, far }, size: { w, d, h } } or null without WebGL.
   */
  function make(THREE, renderer, geo, mat, opt = {}) {
    if (!THREE || !renderer || !geo || !geo.attributes.position) return null;
    const { pos: P, nor: Nn, uv: Uu, idx: I } = arraysOf(geo);
    const near = (I ? I.length : P.length / 3) / 3;
    // mid: simplified, with the model's own texture; a shade darker, as the simplified leaves catch more light
    const r = thin(P, Nn, Uu, I, Math.max(24, Math.round(near * (opt.midFrac || 0.18))));
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(r.pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(r.nor, 3));
    if (r.uv) mg.setAttribute('uv', new THREE.BufferAttribute(r.uv, 2));
    mg.setIndex(new THREE.BufferAttribute(r.idx, 1)); mg.computeBoundingSphere();
    // far: pictures of the model from the front and from the side on crossed cards: its own colours, unlit, and its
    // normals as the camera saw them (view space is the card's own frame: right, up, out), as the card's normal map
    geo.computeBoundingBox();
    const bb = geo.boundingBox, w = Math.max(bb.max.x - bb.min.x, 0.05), d = Math.max(bb.max.z - bb.min.z, 0.05), h = Math.max(bb.max.y, 0.05);
    const S = opt.size || 256, rtOpt = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter };
    const rt = new THREE.WebGLRenderTarget(S * 2, S, rtOpt), rtN = new THREE.WebGLRenderTarget(S * 2, S, rtOpt);
    const flat = new THREE.MeshBasicMaterial({ map: mat.map || null, color: mat.color ? mat.color.clone() : 0xffffff, side: THREE.DoubleSide, vertexColors: !!geo.attributes.color, alphaTest: mat.alphaTest || 0 });
    const sc = new THREE.Scene(), mesh = new THREE.Mesh(geo, flat); sc.add(mesh);
    const prevRT = renderer.getRenderTarget(), prevCol = new THREE.Color(), prevAlpha = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
    renderer.getClearColor(prevCol);
    renderer.autoClear = false;
    const normals = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });   // a back face turned to the camera shows its normal turned too
    // The background is laid by a full-picture quad drawn without blending, so it holds exactly the colour and alpha
    // given: three.js premultiplies a clear colour by its alpha, so clearing with alpha 0 leaves black, and black
    // bleeds into the plant's edges as the picture is filtered down with distance (dark rims; in the normal map, black
    // is a normal pointing away from the light, and the far cards went dark).
    const fillMat = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Vector4() } }, depthTest: false, depthWrite: false,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform vec4 c; void main() { gl_FragColor = c; }' });
    const fillScene = new THREE.Scene(), fill = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fillMat); fill.frustumCulled = false; fillScene.add(fill);
    const bake = (target, over, bg) => {
      target.scissorTest = true; sc.overrideMaterial = over; fillMat.uniforms.c.value.set(bg[0], bg[1], bg[2], bg[3]);
      for (const [side, x0] of [['front', 0], ['side', S]]) {
        const half = side === 'front' ? w / 2 : d / 2;
        const cam = new THREE.OrthographicCamera(-half, half, h, 0, -100, 100);
        if (side === 'front') cam.position.set(0, 0, 50); else cam.position.set(50, 0, 0);
        cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
        target.viewport.set(x0, 0, S, S); target.scissor.set(x0, 0, S, S);
        renderer.setRenderTarget(target); renderer.clear(true, true, false); renderer.render(fillScene, cam); renderer.render(sc, cam);
      }
    };
    // colours: once on an empty background to find the plant's mean colour, then again with that colour behind it
    // (alpha 0), so filtered edges fade into leaf colour; normals: behind them a flat normal, straight out of the card
    bake(rt, null, [0, 0, 0, 0]);
    const px = new Uint8Array(S * 2 * S * 4), mean = [0, 0, 0]; let n = 0;
    renderer.readRenderTargetPixels(rt, 0, 0, S * 2, S, px);
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { mean[0] += px[i]; mean[1] += px[i + 1]; mean[2] += px[i + 2]; n++; }
    const edge = n ? mean.map(v => v / n / 255) : [0.24, 0.27, 0.19];
    bake(rt, null, [edge[0], edge[1], edge[2], 0]);
    bake(rtN, normals, [0.5, 0.5, 1, 1]);
    renderer.setRenderTarget(prevRT); renderer.setClearColor(prevCol, prevAlpha); renderer.autoClear = prevAuto;
    sc.overrideMaterial = null; flat.dispose(); normals.dispose(); fillMat.dispose(); fill.geometry.dispose(); sc.remove(mesh);
    const c = crossCards(w, d, h), fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); fg.setAttribute('normal', new THREE.BufferAttribute(c.nor, 3));
    fg.setAttribute('uv', new THREE.BufferAttribute(c.uv, 2)); fg.setIndex(new THREE.BufferAttribute(c.idx, 1)); fg.computeBoundingSphere();
    // shade: a trim on the cards' brightness (they miss the shadows the model's leaves cast on each other)
    const fm = new THREE.MeshStandardMaterial({ map: rt.texture, normalMap: rtN.texture, alphaTest: opt.alphaTest || 0.42, roughness: 1, metalness: 0, color: new THREE.Color(opt.shade || 1, opt.shade || 1, opt.shade || 1) });
    fm.userData.rt = rt; fm.userData.rtN = rtN;
    const mm = mat.clone(); if (mm.color) mm.color.multiplyScalar(opt.midShade || 1);
    return { mid: { geo: mg, mat: mm }, far: { geo: fg, mat: fm }, tris: { near: Math.round(near), mid: r.tris, far: c.tris }, size: { w, d, h }, thin: { parts: r.parts, kept: r.kept, grow: r.grow } };
  }

  const api = { cluster, decimate, thin, crossCards, arraysOf, make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Lod = api;
})();
