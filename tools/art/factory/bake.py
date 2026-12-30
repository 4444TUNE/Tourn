"""Baking: turn the detailed model's shape and materials into three textures on a game version."""
import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .bodywork import shade
from .core import say
from .materials import COAT, lacquer
from .mesh import join, triangles
from .uv import box_map, share, unwrap
from .uv import layout as measure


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


def _coat(sources, name):
    """The lacquer over a texture set. One set cannot be half lacquered, so if its materials do not agree this stops: a single bare one left the whole car matt once, and nothing said so."""
    found = {m.name.split(".")[0]: m.get(COAT) for m in sources}
    if len(set(found.values())) > 1:
        raise ValueError("%s: everything on one texture set wears the same lacquer, and these do not: %s" % (name, ", ".join("%s %s" % (m, "none" if c is None else round(c, 4)) for m, c in sorted(found.items()))))
    return next(iter(found.values()), None)


def _dress(m, name, im, px, coat=None):
    """Wire the baked images into a material the way glTF wants them: colour, normal, and shade, roughness and metal in one, and clear lacquer over the lot if it has some."""
    nt = m.node_tree
    a = {k: np.array(im[k].pixels[:]).reshape(px, px, 4)[..., 0] for k in ("shade", "rough", "metal")}
    orm = bpy.data.images.new(name + "_orm", px, px)
    orm.colorspace_settings.name = "Non-Color"
    q = np.ones((px, px, 4))
    q[..., 0], q[..., 1], q[..., 2] = a["shade"], a["rough"], np.where(a["metal"] > 0.5, 1.0, 0.0)
    orm.pixels = q.ravel()
    p = nt.nodes["Principled BSDF"]
    if coat is not None:
        lacquer(m, coat)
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
        share(low)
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
    _dress(m, low.name, im, px, _coat(sources, low.name))
    say("baked", low.name, "%d px" % px, triangles(low), "triangles", "reach %.0f mm" % (reach * 1000))


def cut(o, materials, name):
    """A copy of just the faces made of these materials."""
    want = {i for i, m in enumerate(o.data.materials) if m and m.name in materials}
    new = bpy.data.objects.new(name, o.data.copy())
    bpy.context.scene.collection.objects.link(new)
    bm = bmesh.new()
    bm.from_mesh(new.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in want], context="FACES")
    bm.to_mesh(new.data)
    bm.free()
    keep = sorted(want)
    row = np.empty(len(new.data.polygons), np.int32)
    new.data.polygons.foreach_get("material_index", row)
    new.data.materials.clear()
    for i in keep:
        new.data.materials.append(o.data.materials[i])
    new.data.polygons.foreach_set("material_index", np.searchsorted(keep, row).astype(np.int32))
    return new


TUCKED, BESIDE = 0.22, 0.42                               # how shaded a surface is by bright metal and all: under the first it is in a hollow behind the metal and stays dark, over the second it is beside it, in its light
SEAM_REACH, SEAM_DARK = 0.015, 0.14                       # how near the other side of a shut line has to be to shade it, in metres, and the darkest that makes it


def whole_parts(o, some):
    """The corners in `some`, and every other corner of the closed lumps they belong to."""
    label = np.arange(len(o.data.vertices))
    ends = np.empty(len(o.data.edges) * 2, np.int32)
    o.data.edges.foreach_get("vertices", ends)
    a, b_ = ends[::2], ends[1::2]
    while True:
        low = np.minimum(label[a], label[b_])
        new = label.copy()
        np.minimum.at(new, a, low)
        np.minimum.at(new, b_, low)
        new = new[new]
        if (new == label).all():
            break
        label = new
    return set(np.flatnonzero(np.isin(label, label[list(some)])).tolist()) if some else set()


