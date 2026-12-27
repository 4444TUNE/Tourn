"""Inside the Gibber Wagon: floor, trim, dash, right-hand steering, seats, belts, levers and pedals, and the inner skins of everything that opens.

Hips are at vehicles.json's seat points. The driver sits on the car's right, which is -x.
"""
import math

import factory as k
import shell as s
from factory import bodywork as b
from factory import carparts as c
from factory.shapes import box, lathe, sweep

DRIVER, HIP_Y, HIP_Z = -0.39, -0.10, 0.98                      # vehicles.json seats[0], turned into Blender's axes
WHEEL_AT, WHEEL_R, COLUMN = (DRIVER, -0.440, 1.100), 0.195, 28  # hub of the steering wheel, its radius, and how far the column lies back
FLOOR, CARGO = 0.560, 0.735
GAUGE_Z = 1.222
GAUGES = {"speed": (DRIVER - .060, GAUGE_Z), "revs": (DRIVER + .060, GAUGE_Z)}
GAUGE_Y, GAUGE_LEAN, GAUGE_R = -0.612, 26, 0.0515               # the gauge face looks back at the driver, leaning away at the top


RUBBER, FOOT_RUBBER, TOP_RUBBER = .778, .042, s.SCREEN_LONG - .034   # where the windscreen's rubber stops: across, up from the foot, and at the head


def inner(deep):
    """The side of the car seen from inside: the same skin, `deep` metres in, facing the other way. u runs backwards."""
    def skin(u, v):
        x, y, z = s.side(-u, v)
        return x - deep, y, z
    return skin


def turned(line):
    """An outline on the outer skin, carried over to the inner one."""
    return [(-p[0], p[1]) for p in line][::-1]


def rim(name, skin_a, line_a, skin_b, line_b, mat, step, flip=False):
    """The return edge between an outer panel and its inner skin."""
    ring = b._tidy(line_a, step, True)
    twin = [p + (q - p) for p, q in zip(ring, b._tidy(line_b, step, True))] if line_b is not line_a else ring
    return b.grid(name, [[skin_a(p.x, p.y) for p in ring], [skin_b(p.x, p.y) for p in twin]], mat, around=True, smooth=40, flip=flip)


