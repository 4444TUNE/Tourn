"""A 31-inch all-terrain tyre on a white pressed-steel 15 x 8 wheel, the usual fit on an early-90s touring wagon.

Sizes: the tyre is 31x10.50R15, which is 788 mm across and 267 mm wide by its own name; tyre makers list 13.5 to 19 thirty-seconds of tread for this size (16 here) and an
8.5 inch measuring rim. A 15 inch rim seats the tyre at 381 mm. Six studs on a 139.7 mm circle is the pattern these wagons shared. The disc, its ten slots, the
tread pattern and the tyre's name are our own.

It turns about X with its outside face at +X.
"""
import math

import factory as k
from factory import bodywork as b

R, HALF = 0.394, 0.1335                            # tyre: radius, half its width
SEAT, RIM = 0.1905, 0.1016                         # where the tyre sits, and half the rim's width
DEEP = 0.0127                                      # 16/32 inch of tread
PITCH = 40                                         # tread blocks round the tyre in each row
SLOTS, STUDS, CIRCLE = 10, 6, 0.1397 / 2
WALL = [(.1990, .1000), (.2060, .1075), (.2250, .1200), (.2620, .1310), (.3000, HALF), (.3300, .1312), (.3540, .1255), (.3700, .1185)]      # sidewall: radius, then distance out
DISC = b.through([(0, .006), (.088, .006), (.106, .015), (.128, .0345), (.149, .0365), (.162, .0285), (.1685, .018)])


def out_at(r):
    return b.through(WALL)(r)


def carcass(rubber, detail):
    seg = {"hi": 160, 0: 64, 1: 36, 2: 16}[detail]
    wall = {"hi": WALL, 0: WALL, 1: [WALL[i] for i in (0, 2, 4, 6)], 2: [WALL[i] for i in (0, 4)]}[detail]
    base = R - DEEP if detail in ("hi", 0) else R - 0.0025
    if detail in ("hi", 0):
        wall = wall + [(.3795, .1100)]
        tread = [(base - .0008, .100), (base, .055), (base, 0)]
    else:
        tread = [(base - .003, .113), (base, .05)] if detail == 1 else [(base - .002, .112)]
    half = wall + tread
    whole = half + [(r, -x) for r, x in half[::-1] if x]
    o = k.lathe("carcass", whole, seg, rubber, "X", smooth=50, cuts=(len(wall) - 1, len(whole) - len(wall)), splits=4)
    if detail in ("hi", 0):
        k.uv.fine(o, 0.35, lambda c, n: abs(c.x) < 0.10)      # the floor of the tread is nearly all under the blocks
    return k.uv.fine(o, 0.55, lambda c, n: c.x < -0.10)       # and the inside wall is only seen from underneath


def lug(quad, low, high, rubber, edge=0.0, steps=0):
    """One tread block. quad is four (degrees round, distance across) corners; it stands from radius `low` to `high` and leans in a little."""
    c = [sum(q[i] for q in quad) / 4 for i in (0, 1)]
    put = lambda q, r, f: (c[1] + (q[1] - c[1]) * f, r * math.sin(math.radians(c[0] + (q[0] - c[0]) * f)), r * math.cos(math.radians(c[0] + (q[0] - c[0]) * f)))
    drop = lambda q: high - 0.0032 * (abs(q[1]) / 0.11) ** 2.4
    bm = k.bmesh.new()
    top, foot = [bm.verts.new(put(q, drop(q), .955)) for q in quad], [bm.verts.new(put(q, low, 1.0)) for q in quad]
    bm.faces.new(top)
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((top[j], top[i], foot[i], foot[j]))
    if steps:
        bm.normal_update()
        ring = [e for e in bm.edges if e.verts[0] in top or e.verts[1] in top]
        k.bmesh.ops.bevel(bm, geom=ring, offset=edge, segments=steps, profile=0.5, affect="EDGES", clamp_overlap=True)
    return k.mesh.solid("lug", bm, rubber)


