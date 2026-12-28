#!/usr/bin/env python3
"""Render the sky the game is lit by: four fixed times over Exmouth on a clear October day, and one under cloud, with the red ground's own bounce.

    .venv-art/bin/python tools/art/skies.py [07:00 ...]

For each time it writes assets/textures/skies/<time>.hdr, a full circle of sky and ground with the sun's disc left out, and one entry in
skies.json: where the sun really is, and how strong and what colour its light is after coming through the air. The sun is measured by
laying a white card on the ground in Blender with and without it, so sun, sky and shade keep their true balance in the game.
The cloudy sky is not rendered: it follows the CIE standard overcast sky, three times as bright overhead as at the horizon.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import factory as k  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402

OUT = os.path.join(k.ROOT, "assets/textures/skies")
LAT, LON, ZONE, DAY = -21.93, 114.13, 8, 288                 # Exmouth, WA time, 15 October
TIMES = {"07:00": 7.0, "12:00": 12.0, "cloud": 12.0, "sunset": 18.1, "night": 21.0}
RED = (0.432, 0.154, 0.080)                                  # the measured average of assets/materials/red_gravel, as light reflected
WHITE = (0.912, 1.0, 1.112)                                  # one camera setting for every time: a white card at noon looks white
MOON = {"high": 48.0, "from": 60.0, "color": [0.66, 0.78, 1.0], "irradiance": 0.0028}


def sun_at(hour):
    """Height above the horizon and compass bearing of the sun, in degrees. Good to about half a degree."""
    b = math.radians(360 / 365 * (DAY - 81))
    slip = 9.87 * math.sin(2 * b) - 7.53 * math.cos(b) - 1.5 * math.sin(b)          # minutes the sun runs ahead of the clock
    turn = math.radians(15 * (hour + (4 * (LON - 15 * ZONE) + slip) / 60 - 12))
    lean, lat = math.radians(23.45 * math.sin(b)), math.radians(LAT)
    high = math.asin(math.sin(lat) * math.sin(lean) + math.cos(lat) * math.cos(lean) * math.cos(turn))
    round_ = math.atan2(-math.cos(lean) * math.sin(turn), math.sin(lean) * math.cos(lat) - math.cos(lean) * math.sin(lat) * math.cos(turn))
    return math.degrees(high), math.degrees(round_) % 360


def sky(high, bearing, disc):
    """The world lit by a real atmosphere, sun included or left out."""
    w = bpy.data.worlds.new("sky")
    t = w.node_tree
    bg, s = next(n for n in t.nodes if n.type == "BACKGROUND"), t.nodes.new("ShaderNodeTexSky")
    s.sky_type, s.sun_disc, s.sun_elevation, s.sun_rotation = "MULTIPLE_SCATTERING", disc, math.radians(high), math.radians(bearing)
    s.altitude, s.aerosol_density = 20.0, 0.8
    t.links.new(s.outputs[0], bg.inputs[0])
    bpy.context.scene.world = w


def store(path, a):
    """Write a picture (top row first) as a Radiance HDR file, then read it back to be sure the light in it is untouched.

    Written by hand because Blender's own save bends float pictures to suit a screen.
    """
    h, w = a.shape[:2]
    top = np.maximum(a.max(2), 1e-32)
    e = np.floor(np.log2(top)).astype(int) + 1
    rgbe = np.dstack([np.minimum(255, a * (256.0 / np.exp2(e))[..., None]), e + 128]).astype(np.uint8)
    out = bytearray(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n" % (h, w))
    for row in rgbe:
        out += bytes((2, 2, w >> 8, w & 255))
        for band in row.T:
            i = 0
            while i < w:                                     # runs of one value, else a stretch of up to 128 different ones
                run = 1
                while run < 127 and i + run < w and band[i + run] == band[i]:
                    run += 1
                if run > 3:
                    out += bytes((128 + run, band[i]))
                    i += run
                    continue
                j = i + 1
                while j < w and j - i < 128 and not (j + 3 < w and band[j] == band[j + 1] == band[j + 2] == band[j + 3]):
                    j += 1
                out += bytes((j - i,)) + band[i:j].tobytes()
                i = j
    with open(path, "wb") as f:
        f.write(out)
    got = read(path)
    if np.abs(got - a).mean() > 0.01 * a.mean():
        raise RuntimeError("%s holds %s where %s went in" % (path, got.mean((0, 1)), a.mean((0, 1))))


def read(path):
    """An HDR file's light as it is, top row first."""
    i = bpy.data.images.load(path)
    i.colorspace_settings.name = "Non-Color"
    a = np.array(i.pixels[:]).reshape(i.size[1], i.size[0], 4)[::-1, :, :3]
    bpy.data.images.remove(i)
    return a


