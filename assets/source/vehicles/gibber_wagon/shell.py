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
HUB = 0.3625                                                  # how high a wheel's middle stands in the game, with the car's weight on its tyre
SIT, NOD = 0.0265, 0.0035                                     # how far the measured body comes down onto those wheels, and how much more its nose drops for each metre: "stance" in design/art/measured/gq-wagon.json
RAKE = 0.0155                                                 # how far the body rises for each metre back
LAMP_AT, LAMP_Z, LAMP_R = 0.629, 0.918, 0.0825                # seven inch round headlamps: how far out, how high on the level body, how big
SILL_FOOT = 0.463                                             # bottom of the sills, over the side steps
SILL, CREASE, BELT, HEAD, GUTTER = 0.486, 1.012, 1.184, 1.668, 1.684    # bottom of the doors, top of the waist crease (where the two colours meet), foot of the window frames, top of the doors, roof gutter
GAP = 0.0045                                                  # between panels
# How the ST in the photographs has its front door hung: solved from how wide each shut line reads from in front (st1) and from behind (st2). The door stands a little
# proud of the back one, which hides that gap from in front and opens it from behind; each door's edge is a tight fold. The DX (dx1, dx2) has its own fit, 1 mm the other way
DOOR_GAP, GUARD_GAP, PROUD, DOOR_EDGE, GUARD_EDGE = .0026, .0008, .0021, .0012, .0016
PILLAR, DOOR_BACK, SPLIT = 0.252, 1.186, 0.135                # shut lines: between the doors, behind the back door, between the two rear doors
TURN, ROUND = 2.06, 0.42                                      # where the side starts to go round the back corner, and how much u that takes
OVER, WING = 1.06, 1.30                                       # above OVER the front guard's v runs over its shoulder, and reaches the bonnet at WING

# --- the section --------------------------------------------------------------------------------------------------------------------------------------------------
SECTION = b.through([(.40, .772), (.44, .790), (.484, .804), (.516, .812), (.556, .8225), (.596, .830), (.628, .8345), (.70, .8375), (.736, .840), (.796, .843), (.856, .8455), (.936, .8435), (.976, .842), (1.036, .8304),
                     (1.076, .8232), (1.116, .817), (1.150, .8115), (1.162, .8093), (1.169, .8062), (1.1735, .8000), (1.184, .7815), (1.192, .7775), (1.22, .772), (1.30, .759), (1.40, .740), (1.50, .720), (1.60, .697), (1.65, .684), (1.70, .670)])


def folded(points):
    """Straight runs between (x, y) points: flat pressings that meet at a sharp fold."""
    def f(at):
        for (a, p), (c, q) in zip(points, points[1:]):
            if a <= at <= c:
                return p + (q - p) * (at - a) / (c - a)
        return 0.0
    return f


FOLD = folded([(.976, 0), (.9945, .0028), (CREASE, -.0022), (1.076, 0)])                                  # the waist crease: a bright 8 mm ledge under the dark colour
GROOVE = folded([(.630, 0), (.6665, -.0120), (.690, 0)])                                                # the swage along the doors: a narrow face looking down over a wide one looking up


def pressed(lo, hi):
    """The pressing between two folds as one even curve: it starts and ends where the section was measured and keeps nearest to the measurements between (within 1 mm).
    A panel is drawn with few points, so its bend has to be the same all the way: where a curve through every measurement wavers by half a degree, the reflections in the paint break into steps."""
    at = lambda v: SECTION(v) + FOLD(v)
    a, c = at(lo), at(hi)
    ts = [(i + .5) / 40 for i in range(40)]
    bow = sum(t * (1 - t) * (at(lo + (hi - lo) * t) - a - (c - a) * t) for t in ts) / sum((t * (1 - t)) ** 2 for t in ts)
    return lambda v: a + (c - a) * (v - lo) / (hi - lo) + bow * (v - lo) * (hi - v) / (hi - lo) ** 2


PRESSED = [(lo, hi, pressed(lo, hi)) for lo, hi in ((SILL_FOOT, .630), (.690, .9945), (CREASE, 1.162))]      # below the swage, between it and the waist, and from the waist to the foot of the windows


def skin(v):
    """The section with its folds: flat faces and even pressings, no swellings."""
    for lo, hi, curve in PRESSED:
        if lo <= v <= hi:
            return curve(v)
    return SECTION(v) + FOLD(v)


GROOVE_END = 1.903                                            # where its top edge stops behind the rear flare
HARD = (.630, .6665, .690, .9945, CREASE)                                                              # the rows where the folds are sharp
NARROW = b.through([(-2.10, .022), (-1.50, .012), (-.826, .006), (-.20, .001), (.25, 0), (.80, .004), (1.18, .012), (1.70, .014), (2.30, .014)])
NARROW_HIGH = b.through([(-.60, .003), (.25, 0), (1.16, .004), (1.60, .009), (2.00, .012), (2.30, .012)])  # the same above the waist, where the pillars hold their line further back
BROW = (1.162, 1.169, 1.1735)                                 # the doors stand flat right up to here, then turn in to the glass over a finger's width (dx2, st2)
ROWS = (.630, .6665, .690, .9945, CREASE, *BROW, 1.184, 1.194)

# --- the pillars and the doors' window frames ---------------------------------------------------------------------------------------------------------------------
# Above the waist the outside of the car is its pillars. Each door's own thin frame sits further in beside them, so there is a deep dark step at every one (solved from st1, st2, red1, red2, sgl and dx1).
MID_FRONT = b.through([(1.19, .182), (1.22, .181), (1.30, .177), (1.40, .172), (1.50, .168), (1.60, .167), (1.68, .165)])      # the strip between the doors: its front edge,
MID_REAR = b.through([(1.19, .274), (1.22, .275), (1.30, .277), (1.40, .281), (1.60, .280), (1.68, .280)])                    # its back edge,
BACK_FRONT = b.through([(1.19, 1.169), (1.22, 1.167), (1.30, 1.160), (1.40, 1.147), (1.50, 1.136), (1.60, 1.129), (1.68, 1.125)])      # and the front edge of the back pillar
BESIDE = .003                                                 # between a pillar's edge and the frame next to it
SET_FRONT = b.through([(1.166, 0), (1.177, .001), (1.184, .006), (1.194, .019), (1.28, .013), (1.41, .010), (1.70, .008)])     # how far in from the pillars the front door's frame is, by height,
SET_REAR = b.through([(1.166, 0), (1.177, .001), (1.184, .006), (1.194, .021), (1.28, .017), (1.41, .015), (1.70, .012)])      # and the back door's

