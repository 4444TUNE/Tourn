/** Plain shapes gathered into one mesh, each coloured by a square of a small palette, so a whole frame is one draw. */
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

type P = [number, number, number];

export class Shapes {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  private readonly ind: number[] = [];

  /**
   * @param squares how many colours the palette holds.
   * @param fine longest piece of bar in metres before it gets another ring, so a long tube can bend in the middle. 0 for never.
   */
  constructor(private readonly squares: number, private readonly fine = 0) {}

  private vertex(p: P, n: P, c: number): number { this.pos.push(...p); this.nor.push(...n); this.uv.push((c + 0.5) / this.squares, 0.5); return this.pos.length / 3 - 1; }

  /** A round bar through points, with rounded joints. */
  bar(c: number, r: number, points: P[], sides = 10): this {
    for (let i = 0; i + 1 < points.length; i++) {
      const a = Vector3.FromArray(points[i]!), b = Vector3.FromArray(points[i + 1]!), d = b.subtract(a), len = d.length(); if (len < 1e-5) continue;
      const n = this.fine > 0 ? Math.max(1, Math.ceil(len / this.fine)) : 1;
      this.lathe(c, a, d.scale(1 / len), Array.from({ length: n + 1 }, (_, k): [number, number] => [(len * k) / n, r]), sides, i === 0, i === points.length - 2);
      if (i > 0) this.ball(c, r, points[i]!, sides);
    }
    return this;
  }

  /** A ring of [distance along, radius] pairs turned about an axis, with crisp corners. */
  lathe(c: number, at: Vector3, axis: Vector3, profile: [number, number][], sides = 24, capStart = true, capEnd = true): this {
    const side = Math.abs(axis.y) < 0.9 ? Vector3.Cross(Vector3.UpReadOnly, axis).normalize() : new Vector3(1, 0, 0), up = Vector3.Cross(axis, side).normalize();
    const point = (d: number, r: number, k: number): P => { const a = (k / sides) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; return [at.x + axis.x * d + side.x * x + up.x * y, at.y + axis.y * d + side.y * x + up.y * y, at.z + axis.z * d + side.z * x + up.z * y]; };
    for (let i = 0; i + 1 < profile.length; i++) {
      const [d0, r0] = profile[i]!, [d1, r1] = profile[i + 1]!, l = Math.hypot(d1 - d0, r1 - r0) || 1, na = -(r1 - r0) / l, nr = (d1 - d0) / l, first = this.pos.length / 3;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2, x = Math.cos(a) * nr, y = Math.sin(a) * nr, n: P = [axis.x * na + side.x * x + up.x * y, axis.y * na + side.y * x + up.y * y, axis.z * na + side.z * x + up.z * y];
        this.vertex(point(d0, r0, k), n, c); this.vertex(point(d1, r1, k), n, c);
      }
      for (let k = 0; k < sides; k++) { const a = first + k * 2; this.ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const cap = ([d, r]: [number, number], way: number) => {
      const n: P = [axis.x * way, axis.y * way, axis.z * way], m = this.vertex(point(d, 0, 0), n, c), first = this.pos.length / 3;
      for (let k = 0; k <= sides; k++) this.vertex(point(d, r, k), n, c);
      for (let k = 0; k < sides; k++) way > 0 ? this.ind.push(m, first + k, first + k + 1) : this.ind.push(m, first + k + 1, first + k);
    };
    if (capStart && profile[0]![1] > 0) cap(profile[0]!, -1);
    if (capEnd && profile[profile.length - 1]![1] > 0) cap(profile[profile.length - 1]!, 1);
    return this;
  }

  ball(c: number, r: number, [x, y, z]: P, sides = 10): this {
    const rows = Math.max(4, sides >> 1), first = this.pos.length / 3;
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= sides; k++) { const a = (j / rows) * Math.PI, b = (k / sides) * Math.PI * 2, n: P = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; this.vertex([x + n[0] * r, y + n[1] * r, z + n[2] * r], n, c); }
    for (let j = 0; j < rows; j++) for (let k = 0; k < sides; k++) { const a = first + j * (sides + 1) + k, b = a + sides + 1; this.ind.push(a, a + 1, b, a + 1, b + 1, b); }
    return this;
  }

