"""The Gibber Wagon's painted body: panel for panel a 1989 Nissan Patrol GQ (Y60) ST long wagon.

Every number here is read off photographs of real cars, solved to true scale: design/art/measured/gq-wagon.json, .solved.json and README.md beside them.

Axes: x to the car's left, y backwards, z up; the middle of the wheelbase, on the ground, is zero. The body is drawn standing level. The real car sits a little nose-down,
15.5 mm in every metre, and gibber_wagon.py tips it at the end. `u` runs along the side and carries on round the back corner; `v` is height, except over the front guard.
"""
import functools
import math

import factory as k
from factory import bodywork as b

AXLE, TYRE = 1.485, 0.394                                      # half the wheelbase, tyre radius
RAKE = 0.0155                                                 # how far the body rises for each metre back
SILL, CREASE, BELT, HEAD, GUTTER = 0.486, 1.012, 1.184, 1.668, 1.684    # bottom of the doors, top of the waist crease (where the two colours meet), foot of the window frames, top of the doors, roof gutter
GAP = 0.0045                                                  # between panels
PILLAR, DOOR_BACK, SPLIT = 0.252, 1.186, 0.135                # shut lines: between the doors, behind the back door, between the two rear doors
TURN, ROUND = 2.06, 0.42                                      # where the side starts to go round the back corner, and how much u that takes
OVER, WING = 1.06, 1.30                                       # above OVER the front guard's v runs over its shoulder, and reaches the bonnet at WING

# --- the section --------------------------------------------------------------------------------------------------------------------------------------------------
SECTION = b.through([(.40, .772), (.44, .790), (.484, .804), (.516, .812), (.556, .8225), (.596, .830), (.628, .8345), (.70, .8375), (.736, .840), (.796, .843), (.856, .8455), (.936, .8435), (.976, .842), (1.036, .829),
                     (1.076, .824), (1.116, .817), (1.150, .8075), (1.166, .7985), (1.177, .786), (1.184, .7755), (1.192, .770), (1.68, .687)])


def folded(points):
    """Straight runs between (x, y) points: flat pressings that meet at a sharp fold."""
    def f(at):
        for (a, p), (c, q) in zip(points, points[1:]):
            if a <= at <= c:
                return p + (q - p) * (at - a) / (c - a)
        return 0.0
    return f


FOLD = folded([(.976, 0), (.9945, .0028), (CREASE, -.0022), (1.036, 0)])                                  # the waist crease: a bright 8 mm ledge under the dark colour
GROOVE = folded([(.630, 0), (.6665, -.0120), (.690, 0)])                                                # the swage along the doors: a narrow face looking down over a wide one looking up
HARD = (.630, .6665, .690, .9945, CREASE)                                                              # the rows where the folds are sharp
NARROW = b.through([(-2.10, .022), (-1.50, .012), (-.826, .006), (-.20, .001), (.25, 0), (.80, .004), (1.18, .012), (1.70, .014), (2.30, .014)])
ROWS = (.630, .6665, .690, .9945, CREASE, 1.150, 1.166, 1.177, 1.184, 1.192)

# --- the swellings over the wheels --------------------------------------------------------------------------------------------------------------------------------
# Each is a foot, where it leaves the flat of the side, and an edge, where it reaches its full height. Between them is the ledge you can sit a beer on.
FOOT_F = [(-2.40, 1.014), (-2.047, 1.0275), (-2.02, 1.0305), (-1.99, 1.0335), (-1.95, 1.0355), (-1.90, 1.0370), (-1.75, 1.043), (-1.50, 1.055), (-1.37, 1.060), (-1.285, 1.055), (-1.246, 1.049), (-1.185, 1.038), (-1.150, 1.026), (-1.112, 1.004), (-1.070, .955), (-1.03, .900), (-.985, .820), (-.955, .700), (-.935, .600), (-.92, .400)]
EDGE_F = [(-2.40, 1.015), (-2.10, 1.008), (-1.95, .987), (-1.80, .981), (-1.50, .984), (-1.36, .981), (-1.30, .973), (-1.25, .960), (-1.20, .938), (-1.16, .905), (-1.12, .855), (-1.08, .775), (-1.055, .700), (-1.04, .600), (-1.03, .400)]
FOOT_R = [(2.60, CREASE), (2.30, CREASE), (1.95, CREASE), (1.46, CREASE), (1.36, .999), (1.265, .977), (1.210, .955), (1.170, .932), (1.129, .899), (1.092, .868), (1.060, .838), (1.013, .780), (.967, .700), (.929, .620), (.897, .550), (.852, .400)]
EDGE_R = [(2.60, .966), (2.30, .974), (2.16, .960), (1.95, .956), (1.50, .954), (1.40, .947), (1.32, .930), (1.27, .910), (1.223, .888), (1.182, .860), (1.13, .820), (1.08, .760), (1.03, .680), (.995, .600), (.965, .520), (.945, .400)]
SWELL_F = b.through([(-2.06, .030), (-1.95, .045), (-1.82, .057), (-1.60, .066), (-1.30, .068)])
SWELL_R = b.through([(1.20, .050), (1.40, .058), (1.80, .054), (2.05, .048), (2.30, .028)])
# wheel openings in the moulded flares, (y, z), and the flares' outer edges
OPEN_F = [(-1.035, .460), (-1.055, .520), (-1.080, .600), (-1.100, .650), (-1.119, .696), (-1.139, .744), (-1.158, .790), (-1.184, .836), (-1.204, .859), (-1.230, .882), (-1.265, .899), (-1.309, .911), (-1.360, .917), (-1.450, .920),
          (-1.550, .919), (-1.645, .915), (-1.701, .907), (-1.754, .895), (-1.790, .874), (-1.812, .845), (-1.826, .814), (-1.837, .782), (-1.849, .755), (-1.868, .738)]
