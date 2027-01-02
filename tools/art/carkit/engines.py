"""Engines as you find them under a bonnet, and the bay round them. Each is put together from a few plain numbers, so every vehicle gets its own.

An engine stands with its crank on x = `x`, its middle at y and its sump's foot at z. Layouts: an inline row of cylinders, a V, or either under plastic covers.
The sizes are the blocks' published outlines where those are known; hoses, leads and brackets are placed to suit the bay and are not measured.
"""
import math

from factory import bodywork as b
from factory import carparts as c_
from factory.shapes import box, lathe, sweep
from mathutils import Matrix, Vector

from .car import facing, outward

FORWARD = (90, 0, 0)                                          # stands a turned part up so that it looks at the radiator


def engine(c, kind="inline", cylinders=6, y=-1.3, z=.50, x=0.0, long=None, high=.50, diesel=True, covers=False, turbo=1, intercooler=None, cover_mat="battery", block="cast", exhaust=1):
    """The engine and what is bolted to it. exhaust is the side the exhaust and turbo are on: 1 the car's left. Gives the places hoses join: front face y, rear face y, top z."""
    m, d, near = c.m, c.detail, c.near
    if c.far:
        return None
    n, st = c_.seg(d, 16, 8), 2 if near else 0
    vee = kind == "vee"
    row = cylinders // 2 if vee else cylinders
    long = long or row * (.118 if diesel else .108) + .10
    y0, y1, top = y - long / 2, y + long / 2, z + high
    add = c.add
    add([box("block", (.34 if vee else .235, long, high * .48), (x, y, z + high * .40), m[block], .014, st), box("sump", (.26, long * .88, high * .22), (x, y + .01, z + high * .11), m["frame"], .025, st)])
    banks = ((1, 32), (-1, 32)) if vee else ((0, 0),)
    for s, lean in banks:
        turn = Matrix.Translation((x + s * .155, y, z + high * .72)) @ Matrix.Rotation(math.radians(s * lean), 4, "Y")
        put = lambda o: add(b.move(o, turn))
        put(box("head", (.19, long * .97, high * .22), (0, 0, 0), m["cast"], .008, st))
        cap_ = [((0, -long * .475, .085), .055, .016, 0), ((0, -long * .46, .088), .082, .034, 0), ((0, long * .46, .088), .082, .034, 0), ((0, long * .475, .085), .055, .016, 0)]
        put(c_.cushion("rocker_cover", cap_, m["battery" if covers else "alloy"], c_.seg(d, 18, 10), 5))
        if near and not covers:
            for i in range(row + 1):
                put(box("cover_rib", (.150, .008, .006), (0, -long * .40 + long * .80 * i / row, .122), m["alloy"]))
            if not vee or s > 0:
                put(lathe("oil_cap", [(.030, 0), (.030, .014), (.024, .020), (0, .021)], 16, m["battery"], "Z", (0, -long * .36, .120)))
        if near and diesel and not covers:                   # a steel pipe to each injector
            for i in range(row):
                py = -long * .40 + long * .80 * (i + .5) / row
                side = -exhaust if not vee else -s
                put(c_.rod("injector_pipe", [(side * .060, py, .125), (side * .105, py + .02, .135), (side * .150, py * .4, .050)], .0042, m["plated"], 4, .03, 2))
    if vee:                                                   # the valley between the banks: intake and, on a diesel, its covers
        add(c_.cushion("intake", [((x, y0 + .03, top - .060), .10, .035, 0), ((x, y0 + .08, top - .045), .125, .055, 0), ((x, y1 - .08, top - .045), .125, .055, 0), ((x, y1 - .03, top - .060), .10, .035, 0)], m["alloy"], c_.seg(d, 16, 8), 4))
        for i in range(row):
            py = y0 + .09 + (long - .18) * (i + .5) / row
            for s in (1, -1):
                add(c_.rod("runner", [(x + s * .06, py, top - .03), (x + s * .15, py, top - .035), (x + s * .205, py, top - .075)], .021, m["alloy"], c_.seg(d, 8, 5), .04, 2 if near else 1))
    else:
        side = -exhaust
        add(c_.rod("plenum", [(x + side * .200, y0 + .07, top - .10), (x + side * .200, y1 - .07, top - .10)], .036, m["alloy"], c_.seg(d, 12, 7)))
        for i in range(row):
            py = y0 + .08 + (long - .16) * (i + .5) / row
            add(c_.rod("runner", [(x + side * .08, py, top - .11), (x + side * .14, py, top - .10), (x + side * .185, py, top - .10)], .020, m["alloy"], c_.seg(d, 8, 5), .03, 1))
    # the hot side
    sides = (1, -1) if vee else (exhaust,)
    for s in sides:
        ex = .27 if vee else .165
        for i in range(row if near else 2):
            py = y0 + .08 + (long - .16) * (i + .5) / (row if near else 2)
            add(c_.rod("header", [(x + s * (ex - .06), py, top - .165), (x + s * ex, py, top - .185), (x + s * (ex + .02), py + (y + .15 - py) * .35, top - .25)], .0185, m["exhaust"], c_.seg(d, 6, 4), .05, 2 if near else 1))
        add(c_.rod("collector", [(x + s * (ex + .02), y0 + .12, top - .25), (x + s * (ex + .025), y + .12, top - .26), (x + s * (ex - .02), y1 + .05, z + .18)], .032, m["exhaust"], c_.seg(d, 10, 6), .1, 3 if near else 1))
    if turbo:
        for s in (sides if turbo > 1 else sides[:1]):
            snail(c, (x + s * (.34 if vee else .27), y - .02 if vee else y0 + long * .42, top - .17), s)
    if covers:                                                # one or two plastic covers with a raised middle; the maker's name went there
        mat = m[cover_mat]
        w, h0 = (.33 if vee else .17), top + (.035 if vee else .090)
        rows = [((x, y0 + .02, h0 - .035), w * .86, .030, 0), ((x, y0 + .05, h0 - .012), w, .040, 0), ((x, y1 - .06, h0 - .006), w, .040, 0), ((x, y1 - .02, h0 - .030), w * .88, .030, 0)]
        add(c_.cushion("engine_cover", rows, mat, c_.seg(d, 20, 10), 7))
        if near:
            for s in ((-1, 1) if vee else (0,)):
                add(c_.cushion("cover_rise", [((x + s * w * .48, y0 + .07, h0 + .024), w * (.30 if vee else .62), .014, 0), ((x + s * w * .48, y0 + .10, h0 + .030), w * (.34 if vee else .68), .018, 0), ((x + s * w * .48, y1 - .11, h0 + .034), w * (.34 if vee else .68), .018, 0), ((x + s * w * .48, y1 - .08, h0 + .028), w * (.30 if vee else .62), .014, 0)], m["satin"], 14, 6))
            for i in range(5):
                add(box("cover_line", (w * 1.5, .006, .004), (x, y0 + .16 + .035 * i, h0 + (.040 if not vee else .036)), m["battery"]))
    front(c, x, y0, z, high, belt_side=-exhaust)
    if intercooler:                                           # over the engine, under the bonnet's scoop: (y, z, width, length)
        iy, iz, iw, il = intercooler
        add(box("intercooler", (iw, il, .070), (x, iy, iz), m["core"], .004, 1 if near else 0))
        for s in (1, -1):
            add(c_.cushion("intercooler_tank", [((x + s * (iw / 2 + .030), iy - il / 2 + .01, iz), .030, .030, 0), ((x + s * (iw / 2 + .034), iy - il / 2 + .03, iz), .036, .042, 0), ((x + s * (iw / 2 + .034), iy + il / 2 - .03, iz), .036, .042, 0), ((x + s * (iw / 2 + .030), iy + il / 2 - .01, iz), .030, .030, 0)], m["alloy"], c_.seg(d, 14, 8), 4))
        if near:
            for i in range(12):
                add(box("fin", (iw * .97, .0035, .004), (x, iy - il * .45 + il * .90 * i / 11, iz + .037), m["alloy"]))
    return SimpleEngine(y0, y1, top, x)


