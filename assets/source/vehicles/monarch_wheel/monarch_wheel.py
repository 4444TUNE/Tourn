"""The Monarch V8 Wagon's 18-inch alloy wheel on an all-terrain tyre."""
import carkit.wheels as w

TYRE = {"radius": .386, "half": .1335, "seat": .2286, **w.terrain(.1335)}


def rim(m, d):
    return [*w.barrel(.2286, m, d, .121, -.121, depth=.032),
            *w.spokes([(.066, 0, .034, .052, .034), (.100, 0, .0290, .050, .034), (.150, 0, .0300, .058, .032), (.195, 0, .0365, .074, .030), (.219, 0, .0450, .084, .030)], 5, m, d, crown=-.006),
            *w.hub(.084, .054, m, d, .045, .062, nuts=5, circle=.075, nut_r=.0115), *w.rotor(m, d, .172, .006)]


RECORD, TEXTURES, build, collision = w.recipe("monarch_wheel", TYRE, rim, {"face": "#B9BCBF"}, "18 x 8 alloy, no maker's name.", "The tyre's size by its name; the wheel's shape drawn by eye, not measured off photographs", references=["monarch-tyres", "tyre-codes", "monarch-sizes"])
