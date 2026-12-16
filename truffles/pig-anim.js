// Pig handling showcase: a pink digger (dig -> pop -> grab -> place in pannier -> wiggle) and a potbelly hauler (fetch crate -> lift -> carry
// -> unload at a mini cart), looping, with per-action buttons, handling speed, slow-mo and an orbit camera. All the handling motion comes from
// pig-anims.js, the same module the game uses. Muted by default.
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makePig, animatePig, lc } from './pig-bjs.js';
import { createPigSounds } from './pig-sound.js';
import { makeTruffleGeometry } from './truffle.js';
import { toMeshIn, toonPiece, sRGBcol, makePanniers, pannierSlot, diggerPose, haulerPose, crateSlot, crateParts, handleT, launch, stepBody, CRATE_BACK } from './pig-anims.js';

const canvas = document.getElementById('c');
const engine = new B.Engine(canvas, true, { stencil: true }, false); engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2));
const scene = new B.Scene(engine); scene.useRightHandedSystem = true;
const hex = h => new B.Color3(...lc(h));
scene.clearColor = new B.Color4(...hex(0xf2a679).asArray(), 1);
scene.fogMode = B.Scene.FOGMODE_LINEAR; scene.fogStart = 10; scene.fogEnd = 26; scene.fogColor = hex(0xf2a679);
const cam = new B.ArcRotateCamera('cam', Math.PI / 2 + 0.35, 1.05, 8.5, new B.Vector3(0.7, 0.4, 0.4), scene);
cam.fov = 40 * Math.PI / 180; cam.minZ = 0.1; cam.lowerRadiusLimit = 1.5; cam.upperRadiusLimit = 16; cam.upperBetaLimit = 1.45; cam.wheelPrecision = 60; cam.attachControl(canvas, true);
const hemi = new B.HemisphericLight('hemi', new B.Vector3(0, 1, 0), scene); hemi.diffuse = hex(0x9bb8ff); hemi.groundColor = hex(0x6a4a3a); hemi.specular = B.Color3.Black(); hemi.intensity = 0.9;
const sun = new B.DirectionalLight('sun', new B.Vector3(4, -3, -3).normalize(), scene); sun.position = sun.direction.scale(-12); sun.diffuse = hex(0xffb46a); sun.specular = B.Color3.Black(); sun.intensity = 3.2;
const sg = new B.ShadowGenerator(1024, sun); sun.autoUpdateExtends = false; Object.assign(sun, { orthoLeft: -5, orthoRight: 5, orthoTop: 5, orthoBottom: -5, shadowMinZ: 1, shadowMaxZ: 30 });
sg.usePercentageCloserFiltering = true; sg.bias = 0.002; sg.darkness = 0.3;
const pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [cam]); pipe.fxaaEnabled = true; pipe.imageProcessingEnabled = true;
pipe.imageProcessing.toneMappingEnabled = true; pipe.imageProcessing.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;

// ground patch: grass disc with a dirt patch under the digger and a path strip to the cart
const pbrC = (name, c) => { const m = new B.PBRMaterial(name, scene); m.albedoColor = hex(c); m.metallic = 0; m.roughness = 1; m.environmentIntensity = 0; return m; };
const disc = B.MeshBuilder.CreateCylinder('disc', { diameter: 10, height: 0.2, tessellation: 64 }, scene); disc.position.y = -0.1; disc.material = pbrC('grass', 0x7f9a46); disc.receiveShadows = true;
const dirt = B.MeshBuilder.CreateDisc('dirt', { radius: 1.3, tessellation: 40 }, scene); dirt.rotation.x = Math.PI / 2; dirt.position.set(-1.6, 0.005, 0.4); dirt.material = pbrC('dirt', 0x6a4a30); dirt.receiveShadows = true;
const path = B.MeshBuilder.CreateGround('path', { width: 1.4, height: 4.2 }, scene); path.position.set(1.6, 0.004, 0.6); path.material = pbrC('path', 0x8a6a48); path.receiveShadows = true;

// pigs (same scale as the game)
const PIG_SCALE = 0.55;
const mkPig = (kind, x, z, ry) => { const node = makePig(scene, kind); node.scaling.setAll(PIG_SCALE); node.position.set(x, 0, z); node.metadata.casters.forEach(m => sg.addShadowCaster(m));
  return { node, x, z, ry, home: { x, z, ry }, task: 'idle', poseT: 0, anim: 'idle', handling: 1, phase: Math.random() * 3 }; };
