"""Where edges traced on photographs lie on a car's body: the numbers a recipe's lines are written in.

    .venv-art/bin/python tools/art/measure/trace.py design/art/measured/<car>.json RECIPE.py [--name door_front] [--snap 5 --photos FOLDER]

`traces` in the measurements holds them, as {line: {photo: [[u, v], ...]}}. Each place is a sight line from that photograph's camera; where it meets the recipe's hull is where
the edge is on the real car, if the hull is right there. Every photograph's answer is printed beside the others', so a hull that is wrong shows up as photographs that disagree.
Places come out as the kit wants them: S (y, z) on a side, F (x, z) on a nose, B (x, z) on a tail, T (x, y) on a top, by which way the body faces there.
"""
import argparse
import importlib.util
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
import sight as eye                                          # noqa: E402


def strike(hull, line, far=40.0):
    """Where a sight line first meets a hull, or None. The car is the same both sides."""
    a, w = line
    out = lambda p: hull._out(np.abs(p[:, 0]), p[:, 1], p[:, 2])
    t = np.arange(0.5, far, .02)
    p = a + w * t[:, None]
    box = (p[:, 1] > hull.start - .1) & (p[:, 1] < hull.end + .1) & (p[:, 2] > hull.low) & (p[:, 2] < hull.high) & (np.abs(p[:, 0]) < 1.3)
    if not box.any():
        return None
    got = np.full(len(t), 9.0)
    got[box] = out(p[box])
    i = int(np.argmax(got <= 0))
    if got[i] > 0:                                           # it only passes close by: an outline against the sky
        i = int(np.argmin(got))
        return (p[i], float(got[i])) if got[i] < .05 else None
    lo, hi = t[max(0, i - 1)], t[i]
    for _ in range(24):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if out((a + w * m)[None])[0] > 0 else (lo, m)
    return a + w * hi, 0.0


def faces(hull, p, e=.004):
    """Which way the body faces there."""
    q = np.array([np.abs(p[0]), p[1], p[2]])
    step = np.eye(3) * e
    f = lambda r: float(hull._out(np.array([abs(r[0])]), np.array([r[1]]), np.array([r[2]]))[0])
    n = np.array([f(q + d) - f(q - d) for d in step])
    return n / (np.linalg.norm(n) + 1e-12)


def place(hull, p, kind=None):
    """(kind, a, b): the place in the chart that faces it most squarely."""
    n = faces(hull, p)
    kind = kind or ("T" if n[2] > .72 else "S" if abs(n[0]) >= abs(n[1]) else "F" if n[1] < 0 else "B")
    x, y, z = abs(p[0]), p[1], p[2]
    return (kind, *{"S": (y, z), "F": (x, z), "B": (x, z), "T": (x, y)}[kind])


def load(path):
    """A recipe's hull, without building the car."""
    sys.path[:0] = [os.path.dirname(os.path.abspath(path))]
    spec = importlib.util.spec_from_file_location("recipe", path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m.HULL


def main(argv=None):
    ask = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ask.add_argument("car")
    ask.add_argument("recipe")
    ask.add_argument("--name", nargs="*")
    ask.add_argument("--kind", choices="SFBT")
    ask.add_argument("--snap", type=float, default=0)
    ask.add_argument("--photos")
    o = ask.parse_args(argv)
    with open(o.car) as f:
        data = json.load(f)
    with open(o.car.replace(".json", ".solved.json")) as f:
        cams = json.load(f)["cameras"]
    hull, pictures = load(o.recipe), {}
    for name, seen in data.get("traces", {}).items():
        if o.name and name not in o.name:
            continue
        print(name)
        for key, run in seen.items():
            *far, photo = key.split(":")
            if o.snap:
                import pick
                from PIL import Image
                if photo not in pictures:
                    pictures[photo] = np.asarray(Image.open(os.path.join(o.photos, photo + ".jpg")).convert("RGB"), float)
                run = pick.snap(pictures[photo], run, o.snap)[0]
            right = data["photos"][photo]["near"] == "right"
            got = []
            for u, v in run:
                hit = strike(hull, eye.sight(cams[photo], u, v, across=right != bool(far)))
                if hit is None:
                    got.append("miss")
                    continue
                k, a, b = place(hull, hit[0], o.kind)
                got.append("%s(%.3f, %.3f)%s" % (k, a, b, "~" if hit[1] else ""))
            print("  %-10s %s" % (key, ", ".join(got)))


if __name__ == "__main__":
    main()
