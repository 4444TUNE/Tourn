"""The Gibber Wagon's painted body: one skin, and every panel cut out of it.

Axes: x to the car's left, y backwards, z up; the middle of the wheelbase, on the ground, is zero. `u` runs along the side and carries on round both corners.
"""
import functools
import math

import factory as k
from factory import bodywork as b

AXLE, TYRE = 1.485, 0.394                                      # from vehicles.json: half the wheelbase, tyre radius
HALF = 0.900                                                  # widest part of the sheet metal; the flares take it to 0.965
NOSE, TAIL, FRONT_TURN, REAR_TURN = -2.215, 2.330, -2.095, 2.225   # front and back faces, and where the side starts to go round the corner
SILL, SHUT, WAIST, EAVE = 0.470, 1.046, 1.236, 1.780           # heights: bottom of the doors, bonnet shut line, bottom of the glass, gutter
SCREEN_FOOT, SCREEN_HEAD = (-0.900, 1.232), (-0.480, 1.782)    # windscreen centre line: (y, z)
GAP = 0.0042                                                  # between panels
ARCH = (0.470, 0.462)                                         # wheel opening: half length, height above the axle

SIDE = b.through([(.38, .085), (.43, .050), (.47, .030), (.56, .010), (.72, .001), (.94, 0), (1.040, .0005), (1.048, .002), (1.062, .0115), (1.17, .0150), (1.206, .0190), (1.224, .0290), (1.238, .0350), (1.50, .0690), (1.80, .1170)])
FRONT = b.through([(.45, .030), (.62, 0), (.90, .004), (1.046, .018), (1.12, .034)])
REAR = b.through([(.42, .030), (.50, .006), (.62, 0), (1.040, .0005), (1.048, .002), (1.062, .0110), (1.205, .0150), (1.224, .0240), (1.240, .0300), (1.80, .1300)])
CREASES = (.56, 1.0465, 1.054, 1.062, 1.206, 1.224, 1.240)


def narrow(y):
    """How much the side has come in at y, and how fast."""
    f, r = max(0, -1.0 - y), max(0, y - 1.1)
    return .030 * f * f + .018 * r * r, -.060 * f + .036 * r


def corner(sign, turn, face, bow):
    """The plan line from the side, round a corner, to the middle of the front or back face. Returns the outline as (arc length, x, y, nx, ny, share turned)."""
    inn, slope = narrow(turn)
    x, y, lean = HALF - inn, turn, math.atan(slope * sign)      # lean: how far the side already points inwards here
    left = math.pi / 2 - lean - bow                             # what the corner still has to turn
    r = (sign * (face - turn)) / (1.0 + 0.0) * 0.94
    out, s, a = [], 0.0, lean
    for i in range(41):
        ang = lean + left * i / 40
        nx, ny = math.cos(ang), sign * math.sin(ang)
        cx, cy = x - r * math.cos(lean), y - sign * r * math.sin(lean)
        out.append((r * left * i / 40, cx + r * nx, cy + r * ny, nx, ny, i / 40))
    s, x1, y1 = out[-1][0], out[-1][1], out[-1][2]
    big = x1 / math.sin(bow)
    for i in range(1, 31):
        ang = math.pi / 2 - bow + bow * i / 30
        nx, ny = math.cos(ang), sign * math.sin(ang)
        out.append((s + big * bow * i / 30, big * nx if i < 30 else 0.0, y1 + sign * big * (math.sin(ang) - math.cos(bow)), nx, ny, 1.0))
    return out


FRONT_LINE, REAR_LINE = corner(-1, FRONT_TURN, NOSE, math.radians(4.0)), corner(1, REAR_TURN, TAIL, math.radians(2.4))
NOSE_END, TAIL_END = FRONT_TURN - FRONT_LINE[-1][0], REAR_TURN + REAR_LINE[-1][0]


