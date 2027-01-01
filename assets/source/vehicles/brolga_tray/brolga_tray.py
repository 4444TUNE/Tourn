"""The Brolga Eight-Pallet: a 2014 Isuzu F-series medium rigid with a drop-side tray, without the maker's name or badges. Right-hand drive.

Axes: x to the truck's left, y backwards, z up; zero is on the ground, half way between the axles. Its wheels are separate assets, two each side behind.
"""
import carkit as q
from carkit import B, E, F, S, T, arch, trucks

FRONT, REAR, HUB, TRACK = -2.600, 2.600, .502, (2.020, 1.840)
ARCH = .610

side = lambda w, roof: [(.38, w + .006), (.70, w + .016), (1.10, w + .012), (1.50, w + .004), (1.85, w), (2.15, w - .030), (2.50, w - .082), (2.66, roof), (2.80, roof - .10)]
CAB = q.Hull(
    sides=[(-3.95, side(1.085, .96)), (-3.40, side(1.100, .975)), (-2.60, side(1.105, .985)), (-1.90, side(1.100, .975))],
    line=[(-3.70, 2.600), (-3.50, 2.676), (-3.20, 2.722), (-2.80, 2.745), (-2.40, 2.748), (-1.90, 2.735)],
    crown=[(-3.7, .060), (-3.2, .050), (-1.9, .050)], power=2.8,
    nose=[(.36, -3.800), (.50, -3.850), (.80, -3.868), (1.10, -3.862), (1.45, -3.848), (1.70, -3.828), (1.90, -3.790), (2.20, -3.706), (2.50, -3.610), (2.70, -3.530)], nose_bow=[(.36, .065), (1.2, .070), (2.5, .085)],
    tail=[(.36, -1.935), (1.5, -1.935), (2.4, -1.945), (2.7, -1.975)], tail_bow=[(.4, .006), (2.6, .010)],
    corners={"front": [(.4, .15), (1.2, .17), (1.8, .16), (2.6, .15)], "back": [(.4, .05), (2.6, .07)], "side": [(-3.8, .09), (-2.5, .085), (-1.9, .08)], "nose": .10, "tail": .07},
    more=[q.lip(FRONT, HUB, ARCH, [(0, .046), (.045, .046), (.060, .020), (.10, .004), (.16, 0)], low=.36),
          q.fold([(-3.5, 1.700), (-1.95, 1.700)], [(-.10, 0), (-.02, 0), (0, .007), (.03, .002), (.08, 0)], (.1, .1))],
    core=(.72, .80), low=.30)

UP, DOWN = 1.130, .400                                        # the cab's bottom edge, where the bumper and the skirt start, and theirs
EAVE = [T(0, -3.460), T(.40, -3.455), T(.68, -3.442), T(.76, -3.434), T(.82, -3.418), T(.862, -3.395)]      # the roof's front edge, over the screen
ROOF = [T(.886, -3.360), T(.896, -3.300), T(.898, -3.05), T(.900, -2.60), T(.890, -2.045)]
DOOR_F = [S(-3.130, 2.555), S(-3.240, 2.300), S(-3.355, 1.980), S(-3.385, 1.740), S(-3.385, UP)]
DOOR_B = [S(-2.235, UP), S(-2.235, 1.80), S(-2.245, 2.20), S(-2.265, 2.555)]
PANE = [S(-3.318, 1.690, .05), S(-2.290, 1.770, .04), S(-2.305, 2.480, .05), S(-3.110, 2.480, .04), S(-3.225, 2.190), S(-3.315, 1.900)]
GLASS = [F(0, 1.690), F(.50, 1.696), F(.86, 1.716), F(.985, 1.740, .05), F(.945, 2.15), F(.888, 2.520, .06), F(.50, 2.545), F(0, 2.550)]
SLOT = [F(0, 1.420), F(.66, 1.428), F(.735, 1.440, .01), F(.700, 1.362, .01), F(0, 1.346)]
GRILLE = [F(0, 1.318), F(.60, 1.330), F(.690, 1.336, .02), F(.600, 1.170, .02), F(0, 1.160)]
INTAKE = [F(0, .960), F(.44, .962), F(.545, .966, .02), F(.480, .640, .03), F(0, .632)]
LAMP = [F(.640, 1.050, .02), F(.86, 1.066), F(1.010, 1.072), S(-3.640, 1.074), S(-3.570, 1.060, .02), S(-3.600, .860, .04), F(.96, .800), F(.700, .790, .04)]
BACK = [B(0, 2.420), B(.66, 2.420, .05), B(.66, 1.900, .05), B(0, 1.900)]