class SimpleEngine:
    """Where an engine's ends and top came out."""

    def __init__(self, y0, y1, top, x):
        self.y0, self.y1, self.top, self.x = y0, y1, top, x


def snail(c, at, side):
    """A turbocharger: two scrolls on one shaft, the hot one rusty and the cold one bright, and its actuator."""
    m, d = c.m, c.detail
    n = c_.seg(d, 18, 9)
    x, y, z = at
    roll = [(0, -.030), (.030, -.030), (.062, -.022), (.070, 0), (.062, .022), (.034, .030), (.030, .046), (0, .046)]
    for dy, mat, turn in ((.062, "exhaust", -90), (-.062, "alloy", 90)):
        c.add(b.stand(lathe("turbo", roll, n, m[mat]), (x, y + dy, z), (turn, 0, 0)))
    c.add(b.stand(lathe("turbo_core", [(.030, -.045), (.030, .045)], c_.seg(d, 12, 7), m["cast"]), (x, y, z), (90, 0, 0)))
    if c.near:
        c.add([c_.rod("actuator_rod", [(x + side * .03, y - .05, z + .085), (x + side * .03, y + .07, z + .055)], .004, m["plated"], 5), b.stand(lathe("actuator", [(0, 0), (.028, .004), (.030, .020), (.024, .038), (0, .040)], 12, m["plated"]), (x + side * .03, y - .05, z + .085), (90, 0, 0))])


