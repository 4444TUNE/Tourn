"""What is bolted to a body: mirrors, handles, wipers, plates, wheel arches, the floor, axles and pipes."""
import math

import factory as k
from factory import bodywork as b
from factory import carparts as c
from factory import uv
from mathutils import Matrix, Vector

from .car import B, F, S, cap, facing, outward, soft_box, turn_over, upward


def wing_mirror(car, at, size=(.20, .14, .11), foot=None, mat="paint", lower="black", tilt=0.0, power=4.0, turn=None, both=True, taper=.82):
    """A door mirror: a shell that is rounded in front and open behind, its glass, and the arm to the door. `at` is its middle, `size` its width, height and depth, `foot` where the arm meets the car."""
    m, d, (w, h, deep), at = car.m, car.detail, size, Vector(at)
    rows = [(-.50, .30, .34), (-.46, .56, .60), (-.36, .78, .80), (-.16, .94, .95), (.12, 1.0, 1.0), (.50, 1.0, 1.0)] if d == 0 else [(-.50, .42, .45), (-.20, .93, .94), (.50, 1, 1)]
    # the end away from the car is a little lower than the end beside it
    place = lambda o: b.move(o, Matrix.Translation(at) @ Matrix.Rotation(math.radians(tilt), 4, "Y"))
    sides = {0: 22, 1: 12, 2: 6}[d]

    def ring(y, a, q):
        out = []
        for i in range(sides):
            t = 2 * math.pi * (i + .5) / sides
            cs, sn = math.cos(t), math.sin(t)
            x, z = math.copysign(abs(cs) ** (2 / power), cs), math.copysign(abs(sn) ** (2 / power), sn)
            out.append((x * w / 2 * a + (1 - a) * w * .10, y * deep + .10 * deep * x, z * h / 2 * q * (1 - (1 - taper) * max(0, x))))
        return out
    shell = [ring(*r) for r in rows]
    o = b.grid("mirror_shell", shell, m[mat], around=True, caps=(True, False), smooth=50)
    parts = [outward(o, 0, 0, 0)]
    if lower and lower != mat and d != 2:                     # the underside and the surround are bare plastic
        parts[0].data.materials.append(m[lower])
        for f in parts[0].data.polygons:                     # by place round the shell, so the line between the two is clean
            turns = [2 * math.pi * (v % sides + .5) / sides for v in f.vertices]
            if len(turns) == 4 and max(math.sin(t) for t in turns) < -.35:
                f.material_index = 1
    lip = ring(.50, .93, .90)
    if d != 2:
        parts.append(facing(b.grid("mirror_rim", [shell[-1], lip, ring(.42, .90, .87)], m[lower or "black"], around=True, smooth=40), (0, 1, 0)))
    parts.append(cap("mirror_glass", ring(.43 if d != 2 else .50, .91 if d != 2 else 1, .88 if d != 2 else 1), m["mirror"], (0, 1, 0)))
    parts = [place(p) for p in parts]
    if foot and d != 2:
        foot = Vector(foot)
        end = at + Vector((-w * .34, 0, -h * .36))
        line = [(*foot, .030), (*(foot.lerp(end, .5)), .024), (*end, .022)]
        arm = c.tapered("mirror_arm", line, m[lower or "black"], 8 if d == 0 else 5)
        parts.append(arm)
    return car.add(parts, both=both)


def pull_handle(car, y, z, long=.20, high=.026, mat="paint", dish="paint", lift=.030, slope=0.0, both=True):
    """A bar you put your hand behind, over its scoop."""
    if car.far:
        return
    bar = b.shape([(y - long / 2, z - high / 2 - slope, high * .42), (y + long / 2, z - high / 2 + slope, high * .42), (y + long / 2, z + high / 2 + slope, high * .42), (y - long / 2, z + high / 2 - slope, high * .42)], car.n + (1 if car.near else 0))
    if car.near:
        hollow = b.shape([(y - long * .36, z - .026, .024), (y + long * .30, z - .026 + slope, .024), (y + long * .30, z + .028 + slope, .024), (y - long * .36, z + .028, .024)], 4)
        car.add(b.panel("handle_dish", car.h.wrap, hollow, car.m["satin" if dish == "paint" else dish], lift=.0009, step=.2, roll=.0006, turn=0, steps=1), both=both)
    car.add(b.panel("handle", car.h.wrap, bar, car.m[mat], lift=lift, roll=.005 if car.near else 0, turn=.020 if car.near else lift, steps=2 if car.near else 0, step=.05 if car.near else .3), both=both)
    if car.near:
        for e in (-1, 1):
            foot = b.shape([(y + e * long * .42 - .018, z - high * .36, .004), (y + e * long * .42 + .018, z - high * .36, .004), (y + e * long * .42 + .018, z + high * .36, .004), (y + e * long * .42 - .018, z + high * .36, .004)], 1)
            car.add(b.panel("handle_foot", car.h.wrap, foot, car.m[mat], lift=lift - .010, turn=lift - .010, roll=.001, steps=1, step=.2), both=both)