L = q.modern.lines(
    front=[*EAVE, ROOF[0], *DOOR_F, S(-3.60, UP), F(.90, UP), F(0, UP)],
    screen=GLASS, front_holes=[(SLOT, "mesh", .05), (GRILLE, "mesh", .06)],
    doors=[([*DOOR_F[::-1], *DOOR_B[::-1]], [PANE], (-2.400, 1.560, dict(mat="black", long=.20, high=.034)))],
    boot=[E(0, -2.030), E(.50, -2.030), ROOF[-1], *DOOR_B[::-1], S(-1.990, UP), B(.90, UP), B(0, UP)], boot_holes=[BACK],
    roof=[*EAVE, *ROOF, T(.50, -2.030), T(0, -2.030)],
    frame=[DOOR_F[0], *ROOF, DOOR_B[-1]],
    sill=[S(-3.300, UP), S(-2.000, UP), S(-2.000, HUB + .10), *arch(FRONT, HUB, ARCH, 12, 168, 13), S(-3.300, .70)], border=.014)
L.headlining = [T(0, -3.500), T(.40, -3.488), T(.70, -3.450), *ROOF, T(.50, -2.030), T(0, -2.030)]
LINING = [S(-3.660, 1.160), S(-3.660, 1.640), S(-3.600, 1.860), S(-3.470, 2.28), S(-3.340, 2.560), *[T(p[1] - .03, p[2]) for p in ROOF[:-1]], T(.870, -2.035), B(.84, 2.630), B(.84, 2.480), B(.84, 1.900), S(-2.030, 1.800), S(-2.050, 1.160)]
DASH = dict(crest=(-3.290, 1.735), front=(-3.700, 1.720), half=1.02, driver=-.57, low=1.34, top_speed=120, revs=3000, reach=.27, screen=(.20, .12), wheel_r=.215, column=52, gauges=.060)


