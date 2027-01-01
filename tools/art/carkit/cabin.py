"""A simple right-hand-drive cabin: linings, floor, dash with working dials, steering wheel and seats. A likeness, not a measured copy."""
import math

import factory as k
from factory import bodywork as b
from factory import carparts as c
from mathutils import Matrix, Vector

from .car import cap, facing, outward, soft_box, turn_over

LEAN = 20                                                     # how far the dials tip back, degrees
UPRIGHT = Matrix.Rotation(math.radians(-90), 4, "X")


def lining(car, line, panes, belt, deep=.045, roof=None, lower="vinyl", upper="lining", chart="wrap", screens=(), lip=.055):
    """The inside of one side, and its mirror: one skin from the floor up over the windows, with the window holes joined back to the glass. belt is the height the trim changes at; lip how far the trim round the front and back windows carries on, wide where there is a deep header over an upright screen."""
    if car.far:
        return
    h, m = car.h, car.m
    inner = lambda u, v: h.wrap(-u, v)
    turned = lambda ring: [Vector((-p[0], p[1])) for p in ring][::-1]
    whole = car.on(line, chart)
    holes = [b.grow(car.on(p, chart), -.004) for p in panes]
    step = .16 if car.near else .35
    for half, where in screens:                              # the front and back windows: trim runs from the glass in to the lining, so nobody sees behind it
        ring = b.grow(car.across(half) if where == "top" else car.whole(half, "front" if where == "front" else "back"), -.020)
        car.add(reveal(h.chart("top" if where == "top" else "wrap"), ring, deep * .65, m[upper], lip, deep + .002))
    o = b.panel("lining", inner, turned(whole), m[upper], [turned(b.grow(q, -.0012)) for q in holes], lift=deep, step=step, rows=(belt,), roll=0, turn=0, steps=0, tint=(m[lower], lambda u, v: v < belt))
    parts = [o]
    for q in holes:
        keep = reveal(h.wrap, q, deep, m["vinyl"], .010 if car.near else 0)
        parts += keep if isinstance(keep, list) else [keep]
    car.add(parts, both=True)
    if roof:                                                  # the roof's own outline, half of it: the headlining
        top = lambda u, v: h.top(-u, v)
        car.add(b.panel("headlining", top, b.grow(car.across(roof), -.012), m[upper], lift=deep, step=.3, roll=0, turn=0, steps=0))


def bulkhead(car, low, top, windows=(), deep=.045, y=None, mat="lining", belt=None, chart="wrap", half=None, panes=(), twice=False):
    """The trim across the back of a cabin, facing forwards: behind a ute's seats, on a wagon's tailgate. It follows the body's back, `deep` in from it, or stands straight at y. windows are half outlines of the back
    glass, as the body has them, and panes whole ones on the left that have a twin; belt is the height below which it is the harder trim; half how far out it reaches, if not to the body's sides; twice gives it a back, where an engine bay or a tray looks in on it."""
    if car.far:
        return
    h, m = car.h, car.m
    skin = (lambda u, v: Vector((u, y, v))) if y is not None else (lambda u, v: Vector((u, max(h.back(-u, v)[1], h.back(0, v)[1] - .09) - deep, v)))
    edge = []
    for i in range(9):
        z = low + (top - low) * i / 8
        at = y if y is not None else h.back(0, z)[1] - deep - .10
        edge.append(((half or h.side(at, z)[0] - (.016 if y is not None else .030)), z))
    holes = []
    for ring in [car.across(q) if chart == "top" else car.whole(q, "back") for q in windows] + [f for p in panes for f in (car.on(p), car.other(p, "back"))]:
        ring = b.grow(ring, .006)
        on = [h.chart("top" if chart == "top" else "wrap")(p[0], p[1]) for p in ring]
        holes.append([Vector((p[0], p[2])) for p in on])
    o = b.panel("bulkhead", skin, [(-x, z) for x, z in edge[::-1]] + edge, m[mat], holes, rows=(belt,) if belt else (), step=.16 if car.near else .4, roll=0, turn=0, steps=0, **(dict(tint=(m["vinyl"], lambda u, v: v < belt)) if belt else {}))
    car.add(facing(o, (0, -1, 0)))
    wall = lambda x, z: skin(x, z)[1]                         # and the corners, where it turns forward under the trim of the sides and the roof
    for s in (1, -1):
        run = []
        for x, z in edge:
            at = wall(x, z)
            run.append([(s * x, at, z)] + [(s * max(x, h.side(at - d, z)[0] - deep - .006), at - d, z) for d in (.03, .06)])
        car.add(facing(b.grid("cheek", run, m[mat], smooth=50), (-s, 0, 0)))
    w = edge[-1][0]
    across = [-w + w * 2 * i / 6 for i in range(7)]
    car.add(facing(b.grid("cove", [[(x, wall(x, top) - d, min(top, h.top(x, wall(x, top) - d)[2] - deep - .006) if d else top) for x in across] for d in (0, .05, .11, .17)], m[mat], smooth=50), (0, 0, -1)))
    if twice:
        t = o.copy()
        t.data = o.data.copy()
        import bpy
        bpy.context.scene.collection.objects.link(t)
        for p in t.data.vertices:
            p.co.y += .004
        turn_over(t)
        car.add(t)


