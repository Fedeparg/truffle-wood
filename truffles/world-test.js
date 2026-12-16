// Viewer for valley.js (the 500 m valley, loaded from the Blender map). Walk / fly around; T toggles a top-down map; 1/2/3 quality; B toggles the bridge repair.
// URL: ?quality=medium|low|high  ?size=500 (1000 = scaled data point)  ?fog=170  ?rays=0
// Console helpers: __goto(x,z,yaw,pitch,fly,upMetres), __shot(name) (POSTs a jpeg to a local receiver), __perf(ms)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import { buildValley, QUALITY } from './valley.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c'), hudEl = document.getElementById('hud');
const engine = new B.Engine(canvas, false, { stencil: true, powerPreference: 'high-performance' }, false);
const DPR = Math.min(devicePixelRatio, 2);
const scene = new B.Scene(engine); scene.useRightHandedSystem = true;
const lin = h => { const c = new THREE.Color(h); return new B.Color3(c.r, c.g, c.b); };
const SCALES = { low: 0.5, medium: 0.62, high: 0.75 };
let quality = params.get('quality') || 'medium', BASE_FOG = +(params.get('fog') || 170);

// sky, sun, fog (same as the game)
const SUN_DIR = new B.Vector3(-0.32, 0.14, -1).normalize();
B.Effect.ShadersStore.skyVertexShader = `precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 p; void main(){ p = normalize(position); gl_Position = worldViewProjection * vec4(position, 1.); }`;
B.Effect.ShadersStore.skyFragmentShader = `precision highp float; uniform vec3 uSun; varying vec3 p; void main(){ float y = p.y; float s = max(dot(p, uSun), 0.);
  vec3 c = mix(vec3(0.95,0.5,0.24), vec3(0.85,0.45,0.48), smoothstep(0.0,0.2,y)); c = mix(c, vec3(0.3,0.38,0.55), smoothstep(0.15,0.6,y));
  c = mix(vec3(0.9,0.6,0.42), c, smoothstep(-0.05,0.02,y)); c += vec3(1.0,0.55,0.25) * pow(s, 12.) * 0.55; gl_FragColor = vec4(c, 1.); }`;
const sky = B.MeshBuilder.CreateSphere('sky', { diameter: 400, segments: 32 }, scene);
{ const sm = new B.ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'uSun'] }); sm.setVector3('uSun', SUN_DIR); sm.backFaceCulling = false; sm.disableDepthWrite = true; sky.material = sm; }
sky.infiniteDistance = true; sky.isPickable = false; sky.applyFog = false;
const sunDisc = B.MeshBuilder.CreateSphere('sunDisc', { diameter: 12, segments: 24 }, scene);
{ const m = new B.StandardMaterial('sunM', scene); m.disableLighting = true; m.emissiveColor = lin(0xfff0c8).scale(1.6); m.fogEnabled = false; sunDisc.material = m; sunDisc.applyFog = false; }
scene.fogMode = B.Scene.FOGMODE_LINEAR; scene.fogColor = new B.Color3(0.82, 0.52, 0.36); scene.clearColor = new B.Color4(0.9, 0.6, 0.42, 1);
const FOG_COL = new B.Color3(0.82, 0.52, 0.36), MIST_COL = new B.Color3(0.66, 0.62, 0.66);
const cam = new B.FreeCamera('cam', new B.Vector3(0, 5, 0), scene); cam.fov = 60 * Math.PI / 180; cam.minZ = 0.05; cam.inputs.clear();
const hemi = new B.HemisphericLight('hemi', new B.Vector3(0, 1, 0), scene); hemi.diffuse = lin(0x9fb0e0); hemi.groundColor = lin(0x5a4a2a); hemi.specular = B.Color3.Black(); hemi.intensity = 0.9;
const sun = new B.DirectionalLight('sun', SUN_DIR.scale(-1), scene); sun.diffuse = lin(0xffb46a); sun.specular = sun.diffuse; sun.intensity = 3.2;
const csm = new B.ShadowGenerator(2048, sun); csm.usePercentageCloserFiltering = true; csm.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
csm.bias = 0.0015; csm.normalBias = 0.02; csm.darkness = 0.15; csm.transparencyShadow = false; csm.getShadowMap().refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;

