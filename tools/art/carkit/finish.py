"""What the cars are made of: one dictionary of materials, and which texture set each one bakes into."""
import math

import bpy
import factory as k

SOIL = "#B08A6C"                                              # a little road dust; the game lays more on as the car is driven

PAINTED = ("paint", "paint_dark")
TRIM = ("black", "gloss", "satin", "grey", "void", "rubber", "chrome", "silver", "alu", "mirror", "plate", "plate_ink", "mesh", "steel", "deck", "wood")
CABIN = ("vinyl", "dash", "soft", "cloth", "bolster", "carpet", "lining", "gauge", "ink", "needle", "screen", "belt")
UNDER = ("frame", "cast", "alloy", "exhaust", "spring", "damper", "plated", "under", "core", "hose", "battery", "bottle", "warn")
LAMP = ("bowl", "beam", "lens_clear", "lens_amber", "lens_red", "red", "amber", "led", "smoke")


def sets(paint=1024, trim=1024, cabin=1024, under=1024, lamp=512):
    """Which materials share a picture at each level, and its size. From the middle distance on, everything that is not paint shares one."""
    rest = TRIM + CABIN + UNDER + LAMP
    return [{"paint": (PAINTED, paint), "trim": (TRIM, trim), "cabin": (CABIN, cabin), "under": (UNDER, under), "lamp": (LAMP, lamp)},
            {"paint": (PAINTED, paint // 2), "rest": (rest, 512)}, {"paint": (PAINTED, paint // 4), "rest": (rest, 256)}]


def looking_glass():
    """Mirror glass: bright, and only faintly marked."""
    s = k.Surface("mirror")
    s.base, s.metal, s.rough = k.colour("#D5D8DA"), 1.0, s.blend(s.noise(.03, 4, seed=1), .02, .09)
    return s.done()


def honeycomb(name, pitch=.016, wire=.16, tone="#2B2C2E", hole="#101112", rough=.35):
    """Grille mesh: six-sided holes in rows, seen from in front. Too fine to model; `pitch` is from one hole to the next and `wire` the share of that which is plastic."""
    s = k.Surface(name)
    xyz = s.node("SeparateXYZ")
    s.put(s.where, xyz.inputs[0])
    m = lambda op, a, b_=0.0: s.math(op, a, b_, clamp=False)
    x, z = m("DIVIDE", xyz.outputs[0], pitch), m("DIVIDE", xyz.outputs[2], pitch * math.sqrt(3))
    far = []
    for shift in (0.0, .5):                                  # two square grids of middles, one between the other: together they are a honeycomb
        u = m("SUBTRACT", m("FLOORED_MODULO", m("ADD", x, shift), 1.0), .5)
        v = m("MULTIPLY", m("SUBTRACT", m("FLOORED_MODULO", m("ADD", z, shift), 1.0), .5), math.sqrt(3))
        u, v = m("ABSOLUTE", u), m("ABSOLUTE", v)
        far.append(m("MAXIMUM", u, m("ADD", m("MULTIPLY", u, .5), m("MULTIPLY", v, .866))))
    solid = s.step(m("MINIMUM", *far), .5 - wire, .5 - wire * .55)
    s.base = s.mix(solid, k.colour(hole), k.colour(tone))
    s.rough, s.height = s.blend(solid, .95, rough), solid
    return s.weather(SOIL, .01, .5, patchy=.2).done(0, .003)


def smooth_lens(name, hexa, rough=.07):
    """Clear or coloured lamp plastic with nothing pressed into it."""
    s = k.Surface(name)
    s.base, s.rough = k.colour(hexa), s.blend(s.noise(.02, 5, seed=2), rough, rough + .08)
    return s.weather(SOIL, .02, .6).done()


def materials(paint="#9AA0A6", dark=None, flake=.4, cloth=("#2A2B2D", "#3A3C3F"), lining="#C2BFB6", trim="#27282A", dash="#26272A", mesh=.016, amber="#FF6A08", red="#8E0A0C", dust=.03, fade=.05):
    """`paint` and `flake`, how metallic it is, are the body's; `dark` a second colour, if it has one. `trim` is its unpainted plastic. White needs more `dust` and `fade` than a colour does, or nothing at all shows on it."""
    P, M = k.painted, k.moulded
    coat = lambda name, hexa: P(name, hexa, .40, 0, flake=flake, dust=dust, fade=fade, splash=.6, soil=SOIL, patchy=.2, coat=.03)
    return {
        "paint": coat("paint", paint), "paint_dark": coat("paint_dark", dark or paint),
        "black": M("black", trim, .55, .03, soil=SOIL), "gloss": P("gloss", "#232425", .12, 0, dust=.015, fade=0, soil=SOIL, patchy=.2), "satin": M("satin", "#2C2D30", .38, .03, soil=SOIL), "grey": M("grey", "#55585B", .5, .03, soil=SOIL),
        "void": M("void", "#232425", .9, 0, soil=SOIL), "rubber": k.rubber("rubber", .02, soil=SOIL), "chrome": k.plated("chrome", "#E9ECEE", .10, dust=.02, soil=SOIL), "silver": P("silver", "#A9ACAF", .34, 0, flake=.55, dust=.03, fade=0, soil=SOIL, patchy=.2),
        "alu": P("alu", "#C9CBCD", .42, 0, flake=.5, dust=.06, fade=0, soil=SOIL, patchy=.2), "mirror": looking_glass(), "plate": P("plate", "#E9E7DD", .4, 0, dust=.06, soil=SOIL), "plate_ink": P("plate_ink", "#1F3E8C", .4, 0, film=True, dust=.04),
        "mesh": honeycomb("mesh", mesh), "steel": P("steel", "#26282A", .5, .1, dust=.10, soil=SOIL, patchy=.2), "deck": P("deck", "#8D9092", .5, .15, flake=.5, dust=.20, soil=SOIL), "wood": k.timber("wood", "Y"),
        "vinyl": M("vinyl", "#2F3033", .55, .02, soil=SOIL), "dash": M("dash", dash, .6, .01, soil=SOIL), "soft": M("soft", "#4B4D50", .5, .01, soil=SOIL), "cloth": k.woven("cloth", *cloth, dust=.02, worn=.10), "bolster": M("bolster", cloth[0], .6, .01, soil=SOIL),
        "carpet": k.woven("carpet", "#28292B", "#37393B", pile=True, dust=.06), "lining": k.woven("lining", lining, lining, dust=.01, worn=0), "gauge": M("gauge", "#242526", .35, 0), "ink": P("ink", "#E9E9E4", .5, 0, film=True, dust=0), "needle": P("needle", "#E2401C", .5, 0, film=True, dust=0),
        "screen": P("screen", "#212326", .10, 0, film=True, dust=0), "belt": k.woven("belt", "#26272A", "#333437", dust=.02, worn=.1),
        "frame": P("frame", "#242424", .6, .3, dust=.14, soil=SOIL), "cast": P("cast", "#57554F", .65, .2, dust=.12, soil=SOIL), "alloy": k.plated("alloy", "#A6A8A8", .42, .12, soil=SOIL), "exhaust": k.plated("exhaust", "#8F8A84", .36, .15, soil=SOIL), "spring": P("spring", "#30333A", .5, .1, dust=.14, soil=SOIL),
        "damper": P("damper", "#3A3E45", .5, .1, dust=.14, soil=SOIL), "plated": k.plated("plated", dust=.10, soil=SOIL), "under": P("under", "#272728", .8, .1, dust=.16, soil=SOIL), "core": P("core", "#33353A", .6, 0, dust=.08, soil=SOIL), "hose": k.rubber("hose", .10, soil=SOIL),
        "battery": M("battery", "#232426", .5, .03, soil=SOIL), "bottle": M("bottle", "#C9CDC4", .45, .04, soil=SOIL), "warn": M("warn", "#8F1D16", .5, .02, soil=SOIL),
        "bowl": P("bowl", "#BDC1C4", .20, 0, flake=.8, dust=0, fade=0), "beam": smooth_lens("beam", "#C9D2D6", .03), "lens_clear": k.lens("lens_clear", "#C9CDD0", .009, .02, True, .8), "lens_amber": k.lens("lens_amber", amber, .007, .02, True, .6), "lens_red": k.lens("lens_red", red, .007, .02, True, .7),
        "red": smooth_lens("red", red), "amber": smooth_lens("amber", amber), "led": smooth_lens("led", "#E8EDF0"), "smoke": smooth_lens("smoke", "#242527"), "glass": k.glass("glass"),
    }
