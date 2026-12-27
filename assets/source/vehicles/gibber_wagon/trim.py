"""Everything on the outside of the Gibber Wagon that is not painted sheet: glass, rubbers, lamps, grille, bumpers, flares, mirrors, wipers, plates and badges."""
import math

import factory as k
import shell as s
from factory import bodywork as b
from factory import carparts as c
from factory.shapes import box

LAMP_AT, LAMP_Z, LAMP_R = 0.556, 0.862, 0.0885                 # a standard 178 mm round headlamp
PLATE = "GBR 091"


def glass_and_rubber(m, o, detail):
    """(bone, part) for every window, each in its own rubber."""
    out, far = [], detail == 2
    kw = dict(step={0: .16, 1: .3, 2: .8}[detail], roll=0, turn=0, steps=0)
    seal = dict(step=.16 if detail == 0 else .5, roll=.003 if detail == 0 else 0, steps=1 if detail == 0 else 0, turn=.014 if not far else 0)
    side = [("door_front_l", o.front_glass), ("door_rear_l", o.rear_glass), ("body", o.quarter_glass)]
    for bone, line in side:
        parts = [b.panel("glass", s.side, b.grow(line, .004), m["glass"], lift=-.009, **kw)]
        if not far:
            parts.append(b.frame("rubber", s.side, line, .0055, .0125, m["rubber"], lift=.0012, **seal))
        out += [(bone, p) for p in (parts if bone != "body" else b.both(*parts))]
    out.append(("hatch", b.panel("glass", s.rear, b.grow(o.hatch_glass, .004), m["glass"], lift=-.009, **kw)))
    if not far:
        out.append(("hatch", b.frame("rubber", s.rear, o.hatch_glass, .0055, .0125, m["rubber"], lift=.0012, **seal)))
        for x in range(-9, 10) if detail == 0 else ():       # demister wires
            pass
    pane = b.shape([(-.795, .028, .05), (.795, .028, .05), (.800, s.SCREEN_LONG - .020, .06), (-.800, s.SCREEN_LONG - .020, .06)], o.n)
    out.append(("body", b.panel("windscreen", s.screen, pane, m["glass"], cols=(-.7, -.4, 0, .4, .7), **kw)))
    out.append(("body", b.frame("screen_rubber", s.screen, pane, .012, .017, m["rubber"], lift=.0025, cols=(-.7, -.4, 0, .4, .7), **{**seal, "turn": .008 if not far else 0})))
    if not far:                                              # and the side of it seen from the seats
        within = lambda u, v: (lambda q: (q[0], q[1] + .009, q[2] - .006))(s.screen(-u, v))
        out.append(("body", b.frame("screen_rubber_in", within, pane, .020, .023, m["rubber"], step=.3 if detail == 0 else .8, cols=(-.7, -.4, 0, .4, .7), roll=0, turn=0, steps=0)))
    # the dark band and sail where the mirror bolts on
    v0 = s.WAIST + .030
    if not far:
        sail = b.shape([(-.655, v0 - .004, .006), (-.545, v0 - .004, .006), (-.545, v0 + .155, .004), (o.slant(1.345, .150), 1.345, .008)], o.n)
        out.append(("door_front_l", b.panel("mirror_sail", s.side, sail, m["black"], lift=.003, back=.030, step=.2, roll=.003, turn=.014, steps=1 if detail == 0 else 0)))
    return out