def wipers(car, blades, up=(0, -.5, .85)):
    """Each wiper as places from above: pivot, knuckle, tip, and the blade's two ends with any between."""
    if car.far:
        return
    for pivot, knuckle, tip, blade in blades:
        q = lambda p: car.h.top(*p)
        car.add(c.wiper(q(pivot), q(knuckle), q(tip), [q(p) for p in blade], up, car.m, car.detail))


def plate(car, y_from, x, z, text, lean=0.0, front=True, out=.012):
    """A number plate standing against the body."""
    p = car.at(F(x, z) if front else B(x, z)) if y_from is None else Vector((x, y_from, z))
    parts = c.number_plate((0, 0, 0), car.m, car.detail, text)
    place = Matrix.Translation((x, p.y - out if front else p.y + out, z)) @ Matrix.Rotation(0 if front else math.pi, 4, "Z") @ Matrix.Rotation(math.radians(lean), 4, "X")
    return car.add([b.move(q, place) for q in parts])


def wheel_well(car, y, z, r, inner, squash=1.0, low=.25, mat="under", top=None):
    """The liner over a wheel: an arch from just behind the body's edge in to x = `inner`, and its inside wall."""
    n = {0: 16, 1: 9, 2: 5}[car.detail]
    arc = [(y + r * math.cos(a), z + r * squash * math.sin(a)) for a in (math.pi * i / n for i in range(n + 1))]
    arc = [(arc[0][0], low)] + arc + [(arc[-1][0], low)]
    out = [(car.h.side(p, max(q, z * .6))[0] - .009, p, q) for p, q in arc]
    rows = [out, [(inner, p, q) for p, q in arc]]
    o = b.grid("well", rows, car.m[mat], smooth=50)
    if sum((Vector((f.center.x, y, z)) - f.center).dot(f.normal) * f.area for f in o.data.polygons) < 0:
        turn_over(o)
    wall = cap("well_wall", [(inner, p, q) for p, q in arc], car.m[mat], (1, 0, 0))
    car.add([uv.fine(o, .6), uv.fine(wall, .6)], both=True)
    if not car.far:                                           # its other side, for whoever can see over it: from the cabin, or under the car
        over = b.grid("well_top", [[(p[0] - .004 * (i == 1), y + (p[1] - y) * 1.012, z + (p[2] - z) * 1.012) for p in row] for i, row in enumerate(rows)], car.m[top or "carpet"], smooth=50)
        if sum((Vector((f.center.x, y, z)) - f.center).dot(f.normal) * f.area for f in over.data.polygons) > 0:
            turn_over(over)
        car.add([uv.fine(over, .6), uv.fine(cap("well_side", [(inner - .004, y + (p - y) * 1.012, z + (q - z) * 1.012) for p, q in arc], car.m[top or "carpet"], (-1, 0, 0)), .6)], both=True)


def belly(car, z, wells=(), inner=.50, start=None, end=None, mat="under", width=None, high=None):
    """The underside, closed from nose to tail and drawn in at the wheels. wells are (y, r)."""
    h = car.h
    start, end = start if start is not None else h.start + .07, end if end is not None else h.end - .07
    cuts = sorted({start, end, *(y + s * r for y, r in wells for s in (-1, 1)), *(start + (end - start) * i / 12 for i in range(13))})
    cuts = [q for q in cuts if start <= q <= end]
    wide = lambda y: width if width else max(.05, h.side(y, max(z, h.low + .02))[0] - .016)
    line = []
    for y in cuts:
        for w, r in wells:
            if abs(y - (w - r)) < 1e-6:
                line += [(wide(y), y, z), (inner, y, z)]
                break
            if abs(y - (w + r)) < 1e-6:
                line += [(inner, y, z), (wide(y), y, z)]
                break
        else:
            inside = any(abs(y - w) < r for w, r in wells)
            line.append((inner if inside else wide(y), y, z))
    ring = line + [(-x, y, q) for x, y, q in line[::-1]]
    return car.add(uv.fine(cap("belly", ring, car.m[mat], (0, 0, -1)), .5))


