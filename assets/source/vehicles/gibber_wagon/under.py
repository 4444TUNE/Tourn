"""Beneath the Gibber Wagon and under its bonnet: ladder frame, two live axles on coils, shafts, gearbox, exhaust, tank, inner guards and the 4.2 petrol six.

The axles hang on bones. Springs, arms and shafts share their points between the axle and the body, so they stretch and swing as the wheels move.
"""
import math

import factory as k
import shell as s
from factory import bodywork as b
from factory import carparts as c
from factory.shapes import box, lathe, rib, sweep

HUB = s.TYRE
F, R = -s.AXLE, s.AXLE
DIFF_F = -0.20                                                # the front drive comes down the driver's side
ENGINE = -1.33                                                # middle of the engine, along the car


def tied(parts, bone, *also):
    return [(bone, p) for p in parts]


def shared(o, axle, share):
    """Bind a part to an axle by `share(point)` and to the body by the rest. Returned with no bone of its own."""
    b.bind(o, axle, share)
    b.bind(o, "body", lambda p: 1 - share(p))
    return None, o


def rail_height(y):
    return b.through([(-2.11, .568), (-1.95, .590), (-1.50, .640), (-1.00, .560), (-.70, .490), (.60, .490), (.95, .530), (1.35, .616), (1.70, .616), (2.05, .570), (2.32, .560)])(y)


def frame(m, o, detail):
    out, far = [], detail == 2
    if far:
        return [("body", b.both(box("rail", (.07, 4.3, .13), (.42, .10, .53), m["frame"]))[i]) for i in (0, 1)] + [("body", box("belly", (1.50, 3.9, .02), (0, .1, .545), m["under"]))]
    ys = (-2.11, -1.95, -1.70, -1.50, -1.25, -1.00, -.70, 0, .60, .80, .95, 1.15, 1.35, 1.52, 1.70, 1.90, 2.05, 2.32) if detail == 0 else (-2.11, -1.95, -1.50, -1.00, -.70, .60, .95, 1.35, 1.70, 2.05, 2.32)
    rows = []
    for y in ys:
        x, z = .405 + .045 * b.ease(-1.1, -.6, y) - .02 * b.ease(.7, 1.2, y), rail_height(y)
        rows.append([(x - .033, y, z - .062), (x + .033, y, z - .062), (x + .036, y, z - .058), (x + .036, y, z + .058), (x + .033, y, z + .062), (x - .033, y, z + .062), (x - .036, y, z + .058), (x - .036, y, z - .058)] if detail == 0 else [(x - .036, y, z - .062), (x + .036, y, z - .062), (x + .036, y, z + .062), (x - .036, y, z + .062)])
    out += b.both(b.grid("rail", rows, m["frame"], around=True, caps=True, smooth=35, flip=True))
    for y, r in ((-2.05, .034), (-.98, .030), (-.10, .034), (.72, .030), (1.72, .030)):
        z = rail_height(y) - (.05 if y == -.98 else 0)
        out.append(c.rod("cross", [(-.42, y, z), (.42, y, z)], r, m["frame"], c.seg(detail, 10, 6)))
    if detail == 0:
        for y in (-1.93, -.86, -.30, .45, 1.10, 2.10):         # body mounts out to the sills
            z = rail_height(y)
            out += b.both(box("outrigger", (.17, .070, .050), (.52, y, z), m["frame"], .006, 1), lathe("mount", [(.034, 0), (.034, .036)], 6, m["hose"], "Z", (.575, y, z + .024)))
    for axle, y0, y in (("axle_front", F, F - .055), ("axle_rear", R, R + .060)):
        z = (.735 if y0 < 0 else .640)
        out += b.both(box("spring_tower", (.130, .150, .050), (.505 if y0 < 0 else .480, y, z + .015), m["frame"], .010, 1 if detail == 0 else 0))
    return [("body", p) for p in out]