def pillars(m, o, detail):
    """Windscreen pillars, the scuttle under the glass, the header over it and the roof gutters."""
    out, far = [], detail == 2
    rows = []
    n = {0: 8, 1: 4, 2: 1}[detail]
    for i in range(n + 1):
        t = -.02 + 1.045 * i / n
        z = s.SCREEN_FOOT[1] + (s.SCREEN_HEAD[1] - s.SCREEN_FOOT[1]) * t
        outer, face = s.side(o.slant(z, .0945), z), s.screen(.812, t * s.SCREEN_LONG)
        knee = s.side(o.slant(z, .028), z)
        knee = [knee[0] + .004, knee[1] - .010, knee[2]]
        curve = [[(1 - q) ** 2 * p0 + 2 * q * (1 - q) * p1 + q * q * p2 for p0, p1, p2 in zip(outer, knee, face)] for q in ([j / 6 for j in range(7)] if detail == 0 else [0, .5, 1])]
        rows.append([(outer[0] - .035, outer[1] + .002, z)] + curve + [(face[0] - .012, face[1] + .035, face[2] - .012)])
    out += b.both(b.grid("pillar", rows, m["paint"], smooth=50, flip=True))
    # scuttle: from the back of the bonnet up to the glass
    us = [i / 12 for i in range(-12, 13)] if detail == 0 else [i / 4 for i in range(-4, 5)]
    front_edge = [s.bonnet(q * s.BONNET_FLAT * .985, s.BONNET_BACK + .004) for q in us]
    back_edge = [s.screen(q * .845, -.006) for q in us]
    ys = (0, .12, .8, 1.0) if detail == 0 else (0, 1.0)
    rows = [[tuple(p[i] + (r[i] - p[i]) * t - (.010 * math.sin(math.pi * t) if i == 2 else 0) - (.004 if i == 2 else 0) for i in range(3)) for p, r in zip(front_edge, back_edge)] for t in ys]
    rows = [[(x, y, z - .05) for x, y, z in rows[0]]] + rows
    out.append(b.grid("scuttle", rows, m["black"], smooth=35))
    if detail == 0:                                          # air intake slots
        for i in range(13):
            x = -.42 + .07 * i
            f, g = s.bonnet(x, s.BONNET_BACK + .004), s.screen(x, -.006)
            out.append(box("intake", (.050, .036, .004), ((f[0] + g[0]) / 2, (f[1] + g[1]) / 2, (f[2] + g[2]) / 2 - .009), m["void"]))
    if not far:                                              # header and gutters
        zs = [(-.012, s.EAVE - .020), (-.012, s.EAVE + .012), (.0065, s.EAVE + .010), (.0065, s.EAVE + .003), (.0125, s.EAVE + .003), (.0125, s.EAVE + .016), (.016, s.EAVE + .016), (.016, s.EAVE - .004), (.004, s.EAVE - .010)][::-1]
        if detail == 1:
            zs = [(-.012, s.EAVE - .020), (-.012, s.EAVE + .012), (.016, s.EAVE + .014), (.016, s.EAVE - .006)][::-1]
        end = s.REAR_TURN + s.REAR_LINE[40][0]
        us = [s.SCREEN_HEAD[0] + .012] + [-.2, .3, .9, 1.5, 1.9, s.REAR_TURN] + [s.REAR_TURN + s.REAR_LINE[i][0] for i in ((8, 16, 24, 32) if detail == 0 else (20,))] + [end] + [s.REAR_TURN + s.REAR_LINE[i][0] for i in ((50, 60, 70) if detail == 0 else (70,))]

        def eaves(u):
            x, y, z = s.side(u, s.EAVE)
            q = s.plan(u)
            return x, y, q[2], q[3]
        out += b.both(b.band("gutter", eaves, us, zs, m["paint"], caps=(True, False)))
        us = [i / 6 for i in range(-6, 7)] if detail == 0 else [i / 2 for i in range(-2, 3)]
        lo = [s.screen(q * .800, s.SCREEN_LONG - .010) for q in us]
        hi = [s.roof(q * s.ROOF_HALF * .985, s.ROOF_FRONT + .0005) for q in us]
        out.append(b.grid("header", [[(x, y + .02, z - .01) for x, y, z in lo], lo, hi], m["paint"], smooth=50))
    return [("body", p) for p in out]


