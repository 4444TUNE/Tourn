"""A whole right-hand-drive cabin: floor, dash, working dials, seats, belts, levers, pedals, visors and mirror.

What every 4x4 has is here once; what makes each dash its own (its section, hood, vents, radio, switches) is given by the recipe. Sizes the photographs do not show are typical ones, not measured,
and the record says so.
"""
import math

import bmesh
from factory import bodywork as b
from factory import carparts as c_
from factory.shapes import box, lathe, sweep
from mathutils import Matrix, Vector

from .cabin import UPRIGHT, dial
from .car import facing, turn_over

LEAN = 24                                                     # how far the dials tip back, degrees


def floor(c, rows, half, tunnel=(), tunnel_wide=(.112, .205), mat="carpet", sill=None):
    """Carpet from the toe board back: rows [(y, z[, half])] with the hump over the gearbox, tunnel [(y, height)], pressed up through it. Its sides run out to `half`; sill (y0, y1, x out, z foot) closes each door's sill."""
    m = c.m
    if c.far:
        return c.add(facing(b.grid("floor", [[(-half, r[0], r[1]), (half, r[0], r[1])] for r in rows], m[mat]), (0, 0, 1)))
    hump = b.through(tunnel) if tunnel else None
    a, e = tunnel_wide
    xs = [-1, -.9, -.5, -e / half, -(a + e) / 2 / half, -a / half, 0, a / half, (a + e) / 2 / half, e / half, .5, .9, 1] if c.near else [-1, -e / half, -a / half, a / half, e / half, 1]
    base = min(r[1] for r in rows)

    def at(x, y, z, w):
        x = math.copysign(w, x) if abs(x) == 1 else x * half
        up = base + hump(y) * (1 - b.ease(a, e, abs(x))) if hump and tunnel[0][0] <= y <= tunnel[-1][0] else z
        return x, y, max(z, up)
    fine = []
    for p, q in zip(rows, rows[1:]):
        n = max(1, math.ceil(abs(q[0] - p[0]) / (.18 if c.near else .5)))
        w0, w1 = (r[2] if len(r) > 2 else half for r in (p, q))
        fine += [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, w0 + (w1 - w0) * i / n) for i in range(n)]
    fine.append((rows[-1][0], rows[-1][1], rows[-1][2] if len(rows[-1]) > 2 else half))
    c.add(facing(b.grid("carpet", [[at(x, y, z, w) for x in xs] for y, z, w in fine], m[mat], smooth=40), (0, 0, 1)))
    for y0, y1, x, z0 in sill or ():
        z = next((r[1] for r in rows if r[0] >= y0), base)
        o = b.grid("sill_top", [[(half - .03, y, z + .004), (x - .008, y, z + .006), (x, y, z - .004), (x, y, z0)] for y in (y0, (y0 + y1) / 2, y1)], m["paint_dark"], smooth=40)
        c.add(facing(o, (.5, 0, 1)), both=True)
        if c.near:
            c.add(box("scuff", (.030, (y1 - y0) * .8, .003), (x - .026, (y0 + y1) / 2, z + .0075), m["satin"], .001, 1), both=True)


def bulkhead(c, y, half, z0, z1, kick=None, mat="carpet", lower="vinyl"):
    """The cabin's side of the firewall, from the toe board's top at z0 up behind the dash to z1, and a kick panel each side from it back to the door's frame: kick (y back, z foot, z top[, how far in])."""
    m = c.m
    if c.far:
        return
    c.add(facing(b.grid("bulkhead", [[(-half, y, z), (half, y, z)] for z in (z0, z1)], m[mat]), (0, 1, 0)))
    if kick:
        y1, za, zb, *deep = kick
        x = lambda yy, zz: c.h.side(yy, zz)[0] - (deep[0] if deep else .088)
        ys = [y + (y1 - y) * i / 3 for i in range(4)]
        c.add(facing(b.grid("kick_panel", [[(x(yy, zz), yy, zz) for yy in ys] for zz in (za, (za + zb) / 2, zb)], m[lower], smooth=40), (-1, 0, 0)), both=True)
        c.add(facing(b.grid("kick_end", [[(half - .002, y + .002, zz), (x(y, zz), y + .002, zz)] for zz in (za, zb)], m[mat]), (0, 1, 0)), both=True)


def headlining(c, half, y0, y1, deep=.030, rails=None, visors=None, lamp=None, grabs=()):
    """The cloth under the roof, sun visors, a lamp and grab handles. half is the roof's outline, from the middle round to the middle."""
    m = c.m
    skin = lambda u, v: c.h.top(-u, v)
    c.add(b.panel("headlining", skin, b.grow(c.across(half), -.012), m["lining"], lift=deep, step=.25 if c.near else .6, roll=0, turn=0, steps=0))
    if not c.near:
        return
    low = lambda x, y: c.h.top(x, y)[2] - deep
    for x in visors[0] if visors else ():
        y, w = visors[1], visors[2] if len(visors) > 2 else .19
        z = [low(x, y + q) - .016 for q in (0, .15)]
        c.add(c_.cushion("visor", [((x, y, z[0] - .002), w - .010, .007, 0), ((x, y + .007, z[0] - .001), w, .010, 0), ((x, y + .140, z[1]), w, .010, 0), ((x, y + .147, z[1]), w - .010, .007, 0)], m["lining"], 12))
    if lamp:
        c.add(box("dome_lamp", (.075, .125, .022), (0, lamp, low(0, lamp) - .006), m["soft"], .008, 1))
    for x, y in grabs:
        z = low(x, y)
        c.add(c_.rod("grab_handle", [(x, y - .085, z), (x - math.copysign(.030, x), y - .070, z - .030), (x - math.copysign(.030, x), y + .070, z - .030), (x, y + .085, z)], .0085, m["vinyl"], 6, .02, 2))


