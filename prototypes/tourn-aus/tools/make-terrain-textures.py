# PROTOTYPE - NOT FOR PRODUCTION
# Turns the ForgeGUI ground photographs into terrain layers the way Terrain3D packs them:
#   <name>_a.webp  albedo RGB      <name>_n.webp  normal X, normal Y, height (no alpha: a browser canvas
#   premultiplies alpha and would wreck colour stored beside it). Roughness is a per-layer number in the shader.
# Steps: centre square crop, seamless tiling (offset blend with a soft noise mask), height from
# luminance (band-passed, so it follows stones and cracks, not lighting gradients), normal from height.
# Usage: python3 tools/make-terrain-textures.py <raw-dir> <out-dir> [size]
import sys, os
import numpy as np
from PIL import Image, ImageFilter

RAW, OUT = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 512
# per layer: roughness (0..1), normal strength, height contrast
LAYERS = {
    'pindan':   (0.92, 2.0, 1.0),
    'rock':     (0.80, 4.0, 1.3),
    'sand':     (0.95, 2.6, 1.0),
    'wetsand':  (0.45, 1.2, 0.7),
    'grass':    (0.90, 2.4, 1.1),
    'mud':      (0.38, 3.0, 1.2),
    'gravel':   (0.88, 3.4, 1.3),
    'creekbed': (0.70, 3.6, 1.4),
}
# optional per-layer levels: target mean colour (0..255 sRGB) and detail gain, for photographs that
# came out over- or under-exposed (the sand one is nearly white with no grain left in it)
LEVELS = {
    'sand': ((196, 180, 152), 2.8),
}

def blur(a, r):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255.0

def seamless(img):
    """Blend the image with itself rolled by half: the rolled copy wraps cleanly at the borders,
    the original has no seam in the middle. A wobbly mask hides where they meet."""
    a = img.astype(np.float32)
    n = a.shape[0]
    rolled = np.roll(np.roll(a, n // 2, 0), n // 2, 1)
    y, x = np.mgrid[0:n, 0:n] / n
    d = np.maximum(np.abs(x - 0.5), np.abs(y - 0.5)) * 2          # 0 centre, 1 border
    rng = np.random.default_rng(7)
    wob = blur(rng.random((n, n)).astype(np.float32), n / 40) - 0.5
    m = np.clip((d + wob * 0.5 - 0.55) / 0.3, 0, 1)[..., None]   # 1 near the borders: take the rolled copy
    return a * (1 - m) + rolled * m

def process(name):
    rough, nstr, hcon = LAYERS[name]
    src = Image.open(os.path.join(RAW, name + '.png')).convert('RGB')
    w, h = src.size; s = min(w, h)
    sq = src.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
    a = seamless(np.asarray(sq)) / 255.0
    img = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS)
    alb = np.asarray(img, dtype=np.float32) / 255.0
    # flatten big lighting gradients so tiles do not show bright and dark patches
    low = np.stack([blur(alb[..., c], SIZE / 6) for c in range(3)], -1)
    mean = alb.reshape(-1, 3).mean(0)
    alb = np.clip(alb - low + mean, 0, 1)
    if name in LEVELS:
        target, gain = LEVELS[name]
        alb = np.clip((alb - mean) * gain + np.array(target, dtype=np.float32) / 255.0, 0, 1)
    # height: luminance band-passed and stretched to 0..1
    lum = alb @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    hgt = blur(lum, 1.2) - blur(lum, SIZE / 24)
    hgt = (hgt - hgt.mean()) * hcon
    hgt = np.clip(0.5 + hgt / (np.abs(hgt).max() + 1e-6) * 0.5, 0, 1)
    # normal from height, wrapping at the edges so it tiles
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * nstr
    dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * nstr
    nz = np.ones_like(hgt)
    l = np.sqrt(dx * dx + dy * dy + nz * nz)
    nx, ny, nz = -dx / l, -dy / l, nz / l
    nh = np.dstack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, hgt])
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(np.clip(alb * 255, 0, 255).astype(np.uint8), 'RGB').save(os.path.join(OUT, name + '_a.webp'), quality=86, method=6)
    Image.fromarray(np.clip(nh * 255, 0, 255).astype(np.uint8), 'RGB').save(os.path.join(OUT, name + '_n.webp'), quality=90, method=6)

for n in LAYERS: process(n); print('made', n)
