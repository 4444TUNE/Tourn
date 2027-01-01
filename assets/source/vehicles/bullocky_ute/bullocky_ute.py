"""The Bullocky Tow Rig: a 2021 Ford F-350 Super Duty crew-cab dually, without the maker's name or badges. Right-hand drive, as converted for Australia.

Axes: x to the car's left, y backwards, z up; zero is on the ground, half way between the axles. Its wheels are separate assets. The cab and the box are two bodies with a gap between, as on the real one.
"""
import carkit as q
from carkit import B, F, S, T, arch

FRONT, REAR, HUB, TRACK = -2.030, 2.030, .385, (1.740, 1.897)
FLAT = [(-.1, 0), (0, 0), (.1, 0)]      # a line to bend along with nothing pressed into it: the strip over the fold leans in, and with points only at its edges the noon sun lit it in teeth
ARCH_F, ARCH_R = .490, .480

side = lambda w, roof: [(.44, w - .070), (.56, w - .030), (.72, w - .010), (.92, w), (1.10, w - .006), (1.24, w - .022), (1.34, w - .046), (1.42, w - .080), (1.62, w - .155), (1.84, w - .240), (1.95, roof), (2.08, roof - .10)]
CAB = q.Hull(
    sides=[(-3.05, side(.985, .66)), (-2.40, side(1.010, .69)), (-1.40, side(1.012, .715)), (0, side(1.014, .735)), (1.10, side(1.012, .725))],
    line=[(-3.10, 1.290), (-2.94, 1.345), (-2.70, 1.372), (-2.20, 1.398), (-1.70, 1.412), (-1.420, 1.412), None, (-1.18, 1.585), (-.95, 1.752), (-.72, 1.905), (-.48, 1.990), (-.10, 2.022), (.40, 2.030), (.80, 2.010), (1.15, 1.97)],
    crown=[(-3.0, .030), (-2.2, .034), (-1.5, .034), (-1.1, .058), (-.6, .056), (.2, .050), (1.0, .054)],
    nose=[(.44, -2.900), (.56, -2.965), (.74, -2.990), (.86, -2.975), (.90, -2.930), (1.10, -2.925), (1.26, -2.905), (1.38, -2.84)], nose_bow=[(.44, .10), (.80, .115), (1.3, .115)],
    tail=[(.44, .962), (1.30, .958), (1.55, .930), (1.86, .872), (2.05, .83)], tail_bow=[(.4, .010), (1.3, .012), (1.9, .03)],
    corners={"front": [(.44, .15), (.8, .16), (1.3, .12)], "back": [(.44, .05), (1.3, .055), (1.9, .07)], "side": [(-3.0, .045), (-1.5, .040), (-1.0, .045), (0, .060), (1.0, .060)], "nose": .045, "tail": .050},
    more=[q.lip(FRONT, HUB, ARCH_F, [(0, .038), (.045, .037), (.066, .022), (.11, .006), (.20, 0)], low=.34),
          q.fold([(-2.6, 1.170), (1.1, 1.190)], [(-.09, 0), (-.02, .0), (0, .008), (.03, .002), (.09, 0)], (.15, .1)), q.fold([(-1.40, .700), (.95, .700)], [(-.07, 0), (0, .010), (.05, .002), (.10, 0)], (.1, .1)), q.fold([(-2.6, 1.262), (1.1, 1.272)], FLAT), q.fold([(-1.40, 1.345), (.95, 1.345)], FLAT)],
    more_top=[q.ridge([(-2.86, .44), (-1.48, .50)], [(-.12, 0), (-.02, .020), (.0, .023), (.20, .010), (.5, 0)], (.25, .6))],
    core=(.74, .48), low=.38)
