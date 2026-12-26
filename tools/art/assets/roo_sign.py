"""Kangaroo warning sign with a distance plate, on a steel post. The first asset built through the Tour'n Aus pipeline.

Sizes: 750 mm diamond and yellow with a black symbol follow the Australian warning-sign series (design/art/australian-identity.md,
section 4). The kangaroo is our own drawing. The post, clamp and clearance sizes are typical, not from a drawing.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "kit"))
import blender_kit as k  # noqa: E402

SIDE, SHEET, POST = 0.750, 0.0016, 0.0603         # diamond side, aluminium thickness, post diameter
PLATE_W, PLATE_H, CLEAR, GAP = 0.750, 0.300, 1.500, 0.030
HALF = SIDE / math.sqrt(2)
CORNER = 0.045
FOOT = 0.150                                       # footing radius
TRIM = CORNER * (math.sqrt(2) - 1)                 # how far rounding pulls each corner of the diamond in
DIAMOND_Z = CLEAR + PLATE_H + GAP + HALF - TRIM
TOP = DIAMOND_Z + HALF - TRIM
POST_TOP = TOP - 0.16
PLATE_RAILS = (CLEAR + PLATE_H / 2 - 0.092, CLEAR + PLATE_H / 2 + 0.092)   # above and below the words

ROO = [(-.352, .096), (-.336, .126), (-.300, .150), (-.270, .166), (-.284, .206), (-.268, .262, True), (-.238, .218), (-.226, .170),
       (-.196, .118), (-.128, .098), (-.030, .128), (.066, .132), (.146, .084), (.204, .018), (.286, -.034), (.366, -.036), (.448, .006, True),
       (.376, -.066), (.286, -.086), (.200, -.066), (.166, -.062), (.166, -.100), (.200, -.170), (.186, -.196), (.112, -.222), (.026, -.262),
       (-.052, -.284, True), (-.030, -.250), (.040, -.212), (.104, -.176), (.050, -.150), (-.014, -.126), (-.046, -.080), (-.096, -.052),
       (-.128, -.058), (-.142, -.094), (-.186, -.134, True), (-.200, -.116), (-.178, -.082), (-.170, -.032), (-.200, .022), (-.238, .068), (-.284, .078),
       (-.334, .078)]


def roo():
    """The kangaroo tipped into its leap, centred, and sized so nothing comes within 25 mm of the border line."""
    t = math.radians(-9)
    pts = [(p[0] * math.cos(t) - p[1] * math.sin(t), p[0] * math.sin(t) + p[1] * math.cos(t)) for p in ROO]
    cx, cz = 0.0, 0.0
    for _ in range(60):                            # settle where the four diagonal gaps are even
        d = [max(sx * (x - cx) + sz * (z - cz) for x, z in pts) for sx, sz in ((1, 1), (1, -1), (-1, 1), (-1, -1))]
        cx, cz = cx + (d[0] + d[1] - d[2] - d[3]) / 8, cz + (d[0] + d[2] - d[1] - d[3]) / 8
    f = (HALF - (0.028 + 0.025) * math.sqrt(2)) / max(d)
    return [((x - cx) * f, (z - cz) * f + DIAMOND_Z, *p[2:]) for (x, z), p in zip(pts, ROO)]


def mats():
    if "yellow" not in mats.made:
        y = lambda n, c, **kw: k.painted(n, c, under="#A7A9AA", splash=0.35, **kw)
        mats.made.update(yellow=y("yellow", "#F2B411", rough=0.36, film=True, dust=0.72, fade=0.16), black=y("black", "#26262A", rough=0.42, film=True, dust=0.50, fade=0.12),
                         zinc=k.galvanised("zinc", splash=0.60), concrete=k.concrete("concrete"), back=k.painted("back", "#A5A8A8", rough=0.42, chips=0.1, dust=0.5, fade=0.05, under="#8C8E8F"))
    return mats.made


mats.made = {}


def diamond(grow, steps):
    h, r = HALF - grow * math.sqrt(2), max(0.004, CORNER - grow)
    return [(p[0], p[1] + DIAMOND_Z) for p in k.rounded_outline([(0, -h), (h, 0), (0, h), (-h, 0)], r, steps)]


def panel(grow, steps):
    w, h, z = PLATE_W / 2 - grow, PLATE_H / 2 - grow, CLEAR + PLATE_H / 2
    return [(p[0], p[1] + z) for p in k.rounded_outline([(-w, -h), (w, -h), (w, h), (-w, h)], max(0.004, 0.030 - grow), steps)]


def ring(name, outer, inner, thick, mat, y):
    """The flat border line between two outlines."""
    bm = k.bmesh.new()
    a, b = ([[bm.verts.new((p[0], y + d, p[1])) for p in pts] for d in (0, thick)] for pts in (outer, inner))
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        for q in ((a[0][i], a[0][j], b[0][j], b[0][i]), (a[0][i], a[1][i], a[1][j], a[0][j]), (b[0][i], b[0][j], b[1][j], b[1][i])):
            bm.faces.new(q)
    return k.solid(name, bm, mat)


def build(detail):
    m, hi = mats(), detail == "hi"
    steps = {"hi": 14, 0: 5, 1: 2, 2: 0}[detail]
    seg = {"hi": 64, 0: 20, 1: 10, 2: 5}[detail]
    front = -POST / 2 - 0.022                      # the sheet stands off the post on its rails
    parts = []
    for shape in (diamond, panel):
        parts.append(k.plate("sheet", shape(0, steps), SHEET, m["back"], front, 0.0004, 1 if hi else 0))
        if hi:
            skin = k.plate("face", shape(0.0005, steps), 0.0002, m["yellow"], front - 0.0001)
            parts += [skin, ring("border", shape(0.012, steps), shape(0.028, steps), 0.0002, m["black"], front - 0.00025)]
    if hi:
        parts.append(k.drawn("roo", roo(), 0.0002, m["black"], front - 0.00025, 10))
        parts.append(k.words("NEXT 20 km", 0.105, (0, front - 0.00015, CLEAR + PLATE_H / 2), 0.0002, m["black"], 1.04))
    r, wall = POST / 2, 0.0036
    cap = [(r, POST_TOP - 0.004), (r + 0.0016, POST_TOP - 0.003), (r + 0.0016, POST_TOP + 0.010), (r - 0.004, POST_TOP + 0.016), (0, POST_TOP + 0.018)]
    joints = [0.0] + [POST_TOP * f for f in (0.34, 0.67)]
    prof = [(r, z) for z in joints] + (cap if detail in ("hi", 0) else [(r, POST_TOP + 0.016), (0, POST_TOP + 0.018)])
    parts.append(k.lathe("post", prof, seg, m["zinc"], cuts=(1, 2) if detail != 2 else ()))
    if detail == 2:
        return k.join(parts, "roo_sign")
    n = {"hi": 72, 0: 18, 1: 9}[detail]                # the footing: a rough collar of concrete, proud of the ground
    foot = k.lathe("foot", [(FOOT, -0.02), (FOOT * 0.97, 0.012), (FOOT * 0.80, 0.034), (r + 0.004, 0.047)], n, m["concrete"], smooth=60)
    for v in foot.data.vertices:
        a = math.atan2(v.co.y, v.co.x)
        grow = 1 + (0.07 * math.sin(a * 2 + 0.6) + 0.045 * math.sin(a * 3 + 2.1) + 0.02 * math.sin(a * 7)) * min(1, (math.hypot(v.co.x, v.co.y) - r) / (FOOT * 0.6))
        v.co.x, v.co.y = v.co.x * grow, v.co.y * grow
        v.co.z += 0.006 * math.sin(a * 2 + 1.4) if v.co.z > 0 else 0
    parts.append(foot)
    # two rails on the diamond and two on the plate, each held to the post by a strap and bolts
    for z, w in ((DIAMOND_Z + 0.20, 0.50), (DIAMOND_Z - 0.20, 0.50), (PLATE_RAILS[0], 0.56), (PLATE_RAILS[1], 0.56)):
        y = front + SHEET + 0.010
        parts.append(k.box("rail", (w, 0.020, 0.030), (0, y, z), m["zinc"], 0.003, {"hi": 3, 0: 1, 1: 0}[detail]))
        if detail == 1:
            continue
        n, half = (28 if hi else 9), 0.013
        bm = k.bmesh.new()                         # the strap round the back of the post
        rows = []
        path = [(-r - 0.030, y + 0.012)] + [(-(r + 0.0015) * math.cos(math.pi * i / n), (r + 0.0015) * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(r + 0.030, y + 0.012)]
        path.insert(1, (-r - 0.0015, y + 0.012))
        path.insert(-1, (r + 0.0015, y + 0.012))
        for t in (0.0, 0.003):
            for dz in (-half, half):
                rows.append([bm.verts.new((px * (1 + t / r) if 0 < i < len(path) - 1 else px, py * (1 + t / r) if 1 < i < len(path) - 2 else py + t, z + dz)) for i, (px, py) in enumerate(path)])
        for i in range(len(path) - 1):
            for a, b in ((0, 1), (3, 2), (1, 3), (2, 0)):
                bm.faces.new((rows[a][i], rows[a][i + 1], rows[b][i + 1], rows[b][i]))
        for e in (0, -1):
            bm.faces.new((rows[0][e], rows[1][e], rows[3][e], rows[2][e]))
        k.round_edges(bm, 0.0008, 2 if hi else 0)
        parts.append(k.solid("strap", bm, m["zinc"]))
        for x in (-r - 0.019, r + 0.019):
            parts += k.bolt((x, y + 0.015, z), 0.008, m["zinc"], detail, toward=1)
    if detail in ("hi", 0):
        for z, w in ((DIAMOND_Z + 0.20, 0.215), (DIAMOND_Z - 0.20, 0.215), (PLATE_RAILS[0], 0.24), (PLATE_RAILS[1], 0.24)):
            for x in (-w, w):
                parts.append(k.lathe("rivet", [(0.0065, 0.0), (0.0058, 0.0016), (0.003, 0.0028), (0, 0.0031)], 24 if hi else 8, m["zinc"], "Y", (x, front, z)))
    return k.join(parts, "roo_sign")


def collision():
    """The post and the two sheets, each a plain closed shape."""
    f = -POST / 2 - 0.022
    return [k.lathe("col_foot", [(0, -0.02), (FOOT, -0.02), (FOOT, 0.03), (0, 0.04)], 8, None), k.lathe("col_post", [(0, 0), (POST / 2, 0), (POST / 2, POST_TOP + 0.018), (0, POST_TOP + 0.018)], 8, None),
            k.plate("col_diamond", diamond(0, 2), 0.02, None, f), k.plate("col_plate", panel(0, 1), 0.02, None, f)]


if __name__ == "__main__":
    k.start()
    k.finish(sys.argv[sys.argv.index("--") + 1], build, collision, {
        "id": "roo_sign", "class": "roadside", "size_m": [2 * (HALF - TRIM), TOP + 0.02, 0.290], "origin": "attach",
        "origin_note": "centre of the post at ground level, so a knocked sign swings from the right place; the footing goes 20 mm under",
        "script": "tools/art/assets/roo_sign.py", "references": ["sign-warning-series", "sign-overview"],
        "licence": "own work", "notes": "Sheeting is retroreflective: the game lights it toward the driver at night."}, [1024, 512, 128])
