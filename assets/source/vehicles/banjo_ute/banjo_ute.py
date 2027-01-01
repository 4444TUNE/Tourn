"""The Banjo Single-Cab: a 1998 Toyota Hilux 4x4 single cab with a steel tray, without the maker's name or badges. Right-hand drive.

Axes: x to the car's left, y backwards, z up; zero is on the ground, 1.54 m behind the front axle. Its wheels are a separate asset.
"""
import carkit as q
from carkit import B, F, S, T, arch

FRONT, REAR, HUB, TRACK = -1.540, 1.310, .366, (1.510, 1.480)       # 2850 mm between them, as published; zero stays where the long one's middle is
ARCH = .440

side = lambda w, roof: [(.42, w - .028), (.56, w - .010), (.74, w), (.94, w - .004), (1.06, w - .020), (1.14, w - .040), (1.22, w - .068), (1.40, w - .130), (1.58, w - .196), (1.68, roof), (1.80, roof - .10)]
CAB = q.Hull(
    sides=[(-2.45, side(.800, .55)), (-1.90, side(.832, .58)), (-1.10, side(.840, .600)), (-.40, side(.846, .618)), (.40, side(.844, .616))],
    line=[(-2.46, .990), (-2.32, 1.030), (-2.00, 1.072), (-1.60, 1.108), (-1.20, 1.132), (-.980, 1.140), None, (-.76, 1.318), (-.54, 1.500), (-.34, 1.652), (-.14, 1.738), (.06, 1.768), (.26, 1.766), (.50, 1.735)],
    crown=[(-2.4, .040), (-1.8, .038), (-1.0, .036), (-.6, .052), (-.2, .050), (.4, .048)],
    nose=[(.42, -2.270), (.56, -2.318), (.70, -2.330), (.86, -2.322), (.98, -2.300), (1.10, -2.24)], nose_bow=[(.40, .10), (.70, .12), (1.0, .125)],
    tail=[(.42, .460), (1.10, .458), (1.35, .432), (1.60, .380), (1.76, .350)], tail_bow=[(.4, .010), (1.2, .012), (1.7, .03)],
    corners={"front": [(.4, .13), (.8, .14), (1.05, .11)], "back": [(.4, .05), (1.2, .055), (1.7, .07)], "side": [(-2.4, .040), (-1.0, .035), (-.5, .045), (.4, .055)], "nose": .045, "tail": .045},
    more=[q.lip(FRONT, HUB, ARCH, [(0, .040), (.040, .040), (.060, .022), (.10, .006), (.18, 0)], low=.30),
          q.fold([(-2.2, .930), (.5, .965)], [(-.09, 0), (-.02, .0), (0, .006), (.03, .002), (.08, 0)], (.1, .1))],
    more_top=[q.ridge([(-2.28, .38), (-1.02, .46)], [(-.07, 0), (0, .012), (.14, .007), (.30, 0)], (.25, .45))],
    core=(.64, .44), low=.34)

ROOF = [T(.560, -.155), T(.574, .00), T(.578, .16), T(.572, .285)]
PANE = [S(-.580, 1.168, .03), S(.290, 1.178, .03), S(.268, 1.420), S(.235, 1.600, .05), S(.02, 1.622), S(-.18, 1.590, .04), S(-.36, 1.452), S(-.50, 1.300)]
CABBACK = [B(.490, 1.700), B(.560, 1.650), B(.610, 1.540), B(.690, 1.320), B(.735, 1.160), B(.750, .940), B(.750, .480)]
GLASS = [B(0, 1.590), B(.40, 1.582), B(.500, 1.552, .05), B(.580, 1.250, .05), B(.40, 1.222), B(0, 1.220)]