def nose(m, o, detail):
    """The dark recess between the lamps, louvres, headlamps, corner indicators and the name."""
    out, far = [], detail == 2
    back = .052
    if far:
        out.append(b.panel("recess", s.front, b.grow(o.mouth, .004), m["black"], lift=-.02, step=.5, roll=0, turn=0, steps=0))
        for x in (-LAMP_AT, LAMP_AT):
            y = s.front(x, LAMP_Z)[1]
            out += c.round_lamp((x, y + .015, LAMP_Z), LAMP_R, m, 2, "headLeft" if x > 0 else "headRight")
    else:
        n = {0: 18, 1: 8}[detail]
        eyes = [b.arc((x, LAMP_Z), LAMP_R + .006, 0, 360 - 360 / n, n - 1) for x in (-LAMP_AT, LAMP_AT)]
        mouth = b.shape([(-.432, .742, .022), (.432, .742, .022), (.432, .982, .022), (-.432, .982, .022)], o.n)
        kw = dict(step=.12 if detail == 0 else .3, turn=.02, roll=.003 if detail == 0 else 0, steps=1 if detail == 0 else 0)
        out.append(b.panel("recess", s.front, b.grow(o.mouth, .003), m["black"], (*eyes, mouth), lift=-.032, **kw))
        wall = [[s.front(p[0], p[1]) for p in b.grow(o.mouth, .002)]]
        wall.append([(x, y + .040, z) for x, y, z in wall[0]])
        out.append(b.grid("recess_wall", wall, m["black"], around=True, smooth=40, flip=False))
        for x in (-LAMP_AT, LAMP_AT):
            y = s.front(x, LAMP_Z)[1]
            out += c.round_lamp((x, y + .022, LAMP_Z), LAMP_R, m, detail, "headLeft" if x > 0 else "headRight")
            if detail == 0:                                  # a squared bezel round each lamp
                sq = b.shape([(x - .112, LAMP_Z - .112, .03), (x + .112, LAMP_Z - .112, .03), (x + .112, LAMP_Z + .112, .03), (x - .112, LAMP_Z + .112, .03)], 4)
                out.append(b.panel("bezel", s.front, sq, m["black"], (b.arc((x, LAMP_Z), LAMP_R + .012, 0, 345, 23),), step=.2, lift=-.018, roll=.004, steps=2, turn=.016))
        y0 = s.front(0, LAMP_Z)[1]
        for i in range(4):                                   # four broad louvres, leaning back, each following the bow of the face
            z = .772 + .060 * i
            sec = [(-.010, -.0135), (.008, -.013), (.0125, -.008), (.0125, .004), (.008, .010), (-.030, .020), (-.030, .013), (-.010, .003)] if detail == 0 else [(-.02, -.012), (.0125, -.012), (.0125, .008), (-.02, .012)]
            xs = [-.43, -.29, -.145, 0, .145, .29, .43] if detail == 0 else [-.43, 0, .43]

            def face(x):
                p, q = s.front(x, z), s.front(x + .001, z)
                t = math.atan2(q[1] - p[1], .001)
                return x, p[1] + .034, math.sin(t), -math.cos(t)
            out.append(b.band("louvre", face, xs, [(a, z + d) for a, d in sec][::-1], m["satin"]))
        out.append(box("grille_dark", (.90, .004, .27), (0, y0 + .105, .862), m["void"]))
        bar = [[s.front(x, z) for x in (-.021, .021)] for z in (.750, .974)]
        if detail == 0:
            for x in (-.292, .292):                          # the uprights that hold the louvres
                out.append(box("upright", (.012, .045, .232), (x, s.front(x, .862)[1] + .062, .862), m["black"], .002, 1))
    # corner indicators, wrapped round the guards
    e = o.lamp_edge
    amber = b.shape([(e + .012, .772, .014), (s.FRONT_TURN + .028, .772, .014), (s.FRONT_TURN + .028, .948, .014), (e + .012, .948, .014)], o.n)
    for left in (True, False):
        parts = []
        if not far:
            parts.append(b.panel("indicator_base", s.side, b.grow(amber, .008), m["black"], step=.05, roll=.003 if detail == 0 else 0, turn=.007, steps=1 if detail == 0 else 0, lift=.005))
        lens = b.panel("indicator", s.side, amber, m["lens_amber"], step=.05 if detail != 2 else .3, roll=.006 if detail == 0 else 0, turn=.012, steps=2 if detail == 0 else 0, lift=.0135)
        parts.append(c.lit(lens, "turnLeft" if left else "turnRight"))
        out += parts if left else [flip(p) for p in parts]
    if detail == 0:
        name = k.join([c.letters("GIBBER", .030, m["badge"], 1.45, 2, .0035)], "name")
        out.append(b.stand(name, (0, s.front(0, .8)[1] - .0185 + .034, .8325 + .0005), (0, 0, 0)))
        plinth = s.front(0, .8325)[1]
        out.append(box("name_bar", (.235, .008, .040), (0, plinth + .0195, .8325), m["satin"], .002, 1))
    return [("body", p) for p in out]


