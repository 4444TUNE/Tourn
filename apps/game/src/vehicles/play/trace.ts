/** What tyres leave behind: dust in the air, spray off water, and marks on the ground. Colours come from the ground under each wheel. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Material } from '@babylonjs/core/Materials/material';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import '@babylonjs/core/Particles/particleSystemComponent';
import { Particle } from '@babylonjs/core/Particles/particle';
import type { Scene } from '@babylonjs/core/scene';
import { noise } from '../../world/ground';
import type { GroundKind } from '../types';
import type { Drivable } from './drivable';

/** Linear colour of what each ground throws up (paler than the ground itself: it is the fine part), how much, and what it does: dust hangs, sand and mud fall. */
const THROWN: Record<GroundKind, { colour: [number, number, number]; amount: number; hangs: number }> = {
  road: { colour: [0.5, 0.49, 0.48], amount: 0, hangs: 1 }, gravel: { colour: [0.5, 0.32, 0.22], amount: 1, hangs: 1 }, dirt: { colour: [0.47, 0.245, 0.15], amount: 1.2, hangs: 1 }, sand: { colour: [0.62, 0.5, 0.34], amount: 0.8, hangs: 0.35 },
  mud: { colour: [0.12, 0.05, 0.03], amount: 0.5, hangs: 0.05 }, grass: { colour: [0.35, 0.3, 0.16], amount: 0.2, hangs: 0.5 }, rock: { colour: [0.4, 0.2, 0.14], amount: 0.25, hangs: 0.8 },
};
/** How dark a rolling and a sliding tyre leaves each ground, and how wide the mark is against the tyre. */
const MARK: Record<GroundKind, { roll: number; slide: number; tint: [number, number, number] }> = {
  road: { roll: 0, slide: 0.62, tint: [0.015, 0.015, 0.016] }, gravel: { roll: 0.16, slide: 0.4, tint: [0.16, 0.06, 0.035] }, dirt: { roll: 0.24, slide: 0.45, tint: [0.15, 0.05, 0.028] }, sand: { roll: 0.3, slide: 0.42, tint: [0.34, 0.25, 0.15] },
  mud: { roll: 0.5, slide: 0.6, tint: [0.04, 0.016, 0.01] }, grass: { roll: 0.14, slide: 0.4, tint: [0.08, 0.06, 0.03] }, rock: { roll: 0, slide: 0.3, tint: [0.02, 0.02, 0.02] },
};

/** Off a wheel standing in water: droplets, thrown harder and falling back at once. Red dirt under it only tints them. */
const SPRAY: [number, number, number] = [0.7, 0.66, 0.62];

/** Puffs in the air at once, over every vehicle. */
const MOST = 1800;

function puff(scene: Scene): RawTexture {
  const n = 128, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / n) * 2 - 1, y = (j / n) * 2 - 1, r = Math.hypot(x, y), lump = noise(x * 2.2 + 9, y * 2.2 + 4, 71) * 0.6 + noise(x * 5 + 2, y * 5 + 7, 72) * 0.3 + noise(x * 11, y * 11, 73) * 0.1;
    const a = Math.max(0, Math.min(1, (1 - r) * 1.5)) * Math.max(0, Math.min(1, lump * 1.9 - 0.25 - r * 0.35)), k = (j * n + i) * 4, light = 200 + 55 * Math.min(1, lump + 0.25 - y * 0.25);
    d[k] = d[k + 1] = d[k + 2] = light; d[k + 3] = a * 255;
  }
  return new RawTexture(d, n, n, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
}

/** One puff waiting to be drawn, and how long ago the tyre threw it. */
interface Thrown { at: Vector3; vel: Vector3; colour: [number, number, number]; size: number; life: number; alpha: number; /** m/s² it drops at. */ fall: number; when: number }

/** The dust of every vehicle in one system. */
export class Dust {
  private readonly system: ParticleSystem;
  private readonly from: Thrown[] = [];
  private readonly spare: Particle[] = [];
  private owed = 0;
  /** s of simulated time, and the time at the last picture. Dust ages by this clock, so a slow picture never thins it or leaves a gap behind the vehicle. */
  private now = 0;
  private drawn = 0;

  /** @param brightness how strongly the scene is lit now, as a colour. @param water height of standing water at a point. */
  constructor(scene: Scene, private readonly brightness: () => Color3, private readonly water: (x: number, z: number) => number = () => -Infinity) {
    const p = (this.system = new ParticleSystem('dust', MOST, scene));
    p.particleTexture = puff(scene); p.blendMode = ParticleSystem.BLENDMODE_STANDARD; p.manualEmitCount = 0; p.emitter = Vector3.Zero(); p.applyFog = true;
    p.updateFunction = (list) => this.age(list);
    p.renderingGroupId = 1; scene.setRenderingAutoClearDepthStencil(1, false); // Babylon draws particles before see-through surfaces in the same group, and every ground laid over the paddock is one, so it would cover the dust
    p.start();
  }

