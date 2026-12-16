# Headless Blender bake (DESIGN §31): turns the generator dump (node tools/map/dump.mjs) into assets-src/map/valley.blend. Run ONCE; after that the .blend is the map.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/map/bake_from_generator.py
# Contents: Terrain (one grid mesh, game x east / game z south = Blender x / -y), images 'splat' (R path, G rock, B dirt/sand) and 'grassmask' (density) painted in
# Texture Paint, Water_* meshes (below the banks), collections of linked instances of the GLB models (Trees, Shrubs, Rocks, Logs, Landmarks), Colliders, BRIDGE_*.
import bpy, bmesh, json, math, os, sys, hashlib
import numpy as np
from mathutils import Vector, Matrix, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); DUMP = os.path.join(ROOT, 'assets-src/map/_dump'); OUTBLEND = os.path.join(ROOT, 'assets-src/map/valley.blend')
D = json.load(open(os.path.join(DUMP, 'dump.json'))); EXT, NG, SPC = D['ext'], D['ng'], D['sp']
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene; scn.unit_settings.system = 'METRIC'
def coll(name, parent=None):
    c = bpy.data.collections.new(name); (parent or scn.collection).children.link(c); return c
root = coll('Valley'); C = {n: coll(n, root) for n in ['Mountains', 'Terrain', 'Water', 'Trees', 'Shrubs', 'Rocks', 'Logs', 'Landmarks', 'Colliders', 'Bridge']}; MODELS = coll('Models', root)
g2b = lambda x, y, z: (x, -z, y)   # game (x, y up, z south) -> Blender

# ---------------- terrain: one grid mesh, 2 triangles per cell, split like the game's tiles
H = np.fromfile(os.path.join(DUMP, 'heights.f32'), dtype=np.float32).reshape(NG, NG)
ii, jj = np.meshgrid(np.arange(NG), np.arange(NG)); X = -EXT + ii * SPC; Zg = -EXT + jj * SPC
V = np.stack([X, -Zg, H], axis=-1).reshape(-1, 3).astype(np.float32)
a = (jj[:-1, :-1] * NG + ii[:-1, :-1]).ravel(); c = a + 1; b = a + NG; d = b + 1
tris = np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)]).astype(np.int32)
me = bpy.data.meshes.new('Terrain'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(tris) * 3); me.loops.foreach_set('vertex_index', tris.ravel())
me.polygons.add(len(tris)); me.polygons.foreach_set('loop_start', np.arange(len(tris), dtype=np.int32) * 3); me.polygons.foreach_set('loop_total', np.full(len(tris), 3, dtype=np.int32)) if hasattr(me.polygons[0], 'loop_total') else None
me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(tris), dtype=bool))
uv = me.uv_layers.new(name='UVMap'); u = ((V[:, 0] + EXT) / (2 * EXT)); v = ((V[:, 1] + EXT) / (2 * EXT)); li = tris.ravel(); uvs = np.stack([u[li], v[li]], 1).astype(np.float32); uv.data.foreach_set('uv', uvs.ravel())
terrain = bpy.data.objects.new('Terrain', me); C['Terrain'].objects.link(terrain)
# ---------------- paint images (flip: Blender stores the bottom row first; our arrays have row 0 = north = Blender +y = image top)
def make_image(name, rgba):
    n = rgba.shape[0]; im = bpy.data.images.new(name, n, n, alpha=False); im.pixels.foreach_set(np.ascontiguousarray(rgba[::-1]).ravel().astype(np.float32)); im.pack(); im.colorspace_settings.name = 'Non-Color'; return im
