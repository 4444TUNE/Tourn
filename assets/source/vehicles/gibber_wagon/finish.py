"""What the Gibber Wagon is made of. One dictionary of materials for the whole car, and which texture set each one bakes into."""
import factory as k
import shell as s

SOIL = "#B08A6C"                                              # road dust. The outside carries as little as the cars in the photos; the game lays more on as it is driven
PAINT, UPPER, CUP = "#B6B8BB", "#1D203D", "#5F616D"                            # silver below the waist crease, navy above it: the 1989 ST in the photos


# The front corner lamp's amber, up its height on the car as it stands: brightest over the bulb and just under the lip, dark in the shade of the lip (st1, dx1)
STANDS = lambda v, y=-2.1: s.tipped((0, y, v))[2]             # a height on the level body, as the finished car has it once it sits on its wheels: what is painted at a place must come down with the body
AMBER = tuple((STANDS(v), tone) for v, tone in ((.800, "#FF7A0A"), (.814, "#FF6E08"), (.826, "#FF5204"), (.836, "#FF2C02"), (.850, "#F82000"), (.872, "#EA1A00"), (.894, "#CC1400"), (.9045, "#C21200"), (.9065, "#FF9A52"), (.9105, "#FF9A52"), (.9125, "#FF2A02"), (.934, "#FF3404")))

CORNER_LAMP = (.793, STANDS(.9627))                           # where the squares in the clear lens over it are set round (st1)


def looking_glass():
    """Mirror glass: bright, and only faintly marked."""
    s = k.Surface("mirror")
    s.base, s.metal, s.rough = k.colour("#D5D8DA"), 1.0, s.blend(s.noise(.03, 4, seed=1), .02, .09)
    return s.done()


def cloak():
    """The spare's vinyl cover: soft black sheet that hangs in shallow folds, paler where the sun has been at it."""
    s = k.Surface("cloak")
    folds = s.math("ADD", s.math("MULTIPLY", s.noise(.13, 2, (1, 1, .45), seed=3), .7), s.math("MULTIPLY", s.noise(.045, 2, (1, 1, .5), seed=5), .18))
    s.base = s.mix(s.step(s.noise(.09, 5, seed=1), .3, .8), k.colour("#424342"), k.colour("#4E4F4E"))
    s.rough, s.height = s.blend(s.noise(.05, 4, seed=2), .44, .58), folds
    return s.weather(SOIL, .05, .4, patchy=.2).done(.0015, .007)