def pipe(car, points, r=.030, tip=None, mat="exhaust", tip_r=.045, tip_long=.14, both=False, oval=1.0):
    """The exhaust, and the bright end of it that you see: tip is where it ends, looking back."""
    if car.far:
        return
    parts = [uv.fine(c.rod("exhaust", points, r, car.m[mat], c.seg(car.detail, 10, 6), .08, 3), .6)] if points else []
    if tip:
        n = c.seg(car.detail, 24, 10)
        o = k.lathe("exhaust_tip", [(tip_r * .90, -tip_long * .6), (tip_r * .90, -.004), (tip_r * .95, 0), (tip_r, -.004), (tip_r, -tip_long)], n, car.m["chrome"])
        o = b.stand(o, (0, 0, 0), (-90, 0, 0))
        hole = b.stand(k.lathe("exhaust_hole", [(tip_r * .90, -tip_long * .6), (0, -tip_long * .6)], n, car.m["void"]), (0, 0, 0), (-90, 0, 0))
        move = Matrix.Translation(tip) @ Matrix.Diagonal((oval, 1, 1, 1))
        parts += [b.move(o, move), b.move(facing(hole, (0, 1, 0)), move)]
    car.add(parts, both=both)


def silencer(car, at, size, both=False):
    """An exhaust box: a flattened can lying across or along the car."""
    if not car.far:
        x, y, z = at
        w, long, h = size
        car.add(soft_box("silencer", [((x, y + d * long / 2, z), w / 2 * s, h / 2 * s) for d, s in ((-1, .86), (-.96, 1), (.96, 1), (1, .86))], car.m["exhaust"], c.seg(car.detail, 16, 8), 3.0), both=both)


def live_axle(car, bone, y, z, track, hub_r=.032, diff=.125, off=0.0, leaf=True, coil=None, perch=.78, drop=0.0):
    """A beam axle that rides with its bone, with its diff, and leaf or coil springs and dampers that stretch."""
    m, d, out = car.m, car.detail, []
    n = c.seg(d, 12, 8, 4)
    half = track / 2 - .10
    out.append(c.rod("axle_tube", [(-half, y, z), (half, y, z)], hub_r * 1.3, m["cast"], n))
    if d != 2:
        side = -1 if y > 0 else 1
        ball = b.stand(k.lathe("diff", [(0, -.12), (diff * .55, -.10), (diff * .95, -.04), (diff, .02), (diff * .8, .07), (diff * .45, .10), (0, .11)], n, m["cast"], smooth=50), (off, y, z), (90 * side, 0, 0))
        out.append(ball)
        for s in (1, -1):
            out.append(b.stand(k.lathe("brake", [(.13, -.03), (.145, -.02), (.145, .03), (.06, .045), (0, .045)], c.seg(d, 20, 10), m["cast"], smooth=40), (s * (track / 2 - .055), y, z), (0, 90 * s, 0)))
    car.add(out, bone)
    if d == 2:
        return
    if leaf:
        long, x = .62, perch / 2 + .10
        for s in (1, -1):
            rows = []
            for i in range(9 if d == 0 else 5):
                t = -1 + 2 * i / (8 if d == 0 else 4)
                zz = z - .075 + (.13 + drop) * t * t
                thick = .010 + .024 * (1 - abs(t))
                rows.append([(s * x - .032, y + t * long, zz - thick), (s * x + .032, y + t * long, zz - thick), (s * x + .032, y + t * long, zz + .006), (s * x - .032, y + t * long, zz + .006)])
            o = b.grid("leaf_spring", rows, m["spring"], around=True, caps=True, smooth=30)
            outward(o, s * x, y, z - .05)
            share = lambda p: max(0.0, 1 - abs(p.y - y) / long)
            b.bind(o, bone, share)
            b.bind(o, "body", lambda p: 1 - share(p))
            car.parts.append((None, o))
    if coil:
        r, top = coil
        for s in (1, -1):
            x = s * perch / 2
            o = c.coil((x, y, z + .03), (x, y, top), r, .0075, 5.5, m["spring"], d)
            share = lambda p: 1 - (p.z - z) / (top - z)
            b.bind(o, bone, share)
            b.bind(o, "body", lambda p: 1 - share(p))
            car.parts.append((None, o))


