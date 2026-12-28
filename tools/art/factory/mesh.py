"""Procedural mesh tools: closing, rounding, joining, copying, denting and measuring shapes."""
import collections
import math

import bpy  # first: the other Blender modules only exist once this has loaded
import bmesh
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree


def solid(name, bm, mat, smooth=35):
    """Close a bmesh into an object, with smooth shading broken only at real corners."""
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        me.materials.append(mat)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(smooth))
    return o


def round_edges(bm, radius, steps, angle=40):
    """Round every edge sharper than angle. Nothing man-made leaves the kit with a knife edge."""
    if steps and radius:
        edges = [e for e in bm.edges if len(e.link_faces) == 2 and math.degrees(e.calc_face_angle(0)) > angle]
        open_out(bm, bmesh.ops.bevel(bm, geom=edges, offset=radius, segments=steps, profile=0.5, affect="EDGES", clamp_overlap=True)["faces"])


def open_out(bm, rounded):
    """Mark texture seams round rounded edges, or the faces either side stay one closed skin that cannot be laid flat.

    Each strip of a rounded edge goes with the biggest flat face it can reach first; a seam runs wherever two of those meet.
    """
    rounded = set(rounded)
    owner = {f: f for f in bm.faces if f not in rounded and any(g in rounded for e in f.edges for g in e.link_faces)}
    todo = collections.deque(sorted(owner, key=lambda f: -f.calc_area()))
    while todo:
        f = todo.popleft()
        for e in f.edges:
            for g in e.link_faces:
                if g in rounded and g not in owner:
                    owner[g] = owner[f]
                    todo.append(g)
    for f in rounded:
        for e in f.edges:
            if any(owner.get(g) is not owner.get(f) for g in e.link_faces):
                e.seam = True


def join(parts, name):
    """Make one object of many."""
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    return o


def split(o):
    """Cut every face into triangles, so the bake, the export and the game all agree on how a flat face is divided."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3], quad_method="BEAUTY", ngon_method="BEAUTY")
    bm.to_mesh(o.data)
    bm.free()
    return o


def triangles(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def mesh(name, verts, faces, mat, tone=None, smooth=True):
    """A mesh straight from arrays. All faces have the same number of corners."""
    me, n = bpy.data.meshes.new(name), faces.shape[1]
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.astype(np.float32).ravel())
    me.loops.add(faces.size)
    me.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set("loop_start", np.arange(0, faces.size, n, dtype=np.int32))
    if tone is not None:
        me.attributes.new("tone", "FLOAT", "POINT").data.foreach_set("value", tone.astype(np.float32))
    me.update(calc_edges=True)
    me.validate()
    if smooth:
        me.shade_smooth()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def field(shape, slope, rng):
    """A height map that repeats: random waves, long ones taller. Mean 0, spread 1."""
    fy, fx = np.meshgrid(np.fft.fftfreq(shape[0]) * shape[0], np.fft.fftfreq(shape[1]) * shape[1], indexing="ij")
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal(shape)) * f ** (-slope)).real
    a -= a.mean()
    return a / a.std()


def sheet(name, size, z, mat, tone=None):
    """A height map as a surface, running a little past the tile on every side."""
    ny, nx = z.shape
    b = 6
    iy, ix = np.arange(-b, ny + b + 1), np.arange(-b, nx + b + 1)
    zz = z[np.ix_(iy % ny, ix % nx)]
    x, y = np.meshgrid(ix * size[0] / nx, iy * size[1] / ny)
    w, h = len(ix), len(iy)
    a = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)).ravel()
    return mesh(name, np.stack([x, y, zz], -1).reshape(-1, 3), np.stack([a, a + 1, a + w + 1, a + w], -1), mat,
                None if tone is None else tone[np.ix_(iy % ny, ix % nx)].ravel())


def pieces(name, size, protos, which, move, tone, mat, reach, smooth=True):
    """Many copies of a few shapes. Any copy that crosses an edge is repeated on the far side. move is (n, 3, 4)."""
    all_v, all_f, all_t, base = [], [], [], 0
    for p, (v, f) in enumerate(protos):
        i = np.flatnonzero(which == p)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                m = move[i].copy()
                m[:, 0, 3] += dx * size[0]
                m[:, 1, 3] += dy * size[1]
                near = (m[:, 0, 3] > -reach) & (m[:, 0, 3] < size[0] + reach) & (m[:, 1, 3] > -reach) & (m[:, 1, 3] < size[1] + reach)
                if not near.any():
                    continue
                m, t = m[near], tone[i][near]
                q = np.einsum("nij,vj->nvi", m[:, :, :3], v) + m[:, None, :, 3]
                all_v.append(q.reshape(-1, 3))
                all_f.append((f[None] + np.arange(len(m))[:, None, None] * len(v) + base).reshape(-1, f.shape[1]))
                all_t.append(np.repeat(t, len(v)))
                base += len(m) * len(v)
    return mesh(name, np.vstack(all_v), np.vstack(all_f), mat, np.concatenate(all_t), smooth)


def stones(rng, n=14, flat=0.7):
    """A few broken-stone shapes: a ball cut by random planes."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    d = np.array([v.co for v in bm.verts])
    f = np.array([[v.index for v in t.verts] for t in bm.faces])
    bm.free()
    out = []
    for _ in range(n):
        nrm = rng.standard_normal((11, 3))
        nrm /= np.linalg.norm(nrm, axis=1)[:, None]
        r = (rng.uniform(0.62, 0.95, 11) / np.maximum(d @ nrm.T, 0.05)).min(1)
        out.append((d * np.minimum(r, 1.0)[:, None] * [1, rng.uniform(.75, 1), flat], f))
    return out


