// Truffle Wood: zones.js - truffles in every zone of the valley (owner: "most of the map must be playable truffle ground").
// The grove keeps its own 406 truffles (truffles.js, T). Everywhere else in the valley, truffles grow in clusters at grove density:
// the grove has 14 trees x 28 truffles in a 35 m disc (~0.105 / m2), so here one 28-truffle cluster per CELL x CELL cell (~0.10 / m2).
// Data for the whole map is generated once at load (seeded per cell, so it never changes between loads); meshes are a fixed pool of
// thin instances refilled with the clusters near the camera ("chunk streaming": far zones cost no meshes, draw calls stay constant).
// Ids survive terrain edits: a truffle's id is cell * 32 + k, assigned before any rejection test (water, slope, bounds, grove).
// Save: G.zones[zoneId] = { picked: [ids], digHP: { id: hp }, treeHarvest: { clusterId: n } } (the grove keeps G.picked / G.digHP / G.treeHarvest).
// Zone 2+ only streams (so can only be seen or dug) once unlocked: see zoneOpen().
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import * as S from '../sim.js';
import { st } from './state.js';
import { o, scene, toMesh } from './scene.js';
import { GX, GZ, ZONE_NAME, groundAt, groveNode, valley, walkable } from './world.js';
import { T, VARIANTS, dirt, drawTruffle, glowMat, ink, instBuf, putM, tGeos, tMat } from './truffles.js';
import { DECOR_AT, decorate, holes, mounds } from './props.js';
import { G } from './save.js';

const CELL = 16.6, PER = 28, LIVE_R = 52, MOVE = 6; // cell (m), truffles per cluster, stream radius around the camera (m), re-stream step (m)
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- save records, keyed by zone
G.zones ||= {};
const rec = z => G.zones[z] ||= { picked: [], digHP: {}, treeHarvest: {} };
const pickedSet = {}; // zone -> Set of ids (runtime mirror of rec(z).picked)
const picked = z => pickedSet[z] ||= new Set(rec(z).picked);

// ---------- unlocks (live: zone 2 appears as soon as the bridge is repaired)
// 1 Truffle Wood and 0 The Wilds: open. 2 Riverside: the bridge. 4 Misty Pines (cliff path, needs jump): once you own Jump.
// 3 Bramble Hollow: its unlock is still TBD in world.js, so it stays closed (except ?explore, G.zonesOpen).
function zoneOpen(z) { if (G.zonesOpen || z <= 1) return true; if (z === 2) return !!G.bridge; if (z === 4) return S.level(G, 'jump') > 0; return false; }

// ---------- generation (world coords for the valley queries, stored grove-local like T)
const t0 = performance.now();
const HALF = valley.half || 250, NC = Math.ceil(2 * HALF / CELL), GR = valley.grove;
const clusters = [], byCell = new Map(), totals = {};
const slope = (x, z) => { const e = 0.6; return Math.max(Math.abs(valley.terrainAt(x + e, z) - valley.terrainAt(x - e, z)), Math.abs(valley.terrainAt(x, z + e) - valley.terrainAt(x, z - e))) / (2 * e); };
for (let cj = 0; cj < NC; cj++) for (let ci = 0; ci < NC; ci++) {
  const cid = cj * NC + ci, rng = mulberry32(cid * 7919 + 1013);
  const cx = -HALF + (ci + 0.15 + rng() * 0.7) * CELL, cz = -HALF + (cj + 0.15 + rng() * 0.7) * CELL, zone = valley.zoneAt(cx, cz);
  const ts = [];
  for (let k = 0; k < PER; k++) {
    const a = rng() * 6.28, r = 0.7 + Math.pow(rng(), 0.8) * 3.2, s = 0.08 * (0.85 + rng() * 0.35), rx = rng(), ry = rng() * 6.28, rz = rng(); // drawn before any rejection: ids stay stable
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.hypot(x - GR.x, z - GR.z) < GR.r + 1.5) continue; // the grove has its own truffles
    if (valley.zoneAt(x, z) !== zone || !walkable(x, z) || valley.heightAt(x, z) > valley.terrainAt(x, z) + 0.01 || slope(x, z) > 0.7) continue; // other zone, water/outside, bridge deck, steep
    const lx = x - GX, lz = z - GZ, n = cid * 32 + k;
    ts.push({ x: lx, z: lz, y: groundAt(lx, lz), s, rot: new THREE.Euler(rx, ry, rz), n, v: (cid + k) % VARIANTS, i: -1, alive: true, kind: 'black', zone, cl: null });
  }
  if (!ts.length) continue;
  const c = { id: cid, zone, x: cx - GX, z: cz - GZ, y: groundAt(cx - GX, cz - GZ), ts }; ts.forEach(t => { t.cl = c; }); clusters.push(c); byCell.set(cid, c);
  totals[zone] = (totals[zone] || 0) + ts.length;
}
let zoneCount = 0; for (const c of clusters) for (const t of c.ts) { zoneCount++; if (picked(t.zone).has(t.n)) t.alive = false; t.kind = S.rollKind(G); }
console.log(`[zones] ${zoneCount} truffles in ${clusters.length} clusters, generated in ${(performance.now() - t0) | 0} ms`, totals);
// mushrooms / wildflowers on clusters you've harvested (same thresholds as the grove's trees)
for (const c of clusters) { const n = rec(c.zone).treeHarvest[c.id] || 0; DECOR_AT.forEach((at, lv) => { if (n >= at) decorate(-1, lv + 1, false, [c.x, c.z, c.y]); }); }

