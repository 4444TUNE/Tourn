"""A 9-inch round LED driving light on its bracket.

No maker's name or badge.
"""
from carkit import touring

globals().update(touring.recipe(
    "spotlight_nine", lambda c: touring.spotlight(c), [0.257, 0.239, 0.107], "under its foot", "A 9-inch round LED driving light on its bracket.",
    ["driving-light-sizes"], "Width and depth as published by the makers, quoted in search results; the shape by eye",
    [((-.128, .128), (-.049, .058), (0, .24))], texture=512, lit=True, colour="#1D1E20"))