SN, GN = D['splatN'], D['grassN']
sp = np.fromfile(os.path.join(DUMP, 'splat.u8'), dtype=np.uint8).reshape(SN, SN, 3) / 255.0; gm = np.fromfile(os.path.join(DUMP, 'grass.u8'), dtype=np.uint8).reshape(GN, GN) / 255.0
splat = make_image('splat', np.concatenate([sp, np.ones((SN, SN, 1))], 2)); grassmask = make_image('grassmask', np.stack([gm, gm, gm, np.ones_like(gm)], 2)); splat.use_fake_user = grassmask.use_fake_user = True
# terrain material: shows the paint in the viewport (grass green, R path brown, G rock grey, B dirt/sand)
mat = bpy.data.materials.new('TerrainPaint'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); bsdf.inputs['Roughness'].default_value = 1; tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = splat; tex.interpolation = 'Linear'
sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex.outputs['Color'], sep.inputs['Color'])
def mixcol(prev, fac, rgb):
    m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.inputs['B'].default_value = (*rgb, 1)
    nt.links.new(fac, m.inputs['Factor']); (nt.links.new(prev, m.inputs['A']) if not isinstance(prev, tuple) else m.inputs['A'].__setattr__('default_value', (*prev, 1))); return m.outputs['Result']
col = mixcol((0.35, 0.42, 0.12), sep.outputs['Blue'], (0.75, 0.6, 0.35)); col = mixcol(col, sep.outputs['Green'], (0.45, 0.42, 0.38)); col = mixcol(col, sep.outputs['Red'], (0.32, 0.2, 0.1))
nt.links.new(col, bsdf.inputs['Base Color']); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface']); me.materials.append(mat)
terrain['paint_note'] = "Texture Paint the images 'splat' (R path, G rock, B dirt/sand; grass = none) and 'grassmask' (white = grass). Sculpt freely; do not add/delete vertices."
# ---------------- water (below the banks; normals up). Objects: river ribbon, lake fan, waterfall strip
W = D['water']; wpos = np.array(W['pos'], dtype=np.float32).reshape(-1, 3); widx = np.array(W['idx'], dtype=np.int32).reshape(-1, 3)
wmat = bpy.data.materials.new('Water'); wmat.diffuse_color = (0.16, 0.42, 0.52, 0.7); wmat.use_nodes = True; wmat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.16, 0.42, 0.52, 1); wmat.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0.7
def water_obj(name, tri_sel):
    ids = sorted(set(widx[tri_sel].ravel().tolist())); remap = {k: n for n, k in enumerate(ids)}; verts = [g2b(*wpos[k]) for k in ids]; faces = []
    for t in widx[tri_sel]:
        f = [remap[int(k)] for k in t]; p = [Vector(verts[k]) for k in f]; n = (p[1] - p[0]).cross(p[2] - p[0])
        faces.append(f if n.z >= -1e-9 or name == 'Water_Fall' else [f[0], f[2], f[1]])
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update(); m.materials.append(wmat); o = bpy.data.objects.new(name, m); C['Water'].objects.link(o); return o
lo, ln = W['lakeFan']; fan_first = lo; tri_all = np.arange(len(widx)); first_tri_of = lambda vi: np.where(widx.min(axis=1) >= vi)[0]
river_sel = np.where(widx.max(axis=1) < lo)[0]; lake_sel = np.where((widx.min(axis=1) >= lo) & (widx.max(axis=1) < lo + ln))[0]; fall_sel = np.where(widx.min(axis=1) >= lo + ln)[0]
water_obj('Water_River', river_sel); water_obj('Water_Lake', lake_sel); water_obj('Water_Fall', fall_sel)
# ---------------- distant mountains (3 layered ridges + a tall peak): vertex colours carry the haze; drawn unlit and unfogged in the game
for mt in D['mountains']:
    mp = np.array(mt['pos'], dtype=np.float32).reshape(-1, 3); me2 = bpy.data.meshes.new(mt['name']); me2.from_pydata([g2b(*p) for p in mp], [], np.array(mt['idx']).reshape(-1, 3).tolist()); me2.update()
    ca = me2.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.array(mt['col'], dtype=np.float32)); ob = bpy.data.objects.new(mt['name'], me2); C['Mountains'].objects.link(ob)
