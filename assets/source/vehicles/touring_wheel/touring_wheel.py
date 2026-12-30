"""The white steel wheel a 1989 Nissan Patrol (GQ) ST came with, on a 31-inch all-terrain tyre.

The disc, its eight windows, the studs and the tall black cap are measured from a photograph of the real wheel (`gq-st-rear`, seen through the camera solved for it,
design/art/measured/). Its lip stands 92 mm out from the middle of the wheel by that measurement; a 7 inch rim's stands about 100 mm out and is the nearest size made,
so the rim is 7 inches. The disc's edge sits 55 mm inside the lip and its middle 19 mm further in. Fits are within about 8 mm.
The tyre is a 31x10.50R15. The real one measures 772 mm across through the same camera, which is what makers list for the size (30.2 to 30.8 inches, whatever the name
says); its fine shoulder ribs start 327 mm out. It is about 15 mm narrower on a 7 inch rim than on the 8.5 inch one tyre makers measure it on; they list
13.5 to 19 thirty-seconds of tread for this size (16 here). A 15 inch rim seats the tyre at 381 mm. Six studs on a 139.7 mm circle. The tread is measured
from the turned front wheel in `gq-st-front`, to about 2 mm; the tyre's name is our own. The real cap and tyre carry their makers' names; ours do not until there is a licence.

It turns about X with its outside face at +X.
"""
import math

import factory as k
from factory import bodywork as b

R, HALF = 0.386, 0.125                             # tyre: radius, half its width
SEAT, RIM = 0.1905, 0.0889                         # where the tyre sits, and half the rim's width
DEEP = 0.0127                                      # 16/32 inch of tread
PITCH, SHARE = 60, 12                              # how many times the tread repeats round the tyre, and how many equal pieces of it use one patch of the picture
WINDOWS, STUDS, CIRCLE = 8, 6, 0.1397 / 2
WALL = [(.1995, .0875), (.2078, .0960), (.2250, .1085), (.2580, .1205), (.2900, HALF), (.3100, .1232), (.3275, .1190), (.3450, .1120), (.3620, .1020)]      # sidewall: radius, then distance out
CROWN_AT = [(0, R), (.040, .3850), (.074, .3805), (.090, .3735), (.1035, .3605)]
CROWN = b.through(CROWN_AT)                        # the tread's surface: distance across, then radius
SUNK = b.through([(0, DEEP), (.074, .0115), (.091, .0060), (.1020, .0012)])                                   # how deep its grooves are there
# The tread, read off the photograph of the front of the car (st1) once the turned front wheel's place was solved from 22 corners of its blocks, to 1.8 mm.
# Across: metres from the middle. Round: shares of a repeat, counted down the front of the tyre.
GROOVES = ((-.0476, .33), (0, .10), (.0476, .85))      # the zigzag grooves: where across, and where round each swings furthest left
ZIG, OPEN = .0026, .0047                               # how far they swing, and half their width
ROWS = ((-.0776, .02), (-.0238, .78), (.0238, .545), (.0760, .235))      # the rows of blocks: the middle of each, and where its cut starts at the left
FINE = 2.6                                             # how much more of the picture the tread gets than the rest, now that it only needs a twelfth
SLIT = .0018                                           # the thin slits, wider than the real ones (about 1 mm) or they would vanish between two dots of the picture
SEEN = .0072                                           # how deep the detailed version's grooves are: the bake looks 8 mm in and no further, and paints a deeper cut as if it were not there
FLOOR = .72                                            # how much of a zigzag groove's width is its flat floor: they are square-cut, so from outside you see mostly floor (st1)
EDGE_OUT = .1010                                       # the shoulder blocks' outer edge
RIBS, RIB_AT = (.3285, .3630), .26                 # the band of fine ribs round each shoulder, four to a repeat, and where they start: the cuts across the tread run out into the thin gaps between them (st1)
DISC = b.through([(0, .0255), (.078, .0255), (.095, .0275), (.120, .0350), (.140, .0405), (.155, .0437), (.165, .0445)])
STEP = .0672                                       # how far out the rim steps down from the tyre's seat to its well: a crease that holds dirt, 33 mm in from the lip
EDGE, HUB, FACE = .1642, .0255, .0785              # the disc's edge, where the nuts sit, and the front of the cap


