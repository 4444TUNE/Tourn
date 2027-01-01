"""A whole build in miniature: laid out at full size, baked at an eighth of it, and put through the same gate as the real thing.

`make.py dry` sees only the shape. This also sees what comes of it: how sharp the textures are, colours no real surface has, faces lit from behind, sizes that do not match the record.
A car takes a few minutes in place of most of an hour. Nothing in the project is written. Two things it cannot tell: how big the files come out, and whether the little that looks half metal is only the small picture.
"""
import copy
import os

SHARE = 8                                                     # how many times smaller the pictures are baked


def rehearse(recipe, name, out):
    """Build into the folder `out` and return the gate's report on it. Run inside Blender."""
    import check_asset as gate
    from factory import asset, bake
    load, flatten = asset.load, bake.unwrap

    def small(path):
        r = load(path)
        less = lambda px: max(16, px // SHARE)
        if getattr(r, "SETS", None):
            r.SETS = [{s: (ms, less(px)) for s, (ms, px) in level.items()} for level in r.SETS]
        else:
            r.TEXTURES = [less(px) for px in r.TEXTURES]
        return r
    asset.load, bake.unwrap = small, lambda o, px: flatten(o, px * SHARE)      # the gaps of a full-size layout, or there would be far less room in it
    try:
        made = asset.produce(recipe, name, out=out)
    finally:
        asset.load, bake.unwrap = load, flatten
    std = copy.deepcopy(gate.load_standard())
    for c in std["classes"].values():
        c["px_per_m"] /= SHARE
    r = gate.check_asset(made, std)
    # at an eighth of the size a thin strip of bright metal is a dot wide and mixes with what is beside it
    r.items = [("LOOK", code, text + " (small pictures exaggerate this)") if code == "TEX-07" else (level, code, text) for level, code, text in r.items]
    return r


def main(recipe, name, out):
    r = rehearse(recipe, name, out)
    sharp = r.facts.get("px_per_m")
    print("REHEARSED " + r.text())
    print("  about %s pixels per metre, measures %s, triangles %s" % (sharp and sharp * SHARE, r.facts.get("size"), r.facts.get("lod_tris")))
    return bool(r.failed)
