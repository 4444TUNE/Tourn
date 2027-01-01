"""The Magpie 890: a 2021 Yamaha MT-09, without the maker's name or badges.

Axes: x to the bike's left, y backwards, z up; zero is on the ground, half way between the axles. Its wheels are separate assets.
"""
import carkit as q
from carkit import Vector, bikes

FRONT, REAR, RAKE, TRAIL, PIVOT = (-.715, .300), (.715, .317), 25.0, .108, (0, .170, .440)
fit = q.fittings


def build(detail):
    m = q.finish.materials("#24272C", flake=.35, trim="#26272A", mesh=.006, dust=.03, lining="#2A2B2D")
    m["bolster"] = q.k.moulded("bolster", "#26272A", .62, .03)
    c = bikes.Bike(m, detail, FRONT, REAR, RAKE, TRAIL, .104)
    far = c.far
    # the tank and the scoops beside it
    bikes.loft(c, "tank", [
        (-.385, [(0, .815), (.050, .815), (.082, .850), (.088, .900), (.066, .945), (0, .955)]),
        (-.300, [(0, .770), (.100, .780), (.142, .835), (.150, .915), (.112, .985), (0, 1.008)]),
        (-.170, [(0, .745), (.115, .755), (.165, .825), (.172, .920), (.126, 1.018), (0, 1.044)]),
        (-.030, [(0, .745), (.100, .755), (.138, .815), (.144, .900), (.106, .994), (0, 1.022)]),
        (.075, [(0, .745), (.072, .755), (.092, .795), (.096, .850), (.072, .910), (0, .930)]),
        (.120, [(0, .760), (.045, .765), (.060, .795), (.060, .830), (.042, .862), (0, .872)])], "paint")
    scoop = lambda y, z: .186 + .030 * max(0, 1 - ((y + .30) / .20) ** 2) - .9 * max(0, z - .92) ** 1.5 - .25 * max(0, .84 - z)
    bikes.plastic(c, "scoop", [(-.480, .905, .012), (-.400, .968, .03), (-.200, .962, .05), (-.110, .880, .02), (-.190, .812, .02), (-.340, .778, .03), (-.452, .812, .012)], scoop, "paint", .010)
    bikes.sheet(c, "scoop_trim", [(-.452, .892, .008), (-.395, .930, .02), (-.270, .926, .02), (-.300, .880, .01), (-.420, .850, .01)], scoop, "void", .0012)
    bikes.plastic(c, "scoop_lip", [(-.492, .898, .006), (-.470, .922, .006), (-.440, .812, .006), (-.462, .800, .006)], lambda y, z: scoop(y, z) + .006, "silver", .012)
    if not far:
        c.add(q.k.lathe("cap", [(.046, 0), (.044, .010), (.036, .014), (0, .014)], c.seg(28, 14), m["satin"], at=(0, -.165, 1.040), smooth=40))
    # the seat, its step, the tail
    bikes.loft(c, "seat", [
        (.060, [(0, .800), (.055, .800), (.068, .830), (.056, .868), (0, .880)]), (.190, [(0, .782), (.116, .788), (.142, .810), (.112, .836), (0, .846)]),
        (.330, [(0, .788), (.120, .796), (.142, .820), (.108, .850), (0, .858)]), (.400, [(0, .812), (.104, .822), (.120, .860), (.092, .895), (0, .904)]),
        (.530, [(0, .840), (.084, .850), (.100, .884), (.078, .914), (0, .922)]), (.650, [(0, .874), (.046, .878), (.056, .896), (.044, .914), (0, .918)])], "bolster")
    bikes.loft(c, "tail", [
        (.200, [(0, .690), (.100, .700), (.118, .740), (.112, .786), (0, .792)]), (.360, [(0, .712), (.096, .722), (.112, .760), (.108, .804), (0, .812)]),
        (.540, [(0, .776), (.076, .784), (.090, .816), (.084, .848), (0, .854)]), (.690, [(0, .834), (.046, .838), (.058, .858), (.050, .880), (0, .886)]), (.750, [(0, .852), (.028, .854), (.038, .866), (.030, .880), (0, .884)])], "black")
    fit.block(c, "tail_lamp", (.072, .016, .026), (0, .752, .868), "lens_red", .005)
    fit.c.lit(c.parts[-1][1], "tailLeft")
    c.tube("hanger", [(0, .500, .810), (0, .660, .790), (0, .800, .735), (0, .915, .760)], .018, "black", sides=8)
    c.add([q.b.move(p, q.Matrix.Translation((0, .935, .690)) @ q.Matrix.Rotation(q.math.radians(-18), 4, "X") @ q.Matrix.Rotation(q.math.pi, 4, "Z") @ q.Matrix.Diagonal((.60, 1, 1.15, 1))) for p in fit.c.number_plate((0, 0, 0), m, detail, "1TO 890")])
    fit.block(c, "plate_back", (.215, .008, .150), (0, .926, .690), "black", .003, turn=(-18, 0, 0))
    side = lambda y, z: .124 - .10 * max(0, y - .20)
    bikes.plastic(c, "side_cover", [(-.010, .700, .01), (.100, .590, .02), (.190, .610, .01), (.330, .700, .02), (.420, .800, .01), (.220, .786, .02), (.030, .770, .02)], side, "satin", .010)
    # the cast frame, from the head round the engine to the pivot
    spar = lambda y, z: .060 + .092 * q.b.ease(-.42, -.16, y) - .022 * q.b.ease(.0, .18, y)
    bikes.plastic(c, "frame", [(-.418, .900, .01), (-.352, .932, .01), (-.235, .830, .04), (.050, .730, .05), (.185, .630, .04), (.215, .430, .03), (.150, .385, .02), (.095, .440, .03), (.080, .560, .04), (-.060, .650, .03), (-.300, .720, .03), (-.392, .800, .02)], spar, "cast", .026)
    fit.block(c, "frame_head", (.120, .090, .160), (0, -.392, .860), "cast", .015)
    # the engine: cases, leaning barrels, covers, sump
    c.add(q.soft_box("cases", [((0, -.262, .430), .140, .085), ((0, -.225, .420), .172, .135), ((0, .030, .415), .182, .150), ((0, .120, .430), .165, .135), ((0, .150, .440), .110, .100)], m["satin"], c.seg(20, 12, 6), 5))
    lean = q.Matrix.Translation((0, -.155, .520)) @ q.Matrix.Rotation(q.math.radians(24), 4, "X")
    for name, size, at, mat in (("barrel", (.330, .165, .150), (0, 0, .060), "satin"), ("head", (.350, .190, .095), (0, 0, .180), "satin"), ("cam_cover", (.325, .165, .050), (0, 0, .245), "black")):
        c.add(q.b.move(q.k.box(name, size, at, m[mat], .012 if c.near else 0, 2 if c.near else 0), lean))
    bikes.cover(c, .176, -.085, .405, .083, .034, "satin")
    bikes.cover(c, -.176, .010, .440, .094, .040, "satin")
    bikes.cover(c, -.176, -.165, .385, .046, .026, "satin", rim=False)
    fit.block(c, "sump", (.200, .250, .090), (0, -.060, .250), "satin", .02)
    bikes.radiator(c, 0, -.440, .600, (.330, .034, .250), -14)
    for x in (-.095, 0, .095):
        c.tube("header", [(x, -.300, .690), (x, -.398, .640), (x * .95, -.378, .340), (x * .55, -.255, .195), (x * .4, -.020, .190)], .0185, "exhaust", corner=.07)
    c.add(q.soft_box("silencer", [((0, -.060, .200), .070, .035), ((0, -.010, .205), .125, .058), ((0, .200, .212), .135, .064), ((0, .260, .222), .115, .052)], m["black"], c.seg(18, 10, 6), 4))
    if not far:
        for s in (1, -1):
            o = q.k.lathe("tip", [(.016, -.05), (.016, .012), (.020, .012), (.021, -.03)], c.seg(16, 8), m["exhaust"], smooth=40)
            c.add(q.b.stand(o, (s * .085, .285, .232), (-90 + 14, 0, 0)))
    c.tube("shock", [(0, .060, .470), (0, .230, .640)], .026, "damper")
    if c.near:
        c.add(fit.c.coil((0, .075, .487), (0, .215, .622), .040, .0055, 6, m["spring"], detail))
    # the back fork, its hugger, the chain
    bikes.swingarm(c, PIVOT, (.110, .118), (.070, .046), .030, "satin", brace=.20, hump=.012)
    bikes.fender(c, "hugger", bikes.wheel_arc(c.rear, .337, 62, 142, 6, lambda t: .080 - .012 * abs(t - .5), .020), "black", "swingarm")
    bikes.chain(c, (.105, .440), .034, .084, .0865)
    # fork, front guard, caliper, lamp, dash, bars
    bikes.fork(c, .985, .655, .027, .0205, True, "satin", "chrome", "black", "satin", clamps=(0, -.160))
    bikes.fender(c, "front_guard", bikes.wheel_arc(c.front, .322, 42, 142, 7, lambda t: .050 + .024 * q.math.sin(q.math.pi * min(1, t * 1.15)), .022), "paint", "fork_low")
    for s in (1, -1):
        bikes.caliper(c, (s * .066, -.632, .385), (.056, .120, .062), 42, "black")
        if not far:
            fit.block(c, "guard_stay", (.005, .110, .060), (s * .079, -.668, .560), "black", .002, bone="fork_low", turn=(-20, 0, 0))
    c.add(q.soft_box("lamp_pod", [((0, -.440, .945), .060, .048), ((0, -.500, .940), .092, .072), ((0, -.560, .930), .094, .070), ((0, -.592, .922), .078, .054), ((0, -.600, .920), .066, .044)], m["black"], c.seg(24, 12, 6), 2.8), "fork")
    bikes.lamp(c, "headlamp", (0, -.600, .912), .036, "beam", "headLeft", "fork", deep=.020)
    if not far:
        o = q.k.lathe("lamp_ring", [(.046, 0), (.046, .008), (.037, .008), (.037, -.002)], c.seg(28, 14), m["gloss"], smooth=40)
        c.add(q.b.stand(o, (0, -.598, .912), (90, 0, 0)), "fork")
        for s in (1, -1):
            o = q.k.box("day_lamp", (.058, .010, .009), (0, 0, 0), m["led"], .002 if c.near else 0, 1 if c.near else 0)
            c.add(fit.c.lit(q.b.stand(o, (s * .050, -.588, .966), (0, s * 22, 0)), "headLeft"), "fork")
        fit.block(c, "dash", (.128, .020, .088), (0, -.462, 1.062), "black", .006, bone="fork", turn=(38, 0, 0))
        fit.block(c, "dash_face", (.112, .002, .070), (0, -.4545, 1.068), "screen", 0, bone="fork", turn=(38, 0, 0))
    pt = bikes.bars(c, .992, .395, .070, .085, "satin")
    bikes.mirrors(c, pt, .315, .020, .172, (.145, .092), (.215, .035, .065))
    bikes.blinkers(c, (.185, -.468, .838), (.150, .842, .742))
    bikes.peg(c, .135, .215, .330, mat="alu")
    bikes.pedals(c, .135, .215, .330)
    bikes.plastic(c, "heel_plate", [(.130, .470, .02), (.230, .440, .02), (.290, .330, .02), (.205, .300, .02), (.160, .360, .02)], .138, "cast", .008)
    fit.block(c, "air_box", (.190, .330, .190), (0, -.040, .665), "black", .02)
    fit.block(c, "battery_tray", (.170, .200, .120), (0, .200, .700), "black", .02)
    bikes.plastic(c, "pillion_hanger", [(.220, .690, .01), (.300, .710, .01), (.390, .470, .015), (.350, .455, .015)], .122, "cast", .010)
    bikes.peg(c, .128, .372, .470, .075, "cast")
    bikes.stand(c, .130, .110, .300, (.175, .330, .215))
    return q.join(c, "magpie900_bike")