def linings(m, o, detail):
    """Inner skins: door shells with their cards, armrests, winders and handles; quarter, gate and hatch trims."""
    out, far = [], detail == 2
    kw = dict(step={0: .20, 1: .4, 2: 1}[detail], roll=0, turn=0, steps=0)
    deep = .052
    for bone, line, hole, front in (("door_front_l", o.front_door, o.front_glass, True), ("door_rear_l", o.rear_door, o.rear_glass, False)):
        edge, eye = b.grow(line, -.010), b.grow(hole, .03 if far else -.0125)
        parts = [b.panel("door_inner", inner(deep), turned([(p[0], p[1]) for p in edge]), m["paint"], (turned([(p[0], p[1]) for p in eye]),), rows=(s.WAIST,), **kw)]
        if not far:
            thin = lambda depth: (lambda u, v: (lambda q: (q[0] - depth, q[1], q[2]))(s.side(u, v)))
            parts.append(rim("door_edge", thin(.004), edge, thin(deep), edge, m["paint"], kw["step"], flip=True))
            parts.append(rim("glass_edge", thin(.010), eye, thin(deep), eye, m["black"], kw["step"]))
            u0, u1 = min(p[0] for p in line), max(p[0] for p in line)
            # the card: cloth in the middle, vinyl round it, with a pocket below
            shape_ = [(u0 + .012, SILL_CARD), (u1 - .034, SILL_CARD), (u1 - .034, s.WAIST + .004), (u0 + .012, s.WAIST + .004)] if front else [(u0 + .034, SILL_CARD), (.880, SILL_CARD), (.935, .690), (u1 - .034, .860), (u1 - .034, s.WAIST + .004), (u0 + .034, s.WAIST + .004)]
            shape_ = b.shape([(*p, .025) for p in shape_], o.n)
            parts.append(b.panel("door_card", inner(deep + .010), turned(shape_), m["vinyl"], step=kw["step"], roll=.004 if detail == 0 else 0, turn=.012, steps=1 if detail == 0 else 0))
            a, z = u0 + .075, u1 - .075
            mid = b.shape([(a, .985, .02), (z, .985, .02), (z, 1.175, .02), (a, 1.175, .02)], o.n)
            parts.append(b.panel("card_cloth", inner(deep + .0145), turned(mid), m["cloth"], step=kw["step"], roll=.003 if detail == 0 else 0, turn=.006, steps=1 if detail == 0 else 0))
            x = s.side((u0 + u1) / 2, .93)[0] - deep - .035
            y = (u0 + u1) / 2 + (.05 if front else -.10)
            parts.append(c.cushion("armrest", [((x, y - .175, .925), .020, .018, 0), ((x, y - .165, .927), .032, .026, 0), ((x, y + .150, .935), .032, .028, 0), ((x, y + .165, .935), .020, .018, 0)], m["vinyl"], c.seg(detail, 12, 8)))
            if detail == 0:
                wx = s.side(u0 + .30, .83)[0] - deep - .016
                w = .62 if front else .50
                parts.append(b.stand(lathe("winder_hub", [(.022, 0), (.020, .012), (0, .014)], 12, m["black"]), (wx, u0 + w * .55, .845), (0, -90, 0)))
                parts.append(c.rod("winder", [(wx - .016, u0 + w * .55, .845), (wx - .024, u0 + w * .55 + .075, .815)], .0065, m["chrome"], 6))
                parts.append(b.stand(lathe("winder_knob", [(.010, 0), (.011, .018), (.007, .026), (0, .027)], 10, m["black"]), (wx - .024, u0 + w * .55 + .075, .815), (0, -90, 0)))
                hx = s.side(u0 + .2, 1.08)[0] - deep - .016
                parts.append(box("latch_cup", (.008, .110, .050), (hx, u0 + .16, 1.095), m["black"], .006, 1))
                parts.append(box("latch", (.010, .070, .016), (hx - .006, u0 + .165, 1.097), m["chrome"], .004, 1))
                pocket = b.shape([(u0 + .09, .575, .02), (u1 - .10 if front else .86, .575, .02), (u1 - .10 if front else .86, .690, .02), (u0 + .09, .690, .02)], 3)
                parts.append(b.panel("pocket", inner(deep + .034), turned(pocket), m["vinyl"], step=.3, roll=.005, turn=.022, steps=2))
                if front:
                    parts.append(b.stand(lathe("speaker", [(.082, 0), (.080, .007), (.070, .009), (.066, .005), (0, .009)], 20, m["black"]), (s.side(u0 + .15, .74)[0] - deep - .012, u0 + .165, .760), (0, -90, 0)))
        out += [(bone, p) for p in parts]
    # quarter trims: the whole of the cargo side
    db, back = o.door_back, s.REAR_TURN - .030
    def over_wheel(r, y0, y1, low):
        """The bottom edge of a cargo trim: level, and up over the wheel box, so none of it hangs down inside the arch."""
        n = {0: 10, 1: 5, 2: 3}[detail]
        arc = [(s.AXLE - r * math.cos(math.pi * i / n), s.TYRE + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
        arc = [(y, z) for y, z in arc if y0 + .01 < y < y1 - .01 and z > low + .01]
        return [(y0, max(low, s.TYRE + math.sqrt(max(0, r * r - (s.AXLE - y0) ** 2))))] + arc + [(s.AXLE + math.sqrt(r * r - (low - s.TYRE) ** 2), low), (y1, low)]
    line = b.shape(over_wheel(.566, db + .004, back, .728) + [(back, s.EAVE - .008), (db + .004, s.EAVE - .008)], 0)
    eye = b.grow(o.quarter_glass, .03 if far else -.0125)
    parts = [b.panel("quarter_inner", inner(.050), turned(line), m["lining"], (turned([(p[0], p[1]) for p in eye]),), rows=(s.WAIST,), **kw)]
    if not far:
        thin = lambda depth: (lambda u, v: (lambda q: (q[0] - depth, q[1], q[2]))(s.side(u, v)))
        parts.append(rim("quarter_glass_edge", thin(.010), eye, thin(.050), eye, m["black"], kw["step"]))
        parts.append(b.panel("cargo_card", inner(.058), turned(b.shape([(*p, 0) for p in over_wheel(.600, db + .05, back - .03, .775)] + [(back - .03, s.WAIST - .01, .03), (db + .05, s.WAIST - .01, .03)], o.n)), m["vinyl"], step=.3, roll=.004 if detail == 0 else 0, turn=.010, steps=1 if detail == 0 else 0))
    out += [("body", q) for p in parts for q in b.both(p)]
    # corner posts between the quarter windows and the back door
    if not far:
        post = [[(s.side(s.REAR_TURN - .030, z)[0] - .050, s.side(s.REAR_TURN - .030, z)[1], z), (s.rear(-.725, z)[0], s.rear(-.725, z)[1] - .040, z), (s.rear(-.712, z)[0], s.rear(-.712, z)[1] - .006, z)] for z in (.56, .80, s.WAIST, 1.5, s.EAVE - .012)]
        out += [("body", q) for q in b.both(b.grid("corner_post", post, m["paint"], smooth=50, flip=True))]
        # the step below the load floor, behind the tailgate
        step = [(2.262, CARGO - .001), (2.262, .575), (2.268, .560), (2.300, .556)] if detail == 0 else [(2.262, CARGO - .001), (2.285, .556)]
        out.append(("body", b.grid("tail_step", [[(x, y, z) for x in (.715, -.715)] for y, z in step], m["paint"], smooth=50, flip=True)))
    for bone, line, hole, mat in (("tailgate", o.gate, None, "vinyl"), ("hatch", o.hatch, o.hatch_glass, "paint")):
        back_skin = lambda u, v: (lambda q: (q[0], q[1] - .045, q[2]))(s.rear(-u, v))
        edge = b.grow(line, -.005)
        holes = (turned([(p[0], p[1]) for p in b.grow(hole, -.0125)]),) if hole else ()
        out.append((bone, b.panel("gate_inner", back_skin, turned([(p[0], p[1]) for p in edge]), m[mat], holes, **kw)))
        if not far:
            thin = lambda depth: (lambda u, v: (lambda q: (q[0], q[1] - depth, q[2]))(s.rear(u, v)))
            out.append((bone, rim("gate_edge", thin(.004), edge, thin(.045), edge, m["paint"], kw["step"], flip=True)))
            if not hole:
                out += [(bone, p) for p in tailgate_card(m, detail)]
            if hole:
                out.append((bone, rim("hatch_glass_edge", thin(.010), b.grow(hole, -.0125), thin(.045), b.grow(hole, -.0125), m["black"], kw["step"])))
    return out


def tailgate_card(m, detail):
    """What you see with the tailgate down: a pressed card with a carpet mat let into it, the latch pull, a cover over the works, side latches and rubber stops."""
    fine, face = detail == 0, lambda deep: (lambda u, v: (lambda q: (q[0], q[1] - deep, q[2]))(s.rear(-u, v)))
    n, kw = 5 if fine else 2, dict(step=2, cols=(-.5, -.25, 0, .25, .5), rows=(.80, 1.0, 1.08), steps=1 if fine else 0)      # cut on the same lines, so no layer pokes through the one over it
    slab = lambda name, x0, z0, x1, z1, r, deep, mat, roll: b.panel(name, face(deep), b.shape([(x0, z0, r), (x1, z0, r), (x1, z1, r), (x0, z1, r)], n), m[mat], roll=roll if fine else 0, turn=.010, **kw)
    out = [slab("gate_card", -.655, .585, .655, 1.165, .030, .055, "vinyl", .005), slab("gate_mat", -.600, .625, .600, .985, .020, .059, "carpet", .003)]
    if not fine:
        return out
    out.append(slab("gate_cover", -.300, 1.012, .300, 1.142, .014, .0605, "vinyl", .003))
    y = s.rear(0, 1.08)[1]
    out += [box("gate_cup", (.150, .008, .052), (0, y - .062, 1.078), m["black"], .004, 1), box("gate_pull", (.118, .016, .022), (0, y - .070, 1.086), m["satin"], .005, 1)]
    for x in (-.272, .272):
        out += [b.stand(lathe("gate_screw", [(.0075, 0), (.0070, .003), (0, .004)], 10, m["plated"]), (x, y - .061, z), (90, 0, 0)) for z in (1.030, 1.124)]
    for x in (-.625, .625):
        at = s.rear(x, 1.075)
        out += [box("gate_latch", (.030, .034, .070), (x, at[1] - .064, 1.075), m["plated"], .004, 1), b.stand(lathe("gate_stop", [(.015, 0), (.014, .014), (.009, .018), (0, .018)], 12, m["rubber"]), (x, s.rear(x, .64)[1] - .054, .612), (90, 0, 0))]
    return out


SILL_CARD = 0.545
UPRIGHT = k.Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))      # seat backs are made lying face up, then stood up