def reveal(skin, ring, deep, mat, lip=0.0, lip_deep=None):
    """The walls of a window opening, from just behind the glass in to the lining, facing the opening. lip carries them on over the lining, that far out from the hole."""
    ring = [p for i, p in enumerate(ring) if (p - ring[i - 1]).length > .004]
    out, back = [], []
    for p in ring:
        a, e, f = (Vector(skin(*w)) for w in ((p[0], p[1]), (p[0] + 2e-3, p[1]), (p[0], p[1] + 2e-3)))
        n = (e - a).cross(f - a).normalized()
        out.append(a - n * .006)
        back.append(a - n * deep)
    mid = sum(out, Vector()) / len(out)
    r = b.grid("reveal", [out, back], mat, around=True, smooth=40)
    if sum((mid - g.center).dot(g.normal) * g.area for g in r.data.polygons) < 0:
        turn_over(r)
    if not lip:
        return r
    wide, into = [], Vector()
    near = grown(ring, min(lip, .055))
    for p, q, small in zip(ring, grown(ring, lip), near):
        q = small if small.y - Vector(p[:2]).y < -.03 else q      # under the dash it stays narrow
        for q in (q, small, p):                                  # nor past where the top of the wrap folds back on itself, at the roof's front corners
            a, e, f = (Vector(skin(*w)) for w in ((q[0], q[1]), (q[0] + 2e-3, q[1]), (q[0], q[1] + 2e-3)))
            n = (e - a).cross(f - a).normalized()
            if n.dot(way := out[len(wide)] - back[len(wide)]) > -.2 * way.length:
                break
        wide.append(a - n * ((lip_deep or deep) + .0015))
        into -= n
    return [r, facing(b.grid("reveal_lip", [[p for p in back], wide], mat, around=True, smooth=40), into)]


def grown(ring, by):
    """Each point of a ring pushed straight out from it, one for one."""
    p = [Vector(q[:2]) for q in ring]
    spin = 1 if sum(a.cross(b_) for a, b_ in zip(p, p[1:] + p[:1])) > 0 else -1
    out = []
    for a, q, r in zip(p[-1:] + p[:-1], p, p[1:] + p[:1]):
        e, f = (q - a).normalized(), (r - q).normalized()
        n = Vector((e.y + f.y, -e.x - f.x)) * spin
        n = n.normalized() if n.length > 1e-6 else Vector((e.y, -e.x)) * spin
        out.append(q + n * by / max(.5, n.dot(Vector((e.y, -e.x)) * spin)))
    return out


