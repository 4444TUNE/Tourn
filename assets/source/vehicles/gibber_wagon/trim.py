"""Everything on the outside of the Gibber Wagon that is not painted sheet, as on the 1989 GQ ST it is measured from: glass, rubbers, grille, lamps, bumpers, flares, steps, mirrors, wipers, spare and plates.

The maker's badges and lettering are left off until there is a licence for them. Where one sits on the real car there is a plain space, and BADGES says where, so they can go on as a part of their own.
"""
import math

import factory as k
import shell as s
from factory import bodywork as b
from factory import carparts as c
from factory.shapes import box, rib
from mathutils.geometry import tessellate_polygon

LAMP_AT, LAMP_Z, LAMP_R = 0.629, 0.918, 0.0825                # seven inch round headlamps
PLATE = "GBR 091"
BADGES = {"grille": (0, -2.170, .900), "guard": (.832, -.985, 1.080), "rear": (.500, 2.352, 1.135), "handle": (.446, 2.446, .988), "bonnet": None}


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


def facing(o, at, way):
    """Place a part that was made standing up, so that its top points along `way`."""
    return b.move(o, k.Matrix.Translation(at) @ k.Vector(way).to_track_quat("Z", "Y").to_matrix().to_4x4())


def off(skin, u, v, lift=0.0):
    """(a point `lift` out from a skin, the way the skin faces there)."""
    p, du, dv = (k.Vector(skin(*q)) for q in ((u, v), (u + .002, v), (u, v + .002)))
    n = (du - p).cross(dv - p).normalized()
    return p + n * lift, n


def screw(at, m, r=.0045, way=(0, -1, 0), cup=0.0, mat="chrome"):
    """A domed screw head, in a dark hole `cup` across when it is sunk into a moulding; `way` is where it faces."""
    head = facing(k.lathe("screw", [(r, 0), (r * .74, r * .55), (0, r * .82)], 6, m[mat]), at, way)
    return [head, facing(k.lathe("screw_cup", [(cup, .0003), (0, .0003)], 7, m["void"]), at, way)] if cup else [head]


# --- glass -------------------------------------------------------------------------------------------------------------------------------------------------------
def beside(ring, p, q):
    """The part of an outline to the left of the line from p to q."""
    out, d = [], (q[0] - p[0], q[1] - p[1])
    left = lambda a: d[0] * (a[1] - p[1]) - d[1] * (a[0] - p[0])
    for a, c in zip(ring, ring[1:] + ring[:1]):
        i, j = left(a), left(c)
        if i >= 0:
            out.append((a[0], a[1]))
        if i * j < 0:
            out.append((a[0] + (c[0] - a[0]) * i / (i - j), a[1] + (c[1] - a[1]) * i / (i - j)))
    return out


def ribbon(name, skin, p, q, wide, mat, lift, step=.16):
    """A thin flat strip `wide` across, from p to q on a skin."""
    d = (q[0] - p[0], q[1] - p[1])
    w = wide / 2 / math.hypot(*d)
    n = (-d[1] * w, d[0] * w)
    return b.panel(name, skin, [(p[0] - n[0], p[1] - n[1]), (q[0] - n[0], q[1] - n[1]), (q[0] + n[0], q[1] + n[1]), (p[0] + n[0], p[1] + n[1])], mat, lift=lift, step=step, roll=0, turn=0, steps=0)


def printed(name, skin, p, q, wide, mat, lift, step=.4):
    """The same strip, to be seen from both sides, as on glass."""
    return [ribbon(name, skin, p, q, wide, mat, lift, step), ribbon(name, lambda u, v: skin(-u, v), (-p[0], p[1]), (-q[0], q[1]), wide, mat, .0003 - lift, step)]


def glass_and_rubber(m, o, detail):
    """(bone, part) for every window: tinted glass set back in its rubber, the bar of the back door's window, the sliding panes behind it and the lines of the demister."""
    out, far, near = [], detail == 2, detail == 0
    kw = dict(step={0: .16, 1: .3, 2: .8}[detail], roll=0, turn=0, steps=0)
    seal = dict(step=.16 if near else .5, roll=.003 if near else 0, steps=1 if near else 0, turn=.014 if not far else 0)
    fat = {**seal, "roll": .006 if near else 0, "steps": 2 if near else 0}
    flat = dict(step=.2 if near else .5, roll=0, turn=0, steps=0)
    # doors: glass runs in black channels, with a dusty wiping strip along the bottom
    for bone, skin, line, pane in (("door_front_l", s.front_frame, o.front_glass, o.front_pane), ("door_rear_l", s.rear_frame, o.rear_glass, o.rear_pane)):
        out.append((bone, b.panel("glass", skin, b.grow(line if far else pane, .004), m["glass"], lift=-.007, **kw)))
        if not far:
            out.append((bone, b.panel("rubber", skin, b.grow(line, .003), m["rubber"], (pane,), lift=-.0035, **seal)))
        if near:
            (u0, v0), (u1, v1) = (min(pane, key=lambda q: q[0] * w + q[1] * 9) for w in (1, -1))
            out.append((bone, ribbon("wipe_strip", skin, (u0 - .010, v0 - .0065), (u1 + .010, v1 - .0065), .0125, m["seal"], -.0015, .3)))
    if not far:                                              # the back door's fixed rear pane has a bar in front of it: a grey face between two black lips
        out.append(("door_rear_l", b.panel("slider_bar", s.rear_frame, b.shape([(.8955, 1.201), (.9435, 1.201), (.9415, 1.652), (.8935, 1.652)], 0), m["black"], lift=-.004, back=.012, step=.25, roll=0, turn=.012, steps=0)))
        if near:
            out.append(("door_rear_l", ribbon("bar_face", s.rear_frame, (.9195, 1.208), (.9175, 1.646), .020, m["seal"], -.0026, .25)))
    line, pane = o.quarter_glass, o.quarter_pane
    if near:                                                 # two sliding panes that lap: seen twice over, the lap is the darker, and each pane's edge is a line
        rear_edge, front_edge = ((1.757, 1.195), (1.688, 1.640)), ((1.712, 1.195), (1.648, 1.640))
        whole = b.grow(pane, .006)
        parts = [b.panel("glass", s.side, beside(whole, *rear_edge), m["glass"], lift=-.010, **kw), b.panel("glass", s.side, beside(whole, *front_edge[::-1]), m["glass"], lift=-.004, **kw)]
        parts += printed("pane_edge", s.side, *rear_edge, .0035, m["black"], -.0094, .3) + printed("pane_edge", s.side, *((u + .013, v) for u, v in front_edge), .0220, m["cover"], -.0038, .3) + printed("pane_edge", s.side, *front_edge, .0040, m["pale"], -.0036, .3)      # a dark channel up the lap, with its bright edge in front (st2)
        parts.append(b.panel("pane_catch", s.side, [(1.2965, 1.337), (1.3135, 1.337), (1.3035, 1.3955), (1.2865, 1.3955)], m["black"], lift=-.0055, back=.012, step=.2, roll=0, turn=.004, steps=0))
    else:
        parts = [b.panel("glass", s.side, b.grow(line if far else pane, .006), m["glass"], lift=-.004, **kw)]
    if not far:
        parts.append(b.frame("gasket", s.side, line, .0030, .010, m["black"], lift=.0010, **flat))
        parts.append(b.panel("window_seal", s.side, b.grow(line, -.0045), m["seal"], (pane,), lift=.0045, **fat))
    out += [("body", p) for p in b.both(*parts)]
    for bone, line, pane in (("barn_left", o.left_glass, o.left_pane), ("barn_right", o.right_glass, o.right_pane)):
        out.append((bone, b.panel("glass", s.rear, b.grow(line, -.014 if not far else .006), m["glass"], lift=-.002, **kw)))
        if not far:
            out.append((bone, b.frame("gasket", s.rear, line, .0105, 0, m["black"], lift=.0010, **flat)))
            out.append((bone, b.panel("window_seal", s.rear, b.grow(line, .008), m["seal"], (pane,), lift=.0050, **fat)))
        if near:                                             # the demister: nine fine lines between two brown bars, printed on the inside of the glass (st2)
            w = 1 if bone == "barn_right" else -1            # the slanted outer edge, then the upright one by the split
            ends = [lambda v, w=w: w * (.5995 - .182 * (v - 1.186)), lambda v, w=w, q=min(abs(q[0]) for q in line): w * q + .042 if w > 0 else -q - .042]
            lines = [((e(1.303), 1.303), (e(1.534), 1.534), .0080, "demister") for e in ends] + [(*sorted((e(v), v) for e in ends), .0008, "seal") for v in (1.306 + .0281 * i for i in range(9))]
            out += [(bone, p) for a, d, wide, mat in lines for p in printed("demister", s.rear, a, d, wide, m[mat], -.0045, 1)]
    cols, more = (-.6, -.3, 0, .3, .6), o.n + (2 if near else 0)
    edge = b.shape([(-.732, -.004, .015), (.732, -.004, .015), (.747, .5825, .028), (-.747, .5825, .028)], more)
    pane = b.shape([(-.708, .027, .025), (.708, .027, .025), (.708, .558, .006), (-.708, .558, .006)], more)
    out.append(("body", b.panel("windscreen", s.screen, b.grow(pane, .006), m["glass"], cols=cols, **kw)))
    out.append(("body", b.panel("screen_rubber", s.screen, edge, m["rubber"], (pane,), lift=.0055, cols=cols, **{**fat, "turn": .010 if not far else 0})))
    if not far:                                              # and the side of it seen from the seats
        within = lambda u, v: (lambda q: (q[0], q[1] + .009, q[2] - .006))(s.screen(-u, v))
        out.append(("body", b.panel("screen_rubber_in", within, b.grow(edge, .006), m["rubber"], (b.grow(pane, -.002),), step=.3 if near else .8, cols=cols, roll=0, turn=0, steps=0)))
    return out


