"""The Magpie Trail 230's 18-inch back wheel on its knobbly, with its drum brake and sprocket. +X is the bike's left."""
import carkit.wheels as w

TYRE = {"radius": .33, "half": .06, "seat": .2350, "deep": .014, "tread": "knob", "crown": .030, "blocks": ((0, .0165, .0080, 36, 0, 0, 0), (.0300, .0095, .0085, 36, .5, .1, 0), (.0475, .0070, .0110, 36, 0, 0, .004))}


def rim(m, d):
    return [*w.bike_rim(.2350, .034, m, d, "face", .016), *w.wires(.030, .2350 - .012, .040, 36, m, d),
            *w.bike_hub(m, d, .040, .018, .036, "face"), *w.bike_drum(m, d, .077, -.052, -.010), *w.bike_disc(m, d, .102, .058, .078, teeth=50, mat="nut", arms=6)]


RECORD, TEXTURES, build, collision = w.recipe("magpietrail_wheel_rear", TYRE, rim, {"face": "#B9BCBE", "flake": .8, "rough": .25}, "Spoked 18-inch wheel.", "The tyre's size by its name; the wheel's shape drawn by eye, not measured off photographs", proud=.030, references=["magpietrail-tyres", "tyre-codes", "magpietrail-sizes"])
