"""The white steel wheel a 1989 Nissan Patrol (GQ) ST came with, on a 31-inch all-terrain tyre.

The disc, its eight windows, the studs and the tall black cap are measured from a photograph of the real wheel (`gq-st-rear`, seen through the camera solved for it,
design/art/measured/). Its lip stands 92 mm out from the middle of the wheel by that measurement; a 7 inch rim's stands about 100 mm out and is the nearest size made,
so the rim is 7 inches. The disc's edge sits 55 mm inside the lip and its middle 19 mm further in. Fits are within about 8 mm.
The tyre is a 31x10.50R15. The real one measures 772 mm across through the same camera, which is what makers list for the size (30.2 to 30.8 inches, whatever the name
says); its fine shoulder ribs start 327 mm out. It is about 15 mm narrower on a 7 inch rim than on the 8.5 inch one tyre makers measure it on; they list
13.5 to 19 thirty-seconds of tread for this size (16 here). A 15 inch rim seats the tyre at 381 mm. Six studs on a 139.7 mm circle. The tread pattern and the tyre's name
are our own. The real cap carries the maker's name; ours is left plain until there is a licence.

It turns about X with its outside face at +X.
"""
import math

import factory as k
from factory import bodywork as b

R, HALF = 0.386, 0.125                             # tyre: radius, half its width
SEAT, RIM = 0.1905, 0.0889                         # where the tyre sits, and half the rim's width
DEEP = 0.0127                                      # 16/32 inch of tread
PITCH = 58                                         # how many times the tread repeats round the tyre
WINDOWS, STUDS, CIRCLE = 8, 6, 0.1397 / 2
WALL = [(.1995, .0875), (.2078, .0960), (.2250, .1085), (.2580, .1205), (.2900, HALF), (.3100, .1232), (.3275, .1190), (.3450, .1120), (.3620, .1020)]      # sidewall: radius, then distance out
CROWN = b.through([(0, R), (.040, .3850), (.074, .3805), (.090, .3735), (.1035, .3605)])                      # the tread's surface: distance across, then radius
SUNK = b.through([(0, DEEP), (.074, .0115), (.091, .0060), (.1020, .0012)])                                   # how deep its grooves are there
GROOVES, ZIG, OPEN = (.0185, .0560), .0046, .0028    # the zigzag grooves: distance across, how far they swing, and half their width
RIBS = (.3285, .3630)                              # the band of fine ribs round each shoulder
DISC = b.through([(0, .0255), (.078, .0255), (.095, .0275), (.120, .0350), (.140, .0405), (.155, .0437), (.165, .0445)])
EDGE, HUB, FACE = .1650, .0255, .0785              # the disc's edge, where the nuts sit, and the front of the cap


def out_at(r):
    return b.through(WALL)(r)


def carcass(rubber, detail):
    """The walls of the tyre, and the floor of its tread. In the game's nearest version `tread` closes the top instead."""
    seg = {"hi": 160, 0: 64, 1: 36, 2: 16}[detail]
    wall = {"hi": WALL, 0: [WALL[i] for i in (0, 2, 3, 4, 6, 8)], 1: [WALL[i] for i in (0, 3, 4, 6, 8)], 2: [WALL[i] for i in (0, 4, 8)]}[detail]
    if detail == "hi":                                       # a fine raised line where the ribs start, and another inside it
        wall = [q for r, x in wall for q in ([(r, x)] if r not in (.3100, .3275) else [(r - .0016, out_at(r - .0016)), (r - .0008, out_at(r) + .0008), (r + .0008, out_at(r) + .0008), (r + .0016, out_at(r + .0016))])]
    floor = lambda x: CROWN(x) - (SUNK(x) + .0002 if detail == "hi" else .0012)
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
    """Where the middle of groove `g` is, `t` repeats round: it swings from side to side, the outer grooves against the inner ones."""
    swing = ZIG * (4 * abs(t - math.floor(t) - .5) - 1)
    return GROOVES[g] + (swing if g == 0 else -swing)