def tub(car, y0, y1, half, z, tunnel=.12, wall_top=.95, back_top=.9, seat_box=None):
    """Carpet, the toe board, the tunnel and what closes the back."""
    m = car.m
    if car.far:
        return car.add(facing(b.grid("floor", [[(-half, y0, z), (half, y0, z)], [(-half, y1, z), (half, y1, z)]], m["carpet"]), (0, 0, 1)))
    wide = lambda y: max(half, car.h.side(y, z)[0] - .035)      # out to the sills
    line = [(-half, z), (-tunnel, z), (-tunnel * .7, z + .14), (tunnel * .7, z + .14), (tunnel, z), (half, z)] if tunnel else [(-half, z), (half, z)]
    car.add(facing(b.grid("floor", [[(math.copysign(wide(y), x) if abs(x) == half else x, y, q) for x, q in line] for y in [y0 + (y1 - y0) * i / 4 for i in range(5)]], m["carpet"], smooth=30), (0, 0, 1)))
    car.add(facing(b.grid("toe_board", [[(s * (car.h.side(y, q)[0] - .047), y, q) for s in (-1, 1)] for y, q in ((y0, z), (y0 - .05, (z + wall_top) / 2), (y0 - .10, wall_top))], m["carpet"]), (0, 1, 0)))
    for off, way in ((0, -1), (.004, 1)):                     # both sides of it: a quarter window can look in behind the seat
        car.add(facing(b.grid("back_wall", [[(s * (car.h.side(y, q)[0] - .047), y + off, q) for s in (-1, 1)] for y, q in ((y1, z), (y1 + .02, (z + back_top) / 2), (y1 + .04, back_top))], m["carpet"]), (0, way, 0)))


def seat(car, x, y, z, wide=.25, tall=1.0, rest=True, lean=17, cloth="cloth", side="bolster", base=True, floor=None):
    """A seat round a hip point: squab, back, side bolsters and headrest."""
    m, d = car.m, car.detail
    q, top, out = c.seg(d, 14, 8, 4), z - .055, []
    if d == 2:
        return car.add([k.box("seat", (2 * wide, .50, .16), (x, y - .05, top - .08), m[side]), b.stand(k.box("seat_back", (2 * wide, .12, .62 * tall), (0, 0, .31 * tall), m[side]), (x, y + .18, top - .04), (-lean, 0, 0))])
    pick = lambda rows, few: rows if d == 0 else [rows[i] for i in few]
    out.append(c.cushion("squab", pick([((x, y - .32, top - .080), wide - .05, .035, 0), ((x, y - .31, top - .062), wide - .01, .060, 0), ((x, y - .20, top - .052), wide, .072, 0), ((x, y + .08, top - .070), wide, .068, 0), ((x, y + .19, top - .080), wide - .01, .060, 0)], (0, 2, 4)), m[side], q))
    up = Matrix.Translation((x, y + .155, top - .055)) @ Matrix.Rotation(math.radians(-lean), 4, "X") @ UPRIGHT
    back = [((0, .000, 0), wide - .05, .040, 0), ((0, -.020, 0), wide - .012, .058, 0), ((0, -.18 * tall, 0), wide, .066, 0), ((0, -.42 * tall, 0), wide - .010, .056, 0), ((0, -.56 * tall, 0), wide - .045, .046, 0), ((0, -.60 * tall, 0), wide - .085, .026, 0)]
    out.append(b.move(c.cushion("seat_back", pick(back, (0, 2, 4, 5)), m[side], q), up))
    if d == 0:                                               # the middles, in another cloth, a little proud
        out.append(c.cushion("squab_middle", [((x, y - .29, top + .000), wide - .11, .012, 0), ((x, y - .27, top + .008), wide - .085, .018, 0), ((x, y + .04, top - .004), wide - .085, .018, 0), ((x, y + .10, top - .016), wide - .10, .012, 0)], m[cloth], 10))
        out.append(b.move(c.cushion("back_middle", [((0, -.07, .052), wide - .11, .012, 0), ((0, -.09, .058), wide - .085, .018, 0), ((0, -.44 * tall, .050), wide - .095, .018, 0), ((0, -.50 * tall, .040), wide - .115, .012, 0)], m[cloth], 10), up))
    if rest:
        rows = [((0, -.655 * tall, .006), .085, .028, 0), ((0, -.668 * tall, .006), .118, .045, 0), ((0, -.775 * tall, .004), .118, .045, 0), ((0, -.800 * tall, .004), .090, .026, 0)]
        for dx in ((0,) if wide < .4 else (-wide * .55, wide * .55)):
            out.append(b.move(c.cushion("headrest", [((p[0] + dx, p[1], p[2]), w, h, t) for (p, w, h, t) in pick(rows, (0, 1, 3))], m[side], q), up))
    if base and floor is not None:
        out.append(k.box("seat_base", (2 * wide - .12, .40, max(.02, top - .13 - floor)), (x, y - .04, (top - .13 + floor) / 2), m["vinyl"]))
    return car.add(out)


