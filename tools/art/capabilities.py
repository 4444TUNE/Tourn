"""Try every Blender capability the asset pipeline relies on, and write down what really happened.

    .venv-art/bin/python tools/art/capabilities.py [results.json]

Nothing here is assumed: each line in the report is a small job that was run and its result measured. Run it again
after changing the Blender version. Written against Blender's own documentation in blender/blender: doc/python_api/rst/
info_advanced_blender_as_bpy.rst (Blender as a Python module), info_tips_and_tricks.rst (running without the
interface) and info_gotchas_*.rst.
"""
import json
import os
import subprocess
import sys
import tempfile
import time

SESSION = '''
import code, sys
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
print("READY", flush=True)
space = {"bpy": bpy}
for line in sys.stdin:
    exec(line, space)
    print("DONE", flush=True)
'''


def blender():
    """What this Blender is and how it is running."""
    import bpy
    assert bpy.app.background
    return "Blender %s as a Python module, no window" % bpy.app.version_string


def session():
    """Keep one Blender alive and send it work a piece at a time. The scene must remember the earlier pieces."""
    p = subprocess.Popen([sys.executable, "-c", SESSION], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def send(line, until="DONE"):
        if line:
            p.stdin.write(line + "\n")
            p.stdin.flush()
        out = []
        while True:
            got = p.stdout.readline()
            assert got, "the session died"
            if got.strip() == until:
                return out
            out.append(got.strip())
    send("", "READY")
    send("bpy.ops.mesh.primitive_uv_sphere_add(radius=2)")
    t = time.time()
    send("bpy.context.object.name = 'kept'")
    said = send("print(bpy.data.objects['kept'].dimensions.x)")
    quick = time.time() - t
    p.stdin.close()
    p.wait(20)
    assert abs(float(said[-1]) - 4) < 0.05
    return "one Blender stayed open through 3 separate commands and kept its scene, answering in %.1f ms" % (quick * 500)


def scripts():
    """Run a Python file with arguments, and have a failure come back as a failure."""
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "job.py")
        with open(f, "w") as h:
            h.write("import sys, bpy\nassert sys.argv[-1] != 'bad'\nprint('ok', sys.argv[-1], len(bpy.data.objects))\n")
        good = subprocess.run([sys.executable, f, "--", "good"], capture_output=True, text=True)
        bad = subprocess.run([sys.executable, f, "--", "bad"], capture_output=True, text=True)
    assert good.returncode == 0 and "ok good" in good.stdout and bad.returncode != 0
    return "a script file ran with its own arguments; a broken one returned an error code"


def background():
    """Several Blenders at once, each with its own scene: what batch building needs."""
    job = "import bpy,sys; bpy.ops.mesh.primitive_cube_add(size=float(sys.argv[1])); print(round(bpy.context.object.dimensions.x, 3))"
    ps = [subprocess.Popen([sys.executable, "-c", job, str(n)], stdout=subprocess.PIPE, text=True) for n in (1, 2, 3)]
    out = [p.communicate(timeout=120)[0].split()[-1] for p in ps]
    assert out == ["1.0", "2.0", "3.0"], out
    return "3 separate Blenders ran side by side with no window and did not mix their scenes"