def lug(edges, t0, t1, rubber, drop=0.0, steps=0):
    """One slice of a tread block, from `t0` to `t1` repeats round. `edges(t)` gives the places across where its top bends."""
    bm = k.bmesh.new()
    n = PITCH
    tops = [[bm.verts.new(round_to(x, t / n, CROWN(abs(x)) - drop * min(1, SUNK(abs(x)) / DEEP))) for x in edges(t)] for t in (t0, t1)]
    feet = [[bm.verts.new(round_to(x, t / n, CROWN(abs(x)) - SUNK(abs(x)) - .002)) for x in edges(t)] for t in (t0, t1)]
    m = len(tops[0])
    for i in range(m - 1):
        bm.faces.new((tops[0][i], tops[0][i + 1], tops[1][i + 1], tops[1][i]))
        for row in (0, 1):
            bm.faces.new((tops[row][i], tops[row][i + 1], feet[row][i + 1], feet[row][i]))
    for i in (0, m - 1):
        bm.faces.new((tops[0][i], tops[1][i], feet[1][i], feet[0][i]))
    if steps:
        bm.normal_update()
        k.bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6]
        k.bmesh.ops.bevel(bm, geom=rim, offset=.0009, segments=steps, profile=0.5, affect="EDGES", clamp_overlap=True)
    return k.mesh.solid("lug", bm, rubber)


def tread(rubber, detail):
    """Five rows of blocks between four zigzag grooves, and the fine ribs round the shoulders. The game's nearest version keeps the grooves; the cuts across the
    blocks come from the detailed version's picture."""
    if detail in (1, 2):
        return []
    if detail == 0:
        bm, rings = k.bmesh.new(), []
        for s in range(PITCH * 2):
            t = s / 2
            half = [(out_at(.3570) + .0007, .3570), (.0985, CROWN(.0985) + .0006), (.083, CROWN(.083))]      # its edge laps the wall by a few millimetres
            for g in (1, 0):
                x = zig(g, t)
                half += [(x + OPEN, CROWN(x + OPEN)), (x, CROWN(x) - .8 * SUNK(x)), (x - OPEN, CROWN(x - OPEN))]
            rings.append([bm.verts.new(round_to(x, t / PITCH, r)) for x, r in half + [(-x, r) for x, r in half[::-1]]])
        for i, a in enumerate(rings):
            c = rings[(i + 1) % len(rings)]
            for j in range(len(a) - 1):
                bm.faces.new((a[j], a[j + 1], c[j + 1], c[j]))
            if i % round(len(rings) / 8) == 0:
                for j in range(len(a) - 1):
                    bm.edges.get((a[j], a[j + 1])).seam = True
        o = k.mesh.solid("tread", bm, rubber)
        if sum(p.normal.dot(k.Vector((0, p.center.y, p.center.z))) for p in o.data.polygons) < 0:
            o.data.flip_normals()
        return [k.uv.hold(o, lambda e, p: True)]
    rows = [lambda t: (-zig(0, t) + OPEN, zig(0, t) - OPEN)]
    for side in (1, -1):
        rows += [lambda t, side=side: tuple(side * x for x in (zig(0, t) + OPEN, zig(1, t) - OPEN)), lambda t, side=side: tuple(side * x for x in (zig(1, t) + OPEN, .074, .083, .092, .1010))]
    parts, gap, slit = [], .045, .013                        # shares of a repeat: the cuts between blocks and the fine slits within them
    for q, edges in enumerate(rows):
        start = 0 if q in (0, 2, 4) else .5                   # cut each row at its widest, so its blocks are waisted
        marks = (0, .25, .5, .75, 1)
        for a, c in zip(marks, marks[1:]):
            one = lug(edges, start + a + (gap if a == 0 else slit), start + c - (gap if c == 1 else slit), rubber, 0, 2)
            parts.append(one)
        parts.append(lug(edges, start + gap + .02, start + 1 - gap - .02, rubber, .0065))          # the floor of the slits
    turn = [k.Matrix.Rotation(-2 * math.pi * i / PITCH, 4, "X") for i in range(PITCH)]
    parts = [k.copies(k.join(parts, "tread"), turn, "tread")]
    for side in (1, -1):                                     # four fine ribs to each repeat, down over the shoulder
        bm = k.bmesh.new()
        for i in range(PITCH * 4):
            mid, wide = i / (PITCH * 4), .31 / (PITCH * 4)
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
            coats = [(None, .0010, white), (-.065 * tall, .0016, rubber)] if tall > .024 else [(None, .0010, rubber)]
            for inset, stand, mat in coats:
                o = k.words(text, tall, (0, 0, 0), 0.004, mat, 1.16 if tall > .024 else 1.10, bold=inset or 0)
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
    well = [(.1868, .0690), (.1715, .0555), (.1668, .0430)] if detail != 2 else [(.1690, .0400)]
    rear = [(.1668, -.0250), (.1850, -.0450), (.1870, -.0889)] if detail != 2 else [(.1870, -.0889)]
    whole = front + well + rear + [(r, -x) for r, x in front[::-1]][1:]
    o = k.lathe("rim", whole, seg, paint, "X", smooth=60, cuts=(len(front) - 1, len(front) + 1, len(front) + len(well) + 1), splits=4)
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
    cap = [(.0578, HUB - .0010), (.0578, HUB + .0030), (.0568, HUB + .0045), (.0560, FACE - .0070), (.0540, FACE - .0020), (.0500, FACE), (.0376, FACE), (.0368, FACE - .0012), (0, FACE - .0004)]
    cap = cap if hi else [cap[i] for i in (0, 3, 5, 8)] if detail == 0 else [cap[i] for i in (0, 4, 8)]
    parts.append(k.lathe("cap", cap, {"hi": 96, 0: 28, 1: 12}[detail], m["cap"], "X", smooth=45, cuts=(1,) if detail == 0 else ()))
    if hi:                                                   # the fine bright ring round the plain disc in the cap's face
        parts.append(k.lathe("cap_ring", [(.0375, FACE - .0012), (.0373, FACE + .0002), (.0360, FACE + .0002), (.0358, FACE - .0012)], 96, m["ring"], "X", smooth=45))
    return parts