const digger = mkPig('pink', -1.6, -0.3, 0), hauler = mkPig('potbelly', 1.6, -1.0, 0);
const tGeo = makeTruffleGeometry(3, 4); tGeo.computeVertexNormals();
const truffleMat = new B.StandardMaterial('truffleM', scene); truffleMat.diffuseColor = hex(0x6a4630); truffleMat.specularColor = new B.Color3(0.08, 0.06, 0.05);
const lumpProto = toMeshIn(scene, 'lump', tGeo); lumpProto.material = truffleMat; lumpProto.setEnabled(false);
const makeFill = n => { const m = toMeshIn(scene, 'pannierFill', tGeo); m.material = truffleMat; m.parent = n; m.alwaysSelectAsActiveMesh = true; const o = new THREE.Object3D(), buf = new Float32Array(13 * 16);
  for (let i = 0; i < 12; i++) { pannierSlot(i, o); o.rotation.set(i, i * 2, i * 0.5); o.updateMatrix(); buf.set(o.matrix.elements, (i + 1) * 16); }
  m.thinInstanceSetBuffer('matrix', buf, 16, false); m.thinInstanceCount = 1; return m; };
digger.basket = makePanniers(scene, digger.node, makeFill);
const setBag = () => { const n = digger.bag; digger.basket.sides[0].fill.thinInstanceCount = 1 + Math.min(12, Math.ceil(n / 2)); digger.basket.sides[1].fill.thinInstanceCount = 1 + Math.min(12, Math.floor(n / 2)); };
digger.bag = 0;

// crate (toon, same shape as the game's) + a few lumps; mini cart
const crateGeo = mergeGeometries(crateParts().map(([g, c]) => sRGBcol(g, c)));
const crateNode = new B.TransformNode('crate', scene); sg.addShadowCaster(toonPiece(scene, 'crateMesh', crateGeo, crateNode, 0.012));
for (let i = 0; i < 5; i++) { const l = lumpProto.clone('crateLump'); l.setEnabled(true); l.parent = crateNode; l.scaling.setAll(0.08); l.position.set(((i % 3) - 1) * 0.2, 0.16, (i < 3 ? -0.08 : 0.1)); }
const CRATE_HOME = new B.Vector3(1.6, 0, -2.4);
const cart = new B.TransformNode('cart', scene); cart.position.set(3.0, 0, 3.4); cart.rotation.y = 0.3;
{ const parts = [], add = (g, c) => parts.push(sRGBcol(g, c));
  const box = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); add(g, c); };
  box(1.2, 0.08, 0.8, 0, 0.45, 0, 0x8a5a32); for (const sz of [-1, 1]) box(1.2, 0.25, 0.05, 0, 0.6, sz * 0.38, 0x9a6a3e); for (const sx of [-1, 1]) box(0.05, 0.25, 0.8, sx * 0.58, 0.6, 0, 0x9a6a3e);
  for (const sz of [-1, 1]) { const w = new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16); w.rotateX(Math.PI / 2); w.translate(0, 0.28, sz * 0.45); add(w, 0x5c3d24); }
  box(0.06, 0.06, 1.0, -0.9, 0.42, 0, 0x5c3d24); sg.addShadowCaster(toonPiece(scene, 'cart', mergeGeometries(parts), cart)); }
const UNLOAD_SPOT = { x: 1.6, z: 2.3 };

// ---------- sound (muted by default)
let voices = null, ac = null;
const say = (name, pitch = 1) => { if (voices && !muted) voices[name]?.({ pitch, gain: 0.6 }); };

// ---------- motion helpers
const face = (p, x, z, dt) => { let da = Math.atan2(x - p.x, z - p.z) - p.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); p.ry += da * Math.min(1, dt * 7); return Math.abs(da); };
const walkTo = (p, x, z, stop, dt) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d <= stop + 0.01) { p.anim = 'idle'; return true; }
  face(p, x, z, dt); const v = Math.min(d - stop, 1.3 * dt); p.x += dx / d * v; p.z += dz / d * v; p.anim = 'walk'; return false; };

