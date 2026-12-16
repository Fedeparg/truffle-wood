// Truffle Wood: pigs.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as S from '../sim.js';
import { audio, audioStarted, step, sfx, sfxOut } from '../sound.js';
import { diggerPose, haulerPose, handleT } from '../pig-anims.js';
import { makePig, animatePig } from '../pig-bjs.js';
import { createPigSounds } from '../pig-sound.js';
import { st } from './state.js';
import { canvas, duckMusic, lin, scene } from './scene.js';
import { groveNode } from './world.js';
import { trees } from './vegetation.js';
import { T } from './truffles.js';
import { cartCollide, showStall } from './props.js';
import { G, save, ui } from './save.js';
import { camPos, player, ray, tmp } from './input.js';
import { loose, removeLoose, spawnLoose, unearth } from './dig.js';
import { fwd, side } from './gfx.js';
import { HAULER_DOZE, PIG_BASE, PIG_PITCH, PIG_SCALE, SLOTS, activeSpots, atPost, crates, floatCoins, nearestPost, newCrate, removeCrate, sellTruffles, setHolder } from './posts.js';
import { blobMat, burst, makeBasket, updateFx } from './fx.js';
Object.defineProperties(st, { pigE: { get: () => pigE } });
Object.defineProperties(st, { sellHeldCrate: { get: () => sellHeldCrate } });

let pigVoices = null;
// white-truffle cheer: 3-4 squeals in a row, each a slightly different pitch (owner: not identical repeats)
function squealRun(p) { const steps = [1, 1.07, 0.95, 1.12].slice(0, 3 + (Math.random() < 0.5 ? 1 : 0));
  steps.forEach((k, i) => setTimeout(() => pigSay(p, 'squeal', k * (0.97 + Math.random() * 0.06)), i * (230 + Math.random() * 60))); }
function pigSay(p, name, pk = 1) { if (!audioStarted()) return; pigVoices ||= createPigSounds(audio(), sfxOut());
  const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz), gain = 1 / (1 + (d / 6) ** 2); if (gain < 0.04) return;
  const pan = d > 0.01 ? (dx * side.x + dz * side.z) / d : 0; pigVoices[name]({ pitch: PIG_PITCH[p.kind] * pk * (0.95 + Math.random() * 0.1), pan: pan * 0.8, gain }); }

// ---- pig records. Saved: G.pigs = [{ kind, role, spot, hired, dug, sold, home: {x, z}, stats? }]
G.pigs ||= [];
const pigs = activeSpots.map((spot, i) => {
  const { x, z, ry, kind } = spot, role = spot.role || S.PIG_ROLE?.[kind] || (kind === 'pink' ? 'digger' : 'hauler'), node = makePig(scene, kind); node.scaling.setAll(PIG_SCALE);
  const blob = B.MeshBuilder.CreateGround('pigBlob', { width: 1.2, height: 1.6 }, scene); blob.material = blobMat; blob.isPickable = false;
  const rec = G.pigs.find(r => r.spot === spot.id && r.hired) || null;
  const home = rec?.home || { x, z };
  const p = { i, id: spot.id, spot, kind, role, node, root: node.metadata.root, blob, home, ...PIG_BASE[role], ...rec?.stats, x: home.x, z: home.z, ry,
    anim: spot.asleep ? 'sleep' : 'idle', hired: !!rec, rec, task: 'sleep', target: null, bag: [], load: [], waitT: 0, timer: 0, happyT: 0,
    voiceT: 2 + Math.random() * 4, phase: Math.random() * 9 };
  if (role === 'digger') p.basket = makeBasket(p);
  if (rec) { rec.dug ||= 0; rec.role = role;
    if (rec.crate?.length) newCrate(home.x + 1.1, home.z + 0.4, rec.crate.splice(0)); delete rec.crate; // migrate the old home-crate contents
    p.task = role === 'digger' ? 'seek' : 'idle'; p.anim = 'idle'; p.timer = 0.6; }
  applyPigStats(p); return p;
});
// per-pig upgrades live in sim.js (G.pigUp[id][key]); the shop calls window.__applyPigStats() after a purchase
function applyPigStats(p) { const ups = S.PIG_UPGRADES?.[p.role]; if (!ups) return;
  for (const k in ups) p[k] = S.pigStat(G, p.id, p.role, k);
  if (p.role === 'hauler') p.radius = p.fetchRadius; } // hauler's radius = how far from home it fetches crates
