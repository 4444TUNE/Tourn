# PROTOTYPE - NOT FOR PRODUCTION
# glb-tool.py: small GLB rewrites for the game's asset pipeline, no Blender needed.
#   python3 -I tools/glb-tool.py info  in.glb
#   python3 -I tools/glb-tool.py tex   in.glb out.glb [albedoPx otherPx quality dropAnims]
#       re-encodes every texture as WebP (EXT_texture_webp), base colour at albedoPx, the rest at otherPx;
#       dropAnims 1 also removes the file's animations and the keys they used
#   python3 -I tools/glb-tool.py anims in.glb out.glb name [name2 ...]
#       keeps only the skeleton's nodes and the animation clips (named in order), for clips that play
#       on a model rigged the same way (same bone names), so each clip ships without a second mesh
import io, json, struct, sys
from PIL import Image


def read(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'glTF', 'not a GLB'
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + n])
    off = 20 + n
    binc = b''
    if off < len(b):
        ln = struct.unpack('<I', b[off:off + 4])[0]
        binc = b[off + 8:off + 8 + ln]
    return j, binc


def view_bytes(j, binc, vi):
    v = j['bufferViews'][vi]
    o = v.get('byteOffset', 0)
    return binc[o:o + v['byteLength']]


def write(path, j, views):
    """views: list of bytes, one per bufferView in j['bufferViews'] order; rebuilds the BIN chunk."""
    out = bytearray()
    for i, data in enumerate(views):
        while len(out) % 4:
            out.append(0)
        v = j['bufferViews'][i]
        v['byteOffset'] = len(out)
        v['byteLength'] = len(data)
        v['buffer'] = 0
        out += data
    while len(out) % 4:
        out.append(0)
    j['buffers'] = [{'byteLength': len(out)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4:
        js += b' '
    total = 12 + 8 + len(js) + 8 + len(out)
    with open(path, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, total))
        f.write(struct.pack('<I', len(js)) + b'JSON' + js)
        f.write(struct.pack('<I', len(out)) + b'BIN\x00' + bytes(out))


def info(path):
    j, binc = read(path)
    tris = 0
    for m in j.get('meshes', []):
        for p in m['primitives']:
            a = j['accessors'][p['indices']] if 'indices' in p else j['accessors'][p['attributes']['POSITION']]
            tris += a['count'] // 3
    imgs = [(i.get('mimeType'), j['bufferViews'][i['bufferView']]['byteLength']) for i in j.get('images', []) if 'bufferView' in i]
    anims = [(a.get('name'), len(a['channels'])) for a in j.get('animations', [])]
    joints = len(j['skins'][0]['joints']) if j.get('skins') else 0
    names = [n.get('name') for n in j.get('nodes', [])][:8]
    print(json.dumps({'tris': tris, 'meshes': len(j.get('meshes', [])), 'images': imgs, 'skins': len(j.get('skins', [])), 'joints': joints, 'anims': anims, 'nodes': names}))


def tex(src, dst, albedo=2048, other=1024, q=84, drop_anims=0):
    j, binc = read(src)
    if drop_anims and j.get('animations'):   # e.g. a rig's rest clip: its keys then stay unreferenced, so drop them below
        j.pop('animations')
    roles = {}
    for m in j.get('materials', []):
        pbr = m.get('pbrMetallicRoughness', {})
        if 'baseColorTexture' in pbr:
            roles[j['textures'][pbr['baseColorTexture']['index']]['source']] = 'albedo'
    views = [view_bytes(j, binc, i) for i in range(len(j['bufferViews']))]
    if drop_anims:   # keep only accessors something still uses
        used = set()
        for m in j.get('meshes', []):
            for p in m['primitives']:
                used.update(p['attributes'].values())
                if 'indices' in p: used.add(p['indices'])
                for t in p.get('targets', []): used.update(t.values())
        for sk in j.get('skins', []):
            if 'inverseBindMatrices' in sk: used.add(sk['inverseBindMatrices'])
        keep = sorted(used); amap = {o: n for n, o in enumerate(keep)}
        for m in j.get('meshes', []):
            for p in m['primitives']:
                p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
                if 'indices' in p: p['indices'] = amap[p['indices']]
                if 'targets' in p: p['targets'] = [{k: amap[v] for k, v in t.items()} for t in p['targets']]
        for sk in j.get('skins', []):
            if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = amap[sk['inverseBindMatrices']]
        j['accessors'] = [j['accessors'][i] for i in keep]
        vkeep = sorted(set(a['bufferView'] for a in j['accessors'] if 'bufferView' in a) | set(i['bufferView'] for i in j.get('images', []) if 'bufferView' in i))
        vmap = {o: n for n, o in enumerate(vkeep)}
        for a in j['accessors']:
            if 'bufferView' in a: a['bufferView'] = vmap[a['bufferView']]
        for i in j.get('images', []):
            if 'bufferView' in i: i['bufferView'] = vmap[i['bufferView']]
        views = [views[v] for v in vkeep]
        j['bufferViews'] = [j['bufferViews'][v] for v in vkeep]
    for ii, img in enumerate(j.get('images', [])):
        if 'bufferView' not in img:
            continue
        im = Image.open(io.BytesIO(views[img['bufferView']]))
        im.load()
        size = albedo if roles.get(ii) == 'albedo' else other
        if max(im.size) > size:
            im = im.resize((size, size) if im.size[0] == im.size[1] else (size, round(im.size[1] * size / im.size[0])), Image.LANCZOS)
        keep_alpha = im.mode in ('RGBA', 'LA') and im.getextrema()[-1][0] < 255
        im = im.convert('RGBA' if keep_alpha else 'RGB')
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=q if roles.get(ii) == 'albedo' else min(95, q + 6), method=6)
        views[img['bufferView']] = buf.getvalue()
        img['mimeType'] = 'image/webp'
    for t in j.get('textures', []):
        t['extensions'] = dict(t.get('extensions', {}), EXT_texture_webp={'source': t['source']})
    j['extensionsUsed'] = sorted(set(j.get('extensionsUsed', []) + ['EXT_texture_webp']))
    write(dst, j, views)


