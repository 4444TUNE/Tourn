"""A 1.2 m UHF radio aerial: bracket foot, sprung base and whip.

No maker's name or badge.
"""
from carkit import touring

globals().update(touring.recipe(
    "uhf_aerial", lambda c: touring.aerial(c), [0.044, 1.2, 0.044], "under its foot", "A 1.2 m UHF radio aerial: bracket foot, sprung base and whip.",
    ["uhf-aerial"], "By eye: a common 1.2 m whip",
    [((-.02, .02), (-.02, .02), (0, 1.2))], texture=256, lit=False, colour="#1D1E20"))
