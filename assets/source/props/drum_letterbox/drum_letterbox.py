"""A station letterbox: a 44-gallon (205 litre) drum on its side on a bush post, tied down with twitched fencing wire.

The drum is the only bought part, so it is the only part with a real size: 880 mm long, 584 mm over the rims and 597 mm over the
rolling hoops, with its ends set back 21 mm. Those figures are from drum suppliers' listings and Wikipedia as quoted in search results;
the pages themselves have not been opened. Everything else is made on the farm from what was lying around, so its sizes are ours.
The front holds a lid at 1.15 m, a height a postie can reach from a ute window.
"""
import math

import factory as k

LENGTH, BODY, HOOP, RIM, SET_BACK = 0.880, 0.2865, 0.2985, 0.2920, 0.021      # drum: length, then radii
HOOP_AT = 0.147                                    # about: hoops sit a third of the way along
AXIS = 1.150
POST, BURIED = 0.090, 0.060                        # bush post radius, and how far it goes under for slopes
BEAM_W, BEAM_H, BEAM_L = 0.100, 0.075, 0.800
SEAT = 0.035                                       # timber left under the drum at the bottom of each saddle
SADDLE = (0.460, 0.045, 0.110)
SADDLE_AT, WIRE_AT = 0.290, 0.226
BEAM_TOP = AXIS - BODY - SEAT
POST_TOP = BEAM_TOP - BEAM_H
FACE = -LENGTH / 2 + SET_BACK                      # the front end of the drum, inside its rim
LID, LID_THICK, CHORD = 0.236, 0.008, 0.186        # lid radius; its top is cut straight for the hinges
LID_FACE = FACE - LID_THICK
REACH = 0.034                                      # how far the handle stands off the lid

KNOCKS = [((0.21, -0.02, AXIS + 0.20), 0.13, (-0.012, 0, -0.012)), ((-0.27, 0.27, AXIS + 0.09), 0.12, (0.011, 0, -0.003)),
          ((0.28, -0.30, AXIS - 0.04), 0.09, (-0.011, 0, 0.002)), ((-0.16, -0.31, AXIS + 0.24), 0.10, (0.006, 0, -0.012))]


def drum(paint, detail):
    """The shell, turned in one piece: set-back ends, rolled rims, two swaged hoops, then knocked about."""
    hi, half = detail == "hi", LENGTH / 2
    if detail == 2:                                          # past 50 m: a plain cylinder, turned so a flat faces up
        r = (BODY + HOOP) / 2
        return k.lathe("drum", [(0, FACE - 0.004), (r, FACE - 0.004), (r, half), (0, half)], 7, paint, "Y", (0, 0, AXIS), cuts=(1, 2))
    rim = {"hi": [(BODY, .416), (.2885, .4195), (.2915, .4225), (RIM, .426), (RIM, .4345), (.2908, .4380), (.2880, .4398), (.2840, .4398), (.2812, .4380), (.2800, .4345), (.2800, .4230), (.2785, .4202), (.2750, .4190)],
           0: [(BODY, .418), (RIM, .424), (RIM, .4370), (.2885, .4400), (.2810, .4400), (.2775, .4190)], 1: [(BODY, .420), (RIM, .4400), (.2800, .4400), (.2780, .4190)]}[detail]
    bead = {"hi": [(BODY, .030), (.2872, .024), (.2900, .018), (.2950, .011), (.2978, .005), (HOOP, 0)], 0: [(BODY, .024), (HOOP, .004)], 1: [(BODY, .022), (HOOP, 0)]}[detail]
    hoop = lambda c: [(r, c - d) for r, d in bead] + [(r, c + d) for r, d in bead[::-1] if d]
    fill = lambda a, b: [(BODY, a + (b - a) * i / n) for n in [{"hi": 14, 0: 2, 1: 1}[detail]] for i in range(1, n)]
    half_rows = [(0, FACE * -1)] + ([(.10, .419), (.20, .419), (.255, .419)] if hi else []) + rim[::-1]
    side = hoop(-HOOP_AT) + fill(-HOOP_AT + .03, HOOP_AT - .03) + hoop(HOOP_AT)
    profile = [(r, -h) for r, h in half_rows] + fill(-.416, -HOOP_AT - .03) + side + fill(HOOP_AT + .03, .416) + half_rows[::-1]
    cuts = [i for i, (r, h) in enumerate(profile) if abs(abs(h) - .419) < 1e-6 and .2 < r < .28] + [i for i, (r, h) in enumerate(profile) if r == BODY and abs(abs(h) - .026) < .005]
    o = k.lathe("drum", profile, {"hi": 128, 0: 36, 1: 16}[detail], paint, "Y", (0, 0, AXIS), cuts=cuts)
    return k.dents(o, KNOCKS) if detail in ("hi", 0) else o


