"""The shape of a car from its measurements: how wide it is at every height, its line along the middle, its nose and its tail.

A car is what is left where four pressings meet: the side, the top (bonnet, windscreen, roof, boot in one line), the front and the back. Each is measured as it is
seen square on, which is how photographs give it. Where two meet, the corner is rounded. Axes as everywhere: x to the car's left, y backwards, z up; the middle of the
wheelbase, on the ground, is zero.

Panels are cut from it in charts, flat maps of the surface:
    wrap    the whole left side and round both ends. On the flat of the side u is y and v is z; past the corners u carries on round to the middle of the nose or the tail,
            past the shoulder v carries on over the top. It goes on past the middle, mirrored, so a bumper is one piece
    top     looked at from above: (x, y)        front  from in front: (x, z)        back  from behind: (-x, z)
"""
import math

import numpy as np


def curve(points):
    """A smooth line through (x, y) points that never overshoots them, for whole arrays at once. None between two points makes a sharp corner at the one before it. Flat past both ends."""
    runs, run = [], []
    for p in points:
        if p is None:
            runs.append(run)
            run = [run[-1]]
        else:
            run.append(p)
    runs.append(run)
    fs = [_smooth(r) for r in runs if len(r) > 1]
    if len(fs) == 1:
        return fs[0][0]
    ends = [hi for _, _, hi in fs]

    def f(at):
        at = np.asarray(at, float)
        out = fs[-1][0](at)
        for (g, _, _), hi in zip(fs[-2::-1], ends[-2::-1]):
            out = np.where(at <= hi, g(at), out)
        return out
    return f


def _smooth(points):
    x, y = np.array([p[0] for p in points], float), np.array([p[1] for p in points], float)
    if np.any(np.diff(x) <= 0):
        raise ValueError("points must go up: %s" % [p for p, d in zip(points, np.diff(x)) if d <= 0])
    h, d = np.diff(x), np.diff(y) / np.diff(x)
    m = np.empty(len(x))
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        m[i] = 0 if d[i - 1] * d[i] <= 0 else 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i])

    def f(at):
        at = np.clip(np.asarray(at, float), x[0], x[-1])
        i = np.clip(np.searchsorted(x, at, "right") - 1, 0, len(h) - 1)
        t = (at - x[i]) / h[i]
        return (2 * t**3 - 3 * t**2 + 1) * y[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i] + (3 * t**2 - 2 * t**3) * y[i + 1] + (t**3 - t**2) * h[i] * m[i + 1]
    return f, x[0], x[-1]


