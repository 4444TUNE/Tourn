"""An aluminium tray for a single-cab ute: ribbed plank floor, drop sides and tailboard, mesh headboard, guards and lamps.

Drawn to makers' published sizes, not copied from one maker's tray. No maker's name or badge.
"""
import carkit as q  # noqa: F401
from carkit import trays

globals().update(trays.recipe(
    "tray_single", trays.SINGLE, "Aluminium tray for a single cab, with its own lamps and number plate.", ["norweld-tray-79", "base-tray-79", "stonegate-tray", "plates-wa"],
    "Length, width, headboard and side heights as published by tray makers, quoted in search results; the sections, catches and hinges by eye", plate="1TRN·079"))
