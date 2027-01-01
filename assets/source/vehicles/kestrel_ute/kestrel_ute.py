"""The Kestrel Dual-Cab: a 2019 Toyota Hilux SR5, without the maker's name or badges. Right-hand drive.

Axes: x to the car's left, y backwards, z up; zero is on the ground, half way between the axles. Its wheels are a separate asset. The cab and the tub are two bodies with a gap between, as on the real one.
"""
import carkit as q
from carkit import B, F, S, T, arch

FRONT, REAR, HUB, TRACK = -1.5425, 1.5425, .366, (1.535, 1.550)
ARCH = .458

side = lambda w, roof: [(.30, w - .075), (.42, w - .030), (.56, w - .010), (.72, w), (.92, w - .006), (1.06, w - .022), (1.15, w - .046), (1.22, w - .080), (1.40, w - .160), (1.62, w - .262), (1.72, roof), (1.84, roof - .09)]
CAB = q.Hull(
    sides=[(-2.55, side(.890, .55)), (-2.00, side(.918, .58)), (-1.10, side(.922, .600)), (0, side(.924, .612)), (.60, side(.924, .606)), (1.10, side(.920, .590))],
    line=[(-2.60, 1.000), (-2.46, 1.050), (-2.20, 1.092), (-1.80, 1.138), (-1.30, 1.180), (-.985, 1.198), None, (-.72, 1.372), (-.45, 1.560), (-.20, 1.716), (.06, 1.785), (.36, 1.803), (.68, 1.790), (.94, 1.760), (1.10, 1.72)],
    crown=[(-2.5, .050), (-1.8, .050), (-1.0, .046), (-.6, .060), (-.2, .055), (.4, .045), (1.0, .050)],
    nose=[(.28, -2.44), (.38, -2.515), (.52, -2.545), (.66, -2.530), (.74, -2.505), (.90, -2.480), (1.02, -2.440), (1.15, -2.35)], nose_bow=[(.30, .12), (.60, .15), (1.0, .17)],
    tail=[(.30, 1.022), (1.20, 1.018), (1.40, .990), (1.66, .930), (1.80, .890)], tail_bow=[(.3, .010), (1.2, .012), (1.7, .03)],
    corners={"front": [(.3, .16), (.6, .18), (1.05, .14)], "back": [(.3, .05), (1.2, .055), (1.7, .07)], "side": [(-2.5, .05), (-1.0, .040), (-.5, .045), (.4, .055), (1.0, .055)], "nose": .05, "tail": .045},
    more=[q.lip(FRONT, HUB, ARCH, [(0, .034), (.030, .033), (.045, .020), (.10, .007), (.20, 0)], low=.20),
          q.fold([(-1.20, .860), (0, .900), (1.0, .925)], [(-.14, 0), (-.03, .0), (0, .007), (.04, .002), (.14, 0)], (.35, .25))],
    more_top=[q.ridge([(-2.42, .34), (-1.05, .46)], [(-.09, 0), (0, .018), (.14, .011), (.34, 0)], (.25, .55))],
    core=(.66, .45), low=.25)
TUB = q.Hull(
    sides=[(1.0, [(.30, .850), (.42, .895), (.56, .914), (.72, .923), (.92, .918), (1.10, .902), (1.235, .880), (1.30, .87)]), (2.2, [(.30, .850), (.42, .895), (.56, .914), (.72, .923), (.92, .918), (1.10, .902), (1.235, .880), (1.30, .87)]), (2.75, [(.30, .84), (.42, .880), (.56, .897), (.72, .905), (.92, .900), (1.10, .886), (1.235, .866), (1.30, .86)])],
    line=[(.9, 1.238), (2.9, 1.246)], crown=[(1, .004), (2.8, .004)],
    nose=[(.30, 1.046), (1.3, 1.046)], nose_bow=[(.3, 0), (1.3, 0)], tail=[(.30, 2.668), (.60, 2.690), (.95, 2.700), (1.3, 2.690)], tail_bow=[(.3, .012), (1.3, .012)],
    corners={"front": .03, "back": [(.3, .07), (1.3, .06)], "side": .018, "nose": .015, "tail": .020},
    more=[q.lip(REAR, HUB, ARCH, [(0, .034), (.030, .033), (.045, .020), (.10, .007), (.20, 0)], low=.20), q.fold([(1.0, .925), (2.7, .958)], [(-.14, 0), (-.03, .0), (0, .007), (.04, .002), (.14, 0)], (.1, .25))],
    core=(.80, .82), low=.25)