const SIZE = +(params.get('size') || 500);
const valley = await buildValley(scene, { sun, shadow: csm, sunDir: SUN_DIR, quality, groveClear: params.get('grove') !== '1', groveSun: params.get('shade') !== '1', size: SIZE }); // ?shade=1: old behaviour (valley trees shade the grove)
window.valley = valley;

// post: god rays + bloom + ACES + vignette + FXAA (as in the game)
const rays = new B.VolumetricLightScatteringPostProcess('godrays', { postProcessRatio: 1.0, passRatio: 0.5 }, cam, sunDisc, 60, B.Texture.BILINEAR_SAMPLINGMODE, engine, false, scene);
rays.exposure = 0.32; rays.decay = 0.965; rays.weight = 0.55; rays.density = 0.95; rays.includedMeshes = valley.occluders; rays._textureType = B.Constants.TEXTURETYPE_HALF_FLOAT;
const pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [cam]); pipe.fxaaEnabled = true; pipe.bloomEnabled = true; pipe.bloomThreshold = 0.85; pipe.bloomWeight = 0.35; pipe.bloomKernel = 64; pipe.bloomScale = 0.5; pipe.imageProcessingEnabled = true;
{ const ip = pipe.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.vignetteEnabled = true; ip.vignetteWeight = 2.2; ip.vignetteColor = new B.Color4(0.1, 0.03, 0, 0); ip.vignetteBlendMode = B.ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY; }
function setQuality(q) { quality = q; valley.setQuality(q); engine.setHardwareScalingLevel(1 / (DPR * SCALES[q])); } setQuality(quality);
const useRays = params.get('rays') !== '0'; if (!useRays) cam.detachPostProcess(rays);

// player
const P = { x: valley.spawn.x, z: valley.spawn.z, yaw: 0, pitch: -0.05, fly: false, y: 0 }, keys = new Set(); let top = false;
addEventListener('keydown', e => { keys.add(e.code); const q = { Digit1: 'low', Digit2: 'medium', Digit3: 'high' }[e.code]; if (q) setQuality(q); if (e.code === 'KeyF') P.fly = !P.fly; if (e.code === 'KeyT') setTop(!top);
  if (e.code === 'KeyB') { window.__bridge = !window.__bridge; valley.setBridgeRepaired(window.__bridge); } if (e.code === 'KeyH') hudEl.style.display = hudEl.style.display ? '' : 'none'; });
addEventListener('keyup', e => keys.delete(e.code));
canvas.addEventListener('click', () => canvas.requestPointerLock?.());
addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { P.yaw -= e.movementX * 0.0025; P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - e.movementY * 0.0025)); } });
function setTop(on) { top = on; if (on) { cam.mode = B.Camera.ORTHOGRAPHIC_CAMERA; scene.fogEnd = 2500; scene.fogStart = 2000; cam.maxZ = 3000; } else { cam.mode = B.Camera.PERSPECTIVE_CAMERA; cam.maxZ = Math.max(300, BASE_FOG + 120); } streamKick = true; }
let streamKick = true;
function movePlayer(dt) {
  const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), sp = (keys.has('ShiftLeft') ? 12 : 4.5) * (P.fly ? 4 : 1);
  const nx = P.x + (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * r) * sp * dt, nz = P.z + (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * r) * sp * dt;
  if (P.fly || valley.walkable(nx, nz)) { P.x = nx; P.z = nz; }
  const g = valley.heightAt(P.x, P.z); P.y = P.fly ? Math.max(P.y, g + 3) + ((keys.has('Space') ? 1 : 0) - (keys.has('KeyC') ? 1 : 0)) * 25 * dt : g + 1.6;
}
function placeCamera() {
  if (top) { cam.position.set(0, 800, 0.001); cam.setTarget(new B.Vector3(0, 0, 0)); const a = engine.getRenderWidth() / engine.getRenderHeight(), hh = valley.half + 70; cam.orthoTop = hh; cam.orthoBottom = -hh; cam.orthoLeft = -hh * a; cam.orthoRight = hh * a; return; }
  cam.position.set(P.x, P.y, P.z); const cp = Math.cos(P.pitch); cam.setTarget(new B.Vector3(P.x - Math.sin(P.yaw) * cp, P.y + Math.sin(P.pitch), P.z - Math.cos(P.yaw) * cp)); }

