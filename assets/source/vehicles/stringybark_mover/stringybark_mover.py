"""The Stringybark Prime Mover: a 2012 Kenworth T409 6x4 with a sleeper, without the maker's name or badges. Right-hand drive.

Axes: x to the truck's left, y backwards, z up; zero is on the ground, 2.6 m behind the front axle. Its wheels are separate assets, two each side on both back axles. Three shapes make it: cab and sleeper, bonnet, and front guards.
"""
import carkit as q
from carkit import B, E, F, S, T, arch, trucks

FRONT, REARS, HUB, TRACK = -2.600, (1.930, 3.270), .502, (2.060, 1.840)
ARCH = .600

side = lambda w, roof: [(1.00, w - .010), (1.40, w), (1.90, w - .004), (2.10, w - .016), (2.40, w - .050), (2.70, w - .090), (3.00, w - .115), (3.30, w - .150), (3.46, roof), (3.60, roof - .12)]
CAB = q.Hull(
    sides=[(-1.35, side(.985, .78)), (-.60, side(1.000, .80)), (.20, side(1.030, .82)), (.98, side(1.030, .82))],
    line=[(-1.00, 2.700), (-.84, 2.790), (-.60, 2.828), (-.30, 2.850), (-.06, 2.880), (.16, 3.020), (.42, 3.270), (.66, 3.420), (.84, 3.462), (1.02, 3.455)],
    crown=[(-1.0, .050), (-.2, .045), (1.0, .050)], power=2.8,
    nose=[(.95, -1.245), (1.90, -1.245), (1.98, -1.236), (2.20, -1.118), (2.45, -.980), (2.66, -.868), (2.80, -.790)], nose_bow=[(.95, .050), (1.9, .050), (2.7, .050)],
    tail=[(.95, .985), (2.6, .985), (3.2, .965), (3.5, .930)], tail_bow=[(1.0, .006), (3.4, .010)],
    corners={"front": [(1.0, .09), (1.9, .07), (2.7, .07)], "back": [(1.0, .05), (3.3, .07)], "side": [(-1.2, .09), (-.1, .10), (1.0, .12)], "nose": .07, "tail": .08}, core=(.60, .68), low=.92)
hood = lambda w: [(.70, w), (1.10, w), (1.45, w - .012), (1.70, w - .045), (1.95, w - .11), (2.10, w - .2)]
HOOD = q.Hull(
    sides=[(-3.50, hood(.520)), (-3.00, hood(.600)), (-2.30, hood(.720)), (-1.70, hood(.820)), (-1.20, hood(.880))],
    line=[(-3.46, 1.600), (-3.30, 1.655), (-3.00, 1.712), (-2.50, 1.790), (-2.00, 1.862), (-1.60, 1.915), (-1.20, 1.960)], crown=[(-3.4, .050), (-1.2, .060)],
    nose=[(.60, -3.420), (1.10, -3.420), (1.40, -3.400), (1.66, -3.366), (1.8, -3.33)], nose_bow=[(.6, .05), (1.6, .06)], tail=[(.6, -1.200), (2.0, -1.200)], tail_bow=[(.6, .0), (2, .0)],
    corners={"front": [(.6, .07), (1.6, .08)], "back": .02, "side": [(-3.4, .10), (-1.2, .15)], "nose": .05, "tail": .01}, core=(.28, .55), low=.62)
WINGS = q.Hull(
    sides=[(y, [(.40, w - .012), (.70, w), (.95, w - .012), (1.15, w - .05), (1.35, w - .13), (1.5, w - .22)]) for y, w in ((-3.55, 1.150), (-3.10, 1.196), (-2.60, 1.214), (-1.90, 1.200))],
    line=[(-3.52, 1.140), (-3.40, 1.240), (-3.20, 1.325), (-2.95, 1.378), (-2.60, 1.398), (-2.25, 1.372), (-2.00, 1.300), (-1.88, 1.235)], crown=[(-3.5, .030), (-2.6, .035), (-1.9, .030)],
    nose=[(.40, -3.470), (.75, -3.490), (.98, -3.470), (1.12, -3.420), (1.25, -3.330)], nose_bow=[(.4, .085), (1.1, .10)], tail=[(.4, -1.915), (1.3, -1.925)], tail_bow=[(.4, .0), (1.3, .0)],
    corners={"front": [(.5, .22), (1.1, .24)], "back": .03, "side": [(-3.4, .16), (-2.6, .15), (-1.9, .10)], "nose": .13, "tail": .03},
    more=[q.lip(FRONT, HUB, ARCH, [(0, .022), (.030, .022), (.050, .008), (.12, 0)], low=.40)], core=(.66, .80), low=.36)

