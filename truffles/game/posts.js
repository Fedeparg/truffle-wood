// Truffle Wood: posts.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import * as S from '../sim.js';
import { sfx } from '../sound.js';
import { crateParts } from '../pig-anims.js';
import { st } from './state.js';
import { cam, csm, engine, o, params, refreshShadows, scene, toMesh } from './scene.js';
import { GY, groveNode, wx, wz } from './world.js';
import { tGeos, tMat } from './truffles.js';
import { CART, bakeGroup, lam } from './props.js';
import { G, save, ui } from './save.js';
import { player } from './input.js';
Object.defineProperties(st, { postE: { get: () => postE } });

// ---------- truffle pigs: found asleep at spots in the wood, hired with coins, then work on their own (DESIGN §12) ----------
// Rules (owner): every animation has a reason; pigs are rare and placed by data; every number that an upgrade will touch is a
// per-pig stat. Two roles:
//  - digger (pink): digs inside pig.radius of its home into the wicker basket on its back; a full basket (pig.basketCap)
//    becomes a crate right where it stands; nothing left in range -> a partial basket becomes a crate there, then it sleeps at home.
//  - hauler (potbelly): fetches crates lying within pig.radius of its home, pig.crates at a time, and sells them at the cart.
// Crates are their own saved objects (G.crates); the player can carry one too (E). Everything keys off pig.home ("Follow me" later).
// Created after the static-mesh freeze above (pigs move). Pigs and crates don't cast into the static shadow map; pigs get a blob decal.
// Placement is data: pigs are rare (5-8 in the whole game), none in zone 1 (owner). Zone-2 entries go here when zone 2 exists.
// { id, zone, x, z, ry (facing), kind, role, cost (coins), asleep }
const PIG_SPOTS = [];
// DEV: ?pigs (implied by ?preset=mid) spawns two test pigs at the old zone-1 spots to try hiring, digging, hauling, petting and sounds
const DEV_PIG_SPOTS = [
  { id: 'test-pink', zone: 1, x: -3.6, z: -8.4, ry: 2.4, kind: 'pink', role: 'digger', cost: 40, asleep: true }, // by the path, ~17 m from spawn
  { id: 'test-potbelly', zone: 1, x: -13.6, z: -16.2, ry: 0.9, kind: 'potbelly', role: 'hauler', cost: 120, asleep: true }]; // deeper in the grove
const zoneOpen = G.zone || 1; // zones beyond 1 aren't built yet
const activeSpots = (params.has('pigs') ? DEV_PIG_SPOTS : PIG_SPOTS).filter(sp => sp.zone <= zoneOpen);
// Per-pig stats live on each pig (pig upgrades will raise them); these are the starting values per role.
const PIG_BASE = {
  digger: { radius: 10, digTime: 2, walkSpeed: 2.2, basketCap: 8, luck: 0 }, // basketCap = crate size: a crate is exactly one full basket
  hauler: { radius: 30, walkSpeed: 2.2, crates: 1 },                          // radius: how far from home it fetches crates
};
const PIG_SCALE = 0.55, SLOTS = 12; // SLOTS: lumps a basket/crate can show (a bigger basketCap still works, the pile just stops growing)
const PIG_PITCH = { pink: 1.15, potbelly: 0.8 }, HAULER_DOZE = 20, CARRY_SLOW = 0.85;

// ---------- selling posts: the cart plus buyer's stands you open with coins (owner idea). Data-driven; open ones saved in G.posts.
// The stall-tier bonus stays global (lifetime earnings). Haulers deliver to the nearest open post.
// { id, zone, x, z, ry (stand faces +z rotated by ry), cost (coins; 0 = open from the start), cart? }
const SELL_POSTS = [
  { id: 'cart', zone: 1, x: CART.x, z: CART.z, cost: 0, cart: true, spot: [CART.x - 1.7, CART.z - 1.6] }, // spot: where haulers unload
  { id: 'grove-stand', zone: 1, x: 8.3, z: -24.5, ry: -Math.PI / 2, cost: 150 }];                      // beside the path, deep in the grove
