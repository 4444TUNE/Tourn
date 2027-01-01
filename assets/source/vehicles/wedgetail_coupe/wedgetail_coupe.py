"""The Wedgetail V10: a 2017 Lamborghini Huracan, without the maker's name or badges. Right-hand drive.

Axes: x to the car's left, y backwards, z up; zero is on the ground, half way between the axles. Its wheels are separate assets. The engine is behind the seats, under a slatted cover.
"""
import carkit as q
from carkit import B, E, F, S, T, arch

FRONT, REAR, HUB, TRACK = -1.310, 1.310, .328, (1.668, 1.620)
ARCH_F, ARCH_R = .362, .372

side = lambda w, roof, mid=0.0: [(.10, w - .040), (.17, w - .020), (.28, w - .018), (.42, w - .010), (.56, w), (.66, w - .010), (.74, w - .040), (.82, w - .110), (.95, w - .235), (1.07, roof), (1.17, roof - .10)]
HULL = q.Hull(
    sides=[(-2.30, side(.930, .44)), (-1.80, side(.958, .46)), (-1.31, side(.956, .47)), (-.70, side(.918, .490)), (0, side(.914, .500)), (.60, side(.934, .490)), (1.10, side(.958, .470)), (1.50, side(.956, .450)), (2.20, side(.915, .43))],
    line=[(-2.34, .420), (-2.18, .500), (-1.95, .582), (-1.60, .678), (-1.30, .748), (-1.080, .795), None, (-.84, .900), (-.58, 1.008), (-.32, 1.095), (-.06, 1.148), (.20, 1.165), (.46, 1.152), (.72, 1.115), (1.00, 1.056), (1.30, .985), (1.60, .915), (1.85, .872), None, (1.97, .858), (2.05, .850), (2.16, .83)],
    crown=[(-2.3, .020), (-1.6, .010), (-1.1, .020), (-.8, .060), (-.3, .066), (.2, .058), (.7, .060), (1.2, .050), (1.7, .030), (2.1, .020)],
    nose=[(.09, -2.165), (.14, -2.205), (.22, -2.228), (.32, -2.220), (.42, -2.185), (.52, -2.115), (.62, -2.02)], nose_bow=[(.09, .15), (.30, .165), (.55, .20)],
    tail=[(.14, 1.99), (.24, 2.08), (.34, 2.15), (.50, 2.165), (.62, 2.140), (.72, 2.118), (.82, 2.110), (.88, 2.09)], tail_bow=[(.14, .10), (.5, .13), (.85, .15)],
    corners={"front": [(.1, .16), (.35, .17), (.6, .15)], "back": [(.15, .14), (.5, .12), (.85, .10)], "side": [(-2.2, .04), (-1.3, .030), (-.9, .030), (0, .050), (1.0, .040), (1.7, .030), (2.1, .025)], "nose": .035, "tail": .018},
    more=[q.lip(FRONT, HUB, ARCH_F, [(0, .018), (.012, .017), (.022, .012), (.14, .006), (.30, 0)], low=.16), q.lip(REAR, HUB, ARCH_R, [(0, .020), (.012, .019), (.022, .014), (.16, .008), (.34, 0)], low=.16),
          q.fold([(-1.10, .610), (0, .620), (1.1, .690)], [(-.16, 0), (-.03, .0), (0, .010), (.02, .003), (.08, 0)], (.3, .25)), q.fold([(-.95, .270), (.90, .330)], [(-.08, 0), (0, .016), (.05, 0), (.14, -.006), (.24, 0)], (.15, .15))],
    more_top=[q.ridge([(-2.02, .36), (-1.15, .54)], [(-.06, 0), (-.01, .0), (0, .012), (.04, .010), (.20, 0)], (.2, .12)), q.ridge([(-2.0, .74), (-.95, .72)], [(-.18, 0), (-.05, .030), (0, .040), (.05, .024), (.14, 0)], (.35, .25)), q.ridge([(.70, .74), (2.0, .70)], [(-.16, 0), (-.04, .022), (0, .030), (.06, .016), (.16, 0)], (.35, .25))],
    core=(.56, .66), low=.08)

ROOF = [T(.470, -.300), T(.486, -.08), T(.488, .16), T(.474, .400), T(.462, .520)]
PANE = [S(-.760, .822, .03), S(.315, .852, .03), S(.300, .965), S(.250, 1.050, .04), S(.10, 1.070), S(-.08, 1.062), S(-.28, 1.018), S(-.50, .945), S(-.66, .876)]
PANE_Q = [S(.435, .862, .02), S(.780, .892, .03), S(.620, .965), S(.440, 1.022, .02)]
COVER = [T(.500, .760), T(.560, 1.10), T(.610, 1.50), T(.640, 1.880), T(.640, 1.975)]
BACK = [B(.640, .790), B(.640, .735)]
TAIL = [B(.430, .676), B(.62, .682), B(.795, .690), B(.800, .668), B(.680, .656), B(.625, .592), B(.592, .592), B(.630, .654), B(.430, .650)]
BAND = [B(0, .708), B(.50, .708), B(.825, .704, .01), B(.820, .580, .01), B(.50, .570), B(0, .570)]