def out_at(r):
    return b.through(WALL)(r)


def carcass(rubber, detail):
    """The walls of the tyre, and the floor of its tread. In the game's nearest version `tread` closes the top instead."""
    seg = {"hi": 160, 0: 64, 1: 36, 2: 16}[detail]
    wall = {"hi": WALL, 0: [WALL[i] for i in (0, 2, 3, 4, 6, 8)], 1: [WALL[i] for i in (0, 3, 4, 6, 8)], 2: [WALL[i] for i in (0, 4, 8)]}[detail]
    if detail == "hi":                                       # a fine raised line where the ribs start, and another inside it
        wall = [q for r, x in wall for q in ([(r, x)] if r not in (.3100, .3275) else [(r - .0016, out_at(r - .0016)), (r - .0008, out_at(r) + .0008), (r + .0008, out_at(r) + .0008), (r + .0016, out_at(r + .0016))])]
    floor = lambda x: CROWN(x) - (min(SUNK(x) + .0002, SEEN) if detail == "hi" else .0012)
    top = [(floor(x), x) for x in ((.1010, .094, .086, .074, .055, .030, 0) if detail == "hi" else () if detail == 0 else (.086, .045) if detail == 1 else (.07,))]
    half = wall + top
    if detail == 0:
        parts = []
        for side in (1, -1):
            o = k.lathe("carcass", [(r, side * x) for r, x in half[::side]], seg, rubber, "X", smooth=50, splits=4)
            parts.append(flip_out(o, side))
        o = k.join(parts, "carcass")
    else:
        o = k.lathe("carcass", half + [(r, -x) for r, x in half[::-1] if x], seg, rubber, "X", smooth=50, cuts=(len(wall) - 1, len(half) + len([q for q in top if q[1]])), splits=4)
    if detail == "hi":
        k.uv.fine(o, 0.35, lambda c, n: abs(c.x) < 0.10)      # the floor of the tread is nearly all under the blocks
    return k.uv.fine(o, 0.55, lambda c, n: c.x < -0.10)       # and the inside wall is only seen from underneath


def round_to(x, turn, r):
    """A point on the tyre: distance across, share of a turn, radius."""
    return x, r * math.sin(2 * math.pi * turn), r * math.cos(2 * math.pi * turn)


def zig(g, t):
    """Where the middle of groove `g` is, `t` repeats round: it swings from side to side."""
    at, left = GROOVES[g]
    share = (t - left) % 1.0
    return at + ZIG * (4 * min(share, 1 - share) - 1)


def on_tread(u, v):
    """The tread's skin, seen from outside: `u` across, `v` metres round, up the front of the tyre."""
    return round_to(u, v / (2 * math.pi * R), CROWN(abs(u)))


def slit(run, wide):
    """A thin cut in from a block's edge along `run`, which starts at the edge: out along one side of it and back along the other."""
    ways = [k.Vector(d) - k.Vector(a) for a, d in zip(run, run[1:])]
    ways = [k.Vector((-w.y, w.x)).normalized() for w in ways]
    side = [ways[0]] + [(p + q) / (1 + p.dot(q)) for p, q in zip(ways, ways[1:])] + [ways[-1]]
    left, right = ([tuple(k.Vector(p) + n * (s * wide / 2)) for p, n in zip(run, side)] for s in (-1, 1))      # in this order, or the outline crosses itself and the slit is filled in
    return left + right[::-1]


