"""The Tour'n Aus Blender kit: one set of parts, materials and export steps, so every model comes out the same way.

Import it from an asset script and run that script with the pinned Blender Python (design/art/blender-standard.md):

    python tools/art/assets/roo_sign.py -- /path/to/output

Units are metres. Models stand on z = 0 and face -Y in Blender, which is +Z in the exported file.
An asset is a function build(detail) that returns one joined object: "hi" is the version detail is baked from,
0, 1 and 2 are the near, mid and far versions the game loads. finish() does the rest.
"""
import json
import math
import os
import time

import bpy  # first: the other Blender modules only exist once this has loaded
import bmesh
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
FONT = os.path.join(HERE, "overpass-bold.ttf")
T0 = time.time()


def say(*a):
    print("KIT %6.1fs" % (time.time() - T0), *a, flush=True)


def standard():
    """The shared numbers, tools/art/standard.json."""
    with open(os.path.join(ROOT, "tools/art/standard.json")) as f:
        return json.load(f)


def start():
    """An empty scene in metres, set up for baking."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system, sc.unit_settings.scale_length = "METRIC", 1.0
    sc.render.engine, sc.cycles.device = "CYCLES", "CPU"
    return sc


# ---------------------------------------------------------------- geometry

def solid(name, bm, mat, smooth=35):
    """Close a bmesh into an object, with smooth shading broken only at real corners."""
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        me.materials.append(mat)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(smooth))
    return o


def round_edges(bm, radius, steps, angle=40):
    """Round every edge sharper than angle. Nothing man-made leaves the kit with a knife edge."""
    if steps and radius:
        edges = [e for e in bm.edges if len(e.link_faces) == 2 and math.degrees(e.calc_face_angle(0)) > angle]
        bmesh.ops.bevel(bm, geom=edges, offset=radius, segments=steps, profile=0.5, affect="EDGES", clamp_overlap=True)


def rounded_outline(points, radius, steps):
    """A 2D outline with its corners rounded to radius."""
    out, n = [], len(points)
    for i in range(n):
        p, a, b = Vector(points[i]), Vector(points[i - 1]), Vector(points[(i + 1) % n])
        u, v = (a - p).normalized(), (b - p).normalized()
        half = math.acos(max(-1, min(1, u.dot(v)))) / 2
        if steps < 1 or radius <= 0:
            out.append(p)
            continue
        c = p + (u + v).normalized() * (radius / math.sin(half))
        s, e = p + u * (radius / math.tan(half)) - c, p + v * (radius / math.tan(half)) - c
        a0, sweep = math.atan2(s.y, s.x), s.angle_signed(e)
        for k in range(steps + 1):
            t = a0 - sweep * k / steps
            out.append(c + Vector((math.cos(t), math.sin(t))) * radius)
    return out


def plate(name, outline, thick, mat, y=0.0, edge=0.0, steps=0):
    """A flat sheet cut to an (x, z) outline, its front face at y, thickness running back (+Y)."""
    bm = bmesh.new()
    front = [bm.verts.new((p[0], y, p[1])) for p in outline]
    back = [bm.verts.new((p[0], y + thick, p[1])) for p in outline]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    for i in range(len(front)):
        j = (i + 1) % len(front)
        bm.faces.new((front[i], back[i], back[j], front[j]))
        if i % max(1, len(front) // 4) == 0:               # cut the thin rim into strips so it packs tightly
            bm.edges.get((front[i], back[i])).seam = True
    if steps:
        rim = [e for e in bm.edges if (e.verts[0] in front) == (e.verts[1] in front)]
        bmesh.ops.bevel(bm, geom=rim, offset=edge, segments=steps, profile=0.5, affect="EDGES", clamp_overlap=True)
    return solid(name, bm, mat)


def box(name, size, at, mat, edge=0.0, steps=0):
    """A box centred at `at`, with rounded edges."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=size)
    round_edges(bm, edge, steps)
    bmesh.ops.translate(bm, verts=bm.verts, vec=at)
    return solid(name, bm, mat)