def flip(o):
    """The same part on the car's right."""
    new = b.other_side(o)
    k.bpy.data.objects.remove(o)
    return new


def tail(m, o, detail):
    """Tail lamps standing in their housings, plate, handle, name and the rear wiper."""
    out, far = [], detail == 2
    e = o.gate_edge
    lo, hi, a, z = .772, 1.034, e - .010, s.REAR_TURN + .018
    line = b.shape([(z, lo, .012), (a, lo, .012), (a, hi, .012), (z, hi, .012)], o.n)
    cells = [("lens_amber", "turn", hi - .083, hi - .006), ("lens_red", "brake", lo + .088, hi - .087), ("lens_red", "tail", lo + .046, lo + .084), ("lens_clear", "reverse", lo + .006, lo + .042)]
    for left in (True, False):
        parts = []
        if not far:
            parts.append(b.panel("tail_housing", s.side, b.grow(line, .004), m["black"], step=.05, roll=.004 if detail == 0 else 0, turn=.018, steps=2 if detail == 0 else 0, lift=.016))
        for lens, lamp, v0, v1 in cells:
            name = "reverse" if lamp == "reverse" else lamp + ("Left" if left else "Right")
            cell = b.shape([(z + .008, v0, .007), (a - .008, v0, .007), (a - .008, v1, .007), (z + .008, v1, .007)], o.n if detail == 0 else 0)
            parts.append(c.lit(b.panel("tail_lens", s.side, cell, m[lens], step=.05 if not far else .3, roll=.005 if detail == 0 else 0, turn=.012, steps=2 if detail == 0 else 0, lift=.025), name))
        out += [("body", p if left else flip(p)) for p in parts]
    y = s.rear(0, .86)[1]
    # plate in the tailgate with a lamp and handle over it
    out += [("tailgate", p) for p in c.number_plate((0, y + .010, .900), m, detail, PLATE, 180)]
    if not far:
        out.append(("tailgate", box("handle_bar", (.46, .034, .046), (0, y + .017, 1.010), m["black"], .010, 2 if detail == 0 else 0)))
        if detail == 0:
            out.append(("tailgate", box("handle_grip", (.150, .012, .022), (0, y + .024, .985), m["void"], .003, 1)))
            for x in (-.13, .13):
                out.append(("tailgate", c.lit(box("plate_lamp", (.04, .014, .007), (x, y + .021, .9845), m["lens_clear"]), "tailLeft")))
            t = c.letters("GIBBER", .036, m["badge_dark"], 1.35, 2, .003)
            out.append(("tailgate", b.stand(t, (.480, s.rear(-.48, 1.135)[1] + .0016, 1.135), (0, 0, 180))))
            t = c.letters("4.2 TOURING", .022, m["badge_dark"], 1.2, 2, .003)
            out.append(("tailgate", b.stand(t, (-.500, s.rear(.50, 1.13)[1] + .0016, 1.130), (0, 0, 180))))
            for x in (-.690, .690):                           # tailgate hinges and hatch stays
                out.append(("body", c.rod("gate_hinge", [(x * .82, s.rear(x * .82, .56)[1] + .004, .549), (x * .82 + .055, s.rear(x * .82, .56)[1] + .004, .549)], .010, m["paint"], 8)))
            for x in (-.42, .42):
                out.append(("hatch", box("hatch_hinge", (.060, .050, .012), (x, 2.226, s.EAVE + .012), m["paint"], .004, 1)))
        p, up = s.rear(0, s.WAIST + .030), (0, 1, .20)
        q, r0, r1 = s.rear(-.16, 1.36), s.rear(-.02, 1.315), s.rear(-.40, 1.42)
        out += [("hatch", w) for w in c.wiper((p[0], p[1] + .002, p[2]), q, (r0, r1), up, m, detail)]
        if detail == 0:
            out.append(("hatch", b.stand(k.lathe("wiper_pivot", [(.018, 0), (.018, .014), (.010, .024), (0, .025)], 12, m["black"]), (p[0], p[1], p[2]), (-80, 0, 0))))
    return out


