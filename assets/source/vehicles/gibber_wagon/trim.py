"""Everything on the outside of the Gibber Wagon that is not painted sheet, as on the 1989 GQ ST it is measured from: glass, rubbers, grille, lamps, bumpers, flares, steps, mirrors, wipers, spare and plates.

The maker's badges and lettering are left off until there is a licence for them. Where one sits on the real car there is a plain space, and BADGES says where, so they can go on as a part of their own.
"""
import math

import factory as k
import shell as s
from factory import bodywork as b
from factory import carparts as c
from factory.shapes import box, rib

LAMP_AT, LAMP_Z, LAMP_R = 0.629, 0.918, 0.0825                # seven inch round headlamps
PLATE = "GBR 091"
BADGES = {"grille": (0, -2.170, .900), "guard": (.832, -.985, 1.080), "rear": (.500, 2.352, 1.135), "handle": (.420, 2.420, .990), "bonnet": None}


def flip(o):
    """The same part on the car's right."""
    new = b.other_side(o)
    k.bpy.data.objects.remove(o)
    return new


def evenly(run, n):
    """n + 1 points spread evenly along a run."""
    at = [0.0]
    for a, d in zip(run, run[1:]):
        at.append(at[-1] + math.dist(a, d))
    out, j = [], 0
    for i in range(n + 1):
        want = at[-1] * i / n
        while j < len(run) - 2 and at[j + 1] < want:
            j += 1
        t = (want - at[j]) / max(1e-9, at[j + 1] - at[j])
        out.append(tuple(p + (q - p) * t for p, q in zip(run[j], run[j + 1])))
    return out


def screw(at, m, r=.0045, out=(0, -1)):
    """A domed screw head; `out` is the way it faces, (x, y)."""
    o = k.lathe("screw", [(r, 0), (r * .8, r * .45), (0, r * .6)], 6, m["chrome"])
    return b.stand(o, at, (90, 0, math.degrees(math.atan2(out[0], -out[1]))))


# --- glass -------------------------------------------------------------------------------------------------------------------------------------------------------
def glass_and_rubber(m, o, detail):
    """(bone, part) for every window: tinted glass set back in black rubber, and the bars of the sliding ones."""
    out, far, near = [], detail == 2, detail == 0
    kw = dict(step={0: .16, 1: .3, 2: .8}[detail], roll=0, turn=0, steps=0)
    seal = dict(step=.16 if near else .5, roll=.003 if near else 0, steps=1 if near else 0, turn=.014 if not far else 0)
    fat = {**seal, "roll": .006 if near else 0, "steps": 2 if near else 0}
    # doors: glass runs in black channels
    for bone, line in (("door_front_l", o.front_glass), ("door_rear_l", o.rear_glass)):
        out.append((bone, b.panel("glass", s.side, b.grow(line, .004), m["glass"], lift=-.011, **kw)))
        if not far:
            out.append((bone, b.frame("rubber", s.side, line, .004, .011, m["rubber"], lift=.0010, **seal)))
    if not far:                                              # the back door's fixed rear pane has a bar in front of it
        bar = b.shape([(.906, 1.199), (.936, 1.199), (.934, 1.653), (.904, 1.653)], 0)
        out.append(("door_rear_l", b.panel("slider_bar", s.side, bar, m["black"], lift=-.004, back=.012, step=.25, roll=0, turn=.012, steps=0)))
    parts = [b.panel("glass", s.side, b.grow(o.quarter_glass, -.018 if not far else .006), m["glass"], lift=-.004, **kw)]
    if not far:
        parts.append(b.frame("rubber", s.side, o.quarter_glass, .008, .026, m["rubber"], lift=.0045, **fat))
        parts.append(b.panel("slider_bar", s.side, b.shape([(1.664, 1.205), (1.692, 1.205), (1.678, 1.650), (1.650, 1.650)], 0), m["black"], lift=.0020, back=.014, step=.25, roll=0, turn=.010, steps=0))
    out += [("body", p) for p in b.both(*parts)]
    for bone, line in (("barn_left", o.left_glass), ("barn_right", o.right_glass)):
        out.append((bone, b.panel("glass", s.rear, b.grow(line, -.016 if not far else .006), m["glass"], lift=-.002, **kw)))
        if not far:
            out.append((bone, b.frame("rubber", s.rear, line, .012, .022, m["rubber"], lift=.0050, **fat)))
    w, h = s.SCREEN_LOW - .010, s.SCREEN_LONG
    pane = b.shape([(-w, .008, .045), (w, .008, .045), (w, h - .008, .050), (-w, h - .008, .050)], o.n + (2 if near else 0))
    cols = (-.6, -.3, 0, .3, .6)
    out.append(("body", b.panel("windscreen", s.screen, b.grow(pane, -.020), m["glass"], cols=cols, **kw)))
    out.append(("body", b.frame("screen_rubber", s.screen, pane, .006, .028, m["rubber"], lift=.0055, cols=cols, **{**fat, "turn": .010 if not far else 0})))
    if not far:                                              # and the side of it seen from the seats
        within = lambda u, v: (lambda q: (q[0], q[1] + .009, q[2] - .006))(s.screen(-u, v))
        out.append(("body", b.frame("screen_rubber_in", within, pane, .012, .030, m["rubber"], step=.3 if near else .8, cols=cols, roll=0, turn=0, steps=0)))
    return out