# --- pillars, scuttle, gutters -----------------------------------------------------------------------------------------------------------------------------------
def pillars(m, o, detail):
    """Windscreen pillars, the scuttle between bonnet and glass, the strip over the screen, the roof gutters and what closes the roof at the back."""
    out, far, near, paint = [], detail == 2, detail == 0, m["paint_dark"]
    rows, n = [], {0: 8, 1: 4, 2: 1}[detail]
    z0, z1 = s.SCREEN_FOOT[1] - .029, s.SCREEN_HEAD[1] - .023

    def across(z, n):
        """The pillar's rounded front at one height, from the door to its inner edge, which is under the screen's rubber."""
        t = (z - z0) / (z1 - z0)
        face, door = s.screen(s.SCREEN_LOW + .014 * t, t * s.SCREEN_LONG), s.side(s.slant(z) - s.GAP / 2, z)
        ridge = [face[0] + (door[0] - face[0]) * .62, face[1] + (door[1] - face[1]) * .30 - .004, z]
        return [[(1 - q) ** 2 * p0 + 2 * q * (1 - q) * p1 + q * q * p2 for p0, p1, p2 in zip(door, ridge, face)] for q in (j / n for j in range(n + 1))]
    for i in range(n + 1):
        z = z0 + (z1 - z0) * (-.200 + 1.190 * i / n)
        door, *_, face = curve = across(z, 5 if near else 2)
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
    near_ = [q / s.U_CREST for q in s.BACK_CUTS[detail][::-1]] + ([.97] if near else [])
    half = [("mid", q) for q in near_] + [("corner", 1.0)] + ([("fold", q) for q in ((.25, .5, .75) if near else (.5,))] if not far else []) + [("notch", 1.0)]
    front, back = [], []
    for kind, q in half:
        if kind in ("mid", "corner"):
            front.append(s.bonnet(s.U_CREST * q, s.BACK_EDGE(s.U_CREST * q) + s.GAP))
            back.append(s.screen((s.SCREEN_LOW - .075) * q, -.010))
        else:
            u, v = (s.U_CREST + (s.U_SHUT - s.U_CREST) * q, s.BONNET_BACK + (s.BONNET_NOTCH - s.BONNET_BACK) * q + s.GAP)
            front.append(s.bonnet(u, v))
            back.append(s.screen(s.SCREEN_LOW - .075 + .075 * q, -.010))
    mid = (s.bonnet(0, s.BACK_EDGE(0) + s.GAP), s.screen(0, -.010))
    f, r = [[(-x, y, z) for x, y, z in side[::-1]] + [centre] + side for side, centre in ((front, mid[0]), (back, mid[1]))]
    def pan(p, q, d):
        """The scuttle `d` back from the bonnet's edge at p, on the way to the glass at q. It swells a little on its way up, and only at the outer corners does it step down behind a level lip (st1)."""
        long = math.dist(p, q)
        t = min(1.0, d / long)
        return tuple(a + (c - a) * t for a, c in zip(p[:2], q[:2])) + (p[2] + (q[2] - p[2]) * t + .0075 * b.ease(.1, .9, t) * b.ease(.66, .50, abs(p[0])) - (.001 + .006 * b.ease(.42, .62, abs(p[0]))) * b.ease(.019, .030, d) * (1 - b.ease(.55, 1, t)),)
    rows = [[pan(p, q, d if d < 1 else math.dist(p, q)) for p, q in zip(f, r)] for d in ((0, .019, .030, .070, 1) if near else (0, 1))]
    rows = [[(x, y - .002, z - .035) for x, y, z in rows[0]]] + rows + [[(x, y + .020, z + .008) for x, y, z in rows[-1]]]   # its back edge stands up behind the screen rubber, or the dash shows under it
    out.append(b.grid("scuttle", rows, paint, smooth=32))
    if not far:                                              # a plate under the corner where scuttle, guard and pillar meet, so the joints are dark and not open
        rows = [[(.600, -.905, 1.196), (.700, -.905, 1.186), (.775, -.905, 1.150)], [(.600, -.840, 1.236), (.700, -.840, 1.204), (.772, -.840, 1.160)], [(.600, -.770, 1.300), (.690, -.770, 1.262), (.755, -.780, 1.200)]]
        out += b.both(b.grid("scuttle_corner", rows, m["black"], smooth=50, flip=True))
    if near:                                                 # the air slots, two runs of small slanted ones pressed into it just ahead of the glass (st1)
        def on(x, ahead):
            """The point of the scuttle at x, so far ahead of its back edge."""
            i = next(i for i in range(1, len(r) - 1) if x <= r[i][0])
            w = (x - r[i - 1][0]) / (r[i][0] - r[i - 1][0])
            y, z = zip(*(pan(p, q, math.dist(p, q) - ahead)[1:] for p, q in ((f[i - 1], r[i - 1]), (f[i], r[i]))))
            return x, y[0] + (y[1] - y[0]) * w, z[0] + (z[1] - z[0]) * w + .0014
        for x0, n_ in ((-.448, 13), (.030, 19)):
            for i in range(n_):
                x = x0 + .024 * i
                out.append(b.grid("intake", [[on(x + d + lean, ahead) for d in (-.0052, .0052)] for ahead, lean in ((.088, -.010), (.058, 0), (.028, .010))], m["void"]))
    # gutters along the tops of the doors, over the screen and across the back
    if not far:
        zs = [(-.034, s.HEAD - .012), (-.034, s.GUTTER + .001), (.0105, s.GUTTER + .001), (.0105, s.GUTTER + .010), (.0135, s.GUTTER + .010), (.0135, s.GUTTER), (.004, s.HEAD + .004)][::-1]
        if detail == 1:
            zs = [(-.034, s.HEAD - .012), (-.034, s.GUTTER + .001), (.0135, s.GUTTER + .009), (.0135, s.GUTTER)][::-1]

        def rail(u):
            p, q = s.side(u - .001, s.HEAD), s.side(u + .001, s.HEAD)
            w = math.hypot(q[0] - p[0], q[1] - p[1])
            return (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[1] - p[1]) / w, -(q[0] - p[0]) / w
        round_ = [s.TURN + s.ROUND * q for q in ((.25, .5, .53, .56, .59) if near else (.5, .56))] + [s.GUTTER_END + .002]      # it stops where the corner turns into the roof
        out += b.both(b.band("gutter", rail, [-.330, 0, .6, 1.2, 1.7, 2.05] + round_, zs, paint, caps=(True, True)))
        # in front it carries on round the top of the windscreen pillar as a ledge that shrinks away to the corner of the screen's rubber (st1, red1)
        way = across(s.GUTTER + .004, 8 if near else 4)
        way = [(s.side(-.330, s.HEAD)[0], -.330), *((p[0], p[1]) for p in way[:-1])]
        rows = []
        for i, p in enumerate(way):
            a, c = way[max(0, i - 1)], way[min(len(way) - 1, i + 1)]
            w = math.dist(a, c)
            q, nx, ny = i / (len(way) - 1), (a[1] - c[1]) / w, (c[0] - a[0]) / w
            over, deep, z = .0135 - .0095 * q, .010 - .005 * q, s.GUTTER + .004 * q
            rows.append([(p[0] + nx * d, p[1] + ny * d, z + h) for d, h in ((-.006, -.004), (over, 0), (over, deep), (over - .003, deep), (over - .003, .001 + .002 * q), (-.006, .001 + .002 * q))])
        out += b.both(outward(b.grid("gutter_end", rows, paint, around=True, caps=True, smooth=40), .60, -.36, 1.60))
    else:                                                    # only what closes the slit between the roof and the doors
        ends = [(s.side(y, s.HEAD)[0], y) for y in (-.352, .9, 2.06)]
        out += b.both(b.grid("gutter", [[(x + .010, y, s.HEAD - .010), (x + .010, y, s.GUTTER + .006), (x - .040, y, s.GUTTER + .006)] for x, y in ends], paint, smooth=30, flip=True))
    # over the screen, body colour from the rubber up to the roof's front edge, and on round the rubber's top corners to the pillars
    us = [i / 6 for i in range(-6, 7)] if near else [i / 2 for i in range(-2, 3)]
    if far:
        lo = [s.screen(q * .704, s.SCREEN_LONG - .004) for q in us]
        hi = [s.roof(q * .690, s.ROOF_FRONT + .0004) for q in us]
    else:
        w, h, r = .741, .5785, .028                         # its edge lies just inside the outer edge of the rubber, and follows its corners
        lo = [s.screen(q * (w - r), h) for q in us]
        hi = [s.roof(q * .650, s.ROOF_FRONT + .0004) for q in us]
        inner = lambda r: tuple(p + (q - p) * .35 for p, q in zip(r[-2], r[-3]))      # just inside the pillar's edge, so the pillar laps it
        low = tuple(p + (q - p) * (.09 / (1.190 / n)) for p, q in zip(inner(rows_p[-4]), inner(rows_p[-5])))
        outer = [s.roof(.690, s.ROOF_FRONT + .0004), inner(rows_p[-3]), inner(rows_p[-4]), low]
        round_a = [s.screen(w - r + r * math.sin(a), h - r + r * math.cos(a)) for a in (math.pi / 8 * i for i in range(1, 5))]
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
        out += b.both(b.stand(box("lip_cap", (.020, .026, .016), (0, 0, 0), m["rubber"], .005, 1), (x - .004, y - .012, z + .004), (0, 0, -14)))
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
    lens = b.shape([(U(.7515), .7995, .014), (U(.8345), .801, .014), (U(.8295), .978, .012), (U(.7555), .983, .008)], o.n)
    n = {0: 28, 1: 12, 2: 8}[detail]
    # a lamp dish's edge and its floor: upright at the outside, bowed at the inside, with a big soft bend at the inner foot (st1, dx1)
    if near:
        dish = [(U(x), v) for x, v in ((.4864, .993), (.4869, .962), (.4906, .927), (.4986, .880), (.5084, .852), (.5132, .838), (.5238, .820), (.5374, .805), (.5547, .798), (.592, .7945), (.680, .7945), (.707, .797), (.718, .804), (.7252, .818), (.7275, .845), (.7275, 1.0085), (.4866, 1.0085))]
        floor = [(U(x), v) for x, v in ((.5217, .984), (.530, .939), (.539, .868), (.550, .838), (.5655, .825), (.5915, .820), (.634, .818), (.706, .817), (.7262, .8175), (.7262, 1.0055), (.5217, 1.0055))]
    else:
        dish = b.shape([(U(.505), .7945, .050), (U(.7275), .7945, .020), (U(.7275), 1.0085, .006), (U(.4865), 1.0085, .010)], {1: 2, 2: 1}[detail])
        floor = b.shape([(U(.540), .818, .040), (U(.7262), .8175, .006), (U(.7262), 1.0055, .006), (U(.5217), 1.0055, .010)], {1: 2, 2: 1}[detail])
    mirror = lambda line: [(-p[0], p[1]) for p in line][::-1]
    face = b.shape([(-end, .7565, .004), (-U(.835), .7360, .004), (-U(.802), .7360), (-U(.792), .749), (U(.792), .749), (U(.802), .7360), (U(.835), .7360, .004), (end, .7565, .004), (end, .988, .010), (U(.8125), 1.0170, .006), (U(.800), 1.0194), (-U(.800), 1.0194), (-U(.8125), 1.0170, .006), (-end, .988, .010)], {0: 3, 1: 1, 2: 0}[detail])
    kw = dict(step=.13 if near else .4, roll=.003 if near else 0, turn=.026 if not far else 0, steps=1 if near else 0)
    cols = [q * w for q in (U(.70), U(.757), U(.795), U(.832)) for w in (1, -1)]
    holes = [] if far else [*grilles, lens, mirror(lens), dish, mirror(dish)]
    out.append(b.panel("nose", s.prow, face, grey, holes, cols=cols, rows=(.758, .768, .780, .792) if near else (), **kw))
    sx, sy, long = s.STRIP_X, s.STRIP_Y, s.STRIP_LONG
    strip = b.shape([(-long, 1.021), (long, 1.021, .004), (long, s.STRIP_TOP, .027), (-long, s.STRIP_TOP, .027)], o.n)
    set_back = lambda u, v: (math.copysign(sx(abs(u)), u) if u else 0.0, sy(abs(u)) + .008 * b.ease(1.040, s.STRIP_TOP, v), v)
    out.append(b.panel("strip", set_back, strip, grey, cols=[q * w for q in (.70, .755, .80, .83) for w in (1, -1)], step=.2 if near else .5, roll=.004 if near else 0, turn=.02 if not far else 0, steps=2 if near else 0))
    if near:                                                 # the dark line under it, where it stands off the moulding below (st1)
        out.append(b.panel("strip_gap", lambda u, v: (lambda q: (q[0], q[1] + .006, q[2]))(s.prow(u, v)), [(-U(.800), 1.0085), (U(.800), 1.0085), (U(.800), 1.0265), (-U(.800), 1.0265)], m["void"], step=.13, cols=cols, roll=0, turn=0, steps=0))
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
        for past, deep in (((0, .0022), (.80, .0200), (.96, .0240), (1.12, .0250)) if near else ((0, .002), (1, .024))):      # the slope, a soft bend at its foot, and the floor (st1)
            row = []
            for a in ways:
                t = out_to(dish, a) + (out_to(floor, a) - out_to(dish, a)) * past
                x, y, z = s.prow(eye[0] + t * math.cos(a), eye[1] + t * math.sin(a))
                row.append((x, y + deep, z))
            rows.append(row)
        mid = s.prow(*eye)[1]
        ring = [(LAMP_AT + .093 * math.cos(a), mid + .029, LAMP_Z + .093 * math.sin(a)) for a in ways]
        rows += [ring, [(x, y + .02, z) for x, y, z in ring]]
        out += b.both(b.grid("lamp_dish", rows, grey, around=True, smooth=40))
    for x in (-LAMP_AT, LAMP_AT):
        y = s.prow(U(LAMP_AT), LAMP_Z)[1]
        out += c.round_lamp((x, y + (.031 if not far else .012), LAMP_Z), LAMP_R, m, detail, "headLeft" if x > 0 else "headRight", sealed=True)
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
        slots = [b.shape([(U(x0), .698), (U(x1), .698), (U(x1), .754), (U(x0), .754)], 0) for x0, x1 in ((-.341, -.201), (-.196, -.049), (.049, .196), (.201, .341))] if near else []
        out.append(b.panel("valance", lower, b.shape([(-end + .02, .690), (end - .02, .690), (end - .02, .762), (-end + .02, .762)], 0), grey, slots, step=.3, roll=0, turn=.008, steps=0))
    # corner lamps: clear over amber, four screws
    for left in (True, False):
        parts, split = [], .9350
        for name, mat, v0, v1, lamp in (("side_lamp", "lens_clear", split + .001, .990, "tail"), ("indicator", "lens_amber", .790, split - .001, "turn")):
            cell = slab(b.grow(lens, -.0022), v0, v1)
            q = b.panel(name, s.prow, cell, m[mat], step=.06 if not far else .3, roll=.003 if near else 0, turn=.010 if not far else 0, steps=1 if near else 0, lift=.0035)
            parts.append(c.lit(q, lamp + ("Left" if left else "Right")) if lamp == "turn" else c.lit(q, "tailLeft" if left else "tailRight"))
        if near:
            for x, z in ((.7660, .9705), (.8213, .9683), (.7625, .8135), (.8249, .8169)):
                at, way = off(s.prow, U(x), z, .0038)
                parts += screw(at, m, .0036, way, .0052)
        out += parts if left else [flip(p) for p in parts]
    return [("body", p) for p in out]


