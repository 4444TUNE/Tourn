"""A hard-shell clamshell rooftop tent, shut for the road.

No maker's name or badge.
"""
from carkit import touring

globals().update(touring.recipe(
    "tent_hardshell", lambda c: touring.tent(c), [1.35, 0.174, 2.208], "under its mounting rails, in the middle", "A hard-shell clamshell rooftop tent, shut for the road.",
    ["rooftop-tent-sizes"], "Length, width and height shut as published by the makers, quoted in search results; the rest by eye",
    [((-.665, .665), (-1.085, 1.085), (.03, .165))], texture=1024, lit=False, colour="#2B2D2F"))
