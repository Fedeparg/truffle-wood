// The approved look for the playable build (cel shading, ink outlines,
// miniature blur), lifted from src/sketch. Kept separate from src/render/,
// which the models agent is writing; merge the two once that lands.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const SKY = { top: 0x9cc7d8, bottom: 0xf6d6b0 };

const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([95, 95, 95, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const cache = new Map();
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!cache.has(key)) cache.set(key, new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...opts }));
  return cache.get(key);
}

export function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Inverted-hull ink outline with smoothed normals. Skips userData.noInk.
const inkMat = new THREE.MeshBasicMaterial({ color: 0x3b2c2c, side: THREE.BackSide });
inkMat.onBeforeCompile = (sh) => {
  sh.uniforms.ink = { value: 0.03 };
  sh.vertexShader = sh.vertexShader
    .replace('void main() {', 'uniform float ink;\nvoid main() {')
    .replace('#include <begin_vertex>', 'vec3 transformed = position + normal * ink;');
};
const hulls = new WeakMap();
export function addInk(root) {
  const targets = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.noInk || o.userData.isHull) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.isShaderMaterial || m.transparent) return;
    if (o.children.some((c) => c.userData.isHull)) return;
    targets.push(o);
  });
  for (const o of targets) {
    let hg = hulls.get(o.geometry);
    if (!hg) {
      hg = o.geometry.clone();
      for (const k of Object.keys(hg.attributes)) if (k !== 'position') hg.deleteAttribute(k);
      hg = mergeVertices(hg, 1e-3);
      hg.computeVertexNormals();
      hulls.set(o.geometry, hg);
    }
    const h = new THREE.Mesh(hg, inkMat);
    h.userData.isHull = true;
    h.castShadow = false;
    h.raycast = () => {};
    o.add(h);
  }
  return root;
}

export function createLook(renderer, scene, camera) {
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color(SKY.top) }, bottom: { value: new THREE.Color(SKY.bottom) } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main(){ gl_FragColor = vec4(mix(bottom, top, smoothstep(-0.05, 0.6, h)), 1.); }',
    }),
  );
  sky.userData.noInk = true;
  sky.frustumCulled = false;
  scene.add(sky);
  scene.fog = new THREE.Fog(SKY.bottom, 60, 130);

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x9aa88a, 1.2));
  const sun = new THREE.DirectionalLight(0xffe7c4, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 80 });
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  const sunOffset = new THREE.Vector3(-14, 24, 10);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const hb = new ShaderPass(HorizontalTiltShiftShader);
  const vb = new ShaderPass(VerticalTiltShiftShader);
  const vig = new ShaderPass(VignetteShader);
  vig.uniforms.offset.value = 0.95;
  vig.uniforms.darkness.value = 0.8;
  composer.addPass(hb);
  composer.addPass(vb);
  composer.addPass(vig);
  composer.addPass(new OutputPass());

  function setSize(w, h) {
    renderer.setSize(w, h);
    composer.setSize(w, h);
    hb.uniforms.h.value = 1.3 / w;
    vb.uniforms.v.value = 1.3 / h;
    hb.uniforms.r.value = vb.uniforms.r.value = 0.5;
  }
  setSize(innerWidth, innerHeight);

  return {
    setSize,
    setBlur(on) { hb.enabled = vb.enabled = on; },
    follow(target) {
      sun.target.position.copy(target);
      sun.position.copy(target).add(sunOffset);
      sky.position.copy(camera.position);
    },
    render() { composer.render(); },
  };
}
