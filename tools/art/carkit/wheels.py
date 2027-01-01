"""Wheels and tyres from a short description. They turn about X with the outside face at +X, and zero is the middle of the tyre.

    tyre    radius and half width, the rim's radius it sits on, and its tread: "road", "rib" (trucks, steering), "drive" (trucks), "at" (all-terrain), "knob" (dirt bikes), "street" (road bikes)
    rim     a barrel with a lip, and in it spokes, a pressed steel disc, or wires
Sizes come from the size moulded on the real tyre; the look of the wheel is drawn by eye.
"""
import math

import factory as k
from factory import bodywork as b
from factory import carparts as c
from factory import uv
from mathutils import Matrix, Vector

from .finish import SOIL

DUST = "#8E877C"


def materials(tyre, face="#B9BDC1", side=None, flake=.6, rough=.30, disc="#8D9092"):
    """`face` is the wheel's colour, `side` that of its spokes' sides and barrel when the front alone is machined bright."""
    wheel = lambda name, hexa, fl, ro: k.painted(name, hexa, ro, 0, dust=.05, fade=.02, rolling=True, soil=DUST, patchy=.2, flake=fl)
    return {"rubber": rubber(tyre), "face": wheel("face", face, flake, rough), "side": wheel("side", side or face, flake if side is None else .2, rough + .08), "barrel": wheel("barrel", side or face, flake if side is None else .2, .45), "nut": k.plated("nut", "#9A9C9E", .3, .10, rolling=True, soil=DUST),
            "disc": k.plated("disc", disc, .32, .06, rolling=True, soil=DUST), "dark": k.painted("dark", "#282829", .8, 0, dust=.05, fade=0, rolling=True, soil=DUST), "cap": k.painted("cap", "#292A2C", .4, 0, dust=.05, fade=0, rolling=True, soil=DUST), "chrome": k.plated("chrome", "#DDE0E2", .14, .04, rolling=True, soil=DUST),
            "gold": k.painted("gold", "#B08D3C", .35, 0, dust=.04, fade=0, rolling=True, soil=DUST, flake=.6), "red": k.painted("red", "#A01C18", .4, 0, dust=.05, fade=0, rolling=True, soil=DUST)}


def rubber(t):
    """Tyre rubber, its cuts drawn into the tread where they are too fine to model: each tread's slots lean and repeat their own way."""
    s = k.Surface("tyre")
    s.base = s.mix(s.step(s.noise(0.10, 6, seed=1), 0.3, 0.75), k.colour("#2C2C2D"), k.colour("#3A3A3A"))
    s.rough, s.height = s.blend(s.noise(0.02, 5, seed=2), 0.74, 0.90), s.math("MULTIPLY", s.noise(0.0025, 4, seed=3), 0.5)
    R, half = t["radius"], t["half"]
    cuts = t.get("cuts")                                     # (how many round, width as a share, lean, from how far out, to how far out)
    if cuts:
        xyz = s.node("SeparateXYZ")
        s.put(s.where, xyz.inputs[0])
        m = lambda op, a, q=0.0: s.math(op, a, q, clamp=False)
        across, turn = m("ABSOLUTE", xyz.outputs[0]), m("DIVIDE", m("ARCTAN2", xyz.outputs[1], xyz.outputs[2]), 2 * math.pi)
        r = m("SQRT", m("ADD", m("MULTIPLY", xyz.outputs[1], xyz.outputs[1]), m("MULTIPLY", xyz.outputs[2], xyz.outputs[2])))
        top = s.step(r, R * .955, R * .965)
        for n, wide, lean, lo, hi in cuts:
            p = m("PINGPONG", m("ADD", m("MULTIPLY", turn, n), m("ADD", m("MULTIPLY", across, lean * n / (2 * math.pi * R)), 40.0)), .5)
            slot = m("MULTIPLY", s.step(p, wide, wide * .55), m("MULTIPLY", s.step(across, half * lo - .001, half * lo + .001), s.step(across, half * hi + .001, half * hi - .001)))
            slot = m("MULTIPLY", slot, top)
            s.base = s.mix(slot, s.base, k.colour("#212122"))
            s.height = m("SUBTRACT", s.height, m("MULTIPLY", slot, 6.0))
    return s.weather(DUST, t.get("dust", .05), rolling=True).done(0.0012, 0.0003)


