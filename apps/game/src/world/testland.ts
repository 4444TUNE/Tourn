/**
 * Draws the driving test ground from the same numbers the simulation drives on. The land is one dirt sheet with holes
 * where something finer is laid; every other surface lies over the dirt with an eaten edge, the way it would in a paddock.
 */
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { PhysicsMotionType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody';
import { PhysicsShapeMesh } from '@babylonjs/core/Physics/v2/physicsShape';
import type { Scene } from '@babylonjs/core/scene';
import { LAYER } from '../vehicles/play/layers';
import { groundMap, type GroundMap, type Rgb } from './bounce';
import { noise } from './ground';
import { RoadPath } from './roads';
import { Painted, record, surface, tileAt, Unrepeat } from './surface';
import { pool } from './water';
import { inside, type FeatureData, type Rect, type RoadData, type TestGround } from './testground';

type Tint = [r: number, g: number, b: number, a: number];
/** Our picture for each kind of ground the simulation knows. */
const LOOKS: Record<string, string> = { asphalt: 'asphalt', chipseal: 'chip_seal', gravel: 'red_gravel', dirt: 'dirt', sand: 'sand', mud: 'mud', rock: 'rock' };

const steps = (from: number, to: number, size: number) => { const n = Math.max(1, Math.round((to - from) / size)); return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n); };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export class TestLand {
  readonly solid: Mesh[] = [];
  private readonly looks = new Map<string, Promise<{ material: PBRMaterial; tile: [number, number] }>>();
  private layers = 0;

  constructor(private readonly ground: TestGround, private readonly content: string, private readonly scene: Scene) {}

  /** Lay everything. */
  async build(): Promise<void> {
    const d = this.ground.data, [w, h] = d.size, course = d.pads.filter((p) => p.surface === d.base), other = d.pads.filter((p) => p.surface !== d.base);
    const jobs: Promise<unknown>[] = [
      // the paddock: holes where a pad covers it completely, and where the course is laid finer
      this.sheet('paddock', d.base, steps(-w / 2, w / 2, 2), steps(-h / 2, h / 2, 2), (x, z) => this.earth(x, z), true, (x0, z0, x1, z1) =>
        course.some((p) => within([x0, z0, x1, z1], p.rect, 0)) || other.some((p) => within([x0, z0, x1, z1], p.rect, 4))),
      ...course.map((p) => { const own = d.features.filter((f) => f.pad === p.id); return this.sheet(p.id, d.base, steps(p.rect[0], p.rect[2], 1), steps(p.rect[1], p.rect[3], 1), (x, z) => this.earth(x, z), true, (x0, z0, x1, z1) => own.some((f) => within([x0, z0, x1, z1], f.rect, 0))); }),
      ...d.features.map((f) => this.feature(f)),
      ...other.map((p) => this.sheet(p.id, p.surface, steps(p.rect[0], p.rect[2], p.roll ? 1 : 2), steps(p.rect[1], p.rect[3], p.roll ? 1 : 2), (x, z) => this.pad(x, z, p.rect, p.surface), true, undefined, true)),
    ];
    await Promise.all(jobs);
    for (const r of [...d.roads].sort((a, b) => Number(!!a.loop) - Number(!!b.loop))) await this.road(r);
    await this.paint();
  }

  /** What colour the land is everywhere, for the light that comes back up off it. */
  async colours(): Promise<GroundMap> {
    const ids = Object.keys(LOOKS), colour = new Map((await Promise.all(ids.map((id) => record(LOOKS[id]!, this.content)))).map((r, i) => [ids[i]!, r.average])), g = this.ground, base = g.data.base;
    return groundMap(g.data.size, 2, (x, z): Rgb => {
      const id = g.surfaceId(x, z), c = colour.get(id) ?? colour.get(base)!, t = id === base ? this.earth(x, z) : [0.94, 0.94, 0.94]; // the overlays are tinted a shade under their picture too
      return [c[0] * t[0]!, c[1] * t[1]!, c[2] * t[2]!];
    }, (x, z) => g.shape(x, z));
  }

  /** The dirt: broad patches of darker and paler red, and a scuffed look along the tracks. */
  private earth(x: number, z: number): Tint {
    const broad = noise(x / 41, z / 57, 5), patch = noise(x / 8, z / 9, 6), s = 0.76 + 0.24 * broad + 0.12 * patch;
    return [s, s * (0.95 + 0.07 * patch), s * (0.9 + 0.14 * broad), 1];
  }

  private pad(x: number, z: number, r: Rect, id: string): Tint {
    const e = inside(x, z, r), bite = 1.1 * noise(x / 1.7, z / 1.7, 31) + 1.1 * noise(x / 5, z / 5, 32), a = clamp01((e - bite) / 0.9);
    const broad = noise(x / 23, z / 19, 33), s = (id === 'asphalt' ? 0.84 + 0.2 * broad : 0.86 + 0.2 * broad) * (1 - 0.1 * clamp01(1 - e / 6)), dust = id === 'asphalt' ? 0.28 * clamp01(1 - e / 9) : 0;
    return [s * (1 + dust), s * (1 - 0.05 * dust), s * (1 - 0.5 * dust), a];
  }

  private async feature(f: FeatureData): Promise<void> {
    const [w, n, e, s] = f.rect;
    let xs: number[], zs: number[];
    if (f.kind === 'moguls') { xs = steps(w, e, 0.3); zs = steps(n, s, 0.25); }
    else if (f.kind === 'ruts') { xs = steps(w, e, 0.5); zs = steps(n, s, 0.1); }
    else if (f.kind === 'steps') {
      const fine = new Set<number>(steps(w, e, 0.5).map((x) => Math.round(x * 100) / 100));
      f.heights!.forEach((_, i) => { for (let k = -1; k <= 7; k++) fine.add(Math.round((w + 8 + i * 7.5 + k * 0.03) * 100) / 100); });
      xs = [...fine].sort((a, b) => a - b); zs = steps(n, s, 0.4);
    } else { xs = steps(w, e, 0.5); zs = steps(n, s, 0.5); }
    const worn = (x: number, z: number): Tint => { const t = this.earth(x, z), k = 0.92 - (f.kind === 'ruts' ? 0.16 * clamp01(-this.ground.shape(x, z) / 0.2) : 0); return [t[0] * k, t[1] * k, t[2] * k, 1]; };
    await this.sheet(f.id, this.ground.data.base, xs, zs, worn, true);
    if (f.kind === 'ford') await this.sheet(`${f.id}-bed`, 'gravel', xs, zs, (x, z) => { const k = clamp01((-this.ground.shape(x, z) - 0.25) / 0.35), wet = 0.55 + 0.45 * clamp01((this.ground.shape(x, z) + 0.2) / 0.25); return [wet, wet * 0.97, wet * 0.92, k * clamp01(0.4 + noise(x, z, 41))]; }, false, undefined, true);
    if (f.water) pool(f.id, f.rect, this.ground.water((w + e) / 2, (n + s) / 2), (x, z) => this.ground.shape(x, z), this.scene);
    if (f.surface) {
      const [a, b] = f.soft ?? [w, e];
      await this.sheet(`${f.id}-top`, f.surface, xs.filter((x) => x >= a - 2 && x <= b + 2), zs, (x, z) => {
        const edge = Math.min(x - a + (f.soft ? 1.5 : 0), b + (f.soft ? 1.5 : 0) - x, z - n, s - z), k = clamp01((edge - 1.4 * noise(x / 1.3, z / 1.3, 43)) / 0.6), t = 0.86 + 0.24 * noise(x / 7, z / 7, 44);
        return [t, t, t, k];
      }, false, undefined, true);
    }
  }

  /** A grid of points over the land. `over` lies on top of the dirt with a see-through edge. */
  private async sheet(name: string, look: string, xs: number[], zs: number[], tint: (x: number, z: number) => Tint, solid: boolean, hole?: (x0: number, z0: number, x1: number, z1: number) => boolean, over = false): Promise<Mesh> {
    const { material, tile } = await this.look(look, over);
    const g = this.ground, w = xs.length, positions = new Float32Array(w * zs.length * 3), normals = new Float32Array(positions.length), uvs = new Float32Array(w * zs.length * 2), colors = new Float32Array(w * zs.length * 4), indices: number[] = [];
    let i = 0;
    for (const z of zs) for (const x of xs) {
      positions.set([x, g.shape(x, z), z], i * 3); normals.set(slope(g, x, z), i * 3); uvs.set(tileAt(x, z, tile), i * 2); colors.set(tint(x, z), i * 4); i++;
    }
    for (let j = 0; j + 1 < zs.length; j++) for (let k = 0; k + 1 < w; k++) {
      if (hole?.(xs[k]!, zs[j]!, xs[k + 1]!, zs[j + 1]!)) continue;
      const a = j * w + k; indices.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
    return this.mesh(name, positions, normals, uvs, colors, indices, material, solid, over);
  }

  private mesh(name: string, positions: ArrayLike<number>, normals: ArrayLike<number>, uvs: ArrayLike<number>, colors: ArrayLike<number>, indices: number[], material: PBRMaterial, solid: boolean, over: boolean): Mesh {
    const data = new VertexData(), mesh = new Mesh(name, this.scene);
    Object.assign(data, { positions, normals, uvs, colors, indices });
    data.applyToMesh(mesh); mesh.receiveShadows = true; mesh.material = material; mesh.isPickable = false; mesh.freezeWorldMatrix();
    if (over) { mesh.hasVertexAlpha = true; mesh.alphaIndex = ++this.layers; }
    if (solid) { const body = new PhysicsBody(mesh, PhysicsMotionType.STATIC, false, this.scene); body.shape = new PhysicsShapeMesh(mesh, this.scene); body.shape.filterMembershipMask = LAYER.land; this.solid.push(mesh); }
    return mesh;
  }

  /** Each surface once as a base coat and once per kind of overlay, sharing its pictures. */
  private look(id: string, over: boolean, paint = false): Promise<{ material: PBRMaterial; tile: [number, number] }> {
    const key = `${id}${over ? '+' : ''}${paint ? '#' : ''}`;
    let l = this.looks.get(key);
    if (!l) {
      const picture = LOOKS[id]; if (!picture) throw new Error(`There is no picture for the surface "${id}" yet`);
      l = surface(picture, this.content, this.scene).then((q) => {
        q.material.name = key;
        if (paint) new Painted(q.material); else new Unrepeat(q.material, id === 'mud' || id === 'rock' ? 0.45 : 0.6);
        if (over) q.material.zOffset = paint ? -6 : id === 'asphalt' ? -4 : -2;
        return q;
      });
      this.looks.set(key, l);
    }
    return l;
  }

  /** A strip following a road, `offsets` metres to the right of its middle. */
  private async strip(name: string, r: RoadData, path: RoadPath, from: number, to: number, every: number, offsets: number[], tint: (s: number, right: number) => Tint, lift: (right: number) => number, paint: boolean): Promise<Mesh> {
    const { material, tile } = await this.look(r.surface, true, paint), n = Math.max(1, Math.round((to - from) / every)), w = offsets.length;
    const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colors: number[] = [], indices: number[] = [];
    for (let j = 0; j <= n; j++) {
      const s = from + ((to - from) * j) / n, p = path.at(s);
      for (const o of offsets) { const x = p.x - p.tz * o, z = p.z + p.tx * o; positions.push(x, this.ground.shape(x, z) + lift(o), z); normals.push(0, 1, 0); uvs.push(...tileAt(x, z, tile)); colors.push(...tint(s, o)); }
    }
    for (let j = 0; j < n; j++) for (let k = 0; k + 1 < w; k++) { const a = j * w + k; indices.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    return this.mesh(name, positions, normals, uvs, colors, indices, material, false, true);
  }

  private readonly crown = (r: RoadData) => (right: number) => 0.01 + 0.03 * Math.max(0, 1 - (right / (r.width / 2)) ** 2);

  private async road(r: RoadData): Promise<void> {
    const path = new RoadPath(r), half = r.width / 2, lane = half / 2, edge = [0, 0.1, 0.2, 0.32, 0.46, 0.62].map((d) => half - 0.3 + d);
    const offsets = [...edge.map((x) => -x).reverse(), ...[-1, 1].flatMap((side) => [-1.35, -0.75, -0.3, 0, 0.3, 0.75, 1.35].map((o) => side * lane + o)), 0, ...edge].sort((a, b) => a - b);
    await this.strip(r.id, r, path, 0, path.length, 0.7, offsets, (s, o) => {
      const d = Math.abs(o) - (half - 0.3), bite = 0.34 * noise(s / 0.9, o > 0 ? 3 : 9, 51) + 0.22 * noise(s / 6, o > 0 ? 1 : 7, 52);
      const wheel = Math.exp(-(((Math.abs(Math.abs(o) - lane) - 0.75) / 0.3) ** 2)), age = noise(s / 60, 4, 53), dust = clamp01(0.25 + 0.5 * noise(o / 2, s / 15, 54) + clamp01(1 + d / 0.8) * 0.6);
      const t = (0.9 + 0.14 * age) * (1 - 0.17 * wheel);
      return [t * (1 + 0.14 * dust), t * (1 - 0.01 * dust), t * (1 - 0.13 * dust), d > 0.6 ? 0 : clamp01((bite + 0.05 - d) / 0.14)];
    }, this.crown(r), false);
  }

  /** Lines to the Australian standard: 80 mm centre dashes 3 m long with 9 m gaps, double lines through bends, edge lines, give-way bars. */
  private async paint(): Promise<void> {
    const d = this.ground.data, loop = d.roads.find((r) => r.loop), white = (): Tint => [1, 1, 1, 1], jobs: Promise<unknown>[] = [], paths = d.roads.map((r) => new RoadPath(r));
    const away = (p: RoadPath, x: number, z: number) => { const q = p.at(p.nearest(x, z).s); return Math.hypot(x - q.x, z - q.z); };
    const bar = (r: RoadData, path: RoadPath, from: number, to: number, mid: number, wide: number) => jobs.push(this.strip('paint', r, path, from, to, 0.6, [mid - wide / 2, mid + wide / 2], white, (o) => this.crown(r)(o) + 0.002, true));
    for (const path of paths) {
      const r = path.road, margin = loop && r !== loop ? loop.width / 2 + 0.3 : 0, clear = (s: number) => r === loop || Math.abs(s - path.length / 2) > 6;
      const line = r === loop ? 3.5 : 3.3;
      for (let s = margin; s < path.length - margin; s += 12) {
        if (path.solid(s + 0.01)) { bar(r, path, s, s + 12, -0.1, 0.08); bar(r, path, s, s + 12, 0.1, 0.08); }
        else if (clear(s) && clear(s + 3) && s + 3 < path.length - margin) bar(r, path, s, s + 3, 0, 0.08);
      }
      for (let s = margin; s < path.length - margin; s += 12) for (const side of [-line, line]) {
        const p = path.at(s + 6), x = p.x - p.tz * side, z = p.z + p.tx * side;
        const joins = paths.some((q) => q.road !== r && away(q, x, z) < 9);
        if (!joins && s + 12 <= path.length - margin + 0.01) bar(r, path, s, s + 12, side, 0.1);
      }
      if (r === loop) continue;
      // give way where it meets the loop: the lane on the left of someone arriving
      for (const end of [margin, path.length - margin - 0.3]) { const arriving = end > path.length / 2 ? -1 : 1; for (let k = 0; k < 3; k++) bar(r, path, end, end + 0.3, arriving * (0.55 + k * 1.05), 0.6); }
    }
    const pan = d.pads.find((p) => p.id === 'skidpan');
    if (pan) { // a painted circle to hold a slide on
      const c: [number, number] = [(pan.rect[0] + pan.rect[2]) / 2, (pan.rect[1] + pan.rect[3]) / 2], ring: RoadData = { id: 'circle', width: 1, surface: pan.surface, limit: 0, loop: { half: [30, 30], corner: 29.99 } }, path = new RoadPath(ring), at = path.at.bind(path);
      path.at = (s) => { const p = at(s); return { ...p, x: p.x + c[0], z: p.z + c[1] }; };
      jobs.push(this.strip('circle', ring, path, 0, path.length, 0.8, [-0.06, 0.06], white, () => 0.004, true));
    }
    await Promise.all(jobs);
    const all = this.scene.meshes.filter((m): m is Mesh => m instanceof Mesh && m.name === 'paint'), by = new Map<unknown, Mesh[]>();
    for (const m of all) by.set(m.material, [...(by.get(m.material) ?? []), m]);
    for (const list of by.values()) { const layer = Math.max(...list.map((m) => m.alphaIndex)), one = Mesh.MergeMeshes(list, true, true); if (one) { one.name = 'lines'; one.receiveShadows = true; one.isPickable = false; one.hasVertexAlpha = true; one.alphaIndex = layer; one.freezeWorldMatrix(); } }
  }
}

const within = (cell: Rect, r: Rect, by: number) => cell[0] >= r[0] + by - 1e-6 && cell[1] >= r[1] + by - 1e-6 && cell[2] <= r[2] - by + 1e-6 && cell[3] <= r[3] - by + 1e-6;

/** The land's own slope at a point, so sheets of different fineness meet without a seam in the light. */
function slope(g: TestGround, x: number, z: number): [number, number, number] {
  const e = 0.12, nx = (g.shape(x - e, z) - g.shape(x + e, z)) / (2 * e), nz = (g.shape(x, z - e) - g.shape(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
  return [nx / l, 1 / l, nz / l];
}
