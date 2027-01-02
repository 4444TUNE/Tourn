"""A 2.5 m awning rolled up in its bag, on two brackets. It goes on the left, the footpath side.

No maker's name or badge.
"""
from carkit import touring

globals().update(touring.recipe(
    "awning_bag", lambda c: touring.awning(c), [0.25, 0.16, 2.62], "at its back, in the middle, where the rack is", "A 2.5 m awning rolled up in its bag, on two brackets. It goes on the left, the footpath side.",
    ["awning-sizes"], "Length and thickness from the makers' shipping size, quoted in search results; straps and brackets by eye",
    [((.018, .168), (-1.31, 1.31), (-.075, .075))], texture=1024, lit=False, colour="#3B3F3C"))