// each pig runs a list of steps; a step is { t: name, ...state } advanced by stepDigger/stepHauler
let truffle = null; // the digger's current loose truffle { m, r, vel, w, rest }
function newTruffle(x, z) { const m = lumpProto.clone('loose'); m.setEnabled(true); m.scaling.setAll(0.13); m.rotationQuaternion = B.Quaternion.FromEulerAngles(1, 2, 3); m.position.set(x, 0.1, z); sg.addShadowCaster(m);
  return { m, r: 0.13 * 0.45 }; }
const D = digger, H = hauler;
const ahead = (p, d) => ({ x: p.x + Math.sin(p.ry) * d, z: p.z + Math.cos(p.ry) * d });
const plans = {
  digLoop: () => ['home', 'sniff', 'dig', 'settle', 'fetch', 'grab', 'place', 'wiggle'],
  sniff: () => ['sniff'], dig: () => ['dig', 'settle'], grab: () => ['ensureTruffle', 'fetch', 'grab', 'place', 'wiggle'], wiggle: () => ['wiggle'],
  haulLoop: () => ['resetCrate', 'toCrate', 'faceCrate', 'lift', 'toCart', 'turn', 'unload', 'rest'],
  lift: () => ['resetCrate', 'toCrate', 'faceCrate', 'lift'], unload: () => ['ensureCrate', 'turn', 'unload'],
};
D.queue = []; H.queue = [];
function startStep(p) { p.step = p.queue.shift(); p.t = 0; p.poseT = 0; }
function stepDigger(p, dt) {
  if (!p.step) { if (!p.queue.length) { if (loop) p.queue = plans.digLoop(); else { p.anim = 'idle'; p.task = 'idle'; return; } } startStep(p); }
  p.t += dt; const s = p.step, done = () => { p.step = null; };
  switch (s) {
    case 'home': if (walkTo(p, p.home.x, p.home.z, 0.05, dt) && face(p, p.x, p.z + 5, dt) < 0.05) done(); return;
    case 'sniff': p.anim = 'sniff'; p.task = 'sniff'; if (p.t > 1.2) done(); return;
    case 'dig': p.anim = 'sniff'; p.task = 'dig';
      if (p.t > 1.0) { const a = ahead(p, 0.55); if (truffle) truffle.m.dispose(); truffle = newTruffle(a.x, a.z); const side = Math.random() < 0.5 ? 1 : -1, ang = p.ry + side * 1.1;
        launch(truffle, Math.sin(ang) * 0.9, Math.cos(ang) * 0.9); say('snort'); done(); } return;
    case 'settle': p.anim = 'idle'; p.task = 'watch'; if (truffle) face(p, truffle.m.position.x, truffle.m.position.z, dt); if (!truffle || truffle.rest) done(); return;
    case 'ensureTruffle': if (!truffle || truffle.held) { const a = ahead(p, 0.9); truffle = newTruffle(a.x, a.z); truffle.m.position.y = truffle.r; truffle.rest = true; } done(); return;
    case 'fetch': p.task = 'walk'; if (walkTo(p, truffle.m.position.x, truffle.m.position.z, 0.5, dt) && face(p, truffle.m.position.x, truffle.m.position.z, dt) < 0.06) done(); return;
    case 'grab': p.task = 'grab'; p.anim = 'sniff'; p.poseT += dt; if (p.poseT >= handleT('grab', p.handling)) { p.side = p.side ? 0 : 1; truffle.held = true; p.carry = { mesh: truffle.m, side: p.side }; say('grunt'); done(); } return;
    case 'place': p.task = 'place'; p.anim = 'idle'; p.poseT += dt; if (p.poseT >= handleT('place', p.handling)) { truffle.m.dispose(); truffle = null; p.basket.sides[p.carry.side].squash = 1; p.carry = null;
      p.bag = p.bag >= 10 ? 1 : p.bag + 1; setBag(); done(); } return;
    case 'wiggle': p.task = 'wiggle'; p.anim = 'happy'; p.poseT += dt; if (p.poseT >= handleT('wiggle', p.handling) + 0.3) { say('happy'); done(); } return;
  }
}
// hauler: crate world-space while handled; on its back it is parented to the pig root (like the game's setHolder)
let crateOnBack = false;
function crateToBack(p) { const r = crateNode; r.parent = p.node.metadata.root; r.scaling.setAll(CRATE_BACK / PIG_SCALE); r.position.copyFrom(crateSlot(p.node, 0, PIG_SCALE)); r.rotation.set(0, Math.PI / 2, 0); crateOnBack = true; }
function crateToWorld() { const r = crateNode; const wp = r.getAbsolutePosition().clone(); r.parent = null; r.position.copyFrom(wp); r.scaling.setAll(crateOnBack ? CRATE_BACK : 1); crateOnBack = false; }
function stepHauler(p, dt) {
  if (!p.step) { if (!p.queue.length) { if (loop) p.queue = plans.haulLoop(); else { p.anim = 'idle'; p.task = 'idle'; return; } } startStep(p); }
  p.t += dt; const s = p.step, done = () => { p.step = null; };
  switch (s) {
    case 'resetCrate': if (crateOnBack) crateToWorld(); crateNode.position.copyFrom(CRATE_HOME); crateNode.scaling.setAll(1); crateNode.rotation.set(0, 0, 0); done(); return;
    case 'ensureCrate': if (!crateOnBack) crateToBack(p); done(); return;
    case 'toCrate': p.task = 'walk'; if (walkTo(p, CRATE_HOME.x, CRATE_HOME.z, 0.65, dt)) done(); return;
    case 'faceCrate': if (face(p, crateNode.position.x, crateNode.position.z, dt) < 0.05) { p.handle = { kind: 'lift', crates: [{ node: crateNode, from: crateNode.position.clone(), slot: 0 }] }; done(); } return;
    case 'lift': p.task = 'lift'; p.anim = 'idle'; p.poseT += dt; if (p.poseT >= handleT('lift', p.handling)) { p.handle = null; crateToBack(p); say('grunt'); done(); } return;
    case 'toCart': p.task = 'walk'; if (walkTo(p, UNLOAD_SPOT.x, UNLOAD_SPOT.z, 0.05, dt)) done(); return;
    case 'turn': if (face(p, p.x, p.z + 5, dt) < 0.05) { // facing +z, the cart is on its right: the crate slides off toward it
      crateToWorld(); const rx = Math.cos(p.ry), rz = -Math.sin(p.ry); p.handle = { kind: 'unload', side: 1, crates: [{ node: crateNode, slot: 0, to: new B.Vector3(p.x + rx * 0.95, 0, p.z + rz * 0.95) }] }; done(); } return;
    case 'unload': p.task = 'unload'; p.anim = 'idle'; p.poseT += dt; if (p.poseT >= handleT('unload', p.handling)) { p.handle = null; say('happy'); done(); } return;
    case 'rest': p.anim = 'happy'; if (p.t > 1.0) done(); return;
  }
}

