// Truffle Wood: dig.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import * as S from '../sim.js';
import { audioStarted, step, sfx } from '../sound.js';
import { launch, stepBody } from '../pig-anims.js';
import { st } from './state.js';
import { cam, duckMusic, engine, o, refreshShadows, scene, toMesh } from './scene.js';
import { GY, groundAt, pbr, wx, wz } from './world.js';
import { trees } from './vegetation.js';
import { MS, T, drawTruffle, putM, tIM, tInk, tMat, tMatWhite, tpl } from './truffles.js';
import { zoneHP, zoneLive, zoneUnearth } from './zones.js';
import { DECOR_AT, bakeGroup, buildStall, cartFrame, decorate, drawHole, showStall, shownTier } from './props.js';
import { G, save, ui } from './save.js';
import { REACH, aimed, aimedLoose, camPos, flying, mouseDown, player, ray, tmp } from './input.js';
Object.defineProperties(st, { pressAim: { get: () => pressAim } });
Object.defineProperties(st, { trySell: { get: () => trySell } });

// ---------- dig-out by taps (owner, DESIGN §20): a truffle has S.TRUFFLE_HP; each tap removes S.tapPower(G). No UI: the truffle itself
// rises out of the dirt as it loses HP, wobbles, flicks a clod of dirt, and the scratch sound rises in pitch. Remaining HP is kept per truffle.
// Clicking taps (rate-limited to CLICK_INTERVAL); with Steady hands, holding auto-taps every stat('speed') s and chains on to the next aimed truffle.
G.digHP ||= {};
const hpS = t => t.cl ? zoneHP(t) : G.digHP; // zone truffles keep their dig progress in G.zones[zone].digHP (zones.js)
const hpOf = t => hpS(t)[t.n] ?? S.TRUFFLE_HP, digFrac = t => 1 - hpOf(t) / S.TRUFFLE_HP;
const digRadius = () => S.digRadius(G);
let tapCD = 0, chopKick = 0; Object.defineProperties(st, { chopKick: { get: () => chopKick, set: v => { chopKick = v; } } }); const wobbling = new Map(); // truffle -> wobble time left
function liftTruffle(t, wob = 0) { // alive truffle drawn raised by its dig progress, tilted by the wobble
  if (t.i < 0) return; const M = MS(t), f = digFrac(t), lift = f * t.s * 1.1, w = Math.sin(wob * 40) * wob * 1.6;
  o.position.set(t.x, t.y + t.s * 0.45 + lift, t.z); o.rotation.set(t.rot.x + w, t.rot.y, t.rot.z + w * 0.7); o.scale.setScalar(t.s); o.updateMatrix(); putM(M.im[t.v], t.i);
  o.scale.setScalar(t.s * 1.05); o.updateMatrix(); putM(M.ink[t.v], t.i); }
Object.defineProperties(st, { liftTruffle: { get: () => liftTruffle } }); // zones.js redraws half-dug truffles when they stream in
// a clod of dirt: a few brown bits from the dust pool
function dirtFlick(t) { let n = 4; for (const f of st.dust) { if (!n) break; if (f.life > 0) continue; n--; const a = Math.random() * 6.28;
  f.life = f.max = 0.45; f.sp.position.set(wx(t.x + Math.cos(a) * 0.08), GY + t.y + 0.06, wz(t.z + Math.sin(a) * 0.08)); /* sprites are world-space */ f.v.set(Math.cos(a) * 0.9, 1.4 + Math.random(), Math.sin(a) * 0.9); f.small = true; } }
