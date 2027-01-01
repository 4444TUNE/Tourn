"""The front wheel of the Stringybark Prime Mover: a 22.5-inch disc on a steering tyre."""
import carkit.wheels as w

TYRE = {"radius": .522, "half": .140, "seat": .2858, "deep": .012, "tread": "rib", "shoulder": .90, "grooves": ((.030, .0055), (.080, .0055), (.112, .003)), "cuts": ((120, .10, 0, .80, .92),)}


def rim(m, d):
    return [*w.barrel(.2858, m, d, .127, -.127, depth=.040, lip_mat="face"),
            *w.truck_disc(m, d, .2858, .128, .075, True, holes=10, hole_r=.023, hub_mat="face")]


RECORD, TEXTURES, build, collision = w.recipe("stringybark_wheel_front", TYRE, rim, {"face": "#D5D8DA", "flake": .9, "rough": .14}, "22.5 x 8.25 disc wheel, ten nuts.", "11R22.5 by its name; the wheel's shape drawn by eye, not measured off photographs", proud=.042, references=["stringybark-tyres", "tyre-codes", "wheel-ten-stud"])