LOW = 1.060
ROOF = [T(.790, -.705), T(.800, -.50), T(.806, -.20), T(.806, .10), T(.806, .45), T(.800, .86)]
DOOR_F = [S(-.775, 2.580), S(-.890, 2.330), S(-1.010, 2.090), S(-1.105, 1.950), S(-1.120, 1.860), S(-1.120, LOW)]
DOOR_B = [S(-.135, LOW), S(-.135, 1.90), S(-.140, 2.30), S(-.150, 2.680)]
TOP = [S(-.190, 2.702), S(-.715, 2.692)]
PANE = [S(-1.010, 2.000, .04), S(-.200, 2.000, .04), S(-.208, 2.620, .05), S(-.730, 2.612, .04), S(-.838, 2.330)]
GLASS = [F(.016, 2.022), F(.50, 2.016), F(.840, 2.026, .05), F(.828, 2.330), F(.790, 2.660, .05), F(.40, 2.682), F(.016, 2.688)]
WHOLE = [F(0, 2.022), *GLASS[1:-1], F(0, 2.688)]
L = q.modern.lines(
    front=[E(0, -.745), E(.40, -.740), ROOF[0], *DOOR_F, F(.80, LOW), F(0, LOW)], screen=WHOLE,
    doors=[([*DOOR_F[::-1], *TOP[::-1], *DOOR_B[::-1]], [PANE], (-.270, 1.900, dict(mat="chrome", long=.16, high=.030)))],
    frame=[ROOF[0], *ROOF[1:3], T(.806, -.020), S(-.020, 1.90), S(-.020, LOW), *DOOR_B, *TOP, DOOR_F[0]],
    boot=[T(0, .915), T(.50, .912), ROOF[-1], ROOF[-2], ROOF[-3], T(.806, -.020), S(-.020, 1.90), S(-.020, LOW), S(.930, LOW), B(.60, LOW), B(0, LOW)], boot_holes=[],
    roof=[T(0, -.745), T(.40, -.740), *ROOF, T(.50, .912), T(0, .915)], border=.016)
L.headlining = [T(0, -.790), T(.40, -.795), T(.74, -.810), T(.815, -.76), T(.834, -.66), T(.838, -.50), T(.838, -.20), *ROOF[3:], T(.50, .912), T(0, .915)]
LINING = [S(-1.190, 1.240), S(-1.190, 1.820), S(-1.070, 2.090), S(-.950, 2.330), S(-.850, 2.570), S(-.790, 2.690), *[T(p[1] - .035, p[2]) for p in ROOF[1:3]], T(.771, .040), S(.060, 2.660), S(.060, 1.240)]
DASH = dict(crest=(-.860, 1.965), front=(-1.180, 1.985), half=.90, driver=-.50, low=1.46, top_speed=120, revs=2400, reach=.24, screen=(.18, .11), wheel_r=.225, column=42, gauges=.060)