function tap(t) {
  if (!t || !t.alive) return;
  const hp = hpOf(t) - S.tapPower(G); // (owner) digging works with a full basket too: the truffle just stays loose on the ground
  chopKick = 1;
  if (hp <= 1e-9) { delete hpS(t)[t.n]; wobbling.delete(t); finishDig(t); return; }
  hpS(t)[t.n] = hp; save(); wobbling.set(t, 0.22); liftTruffle(t, 0.22); dirtFlick(t); if (audioStarted()) sfx.scratch(1 + digFrac(t) * 0.7);
}
T.forEach(t => { if (t.alive && G.digHP[t.n] != null) liftTruffle(t); }); // half-dug truffles stay half out after a reload
function pressAim() { if (st.aimedChest) { if (tapCD <= 0) { tapCD = S.CLICK_INTERVAL; st.tapChest(st.aimedChest); } } else if (aimedLoose) pickUp(aimedLoose); else clickDig(); } // a fresh press: pick up a loose truffle, else dig
function clickDig() { if (!aimed) return; if (tapCD > 0) return; tapCD = S.CLICK_INTERVAL; tap(aimed); }
function updateDig(dt) {
  tapCD -= dt; chopKick = Math.max(0, chopKick - dt * 6);
  if (mouseDown && S.stat(G, 'hold') && st.aimedChest && tapCD <= 0) { tapCD = S.stat(G, 'speed'); st.tapChest(st.aimedChest); }
  else if (mouseDown && S.stat(G, 'hold') && aimed && tapCD <= 0) { tapCD = S.stat(G, 'speed'); tap(aimed); }
  for (const [t, w] of wobbling) { const nw = w - dt; if (nw <= 0 || !t.alive) { wobbling.delete(t); if (t.alive) liftTruffle(t, 0); } else { wobbling.set(t, nw); liftTruffle(t, nw); } }
}
// truffle machete in view (once owned): a narrow steel spade-blade on a wooden grip, low on the right; chops while digging
const owned = k => S.level(G, k) > 0;
const macheteNode = new B.TransformNode('macheteView', scene); macheteNode.parent = cam;
{ const blade = new THREE.BoxGeometry(0.045, 0.006, 0.26); blade.translate(0, 0, -0.2); // forward is -z in camera space (right-handed)
  const tip = new THREE.ConeGeometry(0.023, 0.06, 4); tip.rotateX(-Math.PI / 2); tip.rotateZ(Math.PI / 4); tip.scale(1, 0.13, 1); tip.translate(0, 0, -0.36);
  const guard = new THREE.BoxGeometry(0.07, 0.016, 0.016); guard.translate(0, 0, -0.07);
  const grip = new THREE.CylinderGeometry(0.015, 0.017, 0.13, 8); grip.rotateX(Math.PI / 2); grip.translate(0, 0, 0);
  const steel = pbr('macheteSteel', { color: 0xa9a69e, rough: 0.5 }), wood = pbr('macheteWood', { color: 0x6b4426 }), brass = pbr('macheteBrass', { color: 0xb08a3a, rough: 0.5 });
  for (const [g, m] of [[blade, steel], [tip, steel], [guard, brass], [grip, wood]]) { const mesh = toMesh('machete', g); mesh.material = m; mesh.parent = macheteNode; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; } }
const MACHETE_REST = new B.Vector3(0.2, -0.2, -0.6), MACHETE_ROT = new B.Vector3(0.35, 0.7, 1.2); macheteNode.scaling.setAll(0.7); // tip up-left, flat of the blade toward you
function updateMachete(dt, t) { const on = owned('machete'); macheteNode.setEnabled(on); if (!on) return;
  const k = chopKick, c = Math.sin((1 - chopKick) * Math.PI) ; // one quick chop per tap
  const th = Math.tan(cam.fov / 2) * -MACHETE_REST.z, rx = th * engine.getAspectRatio(cam) * 0.6, ry = -th * 0.62; // keep it in the lower right on any window shape
  macheteNode.position.set(rx - 0.03 * k, ry - 0.04 * k + c * 0.03, MACHETE_REST.z - 0.04 * k);
  macheteNode.rotation.set(MACHETE_ROT.x - 0.45 * k + c * 0.35, MACHETE_ROT.y, MACHETE_ROT.z + Math.sin(t * 1.3) * 0.02); }
