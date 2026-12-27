"""Starting up, saying what is going on, and the shared numbers."""
import json
import os
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
FONT = os.path.join(HERE, "overpass-bold.ttf")
T0 = time.time()


def say(*a):
    print("KIT %6.1fs" % (time.time() - T0), *a, flush=True)


def standard():
    """The shared numbers, tools/art/standard.json."""
    with open(os.path.join(ROOT, "tools/art/standard.json")) as f:
        return json.load(f)


def start():
    """An empty scene in metres, set up for baking. Cycles on the processor is the only renderer that works without a graphics card."""
    want = standard()["blender"]
    if bpy.app.version_string != want:
        raise RuntimeError("this is Blender %s; the project is pinned to %s (tools/art/standard.json)" % (bpy.app.version_string, want))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system, sc.unit_settings.scale_length = "METRIC", 1.0
    sc.render.engine, sc.cycles.device = "CYCLES", "CPU"
    if os.environ.get("TOURN_THREADS"):                    # set by the batch builder, so several builds share the processor fairly
        sc.render.threads_mode, sc.render.threads = "FIXED", int(os.environ["TOURN_THREADS"])
    return sc
