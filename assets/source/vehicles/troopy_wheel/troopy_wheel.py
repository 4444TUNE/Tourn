"""The Mulga Troop Carrier's 16-inch steel wheel on an all-terrain tyre."""
import carkit.wheels as w

TYRE = {"radius": .386, "half": .1335, "seat": .2032, **w.terrain(.1335)}


def rim(m, d):
    return [*w.barrel(.2032, m, d, .121, -.121, depth=.030, lip_mat="face"),
            *w.pressed([(0, .030), (.088, .030), (.100, .026), (.118, .018), (.140, .030), (.170, .046), (.186, .026), (.194, .004)], w.round_holes(10, .160, .0135, 0, 16 if d != 1 else 9, 1.0), m, d, .194),
            *w.hub(.062, .052, m, d, .040, .085, nuts=5, circle=.075, nut_r=.0125, sunk=0, back=.02, nut_out=.016, mat="face", cap="dark"), *w.rotor(m, d, .172, -.030)]


RECORD, TEXTURES, build, collision = w.recipe("troopy_wheel", TYRE, rim, {"face": "#B4B6B5", "flake": .25, "rough": .42}, "16-inch steel wheel, five nuts, free-wheeling hub.", "The tyre's size by its name; the wheel's shape drawn by eye, not measured off photographs", references=["troopy-tyres", "tyre-codes", "troopy-sizes"])