def tread(rubber, detail):
    """Five rows: a notched centre rib, two rows of angled blocks, and shoulder blocks that carry on down the sidewall."""
    if detail in (1, 2):
        return []
    hi, low, step = detail == "hi", R - DEEP - 0.002, 360 / PITCH
    rows = [((-.0135, .0135), 0.0, 0.10, .80), ((.0205, .0530), 0.5, -.22, .74), ((-.0530, -.0205), 0.5, .22, .74), ((.0605, .1130), 0.0, .10, .66), ((-.1130, -.0605), 0.0, -.10, .66)]
    parts = []
    for (x0, x1), start, skew, fill in rows:
        cuts = 3 if hi else 1
        for s in range(cuts + (1 if hi else 0)):             # the detailed version is sliced by sipes, 1.2 mm wide and 6 mm deep
            floor = s == cuts
            a0, a1 = (-fill / 2, fill / 2) if floor else (-fill / 2 + fill * s / cuts, -fill / 2 + fill * (s + 1) / cuts)
            slit = (0.10 / step) if hi else 0
            quad = [((a0 + slit * (0 < s < cuts) - skew / 2) * step, x0), ((a1 - slit * (s < cuts - 1) - skew / 2) * step, x0), ((a1 - slit * (s < cuts - 1) + skew / 2) * step, x1), ((a0 + slit * (0 < s < cuts) + skew / 2) * step, x1)]
            one = lug(quad, low, R - 0.006 * floor, rubber, 0.0012, 2 if hi and not floor else 0)
            turn = [k.Matrix.Rotation(-math.radians(step * (i + start + (0.09 if i % 3 == 1 else 0))), 4, "X") for i in range(PITCH)]
            row = k.copies(one, turn, "tread")
            parts.append(row if hi else k.uv.hold(row, lambda e, p: all(math.hypot(q.y, q.z) > R - 0.006 for q in p)))
    for side in (-1, 1):                                     # biters down the sidewall, every second shoulder block
        w = lambda r: side * (max(out_at(min(r, .372)), .1165) + 0.0045)
        n = PITCH // 2
        bm = k.bmesh.new()
        for i in range(n):
            t = math.radians(step * (2 * i + 0.05 + (0.09 if 2 * i % 3 == 1 else 0)))
            pt = lambda a, r, x: bm.verts.new((x, r * math.sin(t + a), r * math.cos(t + a)))
            a, rs = 0.050, (.3380, .3560, .3880)
            front = [[pt(s * a * f, r, w(r) - side * dip) for s in (-1, 1)] for r, f, dip in zip(rs, (.75, 1, 1), (.0035, 0, .002))]
            back = [[pt(s * a * f * 1.12, r, side * (out_at(r) - .004)) for s in (-1, 1)] for r, f in zip(rs, (.80, 1, 1))]
            quads = [(front[0][0], front[0][1], front[1][1], front[1][0]), (front[1][0], front[1][1], front[2][1], front[2][0]), (back[0][0], back[0][1], front[0][1], front[0][0])]
            for j in (0, 1):
                quads += [(back[j][0], front[j][0], front[j + 1][0], back[j + 1][0]), (front[j][1], back[j][1], back[j + 1][1], front[j + 1][1])]
            for q in quads:
                bm.faces.new(q if side > 0 else q[::-1])
        o = k.mesh.solid("biter", bm, rubber)
        flip_out(o, side)
        parts.append(o)
    return parts


def flip_out(o, side):
    """Open shells have no inside, so make sure these ones look away from the wheel."""
    wrong = sum(p.normal.x * side * p.area for p in o.data.polygons) < 0
    if wrong:
        o.data.flip_normals()


