"""Photograph an asset the same way every time, so a person can judge it.

sheet() is the second half of the asset gate. One page: the near version close up at four times of day, each version at the distance the game shows it, the bare
geometry, and the texture layout. It reads the exported files, not the Blender scene, so it shows what the game gets.
The final photographs are taken in the game (design/art/approval.md, step 5). look() is one quick picture from any side, for working with.
"""
import json
import math
import os
import tempfile

import bpy
import numpy as np
from mathutils import Matrix, Vector

from .core import FONT, ROOT, standard

# sun height and heading in degrees, sun strength and colour, sky colour and strength, exposure
TIMES = {"07:00": (14, 60, 3.0, (1.0, .78, .56), (.42, .56, .80), .55, .35), "12:00": (78, 10, 5.2, (1.0, .97, .92), (.30, .50, .88), .85, -.55),
         "sunset": (6, -62, 2.6, (1.0, .56, .30), (.50, .48, .62), .42, .55), "night": (38, -30, .035, (.62, .74, 1.0), (.03, .045, .09), .05, 2.2)}


def aim(cam, at, to):
    cam.location = at
    cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


def ground(where=os.path.join(ROOT, "assets/materials/red_gravel")):
    """The bench floor: our own red gravel, so an asset is always judged against something already approved."""
    with open(os.path.join(where, "material.json")) as f:
        tile, half = json.load(f)["tile_m"], 200
    me, m = bpy.data.meshes.new("bench"), bpy.data.materials.new("bench")
    me.from_pydata([(-half, -half, 0), (half, -half, 0), (half, half, 0), (-half, half, 0)], [], [(0, 1, 2, 3)])
    me.uv_layers.new().data.foreach_set("uv", [2 * half * c / tile[i % 2] for i, c in enumerate((0, 0, 1, 0, 1, 1, 0, 1))])
    dress(m, where)
    me.materials.append(m)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("bench", me))


def dress(m, folder):
    """Wire a baked surface from the material library into a material."""
    nt, p, t = m.node_tree, m.node_tree.nodes["Principled BSDF"], {}
    for ch in ("color", "normal", "orm"):
        t[ch] = nt.nodes.new("ShaderNodeTexImage")
        t[ch].image = bpy.data.images.load(os.path.join(folder, ch + ".webp"))
        t[ch].image.colorspace_settings.name = "sRGB" if ch == "color" else "Non-Color"
    sep, nm = nt.nodes.new("ShaderNodeSeparateColor"), nt.nodes.new("ShaderNodeNormalMap")
    for a, b in ((t["color"].outputs[0], p.inputs["Base Color"]), (t["orm"].outputs[0], sep.inputs[0]), (sep.outputs[1], p.inputs["Roughness"]),
                 (sep.outputs[2], p.inputs["Metallic"]), (t["normal"].outputs[0], nm.inputs["Color"]), (nm.outputs[0], p.inputs["Normal"])):
        nt.links.new(a, b)


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.device, sc.cycles.samples = "CYCLES", "CPU", 24
    sc.cycles.use_denoising, sc.cycles.max_bounces = True, 4
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.world = bpy.data.worlds.new("sky")
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    for o in (sun, cam):
        sc.collection.objects.link(o)
    sc.camera, sun.data.angle, cam.data.clip_end = cam, math.radians(0.6), 900
    lamp = bpy.data.objects.new("headlight", bpy.data.lights.new("headlight", "SPOT"))
    lamp.data.energy, lamp.data.spot_size, lamp.data.color, lamp.hide_render = 260, math.radians(38), (1, .93, .82), True
    sc.collection.objects.link(lamp)
    return sc, sun, cam, lamp


def daylight(sc, sun, lamp, when):
    high, heading, power, tint, sky, strength, ev = TIMES[when]
    sun.rotation_euler = (math.radians(90 - high), 0, math.radians(heading))
    sun.data.energy, sun.data.color = power, tint
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*sky, 1), strength
    sc.view_settings.exposure, lamp.hide_render = ev, when != "night"


def one_sided(materials):
    """Hide the backs of these surfaces from the camera, as the game does. Without it a hole in a model, such as a pillar with no inside, looks filled in."""
    for m in materials:
        nt = m.node_tree
        end = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if not end or not end.inputs[0].links or nt.nodes.get("one sided"):
            continue
        front, mix = end.inputs[0].links[0].from_socket, nt.nodes.new("ShaderNodeMixShader")
        mix.name = "one sided"
        back, seen = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeLightPath")
        both = nt.nodes.new("ShaderNodeMath")
        both.operation = "MULTIPLY"
        nt.links.new(back.outputs["Backfacing"], both.inputs[0])
        nt.links.new(seen.outputs["Is Camera Ray"], both.inputs[1])
        nt.links.new(both.outputs[0], mix.inputs[0])
        nt.links.new(front, mix.inputs[1])
        nt.links.new(nt.nodes.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], end.inputs[0])


