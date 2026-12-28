"""Measure a real car from ordinary photographs.

Give it points picked by hand on several licensed photographs (the same bonnet corner, the same window
corner ...) and a few published sizes. It works out where each camera stood and where every point is, in
metres, by bundle adjustment. Cars are left/right symmetric, so a point seen on the right of one car and on
the left of another counts as the same point; that is what lets two photographs measure depth.

    python3 tools/art/measure/photofit.py design/art/measured/gq-wagon.json

Axes match the vehicle recipes: x to the car's left, y backwards, z up, metres, origin on the ground midway
between the axles. Every answer comes with its own uncertainty, taken from the fit.

File layout (see gq-wagon.json):
  photos.<key>: size [w, h], near ("left" or "right": the side facing the camera), from [x, y, z] (rough
      guess of where the photographer stood), focal (rough, pixels), points {name: [u, v] or [u, v, sigma]}.
      A name starting "far:" is the same point on the side facing away.
  points.<name>: rough guess [x, y, z]; put it on the car's left (x >= 0). "centre" points keep x = 0.
  known: [{point, axis, value, sigma, source}], [{points: [a, b], axis, value, sigma}] for a gap between two.
"""
import json
import sys

import numpy as np

AXES = {"x": 0, "y": 1, "z": 2}
CAMERA = 10  # turn 3, place 3, log focal, centre 2, barrel


def turn(r):
    """Rotation matrix of a rotation vector."""
    a = np.linalg.norm(r)
    if a < 1e-12:
        return np.eye(3)
    k = r / a
    c = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(a) * c + (1 - np.cos(a)) * c @ c


def untwist(m):
    """Rotation vector of a rotation matrix."""
    a = np.arccos(np.clip((np.trace(m) - 1) / 2, -1, 1))
    if a < 1e-9:
        return np.zeros(3)
    return a / (2 * np.sin(a)) * np.array([m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1]])


def aim(place, target):
    """Camera facing a target with the horizon level: rows are right, down, forward."""
    f = np.asarray(target, float) - place
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 0, 1])
    r /= np.linalg.norm(r)
    return np.array([r, np.cross(f, r), f])


def project(cam, xyz):
    """Pixels of points (n, 3) through one camera."""
    q = (np.atleast_2d(xyz) - cam[3:6]) @ turn(cam[:3]).T
    n = q[:, :2] / np.where(np.abs(q[:, 2:]) < 1e-6, 1e-6, q[:, 2:])
    n = n * (1 + cam[9] * (n ** 2).sum(1, keepdims=True))
    return n * np.exp(cam[6]) + cam[7:9]