def axles(m, o, detail):
    """Two beams with their diffs, hubs, brakes, springs, dampers, arms and steering rods."""
    out, far = [], detail == 2
    n, few = c.seg(detail, 14, 8, 5), c.seg(detail, 8, 6, 4)
    aim = lambda x, y, z: k.Vector((x, y, z))
    for bone, y, diff, front in (("axle_front", F, DIFF_F, True), ("axle_rear", R, 0.0, False)):
        at = []
        at.append(c.rod("beam", [(-.62, y, HUB), (.62, y, HUB)], .044, m["cast"], n))
        ball = [(0, -.165), (.060, -.160), (.108, -.118), (.128, -.050), (.135, .012), (.135, .030), (.112, .046), (.060, .058), (.046, .110), (.046, .150), (.058, .152), (.058, .162), (0, .162)]
        ball = ball if detail == 0 else [ball[i] for i in (0, 2, 4, 6, 8, 9, 12)] if detail == 1 else [ball[i] for i in (0, 3, 6, 12)]
        # the nose of each diff points at the gearbox: backwards at the front, forwards at the back
        d = lathe("diff", ball, n, m["cast"])
        at.append(b.stand(d, (diff, y, HUB + .005), (-90 if front else 90, 0, 0)))
        if far:
            out += tied(at, bone)
            continue
        for x in (-1, 1):
            if front:                                          # swivel ball and housing
                at.append(lathe("swivel", [(.050, 0), (.082, .018), (.092, .050), (.086, .085), (.050, .105)] if x > 0 else [(.050, -.105), (.086, -.085), (.092, -.050), (.082, -.018), (.050, 0)], n, m["cast"], "X", (x * .555, y, HUB)))
            at.append(lathe("hub_case", [(0, -.03), (.070, -.03), (.074, .03), (.060, .05), (0, .05)], n, m["cast"], "X", (x * .690, y, HUB)))
            if front:
                at.append(lathe("disc", [(.080, -.011), (.146, -.011), (.146, .011), (.080, .011)], c.seg(detail, 20, 14), m["plated"], "X", (x * .672, y, HUB)))
                if detail == 0:
                    at.append(box("caliper", (.070, .075, .150), (x * .672, y + .118, HUB + .030), m["cast"], .010, 2))
            else:
                at.append(lathe("drum", [(0, -.035), (.140, -.035), (.146, -.025), (.146, .025), (.140, .035), (0, .035)] if detail == 0 else [(0, -.035), (.146, -.03), (.146, .03), (0, .035)], c.seg(detail, 16, 12), m["cast"], "X", (x * .672, y, HUB)))
            at.append(box("spring_seat", (.125, .125, .022), (x * (.505 if front else .480), y + (-.055 if front else .060), HUB + .058), m["frame"], .008, 1 if detail == 0 else 0))
        out += tied(at, bone)
        # coils and dampers
        for x in (-1, 1):
            sx, sy, top = x * (.505 if front else .480), y + (-.055 if front else .060), .730 if front else .635
            lo = HUB + .072
            spring = c.coil((sx, sy, lo), (sx, sy, top), .056, .0072, 5.5 if front else 4.5, m["spring"], detail)
            out.append(shared(spring, bone, lambda p, lo=lo, top=top: 1 - (p.z - lo) / (top - lo)))
            foot, head = ((x * .555, y + .115, HUB + .02), (x * .470, y + .120, .905)) if front else ((x * .560, y - .10, HUB - .03), (x * .400, y - .19, .650))
            low, high = c.damper(foot, head, m, detail)
            out += tied(low, bone) + tied(high, "body")
        # arms that hold the axle: boxed radius arms at the front, trailing links at the back
        lead = (lambda y0, y1: (lambda p: max(0, min(1, (p.y - y1) / (y0 - y1)))))
        for x in (-1, 1):
            if front:
                a = [aim(x * .455, y - .10, HUB + .015), aim(x * .455, y + .10, HUB - .010), aim(x * .400, y + .55, .455), aim(x * .385, y + .92, .480)]
                out.append(shared(c.rod("radius_arm", a, .024, m["frame"], few, .10, 2), bone, lead(y + .05, y + .92)))
            else:
                out.append(shared(c.rod("trailing_arm", [aim(x * .400, y, HUB - .075), aim(x * .410, y - .88, .455)], .021, m["frame"], few), bone, lead(y, y - .88)))
                out.append(shared(c.rod("top_link", [aim(x * .300, y, HUB + .10), aim(x * .330, y - .52, .585)], .017, m["frame"], few), bone, lead(y, y - .52)))
        side_ = lambda x0, x1: (lambda p: max(0, min(1, (p.x - x1) / (x0 - x1))))
        off = -.140 if front else .175
        out.append(shared(c.rod("panhard", [aim(.480, y + off, HUB + .055), aim(.10, y + off, HUB + .115), aim(-.430, y + off, rail_height(y) - .075)], .0145, m["frame"], few, .2, 1), bone, side_(.48, -.43)))
        if front:
            tie = [c.rod("tie_rod", [aim(-.600, y + .155, HUB - .035), aim(.600, y + .155, HUB - .035)], .0145, m["plated"], few)]
            out += tied(tie, bone)
            out.append(shared(c.rod("drag_link", [aim(.560, y - .165, HUB + .070), aim(-.445, y - .185, HUB + .155)], .0135, m["plated"], few), bone, side_(.56, -.445)))
    # propeller shafts: each end follows what it is bolted to
    n = c.seg(detail, 12, 7, 4)
    for bone, (x0, y0, z0), (x1, y1, z1), r in (("axle_front", (DIFF_F, F + .175, HUB + .010), (-.150, -.270, .500), .029), ("axle_rear", (0, R - .175, HUB + .015), (0, .170, .515), .036)):
        a, d = k.Vector((x0, y0, z0)), k.Vector((x1, y1, z1))
        long, line = (d - a).length, [(0, .030), (.045, .034), (.055, .046), (.070, .046), (.080, r), (.9, r), (.91, .046), (.925, .046), (.935, .034), (1, .030)]
        pts = [(*(a + (d - a) * (t if t in (0, 1) or .5 < t < 1 else t / 1.0)), q) for t, q in (line if detail != 2 else ((0, r), (1, r)))]
        o_ = c.tapered("shaft", pts, m["frame"], n)
        out.append(shared(o_, bone, lambda p, a=a, d=d, long=long: 1 - (p - a).dot(d - a) / long ** 2))
    return out


