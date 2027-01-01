"""The Kestrel Dual-Cab's 18-inch alloy wheel on an all-terrain tyre."""
import carkit.wheels as w

TYRE = {"radius": .386, "half": .1335, "seat": .2286, **w.terrain(.1335)}


def rim(m, d):
    return [*w.barrel(.2286, m, d, .121, -.121, depth=.034),
            *w.spokes([(.060, 0, .027, .058, .034), (.095, 0, .0235, .052, .034), (.148, 0, .0250, .056, .032), (.191, 0, .0310, .070, .030), (.219, 0, .0385, .080, .030)], 6, m, d),
            *w.hub(.078, .060, m, d, .042, .066, nuts=6, circle=.0695, nut_r=.0105), *w.rotor(m, d, .160, .008)]


RECORD, TEXTURES, build, collision = w.recipe("kestrel_wheel", TYRE, rim, {"face": "#C3C6C8", "side": "#34363A"}, "18 x 7.5 machined alloy, no maker's name.", "265/60R18 by its name: 775 mm across, drawn 772; the wheel's shape drawn by eye, not measured off photographs", references=["kestrel-tyres", "tyre-codes", "kestrel-sizes"])