# --- pillars, scuttle, gutters -----------------------------------------------------------------------------------------------------------------------------------
def pillars(m, o, detail):
    """Windscreen pillars, the scuttle between bonnet and glass, the strip over the screen, the roof gutters and what closes the roof at the back."""
    out, far, near, paint = [], detail == 2, detail == 0, m["paint_dark"]
    rows, n = [], {0: 8, 1: 4, 2: 1}[detail]
    for i in range(n + 1):
        t = -.200 + 1.190 * i / n
        z0, z1 = s.SCREEN_FOOT[1] - .029, s.SCREEN_HEAD[1] - .023
        z = z0 + (z1 - z0) * t
        face = s.screen(s.SCREEN_LOW - .020, t * s.SCREEN_LONG)      # its inner edge is under the rubber
        door = s.side(s.slant(z) - s.GAP / 2, z)
        ridge = [face[0] + (door[0] - face[0]) * .62, face[1] + (door[1] - face[1]) * .30 - .004, z]
        curve = [[(1 - q) ** 2 * p0 + 2 * q * (1 - q) * p1 + q * q * p2 for p0, p1, p2 in zip(door, ridge, face)] for q in ([j / 5 for j in range(6)] if near else [0, .5, 1])]
        rows.append([(door[0] - .034, door[1] + .004, z)] + curve + [(face[0] - .010, face[1] + .030, face[2] - .010)])
    # over the top it runs on into the roof as one pressing: past the roof's own front edge, and a little way along its surface
    top = rows[-1]

    def onto(along, across, lift):
        out = []
        for i in range(len(top)):
            q = max(0.0, min(1.0, (i - 1) / (len(top) - 3)))
            x, y, z = s.roof(.765 - .115 * q - across, s.ROOF_FRONT + .070 - .064 * q + along)
            out.append((x + lift, y, z + lift))
        return out
    if far:
        rows.append(onto(0, 0, -.002))
    else:
        over = onto(.004, 0, .0008)
        rows.append([(p[0] + (q[0] - p[0]) * .42, p[1] + (q[1] - p[1]) * .38, max(p[2], q[2]) - .001) for p, q in zip(top, over)])
        rows += [over, onto(.028, .010, .0005)]
    rows_p = rows
    out += b.both(b.grid("pillar", rows, paint, smooth=50, flip=True))
    # scuttle: body coloured, from the bonnet's back edge to the glass, dropping away at the corners to the guards
    near_ = [.12, .3, .5, .72, .9, .97] if near else [.4, .8]
    half = [("mid", q) for q in near_] + [("corner", 1.0)] + ([("fold", q) for q in ((.25, .5, .75) if near else (.5,))] if not far else []) + [("notch", 1.0)]
    front, back = [], []
    for kind, q in half:
        if kind in ("mid", "corner"):
            front.append(s.bonnet(s.U_CREST * q, s.BONNET_BACK + s.GAP))
            back.append(s.screen((s.SCREEN_LOW - .075) * q, -.004))
        else:
            u, v = (s.U_CREST + (s.U_SHUT - s.U_CREST) * q, s.BONNET_BACK + (s.BONNET_NOTCH - s.BONNET_BACK) * q + s.GAP)
            front.append(s.bonnet(u, v))
            back.append(s.screen(s.SCREEN_LOW - .075 + .075 * q, -.004))
    mid = (s.bonnet(0, s.BONNET_BACK + s.GAP), s.screen(0, -.004))
    f, r = [[(-x, y, z) for x, y, z in side[::-1]] + [centre] + side for side, centre in ((front, mid[0]), (back, mid[1]))]
    ts = (0, .10, .55, 1.0) if near else (0, 1.0)
    rows = [[tuple(p[i] + (q[i] - p[i]) * t for i in range(3)) for p, q in zip(f, r)] for t in ts]
    rows = [[(x, y - .002, z - .035) for x, y, z in rows[0]]] + rows + [[(x, y + .011, z + .012) for x, y, z in rows[-1]]]   # its back edge stands up behind the screen rubber, or the dash shows under it
    out.append(b.grid("scuttle", rows, paint, smooth=32))
    if not far:                                              # a plate under the corner where scuttle, guard and pillar meet, so the joints are dark and not open
        rows = [[(.600, -.905, 1.196), (.700, -.905, 1.186), (.775, -.905, 1.150)], [(.600, -.840, 1.236), (.700, -.840, 1.204), (.772, -.840, 1.160)], [(.600, -.770, 1.300), (.690, -.770, 1.262), (.755, -.780, 1.200)]]
        out += b.both(b.grid("scuttle_corner", rows, m["black"], smooth=50, flip=True))
    if near:                                                 # the air slots, a row of small ones ahead of the glass
        for i in range(16):
            x = -.085 + .024 * i
            p, q = s.bonnet(x, s.BONNET_BACK + s.GAP), s.screen(x, -.004)
            at = [p[j] + (q[j] - p[j]) * .70 for j in range(3)]
            out.append(b.stand(box("intake", (.010, .024, .003), (0, 0, 0), m["void"]), (at[0], at[1], at[2] + .0005), (-3, 0, 20)))
    # gutters along the tops of the doors, over the screen and across the back
    if not far:
        zs = [(-.034, s.HEAD - .012), (-.034, s.GUTTER + .001), (.0105, s.GUTTER + .001), (.0105, s.GUTTER + .010), (.0135, s.GUTTER + .010), (.0135, s.GUTTER - .005), (.004, s.HEAD + .004)][::-1]
        if detail == 1:
            zs = [(-.034, s.HEAD - .012), (-.034, s.GUTTER + .001), (.0135, s.GUTTER + .009), (.0135, s.GUTTER - .006)][::-1]

        def rail(u):
            p, q = s.side(u - .001, s.HEAD), s.side(u + .001, s.HEAD)
            w = math.hypot(q[0] - p[0], q[1] - p[1])
            return (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[1] - p[1]) / w, -(q[0] - p[0]) / w
        def tip(y, shift, over, top, foot):
            """The gutter's closed front end, one section of it: moved in towards the pillar by `shift`, sticking out `over`, from `foot` up to `top`."""
            x = s.side(-.330, s.HEAD)[0] - shift
            return [(x + (q if q < -.01 else min(q, over)), y, foot if z < s.GUTTER else top) for q, z in zs]
        round_ = [s.TURN + s.ROUND * q for q in ((.25, .5, .53, .56, .59) if near else (.5, .56))] + [s.GUTTER_END + .002]      # it stops where the corner turns into the roof
        out += b.both(b.band("gutter", rail, [-.330, 0, .6, 1.2, 1.7, 2.05] + round_, zs, paint, caps=(True, True)))
        g = s.GUTTER
        ends = [tip(-.3301, 0, .0135, g + .0085, g - .005), tip(-.350, .002, .0135, g + .0080, g - .005), tip(-.366, .010, .0125, g + .0050, g - .005), tip(-.376, .021, .0080, g + .0005, g - .006), tip(-.379, .034, .0040, g - .002, g - .006)]
        out += b.both(b.grid("gutter_end", ends if near else ends[::2], paint, smooth=50))
    else:                                                    # only what closes the slit between the roof and the doors
        ends = [(s.side(y, s.HEAD)[0], y) for y in (-.352, .9, 2.06)]
        out += b.both(b.grid("gutter", [[(x + .010, y, s.HEAD - .010), (x + .010, y, s.GUTTER + .006), (x - .040, y, s.GUTTER + .006)] for x, y in ends], paint, smooth=30, flip=True))
    # over the screen, body colour from the rubber up to the roof's front edge, and on round the rubber's top corners to the pillars
    us = [i / 6 for i in range(-6, 7)] if near else [i / 2 for i in range(-2, 3)]
    if far:
        lo = [s.screen(q * .704, s.SCREEN_LONG - .004) for q in us]
        hi = [s.roof(q * .690, s.ROOF_FRONT + .0004) for q in us]
    else:
        w, h = s.SCREEN_LOW - .010, s.SCREEN_LONG - .008     # the corner of the glass opening, its radius .050, and the edge 4 mm out from it
        lo = [s.screen(q * (w - .050), h + .004) for q in us]
        hi = [s.roof(q * .650, s.ROOF_FRONT + .0004) for q in us]
        inner = lambda r: tuple(p + (q - p) * .35 for p, q in zip(r[-2], r[-3]))      # just inside the pillar's edge, so the pillar laps it
        low = tuple(p + (q - p) * (.09 / (1.190 / n)) for p, q in zip(inner(rows_p[-4]), inner(rows_p[-5])))
        outer = [s.roof(.690, s.ROOF_FRONT + .0004), inner(rows_p[-3]), inner(rows_p[-4]), low]
        round_a = [s.screen(w - .050 + .054 * math.sin(a), h - .050 + .054 * math.cos(a)) for a in (math.pi / 8 * i for i in range(1, 5))]
        flip = lambda ps: [(-x, y, z) for x, y, z in ps[::-1]]
        lo, hi = flip(round_a) + lo + round_a, flip(outer) + hi + outer
    out.append(b.grid("header", [[(x, y + .02, z - .012) for x, y, z in lo], lo, hi], paint, smooth=50))
    # over the rear doors: the roof flares out to a thin lip that throws the rain clear, 12 mm above them, with a dark seal in the slot between
    us = [q * w for w, qs in ((-1, (1, .965, .92, .84, .67, .5, .33, .17)), (1, (0, .17, .33, .5, .67, .84, .92, .965, 1))) for q in qs] if near else [i / 2 for i in range(-2, 3)]
    rows = []
    for q in us:
        x, y, z = s.roof(q * s.ROOF_HALF * .925, s.ROOF_BACK - .0004)
        a = abs(x) / .6
        low, out_, skin = 1.692 - .0165 * a ** 3, s.back(x, 1.680) + .030 - .016 * a ** 8, s.back(x, 1.680)
        rows.append([(x, y, z), (x, y + (out_ - y) * .45, z + (low + .008 - z) * .70), (x, out_, low + .008), (x, out_ + .0005, low), (x, skin - .010, low + .002), (x, skin - .016, low + .002), (x, skin - .022, 1.652)])
    rows = [list(r) for r in zip(*rows)]
    out.append(b.grid("rear_lip", [rows[i] for i in ((0, 1, 2, 3, 4) if near else (0, 2, 3, 4))], paint, smooth=35))
    out.append(b.grid("rear_slot", rows[4:] if near else [rows[4], rows[6]], m["rubber"], smooth=35))
    if near:                                                 # a rubber cap on each end of the lip, on past the edge of the door (st2)
        x, y, z = rows[3][-1]
        out += b.both(b.stand(box("lip_cap", (.036, .026, .017), (0, 0, 0), m["rubber"], .005, 2), (x + .013, y - .012, z + .004), (0, 0, -14)))
    return [("body", p) for p in out]