# ---------------- models (one collection per GLB, excluded from the view layer, instanced by empties)
GLB = {}
def model(path):
    if path in GLB: return GLB[path]
    name = os.path.splitext(os.path.basename(path))[0]; mc = bpy.data.collections.new('M_' + name); MODELS.children.link(mc)
    lc = bpy.context.view_layer.layer_collection.children['Valley'].children['Models'].children['M_' + name]; bpy.context.view_layer.active_layer_collection = lc
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, GLB_ROOT, path)); new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.name.startswith('COL_')]: bpy.data.objects.remove(o)
    new = [o for o in bpy.data.objects if o not in before]; pts = [o.matrix_world @ Vector(p) for o in new if o.type == 'MESH' for p in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    mc['glb'] = path; mc['height'] = mx.z - mn.z; GLB[path] = dict(coll=mc, h=max(1e-3, mx.z), dxy=max(mx.x - mn.x, mx.y - mn.y), dx=mx.x - mn.x, dy=mx.y - mn.y, lc=lc); return GLB[path]
def pick(kind, x, z): return KIND_MODELS[kind][int(hashlib.md5(f'{kind}{x:.2f}{z:.2f}'.encode()).hexdigest(), 16) % len(KIND_MODELS[kind])]
subs = {}
def kcoll(kind):
    cn = KIND_COLLECTION[kind]; key = (cn, kind)
    if key not in subs: subs[key] = coll(kind, C[cn])
    return subs[key]
def instance(name, path, kind, loc, yaw, scale, col=0.0, collection=None):
    m = model(path); e = bpy.data.objects.new(name, None); e.instance_type = 'COLLECTION'; e.instance_collection = m['coll']; e.empty_display_size = 0.5
    e.location = loc; e.rotation_euler = Euler((0, 0, yaw), 'XYZ'); e.scale = scale; e['kind'] = kind; e['col'] = float(col); (collection or kcoll(kind)).objects.link(e); return e
items = D['items']; n = 0
for it in items:
    kind, x, z, y, yaw = it['kind'], it['x'], it['z'], it['y'], it['yaw']; path = pick(kind, x, z); m = model(path); t = it['t']; loc = g2b(x, y, z); rz = yaw
    if t in ('tree', 'landmark', 'shrub'):
        u = it['h'] / m['h']; sc = (u, u, u)
        if kind == 'windmill': sc = (u, u, u)
    elif kind == 'log':
        rz = yaw - math.pi / 2; L, th = it['sx'], it['sy']; sc = (th / max(0.1, m['dx']), L / max(0.1, m['dy']), th / max(0.1, m['h'])); loc = g2b(x, y + th * 0.1, z)
    else:  # rocks
        k = 1.8 / m['dxy']; sc = (it['sx'] * k, it['sz'] * k, it['sy'] * k * 0.8)
    instance(f'{kind}.{n:05d}', path, kind, loc, rz, sc, it.get('col', 0), None); n += 1
# ---------------- extra colliders (fallen logs) and the bridge
for i, cc in enumerate(D['cols']):
    e = bpy.data.objects.new(f'COL_log_{i}', None); e.empty_display_type = 'SPHERE'; e.empty_display_size = cc['r']; e.location = g2b(cc['x'], D['items'][0]['y'] * 0 + 0, cc['z']); e['radius'] = cc['r']; C['Colliders'].objects.link(e)
Br = D['bridge']
for nm, p, hide in [('BRIDGE_Broken', BRIDGE_BROKEN, False), ('BRIDGE_Repaired', BRIDGE_FIXED, True)]:
    e = instance(nm, p, 'bridge', g2b(Br['x'], Br['y'] - 0.6, Br['z']), Br['yaw'], (Br['L'] / 12.1, 1, 1), 0, C['Bridge']); e.hide_viewport = hide; e.hide_render = hide
bpy.context.view_layer.update()
for m in GLB.values(): m['lc'].exclude = True
scn['valley_meta'] = json.dumps({'ext': EXT, 'ng': NG, 'tile': D['tile'], 'ntile': D['ntile'], 'waterY': D['waterY'], 'bridge': Br, 'grove': D['grove'], 'groveY': D['groveY']})
bpy.ops.wm.save_as_mainfile(filepath=OUTBLEND); print('BAKED', OUTBLEND, 'instances', n, 'models', len(GLB))