L = q.modern.cut(
    nose=[T(0, -2.268), T(.18, -2.264), T(.36, -2.244), T(.52, -2.206), T(.680, -2.140)],
    edge=[T(.680, -2.140), T(.706, -1.96), T(.722, -1.70), T(.730, -1.40), T(.730, -1.12), T(.722, -.920)],
    cowl=[T(.722, -.920), T(.40, -.965), T(0, -.988)],
    lamp_low=[F(.430, .972, .01), F(.430, .842, .01), F(.56, .836), F(.655, .836, .01)], lamp_out=[F(.668, .968, .01)], lamp_top=1,
    front_join=[F(.655, .760), S(-2.060, .740), S(-1.960, .560)],
    arch_f=arch(FRONT, HUB, ARCH, 0, 152, 13), front_low=[],
    guard_back=[S(-.775, 1.150), S(-.772, 1.04), S(-.768, .75), S(-.770, .490)], cuts=[],
    door_back=[S(.350, .490), S(.356, .80), S(.352, 1.170), S(.330, 1.420)],
    door_top=[S(.330, 1.420), S(.292, 1.610), S(.240, 1.668), S(.02, 1.680), S(-.19, 1.650), S(-.39, 1.512), S(-.55, 1.360), S(-.69, 1.212), S(-.775, 1.150)],
    panes=[[PANE]], handles=[(.245, 1.025, dict(mat="black", long=.16, high=.032))],
    a_pillar=[T(.690, -.862), T(.650, -.64), T(.600, -.34)], roof_edge=ROOF, back_edge=CABBACK, arch_r=[], rear_low=[], rear_top=[], rear_join=[],
    sill=(.490, .420), feet=(-1.065, .425), roof=[T(0, -.190), T(.30, -.185), *ROOF, *CABBACK[:1], B(.30, 1.706), B(0, 1.710)],
    screen=[T(0, -.958), T(.42, -.930), T(.676, -.868, .04), T(.636, -.64), T(.586, -.34), T(.560, -.178, .05), T(.30, -.190), T(0, -.196)], border=.014,
    boot=[B(0, 1.710), B(.30, 1.706), *CABBACK, B(0, .480)], boot_holes=[GLASS], back=GLASS, back_chart="wrap")
GRILLE = [F(0, .975), F(.30, .972), F(.416, .966, .01), F(.416, .842, .01), F(0, .838)]
L.bumper_front = [*L.nose, F(.668, .968), F(.655, .836), F(.655, .760), F(.40, .745), F(0, .742)]
L.head = ([F(.436, .972, .01), F(.436, .842, .01), F(.650, .842, .01), F(.660, .966, .01)], [])
L.front_holes = [(GRILLE, "middle", "black", .05), (L.head[0], "pair", "void", .05)]
L.cowl = [T(0, -1.030), T(.40, -1.008), T(.738, -.955), T(.716, -.850), T(.676, -.845), T(.42, -.905), T(0, -.935)]
L.bend = (.52, 1.64)
LINING = [S(-.790, .560), S(-.800, 1.110), T(.656, -.868), T(.616, -.64), T(.570, -.34), *[T(p[1] - .03, p[2]) for p in ROOF[:-1]], S(.270, 1.580), S(.340, 1.380), S(.380, 1.150), S(.385, .560)]
DASH = dict(crest=(-.480, 1.095), front=(-.905, 1.120), half=.68, driver=-.35, low=.72, top_speed=180, revs=6000, reach=.35, screen=(.18, .055), column=30, cheek=0.05)


