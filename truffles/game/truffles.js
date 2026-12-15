// Truffle Wood: truffles.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import { makeTruffleGeometry } from '../truffle.js';
import { chestColliders } from '../chests.js';
import { st } from './state.js';
import { WRAP, csm, lin, mat4, o, scene, setInstances, toMesh } from './scene.js';
import { pbr } from './world.js';
import { GRASS, GRASS_LOD, R, bladeLODGeo, grassMat, onPath, seedGeo, spots } from './vegetation.js';

// ---------- truffles: data + thin instances (normal, ink outline, "truffle sense" glow) ----------
const VARIANTS = 6;
const tGeos = Array.from({ length: VARIANTS }, (_, i) => { const g = makeTruffleGeometry(i + 1, 5).toNonIndexed(); g.computeVertexNormals(); return g; });
const tMat = pbr('truffleM', { rough: 0.55, wrap: WRAP * 0.6 }); tMat.albedoColor = new B.Color3(1.8, 1.8, 1.8); // vertex colours are very dark in linear; three's toon ramp lifts them, this does the same
const tMatWhite = pbr('truffleWhiteM', { rough: 0.45, wrap: WRAP * 0.3, emissive: lin(0x6a5a30) }); tMatWhite.albedoColor = new B.Color3(3.4, 3.0, 2.2);
const ink = new B.StandardMaterial('ink', scene); ink.disableLighting = true; ink.emissiveColor = lin(0x1a0f08); ink.cullBackFaces = false; // back-face hull outline
const glowMat = new B.StandardMaterial('glow', scene); glowMat.disableLighting = true; glowMat.diffuseColor = B.Color3.Black(); glowMat.emissiveColor = B.Color3.White(); // emissive x per-instance colour glowMat.fogEnabled = false;
glowMat.alpha = 0.85; glowMat.depthFunction = B.Constants.ALWAYS; glowMat.disableDepthWrite = true; // seen through grass and trees
// truffle placement is deterministic (seeded) so picked truffles can be saved by index: once picked they never come back
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const trng = mulberry32(12345);
const truffleSpots = [];
spots.forEach(([x, z], k) => { for (let i = 0; i < 28; i++) { const a = trng() * 6.28, r = 0.7 + Math.pow(trng(), 0.8) * 3.2; truffleSpots.push([x + Math.cos(a) * r, z + Math.sin(a) * r, k]); } });
for (let i = 0; i < 14; i++) truffleSpots.push([(trng() - 0.5) * 3, 3 + trng() * 2.5, -1]);
const T = truffleSpots.map(([x, z, tree], n) => ({ x, z, y: 0, tree, n, v: n % VARIANTS, i: Math.floor(n / VARIANTS), s: 0.08 * (0.85 + trng() * 0.35), rot: new THREE.Euler(trng(), trng() * 6.28, trng()), alive: true, kind: 'black' }));
const counts = Array(VARIANTS).fill(0); T.forEach(t => counts[t.v]++);
const tIM = [], tInk = [], tGlow = [];
// dynamic thin-instance buffers we keep references to; dirty ones are re-uploaded once per frame
const bufs = new Map(), dirty = new Set();
const instBuf = (mesh, kind, arr, stride) => { mesh.thinInstanceSetBuffer(kind, arr, stride, false); bufs.set(mesh.uniqueId + kind, arr); return arr; };
const bufOf = (mesh, kind) => bufs.get(mesh.uniqueId + kind);
const tpl = []; // plain (non-instanced) truffle meshes, cloned for the fly-to-camera pick animation
for (let v = 0; v < VARIANTS; v++) {
  const mk = (name, mat) => { const m = toMesh(name + v, tGeos[v]); m.material = mat; m.alwaysSelectAsActiveMesh = true;
    instBuf(m, 'matrix', new Float32Array(counts[v] * 16), 16); return m; };
  tIM[v] = mk('truffle', tMat); tIM[v].receiveShadows = true; csm.addShadowCaster(tIM[v]);
  instBuf(tIM[v], 'color', new Float32Array(counts[v] * 4).fill(1), 4);
  tInk[v] = mk('truffleInk', ink);
  tGlow[v] = mk('truffleGlow', glowMat); tGlow[v].useVertexColors = false; tGlow[v].renderingGroupId = 1; tGlow[v].setEnabled(false);
  instBuf(tGlow[v], 'color', new Float32Array(counts[v] * 4).fill(1), 4);
  tpl[v] = toMesh('truffleTpl' + v, tGeos[v]); tpl[v].setEnabled(false);
}
scene.setRenderingAutoClearDepthStencil(1, false); // glow group keeps the depth buffer but its material ignores it
const WHITE_TINT = [3.4, 3.0, 2.2, 1], NORMAL_TINT = [1, 1, 1, 1], GLOW_C = (() => { const c = lin(0xffd21f); return [c.r, c.g, c.b, 1]; })(), GLOW_SPECIAL = [1, 1, 1, 1];
const putM = (mesh, i) => { bufOf(mesh, 'matrix').set(o.matrix.elements, i * 16); dirty.add([mesh, 'matrix']); };
// a truffle's instance meshes: the grove's, or the zone pool (zones.js) for streamed zone truffles (t.i < 0: not streamed in, nothing to draw)
const GROVE_M = { im: tIM, ink: tInk, glow: tGlow }, MS = t => t.M || GROVE_M;
function drawTruffle(t, grow = 1) {
  if (t.i < 0) return; const M = MS(t), k = t.alive ? grow : 0;
  o.position.set(t.x, t.y + t.s * 0.45 * k, t.z); o.rotation.copy(t.rot); o.scale.setScalar(t.s * k); o.updateMatrix(); putM(M.im[t.v], t.i);
  o.scale.setScalar(t.s * 1.05 * k); o.updateMatrix(); putM(M.ink[t.v], t.i);
  o.scale.setScalar(0); o.updateMatrix(); putM(M.glow[t.v], t.i);
  bufOf(M.im[t.v], 'color').set(t.kind === 'white' ? WHITE_TINT : NORMAL_TINT, t.i * 4);
  bufOf(M.glow[t.v], 'color').set(t.kind === 'white' ? GLOW_SPECIAL : GLOW_C, t.i * 4);
  dirty.add([M.im[t.v], 'color']); dirty.add([M.glow[t.v], 'color']);
}
function flushInstances() { const done = new Set(); for (const [m, k] of dirty) { const id = m.uniqueId + k; if (!done.has(id)) { done.add(id); m.thinInstanceBufferUpdated(k); } } dirty.clear(); }
const dirtGeo = new THREE.CircleGeometry(0.22, 14); dirtGeo.rotateX(-Math.PI / 2);
const dirt = toMesh('dirt', dirtGeo); dirt.material = pbr('dirtM', { color: 0x4a3322, wrap: WRAP }); dirt.receiveShadows = true; dirt.alwaysSelectAsActiveMesh = true; dirt.material.zOffset = -2; dirt.material.zOffsetUnits = -4;
// ground decal heights: ground 0 < path 0.006 < dirt 0.009 < hole 0.011 < mound 0.015. (The dirt used to sit *below* the path at
// 0.004 and relied on zOffset alone, which is slope-scaled: it held at grazing angles far away but vanished looking down up close.)
setInstances(dirt, T.map(t => mat4(new THREE.Vector3(t.x, 0.009, t.z), new THREE.Euler(), 1 + Math.random() * 0.3)));

