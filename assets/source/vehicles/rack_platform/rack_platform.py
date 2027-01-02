"""A flat aluminium roof platform on six gutter legs, with a wind deflector.

No maker's name or badge.
"""
from carkit import touring

globals().update(touring.recipe(
    "rack_platform", lambda c: touring.platform(c, legs=(-.80, 0, .80), lean=.020), [1.434, 0.165, 2.232], "on the underside of the rails, in the middle", "A flat aluminium roof platform on six gutter legs, with a wind deflector.",
    ["rack-platform-sizes"], "Length, width and depth of the rails as published by the makers, quoted in search results; the slats, corners and legs by eye",
    [((-.717, .717), (-1.168, 1.064), (-.117, .048))], texture=1024, lit=False, colour="#1D1E20"))
