import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { Material } from '@babylonjs/core/Materials/material';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PhysicsMotionType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody';
import { PhysicsShapeContainer, PhysicsShapeConvexHull, type PhysicsShape } from '@babylonjs/core/Physics/v2/physicsShape';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0';
import { LAYER } from '../vehicles/play/layers';
import type { AssetEntry, Catalogue } from './catalogue';

interface Loaded {
  entry: AssetEntry;
  /** The near version, hidden; everything seen in the world is an instance of it. */
  master: Mesh;
  shape: PhysicsShape;
}

/** An asset standing in the world. */
export interface Placed {
  id: string;
  node: TransformNode;
  view: InstancedMesh;
  body: PhysicsBody;
}

/** Loads finished assets once each, then puts any number of copies in the world with detail levels and collision. */
export class AssetLibrary {
  private readonly loads = new Map<string, Promise<Loaded>>();

  constructor(
    private readonly scene: Scene,
    private readonly catalogue: Catalogue,
  ) {}

  /** Fetch an asset without showing it. Asking twice costs nothing. */
  load(id: string): Promise<Loaded> {
    let loading = this.loads.get(id);
    if (!loading) {
      loading = this.fetch(this.catalogue.get(id));
      this.loads.set(id, loading);
      loading.catch(() => this.loads.delete(id));
    }
    return loading;
  }

  /** Stand a copy at a point on the ground, turned `heading` degrees clockwise from facing south. */
  async place(id: string, at: Vector3, heading: number): Promise<Placed> {
    const { master, shape } = await this.load(id);
    const node = new TransformNode(id, this.scene);
    node.position.copyFrom(at);
    node.rotationQuaternion = Quaternion.RotationAxis(Vector3.UpReadOnly, (-heading * Math.PI) / 180);
    const view = master.createInstance(id);
    view.parent = node;
    view.receiveShadows = true;
    const body = new PhysicsBody(node, PhysicsMotionType.STATIC, false, this.scene);
    body.shape = shape;
    return { id, node, view, body };
  }

  private async fetch(entry: AssetEntry): Promise<Loaded> {
    const [levels, shape] = await Promise.all([Promise.all(entry.lods.map((file) => this.level(entry, file))), this.collision(entry)]);
    const master = levels[0]!;
    levels.slice(1).forEach((level, i) => master.addLODLevel(entry.switch_m[i]!, level));
    master.addLODLevel(entry.hide_m, null);
    return { entry, master, shape };
  }

  /** One detail level as a single hidden mesh at the world's origin. */
  private async level(entry: AssetEntry, file: string): Promise<Mesh> {
    const box = await LoadAssetContainerAsync(this.catalogue.url(entry, file), this.scene);
    const meshes = box.meshes.filter((m): m is Mesh => m.getTotalVertices() > 0);
    if (meshes.length !== 1) throw new Error(`${file} should hold one mesh and holds ${meshes.length}.`);
    box.addAllToScene();
    const mesh = meshes[0]!;
    const root = mesh.parent;
    mesh.setParent(null);
    root?.dispose();
    mesh.isVisible = false;
    mesh.receiveShadows = true;
    sharpen(mesh.material);
    return mesh;
  }

  /** The collision file as one shape made of plain convex lumps. */
  private async collision(entry: AssetEntry): Promise<PhysicsShape> {
    const box = await LoadAssetContainerAsync(this.catalogue.url(entry, entry.collision), this.scene);
    const lumps = box.meshes.filter((m): m is Mesh => m.getTotalVertices() > 0);
    if (lumps.length === 0) throw new Error(`${entry.collision} is empty.`);
    box.addAllToScene();
    const whole = new PhysicsShapeContainer(this.scene);
    for (const lump of lumps) {
      lump.computeWorldMatrix(true);
      lump.bakeCurrentTransformIntoVertices();
      const part = new PhysicsShapeConvexHull(lump, this.scene);
      part.filterMembershipMask = LAYER.thing;
      whole.addChild(part);
    }
    box.meshes.slice().forEach((m: AbstractMesh) => m.dispose());
    whole.filterMembershipMask = LAYER.thing;
    return whole;
  }
}

/** Keep textures clear at a low angle, which is how you see most things from a car. */
function sharpen(material: Material | null): void {
  for (const t of material?.getActiveTextures() ?? []) if (t instanceof Texture) t.anisotropicFilteringLevel = 8;
}