def plan(u):
    """Where the outline is at u: x, y, the way out, and how far round a corner (0 side, 1 end)."""
    for line, start, sign in ((FRONT_LINE, FRONT_TURN, -1), (REAR_LINE, REAR_TURN, 1)):
        s = sign * (u - start)
        if s > 0:
            i = min(range(len(line) - 1), key=lambda i: 0 if line[i][0] <= s <= line[i + 1][0] else 1 + abs(line[i][0] - s))
            a, c = line[i], line[i + 1]
            t = (s - a[0]) / (c[0] - a[0])
            v = [p + (q - p) * t for p, q in zip(a, c)]
            n = math.hypot(v[3], v[4])
            return v[1], v[2], v[3] / n, v[4] / n, v[5], sign
    inn, slope = narrow(u)
    n = math.hypot(1, slope)
    return HALF - inn, u, 1 / n, slope / n, 0.0, 0


def side(u, v):
    """The skin of the left side, front corner to rear corner. Higher up, each corner moves in bodily, so it keeps its roundness."""
    x, y, nx, ny, turned, end = plan(u)
    back = y > 0
    inn, deep = SIDE(v), (REAR if back else FRONT)(v)
    near = b.ease(REAR_TURN - .55, REAR_TURN, u) if back else b.ease(-(FRONT_TURN + .55), -FRONT_TURN, -u)
    if end:
        near = 1.0
        full = (REAR_LINE if back else FRONT_LINE)[40][1]
        inn *= min(1.0, x / full)
    return x - inn, y - (deep if back else -deep) * near, v


def _across(line):
    xs = [(p[1], p[0]) for p in line][::-1]
    return b.through([(x, s) for i, (x, s) in enumerate(xs) if i == 0 or x > xs[i - 1][0] + 1e-6])


FRONT_AT, REAR_AT = _across(FRONT_LINE), _across(REAR_LINE)


def front(u, v):
    """The front face, u = x."""
    x, y, z = side(FRONT_TURN - FRONT_AT(abs(u)), v)
    return math.copysign(x, u) if u else 0.0, y, z


def rear(u, v):
    """The back face, u = -x."""
    x, y, z = side(REAR_TURN + REAR_AT(abs(u)), v)
    return math.copysign(x, -u) if u else 0.0, y, z


# --- bonnet, roof and windscreen ---------------------------------------------------------------------------------------------------------------------------------
def edge_at(y, v):
    """Half the car's width at y and height v, following the corner round at the nose."""
    if y >= FRONT_TURN:
        return side(y, v)[0]
    lo, hi = 0.0, FRONT_LINE[-1][0]
    for _ in range(26):
        mid = (lo + hi) / 2
        if side(FRONT_TURN - mid, v)[1] > y:
            lo = mid
        else:
            hi = mid
    return side(FRONT_TURN - lo, v)[0]


LIP = FRONT_LINE[40][2] + .004                                # where the bonnet stops, measured at the corner; the middle bows forward with the face


def bonnet_top(y):
    """Height of the bonnet's shoulders, front to back."""
    return b.through([(LIP, 1.052), (LIP + .005, 1.070), (LIP + .018, 1.088), (LIP + .050, 1.103), (LIP + .11, 1.112), (-1.98, 1.119), (-1.5, 1.154), (-0.90, 1.184)])(y)


WRAP = 0.16                                                   # share of the bonnet's pattern that goes down over each shoulder
RAISED = (0.55, 0.60)                                         # the edge of its raised middle, as shares of the flat part


@functools.lru_cache(None)
def bonnet_shoulder(y):
    """A slice from the shut line up over the shoulder, as (length, x, z)."""
    top = max(bonnet_top(y), SHUT + .0022)
    r = min(.050, (top - SHUT) * .92)
    foot = [(edge_at(y, SHUT + (top - r - SHUT) * i / 5), SHUT + (top - r - SHUT) * i / 5) for i in range(6)]
    x0, z0 = foot[-1]
    pts = foot + [(x0 - r + r * math.cos(a), z0 + r * math.sin(a)) for a in (math.radians(88) * i / 9 for i in range(1, 10))]
    s, out = 0.0, []
    for i, p in enumerate(pts):
        s += math.dist(p, pts[i - 1]) if i else 0
        out.append((s, *p))
    return out