def dial(at, r, marks, major, label, m, detail, top, start=-130, end=130):
    """One dial as a flat face looking along +Y from the origin, `at` placing it."""
    face = b.stand(k.lathe("gauge_face", [(r, 0), (0, 0)], c.seg(detail, 28, 12), m["gauge"]), (0, 0, 0), (-90, 0, 0))
    parts = [facing(face, (0, 1, 0))]
    if detail == 0:
        ring = k.lathe("gauge_ring", [(r * 1.0, 0), (r * 1.01, .006), (r * 1.07, .006), (r * 1.09, 0)], 24, m["satin"])
        if sum(p.normal.z for p in ring.data.polygons) < 0:
            turn_over(ring)
        parts.append(b.stand(ring, (0, 0, 0), (-90, 0, 0)))
        for i in range(marks + 1):
            a = math.radians(start + (end - start) * i / marks)
            big = i % major == 0
            long, wide = (.0075, .0015) if big else (.0045, .0009)
            z0, z1 = r * .94 - long, r * .94
            t = b.grid("tick", [[(wide / 2, .0008, z0), (-wide / 2, .0008, z0)], [(wide / 2, .0008, z1), (-wide / 2, .0008, z1)]], m["ink"])
            parts.append(facing(b.move(t, Matrix.Rotation(-a, 4, "Y")), (0, 1, 0)))
            if big:
                word = str(round(top * i / marks))
                n = b.stand(c.letters(word, .0068 if len(word) < 3 else .0056, m["ink"], 1.0, 0), (0, 0, 0), (0, 0, 180))
                q = r * .68 - .0021 * (len(word) - 1)
                parts.append(b.stand(n, (-q * math.sin(a), .0009, r * .68 * math.cos(a))))
        parts.append(b.stand(c.letters(label, .0052, m["ink"], 1.05, 0), (0, .0009, -r * .42), (0, 0, 180)))
    return [b.move(p, at) for p in parts]