def half_shafts(car, bone, y, z, track, inner=.20, arm=True, disc=.15):
    """Independent suspension as you glimpse it: drive shafts or arms out to each wheel, and a caliper."""
    if car.far:
        return
    m, d = car.m, car.detail
    out = []
    for s in (1, -1):
        out.append(c.rod("half_shaft", [(s * inner, y, z), (s * (track / 2 - .09), y, z)], .016, m["cast"], c.seg(d, 8, 5)))
        if arm:
            for e in (-1, 1):
                out.append(c.tapered("arm", [(s * (track / 2 - .10), y, z - .10, .018), (s * (inner + .12), y + e * .17, z - .06, .024)], m["frame"], 6 if d == 0 else 4))
        out.append(c.tapered("strut", [(s * (track / 2 - .13), y, z + .02, .030), (s * (track / 2 - .17), y, z + .30, .030)], m["damper"], c.seg(d, 10, 6)))
    for o in out:
        share = lambda p: min(1.0, max(0.0, (abs(p.x) - inner) / (track / 2 - .10 - inner)))
        b.bind(o, bone, share)
        b.bind(o, "body", lambda p: 1 - share(p))
        car.parts.append((None, o))


def caliper(car, bone, y, z, track, r=.155, mat="alloy", back=True, size=(.055, .15, .07)):
    """A brake caliper, riding with the wheel."""
    if car.near:
        a = math.radians(8 if back else 172)
        for s in (1, -1):
            o = soft_box("caliper", [((0, t * size[1] / 2, 0), size[0] / 2 * q, size[2] / 2 * q) for t, q in ((-1, .7), (-.8, 1), (.8, 1), (1, .7))], car.m[mat], 10, 4)
            car.add(b.stand(o, (s * (track / 2 - .005), y + r * math.cos(a), z + r * math.sin(a)), (90, 0, 0)), bone)


def box_rail(car, name, path, wide, high, mat, corner=.006, both=False):
    """A straight-sided bar pushed along points: chassis rails, tray rails, bumpers of steel channel."""
    o = k.sweep(name, [(-wide / 2, -high / 2), (wide / 2, -high / 2), (wide / 2, high / 2), (-wide / 2, high / 2)], [Vector(p) for p in path], car.m[mat], cut=12)
    car.add(o, both=both)
    return o


