import { Material } from '@babylonjs/core/Materials/material';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';

/** Tiles are laid at an angle to the road, so their joins never run along your line of sight. */
const TURN = [Math.cos(0.54), Math.sin(0.54)] as const;

/** Where a point on the land falls on a surface's tile. */
export const tileAt = (x: number, z: number, tile: [number, number]): [number, number] => [(x * TURN[0] - z * TURN[1]) / tile[0], (-x * TURN[1] - z * TURN[0]) / tile[1]];

/** What a surface's own record says: the size of a tile, m, and its colour seen from far off, as light sent back. */
export const record = async (id: string, content: string) => (await (await fetch(`${content}/materials/${id}/material.json`)).json()) as { tile_m: [number, number]; average: [number, number, number] };

/** One of our own tiling surfaces from assets/materials, at its true size. */
export async function surface(id: string, content: string, scene: Scene): Promise<{ material: PBRMaterial; tile: [number, number] }> {
  const about = await record(id, content);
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

/** Lays the same picture over itself, turned and much larger, so a tile's own spots never line up into a pattern.
 * The large copy is taken blurred: sharp, its stones would show as leopard spots. */
export class Unrepeat extends MaterialPluginBase {
  private readonly strength: number;

  /** @param strength how much of the large pattern shows, 0 to 1. */
  constructor(material: PBRMaterial, strength = 0.75) {
    super(material, 'Unrepeat', 200, {}, false, false); // joined by hand: Babylon reads the shader code as it joins, and that needs the strength
    this.strength = strength;
    this._pluginManager._addPlugin(this);
    this._enable(true);
  }

  override getClassName(): string {
    return 'Unrepeat';
  }

  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_UPDATE_ALBEDO: `
        vec2 wideUV = mat2(0.79, 0.61, -0.61, 0.79) * vAlbedoUV * 0.113;
        vec3 wide = texture2D(albedoSampler, wideUV, 3.0).rgb / max(texture2DLodEXT(albedoSampler, wideUV, 12.0).rgb, vec3(0.01));
        surfaceAlbedo *= mix(vec3(1.0), clamp(wide * wide, 0.45, 1.7), ${this.strength.toFixed(2)});`,
    };
  }
}

/** Road paint: the road's own stones, coated white, with the coat gone from the tops of the stones where wheels run. */
export class Painted extends MaterialPluginBase {
  constructor(material: PBRMaterial) {
    super(material, 'Painted', 210, {}, true, true);
  }

  override getClassName(): string {
    return 'Painted';
  }

  override getCustomCode(shader: string): Record<string, string> | null {
    if (shader !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_UPDATE_ALBEDO: `
        vec3 meanStone = max(texture2DLodEXT(albedoSampler, vAlbedoUV, 12.0).rgb, vec3(0.01));
        float stone = dot(texture2D(albedoSampler, vAlbedoUV).rgb / meanStone, vec3(0.333));
        float patchy = dot(texture2D(albedoSampler, vAlbedoUV * 0.071).rgb / meanStone, vec3(0.333));
        float gone = smoothstep(1.12, 1.55, stone * 0.62 + patchy * 0.62);
        surfaceAlbedo = mix(vec3(0.70, 0.69, 0.655) * mix(1.0, stone, 0.22), surfaceAlbedo, clamp(gone, 0.0, 0.85));`,
    };
  }
}
