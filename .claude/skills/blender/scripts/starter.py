"""Build one simple asset with Blender and prove it: .blend, GLB, read back, picture.

    python starter.py <out folder>

Replace build() with your own shape. Works with Blender 5.3 as a Python module (pip install bpy==5.3.1).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

NAME, SIZE = "crate", (0.60, 0.40, 0.35)                     # metres: width, depth, height


def build():
    """A bevelled crate standing on the ground, with a little variation in its colour."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, SIZE[2] / 2))
    o = bpy.context.active_object
    o.name = o.data.name = NAME
    o.scale = SIZE
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bevel = o.modifiers.new("edges", "BEVEL")
    bevel.width, bevel.segments = 0.006, 2
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    split = o.modifiers.new("triangles", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=split.name)
    m = bpy.data.materials.new(NAME)
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = (0.30, 0.17, 0.08, 1), 0.8
    o.data.materials.append(m)
    return o


def measure(o):
    """Size in metres and number of triangles."""
    o.data.calc_loop_triangles()
    at = [o.matrix_world @ v.co for v in o.data.vertices]
    return [round(max(p[i] for p in at) - min(p[i] for p in at), 4) for i in range(3)], len(o.data.loop_triangles)


def picture(path):
    """One picture in daylight. Cycles only: the other renderers need a graphics card."""
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=20)
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 4, (math.radians(50), 0, math.radians(35))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.location = (1.0, -1.5, 0.95)
    cam.rotation_euler = (Vector((0, 0, SIZE[2] / 2)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    for o in (sun, cam):
        sc.collection.objects.link(o)
    sc.world = bpy.data.worlds.new("sky")
    next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.35, 0.5, 0.8, 1)
    sc.camera, sc.render.engine, sc.cycles.samples = cam, "CYCLES", 48
    sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath = 960, 640, path
    bpy.ops.render.render(write_still=True)


def main(out):
    os.makedirs(out, exist_ok=True)
    at = lambda end: os.path.abspath(os.path.join(out, NAME + end))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    before = measure(build())
    bpy.ops.wm.save_as_mainfile(filepath=at(".blend"))
    bpy.ops.export_scene.gltf(filepath=at(".glb"), export_format="GLB", export_apply=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=at(".glb"))
    after = measure(next(o for o in bpy.data.objects if o.type == "MESH"))
    if before != after:
        sys.exit("FAIL: %s went in and %s came back" % (before, after))
    picture(at(".png"))
    print("PASS: %s x %s x %s m, %d triangles, read back the same" % (*after[0], after[1]))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "out")