// ---------- UI
const ui = document.getElementById('ui'); let loop = true, slow = 1, muted = true;
const btn = (label, fn, cls) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; if (cls) b.className = cls; ui.appendChild(b); return b; };
const run = (p, name) => { loop = false; loopB.classList.remove('on'); loopB.textContent = 'Loop: off'; p.queue = plans[name](); p.step = null; };
const loopB = btn('Loop: on', () => { loop = !loop; loopB.classList.toggle('on', loop); loopB.textContent = 'Loop: ' + (loop ? 'on' : 'off'); }, 'on');
const lab = t => { const s = document.createElement('span'); s.textContent = t; ui.appendChild(s); };
lab('Digger:'); btn('Sniff', () => run(D, 'sniff')); btn('Dig', () => run(D, 'dig')); btn('Grab & place', () => run(D, 'grab')); btn('Wiggle', () => run(D, 'wiggle'));
lab('Hauler:'); btn('Lift crate', () => run(H, 'lift')); btn('Unload', () => run(H, 'unload'));
const slider = (label, min, max, val, on) => { const w = document.createElement('label'), r = document.createElement('input'), o = document.createElement('b');
  r.type = 'range'; r.min = min; r.max = max; r.step = 0.05; r.value = val; o.textContent = '×' + (+val).toFixed(2); r.oninput = () => { o.textContent = '×' + (+r.value).toFixed(2); on(+r.value); };
  w.append(label + ' ', r, ' ', o); ui.appendChild(w); return r; };