def scene():
    """Units, collections, camera, sun and sky."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system, s.unit_settings.scale_length = "METRIC", 1.0
    c = bpy.data.collections.new("parts")
    s.collection.children.link(c)
    for name, data in (("cam", bpy.data.cameras.new("cam")), ("sun", bpy.data.lights.new("sun", "SUN"))):
        s.collection.objects.link(bpy.data.objects.new(name, data))
    s.camera = bpy.data.objects["cam"]
    s.world = bpy.data.worlds.new("sky")
    kinds = [i.identifier for i in bpy.types.ShaderNodeTexSky.bl_rna.properties["sky_type"].enum_items]
    s.world.node_tree.nodes.new("ShaderNodeTexSky").sky_type = kinds[-1] if "MULTIPLE_SCATTERING" not in kinds else "MULTIPLE_SCATTERING"
    return "metric scene with a collection, camera, sun and physical sky (%s)" % ", ".join(kinds).lower()


def meshes():
    """Three ways to make a shape: from numbers, with bmesh tools, and with a geometry node tree."""
    import bpy
    import bmesh
    import numpy as np
    me = bpy.data.meshes.new("raw")
    me.from_pydata(np.array([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], float).tolist(), [], [(0, 1, 2, 3)])
    assert len(me.polygons) == 1
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.05, segments=2, affect="EDGES", profile=0.5)
    bevelled = len(bm.faces)
    bm.free()
    assert bevelled > 6
    g = bpy.data.node_groups.new("grow", "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    a, b, s = g.nodes.new("NodeGroupInput"), g.nodes.new("NodeGroupOutput"), g.nodes.new("GeometryNodeSubdivideMesh")
    s.inputs["Level"].default_value = 3
    g.links.new(a.outputs[0], s.inputs[0])
    g.links.new(s.outputs[0], b.inputs[0])
    o = bpy.data.objects.new("raw", me)
    bpy.context.scene.collection.objects.link(o)
    o.modifiers.new("grow", "NODES").node_group = g
    real = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    assert len(real.polygons) == 64
    return "a mesh from plain numbers, a bevelled box (%d faces), and a geometry node tree run and turned into real mesh (1 face to 64)" % bevelled


def materials():
    """A procedural material, baked to a picture that is not blank."""
    import bpy
    import numpy as np
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine, s.cycles.device, s.cycles.samples = "CYCLES", "CPU", 1
    bpy.ops.mesh.primitive_plane_add(size=1)
    o, m = bpy.context.object, bpy.data.materials.new("rust")
    n, p = m.node_tree.nodes.new("ShaderNodeTexNoise"), m.node_tree.nodes["Principled BSDF"]
    m.node_tree.links.new(n.outputs[1], p.inputs["Base Color"])
    t = m.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.new("out", 64, 64)
    m.node_tree.nodes.active = t
    o.data.materials.append(m)
    s.render.bake.use_pass_direct = s.render.bake.use_pass_indirect = False
    bpy.ops.object.bake(type="DIFFUSE")
    a = np.array(t.image.pixels[:]).reshape(-1, 4)[:, :3]
    assert a.std() > 0.01 and a.mean() > 0.05
    return "a node material was built and baked to a texture (average %.2f, spread %.2f)" % (a.mean(), a.std())


RENDER = '''
import sys, bpy, numpy as np
s = bpy.context.scene
s.render.engine = sys.argv[1]
if sys.argv[1] == "CYCLES":
    s.cycles.samples, s.cycles.device = 8, "CPU"
s.render.resolution_x = s.render.resolution_y = 64
s.render.filepath = sys.argv[2]
bpy.ops.render.render(write_still=True)
a = np.array(bpy.data.images.load(sys.argv[2]).pixels[:]).reshape(-1, 4)[:, :3]
print("SPREAD", a.std())
'''


def rendering():
    """Which render engines work here. Each gets its own process: without a graphics card, some take Blender down with them."""
    found = {}
    with tempfile.TemporaryDirectory() as d:
        for engine in ("CYCLES", "BLENDER_EEVEE", "BLENDER_WORKBENCH"):
            p = subprocess.run([sys.executable, "-c", RENDER, engine, os.path.join(d, engine + ".png")], capture_output=True, text=True, timeout=180)
            spread = [float(x.split()[1]) for x in p.stdout.splitlines() if x.startswith("SPREAD")]
            found[engine] = "works" if spread and spread[0] > 0.01 else "stops Blender (exit %d), so it is never used" % p.returncode
    assert found["CYCLES"] == "works", found
    return "; ".join("%s %s" % (k.replace("BLENDER_", "").title(), v) for k, v in found.items())


def saving():
    """Save a project, open it again, find the work still there."""
    import bpy
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "a.blend")
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.mesh.primitive_torus_add()
        bpy.context.object.name = "ring"
        n = len(bpy.context.object.data.polygons)
        bpy.ops.wm.save_as_mainfile(filepath=f, compress=True)
        kb = os.path.getsize(f) // 1024
        bpy.ops.wm.read_factory_settings(use_empty=True)
        assert "ring" not in bpy.data.objects
        bpy.ops.wm.open_mainfile(filepath=f)
        assert len(bpy.data.objects["ring"].data.polygons) == n
    return "a .blend was saved (%d KB), closed, opened again and matched" % kb


def exporting():
    """Export a GLB, read it back, and compare its size and triangle count."""
    import bpy
    import io_scene_gltf2
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "a.glb")
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.scale = (0.5, 1, 2)
        bpy.ops.object.transform_apply(scale=True)
        bpy.ops.export_scene.gltf(filepath=f, export_format="GLB", use_selection=True, export_yup=True)
        with open(f, "rb") as h:
            assert h.read(4) == b"glTF"
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=f)
        back = next(x for x in bpy.data.objects if x.type == "MESH")
        assert [round(v, 3) for v in back.dimensions] == [0.5, 1, 2] and len(back.data.polygons) == 12
    return "a GLB was exported, read back and measured the same (Khronos exporter %s)" % io_scene_gltf2.get_version_string()


CHECKS = [("Blender itself", blender), ("Direct session control", session), ("Running Python scripts", scripts), ("Background running", background),
          ("Scene creation", scene), ("Mesh generation", meshes), ("Material creation", materials), ("Rendering", rendering),
          ("Project saving", saving), ("GLB exporting", exporting)]


def main():
    rows = []
    for name, f in CHECKS:
        t = time.time()
        try:
            rows.append((name, True, f()))
        except Exception as e:  # noqa: BLE001  a failure is a result here, not a crash
            rows.append((name, False, "%s: %s" % (type(e).__name__, str(e)[:200])))
        print("%-24s %-4s %4.1fs  %s" % (name, "yes" if rows[-1][1] else "NO", time.time() - t, rows[-1][2]), flush=True)
    if len(sys.argv) > 1:
        with open(sys.argv[1], "w") as f:
            json.dump([{"capability": a, "works": b, "seen": c} for a, b, c in rows], f, indent=1)
    return 0 if all(r[1] for r in rows) else 1


if __name__ == "__main__":
    sys.exit(main())