def bonnet(u, v):
    """u across the pattern from the right shut line to the left, v = y."""
    sec, t = bonnet_shoulder(round(v, 6)), 1 - abs(u) / BONNET_HALF
    if t < WRAP:
        s, i = t / WRAP * sec[-1][0], 0
        while i < len(sec) - 2 and sec[i + 1][0] < s:
            i += 1
        a, c = sec[i], sec[i + 1]
        k_ = (s - a[0]) / (c[0] - a[0])
        x, z = a[1] + (c[1] - a[1]) * k_, a[2] + (c[2] - a[2]) * k_
    else:
        q = 1 - (t - WRAP) / (1 - WRAP)
        x = sec[-1][1] * q
        z = sec[-1][2] + (.001 + .015 * b.ease(LIP, LIP + .25, v)) * (1 - q * q) + .011 * b.ease(LIP + .07, LIP + .30, v) * (1 - b.ease(*RAISED, q))
    edge = FRONT_LINE[40][1]
    nose = (side(FRONT_TURN - FRONT_AT(min(x, edge)), SHUT)[1] - side(FRONT_TURN - FRONT_AT(edge), SHUT)[1]) * b.ease(1.75, -LIP, -v)
    return math.copysign(x, u) if u else 0.0, v + nose, z


BONNET_HALF = 0.88
BONNET_FLAT = BONNET_HALF * (1 - WRAP)

ROOF_FRONT, ROOF_BACK = SCREEN_HEAD[0] - .004, side(REAR_TURN + REAR_LINE[40][0], EAVE)[1]
ROOF_HIGH = 0.086


@functools.lru_cache(None)
def roof_half(y):
    """Half the roof's width: the gutter line, followed round the back corners."""
    lo, hi = 0.8, REAR_TURN + REAR_LINE[40][0]
    if y < lo + .1:
        return side(max(y, -1.0), EAVE)[0] - .003
    for _ in range(26):
        mid = (lo + hi) / 2
        if side(mid, EAVE)[1] < y:
            lo = mid
        else:
            hi = mid
    return side(lo, EAVE)[0] - .003


def roof(u, v):
    """The roof, u across from the right gutter to the left in metres of a middle slice, v = y."""
    w, a = roof_half(round(v, 6)), abs(u) / ROOF_HALF
    swell = lambda d, long: math.sqrt(max(0.0, 1 - (1 - min(1.0, max(0.0, d / long))) ** 2))
    h = ROOF_HIGH * (.12 + .88 * swell(v - ROOF_FRONT, .24)) * (.10 + .90 * swell(ROOF_BACK - v, .15))
    turn = math.pi / 2 * (a ** 1.55 * .62 + a * .38)          # a squarish arch, its points spread evenly along it
    n = 2 / 3.6
    x, z = w * math.sin(turn) ** n if turn > 0 else 0.0, h * max(0.0, math.cos(turn)) ** n
    y = v + .060 * (x / .84) ** 2 * (1 - b.ease(ROOF_FRONT, ROOF_FRONT + .6, v)) + .012 * (1 - (x / .70) ** 2 if x < .70 else 0) * b.ease(ROOF_BACK - .3, ROOF_BACK, v)
    return math.copysign(x, u) if u else 0.0, y, EAVE + .004 + z


ROOF_HALF = 0.80
BONNET_BACK = -0.985


def screen(u, v):
    """The windscreen: u = x at its foot, v = distance up the glass."""
    t = v / SCREEN_LONG
    y = SCREEN_FOOT[0] + (SCREEN_HEAD[0] - SCREEN_FOOT[0]) * t
    z = SCREEN_FOOT[1] + (SCREEN_HEAD[1] - SCREEN_FOOT[1]) * t
    x = u * (1 - .092 * t)
    bow = .062 * (x / .84) ** 2
    return x, y + bow - .010 * math.sin(math.pi * t), z + .006 * math.sin(math.pi * t) - .008 * (x / .84) ** 2


SCREEN_LONG = math.dist(SCREEN_FOOT, SCREEN_HEAD)


