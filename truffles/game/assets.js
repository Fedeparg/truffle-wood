// Truffle Wood: assets.js - the 3D model library (DESIGN §28). Loads .glb files (@babylonjs/loaders), caches them, and turns each into the
// game's look: one merged mesh per model (or per named node, e.g. a chest lid), the world's wrap-lit PBR material (pbr(), as the baked props
// use) and an ink outline (inverted hull pushed out along smoothed normals, like the rocks and pigs). `COL_*` nodes are hidden and exposed
// as colliders (model-space boxes). Many copies: thinModel() gives a mesh + hull that share one thin-instance matrix buffer.
// Models are preloaded with top-level await, so modules that import this file can build synchronously.
// Kenney GLBs reference Textures/colormap.png beside them: the JSON is patched to the bundled URL before loading (hashed names in builds).
import * as B from '@babylonjs/core';
import '@babylonjs/loaders/glTF/2.0/index.js';
import { WRAP, csm, lin, scene } from './scene.js';
import { pbr } from './world.js';

const URLS = import.meta.glob('../assets/models/**/*.{glb,png}', { query: '?url', import: 'default', eager: true });
const url = p => URLS['../assets/models/' + p] || (() => { throw new Error('missing model ' + p); })();

// the models the game uses (paths under truffles/assets/models/); see assets/INVENTORY.md
const MODELS = {
  chest: 'kenney-survival-kit/chest.glb',
  cep: 'custom/Mushroom_Cep.glb',
  toadstool: 'custom/Mushroom_Toadstool.glb',
  machete: 'custom/Machete.glb',
  panniers: 'custom/Pannier_Baskets.glb',
  well: 'custom/Well.glb',
};

// ---------- loading (fetch, patch external image URIs, parse into an AssetContainer that never joins the scene)
const containers = new Map();
async function load(path) {
  if (containers.has(path)) return containers.get(path);
  const p = (async () => {
    let buf = new Uint8Array(await (await fetch(url(path))).arrayBuffer());
    const dv = new DataView(buf.buffer), jsonLen = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + jsonLen)));
    if (json.images?.some(im => im.uri)) { const dir = path.slice(0, path.lastIndexOf('/') + 1);
      json.images.forEach(im => { if (im.uri) im.uri = new URL(url(dir + im.uri), location.href).href; });
      let js = new TextEncoder().encode(JSON.stringify(json)); const pad = (4 - js.length % 4) % 4; if (pad) { const t = new Uint8Array(js.length + pad).fill(0x20); t.set(js); js = t; }
      const rest = buf.subarray(20 + jsonLen), out = new Uint8Array(20 + js.length + rest.length), ov = new DataView(out.buffer);
      out.set(buf.subarray(0, 20)); out.set(js, 20); out.set(rest, 20 + js.length); ov.setUint32(8, out.length, true); ov.setUint32(12, js.length, true); buf = out; }
    const c = await B.LoadAssetContainerAsync(buf, scene, { pluginExtension: '.glb' });
    c.meshes.forEach(m => m.computeWorldMatrix(true)); c.transformNodes.forEach(n => n.computeWorldMatrix(true));
    return c; })();
  containers.set(path, p); return p;
}
const loaded = new Map(); // path -> container (resolved)
async function preload(paths) { await Promise.all(paths.map(async p => loaded.set(p, await load(p)))); }

// ---------- baking: merged VertexData for a model (or the subtree of one named node), in that node's space, scaled
const isCol = n => { for (let x = n; x; x = x.parent) if (/^COL_/i.test(x.name)) return true; return false; };
const under = (n, name) => { for (let x = n; x; x = x.parent) if (x.name === name) return true; return false; };
function nodeOf(c, name) { return [...c.transformNodes, ...c.meshes].find(n => n.name === name); }
function bake(path, { node = null, exclude = [], scale = 1 } = {}) {
  const c = loaded.get(path); if (!c) throw new Error('model not preloaded: ' + path);
  const ref = node ? nodeOf(c, node) : null, inv = ref ? ref.getWorldMatrix().clone().invert() : B.Matrix.Identity(), S = B.Matrix.Scaling(scale, scale, scale);
  const parts = []; let tex = null;
  for (const m of c.meshes) { if (!m.getTotalVertices?.() || isCol(m) || (node && !under(m, node)) || exclude.some(e => under(m, e))) continue;
    const vd = B.VertexData.ExtractFromMesh(m, true, true); vd.transform(m.getWorldMatrix().multiply(inv).multiply(S));
    const mat = m.material, n = vd.positions.length / 3, t = mat?.albedoTexture || mat?.baseTexture || null; if (t) tex = t;
    const col = mat?.albedoColor || mat?.baseColor || new B.Color3(1, 1, 1), cols = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const k = i * 4, src = vd.colors && vd.colors.length === n * 4 ? vd.colors : null; cols[k] = col.r * (src ? src[k] : 1); cols[k + 1] = col.g * (src ? src[k + 1] : 1); cols[k + 2] = col.b * (src ? src[k + 2] : 1); cols[k + 3] = 1; }
    const idx = Array.from(vd.indices); for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } // glTF is CCW; the game's meshes use the flipped order (toMeshIn)
    const out = new B.VertexData(); out.positions = vd.positions; out.indices = idx; out.normals = vd.normals; out.colors = cols; out.uvs = vd.uvs || new Float32Array(n * 2);
    parts.push(out); }
  const vd = parts[0]; if (parts.length > 1) vd.merge(parts.slice(1), true);
  return { vd, tex };
}
// ink hull: positions pushed out along normals averaged over coincident vertices (flat-shaded models stay closed at the corners)
function hullData(vd, d) {
  const p = vd.positions, nrm = vd.normals, acc = new Map(), key = i => `${Math.round(p[i * 3] * 1e4)},${Math.round(p[i * 3 + 1] * 1e4)},${Math.round(p[i * 3 + 2] * 1e4)}`, n = p.length / 3;
  for (let i = 0; i < n; i++) { const k = key(i), a = acc.get(k) || acc.set(k, [0, 0, 0]).get(k); a[0] += nrm[i * 3]; a[1] += nrm[i * 3 + 1]; a[2] += nrm[i * 3 + 2]; }
  const q = new Float32Array(p.length); for (let i = 0; i < n; i++) { const a = acc.get(key(i)), l = Math.hypot(...a) || 1; q[i * 3] = p[i * 3] + a[0] / l * d; q[i * 3 + 1] = p[i * 3 + 1] + a[1] / l * d; q[i * 3 + 2] = p[i * 3 + 2] + a[2] / l * d; }
  const h = new B.VertexData(); h.positions = q; h.indices = vd.indices; h.normals = vd.normals; return h;
}