const si = new B.SceneInstrumentation(scene); si.captureFrameTime = true; const ei = new B.EngineInstrumentation(engine); ei.captureGPUFrameTime = true;
let last = performance.now(), frameDt = 16, shotName = null; const ftimes = [];
scene.onBeforeRenderObservable.add(() => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; frameDt = dt * 1000; ftimes.push(frameDt); if (ftimes.length > 600) ftimes.shift();
  movePlayer(dt);
  if (!top) { const m = valley.mist; scene.fogEnd = BASE_FOG * (1 - 0.4 * m); scene.fogStart = Math.min(25, scene.fogEnd * 0.3); scene.fogColor.copyFrom(B.Color3.Lerp(FOG_COL, MIST_COL, m)); }
  placeCamera(); sunDisc.position.copyFrom(cam.position).addInPlace(SUN_DIR.scale(180));
  valley.update(cam, dt, { instant: streamKick }); streamKick = false;
});
scene.onAfterRenderObservable.add(() => { if (shotName) { const n = shotName; shotName = null; const d = canvas.toDataURL('image/jpeg', 0.9); fetch('http://localhost:5199/?name=' + n, { method: 'POST', body: d }).then(() => (window.__shotDone = n)).catch(e => (window.__shotDone = 'ERR ' + e)); } });
setInterval(() => { const s = valley.stats(), f = 1000 / Math.max(1, frameDt), mem = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(0) : '?';
  hudEl.textContent = `${quality}  ${f.toFixed(0)} fps  ${engine.getRenderWidth()}x${engine.getRenderHeight()}  draws ${si.drawCallsCounter.current}  gpu ${(ei.gpuFrameTimeCounter.current / 1e6).toFixed(1)} ms\nzone ${valley.zoneAt(P.x, P.z)} ${valley.biomeAt(P.x, P.z)}  pos ${P.x.toFixed(0)},${P.z.toFixed(0)} ${P.fly ? 'fly' : 'walk'}${top ? '  TOP-DOWN' : ''}\ntrees L0/L1 ${s.trees.l0}/${s.trees.l1} of ${s.placed} placed  grass chunks ${s.chunks}  tile LODs ${s.terrain.lod.join('/')} swaps ${s.terrain.swaps}  js ${mem} MB`; }, 250);
const sleep = ms => new Promise(r => setTimeout(r, ms));
window.__goto = (x, z, yaw, pitch = -0.05, fly = false, up = 0) => { Object.assign(P, { x, z, yaw, pitch, fly }); P.y = valley.heightAt(x, z) + (up || 1.6); streamKick = true; setTop(false); };
window.__top = on => setTop(on);
window.__shot = async name => { window.__shotDone = null; await sleep(1200); shotName = name; for (let i = 0; i < 100 && !window.__shotDone; i++) await sleep(50); return window.__shotDone; };
window.__perf = async ms => { await sleep(ms); const a = [...ftimes].sort((x, y) => x - y); return { fps: +(1000 / a[Math.floor(a.length / 2)]).toFixed(0), low1: +(1000 / a[Math.floor(a.length * 0.99)]).toFixed(0), draws: si.drawCallsCounter.current, gpuMs: +(ei.gpuFrameTimeCounter.current / 1e6).toFixed(1), stats: valley.stats() }; };
engine.runRenderLoop(() => scene.render()); addEventListener('resize', () => engine.resize());