L = q.modern.cut(
    nose=[T(0, -2.125), T(.15, -2.116), T(.30, -2.090), T(.43, -2.045), T(.57, -1.965), T(.710, -1.800)],
    edge=[T(.710, -1.800), T(.734, -1.640), T(.738, -1.44), T(.742, -1.24), T(.746, -1.08), T(.742, -.955)],
    cowl=[T(.742, -.955), T(.42, -1.030), T(0, -1.060)],
    lamp_low=[F(.428, .492, .01), F(.480, .428, .01), F(.60, .418), F(.72, .430), S(-1.930, .462, .01)], lamp_out=[S(-1.790, .545, .01), S(-1.725, .625, .01)], lamp_top=3,
    front_join=[S(-1.860, .415), S(-1.690, .400)],
    arch_f=arch(FRONT, HUB, ARCH_F, 0, 168, 14), front_low=[*arch(FRONT, HUB, ARCH_F, 168, 196, 3), F(.72, .110), F(0, .105)],
    guard_back=[S(-.880, .812), S(-.878, .70), S(-.860, .45), S(-.860, .190)], cuts=[],
    door_back=[S(.420, .190), S(.400, .36), S(.300, .52), S(.340, .70), S(.375, .845)],
    door_top=[S(.375, .845), S(.358, .975), S(.290, 1.078), S(.10, 1.100), S(-.10, 1.090), S(-.31, 1.042), S(-.54, .965), S(-.72, .886), S(-.880, .812)],
    panes=[[PANE]], handles=[(.140, .650, dict(long=.16, high=.016))], quarter=[PANE_Q],
    a_pillar=[T(.690, -.830), T(.610, -.58), T(.530, -.400)], roof_edge=ROOF, back_edge=[*COVER, *BACK, S(1.960, .735), S(1.945, .690), S(1.900, .600)],
    arch_r=arch(REAR, HUB, ARCH_R, 40, 172, 13), rear_low=[*arch(REAR, HUB, ARCH_R, 40, 0, 4), S(1.720, .170), B(.60, .150), B(0, .150)],
    rear_top=[B(0, .735), B(.40, .735), B(.640, .735), S(1.960, .735), S(1.945, .690), S(1.900, .600)], rear_join=[S(1.700, .560)],
    sill=(.190, .130), feet=(-.935, .925), sill_mat="black", roof=[T(0, -.328), T(.26, -.322), *ROOF, T(.28, .535), T(0, .540)],
    bulbs=[(.500, .468, .030, "headLeft", "projector", .04), (.610, .480, .030, "headLeft", "projector", .04), (.715, .495, .022, "turnLeft", "projector", .04)],
    screen=[T(0, -1.030), T(.40, -.985), T(.676, -.822, .03), T(.598, -.58), T(.516, -.395), T(.472, -.322, .04), T(.26, -.332), T(0, -.338)],
    boot=[E(0, .556), E(.28, .552), E(.448, .540), E(.500, .760), E(.560, 1.10), E(.610, 1.50), E(.632, 1.880), E(.632, 1.975), B(.634, .790), B(.634, .742), B(0, .742)],
    front_holes=[([F(.255, .330, .02), F(.560, .392, .02), F(.800, .385, .03), F(.800, .215, .03), F(.560, .165, .03), F(.400, .175, .03)], "pair", "mesh", .07)],
    rear_holes=[(BAND, "middle", "mesh", .05), ([B(.47, .490, .02), B(.840, .510, .02), B(.830, .400, .03), B(.55, .390, .03)], "pair", "mesh", .05), ([B(0, .345), B(.52, .345), B(.74, .385, .02), B(.72, .180, .02), B(0, .172)], "middle", "black", .05)],
    side_holes=[([S(.455, .400, .02), S(.850, .470, .05), S(.830, .600), S(.560, .640, .03), S(.400, .535, .04)], "void", .08, (-.8, .5, 0))],
    tail=[(TAIL, "lens_red", "tailLeft", dict(lift=-.004, step=.04)), ([B(.700, .640), B(.785, .646), B(.785, .630), B(.700, .622)], "lens_clear", "turnLeft", dict(lift=-.004, step=.06, steps=0)), ([B(.440, .636), B(.570, .638), B(.562, .622), B(.440, .621)], "lens_clear", "reverse", dict(lift=-.004, step=.06, steps=0))], dark_front=.155, fine=.06)
