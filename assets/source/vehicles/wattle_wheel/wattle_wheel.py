"""The Wattle Sedan's 16-inch alloy wheel on a 215/60R16 tyre."""
import carkit.wheels as w

TYRE = {"radius": .334, "half": .1075, "seat": .2032, "deep": 0.007, "grooves": ((0.019, .0045), (0.058, .0045)), **w.ROAD}


def rim(m, d):
    return [*w.barrel(.2032, m, d, .098, -.098, depth=.028),
            *w.spokes([(.055, 0, .024, .062, .030), (.090, 0, .0175, .060, .030), (.140, 0, .0170, .066, .028), (.175, 0, .0200, .070, .026), (.194, 0, .0265, .070, .026)], 7, m, d),
            *w.hub(.066, .064, m, d, .030, .068), *w.rotor(m, d, .145, .012)]


RECORD, TEXTURES, build, collision = w.recipe("wattle_wheel", TYRE, rim, {"face": "#BFC2C4"}, "16 x 6.5 alloy, no maker's name.", "215/60R16 by its name; the wheel's shape drawn by eye, not measured off photographs", references=["wattle-tyres", "tyre-codes", "wattle-sizes"])