# --- nose --------------------------------------------------------------------------------------------------------------------------------------------------------
def slab(ring, lo, hi):
    """The part of an outline between two heights, cut straight across."""
    for level, up in ((lo, 1), (hi, -1)):
        out = []
        for p, q in zip(ring, ring[1:] + ring[:1]):
            a, c = (p[1] - level) * up, (q[1] - level) * up
            if a >= 0:
                out.append((p[0], p[1]))
            if a * c < 0:
                out.append((p[0] + (q[0] - p[0]) * a / (a - c), level))
        ring = out
    return [p for i, p in enumerate(ring) if math.dist(p, ring[i - 1]) > 1e-5]


def nose(m, o, detail):
    """The grey moulded face: three louvred openings, round lamps in squarish dishes, corner lamps let into its ends, and the filler strip under the bonnet."""
    out, far, near = [], detail == 2, detail == 0
    U, end = s.nose_u, s.NOSE_LONG - .001
    grey = m["grey"]
    grilles = [b.shape([(U(q * .168), .806, .013), (U(q * .466), .806, .013), (U(q * .434), .990, .016), (U(q * .208), .990, .016)], o.n) for q in (1, -1)]
    grilles.append(b.shape([(-.112, .806, .013), (.112, .806, .013), (.136, .990, .016), (-.136, .990, .016)], o.n))
    lens = b.shape([(U(.750), .802, .012), (U(.8255), .802, .016), (U(.8255), .979, .016), (U(.764), .979, .010)], o.n)
    n = {0: 28, 1: 12, 2: 8}[detail]
    dish = b.shape([(U(.484), .796, .062), (U(.735), .796, .010), (U(.735), 1.016, .008), (U(.468), 1.016, .020)], {0: 5, 1: 2, 2: 1}[detail])
    floor = b.shape([(U(.528), .822, .052), (U(.731), .815, .008), (U(.731), 1.013, .006), (U(.512), 1.013, .016)], {0: 5, 1: 2, 2: 1}[detail])
    mirror = lambda line: [(-p[0], p[1]) for p in line][::-1]
    face = b.shape([(-end, .770), (-end + .020, .749), (end - .020, .749), (end, .770), (end, .992, .010), (U(.8125), 1.0215, .006), (U(.800), 1.026), (-U(.800), 1.026), (-U(.8125), 1.0215, .006), (-end, .992, .010)], {0: 3, 1: 1, 2: 0}[detail])
    kw = dict(step=.13 if near else .4, roll=.003 if near else 0, turn=.026 if not far else 0, steps=1 if near else 0)
    cols = [q * w for q in (U(.70), U(.757), U(.795), U(.822)) for w in (1, -1)]
    holes = [] if far else [*grilles, lens, mirror(lens), dish, mirror(dish)]
    out.append(b.panel("nose", s.prow, face, grey, holes, cols=cols, rows=(.768, .792) if near else (), **kw))
    sx, sy, long = s.STRIP_X, s.STRIP_Y, s.STRIP_LONG
    strip = b.shape([(-long, 1.021), (long, 1.021, .004), (long, s.STRIP_TOP, .027), (-long, s.STRIP_TOP, .027)], o.n)
    set_back = lambda u, v: (math.copysign(sx(abs(u)), u) if u else 0.0, sy(abs(u)) + .008 * b.ease(1.040, s.STRIP_TOP, v), v)
    out.append(b.panel("strip", set_back, strip, grey, cols=[q * w for q in (.70, .755, .80, .83) for w in (1, -1)], step=.2 if near else .5, roll=.004 if near else 0, turn=.02 if not far else 0, steps=2 if near else 0))
    # lamp dishes: a sloping wall down to a flat floor round each lamp
    eye = (U(LAMP_AT), LAMP_Z)

    def out_to(line, a):
        """How far a line round the lamp is from its middle in direction a."""
        d, best = (math.cos(a), math.sin(a)), 9
        for p, q in zip(line, line[1:] + line[:1]):
            e = (q[0] - p[0], q[1] - p[1])
            det = d[0] * -e[1] + d[1] * e[0]
            if abs(det) > 1e-12:
                w = (p[0] - eye[0], p[1] - eye[1])
                t, f = (w[0] * -e[1] + w[1] * e[0]) / det, (d[0] * w[1] - d[1] * w[0]) / det
                if t > 0 and -1e-6 <= f <= 1 + 1e-6:
                    best = min(best, t)
        return best
    if not far:
        ways = sorted({round(2 * math.pi * i / n, 5) for i in range(n)} | {round(math.atan2(p[1] - eye[1], p[0] - eye[0]) % (2 * math.pi), 5) for p in (dish if near else [])})
        ways = [a for i, a in enumerate(ways) if i == 0 or a - ways[i - 1] > .03]
        rows = []
        for line, deep in ((dish, .002), (floor, .036)):
            row = []
            for a in ways:
                t = out_to(line, a)
                x, y, z = s.prow(eye[0] + t * math.cos(a), eye[1] + t * math.sin(a))
                row.append((x, y + deep, z))
            rows.append(row)
        mid = s.prow(*eye)[1]
        ring = [(LAMP_AT + LAMP_R * 1.10 * math.cos(a), mid + .034, LAMP_Z + LAMP_R * 1.10 * math.sin(a)) for a in ways]
        rows += [ring, [(x, y + .02, z) for x, y, z in ring]]
        out += b.both(b.grid("lamp_dish", rows, grey, around=True, smooth=40))
    for x in (-LAMP_AT, LAMP_AT):
        y = s.prow(U(LAMP_AT), LAMP_Z)[1]
        out += c.round_lamp((x, y + (.016 if not far else .004), LAMP_Z), LAMP_R, m, detail, "headLeft" if x > 0 else "headRight", sealed=True)
    # five louvres in each opening, sloping back and up, with the dark of the radiator behind
    for q, (lo, hi) in enumerate(((.160, .470), (-.470, -.160), (-.140, .140))):
        if far:
            out.append(b.panel("grille", s.prow, b.grow(grilles[q], .002), m["satin"], lift=.002, step=.5, roll=0, turn=0, steps=0))
            continue
        xs = [lo + (hi - lo) * i / (3 if near else 1) for i in range(4 if near else 2)]
        for i in range(5):
            z = .8235 + .0322 * i

            def along(x):
                a, d = s.prow(U(x), .9), s.prow(U(x + .002), .9)
                t = math.atan2(d[1] - a[1], .002)
                return x, a[1] + .012, math.sin(t), -math.cos(t)
            sec = [(.0045, -.0010), (.0050, .0015), (-.0010, .0125), (-.024, .0190), (-.024, .0170), (-.0005, .0060)] if near else [(.005, 0), (-.001, .0125), (-.024, .019)]
            out.append(b.band("louvre", along, xs, [(a, z + d) for a, d in sec][::-1], m["satin"], caps=(False, False)))
    if not far:
        out.append(box("grille_dark", (1.30, .004, .37), (0, -2.066, .875), m["void"]))
    if near:                                                 # the raised lip under each opening
        for u0, u1 in ((U(.176), U(.458)), (U(-.458), U(-.176)), (-.104, .104)):
            lip = b.shape([(u0, .7925, .004), (u1, .7925, .004), (u1, .8035, .004), (u0, .8035, .004)], 1)
            out.append(b.panel("lip", s.prow, lip, grey, lift=.0035, step=.2, roll=.003, turn=.004, steps=1))
    # the gap over the bumper, with the panel behind it and its slots
    if not far:
        lower = lambda u, v: (lambda q: (q[0], q[1] + .045, q[2]))(s.prow(u, .9))[:2] + (v,)
        slots = [b.shape([(U(x0), .713), (U(x1), .713), (U(x1), .741), (U(x0), .741)], 0) for x0, x1 in ((-.40, -.25), (-.225, -.075), (.075, .225), (.25, .40))] if near else []
        out.append(b.panel("valance", lower, b.shape([(-end + .02, .690), (end - .02, .690), (end - .02, .762), (-end + .02, .762)], 0), grey, slots, step=.3, roll=0, turn=.008, steps=0))
    # corner lamps: clear over amber, four screws
    for left in (True, False):
        parts, split = [], .9345
        for name, mat, v0, v1, lamp in (("side_lamp", "lens_clear", split + .001, .9765, "tail"), ("indicator", "lens_amber", .8045, split - .001, "turn")):
            cell = slab(b.grow(lens, -.0022), v0, v1)
            q = b.panel(name, s.prow, cell, m[mat], step=.06 if not far else .3, roll=.003 if near else 0, turn=.010 if not far else 0, steps=1 if near else 0, lift=.0035)
            parts.append(c.lit(q, lamp + ("Left" if left else "Right")) if lamp == "turn" else c.lit(q, "tailLeft" if left else "tailRight"))
        if near:
            for x, z in ((.7695, .968), (.8190, .968), (.7590, .813), (.8185, .813)):
                p, q = s.prow(U(x), z), s.prow(U(x) + .001, z)
                e = (q[0] - p[0], q[1] - p[1])
                w = math.hypot(*e)
                parts.append(screw((p[0] + e[1] / w * .0035, p[1] - e[0] / w * .0035, z), m, .0036, (e[1] / w, -e[0] / w)))
        out += parts if left else [flip(p) for p in parts]
    return [("body", p) for p in out]


