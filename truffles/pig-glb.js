// GLB pig (DESIGN §30): builds the same part hierarchy / metadata as the procedural pig in pig-bjs.js from assets/models/custom/Pig_*.glb
// (made in Blender, assets-src/custom/pig/build_pig.py), so animatePig + pig-anims.js drive it unchanged. Enabled with ?pigmodel=glb.
// A tiny glTF reader (no loader plugin, no async scene work) keeps makePig synchronous and independent of game/assets.js: node TRS become
// TransformNodes, every mesh node becomes one Mesh with per-vertex material colours + an ink hull. Face expressions live in pig-face.js.
import * as B from '@babylonjs/core';
import { makeFace } from './pig-face.js';

export const GLB_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).get('pigmodel') === 'glb';
const URLS = import.meta.glob('./assets/models/custom/Pig_*.glb', { query: '?url', import: 'default', eager: true });
const FILES = { pink: 'Pig_Pink', potbelly: 'Pig_Potbelly' };
const bufs = {}; // kind -> parsed glTF (filled by loadPigModels, top-level await below only when the flag is on)
export async function loadPigModels() {
  for (const k in FILES) if (!bufs[k]) bufs[k] = parse(await (await fetch(URLS[`./assets/models/custom/${FILES[k]}.glb`])).arrayBuffer());
}
if (GLB_ON) await loadPigModels();

function parse(ab) {
  const dv = new DataView(ab), jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, jl)));
  const bin = ab.slice(20 + jl + 8);
  const CT = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const rd = { 5126: 'getFloat32', 5123: 'getUint16', 5125: 'getUint32', 5121: 'getUint8' }, SZ = { 5126: 4, 5123: 2, 5125: 4, 5121: 1 }, bdv = new DataView(bin);
  const acc = (i) => { const a = json.accessors[i], bv = json.bufferViews[a.bufferView], n = NC[a.type], es = SZ[a.componentType], off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || n * es;
    const out = new (CT[a.componentType])(a.count * n);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bdv[rd[a.componentType]](off + k * stride + c * es, true);
    return out; };
  return { json, acc };
}
const clean = (n) => n.replace(/\.\d+$/, '');
const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const UNLIT = /^(scl|pupil|arc|browMesh)/, NOINK = /^(lid|decal)/, DECAL = /^decal/;
// matrix (column convention, row-major 9) -> three-style XYZ Euler (for the brow tilt, like pig-bjs eulerXYZ)
function eulerOf(q) {
  const m = B.Matrix.Identity(); B.Matrix.FromQuaternionToRef(q, m); const a = m.m; // Babylon is row-major: element (r,c) = a[r*4+c] of the transpose
  const r = [a[0], a[4], a[8], a[1], a[5], a[9], a[2], a[6], a[10]], y = Math.asin(Math.max(-1, Math.min(1, r[2])));
  return Math.abs(r[2]) < 0.9999999 ? [Math.atan2(-r[5], r[8]), y, Math.atan2(-r[1], r[0])] : [Math.atan2(r[7], r[4]), y, 0];
}