def build(detail):
    m = q.finish.materials("#ECEAE4", flake=0, cloth=("#4B4F57", "#5D626B"), trim="#262729", dash="#3A3C40", dust=.08, fade=.14)
    c = q.Car(CAB, m, detail)
    fit, near = q.fittings, detail == 0
    q.modern.shell(c, L)
    q.modern.inside(c, L, LINING, 1.190, .560, (-.84, .36), [(-.35, -.10, .830), (.28, -.10, .830)], None, DASH, lever=(0, -.16, .78), half=.70, wall_top=1.09, back_top=1.20)
    if detail == 0:                                          # the last of the daylight between the dash and the pillars
        side = lambda z: c.h.side(-0.932, z)[0] - .028
        for s in (1, -1):
            c.add(q.cabin.facing(q.b.grid("plug", [[(s * x, -0.932, min(z, c.h.top(x, -0.932)[2] - .014)) for x in (.50, side(z))] for z in (0.8, 0.98, 1.16)], m["vinyl"]), (0, 1, 0)))
    q.cabin.bulkhead(c, .560, 1.712, [GLASS], belt=1.190)
    fit.wheel_well(c, FRONT, HUB, ARCH + .003, .52, low=.48)
    fit.belly(c, .50, [(FRONT, ARCH + .003)], .52, end=.44)
    fit.half_shafts(c, "axle_front", FRONT, HUB, TRACK[0])
    fit.live_axle(c, "axle_rear", REAR, HUB, TRACK[1], perch=.95)
    for s in (1, -1):
        fit.box_rail(c, "chassis", [(s * .38, -2.20, .56), (s * .40, -1.0, .50), (s * .44, .4, .54), (s * .44, 1.1, .66), (s * .44, 2.0, .66), (s * .44, 2.52, .62)], .065, .130, "frame")
    for y in (-2.0, .1, .75, 2.3) if detail != 2 else ():
        fit.block(c, "crossmember", (.86, .07, .09), (0, y, .53 if y < .5 else .62), "frame", 0)
    tray(c, detail)
    # the grille, lamps and their corners, the steel bumper
    if detail != 2:
        for z in (.945, .918, .891, .864):
            fit.bar(c, [F(0, z), F(.20, z), F(.405, z - .001)], .012, "grey", -.004)
        c.ribbon("grille_frame", [F(0, .982), F(.30, .980), F(.423, .974), F(.423, .834), F(.30, .830), F(0, .830)], .016, "black", .004)
        c.ribbon("lamp_frame", [F(.430, .976), F(.666, .972), F(.656, .833), F(.430, .833)], .012, "black", .003)
    c.lens("headlamp", [F(.440, .966, .01), F(.655, .962, .01), F(.645, .847, .01), F(.440, .847, .01)], "lens_clear", "headLeft", lift=-.004, step=.05)
    c.lens("corner_lamp", [F(.678, .964, .01), S(-2.040, .955, .01), S(-2.075, .850, .01), F(.666, .840, .01)], "lens_amber", "turnLeft", lift=.005, step=.04)
    fit.block(c, "bumper", (1.36, .11, .185), (0, -2.372, .645), "black", .025)
    fit.block(c, "bumper_end", (.20, .36, .185), (.745, -2.250, .645), "black", .04, both=True)
    fit.block(c, "valance", (1.30, .05, .14), (0, -2.290, .500), "black", .01)
    fit.wing_mirror(c, (.985, -.530, 1.270), (.190, .165, .080), (.835, -.560, 1.190), "black", "black")
    fit.plate(c, -2.430, 0, .645, "1TOR 098", front=True)
    fit.plate(c, 2.600, .45, .720, "1TOR 098", front=False)
    fit.pipe(c, [(.34, -.2, .48), (.36, .9, .52), (.58, 1.95, .56), (.62, 2.45, .50)], .028)
    c.sheet("side_lamp", [S(-1.020, .900, .01), S(-.930, .902, .01), S(-.930, .868, .01), S(-1.020, .866, .01)], "lens_amber", lift=.004, gap=0, step=.05)
    fit.wipers(c, [((.02, -.980), (.05, -.950), (.36, -.890), [(.06, -.898), (.36, -.882), (.60, -.848)]), ((-.58, -.938), (-.55, -.910), (-.26, -.902), [(-.56, -.866), (-.26, -.893), (.02, -.908)])])
    return q.join(c, "banjo_ute")


