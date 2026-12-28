import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import type { GroundLight } from './bounce';
import { buildStars } from './stars';
import { ownGlint } from './glint';
import { exposureFor, hazeDensity, sunTravel, type SkyEntry, type TimeName } from './light';

/** Everything the world is lit by: one real sun, one real sky, and the haze between. */
export class Sky {
  readonly sun: DirectionalLight;
  readonly shadows: CascadedShadowGenerator;
  time: TimeName | null = null;
  private readonly dome: Mesh;
  private readonly stars: Mesh;
  private readonly paint: PBRMaterial;
  private readonly pictures = new Map<TimeName, Promise<HDRCubeTexture>>();

  constructor(
    private readonly scene: Scene,
    private readonly content: string,
    private readonly skies: Record<TimeName, SkyEntry>,
    visibilityKm: number,
  ) {
    ownGlint();
    this.sun = new DirectionalLight('sun', new Vector3(0, -1, 0), scene);
    this.shadows = new CascadedShadowGenerator(2048, this.sun);
    this.shadows.numCascades = 4;
    this.shadows.shadowMaxZ = 160;
    this.shadows.lambda = 0.95; // most of the detail goes close to the camera: at 0.88 the thin shadow under a rub strip came out in steps
    this.shadows.cascadeBlendPercentage = 0.08;
    this.shadows.stabilizeCascades = true;
    this.shadows.usePercentageCloserFiltering = true;
    this.shadows.bias = 0.002;
    this.shadows.normalBias = 0.012;

    this.paint = new PBRMaterial('sky', scene);
    this.paint.backFaceCulling = false;
    this.paint.microSurface = 1;
    this.paint.disableLighting = true;
    this.paint.albedoColor = Color3.Black();
    // A finely divided dome: the huge faces of a box get their depth wrong near the edge of the view and jump in front of the land.
    this.paint.disableDepthWrite = true;
    this.dome = CreateSphere('sky', { diameter: 1500, segments: 24 }, scene);
    this.dome.material = this.paint;
    this.dome.infiniteDistance = true;
    this.dome.isPickable = false;
    this.dome.applyFog = false;

    this.stars = buildStars(scene);
    this.stars.setEnabled(false);

    scene.fogMode = Scene.FOGMODE_EXP;
    scene.fogDensity = hazeDensity(visibilityKm);
  }

  /** Add something that throws a shadow. */
  casts(mesh: AbstractMesh): void {
    this.shadows.addShadowCaster(mesh, false);
  }

  /** Stop something throwing a shadow. */
  uncasts(mesh: AbstractMesh): void {
    this.shadows.removeShadowCaster(mesh, false);
  }

  /** How brightly fine dust in the air is lit now: a share of the sun and of the sky. */
  readonly airlight = new Color3(1, 1, 1);

  /** How much a lamp stands out: 1 on a clear night, a few hundredths under the noon sun. */
  dark = 0;

  /** Light coming back up off this map's own ground, where the map has one. */
  bounce: GroundLight | null = null;

  /** Change to one of the four set times. */
  async setTime(name: TimeName): Promise<void> {
    const sky = this.skies[name];
    const picture = await this.picture(name);
    const e = exposureFor(name, sky);
    this.bounce?.under(sky);
    this.sun.direction = Vector3.FromArray(sunTravel(sky));
    this.sun.diffuse = Color3.FromArray(sky.sun_color);
    this.sun.specular = sky.veiled ? Color3.Black() : this.sun.diffuse;
    this.sun.intensity = sky.sun_irradiance * e;
    this.scene.environmentTexture = picture;
    this.scene.environmentIntensity = e;
    this.scene.fogColor = Color3.FromArray(sky.horizon).scale(e);
    // lit from the side as much as from above, so a low sun makes dust glow
    this.sun.diffuse.scaleToRef((this.sun.intensity * 0.4) / Math.PI, this.airlight).addToRef(Color3.FromArray(sky.sky_on_ground).scale(e / Math.PI), this.airlight);
    const seen = picture.clone();
    seen.coordinatesMode = Texture.SKYBOX_MODE;
    this.paint.reflectionTexture?.dispose();
    this.paint.reflectionTexture = seen;
    this.stars.setEnabled(name === 'night');
    this.dark = Math.min(1, (e / 330) ** 0.35);
    this.time = name;
  }

  private picture(name: TimeName): Promise<HDRCubeTexture> {
    let loading = this.pictures.get(name);
    if (!loading) {
      loading = new Promise((done, fail) => {
        const url = `${this.content}/textures/skies/${this.skies[name].file}`;
        const t: HDRCubeTexture = new HDRCubeTexture(url, this.scene, 256, false, true, false, true, () => done(t), (message) => fail(new Error(`${url}: ${message ?? 'did not load'}`)));
      });
      this.pictures.set(name, loading);
    }
    return loading;
  }
}
