"""A 40-inch single-row LED light bar on two feet.

No maker's name or badge.
"""
from carkit import touring

globals().update(touring.recipe(
    "light_bar_forty", lambda c: touring.light_bar(c), [1.044, 0.065, 0.062], "under its feet, in the middle", "A 40-inch single-row LED light bar on two feet.",
    ["driving-light-sizes"], "A 40-inch bar by its name; its height and depth by eye",
    [((-.522, .522), (-.04, .03), (0, .064))], texture=512, lit=True, colour="#1D1E20"))