def lathe(name, profile, seg, mat, axis="Z", at=(0, 0, 0), smooth=35, cuts=()):
    """Spin a profile of (radius, height) pairs. A zero radius closes the end. `cuts` marks texture seams at those profile rows."""
    bm = bmesh.new()
    rings = []
    for r, h in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, h))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), h)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            f = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            f = [v for k, v in enumerate(f) if v not in f[:k]]
            if len(f) > 2:
                bm.faces.new(f)
    for k in cuts:
        for i in range(seg):
            bm.edges.get((rings[k][i], rings[k][(i + 1) % seg])).seam = True
    for a, b in zip(rings, rings[1:]):
        if len(a) > 1 and len(b) > 1:
            bm.edges.get((a[0], b[0])).seam = True
    turn = {"Z": Matrix(), "Y": Matrix.Rotation(math.radians(90), 4, "X"), "X": Matrix.Rotation(math.radians(90), 4, "Y")}[axis]
    bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ turn, verts=bm.verts)
    return solid(name, bm, mat, smooth)


def tube(name, outline, rows, mat, cuts=()):
    """A hollow post or rail: a closed (x, y) outline stood up through the heights in `rows`. Open at both ends, so cap it or bury it."""
    bm = bmesh.new()
    rings = [[bm.verts.new((p[0], p[1], z)) for p in outline] for z in rows]
    n = len(outline)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        bm.edges.get((a[0], b[0])).seam = True
    for k in cuts:
        for i in range(n):
            bm.edges.get((rings[k][i], rings[k][(i + 1) % n])).seam = True
    return solid(name, bm, mat)


def bolt(at, size, mat, detail, toward=-1):
    """A hex bolt head and washer on a face that looks along Y. size is the thread diameter."""
    y = lambda d: at[1] + toward * d
    s, parts = size, []
    hexa = [(0.90 * s * math.cos(math.pi / 3 * k + 0.3), 0.90 * s * math.sin(math.pi / 3 * k + 0.3)) for k in range(6)]
    if detail in ("hi", 0):
        n = 32 if detail == "hi" else 10
        parts.append(lathe("washer", [(1.15 * s, 0), (1.15 * s, 0.16 * s), (1.08 * s, 0.22 * s), (0, 0.22 * s)], n, mat, "Y" if toward < 0 else "Y", (0, 0, 0)))
        if toward > 0:
            parts[-1].data.transform(Matrix.Scale(-1, 4, (0, 1, 0)))
            parts[-1].data.flip_normals()
        parts[-1].data.transform(Matrix.Translation(at))
    p = plate("bolt", [(at[0] + a, at[2] + b) for a, b in hexa], 0.62 * s, mat, min(y(0.2 * s), y(0.82 * s)),
              0.10 * s, {"hi": 3, 0: 1}.get(detail, 0))
    return parts + [p]


def drawn(name, points, thick, mat, y, detail=12, closed=True):
    """A flat symbol from hand-placed points, joined by a smooth curve. Points with a third value True are sharp corners."""
    pts, n, out = [Vector(p[:2]) for p in points], len(points), []
    sharp = [len(p) > 2 and p[2] for p in points]
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        m1 = (p2 - p1) if sharp[i] else (p2 - p0) / 2
        m2 = (p2 - p1) if sharp[(i + 1) % n] else (p3 - p1) / 2
        for k in range(detail):
            t = k / detail
            out.append((2 * t**3 - 3 * t**2 + 1) * p1 + (t**3 - 2 * t**2 + t) * m1 + (-2 * t**3 + 3 * t**2) * p2 + (t**3 - t**2) * m2)
    return plate(name, out, thick, mat, y)


def words(text, height, at, thick, mat, spacing=1.0):
    """Lettering in the road-sign face, `height` metres tall in capitals, centred at (x, y, z) and facing -Y."""
    cu = bpy.data.curves.new("words", "FONT")
    cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    cu.body, cu.align_x, cu.align_y, cu.space_character = text, "CENTER", "CENTER", spacing
    cu.size, cu.extrude, cu.resolution_u = height / 0.70, thick / 2, 6
    o = bpy.data.objects.new("words", cu)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.transform(Matrix.Translation(at) @ Matrix.Rotation(math.radians(90), 4, "X"))
    me.materials.clear()
    me.materials.append(mat)
    o = bpy.data.objects.new("words", me)
    bpy.context.scene.collection.objects.link(o)
    return o


def join(parts, name):
    """Make one object of many."""
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    return o


def triangles(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


# ---------------------------------------------------------------- materials

def colour(hexa):
    """A screen colour such as '#A4502C' as Blender's linear light values."""
    v = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v) + (1.0,)