def block(q):
    """The outline of one block of row `q`: a stepped cut above and below it, waisted sides, and four thin slits in from the sides, two of them hooked."""
    long, (c, start) = 2 * math.pi * R / PITCH, ROWS[q]
    left = lambda t: -EDGE_OUT if q == 0 else zig(q - 1, start + t) + OPEN
    right = lambda t: EDGE_OUT if q == 3 else zig(q, start + t) - OPEN
    turns = lambda g, a, d: sorted(t for t in (GROOVES[g][1] - start + j / 2 for j in range(-3, 6)) if a + .04 < t < d - .04)      # where that side's groove changes direction
    down = [("s", .676, [(c + .0082, .676), (c + .0047, .795)]), ("s", .963, [(c + .0096, .963)])]
    up = [("s", .705, [(c - .0087, .705), (c - .0040, .583)]), ("s", .405, [(c - .0095, .405)])]
    top = [(left(.035), .035), (c - .0067, .035), (c + .0033, .263), (c + .0090, .33), (right(.33), .33)]
    foot = [(right(1.20), 1.20), (c + .0034, 1.19), (c - .0047, 1.03), (c - .0067, .87), (c - .0085, .965), (left(.965), .965)]
    flat = lambda run: [(x, -t * long) for x, t in run]

    def edge(where, side, cuts, backward):
        steps = sorted([("p", t, None) for t in where if all(abs(t - s[1]) > .03 for s in cuts)] + cuts, key=lambda s: s[1], reverse=backward)
        out = []
        for kind, t, run in steps:
            out += flat([(side(t), t)]) if kind == "p" else slit(flat([(side(t), t), *run]), SLIT)
        return out
    line = flat(top) + edge(turns(q, .33, 1.20) if q < 3 else [], right, down, False) + flat(foot) + edge(turns(q - 1, .035, .965) if q else [], left, up, True)
    return [k.Vector((x, v - start * long)) for x, v in line][::-1]


def tread(rubber, detail):
    """Four rows of blocks between three zigzag grooves, and the fine ribs round the shoulders. The game's nearest version keeps the grooves; the cuts across the
    blocks come from the detailed version's picture."""
    if detail in (1, 2):
        return []
    if detail == 0:
        bm, rings = k.bmesh.new(), []
        for s in range(PITCH * 2):
            line = [(-out_at(.3570) - .0007, .3570)] + [(x, CROWN(abs(x)) + lift) for x, lift in ((-.0985, .0006), (-.083, 0))]      # its edge laps the wall by a few millimetres
            line = [(x, r, .1) for x, r in line]
            for g, (_, left) in enumerate(GROOVES):          # each groove has its corners where it turns, or it would come out straight
                x = zig(g, s / 2 + left % .5)
                line += [(x + w * OPEN, CROWN(abs(x + w * OPEN)) - deep * SUNK(abs(x)), left % .5) for w, deep in ((-1, 0), (-FLOOR, .8), (FLOOR, .8), (1, 0))]
            line += [(x, CROWN(abs(x)) + lift, .35) for x, lift in ((.083, 0), (.0985, .0006))] + [(out_at(.3570) + .0007, .3570, .35)]
            rings.append([bm.verts.new(round_to(x, -(s / 2 + t) / PITCH, r)) for x, r, t in line])
        for i, a in enumerate(rings):
            c = rings[(i + 1) % len(rings)]
            for j in range(len(a) - 1):
                bm.faces.new((a[j], a[j + 1], c[j + 1], c[j]))
        k.bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="FIXED")      # every piece cut the same way
        o = k.mesh.solid("tread", bm, rubber)
        if sum(p.normal.dot(k.Vector((0, p.center.y, p.center.z))) for p in o.data.polygons) < 0:
            o.data.flip_normals()
        def piece(c, n):
            """Which piece of the tread this is, and the turn back to the first."""
            i = int(-math.atan2(c.y, c.z) / (2 * math.pi) % 1.0 * SHARE)
            return i, k.Matrix.Rotation(-2 * math.pi * i / SHARE, 4, "X")
        return [k.uv.twins(k.uv.fine(k.uv.hold(o, lambda e, p: True), FINE), piece)]
    parts = [b.panel("tread", on_tread, block(q), rubber, step=.007, roll=.0008, turn=.0125, steps=2) for q in range(4)]
    turn = [k.Matrix.Rotation(-2 * math.pi * i / PITCH, 4, "X") for i in range(PITCH)]
    parts = [k.copies(k.join(parts, "tread"), turn, "tread")]
    for side in (1, -1):                                     # four fine ribs to each repeat, down over the shoulder
        bm = k.bmesh.new()
        for i in range(PITCH * 4):
            mid, wide = (i + RIB_AT) / (PITCH * 4), .41 / (PITCH * 4)
            line = [RIBS[0] + (RIBS[1] - RIBS[0]) * j / 4 for j in range(5)]
            up = [[bm.verts.new(round_to(side * (out_at(r) + (.0013 if 0 < j < 4 else .0005)), mid + w, r + (.0010 if j else 0))) for w in (-wide, wide)] for j, r in enumerate(line)]
            down = [[bm.verts.new(round_to(side * (out_at(r) - .002), mid + w * 1.2, r)) for w in (-wide, wide)] for r in line]
            for j in range(4):
                bm.faces.new((up[j][0], up[j][1], up[j + 1][1], up[j + 1][0]))
                for w in (0, 1):
                    bm.faces.new((up[j][w], up[j + 1][w], down[j + 1][w], down[j][w]))
            for j in (0, 4):
                bm.faces.new((up[j][0], up[j][1], down[j][1], down[j][0]))
        parts.append(k.mesh.solid("rib", bm, rubber))
    return parts


