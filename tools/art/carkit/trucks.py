"""What lorries have that cars do not: an upright cab with the screen in its front, chassis rails with everything hung on them, a deck, mudguards and a turntable."""
import math

import factory as k
from factory import bodywork as b
from factory import carparts as c
from factory import uv
from mathutils import Vector

from . import cabin as cab
from . import fittings as fit
from .car import B, F, S, cap, facing, outward


def polish(m):
    """Show-truck brightwork: stainless and alloy buffed until they mirror the road, in place of a car's small chrome."""
    for name, hexa, low, high in (("chrome", "#DDE0E2", .05, .12), ("alu", "#C6C9CB", .20, .30)):
        s = k.Surface(name)
        s.base, s.metal, s.rough = k.colour(hexa), 1.0, s.blend(s.noise(.05, 4, seed=1), low, high)
        m[name] = s.weather("#A98E74", .03, .35, patchy=.2).done()
    return m


def upright(car, L):
    """An upright cab's panels. L (see modern.lines) has front (half: everything ahead of the doors, screen and all), screen (half, in front), doors, back panel (`boot`) and roof; lower is a skirt under the doors."""
    step = lambda a, far=.3: a * L.coarse if car.near else far
    car.sheet("front", car.whole(L.front, "front"), holes=[car.whole(q, "front") for q in [L.screen, *[h[0] for h in L.front_holes]]], both=False, step=step(.09))
    for line, floor, deep in L.front_holes:
        car.well(car.whole(line, "front"), deep, "black", (0, 1, 0), .98, both=False, floor=floor)
    car.window(car.whole(L.screen, "front"), .035, "wrap", False, under=.018)
    for line, panes, handle in L.doors:
        car.sheet("door", line, holes=panes, step=step(.10), lines=car.folds(False))
        car.seam(line + line[:1])
        for p in panes:
            car.window(p, L.border)
        if handle:
            fit.pull_handle(car, *handle[:2], **(handle[2] if len(handle) > 2 else {}))
    if L.frame:
        car.sheet("pillar", L.frame, holes=L.quarter, step=step(.10), lines=car.folds())
        for p in L.quarter:
            car.window(p, L.border)
    if L.sill:
        car.sheet("lower", L.sill, L.sill_mat, step=step(.10), lines=car.folds(False))
    car.sheet("cab_back", car.whole(L.boot, "back"), holes=[car.whole(q, "back") for q in L.boot_holes], both=False, step=step(.08))
    for q in L.boot_holes:
        car.window(car.whole(q, "back"), .025, "wrap", False)
    car.sheet("roof", car.across(L.roof), L.roof_mat, chart="top", both=False, step=step(.14))
    car.seam(L.roof, chart="top")
    car.seam(*L.seams)


def lined(car, L, lining, belt, floor, cabin, seats, dash, half, wall_top, back_top, deep=.045, lever=None):
    """The inside of an upright cab."""
    if car.far:
        return
    panes = [p for _, ps, _ in L.doors for p in ps]
    cab.lining(car, lining, panes, belt, deep, roof=getattr(L, "headlining", L.roof), screens=[(L.screen, "front")] + [(q, "back") for q in L.boot_holes], lip=.21)
    cab.tub(car, cabin[0], cabin[1], half, floor, 0, wall_top, back_top)
    cab.Dash(car, **dash)
    for x, y, z in seats:
        cab.seat(car, x, y, z, .27, 1.05, floor=floor, lean=12)
    if lever:
        cab.gear_lever(car, lever)


def second(car, hull):
    """Another shape on the same truck, its parts kept with the first's: a bonnet, or the guards."""
    from .car import Car
    o = Car(hull, car.m, car.detail)
    o.steps = car.steps
    o.parts = car.parts
    return o


def sweepers(car, blades):
    """Wipers on an upright screen: pivot, knuckle, tip, and the blade's two ends, each (x, z) from in front."""
    if car.far:
        return
    for pivot, knuckle, tip, blade in blades:
        q = lambda p: car.h.front(*p)
        car.add(c.wiper(q(pivot), q(knuckle), q(tip), [q(p) for p in blade], (0, -1, .1), car.m, car.detail))


def rails(car, y0, y1, z, apart=.425, high=.24, wide=.075, cross=(), mat="frame"):
    """The two chassis rails and what ties them together."""
    for s in (1, -1):
        fit.block(car, "chassis", (wide, y1 - y0, high), (s * apart, (y0 + y1) / 2, z), mat, .006)
    if not car.far:
        for y in cross:
            fit.block(car, "crossmember", (2 * apart - wide + .004, .09, high * .7), (0, y, z), mat, 0)


