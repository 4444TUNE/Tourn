"""What a 4x4 stands on: a ladder frame, live axles on coils or leaves or an independent front end, shafts, gearbox and transfer case, exhaust and tank.

Axles hang on bones. Springs, arms and shafts share their points between the axle and the body, so they stretch and swing as the wheels move. Frames are laid out from a few heights along
the car; they are the published wheelbase, track and spring layout of the real one, and its brackets and pipes are placed to suit, not measured.
"""
import math

from factory import bodywork as b
from factory import carparts as c_
from factory import uv
from factory.shapes import box, lathe, rib, sweep
from mathutils import Matrix, Vector

from .car import facing, soft_box


def spread(c, o, axle, share):
    """Tie a part to an axle by share(point) and to the body by the rest."""
    b.bind(o, axle, share)
    b.bind(o, "body", lambda p: 1 - share(p))
    c.parts.append((None, o))


class Frame:
    """The ladder frame. line [(y, z), ...] is the middle of a rail from nose to tail; out [(y, x), ...] how far out it runs."""

    def __init__(self, c, line, out, wide=.072, high=.130, cross=(), mounts=(), mount_out=.16):
        self.z, self.x = b.through(line), b.through(out)
        self.c, m = c, c.m
        if c.far:
            y0, y1 = line[0][0], line[-1][0]
            c.add(box("rail", (wide, y1 - y0, high), (self.x(0), (y0 + y1) / 2, self.z(0)), m["frame"]), both=True)
            return
        ys = [line[0][0] + (line[-1][0] - line[0][0]) * i / (26 if c.near else 12) for i in range(27 if c.near else 13)]
        w, h, q = wide / 2, high / 2, .004
        ring = [(-w + q, -h), (w - q, -h), (w, -h + q), (w, h - q), (w - q, h), (-w + q, h), (-w, h - q), (-w, -h + q)] if c.near else [(-w, -h), (w, -h), (w, h), (-w, h)]
        o = b.grid("rail", [[(self.x(y) + e, y, self.z(y) + u) for e, u in ring] for y in ys], m["frame"], around=True, caps=True, smooth=35, flip=True)
        c.add(o, both=True)
        for y, r, *drop in cross:
            z = self.z(y) - (drop[0] if drop else 0)
            c.add(c_.rod("cross", [(-self.x(y), y, z), (self.x(y), y, z)], r, m["frame"], c_.seg(c.detail, 10, 6)))
        if c.near:
            for y in mounts:
                z = self.z(y)
                c.add([box("outrigger", (mount_out, .070, .050), (self.x(y) + wide / 2 + mount_out / 2 - .01, y, z), m["frame"]), lathe("mount", [(.034, 0), (.034, .040)], 8, m["hose"], "Z", (self.x(y) + mount_out, y, z + .024))], both=True)