def bake_sets(o, sets, lids=(), shut=(), bare=(), reach=1.6, thrifty=False, seams=(), bright=()):
    """Bake a finished mesh's own materials onto one texture set each, for things with too many surfaces for a single square, such as a car.

    sets is {set name: (names of the materials in it, texture size)}. Materials in no set, such as glass, stay as they are, and do not shade what is
    behind them. `lids` are bones whose parts are lifted away while shade is baked, so an engine is not black when its bonnet opens;
    the sets named in `shut` are shaded with everything closed instead. The sets named in `seams` are shaded open, and then once more closed but only from
    a finger's width away: the walls of a shut line go dark, and the rest of the jamb does not. Materials named in `bare` get no shade at all: a mirror shows what is in front of it,
    however boxed in it is. Materials named in `bright` are bare metal that throws the light back up: they are shaded like anything else, but a set with none of them in it is shaded as if they were
    not there, so a sill is not black for having a shiny step under it. Its shut lines, and what is tucked in behind the metal where no light gets, stay as dark as they are.
    `reach` is how far off something can be and still shade a surface, in metres. Returns the new object; the old one is used up.
    """
    name, owner = o.name, {m: s for s, (ms, _) in sets.items() for m in ms}
    used = {m.name.split(".")[0]: m for m in o.data.materials}
    clear = [m for m in used if m not in owner]
    pieces = []
    for s, (ms, px) in sets.items():
        if not set(ms) & set(used):
            continue
        q = cut(o, [used[m].name for m in ms if m in used], "piece")
        unwrap(q, px)
        flat = measure(q, px)
        say(name, s, "layout uses %.0f%%, folded %.1f%%, %.0f to %.0f px a metre, %d triangles" % (100 * flat["used"], 100 * flat["folded"], flat["low"], flat["high"], triangles(q)))
        if flat["folded"] > 0.02:
            raise RuntimeError("%s: %s is folded over itself on %.0f%% of its layout" % (name, s, 100 * flat["folded"]))
        share(q)
        pieces.append(q)
    panes = cut(o, [used[m].name for m in clear], name + "_clear") if clear else None
    bpy.data.objects.remove(o)
    o = join(pieces, name)
    shade(o)
    sc = bpy.context.scene
    sc.world = sc.world or bpy.data.worlds.new("baking")
    sc.world.light_settings.distance = reach
    sources = list(o.data.materials)
    coats = {s: _coat([m for m in sources if owner[m.name.split(".")[0]] == s], s) for s in sets}
    side = [sets[owner[m.name.split(".")[0]]][1] for m in sources]
    for x in sc.objects:
        x.hide_render = x is not o
        x.select_set(x is o)
    bpy.context.view_layer.objects.active = o
    b = sc.render.bake
    b.use_selected_to_active = False
    done, nodes = {s: {} for s in sets if set(sets[s][0]) & set(used)}, []
    for m in sources:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        nodes.append(t)
        m.node_tree.nodes.active = t
    up = {o.vertex_groups[g].index for g in lids if g in o.vertex_groups}
    raised = [v.index for v in o.data.vertices if any(g.group in up and g.weight > 0.5 for g in v.groups)]
    corners = lambda names: {v for f in o.data.polygons if sources[f.material_index].name.split(".")[0] in names for v in f.vertices}
    alone = corners(bare)
    shiny = whole_parts(o, corners(bright)) - alone              # all of a step, with its edge and its screws: half of it lifted would stretch the rest into a wall
    beside = {s for s in done if set(sets[s][0]) & set(bright)}   # these are shaded with the bright metal where it is
    for ch, kind, samples, big in (("color", "EMIT", 2, 2), ("rough", "EMIT", 2, 1), ("metal", "EMIT", 1, 1), ("normal", "NORMAL", 2, 2), ("shade", "AO", 48, 1)):
        big = 1 if thrifty else big
        b.margin = 8 * big
        for s in done:
            px = sets[s][1]
            i = done[s][ch] = bpy.data.images.new("%s_%s_%s" % (name, s, ch), px * big, px * big, float_buffer=False)
            i.colorspace_settings.name = "sRGB" if ch == "color" else "Non-Color"
        undo, own = [], list(o.data.materials)
        for m, t in zip(sources, nodes):
            t.image = done[owner[m.name.split(".")[0]]][ch]
            if kind == "EMIT":
                n = m.node_tree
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
        sc.cycles.samples = max(1, samples // 4) if thrifty else samples
        if kind == "AO":                                   # shade needs only the shape; one pass with the lids away, one with them on
            scrap = bpy.data.images.new("scrap", 16, 16)
            near_ = {s: bpy.data.images.new("%s_%s_seam" % (name, s), sets[s][1], sets[s][1], float_buffer=False) for s in done if s in seams and s not in shut and raised}
            for i in near_.values():
                i.colorspace_settings.name = "Non-Color"
            lit = {s: bpy.data.images.new("%s_%s_lit" % (name, s), sets[s][1], sets[s][1], float_buffer=False) for s in done if shiny and s not in beside}
            for i in lit.values():
                i.colorspace_settings.name = "Non-Color"
            passes = [(lifted, away, reach, {s: i for s, i in onto.items() if (s in shut and bool(raised)) != lifted}) for lifted in (True, False) for away, onto in ((False, {s: done[s][ch] for s in done}), (True, lit))] + [(False, False, SEAM_REACH, near_)]
            for lifted, away, far, mine in passes:
                if not mine:
                    continue
                sc.world.light_settings.distance = far
                for n, m in enumerate(own):
                    blank = bpy.data.materials.new("blank")
                    t = blank.node_tree.nodes.new("ShaderNodeTexImage")
                    s = owner[m.name.split(".")[0]]
                    t.image = mine.get(s, scrap)
                    blank.node_tree.nodes.active = t
                    o.data.materials[n] = blank
                moves = [(raised if lifted else (), 6), (alone, 60), (shiny if away else (), 90)]
                for vs, by in moves:
                    for v in vs:
                        o.data.vertices[v].co.z += by
                bpy.ops.object.bake(type=kind)
                for vs, by in moves:
                    for v in vs:
                        o.data.vertices[v].co.z -= by
            sc.world.light_settings.distance = reach
            for s, i in lit.items():
                a, q = (np.array(x.pixels[:]) for x in (done[s][ch], i))
                w = np.clip((a - TUCKED) / (BESIDE - TUCKED), 0, 1)
                done[s][ch].pixels = a + (np.maximum(a, q) - a) * w * w * (3 - 2 * w)
                bpy.data.images.remove(i)
            for s, i in near_.items():
                a, q = (np.array(x.pixels[:]) for x in (done[s][ch], i))
                a[...] = np.minimum(a, np.maximum(q, SEAM_DARK))
                done[s][ch].pixels = a
                bpy.data.images.remove(i)
            bpy.data.images.remove(scrap)
        else:
            bpy.ops.object.bake(type=kind)
        for n, was in enumerate(own):
            o.data.materials[n] = was
        for n, p, end, e in undo:
            n.links.new(p.outputs[0], end.inputs[0])
            n.nodes.remove(e)
        for s in done:
            if big == 2:
                i, label = done[s][ch], done[s][ch].name
                done[s][ch] = _halve(i, ch)
                for t in nodes:
                    if t.image == i:
                        t.image = None
                bpy.data.images.remove(i)
                done[s][ch].name = label
        say("  ", ch)
    index = [list(done).index(owner[m.name.split(".")[0]]) for m in sources]
    where = np.empty(len(o.data.polygons), np.int32)
    o.data.polygons.foreach_get("material_index", where)
    o.data.materials.clear()
    for s in done:
        m = bpy.data.materials.new("%s_%s" % (name, s))
        m.use_backface_culling = True
        nt = m.node_tree
        for ch in ("color", "normal"):
            nt.nodes.new("ShaderNodeTexImage").image = done[s][ch]
        _dress(m, "%s_%s" % (name, s), done[s], sets[s][1], coats[s])
        o.data.materials.append(m)
    o.data.polygons.foreach_set("material_index", np.array(index, np.int32)[where])
    if panes:
        for m in panes.data.materials:
            if m and m.name in {used[c].name for c in clear}:
                m.name = "%s_%s" % (name, m.name.split(".")[0])
        box_map(panes, (4, 4))
        shade(panes)
        o = join([o, panes], name)
    say("baked", name, len(done), "texture sets,", triangles(o), "triangles", max(side), "px")
    return o
