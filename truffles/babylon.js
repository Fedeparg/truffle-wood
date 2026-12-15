// Truffle Wood, Babylon.js port of truffles/main.js (engine comparison): same game, same sim.js, own save key.
// Geometry (truffles, ez-tree oaks, grass blade, leaf cards) is generated with three.js and converted to Babylon VertexData.
import * as B from '@babylonjs/core';
import { PBRCustomMaterial } from '@babylonjs/materials/custom/pbrCustomMaterial';
import { SkyMaterial } from '@babylonjs/materials/sky/skyMaterial';
import * as THREE from 'three';
import { Tree } from '@dgreenheck/ez-tree';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeTruffleGeometry } from './truffle.js';
import * as S from './sim.js';
import { audio, audioStarted, step, sfx, sfxOut, setVolumes } from './sound.js';
import { CHESTS, chestPlace, chestRocks, chestLog, chestBushes, chestColliders, floorAt, pushOut, chestGeos, rockGeos, logGeos, chestOpenPose, OPEN_T } from './chests.js';
import { toMeshIn, makePanniers, pannierSlot, diggerPose, haulerPose, crateSlot, crateParts, handleT, launch, stepBody } from './pig-anims.js';
// music.js (being written by another agent): picked up automatically once the file exists; until then, no music
const musicMod = Object.values(import.meta.glob('./music.js'))[0];
let music = null, musicStarting = false;
function startMusic() { if (music || musicStarting || !musicMod) return; musicStarting = true;
  musicMod().then(m => { music = m.createMusic(audio()); applyMusicVol(); return music.start(); }).catch(e => console.warn('[music]', e)); }
const duckMusic = () => music?.duck?.(0.5, 1.2);
// music.js plays through its own Tone.js output (not our music gain), so the Music and Master sliders drive its setVolume
const applyMusicVol = () => music?.setVolume?.(gfxVol.music * gfxVol.master);
const gfxVol = { master: 1, music: 0.6 };
import { createHud } from './hud.js';
import { migrate, activeSlot, hasSlot, readSlot, writeSlot, deleteSlot, slotKey, newSave, summary, exportText, exportName, parseImport, LAST, SLOTS as SAVE_SLOTS } from './saves.js';
import { createMenu } from './menu.js';
import { buildValley } from './valley.js';
import { ZONES } from './world.js';
import { makePig, animatePig } from './pig-bjs.js';
import { createPigSounds } from './pig-sound.js';

// DEV: development-only UI (key help line at the bottom, FPS counter on by default). Set false for the final build.
const DEV = true;
if (!DEV) document.getElementById('help')?.remove();

const canvas = document.getElementById('c');
const engine = new B.Engine(canvas, false, { stencil: true, powerPreference: 'high-performance' }, false);
engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2));
const scene = new B.Scene(engine);
scene.useRightHandedSystem = true; // same coordinates as three.js
const params = new URLSearchParams(location.search);
const WRAP = +(params.get('wrap') ?? 1.5);
const GLOW = params.has('noglow') ? 0 : 1; // ?noglow: only Babylon's physical subsurface translucency, no hand-written backlight

// three.js colours are linear after hex decode; Babylon PBR works in linear too
const lin = (h) => { const c = new THREE.Color(h); return new B.Color3(c.r, c.g, c.b); };
// THREE.BufferGeometry -> Babylon mesh
const toMesh = (name, g) => toMeshIn(scene, name, g); // (shared with the pig showcase: pig-anims.js)
// thin instances from a list of three Matrix4 (same memory layout as Babylon matrices)
function setInstances(mesh, mats, dynamic = false) {
  const buf = new Float32Array(mats.length * 16); mats.forEach((m, i) => buf.set(m.elements, i * 16));
  mesh.thinInstanceSetBuffer('matrix', buf, 16, !dynamic); return buf;
}
const o = new THREE.Object3D();
const mat4 = (p, r, s) => { o.position.copy(p); o.rotation.copy(r); typeof s === 'number' ? o.scale.setScalar(s) : o.scale.copy(s); o.updateMatrix(); return o.matrix.clone(); };

// ---------- camera ----------
const cam = new B.FreeCamera('cam', new B.Vector3(0, 1.6, 8), scene);
cam.fov = 60 * Math.PI / 180; cam.minZ = 0.05; cam.maxZ = 300; cam.inputs.clear();

// ---------- sun, sky, fog ----------
const SUN_DIR = new B.Vector3(-0.32, 0.14, -1).normalize();
const SUN_COL = lin(0xffb46a);
let sky;
if (params.get('sky') === 'preetham') { // Babylon's built-in physical sky
  const sm = new SkyMaterial('sky', scene); sm.backFaceCulling = false;
  sm.useSunPosition = true; sm.sunPosition = SUN_DIR.scale(100); sm.turbidity = 12; sm.rayleigh = 3; sm.luminance = 0.6; sm.mieCoefficient = 0.008; sm.mieDirectionalG = 0.85;
  sky = B.MeshBuilder.CreateSphere('sky', { diameter: 400, segments: 32, sideOrientation: B.Mesh.BACKSIDE }, scene); sky.material = sm;
} else { // the same hand-tuned sunset gradient as the three.js version
  B.Effect.ShadersStore.skyVertexShader = `precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 p;
    void main(){ p = normalize(position); gl_Position = worldViewProjection * vec4(position, 1.); }`;
  B.Effect.ShadersStore.skyFragmentShader = `precision highp float; uniform vec3 uSun; varying vec3 p;
    void main(){ float y = p.y; float s = max(dot(p, uSun), 0.);
      vec3 c = mix(vec3(0.95,0.5,0.24), vec3(0.85,0.45,0.48), smoothstep(0.0,0.2,y));
      c = mix(c, vec3(0.3,0.38,0.55), smoothstep(0.15,0.6,y));
      c = mix(vec3(0.9,0.6,0.42), c, smoothstep(-0.05,0.02,y));
      c += vec3(1.0,0.55,0.25) * pow(s, 12.) * 0.55;
      gl_FragColor = vec4(c, 1.); }`;
  const sm = new B.ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'uSun'] });
  sm.setVector3('uSun', SUN_DIR); sm.backFaceCulling = false; sm.disableDepthWrite = true;
  sky = B.MeshBuilder.CreateSphere('sky', { diameter: 400, segments: 32 }, scene); sky.material = sm;
}
sky.infiniteDistance = true; sky.isPickable = false; sky.applyFog = false;
const sunDisc = B.MeshBuilder.CreateSphere('sunDisc', { diameter: 12, segments: 24 }, scene);
{ const m = new B.StandardMaterial('sunM', scene); m.disableLighting = true; m.emissiveColor = lin(0xfff0c8).scale(1.6); m.fogEnabled = false; sunDisc.material = m; sunDisc.applyFog = false; }
scene.fogMode = B.Scene.FOGMODE_LINEAR; scene.fogStart = 18; scene.fogEnd = 90; scene.fogColor = new B.Color3(0.82, 0.52, 0.36); // three uses 0xd98a5a; matched to the sky's horizon colour here so the far ground melts into the sky instead of a red band
scene.clearColor = new B.Color4(0.9, 0.6, 0.42, 1);

// hemi is created first so the sun is the last light: after the light loop the shader's `shadow` holds the sun's shadow (used by the backlight glow)
const hemi = new B.HemisphericLight('hemi', new B.Vector3(0, 1, 0), scene);
hemi.diffuse = lin(0x9fb0e0); hemi.groundColor = lin(0x5a4a2a); hemi.specular = B.Color3.Black(); hemi.intensity = 0.9;
const sun = new B.DirectionalLight('sun', SUN_DIR.scale(-1), scene);
sun.diffuse = SUN_COL; sun.specular = SUN_COL; sun.intensity = 3.2;

// One shadow map over the whole wood, rendered once and only refreshed when something that casts changes (pick, decor, stall, settings).
// The sun never moves and the casters are static, so turning the camera costs no shadow work (cascades re-rendered 3 passes every frame).
// The light sits at the wood's centre; extents fit all casters. A low sun compresses the ground ~8x along its direction, so 4096 is plenty.
// (the valley owns the sun's ortho box: it follows the player and re-renders the map when it moved; see valley.js)
const csm = new B.ShadowGenerator(4096, sun);
csm.usePercentageCloserFiltering = true; csm.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
csm.bias = 0.0015; csm.normalBias = 0.02; csm.darkness = 0.15; csm.transparencyShadow = false;
csm.getShadowMap().refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
let shadowDirty = 0; const refreshShadows = () => { shadowDirty = 2; };

// ---------- the 500 m valley (valley.js) around the grove. The grove's own content keeps its old local coordinates (centre 0,0, ground y 0)
// under groveNode, which sits at valley.grove on the valley's flat grove disc; saves, sim positions and colliders are unchanged.
// Every root node the game creates is moved under groveNode by sweep() (Babylon notifies onNewMeshAdded a tick later, too late for
// freezeWorldMatrix, so this is done by hand); nodes that exist after valley code ran (V) belong to the valley and stay world-space.
const valley = await buildValley(scene, { sun, shadow: csm, sunDir: SUN_DIR, quality: 'medium', groveClear: true });
const GX = valley.grove.x, GZ = valley.grove.z, GY = valley.terrainAt(GX, GZ);
const groveNode = new B.TransformNode('grove', scene); groveNode.position.set(GX, GY, GZ);
const valleyOwned = new Set(scene.rootNodes); let streamKick = true;
function sweep() { for (const n of [...scene.rootNodes]) { if (n === groveNode || valleyOwned.has(n) || n instanceof B.Camera) continue;
  const frozen = [n, ...n.getDescendants(false)].filter(d => d.isWorldMatrixFrozen); frozen.forEach(d => d.unfreezeWorldMatrix());
  n.parent = groveNode; frozen.forEach(d => d.freezeWorldMatrix()); } }
const V = f => { sweep(); const r = f(); for (const n of scene.rootNodes) valleyOwned.add(n); return r; };
const wx = x => x + GX, wz = z => z + GZ; // grove-local -> valley world
// valley.walkable() treats all ground below waterY - 0.35 as water, but the grove and the low land east of it sit at y -2.5..-3 with no water
// there (stuck at the grove's edge). Same rule, but "water" = the water mesh is actually under you (ray test, only on low ground).
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const _wr = new B.Ray(new B.Vector3(), new B.Vector3(0, -1, 0), 200);
function walkable(x, z) { if (!inPoly(x, z, valley.bounds)) return false; if (valley.heightAt(x, z) > valley.terrainAt(x, z) + 0.01) return true; // on the bridge deck
  if (valley.terrainAt(x, z) > valley.waterY - 0.35) return true; const wm = scene.getMeshByName('water'); if (!wm) return true; _wr.origin.set(x, 50, z); return !_wr.intersectsMesh(wm).hit; }
const groundAt = (x, z) => valley.heightAt(x + GX, z + GZ) - GY; // valley ground in grove-local height
const VQ = { low: 'low', medium: 'medium', high: 'high', ultra: 'high' }, FOG_BASE = { low: 110, medium: 140, high: 170, ultra: 170 };
const FOG_COL = new B.Color3(0.82, 0.52, 0.36), MIST_COL = new B.Color3(0.66, 0.62, 0.66);
const ZONE_NAME = Object.fromEntries(ZONES.map(z => [z.id, z.name])); ZONE_NAME[0] = 'The Wilds';

// ---------- material helper: PBR + wind sway + "sun shining through" ----------
const timeMats = [];
// ---------- ground breakup (owner: the ground read flat). Procedural, no assets. Refs: Ghibli/Kazuo Oga forest floors (big soft hue patches),
// BotW (grass takes the ground colour), A Short Hike (few flat tones, patchy), Sable (worn paths). Shared by ground, grass and path edges.
// groundTint(xz) multiplies the base albedo (owner: exaggerated): low-freq moss / dry olive / ochre bare / cool damp / reddish leaf-litter patches, mid-freq mottling (uDetail, 0 on Low), darker under canopies.
const GROUND_GLSL = `
float gh21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(gh21(i), gh21(i + vec2(1., 0.)), f.x), mix(gh21(i + vec2(0., 1.)), gh21(i + vec2(1., 1.)), f.x), f.y); }
vec3 groundTint(vec2 xz, float detail) {
  float a = gvn(xz * 0.13) * 0.6 + gvn(xz * 0.34 + 7.1) * 0.4, b = gvn(xz * 0.09 + 31.) * 0.65 + gvn(xz * 0.29 + 3.3) * 0.35;
  float e = gvn(xz * 0.2 + 57.) * 0.7 + gvn(xz * 0.55 + 5.) * 0.3, f = gvn(xz * 0.27 + 91.) * 0.6 + gvn(xz * 0.8 + 13.) * 0.4;
  vec3 c = vec3(1.);
  c = mix(c, vec3(0.40, 0.70, 0.32), smoothstep(0.5, 0.72, a));
  c = mix(c, vec3(1.75, 1.42, 0.52), smoothstep(0.5, 0.7, b));
  c = mix(c, vec3(1.70, 0.98, 0.48), smoothstep(0.36, 0.14, a));
  c = mix(c, vec3(0.52, 0.92, 1.25), smoothstep(0.58, 0.76, e) * 0.9);
  c = mix(c, vec3(1.55, 0.62, 0.42), smoothstep(0.64, 0.8, f) * 0.85);
  c *= mix(1., 0.62 + 0.76 * gvn(xz * 0.85 + 11.), detail);
  c *= mix(1., 0.8 + 0.4 * gvn(xz * 3.1 + 2.), detail * 0.8);
  float can = texture2D(uCanopy, (xz - vec2(${GX.toFixed(3)}, ${GZ.toFixed(3)})) / 100. + 0.5).r; // canopy map is grove-local
  c *= mix(vec3(1.), vec3(0.62, 0.66, 0.6), can);
  return c; }`;