def floor(m, o, detail):
    """Carpet from the toe board to the tailgate, tunnel, sills, door posts, headlining and wheel boxes."""
    out, far = [], detail == 2
    tunnel = lambda y: .185 - .075 * b.ease(-.45, .10, y) - .070 * b.ease(.10, .60, y)
    xs = (-.835, -.80, -.62, -.40, -.215, -.170, -.105, 0, .105, .170, .215, .40, .62, .80, .835) if detail == 0 else (-.835, -.5, -.19, -.12, .12, .19, .5, .835) if detail == 1 else (-.835, 0, .835)
    ys = [(-.845, 1.18), (-.835, .86), (-.80, .735), (-.62, FLOOR), (-.30, FLOOR), (.10, FLOOR), (.44, FLOOR), (.60, FLOOR), (.615, .69), (.63, CARGO), (1.0, CARGO), (1.6, CARGO), (2.262, CARGO)] if detail == 0 else [(-.845, 1.18), (-.80, .735), (-.62, FLOOR), (.60, FLOOR), (.62, CARGO), (2.262, CARGO)]

    def high(x, y, z):
        hump = (1 - b.ease(.112, .205, abs(x))) if y < .612 and not far else 0
        return max(z, FLOOR + tunnel(y) * hump) if hump else z
    rows = [[(x, y, high(x, y, z)) for x in xs] for y, z in ys]
    out.append(b.grid("carpet", rows, m["carpet"], smooth=40))
    # wheel boxes in the cargo space
    n = {0: 12, 1: 6, 2: 3}[detail]
    low = math.asin((CARGO - .02 - s.TYRE) / .575)            # from where it leaves the floor to where it meets it again
    arc = [(s.AXLE - .575 * math.cos(a), s.TYRE + .575 * math.sin(a)) for a in (low + (math.pi - 2 * low) * i / n for i in range(n + 1))]
    wide = [[(.520, y, z) for y, z in arc], [(.828, y, z) for y, z in arc]]
    out += b.both(b.grid("wheel_box", wide, m["carpet"], smooth=50, flip=True))
    face = [[(.520, y, CARGO - .021) for y, z in arc], [(.520, y, z) for y, z in arc]]
    out += b.both(b.grid("wheel_box_side", face, m["carpet"], smooth=30, flip=True))
    if far:
        out.append(b.panel("headlining", lambda u, v: (lambda q: (q[0] * .94, q[1], min(q[2] - .035, 1.80)))(s.roof(-u, v)), [(-.74, -.42), (.74, -.42), (.74, 2.16), (-.74, 2.16)], m["lining"], step=2, roll=0, turn=0, steps=0))
        return [("body", p) for p in out]
    # sills and the frame round the doors
    sill = [[(.835, y, .575), (.862, y, .575), (.880, y, .562), (.884, y, .478), (.880, y, .455)] for y in (-.760, 0, .30, 1.0)]
    out += b.both(b.grid("sill_top", sill, m["paint"], smooth=40, flip=False))
    if detail == 0:
        out += b.both(box("scuff", (.022, .62, .003), (.852, -.24, .5775), m["satin"], .001, 1), box("scuff", (.022, .44, .003), (.852, .58, .5775), m["satin"], .001, 1))

    def post(name, y0, y1, u, bottom=.56, mat="paint", deep=.105):
        rows = []
        for z in (bottom, .80, 1.0, s.WAIST, 1.40, 1.60, s.EAVE - .004) if detail == 0 else (bottom, s.WAIST, s.EAVE - .004):
            x = s.side(u, z)[0]
            rows.append([(x - .014, y0, z), (x - .014, y1, z), (x - deep, y1 - .010, z), (x - deep, y0 + .010, z)])
        return b.grid(name, rows, m[mat], around=True, smooth=30)
    out += b.both(post("post_b", o.pillar - .050, o.pillar + .050, o.pillar), post("post_c", o.door_back - .012, o.door_back + .060, o.door_back, .84), post("post_c2", o.door_back + .049, o.door_back + .070, o.door_back, .84))
    # side of the footwell, ahead of the door
    out += b.both(b.grid("kick_panel", [[(s.side(-.76, z)[0] - .058, y, z) for y in (-.745, -.91)] for z in (.545, .8, 1.0, 1.20, 1.27)], m["vinyl"], smooth=40))
    out += b.both(b.grid("hinge_post", [[(s.side(-.76, z)[0] - .010, -.758, z), (s.side(-.76, z)[0] - .060, -.745, z)] for z in (.47, .8, 1.0, 1.226)], m["vinyl"], smooth=40))
    # pillar trims, from the rubber round the windscreen back to the door
    rows = []
    for i in range(6 if detail == 0 else 3):
        t = i / (5 if detail == 0 else 2)
        z = 1.20 + (s.SCREEN_HEAD[1] - 1.200) * t
        g, d = s.screen(RUBBER, (z - s.SCREEN_FOOT[1]) / (s.SCREEN_HEAD[1] - s.SCREEN_FOOT[1]) * s.SCREEN_LONG), s.side(o.slant(z, .10), z)
        rows.append([(g[0], g[1] + .001, z), (g[0] - .004, g[1] + .012, z), (g[0] - .010, g[1] + .040, z), (d[0] - .058, d[1] + .006, z), (d[0] - .052, d[1] + .018, z), (d[0] - .036, d[1] + .026, z)] if detail == 0 else [(g[0], g[1] + .001, z), (g[0] - .010, g[1] + .036, z), (d[0] - .056, d[1] + .010, z), (d[0] - .036, d[1] + .026, z)])
    out += b.both(b.grid("pillar_trim", rows, m["lining"], smooth=50, flip=True))
    if detail == 0:                                          # its hidden side, which shows through the edge of the glass from outside
        out += b.both(b.grid("pillar_back", [[(x + .002, y, z) for x, y, z in r[:4]] for r in rows], m["black"], smooth=50))
    # headlining, with rails over the doors
    flat = lambda u, v: (lambda q: (q[0] * .965, q[1], min(q[2] - .026, 1.835)))(s.roof(-u, v))
    out.append(b.panel("headlining", flat, [(-.765, s.ROOF_FRONT + .012), (.765, s.ROOF_FRONT + .012), (.765, s.ROOF_BACK - .001), (-.765, s.ROOF_BACK - .001)], m["lining"], step=.3 if detail == 0 else .6, cols=(-.7, -.6, .6, .7), rows=(-.40, -.3, 1.95, 2.05), roll=0, turn=0, steps=0))
    ys = (-.44, -.2, .3, .9, 1.5, 2.19)
    rail = [[(s.side(y, s.EAVE)[0] - .036, y, s.EAVE + .004), (s.side(y, s.EAVE)[0] - .085, y, s.EAVE - .012), (s.side(y, s.EAVE)[0] - .100, y, s.EAVE + .058)] for y in ys]
    out += b.both(b.grid("roof_rail", rail, m["lining"], smooth=60, flip=False))
    lip = [[(*s.screen(x, TOP_RUBBER)[:1], s.screen(x, TOP_RUBBER)[1] + .001, s.screen(x, TOP_RUBBER)[2]), (x, s.screen(x, s.SCREEN_LONG)[1] + .012, s.SCREEN_HEAD[1] - .022), (x, s.screen(x, s.SCREEN_LONG)[1] + .055, s.SCREEN_HEAD[1] - .018), (x, s.screen(x, s.SCREEN_LONG)[1] + .075, s.SCREEN_HEAD[1] + .030)] for x in (-.76, -.4, 0, .4, .76)]
    out.append(b.grid("header_trim", lip, m["lining"], smooth=60, flip=False))
    if detail == 0:
        for x in (-.39, .39):
            y = s.screen(x, s.SCREEN_LONG)[1]
            out.append(c.cushion("visor", [((x, y + .055, 1.756), .185, .008, 0), ((x, y + .062, 1.757), .195, .011, 0), ((x, y + .185, 1.775), .195, .011, 0), ((x, y + .192, 1.776), .185, .008, 0)], m["lining"], 12))
        for y in (-.02, .72):
            for x in (.700,) if y < 0 else (.700, -.700):
                out.append(c.rod("grab_handle", [(x, y - .085, 1.785), (x - .035, y - .070, 1.758), (x - .035, y + .070, 1.758), (x, y + .085, 1.785)], .0085, m["vinyl"], 8, .02, 2))
        out.append(box("dome_lamp", (.075, .125, .022), (0, .42, 1.822), m["dash_pale"], .008, 1))
    # the inside mirror
    g = s.screen(0, s.SCREEN_LONG - .055)
    out.append(c.rod("mirror_stem", [(0, g[1] + .010, g[2]), (0, g[1] + .055, g[2] - .035)], .006, m["vinyl"], 6))
    out.append(b.stand(c.cushion("inside_mirror", [((0, -.016, 0), .105, .022, 0), ((0, -.008, 0), .122, .032, 0), ((0, .010, 0), .124, .034, 0)], m["vinyl"], c.seg(detail, 16, 8)), (0, g[1] + .068, g[2] - .040), (8, 0, 9)))
    out.append(b.stand(box("inside_glass", (.236, .002, .058), (0, .0115, 0), m["mirror"]), (0, g[1] + .068, g[2] - .040), (8, 0, 9)))
    return [("body", p) for p in out]