def ease(lo, hi, x):
    t = np.clip((np.asarray(x, float) - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


class Field:
    """Numbers on an even grid, read anywhere between its points. Grids of (x, y, z) work too."""

    def __init__(self, a, b, values):
        self.a0, self.da, self.na, self.b0, self.db, self.nb = a[0], a[1] - a[0], len(a), b[0], b[1] - b[0], len(b)
        self.v = np.asarray(values, float)

    def near(self, a, b):
        p, q = np.clip((a - self.a0) / self.da, 0, self.na - 1.0001), np.clip((b - self.b0) / self.db, 0, self.nb - 1.0001)
        i, j = p.astype(int), q.astype(int)
        s, t, v = p - i, q - j, self.v
        return (v[i, j] * (1 - t) + v[i, j + 1] * t) * (1 - s) + (v[i + 1, j] * (1 - t) + v[i + 1, j + 1] * t) * s

    def at(self, a, b):
        """One point, smoothly."""
        p, q = min(max((a - self.a0) / self.da, 0), self.na - 1.0001), min(max((b - self.b0) / self.db, 0), self.nb - 1.0001)
        i, j = int(p), int(q)
        w, z = _weights(p - i), _weights(q - j)
        rows = [min(max(i + k, 0), self.na - 1) for k in (-1, 0, 1, 2)]
        cols = [min(max(j + k, 0), self.nb - 1) for k in (-1, 0, 1, 2)]
        return np.einsum("i,j,ij...->...", w, z, self.v[np.ix_(rows, cols)])


def _weights(t):
    """A cubic B-spline's, over a grid that is fine enough not to need its points hit exactly: even curvature, so paint reflects cleanly."""
    return np.array([(1 - t)**3, 3 * t**3 - 6 * t**2 + 4, -3 * t**3 + 3 * t**2 + 3 * t + 1, t**3]) / 6


def _round(a, b, r):
    """Where two faces meet, with the corner rounded to r. Both are distances outside a face."""
    p, q = a + r, b + r
    return np.where((p > 0) & (q > 0), np.hypot(np.maximum(p, 0), np.maximum(q, 0)) - r, np.maximum(a, b))


def _blur(v, n):
    """Even out a run of numbers over n neighbours each way."""
    k = np.exp(-np.linspace(-2, 2, 2 * n + 1)**2)
    return np.convolve(np.pad(v, n, mode="edge"), k / k.sum(), "valid")


class Hull:
    """
    sides    [(y, [(z, half width), ...]), ...]: sections from the sill to the roof at a few places along the car
    line     [(y, z), ...] along the middle from the nose over the bonnet, screen, roof and boot to the tail. None after a point makes it a corner
    crown    [(y, drop), ...]: how much lower the top is 0.7 m out from the middle; power says how it gets there
    nose     [(z, y), ...] up the middle of the front; nose_bow [(z, how much further back it is 0.7 m out), ...]
    tail     the same for the back (tail_bow: how much further forward)
    corners  rounding: {"front": [(z, r)], "back": [(z, r)], "side": [(y, r)], "nose": r, "tail": r}
    more     functions that add to the side: f(y, z) gives metres outwards, for whole arrays. more_top the same for the top: f(x, y)
    """
    STEP = .0125

    def __init__(self, sides, line, crown, nose, nose_bow, tail, tail_bow, corners, power=2.2, bow_power=2.4, more=(), more_top=(), core=.6, low=.12):
        ys = np.arange(min(p[1] for p in nose) - .1, max(p[1] for p in tail) + .1, .01)
        zs = np.arange(low - .05, max(p[1] for p in line if p) + .15, .01)
        xs = np.arange(0, max(x for _, s in sides for _, x in s) + .2, .01)
        at = [y for y, _ in sides]
        columns = np.array([curve(s)(zs) for _, s in sides])
        S = np.array([curve(list(zip(at, c)))(ys) for c in columns.T]).T if len(at) > 1 else np.repeat(columns, len(ys), 0)
        Y, Z = np.meshgrid(ys, zs, indexing="ij")
        for f in more:
            S = S + f(Y, Z)
        self.pressed = [run for f in more for run in getattr(f, "lines", ())]      # what a side is folded along, as (y, z): a panel cut from it needs points there, or the fold comes out in lumps
        self.S = Field(ys, zs, S)
        X, Y = np.meshgrid(xs, ys, indexing="ij")
        T = curve(line)(ys)[None, :] - curve(crown)(ys)[None, :] * (X / .7)**power
        for f in more_top:
            T = T + f(X, Y)
        self.pressed_top = [[(s * x, y) for x, y in run] for f in more_top for run in getattr(f, "lines", ()) for s in (1, -1)]      # the same for a bonnet, as (x, y)
        gy = np.gradient(T, .01, axis=1)
        self.T, self.Tn = Field(xs, ys, T), Field(xs, ys, 1 / np.sqrt(1 + gy**2))
        X, Z = np.meshgrid(xs, zs, indexing="ij")
        self.F = Field(xs, zs, curve(nose)(zs)[None, :] + curve(nose_bow)(zs)[None, :] * (X / .7)**bow_power)
        self.R = Field(xs, zs, curve(tail)(zs)[None, :] - curve(tail_bow)(zs)[None, :] * (X / .7)**bow_power)
        self.Fn, self.Rn = (Field(xs, zs, 1 / np.sqrt(1 + np.gradient(f.v, .01, axis=1)**2)) for f in (self.F, self.R))
        self.r = {k: curve(v) if isinstance(v, (list, tuple)) else (lambda q, v=v: np.full(np.shape(q), float(v))) for k, v in {"front": .15, "back": .12, "side": .08, "nose": .05, "tail": .04, **corners}.items()}
        self.low, self.high, self.start, self.end = low, zs[-1], min(p[1] for p in nose), max(p[1] for p in tail)
        self._charts(core, xs)

    # --- inside or outside ----------------------------------------------------------------------------------------------------------------------------------------
    def _walls(self, x, y, z):
        s, f, b = x - self.S.near(y, z), (self.F.near(x, z) - y) * self.Fn.near(x, z), (y - self.R.near(x, z)) * self.Rn.near(x, z)
        return _round(_round(s, f, self.r["front"](z)), b, self.r["back"](z)), s, f, b

    def _out(self, x, y, z, roofless=False):
        """How far outside the car a point is (x from the middle), roughly in metres."""
        g, s, f, b = self._walls(x, y, z)
        if roofless:
            return g
        front, back = ease(-.05, .05, f - s), ease(-.05, .05, b - s)
        r = (self.r["side"](y) * (1 - front) + self.r["nose"](z) * front) * (1 - back) + self.r["tail"](z) * back
        return _round(g, (z - self.T.near(x, y)) * self.Tn.near(x, y), r)

    def _reach(self, o, d, far, roofless=False, near=0.0):
        """How far along each ray the surface is, if it starts inside at `near`."""
        lo, hi = np.full(o.shape[:-1], float(near)), np.full(o.shape[:-1], float(far))
        for _ in range(22):
            m = (lo + hi) / 2
            p = o + d * m[..., None]
            out = self._out(np.abs(p[..., 0]), p[..., 1], p[..., 2], roofless) > 0
            lo, hi = np.where(out, lo, m), np.where(out, m, hi)
        return (lo + hi) / 2

    # --- the charts ----------------------------------------------------------------------------------------------------------------------------------------------
    def _charts(self, core, xs):
        wide = float(self.S.v.max())
        self.core = core if isinstance(core, (list, tuple)) else (core, core)   # the corners of the wrap turn about points this far out, front and back
        self.turn = [wide - q for q in self.core]
        core = min(self.core)
        self.front_at, self.back_at = self.start + self.turn[0] + .05, self.end - self.turn[1] - .05
        self.u0 = self.front_at - self.turn[0] * math.pi / 2 - self.core[0]
        self.u1 = self.back_at + self.turn[1] * math.pi / 2 + self.core[1]
        n = int(math.ceil((self.u1 - self.u0) / self.STEP)) + 1
        us = np.linspace(self.u0, self.u1, n)
        base, way = self._plan(us)
        zs = np.arange(self.low, self.high, .01)
        o = np.concatenate([np.repeat(base[:, None], len(zs), 1), np.broadcast_to(zs[None, :, None], (n, len(zs), 1))], 2)
        d = np.concatenate([np.repeat(way[:, None], len(zs), 1), np.zeros((n, len(zs), 1))], 2)
        reach = self._reach(o, d, 1.6, True, -min(core, .5))
        p = o + d * reach[..., None]
        over = self.T.near(np.abs(p[..., 0]), p[..., 1]) < zs[None]
        edge = np.where(over.any(1), zs[np.argmax(over, 1)], self.high)
        self.shoulder_r = .10
        beside = np.pad(edge, 2, mode="edge")                 # the lowest edge close by; the map's two ends are not neighbours
        v0 = _blur(np.minimum.reduce([beside[k:k + n] for k in range(5)]), 4) - .07
        q = np.array([np.interp(v0[i], zs, reach[i]) for i in range(n)]) - self.shoulder_r - .02
        q = _blur(q, 4)
        self.edge, self.v0, self.q = (Field(us, np.array([0., 1.]), np.repeat(a[:, None], 2, 1)) for a in (edge, v0, q))
        arc = self.shoulder_r * math.pi / 2
        # every column has its own shoulder, so the map is kept by height below it and distance over it
        vs = np.arange(self.low, float(np.max(v0)) + arc + 1.3, .01)
        V, V0, Q = np.broadcast_to(vs, (n, len(vs))), v0[:, None], q[:, None]
        psi = np.clip((V - V0) / self.shoulder_r, 0, math.pi / 2)
        start = np.where(V <= V0, -min(core, .5), Q - np.maximum(0, V - V0 - arc))
        o = np.concatenate([base[:, None] + way[:, None] * start[..., None], np.minimum(V, V0)[..., None]], 2)
        d = np.concatenate([way[:, None] * np.cos(psi)[..., None], np.sin(psi)[..., None]], 2)
        self._wrap = Field(us, vs, o + d * self._reach(o, d, 2.2)[..., None])
        ys = np.arange(self.start - .02, self.end + .03, self.STEP)
        x2 = np.arange(-.0375, wide + .02, self.STEP)
        X, Y = np.meshgrid(x2, ys, indexing="ij")
        o = np.stack([X, Y, np.full(X.shape, self.low + .05)], 2)
        self._top = Field(x2, ys, self._reach(o, np.broadcast_to([0., 0., 1.], o.shape), self.high - self.low))
        zs = np.arange(self.low, self.high, self.STEP)
        X, Z = np.meshgrid(x2, zs, indexing="ij")
        Y, Z2 = np.meshgrid(ys, zs, indexing="ij")
        o = np.stack([np.zeros(Y.shape), Y, Z2], 2)
        self._side = Field(ys, zs, self._reach(o, np.broadcast_to([1., 0., 0.], o.shape), wide + .1))
        for name, side, far in (("_front", -1., self.front_at), ("_back", 1., self.back_at)):
            o = np.stack([X, np.full(X.shape, far), Z], 2)
            setattr(self, name, Field(x2, zs, far + side * self._reach(o, np.broadcast_to([0., side, 0.], o.shape), 3.0)))

    def _plan(self, us):
        """For each u, where its ray starts and which way it goes, seen from above."""
        a, b, (t, s), (c, d) = self.front_at, self.back_at, self.turn, self.core
        u = np.asarray(us, float)
        phi = np.clip((a - u) / t, 0, math.pi / 2) - np.clip((u - b) / s, 0, math.pi / 2)
        x = np.where(u < a - t * math.pi / 2, c - (a - t * math.pi / 2 - u), self._middle(u))
        x = np.where(u > b + s * math.pi / 2, d - (u - b - s * math.pi / 2), x)
        y = np.clip(u, a, b)
        return np.stack([x, y], -1), np.stack([np.cos(phi), -np.sin(phi)], -1)

    def _middle(self, y):
        """How far out the side's rays start at y."""
        return self.core[0] + (self.core[1] - self.core[0]) * ease(self.front_at + .5, self.back_at - .5, y)

    def wrap(self, u, v):
        """The left side and round the ends. Past the middle of the nose or tail it carries on along the right side."""
        flip = 1.0
        if u < self.u0:
            u, flip = 2 * self.u0 - u, -1.0
        elif u > self.u1:
            u, flip = 2 * self.u1 - u, -1.0
        x, y, z = self._wrap.at(u, v)
        return x * flip, y, z

    def top(self, x, y):
        return x, y, self.low + .05 + float(self._top.at(abs(x), y))

    def front(self, x, z):
        return x, float(self._front.at(abs(x), z)), z

    def back(self, u, z):
        return -u, float(self._back.at(abs(u), z)), z

    def chart(self, name):
        return getattr(self, name)

    def shoulder(self, a, b, turned=(18, 42, 68)):
        """Where the side has turned this many degrees over into the top, from u = a to b: runs on the wrap for a panel to bend along."""
        f, at = self._wrap, np.array(turned, float)
        us, vs = f.a0 + f.da * np.arange(f.na), f.b0 + f.db * np.arange(f.nb)
        i = np.flatnonzero((us >= a) & (us <= b))
        way = self._plan(us[i])[1]
        d = np.diff(f.v[i], axis=1)
        lean = np.degrees(np.arctan2(-(d[..., 0] * way[:, None, 0] + d[..., 1] * way[:, None, 1]), d[..., 2]))
        runs = []
        for t in at:
            v = []
            for k, row in zip(i, lean):
                start = int((float(self.v0.at(us[k], 0)) - .03 - f.b0) / f.db)
                past = np.flatnonzero(row[start:] >= t)
                v.append(vs[start + past[0]] if len(past) else np.nan)
            v = np.array(v)
            if np.isnan(v).any():
                continue
            v = _blur(v, 6)
            runs.append([(float(us[k]), float(q)) for k, q in zip(i[::4], v[::4])])
        return runs

    def side(self, y, z):
        """The side as seen square on, corners and all."""
        return float(self._side.at(y, z)), y, z

    # --- where something seen in a photograph is on the wrap ------------------------------------------------------------------------------------------------------
    def find(self, x, y, z, end=False):
        """(u, v) of a place on the left half. end: it is on the nose, tail, or the part of the top the wrap reaches from them, and not from the side."""
        a, b = self.front_at, self.back_at
        front = y < (a + b) / 2
        t, c = (self.turn[0 if front else 1], self.core[0 if front else 1])
        edge, s = (a, 1) if front else (b, -1)
        off = (edge - y) * s                                 # how far past the start of the corner
        if x < c and (end or off > 0):
            u, r = edge - s * (t * math.pi / 2 + c - x), off
        elif off <= 0:
            u, r = y, x - float(self._middle(y))
        else:
            u, r = edge - s * t * math.atan2(off, x - c), math.hypot(off, x - c)
        v0, q = float(self.v0.at(u, 0)), float(self.q.at(u, 0))
        if z <= v0 and r >= q - 1e-9:
            return u, z
        if r >= q:
            return u, v0 + self.shoulder_r * min(math.pi / 2, math.atan2(z - v0, r - q))
        return u, v0 + self.shoulder_r * math.pi / 2 + q - r

    def _half(self, x, uv, front):
        """A place found on the left half, moved to the side of the middle that x is on."""
        return uv if x >= 0 else (2 * (self.u0 if front else self.u1) - uv[0], uv[1])

    def s(self, y, z):
        """A place picked from the side: on the wrap."""
        return self.find(*self.side(y, z))

    def f(self, x, z):
        """A place picked from in front."""
        return self._half(x, self.find(*self.front(abs(x), z), end=True), True)

    def b(self, x, z):
        """A place picked from behind. x is still to the car's left."""
        return self._half(x, self.find(*self.back(-abs(x), z), end=True), False)

    def t(self, x, y, end=False):
        """A place picked from above. end: as a bonnet or boot lid has it, that carries on over from the nose or tail."""
        return self._half(x, self.find(*self.top(abs(x), y), end=end), y < 0)


# --- shapes to add to a side or a top ------------------------------------------------------------------------------------------------------------------------------
def lip(yc, zc, r, profile, low=None, squash=1.0):
    """A wheel arch's edge: `profile` is (distance out from the opening, height off the side). squash under 1 flattens the top of the opening."""
    h = curve(profile)

    def f(y, z):
        d = np.hypot(y - yc, (z - zc) / squash) - r
        d = np.where(z < zc, np.maximum(np.abs(y - yc) - r, d), d)
        out = np.where(d < profile[0][0], profile[0][1], h(d))
        return out * (1 if low is None else ease(low - .03, low + .03, z))
    f.lines = [[(yc + (r + d) * math.cos(math.radians(a)), zc + (r + d) * squash * math.sin(math.radians(a))) for a in range(180, -1, -6)] for d, _ in profile[1:]]
    return f


def fold(points, profile, ends=(.12, .12)):
    """A line pressed along a side: `points` are (y, z) along it, `profile` (height above the line, metres out). It fades in and out over `ends`."""
    line, h, a, b = curve(points), curve(profile), points[0][0], points[-1][0]

    def f(y, z):
        out = h(z - line(y))
        if ends[0]:
            out = out * ease(a, a + ends[0], y)
        if ends[1]:
            out = out * (1 - ease(b - ends[1], b, y))
        return out
    n = max(2, int((b - a) / .06))
    f.lines = [[(a + (b - a) * i / n, float(line(a + (b - a) * i / n)) + d) for i in range(n + 1)] for d, out in profile if abs(d) < .05]
    return f


def ridge(points, profile, ends=(.1, .1)):
    """A line pressed along a bonnet or roof: `points` are (y, x) along it, `profile` (distance outwards from the line, metres up)."""
    line, h, a, b = curve(points), curve(profile), points[0][0], points[-1][0]
    f = lambda x, y: h(x - line(y)) * ease(a, a + ends[0], y) * (1 - ease(b - ends[1], b, y))
    n = max(2, int((b - a) / .08))
    f.lines = [[(float(line(a + (b - a) * i / n)) + d, a + (b - a) * i / n) for i in range(n + 1)] for d, _ in profile if abs(d) < .25]
    return f
