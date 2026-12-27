"""Baking: turn the detailed model's shape and materials into three textures on a game version."""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .core import say
from .mesh import triangles
from .uv import layout as measure
from .uv import unwrap


def _gltf_occlusion(nt, socket):
    """Hand the baked shade to the exporter through its own settings node."""
    from io_scene_gltf2.blender.com.material_helpers import create_settings_group, get_gltf_node_name
    name = get_gltf_node_name()
    n = nt.nodes.new("ShaderNodeGroup")
    n.node_tree = bpy.data.node_groups.get(name) or create_settings_group(name)
    nt.links.new(socket, n.inputs["Occlusion"])


def _halve(image, ch):
    """An image baked at twice the size, averaged down. Blender takes one point per pixel, so without this every printed edge is a staircase."""
    n = image.size[0] // 2
    a = np.array(image.pixels[:]).reshape(n, 2, n, 2, 4)
    if ch == "color":                                      # average light, not the stored numbers, or edges come out dark
        a[..., :3] = np.where(a[..., :3] <= 0.04045, a[..., :3] / 12.92, ((a[..., :3] + 0.055) / 1.055) ** 2.4)
    a = a.mean((1, 3))
    if ch == "color":
        a[..., :3] = np.where(a[..., :3] <= 0.0031308, a[..., :3] * 12.92, 1.055 * a[..., :3] ** (1 / 2.4) - 0.055)
    if ch == "normal":
        v = a[..., :3] * 2 - 1
        v[v[..., 2] < 0.1] = (0, 0, 1)                       # a bump facing into its own surface is a ray that hit the wrong thing, and lights up black
        a[..., :3] = v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6) / 2 + 0.5
    a[..., 3] = 1
    out = bpy.data.images.new(image.name, n, n, float_buffer=False)
    out.colorspace_settings.name = image.colorspace_settings.name
    out.pixels = a.ravel()
    return out


def _spots(o, most=4000):
    """Points spread over a mesh: (place, triangle, share of the area) for a few spots in every triangle."""
    o.data.calc_loop_triangles()
    v, out = o.data.vertices, []
    tris = list(o.data.loop_triangles)
    each = 7 if len(tris) * 7 <= most else 3
    for t in tris:
        for w in ((1 / 3, 1 / 3, 1 / 3), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8), (.46, .46, .08), (.08, .46, .46), (.46, .08, .46))[:each]:
            out.append((sum((v[i].co * k for i, k in zip(t.vertices, w)), Vector()), t.index, t.area / each))
    return out


def gap(low, high):
    """How far the game version sits from the detailed one, in metres, leaving out the odd stray spot. Sets how far the bake looks."""
    tree = BVHTree.FromObject(high, bpy.context.evaluated_depsgraph_get())
    far = sorted((tree.find_nearest(p)[3], area) for p, _, area in _spots(low))
    left = 0.003 * sum(a for _, a in far)
    while left > 0 and len(far) > 1:
        left -= far.pop()[1]
    return far[-1][0]


def missed(low, high, reach):
    """The share of the surface with nothing of the detailed version in front of it for the bake to find."""
    tree = BVHTree.FromObject(high, bpy.context.evaluated_depsgraph_get())
    spots = _spots(low)
    way = [t.normal.copy() for t in low.data.loop_triangles]
    bad = sum(area for p, t, area in spots if tree.ray_cast(p + way[t] * reach, -way[t], reach * 3)[0] is None)
    return bad / sum(area for _, _, area in spots)


