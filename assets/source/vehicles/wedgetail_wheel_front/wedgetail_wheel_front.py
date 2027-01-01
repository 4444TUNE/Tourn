"""The Wedgetail V10's 20-inch front wheel on its 245/30R20 tyre."""
import carkit.wheels as w

TYRE = {"radius": .3275, "half": .1225, "seat": .2540, "deep": 0.007, "grooves": ((0.022, .0045), (0.066, .0045)), **w.ROAD}


def rim(m, d):
    return [*w.barrel(.2540, m, d, .111, -.111, depth=.032, dish=0),
            *w.spokes([(.052, .003, .0190, .070-.012, .030), (.090, .016, .0100, .070-.010, .030), (.150, .030, .0085, .070+.004, .028), (.215, .049, .0085, .111-.026, .024), (.245, .060, .0100, .111-.020, .022)], 5, m, d, pair=True),
            *w.hub(.066, .070-.008, m, d, .030, .070, circle=.056), *w.rotor(m, d, .188, .008, drilled=24)]


RECORD, TEXTURES, build, collision = w.recipe("wedgetail_wheel_front", TYRE, rim, {"face": "#26282B", "flake": .3, "rough": .24}, "20-inch forged alloy, no maker's name.", "245/30R20 by its name: 655 mm across; the wheel's shape drawn by eye, not measured off photographs", references=["wedgetail-tyres", "tyre-codes", "wedgetail-sizes"])