box = lambda w: [(.44, w - .060), (.56, w - .024), (.72, w - .010), (.92, w), (1.10, w - .004), (1.26, w - .018), (1.385, w - .042), (1.45, w - .05)]
TUB = q.Hull(
    sides=[(.95, box(1.010)), (2.4, box(1.010)), (3.30, box(.998))], line=[(.9, 1.388), (3.4, 1.396)], crown=[(1, .004), (3.3, .004)],
    nose=[(.44, 1.010), (1.45, 1.010)], nose_bow=[(.44, 0), (1.45, 0)], tail=[(.44, 3.190), (.70, 3.205), (1.15, 3.212), (1.45, 3.200)], tail_bow=[(.44, .012), (1.45, .012)],
    corners={"front": .03, "back": [(.44, .07), (1.45, .06)], "side": .020, "nose": .015, "tail": .022},
    more=[q.lip(REAR, HUB, ARCH_R, [(0, .205), (.060, .204), (.105, .190), (.150, .150), (.185, .070), (.215, .012), (.26, 0)], low=.34), q.fold([(1.0, 1.190), (3.2, 1.205)], [(-.09, 0), (-.02, .0), (0, .008), (.03, .002), (.09, 0)], (.1, .2)), q.fold([(1.0, 1.262), (3.2, 1.272)], FLAT), q.fold([(1.0, 1.325), (3.2, 1.332)], FLAT)],
    core=(.84, .88), low=.38)

ROOF = [T(.700, -.480), T(.716, -.20), T(.722, .20), T(.712, .60), T(.700, .800)]
PANE_F = [S(-1.040, 1.438, .03), S(-.235, 1.446, .012), S(-.235, 1.865, .03), S(-.42, 1.862), S(-.60, 1.800), S(-.78, 1.660), S(-.94, 1.530)]
PANE_R = [S(-.115, 1.448, .012), S(.700, 1.456, .04), S(.690, 1.640), S(.655, 1.845, .05), S(.30, 1.872), S(-.115, 1.874, .03)]
CABBACK = [B(.620, 1.930), B(.690, 1.880), B(.760, 1.740), B(.850, 1.500), B(.895, 1.380), B(.910, 1.100), B(.910, .560)]
LAMP_LOW = [F(.580, 1.262, .01), F(.580, .950, .02), F(.72, .935), F(.86, .935), S(-2.700, .945, .01)]

L = q.modern.cut(
    nose=[T(0, -2.880), T(.20, -2.874), T(.40, -2.855), T(.58, -2.820), T(.72, -2.765), T(.845, -2.650)],
    edge=[T(.845, -2.650), T(.866, -2.45), T(.878, -2.15), T(.884, -1.85), T(.880, -1.55), T(.866, -1.330)],
    cowl=[T(.866, -1.330), T(.45, -1.392), T(0, -1.420)],
    lamp_low=LAMP_LOW, lamp_out=[S(-2.610, 1.080, .02), S(-2.590, 1.245, .02)], lamp_top=3,
    front_join=[S(-2.650, .880), S(-2.478, .5843)],
    arch_f=arch(FRONT, HUB, ARCH_F, 0, 156, 13), front_low=[*arch(FRONT, HUB, ARCH_F, 156, 166, 2), S(-2.560, .470), F(.78, .455), F(0, .455)],
    guard_back=[S(-1.215, 1.424), S(-1.212, 1.30), S(-1.208, .95), S(-1.215, .580)], cuts=[[S(-.170, .580), S(-.176, .95), S(-.180, 1.360)]],
    door_back=[S(.800, .580), S(.806, .95), S(.804, 1.300), S(.800, 1.440)],
    door_top=[S(.800, 1.440), S(.782, 1.660), S(.738, 1.880), S(.35, 1.922), S(-.10, 1.924), S(-.44, 1.914), S(-.64, 1.848), S(-.84, 1.700), S(-1.02, 1.565), S(-1.14, 1.470), S(-1.215, 1.424)],
    panes=[[PANE_F], [PANE_R]], handles=[(-.310, 1.235, dict(mat="chrome", long=.21, high=.034)), (.670, 1.245, dict(mat="chrome", long=.21, high=.034))],
    a_pillar=[T(.832, -1.270), T(.790, -1.04), T(.738, -.66)], roof_edge=ROOF, back_edge=CABBACK, arch_r=[], rear_low=[], rear_top=[], rear_join=[],
    sill=(.580, .490), feet=(-1.505, .930), roof=[T(0, -.520), T(.36, -.514), *ROOF, *CABBACK[:1], B(.36, 1.944), B(0, 1.948)],
    bulbs=[(.680, 1.150, .050, "headLeft", "projector", .05), (.680, 1.030, .045, "headLeft", "projector", .05), (.830, 1.090, .045, "turnLeft", "reflector", .05)],
    screen=[T(0, -1.392), T(.50, -1.345), T(.818, -1.270, .04), T(.776, -1.04), T(.722, -.67), T(.690, -.508, .05), T(.36, -.520), T(0, -.526)],
    boot=[B(0, 1.948), B(.36, 1.944), *CABBACK, B(0, .560)], boot_holes=[[B(0, 1.820), B(.50, 1.812), B(.630, 1.780, .05), B(.700, 1.520, .05), B(.50, 1.490), B(0, 1.488)]],
    back=[B(0, 1.820), B(.50, 1.812), B(.630, 1.780, .05), B(.700, 1.520, .05), B(.50, 1.490), B(0, 1.488)], back_chart="wrap",
    front_holes=[([F(0, 1.285), F(.40, 1.276), F(.545, 1.262, .02), F(.545, .935, .03), F(.40, .925), F(0, .925)], "middle", "black", .07),
                 ([F(0, .650), F(.38, .650), F(.450, .640, .02), F(.420, .520, .02), F(0, .515)], "middle", "black", .04), ([F(.620, .735, .02), F(.800, .735, .02), F(.800, .635, .02), F(.620, .635, .02)], "pair", "black", .04)])