# --- tail --------------------------------------------------------------------------------------------------------------------------------------------------------
def tail(m, o, detail):
    """Corner lamps, the two rear doors' hinges, handle, lock and plate, and the spare on the wider door."""
    out, far, near = [], detail == 2, detail == 0
    inner = lambda v: s.turn_to(v, x=.7055)
    outer = lambda v: s.turn_to(v, y=2.318)
    hi, lo = .953, .686
    top = [(inner(hi), .9545), (2.438, .9595), (2.396, .9580), (2.330, .9450), (2.288, .9325)]      # it falls away towards the outside corner
    ring = b.shape([(outer(lo), lo, .012), (inner(lo), lo, .004), (*top[0], .004), top[1], top[2], top[3], (*top[4], .008), (outer(hi), .9130, .008)], o.n)
    cells = [("lens_red", 0, .8400, .950), ("lens_clear", 1, .7940, .8385), ("amber_tail", 2, .6885, .7925)]
    for left in (True, False):
        parts, end = [], "Left" if left else "Right"
        if not far:
            parts.append(b.panel("tail_housing", s.side, ring, m["bumper"], step=.05, roll=.003 if near else 0, turn=.012, steps=1 if near else 0, lift=.005))
        for lens, row, v0, v1 in cells:
            u0, u1 = outer((v0 + v1) / 2) + .004, inner((v0 + v1) / 2) - .0025
            um = 2.381
            pieces = [("tail_lens", u0, u1, "reverse")] if row == 1 or far else [("tail_lens", u0, um, ("tail" if row == 0 else "turn") + end), ("tail_lens", um, u1, ("brake" if row == 0 else "turn") + end)]
            deep = {"lens_red": "red_deep", "amber_tail": "amber_deep"}      # the outer half of each colour is far darker than the half over the bulb
            for name, a, d, lamp in pieces:
                roof = [(d, v1), (a, v1)] if row else [(u1, .9455), (2.432, .9500), (2.392, .9485), (2.327, .9345), (2.291, .9235), (u0, .9110)]
                level = lambda u: next(p[1] + (q[1] - p[1]) * (u - p[0]) / (q[0] - p[0]) for p, q in zip(roof, roof[1:]) if q[0] - 1e-6 <= u <= p[0] + 1e-6)
                over = [(d, level(d)), *[p for p in roof if a + .004 < p[0] < d - .004], (a, level(a))]
                cell = b.shape([(a, v0, .003), (d, v0, .003), *[(*p, .003) if i in (0, len(over) - 1) else p for i, p in enumerate(over)]], 2 if near else 0)
                parts.append(c.lit(b.panel(name, s.side, cell, m[deep.get(lens, lens) if a == u0 and not far else lens], step=.04 if not far else .3, roll=.004 if near else 0, turn=.012 if not far else 0, steps=1 if near else 0, lift=.0115), lamp if lamp != "reverse" else "reverse"))
        if near:
            for u, v in ((2.292, .9060), (2.4530, .8860), (2.4515, .7267), (2.2895, .7300)):
                p, q = s.side(u, v), s.side(u + .002, v)
                e = (q[0] - p[0], q[1] - p[1])
                w = math.hypot(*e)
                parts.append(screw((p[0] + e[1] / w * .0135, p[1] - e[0] / w * .0135, v), m, .0050, (e[1] / w, -e[0] / w)))
        out += [("body", p if left else flip(p)) for p in parts]
    # hinges, bare grey metal, standing proud at the outer edge of each door
    if not far:
        for bone, side in (("barn_left", 1), ("barn_right", -1)):
            for z0, z1 in ((1.006, 1.124), (.716, .826)):
                z = (z0 + z1) / 2
                x = s.gate_side(z)
                y = s.back(x, z)
                for part in (box("hinge_leaf", (.026, .010, z1 - z0), (side * (x - .016), y + .0045, z), m["bumper"], .003, 1 if near else 0), k.lathe("hinge_pin", [(0, 0), (.0085, 0), (.0085, z1 - z0), (0, z1 - z0)], 8 if near else 5, m["bumper"], "Z", (side * (x + .001), y + .007, z0))):
                    out.append((bone, part))
    # the handle's housing over the plate, on the narrow door
    face = lambda x, z: s.back(x, z)
    if far:
        out.append(("barn_left", box("handle", (.385, .036, .110), (.3615, face(.36, .99) + .016, .990), m["black"])))
    else:
        cut = b.shape([(-.554, .934, .014), (-.169, .934, .012), (-.169, 1.043, .010), (-.205, 1.047, .010), (-.550, 1.040, .012)], o.n)
        pocket = b.shape([(-.330, .960, .010), (-.182, .960, .010), (-.182, 1.024, .010), (-.330, 1.024, .010)], o.n)
        deck = lambda u, v: (u and -u or 0.0, s.back(-u, .99) + .030 - .012 * b.ease(1.0, 1.045, v), v)
        out.append(("barn_left", b.panel("handle_housing", deck, cut, m["black"], (pocket,), step=.12, roll=.007 if near else 0, turn=.034, steps=2 if near else 0)))
        out.append(("barn_left", b.panel("handle_pocket", deck, b.grow(pocket, .002), m["void"], step=.2, roll=0, turn=0, steps=0, lift=-.022)))
        lever = b.shape([(-.322, .985, .006), (-.192, .985, .006), (-.192, 1.012, .006), (-.322, 1.012, .006)], 2 if near else 0)
        out.append(("barn_left", b.panel("handle_lever", deck, lever, m["chrome"], step=.2, roll=.004 if near else 0, turn=.012, steps=1 if near else 0, lift=-.004)))
        out += [("barn_left", b.stand(k.lathe("lock", [(0, .007), (.008, .007), (.0115, .004), (.0125, 0)][::-1], 14 if near else 8, m["chrome"]), (.205, face(.205, .920), .920), (-90, 0, 0)))]
        if near:
            for x in (.27, .50):
                out.append(("barn_left", c.lit(box("plate_lamp", (.046, .016, .006), (x, face(x, .93) + .020, .932), m["lens_clear"]), "tailLeft")))
    out += [("barn_left", p) for p in c.number_plate((.4225, face(.4225, .855) + .006, .855), m, detail, PLATE, 180)]
    # spare on the wide door, in a plain black vinyl cover
    at, r = (-.250, 2.482, 1.062), .392
    n = {0: 40, 1: 18, 2: 10}[detail]
    prof = [(r - .012, -.108), (r - .002, -.085), (r + .003, -.03), (r + .003, .06), (r - .001, .092), (r - .014, .110), (r - .040, .119), (r - .100, .1235), (.14, .125), (0, .1255)] if near else [(r - .012, -.108), (r + .003, -.03), (r + .003, .070), (r - .020, .114), (.14, .125), (0, .1255)] if not far else [(r - .01, -.108), (r, .08), (r - .05, .122), (0, .125)]
    cover = k.lathe("spare_cover", prof, n, m["cover"], "Z", smooth=45)
    if sum(p.normal.dot(p.center - k.Vector((0, 0, 0))) * p.area for p in cover.data.polygons) < 0:
        cover.data.flip_normals()
    out.append(("barn_right", b.stand(cover, at, (-90, 0, 0))))
    out.append(("barn_right", b.stand(k.lathe("spare_tyre", ([(0, -.055), (.185, -.055), (.20, -.100), (r - .06, -.112), (r - .012, -.106)] if not far else [(0, -.108), (r - .012, -.108)])[::-1], n, m["rubber"], "Z"), at, (-90, 0, 0))))
    if not far:
        out.append(("barn_right", box("spare_bracket", (.20, .040, .22), (at[0], 2.360, at[2]), m["black"], .006, 1 if near else 0)))
    if near:                                                 # stitched seam round the edge of the cover
        ring_ = [(at[0] + (r - .010) * math.cos(2 * math.pi * i / n), at[1] + .1115, at[2] + (r - .010) * math.sin(2 * math.pi * i / n)) for i in range(n)]
        out.append(("barn_right", k.sweep("piping", [(.0035 * math.cos(a), .0035 * math.sin(a)) for a in (.5, 2.07, 3.64, 5.21)], ring_, m["cover"], closed=True)))
    return out


