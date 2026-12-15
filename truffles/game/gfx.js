// Truffle Wood: gfx.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import { setVolumes } from '../sound.js';
import { st } from './state.js';
import { DEV, applyMusicVol, cam, canvas, csm, engine, gfxVol, params, refreshShadows, scene, sun, sunDisc } from './scene.js';
import { V, VQ, sweep, valley } from './world.js';
import { bushVariants, farVariants, treeVariants } from './vegetation.js';
import { setGrassDensity } from './truffles.js';
import { NF, NL, leafMesh } from './props.js';
import { $, ui } from './save.js';
import { menu } from './input.js';
Object.defineProperties(st, { setGfx: { get: () => setGfx } });
Object.defineProperties(st, { gfxMenu: { get: () => gfxMenu } });

// ---------- post: god rays, bloom, ACES, vignette, FXAA (MSAA optional) ----------
const rays = new B.VolumetricLightScatteringPostProcess('godrays', { postProcessRatio: 1.0, passRatio: 0.5 }, cam, sunDisc, 60, B.Texture.BILINEAR_SAMPLINGMODE, engine, false, scene);
rays.exposure = 0.32; rays.decay = 0.965; rays.weight = 0.55; rays.density = 0.95;
rays.includedMeshes = [...treeVariants, ...farVariants, ...bushVariants].flatMap(v => [v.leaves, v.branches]).concat(scene.meshes.filter(m => /^(cart|stall)/.test(m.name))).concat(valley.occluders); // only big occluders: cheaper occlusion pass
// god rays is the first pass, so it owns the scene buffer: make that HDR (+ MSAA with ?msaa=4; off by default to hold 60 fps at retina)
rays._textureType = B.Constants.TEXTURETYPE_HALF_FLOAT; rays.samples = +(params.get('msaa') || 1);
const pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [cam]);
pipe.fxaaEnabled = true;
pipe.bloomEnabled = true; pipe.bloomThreshold = 0.85; pipe.bloomWeight = 0.35; pipe.bloomKernel = 64; pipe.bloomScale = 0.5;
pipe.imageProcessingEnabled = true;
const ip = pipe.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.0; ip.contrast = 1.0;
ip.vignetteEnabled = true; ip.vignetteWeight = 2.2; ip.vignetteColor = new B.Color4(0.1, 0.03, 0, 0); ip.vignetteBlendMode = B.ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;

// ---------- loop ----------
const fpsEl = document.getElementById('fps');

