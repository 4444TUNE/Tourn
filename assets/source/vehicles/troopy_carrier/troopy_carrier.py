"""The Mulga Troop Carrier: a 2004 Toyota LandCruiser 78 Series Troopy, without the maker's name or badges. Right-hand drive.

Axes: x to the car's left, y backwards, z up; zero is on the ground, half way between the axles. Its wheels are a separate asset.
"""
import carkit as q
from carkit import B, E, F, S, T, arch

FRONT, REAR, HUB, TRACK = -1.490, 1.490, .366, (1.435, 1.420)
ARCH = .452
LIP = [(0, .014), (.030, .013), (.055, .006), (.09, .002), (.14, 0)]      # only a pressed edge: the wide guards came with the 2007 V8

side = lambda w, roof: [(.44, w - .012), (.60, w - .004), (.84, w), (1.10, w - .002), (1.24, w - .010), (1.34, w - .024), (1.60, w - .062), (1.86, w - .106), (1.96, roof), (2.10, roof - .13)]
HULL = q.Hull(
    sides=[(-2.30, side(.810, .65)), (-1.50, side(.826, .68)), (-.90, side(.838, .695)), (0, side(.846, .700)), (1.50, side(.846, .700)), (2.75, side(.838, .690))],
    line=[(-2.40, 1.120), (-2.20, 1.160), (-1.80, 1.200), (-1.30, 1.236), (-.960, 1.252), None, (-.80, 1.480), (-.66, 1.690), (-.52, 1.880), (-.36, 1.995), (-.12, 2.055), (.40, 2.082), (1.30, 2.090), (2.20, 2.074), (2.60, 2.050), (2.90, 2.02)],
    crown=[(-2.3, .020), (-1.5, .022), (-1.0, .024), (-.7, .050), (-.3, .070), (.4, .072), (1.4, .070), (2.6, .070)],
    nose=[(.44, -2.160), (.60, -2.168), (.90, -2.170), (1.08, -2.165), (1.25, -2.15)], nose_bow=[(.4, .060), (1.2, .070)],
    tail=[(.44, 2.700), (.80, 2.706), (1.25, 2.700), (1.60, 2.672), (1.90, 2.636), (2.10, 2.60)], tail_bow=[(.4, .035), (1.2, .035), (2.0, .045)],
    corners={"front": [(.4, .10), (1.1, .09)], "back": [(.4, .09), (1.3, .09), (2.0, .11)], "side": [(-2.3, .035), (-1.0, .030), (-.7, .05), (0, .10), (2.6, .10)], "nose": .035, "tail": .07},
    more=[q.lip(FRONT, HUB, ARCH, LIP, low=.30), q.lip(REAR, HUB, ARCH, LIP, low=.30),
          q.fold([(-2.2, 1.075), (2.7, 1.085)], [(-.05, 0), (-.020, .006), (.0, .006), (.03, 0)], (.1, .1))],
    more_top=[q.ridge([(-2.16, .40), (-1.00, .52)], [(-.07, 0), (0, .014), (.12, .010), (.25, 0)], (.25, .45))],
    core=(.68, .60), low=.36)

ROOF = [T(.620, -.330), T(.640, -.10), T(.648, .50), T(.648, 1.30), T(.642, 2.10), T(.630, 2.480)]
PANE_F = [S(-.640, 1.300, .03), S(.300, 1.306, .03), S(.300, 1.770, .05), S(-.18, 1.778, .03), S(-.395, 1.742, .06)]
PANE_Q = [S(.560, 1.316, .06), S(2.420, 1.326, .06), S(2.400, 1.788, .07), S(.560, 1.790, .06)]
GATE = [B(.665, 1.930), B(.720, 1.600), B(.742, 1.300), B(.744, .90), B(.744, .560)]
GLASS_L = [B(.055, 1.805, .05), B(.600, 1.795, .07), B(.655, 1.345, .06), B(.055, 1.345, .05)]