def build(detail):
    m = q.finish.materials("#9B1B1E", flake=0, cloth=("#3A2A26", "#4A3630"), trim="#2B2826", mesh=.034, dust=.04)
    c = q.Car(CAB, trucks.polish(m), detail)
    c.steps = 1
    fit, near, far, n = q.fittings, detail == 0, detail == 2, q.c.seg(detail, 24, 12, 6)
    trucks.upright(c, L)
    trucks.lined(c, L, LINING, 1.960, 1.260, (-1.150, .050), [(-.50, -.300, 1.680), (.50, -.300, 1.680)], DASH, .92, 1.95, 2.55)
    q.cabin.bulkhead(c, 1.260, 2.870, y=.052, belt=1.960)
    if not far:                                               # the bar down the middle of the two-piece screen
        c.ribbon("screen_bar", [F(0, 2.010), F(0, 2.35), F(0, 2.700)], .040, "black", .002, both=False)
    bonnet(c, detail)
    guards(c, detail)
    below(c, detail)
    # on the cab: visor, marker lamps, horns, mirrors, wipers, grab rails
    visor = [[(x, -.985 + .10 * abs(x), 2.735 - .020 * x * x), (x, -.845 + .09 * abs(x), 2.800 - .045 * x * x)] for x in (-.78, -.55, -.28, 0, .28, .55, .78)]
    c.add([q.facing(q.b.grid("visor", visor, m["alu"], smooth=40), (0, -.3, 1)), q.facing(q.b.grid("visor_under", [[(x, y, z - .006) for x, y, z in r] for r in visor], m["black"], smooth=40), (0, .3, -1))])
    if not far:
        for x in (-.62, -.31, 0, .31, .62):
            p = CAB.top(x, -.700)
            c.add(q.b.stand(q.k.lathe("marker", [(.030, 0), (.028, .030), (.018, .046), (0, .050)], n // 2, m["lens_amber"], smooth=60), (x, -.700, p[2] - .004), (0, 0, 0)))
        for s in (1, -1):
            c.add(q.b.stand(q.k.lathe("horn", [(0, .52), (.030, .50), (.022, .40), (.026, .12), (.050, .03), (.072, 0), (.060, .004), (.02, .08), (0, .09)], n, m["chrome"], smooth=40), (s * .16, -.68, 2.945), (-90, 0, 0)))
            fit.block(c, "horn_foot", (.03, .05, .10), (s * .16, -.42, 2.900), "chrome", .004)
    for s in (1, -1):
        fit.hoop(c, "mirror_arm", [(s * .93, -1.000, 2.56), (s * 1.19, -1.060, 2.56), (s * 1.19, -1.060, 1.96), (s * .99, -1.020, 1.96)], .012, "chrome", .05, sides=8)
        fit.hoop(c, "grab", [(s * 1.000, -.075, 1.45), (s * 1.060, -.075, 1.50), (s * 1.050, -.075, 2.20), (s * .985, -.075, 2.26)], .015, "chrome", .04, sides=8)
    fit.wing_mirror(c, (1.190, -1.045, 2.290), (.190, .400, .070), None, "chrome", "chrome", power=6, taper=.98)
    fit.wing_mirror(c, (1.190, -1.045, 1.990), (.170, .150, .065), None, "chrome", "chrome", power=5, taper=.98)
    trucks.sweepers(c, [((-.66, 1.975), (-.63, 2.000), (-.36, 2.170), [(-.62, 2.060), (-.36, 2.180), (-.12, 2.300)]), ((.10, 1.975), (.13, 2.000), (.40, 2.170), [(.14, 2.060), (.40, 2.180), (.64, 2.300)])])
    for s in (1, -1):                                         # the stacks
        c.add(q.k.lathe("stack", [(.062, 1.00), (.062, 3.62), (.070, 3.70), (.060, 3.70), (.052, 3.55), (0, 3.55)], n, m["chrome"], at=(s * .930, 1.110, 0), smooth=40))
        c.add(q.k.lathe("muffler", [(.065, 1.42), (.110, 1.46), (.112, 1.48), (.112, 2.62), (.110, 2.64), (.065, 2.68)], n, m["alu"], at=(s * .930, 1.110, 0), smooth=40))
        if not far:
            for z in (1.60, 2.50):
                fit.block(c, "stack_bracket", (.10, .16, .05), (s * .930, 1.040, z), "steel", .004)
    fit.plate(c, -3.690, 0, .560, "1TOR 409", front=True)
    fit.plate(c, 3.765, -.30, .760, "1TOR 409", front=False)
    return q.join(c, "stringybark_mover")


def bonnet(c, detail):
    """The long sloping bonnet and its bright grille."""
    h, fit = trucks.second(c, HOOD), q.fittings
    step = .10 if detail == 0 else .30
    edge = [T(.385, -3.300), T(.440, -3.00), T(.540, -2.30), T(.620, -1.70), T(.680, -1.215)]
    h.sheet("bonnet", h.across([T(0, -3.318), T(.25, -3.314), *edge, T(0, -1.215)]), chart="top", both=False, step=step)
    h.sheet("bonnet_side", [*edge, S(-1.215, 1.05), S(-3.290, 1.05), S(-3.290, 1.40)], step=step)
    h.seam(edge, [T(0, -3.318), T(.25, -3.314), edge[0]])
    if detail != 2:
        h.ribbon("bonnet_bead", [T(0.0, -3.30), T(0.0, -2.30), T(0.0, -1.24)], .030, "chrome", .006, chart="top", both=False)
        for y in (-2.60, -2.45, -2.30, -2.15, -2.00):         # louvres in its sides
            h.ribbon("louvre", [S(y, 1.50), S(y + .02, 1.64)], .050, "black", .0015)
    hole = [F(0, 1.540), F(.30, 1.535), F(.400, 1.505, .07), F(.415, 1.20), F(.415, .800, .03), F(0, .800)]
    shell = [T(0, -3.318), T(.25, -3.314), edge[0], S(-3.290, 1.40), S(-3.290, 1.05), S(-3.300, .740), F(0, .740)]
    h.sheet("grille_shell", h.whole(shell, "front"), "chrome", holes=[h.whole(hole, "front")], both=False, step=step)
    h.well(h.whole(hole, "front"), .06, "black", (0, 1, 0), .98, both=False, floor="mesh")
    if detail != 2:
        for x in (-.32, -.24, -.16, -.08, .08, .16, .24, .32):
            fit.block(h, "grille_bar", (.014, .022, .68), (x, -3.405, 1.160), "alu", .003)
        fit.block(h, "grille_spine", (.045, .030, .735), (0, -3.412, 1.170), "chrome", .006)


def guards(c, detail):
    """The front guards, with the headlamps in them, and the bumper."""
    w, fit, m = trucks.second(c, WINGS), q.fittings, c.m
    lamp = [F(.600, 1.064, .03), F(.80, 1.060), F(1.000, 1.044, .05), F(.985, .850, .05), F(.80, .836), F(.600, .834, .03)]
    line = [T(.860, -1.940), T(.790, -2.60), T(.730, -3.10), T(.560, -3.340), F(.455, 1.02), F(.455, .600), F(.95, .600), S(-3.200, .600), *arch(FRONT, HUB, ARCH, 10, 170, 14)[::-1], S(-1.945, .606), S(-1.945, 1.08)]
    w.sheet("wing", line, holes=[lamp], step=.075 if detail == 0 else .25, lines=w.folds(False))
    w.flat("wing_top", [T(.48, -3.345), T(.62, -3.345), T(.80, -3.24), T(.90, -3.06), T(.92, -2.80), T(.94, -2.40), T(.94, -1.960), T(.62, -1.960)], "paint", -.0015, chart="top")
    w.head(lamp, [(.715, .948, .088, "headLeft", "reflector", .05), (.895, .946, .084, "headLeft", "reflector", .06)], deep=.11, inner="bowl", floor="chrome")
    if detail != 2:
        w.ribbon("lamp_frame", [F(.803, 1.060), *lamp[2:], lamp[0], F(.797, 1.060)], .020, "chrome", .005)
        w.lens("side_turn", [S(-3.255, 1.060, .01), S(-3.170, 1.070, .01), S(-3.170, 1.010, .01), S(-3.255, 1.000, .01)], "lens_amber", "turnLeft", lift=.006, step=.05)
    fit.wheel_well(w, FRONT, HUB, ARCH + .003, .56, low=.50)
    if detail != 2:
        fit.block(w, "guard_back", (.58, .012, .54), (.860, -1.934, .870), "black", 0, both=True)
    path = [(1.215, -3.02), (1.215, -3.30), (1.150, -3.52), (.98, -3.625), (.55, -3.665), (0, -3.675)]
    path = path + [(-x, y) for x, y in path[-2::-1]]
    rows = []
    for i, (x, y) in enumerate(path):
        a, b_ = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
        nx, ny = b_[1] - a[1], -(b_[0] - a[0])
        long = q.math.hypot(nx, ny)
        nx, ny = nx / long, ny / long
        sg = 1 if nx * x + ny * (y + 2.6) > 0 else -1
        rows.append([(x - sg * nx * d, y - sg * ny * d, z) for d, z in ((.05, .745), (.008, .745), (0, .735), (0, .400), (.008, .390), (.05, .390))])
    o = q.b.grid("bumper", rows, m["alu"], around=True, caps=True, smooth=40)
    c.add(q.outward(o, 0, -3.3, .56))
    if detail != 2:
        for x in (.62, .80):
            w.add(fit.c.lit(q.b.stand(q.k.lathe("driving_lamp", [(.0, .012), (.05, .010), (.058, 0), (.058, -.03)], q.c.seg(detail, 24, 12), m["beam"], smooth=50), (x, -3.660, .610), (90, 0, 0)), "headLeft"), both=True)


def below(c, detail):
    """Rails, axles, tanks, steps, guards and the turntable."""
    fit, m, far = q.fittings, c.m, detail == 2
    trucks.rails(c, -3.35, 3.700, .860, cross=(-3.2, -1.2, .2, 1.3, 2.6, 3.6))
    trucks.heavy_axle(c, "axle_front", FRONT, HUB, TRACK[0], drive=False)
    for bone, y in zip(("axle_rear", "axle_rear_2"), REARS):
        trucks.heavy_axle(c, bone, y, HUB, TRACK[1], springs=False)
    if not far:
        fit.block(c, "engine", (.70, 1.70, .78), (0, -2.30, 1.10), "cast", .05)
        fit.block(c, "gearbox", (.50, 1.3, .50), (0, -.80, .92), "cast", .05)
        c.add([q.c.rod("driveshaft", [(0, -.2, .86), (0, 1.72, .56)], .058, m["cast"], q.c.seg(detail, 10, 6)), q.c.rod("driveshaft", [(0, 2.12, .54), (0, 3.06, .54)], .050, m["cast"], q.c.seg(detail, 10, 6))])
        for y in REARS:                                       # air bags on their trailing arms
            for s in (1, -1):
                c.add(q.k.lathe("air_bag", [(.10, .46), (.13, .50), (.135, .56), (.115, .60), (.135, .64), (.13, .70), (.10, .74)], q.c.seg(detail, 18, 10), m["rubber"], at=(s * .425, y + .36, 0), smooth=50))
                fit.block(c, "trailing_arm", (.09, .90, .07), (s * .425, y - .05, .425), "frame", .006)
        fit.block(c, "cab_floor", (1.90, 2.15, .050), (0, -.13, 1.070), "under", 0)
    for s in (1, -1):
        trucks.drum(c, s * .840, -.560, 1.020, .740, .335, "alu", 3)
        # steps and the battery box ahead of the tank
        fit.block(c, "step_box", (.46, .82, .50), (s * .850, -1.235, .700), "alu", .015)
        if not far:
            for z in (.475, .955):
                fit.block(c, "step_tread", (.16, .78, .030), (s * 1.090, -1.235, z), "alu", .006)
            fit.block(c, "tank_step", (.14, .50, .030), (s * 1.130, -.30, .960), "alu", .006)
    for y in REARS:
        trucks.mudguard(c, y, HUB, .585, .640, 1.225, 24, 156, mat="alu")
    trucks.turntable(c, 2.560, 1.210)
    fit.block(c, "turntable_base", (.95, .80, .045), (0, 2.560, 1.000), "frame", 0)
    if not far:
        fit.block(c, "deck_plate", (.86, .78, .020), (0, 1.420, .995), "alu", .004)
        fit.block(c, "flap", (.58, .010, .40), (.930, 3.790, .48), "rubber", 0, both=True)
        fit.block(c, "flap_arm", (.62, .03, .05), (.720, 3.780, .700), "steel", .004, both=True)
    fit.block(c, "tail_bar", (2.10, .050, .15), (0, 3.720, .760), "alu", .008)
    fit.block(c, "lamp_box", (.46, .075, .125), (.830, 3.792, .760), "steel", .006, both=True)      # stands the lamps out behind the mudguards and above the flaps, where they can be seen
    for x, name, mat in ((.96, "turnLeft", "lens_amber"), (.83, "tailLeft", "lens_red"), (.70, "reverse", "lens_clear")):
        o = q.k.lathe("tail_lamp", [(0, .020), (.035, .018), (.050, .010), (.052, 0)], q.c.seg(detail, 20, 10, 6), m[mat], smooth=50)
        c.add(fit.c.lit(q.b.stand(o, (x, 3.829, .760), (-90, 0, 0)), name), both=True)


hull = q.k.collision.hull
globals().update(q.recipe(
    "stringybark_mover", build, CAB, [2.569, 3.433, 7.509], "Likeness of a 2012 Kenworth T409 6x4 prime mover with a sleeper, without the maker's name or badges. Right-hand drive, km/h. No wheels: they are their own assets.",
    "Axle spread, tracks, length, width and height for this class of truck; the rest drawn by eye, not measured off photographs", ["stringybark-sizes", "stringybark-tyres", "plates-wa"], "#9B1B1E", (FRONT, *REARS), HUB, origin="2.6 m behind the front axle, on the ground",
    dash=((-.50, -.620, 1.865), {"speed": (-.575, -.830, 1.89), "revs": (-.425, -.830, 1.89)}, 42, 120, 2400), eyes=[(-.50, -.27, 2.34)], sets=q.finish.sets(paint=2048, trim=2048),
    lumps=lambda: q.body_lumps(CAB, [-.5, .1], 1.06, "cab") + q.body_lumps(HOOD, [-2.6], .74, "bonnet") + q.body_lumps(WINGS, [-2.7], .95, "guards")
    + [hull("tanks", [(s * 1.17, y, z) for s in (1, -1) for y in (-1.6, 1.0) for z in (.44, 1.05)]), hull("rails", [(s * .5, y, z) for s in (1, -1) for y in (1.0, 3.75) for z in (.72, 1.20)]), hull("bumper", [(s * 1.2, y, z) for s in (1, -1) for y in (-3.66, -3.3) for z in (.40, .74)])]))
