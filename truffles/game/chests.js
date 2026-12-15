// Truffle Wood: chests.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import * as S from '../sim.js';
import { audioStarted, sfx } from '../sound.js';
import { CHESTS, chestPlace, chestRocks, chestLog, chestColliders, floorAt, chestGeos, rockGeos, logGeos, chestOpenPose, OPEN_T } from '../chests.js';
import { st } from './state.js';
import { WRAP, csm, duckMusic, lin, refreshShadows, scene, toMesh } from './scene.js';
import { pbr } from './world.js';
import { T } from './truffles.js';
import { bakeGroup, lam } from './props.js';
import { G, save, ui } from './save.js';
import { REACH, camPos, player, ray, sniffAt, tmp, vy } from './input.js';
import { dirtFlick, liftTruffle } from './dig.js';
import { floatCoins } from './posts.js';
import { bounds, makeModel, nodeLocal } from './assets.js';
Object.defineProperties(st, { tapChest: { get: () => tapChest } });
Object.defineProperties(st, { chestE: { get: () => chestE } });

// ---------- treasure chests (DESIGN §22; layout + collision + open pose in chests.js). Saved: G.chests = opened ids, G.chestHP = buried dig HP.
G.chests ||= []; G.chestHP ||= {};
const chestCols = chestColliders();
for (const t of T) for (const c of chestCols) { const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz) || 1e-3; // no truffle inside a rock or log
  if (d < c.r + 0.15) { t.x = c.x + dx / d * (c.r + 0.2); t.z = c.z + dz / d * (c.r + 0.2); if (t.alive) liftTruffle(t); } }
const bakeGeos = (name, geos) => { const g = new THREE.Group(); for (const geo of geos) g.add(new THREE.Mesh(geo, lam(0xffffff))); return bakeGroup(g, name); };
const rockMat = pbr('rockM', { rough: 0.9, wrap: WRAP * 0.5 }), rockInk = new B.StandardMaterial('rockInkM', scene); // boulders: world lighting + shadows, plus an ink outline
Object.assign(rockInk, { disableLighting: true, diffuseColor: B.Color3.Black(), emissiveColor: lin(0x1a0f10), cullBackFaces: false });
function rockMesh(r) { const g = rockGeos(r.r, r.top, r.seed), m = toMesh('rock', g); m.material = rockMat; m.receiveShadows = true; csm.addShadowCaster(m);
  const ink = g.clone(), p = ink.attributes.position, n = ink.attributes.normal, d = 0.018 + r.r * 0.006; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
  const h = toMesh('rockInk', ink); h.material = rockInk; h.parent = m; h.isPickable = false;
  m.position.set(r.x, 0, r.z); m.rotation.y = r.seed * 1.7; m.freezeWorldMatrix(); h.freezeWorldMatrix(); return m; }
for (const c of CHESTS) { for (const r of chestRocks(c)) rockMesh(r);
  const lg = chestLog(c); if (lg) bakeGeos('log', logGeos(lg.len, lg.r)).forEach(m => { m.position.set(lg.x, lg.r * 0.9, lg.z); m.rotation.y = lg.ry; m.freezeWorldMatrix(); }); }
const glowTex = (() => { const t = new B.DynamicTexture('chestGlowTex', 64, scene, false), x = t.getContext(), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,225,130,0.8)'); g.addColorStop(0.35, 'rgba(255,185,60,0.35)'); g.addColorStop(1, 'rgba(255,160,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); t.update(); t.hasAlpha = true; return t; })();
const glowMatC = new B.StandardMaterial('chestGlowM', scene); Object.assign(glowMatC, { disableLighting: true, emissiveTexture: glowTex, opacityTexture: glowTex, alphaMode: B.Engine.ALPHA_ADD, fogEnabled: false });
glowMatC.diffuseColor = B.Color3.Black(); glowMatC.disableDepthWrite = true;
// the chest is kenney-survival-kit/chest.glb (assets.js; nodes 'chest' + 'lid'), scaled to the old chest's 0.8 m width. Our lid TransformNode
// keeps its hinge (0, 0.42, -0.25) and pose (chestOpenPose); the model's lid is baked in its own node space and offset to sit on that hinge.
const CHEST_M = (() => { const b = bounds('chest'), k = 0.8 / (b.max[0] - b.min[0]), y0 = -b.min[1] * k;
  const base = makeModel('chest', { name: 'chestBaseTpl', exclude: ['lid'], scale: k, ink: 0.01 }), lid = makeModel('chest', { name: 'chestLidTpl', node: 'lid', scale: k, ink: 0.01 });
  const L = nodeLocal('chest', 'lid', null, k); base.position.y = y0; base.setEnabled(false); lid.setEnabled(false);
  const hinge = new B.Vector3(0, 0.42, -0.25), lidOff = L.position.add(new B.Vector3(0, y0, 0)).subtract(hinge); // model lid pivot, in our lid node's space
  if (L.rotation) lid.rotationQuaternion = L.rotation;
  return { base, lid, lidOff, y0, k }; })();
