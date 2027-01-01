"""The Wedgetail V10's 20-inch rear wheel on its 305/30R20 tyre."""
import carkit.wheels as w

TYRE = {"radius": .345, "half": .1525, "seat": .2540, "deep": 0.007, "grooves": ((0.027, .0045), (0.082, .0045)), **w.ROAD}


def rim(m, d):
    return [*w.barrel(.2540, m, d, .138, -.138, depth=.032, dish=.05),
            *w.spokes([(.052, .003, .0190, .064-.012, .030), (.090, .016, .0100, .064-.010, .030), (.150, .030, .0085, .064+.004, .028), (.215, .049, .0085, .138-.026, .024), (.245, .060, .0100, .138-.020, .022)], 5, m, d, pair=True),
            *w.hub(.066, .064-.008, m, d, .030, .064, circle=.056), *w.rotor(m, d, .188, .008, drilled=24)]


RECORD, TEXTURES, build, collision = w.recipe("wedgetail_wheel_rear", TYRE, rim, {"face": "#26282B", "flake": .3, "rough": .24}, "20-inch forged alloy, no maker's name.", "305/30R20 by its name; the wheel's shape drawn by eye, not measured off photographs", references=["wedgetail-tyres", "tyre-codes", "wedgetail-sizes"])