const canopyTex = new B.DynamicTexture('canopyMap', { width: 256, height: 256 }, scene, false); canopyTex.wrapU = canopyTex.wrapV = B.Texture.CLAMP_ADDRESSMODE;
const groundMats = [];
// glow: three-style view-dependent backlight (looking toward the sun through thin things), added on top of Babylon's physical translucency
function pbr(name, { color = 0xffffff, rough = 0.95, translucent = 0, glow = 0, sway = null, swayTree = 0, tex = null, alpha = false, twoSided = false, emissive = null, wrap = 0, ground = null } = {}) {
  const m = new PBRCustomMaterial(name, scene);
  m.albedoColor = lin(color); m.metallic = 0; m.roughness = rough; m.environmentIntensity = 0;
  if (tex) { m.albedoTexture = tex; }
  if (alpha) { tex.hasAlpha = true; m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST; m.alphaCutOff = 0.5; m.useAlphaFromAlbedoTexture = true; }
  if (twoSided) { m.backFaceCulling = false; m.twoSidedLighting = true; }
  if (emissive) m.emissiveColor = emissive;
  if (translucent) { m.subSurface.isTranslucencyEnabled = true; m.subSurface.translucencyIntensity = translucent; m.subSurface.minimumThickness = 0; m.subSurface.maximumThickness = 0.05;
    m.subSurface.diffusionDistance = new B.Color3(1, 0.6, 0.3); m.subSurface.useAlbedoToTintTranslucency = true; }
  m.AddUniform('uTime', 'float', 0); m.AddUniform('uSunDir', 'vec3', SUN_DIR); m.AddUniform('uSunCol', 'vec3', SUN_COL);
  if (ground) { m.AddUniform('uCanopy', 'sampler2D', canopyTex); m.AddUniform('uDetail', 'float', 1); m.Fragment_Definitions(GROUND_GLSL); m.Fragment_Custom_Albedo(ground); groundMats.push(m); }
  if (sway) m.Vertex_After_WorldPosComputed(`
    float hh = clamp(position.y / ${sway.toFixed(2)}, 0., 1.); vec3 ip = finalWorld[3].xyz;
    worldPos.x += sin(uTime*1.6 + ip.x*0.35 + ip.z*0.25) * 0.05 * hh * hh;
    worldPos.z += cos(uTime*1.3 + ip.x*0.2) * 0.05 * hh * hh;
    vPositionW = worldPos.xyz;`);
  if (swayTree) m.Vertex_After_WorldPosComputed(` // ez-tree style leaf wind: tip of each leaf card moves, phase varies over the crown
    float wo = 6.28 * (sin(worldPos.x*0.21 + worldPos.y*0.13) * 0.5 + cos(worldPos.z*0.17 - worldPos.y*0.11) * 0.5);
    float w = 0.5*sin(uTime*0.5 + wo) + 0.3*sin(2.*uTime*0.5 + 1.3*wo) + 0.2*sin(5.*uTime*0.5 + 1.5*wo);
    worldPos.xz += uv.y * ${swayTree.toFixed(3)} * w;
    vPositionW = worldPos.xyz;`);
  // wrap: bend the shading normal toward the sun so a grazing sunset sun still lights the scene (stands in for three's toon ramp)
  if (wrap) m.Fragment_Before_Lights(`normalW = normalize(normalW + uSunDir * ${wrap.toFixed(2)});`);
  if (glow) m.Fragment_Before_FinalColorComposition(`
    float back = pow(max(dot(-viewDirectionW, uSunDir), 0.), 5.);
    finalDiffuse += surfaceAlbedo.rgb * uSunCol * back * shadow * ${glow.toFixed(2)};`);
  m.onBindObservable.add(() => { const e = m.getEffect(); if (e) { e.setFloat('uTime', time); if (ground) e.setFloat('uDetail', groundDetail); } });
  timeMats.push(m); return m;
}
let time = 0, groundDetail = 1;

// leaf canvases (same drawing as three version)
function leafCanvas(clump) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const leaf = (cx, cy, s, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.scale(s, s);
    x.beginPath(); x.moveTo(0, -60); x.bezierCurveTo(38, -40, 40, 20, 0, 60); x.bezierCurveTo(-40, 20, -38, -40, 0, -60); x.fillStyle = '#fff'; x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -50); x.lineTo(0, 58); x.stroke(); x.restore(); };
  if (!clump) leaf(128, 128, 1.9, 0);
  else for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 85; leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 0.55 + Math.random() * 0.3, Math.random() * 6.28); }
  const t = new B.Texture(c.toDataURL(), scene); t.anisotropicFilteringLevel = 8; return t;
}
const leafTex = leafCanvas(false);

// ---------- ground + grass ----------
const R = 35; // the grove's own grass (valley grass starts at grove.r - 2 = 34; the valley terrain is the ground now)
// (the old 100 m ground disc is gone: valley.js terrain is the ground)

// grass (owner: "not that simple"). Refs: Ghost of Tsushima procedural grass (GDC 2021: blades bent by height, gathered in clumps that share
// height/colour/lean), the Ghibli-style grass shader tutorials (root-to-tip gradient, curved tapered blades), BotW (blades take the ground's
// colour). Curved, tapered blades with N segments, built per LOD (N = 4 near, 2 mid, 1 far); a few taller seed-head stalks.
const bladeGeoN = N => { const w = 0.03, h = 0.15, pos = [], nor = [], col = [], idx = [];
  const dark = new THREE.Color(0x4a5622), mid = new THREE.Color(0x8f9a3e), tip = new THREE.Color(0xdccb6c), c = new THREE.Color();
  for (let i = 0; i <= N; i++) { const t = i / N, y = h * t * (1 - 0.1 * t * t), z = 0.32 * h * t * t, dy = h * (1 - 0.3 * t * t), dz = 0.64 * h * t, l = Math.hypot(dy, dz);
    const half = i === N ? 0 : w * Math.pow(1 - t, 0.75) * (1 + 0.25 * Math.sin(t * Math.PI)); // tapered, a little fuller in the middle
    c.copy(t < 0.5 ? dark : mid).lerp(t < 0.5 ? mid : tip, t < 0.5 ? t * 2 : (t - 0.5) * 2);
    const nx = 0, ny = 0.75 + 0.25 * (-dz / l), nz = 0.25 * (dy / l); // mostly up (takes the ground's light) + a bit of the bend's own normal
    const pts = i === N ? [0] : [-half, half]; for (const x of pts) { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c.r, c.g, c.b); } }
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const a = (N - 1) * 2; idx.push(a, a + 1, a + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; };
const seedGeo = (() => { const pos = [], col = [], idx = [], stalk = new THREE.Color(0x9a9050), head = new THREE.Color(0xe2cf92), H = 0.42, w = 0.006;
  for (const [y, z, x, c] of [[0, 0, w, stalk], [H * 0.5, 0.03, w * 0.8, stalk], [H * 0.82, 0.08, w * 0.6, stalk]]) { pos.push(-x, y, z, x, y, z); col.push(...c.toArray(), ...c.toArray()); }
  pos.push(-0.016, H * 0.88, 0.09, 0.016, H * 0.88, 0.09, 0, H * 1.05, 0.11); col.push(...head.toArray(), ...head.toArray(), ...head.toArray()); // the seed head
  idx.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6, 6, 7, 8);
  pos.splice(18, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(pos.length / 3).fill(0).flatMap(() => [0, 1, 0]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; })();
const GRASS = +(params.get('grass') || 170000);
const grassMat = pbr('grassM', { twoSided: true, translucent: 0.3, glow: GLOW * 0.9, sway: 0.15, wrap: WRAP, ground: 'surfaceAlbedo *= groundTint(vPositionW.xz, uDetail * 0.75);' }); // blades take the ground's tint below them
const GRASS_LOD = [[4, 11], [2, 24], [1, 1e9]]; // [segments, used while the chunk is nearer than this (m)]
const bladeLODGeo = GRASS_LOD.map(([n]) => bladeGeoN(n));

// ---------- trees + bushes: ez-tree, converted ----------
const imgSrc = (t) => t?.image?.src || t?.source?.data?.src;
const TREE_TINTS = [0xff8a3a, 0xffb347, 0xe0502e, 0xffc860], BUSH_TINTS = [0xc8a040, 0xd87a35, 0x9aa040];
const trees3 = TREE_TINTS.map((tint, k) => { const t = new Tree(); t.loadPreset(k % 2 ? 'Oak Medium' : 'Oak Large'); t.options.seed = 1000 + k * 77;
  t.options.leaves.tint = tint; t.options.bark.tint = 0xc8b8a8; t.generate(); return t; });
// LOD for the 40 ring trees (31-40 m away, in fog): same seed and shape, about half the leaf cards, each a bit bigger
const farTrees3 = TREE_TINTS.map((tint, k) => { const t = new Tree(); t.loadPreset(k % 2 ? 'Oak Medium' : 'Oak Large'); t.options.seed = 1000 + k * 77;
  t.options.leaves.tint = tint; t.options.bark.tint = 0xc8b8a8; t.options.leaves.count = Math.max(2, Math.round(t.options.leaves.count * 0.45)); t.options.leaves.size *= 1.35; t.generate(); return t; });
const bushes3 = ['Bush 1', 'Bush 2', 'Bush 3'].map((name, k) => { const t = new Tree(); t.loadPreset(name); t.options.seed = 300 + k; t.options.leaves.tint = BUSH_TINTS[k]; t.generate(); return t; });
// three's TextureLoader only sets texture.image once loaded: wait for the ez-tree data URLs
await new Promise(res => { const ok = () => [...trees3, ...farTrees3, ...bushes3].every(t => imgSrc(t.leavesMesh.material.map) && imgSrc(t.branchesMesh.material.map)) ? res() : setTimeout(ok, 20); ok(); });
function convertTree(t, name, tint, { leafEmissive, barkEmissive, barkColor, leafShadow = true, barkShadow = true }) {
  const lm3 = t.leavesMesh.material, bm3 = t.branchesMesh.material;
  const leafT = new B.Texture(imgSrc(lm3.map), scene); leafT.anisotropicFilteringLevel = 8;
  const leaves = toMesh(name + 'Leaves', t.leavesMesh.geometry);
  leaves.material = pbr(name + 'LeavesM', { color: tint, tex: leafT, alpha: true, twoSided: true, translucent: 0.4, glow: GLOW * 1.3, swayTree: 0.18, emissive: leafEmissive, wrap: WRAP * 0.6 });
  const barkT = new B.Texture(imgSrc(bm3.map), scene); barkT.vScale = bm3.map.repeat.y; barkT.uScale = bm3.map.repeat.x;
  const branches = toMesh(name + 'Bark', t.branchesMesh.geometry);
  const bm = pbr(name + 'BarkM', { color: barkColor, tex: barkT, rough: 0.9, emissive: barkEmissive, wrap: WRAP * 0.4 });
  if (bm3.normalMap) { const n = new B.Texture(imgSrc(bm3.normalMap), scene); n.vScale = barkT.vScale; n.uScale = barkT.uScale; bm.bumpTexture = n; }
  branches.material = bm;
  for (const m of [leaves, branches]) { m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; }
  if (leafShadow) csm.addShadowCaster(leaves); if (barkShadow) csm.addShadowCaster(branches);
  return { h: new THREE.Box3().setFromObject(t).max.y, trunkR: +(t.options.branch.radius[0] ?? t.options.branch.radius['0'] ?? 1), leaves, branches, mats: [] };
}
const treeVariants = trees3.map((t, k) => convertTree(t, 'tree' + k, TREE_TINTS[k], { leafEmissive: lin(TREE_TINTS[k]).scale(0.12), barkEmissive: lin(0x2a1d14), barkColor: 0xc8b8a8 }));
const farVariants = farTrees3.map((t, k) => convertTree(t, 'treeFar' + k, TREE_TINTS[k], { leafEmissive: lin(TREE_TINTS[k]).scale(0.12), barkEmissive: lin(0x2a1d14), barkColor: 0xc8b8a8 }));
const bushVariants = bushes3.map((t, k) => convertTree(t, 'bush' + k, BUSH_TINTS[k], { leafEmissive: lin(BUSH_TINTS[k]).scale(0.16), barkColor: t.options.bark.tint, barkShadow: false }));
const trees = [];
function tree(x, z, k, far = false) {
  const v = treeVariants[k % treeVariants.length], s = (7 + Math.random() * 2.5) / v.h;
  (far ? farVariants[k % farVariants.length] : v).mats.push(mat4(new THREE.Vector3(x, 0, z), new THREE.Euler(0, Math.random() * 6.28, 0), s));
  trees.push({ position: new THREE.Vector3(x, 0, z), s, trunkR: v.trunkR, crown: new THREE.Vector3(x, v.h * s * 0.72, z), crownR: v.h * s * 0.3 });
}
// a grove between the start point and the sun, plus a clearing behind the player
const spots = [[-6, -10], [3, -14], [9, -8], [-12, -18], [0, -24], [14, -20], [-18, -8], [20, -4], [-4, -32], [10, -32], [-22, -26], [24, -16], [-26, 4], [26, 10]];
spots.forEach(([x, z], i) => tree(x, z, i));
// darker, cooler ground under the canopies (ground, grass and path edges read this map); world [-50,50]^2 -> 256 px
function drawCanopy() { const x = canopyTex.getContext(); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
  for (const t of trees) { const cx = (t.position.x + 50) / 100 * 256, cy = (50 - t.position.z) / 100 * 256, /* canvas rows run to -z in the sampled texture (checked) */ r = t.crownR * 1.15 / 100 * 256;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.6, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
  canopyTex.update(false); }
// forest ring around the edge, plus a dense bush hedge closing the walkable area and a few bushes inside
drawCanopy();
const bush = (x, z, sz) => { const v = bushVariants[Math.floor(Math.random() * 3)]; v.mats.push(mat4(new THREE.Vector3(x, 0, z), new THREE.Euler(0, Math.random() * 6.28, 0), sz / v.h)); };
// (the edge hedge and tree ring are gone: the grove opens onto the valley)
for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28, r = 12 + Math.random() * 18; bush(Math.cos(a) * r, Math.sin(a) * r - 4, 0.9 + Math.random() * 0.7); }
for (const c of CHESTS) for (const b of chestBushes(c)) bush(b.x, b.z, b.s); // cover for the log chest (chests.js)
for (const v of [...treeVariants, ...farVariants, ...bushVariants]) { setInstances(v.leaves, v.mats); setInstances(v.branches, v.mats); if (!v.mats.length) { v.leaves.setEnabled(false); v.branches.setEnabled(false); } } // (no ring trees now: an empty thin-instance mesh would draw its template)

// dirt path from the clearing into the wood (also its own footstep sound)
const PATH = [[3, 15], [1, 9], [-1, 3], [-2, -4], [0, -12], [5, -20], [6, -30]];
let pathPts;
{ const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0.006, z))), N = 120, pos = [], idx = [];
  const uvs = [], len = curve.getLength();
  for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N), tg = curve.getTangent(i / N), sd = new THREE.Vector3(-tg.z, 0, tg.x).normalize(), w = (0.9 + Math.sin(i * 0.7) * 0.15) * 1.4;
    pos.push(p.x + sd.x * w, 0.006, p.z + sd.z * w, p.x - sd.x * w, 0.006, p.z - sd.z * w); uvs.push(0, i / N * len, 1, i / N * len); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  // path look (all in the shader): value drifts along its length, two worn lighter ruts, damp darker edges, mottling, pebbles,
  // and the outer ~30% of the (widened) ribbon fades into the ground's own tinted colour, so there's no hard border; grass grows over that fade
  const white = new B.DynamicTexture('pathUV', { width: 4, height: 4 }, scene, false); { const x = white.getContext(); x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); white.update(); }
  const GA = lin(0x7c8a3a), ga = `vec3(${GA.r.toFixed(4)}, ${GA.g.toFixed(4)}, ${GA.b.toFixed(4)})`;
  const m = toMesh('path', g); m.material = pbr('pathM', { color: 0x8a6a48, twoSided: true, wrap: WRAP, tex: white, ground: `
    float pd = abs(vMainUV1.x - 0.5) * 2.; float pl = vMainUV1.y; vec2 pw = vPositionW.xz;
    vec3 pc = surfaceAlbedo * (0.78 + 0.32 * gvn(vec2(pl * 0.22, 3.7)));
    float rut = exp(-pow((pd * 1.4 - 0.42) / 0.14, 2.));
    pc *= 1. + 0.14 * rut;
    pc *= mix(1., 0.66, smoothstep(0.42, 0.7, pd));
    pc *= mix(1., 0.88 + 0.24 * gvn(pw * 3.1), uDetail * (1. - 0.6 * rut));
    vec2 pq = pw * 11.; vec2 pi = floor(pq); vec2 pf = fract(pq) - 0.5 - (vec2(gh21(pi + 1.7), gh21(pi + 9.2)) - 0.5) * 0.5;
    float peb = step(0.82, gh21(pi)) * smoothstep(0.13, 0.09, length(pf));
    pc = mix(pc, pc * vec3(1.45, 1.4, 1.35), peb * (1. - smoothstep(0.6, 0.75, pd)));
    float spk = step(0.93, gh21(floor(pw * 34.))); pc *= 1. - 0.25 * spk * uDetail;
    surfaceAlbedo = mix(pc, ${ga} * groundTint(pw, uDetail), smoothstep(0.66, 0.98, pd));` });
  m.receiveShadows = true; m.material.zOffset = -1;
  pathPts = Array.from({ length: 200 }, (_, i) => curve.getPoint(i / 199)); }
