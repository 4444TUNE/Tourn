"""What the Gibber Wagon is made of. One dictionary of materials for the whole car, and which texture set each one bakes into."""
import factory as k

SOIL = "#B08A6C"                                              # road dust. The outside carries as little as the cars in the photos; the game lays more on as it is driven
PAINT, UPPER = "#B6B8BB", "#1B1E42"                            # silver below the waist crease, navy above it: the 1989 ST in the photos


def looking_glass():
    """Mirror glass: bright, and only faintly marked."""
    s = k.Surface("mirror")
    s.base, s.metal, s.rough = k.colour("#D5D8DA"), 1.0, s.blend(s.noise(.03, 4, seed=1), .02, .09)
    return s.done()


def materials():
    P, M = k.painted, k.moulded
    m = {
        # metal flake under clear lacquer: the flake is rough, the lacquer over it is not
        "paint": P("paint", PAINT, .40, .0, flake=.55, dust=.03, fade=.02, splash=.6, soil=SOIL, patchy=.2, coat=.06), "paint_dark": P("paint_dark", UPPER, .38, .0, flake=.25, dust=.012, fade=.0, splash=.4, soil=SOIL, patchy=.2, coat=.06),
        # the grey plastics and bare metal of the outside
        "grey": P("grey", "#626466", .42, .05, dust=.05, soil=SOIL, patchy=.2), "bumper": P("bumper", "#8C9094", .38, .10, dust=.08, soil=SOIL, patchy=.2), "corner": P("corner", "#6B7075", .40, .04, flake=.4, dust=.05, soil=SOIL, patchy=.2), "pale": M("pale", "#6B6B67", .55, .06, soil=SOIL),
        "flare": M("flare", "#474B52", .55, .07, soil=SOIL), "alu": P("alu", "#C4C7CA", .34, .0, flake=.85, dust=.08, fade=.0, soil=SOIL, patchy=.2), "cover": M("cover", "#1D1D1F", .42, .06, soil=SOIL),
        "plate": P("plate", "#E9E7DD", .4, 0, dust=.08, soil=SOIL), "plate_ink": P("plate_ink", "#1F3E8C", .4, 0, film=True, dust=.05), "black": M("black", "#26272A", .5, .07, soil=SOIL), "satin": M("satin", "#141B28", .35, .02, soil=SOIL),
        "void": M("void", "#151517", .8, .04, soil=SOIL), "rubber": k.rubber("rubber", .06, soil=SOIL), "chrome": k.plated("chrome", dust=.06), "mirror": looking_glass(),
        # inside
        "vinyl": M("vinyl", "#4B4A48", .55, .06, soil=SOIL), "dash": M("dash", "#56544F", .6, .05, soil=SOIL), "dash_pale": M("dash_pale", "#7E7B74", .6, .05, soil=SOIL), "cloth": k.woven("cloth", "#77808B", "#9AA1AA"), "bolster": k.woven("bolster", "#585B5E", "#666A6E"),
        "carpet": k.woven("carpet", "#5A564F", "#746F66", pile=True), "lining": k.woven("lining", "#B9B4A8", "#C6C2B7"), "gauge": M("gauge", "#1D1E20", .5, .03), "ink": P("ink", "#E9E9E4", .5, 0, film=True, dust=0), "needle": P("needle", "#E2602A", .45, 0, film=True, dust=0), "belt": k.woven("belt", "#2A2A2B", "#353536"),
        # under and engine
        "frame": P("frame", "#2B2A29", .6, .3, dust=.22, soil=SOIL), "cast": P("cast", "#6E6B66", .65, .2, dust=.12, soil=SOIL), "alloy": k.plated("alloy", "#A6A8A8", .42, .12), "exhaust": P("exhaust", "#6B5648", .78, .2, dust=.25, soil=SOIL), "spring": P("spring", "#2F4F7A", .45, .3, dust=.16, soil=SOIL), "damper": P("damper", "#C7B23A", .4, .3, dust=.10, soil=SOIL),
        "plated": k.plated("plated", dust=.10, soil=SOIL), "hose": k.rubber("hose", .10, soil=SOIL), "core": P("core", "#33353A", .6, 0, dust=.10, soil=SOIL), "battery": M("battery", "#1F2124", .5, .07, soil=SOIL), "red": M("red", "#8E2A22", .5, .07, soil=SOIL), "bottle": M("bottle", "#CFCDBF", .45, .07, soil=SOIL), "under": P("under", "#33312E", .6, .2, dust=0.25, soil=SOIL),
        # lamps and glass
        "beam": k.beam("beam"), "lens_clear": k.lens("lens_clear", "#A2A7A9", .0045, .05, True), "lens_amber": k.lens("lens_amber", "#D24E06", .0045, .05, True), "lens_red": k.lens("lens_red", "#A00A12", .0045, .05, True), "amber_tail": k.lens("amber_tail", "#C83206", .0045, .05, True),
        "amber_deep": k.lens("amber_deep", "#7C2206", .0045, .05, True), "red_deep": k.lens("red_deep", "#741016", .0045, .05, True), "glass": k.glass("glass"),
    }
    return m


PAINTED = ("paint", "paint_dark")
TRIM = ("grey", "bumper", "corner", "pale", "flare", "alu", "cover", "plate", "plate_ink", "black", "satin", "void", "rubber", "chrome", "mirror")
CABIN = ("vinyl", "dash", "dash_pale", "cloth", "bolster", "carpet", "lining", "gauge", "ink", "needle", "belt")
UNDER = ("frame", "cast", "alloy", "exhaust", "spring", "damper", "plated", "hose", "core", "battery", "red", "bottle", "under")
HIDDEN = ("frame", "cast", "exhaust", "spring", "damper", "hose", "core", "battery", "under")      # never to be seen from a seat
LAMP = ("beam", "lens_clear", "lens_amber", "lens_red", "amber_tail", "amber_deep", "red_deep")
SETS = [                                                      # near, middle and far: which materials share a texture set, and how big it is. Glass is its own see-through material
    {"paint": (PAINTED, 2048), "trim": (TRIM, 2048), "cabin": (CABIN, 2048), "under": (UNDER, 2048), "lamp": (LAMP, 512)},
    {"paint": (PAINTED, 1024), "trim": (TRIM, 1024), "cabin": (CABIN, 1024), "under": (UNDER, 512), "lamp": (LAMP, 256)},
    {"paint": (PAINTED, 512), "rest": (TRIM + CABIN + UNDER + LAMP, 512)},
]