const CG = chestGeos(), chestState = CHESTS.map(c => { const p = chestPlace(c), root = new B.TransformNode('chestRoot', scene), lid = new B.TransformNode('chestLid', scene);
  root.position.set(p.x, p.y, p.z); root.rotation.y = p.ry; lid.parent = root; lid.position.set(0, 0.42, -0.25);
  bakeGeos('chestCoins', CG.coins).forEach(m => { m.parent = root; }); // the gold inside stays ours
  const base = CHEST_M.base.clone('chestBase', root); base.setEnabled(true); const lm = CHEST_M.lid.clone('chestLidM', lid); lm.setEnabled(true); lm.position.copyFrom(CHEST_M.lidOff);
  const glow = B.MeshBuilder.CreatePlane('chestGlow', { size: 1.2 }, scene); glow.parent = root; glow.position.y = 0.6; glow.billboardMode = B.Mesh.BILLBOARDMODE_ALL; glow.material = glowMatC; glow.isPickable = false; glow.visibility = 0;
  let mound = null; if (c.kind === 'buried') { mound = B.MeshBuilder.CreateSphere('chestMound', { diameter: 1.2, segments: 10 }, scene); mound.scaling.y = 0.12; mound.position.set(p.x, 0, p.z);
    mound.material = pbr('chestMoundM', { color: 0xa07a52 }); mound.receiveShadows = true; }
  const s = { c, p, root, lid, glow, mound, open: G.chests.includes(c.id), anim: -1, wob: 0 }; return s; });
const chestHP = s => s.c.kind === 'buried' ? (G.chestHP[s.c.id] ?? s.c.hp) : 0;
function placeChest(s, wob = 0) { const f = s.c.kind === 'buried' ? chestHP(s) / s.c.hp : 0; // buried: sunk 0.62 m (out of sight) and rises as it is dug
  s.root.position.y = s.p.y - 0.62 * f + (wob ? Math.abs(Math.sin(wob * 40)) * 0.03 : 0); s.root.rotation.z = Math.sin(wob * 40) * wob * 0.4;
  const col = chestCols.find(k => k.chest === s.c.id); if (col) col.top = Math.max(0, s.root.position.y + 0.6);
  if (s.mound) { s.mound.scaling.set(1 + (1 - f) * 0.25, 0.12 * (0.35 + 0.65 * f), 1 + (1 - f) * 0.25); } }
chestState.forEach(s => { placeChest(s); if (s.open) { s.lid.rotation.x = chestOpenPose(1).lid; } });
const nearChest = () => chestState.find(s => !s.open && chestHP(s) <= 0 && Math.hypot(player.x - s.p.x, player.z - s.p.z) < 1.7 && Math.abs(vy.y - s.p.y) < 0.7);
const chestPrompt = () => nearChest() ? 'E: open the chest' : '';
let aimedChest = null; Object.defineProperties(st, { aimedChest: { get: () => aimedChest, set: v => { aimedChest = v; } } });
function findChestAim(other) { // the buried chest's mound, if it is nearer along the view ray than the aimed truffle
  let best = null, bestAlong = 1e9;
  for (const s of chestState) { if (s.c.kind !== 'buried' || chestHP(s) <= 0) continue; tmp.set(s.p.x - camPos.x, 0.1 - camPos.y, s.p.z - camPos.z);
    const along = tmp.dot(ray); if (along <= 0 || along > REACH + 0.5) continue; if (tmp.addScaledVector(ray, -along).length() < 0.75 && along < bestAlong) { best = s; bestAlong = along; } }
  if (best && other) { const ox = (other.x ?? other.m.position.x) - camPos.x, oz = (other.z ?? other.m.position.z) - camPos.z; if (Math.hypot(ox, oz) < bestAlong - 0.3) return null; }
  return best; }
