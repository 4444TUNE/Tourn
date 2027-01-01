#!/usr/bin/env python3
"""Build Tour'n Aus assets in Blender, one or a hundred at a time.

    python3 tools/art/make.py list                       every recipe, and whether its files are up to date
    python3 tools/art/make.py new props water_tank       start a recipe from the template
    python3 tools/art/make.py look drum_letterbox        quick rough build and one picture, for working with (--turn 30 --high 1.6 --away 3)
    python3 tools/art/make.py dry roo_sign ...           shape, budget and gap checks at every level, without baking: seconds, not minutes
    python3 tools/art/make.py rehearse roo_sign ...      a whole build in miniature, through the same gate: do it before any long bake
    python3 tools/art/make.py build roo_sign ...         build, bake, export and read back    (--category roads, --all, --force, -j 2)
    python3 tools/art/make.py check                      every machine check, and the official glTF validator
    python3 tools/art/make.py preview roo_sign ...       review sheets
    python3 tools/art/make.py index                      write assets/exports/index.json, the list the game loads
    python3 tools/art/make.py all                        build what is out of date, then check, preview and index

Run it with any Python 3.13; it finds the pinned Blender itself (.venv-art, made by tools/art/setup.sh). Each asset gets its own
Blender, so one bad recipe cannot stop or spoil the rest. Exit code 1 if anything failed.
"""
import argparse
import ast
import concurrent.futures
import json
import os
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import naming  # noqa: E402

ROOT = naming.ROOT
TEMPLATE = '''"""{title}. Say here what it is, where every size comes from, and which sizes are only judged by eye."""
import factory as k

W, D, H = 1.0, 1.0, 1.0                            # metres, from the drawing named in sizes_from


def build(detail):
    """"hi" is baked from; 0, 1 and 2 are the near, mid and far versions. Drop bolts, then trim, then roundness."""
    steps = {{"hi": 4, 0: 2, 1: 1, 2: 0}}[detail]
    steel = k.worn_paint("paint", "#5E7F93")
    return k.join([k.box("body", (W, D, H), (0, 0, H / 2), steel, 0.01, steps)], "{name}")


def collision():
    return [k.collision.block("body", (W, D, H), (0, 0, H / 2))]


TEXTURES = [1024, 512, 128]                        # one for each level the class needs
RECORD = {{
    "id": "{name}", "class": "{cls}", "size_m": [W, H, D], "origin": "ground",
    "references": [], "sizes_from": [],            # ids from design/art/reference-library.json
    "licence": "own work", "notes": ""}}
'''


def blender():
    """The pinned Blender's Python."""
    for p in (os.environ.get("TOURN_BLENDER_PYTHON"), os.path.join(ROOT, ".venv-art/bin/python")):
        if p and os.path.exists(p):
            return p
    sys.exit("Blender is not set up here. Run: bash tools/art/setup.sh")


def assets():
    """Every asset the recipes can make, as {id: (recipe path, recipe name, category)}. Reads the files without running them."""
    out = {}
    for name, path in naming.recipes().items():
        ids = [name]
        with open(path) as f:
            for node in ast.parse(f.read()).body:
                if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "VARIANTS":
                    ids += [k.value for k in node.value.keys]
        for i in ids:
            if i in out:
                sys.exit("two recipes make '%s': %s and %s" % (i, out[i][0], path))
            out[i] = (path, name, naming.category_of(path))
    return out


def state(name, recipe, category):
    """ready, stale or missing."""
    at = naming.files(name, category)
    if not os.path.exists(at["record"]):
        return "missing"
    with open(at["record"]) as f:
        r = json.load(f)
    return "ready" if (r.get("built_from"), r.get("blender")) == (naming.fingerprint(recipe), naming.STANDARD["blender"]) else "stale"


def pick(o):
    """The assets a command is about: named ones, a category, or all of them."""
    have = assets()
    lost = [n for n in o.names if n not in have]
    if lost:
        sys.exit("no recipe makes: %s\nTry: %s" % (", ".join(lost), ", ".join(have)))
    return {n: v for n, v in have.items() if (n in o.names if o.names else not o.category or v[2] == o.category)}


def in_blender(code, *args, threads=None):
    """Run a few lines in a fresh Blender. Returns (worked, everything it said)."""
    env = dict(os.environ, PYTHONPATH=HERE, PYTHONWARNINGS="ignore", PYTHONDONTWRITEBYTECODE="1", **({"TOURN_THREADS": str(threads)} if threads else {}))
    p = subprocess.run([blender(), "-c", code, *map(str, args)], capture_output=True, text=True, env=env, cwd=ROOT)
    return p.returncode == 0, p.stdout + p.stderr