def bumpers(m, o, detail):
    """Folded steel bumpers with plastic ends, front valance, tow points, tow bar and the front plate."""
    out, far = [], detail == 2
    n = {0: 6, 1: 3, 2: 2}[detail]

    def rail(off, top, low, deep):
        r = .016
        if far:
            return [(off, low), (off, top), (off + deep, top), (off + deep, low)]
        return [(off, low), (off, top), (off + deep - r, top), (off + deep - .003, top - .006), (off + deep, top - r), (off + deep, low + r), (off + deep - .003, low + .006), (off + deep - r, low)]
    line = s.FRONT_LINE
    us = [s.FRONT_TURN + .118] + [s.FRONT_TURN - line[i][0] for i in ([0, 8, 16, 24, 32, 40, 50, 60, 70] if detail == 0 else [0, 20, 40, 70] if detail == 1 else [0, 40, 70])]

    def ahead(u):
        return s.plan(u)
    out += b.both(b.band("front_bumper", ahead, us, rail(.012, .672, .505, .078), m["steel"], caps=(True, False)))
    line = s.REAR_LINE
    us = [s.REAR_TURN - .075] + [s.REAR_TURN + line[i][0] for i in ([0, 8, 16, 24, 32, 40, 50, 60, 70] if detail == 0 else [0, 20, 40, 70] if detail == 1 else [0, 40, 70])]
    out += b.both(b.band("rear_bumper", ahead, us, rail(.010, .560, .420, .110), m["steel"], caps=(True, False)))
    y = s.plan(s.FRONT_TURN - s.FRONT_LINE[70][0])[1]
    out += c.number_plate((0, y - .0945, .590), m, detail, PLATE, 0)
    if far:
        return [("body", p) for p in out]
    # rubber over-riders and ends
    for part in ([box("over_rider", (.050, .030, .180), (.36, s.front(.36, .6)[1] - .098, .590), m["black"], .008, 2 if detail == 0 else 0)]):
        out += b.both(part)
    tread = [(.040, .561), (.040, .5655), (.110, .5655), (.110, .561)]
    out += b.both(b.band("rear_step", ahead, us[2:], tread, m["black"], caps=(True, False)))
    if detail == 0:                                          # front tow hooks
        for x in (-.46, .46):
            out.append(c.rod("tow_hook", [(x, -2.10, .490), (x, -2.255, .490), (x, -2.262, .452), (x, -2.20, .450)], .0095, m["frame"], 8, .02, 3))
    # tow bar: cross tube, tongue, ball and plug
    out.append(c.rod("tow_tube", [(-.46, 2.25, .435), (.46, 2.25, .435)], .030, m["frame"], 4))
    out.append(box("tow_tongue", (.075, .300, .016), (0, 2.40, .432), m["frame"], .003, 1 if detail == 0 else 0))
    ball = [(0, 0), (.021, 0), (.021, .020), (.0135, .024), (.0135, .042)] + [(.025 * math.cos(math.radians(a)), .062 + .025 * math.sin(math.radians(a))) for a in ((-52, -25, 0, 25, 50, 72) if detail == 0 else (-52, 0, 50))] + [(0, .087)]
    out.append(k.lathe("tow_ball", ball, c.seg(detail, 16, 8), m["chrome"], "Z", (0, 2.52, .440)))
    if detail == 0:
        out.append(box("tow_plug", (.052, .030, .046), (.150, 2.462, .400), m["black"], .006, 1))
        out.append(box("tow_label", (.09, .0015, .035), (-.18, 2.451, .49), m["plate"]))
    return [("body", p) for p in out]


