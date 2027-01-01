"""The front wheel of the Bullocky Tow Rig: a 17-inch polished disc."""
import carkit.wheels as w

TYRE = {"radius": .405, "half": .1125, "seat": .2159, **w.terrain(.1125, 48, .009)}


def rim(m, d):
    return [*w.barrel(.2159, m, d, .102, -.102, depth=.034),
            *w.truck_disc(m, d, .2159, .096, .060, True, studs=8, circle=.100, holes=8, hole_r=.019, bore=.080, hub_mat="chrome", cap=.060, hub_out=.050, drum=.075)]


RECORD, TEXTURES, build, collision = w.recipe("bullocky_wheel_front", TYRE, rim, {"face": "#D5D8DA", "flake": .9, "rough": .16}, "17-inch forged wheel, eight nuts.", "The tyre's size by its name; the wheel's shape drawn by eye, not measured off photographs", proud=.038, references=["bullocky-tyres", "tyre-codes", "bullocky-sizes"])