def flip_out(o, side):
    """Open shells have no inside, so make sure these ones look away from the wheel."""
    wrong = sum(p.normal.x * side * p.area for p in o.data.polygons) < 0
    if wrong:
        o.data.flip_normals()
    return o


def lettering(rubber, white):
    """Raised lettering on both sides, baked into the sidewall, the big name with a white outline. The name is ours."""
    parts = []
    for text, middle, tall in (("SCRUBCUTTER", 0, .030), ("31x10.50R15LT", 180, .019), ("ALL TERRAIN", 90, .026), ("LOAD RANGE C  TUBELESS", 270, .010)):
        for side in (1, -1):
            r0 = 0.250 if tall > .012 else .232
            coats = [(.095 * tall, .0010, white), (-.004 * tall, .0016, rubber)] if tall > .024 else [(None, .0010, rubber)]      # a broad white line round a black letter (st2)
            for inset, stand, mat in coats:
                o = k.words(text, tall, (0, 0, 0), 0.004, mat, 1.30 if tall > .024 else 1.10, bold=inset or 0)
                bm = k.bmesh.new()
                bm.from_mesh(o.data)
                for _ in range(2):
                    k.bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .012], cuts=1)
                for v in bm.verts:
                    a, r = v.co.x / r0 + math.radians(middle), r0 + v.co.z
                    v.co = (side * (out_at(r) + stand - (v.co.y + .002)), side * r * math.sin(a), r * math.cos(a))
                bm.to_mesh(o.data)
                bm.free()
                parts.append(o)
    return parts


def rim(paint, detail):
    """The rolled barrel, seen from both sides, and its two lips."""
    seg = {"hi": 160, 0: 64, 1: 36, 2: 16}[detail]
    lip = [(.1965, .0889), (.2045, .0925), (.2070, .0960), (.2072, .0985), (.2055, .1002), (.2022, .0998), (.1960, .0950), (.1885, .0889)]
    front = {"hi": lip, 0: lip, 1: [lip[i] for i in (0, 2, 4, 7)], 2: [lip[i] for i in (0, 3, 7)]}[detail]
    well = {"hi": [(.1868, .0800), (.1849, .0700), (.1843, STEP + .0008), (.1834, STEP), (.1800, .0652), (.1745, .0614), (.1705, .0560), (.1684, .0500), (.1674, .0430)],
            0: [(.1868, .0800), (.1843, STEP), (.1770, .0632), (.1700, .0550), (.1674, .0430)], 1: [(.1843, STEP), (.1674, .0430)], 2: [(.1690, .0400)]}[detail]
    rear = [(.1668, -.0250), (.1850, -.0450), (.1870, -.0889)] if detail != 2 else [(.1870, -.0889)]
    whole = front + well + rear + [(r, -x) for r, x in front[::-1]][1:]
    step = next((i for i, (r, x) in enumerate(whole) if abs(x - STEP) < 1e-6), len(front))
    o = k.lathe("rim", whole, seg, paint, "X", smooth=60, cuts=(len(front) - 1, step, len(front) + len(well) + 1), splits=4)
    if sum(p.normal.dot(p.center.normalized()) * p.area for p in o.data.polygons if abs(p.center.x) < .05) > 0:
        o.data.flip_normals()                                # we look at the inside of the barrel, never the side the tyre covers
    return k.uv.fine(o, 0.5, lambda c, n: c.x < 0.02)