OPEN_R = [(1.030, .455), (1.045, .490), (1.060, .530), (1.073, .564), (1.092, .621), (1.115, .677), (1.149, .730), (1.195, .781), (1.255, .830), (1.297, .851), (1.355, .869), (1.443, .878), (1.586, .871), (1.685, .847), (1.743, .815),
          (1.774, .779), (1.796, .745), (1.813, .710), (1.826, .675), (1.840, .640), (1.874, .562)]
RIM_F = [(-.985, .460), (-1.005, .550), (-1.030, .650), (-1.062, .750), (-1.100, .830), (-1.144, .885), (-1.198, .919), (-1.267, .951), (-1.320, .963), (-1.420, .970), (-1.550, .969), (-1.650, .963), (-1.742, .948), (-1.798, .922),
         (-1.842, .877), (-1.876, .824), (-1.905, .775), (-1.935, .735)]
RIM_R = [(1.018, .455), (1.034, .500), (1.055, .553), (1.078, .621), (1.101, .677), (1.134, .730), (1.176, .781), (1.200, .815), (1.236, .862), (1.281, .897), (1.336, .922), (1.411, .930), (1.550, .929), (1.700, .907), (1.772, .859), (1.828, .783),
         (1.883, .672), (1.946, .562)]


def fair(run, gap=.022):
    """A run of measured points as one smooth curve, with a point about every `gap`."""
    at = [0.0]
    for a, c in zip(run, run[1:]):
        at.append(at[-1] + math.dist(a, c))
    x, y = (b.through(list(zip(at, [q[i] for q in run]))) for i in (0, 1))
    n = max(2, round(at[-1] / gap))
    pts = [(x(at[-1] * i / n), y(at[-1] * i / n)) for i in range(n + 1)]
    for _ in range(3):                                        # the last few millimetres of measuring noise
        pts = [pts[0]] + [tuple((a[i] + 2 * m[i] + c[i]) / 4 for i in (0, 1)) for a, m, c in zip(pts, pts[1:], pts[2:])] + [pts[-1]]
    return pts


FOOT_F, EDGE_F, FOOT_R, EDGE_R, OPEN_F, OPEN_R, RIM_F, RIM_R = (fair(q) for q in (FOOT_F, EDGE_F, FOOT_R, EDGE_R, OPEN_F, OPEN_R, RIM_F, RIM_R))
SOFT = .22                                                    # share of the ledge taken up by the bend at each side of it


def _nearest(p, run):
    """The nearest place on an open run of points, and how far it is."""
    best, spot = 1e9, None
    for (ax, ay), (cx, cy) in zip(run, run[1:]):
        dx, dy = cx - ax, cy - ay
        t = max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy)))
        q = (ax + dx * t, ay + dy * t)
        d = math.dist(p, q)
        if d < best:
            best, spot = d, q
    return best, spot


def _towards(run, other, share):
    """A run moved part of the way to another."""
    return [(p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share) for p, q in ((p, _nearest(p, other)[1]) for p in run)]


def _within(p, run):
    """Whether a point is under a run that comes down to the ground at both ends."""
    odd, ring = False, [*run, (run[-1][0], -1.0), (run[0][0], -1.0)]
    for (ax, ay), (cx, cy) in zip(ring, ring[1:] + ring[:1]):
        if (ay > p[1]) != (cy > p[1]) and p[0] < (cx - ax) * (p[1] - ay) / (cy - ay) + ax:
            odd = not odd
    return odd


def swell(u, v):
    """How much of its full height a wheel swelling has here, 0 to 1."""
    if -.93 < u < .82 or v > 1.07:
        return 0.0
    foot, edge = (FOOT_F, EDGE_F) if u < 0 else (FOOT_R, EDGE_R)
    if not _within((u, v), foot):
        return 0.0
    if _within((u, v), edge):
        return 1.0
    a, c = _nearest((u, v), foot)[0], _nearest((u, v), edge)[0]
    t = a / (a + c)
    m = min(t, 1 - t)                                         # a straight ledge with a soft bend at its foot and its edge
    r = m * m / (2 * SOFT * (1 - SOFT)) if m < SOFT else (m - SOFT / 2) / (1 - SOFT)
    return r if t <= .5 else 1 - r


# --- the back ----------------------------------------------------------------------------------------------------------------------------------------------------
BACK = b.through([(.50, 2.372), (.684, 2.379), (.930, 2.380), (.952, 2.377), (.966, 2.364), (.985, 2.361), (1.115, 2.353), (1.160, 2.347), (1.172, 2.341), (1.184, 2.326), (1.192, 2.322), (1.661, 2.166), (1.70, 2.153)])   # middle of the rear doors
BACK_ROWS = (.930, .952, .966, .985, 1.160, 1.172, 1.184, 1.192)


def back(x, v):
    """How far back the rear face is, `x` from the middle."""
    bow = .014 + (.007 - .014) * b.ease(1.0, 1.66, v)
    return BACK(v) - bow * (x / .694) ** 2


def gate_side(v):
    """Half the width of the rear opening."""
    return .696 if v < 1.171 else .696 - .200 * (v - 1.171)