slider('Handling', 1, 2.2, 1, v => { D.handling = H.handling = v; });
slider('Slow-mo', 0.25, 1, 1, v => { slow = v; });
const soundB = btn('Sound: off', () => { muted = !muted; soundB.textContent = 'Sound: ' + (muted ? 'off' : 'on'); soundB.classList.toggle('on', !muted);
  if (!ac) { ac = new AudioContext(); voices = createPigSounds(ac, ac.destination); } if (muted) ac.suspend(); else ac.resume(); });
// ---------- frame
let clock = 0; const fpsEl = document.getElementById('fps'); let fa = 0, fn = 0;
engine.runRenderLoop(() => {
  const rdt = Math.min(engine.getDeltaTime() / 1000, 0.05), dt = rdt * slow; clock += dt;
  fa += rdt; fn++; if (fa > 0.5) { fpsEl.textContent = Math.round(fn / fa) + ' fps'; fa = 0; fn = 0; }
  if (hold) for (const [p, h] of [[D, hold.D], [H, hold.H]]) { Object.assign(p, h); p.t = clock; } else { stepDigger(D, dt); stepHauler(H, dt); }
  if (truffle && !truffle.rest && !truffle.held) stepBody(truffle, dt, []);
  for (const p of [D, H]) { p.node.position.set(p.x, 0, p.z); p.node.rotation.y = p.ry; animatePig(p.node, clock + p.phase, p.anim);
    if (p === D) { if (p.step === 'dig') p.node.metadata.root.rotation.x = 0.15 + Math.sin(p.t * 22) * 0.06; /* rooting about with the snout */ else diggerPose(p, dt); } else haulerPose(p, PIG_SCALE); }
  scene.render();
});
addEventListener('resize', () => engine.resize());
// test harness (verification screenshots): __show.hold('sleep') freezes both pigs in a named pose; hold(null) resumes the loop
let hold = null;
const POSE_ANIM = { idle: 'idle', walk: 'walk', sniff: 'sniff', happy: 'happy', surprised: 'surprised', sleep: 'sleep' };
function holdPose(name) {
  if (!name) { hold = null; return; }
  loop = false; D.queue = []; H.queue = []; D.step = H.step = null; D.carry = null; H.handle = null; if (crateOnBack) crateToWorld(); crateNode.position.copyFrom(CRATE_HOME); crateNode.scaling.setAll(1); crateNode.rotation.set(0, 0, 0);
  const base = { task: 'idle', poseT: 0, carry: null, handle: null, step: null };
  hold = { D: { ...base, anim: POSE_ANIM[name] || 'idle', ry: 0 }, H: { ...base, anim: POSE_ANIM[name] || 'idle', ry: 0 } };
  for (const p of [D, H]) { p.x = p.home.x; p.z = p.home.z; p.node.metadata.seed = 1; p.phase = 0; }
  if (name === 'dig') Object.assign(hold.D, { anim: 'sniff', step: 'dig' });
  if (name === 'grab') Object.assign(hold.D, { anim: 'sniff', task: 'grab', poseT: 0.15 });
  if (name === 'place') { if (truffle) truffle.m.dispose(); truffle = newTruffle(D.x, D.z + 0.6); truffle.held = true; D.bag = 6; setBag(); Object.assign(hold.D, { anim: 'idle', task: 'place', poseT: 0.2, carry: { mesh: truffle.m, side: 1 } }); }
  if (name === 'carry') { D.bag = 10; setBag(); }
  if (name === 'lift') Object.assign(hold.H, { task: 'lift', poseT: 0.4, handle: { kind: 'lift', crates: [{ node: crateNode, from: CRATE_HOME.clone(), slot: 0 }] } });
  if (name === 'unload') { H.x = UNLOAD_SPOT.x; H.z = UNLOAD_SPOT.z; crateToBack(H); crateToWorld();
    Object.assign(hold.H, { task: 'unload', poseT: 0.4, handle: { kind: 'unload', side: 1, crates: [{ node: crateNode, slot: 0, to: new B.Vector3(H.x + 0.95, 0, H.z) }] } }); }
}
window.__show = { hold: holdPose, D, H, scene, cam, get truffle() { return truffle; }, run, setSlow: v => { slow = v; } };
