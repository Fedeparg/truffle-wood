// Look-dev sketch: a small valley diorama in a soft, chunky low-poly style
// (inspired by, not copying, cosy hiking games) with a miniature/tilt-shift finish.
// Self-contained on purpose: nothing here is game code yet.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { RenderPixelatedPass } from 'three/addons/postprocessing/RenderPixelatedPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const C = {
  sky: 0xf6d6b0, skyTop: 0x9cc7d8, grass: 0x8fbf6a, grass2: 0x77a85a, grassLight: 0xb4d77e,
  dirt: 0x9a6b4a, dirtDark: 0x6e4a35, rock: 0xa8a29a, path: 0xe2c79a, water: 0x6fb5c8,
  wood: 0x8a5a3c, woodLight: 0xb07d52, roof: 0xc8553d, wall: 0xf3e6cf, window: 0xffd98a,
  leaf: 0x5f9e57, leaf2: 0x7bb862, pine: 0x3f7a55, trunk: 0x6b4630,
  wool: 0xfaf4ea, sheepFace: 0x3a3236, skin: 0xf0c7a8, dress: 0x7d6bb0, apron: 0xf5efe2, hair: 0xd9d6d2,
  scarfA: 0xe0565b, scarfB: 0xf2c14e, scarfC: 0x4f9da6, flowerA: 0xf28fad, flowerB: 0xfff1a8, flowerC: 0xb79ad9,
};

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(C.sky, 70, 140);

// sky: vertical gradient dome
{
  const g = new THREE.SphereGeometry(200, 20, 14);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(C.skyTop) }, bottom: { value: new THREE.Color(C.sky) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main(){ gl_FragColor = vec4(mix(bottom, top, smoothstep(-0.05, 0.6, h)), 1.); }',
  });
  scene.add(new THREE.Mesh(g, m));
}

const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.5, 400);
camera.position.set(30, 26, 34);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.5, 0);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.35;
controls.maxPolarAngle = 1.25;