  private age(list: Particle[]): void {
    const gone = this.now - this.drawn, b = this.brightness(); this.drawn = this.now;
    for (let i = list.length - 1; i >= 0; i--) if (!this.drift(list[i]!, gone)) { const q = list[i]!, last = list.pop()!; if (last !== q) list[i] = last; this.spare.push(q); }
    for (const t of this.from) {
      if (list.length >= MOST) break;
      const q = this.spare.pop() ?? new Particle(this.system); q.age = 0; q.lifeTime = t.life; q.size = t.size; q.scale.set(1, 1); q.angle = Math.random() * 6.28; q.angularSpeed = Math.random() - 0.5;
      q.position.copyFrom(t.at); q.direction.copyFrom(t.vel); q.colorStep.a = t.alpha; q.colorStep.r = t.fall; const c = t.colour, bent = 1 / 2.2; q.color.set((c[0] * b.r) ** bent, (c[1] * b.g) ** bent, (c[2] * b.b) ** bent, 0); // Babylon unbends a particle's colour
      if (this.drift(q, this.now - t.when)) list.push(q); else this.spare.push(q);
    }
    this.from.length = 0;
  }

  /** Move and thin one puff. False when it is gone. */
  private drift(q: Particle, dt: number): boolean {
    q.age += dt; if (q.age >= q.lifeTime) return false;
    const t = q.age / q.lifeTime, slow = Math.exp(-dt * 1.7), far = (1 - slow) / 1.7, d = q.direction; // drag, solved exactly so any time step gives the same path
    q.position.addInPlaceFromFloats(d.x * far + 0.2 * dt, d.y * far, d.z * far - 0.1 * dt); d.scaleInPlace(slow); // a light westerly
    const fall = q.colorStep.r; q.position.y -= 0.5 * fall * dt * dt; d.y -= fall * dt;
    q.size += dt * (fall ? 1.1 : 2.3 * (1 - t) + 0.35); q.angle += q.angularSpeed * dt; q.color.a = q.colorStep.a * Math.min(1, t * 9) * (1 - t) ** 1.15; // colorStep holds how thick it began and how it falls
    return true;
  }

  /** Once a step, before any vehicle raises dust. */
  step(dt: number): void { this.now += dt; }

  /** Once a step for each vehicle near the player. */
  raise(d: Drivable, dt: number): void {
    const v = d.sim; if (d.asleep) return;
    for (const w of v.wheels) {
      const s = w.surface; if (!w.down || !s) continue;
      if (this.water(w.at.x, w.at.z) > w.at.y + 0.03) { this.splash(d, w.at, dt); continue; }
      const t = THROWN[s.kind], speed = Math.abs(v.speed), slide = Math.min(1, w.slipSpeed / 6), amount = s.kind === 'road' ? Math.max(0, w.slipSpeed - 5) * 0.9 : t.amount * s.dust * (Math.min(1, speed / 25) ** 1.3 * 80 + slide * 40);
      if (amount < 0.05) continue;
      this.owed += amount * dt * (v.wheels.length > 4 ? 0.8 : 1);
      while (this.owed > 1) {
        this.owed--; if (this.from.length >= 400) continue;
        const r = () => Math.random() - 0.5, smoke = s.kind === 'road', back = Math.min(3.2, w.slipSpeed * 0.3);
        this.from.push({
          at: new Vector3(w.at.x + r() * 0.3 - v.fwd.x * 0.3, w.at.y + 0.12, w.at.z + r() * 0.3 - v.fwd.z * 0.3), vel: new Vector3(v.vel.x * 0.22 - v.fwd.x * back + r() * 1.1, 0.8 + Math.random() * 2, v.vel.z * 0.22 - v.fwd.z * back + r() * 1.1),
          colour: t.colour, size: smoke ? 0.5 : 0.55 + Math.random() * 0.5, life: (smoke ? 1.6 : 2.6 + Math.random() * 2.4) * (0.35 + 0.65 * t.hangs), alpha: smoke ? 0.16 : 0.3 + 0.26 * Math.min(1, speed / 20), fall: 0, when: this.now,
        });
      }
    }
  }

