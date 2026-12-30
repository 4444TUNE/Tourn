"""Inside the Gibber Wagon: floor, trim, dash, right-hand steering, seats, belts, levers and pedals, and the inner skins of everything that opens.

Everything here lies in the level frame of shell.py; the whole car is tipped to its stance at the end. The steering wheel's size and place, the height of the
dash and the tops of the front seats are measured through the windscreen of photo st1 (design/art/measured). The dash's own layout, the door cards and the
seats' pattern are NOT measured yet: there is no licensed photo of them. Hips are at vehicles.json's seat points. The driver sits on the car's right, which is -x.
"""
import math

import factory as k
import shell as s
from factory import bodywork as b
from factory import carparts as c
from factory.shapes import box, lathe, sweep
from trim import without

DRIVER, HIP_Y, HIP_Z = -0.39, -0.10, 0.88                      # vehicles.json seats[0], turned into Blender's axes
WHEEL_AT, WHEEL_R, COLUMN = (DRIVER, -0.405, 1.243), 0.181, 24  # hub of the steering wheel, its radius, and how far the column lies back
FLOOR, CARGO = 0.560, 0.705
EAVE = s.GUTTER - .006                                        # where the inner sides meet the headlining
CREST = 1.372                                                 # top of the dash: it runs level right across, higher than the foot of the glass
GAUGE_Z = 1.292
GAUGES = {"speed": (DRIVER - .060, GAUGE_Z), "revs": (DRIVER + .060, GAUGE_Z)}
GAUGE_Y, GAUGE_LEAN, GAUGE_R = -0.620, 26, 0.0515               # the gauge face looks back at the driver, leaning away at the top


RUBBER, FOOT_RUBBER, TOP_RUBBER = .714, .033, s.SCREEN_LONG - .020   # where the windscreen's rubber stops: across, up from the foot, and at the head


def _showing(o):
    """A padded roll without its underside, which lies in the cushion it is stitched to."""
    return without(o, lambda f: f.normal.z < -.5)


def inner(deep, outer=s.thin_side):
    """The side of the car seen from inside: the same skin, `deep` metres in, facing the other way. u runs backwards."""
    def skin(u, v):
        x, y, z = outer(-u, v)
        return x - deep, y, z
    return skin


def turned(line):
    """An outline on the outer skin, carried over to the inner one."""
    return [(-p[0], p[1]) for p in line][::-1]


def rim(name, skin_a, line_a, skin_b, line_b, mat, step, flip=False):
    """The return edge between an outer panel and its inner skin."""
    bends = (*s.HARD, 1.166, s.BELT, 1.192) if step < .3 else (s.BELT,)      # the skin bends here, so the edge must too, or it cuts through the paint
    ring = b._tidy(line_a, step, True, (), bends)
    twin = [p + (q - p) for p, q in zip(ring, b._tidy(line_b, step, True, (), bends))] if line_b is not line_a else ring
    return b.grid(name, [[skin_a(p.x, p.y) for p in ring], [skin_b(p.x, p.y) for p in twin]], mat, around=True, smooth=40, flip=flip)