// soft warm key + cool fill
const hemi = new THREE.HemisphereLight(0xfff1dc, 0x9aa88a, 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe7c4, 2.2);
sun.position.set(-14, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
sun.shadow.bias = -0.0005;
sun.shadow.radius = 4;
scene.add(sun);

// ---------- helpers ----------
const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([95, 95, 95, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const style = { cel: true };
const mats = new Map();
const allMats = [];
const makeMat = (opts) => {
  const m = style.cel ? new THREE.MeshToonMaterial({ ...opts, gradientMap: ramp }) : new THREE.MeshLambertMaterial(opts);
  allMats.push({ m, opts });
  return m;
};
const mat = (color) => {
  if (!mats.has(color)) mats.set(color, makeMat({ color }));
  return mats.get(color);
};
const jitter = (geo, amt) => {
  geo = geo.index ? geo : mergeVertices(geo, 1e-4);
  amt *= 0.6;
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (Math.random() - 0.5) * amt, p.getY(i) + (Math.random() - 0.5) * amt, p.getZ(i) + (Math.random() - 0.5) * amt);
  geo.computeVertexNormals();
  return geo;
};
const add = (parent, geo, color, x = 0, y = 0, z = 0, opts = {}) => {
  const m = new THREE.Mesh(geo, opts.mat || mat(color));
  m.position.set(x, y, z);
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.scale) m.scale.set(...opts.scale);
  m.castShadow = opts.shadow !== false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

// ---------- the diorama base: a chunk of land with layered earth sides ----------
const R = 16;
const heightAt = (x, z) => {
  const d = Math.hypot(x, z) / R;
  const hills = 1.6 * Math.max(0, Math.sin(x * 0.22 + 1.2) * Math.cos(z * 0.18)) + 0.35 * Math.sin(x * 0.7) * Math.sin(z * 0.6);
  const flatCenter = THREE.MathUtils.smoothstep(Math.hypot(x - 1, z - 1), 3, 9);
  const back = THREE.MathUtils.smoothstep(-z - x * 0.3, 2, 14) * 3.2;
  return (hills * flatCenter + back) * (1 - Math.pow(d, 6));
};
{
  const top = new THREE.CircleGeometry(R, 72, 0, Math.PI * 2);
  top.rotateX(-Math.PI / 2);
  // subdivide by rebuilding as a polar grid
  const rings = 26, segs = 72, pos = [], col = [], idx = [];
  const cGrass = [C.grass, C.grass2, C.grassLight].map((c) => new THREE.Color(c));
  const cPath = new THREE.Color(C.path);
  for (let r = 0; r <= rings; r++) {
    for (let s = 0; s < segs; s++) {
      const rr = 0.4 + (r / rings) * (R - 0.4), a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rr + (r > 0 && r < rings ? (Math.random() - 0.5) * 0.35 : 0);
      const z = Math.sin(a) * rr + (r > 0 && r < rings ? (Math.random() - 0.5) * 0.35 : 0);
      const y = heightAt(x, z);
      pos.push(x, y, z);
      // winding dirt path from the cottage door to the meadow gate
      const onPath = Math.abs(z - (2.2 + Math.sin(x * 0.35) * 1.4)) < 0.75 && x > -6 && x < 9;
      const n = 0.5 + 0.5 * Math.sin(x * 0.45 + Math.sin(z * 0.3) * 2) * Math.cos(z * 0.4 - x * 0.1);
      const c = onPath ? cPath : cGrass[1].clone().lerp(cGrass[2], n * 0.8).lerp(new THREE.Color(0xd8e8a0), Math.max(0, y - 2) * 0.08);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) {
    const a = r * segs + s, b = r * segs + ((s + 1) % segs), c = a + segs, d = b + segs;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, makeMat({ vertexColors: true }));
  ground.userData.noInk = true;
  ground.receiveShadow = true;
  scene.add(ground);

  // earth layers under the diorama
  const layers = [[C.dirt, 1.2], [C.dirtDark, 1.4], [C.rock, 1.6]];
  let y = 0;
  layers.forEach(([c, h], i) => {
    const lg = jitter(new THREE.CylinderGeometry(R - i * 0.9, R - (i + 1) * 0.9 - 0.4, h, 40, 1, true), 0.18);
    add(scene, lg, c, 0, y - h / 2 - 0.12, 0, { shadow: false, mat: makeMat({ color: c, side: THREE.DoubleSide }) }).userData.noInk = true;
    y -= h;
  });
  { const cap = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), mat(C.grass)); cap.rotation.x = -Math.PI / 2; cap.position.y = heightAt(0, 0) + 0.01; cap.receiveShadow = true; scene.add(cap); }
  // little hanging rocks under the base
  for (let i = 0; i < 7; i++) {
    const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 7;
    add(scene, jitter(new THREE.IcosahedronGeometry(0.8 + Math.random() * 1.2, 3), 0.3), C.rock, Math.cos(a) * r, -4.6 - Math.random() * 1.2, Math.sin(a) * r);
  }
}
const place = (obj, x, z, rot = 0) => { obj.position.set(x, heightAt(x, z), z); obj.rotation.y = rot; scene.add(obj); return obj; };

// ---------- props ----------
function tree(scale = 1) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.16, 0.24, 1.4, 16), C.trunk, 0, 0.7, 0);
  const blobs = [[0, 1.9, 0, 1.0], [0.55, 1.6, 0.2, 0.7], [-0.5, 1.7, -0.2, 0.75], [0.1, 2.5, -0.1, 0.7]];
  blobs.forEach(([x, y, z, r], i) => add(g, jitter(new THREE.IcosahedronGeometry(r, 3), 0.12), i % 2 ? C.leaf2 : C.leaf, x, y, z));
  g.scale.setScalar(scale);
  return g;
}
function pine(scale = 1) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.12, 0.18, 0.8, 16), C.trunk, 0, 0.4, 0);
  [[1.1, 1.3, 1.1], [0.85, 1.1, 1.8], [0.55, 0.9, 2.45]].forEach(([r, h, y]) => add(g, jitter(new THREE.ConeGeometry(r, h, 18), 0.06), C.pine, 0, y, 0));
  g.scale.setScalar(scale);
  return g;
}
function cottage() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(4.2, 0.35, 3.4), C.rock, 0, 0.17, 0);
  add(g, new THREE.BoxGeometry(4, 2.3, 3.2), C.wall, 0, 1.5, 0);
  // timber beams
  for (const x of [-1.95, 1.95]) add(g, new THREE.BoxGeometry(0.16, 2.3, 0.16), C.wood, x, 1.5, 1.62);
  add(g, new THREE.BoxGeometry(4.1, 0.16, 0.16), C.wood, 0, 2.6, 1.62);
  // roof: two slabs + ridge
  const roof = new THREE.BoxGeometry(4.8, 0.22, 2.3);
  add(g, roof, C.roof, 0, 3.3, 0.85, { rot: [0.68, 0, 0] });
  add(g, roof, C.roof, 0, 3.3, -0.85, { rot: [-0.68, 0, 0] });
  // roof tile rows
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) add(g, new THREE.BoxGeometry(4.85, 0.08, 0.1), 0xa9442f, 0, 2.75 + i * 0.27, s * (1.6 - i * 0.33), { rot: [s * 0.68, 0, 0] });
  // gable triangles
  const tri = new THREE.Shape([new THREE.Vector2(-1.6, 0), new THREE.Vector2(1.6, 0), new THREE.Vector2(0, 1.35)]);
  for (const x of [-2.0, 2.0]) add(g, new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), C.wall, x, 2.65, 0, { rot: [0, Math.PI / 2, 0] });
  // chimney
  add(g, new THREE.BoxGeometry(0.6, 1.4, 0.6), 0xb5715a, 1.3, 3.7, -0.6);
  add(g, new THREE.BoxGeometry(0.72, 0.16, 0.72), 0x8f5644, 1.3, 4.45, -0.6);
  // door + windows with frames and flower boxes
  add(g, new THREE.BoxGeometry(0.9, 1.5, 0.12), C.woodLight, -0.7, 1.1, 1.63);
  add(g, new THREE.SphereGeometry(0.06, 20, 14), C.scarfB, -0.38, 1.1, 1.71);
  for (const x of [0.95]) {
    add(g, new THREE.BoxGeometry(1.0, 0.85, 0.08), C.window, x, 1.75, 1.63, { mat: new THREE.MeshBasicMaterial({ color: C.window }) });
    add(g, new THREE.BoxGeometry(1.12, 0.1, 0.14), C.wood, x, 2.2, 1.66);
    add(g, new THREE.BoxGeometry(1.12, 0.1, 0.14), C.wood, x, 1.3, 1.66);
    add(g, new THREE.BoxGeometry(0.08, 0.85, 0.12), C.wood, x, 1.75, 1.67);
    add(g, new THREE.BoxGeometry(1.1, 0.22, 0.3), C.wood, x, 1.18, 1.8);
    for (let i = 0; i < 5; i++) add(g, new THREE.IcosahedronGeometry(0.1, 3), [C.flowerA, C.flowerB, C.flowerC][i % 3], x - 0.4 + i * 0.2, 1.36, 1.82);
  }
  return g;
}
function fence(len, posts = Math.round(len / 1.2)) {
  const g = new THREE.Group();
  for (let i = 0; i <= posts; i++) add(g, new THREE.BoxGeometry(0.14, 0.8, 0.14), C.woodLight, (i / posts) * len, 0.4, 0, { rot: [0, 0, (Math.random() - 0.5) * 0.12] });
  for (const y of [0.32, 0.62]) add(g, new THREE.BoxGeometry(len, 0.09, 0.06), C.woodLight, len / 2, y, 0);
  return g;
}
function sheep(sheared = false) {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.25, -0.15], [0.25, -0.15], [-0.25, 0.15], [0.25, 0.15]]) add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.35, 16), C.sheepFace, x, 0.18, z);
  if (sheared) add(g, new THREE.SphereGeometry(0.38, 20, 14), 0xf4c6c0, 0, 0.55, 0, { scale: [1.25, 0.8, 0.85] });
  else {
    add(g, new THREE.SphereGeometry(0.42, 24, 18), C.wool, 0, 0.58, 0, { scale: [1.2, 0.9, 0.95] });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.2, 16, 12), C.wool, Math.cos(a) * 0.4, 0.66 + (i % 2) * 0.1, Math.sin(a) * 0.3); }
    add(g, new THREE.SphereGeometry(0.22, 16, 12), C.wool, 0, 0.92, 0);
  }
  add(g, new THREE.SphereGeometry(0.17, 18, 14), C.sheepFace, 0.55, 0.66, 0, { scale: [1.15, 1, 0.9] });
  for (const z of [-0.16, 0.16]) add(g, new THREE.BoxGeometry(0.06, 0.08, 0.16), C.sheepFace, 0.52, 0.72, z, { rot: [z * 2, 0, 0] });
  for (const z of [-0.07, 0.07]) add(g, new THREE.SphereGeometry(0.035, 20, 14), 0xffffff, 0.7, 0.7, z);
  return g;
}
function grandma() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.3, 0.46, 0.9, 16), C.dress, 0, 0.5, 0);
  add(g, new THREE.CylinderGeometry(0.31, 0.4, 0.65, 20, 1, false, -0.9, 1.8), C.apron, 0, 0.45, 0.02);
  add(g, new THREE.SphereGeometry(0.3, 20, 14), C.dress, 0, 0.98, 0, { scale: [1, 0.8, 1] });
  add(g, new THREE.SphereGeometry(0.24, 20, 14), C.skin, 0, 1.28, 0.02, { flat: false });
  add(g, new THREE.SphereGeometry(0.25, 12, 10, 0, Math.PI * 2, 0, 1.4), C.hair, 0, 1.31, -0.02, { flat: false });
  add(g, new THREE.SphereGeometry(0.12, 20, 14), C.hair, 0, 1.5, -0.14, { flat: false });
  for (const x of [-0.08, 0.08]) {
    add(g, new THREE.TorusGeometry(0.055, 0.012, 6, 14), 0x3d3346, x, 1.3, 0.24);
    add(g, new THREE.SphereGeometry(0.022, 20, 14), 0x3d3346, x, 1.3, 0.23);
    add(g, new THREE.SphereGeometry(0.045, 20, 14), 0xf29a9a, x * 1.9, 1.22, 0.19, { flat: false });
  }
  for (const x of [-0.11, 0.11]) add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 16), 0xd9d2c4, x, 0.92, 0.35, { rot: [0.9, 0, x * 3] });
  for (const x of [-0.13, 0.13]) add(g, new THREE.BoxGeometry(0.16, 0.09, 0.26), 0x5a4a3f, x, 0.05, 0.05);
  return g;
}
function scarfRibbon(points, width = 0.3) {
  const stripes = [C.scarfA, C.scarfB, C.scarfC].map((c) => new THREE.Color(c));
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const n = 160, pos = [], col = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n), t = curve.getTangent(i / n);
    const nx = -t.z * width / 2, nz = t.x * width / 2;
    const y = (x, z) => heightAt(x, z) + 0.06 + (i % 2) * 0.015;
    pos.push(p.x + nx, y(p.x + nx, p.z + nz), p.z + nz, p.x - nx, y(p.x - nx, p.z - nz), p.z - nz);
    const c = stripes[Math.floor(i / 5) % 3];
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, makeMat({ vertexColors: true, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  m.userData.noInk = true;
  return m;
}

// ---------- compose the valley ----------
place(cottage(), -5, -1, 0.25);
place(fence(7), 2, -2.2);
place(fence(7), 2, 5.2);
const f3 = place(fence(7.4), 9, -2.2, -Math.PI / 2);
const gnome = new THREE.Group();
add(gnome, new THREE.CylinderGeometry(0.14, 0.2, 0.35, 16), 0x4f7fc0, 0, 0.18, 0);
add(gnome, new THREE.SphereGeometry(0.12, 20, 14), C.skin, 0, 0.44, 0, { flat: false });
add(gnome, new THREE.ConeGeometry(0.15, 0.35, 18), C.roof, 0, 0.68, 0);
add(gnome, new THREE.ConeGeometry(0.11, 0.2, 18), 0xffffff, 0, 0.36, 0.06, { rot: [Math.PI, 0, 0] });
place(gnome, -1.9, 2.4);

const sheepList = [[3.5, 0, 0.3, false], [5.6, 2.2, -1.2, false], [7.2, -0.6, 2.5, true], [4.6, 3.8, 0.9, false]];
const flock = sheepList.map(([x, z, r, s]) => place(sheep(s), x, z, r));

const gran = place(grandma(), -1.2, 3.6, 0.9);
scene.add(scarfRibbon([[-1.3, 3.7], [-2.6, 4.2], [-3.4, 3.0], [-2.7, 1.6], [-1.3, 1.5], [-0.4, 2.4], [-0.9, 3.4]]));
// little wrapped gnome loop already done
{
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 6, 18), mat(C.scarfA));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(-1.9, heightAt(-1.9, 2.4) + 0.32, 2.4);
  scene.add(ring);
}

