"""A pair of recovery boards, nested, on their mounting pins.

No maker's name or badge.
"""
from carkit import touring

globals().update(touring.recipe(
    "recovery_boards", lambda c: touring.boards(c), [0.33, 0.093, 1.15], "under the bottom board, in the middle", "A pair of recovery boards, nested, on their mounting pins.",
    ["recovery-board-sizes"], "Length, width and stacked height as published by the makers, quoted in search results; teeth and handholds by eye",
    [((-.165, .165), (-.575, .575), (0, .07))], texture=512, lit=False, colour="#D9501A"))
