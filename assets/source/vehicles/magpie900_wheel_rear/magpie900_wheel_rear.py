"""The Magpie 890's 17-inch back wheel on a 180/55 tyre, with its disc and sprocket. +X is the bike's left."""
import carkit.wheels as w

TYRE = {"radius": .317, "half": .09, "seat": .2159, "deep": .005, "tread": "street", "crown": .052, "cuts": ((18, .09, 1.6, .18, .62), (18, .09, -1.2, .55, .92))}


def rim(m, d):
    return [*w.bike_rim(.2159, .074, m, d, well=.028), *w.bike_spokes([(.030, .000, .0150, .028, .028), (.070, .006, .0078, .020, .020), (.130, .016, .0062, .016, .016), (.198, .029, .0068, .018, .018)], 5, m, d, pair=True, bevel=.003),
            *w.bike_hub(m, d, .066, .030, .050), *w.bike_disc(m, d, .1225, -.080, .090, holes=14), *w.bike_disc(m, d, .112, .084, .082, teeth=45, mat="nut")]


RECORD, TEXTURES, build, collision = w.recipe("magpie900_wheel_rear", TYRE, rim, {"face": "#25272B", "flake": .2, "rough": .34}, "Cast 17 x 5.5 wheel.", "180/55ZR17 by its name; the wheel's shape drawn by eye, not measured off photographs", references=["magpie900-tyres", "tyre-codes", "magpie900-sizes"])