def linings(m, o, detail):
    """Inner skins: door shells with their cards, armrests, winders and handles; quarter, gate and hatch trims."""
    out, far = [], detail == 2
    kw = dict(step={0: .20, 1: .4, 2: 1}[detail], roll=0, turn=0, steps=0)
    deep, trim_, gate = (.052, .050, .045) if not far else (.016, .016, .016)      # far off there is no edge trim between the skins, so they sit close together or the light shows through
    for bone, outer, line, hole, front in (("door_front_l", s.front_frame, o.front_door, o.front_glass if far else o.front_pane, True), ("door_rear_l", s.rear_frame, o.rear_door, o.rear_glass if far else o.rear_pane, False)):
        edge, eye = b.grow(line, -.010), b.grow(hole, .006 if far else -.0015)
        parts = [b.panel("door_inner", inner(deep, outer), turned([(p[0], p[1]) for p in edge]), m["paint_dark"], (turned([(p[0], p[1]) for p in eye]),), rows=(s.BELT,), **kw)]
        thin = lambda depth: (lambda u, v: (lambda q: (q[0] - depth, q[1], q[2]))(outer(u, v)))
        parts.append(rim("door_edge", thin(.007), edge, thin(deep), edge, m["paint_dark"], kw["step"], flip=True))
        if not far:
            parts.append(rim("glass_edge", thin(.010), eye, thin(deep), eye, m["black"], kw["step"]))
            u0, u1 = min(p[0] for p in line), max(p[0] for p in line)
            # the card: cloth in the middle, vinyl round it, with a pocket below
            shape_ = [(u0 + .012, SILL_CARD), (u1 - .034, SILL_CARD), (u1 - .034, s.BELT + .004), (u0 + .012, s.BELT + .004)] if front else [(u0 + .034, SILL_CARD), (.785, SILL_CARD), (.862, .690), (.985, .872), (u1 - .040, .990), (u1 - .040, s.BELT + .004), (u0 + .034, s.BELT + .004)]
            shape_ = b.shape([(*p, .025) for p in shape_], o.n)
            parts.append(b.panel("door_card", inner(deep + .010), turned(shape_), m["vinyl"], step=kw["step"], roll=.004 if detail == 0 else 0, turn=.012, steps=1 if detail == 0 else 0))
            a, z = u0 + .075, u1 - .075
            a = u0 + (.270 if front else .230)
            mid = b.shape([(a, 1.022, .02), (z, 1.022, .02), (z, 1.148, .02), (a, 1.148, .02)], o.n)
            parts.append(b.panel("card_cloth", inner(deep + .0145), turned(mid), m["cloth"], step=kw["step"], roll=.003 if detail == 0 else 0, turn=.006, steps=1 if detail == 0 else 0))
            x = s.thin_side((u0 + u1) / 2, .97)[0] - deep - .035
            y = (u0 + u1) / 2 + (.05 if front else -.10)
            parts.append(c.cushion("armrest", [((x, y - .175, .965), .020, .018, 0), ((x, y - .165, .967), .032, .026, 0), ((x, y + .150, .975), .032, .028, 0), ((x, y + .165, .975), .020, .018, 0)], m["vinyl"], c.seg(detail, 12, 8)))
            if detail == 0:
                wx = s.thin_side(u0 + .30, .86)[0] - deep - .016
                w = .62 if front else .50
                parts.append(b.stand(lathe("winder_hub", [(.022, 0), (.020, .012), (0, .014)], 12, m["black"]), (wx, u0 + w * .55, .875), (0, -90, 0)))
                parts.append(c.rod("winder", [(wx - .016, u0 + w * .55, .875), (wx - .024, u0 + w * .55 + .075, .845)], .0065, m["chrome"], 6))
                parts.append(b.stand(lathe("winder_knob", [(.010, 0), (.011, .018), (.007, .026), (0, .027)], 10, m["black"]), (wx - .024, u0 + w * .55 + .075, .845), (0, -90, 0)))
                hx = s.thin_side(u0 + .2, 1.08)[0] - deep - .016
                parts.append(box("latch_cup", (.008, .110, .050), (hx, u0 + .16, 1.095), m["black"], .006, 1))
                parts.append(box("latch", (.010, .070, .016), (hx - .006, u0 + .165, 1.097), m["black"], .004, 1))
                pocket = b.shape([(u0 + .09, .575, .02), (u1 - .10 if front else .775, .575, .02), (u1 - .10 if front else .775, .690, .02), (u0 + .09, .690, .02)], 3)
                parts.append(b.panel("pocket", inner(deep + .034), turned(pocket), m["vinyl"], step=.3, roll=.005, turn=.022, steps=1))
                if front:
                    parts.append(b.stand(lathe("speaker", [(.082, 0), (.080, .007), (.070, .009), (.066, .005), (0, .009)], 12, m["black"]), (s.thin_side(u0 + .15, .76)[0] - deep - .012, u0 + .165, .760), (0, -90, 0)))
        out += [(bone, p) for p in parts]
    # quarter trims: the whole of the cargo side
    db, back = o.door_back, 2.150
    def over_wheel(r, y0, y1, low):
        """The bottom edge of a cargo trim: level, and up over the wheel box, so none of it hangs down inside the arch."""
        n = {0: 10, 1: 5, 2: 3}[detail]
        arc = [(s.AXLE - r * math.cos(math.pi * i / n), s.TYRE + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
        arc = [(y, z) for y, z in arc if y0 + .01 < y < y1 - .01 and z > low + .01]
        return [(y0, max(low, s.TYRE + math.sqrt(max(0, r * r - (s.AXLE - y0) ** 2))))] + arc + [(s.AXLE + math.sqrt(r * r - (low - s.TYRE) ** 2), low), (y1, low)]
    line = b.shape(over_wheel(.566, db + .004, back, CARGO - .007) + [(back, EAVE - .008), (db + .004, EAVE - .008)], 0)
    eye = b.grow(o.quarter_glass, .006) if far else b.grow(o.quarter_pane, .0005)
    parts = [b.panel("quarter_inner", inner(trim_), turned(line), m["lining"], (turned([(p[0], p[1]) for p in eye]),), rows=(s.BELT,), **kw)]
    if not far:
        thin = lambda depth: (lambda u, v: (lambda q: (q[0] - depth, q[1], q[2]))(s.side(u, v)))
        parts.append(rim("quarter_glass_edge", thin(.0095), eye, thin(.050), eye, m["black"], kw["step"]))
    out += [("body", q) for p in parts for q in b.both(p)]
    # corner posts between the quarter windows and the back door
    if not far:
        post = [[(lambda q: (q[0] - .050, q[1], z))(s.thin_side(back, z)), (s.gate_side(z) + .030, s.back(s.gate_side(z), z) - .046, z), (s.gate_side(z) + .0045, s.back(s.gate_side(z), z) - .046, z), (s.gate_side(z) + .0045, s.back(s.gate_side(z), z) - .004, z)] for z in (.686, .90, s.BELT, 1.40, 1.60, EAVE - .004)]
        out += [("body", q) for q in b.both(b.grid("corner_post", post, m["vinyl"], smooth=50, flip=True))]
        # the step behind the load floor, down to the panel under the doors
        step = [(2.300, CARGO - .001), (2.316, .700), (2.322, .686), (2.350, .6805)] if detail == 0 else [(2.300, CARGO - .001), (2.350, .6805)]
        out.append(("body", b.grid("tail_step", [[(x, y, z) for x in (.716, -.716)] for y, z in step], m["vinyl"], smooth=50, flip=True)))
    for bone, line, hole in (("barn_left", o.barn_left, o.left_glass), ("barn_right", o.barn_right, o.right_glass)):
        back_skin = lambda u, v: (lambda q: (q[0], q[1] - gate, q[2]))(s.rear(-u, v))
        edge, eye = b.grow(line, -.005), b.grow(hole, .006 if far else -.0195)      # up to the inner edge of the window rubber, whose back must not show from inside
        out.append((bone, b.panel("gate_inner", back_skin, turned([(p[0], p[1]) for p in edge]), m["paint_dark"], (turned([(p[0], p[1]) for p in eye]),), rows=(s.BELT,), **kw)))
        if not far:
            thin = lambda depth: (lambda u, v: (lambda q: (q[0], q[1] - depth, q[2]))(s.rear(u, v)))
            out.append((bone, rim("gate_edge", thin(.007), edge, thin(.045), edge, m["paint_dark"], kw["step"], flip=True)))
            if bone == "barn_right":                         # the lip the narrow door shuts against, with its seal
                lap = b.shape([(s.SPLIT - .020, .690, 0), (s.SPLIT + .020, .690, 0), (s.SPLIT + .020, 1.655, 0), (s.SPLIT - .020, 1.655, 0)], 0)
                out.append((bone, b.panel("gate_lap", lambda u, v: (lambda q: (q[0], q[1] - .049, q[2]))(s.rear(-u, v)), lap, m["rubber"], rows=(s.BELT,), step=.5, roll=0, turn=.004, steps=0, back=.004)))
            out.append((bone, rim("gate_glass_edge", thin(.010), eye, thin(.045), eye, m["black"], kw["step"])))
            out += [(bone, p) for p in gate_card(m, o, detail, line)]
    return out


def gate_card(m, o, detail, line):
    """The lining on the inside of one back door: a pressed card, a cover over the works and, on the door that opens first, its pull."""
    fine, face = detail == 0, lambda deep: (lambda u, v: (lambda q: (q[0], q[1] - deep, q[2]))(s.rear(-u, v)))
    x0, x1 = sorted((-min(p[0] for p in line), -max(p[0] for p in line)))
    slab = lambda name, a, z0, d, z1, r, deep, mat, roll: b.panel(name, face(deep), b.shape([(a, z0, r), (d, z0, r), (d, z1, r), (a, z1, r)], o.n), m[mat], step=2, rows=(.80, 1.0, 1.08), cols=((x0 + x1) / 2,), roll=roll if fine else 0, turn=.010, steps=1 if fine else 0)
    out = [slab("gate_card", x0 + .040, .725, x1 - .040, 1.150, .025, .055, "vinyl", .004)]
    if not fine:
        return out
    mid = (x0 + x1) / 2
    out.append(slab("gate_cover", x0 + .080, .800, x1 - .080, 1.060, .020, .0600, "vinyl", .003))
    for x in (x0 + .062, x1 - .062):
        out += [b.stand(lathe("gate_screw", [(.0075, 0), (.0070, .003), (0, .004)], 5, m["plated"]), (x, s.back(x, z) - .056, z), (90, 0, 0)) for z in (.760, .940, 1.115)]
    if x0 > -.5:                                             # the car's left: this one opens first, from a lever by the middle
        at = x0 + .115
        out += [box("gate_cup", (.112, .008, .052), (at + .02, s.back(at, 1.095) - .060, 1.100), m["black"], .004, 1), box("gate_pull", (.090, .016, .020), (at + .02, s.back(at, 1.095) - .068, 1.106), m["satin"], .005, 1)]
    else:                                                    # the wide one is held by bolts at its top and bottom
        out += [box("gate_bolt", (.024, .018, .130), (x1 - .030, s.back(x1, z) - .054, z), m["plated"], .004, 1) for z in (.780, 1.130)]
    return out


SILL_CARD = 0.545
UPRIGHT = k.Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))      # seat backs are made lying face up, then stood up


