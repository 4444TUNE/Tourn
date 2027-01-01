"""The Butcherbird Turbo Six's 18-inch alloy wheel on a 245/40R18 tyre."""
import carkit.wheels as w

TYRE = {"radius": .333, "half": .1225, "seat": .2286, "deep": 0.007, "grooves": ((0.022, .0045), (0.066, .0045)), **w.ROAD}


def rim(m, d):
    return [*w.barrel(.2286, m, d, .111, -.111, depth=.030),
            *w.spokes([(.058, .000, .036, .060, .030), (.095, .009, .0200, .060, .030), (.130, .017, .0135, .066, .028), (.175, .034, .0115, .076, .026), (.219, .055, .0125, .084, .026)], 5, m, d, pair=True),
            *w.hub(.070, .062, m, d, .029, .066), *w.rotor(m, d, .165, .012)]


RECORD, TEXTURES, build, collision = w.recipe("butcherbird_wheel", TYRE, rim, {"face": "#8F9397", "flake": .5}, "18 x 8 alloy, no maker's name.", "245/40R18 tyre; the wheel's shape drawn by eye, not measured off photographs", references=["butcherbird-tyres", "tyre-codes", "butcherbird-sizes"])