const onPath = (x, z) => pathPts.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.9);
const underTree = (x, z) => trees.some(t => (t.position.x - x) ** 2 + (t.position.z - z) ** 2 < 16);

// ---------- truffles: data + thin instances (normal, ink outline, "truffle sense" glow) ----------
const VARIANTS = 6;
const tGeos = Array.from({ length: VARIANTS }, (_, i) => { const g = makeTruffleGeometry(i + 1, 5).toNonIndexed(); g.computeVertexNormals(); return g; });
const tMat = pbr('truffleM', { rough: 0.55, wrap: WRAP * 0.6 }); tMat.albedoColor = new B.Color3(1.8, 1.8, 1.8); // vertex colours are very dark in linear; three's toon ramp lifts them, this does the same
const tMatWhite = pbr('truffleWhiteM', { rough: 0.45, wrap: WRAP * 0.3, emissive: lin(0x6a5a30) }); tMatWhite.albedoColor = new B.Color3(3.4, 3.0, 2.2);
const ink = new B.StandardMaterial('ink', scene); ink.disableLighting = true; ink.emissiveColor = lin(0x1a0f08); ink.cullBackFaces = false; // back-face hull outline
const glowMat = new B.StandardMaterial('glow', scene); glowMat.disableLighting = true; glowMat.diffuseColor = B.Color3.Black(); glowMat.emissiveColor = B.Color3.White(); // emissive x per-instance colour glowMat.fogEnabled = false;
glowMat.alpha = 0.85; glowMat.depthFunction = B.Constants.ALWAYS; glowMat.disableDepthWrite = true; // seen through grass and trees
// truffle placement is deterministic (seeded) so picked truffles can be saved by index: once picked they never come back
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const trng = mulberry32(12345);
const truffleSpots = [];
spots.forEach(([x, z], k) => { for (let i = 0; i < 28; i++) { const a = trng() * 6.28, r = 0.7 + Math.pow(trng(), 0.8) * 3.2; truffleSpots.push([x + Math.cos(a) * r, z + Math.sin(a) * r, k]); } });
for (let i = 0; i < 14; i++) truffleSpots.push([(trng() - 0.5) * 3, 3 + trng() * 2.5, -1]);
const T = truffleSpots.map(([x, z, tree], n) => ({ x, z, tree, n, v: n % VARIANTS, i: Math.floor(n / VARIANTS), s: 0.08 * (0.85 + trng() * 0.35), rot: new THREE.Euler(trng(), trng() * 6.28, trng()), alive: true, kind: 'black' }));
const counts = Array(VARIANTS).fill(0); T.forEach(t => counts[t.v]++);
const tIM = [], tInk = [], tGlow = [];
// dynamic thin-instance buffers we keep references to; dirty ones are re-uploaded once per frame
const bufs = new Map(), dirty = new Set();
const instBuf = (mesh, kind, arr, stride) => { mesh.thinInstanceSetBuffer(kind, arr, stride, false); bufs.set(mesh.uniqueId + kind, arr); return arr; };
const bufOf = (mesh, kind) => bufs.get(mesh.uniqueId + kind);
const tpl = []; // plain (non-instanced) truffle meshes, cloned for the fly-to-camera pick animation
for (let v = 0; v < VARIANTS; v++) {
  const mk = (name, mat) => { const m = toMesh(name + v, tGeos[v]); m.material = mat; m.alwaysSelectAsActiveMesh = true;
    instBuf(m, 'matrix', new Float32Array(counts[v] * 16), 16); return m; };
  tIM[v] = mk('truffle', tMat); tIM[v].receiveShadows = true; csm.addShadowCaster(tIM[v]);
  instBuf(tIM[v], 'color', new Float32Array(counts[v] * 4).fill(1), 4);
  tInk[v] = mk('truffleInk', ink);
  tGlow[v] = mk('truffleGlow', glowMat); tGlow[v].useVertexColors = false; tGlow[v].renderingGroupId = 1; tGlow[v].setEnabled(false);
  instBuf(tGlow[v], 'color', new Float32Array(counts[v] * 4).fill(1), 4);
  tpl[v] = toMesh('truffleTpl' + v, tGeos[v]); tpl[v].setEnabled(false);
}
scene.setRenderingAutoClearDepthStencil(1, false); // glow group keeps the depth buffer but its material ignores it
const WHITE_TINT = [3.4, 3.0, 2.2, 1], NORMAL_TINT = [1, 1, 1, 1], GLOW_C = (() => { const c = lin(0xffd21f); return [c.r, c.g, c.b, 1]; })(), GLOW_SPECIAL = [1, 1, 1, 1];
const putM = (mesh, i) => { bufOf(mesh, 'matrix').set(o.matrix.elements, i * 16); dirty.add([mesh, 'matrix']); };
function drawTruffle(t, grow = 1) {
  const k = t.alive ? grow : 0;
  o.position.set(t.x, t.s * 0.45 * k, t.z); o.rotation.copy(t.rot); o.scale.setScalar(t.s * k); o.updateMatrix(); putM(tIM[t.v], t.i);
  o.scale.setScalar(t.s * 1.05 * k); o.updateMatrix(); putM(tInk[t.v], t.i);
  o.scale.setScalar(0); o.updateMatrix(); putM(tGlow[t.v], t.i);
  bufOf(tIM[t.v], 'color').set(t.kind === 'white' ? WHITE_TINT : NORMAL_TINT, t.i * 4);
  bufOf(tGlow[t.v], 'color').set(t.kind === 'white' ? GLOW_SPECIAL : GLOW_C, t.i * 4);
  dirty.add([tIM[t.v], 'color']); dirty.add([tGlow[t.v], 'color']);
}
function flushInstances() { const done = new Set(); for (const [m, k] of dirty) { const id = m.uniqueId + k; if (!done.has(id)) { done.add(id); m.thinInstanceBufferUpdated(k); } } dirty.clear(); }
const dirtGeo = new THREE.CircleGeometry(0.22, 14); dirtGeo.rotateX(-Math.PI / 2);
const dirt = toMesh('dirt', dirtGeo); dirt.material = pbr('dirtM', { color: 0x4a3322, wrap: WRAP }); dirt.receiveShadows = true; dirt.alwaysSelectAsActiveMesh = true; dirt.material.zOffset = -2; dirt.material.zOffsetUnits = -4;
// ground decal heights: ground 0 < path 0.006 < dirt 0.009 < hole 0.011 < mound 0.015. (The dirt used to sit *below* the path at
// 0.004 and relied on zOffset alone, which is slope-scaled: it held at grazing angles far away but vanished looking down up close.)
setInstances(dirt, T.map(t => mat4(new THREE.Vector3(t.x, 0.009, t.z), new THREE.Euler(), 1 + Math.random() * 0.3)));