def live_axle(c, bone, y, z, track, rail, diff=0.0, front=False, spring="coil", sx=.49, top=None, steer=True, drum=False, disc=.150, arms=True, leaf=(.66, .60), eye=None, tube=.044, pot=1.0):
    """A beam axle with its diff, hubs, brakes, springs, dampers, arms and steering. rail is the Frame.

    diff   how far off the middle its housing sits, positive to the car's left; pot how big it is
    spring "coil" on arms, or "leaf": leaf = (ahead, behind) lengths; eye (z ahead, z behind) heights of its ends
    """
    m, d, near = c.m, c.detail, c.near
    n, few = c_.seg(d, 11, 8, 5), c_.seg(d, 8, 6, 4)
    half = track / 2
    with c.riding(bone):
        c.add(c_.rod("beam", [(-half + .13, y, z), (half - .13, y, z)], tube, m["cast"], n))
        ball = [(0, -.165), (.060, -.160), (.108, -.118), (.128, -.050), (.135, .012), (.135, .030), (.112, .046), (.060, .058), (.046, .110), (.046, .150), (.058, .152), (.058, .162), (0, .162)]
        ball = [(r * pot, q * pot) for r, q in (ball if near else [ball[i] for i in (0, 2, 4, 6, 8, 9, 12)] if d == 1 else [ball[i] for i in (0, 3, 6, 12)])]
        c.add(b.stand(lathe("diff", ball, n, m["cast"]), (diff, y, z + .005), (-90 if front else 90, 0, 0)))
        if c.far:
            return
        for s in (-1, 1):
            if front:
                shape = [(.050, 0), (.082, .018), (.092, .050), (.086, .085), (.050, .105)]
                c.add(lathe("swivel", shape if s > 0 else [(r, -q) for r, q in shape[::-1]], n, m["cast"], "X", (s * (half - .235), y, z)))
            c.add(lathe("hub_case", [(0, -.03), (.070, -.03), (.074, .03), (.060, .05), (0, .05)], n, m["cast"], "X", (s * (half - .100), y, z)))
            if drum:
                c.add(lathe("drum", [(0, -.035), (.150, -.035), (.157, -.025), (.157, .025), (.150, .035), (0, .035)] if near else [(0, -.035), (.155, -.03), (.155, .03), (0, .035)], c_.seg(d, 18, 12), m["cast"], "X", (s * (half - .115), y, z)))
            else:
                c.add(lathe("disc", [(.080, -.012), (disc, -.012), (disc, .012), (.080, .012)], c_.seg(d, 22, 14), m["plated"], "X", (s * (half - .115), y, z)))
                if near:
                    c.add(box("caliper", (.075, .080, .160), (s * (half - .115), y + (.118 if front else -.118), z + .030), m["cast"], .010, 2))
    # springs
    if spring == "coil":
        head = top or rail.z(y) + .11
        lo, sy = z + .072, y + (-.045 if front else .050)
        for s in (-1, 1):
            o = c_.coil((s * sx, sy, lo), (s * sx, sy, head), .060, .0076, 5.5 if front else 5, m["spring"], d)
            spread(c, o, bone, lambda p: max(0, min(1, 1 - (p.z - lo) / (head - lo))))
            c.add([box("spring_seat", (.130, .130, .022), (s * sx, sy, lo - .010), m["frame"], .008, 1 if near else 0)], bone)
            c.add(box("spring_tower", (.140, .160, .055), (s * sx, sy, head + .018), m["frame"], .010, 1 if near else 0))
    else:
        leaves(c, bone, y, z, sx, leaf, eye or (rail.z(y - leaf[0]) - .09, rail.z(y + leaf[1]) - .12), up=rail.z(y) > z + .12)
    for s in (-1, 1):
        if front:
            foot, over = (s * (half - .185), y + .110, z + .02), (s * (half - .300), y + .115, rail.z(y) + .27)
        else:
            foot, over = (s * (half - .220), y - .10, z - .03), (s * (half - .340), y - .20, rail.z(y) + .05)
        low, high = c_.damper(foot, over, m, d)
        c.add(low, bone)
        c.add(high, "body")
    if arms and spring == "coil":
        ahead = lambda y0, y1: (lambda p: max(0, min(1, (p.y - y1) / (y0 - y1))))
        for s in (-1, 1):
            rx = rail.x(y) + .01
            if front:
                end = y + .92
                spread(c, c_.rod("radius_arm", [(s * rx, y - .10, z + .015), (s * rx, y + .10, z - .010), (s * (rx - .05), y + .55, z + .07), (s * (rx - .06), end, rail.z(end) - .06)], .026, m["frame"], few, .10, 2), bone, ahead(y + .05, end))
            else:
                end = y - .90
                spread(c, c_.rod("trailing_arm", [(s * (rx - .04), y, z - .075), (s * (rx - .03), end, rail.z(end) - .06)], .023, m["frame"], few), bone, ahead(y, end))
                spread(c, c_.rod("top_link", [(s * (rx - .13), y, z + .11), (s * (rx - .10), y - .50, rail.z(y - .5) + .02)], .018, m["frame"], few), bone, ahead(y, y - .50))
    across = lambda x0, x1: (lambda p: max(0, min(1, (p.x - x1) / (x0 - x1))))
    if spring == "coil":
        off = -.140 if front else .175
        spread(c, c_.rod("panhard", [(.480, y + off, z + .055), (.10, y + off, z + .115), (-rail.x(y), y + off, rail.z(y) - .07)], .0150, m["frame"], few, .2, 1), bone, across(.48, -rail.x(y)))
    if front and steer:
        c.add(c_.rod("tie_rod", [(-half + .175, y + .155, z - .035), (half - .175, y + .155, z - .035)], .0150, m["plated"], few), bone)
        spread(c, c_.rod("drag_link", [(half - .215, y - .165, z + .070), (-rail.x(y) + .01, y - .190, rail.z(y) - .06)], .0140, m["plated"], few), bone, across(half - .215, -rail.x(y) + .01))
        if near:
            c.add(c_.rod("steering_damper", [(-.30, y + .185, z - .030), (.12, y + .185, z - .030)], .020, m["damper"], 8), bone)
            c.add(box("steering_box", (.100, .180, .140), (-rail.x(y) - .035, y - .190, rail.z(y) + .01), m["cast"], .014, 2))