def dial(at, r, marks, major, label, m, detail, top, start=-130, end=130, unit=None):
    """One gauge as a flat face looking along +Y from the origin: ring, ticks, numbers and words."""
    parts = [b.stand(lathe("gauge_face", [(0, 0), (r, 0)][::-1], c.seg(detail, 32, 14), m["gauge"]), (0, 0, 0), (-90, 0, 0))]
    if detail != 0:
        return [b.move(p, at) for p in parts]
    ring = lathe("gauge_ring", [(r * 1.0, 0), (r * 1.01, .006), (r * 1.06, .007), (r * 1.08, 0)], 32, m["satin"])
    if sum(p.normal.z for p in ring.data.polygons) < 0:
        ring.data.flip_normals()
    parts.append(b.stand(ring, (0, 0, 0), (-90, 0, 0)))
    for i in range(marks + 1):
        a = math.radians(start + (end - start) * i / marks)     # clockwise from straight up, as the driver sees it
        big = i % major == 0
        long, wide = (.0075, .0014) if big else (.0045, .0008)
        z0, z1 = r * .93 - long, r * .93
        t = b.grid("tick", [[(wide / 2, .0008, z0), (-wide / 2, .0008, z0)], [(wide / 2, .0008, z1), (-wide / 2, .0008, z1)]], m["ink"])
        parts.append(b.move(t, k.Matrix.Rotation(-a, 4, "Y")))
        if big:
            n = b.stand(c.letters(str(round(top * i / marks)), .0078, m["ink"], 1.0, 1), (0, 0, 0), (0, 0, 180))
            q = r * .67
            parts.append(b.stand(n, (-q * math.sin(a), .0009, q * math.cos(a))))
    for text, z, h in ((label, -.36, .0062), (unit, -.52, .0046)):
        if text:
            parts.append(b.stand(c.letters(text, h, m["ink"], 1.05, 1), (0, .0009, r * z), (0, 0, 180)))
    return [b.move(p, at) for p in parts]


