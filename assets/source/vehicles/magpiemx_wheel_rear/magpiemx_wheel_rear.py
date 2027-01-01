"""The Magpie MX 450's 19-inch back wheel on a 120/80 knobbly, with its disc and sprocket. +X is the bike's left."""
import carkit.wheels as w

TYRE = {"radius": .338, "half": .060, "seat": .2477, "deep": .014, "tread": "knob", "crown": .030, "blocks": ((0, .0165, .0080, 36, 0, 0, 0), (.0300, .0095, .0085, 36, .5, .1, 0), (.0475, .0070, .0110, 36, 0, 0, .004))}


def rim(m, d):
    return [*w.bike_rim(.2477, .034, m, d, "face", .016), *w.wires(.030, .2477 - .012, .040, 36, m, d),
            *w.bike_hub(m, d, .040, .018, .036, "nut"), *w.bike_disc(m, d, .120, -.056, .120 - .030, holes=14, arms=6), *w.bike_disc(m, d, .102, .058, .078, teeth=50, mat="nut", arms=6)]


RECORD, TEXTURES, build, collision = w.recipe("magpiemx_wheel_rear", TYRE, rim, {"face": "#24272C", "flake": 0, "rough": .3}, "Spoked 19-inch wheel.", "120/80-19 by its name; the wheel's shape drawn by eye, not measured off photographs", proud=.030, references=["magpiemx-tyres", "tyre-codes", "magpiemx-sizes"])