let grassTotal = 0; // blades are in random order, so lowering thinInstanceCount thins the lawn evenly
// grass in clumps (Ghost of Tsushima): each clump shares a height, a tint and leans outward from its centre; blades skip truffle spots, the
// path and the chest rocks. Chunked 14 m so far chunks are frustum-culled and each picks a LOD by distance (updateGrassLOD).
const GCH = 14, grassChunks = [];
{ const cell = new Map(), key = (x, z) => `${Math.floor(x)},${Math.floor(z)}`, solid = chestColliders();
  for (const [x, z] of truffleSpots) { const k = key(x, z); (cell.get(k) || cell.set(k, []).get(k)).push([x, z]); }
  const byChunk = new Map(), tint = new THREE.Color(), ct = new THREE.Color(); let n = 0, ci = 0;
  const put = (k, kind, px, pz, m, c) => { let ch = byChunk.get(k); if (!ch) byChunk.set(k, ch = { b: [], s: [], cx: (Math.floor(px / GCH) + 0.5) * GCH, cz: (Math.floor(pz / GCH) + 0.5) * GCH }); (kind ? ch.s : ch.b).push(m, c); };
  // Voronoi clumps (as in Tsushima): blades are spread evenly, each belongs to the nearest jittered clump centre (0.55 m grid), so coverage
  // stays even while neighbouring blades share height, tint and lean
  const CL = 0.55, hsh = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  const clumpOf = (x, z) => { const gi = Math.floor(x / CL), gj = Math.floor(z / CL); let best = null, bd = 1e9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = gi + a, j = gj + b, cx = (i + hsh(i, j, 1)) * CL, cz = (j + hsh(i, j, 2)) * CL, d = (x - cx) ** 2 + (z - cz) ** 2;
      if (d < bd) { bd = d; best = [i, j, cx, cz]; } } return best; };
  while (n < GRASS && ci < GRASS * 1.5) { ci++;
    const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.7) * R, px = Math.cos(a) * r, pz = Math.sin(a) * r;
    let skip = false; for (let dx = -1; dx <= 1 && !skip; dx++) for (let dz = -1; dz <= 1 && !skip; dz++) for (const [x, z] of cell.get(key(px + dx, pz + dz)) || []) if ((px - x) ** 2 + (pz - z) ** 2 < 0.09) { skip = true; break; }
    if (skip || (px > -4 && px < 8 && pz > -32 && pz < 17 && onPath(px, pz)) || solid.some(c => (px - c.x) ** 2 + (pz - c.z) ** 2 < (c.r + 0.05) ** 2)) continue;
    const [i, j, cx, cz] = clumpOf(px, pz), ch = 0.75 + hsh(i, j, 3) * 0.8, lean = 0.1 + hsh(i, j, 4) * 0.3, f = Math.min(1, Math.hypot(px - cx, pz - cz) / (CL * 0.7));
    ct.setHSL(0.17 + (hsh(i, j, 5) - 0.5) * 0.07, 0.46 + hsh(i, j, 6) * 0.12, 0.45 + hsh(i, j, 7) * 0.13);
    const out = Math.atan2(px - cx, pz - cz); // bend direction (+z local) points away from the clump centre
    o.position.set(px, 0, pz); o.rotation.set(-lean * f, out + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.2, 'YXZ');
    o.scale.set(0.7 + Math.random() * 0.5, ch * (1.15 - 0.4 * f) * (0.7 + Math.random() * 0.5), 1); o.updateMatrix();
    tint.copy(ct).offsetHSL(0, 0, (Math.random() - 0.5) * 0.06).multiplyScalar(1.4);
    put(key(px / GCH, pz / GCH), 0, px, pz, o.matrix.elements.slice(), [tint.r, tint.g, tint.b, 1]); n++;
    if (Math.random() < 0.006) { o.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * 6.28, (Math.random() - 0.5) * 0.3); o.scale.setScalar(0.8 + Math.random() * 0.5); o.updateMatrix(); // seed-head stalks
      put(key(px / GCH, pz / GCH), 1, px, pz, o.matrix.elements.slice(), [tint.r * 0.95, tint.g * 0.95, tint.b * 0.95, 1]); } }
  for (const ch of byChunk.values()) { const nb = ch.b.length / 2, ns = ch.s.length / 2, mb = new Float32Array(nb * 16), cb = new Float32Array(nb * 4);
    for (let i = 0; i < nb; i++) { mb.set(ch.b[i * 2], i * 16); cb.set(ch.b[i * 2 + 1], i * 4); }
    const lods = bladeLODGeo.map((g, l) => { const m = toMesh('grass', g); m.material = grassMat; m.receiveShadows = true; m.isPickable = false;
      m.thinInstanceSetBuffer('matrix', mb, 16, true); m.thinInstanceSetBuffer('color', cb, 4, true); m.thinInstanceRefreshBoundingInfo(false); m.setEnabled(l === GRASS_LOD.length - 1); return m; });
    let seeds = null; if (ns) { const ms = new Float32Array(ns * 16), cs = new Float32Array(ns * 4); for (let i = 0; i < ns; i++) { ms.set(ch.s[i * 2], i * 16); cs.set(ch.s[i * 2 + 1], i * 4); }
      seeds = toMesh('grassSeed', seedGeo); seeds.material = grassMat; seeds.receiveShadows = true; seeds.isPickable = false; seeds.thinInstanceSetBuffer('matrix', ms, 16, true); seeds.thinInstanceSetBuffer('color', cs, 4, true); seeds.thinInstanceRefreshBoundingInfo(false); }
    grassChunks.push({ cx: ch.cx, cz: ch.cz, n: nb, ns, lods, seeds, lod: GRASS_LOD.length - 1 }); }
  grassTotal = n; o.rotation.order = 'XYZ'; /* the shared helper goes back to its usual order */ }
function updateGrassLOD(x, z) { for (const c of grassChunks) { const dx = Math.max(0, Math.abs(x - c.cx) - GCH / 2), dz = Math.max(0, Math.abs(z - c.cz) - GCH / 2), d = Math.hypot(dx, dz);
  const l = GRASS_LOD.findIndex(([, max]) => d < max); if (l !== c.lod) { c.lods[c.lod].setEnabled(false); c.lods[l].setEnabled(true); c.lod = l; } } }
function setGrassDensity(k) { for (const c of grassChunks) { const n = Math.max(1, Math.round(c.n * k)); c.lods.forEach(m => { m.thinInstanceCount = n; }); if (c.seeds) c.seeds.thinInstanceCount = Math.max(1, Math.round(c.ns * k)); } }

// ---------- three.js Group -> Babylon: bake world matrices, merge by kind (lit vertex-colour / unlit / textured) ----------
function bakeGroup(group, name) {
  group.updateMatrixWorld(true); const lit = [], unlit = [], out = [];
  group.traverse(m => { if (!m.isMesh) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
    if (m.material.map) { const mesh = toMesh(name + 'Tex', g), mt = new B.StandardMaterial(name + 'TexM', scene);
      mt.emissiveTexture = new B.Texture(m.material.map.image.toDataURL(), scene); mt.disableLighting = true; mt.backFaceCulling = false; mesh.material = mt; out.push(mesh); return; }
    const c = m.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3), src = g.attributes.color;
    for (let i = 0; i < n; i++) col.set(src ? [src.getX(i) * c.r, src.getY(i) * c.g, src.getZ(i) * c.b] : [c.r, c.g, c.b], i * 3);
    const clean = new THREE.BufferGeometry(); clean.setAttribute('position', g.attributes.position); clean.setAttribute('normal', g.attributes.normal); clean.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (m.material.isMeshBasicMaterial ? unlit : lit).push(clean); });
  if (lit.length) { const mesh = toMesh(name + 'Lit', mergeGeometries(lit)); mesh.material = pbr(name + 'LitM', { rough: 0.85, wrap: WRAP * 0.5 }); mesh.receiveShadows = true; csm.addShadowCaster(mesh); out.push(mesh); }
  if (unlit.length) { const mesh = toMesh(name + 'Unlit', mergeGeometries(unlit)), mt = new B.StandardMaterial(name + 'UnlitM', scene); mt.disableLighting = true; mt.diffuseColor = B.Color3.Black(); mt.emissiveColor = B.Color3.White(); mesh.material = mt; out.push(mesh); }
  return out;
}
const basic = c => new THREE.MeshBasicMaterial({ color: c }), lam = c => new THREE.MeshLambertMaterial({ color: c });

// ---------- the buyer's cart in the clearing ----------
const CART = new THREE.Vector3(3, 0, 13.5);
const cartFrame = new THREE.Group(); cartFrame.position.copy(CART); cartFrame.rotation.y = 0.4; cartFrame.lookAt(0, 0, 8);
{ const g = new THREE.Group(), wood = lam(0x9a6a3e), dark = lam(0x5c3d24), cloth = lam(0xd9503a), tm = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(2.2, 0.15, 1.3), wood, 0, 0.75, 0);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(2.2, 0.45, 0.08), wood, 0, 1.0, sx * 0.62);
  for (const sx of [-1, 1]) { const w = add(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 16), dark, -0.3, 0.45, sx * 0.75); w.rotation.x = Math.PI / 2; }
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) add(new THREE.CylinderGeometry(0.04, 0.04, 1.3), dark, x, 1.45, z);
  const roof = add(new THREE.BoxGeometry(2.5, 0.06, 1.6), cloth, 0, 2.1, 0); roof.rotation.z = 0.08;
  for (let i = 0; i < 4; i++) { const tr = new THREE.Mesh(tGeos[i], tm); tr.scale.setScalar(0.09); tr.position.set(-0.6 + i * 0.35, 0.9, 0.1 * (i % 2)); g.add(tr); }
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#f3e2c0'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#5c3d24'; x.lineWidth = 10; x.strokeRect(5, 5, 502, 150);
  x.fillStyle = '#5c3d24'; x.font = 'bold 62px Georgia'; x.textAlign = 'center'; x.fillText('Truffles bought', 256, 82); x.font = 'italic 34px Georgia'; x.fillText('press E to sell', 256, 132);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: { image: c } })); sign.position.set(0, 2.45, 0); g.add(sign);
  cartFrame.add(g); bakeGroup(cartFrame, 'cart'); cartFrame.remove(g); }
const cartCollide = new THREE.Vector3(CART.x, 0, CART.z);

// ---------- leaves: curled cards on the ground that kick up as you walk, plus some falling ----------
const curled = (() => { const g = new THREE.PlaneGeometry(0.16, 0.16, 4, 4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (x * x + y * y * 0.4) * 2.2); } g.computeVertexNormals(); g.rotateX(-Math.PI / 2); return g; })();
const leafCols = [0xd9622b, 0xeaa43a, 0xc0441f, 0xd99a3c, 0x9a3a1e].map(c => new THREE.Color(c));
const NL = 3400, NF = 260;
const leafMesh = toMesh('leaves', curled);
leafMesh.material = pbr('leafM', { tex: leafTex, alpha: true, twoSided: true, translucent: 0.4, glow: GLOW * 1.6, wrap: WRAP });
leafMesh.receiveShadows = true; leafMesh.alwaysSelectAsActiveMesh = true; // no shadow casting: the shadow map is static
const leafCol = new Float32Array((NL + NF) * 4);
const L = Array.from({ length: NL + NF }, (_, i) => {
  const falling = i % 14 === 13, a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (falling ? 14 : 22), tr = !falling && i % 3 ? spots[i % spots.length] : null;
  const c = leafCols[i % 5].clone().offsetHSL((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.12); leafCol.set([c.r, c.g, c.b, 1], i * 4);
  const lr = Math.sqrt(Math.random()) * 3.8;
  return { falling, p: tr ? new THREE.Vector3(tr[0] + Math.cos(a) * lr, 0.01, tr[1] + Math.sin(a) * lr) : new THREE.Vector3(Math.cos(a) * r, falling ? Math.random() * 8 : 0.01, Math.sin(a) * r - (falling ? 6 : 4)), v: new THREE.Vector3(),
    rot: new THREE.Euler((Math.random() - 0.5) * 0.4, Math.random() * 6.28, (Math.random() - 0.5) * 0.4), spin: new THREE.Vector3(), ph: Math.random() * 6.28, s: 0.45 + Math.random() * 1.0 };
});
const leafBuf = new Float32Array((NL + NF) * 16);
leafMesh.thinInstanceSetBuffer('matrix', leafBuf, 16, false);
leafMesh.thinInstanceSetBuffer('color', leafCol, 4, true);
leafMesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-50, -1, -60), new B.Vector3(50, 20, 40)));
let leafCount = NL + NF;
function updateLeaves(dt, t, feet, speed) {
  for (let i = 0; i < leafCount; i++) {
    const l = L[i];
    if (l.falling) {
      const sw = Math.sin(t * 2.2 + l.ph);
      l.p.y -= dt * (0.45 + 0.35 * Math.abs(sw)); l.p.x += sw * dt * 0.7 + dt * 0.3; l.p.z += Math.cos(t * 1.7 + l.ph) * dt * 0.3;
      l.rot.x = 0.9 * sw; l.rot.z = 0.6 * Math.cos(t * 2.2 + l.ph); l.rot.y += dt * 0.5;
      if (l.p.y < 0.02) {
        const near = trees.filter(tr => tr.position.distanceToSquared(feet) < 900); const tr = near[Math.floor(Math.random() * near.length)] || trees[0];
        const a = Math.random() * 6.28, r = Math.random() * tr.crownR;
        l.p.set(tr.crown.x + Math.cos(a) * r, tr.crown.y + (Math.random() - 0.5) * 1.5, tr.crown.z + Math.sin(a) * r);
      }
    } else {
      const dx = l.p.x - feet.x, dz = l.p.z - feet.z, d2 = dx * dx + dz * dz;
      if (speed > 0.5 && d2 < 0.8 && l.p.y < 0.05) { const d = Math.sqrt(d2) + 0.01; const k = 0.4 + Math.random() * 0.6; l.v.set(dx / d * 0.9 * k, (0.5 + Math.random() * 0.7) * k, dz / d * 0.9 * k); l.spin.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 5); }
      if (l.p.y > 0.01 || l.v.y > 0) {
        l.v.y -= 3.2 * dt; l.v.multiplyScalar(1 - 3 * dt); l.p.addScaledVector(l.v, dt);
        l.rot.x += l.spin.x * dt; l.rot.y += l.spin.y * dt; l.rot.z += l.spin.z * dt; l.spin.multiplyScalar(1 - 2 * dt);
        if (l.p.y <= 0.01) { l.p.y = 0.01; l.v.set(0, 0, 0); l.rot.x = (Math.random() - 0.5) * 0.4; l.rot.z = (Math.random() - 0.5) * 0.4; }
      }
    }
    o.position.copy(l.p); o.rotation.copy(l.rot); o.scale.setScalar(l.s); o.updateMatrix(); leafBuf.set(o.matrix.elements, i * 16);
  }
  leafMesh.thinInstanceBufferUpdated('matrix');
}