# --- tail --------------------------------------------------------------------------------------------------------------------------------------------------------
def hinge(side, z0, z1, m, near):
    """One hinge of a back door: a grey plate across the shut line with nothing but dark behind it (st2, dx2)."""
    y, mid = s.back(.69, (z0 + z1) / 2), (z0 + z1) / 2
    face = y + (.0375 if z0 > 1 else .0300)
    if not near:
        return [outward(b.grid("hinge", [[(side * x, w, z) for x, w in ((.675, y - .004), (.675, face), (.7055, face), (.7055, y - .004))] for z in (z1, z0)], m["hinge"], around=True, caps=True, smooth=40), side * .691, y + .01, mid)]
    edge, end = (.6765, .7065) if z0 > 1 else (.6815, .7055)  # the lower plate is the narrower; both are nicked along the inner edge between their two ends (st2)
    high, low, rows = z1 - (z1 - z0) * .26, z0 + (z1 - z0) * .25, []
    for z, x0, q in ((z1, edge + .003, .0015), (z1 - .002, edge, 0), (high, edge, 0), (high - .0006, edge + .0040, 0), (low + .0006, edge + .0040, 0), (low, edge, 0), (z0 + .002, edge, 0), (z0, edge + .003, .0015)):
        rows.append([(side * x, w, z) for x, w in ((x0, face - .0070), (x0, face - .0016 - q), (x0 + .0016, face - q), (end - .0016, face - q), (end, face - .0016 - q), (end, face - .0070))])
    plate = outward(b.grid("hinge", rows, m["hinge"], around=True, caps=True, smooth=40), side * .691, face - .0035, mid)
    back_ = box("hinge_back", (end - edge - .003, face - .0068 - y + .004, z1 - z0 - .003), (side * (edge + end) / 2, (face - .0068 + y - .004) / 2, mid), m["void"])
    return [plate, back_]