// ---------- materials: the world's wrap-lit PBR (vertex colours from the model's flat colours, or its texture atlas) + one ink material
const mats = new Map();
function litMat(tex) { const k = tex ? tex.url || tex.name : 'vc'; if (mats.has(k)) return mats.get(k);
  const m = pbr('asset' + mats.size + 'M', { rough: 0.85, wrap: WRAP * 0.5, tex: tex || null }); mats.set(k, m); return m; }
const inkMat = new B.StandardMaterial('assetInkM', scene);
Object.assign(inkMat, { disableLighting: true, diffuseColor: B.Color3.Black(), emissiveColor: lin(0x1a0f10), cullBackFaces: false });

// a model as one mesh (+ ink hull child). opts: node/exclude (subtree), scale, ink (m; 0 = none), parent, shadows (cast), name,
// material (override, e.g. the pigs' toon 'pigLit'; with srgb: true for its sRGB vertex colours)
function makeModel(key, opts = {}) {
  const path = MODELS[key] || key, { vd, tex } = bake(path, opts), name = opts.name || key;
  if (opts.srgb) for (let i = 0; i < vd.colors.length; i++) if (i % 4 !== 3) vd.colors[i] = Math.pow(vd.colors[i], 1 / 2.2); // for the pigs' toon material (sRGB vertex colours)
  const m = new B.Mesh(name, scene); vd.applyToMesh(m); m.material = opts.material || litMat(tex); m.receiveShadows = true; m.isPickable = false; if (opts.parent) m.parent = opts.parent;
  if (opts.shadows) csm.addShadowCaster(m);
  const ink = opts.ink ?? 0.012; if (ink > 0) { const h = new B.Mesh(name + 'Ink', scene); hullData(vd, ink).applyToMesh(h); h.material = inkMat; h.parent = m; h.isPickable = false; m.metadata = { ink: h }; }
  return m;
}
// many copies: { mesh, hull, set(Float32Array of 4x4 matrices) } sharing one buffer layout (writeDecor-style callers pass the array)
function thinModel(key, opts = {}) {
  const mesh = makeModel(key, { ...opts, ink: 0 }), ink = opts.ink ?? 0.01; let hull = null;
  if (ink > 0) { const { vd } = bake(MODELS[key] || key, opts); hull = new B.Mesh((opts.name || key) + 'Ink', scene); hullData(vd, ink).applyToMesh(hull); hull.material = inkMat; hull.isPickable = false; }
  return { mesh, hull, set(buf) { mesh.thinInstanceSetBuffer('matrix', buf, 16, false); hull?.thinInstanceSetBuffer('matrix', buf.slice(), 16, false); } };
}
// a named node's transform relative to another (e.g. where the chest lid hinges), scaled
function nodeLocal(key, name, rel = null, scale = 1) { const c = loaded.get(MODELS[key] || key), n = nodeOf(c, name), r = rel ? nodeOf(c, rel) : null;
  const m = n.getWorldMatrix().multiply(r ? r.getWorldMatrix().clone().invert() : B.Matrix.Identity()), s = new B.Vector3(), q = new B.Quaternion(), t = new B.Vector3(); m.decompose(s, q, t);
  return { position: t.scale(scale), rotation: q }; }
// COL_* boxes in model space (scaled): [{ name, min: Vector3, max: Vector3 }]
function colliders(key, scale = 1) { const c = loaded.get(MODELS[key] || key);
  return c.meshes.filter(m => m.getTotalVertices?.() && isCol(m)).map(m => { const b = m.getBoundingInfo().boundingBox; m.computeWorldMatrix(true); b._update(m.getWorldMatrix());
    return { name: m.name, min: b.minimumWorld.scale(scale), max: b.maximumWorld.scale(scale) }; }); }
// model-space bounding box of the visible geometry (scaled)
function bounds(key, opts = {}) { const { vd } = bake(MODELS[key] || key, opts), p = vd.positions, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < p.length; i++) { mn[i % 3] = Math.min(mn[i % 3], p[i]); mx[i % 3] = Math.max(mx[i % 3], p[i]); } return { min: mn, max: mx }; }

const t0 = performance.now();
await preload(Object.values(MODELS));
const loadMs = Math.round(performance.now() - t0);

export { MODELS, bake, bounds, colliders, loadMs, makeModel, nodeLocal, preload, thinModel };