def anims(src, dst, names):
    j, binc = read(src)
    assert j.get('animations'), 'no animations in ' + src
    keep_acc = []
    for a in j['animations']:
        for s in a['samplers']:
            keep_acc += [s['input'], s['output']]
    keep_acc = sorted(set(keep_acc))
    amap = {old: new for new, old in enumerate(keep_acc)}
    vlist = sorted(set(j['accessors'][i]['bufferView'] for i in keep_acc))
    vmap = {old: new for new, old in enumerate(vlist)}
    views = [view_bytes(j, binc, vi) for vi in vlist]
    j['accessors'] = [dict(j['accessors'][i], bufferView=vmap[j['accessors'][i]['bufferView']]) for i in keep_acc]
    j['bufferViews'] = [dict(j['bufferViews'][vi]) for vi in vlist]
    for a in j['animations']:
        for s in a['samplers']:
            s['input'] = amap[s['input']]
            s['output'] = amap[s['output']]
    for k, a in enumerate(j['animations']):
        if k < len(names):
            a['name'] = names[k]
    for n in j['nodes']:
        n.pop('mesh', None)
        n.pop('skin', None)
        n.pop('camera', None)
    for key in ('meshes', 'skins', 'materials', 'textures', 'images', 'samplers', 'cameras'):
        j.pop(key, None)
    j.pop('extensionsUsed', None)
    j.pop('extensionsRequired', None)
    write(dst, j, views)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'info':
        info(sys.argv[2])
    elif cmd == 'tex':
        a = [int(x) for x in sys.argv[4:8]]
        tex(sys.argv[2], sys.argv[3], *a)
    elif cmd == 'anims':
        anims(sys.argv[2], sys.argv[3], sys.argv[4:])
    else:
        raise SystemExit('commands: info, tex, anims')