def disc(m, detail):
    """The pressed centre with its eight windows, the nuts, the tall push-on cap and the tyre valve."""
    hi, steps = detail == "hi", {"hi": 7, 0: 3, 1: 1, 2: 0}[detail]
    skin = lambda u, v: (DISC(math.hypot(u, v)), u, v)
    n = {"hi": 120, 0: 48, 1: 24, 2: 12}[detail]
    edge = [(EDGE * math.cos(2 * math.pi * i / n), EDGE * math.sin(2 * math.pi * i / n)) for i in range(n)]
    holes = []
    if detail != 2:
        for i in range(WINDOWS):                             # a rounded triangle, its point towards the hub
            a = 2 * math.pi * (i + 0.5) / WINDOWS
            pol = lambda r, d: (r * math.cos(a + d), r * math.sin(a + d))
            corners = [(*pol(.0885, 0), .010), (*pol(.1475, -.255), .010), (*pol(.1550, 0), .070), (*pol(.1475, .255), .010)]
            holes.append(b.shape(corners, steps))
    spread = {"hi": .012, 0: .030, 1: .060, 2: .12}[detail]
    parts = [b.panel("disc", skin, edge, m["paint"], holes, spread, roll=.0025 if detail in ("hi", 0) else 0, turn=.007, back=.007, steps={"hi": 3, 0: 1}.get(detail, 0))]      # it has a back: you see it from under the car
    if detail == 2:
        return parts
    if detail != 1:
        for i in range(STUDS):
            a = 2 * math.pi * i / STUDS
            y, z, w = CIRCLE * math.cos(a), CIRCLE * math.sin(a), .0115
            hexa = [(w * math.cos(math.pi / 3 * j + a), w * math.sin(math.pi / 3 * j + a)) for j in range(6)]
            rows = [(0, 1.12), (.0030, 1.12), (.0045, 1.0), (.0200, 1.0), (.0240, .80), (.0265, .42)] if hi else [(0, 1.08), (.0200, 1.0), (.0255, .55)]
            bm = k.bmesh.new()
            rings = [[bm.verts.new((HUB + x, y + p * f, z + q * f)) for p, q in hexa] for x, f in rows]
            for u, v in zip(rings, rings[1:]):
                for j in range(6):
                    bm.faces.new((u[j], u[(j + 1) % 6], v[(j + 1) % 6], v[j]))
            bm.faces.new(rings[-1])
            if hi:
                k.round_edges(bm, .0008, 2)
            parts.append(k.mesh.solid("nut", bm, m["nut"], 30))
        a, r = math.radians(-118), .1790                     # the valve, poking out of the barrel beside the disc
        parts.append(k.lathe("valve", [(.0060, .0520), (.0058, .0600), (.0042, .0680), (.0042, .0850), (0, .0862)], 16 if hi else 8, m["cap"], "X", (0, r * math.cos(a), r * math.sin(a)), smooth=45))
    if detail != 1:                                          # the brake behind it, which fills its windows with dark, and the dirty seam all round the disc's edge
        parts.append(k.lathe("seam", [(.1690, .0405), (.1615, .0400)], {"hi": 120, 0: 48}[detail], m["drum"], "X", smooth=45))
        parts.append(k.lathe("drum", [(.0700, .0060), (.1550, .0040), (.1610, -.0040), (.1610, -.0300), (0, -.0300)], {"hi": 96, 0: 32}[detail], m["drum"], "X", smooth=45))
    cap = [(.0578, HUB - .0010), (.0578, HUB + .0030), (.0568, HUB + .0045), (.0560, FACE - .0070), (.0540, FACE - .0020), (.0500, FACE), (.0376, FACE), (.0368, FACE - .0012), (0, FACE - .0004)]
    cap = cap if hi else [cap[i] for i in (0, 3, 5, 8)] if detail == 0 else [cap[i] for i in (0, 4, 8)]
    parts.append(k.lathe("cap", cap, {"hi": 96, 0: 28, 1: 12}[detail], m["cap"], "X", smooth=45, cuts=(1,) if detail == 0 else ()))
    if hi:                                                   # the fine bright ring round the plain disc in the cap's face
        parts.append(k.lathe("cap_ring", [(.0375, FACE - .0012), (.0373, FACE + .0002), (.0360, FACE + .0002), (.0358, FACE - .0012)], 96, m["ring"], "X", smooth=45))
    return parts


