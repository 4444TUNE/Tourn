import { Engine } from '@babylonjs/core/Engines/engine';
import '@babylonjs/core/Helpers/sceneHelpers';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent';
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { Scene } from '@babylonjs/core/scene';
import HavokPhysics from '@babylonjs/havok';
import havokFile from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url';
import { Catalogue } from './assets/catalogue';
import { AssetLibrary, type Placed } from './assets/library';
import { Models } from './vehicles/play/model';
import { specOf } from './vehicles/spec';
import oldMap from './data/proving-ground.json';
import testMap from './data/test-ground.json';
import { Clock } from './player/clock';
import { Driving } from './player/driving';
import { Input } from './player/input';
import { Walker } from './player/walker';
import { CATALOGUE } from './vehicles/catalogue';
import { heightAt } from './world/ground';
import { buildGround, buildRoad } from './world/land';
import type { SkyEntry, TimeName } from './world/light';
import { Sky } from './world/sky';
import { RoadNet } from './traffic/net';
import traffic from './data/traffic.json';
import { TestGround, type TestGroundData } from './world/testground';
import { GroundLight } from './world/bounce';
import { TestLand } from './world/testland';

/** The places the game can open at. */
export const MAPS = ['test-ground', 'proving-ground'] as const;
export type MapName = (typeof MAPS)[number];

/** The running game. */
export interface Game {
  map: MapName;
  engine: Engine;
  scene: Scene;
  sky: Sky;
  walker: Walker;
  library: AssetLibrary;
  placed: Placed[];
  /** The ground vehicles drive on. Only on the test ground so far. */
  ground: TestGround | null;
  driving: Driving | null;
}

/** Physics always moves in steps of this many seconds, so the game plays the same at 30 or 144 frames a second. */
const STEP = 1 / 60;

/** What the player starts in. */
const FIRST = 'gibber';

const json = async (url: string): Promise<unknown> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} did not load (${r.status}).`);
  return r.json();
};

/** Build the world on a canvas and start drawing it. Resolves once everything placed is in and the first picture is ready. */
export async function startGame(canvas: HTMLCanvasElement, content: string, name: MapName = 'test-ground', others?: number): Promise<Game> {
  const engine = new Engine(canvas, false, { stencil: false, powerPreference: 'high-performance', audioEngine: false });
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true; // the same way round as Blender's exports, so nothing is ever mirrored
  scene.detachControl(); // the game reads keys and touches itself

  const [index, skies, havok] = await Promise.all([json(`${content}/exports/index.json`), json(`${content}/textures/skies/skies.json`), HavokPhysics({ locateFile: () => havokFile })]);
  scene.enablePhysics(new Vector3(0, -9.81, 0), new HavokPlugin(true, havok));
  scene.getPhysicsEngine()!.setSubTimeStep(STEP * 1000);

  const ground = name === 'test-ground' ? new TestGround(testMap as unknown as TestGroundData, CATALOGUE.surfaces) : null, map = ground?.data ?? oldMap;
  const sky = new Sky(scene, content, (skies as { times: Record<TimeName, SkyEntry> }).times, map.visibility_km);
  const catalogue = new Catalogue(index, `${content}/exports`), library = new AssetLibrary(scene, catalogue), testLand = ground && new TestLand(ground, content, scene), first = specOf({ vehicle: FIRST, parts: [] }, CATALOGUE);
  const onLand = (x: number, z: number) => new Vector3(x, ground ? ground.shape(x, z) : heightAt(x, z, oldMap.ground), z);
  if (testLand) sky.bounce = new GroundLight(scene, await testLand.colours());
  const models = new Models(scene, catalogue, sky.bounce);
  const land = testLand ? [testLand.build()] : [buildGround(oldMap.ground, content, scene), buildRoad(oldMap.road, oldMap.ground, content, scene)];
  const [placed] = await Promise.all([Promise.all((ground ? [] : oldMap.placements).map((p) => library.place(p.id, onLand(p.x, p.z), p.heading))), sky.setTime(map.time as TimeName), ground && models.has(first) ? models.load(first) : null, ...land]);
  for (const p of placed) sky.casts(p.view);

  const input = new Input(canvas), clock = new Clock(scene, STEP);
  const walker = new Walker(scene, input, onLand(map.spawn.x, map.spawn.z), map.spawn.heading, STEP, clock);
  scene.activeCamera = walker.camera;
  finish(scene, walker);
  const driving = ground ? new Driving({ scene, ground, land: (x, z) => ground.shape(x, z), sky, clock, step: STEP, net: new RoadNet(ground.data.roads), size: ground.data.size, models }, input, walker, canvas.parentElement!) : null;
  driving?.start(FIRST, map.spawn); driving?.traffic.fill(others ?? traffic.test_ground.count);

  engine.runRenderLoop(() => scene.render());
  addEventListener('resize', () => engine.resize());
  await scene.whenReadyAsync();
  return { map: name, engine, scene, sky, walker, library, placed, ground, driving };
}

/** Smooth edges and the film look, the same for every time of day. */
function finish(scene: Scene, walker: Walker): void {
  const film = new DefaultRenderingPipeline('film', true, scene, [walker.camera]);
  film.samples = 4;
  film.imageProcessing.toneMappingEnabled = true;
  film.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
  film.bloomEnabled = true;
  film.bloomThreshold = 1.1;
  film.bloomWeight = 0.12;
  film.bloomKernel = 48;
}
