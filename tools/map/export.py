# Headless export (DESIGN §31): reads assets-src/map/valley.blend (as edited by hand) and writes the files the game loads into truffles/assets/map/:
#   terrain_<i>_<j>_lod{0,1,2}.glb (+ skirts), water.glb, placements.json, colliders.json, heightmap.bin (+ map.json), splat.png, grassmask.png
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/map/export.py      (or: npm run map)
# Heights, water levels, tiles and normals are read from the edited mesh; the grid topology of 'Terrain' must stay (sculpt and paint, do not add/delete vertices).
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Vector, Quaternion
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import write_glb
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); BLEND = os.path.join(ROOT, 'assets-src/map/valley.blend'); OUT = os.path.join(ROOT, 'truffles/assets/map'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=BLEND); scn = bpy.context.scene; meta = json.loads(scn['valley_meta']); EXT, NG, TILE, NT = meta['ext'], meta['ng'], meta['tile'], meta['ntile']; SPC = 2 * EXT / (NG - 1); CELLS = NG // NT
dg = bpy.context.evaluated_depsgraph_get()
# ---- terrain heights from the mesh
T = bpy.data.objects['Terrain']; co = np.empty(len(T.data.vertices) * 3, dtype=np.float32); T.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
assert len(co) == NG * NG, f'Terrain has {len(co)} vertices, expected {NG*NG}: do not add or delete vertices'
M = np.array(T.matrix_world); co = (co @ M[:3, :3].T + M[:3, 3]).astype(np.float32); Hh = co[:, 2].reshape(NG, NG).copy()
ii, jj = np.meshgrid(np.arange(NG), np.arange(NG)); assert np.abs(co[:, 0] - (-EXT + ii.ravel() * SPC)).max() < 0.05 and np.abs(co[:, 1] - (EXT - jj.ravel() * SPC)).max() < 0.05, 'Terrain XY changed; only move vertices up/down'
# ---- normals from the full grid (so tiles and LODs share them)
P = np.pad(Hh, 1, mode='edge'); gx = (P[1:-1, 2:] - P[1:-1, :-2]) / (2 * SPC); gz = (P[2:, 1:-1] - P[:-2, 1:-1]) / (2 * SPC); NRM = np.stack([-gx, np.ones_like(gx), -gz], -1); NRM /= np.linalg.norm(NRM, axis=-1, keepdims=True)
POSX = -EXT + np.arange(NG) * SPC
def tile_lod(ti, tj, step, skirt):
    n = CELLS // step; I0, J0 = ti * CELLS, tj * CELLS; ix = I0 + np.arange(n + 1) * step; jx = J0 + np.arange(n + 1) * step
    gi, gj = np.meshgrid(ix, jx); pos = np.stack([POSX[gi], Hh[gj, gi], POSX[gj]], -1).reshape(-1, 3); nor = NRM[gj, gi].reshape(-1, 3)
    a = (np.arange(n)[:, None] * (n + 1) + np.arange(n)[None, :]).ravel(); b = a + n + 1; c = a + 1; d = b + 1; idx = np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)])
    vid = np.arange((n + 1) ** 2).reshape(n + 1, n + 1); sp, sn, si = [pos], [nor], [idx]; base = len(pos)       # skirts: a flange dropping from each edge hides cracks between LODs
    for edge, flip in ((vid[0, :], False), (vid[-1, :], True), (vid[:, 0], True), (vid[:, -1], False)):
        e = edge; k = len(e); p2 = pos[e].copy(); p2[:, 1] -= skirt; sp.append(p2); sn.append(nor[e]); lo = base + np.arange(k - 1); q = []
        for m in range(k - 1): q += ([e[m], e[m + 1], lo[m], e[m + 1], lo[m] + 1, lo[m]] if not flip else [e[m], lo[m], e[m + 1], e[m + 1], lo[m], lo[m] + 1])
        si.append(np.array(q).reshape(-1, 3)); base += k
    return np.concatenate(sp), np.concatenate(sn), np.concatenate(si)
count = 0
for tj in range(NT):
    for ti in range(NT):
        for lod, (step, skirt) in enumerate([(1, 0.8), (2, 1.6), (4, 3.5)]):
            pos, nor, idx = tile_lod(ti, tj, step, skirt); write_glb(os.path.join(OUT, f'terrain_{ti}_{tj}_lod{lod}.glb'), f'terrain_{ti}_{tj}_lod{lod}', pos, nor, idx, color=(1, 1, 1, 1)); count += 1
print('terrain tiles', count)
# ---- water: merge Water_River/Lake/Fall into one mesh named 'water' (the game ray-tests this name); water levels on the grid via ray casts (river + lake only)
def to_game(v): return (v.x, v.z, -v.y)
wp, wi, bm_all = [], [], bmesh.new()
for nm in ('Water_River', 'Water_Lake', 'Water_Fall'):
    o = bpy.data.objects.get(nm)
    if not o: continue
    me = o.evaluated_get(dg).to_mesh(); me.transform(o.matrix_world); me.calc_loop_triangles(); base = len(wp)
    wp += [to_game(v.co) for v in me.vertices]; wi += [[base + k for k in lt.vertices] for lt in me.loop_triangles]
    if nm != 'Water_Fall': bm_all.from_mesh(me)
