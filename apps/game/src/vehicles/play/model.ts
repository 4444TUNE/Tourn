/**
 * Finished vehicles: the bodies and wheels built in Blender, brought in once each and shown as many times as there are
 * vehicles. The moving parts are bones: axles ride up and down, the steering wheel and needles turn, doors and lids open.
 * The tyres are an asset of their own, sized to whatever is fitted, and so is everything bolted on: a tray, a bar, a rack.
 */
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF/2.0';
import type { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { AssetEntry, Catalogue, Joint } from '../../assets/catalogue';
import { CATALOGUE } from '../catalogue';
import type { GroundLight } from '../../world/bounce';
import type { Point } from '../sim/damage';
import type { Spec } from '../spec';
import type { Fitting } from '../types';
import tune from '../../data/driving.json';
import { Backlit, Hemmed, Indoors, Pane, Repaint, paintjob, paneShare } from './coat';
import { GLOW, LampStrip, worn } from './lens';
import type { Look, Way } from './look';
import { Panels } from './panels';

/** What a person calls each part that opens, to follow "open the". */
const NAMES: Record<string, string> = { door_front_r: "driver's door", door_front_l: "passenger's door", door_rear_r: 'back door', door_rear_l: 'back door', bonnet: 'bonnet', tailgate: 'tailgate', hatch: 'back window', barn_left: 'cargo door', barn_right: 'other cargo door' };
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), RAD = Math.PI / 180;
/** The end of a material's name says what it covers: gibber_wagon_lod0_paint. */
const covers = (m: Mesh) => m.material!.name.split('_').pop()!;

/**
 * Which detail level to draw. It has to be a little past a border before it changes, so it never flickers there.
 * @returns the level, or -1 when it is too far away to draw at all.
 */
export function levelAt(away: number, switches: readonly number[], hide: number, now: number): number {
  const edges = [...switches, hide], slack = (i: number) => edges[i]! * (now >= 0 && now <= i ? 1.06 : 1); // leaving a nearer level takes a bit longer than coming back to it
  for (let i = 0; i < edges.length; i++) if (away < slack(i)) return i;
  return -1;
}

/** Degrees a gauge's needle stands at. */
export const needle = (j: Joint, value: number): number => j.from! + (j.to! - j.from!) * Math.min(1.03, Math.max(0, value / j.top!));

interface Level { meshes: Mesh[]; skeleton: Skeleton }
interface Wheel { entry: AssetEntry; views: Mesh[] }

/** The distance between the middles of a pair of dual tyres, in tyre widths: they must never rub where they bulge. */
const DUAL = 1.2;
/**
 * How far a motorbike's fork and swingarm have moved for its wheels to have come up by these amounts, m. The front wheel slides up the
 * fork, which leans back, so it goes back as it goes up.
 * @param axis the steering axis, pointing up. @param arm from the swingarm's pivot to the back wheel's middle at rest, [up, forward].
 */
export function cycle(axis: Vector3, front: number, arm: readonly [number, number], rear: number): { slide: Vector3; swing: number } {
  const long = Math.hypot(...arm), at = (y: number) => Math.asin(Math.max(-0.95, Math.min(0.95, y / long))); return { slide: axis.scale(front / axis.y), swing: at(arm[0] + rear) - at(arm[0]) };
}
/** One key for a body with its wheels. */
const key = (m: { body: string; wheel: string; rear?: string }) => `${m.body} ${m.wheel} ${m.rear ?? ''}`;

/** One finished body with its wheel, loaded and out of sight. */
class Master {
  readonly paints = new Map<string, PBRMaterial>();
  /** Where each bone sits, and the middle of what hangs on it, in chassis axes. */
  readonly pivot = new Map<string, Vector3>();
  readonly middle = new Map<string, Vector3>();
  readonly ways: Way[];
  /** No lens of its own for the brakes: the tail lamps are the stop lamps too. */
  readonly shared: boolean;

