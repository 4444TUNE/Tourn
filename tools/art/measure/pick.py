"""Look closely at part of a photograph and read places off it.

    python3 tools/art/measure/pick.py PHOTO OUT.png 400,300,900,700 [--wide 1400] [--every 50] [--marks 512,410 530,455]
        that part enlarged, with a ruler in the photograph's own pixels round it and lines across it; --marks puts a small cross at each place
    python3 tools/art/measure/pick.py PHOTO --snap 6 512,410 530,455 560,498
        each place along a line moved square across it, up to that many pixels, to where the picture changes most: the edge the line was meant for

The photograph is never written back, and what comes out is for looking at, not for keeping in the project.
"""
import argparse

import numpy as np
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = 120_000_000


def crop(photo, box, wide=1400, every=50, marks=()):
    """An enlarged part of the photograph with its ruler."""
    x0, y0, x1, y1 = box
    k = wide / (x1 - x0)
    part = photo.crop(tuple(map(int, box))).resize((wide, int((y1 - y0) * k)), Image.LANCZOS)
    out = Image.new("RGB", (part.width + 40, part.height + 18), "#111")
    out.paste(part, (40, 18))
    d = ImageDraw.Draw(out, "RGBA")
    for axis, lo, hi in ((0, x0, x1), (1, y0, y1)):
        for q in range(int(-(-lo // every) * every), int(hi), every):
            p = (q + .5 - lo) * k
            if axis == 0:
                d.line([(40 + p, 14), (40 + p, out.height)], fill=(255, 255, 0, 70))
                d.text((40 + p - 9, 2), str(q), fill="#ff0")
            else:
                d.line([(36, 18 + p), (out.width, 18 + p)], fill=(255, 255, 0, 70))
                d.text((4, 18 + p - 5), str(q), fill="#ff0")
    for i, (u, v) in enumerate(marks):
        p, q = 40 + (u + .5 - x0) * k, 18 + (v + .5 - y0) * k
        d.line([(p - 7, q), (p + 7, q)], fill=(255, 0, 80, 255))
        d.line([(p, q - 7), (p, q + 7)], fill=(255, 0, 80, 255))
        d.text((p + 5, q + 3), str(i), fill="#0ff")
    return out


def read(a, u, v):
    """Brightness between the pixels."""
    u, v = np.clip(u, 0, a.shape[1] - 1.001), np.clip(v, 0, a.shape[0] - 1.001)
    i, j = u.astype(int), v.astype(int)
    s, t = (u - i)[..., None], (v - j)[..., None]
    return (a[j, i] * (1 - s) + a[j, i + 1] * s) * (1 - t) + (a[j + 1, i] * (1 - s) + a[j + 1, i + 1] * s) * t


def snap(a, run, reach=6.0, blur=3.0):
    """Every place of a run moved square across it to the steepest change of colour within `reach`. A little way off is preferred to far off. Gives (places, how steep)."""
    run = np.asarray(run, float)
    go = np.gradient(run, axis=0) if len(run) > 1 else np.array([[1.0, 0.0]])
    go /= np.linalg.norm(go, axis=1, keepdims=True)
    out = np.c_[-go[:, 1], go[:, 0]]
    step = np.arange(-reach - 2, reach + 2.01, .25)
    along = np.linspace(-blur, blur, 7)
    p = run[:, None, None] + out[:, None, None] * step[None, :, None, None] + go[:, None, None] * along[None, None, :, None]
    line = read(a, p[..., 0], p[..., 1]).mean(2)             # (place, step, colour), evened out along the edge
    k = np.array([-1, -1, -1, 0, 1, 1, 1.0])
    steep = np.sqrt(sum(np.array([np.convolve(line[i, :, c], k[::-1], "same") for i in range(len(run))]) ** 2 for c in range(a.shape[2])))
    steep[:, :6] = steep[:, -6:] = 0
    score = steep * np.exp(-(step / reach) ** 2 * .7) * (np.abs(step) <= reach)
    best = score.argmax(1)
    return run + out * step[best][:, None], steep[np.arange(len(run)), best]


def main(argv=None):
    ask = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ask.add_argument("photo")
    ask.add_argument("rest", nargs="*")
    ask.add_argument("--snap", type=float)
    ask.add_argument("--wide", type=int, default=1400)
    ask.add_argument("--every", type=int, default=50)
    ask.add_argument("--marks", nargs="*", default=[])
    o = ask.parse_args(argv)
    photo = Image.open(o.photo).convert("RGB")
    spot = lambda q: tuple(map(float, q.split(",")))
    if o.snap:
        got, steep = snap(np.asarray(photo, float), [spot(q) for q in o.rest], o.snap)
        for p, s in zip(got, steep):
            print("%.1f,%.1f   steepness %.0f" % (*p, s))
        return
    crop(photo, spot(o.rest[1]), o.wide, o.every, [spot(q) for q in o.marks]).save(o.rest[0])


if __name__ == "__main__":
    main()
