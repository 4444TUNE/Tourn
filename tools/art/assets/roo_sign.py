"""Kangaroo warning sign (W5-29) with a NEXT .. km plate (W8-17-1) on one post. The first asset built through the Tour'n Aus pipeline.

Every size comes from Main Roads WA: the plate from the stray animal signs guideline (table 2), the post, bolts and fixings from
drawing 8720-0657, the bolt positions from 9220-0180, the clearance and buried footing from 9548-0106, and the sheet thickness and
stamped marks from Specification 601. The kangaroo is our own drawing. Sizes marked "about" are not on a drawing.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "kit"))
import blender_kit as k  # noqa: E402

SIDE, SHEET = 0.750, 0.002                         # diamond side; unbraced sheets are 2 mm aluminium
POST_W, POST_D = 0.075, 0.050                      # rectangular steel post for cyclone country, wide face to the sign
POST_R = 0.005                                     # about: the post's corner radius
PLATE_W, PLATE_H, CLEAR, GAP = 0.750, 0.450, 2.000, 0.025
DIAMOND_BOLTS, PLATE_BOLTS, OVER = 0.450, 0.320, 0.050    # between bolt centres; post top above the top bolt
BURIED = 0.060                                     # the real post goes 600 mm down with its concrete hidden; enough here for a slope
HALF = SIDE / math.sqrt(2)
CORNER = 0.045                                     # about: corner radius of the diamond
TRIM = CORNER * (math.sqrt(2) - 1)                 # how far rounding pulls each corner of the diamond in
PLATE_Z = CLEAR + PLATE_H / 2
DIAMOND_Z = CLEAR + PLATE_H + GAP + HALF
TOP = DIAMOND_Z + HALF - TRIM
POST_TOP = DIAMOND_Z + DIAMOND_BOLTS / 2 + OVER
FRONT = -POST_D / 2 - SHEET                        # the sheet bolts straight onto the post
BOLTS = (DIAMOND_Z + DIAMOND_BOLTS / 2, DIAMOND_Z - DIAMOND_BOLTS / 2, PLATE_Z + PLATE_BOLTS / 2, PLATE_Z - PLATE_BOLTS / 2)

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
                         zinc=k.galvanised("zinc", splash=0.60), alloy=k.painted("alloy", "#B4B6B6", rough=0.38, chips=0.0, dust=0.35, fade=0.05, under="#B4B6B6"),
                         head=k.painted("head", "#9EA2A3", rough=0.45, chips=0.0, dust=0.30, fade=0.05, under="#9EA2A3"),
                         stamp=k.painted("stamp", "#84888A", rough=0.6, chips=0.0, dust=0.3, fade=0.0), cap=k.moulded("cap", "#2B2C2E"), back=k.painted("back", "#A5A8A8", rough=0.42, chips=0.1, dust=0.5, fade=0.05, under="#8C8E8F"))
    return mats.made


mats.made = {}


def diamond(grow, steps):
    h, r = HALF - grow * math.sqrt(2), max(0.004, CORNER - grow)
    return [(p[0], p[1] + DIAMOND_Z) for p in k.rounded_outline([(0, -h), (h, 0), (0, h), (-h, 0)], r, steps)]


def panel(grow, steps):
    w, h, z = PLATE_W / 2 - grow, PLATE_H / 2 - grow, PLATE_Z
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


def fixing(z, m, detail):
    """One M10 bolt through sheet and post: head and nut each sit in an anti-theft cup washer."""
    n, deep = 40 if detail == "hi" else 10, 0.0105
    cup = [(0.0150, 0), (0.0150, deep - 0.0008), (0.0142, deep), (0.0133, deep), (0.0125, deep - 0.0008), (0.0125, 0.0018), (0, 0.0018)]
    if detail != "hi":                             # near version: a plain button; the hex head inside the cup is in its texture
        cup = [(0.0150, 0), (0.0148, deep), (0.0128, deep), (0, deep - 0.0012)]
    parts = []
    for face, toward in ((FRONT - 0.0009, -1), (POST_D / 2 + 0.0018, 1)):
        c = k.lathe("cup", cup, n, m["alloy"], "Y")
        if toward > 0:
            c.data.transform(k.Matrix.Scale(-1, 4, (0, 1, 0)))
            c.data.flip_normals()
        c.data.transform(k.Matrix.Translation((0, face, z)))
        parts.append(c)
        if detail != "hi":
            continue
        parts += k.bolt((0, face + toward * 0.0018, z), 0.010, m["head"], detail, toward)
        # a nylon washer under the head; a steel one under the nut
        r, thick, mat, at = (0.0105, 0.0009, "cap", FRONT) if toward < 0 else (0.0122, 0.0018, "zinc", POST_D / 2 + 0.0018)
        parts.append(k.lathe("washer", [(r, 0), (r, thick), (0, thick)], 32, m[mat], "Y", (0, at, z)))
    end = [(0, 0), (0.0040, 0), (0.0048, 0.0006), (0.0048, 0.014)]     # the thread's end, showing past the nut
    parts.append(k.lathe("thread", end, 24 if detail == "hi" else 6, m["head"], "Y", (0, POST_D / 2 + 0.0165, z)))
    return parts


def stamped(m):
    """The maker's marks punched into the back of each sheet in 10 mm letters: who, when, sheeting class, alloy, sign number. Ours, not a real maker's."""
    out = []
    for text, x, z in (("TNA WA 03/24", 0.15, DIAMOND_Z - 0.215), ("CL400 2/5251-H38", 0.15, DIAMOND_Z - 0.235), ("W5-29", 0.15, DIAMOND_Z - 0.255),
                       ("TNA WA 03/24 CL400", 0.24, PLATE_Z - 0.165), ("2/5251-H38 W8-17-1", 0.24, PLATE_Z - 0.185)):
        w = k.words(text, 0.010, (0, 0, 0), 0.0002, m["stamp"], 1.06)
        w.data.transform(k.Matrix.Translation((x, FRONT + SHEET, z)) @ k.Matrix.Rotation(math.pi, 4, "Z"))
        out.append(w)
    return out


def build(detail):
    m, hi = mats(), detail == "hi"
    steps = {"hi": 14, 0: 5, 1: 2, 2: 0}[detail]
    parts = []
    for shape in (diamond, panel):
        parts.append(k.plate("sheet", shape(0, steps), SHEET, m["back"], FRONT, 0.0004, 1 if hi else 0))
        if hi:
            skin = k.plate("face", shape(0.0005, steps), 0.0002, m["yellow"], FRONT - 0.0001)
            parts += [skin, ring("border", shape(0.012, steps), shape(0.028, steps), 0.0002, m["black"], FRONT - 0.00025)]
    if hi:
        parts.append(k.drawn("roo", roo(), 0.0002, m["black"], FRONT - 0.00025, 10))
        parts.append(k.words("NEXT", 0.118, (0, FRONT - 0.00015, PLATE_Z + 0.070), 0.0002, m["black"], 1.06))
        parts.append(k.words("20 km", 0.118, (0, FRONT - 0.00015, PLATE_Z - 0.080), 0.0002, m["black"], 1.04))
        parts += stamped(m)
    w, d, r = POST_W / 2, POST_D / 2, POST_R
    around = k.rounded_outline([(-w, -d), (w, -d), (w, d), (-w, d)], r, {"hi": 8, 0: 3, 1: 1, 2: 0}[detail])
    rows = [-BURIED] + [POST_TOP * f for f in ((0.33, 0.67, 1.0) if detail != 2 else (1.0,))]
    parts.append(k.tube("post", around, rows, m["zinc"], cuts=(1, 2) if detail != 2 else ()))
    if detail == 2:
        parts.append(k.box("cap", (POST_W, POST_D, 0.004), (0, 0, POST_TOP + 0.002), m["cap"]))
        return k.join(parts, "roo_sign")
    parts.append(k.box("cap", (POST_W + 0.003, POST_D + 0.0006, 0.014), (0, 0.0009, POST_TOP + 0.0030), m["cap"], 0.0025, {"hi": 4, 0: 1, 1: 0}[detail]))
    if detail in ("hi", 0):
        for z in BOLTS:
            parts += fixing(z, m, detail)
    return k.join(parts, "roo_sign")


def collision():
    """The post and the two sheets, each a plain closed shape."""
    return [k.box("col_post", (POST_W, POST_D, POST_TOP), (0, 0, POST_TOP / 2), None),
            k.plate("col_diamond", diamond(0, 2), 0.02, None, FRONT - 0.009), k.plate("col_plate", panel(0, 1), 0.02, None, FRONT - 0.009)]


if __name__ == "__main__":
    k.start()
    k.finish(sys.argv[sys.argv.index("--") + 1], build, collision, {
        "id": "roo_sign", "class": "roadside", "size_m": [2 * (HALF - TRIM), TOP + BURIED, 0.080], "origin": "attach",
        "origin_note": "centre of the post at ground level, so a knocked sign swings from the right place; the post goes 60 mm under for slopes",
        "script": "tools/art/assets/roo_sign.py", "references": ["sign-fixing-wa", "sign-bolts-wa", "sign-install-wa", "sign-stray-animals-wa", "sign-spec-wa", "sign-photo-wa"],
        "sizes_from": ["sign-fixing-wa", "sign-bolts-wa", "sign-install-wa", "sign-stray-animals-wa", "sign-spec-wa"],
        "licence": "own work", "notes": "Sheeting is retroreflective: the game lights it toward the driver at night. Stand it at least 600 mm outside the shoulder."}, [1024, 512, 128])
