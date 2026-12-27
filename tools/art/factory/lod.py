"""Detail levels. Each one is built on purpose: a recipe's build(0), build(1), build(2) drop bolts, then trim, then roundness.

reduce() is the exception, for rocks, ground and other lumpy natural shapes where nobody can tell which corner went.
"""
import bpy

from .mesh import triangles


def reduce(o, target, name=None):
    """A copy of a natural shape cut down to about `target` triangles. Never for anything man-made: it eats edges."""
    have = triangles(o)
    new = bpy.data.objects.new(name or o.name, o.data.copy())
    bpy.context.scene.collection.objects.link(new)
    m = new.modifiers.new("cut", "DECIMATE")
    m.ratio, m.use_collapse_triangulate = min(1.0, target / have), True
    new.data = bpy.data.meshes.new_from_object(new.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    new.modifiers.clear()
    return new


def drift(far, near):
    """How far a level's outline sits from the near one's, as a share of its size. The checker allows 3% then 8%."""
    box = lambda o: [f(v.co[i] for v in o.data.vertices) for f in (min, max) for i in range(3)]
    a, b = box(far), box(near)
    return max(abs(p - q) for p, q in zip(a, b)) / max(b[i + 3] - b[i] for i in range(3))


def budget(cls, std):
    """The triangle ceiling of each level a class needs."""
    return std["classes"][cls]["lod_tris"]
