// Truffle Wood: input.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import * as S from '../sim.js';
import { audio, audioStarted, sfx } from '../sound.js';
import { readSlot, writeSlot, deleteSlot, slotKey, newSave, summary, exportText, exportName, parseImport, LAST, SLOTS as SAVE_SLOTS } from '../saves.js';
import { createMenu } from '../menu.js';
import { zoneLive } from './zones.js';
import { st } from './state.js';
import { cam, canvas, lin, params, scene, startMusic, toMesh } from './scene.js';
import { time } from './world.js';
import { trees } from './vegetation.js';
import { T } from './truffles.js';
import { $, EXPLORE, G, SLOT, bridgeE, save, ui } from './save.js';

// ---------- controls: pointer lock look, WASD, click to pick, E sell, B shop, F truffle sense ----------
const player = new THREE.Vector3(0, 0, 8); Object.defineProperties(st, { player: { get: () => player } }); let yaw = 0, pitch = 0.05; Object.defineProperties(st, { yaw: { get: () => yaw, set: v => { yaw = v; } }, pitch: { get: () => pitch, set: v => { pitch = v; } } }); const keys = {}; let mouseDown = false, pickCD = 0, sniffAt = -99, sniffCD = 0; Object.defineProperties(st, { mouseDown: { get: () => mouseDown, set: v => { mouseDown = v; } }, sniffCD: { get: () => sniffCD, set: v => { sniffCD = v; } } }); const vy = { y: 0, v: 0 }; let fovNow = 60; Object.defineProperties(st, { fovNow: { get: () => fovNow, set: v => { fovNow = v; } } });
const doSniff = () => { sniffAt = time; };
addEventListener('keydown', e => { if (menu.isOpen()) return; keys[e.code] = true;
  if (e.code === 'KeyV' && EXPLORE) { freeCam = !freeCam; if (freeCam) fc.copyFrom(cam.position); ui.toast(freeCam ? `Free camera: WASD, Space up, C/Ctrl down, Shift x3, wheel speed (${fcSpeed.toFixed(0)} m/s)` : 'Free camera off'); }
  if (e.code === 'KeyB') ui.openShop(!ui.shopOpen());
  if (e.code === 'Escape') { if (ui.shopOpen()) ui.openShop(false); else if (st.gfxOpen()) st.gfxMenu(false); }
  if (e.code === 'KeyO') st.gfxMenu(!st.gfxOpen());
  if (e.code === 'KeyP') st.setGfx({ fps: !st.gfx.fps });
  if (e.code === 'KeyF') { if (!S.stat(G, 'vision')) ui.toast('Buy "Truffle sense" in the shop (B) to sniff out truffles');
    else if (sniffCD > 0) ui.toast(`Your nose needs ${Math.ceil(sniffCD)} s to recover`);
    else { doSniff(); sniffCD = S.sniff(G).cooldown; sfx.sniff(); } }
  if (e.code === 'Space' && !e.repeat && !freeCam) jump();
  if (e.code === 'KeyE' && !st.chestE() && !st.postE() && !st.pigE() && !bridgeE()) st.trySell(); });
addEventListener('keyup', e => keys[e.code] = false);
// Boots upgrades (sim.js): jump height in metres -> launch speed for gravity 16; one extra hop in mid-air with doubleJump
const GRAV = 16; let airHops = 0, onGround = true; Object.defineProperties(st, { onGround: { get: () => onGround, set: v => { onGround = v; } } });
function jump() { const v = Math.sqrt(2 * GRAV * S.stat(G, 'jump'));
  if (onGround) { vy.v = v; airHops = 0; return; }
  if (S.stat(G, 'doubleJump') && airHops < 1) { airHops++; vy.v = v * 0.85; st.dustPuff(player.x, vy.y + 0.05, player.z); if (audioStarted()) sfx.hop(); } }
canvas.addEventListener('mousedown', e => { if (menu.isOpen() || menu.pauseOpen()) return; audio(); startMusic(); if (document.pointerLockElement !== canvas) { canvas.requestPointerLock(); return; } if (e.button === 0) { mouseDown = true; st.pressAim(); } });
addEventListener('mouseup', () => { mouseDown = false; });
$('start').addEventListener('click', () => { audio(); startMusic(); canvas.requestPointerLock(); });
$('start').style.display = 'none'; // the old click-to-play overlay: replaced by the main menu and the pause panel
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { menu.hidePause(); return; } // Esc while playing -> pause
  if (!menu.isOpen() && !ui.shopOpen() && !st.gfxOpen()) { menu.showPause(); save(); } });