def floor(m, o, detail):
    """Carpet from the toe board to the back doors, tunnel, sills, door posts, headlining and wheel boxes."""
    out, far = [], detail == 2
    tunnel = lambda y: .185 - .075 * b.ease(-.45, .10, y) - .070 * b.ease(.10, .60, y)
    xs = (-.765, -.73, -.62, -.40, -.215, -.170, -.105, 0, .105, .170, .215, .40, .62, .73, .765) if detail == 0 else (-.765, -.5, -.19, -.12, .12, .19, .5, .765) if detail == 1 else (-.765, 0, .765)
    ys = [(-.882, 1.24), (-.872, .86), (-.835, .735), (-.650, FLOOR), (-.30, FLOOR), (.10, FLOOR), (.44, FLOOR), (.60, FLOOR), (.615, .67), (.63, CARGO), (1.0, CARGO), (1.6, CARGO), (2.301, CARGO)] if detail == 0 else [(-.882, 1.24), (-.835, .735), (-.650, FLOOR), (.60, FLOOR), (.62, CARGO), (2.301, CARGO)]

    def high(x, y, z):
        if y < -.88:                                          # low at the sides, where the scuttle outside drops to the guards
            z -= .105 * b.ease(.48, .66, abs(x))
        hump = (1 - b.ease(.112, .205, abs(x))) if y < .612 and not far else 0
        return max(z, FLOOR + tunnel(y) * hump) if hump else z
    rows = [[(x, y, high(x, y, z)) for x in xs] for y, z in ys]
    out.append(b.grid("carpet", rows, m["carpet"], smooth=40))
    # wheel boxes in the cargo space
    n = {0: 12, 1: 6, 2: 3}[detail]
    low = math.asin((CARGO - .02 - s.TYRE) / .575)            # from where it leaves the floor to where it meets it again
    arc = [(s.AXLE - .575 * math.cos(a), s.TYRE + .575 * math.sin(a)) for a in (low + (math.pi - 2 * low) * i / n for i in range(n + 1))]
    wide = [[(.520, y, z) for y, z in arc], [(.800, y, z) for y, z in arc]]
    out += b.both(b.grid("wheel_box", wide, m["carpet"], smooth=50, flip=True))
    face = [[(.520, y, CARGO - .021) for y, z in arc], [(.520, y, z) for y, z in arc]]
    out += b.both(b.grid("wheel_box_side", face, m["carpet"], smooth=30, flip=True))
    if far:
        out.append(b.panel("headlining", lambda u, v: (lambda q: (q[0] * .94, q[1], q[2] - .035))(s.roof(-u, v)), [(-.74, -.42), (.74, -.42), (.74, 2.16), (-.74, 2.16)], m["lining"], step=2, roll=0, turn=0, steps=0))
        return [("body", p) for p in out]
    # sills and the frame round the doors
    sill = [[(.748, y, .575), (.762, y, .575), (.769, y, .566), (.768, y, .478)] for y in (-.830, 0, .30, .86)]
    out += b.both(b.grid("sill_top", sill, m["paint_dark"], smooth=40, flip=False), b.grid("sill_foot", [[r[-1], (.764, r[0][1], .430)] for r in sill], m["void"], flip=False))      # under the door it is black: that is what shows between the sill and the step (st1, st2)
    if detail == 0:
        out += b.both(box("scuff", (.018, .62, .003), (.759, -.29, .5775), m["satin"], .001, 1), box("scuff", (.018, .44, .003), (.759, .54, .5775), m["satin"], .001, 1))

    def post(name, front, back, u, bottom=.56, mat="paint_dark", deep=.105, split=False, foot=0):
        """An upright between two doors, from y `front` to y `back` at each height. Up to `foot` its outside is black."""
        rows = []
        for z in (bottom, *(z for z in (.80, 1.0, 1.16) if z > bottom), s.BELT + .016, 1.40, 1.60, EAVE - .004) if detail == 0 else (bottom, s.BELT + .016, EAVE - .004):
            x, y0, y1 = s.thin_side(u, z)[0] - (.006 if z < s.BELT else .010), front(z), back(z)
            rows.append([(x - .034, y0 + .002, z), (x - .014, y0, z), (x - .014, y1, z), (x - .034, y1 - .002, z), (x - deep, y1 - .010, z), (x - deep, y0 + .010, z)])
        if not split:
            return [b.grid(name, [r[1:3] + r[4:] for r in rows], m[mat], around=True, smooth=30)]
        dark = [r[:4] for r in rows if r[0][2] <= foot]
        return [b.grid(name, [r[:4] for r in rows][max(0, len(dark) - 1):], m[mat], smooth=30), *([b.grid(name + "_foot", dark, m["void"], smooth=30)] if len(dark) > 1 else []), b.grid(name, [r[3:] + r[:1] for r in rows], m["vinyl"], smooth=30)]
    low = lambda below, above: lambda z: below if z < s.BELT else above(z)      # above the waist each stands behind its own pillar, a little wider than it
    out += b.both(*post("post_b", low(o.pillar - .050, lambda z: s.MID_FRONT(z) - .010), low(o.pillar + .050, lambda z: s.MID_REAR(z) + .012), o.pillar, split=detail == 0),
                  *post("post_c", low(o.door_back - .012, lambda z: s.BACK_FRONT(z) - .012), lambda z: o.door_back + .060, o.door_back, .93, split=detail == 0, foot=1.0), *post("post_c2", lambda z: o.door_back + .049, lambda z: o.door_back + .070, o.door_back, .93))
    # side of the footwell, ahead of the door
    out += b.both(b.grid("kick_panel", [[(s.thin_side(-.83, z)[0] - .062, y, z) for y in (-.812, -.925)] for z in (.545, .8, 1.0, 1.13)], m["vinyl"], smooth=40))
    out += b.both(b.grid("hinge_post", [[(s.thin_side(-.83, z)[0] - .012, -.835, z), (s.thin_side(-.83, z)[0] - .062, -.812, z)] for z in (.47, .8, 1.0, 1.15, s.BELT)], m["vinyl"], smooth=40))
    # pillar trims, from the rubber round the windscreen back to the door
    rows = []
    for i in range(6 if detail == 0 else 3):
        t = i / (5 if detail == 0 else 2)
        g = s.screen(RUBBER, s.SCREEN_LONG * (.008 + .952 * t))
        z = g[2]                                             # the glass bows, so its edge sits lower than its middle
        d = s.thin_side(s.slant(min(z, 1.66)) + .075, min(z, 1.66))
        rows.append([(g[0], g[1] + .001, z), (g[0] - .004, g[1] + .012, z), (g[0] - .010, g[1] + .040, z), (d[0] - .058, d[1] + .006, z), (d[0] - .052, d[1] + .018, z), (d[0] - .036, d[1] + .026, z)] if detail == 0 else [(g[0], g[1] + .001, z), (g[0] - .010, g[1] + .036, z), (d[0] - .056, d[1] + .010, z), (d[0] - .036, d[1] + .026, z)])
    out += b.both(b.grid("pillar_trim", rows, m["lining"], smooth=50, flip=True))
    if detail == 0:                                          # its hidden side, which shows through the edge of the glass from outside
        out += b.both(b.grid("pillar_back", [[(x + .002, y, z) for x, y, z in r[:4]] for r in rows], m["black"], smooth=50))
    # headlining, with rails over the doors
    end = s.ROOF_BACK - .075                                 # behind this the roof curves down, and the lining runs on level to the frame over the rear doors

    def flat(u, v):
        x, y, z = s.roof(-u, min(v, end))
        return x * .965, y + max(0, v - end), z - .026
    out.append(b.panel("headlining", flat, [(-.765, s.ROOF_FRONT + .012), (.765, s.ROOF_FRONT + .012), (.765, end + .016), (-.765, end + .016)], m["lining"], step=.3 if detail == 0 else .6, cols=(-.7, -.6, .6, .7), rows=(-.40, -.3, 1.95, end), roll=0, turn=0, steps=0))
    over = []                                                # the frame over the rear doors, from the edge of the lining to the seal
    for i in range(-4, 5) if detail == 0 else range(-2, 3):
        u = -.765 * i / (4 if detail == 0 else 2)
        x, y, z = flat(u, end + .015)
        over.append([(x, y, z), (x, s.back(min(.6, abs(x)), 1.660) - .053, 1.664), (x, s.back(min(.6, abs(x)), 1.655) - .022, 1.6525)])
    out.append(b.grid("rear_header", over, m["lining"], smooth=30))
    ys = (-.36, -.2, .3, .9, 1.5, 2.08)
    rail = [[(s.side(y, s.HEAD)[0] - .036, y, EAVE - .002), (s.side(y, s.HEAD)[0] - .078, y, EAVE - .018), (s.side(y, s.HEAD)[0] - .098, y, EAVE + .034)] for y in ys]
    out += b.both(b.grid("roof_rail", rail, m["lining"], smooth=60, flip=False))
    top = lambda x: s.screen(x, s.SCREEN_LONG)[0]
    lip = [[(*s.screen(x, TOP_RUBBER)[:1], s.screen(x, TOP_RUBBER)[1] + .001, s.screen(x, TOP_RUBBER)[2]), (top(x), s.screen(x, s.SCREEN_LONG)[1] + .012, s.screen(x, s.SCREEN_LONG)[2] - .026), (top(x), s.screen(x, s.SCREEN_LONG)[1] + .055, s.screen(x, s.SCREEN_LONG)[2] - .030), (top(x), s.screen(x, s.SCREEN_LONG)[1] + .075, s.screen(x, s.SCREEN_LONG)[2] + .002)] for x in (-.690, -.62, -.35, 0, .35, .62, .690)]
    out.append(b.grid("header_trim", lip, m["lining"], smooth=60, flip=False))
    if detail == 0:
        for x in (-.39, .39):
            y = s.screen(x, s.SCREEN_LONG)[1]
            out.append(c.cushion("visor", [((x, y + .055, 1.692), .185, .008, 0), ((x, y + .062, 1.693), .195, .011, 0), ((x, y + .185, 1.708), .195, .011, 0), ((x, y + .192, 1.709), .185, .008, 0)], m["lining"], 12))
        for y in (-.02, .72):
            for x in (.585,) if y < 0 else (.585, -.585):
                out.append(c.rod("grab_handle", [(x, y - .085, 1.694), (x - .035, y - .070, 1.668), (x - .035, y + .070, 1.668), (x, y + .085, 1.694)], .0085, m["vinyl"], 6, .02, 2))
        out.append(box("dome_lamp", (.075, .125, .022), (0, .42, 1.731), m["dash_pale"], .008, 1))
    # the inside mirror
    g = s.screen(0, s.SCREEN_LONG - .055)
    out.append(c.rod("mirror_stem", [(0, g[1] + .010, g[2]), (0, g[1] + .055, g[2] - .035)], .006, m["vinyl"], 6))
    out.append(b.stand(c.cushion("inside_mirror", [((0, -.016, 0), .105, .022, 0), ((0, -.008, 0), .122, .032, 0), ((0, .010, 0), .124, .034, 0)], m["vinyl"], c.seg(detail, 16, 8)), (0, g[1] + .068, g[2] - .040), (8, 0, 9)))
    out.append(b.stand(box("inside_glass", (.236, .002, .058), (0, .0115, 0), m["mirror"]), (0, g[1] + .068, g[2] - .040), (8, 0, 9)))
    return [("body", p) for p in out]