def tyre_rubber():
    """A little grey road dust packed between the blocks, and the tops of the blocks scrubbed clean by the road, as on the car in the photographs."""
    s = k.Surface("tyre")
    s.base = s.mix(s.step(s.noise(0.10, 6, seed=1), 0.3, 0.75), k.colour("#3B3B3B"), k.colour("#4B4A49"))
    s.rough, s.height = s.blend(s.noise(0.02, 5, seed=2), 0.78, 0.94), s.math("MULTIPLY", s.noise(0.0025, 4, seed=3), 0.5)
    clean, dull = s.base, s.rough
    s.weather("#8E877C", amount=0.05, rolling=True)
    flat = s.node("VectorMath", operation="MULTIPLY")
    s.put(s.where, flat.inputs[0])
    flat.inputs[1].default_value = (0, 1, 1)
    out = s.node("VectorMath", operation="LENGTH")
    s.put(flat.outputs[0], out.inputs[0])
    scrubbed = s.math("MULTIPLY", s.step(out.outputs["Value"], R - .0120, R - .0040), s.blend(s.step(s.noise(0.05, 5, seed=11), 0.3, 0.7), 0.70, 0.94))
    s.base, s.rough = s.mix(scrubbed, s.base, clean), s.blend(scrubbed, s.rough, dull)
    xyz = s.node("SeparateXYZ")
    s.put(s.where, xyz.inputs[0])
    # dry dust lies on the floors of the three zigzag grooves, paler than the blocks;
    # the cuts across the blocks and their thin slits are black, all the way down: too narrow for the road to dust or the sun to reach (st1)
    across, free = s.math("ABSOLUTE", xyz.outputs[0], clamp=False), lambda op, a, c: s.math(op, a, c, clamp=False)
    top = R
    for (x0, r0), (x1, r1) in zip(CROWN_AT, CROWN_AT[1:]):   # how high the tread's surface is here
        top = free("SUBTRACT", top, free("MULTIPLY", s.math("DIVIDE", free("SUBTRACT", across, x0), x1 - x0), r0 - r1))
    down = free("SUBTRACT", top, out.outputs["Value"])
    floor = s.math("MULTIPLY", s.step(down, .0050, .0064), s.step(s.math("ABSOLUTE", xyz.outputs[0], clamp=False), .066, .060))
    s.base = s.mix(s.math("MULTIPLY", floor, s.blend(s.step(s.noise(0.03, 5, seed=13), 0.3, 0.7), 0.30, 0.62)), s.base, k.colour("#6E6A62"))
    beside = 0.0                                             # but not the zigzag grooves
    for at, _ in GROOVES:
        beside = s.math("MAXIMUM", beside, s.step(free("ABSOLUTE", free("SUBTRACT", xyz.outputs[0], at), 0), OPEN + ZIG + .0012, OPEN + ZIG))
    s.base = s.mix(s.math("MULTIPLY", s.step(down, .0012, .0026), s.math("MULTIPLY", s.math("SUBTRACT", 1.0, beside), s.step(across, .1005, .0990))), s.base, k.colour("#212122"))
    # and so are the gaps between the fine ribs round each shoulder (st1, st2). No surface is really blacker than this: the rest of the dark is baked shade
    turn = free("MULTIPLY", free("ARCTAN2", xyz.outputs[1], xyz.outputs[2]), PITCH * 4 / (2 * math.pi))
    off = free("PINGPONG", free("ADD", turn, PITCH * 4 - RIB_AT), .5)      # 0 along the middle of a rib, .5 half way to the next
    band = s.math("MULTIPLY", s.step(out.outputs["Value"], RIBS[0] + .0005, RIBS[0] + .0025), s.step(across, EDGE_OUT + .0002, EDGE_OUT + .0010))
    s.base = s.mix(s.math("MULTIPLY", s.math("MULTIPLY", s.step(off, .39, .43), band), .8), s.base, k.colour("#212122"))
    return s.done(0.0012, 0.0002)