def turned(rng, n, at, scale, tilt=0.5):
    """Random turns, sizes and places as (n, 3, 4)."""
    a, b, c = rng.uniform(0, 2 * np.pi, n), rng.normal(0, tilt, n), rng.normal(0, tilt, n)
    z = np.zeros(n)
    o = z + 1
    rz = np.stack([np.cos(a), -np.sin(a), z, np.sin(a), np.cos(a), z, z, z, o], -1).reshape(-1, 3, 3)
    rx = np.stack([o, z, z, z, np.cos(b), -np.sin(b), z, np.sin(b), np.cos(b)], -1).reshape(-1, 3, 3)
    ry = np.stack([np.cos(c), z, np.sin(c), z, o, z, -np.sin(c), z, np.cos(c)], -1).reshape(-1, 3, 3)
    return np.concatenate([(rz @ rx @ ry) * np.asarray(scale).reshape(-1, 1, 1), at[:, :, None]], -1)


def copies(o, places, name=None):
    """One object made of many copies of `o`, one for each matrix in `places`. The original is used up."""
    bm, src = bmesh.new(), o.data
    for m in places:
        one = src.copy()
        one.transform(m)
        if m.determinant() < 0:
            one.flip_normals()
        bm.from_mesh(one)
        bpy.data.meshes.remove(one)
    me = bpy.data.meshes.new(name or o.name)
    for mat in src.materials:
        me.materials.append(mat)
    bm.to_mesh(me)
    bm.free()
    o.data = me
    o.name = me.name = name or o.name
    return o


def mirrored(o, axis="X"):
    """The object and its reflection across x, y or z = 0, facing the right way out."""
    flip = Matrix.Diagonal([-1 if a == axis else 1 for a in "XYZ"] + [1])
    return copies(o, [Matrix(), flip])


def dents(o, marks):
    """Knocks in sheet metal: each mark is (centre, radius, push), and points inside the radius move by `push`, softly at its rim."""
    for v in o.data.vertices:
        for at, radius, push in marks:
            d = (v.co - Vector(at)).length / radius
            if d < 1:
                v.co += Vector(push) * (1 - d * d) ** 2
    o.data.update()
    return o


def roughen(o, size, depth, seed=0, stretch=(1, 1, 1)):
    """Uneven a surface by up to `depth`, with lumps about `size` across. Same seed, same lumps. Stretch follows timber grain."""
    for v, n in [(v, v.normal.copy()) for v in o.data.vertices]:
        p = Vector((v.co[i] / (size * stretch[i]) for i in range(3))) + Vector((seed * 7.3, seed * 3.1, seed * 1.7))
        v.co += n * depth * noise.fractal(p, 0.9, 2.1, 4)
    o.data.update()
    return o