function meshOf(scene, C, g, node, name) {
  const lit = !UNLIT.test(name), P = [], N = [], Cl = [], U = [], I = [];
  for (const prim of g.json.meshes[node.mesh].primitives) {
    const base = P.length / 3, pos = g.acc(prim.attributes.POSITION), nor = g.acc(prim.attributes.NORMAL), idx = g.acc(prim.indices);
    const uv = prim.attributes.TEXCOORD_0 != null ? g.acc(prim.attributes.TEXCOORD_0) : null;
    const col = g.json.materials[prim.material]?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1];
    for (let k = 0; k < pos.length; k += 3) { P.push(pos[k], pos[k + 1], pos[k + 2]); N.push(nor[k], nor[k + 1], nor[k + 2]); }
    for (let k = 0; k < pos.length / 3; k++) { Cl.push(...(lit ? col.slice(0, 3) : col.slice(0, 3).map(toGamma)), 1); U.push(uv ? uv[k * 2] : 0, uv ? uv[k * 2 + 1] : 0); }
    for (let k = 0; k < idx.length; k++) I.push(base + idx[k]);
  }
  const m = new B.Mesh(name, scene), vd = new B.VertexData(), sw = I.slice();
  for (let k = 0; k < sw.length; k += 3) { const t = sw[k + 1]; sw[k + 1] = sw[k + 2]; sw[k + 2] = t; } // glTF CCW -> Babylon RH front (same swap as pig-bjs buildMesh)
  vd.positions = P; vd.normals = N; vd.colors = Cl; vd.uvs = U; vd.indices = sw; vd.applyToMesh(m, DECAL.test(name));
  m.material = lit ? C.lit : C.unlit; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.metadata = { caster: lit && !NOINK.test(name) };
  if (!NOINK.test(name) && lit) { // ink hull: vertices pushed out along normals averaged over coincident positions (flat-shaded stays closed)
    const d = name === 'body' ? 0.045 : name === 'head' ? 0.025 : 0.014, key = (i) => `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`, acc = new Map(), n = P.length / 3;
    for (let i = 0; i < n; i++) { const a = acc.get(key(i)) || acc.set(key(i), [0, 0, 0]).get(key(i)); a[0] += N[i * 3]; a[1] += N[i * 3 + 1]; a[2] += N[i * 3 + 2]; }
    const q = new Array(P.length); for (let i = 0; i < n; i++) { const a = acc.get(key(i)), l = Math.hypot(...a) || 1; q[i * 3] = P[i * 3] + a[0] / l * d; q[i * 3 + 1] = P[i * 3 + 1] + a[1] / l * d; q[i * 3 + 2] = P[i * 3 + 2] + a[2] / l * d; }
    const h = new B.Mesh(name + 'Outline', scene), hv = new B.VertexData(); hv.positions = q; hv.indices = I; hv.applyToMesh(h);
    h.material = C.hull; h.parent = m; h.isPickable = false; h.alwaysSelectAsActiveMesh = true; m.metadata.outline = h;
  }
  return m;
}

const LEGH = { pink: 0.26, potbelly: 0.17 };
export function buildGlbParts(scene, kind, C) {
  const g = bufs[kind]; if (!g) throw new Error('pig GLB not loaded (use ?pigmodel=glb)');
  const J = g.json, by = {}, pig = new B.TransformNode('pig-' + kind, scene), nodes = J.nodes;
  const make = (i, parent) => {
    const n = nodes[i], name = clean(n.name);
    const t = n.mesh != null ? meshOf(scene, C, g, n, name) : new B.TransformNode(name, scene);
    t.parent = parent; by[name] = t;
    if (parent !== pig) { // the exported top node carries the model's placement in the .blend; its own TRS is ignored
      if (n.translation) t.position.set(...n.translation);
      if (n.scale) t.scaling.set(...n.scale);
      if (n.rotation) { const q = new B.Quaternion(...n.rotation); t.rotation.copyFrom(q.toEulerAngles()); t.metadata = { ...(t.metadata || {}), restQ: q }; }
    }
    for (const c of n.children || []) make(c, t);
  };
  const top = J.scenes[0].nodes[0]; make(top, pig);
  const root = by.root, ears = [by.earL, by.earR], legs = { legFL: by.legFL, legFR: by.legFR, legBL: by.legBL, legBR: by.legBR }, casters = [];
  for (const m of Object.values(by)) if (m.metadata?.caster) casters.push(m);
  for (const e of ears) e.metadata = { ...e.metadata, base: e.rotation.clone() };
  const eyes = [], brows = [];
  for (const [side, sx] of [['L', -1], ['R', 1]]) {
    const e = by['eye' + side]; e.metadata = { pupil: by['pupil' + side], arc: by['arc' + side], sx }; by['pupil' + side].metadata = {}; by['arc' + side].isVisible = false; eyes.push(e);
    const bg = by['brow' + side], q = bg.metadata?.restQ || new B.Quaternion(); bg.metadata = { m: by['browMesh' + side], sx, euler: eulerOf(q) }; bg.rotationQuaternion = q.clone(); brows.push(bg);
  }
  by.head.rotationQuaternion = null;
  const face = makeFace(scene, by, kind);
  return { pig, root, body: by.body, head: by.head, snout: by.snout, ears, tail: by.tail, legs, eyes, brows, casters, legH: LEGH[kind], face };
}