def door_top(x):
    """The top edge of the rear doors, which arches: 1.680 m in the middle, 1.667 at the corners (dx2, along the line under the rain lip)."""
    return 1.680 - .038 * x * x


def side(u, v, fat=True):
    """The skin of the left side, front guard to rear opening. Past the end of the gutter it runs on up into the roof."""
    if v > HEAD and u > GUTTER_END - .02:
        return corner(u, v)
    share = swell(u, v) if fat else 0.0
    keep = 1.0 if not u > 1.2 else b.ease(1.90, 1.98, u)      # the groove stops behind the rear flare and never reaches the front guard's swelling
    groove = GROOVE(v) * ((1 - share) if u < 1.2 else keep)
    high = share * (SWELL_F(u) if u < 0 else SWELL_R(min(u, 2.3)))
    x = SECTION(v) + FOLD(v) * (1 - share) - NARROW(u) + groove + high
    if u <= TURN:
        return x, u, v
    s = min(1.0, (u - TURN) / ROUND)
    r, xd = .052, gate_side(v)
    ye, yd = back(x - r, v) + .012 * share, back(xd, v) + .012 * share
    if s < .5:
        return x, TURN + (ye - r - TURN) * s / .5, v
    if s < .75:
        a = math.pi / 2 * (s - .5) / .25
        return x - r + r * math.cos(a), ye - r + r * math.sin(a), v
    t = (s - .75) / .25
    return x - r + (xd - x + r) * t, ye + (yd - ye) * t, v


CORNER_IN = .034                                              # how far in from the pillar's skin it meets the roof: short of the middle of the corner's own curve, .052, where its columns would cross
CORNER_UP = .060                                              # the pillar's top, from the height of the doors to where it has become the roof
GUTTER_END = TURN + ROUND * .606                              # the gutter stops part-way round the corner: st2 (952, 177), dx2 (722, 165)


def corner(u, v):
    """The back pillar above the doors: no gutter and no joint, one smooth pressing that leans over into the roof."""
    foot, up, top, over, onto, side_on = _corner(round(u, 6))
    t = (v - HEAD) / CORNER_UP
    under = .0035 * max(b.ease(.88, 1.12, t), b.ease(.05, .30, t) * (1 - b.ease(GUTTER_END, GUTTER_END + .022, u)))
    if t > 1:                                                # past the joint it runs on along the roof and dips just under it, so no edge shows
        x, y, z = onto(CORNER_IN + (t - 1) * CORNER_UP)
        return x, y, z - under
    a, c = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t
    here = tuple(a * p + c * q + (1 - a) * r + (t ** 3 - t ** 2) * w for p, q, r, w in zip(foot, up, top, over))
    flat = (1 - b.ease(GUTTER_END, GUTTER_END + .045, u)) * b.ease(0, .30, t)      # beside the end of the gutter it still lies on the roof
    x, y, z = tuple(p + (q - p) * flat for p, q in zip(here, side_on(t))) if flat else here
    return x, y, z - under


@functools.lru_cache(None)
def _corner(u):
    """Where that pressing leaves the pillar and how it heads up, where it joins the roof and how it lies there."""
    foot, below = side(u, HEAD), side(u, HEAD - .02)
    p, q = side(u - 1e-3, HEAD), side(u + 1e-3, HEAD)
    long = math.hypot(q[0] - p[0], q[1] - p[1])
    out = (q[1] - p[1]) / long, -(q[0] - p[0]) / long
    inside = lambda d: roof_at(foot[0] - out[0] * d, foot[1] - out[1] * d)
    top, a, c = inside(CORNER_IN), inside(CORNER_IN - .004), inside(CORNER_IN + .004)
    span = 1.15 * math.dist(foot, top)
    aim = lambda p, q: tuple((j - i) * span / math.dist(p, q) for i, j in zip(p, q))
    u1, v1 = roof_spot(top[0], top[1])
    return foot, aim(below, foot), top, aim(a, c), inside, lambda t: roof(ROOF_HALF + (u1 - ROOF_HALF) * t, v1)


def roof_at(x, y):
    """The point of the roof straight above (x, y)."""
    return roof(*roof_spot(x, y))


def roof_spot(x, y):
    """Where on the roof's own grid (x, y) falls."""
    v = y
    for _ in range(12):
        lo, hi = 0.0, ROOF_HALF
        for _ in range(30):
            u = (lo + hi) / 2
            lo, hi = (u, hi) if roof(u, v)[0] < x else (lo, u)
        v = min(ROOF_BACK, v + y - roof(lo, v)[1])
    return lo, v


def thin_side(u, v):
    """The same skin without the wheel swellings: the back door carries on flat behind its moulded arch."""
    return side(u, v, False)


def turn_to(v, x=None, y=None):
    """The u, round the back corner, where the skin gets as far in as x or as far back as y."""
    lo, hi = TURN, TURN + ROUND
    for _ in range(30):
        mid = (lo + hi) / 2
        px, py, _ = side(mid, v)
        lo, hi = (mid, hi) if (px > x if x is not None else py < y) else (lo, mid)
    return lo


def rear(u, v):
    """The skin of the two rear doors, u = -x."""
    return -u, back(u, v), v


# --- bonnet and front guards --------------------------------------------------------------------------------------------------------------------------------------
BONNET_BACK, BONNET_NOTCH, BONNET_FRONT = -0.945, -0.848, -2.100     # its back edge, where that edge meets the side shut line, and the front
SHUT_X = b.through([(-2.10, .7205), (-.845, .7340)])
SHUT_Z = b.through([(-2.10, 1.130), (-2.05, 1.1365), (-1.95, 1.1435), (-1.77, 1.157), (-1.56, 1.172), (-1.32, 1.188), (-1.10, 1.198), (-.845, 1.202)])