// ---------- the instance pool (one set of meshes for all zones)
const pool = { im: [], ink: [], glow: [] }, cap = Array(VARIANTS).fill(0);
const ZERO = (() => { o.position.set(0, -50, 0); o.scale.setScalar(0); o.updateMatrix(); return o.matrix.elements.slice(); })();
const mk = (name, geo, mat, color) => { const m = toMesh(name, geo); m.material = mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.parent = groveNode; m.color = color; return m; };
const alloc = (m, n) => { const a = new Float32Array(n * 16); for (let i = 0; i < n; i++) a.set(ZERO, i * 16); instBuf(m, 'matrix', a, 16); if (m.color) instBuf(m, 'color', new Float32Array(n * 4).fill(1), 4); };
for (let v = 0; v < VARIANTS; v++) {
  pool.im[v] = mk('zTruffle' + v, tGeos[v], tMat, true); pool.im[v].receiveShadows = true;
  pool.ink[v] = mk('zTruffleInk' + v, tGeos[v], ink, false);
  pool.glow[v] = mk('zTruffleGlow' + v, tGeos[v], glowMat, true); pool.glow[v].useVertexColors = false; pool.glow[v].renderingGroupId = 1; pool.glow[v].setEnabled(false);
}
// dirt patch, hole and mound: copies of the grove meshes' vertex data (each pool mesh needs its own geometry: thin-instance buffers live on it)
const copyOf = (name, src) => { const m = new B.Mesh(name, scene); B.VertexData.ExtractFromMesh(src).applyToMesh(m); m.material = src.material; m.receiveShadows = true;
  m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.parent = groveNode; return m; };
const extra = { dirt: copyOf('zDirt', dirt), holes: copyOf('zHoles', holes), mounds: copyOf('zMounds', mounds) };
const ecap = { n: 0 };
function grow(v, n) { if (n <= cap[v]) return; cap[v] = Math.max(n, Math.ceil(cap[v] * 1.5), 64); for (const k of ['im', 'ink', 'glow']) alloc(pool[k][v], cap[v]); }
function growExtra(n) { if (n <= ecap.n) return; ecap.n = Math.max(n, Math.ceil(ecap.n * 1.5), 256); for (const m of Object.values(extra)) alloc(m, ecap.n); }
for (let v = 0; v < VARIANTS; v++) grow(v, 64); growExtra(256);
for (const m of [...pool.im, ...pool.ink, ...pool.glow, ...Object.values(extra)]) m.thinInstanceCount = 1; // one zero-size instance: shaders compile at load