def build(detail):
    m = q.finish.materials("#EAEAE8", flake=0, cloth=("#34373C", "#44484E"), trim="#2A2B2D", mesh=.030, dust=.08, fade=.14)
    c = q.Car(CAB, m, detail)
    fit, near = q.fittings, detail == 0
    trucks.upright(c, L)
    trucks.lined(c, L, LINING, 1.700, 1.180, (-3.620, -2.050), [(-.57, -2.480, 1.600), (.57, -2.480, 1.600)], DASH, 1.03, 1.70, 1.90)
    q.cabin.bulkhead(c, 1.180, 2.690, [BACK], belt=1.700)
    # the bumper, with its lamps, steps and intake
    bumper = [F(0, UP), F(.90, UP), S(-3.60, UP), S(-3.300, UP), S(-3.300, DOWN + .03), F(1.00, DOWN), F(0, DOWN - .01)]
    c.sheet("bumper", c.whole(bumper, "front"), holes=[c.whole(INTAKE, "front"), c.on(LAMP), c.other(LAMP, "front")], both=False, step=.08, rows=(.560,), tint=(m["black"], lambda u, v: v < .560))
    c.well(c.whole(INTAKE, "front"), .07, "black", (0, 1, 0), .96, both=False, floor="mesh")
    c.seam(bumper[:4])
    c.head(LAMP, [(.780, .935, .072, "headLeft", "reflector", .05), (.935, .945, .056, "headLeft", "reflector", .05)], deep=.10, inner="bowl", floor="bowl")
    if detail != 2:
        c.sheet("lamp_turn", [F(1.010, 1.050, .01), S(-3.650, 1.056), S(-3.590, 1.044, .01), S(-3.612, .890, .01), F(1.026, .850, .01)], "lens_amber", lift=.0045, gap=0, step=.05)
        c.ribbon("name_bar", c.whole([F(.002, 1.392), F(.40, 1.394), F(.700, 1.400)], "front"), .020, "chrome", -.006, both=False)
        for z in (1.285, 1.245, 1.205):
            fit.bar(c, [F(0, z), F(.30, z + .002), F(.630, z + .006)], .016, "grey", -.012)
        for z in (.88, .80, .72):
            fit.bar(c, [F(0, z), F(.25, z), F(.500, z + .002)], .018, "black", -.012)
        # a fog lamp, and the two steps up to the door
        c.head([F(.690, .720, .02), F(.870, .724, .02), F(.870, .630, .02), F(.700, .626, .02)], [(.780, .675, .036, "headLeft", "reflector", .03)], deep=.05, inner="black", floor="black")
        for z0, z1 in ((.60, .82),):
            c.flat("step_hole", [S(-3.545, z1, .03), S(-3.345, z1, .03), S(-3.345, z0, .03), S(-3.545, z0, .03)], "black", .002)
            fit.block(c, "step", (.030, .20, .030), (1.090, -3.445, z0 + .02), "alu", .004, both=True)
        c.lens("side_turn", [S(-3.480, 1.310, .01), S(-3.420, 1.310, .01), S(-3.420, 1.230, .01), S(-3.480, 1.230, .01)], "lens_amber", "turnLeft", lift=.006, step=.05)
        c.ribbon("grab", [S(-3.418, 1.80), S(-3.405, 2.00), S(-3.340, 2.20)], .026, "black", .030, turn=.030)
    # underneath: arches, rails, what hangs on them
    fit.wheel_well(c, FRONT, HUB, ARCH + .003, .74, low=.50)
    fit.belly(c, .86, [(FRONT, ARCH + .003)], .74, start=-3.72, end=-1.98)
    trucks.rails(c, -3.60, 4.45, .865, cross=(-3.3, -1.7, -.4, 1.0, 2.6, 4.2))
    trucks.heavy_axle(c, "axle_front", FRONT, HUB, TRACK[0], drive=False)
    trucks.heavy_axle(c, "axle_rear", REAR, HUB, TRACK[1])
    if detail != 2:
        c.add(q.c.rod("driveshaft", [(0, -1.5, .74), (0, 2.38, .54)], .055, m["cast"], q.c.seg(detail, 10, 6)))
        fit.block(c, "gearbox", (.50, 1.6, .48), (0, -2.45, .84), "cast", .04)
    fit.block(c, "fuel_tank", (.46, 1.05, .46), (.780, -1.15, .690), "alu", .05)
    fit.block(c, "battery_box", (.40, .52, .40), (-.780, -1.42, .700), "black", .02)
    fit.block(c, "exhaust_box", (.42, .74, .40), (-.780, -.62, .700), "exhaust", .05)
    if detail != 2:
        for y in (-1.45, -.85):
            fit.block(c, "tank_strap", (.475, .05, .475), (.780, y, .690), "steel", .05)
        trucks.drum(c, -.78, .05, .85, .70, .130, "black", 2)
        fit.block(c, "underrun_side", (.030, 2.0, .10), (1.170, .60, .66), "alu", .006, both=True)
        fit.block(c, "underrun_side", (.030, 2.0, .10), (1.170, .60, .90), "alu", .006, both=True)
        for y in (-.25, 1.45):
            fit.block(c, "underrun_post", (.040, .05, .50), (1.145, y, .84), "steel", .004, both=True)
    trucks.deck(c, 1.240, -1.800, 4.700, 1.170, side=.40, head=1.28, bays=3)
    trucks.mudguard(c, REAR, HUB, .600, .640, 1.215, 14, 166)
    if detail != 2:
        fit.block(c, "flap", (.56, .010, .42), (.930, REAR + .640, .46), "rubber", 0, both=True)
    trucks.tail(c, 4.640, .890, 1.240)
    # mirrors, wipers, plates
    for x in (1, -1):
        arm = [(x * 1.06, -3.600, 2.44), (x * 1.24, -3.760, 2.42), (x * 1.25, -3.770, 2.0), (x * 1.24, -3.740, 1.60), (x * 1.09, -3.585, 1.58)]
        fit.hoop(c, "mirror_arm", arm, .013, "black", .05, sides=8)
    fit.wing_mirror(c, (1.270, -3.720, 2.170), (.210, .380, .100), None, "black", "black", power=6, taper=.96)
    fit.wing_mirror(c, (1.270, -3.715, 1.840), (.200, .190, .090), None, "black", "black", power=5, taper=.96)
    trucks.sweepers(c, [((-.60, 1.650), (-.57, 1.690), (-.18, 1.760), [(-.56, 1.740), (-.18, 1.770), (.12, 1.790)]), ((.20, 1.650), (.23, 1.690), (.60, 1.765), [(.24, 1.740), (.60, 1.775), (.88, 1.800)])])
    fit.plate(c, -3.872, 0, .590, "1TOR 814", front=True)
    fit.plate(c, 4.655, -.30, .890, "1TOR 814", front=False)
    return q.join(c, "brolga_tray")


globals().update(q.recipe(
    "brolga_tray", build, CAB, [2.749, 2.498, 8.593], "Likeness of a 2014 Isuzu F-series 4x2 medium rigid with a drop-side tray, without the maker's name or badges. Right-hand drive, km/h. No wheels: they are their own assets.",
    "Wheelbase, tracks, length, width and height for this class of truck; the rest drawn by eye, not measured off photographs", ["brolga-sizes", "brolga-tyres", "plates-wa"], "#EAEAE8", (FRONT, REAR), HUB,
    dash=((-.57, -3.020, 1.635), {"speed": (-.645, -3.260, 1.66), "revs": (-.495, -3.260, 1.66)}, 52, 120, 3000), eyes=[(-.57, -2.44, 2.28)], sets=q.finish.sets(trim=2048),      # a tray and its sides are a lot to cover
    lumps=lambda: q.body_lumps(CAB, None, .46, "cab") + [q.k.collision.hull("deck", [(s * 1.24, y, z) for s in (1, -1) for y in (-1.8, 4.7) for z in (.98, 1.60)]), q.k.collision.hull("headboard", [(s * 1.23, y, z) for s in (1, -1) for y in (-1.84, -1.76) for z in (1.60, 2.45)]),
                                                                    q.k.collision.hull("rails", [(s * .50, y, z) for s in (1, -1) for y in (-1.9, 4.6) for z in (.72, .98)])]))
