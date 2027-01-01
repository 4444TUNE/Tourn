"""The Magpie 890's 17-inch front wheel on a 120/70 tyre, with its two brake discs. +X is the bike's left."""
import carkit.wheels as w

TYRE = {"radius": .3, "half": .06, "seat": .2159, "deep": .005, "tread": "street", "crown": .034, "cuts": ((18, .09, 1.6, .18, .62), (18, .09, -1.2, .55, .92))}


def rim(m, d):
    return [*w.bike_rim(.2159, .046, m, d), *w.bike_spokes([(.030, .000, .0150, .020, .020), (.070, .006, .0078, .014, .014), (.130, .016, .0062, .011, .011), (.198, .029, .0068, .012, .012)], 5, m, d, pair=True, bevel=.003),
            *w.bike_hub(m, d, .050, .022, .034), *w.bike_disc(m, d, .149, .062, .112, holes=18), *w.bike_disc(m, d, .149, -.062, .112, holes=18)]


RECORD, TEXTURES, build, collision = w.recipe("magpie900_wheel_front", TYRE, rim, {"face": "#25272B", "flake": .2, "rough": .34}, "Cast 17 x 3.5 wheel.", "120/70ZR17 by its name; the wheel's shape drawn by eye, not measured off photographs", proud=.030, references=["magpie900-tyres", "tyre-codes", "magpie900-sizes"])