# --- the swellings over the wheels --------------------------------------------------------------------------------------------------------------------------------
# Each is a foot, where it leaves the flat of the side, and an edge, where it reaches its full height. Between them is the ledge you can sit a beer on.
FOOT_F = [(-2.40, 1.014), (-2.047, 1.0275), (-2.02, 1.0305), (-1.99, 1.0335), (-1.95, 1.0355), (-1.90, 1.0370), (-1.75, 1.043), (-1.50, 1.055), (-1.37, 1.060), (-1.285, 1.057), (-1.246, 1.054), (-1.185, 1.043), (-1.137, 1.028), (-1.105, 1.010), (-1.075, .985), (-1.050, .955), (-1.025, .925), (-1.002, .890), (-.982, .850), (-.960, .800), (-.943, .750), (-.927, .700), (-.906, .650), (-.886, .600), (-.868, .550), (-.845, .500), (-.822, .460), (-.790, .400)]
EDGE_F = [(-2.40, 1.015), (-2.10, 1.008), (-1.95, .987), (-1.80, .981), (-1.50, .984), (-1.36, .985), (-1.30, .985), (-1.25, .983), (-1.205, .977), (-1.165, .965), (-1.135, .948), (-1.112, .925), (-1.090, .895), (-1.068, .860), (-1.045, .820), (-1.027, .775), (-1.018, .730), (-1.012, .690), (-1.003, .650), (-.988, .600), (-.972, .550), (-.955, .500), (-.920, .400)]
FOOT_R = [(2.6, 1.006), (2.42, 1.0058), (2.36, 1.0045), (2.33, 1.0036), (2.305, 1.0034), (2.268, 1.0072), (2.22, 1.0078), (2.14, 1.0082), (1.95, 1.0092), (1.75, 1.0104), (1.46, CREASE), (1.3496, 0.999), (1.239, 0.977), (1.182, 0.955), (1.1374, 0.932), (1.1001, 0.899), (1.0690, 0.868), (1.0430, 0.838), (1.0255, 0.800), (1.0110, 0.755), (0.9955, 0.710), (0.9780, 0.665), (0.9560, 0.620), (0.9375, 0.575), (0.9270, 0.535), (0.9170, 0.500), (0.9060, 0.465), (0.8880, 0.435)]
EDGE_R = [(2.6, 0.9505), (2.262, 0.9505), (2.217, 0.95), (2.06, 0.9524), (1.95, 0.953), (1.5, 0.953), (1.378, 0.947), (1.276, 0.93), (1.2293, 0.91), (1.1967, 0.888), (1.1677, 0.86), (1.125, 0.82), (1.1000, 0.790), (1.0800, 0.760), (1.0560, 0.715), (1.0400, 0.680), (1.0250, 0.650), (1.0080, 0.615), (0.9900, 0.580), (0.9750, 0.545), (0.9640, 0.510), (0.9610, 0.485), (0.9660, 0.462), (0.9800, 0.440)]
LEG_F = b.through([(.40, .74), (.50, .78), (.55, .80), (.62, .81), (.70, .87), (.80, .91), (.90, .975), (.95, 1)])      # how much of that height the front one keeps down its back leg, which runs right to the side step (st2, red2)
SWELL_F = b.through([(-2.06, .030), (-1.95, .045), (-1.82, .057), (-1.60, .066), (-1.30, .068)])
SWELL_R = b.through([(1.00, .052), (1.20, .062), (1.40, .058), (1.80, .054), (2.05, .048), (2.30, .028)])
# wheel openings in the moulded flares, (y, z), and the flares' outer edges
OPEN_F = [(-1.045, .460), (-1.069, .520), (-1.083, .600), (-1.088, .650), (-1.094, .700), (-1.107, .750), (-1.125, .800), (-1.146, .840), (-1.174, .871), (-1.206, .892), (-1.248, .905), (-1.305, .913), (-1.360, .917), (-1.450, .920),
          (-1.550, .919), (-1.645, .915), (-1.701, .907), (-1.754, .895), (-1.790, .874), (-1.812, .845), (-1.826, .814), (-1.836, .785), (-1.8445, .7640), (-1.8535, .7520), (-1.8650, .7445), (-1.8790, .7403), (-1.8920, .7370), (-1.9010, .7348), (-1.9090, .7330)]
OPEN_R = [(.935, .4255), (.950, .4260), (.970, .4285), (.989, .4330), (1.006, .4395), (1.021, .4485), (1.033, .4605), (1.043, .480), (1.051, .500), (1.058, .520), (1.0713, .560), (1.0863, .600), (1.1031, .640), (1.1219, .680), (1.1433, .720), (1.1664, .760), (1.1947, .800), (1.2125, .820), (1.2345, .840), (1.268, .857), (1.315, .868), (1.372, .875), (1.443, .878), (1.586, .871), (1.685, .847), (1.743, .815),
          (1.774, .779), (1.796, .745), (1.813, .710), (1.826, .675), (1.840, .640), (1.874, .562)]
RIM_F = [(-1.020, .460), (-1.033, .550), (-1.037, .600), (-1.041, .650), (-1.049, .700), (-1.061, .750), (-1.079, .800), (-1.103, .850), (-1.133, .890), (-1.175, .923), (-1.217, .944), (-1.262, .957), (-1.320, .965), (-1.420, .970), (-1.550, .969), (-1.650, .963), (-1.742, .948), (-1.798, .922),
         (-1.841, .876), (-1.867, .822), (-1.882, .776), (-1.894, .752), (-1.912, .7315)]