G.posts ||= ['cart'];
const posts = SELL_POSTS.filter(sp => sp.zone <= (G.zone || 1)).map(sp => {
  const post = { ...sp, open: G.posts.includes(sp.id) };
  if (!sp.cart) { const f = [Math.sin(sp.ry), Math.cos(sp.ry)]; post.spot = [sp.x + f[0] * 1.5, sp.z + f[1] * 1.5];
    // small wooden buyer's stand: counter, posts, a crate of truffles; the striped awning goes up when you open it
    const base = new THREE.Group(), awn = new THREE.Group(), wood = lam(0x9a6a3e), dark = lam(0x5c3d24);
    const add = (g, geo, mat, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m; };
    add(base, new THREE.BoxGeometry(1.6, 0.9, 0.6), wood, 0, 0.45, 0); add(base, new THREE.BoxGeometry(1.75, 0.06, 0.72), dark, 0, 0.93, 0.02);
    for (const sx of [-1, 1]) add(base, new THREE.BoxGeometry(0.08, 2.0, 0.08), dark, sx * 0.8, 1.0, -0.25);
    for (let i = 0; i < 3; i++) { const tr = new THREE.Mesh(tGeos[i], lam(0x4a3020)); tr.scale.setScalar(0.08); tr.position.set(-0.3 + i * 0.25, 1.0, 0.1); base.add(tr); }
    for (let k = 0; k < 6; k++) add(awn, new THREE.BoxGeometry(0.3, 0.04, 0.9), lam(k % 2 ? 0xf0e6d0 : 0x3f8a4a), -0.75 + k * 0.3, 2.0, 0.15, 0).rotation.x = 0.25;
    for (const g of [base, awn]) { g.position.set(sp.x, 0, sp.z); g.rotation.y = sp.ry; g.updateMatrixWorld(true); }
    post.meshes = bakeGroup(base, 'post-' + sp.id); post.awning = bakeGroup(awn, 'postAwn-' + sp.id);
    post.awning.forEach(m => m.setEnabled(post.open)); }
  return post; });