def bring(path):
    """Load one exported file and return its objects."""
    before, had = set(bpy.data.objects), set(bpy.data.materials)
    bpy.ops.import_scene.gltf(filepath=path, disable_bone_shape=True)
    one_sided([m for m in bpy.data.materials if m not in had and m.use_backface_culling])
    return [o for o in bpy.data.objects if o not in before]


def opened(objs, joints, share=1.0, only=None):
    """Swing a model's doors, bonnet and so on open by a share of their full travel. `joints` is the record's; its axes are the game's."""
    rig = next(o for o in objs if o.type == "ARMATURE")
    for name, j in joints.items():
        if "open" not in j or only and name not in only:
            continue
        p, (x, y, z) = rig.pose.bones[name], j["axis"]
        at = p.bone.matrix_local.translation
        turn = Matrix.Rotation(math.radians(j["open"] * share), 4, Vector((x, -z, y)))
        p.matrix = Matrix.Translation(at) @ turn @ Matrix.Translation(-at) @ p.bone.matrix_local
    bpy.context.view_layer.update()


def stand_up(objs):
    """Things that turn about their middle, like wheels, are photographed standing on the ground."""
    bpy.context.view_layer.update()
    low = min((o.matrix_world @ Vector(c)).z for o in objs if o.type == "MESH" for c in o.bound_box)
    if low < -0.12:
        for o in objs:
            if o.parent is None:
                o.location.z -= low
        bpy.context.view_layer.update()


