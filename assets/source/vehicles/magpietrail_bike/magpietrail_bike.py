"""The Magpie Trail 230: a 2015 Yamaha TT-R230 trail bike, without the maker's name or badges, with the headlamp and tail lamp of the road-registered ones.

Axes: x to the bike's left, y backwards, z up; zero is on the ground, half way between the axles. Its wheels are separate assets.
"""
import carkit as q
from carkit import bikes

FRONT, REAR, RAKE, TRAIL, PIVOT = (-.690, .345), (.690, .330), 27.5, .106, (0, .150, .395)
fit, ease = q.fittings, q.b.ease


def build(detail):
    m = q.finish.materials("#2F7F4F", dark="#EAEAE7", flake=0, trim="#26272A", mesh=.006, dust=.05)
    m["bolster"] = q.k.moulded("bolster", "#26272A", .72, .05)
    c = bikes.Bike(m, detail, FRONT, REAR, RAKE, TRAIL, .096)
    far = c.far
    bikes.loft(c, "tank", [
        (-.300, [(0, .800), (.050, .805), (.080, .840), (.072, .900), (0, .918)]), (-.200, [(0, .745), (.090, .755), (.128, .815), (.100, .925), (0, .952)]),
        (-.060, [(0, .735), (.095, .745), (.125, .800), (.092, .900), (0, .925)]), (.060, [(0, .745), (.066, .750), (.082, .785), (.062, .842), (0, .856)])], "paint")
    if not far:
        c.add(q.k.lathe("cap", [(.040, 0), (.040, .020), (.034, .026), (0, .026)], c.seg(24, 12), m["satin"], at=(0, -.190, .944), smooth=40))
    bikes.loft(c, "seat", [
        (-.110, [(0, .880), (.046, .885), (.060, .908), (.046, .934), (0, .940)]), (.060, [(0, .812), (.080, .818), (.095, .850), (.074, .886), (0, .894)]),
        (.260, [(0, .795), (.100, .802), (.116, .836), (.090, .868), (0, .876)]), (.480, [(0, .802), (.100, .808), (.110, .842), (.085, .874), (0, .882)]), (.650, [(0, .832), (.066, .836), (.076, .856), (.058, .880), (0, .886)])], "bolster")
    shroud = lambda y, z: .112 + .062 * ease(.02, -.28, y) - .030 * ease(.90, .96, z) - .02 * ease(.72, .62, z)
    bikes.plastic(c, "shroud", [(-.385, .760, .015), (-.370, .900, .03), (-.230, .944, .03), (-.040, .900, .02), (.030, .840, .01), (-.080, .790, .05), (-.190, .680, .03), (-.310, .625, .02)], shroud, "paint", .008)
    bikes.sheet(c, "shroud_print", [(-.335, .800, .01), (-.325, .870, .02), (-.095, .880, .01), (-.150, .815, .02), (-.245, .745, .02)], shroud, "paint_dark", .0012)
    panel = lambda y, z: .116 - .014 * ease(.30, .60, y)
    bikes.plastic(c, "side_plate", [(.030, .800, .01), (.280, .802, .02), (.560, .828, .02), (.585, .800, .02), (.440, .655, .03), (.300, .560, .03), (.120, .560, .03), (.050, .650, .03)], panel, "paint_dark", .008)
    bikes.fender(c, "rear_guard", [(.330, .792, .092), (.540, .834, .104), (.720, .874, .100), (.880, .902, .084), (.985, .906, .056)], "paint", "body", .016, .026)
    bikes.fender(c, "front_guard", [(-1.055, .808, .036), (-.960, .836, .062), (-.810, .850, .078), (-.660, .842, .078), (-.540, .806, .064), (-.465, .765, .048)], "paint", "fork", .022, .014)
    # the steel frame: one spine, one down tube, a cradle each side
    c.tube("spine", [(0, -.300, .860), (0, -.080, .770), (0, .100, .700)], .024, "black")
    c.tube("frame_back", [(.030, .030, .735), (.092, .110, .640), (.096, .165, .480), (.090, .150, .320)], .015, "black", both=True)
    c.tube("down_tube", [(0, -.300, .830), (0, -.265, .420)], .021, "black")
    c.tube("cradle", [(.008, -.268, .430), (.060, -.235, .300), (.072, .060, .285), (.088, .150, .330)], .013, "black", both=True)
    c.tube("sub_frame", [(.070, .040, .750), (.085, .300, .772), (.070, .580, .812)], .011, "black", both=True)
    c.tube("sub_strut", [(.094, .140, .560), (.088, .300, .660), (.074, .520, .795)], .010, "black", both=True)
    fit.block(c, "frame_head", (.070, .070, .140), (0, -.305, .860), "black", .010)
    fit.block(c, "air_box", (.150, .250, .190), (0, .250, .700), "black", .02)
    # the engine: cases and a finned barrel that leans forward
    c.add(q.soft_box("cases", [((0, -.200, .390), .062, .060), ((0, -.165, .390), .090, .094), ((0, .050, .395), .100, .106), ((0, .120, .400), .090, .086), ((0, .150, .405), .060, .060)], m["satin"], c.seg(20, 12, 6), 4))
    bikes.finned(c, (-.085, .470), .205, .082, .078, 9, 14, "satin")
    top = q.Matrix.Translation((0, -.085, .470)) @ q.Matrix.Rotation(q.math.radians(14), 4, "X")
    c.add(q.b.move(q.k.box("rocker_cover", (.120, .120, .055), (0, 0, .228), m["satin"], .012 if c.near else 0, 2 if c.near else 0), top))
    bikes.cover(c, .094, -.075, .385, .068, .032, "satin")
    bikes.cover(c, -.098, .020, .390, .080, .036, "satin")
    if not far:
        c.tube("carburettor", [(0, .010, .610), (0, .150, .640)], .026, "alu")
        c.tube("kick_start", [(-.120, .060, .420), (-.150, .070, .420), (-.150, .140, .590), (-.190, .150, .600)], .009, "alu", sides=8)
    c.tube("header", [(-.010, -.160, .640), (-.045, -.245, .590), (-.110, -.215, .480), (-.126, -.040, .470), (-.124, .140, .570), (-.124, .300, .660)], .0175, "exhaust", corner=.07)
    c.add(q.soft_box("silencer", [((-.124, .290, .655), .024, .024), ((-.128, .325, .668), .046, .050), ((-.126, .640, .762), .046, .050), ((-.126, .672, .770), .034, .036)], m["black"], c.seg(18, 10, 6), 2.4))
    if not far:
        o = q.k.lathe("tip", [(.013, -.04), (.013, .014), (.017, .014), (.018, -.03)], c.seg(16, 8), m["exhaust"], smooth=40)
        c.add(q.b.stand(o, (-.126, .682, .773), (-90 + 16, 0, 0)))
        bikes.plastic(c, "heat_shield", [(.345, .700, .01), (.560, .768, .01), (.560, .740, .01), (.345, .672, .01)], lambda y, z: -.178, "alu", .004, both=False)
    c.tube("shock", [(0, .060, .420), (0, .170, .720)], .024, "damper")
    if c.near:
        c.add(fit.c.coil((0, .080, .475), (0, .158, .688), .038, .006, 6, m["spring"], detail))
    bikes.swingarm(c, PIVOT, (.092, .104), (.058, .046), .026, "satin", brace=.24, hump=.010)
    bikes.chain(c, (.090, .395), .030, .096, .058)
    if c.near:                                               # a drum behind: its lever, and the rod to the pedal
        fit.block(c, "brake_lever", (.007, .020, .078), (-.062, .700, .292), "silver", .003, bone="swingarm", turn=(14, 0, 0))
        c.tube("brake_rod", [(-.064, .708, .256), (-.100, .330, .300), (-.118, .060, .330)], .0035, "silver", "swingarm")
    bikes.fork(c, 1.020, .580, .0250, .018, False, "satin", "chrome", "satin", "satin", clamps=(0, -.170), boots=(.575, .815))
    bikes.caliper(c, (.060, -.610, .400), (.050, .100, .058), 40, "satin")
    pt = bikes.bars(c, 1.030, .400, .088, .060, "satin", brace=True, pad=(.170, .040, .045))
    # the lamp in its cowl, the tail lamp under the back guard
    board = lambda u, v: q.Vector((u, -.470 + (v - .890) * .42 + 1.7 * u * u, v))
    face = q.b.shape([(-.075, .865, .02), (.075, .865, .02), (.108, .960, .02), (.088, 1.075, .03), (-.088, 1.075, .03), (-.108, .960, .02)], {0: 4, 1: 2, 2: 0}[detail])
    c.add(q.b.panel("lamp_cowl", board, face, m["paint"], step=.045 if c.near else .2, roll=.003 if c.near else 0, turn=.030, steps=2 if c.near else 0, back=.030), "fork")
    o = q.soft_box("headlamp", [((0, 0, 0), .074, .050), ((0, -.010, 0), .070, .046), ((0, -.016, 0), .050, .032)], m["beam"], c.seg(28, 14, 6), 3.0)
    c.add(fit.c.lit(q.b.stand(o, (0, -.462, .945), (-22, 0, 0)), "headLeft"), "fork")
    if not far:
        o = q.soft_box("lamp_rim", [((0, 0, 0), .084, .060), ((0, -.006, 0), .080, .056)], m["black"], c.seg(28, 14, 6), 3.0)
        c.add(q.b.stand(o, (0, -.460, .945), (-22, 0, 0)), "fork")
        fit.block(c, "speedo", (.070, .044, .050), (0, -.372, 1.052), "black", .008, bone="fork", turn=(30, 0, 0))
    fit.block(c, "tail_lamp", (.080, .030, .036), (0, .900, .880), "lens_red", .008)
    fit.c.lit(c.parts[-1][1], "tailLeft")
    bikes.peg(c, .108, .120, .370, .080, "cast")
    bikes.pedals(c, .112, .120, .370, .140)
    bikes.stand(c, .100, .100, .300, (.160, .300, .195))
    return q.join(c, "magpietrail_bike")


