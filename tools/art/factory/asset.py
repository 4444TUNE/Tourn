"""One asset from recipe to finished files.

A recipe is assets/source/<category>/<name>/<name>.py with:

    RECORD    id, class, size_m, origin, references, sizes_from, licence (design/art/blender-standard.md)
    TEXTURES  texture size for each detail level, such as [1024, 512, 128]
    build(detail, **look)   returns one object: "hi" is the version detail is baked from; 0, 1, 2 are near, mid, far
    collision()             returns simple closed shapes from factory.collision
    VARIANTS  optional: {"other_id": {look options}} for more assets from the same recipe

Something with many surfaces and moving parts, such as a vehicle, has these in place of TEXTURES and "hi":

    SETS      one dictionary for each detail level: {set name: (materials baked into it, texture size)}
    BONES     {name: (where it turns, the bone it hangs from)}; RECORD["joints"] tells the game which way each one moves
    EYES      places a person looks from; HIDDEN names the materials they must not see, such as the chassis
    LIDS      bones lifted away while shade is baked, such as a bonnet; SHUT names the sets shaded with them on; SEAMS the sets whose shut lines go dark;
              BARE materials that get no shade, and BRIGHT ones, bare metal, that do not shade the paint beside them
"""
import importlib.util
import json
import os
import sys

import bpy

import check_asset
import naming
import numpy as np

from .bake import bake, bake_sets
from .bodywork import fit, skeleton
from .core import ROOT, T0, say, standard, start  # noqa: F401
from .export import export, lighten, read_back
from .lod import budget, drift
from .mesh import backs, faults, split, triangles


def load(path):
    """Import a recipe file."""
    name = os.path.splitext(os.path.basename(path))[0]
    home = os.path.dirname(os.path.abspath(path))
    if home not in sys.path:                                 # a big recipe is split over several files in its folder
        sys.path.insert(0, home)
    spec = importlib.util.spec_from_file_location("recipe_" + name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def sharpness(o, std):
    """The share of an object's creases that are knife-sharp, counted by the same sum the checker does on the finished file, so a bake is not needed to find out."""
    o.data.calc_loop_triangles()
    at = np.array([o.matrix_world @ v.co for v in o.data.vertices])
    parts = {}
    for t in o.data.loop_triangles:
        parts.setdefault(t.material_index, []).append(tuple(t.vertices))
    return check_asset.hard_edges([check_asset.Part(at, None, None, np.array(t), None) for t in parts.values()], std["rules"])


def walk_round(o):
    """Where `backs` should look from to see something from all round, a little above the ground it stands on."""
    p = np.array([o.matrix_world @ v.co for v in o.data.vertices])
    low, high = p.min(0), p.max(0)
    far = float(np.linalg.norm(high - low))
    return dict(around=(tuple(map(float, (low + high) / 2)), far * 1.2), floor=float(low[2]) + far * .05, rays=9000)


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
    sets = getattr(r, "SETS", None)
    high = None if sets else r.build("hi", **look)
    if high:
        say(name, "hi", triangles(high), "triangles")
    limits, near, sent = budget(r.RECORD["class"], std), None, []
    if len(sets or r.TEXTURES) != len(limits):
        raise ValueError("%s needs %d detail levels; the recipe has %d" % (r.RECORD["class"], len(limits), len(sets or r.TEXTURES)))
    for i, px in enumerate(sets or r.TEXTURES):
        there = set(bpy.data.objects)
        low = split(r.build(i, **look))
        for o in set(bpy.data.objects) - there - {low}:      # parts a recipe made and did not use
            bpy.data.objects.remove(o)
        low.name = low.data.name = "%s_lod%d" % (name, i)
        f, n = faults(low), triangles(low)
        if f["loose"] or f["empty"] or f["inside_out"]:
            raise ValueError("%s has faults: %s" % (low.name, {k: v for k, v in f.items() if v}))
        if n > limits[i]:
            raise ValueError("%s has %d triangles; %s allows %d" % (low.name, n, r.RECORD["class"], limits[i]))
        far = i == len(limits) - 1                           # drawn too small for a hair-thin slit to show, and with nobody in it
        eyes, most = () if far else getattr(r, "EYES", ()), std["rules"]["seen_through_far_max" if far else "seen_through_max"]
        for eye in (*eyes, "outside"):                       # the game leaves out the backs of faces, so a part built the wrong way round is a hole
            holes = backs([low], **walk_round(low)) if eye == "outside" else backs([low], inside=[eye], hidden=getattr(r, "HIDDEN", ()))
            if sum(share for share, _ in holes.values()) > most:
                raise ValueError("%s can be seen through, or shows its works, from %s: %s" % (low.name, eye, "; ".join("%s %.1f%% of the view, near %s" % (n, 100 * share, at) for n, (share, at) in list(holes.items())[:4])))
        bare = {s.material.name.split(".")[0] for s in low.material_slots} - {m for ms, _ in px.values() for m in ms} if sets and i == 0 else ()
        share = sharpness(low, std) if bare else 0           # with a material left as it is, such as glass, there are not baked edges everywhere to soften the shape
        if share > std["rules"]["hard_edge_share_max"]:
            raise ValueError("%s: %.1f%% of its creases are knife-sharp, and %.0f%% is the most allowed. Look at long thin parts first: k.rib in place of k.box" % (low.name, 100 * share, 100 * std["rules"]["hard_edge_share_max"]))
        near = near or low
        if drift(low, near) > std["rules"]["lod_bounds_drift"][i]:
            raise ValueError("%s changes the outline by %.0f%%" % (low.name, 100 * drift(low, near)))
        if only not in (None, i):
            continue
        if sets:
            first = low is near
            low = bake_sets(low, {s: (ms, max(64, n // 4) if draft else n) for s, (ms, n) in px.items()}, getattr(r, "LIDS", ()), getattr(r, "SHUT", ()), getattr(r, "BARE", ()), bright=getattr(r, "BRIGHT", ()), thrifty=draft, seams=getattr(r, "SEAMS", ()))
            near = low if first else near
            low.data.name = low.name = "%s_lod%d" % (name, i)
            if hasattr(r, "after"):                          # last touches that need the finished mesh, such as which lamp each lens belongs to
                r.after(low)
            rig = skeleton("%s_lod%d_rig" % (name, i), r.BONES)
            fit(low, rig)
        else:
            bake(low, high, max(128, px // 4) if draft else px)
        export([low, rig] if sets else [low], at["lod"](i))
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