def drum(car, x, y0, y1, z, r, mat="alu", straps=2, squash=1.0, both=False, strap="steel"):
    """A tank lying along the truck: its barrel, dished ends and the straps that hold it."""
    n = c.seg(car.detail, 28, 14, 8)
    line = [(0, y0), (r * .55, y0 + .004), (r * .90, y0 + .016), (r, y0 + .045), (r, y1 - .045), (r * .90, y1 - .016), (r * .55, y1 - .004), (0, y1)]
    o = k.lathe("tank", line if not car.far else [line[i] for i in (0, 3, 4, 7)], n, car.m[mat], smooth=50)
    b.stand(o, (0, 0, 0), (-90, 0, 0))
    for v in o.data.vertices:
        v.co.z *= squash
    from mathutils import Matrix
    car.add(b.move(outward(o, 0, (y0 + y1) / 2, 0), Matrix.Translation((x, 0, z))), both=both)
    if not car.far:
        for i in range(straps):
            y = y0 + (y1 - y0) * (i + .5) / straps
            s = b.stand(k.lathe("strap", [(r + .001, -.026), (r + .007, -.026), (r + .007, .026), (r + .001, .026)], n, car.m[strap], smooth=30), (0, 0, 0), (-90, 0, 0))
            for v in s.data.vertices:
                v.co.z *= squash
            car.add(b.move(s, Matrix.Translation((x, y, z))), both=both)


def mudguard(car, y, z, r, x0, x1, start=12, end=168, mat="black", lip=.05, drop=.0, n=None):
    """A half-round guard over a wheel, on both sides, with a turned-down outside edge."""
    n = n or {0: 18, 1: 9, 2: 5}[car.detail]
    arc = [(y + r * math.cos(a), z + r * math.sin(a)) for a in (math.radians(start + (end - start) * i / n) for i in range(n + 1))]
    if drop:
        arc = [(arc[0][0], arc[0][1] - drop)] + arc + [(arc[-1][0], arc[-1][1] - drop)]
    inwards = lambda p, q, d: (p + (y - p) * d / r, q + (z - q) * d / r)
    top = b.grid("guard", [[(x0, p, q), (x1 - .015, p, q), (x1, *inwards(p, q, .012))] for p, q in arc], car.m[mat], smooth=50)
    parts = [facing(top, (0, 0, 1))]
    if not car.far:
        parts.append(facing(b.grid("guard_lip", [[(x1, *inwards(p, q, .012)), (x1, *inwards(p, q, lip))] for p, q in arc], car.m[mat], smooth=50), (1, 0, 0)))
        parts.append(facing(b.grid("guard_under", [[(x0, *inwards(p, q, .006)), (x1 - .002, *inwards(p, q, .006))] for p, q in arc], car.m[mat], smooth=50), (0, 0, -1)))
        parts.append(facing(b.grid("guard_back", [[(x1 - .004, *inwards(p, q, .012)), (x1 - .004, *inwards(p, q, lip))] for p, q in arc], car.m[mat], smooth=50), (-1, 0, 0)))
    car.add(parts, both=True)


def deck(car, half, y0, y1, z, side=.40, head=1.15, bays=3, floor="deck", frame="steel", panel="alu"):
    """A flat tray with drop sides: floor on cross bearers, coaming rails, a headboard, and sides in `bays` lengths between posts."""
    block, near = fit.block, car.near
    block(car, "deck", (2 * half - .02, y1 - y0, .035), (0, (y0 + y1) / 2, z), floor, .004)
    for s in (1, -1):
        block(car, "coaming", (.055, y1 - y0, .13), (s * (half - .026), (y0 + y1) / 2, z - .030), frame, .008)
        block(car, "runner", (.075, y1 - y0 - .05, .14), (s * .425, (y0 + y1) / 2, z - .16), "frame", .004)
    block(car, "coaming_back", (2 * half, .055, .13), (0, y1 - .026, z - .030), frame, .008)
    if not car.far:
        n = max(6, round((y1 - y0) / .5))
        for i in range(n):
            block(car, "bearer", (2 * half - .10, .05, .085), (0, y0 + .15 + (y1 - y0 - .3) * i / (n - 1), z - .060), frame, 0)
    # the headboard
    block(car, "headboard", (2 * half - .02, .035, head), (0, y0 + .020, z + head / 2), panel, .006)
    if not car.far:
        for x in (-half + .05, -half * .5, 0, half * .5, half - .05):
            block(car, "headboard_rib", (.06, .030, head), (x, y0 - .008, z + head / 2), frame, .004)
        block(car, "headboard_top", (2 * half, .07, .05), (0, y0 + .015, z + head + .010), frame, .01)
    # the sides and the tail: pressed boards with their posts and catches
    long = (y1 - y0 - .06) / bays
    top = z + .030 + side
    for i in range(bays):
        a = y0 + .05 + i * long
        block(car, "side_board", (.028, long - .07, side), (half - .016, a + long / 2, z + .036 + side / 2), panel, .005, both=True)
        if not car.far:
            for q in range(3 if near else 2):
                block(car, "side_rib", (.012, long - .09, .026), (half + .002, a + long / 2, z + .036 + side * (q + 1) / (4 if near else 3)), panel, .003, both=True)
            for e in (.16, long - .16):
                block(car, "catch", (.020, .045, .12), (half + .006, a + e, z + side - .03), frame, .004, both=True)
    for i in range(1, bays + 1):
        block(car, "post", (.05, .055, side + .06), (half - .022, y0 + .05 + i * long - .012, z + .03 + side / 2), frame, .008, both=True)
    block(car, "tail_board", (2 * half - .12, .028, side), (0, y1 - .020, z + .036 + side / 2), panel, .005)
    if not car.far:
        for q in range(3 if near else 2):
            block(car, "tail_rib", (2 * half - .16, .012, .026), (0, y1 - .002, z + .036 + side * (q + 1) / (4 if near else 3)), panel, .003)
    return top


