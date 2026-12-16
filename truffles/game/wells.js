// Truffle Wood: wells.js - selling points are wishing wells (owner, DESIGN end of §29). custom/Well.glb (assets.js) stands at every selling
// post (posts.js keeps the data: position, unlock price, open state). Selling: the truffles arc from you into the well's Mouth, plop with a
// splash on the Water, then coins pop out of the well with the "+N" and the coin icon. Haulers tip their crates in (pigs.js calls wellSell).
// An unopened well is dry (no water); opening it fills it. Colliders: one circle per well (ring ~1.6 m across), sides only.
import * as B from '@babylonjs/core';
import { audioStarted, sfx } from '../sound.js';
import { st } from './state.js';
import { duckMusic, lin, scene } from './scene.js';
import { pbr } from './world.js';
import { tMat, tMatWhite, tpl } from './truffles.js';
import { bounds, makeModel, nodeLocal } from './assets.js';
import { floatCoins, posts } from './posts.js';
import { camPos, player, vy } from './input.js';

const MOUTH = nodeLocal('well', 'Mouth').position, b = bounds('well', { exclude: ['Water'] }), R = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]) / 2;
const WATER_Y = 0.4; // the Water disc (INVENTORY.md)
const wellTpl = makeModel('well', { name: 'wellTpl', exclude: ['Water'], ink: 0.012, shadows: true }), waterTpl = makeModel('well', { name: 'wellWaterTpl', node: 'Water', ink: 0 });
wellTpl.setEnabled(false); waterTpl.setEnabled(false);
const wellCols = []; // { x, z, r, top } like chests.js colliders (pushOut: sides only)
for (const q of posts) {
  const m = wellTpl.clone('well-' + q.id); m.setEnabled(true); m.position.set(q.x, 0, q.z); m.rotation.y = q.ry || 0;
  const w = waterTpl.clone('wellWater-' + q.id); w.position.copyFrom(m.position); w.setEnabled(q.open);
  q.meshes = [m]; q.awning = [w]; q.mouth = new B.Vector3(q.x, MOUTH.y, q.z); // posts.js postE() enables q.awning (the water) when it opens
  wellCols.push({ x: q.x, z: q.z, r: R, top: 50 });
}

// ---------- throw: truffles arc into the mouth; the last one's splash pops the coins
const flying = [], coins = [];
const coinProto = B.MeshBuilder.CreateCylinder('wellCoinTpl', { diameter: 0.14, height: 0.018, tessellation: 12 }, scene);
coinProto.material = pbr('wellCoinM', { color: 0xffc83a, rough: 0.35, emissive: lin(0x6a4a00) }); coinProto.setEnabled(false);
function wellSell(q, kinds, v, from = null) { // q: post; kinds: the truffles sold (a few are drawn); v: coins; from: thrower position (null = tipped in at the rim)
  const n = Math.min(10, kinds.length), at = from || { x: q.x + 0.9, y: 0.9, z: q.z };
  for (let i = 0; i < n; i++) { const k = kinds[i], m = tpl[i % tpl.length].clone('wellThrow'); m.setEnabled(true); m.material = k === 'white' ? tMatWhite : tMat; m.scaling.setAll(0.06);
    m.position.set(at.x, at.y, at.z); flying.push({ m, q, a: new B.Vector3(at.x, at.y, at.z), t: -i * 0.07, dur: from ? 0.55 : 0.35, last: i === n - 1, v, kinds: kinds.length }); }
  if (!n) popCoins(q, v);
}
// splash: a white ripple ring that spreads and fades on the water, plus a few droplets hopping up
const ringMat = new B.StandardMaterial('wellRippleM', scene); Object.assign(ringMat, { disableLighting: true, emissiveColor: new B.Color3(0.9, 0.95, 1), diffuseColor: B.Color3.Black(), backFaceCulling: false });
const ringProto = B.MeshBuilder.CreateTorus('wellRippleTpl', { diameter: 0.3, thickness: 0.025, tessellation: 24 }, scene); ringProto.material = ringMat; ringProto.scaling.y = 0.2; ringProto.setEnabled(false);
const dropProto = B.MeshBuilder.CreateSphere('wellDropTpl', { diameter: 0.035, segments: 4 }, scene); dropProto.material = ringMat; dropProto.setEnabled(false);
const ripples = [];
function splash(q) { const x = q.x + (Math.random() - 0.5) * 0.25, z = q.z + (Math.random() - 0.5) * 0.25;
  const r = ringProto.clone('wellRipple'); r.setEnabled(true); r.position.set(x, WATER_Y + 0.02, z); r.material = ringMat.clone('wellRippleMi'); ripples.push({ m: r, t: 0, ring: true });
  for (let i = 0; i < 4; i++) { const d = dropProto.clone('wellDrop'); d.setEnabled(true); d.position.set(x, WATER_Y + 0.03, z); const a = Math.random() * 6.28; ripples.push({ m: d, t: 0, v: new B.Vector3(Math.cos(a) * 0.5, 1.6 + Math.random(), Math.sin(a) * 0.5) }); }
  if (audioStarted()) sfx.plop(); }