def rear_mirror(c, y, z, stem=(0, -.03, .05)):
    """The mirror on the windscreen."""
    m = c.m
    if c.far:
        return
    c.add(c_.rod("mirror_stem", [(stem[0], y + stem[1], z + stem[2]), (0, y, z)], .006, m["vinyl"], 6))
    c.add(b.stand(c_.cushion("inside_mirror", [((0, -.016, 0), .105, .022, 0), ((0, -.008, 0), .122, .032, 0), ((0, .010, 0), .124, .034, 0)], m["vinyl"], c_.seg(c.detail, 16, 8)), (0, y + .012, z), (8, 0, 9)))
    c.add(b.stand(facing(box("inside_glass", (.236, .002, .058), (0, .0115, 0), m["mirror"]), (0, 0, 0)), (0, y + .012, z), (8, 0, 9)))


def cut_hole(o, xs, zs, y):
    """Cut a window in a sheet that faces back: between two x and two z, where the sheet is behind `y`."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for co, no in (((xs[0], 0, 0), (1, 0, 0)), ((xs[1], 0, 0), (1, 0, 0)), ((0, 0, zs[0]), (0, 0, 1)), ((0, y, 0), (0, 1, 0))):
        near = [f for f in bm.faces if xs[0] - .3 < f.calc_center_median().x < xs[1] + .3]
        bmesh.ops.bisect_plane(bm, geom=list({*near, *(e for f in near for e in f.edges), *(v for f in near for v in f.verts)}), plane_co=co, plane_no=no)
    inside = [f for f in bm.faces if xs[0] < (q := f.calc_center_median()).x < xs[1] and zs[0] < q.z < zs[1] and q.y > y]
    bmesh.ops.delete(bm, geom=inside, context="FACES")
    bm.to_mesh(o.data)
    bm.free()


class Fascia:
    """A dashboard.

    prof      its section from the windscreen back and down: [(y, z), ...]; top is its highest point, face the place its front starts
    half      half its width; driver where the driver sits
    hood      (half width, height over the top, front y, back y) of the box over the dials
    dials     {"speed": (dx, radius), "revs": (dx, radius)} off the driver's middle; small ones in `small`: [(dx, dz, radius, word, names)]
    wheel     (y, z, radius, column's angle)
    items     what is on its face, as (kind, x, z, width, height[, options]): vent, round_vent, radio, screen, heater, knobs, drawer, glove, switch, bar, strip, clock
    """

    def __init__(self, c, prof, half, driver=-.37, hood=(.17, .035, -.66, -.57), dials=None, small=(), wheel=(-.40, 1.20, .19, 24), items=(), top_speed=180, revs=5000, dial_z=None, dial_y=None, mat="dash", lower="vinyl", split=None, crown=.0, edge=.02, wheel_style="four", sides=None):
        self.c, self.driver, m, d, near = c, driver, c.m, c.detail, c.near
        top = max(prof, key=lambda p: p[1])
        self.prof, self.top = prof, top
        fit = lambda y, z: min(half, c.h.side(y, min(z, top[1]))[0] - .062)
        xs = [-1, -.975, -.93, -.75, -.5, -.25, 0, .25, .5, .75, .93, .975, 1] if near else [-1, -.93, 0, .93, 1] if d == 1 else [-1, 1]
        rows = []
        for y, z in (prof if near or len(prof) < 7 else prof[::2] + prof[-1:]):
            high = b.ease(top[1] - .09, top[1], z)
            rows.append([(x * fit(y, z), y, z + crown * (1 - x * x) * high - edge * high * b.ease(.93, 1, abs(x))) for x in xs])
        o = facing(b.grid("dash", rows, m[mat], smooth=42), (0, .7, .7))
        if split and not c.far:                              # two colours: the harder, darker half below this height
            o.data.materials.append(m[lower])
            for f in o.data.polygons:
                if f.center.z < split:
                    f.material_index = 1
        hw, up, y0, y1 = hood
        gy, gz = dial_y or (y0 + y1) / 2 - .012, dial_z or top[1] - .055
        if not c.far:                                        # the dials sit in a hole in it, not behind it
            cut_hole(o, (driver - hw + .004, driver + hw - .004), (gz - .064, top[1] + .2), gy - .03)
        c.add(o)
        self.wheel_at = (driver, wheel[0], wheel[1])
        self.column = wheel[3]
        dials = dials or {"speed": (.060, .050), "revs": (-.060, .050)}
        self.dials = {n: (driver + dx, gy, gz) for n, (dx, r) in dials.items()}
        if c.far:
            return
        self._cluster(hw, up, y0, y1, gy, gz, dials, small, top_speed, revs, mat)
        self._column(wheel, mat, wheel_style)
        for q in items:
            getattr(self, "_" + q[0])(*q[1:5], **(q[5] if len(q) > 5 else {}))

    # --- where its face is ---------------------------------------------------------------------------------------------------------------------------------------
    def on(self, z):
        """The y of its face at a height, coming down from the top."""
        i = max(range(len(self.prof)), key=lambda j: self.prof[j][1])
        run = self.prof[i:]
        for a, e in zip(run, run[1:]):
            if min(a[1], e[1]) - 1e-6 <= z <= max(a[1], e[1]) + 1e-6 and abs(a[1] - e[1]) > 1e-4:
                return a[0] + (e[0] - a[0]) * (z - a[1]) / (e[1] - a[1])
        return run[-1][0]

    def tilt(self, z, over=.03):
        """How far its face leans back there, degrees."""
        return math.degrees(math.atan2(self.on(z - over) - self.on(z + over), 2 * over))

    def put(self, parts, x, z, out=0.0, lit=False, bone=None):
        """Stand parts made at the origin, facing +Y, on its face."""
        at = Matrix.Translation((x, self.on(z) + out, z)) @ Matrix.Rotation(math.radians(self.tilt(z)), 4, "X")
        for p in parts if isinstance(parts, (list, tuple)) else [parts]:
            self.c.add(b.move(c_.lit(p, "dash") if lit else p, at), bone)

    def plate(self, name, w, h, mat, thick=.010, edge=.004):
        near = self.c.near
        return box(name, (w, thick, h), (0, thick / 2, 0), self.c.m[mat], edge if near else 0, 2 if near else 0)

    # --- the dials ------------------------------------------------------------------------------------------------------------------------------------------------
    def _cluster(self, hw, up, y0, y1, gy, gz, dials, small, top_speed, revs, mat):
        c, m, d, near, x0 = self.c, self.c.m, self.c.detail, self.c.near, self.driver
        top, n = self.top[1] + up, 7 if near else 3
        foot = self.top[1] - .125

        def arch(y, grow, drop, low=foot):
            w, t, r = hw + grow, top + grow - drop, .042
            run = [(w, low), (w, (low + t) / 2)] + [(w - r + r * math.cos(math.pi / 2 * i / (n - 1)), t - .007 - r + r * math.sin(math.pi / 2 * i / (n - 1))) for i in range(n)] + [(w * .45, t - .0015)]
            run += [(0, t)] + [(-x, z) for x, z in run[::-1]]
            return [(x0 + x, y, z) for x, z in run]
        rows = [arch(y0 - .09, -.030, up + .016), arch(y0, -.008, up * .35), arch(y1 - .03, .003, .001), arch(y1 - .004, .006, 0), arch(y1, .003, 0), arch(y1 - .004, -.004, 0), arch(gy - .02, -.008, .004)]
        rows = rows if near else [rows[i] for i in (0, 2, 4, 6)]
        c.add(outward_arch(b.grid("binnacle", rows, m[mat], smooth=45), x0, foot, len(rows)))
        back = Matrix.Translation((x0, gy - .004, gz)) @ Matrix.Rotation(math.radians(LEAN), 4, "X")
        c.add(b.move(box("gauge_plate", (2 * hw - .012, .004, min(.140, 2 * (top - gz) + .012)), (0, 0, 0), m["gauge"]), back))
        lip = self.on(foot + .03)
        c.add(facing(b.grid("cluster_sill", [[(x0 + q, y, z) for q in (-hw, hw)] for y, z in ((gy - .004, gz - .062), (y1 - .012, gz - .066), (max(lip, y1 - .008), gz - .085))], m[mat], smooth=50), (0, .5, .8)))
        for name, word, most, marks in (("speed", "km/h", top_speed, top_speed // 10), ("revs", "x1000", revs // 1000, revs // 500)):
            if name not in dials:
                continue
            r = dials[name][1]
            at = Matrix.Translation(self.dials[name]) @ Matrix.Rotation(math.radians(LEAN), 4, "X")
            parts = dial(at, r, marks, 2, word, m, d, most)
            for p in parts:
                if p.data.materials[0].name.startswith("ink"):
                    c_.lit(p, "dash")
            c.add(parts)
            hand = b.grid("needle", [[(.0021, .003, -.010), (-.0021, .003, -.010)], [(.0006, .003, r * .84), (-.0006, .003, r * .84)]], m["needle"])
            hub = b.stand(lathe("needle_hub", [(.0075, 0), (.0070, .005), (0, .006)], 10, m["black"]), (0, 0, 0), (-90, 0, 0))
            c.add([b.move(c_.lit(facing(hand, (0, 1, 0)), "dash"), at), b.move(hub, at)], "needle_" + name)
        if near:
            for dx, dz, r, word, names in small:
                at = Matrix.Translation((x0 + dx, gy, gz + dz)) @ Matrix.Rotation(math.radians(LEAN), 4, "X")
                face = facing(b.stand(lathe("small_face", [(r, 0), (0, 0)], 18, m["gauge"]), (0, 0, 0), (-90, 0, 0)), (0, 1, 0))
                parts = [face]
                for i, a in enumerate((-55, 0, 55)):
                    t = b.grid("tick", [[(.0008, .0008, r * .72), (-.0008, .0008, r * .72)], [(.0008, .0008, r * .94), (-.0008, .0008, r * .94)]], m["ink"])
                    parts.append(facing(b.move(t, Matrix.Rotation(math.radians(-a), 4, "Y")), (0, 1, 0)))
                    if names and names[i]:
                        q = math.radians(a)
                        parts.append(b.stand(c_.letters(names[i], .0052, m["ink"], 1, 0), (-r * .48 * math.sin(q), .0009, r * .48 * math.cos(q)), (0, 0, 180)))
                parts.append(b.stand(c_.letters(word, .0042, m["ink"], 1.05, 0), (0, .0009, -r * .55), (0, 0, 180)))
                parts.append(b.move(box("needle_small", (.0016, .001, r * .8), (0, .0016, r * .32), m["needle"]), Matrix.Rotation(-.35, 4, "Y")))
                c.add([b.move(c_.lit(p, "dash") if p is not face else p, at) for p in parts])

    def _column(self, wheel, mat, style):
        c, m, d = self.c, self.c.m, self.c.detail
        along = Matrix.Translation(self.wheel_at) @ Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Rotation(math.radians(-self.column), 4, "X")
        c.add(b.move(c_.cushion("column_shroud", [((0, .022, -.004), .034, .032, 0), ((0, .032, -.006), .044, .040, 0), ((0, .180, -.014), .048, .044, 0), ((0, .245, -.016), .040, .036, 0)], m[mat], c_.seg(d, 14, 8)), along))
        if c.near:
            for s in (-1, 1):
                c.add(b.move(c_.tapered("stalk", [(s * .040, .060, 0, .006), (s * .105, .052, .012, .0045), (s * .150, .046, .019, .0065), (s * .172, .044, .022, .0055)], m["black"], 8), along))
            c.add(b.move(lathe("ignition", [(.014, 0), (.013, .010), (0, .011)], 12, m["satin"], "X", (-.054, .10, -.010)), along))
        parts = steering(self.wheel_at, self.column, wheel[2], m, d, style)
        c.add(parts, "steering_wheel")

    # --- what is on its face ------------------------------------------------------------------------------------------------------------------------------------
    def _vent(self, x, z, w, h, mat="black", vanes=4, deep=.010):
        out = [self.plate("vent", w, h, mat, deep, .003)]
        if self.c.near:
            out.append(b.move(box("vent_hole", (w * .90, .002, h * .80), (0, deep + .0006, 0), self.c.m["void"]), Matrix()))
            out += [b.stand(box("vane", (w * .88, .010, .0022), (0, 0, 0), self.c.m["satin"]), (0, deep + .004, -h * .32 + h * .64 * i / (vanes - 1)), (22, 0, 0)) for i in range(vanes)]
            out.append(box("vent_tab", (.007, .010, .012), (0, deep + .008, 0), self.c.m["satin"], .002, 1))
        self.put(out, x, z, -.002)

    def _round_vent(self, x, z, w, h, ring="satin"):
        n, m = c_.seg(self.c.detail, 24, 10), self.c.m
        out = [facing(b.stand(lathe("round_vent", [(w / 2, 0), (w / 2 * .97, .010), (w / 2 * .84, .010), (w / 2 * .80, -.004)], n, m[ring]), (0, 0, 0), (-90, 0, 0)), (0, 1, 0)), facing(b.stand(lathe("vent_hole", [(w / 2 * .81, -.002), (0, -.002)], n, m["void"]), (0, 0, 0), (-90, 0, 0)), (0, 1, 0))]
        if self.c.near:
            out += [b.stand(box("vane", (w * .78 * math.cos(math.asin(q * 1.6)), .008, .0022), (0, 0, 0), m["satin"]), (0, .002, w * .4 * q * 2), (18, 0, 0)) for q in (-.34, 0, .34)]
        self.put(out, x, z, .003)

    def _stack(self, x, z, w, h, mat="satin", thick=.012, edge=.006):
        self.put(self.plate("stack", w, h, mat, thick, edge), x, z, -.001)

    def _radio(self, x, z, w, h, out=.010):
        m = self.c.m
        parts = [self.plate("radio", w, h, "black", .010, .002)]
        if self.c.near:
            parts += [c_.lit(box("radio_window", (w * .46, .002, h * .34), (0, .0105, h * .18), m["screen"]), "dash")]
            parts += [b.stand(lathe("knob", [(.0115, 0), (.0105, .014), (0, .015)], 14, m["satin"]), (q * w * .40, .010, 0), (-90, 0, 0)) for q in (-1, 1)]
            parts += [box("button", (w * .075, .004, .007), (w * (-.20 + .10 * i), .011, -h * .24), m["satin"], .001, 1) for i in range(5)]
        self.put(parts, x, z, out)

    def _screen(self, x, z, w, h, out=.008, frame_mat="gloss", buttons=0):
        m = self.c.m
        parts = [self.plate("screen_frame", w + .022, h + .022, frame_mat, .010, .004), c_.lit(facing(b.grid("screen", [[(-w / 2, .0106, -h / 2), (w / 2, .0106, -h / 2)], [(-w / 2, .0106, h / 2), (w / 2, .0106, h / 2)]], m["screen"]), (0, 1, 0)), "dash")]
        if self.c.near:
            parts += [box("button", (.016, .004, .008), (-w * .40 + w * .8 * i / max(1, buttons - 1), .0115, -h / 2 - .018), m["satin"], .001, 1) for i in range(buttons)]
        self.put(parts, x, z, out)

    def _heater(self, x, z, w, h, out=.010, sliders=3):
        m = self.c.m
        parts = [self.plate("heater", w, h, "black", .008, .002)]
        if self.c.near:
            for i in range(sliders):
                q = h * (.30 - .60 * i / max(1, sliders - 1))
                parts += [box("slot", (w * .74, .001, .003), (0, .0085, q), m["void"]), box("slider", (.010, .012, .009), (w * (-.25 + .22 * i), .013, q), m["soft"], .002, 1)]
        self.put(parts, x, z, out)

    def _knobs(self, x, z, w, h, count=3, out=.010, mat="black"):
        m = self.c.m
        parts = [self.plate("heater", w, h, mat, .008, .003)]
        if self.c.near:
            r = min(h * .40, w / count * .36)
            for i in range(count):
                q = w * (-.5 + (i + .5) / count)
                parts += [b.stand(lathe("dial_knob", [(r, 0), (r * .96, .014), (r * .82, .018), (0, .018)], 20, m["satin"]), (q, .008, 0), (-90, 0, 0)), box("knob_mark", (.0025, .002, r * .5), (q, .0268, r * .5), m["ink"])]
        self.put(parts, x, z, out)

    def _drawer(self, x, z, w, h, out=.002, mat="black"):
        self.put(self.plate("ash_tray", w, h, mat, .010, .003), x, z, out)

    def _glove(self, x, z, w, h, out=-.004, mat="dash"):
        parts = [self.plate("glove_box", w, h, mat, .010, .007)]
        if self.c.near:
            parts.append(box("glove_catch", (.055, .008, .016), (0, .012, h * .36), self.c.m["satin"], .003, 1))
        self.put(parts, x, z, out)

    def _switch(self, x, z, w, h, count=1, gap=.028, out=0.0):
        if self.c.near:
            for i in range(count):
                self.put(box("switch", (w, .010, h), (0, .004, 0), self.c.m["black"], .003, 1), x + gap * i, z, out)

    def _bar(self, x, z, w, h, r=.0125):
        """A handle on the passenger's side to hang on to."""
        if not self.c.far:
            y = self.on(z)
            self.c.add(c_.rod("passenger_bar", [(x - w / 2, y - .004, z), (x - w / 2 + .010, y + h, z + .004), (x + w / 2 - .010, y + h, z + .004), (x + w / 2, y - .004, z)], r, self.c.m["vinyl"], c_.seg(self.c.detail, 8, 5), .025, 3 if self.c.near else 1))

    def _strip(self, x, z, w, h, mat="silver", out=.0, thick=.006):
        self.put(self.plate("dash_strip", w, h, mat, thick, .002), x, z, out)

    def _pod(self, x, z, w, h, mat="black", y=None, lean=8):
        """A screen or gauges standing on top of the dash."""
        m, y = self.c.m, y if y is not None else self.top[0] + .005
        parts = [box("pod", (w, .024, h), (0, 0, 0), m[mat], .006 if self.c.near else 0, 2 if self.c.near else 0), c_.lit(facing(b.grid("screen", [[(-w * .46, .0126, -h * .43), (w * .46, .0126, -h * .43)], [(-w * .46, .0126, h * .43), (w * .46, .0126, h * .43)]], m["screen"]), (0, 1, 0)), "dash")]
        at = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(lean), 4, "X")
        self.c.add([b.move(p, at) for p in parts])