def running_gear(m, o, detail):
    """Gearbox, transfer case, exhaust, tank, floor pan and the guards inside the arches."""
    out, far = [], detail == 2
    n = c.seg(detail, 20, 10, 6)
    # inner guards: a smooth tub over each wheel, tall enough for full bump
    for y0, x0 in ((F, .470), (R, .528)):
        q = {0: 18, 1: 9, 2: 4}[detail]
        arc = [(y0 - .548 * math.cos(math.pi * (.02 + .96 * i / q)), HUB + .548 * math.sin(math.pi * (.02 + .96 * i / q))) for i in range(q + 1)]
        foot = .60 if y0 > 0 else .66
        lipx = lambda y, z: s.thin_side(y, min(z, .96))[0] - .012
        out += b.both(b.grid("tub", [[(x0, y, z) for y, z in arc], [(lipx(y, z), y, z) for y, z in arc]], m["under"], smooth=60))
        out += b.both(b.grid("tub_side", [[(x0, y, foot) for y, z in arc if z > foot + .002], [(x0, y, z) for y, z in arc if z > foot + .002]], m["under"], smooth=30))
    if far:
        return [("body", p) for p in out]
    # floor pan seen from beneath, 18 mm under the carpet, with pressed ribs
    xs = (-.770, -.60, -.215, -.170, -.105, .105, .170, .215, .60, .770) if detail == 0 else (-.770, -.60, -.19, -.12, .12, .19, .60, .770)
    ys = [(-.892, 1.22), (-.882, .85), (-.848, .720), (-.655, .542), (.602, .542), (.640, .687)]
    hump = lambda x, y: (.185 - .075 * b.ease(-.45, .10, y) - .070 * b.ease(.10, .60, y)) * (1 - b.ease(.112, .205, abs(x))) if y < .6 else 0
    out.append(b.grid("floor_pan", [[(x, y, max(z - (.105 * b.ease(.48, .66, abs(x)) if y < -.89 else 0), .542 + hump(x, y))) for x in xs] for y, z in ys + [(.935, .687)]], m["under"], smooth=40, flip=True))
    # past the back seat it narrows to pass between the wheels
    out += [b.grid("floor_pan", [[(x, y, .687) for x in (-w, w)] for y in at], m["under"], flip=True) for w, at in ((.530, (.935, 2.035)), (.800, (2.035, 2.330)))]
    out += b.both(box("splash_shield", (.420, .004, .186), (.610, -2.036, .626), m["void"]), box("splash_shield", (.034, .004, .040), (.812, -2.030, .710), m["void"]))     # closes the front of each guard, behind the bumper and no lower than it
    if detail == 0:
        for x in (-.68, -.50, -.34, .34, .50, .68):
            out.append(rib("rib", (.052, .95, -.010), (x, .02, .542), m["under"]))
        for x in (-.45, -.15, .15, .45):
            out.append(rib("rib", (.052, 1.2, -.010), (x, 1.45, .687), m["under"]))
    # bell housing, gearbox and transfer case
    box_ = [(-.900, .195, .200), (-.830, .185, .195), (-.760, .125, .140), (-.420, .105, .118), (-.330, .120, .135), (-.300, .120, .135)]
    rows = []
    for y, w, h in box_:
        rows.append([(w * math.copysign(abs(math.cos(a)) ** .7, math.cos(a)), y, .575 + .03 * b.ease(-.7, -.9, y) + h * math.copysign(abs(math.sin(a)) ** .7, math.sin(a)) * .8) for a in (2 * math.pi * (i + .5) / n for i in range(n))])
    out.append(b.grid("gearbox", rows, m["cast"], around=True, caps=True, smooth=40, flip=True))
    out += [box("transfer", (.200, .230, .250), (0, -.185, .520), m["cast"], .030, 1), box("transfer", (.200, .220, .150), (-.125, -.185, .455), m["cast"], .030, 1)]      # the low half stands out to the side, under the floor
    out.append(b.stand(lathe("transfer_out", [(.060, 0), (.060, .090), (.040, .110), (0, .110)], n, m["cast"]), (0, -.085, .515), (-90, 0, 0)))
    out.append(b.stand(lathe("transfer_front", [(.052, 0), (.052, .060), (.038, .075), (0, .075)], n, m["cast"]), (-.150, -.290, .500), (90, 0, 0)))
    # exhaust down the passenger's side
    r = .0285
    out.append(c.rod("exhaust", [(.190, -1.10, .640), (.260, -.93, .470), (.265, -.40, .430), (.275, .10, .430)], r, m["exhaust"], c.seg(detail, 10, 6), .10, 4 if detail == 0 else 2))
    out.append(c.cushion("muffler", [((.275, .10, .430), .040, .030, 0), ((.275, .125, .430), .092, .060, 0), ((.275, .60, .430), .092, .060, 0), ((.275, .625, .430), .040, .030, 0)], m["exhaust"], c.seg(detail, 18, 10), 2.4))
    out.append(c.rod("tail_pipe", [(.275, .62, .430), (.285, 1.02, .455), (.300, 1.30, .640), (.300, 1.66, .640), (.360, 1.95, .470), (.620, 2.26, .430)], r * .92, m["exhaust"], c.seg(detail, 10, 6), .14, 3 if detail == 0 else 2))
    if detail == 0:                                          # its open end
        far, near = k.Vector((.620, 2.26, .430)), k.Vector((.360, 1.95, .470))
        bore = k.lathe("bore", [(r * .78, 0), (0, 0)], 10, m["void"])
        way = (far - near).normalized()
        bore.data.transform(k.Matrix.Translation(far + way * .0008) @ way.to_track_quat("Z", "Y").to_matrix().to_4x4())
        if bore.data.polygons[0].normal.dot(way) < 0:
            bore.data.flip_normals()
        out.append(bore)
    # tank behind the axle, held by two straps
    out.append(box("tank", (.62, .40, .21), (-.10, 1.98, .555), m["under"], .035, 3 if detail == 0 else 1))
    if detail == 0:
        for x in (-.27, .07):
            out.append(sweep("strap", [(-.016, -.001), (.016, -.001), (.016, .001), (-.016, .001)], [k.Vector(p) for p in ((x, 1.773, .66), (x, 1.773, .49), (x, 1.80, .4475), (x, 2.16, .4475), (x, 2.187, .49), (x, 2.187, .66))], m["frame"]))
        out.append(c.rod("brake_line", [(-.375, -.85, .525), (-.375, .5, .520), (-.36, 1.2, .60), (-.10, 1.40, .54)], .0035, m["plated"], 5, .05, 2))
    return [("body", p) for p in out]