function popCoins(q, v) { const n = Math.min(14, 4 + Math.round(v / 10));
  for (let i = 0; i < n; i++) { const m = coinProto.clone('wellCoin'); m.setEnabled(true); m.position.set(q.x, MOUTH.y, q.z); m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    const a = Math.random() * 6.28, sp = 0.6 + Math.random() * 0.8; coins.push({ m, v: new B.Vector3(Math.cos(a) * sp, 3.2 + Math.random() * 1.4, Math.sin(a) * sp), t: -i * 0.03, spin: 8 + Math.random() * 10 }); }
  st.burst?.(true, q.x, MOUTH.y + 0.3, q.z, 6); floatCoins(v, { x: q.x, y: MOUTH.y + 1.1, z: q.z }, true); if (audioStarted()) { sfx.coin(); sfx.chime(); } duckMusic(); }
function updateWells(dt) {
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.t += dt;
    if (r.ring) { const k = r.t / 0.6; r.m.scaling.set(1 + k * 3, 0.2, 1 + k * 3); r.m.material.alpha = Math.max(0, 1 - k); if (k >= 1) { r.m.material.dispose(); r.m.dispose(); ripples.splice(i, 1); } }
    else { r.v.y -= 9.8 * dt; r.m.position.addInPlace(r.v.scale(dt)); if (r.m.position.y < WATER_Y) { r.m.dispose(); ripples.splice(i, 1); } } }
  for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.t += dt; if (f.t < 0) continue; const k = Math.min(1, f.t / f.dur), e = f.q.mouth;
    const x = f.a.x + (e.x - f.a.x) * k, z = f.a.z + (e.z - f.a.z) * k, y = f.a.y + (e.y + 0.1 - f.a.y) * k + Math.sin(k * Math.PI) * 0.9; // arc over the rim
    if (k < 1) { f.m.position.set(x, y, z); f.m.rotation.x += dt * 9; continue; }
    f.m.position.y -= dt * 3; f.drop = (f.drop || 0) + dt; // falls down the shaft, out of sight
    if (f.drop > 0.15 && !f.splashed) { f.splashed = true; splash(f.q); if (f.last) popCoins(f.q, f.v); }
    if (f.drop > 0.3) { f.m.dispose(); flying.splice(i, 1); } }
  for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; c.t += dt; if (c.t < 0) continue;
    if (c.t < 0.75) { c.v.y -= 9.8 * dt; c.m.position.addInPlace(c.v.scale(dt)); }
    else { const k = Math.min(1, (c.t - 0.75) * 3.5); c.m.position = B.Vector3.Lerp(c.m.position, new B.Vector3(camPos.x, camPos.y - 0.3, camPos.z), k * 0.4); c.m.scaling.setAll(1 - k * 0.6); } // into your pocket
    c.m.rotation.x += c.spin * dt; if (c.t > 1.1) { c.m.dispose(); coins.splice(i, 1); } }
}
// the player sells at the nearest open well (dig.js trySell): thrown from your hands
function playerWellSell(kinds, v) { let q = null, bd = 1e9; for (const p of posts) { if (!p.open) continue; const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < bd) { bd = d; q = p; } }
  if (q) { const d = Math.max(bd, 1e-3), k = Math.min(0.6, d * 0.4); wellSell(q, kinds, v, { x: player.x + (q.x - player.x) / d * k, y: vy.y + 1.0, z: player.z + (q.z - player.z) / d * k }); } } // from your hands, a little in front of the camera
Object.defineProperties(st, { wellSell: { get: () => wellSell }, playerWellSell: { get: () => playerWellSell } });

export { MOUTH as WELL_MOUTH, playerWellSell, updateWells, wellCols, wellSell };
