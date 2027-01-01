"""Asset names and where every file of an asset lives. No Blender needed, so the factory, the checker and the batch builder share it.

    assets/source/<category>/<recipe>/<recipe>.py    how it is made
    assets/source/<category>/<recipe>/<id>.blend     the Blender project
    assets/exports/<category>/<id>/<id>.lod0.glb     what the game loads (lod1, lod2, col, asset.json beside it)
    assets/previews/<category>/<id>.webp             its review sheet

Inside a file: meshes are <id>_lod0, materials <id>, textures <id>_lod0_color, _normal and _orm, collision shapes col_<part>.
An asset with several texture sets puts the set's name in the middle: material <id>_lod0_paint, texture <id>_lod0_paint_color.
"""
import glob
import hashlib
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
with open(os.path.join(HERE, "standard.json")) as _f:
    STANDARD = json.load(_f)
CATEGORIES = STANDARD["categories"]


def faults(name):
    """What is wrong with an asset name, as a list of plain sentences. Empty when it is fine."""
    n, out = STANDARD["naming"], []
    if not re.fullmatch(r"[a-z][a-z0-9]*(_[a-z0-9]+)*", name or ""):
        return ["'%s' must be lowercase words joined by single underscores, starting with a letter" % name]
    words = name.split("_")
    if len(name) > n["max_length"]:
        out.append("'%s' is longer than %d characters" % (name, n["max_length"]))
    bad = [w for w in words if w in n["no_versions"] or re.fullmatch(r"v\d+", w)]
    if bad:
        out.append("'%s' has a version in its name (%s); the history is in git" % (name, ", ".join(bad)))
    brand = [w for w in words if w in n["no_makers"]]
    if brand:
        out.append("'%s' names a real maker (%s)" % (name, ", ".join(brand)))
    return out


def files(name, category, recipe=None, root=ROOT):
    """Every path that belongs to an asset."""
    if category not in CATEGORIES:
        raise ValueError("no category '%s'; use one of %s" % (category, ", ".join(CATEGORIES)))
    src = os.path.join(root, "assets/source", category, recipe or name)
    out = os.path.join(root, "assets/exports", category, name)
    return {"recipe": os.path.join(src, (recipe or name) + ".py"), "blend": os.path.join(src, name + ".blend"), "folder": out,
            "record": os.path.join(out, name + ".asset.json"), "collision": os.path.join(out, name + ".col.glb"),
            "preview": os.path.join(root, "assets/previews", category, name + ".webp"),
            "lod": lambda i: os.path.join(out, "%s.lod%d.glb" % (name, i))}


def category_of(path):
    """The category a file sits in, from its path, or None."""
    parts = os.path.normpath(path).split(os.sep)
    for home in ("source", "exports", "previews"):
        if home in parts and parts.index(home) + 1 < len(parts) and parts[parts.index(home) + 1] in CATEGORIES:
            return parts[parts.index(home) + 1]
    return None


def recipes(root=ROOT):
    """Every recipe in the project, as {recipe name: path}."""
    return {os.path.basename(p)[:-3]: p for p in sorted(glob.glob(os.path.join(root, "assets/source/*/*/*.py"))) if os.path.basename(p)[:-3] == os.path.basename(os.path.dirname(p))}


def kit_parts(recipe):
    """The car kit's files that a recipe is made with: the ones it asks for, and the ones those ask for in turn. A wheel does not go stale because a door handle changed."""
    folder = os.path.join(HERE, "carkit")
    with open(recipe) as f:
        asked = re.findall(r"^(?:import|from) carkit(?:\.(\w+))?", f.read(), re.M)
    left, got = [name or "__init__" for name in asked], set()
    while left:
        name = left.pop()
        path = os.path.join(folder, name + ".py")
        if name in got or not os.path.exists(path):
            continue
        got.add(name)
        with open(path) as f:
            for one, many in re.findall(r"^\s*from \.(\w*) import ([\w, ]+)", f.read(), re.M):
                left += [one] if one else [w.strip().split(" as ")[0] for w in many.split(",")]
    return [os.path.join(folder, n + ".py") for n in sorted(got)]


def fingerprint(recipe):
    """Changes whenever the recipe or the factory does, so the batch builder knows what is out of date. The preview tool does not count."""
    parts = [f for f in sorted(glob.glob(os.path.join(HERE, "factory/*.py"))) if os.path.basename(f) not in ("preview.py", "__init__.py")]
    h = hashlib.sha256()
    beside = [f for f in sorted(glob.glob(os.path.join(os.path.dirname(recipe), "*.py"))) if f != recipe]
    parts += kit_parts(recipe)
    for path in [recipe] + beside + parts:
        with open(path, "rb") as f:
            h.update(f.read())
    return h.hexdigest()[:16]