// last tap: the truffle (and, with the Wide blade, every buried truffle within digRadius) pops out LOOSE onto the ground (owner:
// digging out and picking up are separate). Each loose truffle needs its own fresh click to pick up.
function finishDig(target) {
  if (!target || !target.alive) return 0;
  const R = digRadius(), extra = R > 0 ? [...T, ...zoneLive()].filter(o => o.alive && o !== target && Math.hypot(o.x - target.x, o.z - target.z) <= R) : [];
  const take = [target, ...extra];
  for (const t of take) { delete hpS(t)[t.n]; unearth(t); const a = Math.atan2(t.x - player.x, t.z - player.z) + (Math.random() - 0.5) * 1.6; // away from you, roughly
    spawnLoose(t, Math.sin(a), Math.cos(a)); }
  if (take.some(t => t.kind === 'white')) { sfx.special(); duckMusic(); ui.toast('A white truffle!'); } else if (audioStarted()) sfx.pick();
  if (take.length > 1) ui.toast(`Dug out ${take.length} truffles at once`);
  refreshShadows(); save(); return take.length;
}
// ---------- loose truffles with a tiny in-house integrator (owner: "sería espectacular"): ballistic pop, ground bounce (restitution 0.35),
// rolling friction, roll + spin, pushed out of tree trunks. Only truffles still moving are simulated; settled ones are just meshes.
// Saved in G.loose as {x, z, kind, v, s}. `owner` = a pig that dug it (that pig fetches it; you can still grab it first).
G.loose ||= [];
const loose = [];
function looseMesh(d) { const m = tpl[d.v].clone('loose'); m.setEnabled(true); m.material = d.kind === 'white' ? tMatWhite : tMat; m.scaling.setAll(d.s);
  m.rotationQuaternion = B.Quaternion.FromEulerAngles(Math.random() * 6, Math.random() * 6, Math.random() * 6); return m; }
function spawnLoose(t, dx, dz, owner = null) {
  const d = { x: t.x, z: t.z, y: t.y, kind: t.kind, v: t.v, s: t.s }; G.loose.push(d);
  const l = { d, m: looseMesh(d), r: t.s * 0.45, ground: t.cl ? groundAt : null, owner }; launch(l, dx, dz); // zone truffles roll on the valley terrain
  l.m.position.set(t.x, t.y + l.r, t.z); loose.push(l); return l; }
function restoreLoose() { for (const d of G.loose) { const l = { d, m: looseMesh(d), r: d.s * 0.45, ground: d.y ? groundAt : null, owner: null, rest: true, restT: 0, vel: new B.Vector3(), w: new B.Vector3() }; l.m.position.set(d.x, (d.y ? groundAt(d.x, d.z) : 0) + l.r, d.z); loose.push(l); } }
function removeLoose(l) { const i = loose.indexOf(l); if (i >= 0) loose.splice(i, 1); const j = G.loose.indexOf(l.d); if (j >= 0) G.loose.splice(j, 1); l.gone = true; }
let trunks = null; // tree trunks as circles, for the loose-truffle integrator (pig-anims.js)
function stepLoose(dt) { trunks ||= trees.map(tr => ({ x: tr.position.x, z: tr.position.z, r: tr.s * tr.trunkR }));
  for (const l of loose) { if (l.rest || l.held) continue;
    if (stepBody(l, dt, trunks, () => { if (audioStarted()) step('grass'); })) { l.d.x = l.m.position.x; l.d.z = l.m.position.z; save(); } } }
function findLooseAim() { let best = null, bestAlong = 1e9;
  for (const l of loose) { if (l.held) continue; const q = l.m.position; tmp.set(q.x - camPos.x, q.y - camPos.y, q.z - camPos.z);
    const along = tmp.dot(ray); if (along <= 0 || along > REACH) continue; const perp = tmp.addScaledVector(ray, -along).length();
    if (perp < 0.17 + along * 0.025 && along < bestAlong) { best = l; bestAlong = along; } }
  return best && { l: best, along: bestAlong }; }