def tray(c, detail):
    """A steel tray: runners, a chequer-plate floor, drop sides with their catches, a headboard with its rack, guards and lamps."""
    fit, m, near, k = q.fittings, c.m, detail == 0, q.k
    X, Y0, Y1, Z = .900, .540, 2.590, .985
    fit.block(c, "tray_floor", (2 * X - .02, Y1 - Y0, .030), (0, (Y0 + Y1) / 2, Z), "deck", .004)
    for s in (1, -1):
        fit.block(c, "tray_runner", (.06, Y1 - Y0 - .06, .11), (s * .44, (Y0 + Y1) / 2, .80 + .08), "steel", .004)
    for i in range(6 if detail != 2 else 0):
        fit.block(c, "tray_bearer", (2 * X - .06, .05, .06), (0, Y0 + .12 + i * .365, Z - .045), "steel", 0)
    fit.block(c, "tray_edge", (.040, Y1 - Y0, .085), (X - .010, (Y0 + Y1) / 2, Z - .020), "steel", .006, both=True)
    fit.block(c, "tray_edge_back", (2 * X, .040, .085), (0, Y1 - .010, Z - .020), "steel", .006)
    # the drop sides: a skin, its top rail and ribs
    top = Z + .245
    for name, size, at, both in (("side", (.022, Y1 - Y0 - .10, .225), (X - .012, (Y0 + Y1) / 2 + .03, Z + .128), True), ("tail", (2 * X - .06, .022, .225), (0, Y1 - .012, Z + .128), False)):
        fit.block(c, "tray_" + name, size, at, "steel", .003, both)
        if detail != 2:
            rail = (.036, size[1], .030) if both else (size[0], .036, .030)
            fit.block(c, "tray_rail", rail, (at[0], at[1], top - .008), "steel", .006, both)
            fit.block(c, "tray_rail", rail, (at[0], at[1], Z + .022), "steel", .006, both)
            if both:
                for i in range(6):
                    fit.block(c, "tray_rib", (.032, .030, .19), (at[0] + .004, Y0 + .16 + i * .350, Z + .125), "steel", .004, True)
            else:
                for i in range(6):
                    fit.block(c, "tray_rib", (.030, .032, .19), (-X + .20 + i * .28, at[1] + .004, Z + .125), "steel", .004)
    for y in (Y0 + .02, Y1 - .04):
        fit.block(c, "tray_post", (.045, .045, .26), (X - .024, y, Z + .125), "steel", .006, both=True)
    # the headboard: uprights, rails and mesh bars
    head = 1.80
    for s in (1, -1):
        fit.hoop(c, "headboard", [(s * .84, Y0 + .02, Z), (s * .84, Y0 + .02, head - .02)], .020, "steel", 0, sides=8)
    fit.hoop(c, "headboard_top", [(-.84, Y0 + .02, head), (.84, Y0 + .02, head)], .022, "steel", 0, sides=8)
    if detail != 2:
        for z in (1.24, 1.52):
            fit.hoop(c, "headboard_rail", [(-.84, Y0 + .02, z), (.84, Y0 + .02, z)], .013, "steel", 0, sides=6)
        for i in range(11 if near else 6):
            x = -.72 + 1.44 * i / (10 if near else 5)
            fit.hoop(c, "headboard_bar", [(x, Y0 + .02, 1.24), (x, Y0 + .02, head)], .007, "steel", 0, sides=5)
        fit.block(c, "headboard_plate", (1.68, .012, .24), (0, Y0 + .02, 1.115), "steel", .002)
        for s in (1, -1):
            fit.block(c, "rack_end", (.05, .05, .05), (s * .84, Y0 + .02, head + .020), "steel", .006)
    # guards over the back wheels, flaps, and the lamps under the tray
    arc = [(REAR + .47 * q.math.cos(a), HUB + .47 * q.math.sin(a)) for a in (q.math.radians(20 + 140 * i / 12) for i in range(13))]
    for s in (1, -1):
        skin = [[(s * .600, y, z), (s * .880, y, z)] for y, z in arc]
        g = q.b.grid("guard", skin, m["black"], smooth=50)
        under = q.b.grid("guard_under", [[(x, y, z - .006) for x, y, z in r] for r in skin], m["black"], smooth=50)
        c.add([q.facing(g, (0, 0, 1)), q.facing(under, (0, 0, -1))])
    if detail != 2:
        fit.block(c, "flap", (.27, .008, .26), (.740, REAR + .475, .44), "rubber", 0, both=True)
        fit.block(c, "flap_front", (.20, .008, .22), (.735, FRONT + .470, .42), "rubber", 0, both=True)
    for x, name, mat in ((.800, "turnLeft", "lens_amber"), (.690, "tailLeft", "lens_red"), (.580, "reverse", "lens_clear")):
        o = k.box("tray_lamp", (.100, .040, .095), (x, Y1 - .020, .850), m[mat], .006 if near else 0, 1 if near else 0)
        c.add(fit.c.lit(o, name), both=True)
    fit.block(c, "lamp_bar", (1.76, .030, .120), (0, Y1 - .050, .850), "steel", .004)


globals().update(q.recipe(
    "banjo_ute", build, CAB, [2.159, 1.624, 5.06], "Likeness of a 1998 Toyota Hilux 4x4 single cab with a steel tray, without the maker's name or badges. Right-hand drive, km/h. No wheels: they are their own asset.",
    "Wheelbase as published for the single cab, length, width and height for the cab chassis; the tracks and the rest drawn by eye, not measured off photographs", ["banjo-sizes", "banjo-tyres", "plates-wa"], "#ECEAE4", (FRONT, REAR), HUB,
    dash=((-.35, -.130, .995), {"speed": (-.415, -.450, 1.02), "revs": (-.285, -.450, 1.02)}, 30, 180, 6000), eyes=[(-.35, -.06, 1.43)],
    origin="on the ground, 1.54 m behind the front axle",
    lumps=lambda: q.body_lumps(CAB, None, .46, "cab") + [q.k.collision.hull("tray", [(s * .90, y, z) for s in (1, -1) for y in (.54, 2.59) for z in (.90, 1.23)]), q.k.collision.hull("headboard", [(s * .86, y, z) for s in (1, -1) for y in (.54, .58) for z in (1.23, 1.82)])]))