// trees, pines, bushes, rocks, flowers
const rnd = (a, b) => a + Math.random() * (b - a);
for (let i = 0; i < 34; i++) {
  const a = rnd(0, Math.PI * 2), r = rnd(9, 15);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (x > 1 && x < 10 && z > -3 && z < 6) continue;
  place(i % 3 ? pine(rnd(0.8, 1.4)) : tree(rnd(0.8, 1.2)), x, z, rnd(0, 6));
}
place(tree(1.3), -8.5, 3.5);
place(tree(1.0), 0.8, -4.5);
for (let i = 0; i < 18; i++) {
  const x = rnd(-13, 13), z = rnd(-13, 13);
  if (Math.hypot(x, z) > 14) continue;
  const b = new THREE.Group();
  add(b, jitter(new THREE.IcosahedronGeometry(rnd(0.3, 0.6), 3), 0.1), i % 2 ? C.leaf2 : C.grass2, 0, 0.25, 0);
  place(b, x, z);
}
for (let i = 0; i < 10; i++) {
  const x = rnd(-14, 14), z = rnd(-14, 14);
  if (Math.hypot(x, z) > 14) continue;
  const b = new THREE.Group();
  add(b, jitter(new THREE.IcosahedronGeometry(rnd(0.25, 0.7), 2), 0.15), C.rock, 0, 0.15, 0);
  place(b, x, z);
}
{
  const petals = [C.flowerA, C.flowerB, C.flowerC, 0xffffff];
  const geo = new THREE.IcosahedronGeometry(0.07, 3);
  for (const color of petals) {
    const im = new THREE.InstancedMesh(geo, mat(color), 60);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 60; i++) {
      const a = rnd(0, Math.PI * 2), r = rnd(0, 14);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      m4.makeTranslation(x, heightAt(x, z) + 0.08, z);
      im.setMatrixAt(i, m4);
    }
    scene.add(im);
  }
}
// pond
{
  const w = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), new THREE.MeshLambertMaterial({ color: C.water, transparent: true, opacity: 0.85 }));
  w.rotation.x = -Math.PI / 2;
  w.position.set(-6.5, heightAt(-6.5, 6.5) + 0.05, 6.5);
  scene.add(w);
}
// chimney smoke puffs
const smoke = [];
for (let i = 0; i < 5; i++) {
  const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 3), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
  scene.add(s);
  smoke.push({ s, t: i / 5 });
}
const chimney = new THREE.Vector3();