def backs(objects, inside=(), around=None, rays=6000, floor=.25, see_through=("glass",), hidden=()):
    """Which parts a viewer would look straight through, because the first face they meet is turned away: {part/material: (share of the view, where, on average)}.

    The game does not draw the backs of faces, so a trim built the wrong way round is a hole, though every picture that draws both sides looks right. `inside` lists points to look out from in every
    direction. `around` = (middle, distance) looks in from all round instead, from no lower than `floor`. A clear material is looked through. Materials named in `hidden` should not be
    in view at all: a chassis rail coming up through the load floor is listed too, whichever way it faces.
    """
    points, faces, owner, clear = [], [], [], []
    for o in objects:
        first = len(points)
        points += [o.matrix_world @ v.co for v in o.data.vertices]
        names = [(m.name if m else "").split(".")[0] for m in o.data.materials] or [""]
        o.data.calc_loop_triangles()
        for f in o.data.loop_triangles:
            faces.append([first + i for i in f.vertices])
            owner.append("%s/%s" % (o.name.split(".")[0], names[min(f.material_index, len(names) - 1)]))
            clear.append(any(names[min(f.material_index, len(names) - 1)].endswith(c) for c in see_through))
    tree = BVHTree.FromPolygons(points, faces, all_triangles=True)
    turn, views = math.pi * (3 - math.sqrt(5)), []
    ball = [Vector((math.sqrt(1 - z * z) * math.cos(turn * i), math.sqrt(1 - z * z) * math.sin(turn * i), z)) for i, z in ((i, 1 - (2 * i + 1) / rays) for i in range(rays))]
    for eye in inside:
        views.append([(Vector(eye), d) for d in ball])
    if around:
        middle, away = Vector(around[0]), around[1]
        size = [max(abs((p - middle)[a]) for p in points) for a in range(3)]
        spots = [middle + Vector(d) * away for d in ball[: rays * 2 // 3: max(1, rays // 60)]]
        for spot in (s for s in spots if s.z > floor):
            aims = [middle + Vector((d.x * size[0], d.y * size[1], d.z * size[2])) * (.2 + .8 * ((i * .618) % 1)) for i, d in enumerate(ball[::4])]
            views.append([(spot, (a - spot).normalized()) for a in aims])
    seen, total = {}, 0
    for view in views:
        for at, way in view:
            total += 1
            for _ in range(6):
                hit, normal, i, far = tree.ray_cast(at, way)
                if i is None:
                    break
                if clear[i]:
                    at = hit + way * 1e-4
                    continue
                if normal.dot(way) > 1e-3 or owner[i].split("/")[1] in hidden:
                    n, p = seen.get(owner[i], (0, Vector()))
                    seen[owner[i]] = (n + 1, p + hit)
                break
    return {n: (c / max(1, total), tuple(round(x / c, 3) for x in p)) for n, (c, p) in sorted(seen.items(), key=lambda q: -q[1][0])}


def faults(o):
    """What is wrong with a mesh: loose points, faces with no area, open edges, and shells that are inside out."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    out = {"loose": sum(not v.link_faces for v in bm.verts), "empty": sum(f.calc_area() < 1e-10 for f in bm.faces),
           "open": sum(len(e.link_faces) == 1 for e in bm.edges), "crowded": sum(len(e.link_faces) > 2 for e in bm.edges), "inside_out": 0}
    left = set(bm.faces)
    while left:
        shell, todo = set(), [left.pop()]
        while todo:
            f = todo.pop()
            shell.add(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g in left:
                        left.discard(g)
                        todo.append(g)
        if all(len(e.link_faces) == 2 for f in shell for e in f.edges):
            v = 0.0
            for f in shell:
                p = [x.co for x in f.verts]
                v += sum(p[0].dot(p[i].cross(p[i + 1])) for i in range(1, len(p) - 1))
            out["inside_out"] += v < 0
    bm.free()
    return out
