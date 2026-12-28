"""Measure one more point on a car whose photographs photofit.py has already solved.

    python3 tools/art/measure/sight.py design/art/measured/gq-wagon.json st2:804,982 dx2:838,1145      the point two picks agree on, and how far apart their sight lines pass
    python3 tools/art/measure/sight.py design/art/measured/gq-wagon.json st2:736,1016 y=2.51           one pick, on a known plane (x=, y= or z=)
    python3 tools/art/measure/sight.py design/art/measured/gq-wagon.json .628,2.466,.443               the other way: where a point falls in every photograph, in pixels

Write far:st2:307,829 for a pick on the side of the car facing away. Both sides count as the car's left, as in photofit.py.
`--rake .0155` answers in the axes of a body that is built level and tipped nose-down at the end, by that much a metre.
"""
import argparse
import json

import numpy as np
import photofit


def sight(cam, u, v, across=False):
    """The line through one pixel: (where the camera stands, which way it looks). `across` flips it to the other side of the car."""
    cam = np.asarray(cam, float)
    n = np.array([(u - cam[7]) / np.exp(cam[6]), (v - cam[8]) / np.exp(cam[6])])
    bent = n.copy()
    for _ in range(30):                                      # take the lens's bend out again
        n = bent / (1 + cam[9] * (n ** 2).sum())
    way = np.r_[n, 1.0] @ photofit.turn(cam[:3])
    flip = np.array([-1.0 if across else 1.0, 1, 1])
    return cam[3:6] * flip, way / np.linalg.norm(way) * flip


def meet(lines):
    """The point nearest to several sight lines, and how far it misses each by."""
    keep = [np.eye(3) - np.outer(w, w) for _, w in lines]
    p = np.linalg.solve(sum(keep), sum(k @ a for k, (a, _) in zip(keep, lines)))
    return p, [float(np.linalg.norm(k @ (p - a))) for k, (a, _) in zip(keep, lines)]


def cut(line, axis, value, rake=0.0):
    """Where a sight line crosses the plane x, y or z = value of the level body."""
    a, w = (np.array([q[0], q[1], q[2] - rake * q[1]]) for q in line)
    i = photofit.AXES[axis]
    return a + w * (value - a[i]) / w[i]


def main(argv=None):
    ask = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ask.add_argument("car", help="the measurements, solved with --save")
    ask.add_argument("what", nargs="+", help="photo:u,v picks and x=, y= or z= planes, or x,y,z points")
    ask.add_argument("--rake", type=float, default=0.0)
    o = ask.parse_args(argv)
    with open(o.car) as f:
        photos = json.load(f)["photos"]
    with open(o.car.replace(".json", ".solved.json")) as f:
        cams = json.load(f)["cameras"]
    right = {n: p["near"] == "right" for n, p in photos.items()}
    lines, planes = [], []
    for q in o.what:
        if "=" in q:
            planes.append((q[0], float(q[2:])))
        elif ":" in q:
            *far, n, uv = q.split(":")
            lines.append((q, sight(cams[n], *map(float, uv.split(",")), across=right[n] != bool(far))))
        else:
            x, y, z = map(float, q.split(","))
            print(q, {n: photofit.project(np.asarray(c), [(-x if right[n] else x, y, z + o.rake * y)])[0].round().astype(int).tolist() for n, c in cams.items()})
    for q, line in lines if planes else ():
        for axis, value in planes:
            print("%-22s %s=%-6g  x %.4f  y %.4f  z %.4f" % (q, axis, value, *cut(line, axis, value, o.rake)))
    if len(lines) > 1 and not planes:
        p, miss = meet([line for _, line in lines])
        print("x %.4f  y %.4f  z %.4f   misses by %s mm" % (p[0], p[1], p[2] - o.rake * p[1], ", ".join("%.1f" % (1000 * m) for m in miss)))


if __name__ == "__main__":
    main()