  /** @param wheels the front wheel, and the one behind the front axle if that is different. */
  constructor(readonly entry: AssetEntry, readonly levels: Level[], readonly wheels: readonly Wheel[]) {
    const near = levels[0]!; for (const b of near.skeleton.bones) this.pivot.set(b.name, Matrix.Invert(b.getAbsoluteInverseBindMatrix()).getTranslation());
    for (const l of levels) if (l.skeleton.bones.map((b) => b.name).join() !== near.skeleton.bones.map((b) => b.name).join()) throw new Error(`${entry.id}: its detail levels do not have the same bones.`);
    for (const name of Object.keys(entry.joints ?? {})) if (!this.pivot.has(name)) throw new Error(`${entry.id}: the record says ${name} moves, but there is no bone called that.`);
    this.ways = Object.entries(entry.joints ?? {}).filter(([, j]) => j.open !== undefined).map(([id]) => ({ id, name: NAMES[id] ?? id }));
    for (const [id, at] of middles(near)) this.middle.set(id, at);
    this.shared = !worn('brakeLeft', 1, near.meshes.map((m) => m.getVerticesData(VertexBuffer.UV2Kind)));
  }
}

/** Something that bolts on, loaded and out of sight: its meshes at each level, and whether it has no brake lens of its own. */
interface Extra { entry: AssetEntry; levels: Mesh[][]; shared: boolean }

/** The middle of the box round everything that hangs on each bone. */
function middles(l: Level): Map<string, Vector3> {
  const box = new Map<string, [Vector3, Vector3]>(), names = new Map(l.skeleton.bones.map((b) => [b.getIndex(), b.name]));
  for (const m of l.meshes) {
    const p = m.getVerticesData(VertexBuffer.PositionKind)!, bones = m.getVerticesData(VertexBuffer.MatricesIndicesKind)!, w = m.getVerticesData(VertexBuffer.MatricesWeightsKind)!;
    for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 4; k++) if (w[i * 4 + k]! > 0.9) {
      const name = names.get(bones[i * 4 + k]!)!, v = Vector3.FromArray(p, i * 3), b = box.get(name);
      if (b) { b[0].minimizeInPlace(v); b[1].maximizeInPlace(v); } else box.set(name, [v.clone(), v]);
    }
  }
  return new Map([...box].map(([n, [a, b]]) => [n, a.add(b).scaleInPlace(0.5)]));
}

/** Loads each finished vehicle once and makes as many of them as the world needs. */
export class Models {
  private readonly loads = new Map<string, Promise<void>>();
  private readonly done = new Map<string, Master>();
  private readonly extras = new Map<string, Extra>();

  /** @param light lights them from the ground they stand on, where the map has that. */
  constructor(private readonly scene: Scene, private readonly catalogue: Catalogue, private readonly light: GroundLight | null = null) {}

  /** Whether this vehicle has a finished model at all. */
  has(spec: Spec): boolean { const m = spec.data.model; return !!m && [m.body, m.wheel, m.rear ?? m.wheel].every((id) => this.catalogue.has(id)); }

  /** Whether this vehicle has finished models for a kind of part. */
  shows(vehicle: string, part: string): boolean { const f = CATALOGUE.vehicles[vehicle]?.fit?.[part]; return !!f?.length && f.every((x) => this.catalogue.has(x.asset)); }

  /** What is bolted to it that has a finished model. */
  private bolted(spec: Spec): Fitting[] { return spec.fitted.filter((f) => this.catalogue.has(f.asset)); }

  /** Bring one in, with all that is bolted to it. Asking twice costs nothing. */
  async load(spec: Spec): Promise<void> { await Promise.all([this.bare(spec), ...this.bolted(spec).map((f) => this.extra(f.asset))]); }

  private extra(id: string): Promise<void> {
    let going = this.loads.get(id);
    if (!going) {
      const entry = this.catalogue.get(id);
      going = Promise.all(entry.lods.map((f) => this.meshes(entry, f))).then((all) => {
        const levels = all.map((l) => { l.skeleton?.dispose(); for (const m of l.meshes) { m.skeleton = null; if (covers(m) === 'glass') glaze(m.material as PBRMaterial); } return l.meshes; });
        this.extras.set(id, { entry, levels, shared: !worn('brakeLeft', 1, levels[0]!.map((m) => m.getVerticesData(VertexBuffer.UV2Kind))) });
      });
      this.loads.set(id, going); going.catch(() => this.loads.delete(id));
    }
    return going;
  }

