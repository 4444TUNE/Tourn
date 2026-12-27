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
import map from './data/proving-ground.json';
import { Input } from './player/input';
import { Walker } from './player/walker';
import { heightAt } from './world/ground';
import { buildGround, buildRoad } from './world/land';
import type { SkyEntry, TimeName } from './world/light';
import { Sky } from './world/sky';

/** The running game. */
export interface Game {
  engine: Engine;
  scene: Scene;
  sky: Sky;
  walker: Walker;
  library: AssetLibrary;
  placed: Placed[];
}

/** Physics always moves in steps of this many seconds, so the game plays the same at 30 or 144 frames a second. */
const STEP = 1 / 60;

const json = async (url: string): Promise<unknown> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} did not load (${r.status}).`);
  return r.json();
};

/** Build the world on a canvas and start drawing it. Resolves once everything placed is in and the first picture is ready. */
export async function startGame(canvas: HTMLCanvasElement, content: string): Promise<Game> {
  const engine = new Engine(canvas, false, { stencil: false, powerPreference: 'high-performance', audioEngine: false });
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true; // the same way round as Blender's exports, so nothing is ever mirrored
  scene.detachControl(); // the game reads keys and touches itself

  const [index, skies, havok] = await Promise.all([json(`${content}/exports/index.json`), json(`${content}/textures/skies/skies.json`), HavokPhysics({ locateFile: () => havokFile })]);
  scene.enablePhysics(new Vector3(0, -9.81, 0), new HavokPlugin(true, havok));
  scene.getPhysicsEngine()!.setSubTimeStep(STEP * 1000);

  const sky = new Sky(scene, content, (skies as { times: Record<TimeName, SkyEntry> }).times, map.visibility_km);
  const library = new AssetLibrary(scene, new Catalogue(index, `${content}/exports`));
  const onLand = (x: number, z: number) => new Vector3(x, heightAt(x, z, map.ground), z);
  const [placed] = await Promise.all([
    Promise.all(map.placements.map((p) => library.place(p.id, onLand(p.x, p.z), p.heading))),
    buildGround(map.ground, content, scene),
    buildRoad(map.road, map.ground, content, scene),
    sky.setTime(map.time as TimeName),
  ]);
  for (const p of placed) sky.casts(p.view);

  const walker = new Walker(scene, new Input(canvas), onLand(map.spawn.x, map.spawn.z), map.spawn.heading, STEP);
  scene.activeCamera = walker.camera;
  finish(scene, walker);

  engine.runRenderLoop(() => scene.render());
  addEventListener('resize', () => engine.resize());
  await scene.whenReadyAsync();
  return { engine, scene, sky, walker, library, placed };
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
