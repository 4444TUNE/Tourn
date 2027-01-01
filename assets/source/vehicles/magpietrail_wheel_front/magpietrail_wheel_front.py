"""The Magpie Trail 230's 21-inch front wheel on its knobbly, with its disc. +X is the bike's left."""
import carkit.wheels as w

TYRE = {"radius": .345, "half": .045, "seat": .2794, "deep": .014, "tread": "knob", "crown": .026, "blocks": ((0, .0115, .0080, 36, 0, 0, 0), (.0215, .0070, .0080, 36, .5, .1, 0), (.0345, .0052, .0095, 36, 0, 0, .004))}


def rim(m, d):
    return [*w.bike_rim(.2794, .024, m, d, "face", .016), *w.wires(.030, .2794 - .012, .030, 36, m, d),
            *w.bike_hub(m, d, .030, .018, .036, "face"), *w.bike_disc(m, d, .110, .046, .110 - .030, holes=14, arms=6)]


RECORD, TEXTURES, build, collision = w.recipe("magpietrail_wheel_front", TYRE, rim, {"face": "#B9BCBE", "flake": .8, "rough": .25}, "Spoked 21-inch wheel.", "The tyre's size by its name; the wheel's shape drawn by eye, not measured off photographs", proud=.060, references=["magpietrail-tyres", "tyre-codes", "magpietrail-sizes"])
