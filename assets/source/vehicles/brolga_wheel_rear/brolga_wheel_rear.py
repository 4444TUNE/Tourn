"""The back wheels of the Brolga Eight-Pallet: a 22.5-inch disc on a drive tyre, its bolting face inwards, for fitting in pairs back to back."""
import carkit.wheels as w

TYRE = {"radius": .522, "half": .140, "seat": .2858, "deep": .018, "tread": "drive", "shoulder": .88, "blocks": ((.026, .020, .031, 36, 0, .20, 0), (.071, .019, .031, 36, .5, -.15, 0), (.110, .014, .034, 36, 0, 0, .004))}


def rim(m, d):
    return [*w.barrel(.2858, m, d, .127, -.127, depth=.040, lip_mat="face"),
            *w.truck_disc(m, d, .2858, -.090, .060, False, holes=8, hole_r=.025, hub_mat="dark", cap=.100, hub_out=.135)]


RECORD, TEXTURES, build, collision = w.recipe("brolga_wheel_rear", TYRE, rim, {"face": "#E3E3DF", "flake": 0, "rough": .42}, "22.5 x 8.25 disc wheel, ten nuts, for dual fitting.", "11R22.5 by its name; the wheel's shape drawn by eye, not measured off photographs", references=["brolga-tyres", "tyre-codes", "wheel-ten-stud"])