class Fit:
    """The whole problem: cameras, points, sightings and known sizes."""

    def __init__(self, data, sigma=1.5):
        self.data, self.names = data, list(data["points"])
        self.photos = list(data["photos"])
        self.index = {n: i for i, n in enumerate(self.names)}
        self.xyz = np.array([data["points"][n] for n in self.names], float)
        self.cams, self.sizes = [], []
        for key in self.photos:
            p = data["photos"][key]
            w, h = p["size"]
            place = np.array(p["from"], float)
            m = aim(place, p.get("at", [0, 0, 0.9]))
            self.cams.append(np.r_[untwist(m), place, np.log(p["focal"]), w / 2, h / 2, 0.0])
            self.sizes.append((w, h))
        self.cams = np.array(self.cams)
        self.seen = []  # photo, point, mirrored?, u, v, sigma
        for c, key in enumerate(self.photos):
            p = data["photos"][key]
            for name, uv in p["points"].items():
                far = name.startswith("far:")
                bare = name[4:] if far else name
                right = (p["near"] == "right") != far
                self.seen.append((c, self.index[bare], -1.0 if right else 1.0, uv[0], uv[1], uv[2] if len(uv) > 2 else sigma))
        self.c = np.array([s[0] for s in self.seen])
        self.p = np.array([s[1] for s in self.seen])
        self.side = np.array([s[2] for s in self.seen])
        self.uv = np.array([s[3:5] for s in self.seen], float)
        self.sig = np.array([s[5] for s in self.seen], float)
        self.flat = np.array([n in data.get("centre", []) for n in self.names])
        self.keep = np.ones(len(self.seen), bool)

    def look(self, cams, xyz):
        """Predicted pixels of every sighting."""
        world = xyz[self.p] * np.c_[self.side, np.ones(len(self.p)), np.ones(len(self.p))]
        out = np.empty((len(self.p), 2))
        for c in range(len(cams)):
            m = self.c == c
            out[m] = project(cams[c], world[m])
        return out

    def rest(self, cams, xyz):
        """Everything that is not a sighting: known sizes, sane cameras, weak pull to the first guess."""
        r = []
        for k in self.data.get("known", []):
            a = AXES[k["axis"]]
            if "points" in k:
                i, j = (self.index[n] for n in k["points"])
                r.append((xyz[j, a] - xyz[i, a] - k["value"]) / k["sigma"])
            else:
                r.append((xyz[self.index[k["point"]], a] - k["value"]) / k["sigma"])
        for c, (w, h) in enumerate(self.sizes):
            loose = self.data["photos"][self.photos[c]].get("cropped", 0.03)
            r += [(cams[c, 7] - w / 2) / (loose * w), (cams[c, 8] - h / 2) / (loose * w), cams[c, 9] / 0.03]
        start = np.array([self.data["points"][n] for n in self.names], float)
        r += list(((xyz - start) / 0.5).ravel())
        r += list(xyz[self.flat, 0] / 1e-3)
        return np.array(r)

    def residual(self, v):
        cams, xyz = self.split(v)
        e = (self.look(cams, xyz) - self.uv) / self.sig[:, None]
        n = np.linalg.norm(e, axis=1)
        w = np.where(n > 2.5, np.sqrt(np.maximum(2 * 2.5 * n - 2.5 ** 2, 0)) / np.maximum(n, 1e-9), 1.0) * self.keep  # Huber
        return np.r_[(e * w[:, None]).ravel(), self.rest(cams, xyz)]

    def split(self, v):
        k = len(self.cams) * CAMERA
        return v[:k].reshape(-1, CAMERA), v[k:].reshape(-1, 3)

    def slope(self, v, r):
        """How every residual moves with every unknown. A sighting depends on one camera and one point, so all
        cameras (or all points) can be nudged at once; the rest is close enough to linear to do once."""
        cams, xyz = self.split(v)
        e = (self.look(cams, xyz) - self.uv) / self.sig[:, None]
        n = np.linalg.norm(e, axis=1)
        w = np.where(n > 2.5, np.sqrt(np.maximum(2 * 2.5 * n - 2.5 ** 2, 0)) / np.maximum(n, 1e-9), 1.0) * self.keep
        base, m, k = self.look(cams, xyz), len(self.p), cams.size
        j = np.zeros((len(r), len(v)))
        rows = np.arange(m)
        for a in range(CAMERA):
            d = 1e-6 * np.maximum(1, np.abs(cams[:, a]))
            c = cams.copy()
            c[:, a] += d
            g = (self.look(c, xyz) - base) / d[self.c][:, None] * (w / self.sig)[:, None]
            j[2 * rows, self.c * CAMERA + a], j[2 * rows + 1, self.c * CAMERA + a] = g[:, 0], g[:, 1]
        for a in range(3):
            q = xyz.copy()
            q[:, a] += 1e-6
            g = (self.look(cams, q) - base) / 1e-6 * (w / self.sig)[:, None]
            j[2 * rows, k + self.p * 3 + a], j[2 * rows + 1, k + self.p * 3 + a] = g[:, 0], g[:, 1]
        if not hasattr(self, "fixed"):
            start = self.rest(cams, xyz)
            self.fixed = np.zeros((len(start), len(v)))
            for i in range(len(v)):
                u = v.copy()
                u[i] += 1e-3
                self.fixed[:, i] = (self.rest(*self.split(u)) - start) / 1e-3
        j[2 * m:] = self.fixed
        return j

    def solve(self, rounds=80, only_cameras=False):
        """Levenberg-Marquardt. Cameras alone first, then everything together."""
        v = np.r_[self.cams.ravel(), self.xyz.ravel()]
        free = np.arange(len(v)) < self.cams.size if only_cameras else np.ones(len(v), bool)
        damp, r = 1e-2, self.residual(v)
        for _ in range(rounds):
            j = self.slope(v, r)[:, free]
            a, g = j.T @ j, j.T @ r
            better = False
            for _ in range(12):
                step = np.linalg.solve(a + damp * np.diag(np.diag(a) + 1e-9), -g)
                w = v.copy()
                w[free] += step
                q = self.residual(w)
                if q @ q < r @ r:
                    better, gain = True, 1 - (q @ q) / (r @ r)
                    v, r, damp = w, q, max(damp / 5, 1e-9)
                    break
                damp *= 4
            if not better or gain < 1e-7:
                break
        self.cams, self.xyz = (np.array(a) for a in self.split(v))
        if not only_cameras:
            j = self.slope(v, r)
            cov = np.linalg.pinv(j.T @ j)
            k = self.cams.size
            self.spread = np.sqrt(np.maximum(np.diag(cov)[k:], 0)).reshape(-1, 3)
        return self

    def errors(self):
        """How far each prediction lands from its pick, in pixels."""
        return np.linalg.norm(self.look(self.cams, self.xyz) - self.uv, axis=1)


def fit(data):
    f = Fit(data)
    f.solve(60, only_cameras=True)
    f.solve(120)
    return f


def main():
    path = sys.argv[1]
    data = json.load(open(path))
    f = fit(data)
    e = f.errors()
    for c, key in enumerate(f.photos):
        m = f.c == c
        x = f.cams[c]
        print(f"{key}: {m.sum()} points, middle error {np.median(e[m]):.1f} px, worst {e[m].max():.1f}; camera at {np.round(x[3:6], 2)}, focal {np.exp(x[6]):.0f}, centre {np.round(x[7:9])}, barrel {x[9]:.3f}")
    print("\npoint                    x       y       z      +/- mm (x, y, z)   seen")
    for i, n in enumerate(f.names):
        s = f.spread[i] * 1000
        print(f"{n:20s} {f.xyz[i, 0]:7.3f} {f.xyz[i, 1]:7.3f} {f.xyz[i, 2]:7.3f}   {s[0]:4.0f} {s[1]:4.0f} {s[2]:4.0f}      {(f.p == i).sum()}")
    print("\nworst picks:")
    for k in np.argsort(-e / f.sig)[:14]:
        print(f"  {f.photos[f.c[k]]:5s} {f.names[f.p[k]]:20s} {'far' if (f.side[k] < 0) == (data['photos'][f.photos[f.c[k]]]['near'] == 'left') else '   '} off {e[k]:.1f} px")
    if "--save" in sys.argv:
        out = {"cameras": {k: list(map(float, f.cams[i])) for i, k in enumerate(f.photos)},
               "points": {n: [round(float(a), 4) for a in f.xyz[i]] for i, n in enumerate(f.names)},
               "spread_mm": {n: [round(float(a) * 1000, 1) for a in f.spread[i]] for i, n in enumerate(f.names)}}
        json.dump(out, open(path.replace(".json", ".solved.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