def handle_hood(m, near):
    """The deep hood over the plate lamps, on the left of the back door's handle: a lip against the door, a rounded brow down to a crease, an upright face, and a lip below a groove. Its left end runs away to the door (st2)."""
    prof = [(None, 1.0425), (2.3750, 1.0415), (2.3756, 1.0378), (2.4010, 1.0362), (2.4180, 1.0290), (2.4300, 1.0185), (2.4375, 1.0070), (2.4456, .9700), (2.4395, .9676), (2.4395, .9648), (2.4490, .9622), (2.4490, .9535), (2.4470, .9515), (None, .9505)]
    prof = prof if near else [prof[i] for i in (0, 4, 6, 7, 11, 13)]
    rows = []
    end = b.through([(.9505, .5560), (.9622, .5500), (.9700, .5456), (.9990, .5427), (1.0228, .5405), (1.0400, .5366)])      # where the left end meets the door
    for x, q in ((None, 0), (.5335, .975), (.5285, 1), (.3735, 1), (.3655, .985), (.3615, .940)) if near else ((None, 0), (.530, 1), (.3615, 1)):
        door = [s.back(x or .545, z) for _, z in prof]
        rows.append([(x or end(z), d - .001 + ((y or d + .001) + .0017 * (.529 - (x or .529)) / .168 - d + .001) * q, z - (.0035 * (1 - q) if y is None and z > 1 else 0)) for d, (y, z) in zip(door, prof)])
    return outward(b.grid("handle_hood", rows, m["hood"], around=True, caps=(False, True), smooth=32), .46, 2.39, .985)


# the spare in its vinyl cover: the axle's place, then the cover from its open back edge round to the piping, as (radius, how far behind the axle's place) (st2)
SPARE, SPARE_R = (-.249, 2.482, 1.057), .392
COVER = [(.379, -.108), (.3915, -.0885), (.394, -.052), (.394, .018), (.388, .078), (.379, .108), (.3675, .1250)]


def sagged(o):
    """The cover hangs on its tyre: the face is 21 mm lower than the open back, and not quite square to the car."""
    for v in o.data.vertices:
        t = max(0, min(1.05, (v.co.y - 2.3935) / .2135))
        v.co.y += t * (.0116 * (v.co.z - 1.036) - .0274 * (v.co.x - SPARE[0]))
        v.co.z -= .021 * t
    return o


def cover_print(m, near):
    """The white print on the spare's cover, x to the right and z up as you stand behind it, facing -y: a mud tyre's tread that runs off the face at two sides, and three lines of
    lettering stepped across the middle. The layout is the real cover's (st2, laid flat); the tread is our own drawing, and the words are the wagon's name where the maker's were."""
    out, edge, step = [], .361, k.Vector((.0658, -.0554))
    low = lambda t: k.Vector((.0725, .0865)) + step * t      # the two sides of the rib down the middle of the tread
    top = lambda t: low(t) + k.Vector((.0077, .0092))
    lug = [(0, 0), (.009, .012), (.040, .015), (.050, 0), (.071, .002), (.055, .028), (.052, .056), (.036, .057), (.018, .063), (.005, .057), (-.016, .055), (-.033, .046), (-.046, .031)]
    if near:
        inner = [(.048, .175), (.056, .148), (.071, .146), (.091, .138), (.107, .145), (.114, .120)]
        tread = [lug, [(.036, .057), (.052, .056), low(0), low(-.16)], [low(-.5), low(.5), top(.5), top(-.5)], [low(-.66), (.0145, .092), (.019, .078), (.030, .074), (.039, .081), low(-.32)],
                 [top(-.27), top(.07), (.097, .118), (.092, .131), (.082, .135), (.074, .128)], [top(-.72), top(-.5), (.056, .148), (.048, .175)]]
    else:
        inner, tread = [], [[lug[i] for i in (0, 2, 3, 4, 6, 9, 12)]]
    for turn, first in ((0, (.028, .207)), (180 - 12, (-.210, -.125))):
        spin = k.Matrix.Rotation(math.radians(turn), 2)
        for i in range(-3, 6):
            at = lambda p: k.Vector(first) + spin @ (k.Vector(p) + step * i)
            for shape in tread:
                ring = within([at(p) for p in shape], edge)  # what runs over the edge of the face stops at it
                if len(ring) > 2:
                    out.append(flat("cover_tread", ring, m["plate"]))
            ring = [at(p) for p in inner]
            for p, q in zip(ring, ring[1:]):
                if min(p.length, q.length) < edge - .003:
                    out.append(flat("cover_tread", [p * min(1, edge / p.length), q * min(1, edge / q.length), q * (edge / q.length), p * (edge / p.length)], m["plate"]))
    for text, x0, x1, z0, z1, drop in (("GIBBER", -.322, .100, .028, .106, -.026), ("4X4", -.130, .112, -.072, .002, -.014), ("WAGON", -.148, .322, -.160, -.084, .004)):
        word = c.letters(text, .08, m["plate"], 1.10, 1 if near else 0, bold=.038)
        xs, zs = [v.co.x for v in word.data.vertices], [v.co.z for v in word.data.vertices]
        for v in word.data.vertices:                         # drawn out wide, leaning, and running a little downhill with the cloth
            s, u = (v.co.x - min(xs)) / (max(xs) - min(xs)), (v.co.z - min(zs)) / (max(zs) - min(zs))
            v.co.x, v.co.z = x0 + (x1 - x0 - .014) * s + .014 * u, z0 + (z1 - z0) * u + drop * (s - .5)
        out.append(word)
    for o in out:
        if sum(p.normal.y * p.area for p in o.data.polygons) > 0:
            o.data.flip_normals()
    return out


def within(ring, r, n=40):
    """The part of an outline inside a circle about the middle, the circle taken as n straight sides."""
    for i in range(n):
        if not ring or max(p.length for p in ring) < r * math.cos(math.pi / n):
            break
        a = 2 * math.pi * (i + .5) / n
        way, lim, out = k.Vector((math.cos(a), math.sin(a))), r * math.cos(math.pi / n), []
        for p, q in zip(ring, ring[1:] + ring[:1]):
            d, e = p.dot(way) - lim, q.dot(way) - lim
            if d <= 0:
                out.append(p)
            if (d < 0) != (e < 0) and abs(d - e) > 1e-9:
                out.append(p.lerp(q, d / (d - e)))
        ring = out
    return ring


def flat(name, ring, mat):
    """A flat shape from its outline, hollows and all, on the x-z plane."""
    keep = [p for i, p in enumerate(ring) if (p - ring[i - 1]).length > 1e-4]
    bm = k.bmesh.new()
    corners = [bm.verts.new((p[0], 0, p[1])) for p in keep]
    for tri in tessellate_polygon([[k.Vector((p[0], p[1], 0)) for p in keep]]):
        bm.faces.new([corners[i] for i in tri])
    return k.solid(name, bm, mat)


SCREWS = (2.4511, .8892), (2.4502, .7290), (2.3131, .9117), (2.3059, .7320)      # of the tail lamps (st2 with dx2)