# The guard's front corner (st1, dx1, red1, sgl): the side turns a rounded corner and the top rolls down, onto a front face that carries on from the bonnet's. It stops at NOSE_FOOT,
# a finger's width above the grey strip, and its edge follows the strip round its end.
SHOULDER = [OVER + (WING - OVER) * q for q in (.03, .07, .12, .25, .38, .50, .62, .75, .88, 1)]
NOSE_ROLL, ROLL_R, WRAP, NOSE_FOOT, STRIP_TOP = -2.012, .027, .042, 1.078, 1.066      # u where the roll starts, its radius, and how much of u it takes
STRIP_LINE = [(0, -2.148), (.20, -2.144), (.433, -2.132), (.60, -2.119), (.70, -2.105), (.750, -2.091), (.785, -2.071), (.803, -2.051)]     # the grey strip from above
BOW = b.through([(x, y - .006) for x, y in STRIP_LINE[4:]] + [(.812, -2.044)])


def _face(x, z):
    """Where the guard's front face is."""
    return BOW(x) + .27 * (z - NOSE_FOOT)


def _shoulder(y, v):
    """(x, z) of the guard's section at y: up the side to OVER, then over the shoulder to the bonnet."""
    if v <= OVER:
        return side(y, v)[0], v
    t = (v - OVER) / (WING - OVER)
    a, up = side(y, OVER), side(y, OVER - .01)
    c = (SHUT_X(y), SHUT_Z(y))
    rise = c[1] - OVER
    full = b.ease(-2.0, -1.0, y)
    p1 = (a[0] + (a[0] - up[0]) / .01 * rise * .8 - .004, OVER + rise * (.80 + .14 * full))
    p2 = (c[0] + (a[0] - c[0]) * (.62 + .26 * full), c[1] - .006 * (1 - full) - .004)
    return tuple((1 - t) ** 3 * i + 3 * t * (1 - t) ** 2 * j + 3 * t * t * (1 - t) * h + t**3 * w for i, j, h, w in zip((a[0], OVER), p1, p2, c))


def guard(u, v):
    """The front guard: the side skin, over the shoulder to the bonnet, and round the front. u is y along the car until the nose; past NOSE_ROLL it runs round the corner and down the front."""
    x, z = _shoulder(u, v)
    turned = b.ease(1.02, 1.075, v)                           # beside the strip the side runs straight on; above it, it turns the corner
    if u > -1.90 or not turned:
        return x, u, z
    p = _shoulder(NOSE_ROLL, v)
    begin = _face(*p) + ROLL_R
    if u >= NOSE_ROLL:
        y = u + (begin - NOSE_ROLL) * b.ease(1.90, -NOSE_ROLL, -u)
        q = (*_shoulder(y, v), y)
    else:
        a, k = _shoulder(begin, v), _shoulder(begin - ROLL_R, v)
        lo, hi = _shoulder(begin, v - .004), _shoulder(begin, min(WING, v + .004))
        long = math.hypot(hi[0] - lo[0], hi[1] - lo[1])
        c = (k[0] - (hi[1] - lo[1]) / long * ROLL_R, k[1] + (hi[0] - lo[0]) / long * ROLL_R)       # as far in from the section's edge as the roll is deep
        w = min(1.0, (NOSE_ROLL - u) / WRAP)
        q = [(1 - w) ** 2 * i + 2 * w * (1 - w) * j + w * w * h for i, j, h in zip((*a, begin), (*k, _face(*k)), (*c, _face(*c)))]
        down = NOSE_ROLL - WRAP - u
        if down > 0:
            q = (c[0], c[1] - down, _face(c[0], c[1] - down))
    return x + (q[0] - x) * turned, u + (q[2] - u) * turned, z + (q[1] - z) * turned


def _guard_foot(v, first=-1.99, last=-2.14):
    """The u where the guard stops at this v: beside the grey strip's end, round its top corner, and along above it."""
    ends, r = STRIP_LONG + .004, .030
    line = [(STRIP_X(STRIP_LONG * i / 160), STRIP_Y(STRIP_LONG * i / 160)) for i in range(100, 161)]
    way = (line[-1][0] - line[-3][0], line[-1][1] - line[-3][1])

    def inside(u):
        x, y, z = guard(u, v)
        i = min(range(len(line)), key=lambda j: math.dist(line[j], (x, y)))
        at = STRIP_LONG * (100 + i) / 160
        if i == len(line) - 1:
            at += ((x - line[-1][0]) * way[0] + (y - line[-1][1]) * way[1]) / math.hypot(*way)
        over = at - (ends - r)
        return at < ends and z < NOSE_FOOT - r + math.sqrt(max(0, r * r - max(0, over) ** 2))
    u = first
    while u > last and not inside(u):
        u -= .002
    hi, lo = u + .002, u
    for _ in range(12):
        mid = (hi + lo) / 2
        hi, lo = (hi, mid) if inside(mid) else (mid, lo)
    return lo


