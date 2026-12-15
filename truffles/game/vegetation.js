// Truffle Wood: vegetation.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import { Tree } from '@dgreenheck/ez-tree';
import { CHESTS, chestBushes } from '../chests.js';
import { st } from './state.js';
import { GLOW, WRAP, csm, lin, mat4, params, scene, setInstances, toMesh } from './scene.js';
import { canopyTex, pbr } from './world.js';

// ---------- ground + grass ----------
const R = 35; // the grove's own grass (valley grass starts at grove.r - 2 = 34; the valley terrain is the ground now)
// (the old 100 m ground disc is gone: valley.js terrain is the ground)

// grass (owner: "not that simple"). Refs: Ghost of Tsushima procedural grass (GDC 2021: blades bent by height, gathered in clumps that share
// height/colour/lean), the Ghibli-style grass shader tutorials (root-to-tip gradient, curved tapered blades), BotW (blades take the ground's
// colour). Curved, tapered blades with N segments, built per LOD (N = 4 near, 2 mid, 1 far); a few taller seed-head stalks.
const bladeGeoN = N => { const w = 0.03, h = 0.15, pos = [], nor = [], col = [], idx = [];
  const dark = new THREE.Color(0x4a5622), mid = new THREE.Color(0x8f9a3e), tip = new THREE.Color(0xdccb6c), c = new THREE.Color();
  for (let i = 0; i <= N; i++) { const t = i / N, y = h * t * (1 - 0.1 * t * t), z = 0.32 * h * t * t, dy = h * (1 - 0.3 * t * t), dz = 0.64 * h * t, l = Math.hypot(dy, dz);
    const half = i === N ? 0 : w * Math.pow(1 - t, 0.75) * (1 + 0.25 * Math.sin(t * Math.PI)); // tapered, a little fuller in the middle
    c.copy(t < 0.5 ? dark : mid).lerp(t < 0.5 ? mid : tip, t < 0.5 ? t * 2 : (t - 0.5) * 2);
    const nx = 0, ny = 0.75 + 0.25 * (-dz / l), nz = 0.25 * (dy / l); // mostly up (takes the ground's light) + a bit of the bend's own normal
    const pts = i === N ? [0] : [-half, half]; for (const x of pts) { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c.r, c.g, c.b); } }
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const a = (N - 1) * 2; idx.push(a, a + 1, a + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; };
const seedGeo = (() => { const pos = [], col = [], idx = [], stalk = new THREE.Color(0x9a9050), head = new THREE.Color(0xe2cf92), H = 0.42, w = 0.006;
  for (const [y, z, x, c] of [[0, 0, w, stalk], [H * 0.5, 0.03, w * 0.8, stalk], [H * 0.82, 0.08, w * 0.6, stalk]]) { pos.push(-x, y, z, x, y, z); col.push(...c.toArray(), ...c.toArray()); }
  pos.push(-0.016, H * 0.88, 0.09, 0.016, H * 0.88, 0.09, 0, H * 1.05, 0.11); col.push(...head.toArray(), ...head.toArray(), ...head.toArray()); // the seed head
  idx.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6, 6, 7, 8);
  pos.splice(18, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(pos.length / 3).fill(0).flatMap(() => [0, 1, 0]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; })();
const GRASS = +(params.get('grass') || 170000);
const grassMat = pbr('grassM', { twoSided: true, translucent: 0.3, glow: GLOW * 0.9, sway: 0.15, wrap: WRAP, ground: 'surfaceAlbedo *= groundTint(vPositionW.xz, uDetail * 0.75);' }); // blades take the ground's tint below them
const GRASS_LOD = [[4, 11], [2, 24], [1, 1e9]]; // [segments, used while the chunk is nearer than this (m)]
const bladeLODGeo = GRASS_LOD.map(([n]) => bladeGeoN(n));

// ---------- trees + bushes: ez-tree, converted ----------
const imgSrc = (t) => t?.image?.src || t?.source?.data?.src;
const TREE_TINTS = [0xff8a3a, 0xffb347, 0xe0502e, 0xffc860], BUSH_TINTS = [0xc8a040, 0xd87a35, 0x9aa040];
const trees3 = TREE_TINTS.map((tint, k) => { const t = new Tree(); t.loadPreset(k % 2 ? 'Oak Medium' : 'Oak Large'); t.options.seed = 1000 + k * 77;
  t.options.leaves.tint = tint; t.options.bark.tint = 0xc8b8a8; t.generate(); return t; });
// LOD for the 40 ring trees (31-40 m away, in fog): same seed and shape, about half the leaf cards, each a bit bigger
const farTrees3 = TREE_TINTS.map((tint, k) => { const t = new Tree(); t.loadPreset(k % 2 ? 'Oak Medium' : 'Oak Large'); t.options.seed = 1000 + k * 77;
  t.options.leaves.tint = tint; t.options.bark.tint = 0xc8b8a8; t.options.leaves.count = Math.max(2, Math.round(t.options.leaves.count * 0.45)); t.options.leaves.size *= 1.35; t.generate(); return t; });
const bushes3 = ['Bush 1', 'Bush 2', 'Bush 3'].map((name, k) => { const t = new Tree(); t.loadPreset(name); t.options.seed = 300 + k; t.options.leaves.tint = BUSH_TINTS[k]; t.generate(); return t; });
// three's TextureLoader only sets texture.image once loaded: wait for the ez-tree data URLs
await new Promise(res => { const ok = () => [...trees3, ...farTrees3, ...bushes3].every(t => imgSrc(t.leavesMesh.material.map) && imgSrc(t.branchesMesh.material.map)) ? res() : setTimeout(ok, 20); ok(); });
function convertTree(t, name, tint, { leafEmissive, barkEmissive, barkColor, leafShadow = true, barkShadow = true }) {
  const lm3 = t.leavesMesh.material, bm3 = t.branchesMesh.material;
  const leafT = new B.Texture(imgSrc(lm3.map), scene); leafT.anisotropicFilteringLevel = 8;
  const leaves = toMesh(name + 'Leaves', t.leavesMesh.geometry);
  leaves.material = pbr(name + 'LeavesM', { color: tint, tex: leafT, alpha: true, twoSided: true, translucent: 0.4, glow: GLOW * 1.3, swayTree: 0.18, emissive: leafEmissive, wrap: WRAP * 0.6 });
  const barkT = new B.Texture(imgSrc(bm3.map), scene); barkT.vScale = bm3.map.repeat.y; barkT.uScale = bm3.map.repeat.x;
  const branches = toMesh(name + 'Bark', t.branchesMesh.geometry);
  const bm = pbr(name + 'BarkM', { color: barkColor, tex: barkT, rough: 0.9, emissive: barkEmissive, wrap: WRAP * 0.4 });
  if (bm3.normalMap) { const n = new B.Texture(imgSrc(bm3.normalMap), scene); n.vScale = barkT.vScale; n.uScale = barkT.uScale; bm.bumpTexture = n; }
  branches.material = bm;
  for (const m of [leaves, branches]) { m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; }
  if (leafShadow) csm.addShadowCaster(leaves); if (barkShadow) csm.addShadowCaster(branches);
  return { h: new THREE.Box3().setFromObject(t).max.y, trunkR: +(t.options.branch.radius[0] ?? t.options.branch.radius['0'] ?? 1), leaves, branches, mats: [] };
}
const treeVariants = trees3.map((t, k) => convertTree(t, 'tree' + k, TREE_TINTS[k], { leafEmissive: lin(TREE_TINTS[k]).scale(0.12), barkEmissive: lin(0x2a1d14), barkColor: 0xc8b8a8 }));
const farVariants = farTrees3.map((t, k) => convertTree(t, 'treeFar' + k, TREE_TINTS[k], { leafEmissive: lin(TREE_TINTS[k]).scale(0.12), barkEmissive: lin(0x2a1d14), barkColor: 0xc8b8a8 }));
const bushVariants = bushes3.map((t, k) => convertTree(t, 'bush' + k, BUSH_TINTS[k], { leafEmissive: lin(BUSH_TINTS[k]).scale(0.16), barkColor: t.options.bark.tint, barkShadow: false }));
const trees = [];
function tree(x, z, k, far = false) {
  const v = treeVariants[k % treeVariants.length], s = (7 + Math.random() * 2.5) / v.h;
  (far ? farVariants[k % farVariants.length] : v).mats.push(mat4(new THREE.Vector3(x, 0, z), new THREE.Euler(0, Math.random() * 6.28, 0), s));
  trees.push({ position: new THREE.Vector3(x, 0, z), s, trunkR: v.trunkR, crown: new THREE.Vector3(x, v.h * s * 0.72, z), crownR: v.h * s * 0.3 });
}
// a grove between the start point and the sun, plus a clearing behind the player
const spots = [[-6, -10], [3, -14], [9, -8], [-12, -18], [0, -24], [14, -20], [-18, -8], [20, -4], [-4, -32], [10, -32], [-22, -26], [24, -16], [-26, 4], [26, 10]];
spots.forEach(([x, z], i) => tree(x, z, i));
// darker, cooler ground under the canopies (ground, grass and path edges read this map); world [-50,50]^2 -> 256 px
function drawCanopy() { const x = canopyTex.getContext(); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
  for (const t of trees) { const cx = (t.position.x + 50) / 100 * 256, cy = (50 - t.position.z) / 100 * 256, /* canvas rows run to -z in the sampled texture (checked) */ r = t.crownR * 1.15 / 100 * 256;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.6, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
  canopyTex.update(false); }
// forest ring around the edge, plus a dense bush hedge closing the walkable area and a few bushes inside
drawCanopy();
const bush = (x, z, sz) => { const v = bushVariants[Math.floor(Math.random() * 3)]; v.mats.push(mat4(new THREE.Vector3(x, 0, z), new THREE.Euler(0, Math.random() * 6.28, 0), sz / v.h)); };
// (the edge hedge and tree ring are gone: the grove opens onto the valley)
for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28, r = 12 + Math.random() * 18; bush(Math.cos(a) * r, Math.sin(a) * r - 4, 0.9 + Math.random() * 0.7); }
for (const c of CHESTS) for (const b of chestBushes(c)) bush(b.x, b.z, b.s); // cover for the log chest (chests.js)
for (const v of [...treeVariants, ...farVariants, ...bushVariants]) { setInstances(v.leaves, v.mats); setInstances(v.branches, v.mats); if (!v.mats.length) { v.leaves.setEnabled(false); v.branches.setEnabled(false); } } // (no ring trees now: an empty thin-instance mesh would draw its template)

// dirt path from the clearing into the wood (also its own footstep sound)
const PATH = [[3, 15], [1, 9], [-1, 3], [-2, -4], [0, -12], [5, -20], [6, -30]];
let pathPts;
{ const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0.006, z))), N = 120, pos = [], idx = [];
  const uvs = [], len = curve.getLength();
  for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N), tg = curve.getTangent(i / N), sd = new THREE.Vector3(-tg.z, 0, tg.x).normalize(), w = (0.9 + Math.sin(i * 0.7) * 0.15) * 1.4;
    pos.push(p.x + sd.x * w, 0.006, p.z + sd.z * w, p.x - sd.x * w, 0.006, p.z - sd.z * w); uvs.push(0, i / N * len, 1, i / N * len); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  // path look (all in the shader): value drifts along its length, two worn lighter ruts, damp darker edges, mottling, pebbles,
  // and the outer ~30% of the (widened) ribbon fades into the ground's own tinted colour, so there's no hard border; grass grows over that fade
  const white = new B.DynamicTexture('pathUV', { width: 4, height: 4 }, scene, false); { const x = white.getContext(); x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); white.update(); }
  const GA = lin(0x7c8a3a), ga = `vec3(${GA.r.toFixed(4)}, ${GA.g.toFixed(4)}, ${GA.b.toFixed(4)})`;
  const m = toMesh('path', g); m.material = pbr('pathM', { color: 0x8a6a48, twoSided: true, wrap: WRAP, tex: white, ground: `
    float pd = abs(vMainUV1.x - 0.5) * 2.; float pl = vMainUV1.y; vec2 pw = vPositionW.xz;
    vec3 pc = surfaceAlbedo * (0.78 + 0.32 * gvn(vec2(pl * 0.22, 3.7)));
    float rut = exp(-pow((pd * 1.4 - 0.42) / 0.14, 2.));
    pc *= 1. + 0.14 * rut;
    pc *= mix(1., 0.66, smoothstep(0.42, 0.7, pd));
    pc *= mix(1., 0.88 + 0.24 * gvn(pw * 3.1), uDetail * (1. - 0.6 * rut));
    vec2 pq = pw * 11.; vec2 pi = floor(pq); vec2 pf = fract(pq) - 0.5 - (vec2(gh21(pi + 1.7), gh21(pi + 9.2)) - 0.5) * 0.5;
    float peb = step(0.82, gh21(pi)) * smoothstep(0.13, 0.09, length(pf));
    pc = mix(pc, pc * vec3(1.45, 1.4, 1.35), peb * (1. - smoothstep(0.6, 0.75, pd)));
    float spk = step(0.93, gh21(floor(pw * 34.))); pc *= 1. - 0.25 * spk * uDetail;
    surfaceAlbedo = mix(pc, ${ga} * groundTint(pw, uDetail), smoothstep(0.66, 0.98, pd));` });
  m.receiveShadows = true; m.material.zOffset = -1;
  pathPts = Array.from({ length: 200 }, (_, i) => curve.getPoint(i / 199)); }
const onPath = (x, z) => pathPts.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.9);
const underTree = (x, z) => trees.some(t => (t.position.x - x) ** 2 + (t.position.z - z) ** 2 < 16);

export { GRASS, GRASS_LOD, R, bladeLODGeo, bushVariants, farVariants, grassMat, onPath, seedGeo, spots, treeVariants, trees, underTree };
