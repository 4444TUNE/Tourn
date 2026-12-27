/** Bends drawn bodywork to match the dents the simulation has recorded. Works on any mesh built in chassis axes. */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { dented, type Dent, type Point } from '../sim/damage';

/** m either side of a point to feel which way a bent sheet now faces. */
const FEEL = 0.004;

/**
 * The shape of a sheet after its dents. Always worked out from the shape it was built with, so mending it is exact.
 * @returns how many points moved.
 */
export function bend(wasAt: ArrayLike<number>, wasFacing: ArrayLike<number>, dents: readonly Dent[], at: Float32Array, facing: Float32Array): number {
  const p: Point = [0, 0, 0], a: Point = [0, 0, 0], b: Point = [0, 0, 0]; let moved = 0;
  for (let i = 0; i < wasAt.length; i += 3) {
    const x = wasAt[i]!, y = wasAt[i + 1]!, z = wasAt[i + 2]!, nx = wasFacing[i]!, ny = wasFacing[i + 1]!, nz = wasFacing[i + 2]!;
    if (!dented(x, y, z, dents, p)) { at[i] = x; at[i + 1] = y; at[i + 2] = z; facing[i] = nx; facing[i + 1] = ny; facing[i + 2] = nz; continue; }
    moved++; at[i] = p[0]; at[i + 1] = p[1]; at[i + 2] = p[2];
    // two directions lying in the sheet, and where they point once it is bent
    let ux = ny, uy = -nx, uz = 0; if (Math.abs(nz) > 0.9) { ux = 0; uy = nz; uz = -ny; }
    const l = Math.hypot(ux, uy, uz) || 1; ux = (ux / l) * FEEL; uy = (uy / l) * FEEL; uz = (uz / l) * FEEL;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    dented(x + ux, y + uy, z + uz, dents, a); dented(x + vx, y + vy, z + vz, dents, b);
    const ax = a[0] - p[0], ay = a[1] - p[1], az = a[2] - p[2], bx = b[0] - p[0], by = b[1] - p[1], bz = b[2] - p[2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, k = Math.hypot(cx, cy, cz);
    if (k < 1e-12) { facing[i] = nx; facing[i + 1] = ny; facing[i + 2] = nz; } else { facing[i] = cx / k; facing[i + 1] = cy / k; facing[i + 2] = cz / k; }
  }
  return moved;
}

/** The bendable meshes of one vehicle. They must have been made updatable. */
export class Panels {
  private readonly sheets: { mesh: Mesh; at: Float32Array; facing: Float32Array }[];

  constructor(meshes: Mesh[]) {
    this.sheets = meshes.map((mesh) => ({ mesh, at: Float32Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)!), facing: Float32Array.from(mesh.getVerticesData(VertexBuffer.NormalKind)!) }));
  }

  /** Bend everything to these dents. An empty list puts it back as built. */
  bend(dents: readonly Dent[]): void {
    for (const s of this.sheets) {
      const at = new Float32Array(s.at.length), facing = new Float32Array(s.at.length); bend(s.at, s.facing, dents, at, facing);
      s.mesh.updateVerticesData(VertexBuffer.PositionKind, at); s.mesh.updateVerticesData(VertexBuffer.NormalKind, facing);
    }
  }
}
