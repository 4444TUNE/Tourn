"""One asset from recipe to finished files.

A recipe is assets/source/<category>/<name>/<name>.py with:

    RECORD    id, class, size_m, origin, references, sizes_from, licence (design/art/blender-standard.md)
    TEXTURES  texture size for each detail level, such as [1024, 512, 128]
    build(detail, **look)   returns one object: "hi" is the version detail is baked from; 0, 1, 2 are near, mid, far
    collision()             returns simple closed shapes from factory.collision
    VARIANTS  optional: {"other_id": {look options}} for more assets from the same recipe
"""
import importlib.util
import json
import os
import sys

import bpy

import naming

from .bake import bake
from .core import ROOT, T0, say, standard, start  # noqa: F401
from .export import export, lighten, read_back
from .lod import budget, drift
from .mesh import faults, split, triangles


def load(path):
    """Import a recipe file."""
    name = os.path.splitext(os.path.basename(path))[0]
    spec = importlib.util.spec_from_file_location("recipe_" + name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def produce(recipe, name=None, draft=False, out=None, only=None):
    """Build, bake, export and prove one asset. draft=True bakes at a quarter of the size, and `only` one level, for looking at while you work; both must go in `out`."""
    start()
    r, made_from = load(recipe), naming.fingerprint(recipe)  # taken now: a tool edited while this runs must leave it out of date
    name = name or r.RECORD["id"]
    look = {} if name == r.RECORD["id"] else r.VARIANTS[name]
    category, std = naming.category_of(recipe), standard()
    wrong = naming.faults(name)
    if wrong:
        raise ValueError("; ".join(wrong))
    at = naming.files(name, category, os.path.splitext(os.path.basename(recipe))[0])
    if out:
        at.update(folder=out, blend=os.path.join(out, name + ".blend"), record=os.path.join(out, name + ".asset.json"), collision=os.path.join(out, name + ".col.glb"),
                  lod=lambda i: os.path.join(out, "%s.lod%d.glb" % (name, i)))
    elif draft or only is not None:
        raise ValueError("a draft needs its own folder; it must never land in assets/")
    os.makedirs(at["folder"], exist_ok=True)
    high = r.build("hi", **look)
    say(name, "hi", triangles(high), "triangles")
    limits, near, sent = budget(r.RECORD["class"], std), None, []
    if len(r.TEXTURES) != len(limits):
        raise ValueError("%s needs %d detail levels; TEXTURES has %d" % (r.RECORD["class"], len(limits), len(r.TEXTURES)))
    for i, px in enumerate(r.TEXTURES):
        low = split(r.build(i, **look))
        low.name = low.data.name = "%s_lod%d" % (name, i)
        f, n = faults(low), triangles(low)
        if f["loose"] or f["empty"] or f["inside_out"]:
            raise ValueError("%s has faults: %s" % (low.name, {k: v for k, v in f.items() if v}))
        if n > limits[i]:
            raise ValueError("%s has %d triangles; %s allows %d" % (low.name, n, r.RECORD["class"], limits[i]))
        near = near or low
        if drift(low, near) > std["rules"]["lod_bounds_drift"][i]:
            raise ValueError("%s changes the outline by %.0f%%" % (low.name, 100 * drift(low, near)))
        if only not in (None, i):
            continue
        bake(low, high, max(128, px // 4) if draft else px)
        export([low], at["lod"](i))
        sent.append((at["lod"](i), [low], True))
    hulls = r.collision()
    export(hulls, at["collision"], textures=False)
    sent.append((at["collision"], hulls, False))
    record = dict({"id": name, "category": category}, **{k: v for k, v in r.RECORD.items() if k != "id"})
    record.update(script=os.path.relpath(recipe, ROOT), uv=r.RECORD.get("uv", "unique"), blender=bpy.app.version_string, built_from=made_from)
    with open(at["record"], "w") as f:
        json.dump(record, f, indent=1)
        f.write("\n")
    for path, _, textured in sent:
        if textured:
            lighten(path)
    for o in bpy.context.scene.objects:                      # open the project and you see the near version, not five on top of each other
        o.hide_viewport = o.hide_render = o is not near
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=at["blend"], compress=True)
    for o in bpy.context.scene.objects:
        o.hide_viewport = False
    for path, objects, textured in sent:
        read_back(path, objects, textured)
    say("wrote and read back", at["folder"])
    return at["record"]