def face_of(gauge):
    """Where a gauge's face sits: its centre, looking back at the driver and tipped away at the top."""
    x, z = GAUGES[gauge]
    return k.Matrix.Translation((x, GAUGE_Y, z)) @ k.Matrix.Rotation(math.radians(GAUGE_LEAN), 4, "X")


def dash(m, o, detail):
    """The dashboard, right-hand drive, with its gauges in km/h."""
    out, far = [], detail == 2
    prof = [(-.875, 1.205), (-.80, 1.212), (-.66, 1.208), (-.618, 1.198), (-.600, 1.176), (-.602, 1.128), (-.622, 1.112), (-.622, .985), (-.640, .955), (-.700, .935), (-.830, .945)]
    prof = prof if detail == 0 else [prof[i] for i in (0, 3, 5, 7, 9, 10)] if detail == 1 else [prof[i] for i in (0, 3, 8)]
    xs = (-.795, -.62, -.40, -.2, 0, .2, .40, .62, .795) if detail == 0 else (-.795, -.4, .4, .795) if detail == 1 else (-.795, .795)
    rows = [[(x, y, z) for x in xs] for y, z in prof]
    if not far:                                              # its front edge runs up to the glass, all the way round the curve of it
        g = [s.screen(x * .995, FOOT_RUBBER) for x in xs]
        rows[0] = [(x, p[1] + .030, 1.207) for x, p in zip(xs, g)]
        rows = [[(x, p[1] + .001, p[2]) for x, p in zip(xs, g)], [(x, p[1] + .012, p[2] - .034) for x, p in zip(xs, g)]] + rows
    out.append(("body", b.grid("dash", [list(r) for r in zip(*rows)], m["dash"], smooth=38, caps=True, flip=True)))
    if far:
        return out
    # hood over the gauges: an open-backed box with a soft, crowned top
    n = c.seg(detail, 7, 3)

    def hood(y, grow, drop):
        half, top, r, line = .168 + grow, 1.297 + grow - drop, .048, []
        line = [(half, 1.146), (half, 1.20)] + [(half - r + r * math.cos(math.pi / 2 * i / (n - 1)), top - .006 - r + r * math.sin(math.pi / 2 * i / (n - 1))) for i in range(n)] + [(half * .45, top - .0012)]
        line += [(0, top)] + [(-x, z) for x, z in line[::-1]]
        return [(DRIVER + x, y, z) for x, z in line]
    rows = [hood(-.810, -.030, .050), hood(-.70, -.006, .010), hood(-.632, .004, 0), hood(-.602, .006, 0), hood(-.596, .003, 0), hood(-.600, -.004, 0), hood(-.670, -.007, 0)]
    if detail == 1:
        rows = [rows[i] for i in (0, 2, 4, 6)]
    out.append(("body", b.grid("binnacle", rows, m["dash"], smooth=45, flip=True)))
    plate = k.Matrix.Translation((DRIVER, GAUGE_Y - .003, GAUGE_Z)) @ k.Matrix.Rotation(math.radians(GAUGE_LEAN), 4, "X")
    out.append(("body", b.move(box("gauge_plate", (.322, .004, .132), (0, 0, .003), m["gauge"]), plate)))
    out.append(("body", b.grid("cluster_sill", [[(DRIVER + dx, y, z) for dx in (-.168, .168)] for y, z in ((-.606, 1.114), (-.575, 1.120), (-.572, 1.158), (-.580, 1.164), (-.592, 1.160))][::-1], m["dash"], smooth=50)))
    out += [("body", c.lit(p, "dash")) for p in dial(face_of("speed"), GAUGE_R, 18, 2, "km/h", m, detail, 180)]
    out += [("body", c.lit(p, "dash")) for p in dial(face_of("revs"), GAUGE_R, 12, 2, "x1000", m, detail, 6, unit="r/min")]
    if detail == 0:
        for i, (dx, word) in enumerate(((-.136, "FUEL"), (.136, "TEMP"))):
            at = k.Matrix.Translation((DRIVER + dx, GAUGE_Y - .0005, GAUGE_Z)) @ k.Matrix.Rotation(math.radians(GAUGE_LEAN), 4, "X")
            out += [("body", c.lit(p, "dash")) for p in dial(at, .021, 4, 2, None, m, detail, 1) if not p.name.startswith("letters")]
            out.append(("body", b.move(c.lit(c.letters(word, .0052, m["ink"], 1.05, 1), "dash"), at @ k.Matrix.Translation((0, .0009, -.031)) @ k.Matrix.Rotation(math.pi, 4, "Z"))))
            out.append(("body", b.move(c.lit(box("needle_small", (.0016, .001, .017), (0, .0016, .006), m["needle"]), "dash"), at @ k.Matrix.Rotation(.5 - i, 4, "Y"))))
    for g in GAUGES:
        hand = [b.move(box("needle", (.0022, .0012, .050), (0, .0035, .017), m["needle"]), face_of(g)), b.move(b.stand(lathe("needle_cap", [(0, .008), (.0065, .007), (.0075, .001)], 12 if detail == 0 else 6, m["vinyl"]), (0, 0, 0), (-90, 0, 0)), face_of(g))]
        for h in hand:
            if h.name.startswith("needle_cap") and sum(p.normal.y * p.area for p in h.data.polygons) < 0:
                h.data.flip_normals()
        out += [("needle_" + g, c.lit(h, "dash")) for h in hand]
    # middle of the dash: vents, radio, heater, ash tray
    y = -.620
    if detail == 0:
        out.append(("body", box("stack", (.250, .014, .250), (0, y + .002, 1.052), m["dash_pale"], .006, 2)))
        for x in (-.062, .062):
            out.append(("body", box("vent", (.108, .010, .048), (x, y + .009, 1.143), m["black"], .003, 1)))
            for i in range(4):
                out.append(("body", b.stand(box("vane", (.098, .012, .0022), (0, 0, 0), m["satin"]), (x, y + .014, 1.127 + .0107 * i), (22, 0, 0))))
        out.append(("body", box("radio", (.182, .012, .052), (0, y + .012, 1.076), m["black"], .002, 1)))
        out.append(("body", box("radio_window", (.090, .002, .017), (0, y + .0187, 1.085), m["gauge"])))
        for x in (-.074, .074):
            out.append(("body", b.stand(lathe("knob", [(.0115, 0), (.0105, .014), (0, .015)], 14, m["satin"]), (x, y + .018, 1.076), (-90, 0, 0))))
        for i in range(5):
            out.append(("body", box("button", (.014, .004, .007), (-.036 + .018 * i, y + .0195, 1.0625), m["satin"], .001, 1)))
        out.append(("body", box("heater", (.200, .008, .056), (0, y + .012, 1.012), m["black"], .002, 1)))
        for i in range(3):
            z = 1.028 - .016 * i
            out.append(("body", box("slot", (.150, .001, .003), (0, y + .0165, z), m["void"])))
            out.append(("body", box("slider", (.010, .012, .009), (-.05 + .045 * i, y + .021, z), m["dash_pale"], .002, 1)))
        out.append(("body", box("ash_tray", (.110, .010, .036), (0, y + .011, .957), m["black"], .003, 1)))
        for x in (-.735, .735):
            out.append(("body", box("side_vent", (.085, .010, .050), (x, y + .006 + .014, 1.150), m["black"], .003, 1)))
            for i in range(4):
                out.append(("body", b.stand(box("vane", (.075, .012, .0022), (0, 0, 0), m["satin"]), (x, y + .025, 1.133 + .011 * i), (22, 0, 0))))
        out.append(("body", box("glove_box", (.400, .010, .125), (.410, y + .004, 1.045), m["dash"], .006, 2)))
        out.append(("body", box("glove_catch", (.050, .008, .014), (.410, y + .011, 1.092), m["satin"], .003, 1)))
        out.append(("body", c.rod("passenger_bar", [(.245, -.612, 1.152), (.255, -.572, 1.156), (.575, -.572, 1.156), (.585, -.612, 1.152)], .0125, m["vinyl"], 8, .025, 3)))
        for i in range(4):
            out.append(("body", box("switch", (.022, .010, .016), (DRIVER - .235, y + .005, 1.10 - .024 * i) if i < 3 else (DRIVER + .235, y + .005, 1.10), m["black"], .003, 1)))
    # column, stalks and wheel
    along = k.Matrix.Translation(WHEEL_AT) @ k.Matrix.Rotation(math.radians(180), 4, "Z") @ k.Matrix.Rotation(math.radians(COLUMN), 4, "X")
    shroud = c.cushion("column_shroud", [((0, .022, -.004), .034, .032, 0), ((0, .032, -.006), .042, .038, 0), ((0, .180, -.014), .046, .042, 0), ((0, .245, -.016), .040, .036, 0)], m["dash"], c.seg(detail, 14, 8))
    out.append(("body", b.move(shroud, along)))
    if detail == 0:
        for side_, lift in ((-1, .012), (1, .012)):
            out.append(("body", b.move(c.tapered("stalk", [(side_ * .040, .060, 0, .006), (side_ * .105, .052, lift, .0045), (side_ * .150, .046, lift * 1.6, .0065), (side_ * .172, .044, lift * 1.8, .0055)], m["black"], 8), along)))
        out.append(("body", b.move(lathe("ignition", [(.014, 0), (.013, .010), (0, .011)], 12, m["chrome"], "X", (-.052, .10, -.010)), along)))
    out += [("steering_wheel", p) for p in c.steering_wheel(WHEEL_AT, COLUMN, WHEEL_R, m, detail)]
    return out


