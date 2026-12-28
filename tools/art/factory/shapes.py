"""Reusable modelling: the parts most things are made of. Metres, standing on z = 0, facing -Y."""
import math

import bpy  # first: the other Blender modules only exist once this has loaded
import bmesh
from mathutils import Matrix, Vector, noise

from .core import FONT
from .mesh import open_out, round_edges, solid


def rounded_outline(points, radius, steps):
    """A 2D outline with its corners rounded to radius."""
    out, n = [], len(points)
    for i in range(n):
        p, a, b = Vector(points[i]), Vector(points[i - 1]), Vector(points[(i + 1) % n])
        u, v = (a - p).normalized(), (b - p).normalized()
        half = math.acos(max(-1, min(1, u.dot(v)))) / 2
        if steps < 1 or radius <= 0:
            out.append(p)
            continue
        c = p + (u + v).normalized() * (radius / math.sin(half))
        s, e = p + u * (radius / math.tan(half)) - c, p + v * (radius / math.tan(half)) - c
        a0, sweep = math.atan2(s.y, s.x), s.angle_signed(e)
        for k in range(steps + 1):
            t = a0 - sweep * k / steps
            out.append(c + Vector((math.cos(t), math.sin(t))) * radius)
    return out


def plate(name, outline, thick, mat, y=0.0, edge=0.0, steps=0):
    """A flat sheet cut to an (x, z) outline, its front face at y, thickness running back (+Y)."""
    bm = bmesh.new()
    front = [bm.verts.new((p[0], y, p[1])) for p in outline]
    back = [bm.verts.new((p[0], y + thick, p[1])) for p in outline]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    for i in range(len(front)):
        j = (i + 1) % len(front)
        bm.faces.new((front[i], back[i], back[j], front[j]))
        if i % max(1, len(front) // 4) == 0:               # cut the thin rim into strips so it packs tightly
            bm.edges.get((front[i], back[i])).seam = True
    if steps:
        rim = [e for e in bm.edges if (e.verts[0] in front) == (e.verts[1] in front)]
        open_out(bm, bmesh.ops.bevel(bm, geom=rim, offset=edge, segments=steps, profile=0.5, affect="EDGES", clamp_overlap=True)["faces"])
    return solid(name, bm, mat)


def box(name, size, at, mat, edge=0.0, steps=0):
    """A box centred at `at`, with rounded edges."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=size)
    round_edges(bm, edge, steps)
    bmesh.ops.translate(bm, verts=bm.verts, vec=at)
    return solid(name, bm, mat)


def rib(name, size, at, mat, lean=1.1):
    """A low ridge pressed or drawn out of a sheet: sloped sides, and no underside, because the sheet is there. `size` is its foot along x and y and its height, which may be negative
    for a rib that hangs down; `at` is the middle of its foot. `lean` is how far each side runs in for its height: under .7 the edges count as knife-sharp."""
    (sx, sy, h), (x, y, z), run = size, at, abs(size[2]) * lean
    low = [(-sx / 2, -sy / 2), (sx / 2, -sy / 2), (sx / 2, sy / 2), (-sx / 2, sy / 2)]
    top = [(math.copysign(max(abs(a) - run, .0002), a), math.copysign(max(abs(b) - run, .0002), b)) for a, b in low]
    bm = bmesh.new()
    a, b = [bm.verts.new((x + p, y + q, z)) for p, q in low], [bm.verts.new((x + p, y + q, z + h)) for p, q in top]
    for f in [b] + [[a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]] for i in range(4)]:
        bm.faces.new(f)
    o = solid(name, bm, mat)
    if sum(p.normal.z * p.area for p in o.data.polygons) * h < 0:       # with no underside to go by, which way is out has to be said
        o.data.flip_normals()
    return o


def lathe(name, profile, seg, mat, axis="Z", at=(0, 0, 0), smooth=35, cuts=(), splits=1):
    """Spin a profile of (radius, height) pairs. A zero radius closes the end. `cuts` marks texture seams at those profile rows; `splits` cuts each band
    into that many lengths, because long arcs pack badly."""
    bm = bmesh.new()
    rings = []
    for r, h in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, h))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), h)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            f = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            f = [v for k, v in enumerate(f) if v not in f[:k]]
            if len(f) > 2:
                bm.faces.new(f)
    for k in cuts:
        for i in range(seg):
            bm.edges.get((rings[k][i], rings[k][(i + 1) % seg])).seam = True
    for a, b in zip(rings, rings[1:]):
        for i in {round(seg * j / splits) % seg for j in range(splits)} if len(a) > 1 and len(b) > 1 else ():
            bm.edges.get((a[i], b[i])).seam = True
    turn = {"Z": Matrix(), "Y": Matrix.Rotation(math.radians(90), 4, "X"), "X": Matrix.Rotation(math.radians(90), 4, "Y")}[axis]
    bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ turn, verts=bm.verts)
    return solid(name, bm, mat, smooth)


def tube(name, outline, rows, mat, cuts=()):
    """A hollow post or rail: a closed (x, y) outline stood up through the heights in `rows`. Open at both ends, so cap it or bury it."""
    bm = bmesh.new()
    rings = [[bm.verts.new((p[0], p[1], z)) for p in outline] for z in rows]
    n = len(outline)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        bm.edges.get((a[0], b[0])).seam = True
    for k in cuts:
        for i in range(n):
            bm.edges.get((rings[k][i], rings[k][(i + 1) % n])).seam = True
    return solid(name, bm, mat)


def bolt(at, size, mat, detail, toward=-1):
    """A hex bolt head and washer on a face that looks along Y. size is the thread diameter."""
    y = lambda d: at[1] + toward * d
    s, parts = size, []
    hexa = [(0.90 * s * math.cos(math.pi / 3 * k + 0.3), 0.90 * s * math.sin(math.pi / 3 * k + 0.3)) for k in range(6)]
    if detail in ("hi", 0):
        n = 32 if detail == "hi" else 10
        parts.append(lathe("washer", [(1.15 * s, 0), (1.15 * s, 0.16 * s), (1.08 * s, 0.22 * s), (0, 0.22 * s)], n, mat, "Y" if toward < 0 else "Y", (0, 0, 0)))
        if toward > 0:
            parts[-1].data.transform(Matrix.Scale(-1, 4, (0, 1, 0)))
            parts[-1].data.flip_normals()
        parts[-1].data.transform(Matrix.Translation(at))
    p = plate("bolt", [(at[0] + a, at[2] + b) for a, b in hexa], 0.62 * s, mat, min(y(0.2 * s), y(0.82 * s)),
              0.10 * s, {"hi": 3, 0: 1}.get(detail, 0))
    return parts + [p]


def drawn(name, points, thick, mat, y, detail=12, closed=True):
    """A flat symbol from hand-placed points, joined by a smooth curve. Points with a third value True are sharp corners."""
    pts, n, out = [Vector(p[:2]) for p in points], len(points), []
    sharp = [len(p) > 2 and p[2] for p in points]
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        m1 = (p2 - p1) if sharp[i] else (p2 - p0) / 2
        m2 = (p2 - p1) if sharp[(i + 1) % n] else (p3 - p1) / 2
        for k in range(detail):
            t = k / detail
            out.append((2 * t**3 - 3 * t**2 + 1) * p1 + (t**3 - 2 * t**2 + t) * m1 + (-2 * t**3 + 3 * t**2) * p2 + (t**3 - t**2) * m2)
    return plate(name, out, thick, mat, y)


def _capital(font):
    """How tall a capital H comes out at size 1. Blender sizes each font by its own rules, so it is measured rather than assumed."""
    cu = bpy.data.curves.new("H", "FONT")
    cu.font, cu.body, cu.size = font, "H", 1.0
    o = bpy.data.objects.new("H", cu)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    tall = max(v.co.y for v in me.vertices) - min(v.co.y for v in me.vertices)
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    return tall


def words(text, height, at, thick, mat, spacing=1.0, hand=0.0, bold=0.0):
    """Lettering in the road-sign face, `height` metres tall in capitals, centred at (x, y, z) and facing -Y.

    hand above 0 makes it look brushed on by a person: about that many metres of wander in the strokes and baseline.
    bold: metres the strokes grow on every side, or shrink when it is under 0.
    """
    cu = bpy.data.curves.new("words", "FONT")
    cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    cu.body, cu.align_x, cu.align_y, cu.space_character = text, "CENTER", "CENTER", spacing
    cu.size, cu.extrude, cu.resolution_u = height / _capital(cu.font), thick / 2, 6
    cu.offset = bold
    o = bpy.data.objects.new("words", cu)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    if hand:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        for _ in range(4):
            long = [e for e in bm.edges if e.calc_length() > height / 14]
            if long:
                bmesh.ops.subdivide_edges(bm, edges=long, cuts=1)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        for v in bm.verts:
            x, y = v.co.x, v.co.y
            for reach, much in ((height * 0.9, 1.0), (height * 0.16, 0.40), (height * 0.05, 0.16)):
                v.co.x += hand * much * noise.noise((x / reach, y / reach, 3.1))
                v.co.y += hand * much * noise.noise((x / reach, y / reach, 8.7))
        bm.to_mesh(me)
        bm.free()
    me.transform(Matrix.Translation(at) @ Matrix.Rotation(math.radians(90), 4, "X"))
    me.materials.clear()
    me.materials.append(mat)
    o = bpy.data.objects.new("words", me)
    bpy.context.scene.collection.objects.link(o)
    return o


def ring(name, outer, inner, thick, mat, y=0.0):
    """The flat border between two (x, z) outlines with the same number of points, front face at y."""
    bm = bmesh.new()
    a, b = ([[bm.verts.new((p[0], y + d, p[1])) for p in pts] for d in (0, thick)] for pts in (outer, inner))
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        for q in ((a[0][i], a[0][j], b[0][j], b[0][i]), (a[1][i], b[1][i], b[1][j], a[1][j]), (a[0][i], a[1][i], a[1][j], a[0][j]), (b[0][i], b[0][j], b[1][j], b[1][i])):
            bm.faces.new(q)
    return solid(name, bm, mat)


def _frames(path, closed):
    """A direction and a steady sideways axis at each point of a path, turning as little as possible along the way."""
    p, n = [Vector(q) for q in path], len(path)
    go = [((p[(i + 1) % n] if closed or i + 1 < n else p[i]) - (p[i - 1] if closed or i else p[i])).normalized() for i in range(n)]
    side = go[0].cross(Vector((0, 0, 1)) if abs(go[0].z) < 0.9 else Vector((0, 1, 0))).normalized()
    out = []
    for i, t in enumerate(go):
        if i:
            side = go[i - 1].rotation_difference(t) @ side
        side = (side - t * side.dot(t)).normalized()
        out.append((p[i], side, t.cross(side) * -1))
    return out


def sweep(name, profile, path, mat, closed=False, cut=6, smooth=35):
    """Push a closed (across, up) profile along a path of points: rails, pipes, handles, straps, seals. Seams every `cut` points."""
    bm = bmesh.new()
    rings = [[bm.verts.new(at + side * u + up * v) for u, v in profile] for at, side, up in _frames(path, closed)]
    n, m = len(rings), len(profile)
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for j in range(m):
            bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
        bm.edges.get((a[0], b[0])).seam = True
        if i % cut == 0:
            for j in range(m):
                bm.edges.get((a[j], a[(j + 1) % m])).seam = True
    if not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    return solid(name, bm, mat, smooth)


def loft(name, sections, mat, caps=True, smooth=35):
    """Skin a run of cross-sections, each a list of the same number of (x, y, z) points: hulls, bodies, fuel tanks, mudguards."""
    if len({len(s) for s in sections}) != 1:
        raise ValueError("every section of '%s' needs the same number of points" % name)
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in s] for s in sections]
    m = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for j in range(m):
            bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
        bm.edges.get((a[0], b[0])).seam = True
    if caps:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    return solid(name, bm, mat, smooth)