function tapChest(s) { const hp = Math.max(0, chestHP(s) - S.tapPower(G)); G.chestHP[s.c.id] = hp; st.chopKick = 1; s.wob = 0.22; placeChest(s, 0.22); refreshShadows();
  dirtFlick(s.p); dirtFlick({ x: s.p.x + 0.3, z: s.p.z - 0.2 }); if (audioStarted()) sfx.scratch(1 + (1 - hp / s.c.hp) * 0.7);
  if (hp <= 0) { st.burst(true, s.p.x, 0.6, s.p.z, 6); if (audioStarted()) sfx.pick(); ui.toast('A treasure chest! Press E to open it'); }
  save(); }
function chestE() { const s = nearChest(); if (!s) return false;
  s.open = true; s.anim = 0; G.chests.push(s.c.id); G.coins += s.c.coins; save(); // coins once, right away (saved before the show)
  if (audioStarted()) sfx.creak(); return true; }
// coins bursting out in an arc toward you, then flying into your pocket
const coinGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.018, 12), coinProto = toMesh('coinFxTpl', coinGeo); coinProto.material = pbr('coinFxM', { color: 0xffc83a, rough: 0.35, emissive: lin(0x6a4a00) }); coinProto.setEnabled(false);
const coinFx = [];
function coinBurst(s, n) { const dx = player.x - s.p.x, dz = player.z - s.p.z, d = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < n; i++) { const m = coinProto.clone('coinFx'); m.setEnabled(true); m.position.set(s.p.x, s.root.position.y + 0.5, s.p.z); m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    const a = (Math.random() - 0.5) * 1.4, sp = 1.2 + Math.random() * 1.2, ca = Math.cos(a), sa = Math.sin(a);
    coinFx.push({ m, v: new B.Vector3((dx / d * ca - dz / d * sa) * sp, 3.4 + Math.random() * 1.6, (dz / d * ca + dx / d * sa) * sp), t: 0, delay: i * 0.035, spin: 8 + Math.random() * 10 }); } }
function updateChests(dt, t) {
  for (const s of chestState) { if (s.wob > 0) { s.wob = Math.max(0, s.wob - dt); placeChest(s, s.wob); }
    if (s.anim >= 0) { s.anim += dt; const k = s.anim / OPEN_T, pose = chestOpenPose(k); s.lid.rotation.x = pose.lid; refreshShadows();
      s.glow.visibility = pose.glow * (k < 1.5 ? 1 : Math.max(0.35, 1 - (k - 1.5) * 0.4)); s.glow.scaling.setAll(0.6 + pose.glow * 0.5 + Math.sin(t * 6) * 0.04);
      if (k >= 0.3 && !s.burst) { s.burst = true; coinBurst(s, Math.min(18, 6 + Math.round(s.c.coins / 8))); st.burst(true, s.p.x, s.root.position.y + 0.7, s.p.z, 6);
        floatCoins(s.c.coins, { x: s.p.x, y: s.root.position.y + 1.3, z: s.p.z }, true); if (audioStarted()) { sfx.chime(); sfx.coin(); } duckMusic(); ui.hud(); }
      if (k > 4) { s.anim = -1; s.glow.visibility = 0.35; } }
    if (s.mound && chestHP(s) > 0 && t - sniffAt < S.sniff(G).glow + 0.8 && Math.hypot(player.x - s.p.x, player.z - s.p.z) < S.sniff(G).radius && Math.random() < dt * 5)
      st.burst(true, s.p.x + (Math.random() - 0.5) * 0.9, 0.15, s.p.z + (Math.random() - 0.5) * 0.9, 1); } // sparkles while you sniff
  for (let i = coinFx.length - 1; i >= 0; i--) { const f = coinFx[i]; if (f.delay > 0) { f.delay -= dt; continue; } f.t += dt;
    if (f.t < 0.7) { f.v.y -= 9.8 * dt; f.m.position.addInPlace(f.v.scale(dt)); if (f.m.position.y < 0.03 + (floorAt(chestCols, f.m.position.x, f.m.position.z, f.m.position.y) || 0)) f.v.y = Math.abs(f.v.y) * 0.4; }
    else { const k = Math.min(1, (f.t - 0.7) * 3.5); f.m.position = B.Vector3.Lerp(f.m.position, new B.Vector3(camPos.x, camPos.y - 0.3, camPos.z), k * 0.4); f.m.scaling.setAll(1 - k * 0.6); }
    f.m.rotation.x += f.spin * dt; if (f.t > 1.05) { f.m.dispose(); coinFx.splice(i, 1); } } }

export { chestCols, chestE, chestPrompt, chestState, findChestAim, tapChest, updateChests };