// ---------- streaming: refill the pool with the open clusters within LIVE_R of the camera
let live = [], liveKey = '', last = { x: 1e9, z: 1e9 }, openSig = '';
// ground decals lie on the terrain: tilted to its normal (flat discs half-buried on slopes otherwise)
const UP = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), qy = new THREE.Quaternion();
function drawExtra(t, j) {
  const e = 0.25; nrm.set(groundAt(t.x - e, t.z) - groundAt(t.x + e, t.z), 2 * e, groundAt(t.x, t.z - e) - groundAt(t.x, t.z + e)).normalize();
  o.quaternion.setFromUnitVectors(UP, nrm).multiply(qy.setFromAxisAngle(UP, t.rot.y));
  o.position.set(t.x, t.y + 0.012, t.z); o.scale.setScalar(1.15); o.updateMatrix(); putM(extra.dirt, j);
  const on = !t.alive; o.position.set(t.x, on ? t.y + 0.016 : -50, t.z); o.scale.setScalar(on ? 1 : 0); o.updateMatrix(); putM(extra.holes, j);
  o.position.y = on ? t.y + 0.02 : -50; o.updateMatrix(); putM(extra.mounds, j); o.rotation.set(0, 0, 0); }
function stream(px, pz, force = false) {
  const sig = [0, 1, 2, 3, 4].map(zoneOpen).join();
  if (!force && sig === openSig && Math.hypot(px - last.x, pz - last.z) < MOVE) return; last = { x: px, z: pz }; openSig = sig;
  const near = [], wxp = px + GX, wzp = pz + GZ, c0 = Math.floor((wxp + HALF) / CELL), r0 = Math.floor((wzp + HALF) / CELL), span = Math.ceil(LIVE_R / CELL) + 1;
  for (let cj = r0 - span; cj <= r0 + span; cj++) for (let ci = c0 - span; ci <= c0 + span; ci++) { if (ci < 0 || cj < 0 || ci >= NC || cj >= NC) continue;
    const c = byCell.get(cj * NC + ci); if (c && zoneOpen(c.zone) && Math.hypot(c.x - px, c.z - pz) < LIVE_R) near.push(c); }
  const key = near.map(c => c.id).join();
  if (key === liveKey && !force) return; liveKey = key;
  for (const t of live) t.i = -1;
  live = near.flatMap(c => c.ts);
  const cnt = Array(VARIANTS).fill(0); for (const t of live) cnt[t.v]++;
  for (let v = 0; v < VARIANTS; v++) grow(v, cnt[v]); growExtra(live.length);
  cnt.fill(0); live.forEach((t, j) => { t.i = cnt[t.v]++; t.M = pool; drawTruffle(t); if (t.alive && rec(t.zone).digHP[t.n] != null) st.liftTruffle?.(t); drawExtra(t, j); });
  for (let v = 0; v < VARIANTS; v++) { const n = Math.max(1, cnt[v]); if (!cnt[v]) { for (const k of ['im', 'ink', 'glow']) { o.position.set(0, -50, 0); o.scale.setScalar(0); o.updateMatrix(); putM(pool[k][v], 0); } }
    for (const k of ['im', 'ink', 'glow']) pool[k][v].thinInstanceCount = n; }
  for (const m of Object.values(extra)) { if (!live.length) { o.position.set(0, -50, 0); o.scale.setScalar(0); o.updateMatrix(); putM(m, 0); } m.thinInstanceCount = Math.max(1, live.length); }
}
const holeOf = t => live.indexOf(t);

// ---------- dig hooks (dig.js)
// a zone truffle left the ground: remember it, open the hole, count it toward its cluster (mushrooms at 15, flowers at 45, like grove trees)
function zoneUnearth(t) {
  const r = rec(t.zone); if (!picked(t.zone).has(t.n)) { picked(t.zone).add(t.n); r.picked.push(t.n); }
  const j = holeOf(t); if (j >= 0) drawExtra(t, j);
  const n = r.treeHarvest[t.cl.id] = (r.treeHarvest[t.cl.id] || 0) + 1;
  return { n, at: [t.cl.x, t.cl.z, t.cl.y] };
}
const zoneHP = t => rec(t.zone).digHP;

// ---------- progress for the HUD chip: the zone under the player (zone 1 includes the grove)
function zoneProgress() {
  const p = st.player, z = valley.zoneAt(p.x + GX, p.z + GZ);
  let found = picked(z).size, total = totals[z] || 0;
  if (z === 1) { found += G.picked.length; total += T.length; }
  return { name: ZONE_NAME[z] ?? 'The Wilds', zone: z, found, total, open: zoneOpen(z) };
}

export { clusters, pool as zonePool, stream as streamZones, totals as zoneTotals, zoneHP, zoneOpen, zoneProgress, zoneUnearth };
export const zoneLive = () => live;