  /** A box with its edges taken off, so they catch the light. `turn` is about x, y, z in radians. */
  box(c: number, [x, y, z]: P, [w, h, d]: P, bevel = 0.012, turn: P = [0, 0, 0]): this {
    const b = Math.min(bevel, w * 0.3, h * 0.3, d * 0.3), q = Quaternion.FromEulerAngles(...turn), m = Matrix.Compose(Vector3.One(), q, new Vector3(x, y, z)), half: P = [w / 2, h / 2, d / 2];
    const put = (p: P, n: P) => { const a = Vector3.TransformCoordinates(Vector3.FromArray(p), m), e = Vector3.TransformNormal(Vector3.FromArray(n), m).normalize(); return this.vertex([a.x, a.y, a.z], [e.x, e.y, e.z], c); };
    const quad = (pts: P[], n: P) => {
      const [i0, i1, i2, i3] = pts.map((p) => put(p, n)) as [number, number, number, number], u = Vector3.FromArray(pts[1]!).subtract(Vector3.FromArray(pts[0]!)), v = Vector3.FromArray(pts[2]!).subtract(Vector3.FromArray(pts[0]!));
      if (Vector3.Dot(Vector3.Cross(u, v), Vector3.FromArray(n)) > 0) this.ind.push(i0, i1, i2, i0, i2, i3); else this.ind.push(i0, i2, i1, i0, i3, i2);
    };
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, n: P = [0, 0, 0]; n[ax] = s;
      quad(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => { const p: P = [0, 0, 0]; p[ax] = s * half[ax]!; p[u] = i * (half[u]! - b); p[v] = j * (half[v]! - b); return p; }), n);
      for (const t of [-1, 1]) { // the edge between this face and the next one round
        const e: P = [0, 0, 0]; e[ax] = s; e[u] = t;
        const at = (k: number, over: boolean): P => { const p: P = [0, 0, 0]; p[v] = k * (half[v]! - b); p[ax] = s * (half[ax]! - (over ? b : 0)); p[u] = t * (half[u]! - (over ? 0 : b)); return p; };
        quad([at(-1, false), at(1, false), at(1, true), at(-1, true)], e);
      }
    }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
      const n: P = [i, j, k], a: P = [i * half[0], j * (half[1] - b), k * (half[2] - b)], e: P = [i * (half[0] - b), j * half[1], k * (half[2] - b)], f: P = [i * (half[0] - b), j * (half[1] - b), k * half[2]], ids = [put(a, n), put(e, n), put(f, n)] as const;
      if (i * j * k > 0) this.ind.push(ids[0], ids[1], ids[2]); else this.ind.push(ids[0], ids[2], ids[1]);
    }
    return this;
  }

  /** A curved sheet over a wheel: `from` and `to` in radians, 0 forward and a quarter turn at the top. */
  guard(c: number, [x, y, z]: P, r: number, width: number, from: number, to: number, thick = 0.012): this {
    const n = 14;
    for (const [rr, out] of [[r, -1], [r + thick, 1]] as const) {
      const first = this.pos.length / 3;
      for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n, no: P = [0, Math.sin(a) * out, Math.cos(a) * out]; for (const s of [-1, 1]) this.vertex([x + (s * width) / 2, y + Math.sin(a) * rr, z + Math.cos(a) * rr], no, c); }
      for (let i = 0; i < n; i++) { const a = first + i * 2; if (out > 0) this.ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else this.ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    for (const s of [-1, 1]) { // the rolled edge
      const first = this.pos.length / 3;
      for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; for (const rr of [r, r + thick]) this.vertex([x + (s * width) / 2, y + Math.sin(a) * rr, z + Math.cos(a) * rr], [s, 0, 0], c); }
      for (let i = 0; i < n; i++) { const a = first + i * 2; if (s > 0) this.ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else this.ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    return this;
  }

  /** Everything so far as one mesh. @param bends whether its shape can be changed later. */
  mesh(name: string, scene: Scene, bends = false): Mesh {
    const d = new VertexData(), m = new Mesh(name, scene); d.positions = this.pos; d.normals = this.nor; d.uvs = this.uv; d.indices = this.ind; d.applyToMesh(m, bends); m.receiveShadows = true; m.isPickable = false; return m;
  }
}