def tail(car, y, z, half, text=None, lamps=((.98, "turnLeft", "lens_amber"), (.84, "tailLeft", "lens_red"), (.70, "reverse", "lens_clear"))):
    """The lamps and the bar under the back of the deck."""
    for x, name, mat in lamps:
        o = k.box("tail_lamp", (.125, .045, .125), (x, y, z), car.m[mat], .008 if car.near else 0, 1 if car.near else 0)
        car.add(c.lit(o, name), both=True)
    fit.block(car, "lamp_bar", (2 * half - .3, .045, .16), (0, y - .035, z), "frame", .006)
    fit.block(car, "underrun", (2 * half - .2, .07, .11), (0, y - .07, z - .25), "steel", .01)
    if not car.far:
        for s in (1, -1):
            fit.block(car, "underrun_arm", (.05, .05, .30), (s * .44, y - .07, z - .10), "frame", 0)
            fit.block(car, "reflector", (.10, .008, .05), (s * (half - .18), y - .034, z - .25), "lens_red", 0)


def turntable(car, y, z):
    """The plate a trailer sits on, with its jaw open to the back."""
    m, near = car.m, car.near
    half, front, back = .45, -.38, .42
    ring = [(half * .55, front), (half, front + .22), (half, .10), (half * .62, back), (.17, back), (.085, .06)]
    ring = ring + [(-x, q) for x, q in ring[::-1]]
    up, low = [(x, y + q, z + (-.05 if q > .3 else 0)) for x, q in ring], [(x, y + q, z - .05 + (-.05 if q > .3 else 0)) for x, q in ring]
    rows = ((front, 0, half * .55), (front + .22, 0, half), (.06, 0, half), (.061, .085, half), (.10, .0945, half), (.30, .141, half * .763), (back, .17, half * .62))      # half the plate: where it starts and ends, from front to back
    for name, down, way in (("turntable", 0, 1), ("turntable_under", -.05, -1)):
        car.add(facing(b.grid(name, [[(x, y + q, z + down + (-.05 * (q - .30) / .12 if q > .3 else 0)) for x in (a, e)] for q, a, e in rows], m["cast"], smooth=20), (0, 0, way)), both=True)
    edge = b.grid("turntable_edge", [up, low], m["cast"], around=True, smooth=20)
    car.add(outward(edge, 0, y - .1, z - .03))
    for s in (1, -1):
        fit.block(car, "turntable_foot", (.07, .36, .17), (s * .38, y, z - .125), "cast", .01)
    if near:
        fit.block(car, "turntable_lever", (.45, .03, .03), (.55, y + .05, z - .07), "steel", .006)


def heavy_axle(car, bone, y, z, track, drive=True, springs=True, leaf_at=.425, high=.0):
    """A lorry's axle: a drop-forged beam in front, a banjo with its big diff behind, on leaf springs or bags, with drum brakes."""
    m, d, out = car.m, car.detail, []
    n = c.seg(d, 14, 8, 5)
    half = track / 2 - .16
    if drive:
        out.append(c.rod("axle_tube", [(-half, y, z), (half, y, z)], .075, m["cast"], n))
        if d != 2:
            out.append(b.stand(k.lathe("diff", [(0, -.20), (.12, -.19), (.20, -.10), (.235, .0), (.20, .11), (.12, .19), (0, .20)], n * 2, m["cast"], smooth=50), (0, y, z), (90, 0, 0)))
    else:
        out.append(c.rod("axle_beam", [(-half, y, z), (-half + .16, y, z - .11), (half - .16, y, z - .11), (half, y, z)], .050, m["cast"], n, .05, 2 if d == 0 else 1))
    if d != 2:
        for s in (1, -1):
            out.append(b.stand(k.lathe("drum", [(0, -.10), (.19, -.10), (.205, -.08), (.205, .09), (.10, .10), (0, .10)], c.seg(d, 28, 14), m["cast"], smooth=40), (s * (track / 2 - .15), y, z), (0, 90, 0)))
    car.add(out, bone)
    if springs and d != 2:
        for s in (1, -1):
            for i in range(4 if d == 0 else 1):
                long = .78 - .15 * i
                path = [(s * leaf_at, y + long * t, z + .10 + .018 * i * 0 - .016 * i + .10 * t * t) for t in (-1, -.5, 0, .5, 1)]
                car.add(uv.fine(k.sweep("leaf", [(-.040, -.007), (.040, -.007), (.040, .007), (-.040, .007)], [Vector(p) for p in path], m["frame"], cut=12), .6))
            car.add(c.rod("shock", [(s * (leaf_at + .10), y - .06, z - .02), (s * (leaf_at + .06), y - .16, z + .42)], .032, m["damper"], c.seg(d, 10, 6)))