// ---------- forest memory: holes where you dug, mushrooms/flowers under trees you've harvested ----------
const holeGeo = new THREE.CircleGeometry(0.075, 12); holeGeo.rotateX(-Math.PI / 2);
const moundGeo = new THREE.TorusGeometry(0.085, 0.025, 5, 14); moundGeo.rotateX(Math.PI / 2); moundGeo.scale(1, 0.5, 1);
const holes = toMesh('holes', holeGeo), mounds = toMesh('mounds', moundGeo);
holes.material = pbr('holeM', { color: 0x4a3020, wrap: WRAP }); holes.material.zOffset = -3; holes.material.zOffsetUnits = -6; mounds.material = pbr('moundM', { color: 0x6a4a30, wrap: WRAP * 0.6 });
for (const m of [holes, mounds]) { m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; instBuf(m, 'matrix', new Float32Array(T.length * 16), 16); }
function drawHole(t, on) { o.position.set(t.x, on ? 0.011 : -1, t.z); o.rotation.set(0, t.rot.y, 0); o.scale.setScalar(on ? 1 : 0); o.updateMatrix(); putM(holes, t.n); o.position.y = on ? 0.015 : -1; o.updateMatrix(); putM(mounds, t.n); }
T.forEach(t => drawHole(t, false));
// decor prototypes (one merged vertex-coloured mesh each), placed as thin instances so a fully grown forest stays cheap
const colored = (geo, c) => { const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function mushroomGeo(red) { const parts = [];
  const stem = new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8); stem.translate(0, 0.06, 0); parts.push(colored(stem, 0xf2e6cf));
  const cap = new THREE.SphereGeometry(0.075, 14, 8, 0, 6.29, 0, 1.6); cap.scale(1, 0.7, 1); cap.translate(0, 0.12, 0); parts.push(colored(cap, red ? 0xc8402a : 0x9a6a42));
  if (red) for (let k = 0; k < 5; k++) { const d = new THREE.SphereGeometry(0.012, 6, 4), a = k * 1.3; d.translate(Math.cos(a) * 0.05, 0.155, Math.sin(a) * 0.05); parts.push(colored(d, 0xfff6e8)); }
  return mergeGeometries(parts); }
function flowerGeo(col) { const parts = [];
  const st = new THREE.CylinderGeometry(0.006, 0.006, 0.22, 4); st.translate(0, 0.11, 0); parts.push(colored(st, 0x5a7a2a));
  for (let k = 0; k < 5; k++) { const p = new THREE.SphereGeometry(0.022, 6, 4), a = k * 1.256; p.scale(1, 0.4, 1); p.translate(Math.cos(a) * 0.025, 0.22, Math.sin(a) * 0.025); parts.push(colored(p, col)); }
  const c = new THREE.SphereGeometry(0.015, 6, 4); c.translate(0, 0.225, 0); parts.push(colored(c, 0xffd040)); return mergeGeometries(parts); }
const decorMat = pbr('decorM', { rough: 0.7, wrap: WRAP * 0.5, glow: GLOW * 0.5 });
const FLOWER_COLS = [0xf2f0ff, 0xc9a0e8, 0xf0c040, 0xf28a8a];
const decorProto = [mushroomGeo(false), mushroomGeo(true), ...FLOWER_COLS.map(flowerGeo)].map((g, k) => { const m = toMesh('decor' + k, g); m.material = decorMat; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; csm.addShadowCaster(m); const p = { mesh: m, items: [] }; writeDecor(p); return p; });
const growing = [];
function placeDecor(p, x, z, s, rot, animate) { const it = { x, z, s, rot, cur: animate ? 0.001 : s }; p.items.push(it); if (animate) growing.push({ p, it }); writeDecor(p); }
// an empty prototype keeps one zero-size instance and stays "visible", so its shaders compile at load
// (making it visible for the first time mid-game cost a ~1 s shader-compile hang when the first mushrooms grew)
function writeDecor(p) { const buf = new Float32Array(Math.max(1, p.items.length) * 16);
  p.items.forEach((it, i) => { o.position.set(it.x, 0, it.z); o.rotation.copy(it.rot); o.scale.setScalar(it.cur); o.updateMatrix(); buf.set(o.matrix.elements, i * 16); });
  p.mesh.thinInstanceSetBuffer('matrix', buf, 16, false); }
const DECOR_AT = [15, 45]; // truffles harvested under a tree -> mushrooms, then wildflowers
function decorate(k, level, animate) { const [x, z] = spots[k];
  if (level === 1) for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 2.5; placeDecor(decorProto[i % 3 === 0 ? 1 : 0], x + Math.cos(a) * r, z + Math.sin(a) * r, 0.8 + Math.random() * 0.9, new THREE.Euler((Math.random() - 0.5) * 0.3, Math.random() * 6, (Math.random() - 0.5) * 0.3), animate); }
  if (level === 2) for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, r = 1.2 + Math.random() * 3; placeDecor(decorProto[2 + i % 4], x + Math.cos(a) * r, z + Math.sin(a) * r, 1, new THREE.Euler(), animate); } }

// ---------- the stall grows with your sales ----------
let stallMeshes = [], stallLights = [], shownTier = -1;
function buildStall(tier) {
  const g = new THREE.Group(), tm = new THREE.MeshLambertMaterial({ color: 0xffffff }), lanterns = [];
  if (tier >= 1) for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.4), lam(0xb07a46)); c.position.set(1.5 + (k % 2) * 0.6, 0.175 + (k === 2 ? 0.35 : 0), -0.2 + (k === 2 ? 0.1 : 0)); g.add(c);
    for (let j = 0; j < 5; j++) { const tr = new THREE.Mesh(tGeos[j % VARIANTS], tm); tr.scale.setScalar(0.06); tr.position.set(c.position.x - 0.15 + (j % 3) * 0.15, c.position.y + 0.2, c.position.z - 0.08 + Math.floor(j / 3) * 0.16); g.add(tr); } }
  if (tier >= 2) { const cols = [0xd9503a, 0xf0c040, 0x5a8ad0, 0xf0f0e0];
    for (let k = 0; k < 9; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 3), lam(cols[k % 4])); f.rotation.z = Math.PI; f.position.set(-1.1 + k * 0.27, 2.0 - Math.sin((k / 8) * Math.PI) * 0.15, 0.82); g.add(f); }
    for (const sx of [-1.1, 1.1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), basic(0xffc860)); l.position.set(sx, 1.85, 0.8); g.add(l); lanterns.push(l); } }
  if (tier >= 3) { for (let k = 0; k < 7; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 1.9), lam(k % 2 ? 0xf3ead8 : 0x2f7a4a)); st.position.set(-1.2 + k * 0.4, 2.35, 0.05); st.rotation.x = -0.12; g.add(st); }
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.8), lam(0x9a6a3e)); t2.position.set(-1.8, 0.4, 0); g.add(t2); }
  return { g, lanterns };
}
function showStall(tier, announce) { if (tier === shownTier) return;
  stallMeshes.forEach(m => { m.material?.dispose(); m.dispose(); }); stallLights.forEach(l => l.dispose()); stallMeshes = []; stallLights = [];
  const { g, lanterns } = buildStall(tier); cartFrame.add(g); cartFrame.updateMatrixWorld(true);
  if (g.children.length) stallMeshes = bakeGroup(cartFrame, 'stall' + tier);
  const cartMeshes = scene.meshes.filter(m => m.name.startsWith('cart') || m.name.startsWith('stall'));
  for (const l of lanterns) { const p = new THREE.Vector3().setFromMatrixPosition(l.matrixWorld), pl = new B.PointLight('lantern', new B.Vector3(p.x, p.y, p.z), scene);
    pl.diffuse = lin(0xffb050); pl.intensity = 2.5; pl.range = 5; pl.includedOnlyMeshes = cartMeshes; stallLights.push(pl); }
  cartFrame.remove(g); shownTier = tier; refreshShadows?.();
  if (announce) { ui.toast(`Your ${S.STALL[tier - 1]?.name.toLowerCase() || 'cart'} became a ${S.STALL[tier].name.toLowerCase()}! Truffles sell for +${Math.round((S.STALL[tier].mult - 1) * 100)}%`); sfx.cleared(); } }

// ---------- game state, save (own key, so the three.js and Babylon versions don't clobber each other) ----------
// 3 named slots (saves.js, DESIGN §26). The running game is slot SLOT; nothing is written until that slot exists (New game / Load / ?play).
migrate(localStorage);
// DEV ?explore (owner: tour the map for the demo): a throwaway "Explorer" save in slot 3, rewritten on every ?explore load: every upgrade at
// its full ladder (zone caps ignored), the bridge repaired, lots of coins. The other slots and the 'last played' pointer are left alone.
// V toggles a noclip free camera (explore only). Use /truffles/?explore&play to skip the menu.
const EXPLORE = params.has('explore'), lastBefore = localStorage.getItem(LAST);
const SLOT = EXPLORE ? 3 : activeSlot(localStorage), SAVE_KEY = slotKey(SLOT);
if (EXPLORE) { const g = S.createGame(); for (const k in S.UPGRADES) g.levels[k] = S.UPGRADES[k].max;
  g.coins = 99999; g.bridge = true; g.zonesOpen = true; g.explore = true; g.posts = ['cart']; newSave(g, 'Explorer');
  localStorage.setItem(SAVE_KEY, JSON.stringify(g)); }