def bucket(x, y, z, m, detail, wide=.25, arms=False):
    """A front seat around a hip point: base, squab, back, bolsters, headrest and runners."""
    q, out = c.seg(detail, 16, 8, 4), []
    top = z - .050                                             # where a person's weight has settled the squab
    if detail == 2:
        return [box("seat", (2 * wide, .50, .15), (x, y - .02, top - .085), m["bolster"]), b.stand(box("seat_back", (2 * wide - .02, .11, .60), (0, 0, .30), m["bolster"]), (x, y + .20, top - .03), (-14, 0, 0))]
    squab = [((x, y - .275, top - .080), wide - .045, .040, 0), ((x, y - .268, top - .066), wide - .012, .062, 0), ((x, y - .20, top - .058), wide, .070, 0), ((x, y + .05, top - .070), wide, .070, 0), ((x, y + .20, top - .080), wide - .012, .062, 0), ((x, y + .225, top - .080), wide - .06, .035, 0)]
    out.append(c.cushion("squab", squab if detail == 0 else [squab[i] for i in (0, 2, 5)], m["bolster"], q))
    lean = k.Matrix.Translation((x, y + .165, top - .060)) @ k.Matrix.Rotation(math.radians(-15), 4, "X") @ UPRIGHT
    # the back is made lying down, front face down, then stood up
    back = [((0, .000, 0), wide - .05, .035, 0), ((0, -.020, 0), wide - .012, .055, 0), ((0, -.14, 0), wide, .062, 0), ((0, -.40, 0), wide - .008, .055, 0), ((0, -.55, 0), wide - .026, .047, 0), ((0, -.588, 0), wide - .044, .040, 0), ((0, -.608, 0), wide - .076, .028, 0), ((0, -.616, 0), wide - .125, .013, 0)]
    out.append(b.move(c.cushion("seat_back", back if detail == 0 else [back[i] for i in (0, 2, 4, 7)], m["bolster"], q), lean))
    if detail == 0:
        # cloth middles, stitched in three rolls, standing a little proud
        for i in range(4):
            yy = y - .205 + .115 * i
            out.append(c.cushion("squab_roll", [((x, yy - .055, top + .000 - .012 * (i > 1)), wide - .085, .010, 0), ((x, yy - .045, top + .003 - .012 * (i > 1)), wide - .070, .016, 0), ((x, yy + .045, top + .001 - .012 * (i > 1)), wide - .070, .016, 0), ((x, yy + .055, top - .003 - .012 * (i > 1)), wide - .085, .010, 0)], m["cloth"], 12))
        for i in range(4):
            d = -.095 - .125 * i
            out.append(b.move(c.cushion("back_roll", [((0, d + .060, .050 - .003 * i), wide - .095, .010, 0), ((0, d + .050, .053 - .003 * i), wide - .080, .016, 0), ((0, d - .050, .053 - .003 * i), wide - .080, .016, 0), ((0, d - .060, .050 - .003 * i), wide - .095, .010, 0)], m["cloth"], 12), lean))
        for dx in (-1, 1):
            out.append(c.cushion("bolster", [((x + dx * (wide - .035), y - .24, top - .012), .020, .018, 0), ((x + dx * (wide - .036), y - .20, top - .006), .034, .032, 0), ((x + dx * (wide - .036), y + .08, top - .010), .034, .034, 0), ((x + dx * (wide - .035), y + .14, top - .016), .020, .020, 0)], m["bolster"], 10))
            out.append(b.move(c.cushion("back_bolster", [((dx * (wide - .036), -.06, .048), .020, .020, 0), ((dx * (wide - .038), -.12, .056), .034, .034, 0), ((dx * (wide - .046), -.42, .048), .032, .030, 0), ((dx * (wide - .052), -.48, .040), .018, .018, 0)], m["bolster"], 10), lean))
        for dx in (-.055, .055):
            out.append(b.move(c.rod("headrest_post", [(dx, -.595, .004), (dx, -.700, .004)], .006, m["chrome"], 6), lean))
    rest = [((0, -.655, .012), .095, .028, 0), ((0, -.665, .012), .122, .044, 0), ((0, -.762, .010), .122, .044, 0), ((0, -.784, .010), .112, .037, 0), ((0, -.797, .010), .086, .022, 0)]
    out.append(b.move(c.cushion("headrest", rest if detail == 0 else [rest[i] for i in (0, 1, 4)], m["bolster"], q), lean))
    for dx in (-.17, .17):
        out.append(box("runner", (.034, .44, .028), (x + dx, y - .02, FLOOR + .020), m["satin"], .004, 1 if detail == 0 else 0))
        out.append(box("seat_leg", (.022, .36, .16), (x + dx, y - .02, FLOOR + .115), m["black"], .004, 1 if detail == 0 else 0))
    if detail == 0:
        out.append(b.stand(lathe("recline_knob", [(.026, 0), (.024, .016), (0, .018)], 14, m["black"]), (x + math.copysign(wide - .004, x), y + .165, top - .055), (0, math.copysign(90, x), 0)))
    return out