def dial(at, r, marks, major, label, m, detail, top, start=-130, end=130, unit=None, names=None):
    """One gauge as a flat face looking along +Y from the origin: ring, ticks, numbers and words. `names` stand at the long ticks in place of numbers."""
    parts = [b.stand(lathe("gauge_face", [(0, 0), (r, 0)][::-1], c.seg(detail, 32, 14), m["gauge"]), (0, 0, 0), (-90, 0, 0))]
    if detail != 0:
        return [b.move(p, at) for p in parts]
    ring = lathe("gauge_ring", [(r * 1.0, 0), (r * 1.01, .006), (r * 1.06, .007), (r * 1.08, 0)], 24 if r > .04 else 16, m["satin"])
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
        word = "" if not big else names[i // major] if names else str(round(top * i / marks))
        if word:
            n = b.stand(c.letters(word, .0066 if names else .0070 if len(word) < 3 else .0056, m["ink"], 1.0, 1), (0, 0, 0), (0, 0, 180))
            q = r * (.40 if names else .69)
            aside = q - .0021 * (len(word) - 1) * (not names)        # a long number sits further in, clear of its tick
            parts.append(b.stand(n, (-aside * math.sin(a), .0009, q * math.cos(a))))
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
    prof = [(-.800, 1.322), (-.720, 1.345), (-.665, 1.363), (-.638, CREST), (-.618, CREST - .003), (-.606, CREST - .018), (-.607, 1.232), (-.626, 1.214), (-.622, 1.060), (-.640, 1.005), (-.700, .975), (-.850, .985)]
    prof = prof if detail == 0 else [prof[i] for i in (0, 3, 5, 6, 8, 10, 11)] if detail == 1 else [prof[i] for i in (0, 3, 9)]
    wall = [round((DRIVER + x) / .70, 4) for x in (-.168, -.164, .164, .168)]        # the gauges sit in a hollow: these columns are its two side walls
    xs = (-1, -.94, *wall[:2], -.55, *wall[2:], 0, .27, .55, .78, .94, 1) if detail == 0 else (-1, -.93, *wall, .5, .93, 1) if detail == 1 else (-1, 1)
    half = lambda z: min(.700, s.thin_side(-.80, z)[0] - .060)
    drop = lambda x, z: .030 * b.ease(.90, 1.0, abs(x)) * b.ease(1.30, CREST, z)      # its top corners are rounded off beside the pillars
    hollow = [(-.638, CREST, -.700, CREST - .010), (-.618, CREST - .003, -.702, CREST - .012), (-.606, CREST - .018, -.704, CREST - .020), (-.607, 1.232, -.655, 1.226)]

    def face(x, y, z):
        for y0, z0, y1, z1 in hollow if not far and wall[1] <= x <= wall[2] else ():
            if (y, z) == (y0, z0):
                y, z = y1, z1
        return x * (half(z) if x not in wall else .70), y, z - drop(x, z)
    rows = [[face(x, y, z) for x in xs] for y, z in prof]
    if not far:                                              # its front edge runs up to the glass, all the way round the curve of it
        g = [s.screen(x * .712, FOOT_RUBBER) for x in xs]
        rows[0] = [(q[0], max(q[1], p[1] + .030), q[2]) for q, p in zip(rows[0], g)]
        rows = [[(p[0], p[1] + .004, p[2] - .020) for p in g], [(p[0], p[1] + .001, p[2]) for p in g]] + rows
    out.append(("body", b.grid("dash", [list(r) for r in zip(*rows)], m["dash"], smooth=38, caps=True, flip=True)))
    if far:
        return out
    # hood over the gauges: an open-backed box with a soft, crowned top
    n = c.seg(detail, 7, 3)

    def hood(y, grow, drop):
        half, top, r = .172 + grow, CREST + .005 + grow - drop, .034
        line = [(half, 1.214), (half, 1.27)] + [(half - r + r * math.cos(math.pi / 2 * i / (n - 1)), top - .006 - r + r * math.sin(math.pi / 2 * i / (n - 1))) for i in range(n)] + [(half * .45, top - .0012)]
        line += [(0, top)] + [(-x, z) for x, z in line[::-1]]
        return [(DRIVER + x, y, z) for x, z in line]
    rows = [hood(-.810, -.030, .050), hood(-.70, -.006, .010), hood(-.632, .004, 0), hood(-.602, .006, 0), hood(-.596, .003, 0), hood(-.600, -.004, 0), hood(-.670, -.007, 0)]
    if detail == 1:
        rows = [rows[i] for i in (0, 2, 4, 6)]
    out.append(("body", b.grid("binnacle", rows, m["dash"], smooth=45, flip=True)))
    plate = k.Matrix.Translation((DRIVER, GAUGE_Y - .003, GAUGE_Z)) @ k.Matrix.Rotation(math.radians(GAUGE_LEAN), 4, "X")
    out.append(("body", b.move(box("gauge_plate", (.330, .004, .134), (0, 0, .003), m["gauge"]), plate)))
    out.append(("body", b.grid("cluster_sill", [[(DRIVER + dx, y, z) for dx in (-.172, .172)] for y, z in ((-.612, 1.182), (-.581, 1.188), (-.578, 1.224), (-.586, 1.230), (-.598, 1.226))][::-1], m["dash"], smooth=50)))
    out += [("body", c.lit(p, "dash")) for p in dial(face_of("speed"), GAUGE_R, 18, 2, "km/h", m, detail, 180)]
    out += [("body", c.lit(p, "dash")) for p in dial(face_of("revs"), GAUGE_R, 12, 2, "x1000", m, detail, 6, unit="r/min")]
    if detail == 0:
        for i, (dx, word, names) in enumerate(((-.136, "FUEL", ("E", "", "F")), (.136, "TEMP", ("C", "", "H")))):
            at = k.Matrix.Translation((DRIVER + dx, GAUGE_Y - .0005, GAUGE_Z)) @ k.Matrix.Rotation(math.radians(GAUGE_LEAN), 4, "X")
            out += [("body", c.lit(p, "dash")) for p in dial(at, .021, 4, 2, None, m, detail, 1, names=names)]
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
        out.append(("body", box("stack", (.250, .014, .330), (0, y + .002, 1.178), m["dash_pale"], .006, 2)))
        for x in (-.062, .062):
            out.append(("body", box("vent", (.108, .010, .052), (x, y + .009, 1.303), m["black"], .003, 1)))
            for i in range(4):
                out.append(("body", b.stand(box("vane", (.098, .012, .0022), (0, 0, 0), m["satin"]), (x, y + .014, 1.2855 + .0117 * i), (22, 0, 0))))
        out.append(("body", box("radio", (.182, .012, .052), (0, y + .012, 1.222), m["black"], .002, 1)))
        out.append(("body", box("radio_window", (.090, .002, .017), (0, y + .0187, 1.231), m["gauge"])))
        for x in (-.074, .074):
            out.append(("body", b.stand(lathe("knob", [(.0115, 0), (.0105, .014), (0, .015)], 14, m["satin"]), (x, y + .018, 1.222), (-90, 0, 0))))
        for i in range(5):
            out.append(("body", box("button", (.014, .004, .007), (-.036 + .018 * i, y + .0195, 1.2085), m["satin"], .001, 1)))
        out.append(("body", box("heater", (.200, .008, .056), (0, y + .012, 1.142), m["black"], .002, 1)))
        for i in range(3):
            z = 1.158 - .016 * i
            out.append(("body", box("slot", (.150, .001, .003), (0, y + .0165, z), m["void"])))
            out.append(("body", box("slider", (.010, .012, .009), (-.05 + .045 * i, y + .021, z), m["dash_pale"], .002, 1)))
        out.append(("body", box("ash_tray", (.110, .010, .036), (0, y + .011, 1.062), m["black"], .003, 1)))
        for x in (-.612, .612):
            out.append(("body", box("side_vent", (.074, .010, .050), (x, y + .006 + .014, 1.303), m["black"], .003, 1)))
            for i in range(4):
                out.append(("body", b.stand(box("vane", (.066, .012, .0022), (0, 0, 0), m["satin"]), (x, y + .025, 1.286 + .011 * i), (22, 0, 0))))
        out.append(("body", box("glove_box", (.400, .010, .125), (.400, y + .004, 1.135), m["dash"], .006, 2)))
        out.append(("body", box("glove_catch", (.050, .008, .014), (.400, y + .011, 1.184), m["satin"], .003, 1)))
        out.append(("body", c.rod("passenger_bar", [(.215, -.612, 1.262), (.225, -.568, 1.266), (.545, -.568, 1.266), (.555, -.612, 1.262)], .0125, m["vinyl"], 8, .025, 3)))
        for i in range(4):
            out.append(("body", box("switch", (.022, .010, .016), (DRIVER - .222, y + .005, 1.190 - .026 * i) if i < 3 else (DRIVER + .222, y + .005, 1.190), m["black"], .003, 1)))
    # column, stalks and wheel
    along = k.Matrix.Translation(WHEEL_AT) @ k.Matrix.Rotation(math.radians(180), 4, "Z") @ k.Matrix.Rotation(math.radians(-COLUMN), 4, "X")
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
    tall = 1.150                                             # the shoulders of the real seats come to 1.48 m
    back = [((0, .000, 0), wide - .05, .035, 0), ((0, -.020, 0), wide - .012, .055, 0), ((0, -.14 * tall, 0), wide, .062, 0), ((0, -.40 * tall, 0), wide - .008, .055, 0), ((0, -.55 * tall, 0), wide - .026, .047, 0), ((0, -.588 * tall, 0), wide - .044, .040, 0), ((0, -.606 * tall, 0), wide - .075, .026, 0), ((0, -.614 * tall, 0), wide - .11, .012, 0)]
    out.append(b.move(c.cushion("seat_back", back if detail == 0 else [back[i] for i in (0, 2, 4, 7)], m["bolster"], q), lean))
    if detail == 0:
        # cloth middles, stitched in three rolls, standing a little proud
        for i in range(4):
            yy = y - .205 + .115 * i
            out.append(_showing(c.cushion("squab_roll", [((x, yy - .055, top + .000 - .012 * (i > 1)), wide - .085, .010, 0), ((x, yy - .045, top + .003 - .012 * (i > 1)), wide - .070, .016, 0), ((x, yy + .045, top + .001 - .012 * (i > 1)), wide - .070, .016, 0), ((x, yy + .055, top - .003 - .012 * (i > 1)), wide - .085, .010, 0)], m["cloth"], 10)))
        for i in range(4):
            d = (-.095 - .125 * i) * tall
            out.append(b.move(_showing(c.cushion("back_roll", [((0, d + .060, .050 - .003 * i), wide - .095, .010, 0), ((0, d + .050, .053 - .003 * i), wide - .080, .016, 0), ((0, d - .050, .053 - .003 * i), wide - .080, .016, 0), ((0, d - .060, .050 - .003 * i), wide - .095, .010, 0)], m["cloth"], 10)), lean))
        for dx in (-1, 1):
            out.append(c.cushion("bolster", [((x + dx * (wide - .035), y - .24, top - .012), .020, .018, 0), ((x + dx * (wide - .036), y - .20, top - .006), .034, .032, 0), ((x + dx * (wide - .036), y + .08, top - .010), .034, .034, 0), ((x + dx * (wide - .035), y + .14, top - .016), .020, .020, 0)], m["bolster"], 8))
            out.append(b.move(c.cushion("back_bolster", [((dx * (wide - .036), -.06, .048), .020, .020, 0), ((dx * (wide - .038), -.12, .056), .034, .034, 0), ((dx * (wide - .046), -.42 * tall, .048), .032, .030, 0), ((dx * (wide - .052), -.48 * tall, .040), .018, .018, 0)], m["bolster"], 8), lean))
    rest = [((0, -.708, .012), .095, .028, 0), ((0, -.718, .012), .126, .044, 0), ((0, -.813, .010), .126, .044, 0), ((0, -.835, .010), .114, .037, 0), ((0, -.848, .010), .088, .022, 0)]      # down on the seat back
    out.append(b.move(c.cushion("headrest", rest if detail == 0 else [rest[i] for i in (0, 1, 4)], m["bolster"], q), lean))
    for dx in (-.17, .17):
        out.append(box("runner", (.034, .44, .028), (x + dx, y - .02, FLOOR + .020), m["satin"], .004, 1 if detail == 0 else 0))
        out.append(box("seat_leg", (.022, .36, .110), (x + dx, y - .02, FLOOR + .085), m["black"], .004, 1 if detail == 0 else 0))
    if detail == 0:
        out.append(b.stand(lathe("recline_knob", [(.026, 0), (.024, .016), (0, .018)], 14, m["black"]), (x + math.copysign(wide - .004, x), y + .165, top - .055), (0, math.copysign(90, x), 0)))
    return out


def seats(m, o, detail):
    out = []
    for x in (DRIVER, -DRIVER):
        out += bucket(x, HIP_Y, HIP_Z, m, detail)
    # rear bench, split two and one
    y, z, q = .80, .90, c.seg(detail, 18, 8)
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
                    out.append(_showing(c.cushion("bench_roll", [((x + dx, yy - .062, zz - .004), half - .016, .010, 0), ((x + dx, yy - .052, zz), half, .015, 0), ((x + dx, yy + .052, zz - .002), half, .015, 0), ((x + dx, yy + .062, zz - .006), half - .016, .010, 0)], m["cloth"], 10)))
                    d = -.105 - .145 * i
                    out.append(b.move(_showing(c.cushion("bench_back_roll", [((dx, d + .070, .046 - .003 * i), half - .016, .010, 0), ((dx, d + .060, .049 - .003 * i), half, .015, 0), ((dx, d - .060, .048 - .004 * i), half, .015, 0), ((dx, d - .070, .044 - .004 * i), half - .016, .010, 0)], m["cloth"], 10)), lean))
                out.append(b.move(c.cushion("rear_headrest", [((dx, -.545, .008), .085, .026, 0), ((dx, -.553, .008), .108, .038, 0), ((dx, -.625, .006), .106, .036, 0), ((dx, -.645, .006), .085, .022, 0)], m["bolster"], 14), lean))
    # belts: from the post, over the shoulder's side, down to the floor, and a buckle on its stalk
    strap = [(-.0235, -.0008), (.0235, -.0008), (.0235, .0008), (-.0235, .0008)]
    if detail == 0:
        for sign in (-1, 1):
            for y, z0 in ((o.pillar + .004, 1.49), (o.door_back + .03, 1.45)):
                x1, x0 = s.thin_side(y, z0)[0] - .120, s.thin_side(y, .80)[0] - .125
                out.append(sweep("belt", strap, [k.Vector(p) for p in ((sign * x1, y, z0), (sign * (x1 + .012), y - .004, 1.30), (sign * x0, y - .006, .90), (sign * x0, y - .006, FLOOR + .06 if y < .6 else .86))], m["belt"], cut=20))
                out.append(b.stand(box("belt_guide", (.016, .070, .034), (0, 0, 0), m["black"], .006, 1), (sign * (x1 + .008), y, z0 + .006)))
                out.append(box("belt_reel", (.050, .090, .090), (sign * (x0 + .008), y, FLOOR + .075 if y < .6 else .865), m["black"], .010, 1))
            out.append(c.rod("buckle_stalk", [(sign * .135, .02, .74), (sign * .140, -.01, .845)], .008, m["black"], 6))
            out.append(b.stand(box("buckle", (.032, .026, .058), (0, 0, 0), m["black"], .006, 1), (sign * .140, -.012, .865), (8, 0, 0)))
            out.append(b.stand(box("buckle_press", (.020, .004, .012), (0, -.014, .018), m["red"]), (sign * .140, -.012, .865), (8, 0, 0)))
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
            out.append(b.stand(box("pedal", (w, .012, h), (0, 0, 0), m["rubber"], .004, 1), (x, -.725, z), (-32 if i < 2 else -40, 0, 0)))
            out.append(c.rod("pedal_arm", [(x, -.733, z), (x, -.755, z + .12), (x, -.825, z + .235)], .008, m["black"], 6, .05, 2))
        out.append(box("foot_rest", (.085, .012, .150), (DRIVER + .245, -.745, .665), m["rubber"], .004, 1))
    return [("body", p) for p in out]


def inside(m, o, detail):
    out = []
    for f in (linings, floor, dash, seats, controls):
        out += f(m, o, detail)
    return out
