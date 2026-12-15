// Truffle Wood: scene.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import { SkyMaterial } from '@babylonjs/materials/sky/skyMaterial';
import * as THREE from 'three';
import { audio } from '../sound.js';
import { toMeshIn } from '../pig-anims.js';
import { st } from './state.js';

// Truffle Wood, Babylon.js port of truffles/main.js (engine comparison): same game, same sim.js, own save key.
// Geometry (truffles, ez-tree oaks, grass blade, leaf cards) is generated with three.js and converted to Babylon VertexData.
// music.js (being written by another agent): picked up automatically once the file exists; until then, no music
const musicMod = Object.values(import.meta.glob('../music.js'))[0];
let music = null, musicStarting = false;
function startMusic() { if (music || musicStarting || !musicMod) return; musicStarting = true;
  musicMod().then(m => { music = m.createMusic(audio()); applyMusicVol(); return music.start(); }).catch(e => console.warn('[music]', e)); }
const duckMusic = () => music?.duck?.(0.5, 1.2);
// music.js plays through its own Tone.js output (not our music gain), so the Music and Master sliders drive its setVolume
const applyMusicVol = () => music?.setVolume?.(gfxVol.music * gfxVol.master);
const gfxVol = { master: 1, music: 0.6 };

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
let shadowDirty = 0; Object.defineProperties(st, { shadowDirty: { get: () => shadowDirty, set: v => { shadowDirty = v; } } }); const refreshShadows = () => { shadowDirty = 2; };

export { DEV, GLOW, SUN_COL, SUN_DIR, WRAP, applyMusicVol, cam, canvas, csm, duckMusic, engine, gfxVol, lin, mat4, music, o, params, refreshShadows, scene, setInstances, startMusic, sun, sunDisc, toMesh };