def flares(m, o, detail):
    """Moulded flares over each wheel, rubbing strips, mud flaps and sills."""
    out, far = [], detail == 2
    sec = [(.060, -.003), (.059, .012), (.046, .036), (.028, .054), (.010, .0635), (-.004, .0640), (-.011, .057), (-.011, .030), (-.008, -.030)]
    sec = sec if detail == 0 else [sec[i] for i in (0, 2, 4, 6, 8)] if detail == 1 else [sec[i] for i in (0, 4, 8)]
    n = {0: 28, 1: 14, 2: 6}[detail]
    for at, low0, low1 in ((-s.AXLE, .500, .612), (s.AXLE, .548, .500)):
        line = [p for p in s.arch(at, 0, -6, 186, n) if p[1] > (low0 if p[0] > at else low1)]
        out += b.both(b.flare("flare", s.side, line, sec, m["black"], flip=True))
    line = b.shape([(-.960, .4045), (.955, .4045), (.955, s.SILL - s.GAP), (-.960, s.SILL - s.GAP)], 0)
    out += b.both(b.panel("sill", s.side, line, m["paint"], step=.3 if detail == 0 else 1, roll=.004 if detail == 0 else 0, turn=.05, steps=2 if detail == 0 else 0))
    if far:
        return [("body", p) for p in out]
    # rubbing strip, cut at the doors
    sets = [("body", s.FRONT_TURN + .075, -s.AXLE - .565), ("body", -s.AXLE + .555, o.door_front - .010), ("door_front_l", o.door_front + .010, o.pillar - .010), ("door_rear_l", o.pillar + .010, .925), ("body", s.AXLE + .555, s.REAR_TURN - .03)]
    strips = []
    for bone, u0, u1 in sets:
        if u1 - u0 < .04:
            continue
        box_ = b.shape([(u0, .700, .010), (u1, .700, .010), (u1, .752, .010), (u0, .752, .010)], o.n if detail == 0 else 0)
        strips.append((bone, b.panel("strip", s.side, box_, m["black"], step=.3 if detail == 0 else 1, roll=.006 if detail == 0 else 0, turn=.012, steps=2 if detail == 0 else 0, lift=.0125)))
    for bone, p in strips:
        out += [(bone, p)] if bone != "body" else [(bone, q) for q in b.both(p)]
    out = [p if isinstance(p, tuple) else ("body", p) for p in out]
    for at, w in ((-s.AXLE + .53, .275), (s.AXLE + .53, .275)):      # mud flaps
        flap = box("mud_flap", (w, .009, .300), (.800, at, .345), m["rubber"], .003, 1 if detail == 0 else 0)
        out += [("body", p) for p in b.both(b.move(flap, k.Matrix.Translation((0, at, .5)) @ k.Matrix.Rotation(math.radians(-4), 4, "X") @ k.Matrix.Translation((0, -at, -.5))))]
    return out


