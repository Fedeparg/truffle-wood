// Truffle Wood: loop.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as S from '../sim.js';
import { audioStarted, step } from '../sound.js';
import { floorAt, pushOut } from '../chests.js';
import { st } from './state.js';
import { SUN_DIR, cam, canvas, csm, engine, music, o, refreshShadows, scene, sunDisc } from './scene.js';
import { FOG_BASE, FOG_COL, GX, GY, GZ, MIST_COL, V, ZONE_NAME, groundAt, valley, walkable, wx, wz } from './world.js';
import { onPath, trees, underTree } from './vegetation.js';
import { MS, T, flushInstances, glowMat, putM, tGlow, updateGrassLOD } from './truffles.js';
import { updateWells, wellCols } from './wells.js';
import { streamZones, zoneLive, zonePool, zoneProgress, zoneTotals } from './zones.js';
import { cartCollide, growing, updateLeaves, writeDecor } from './props.js';
import { G, SLOT, bridgeE, bridgePrompt, nearBridge, save, slotLive, ui } from './save.js';
import { GRAV, camPos, doSniff, fc, fcSpeed, findAim, flyPath, flying, freeCam, jump, keys, marker, menu, player, ray, sniffAt, sniffRing, tmp, vy } from './input.js';
import { MACHETE_REST, MACHETE_ROT, clickDig, digRadius, findLooseAim, finishDig, hpOf, loose, macheteNode, pickUp, pressAim, stepLoose, trySell, updateDig, updateMachete, warmStall } from './dig.js';
import { PRESET_NAMES, autoLast, autoLevel, autoLocked, autoTick, camTarget, down, fpsEl, fwd, gfx, gfxMenu, mv, pipe, rays, setGfx, side, touched } from './gfx.js';
import { CARRY_SLOW, crates, newCrate, postPrompt, posts } from './posts.js';
import { chestCols, chestE, chestPrompt, chestState, findChestAim, tapChest, updateChests } from './chests.js';
import { atCart, heldCrate, nearPig, petPig, pigE, pigPrompt, pigs, updatePigs } from './pigs.js';