hull, B_ = q.k.collision.hull, bikes.Bike(None, 2, FRONT, REAR, RAKE, TRAIL)
globals().update(q.recipe(
    "magpie900_bike", build, None, [.805, 1.068, 1.933], "Likeness of a 2021 Yamaha MT-09, without the maker's name or badges. No wheels: they are their own assets.",
    "Wheelbase, rake, trail, seat height, length, width and height as published; the rest drawn by eye, not measured off photographs", ["magpie900-sizes", "magpie900-tyres", "tyre-codes"], "#24272C", (), .3, bones=B_.bones(PIVOT), more_joints=bikes.joints(RAKE), sets=bikes.sets(trim=2048), kind="motorbike",
    lumps=lambda: [hull("engine", [(s * .19, y, z) for s in (1, -1) for y in (-.40, .25) for z in (.19, .72)]), hull("tank", [(s * .17, y, z) for s in (1, -1) for y in (-.42, .10) for z in (.72, 1.0)]),
                   hull("tail", [(s * .10, y, z) for s in (1, -1) for y, z in ((.10, .66), (.10, .90), (.78, .74), (.78, .92), (.94, .50), (.94, .62))]), hull("bars", [(s * .39, y, z) for s in (1, -1) for y in (-.42, -.28) for z in (.98, 1.09)]), hull("fork", [(s * .12, y, z) for s in (1, -1) for y, z in ((-.76, .28), (-.66, .28), (-.46, 1.19), (-.34, 1.0), (-.95, .56), (-.90, .40))])]))
SHUT, HIDDEN = (), ()