FOOT_X = b.through([(-2.10, .618), (-1.95, .620), (-1.80, .630), (-1.60, .645), (-1.40, .664), (-1.20, .688), (-1.00, .714), (-.845, .729)])                 # foot of the slope down from the raised middle: at the back it runs into the shut line
CREST_X = b.through([(-2.06, .556), (-1.95, .540), (-1.80, .527), (-1.60, .544), (-1.40, .572), (-1.20, .610), (-1.00, .646), (-.942, .659), (-.845, .690)])   # edge of the raised middle
CREST_Z = b.through([(-2.06, 1.166), (-1.95, 1.187), (-1.80, 1.207), (-1.60, 1.222), (-1.40, 1.235), (-1.20, 1.248), (-1.00, 1.261), (-.942, 1.270), (-.845, 1.272)])
RIDGE_Z = b.through([(-2.06, 1.190), (-1.95, 1.212), (-1.80, 1.235), (-1.60, 1.255), (-1.32, 1.282), (-1.05, 1.300), (-.95, 1.306)])
NOSE = b.through([(0, -2.152), (.20, -2.149), (.433, -2.138), (.60, -2.120), (.72, -2.100)])                          # the bonnet's leading edge, seen from above
NOSE_R = 0.026
BONNET_LONG = 0.095                                           # how much of the pattern hangs down in front
U_FOOT, U_CREST, U_SHUT = .62, .53, .72


def bonnet(u, v):
    """u across from the right shut line to the left; v is y, and past the front edge it runs down the upright nose."""
    a = abs(u)
    y = max(v, BONNET_FRONT)
    xs, zs = SHUT_X(y) - GAP, SHUT_Z(y)
    xf, zf = min(FOOT_X(y), xs - .008), zs + .006
    xc, zc, zr = CREST_X(y), CREST_Z(y), RIDGE_Z(y)
    if a <= U_CREST:
        t = a / U_CREST
        x = xc * t
        z = zc + (zr - zc) * (1 - t * t)
        z += .0035 * max(0.0, 1 - x / .012) * b.ease(-1.72, -1.60, y)                                          # the pressed line down the middle
    elif a <= U_FOOT:
        t = (a - U_CREST) / (U_FOOT - U_CREST)
        w = t * t * (3 - 2 * t)
        x, z = xc + (xf - xc) * t, zc + (zf - zc) * (.55 * t + .45 * w)
    else:
        t = min(1.0, (a - U_FOOT) / (U_SHUT - U_FOOT))
        x, z = xf + (xs - xf) * t, zf + (zs - zf) * t
    lead = NOSE(x) - BONNET_FRONT                             # follow the bow of the nose
    keep = b.ease(1.2, 2.06, -y)
    if v >= BONNET_FRONT + NOSE_R:
        return math.copysign(x, u) if u else 0.0, y + lead * keep, z
    # round the leading edge, then straight down to the lip
    r, top = NOSE_R, z
    d = BONNET_FRONT + r - v
    arc = r * math.pi / 2 * .90
    if d < arc:
        q = d / r
        return math.copysign(x, u) if u else 0.0, BONNET_FRONT + r - r * math.sin(q) + lead * keep, top - r * (1 - math.cos(q))
    q = arc / r
    y1, z1 = BONNET_FRONT + r - r * math.sin(q), top - r * (1 - math.cos(q))
    t = min(1.0, (d - arc) / (BONNET_LONG + r - arc))
    return math.copysign(x, u) if u else 0.0, y1 + (BONNET_FRONT - .006 - y1) * t + lead * keep, z1 + (1.079 - z1) * t


# --- roof and windscreen ----------------------------------------------------------------------------------------------------------------------------------------
SCREEN_FOOT, SCREEN_HEAD = (-0.850, 1.300), (-0.452, 1.722)   # windscreen centre line at the outer edge of its rubber: (y, z)
SCREEN_LONG = math.dist(SCREEN_FOOT, SCREEN_HEAD)
SCREEN_LOW, SCREEN_HIGH = .724, .627                          # half its width at the foot and at the head


def screen(u, v):
    """The windscreen: u = x at its foot, v = distance up the glass."""
    t = v / SCREEN_LONG
    x = u * (1 + (SCREEN_HIGH / SCREEN_LOW - 1) * t)
    w = (x / .70) ** 2
    return x, SCREEN_FOOT[0] + (SCREEN_HEAD[0] - SCREEN_FOOT[0]) * t + .062 * w, SCREEN_FOOT[1] + (SCREEN_HEAD[1] - SCREEN_FOOT[1]) * t - .028 * w


ROOF_FRONT, ROOF_BACK, ROOF_HALF = -0.448, 2.180, 0.80
CROWN = b.through([(-.45, 1.750), (-.10, 1.762), (.60, 1.768), (1.40, 1.762), (2.00, 1.746), (2.196, 1.730)])


def roof_half(y):
    """Half the roof's width at the gutter."""
    return .676 - .012 * b.ease(.2, 2.2, y) - .055 * b.ease(.34, .448, -y) - .062 * (1 - math.sqrt(max(0.0, 1 - max(0.0, min(1.0, (y - 2.118) / .062)) ** 2)))