def bungs(m):
    """The two threaded filler plugs, on the end that is now the back. Detailed version only; the game versions carry them as texture."""
    out = []
    for x, z, r in ((0.0, 0.205, 0.034), (0.0, -0.205, 0.019)):
        plug = [(r * 1.18, 0), (r * 1.15, .0022), (r * 1.02, .0026), (r, .0046), (r * .74, .0050), (r * .70, .0020), (0, .0018)]
        b = k.lathe("bung", plug, 64, m["paint"], "Y")
        b.data.transform(k.Matrix.Translation((x, -FACE - 0.0002, AXIS + z)) @ k.Matrix.Rotation(math.pi, 4, "Z"))
        out.append(b)
        out.append(k.box("bar", (r * 1.36, 0.0036, r * 0.30), (x, -FACE + 0.0030, AXIS + z), m["paint"], 0.0008, 3))
    return out


def lid_outline(steps, grow=0.0):
    """A disc with its top cut straight for the hinges, as (x, z)."""
    r, top = LID + grow, CHORD + grow
    a0 = math.asin(top / r)
    return [(r * math.cos(a), AXIS + r * math.sin(a)) for a in (math.pi - a0 + (math.pi + 2 * a0) * i / steps for i in range(steps + 1))]


def front(m, name, detail):
    """The lid, its two hinges and bent-rod handle, and the property's name brushed on by hand."""
    if detail == 2:
        return []
    hi, steps = detail == "hi", {"hi": 96, 0: 26, 1: 12}[detail]
    parts = [k.plate("lid", lid_outline(steps), LID_THICK, m["paint"], LID_FACE, 0.0022, {"hi": 4, 0: 1}.get(detail, 0))]
    if hi:
        for text, z in zip(name, (0.062, -0.066)):
            parts.append(k.words(text, 0.078, (0.004, LID_FACE - 0.0001, AXIS + z), 0.0004, m["letters"], 1.12, hand=0.0075))
    for x in (-0.072, 0.072) if detail != 1 else ():         # past 10 m the hinges are only in the texture
        z, y = AXIS + CHORD + 0.005, LID_FACE - 0.0022
        for up in (0.019, -0.019):
            parts.append(k.box("leaf", (0.056, 0.0022, 0.031), (x, y + (0.0011 if up < 0 else LID_THICK + 0.0011), z + up), m["zinc"], 0.0007, 2 if hi else 0))
            if hi:
                for dx in (-0.018, 0.018):
                    parts.append(k.lathe("rivet", [(0, .0024), (.0030, .0020), (.0044, .0008), (.0046, 0)][::-1], 20, m["zinc"], "Y", (x + dx, y + (0 if up < 0 else LID_THICK), z + up)))
        parts.append(k.lathe("pin", [(0, -.029), (.0048, -.029), (.0048, .029), (0, .029)], 20 if hi else 6, m["zinc"], "X", (x, y + 0.001, z)))
    w, z, bends = 0.058, AXIS - 0.172, {"hi": 8, 0: 2, 1: 1}[detail]
    path = [(-w, LID_FACE + 0.001, z)]
    for s in (-1, 1):                                        # out from the lid, round the bend, across, round and back
        c, r = (s * (w - 0.014), LID_FACE - REACH + 0.018), 0.014
        arc = [(c[0] + s * r * math.cos(t), z, c[1] - r * math.sin(t)) for t in (math.pi / 2 * i / bends for i in range(bends + 1))]
        path += [(x, y, zz) for x, zz, y in (arc if s < 0 else arc[::-1])]
    path.append((w, LID_FACE + 0.001, z))
    parts.append(k.wire("handle", [path], 0.004, m["rust"], {"hi": 20, 0: 6, 1: 4}[detail], cut=4))
    return parts