window.__applyPigStats = () => pigs.forEach(applyPigStats);
const setHome = (p, x, z) => { p.home = { x, z }; if (p.rec) p.rec.home = p.home; }; // for the future "Follow me"
const setBag = p => { const n = p.bag.length; p.basket.sides[0].fill.thinInstanceCount = 1 + Math.min(SLOTS, Math.ceil(n / 2)); p.basket.sides[1].fill.thinInstanceCount = 1 + Math.min(SLOTS, Math.floor(n / 2)); };
const claimed = new Set();
const near2 = (p, x, z, r) => (x - p.home.x) ** 2 + (z - p.home.z) ** 2 < r * r;
function pickTarget(p) { let best = null, bd = 1e9; // nearest alive, unclaimed truffle inside this digger's radius
  for (const t of T) { if (!t.alive || claimed.has(t.n) || !near2(p, t.x, t.z, p.radius)) continue;
    const d = (t.x - p.x) ** 2 + (t.z - p.z) ** 2; if (d < bd) { bd = d; best = t; } }
  return best; }
function pickCrate(p) { let best = null, bd = 1e9; // nearest free crate inside this hauler's radius
  for (const c of crates) { if (c.holder || c.claimedBy || c.pop < 1 || !near2(p, c.data.x, c.data.z, p.radius)) continue;
    const d = (c.data.x - p.x) ** 2 + (c.data.z - p.z) ** 2; if (d < bd) { bd = d; best = c; } }
  return best; }
// the basket becomes a crate set down beside the pig, where it stands; a happy oink; then `next`
function dropCrate(p, next) { const [x, z] = crateSpotNear(p, p.ry + Math.PI / 2); newCrate(x, z, p.bag.splice(0), true); setBag(p);
  pigSay(p, 'oink'); setTimeout(() => pigSay(p, 'happy'), 250); p.task = 'made'; p.next = next; p.anim = 'happy'; p.timer = 1.2; }
function crateSpotNear(h, a0 = 0.6) { // a free patch beside a point (the pig) for a new crate
  for (let k = 0; k < 24; k++) { const a = a0 + k * 0.9, r = 0.9 + Math.floor(k / 7) * 0.7, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
    if (crates.every(c => Math.hypot(c.data.x - x, c.data.z - z) > 0.85) && trees.every(t => Math.hypot(t.position.x - x, t.position.z - z) > t.s * t.trunkR + 0.6)) return [x, z]; }
  return [h.x + 1.1, h.z]; }
// walk toward (tx, tz), steering around trunks; true once within `stop` metres
function pigWalk(p, tx, tz, stop, dt) {
  let dx = tx - p.x, dz = tz - p.z; const d = Math.hypot(dx, dz); if (d <= stop) return true; dx /= d; dz /= d;
  let sx = dx, sz = dz;
  for (const tr of trees) { const ox = tr.position.x - p.x, oz = tr.position.z - p.z, od = Math.hypot(ox, oz), rr = tr.s * tr.trunkR + 0.45;
    if (od > rr + 1.6 || od < 1e-3 || od > d + rr) continue; const ahead = (ox * dx + oz * dz) / od; if (ahead <= 0.2) continue;
    const q = ox * dz - oz * dx, w = (rr + 1.6 - od) / 1.6 * ahead * 2; sx += (q > 0 ? -dz : dz) * w; sz += (q > 0 ? dx : -dx) * w; }
  let da = Math.atan2(sx, sz) - p.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); p.ry += da * Math.min(1, dt * 8);
  const v = p.walkSpeed * Math.max(0.3, Math.cos(da)) * dt; p.x += Math.sin(p.ry) * v; p.z += Math.cos(p.ry) * v;
  for (const tr of trees) { const ox = p.x - tr.position.x, oz = p.z - tr.position.z, od = Math.hypot(ox, oz), rr = tr.s * tr.trunkR + 0.35;
    if (od < rr && od > 0) { p.x = tr.position.x + ox / od * rr; p.z = tr.position.z + oz / od * rr; } }
  const cx = p.x - cartCollide.x, cz = p.z - cartCollide.z, cd = Math.hypot(cx, cz); if (cd < 1.4 && cd > 0) { p.x = cartCollide.x + cx / cd * 1.4; p.z = cartCollide.z + cz / cd * 1.4; }
  p.anim = 'walk'; return false; }