def nose_line(x):
    """How far forward the grey face stands, at `x` across the car."""
    return s.prow(s.nose_u(abs(x)), 1.03)[1]


def lock_platform(m, near):
    """The panel over the radiator that the bonnet shuts onto. Its front edge follows the nose round, just behind the grey strip."""
    half = (0, .20, .36, .50, .60, .68, .712) if near else (0, .40, .712)
    rows = [[(x, nose_line(x) + back, z) for x in [-h for h in half[:0:-1]] + list(half)] for back, z in ((.032, 1.020), (.032, 1.074), (.060, 1.080), (.118, 1.080), (.122, 1.040))]
    return b.grid("lock_platform", rows, m["paint_dark"], smooth=40)


def engine(m, o, detail):
    """The bay: 4.2 six with its accessories, radiator, battery, booster, bottles, hoses and leads."""
    if detail == 2:
        return []
    out, n, near = [], c.seg(detail, 18, 9), detail == 0
    add = lambda *p: out.extend(("body", q) for q in p)
    e, y0, y1, st = ENGINE, ENGINE - .405, ENGINE + .405, 2 if near else 0
    add(box("block", (.235, .800, .270), (0, e, .735), m["cast"], .014, st), box("head", (.215, .790, .105), (0, e, .925), m["cast"], .008, st), box("sump", (.205, .700, .110), (0, e + .02, .553), m["frame"], .025, st))
    cover = [((0, y0 + .015, .990), .070, .020, 0), ((0, y0 + .025, .994), .092, .038, 0), ((0, y1 - .025, .994), .092, .038, 0), ((0, y1 - .015, .990), .070, .020, 0)]
    add(c.cushion("rocker_cover", cover, m["alloy"], c.seg(detail, 20, 10), 4.5))
    if near:
        for i in range(7):
            add(box("cover_rib", (.150, .008, .006), (0, e - .27 + .09 * i, 1.0335), m["alloy"], .002, 1))
        add(lathe("oil_cap", [(.030, 0), (.030, .012), (.024, .018), (0, .019)], 16, m["battery"], "Z", (.02, e - .335, 1.031)))
        for i in range(6):                                   # spark plugs and their leads, on the driver's side
            y = y0 + .085 + .126 * i
            add(b.stand(lathe("plug_boot", [(.010, 0), (.011, .035), (.007, .045), (0, .045)], 8, m["hose"]), (-.108, y, .935), (0, -70, 0)))
            add(c.rod("lead", [(-.148, y, .950), (-.185, y + .02, 1.00), (-.178, e + .06 + .012 * i, 1.010), (-.160, e + .125, .965)], .0042, m["hose"], 4, .05, 2))
        add(lathe("distributor", [(.028, 0), (.028, .070), (.046, .078), (.046, .110), (.036, .128), (.012, .132), (0, .132)], 16, m["battery"], "Z", (-.155, e + .130, .820)))
    # intake side, passenger's: manifold, carburettor and the round air cleaner over the top
    for i in range(3):
        y = e - .27 + .27 * i
        add(c.rod("runner", [(.100, y, .925), (.175, y, .935), (.205, y + (e - y) * .25, .930)], .023, m["alloy"], c.seg(detail, 10, 6), .04, 2 if near else 1))
    add(c.rod("plenum", [(.215, e - .30, .930), (.215, e + .30, .930)], .032, m["alloy"], c.seg(detail, 12, 7)))
    add(box("carburettor", (.105, .125, .090), (.215, e, .995), m["alloy"], .010, st))
    add(lathe("air_cleaner", [(0, 0), (.150, 0), (.163, .010), (.163, .062), (.150, .076), (.060, .080), (.020, .078), (0, .078)] if near else [(0, 0), (.163, .005), (.163, .07), (0, .08)], c.seg(detail, 32, 14), m["battery"], "Z", (.180, e, 1.032)))
    if near:
        add(lathe("wing_nut", [(.012, 0), (.012, .010), (0, .014)], 8, m["plated"], "Z", (.180, e, 1.110)))
        add(c.rod("snout", [(.300, e - .06, 1.065), (.420, e - .20, 1.040), (.500, -1.98, .985)], .034, m["battery"], 12, .08, 3))
    for i in range(6 if near else 3):                         # exhaust manifold below it
        y = y0 + .085 + (.126 if near else .28) * i
        add(c.rod("header", [(.105, y, .870), (.165, y, .850), (.190, y + (e + .22 - y) * .35, .770)], .0185, m["exhaust"], c.seg(detail, 6, 5), .05, 2 if near else 1))
    add(c.rod("collector", [(.190, y0 + .16, .770), (.195, e + .10, .755), (.190, -1.10, .640)], .032, m["exhaust"], c.seg(detail, 10, 6), .1, 3 if near else 1))
    # front of the engine
    fan = lambda name, prof, x, z, y, mat="frame": add(b.stand(lathe(name, prof, n, m[mat]), (x, y, z), (90, 0, 0)))
    fan("crank_pulley", [(0, 0), (.080, 0), (.080, .010), (.070, .016), (.080, .022), (.080, .034), (0, .034)], 0, .640, y0 + .002)
    fan("water_pump", [(0, 0), (.055, 0), (.055, .055), (.062, .060), (.054, .066), (.062, .072), (0, .072)], 0, .850, y0 + .002)
    add(b.stand(lathe("alternator", [(0, 0), (.058, .004), (.066, .020), (.066, .100), (.056, .118), (.020, .120), (0, .120)], n, m["alloy"]), (.205, y0 + .150, .770), (90, 0, 0)))
    if near:
        belt = [(.080, .640), (.205 + .036, .740), (.205 + .020, .800), (.050, .905), (-.040, .898), (-.079, .660), (-.02, .561)]
        add(sweep("fan_belt", [(-.005, -.004), (.005, -.004), (.005, .004), (-.005, .004)], [k.Vector((x, y0 - .022, z)) for x, z in belt], m["hose"], closed=True))
        for i in range(7):                                   # fan blades
            a = 2 * math.pi * i / 7
            add(b.move(box("fan_blade", (.052, .004, .140), (0, 0, .125), m["battery"], .002, 1), k.Matrix.Translation((0, y0 - .092, .850)) @ k.Matrix.Rotation(a, 4, "Y") @ k.Matrix.Rotation(.5, 4, "Z")))
        add(b.stand(lathe("fan_hub", [(0, 0), (.062, .004), (.062, .030), (0, .040)], 18, m["alloy"]), (0, y0 - .072, .850), (90, 0, 0)))
    # radiator, tanks, shroud and hoses
    add(box("radiator", (.660, .048, .400), (0, -1.985, .775), m["core"], .003, 1 if near else 0), box("top_tank", (.680, .062, .056), (0, -1.985, .996), m["battery"], .012, st), box("bottom_tank", (.680, .062, .050), (0, -1.985, .556), m["battery"], .012, st))
    if near:
        for i in range(14):
            add(box("fin", (.650, .003, .0060), (0, -1.960, .600 + .0271 * i), m["alloy"]))
        add(lathe("radiator_cap", [(.030, 0), (.030, .010), (.020, .014), (0, .015)], 14, m["plated"], "Z", (.17, -1.985, 1.023)))
        ring_ = [[(.215 * math.cos(a), y, .815 + .215 * math.sin(a)) for a in (2 * math.pi * i / 24 for i in range(24))] for y in (-1.875, -1.800)]
        square = [[(max(-.31, min(.31, .46 * math.cos(a))), -1.955, .785 + max(-.185, min(.200, .34 * math.sin(a)))) for a in (2 * math.pi * i / 24 for i in range(24))]]
        add(b.grid("shroud", square + ring_, m["battery"], around=True, smooth=50, flip=True), b.grid("shroud_in", [[(x * .985, y, .815 + (z - .815) * .985) for x, y, z in r] for r in square + ring_], m["battery"], around=True, smooth=50))
    add(c.rod("top_hose", [(-.20, -1.975, .995), (-.19, -1.87, 1.005), (-.07, -1.79, .960), (0, y0 - .005, .935)], .023, m["hose"], c.seg(detail, 10, 6), .07, 4 if near else 1))
    add(c.rod("bottom_hose", [(.22, -1.965, .570), (.20, -1.86, .565), (.09, -1.77, .690), (.045, y0, .800)], .023, m["hose"], c.seg(detail, 10, 6), .07, 4 if near else 1))
    # battery on the passenger's side, bottles, booster and its reservoir on the driver's
    bx, by = .575, -1.885                                    # lying across the car, so it clears the panel over the radiator
    if near:
        add(box("battery_tray", (.290, .190, .014), (bx, by, .812), m["frame"], .004, 1))
    add(box("battery", (.265, .172, .185), (bx, by, .912), m["battery"], .006, 1 if near else 0))
    if near:
        add(box("battery_lid", (.269, .176, .018), (bx, by, 1.010), m["battery"], .004, 1))
        for dx, mat in ((-.095, "red"), (.095, "hose")):
            add(lathe("terminal", [(.010, 0), (.009, .018), (0, .018)], 8, m["plated"], "Z", (bx + dx, by + .045, 1.018)), box("clamp", (.036, .030, .016), (bx + dx, by + .045, 1.029), m[mat], .003, 1))
            add(c.rod("cable", [(bx + dx, by + .045, 1.030), (bx + dx - .02, by + .110, 1.028), (bx + dx - .06, by + .170, .960), (.33, -1.60, .850)], .0065, m[mat], 6, .05, 2))
    add(b.stand(lathe("booster", [(0, 0), (.100, 0), (.122, .020), (.126, .045), (.122, .062), (.105, .085), (.050, .100), (0, .100)] if near else [(0, 0), (.125, .03), (.10, .09), (0, .1)], c.seg(detail, 26, 12), m["battery"]), (-.390, -.945, 1.010), (90, 0, 0)))
    if near:
        add(c.rod("master", [(-.390, -1.04, 1.010), (-.390, -1.20, 1.010)], .021, m["cast"], 10), box("reservoir", (.052, .110, .050), (-.390, -1.10, 1.055), m["bottle"], .010, 2), lathe("reservoir_cap", [(.022, 0), (.022, .014), (0, .016)], 12, m["battery"], "Z", (-.390, -1.10, 1.080)))
        add(box("washer_bottle", (.130, .200, .200), (-.575, -1.885, .945), m["bottle"], .020, 2), lathe("washer_cap", [(.024, 0), (.024, .014), (0, .016)], 12, m["battery"], "Z", (-.575, -1.84, 1.045)))
        add(box("overflow", (.090, .110, .150), (.640, -1.150, .945), m["bottle"], .014, 2), lathe("overflow_cap", [(.018, 0), (.018, .012), (0, .013)], 10, m["battery"], "Z", (.640, -1.150, 1.019)))
        add(box("fuse_box", (.100, .170, .048), (.640, -1.440, .990), m["battery"], .008, 2), lathe("oil_filter", [(0, 0), (.044, 0), (.046, .010), (.046, .095), (.036, .108), (0, .108)], 16, m["red"], "X", (-.225, e - .16, .770)))
        add(c.rod("steering_shaft", [(-.390, -.910, .900), (-.430, -1.250, .745), (-.445, -1.560, .640)], .010, m["plated"], 8), box("steering_box", (.095, .170, .130), (-.420, -1.640, .640), m["cast"], .014, 2))
        add(c.rod("heater_hose", [(.050, y1 - .02, .960), (.10, y1 + .08, .985), (.13, -.902, .985)], .010, m["hose"], 7, .04, 3), c.rod("heater_hose", [(.090, y1 - .02, .945), (.15, y1 + .08, .950), (.18, -.902, .950)], .010, m["hose"], 7, .04, 3))
        add(c.rod("throttle_cable", [(-.330, -.902, 1.060), (-.10, -.93, 1.085), (.150, e + .05, 1.020)], .003, m["hose"], 5, .1, 3))
    # sheet metal of the bay: firewall, radiator panel, tops of the tubs out to the guards
    xs = (-.732, -.60, -.45, -.2, 0, .2, .45, .60, .732)
    roof = lambda x: s.bonnet(max(-.70, min(.70, x)), -.985)[2]
    add(b.grid("firewall", [[(x, y, .56 if low else roof(x) - z) for x in xs] for y, z, low in ((-.900, 0, True), (-.900, .085, False), (-.918, .060, False), (-.990, .066, False))], m["paint_dark"], smooth=40))
    add(b.grid("bay_floor_f", [[(x, y, z) for x in (-.735, -.36, .36, .735)] for y, z in ((-2.020, 1.040), (-2.020, .985))], m["paint_dark"], smooth=40, flip=True), lock_platform(m, near))
    lip, top = (lambda y: s.SHUT_X(y)), (lambda y: s.SHUT_Z(y) - .011)
    ys = (-2.045, -1.98, -1.90, -1.82, -1.72, -1.60, -1.485, -1.37, -1.25, -1.15, -1.07, -.96, -.90) if near else (-2.045, -1.82, -1.485, -1.15, -.90)
    shelf = lambda y: max(.800, HUB + math.sqrt(max(0, .572 ** 2 - (y - F) ** 2)))
    rows = [[(lip(y) + .016, y, top(y) - .013), (lip(y) - .034, y, top(y) - .015), (lip(y) - .048, y, shelf(y)), (.470, y, shelf(y)), (.462, y, .62)] for y in ys]
    add(*b.both(b.grid("inner_guard", rows, m["paint_dark"], smooth=35, flip=True)))
    add(*b.both(box("gap_dark", (.300, .004, .085), (.555, -2.034, 1.045), m["void"])))      # the dark behind the gap over the lamps (st1)
    add(*b.both(box("lamp_wall", (.300, .004, .416), (.560, -2.012, .828), m["paint_dark"])))
    if near:
        add(box("latch", (.090, .050, .030), (0, -2.085, 1.096), m["plated"], .004, 1))
        # under the bonnet: a pressed frame, and its stay lying in the gutter
        ribs = [((-.55, -2.02), (-.48, -1.00)), ((.55, -2.02), (.48, -1.00)), ((-.55, -2.02), (.55, -2.02)), ((-.48, -1.00), (.48, -1.00)), ((-.44, -1.96), (.10, -1.04)), ((.44, -1.96), (-.10, -1.04))]
        flat = lambda x, y: s.bonnet(x, y)[2]
        for a, d in ribs:
            pts = [k.Vector((a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t, 0)) for t in (0, .25, .5, .75, 1)]
            for p in pts:
                p.z = min(flat(p.x + q, p.y) for q in (-.036, 0, .036)) - .019     # clear of the skin at both edges
            out.append(("bonnet", sweep("bonnet_rib", [(-.038, .008), (-.0205, -.012), (.0205, -.012), (.038, .008)], pts, m["paint_dark"], cut=8)))
        out.append(("body", c.rod("stay", [(-.64, -2.012, 1.086), (.02, -2.030, 1.086), (.06, -2.030, 1.086)], .0042, m["plated"], 6)))
    under = lambda u, v: (lambda q: (q[0] * .992, q[1] + .004 * b.ease(-2.09, -2.11, v), q[2] - (.0065 if near else .020)))(s.bonnet(-u, v))
    bow = [(1, q) for q in s.BACK_CUTS[detail]] + [(1, 0)] + [(-1, q) for q in s.BACK_CUTS[detail][::-1]]
    h, c_, lip_ = s.U_SHUT * .994, s.U_CREST, s.BONNET_FRONT - (.050 if near else .02)
    out.append(("bonnet", b.panel("bonnet_inside", under, [(-h, lip_), (h, lip_), (h, s.BONNET_NOTCH - .004), (c_, s.BONNET_BACK - .003), *((w * q, s.BACK_EDGE(q) - .003) for w, q in bow), (-c_, s.BONNET_BACK - .003), (-h, s.BONNET_NOTCH - .004)], m["paint_dark"], step=.22 if near else .5, rows=(s.BONNET_FRONT, -2.06, -1.95) if near else (-2.06,), cols=(-.62, -c_, c_, .62), roll=0, turn=0, steps=0)))
    return out


def beneath(m, o, detail):
    out = []
    for f in (frame, axles, running_gear, engine):
        out += f(m, o, detail)
    for _, p in out:                                         # the floor pan and wheel tubs are big, plain and seldom seen; their share of the texture goes to the engine
        if p.name.split(".")[0] in ("floor_pan", "tub", "tub_side", "tub_front", "belly"):
            k.uv.fine(p, .55)
    return out
