import { Material } from '@babylonjs/core/Materials/material';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { PhysicsMotionType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody';
import { PhysicsShapeMesh } from '@babylonjs/core/Physics/v2/physicsShape';
import type { Scene } from '@babylonjs/core/scene';
import { heightAt, noise, type GroundShape } from './ground';

export interface RoadShape {
  width: number;
  shoulder: number;
  length: number;
}

/** Tiles are laid at an angle to the road, so their joins never run along your line of sight. */
const TURN = [Math.cos(0.54), Math.sin(0.54)] as const;

/** One of our own tiling surfaces from assets/materials, at its true size. */
async function surface(id: string, content: string, scene: Scene): Promise<{ material: PBRMaterial; tile: [number, number] }> {
  const about = (await (await fetch(`${content}/materials/${id}/material.json`)).json()) as { tile_m: [number, number] };
  const load = (map: string, color: boolean) => {
    const t = new Texture(`${content}/materials/${id}/${map}.webp`, scene, { invertY: false, gammaSpace: color });
    t.anisotropicFilteringLevel = 16;
    return t;
  };
  const m = new PBRMaterial(id, scene);
  m.albedoTexture = load('color', true);
  m.bumpTexture = load('normal', false);
  m.metallicTexture = load('orm', false);
  m.useRoughnessFromMetallicTextureAlpha = false;
  m.useRoughnessFromMetallicTextureGreen = true;
  m.useMetallnessFromMetallicTextureBlue = true;
  m.useAmbientOcclusionFromMetallicTextureRed = true;
  m.metallic = 1;
  m.roughness = 1;
  m.sideOrientation = Material.CounterClockWiseSideOrientation; // wound like glTF, as our models are
  m.invertNormalMapX = !scene.useRightHandedSystem;
  m.invertNormalMapY = scene.useRightHandedSystem;
  return { material: m, tile: about.tile_m };
}

/** Lays the same picture over itself, turned and much larger, so a tile's own spots never line up into a pattern. */
class Unrepeat extends MaterialPluginBase {
  constructor(material: PBRMaterial) {
    super(material, 'Unrepeat', 200, {}, true, true);
  }

  override getClassName(): string {
    return 'Unrepeat';
  }

  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_UPDATE_ALBEDO: `
        vec2 wideUV = mat2(0.79, 0.61, -0.61, 0.79) * vAlbedoUV * 0.113;
        vec3 wide = texture2D(albedoSampler, wideUV).rgb / max(texture2DLodEXT(albedoSampler, wideUV, 12.0).rgb, vec3(0.01));
        surfaceAlbedo *= mix(vec3(1.0), clamp(wide * wide, 0.45, 1.7), 0.75);`,
    };
  }
}

/** A sheet of points draped over the land, `lift` metres above it, coloured and faded point by point. */
function drape(name: string, xs: number[], zs: number[], g: GroundShape, tile: [number, number], lift: (x: number) => number, tint: (x: number, z: number) => [number, number, number, number], scene: Scene): Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const z of zs) {
    for (const x of xs) {
      positions.push(x, heightAt(x, z, g) + lift(x), z);
      uvs.push((x * TURN[0] - z * TURN[1]) / tile[0], (-x * TURN[1] - z * TURN[0]) / tile[1]);
      colors.push(...tint(x, z));
    }
  }
  const w = xs.length;
  for (let j = 0; j + 1 < zs.length; j++) {
    for (let i = 0; i + 1 < w; i++) {
      const a = j * w + i;
      indices.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  if ((normals[1] ?? 1) < 0) for (let i = 0; i < normals.length; i++) normals[i] = -normals[i]!;
  const data = new VertexData();
  Object.assign(data, { positions, uvs, colors, indices, normals });
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.receiveShadows = true;
  return mesh;
}

const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** The red ground, with patches of darker and paler dirt so the eye never finds the tile. */
export async function buildGround(g: GroundShape, content: string, scene: Scene): Promise<Mesh> {
  const { material, tile } = await surface('red_gravel', content, scene);
  new Unrepeat(material);
  const at = steps(-g.size / 2, g.size / 2, g.cells);
  const mesh = drape('ground', at, at, g, tile, () => 0, (x, z) => {
    const broad = noise(x / 37, z / 53, g.seed + 5);
    const patch = noise(x / 9, z / 9, g.seed + 6);
    const shade = 0.74 + 0.2 * broad + 0.12 * patch;
    return [shade, shade * (0.94 + 0.1 * patch), shade * (0.9 + 0.18 * broad), 1];
  }, scene);
  mesh.material = material;
  const body = new PhysicsBody(mesh, PhysicsMotionType.STATIC, false, scene);
  body.shape = new PhysicsShapeMesh(mesh, scene);
  return mesh;
}

/** A single-lane seal down the middle, crowned, with red dirt creeping in over its broken edges. */
export async function buildRoad(road: RoadShape, g: GroundShape, content: string, scene: Scene): Promise<Mesh> {
  const { material, tile } = await surface('chip_seal', content, scene);
  const half = road.width / 2;
  const edge = [0, 0.12, 0.25, 0.4, 0.6].map((d) => half - 0.35 + d);
  const xs = [...edge.map((x) => -x).reverse(), -1.2, -0.75, -0.3, 0, 0.3, 0.75, 1.2, ...edge];
  const zs = steps(-road.length / 2, road.length / 2, Math.round(road.length / 0.35));
  const mesh = drape('road', xs, zs, g, tile, (x) => 0.012 + 0.045 * Math.max(0, 1 - (x / half) ** 2), (x, z) => {
    const d = Math.abs(x) - (half - 0.35);
    const bite = noise(z / 0.8, x > 0 ? 3 : 9, g.seed + 8) * 0.4 + noise(z / 5, x > 0 ? 1 : 7, g.seed + 9) * 0.2;
    const wheel = Math.exp(-(((Math.abs(x) - 0.75) / 0.28) ** 2));
    const dust = 0.5 + 0.5 * noise(x / 2.2, z / 14, g.seed + 10);
    const s = 0.98 - 0.2 * wheel;
    return [s * (1 + 0.16 * dust), s * (0.95 + 0.02 * dust), s * (0.92 - 0.06 * dust), d > 0.55 ? 0 : Math.min(1, Math.max(0, (bite + 0.12 - d) / 0.16))];
  }, scene);
  mesh.hasVertexAlpha = true;
  material.zOffset = -2;
  material.albedoColor = Color3.White();
  mesh.material = material;
  return mesh;
}