// ---------- ink outlines: inverted hull with smoothed normals ----------
const inkMat = new THREE.MeshBasicMaterial({ color: 0x3b2c2c, side: THREE.BackSide, fog: true });
inkMat.onBeforeCompile = (sh) => {
  sh.uniforms.ink = { value: 0.035 };
  inkMat.userData.shader = sh;
  sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * ink;').replace('void main() {', 'uniform float ink;\nattribute vec3 normal2;\nvoid main() {');
};
const inked = [];
scene.traverse((o) => {
  if (!o.isMesh || o.isInstancedMesh || o.userData.noInk || o.material.isShaderMaterial || o.material.transparent) return;
  inked.push(o);
});
const hullCache = new Map();
for (const o of inked) {
  let hg = hullCache.get(o.geometry);
  if (!hg) {
    hg = o.geometry.clone();
    for (const k of Object.keys(hg.attributes)) if (k !== 'position') hg.deleteAttribute(k);
    hg = mergeVertices(hg, 1e-3);
    hg.computeVertexNormals();
    hullCache.set(o.geometry, hg);
  }
  const hull = new THREE.Mesh(hg, inkMat);
  hull.castShadow = false;
  hull.userData.isHull = true;
  o.add(hull);
}

// ---------- post-processing ----------
const composer = new EffectComposer(renderer);
const plainPass = new RenderPass(scene, camera);
const pixelPass = new RenderPixelatedPass(3, scene, camera, { normalEdgeStrength: 0.25, depthEdgeStrength: 0.35 });
const hblur = new ShaderPass(HorizontalTiltShiftShader);
const vblur = new ShaderPass(VerticalTiltShiftShader);
const vignette = new ShaderPass(VignetteShader);
vignette.uniforms.offset.value = 0.95;
vignette.uniforms.darkness.value = 0.9;
composer.addPass(plainPass);
composer.addPass(pixelPass);
composer.addPass(hblur);
composer.addPass(vblur);
composer.addPass(vignette);
composer.addPass(new OutputPass());

const state = { cel: true, ink: true, tilt: true, pixel: false, rotate: true };
function applyState() {
  plainPass.enabled = !state.pixel;
  pixelPass.enabled = state.pixel;
  hblur.enabled = vblur.enabled = state.tilt;
  controls.autoRotate = state.rotate;
  for (const o of inked) o.children.forEach((c) => { if (c.userData.isHull) c.visible = state.ink; });
  if (style.cel !== state.cel) {
    style.cel = state.cel;
    const swap = new Map();
    scene.traverse((o) => {
      if (!o.isMesh || o.userData.isHull || !(o.material.isMeshToonMaterial || o.material.isMeshLambertMaterial)) return;
      if (!swap.has(o.material)) {
        const p = o.material;
        const opts = { color: p.color, vertexColors: p.vertexColors, side: p.side, transparent: p.transparent, opacity: p.opacity };
        swap.set(p, state.cel ? new THREE.MeshToonMaterial({ ...opts, gradientMap: ramp }) : new THREE.MeshLambertMaterial({ ...opts, flatShading: true }));
      }
      o.material = swap.get(o.material);
    });
  }
}
function setTilt() {
  const w = innerWidth, h = innerHeight;
  hblur.uniforms.h.value = 1.6 / w;
  vblur.uniforms.v.value = 1.6 / h;
  hblur.uniforms.r.value = vblur.uniforms.r.value = 0.5;
}
setTilt();
applyState();

const ui = document.getElementById('ui');
for (const [key, label] of [['cel', 'Cel shading'], ['ink', 'Ink outlines'], ['tilt', 'Miniature blur'], ['pixel', 'Pixel look'], ['rotate', 'Auto-rotate']]) {
  const b = document.createElement('button');
  b.textContent = label;
  const sync = () => b.classList.toggle('on', state[key]);
  b.onclick = () => { state[key] = !state[key]; sync(); applyState(); };
  sync();
  ui.appendChild(b);
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  setTilt();
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta(), t = clock.elapsedTime;
  controls.update();
  flock.forEach((s, i) => { s.position.y = heightAt(s.position.x, s.position.z) + Math.abs(Math.sin(t * 2 + i)) * 0.04; });
  gran.rotation.z = Math.sin(t * 3) * 0.03;
  chimney.set(-5 + 1.3 * Math.cos(0.25) - 0.6 * Math.sin(0.25), heightAt(-5, -1) + 4.6, -1 - 0.6 * Math.cos(0.25) - 1.3 * Math.sin(0.25));
  for (const p of smoke) {
    p.t = (p.t + dt * 0.18) % 1;
    p.s.position.copy(chimney).add(new THREE.Vector3(p.t * 0.8, p.t * 3, 0));
    p.s.scale.setScalar(0.5 + p.t * 1.3);
    p.s.material.opacity = 0.85 * (1 - p.t);
  }
  composer.render(dt);
});

window.__sketch = { scene, camera, state };