# --- outlines ----------------------------------------------------------------------------------------------------------------------------------------------------
def arch(at, grow, start, end, steps, flat=2.45):
    """Part of a wheel opening, slightly squared off like a pressed one: degrees from straight back, over the top."""
    out = []
    for i in range(steps + 1):
        a = math.radians(start + (end - start) * i / steps)
        c, s = math.cos(a), math.sin(a)
        q = (abs(c) ** flat + abs(s) ** flat) ** (-1 / flat)
        out.append((at + (ARCH[0] + grow) * q * c, TYRE + (ARCH[1] + grow) * q * s))
    return out


def cut_at(pts, low):
    """Trim an arch so it starts and ends at height `low`."""
    return [p for p in pts if p[1] > low + 0.004]


class Outline:
    """Every painted panel as an outline on its skin, for one detail level."""

    def __init__(self, detail):
        self.n = {0: 5, 1: 2, 2: 1}[detail]                    # facets round a panel corner
        self.arch = {0: 22, 1: 10, 2: 5}[detail]
        g = GAP / 2
        self.door_front, self.pillar, self.door_back = -0.752, 0.272, 1.139
        slope = (SCREEN_HEAD[0] - SCREEN_FOOT[0]) / (SCREEN_HEAD[1] - SCREEN_FOOT[1])
        self.slant = lambda v, off: SCREEN_FOOT[0] + slope * (v - SCREEN_FOOT[1]) + off
        top = EAVE - .014
        n = self.n
        df, p, db = self.door_front, self.pillar, self.door_back
        knee = 1.232 + (df - self.slant(1.232, .098)) / slope    # where the door's front edge starts to follow the windscreen
        self.front_door = b.shape([(df + g, SILL, .030), (p - g, SILL, .030), (p - g, top, .022), (self.slant(top, .098) + g, top, .030), (df + g, knee, .10)], n)
        self.front_glass = b.shape([(-.655, WAIST + .030, .016), (p - .052, WAIST + .030, .026), (p - .052, top - .045, .034), (self.slant(top - .045, .152), top - .045, .040), (self.slant(1.345, .152), 1.345, .020)], n)
        low = cut_at(arch(AXLE, .052, 178, 100, self.arch), SILL + .02)
        low = [q for q in low if q[0] < db - g - .004]
        self.rear_door = b.shape([(p + g, SILL, .030), (low[0][0] - .012, SILL, .022)] + low + [(db - g, low[-1][1] + .03), (db - g, top, .022), (p + g, top, .022)], n)
        self.rear_glass = b.shape([(p + .052, WAIST + .030, .026), (db - .050, WAIST + .030, .026), (db - .050, top - .045, .034), (p + .052, top - .045, .034)], n)
        # guard: from the door round to the lamps. It stops at the bonnet's shut line and drops behind the bumper
        self.lamp_edge = FRONT_TURN - FRONT_AT(.700)
        over = cut_at(arch(-AXLE, 0, 2, 178, self.arch * 2), .505)
        self.guard = b.shape([(self.lamp_edge, .600), (over[-1][0], .600)] + [q for q in over[::-1] if q[1] > .600] + [(over[0][0], SILL + .01, .01), (df - g, SILL, .030), (df - g, knee - .004, .05), (self.slant(1.222, .040), 1.222, .01), (BONNET_BACK + g, 1.176, .01), (BONNET_BACK + g, SHUT - g, .004), (self.lamp_edge, SHUT - g, .004)], n)
        # quarter: from the back door round to the tailgate, with the last window in it
        self.gate_edge = REAR_TURN + REAR_AT(.700)
        ge = self.gate_edge
        over = arch(AXLE, 0, 2, 178, self.arch * 2)
        inner = [q for q in arch(AXLE, .052 + GAP, 100, 178, self.arch)[::-1] if q[0] < db + g - .004 and q[1] > SILL + .02]
        behind = [q for q in over if q[1] > .530]
        self.quarter = b.shape([(ge, .530, .01), (behind[0][0], .530)] + behind + [(inner[0][0] + .004, SILL + .03)] + inner + [(db + g, inner[-1][1] + .034), (db + g, top, .022), (ge, top, .02)], n)
        self.quarter_glass = b.shape([(db + .056, WAIST + .030, .030), (REAR_TURN - .105, WAIST + .030, .055), (REAR_TURN - .135, top - .045, .055), (db + .056, top - .045, .034)], n)
        w = .700 - GAP
        self.gate = b.shape([(-w, .545, .022), (w, .545, .022), (w, 1.196, .012), (-w, 1.196, .012)], n)
        self.hatch = b.shape([(-w, 1.196 + GAP, .012), (w, 1.196 + GAP, .012), (w, top + .010, .045), (-w, top + .010, .045)], n)
        self.hatch_glass = b.shape([(-w + .062, WAIST + .044, .040), (w - .062, WAIST + .044, .040), (w - .075, top - .050, .060), (-w + .075, top - .050, .060)], n)
        self.face = b.shape([(-.700, .600), (.700, .600), (.700, SHUT - g - .001), (-.700, SHUT - g - .001)], n)
        self.mouth = b.shape([(-.672, .705, .045), (.672, .705, .045), (.672, 1.010, .030), (-.672, 1.010, .030)], n)


