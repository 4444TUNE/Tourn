"""What the Gibber Wagon is made of. One dictionary of materials for the whole car, and which texture set each one bakes into."""
import factory as k

SOIL = "#B08A6C"                                              # road dust, a few days old
PAINT = "#E8E2D2"


def looking_glass():
    """Mirror glass: bright, and only faintly marked."""
    s = k.Surface("mirror")
    s.base, s.metal, s.rough = k.colour("#D5D8DA"), 1.0, s.blend(s.noise(.03, 4, seed=1), .02, .09)
    return s.done()


def materials():
    P, M = k.painted, k.moulded
    m = {
        "paint": P("paint", PAINT, .28, .0, dust=.20, fade=.04, splash=.75, soil=SOIL, patchy=.35), "steel": P("steel", "#34363A", .42, .15, dust=.26, fade=.02, soil=SOIL, patchy=.2), "badge": P("badge", "#D4D6D6", .3, 0, film=True, dust=.1), "badge_dark": P("badge_dark", "#3A3C3F", .3, 0, film=True, dust=.1),
        "plate": P("plate", "#E9E7DD", .4, 0, dust=.18, soil=SOIL), "plate_ink": P("plate_ink", "#1F3E8C", .4, 0, film=True, dust=.1), "black": M("black", "#26272A", .5, .20, soil=SOIL), "satin": M("satin", "#1E1F21", .35, .16, soil=SOIL),
        "void": M("void", "#232326", .8, .15, soil=SOIL), "rubber": k.rubber("rubber", .12, soil=SOIL), "chrome": k.plated("chrome", dust=.12), "mirror": looking_glass(),
        # inside
        "vinyl": M("vinyl", "#4B4A48", .55, .06, soil=SOIL), "dash": M("dash", "#56544F", .6, .05, soil=SOIL), "dash_pale": M("dash_pale", "#7E7B74", .6, .05, soil=SOIL), "cloth": k.woven("cloth", "#77808B", "#9AA1AA"), "bolster": k.woven("bolster", "#585B5E", "#666A6E"),
        "carpet": k.woven("carpet", "#5A564F", "#746F66", pile=True), "lining": k.woven("lining", "#B9B4A8", "#C6C2B7"), "gauge": M("gauge", "#1D1E20", .5, .03), "ink": P("ink", "#E9E9E4", .5, 0, film=True, dust=0), "needle": P("needle", "#E2602A", .45, 0, film=True, dust=0), "belt": k.woven("belt", "#2A2A2B", "#353536"),
        # under and engine
        "frame": P("frame", "#2B2A29", .6, .3, dust=0.39, soil=SOIL), "cast": P("cast", "#6E6B66", .65, .2, dust=0.29, soil=SOIL), "alloy": k.plated("alloy", "#A6A8A8", .42, .35), "exhaust": P("exhaust", "#6B5648", .78, .2, dust=.25, soil=SOIL), "spring": P("spring", "#2F4F7A", .45, .3, dust=0.32, soil=SOIL), "damper": P("damper", "#C7B23A", .4, .3, dust=0.28, soil=SOIL),
        "plated": k.plated("plated", dust=0.28, soil=SOIL), "hose": k.rubber("hose", .3, soil=SOIL), "core": P("core", "#33353A", .6, 0, dust=0.28, soil=SOIL), "battery": M("battery", "#1F2124", .5, .18, soil=SOIL), "red": M("red", "#8E2A22", .5, .18, soil=SOIL), "bottle": M("bottle", "#CFCDBF", .45, .18, soil=SOIL), "under": P("under", "#8A8475", .6, .2, dust=0.52, soil=SOIL),
        # lamps and glass
        "bowl": k.plated("bowl", "#D8DADA", .14, 0), "lens_clear": k.lens("lens_clear", "#C4C8C9"), "lens_amber": k.lens("lens_amber", "#D06A10"), "lens_red": k.lens("lens_red", "#9A1211"), "glass": k.glass("glass"),
    }
    return m


PAINTED = ("paint",)
TRIM = ("steel", "badge", "badge_dark", "plate", "plate_ink", "black", "satin", "void", "rubber", "chrome", "mirror")
CABIN = ("vinyl", "dash", "dash_pale", "cloth", "bolster", "carpet", "lining", "gauge", "ink", "needle", "belt")
UNDER = ("frame", "cast", "alloy", "exhaust", "spring", "damper", "plated", "hose", "core", "battery", "red", "bottle", "under")
LAMP = ("bowl", "lens_clear", "lens_amber", "lens_red")
SETS = [                                                      # near, middle and far: which materials share a texture set, and how big it is. Glass is its own see-through material
    {"paint": (PAINTED, 2048), "trim": (TRIM, 2048), "cabin": (CABIN, 2048), "under": (UNDER, 2048), "lamp": (LAMP, 512)},
    {"paint": (PAINTED, 1024), "trim": (TRIM, 1024), "cabin": (CABIN, 1024), "under": (UNDER, 512), "lamp": (LAMP, 256)},
    {"paint": (PAINTED, 512), "rest": (TRIM + CABIN + UNDER + LAMP, 512)},
]