// ---------- main menu, slots, pause (menu.js + saves.js, DESIGN §26)
const reloadTo = play => { if (play) sessionStorage.setItem('tw-play', '1'); location.replace(location.pathname + (params.has('pigs') ? '?pigs' : '')); };
const lockOrPause = () => { audio(); startMusic(); const r = canvas.requestPointerLock(); r?.catch?.(() => menu.showPause('Truffle Wood', 'Click to play')); };
const download = (name, text) => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
const menu = createMenu({
  slots: () => Array.from({ length: SAVE_SLOTS }, (_, i) => ({ n: i + 1, s: i + 1 === SLOT && st.slotLive ? summary(G) : summary(readSlot(localStorage, i + 1)) })),
  current: () => (st.slotLive ? SLOT : null),
  onContinue: () => { menu.hide(); lockOrPause(); },
  onNew: (n, name) => { save(); st.slotLive = false; writeSlot(localStorage, n, newSave(S.createGame(), name)); reloadTo(true); },
  onLoad: n => { if (n === SLOT && st.slotLive) { menu.hide(); lockOrPause(); return; } save(); st.slotLive = false; localStorage.setItem(LAST, String(n)); reloadTo(true); },
  onSettings: () => st.gfxMenu(true),
  onExport: n => { if (n === SLOT) save(); const g = readSlot(localStorage, n); if (g) download(exportName(n, g), exportText(g)); },
  onImport: async (n, file) => { const r = parseImport(await file.text()); if (r.error) return r.error;
    if (n === SLOT && st.slotLive) { st.slotLive = false; localStorage.setItem(slotKey(n), JSON.stringify(r.save)); reloadTo(false); return null; }
    localStorage.setItem(slotKey(n), JSON.stringify(r.save)); return null; },
  onDelete: n => { if (n === SLOT && st.slotLive) { st.slotLive = false; deleteSlot(localStorage, n); reloadTo(false); return; } deleteSlot(localStorage, n); },
  onResume: () => { menu.hidePause(); lockOrPause(); },
  onQuit: () => { save(); menu.show('main'); menu.hidePause(); document.exitPointerLock(); },
});
$('gfx').style.zIndex = 9; // settings open over the menu and the pause panel
{ const auto = sessionStorage.getItem('tw-play'); sessionStorage.removeItem('tw-play');
  if (auto || params.has('play')) menu.showPause('Truffle Wood', `${G.meta.name} · click to play`); else menu.show('main'); }
// menu fly-over: a slow orbit through the wood, on a circle that keeps clear of the trunks (picked once from a few candidates)
const flyPath = (() => { let best = null, bestD = -1;
  for (const [cx, cz] of [[0, -8], [0, -4], [2, 0], [-4, -10], [4, -12]]) for (let r = 6; r <= 16; r += 1) { let md = 1e9;
    for (let k = 0; k < 48; k++) { const a = k / 48 * 6.28, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; for (const tr of trees) md = Math.min(md, Math.hypot(tr.position.x - x, tr.position.z - z) - tr.s * tr.trunkR); }
    if (md > bestD) { bestD = md; best = { cx, cz, r }; } }
  return best; })();
let freeCam = false, fcSpeed = 15; const fc = new B.Vector3();
addEventListener('wheel', e => { if (!freeCam) return; fcSpeed = Math.max(2, Math.min(300, fcSpeed * (e.deltaY < 0 ? 1.25 : 0.8))); ui.toast(`Free camera ${fcSpeed.toFixed(0)} m/s`); }, { passive: true });
addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas) return; yaw -= e.movementX * 0.0024; pitch = Math.max(-1.35, Math.min(1.35, pitch - e.movementY * 0.0024)); });

// aim: the truffle closest to the view ray, within reach
let aimedLoose = null; Object.defineProperties(st, { aimedLoose: { get: () => aimedLoose, set: v => { aimedLoose = v; } } }); let REACH = S.stat(G, 'reach'); Object.defineProperties(st, { REACH: { get: () => REACH, set: v => { REACH = v; } } }); const ray = new THREE.Vector3(), tmp = new THREE.Vector3(), camPos = new THREE.Vector3(); let aimed = null; Object.defineProperties(st, { aimed: { get: () => aimed, set: v => { aimed = v; } } });
const unlitMat = (name, c, alpha = 1) => { const m = new B.StandardMaterial(name, scene); m.disableLighting = true; m.emissiveColor = c; m.fogEnabled = false; m.alpha = alpha; m.backFaceCulling = false; return m; };
const markerGeo = new THREE.TorusGeometry(0.17, 0.018, 8, 32); markerGeo.rotateX(Math.PI / 2);
const marker = toMesh('marker', markerGeo); marker.material = unlitMat('markerM', lin(0xffe066).scale(1.5)); marker.isVisible = false;
function findAim() {
  let best = null, bestAlong = 1e9;
  for (const L of [T, zoneLive()]) for (const t of L) { if (!t.alive) continue; tmp.set(t.x - camPos.x, t.y + t.s * 0.45 - camPos.y, t.z - camPos.z); // grove + streamed zone truffles (zones.js)
    const along = tmp.dot(ray); if (along <= 0 || along > REACH) continue; const perp = tmp.addScaledVector(ray, -along).length();
    if (perp < 0.16 + along * 0.025 && along < bestAlong) { best = t; bestAlong = along; } }
  return best;
}
const ringGeo = new THREE.RingGeometry(0.96, 1, 96); ringGeo.rotateX(-Math.PI / 2);
const sniffRing = toMesh('sniffRing', ringGeo); sniffRing.material = unlitMat('sniffM', lin(0xffd21f).scale(1.5), 0); sniffRing.material.disableDepthWrite = true; sniffRing.isVisible = false;
const flying = [];

export { GRAV, REACH, aimed, aimedLoose, camPos, doSniff, fc, fcSpeed, findAim, flyPath, flying, freeCam, jump, keys, marker, menu, mouseDown, player, ray, sniffAt, sniffRing, tmp, vy };