// ---------- graphics settings: presets + individual controls, saved, applied live; Auto steps quality to hold the refresh rate ----------
const GFX_KEY = 'truffle-wood-bjs-gfx', DPR = Math.min(devicePixelRatio, 2);
// Every preset keeps the look's identity (sunset sky, fog, god rays, bloom, leaf colours, outlines);
// lower ones cut what you barely see: resolution, shadow-map size and filtering, grass count, falling-leaf count, MSAA.
const PRESETS = {
  low: { scale: 0.5, grass: 0.55, shadows: 'low', rays: true, bloom: true, aa: 'fxaa', leaves: 'low', detail: 0 }, // detail: mid-frequency ground mottling
  medium: { detail: 1, scale: 0.62, grass: 0.8, shadows: 'low', rays: true, bloom: true, aa: 'fxaa', leaves: 'high' },
  high: { detail: 1, scale: 0.75, grass: 1, shadows: 'high', rays: true, bloom: true, aa: 'fxaa', leaves: 'high' },
  ultra: { detail: 1, scale: 1, grass: 1, shadows: 'high', rays: true, bloom: true, aa: 'msaa', leaves: 'high' },
};
const PRESET_NAMES = ['low', 'medium', 'high', 'ultra'];
const gfx = Object.assign({ preset: 'auto', fps: DEV, volMaster: 1, volMusic: 0.6, volSfx: 1 }, PRESETS.high, JSON.parse(localStorage.getItem(GFX_KEY) || '{}')); Object.defineProperties(st, { gfx: { get: () => gfx } });
let autoLevel = 2, autoLocked = false, autoGood = 0, autoWarm = 6, autoLast = 0;
const bushLeaves = bushVariants.map(v => v.leaves);
function applyGfx() {
  engine.setHardwareScalingLevel(1 / (DPR * gfx.scale)); st.groundDetail = gfx.detail ?? 1;
  setGrassDensity(gfx.grass);
  st.leafCount = gfx.leaves === 'low' ? Math.round((NL + NF) / 2) : NL + NF; leafMesh.thinInstanceCount = st.leafCount;
  // shadows: off / low (1 cascade, bushes don't cast) / high (3 cascades)
  sun.shadowEnabled = gfx.shadows !== 'off';
  // (filtering quality stays fixed: changing it recompiles every material, a mid-game hitch when Auto switches)
  V(() => valley.setQuality(VQ[gfx.preset] || (gfx.scale >= 0.75 ? 'high' : gfx.scale >= 0.6 ? 'medium' : 'low'))); // shadow map size + box, streaming radii
  const rl = csm.getShadowMap().renderList;
  for (const m of bushLeaves) { const i = rl.indexOf(m); if (gfx.shadows === 'high' && i < 0) rl.push(m); if (gfx.shadows !== 'high' && i >= 0) rl.splice(i, 1); }
  // god rays own the HDR scene buffer when on; otherwise the pipeline's first pass does
  const attached = cam._postProcesses.includes(rays);
  if (gfx.rays && !attached) cam.attachPostProcess(rays, 0); if (!gfx.rays && attached) cam.detachPostProcess(rays);
  if (pipe.bloomEnabled !== gfx.bloom) pipe.bloomEnabled = gfx.bloom;
  const msaa = gfx.aa === 'msaa' ? 4 : 1;
  rays.samples = gfx.rays ? msaa : 1; pipe.samples = gfx.rays ? 1 : msaa;
  if (pipe.fxaaEnabled !== (gfx.aa === 'fxaa')) pipe.fxaaEnabled = gfx.aa === 'fxaa';
  setVolumes({ master: gfx.volMaster, music: gfx.volMusic, sfx: gfx.volSfx }); gfxVol.master = gfx.volMaster; gfxVol.music = gfx.volMusic; applyMusicVol();
  fpsEl.style.display = gfx.fps ? 'block' : 'none'; refreshShadows();
}
function setGfx(change, fromAuto = false, rerender = true) {
  Object.assign(gfx, change);
  if (!fromAuto && !('preset' in change) && Object.keys(change).some(k => k !== 'fps' && !k.startsWith('vol'))) gfx.preset = 'custom';
  if (change.preset && PRESETS[change.preset]) Object.assign(gfx, PRESETS[change.preset]);
  if (change.preset === 'auto') { autoLocked = false; autoGood = 0; autoWarm = 4; Object.assign(gfx, PRESETS[PRESET_NAMES[autoLevel]]); }
  applyGfx(); if (!fromAuto) localStorage.setItem(GFX_KEY, JSON.stringify(gfx)); if (gfxOpen() && rerender) renderGfx();
}
// Auto: start at High; if the frame rate stays below 55 fps (target 60, also on 120 Hz screens), step down a preset.
// After 20 s at full speed it probes one step up (never past High: Ultra is opt-in); if that drops, it goes back and stays.
const autoWin = [];
function autoTick(f, span) {
  if (gfx.preset !== 'auto' || document.hidden) { autoWin.length = 0; return; }
  if ((autoWarm -= span) > 0) return;
  // judge ~4 s windows by their median, so a one-second hitch (tab switch, GC, another app) doesn't drop quality
  autoWin.push(f); if (autoWin.length < 8) return;
  const med = autoWin.sort((a, b) => a - b)[4]; autoWin.length = 0; autoLast = med;
  const go = lv => { autoLevel = lv; autoWarm = 3; setGfx(PRESETS[PRESET_NAMES[lv]], true); };
  // keep Medium or above whenever ~55 fps is reachable: only drop to Low below 50
  if (med < (autoLevel === 1 ? 50 : 55) && autoLevel > 0) { if (autoGood < 0) autoLocked = true; autoGood = 0; go(autoLevel - 1); } // a failed probe up locks the level
  else if (med >= 59 && !autoLocked && autoLevel < 2) { if (autoGood < 0) autoGood = 0; if ((autoGood += 4) >= 20) { autoGood = -1; go(autoLevel + 1); } }
  else if (autoGood < 0) autoGood = 0;
}
const gfxOpen = () => $('gfx').style.display === 'block'; Object.defineProperties(st, { gfxOpen: { get: () => gfxOpen } });
function gfxMenu(on) { $('gfx').style.display = on ? 'block' : 'none'; if (on) { if (ui.shopOpen()) ui.openShop(false); renderGfx(); document.exitPointerLock(); }
  else if (!document.pointerLockElement && !menu.isOpen() && !menu.pauseOpen()) { const r = canvas.requestPointerLock(); r?.catch?.(() => menu.showPause()); } } // closing settings goes back to the menu / pause it came from
