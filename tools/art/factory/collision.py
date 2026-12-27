"""Collision shapes: a few plain, closed, convex lumps that the physics engine can use quickly. Never the visible mesh."""
import math

import bmesh
import bpy
from mathutils import Vector

from .core import standard
from .mesh import solid

LIMIT = standard()["rules"]["collision_tris_per_hull"]


def hull(name, points):
    """The tightest convex shape round some points or objects, kept under the triangle limit by using only the points that stick out most."""
    pts = []
    for p in points if isinstance(points, (list, tuple)) else [points]:
        pts += [p.matrix_world @ v.co for v in p.data.vertices] if isinstance(p, bpy.types.Object) else [Vector(p)]
    for most in (len(pts), 60, 48, 36, 24, 14):
        keep = pts
        if most < len(pts):                                  # the furthest point in each of `most` evenly spread directions
            turn = math.pi * (3 - math.sqrt(5))
            ways = [Vector((math.cos(turn * i) * math.sqrt(1 - z * z), math.sin(turn * i) * math.sqrt(1 - z * z), z)) for i in range(most) for z in [1 - 2 * (i + 0.5) / most]]
            keep = [max(pts, key=w.dot) for w in ways]
        bm = bmesh.new()
        for p in {tuple(round(c, 6) for c in q) for q in keep}:
            bm.verts.new(p)
        got = bmesh.ops.convex_hull(bm, input=bm.verts)
        bmesh.ops.delete(bm, geom=list({g for k in ("geom_interior", "geom_unused") for g in got[k] if isinstance(g, bmesh.types.BMVert)}), context="VERTS")
        bmesh.ops.triangulate(bm, faces=bm.faces)
        if len(bm.faces) <= LIMIT:
            return solid("col_" + name, bm, None)
        bm.free()
    raise ValueError("no simple shape for " + name)


def upright(name, radius, height, at=(0, 0, 0), sides=8):
    """A post or trunk: standing on `at`, with flats that just enclose the radius."""
    r = radius / math.cos(math.pi / sides)
    return hull(name, [(at[0] + r * math.cos(2 * math.pi * (i + .5) / sides), at[1] + r * math.sin(2 * math.pi * (i + .5) / sides), at[2] + z) for i in range(sides) for z in (0, height)])


def lying(name, radius, length, at, axis="Y", sides=12):
    """A drum, pipe or log on its side, centred on `at`."""
    r, out = radius / math.cos(math.pi / sides), []
    for i in range(sides):
        a, b = r * math.cos(2 * math.pi * (i + .5) / sides), r * math.sin(2 * math.pi * (i + .5) / sides)
        for s in (-length / 2, length / 2):
            out.append((at[0] + (a if axis == "Y" else s), at[1] + (s if axis == "Y" else a), at[2] + b))
    return hull(name, out)


def block(name, size, at):
    """A box centred on `at`."""
    return hull(name, [tuple(at[i] + s[i] * size[i] / 2 for i in range(3)) for s in ((x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1))])
