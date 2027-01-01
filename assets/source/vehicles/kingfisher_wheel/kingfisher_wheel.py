"""The Kingfisher Coupe's 17-inch alloy wheel on a 215/45R17 tyre."""
import carkit.wheels as w

TYRE = {"radius": .313, "half": .1075, "seat": .2159, "deep": 0.007, "grooves": ((0.019, .0045), (0.058, .0045)), **w.ROAD}


def rim(m, d):
    return [*w.barrel(.2159, m, d, .098, -.098, depth=.030),
            *w.spokes([(.050, .002, .0140, .058, .030), (.090, .013, .0100, .060, .030), (.140, .024, .0092, .068, .028), (.190, .035, .0092, .078, .026), (.207, .039, .0110, .082, .026)], 5, m, d, pair=True),
            *w.spokes([(.060, 0, .0110, .054, .030), (.120, 0, .0085, .058, .028), (.207, 0, .0095, .078, .026)], 5, m, d, start=126),
            *w.hub(.060, .060, m, d, .027, .064, circle=.050), *w.rotor(m, d, .147, .012)]


RECORD, TEXTURES, build, collision = w.recipe("kingfisher_wheel", TYRE, rim, {"face": "#A9ACB0", "side": "#3B3D41"}, "17 x 7 alloy, no maker's name.", "215/45R17 by its name; the wheel's shape drawn by eye, not measured off photographs", references=["kingfisher-tyres", "tyre-codes", "kingfisher-sizes"])