def roof(u, v):
    """The roof, u across from the right gutter to the left, v = y."""
    a = abs(u) / ROOF_HALF
    w = roof_half(v)
    swell_ = lambda d, long: math.sqrt(max(0.0, 1 - (1 - min(1.0, max(0.0, d / long))) ** 2))
    f, r = swell_(v - ROOF_FRONT, .16), swell_(ROOF_BACK - v, .14)
    high = CROWN(v) - GUTTER + .004
    h = high * (.50 + .50 * f) * (.42 + .58 * r)
    turn = math.pi / 2 * (a ** 1.55 * .62 + a * .38)          # a squarish arch, its points spread evenly along it
    n = 2 / 4.2
    x, z = w * math.sin(turn) ** n if turn > 0 else 0.0, h * max(0.0, math.cos(turn)) ** n
    q = (x / .70) ** 2
    y = v + .062 * q * (1 - b.ease(ROOF_FRONT, ROOF_FRONT + .6, v)) - .040 * q * b.ease(ROOF_BACK - .3, ROOF_BACK, v)
    drop = .024 * (1 - q) * (1 - b.ease(ROOF_FRONT, ROOF_FRONT + .25, v)) * (1 - f)
    return math.copysign(x, u) if u else 0.0, y, GUTTER - .004 + z + drop


# --- the nose ----------------------------------------------------------------------------------------------------------------------------------------------------
def _run(points):
    """A plan line as (x(s), y(s), length), s measured along it from its first point."""
    pts = fair(points, .012)
    at = [0.0]
    for a, c in zip(pts, pts[1:]):
        at.append(at[-1] + math.dist(a, c))
    return b.through([(s, p[0]) for s, p in zip(at, pts)]), b.through([(s, p[1]) for s, p in zip(at, pts)]), at[-1]


STRIP_X, STRIP_Y, STRIP_LONG = _run(STRIP_LINE)
NOSE_X, NOSE_Y, NOSE_LONG = _run([(0, -2.158), (.20, -2.154), (.433, -2.142), (.60, -2.130), (.70, -2.120), (.757, -2.108), (.795, -2.088), (.822, -2.0645), (.838, -2.053), (.8465, -2.0475)])      # it reaches right round to the guard


def prow(u, v):
    """The grey nose panel: u along it from the middle, positive to the car's left."""
    a = min(abs(u), NOSE_LONG)
    y = NOSE_Y(a) + .014 * b.ease(.792, .748, v)               # its bottom edge tucks under
    return math.copysign(NOSE_X(a), u) if u else 0.0, y, v


def nose_u(x):
    """The u of a place on the nose x from the middle."""
    lo, hi = 0.0, NOSE_LONG
    for _ in range(26):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if NOSE_X(mid) < abs(x) else (lo, mid)
    return math.copysign(lo, x)


# --- outlines ----------------------------------------------------------------------------------------------------------------------------------------------------
def slant(v):
    """The front door's leading edge beside the windscreen pillar."""
    return -.805 + .949 * (v - 1.190)


FRONT_GAP = b.through([(.486, -.800), (.640, -.828), (1.010, -.830), (1.180, -.812)])                              # the shut line ahead of the front door


def wide(line, by):
    """An open run moved sideways by `by`, to the left of its direction."""
    out = []
    for i, p in enumerate(line):
        a, c = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
        dx, dy = c[0] - a[0], c[1] - a[1]
        n = math.hypot(dx, dy)
        out.append((p[0] - dy / n * by, p[1] + dx / n * by))
    return out


def thinned(line, keep):
    """Every so many points of a run, always with both ends."""
    n = max(2, round(len(line) / keep))
    return [line[round(i * (len(line) - 1) / (n - 1))] for i in range(n)]