const face = (p, x, z, dt) => { let da = Math.atan2(x - p.x, z - p.z) - p.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); p.ry += da * Math.min(1, dt * 6); return da * (1 - Math.min(1, dt * 6)); }; // returns the angle still to turn

// shared reactions: just hired (surprised -> happy -> work), white truffle (surprised -> happy), petted (happyT)
function reaction(p, dt, next) { if ((p.timer -= dt) > 0) return true;
  if (p.anim === 'surprised') { p.anim = 'happy'; p.timer = 1.3; pigSay(p, 'happy'); if (p.task === 'found') burst(true, p.x, 0.9, p.z, 6); return true; }
  p.task = next; p.timer = 0.6; return false; }
// digger: sniff (searching) -> walk -> sniff (digging) -> lump lands in the basket ... basket full -> crate pops out beside it -> again.
// The only reason to sleep: nothing left in its radius (a partial basket still becomes a crate first).
function digger(p, dt) {
  const rec = p.rec;
  switch (p.task) {
    case 'woken': reaction(p, dt, 'seek'); return;
    case 'found': reaction(p, dt, 'collect'); return;
    case 'seek': p.anim = 'sniff'; if ((p.timer -= dt) > 0) return;
      if (p.bag.length >= p.basketCap) { dropCrate(p, 'seek'); return; } // full basket -> crate right here, keep digging nearby
      { const strays = loose.filter(l => l.rest && !l.held && !l.gone && (!l.owner || l.owner === p) && near2(p, l.d.x, l.d.z, p.radius)).slice(0, p.basketCap - p.bag.length);
        if (strays.length) { strays.forEach(l => l.owner = p); p.collect = strays; p.task = 'collect'; return; } } // loose truffles nearby (e.g. after a reload): fetch them first
      p.target = pickTarget(p); if (p.target) { claimed.add(p.target.n); p.task = 'go'; }
      else if (p.bag.length) dropCrate(p, 'home'); else p.task = 'home'; return; // nothing left: partial basket -> crate here, then home to sleep
    case 'go': { const t = p.target;
      if (!t.alive) { claimed.delete(t.n); p.task = 'seek'; p.timer = 0.5; return; } // the player got there first
      if (pigWalk(p, t.x, t.z, 0.42, dt)) { p.task = 'dig'; p.timer = p.digTime; p.anim = 'sniff'; pigSay(p, 'snort'); } return; }
    case 'dig': { const t = p.target; face(p, t.x, t.z, dt); p.anim = 'sniff';
      if (!t.alive) { claimed.delete(t.n); p.task = 'seek'; p.timer = 0.5; return; }
      if ((p.timer -= dt) > 0) return;
      // the truffle(s) pop out loose with physics (Double dig: up to multiDig-1 more unclaimed within PIG_DIG_RADIUS, basket room allowing)
      claimed.delete(t.n);
      const extra = T.filter(o => o.alive && o !== t && !claimed.has(o.n) && Math.hypot(o.x - t.x, o.z - t.z) < (S.PIG_DIG_RADIUS || 1.5)).slice(0, Math.max(0, (p.multiDig || 1) - 1));
      p.collect = [t, ...extra].slice(0, Math.max(1, p.basketCap - p.bag.length)).map((o, i) => { unearth(o, p.luck); rec.dug++;
        const a = p.ry + (i % 2 ? 0.9 : -0.9) + (Math.random() - 0.5) * 0.6; return spawnLoose(o, Math.sin(a) * 0.6, Math.cos(a) * 0.6, p); });
      pigSay(p, 'snort'); p.task = 'collect'; p.timer = 0; return; }
    // pick each loose truffle up in the mouth and place it in a side pannier (owner: pigs can't look up, so no tossing over the head)
    case 'collect': { p.collect = (p.collect || []).filter(l => !l.gone); const l = p.collect[0];
      if (!l) { p.task = 'seek'; p.timer = 0.4; return; }
      if (!l.rest) { p.anim = 'idle'; face(p, l.m.position.x, l.m.position.z, dt); return; } // watch it bounce and settle
      if (!pigWalk(p, l.m.position.x, l.m.position.z, 0.5, dt)) return;
      p.task = 'grab'; p.timer = handleT('grab', p.handling); p.poseT = 0; return; }
    case 'grab': { const l = p.collect[0]; if (!l || l.gone) { p.task = 'collect'; return; }
      face(p, l.m.position.x, l.m.position.z, dt); p.anim = 'sniff'; p.poseT += dt; if ((p.timer -= dt) > 0) return;
      p.side = p.side ? 0 : 1; l.held = true; p.carry = { l, mesh: l.m, side: p.side }; p.task = 'place'; p.timer = handleT('place', p.handling); p.poseT = 0; pigSay(p, 'grunt'); return; }
    case 'place': { const c = p.carry; p.anim = 'idle'; p.poseT += dt; if ((p.timer -= dt) > 0) return;
      removeLoose(c.l); c.l.m.dispose(); p.bag.push(c.l.d.kind); setBag(p); p.basket.sides[c.side].squash = 1; p.carry = null; p.collect.shift(); save();
      if (c.l.d.kind === 'white') { p.task = 'found'; p.timer = 0.6; p.anim = 'surprised'; squealRun(p); burst(true, p.x, 0.9, p.z, 12); ui.toast('Your pig found a white truffle!'); duckMusic(); }
      else { p.task = 'wiggle'; p.timer = handleT('wiggle', p.handling); p.anim = 'happy'; p.poseT = 0; } return; }
    case 'wiggle': p.poseT += dt; if ((p.timer -= dt) > 0) return; p.task = 'collect'; p.anim = 'idle'; return;
    case 'home': if (!pigWalk(p, p.home.x, p.home.z, 0.3, dt)) return; p.task = 'rest'; p.timer = 0; return;
    case 'made': p.anim = 'happy'; if ((p.timer -= dt) <= 0) { p.task = p.next; p.timer = 0.6; } return;
    case 'rest': // nothing left in range: asleep at home; checks now and then whether truffles came in range (radius upgrade, new home)
      p.anim = 'sleep'; if ((p.timer -= dt) <= 0) { p.timer = 3; if (pickTarget(p)) { p.task = 'seek'; p.timer = 0.8; } } return;
  }
}
// hauler: waits at home -> walks to a crate -> lifts it (stacked on its back, pig.crates at once) -> cart -> sells the lot -> happy -> home.
// Nothing to fetch for ~20 s -> sleeps at home; wakes when a crate appears in range.
function hauler(p, dt) {
  const rec = p.rec;
  switch (p.task) {
    case 'woken': reaction(p, dt, 'idle'); return;
    case 'idle': case 'rest': {
      if (p.task === 'idle' && !pigWalk(p, p.home.x, p.home.z, 0.4, dt)) return;
      p.anim = p.task === 'rest' ? 'sleep' : 'idle'; p.waitT += dt;
      if ((p.timer -= dt) <= 0) { p.timer = 1; const c = pickCrate(p);
        if (c) { if (p.task === 'rest') { p.task = 'wake'; p.anim = 'surprised'; p.timer = 0.7; pigSay(p, 'snort'); return; } c.claimedBy = p; p.target = c; p.task = 'fetch'; p.waitT = 0; return; } }
      if (p.task === 'idle' && p.waitT > HAULER_DOZE) p.task = 'rest'; return; }
    case 'wake': p.anim = 'surprised'; if ((p.timer -= dt) <= 0) { p.task = 'idle'; p.timer = 0; p.waitT = 0; } return;
    case 'fetch': { const c = p.target;
      if (c.holder || !crates.includes(c)) { if (c.claimedBy === p) c.claimedBy = null; p.target = null; p.task = p.load.length ? 'tocart' : 'idle'; return; } // the player took it
      if (!pigWalk(p, c.data.x, c.data.z, 0.6, dt)) return; p.task = 'face'; p.anim = 'sniff'; return; }
    case 'face': { const c = p.target; if (c.holder || !crates.includes(c)) { p.task = 'fetch'; return; }
      if (Math.abs(face(p, c.data.x, c.data.z, dt)) > 0.15) return;
      // lift (pig-anims.js): head down, nudge it onto the back with a little hop, it settles with a bounce. Takes handleT('lift') / handling.
      c.claimedBy = null; c.holder = p; c.v.root.parent = groveNode; c.v.root.scaling.setAll(1);
      p.handle = { kind: 'lift', crates: [{ c, node: c.v.root, from: c.v.root.position.clone(), slot: p.load.length }] };
      p.task = 'lift'; p.timer = handleT('lift', p.handling); p.poseT = 0; p.anim = 'idle'; return; }
    case 'lift': { p.poseT += dt; if ((p.timer -= dt) > 0) return;
      const { c, slot } = p.handle.crates[0]; p.handle = null; setHolder(c, p, slot); p.load.push(c); p.target = null; pigSay(p, 'grunt');
      const next = p.load.length < p.crates ? pickCrate(p) : null;
      if (next) { next.claimedBy = p; p.target = next; p.task = 'fetch'; } else p.task = 'tocart'; return; }
    case 'tocart': p.post ||= nearestPost(p.x, p.z).post; if (!pigWalk(p, p.post.spot[0], p.post.spot[1], 0.4, dt)) return; p.task = 'turn'; p.anim = 'idle'; return;
    case 'turn': { // side-on to the post, then unload (pig-anims.js): tilt, the crates slide off beside it and bounce
      if (Math.abs(face(p, p.post.x, p.post.z, dt)) > 0.12) return;
      const rx = Math.cos(p.ry), rz = -Math.sin(p.ry), fx = Math.sin(p.ry), fz = Math.cos(p.ry);
      p.handle = { kind: 'unload', side: 1, crates: p.load.map((c, i) => { c.v.root.parent = groveNode; return { c, node: c.v.root, slot: i, to: new B.Vector3(p.x + fx * 1.1 + rx * (i * 0.5 - 0.2), 0, p.z + fz * 1.1 + rz * (i * 0.5 - 0.2)) /* against the well's rim, then tipped in ('sell') */ }; }) };
      p.task = 'sell'; p.timer = handleT('unload', p.handling); p.poseT = 0; return; }
    case 'sell': { p.poseT += dt; if ((p.timer -= dt) > 0) return; const well = p.post; p.post = null; p.handle = null;
      const kinds = p.load.flatMap(c => c.data.truffles), before = S.stallTier(G), v = sellTruffles(G, kinds);
      p.load.forEach(removeCrate); p.load = []; rec.sold = (rec.sold || 0) + kinds.length;
      st.wellSell(well, kinds, v, { x: (p.x + well.x) / 2, y: 0.8, z: (p.z + well.z) / 2 }); ui.hud(); /* tipped into the well: wells.js arcs, splash, coins */ if (S.stallTier(G) > before) setTimeout(() => showStall(S.stallTier(G), true), 600); save();
      p.task = 'sold'; p.anim = 'happy'; p.timer = 1.2; pigSay(p, 'happy'); return; }
    case 'sold': p.anim = 'happy'; if ((p.timer -= dt) <= 0) { const c = pickCrate(p); if (c) { c.claimedBy = p; p.target = c; p.task = 'fetch'; } else { p.task = 'idle'; p.waitT = 0; p.timer = 0; } } return;
  }
}
const pigLook = new B.Vector3();
let nearPig = null, nearCrate = null, petHeld = false, heldCrate = null; Object.defineProperties(st, { heldCrate: { get: () => heldCrate, set: v => { heldCrate = v; } } });
function updatePigs(dt, t) {
  nearPig = null; nearCrate = null; let nearD = 2.5, crateD = 2.0;
  pigLook.set(camPos.x, camPos.y, camPos.z);
  for (const p of pigs) {
    const dPlayer = Math.hypot(p.x - player.x, p.z - player.z);
    if (p.happyT > 0) { p.happyT -= dt; p.anim = 'happy'; } // petted
    else if (!p.hired) p.anim = 'sleep'; // (owner) wild pigs sleep until you pay them: awake = hired
    else if (p.role === 'digger') digger(p, dt); else hauler(p, dt);
    if ((p.voiceT -= dt) <= 0) { p.voiceT = p.anim === 'sleep' ? 3.2 + Math.random() : 6 + Math.random() * 9;
      pigSay(p, p.anim === 'sleep' ? 'snore' : Math.random() < 0.55 ? 'oink' : 'grunt'); }
    const px = player.x - p.x, pz = player.z - p.z, pd = Math.hypot(px, pz); if (pd < 0.55 && pd > 0) { player.x = p.x + px / pd * 0.55; player.z = p.z + pz / pd * 0.55; }
    p.node.position.set(p.x, 0, p.z); p.node.rotation.y = p.ry; p.blob.position.set(p.x, 0.012, p.z); p.blob.rotation.y = p.ry;
    for (const c of p.load) { c.data.x = p.x; c.data.z = p.z; } // a reload drops carried crates where the pig was
    const watch = (p.anim === 'idle' && p.task === 'idle') || p.anim === 'happy' || p.anim === 'surprised';
    if (dPlayer < 45) animatePig(p.node, t + p.phase, watch && dPlayer < 8 ? { state: p.anim, lookAt: pigLook } : p.anim);
    if (p.role === 'digger') diggerPose(p, dt); else haulerPose(p, PIG_SCALE);
    if (dPlayer < nearD) { tmp.set(p.x - camPos.x, 0.35 - camPos.y, p.z - camPos.z); if (tmp.dot(ray) / tmp.length() > 0.8) { nearD = dPlayer; nearPig = p; } }
  }
  for (const c of crates) {
    if (c.pop < 1) { c.pop = Math.min(1, c.pop + dt * 3); const k = c.pop, s = k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15; c.v.root.scaling.setAll(Math.max(0.01, s)); } // pop in with a little overshoot
    if (!c.holder && c.pop >= 1) { const d = Math.hypot(c.data.x - player.x, c.data.z - player.z); if (d < crateD) { crateD = d; nearCrate = c; } } }
  if (heldCrate) { const r = heldCrate.v.root; r.position.set(camPos.x + fwd.x * 0.85, camPos.y - 0.66, camPos.z + fwd.z * 0.85); r.rotation.y = Math.atan2(fwd.x, fwd.z);
    heldCrate.data.x = player.x; heldCrate.data.z = player.z; }
  updateFx(dt);
  if (petHeld && nearPig && nearPig.happyT <= 0) petPig();
}
const hireCost = () => nearPig?.spot.cost ?? 0;
const atCart = () => atPost(); // any open selling post
function pigPrompt() {
  const parts = [];
  if (nearPig && !nearPig.hired) parts.push(`E: hire pig (${hireCost()} 🪙)`);
  else if (heldCrate && !atCart()) parts.push('E: drop crate');
  else if (!heldCrate && nearCrate && !(atCart() && G.basket.length)) parts.push(`E: pick up crate (${nearCrate.data.truffles.length})`);
  if (nearPig) parts.push('R: pet');
  return parts.join(' · '); }