def rest(m, detail):
    """The bush timber: a round post, a sawn bearer, and two saddles cut to the drum."""
    hi, seg, parts = detail == "hi", {"hi": 72, 0: 18, 1: 8, 2: 4}[detail], []
    rows = {"hi": 60, 0: 4, 1: 2, 2: 1}[detail]
    lean = lambda t: POST * (1.06 - 0.10 * t)
    shaft = [(lean(i / rows), -BURIED + (POST_TOP + BURIED - 0.006) * i / rows) for i in range(rows + 1)]
    top = POST_TOP + (0.005 if detail != 2 else 0)           # let into the bearer, so no daylight shows between them
    crown = [(lean(1) - 0.006, top), (0, top)] if detail != 2 else [(0, top)]
    post = k.lathe("post", [(0, -BURIED)] + shaft + crown, seg, m["post"], cuts=(1, rows + 1))
    parts.append(k.roughen(post, 0.10, 0.007 if detail != 2 else 0.0, 4, (1, 1, 6)))
    steps = {"hi": 4, 0: 1, 1: 0, 2: 0}[detail]
    parts.append(k.box("bearer", (BEAM_W, BEAM_L, BEAM_H), (0, 0, BEAM_TOP - BEAM_H / 2), m["bearer"], 0.004, steps))
    if hi:
        parts[-1] = k.roughen(parts[-1], 0.05, 0.0015, 6, (1, 8, 1))
    n = {"hi": 28, 0: 8, 1: 4, 2: 1}[detail]
    w, top = SADDLE[0] / 2, BEAM_TOP + SADDLE[2]
    half = math.asin(math.sqrt(1 - ((AXIS - top) / BODY) ** 2))
    dip = [(BODY * math.sin(t), AXIS - BODY * math.cos(t)) for t in (half - 2 * half * i / n for i in range(n + 1))]
    shape = [(-w, BEAM_TOP), (w, BEAM_TOP), (w, top)] + dip + [(-w, top)]
    for y in (-SADDLE_AT, SADDLE_AT):
        if detail == 2:                                      # only the corner that shows either side of the drum
            parts.append(k.box("saddle", (SADDLE[0], SADDLE[1], SADDLE[2]), (0, y, BEAM_TOP + SADDLE[2] / 2), m["saddle"]))
            continue
        parts.append(k.plate("saddle", shape, SADDLE[1], m["saddle"], y - SADDLE[1] / 2, 0.003, {"hi": 3}.get(detail, 0)))
    if detail in ("hi", 0):
        for s in (-1, 1):                                    # an angle bracket each side holds the bearer to the post
            y, t = s * (POST - 0.001), 0.006
            parts.append(k.box("leg", (0.050, t, 0.100), (0, y + s * t / 2, POST_TOP - 0.050), m["zinc"], 0.0015, 3 if hi else 0))
            parts.append(k.box("foot", (0.050, 0.100, t), (0, y + s * 0.050, POST_TOP - t / 2), m["zinc"], 0.0015, 3 if hi else 0))
            for z in (-0.034, -0.078):
                b = k.lathe("coach_bolt", [(.013, 0), (.0125, .003), (.0085, .0062), (0, .0075)] if hi else [(.013, 0), (.0115, .0045), (0, .0075)], 28 if hi else 6, m["rust"], "Y")
                b.data.transform(k.Matrix.Translation((0, y + s * t, POST_TOP + z)) @ k.Matrix.Rotation(math.pi if s > 0 else 0, 4, "Z"))
                parts.append(b)
    return parts