def materials():
    P, M, L = k.painted, k.moulded, k.lens
    m = {
        # metal flake under clear lacquer: the flake is rough, the lacquer over it is not. Under .5 the game takes the coat for a colour and not for bare metal, whose upright sides only show the dark ground
        "paint": P("paint", PAINT, .40, .0, flake=.45, dust=.02, fade=.02, splash=.6, soil=SOIL, patchy=.2, coat=.03), "paint_dark": P("paint_dark", UPPER, .38, .0, flake=.12, dust=.006, fade=.0, splash=.4, soil=SOIL, patchy=.2, coat=.03),
        # the scoops under the door handles: the same navy, but turned up to the sky, where its flake shows pale (st1, st2). A fifth of the way from navy to silver, so another paint job still finds both colours in it. They get no baked shade: they are small round hollows, and the game would take their curve for the edge of a gap
        "paint_cup": P("paint_cup", CUP, .38, .0, flake=.12, dust=.006, fade=.0, splash=.4, soil=SOIL, patchy=.2, coat=.03),
        "paint_shade": P("paint_shade", "#12131F", .5, .0, dust=.006, fade=.0, splash=.4, soil=SOIL, patchy=.2),
        # the grey plastics and bare metal of the outside
        "grey": P("grey", "#6A6C6E", .42, .05, dust=.03, soil=SOIL, patchy=.2), "bumper": P("bumper", "#8A8B8C", .38, .0, flake=.35, dust=.05, soil=SOIL, patchy=.2), "corner": P("corner", "#747678", .38, .0, flake=.45, dust=.05, soil=SOIL, patchy=.2), "pale": M("pale", "#666663", .55, .03, soil=SOIL), "seal": k.rubber("seal", .02, soil=SOIL, dark="#4E4D4B", pale="#595856"),
        "hinge": P("hinge", "#82878C", .50, .04, dust=.05, soil=SOIL, patchy=.2), "flare": M("flare", "#3E4245", .55, .025, soil=SOIL), "alu": P("alu", "#E2E4E6", .45, .0, flake=.35, dust=.04, fade=.0, soil=SOIL, patchy=.2), "hood": M("hood", "#5A5D60", .40, .02, soil=SOIL), "cover": M("cover", "#3A3B3D", .46, .03, soil=SOIL),
        "plate": P("plate", "#E9E7DD", .4, 0, dust=.08, soil=SOIL), "print": P("print", "#EDE5E0", .5, 0, dust=.04, soil=SOIL), "plate_ink": P("plate_ink", "#1F3E8C", .4, 0, film=True, dust=.05), "black": M("black", "#2B2D31", .5, .03, soil=SOIL), "satin": M("satin", "#171E29", .58, .02, soil=SOIL),
        "void": M("void", "#1B1C1D", .85, 0, soil=SOIL), "rubber": k.rubber("rubber", .015, soil=SOIL), "flap": k.rubber("flap", .03, soil=SOIL, dark="#3D3D3C", pale="#494948"), "chrome": k.plated("chrome", "#EFF1F3", .15, dust=.03), "cloak": cloak(), "rusty": P("rusty", "#3B342D", .80, .0, dust=.15, soil="#5C4C3C", patchy=.7), "mirror": looking_glass(), "demister": P("demister", "#9A4A34", .5, 0, film=True, dust=0),
        # inside
        "vinyl": M("vinyl", "#4B4A48", .55, .03, soil=SOIL), "dash": M("dash", "#3A3B3E", .6, .015, soil=SOIL), "dash_pale": M("dash_pale", "#47494C", .6, .02, soil=SOIL), "cloth": k.woven("cloth", "#3F454E", "#4E545E", dust=.02, worn=.15), "bolster": k.woven("bolster", "#3F4246", "#4C5054", dust=.02, worn=.15),
        "carpet": k.woven("carpet", "#5A564F", "#746F66", pile=True, dust=.08), "lining": k.woven("lining", "#B9B6AE", "#C6C3BB", dust=.01, worn=0), "gauge": M("gauge", "#1D1E20", .5, .03), "ink": P("ink", "#E9E9E4", .5, 0, film=True, dust=0), "needle": P("needle", "#E2602A", .45, 0, film=True, dust=0), "belt": k.woven("belt", "#2A2A2B", "#353536"),
        # under and engine
        "frame": P("frame", "#2A2929", .6, .3, dust=.14, soil=SOIL), "cast": P("cast", "#57554F", .65, .2, dust=.12, soil=SOIL), "alloy": k.plated("alloy", "#A6A8A8", .42, .12), "exhaust": P("exhaust", "#6B5648", .78, .2, dust=.25, soil=SOIL), "spring": P("spring", "#26282A", .5, .3, dust=.16, soil=SOIL), "damper": P("damper", "#2A2B2D", .5, .3, dust=.10, soil=SOIL),
        "plated": k.plated("plated", dust=.10, soil=SOIL), "hose": k.rubber("hose", .10, soil=SOIL), "core": P("core", "#33353A", .6, 0, dust=.10, soil=SOIL), "battery": M("battery", "#1F2124", .5, .07, soil=SOIL), "red": M("red", "#8E2A22", .5, .07, soil=SOIL), "bottle": M("bottle", "#CFCDBF", .45, .07, soil=SOIL), "under": P("under", "#282828", .7, .1, dust=0.10, soil=SOIL),
        # lamps and glass
        "beam": k.beam("beam", (s.LAMP_AT, STANDS(s.LAMP_Z)), s.LAMP_R), "lens_clear": L("lens_clear", "#D8DCDE", .0060, .03, True, 1.3, diamond=CORNER_LAMP), "lens_amber": L("lens_amber", "#FF4A00", .0060, .03, True, .5, AMBER, diamond=(CORNER_LAMP[0], STANDS(.8687))), "lens_red": L("lens_red", "#CC060F", .0036, .03, True, 1.2, full=.5), "amber_tail": L("amber_tail", "#F02602", .0036, .03, True, 1.2, full=.5),
        "lens_tail": L("lens_tail", "#7F8082", .0036, .03, True, 1.5, full=.7), "red_box": L("red_box", "#C20A14", .012, .03, False, .2), "amber_box": L("amber_box", "#EE2A02", .012, .03, False, .3), "amber_deep": L("amber_deep", "#7A1502", .0036, .03, True, .5, full=.4), "amber_low": L("amber_low", "#A81F02", .012, .03, False, .3), "red_deep": L("red_deep", "#7C0716", .0036, .03, True, .5, full=.4), "glass": k.glass("glass"),
    }
    return m


PAINTED = ("paint", "paint_dark", "paint_cup", "paint_shade")
TRIM = ("grey", "bumper", "corner", "hinge", "pale", "seal", "flare", "alu", "hood", "cover", "plate", "print", "plate_ink", "demister", "black", "satin", "void", "rubber", "flap", "cloak", "rusty", "chrome", "mirror")
CABIN = ("vinyl", "dash", "dash_pale", "cloth", "bolster", "carpet", "lining", "gauge", "ink", "needle", "belt")
UNDER = ("frame", "cast", "alloy", "exhaust", "spring", "damper", "plated", "hose", "core", "battery", "red", "bottle", "under")
HIDDEN = ("frame", "cast", "exhaust", "spring", "damper", "hose", "core", "battery", "under")      # never to be seen from a seat
LAMP = ("beam", "lens_clear", "lens_amber", "lens_red", "lens_tail", "red_box", "amber_box", "amber_tail", "amber_deep", "amber_low", "red_deep")
SETS = [                                                      # near, middle and far: which materials share a texture set, and how big it is. Glass is its own see-through material
    {"paint": (PAINTED, 2048), "trim": (TRIM, 2048), "cabin": (CABIN, 2048), "under": (UNDER, 2048), "lamp": (LAMP, 1024)},
    {"paint": (PAINTED, 1024), "trim": (TRIM, 1024), "cabin": (CABIN, 1024), "under": (UNDER, 512), "lamp": (LAMP, 256)},
    {"paint": (PAINTED, 512), "rest": (TRIM + CABIN + UNDER + LAMP, 512)},
]
