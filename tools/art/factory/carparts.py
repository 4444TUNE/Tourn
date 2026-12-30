"""Parts most vehicles share: lamps, mirrors, handles, wipers, plates, seats, steering wheels, springs, dampers, axles. Real sizes, our own shapes.

Every part is made where it belongs, in the car's own axes: x to the car's left, y backwards, z up. `m` is the recipe's dictionary of materials.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from . import bodywork as b
from . import uv
from .core import FONT
from .shapes import _capital, box, lathe, sweep

LAMP = "lamp"                                                 # which lamp a face belongs to, counted from 1
LAMPS = ("headLeft", "headRight", "tailLeft", "tailRight", "brakeLeft", "brakeRight", "turnLeft", "turnRight", "reverse", "dash", "parkLeft", "parkRight", "plate")      # the order in apps/game/src/vehicles/play/lamps.ts


def seg(detail, near, mid=None, far=None):
    """How round something is at each detail level."""
    return {"hi": near, 0: near, 1: mid or max(5, near // 2), 2: far or max(3, near // 5)}[detail]


def lit(o, lamp):
    """Say which lamp these faces are, so the game can light them."""
    a = o.data.attributes.get(LAMP) or o.data.attributes.new(LAMP, "INT", "FACE")
    a.data.foreach_set("value", [LAMPS.index(lamp) + 1] * len(o.data.polygons))
    return o


def lamp_strip(o):
    """Turn the lamp marks into a second texture layout: every face of lamp i sits in square i of a strip, and everything else in square 0, which stays dark."""
    marks, n = o.data.attributes.get(LAMP), len(LAMPS) + 1
    uv2 = o.data.uv_layers.new(name="Lamps", do_init=False).data
    for p in o.data.polygons:
        u = ((marks.data[p.index].value if marks else 0) + 0.5) / n
        for i in p.loop_indices:
            uv2[i].uv = (u, 0.5)
    if marks:
        o.data.attributes.remove(marks)
    o.data.uv_layers.active_index = 0
    return o


def bend(points, radius, steps):
    """A path with its corners rounded, for pipes and rails."""
    p = [Vector(q) for q in points]
    out = [p[0]]
    for a, c, d in zip(p, p[1:], p[2:]):
        u, v = (a - c), (d - c)
        lu, lv = u.length, v.length
        half = u.angle(v) / 2
        if steps < 1 or half > math.radians(88):
            out.append(c)
            continue
        reach = min(radius / math.tan(half), .49 * lu, .49 * lv)
        r = reach * math.tan(half)
        s, e = c + u / lu * reach, c + v / lv * reach
        mid = c + (u / lu + v / lv).normalized() * (r / math.sin(half))
        a0, a1 = s - mid, e - mid
        sweep_by = a0.angle(a1)
        axis = a0.cross(a1).normalized()
        out += [mid + Matrix.Rotation(sweep_by * i / steps, 3, axis) @ a0 for i in range(steps + 1)]
    out.append(p[-1])
    return out


def rod(name, points, radius, mat, sides=8, corner=0.03, steps=3):
    """Pipe, bar or hose through some points with bent corners."""
    ring = [(radius * math.cos(2 * math.pi * (i + .5) / sides), radius * math.sin(2 * math.pi * (i + .5) / sides)) for i in range(sides)]
    return sweep(name, ring, bend(points, corner, steps) if len(points) > 2 else [Vector(p) for p in points], mat, cut=12)


def letters(text, height, mat, spacing=1.0, res=2, thick=0.0, bold=0.0):
    """Flat lettering standing at the origin, facing -Y, `height` tall in capitals, its strokes fattened by `bold` of that. One-sided and light, for faces only ever seen from the front."""
    cu = bpy.data.curves.new("letters", "FONT")
    cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    cu.body, cu.align_x, cu.align_y, cu.space_character = text, "CENTER", "CENTER", spacing
    cu.size, cu.extrude, cu.resolution_u, cu.offset = height / _capital(cu.font), thick / 2, res, bold * height
    cu.fill_mode = "BOTH" if thick else "FRONT"
    o = bpy.data.objects.new("letters", cu)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.transform(Matrix.Rotation(math.radians(90), 4, "X"))
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    bm.normal_update()
    if not thick and sum(f.normal.y * f.calc_area() for f in bm.faces) > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    me.materials.append(mat)
    o = bpy.data.objects.new("letters", me)
    bpy.context.scene.collection.objects.link(o)
    return uv.fine(o, 0.4)                                    # one colour, so they need next to no texture


def round_lamp(at, r, m, detail, lamp, ring=None, sealed=False):
    """A round headlamp looking along -Y: a deep bright bowl, a bulb with its shield, a domed glass and a plated ring. `r` is the glass's radius.
    sealed: an old sealed beam instead, whose fluted glass hides the inside, so one solid dome in the material "beam" stands for all of it."""
    if detail == 2:
        o = lathe("lamp", [(r, .02), (r * .8, -.012), (0, -.022)][::-1], 8, m["beam" if sealed else "lens_clear"], "Y", at)
        if sum(p.normal.y * p.area for p in o.data.polygons) > 0:                 # an open dish has no outside of its own, and the game never draws a back
            o.data.flip_normals()
        return [lit(o, lamp)]
    n, out = seg(detail, 28, 14), []
    aimed = lambda o: b.stand(o, at, (90, 0, 0))              # made looking up, then turned to look forwards
    dome = [(0, .020), (r * .35, .018), (r * .7, .0115), (r * .93, .003), (r, -.004)] if detail == 0 else [(0, .020), (r * .75, .010), (r, -.004)]
    bowl = [(r * .97, -.004), (r * .95, -.016), (r * .82, -.045), (r * .62, -.068), (r * .36, -.084), (r * .17, -.088)] if detail == 0 else [(r * .97, -.004), (r * .74, -.055), (r * .2, -.086)]
    if sealed:
        out.append(lit(aimed(lathe("beam_glass", dome[::-1], n, m["beam"])), lamp))
    else:
        o = lathe("bowl", bowl[::-1], n, m["bowl"])
        if o.data.polygons[0].normal.z < 0:
            o.data.flip_normals()
        out.append(lit(aimed(o), lamp))
        out.append(lit(aimed(lathe("bulb", [(0, -.094), (r * .17, -.088), (r * .10, -.070), (r * .10, -.046), (0, -.042)], seg(detail, 10, 6), m["bowl"])), lamp))
        out.append(aimed(lathe("glass", dome[::-1], n, m["glass"])))
    lip = [(r * .965, -.002), (r * 1.0, .006), (r * 1.055, .007), (r * 1.10, .001), (r * 1.11, -.012)] if detail == 0 else [(r * .965, -.002), (r * 1.05, .007), (r * 1.11, -.012)]
    if sealed:                                                # its ring is a thin one, with the dark of the bucket showing round it
        lip = [(r * .985, -.002), (r * 1.002, .004), (r * 1.022, .004), (r * 1.035, -.012)] if detail == 0 else [(r * .965, -.002), (r * 1.02, .006), (r * 1.05, -.012)]
        out.append(aimed(lathe("bucket", [(r * 1.0, -.030), (r * 1.16, -.030)][::-1], n, m["void"])))
    o = lathe("ring", lip, n, ring or m["chrome"])
    if sum(p.normal.z for p in o.data.polygons) < 0:
        o.data.flip_normals()
    out.append(aimed(o))
    return out


def number_plate(at, m, detail, text, facing=0):
    """A 372 x 134 mm plate with its rolled edge, `facing` degrees round from the front."""
    w, h = .372, .134
    parts = [box("plate", (w, .003, h), (0, 0, 0), m["plate"], .0012, 1 if detail == 0 else 0)]
    if detail == 0:                                          # its rim and beads are a few millimetres wide: at the plate's own share of the picture they came out as dashes
        uv.fine(parts[0], 4, lambda at_, way: abs(way.y) < .9)
    if detail != 2:
        t = letters(text, .070, m["plate_ink"], 1.04, 2 if detail == 0 else 0)
        wide = max(v.co.x for v in t.data.vertices) - min(v.co.x for v in t.data.vertices)
        b.move(t, Matrix.Diagonal((min(1, .325 / wide), 1, 1, 1)))
        parts.append(b.stand(t, (0, -.0021, -.008)))
    if detail == 0:
        for z in (-h / 2 + .004, h / 2 - .004):
            parts.append(uv.fine(box("bead", (w - .008, .0036, .0035), (0, -.0012, z), m["plate"]), 4))
        t = letters("WESTERN AUSTRALIA", .0125, m["plate_ink"], 1.05, 0)
        parts.append(b.stand(t, (0, -.0021, .051)))
    return [b.stand(p, at, (0, 0, facing)) for p in parts]


def door_handle(skin, u, v, m, detail):
    """A pull-up handle in a dished surround, following the skin, 150 mm long."""
    line = b.shape([(u - .078, v - .024, .012), (u + .078, v - .024, .012), (u + .078, v + .024, .012), (u - .078, v + .024, .012)], seg(detail, 3, 1, 0))
    if detail == 2:
        return [b.panel("handle", skin, line, m["black"], roll=0, turn=0, steps=0, lift=.006, step=.2)]
    base = b.panel("handle_dish", skin, line, m["black"], roll=.0035, turn=.006, steps=1, lift=.0045, step=.2)
    pull = b.shape([(u - .064, v - .004, .008), (u + .064, v - .004, .008), (u + .064, v + .017, .008), (u - .064, v + .017, .008)], seg(detail, 3, 1))
    out = [base, b.panel("handle_pull", skin, pull, m["black"], roll=.005, turn=.012, steps=seg(detail, 2, 1), lift=.019, step=.2)]
    return out


def wiper(pivot, knuckle, tip, blade, up, m, detail):
    """A wiper parked on the glass: a chunky black boot over its pivot, an arm that is bright on top and black down its sides, and a blade that hangs by its middle from the arm's tip.

    Every point is on the glass; `up` is the way out of it. `blade` runs from one end to the other through as many points as it takes to follow the glass.
    """
    pivot, knuckle, tip, up = (Vector(q) for q in (pivot, knuckle, tip, up))
    blade = [Vector(q) for q in blade]
    up.normalize()
    if detail == 2:
        return []
    n, near = seg(detail, 8, 5), detail == 0
    out = [tapered("wiper_boot", [(*(pivot - up * .014), .024), (*(pivot + up * .009), .024), (*(pivot.lerp(knuckle, .40) + up * .022), .0165), (*(knuckle + up * .021), .0135)], m["black"], n, .02, seg(detail, 1, 0))]

    def faced(name, rows, mat, way, **kw):
        """A skin through `rows`, turned so that it looks the way `way` says for the middle of a face."""
        o = b.grid(name, rows, m[mat], smooth=35, **kw)
        if sum(way(p.center).dot(p.normal) * p.area for p in o.data.polygons) < 0:
            o.data.flip_normals()
        return o

    def bar(name, rows, mat, **kw):
        """The same for a bar, open or closed: it looks away from its own middle."""
        middles = [sum(r, Vector()) / len(r) for r in rows]
        return faced(name, rows, mat, lambda q: q - min(middles, key=lambda s: (s - q).length), **kw)

    run = [0.0]
    for q, r in zip(blade, blade[1:]):
        run.append(run[-1] + (r - q).length)

    def at(t):
        """A point that far along the blade, 0 to 1."""
        i = max(k for k in range(len(run) - 1) if k == 0 or run[k] <= t * run[-1])
        return blade[i].lerp(blade[i + 1], (t * run[-1] - run[i]) / (run[i + 1] - run[i]))

    def across(line, i, wide):
        return up.cross(line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized() * wide / 2

    # the arm: a channel, its bright top bent over black sides (st1)
    line, wide, high = [], [], []
    for t, w, h in (((-.04, .0215, .026), (.10, .0235, .026), (.45, .0170, .0240), (.78, .0088, .0215), (1, .0070, .0185)) if near else ((0, .019, .025), (1, .008, .018))):
        line.append(knuckle.lerp(tip, t))
        wide.append(w)
        high.append(h)
    sides = [across(line, i, w) for i, w in enumerate(wide)]
    out.append(faced("wiper_arm", [[p + up * h + s, p + up * h - s] for p, s, h in zip(line, sides, high)], "alu", lambda q: up))
    out.append(bar("wiper_channel", [[p + up * h + s, p + up * (h - .016) + s, p + up * (h - .016) - s, p + up * h - s] for p, s, h in zip(line, sides, high)], "black"))
    # the pressed bridge over the middle of the blade, bright, with dark holes through it: three, a wide one where the arm hooks on, and four
    spans = ((.19, .0125), (.235, .0155), (.50, .0155), (.788, .0155), (.813, .0125)) if near else ((.20, .0145), (.79, .0145))
    line = [at(t) + up * h for t, h in spans]
    rows = [[q + s - up * .0032, q + s, q - s, q - s - up * .0032] for q, s in ((q, across(line, i, .0105)) for i, q in enumerate(line))]
    out.append(bar("wiper_bridge", rows, "alu"))
    if near:
        for t0, t1 in ((.283, .303), (.327, .347), (.371, .391), (.560, .625), (.648, .667), (.689, .708), (.730, .749), (.768, .784)):
            line = [at(t) + up * .0161 for t in (t0, t1)]
            out.append(faced("wiper_hole", [[q + s, q - s] for q, s in ((q, across(line, i, .0052)) for i, q in enumerate(line))], "black", lambda q: up))
    for name, w, low, top, mat in (("wiper_blade", .0068, .0096, .0128, "black"), ("wiper_rubber", .0024, 0, .0100, "rubber")):
        side = [across(blade, i, w) for i in range(len(blade))]
        out.append(bar(name, [[q + s + up * low, q + s + up * top, q - s + up * top, q - s + up * low] for q, s in zip(blade, side)], mat, around=name == "wiper_blade", caps=name == "wiper_blade"))
    return out


def coil(foot, head, r, wire, turns, mat, detail):
    """A coil spring between two points."""
    foot, head = Vector(foot), Vector(head)
    n = round(seg(detail, 6, 6, 5) * turns)
    pts = [(r * math.cos(2 * math.pi * turns * i / n), r * math.sin(2 * math.pi * turns * i / n), 0) for i in range(n + 1)]
    line = [foot + (head - foot) * (i / n) + Vector(p) for i, p in enumerate(pts)]
    k = 3
    return sweep("coil", [(wire * math.cos(2 * math.pi * i / k), wire * math.sin(2 * math.pi * i / k)) for i in range(k)], line, mat, cut=24)


def damper(foot, head, m, detail, r=.026):
    """A shock absorber: the body at the foot, its shiny rod and a dust shroud at the head. Returns (moves with the axle, stays with the body)."""
    foot, head = Vector(foot), Vector(head)
    d, n = head - foot, seg(detail, 12, 7, 4)
    turn = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    up = lambda o: b.move(o, Matrix.Translation(foot) @ turn)
    long = d.length
    low = [up(lathe("damper", [(0, 0), (r, 0), (r, long * .52), (r * .5, long * .535), (0, long * .535)], n, m["damper"]))]
    high = [up(lathe("damper_rod", [(0, long * .45), (r * .34, long * .45), (r * .34, long), (0, long)], seg(detail, 8, 5, 3), m["plated"])),
            up(lathe("damper_shroud", [(r * .4, long * .985), (r * 1.18, long * .97), (r * 1.18, long * .62)][::-1], n, m["black"]))] if detail != 2 else []
    return low, high


def tapered(name, points, mat, sides=8, corner=0.0, steps=0):
    """A bar whose thickness changes along its length: (x, y, z, radius) points."""
    rows = []
    p = [Vector(q[:3]) for q in points]
    for i, q in enumerate(points):
        t = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
        s = t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((0, 1, 0))).normalized()
        w = t.cross(s)
        rows.append([p[i] + s * (q[3] * math.cos(a)) + w * (q[3] * math.sin(a)) for a in (2 * math.pi * (j + .5) / sides for j in range(sides))])
    o = b.grid(name, rows, mat, around=True, caps=True, smooth=45)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def cushion(name, sections, mat, sides=16, power=3.4, pipe=None):
    """Stuffed things: a run of (centre, half width, half height, tilt in degrees) slices along the part, each a soft-cornered box."""
    rows = []
    for (x, y, z), hw, hh, tilt in sections:
        ring = []
        for j in range(sides):
            a = 2 * math.pi * (j + .5) / sides
            c, s = math.cos(a), math.sin(a)                    # the points gather where it bends, so the corners come out round
            ring.append(Vector((x, y, z)) + Matrix.Rotation(math.radians(tilt), 3, "X") @ Vector((math.copysign(abs(c) ** (2 / power), c) * hw, 0, math.copysign(abs(s) ** (2 / power), s) * hh)))
        rows.append(ring)
    o = b.grid(name, rows, mat, around=True, caps=True, smooth=60)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def steering_wheel(at, tilt, r, m, detail):
    """A four-spoke wheel, turning about its own middle. tilt is how far the column leans from flat-on, in degrees: the top of the wheel is the part furthest from the driver."""
    k, n, parts = seg(detail, 8, 5, 3), seg(detail, 48, 16, 8), []       # the driver looks at it from arm's length all day
    rim = [Vector((r * math.cos(2 * math.pi * i / n), 0, r * math.sin(2 * math.pi * i / n))) for i in range(n)]
    parts.append(sweep("rim", [(.0140 * math.cos(2 * math.pi * i / k), .0125 * math.sin(2 * math.pi * i / k)) for i in range(k)], rim, m["vinyl"], closed=True, cut=8))
    if detail != 2:
        for a in (200, 340, 238, 302):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            parts.append(tapered("spoke", [(c * r * .2, .022, s * r * .2, .013), (c * r * .6, .014, s * r * .6, .0105), (c * r, 0, s * r, .009)], m["vinyl"], seg(detail, 6, 4)))
    pad = b.shape([(-.090, -.062, .030), (.090, -.062, .030), (.075, .050, .035), (-.075, .050, .035)], seg(detail, 4, 2, 0))
    parts.append(b.panel("horn_pad", lambda u, v: (u, -.020 * (1 - (u / .11) ** 2) * (1 - (v / .08) ** 2) + .002, v), [(p[0], p[1]) for p in pad], m["vinyl"], roll=.008 if detail == 0 else 0, turn=.045, steps=2 if detail == 0 else 0, step=.06 if detail == 0 else .2))
    face = Matrix.Translation(at) @ Matrix.Rotation(math.radians(180), 4, "Z") @ Matrix.Rotation(math.radians(-tilt), 4, "X")
    return [b.move(p, face) for p in parts]