# --- bumpers -----------------------------------------------------------------------------------------------------------------------------------------------------
BAR_F = [(0, -2.204), (.25, -2.202), (.50, -2.192), (.742, -2.172)]
CAP_F = [(.742, -2.172), (.800, -2.160), (.842, -2.136), (.872, -2.098), (.888, -2.045), (.892, -1.98), (.892, -1.885)]
CAP_R = [(.842, 2.345), (.842, 2.392), (.834, 2.425), (.812, 2.448), (.775, 2.459), (.724, 2.464), (.629, 2.468), (.536, 2.470)]


def outline(points):
    """A plan line as band() wants it: u to (x, y, way out). The way out is to the left of its direction, turned to face away from the car."""
    x, y, long = s._run(points)

    def at(u):
        a, d = max(0.0, u - .004), min(long, u + .004)
        tx, ty = x(d) - x(a), y(d) - y(a)
        w = math.hypot(tx, ty)
        nx, ny = ty / w, -tx / w
        if nx * x(u) + ny * y(u) < 0:
            nx, ny = -nx, -ny
        return x(u), y(u), nx, ny
    return at, long


def bumpers(m, o, detail):
    """Painted steel bars with moulded ends in front; steel corners, over-riders and an aluminium step behind."""
    out, far, near = [], detail == 2, detail == 0
    grey, alu = m["bumper"], m["alu"]
    every = lambda long, n: [long * i / n for i in range(n + 1)]

    def rail(low, top, deep, lean=.030, r=.010):
        """Out from the plan line: an upright face, a sloping shoulder and a flat top running back."""
        if far:
            return [(0, low), (0, top - lean), (-deep * .5, top), (-deep, top), (-deep, low)]
        return [(-.012, low), (-.003, low + .004), (0, low + r), (0, top - lean - .006), (-.004, top - lean + .003), (-.028, top - .004), (-.034, top), (-deep, top), (-deep, low)]
    # front
    at, long = outline(BAR_F)
    bar = b.band("front_bumper", at, every(long, {0: 6, 1: 3, 2: 2}[detail]), rail(.500, .706, .085), grey, caps=(False, True))
    out += b.both(bar)
    at, long = outline(CAP_F)
    cap = b.band("front_corner", at, [.0035] + every(long, {0: 14, 1: 7, 2: 4}[detail])[1:], rail(.496, .712, .080, .034), m["corner"], caps=(True, True))
    out += b.both(cap)
    if near:
        for z in (.587, .659):
            out += b.both(screw((.760, -2.1705, z), m, .008, (.12, -1)))
    y = -2.204
    out += c.number_plate((-.115, y - .006, .600), m, detail, PLATE, 0)
    # rear corners: an upright face, a steep band leaning in above it, and a nearly flat top (st2 and dx2, both edges of each)
    at, long = outline(CAP_R)
    low, top = .493, .675
    sec = [(-.020, low), (-.006, low + .005), (0, low + .019), (0, .616), (-.004, .632), (-.0105, .655), (-.022, .665), (-.060, .671)] if near else [(-.006, low), (0, low + .015), (0, .620), (-.011, .658), (-.050, .670)] if not far else [(0, low), (0, .640), (-.030, .670)]
    rows = []
    for u in every(long, {0: 14, 1: 8, 2: 4}[detail]):       # its inner edge runs straight across behind the bend, so the top does not fold over itself
        x, y, nx, ny = at(u)[:4]
        w = u / long
        rows.append([(x + nx * q, y + ny * q, z) for q, z in sec] + [(.752 + (.536 - .752) * w, 2.345 + .025 * w, z) for z in (top, low)])
    out += b.both(outward(b.grid("rear_corner", rows, m["corner"], around=True, caps=True, smooth=40), .75, 2.40, .57))
    bolt = lambda x, y, z, mat: b.stand(k.lathe("bolt_head", [(.0105, 0), (.0085, .0042), (0, .0062)], 8, mat), (x, y, z), (-90, 0, 0))
    if near:
        for x in (.632, .731):
            for z in (.606, .539):
                out += b.both(bolt(x, 2.4675, z, m["corner"]))
    # over-riders: black mouldings that stand out past the corners, each with a foot hooked round the end of the step and a flange screwed to its kick panel
    rider = b.shape([(2.330, .486), (2.521, .486, .018), (2.523, .632, .026), (2.495, .651, .02), (2.365, .665, .01), (2.330, .665)], {0: 3, 1: 1, 2: 0}[detail])
    rows = [[(x, 2.43 + (y_ - 2.43) * q, .575 + (z - .575) * q) for y_, z in rider] for x, q in (((.460, .90), (.464, .965), (.472, 1), (.534, 1), (.542, .97), (.547, .91)) if near else ((.461, 1), (.546, 1)))]
    if not far:
        out += b.both(outward(b.grid("over_rider", rows, m["black"], around=True, caps=True, smooth=45), .503, 2.43, .575))
        out += b.both(box("rider_foot", (.050, .034, .050), (.444, 2.505, .5065), m["black"], .009, 1), box("rider_flange", (.046, .010, .108), (.446, 2.4085, .571), m["black"]))
        if near:
            out += b.both(box("rider_floor", (.046, .100, .010), (.444, 2.455, .5255), m["black"]), bolt(.446, 2.4135, .600, m["black"]), bolt(.446, 2.4135, .554, m["black"]))
    else:
        out += b.both(box("over_rider", (.085, .19, .17), (.503, 2.425, .571), m["black"]))
    lip = lambda u, v: (u, s.back(u, .69) + .004 - .016 * b.ease(.672, .682, v), v)
    out.append(b.panel("rear_sill", lambda u, v: lip(-u, v), b.shape([(-.70, .600), (.70, .600), (.70, .6815), (-.70, .6815)], 0), m["paint"], rows=(.670, .676) if near else (), step=.35, roll=0, turn=.02 if not far else 0, steps=0))
    # the step: a shelf, a kick panel, a ribbed tread and its nose
    x = .425
    step = [(2.372, .634), (2.399, .632), (2.4025, .628), (2.405, .531), (2.411, .5245), (2.498, .520), (2.508, .5165), (2.513, .508), (2.513, .490), (2.507, .483), (2.495, .483), (2.395, .490)] if near else [(2.372, .633), (2.403, .631), (2.406, .526), (2.513, .517), (2.513, .483), (2.395, .490)]
    out.append(outward(b.grid("rear_step", [[(q, y_, z) for y_, z in step] for q in (x, -x)], alu, around=True, caps=True, smooth=35), 0, 2.45, .505, only=2.36))
    if near:
        for i in range(8):
            out.append(rib("step_rib", (2 * x - .02, .0072, .0024), (0, 2.4185 + .0100 * i, .5247 - .0005 * i), alu))
    if not far:
        # towing eye in the middle, on a plate with four bolts, and the bar under it
        out.append(box("eye_plate", (.118, .010, .074), (0, 2.4115, .590), m["frame"], .004, 1 if near else 0))
        out.append(c.rod("eye", [(-.034, 2.414, .592), (-.034, 2.480, .592), (-.002, 2.512, .592), (.030, 2.480, .592), (.030, 2.414, .592)], .0085, m["frame"], 6 if near else 4, .024, 2 if near else 0))
        if near:
            out += [bolt(w * .043, 2.4165, z, m["plated"]) for w in (-1, 1) for z in (.5645, .6155)]
        for x in (-.46, .46):                                # front tow hooks
            out.append(c.rod("tow_hook", [(x, -2.06, .470), (x, -2.185, .470), (x, -2.192, .432), (x, -2.13, .430)], .0095, m["frame"], 6, .02, 2))
    return [("body", p) for p in out]