L.cowl = [T(0, -1.105), T(.42, -1.080), T(.762, -1.000), T(.736, -.825), T(.676, -.810), T(.40, -.965), T(0, -1.006)]
# its foot goes 2 cm below the floor: level with it, a hairline of daylight showed along the bottom of the doors
LINING = [S(-.895, .195), S(-.900, .775), T(.655, -.840), T(.580, -.58), T(.504, -.400), *[T(p[1] - .03, p[2]) for p in ROOF[:-1]], S(.425, 1.050), S(.435, .880), S(.435, .195)]
DASH = dict(crest=(-.530, .775), front=(-.960, .785), half=.66, driver=-.37, low=.36, top_speed=350, revs=9000, reach=.34, screen=(.14, .20), wheel_r=.178)


def build(detail):
    m = q.finish.materials("#D9A21B", flake=.10, cloth=("#25272B", "#33353A"), mesh=.022, trim="#25272B")
    m["mesh"] = q.finish.honeycomb("mesh", .022, tone="#35373B", hole="#212427")      # the kit's own gaps are blacker than the standard lets a surface be, and there is a lot of mesh here
    c = q.Car(HULL, m, detail)
    fit, near = q.fittings, detail == 0
    q.modern.shell(c, L)
    q.modern.inside(c, L, LINING, .840, .215, (-.92, .50), [(-.37, .02, .360), (.37, .02, .360)], None, DASH, half=.68, wall_top=.78, back_top=1.02, seat_lean=27)
    q.cabin.bulkhead(c, .215, 1.110, y=.430, mat="black", twice=True)
    c.flat("quarter_dark", PANE_Q, "black", -.030, grow=.02)
    q.modern.running(c, L, HUB, (FRONT, REAR), TRACK, [(FRONT, ARCH_F + .003, 1), (REAR, ARCH_R + .003, 1)], .130, .60, low=.20)
    if detail != 2:
        # the slats over the engine: four black blades across the cover, each standing off it
        for y in (.80, 1.02, 1.24, 1.46):
            w0, w1 = .36 + (y - .8) * .16, .40 + (y - .8) * .16
            c.flat("slat_gap", c.across([T(0, y), T(w0, y + .02), T(w1, y + .150), T(0, y + .150)]), "void", .0025, chart="top", both=False)
            row = [(-w1 - .01, y + .13), (-w1 * .5, y + .115), (0, y + .11), (w1 * .5, y + .115), (w1 + .01, y + .13)]
            skin = [[q.Vector(HULL.top(x, yy - .10)) + q.Vector((0, 0, .030)) for x, yy in row], [q.Vector(HULL.top(x, yy + .02)) + q.Vector((0, 0, .008)) for x, yy in row]]
            c.add(q.facing(q.b.grid("slat", skin, m["gloss"], smooth=40), (0, 0, 1)))
            c.add(q.facing(q.b.grid("slat_under", [[p - q.Vector((0, 0, .006)) for p in r] for r in skin], m["gloss"], smooth=40), (0, 0, -1)))
        # the lamps' Y, the blades in the front intakes, the diffuser's fins
        for a, e in ((F(.455, .470), F(.560, .486)), (F(.560, .486), F(.680, .540)), (F(.560, .486), F(.690, .468))):
            c.ribbon("lamp_y", [a, e], .010, "led", -.006)
        for z0, z1 in ((.300, .325), (.235, .255)):
            c.ribbon("intake_blade", [F(.400, z0), F(.56, z1), F(.780, z1 + .010)], .014, "gloss", -.010)
        for x in (.14, .34, .54):
            fit.block(c, "fin", (.010, .16, .14), (x, 2.060, .240), "black", .002, both=True)
        c.ribbon("splitter", [F(.02, .112), F(.40, .114), F(.72, .118), S(-1.760, .135)], .030, "gloss", .016)
    for dz in (0, .105):
        fit.pipe(c, [], tip=(.24 + dz, 2.170, .270), both=True, tip_r=.043)
    fit.wing_mirror(c, (.985, -.560, .915), (.215, .145, .115), (.760, -.640, .845))
    fit.plate(c, None, 0, .330, "1TOR 610", front=True)
    fit.plate(c, None, 0, .455, "1TOR 610", front=False)
    fit.wipers(c, [((.10, -1.040), (.10, -1.010), (-.28, -.900), [(.02, -.985), (-.28, -.900), (-.56, -.790)])])
    return q.join(c, "wedgetail_coupe")


globals().update(q.recipe(
    "wedgetail_coupe", build, HULL, [2.19, 1.06, 4.42], "Likeness of a 2017 Lamborghini Huracan, without the maker's name or badges. Right-hand drive, km/h. No wheels: they are their own assets.",
    "Wheelbase, tracks, length, width and height as published; the rest drawn by eye, not measured off photographs", ["wedgetail-sizes", "wedgetail-tyres", "plates-wa"], "#D9A21B", (FRONT, REAR), HUB,
    dash=((-.37, -.200, .680), {"speed": (-.435, -.500, .705), "revs": (-.305, -.500, .705)}, 18, 350, 9000), eyes=[(-.37, .12, .93)], low=.14))
