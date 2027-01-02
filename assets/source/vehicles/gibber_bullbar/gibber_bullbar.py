"""A steel winch bull bar for the Gibber Wagon: a folded pan over the front bumper, three hoops, lamps in its wings, red recovery points.

Drawn round the wagon's measured nose: its bumper reaches 2.21 m ahead of the middle of the wheelbase and its grille 2.16 m, and its lamps sit between .80 and 1.05 m up. Not a copy of any maker's bar, and no maker's name.
"""
from carkit import bars

globals().update(bars.recipe(
    "gibber_bullbar", "Gibber Wagon", ["scene-gu-build", "plates-wa"], "The nose it stands round is the wagon's own measured one; 60 mm tube, the folds and the winch's mouth by eye", [1.93, .754, .401],
    line=[(.44, 2.33), (.60, 2.315), (.78, 2.245), (.90, 2.135), (.965, 1.985)], top=.735, bottom=.415, rise=.085, deep=(.16, .035), bash=(.36, 2.02, .02),
    hoop=(.43, 2.235, 1.085, [(.62, 2.222, 1.078), (.905, 2.110, 1.055), (.905, 2.090, .700)])))
