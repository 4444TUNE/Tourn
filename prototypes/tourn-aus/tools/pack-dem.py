# PROTOTYPE - NOT FOR PRODUCTION
# Packs a geographic height grid (raw float32 + sea mask, as the elevation research wrote them) into an offline
# JS asset the game can load from file:// : window.DEM_PACKS[id] = { meta, data } where data is base64 of gzip of
# u16 residuals after a gradient predictor (left + up - up-left, mod 65536). v = 0 is sea; otherwise
# height_m = (v - 1) * scale + offset.
#   python3 -I tools/pack-dem.py <grid.json> <factor> <id> <out.js> [scale_m]
# factor: average factor x factor source cells into one (1 keeps the grid). Heights in the source are metres
# above EGM2008 (about mean sea level). Licence and attribution are copied from the grid's json into meta.
import base64, gzip, json, sys, os, struct, zlib
from array import array

def load(meta_path):
    meta = json.load(open(meta_path))
    d = os.path.dirname(meta_path)
    w, h = meta['width'], meta['height']
    raw = array('f'); raw.frombytes(open(os.path.join(d, meta['files']['f32']['file']), 'rb').read())
    assert len(raw) == w * h, (len(raw), w, h)
    sea = None
    sm = meta['files'].get('sea_mask')
    if sm:
        sea = read_png_gray8(os.path.join(d, sm['file']), w, h)
    return meta, w, h, raw, sea

def read_png_gray8(path, w, h):
    """Minimal PNG reader for an 8-bit greyscale, non-interlaced image (the sea masks)."""
    b = open(path, 'rb').read(); assert b[:8] == b'\x89PNG\r\n\x1a\n'
    i, idat, hdr = 8, b'', None
    while i < len(b):
        n = struct.unpack('>I', b[i:i + 4])[0]; t = b[i + 4:i + 8]; c = b[i + 8:i + 8 + n]; i += 12 + n
        if t == b'IHDR': hdr = struct.unpack('>IIBBBBB', c)
        elif t == b'IDAT': idat += c
    pw, ph, depth, ctype, _, _, inter = hdr
    assert (pw, ph) == (w, h) and depth == 8 and ctype == 0 and inter == 0, hdr
    raw = zlib.decompress(idat); out = bytearray(w * h); prev = bytearray(w); p = 0
    for y in range(h):
        f = raw[p]; line = bytearray(raw[p + 1:p + 1 + w]); p += 1 + w
        for x in range(w):
            a = line[x - 1] if x else 0; up = prev[x]; c = prev[x - 1] if x else 0
            if f == 1: line[x] = (line[x] + a) & 255
            elif f == 2: line[x] = (line[x] + up) & 255
            elif f == 3: line[x] = (line[x] + ((a + up) >> 1)) & 255
            elif f == 4:
                pa, pb, pc = abs(up - c), abs(a - c), abs(a + up - 2 * c)
                pr = a if pa <= pb and pa <= pc else (up if pb <= pc else c)
                line[x] = (line[x] + pr) & 255
        out[y * w:(y + 1) * w] = line; prev = line
    return out

def main():
    meta_path, factor, pid, out = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
    meta, w, h, raw, sea = load(meta_path)
    W, H = w // factor, h // factor
    scale, offset = float(sys.argv[5]) if len(sys.argv) > 5 else 0.25, -100.0
    vals = array('H', [0]) * (W * H)
    for Y in range(H):
        for X in range(W):
            s = n = seas = 0
            for dy in range(factor):
                o = (Y * factor + dy) * w + X * factor
                for dx in range(factor):
                    if sea is not None and sea[o + dx] >= 128: seas += 1
                    else: s += raw[o + dx]; n += 1
            if n == 0 or seas * 2 > factor * factor: vals[Y * W + X] = 0
            else: vals[Y * W + X] = max(1, min(65535, int(round((s / n - offset) / scale)) + 1))
    deltas = array('H', [0]) * (W * H)
    for Y in range(H):
        o = Y * W
        for X in range(W):
            a = vals[o + X - 1] if X else 0; u = vals[o - W + X] if Y else 0; c = vals[o - W + X - 1] if X and Y else 0
            deltas[o + X] = (vals[o + X] - (a + u - c)) & 0xFFFF
    if sys.byteorder != 'little': deltas.byteswap()
    gz = gzip.compress(deltas.tobytes(), 9, mtime=0)
    b = meta['area_bounds_deg']
    step = meta['step_deg'] * factor
    point = meta['registration'].startswith('point')
    # first sample's centre: for area grids half a (new) cell in from the outer edge; point grids sit on the bounds
    lat0 = b['north'] - (step / 2 if not point else 0) - (0 if not point else 0)
    lon0 = b['west'] + (step / 2 if not point else 0)
    if point and factor > 1:   # a block mean of point samples is centred in the block
        lat0 = b['north'] - meta['step_deg'] * (factor - 1) / 2; lon0 = b['west'] + meta['step_deg'] * (factor - 1) / 2
    m = {'id': pid, 'w': W, 'h': H, 'lat0': lat0, 'lon0': lon0, 'step': step, 'scale': scale, 'offset': offset,
         'encoding': 'u16 residual of left+up-upleft (mod 65536), gzip, base64; v=0 sea, h=(v-1)*scale+offset',
         'source': meta['source'] + (f'; {factor}x{factor} block mean' if factor > 1 else ''),
         'licence': meta['licence'], 'attribution': meta['attribution'], 'datum': 'WGS84, heights EGM2008 (about MSL)'}
    with open(out, 'w') as f:
        f.write('// PROTOTYPE - NOT FOR PRODUCTION\n')
        f.write('// Height grid packed by tools/pack-dem.py. ' + m['attribution'] + '\n')
        f.write('window.DEM_PACKS = window.DEM_PACKS || {};\n')
        f.write('window.DEM_PACKS[' + json.dumps(pid) + '] = { meta: ' + json.dumps(m) + ',\n  data: "')
        f.write(base64.b64encode(gz).decode('ascii'))
        f.write('" };\n')
    land = sum(1 for v in vals if v)
    print(json.dumps({'id': pid, 'w': W, 'h': H, 'land': land, 'gz_bytes': len(gz), 'js_bytes': os.path.getsize(out),
                      'lat0': lat0, 'lon0': lon0, 'step': step}))

if __name__ == '__main__':
    main()