def rim_paint(spread=True):
    """The wheel's white, with the brown that years of brake dust and rain leave: a thin line in the rim's step and a stain each side of it, more under the lip, and a few rust freckles (st2)."""
    s = k.Surface("rim_paint" if spread else "wheel_paint")
    s.base = s.mix(s.step(s.noise(0.30, 5, seed=1), 0.25, 0.8), k.colour("#E0D3CB"), k.colour("#D6CAC2"))
    s.rough = s.blend(s.noise(0.05, 5, seed=2), 0.34, 0.52)
    s.height = s.math("MULTIPLY", s.noise(0.006, 4), 0.35)
    xyz = s.node("SeparateXYZ")
    s.put(s.where, xyz.inputs[0])
    patchy = s.step(s.noise(0.045, 5, seed=31), 0.30, 0.72)
    if spread:
        near = lambda at, wide: s.step(s.math("ABSOLUTE", s.math("SUBTRACT", xyz.outputs[0], at, clamp=False), clamp=False), wide, 0.0)
        stain = s.math("MULTIPLY", near(STEP + .0035, .0105), s.blend(patchy, 0.22, 0.62))
        under = s.math("MULTIPLY", near(.0955, .0050), s.blend(patchy, 0.12, 0.70))
        line = s.math("MULTIPLY", near(STEP, .0021), s.blend(patchy, 0.45, 0.85))
        s.base = s.mix(s.math("MAXIMUM", stain, under), s.base, k.colour("#8A7362"))
        s.base = s.mix(line, s.base, k.colour("#4A382B"))
    freckles = s.math("MULTIPLY", s.step(s.noise(0.0045, 2, seed=41), 0.735, 0.775), s.step(s.noise(0.05, 3, seed=42), 0.45, 0.62))
    s.base = s.mix(s.math("MULTIPLY", freckles, 0.8), s.base, k.colour("#6A4630"))
    return s.weather("#8A7362", 0.16, 0.5, rolling=True, patchy=0.6).done(0.0010, 0.00018)


def build(detail):
    m = {"rubber": tyre_rubber(), "paint": rim_paint(False), "rim": rim_paint(), "drum": k.painted("drum", "#262322", 0.8, 0.0, dust=0.10, fade=0.0, rolling=True, soil="#6E5A4A"),
         "nut": k.painted("nut", "#4B4743", 0.48, 0.55, dust=0.14, fade=0.1, rolling=True, soil="#B08A6C"), "ring": k.plated("ring", rolling=True), "cap": k.painted("cap", "#3E3D3B", 0.56, 0.0, dust=0.12, fade=0.1, rolling=True, soil="#B08A6C"),
         "white": k.painted("white", "#E6E4DD", 0.75, 0.0, dust=0.22, fade=0.1, rolling=True)}
    parts = [carcass(m["rubber"], detail), *tread(m["rubber"], detail), rim(m["rim"], detail), *disc(m, detail)]
    if detail == "hi":
        parts += lettering(m["rubber"], m["white"])
    return k.join(parts, "touring_wheel")


def collision():
    return [k.collision.lying("tyre", R, HALF * 2, (0, 0, 0), axis="X", sides=16)]


TEXTURES = [1024, 512, 128]
RECORD = {
    "id": "touring_wheel", "class": "wheel", "uv": "repeats", "size_m": [0.250, 0.772, 0.772], "origin": "centre",
    "references": ["gq-st-rear", "gq-st-front", "tyre-31-listings", "wheel-15x8-listing"], "sizes_from": "Measured from the photograph gq-st-rear through its solved camera: disc edge 330 mm across and 55 mm inside the lip, eight windows 45 degrees apart from 93 to 150 mm out, cap 115 mm across standing to 21 mm inside the lip; within about 8 mm. Rim width 7 inches is the nearest size made to the measured lip. Tyre 772 mm across and its shoulder ribs from 327 mm out, by the same camera; it is a 31x10.50R15, which makers list at 30.2 to 30.8 inches; tread depth, stud circle and centre hole are from sellers' listings as quoted in search results",
    "licence": "own work",
    "notes": "The white steel wheel of a 1989 Nissan Patrol (GQ) ST with a 31x10.50R15 all-terrain. Turns about X, outside face at +X. The cap's lettering is left off until licensed. The tread is measured from the turned front wheel in gq-st-front, to about 2 mm; the tyre's name is our own."}