hull, B_ = q.k.collision.hull, bikes.Bike(None, 2, FRONT, REAR, RAKE, TRAIL)
globals().update(q.recipe(
    "magpietrail_bike", build, None, [.812, .98, 2.041], "Likeness of a 2015 Yamaha TT-R230, without the maker's name or badges. No wheels: they are their own assets.",
    "Wheelbase, rake, trail, seat height, length, width and height as published; the rest drawn by eye, not measured off photographs", ["magpietrail-sizes", "magpietrail-tyres", "tyre-codes"], "#2F7F4F", (), .345, bones=B_.bones(PIVOT, .88), more_joints=bikes.joints(RAKE), sets=bikes.sets(trim=2048), kind="motorbike",
    lumps=lambda: [hull("engine", [(s * .12, y, z) for s in (1, -1) for y in (-.26, .18) for z in (.27, .70)]), hull("tank", [(s * .15, y, z) for s in (1, -1) for y in (-.37, .05) for z in (.70, .93)]),
                   hull("tail", [(s * .11, y, z) for s in (1, -1) for y, z in ((.05, .62), (.05, .87), (.97, .88), (.97, .91), (.58, .70))]), hull("bars", [(s * .39, y, z) for s in (1, -1) for y in (-.30, -.16) for z in (1.0, 1.15)]), hull("fork", [(s * .12, y, z) for s in (1, -1) for y, z in ((-.74, .32), (-.64, .32), (-.38, 1.02), (-.24, 1.02))]), hull("guard", [(s * .07, y, z) for s in (1, -1) for y, z in ((-1.04, .79), (-1.04, .83), (-.81, .86), (-.46, .78), (-.46, .74))])]))
SHUT, HIDDEN = (), ()
