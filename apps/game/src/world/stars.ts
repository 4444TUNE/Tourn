import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

const COUNT = 5200;
const FAR = 700;

/** A clear outback night: a few bright stars, thousands of faint ones, and the thick band of the Milky Way. Not a chart of the real sky. */
export function buildStars(scene: Scene): Mesh {
  let seed = 20261015;
  const random = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1013904223) >>> 0) / 4294967296;
  const band = new Vector3(0.62, 0.38, -0.68).normalize(); // square to the Milky Way
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  while (positions.length / 12 < COUNT) {
    const y = random();
    const a = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    const at = new Vector3(Math.cos(a) * flat, y, Math.sin(a) * flat);
    const milky = Math.exp(-((Vector3.Dot(at, band) / 0.16) ** 2));
    if (random() > 0.22 + 0.78 * milky) continue;
    const bright = Math.min(1, 0.05 / (random() + 0.012) ** 0.75) * Math.min(1, y / 0.12 + 0.1);
    const size = 0.42 + 0.75 * bright;
    const side = Vector3.Cross(at, Math.abs(y) > 0.99 ? Vector3.RightReadOnly : Vector3.UpReadOnly).normalize().scale(size);
    const up = Vector3.Cross(side, at).normalize().scale(size);
    const warm = random();
    const first = positions.length / 3;
    for (const [u, v] of [[-1, 0], [0, -1], [1, 0], [0, 1]] as const) {
      positions.push(at.x * FAR + side.x * u + up.x * v, at.y * FAR + side.y * u + up.y * v, at.z * FAR + side.z * u + up.z * v);
      colors.push(bright * (0.82 + 0.18 * warm), bright * 0.9, bright * (1 - 0.22 * warm), 1);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const stars = new Mesh('stars', scene);
  const data = new VertexData();
  Object.assign(data, { positions, colors, indices });
  data.applyToMesh(stars);
  const paint = new StandardMaterial('stars', scene);
  paint.disableLighting = true;
  paint.emissiveColor = Color3.White();
  paint.backFaceCulling = false;
  paint.alphaMode = 1; // added to the sky behind
  paint.alpha = 0.999;
  paint.transparencyMode = Material.MATERIAL_ALPHABLEND;
  stars.material = paint;
  stars.infiniteDistance = true;
  stars.applyFog = false;
  stars.isPickable = false;
  return stars;
}