def seats(m, o, detail):
    out = []
    for x in (DRIVER, -DRIVER):
        out += bucket(x, HIP_Y, HIP_Z, m, detail)
    # rear bench, split two and one
    y, z, q = .80, 1.00, c.seg(detail, 18, 8)
    top = z - .050
    if detail == 2:
        out += [box("bench", (1.30, .48, .20), (0, y - .02, top - .10), m["bolster"]), b.stand(box("bench_back", (1.28, .10, .58), (0, 0, .29), m["bolster"]), (0, y + .20, top - .04), (-13, 0, 0))]
        return [("body", p) for p in out]
    for x, w in ((.225, .435), (-.445, .220)):
        rows = [((x, y - .270, top - .075), w - .04, .040, 0), ((x, y - .262, top - .062), w - .010, .062, 0), ((x, y - .19, top - .055), w, .070, 0), ((x, y + .20, top - .078), w - .008, .062, 0), ((x, y + .225, top - .080), w - .05, .034, 0)]
        out.append(c.cushion("bench", rows if detail == 0 else [rows[i] for i in (0, 2, 4)], m["bolster"], q))
        lean = k.Matrix.Translation((x, y + .175, top - .060)) @ k.Matrix.Rotation(math.radians(-14), 4, "X") @ UPRIGHT
        rows = [((0, 0, 0), w - .05, .032, 0), ((0, -.02, 0), w - .010, .052, 0), ((0, -.14, 0), w, .058, 0), ((0, -.42, 0), w - .004, .050, 0), ((0, -.52, 0), w - .022, .038, 0), ((0, -.545, 0), w - .06, .018, 0)]
        out.append(b.move(c.cushion("bench_back", rows if detail == 0 else [rows[i] for i in (0, 2, 4, 5)], m["bolster"], q), lean))
        if detail == 0:
            places = ((-.21, .175), (.21, .175)) if w > .3 else ((0, .150),)
            for dx, half in places:
                for i in range(3):
                    yy, zz = y - .195 + .135 * i, top + .004 - .010 * i
                    out.append(c.cushion("bench_roll", [((x + dx, yy - .062, zz - .004), half - .016, .010, 0), ((x + dx, yy - .052, zz), half, .015, 0), ((x + dx, yy + .052, zz - .002), half, .015, 0), ((x + dx, yy + .062, zz - .006), half - .016, .010, 0)], m["cloth"], 12))
                    d = -.105 - .145 * i
                    out.append(b.move(c.cushion("bench_back_roll", [((dx, d + .070, .046 - .003 * i), half - .016, .010, 0), ((dx, d + .060, .049 - .003 * i), half, .015, 0), ((dx, d - .060, .048 - .004 * i), half, .015, 0), ((dx, d - .070, .044 - .004 * i), half - .016, .010, 0)], m["cloth"], 12), lean))
                out.append(b.move(c.cushion("rear_headrest", [((dx, -.555, .008), .085, .026, 0), ((dx, -.565, .008), .108, .038, 0), ((dx, -.665, .006), .108, .038, 0), ((dx, -.690, .006), .085, .022, 0)], m["bolster"], 14), lean))
    # belts: from the post, over the shoulder's side, down to the floor, and a buckle on its stalk
    strap = [(-.0235, -.0008), (.0235, -.0008), (.0235, .0008), (-.0235, .0008)]
    if detail == 0:
        for sign in (-1, 1):
            for y, z0 in ((o.pillar + .004, 1.56), (o.door_back + .03, 1.52)):
                x1, x0 = s.side(y, z0)[0] - .120, s.side(y, .80)[0] - .125
                out.append(sweep("belt", strap, [k.Vector(p) for p in ((sign * x1, y, z0), (sign * (x1 + .012), y - .004, 1.30), (sign * x0, y - .006, .90), (sign * x0, y - .006, FLOOR + .06 if y < .6 else .86))], m["belt"], cut=20))
                out.append(b.stand(box("belt_guide", (.016, .070, .034), (0, 0, 0), m["black"], .006, 1), (sign * (x1 + .008), y, z0 + .006)))
                out.append(box("belt_reel", (.050, .090, .090), (sign * (x0 + .008), y, FLOOR + .075 if y < .6 else .865), m["black"], .010, 1))
            out.append(c.rod("buckle_stalk", [(sign * .135, .02, .74), (sign * .140, -.01, .905)], .008, m["black"], 6))
            out.append(b.stand(box("buckle", (.032, .026, .058), (0, 0, 0), m["black"], .006, 1), (sign * .140, -.012, .925), (8, 0, 0)))
            out.append(b.stand(box("buckle_press", (.020, .004, .012), (0, -.014, .018), m["red"]), (sign * .140, -.012, .925), (8, 0, 0)))
    return [("body", p) for p in out]