def sheet(manifest, out):
    """The review sheet for a finished asset."""
    from PIL import Image, ImageDraw, ImageFont

    import check_asset as gate

    with open(manifest) as f:
        man = json.load(f)
    std = standard()
    base, cls = manifest[:-len(".asset.json")], std["classes"][man["class"]]
    sc, sun, cam, lamp = setup()
    ground()
    levels = [bring("%s.lod%d.glb" % (base, i)) for i in range(len(cls["lod_tris"]))]

    for objs in levels:
        stand_up(objs)

    def show(k):
        for i, objs in enumerate(levels):
            for o in objs:
                o.hide_render = i != k
    pts = np.array([o.matrix_world @ Vector(c) for o in levels[0] if o.type == "MESH" for c in o.bound_box])
    lo, hi = pts.min(0), pts.max(0)
    mid, big = (lo + hi) / 2, float((hi - lo).max())
    tmp, shots = tempfile.mkdtemp(), []

    def shot(label, w, h):
        sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath = w, h, os.path.join(tmp, "%02d.png" % len(shots))
        bpy.ops.render.render(write_still=True)
        shots.append((label, Image.open(sc.render.filepath).convert("RGB")))

    away = max(2.0, big * 1.45)
    cam.data.lens = 36
    for when in TIMES:                                   # row 1: the four times of day, near version
        show(0)
        daylight(sc, sun, lamp, when)
        side = -0.42 if when != "12:00" else 0.42
        at = (mid[0] + away * side, lo[1] - away * 0.86, max(1.6, mid[2] * 0.9))
        lamp.location = (at[0] + 1, at[1] - 6, 0.9)
        lamp.rotation_euler = (Vector(mid) - lamp.location).to_track_quat("-Z", "Y").to_euler()
        aim(cam, at, mid)
        shot("%s, near version" % when, 460, 560)
    daylight(sc, sun, lamp, "07:00")                     # row 2: details at 2 m, back, and 10 m and 50 m as the game shows them
    top = (mid[0], mid[1], hi[2] - min(big * 0.28, 0.6))
    cam.data.lens = 50
    aim(cam, (top[0] - 0.75, lo[1] - 1.75, 1.7), top)
    shot("2 m, eye height, front", 460, 460)
    aim(cam, (top[0] + 0.75, hi[1] + 1.75, 1.7 if hi[2] < 2.4 else hi[2] - 0.5), top)
    shot("2 m, back", 460, 460)
    for k, d in ((min(1, len(levels) - 1), 10), (len(levels) - 1, 50)):
        show(k)
        cam.data.lens = 50 * d / 10                      # zoomed in, so its faults are easier to see than in play
        aim(cam, (mid[0] - d * 0.4, mid[1] - d * 0.9, 1.7), mid)
        shot("version %d at %d m, zoomed" % (k, d), 460, 460)

    model = gate.Model(open(base + ".lod0.glb", "rb").read())
    report = gate.check_asset(manifest)
    pad, head = 14, 96
    W, H = 4 * 460 + 5 * pad, head + 560 + 2 * 460 + 3 * pad + 200
    page = Image.new("RGB", (W, H), (22, 24, 26))
    d, font = ImageDraw.Draw(page), lambda s: ImageFont.truetype(FONT, s)
    d.text((pad, 14), man["id"], font=font(40), fill=(242, 180, 17))
    d.text((pad, 64), "%s   %s m   detail levels %s triangles   %s" % (man["class"].replace("_", " "), " x ".join("%.2f" % x for x in report.facts.get("size", [])),
           " / ".join(str(t) for t in report.facts.get("lod_tris", [])), "machine check: clean" if not report.failed else "machine check: %d to fix" % len(report.failed)), font=font(20), fill=(225, 225, 222))
    y = head
    for row in (shots[:4], shots[4:]):
        for i, (label, im) in enumerate(row):
            x = pad + i * (460 + pad)
            page.paste(im, (x, y))
            d.rectangle((x, y, x + 12 + d.textlength(label, font=font(17)), y + 27), fill=(22, 24, 26))
            d.text((x + 6, y + 5), label, font=font(17), fill=(240, 240, 238))
        y += row[0][1].height + pad
    p = model.parts[0]                                   # row 3: textures, and how they are laid out
    maps = [("colour", model.image(p.material, "color")), ("normal", model.image(p.material, "normal")), ("shade, roughness, metal", model.image(p.material, "orm"))]
    lay = Image.new("RGB", (512, 512), (40, 42, 44))
    q = ImageDraw.Draw(lay)
    for t in p.uv[p.tri] * 512:
        q.polygon([tuple(v) for v in t], outline=(242, 180, 17))
    ims = [(n, Image.fromarray((a[..., :3] * 255).astype(np.uint8)).resize((460, 460), Image.LANCZOS)) for n, a in maps if a is not None] + [("layout", lay.resize((460, 460)))]
    for i, (label, im) in enumerate(ims[:4]):
        x = pad + i * (460 + pad)
        page.paste(im, (x, y))
        d.rectangle((x, y, x + 12 + d.textlength(label, font=font(17)), y + 27), fill=(22, 24, 26))
        d.text((x + 6, y + 5), label, font=font(17), fill=(240, 240, 238))
    y += 460 + pad
    d.text((pad, y), "Score 0 to 5. Every point needs %d." % std["review"]["pass_mark"], font=font(22), fill=(242, 180, 17))
    for i, point in enumerate(std["review"]["points"]):
        x, yy = pad + (i % 4) * (460 + pad), y + 38 + (i // 4) * 40
        d.rectangle((x, yy, x + 34, yy + 28), outline=(225, 225, 222), width=2)
        d.text((x + 46, yy + 3), point, font=font(20), fill=(225, 225, 222))
    d.text((pad, y + 124), "\n".join("%s %s  %s" % i for i in report.items[:3]) or "No machine findings.", font=font(16), fill=(170, 172, 170))
    page.save(out)
    print("SHEET", out)


def look(manifest, out, turn=30, high=1.6, away=2.6, lens=50, when="07:00", level=0, at=None, size=(960, 720)):
    """One picture of an exported asset in a few seconds: `turn` degrees round from the front, from `high` metres up and `away` metres off."""
    sc, sun, cam, lamp = setup()
    ground()
    objs = bring("%s.lod%d.glb" % (manifest[:-len(".asset.json")], level))
    stand_up(objs)
    pts = np.array([o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box])
    mid = Vector(at) if at else Vector((pts.min(0) + pts.max(0)) / 2)
    daylight(sc, sun, lamp, when)
    a = math.radians(turn)
    cam.data.lens = lens
    aim(cam, (mid.x + away * math.sin(a), mid.y - away * math.cos(a), high), mid)
    lamp.location = (cam.location.x, cam.location.y - 6, 0.9)
    lamp.rotation_euler = (mid - lamp.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.resolution_x, sc.render.resolution_y = size
    with tempfile.TemporaryDirectory() as d:
        from PIL import Image
        sc.render.filepath = os.path.join(d, "look.png")
        bpy.ops.render.render(write_still=True)
        Image.open(sc.render.filepath).convert("RGB").save(out)
    print("LOOK", out)