L = q.modern.cut(
    nose=[T(0, -2.136), T(.20, -2.133), T(.40, -2.118), T(.56, -2.094), T(.690, -2.070)],
    edge=[T(.690, -2.070), T(.712, -1.90), T(.730, -1.60), T(.742, -1.30), T(.748, -1.05), T(.748, -.925)],
    cowl=[T(.748, -.925), T(.40, -.960), T(0, -.978)],
    lamp_low=[], lamp_out=[], lamp_top=0,
    front_join=[F(.700, .990), F(.700, .640), S(-2.040, .640)],
    arch_f=arch(FRONT, HUB, ARCH, 0, 148, 13), front_low=[F(0, .640)],
    guard_back=[S(-.780, 1.240), S(-.782, 1.08), S(-.782, .75), S(-.770, .500)], cuts=[],
    door_back=[S(.425, .500), S(.428, .80), S(.428, 1.300), S(.405, 1.800)],
    door_top=[S(.405, 1.800), S(.380, 1.842), S(-.18, 1.850), S(-.395, 1.820), S(-.50, 1.700), S(-.62, 1.500), S(-.72, 1.335), S(-.780, 1.240)],
    panes=[[PANE_F]], handles=[(.325, 1.130, dict(mat="black", long=.15, high=.032))], quarter=[PANE_Q],
    a_pillar=[T(.732, -.865), T(.700, -.70), T(.655, -.50)], roof_edge=ROOF, back_edge=GATE, arch_r=[], rear_low=[], rear_top=[], rear_join=[S(2.620, .560), S(1.930, .500), *arch(REAR, HUB, ARCH, 17, 163, 15)],
    sill=(.500, .430), feet=(-1.020, 1.020), roof=[T(0, -.352), T(.32, -.347), *ROOF, T(.32, 2.560), T(0, 2.575)],
    screen=[T(0, -.930), T(.42, -.908), T(.700, -.862, .05), T(.668, -.68), T(.628, -.475, .06), T(.32, -.500), T(0, -.510)], border=.018,
    boot=[B(0, 1.945), B(.34, 1.944), *GATE, B(0, .560)], boot_holes=[], fine=.09, header=[E(0, 2.575), E(.32, 2.560), ROOF[-1], GATE[0], B(.34, 1.944), B(0, 1.945)])
L.bumper_front = [*L.nose, F(.700, .990), F(.700, .640), F(0, .640)]
SURROUND = [T(0, -.510), T(.32, -.500), T(.628, -.475, .06), T(.668, -.68), T(.700, -.856), T(.735, -.860), T(.700, -.70), T(.655, -.50), T(.620, -.330), T(.32, -.347), T(0, -.352)]      # over the top and down both pillars, stopping at the wiper panel
GRILLE = [F(0, 1.085), F(.34, 1.084), F(.425, 1.078, .02), F(.425, .865, .02), F(.34, .860), F(0, .860)]
L.front_holes = [(GRILLE, "middle", "black", .05)]
L.cowl = [T(0, -1.000), T(.40, -.985), T(.752, -.950), T(.735, -.855), T(.700, -.845), T(.42, -.890), T(0, -.910)]
LINING = [S(-.795, .600), S(-.800, 1.200), T(.690, -.850), T(.660, -.70), T(.620, -.50), *[T(p[1] - .03, p[2]) for p in ROOF[:-1]], S(2.420, 1.840), S(2.560, 1.300), S(2.580, .600), S(1.94, .600), S(1.90, .606), S(1.80, .726), S(1.65, .813), S(1.49, .843), S(1.33, .813), S(1.18, .726), S(1.08, .606), S(1.04, .600), S(.440, .600)]
DASH = dict(crest=(-.520, 1.215), front=(-.895, 1.240), half=.70, driver=-.37, low=.84, top_speed=180, revs=5000, reach=.34, screen=(.18, .055), column=34, cheek=.05)


