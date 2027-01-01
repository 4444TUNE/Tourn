"""What motorbikes are made of: lofted tanks and seats, moulded plastics, forks that steer and slide, swingarms, engines, bars.

Axes as on a car: x to the bike's left, y backwards, z up, zero on the ground half way between the axles. Parts ride on one of four bones: body, fork (turns with the
bars), fork_low (on it, and slides with the front wheel) and swingarm.
"""
import math

import factory as k
from factory import bodywork as b
from factory import carparts as c
from factory import uv
from mathutils import Matrix, Vector

from . import fittings as fit
from .car import Car, cap, facing, outward, soft_box, turn_over


class Bike(Car):
    """A car with no hull: parts stand where their numbers put them. `rake` is the steering head's lean in degrees and `trail` how far ahead of the front tyre's foot its line meets the ground."""

    def __init__(self, m, detail, front, rear, rake, trail, fork_x=.105):
        super().__init__(None, m, detail)
        self.front, self.rear, self.fork_x = Vector((0, *front)), Vector((0, *rear)), fork_x
        t = math.radians(rake)
        self.up = Vector((0, math.sin(t), math.cos(t)))       # up the fork, which leans back
        self.foot = Vector((0, front[0] - trail, 0))          # where the steering line meets the ground

    def steer(self, z, x=0.0, ahead=0.0):
        """A place on the steering line at height z, or `ahead` of it."""
        p = self.foot + self.up * (z / self.up.z)
        return Vector((x, p.y, p.z)) + Vector((0, -self.up.z, self.up.y)) * ahead

    def leg(self, z, x=None):
        """A place on a fork leg at height z: the line through the front wheel's middle, along the steering line."""
        p = self.front + self.up * ((z - self.front.z) / self.up.z)
        return Vector((self.fork_x if x is None else x, p.y, p.z))

    def seg(self, near, mid=None, far=None):
        return c.seg(self.detail, near, mid, far)

    def tube(self, name, points, r, mat, bone="body", both=False, corner=.04, sides=12):
        return self.add(c.rod(name, points, r, self.m[mat], self.seg(sides, max(5, sides // 2), 3), corner, {0: 4, 1: 1, 2: 0}[self.detail]), bone, both)

    def bones(self, pivot, head=.80):
        """The bones a recipe needs, and the joints the game moves them by."""
        h = self.steer(head)
        return {"fork": (tuple(h), "body"), "fork_low": (tuple(self.front), "fork"), "swingarm": (tuple(pivot), "body")}


def joints(rake):
    """How the steering and the swingarm turn, as the game has its axes: x to the right, y up, z forwards."""
    t = math.radians(rake)
    return {"fork": {"axis": [0, round(math.cos(t), 5), round(-math.sin(t), 5)]}, "swingarm": {"axis": [1, 0, 0]}}


def _smooth(p, n):
    """A run of points with n - 1 more between each pair, smooth through them all. Each may be any list of numbers."""
    if n < 2:
        return [tuple(q) for q in p]
    p = [Vector(q) for q in p]
    ends = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for a, q, r, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        for i in range(n):
            s = i / n
            out.append(tuple(.5 * ((2 * q) + (r - a) * s + (2 * a - 5 * q + 4 * r - d) * s * s + (3 * q - a - 3 * r + d) * s ** 3)))
    return out + [tuple(p[-1])]


def loft(bike, name, rows, mat, bone="body", along=4, round_=3, caps=True, keep=True, smooth=60):
    """A moulded shape: tank, seat, tail, engine cover. rows are slices front to back, each (y, [(x, z), ...]) with the left half of the slice from bottom middle to top middle, all with as many points."""
    far = bike.far
    halves = [[(x, y, z) for x, z in line] for y, line in rows]
    if far and len(halves[0]) > 4:
        halves = [[h[i] for i in sorted({0, len(h) // 3, 2 * len(h) // 3, len(h) - 1})] for h in halves]
    r = {0: round_, 1: max(1, round_ - 1), 2: 1}[bike.detail]
    halves = [_smooth(h, r) for h in halves]
    columns = [_smooth([h[i] for h in halves], {0: along, 1: max(1, along // 2), 2: 1}[bike.detail]) for i in range(len(halves[0]))]
    out = []
    for h in zip(*columns):
        left = [(max(0.0, x), y, z) for x, y, z in h]
        out.append(left + [(-x, y, z) for x, y, z in left[::-1] if x > 1e-5])
    n = min(len(q) for q in out)
    if any(len(q) != n for q in out):                         # a slice that reaches the middle has one point there, not two
        raise ValueError(name + ": every slice must touch the middle at both ends, or none")
    o = outward(b.grid(name, out, bike.m[mat], around=True, caps=caps, smooth=smooth), 0, sum(q[0][1] for q in out) / len(out), sum(p[2] for q in out for p in q) / (n * len(out)))
    return bike.add(o, bone) if keep else o


def plastic(bike, name, outline, x, mat, thick=.008, bone="body", both=True, holes=(), step=.045, roll=.003, tint=None, rows=(), lines=(), lift=0.0):
    """A moulded panel on the bike's side, seen from both sides. outline is (y, z[, corner radius]); x(y, z), or a number, is how far out it stands."""
    out = x if callable(x) else (lambda y, z: x)
    skin = lambda u, v: Vector((out(u, v), u, v))
    n = {0: 4, 1: 2, 2: 0}[bike.detail]
    style = {0: dict(step=step, roll=roll, turn=thick, steps=2), 1: dict(step=step * 2.5, roll=0, turn=thick, steps=0), 2: dict(step=.5, roll=0, turn=0, steps=0)}[bike.detail]
    line = b.shape(outline, n)
    if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(line, line[1:] + line[:1])) < 0:
        line = line[::-1]
    more = dict(tint=(bike.m[tint[0]], tint[1]), rows=rows, lines=lines) if tint and not bike.far else dict(rows=rows) if rows and not bike.far else {}
    o = b.panel(name, skin, line, bike.m[mat], [b.shape(h, n) for h in holes], lift=lift, back=thick, **style, **more)
    return bike.add(o, bone, both)


def sheet(bike, name, outline, x, mat, lift=.0015, bone="body", both=True):
    """Print or trim laid on a panel: the same numbers, one skin and no edge."""
    if bike.far:
        return None
    out = x if callable(x) else (lambda y, z: x)
    line = b.shape(outline, bike.n)
    if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(line, line[1:] + line[:1])) < 0:
        line = line[::-1]
    return bike.add(b.panel(name, lambda u, v: Vector((out(u, v), u, v)), line, bike.m[mat], lift=lift, step=.045 if bike.near else .15, roll=0, turn=0, steps=0), bone, both)


def fender(bike, name, path, mat, bone, crown=.018, edge=.014, along=3, thick=.004):
    """A mudguard: path is (y, z, half width[, how far its middle stands up]) from front to back along its middle line. It has an underside."""
    run = _smooth([(y, z, w, q[0] if q else crown) for y, z, w, *q in path], {0: along, 1: max(1, along - 1), 2: 1}[bike.detail])
    xs = {0: (-1, -.94, -.7, -.35, 0, .35, .7, .94, 1), 1: (-1, -.7, 0, .7, 1), 2: (-1, 0, 1)}[bike.detail]
    top = []
    for i, (y, z, w, h) in enumerate(run):
        a, d = run[max(i - 1, 0)], run[min(i + 1, len(run) - 1)]
        t = Vector((d[0] - a[0], d[1] - a[1])).normalized()
        n = Vector((-t.y, t.x)) * (1 if t.x > 0 else -1)      # up out of it
        if abs(t.x) < .2:
            n = Vector((-t.y, t.x))
        top.append([(x * w, y - n.x * (crown - h * (1 - x * x)) - n.x * (edge if abs(x) == 1 else 0), z - n.y * (crown - h * (1 - x * x)) - n.y * (edge if abs(x) == 1 else 0)) for x in xs])
    o = b.grid(name, top, bike.m[mat], smooth=60)
    o.data.calc_loop_triangles()
    mid = Vector((0, *[sum(r[len(xs) // 2][i] for r in top) / len(top) for i in (1, 2)]))
    want = Vector((0, 0, 1)) if abs(run[-1][0] - run[0][0]) > .2 else Vector((0, -1, 0))
    facing(o, want)
    ring = o.data.vertices
    low = o.copy()
    low.data = o.data.copy()
    import bpy
    bpy.context.scene.collection.objects.link(low)
    normals = [v.normal.copy() for v in ring]
    for v, n in zip(low.data.vertices, normals):
        v.co -= n * thick
    turn_over(low)
    return bike.add([o, low], bone)


def wheel_arc(middle, r, start, end, n, half, crown=None):
    """A mudguard's path round a wheel, angles from straight back, up over the top: front first."""
    out = []
    for i in range(n + 1):
        a = math.radians(end + (start - end) * i / n)
        w = half(i / n) if callable(half) else half
        out.append((middle.y + r * math.cos(a), middle.z + r * math.sin(a), w) + ((crown,) if crown else ()))
    return out


def fork(bike, top, split, upper=.027, lower=.0205, upside=True, upper_mat="black", lower_mat="chrome", foot_mat="alu", clamp_mat="alu", clamps=(.0, -.17), boots=None, axle=.011, guards=None, disc_side=(1,)):
    """Both legs, their clamps and feet. top: the legs' height. split: where the outer tube ends (upside down: thick above) . boots: (low, high) heights of rubber gaiters."""
    n, m, x = bike.seg(20, 10, 5), bike.m, bike.fork_x
    fz = bike.front.z
    for s in (1, -1):
        p = lambda z: bike.leg(z, s * x)
        if upside:
            bike.add(c.tapered("fork_outer", [(*p(split), upper * 1.06), (*p(split + .03), upper * 1.06), (*p(split + .035), upper), (*p(top), upper)], m[upper_mat], n), "fork")
            bike.add(c.rod("fork_inner", [p(fz + .05), p(split + .005)], lower, m[lower_mat], n), "fork_low")
        else:
            bike.add(c.rod("fork_stanchion", [p(split - .02), p(top)], lower, m[lower_mat], n), "fork")
            bike.add(c.tapered("fork_slider", [(*p(fz - .02), upper * .85), (*p(fz + .10), upper), (*p(split), upper)], m[foot_mat], n), "fork_low")
        if not bike.far:                                      # the top's cap, the foot that holds the axle
            bike.add(c.rod("fork_cap", [p(top), p(top + .012)], upper * .62, m["black"], n), "fork")
            q = p(fz)
            bike.add(soft_box("fork_foot", [((q.x, q.y + d, q.z + .012), .021 * f, .046 * f) for d, f in ((-.036, .6), (-.026, 1), (.026, 1), (.036, .6))], m[foot_mat], bike.seg(14, 8), 3), "fork_low")
    bike.add(c.rod("axle_front", [(-x - .03, *bike.front.yz), (x + .03, *bike.front.yz)], axle, m["cast"], bike.seg(12, 6, 4)), "fork_low")
    if not bike.far:
        for dz in clamps:                                     # the yokes: a bar across with an eye round each leg
            z = top - .03 + dz
            a, mid = bike.leg(z), bike.steer(z - .005)
            t = Matrix.Rotation(-math.atan2(bike.up.y, bike.up.z), 4, "X")
            o = b.grid("yoke", [[(px, py, h) for px, py in ((-x - .036, -.030), (-x, -.040), (-.05, -.022), (.05, -.022), (x, -.040), (x + .036, -.030), (x + .036, .026), (x, .036), (.045, mid.y - a.y + .045), (-.045, mid.y - a.y + .045), (-x, .036), (-x - .036, .026))] for h in (-.016, .016)], m[clamp_mat], around=True, caps=True, smooth=30)
            bike.add(b.move(outward(o, 0, 0, 0), Matrix.Translation((0, a.y, a.z)) @ t), "fork")
    bike.add(c.rod("steering_head", [bike.steer(top - .03 + clamps[-1] + .01), bike.steer(top - .045)], .034, m["cast"], bike.seg(16, 8, 5)), "body")
    if boots:
        low, high = boots
        count = 11 if bike.near else 4
        for s in (1, -1):
            line = []
            for i in range(count * 2 + 1 if not bike.far else 2):
                z = low + (high - low) * i / (count * 2 if not bike.far else 1)
                line.append((*bike.leg(z, s * x), upper * (1.34 if i % 2 else 1.10)))
            bike.add(c.tapered("gaiter", line, m["rubber"], n), "fork")
    if guards:                                                # the plastic in front of an upside-down fork's legs
        low, high, mat = guards
        for s in (1, -1):
            rows = []
            for z in (low, low + (high - low) * .12, (low + high) / 2, high - .03, high):
                q, w = bike.leg(z, s * x), .034 if z > low + .02 else .040
                rows.append([(q.x + w * math.cos(a), q.y - w * math.sin(a) - .006, q.z) for a in (math.radians(v) for v in ((-15, 25, 60, 90, 120, 155, 195) if bike.near else (0, 90, 180)))])
            o = b.grid("fork_guard", rows, m[mat], smooth=60)
            back = b.grid("fork_guard_in", [[(px, py + .003, pz) for px, py, pz in r] for r in rows], m[mat], smooth=60)
            bike.add([facing(o, (0, -1, 0)), facing(back, (0, 1, 0))], "fork_low")


def caliper(bike, at, size=(.050, .115, .060), lean=0.0, mat="black", bone="fork_low", both=False):
    """A brake caliper, gripping the disc."""
    if bike.far:
        return
    w, long, h = size
    o = soft_box("caliper", [((0, t * long / 2, 0), w / 2 * q, h / 2 * q) for t, q in ((-1, .62), (-.82, .95), (-.2, 1), (.2, 1), (.82, .95), (1, .62))], bike.m[mat], bike.seg(12, 8), 4)
    bike.add(b.stand(o, at, (lean, 0, 0)), bone, both)


def swingarm(bike, pivot, half=(.115, .125), deep=(.060, .040), wide=.028, mat="alu", brace=None, tail=.035, guard=True, hump=0.0):
    """The back fork: a box section down each side from the pivot to the axle, and the axle through it. `half` is how far out each end is, `deep` how tall, hump how far its middle arches up."""
    m, r, p = bike.m, bike.rear, Vector(pivot)
    for s in (1, -1):
        rows = []
        for t, x, h in ((-.03, half[0], deep[0] * .8), (.05, half[0], deep[0]), (.30, half[0] + (half[1] - half[0]) * .3, (deep[0] + deep[1]) / 2), (.60, half[0] + (half[1] - half[0]) * .7, (deep[0] + deep[1]) / 2), (.92, half[1], deep[1]), (1.0, half[1], deep[1] * .95)):
            q = p.lerp(r, t)
            rows.append(((s * x, q.y + (tail if t == 1 else 0), q.z + hump * math.sin(math.pi * max(0, min(1, t))) - (0 if t < 1 else 0)), wide / 2, h / 2))
        bike.add(soft_box("swingarm", rows, m[mat], bike.seg(14, 8, 4), 6), "swingarm")
    bike.add(c.rod("axle_rear", [(-half[1] - .035, r.y, r.z), (half[1] + .035, r.y, r.z)], .012, m["cast"], bike.seg(12, 6, 4)), "swingarm")
    bike.add(c.rod("pivot", [(-half[0] - .025, p.y, p.z), (half[0] + .025, p.y, p.z)], .030, m["cast"], bike.seg(16, 8, 4)), "swingarm")
    if brace is not None and not bike.far:
        q = p.lerp(r, brace)
        fit.block(bike, "swingarm_brace", (half[0] * 2, .050, deep[0] * .8), (0, q.y, q.z + hump * .6), mat, .008, bone="swingarm")
    if not bike.far:
        for s in (1, -1):                                     # the chain's adjusters
            fit.block(bike, "adjuster", (.010, .075, deep[1] * .82), (s * (half[1] + wide / 2 + .003), r.y - .004, r.z), "cast", .003, bone="swingarm")
            bike.add(b.stand(k.lathe("axle_nut", [(.019, 0), (.019, .012), (.012, .014), (0, .014)], 6, m["plated"], smooth=20), (s * (half[1] + wide / 2 + .007), r.y, r.z), (0, 90 * s, 0)), "swingarm")


def chain(bike, front, front_r, rear_r, x, wide=.016, tall=.014, mat="cast"):
    """The chain's two runs and the small sprocket. It rides with the swingarm; the sprocket it leaves is close to the pivot."""
    if bike.far:
        return
    f, r = Vector((x, *front)), Vector((x, bike.rear.y, bike.rear.z))
    way = (r - f).normalized()
    side = Vector((0, -way.z, way.y))
    for s in (1, -1):
        a, d = f + side * s * front_r, r + side * s * rear_r
        fit.box_rail(bike, "chain", [a, d], wide, tall, mat)
        bike.parts[-1] = ("swingarm", bike.parts[-1][1])
        uv.fine(bike.parts[-1][1], .5)
    bike.add(b.stand(k.lathe("sprocket", [(front_r + .006, -.004), (front_r + .006, .004), (0, .004)], bike.seg(28, 12), bike.m[mat], smooth=30), tuple(f), (0, 90, 0)))


def bars(bike, clamp, half, rise, back, mat="alu", grips="rubber", r=.014, pad=None, brace=False, lever_mat="alu", drop=.02, post=.085):
    """Handlebars with grips, levers and their perches: clamp is the height of the clamp on the steering line, half how far out the ends are, rise and back from the clamp to the grips, post how far down the clamps reach to the yoke."""
    o = bike.steer(clamp, ahead=.012)
    pt = lambda x, y, z: Vector((x, o.y + y, o.z + z))
    line = [pt(-half, back + .015, rise - drop), pt(-half * .58, back * .55, rise), pt(-.10, 0, 0), pt(.10, 0, 0), pt(half * .58, back * .55, rise), pt(half, back + .015, rise - drop)]
    bike.tube("bars", line, r if not bike.far else r * 1.2, mat, "fork", corner=.05)
    if bike.far:
        return pt
    grip = lambda s, t: Vector(line[4 if s > 0 else 1]).lerp(line[5 if s > 0 else 0], t)
    for s in (1, -1):
        n = bike.seg(16, 8)
        a, e = grip(s, .36), grip(s, 1.0)
        ribs = [(*a.lerp(e, t), .0175 * f) for t, f in ((0, 1.5), (.03, 1.5), (.05, 1.0), (.5, 1.06), (.93, 1.0), (.95, 1.3), (1.0, 1.3))]
        bike.add(c.tapered("grip", ribs, bike.m[grips], n), "fork")
        q = grip(s, .22)
        fit.block(bike, "perch", (.045, .040, .034), tuple(q + Vector((0, -.010, 0))), "black", .006, bone="fork")
        tip = grip(s, .96)
        bike.add(c.tapered("lever", [(*(q + Vector((0, -.028, -.002))), .008), (*(q + Vector((s * .05, -.060, -.006))), .008), (*(tip + Vector((0, -.062, -.012))), .0055), (*(tip + Vector((s * .01, -.060, -.012))), .008)], bike.m[lever_mat], 8 if bike.near else 5), "fork")
        if s < 0:                                             # the front brake's cup, on the right
            fit.block(bike, "reservoir", (.050, .036, .030), tuple(q + Vector((.012, -.012, .032))), "black", .006, bone="fork")
        else:
            fit.block(bike, "switches", (.040, .036, .044), tuple(grip(s, .30) + Vector((0, 0, 0))), "black", .008, bone="fork")
    if brace:
        bike.tube("bar_brace", [pt(-half * .40, back * .35, rise * .68), pt(half * .40, back * .35, rise * .68)], r * .6, mat, "fork", sides=10)
    if pad:
        w, h, d = pad
        fit.block(bike, "bar_pad", (w, d, h), tuple(pt(0, back * .30 if brace else -.002, rise * .68 if brace else .03)), "black", .014, bone="fork")
    for s in (1, -1):
        fit.block(bike, "bar_clamp", (.040, .044, post), tuple(pt(s * .045, .004 - (post / 2 - .014) * bike.up.y, .014 - post / 2)), "black", .008, bone="fork", turn=(-math.degrees(math.atan2(bike.up.y, bike.up.z)), 0, 0))
    return pt


def mirrors(bike, pt, x, y, z, size=(.15, .10), foot=(.24, .03, .06), mat="black", round_=False):
    """Mirrors on stalks off the bars."""
    if bike.far:
        return
    for s in (1, -1):
        at = pt(s * x, y, z)
        bike.tube("mirror_stalk", [pt(s * foot[0], foot[1], foot[2]), pt(s * (foot[0] + .03), foot[1] - .02, (foot[2] + z) * .55), at + Vector((0, -.012, 0))], .005, mat, "fork", sides=8)
        w, h = size
        power = 2.0 if round_ else 3.2
        shell = soft_box("mirror_shell", [((0, d, 0), w / 2 * f, h / 2 * f) for d, f in ((-.030, .30), (-.026, .62), (-.014, .90), (0, 1), (.006, 1))], bike.m[mat], bike.seg(24, 12), power)
        lens = soft_box("mirror_glass", [((0, d, 0), w / 2 * f, h / 2 * f) for d, f in ((.0061, .93), (.0075, .92))], bike.m["mirror"], bike.seg(24, 12), power)
        place = Matrix.Translation(at) @ Matrix.Rotation(math.radians(-8 * s), 4, "Z")
        bike.add([b.move(shell, place), b.move(lens, place)], "fork")


def lamp(bike, name, at, r, mat, which, bone="body", both=False, way="front", deep=.012, oval=1.0, sides=24):
    """A round or oval lens with a bulge, looking forwards or back."""
    o = k.lathe(name, [(r, 0), (r * .98, deep * .35), (r * .7, deep * .8), (0, deep)], bike.seg(sides, 12, 6), bike.m[mat], smooth=60)
    o = b.stand(o, (0, 0, 0), (90 if way == "front" else -90, 0, 0))
    return bike.add(c.lit(b.move(o, Matrix.Translation(at) @ Matrix.Diagonal((oval, 1, 1, 1))), which), bone, both)


def blinkers(bike, front, rear, arm=.05, size=(.060, .030, .026), lens="lens_amber"):
    """Indicators on their stalks: front (bone fork) and rear places, for the left."""
    for at, bone, s in ((front, "fork", -1), (rear, "body", 1)):
        if at is None:
            continue
        x, y, z = at
        w, d, h = size
        o = soft_box("blinker", [((0, t * d / 2, 0), w / 2 * f, h / 2 * f) for t, f in ((-1, .7), (-.6, 1), (.6, 1), (1, .8))], bike.m[lens], bike.seg(14, 8, 5), 3)
        bike.add(c.lit(b.stand(o, (x, y, z), (0, 0, 0)), "turnLeft"), bone, True)
        if not bike.far:
            bike.tube("blinker_arm", [(x - w * .4, y, z), (x - w * .4 - arm, y, z)], .007, "rubber", bone, True, sides=8)


def finned(bike, at, top, half, deep, fins, lean=0.0, mat="alu", thick=.004, gap=None, bore=.72):
    """An air-cooled barrel and head: a core with plates round it. at is its foot (y, z), top its height along the lean."""
    place = Matrix.Translation((0, *at)) @ Matrix.Rotation(math.radians(lean), 4, "X")
    core = k.box("barrel", (half * 2 * bore, deep * 2 * bore, top), (0, 0, top / 2), bike.m[mat], .01 if bike.near else 0, 2 if bike.near else 0)
    bike.add(b.move(core, place))
    if bike.far:
        return
    for i in range(fins if bike.near else fins // 2):
        z = top * (i + .6) / (fins if bike.near else fins // 2)
        f = k.box("fin", (half * 2, deep * 2, thick), (0, 0, z), bike.m[mat], 0)
        bike.add(b.move(f, place))


def cover(bike, x, y, z, r, out, mat="black", both=False, rim=True, sides=32, ring="alu"):
    """A round engine cover on the left at x (or the right, negative), standing `out` proud."""
    s = 1 if x > 0 else -1
    n = bike.seg(sides, 14, 6)
    o = k.lathe("cover", [(r, 0), (r, out * .55), (r * .94, out * .85), (r * .80, out), (r * .74, out * .92), (0, out * .96)] if not bike.far else [(r, 0), (r * .9, out), (0, out)], n, bike.m[mat], smooth=40)
    bike.add(b.stand(o, (x, y, z), (0, 90 * s, 0)), both=both)
    if rim and bike.near:
        for i in range(7):
            a = 2 * math.pi * (i + .3) / 7
            bike.add(b.stand(k.lathe("cover_bolt", [(.006, 0), (.006, .006), (0, .006)], 6, bike.m["plated"], smooth=20), (x + s * out * .35, y + (r + .004) * math.cos(a), z + (r + .004) * math.sin(a)), (0, 90 * s, 0)), both=both)


def peg(bike, x, y, z, long=.085, mat="cast", both=True, fold=8):
    """A footpeg and its bracket."""
    fit.block(bike, "peg", (long, .034 if mat == "cast" else .028, .020), (x + long / 2, y, z), mat, .004, both)
    if not bike.far:
        fit.block(bike, "peg_bracket", (.018, .05, .05), (x - .004, y, z + .006), "frame", .004, both)


def pedals(bike, x, y, z, long=.13):
    """The gear lever on the left and the brake pedal on the right, each ahead of its peg."""
    if bike.far:
        return
    bike.tube("gear_lever", [(x, y - .04, z - .01), (x + .005, y - long, z + .005)], .006, "alu", sides=8)
    bike.tube("gear_toe", [(x + .003, y - long, z + .005), (x + .035, y - long, z + .005)], .008, "rubber", sides=8)
    bike.tube("brake_pedal", [(-x, y + .01, z - .02), (-x - .008, y - .06, z - .025), (-x - .006, y - long, z + .002)], .007, "alu", sides=8)
    fit.block(bike, "brake_toe", (.030, .026, .010), (-x - .012, y - long, z + .006), "alu", .003)


def stand(bike, x, y, z, foot, mat="steel"):
    """The side stand, up against the left of the bike: from its pivot back to its foot."""
    if bike.far:
        return
    bike.tube("side_stand", [(x, y, z), foot], .010, mat, sides=10)
    fit.block(bike, "stand_foot", (.030, .060, .010), (foot[0], foot[1] + .01, foot[2]), mat, .003)


def radiator(bike, x, y, z, size, lean=12, mat="core", both=False):
    """A radiator: its core with side tanks."""
    w, d, h = size
    fit.block(bike, "radiator", (w, d, h), (x, y, z), "mesh", 0, both, turn=(-lean, 0, 0))
    if not bike.far:
        for s in (1, -1):
            fit.block(bike, "radiator_tank", (.022, d * 1.15, h * 1.02), (x + s * (w / 2 + .008), y, z), "black" if mat == "core" else mat, .004, both, turn=(-lean, 0, 0))


def sets(paint=1024, trim=1024, seat=512, works=1024, lamp=256):
    """The pictures a bike's materials share: everything on it is seen from a metre away."""
    from .finish import CABIN, LAMP, PAINTED, TRIM, UNDER
    rest = TRIM + CABIN + UNDER + LAMP
    return [{"paint": (PAINTED, paint), "trim": (TRIM, trim), "seat": (CABIN, seat), "works": (UNDER, works), "lamp": (LAMP, lamp)}, {"paint": (PAINTED, 512), "rest": (rest, 1024)}, {"paint": (PAINTED, 128), "rest": (rest, 256)}]
