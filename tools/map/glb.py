# Minimal GLB writer (positions, normals, optional uvs, uint16/32 indices), used by export.py. glTF: right-handed, +Y up, CCW front faces.
import json, struct, numpy as np
def write_glb(path, name, pos, nor, idx, uv=None, color=(0.5, 0.5, 0.5, 1.0), alpha=False, colors=None):
    pos = np.ascontiguousarray(pos, dtype=np.float32); nor = np.ascontiguousarray(nor, dtype=np.float32); big = len(pos) > 65535
    idx = np.ascontiguousarray(idx, dtype=np.uint32 if big else np.uint16).ravel(); chunks = []; views = []; acc = []; off = 0
    def add(arr, target, ctype, ctt, count, mn=None, mx=None):
        nonlocal off
        raw = arr.tobytes(); pad = (-len(raw)) % 4; views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw), 'target': target}); a = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': count, 'type': ctt}
        if mn is not None: a['min'] = mn; a['max'] = mx
        acc.append(a); chunks.append(raw + b'\0' * pad); off += len(raw) + pad; return len(acc) - 1
    attrs = {'POSITION': add(pos, 34962, 5126, 'VEC3', len(pos), pos.min(0).tolist(), pos.max(0).tolist()), 'NORMAL': add(nor, 34962, 5126, 'VEC3', len(nor))}
    if uv is not None: attrs['TEXCOORD_0'] = add(np.ascontiguousarray(uv, dtype=np.float32), 34962, 5126, 'VEC2', len(uv))
    if colors is not None: attrs['COLOR_0'] = add(np.ascontiguousarray(colors, dtype=np.float32), 34962, 5126, 'VEC4', len(colors))
    ii = add(idx, 34963, 5125 if big else 5123, 'SCALAR', len(idx)); mat = {'name': name + '_m', 'pbrMetallicRoughness': {'baseColorFactor': list(color), 'metallicFactor': 0, 'roughnessFactor': 1}, 'doubleSided': True}
    if alpha: mat['alphaMode'] = 'BLEND'
    j = {'asset': {'version': '2.0', 'generator': 'truffle-wood export.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': name}], 'meshes': [{'name': name, 'primitives': [{'attributes': attrs, 'indices': ii, 'material': 0}]}],
         'materials': [mat], 'buffers': [{'byteLength': off}], 'bufferViews': views, 'accessors': acc}
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4); binb = b''.join(chunks)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb))); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js); f.write(struct.pack('<II', len(binb), 0x004E4942)); f.write(binb)