ROOF = [T(.560, -.170), T(.574, .10), T(.580, .45), T(.566, .78), T(.556, .865)]
PANE_F = [S(-.520, 1.222, .03), S(.235, 1.230, .012), S(.235, 1.655, .03), S(.05, 1.652), S(-.10, 1.610), S(-.28, 1.475), S(-.44, 1.322)]
PANE_R = [S(.345, 1.232, .012), S(.862, 1.240, .05), S(.842, 1.430), S(.800, 1.590, .06), S(.68, 1.643), S(.50, 1.656), S(.345, 1.658, .03)]
CABBACK = [B(.480, 1.742), B(.560, 1.690), B(.640, 1.560), B(.760, 1.300), B(.805, 1.160), B(.820, .900), B(.820, .440)]

L = q.modern.cut(
    nose=[T(0, -2.448), T(.16, -2.442), T(.32, -2.420), T(.45, -2.385), T(.60, -2.318), T(.735, -2.200)],
    edge=[T(.735, -2.200), T(.768, -2.00), T(.786, -1.70), T(.792, -1.40), T(.788, -1.12), T(.772, -.900)],
    cowl=[T(.772, -.900), T(.40, -.958), T(0, -.985)],
    lamp_low=[F(.455, .985, .01), F(.490, .890, .02), F(.62, .865), F(.75, .880), S(-2.250, .905, .01)], lamp_out=[S(-2.000, .985, .01), S(-1.935, 1.055, .02)], lamp_top=3,
    front_join=[S(-2.120, .810), S(-2.010, .700), S(-1.930, .660)],
    arch_f=arch(FRONT, HUB, ARCH, 0, 145, 13), front_low=[*arch(FRONT, HUB, ARCH, 145, 176, 3), S(-2.050, .330), F(.70, .300), F(0, .300)],
    guard_back=[S(-.745, 1.212), S(-.742, 1.08), S(-.738, .70), S(-.745, .440)], cuts=[[S(.300, .440), S(.292, .80), S(.288, 1.150)]],
    door_back=[S(.930, .440), S(.938, .70), S(.938, 1.100), S(.932, 1.235)],
    door_top=[S(.932, 1.235), S(.915, 1.440), S(.868, 1.630), S(.72, 1.700), S(.42, 1.715), S(.06, 1.710), S(-.13, 1.655), S(-.32, 1.510), S(-.50, 1.368), S(-.66, 1.262), S(-.745, 1.212)],
    panes=[[PANE_F], [PANE_R]], handles=[(.165, 1.030, dict(mat="chrome", long=.22, high=.030)), (.800, 1.048, dict(mat="chrome", long=.22, high=.030))],
    a_pillar=[T(.728, -.845), T(.682, -.60), T(.610, -.30)], roof_edge=ROOF, back_edge=CABBACK, arch_r=[], rear_low=[], rear_top=[], rear_join=[],
    sill=(.440, .345), feet=(-1.000, .985), roof=[T(0, -.205), T(.30, -.199), *ROOF, *CABBACK[:1], B(.30, 1.752), B(0, 1.756)],
    bulbs=[(.620, .945, .038, "headLeft", "projector", .045), (.740, .962, .034, "turnLeft", "reflector", .05)],
    screen=[T(0, -.955), T(.45, -.915), T(.715, -.842, .03), T(.668, -.60), T(.597, -.30), T(.565, -.194, .05), T(.30, -.205), T(0, -.211)],
    boot=[B(0, 1.756), B(.30, 1.752), *CABBACK, B(0, .440)], boot_holes=[[B(0, 1.640), B(.40, 1.632), B(.520, 1.600, .05), B(.600, 1.330, .05), B(.40, 1.302), B(0, 1.300)]],
    back=[B(0, 1.640), B(.40, 1.632), B(.520, 1.600, .05), B(.600, 1.330, .05), B(.40, 1.302), B(0, 1.300)], back_chart="wrap",
    front_holes=[([F(0, .965), F(.36, .958), F(.418, .940, .02), F(.470, .800, .02), F(.395, .610, .03), F(0, .602)], "middle", "black", .05),
                 ([F(.560, .700, .03), F(.765, .735, .03), F(.800, .640, .03), F(.720, .545, .03), F(.535, .545, .03)], "pair", "black", .05)],
    dark_front=.445)