// E: hire the pig you're looking at; else drop / pick up a crate; returns false to let E sell at the cart (basket + held crate)
function pigE() {
  const p = nearPig;
  if (p && !p.hired) { const cost = hireCost();
    if (G.coins < cost) { sfx.nope(); ui.toast(`This pig wants ${cost} coins (you have ${G.coins})`); return true; }
    G.coins -= cost; // (owner) pigs are hired with coins
    p.hired = true; p.rec = { kind: p.kind, role: p.role, spot: p.spot.id, hired: true, dug: 0, home: p.home }; G.pigs.push(p.rec);
    if (p.basket) p.basket.holder.scaling.setAll(1); // the digger suddenly wears its basket
    p.task = 'woken'; p.timer = 0.9; p.anim = 'surprised'; pigSay(p, 'snort'); sfx.buy(); burst(false, p.x, 0.8, p.z, 3);
    ui.toast(p.role === 'digger' ? 'You hired a digger! It fills its basket with truffles and leaves full crates by its home'
      : 'You hired a hauler! It carries full crates to the nearest well and tips them in'); ui.hud(); save(); return true; }
  if (heldCrate && !atCart()) { const c = heldCrate; heldCrate = null; c.data.x = player.x + fwd.x * 0.9; c.data.z = player.z + fwd.z * 0.9; c.data.ry = Math.atan2(fwd.x, fwd.z);
    setHolder(c, null); c.v.root.position.set(c.data.x, 0, c.data.z); c.v.root.rotation.set(0, c.data.ry, 0); step('path'); save(); return true; }
  if (!heldCrate && nearCrate && !(atCart() && G.basket.length)) { heldCrate = nearCrate; if (heldCrate.claimedBy) heldCrate.claimedBy = null; setHolder(heldCrate, 'player'); step('leaves'); return true; }
  return false; }