def controls(m, o, detail):
    """Gear and transfer levers, handbrake, box between the seats, and three pedals."""
    if detail == 2:
        return []
    out, n = [], c.seg(detail, 12, 6)
    for x, y, long, r, name in ((-.030, -.400, .285, .023, "gear"), (.052, -.330, .205, .017, "transfer")):
        z = FLOOR + .165
        out.append(lathe(name + "_boot", [(.062, 0), (.058, .012), (.046, .020), (.048, .032), (.034, .042), (.035, .054), (.020, .066), (.010, .080)] if detail == 0 else [(.062, 0), (.04, .03), (.010, .08)], n, m["vinyl"], "Z", (x, y, z)))
        tip = (x - .012, y + long * .30, z + long)
        out.append(c.rod(name + "_lever", [(x, y, z + .06), (x, y + .015, z + long * .55), tip], .0062, m["satin"], 6, .05, 2))
        out.append(lathe(name + "_knob", [(0, -r * 1.1), (r * .55, -r * 1.05), (r * .95, -r * .3), (r * .92, r * .45), (r * .55, r * .95), (0, r)], n, m["vinyl"], "Z", tip))
    out.append(box("console", (.170, .400, .210), (0, .120, FLOOR + .185), m["vinyl"], .016, 2 if detail == 0 else 0))
    if detail == 0:
        out.append(c.cushion("console_lid", [((0, -.065, FLOOR + .300), .070, .010, 0), ((0, -.055, FLOOR + .302), .086, .018, 0), ((0, .300, FLOOR + .302), .086, .018, 0), ((0, .312, FLOOR + .300), .070, .010, 0)], m["bolster"], 12))
        out.append(c.rod("handbrake", [(-.118, .060, FLOOR + .12), (-.118, -.130, FLOOR + .205)], .010, m["satin"], 8))
        out.append(c.rod("handbrake_grip", [(-.118, -.095, FLOOR + .190), (-.118, -.215, FLOOR + .245)], .0145, m["vinyl"], 10))
        for i, (x, w, h, z) in enumerate(((DRIVER + .115, .062, .055, .715), (DRIVER + .010, .075, .055, .715), (DRIVER - .115, .046, .105, .680))):
            out.append(b.stand(box("pedal", (w, .012, h), (0, 0, 0), m["rubber"], .004, 1), (x, -.700, z), (-32 if i < 2 else -40, 0, 0)))
            out.append(c.rod("pedal_arm", [(x, -.708, z), (x, -.730, z + .12), (x, -.80, z + .235)], .008, m["black"], 6, .05, 2))
        out.append(box("foot_rest", (.085, .012, .150), (DRIVER + .245, -.715, .665), m["rubber"], .004, 1))
    return [("body", p) for p in out]


def inside(m, o, detail):
    out = []
    for f in (linings, floor, dash, seats, controls):
        out += f(m, o, detail)
    return out
