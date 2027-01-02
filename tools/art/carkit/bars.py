"""Bull bars: a folded steel winch bar with hoops, drawn round one car's own nose.

Written in the car's own places: `x` across, `ahead` forwards from the middle of its wheelbase, `z` up. Each bar hides the bumper it stands in front of.
"""
import math

import factory as k
from factory import bodywork as b
from factory import carparts as c
from mathutils import Matrix

from . import fittings as fit
from .car import facing, outward
from .touring import punched, rounded


def _line(points, n):
    """A smooth run through (x, ahead) points, as n + 1 places each with the way it faces."""
    s = [0.0]
    for p, q in zip(points, points[1:]):
        s.append(s[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    x, a = b.through(list(zip(s, [p[0] for p in points]))), b.through(list(zip(s, [p[1] for p in points])))
    out = []
    for i in range(n + 1):
        t = s[-1] * i / n
        dx, da = x(min(s[-1], t + .004)) - x(max(0, t - .004)), a(min(s[-1], t + .004)) - a(max(0, t - .004))
        size = math.hypot(dx, da)
        out.append((x(t), a(t), -da / size, dx / size))
    return out


def winch_bar(car, line, top, bottom, rise, deep, hoop, lamp_x=.690, plate="1TRN·042", mat="satin", half=.44):
    """line     its front edge seen from above: (x, ahead) from the end of the flat middle, at `half`, out round the corner
    top, bottom  heights of the middle; `rise` is how much higher the underside is at its ends, for the approach angle
    deep         how far back the middle and the ends reach
    hoop         (x of the uprights, ahead, top height, [the outer hoop's (x, ahead, z) points from the upright to the wing])"""
    near, far, m, block = car.near, car.far, car.m, fit.block
    P = lambda x, a, z: (x, -a, z)
    wing = _line(line, {0: 14, 1: 7, 2: 4}[car.detail])
    front = line[0][1]
    total = len(wing) - 1

    def section(x, a, nx, na, t):
        lo, d = bottom + rise * t ** 1.3, deep[0] + (deep[1] - deep[0]) * min(1, t * 1.15)
        hi = top - .012 * t
        places = [(-d, hi), (-.050, hi), (-.043, hi - .003), (-.003, hi - .046), (0, hi - .055), (0, lo + .085), (-.003, lo + .076), (-.058, lo + .003), (-.066, lo), (-d, lo)] if near else [(-d, hi), (-.046, hi), (0, hi - .050), (0, lo + .080), (-.062, lo), (-d, lo)]
        slim = min(1, d / .115)                              # its folds close up with it at the ends
        d_ = lambda o: o if o == -d else o * slim
        return [P(x + nx * d_(o), a + na * d_(o), z) for o, z in places]
    rows = [section(0, front, 0, 1, 0), section(half - .02, front, 0, 1, 0)] + [section(x, a, nx, na, i / total) for i, (x, a, nx, na) in enumerate(wing)][1:]
    shell = b.grid("bar_shell", rows, m[mat], around=True, caps=(False, True), smooth=22)
    car.add(outward(shell, (half, -front + deep[0] / 2, (top + bottom) / 2)), both=True)

    # the middle: a plate with the winch's mouth and its vents cut in it, and darkness behind
    mid, tall = (top + bottom) / 2, top - bottom - .145
    low = bottom + .105
    stand = lambda o, y, z: b.move(o, Matrix.Translation((0, y, z)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    zc = bottom + .085 + tall / 2
    if not far:
        slots = [rounded(.230, .046, .020, 4 if near else 1, (0, low - zc))] + [rounded(.085, .018, .0085, 3 if near else 1, (s * .300, z - zc)) for s in (1, -1) for z in (low - .002, low + .042, low + .086)]
        car.add(stand(punched("bar_face", rounded(2 * half - .040, tall + .010, .010, 2 if near else 1), slots, .001, .006, m[mat]), -front, zc))
        car.add(facing(b.grid("bar_dark", [[P(x, front + .0008, z) for x in (-half + .03, half - .03)] for z in (zc - tall / 2 + .006, zc + tall / 2 - .006)], m["void"]), (0, -1, 0)))
        lips = [(1.0, 0), (1.10, .004), (1.16, .014), (1.28, .014), (1.30, 0)] if near else [(1.0, 0), (1.14, .014), (1.30, 0)]
        ring = rounded(.215, .040, .0195, 6 if near else 2)
        out = lambda f, h: [P(x + math.copysign((f - 1) * .060, x), front + .006 + h, low + z + math.copysign((f - 1) * .060, z)) for x, z in ring]
        car.add(facing(b.grid("fairlead", [out(f, h) for f, h in lips], m["alu"], around=True, smooth=50), (0, -1, 0)))
        if near:                                             # the hook at rest on the fairlead, and a turn of rope to it
            car.add(c.rod("hook", [P(.012, front + .030, low + .036), P(-.030, front + .034, low + .022), P(-.036, front + .034, low - .020), P(.004, front + .034, low - .036), P(.030, front + .032, low - .012)], .0085, m["warn"], 8, .016, 3))
            car.add(c.rod("rope", [P(.012, front - .01, low), P(.012, front + .030, low + .036)], .006, m["belt"], 7, 0, 0))
    parts = c.number_plate((0, 0, 0), m, car.detail, plate)
    at = zc + .038
    if not far:
        block(car, "plate_back", (.386, .006, .146), P(0, front + .010, at), "black", .003)
    car.add([b.move(q, Matrix.Translation(P(0, front + .016, at))) for q in parts])

    # lamps let into the wings
    i = min(range(total + 1), key=lambda j: abs(wing[j][0] - lamp_x))
    x, a, nx, na = wing[i]
    t = i / total
    turn = math.degrees(math.atan2(nx, na))
    lo = bottom + rise * t ** 1.3
    z = (top - .012 * t - .055 + lo + .085) / 2
    place = lambda o: b.move(o, Matrix.Translation(P(x, a, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z"))
    edge = lambda name, size, at_, mat_, e=.004: place(k.box(name, size, at_, m[mat_], e if near else 0, 2 if near else 0))
    if not far:
        car.add(edge("lamp_frame", (.205, .020, .082), (0, 0, 0), "black", .006), both=True)
    car.add(c.lit(edge("bar_turn", (.062, .016, .060), (.062, -.006, 0), "lens_amber"), "turnLeft"), both=True)
    car.add(c.lit(edge("bar_park", (.112, .016, .060), (-.030, -.006, 0), "lens_clear"), "parkLeft"), both=True)

    # the hoops
    ux, ua, uz, outer = hoop
    r, sides = .0302, {0: 14, 1: 8, 2: 5}[car.detail]
    tube = lambda name, pts, corner=.10: c.rod(name, [P(*p) for p in pts], r, m[mat], sides, corner, {0: 6, 1: 3, 2: 1}[car.detail])
    car.add(tube("hoop", [(-ux, ua + .010, top - .030), (-ux, ua, uz), (ux, ua, uz), (ux, ua + .010, top - .030)]))
    car.add(tube("hoop_wing", [(ux - .004, ua, uz - .012), *outer], .17), both=True)
    if far:
        return
    for x0 in (ux,):                                         # a foot and a gusset under each upright
        block(car, "hoop_foot", (.100, .100, .008), P(x0, ua + .010, top + .004), mat, .002, both=True)
        if near:
            for s in (-1, 1):
                g = [[P(x0 + s * .0302 + s * d, ua + .010 + w, top + h) for d, h in ((-.004, .004), (.016, .004), (-.004, .075))] for w in (-.003, .003)]
                car.add(outward(b.grid("gusset", g, m[mat], around=True, caps=True, smooth=20), P(x0 + s * .034, ua + .010, top + .025)), both=True)
    block(car, "light_tab", (.060, .040, .006), P(.205, front - .070, top + .003), mat, .002, both=True)
    for x0 in (half - .075,):                                # rated recovery points, red, bolted under the middle
        hook = [(-.055, 0), (.045, 0), (.045, -.018), (.030, -.052), (-.002, -.064), (-.036, -.050), (-.044, -.030)]
        g = [[P(x0 + d, front - .075 + u, bottom + .010 + w) for u, w in hook] for d in (-.009, .009)]
        car.add(outward(b.grid("recovery", g, m["warn"], around=True, caps=True, smooth=20), P(x0, front - .08, bottom - .02)), both=True)
        if near:
            for s in (1, -1):
                eye = [[P(x0 + s * .0095, front - .077 + rr * math.cos(q), bottom - .024 + rr * math.sin(q)) for q in (2 * math.pi * j / 14 for j in range(14))] for rr in (.0165, .0005)]
                car.add(facing(b.grid("recovery_eye", eye, m["void"], around=True, smooth=40), (s, 0, 0)), both=True)
    if near:                                                 # bolts along the top fold
        for x0 in (.10, .30):
            car.add(c.rod("bar_bolt", [P(x0, front - .085, top - .002), P(x0, front - .085, top + .008)], .009, m["plated"], 6, 0, 0), both=True)


def skid(car, front, z, half, back, drop, mat="alu"):
    """The bash plate under it, running back and down to the crossmember."""
    if car.far:
        return
    rows = [[(x, -(front - .09), z + .004) for x in (-half, half)], [(x, -(front - .09 - (front - back) * .4), z - drop * .8) for x in (-half * .96, half * .96)], [(x, -back, z - drop) for x in (-half * .90, half * .90)]]
    car.add(facing(b.grid("skid", rows, car.m[mat], smooth=20), (0, 0, -1)))
    car.add(facing(b.grid("skid_top", [[(x, y, q + .004) for x, y, q in r] for r in rows], car.m[mat], smooth=20), (0, 0, 1)))


def recipe(name, car_name, references, sizes_from, size, origin="in the middle of the car's wheelbase, on the ground", plate="1TRN·042", bash=None, **bar):
    """What a bull bar's recipe file must have, by name: put it in the file's globals. It is bolted on at the car's own middle."""
    from . import touring
    line, top, bottom = bar["line"], bar["top"], bar["bottom"]
    front, end = line[0][1], line[-1]

    def make(car):
        winch_bar(car, plate=plate, **bar)
        if bash:
            skid(car, front, bottom, *bash)
    x, a = line[len(line) // 2]
    lumps = [((-bar.get("half", .44), bar.get("half", .44)), (-front, -front + bar["deep"][0]), (bottom, top)), ((.44, end[0]), (-a - .04, -end[1]), (bottom + .04, top)), ((-end[0], -.44), (-a - .04, -end[1]), (bottom + .04, top)),
             ((-bar["hoop"][0], bar["hoop"][0]), (-bar["hoop"][1] - .03, -bar["hoop"][1] + .03), (top, bar["hoop"][2] + .03))]
    return touring.recipe(name, make, size, origin, "A folded steel winch bar with hoops, drawn round the nose of the %s." % car_name, references, sizes_from, lumps, texture=1024, lit=True)