const keepLast = () => { if (!EXPLORE) return; if (lastBefore === null) localStorage.removeItem(LAST); else localStorage.setItem(LAST, lastBefore); };
if (!EXPLORE && location.search.includes('reset')) { localStorage.removeItem(SAVE_KEY); history.replaceState(null, '', location.pathname); } // wipes the active slot
// DEV: ?preset=mid writes a mid-game save (to test pigs without replaying) and reloads without the param.
// 200 coins: enough to hire both test pigs (40 + 120 coins) right away. Basket level 3, full. Implies ?pigs (the test pigs).
if (params.get('preset') === 'mid') {
  const g = S.createGame(); Object.assign(g.levels, { hold: 1, speed: 2, vision: 1, sniffRadius: 1, basket: 3 });
  g.coins = 200; g.basket = [...Array(15).fill('black'), 'white']; g.stats.earned = 60; g.stats.picked = 160; g.stats.sold = 30; g.stats.specials = 1;
  const trees3 = [8, 12, 13]; // three groves away from the pigs' homes: every truffle under them, then the nearest others, ~120 in all
  const near = t => Math.min(...trees3.map(k => Math.hypot(t.x - spots[k][0], t.z - spots[k][1])));
  const chosen = [...T].sort((a, b) => (trees3.includes(b.tree) - trees3.includes(a.tree)) || near(a) - near(b)).slice(0, 120);
  g.picked = chosen.map(t => t.n); g.treeHarvest = spots.map((_, k) => chosen.filter(t => t.tree === k).length); g.pigs = [];
  newSave(g, readSlot(localStorage, SLOT)?.meta?.name || `Player ${SLOT}`); writeSlot(localStorage, SLOT, g); location.replace(location.pathname + '?pigs&play'); await new Promise(() => {});
}
const G = Object.assign(S.createGame(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'));
G.levels = Object.assign(S.createGame().levels, G.levels);
let slotLive = hasSlot(localStorage, SLOT);
if (!slotLive && params.has('play')) { slotLive = true; newSave(G, `Player ${SLOT}`); } // dev: ?play starts straight into a fresh slot
G.meta ||= { name: `Player ${SLOT}`, playTime: 0, lastPlayed: Date.now() };
// ---------- the broken bridge to Riverside (zone 2): pay once to repair it (permanent, saved in G.bridge)
const BRIDGE = ZONES.find(z => z.unlock?.kind === 'bridge').unlock, bridgeAt = valley.landmarks.bridge;
V(() => valley.setBridgeRepaired(!!G.bridge));
function nearBridge() { return !G.bridge && Math.hypot(wx(player.x) - bridgeAt.x, wz(player.z) - bridgeAt.z) < 24; } // either bank (the deck is 36 m long)
const bridgePrompt = () => nearBridge() ? `E: repair bridge (${BRIDGE.cost} 🪙)` : '';
function bridgeE() { if (!nearBridge()) return false;
  if (G.coins < BRIDGE.cost) { ui.toast(`Repairing the bridge costs ${BRIDGE.cost} coins`); return true; }
  G.coins -= BRIDGE.cost; G.bridge = true; V(() => valley.setBridgeRepaired(true)); refreshShadows(); sfx.chime?.(); ui.toast('The bridge is fixed: Riverside is open'); ui.hud(); save(); return true; }
const save = () => { if (!slotLive) return; G.meta.lastPlayed = Date.now(); writeSlot(localStorage, SLOT, G); keepLast(); };
setInterval(save, 10000); addEventListener('beforeunload', save); addEventListener('pagehide', save); // autosave every 10 s and when leaving
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
G.picked ||= [];
for (const n of G.picked) if (T[n]) T[n].alive = false;
T.forEach(t => { t.kind = S.rollKind(G); drawTruffle(t); if (!t.alive) drawHole(t, true); });
G.treeHarvest ||= spots.map(() => 0);
G.treeHarvest.forEach((n, k) => DECOR_AT.forEach((at, lv) => { if (n >= at) decorate(k, lv + 1, false); }));
const ui = createHud({ G, S, save, sfx });
const $ = ui.$;

// ---------- controls: pointer lock look, WASD, click to pick, E sell, B shop, F truffle sense ----------
const player = new THREE.Vector3(0, 0, 8); let yaw = 0, pitch = 0.05; const keys = {}; let mouseDown = false, pickCD = 0, sniffAt = -99, sniffCD = 0; const vy = { y: 0, v: 0 }; let fovNow = 60;
const doSniff = () => { sniffAt = time; };
addEventListener('keydown', e => { if (menu.isOpen()) return; keys[e.code] = true;
  if (e.code === 'KeyV' && EXPLORE) { freeCam = !freeCam; if (freeCam) fc.copyFrom(cam.position); ui.toast(freeCam ? `Free camera: WASD, Space up, C/Ctrl down, Shift x3, wheel speed (${fcSpeed.toFixed(0)} m/s)` : 'Free camera off'); }
  if (e.code === 'KeyB') ui.openShop(!ui.shopOpen());
  if (e.code === 'Escape') { if (ui.shopOpen()) ui.openShop(false); else if (gfxOpen()) gfxMenu(false); }
  if (e.code === 'KeyO') gfxMenu(!gfxOpen());
  if (e.code === 'KeyP') setGfx({ fps: !gfx.fps });
  if (e.code === 'KeyF') { if (!S.stat(G, 'vision')) ui.toast('Buy "Truffle sense" in the shop (B) to sniff out truffles');
    else if (sniffCD > 0) ui.toast(`Your nose needs ${Math.ceil(sniffCD)} s to recover`);
    else { doSniff(); sniffCD = S.sniff(G).cooldown; sfx.sniff(); } }
  if (e.code === 'Space' && !e.repeat && !freeCam) jump();
  if (e.code === 'KeyE' && !chestE() && !postE() && !pigE() && !bridgeE()) trySell(); });
addEventListener('keyup', e => keys[e.code] = false);
// Boots upgrades (sim.js): jump height in metres -> launch speed for gravity 16; one extra hop in mid-air with doubleJump
const GRAV = 16; let airHops = 0, onGround = true;
function jump() { const v = Math.sqrt(2 * GRAV * S.stat(G, 'jump'));
  if (onGround) { vy.v = v; airHops = 0; return; }
  if (S.stat(G, 'doubleJump') && airHops < 1) { airHops++; vy.v = v * 0.85; dustPuff(player.x, vy.y + 0.05, player.z); if (audioStarted()) sfx.hop(); } }
canvas.addEventListener('mousedown', e => { if (menu.isOpen() || menu.pauseOpen()) return; audio(); startMusic(); if (document.pointerLockElement !== canvas) { canvas.requestPointerLock(); return; } if (e.button === 0) { mouseDown = true; pressAim(); } });
addEventListener('mouseup', () => { mouseDown = false; });
$('start').addEventListener('click', () => { audio(); startMusic(); canvas.requestPointerLock(); });
$('start').style.display = 'none'; // the old click-to-play overlay: replaced by the main menu and the pause panel
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { menu.hidePause(); return; } // Esc while playing -> pause
  if (!menu.isOpen() && !ui.shopOpen() && !gfxOpen()) { menu.showPause(); save(); } });
// ---------- main menu, slots, pause (menu.js + saves.js, DESIGN §26)
const reloadTo = play => { if (play) sessionStorage.setItem('tw-play', '1'); location.replace(location.pathname + (params.has('pigs') ? '?pigs' : '')); };
const lockOrPause = () => { audio(); startMusic(); const r = canvas.requestPointerLock(); r?.catch?.(() => menu.showPause('Truffle Wood', 'Click to play')); };
const download = (name, text) => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
const menu = createMenu({
  slots: () => Array.from({ length: SAVE_SLOTS }, (_, i) => ({ n: i + 1, s: i + 1 === SLOT && slotLive ? summary(G) : summary(readSlot(localStorage, i + 1)) })),
  current: () => (slotLive ? SLOT : null),
  onContinue: () => { menu.hide(); lockOrPause(); },
  onNew: (n, name) => { save(); slotLive = false; writeSlot(localStorage, n, newSave(S.createGame(), name)); reloadTo(true); },
  onLoad: n => { if (n === SLOT && slotLive) { menu.hide(); lockOrPause(); return; } save(); slotLive = false; localStorage.setItem(LAST, String(n)); reloadTo(true); },
  onSettings: () => gfxMenu(true),
  onExport: n => { if (n === SLOT) save(); const g = readSlot(localStorage, n); if (g) download(exportName(n, g), exportText(g)); },
  onImport: async (n, file) => { const r = parseImport(await file.text()); if (r.error) return r.error;
    if (n === SLOT && slotLive) { slotLive = false; localStorage.setItem(slotKey(n), JSON.stringify(r.save)); reloadTo(false); return null; }
    localStorage.setItem(slotKey(n), JSON.stringify(r.save)); return null; },
  onDelete: n => { if (n === SLOT && slotLive) { slotLive = false; deleteSlot(localStorage, n); reloadTo(false); return; } deleteSlot(localStorage, n); },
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
let aimedLoose = null; let REACH = S.stat(G, 'reach'); const ray = new THREE.Vector3(), tmp = new THREE.Vector3(), camPos = new THREE.Vector3(); let aimed = null;
const unlitMat = (name, c, alpha = 1) => { const m = new B.StandardMaterial(name, scene); m.disableLighting = true; m.emissiveColor = c; m.fogEnabled = false; m.alpha = alpha; m.backFaceCulling = false; return m; };
const markerGeo = new THREE.TorusGeometry(0.17, 0.018, 8, 32); markerGeo.rotateX(Math.PI / 2);
const marker = toMesh('marker', markerGeo); marker.material = unlitMat('markerM', lin(0xffe066).scale(1.5)); marker.isVisible = false;
function findAim() {
  let best = null, bestAlong = 1e9;
  for (const t of T) { if (!t.alive) continue; tmp.set(t.x - camPos.x, t.s * 0.45 - camPos.y, t.z - camPos.z);
    const along = tmp.dot(ray); if (along <= 0 || along > REACH) continue; const perp = tmp.addScaledVector(ray, -along).length();
    if (perp < 0.16 + along * 0.025 && along < bestAlong) { best = t; bestAlong = along; } }
  return best;
}
const ringGeo = new THREE.RingGeometry(0.96, 1, 96); ringGeo.rotateX(-Math.PI / 2);
const sniffRing = toMesh('sniffRing', ringGeo); sniffRing.material = unlitMat('sniffM', lin(0xffd21f).scale(1.5), 0); sniffRing.material.disableDepthWrite = true; sniffRing.isVisible = false;
const flying = [];
// ---------- dig-out by taps (owner, DESIGN §20): a truffle has S.TRUFFLE_HP; each tap removes S.tapPower(G). No UI: the truffle itself
// rises out of the dirt as it loses HP, wobbles, flicks a clod of dirt, and the scratch sound rises in pitch. Remaining HP is kept per truffle.
// Clicking taps (rate-limited to CLICK_INTERVAL); with Steady hands, holding auto-taps every stat('speed') s and chains on to the next aimed truffle.
G.digHP ||= {};
const hpOf = t => G.digHP[t.n] ?? S.TRUFFLE_HP, digFrac = t => 1 - hpOf(t) / S.TRUFFLE_HP;
const digRadius = () => S.digRadius(G);
let tapCD = 0, chopKick = 0; const wobbling = new Map(); // truffle -> wobble time left
function liftTruffle(t, wob = 0) { // alive truffle drawn raised by its dig progress, tilted by the wobble
  const f = digFrac(t), lift = f * t.s * 1.1, w = Math.sin(wob * 40) * wob * 1.6;
  o.position.set(t.x, t.s * 0.45 + lift, t.z); o.rotation.set(t.rot.x + w, t.rot.y, t.rot.z + w * 0.7); o.scale.setScalar(t.s); o.updateMatrix(); putM(tIM[t.v], t.i);
  o.scale.setScalar(t.s * 1.05); o.updateMatrix(); putM(tInk[t.v], t.i); }
// a clod of dirt: a few brown bits from the dust pool
function dirtFlick(t) { let n = 4; for (const f of dust) { if (!n) break; if (f.life > 0) continue; n--; const a = Math.random() * 6.28;
  f.life = f.max = 0.45; f.sp.position.set(wx(t.x + Math.cos(a) * 0.08), GY + 0.06, wz(t.z + Math.sin(a) * 0.08)); /* sprites are world-space */ f.v.set(Math.cos(a) * 0.9, 1.4 + Math.random(), Math.sin(a) * 0.9); f.small = true; } }
function tap(t) {
  if (!t || !t.alive) return;
  const hp = hpOf(t) - S.tapPower(G); // (owner) digging works with a full basket too: the truffle just stays loose on the ground
  chopKick = 1;
  if (hp <= 1e-9) { delete G.digHP[t.n]; wobbling.delete(t); finishDig(t); return; }
  G.digHP[t.n] = hp; save(); wobbling.set(t, 0.22); liftTruffle(t, 0.22); dirtFlick(t); if (audioStarted()) sfx.scratch(1 + digFrac(t) * 0.7);
}
T.forEach(t => { if (t.alive && G.digHP[t.n] != null) liftTruffle(t); }); // half-dug truffles stay half out after a reload
function pressAim() { if (aimedChest) { if (tapCD <= 0) { tapCD = S.CLICK_INTERVAL; tapChest(aimedChest); } } else if (aimedLoose) pickUp(aimedLoose); else clickDig(); } // a fresh press: pick up a loose truffle, else dig
function clickDig() { if (!aimed) return; if (tapCD > 0) return; tapCD = S.CLICK_INTERVAL; tap(aimed); }
function updateDig(dt) {
  tapCD -= dt; chopKick = Math.max(0, chopKick - dt * 6);
  if (mouseDown && S.stat(G, 'hold') && aimedChest && tapCD <= 0) { tapCD = S.stat(G, 'speed'); tapChest(aimedChest); }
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
  const R = digRadius(), extra = R > 0 ? T.filter(o => o.alive && o !== target && Math.hypot(o.x - target.x, o.z - target.z) <= R) : [];
  const take = [target, ...extra];
  for (const t of take) { delete G.digHP[t.n]; unearth(t); const a = Math.atan2(t.x - player.x, t.z - player.z) + (Math.random() - 0.5) * 1.6; // away from you, roughly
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
  const d = { x: t.x, z: t.z, kind: t.kind, v: t.v, s: t.s }; G.loose.push(d);
  const l = { d, m: looseMesh(d), r: t.s * 0.45, owner }; launch(l, dx, dz);
  l.m.position.set(t.x, l.r, t.z); loose.push(l); return l; }
function restoreLoose() { for (const d of G.loose) { const l = { d, m: looseMesh(d), r: d.s * 0.45, owner: null, rest: true, restT: 0, vel: new B.Vector3(), w: new B.Vector3() }; l.m.position.set(d.x, l.r, d.z); loose.push(l); } }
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
  t.alive = false; G.picked.push(t.n); drawTruffle(t); drawHole(t, true); refreshShadows();
  if (t.tree >= 0) { const n = ++G.treeHarvest[t.tree], lv = DECOR_AT.indexOf(n);
    if (lv >= 0) { decorate(t.tree, lv + 1, true); sfx.cleared(); ui.toast(lv ? 'Wildflowers bloom where you harvested' : 'Mushrooms sprouted where you harvested'); } }
}
function trySell() {
  if (!atPost()) { if (G.basket.length) ui.toast("Walk to the cart or an open buyer's post to sell"); return; }
  if (!G.basket.length && !heldCrate) { ui.toast('Your basket is empty'); return; }
  const before = S.stallTier(G), c = sellHeldCrate(), n = G.basket.length + (c.n || 0), v = (G.basket.length ? S.sell(G) : 0) + (c.v || 0); sfx.coin(); duckMusic(); setTimeout(() => showStall(S.stallTier(G), S.stallTier(G) > before), 900); ui.toast(`Sold ${n} truffle${n > 1 ? 's' : ''} for ${v} coin${v > 1 ? 's' : ''}`); ui.hud(); save();
}
ui.hud(); showStall(S.stallTier(G), false);
// Pre-warm: build a hidden copy of the biggest stall with its lanterns so the lantern-lit shader variants compile at load.
// (Reaching the market stall mid-game otherwise hung the game ~1 s on a shader compile.) Hidden again once shaders are ready.
const warmStall = (() => { if (shownTier >= 2) return null;
  const { g, lanterns } = buildStall(3); cartFrame.add(g); cartFrame.updateMatrixWorld(true); const ms = bakeGroup(cartFrame, 'warm'); cartFrame.remove(g);
  const lit = scene.meshes.filter(m => /^(cart|stall|warm)/.test(m.name));
  const ls = lanterns.map(() => { const pl = new B.PointLight('warmLantern', B.Vector3.Zero(), scene); pl.range = 5; pl.includedOnlyMeshes = lit; return pl; });
  return { ms, ls }; })();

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
const gfx = Object.assign({ preset: 'auto', fps: DEV, volMaster: 1, volMusic: 0.6, volSfx: 1 }, PRESETS.high, JSON.parse(localStorage.getItem(GFX_KEY) || '{}'));
let autoLevel = 2, autoLocked = false, autoGood = 0, autoWarm = 6, autoLast = 0;
const bushLeaves = bushVariants.map(v => v.leaves);
function applyGfx() {
  engine.setHardwareScalingLevel(1 / (DPR * gfx.scale)); groundDetail = gfx.detail ?? 1;
  setGrassDensity(gfx.grass);
  leafCount = gfx.leaves === 'low' ? Math.round((NL + NF) / 2) : NL + NF; leafMesh.thinInstanceCount = leafCount;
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
const gfxOpen = () => $('gfx').style.display === 'block';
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
let fpsAcc = 0, fpsN = 0, fpsT = 0, stepT = 0;
const camTarget = new B.Vector3(), touched = new Set(), fwd = new THREE.Vector3(), side = new THREE.Vector3(), mv = new THREE.Vector3(), down = new THREE.Vector3(0, -0.35, 0);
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
const atPost = () => { const n = nearestPost(player.x, player.z); return n && n.d < 3.6; };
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
const CG = chestGeos(), chestState = CHESTS.map(c => { const p = chestPlace(c), root = new B.TransformNode('chestRoot', scene), lid = new B.TransformNode('chestLid', scene);
  root.position.set(p.x, p.y, p.z); root.rotation.y = p.ry; lid.parent = root; lid.position.set(0, 0.42, -0.25);
  bakeGeos('chestBase', [...CG.base, ...CG.coins]).forEach(m => { m.parent = root; });
  bakeGeos('chestLidM', CG.lid).forEach(m => { m.parent = lid; });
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
let aimedChest = null;
function findChestAim(other) { // the buried chest's mound, if it is nearer along the view ray than the aimed truffle
  let best = null, bestAlong = 1e9;
  for (const s of chestState) { if (s.c.kind !== 'buried' || chestHP(s) <= 0) continue; tmp.set(s.p.x - camPos.x, 0.1 - camPos.y, s.p.z - camPos.z);
    const along = tmp.dot(ray); if (along <= 0 || along > REACH + 0.5) continue; if (tmp.addScaledVector(ray, -along).length() < 0.75 && along < bestAlong) { best = s; bestAlong = along; } }
  if (best && other) { const ox = (other.x ?? other.m.position.x) - camPos.x, oz = (other.z ?? other.m.position.z) - camPos.z; if (Math.hypot(ox, oz) < bestAlong - 0.3) return null; }
  return best; }
function tapChest(s) { const hp = Math.max(0, chestHP(s) - S.tapPower(G)); G.chestHP[s.c.id] = hp; chopKick = 1; s.wob = 0.22; placeChest(s, 0.22); refreshShadows();
  dirtFlick(s.p); dirtFlick({ x: s.p.x + 0.3, z: s.p.z - 0.2 }); if (audioStarted()) sfx.scratch(1 + (1 - hp / s.c.hp) * 0.7);
  if (hp <= 0) { burst(true, s.p.x, 0.6, s.p.z, 6); if (audioStarted()) sfx.pick(); ui.toast('A treasure chest! Press E to open it'); }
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
      if (k >= 0.3 && !s.burst) { s.burst = true; coinBurst(s, Math.min(18, 6 + Math.round(s.c.coins / 8))); burst(true, s.p.x, s.root.position.y + 0.7, s.p.z, 6);
        floatCoins(s.c.coins, { x: s.p.x, y: s.root.position.y + 1.3, z: s.p.z }, true); if (audioStarted()) { sfx.chime(); sfx.coin(); } duckMusic(); ui.hud(); }
      if (k > 4) { s.anim = -1; s.glow.visibility = 0.35; } }
    if (s.mound && chestHP(s) > 0 && t - sniffAt < S.sniff(G).glow + 0.8 && Math.hypot(player.x - s.p.x, player.z - s.p.z) < S.sniff(G).radius && Math.random() < dt * 5)
      burst(true, s.p.x + (Math.random() - 0.5) * 0.9, 0.15, s.p.z + (Math.random() - 0.5) * 0.9, 1); } // sparkles while you sniff
  for (let i = coinFx.length - 1; i >= 0; i--) { const f = coinFx[i]; if (f.delay > 0) { f.delay -= dt; continue; } f.t += dt;
    if (f.t < 0.7) { f.v.y -= 9.8 * dt; f.m.position.addInPlace(f.v.scale(dt)); if (f.m.position.y < 0.03 + (floorAt(chestCols, f.m.position.x, f.m.position.z, f.m.position.y) || 0)) f.v.y = Math.abs(f.v.y) * 0.4; }
    else { const k = Math.min(1, (f.t - 0.7) * 3.5); f.m.position = B.Vector3.Lerp(f.m.position, new B.Vector3(camPos.x, camPos.y - 0.3, camPos.z), k * 0.4); f.m.scaling.setAll(1 - k * 0.6); }
    f.m.rotation.x += f.spin * dt; if (f.t > 1.05) { f.m.dispose(); coinFx.splice(i, 1); } } }

// ---- digger's panniers + the snout-to-pannier pose live in pig-anims.js (shared with the showcase page)
const pannierSlots = lumpSlots(i => pannierSlot(i, o));
const makeBasket = p => makePanniers(scene, p.node, n => lumpMesh('pannierFill', pannierSlots, n), p.hired);

// blob shadows: soft dark disc under each pig (cheaper than re-rendering the shadow map every frame)
const blobMat = new B.StandardMaterial('pigBlobM', scene);
blobMat.diffuseTexture = new B.Texture((() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c.toDataURL(); })(), scene);
blobMat.diffuseTexture.hasAlpha = true; blobMat.useAlphaFromDiffuseTexture = true; blobMat.disableLighting = true; blobMat.emissiveColor = B.Color3.Black(); blobMat.disableDepthWrite = true; blobMat.zOffset = -2;
// heart (petting) and star (white-truffle joy) particles: small sprite pools, kept alive at alpha 0 so their shaders compile at load
const spriteTex = draw => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); return c.toDataURL(); };
const heartMgr = new B.SpriteManager('heart', spriteTex(x => { x.fillStyle = '#ff5a7a'; x.strokeStyle = '#5a1020'; x.lineWidth = 5; x.beginPath(); x.moveTo(32, 54);
  x.bezierCurveTo(4, 34, 8, 8, 32, 20); x.bezierCurveTo(56, 8, 60, 34, 32, 54); x.fill(); x.stroke(); }), 6, 64, scene);