def tyre_rubber():
    """Red dust packed between the blocks and lying on the walls, and the tops of the blocks scrubbed black by the road."""
    s = k.Surface("tyre")
    s.base = s.mix(s.step(s.noise(0.10, 6, seed=1), 0.3, 0.75), k.colour("#232324"), k.colour("#333332"))
    s.rough, s.height = s.blend(s.noise(0.02, 5, seed=2), 0.78, 0.94), s.math("MULTIPLY", s.noise(0.0025, 4, seed=3), 0.5)
    clean, dull = s.base, s.rough
    s.weather(amount=0.11, rolling=True)
    flat = s.node("VectorMath", operation="MULTIPLY")
    s.put(s.where, flat.inputs[0])
    flat.inputs[1].default_value = (0, 1, 1)
    out = s.node("VectorMath", operation="LENGTH")
    s.put(flat.outputs[0], out.inputs[0])
    scrubbed = s.math("MULTIPLY", s.step(out.outputs["Value"], R - .0120, R - .0040), s.blend(s.step(s.noise(0.05, 5, seed=11), 0.3, 0.7), 0.70, 0.94))
    s.base, s.rough = s.mix(scrubbed, s.base, clean), s.blend(scrubbed, s.rough, dull)
    return s.done(0.0012, 0.0002)


def build(detail):
    m = {"rubber": tyre_rubber(), "paint": k.painted("wheel_paint", "#DEDBD2", 0.34, 0.35, dust=0.22, rolling=True),
         "nut": k.painted("nut", "#4B4743", 0.48, 0.55, dust=0.14, fade=0.1, rolling=True, soil="#B08A6C"), "ring": k.plated("ring", rolling=True), "cap": k.painted("cap", "#26272A", 0.46, 0.0, dust=0.12, fade=0.1, rolling=True, soil="#B08A6C"),
         "white": k.painted("white", "#DCDAD2", 0.75, 0.0, dust=0.5, fade=0.1, rolling=True)}
    parts = [carcass(m["rubber"], detail), *tread(m["rubber"], detail), rim(m["paint"], detail), *disc(m, detail)]
    if detail == "hi":
        parts += lettering(m["rubber"], m["white"])
    return k.join(parts, "touring_wheel")


def collision():
    return [k.collision.lying("tyre", R, HALF * 2, (0, 0, 0), axis="X", sides=16)]


TEXTURES = [1024, 512, 128]
RECORD = {
    "id": "touring_wheel", "class": "wheel", "size_m": [0.250, 0.772, 0.772], "origin": "centre",
    "references": ["gq-st-rear", "tyre-31-listings", "wheel-15x8-listing"], "sizes_from": "Measured from the photograph gq-st-rear through its solved camera: disc edge 330 mm across and 55 mm inside the lip, eight windows 45 degrees apart from 93 to 150 mm out, cap 115 mm across standing to 21 mm inside the lip; within about 8 mm. Rim width 7 inches is the nearest size made to the measured lip. Tyre 772 mm across and its shoulder ribs from 327 mm out, by the same camera; it is a 31x10.50R15, which makers list at 30.2 to 30.8 inches; tread depth, stud circle and centre hole are from sellers' listings as quoted in search results",
    "licence": "own work",
    "notes": "The white steel wheel of a 1989 Nissan Patrol (GQ) ST with a 31x10.50R15 all-terrain. Turns about X, outside face at +X. The cap's lettering is left off until licensed. Tread pattern and tyre name are our own."}