def side_by_side(jobs, at_once):
    """Run {name: function} with `at_once` going together, saying how each went. Returns the names that failed."""
    bad, t0 = [], time.time()
    with concurrent.futures.ThreadPoolExecutor(at_once) as pool:
        going = {pool.submit(f): n for n, f in jobs.items()}
        for d in concurrent.futures.as_completed(going):
            ok, said = d.result()
            print("%-34s %-7s %4.0fs" % (going[d], "ok" if ok else "FAILED", time.time() - t0), flush=True)
            if not ok:
                bad.append(going[d])
                print("    " + "\n    ".join([x for x in said.strip().splitlines() if x.strip()][-6:]), flush=True)
    return bad


def build(o):
    todo = {n: v for n, v in pick(o).items() if o.force or state(n, v[0], v[2]) != "ready"}
    if not todo:
        print("nothing to build; everything is up to date")
        return []
    many = max(1, min(o.jobs, len(todo)))
    code = "import sys; from factory import asset; asset.produce(sys.argv[1], sys.argv[2])"
    return side_by_side({n: (lambda n=n, v=v: in_blender(code, v[0], n, threads=max(1, (os.cpu_count() or 4) // many))) for n, v in todo.items()}, many)


def dry(o):
    """Everything the build checks before it bakes, at every detail level. Nothing in the project is written."""
    code = "import sys; from factory import asset; asset.produce(sys.argv[1], sys.argv[2], out=sys.argv[3], only=-1)"
    with tempfile.TemporaryDirectory(prefix="dry-") as out:
        return side_by_side({n: (lambda n=n, v=v: in_blender(code, v[0], n, os.path.join(out, n))) for n, v in pick(o).items()}, max(1, o.jobs))


def rehearse(o):
    """The whole build at an eighth of its texture size, through the gate. Nothing in the project is written."""
    code = "import sys, rehearse; sys.exit(rehearse.main(*sys.argv[1:]))"
    todo, many = pick(o), max(1, o.jobs)

    def one(n, v, folder):
        ok, said = in_blender(code, v[0], n, os.path.join(folder, n), threads=max(1, (os.cpu_count() or 4) // many))
        if "REHEARSED" in said:
            print(said[said.index("REHEARSED") + 10:].rstrip(), flush=True)
        return ok, "the gate turned it back: see above" if "REHEARSED" in said else said
    if o.out:
        return side_by_side({n: (lambda n=n, v=v: one(n, v, o.out)) for n, v in todo.items()}, many)
    with tempfile.TemporaryDirectory(prefix="rehearse-") as out:
        return side_by_side({n: (lambda n=n, v=v: one(n, v, out)) for n, v in todo.items()}, many)


def look(o):
    code = ("import sys, json; from factory import asset, preview; a = json.loads(sys.argv[1]); "
            "m = asset.produce(a['recipe'], a['name'], draft=not a['full'], out=a['out'], only=a['level']) if a['recipe'] else a['made']; preview.look(m, a['png'], a['turn'], a['high'], a['away'], a['lens'], a['when'], a['level'], a['at'])")
    bad = []
    for n, v in pick(o).items():
        out = os.path.join(o.out or tempfile.mkdtemp(prefix="look-"), n)
        os.makedirs(out, exist_ok=True)
        png, made = os.path.join(out, "look_%s_%s.png" % (o.turn, o.level)), os.path.join(out, n + ".asset.json") if not o.finished else naming.files(n, v[2])["record"]
        ask = dict(recipe=None if o.again or o.finished else v[0], made=made, name=n, out=out, png=png, turn=o.turn, high=o.high, away=o.away, lens=o.lens, when=o.when, level=o.level, at=o.at, full=o.full)
        ok, said = in_blender(code, json.dumps(ask))
        print(png if ok else "%s FAILED\n%s" % (n, "\n".join(said.strip().splitlines()[-8:])))
        bad += [] if ok else [n]
    return bad


def check(o):
    """Our own rules, then the Khronos validator on every exported file."""
    import check_asset as gate
    bad, paths = [], []
    for n, v in pick(o).items():
        at = naming.files(n, v[2])
        if state(n, v[0], v[2]) != "ready":
            print("%s: %s; build it first" % (n, state(n, v[0], v[2])))
            bad.append(n)
        if not os.path.exists(at["record"]):
            continue
        r = gate.check_asset(at["record"])
        print(r.text())
        bad += [n] if r.failed else []
        paths += [os.path.join(at["folder"], f) for f in sorted(os.listdir(at["folder"])) if f.endswith(".glb")]
    if paths:
        p = subprocess.run(["node", os.path.join(HERE, "validate_glb.mjs"), *paths], capture_output=True, text=True, cwd=ROOT)
        print(p.stdout.strip() or p.stderr.strip()[-600:])
        bad += ["glTF validator"] if p.returncode else []
    return sorted(set(bad))


def preview(o):
    code = "import sys; from factory import preview; preview.sheet(sys.argv[1], sys.argv[2])"
    jobs = {}
    for n, v in pick(o).items():
        at = naming.files(n, v[2])
        if not o.names and not o.force and os.path.exists(at["preview"]) and os.path.getmtime(at["preview"]) >= os.path.getmtime(at["record"]):
            continue
        os.makedirs(os.path.dirname(at["preview"]), exist_ok=True)
        jobs[n + " sheet"] = lambda at=at: in_blender(code, at["record"], at["preview"], threads=max(1, (os.cpu_count() or 4) // max(1, o.jobs)))
    return side_by_side(jobs, max(1, o.jobs)) if jobs else []


def index(o=None):
    """The catalogue: everything the game needs to load an asset by its id, and nothing it does not."""
    rules, rows = naming.STANDARD["rules"], []
    for n, (path, recipe, cat) in sorted(assets().items()):
        at = naming.files(n, cat)
        if not os.path.exists(at["record"]):
            continue
        with open(at["record"]) as f:
            r = json.load(f)
        levels, big = len(naming.STANDARD["classes"][r["class"]]["lod_tris"]), max(r["size_m"])
        rows.append({"id": n, "category": cat, "class": r["class"], "folder": "%s/%s" % (cat, n), "lods": ["%s.lod%d.glb" % (n, i) for i in range(levels)], "collision": n + ".col.glb",
                     "size_m": r["size_m"], "origin": r["origin"], "switch_m": [round(m * max(1, big / 4), 1) for m in rules["lod_switch_m"][:levels - 1]], "hide_m": round(big * rules["hide_at_sizes"])})
        for extra in ("joints", "paint"):                    # moving parts, and the colour the paint was baked in
            if extra in r:
                rows[-1][extra] = r[extra]
    where = os.path.join(ROOT, "assets/exports/index.json")
    with open(where, "w") as f:
        json.dump({"about": "Written by tools/art/make.py index. The game loads assets by id from this list.", "assets": rows}, f, indent=1)
        f.write("\n")
    print("%d assets in %s" % (len(rows), os.path.relpath(where, ROOT)))
    return []


def new(o):
    if len(o.names) != 2:
        sys.exit("use: make.py new <category> <name> [--class prop]")
    category, name = o.names
    wrong = naming.faults(name)
    if wrong:
        sys.exit("; ".join(wrong))
    if o.cls not in naming.STANDARD["classes"]:
        sys.exit("no class '%s'; use one of %s" % (o.cls, ", ".join(naming.STANDARD["classes"])))
    path = naming.files(name, category)["recipe"]
    if os.path.exists(path):
        sys.exit("already there: " + path)
    os.makedirs(os.path.dirname(path))
    with open(path, "w") as f:
        f.write(TEMPLATE.format(name=name, cls=o.cls, title=name.replace("_", " ").capitalize()))
    print(os.path.relpath(path, ROOT))
    return []


def listing(o):
    for n, v in pick(o).items():
        print("%-34s %-15s %s" % (n, v[2], state(n, v[0], v[2])))
    return []


def everything(o):
    bad = build(o)
    return bad or check(o) or preview(o) or index()


def main(argv=None):
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    a.add_argument("command", choices=["list", "new", "look", "dry", "rehearse", "build", "check", "preview", "index", "all"])
    a.add_argument("names", nargs="*")
    a.add_argument("--category", choices=list(naming.CATEGORIES))
    a.add_argument("--all", action="store_true", help="everything; the same as giving no names")
    a.add_argument("--force", action="store_true", help="build even what is up to date")
    a.add_argument("-j", "--jobs", type=int, default=2, help="how many Blenders at once")
    a.add_argument("--class", dest="cls", default="prop", help="budget class for new")
    for k, d in (("turn", 30), ("high", 1.6), ("away", 2.6), ("lens", 50)):
        a.add_argument("--" + k, type=float, default=d, help="camera for look")
    a.add_argument("--at", type=float, nargs=3, help="point to look at, in metres")
    a.add_argument("--when", default="07:00", choices=["07:00", "12:00", "sunset", "night"])
    a.add_argument("--level", type=int, default=0)
    a.add_argument("--out", help="folder for look and rehearse; what they make stays there")
    a.add_argument("--full", action="store_true", help="look: bake at full size, slower and sharp")
    a.add_argument("--again", action="store_true", help="look: photograph the last rough build in --out without building")
    a.add_argument("--finished", action="store_true", help="look: photograph the finished export")
    o = a.parse_intermixed_args(argv)
    if o.command in ("build", "look", "dry", "rehearse") and not (o.names or o.category or o.all):
        a.error("name some assets, or use --category or --all")
    bad = {"list": listing, "new": new, "look": look, "dry": dry, "rehearse": rehearse, "build": build, "check": check, "preview": preview, "index": index, "all": everything}[o.command](o)
    if bad:
        print("\nNOT DONE: " + ", ".join(bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