// selling at the cart also sells the crate you're carrying (one batch, one toast)
function sellHeldCrate() { if (!heldCrate) return 0; const c = heldCrate, n = c.data.truffles.length, v = sellTruffles(G, c.data.truffles); heldCrate = null; removeCrate(c); return { n, v }; }
function petPig() { const p = nearPig; if (!p) return; p.happyT = 1.4; pigSay(p, 'happy'); burst(false, p.x, 0.75, p.z, 2); }
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', e => { if (e.button === 2 && document.pointerLockElement === canvas) { petHeld = true; petPig(); } });
addEventListener('mouseup', e => { if (e.button === 2) petHeld = false; });
addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat) petPig(); });
// pig grain (owner: "un pelín más de textura"): fine 3D value noise on the pig's local position, about +-6% of albedo, applied before
// the toon ramp so the cel bands stay flat. Local position, so the grain stays put on the skin when the pig moves.
class PigGrain extends B.MaterialPluginBase {
  constructor(m) { super(m, 'PigGrain', 260, { PIGGRAIN: false }); this._enable(true); }
  prepareDefines(d) { d.PIGGRAIN = true; } getClassName() { return 'PigGrainPlugin'; }
  getCustomCode(t) {
    if (t === 'vertex') return { CUSTOM_VERTEX_DEFINITIONS: 'varying vec3 vPigLocal;', CUSTOM_VERTEX_MAIN_END: 'vPigLocal = position;' };
    return { CUSTOM_FRAGMENT_DEFINITIONS: `varying vec3 vPigLocal;
      float pgh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float pgn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(pgh(i), pgh(i + vec3(1,0,0)), f.x), mix(pgh(i + vec3(0,1,0)), pgh(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(pgh(i + vec3(0,0,1)), pgh(i + vec3(1,0,1)), f.x), mix(pgh(i + vec3(0,1,1)), pgh(i + vec3(1,1,1)), f.x), f.y), f.z); }`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: 'baseColor.rgb *= 0.95 + 0.07 * pgn(vPigLocal * 38.) + 0.05 * pgn(vPigLocal * 9. + 4.) - 0.06;' }; } }
{ const pl = scene.getMaterialByName('pigLit'); if (pl) new PigGrain(pl); }
{ const pm = scene.getMaterialByName('pigPuff'); if (pm) pm.emissiveColor = lin(0x7a5a3a); } // a digging pig kicks up dirt, not white dust
const PIG_STATS = { digger: ['radius', 'digTime', 'walkSpeed', 'basketCap', 'luck'], hauler: ['radius', 'walkSpeed', 'crates'] };
window.__pigsState = () => pigs.filter(p => p.hired).map(p => ({ id: p.id, kind: p.kind, role: p.role, state: p.task === 'rest' ? 'sleep' : p.task,
  dug: p.rec.dug, sold: p.rec.sold || 0, basket: p.bag.length, carrying: p.load.length, stats: Object.fromEntries(PIG_STATS[p.role].map(k => [k, p[k]])) }));

export { atCart, heldCrate, nearPig, petPig, pigE, pigPrompt, pigs, updatePigs };