def shell(m, detail):
    """Every painted panel, doors shut. Returns {bone: [parts]}."""
    o = Outline(detail)
    step = {0: .095, 1: .21, 2: .6}[detail]
    kw = dict(step=step, roll=.0032 if detail == 0 else 0, steps={0: 2}.get(detail, 0), turn={0: .034, 1: .02, 2: 0}[detail])
    rows = CREASES if detail == 0 else CREASES[1::2] if detail == 1 else (1.046, 1.236)
    paint, out = m["paint"], {}
    add = lambda bone, *parts: out.setdefault(bone, []).extend(parts)
    pane = lambda name, skin, line, holes=(), **more: b.panel(name, skin, line, paint, holes, **{**kw, "rows": rows, **more})
    hole = lambda *h: h
    add("door_front_l", pane("front_door", side, o.front_door, hole(o.front_glass)))
    add("door_rear_l", pane("rear_door", side, o.rear_door, hole(o.rear_glass)))
    add("body", *b.both(pane("guard", side, o.guard), pane("quarter", side, o.quarter, hole(o.quarter_glass))))
    add("tailgate", pane("gate", rear, o.gate, turn=min(kw["turn"], .03)))
    add("hatch", pane("hatch", rear, o.hatch, hole(o.hatch_glass)))
    add("body", pane("face", front, o.face, (o.mouth,), rows=(.9,)))
    g = GAP / 2
    lid = b.shape([(-BONNET_HALF + g, BONNET_BACK - g, .02), (-BONNET_HALF + g, LIP, .004), (BONNET_HALF - g, LIP, .004), (BONNET_HALF - g, BONNET_BACK - g, .02)][::-1], o.n)
    curl = [BONNET_HALF * (1 - WRAP * q) for q in ((.35, .48, .60, .72, .84, .97) if detail == 0 else (.45, .75, .97))] if detail != 2 else [BONNET_HALF * (1 - WRAP * .97)]
    curl += [BONNET_FLAT * q for q in (RAISED if detail != 2 else ())]
    add("bonnet", pane("bonnet", bonnet, lid, rows=[LIP + q for q in (.005, .012, .024, .045, .070, .110, .16, .22, .30)] if detail == 0 else (LIP + .02, LIP + .07, LIP + .28) if detail == 1 else (LIP + .05,), cols=[q * w for q in curl for w in (-1, 1)]))
    top = b.shape([(-ROOF_HALF, ROOF_FRONT), (ROOF_HALF, ROOF_FRONT), (ROOF_HALF, ROOF_BACK), (-ROOF_HALF, ROOF_BACK)], 0)
    bends = [.5, .6, .68, .73, .765, .785] if detail == 0 else [.62, .75] if detail == 1 else [.7]
    near = (.004, .012, .028, .052, .085, .13, .18, .24) if detail == 0 else (.02, .08, .2) if detail == 1 else (.012, .08)
    far = (.004, .012, .028, .055, .095, .15) if detail == 0 else (.02, .07, .15) if detail == 1 else (.012, .07)
    add("body", pane("roof", roof, top, rows=[ROOF_FRONT + q for q in near] + [ROOF_BACK - q for q in far], cols=[w * q for q in bends for w in (-1, 1)], turn=0, roll=0, steps=0))
    return out, o