def tail(m, o, detail):
    """Corner lamps, the two rear doors' hinges, handle, lock and plate, and the spare on the wider door."""
    out, far, near = [], detail == 2, detail == 0
    skin, inner = s.lamp_bed, lambda v, x=.7125: s.turn_to(min(v, .905), x=x)
    outer = lambda v: 2.2947 + .049 * (v - .7272)
    lo, proud = .686, .0225                                  # the lens stands a finger's width proud of its silver rim (st2 with dx2)
    top = [(2.417, .9581), (2.384, .9560), (2.3461, .9481), (2.3203, .9350), (2.3047, .9266), (2.2955, .9150), (2.2900, .8960)]      # it falls away towards the outside corner
    ring = b.shape([(2.2860, lo, .010), (inner(lo, .7045), lo, .004), (inner(.95, .7045), .9590, .004)] + top + [(2.2840, .7937), (2.2822, .7220)], 0)
    cells = [("lens_red", 0, .8400, .950), ("lens_tail", 1, .7940, .8385), ("amber_tail", 2, .6865, .7925)]
    for left in (True, False):
        parts, end = [], "Left" if left else "Right"
        if not far:
            parts.append(b.panel("tail_housing", skin, ring, m["corner"], step=.05, roll=.003 if near else 0, turn=.012, steps=1 if near else 0, lift=.012))      # its silver rim shows round the top and the outer edge
        if near:                                             # and the dark behind the lenses, which shows between them
            parts.append(b.panel("tail_bed", skin, [(2.2975, .689), (inner(.70) - .003, .689), (inner(.94) - .003, .9490), (2.4316, .9500), (2.4068, .9493), (2.381, .9465), (2.3515, .9380), (2.3262, .9278), (2.3115, .9212), (2.3055, .912), (2.301, .893), (2.2958, .7272)], m["void"], step=.06, lift=.0150, roll=0, turn=.008, steps=0))
        for lens, row, v0, v1 in cells:
            u0, u1 = outer((v0 + v1) / 2) + (.004 if far else 0), inner((v0 + v1) / 2)
            um = 2.381
            both = {0: ("tail" + end, "brake" + end), 1: ("reverse", "reverse"), 2: ("turn" + end, "turn" + end)}[row]
            # the outer half of each colour is far darker than the half over the bulb, whose inner edge is a plain strip
            strip, pieces = u1 - .0330, []
            if far:
                pieces = [(u0, u1, both[0], v0, v1, lens)]
            elif row == 1:
                pieces = [(u0, um, both[0], v0, v1, lens), (um, u1, both[1], v0, v1, lens)]
            else:
                deep, plain, mid = ("red_deep", "red_box", .9030) if row == 0 else ("amber_deep", "amber_box", v1)
                pieces = [(u0, um, both[0], v0, v1, deep), (um, strip, both[1], v0, mid, lens), (strip, u1, both[1], v0, mid, plain)] + ([(um, u1, both[1], mid, v1, plain)] if row == 0 else [])
            crown = [(u1, .9498), (2.432, .9506), (2.407, .9499), (2.382, .9471), (2.3507, .9384), (2.3255, .9281), (2.3112, .9216), (2.3045, .9120), (u0, .8960)] if row == 0 else [(u1, v1), (u0, v1)]
            level = lambda u: next(p[1] + (q[1] - p[1]) * (u - p[0]) / (q[0] - p[0]) for p, q in zip(crown, crown[1:]) if q[0] - 1e-6 <= u <= p[0] + 1e-6)
            r = {0: 3, 1: 1, 2: 0}[detail]
            whole = b.shape([(u0, v0, .020 if row == 2 else .003), (u1, v0, .003), (*crown[0], .003), *crown[1:-1], (*crown[-1], .003)], r)
            for a, d, lamp, lo_, hi_, mat in pieces:
                if hi_ < v1:
                    over = [(d, hi_), (a, hi_)]
                else:
                    over = [(d, level(d)), *[p for p in crown if a + .004 < p[0] < d - .004], (a, level(a))]
                under_ = [tuple(p) for p in whole if p.y < v0 + .021 and p.x < u0 + .021] if row == 2 and near and a == u0 else [(a, lo_)]
                parts.append(c.lit(b.panel("tail_lens", skin, under_ + [(d, lo_)] + over, m[mat], step=.045 if not far else .3, roll=0, turn=0 if not far else .010, steps=0, lift=proud), lamp))
            if not far:                                      # one moulding: its cells meet flush, and only its own outline is rounded off and folded back
                skirt = [[off(skin, p.x, p.y, lift)[0] for p in line] for line, lift in ((b.grow(whole, 0), proud), (b.grow(whole, .0016), proud - .0014), (b.grow(whole, .0016), .0135))]
                skirt = skirt if near else skirt[::2]
                parts.append(c.lit(outside_of(b.grid("tail_skirt", skirt, m[("red_deep", "lens_tail", "amber_deep")[row]], around=True, smooth=50), skin, 2.39, .80), both[0]))
        if not far:                                          # the silver rim stands level with the lens, along the whole of its top and down its outer edge (st2)
            rim = [((inner(.95), .9590), (inner(.95), .9512)), ((2.4170, .9581), (2.4165, .9516)), ((2.3840, .9560), (2.3820, .9488)), ((2.3461, .9481), (2.3510, .9401)), ((2.3203, .9350), (2.3250, .9297)), ((2.3047, .9266), (2.3103, .9231)),
                   ((2.2955, .9150), (2.3028, .9128)), ((2.2900, .8960), (2.3010, .8958)), ((2.2840, .7937), (2.2960, .7937)), ((2.2822, .7220), (2.2925, .7220)), ((2.2838, .6920), (2.2912, .6920))]
            at_ = lambda p, q, w, lift: off(skin, p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w, lift)[0]
            rows = [[at_(p, q, w, lift) for w, lift in ((0, .0100), (.04, .0205), (.22, .0232), (.84, .0232), (1, .0215), (1, .0130))] for p, q in rim]
            parts.append(outside_of(b.grid("tail_rim", rows if near else rows[::2], m["corner"], smooth=45), skin, 2.39, .80))
        if near:
            for u, v in SCREWS:
                at, way = off(skin, u, v, proud + .0010)
                parts += screw(at, m, .0050, way, .0080)
        out += [("body", p if left else flip(p)) for p in parts]
    # hinges, bare grey metal, standing proud across the outer edge of each door
    if not far:
        for bone, side in (("barn_left", 1), ("barn_right", -1)):
            for z0, z1 in ((1.021, 1.124), (.732, .834)):
                out += [(bone, p) for p in hinge(side, z0, z1, m, near)]
                if near:                                     # the dark behind the door's cut-in edge
                    out.append((bone, b.panel("hinge_dark", s.rear, [(-side * .677 - .026, z0 - .062), (-side * .677 + .026, z0 - .062), (-side * .677 + .026, z1 + .026), (-side * .677 - .026, z1 + .026)], m["void"], lift=-.014, step=1, roll=0, turn=0, steps=0)))
    # the handle's housing over the plate, on the narrow door
    face = lambda x, z: s.back(x, z)
    if far:
        out.append(("barn_left", box("handle", (.385, .036, .110), (.3615, face(.36, .99) + .016, .990), m["black"])))
    else:
        out.append(("barn_left", handle_hood(m, near)))
        cut = b.shape([(-.372, .9465, .002), (-.169, .9440, .022), (-.167, 1.041, .016), (-.372, 1.039, .002)], o.n)
        pocket = b.shape([(-.3605, .963, .002), (-.183, .963, .012), (-.183, 1.0325, .006), (-.3605, 1.0325, .002)], o.n)
        deck = lambda u, v: (-u, s.back(-u, 1.02) + .0359 - .016 * b.ease(1.015, 1.042, v) - .006 * b.ease(.962, .944, v), v)
        out.append(("barn_left", b.panel("handle_housing", deck, cut, m["hood"], (pocket,), step=.12, roll=.004 if near else 0, turn=.034, steps=1 if near else 0)))
        out.append(("barn_left", b.panel("handle_pocket", deck, b.grow(pocket, .002), m["void"], step=.2, roll=0, turn=0, steps=0, lift=-.024)))
        lever = b.shape([(-.327, .9930, .004), (-.2015, .9930, .006), (-.2015, 1.0305, .006), (-.327, 1.0305, .004)], 2 if near else 0)
        out.append(("barn_left", b.panel("handle_lever", deck, lever, m["chrome"], step=.2, roll=.004 if near else 0, turn=.014, steps=1 if near else 0, lift=-.006)))
        if near:                                             # the ledge under it
            out.append(("barn_left", b.panel("handle_ledge", deck, [(-.360, .9725), (-.200, .9725), (-.200, .9795), (-.360, .9795)], m["black"], step=.2, roll=.002, turn=.014, steps=1, lift=-.008)))
        out += [("barn_left", b.stand(k.lathe("lock", [(0, .0045), (.0065, .0050), (.0090, .0070), (.0125, .0045), (.0130, .0005), (.0148, .0003)][::-1], 14 if near else 8, m["chrome"]), (.2159, face(.2159, .9284), .9284), (-90, 0, 0)))]
        if near:
            out.append(("barn_left", facing(k.lathe("hood_peg", [(.0042, 0), (.0034, .0022), (0, .0030)], 7, m["chrome"]), (.5145, 2.3835, 1.0305), (0, .37, .93))))
            for x in (.405, .490):
                out.append(("barn_left", c.lit(box("plate_lamp", (.046, .016, .006), (x, face(x, .95) + .030, .9512), m["lens_clear"]), "tailLeft")))
    out += [("barn_left", p) for p in c.number_plate((.4225, face(.4225, .855) + .006, .855), m, detail, PLATE, 180)]
    if near:                                                 # the wiper on the wide door's glass, parked along its foot and running in behind the spare (st2)
        lie = lambda pts: [(-u, s.back(u, v) + lift, v) for u, v, lift in pts]
        out.append(("barn_right", c.rod("rear_wiper_arm", lie([(.300, 1.268, .030), (.470, 1.262, .029), (.523, 1.2565, .023)]), .0040, m["alu"], 5)))
        out.append(("barn_right", c.rod("rear_wiper_blade", lie([(.330, 1.2585, .0135), (.500, 1.2545, .0135), (.612, 1.2500, .0125)]), .0052, m["black"], 5)))
    # spare on the wide door, in a black vinyl cover
    at, r = SPARE, SPARE_R
    n = {0: 40, 1: 18, 2: 10}[detail]
    prof = COVER + [(.20, .1272), (0, .1280)] if near else [COVER[0], COVER[2], COVER[4], COVER[6], (0, .1280)] if not far else [COVER[0], COVER[4], COVER[6], (0, .128)]
    cover = k.lathe("spare_cover", prof, n, m["cloak"], "Z", smooth=45)
    if sum(p.normal.dot(p.center - k.Vector((0, 0, 0))) * p.area for p in cover.data.polygons) < 0:
        cover.data.flip_normals()
    parts = [b.stand(cover, at, (-90, 0, 0))]
    if not far:
        parts += [b.stand(p, (at[0], at[1] + .1292, at[2]), (0, 0, 180)) for p in cover_print(m, near)]
    if near:                                                 # piped round the edge of its face
        ring_ = [(at[0] + .3685 * math.cos(2 * math.pi * i / n), at[1] + .1235, at[2] + .3685 * math.sin(2 * math.pi * i / n)) for i in range(n)]
        parts.append(k.sweep("piping", [(.0035 * math.cos(a), .0035 * math.sin(a)) for a in (.5, 2.6, 4.7)], ring_, m["cover"], closed=True))
    out += [("barn_right", sagged(p)) for p in parts]
    out.append(("barn_right", b.stand(k.lathe("spare_tyre", ([(0, -.055), (.185, -.055), (.20, -.100), (r - .06, -.112), (r - .014, -.106)] if not far else [(0, -.108), (r - .014, -.108)])[::-1], n if far else n // 2, m["rubber"], "Z"), at, (-90, 0, 0))))
    if not far:
        out.append(("barn_right", box("spare_bracket", (.20, .040, .22), (at[0], 2.360, at[2]), m["black"], .006, 1 if near else 0)))
    return out


# --- bumpers -----------------------------------------------------------------------------------------------------------------------------------------------------
BAR_F = [(0, -2.204), (.25, -2.202), (.50, -2.192), (.742, -2.172)]
CAP_F = [(.742, -2.172), (.800, -2.161), (.832, -2.152), (.856, -2.137), (.872, -2.112), (.880, -2.075), (.884, -2.0), (.885, -1.895)]
CAP_R = [(.8645, 2.338), (.8615, 2.380), (.8555, 2.412), (.8435, 2.436), (.8220, 2.4515), (.785, 2.4600), (.724, 2.464), (.629, 2.468), (.536, 2.470)]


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

    # front: an upright face between two bends, a steep chamfer over it and a nearly flat top (dx1, red1, sgl)
    low = .532
    sec = [(-.022, .533), (-.006, .540), (0, .553), (0, .687), (-.003, .6935), (-.021, .7125), (-.030, .7165)] if near else [(-.010, .533), (0, .550), (0, .689), (-.025, .715)] if not far else [(0, low), (0, .690), (-.028, .716)]
    at, long = outline(BAR_F)
    bar = b.band("front_bumper", at, every(long, {0: 6, 1: 3, 2: 2}[detail]), sec + [(-.085, .722), (-.085, low)], grey, caps=(False, True))
    out += b.both(bar)
    at, long = outline(CAP_F)
    rows = []
    for u in [.0035] + every(long, {0: 14, 1: 7, 2: 4}[detail])[1:]:      # as at the back, its inner edge runs straight across behind the bend. Towards its end the side face leans in, 36 mm at the foot
        x, y, nx, ny = at(u)[:4]
        w = u / long
        row = [(x + nx * q, y + ny * q, z) for q, z in sec] + [(.742 + (.822 - .742) * w, -2.092 + (2.092 - 1.895) * w, z) for z in (.722, low)]
        rows.append([(x_ - .036 * max(0.0, (.680 - z) / .125) * b.ease(.42, 1, w), y_, z) for x_, y_, z in row])
    out += b.both(outward(b.grid("front_corner", rows, m["corner"], around=True, caps=True, smooth=40), .80, -2.06, .62))
    if near:
        for z in (.590, .666):
            out += b.both(*screw((.768, -2.1675, z), m, .0062, (.17, -1, 0), .0088, "hood"))      # sunk and rusty dark (dx1)
    y = -2.204
    out += c.number_plate((.010, y - .004, .622), m, detail, PLATE, 0)
    # rear corners: an upright face, a steep band leaning in above it, and a nearly flat top (st2 and dx2, both edges of each)
    at, long = outline(CAP_R)
    low, top = .493, .6585
    sec = [(-.020, low), (-.006, low + .005), (0, low + .019), (0, .6215), (-.0022, .6285), (-.0115, .6505), (-.0165, .6555), (-.060, .6585)] if near else [(-.006, low), (0, low + .015), (0, .626), (-.013, .654), (-.050, .6585)] if not far else [(0, low), (0, .632), (-.030, .6585)]
    rows = []
    for u in every(long, {0: 14, 1: 8, 2: 4}[detail]):       # its inner edge runs straight across behind the bend, so the top does not fold over itself
        x, y, nx, ny = at(u)[:4]
        w = u / long
        turn = min(1.0, w / .27), max(0.0, (w - .27) / .73)   # the flat top's inner edge: along the side, then across
        deep = (.806 - .012 * turn[0] - .258 * turn[1], 2.338 + .058 * turn[0] + .014 * turn[1])
        back = lambda z: b.ease(.555, .490, z) * .046 * (1 - b.ease(0, .085, u))      # its front edge leans back towards the bottom
        rows.append([(x + nx * q, y + ny * q + back(z), z) if q > -.03 else (*deep, z) for q, z in sec] + [(.752 + (.536 - .752) * w, 2.345 + .025 * w + (back(z) if z == low else 0), z) for z in (top, low)])
    out += b.both(outward(b.grid("rear_corner", rows, m["corner"], around=True, caps=True, smooth=40), .75, 2.40, .57))
    bolt = lambda x, y, z, mat: b.stand(k.lathe("bolt_head", [(.0118, 0), (.0100, .0040), (0, .0064)], 8, mat), (x, y, z), (-90, 0, 0))
    if near:
        for x in (.632, .731):
            for z in (.606, .539):
                out += b.both(bolt(x, 2.4675, z, m["corner"]))
    # over-riders: black mouldings that stand out past the corners, each with a foot hooked round the end of the step and a flange screwed to its kick panel
    rider = b.shape([(2.330, .486), (2.521, .486, .018), (2.523, .632, .026), (2.495, .651, .02), (2.365, .665, .01), (2.330, .665)], {0: 3, 1: 1, 2: 0}[detail])
    rows = [[(x, 2.43 + (y_ - 2.43) * q, .575 + (z - .575) * q) for y_, z in rider] for x, q in (((.460, .90), (.464, .965), (.472, 1), (.534, 1), (.542, .97), (.547, .91)) if near else ((.461, 1), (.546, 1)))]
    if not far:
        out += b.both(outward(b.grid("over_rider", rows, m["hood"], around=True, caps=True, smooth=45), .503, 2.43, .575))
        out += b.both(box("rider_foot", (.050, .034, .050), (.444, 2.505, .5065), m["black"], .009, 1), box("rider_flange", (.046, .010, .108), (.446, 2.4085, .571), m["black"]))
        if near:
            out += b.both(box("rider_floor", (.046, .100, .010), (.444, 2.455, .5255), m["black"]), bolt(.446, 2.4135, .600, m["black"]), bolt(.446, 2.4135, .554, m["black"]))
    else:
        out += b.both(box("over_rider", (.085, .19, .17), (.503, 2.425, .571), m["cover"]))
    lip = lambda u, v: (u, s.back(u, .69) + .004 - .016 * b.ease(.667, .679, v), v)
    out.append(b.panel("rear_sill", lambda u, v: lip(-u, v), b.shape([(-.70, .6545), (.70, .6545), (.70, .6785), (-.70, .6785)], 0), m["paint"], rows=(.666, .673) if near else (), step=.35, roll=0, turn=.02 if not far else 0, steps=0))
    if not far:                                              # under it a black gap, and the step's dull shelf (st2)
        out.append(b.panel("sill_gap", lambda u, v: (-u, s.back(u, .69) - .014, v), b.shape([(-.70, .600), (.70, .600), (.70, .668), (-.70, .668)], 0), m["void"], step=.5, roll=0, turn=0, steps=0))
        out.append(b.grid("step_shelf", [[(q, y_, z) for y_, z in ((2.350, .6365), (2.4030, .6300), (2.4040, .6270))] for q in (.464, -.464)], m["hinge"], smooth=30))
    # the step: a shelf, a kick panel with a fine lip along its foot, a tread with four broad ribs, 17 mm apart, and its nose (st2)
    x = .464                                                 # its ends are inside the over-riders
    step = [(2.396, .6260), (2.4025, .6280), (2.4040, .6240), (2.4046, .5385), (2.4064, .5370), (2.4064, .5345), (2.4052, .5330), (2.4058, .5262), (2.4080, .5222), (2.4125, .5205)] + [(y + q, z - .052 * (y - 2.411)) for y in (2.4298 + .0173 * i for i in range(4)) for q, z in ((-.0050, .5203), (-.0024, .5235), (.0024, .5235), (.0050, .5203))] + [(2.4905, .5165), (2.4945, .5195), (2.508, .5165), (2.513, .508), (2.513, .4985), (2.5095, .4970), (2.5095, .485), (2.500, .482), (2.395, .490)] if near else [(2.396, .628), (2.4035, .628), (2.406, .526), (2.513, .517), (2.513, .483), (2.395, .490)]
    out.append(outward(b.grid("rear_step", [[(q, y_, z) for y_, z in step] for q in (x, -x)], alu, around=True, caps=not near, smooth=30), 0, 2.45, .505, only=2.36))
    if not far:
        # towing eye in the middle, on a plate with four bolts, and the bar under it
        out.append(box("eye_plate", (.115, .010, .074), (-.0075, 2.4115, .5815), m["rusty"], .006, 1 if near else 0))
        out.append(c.rod("eye", [(-.041, 2.414, .5835), (-.036, 2.486, .5835), (-.004, 2.519, .5835), (.027, 2.486, .5835), (.023, 2.414, .5835)], .0085, m["rusty"], 6 if near else 4, .024, 2 if near else 0))
        if near:                                             # its bolts are small heads on broad washers
            out += [b.stand(k.lathe("eye_bolt", [(.0108, .0014), (.0062, .0016), (.0060, .0070), (0, .0072)], 7, m["hinge"]), (w * .042 - .0075, 2.4165, z), (-90, 0, 0)) for w in (-1, 1) for z in (.5565, .6065)]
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
        rows, door, inner = [], [], []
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
                row += [mix(.13, x0 + .0095), mix(.150, x0 + .0055), mix(.185, x0 + .0140)]      # a flat lip against the body, and the groove that parts it from the rest (st1)
            row += [mix(.62, x0 + (x1 - x0) * .70 + .004)] if near else []
            row += [mix(.96, x1 - .0004), mix(1.0, x1 - .004), mix(1.0, x1 - .018)] if near else [mix(.95, x1), mix(1.0, x1 - .15)]
            rows.append(row)
            if near:
                inner.append([mix(.93, x1 - .017, 0), mix(.93, x1 - .290, 0)])
        if near:                                             # past the flare's own narrow edge the arch is black, with a ribbed strip up the side by the doors, dusty in its recesses (st1, st2)
            out += b.both(leftward(b.grid("arch_liner", inner, m["void"], smooth=50)))
            front = line is s.OPEN_F
            way, legs = -1 if front else 1, [(e, f) for e, f in zip(pairs, pairs[1:]) if (e[0][0] > -1.45 if front else e[0][0] < 1.45)]

            def beside(z, inwards, proud):
                """A point on the inside of the arch by the doors, at a height."""
                (e, f) = next(q for q in legs if (q[0][0][1] - z) * (q[1][0][1] - z) <= 0)
                y = e[0][0] + (f[0][0] - e[0][0]) * (z - e[0][1]) / (f[0][1] - e[0][1])
                return wide(y) - inwards, y + way * proud, z
            low, top, holes = (.590, .900, ((.616, .670, .028), (.712, .756, .033), (.795, .862, .038))) if front else (min(q[0][0][1] for q in legs + [legs[0][::-1], legs[-1][::-1]]) + .004, .850, ((.585, .640, .034), (.655, .735, .034)))
            strip = [[beside(z, q, .004) for q in (.0185, .076)] for z in (low + (top - low) * i / 6 for i in range(7))]
            out += b.both(leftward(b.grid("arch_strip", strip, m["black"], smooth=50)))
            for z0, z1, q0 in holes:
                out += b.both(leftward(b.grid("arch_hole", [[beside(z, q, .0052) for q in (q0, q0 + .019)] for z in (z0, z1)], m["flap"], smooth=50)))
        if cut is not None:
            door, rows = (rows[:cut], rows[cut:]) if first else (rows[cut:], rows[:cut])
            on_door.append(leftward(b.grid("flare", door, m["flare"], smooth=50)))
        out += b.both(leftward(b.grid("flare", rows, m["flare"], smooth=50)))
    if not far:
        # the black piece behind the front wheel, down to the flap, and the flaps
        for y, z1, lean, sides in (
                (-1.066, .605, 7, [(.670, .210, .03), (.944, .220, .055), (.966, .500), (.962, .605, .004), (.930, .607), (.930, .690), (.670, .690)]),      # its top corner shows past the flare's foot (st1)
                (1.930, .590, 5, [(.595, .214, .03), (.956, .224, .055), (.980, .590, .012), (.595, .590, .01)])):
            flap = b.panel("mud_flap", lambda u, v: (u, y, v), b.shape(sides, o.n), m["flap"], step=.25, roll=.002 if near else 0, turn=.008, steps=1 if near else 0)
            back_ = b.panel("mud_flap_back", lambda u, v: (-u, y + .008, v), b.shape([(-q[0], *q[1:]) for q in reversed(sides)], o.n), m["flap"], step=.3, roll=0, turn=0, steps=0)
            turn = k.Matrix.Translation((0, y, z1)) @ k.Matrix.Rotation(math.radians(lean), 4, "X") @ k.Matrix.Translation((0, -y, -z1))
            out += b.both(b.move(flap, turn), b.move(back_, turn))
    # sills under the doors, flush with them and tucked in below, and the aluminium side steps
    line = b.shape([(-.920, .4535), (.872, .4535), (.862, s.SILL - s.GAP), (-.900, s.SILL - s.GAP)], 0)      # it comes down almost onto the step, with a thin black line between them (st1)
    out += b.both(b.panel("sill", s.thin_side, line, m["paint"], step=.4 if near else 1, roll=0, turn=.05, steps=0))
    y0, y1 = -.785, .805
    edge, top = (lambda y: .893 - .008 * (y + .773) / 1.564), (lambda y: .450 - .008 * (y + .773) / 1.564)       # it runs in and down a little towards the back
    x0, x1 = .779, .893                                      # its inner edge runs in under the sill
    groove = lambda at, z, wide, deep: [(at - wide, z), (at, z - deep), (at + wide, z)]
    if near:                                                 # broad soft grooves over the outer two thirds, and a rounded edge (st1)
        sec = [(x0, -.010), (x0 + .004, 0)] + [p for i in range(6) for p in groove(x0 + .0225 + .0132 * i, 0, .0030, .0030)] + [(x1 - .013, 0), (x1 - .004, -.0035), (x1, -.012), (x1 - .001, -.030), (x1 - .008, -.035), (x0, -.030)]
    else:
        sec = [(x0, 0), (x1 - .006, 0), (x1, -.014), (x1 - .006, -.034), (x0, -.030)] if not far else [(x0, 0), (x1, 0), (x1, -.034)]
    lay = lambda y, pts: [(x + (edge(y) - x1) * b.ease(x0, x1, x), y, top(y) + z) for x, z in pts]
    tread = b.grid("side_step", [lay(y, sec) for y in (y0 + .040, y1 - .040)], m["alu"], around=True, smooth=30)
    out += b.both(outward(tread, (x0 + x1) / 2, .05, top(0) - .02))
    if near:
        for y in (-.654, .073, .703):                        # screws in pairs, down to the arms
            for x in (.8213, .8609):
                out += b.both(k.lathe("step_screw", [(.0052, 0), (.0040, .0020), (0, .0024)], 6, m["plated"], "Z", (x, y, top(y) - .0004)))
    if not far:
        cap = [(x0 - .003, -.028), (x0 - .003, -.004), (x0 + .004, .003), (x1 - .012, .003), (x1 + .001, -.004), (x1 + .005, -.014), (x1 + .003, -.031), (x1 - .008, -.037)]
        for way, y in ((-1, y0), (1, y1)):
            rows = [[(px, py, pz + (top(y) - .017 - pz) * f) for px, py, pz in lay(y - way * d, cap)] for d, f in ((0, .55), (.004, .22), (.014, .05), (.044, 0))]
            out += b.both(outward(b.grid("step_end", rows if near else rows[1:], m["satin"], around=True, caps=True, smooth=45), (x0 + x1) / 2, y - way * .02, top(y) - .017))
        for y in (-.55, .10, .60):
            out += b.both(box("step_arm", (.22, .040, .008), (.70, y, top(y) - .036), m["frame"]))
    return [("body", p) for p in out] + [("door_rear_l", p) for p in on_door]


# --- handles, mirrors, wipers and small things --------------------------------------------------------------------------------------------------------------------
def handle(u, skin, m, detail):
    """A chrome lift-up bar over a painted finger scoop, centred at `u` just above the crease: bevelled all round, with a dark gap behind it. It stands out 14 mm (st1, st2)."""
    v, near = s.HANDLE_V, detail == 0
    if detail == 2:
        return [b.panel("handle", s.side, b.shape([(u - .078, v - .017), (u + .078, v - .017), (u + .078, v + .017), (u - .078, v + .017)], 0), m["chrome"], lift=.012, step=.3, roll=0, turn=0, steps=0)]
    cup = s.scoop(u, detail)
    bend = 2 if near else 1
    foot = b.shape([(u - .0765, v - .0170, .010), (u + .0765, v - .0170, .010), (u + .0765, v + .0165, .009), (u - .0765, v + .0165, .009)], bend)
    brow = b.shape([(u - .0655, v - .0060, .007), (u + .0655, v - .0060, .007), (u + .0665, v + .0125, .007), (u - .0665, v + .0125, .007)], bend)
    out_ = lambda p, lift: (lambda q: (q[0] + lift, q[1], q[2]))(skin(*p[:2]))
    rings = [[out_(p, lift) for p in line] for line, lift in ((foot, .0015), (foot, .0070), (brow, .0140))]
    out = [leftward(b.grid("handle_bar", rings, m["chrome"], around=True, caps=(False, True), smooth=20))]
    if near:                                                  # a real hollow, let into a hole in the door
        out.append(b.panel("handle_gap", skin, b.grow(foot, .0028), m["void"], [b.grow(foot, -.004)], lift=.0008, step=.3, roll=0, turn=0, steps=0))
        rings = []
        for inset, deep in ((-.0008, .0040), (.0030, .0110), (.0110, .0180), (.0200, .0195)):
            rings.append([(lambda q: (q[0] - deep, q[1], q[2]))(skin(p.x, p.y)) for p in b.grow(cup, -inset)])
        out.append(leftward(b.grid("handle_cup", rings, m["paint_dark"], around=True, caps=(False, True), smooth=60)))
    else:
        out.append(b.panel("handle_cup", skin, cup, m["paint_dark"], lift=.0030, step=.2, roll=0, turn=0, steps=0))
    return out


def fittings(m, o, detail):
    """Door handles and locks, mirrors, wipers, washer jets, vents and the fuel flap."""
    out, far, near = [], detail == 2, detail == 0
    out += [("door_front_l", p) for p in handle(s.HANDLES[0], s.side, m, detail)]
    out += [("door_rear_l", p) for p in handle(s.HANDLES[1], s.thin_side, m, detail)]
    if near:
        out.append(("door_front_l", facing(k.lathe("door_lock", [(.0135, 0), (.0128, .0030), (.0095, .0052), (.0070, .0036), (0, .0034)], 12, m["chrome"]), *off(s.side, .1175, .975))))
    if near:                                                  # the open seam over the tip of the door's arch piece, closing as it runs forward (st2)
        seam = [q for q in s.FOOT_R if 1.125 < q[0] < 1.183]
        high = [(u, v + .0045 * b.ease(1.125, 1.165, u)) for u, v in seam]
        out.append(("door_rear_l", b.panel("arch_seam", lambda u, v: s.side(u, v, False), [k.Vector(q) for q in high + [(u, v - .004) for u, v in seam[::-1]]][::-1], m["void"], lift=.0008, step=.05, roll=0, turn=0, steps=0)))
        gap = [(1.2203, .9677), *o.joint]                     # and the joint behind that piece, black all the way down
        out += [("body", p) for p in b.both(leftward(b.grid("joint_gap", [[(lambda q: (q[0] - .0038, q[1], q[2]))(s.side(u + by, v + by * .7)) for u, v in gap] for by in (-.007, .007)], m["void"])))]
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
        # a short upright stalk with a collar, on a chunky foot that hangs over the top edge of the door (st1)
        neck = [(.816, -.576, 1.216, .0180), (.815, -.578, 1.1885, .0180), (.815, -.578, 1.1875, .0195), (.815, -.578, 1.1775, .0195), (.815, -.578, 1.1765, .0150), (.815, -.578, 1.160, .0150)]
        body.append(c.tapered("mirror_stalk", neck if near else [neck[0], neck[-1]], m["black"], c.seg(detail, 10, 5)))
        rows = []
        for y, top, low, z in ((-.556, .826, .822, 1.1450), (-.578, .8385, .834, 1.1425), (-.600, .832, .824, 1.1360), (-.625, .824, .816, 1.1305), (-.645, .814, .808, 1.1320), (-.654, .806, .802, 1.1370)) if near else ((-.556, .826, .822, 1.145), (-.578, .838, .834, 1.142), (-.625, .824, .816, 1.1305), (-.654, .806, .802, 1.137)):
            rows.append([(.775, y, z), (low, y, z), (top, y, z + .010), (top - .003, y, 1.166), (top - .008, y, 1.1695), (.775, y, 1.1695)])
        body.append(outward(b.grid("mirror_foot", rows, m["black"], around=True, caps=True, smooth=40), .80, -.61, 1.155))
    out += [("door_front_l", p) for p in body]
    # vents behind the last side window
    # one flat plastic cover with two louvred hollows let into it, a seam down its front third and a screw at each end of its back edge (st2, dx2)
    cover = s.side if far else s.vent_skin
    vent = b.shape([(2.1185, 1.1655, .003), (2.2124, 1.1660), (2.343, 1.1645, .012), (2.3565, 1.3205, .012), (2.1575, 1.3205, .006)] + ([(2.1632, 1.2903), (2.171, 1.2665), (2.1718, 1.2448), (2.1672, 1.225), (2.1575, 1.2084), (2.1434, 1.1935), (2.1147, 1.1733)] if not far else []), o.n)
    pockets = [b.shape(q, 2) for q in ([(2.2162, 1.2470, .006), (2.2832, 1.2467, .006), (2.2820, 1.3035, .008), (2.2020, 1.3032, .009)], [(2.2310, 1.1780, .012), (2.2640, 1.1780, .008), (2.2825, 1.1990, .004), (2.2825, 1.2382, .005), (2.2160, 1.2386, .010)])] if near else []
    out += [("body", p) for p in b.both(b.panel("vent", cover, vent, m["pale"], pockets, lift=0 if not far else .0055, step=.2 if near else .3, cols=(2.2532, 2.270, 2.2868, 2.335) if near else (2.29,), roll=.0035 if near else 0, turn=.022 if not far else 0, steps=1 if near else 0))]
    if near:
        def into(u, h, deep):
            """A point `deep` behind the cover's face, straight in."""
            p, q = cover(u, h), cover(u + .002, h)
            w = math.hypot(q[0] - p[0], q[1] - p[1])
            return p[0] - deep * (q[1] - p[1]) / w, p[1] + deep * (q[0] - p[0]) / w, p[2]
        holes = ([(2.2510, 1.2552), (2.2785, 1.2545), (2.2815, 1.2610), (2.2815, 1.3000), (2.2280, 1.3005), (2.2365, 1.2610)], [(2.2590, 1.1902), (2.2722, 1.1890), (2.2805, 1.1965), (2.2805, 1.2335), (2.2385, 1.2345), (2.2470, 1.1965)])
        lips = (((2.2285, 1.2901, 2.281, 1.2884), (2.2320, 1.2768, 2.281, 1.2758), (2.2355, 1.2647, 2.281, 1.2630)), ((2.2402, 1.2234, 2.281, 1.2221), (2.2428, 1.2113, 2.281, 1.2091), (2.2455, 1.1983, 2.279, 1.1967)))
        for pocket, hole, slats in zip(pockets, holes, lips):
            out += [("body", p) for p in b.both(b.panel("vent_floor", cover, b.grow(pocket, .002), m["pale"], (hole,), lift=-.0085, step=.2, roll=0, turn=0, steps=0), b.panel("vent_hole", cover, b.grow(hole, .003), m["void"], lift=-.017, step=.2, roll=0, turn=0, steps=0))]
            for u0, v0, u1, v1 in slats:                     # each slat: a thin bright lip, then a darker slab that slopes up and in, and the black gap under the next
                for rows, mat in (([(-.0008, .0035), (.0010, .0030)], "pale"), ([(.0010, .0030), (.0060, .0165)], "cover")):
                    out += [("body", p) for p in b.both(outside_of(b.grid("vent_slat", [[into(u, v + up, deep) for up, deep in rows] for u, v in ((u0 - .001, v0), (u1 + .001, v1))], m[mat], smooth=30), cover, u0, v0))]
        out += [("body", p) for p in b.both(ribbon("vent_seam", cover, (2.2134, 1.1664), (2.1794, 1.3173), .0016, m["black"], .0004, .06))]
        for u, v in ((2.2962, 1.3027), (2.2920, 1.1797)):
            out += [("body", x) for x in b.both(*screw(*(lambda at, way: (at, m, .0036, way, .0055, "satin"))(*off(cover, u, v, .0002))))]
    if far:
        return out
    # right-hand drive: both arms pivot at the foot of the glass and lie to the car's left (st1, red1)
    for w in (((-.50, -.007), (-.456, .018), (-.190, .085), (-.390, .080), (.065, .040), (-.145, .082)), ((.115, -.007), (.188, .030), (.430, .092), (.215, .058), (.665, .088), (.430, .0725))):
        out += [("body", p) for p in c.wiper(*(s.screen(*q) for q in w), (0, -.73, .69), m, detail)]
    if near:
        for u, v in ((-.2953, -1.1935), (.178, -1.240)):
            out.append(("bonnet", facing(k.lathe("washer_jet", [(.0112, 0), (.0098, .0030), (.0060, .0110), (0, .0130)], 9, m["black"]), *off(s.bonnet, u, v))))
        line = b.shape([(1.872, .778, .027), (2.0555, .778, .027), (2.0555, .9255, .027), (1.872, .9255, .027)], 5)
        flap = b.panel("fuel_flap", s.side, line, m["paint"], step=.2, roll=.0025, turn=.003, steps=1, lift=.0020)
        seam = b.frame("fuel_seam", s.side, line, .0022, .001, m["void"], lift=.0006, step=.2, roll=0, turn=0, steps=0)
        lock = facing(k.lathe("fuel_lock", [(.0155, 0), (.0146, .0040), (.0110, .0063), (.0085, .0045), (0, .0043)], 12, m["chrome"]), *off(s.side, 2.021, .850, .0024))
        out += [("body", flip(q)) for q in (flap, seam, lock)]
    return out


def outside_of(o, skin, u, v):
    """Face a small part the way the skin behind it faces."""
    p, q = skin(u, v), skin(u + .002, v)
    way = k.Vector((q[1] - p[1], p[0] - q[0], 0))
    if sum(f.normal.dot(way) * f.area for f in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


def outside(m, o, detail):
    out = []
    for f in (glass_and_rubber, pillars, nose, tail, bumpers, flares, fittings):
        out += f(m, o, detail)
    return out