class Surface:
    """A procedural material that is later baked to textures. Values are node sockets or plain numbers."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.nt = self.mat.node_tree
        self.out = self.nt.nodes["Principled BSDF"]
        geo = self.nt.nodes.new("ShaderNodeNewGeometry")
        self.where, self.facing = geo.outputs["Position"], geo.outputs["Normal"]
        self.base, self.rough, self.metal, self.height = (0.5, 0.5, 0.5, 1), 0.5, 0.0, None

    def node(self, kind, **settings):
        n = self.nt.nodes.new("ShaderNode" + kind)
        for k, v in settings.items():
            setattr(n, k, v)
        return n

    def put(self, value, socket):
        if hasattr(value, "links"):
            self.nt.links.new(value, socket)
        else:
            socket.default_value = value

    def math(self, op, a, b=0.0, clamp=True):
        n = self.node("Math", operation=op, use_clamp=clamp)
        self.put(a, n.inputs[0])
        self.put(b, n.inputs[1])
        return n.outputs[0]

    def mix(self, amount, a, b):
        """Blend colours (tuples of 4 or sockets) by amount."""
        n = self.node("Mix", data_type="RGBA")
        self.put(amount, n.inputs[0])
        self.put(a, n.inputs[6])
        self.put(b, n.inputs[7])
        return n.outputs[2]

    def blend(self, amount, a, b):
        """Blend plain numbers by amount."""
        n = self.node("Mix", data_type="FLOAT")
        self.put(amount, n.inputs[0])
        self.put(a, n.inputs[2])
        self.put(b, n.inputs[3])
        return n.outputs[0]

    def step(self, value, lo, hi):
        """0 below lo, 1 above hi, smooth between."""
        n = self.node("MapRange", interpolation_type="SMOOTHSTEP")
        self.put(value, n.inputs[0])
        n.inputs[1].default_value, n.inputs[2].default_value = lo, hi
        return n.outputs[0]

    def noise(self, size, detail=5, stretch=(1, 1, 1), rough=0.55, seed=0.0):
        """Noise whose features are about `size` metres across, stretched along x, y, z."""
        m = self.node("Mapping")
        self.put(self.where, m.inputs["Vector"])
        m.inputs["Scale"].default_value = [1 / (size * s) for s in stretch]
        m.inputs["Location"].default_value = (seed, seed * 1.7, seed * 2.3)
        n = self.node("TexNoise")
        self.put(m.outputs[0], n.inputs["Vector"])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = 1.0, detail, rough
        return n.outputs[0]

    def hollow(self, reach):
        """1 deep in corners and gaps, 0 in the open."""
        n = self.node("AmbientOcclusion", samples=3)
        n.inputs["Distance"].default_value = reach
        return self.math("SUBTRACT", 1.0, n.outputs["AO"])

    def edges(self, radius):
        """1 along outside edges, where paint wears first."""
        b = self.node("Bevel", samples=4)
        b.inputs["Radius"].default_value = radius
        d = self.node("VectorMath", operation="DOT_PRODUCT")
        self.put(b.outputs[0], d.inputs[0])
        self.put(self.facing, d.inputs[1])
        return self.step(self.math("SUBTRACT", 1.0, d.outputs["Value"]), 0.01, 0.08)

    def upness(self):
        """1 where the surface faces the sky, where dust settles."""
        s = self.node("SeparateXYZ")
        self.put(self.facing, s.inputs[0])
        return self.step(s.outputs[2], 0.25, 0.95)

    def level(self):
        """Height above the ground in metres."""
        s = self.node("SeparateXYZ")
        self.put(self.where, s.inputs[0])
        return s.outputs[2]

    def weather(self, dust="#A4623F", amount=0.5, splash=0.5):
        """Dust where dust goes: on top, in corners, in run-off streaks, and thrown up from the road to `splash` metres."""
        breakup = self.step(self.noise(0.035, 9, rough=0.68, seed=3), 0.30, 0.72)
        streaks = self.step(self.noise(0.012, 5, (1, 1, 22), seed=9), 0.46, 0.80)
        film = self.math("MULTIPLY", self.step(self.noise(0.45, 4, seed=5), 0.25, 0.85), 0.16)
        low = self.math("SUBTRACT", 1.0, self.step(self.level(), 0.02, splash))
        d = self.math("ADD", self.math("MULTIPLY", self.upness(), 0.85), self.math("MULTIPLY", self.hollow(0.03), 0.9))
        d = self.math("ADD", d, self.math("MULTIPLY", low, 0.75))
        d = self.math("MULTIPLY", d, self.blend(breakup, 0.45, 1.0))
        d = self.math("ADD", self.math("ADD", d, film), self.math("MULTIPLY", streaks, 0.16))
        d = self.math("MULTIPLY", d, amount * 1.4)
        tone = self.mix(self.noise(0.02, 6, seed=7), colour(dust), tuple(min(1, x * 1.5) for x in colour(dust)[:3]) + (1,))
        self.base = self.mix(d, self.base, tone)
        self.rough = self.blend(d, self.rough, 0.93)
        self.metal = self.math("MULTIPLY", self.metal, self.math("SUBTRACT", 1.0, self.step(d, 0.35, 0.6)))
        return self

    def done(self, round_radius=0.0, bump=0.0006):
        """Wire it up. round_radius softens the shading of every edge; bump is the depth of the fine relief in metres."""
        self.put(self.base, self.out.inputs["Base Color"])
        self.put(self.rough, self.out.inputs["Roughness"])
        self.put(self.metal, self.out.inputs["Metallic"])
        last = None
        if round_radius:
            b = self.node("Bevel", samples=4)
            b.inputs["Radius"].default_value = round_radius
            last = b.outputs[0]
        if self.height is not None:
            u = self.node("Bump")
            u.inputs["Strength"].default_value, u.inputs["Distance"].default_value = 1.0, bump
            self.put(self.height, u.inputs["Height"])
            if last:
                self.put(last, u.inputs["Normal"])
            last = u.outputs[0]
        if last:
            self.put(last, self.out.inputs["Normal"])
        return self.mat


def galvanised(name="galvanised", dust=0.45, splash=0.5):
    """Hot-dip galvanised steel that has been outside for years: dull zinc, faint spangle, white bloom, dust."""
    s = Surface(name)
    v = s.node("TexVoronoi", feature="F1")
    s.put(s.where, v.inputs["Vector"])
    v.inputs["Scale"].default_value = 90
    spangle = s.node("SeparateColor")
    s.put(v.outputs["Color"], spangle.inputs[0])
    patch = s.step(s.noise(0.09, 6), 0.35, 0.7)
    s.base = s.mix(patch, s.mix(spangle.outputs[0], colour("#9DA1A2"), colour("#B4B7B6")), colour("#8B8F8F"))
    s.rough = s.blend(patch, s.blend(spangle.outputs[0], 0.38, 0.52), 0.66)
    s.metal = 1.0
    s.height = s.noise(0.004, 3)
    return s.weather(amount=dust, splash=splash).done(0.0012, 0.00012)


def painted(name, hexa, rough=0.45, chips=0.5, under="#6E7072", under_metal=1.0, dust=0.45, fade=0.12, splash=0.5, film=False):
    """Paint on metal: sun-faded, worn through at the edges, dusty. film=True for stuck-on sheeting and lettering, which fades but has no edge to chip."""
    s = Surface(name)
    base = colour(hexa)
    pale = tuple(x + (0.62 - x) * fade * 1.4 for x in base[:3]) + (1,)
    big = s.step(s.noise(0.30, 5, seed=1), 0.25, 0.8)
    s.base = s.mix(big, base, pale)
    s.rough = s.blend(s.noise(0.05, 5, seed=2), rough - 0.07, rough + 0.12)
    worn = 0.0 if film else s.math("MULTIPLY", s.edges(0.003), s.step(s.noise(0.007, 5, seed=4), 0.62 - 0.22 * chips, 0.72 - 0.2 * chips))
    s.base = s.mix(worn, s.base, colour(under))
    s.metal = s.math("MULTIPLY", s.step(worn, 0.4, 0.6), under_metal)
    s.height = s.math("SUBTRACT", s.math("MULTIPLY", s.noise(0.006, 4), 0.35), worn)
    return s.weather(amount=dust, splash=splash).done(0 if film else 0.0010, 0.00018)


def moulded(name, hexa, rough=0.55, dust=0.5, splash=0.6):
    """Moulded plastic that has sat in the sun."""
    s = Surface(name)
    chalk = s.step(s.noise(0.12, 6, seed=1), 0.3, 0.75)
    base = colour(hexa)
    s.base = s.mix(chalk, base, tuple(x + (0.75 - x) * 0.10 for x in base[:3]) + (1,))
    s.rough = s.blend(chalk, rough, rough + 0.18)
    scuffs = s.step(s.noise(0.010, 4, (1, 1, 9), seed=6), 0.60, 0.72)
    s.base = s.mix(s.math("MULTIPLY", scuffs, 0.35), s.base, tuple(x * 0.55 for x in base[:3]) + (1,))
    s.height = s.math("SUBTRACT", s.math("MULTIPLY", s.noise(0.003, 3), 0.5), scuffs)
    return s.weather(amount=dust, splash=splash).done(0.0015, 0.00015)


def concrete(name, dust=0.42, splash=0.05):
    """Rough hand-poured concrete, half buried in dust."""
    s = Surface(name)
    s.base = s.mix(s.step(s.noise(0.06, 7, seed=1), 0.3, 0.75), colour("#8F897E"), colour("#ADA697"))
    pits = s.step(s.noise(0.008, 4, seed=2), 0.60, 0.68)
    s.base = s.mix(s.math("MULTIPLY", pits, 0.5), s.base, colour("#6A645A"))
    s.rough = s.blend(s.noise(0.03, 5, seed=3), 0.82, 0.96)
    s.height = s.math("SUBTRACT", s.math("MULTIPLY", s.noise(0.012, 7, seed=4), 0.8), pits)
    return s.weather(amount=dust, splash=splash).done(0.004, 0.0014)


# ---------------------------------------------------------------- unwrap, bake, export

def unwrap(o, px, angle=50):
    """Cut texture seams at real corners and at marked rings, flatten, and pack at one even scale."""
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for e in bm.edges:
        if len(e.link_faces) != 2 or math.degrees(e.calc_face_angle(0)) > angle:
            e.seam = True
    bm.to_mesh(o.data)
    bm.free()
    if not o.data.uv_layers:
        o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=3.0 / px, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")


def _gltf_occlusion(nt, socket):
    """The exporter reads baked shade from a node group with this name."""
    g = bpy.data.node_groups.get("glTF Material Output")
    if not g:
        g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        g.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    n = nt.nodes.new("ShaderNodeGroup")
    n.node_tree = g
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
        a[..., :3] = v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6) / 2 + 0.5
    a[..., 3] = 1
    out = bpy.data.images.new(image.name, n, n, float_buffer=False)
    out.colorspace_settings.name = image.colorspace_settings.name
    out.pixels = a.ravel()
    return out


def bake(low, high, px, reach=0.004):
    """Bake colour, roughness, metal, normals and shade from the detailed version onto a game version."""
    unwrap(low, px)
    sc, sources = bpy.context.scene, [m for m in high.data.materials if m]
    m = bpy.data.materials.new(low.name)
    m.use_nodes, m.use_backface_culling = True, True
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
            bpy.data.images.remove(i)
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
    say("baked", low.name, "%d px" % px, triangles(low), "triangles")


def export(objects, path, textures=True):
    """Write a GLB: metres, Y up, PNG textures (this is the master; the game's build step compresses it)."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.hide_render = False
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_image_format="WEBP" if textures else "NONE", export_image_quality=92,
                              export_materials="EXPORT" if textures else "NONE", export_animations=False)


def finish(out, build, collision, record, textures):
    """Build every version of an asset, bake, export and write its record. Returns the record's path.

    build(detail) makes one version; collision() returns simple closed convex shapes; textures is the size per version.
    """
    os.makedirs(out, exist_ok=True)
    name = record["id"]
    high = build("hi")
    say(name, "hi", triangles(high), "triangles")
    for i, px in enumerate(textures):
        low = build(i)
        low.name = low.data.name = "%s_lod%d" % (name, i)
        bake(low, high, px)
        export([low], "%s/%s.lod%d.glb" % (out, name, i))
    export(collision(), "%s/%s.col.glb" % (out, name), textures=False)
    record = dict(record, uv="unique", blender=bpy.app.version_string)
    path = "%s/%s.asset.json" % (out, name)
    with open(path, "w") as f:
        json.dump(record, f, indent=1)
        f.write("\n")
    bpy.ops.wm.save_as_mainfile(filepath="%s/%s.blend" % (out, name), compress=True)
    say("wrote", path)
    return path