def hoop(car, name, points, r, mat, corner=.06, both=False, sides=12):
    """A bent tube."""
    return car.add(c.rod(name, points, r, car.m[mat], c.seg(car.detail, sides, max(5, sides // 2)), corner, 4 if car.near else 1), both=both)


def block(car, name, size, at, mat, edge=.006, both=False, bone="body", turn=None):
    """A box with its edges taken off."""
    o = k.box(name, size, (0, 0, 0) if turn else at, car.m[mat], edge if car.near else 0, 1 if car.near else 0)
    if turn:
        b.stand(o, at, turn)
    return car.add(o, bone, both)


def spoiler(car, y, z, half, chord=.16, thick=.022, legs=(.52,), rise=.10, drop=.02, mat="paint", sweep=.05, tips=.0):
    """A wing on the boot: a blade that droops to its ends, on legs. y, z is the middle of its front edge."""
    if car.far:
        xs = (-1, 1)
    else:
        xs = [i / 6 for i in range(-6, 7)] if car.near else (-1, -.6, 0, .6, 1)
    shape = [(0, 0), (.25, .55), (.6, .75), (1, .62), (1, .30), (.5, -.15), (.12, -.30)]
    rows = []
    for q in xs:
        x, dy, dz = q * half, sweep * abs(q) ** 2.5 * -1, -drop * abs(q) ** 3
        s = 1 - .25 * abs(q) ** 4
        rows.append([(x, y + dy + a * chord * s, z + dz + e * thick * 1.3 + a * .012) for a, e in shape])
    o = outward(b.grid("spoiler", rows, car.m[mat], around=True, caps=True, smooth=50), 0, y + chord / 2, z)
    car.add(o)
    for x in legs:
        foot = car.h.top(x, y + chord * .45)[2] - .035
        ring = lambda q, s: [(x + sx * .016 * s, y + chord * .42 + sy * .055 * s, q) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        car.add(outward(b.grid("spoiler_leg", [ring(foot, 1.1), ring(z + .004, 1)], car.m[mat], around=True, smooth=30), x, y + chord * .42, (foot + z) / 2), both=True)


def bar(car, half, wide, mat, lift=.004, end="front", **kw):
    """A strip right across the front or back: grille bars, trims, light strips. `half` runs from the middle of the car outwards."""
    if car.far:
        return
    line = [tuple(q[:2]) for q in car.on(half)]
    mid = car.h.u0 if end == "front" else car.h.u1
    return car.ribbon("bar", [(2 * mid - u, v) for u, v in line[:0:-1]] + line, wide, mat, lift, both=False, **kw)


def flare(car, y, z, r, wide, start=0.0, end=180.0, mat="black", lift=.004, low=None, n=14, ends=(None, None), **kw):
    """A moulding round a wheel arch, `wide` across, laid over the body. ends stretch its two feet: (y, z) more at the back and the front."""
    from .car import arch
    n = {0: n, 1: 8, 2: 5}[car.detail]
    inner, outer = arch(y, z, r + .001, start, end, n, low=low), arch(y, z, r + wide, start, end, n, low=low)
    return car.sheet("flare", inner + outer[::-1], mat, lift=lift, gap=0, **{"roll": .002, "turn": .010, "step": .09, **kw})


def load_bed(car, x, y0, y1, floor, top, mat="black", ribs=7, wells=None):
    """The inside of a ute's tub: floor and four walls that face in, with pressed ribs along the floor, and a box over each wheel (y, half length, height, how far in)."""
    m, walls = car.m[mat], []
    def sheet(ring, way):
        walls.append(facing(b.grid("bed", [ring[:2], ring[3:1:-1]], m), way))
    sheet([(-x, y0, floor), (x, y0, floor), (x, y1, floor), (-x, y1, floor)], (0, 0, 1))
    sheet([(-x, y0, floor), (x, y0, floor), (x, y0, top), (-x, y0, top)], (0, 1, 0))
    sheet([(-x, y1, floor), (x, y1, floor), (x, y1, top), (-x, y1, top)], (0, -1, 0))
    for s in (1, -1):
        sheet([(s * x, y0, floor), (s * x, y1, floor), (s * x, y1, top), (s * x, y0, top)], (-s, 0, 0))
    car.add(walls)
    if car.near:
        for i in range(ribs):
            at = -x * .86 + 2 * x * .86 * i / (ribs - 1)
            car.add(k.box("bed_rib", (.055, y1 - y0 - .10, .012), (at, (y0 + y1) / 2, floor + .006), m, .004, 1))
    if wells and not car.far:
        y, half, high, deep = wells
        car.add(k.box("bed_well", (deep, half * 2, high), (x - deep / 2 + .005, y, floor + high / 2), m, .03 if car.near else 0, 2 if car.near else 0), both=True)


def side_step(car, x, y0, y1, z, r=.038, mat="satin", brackets=3, tread="black", flat=False):
    """A step along the sill: a tube, or a flat board, on brackets."""
    if flat:
        car.add(k.box("step", (flat, y1 - y0, .045), (x, (y0 + y1) / 2, z), car.m[mat], .012 if car.near else 0, 2 if car.near else 0), both=True)
    else:
        car.add(c.rod("step", [(x - .07, y0, z + .02), (x, y0 + .10, z), (x, y1 - .10, z), (x - .07, y1, z + .02)], r, car.m[mat], c.seg(car.detail, 12, 7, 4), .05, 3 if car.near else 1), both=True)
    if car.near:
        for i in range(brackets):
            y = y0 + (y1 - y0) * (i + .5) / brackets
            car.add(k.box("step_bracket", (.22, .05, .02), (x - .13, y, z + .01), car.m["frame"]), both=True)
            if tread and not flat:
                car.add(k.box("step_tread", (.055, (y1 - y0) * .22, .010), (x, y, z + r), car.m[tread], .003, 1), both=True)
