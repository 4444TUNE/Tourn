"""The Magpie MX 450: a 2022 Yamaha YZ450F motocross bike, without the maker's name or badges.

Axes: x to the bike's left, y backwards, z up; zero is on the ground, half way between the axles. Its wheels are separate assets. A motocross bike has no lamps.
"""
import carkit as q
from carkit import bikes

FRONT, REAR, RAKE, TRAIL, PIVOT = (-.740, .345), (.740, .338), 26.8, .116, (0, .160, .415)
fit, ease = q.fittings, q.b.ease


def build(detail):
    m = q.finish.materials("#E0562A", dark="#EAEAE7", flake=0, trim="#26272A", mesh=.006, dust=.05)
    m["bolster"] = q.k.moulded("bolster", "#26272A", .72, .05)
    c = bikes.Bike(m, detail, FRONT, REAR, RAKE, TRAIL, .100)
    far = c.far
    # the long flat seat over the tank's cover
    bikes.loft(c, "tank", [
        (-.345, [(0, .930), (.036, .935), (.048, .970), (.036, 1.010), (0, 1.018)]), (-.235, [(0, .890), (.078, .900), (.096, .955), (.070, 1.030), (0, 1.046)]),
        (-.070, [(0, .860), (.082, .870), (.094, .925), (.066, .995), (0, 1.008)]), (.080, [(0, .860), (.060, .865), (.070, .900), (.052, .935), (0, .945)])], "black")
    if not far:
        c.add(q.k.lathe("cap", [(.034, 0), (.034, .018), (.028, .024), (0, .024)], c.seg(20, 10), m["satin"], at=(0, -.255, 1.034), smooth=40))
    bikes.loft(c, "seat", [
        (-.165, [(0, .985), (.046, .990), (.058, 1.015), (.044, 1.036), (0, 1.042)]), (.020, [(0, .930), (.068, .935), (.080, .970), (.060, 1.000), (0, 1.008)]),
        (.250, [(0, .886), (.085, .892), (.100, .925), (.078, .955), (0, .963)]), (.500, [(0, .898), (.085, .904), (.095, .935), (.072, .962), (0, .968)]), (.670, [(0, .930), (.055, .935), (.064, .950), (.048, .966), (0, .970)])], "bolster")
    # plastics: shrouds over the radiators, side plates, guards front and back
    shroud = lambda y, z: .092 + .092 * ease(.06, -.34, y) - .05 * ease(.80, .62, z) * ease(-.1, -.3, y) - .03 * ease(.98, 1.06, z)
    bikes.plastic(c, "shroud", [(-.425, .800, .012), (-.405, .975, .03), (-.255, 1.050, .03), (.020, 1.008, .015), (.110, .935, .01), (-.055, .890, .05), (-.170, .760, .04), (-.285, .615, .02), (-.375, .640, .02)], shroud, "paint", .008)
    bikes.sheet(c, "shroud_print", [(-.360, .850, .01), (-.350, .930, .02), (-.060, .975, .01), (-.110, .920, .02), (-.230, .830, .02)], shroud, "paint_dark", .0012)
    panel = lambda y, z: .112 - .020 * ease(.30, .62, y) + .006 * ease(.9, .7, z)
    bikes.plastic(c, "side_plate", [(.010, .885, .01), (.300, .892, .02), (.600, .928, .02), (.635, .902, .02), (.480, .745, .03), (.330, .600, .03), (.140, .590, .03), (.060, .700, .03)], panel, "paint_dark", .008)
    bikes.plastic(c, "side_lower", [(.060, .590, .02), (.140, .585, .01), (.330, .595, .02), (.240, .500, .03), (.120, .490, .03)], lambda y, z: .114, "black", .008)
    bikes.fender(c, "rear_guard", [(.340, .882, .086), (.550, .926, .096), (.720, .964, .094), (.900, 1.004, .076), (1.015, 1.024, .044)], "paint", "body", .016, .022)
    bikes.fender(c, "front_guard", [(-1.130, .925, .034), (-1.030, .950, .060), (-.870, .962, .076), (-.710, .950, .076), (-.590, .915, .064), (-.500, .872, .048)], "paint", "fork", .022, .014)
    board = lambda u, v: q.Vector((u, -.468 + (v - .985) * .46 + 1.6 * u * u, v))
    face = q.b.shape([(-.070, .955, .02), (.070, .955, .02), (.100, 1.060, .02), (.088, 1.190, .03), (-.088, 1.190, .03), (-.100, 1.060, .02)], {0: 4, 1: 2, 2: 0}[detail])
    c.add(q.b.panel("number_board", board, face, m["paint_dark"], step=.045 if c.near else .2, roll=.003 if c.near else 0, turn=.008, steps=2 if c.near else 0, back=.008), "fork")
    # the aluminium frame: two beams, a cradle, the tail's struts
    beam = lambda y, z: .034 + .062 * ease(-.38, -.06, y)
    bikes.plastic(c, "beam", [(-.385, .960, .01), (-.310, .965, .01), (-.060, .880, .05), (.110, .720, .05), (.205, .500, .04), (.200, .350, .03), (.120, .335, .02), (.105, .480, .04), (.025, .665, .04), (-.110, .780, .03), (-.330, .870, .02)], beam, "alu", .024)
    fit.block(c, "frame_head", (.075, .080, .165), (0, -.345, .965), "alu", .012)
    c.tube("down_tube", [(0, -.345, .900), (0, -.275, .420)], .024, "alu")
    c.tube("cradle", [(.012, -.278, .430), (.060, -.245, .315), (.070, .060, .290), (.085, .150, .360)], .015, "alu", both=True)
    c.tube("sub_frame", [(.060, .020, .850), (.072, .300, .872), (.060, .600, .915)], .011, "alu", both=True)
    c.tube("sub_strut", [(.085, .130, .600), (.078, .300, .740), (.065, .540, .895)], .010, "alu", both=True)
    fit.block(c, "air_box", (.120, .300, .200), (0, .250, .790), "black", .02)
    # the engine: small cases, an upright barrel, its pipe wrapped right round behind it
    c.add(q.soft_box("cases", [((0, -.205, .400), .060, .060), ((0, -.170, .400), .088, .098), ((0, .060, .405), .096, .108), ((0, .130, .415), .086, .085), ((0, .160, .420), .060, .060)], m["cast"], c.seg(20, 12, 6), 4))
    up = q.Matrix.Translation((0, -.050, .480)) @ q.Matrix.Rotation(q.math.radians(-7), 4, "X")
    for name, size, at, mat in (("barrel", (.150, .145, .140), (0, 0, .060), "alu"), ("head", (.160, .165, .100), (0, 0, .175), "cast"), ("cam_cover", (.140, .135, .050), (0, 0, .245), "satin")):
        c.add(q.b.move(q.k.box(name, size, at, m[mat], .010 if c.near else 0, 2 if c.near else 0), up))
    bikes.cover(c, .092, -.070, .395, .066, .030, "satin")
    bikes.cover(c, -.094, .030, .400, .078, .034, "satin")
    bikes.cover(c, -.090, -.110, .370, .038, .022, "satin", rim=False)
    c.tube("header", [(0, .050, .690), (.060, .098, .690), (.112, .030, .690), (.100, -.120, .690), (0, -.165, .690), (-.100, -.120, .690), (-.118, .030, .695), (-.122, .200, .725), (-.124, .330, .765)], .0195, "exhaust", corner=.06)
    c.add(q.soft_box("silencer", [((-.126, .315, .760), .026, .028), ((-.128, .350, .768), .044, .054), ((-.126, .640, .835), .044, .054), ((-.126, .680, .845), .030, .036)], m["alu"], c.seg(20, 10, 6), 2.8))
    if not far:
        o = q.k.lathe("tip", [(.018, -.04), (.018, .010), (.022, .010), (.023, -.03)], c.seg(16, 8), m["exhaust"], smooth=40)
        c.add(q.b.stand(o, (-.126, .690, .847), (-90 + 13, 0, 0)))
    for s in (1, -1):
        bikes.radiator(c, s * .084, -.325, .805, (.080, .032, .220), -8)
    c.tube("shock", [(0, .060, .440), (0, .175, .830)], .024, "damper")
    if c.near:
        c.add(fit.c.coil((0, .085, .525), (0, .160, .780), .040, .006, 7, m["spring"], detail))
    bikes.swingarm(c, PIVOT, (.098, .106), (.078, .050), .026, "alu", brace=.24, hump=.022)
    bikes.chain(c, (.095, .415), .032, .102, .058)
    if not far:
        fit.block(c, "chain_guide", (.030, .085, .055), (.066, .520, .300), "black", .008, bone="swingarm")
        fit.block(c, "disc_guard", (.014, .110, .045), (-.066, .700, .270), "black", .006, bone="swingarm")
    bikes.caliper(c, (-.060, .640, .405), (.046, .090, .055), 40, "satin", bone="swingarm")
    # fork, guards, bars
    bikes.fork(c, 1.125, .760, .0285, .024, True, "satin", "chrome", "alu", "satin", clamps=(0, -.185), guards=(.395, .740, "black"))
    bikes.caliper(c, (.060, -.655, .400), (.050, .100, .058), 40, "satin")
    bikes.bars(c, 1.135, .405, .082, .045, "satin", brace=True, pad=(.190, .045, .050))
    bikes.peg(c, .105, .130, .385, .080, "cast")
    bikes.pedals(c, .112, .130, .385, .150)
    if not far:
        fit.block(c, "skid_plate", (.150, .300, .012), (0, -.080, .275), "black", .004)
    return q.join(c, "magpiemx_bike")


