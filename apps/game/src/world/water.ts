/** Still water standing in a hollow: clear at its edge, brown where it is deep, and mostly sky when you look along it. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Rect } from './testground';

/** Small ripples, as a normal map that tiles: a dozen waves that each fit the tile a whole number of times. */
function ripples(scene: Scene): RawTexture {
  const n = 256, d = new Uint8Array(n * n * 4), waves = Array.from({ length: 14 }, (_, i) => { const a = i * 2.399, f = 2 + (i * 5) % 11; return { u: Math.round(Math.cos(a) * f), v: Math.round(Math.sin(a) * f), p: i * 1.7, h: 0.5 / (f + 2) }; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let dx = 0, dy = 0; for (const w of waves) { const c = Math.cos(((i * w.u + j * w.v) / n) * Math.PI * 2 + w.p) * w.h; dx += c * w.u; dy += c * w.v; }
    const k = 0.28, l = Math.hypot(dx * k, dy * k, 1), a = (j * n + i) * 4; d[a] = ((-dx * k) / l) * 127 + 128; d[a + 1] = ((-dy * k) / l) * 127 + 128; d[a + 2] = (1 / l) * 127 + 128; d[a + 3] = 255;
  }
  const t = new RawTexture(d, n, n, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.gammaSpace = false; t.anisotropicFilteringLevel = 8; return t;
}

/** Lay water at `level` over a rectangle of land. */
export function pool(name: string, rect: Rect, level: number, land: (x: number, z: number) => number, scene: Scene): Mesh {
  const step = 0.5, xs = Math.round((rect[2] - rect[0]) / step), zs = Math.round((rect[3] - rect[1]) / step), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], ind: number[] = [], w = xs + 1;
  for (let j = 0; j <= zs; j++) for (let i = 0; i <= xs; i++) {
    const x = rect[0] + i * step, z = rect[1] + j * step, deep = level - land(x, z), k = Math.min(1, Math.max(0, deep) / 0.55);
    pos.push(x, level, z); nor.push(0, 1, 0); uv.push(x / 2.6, -z / 2.6); col.push(0.115 - 0.03 * k, 0.062 - 0.018 * k, 0.034 - 0.01 * k, deep <= 0 ? 0 : 0.1 + 0.84 * k ** 0.7);
  }
  for (let j = 0; j < zs; j++) for (let i = 0; i < xs; i++) { const a = j * w + i; if ([a, a + 1, a + w, a + w + 1].every((q) => col[q * 4 + 3] === 0)) continue; ind.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const d = new VertexData(), m = new Mesh(name, scene); Object.assign(d, { positions: pos, normals: nor, uvs: uv, colors: col, indices: ind }); d.applyToMesh(m);
  const p = new PBRMaterial(name, scene), t = ripples(scene); p.metallic = 0; p.roughness = 0.045; p.indexOfRefraction = 1.33; p.bumpTexture = t; t.level = 0.35; p.sideOrientation = Material.CounterClockWiseSideOrientation; p.useRadianceOverAlpha = true; p.useSpecularOverAlpha = true; p.zOffset = -3;
  m.material = p; m.hasVertexAlpha = true; m.alphaIndex = 950; m.isPickable = false; m.receiveShadows = true;
  scene.onBeforeRenderObservable.add(() => { const s = (performance.now() / 1000) % 1000; t.uOffset = s * 0.012; t.vOffset = s * 0.007; });
  return m;
}
