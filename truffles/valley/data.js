// Map data access: URLs (hashed in builds, so the owner's frozen copy works), tiny GLB reader for the exported terrain/water, glTF loader for the pack models.
import * as B from '@babylonjs/core';
import '@babylonjs/loaders/glTF/2.0/index.js';

const MAP = import.meta.glob('../assets/map/*', { query: '?url', import: 'default', eager: true });
const MODELS = import.meta.glob('../assets/models/{quaternius-ultimate-nature,kenney-fantasy-town-kit,custom}/**/*.{glb,png}', { query: '?url', import: 'default', eager: true });
const TEXS = import.meta.glob('../assets/textures/*.jpg', { query: '?url', import: 'default', eager: true });
export const mapUrl = f => MAP['../assets/map/' + f] || (() => { throw new Error('missing map file ' + f); })();
export const modelUrl = p => MODELS['../assets/models/' + p] || (() => { throw new Error('missing model ' + p); })();
export const textureUrl = n => TEXS[`../assets/textures/ground_${n}.jpg`];
export const fetchJson = async f => (await fetch(mapUrl(f))).json();
export const fetchBuf = async f => new Uint8Array(await (await fetch(mapUrl(f))).arrayBuffer());
export async function loadPng(f) { const bmp = await createImageBitmap(await (await fetch(mapUrl(f))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0); return { n: bmp.width, data: x.getImageData(0, 0, bmp.width, bmp.height).data }; }

/** parse one of our own GLBs (tools/map/glb.py): returns { name, positions, normals, indices } with indices reversed for Babylon's right-handed scene (see terrain.js) */
export function parseMapGlb(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), jl = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl))), bin = u8.byteOffset + 20 + jl + 8, prim = j.meshes[0].primitives[0];
  const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array, n = a.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 })[a.type];
    return new T(u8.buffer.slice(bin + v.byteOffset, bin + v.byteOffset + n * T.BYTES_PER_ELEMENT)); };
  const idx = Uint32Array.from(acc(prim.indices)); for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  return { name: j.meshes[0].name, positions: acc(prim.attributes.POSITION), normals: acc(prim.attributes.NORMAL), colors: prim.attributes.COLOR_0 !== undefined ? acc(prim.attributes.COLOR_0) : null, indices: idx };
}
export function meshFromGlb(scene, g, name = g.name) { const vd = new B.VertexData(); vd.positions = g.positions; vd.normals = g.normals; vd.indices = g.indices; if (g.colors) vd.colors = g.colors; const m = new B.Mesh(name, scene); vd.applyToMesh(m); return m; }

/** a pack model -> { parts: [{ vd (baked node transform), color, tex, name }], min, max } without ever adding nodes to the scene */
const cache = new Map();
export function loadModel(scene, path) {
  if (cache.has(path)) return cache.get(path);
  const p = (async () => {
    let buf = new Uint8Array(await (await fetch(modelUrl(path))).arrayBuffer()); const dv = new DataView(buf.buffer), jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + jl)));
    if (json.images?.some(im => im.uri)) { const dir = path.slice(0, path.lastIndexOf('/') + 1); json.images.forEach(im => { if (im.uri) im.uri = new URL(modelUrl(dir + im.uri), location.href).href; });
      let js = new TextEncoder().encode(JSON.stringify(json)); const pad = (4 - js.length % 4) % 4; if (pad) { const t = new Uint8Array(js.length + pad).fill(0x20); t.set(js); js = t; }
      const rest = buf.subarray(20 + jl), out = new Uint8Array(20 + js.length + rest.length), ov = new DataView(out.buffer); out.set(buf.subarray(0, 20)); out.set(js, 20); out.set(rest, 20 + js.length); ov.setUint32(8, out.length, true); ov.setUint32(12, js.length, true); buf = out; }
    const c = await B.LoadAssetContainerAsync(buf, scene, { pluginExtension: '.glb' }), parts = []; let mn = new B.Vector3(1e9, 1e9, 1e9), mx = new B.Vector3(-1e9, -1e9, -1e9);
    for (const m of c.meshes) { if (!(m instanceof B.Mesh) || !m.getTotalVertices() || m.name.startsWith('COL_')) continue; m.computeWorldMatrix(true); const vd = B.VertexData.ExtractFromMesh(m, true, true); vd.transform(m.getWorldMatrix());
      const mat = m.material; parts.push({ vd, name: mat?.name || m.name, color: mat?.albedoColor?.clone?.() || new B.Color3(0.5, 0.5, 0.5), tex: mat?.albedoTexture || null });
      const p = vd.positions; for (let i = 0; i < p.length; i += 3) { mn.x = Math.min(mn.x, p[i]); mn.y = Math.min(mn.y, p[i + 1]); mn.z = Math.min(mn.z, p[i + 2]); mx.x = Math.max(mx.x, p[i]); mx.y = Math.max(mx.y, p[i + 1]); mx.z = Math.max(mx.z, p[i + 2]); } }
    c.meshes.forEach(m => m.dispose(true, false)); return { parts, min: mn, max: mx, c }; })();
  cache.set(path, p); return p;
}
