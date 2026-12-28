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
LAMPS = ("headLeft", "headRight", "tailLeft", "tailRight", "brakeLeft", "brakeRight", "turnLeft", "turnRight", "reverse", "dash")      # the order in apps/game/src/vehicles/play/lamps.ts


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
        lip = [(r * .965, -.002), (r * .995, .005), (r * 1.035, .005), (r * 1.05, -.012)] if detail == 0 else [(r * .965, -.002), (r * 1.02, .006), (r * 1.05, -.012)]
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
    if detail != 2:
        t = letters(text, .070, m["plate_ink"], 1.04, 2 if detail == 0 else 0)
        wide = max(v.co.x for v in t.data.vertices) - min(v.co.x for v in t.data.vertices)
        b.move(t, Matrix.Diagonal((min(1, .325 / wide), 1, 1, 1)))
        parts.append(b.stand(t, (0, -.0021, -.008)))
    if detail == 0:
        for z in (-h / 2 + .004, h / 2 - .004):
            parts.append(box("bead", (w - .008, .0036, .0035), (0, -.0012, z), m["plate"]))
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


def wiper(pivot, knuckle, tip, end_a, end_b, meet, up, m, detail):
    """A wiper parked on the glass: a chunky black boot over its pivot, a flat bright arm that narrows from the knuckle to the tip, and a blade from end_a to end_b that hangs from a bridge around `meet`.

    Every point is on the glass; `up` is the way out of it.
    """
    pivot, knuckle, tip, a, d, meet, up = (Vector(q) for q in (pivot, knuckle, tip, end_a, end_b, meet, up))
    up.normalize()
    if detail == 2:
        return []
    n, way = seg(detail, 8, 5), (d - a).normalized()
    out = [tapered("wiper_boot", [(*(pivot - up * .012), .019), (*(pivot + up * .010), .018), (*(pivot.lerp(knuckle, .35) + up * .024), .015), (*(knuckle + up * .023), .0125)], m["black"], n, .02, seg(detail, 1, 0))]

    def bar(name, rows, mat):
        """A strip through `rows` of corners, faced away from its own middle."""
        o = b.grid(name, rows, m[mat], around=True, caps=True, smooth=35)
        middles = [sum(r, Vector()) / len(r) for r in rows]
        if sum((p.center - min(middles, key=lambda q: (q - p.center).length)).dot(p.normal) * p.area for p in o.data.polygons) < 0:
            o.data.flip_normals()
        return o

    def flat(name, wide, high, line, mat):
        """A strip `wide` by `high`, lying flat on the glass whichever way that slopes."""
        side = up.cross(line[-1] - line[0]).normalized() * wide / 2
        return bar(name, [[q - side - up * high / 2, q + side - up * high / 2, q + side + up * high / 2, q - side + up * high / 2] for q in line], mat)

    rows = []
    for t, wide, high in (((-.04, .0085, .024), (.10, .0100, .026), (.45, .0075, .024), (.92, .0042, .020), (1, .0038, .015)) if detail == 0 else ((0, .0095, .025), (1, .004, .016))):
        p, side = knuckle.lerp(tip, t), up.cross(tip - knuckle).normalized()
        rows.append([p + side * wide + up * (high - .005), p + side * wide * .8 + up * high, p - side * wide * .8 + up * high, p - side * wide + up * (high - .005)])
    out.append(bar("wiper_arm", rows, "alu"))
    long = (d - a).length                                    # a bright pressed bridge along all but the ends of the blade, close down on it, with dark holes through it
    out.append(flat("wiper_bridge", .0105, .0032, [a + way * long * t + up * h for t, h in ((.12, .0130), (.16, .0155), (.84, .0155), (.88, .0130))], "alu"))
    if detail == 0:
        for t in (.22, .29, .36, .64, .71, .78):
            if abs((a + way * long * t - meet).dot(way)) > .03:
                out.append(flat("wiper_hole", .0048, .0008, [a + way * (long * t + q) + up * .0174 for q in (-.011, .011)], "black"))
    out.append(flat("wiper_blade", .0068, .0032, [a + up * .0115, d + up * .0115], "black"))
    out.append(flat("wiper_rubber", .0024, .0104, [a + up * .0052, d + up * .0052], "rubber"))
    return out


def coil(foot, head, r, wire, turns, mat, detail):
    """A coil spring between two points."""
    foot, head = Vector(foot), Vector(head)
    n = round(seg(detail, 6, 6, 5) * turns)
    pts = [(r * math.cos(2 * math.pi * turns * i / n), r * math.sin(2 * math.pi * turns * i / n), 0) for i in range(n + 1)]
    line = [foot + (head - foot) * (i / n) + Vector(p) for i, p in enumerate(pts)]
    k = seg(detail, 4, 4, 3)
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