const starMgr = new B.SpriteManager('star', spriteTex(x => { x.fillStyle = '#fff3a0'; x.strokeStyle = '#8a6a10'; x.lineWidth = 4; x.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 11 : 28; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); }), 16, 64, scene);
for (const m of [heartMgr, starMgr]) { m.fogEnabled = false; m.disableDepthWrite = true; m.isPickable = false; }
const fx = [...Array(6)].map(() => ({ sp: new B.Sprite('h', heartMgr), life: 0, star: false })).concat([...Array(16)].map(() => ({ sp: new B.Sprite('s', starMgr), life: 0, star: true })));
fx.forEach(f => { f.sp.color = new B.Color4(1, 1, 1, 0); f.sp.size = 0.01; f.v = new B.Vector3(); });
function burst(star, x, y, z, n) { for (const f of fx) { if (!n) break; if (f.star !== !!star || f.life > 0) continue; n--;
  f.life = f.max = star ? 1.1 : 1.3; f.sp.position.set(wx(x + (Math.random() - 0.5) * 0.2), GY + y, wz(z + (Math.random() - 0.5) * 0.2));
  f.v.set((Math.random() - 0.5) * (star ? 1.6 : 0.3), star ? 1 + Math.random() : 0.5, (Math.random() - 0.5) * (star ? 1.6 : 0.3)); f.sp.angle = Math.random() - 0.5; } }
// dust/leaf puff at the feet (double jump): a small sprite pool like the hearts
const dustMgr = new B.SpriteManager('dust', spriteTex(x => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(150,115,75,0.9)'); g.addColorStop(1, 'rgba(150,115,75,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), 10, 64, scene);
dustMgr.fogEnabled = false; dustMgr.disableDepthWrite = true; dustMgr.isPickable = false;
const dust = [...Array(10)].map(() => ({ sp: new B.Sprite('d', dustMgr), life: 0, v: new B.Vector3() })); dust.forEach(f => { f.sp.color = new B.Color4(1, 1, 1, 0); f.sp.size = 0.01; });
function dustPuff(x, y, z) { dust.forEach((f, i) => { const a = i / dust.length * 6.28; f.life = f.max = 0.55; f.sp.position.set(wx(x + Math.cos(a) * 0.15), GY + y, wz(z + Math.sin(a) * 0.15));
  f.v.set(Math.cos(a) * 1.4, -0.3, Math.sin(a) * 1.4); f.sp.angle = Math.random() * 6; }); }
const _fv = new B.Vector3();
function updateFx(dt) { for (const f of dust) { if (f.life <= 0) continue; f.life -= dt; const a = Math.max(0, f.life / f.max); f.sp.position.addInPlace(f.v.scaleToRef(dt, _fv)); f.v.scaleInPlace(0.9); f.sp.size = f.small ? 0.07 + (1 - a) * 0.05 : 0.25 + (1 - a) * 0.35; f.sp.color.a = a * 0.8; if (f.small) f.v.y -= 9 * dt; if (f.life <= 0) f.small = false; }
  for (const f of fx) { if (f.life <= 0) continue; f.life -= dt; const a = Math.max(0, f.life / f.max);
  f.sp.position.addInPlace(f.v.scaleToRef(dt, _fv)); if (f.star) f.v.y -= 2.2 * dt; f.sp.size = f.star ? 0.12 + 0.1 * a : 0.16 + (1 - a) * 0.12; f.sp.color.a = Math.min(1, a * 2.5); } }

// voices (pig-sound.js), started lazily after the first user gesture; distance-attenuated and panned by angle to the listener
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
      p.handle = { kind: 'unload', side: 1, crates: p.load.map((c, i) => { c.v.root.parent = groveNode; return { c, node: c.v.root, slot: i, to: new B.Vector3(p.x + rx * 0.95 + fx * (i * 0.5 - 0.1), 0, p.z + rz * 0.95 + fz * (i * 0.5 - 0.1)) }; }) };
      p.task = 'sell'; p.timer = handleT('unload', p.handling); p.poseT = 0; return; }
    case 'sell': { p.poseT += dt; if ((p.timer -= dt) > 0) return; p.post = null; p.handle = null;
      const kinds = p.load.flatMap(c => c.data.truffles), before = S.stallTier(G), v = sellTruffles(G, kinds);
      p.load.forEach(removeCrate); p.load = []; rec.sold = (rec.sold || 0) + kinds.length;
      sfx.coin(); duckMusic(); floatCoins(v, p); ui.hud(); if (S.stallTier(G) > before) setTimeout(() => showStall(S.stallTier(G), true), 600); save();
      p.task = 'sold'; p.anim = 'happy'; p.timer = 1.2; pigSay(p, 'happy'); return; }
    case 'sold': p.anim = 'happy'; if ((p.timer -= dt) <= 0) { const c = pickCrate(p); if (c) { c.claimedBy = p; p.target = c; p.task = 'fetch'; } else { p.task = 'idle'; p.waitT = 0; p.timer = 0; } } return;
  }
}
const pigLook = new B.Vector3();
let nearPig = null, nearCrate = null, petHeld = false, heldCrate = null;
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
      : 'You hired a hauler! It carries full crates to the cart and sells them'); ui.hud(); save(); return true; }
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