$('gear').addEventListener('click', e => { e.stopPropagation(); gfxMenu(!gfxOpen()); });
function renderGfx() {
  const p = $('gfx').querySelector('.presets');
  p.innerHTML = ['auto', ...PRESET_NAMES].map(k => `<button data-p="${k}" class="${gfx.preset === k ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('');
  const sel = (k, opts) => `<select data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(gfx[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  $('gfx-list').innerHTML = [
    ['Render scale', `<input type="range" data-k="scale" min="0.5" max="1" step="0.05" value="${gfx.scale}"><small>${Math.round(gfx.scale * 100)}%</small>`],
    ['Grass density', `<input type="range" data-k="grass" min="0.15" max="1" step="0.05" value="${gfx.grass}"><small>${Math.round(gfx.grass * 100)}%</small>`],
    ['Shadows', sel('shadows', [['off', 'Off'], ['low', 'Low'], ['high', 'High']])],
    ['God rays', sel('rays', [[true, 'On'], [false, 'Off']])],
    ['Bloom', sel('bloom', [[true, 'On'], [false, 'Off']])],
    ['Antialiasing', sel('aa', [['off', 'Off'], ['fxaa', 'FXAA'], ['msaa', 'MSAA 4x']])],
    ['Leaf particles', sel('leaves', [['low', 'Low'], ['high', 'High']])],
    ['FPS counter (P)', sel('fps', [[true, 'On'], [false, 'Off']])],
    ['<b>Audio</b>', ''],
    ...[['Master', 'volMaster'], ['Music', 'volMusic'], ['Sound effects', 'volSfx']].map(([l, k]) =>
      [l, `<input type="range" data-k="${k}" min="0" max="1" step="0.05" value="${gfx[k]}"><small>${Math.round(gfx[k] * 100)}%</small>`]),
  ].map(([l, c]) => `<label><span>${l}</span><span>${c}</span></label>`).join('');
  $('gfx-note').textContent = gfx.preset === 'auto' ? `Auto is using ${PRESET_NAMES[autoLevel]} (${Math.round(engine.getRenderWidth())}×${Math.round(engine.getRenderHeight())} px)` : `${Math.round(engine.getRenderWidth())}×${Math.round(engine.getRenderHeight())} px`;
}
$('gfx').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) setGfx({ preset: b.dataset.p }); });
$('gfx').addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; let v = e.target.value;
  if (e.target.type === 'range') { // don't rebuild the panel mid-drag: update the % label and the preset buttons only
    setGfx({ [k]: +v }, false, false); e.target.nextElementSibling.textContent = Math.round(v * 100) + '%';
    $('gfx').querySelectorAll('button[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === gfx.preset)); return; }
  v = v === 'true' ? true : v === 'false' ? false : v; setGfx({ [k]: v }); });
if (gfx.preset === 'auto') Object.assign(gfx, PRESETS[PRESET_NAMES[autoLevel]]);
applyGfx();
// nothing in this scene uses pointer picking: skip Babylon's per-mousemove scene pick (it ray-tests tree meshes on every move)
scene.skipPointerMovePicking = true; scene.skipPointerDownPicking = true; scene.skipPointerUpPicking = true;
// static meshes: freeze world matrices (thin-instance data stays dynamic)
sweep(); for (const m of scene.meshes) if (m.parent && !/^(sky|sunDisc|marker|sniffRing|flying|truffleTpl|machete|dig|loose|chest|coinFx)/.test(m.name)) m.freezeWorldMatrix();
let fpsAcc = 0, fpsN = 0, fpsT = 0, stepT = 0; Object.defineProperties(st, { fpsAcc: { get: () => fpsAcc, set: v => { fpsAcc = v; } }, fpsN: { get: () => fpsN, set: v => { fpsN = v; } }, fpsT: { get: () => fpsT, set: v => { fpsT = v; } }, stepT: { get: () => stepT, set: v => { stepT = v; } } });
const camTarget = new B.Vector3(), touched = new Set(), fwd = new THREE.Vector3(), side = new THREE.Vector3(), mv = new THREE.Vector3(), down = new THREE.Vector3(0, -0.35, 0);

export { PRESET_NAMES, autoLast, autoLevel, autoLocked, autoTick, camTarget, down, fpsEl, fwd, gfx, gfxMenu, mv, pipe, rays, setGfx, side, touched };