let grassTotal = 0; // blades are in random order, so lowering thinInstanceCount thins the lawn evenly
// grass in clumps (Ghost of Tsushima): each clump shares a height, a tint and leans outward from its centre; blades skip truffle spots, the
// path and the chest rocks. Chunked 14 m so far chunks are frustum-culled and each picks a LOD by distance (updateGrassLOD).
const GCH = 14, grassChunks = [];
{ const cell = new Map(), key = (x, z) => `${Math.floor(x)},${Math.floor(z)}`, solid = chestColliders();
  for (const [x, z] of truffleSpots) { const k = key(x, z); (cell.get(k) || cell.set(k, []).get(k)).push([x, z]); }
  const byChunk = new Map(), tint = new THREE.Color(), ct = new THREE.Color(); let n = 0, ci = 0;
  const put = (k, kind, px, pz, m, c) => { let ch = byChunk.get(k); if (!ch) byChunk.set(k, ch = { b: [], s: [], cx: (Math.floor(px / GCH) + 0.5) * GCH, cz: (Math.floor(pz / GCH) + 0.5) * GCH }); (kind ? ch.s : ch.b).push(m, c); };
  // Voronoi clumps (as in Tsushima): blades are spread evenly, each belongs to the nearest jittered clump centre (0.55 m grid), so coverage
  // stays even while neighbouring blades share height, tint and lean
  const CL = 0.55, hsh = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  const clumpOf = (x, z) => { const gi = Math.floor(x / CL), gj = Math.floor(z / CL); let best = null, bd = 1e9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = gi + a, j = gj + b, cx = (i + hsh(i, j, 1)) * CL, cz = (j + hsh(i, j, 2)) * CL, d = (x - cx) ** 2 + (z - cz) ** 2;
      if (d < bd) { bd = d; best = [i, j, cx, cz]; } } return best; };
  while (n < GRASS && ci < GRASS * 1.5) { ci++;
    const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.7) * R, px = Math.cos(a) * r, pz = Math.sin(a) * r;
    let skip = false; for (let dx = -1; dx <= 1 && !skip; dx++) for (let dz = -1; dz <= 1 && !skip; dz++) for (const [x, z] of cell.get(key(px + dx, pz + dz)) || []) if ((px - x) ** 2 + (pz - z) ** 2 < 0.09) { skip = true; break; }
    if (skip || (px > -4 && px < 8 && pz > -32 && pz < 17 && onPath(px, pz)) || solid.some(c => (px - c.x) ** 2 + (pz - c.z) ** 2 < (c.r + 0.05) ** 2)) continue;
    const [i, j, cx, cz] = clumpOf(px, pz), ch = 0.75 + hsh(i, j, 3) * 0.8, lean = 0.1 + hsh(i, j, 4) * 0.3, f = Math.min(1, Math.hypot(px - cx, pz - cz) / (CL * 0.7));
    ct.setHSL(0.17 + (hsh(i, j, 5) - 0.5) * 0.07, 0.46 + hsh(i, j, 6) * 0.12, 0.45 + hsh(i, j, 7) * 0.13);
    const out = Math.atan2(px - cx, pz - cz); // bend direction (+z local) points away from the clump centre
    o.position.set(px, 0, pz); o.rotation.set(-lean * f, out + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.2, 'YXZ');
    o.scale.set(0.7 + Math.random() * 0.5, ch * (1.15 - 0.4 * f) * (0.7 + Math.random() * 0.5), 1); o.updateMatrix();
    tint.copy(ct).offsetHSL(0, 0, (Math.random() - 0.5) * 0.06).multiplyScalar(1.4);
    put(key(px / GCH, pz / GCH), 0, px, pz, o.matrix.elements.slice(), [tint.r, tint.g, tint.b, 1]); n++;
    if (Math.random() < 0.006) { o.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * 6.28, (Math.random() - 0.5) * 0.3); o.scale.setScalar(0.8 + Math.random() * 0.5); o.updateMatrix(); // seed-head stalks
      put(key(px / GCH, pz / GCH), 1, px, pz, o.matrix.elements.slice(), [tint.r * 0.95, tint.g * 0.95, tint.b * 0.95, 1]); } }
  for (const ch of byChunk.values()) { const nb = ch.b.length / 2, ns = ch.s.length / 2, mb = new Float32Array(nb * 16), cb = new Float32Array(nb * 4);
    for (let i = 0; i < nb; i++) { mb.set(ch.b[i * 2], i * 16); cb.set(ch.b[i * 2 + 1], i * 4); }
    const lods = bladeLODGeo.map((g, l) => { const m = toMesh('grass', g); m.material = grassMat; m.receiveShadows = true; m.isPickable = false;
      m.thinInstanceSetBuffer('matrix', mb, 16, true); m.thinInstanceSetBuffer('color', cb, 4, true); m.thinInstanceRefreshBoundingInfo(false); m.setEnabled(l === GRASS_LOD.length - 1); return m; });
    let seeds = null; if (ns) { const ms = new Float32Array(ns * 16), cs = new Float32Array(ns * 4); for (let i = 0; i < ns; i++) { ms.set(ch.s[i * 2], i * 16); cs.set(ch.s[i * 2 + 1], i * 4); }
      seeds = toMesh('grassSeed', seedGeo); seeds.material = grassMat; seeds.receiveShadows = true; seeds.isPickable = false; seeds.thinInstanceSetBuffer('matrix', ms, 16, true); seeds.thinInstanceSetBuffer('color', cs, 4, true); seeds.thinInstanceRefreshBoundingInfo(false); }
    grassChunks.push({ cx: ch.cx, cz: ch.cz, n: nb, ns, lods, seeds, lod: GRASS_LOD.length - 1 }); }
  grassTotal = n; o.rotation.order = 'XYZ'; /* the shared helper goes back to its usual order */ }
function updateGrassLOD(x, z) { for (const c of grassChunks) { const dx = Math.max(0, Math.abs(x - c.cx) - GCH / 2), dz = Math.max(0, Math.abs(z - c.cz) - GCH / 2), d = Math.hypot(dx, dz);
  const l = GRASS_LOD.findIndex(([, max]) => d < max); if (l !== c.lod) { c.lods[c.lod].setEnabled(false); c.lods[l].setEnabled(true); c.lod = l; } } }
function setGrassDensity(k) { for (const c of grassChunks) { const n = Math.max(1, Math.round(c.n * k)); c.lods.forEach(m => { m.thinInstanceCount = n; }); if (c.seeds) c.seeds.thinInstanceCount = Math.max(1, Math.round(c.ns * k)); } }

export { MS, T, VARIANTS, dirt, drawTruffle, ink, flushInstances, glowMat, instBuf, putM, setGrassDensity, tGeos, tGlow, tIM, tInk, tMat, tMatWhite, tpl, updateGrassLOD };
