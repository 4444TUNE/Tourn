"""Lay a model over the photographs it was measured from, each seen through that photograph's own camera.

    .venv-art/bin/python tools/art/measure/overlay.py SOLVED.json RECIPE.py PHOTO_FOLDER OUT_FOLDER st1 dx2 ... [--size 1400] [--lines] [--wheels WHEEL.py,.7925,1.485,.394]

For every photo it writes  <photo>_lines.jpg  the model's edges drawn on the photograph (blue on the model's side, so a misfit shows as a line off the real edge)
                           <photo>_pair.jpg   the photograph and the model side by side, same camera, same place
`--wheels` stands a wheel recipe at the four corners: how far out, how far from the middle, how high.
The photograph is straightened first (its lens's barrel bend taken out), so a plain camera can stand in for the real one.
"""
import argparse
import importlib.util
import json
import math
import os
import sys

import bpy
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
import photofit  # noqa: E402


def straighten(photo, cam, size):
    """The photograph without its lens bend, `size` pixels wide."""
    im = np.asarray(Image.open(photo).convert("RGB"), dtype=np.float32)
    h, w = im.shape[:2]
    f, c, bend = math.exp(cam[6]), cam[7:9], cam[9]
    s = size / w
    v, u = np.mgrid[0:round(h * s), 0:size].astype(np.float64)
    q = (np.stack([(u + .5) / s, (v + .5) / s], -1) - c) / f
    p = c + f * q * (1 + bend * (q**2).sum(-1, keepdims=True)) - .5
    x, y = np.clip(p[..., 0], 0, w - 1.001), np.clip(p[..., 1], 0, h - 1.001)
    i, j = x.astype(int), y.astype(int)
    a, b = (x - i)[..., None], (y - j)[..., None]
    out = (im[j, i] * (1 - a) + im[j, i + 1] * a) * (1 - b) + (im[j + 1, i] * (1 - a) + im[j + 1, i + 1] * a) * b
    return out.astype(np.uint8), (w, h)


def camera(cam, w, h):
    """A Blender camera standing where the photographer stood."""
    from mathutils import Matrix
    d = bpy.data.cameras.new("photo")
    o = bpy.data.objects.new("photo", d)
    bpy.context.scene.collection.objects.link(o)
    r = photofit.turn(cam[:3])
    m = Matrix.Identity(4)
    for i, axis in enumerate((r[0], -r[1], -r[2])):
        for j in range(3):
            m[j][i] = axis[j]
    for j in range(3):
        m[j][3] = cam[3 + j]
    o.matrix_world = m
    d.sensor_fit, d.sensor_width, d.lens = "HORIZONTAL", 36, 36 * math.exp(cam[6]) / w
    d.shift_x, d.shift_y = (w / 2 - cam[7]) / w, (cam[8] - h / 2) / w
    d.clip_start = .05
    return o


def directions():
    """A material that shows which way each face points, as a colour."""
    m = bpy.data.materials.new("directions")
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    geo, out, emit, add = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeEmission"), n.new("ShaderNodeVectorMath")
    add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = add.inputs[2].default_value = (.5, .5, .5)
    m.node_tree.links.new(geo.outputs["Normal"], add.inputs[0])
    m.node_tree.links.new(add.outputs[0], emit.inputs[0])
    m.node_tree.links.new(emit.outputs[0], out.inputs[0])
    return m


def shoot(path, w, h, samples, clear=True):
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.samples, sc.cycles.use_denoising = "CYCLES", samples, samples > 8
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.film_transparent = clear
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode = "PNG", "RGBA"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return np.asarray(Image.open(path).convert("RGBA"), dtype=np.float32)


def edges(a):
    """Where neighbouring pixels of a direction picture disagree."""
    g = np.zeros(a.shape[:2])
    for ax in (0, 1):
        d = np.abs(np.diff(a, axis=ax)).max(-1)
        pad = [(0, 0), (0, 0)]
        pad[ax] = (0, 1)
        g = np.maximum(g, np.pad(d, pad))
    return np.clip((g - 14) / 50, 0, 1)


def recipe(path):
    """A model's recipe, loaded from its file, with the parts beside it."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(path)))
    spec = importlib.util.spec_from_file_location(os.path.basename(path)[:-3], path)
    r = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(r)
    return r


def stand(wheel, x, y, z):
    """Four copies of a wheel whose outside faces +X, at the corners of the car."""
    out = []
    for side in (1, -1):
        for end in (1, -1):
            o = wheel.copy()
            bpy.context.scene.collection.objects.link(o)
            o.location, o.rotation_euler = (side * x, end * y, z), (0, 0, 0 if side > 0 else math.pi)
            out.append(o)
    bpy.data.objects.remove(wheel)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("solved"), ap.add_argument("recipe"), ap.add_argument("photos"), ap.add_argument("out"), ap.add_argument("names", nargs="+")
    ap.add_argument("--size", type=int, default=1400), ap.add_argument("--lines", action="store_true")
    ap.add_argument("--wheels", default="")
    o = ap.parse_args()
    with open(o.solved) as f:
        cams = json.load(f)["cameras"]
    import factory as k
    k.start()
    k.core.standard()
    thing = [recipe(o.recipe).build(0)]
    if o.wheels:
        path, x, y, z = o.wheels.split(",")
        thing += stand(recipe(path).build(0), float(x), float(y), float(z))
    for q in thing:
        k.bodywork.shade(q)
    print("model: %d triangles" % sum(len(p.vertices) - 2 for x in thing for p in x.data.polygons))
    sc = bpy.context.scene
    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.75, .82, .95, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .9
    sc.world = world
    lamp = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    lamp.data.energy, lamp.data.angle = 2.2, .2
    lamp.rotation_euler = (math.radians(38), math.radians(-18), 0)
    sc.collection.objects.link(lamp)
    sc.view_settings.view_transform = "Standard"
    ways = directions()
    os.makedirs(o.out, exist_ok=True)
    for name in o.names:
        cam = np.array(cams[name])
        photo, (w, h) = straighten(os.path.join(o.photos, name + ".jpg"), cam, o.size)
        sc.camera = camera(cam, w, h)
        hh = photo.shape[0]
        sc.view_layers[0].material_override = ways
        line = edges(shoot(os.path.join(o.out, "_ways.png"), o.size, hh, 4))[..., None]
        sc.view_layers[0].material_override = None
        Image.fromarray((photo * (1 - line) + np.array([20, 235, 255]) * line).astype(np.uint8)).save(os.path.join(o.out, name + "_lines.jpg"), quality=88)
        if not o.lines:
            shot = shoot(os.path.join(o.out, "_shot.png"), o.size, hh, 20)
            a = shot[..., 3:] / 255
            pale = photo * .35 + 160
            both = np.concatenate([photo, (shot[..., :3] * a + pale * (1 - a)).astype(np.uint8)], 1 if hh > o.size * .9 else 0)
            Image.fromarray(both.astype(np.uint8)).save(os.path.join(o.out, name + "_pair.jpg"), quality=88)
        print(name, "done", flush=True)


if __name__ == "__main__":
    main()
