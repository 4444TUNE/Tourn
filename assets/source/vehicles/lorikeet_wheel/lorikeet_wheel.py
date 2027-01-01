"""The Lorikeet AWD's 19-inch alloy wheel on its road tyre."""
import carkit.wheels as w

TYRE = {"radius": .364, "half": .1175, "seat": .2413, "deep": 0.007, "grooves": ((0.021, .0045), (0.063, .0045)), **w.ROAD}


def rim(m, d):
    return [*w.barrel(.2413, m, d, .107, -.107, depth=.030),
            *w.spokes([(.055, .004, .024, .058, .030), (.100, .017, .0130, .058, .030), (.160, .027, .0110, .066, .028), (.215, .039, .0110, .076, .026), (.232, .043, .0120, .080, .026)], 5, m, d, pair=True),
            *w.hub(.068, .060, m, d, .028, .064), *w.rotor(m, d, .150, .010)]


RECORD, TEXTURES, build, collision = w.recipe("lorikeet_wheel", TYRE, rim, {"face": "#6E7276", "flake": .6}, "19 x 7 alloy, no maker's name.", "The tyre's size by its name; the wheel's shape drawn by eye, not measured off photographs", references=["lorikeet-tyres", "tyre-codes", "lorikeet-sizes"])