L.coarse, L.bend = 1.9, (.62, 1.86)
L.cowl = [T(0, -1.475), T(.45, -1.450), T(.890, -1.385), T(.862, -1.255), T(.818, -1.245), T(.50, -1.315), T(0, -1.366)]
# its foot goes 2 cm below the floor: level with it, a hairline of daylight showed along the bottom of the doors
LINING = [S(-1.235, .620), S(-1.245, 1.385), T(.792, -1.275), T(.754, -1.04), T(.706, -.66), *[T(p[1] - .03, p[2]) for p in ROOF[:-1]], S(.715, 1.860), S(.790, 1.660), S(.810, 1.420), S(.815, .620)]
DASH = dict(crest=(-.830, 1.370), front=(-1.350, 1.400), half=.80, driver=-.43, low=.92, top_speed=180, revs=5000, reach=.36)


def build(detail):
    m = q.finish.materials("#EAEAE8", flake=.0, cloth=("#2B2724", "#39332E"), trim="#26272A", dust=.07, fade=.14)
    c, t = q.Car(CAB, m, detail), q.Car(TUB, m, detail)
    t.parts = c.parts
    c.steps = t.steps = 1
    fit, near = q.fittings, detail == 0
    q.modern.shell(c, L)
    q.modern.inside(c, L, LINING, 1.400, .640, (-1.28, .78), [(-.43, -.38, .990), (.43, -.38, .990)], (.34, 1.000, .70), DASH, half=.82, wall_top=1.36, back_top=1.42)
    q.cabin.bulkhead(c, .640, 1.915, L.boot_holes, belt=1.400)
    fit.wheel_well(c, FRONT, HUB, ARCH_F + .003, .62, low=.55)
    fit.wheel_well(t, REAR, HUB, ARCH_R + .003, .60, low=.55)
    fit.belly(c, .58, [(FRONT, ARCH_F + .003)], .60, end=.93)
    fit.belly(t, .58, [(REAR, ARCH_R + .003)], .60, start=1.03, end=3.14)
    fit.live_axle(c, "axle_front", FRONT, HUB, TRACK[0], leaf=False, coil=(.075, .86), off=-.26)
    fit.live_axle(c, "axle_rear", REAR, HUB, TRACK[1], diff=.165, perch=.86)
    for s in (1, -1):
        fit.box_rail(c, "chassis", [(s * .44, -2.80, .58), (s * .44, -1.4, .54), (s * .44, 1.0, .54), (s * .44, 1.8, .66), (s * .44, 3.12, .62)], .075, .170, "frame")
    # the box
    lamp = [B(.820, 1.345, .01), B(.900, 1.350), S(3.120, 1.352, .02), S(3.120, .960, .02), B(.900, .945), B(.820, .942, .01)]
    t.sheet("tub_side", [S(1.018, .580), *arch(REAR, HUB, ARCH_R, 156, 23, 14), S(3.140, .590), B(.880, .640), B(.800, .640), B(.800, 1.374), S(3.150, 1.374), T(.955, 3.138), T(.955, 1.018)], holes=[lamp], step=.15 if near else .22, lines=t.folds())
    t.lens("tail_lamp", [lamp[0], lamp[1], lamp[2], S(3.120, 1.230), B(.900, 1.226), B(.820, 1.224)], "lens_red", "tailLeft", step=.05)
    t.lens("tail_turn", [B(.902, 1.226), S(3.120, 1.230), S(3.120, 1.110), B(.902, 1.106)], "lens_clear", "turnLeft", step=.05)
    t.lens("tail_back", [B(.820, 1.224), B(.898, 1.226), B(.898, 1.106), B(.820, 1.104)], "lens_clear", "reverse", step=.05)
    t.lens("tail_stop", [B(.820, 1.104), B(.900, 1.106), S(3.120, 1.110), lamp[3], lamp[4], lamp[5]], "lens_red", "brakeLeft", step=.05)
    t.sheet("tailgate", t.whole([B(0, 1.373), B(.794, 1.371, .01), B(.794, .700, .01), B(0, .700)], "back"), both=False, step=.12 if near else .25)
    t.seam([B(.797, 1.386), B(.797, .640), B(0, .640)])
    t.sheet("bed_front", [T(-.96, 1.022), T(.96, 1.022), T(.96, 1.060), T(-.96, 1.060)], "black", chart="top", both=False, gap=0, step=.25)
    t.sheet("bed_rail", [T(.840, 1.022), T(.952, 1.022), T(.952, 3.150), T(.840, 3.150)], "black", chart="top", gap=0, lift=.002, step=.25)
    fit.block(c, "bed_back", (1.680, .060, .012), (0, 3.167, 1.390), "black", .003)
    fit.block(c, "bed_corner", (.130, .070, .012), (.898, 3.168, 1.390), "black", .003, both=True)
    fit.block(c, "bed_corner", (.130, .055, .012), (.898, 1.036, 1.387), "black", .003, both=True)
    fit.load_bed(t, .842, 1.058, 3.142, .880, 1.390 if near else 1.380, wells=(REAR, .46, .20, .24))
    c.add(q.facing(q.b.grid("tub_front", [[(-.95, 1.030, .56), (.95, 1.030, .56)], [(-.95, 1.030, 1.387), (.95, 1.030, 1.387)]], m["paint"]), (0, -1, 0)))
    fit.block(c, "step_bumper", (1.62, .17, .20), (0, 3.285, .680), "chrome", .03)
    fit.block(c, "step_bumper_end", (.26, .24, .20), (.905, 3.240, .680), "chrome", .03, both=True)
    # the bumper in front: a bright bar with its hooks
    c.sheet("bumper_bright", c.whole([F(0, .862), F(.60, .858), F(.86, .850), F(.90, .800), F(.86, .745), F(.60, .742), F(0, .742)], "front"), "chrome", both=False, gap=0, lift=.006, step=.08 if near else .25)
    if detail != 2:
        fit.block(c, "step_pad", (.90, .150, .012), (0, 3.290, .788), "black", .003)
        fit.block(c, "tow_bar", (.075, .22, .075), (0, 3.36, .520), "frame", .006)
        fit.block(c, "tow_tongue", (.060, .18, .020), (0, 3.44, .560), "frame", .006)
        ball = q.k.lathe("tow_ball", [(0, .062), (.016, .060), (.025, .040), (.016, .018), (.016, 0), (.028, 0), (.028, -.008)], 16 if near else 8, m["chrome"])
        c.add(q.b.move(ball, q.Matrix.Translation((0, 3.47, .574))))
        for s in (1, -1):
            fit.hoop(c, "tow_hook", [(s * .50, -2.93, .600), (s * .50, -3.035, .600), (s * .50, -3.035, .545), (s * .50, -2.93, .545)], .012, "black", .02, sides=8)
        # the grille: two broad bright bars tied by a middle one, in a bright frame
        c.ribbon("grille_frame", [F(0, 1.296), F(.40, 1.288), F(.560, 1.272), F(.560, .926), F(.40, .914), F(0, .914)], .026, "chrome", .006)
        for z in (1.180, 1.030):
            fit.bar(c, [F(0, z), F(.26, z), F(.540, z - .002)], .072, "chrome", .004, turn=.020)
        for s in (.20, .36):
            c.ribbon("grille_post", [F(s, 1.065), F(s, 1.145)], .020, "chrome", .002)
        for z in (1.245, 1.105, .965):
            fit.bar(c, [F(0, z), F(.26, z), F(.535, z - .002)], .014, "gloss", -.010)
        t.sheet("gate_handle", [B(-.14, 1.300, .01), B(.14, 1.300, .01), B(.14, 1.220, .01), B(-.14, 1.220, .01)], "chrome", both=False, lift=.008, gap=0)
        fit.side_step(c, .990, -1.30, .92, .510, .050, "chrome", tread=None)
        for i, x in enumerate((-.50, -.13, 0, .13, .50)):      # the five roof lamps an American wide load wears
            p = CAB.top(x, -.40)
            c.add(fit.c.lit(q.b.move(q.k.box("roof_lamp", (.085, .055, .028), (0, 0, .012), m["lens_amber"], .008 if near else 0, 1 if near else 0), q.Matrix.Translation(p)), "parkLeft"))
        fit.block(c, "flap", (.44, .008, .34), (.800, REAR + .560, .50), "rubber", 0, both=True)
    c.bulb(.710, .685, .040, "parkLeft", .030, "projector")
    fit.wing_mirror(c, (1.215, -.920, 1.530), (.205, .360, .120), (.960, -.960, 1.400), "chrome")
    fit.plate(c, None, 0, .585, "1TOR 350", front=True)
    fit.plate(c, 3.372, 0, .690, "1TOR 350", front=False)
    fit.pipe(c, [(.30, .9, .52), (.46, 1.2, .54), (.56, 2.6, .58), (.72, 3.05, .50)], .050)
    fit.wipers(c, [((.02, -1.415), (.05, -1.385), (.42, -1.310), [(.06, -1.322), (.42, -1.310), (.74, -1.262)]), ((-.68, -1.365), (-.65, -1.335), (-.30, -1.325), [(-.64, -1.290), (-.30, -1.325), (.02, -1.336)])])
    return q.join(c, "bullocky_ute")


globals().update(q.recipe(
    "bullocky_ute", build, CAB, [2.634, 1.809, 6.576], "Likeness of a 2021 Ford F-350 Super Duty dually, without the maker's name or badges. Right-hand drive conversion, km/h. No wheels: they are their own assets.",
    "Width, height, wheelbase and rear track as published; the length, front track and the rest drawn by eye, not measured off photographs", ["bullocky-sizes", "bullocky-tyres", "plates-wa"], "#EAEAE8", (FRONT, REAR), HUB,
    dash=((-.43, -.500, 1.270), {"speed": (-.495, -.800, 1.295), "revs": (-.365, -.800, 1.295)}, 26, 180, 5000), eyes=[(-.43, -.36, 1.64)],
    lumps=lambda: q.body_lumps(CAB, [-1.9, -.9], .48, "cab") + q.body_lumps(TUB, [2.1], .56, "tub") + [q.k.collision.hull("step", [(s * .95, y, z) for s in (1, -1) for y in (3.25, 3.50) for z in (.50, .78)])]))