def lettering(rubber):
    """Raised lettering on both sides, baked into the sidewall. The name is ours."""
    parts = []
    for text, middle, tall in (("SCRUBCUTTER", 0, .030), ("31x10.50R15LT", 180, .021), ("ALL TERRAIN", 90, .021), ("LOAD RANGE C  TUBELESS", 270, .011)):
        for side in (1, -1):
            o, r0 = k.words(text, tall, (0, 0, 0), 0.004, rubber, 1.10), 0.292 if tall > .012 else .262
            bm = k.bmesh.new()
            bm.from_mesh(o.data)
            for _ in range(2):
                k.bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .012], cuts=1)
            for v in bm.verts:
                a, r = v.co.x / r0 + math.radians(middle), r0 + v.co.z
                v.co = (side * (out_at(r) + 0.0010 - (v.co.y + .002)), side * r * math.sin(a), r * math.cos(a))
            bm.to_mesh(o.data)
            bm.free()
            parts.append(o)
    return parts


def rim(paint, detail):
    """The rolled barrel, seen from both sides, and its two lips."""
    seg = {"hi": 160, 0: 64, 1: 36, 2: 16}[detail]
    lip = [(.1960, .1010), (.2030, .1085), (.2042, .1122), (.2030, .1148), (.2000, .1156), (.1965, .1145), (.1915, .1080), (.1872, .1010)]
    front = {"hi": lip, 0: lip, 1: [lip[i] for i in (0, 2, 4, 7)], 2: [lip[i] for i in (0, 3, 7)]}[detail]
    well = [(.1845, .0780), (.1700, .0560), (.1680, .0100)] if detail != 2 else [(.1690, .0300)]
    rear = [(.1680, -.0300), (.1845, -.0520), (.1865, -.1010)] if detail != 2 else [(.1865, -.1010)]
    whole = front + well + rear + [(r, -x) for r, x in front[::-1]][1:]
    o = k.lathe("rim", whole, seg, paint, "X", smooth=60, cuts=(len(front) - 1, len(front) + 1, len(front) + len(well) + 1), splits=4)
    if sum(p.normal.dot(p.center.normalized()) * p.area for p in o.data.polygons if abs(p.center.x) < .05) > 0:
        o.data.flip_normals()                                # we look at the inside of the barrel, never the side the tyre covers
    return k.uv.fine(o, 0.5, lambda c, n: c.x < 0.02)


def disc(m, detail):
    """The pressed centre with its ten slots, the nuts and the push-in cap."""
    hi, steps = detail == "hi", {"hi": 7, 0: 3, 1: 1, 2: 0}[detail]
    skin = lambda u, v: (DISC(math.hypot(u, v)), u, v)
    edge = [(.1685 * math.cos(a), .1685 * math.sin(a)) for a in (2 * math.pi * i / {"hi": 120, 0: 40, 1: 24, 2: 12}[detail] for i in range({"hi": 120, 0: 40, 1: 24, 2: 12}[detail]))]
    holes = []
    if detail != 2:
        for i in range(SLOTS):
            a = 2 * math.pi * (i + 0.5) / SLOTS
            pol = lambda r, d: (r * math.cos(a + d), r * math.sin(a + d))
            corners = [pol(.1150, -.165), pol(.1535, -.205), pol(.1572, 0), pol(.1535, .205), pol(.1150, .165)]
            holes.append(b.shape([(*c, r) for c, r in zip(corners, (.009, .011, .060, .011, .009))], steps))
    spread = {"hi": .012, 0: .030, 1: .060, 2: .12}[detail]
    parts = [b.panel("disc", skin, edge, m["paint"], holes, spread, roll=.0025 if detail in ("hi", 0) else 0, turn=.007 if detail != 2 else 0, steps={"hi": 3, 0: 1}.get(detail, 0))]
    if detail == 2:
        return parts
    if detail != 1:
        for i in range(STUDS):
            a = 2 * math.pi * i / STUDS
            y, z = CIRCLE * math.cos(a), CIRCLE * math.sin(a)
            hexa = [(.0120 * math.cos(math.pi / 3 * j + a), .0120 * math.sin(math.pi / 3 * j + a)) for j in range(6)]
            rows = [(.006, 1.18), (.0085, 1.18), (.0100, 1.0), (.0300, 1.0), (.0345, .72), (.0360, .30)] if hi else [(.006, 1.1), (.0300, 1.0), (.0350, .55)]
            bm = k.bmesh.new()
            rings = [[bm.verts.new((x, y + p * f, z + q * f)) for p, q in hexa] for x, f in rows]
            for u, v in zip(rings, rings[1:]):
                for j in range(6):
                    bm.faces.new((u[j], u[(j + 1) % 6], v[(j + 1) % 6], v[j]))
            bm.faces.new(rings[-1])
            if hi:
                k.round_edges(bm, .0008, 2)
            parts.append(k.mesh.solid("nut", bm, m["zinc"], 30))
    cap = [(.0540, .006), (.0540, .012), (.0520, .016), (.0500, .040), (.0470, .0455), (.0400, .0480), (0, .0490)]
    cap = cap if detail in ("hi", 0) else [cap[i] for i in (0, 3, 6)]
    parts.append(k.lathe("cap", cap, {"hi": 72, 0: 24, 1: 12}[detail], m["cap"], "X", smooth=45, cuts=(3,) if detail != 1 else ()))
    return parts