def build(detail):
    m = q.finish.materials("#EDEAE2", flake=0, cloth=("#55524C", "#67635B"), trim="#2A2B2D", dash="#3A3A39", dust=.08, fade=.14)
    c = q.Car(HULL, m, detail)
    fit, near = q.fittings, detail == 0
    q.modern.shell(c, L)
    c.sheet("screen_surround", c.across(SURROUND), chart="top", both=False, step=.10 if c.near else .3)
    # the two back doors share one sheet: a dark line between them, a window in each
    for p in (GLASS_L,):
        if detail != 2:
            c.sheet("gate_rubber", p, "rubber", holes=[q.b.grow(c.on(p), -.020)], lift=.004, gap=-.014, step=.10 if near else .3)
        c.flat("gate_glass", p, "gloss", .0025)
    L.roof = [T(0, -.470), T(.32, -.462), T(.600, -.430), *ROOF, T(.32, 2.560), T(0, 2.575)]      # the headlining reaches over the deep header to the top of the screen
    q.modern.inside(c, L, LINING, 1.255, .600, (-.84, 2.50), [(-.37, -.06, .940), (.37, -.06, .940)], None, DASH, lever=(0, -.10, .88), half=.76, wall_top=1.20, back_top=1.90, lip=.14)
    if detail == 0:                                          # the last of the daylight between the dash and the pillars
        for s in (1, -1):
            c.add(q.cabin.facing(q.b.grid("plug", [[(s * x, -.866, z) for x in (.765, c.h.side(-.866, z)[0] - .007)] for z in (1.22, 1.315)], m["lining"]), (0, 1, 0)))
    q.cabin.bulkhead(c, .600, 1.920, belt=1.255, panes=[GLASS_L])
    for y in (FRONT, REAR):
        fit.wheel_well(c, y, HUB, ARCH + .003, .52, low=.50)
    fit.belly(c, .50, [(FRONT, ARCH + .003), (REAR, ARCH + .003)], .52)
    fit.live_axle(c, "axle_front", FRONT, HUB, TRACK[0], leaf=False, coil=(.07, .78), off=-.22)
    fit.live_axle(c, "axle_rear", REAR, HUB, TRACK[1], perch=.90)
    for s in (1, -1):
        fit.box_rail(c, "chassis", [(s * .42, -2.16, .54), (s * .42, -.9, .46), (s * .42, .9, .46), (s * .42, 2.70, .54)], .070, .120, "frame")
    if detail != 2:
        # bench seats down both sides of the back
        for s in (1, -1):
            fit.block(c, "side_bench", (.36, 1.50, .09), (s * .58, 1.55, .98), "bolster", .02)
            fit.block(c, "side_bench_back", (.06, 1.50, .28), (s * .735, 1.55, 1.15), "bolster", .02)
        fit.block(c, "gate_split", (.008, .004, 1.34), (0, 2.706, 1.24), "void", 0)
        for z in (.72, 1.02, 1.30):
            fit.block(c, "gate_hinge", (.06, .030, .07), (.755, 2.690, z), "paint", .006, both=True)
        fit.block(c, "gate_lock", (.10, .030, .045), (.075, 2.718, 1.14), "black", .006)
        # the spare, on the right-hand door
        spare = q.k.lathe("spare", [(0, -.10), (.20, -.10), (.30, -.118), (.37, -.108), (.386, -.06), (.386, .06), (.37, .108), (.30, .118), (.20, .10)], 36 if near else 18, m["rubber"], "Y", (-.34, 2.850, 1.06))
        c.add(q.outward(spare, -.34, 2.850, 1.06))
        c.add(q.facing(q.b.move(q.k.lathe("spare_rim", [(.215, .085), (.19, .030), (.10, .050), (.05, .050), (0, .050)], 28 if near else 14, m["silver"], "Y"), q.Matrix.Translation((-.34, 2.850, 1.06))), (0, 1, 0)))
        fit.block(c, "spare_arm", (.10, .16, .10), (-.34, 2.765, 1.06), "black", .01)
        # the grille, the round lamps in their surrounds and the lamps on the corners
        for z in (1.050, 1.012, .974, .936, .898):
            fit.bar(c, [F(0, z), F(.20, z), F(.420, z)], .014, "grey", -.006)
        for x in (.14, .28):
            c.ribbon("grille_post", [F(x, .866), F(x, 1.080)], .012, "grey", -.007)
        c.ribbon("grille_frame", [F(0, 1.094), F(.34, 1.093), F(.437, 1.088), F(.437, .857), F(.34, .851), F(0, .851)], .022, "grey", .004)
        fit.hoop(c, "gutter", [(.706, -.34, 1.930), (.722, -.10, 1.958), (.730, .30, 1.962), (.730, 2.48, 1.962)], .010, "paint", .04, both=True, sides=6)
    c.sheet("lamp_panel", [F(.448, 1.090, .02), F(.690, 1.080, .02), F(.690, .858, .02), F(.448, .856, .02)], "grey", lift=.004, gap=0, step=.08)
    lamp(c, .566, .970, .088, "headLeft")
    c.lens("corner_lamp", [F(.716, 1.060, .01), S(-2.062, 1.055, .01), S(-2.062, .890, .01), F(.716, .890, .01)], "lens_amber", "turnLeft", lift=.006, step=.04)
    c.lens("tail_lamp", [B(.772, 1.000, .01), S(2.615, 1.000, .01), S(2.615, .860, .01), B(.772, .860, .01)], "lens_red", "tailLeft", lift=.008, step=.03)
    c.lens("tail_turn", [B(.772, .855, .01), S(2.615, .855, .01), S(2.615, .775, .01), B(.772, .775, .01)], "lens_amber", "turnLeft", lift=.008, step=.03)
    c.lens("tail_back", [B(.772, .770, .01), S(2.615, .770, .01), S(2.615, .700, .01), B(.772, .700, .01)], "lens_clear", "reverse", lift=.008, step=.03)
    fit.block(c, "bumper", (1.50, .10, .170), (0, -2.265, .590), "silver", .02)
    fit.block(c, "bumper_end", (.17, .30, .168), (.765, -2.170, .590), "black", .03, both=True)
    fit.block(c, "bumper_rear", (.30, .12, .14), (.66, 2.750, .560), "silver", .02, both=True)
    fit.wing_mirror(c, (1.005, -.600, 1.420), (.165, .245, .075), (.838, -.640, 1.330), "black", "black")
    fit.plate(c, -2.318, 0, .590, "1TOR 078", front=True)
    fit.plate(c, 2.712, .36, .720, "1TOR 078", front=False)
    fit.pipe(c, [(.34, -.2, .46), (.40, 1.0, .50), (.60, 1.95, .58), (.60, 2.62, .50)], .030)
    fit.wipers(c, [((.02, -.952), (.05, -.925), (.38, -.885), [(.04, -.890), (.38, -.870), (.62, -.845)]), ((-.60, -.920), (-.57, -.895), (-.26, -.890), [(-.60, -.848), (-.26, -.880), (.0, -.892)])])
    return q.join(c, "troopy_carrier")