def shoot(path, w, h, samples):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples = w, h, samples
    sc.render.image_settings.file_format, sc.render.filepath = "HDR", path
    sc.view_settings.view_transform, sc.render.image_settings.color_mode = "Raw", "RGB"
    bpy.ops.render.render(write_still=True)
    return read(path)


def cloud():
    """A sky covered in cloud at midday. The light through it, a fifth of a clear noon's, is a usual figure for thin rainless cloud, not a measurement."""
    w, h, full, through = 1024, 512, 32.0, 0.22                   # `through`: the share that still comes down from where the sun is, enough to darken the ground under a car
    up = np.sin(np.radians(90 - (np.arange(h) + 0.5) * 180 / h))[:, None]
    rng, lumps = np.random.default_rng(7), np.zeros((h, w))
    turn, high = np.meshgrid((np.arange(w) + 0.5) * 2 * np.pi / w, np.arcsin(up[:, 0]))
    flat = 1 / (np.maximum(up, 0) + 0.12)                         # a level sheet of cloud seen from below: long flat streaks near the horizon
    x, y = np.cos(high) * np.sin(turn) * flat, np.cos(high) * np.cos(turn) * flat
    for size, much in ((0.7, 0.5), (1.5, 0.3), (3.1, 0.2)):
        for _ in range(9):
            a, b, c = rng.uniform(0, 2 * np.pi, 3)
            lumps += much / 9 * np.sin(size * (x * np.cos(a) + y * np.sin(a)) * 2 + b + 1.3 * np.sin(size * (y * np.cos(a) - x * np.sin(a)) + c))
    tint, zenith = np.array((0.955, 1.0, 1.05)), full * (1 - through) / (7 / 9 * math.pi)
    a = np.where(up > 0, zenith * (1 + 2 * up) / 3 * (1 + 0.55 * lumps * np.clip(up * 4, 0, 1)), 0)[..., None] * tint
    a[h // 2:] = np.array(RED) * full * tint / math.pi
    solid = np.cos(high) * (np.pi / h) * (2 * np.pi / w)
    ground = (a * (np.maximum(up, 0) * solid)[..., None]).sum((0, 1))
    store(os.path.join(OUT, "cloud.hdr"), a)
    print("SKY cloud on the ground", ground.round(2), flush=True)
    return {"file": "cloud.hdr", "veiled": True, "sun_high_deg": 77.5, "sun_bearing_deg": 9.86, "sun_color": [round(float(x), 4) for x in tint / tint.max()], "sun_irradiance": round(full * through * float(tint.max()), 5),
            "sky_on_ground": [round(float(x), 5) for x in ground], "horizon": [round(float(x), 5) for x in a[238:252].mean((0, 1))], "ground": [round(float(x), 5) for x in a[384:].mean((0, 1))]}


def one(name, tmp):
    if name == "cloud":
        return cloud()
    high, bearing = sun_at(TIMES[name])
    k.start()
    sc = bpy.context.scene
    dirt = bpy.data.materials.new("dirt")
    p = dirt.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value, p.inputs["Specular IOR Level"].default_value = (*RED, 1), 1.0, 0.0
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=20000, fill_type="NGON")
    bpy.context.object.data.materials.append(dirt)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera, cam.data.type, cam.data.panorama_type, cam.data.clip_end = cam, "PANO", "EQUIRECTANGULAR", 50000
    cam.location, cam.rotation_euler = (0, 0, 2.0), (math.radians(90), 0, 0)         # the middle of the picture looks north
    if name == "night":                                      # a high moon in clear, dry air: our estimate, not a measurement
        w = bpy.data.worlds.new("night")
        t = w.node_tree
        bg, co, ramp = next(n for n in t.nodes if n.type == "BACKGROUND"), t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeValToRGB")
        sep = t.nodes.new("ShaderNodeSeparateXYZ")
        t.links.new(co.outputs["Generated"], sep.inputs[0])
        t.links.new(sep.outputs[2], ramp.inputs[0])
        ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (0.00015, 0.00019, 0.00032, 1), (0.00003, 0.00005, 0.00013, 1)
        t.links.new(ramp.outputs[0], bg.inputs[0])
        sc.world = w
        light, sun_high, sun_from = MOON["irradiance"], MOON["high"], MOON["from"]
        tint = MOON["color"]
    else:
        card = bpy.data.materials.new("card")
        c = card.node_tree.nodes["Principled BSDF"]
        c.inputs["Base Color"].default_value, c.inputs["Roughness"].default_value, c.inputs["Specular IOR Level"].default_value = (1, 1, 1, 1), 1.0, 0.0
        bpy.ops.mesh.primitive_plane_add(size=0.5, location=(0, 0, 3))
        o = bpy.context.object
        o.data.materials.append(card)
        eye = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
        eye.location, eye.data.angle = (0, 0, 4), math.radians(10)
        sc.collection.objects.link(eye)
        sc.camera, seen = eye, []
        sc.render.film_transparent = False
        for disc in (True, False):
            sky(high, bearing, disc)
            seen.append(shoot(os.path.join(tmp, "card.hdr"), 16, 16, 512).mean((0, 1)) * math.pi)
        straight = np.maximum(seen[0] - seen[1], 0) / max(math.sin(math.radians(high)), 1e-3)
        lamp = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))         # lights the ground in the picture without showing itself
        lamp.data.energy, lamp.data.color, lamp.data.angle = float(straight.max()), straight / straight.max(), math.radians(0.53)
        lamp.rotation_euler = (math.radians(90 - high), 0, math.radians(180 - bearing))
        sc.collection.objects.link(lamp)
        straight = straight * WHITE
        light, tint, sun_high, sun_from = float(straight.max()), [float(x) for x in straight / straight.max()], high, bearing
        bpy.data.objects.remove(o)
        sc.camera = cam
        print("SKY", name, "sun", [round(float(x), 2) for x in straight], "sky on the ground", [round(float(x), 2) for x in seen[1]], flush=True)
    path = os.path.join(OUT, name.replace(":", "") + ".hdr")
    a = shoot(os.path.join(tmp, "sky.hdr"), 1024, 512, 32) * WHITE
    store(path, a)
    return {"file": os.path.basename(path), "sun_high_deg": round(sun_high, 2), "sun_bearing_deg": round(sun_from, 2), "sun_color": [round(x, 4) for x in tint], "sun_irradiance": round(light, 5),
            "sky_on_ground": [round(float(x), 5) for x in (seen[1] * WHITE if name != "night" else a[:256].mean((0, 1)) * math.pi)], "horizon": [round(float(x), 5) for x in a[238:252].mean((0, 1))],
            "ground": [round(float(x), 5) for x in a[384:].mean((0, 1))]}


if __name__ == "__main__":
    import tempfile
    os.makedirs(OUT, exist_ok=True)
    note = os.path.join(OUT, "skies.json")
    done = {"place": "Exmouth, Western Australia", "day": "15 October", "script": "tools/art/skies.py", "licence": "own work", "times": {}}
    if os.path.exists(note):
        with open(note) as f:
            done["times"] = json.load(f)["times"]
    with tempfile.TemporaryDirectory() as d:
        for n in sys.argv[1:] or TIMES:
            done["times"][n] = one(n, d)
    done["times"] = {n: done["times"][n] for n in TIMES if n in done["times"]}
    with open(note, "w") as f:
        json.dump(done, f, indent=1)
        f.write("\n")
    print("SKY wrote", len(done["times"]), "skies")