def leftward(o):
    """Face something on the car's left side out to the left."""
    if sum(p.normal.x * p.area for p in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


def outward(o, x, y, z, only=None):
    """Face a closed lump outwards from a point inside it."""
    mid = k.Vector((x, y, z))
    if sum(p.normal.dot(p.center - mid) * p.area for p in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


# --- flares, steps, mud flaps ------------------------------------------------------------------------------------------------------------------------------------
def flares(m, o, detail):
    """The moulded wheel-arch flares, mud flaps, sills and side steps."""
    out, on_door, far, near = [], [], detail == 2, detail == 0
    n = {0: 30, 1: 14, 2: 7}[detail]
    face = b.through([(-1.95, .930), (-1.85, .948), (-1.70, .958), (-1.45, .965), (-1.03, .962)])
    aft = b.through([(1.03, .948), (1.45, .949), (1.70, .944), (1.86, .936)])
    for line, rim, wide in ((s.OPEN_F, s.RIM_F, face), (s.OPEN_R, s.RIM_R, aft)):
        rows, door = [], []
        pairs = list(zip(evenly([q for q in line if q[1] > .575 or q[0] > 0], n), evenly([q for q in rim if q[1] > .575 or q[0] > 0], n)))
        cut = next((i for i, (e, f) in enumerate(zip(pairs, pairs[1:])) if (e[1][0] - o.joint[-1][0]) * (f[1][0] - o.joint[-1][0]) < 0), None) if line is s.OPEN_R and not far else None
        if cut is not None:                                  # the front of the rear flare is a separate piece that opens with the door
            (qa, ra), (qb, rb) = pairs[cut], pairs[cut + 1]
            t0 = (o.joint[-1][0] - ra[0]) / (rb[0] - ra[0])
            at = lambda t: tuple(tuple(e + (f - e) * t for e, f in zip(a, d)) for a, d in ((qa, qb), (ra, rb)))
            gap = .0018 / math.dist(ra, rb)
            pairs[cut + 1:cut + 1] = [at(t0 - gap), at(t0 + gap)]
            first = pairs[0][1][0] < pairs[-1][1][0]         # which end of the run is the door's
            cut += 2
        for q, r in pairs:
            x0 = s.side(r[0], r[1])[0]
            x1 = wide(q[0])

            def mix(t, x, proud=.004):
                """A point `t` of the way from the paint to the opening, never sunk below the paint under it."""
                y, z = r[0] + (q[0] - r[0]) * t, r[1] + (q[1] - r[1]) * t
                return max(x, s.side(y, z)[0] + proud) if t < .99 and proud else x, y, z
            if far:
                rows.append([mix(0, x0), mix(1, x1), mix(1.02, x1 - .06)])
                continue
            row = [mix(-.02, x0 - .004, 0), mix(0, x0 + .0045)]
            if near:
                row += [mix(.06, x0 + .0095), mix(.16, x0 + .014)]
            row += [mix(.62, x0 + (x1 - x0) * .70 + .004)] if near else []
            row += [mix(.90, x1 - .0025), mix(.985, x1), mix(1.0, x1 - .004), mix(1.0, x1 - .150)] if near else [mix(.95, x1), mix(1.0, x1 - .15)]
            rows.append(row)
        if cut is not None:
            door, rows = (rows[:cut], rows[cut:]) if first else (rows[cut:], rows[:cut])
            on_door.append(leftward(b.grid("flare", door, m["flare"], smooth=50)))
        out += b.both(leftward(b.grid("flare", rows, m["flare"], smooth=50)))
    if not far:
        # the black piece behind the front wheel, down to the flap, and the flaps
        for y, x0, x1, z0, z1, lean in ((-1.066, .670, .930, .210, .640, 7), (1.946, .590, .962, .230, .614, 5)):
            flap = b.panel("mud_flap", lambda u, v: (u, y, v), b.shape([(x0, z0, .03), (x1, z0, .03), (x1, z1, .01), (x0, z1, .01)], o.n), m["rubber"], step=.25, roll=.002 if near else 0, turn=.008, steps=1 if near else 0)
            back_ = b.panel("mud_flap_back", lambda u, v: (-u, y + .008, v), b.shape([(-x1, z0, .03), (-x0, z0, .03), (-x0, z1, .01), (-x1, z1, .01)], o.n), m["rubber"], step=.3, roll=0, turn=0, steps=0)
            turn = k.Matrix.Translation((0, y, z1)) @ k.Matrix.Rotation(math.radians(lean), 4, "X") @ k.Matrix.Translation((0, -y, -z1))
            out += b.both(b.move(flap, turn), b.move(back_, turn))
    # sills under the doors, tucked in, and the aluminium side steps
    line = b.shape([(-.930, .410), (.880, .410), (.860, s.SILL - s.GAP), (-.900, s.SILL - s.GAP)], 0)
    tuck = lambda u, v: (lambda q: (q[0] - (.012 + .020 * b.ease(.480, .43, v)), q[1], v))(s.thin_side(u, v))
    out += b.both(b.panel("sill", tuck, line, m["paint"], step=.4 if near else 1, roll=0, turn=.05, steps=0))
    y0, y1, x0, x1, top = -.785, .805, .795, .888, .463
    sec = [(x0, top - .010), (x0 + .012, top), (x1 - .014, top), (x1 - .003, top - .005), (x1, top - .015), (x1 - .001, top - .030), (x1 - .008, top - .035), (x0, top - .030)] if near else [(x0, top), (x1 - .006, top), (x1, top - .014), (x1 - .006, top - .034), (x0, top - .030)] if not far else [(x0, top), (x1, top), (x1, top - .034)]
    tread = b.grid("side_step", [[(x, y, z) for x, z in sec] for y in (y0 + .040, y1 - .040)], m["alu"], around=True, smooth=35)
    out += b.both(outward(tread, (x0 + x1) / 2, .05, top - .02))
    if near:
        for i in range(6):
            out += b.both(rib("tread_rib", (.0078, y1 - y0 - .085, .0027), (x0 + .0160 + .0117 * i, (y0 + y1) / 2, top), m["alu"]))
    if not far:
        for y, w in ((y0 + .021, .042), (y1 - .021, .042)):
            out += b.both(box("step_end", (x1 - x0 + .008, w, .040), ((x0 + x1) / 2 + .001, y, top - .0165), m["black"], .009, 2 if near else 0))
        for y in (-.55, .10, .60):
            out += b.both(box("step_arm", (.22, .040, .008), (.70, y, top - .036), m["frame"]))
    return [("body", p) for p in out] + [("door_rear_l", p) for p in on_door]


# --- handles, mirrors, wipers and small things --------------------------------------------------------------------------------------------------------------------
def handle(u, skin, m, detail):
    """A chrome lift-up bar over a painted finger scoop, centred at `u` just above the crease."""
    v, near = s.HANDLE_V, detail == 0
    if detail == 2:
        return [b.panel("handle", s.side, b.shape([(u - .080, v - .015), (u + .080, v - .015), (u + .080, v + .015), (u - .080, v + .015)], 0), m["chrome"], lift=.014, step=.3, roll=0, turn=0, steps=0)]
    cup = s.scoop(u, detail)
    bar = b.shape([(u - .080, v - .0155, .011), (u + .080, v - .0155, .011), (u + .080, v + .0150, .012), (u - .080, v + .0150, .012)], 3 if near else 1)
    out = [b.panel("handle_bar", s.side, bar, m["chrome"], lift=.027, step=.2, roll=.0100 if near else 0, turn=.027, steps=2 if near else 0)]
    if near:                                                  # a real hollow, let into a hole in the door
        rings = []
        for inset, deep in ((-.0008, .0040), (.0030, .0100), (.0100, .0155), (.0180, .0170)):
            rings.append([(lambda q: (q[0] - deep, q[1], q[2]))(skin(p.x, p.y)) for p in b.grow(cup, -inset)])
        o = b.grid("handle_cup", rings, m["paint_dark"], around=True, caps=(False, True), smooth=60)
        if sum(p.normal.x * p.area for p in o.data.polygons) < 0:
            o.data.flip_normals()
        out.append(o)
    else:
        out.append(b.panel("handle_cup", skin, cup, m["paint_dark"], lift=.0030, step=.2, roll=0, turn=0, steps=0))
    return out


def fittings(m, o, detail):
    """Door handles and locks, mirrors, wipers, washer jets, vents and the fuel flap."""
    out, far, near = [], detail == 2, detail == 0
    out += [("door_front_l", p) for p in handle(s.HANDLES[0], s.side, m, detail)]
    out += [("door_rear_l", p) for p in handle(s.HANDLES[1], s.thin_side, m, detail)]
    if near:
        p = s.side(.115, .977)
        out.append(("door_front_l", b.stand(k.lathe("door_lock", [(.0115, 0), (.0105, .003), (.007, .0042), (0, .0042)], 12, m["chrome"]), p, (90, 0, 90))))
    # mirrors: a deep squarish black head on a foot bolted to the door
    at, h = k.Vector((.890, -.560, 1.265)), .072
    head = lambda z: (at.x + .004 * (z - at.z) / h, .087 - .0085 * (z - at.z) / h)     # middle and half width at each height: narrower at the top
    if far:
        body = [box("mirror", (.174, .080, 2 * h), at, m["black"])]
    else:
        n, rows = c.seg(detail, 28, 12), []
        for d, q in ([(-.048, .62), (-.043, .84), (-.032, .95), (-.010, 1.0), (.022, 1.0), (.028, .985)] if near else [(-.046, .74), (-.022, 1), (.028, 1)]):
            row = []
            for i in range(n):
                a = 2 * math.pi * (i + .5) / n
                cx, cz = (math.copysign(abs(f(a)) ** (2 / 6.0), f(a)) for f in (math.cos, math.sin))
                z = at.z + h * q * cz
                x, w = head(z)
                row.append((x + w * q * cx, at.y + d + .030 * (1 - q) + .010 * cx * (1 - q), z))
            rows.append(row)
        body = [outward(b.grid("mirror_head", rows, m["black"], around=True, caps=True, smooth=45), at.x, at.y, at.z)]
        glass = b.shape([(head(z)[0] + side * head(z)[1] * .90, z, .020) for side, z in ((-1, at.z - h * .88), (1, at.z - h * .88), (1, at.z + h * .88), (-1, at.z + h * .88))], c.seg(detail, 4, 1))
        body.append(b.panel("mirror_glass", lambda u, v: (2 * at.x - u, at.y + .0290, v), [(2 * at.x - p[0], p[1]) for p in glass], m["mirror"], step=.3, roll=0, turn=0, steps=0))
        root = lambda v: s.side(-.592, v)[0]
        body.append(c.tapered("mirror_stalk", [(.826, -.575, 1.200, .021), (.824, -.580, 1.160, .020), (root(1.120) + .004, -.592, 1.120, .025), (root(1.104) - .002, -.597, 1.104, .021), (root(1.094) - .008, -.599, 1.094, .010)], m["black"], c.seg(detail, 8, 5)))
    out += [("door_front_l", p) for p in body]
    # vents behind the last side window
    # one flat plastic cover, standing a little prouder towards its foot so it clears the crease under it, with two louvres let into it
    def cover(u, v):
        if far:
            return s.side(u, v)
        (x0, y0, _), (x1, y1, _) = s.side(u, 1.215), s.side(u, 1.295)
        t, n = (1.295 - v) / .080, s.side(u + .002, 1.25)
        a = s.side(u, 1.25)
        e = (n[0] - a[0], n[1] - a[1])
        w, out_ = math.hypot(*e), .006 + .024 * max(0, (1.322 - v) / .160)
        return x1 + (x0 - x1) * t + e[1] / w * out_, y1 + (y0 - y1) * t - e[0] / w * out_, v

    vent = b.shape([(2.063, 1.1615, .003), (2.347, 1.1615, .012), (2.334, 1.3215, .012), (2.108, 1.3215, .005)] + ([(2.115, 1.282), (2.115, 1.245), (2.106, 1.208), (2.085, 1.181), (2.060, 1.166)] if not far else []), o.n)
    louvres = [[(2.156, 1.247, .008), (2.268, 1.250, .007), (2.268, 1.301, .007), (2.156, 1.300, .008)], [(2.182, 1.174, .008), (2.234, 1.174, .006), (2.269, 1.197, .004), (2.268, 1.236, .007), (2.170, 1.234, .008)]]
    pockets = [b.shape(q, 2) for q in louvres] if near else []
    out += [("body", p) for p in b.both(b.panel("vent", cover, vent, m["pale"], pockets, lift=0 if not far else .0055, step=.2 if near else .3, cols=(2.268, 2.290, 2.310, 2.330) if near else (2.29,), roll=.004 if near else 0, turn=.022 if not far else 0, steps=1 if near else 0))]
    if near:
        for q, u0, u1, v0, v1 in ((pockets[0], 2.183, 2.2625, 1.2510, 1.2960), (pockets[1], 2.191, 2.2635, 1.1845, 1.2320)):
            out += [("body", p) for p in b.both(b.panel("vent_floor", cover, b.grow(q, .002), m["pale"], lift=-.007, step=.2, roll=0, turn=0, steps=0))]
            cut = [(u0, v0), (u1 - (.018 if q is pockets[1] else 0), v0)] + ([(u1, v0 + .014)] if q is pockets[1] else []) + [(u1, v1), (u0, v1)]
            out += [("body", p) for p in b.both(b.panel("vent_hole", cover, b.shape(cut, 0), m["void"], lift=-.0062, step=.2, roll=0, turn=0, steps=0))]
            for i in range(1, 4):
                z = v0 + (v1 - v0) * i / 4
                slat = b.shape([(u0, z - .0014), (u1 - (.004 if i == 1 and q is pockets[1] else 0), z - .0014), (u1, z + .0014), (u0, z + .0014)], 0)
                out += [("body", p) for p in b.both(b.panel("vent_slat", cover, slat, m["pale"], lift=-.0040, step=.2, roll=0, turn=0, steps=0))]
        for u, v in ((2.289, 1.303), (2.291, 1.179)):
            p, q = cover(u, v), cover(u + .002, v)
            e = (q[0] - p[0], q[1] - p[1])
            q_ = math.hypot(*e)
            out += [("body", x) for x in b.both(screw((p[0] - e[1] / q_ * .001, p[1] + e[0] / q_ * .001, v), m, .0050, (e[1] / q_, -e[0] / q_)))]
    if far:
        return out
    # right-hand drive: both arms pivot to the car's left of their blades' middles and park to the left
    normal = (0, -.73, .69)
    for foot, tip, b0, b1 in ((-.52, (-.255, .105), (-.480, .080), (-.020, .118)), (.045, (.315, .105), (.090, .078), (.545, .118))):
        p = s.screen(foot, -.022)
        out += [("body", w_) for w_ in c.wiper((p[0], p[1] - .006, p[2] + .002), s.screen(*tip), (s.screen(*b0), s.screen(*b1)), normal, m, detail, arm=.0080)]
        if near:
            out.append(("body", b.stand(k.lathe("wiper_hub", [(.016, -.01), (.016, .012), (.010, .020), (0, .021)], 10, m["black"]), (p[0], p[1] - .006, p[2] + .002), (18, 0, 0))))
    if near:
        for x in (-.33, .33):
            f = s.bonnet(x, -1.06)
            out.append(("bonnet", box("washer_jet", (.020, .016, .009), (f[0], f[1], f[2] + .003), m["black"], .003, 1)))
        line = b.shape([(1.870, .780, .022), (2.045, .780, .022), (2.045, .928, .022), (1.870, .928, .022)], 5)
        flap = b.panel("fuel_flap", s.side, line, m["paint"], step=.2, roll=.0025, turn=.003, steps=1, lift=.0020)
        seam = b.frame("fuel_seam", s.side, line, .0022, .001, m["void"], lift=.0006, step=.2, roll=0, turn=0, steps=0)
        p = s.side(2.022, .852)
        lock = b.stand(k.lathe("fuel_lock", [(.0095, .002), (.0085, .005), (0, .005)], 10, m["chrome"]), p, (90, 0, 90))
        out += [("body", flip(q)) for q in (flap, seam, lock)]
    return out


def outside(m, o, detail):
    out = []
    for f in (glass_and_rubber, pillars, nose, tail, bumpers, flares, fittings):
        out += f(m, o, detail)
    return out