def leaves(c, bone, y, z, x, leaf, eye, up=True, count=5, wide=.070):
    """A pack of leaves each side, with its plates, bolts and shackle. Each leaf is shorter than the one over it; the top one reaches both eyes. up: the pack sits on top of the axle."""
    m, near = c.m, c.near
    a, e = leaf
    seat = z + (.058 if up else -.066)
    for s in (1, -1):
        for i in range(count if near else 2):
            reach = (1, .86, .70, .54, .38)[i] if near else (1, .6)[i]
            drop, thick = .0090 * i, .0078 if near else .020
            rows, n = [], 10 if near else 5
            for j in range(n + 1):
                t = -1 + 2 * j / n
                q = t * reach
                long, end = (a, eye[0]) if q < 0 else (e, eye[1])
                zz = seat + (end - seat) * abs(q) ** 1.9 - drop - (.0 if near else .018 * i)
                rows.append([(s * x - wide / 2, y + q * long, zz - thick), (s * x + wide / 2, y + q * long, zz - thick), (s * x + wide / 2, y + q * long, zz), (s * x - wide / 2, y + q * long, zz)])
            o = b.grid("leaf", rows, m["spring"], around=True, caps=True, smooth=30)
            if sum((f.center.z - sum(r[0][2] for r in rows) / len(rows)) * f.normal.z * f.area for f in o.data.polygons) < 0:
                o.data.flip_normals()
            spread(c, o, bone, lambda p: max(0.0, 1 - abs(p.y - y) / (a if p.y < y else e)))
        if near:
            c.add([box("spring_plate", (.105, .130, .014), (s * x, y, z + (-.062 if up else .062)), m["frame"], .003, 1)] + [c_.rod("u_bolt", [(s * x + q, y + r, z - .075), (s * x + q, y + r, z + .085)], .0065, m["plated"], 5) for q in (-.045, .045) for r in (-.045, .045)], bone)
            for r in (-a * .30, e * .30):
                c.add(box("leaf_clip", (wide + .012, .022, .040), (s * x, y + r, seat - .012 + (sum(eye) / 2 - seat) * .09), m["frame"]), bone)
            for yy, zz in ((y - a, eye[0]), (y + e, eye[1])):
                c.add(lathe("eye", [(0, -.040), (.026, -.040), (.026, .040), (0, .040)], 12, m["frame"], "X", (s * x, yy, zz)))
            for q in (-.042, .042):
                c.add(box("shackle", (.008, .045, .110), (s * x + q, y + e, eye[1] + .040), m["frame"], .003, 1))