def ties(m, detail):
    """Two loops of doubled wire over the drum and under the bearer, pulled tight with a twist at the side."""
    if detail == 2:
        return []
    hi, parts = detail == "hi", []
    thick = 0.0021 if hi else 0.0042
    r, low, x = BODY + thick, BEAM_TOP - BEAM_H - thick, BEAM_W / 2 + thick
    far = math.hypot(x, AXIS - low)
    a = math.atan2(low - AXIS, x) + math.acos(r / far)        # where the straight run leaves the drum
    n = {"hi": 90, 0: 18, 1: 6}[detail]
    over = [(r * math.cos(t), AXIS + r * math.sin(t)) for t in (a + (math.pi - 2 * a) * i / n for i in range(n + 1))]
    drop = [(over[-1][0] + (-x - over[-1][0]) * f, over[-1][1] + (low - over[-1][1]) * f) for f in ((.25, .5, .75, 1) if hi else (1,))]
    loop = over + drop + [(-p, q) for p, q in drop[::-1]]
    for y in (-WIRE_AT, WIRE_AT):
        strands = (-0.0023, 0.0023) if hi else (0,)
        parts.append(k.wire("tie", [[(p, y + d, q) for p, q in loop] for d in strands], thick, m["wire"], {"hi": 10, 0: 4, 1: 3}[detail], closed=True, cut=12 if hi else 5))
        if detail != 1:
            at, run, turns = (over[0][0] * 0.62 + x * 0.38, y, over[0][1] * 0.62 + low * 0.38), 0.060, 5
            steps = 60 if hi else 3
            twist = [[(at[0] + run * t + c * 0.0024 * math.cos(turns * 6.283 * t) * hi, at[1] + c * 0.0024 * math.sin(turns * 6.283 * t) * hi, at[2] - 0.012 * t * t) for t in (i / steps for i in range(steps + 1))]
                     for c in ((-1, 1) if hi else (0,))]
            parts.append(k.wire("twitch", twist, thick, m["wire"], 8 if hi else 4, cut=15 if hi else 9))
    return parts


def build(detail, paint="#3D6A86", name=("EMU", "BORE"), letters="#DDD8CB"):
    low = AXIS - BODY + 0.06                                 # the wet side of a drum lying down is its belly
    m = {"paint": k.worn_paint("paint", paint, rust=0.56, low=low, dust=0.30, fade=0.34, splash=0.4),
         "letters": k.worn_paint("letters", letters, rust=0.24, dust=0.35, fade=0.1, rough=0.62, film=True), "zinc": k.galvanised("zinc", 0.45),
         "rust": k.rusted("rust"), "wire": k.fence_wire("wire"), "post": k.timber("post", "Z", splash=0.45, dust=0.2, checks=0.7),
         "bearer": k.timber("bearer", "Y", splash=0), "saddle": k.timber("saddle", "X", splash=0)}
    return k.join([drum(m["paint"], detail)] + front(m, name, detail) + rest(m, detail) + ties(m, detail) + (bungs(m) if detail == "hi" else []), "drum_letterbox")


def collision():
    return [k.collision.lying("drum", HOOP, LENGTH, (0, 0, AXIS)), k.collision.upright("post", POST, POST_TOP + BURIED, (0, 0, -BURIED)),
            k.collision.block("bearer", (BEAM_W, BEAM_L, BEAM_H), (0, 0, BEAM_TOP - BEAM_H / 2))]


TEXTURES = [1024, 512, 128]
VARIANTS = {"drum_letterbox_cream": {"paint": "#C9BB95", "name": ("LOT", "14"), "letters": "#2B2F33"}}
RECORD = {
    "id": "drum_letterbox", "class": "roadside", "size_m": [2 * HOOP, round(AXIS + HOOP + BURIED, 4), round(LENGTH / 2 - LID_FACE + REACH, 4)], "origin": "attach",
    "origin_note": "centre of the post at ground level; the post goes 60 mm under for slopes; the lid faces the road",
    "references": ["drum-listing"], "sizes_from": "the drum is 880 x 597 mm from supplier listings read only through search results; the post, bearer and lid are farm-made, so their sizes are ours",
    "licence": "own work", "notes": "The names on the lids are made up. No fuel company's colours or marks."}