ROUND = 6                                                     # how many equal pieces round the wheel share one patch of the picture; every count of cuts and blocks goes into it


def tyre_line(t):
    """(radius, distance out) from the bead over the wall to the middle of the tread."""
    R, h, r = t["radius"], t["half"], t["seat"]
    tall = R - r
    if t["tread"] in ("knob", "street"):                     # a bike's tyre is round
        deep = t.get("crown", .05)
        line = [(r + .004, h * .62), (r + tall * .18, h * .78), (r + tall * .42, h * .96), (r + tall * .58, h)]
        n = 8
        for i in range(1, n + 1):
            a = math.pi / 2 * i / n
            x = h * math.cos(a)
            line.append((R - deep * (x / h) ** 2.2 if i else 0, x))
        return [p for i, p in enumerate(line) if i == 0 or p[0] > line[i - 1][0] - 1e-6]
    sh = t.get("shoulder", .84)
    line = [(r + .004, h * .80), (r + tall * .10, h * .90), (r + tall * .30, h * .985), (r + tall * .48, h), (r + tall * .66, h * .975), (r + tall * .82, h * .93), (R - .026, h * (sh + .075)), (R - .014, h * (sh + .045)), (R - .0055, h * sh)]
    return line + [(R - .0018, h * .58), (R - .0004, h * .28), (R, 0)]


def repeat(o, n=ROUND, whole=True):
    """The same `n` times round the axle, sharing one patch of the picture, so each piece gets as many more of its dots. `whole` says `o` already goes right round, and all but its first piece is to be replaced."""
    bm = k.bmesh.new()
    bm.from_mesh(o.data)
    k.bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="FIXED")      # every piece cut the same way
    twin, home = bm.faces.layers.int.new(uv.TWIN), bm.loops.layers.float_vector.new(uv.HOME)      # before any face is kept hold of: a new layer moves them all
    step = 2 * math.pi / n
    if whole:
        away = [f for f in bm.faces if int((math.atan2(f.calc_center_median().y, f.calc_center_median().z) % (2 * math.pi)) / step)]
        k.bmesh.ops.delete(bm, geom=away, context="FACES")
    first, pieces = bm.verts[:] + bm.edges[:] + bm.faces[:], [bm.faces[:]]
    for i in range(1, n):
        got = k.bmesh.ops.duplicate(bm, geom=first)["geom"]
        k.bmesh.ops.transform(bm, matrix=Matrix.Rotation(-step * i, 4, "X"), verts=[g for g in got if isinstance(g, k.bmesh.types.BMVert)])
        pieces.append([g for g in got if isinstance(g, k.bmesh.types.BMFace)])
    which = {f: i for i, fs in enumerate(pieces) for f in fs}
    for f, i in which.items():
        back = Matrix.Rotation(step * i, 4, "X")
        f[twin] = i + 1
        for c_ in f.loops:
            c_[home] = back @ c_.vert.co
    if whole:
        k.bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(o.data)
    bm.free()
    return o