  /** What one wheel throws up out of water: next to nothing at walking pace, sheets of it at speed. */
  private splash(d: Drivable, at: { x: number; z: number }, dt: number): void {
    const v = d.sim, speed = Math.abs(v.speed), r = () => Math.random() - 0.5, top = this.water(at.x, at.z);
    this.owed += 220 * Math.min(1, speed / 9) ** 1.7 * dt;
    while (this.owed > 1) {
      this.owed--; if (this.from.length >= 400) continue;
      const out = (at.x - v.pos.x) * v.left.x + (at.z - v.pos.z) * v.left.z > 0 ? 1 : -1, push = out * (0.3 + Math.random() * 0.24) * speed;
      this.from.push({ at: new Vector3(at.x + r() * 0.3, top + 0.04, at.z + r() * 0.3), vel: new Vector3(v.vel.x * 0.45 + v.left.x * push + r(), 0.5 + speed * (0.1 + Math.random() * 0.34), v.vel.z * 0.45 + v.left.z * push + r()), colour: SPRAY, size: 0.1 + Math.random() ** 2 * 0.32, life: 0.4 + Math.random() * 0.5, alpha: 0.36, fall: 9.8, when: this.now });
    }
  }
}

const KEPT = 1500;
/** Marks on the ground: one long-lived strip of quads, the oldest used again first. */
export class Marks {
  private readonly mesh: Mesh;
  private readonly pos = new Float32Array(KEPT * 12);
  private readonly col = new Float32Array(KEPT * 16);
  private next = 0;
  private dirty = false;
  private readonly last = new Map<object, { x: number; y: number; z: number; ax: number; ay: number; az: number; bx: number; by: number; bz: number; a: number }>();

  constructor(scene: Scene, private readonly land: (x: number, z: number) => number) {
    const m = (this.mesh = new Mesh('tyre marks', scene)), d = new VertexData(), nor = new Float32Array(KEPT * 12), ind = new Uint32Array(KEPT * 6);
    for (let i = 0; i < KEPT; i++) { for (let k = 0; k < 4; k++) nor[i * 12 + k * 3 + 1] = 1; const a = i * 4; ind.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6); }
    d.positions = this.pos; d.normals = nor; d.colors = this.col; d.indices = ind; d.applyToMesh(m, true);
    const p = new PBRMaterial('tyre marks', scene); p.metallic = 0; p.roughness = 1; p.metallicF0Factor = 0; p.environmentIntensity = 0.6; p.zOffset = -9; p.sideOrientation = Material.CounterClockWiseSideOrientation; p.backFaceCulling = false; m.material = p; m.hasVertexAlpha = true; m.alphaIndex = 900; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.receiveShadows = true;
  }

  /** Once a step for each vehicle. */
  press(d: Drivable): void {
    if (d.asleep) return;
    const v = d.sim;
    for (const w of v.wheels) {
      const s = w.surface, k = s && w.down ? MARK[s.kind] : null, dark = k ? Math.min(k.slide, k.roll + (k.slide - k.roll) * Math.max(0, Math.min(1, (w.slipSpeed - 1.2) / 5))) : 0;
      let q = this.last.get(w); if (!k || dark < 0.03) { this.last.delete(w); continue; }
      const { x, z } = w.at, half = (w.spec.tyre.width * (w.spec.tyre.crown ? 0.55 : 0.92) * (w.spec.count > 1 ? 2.1 : 1)) / 2;
      if (q && Math.hypot(x - q.x, z - q.z) < 0.22) continue;
      const gone = q ? Math.hypot(x - q.x, z - q.z) : 0, dx = q && gone > 0 ? (x - q.x) / gone : v.fwd.x, dz = q && gone > 0 ? (z - q.z) / gone : v.fwd.z, ax = x + dz * half, az = z - dx * half, bx = x - dz * half, bz = z + dx * half;
      const now = { x, y: 0, z, ax, ay: this.land(ax, az) + 0.012, az, bx, by: this.land(bx, bz) + 0.012, bz, a: dark };
      if (q && gone < 1.5) {
        const i = this.next; this.next = (this.next + 1) % KEPT; this.dirty = true;
        this.pos.set([q.ax, q.ay, q.az, now.ax, now.ay, now.az, q.bx, q.by, q.bz, now.bx, now.by, now.bz], i * 12); const [r, g, b] = k.tint; this.col.set([r, g, b, q.a, r, g, b, now.a, r, g, b, q.a, r, g, b, now.a], i * 16);
      }
      q = now; this.last.set(w, q);
    }
  }

  /** Once a picture. */
  update(): void { if (!this.dirty) return; this.dirty = false; this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.pos); this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.col); }
}