wp = np.array(wp, dtype=np.float32); wi = np.array(wi, dtype=np.int32); wn = np.tile(np.array([0, 1, 0], np.float32), (len(wp), 1))
# triangles must face up in game space: flip any whose normal points down (waterfall strip excepted: leave as authored)
fix = []
for t in wi:
    p = wp[t]; nn = np.cross(p[1] - p[0], p[2] - p[0]); fix.append(t if nn[1] >= 0 or np.abs(nn[1]) < 0.3 * np.linalg.norm(nn) else t[[0, 2, 1]])
write_glb(os.path.join(OUT, 'water.glb'), 'water', wp, wn, np.array(fix), color=(0.16, 0.42, 0.52, 0.75), alpha=True)
bvh = BVHTree.FromBMesh(bm_all); WLV = np.full(NG * NG, -1e4, dtype=np.float32); k = 0
for j in range(NG):
    for i in range(NG):
        hit = bvh.ray_cast(Vector((POSX[i], -POSX[j], 100.0)), Vector((0, 0, -1)))
        if hit[0] is not None: WLV[k] = hit[0].z
        k += 1
with open(os.path.join(OUT, 'heightmap.bin'), 'wb') as f: f.write(Hh.astype('<f4').tobytes()); f.write(WLV.astype('<f4').tobytes())
# ---- mountains: merge the objects of the 'Mountains' collection into one vertex-coloured mesh
mp, mi, mc = [], [], []
for o in bpy.data.collections['Mountains'].objects:
    me = o.evaluated_get(dg).to_mesh(); me.transform(o.matrix_world); me.calc_loop_triangles(); base = len(mp); ca = me.color_attributes['Col']; cc = np.empty(len(me.vertices) * 4, dtype=np.float32); ca.data.foreach_get('color', cc)
    mp += [to_game(v.co) for v in me.vertices]; mc.append(cc.reshape(-1, 4)); mi += [[base + k for k in lt.vertices] for lt in me.loop_triangles]
mp = np.array(mp, dtype=np.float32); write_glb(os.path.join(OUT, 'mountains.glb'), 'mountains', mp, np.tile(np.array([0, 1, 0], np.float32), (len(mp), 1)), np.array(mi), colors=np.concatenate(mc))
# ---- placements + colliders from the instances (Blender -> game axes: position (x, z, -y), rotation qC @ q @ qC^-1 (already in game axes), scale (sx, sz, sy))
qC = Quaternion((1, 0, 0), -math.pi / 2); models = {}; cols = []; bridge = {}
def xf(o):
    loc, rot, sc = o.matrix_world.decompose(); q = qC @ rot @ qC.inverted()
    return [round(loc.x, 3), round(loc.z, 3), round(-loc.y, 3), round(q.x, 5), round(q.y, 5), round(q.z, 5), round(q.w, 5), round(sc.x, 4), round(sc.z, 4), round(sc.y, 4)]
for o in bpy.data.objects:
    if o.name.startswith('COL_') and o.type == 'EMPTY':
        w = o.matrix_world.translation; cols.append([round(w.x, 3), round(-w.y, 3), round(float(o.get('radius', o.empty_display_size * max(o.scale))), 3)]); continue
    if o.instance_type != 'COLLECTION' or not o.instance_collection or 'glb' not in o.instance_collection: continue
    path = o.instance_collection['glb']; t = xf(o)
    if o.name.startswith('BRIDGE_'): bridge['repaired' if 'Repaired' in o.name else 'broken'] = path; bridge['t'] = t; continue
    models.setdefault(path, []).append(t); r = float(o.get('col', 0))
    if r > 0: cols.append([t[0], t[2], round(r, 3)])
json.dump({'format': 'per model: [x, y, z, qx, qy, qz, qw, sx, sy, sz] in game axes (x east, y up, z south), thin-instance ready', 'models': models}, open(os.path.join(OUT, 'placements.json'), 'w'), separators=(',', ':'))
json.dump({'format': '[x, z, r] circles in game XZ', 'circles': cols}, open(os.path.join(OUT, 'colliders.json'), 'w'), separators=(',', ':'))
# ---- paint images -> PNG (row 0 = north)
def save_png(name, fn, ch):
    im = bpy.data.images[name]; n = im.size[0]; buf = np.empty(n * n * 4, dtype=np.float32); im.pixels.foreach_get(buf); a = buf.reshape(n, n, 4)[::-1][:, :, :ch]
    o = bpy.data.images.new('exp_' + name, n, n, alpha=False); o.colorspace_settings.name = 'Non-Color'; rgba = np.concatenate([a if ch == 3 else np.repeat(a[:, :, :1], 3, 2), np.ones((n, n, 1), np.float32)], 2)
    o.pixels.foreach_set(np.ascontiguousarray(rgba[::-1]).ravel()); o.filepath_raw = os.path.join(OUT, fn); o.file_format = 'PNG'; o.save(); return n
sn = save_png('splat', 'splat.png', 3); gn = save_png('grassmask', 'grassmask.png', 1)
json.dump({'ext': EXT, 'ng': NG, 'sp': SPC, 'tile': TILE, 'ntile': NT, 'waterY': meta['waterY'], 'splatN': sn, 'grassN': gn, 'grove': meta['grove'], 'groveY': meta['groveY'], 'bridge': {**meta['bridge'], **bridge},
           'models': list(models.keys()), 'heightmap': 'heightmap.bin = float32 [ng*ng] heights then float32 [ng*ng] water surface (-10000 = none); row j = game z, column i = game x, origin -ext'}, open(os.path.join(OUT, 'map.json'), 'w'), indent=1)
print('EXPORTED', OUT, 'instances', sum(len(v) for v in models.values()), 'colliders', len(cols))
