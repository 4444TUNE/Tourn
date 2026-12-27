/** Every vehicle in the world: steps them with the physics, draws them between steps, and raises their dust. */
import type { Scene } from '@babylonjs/core/scene';
import type { Clock } from '../../player/clock';
import type { RoadNet } from '../../traffic/net';
import type { Sky } from '../../world/sky';
import type { Ground } from '../sim/ground';
import { specOf, type Spec } from '../spec';
import { CATALOGUE } from '../catalogue';
import type { Build } from '../types';
import { Drivable } from './drivable';
import type { Look } from './look';
import type { Models } from './model';
import { testRig } from './testrig';
import { Dust, Marks } from './trace';

export interface FleetWorld { scene: Scene; ground: Ground; land: (x: number, z: number) => number; sky: Sky; clock: Clock; step: number; /** The lanes of this map and how big it is, m. */ net: RoadNet; size: [number, number]; /** Finished vehicles. Without it, or for one that has none yet, the test chassis stands in. */ models?: Models }

export class Fleet {
  readonly all: Drivable[] = [];
  /** Called just before each vehicle is stepped, to work its controls. */
  readonly drivers = new Map<Drivable, (dt: number) => void>();
  private readonly dust: Dust;
  private readonly marks: Marks;

  constructor(private readonly w: FleetWorld) {
    const { scene, step } = w;
    this.dust = new Dust(scene, () => w.sky.airlight, w.ground.water ? (x, z) => w.ground.water!(x, z) : undefined); this.marks = new Marks(scene, w.land);
    scene.onBeforePhysicsObservable.add(() => { for (const d of this.all) { if (!d.asleep) this.drivers.get(d)?.(step); d.before(step); } });
    scene.onAfterPhysicsObservable.add(() => { this.dust.step(step); for (const d of this.all) { d.after(step); this.dust.raise(d, step); this.marks.press(d); } });
    scene.onBeforeRenderObservable.add(() => { for (const d of this.all) d.draw(w.clock.late); this.marks.update(); });
  }

  /** Put a vehicle in the world. `heading` is degrees clockwise from facing south. */
  add(build: Build, x: number, z: number, heading: number): Drivable {
    const { models, scene, sky } = this.w, spec = specOf(build, CATALOGUE), done = models?.make(spec) ?? null, d = new Drivable(spec, this.w.ground, done ?? this.rig(spec), scene);
    d.place(x, z, heading); d.draw(1); for (const m of d.look.casts) sky.casts(m); this.all.push(d);
    if (!done && models?.has(spec)) models.load(spec).then(() => this.dress(d), (e: unknown) => console.error(`${spec.id}: its model did not load, so it stays a test chassis.`, e));
    return d;
  }

  /** The test chassis, lit from the ground like everything else. */
  private rig(spec: Spec): Look { const look = testRig(spec, this.w.scene); for (const m of look.casts) this.w.sky.bounce?.on(m.material); return look; }

  /** Swap the test chassis for the finished model, now that it is here. */
  private dress(d: Drivable): void {
    const look = this.all.includes(d) ? this.w.models!.make(d.spec) : null; if (!look) return;
    for (const m of d.look.casts) this.w.sky.uncasts(m); d.wear(look); for (const m of look.casts) this.w.sky.casts(m);
  }

  remove(d: Drivable): void {
    const i = this.all.indexOf(d); if (i < 0) return;
    this.all.splice(i, 1); this.drivers.delete(d); for (const m of d.look.casts) this.w.sky.uncasts(m); d.dispose();
  }

  /** The closest vehicle a person standing here could get into. */
  near(x: number, z: number, reach: number): Drivable | null {
    let best: Drivable | null = null, away = reach;
    for (const d of this.all) { const [lx, , lz] = d.chassis({ x, y: d.sim.pos.y, z }), h = d.spec.data.hull, gap = Math.hypot(Math.max(0, Math.abs(lx) - h.halfWidth), Math.max(0, lz - h.nose[1], h.tail[1] - lz)); if (gap < away && !d.driven) { away = gap; best = d; } }
    return best;
  }
}