L.coarse, L.bend = 1.2, (.48, 1.66)
L.cowl = [T(0, -1.040), T(.40, -1.012), T(.795, -.950), T(.765, -.830), T(.715, -.820), T(.45, -.885), T(0, -.930)]
# its foot goes 2 cm below the floor: level with it, a hairline of daylight showed along the bottom of the doors
LINING = [S(-.765, .460), S(-.775, 1.170), T(.690, -.848), T(.648, -.60), T(.580, -.30), *[T(p[1] - .03, p[2]) for p in ROOF[:-1]], S(.855, 1.640), S(.905, 1.450), S(.935, 1.200), S(.940, .460)]
DASH = dict(crest=(-.395, 1.150), front=(-.920, 1.180), half=.72, driver=-.38, low=.72, top_speed=200, revs=5000, reach=.34, cheek=0.05)


def build(detail):
    m = q.finish.materials("#EAEAE8", flake=.0, cloth=("#26272A", "#2C2D30"), dust=.07, fade=.14)
    c, t = q.Car(CAB, m, detail), q.Car(TUB, m, detail)
    t.parts = c.parts
    fit, near = q.fittings, detail == 0
    q.modern.shell(c, L)
    q.modern.inside(c, L, LINING, 1.190, .480, (-.82, .86), [(-.38, .02, .800), (.38, .02, .800)], (.66, .820, .62), DASH, lever=(0, -.02, .78), wall_top=1.16, back_top=1.25)
    if detail == 0:                                          # the last of the daylight between the dash and the pillars
        side = lambda z: c.h.side(-0.947, z)[0] - .028
        for s in (1, -1):
            c.add(q.cabin.facing(q.b.grid("plug", [[(s * x, -0.947, min(z, c.h.top(x, -0.947)[2] - .014)) for x in (.50, side(z))] for z in (0.8, 1.02, 1.22)], m["vinyl"]), (0, 1, 0)))
    q.cabin.bulkhead(c, .480, 1.725, L.boot_holes, belt=1.190)
    fit.wheel_well(c, FRONT, HUB, ARCH + .003, .56, low=.44)
    fit.wheel_well(t, REAR, HUB, ARCH + .003, .56, low=.44)
    fit.belly(c, .46, [(FRONT, ARCH + .003)], .56, end=.98)
    fit.belly(t, .46, [(REAR, ARCH + .003)], .56, start=1.06, end=2.64)
    fit.half_shafts(c, "axle_front", FRONT, HUB, TRACK[0])
    fit.live_axle(c, "axle_rear", REAR, HUB, TRACK[1])
    # the tub
    lamp = [B(.700, 1.195, .01), B(.800, 1.200), S(2.560, 1.205, .02), S(2.560, .865, .03), B(.800, .838), B(.700, .835, .01)]
    t.sheet("tub_side", [S(1.052, .440), *arch(REAR, HUB, ARCH, 171, 9, 14), S(2.620, .455), B(.840, .640), B(.690, .640), B(.690, 1.226), S(2.630, 1.226), T(.862, 2.624), T(.862, 1.052)], holes=[lamp], step=.10 if near else .22, lines=t.folds())
    t.lens("tail_lamp", [lamp[0], lamp[1], lamp[2], S(2.560, 1.082), B(.800, 1.078), B(.700, 1.075)], "lens_red", "tailLeft", step=.05)
    t.lens("tail_turn", [B(.700, 1.075), B(.800, 1.078), S(2.560, 1.082), S(2.560, .985), B(.800, .982), B(.700, .980)], "lens_amber", "turnLeft", step=.05)
    t.lens("tail_back", [B(.700, .980), B(.800, .982), S(2.560, .985), lamp[3], lamp[4], lamp[5]], "lens_clear", "reverse", step=.05)
    t.sheet("tailgate", t.whole([B(0, 1.226), B(.684, 1.224, .01), B(.684, .645, .01), B(0, .645)], "back"), both=False, step=.08 if near else .25)
    t.seam([B(.687, 1.236), B(.687, .640), B(0, .640)])
    t.sheet("bed_front", [T(-.86, 1.060), T(.86, 1.060), T(.86, 1.095), T(-.86, 1.095)], "black", chart="top", both=False, gap=0, step=.25)
    t.sheet("bed_rail", [T(.770, 1.060), T(.872, 1.060), T(.872, 2.640), T(.770, 2.640)], "black", chart="top", gap=0, lift=.002, step=.25)
    fit.block(c, "bed_back", (1.520, .060, .012), (0, 2.657, 1.240), "black", .003)
    fit.block(c, "bed_corner", (.112, .060, .012), (.809, 2.656, 1.240), "black", .003, both=True)
    fit.block(c, "bed_corner", (.112, .050, .012), (.809, 1.068, 1.238), "black", .003, both=True)
    fit.load_bed(t, .772, 1.092, 2.632, .790, 1.240, wells=(REAR, .36, .17, .20))
    c.add(q.facing(q.b.grid("tub_front", [[(-.86, 1.066, .44), (.86, 1.066, .44)], [(-.86, 1.066, 1.237), (.86, 1.066, 1.237)]], m["paint"]), (0, -1, 0)))
    fit.block(c, "step_bumper", (1.36, .115, .150), (0, 2.740, .560), "chrome", .03)
    fit.block(c, "step_bumper_end", (.24, .20, .150), (.775, 2.695, .560), "chrome", .03, both=True)
    if detail != 2:
        fit.block(c, "step_pad", (.80, .100, .012), (0, 2.742, .641), "black", .003)
        t.sheet("gate_handle", [B(-.115, 1.085, .01), B(.115, 1.085, .01), B(.115, 1.015, .01), B(-.115, 1.015, .01)], "chrome", both=False, lift=.008, gap=0)
        fit.hoop(c, "sports_bar", [(.74, 1.16, 1.24), (.70, 1.16, 1.58), (-.70, 1.16, 1.58), (-.74, 1.16, 1.24)], .030, "chrome", .12)
        fit.hoop(c, "sports_leg", [(.715, 1.185, 1.50), (.735, 1.60, 1.25)], .024, "chrome", both=True)
        fit.side_step(c, .915, -.78, .92, .405, .036, "alu")
        # the grille: a bright frame round black slats
        c.ribbon("grille_frame", [F(0, .970), F(.36, .964), F(.428, .944), F(.482, .800), F(.402, .600), F(0, .592)], .024, "chrome", .006)
        for z, x in ((.900, .405), (.850, .425), (.800, .440), (.750, .425), (.700, .405), (.650, .385)):
            fit.bar(c, [F(0, z), F(.20, z - .001), F(x, z - .004)], .020, "gloss", .000)
    c.bulb(.660, .640, .042, "parkLeft", .035, "projector")
    fit.wing_mirror(c, (1.030, -.440, 1.300), (.215, .215, .135), (.872, -.480, 1.215), "chrome")
    fit.plate(c, None, 0, .520, "1TOR 385", front=True)
    fit.plate(c, 2.800, 0, .560, "1TOR 385", front=False)
    fit.pipe(c, [(.30, .9, .44), (.44, 1.1, .46), (.44, 1.9, .50), (.60, 2.35, .44)], .032)
    fit.wipers(c, [((.02, -.975), (.05, -.945), (.36, -.880), [(.06, -.890), (.36, -.880), (.64, -.835)]), ((-.60, -.930), (-.57, -.900), (-.26, -.893), [(-.56, -.858), (-.26, -.893), (.02, -.902)])])
    return q.join(c, "kestrel_ute")


globals().update(q.recipe(
    "kestrel_ute", build, CAB, [2.274, 1.582, 5.375], "Likeness of a 2019 Toyota Hilux SR5 dual cab, without the maker's name or badges. Right-hand drive, km/h. No wheels: they are their own asset.",
    "Wheelbase, tracks, length, width and height as published; the rest drawn by eye, not measured off photographs", ["kestrel-sizes", "kestrel-tyres", "plates-wa"], "#EAEAE8", (FRONT, REAR), HUB,
    dash=((-.38, -.055, 1.050), {"speed": (-.445, -.365, 1.075), "revs": (-.315, -.365, 1.075)}, 24, 200, 5000), eyes=[(-.38, .05, 1.42)],
    lumps=lambda: q.body_lumps(CAB, None, .36, "cab") + q.body_lumps(TUB, [1.9], .44, "tub")))