class Outline:
    """Every painted panel as an outline on its skin, for one detail level."""

    def __init__(self, detail):
        self.n = n = {0: 4, 1: 2, 2: 1}[detail]                # facets round a panel corner
        few = {0: 2, 1: 4, 2: 8}[detail]
        g, p, db = GAP / 2, PILLAR, DOOR_BACK
        lead = [(FRONT_GAP(v), v) for v in ((1.178, 1.012, .994, .640) if detail == 0 else (1.178, .640))]
        self.front_door = b.shape([(FRONT_GAP(SILL) + g, SILL, .030), (p - g, SILL, .016), (p - g, HEAD, .020), (slant(HEAD) + g, HEAD, .020), (slant(1.194) + g, 1.194)] + [(y + g, v) for y, v in lead], n)
        self.front_glass = b.shape([(-.736, 1.193, .010), (.137, 1.193, .012), (.142, 1.655, .022), (-.297, 1.655, .022)], n)
        self.rear_glass = b.shape([(.306, 1.196, .012), (1.112, 1.196, .012), (1.096, 1.653, .022), (.309, 1.656, .022)], n)
        self.quarter_glass = b.shape([(1.281, 1.187, .060), (2.080, 1.187, .060), (2.026, 1.660, .060), (1.246, 1.668, .045)], n + (detail == 0) * 2)
        # the joint across the ledge: door arch in front of it, quarter behind
        self.joint = [(1.200, .972), (1.262, .958), (1.312, .944), (1.334, .905)]
        arch_r, arch_f = thinned(wide(OPEN_R, .022), few), thinned(wide(OPEN_F, -.022), few)       # both run front to back round the opening
        cut = next(i for i, q in enumerate(arch_r) if q[0] > 1.334)
        ahead, behind = arch_r[:cut], arch_r[cut:]
        # the flat of the door carries on a little under the arch piece, so their joint is a step and never a slot
        door_foot = [q for q in wide(FOOT_R, .022)[::-1] if SILL + .05 < q[1] < .955 and q[0] < 1.2]
        self.rear_door = b.shape([(p + g, SILL, .016), (.872, SILL, .02)] + door_foot + [(db - g, .975), (db - g, HEAD, .020), (p + g, HEAD, .020)], n)
        foot = [q for q in FOOT_R[::-1] if .49 < q[1] < .96 and q[0] < 1.205]
        self.over = b.shape([(.836, .462, .02), (ahead[0][0], .452, .01)] + [q for q in ahead if q[1] > .47] + [(1.334 - g, .905), (1.312 - g, .944 - g), (1.262, .958 - g), (1.200, .972 - g)] + foot[::-1], n)
        # guard: from the door round to the grille surround, under the bonnet's shut line
        self.guard_front = -2.047
        self.guard = b.shape([(self.guard_front, .752, .010), (arch_f[-1][0], .752)] + [q for q in arch_f[::-1] if q[1] > .760] + [(arch_f[0][0], .452), (FRONT_GAP(SILL) - g, .452)] + [(y - g, v) for y, v in lead[::-1]] + [(-.826, 1.215), (-.845, WING)] + [(_guard_foot(v), v) for v in ((*SHOULDER[::-1], OVER, 1.046) if n > 1 else (WING, 1.12, 1.09, 1.075, 1.06))] + [(self.guard_front, 1.008)], n)
        # quarter: from the back door round to the rear opening, with the last window in it
        ue = TURN + ROUND
        tail = [q for q in behind if q[1] > .58]
        self.quarter = b.shape([(ue, .520, .01), (TURN + .06, .500), (1.975, .586)] + tail[::-1] + [(1.334 + g, .905), (1.312 + g, .944 + g), (1.262, .958 + g), (1.200, .972 + g), (db + g, .982), (db + g, HEAD, .020), (GUTTER_END, HEAD), (GUTTER_END, HEAD + CORNER_UP * 1.12), (ue, HEAD + CORNER_UP * 1.12)], n)
        e = lambda v: gate_side(v) - GAP
        top = lambda *xs: [(q, door_top(q)) for q in xs]
        edge, over_l, over_r = e(1.667), {0: (.24, .36, .48), 1: (.36,), 2: ()}[detail], {0: (.48, .36, .24, .12, 0), 1: (.40, .15), 2: (.2,)}[detail]
        self.barn_left = b.shape([(-e(.7), .684, .020), (-SPLIT - g, .684, .012), (-SPLIT - g, door_top(SPLIT), .012)] + top(*(-q for q in over_l)) + [(-edge, door_top(edge), .018), (-e(1.171), 1.171)], n)      # u = -x, so the car's left door is on the left
        self.barn_right = b.shape([(-SPLIT + g, .684, .012), (e(.7), .684, .020), (e(1.171), 1.171), (edge, door_top(edge), .018)] + top(*over_r) + [(-SPLIT + g, door_top(SPLIT), .012)], n)
        self.left_glass = b.shape([(-.660, 1.187, .020), (-.195, 1.187, .020), (-.180, 1.643, .035), (-.570, 1.641, .035)], n)
        self.right_glass = b.shape([(-.075, 1.187, .020), (.660, 1.187, .020), (.570, 1.641, .035), (-.090, 1.643, .035)], n)
        # names the cabin and the bones use
        self.pillar, self.door_back, self.door_front = p, db, FRONT_GAP(.9)


def _parting():
    """Along the crease from the front door, then up and over the front wheel's swelling."""
    i = next(i for i, q in enumerate(FOOT_F) if q[1] < CREASE)
    a, c = FOOT_F[i - 1], FOOT_F[i]
    t = (CREASE - a[1]) / (c[1] - a[1])
    cross = (a[0] + (c[0] - a[0]) * t, CREASE)
    return [(-.70, CREASE), (-.90, CREASE), (-1.02, CREASE), cross] + FOOT_F[:i][::-1], [(cross[0] + .010, CREASE - .012)] + [q for q in FOOT_F[i:] if q[1] < CREASE - .018]


PARTING, FOOT_LOW = _parting()


HANDLES, HANDLE_V = (.056, 1.012), 1.062                   # the middle of the front and rear door handles, and their height


def scoop(u, detail):
    """The outline of the finger scoop under a door handle centred at `u`."""
    v = HANDLE_V
    return b.shape([(u - .050, v - .040, .014), (u + .054, v - .040, .014), (u + .077, v - .004, .003), (u - .073, v - .004, .003)], 3 if detail == 0 else 1)


def upper(u, v):
    """Above the two-tone line along the side: the darker colour."""
    return v > CREASE and not (u < 0 and _within((u, v), FOOT_F))