const openPosts = () => posts.filter(q => q.open);
const nearestPost = (x, z, open = true) => { let b = null, bd = 1e9; for (const q of posts) { if (q.open !== open) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return b && { post: b, d: bd }; };
const atPost = () => { const n = nearestPost(player.x, player.z); return n && n.d < 3.6; }; Object.defineProperties(st, { atPost: { get: () => atPost } });
function postPrompt() { const n = nearestPost(player.x, player.z, false); return n && n.d < 2.8 ? `E: open buyer's post (${n.post.cost} 🪙)` : ''; }
function postE() { const n = nearestPost(player.x, player.z, false); if (!n || n.d >= 2.8) return false; const q = n.post;
  if (G.coins < q.cost) { sfx.nope(); ui.toast(`This post opens for ${q.cost} coins (you have ${G.coins})`); return true; }
  G.coins -= q.cost; q.open = true; G.posts.push(q.id); q.awning.forEach(m => m.setEnabled(true)); refreshShadows();
  sfx.buy(); ui.toast("Buyer's post open! You can sell your truffles here now"); ui.hud(); save(); return true; }

// ---- crate visuals: geometry baked once at the origin, cloned per crate; contents are a thin-instanced lump mesh
const crateProto = (() => { const g = new THREE.Group(); for (const [geo, c] of crateParts()) g.add(new THREE.Mesh(geo, lam(c))); // shape shared with the showcase
  const ms = bakeGroup(g, 'crate'); ms.forEach(m => { m.setEnabled(false); csm.removeShadowCaster(m); }); return ms; })();
// lump slots (slot 0 = zero-size instance so an empty pile still renders, i.e. its shader compiles at load)
function lumpSlots(place) { const b = new Float32Array((SLOTS + 1) * 16);
  for (let i = 0; i < SLOTS; i++) { place(i); o.rotation.set(Math.random(), Math.random() * 6, Math.random()); o.updateMatrix(); b.set(o.matrix.elements, (i + 1) * 16); } return b; }
const crateSlots = lumpSlots(i => { o.position.set(((i % 4) - 1.5) * 0.16, 0.1 + Math.floor(i / 8) * 0.07, ((Math.floor(i / 4) % 2) - 0.5) * 0.2); o.scale.setScalar(0.075); });
function lumpMesh(name, slots, parent) { const m = toMesh(name, tGeos[0]); m.material = tMat; m.alwaysSelectAsActiveMesh = true; m.parent = parent;
  m.thinInstanceSetBuffer('matrix', slots.slice(), 16, false); m.thinInstanceCount = 1; return m; }
const cratePool = [];
function crateVisual() { const v = cratePool.pop(); if (v) { v.root.setEnabled(true); return v; }
  const root = new B.TransformNode('crateRoot', scene);
  crateProto.forEach(m => { const c = m.clone('crate'); c.setEnabled(true); c.parent = root; c.position.setAll(0); c.receiveShadows = true; });
  const fill = lumpMesh('crateFill', crateSlots, root); fill.receiveShadows = true; return { root, fill }; }
cratePool.push(Object.assign(crateVisual(), {})); cratePool[0].root.position.y = -5; // one parked spare: compiles at load, reused first

// ---- crate objects. Saved: G.crates = [{ id, x, z, truffles: [kinds] }]; `holder` (runtime): null | 'player' | pig
G.crates ||= [];
const crates = [];
function addCrate(data, pop = false) { const v = crateVisual(), c = { data, v, holder: null, claimedBy: null, pop: pop ? 0 : 1 };
  v.fill.thinInstanceCount = 1 + Math.min(SLOTS, data.truffles.length); v.root.parent = groveNode; v.root.scaling.setAll(pop ? 0.01 : 1);
  v.root.position.set(data.x, 0, data.z); v.root.rotation.set(0, data.ry || 0, 0); crates.push(c); return c; }
function newCrate(x, z, truffles, pop) { const data = { id: (G.crateSeq = (G.crateSeq || 0) + 1), x, z, ry: Math.random() * 3, truffles }; G.crates.push(data); return addCrate(data, pop); }
function removeCrate(c) { crates.splice(crates.indexOf(c), 1); G.crates.splice(G.crates.indexOf(c.data), 1);
  c.v.root.parent = groveNode; c.v.root.setEnabled(false); c.v.root.scaling.setAll(1); cratePool.push(c.v); }
function setHolder(c, h, slot = 0) { c.holder = h; const r = c.v.root;
  if (h && h !== 'player') { r.parent = h.root; r.scaling.setAll(0.7 / PIG_SCALE); const b = h.node.metadata.base; r.position.set(0, b.bodyY + b.bodyScale.y - 0.06 + slot * 0.36 * 0.7 / PIG_SCALE, -0.08); /* on its back, stacked */ r.rotation.set(0, Math.PI / 2, 0); }
  else { r.parent = groveNode; r.scaling.setAll(h ? 0.7 : 1); } }
G.crates.forEach(d => addCrate(d));
// pig wages: crates sell in one batch at the stall rate (local helper for now; the coordinator will move it into sim.js)
function sellTruffles(g, kinds) { const v = Math.round(kinds.reduce((a, k) => a + S.TRUFFLES[k].coins, 0) * S.sellMult(g));
  g.coins += v; g.stats.earned += v; g.stats.sold += kinds.length; return v; }
function floatCoins(v, at, icon = false) { // "+N" rising over a world point (or under the coin chip if that point is off screen); icon: the HUD's coin
  const el = document.createElement('div'); el.textContent = '+' + v; el.className = 'float-coins';
  if (icon) { const svg = document.querySelector('#coins')?.parentElement?.querySelector('svg'); if (svg) { const c = svg.cloneNode(true); c.setAttribute('width', '1.1em'); c.setAttribute('height', '1em'); c.style.cssText = 'vertical-align:-0.15em;margin-left:0.15em'; el.appendChild(c); } }
  const w = engine.getRenderWidth(), h = engine.getRenderHeight(), p = B.Vector3.Project(new B.Vector3(wx(at.x), GY + (at.y ?? 1.2), wz(at.z)), B.Matrix.IdentityReadOnly, scene.getTransformMatrix(), cam.viewport.toGlobal(w, h));
  const on = p.z > 0 && p.z < 1 && p.x > 0 && p.x < w && p.y > 0 && p.y < h, sc = engine.getHardwareScalingLevel();
  el.style.left = (on ? p.x * sc : 80) + 'px'; el.style.top = (on ? p.y * sc : 70) + 'px'; document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('go')); setTimeout(() => el.remove(), 1500); }

export { CARRY_SLOW, HAULER_DOZE, PIG_BASE, PIG_PITCH, PIG_SCALE, SLOTS, activeSpots, atPost, crates, floatCoins, lumpMesh, lumpSlots, nearestPost, newCrate, postPrompt, posts, removeCrate, sellTruffles, setHolder };
