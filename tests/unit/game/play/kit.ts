/** A world with real Havok physics and no screen, for testing what the game does with its vehicles. */
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent';
import '@babylonjs/core/Physics/v2/physicsEngineComponent';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import { Scene } from '@babylonjs/core/scene';
import HavokPhysics from '@babylonjs/havok';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CATALOGUE } from '../../../../apps/game/src/vehicles/catalogue';
import { Drivable } from '../../../../apps/game/src/vehicles/play/drivable';
import type { Look } from '../../../../apps/game/src/vehicles/play/look';
import type { Ground } from '../../../../apps/game/src/vehicles/sim/ground';
import { specOf } from '../../../../apps/game/src/vehicles/spec';

export const DT = 1 / 60;
const wasm = readFileSync(resolve(import.meta.dirname, '../../../../apps/game/node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm'));

export interface World { scene: Scene; add(id: string, x: number, z: number, heading: number, parts?: string[]): Drivable; step(seconds: number, each?: (t: number) => void): void }

/** A look that draws nothing but remembers what it was asked to show. */
export const blank = (scene: Scene, ways: Look['ways'] = []): Look & { bent: number; opened: Record<string, number> } => ({ root: new TransformNode('look', scene), casts: [], ways, bent: 0, opened: {}, pose() {}, light() {}, bend() { this.bent++; }, open(id, share) { this.opened[id] = share; }, hand: () => null, inside() {}, dispose() { this.root.dispose(); } });

export async function world(ground: Ground): Promise<World> {
  const scene = new Scene(new NullEngine()); scene.useRightHandedSystem = true;
  const havok = await HavokPhysics({ wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) } as Parameters<typeof HavokPhysics>[0]);
  scene.enablePhysics(new Vector3(0, -9.81, 0), new HavokPlugin(true, havok));
  const all: Drivable[] = [], engine = scene.getPhysicsEngine()!;
  return {
    scene,
    add(id, x, z, heading, parts = [...CATALOGUE.vehicles[id]!.parts]) { const d = new Drivable(specOf({ vehicle: id, parts }, CATALOGUE), ground, blank(scene), scene); d.place(x, z, heading); all.push(d); return d; },
    step(seconds, each) { for (let t = 0; t < seconds - DT / 2; t += DT) { each?.(t); for (const d of all) d.before(DT); engine._step(DT); for (const d of all) d.after(DT); } },
  };
}