def front(c, x, y0, z, high, belt_side=-1):
    """Pulleys, belt, alternator, air conditioner and the fan."""
    m, d, near = c.m, c.detail, c.near
    n = c_.seg(d, 18, 9)
    put = lambda name, prof, px, pz, py, mat="frame": c.add(b.stand(lathe(name, prof, n, m[mat]), (px, py, pz), FORWARD))
    crank, pump = z + high * .28, z + high * .62
    put("crank_pulley", [(0, 0), (.082, 0), (.082, .010), (.072, .016), (.082, .022), (.082, .034), (0, .034)], x, crank, y0 + .002)
    put("water_pump", [(0, 0), (.055, 0), (.055, .055), (.062, .060), (.054, .066), (.062, .072), (0, .072)], x, pump, y0 + .002)
    s = belt_side
    put("alternator", [(0, 0), (.058, .004), (.066, .020), (.066, .100), (.056, .118), (.020, .120), (0, .120)], x + s * .205, z + high * .62, y0 + .140, "alloy")
    put("compressor", [(0, 0), (.060, .004), (.064, .024), (.064, .110), (.040, .130), (0, .130)], x + s * .190, z + high * .28, y0 + .150, "alloy")
    if not near:
        return
    a, q = (x + s * .205, z + high * .62), (x + s * .190, z + high * .28)
    belt = [(x - s * .020, crank - .080), (q[0], q[1] - .062), (q[0] + s * .060, q[1]), (a[0] + s * .046, a[1]), (a[0], a[1] + .050), (x + s * .010, pump + .062), (x - s * .055, pump + .020), (x - s * .080, crank)]
    c.add(sweep("fan_belt", [(-.005, -.009), (.005, -.009), (.005, .009), (-.005, .009)], [Vector((px, y0 - .022, pz)) for px, pz in belt], m["hose"], closed=True))
    for i in range(7):
        turn = 2 * math.pi * i / 7
        c.add(b.move(box("fan_blade", (.056, .004, .135), (0, 0, .125), m["battery"], .002, 1), Matrix.Translation((x, y0 - .100, pump)) @ Matrix.Rotation(turn, 4, "Y") @ Matrix.Rotation(.5, 4, "Z")))
    put("fan_hub", [(0, 0), (.065, .004), (.065, .034), (0, .044)], x, pump, y0 - .076, "alloy")


