// The approved look (see src/sketch/sketch.js and DESIGN.md "Art direction"):
// 3-step toon ramp, dark ink outlines (inverted hull with smoothed normals),
// vertical sky gradient, warm lights, tilt-shift (+ optional vignette) composer.
// Reusable by the game, the model preview and anything else that renders the world.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';

export const LOOK = {
  sky: 0xf6d6b0, skyTop: 0x9cc7d8, ink: 0x3b2c2c, inkThickness: 0.03,
};

// ------------------------------------------------------------------ toon
let ramp;
/** 3-band toon ramp (dark / mid / light). */
export function toonRamp() {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([95, 95, 95, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return ramp;
}
const matCache = new Map();
/** Cached 3-step toon material. */
export function mat(color) {
  if (!matCache.has(color)) matCache.set(color, new THREE.MeshToonMaterial({ color, gradientMap: toonRamp() }));
  return matCache.get(color);
}
const glowCache = new Map();
/** Unlit, always-bright material (lit windows, fire, lamps). */
export function glowMat(color) {
  if (!glowCache.has(color)) glowCache.set(color, new THREE.MeshBasicMaterial({ color }));
  return glowCache.get(color);
}

// ------------------------------------------------------------------ ink
const inkMats = new Map();
export function inkMaterial(thickness = LOOK.inkThickness) {
  const key = thickness.toFixed(4);
  if (!inkMats.has(key)) {
    const m = new THREE.MeshBasicMaterial({ color: LOOK.ink, side: THREE.BackSide, fog: true });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${key};`);
    };
    m.customProgramCacheKey = () => 'ink' + key;
    inkMats.set(key, m);
  }
  return inkMats.get(key);
}
const hullGeos = new WeakMap();
function hullGeometry(geo) {
  let hg = hullGeos.get(geo);
  if (!hg) {
    hg = geo.clone();
    for (const k of Object.keys(hg.attributes)) if (k !== 'position') hg.deleteAttribute(k);
    hg = mergeVertices(hg, 1e-3);
    hg.computeVertexNormals();
    hullGeos.set(geo, hg);
  }
  return hg;
}
/** Give one mesh an ink hull (no-op if it has one, is noInk, instanced, transparent or a shader material). */
export function inkMesh(o, thickness = LOOK.inkThickness) {
  if (!o.isMesh || o.isInstancedMesh || o.userData.noInk || o.userData.isHull) return;
  if (!o.material || o.material.isShaderMaterial || o.material.transparent) return;
  if (o.children.some((c) => c.userData.isHull)) return;
  const hull = new THREE.Mesh(hullGeometry(o.geometry), inkMaterial(thickness));
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.userData.isHull = true;
  o.add(hull);
}
/** Add ink outlines to every mesh under root (skips userData.noInk). Idempotent. */
export function addInk(root, { thickness = LOOK.inkThickness } = {}) {
  const list = [];
  root.traverse((o) => { if (o.isMesh && !o.userData.isHull) list.push(o); });
  list.forEach((o) => inkMesh(o, thickness));
  return root;
}
export function setInkVisible(root, visible) {
  root.traverse((o) => { if (o.userData.isHull) o.visible = visible; });
}

// ------------------------------------------------------------------ sky + lights
/** Gradient sky dome (follows `follow` object's position if given). */
export function addSky(scene, { top = LOOK.skyTop, bottom = LOOK.sky, radius = 300 } = {}) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main(){ gl_FragColor = vec4(mix(bottom, top, smoothstep(-0.05, 0.6, h)), 1.); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), m);
  sky.userData.noInk = true;
  sky.renderOrder = -10;
  scene.add(sky);
  scene.fog = new THREE.Fog(bottom, 70, 150);
  return sky;
}
/** Soft warm key + hemisphere fill. Returns { hemi, sun }. */
export function addLights(scene, { shadow = 2048, extent = 24, sunPos = [-14, 22, 10] } = {}) {
  const hemi = new THREE.HemisphereLight(0xfff1dc, 0x9aa88a, 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe7c4, 2.2);
  sun.position.set(...sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadow, shadow);
  Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: 90 });
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 4;
  scene.add(sun);
  return { hemi, sun };
}
/** Renderer settings the look expects. */
export function configureRenderer(renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  return renderer;
}

// ------------------------------------------------------------------ composer
/**
 * Tilt-shift (miniature) + optional vignette. Returns { composer, setTilt(on), setVignette(on), resize(w,h), render(dt) }.
 */
export function createComposer(renderer, scene, camera, { tilt = true, vignette = false, blur = 1.6, focus = 0.5 } = {}) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const hblur = new ShaderPass(HorizontalTiltShiftShader);
  const vblur = new ShaderPass(VerticalTiltShiftShader);
  const vig = new ShaderPass(VignetteShader);
  vig.uniforms.offset.value = 0.95;
  vig.uniforms.darkness.value = 0.9;
  composer.addPass(hblur);
  composer.addPass(vblur);
  composer.addPass(vig);
  composer.addPass(new OutputPass());
  const api = {
    composer, hblur, vblur, vignettePass: vig,
    setTilt(on) { hblur.enabled = vblur.enabled = on; },
    setVignette(on) { vig.enabled = on; },
    setFocus(f) { hblur.uniforms.r.value = vblur.uniforms.r.value = f; },
    resize(w, h) {
      composer.setSize(w, h);
      hblur.uniforms.h.value = blur / w;
      vblur.uniforms.v.value = blur / h;
    },
    render(dt) { composer.render(dt); },
  };
  api.setTilt(tilt);
  api.setVignette(vignette);
  api.setFocus(focus);
  api.resize(renderer.domElement.clientWidth || innerWidth, renderer.domElement.clientHeight || innerHeight);
  return api;
}
