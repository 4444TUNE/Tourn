"""The Currawong V8's 18-inch alloy wheel on a 245/45R18 tyre."""
import carkit.wheels as w

TYRE = {"radius": .333, "half": .1225, "seat": .2286, "deep": .007, "grooves": ((.022, .0045), (.066, .0045)), **w.ROAD}


def rim(m, d):
    return [*w.barrel(.2286, m, d, .111, -.111, depth=.030),
            *w.spokes([(.060, .000, .030, .070, .030), (.110, .014, .016, .066, .030), (.160, .030, .0135, .070, .028), (.205, .047, .0125, .080, .026), (.219, .052, .0130, .084, .026)], 5, m, d, pair=True),
            *w.hub(.072, .070, m, d, .029, .074), *w.rotor(m, d, .165, .012, drilled=0)]


RECORD, TEXTURES, build, collision = w.recipe("currawong_wheel", TYRE, rim, {"face": "#B4B8BC"}, "18 x 8 alloy, no maker's name.", "245/45R18 by its name: 677 mm across; the wheel's spokes drawn by eye, not measured off photographs", references=["currawong-tyres", "tyre-codes", "currawong-sizes"])