def wishbones(c, bone, y, z, track, rail, top=None, diff=-.05, coil=True):
    """Independent front suspension: two arms a side, a coil over its damper, half shafts from a diff on the frame, and a rack."""
    m, d, near = c.m, c.detail, c.near
    if c.far:
        return c.add(box("front_end", (track - .30, .16, .14), (0, y, z), m["frame"]), bone)
    few, half, rx = c_.seg(d, 8, 6), track / 2, rail.x(y) + .02
    out = lambda p: min(1.0, max(0.0, (abs(p.x) - rx) / (half - .13 - rx)))
    for s in (1, -1):
        knuckle = s * (half - .125)
        for e in (-.19, .19):
            spread(c, c_.tapered("lower_arm", [(knuckle, y, z - .120, .026), (s * (half - .30), y + e * .62, z - .125, .030), (s * (rx - .03), y + e, rail.z(y) - .09, .030)], m["frame"], few), bone, out)
            spread(c, c_.tapered("upper_arm", [(s * (half - .190), y, z + .205, .018), (s * (rx + .03), y + e * .72, z + .245, .020)], m["frame"], few), bone, out)
        c.add(c_.tapered("knuckle", [(knuckle, y, z - .135, .030), (s * (half - .115), y, z, .058), (s * (half - .180), y, z + .20, .024)], m["cast"], few), bone)
        c.add(lathe("disc", [(.085, -.014), (.169, -.014), (.169, .014), (.085, .014)], c_.seg(d, 24, 14), m["plated"], "X", (s * (half - .070), y, z)), bone)
        if near:
            c.add(box("caliper", (.085, .090, .180), (s * (half - .070), y + .128, z + .030), m["cast"], .012, 2), bone)
        foot, head = Vector((s * (half - .270), y + .01, z - .085)), Vector((s * (rx + .060), y + .01, top or rail.z(y) + .30))
        o = c_.coil(foot.lerp(head, .38), foot.lerp(head, .96), .058, .0078, 5, m["spring"], d)
        spread(c, o, bone, lambda p: max(0, min(1, (head.z - p.z) / (head.z - foot.z))) * .8)
        low, high = c_.damper(foot, head, m, d)
        c.add(low, bone)
        c.add(high, "body")
        c.add(lathe("strut_top", [(0, 0), (.072, 0), (.080, -.018), (.080, -.050), (0, -.050)], c_.seg(d, 16, 9), m["frame"], "Z", (head.x, head.y, head.z + .01)))
        spread(c, c_.rod("half_shaft", [(knuckle, y, z), (s * .16 + diff, y, z + .015)], .017, m["cast"], few), bone, out)
        if near:
            for q, r0, r1 in ((.13, .046, .030), (.72, .030, .046)):
                a = Vector((knuckle, y, z)).lerp(Vector((s * .16 + diff, y, z + .015)), q)
                spread(c, lathe("boot", [(r0, -.045), (r0 * .8 + r1 * .2, -.02), (r0 * .5 + r1 * .5, 0), (r0 * .2 + r1 * .8, .02), (r1, .045)], 12, m["hose"], "X", a), bone, out)
        spread(c, c_.rod("track_rod", [(s * (half - .155), y - .135, z - .03), (s * (rx - .04), y - .150, z + .01)], .011, m["plated"], few), bone, out)
    c.add([c_.rod("rack", [(-rx + .02, y - .150, z + .01), (rx - .02, y - .150, z + .01)], .030, m["cast"], few), soft_box("front_diff", [((diff - .17, y, z + .015), .05, .060), ((diff - .10, y, z + .015), .10, .105), ((diff + .10, y, z + .015), .10, .105), ((diff + .17, y, z + .015), .05, .060)], m["cast"], c_.seg(d, 14, 8), 3)])
    if near:
        c.add([box("skid", (.62, .52, .006), (0, y - .28, z - .175), m["frame"], .002, 1)])


def shaft(c, bone, a, e, r=.032):
    """A propeller shaft from an axle's nose at `a` to the gearbox at `e`, with its joints. Its axle end moves with the axle."""
    a, e = Vector(a), Vector(e)
    long, n = (e - a).length, c_.seg(c.detail, 9, 6, 4)
    line = [(0, .030), (.045, .034), (.055, .048), (.070, .048), (.080, r), (.9, r), (.91, .048), (.925, .048), (.935, .034), (1, .030)] if not c.far else [(0, r), (1, r)]
    spread(c, c_.tapered("shaft", [(*(a + (e - a) * t), q) for t, q in line], c.m["frame"], n), bone, lambda p: max(0, min(1, 1 - (p - a).dot(e - a) / long ** 2)))