  private bare(spec: Spec): Promise<void> {
    const m = spec.data.model!, id = key(m); let going = this.loads.get(id);
    if (!going) {
      const b = this.catalogue.get(m.body), wheels = [m.wheel, ...(m.rear ? [m.rear] : [])].map(async (w): Promise<Wheel> => { const entry = this.catalogue.get(w); return { entry, views: await Promise.all(entry.lods.map((f) => this.wheel(entry, f))) }; });
      going = Promise.all([Promise.all(b.lods.map((f) => this.body(b, f))), Promise.all(wheels)]).then(([levels, ws]) => { this.done.set(id, new Master(b, levels, ws)); });
      this.loads.set(id, going); going.catch(() => this.loads.delete(id));
    }
    return going;
  }

  /** One of them, ready to drive, or null while it is still loading. */
  make(spec: Spec): Look | null {
    const m = spec.data.model, master = m && this.done.get(key(m)), on = this.bolted(spec).map(({ asset, at, turn }) => ({ ...this.extras.get(asset)!, at, turn }));
    return master && on.every((x) => x.levels) ? finished(spec, master, on, this.scene, this.light) : null;
  }

  private async meshes(entry: AssetEntry, file: string): Promise<{ meshes: Mesh[]; skeleton: Skeleton | undefined }> {
    const box = await LoadAssetContainerAsync(this.catalogue.url(entry, file), this.scene), meshes = box.meshes.filter((m): m is Mesh => m.getTotalVertices() > 0), skeleton = box.skeletons[0];
    box.addAllToScene(); if (skeleton) for (const b of skeleton.bones) b.linkTransformNode(null);
    for (const m of meshes) { m.setParent(null); m.position.setAll(0); m.rotationQuaternion = null; m.rotation.setAll(0); m.isVisible = false; m.isPickable = false; m.receiveShadows = true; for (const t of m.material?.getActiveTextures() ?? []) if (t instanceof Texture) t.anisotropicFilteringLevel = 8; this.light?.on(m.material); }
    for (const n of [...box.transformNodes, ...box.meshes]) if (!meshes.includes(n as Mesh)) n.dispose(true);
    return { meshes, skeleton };
  }

  private async body(entry: AssetEntry, file: string): Promise<Level> {
    const { meshes, skeleton } = await this.meshes(entry, file); if (!skeleton) throw new Error(`${file} has no bones.`);
    for (const m of meshes) { if (covers(m) === 'glass') glaze(m.material as PBRMaterial); if (covers(m) === 'under') new Indoors(m.material!, tune.bay); if (covers(m) === 'paint' || covers(m) === 'trim') new Hemmed(m.material!, covers(m) === 'paint'); }
    return { meshes, skeleton };
  }

  private async wheel(entry: AssetEntry, file: string): Promise<Mesh> {
    const { meshes } = await this.meshes(entry, file); if (meshes.length !== 1) throw new Error(`${file} should hold one mesh and holds ${meshes.length}.`); return meshes[0]!;
  }
}

/**
 * A window reflects off both its faces, and the model of it is one sheet with a single face. This is the refractive index
 * a single face needs to reflect as much as the whole pane does, looked at squarely.
 * @param index the glass's own refractive index.
 * @param through the share of the light that one crossing of the pane lets by, which dims what comes back off the far face.
 */
export function paneIndex(index: number, through: number): number {
  const r = Math.sqrt(paneShare(1, index, through)); return (1 + r) / (1 - r);
}

/** Window glass: you see through it and see the sky in it, off both its faces. Its own colour is nearly black, because all that sunlight can light up on clean glass is a little dust. */
export function glaze(m: PBRMaterial): void { m.indexOfRefraction = paneIndex(tune.glass.index, tune.glass.through); m.albedoColor = m.albedoColor.scale(tune.glass.dust); m.useRadianceOverAlpha = false; m.useSpecularOverAlpha = false; m.separateCullingPass = false; new Pane(m, tune.glass); }