// ---- scripted escape attempts (no AI): a bot sprints at a wall at max speed and hops with max jump (+1.6 m) and double jump (+1.6 m) = 3.2 m of height.
// rule 'game' = the game's current movement rule (polygon + water, and slopes > 48 deg block only while the ground is above your feet); 'blocked' = that PLUS valley.blocked().
// __escape(x, z, dx, dz, rule, secs) -> { maxGround: highest ground (m above the start) the bot stood on, reach: metres travelled along (dx,dz), maxFeet, outside }
const inP = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
window.__escape = (x0, z0, dx, dz, rule = 'blocked', secs = 25) => {
  const l = Math.hypot(dx, dz); dx /= l; dz /= l; const G = 16, V0 = Math.sqrt(2 * G * 1.6), SP = 12.3, dt = 1 / 60, h = (x, z) => valley.heightAt(x, z);
  let x = x0, z = z0, y = h(x, z), v = 0, hops = 0, maxGround = 0, maxFeet = 0; const base = y;
  const ok = (nx, nz) => { if (!inP(nx, nz, valley.bounds)) return false; if (valley.deepWater(nx, nz)) return false;
    const hh = h(nx, nz), d = Math.hypot(nx - x, nz - z); if (d > 1e-6 && hh > y + 0.05 && (hh - h(x, z)) / d > 1.1) return false; return rule === 'game' || !valley.blocked(nx, nz, y); };
  for (let t = 0; t < secs; t += dt) {
    const on = y <= h(x, z) + 1e-4; if (on) hops = 0;
    if (on && v <= 0) v = V0; else if (!on && v < 0 && hops < 1) { hops++; v = V0; } // hop whenever possible (second jump at the top of the first)
    const nx = x + dx * SP * dt, nz = z + dz * SP * dt; if (ok(nx, nz)) { x = nx; z = nz; } else if (ok(nx, z)) x = nx; else if (ok(x, nz)) z = nz;
    y = Math.max(h(x, z), y + v * dt - 0.5 * G * dt * dt); v -= G * dt; maxGround = Math.max(maxGround, h(x, z) - base); maxFeet = Math.max(maxFeet, y - base); }
  return { reach: +((x - x0) * dx + (z - z0) * dz).toFixed(1), maxGround: +maxGround.toFixed(2), maxFeet: +maxFeet.toFixed(2), inside: inP(x, z, valley.bounds), end: [+x.toFixed(1), +z.toFixed(1)] };
};
// attempt at every boundary edge: from 20 m inside, every `step` m along the polygon, run outward. Returns the worst case per rule.
window.__escapeAll = (rule = 'blocked', step = 12) => { const B_ = valley.bounds, res = []; let worst = { maxGround: -1 }, n = 0, escapes = 0;
  for (let i = 0; i < B_.length; i++) { const A = B_[i], C = B_[(i + 1) % B_.length], len = Math.hypot(C[0] - A[0], C[1] - A[1]), tx = (C[0] - A[0]) / len, tz = (C[1] - A[1]) / len; let nx = -tz, nz = tx; if (!inP((A[0] + C[0]) / 2 + nx * 6, (A[1] + C[1]) / 2 + nz * 6, B_)) { nx = -nx; nz = -nz; }
    for (let s = 8; s < len - 8; s += step) { const px = A[0] + tx * s, pz = A[1] + tz * s, sx = px + nx * 20, sz = pz + nz * 20; if (!valley.walkable(sx, sz)) continue; const r = window.__escape(sx, sz, -nx, -nz, rule, 12); n++; if (!r.inside) escapes++; if (r.maxGround > worst.maxGround) worst = { ...r, edge: i, from: [+sx.toFixed(0), +sz.toFixed(0)] }; } }
  return { rule, attempts: n, escapes, worst }; };
// walk-reachability (1 m grid flood fill from the spawn under valley.blocked): which zones / how far up
window.__reach = () => { const N = 520, o = -260, seen = new Uint8Array(N * N), q = [[Math.round(valley.spawn.x - o), Math.round(valley.spawn.z - o)]]; seen[q[0][1] * N + q[0][0]] = 1; let maxH = -1e9, maxOut = 0; const zones = {};
  while (q.length) { const [i, j] = q.pop(), x = i + o, z = j + o; const hh = valley.terrainAt(x, z); maxH = Math.max(maxH, hh); const zn = valley.zoneAt(x, z); zones[zn] = (zones[zn] || 0) + 1;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + a, nj = j + b; if (ni < 0 || nj < 0 || ni >= N || nj >= N || seen[nj * N + ni]) continue; if (valley.blocked(ni + o, nj + o, valley.terrainAt(x, z))) continue; seen[nj * N + ni] = 1; q.push([ni, nj]); } }
  return { cells: Object.values(zones).reduce((a, b) => a + b, 0), zones, maxGroundH: +maxH.toFixed(1) }; };