function frame() {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05); st.time += dt; const t = st.time; const px0 = player.x, pz0 = player.z;
  fwd.set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)); side.set(-fwd.z, 0, fwd.x);
  if (freeCam) mv.set(0, 0, 0); else mv.set(0, 0, 0).addScaledVector(fwd, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)).addScaledVector(side, (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0));
  st.REACH = S.stat(G, 'reach'); const sprintV = S.stat(G, 'sprint'), sprinting = sprintV > 1 && (keys.ShiftLeft || keys.ShiftRight) && mv.lengthSq() > 0; const speed = mv.lengthSq() ? S.stat(G, 'boots') * (sprinting ? sprintV : 1) * (heldCrate ? CARRY_SLOW : 1) : 0; if (speed) { player.addScaledVector(mv.normalize(), speed * dt); if ((st.stepT -= dt) <= 0 && audioStarted() && vy.y <= 0) { step(onPath(player.x, player.z) ? 'path' : underTree(player.x, player.z) ? 'leaves' : 'grass'); st.stepT = sprinting ? 0.32 : 0.42; } }
  { // valley edges, river (until the bridge is repaired), lake and too-steep slopes (> ~48 deg, unless you jumped higher) block; x and z apart so you slide
    const ok = (x, z) => !valley.blocked(wx(x), wz(z), GY + vy.y); // valley.js: not walkable, too steep (48 deg, even mid-air: no hopping up walls) or > 1 m above the feet
    if ((player.x !== px0 || player.z !== pz0) && !ok(player.x, player.z)) { if (ok(player.x, pz0)) player.z = pz0; else if (ok(px0, player.z)) player.x = px0; else { player.x = px0; player.z = pz0; } } }
  for (const tr of trees) { const dx = player.x - tr.position.x, dz = player.z - tr.position.z, d = Math.hypot(dx, dz), rr = tr.s * tr.trunkR + 0.3;
    if (d < rr && d > 0) { player.x = tr.position.x + dx / d * rr; player.z = tr.position.z + dz / d * rr; } }
  for (const c of valley.collidersNear(wx(player.x), wz(player.z), 0.3)) { const cx = c.x - GX, cz = c.z - GZ, dx = player.x - cx, dz = player.z - cz, d = Math.hypot(dx, dz), rr = c.r + 0.3; // valley trunks, boulders, logs, windmill
    if (d < rr && d > 1e-6) { player.x = cx + dx / d * rr; player.z = cz + dz / d * rr; } }
  pushOut(chestCols, player, vy.y); const cfloor = floorAt(chestCols, player.x, player.z, vy.y), gfloor = groundAt(player.x, player.z), floor = Math.max(cfloor, gfloor); // rocks, log, chests: stand on tops, blocked by sides; valley ground
  if (st.onGround && vy.v <= 0 && vy.y > floor && vy.y - floor < 0.45) vy.y = floor; // walking downhill: stay on the ground (small drops only; ledges still fall)
  vy.y = Math.max(floor, vy.y + vy.v * dt - 0.5 * GRAV * dt * dt); vy.v -= GRAV * dt; /* exact parabola: jump heights match the shop's metres at any frame rate */ if (vy.y === floor && vy.v < 0) { if (vy.v < -3 && audioStarted()) step(cfloor > gfloor + 0.01 ? 'leaves' : 'grass'); vy.v = 0; }
  st.onGround = vy.y <= floor + 1e-4;
  for (const q of posts) if (!q.cart) { const dx = player.x - q.x, dz = player.z - q.z, d = Math.hypot(dx, dz); if (d < 1.1 && d > 0) { player.x = q.x + dx / d * 1.1; player.z = q.z + dz / d * 1.1; } }
  pushOut(wellCols, player, vy.y); // the wishing wells (wells.js)
  st.fovNow += ((sprinting ? 64 : 60) - st.fovNow) * Math.min(1, dt * 8); cam.fov = st.fovNow * Math.PI / 180; // sprint: FOV +4 deg
  camPos.set(player.x, 1.6 + vy.y + (speed && st.onGround ? Math.sin(t * (sprinting ? 12 : 9)) * (sprinting ? 0.04 : 0.03) : 0), player.z);
  ray.set(-Math.sin(st.yaw) * Math.cos(st.pitch), Math.sin(st.pitch), -Math.cos(st.yaw) * Math.cos(st.pitch));
  cam.position.set(wx(camPos.x), GY + camPos.y, wz(camPos.z)); camTarget.set(cam.position.x + ray.x, cam.position.y + ray.y, cam.position.z + ray.z); cam.setTarget(camTarget); // the camera lives in valley world space
  if (freeCam) { const k = fcSpeed * (keys.ShiftLeft || keys.ShiftRight ? 3 : 1) * dt, f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), sd = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), up = (keys.Space ? 1 : 0) - (keys.KeyC || keys.ControlLeft || keys.ControlRight ? 1 : 0);
    fc.x += (ray.x * f + side.x * sd) * k; fc.y += (ray.y * f + up) * k; fc.z += (ray.z * f + side.z * sd) * k; // noclip: look direction incl. pitch
    cam.position.copyFrom(fc); camTarget.set(fc.x + ray.x, fc.y + ray.y, fc.z + ray.z); cam.setTarget(camTarget); }
  if (menu.isOpen() && flyPath) { const a = t * 0.035, f = flyPath; cam.position.set(wx(f.cx + Math.cos(a) * f.r), GY + 2.4 + Math.sin(t * 0.11) * 0.4, wz(f.cz + Math.sin(a) * f.r)); // menu fly-over
    camTarget.set(wx(f.cx + Math.cos(a + 0.5) * f.r * 0.7), GY + 1.6, wz(f.cz + Math.sin(a + 0.5) * f.r * 0.7)); cam.setTarget(camTarget); }
  if (document.pointerLockElement === canvas) G.meta.playTime += dt; // play time: only while actually playing
  updateGrassLOD(cam.position.x - GX, cam.position.z - GZ);
  { const base = FOG_BASE[gfx.preset] || 140, m = valley.mist; scene.fogEnd = base * (1 - 0.4 * m); scene.fogStart = Math.min(25, scene.fogEnd * 0.3); B.Color3.LerpToRef(FOG_COL, MIST_COL, m, scene.fogColor); }
  V(() => valley.update(cam, dt, { instant: st.streamKick })); streamZones(cam.position.x - GX, cam.position.z - GZ, st.streamKick); st.streamKick = false; // zone truffles near the camera (zones.js)
  sunDisc.position.copyFrom(cam.position).addInPlace(SUN_DIR.scale(180));
  // picking
  stepLoose(dt);
  // aim: buried vs loose, whichever is nearer; while the button is held only buried ones count (holding never picks up)
  st.aimed = findAim(); st.aimedLoose = null;
  if (!st.mouseDown) { const fl = findLooseAim(); if (fl) { let along = 1e9; if (st.aimed) { tmp.set(st.aimed.x - camPos.x, st.aimed.y + st.aimed.s * 0.45 - camPos.y, st.aimed.z - camPos.z); along = tmp.dot(ray); } if (fl.along < along) { st.aimedLoose = fl.l; st.aimed = null; } } }
  st.aimedChest = findChestAim(st.aimed || st.aimedLoose); if (st.aimedChest) { st.aimed = null; st.aimedLoose = null; }
  marker.isVisible = !!(st.aimed || st.aimedLoose || st.aimedChest); if (st.aimedChest) marker.position.set(st.aimedChest.p.x, 0.02, st.aimedChest.p.z); if (st.aimed) marker.position.set(st.aimed.x, st.aimed.y + 0.02, st.aimed.z); else if (st.aimedLoose) marker.position.set(st.aimedLoose.m.position.x, st.aimedLoose.m.position.y - st.aimedLoose.r + 0.02, st.aimedLoose.m.position.z);
  updatePigs(dt, t);
  ui.setPrompt(st.aimedChest ? (S.stat(G, 'hold') ? 'Hold click to dig' : 'Click to dig') : chestPrompt() || (st.aimedLoose ? (S.room(G) > 0 ? 'Click to pick up' : 'Basket full') : st.aimed ? (S.stat(G, 'hold') ? 'Hold click to dig' : 'Click to dig') : (postPrompt() || pigPrompt() || bridgePrompt() || (st.atPost() && (G.basket.length || heldCrate) ? 'E: throw truffles in the well' : ''))));
  updateDig(dt); updateWells(dt); updateMachete(dt, t); updateChests(dt, t);
  { const vmOff = menu.isOpen() || menu.pauseOpen() || freeCam; if (vmOff) macheteNode.setEnabled(false); if (heldCrate) heldCrate.v.root.setEnabled(!vmOff); } // no floating first-person props over the menu / pause / free camera
  for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; if (f.delay > 0) { f.delay -= dt; continue; }
    if (f.hop > 0) { f.hop -= dt; f.m.position.y += f.vy * dt; f.vy -= 9 * dt; f.m.rotation.x += dt * 9; continue; } // pops out of the ground first
    f.t += dt * 4; const k = Math.min(f.t, 1);
    const p = tmp.copy(camPos).addScaledVector(ray, 0.4).add(down); f.m.position = B.Vector3.Lerp(f.m.position, new B.Vector3(p.x, p.y, p.z), k * 0.35); f.m.position.y += Math.sin(k * Math.PI) * 0.05; f.m.scaling.scaleInPlace(1 - dt * 3);
    if (f.t >= 1) { f.m.dispose(); flying.splice(i, 1); } }
  touched.clear();
  for (let i = growing.length - 1; i >= 0; i--) { const { p, it } = growing[i]; it.cur = Math.min(it.s, it.cur + dt * 1.5 * it.s); touched.add(p); if (it.cur >= it.s) { growing.splice(i, 1); if (!growing.length) refreshShadows(); } }
  touched.forEach(writeDecor);
  // sniff pulse: ring expands from you, truffles inside light up, then fade
  st.sniffCD = Math.max(0, st.sniffCD - dt);
  { const sp = S.sniff(G), age = t - sniffAt, Rr = sp.radius * Math.min(1, age / 0.8), on = age < sp.glow + 0.8;
    sniffRing.isVisible = age < 1.2; sniffRing.position.set(player.x, groundAt(player.x, player.z) + 0.05, player.z); sniffRing.scaling.setAll(Math.max(Rr, 0.01)); sniffRing.material.alpha = 0.7 * Math.max(0, 1 - age / 1.2);
    glowMat.alpha = 0.9 * Math.min(1, Math.max(0, (sp.glow + 0.8 - age) / 0.8));
    for (const g of tGlow) g.setEnabled(on); for (const g of zonePool.glow) g.setEnabled(on);
    if (on) for (const L of [T, zoneLive()]) for (const tr of L) { if (tr.i < 0) continue; const inside = tr.alive && (tr.x - player.x) ** 2 + (tr.z - player.z) ** 2 < Rr * Rr;
      o.position.set(tr.x, tr.y + tr.s * 0.45, tr.z); o.rotation.copy(tr.rot); o.scale.setScalar(inside ? tr.s * 1.12 : 0); o.updateMatrix(); putM(MS(tr).glow[tr.v], tr.i); } }
  ui.tick(dt);
  updateLeaves(dt, t, player, speed);
  flushInstances();
  if (st.shadowDirty && --st.shadowDirty === 0) valley.refreshShadows();
  scene.render();
  st.fpsAcc += engine.getDeltaTime(); st.fpsN++; st.fpsT += dt;
  if (st.fpsT > 0.5) { const f = 1000 * st.fpsN / st.fpsAcc; fpsEl.textContent = f.toFixed(0) + ' fps' + (gfx.preset === 'auto' ? ' · auto ' + PRESET_NAMES[autoLevel] : ''); autoTick(f, st.fpsT); st.fpsAcc = 0; st.fpsN = 0; st.fpsT = 0; }
}
console.log(`[babylon] scene built at ${performance.now() | 0} ms`);
flushInstances();
// compile the shadow-depth shaders up front too (they otherwise compile lazily during the first seconds of play)
scene.executeWhenReady(async () => { await Promise.race([csm.forceCompilationAsync().catch(() => {}), new Promise(r => setTimeout(r, 4000))]); /* never let a stuck compile block the start */
  if (warmStall) { warmStall.ms.forEach(m => m.setEnabled(false)); warmStall.ls.forEach(l => l.dispose()); }
  console.log(`[babylon] shaders ready, first frame at ${performance.now() | 0} ms`); engine.runRenderLoop(frame); });