def bay(c, edge, y_nose, y_wall, hub, axle_y, arch, e, tub=.47, z_low=.60, booster=-.40, batteries=1, airbox=1, washer=-1, radiator=(.66, .42), wall_half=None, cowl=None):
    """All that stands round the engine: radiator and its panel, firewall, inner guards, batteries, air cleaner, brakes, bottles and hoses.

    edge     places along the top of the guard from the nose back, where the bonnet shuts; the inner guard hangs from it
    y_nose   where the radiator's panel stands; y_wall the firewall. arch how far the wheel's tub reaches from `hub` at axle_y. tub how far out the tubs start
    e        what engine() gave back. batteries, airbox, washer and booster say which side each is on: 1 the car's left
    """
    if c.far:
        return
    m, near, h, d = c.m, c.near, c.h, c.detail
    st = 1 if near else 0
    line = sorted(c.at(p)[:] for p in c.fine(edge))
    line.sort(key=lambda p: p[1])
    line = [p for p in line if y_nose - .02 <= p[1] <= y_wall + .01] if near else line[::3] + line[-1:]
    shelf = lambda y: max(z_low + .22, hub + math.sqrt(max(0, arch ** 2 - (y - axle_y) ** 2)))
    rows = []
    for x, y, z in line:
        s = min(shelf(y), z - .10)
        rows.append([(x + .010, y, z - .016), (x - .036, y, z - .020), (x - .050, y, s), (tub, y, s), (tub - .008, y, z_low)])
    c.add(facing(b.grid("inner_guard", rows, m["paint_dark"], smooth=35), (-.5, 0, .5)), both=True)
    wide = wall_half or min(p[0] for p in line) - .03
    ends = line[-1][0] - .004                                # as wide as the guards are apart where it meets them
    roof = lambda x, y: h.top(x, y)[2] - .030
    xs = [ends * i / 4 for i in range(-4, 5)] if near else (-ends, 0, ends)
    over = [(y_wall, .09), (y_wall + .02, .065), (y_wall + .07, .060)]
    if cowl and cowl > y_wall + .07:                         # a gutter carries the rain to the fixed panel in front of the windscreen
        over += [(cowl - .012, .060), (cowl + .004, .010), (cowl + .030, .006)]
    c.add(facing(b.grid("firewall", [[(x, y_wall, z_low - .04) for x in xs]] + [[(x, y, roof(x, y) - drop) for x in xs] for y, drop in over], m["paint_dark"], smooth=40), (0, -1, .3)))
    # the panel the bonnet shuts on, and the walls beside the radiator
    tops = lambda x, y: h.top(x, y)[2] - .034
    face = lambda x: y_nose
    half = [wide * i / 5 for i in range(-5, 6)] if near else (-wide, 0, wide)
    lock = [[(x, face(x) + back, tops(x, max(face(x) + .03, y_nose + .02)) - drop) for x in half] for back, drop in ((0, .060), (0, .004), (.030, 0), (.085, 0), (.089, .040))]
    c.add(facing(b.grid("lock_platform", lock, m["paint_dark"], smooth=40), (0, 0, 1)))
    rx, rz = radiator
    top = tops(0, y_nose + .03) - .012
    ry = y_nose + .065
    for s in (1, -1):
        c.add(facing(b.grid("radiator_wall", [[(s * rx / 2, y_nose + .006, z_low - .05), (s * wide, y_nose + .006, z_low - .05)], [(s * rx / 2, y_nose + .006, top), (s * wide, y_nose + .006, top)]], m["paint_dark"]), (0, 1, 0)))
    zc = top - .035 - rz / 2
    c.add([box("radiator", (rx, .050, rz), (0, ry, zc), m["core"], .003, st), box("top_tank", (rx + .02, .064, .056), (0, ry, zc + rz / 2), m["battery"], .012, 2 * st), box("bottom_tank", (rx + .02, .064, .050), (0, ry, zc - rz / 2), m["battery"], .012, 2 * st)])
    if near:
        for i in range(14):
            c.add(box("fin", (rx * .98, .003, .006), (0, ry + .027, zc - rz * .45 + rz * .90 * i / 13), m["alloy"]))
        fz = (e.top - .19) if e else zc
        ring = [[(.225 * math.cos(a), q, fz + .225 * math.sin(a)) for a in (2 * math.pi * i / 24 for i in range(24))] for q in (ry + .12, ry + .19)]
        square = [[(max(-rx * .47, min(rx * .47, .5 * math.cos(a))), ry + .034, zc + max(-rz * .44, min(rz * .44, .4 * math.sin(a)))) for a in (2 * math.pi * i / 24 for i in range(24))]]
        c.add(outward(b.grid("shroud", square + ring, m["battery"], around=True, smooth=50), 0, ry + .08, fz))
        c.add(lathe("radiator_cap", [(.030, 0), (.030, .010), (.020, .014), (0, .015)], 14, m["plated"], "Z", (.17, ry, zc + rz / 2 + .028)))
    if e:
        c.add(c_.rod("top_hose", [(-.22, ry + .02, zc + rz / 2), (-.20, ry + .12, zc + rz / 2 + .010), (e.x - .07, e.y0 - .06, e.top - .04), (e.x, e.y0 + .02, e.top - .07)], .023, m["hose"], c_.seg(d, 10, 6), .07, 4 if near else 1))
        c.add(c_.rod("bottom_hose", [(.24, ry + .02, zc - rz / 2 + .01), (.22, ry + .12, zc - rz / 2), (e.x + .08, e.y0 - .05, e.top - .32), (e.x + .05, e.y0, e.top - .24)], .023, m["hose"], c_.seg(d, 8, 6), .07, 3 if near else 1))
    floor = lambda y: shelf(y) + .012
    side_x = lambda y: next((p[0] for p in line if p[1] >= y), line[-1][0])
    for i, s in enumerate((1, -1)[:batteries] if batteries != -1 else (-1,)):
        battery(c, s * (side_x(y_nose + .22) - .17), y_nose + .215, tops(0, y_nose + .2) - .235)
    if airbox:                                                # the air cleaner: a box with a clipped lid, and its snout to the guard
        ay, ax = y_wall - .30, airbox * (side_x(y_wall - .30) - .17)
        az = tops(ax, ay) - .20
        c.add([box("air_box", (.235, .300, .145), (ax, ay, az), m["battery"], .018, 2 * st), box("air_lid", (.245, .310, .060), (ax, ay, az + .110), m["battery"], .020, 2 * st)])
        if near:
            c.add([box("air_clip", (.012, .030, .046), (ax - airbox * .124, ay + q, az + .080), m["plated"], .002, 1) for q in (-.09, .09)])
            if e:
                c.add(c_.rod("intake_pipe", [(ax - airbox * .10, ay - .05, az + .115), (ax - airbox * .20, ay - .12, az + .12), (e.x + airbox * .20, e.y0 + .22, e.top + .010)], .034, m["battery"], 12, .08, 3))
    if booster:
        c.add(b.stand(lathe("booster", [(0, 0), (.100, 0), (.122, .020), (.126, .045), (.122, .062), (.105, .085), (.050, .100), (0, .100)] if near else [(0, 0), (.125, .03), (.10, .09), (0, .1)], c_.seg(d, 20, 12), m["battery"]), (booster, y_wall - .012, tops(booster, y_wall) - .185), FORWARD))
    if near:
        bz = tops(booster or -.4, y_wall) - .185
        bx = booster or -.4
        c.add([c_.rod("master", [(bx, y_wall - .11, bz), (bx, y_wall - .27, bz)], .021, m["cast"], 10), box("reservoir", (.052, .110, .050), (bx, y_wall - .17, bz + .045), m["bottle"], .010, 2), lathe("reservoir_cap", [(.022, 0), (.022, .014), (0, .016)], 12, m["battery"], "Z", (bx, y_wall - .17, bz + .070))])
        wy, wx = y_nose + .42, washer * (side_x(y_nose + .42) - .13)
        wz = tops(wx, wy) - .16
        c.add([box("washer_bottle", (.120, .190, .190), (wx, wy, wz), m["bottle"], .020, 2), lathe("washer_cap", [(.024, 0), (.024, .014), (0, .016)], 12, m["battery"], "Z", (wx, wy + .04, wz + .096))])
        fx, fy = -washer * (side_x(y_wall - .62) - .12), y_wall - .62
        fz_ = tops(fx, fy) - .060
        c.add([box("fuse_box", (.105, .190, .055), (fx, fy, fz_), m["battery"], .008, 2), box("overflow", (.090, .110, .150), (washer * (side_x(y_wall - .5) - .12), y_wall - .50, tops(0, y_wall - .5) - .17), m["bottle"], .014, 2)])
        c.add(box("bonnet_latch", (.090, .050, .030), (0, y_nose + .055, top + .020), m["plated"], .004, 1))
        if e:
            c.add([c_.rod("heater_hose", [(e.x + q, e.y1 - .02, e.top - .03), (e.x + q + .05, e.y1 + .06, e.top), (e.x + q + .08, y_wall - .004, e.top)], .010, m["hose"], 7, .04, 3) for q in (.04, .08)])
            c.add(c_.rod("loom", [(fx, fy + .10, fz_), (fx * .8, y_wall - .10, fz_ + .01), (e.x, y_wall - .05, e.top + .02), (e.x + .05, e.y1 - .05, e.top + .02)], .012, m["hose"], 6, .08, 3))
        # the stay lies along the front, on its clip
        c.add(c_.rod("stay", [(-wide * .86, y_nose + .070, top + .020), (wide * .05, y_nose + .072, top + .020)], .0042, m["plated"], 6))


def battery(c, x, y, z):
    """A battery across the car on its tray, with its lid, posts, clamps and leads."""
    m, near = c.m, c.near
    c.add(box("battery", (.265, .172, .185), (x, y, z), m["battery"], .006, 1 if near else 0))
    if not near:
        return
    c.add([box("battery_tray", (.290, .190, .014), (x, y, z - .10), m["frame"], .004, 1), box("battery_lid", (.269, .176, .018), (x, y, z + .098), m["battery"], .004, 1), box("battery_strap", (.020, .184, .010), (x, y, z + .112), m["frame"], .002, 1)])
    for dx, mat in ((-.095, "warn"), (.095, "hose")):
        c.add([lathe("terminal", [(.010, 0), (.009, .018), (0, .018)], 8, m["plated"], "Z", (x + dx, y + .045, z + .106)), box("clamp", (.036, .030, .016), (x + dx, y + .045, z + .117), m[mat], .003, 1)])
        c.add(c_.rod("cable", [(x + dx, y + .045, z + .118), (x + dx * .8, y + .110, z + .116), (x + dx * .5, y + .170, z + .05), (x * .55, y + .26, z - .05)], .0065, m[mat], 6, .05, 2))