/** The same surface again, for one vehicle to change without the others. Pictures are shared. */
export function again(m: PBRMaterial, name: string, scene: Scene): PBRMaterial {
  const c = new PBRMaterial(name, scene);
  for (const k of ['albedoTexture', 'bumpTexture', 'metallicTexture', 'ambientTexture', 'albedoColor', 'metallic', 'roughness', 'metallicF0Factor', 'useRoughnessFromMetallicTextureAlpha', 'useRoughnessFromMetallicTextureGreen', 'useMetallnessFromMetallicTextureBlue', 'useAmbientInGrayScale', 'useAmbientOcclusionFromMetallicTextureRed', 'invertNormalMapX', 'invertNormalMapY', 'backFaceCulling', 'sideOrientation', 'twoSidedLighting', 'enableSpecularAntiAliasing', 'transparencyMode'] as const) (c as unknown as Record<string, unknown>)[k] = m[k];
  m.clearCoat.copyTo(c.clearCoat); // the lacquer over the paint
  return c;
}

/** One finished vehicle in the world. */
function finished(spec: Spec, master: Master, on: readonly (Extra & Pick<Fitting, 'at' | 'turn'>)[], scene: Scene, light: GroundLight | null): Look {
  const { entry, levels } = master, joints = entry.joints ?? {}, root = new TransformNode(spec.id, scene); root.rotationQuaternion = Quaternion.Identity();
  const body = new TransformNode(`${spec.id} body`, scene); body.parent = root; body.position.y = spec.lift;
  const strip = new LampStrip(scene, 1, master.shared && on.every((x) => x.shared)), own: PBRMaterial[] = [], job = paintjob(spec.build.colour ?? spec.data.colours[0]!), colour = job.join('/');

  // the skin: paint shared by everything of one colour, lamps and dials each vehicle's own
  const skeleton = levels[0]!.skeleton.clone(`${spec.id} bones`, `${spec.id} bones`);
  const coat = (was: PBRMaterial, shut: boolean): PBRMaterial => {
    const baked = entry.paint, other = baked && [baked.colour, baked.upper ?? job[1]].join('/').toLowerCase() !== colour; if (shut && !other) return was;
    const key = `${was.name} ${colour}${shut ? '' : ' open'}`; let p = master.paints.get(key); if (!p) { p = again(was, key, scene); if (other) new Repaint(p, baked, colour); new Hemmed(p, shut); light?.on(p); master.paints.set(key, p); } return p;
  };
  const dress = (m: Mesh): PBRMaterial => {
    const was = m.material as PBRMaterial, what = covers(m); if (what === 'paint') return coat(was, true);
    if (what === 'lamp' || what === 'cabin' || what === 'rest') { const g = again(was, `${was.name} ${spec.id}`, scene); g.emissiveTexture = strip.texture; g.emissiveColor = Color3.White(); g.emissiveIntensity = GLOW; new Backlit(g, what === 'lamp' ? tune.glass.lens : 1); if (what === 'cabin') new Indoors(g, tune.cabin); light?.on(g); own.push(g); return g; }
    return was;
  };
  strip.texture.coordinatesIndex = 1;
  const bolted = on.map(({ entry: made, levels: ls, at, turn }) => ls.map((l) => l.map((m) => { const c = m.clone(`${spec.id} ${made.id} ${covers(m)}`, body, true, false); c.position.set(...at); if (turn) c.rotation.set(...(turn.map((d) => (d * Math.PI) / 180) as [number, number, number])); c.isVisible = true; c.isPickable = false; c.receiveShadows = true; c.material = dress(m); return c; })));
  const shells = levels.map((l) => l.meshes.map((m) => { const c = m.clone(`${spec.id} ${covers(m)}`, body, true, false); c.isVisible = true; c.isPickable = false; c.receiveShadows = true; c.skeleton = skeleton; c.material = dress(m); return c; }));

  let shut = true; // the sun gets into the edges of the doors as soon as one of them is open
  const air = (now: boolean) => { if (now === shut) return; shut = now; levels.forEach((l, i) => l.meshes.forEach((m, k) => { if (covers(m) === 'paint') shells[i]![k]!.material = coat(m.material as PBRMaterial, now); })); };

  // wheels: every level of every wheel, only the ones wanted switched on
  const hubs = spec.wheels.map((w) => {
    const hub = new TransformNode('hub', scene), roll = new TransformNode('roll', scene); hub.parent = root; roll.parent = hub; hub.rotationQuaternion = new Quaternion(); roll.rotationQuaternion = new Quaternion();
    const { entry: made, views: levelled } = master.wheels[Math.min(w.axle, master.wheels.length - 1)]!, [wide, tall] = made.size_m;
    // a pair of duals is the same wheel twice, back to back: the inner one looks in at the chassis
    const sit = w.count === 2 ? [{ out: 1, x: (w.tyre.width * DUAL) / 2 }, { out: -1, x: (-w.tyre.width * DUAL) / 2 }] : [{ out: 1, x: 0 }], side = w.side < 0 ? -1 : 1;
    const views = levelled.map((m) => sit.map(({ out, x }) => { const i = m.createInstance('wheel'); i.parent = roll; i.position.x = x * side; i.isPickable = false; i.receiveShadows = true; i.scaling.set(w.tyre.width / wide, (w.tyre.radius * 2) / tall, (w.tyre.radius * 2) / tall); if (out * side < 0) i.rotation.y = Math.PI; return i; }));
    return { hub, roll, views };
  });

  // bones: each one turned about its own place in the chassis, and moved, whatever way it was exported facing
  const bones = new Map(skeleton.bones.map((b) => { const bind = Matrix.Invert(b.getAbsoluteInverseBindMatrix()), up = b.getParent()?.getAbsoluteInverseBindMatrix() ?? Matrix.Identity(); return [b.name, { bone: b, bind, up, last: '' }]; }));
  const turn = new Quaternion(), rigid = new Matrix(), local = new Matrix(), tmp = new Vector3();
  const move = (name: string, axis: Vector3, angle: number, dy = 0, dz = 0) => {
    const b = bones.get(name); if (!b) return; const key = `${angle.toFixed(4)} ${dy.toFixed(4)} ${dz.toFixed(4)}`; if (key === b.last) return; b.last = key;
    const p = master.pivot.get(name)!; Quaternion.RotationAxisToRef(axis, angle, turn); Matrix.FromQuaternionToRef(turn, rigid);
    Vector3.TransformNormalToRef(p, rigid, tmp); rigid.setTranslationFromFloats(p.x - tmp.x, p.y - tmp.y + dy, p.z - tmp.z + dz); // about the pivot, not the origin
    b.bind.multiplyToRef(rigid, local); local.multiplyToRef(b.up, local); b.bone.updateMatrix(local, false, true);
  };
  const axes = new Map(Object.entries(joints).map(([n, j]) => [n, Vector3.FromArray(j.axis).normalize()])), swung = new Map<string, number>();

  const views = [...shells.flat(), ...bolted.flat(2), ...hubs.flatMap((h) => h.views.flat())]; let level = -2;
  const show = (n: number) => { if (n === level) return; level = n; shells.forEach((s, i) => s.forEach((m) => m.setEnabled(i === n))); bolted.forEach((ls) => ls.forEach((l, i) => l.forEach((m) => m.setEnabled(i === Math.min(n, ls.length - 1) && n >= 0)))); hubs.forEach((h) => h.views.forEach((pair, i) => pair.forEach((v) => v.setEnabled(i === Math.min(n, h.views.length - 1) && n >= 0)))); };
  show(0);
  let panels: Panels | null = null; const tip = new Quaternion();

  return {
    root, ways: master.ways, casts: views.filter((m) => !m.material?.name.endsWith('_glass')) as AbstractMesh[],
    pose(v, travel, angle, steer) {
      const eye = scene.activeCamera?.position; if (eye) show(levelAt(Vector3.Distance(eye, root.position), entry.switch_m, entry.hide_m, level));
      const lift = (i: number) => travel(i) - spec.axles[spec.wheels[i]!.axle]!.droop;
      spec.wheels.forEach((w, i) => {
        const h = hubs[i]!, a = spec.axles[w.axle]!, pair = a.wheels; h.hub.position.set(w.x, w.y + lift(i), w.z);
        const camber = a.data.suspension === 'solid' && pair.length === 2 ? Math.atan2(lift(pair[0]!) - lift(pair[1]!), a.data.track) : 0;
        Quaternion.RotationAxisToRef(Vector3.UpReadOnly, steer(i), h.hub.rotationQuaternion!); Quaternion.RotationAxisToRef(Z, camber, tip); tip.multiplyToRef(h.hub.rotationQuaternion!, h.hub.rotationQuaternion!);
        Quaternion.RotationAxisToRef(X, angle(i) % (Math.PI * 2), h.roll.rotationQuaternion!);
      });
      if (joints.fork && joints.swingarm) { // two wheels: the front one turns about a leaning axis, with the fork
        const axis = axes.get('fork')!, head = master.pivot.get('fork')!, s = steer(0), [f, r] = [spec.wheels[0]!, spec.wheels[1]!], foot = master.pivot.get('swingarm')!, c = cycle(axis, lift(0), [r.y - foot.y, r.z - foot.z], lift(1)), h = hubs[0]!.hub;
        Quaternion.RotationAxisToRef(axis, s, h.rotationQuaternion!); h.position.set(0, f.y - head.y, f.z - head.z).addInPlace(c.slide).applyRotationQuaternionInPlace(h.rotationQuaternion!).addInPlace(head); h.position.y += spec.lift;
        move('fork', axis, s); move('fork_low', axis, 0, c.slide.y, c.slide.z); move('swingarm', X, c.swing);
      }
      if (level < 0) return;
      ['axle_front', 'axle_rear', 'axle_rear_2'].forEach((name, n) => {
        const at = master.pivot.get(name), pair = spec.axles[n]?.wheels; if (!at || pair?.length !== 2) return;
        const [l, r] = pair as [number, number], yl = spec.wheels[l]!.y + lift(l), yr = spec.wheels[r]!.y + lift(r); move(name, Z, Math.atan2(yl - yr, spec.axles[n]!.data.track), (yl + yr) / 2 - spec.lift - at.y);
      });
      if (level === 0) {
        if (joints.steering_wheel) move('steering_wheel', axes.get('steering_wheel')!, -((steer(0) + steer(1)) / 2) * spec.data.steering.ratio * 0.5);
        for (const [name, value] of [['needle_speed', v.dial], ['needle_revs', v.rpm]] as const) if (joints[name]) move(name, axes.get(name)!, needle(joints[name]!, value) * RAD);
      }
    },
    light: (s) => strip.light(s),
    bend(dents) {
      if (!panels) {
        if (!dents.length) return;
        const sheets = shells.flat(); // this one is not like the others any more: give it a shape of its own
        for (const m of sheets) { m.makeGeometryUnique(); for (const kind of [VertexBuffer.PositionKind, VertexBuffer.NormalKind]) m.setVerticesData(kind, Float32Array.from(m.getVerticesData(kind)!), true); }
        panels = new Panels(sheets);
      }
      panels.bend(dents);
    },
    open(id, share) { const j = joints[id]; if (j?.open === undefined) return; swung.set(id, share); air([...swung.values()].every((s) => s <= 0)); move(id, axes.get(id)!, j.open * share * RAD); },
    hand(id) {
      const at = master.middle.get(id), p = master.pivot.get(id), j = joints[id]; if (!at || !p || j?.open === undefined) return null;
      const d = at.subtract(p).applyRotationQuaternionInPlace(Quaternion.RotationAxis(axes.get(id)!, j.open * (swung.get(id) ?? 0) * RAD)); return [p.x + d.x, p.y + d.y + spec.lift, p.z + d.z] satisfies Point;
    },
    inside() {},
    dispose() { root.dispose(false, false); skeleton.dispose(); strip.dispose(); for (const m of own) m.dispose(); },
  };
}