hull, B_ = q.k.collision.hull, bikes.Bike(None, 2, FRONT, REAR, RAKE, TRAIL)
globals().update(q.recipe(
    "magpiemx_bike", build, None, [.83, 1.02, 2.15], "Likeness of a 2022 Yamaha YZ450F, without the maker's name or badges. No lamps, as on the real one. No wheels: they are their own assets.",
    "Wheelbase, rake, trail, seat height, length, width and height as published; the rest drawn by eye, not measured off photographs", ["magpiemx-sizes", "magpiemx-tyres", "tyre-codes"], "#E0562A", (), .345, bones=B_.bones(PIVOT, .98), more_joints=bikes.joints(RAKE), sets=bikes.sets(trim=2048), kind="motorbike",
    lumps=lambda: [hull("engine", [(s * .12, y, z) for s in (1, -1) for y in (-.28, .20) for z in (.27, .76)]), hull("tank", [(s * .17, y, z) for s in (1, -1) for y in (-.42, .06) for z in (.76, 1.03)]),
                   hull("tail", [(s * .10, y, z) for s in (1, -1) for y, z in ((.06, .70), (.06, .97), (1.0, .99), (1.0, 1.02), (.62, .80))]), hull("bars", [(s * .40, y, z) for s in (1, -1) for y in (-.36, -.22) for z in (1.10, 1.25)]), hull("fork", [(s * .12, y, z) for s in (1, -1) for y, z in ((-.79, .32), (-.69, .32), (-.42, 1.12), (-.28, 1.12))]), hull("guard", [(s * .07, y, z) for s in (1, -1) for y, z in ((-1.11, .90), (-1.11, .94), (-.87, .97), (-.50, .88), (-.50, .84))])]))
SHUT, HIDDEN = (), ()