// pick up: one fresh click on a loose truffle (Scoop: also every other loose truffle within S.pickRadius, as room allows); each flies into the basket
function pickUp(l) {
  if (!l || l.gone) return 0;
  if (S.room(G) <= 0) { sfx.nope(); ui.toast('Basket full: sell at the cart (E)'); return 0; }
  const R = S.pickRadius ? S.pickRadius(G) : 0, at = l.m.position.clone();
  const others = R > 0 ? loose.filter(o => o !== l && !o.held && B.Vector3.Distance(o.m.position, at) <= R).sort((a, b) => B.Vector3.Distance(a.m.position, at) - B.Vector3.Distance(b.m.position, at)) : [];
  const take = [l, ...others].slice(0, S.room(G)); let white = false;
  take.forEach((o, i) => { removeLoose(o); S.pick(G, o.d.kind); white ||= o.d.kind === 'white'; flying.push({ m: o.m, t: 0, hop: 0, vy: 0, delay: i * 0.05 }); });
  if (white) { sfx.special(); ui.toast('A white truffle! Worth ' + S.TRUFFLES.white.coins + ' coins'); } else if (audioStarted()) sfx.pick();
  if (take.length > 1) ui.toast(`Picked up ${take.length} truffles`);
  ui.hud(); save(); return take.length;
}
restoreLoose();
// a truffle leaves the ground (player pick or pig dig): kind rolls now, hole, never respawns, counts toward the tree's harvest
function unearth(t, extraLuck = 0) {
  if (t.kind !== 'white') t.kind = S.rollKind(G, Math.random() - extraLuck);
  t.alive = false; drawTruffle(t); refreshShadows();
  const h = t.cl ? zoneUnearth(t) /* zone truffle: G.zones[zone] (zones.js) */ : (G.picked.push(t.n), drawHole(t, true), t.tree >= 0 ? { n: ++G.treeHarvest[t.tree], at: undefined } : null);
  if (h) { const n = h.n, lv = DECOR_AT.indexOf(n);
    if (lv >= 0) { decorate(t.tree, lv + 1, true, h.at); sfx.cleared(); ui.toast(lv ? 'Wildflowers bloom where you harvested' : 'Mushrooms sprouted where you harvested'); } }
}
function trySell() {
  if (!st.atPost()) { if (G.basket.length) ui.toast("Walk to the cart or an open buyer's post to sell"); return; }
  if (!G.basket.length && !st.heldCrate) { ui.toast('Your basket is empty'); return; }
  const before = S.stallTier(G), c = st.sellHeldCrate(), n = G.basket.length + (c.n || 0), v = (G.basket.length ? S.sell(G) : 0) + (c.v || 0); sfx.coin(); duckMusic(); setTimeout(() => showStall(S.stallTier(G), S.stallTier(G) > before), 900); ui.toast(`Sold ${n} truffle${n > 1 ? 's' : ''} for ${v} coin${v > 1 ? 's' : ''}`); ui.hud(); save();
}
ui.hud(); showStall(S.stallTier(G), false);
// Pre-warm: build a hidden copy of the biggest stall with its lanterns so the lantern-lit shader variants compile at load.
// (Reaching the market stall mid-game otherwise hung the game ~1 s on a shader compile.) Hidden again once shaders are ready.
const warmStall = (() => { if (shownTier >= 2) return null;
  const { g, lanterns } = buildStall(3); cartFrame.add(g); cartFrame.updateMatrixWorld(true); const ms = bakeGroup(cartFrame, 'warm'); cartFrame.remove(g);
  const lit = scene.meshes.filter(m => /^(cart|stall|warm)/.test(m.name));
  const ls = lanterns.map(() => { const pl = new B.PointLight('warmLantern', B.Vector3.Zero(), scene); pl.range = 5; pl.includedOnlyMeshes = lit; return pl; });
  return { ms, ls }; })();

export { MACHETE_REST, MACHETE_ROT, clickDig, digRadius, dirtFlick, findLooseAim, finishDig, hpOf, liftTruffle, loose, macheteNode, pickUp, pressAim, removeLoose, spawnLoose, stepLoose, trySell, unearth, updateDig, updateMachete, warmStall };