class Dash:
    """The dashboard: `crest` is the top edge nearest the driver (y, z), `front` where it meets the windscreen, half its half width, `driver` the driver's x."""

    def __init__(self, car, crest, front, half, driver=-.37, low=.55, top_speed=240, revs=8000, screen=(.24, .15), wheel_r=.185, column=24, reach=.36, drop=.10, gauges=.052, rake=.05, wheel_z=None, cheek=.0):
        self.car, m, d = car, car.m, car.detail
        (y, z), (fy, fz) = crest, front
        self.driver = driver
        self.wheel_at = (driver, y + reach, (wheel_z if wheel_z is not None else z - drop))
        gy, gz = y + .030, z - .075
        self.dials = {"speed": (driver - gauges * 1.25, gy, gz), "revs": (driver + gauges * 1.25, gy, gz)}      # the driver looks forward, so their left is the car's left: revs there
        line = [(fy, fz), (y - .14, z + .012), (y - .05, z + .010), (y - .012, z - .004), (y, z - .030), (y + .004, z - .12), (y - .030, z - .17), (y - .050, z - .30), (y - .14, low), (y - .25, low)]
        line = line if d == 0 else [line[i] for i in (0, 2, 4, 6, 8, 9)] if d == 1 else [line[i] for i in (0, 3, 8)]
        xs = (-1, -.93, -.6, -.2, .2, .6, .93, 1) if d == 0 else (-1, 0, 1)
        fit = lambda x, q, p: (x * min(half, max(.3, car.h.side(q, min(p, z))[0] - .055)), q, p)
        rows = [[fit(x, q, p - (.018 if abs(x) == 1 and p > z - .05 else 0)) for x in xs] for q, p in line]
        car.add(facing(b.grid("dash", rows, m["dash"], smooth=50), (0, .7, .7)))
        if d == 2:
            return
        # the firewall: from behind the dash up to the underside of the bonnet, so the corners by the pillars do not look out through the engine bay
        if d == 0:
            at = max(fy - .03, car.h.front(0, fz)[1] + .05)
            bonnet = car.h.top(0, at)[2] < fz + .25                  # a cab over its engine has none: no higher than the dash
            tops = [(x, car.h.top(x, at)[2] - .014 if bonnet else fz - .01) for x in [(car.h.side(at, fz)[0] - .012) * i / 3 for i in range(-3, 4)]]
            car.add(facing(b.grid("firewall", [[(x, at, low + .06) for x, _ in tops], [(x, at, max(q, low + .08)) for x, q in tops]], m["vinyl"]), (0, 1, 0)))
            up = [low + .06 + (fz + cheek - low - .06) * i / 2 for i in range(3)]
            for s in (1, -1):
                car.add(facing(b.grid("cheek", [[(s * (car.h.side(q, p)[0] - .030), q, p) for p in up] for q in (at, at + .11, at + .22)], m["vinyl"]), (-s, 0, 0)))
        # the hood over the dials, and the dials
        w = gauges * 2.75
        arc = [math.sin(math.pi / 2 * i / 6) for i in range(-6, 7)] if d == 0 else (-1, -.75, -.4, 0, .4, .75, 1)          # closer together at the ends, where it turns down; the driver looks straight at this edge
        hood = [[(driver + w * 1.06 * a, y - .10, z + .004 + .030 * (1 - a * a)) for a in arc], [(driver + w * a, y + .055, z - .006 + .046 * (1 - a ** 4)) for a in arc]]
        car.add(facing(b.grid("hood", hood, m["dash"], smooth=50), (0, 0, 1)))
        under = [[(x, q + .001, p - .010) for x, q, p in r] for r in hood]
        car.add(facing(b.grid("hood_front", [[(x, q + .004, z - .020) for x, q, p in hood[0]], hood[0]], m["dash"], smooth=50), (0, -1, 0)))
        car.add(facing(b.grid("hood_under", under, m["vinyl"], smooth=50), (0, 0, -1)))
        car.add(facing(b.grid("hood_lip", [hood[1], under[1]], m["vinyl"], smooth=50), (0, 1, 0)))
        face = [.98 * a for a in arc]                        # its top follows the hood, so no corner of it stands out
        car.add(facing(b.grid("cluster", [[(driver + w * a, gy - .020, z - .145) for a in face], [(driver + w * a, gy - .034, z - .018 + .044 * (1 - a ** 4)) for a in face]], m["gauge"]), (0, 1, 0)))
        for name, label, top, marks, major in (("speed", "km/h", top_speed, top_speed // 10, 2), ("revs", "x1000", revs // 1000, revs // 500, 2)):
            at = Matrix.Translation(self.dials[name]) @ Matrix.Rotation(math.radians(LEAN), 4, "X")
            lit = dial(at, gauges, marks, major, label, m, d, top)
            for p in lit:
                if p.data.materials[0].name.startswith("ink"):
                    c.lit(p, "dash")
            car.add(lit)
            hand = b.grid("needle", [[(.0022, .003, -.010), (-.0022, .003, -.010)], [(.0006, .003, gauges * .84), (-.0006, .003, gauges * .84)]], m["needle"])
            hub = b.stand(k.lathe("needle_hub", [(.0075, 0), (.0070, .005), (0, .006)], 10, m["black"]), (0, 0, 0), (-90, 0, 0))
            car.add([b.move(c.lit(facing(hand, (0, 1, 0)), "dash"), at), b.move(hub, at)], "needle_" + name)
        # the middle: a screen, vents and the controls under it
        sw, sh = screen
        if sw:
            car.add(k.box("screen_frame", (sw + .024, .030, sh + .024), (0, y + .010, z - .070), m["black"], .005 if d == 0 else 0, 1 if d == 0 else 0))
            car.add(facing(b.grid("screen", [[(-sw / 2, y + .0260, z - .070 - sh / 2), (sw / 2, y + .0260, z - .070 - sh / 2)], [(-sw / 2, y + .0260, z - .070 + sh / 2), (sw / 2, y + .0260, z - .070 + sh / 2)]], m["screen"]), (0, 1, 0)))
        if d == 0:
            for x in (-half * .88, -sw / 2 - .075 if sw else -.10, sw / 2 + .075 if sw else .10, half * .88):
                if abs(x - driver) < w:
                    continue
                car.add(k.box("vent", (.10, .022, .060), (x, y + .004, z - .070), m["black"], .004, 1))
                for i in range(4):
                    car.add(k.box("vent_slat", (.088, .004, .0035), (x, y + .0165, z - .091 + .014 * i), m["satin"]))
            for x in (-.065, 0, .065):
                car.add(b.stand(k.lathe("knob", [(.020, 0), (.018, .016), (0, .018)], 14, m["satin"]), (x, y - .030, z - .225), (-90, 0, 0)))
        car.add(k.box("console", (.20, .62, .16), (0, y + .36, low + .02), m["vinyl"], .02 if d == 0 else 0, 2 if d == 0 else 0))
        car.add(c.steering_wheel(self.wheel_at, column, wheel_r, m, d), "steering_wheel")
        car.add(c.rod("column", [(self.wheel_at[0], self.wheel_at[1] - .03, self.wheel_at[2] - .005), (driver, y - .06, self.wheel_at[2] - .15)], .030, m["vinyl"], c.seg(d, 10, 6)))
        if d == 0:
            for s in (-1, 1):
                car.add(c.tapered("stalk", [(driver + s * .03, self.wheel_at[1] - .075, self.wheel_at[2] - .02, .008), (driver + s * .155, self.wheel_at[1] - .060, self.wheel_at[2] + .012, .006)], m["black"], 6))
        self.column = column

    def bones(self):
        out = {"steering_wheel": (self.wheel_at, "body")}
        out.update({"needle_" + n: (at, "body") for n, at in self.dials.items()})
        return out


def lean(degrees):
    """The way a tilted face points into the car, seen from the driver's seat, in the game's axes."""
    a = math.radians(degrees)
    return [0, round(-math.sin(a), 4), round(math.cos(a), 4)]


def joints(column=24, top_speed=240, revs=8000):
    return {"steering_wheel": {"axis": lean(column)}, "needle_speed": {"axis": lean(LEAN), "from": -130, "to": 130, "top": top_speed}, "needle_revs": {"axis": lean(LEAN), "from": -130, "to": 130, "top": revs}}


def gear_lever(car, at, high=.16):
    if car.near:
        x, y, z = at
        car.add([c.tapered("gear_lever", [(x, y, z, .020), (x, y, z + high * .5, .007), (x, y + .01, z + high, .007)], car.m["vinyl"], 8), b.stand(k.lathe("gear_knob", [(0, -.022), (.020, -.014), (.024, .004), (.016, .020), (0, .024)], 12, car.m["black"]), (x, y + .01, z + high + .015))])