def tyre_rubber():
    """Red dust packed between the blocks and lying on the walls, and the tops of the blocks scrubbed black by the road."""
    s = k.Surface("tyre")
    s.base = s.mix(s.step(s.noise(0.10, 6, seed=1), 0.3, 0.75), k.colour("#232324"), k.colour("#333332"))
    s.rough, s.height = s.blend(s.noise(0.02, 5, seed=2), 0.78, 0.94), s.math("MULTIPLY", s.noise(0.0025, 4, seed=3), 0.5)
    clean, dull = s.base, s.rough
    s.weather(amount=0.45, rolling=True)
    flat = s.node("VectorMath", operation="MULTIPLY")
    s.put(s.where, flat.inputs[0])
    flat.inputs[1].default_value = (0, 1, 1)
    out = s.node("VectorMath", operation="LENGTH")
    s.put(flat.outputs[0], out.inputs[0])
    scrubbed = s.math("MULTIPLY", s.step(out.outputs["Value"], R - .0065, R - .0022), s.blend(s.step(s.noise(0.05, 5, seed=11), 0.3, 0.7), 0.70, 0.94))
    s.base, s.rough = s.mix(scrubbed, s.base, clean), s.blend(scrubbed, s.rough, dull)
    return s.done(0.0012, 0.0002)


def build(detail):
    m = {"rubber": tyre_rubber(), "paint": k.painted("wheel_paint", "#DEDBD2", 0.34, 0.45, dust=0.55, rolling=True),
         "zinc": k.plated("nut", rolling=True), "cap": k.painted("cap", "#26272A", 0.42, 0.0, dust=0.5, fade=0.1, rolling=True)}
    parts = [carcass(m["rubber"], detail), *tread(m["rubber"], detail), rim(m["paint"], detail), *disc(m, detail)]
    if detail == "hi":
        parts += lettering(m["rubber"])
    return k.join(parts, "touring_wheel")


def collision():
    return [k.collision.lying("tyre", R, HALF * 2, (0, 0, 0), axis="X", sides=16)]


TEXTURES = [1024, 512, 128]
RECORD = {
    "id": "touring_wheel", "class": "wheel", "size_m": [0.267, 0.788, 0.788], "origin": "centre",
    "references": ["tyre-31-listings", "wheel-15x8-listing", "wagon-photo-front"], "sizes_from": "Tyre size is its own name (31x10.50R15); tread depth, rim width, stud circle and centre hole are from sellers' listings as quoted in search results. The disc is our own design",
    "licence": "own work",
    "notes": "31x10.50R15 all-terrain on a white 15x8 steel wheel. Turns about X, outside face at +X. Tread pattern, disc and tyre name are our own."}
