"""Geometry Nodes, built in code: jobs where Blender's node system beats writing the loop by hand.

Each tool builds a small node tree, runs it once and keeps the result as ordinary mesh, so nothing in an export depends on a modifier.
Socket names are for Blender 5.3; tests/unit/art/test_factory.py runs every tool here, so a version change that renames one is caught.
"""
import math

import bmesh
import bpy



class Tree:
    """A geometry node tree under construction."""

    def __init__(self, name):
        self.group = bpy.data.node_groups.new(name, "GeometryNodeTree")
        for way in ("INPUT", "OUTPUT"):
            self.group.interface.new_socket("Geometry", in_out=way, socket_type="NodeSocketGeometry")
        self.input = self.group.nodes.new("NodeGroupInput").outputs[0]
        self.end = self.group.nodes.new("NodeGroupOutput").inputs[0]

    def add(self, kind, inputs=None, **settings):
        """Add a node ("GeometryNode..." or "FunctionNode..."), set its options, then plug sockets or plain values into named inputs."""
        n = self.group.nodes.new(kind)
        for k, v in settings.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            s = next(x for x in n.inputs if x.name == k and x.enabled)
            if isinstance(v, bpy.types.NodeSocket):
                self.group.links.new(v, s)
            else:
                s.default_value = v
        return n

    def out(self, node, name=None):
        """An output of a node that is switched on, by name or the first one."""
        return next(x for x in node.outputs if x.enabled and name in (None, x.name))

    def run(self, on, end):
        """Run the tree on an object and return the real mesh it makes, as a new object. `on` is left as it was."""
        self.group.links.new(end, self.end)
        mod = on.modifiers.new("nodes", "NODES")
        mod.node_group = self.group
        made = bpy.data.meshes.new_from_object(on.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        on.modifiers.remove(mod)
        bpy.data.node_groups.remove(self.group)
        o = bpy.data.objects.new(on.name, made)
        bpy.context.scene.collection.objects.link(o)
        return o


def _paths(name, runs, closed):
    """Lists of points as bare edges, ready to become curves."""
    v, e = [], []
    for run in runs:
        a = len(v)
        v += [tuple(p) for p in run]
        e += [(a + i, a + i + 1) for i in range(len(run) - 1)] + ([(a + len(run) - 1, a)] if closed else [])
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, e, [])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def sagging(a, b, sag, steps=16):
    """Points between two fixings with the slack of a hanging wire; `sag` is the drop at the middle in metres."""
    return [tuple(a[i] + (b[i] - a[i]) * t - (4 * sag * t * (1 - t) if i == 2 else 0) for i in range(3)) for t in (k / steps for k in range(steps + 1))]


def wire(name, runs, radius, mat, sides=8, closed=False, cut=6):
    """Round wire, cable or pipe along each list of points. Texture seams run along it and across it every `cut` points."""
    path, t = _paths(name, runs, closed), Tree(name)
    curve = t.add("GeometryNodeMeshToCurve", {"Mesh": t.input})
    ring = t.add("GeometryNodeCurvePrimitiveCircle", {"Resolution": sides, "Radius": radius})
    flat = t.add("GeometryNodeTransform", {"Geometry": t.out(ring), "Rotation": (0, 0, math.pi / sides)})        # so a four-sided wire lies on a face, not an edge
    skin = t.add("GeometryNodeCurveToMesh", {"Curve": t.out(curve), "Profile Curve": t.out(flat), "Fill Caps": not closed})
    o = t.run(path, t.out(t.add("GeometryNodeSetMaterial", {"Geometry": t.out(skin), "Material": mat})))
    bpy.data.objects.remove(path)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for e in bm.edges:                                       # points come out ring by ring, `sides` to a ring
        a, b = sorted(v.index for v in e.verts)
        if a % sides == b % sides == 0 or a // sides == b // sides and (a // sides) % cut == 0:
            e.seam = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    o.data.shade_smooth()
    return o


def along(name, run, what, every, closed=False):
    """Copies of `what` spaced evenly along a list of points, its Z axis following the line: barbs, links, rivets, posts. `what` is kept."""
    path, t = _paths(name, [run], closed), Tree(name)
    curve = t.add("GeometryNodeMeshToCurve", {"Mesh": t.input})
    points = t.add("GeometryNodeCurveToPoints", {"Curve": t.out(curve), "Length": every}, mode="LENGTH")
    thing = t.add("GeometryNodeObjectInfo", {"Object": what, "As Instance": True})
    put = t.add("GeometryNodeInstanceOnPoints", {"Points": t.out(points, "Points"), "Instance": t.out(thing, "Geometry"), "Rotation": t.out(points, "Rotation")})
    o = t.run(path, t.out(t.add("GeometryNodeRealizeInstances", {"Geometry": t.out(put)})))
    bpy.data.objects.remove(path)
    return o


def scatter(name, on, what, per_m2, seed=1, size=(0.7, 1.3), upright=True, min_up=0.5):
    """Random copies of the objects in `what` over the parts of `on` that face up at least `min_up` (0 to 1): stones, tufts, litter.

    upright=True keeps them vertical like plants; False leans them with the ground like stones. The same seed gives the same result.
    """
    bag = bpy.data.collections.new(name + "_bag")
    for w in what:
        bag.objects.link(w)
    t = Tree(name)
    facing = t.add("ShaderNodeSeparateXYZ", {"Vector": t.out(t.add("GeometryNodeInputNormal"), "Normal")})
    flat = t.add("FunctionNodeCompare", {"A": t.out(facing, "Z"), "B": min_up}, operation="GREATER_THAN", data_type="FLOAT")
    spots = t.add("GeometryNodeDistributePointsOnFaces", {"Mesh": t.input, "Selection": t.out(flat), "Density": per_m2, "Seed": seed})
    turn = t.add("FunctionNodeAxisAngleToRotation", {"Axis": (0, 0, 1), "Angle": t.out(t.add("FunctionNodeRandomValue", {"Min": 0.0, "Max": 6.283185, "Seed": seed + 1}))})
    if not upright:
        turn = t.add("FunctionNodeRotateRotation", {"Rotation": t.out(spots, "Rotation"), "Rotate By": t.out(turn)}, rotation_space="LOCAL")
    big = t.add("FunctionNodeRandomValue", {"Min": size[0], "Max": size[1], "Seed": seed + 2})
    bagged = t.add("GeometryNodeCollectionInfo", {"Collection": bag, "Separate Children": True, "Reset Children": True})
    put = t.add("GeometryNodeInstanceOnPoints", {"Points": t.out(spots, "Points"), "Instance": t.out(bagged), "Pick Instance": True, "Rotation": t.out(turn), "Scale": t.out(big)})
    o = t.run(on, t.out(t.add("GeometryNodeRealizeInstances", {"Geometry": t.out(put)})))
    o.name = o.data.name = name
    bpy.data.collections.remove(bag)
    return o
