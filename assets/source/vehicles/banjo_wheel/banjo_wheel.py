"""The Banjo Single-Cab's 15-inch steel wheel on an all-terrain tyre."""
import carkit.wheels as w

TYRE = {"radius": .386, "half": .1335, "seat": .2032, **w.terrain(.1335)}


def rim(m, d):
    return [*w.barrel(.2032, m, d, .121, -.121, depth=.030, lip_mat="face"),
            *w.pressed([(0, .012), (.088, .012), (.100, .010), (.118, .004), (.140, .014), (.170, .032), (.186, .018), (.194, .004)], w.round_holes(8, .158, .0120, 0, 16 if d != 1 else 9, 1.9), m, d, .194),
            *w.hub(.050, .040, m, d, .036, .078, nuts=6, circle=.0695, nut_r=.0125, sunk=0, back=.02, nut_out=.016, mat="dark", cap="cap"), *w.rotor(m, d, .172, -.030)]


RECORD, TEXTURES, build, collision = w.recipe("banjo_wheel", TYRE, rim, {"face": "#C9CACA", "flake": .2, "rough": .38}, "Steel wheel, six nuts, free-wheeling hub.", "The tyre's size by its name; the wheel's shape drawn by eye, not measured off photographs", references=["banjo-tyres", "tyre-codes", "banjo-sizes"])