def outward_arch(o, x0, foot, rows):
    """Face a hood's outside skin up and out, and the part that turns in under it down."""
    if sum((f.center.z - foot) * f.normal.z * f.area for f in o.data.polygons if f.index < len(o.data.polygons) // (rows - 1) * 2) < 0:
        turn_over(o)
    return o


def steering(at, tilt, r, m, detail, style="four"):
    """A steering wheel: "four" spokes as on the old ones, "three" with a fat modern boss and switches, or "two"."""
    if style == "four":
        return c_.steering_wheel(at, tilt, r, m, detail)
    near, n_, n, parts = detail == 0, c_.seg(detail, 8, 5, 3), c_.seg(detail, 48, 16, 8), []
    rim = [Vector((r * math.cos(2 * math.pi * i / n), 0, r * math.sin(2 * math.pi * i / n))) for i in range(n)]
    parts.append(sweep("rim", [(.0155 * math.cos(2 * math.pi * i / n_), .0140 * math.sin(2 * math.pi * i / n_)) for i in range(n_)], rim, m["vinyl"], closed=True, cut=8))
    if detail != 2:
        for a in (180, 0, 262, 278) if style == "three" else (200, 340):
            co, si = math.cos(math.radians(a)), math.sin(math.radians(a))
            parts.append(c_.tapered("spoke", [(co * r * .25, .020, si * r * .25, .017), (co * r * .6, .013, si * r * .6, .0135), (co * r, 0, si * r, .010)], m["satin" if near and a < 190 and style == "three" else "vinyl"], c_.seg(detail, 7, 4)))
        if near and style == "three":
            for s in (1, -1):
                parts.append(box("wheel_switch", (.050, .010, .032), (s * r * .55, -.004, .002), m["black"], .004, 1))
    w, h = (.072, .062) if style == "three" else (.085, .055)
    pad = b.shape([(-w * .72, -h, .030), (w * .72, -h, .030), (w, h * .2, .03), (w * .8, h, .030), (-w * .8, h, .030), (-w, h * .2, .03)], c_.seg(detail, 4, 2, 0))
    parts.append(b.panel("horn_pad", lambda u, v: (u, -.026 * (1 - min(1, abs(u / .09)) ** 2.4) * (1 - min(1, abs(v / .08)) ** 2.4) + .002, v), [(p[0], p[1]) for p in pad], m["vinyl"], roll=.008 if near else 0, turn=.045, steps=2 if near else 0, step=.05 if near else .2))
    face = Matrix.Translation(at) @ Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Rotation(math.radians(-tilt), 4, "X")
    return [b.move(p, face) for p in parts]


# --- seats and belts -------------------------------------------------------------------------------------------------------------------------------------------------
def showing(o):
    """A padded roll without its underside, which lies in the cushion it is stitched to."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.5], context="FACES")
    bm.to_mesh(o.data)
    bm.free()
    return o


def bucket(c, x, y, z, ground, wide=.25, tall=1.15, lean=15, rest=True, cloth="cloth", side="bolster", rolls=4, knob=True):
    """A front seat round a hip point, with stitched cloth rolls, bolsters, headrest, runners and its recliner."""
    m, d, near = c.m, c.detail, c.near
    q, out = c_.seg(d, 16, 8, 4), []
    top = z - .050
    if c.far:
        return c.add([box("seat", (2 * wide, .50, .15), (x, y - .02, top - .085), m[side]), b.stand(box("seat_back", (2 * wide - .02, .11, .60), (0, 0, .30), m[side]), (x, y + .20, top - .03), (-lean, 0, 0))])
    squab = [((x, y - .275, top - .080), wide - .045, .040, 0), ((x, y - .268, top - .066), wide - .012, .062, 0), ((x, y - .20, top - .058), wide, .070, 0), ((x, y + .05, top - .070), wide, .070, 0), ((x, y + .20, top - .080), wide - .012, .062, 0), ((x, y + .225, top - .080), wide - .06, .035, 0)]
    out.append(c_.cushion("squab", squab if near else [squab[i] for i in (0, 2, 5)], m[side], q))
    up = Matrix.Translation((x, y + .165, top - .060)) @ Matrix.Rotation(math.radians(-lean), 4, "X") @ UPRIGHT
    back = [((0, 0, 0), wide - .05, .035, 0), ((0, -.020, 0), wide - .012, .055, 0), ((0, -.14 * tall, 0), wide, .062, 0), ((0, -.40 * tall, 0), wide - .008, .055, 0), ((0, -.55 * tall, 0), wide - .026, .047, 0), ((0, -.588 * tall, 0), wide - .044, .040, 0), ((0, -.606 * tall, 0), wide - .075, .026, 0), ((0, -.614 * tall, 0), wide - .10, .012, 0)]
    out.append(b.move(c_.cushion("seat_back", back if near else [back[i] for i in (0, 2, 4, 7)], m[side], q), up))
    if near:
        long = .46 / rolls
        for i in range(rolls):
            yy, dz = y - .262 + long * (i + .5), -.012 * (i > rolls / 2)
            out.append(showing(c_.cushion("squab_roll", [((x, yy - long * .48, top + dz), wide - .085, .010, 0), ((x, yy - long * .39, top + .003 + dz), wide - .070, .016, 0), ((x, yy + long * .39, top + .001 + dz), wide - .070, .016, 0), ((x, yy + long * .48, top - .003 + dz), wide - .085, .010, 0)], m[cloth], 10)))
            at, step = (-.095 - .5 / rolls * i) * tall, .5 / rolls * tall
            out.append(b.move(showing(c_.cushion("back_roll", [((0, at + step * .42, .050 - .003 * i), wide - .095, .010, 0), ((0, at + step * .35, .053 - .003 * i), wide - .080, .016, 0), ((0, at - step * .35, .053 - .003 * i), wide - .080, .016, 0), ((0, at - step * .42, .050 - .003 * i), wide - .095, .010, 0)], m[cloth], 10)), up))
        for s in (-1, 1):
            out.append(c_.cushion("bolster", [((x + s * (wide - .035), y - .24, top - .012), .020, .018, 0), ((x + s * (wide - .036), y - .20, top - .006), .034, .032, 0), ((x + s * (wide - .036), y + .08, top - .010), .034, .034, 0), ((x + s * (wide - .035), y + .14, top - .016), .020, .020, 0)], m[side], 8))
            out.append(b.move(c_.cushion("back_bolster", [((s * (wide - .036), -.06, .048), .020, .020, 0), ((s * (wide - .038), -.12, .056), .034, .034, 0), ((s * (wide - .046), -.42 * tall, .048), .032, .030, 0), ((s * (wide - .052), -.48 * tall, .040), .018, .018, 0)], m[side], 8), up))
    if rest:
        t = tall / 1.15
        rows = [((0, -.708 * t, .012), .095, .028, 0), ((0, -.718 * t, .012), .126, .044, 0), ((0, -.813 * t, .010), .126, .044, 0), ((0, -.835 * t, .010), .114, .037, 0), ((0, -.848 * t, .010), .088, .022, 0)]
        out.append(b.move(c_.cushion("headrest", rows if near else [rows[i] for i in (0, 1, 4)], m[side], q), up))
        if near:
            out += [b.move(c_.rod("rest_post", [(s * .055, -.690 * t, .012), (s * .055, -.730 * t, .012)], .006, m["plated"], 6), up) for s in (-1, 1)]
    st = 1 if near else 0
    high = max(.03, top - .145 - ground)
    for s in (-.17, .17):
        out += [box("runner", (.034, .44, .028), (x + s, y - .02, ground + .020), m["satin"], .004, st), box("seat_leg", (.022, .36, high), (x + s, y - .02, ground + .02 + high / 2), m["black"], .004, st)]
    if near and knob:
        out.append(b.stand(lathe("recline_knob", [(.026, 0), (.024, .016), (0, .018)], 14, m["black"]), (x + math.copysign(wide - .004, x), y + .165, top - .055), (0, math.copysign(90, x), 0)))
    c.add(out)


def bench(c, y, z, parts, ground=None, tall=1.0, lean=14, rests=True, cloth="cloth", side="bolster", rolls=3):
    """A bench across the car, in pieces: parts [(middle x, half width, places), ...], places [(dx, half)] where somebody sits on it."""
    m, d, near = c.m, c.detail, c.near
    q, top = c_.seg(d, 18, 8), z - .050
    if c.far:
        w = max(abs(x) + h for x, h, *_ in parts)
        return c.add([box("bench", (2 * w, .48, .20), (0, y - .02, top - .10), m[side]), b.stand(box("bench_back", (2 * w, .10, .58 * tall), (0, 0, .29 * tall), m[side]), (0, y + .20, top - .04), (-lean, 0, 0))])
    for x, w, *more in parts:
        rows = [((x, y - .270, top - .075), w - .04, .040, 0), ((x, y - .262, top - .062), w - .010, .062, 0), ((x, y - .19, top - .055), w, .070, 0), ((x, y + .20, top - .078), w - .008, .062, 0), ((x, y + .225, top - .080), w - .05, .034, 0)]
        c.add(c_.cushion("bench", rows if near else [rows[i] for i in (0, 2, 4)], m[side], q))
        up = Matrix.Translation((x, y + .175, top - .060)) @ Matrix.Rotation(math.radians(-lean), 4, "X") @ UPRIGHT
        rows = [((0, 0, 0), w - .05, .032, 0), ((0, -.02, 0), w - .010, .052, 0), ((0, -.14 * tall, 0), w, .058, 0), ((0, -.42 * tall, 0), w - .004, .050, 0), ((0, -.52 * tall, 0), w - .022, .038, 0), ((0, -.545 * tall, 0), w - .06, .018, 0)]
        c.add(b.move(c_.cushion("bench_back", rows if near else [rows[i] for i in (0, 2, 4, 5)], m[side], q), up))
        if near:
            for dx, half in more[0] if more else ((0, w - .07),):
                for i in range(rolls):
                    yy, zz = y - .195 + .135 * i, top + .004 - .010 * i
                    c.add(showing(c_.cushion("bench_roll", [((x + dx, yy - .062, zz - .004), half - .016, .010, 0), ((x + dx, yy - .052, zz), half, .015, 0), ((x + dx, yy + .052, zz - .002), half, .015, 0), ((x + dx, yy + .062, zz - .006), half - .016, .010, 0)], m[cloth], 10)))
                    at = (-.105 - .145 * i) * tall
                    c.add(b.move(showing(c_.cushion("bench_back_roll", [((dx, at + .070 * tall, .046 - .003 * i), half - .016, .010, 0), ((dx, at + .060 * tall, .049 - .003 * i), half, .015, 0), ((dx, at - .060 * tall, .048 - .004 * i), half, .015, 0), ((dx, at - .070 * tall, .044 - .004 * i), half - .016, .010, 0)], m[cloth], 10)), up))
                if rests:
                    t = .545 * tall
                    c.add(b.move(c_.cushion("rear_headrest", [((dx, -t, .008), .085, .026, 0), ((dx, -t - .008, .008), .108, .038, 0), ((dx, -t - .080, .006), .106, .036, 0), ((dx, -t - .100, .006), .085, .022, 0)], m[side], 14), up))
        if ground is not None:
            high = top - .14 - ground
            c.add(box("bench_base", (2 * w - .10, .40, high), (x, y - .02, ground + high / 2), m["vinyl"], .01 if near else 0, 1 if near else 0))


def belts(c, places, ground):
    """Seat belts: each (y, top z, inside x at the top, inside x at the floor) gives one on each side, from its guide down to the reel."""
    if not c.near:
        return
    m, strap = c.m, [(-.0235, -.0008), (.0235, -.0008), (.0235, .0008), (-.0235, .0008)]
    for y, z0, x1, x0 in places:
        c.add(sweep("belt", strap, [Vector(p) for p in ((x1, y, z0), (x1 + .010, y - .004, z0 - .19), (x0, y - .006, ground + .34), (x0, y - .006, ground + .06))], m["belt"], cut=20), both=True)
        c.add([b.stand(box("belt_guide", (.016, .070, .034), (0, 0, 0), m["black"], .006, 1), (x1 + .008, y, z0 + .006)), box("belt_reel", (.050, .090, .090), (x0 + .008, y, ground + .075), m["black"], .010, 1)], both=True)


def buckle(c, x, y, z, ground):
    if c.near:
        m = c.m
        c.add([c_.rod("buckle_stalk", [(x - .005, y + .03, ground + .18), (x, y, z - .02)], .008, m["black"], 6), b.stand(box("buckle", (.032, .026, .058), (0, 0, 0), m["black"], .006, 1), (x, y - .002, z), (8, 0, 0)), b.stand(box("buckle_press", (.020, .004, .012), (0, -.014, .018), m["warn"]), (x, y - .002, z), (8, 0, 0))], both=True)


def levers(c, places, mat="vinyl"):
    """Gear sticks in their rubber boots: (x, y, z foot, length, knob radius[, lean back])."""
    if c.far:
        return
    m, n = c.m, c_.seg(c.detail, 12, 6)
    for x, y, z, long, r, *back in places:
        boot = [(.062, 0), (.058, .012), (.046, .020), (.048, .032), (.034, .042), (.035, .054), (.020, .066), (.010, .080)] if c.near else [(.062, 0), (.04, .03), (.010, .08)]
        tip = (x - .010, y + long * (back[0] if back else .28), z + long)
        c.add([lathe("lever_boot", boot, n, m[mat], "Z", (x, y, z)), c_.rod("lever", [(x, y, z + .06), (x, y + .015, z + long * .55), tip], .0062, m["satin"], 6, .05, 2), lathe("lever_knob", [(0, -r * 1.1), (r * .55, -r * 1.05), (r * .95, -r * .3), (r * .92, r * .45), (r * .55, r * .95), (0, r)], n, m["vinyl"], "Z", tip)])


def selector(c, x, y, z, high=.14):
    """An automatic's selector in its gate."""
    if c.far:
        return
    m, near = c.m, c.near
    c.add([box("gate", (.090, .190, .012), (x, y, z + .004), m["gloss"], .005 if near else 0, 1 if near else 0), c_.cushion("selector", [((x, y - .030, z + high), .018, .022, 0), ((x, y - .020, z + high), .024, .030, 0), ((x, y + .030, z + high + .004), .024, .028, 0), ((x, y + .042, z + high + .004), .016, .018, 0)], m["vinyl"], c_.seg(c.detail, 12, 6)), c_.rod("selector_stem", [(x, y, z), (x, y + .004, z + high)], .009, m["satin"], 7)])


def console(c, y0, y1, z0, z1, wide=.19, lid=True, cups=True, brake=None):
    """The box between the front seats, its padded lid, cup holders and a handbrake (x, y, z)."""
    if c.far:
        return
    m, near = c.m, c.near
    c.add(box("console", (wide, y1 - y0, z1 - z0), (0, (y0 + y1) / 2, (z0 + z1) / 2), m["vinyl"], .016 if near else 0, 2 if near else 0))
    if not near:
        return
    mid = y0 + (y1 - y0) * .45
    if lid:
        w = wide / 2
        c.add(c_.cushion("console_lid", [((0, mid, z1 + .012), w - .016, .010, 0), ((0, mid + .010, z1 + .014), w, .020, 0), ((0, y1 - .012, z1 + .014), w, .020, 0), ((0, y1, z1 + .012), w - .016, .010, 0)], m["bolster"], 12))
    if cups:
        for s in (-.5, .5):
            c.add([facing(lathe("cup_ring", [(.040, .002), (.036, .006), (.034, .002), (.034, -.002)], 18, m["satin"], "Z", (0, y0 + .13 + s * .09, z1)), (0, 0, 1)), facing(lathe("cup", [(.034, .001), (0, .001)], 18, m["void"], "Z", (0, y0 + .13 + s * .09, z1)), (0, 0, 1))])
    if brake:
        x, y, z = brake
        c.add([c_.rod("handbrake", [(x, y, z), (x, y - .19, z + .085)], .010, m["satin"], 8), c_.rod("handbrake_grip", [(x, y - .155, z + .070), (x, y - .275, z + .125)], .0145, m["vinyl"], 10)])


def pedals(c, x, y, z, clutch=True):
    """Accelerator, brake, a clutch if it has one, and the foot rest. x is the driver's middle."""
    if not c.near:
        return
    m = c.m
    for i, (dx, w, h, dz) in enumerate(((.115, .062, .055, .035), (.010, .075 if clutch else .120, .055, .035), (-.115, .046, .105, 0))):
        if i == 0 and not clutch:
            continue
        c.add([b.stand(box("pedal", (w, .012, h), (0, 0, 0), m["rubber"], .004, 1), (x + dx, y, z + dz), (-32 if i < 2 else -40, 0, 0)), c_.rod("pedal_arm", [(x + dx, y - .008, z + dz), (x + dx, y - .030, z + dz + .12), (x + dx, y - .10, z + dz + .235)], .008, m["black"], 6, .05, 2)])
    c.add(box("foot_rest", (.085, .012, .150), (x + .235, y - .020, z - .015), m["rubber"], .004, 1))