def lamp(c, x, z, r, name):
    """A plain round headlamp standing in a flat panel."""
    k, b, n = q.k, q.b, 28 if c.near else 14
    y = c.at(F(x, z)).y - .006
    if c.far:
        return c.add(q.fittings.c.lit(q.cap("headlamp", [(x + r * q.math.cos(a), y - .01, z + r * q.math.sin(a)) for a in (6.2832 * i / 10 for i in range(10))], c.m["beam"], (0, -1, 0)), name), both=True)
    ring = b.stand(q.upward(k.lathe("headlamp_ring", [(r * 1.16, 0), (r * 1.13, .012), (r * 1.03, .016), (r, .008)], n, c.m["chrome"])), (x, y, z), (90, 0, 0))
    glass = b.stand(q.upward(k.lathe("headlamp", [(r, .008), (r * .8, .022), (r * .45, .030), (0, .033)], n, c.m["lens_clear"])), (x, y, z), (90, 0, 0))
    c.add([ring, q.fittings.c.lit(glass, name)], both=True)


globals().update(q.recipe(
    "troopy_carrier", build, HULL, [2.18, 1.87, 5.28], "Likeness of a 2004 Toyota LandCruiser 78 Series Troop Carrier, without the maker's name or badges. Right-hand drive, km/h. No wheels: they are their own asset.",
    "Wheelbase, tracks, length, width and height as published; the rest drawn by eye, not measured off photographs", ["troopy-sizes", "troopy-tyres", "plates-wa"], "#EDEAE2", (FRONT, REAR), HUB,
    dash=((-.37, -.180, 1.115), {"speed": (-.435, -.490, 1.14), "revs": (-.305, -.490, 1.14)}, 34, 180, 5000), eyes=[(-.37, -.02, 1.56)],
    lumps=lambda: q.body_lumps(HULL, None, .46) + [q.k.collision.lying("spare", .386, .22, (-.34, 2.85, 1.06), axis="Y", sides=12)]))