addEventListener('resize', () => engine.resize());
const api = { scene, cam, camera: cam, engine, pipe, rays, csm, player, keys, vy, G, S, T, trees, save,
  look: (y, p) => { st.yaw = y; st.pitch = p; }, setPos: (x, z) => { player.x = x; player.z = z; vy.y = Math.max(vy.y, groundAt(x, z)); st.streamKick = true; }, valley, grove: { x: GX, y: GY, z: GZ }, zoneName: () => ZONE_NAME[valley.zoneAt(wx(player.x), wz(player.z))] ?? 'Zone', zoneProgress, zoneTotals, zoneLive, world: () => ({ x: wx(player.x), z: wz(player.z), y: GY + vy.y }), bridgeE: () => bridgeE(), nearBridge: () => nearBridge(),
  loose, pickUp, press: () => { st.mouseDown = true; pressAim(); }, release: () => { st.mouseDown = false; }, aimedLoose: () => st.aimedLoose, pick: () => finishDig(st.aimed), pickT: (t) => finishDig(typeof t === 'number' ? T[t] : t), digRadius, hpOf, tap: () => clickDig(), holdDig: v => { st.mouseDown = v; }, machete: () => macheteNode, macheteRest: MACHETE_REST, macheteRot: MACHETE_ROT, sell: trySell, sniff: doSniff, aimed: () => st.aimed,
  fps: () => engine.getFps(),
  stats: async (ms = 3000) => { const si = new B.SceneInstrumentation(scene); si.captureFrameTime = true; const f0 = scene.getFrameId(), t0 = performance.now();
    await new Promise(r => setTimeout(r, ms)); const res = { fps: +(1000 * (scene.getFrameId() - f0) / (performance.now() - t0)).toFixed(1), cpuMs: +si.frameTimeCounter.average.toFixed(2), drawCalls: si.drawCallsCounter.current };
    si.dispose(); return res; } };
// profiling: render n frames back to back (no vsync cap), force the GPU to finish, report ms per frame
api.bench = (n = 30) => { const gl = engine._gl, px = new Uint8Array(4); engine.stopRenderLoop(frame);
  for (let i = 0; i < 3; i++) frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t0 = performance.now(); for (let i = 0; i < n; i++) frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const ms = (performance.now() - t0) / n; engine.runRenderLoop(frame); return +ms.toFixed(2); };
api.B = B; api.music = () => music; api.pigs = pigs; api.hire = () => pigE(); api.crates = crates; api.posts = posts; api.newCrate = newCrate; api.menu = menu; api.slot = () => ({ SLOT, slotLive }); api.playTime = () => G.meta.playTime; api.chests = chestState; api.chestCols = chestCols; api.openChest = () => chestE(); api.onGround = () => st.onGround; api.jump = () => jump(); api.tapChest = s => tapChest(s); api.aimedChest = () => st.aimedChest; api.heldCrate = () => heldCrate; api.pet = () => petPig(); api.nearPig = () => nearPig; api.gfx = gfx; api.setGfx = setGfx; api.gfxMenu = gfxMenu; api.autoState = () => ({ autoLevel, autoLocked, autoLast });
window.__truffles = window.__babylon = api;