def gearbox(c, y0, y1, z, transfer, x=0.0, low=-.15, tail=None, wide=.19):
    """Bell housing and gearbox from y0 back to y1, and the transfer case at y = transfer with its front drive dropped to x = low. Gives where the two shafts bolt on: (front, rear)."""
    m, d = c.m, c.detail
    if c.far:
        return (low, transfer - .1, z - .08), (x, transfer + .15, z - .05)
    n = c_.seg(d, 20, 10)
    rows = []
    for y, w, h in ((y0, wide, .200), (y0 + .07, wide * .95, .195), (y0 + .15, wide * .66, .145), (y1 - .10, wide * .56, .125), (y1 - .02, wide * .63, .135), (y1, wide * .63, .135)):
        rows.append([(x + w * math.copysign(abs(math.cos(a)) ** .7, math.cos(a)), y, z + .03 * b.ease(y0 + .2, y0, y) + h * math.copysign(abs(math.sin(a)) ** .7, math.sin(a)) * .8) for a in (2 * math.pi * (i + .5) / n for i in range(n))])
    c.add(b.grid("gearbox", rows, m["alloy"], around=True, caps=True, smooth=40, flip=True))
    if c.near:
        for i in range(4):
            c.add(box("box_rib", (wide * 1.25, .010, .215), (x, y0 + .22 + (y1 - y0 - .38) * i / 3, z), m["alloy"], .003, 1))
    c.add([box("transfer", (.210, .240, .250), (x, transfer, z - .045), m["cast"], .030, 1), box("transfer", (abs(low) + .10, .220, .160), ((x + low) / 2, transfer, z - .095), m["cast"], .030, 1)])
    c.add(b.stand(lathe("transfer_out", [(.060, 0), (.060, .090), (.040, .110), (0, .110)], n, m["cast"]), (x, transfer + .100, z - .045), (-90, 0, 0)))
    c.add(b.stand(lathe("transfer_front", [(.052, 0), (.052, .060), (.038, .075), (0, .075)], n, m["cast"]), (low, transfer - .095, z - .095), (90, 0, 0)))
    c.add(box("gearbox_mount", (.80, .09, .045), (0, transfer + .02, z - .205), m["frame"], .006, 1))
    return (low, transfer - .165, z - .095), (x, transfer + .205, z - .045)


def exhaust(c, path, box_at=None, r=.030, tail=None, size=(.19, .52, .13)):
    """Down one side of the car: a pipe, its silencer at (x, y, z) and the open end."""
    if c.far:
        return
    m, d, near = c.m, c.detail, c.near
    c.add(uv.fine(c_.rod("exhaust", path, r, m["exhaust"], c_.seg(d, 9, 6), .10, 4 if near else 2), .6))
    if box_at:
        x, y, z = box_at
        w, long, h = size
        c.add(c_.cushion("muffler", [((x, y - long / 2 - .02, z), .040, .034, 0), ((x, y - long / 2, z), w / 2, h / 2, 0), ((x, y + long / 2, z), w / 2, h / 2, 0), ((x, y + long / 2 + .02, z), .040, .034, 0)], m["exhaust"], c_.seg(d, 18, 10), 2.6))
    if near:
        a, e = (Vector(p) for p in path[-2:])
        way = (e - a).normalized()
        hole = lathe("bore", [(r * .80, 0), (0, 0)], 10, m["void"])
        hole.data.transform(Matrix.Translation(e + way * .0008) @ way.to_track_quat("Z", "Y").to_matrix().to_4x4())
        c.add(facing(hole, way))


def tank(c, at, size, straps=(-.22, .22)):
    """A fuel tank hung in two straps."""
    if c.far:
        return
    (x, y, z), (w, long, h) = at, size
    c.add(uv.fine(box("tank", size, at, c.m["under"], .035, 3 if c.near else 1), .6))
    if c.near:
        for s in straps:
            e, u = long / 2 + .006, h / 2 + .004
            c.add(sweep("strap", [(-.016, -.001), (.016, -.001), (.016, .001), (-.016, .001)], [Vector(p) for p in ((x + s, y - e, z + u + .05), (x + s, y - e, z - u + .04), (x + s, y - e + .04, z - u), (x + s, y + e - .04, z - u), (x + s, y + e, z - u + .04), (x + s, y + e, z + u + .05))], c.m["frame"]))