def fittings(m, o, detail):
    """Handles, mirrors, wipers, washer jets, aerial and the fuel flap."""
    out, far = [], detail == 2
    out += [("door_front_l", p) for p in c.door_handle(s.side, o.pillar - .125, 1.128, m, detail)]
    out += [("door_rear_l", p) for p in c.door_handle(s.side, o.door_back - .125, 1.128, m, detail)]
    # mirrors: a deep black housing on a short arm, glass facing back
    at = k.Vector((1.015, -.600, 1.345))
    if far:
        body = [box("mirror", (.21, .08, .15), at, m["black"])]
    else:
        n = c.seg(detail, 28, 12)
        body = [c.cushion("mirror_shell", [((at.x + .008, at.y - .070, at.z), .030, .016, 0), ((at.x + .007, at.y - .067, at.z), .052, .034, 0), ((at.x + .005, at.y - .058, at.z), .074, .051, 0), ((at.x + .003, at.y - .042, at.z), .091, .064, 0), ((at.x + .001, at.y - .018, at.z), .102, .073, 0), ((at.x, at.y + .010, at.z), .107, .078, 0), ((at.x, at.y + .034, at.z), .108, .079, 0)] if detail == 0 else [((at.x, at.y - .060, at.z), .06, .04, 0), ((at.x, at.y + .034, at.z), .108, .079, 0)], m["black"], n, 4.0)]
        face = [(at.x + p[0], p[1]) for p in b.shape([(-.099, at.z - .070, .025), (.099, at.z - .070, .025), (.099, at.z + .070, .025), (-.099, at.z + .070, .025)], c.seg(detail, 4, 1))]
        body.append(b.panel("mirror_glass", lambda u, v: (2 * at.x - u, at.y + .0355, v), face, m["mirror"], step=.3, roll=0, turn=0, steps=0))
        body.append(c.tapered("mirror_arm", [(.862, -.585, 1.300, .021), (.915, -.598, 1.302, .018), (.965, -.612, 1.318, .020)], m["black"], c.seg(detail, 8, 5)))
    out += [("door_front_l", p) for p in body]
    if far:
        return out
    # right-hand drive: both arms pivot left of their blades and park towards the passenger
    normal = (0, -.79, .61)
    for foot, tip, b0, b1 in ((-.16, (-.40, .080), (-.640, .055), (-.155, .100)), (.50, (.20, .085), (-.070, .062), (.440, .106))):
        p = s.screen(foot, .010)
        out += [("body", w) for w in c.wiper((p[0], p[1] - .02, p[2] - .004), s.screen(*tip), (s.screen(*b0), s.screen(*b1)), normal, m, detail)]
    if detail == 0:
        for x in (-.30, .30):
            f = s.bonnet(x, s.BONNET_BACK - .10)
            out.append(("bonnet", box("washer_jet", (.022, .018, .010), (f[0], f[1], f[2] + .003), m["black"], .003, 1)))
        q = s.side(-1.02, 1.176)
        out.append(("body", c.rod("aerial", [(q[0] - .03, -1.02, 1.176), (q[0] - .024, -.90, 1.75), (q[0] - .022, -.86, 1.98)], .0022, m["chrome"], 5, .1, 1)))
        out.append(("body", k.lathe("aerial_foot", [(0, 0), (.016, 0), (.012, .016), (.005, .022), (0, .022)], 10, m["black"], "Z", (q[0] - .03, -1.02, 1.170))))
        flap = b.shape([(1.985, .905, .020), (2.125, .905, .020), (2.125, 1.025, .020), (1.985, 1.025, .020)], 5)
        out.append(("body", flip(b.panel("fuel_flap", s.side, flap, m["paint"], step=.2, roll=.003, turn=.004, steps=2, lift=.0022))))
        for v in (.62, .98):                                  # door hinges
            for bone, u in (("body", o.door_front), ("body", o.pillar)):
                pass
    return out


def outside(m, o, detail):
    out = []
    for f in (glass_and_rubber, pillars, nose, tail, bumpers, flares, fittings):
        out += f(m, o, detail)
    return out