function frame() {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05); time += dt; const t = time; const px0 = player.x, pz0 = player.z;
  fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); side.set(-fwd.z, 0, fwd.x);
  if (freeCam) mv.set(0, 0, 0); else mv.set(0, 0, 0).addScaledVector(fwd, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)).addScaledVector(side, (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0));
  REACH = S.stat(G, 'reach'); const sprintV = S.stat(G, 'sprint'), sprinting = sprintV > 1 && (keys.ShiftLeft || keys.ShiftRight) && mv.lengthSq() > 0; const speed = mv.lengthSq() ? S.stat(G, 'boots') * (sprinting ? sprintV : 1) * (heldCrate ? CARRY_SLOW : 1) : 0; if (speed) { player.addScaledVector(mv.normalize(), speed * dt); if ((stepT -= dt) <= 0 && audioStarted() && vy.y <= 0) { step(onPath(player.x, player.z) ? 'path' : underTree(player.x, player.z) ? 'leaves' : 'grass'); stepT = sprinting ? 0.32 : 0.42; } }
  { // valley edges, river (until the bridge is repaired), lake and too-steep slopes (> ~48 deg, unless you jumped higher) block; x and z apart so you slide
    const h0 = groundAt(px0, pz0), ok = (x, z) => { if (!walkable(wx(x), wz(z))) return false; const h = groundAt(x, z), d = Math.hypot(x - px0, z - pz0); return !(h > vy.y + 0.05 && d > 1e-5 && (h - h0) / d > 1.1); };
    if ((player.x !== px0 || player.z !== pz0) && !ok(player.x, player.z)) { if (ok(player.x, pz0)) player.z = pz0; else if (ok(px0, player.z)) player.x = px0; else { player.x = px0; player.z = pz0; } } }
  for (const tr of trees) { const dx = player.x - tr.position.x, dz = player.z - tr.position.z, d = Math.hypot(dx, dz), rr = tr.s * tr.trunkR + 0.3;
    if (d < rr && d > 0) { player.x = tr.position.x + dx / d * rr; player.z = tr.position.z + dz / d * rr; } }
  pushOut(chestCols, player, vy.y); const cfloor = floorAt(chestCols, player.x, player.z, vy.y), gfloor = groundAt(player.x, player.z), floor = Math.max(cfloor, gfloor); // rocks, log, chests: stand on tops, blocked by sides; valley ground
  if (onGround && vy.v <= 0 && vy.y > floor && vy.y - floor < 0.45) vy.y = floor; // walking downhill: stay on the ground (small drops only; ledges still fall)
  vy.y = Math.max(floor, vy.y + vy.v * dt - 0.5 * GRAV * dt * dt); vy.v -= GRAV * dt; /* exact parabola: jump heights match the shop's metres at any frame rate */ if (vy.y === floor && vy.v < 0) { if (vy.v < -3 && audioStarted()) step(cfloor > gfloor + 0.01 ? 'leaves' : 'grass'); vy.v = 0; }
  onGround = vy.y <= floor + 1e-4;
  for (const q of posts) if (!q.cart) { const dx = player.x - q.x, dz = player.z - q.z, d = Math.hypot(dx, dz); if (d < 1.1 && d > 0) { player.x = q.x + dx / d * 1.1; player.z = q.z + dz / d * 1.1; } }
  if (player.distanceTo(cartCollide) < 1.6) player.add(tmp.copy(player).sub(cartCollide).setY(0).setLength(1.6 - player.distanceTo(cartCollide)));
  fovNow += ((sprinting ? 64 : 60) - fovNow) * Math.min(1, dt * 8); cam.fov = fovNow * Math.PI / 180; // sprint: FOV +4 deg
  camPos.set(player.x, 1.6 + vy.y + (speed && onGround ? Math.sin(t * (sprinting ? 12 : 9)) * (sprinting ? 0.04 : 0.03) : 0), player.z);
  ray.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  cam.position.set(wx(camPos.x), GY + camPos.y, wz(camPos.z)); camTarget.set(cam.position.x + ray.x, cam.position.y + ray.y, cam.position.z + ray.z); cam.setTarget(camTarget); // the camera lives in valley world space
  if (freeCam) { const k = fcSpeed * (keys.ShiftLeft || keys.ShiftRight ? 3 : 1) * dt, f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), sd = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), up = (keys.Space ? 1 : 0) - (keys.KeyC || keys.ControlLeft || keys.ControlRight ? 1 : 0);
    fc.x += (ray.x * f + side.x * sd) * k; fc.y += (ray.y * f + up) * k; fc.z += (ray.z * f + side.z * sd) * k; // noclip: look direction incl. pitch
    cam.position.copyFrom(fc); camTarget.set(fc.x + ray.x, fc.y + ray.y, fc.z + ray.z); cam.setTarget(camTarget); }
  if (menu.isOpen() && flyPath) { const a = t * 0.035, f = flyPath; cam.position.set(wx(f.cx + Math.cos(a) * f.r), GY + 2.4 + Math.sin(t * 0.11) * 0.4, wz(f.cz + Math.sin(a) * f.r)); // menu fly-over
    camTarget.set(wx(f.cx + Math.cos(a + 0.5) * f.r * 0.7), GY + 1.6, wz(f.cz + Math.sin(a + 0.5) * f.r * 0.7)); cam.setTarget(camTarget); }
  if (document.pointerLockElement === canvas) G.meta.playTime += dt; // play time: only while actually playing
  updateGrassLOD(cam.position.x - GX, cam.position.z - GZ);
  { const base = FOG_BASE[gfx.preset] || 140, m = valley.mist; scene.fogEnd = base * (1 - 0.4 * m); scene.fogStart = Math.min(25, scene.fogEnd * 0.3); B.Color3.LerpToRef(FOG_COL, MIST_COL, m, scene.fogColor); }
  V(() => valley.update(cam, dt, { instant: streamKick })); streamKick = false;
  sunDisc.position.copyFrom(cam.position).addInPlace(SUN_DIR.scale(180));
  // picking
  stepLoose(dt);
  // aim: buried vs loose, whichever is nearer; while the button is held only buried ones count (holding never picks up)
  aimed = findAim(); aimedLoose = null;
  if (!mouseDown) { const fl = findLooseAim(); if (fl) { let along = 1e9; if (aimed) { tmp.set(aimed.x - camPos.x, aimed.s * 0.45 - camPos.y, aimed.z - camPos.z); along = tmp.dot(ray); } if (fl.along < along) { aimedLoose = fl.l; aimed = null; } } }
  aimedChest = findChestAim(aimed || aimedLoose); if (aimedChest) { aimed = null; aimedLoose = null; }
  marker.isVisible = !!(aimed || aimedLoose || aimedChest); if (aimedChest) marker.position.set(aimedChest.p.x, 0.02, aimedChest.p.z); if (aimed) marker.position.set(aimed.x, 0.02, aimed.z); else if (aimedLoose) marker.position.set(aimedLoose.m.position.x, 0.02, aimedLoose.m.position.z);
  updatePigs(dt, t);
  ui.setPrompt(aimedChest ? (S.stat(G, 'hold') ? 'Hold click to dig' : 'Click to dig') : chestPrompt() || (aimedLoose ? (S.room(G) > 0 ? 'Click to pick up' : 'Basket full') : aimed ? (S.stat(G, 'hold') ? 'Hold click to dig' : 'Click to dig') : (postPrompt() || pigPrompt() || bridgePrompt() || (atCart() && (G.basket.length || heldCrate) ? 'E: sell ' + (G.basket.length + (heldCrate?.data.truffles.length || 0)) + ' truffles' + (heldCrate ? ' (basket + crate)' : ' (' + S.basketValue(G) + ' coins)') : ''))));
  updateDig(dt); updateMachete(dt, t); updateChests(dt, t);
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
  sniffCD = Math.max(0, sniffCD - dt);
  { const sp = S.sniff(G), age = t - sniffAt, Rr = sp.radius * Math.min(1, age / 0.8), on = age < sp.glow + 0.8;
    sniffRing.isVisible = age < 1.2; sniffRing.position.set(player.x, 0.05, player.z); sniffRing.scaling.setAll(Math.max(Rr, 0.01)); sniffRing.material.alpha = 0.7 * Math.max(0, 1 - age / 1.2);
    glowMat.alpha = 0.9 * Math.min(1, Math.max(0, (sp.glow + 0.8 - age) / 0.8));
    for (const g of tGlow) g.setEnabled(on);
    if (on) for (const tr of T) { const inside = tr.alive && (tr.x - player.x) ** 2 + (tr.z - player.z) ** 2 < Rr * Rr;
      o.position.set(tr.x, tr.s * 0.45, tr.z); o.rotation.copy(tr.rot); o.scale.setScalar(inside ? tr.s * 1.12 : 0); o.updateMatrix(); putM(tGlow[tr.v], tr.i); } }
  ui.tick(dt);
  updateLeaves(dt, t, player, speed);
  flushInstances();
  if (shadowDirty && --shadowDirty === 0) valley.refreshShadows();
  scene.render();
  fpsAcc += engine.getDeltaTime(); fpsN++; fpsT += dt;
  if (fpsT > 0.5) { const f = 1000 * fpsN / fpsAcc; fpsEl.textContent = f.toFixed(0) + ' fps' + (gfx.preset === 'auto' ? ' · auto ' + PRESET_NAMES[autoLevel] : ''); autoTick(f, fpsT); fpsAcc = 0; fpsN = 0; fpsT = 0; }
}
console.log(`[babylon] scene built at ${performance.now() | 0} ms`);
flushInstances();
// compile the shadow-depth shaders up front too (they otherwise compile lazily during the first seconds of play)
scene.executeWhenReady(async () => { await Promise.race([csm.forceCompilationAsync().catch(() => {}), new Promise(r => setTimeout(r, 4000))]); /* never let a stuck compile block the start */
  if (warmStall) { warmStall.ms.forEach(m => m.setEnabled(false)); warmStall.ls.forEach(l => l.dispose()); }
  console.log(`[babylon] shaders ready, first frame at ${performance.now() | 0} ms`); engine.runRenderLoop(frame); });
addEventListener('resize', () => engine.resize());
const api = { scene, cam, camera: cam, engine, pipe, rays, csm, player, keys, vy, G, S, T, trees, save,
  look: (y, p) => { yaw = y; pitch = p; }, setPos: (x, z) => { player.x = x; player.z = z; vy.y = Math.max(vy.y, groundAt(x, z)); streamKick = true; }, valley, grove: { x: GX, y: GY, z: GZ }, zoneName: () => ZONE_NAME[valley.zoneAt(wx(player.x), wz(player.z))] ?? 'Zone', world: () => ({ x: wx(player.x), z: wz(player.z), y: GY + vy.y }), bridgeE: () => bridgeE(), nearBridge: () => nearBridge(),
  loose, pickUp, press: () => { mouseDown = true; pressAim(); }, release: () => { mouseDown = false; }, aimedLoose: () => aimedLoose, pick: () => finishDig(aimed), pickT: (t) => finishDig(typeof t === 'number' ? T[t] : t), digRadius, hpOf, tap: () => clickDig(), holdDig: v => { mouseDown = v; }, machete: () => macheteNode, macheteRest: MACHETE_REST, macheteRot: MACHETE_ROT, sell: trySell, sniff: doSniff, aimed: () => aimed,
  fps: () => engine.getFps(),
  stats: async (ms = 3000) => { const si = new B.SceneInstrumentation(scene); si.captureFrameTime = true; const f0 = scene.getFrameId(), t0 = performance.now();
    await new Promise(r => setTimeout(r, ms)); const res = { fps: +(1000 * (scene.getFrameId() - f0) / (performance.now() - t0)).toFixed(1), cpuMs: +si.frameTimeCounter.average.toFixed(2), drawCalls: si.drawCallsCounter.current };
    si.dispose(); return res; } };
// profiling: render n frames back to back (no vsync cap), force the GPU to finish, report ms per frame
api.bench = (n = 30) => { const gl = engine._gl, px = new Uint8Array(4); engine.stopRenderLoop(frame);
  for (let i = 0; i < 3; i++) frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t0 = performance.now(); for (let i = 0; i < n; i++) frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const ms = (performance.now() - t0) / n; engine.runRenderLoop(frame); return +ms.toFixed(2); };
api.B = B; api.music = () => music; api.pigs = pigs; api.hire = () => pigE(); api.crates = crates; api.posts = posts; api.newCrate = newCrate; api.menu = menu; api.slot = () => ({ SLOT, slotLive }); api.playTime = () => G.meta.playTime; api.chests = chestState; api.chestCols = chestCols; api.openChest = () => chestE(); api.onGround = () => onGround; api.jump = () => jump(); api.tapChest = s => tapChest(s); api.aimedChest = () => aimedChest; api.heldCrate = () => heldCrate; api.pet = () => petPig(); api.nearPig = () => nearPig; api.gfx = gfx; api.setGfx = setGfx; api.gfxMenu = gfxMenu; api.autoState = () => ({ autoLevel, autoLocked, autoLast });
window.__truffles = window.__babylon = api;