def pan(c, rows, half, tunnel=None, wells=(), inner=.50, ribs=()):
    """The floor seen from beneath: rows [(y, z)], out to the sills and drawn in at the wheels; tunnel [(y, height)] the hump over the gearbox; ribs (x, y, length) pressed into it."""
    m = c.m
    hump = b.through(tunnel) if tunnel else (lambda y: 0)
    xs = (-1, -.74, -.27, -.20, -.12, .12, .20, .27, .74, 1) if not c.far else (-1, 1)
    cuts = sorted({*(q[0] for q in rows), *(y + e for y, r in wells for e in (-r, -r + .001, r - .001, r) if rows[0][0] < y + e < rows[-1][0])})
    z_at = lambda y: next(p[1] + (q[1] - p[1]) * (y - p[0]) / (q[0] - p[0]) for p, q in zip(rows, rows[1:]) if p[0] <= y <= q[0])
    out = []
    for y in cuts:
        w = inner if any(abs(y - a) < r - .0005 for a, r in wells) else half
        h = hump(y) if tunnel and tunnel[0][0] <= y <= tunnel[-1][0] else 0
        out.append([(x * (w if abs(x) > .3 else half), y, z_at(y) + (h if abs(x) < .15 else h * .92 if abs(x) < .23 else 0)) for x in xs])
    c.add(uv.fine(facing(b.grid("floor_pan", out, m["under"], smooth=35), (0, 0, -1)), .55))
    if c.near:
        for x, y, long in ribs:
            c.add(rib("rib", (.052, long, -.010), (x, y, z_at(y)), m["under"]), both=True)


def tub(c, y, z, r, inner, lip=.012, n=18, low=None, squash=1.0, foot=None):
    """The guard over a wheel, tall enough for full bump, from just behind the body's edge in to x = inner. It stops at foot, a height or (ahead, behind): the body's lower edge there."""
    q = {0: n, 1: n // 2, 2: 4}[c.detail]
    feet = foot if isinstance(foot, (tuple, list)) else (foot, foot)
    a0, a1 = (math.asin(max(.06, min(.95, (0 if e is None else e - z) / (r * squash)))) for e in feet)
    turns = [a0 + (math.pi - a1 - a0) * i / q for i in range(q + 1)]
    arc = [(y - r * math.cos(t), z + r * squash * math.sin(t)) for t in turns]
    low = low if low is not None else z + .24
    edge = lambda p, e: max(inner + .02, c.h.side(p, min(max(e, c.h.low + .03), z + r * .75))[0] - lip)
    o = b.grid("tub", [[(inner, p, e) for p, e in arc], [(edge(p, e), p, e) for p, e in arc]], c.m["under"], smooth=60)
    if sum((Vector((f.center.x, y, z)) - f.center).dot(f.normal) * f.area for f in o.data.polygons) < 0:
        o.data.flip_normals()
    side = [(p, e) for p, e in arc if e > low + .002]
    wall = facing(b.grid("tub_side", [[(inner, p, low) for p, e in side], [(inner, p, e) for p, e in side]], c.m["under"], smooth=30), (1, 0, 0))
    c.add([uv.fine(o, .55), uv.fine(wall, .55)], both=True)


def mud_flap(c, x, y, z0, z1, wide, curl=.0):
    """A rubber flap behind a wheel."""
    if c.far:
        return
    rows = [[(x - wide / 2, y + curl * (1 - t) ** 2, z0 + (z1 - z0) * t), (x + wide / 2, y + curl * (1 - t) ** 2, z0 + (z1 - z0) * t)] for t in (0, .33, .66, 1)]
    c.add([facing(b.grid("mud_flap", rows, c.m["rubber"], smooth=50), (0, -1, 0)), facing(b.grid("mud_flap", [[(p[0], p[1] + .005, p[2]) for p in r] for r in rows], c.m["rubber"], smooth=50), (0, 1, 0))], both=True)