def shell(m, detail):
    """Every painted panel, doors shut. Returns {bone: [parts]}."""
    o = Outline(detail)
    step = {0: .105, 1: .22, 2: .6}[detail]
    kw = dict(step=step, roll=.0032 if detail == 0 else 0, steps={0: 2}.get(detail, 0), turn={0: .030, 1: .02, 2: 0}[detail])
    rows = ROWS if detail == 0 else (.630, .6665, .690, .9945, CREASE, 1.166, 1.184) if detail == 1 else (CREASE, 1.184)
    low, high, out = m["paint"], m["paint_dark"], {}
    add = lambda bone, *parts: out.setdefault(bone, []).extend(parts)
    pane = lambda name, skin, line, holes=(), **more: b.panel(name, skin, line, low, holes, **{**kw, "rows": rows, "hard": HARD, "tint": (high, upper), **more})
    far = detail == 2
    waist = [[(-2, v), (3, v)] for v in ((.9945, CREASE) if detail == 0 else (CREASE,) if far else ())]      # holds the two-tone line and its ledge straight past the scoops
    add("door_front_l", pane("front_door", side, o.front_door, (o.front_glass, *([scoop(HANDLES[0], 0)] if detail == 0 else [])), lines=waist))
    add("door_rear_l", pane("rear_door", thin_side, o.rear_door, (o.rear_glass, *([scoop(HANDLES[1], 0)] if detail == 0 else [])), lines=waist))
    fold = lambda *runs: [thinned(r, 2 if detail == 0 else 5) for r in runs] if not far else []
    soft = lambda foot, edge: (_towards(foot, edge, SOFT), _towards(edge, foot, SOFT)) if detail == 0 else ()
    add("door_rear_l", b.panel("door_arch", side, o.over, low, (), **{**kw, "step": step * .7, "lift": .002, "turn": .012 if not far else 0, "lines": fold(EDGE_R, *soft(FOOT_R, EDGE_R))}))
    over = SHOULDER[1:-1] if detail == 0 else [OVER + (WING - OVER) * t for t in ((.3, .5, .75) if detail == 1 else (.5,))]
    corner = [NOSE_ROLL - WRAP * q for q in ((-1.4, 0, .2, .4, .6, .8, 1) if detail == 0 else (0, .5, 1) if detail == 1 else ())]
    add("body", *b.both(pane("guard", guard, o.guard, cols=corner, rows=[*(q for q in rows if (q > .75 or not far) and q != CREASE), OVER, *over], lines=fold(PARTING, FOOT_LOW, EDGE_F, *soft(FOOT_F, EDGE_F)) if not far else [thinned(PARTING, 9)], turn={0: .038, 1: .03, 2: 0}[detail])))
    bends = [TURN + ROUND * q for q in ((.45, .5, .5625, .625, .6875, .75, .8) if detail == 0 else (.5, .625, .75) if detail == 1 else (.62,))]
    add("body", *b.both(pane("quarter", side, o.quarter, (o.quarter_glass,), cols=bends, rows=[*rows, HEAD, *(HEAD + CORNER_UP * q for q in ((.2, .4, .6, .8, 1) if detail == 0 else (.35, .7, 1) if detail == 1 else (.5, 1)))], lines=fold(FOOT_R, EDGE_R, *soft(FOOT_R, EDGE_R)) if not far else waist)))
    lid = lambda u, v: v > .967
    rows = BACK_ROWS if detail == 0 else (.952, .966, 1.172, 1.190) if detail == 1 else (.959,)
    add("barn_left", pane("barn_left", rear, o.barn_left, (o.left_glass,), rows=rows, hard=(), tint=(high, lid), lines=[[(-1, .967), (1, .967)]] if far else []))
    add("barn_right", pane("barn_right", rear, o.barn_right, (o.right_glass,), rows=rows, hard=(), tint=(high, lid), lines=[[(-1, .967), (1, .967)]] if far else []))
    front = BONNET_FRONT - BONNET_LONG
    lid = b.shape([(U_CREST, BONNET_BACK, .012), (U_SHUT, BONNET_NOTCH, .004), (U_SHUT, front, .010), (-U_SHUT, front, .010), (-U_SHUT, BONNET_NOTCH, .004), (-U_CREST, BONNET_BACK, .012)], o.n)
    across = [U_CREST * .86, U_CREST * .96, U_CREST, U_CREST + .02, U_FOOT - .02, U_FOOT, U_FOOT + .015, .012] if detail == 0 else [U_CREST * .95, U_CREST, U_FOOT] if detail == 1 else [U_CREST, U_FOOT]
    down = [BONNET_FRONT + q for q in ((.12, .07, .040, .026, .017, .008, -.001, -.011, -.05) if detail == 0 else (.08, .026, .008, -.011) if detail == 1 else (.03, -.01))]
    add("bonnet", b.panel("bonnet", bonnet, lid, high, **{**kw, "rows": down, "cols": [q * w for q in across for w in (-1, 1)] + [0], "turn": .022 if not far else 0}))
    top = b.shape([(-ROOF_HALF, ROOF_FRONT), (ROOF_HALF, ROOF_FRONT), (ROOF_HALF, ROOF_BACK), (-ROOF_HALF, ROOF_BACK)], 0)
    bends = [.45, .56, .64, .70, .745, .78] if detail == 0 else [.60, .74] if detail == 1 else [.7]
    near = (.006, .018, .036, .064, .100, .15, .24) if detail == 0 else (.03, .09, .2) if detail == 1 else (.012, .08)
    end = (.004, .012, .028, .055, .095, .14) if detail == 0 else (.02, .07, .14) if detail == 1 else (.012, .07)
    add("body", b.panel("roof", roof, top, high, rows=[ROOF_FRONT + q for q in near] + [ROOF_BACK - q for q in end], cols=[w * q for q in bends for w in (-1, 1)], turn=0, roll=0, steps=0, step=step))
    return out, o


def tip(o):
    """Sit the level body at the angle the real car sits: everything rises with y, except what hangs on the axles."""
    me = o.data
    held = {g.index for g in o.vertex_groups if g.name.startswith("axle")}
    share = [1 - sum(g.weight for g in v.groups if g.group in held) for v in me.vertices]
    face = me.attributes.get(b.FACING)
    if face:
        for p in me.polygons:
            for i in p.loop_indices:
                n, s = k.Vector(face.data[i].vector), share[me.loops[i].vertex_index]
                if n.length_squared:
                    face.data[i].vector = k.Vector((n.x, n.y - RAKE * s * n.z, n.z)).normalized()
    for v, s in zip(me.vertices, share):
        v.co.z += RAKE * v.co.y * s
    return o


def tipped(at):
    """The same for one point."""
    return at[0], at[1], at[2] + RAKE * at[1]