def bake(low, high, px, reach=None, layout=True):
    """Bake colour, roughness, metal, normals and shade from the detailed version onto a game version.

    It looks as far out and in as the two are apart, unless told a `reach`. layout=False keeps the texture layout it already has.
    """
    if reach is None:
        reach = min(0.045, max(0.004, gap(low, high) * 1.3))
    if layout:
        unwrap(low, px)
        flat, lost = measure(low, px), missed(low, high, reach)
        say(low.name, "layout uses %.0f%%, folded %.1f%%, %.0f to %.0f px a metre, bake misses %.1f%%" % (100 * flat["used"], 100 * flat["folded"], flat["low"], flat["high"], 100 * lost))
        if flat["used"] < 0.15 or flat["folded"] > 0.02:
            raise RuntimeError("%s: bad texture layout (uses %.0f%% of the square, %.0f%% folded over itself); it needs more seams or a bigger texture" % (low.name, 100 * flat["used"], 100 * flat["folded"]))
        if lost > 0.04:
            raise RuntimeError("%s: %.0f%% of the surface has nothing of the detailed version near it to bake from" % (low.name, 100 * lost))
    sc, sources = bpy.context.scene, [m for m in high.data.materials if m]
    m = bpy.data.materials.new(low.name)
    m.use_backface_culling = True
    low.data.materials.clear()
    low.data.materials.append(m)
    low.data.polygons.foreach_set("material_index", np.zeros(len(low.data.polygons), np.int32))
    nt, im = m.node_tree, {}
    for o in bpy.context.scene.objects:
        o.hide_render = o not in (low, high)
        o.select_set(o in (low, high))
    bpy.context.view_layer.objects.active = low
    b = sc.render.bake
    b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance = True, reach, reach * 3
    for ch, kind, samples in (("color", "EMIT", 4), ("rough", "EMIT", 2), ("metal", "EMIT", 1), ("normal", "NORMAL", 2), ("shade", "AO", 32)):
        big = 1 if kind == "AO" else 2
        b.margin = 8 * big
        i = im[ch] = bpy.data.images.new("%s_%s" % (low.name, ch), px * big, px * big, float_buffer=False)
        i.colorspace_settings.name = "sRGB" if ch == "color" else "Non-Color"
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image, nt.nodes.active, undo = i, t, []
        if kind == "EMIT":
            for s in sources:
                n = s.node_tree
                p, end = n.nodes["Principled BSDF"], n.nodes["Material Output"]
                want = p.inputs[{"color": "Base Color", "rough": "Roughness", "metal": "Metallic"}[ch]]
                e = n.nodes.new("ShaderNodeEmission")
                if want.links:
                    n.links.new(want.links[0].from_socket, e.inputs[0])
                else:
                    v = want.default_value
                    e.inputs[0].default_value = (v, v, v, 1) if isinstance(v, float) else v
                n.links.new(e.outputs[0], end.inputs[0])
                undo.append((n, p, end, e))
        sc.cycles.samples, own = samples, list(high.data.materials)
        if kind == "AO":                                   # shade needs only the shape; the heavy materials would slow it tenfold
            blank = bpy.data.materials.get("blank") or bpy.data.materials.new("blank")
            for n in range(len(own)):
                high.data.materials[n] = blank
        bpy.ops.object.bake(type=kind)
        if big == 2:
            im[ch] = t.image = _halve(i, ch)
            name = i.name
            bpy.data.images.remove(i)
            im[ch].name = name                               # now the full-size one has let go of it
        for n, was in enumerate(own):
            high.data.materials[n] = was
        for n, p, end, e in undo:
            n.links.new(p.outputs[0], end.inputs[0])
            n.nodes.remove(e)
        say("  ", ch)
    a = {k: np.array(im[k].pixels[:]).reshape(px, px, 4)[..., 0] for k in ("shade", "rough", "metal")}
    orm = bpy.data.images.new(low.name + "_orm", px, px)
    orm.colorspace_settings.name = "Non-Color"
    q = np.ones((px, px, 4))
    q[..., 0], q[..., 1], q[..., 2] = a["shade"], a["rough"], np.where(a["metal"] > 0.5, 1.0, 0.0)
    orm.pixels = q.ravel()
    p = nt.nodes["Principled BSDF"]
    find = lambda i: next((n for n in nt.nodes if n.type == "TEX_IMAGE" and n.image == i), None)
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = orm
    sep, nm = nt.nodes.new("ShaderNodeSeparateColor"), nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(find(im["color"]).outputs[0], p.inputs["Base Color"])
    nt.links.new(t.outputs[0], sep.inputs[0])
    nt.links.new(sep.outputs[1], p.inputs["Roughness"])
    nt.links.new(sep.outputs[2], p.inputs["Metallic"])
    nt.links.new(find(im["normal"]).outputs[0], nm.inputs["Color"])
    nt.links.new(nm.outputs[0], p.inputs["Normal"])
    _gltf_occlusion(nt, sep.outputs[0])
    for i in (im["color"], im["normal"], orm):
        i.pack()
    for i in (im["rough"], im["metal"], im["shade"]):
        bpy.data.images.remove(i)
    say("baked", low.name, "%d px" % px, triangles(low), "triangles", "reach %.0f mm" % (reach * 1000))