RIM_R = [(.935, .4265), (.950, .4272), (.970, .4298), (.990, .4335), (1.010, .4385), (1.030, .4445), (1.047, .4515), (1.060, .4620), (1.070, .480), (1.0755, .500), (1.083, .520), (1.095, .560), (1.1075, .600), (1.120, .640), (1.136, .680), (1.153, .720), (1.1675, .760), (1.184, .800), (1.199, .820), (1.215, .840), (1.231, .860), (1.250, .880), (1.275, .900), (1.322, .920), (1.411, .930), (1.550, .929), (1.700, .907), (1.772, .859), (1.828, .783),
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


WAIST = b.through([(u, v - .0003 * (u > 1.46)) for u, v in FOOT_R if u >= 1.46][::-1])      # the waist crease falls 4 mm on its way from the rear wheel to the lamp (st2), and the fold in the skin with it, a hair under the line the two colours meet on
FOOT_R_AT, EDGE_R_AT = b.through([q for q in FOOT_R if q[0] > 1.9][::-1]), b.through([q for q in EDGE_R if q[0] > 1.9][::-1])
FOOT_F, EDGE_F, FOOT_R, EDGE_R, OPEN_F, RIM_F = (fair(q) for q in (FOOT_F, EDGE_F, FOOT_R, EDGE_R, OPEN_F, RIM_F))
OPEN_R, RIM_R = fair(OPEN_R, .011), fair(RIM_R, .011)         # closer together, for the curl at the foot of its front leg
SOFT, SOFT_R = .22, .13                                       # share of the ledge taken up by the bend at each side of it, over the front wheel and over the rear, where the folds are crisper (st2)
SOFT_LEG = .10, .16                                           # and at the foot and the edge of the front swelling's back leg (red2, st2)
FOOT_AT = b.through(sorted((v, u) for u, v in FOOT_F if u > -1.10))      # where that leg's foot is, by height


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


def ribs(foot, edge, shares):
    """Lines from a swelling's foot to its edge that keep step with each other, so its ledge is drawn in square patches and not in slivers."""
    out = []
    for share in shares:
        line = []
        for q in _towards(foot, edge, share):
            if not line or math.dist(q, line[-1]) > .012:
                line.append(q)
        out.append(line)
    return out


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
    share = b.ease(1.03, .96, v) if -1.3 < u < 0 else 0.0
    low, high = (q + (w - q) * share for q, w in zip((SOFT, SOFT) if u < 0 else (SOFT_R, SOFT_R), SOFT_LEG))      # a straight ledge with a soft bend at its foot and its edge
    steep = 1 / (1 - (low + high) / 2)
    return steep * t * t / (2 * low) if t < low else 1 - steep * (1 - t) ** 2 / (2 * high) if t > 1 - high else steep * (t - low / 2)


# --- the back ----------------------------------------------------------------------------------------------------------------------------------------------------
BACK_AT = [(.50, 2.372), (.684, 2.379), (.930, 2.380), (.950, 2.3815), (.960, 2.3870), (.9705, 2.3940), (.976, 2.3930), (.992, 2.3895), (1.0125, 2.3840), (1.024, 2.3800), (1.057, 2.3640), (1.090, 2.3545), (1.115, 2.3530), (1.1595, 2.3500), (1.1625, 2.3485), (1.1705, 2.3350), (1.1735, 2.3315), (1.192, 2.3225), (1.661, 2.166), (1.70, 2.153)]   # middle of the rear doors
LEDGE = (.9705, 1.0055, 1.034, 1.057, 1.090, 1.1595)           # where the ledge across the rear doors is drawn with points: between them its bend is even


def eased(points, knots):
    """An even curve through measured points: its slope changes steadily from each knot to the next, and never in between. See pressed."""
    pts = [q for q in points if knots[0] <= q[0] <= knots[-1]]
    n = len(knots)

    def shares(v):
        """How much each knot's slope adds to the height at v."""
        out = [0.0] * n
        for i, (a, c) in enumerate(zip(knots, knots[1:])):
            t = max(0.0, min(1.0, (v - a) / (c - a)))
            out[i] += (c - a) * (t - t * t / 2)
            out[i + 1] += (c - a) * t * t / 2
        return out
    rows, want = [shares(v) for v, _ in pts], [y - pts[0][1] for _, y in pts]
    rows[-1], want[-1] = [q * 50 for q in rows[-1]], want[-1] * 50      # it has to end where the next part begins
    m = [[sum(r[i] * r[j] for r in rows) + (1e-9 if i == j else 0) for j in range(n)] + [sum(r[i] * w for r, w in zip(rows, want))] for i in range(n)]
    for i in range(n):                                       # least squares
        p = max(range(i, n), key=lambda q: abs(m[q][i]))
        m[i], m[p] = m[p], m[i]
        for q in range(n):
            if q != i:
                k_ = m[q][i] / m[i][i]
                m[q] = [x - k_ * y for x, y in zip(m[q], m[i])]
    slope = [m[i][n] / m[i][i] for i in range(n)]
    return lambda v: pts[0][1] + sum(a * c for a, c in zip(shares(v), slope))


_measured, _ledge = b.through(BACK_AT), eased(BACK_AT, (*LEDGE[:-1], LEDGE[-1] + .0003))      # a hair past its last points, so they face the way the ledge does and not the fold that follows


def BACK(v):
    """How far back the middle of the rear doors is, by height."""
    return _ledge(v) if LEDGE[0] <= v <= LEDGE[-1] + .0003 else _measured(v)


BACK_ROWS = (.930, .950, .960, *LEDGE, 1.1625, 1.1705, 1.1735, 1.192)      # a rounded ledge stands 15 mm proud right across the back at the waist, with a sloping underside (both edges of the opening, st2 with dx2)


def back(x, v):
    """How far back the rear face is, `x` from the middle."""
    bow = .014 + (.007 - .014) * b.ease(1.0, 1.66, v)
    return BACK(v) - bow * (x / .694) ** 2


def gate_side(v):
    """Half the width of the rear opening."""
    return .698 if v < 1.171 else .698 - .200 * (v - 1.171)


def door_top(x):
    """The top edge of the rear doors, which arches: 1.680 m in the middle, 1.667 at the corners (dx2, along the line under the rain lip)."""
    return 1.680 - .038 * x * x


# the back corner is not a curve: a flat face cuts across it, with a soft bend at each side (screws and rim of the lamps in st2 with dx2, the corner's outline in red1 and sgl)
CUT_Y = b.through([(.50, .066), (.905, .067), (1.012, .022), (1.022, .022), (1.12, .034), (1.17, .045), (1.25, .037), (1.40, .032), (1.50, .036), (1.66, .040)])      # how far forward of the back it starts,
CUT_X = b.through([(.50, .057), (.905, .057), (1.012, .032), (1.022, .032), (1.12, .054), (1.17, .064), (1.20, .054), (1.40, .045), (1.66, .040)])      # how far in from the side it ends,
CUT_SOFT = b.through([(.50, .010), (.96, .010), (1.012, .016), (1.08, .027), (1.30, .024), (1.66, .025)])                              # and how much of each face its bends take
BENDS = (.46, .54, .69, .77)                                  # where those bends start and end, as shares of ROUND
# but over the lamp the back sweeps round to the side in one upright curve, and the side's sloping ledge cuts it off: their joint is the soft line from the two-tone corner down to the
# ledge's edge (st2, (954, 654) to (1024, 685)). How far the curve has run forward of the back, for each distance from the middle
ROUND_AT, ROUND_IN, ROUND_SOFT = 2.17, .802, .018
ROUND_BACK = b.through([(.8000, .0000), (.8150, .0004), (.8251, .0020), (.8367, .0082), (.8458, .0220), (.8550, .0391), (.8644, .0632), (.8679, .0793), (.8689, .0983)])


# the ledge at the waist runs on over the tail lamp and hangs down round its top corner: its underside keeps a finger's width off the lamp's rim all the way (st2)
OVER_LAMP = b.through([(2.210, .760), (2.240, .780), (2.262, .815), (2.280, .855), (2.290, .882), (2.2955, .906), (2.3047, .9240), (2.3203, .9350), (2.3461, .9481), (2.384, .9560), (2.417, .9581), (2.60, .9581)])
HANG = b.through([(2.210, .150), (2.240, .130), (2.262, .100), (2.280, .054), (2.290, .040), (2.2955, .030), (2.3047, .018), (2.60, .0125)])


SNUG = b.through([(2.0, 0), (2.262, 0), (2.270, .02), (2.292, .58), (2.3047, .50), (2.3203, .40), (2.346, .50), (2.384, .60), (2.60, .60)])


def overhang(u, v):
    """0 on the lamp's flat bed, 1 on the ledge over it. Along the top of the lamp and round its corner it starts most of the way up: the silver rim sits snug against it, with no groove between (st2)."""
    t, snug = (v - OVER_LAMP(max(u, 2.21))) / HANG(max(u, 2.21)), SNUG(u)
    return snug * b.ease(-.3, 0, t) + (1 - snug) * b.ease(0, 1, t)


def cove(u, v):
    """How far the ledge over the lamp stands out behind the plain back, in metres."""
    return max(0.0, BACK(.9705) - BACK(v)) * overhang(u, v) if v < .9705 else 0.0


def flank(u, v, fat=True):
    """How far out the left side is, before its back corner."""
    share = swell(u, v) if fat else 0.0
    keep = 1.0 if not u > 1.2 else b.ease(0, .022, u - GROOVE_END + (v - .690) * .5)      # behind the rear flare the groove ends short of it, cut off aslant (st2)
    groove = GROOVE(v) * (keep if u > -.80 else b.ease(0, .016, u - FOOT_AT(v)) if .6 < v < .72 else 0.0)      # and in front it runs out against the foot of the arch's leg (st2, dx2)
    high = share * (SWELL_F(u) * (LEG_F(v) if u > -1.3 and v < .95 else 1) if u < 0 else SWELL_R(min(u, 2.3)))
    t = b.ease(1.162, 1.200, v)
    drop = CREASE - WAIST(u)
    high_up = v + drop * max(0.0, min(1.0, (1.162 - v) / (1.162 - CREASE + drop), (v - .80) / .15))      # the crease and the pressing over it, where it has dropped
    creased = 1 - b.ease(0, .08, share)                       # the crease dies away where a swelling begins
    return SECTION(v) + (skin(high_up) - SECTION(v)) * creased - NARROW(u) * (1 - t) - NARROW_HIGH(u) * t + groove + high


# The corner post is one smooth pressing from the lamp to the roof: the waist's step in to the glass stops at the last side window, and the ledge across the rear doors stops at their shut line
# (red2, st2). How far back it is beside the rear doors, along that shut line in st2, and how far out it is on the side, which is hidden at the step by the vent's cover
POST_BACK = b.through([(1.0125, 2.3705), (1.0540, 2.3612), (1.0814, 2.3542), (1.1147, 2.3465), (1.1474, 2.3380), (1.1966, 2.3212), (1.2294, 2.3091), (1.3300, 2.2735), (1.4275, 2.2385), (1.5132, 2.2090), (1.5710, 2.1895), (1.6585, 2.1622)])
POST_SIDE = b.through([(1.060, skin(1.060)), (1.100, skin(1.100)), (1.160, .8055), (1.200, .7935), (1.250, .7775), (1.300, .7615), (1.350, .7495)])


def _post(v):
    """How much further out than the side, and further back than the rear doors, the corner post is at this height."""
    return POST_SIDE(v) - skin(v) if 1.060 < v < 1.350 else 0.0, POST_BACK(v) - back(gate_side(v), v) if 1.0125 < v < 1.6585 else 0.0


# The front leg of the rear arch is a piece of the door by itself: from the shut line its face climbs at a steep slant to one crisp fold, and behind that it falls back to the flare. It keeps
# its height almost to the ground, where the door beside it leans in, and the door's groove stops against it. Traced in st1 and red1, height by height, where the two sight lines cross
LEG_FOLD = b.through([(.437, .828), (.445, .845), (.460, .862), (.480, .876), (.500, .883), (.530, .8885), (.560, .8905), (.680, .8915), (.720, .892), (.760, .8925), (.900, .893)])      # how far out the fold is
LEG_BACK = b.through([(.420, .800), (.445, .834), (.460, .842), (.480, .848), (.500, .852), (.530, .855), (.560, .858), (.620, .862), (.680, .866), (.740, .870), (.800, .878), (.850, .883), (.930, .893)])      # and the edge by the flare
LEG_AT = [b.through(sorted((v, u) for u, v in run if u < 1.21 and .42 < v < .92)) for run in (FOOT_R, EDGE_R, RIM_R)]


def arch_side(u, v):
    """The left side with the front leg of the rear arch as its own pressing."""
    plain = side(u, v)
    share = 1 - b.ease(.800, .885, v)
    if not share or not .8 < u < 1.35:
        return plain
    foot, fold, back_ = (run(v) for run in LEG_AT)
    door = SECTION(v) - NARROW(u)
    at = [(foot, door), (fold, LEG_FOLD(v)), (max(back_, fold + .02), LEG_BACK(v))]
    slope = [0.0] + [(q[1] - p[1]) / (q[0] - p[0]) for p, q in zip(at, at[1:])]
    x = door if u < foot else at[0][1] + slope[1] * (u - foot) if u < fold else at[1][1] + slope[2] * (u - fold)
    for (knee, high), before, after, soft in zip(at, slope, slope[1:], (.010, .007)):       # both folds are rounded
        if abs(u - knee) < soft:
            x = high + before * (u - knee) + (after - before) * (u - knee + soft) ** 2 / (4 * soft)
    return plain[0] + (x - plain[0]) * share, u, v


def side(u, v, fat=True, hung=True):
    """The skin of the left side, front guard to rear opening. Past the end of the gutter it runs on up into the roof."""
    if v > HEAD and u > GUTTER_FADE - .02:
        return corner(round(u, 6), round(v, 6))
    x = flank(u, v, fat)
    if u <= TURN:
        return x, u, v
    s = min(1.0, (u - TURN) / ROUND)
    wide, long = (q * b.ease(2.04, 2.20, u) for q in _post(v))
    x += wide
    xd, xc, soft, out = gate_side(v), x - CUT_X(v), CUT_SOFT(v), (cove(u, v) if hung else 0.0) + long
    yc = back(xc, v) + out
    runs = [(x, TURN), (x, yc - CUT_Y(v)), (xc, yc), (xd, back(xd, v) + out)]
    near_to = lambda p, q: tuple(i + (j - i) * min(.45, soft / math.dist(p, q)) for i, j in zip(p, q))
    s0, s1, s2, s3 = BENDS
    legs = [(0, runs[0]), (s0, near_to(runs[1], runs[0])), (s1, near_to(runs[1], runs[2])), (s2, near_to(runs[2], runs[1])), (s3, near_to(runs[2], runs[3])), (1, runs[3])]
    i = next(i for i in range(1, 6) if s <= legs[i][0])
    (t0, p), (t1, q) = legs[i - 1], legs[i]
    t = (s - t0) / (t1 - t0)
    bend = lambda p, m, q, t: tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * e for a, c, e in zip(p, m, q))
    m = tuple(i_ + (j - i_) * t for i_, j in zip(p, q)) if i % 2 else bend(p, runs[i // 2], q, t)
    if not hung or not .84 < v < 1.02:
        return (*m, v)
    under = overhang(u, v) * (1 - b.ease(1.004, 1.020, v))
    sweep = lambda x: (x, back(x, v) + out - ROUND_BACK(x))
    edge = sweep(flank(ROUND_AT, v, fat))
    ahead, behind = (edge[0], edge[1] - ROUND_SOFT), sweep(edge[0] - min(.45 * (edge[0] - ROUND_IN), ROUND_SOFT * .35))
    if s <= s0:
        w = (x + (edge[0] - x) * s / s0, TURN + (ahead[1] - TURN) * s / s0)
    elif s <= s1:
        w = bend(ahead, edge, behind, (s - s0) / (s1 - s0))
    elif s < s3:
        w = sweep(behind[0] + (ROUND_IN - behind[0]) * (s - s1) / (s3 - s1))
    else:
        e = sweep(ROUND_IN)
        w = tuple(i_ + (j - i_) * (s - s3) / (1 - s3) for i_, j in zip(e, runs[3]))
    return m[0] + (w[0] - m[0]) * under, m[1] + (w[1] - m[1]) * under, v


def lamp_bed(u, v):
    """The flat the tail lamp is let into. It carries on straight up behind the ledge that overhangs the lamp."""
    x, y, _ = side(u, min(v, .905), hung=False)
    return x, y, v


CORNER_IN = .034                                              # how far in from the pillar's skin it meets the roof: short of the middle of the corner's own curve, .052, where its columns would cross
CORNER_UP = .060                                              # the pillar's top, from the height of the doors to where it has become the roof
GUTTER_FADE, GUTTER_END = TURN + ROUND * .46, TURN + ROUND * .55      # over this stretch round the back corner the gutter shrinks into the body: st2 (952, 177), dx2 (722, 165)


@functools.lru_cache(None)
def corner(u, v):
    """The back pillar above the doors: no gutter and no joint, one smooth pressing that leans over into the roof."""
    foot, up, top, over, onto, side_on = _corner(round(u, 6))
    t = (v - HEAD) / CORNER_UP
    under = .0035 * max(b.ease(.88, 1.12, t), b.ease(.05, .30, t) * (1 - b.ease(GUTTER_FADE, GUTTER_FADE + .017, u)))
    if t > 1:                                                # past the joint it runs on along the roof and dips just under it, so no edge shows
        x, y, z = onto(CORNER_IN + (t - 1) * CORNER_UP)
        return x, y, z - under
    a, c = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t
    here = tuple(a * p + c * q + (1 - a) * r + (t ** 3 - t ** 2) * w for p, q, r, w in zip(foot, up, top, over))
    flat = (1 - b.ease(GUTTER_FADE, GUTTER_END, u)) * b.ease(0, .30, t)      # where the gutter starts to shrink it still lies on the roof, and by the gutter's end it has filled the trough
    x, y, z = tuple(p + (q - p) * flat for p, q in zip(here, side_on(t))) if flat else here
    clear = b.ease(GUTTER_FADE, GUTTER_FADE + .017, u) * b.ease(.18, .32, t) * (1 - b.ease(.80, 1, t))      # past the gutter it is the skin you see, so it stays clear of the roof's shoulder until the joint: level with it, the two would show through each other in torn patches
    if clear:
        z += max(0.0, roof_at(x, y)[2] + .0034 - z) * clear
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


def roof_shaded(o, above, reach=.006):
    """Where a part lies on the roof, or within `reach` of it, shade it as the roof is shaded there: the join does not show, and the two read as one pressing."""
    me = o.data
    face = me.attributes.get(b.FACING) or me.attributes.new(b.FACING, "FLOAT_VECTOR", "CORNER")
    seen = {}
    for loop in me.loops:
        i = loop.vertex_index
        if i not in seen:
            x, y, z = me.vertices[i].co
            x, left = abs(x), x >= 0
            seen[i] = None
            if z > above and y < ROOF_BACK - .002 and x < roof(ROOF_HALF, y)[0] + .02:
                u, v = roof_spot(x, y)
                p, q, r = (k.Vector(roof(*c)) for c in ((u, v), (u - 1e-4, v), (u, v + 1e-4)))
                n = (r - p).cross(q - p).normalized()
                share = 0 if u > ROOF_HALF - .004 else 1 - b.ease(reach * .6, reach, abs(n.dot(k.Vector((x, y, z)) - p)))
                seen[i] = (n if left else k.Vector((-n.x, n.y, n.z)), share) if share else None
        if seen[i]:
            n, share = seen[i]
            own = k.Vector(face.data[loop.index].vector)
            if own.length_squared > .25:
                face.data[loop.index].vector = own.lerp(n, share).normalized()
            elif share > .5:
                face.data[loop.index].vector = n
    return o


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


def door_fit(u, v):
    """How far out of the side of the car the doors stand: half of PROUD either way at the shut line between them, and nothing at their other edges. A door is stiff, so the whole of it is turned a little.
    Any bend near the shut line would show: 1 mm in a finger's width of height tips the paint by 2 degrees, and what it mirrors breaks there."""
    share = (u + .83) / (PILLAR + .83) if u < PILLAR else (u - DOOR_BACK) / (DOOR_BACK - PILLAR)      # 0 at the guard, 1 one side of the shut line and -1 the other, 0 at the back door's far edge
    return PROUD / 2 * (max(0.0, share) if u < PILLAR else min(0.0, share))


def front_frame(u, v):
    """The front door's skin: the side of the car up to the waist, and above it a frame set in from the pillars. Along the windscreen pillar the frame has an outer half that stands nearly level with it."""
    x, y, z = side(u, v)
    x += door_fit(u, v)
    if v <= 1.166:
        return x, y, z
    deep = SET_FRONT(v)
    if v > 1.184:
        step = b.ease(LEDGE_IN, LEDGE_IN + .006, (u - slant(v)))
        deep = min(.004, deep) + (deep - min(.004, deep)) * max(step, 1 - b.ease(1.184, 1.200, v))
    return x - deep, y, z


def rear_frame(u, v):
    """The back door's skin, the same way. It carries on flat behind its moulded arch."""
    x, y, z = side(u, v, False)
    x += door_fit(u, v)
    return (x - SET_REAR(v), y, z) if v > 1.166 else (x, y, z)


def turn_to(v, x=None, y=None):
    """The u, round the back corner, where the skin gets as far in as x or as far back as y."""
    lo, hi = TURN, TURN + ROUND
    for _ in range(30):
        mid = (lo + hi) / 2
        px, py, _ = side(mid, v)
        lo, hi = (mid, hi) if (px > x if x is not None else py < y) else (lo, mid)
    return lo


VENT_FRONT = b.through([(1.166, 2.124), (1.174, 2.127), (1.192, 2.135), (1.209, 2.143), (1.225, 2.151), (1.245, 2.1565), (1.267, 2.159), (1.290, 2.160), (1.321, 2.160)])      # its front edge, against that rubber


def vent_skin(u, v):
    """The plastic vent cover behind the last side window: straight up and down, a finger's thickness off the corner post. Along its front edge it closes in to the window's rubber."""
    (x0, y0, _), (x1, y1, _) = side(u, 1.170), side(u, 1.322)
    t, n, a = (1.322 - v) / .152, side(u + .002, 1.25), side(u, 1.25)
    e = (n[0] - a[0], n[1] - a[1])
    w, out = math.hypot(*e), .010
    x, y = x1 + (x0 - x1) * t + e[1] / w * out, y1 + (y0 - y1) * t - e[0] / w * out
    close = 1 - b.ease(-.004, .040, u - VENT_FRONT(v))
    return x + (min(x, flank(u, v) + .012) - x) * close, y, v


VENT_HOLLOW = [(2.200, 1.178), (2.300, 1.178), (2.300, 1.3065), (2.200, 1.3065)]      # the opening in the pillar behind both sets of the cover's louvres


HOLLOW = (.601, .648)                                        # where the ledge on the wide door slopes down into the spare's hollow
BACK_LINE = [(-1, 1.0055), (-.05, 1.0055), (0, .985), (HOLLOW[0], .985), (HOLLOW[1], 1.0055), (1, 1.0055)]      # where the two colours meet on the back doors


def rear(u, v):
    """The skin of the two rear doors, u = -x. On the wide one the ledge at the waist stops short of the spare wheel, which sits in a hollow (st2)."""
    flat = 2.380 - .1594 * (v - .930)
    slope = max(0.0, min(1.0, (HOLLOW[1] - u) / (HOLLOW[1] - HOLLOW[0])))      # a flat slope between two sharp folds
    return -u, back(u, v) - max(0, BACK(v) - flat) * b.ease(-.05, 0, u) * slope if .930 < v < 1.090 else back(u, v), v


# --- bonnet and front guards --------------------------------------------------------------------------------------------------------------------------------------
BONNET_BACK, BONNET_NOTCH, BONNET_FRONT = -0.945, -0.848, -2.100     # its back edge, where that edge meets the side shut line, and the front
SHUT_X = b.through([(-2.10, .7205), (-.845, .7340)])
SHUT_Z = b.through([(-2.10, 1.130), (-2.05, 1.1365), (-1.95, 1.1435), (-1.77, 1.157), (-1.56, 1.172), (-1.32, 1.188), (-1.10, 1.198), (-.845, 1.202)])


# The guard's front corner (st1, dx1, red1, sgl): the side turns a rounded corner and the top rolls down, onto a front face that carries on from the bonnet's. It stops at NOSE_FOOT,
# a finger's width above the grey strip, and its edge follows the strip round its end.
SHOULDER = [OVER + (WING - OVER) * q for q in (.11, .22, .34, .45, .56, .67, .80, 1)]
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
    a, up = side(y, OVER, False), side(y, OVER - .01, False)      # the wheel's swelling comes right up to here, and has no say in the shoulder
    c = (SHUT_X(y), SHUT_Z(y))
    rise = c[1] - OVER
    full = b.ease(-2.0, -1.0, y)
    p1 = (a[0] + (a[0] - up[0]) / .01 * rise * (.80 + .14 * full), OVER + rise * (.80 + .14 * full))      # it carries straight on from the side
    p2 = (c[0] + (a[0] - c[0]) * (.62 + .26 * full) - .004, c[1] - .006 * (1 - full) - .004)
    return tuple((1 - t) ** 3 * i + 3 * t * (1 - t) ** 2 * j + 3 * t * t * (1 - t) * h + t**3 * w for i, j, h, w in zip((a[0], OVER), p1, p2, c))


GUARD_FOLD = lambda u: .7544 - .0443 * max(0.0, u + 2.047)      # ahead of the wheel the guard's last 18 mm turn in under the car, along this height (st1)


def guard(u, v):
    """The front guard: the side skin, over the shoulder to the bonnet, and round the front. u is y along the car until the nose; past NOSE_ROLL it runs round the corner and down the front."""
    x, z = _shoulder(u, v)
    if u < -1.80 and v < GUARD_FOLD(u):
        x -= .78 * (GUARD_FOLD(u) - v)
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
RIDGE_Z = b.through([(-2.06, 1.190), (-1.95, 1.212), (-1.80, 1.235), (-1.60, 1.255), (-1.32, 1.280), (-1.05, 1.296), (-.95, 1.300)])
NOSE = b.through([(0, -2.152), (.20, -2.149), (.433, -2.138), (.60, -2.120), (.72, -2.100)])                          # the bonnet's leading edge, seen from above
NOSE_R = 0.026
BACK_EDGE = b.through([(0, -1.041), (.05, -1.037), (.10, -1.0275), (.20, -1.007), (.27, -.987), (.34, -.968), (.40, -.957), (.46, -.950), (.53, BONNET_BACK)])      # the bonnet's back edge bows forward in the middle, so the scuttle and its air slots show (st1, red1, sgl)
BONNET_LONG = 0.095                                           # how much of the pattern hangs down in front
U_FOOT, U_CREST, U_SHUT = .62, .53, .72
BACK_CUTS = {0: (.44, .36, .30, .25, .20, .13, .06), 1: (.38, .28, .15), 2: (.28,)}      # where its curved back edge is cut into straight lengths, out from the middle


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
        tail = b.ease(-2.00, -1.09, y) * b.ease(-1.045, -1.085, y)      # the pressed ridge down the middle: a finger wide at the back, where it stops short of the edge, running out to a point near the nose
        z += .0052 * tail * max(0.0, 1 - x / (.004 + .0085 * tail)) ** .8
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


# the gutter is not level: it bows up a little over the doors and falls away towards the back, 22 mm in all, and the roof's edge goes with it. Read off seven photographs, which agree to about 5 mm
SAG = b.through([(-.45, .003), (0, .0055), (.60, .0055), (1.10, .003), (1.50, -.002), (1.70, -.0065), (1.90, -.010), (2.05, -.0145), (2.20, -.0165), (2.45, -.017)])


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
    x, up = w * math.sin(turn) ** n if turn > 0 else 0.0, max(0.0, math.cos(turn)) ** n
    z = h * up + SAG(v) * (1 - up)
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
NOSE_X, NOSE_Y, NOSE_LONG = _run([(0, -2.158), (.20, -2.154), (.433, -2.142), (.60, -2.130), (.70, -2.120), (.757, -2.108), (.795, -2.088), (.822, -2.0645), (.838, -2.053), (.8500, -2.0455)])      # it reaches right round to the guard


def prow(u, v):
    """The grey nose panel: u along it from the middle, positive to the car's left."""
    a = min(abs(u), NOSE_LONG)
    y = NOSE_Y(a) + .014 * b.ease(.792, .748, v) * (1 - .75 * b.ease(.80, .84, a)) + .016 * b.ease(.7490, .7365, v) * (1 - b.ease(.76, .80, a))      # its bottom edge tucks under, and past the grille the lip runs on down and back (red1, dx1)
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
    """The front door's leading edge beside the windscreen pillar (st1 and red1 agree to a few millimetres)."""
    return -.596 + .875 * (v - 1.400)


# the last side window (st2, dx2 and red2, which agree to a few millimetres): the edge of the paint, anticlockwise from the bottom front corner, and the inner edge of its rubber
QUARTER = [(1.300, 1.1915), (1.345, 1.1835), (2.085, 1.1805), (2.112, 1.187), (2.134, 1.202), (2.151, 1.230), (2.159, 1.262), (2.161, 1.320), (2.156, 1.380), (2.151, 1.428), (2.142, 1.487), (2.123, 1.555), (2.085, 1.610), (2.062, 1.634), (2.044, 1.651), (2.016, 1.6595),
           (1.290, 1.6645), (1.262, 1.661), (1.248, 1.648), (1.243, 1.610), (1.249, 1.530), (1.257, 1.440), (1.266, 1.345), (1.275, 1.250), (1.282, 1.212)]
QUARTER_PANE = [(1.348, 1.2055), (2.048, 1.2005), (2.080, 1.2045), (2.106, 1.2175), (2.126, 1.243), (2.1335, 1.280), (2.1165, 1.360), (2.1005, 1.415), (2.077, 1.487), (2.058, 1.532), (2.040, 1.590), (2.029, 1.620), (2.016, 1.6305), (1.994, 1.6345),
                (1.318, 1.6385), (1.293, 1.631), (1.283, 1.612), (1.2835, 1.550), (1.289, 1.450), (1.2945, 1.360), (1.301, 1.280), (1.306, 1.240), (1.320, 1.216)]


LEDGE_IN = .030                                               # how far behind that edge the frame steps in, along the car


FRONT_GAP = b.through([(.486, -.798), (.600, -.813), (.660, -.822), (.720, -.829), (1.010, -.830), (1.180, -.812)])                              # the shut line ahead of the front door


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
        g, p, db, d, w = GAP / 2, PILLAR, DOOR_BACK, DOOR_GAP / 2, GUARD_GAP / 2
        lead = [(FRONT_GAP(v), v) for v in ((1.178, 1.012, .994, .640) if detail == 0 else (1.178, .640))]
        step_in, up = 1.1895, {0: (1.25, 1.32, 1.40, 1.48, 1.56), 1: (1.30, 1.45), 2: ()}[detail]       # where the doors step in under the pillars' feet, and heights along those edges
        beside = lambda edge, by, vs: [(edge(v) + by, v) for v in vs]
        self.front_door = b.shape([(FRONT_GAP(SILL) + w, SILL, .030), (p - d, SILL, .016), (p - d, step_in, .004)] + beside(MID_FRONT, -BESIDE, (step_in + .001, *up)) + [(MID_FRONT(HEAD) - BESIDE, HEAD, .006), (slant(HEAD) + g, HEAD, .050), (slant(1.194) + g, 1.194)] + [(y + w, v) for y, v in lead], n)
        # the windows: the edge of the paint. The frames' corners are square, all but the one by the windscreen
        self.front_glass = b.shape([(-.717, 1.193, .010), (.141, 1.193, .004), (.145, 1.655, .004), (-.316, 1.655, .045)], n)
        self.rear_glass = b.shape([(.301, 1.194, .004), (1.116, 1.191, .004), (1.095, 1.650, .004), (.306, 1.654, .004)], n)
        some = lambda run: run if detail == 0 else run[::2] if detail == 1 else run[1::3]
        self.quarter_glass, self.quarter_pane = [k.Vector(q) for q in some(QUARTER)], [k.Vector(q) for q in some(QUARTER_PANE)]
        # what shows of the glass inside each door's rubber
        self.front_pane = b.shape([(-.684, 1.2095, .008), (.1185, 1.2095, .003), (.1205, 1.6475, .003), (-.304, 1.6475, .040)], n)
        self.rear_pane = b.shape([(.332, 1.2105, .003), (1.092, 1.2075, .003), (1.071, 1.6435, .003), (.336, 1.6475, .003)], n)
        # the joint across the ledge: door arch in front of it, quarter behind
        # it opens at the swelling's foot and runs back over the ledge and down, 9 mm wide, with the arch piece's tip a little short of its end (st2)
        joint, half = [(1.2410, .9592), (1.2521, .9550), (1.2787, .9502), (1.2994, .9456), (1.3125, .9395), (1.3165, .9310), (1.3165, .905)], .0035
        if detail:
            joint = joint[2:5:2] + joint[-1:]
        self.joint = joint
        beside_joint = lambda by: [(u + by * (.6 if v > .94 else 1), v + by * (.8 if v > .94 else .5 if v > .92 else 0)) for u, v in joint]
        arch_r, arch_f = thinned(wide(OPEN_R, .022), 2 * few), thinned(wide(OPEN_F, -.022), few)       # both run front to back round the opening
        cut = next(i for i, q in enumerate(arch_r) if q[0] > joint[-1][0])
        behind = arch_r[cut:]
        # the arch piece runs a finger's width in under the flare, and comes out level with it at the foot
        ahead = [tuple(p + (q - p) * b.ease(.43, .52, rim[1]) for p, q in zip(rim, under)) for rim, under in thinned(list(zip(RIM_R, wide(RIM_R, -.010))), 2 * few) if rim[0] < joint[-1][0] - .02]
        # the flat of the door carries on a little under the arch piece, so their joint is a step and never a slot
        door_foot = [q for q in wide(FOOT_R, .022)[::-1] if SILL + .05 < q[1] < .955 and q[0] < db - g - .004]
        self.rear_door = b.shape([(p + d, SILL, .016), (.925, SILL, .006)] + door_foot + [(db - g, .975), (db - g, step_in, .004)] + beside(BACK_FRONT, -BESIDE, (step_in + .001, *up)) + [(BACK_FRONT(HEAD) - BESIDE, HEAD, .006), (MID_REAR(HEAD) + BESIDE, HEAD, .006)] + beside(MID_REAR, BESIDE, (*up[::-1], step_in + .001)) + [(p + d, step_in, .004)], n)
        # the strip between the doors, hung over their waistline from the roof to a finger's width above it
        self.strip = b.shape([(MID_FRONT(1.203), 1.203, .004), (MID_REAR(1.203), 1.203, .004)] + beside(MID_REAR, 0, up) + [(MID_REAR(HEAD), HEAD + .004)] + [(MID_FRONT(HEAD), HEAD + .004)] + beside(MID_FRONT, 0, up[::-1]), n)
        foot = [q for q in FOOT_R[::-1] if .452 < q[1] < .957 and q[0] < 1.195]
        self.over = b.shape([(.8815, .4385), (.925, .4275)] + ahead + beside_joint(-half)[::-1] + [(1.2049, .9579)] + foot[::-1], n)
        # guard: from the door round to the grille surround, under the bonnet's shut line
        self.guard_front = -2.047
        self.guard = b.shape(([(self.guard_front, .7356, .0015), (-2.035, .7314), (-1.984, .7236), (-1.940, .7202), (-1.893, .716)] if n > 1 else [(self.guard_front, .7356), (-1.893, .716)]) + [q for q in arch_f[::-1] if q[1] > .785] + [(arch_f[0][0], .426), (-.930, .428), (FRONT_GAP(SILL) - w, .441)] + [(y - w, v) for y, v in lead[::-1]] + [(-.826, 1.215), (-.845, WING)] + [(_guard_foot(v), v) for v in ((*SHOULDER[::-1], OVER, 1.046) if n > 1 else (WING, 1.12, 1.09, 1.075, 1.06))] + [(self.guard_front, 1.008)], n)
        # quarter: from the back door round to the rear opening, with the last window in it
        ue = TURN + ROUND
        tail = [q for q in behind if q[1] > .58]
        self.quarter = b.shape([(ue, .482, .01), (2.270, .4795), (2.185, .4710), (2.086, .4580), (2.030, .4505, .010), (2.000, .4535), (1.980, .4720), (1.964, .5010), (1.950, .5360), (1.932, .5650)] + tail[::-1] + beside_joint(half)[::-1] + [(1.2203, .9690), (db + g, .9600), (db + g, step_in, .004)] + beside(BACK_FRONT, 0, (step_in + .003, *up)) + [(BACK_FRONT(HEAD), HEAD), (GUTTER_FADE, HEAD), (GUTTER_FADE, HEAD + CORNER_UP * 1.12), (ue, HEAD + CORNER_UP * 1.12)], n)
        e = lambda v: gate_side(v) - GAP
        top = lambda *xs: [(q, door_top(q)) for q in xs]
        edge, over_l, over_r = e(1.667), {0: (.24, .36, .48), 1: (.36,), 2: ()}[detail], {0: (.48, .36, .24, .12, 0), 1: (.40, .15), 2: (.2,)}[detail]
        # near the hinges each door's edge is cut in, with a slanted corner, to clear them (st2, dx2)
        cut_in = [(.6912, 1.1400), (.6875, 1.1305), (.6815, 1.1240), (.673, 1.1210), (.673, 1.0120), (.6795, 1.0055), (.6928, .9998), (e(.9), .9935), (e(.9), .846), (.672, .831), (.672, .7215), (e(.9), .7215)] if detail == 0 else []
        self.barn_left = b.shape([(-e(.7), .684, .020), (-SPLIT - g, .684, .012), (-SPLIT - g, door_top(SPLIT), .012)] + top(*(-q for q in over_l)) + [(-edge, door_top(edge), .018), (-e(1.171), 1.171)] + [(-q, v) for q, v in cut_in], n)      # u = -x, so the car's left door is on the left
        self.barn_right = b.shape([(-SPLIT + g, .684, .012), (e(.7), .684, .020), *cut_in[::-1], (e(1.171), 1.171), (edge, door_top(edge), .018)] + top(*over_r) + [(-SPLIT + g, door_top(SPLIT), .012)], n)
        self.left_glass = b.shape([(-.6465, 1.189, .018), (-.176, 1.189, .018), (-.176, 1.6355, .022), (-.5650, 1.6355, .022)], n)
        self.right_glass = b.shape([(-.1205, 1.189, .018), (.6461, 1.189, .018), (.5648, 1.6355, .022), (-.1205, 1.6355, .022)], n)
        # what shows of those two panes inside their rubber (dx2)
        self.left_pane = b.shape([(-.6278, 1.206, .015), (-.196, 1.206, .015), (-.196, 1.6155, .018), (-.5532, 1.6155, .018)], n)
        self.right_pane = b.shape([(-.1005, 1.206, .015), (.6274, 1.206, .015), (.5530, 1.6155, .018), (-.1005, 1.6155, .018)], n)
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


HANDLES, HANDLE_V = (.054, 1.026), 1.069                   # the middle of the front and rear door handles, and their height (st1, st2)


def scoop(u, detail):
    """The outline of the finger scoop under a door handle centred at `u`."""
    v = HANDLE_V
    return b.shape([(u - .054, v - .0500, .022), (u + .054, v - .0500, .022), (u + .0745, v - .010, .003), (u - .0745, v - .010, .003)], 3 if detail == 0 else 1)


def upper(u, v):
    """Above the two-tone line along the side: the darker colour. Behind the rear wheel the line drops a finger's width to meet the one on the back doors (st2)."""
    if u > 1.5:
        return not _within((u, v), FOOT_R)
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
    waist = [[(-2, v), (3, v)] for v in ((.630, .6665, .690, .9945, CREASE) if detail == 0 else (CREASE,) if far else ())]      # holds the two-tone line and its ledge straight past the scoops
    brow = [[(-2, v), (3, v)] for v in (*BROW, 1.184)] if detail == 0 else []
    add("door_front_l", pane("front_door", front_frame, o.front_door, step=step * 1.4, roll=min(DOOR_EDGE, kw["roll"]), holes=(o.front_glass, *([scoop(HANDLES[0], 0)] if detail == 0 else [])), room=.003, lines=waist + brow + ([[(slant(v) + LEDGE_IN + q, v) for v in (1.215, 1.30, 1.40, 1.50, 1.60, 1.640)] for q in (0, .006)] if detail == 0 else [])))
    add("door_rear_l", pane("rear_door", rear_frame, o.rear_door, step=step * 1.4, roll=min(DOOR_EDGE, kw["roll"]), holes=(o.rear_glass, *([scoop(HANDLES[1], 0)] if detail == 0 else [])), lines=waist + brow, room=.003))
    crowned = lambda u, v: (lambda q, t: (q[0] - .0035 * t * t, q[1], q[2]))(side(u, v), 2 * (u - MID_FRONT(v)) / (MID_REAR(v) - MID_FRONT(v)) - 1)      # a little rounder than flat, so it catches the light in two tones
    add("body", *b.both(b.panel("mid_strip", crowned, o.strip, high, **{**kw, "roll": .0045 if detail == 0 else 0, "turn": {0: .024, 1: .02, 2: .02}[detail], "cols": (.200, .224, .248) if detail == 0 else ()})))
    fold = lambda *runs: [thinned(r, 2 if detail == 0 else 5) for r in runs] if not far else []
    add("door_rear_l", b.panel("door_arch", arch_side, o.over, low, (), room=.003, **{**kw, "step": step * .7, "lift": .0005, "roll": .0018 if detail == 0 else 0, "turn": .012 if not far else 0, "lines": ribs([q for q in thinned(FOOT_R, 2) if .44 < q[1] and q[0] < 1.40], EDGE_R, (.14, .50, .86, 1)) + [[(u + by, v) for u, v in thinned(EDGE_R, 2) if v < .84] for by in (-.006, .006)] if detail == 0 else fold(EDGE_R)}))
    over = SHOULDER[1:-1] if detail == 0 else [OVER + (WING - OVER) * t for t in ((.3, .5, .75) if detail == 1 else (.5,))]
    ledge = lambda foot, edge: ribs(foot, edge, (.25, .5, .75, 1)) if detail == 0 else [thinned(edge, 5)] if not far else []
    footing = [q for q in thinned(PARTING, 2 if detail == 0 else 5) if q[0] < -1.10] + [q for q in thinned(FOOT_LOW, 2 if detail == 0 else 5) if q[1] > .44]      # the swelling's foot, from the nose back and down to the side step
    corner = [NOSE_ROLL - WRAP * q for q in ((-1.4, 0, .2, .4, .6, .8, 1) if detail == 0 else (0, .5, 1) if detail == 1 else ())]
    add("body", *b.both(pane("guard", guard, o.guard, roll=min(GUARD_EDGE, kw["roll"]), cols=corner, rows=[*(q for q in rows if (q > .75 or not far) and q < CREASE), OVER, *over], lines=fold(PARTING) + ([[(-2.02, OVER), (-1.62, OVER)]] if detail == 0 else []) + ([[q for q in thinned(FOOT_LOW, 2 if detail == 0 else 5) if q[1] > .44]] if not far else []) + ledge(footing, EDGE_F) + ([[(-.70, .9945), (-.90, .9945), (-1.02, .9945), (-1.085, .9945)], *([(-.70, v), (FOOT_AT(v), v)] for v in (.630, .6665, .690)), [(FOOT_AT(v) + .016, v) for v in (.690, .6665, .630)], [(u, GUARD_FOLD(u)) for u in (-2.10, -1.98, -1.86)]] if detail == 0 else []) if not far else [thinned(PARTING, 9)], turn={0: .038, 1: .03, 2: 0}[detail])))
    bends = [TURN + ROUND * q for q in ((.46, .50, .54, .615, .69, .73, .77) if detail == 0 else (.5, .73) if detail == 1 else (.62,))]
    on_crease = lambda q: (q[0], CREASE if abs(q[1] - CREASE) < .0025 else q[1])      # a hair off the waist crease, a point would miss its sharp fold and shade a pale wedge
    foot = [on_crease(q) for q in thinned(FOOT_R, 2 if detail == 0 else 5) if q[1] > .44]
    if detail == 0:                                          # round the corner the ledge, and the underside that follows the lamp, each have their own lines
        turning = [TURN + ROUND * q for q in (.60, .54, .50, .46, .40)]
        foot = [(u, FOOT_R_AT(u)) for u in (2.48, 2.42, 2.36, *turning)] + [q for q in foot if q[0] < 2.20]
        ledge = [(u, EDGE_R_AT(u)) for u in turning] + [q for q in thinned(EDGE_R, 2) if q[0] < 2.20]
        body = ribs(foot[3:], ledge, (.14, .5, .86, 1)) + [[(u, OVER_LAMP(u) + HANG(u) * w) for u in (2.48, 2.43, 2.384, 2.350, 2.3203, 2.3047, 2.2955, 2.288, 2.278, 2.267, 2.255, 2.240)] for w in (0, .5, 1)] + [[(u, OVER_LAMP(u) + HANG(u) * .25) for u in (2.288, 2.278, 2.267, 2.255, 2.240)]]
    else:
        body = [] if far else [thinned(EDGE_R, 5)]
    around = b.both(roof_shaded(pane("quarter", side, o.quarter, (o.quarter_glass, VENT_HOLLOW) if detail == 0 else (o.quarter_glass,), cols=bends, rows=[*rows, HEAD, *(HEAD + CORNER_UP * q for q in ((.2, .4, .6, .8, 1) if detail == 0 else (.35, .7, 1) if detail == 1 else (.5, 1)))], lines=[foot] + body + [[(1.1, v), (2.2, v)] for v in ((*BROW, 1.184) if detail == 0 else ())] + ([[(u, v) for u in (begin, *bends, 2.6)] for begin, v in ((2.12, 1.024), (2.20, 1.060), (1.96, 1.100))] if detail == 0 else []) + ([[(GROOVE_END + w + (.690 - v) * .5, v) for v in (.690, .6665, .630)] for w in (0, .022)] + [[(1.46, CREASE), (1.10, CREASE)], [(1.335, .9945), (1.27, .9945), (1.225, .9945), (1.10, .9945)], [q for q in thinned(wide(FOOT_R, -.006), 2) if 1.200 < q[0] < 1.31]] if detail == 0 else [[(1.46, CREASE), (1.10, CREASE)]] if not far else []) if not far else waist, room=.003), HEAD + .012))
    if detail == 0:                                          # the narrow strip between the lamp and the bumper: at the panel's own share of the picture its shade came out in smears
        around = [k.uv.fine(p, 3, lambda at, way: at.y > 2.30 and at.z < .704) for p in around]
    add("body", *around)
    level = b.through(BACK_LINE)
    lid = lambda u, v: v > level(u)
    ramp = [[(u, .930), (u, 1.090)] for u in HOLLOW] if detail == 0 else []
    sash = lambda *us: [[(u, v) for u in us] for v in (1.1595, 1.1625, 1.1705, 1.1735)] if detail == 0 else []      # the double fold under the back windows, sharp from edge to edge of each door
    rows = BACK_ROWS if detail == 0 else (.956, .9705, 1.0055, 1.162, 1.172) if detail == 1 else (.960,)
    add("barn_left", pane("barn_left", rear, o.barn_left, (o.left_glass,), rows=rows, hard=(.950, 1.1625, 1.1705), tint=(high, lid), lines=[[(-1, 1.0055), (0, 1.0055)], *[[(-1, v), (0, v)] for v in (.930, .950, .960, .9705, *LEDGE[2:5]) if detail == 0], *sash(-1, -.681, -.147, 0)] if far or detail == 0 else []))
    add("barn_right", pane("barn_right", rear, o.barn_right, (o.right_glass,), rows=rows, hard=(.930, .950, 1.090, 1.1625, 1.1705), hard_cols=HOLLOW if detail == 0 else (), tint=(high, lid), lines=[BACK_LINE, *ramp, *([[(HOLLOW[0], v), (HOLLOW[1], v), (1, v)] for v in (.930, .950, .9605, .9705, *LEDGE[2:5])] if detail == 0 else []), *sash(-.3, -.121, .681, 1)] if far or detail == 0 else []))
    front = BONNET_FRONT - BONNET_LONG
    bow = [(w * q, BACK_EDGE(q)) for w, run in ((-1, BACK_CUTS[detail]), (1, (0, *BACK_CUTS[detail][::-1]))) for q in run]
    lid = b.shape([(U_CREST, BONNET_BACK, .012), (U_SHUT, BONNET_NOTCH, .004), (U_SHUT, front, .010), (-U_SHUT, front, .010), (-U_SHUT, BONNET_NOTCH, .004), (-U_CREST, BONNET_BACK, .012)] + bow, o.n)
    across = [U_CREST * .86, U_CREST * .96, U_CREST, U_CREST + .02, U_FOOT - .02, U_FOOT, U_FOOT + .015, .012] if detail == 0 else [U_CREST * .95, U_CREST, U_FOOT] if detail == 1 else [U_CREST, U_FOOT]
    down = [BONNET_FRONT + q for q in ((1.040, 1.015, .12, .07, .040, .026, .017, .008, -.001, -.011, -.05) if detail == 0 else (.08, .026, .008, -.011) if detail == 1 else (.03, -.01))]
    add("bonnet", b.panel("bonnet", bonnet, lid, high, **{**kw, "rows": down, "cols": [q * w for q in across for w in (-1, 1)] + [0], "turn": .022 if not far else 0}))
    top = b.shape([(-ROOF_HALF, ROOF_FRONT), (ROOF_HALF, ROOF_FRONT), (ROOF_HALF, ROOF_BACK), (-ROOF_HALF, ROOF_BACK)], 0)
    bends = [.45, .56, .64, .70, .745, .78] if detail == 0 else [.60, .74] if detail == 1 else [.7]
    near = (.006, .018, .036, .064, .100, .15, .24) if detail == 0 else (.03, .09, .2) if detail == 1 else (.012, .08)
    end = (.004, .012, .028, .055, .095, .14) if detail == 0 else (.02, .07, .14) if detail == 1 else (.012, .07)
    add("body", b.panel("roof", roof, top, high, rows=[ROOF_FRONT + q for q in near] + [ROOF_BACK - q for q in end], cols=[w * q for q in bends for w in (-1, 1)], turn=0, roll=0, steps=0, step=step))
    return out, o


def tip(o):
    """Sit the level body on its wheels as the real car sits. What hangs on the axles goes with the wheels instead."""
    me = o.data
    held = {g.index for g in o.vertex_groups if g.name.startswith("axle")}
    share = [1 - sum(g.weight for g in v.groups if g.group in held) for v in me.vertices]
    face = me.attributes.get(b.FACING)
    if face:
        for p in me.polygons:
            for i in p.loop_indices:
                n, s = k.Vector(face.data[i].vector), share[me.loops[i].vertex_index]
                if n.length_squared:
                    y, z = n.y - RAKE * s * n.z, n.z
                    face.data[i].vector = k.Vector((n.x, y - NOD * s * z, z + NOD * s * y)).normalized()
    for v, s in zip(me.vertices, share):
        sat = k.Vector(tipped(v.co))
        v.co = sat * s + (v.co + k.Vector((0, 0, HUB - TYRE))) * (1 - s)
    return o


def tipped(at):
    """The same for one point: up with y by the rake, then turned nose-down about the wheels and let down onto them."""
    z = at[2] + RAKE * at[1]
    return at[0], at[1] - NOD * (z - TYRE), z + NOD * at[1] - SIT