def tyre(t, m, detail):
    """The rubber: round the axle, with the grooves that run round it and its blocks."""
    n = {"hi": 144, 0: 72, 1: 36, 2: 16}[detail]
    line = tyre_line(t)
    bike = t["tread"] in ("knob", "street")
    R, h = t["radius"], t["half"]
    f = b.through([(x, r) for r, x in line[::-1] if bike or r > R - .02]) if not bike else b.through(sorted((x, r) for r, x in line[3:]))
    if detail == 1:
        line = line[::2] if line[-1] in line[::2] else line[::2] + [line[-1]]
    if detail == 2:
        line = [line[0] if bike else (line[0][0], h * .906), line[3], line[-4] if not bike else line[-3], line[-1]]
    deep = t.get("deep", .008)
    half = list(line)
    if t.get("grooves") and detail in ("hi", 0):             # (where, half width): grooves that run right round
        wall = line[:9]                                     # the bead, the wall and the shoulder
        top = []
        for x, w in sorted(t["grooves"], reverse=True):
            top += [(f(x + w), x + w), (f(x) - deep, x + w * .7), (f(x) - deep, max(0.0, x - w * .7))] + ([(f(x - w), x - w)] if x - w > 0 else [])
        half = wall + top + ([(R, 0)] if top[-1][1] > 1e-6 else [])
    full = [(r, x) for r, x in half] + [(r, -x) for r, x in half[::-1] if x > 1e-6]
    sunk = t["tread"] in ("at", "knob", "drive") and detail in ("hi", 0)
    if sunk:                                                 # blocks stand on a carcass that is lower by their depth
        full = [(r - deep * b.ease(R - .045, R - .012, r) if not bike else r - deep * b.ease(R - t.get("crown", .05) * 1.25, R - t.get("crown", .05) * .8, r), x) for r, x in full]
    o = k.lathe("tyre", full, n, m["rubber"], "X", smooth=45, cuts=(len(half) // 2, len(full) - len(half) // 2 - 1), splits=4)
    uv.fine(o, .55, lambda q, w: q.x < -h * .75)
    parts = [repeat(o) if detail != 2 else o]
    if t.get("blocks") and detail in ("hi", 0):
        parts.append(blocks(t, m, f, detail))
    return parts


def blocks(t, m, f, detail):
    """Rows of tread blocks: each row is (how far out, half width, half length in metres, how many round, where it starts, how much it leans, how far down the wall it laps)."""
    bm = k.bmesh.new()
    deep, R = t.get("deep", .008), t["radius"]
    for x0, w, long, count, start, lean, lap in t["blocks"]:
        for side in ((1, -1) if x0 > 1e-6 else (1,)):
            if count % ROUND:
                raise ValueError("%d blocks round a tyre: make it a multiple of %d" % (count, ROUND))
            for i in range(count // ROUND):                  # one piece's worth: repeat makes the rest
                mid = 2 * math.pi * (i + start + (.5 if side < 0 else 0)) / count
                rings = []
                for up, grow in ((-.004, .0016), (deep - .0012, .0003), (deep, -.0012)):
                    ring = []
                    for a, q in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        x = x0 + a * (w + grow)
                        s = q * (long + grow) + lean * (x - x0)
                        x_ = min(abs(x), t["half"] * 1.01)
                        r = f(x_) - deep + up
                        if lap and a > 0:
                            r -= lap
                        ang = mid + s / R
                        ring.append(bm.verts.new((side * x, r * math.sin(ang), r * math.cos(ang))))
                    rings.append(ring)
                for p, q in zip(rings, rings[1:]):
                    for j in range(4):
                        bm.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
                bm.faces.new(rings[-1])
    o = k.mesh.solid("blocks", bm, m["rubber"], 30)
    for p in o.data.polygons:                                # every face looks away from the middle of its own block, which is near enough away from the wheel
        pass
    bm = k.bmesh.new()
    bm.from_mesh(o.data)
    left = set(bm.verts)
    while left:                                              # one block at a time
        heap, got = [next(iter(left))], set()
        while heap:
            v = heap.pop()
            if v in got:
                continue
            got.add(v)
            heap += [e.other_vert(v) for e in v.link_edges]
        left -= got
        mid = sum((v.co for v in got), Vector()) / len(got)
        mid = mid - Vector((0, mid.y, mid.z)).normalized() * .006
        for g in {g for v in got for g in v.link_faces}:
            g.normal_update()
            if (g.calc_center_median() - mid).dot(g.normal) < 0:
                g.normal_flip()
    bm.to_mesh(o.data)
    bm.free()
    return repeat(o, whole=False)


def barrel(r, m, detail, lip, back=None, thick=.011, mat="barrel", lip_mat="face", depth=.05, step=.010, flat=.0, dish=.0):
    """The rim the tyre sits on: its outside lip at x = `lip`, its inside edge at x = `back`; `depth` is how far in the bright part runs before the barrel proper.
    Both edges must reach the tyre's wall just outside its bead, about nine tenths of the tyre's half width, or you see into the tyre past them."""
    back = -lip if back is None else back
    n = {"hi": 144, 0: 72, 1: 36, 2: 16}[detail]
    front = [(r + .002, lip - .022), (r + .006, lip - .010), (r + .010, lip - .004), (r + .010, lip), (r + .006, lip + .002), (r - flat, lip - .001), (r - flat - .006, lip - .010)]
    inner = [(r - flat - .010, lip - depth * .5), (r - flat - step, lip - depth)]
    if detail in (1, 2):
        front, inner = [front[i] for i in ((0, 1, 3, 6) if detail == 1 else (2, 6))], inner[-1:]
    again = repeat if detail != 2 else lambda o: o
    parts = [again(out_x(k.lathe("lip", front + inner, n, m[lip_mat], "X", smooth=40, splits=4), True))]
    if detail == 2:                                          # far off, its back is simply closed
        parts.append(out_x(k.lathe("barrel_shut", [(r + .008, back - .001), (r - thick - .022, back - .001), (r - thick - .022, back - .001 + dish), (0, back - .001 + dish)][::1 if dish else 3], n, m["dark"], "X"), False))
    deep = [(r - flat - step, lip - depth), (r - thick - .016, lip - depth - .02), (r - thick - .016, back)]
    o = k.lathe("barrel", deep if detail != 2 else deep[::2], n, m[mat], "X", smooth=40, splits=4)
    if sum(Vector((0, -p.center.y, -p.center.z)).dot(p.normal) * p.area for p in o.data.polygons) < 0:
        o.data.flip_normals()
    parts.append(again(uv.fine(o, .6)))
    if detail != 2:                                          # its back, seen from under the car
        o = k.lathe("barrel_back", [(r - thick - .016, back), (r + .006, back), (r + .008, back + .012), (r + .002, back + .022)], n // 2, m[mat], "X", smooth=40, splits=4)
        parts.append(again(uv.fine(out_x(o, False), .4)))
    return parts


def out_x(o, out=True):
    """Face a ring or dish to the outside of the wheel, or to the inside."""
    if (sum(p.normal.x * p.area for p in o.data.polygons) < 0) == out:
        o.data.flip_normals()
    return o


def spokes(rows, count, m, detail, start=90.0, pair=False, mat="face", side="side", bevel=.004, crown=.0015):
    """Cast spokes: rows along one spoke are (radius, sideways shift, half width, how far out its face is, how thick). `pair` adds its reflection, for split and twin spokes. Angles go round from +Y towards +Z."""
    if detail == 2:
        rows = [rows[0], rows[-1]]
    elif detail == "hi" or detail == 0:
        cols = [b.through([(r[0], r[i]) for r in rows]) for i in range(1, 5)]
        n = 14 if detail == "hi" else 7
        at = [rows[0][0] + (rows[-1][0] - rows[0][0]) * i / n for i in range(n + 1)]
        rows = [(r, *(f(r) for f in cols)) for r in at]
    parts = []
    for sign in ((1, -1) if pair else (1,)):
        face, wall = [], []
        for r, shift, w, x, thick in rows:
            e = min(bevel, w * .5) if detail != 2 else 0
            s = shift * sign
            if detail == 2:
                face.append([(x, s - w, r), (x, s + w, r)])
                continue
            face.append([(x - e, s - w, r), (x, s - w + e, r), (x + crown, s, r), (x, s + w - e, r), (x - e, s + w, r)])
            wall.append([(x - thick, s - w * 1.05, r), (x - e, s - w, r)])
            wall.append([(x - e, s + w, r), (x - thick, s + w * 1.05, r)])
        o = b.grid("spoke", face, m[mat], smooth=50)
        parts.append(out_x(o))
        if detail != 2:
            for q, way in ((wall[::2], -1), (wall[1::2], 1)):
                o = b.grid("spoke_side", q, m[side], smooth=50)
                if sum(p.normal.y * way * p.area for p in o.data.polygons) < 0:
                    o.data.flip_normals()
                parts.append(o)
    one = k.join(parts, "spoke")
    turns = [Matrix.Rotation(math.radians(90 - start) - 2 * math.pi * i / count, 4, "X") for i in range(count)]
    return [k.copies(one, turns, "spokes")]


def hub(r, x, m, detail, cap_r=.030, cap_x=None, nuts=5, circle=.057, nut_r=.0095, sunk=.010, mat="face", cap="cap", start=90.0, back=.03, nut_out=.004, dome=.002):
    """The middle: the boss the spokes grow from, nuts in their holes, and the cap."""
    n = {"hi": 72, 0: 36, 1: 18, 2: 10}[detail]
    cap_x = x if cap_x is None else cap_x
    line = [(r, x - back), (r, x - .004), (r - .004, x), (cap_r + .003, x), (cap_r + .002, x - .003)] if detail != 2 else [(r, x), (0, x)]
    parts = [out_x(k.lathe("boss", line, n, m[mat], "X", smooth=40))]
    if detail == 2:
        return parts
    parts.append(out_x(k.lathe("cap", [(cap_r + .002, x - .003), (cap_r, cap_x), (cap_r * .9, cap_x + dome), (0, cap_x + dome * 1.3)], max(12, n // 2), m[cap], "X", smooth=45)))
    if detail != 1:
        for i in range(nuts):
            a = math.radians(start) + 2 * math.pi * (i + .5) / nuts
            at = (0, circle * math.cos(a), circle * math.sin(a))
            if sunk > 0:
                parts.append(out_x(k.lathe("nut_hole", [(nut_r * 1.55, x + .0006), (nut_r * 1.45, x + .0009), (0, x + .0007)], 16 if detail == "hi" else 8, m["dark"], "X", at)))
            parts.append(out_x(k.lathe("nut", [(nut_r, x - sunk * .2), (nut_r, x + nut_out), (nut_r * .75, x + nut_out + .003), (0, x + nut_out + .0035)], 6, m["nut"], "X", at, smooth=20)))
    return parts


def rotor(m, detail, r=.165, x=.01, hat=.08, drilled=0):
    """The brake disc behind the spokes, and the dark behind that."""
    if detail == 2:
        return [out_x(k.lathe("dark", [(r * 1.1, x), (0, x)], 10, m["dark"], "X"))]
    n = {"hi": 72, 0: 36, 1: 18}[detail]
    parts = [out_x(k.lathe("rotor", [(r, x - .020), (r, x), (hat, x), (hat - .004, x + .022), (0, x + .022)], n, m["disc"], "X", smooth=30)), out_x(k.lathe("shield", [(r * 1.18, x - .035), (0, x - .035)], n // 2, m["dark"], "X")), out_x(k.lathe("shield_back", [(r * 1.18, x - .036), (r * .5, x - .045), (0, x - .045)], n // 2, m["dark"], "X", smooth=30), False)]
    if drilled and detail == "hi":
        for i in range(drilled):
            for j, q in enumerate((.60, .73, .87)):
                a = 2 * math.pi * (i + j / 3) / drilled
                parts.append(out_x(k.lathe("hole", [(.0045, x + .0006), (0, x + .0006)], 8, m["dark"], "X", (0, r * q * math.cos(a), r * q * math.sin(a)))))
    return parts


def pressed(line, holes, m, detail, edge, mat="face", back=True):
    """A pressed steel disc: `line` is (radius, how far out), `holes` the outlines of its windows in the disc's own plane."""
    f = b.through(line)
    skin = lambda u, v: (f(math.hypot(u, v)), u, v)
    n = {"hi": 96, 0: 44, 1: 22, 2: 10}[detail]
    ring = [(edge * math.cos(2 * math.pi * i / n), edge * math.sin(2 * math.pi * i / n)) for i in range(n)]
    style = {"hi": dict(step=.012, roll=.0025, steps=3, turn=.007), 0: dict(step=.032, roll=.0025, steps=1, turn=.007), 1: dict(step=.07, roll=0, steps=0, turn=.007), 2: dict(step=.2, roll=0, steps=0, turn=0)}[detail]
    return [b.panel("disc", skin, ring, m[mat], holes if detail != 2 else (), back=.007 if back and detail != 2 else 0, **style)]


def round_holes(count, at, r, start=0.0, n=14, tall=1.0):
    """Windows for a pressed disc: round, or stretched round the wheel by `tall`."""
    out = []
    for i in range(count):
        a = math.radians(start) + 2 * math.pi * i / count
        cs, sn = math.cos(a), math.sin(a)
        ring = []
        for j in range(n):
            t = 2 * math.pi * j / n
            p, q = at + r * math.cos(t), r * tall * math.sin(t)
            ring.append(Vector((p * cs - q * sn, p * sn + q * cs)))
        out.append(ring)
    return out


def wires(r_hub, r_rim, half_hub, count, m, detail, mat="chrome", thick=.0021, cross=.20):
    """Wire spokes, laced from two flanges to the middle of the rim."""
    if detail == 2:
        return []
    parts = []
    for i in range(count):
        a = 2 * math.pi * i / count
        side, way = 1 if i % 2 else -1, 1 if (i // 2) % 2 else -1
        h = a + way * cross * 2.2
        p, q = (side * half_hub, r_hub * math.cos(h), r_hub * math.sin(h)), (side * .004, r_rim * math.cos(a), r_rim * math.sin(a))
        parts.append(c.rod("wire", [p, q], thick, m[mat], 6 if detail == "hi" else 3))
    return [k.join(parts, "wires")]


def recipe(name, t, rim, colours, notes, sizes_from, references=(), textures=(1024, 512, 128), proud=0.0):
    """The pieces a wheel's recipe file needs: (RECORD, TEXTURES, build, collision). rim(m, detail) gives the parts inside the tyre, and `proud` is how far its hub stands out past the tyre's wall."""
    R, h = t["radius"], t["half"]

    def build(detail):
        m = materials(t, **colours)
        return k.join([*tyre(t, m, detail), *rim(m, detail)], name)

    def collision():
        return [k.collision.lying("tyre", R, h * 2, (0, 0, 0), axis="X", sides=16)]
    record = {"id": name, "class": "wheel", "uv": "repeats", "size_m": [round(h * 2 + proud, 3), round(R * 2, 3), round(R * 2, 3)], "origin": "on the axle, in the middle of the tyre" if proud else "centre", "references": list(references), "sizes_from": sizes_from, "licence": "own work", "notes": notes}
    return record, list(textures), build, collision


ROAD = {"tread": "road", "cuts": ((66, .16, .55, .50, .84), (66, .10, -.5, .12, .42))}
AT = {"tread": "at", "deep": .010, "cuts": ((150, .22, .9, 0, .80),)}


def terrain(half, count=48, deep=.010):
    """All-terrain blocks for a tyre `half` wide each side: a middle rib of blocks, a row either side, and shoulder lugs that lap over the edge."""
    return dict(AT, deep=deep, blocks=((0, half * .125, .0165, count, 0, .35, 0), (half * .36, half * .135, .0150, count, .5, -.45, 0), (half * .70, half * .145, .0165, count, .1, .25, .0045)))


def turned(o, core=(0.0, 0.0)):
    """Face a ring outwards all round its own section, whose middle is (radius, x)."""
    r, x = core
    if sum((p.center - Vector((x, *(Vector((p.center.y, p.center.z)).normalized() * r)))).dot(p.normal) * p.area for p in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


def both_sides(parts):
    """A bike's wheel shows both its sides: the same again, looked at in a mirror."""
    from .car import mirror
    return [*parts, *(mirror(o) for o in parts)]


def bike_spokes(rows, count, m, detail, mat="face", **kw):
    """Cast spokes as a bike has them, the same from both sides."""
    if detail != 2:
        return both_sides(spokes(rows, count, m, detail, mat=mat, **kw))
    both = []
    for s in (1, -1) if kw.get("pair") else (1,):            # far off, each is a plain four-sided bar
        o = b.grid("spoke", [[(x, sh * s - w, r), (x, sh * s + w, r), (-x, sh * s + w, r), (-x, sh * s - w, r)] for r, sh, w, x, _ in (rows[0], rows[-1])], m[mat], around=True)
        if sum(Vector((p.center.x, 0, 0)).dot(p.normal) for p in o.data.polygons) < 0:
            o.data.flip_normals()
        both.append(o)
    return [k.copies(k.join(both, "spoke"), [Matrix.Rotation(2 * math.pi * i / count, 4, "X") for i in range(count)], "spokes")]


def bike_rim(r, h, m, detail, mat="face", well=.022):
    """A bike's rim: a lip each side and the drop between them, seen from inside as well as from either side."""
    n = {"hi": 144, 0: 72, 1: 36, 2: 16}[detail]
    half = [(r + .003, h * .72), (r + .008, h * .97), (r + .006, h * 1.03), (r - .004, h * .98), (r - .012, h * .66), (r - well, h * .40)]
    if detail in (1, 2):
        half = [half[0], half[1], half[3], half[5]] if detail == 1 else [half[1], half[3], half[5]]
    return [turned(k.lathe("rim", half + [(q, -x) for q, x in half[::-1]], n, m[mat], "X", smooth=40, splits=4), (r, 0))]


def bike_hub(m, detail, half=.055, r=.024, flange=.042, mat="face", axle=.075):
    """The hub between a bike's spokes: a barrel with a flange each side, and the axle's nuts."""
    n = {"hi": 48, 0: 24, 1: 12, 2: 8}[detail]
    line = [(0, half + .012), (r * .8, half + .012), (r, half + .006), (flange, half + .002), (flange, half - .004), (r, half - .012)]
    if detail == 2:
        line = [(0, half), (flange * .8, half)]
    parts = [turned(k.lathe("hub", line + [(q, -x) for q, x in line[::-1]], n, m[mat], "X", smooth=35), (r * .5, 0))]
    if detail != 2:
        parts += [out_x(k.lathe("axle_nut", [(.013, s * half), (.013, s * axle), (0, s * axle)], 6, m["nut"], "X", smooth=20), s > 0) for s in (1, -1)]
    return parts


def bike_drum(m, detail, r, x, far, mat="face"):
    """A drum brake: the hub swells to `r` between `x`, where its plate shuts it, and `far` nearer the middle."""
    n = {"hi": 72, 0: 36, 1: 18, 2: 8}[detail]
    s = 1 if x > far else -1
    line = [(0, x), (r - .012, x), (r - .010, x - s * .003), (r - .002, x - s * .003), (r, x - s * .006), (r, far + s * .004), (r - .004, far), (.030, far)]
    if detail == 2:
        line = [line[i] for i in (0, 1, 5, 7)]
    return [turned(k.lathe("drum", line, n, m[mat], "X", smooth=35), (r * .4, (x + far) / 2))]


def bike_disc(m, detail, r, x, inner, carrier="dark", holes=0, thick=.005, teeth=0, mat="disc", arms=5):
    """A thin brake disc, or with `teeth` a sprocket: a ring you see from both sides, on a spider of arms."""
    n = {"hi": 144, 0: 60, 1: 30, 2: 8}[detail]
    ring = lambda q, w, y, mm: turned(k.lathe("disc", [(w, y + thick / 2), (q, y + thick / 2), (q, y - thick / 2), (w, y - thick / 2), (w, y + thick / 2)], n, m[mm], "X", smooth=25), ((q + w) / 2, y))
    parts = [ring(r, inner, x, mat)]
    if detail == 2:
        return parts
    for i in range(arms):
        a = 2 * math.pi * i / arms
        o = k.box("disc_arm", (thick * .9, .016, inner - .030), (0, 0, (inner + .030) / 2), m[carrier])
        parts.append(b.move(o, Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(a, 4, "X")))
    if holes and detail == "hi":
        for i in range(holes):
            for j in range(3):
                a, q = 2 * math.pi * (i + j / 3) / holes, inner + (r - inner) * (.25 + .25 * j)
                for s in (1, -1):
                    parts.append(out_x(k.lathe("hole", [(.0042, x + s * (thick / 2 + .0004)), (0, x + s * (thick / 2 + .0004))], 8, m["dark"], "X", (0, q * math.cos(a), q * math.sin(a))), s > 0))
    if teeth and detail != 1:
        bits = []
        for i in range(teeth):
            bits.append(b.move(k.box("tooth", (thick * .7, .006, .007), (0, 0, r + .002), m[mat]), Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(2 * math.pi * i / teeth, 4, "X")))
        parts.append(k.join(bits, "teeth"))
    return parts


def truck_disc(m, detail, seat, flange, deep, out, studs=10, circle=.1675, holes=10, hole_r=.030, bore=.140, mat="face", hub_mat="face", cap=.085, hub_out=.05, drum=.095):
    """A lorry's one-piece disc wheel. `flange` is how far out its bolting face is: out past the rim on a steering axle, in behind it for the outside one of a pair (`out` False), where the hub sticks through."""
    n = {"hi": 72, 0: 40, 1: 30, 2: 10}[detail]
    edge = seat - .022
    s = 1 if out else -1
    line = [(0, flange), (circle + .028, flange), (circle + .045, flange - s * .008), (edge - .030, flange - s * deep * .72), (edge - .008, flange - s * deep), (edge + .004, flange - s * deep * 1.02)]
    at = (circle + .040 + edge - .020) / 2
    parts = pressed(line, round_holes(holes, at, hole_r, 18, 14 if detail != 1 else 8, 1.15), m, detail, edge, mat, back=False)
    if detail != 2:
        parts.append(out_x(k.lathe("dark", [(edge - .005, flange - s * deep - .020 - (0 if out else .0)), (circle, flange - .045), (0, flange - .045)], n, m["dark"], "X")))
        inside = [(circle + .02, flange - .062), (circle + .02, -drum), (0, -drum)] if out else [(circle, flange - .049), (0, flange - .049)]
        parts.append(out_x(k.lathe("dark_back", [(edge - .005, flange - s * deep - .024), *inside], n, m["dark"], "X"), False))
    hub_line = [(bore, flange), (bore, flange + hub_out * .35), (bore * .92, flange + hub_out * .5), (cap + .012, flange + hub_out * .55), (cap, flange + hub_out * .62), (cap * .97, flange + hub_out), (cap * .7, flange + hub_out * 1.06), (0, flange + hub_out * 1.08)]
    parts.append(out_x(k.lathe("hub", hub_line if detail != 2 else [hub_line[1], hub_line[5], hub_line[7]], n, m[hub_mat], "X", smooth=30)))
    if detail in ("hi", 0):
        for i in range(studs):
            a = 2 * math.pi * (i + .5) / studs
            at = (0, circle * math.cos(a), circle * math.sin(a))
            parts.append(out_x(k.lathe("nut", [(.0195, flange), (.0195, flange + .006), (.0165, flange + .007), (.0165, flange + .030), (.011, flange + .032), (.011, flange + .044), (0, flange + .044)], 6, m["nut"], "X", at, smooth=20)))
    return parts
