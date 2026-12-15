// Truffle Wood look test: walk around a small autumn grove at sunset.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, GodRaysEffect, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect } from 'postprocessing';
import { makeTruffleGeometry } from './truffle.js';
import { Tree } from '@dgreenheck/ez-tree';
import * as S from './sim.js';

const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance', antialias: false, stencil: false, depth: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 300);

// ---------- sun ----------
const SUN_DIR = new THREE.Vector3(-0.32, 0.14, -1).normalize();
const SUN_COL = new THREE.Color(0xffb46a);
const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uSun: { value: SUN_DIR } },
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); vec4 q = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = q.xyww; }',
  fragmentShader: `uniform vec3 uSun; varying vec3 p; void main(){ float y = p.y; float s = max(dot(p, uSun), 0.);
    vec3 c = mix(vec3(0.95,0.5,0.24), vec3(0.85,0.45,0.48), smoothstep(0.0,0.2,y));
    c = mix(c, vec3(0.3,0.38,0.55), smoothstep(0.15,0.6,y));
    c = mix(vec3(0.9,0.6,0.42), c, smoothstep(-0.05,0.02,y));
    c += vec3(1.0,0.55,0.25) * pow(s, 12.) * 0.55;
    gl_FragColor = vec4(c, 1.); }` }));
sky.frustumCulled = false; scene.add(sky);
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 12), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, fog: false, depthWrite: false }));
sunDisc.position.copy(SUN_DIR).multiplyScalar(180); scene.add(sunDisc);
scene.fog = new THREE.Fog(0xd98a5a, 18, 90);

const sun = new THREE.DirectionalLight(SUN_COL, 3.0);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target, new THREE.HemisphereLight(0x9fb0e0, 0x5a4a2a, 1.0));

// ---------- toon material helpers ----------
const ramp = (() => { const d = new Uint8Array([80, 80, 100, 170, 230, 250, 255, 255]); const t = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const shared = { uTime: { value: 0 }, uSunView: { value: new THREE.Vector3() }, uSunCol: { value: SUN_COL } };
// toon + "sun shining through" translucency for thin things (leaves, grass)
function toon(opts = {}, { translucent = 0, sway = 0 } = {}) {
  const m = new THREE.MeshToonMaterial({ gradientMap: ramp, ...opts });
  if (translucent || sway) m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${sway ? `#ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.);
      #endif
      float hh = clamp(position.y / ${sway.toFixed(2)}, 0., 1.);
      transformed.x += sin(uTime*1.6 + ip.x*0.35 + ip.z*0.25) * 0.05 * hh * hh;
      transformed.z += cos(uTime*1.3 + ip.x*0.2) * 0.05 * hh * hh;` : ''}`);
    if (translucent) sh.fragmentShader = 'uniform vec3 uSunView; uniform vec3 uSunCol;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
      float back = pow(max(dot(-normalize(vViewPosition), uSunView), 0.), 6.);
      gl_FragColor.rgb += diffuseColor.rgb * uSunCol * back * ${translucent.toFixed(2)};
      #include <dithering_fragment>`);
  };
  return m;
}
const ink = new THREE.MeshBasicMaterial({ color: 0x1a0f08, side: THREE.BackSide });

// leaf texture drawn on a canvas: a single leaf (for ground/falling) and a clump (for tree cards)
function leafCanvas(clump) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const leaf = (cx, cy, s, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.scale(s, s);
    x.beginPath(); x.moveTo(0, -60); x.bezierCurveTo(38, -40, 40, 20, 0, 60); x.bezierCurveTo(-40, 20, -38, -40, 0, -60); x.fillStyle = '#fff'; x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -50); x.lineTo(0, 58); x.stroke(); x.restore(); };
  if (!clump) leaf(128, 128, 1.9, 0);
  else for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 85; leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 0.55 + Math.random() * 0.3, Math.random() * 6.28); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const leafTex = leafCanvas(false), clumpTex = leafCanvas(true);

// ---------- ground + grass ----------
const R = 40;
const groundGeo = new THREE.CircleGeometry(R + 60, 96); groundGeo.rotateX(-Math.PI / 2);
const ground = new THREE.Mesh(groundGeo, toon({ color: 0x7c8a3a })); ground.receiveShadow = true; scene.add(ground);

const bladeGeo = (() => { const g = new THREE.BufferGeometry(), w = 0.045, h = 0.15;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, h * 0.5, 0, w * 0.6, h * 0.5, 0, 0, h, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(15).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const dark = new THREE.Color(0x56622a), mid = new THREE.Color(0x8f9a3e), tip = new THREE.Color(0xd8c86a);
  g.setAttribute('color', new THREE.Float32BufferAttribute([...dark.toArray(), ...dark.toArray(), ...mid.toArray(), ...mid.toArray(), ...tip.toArray()], 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); return g; })();
const GRASS = 170000;
const grass = new THREE.InstancedMesh(bladeGeo, toon({ vertexColors: true, side: THREE.DoubleSide }, { translucent: 0.9, sway: 0.15 }), GRASS);
const o = new THREE.Object3D(), tint = new THREE.Color();
for (let i = 0; i < GRASS; i++) {
  const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.7) * R;
  o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); o.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6.28, (Math.random() - 0.5) * 0.4);
  o.scale.set(1, 0.5 + Math.random() * 0.6, 1); o.updateMatrix(); grass.setMatrixAt(i, o.matrix);
  grass.setColorAt(i, tint.setHSL(0.17 + (Math.random() - 0.5) * 0.06, 0.5, 0.45 + Math.random() * 0.15).multiplyScalar(1.4));
}
grass.receiveShadow = true; scene.add(grass);

// ---------- trees: trunk + leaf-card crown, normals pushed out from the crown centre ----------
// real branching trees (ez-tree, MIT): oak presets, autumn tints, wind sway built in; we add translucency
const TREE_TINTS = [0xff8a3a, 0xffb347, 0xe0502e, 0xffc860];
const treeVariants = TREE_TINTS.map((tint, k) => {
  const t = new Tree(); t.loadPreset(k % 2 ? 'Oak Medium' : 'Oak Large'); t.options.seed = 1000 + k * 77;
  t.options.leaves.tint = tint; t.options.bark.tint = 0xc8b8a8; t.generate();
  const lm = t.leavesMesh.material, orig = lm.onBeforeCompile;
  lm.onBeforeCompile = (sh, r) => { orig(sh, r); Object.assign(sh.uniforms, shared);
    sh.fragmentShader = 'uniform vec3 uSunView; uniform vec3 uSunCol;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
      float back = pow(max(dot(-normalize(vViewPosition), uSunView), 0.), 5.);
      gl_FragColor.rgb += diffuseColor.rgb * uSunCol * back * 1.3;
      #include <dithering_fragment>`); };
  lm.shininess = 0; lm.emissive = new THREE.Color(tint).multiplyScalar(0.22); t.branchesMesh.material.shininess = 0; t.branchesMesh.material.emissive = new THREE.Color(0x2a1d14);
  t.leavesMesh.castShadow = true; t.leavesMesh.receiveShadow = true;
  const box = new THREE.Box3().setFromObject(t); t.userData.h = box.max.y; t.userData.trunkR = +(t.options.branch.radius[0] ?? t.options.branch.radius['0'] ?? 1); return t; });
const trees = [];
function tree(x, z, k) {
  const v = treeVariants[k % treeVariants.length], t = v.clone();
  const s = (7 + Math.random() * 2.5) / v.userData.h; t.scale.setScalar(s);
  t.position.set(x, 0, z); t.rotation.y = Math.random() * 6.28; scene.add(t); trees.push(t);
  t.userData.crown = new THREE.Vector3(x, v.userData.h * s * 0.72, z); t.userData.crownR = v.userData.h * s * 0.3;
}
// a grove between the start point and the sun, plus a clearing behind the player
const spots = [[-6, -10], [3, -14], [9, -8], [-12, -18], [0, -24], [14, -20], [-18, -8], [20, -4], [-4, -32], [10, -32], [-22, -26], [24, -16], [-26, 4], [26, 10]];
spots.forEach(([x, z], i) => tree(x, z, i));

// forest ring around the edge so it doesn't feel like an empty field, plus bushes
for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.28 + Math.random() * 0.12, r = 31 + Math.random() * 9; tree(Math.cos(a) * r, Math.sin(a) * r, i + 3); }
const bushVariants = ['Bush 1', 'Bush 2', 'Bush 3'].map((name, k) => { const t = new Tree(); t.loadPreset(name); t.options.seed = 300 + k; t.options.leaves.tint = [0xc8a040, 0xd87a35, 0x9aa040][k]; t.generate();
  t.leavesMesh.castShadow = true; t.leavesMesh.material.shininess = 0; t.leavesMesh.material.emissive = new THREE.Color([0xc8a040, 0xd87a35, 0x9aa040][k]).multiplyScalar(0.3); t.userData.h = new THREE.Box3().setFromObject(t).max.y; return t; });
const BOUND = 33.5; // walkable radius: a dense hedge of bushes and the tree ring close it
const bush = (x, z, sz) => { const k = Math.floor(Math.random() * 3), b = bushVariants[k].clone(); b.scale.setScalar(sz / bushVariants[k].userData.h); b.position.set(x, 0, z); b.rotation.y = Math.random() * 6.28; scene.add(b); };
for (let i = 0; i < 120; i++) { const a = (i / 120) * 6.28, r = BOUND + 1.2 + Math.random() * 1.5; bush(Math.cos(a) * r, Math.sin(a) * r, 1.6 + Math.random() * 0.9); }
for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28, r = 12 + Math.random() * 18; bush(Math.cos(a) * r, Math.sin(a) * r - 4, 0.9 + Math.random() * 0.7); }
// dirt path from the clearing into the wood (also its own footstep sound)
const PATH = [[3, 15], [1, 9], [-1, 3], [-2, -4], [0, -12], [5, -20], [6, -30]];
{ const pts = PATH.map(([x, z]) => new THREE.Vector3(x, 0.006, z)), curve = new THREE.CatmullRomCurve3(pts), N = 120, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N), tg = curve.getTangent(i / N), sd = new THREE.Vector3(-tg.z, 0, tg.x).normalize(), w = 0.9 + Math.sin(i * 0.7) * 0.15;
    pos.push(p.x + sd.x * w, 0.006, p.z + sd.z * w, p.x - sd.x * w, 0.006, p.z - sd.z * w); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon({ color: 0x8a6a48, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m);
  // sample points for "is the player on the path" and grass clearing
  window.__pathPts = Array.from({ length: 200 }, (_, i) => curve.getPoint(i / 199)); }
const onPath = (x, z) => window.__pathPts.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.9);
const underTree = (x, z) => trees.some(t => (t.position.x - x) ** 2 + (t.position.z - z) ** 2 < 16);

// ---------- truffles: data + instanced meshes (normal, ink outline, "truffle sense" glow) ----------
const VARIANTS = 6, tMat = new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true });
const tGeos = Array.from({ length: VARIANTS }, (_, i) => (() => { const g = makeTruffleGeometry(i + 1, 5).toNonIndexed(); g.computeVertexNormals(); return g; })());
const rnd = (() => { let a = 12345; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })(); // seeded: same truffles every load, so picks persist
const truffleSpots = [];
spots.forEach(([x, z], k) => { for (let i = 0; i < 28; i++) { const a = rnd() * 6.28, r = 0.7 + Math.pow(rnd(), 0.8) * 3.2; truffleSpots.push([x + Math.cos(a) * r, z + Math.sin(a) * r, k]); } });
for (let i = 0; i < 14; i++) truffleSpots.push([(rnd() - 0.5) * 3, 3 + rnd() * 2.5, -1]);
const T = truffleSpots.map(([x, z, tree], n) => ({ x, z, tree, n, v: n % VARIANTS, i: Math.floor(n / VARIANTS), s: 0.08 * (0.85 + rnd() * 0.35), rot: new THREE.Euler(rnd(), rnd() * 6.28, rnd()), alive: true, kind: 'black', regrow: 0 }));
const counts = Array(VARIANTS).fill(0); T.forEach(t => counts[t.v]++);
const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.85, fog: false, toneMapped: false });
const tIM = [], tInk = [], tGlow = [];
for (let v = 0; v < VARIANTS; v++) {
  tIM[v] = new THREE.InstancedMesh(tGeos[v], tMat, counts[v]); tIM[v].castShadow = true;
  tInk[v] = new THREE.InstancedMesh(tGeos[v], ink, counts[v]);
  tGlow[v] = new THREE.InstancedMesh(tGeos[v], glowMat, counts[v]); tGlow[v].renderOrder = 10; tGlow[v].visible = false; tGlow[v].frustumCulled = false;
  scene.add(tIM[v], tInk[v], tGlow[v]);
}
const WHITE_TINT = new THREE.Color(3.4, 3.0, 2.2), NORMAL_TINT = new THREE.Color(1, 1, 1), GLOW = new THREE.Color(0xffd21f), GLOW_SPECIAL = new THREE.Color(0xffffff);
function drawTruffle(t, grow = 1) {
  const k = t.alive ? grow : 0;
  o.position.set(t.x, t.s * 0.45 * k, t.z); o.rotation.copy(t.rot); o.scale.setScalar(t.s * k); o.updateMatrix(); tIM[t.v].setMatrixAt(t.i, o.matrix);
  o.scale.setScalar(t.s * 1.05 * k); o.updateMatrix(); tInk[t.v].setMatrixAt(t.i, o.matrix);
  o.scale.setScalar(t.s * 1.12 * k); o.updateMatrix(); tGlow[t.v].setMatrixAt(t.i, o.matrix);
  tIM[t.v].setColorAt(t.i, t.kind === 'white' ? WHITE_TINT : NORMAL_TINT); tGlow[t.v].setColorAt(t.i, t.kind === 'white' ? GLOW_SPECIAL : GLOW);
  for (const m of [tIM[t.v], tInk[t.v], tGlow[t.v]]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
const dirtMat = toon({ color: 0x4a3322 }), dirtGeo = new THREE.CircleGeometry(0.22, 14); dirtGeo.rotateX(-Math.PI / 2);
const dirt = new THREE.InstancedMesh(dirtGeo, dirtMat, T.length); dirt.receiveShadow = true;
T.forEach((t, n) => { o.position.set(t.x, 0.004, t.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1 + Math.random() * 0.3); o.updateMatrix(); dirt.setMatrixAt(n, o.matrix); });
scene.add(dirt);
{ const cell = new Map(), key = (x, z) => `${Math.floor(x)},${Math.floor(z)}`;
  for (const [x, z] of truffleSpots) { const k = key(x, z); (cell.get(k) || cell.set(k, []).get(k)).push([x, z]); }
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < GRASS; i++) { grass.getMatrixAt(i, m); p.setFromMatrixPosition(m);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const [x, z] of cell.get(key(p.x + dx, p.z + dz)) || [])
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < 0.09) grass.setMatrixAt(i, zero);
    if (onPath(p.x, p.z)) grass.setMatrixAt(i, zero); }
  grass.instanceMatrix.needsUpdate = true; }

// ---------- the buyer's cart in the clearing ----------
const CART = new THREE.Vector3(3, 0, 13.5); let cartGroup;
{ const g = new THREE.Group(), wood = toon({ color: 0x9a6a3e }), dark = toon({ color: 0x5c3d24 }), cloth = toon({ color: 0xd9503a });
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(2.2, 0.15, 1.3), wood, 0, 0.75, 0);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(2.2, 0.45, 0.08), wood, 0, 1.0, sx * 0.62);
  for (const sx of [-1, 1]) { const w = add(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 16), dark, -0.3, 0.45, sx * 0.75); w.rotation.x = Math.PI / 2; }
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) add(new THREE.CylinderGeometry(0.04, 0.04, 1.3), dark, x, 1.45, z);
  const roof = add(new THREE.BoxGeometry(2.5, 0.06, 1.6), cloth, 0, 2.1, 0); roof.rotation.z = 0.08;
  for (let i = 0; i < 4; i++) { const tr = new THREE.Mesh(tGeos[i], tMat); tr.scale.setScalar(0.09); tr.position.set(-0.6 + i * 0.35, 0.9, 0.1 * (i % 2)); g.add(tr); }
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#f3e2c0'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#5c3d24'; x.lineWidth = 10; x.strokeRect(5, 5, 502, 150);
  x.fillStyle = '#5c3d24'; x.font = 'bold 62px Georgia'; x.textAlign = 'center'; x.fillText('Truffles bought', 256, 82); x.font = 'italic 34px Georgia'; x.fillText('press E to sell', 256, 132);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); sign.position.set(0, 2.45, 0); g.add(sign);
  g.position.copy(CART); g.rotation.y = 0.4; g.lookAt(0, 0, 8); scene.add(g); cartGroup = g; }

// ---------- leaves: curled cards on the ground that kick up as you walk, plus some falling ----------
const curled = (() => { const g = new THREE.PlaneGeometry(0.16, 0.16, 4, 4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (x * x + y * y * 0.4) * 2.2); } g.computeVertexNormals(); g.rotateX(-Math.PI / 2); return g; })();
const leafMat = toon({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide }, { translucent: 1.6 });
const leafCols = [0xd9622b, 0xeaa43a, 0xc0441f, 0xd99a3c, 0x9a3a1e].map(c => new THREE.Color(c));
const spotsXZ = spots; const NL = 3400, NF = 260, leaves = new THREE.InstancedMesh(curled, leafMat, NL + NF);
const L = Array.from({ length: NL + NF }, (_, i) => {
  const falling = i >= NL, a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (falling ? 14 : 22), tr = !falling && i % 3 ? spotsXZ[i % spotsXZ.length] : null;
  leaves.setColorAt(i, leafCols[i % 5].clone().offsetHSL((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.12));
  const lr = Math.sqrt(Math.random()) * 3.8;
  return { falling, p: tr ? new THREE.Vector3(tr[0] + Math.cos(a) * lr, 0.01, tr[1] + Math.sin(a) * lr) : new THREE.Vector3(Math.cos(a) * r, falling ? Math.random() * 8 : 0.01, Math.sin(a) * r - (falling ? 6 : 4)), v: new THREE.Vector3(),
    rot: new THREE.Euler((Math.random() - 0.5) * 0.4, Math.random() * 6.28, (Math.random() - 0.5) * 0.4), spin: new THREE.Vector3(), ph: Math.random() * 6.28, s: 0.45 + Math.random() * 1.0 };
});
leaves.castShadow = true; leaves.receiveShadow = true; scene.add(leaves);
function updateLeaves(dt, t, feet, speed) {
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (l.falling) {
      // flutter: slow fall, side-to-side swing, rocking (not a constant spin)
      const sw = Math.sin(t * 2.2 + l.ph);
      l.p.y -= dt * (0.45 + 0.35 * Math.abs(sw)); l.p.x += sw * dt * 0.7 + dt * 0.3; l.p.z += Math.cos(t * 1.7 + l.ph) * dt * 0.3;
      l.rot.x = 0.9 * sw; l.rot.z = 0.6 * Math.cos(t * 2.2 + l.ph); l.rot.y += dt * 0.5;
      if (l.p.y < 0.02) { // respawn from the crown of a nearby tree
        const near = trees.filter(tr => tr.position.distanceToSquared(feet) < 900); const tr = near[Math.floor(Math.random() * near.length)] || trees[0];
        const a = Math.random() * 6.28, r = Math.random() * tr.userData.crownR;
        l.p.set(tr.userData.crown.x + Math.cos(a) * r, tr.userData.crown.y + (Math.random() - 0.5) * 1.5, tr.userData.crown.z + Math.sin(a) * r);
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
    o.position.copy(l.p); o.rotation.copy(l.rot); o.scale.setScalar(l.s); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix);
  }
  leaves.instanceMatrix.needsUpdate = true;
}

// ---------- forest memory: holes where you dug, mushrooms/flowers under trees you've harvested ----------
const holeGeo = new THREE.CircleGeometry(0.075, 12); holeGeo.rotateX(-Math.PI / 2);
const moundGeo = new THREE.TorusGeometry(0.085, 0.025, 5, 14); moundGeo.rotateX(Math.PI / 2); moundGeo.scale(1, 0.5, 1);
const holes = new THREE.InstancedMesh(holeGeo, toon({ color: 0x4a3020 }), T.length), mounds = new THREE.InstancedMesh(moundGeo, toon({ color: 0x6a4a30 }), T.length);
holes.receiveShadow = mounds.receiveShadow = true; scene.add(holes, mounds);
function drawHole(t, on) { o.position.set(t.x, on ? 0.008 : -1, t.z); o.rotation.set(0, t.rot.y, 0); o.scale.setScalar(on ? 1 : 0); o.updateMatrix(); holes.setMatrixAt(t.n, o.matrix); o.position.y = on ? 0.012 : -1; o.updateMatrix(); mounds.setMatrixAt(t.n, o.matrix); holes.instanceMatrix.needsUpdate = mounds.instanceMatrix.needsUpdate = true; }
T.forEach(t => drawHole(t, false));
function mushroom(x, z, s, red) { const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8), toon({ color: 0xf2e6cf })); stem.position.y = 0.06; g.add(stem);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 8, 0, 6.29, 0, 1.6), toon({ color: red ? 0xc8402a : 0x9a6a42 })); cap.position.y = 0.12; cap.scale.y = 0.7; g.add(cap);
  if (red) for (let k = 0; k < 5; k++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), toon({ color: 0xfff6e8 })); const a = k * 1.3; d.position.set(Math.cos(a) * 0.05, 0.155, Math.sin(a) * 0.05); g.add(d); }
  g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * 6, (Math.random() - 0.5) * 0.3); g.traverse(m => m.castShadow = true); return g; }
function flower(x, z, col) { const g = new THREE.Group(); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 4), toon({ color: 0x5a7a2a })); st.position.y = 0.11; g.add(st);
  for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), toon({ color: col })); const a = k * 1.256; p.position.set(Math.cos(a) * 0.025, 0.22, Math.sin(a) * 0.025); p.scale.y = 0.4; g.add(p); }
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 4), toon({ color: 0xffd040 })); c.position.y = 0.225; g.add(c); g.position.set(x, 0, z); return g; }
const DECOR_AT = [15, 45]; // truffles harvested under a tree -> mushrooms, then wildflowers
const growing = [];
function decorate(k, level, animate) { const [x, z] = spots[k];
  const add = m => { scene.add(m); if (animate) { m.userData.target = m.scale.x; m.scale.setScalar(0.001); growing.push(m); } };
  if (level === 1) for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 2.5; add(mushroom(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.8 + Math.random() * 0.9, i % 3 === 0)); }
  if (level === 2) for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, r = 1.2 + Math.random() * 3; add(flower(x + Math.cos(a) * r, z + Math.sin(a) * r, [0xf2f0ff, 0xc9a0e8, 0xf0c040, 0xf28a8a][i % 4])); } }

// ---------- the stall grows with your sales ----------
const stallParts = [];
function buildStall(tier) {
  const g = new THREE.Group();
  if (tier >= 1) for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.4), toon({ color: 0xb07a46 })); c.position.set(1.5 + (k % 2) * 0.6, 0.175 + (k === 2 ? 0.35 : 0), -0.2 + (k === 2 ? 0.1 : 0)); c.castShadow = true; g.add(c);
    for (let j = 0; j < 5; j++) { const tr = new THREE.Mesh(tGeos[j % VARIANTS], tMat); tr.scale.setScalar(0.06); tr.position.set(c.position.x - 0.15 + (j % 3) * 0.15, c.position.y + 0.2, c.position.z - 0.08 + Math.floor(j / 3) * 0.16); g.add(tr); } }
  if (tier >= 2) { const pts = [], cols = [0xd9503a, 0xf0c040, 0x5a8ad0, 0xf0f0e0];
    for (let k = 0; k < 9; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 3), toon({ color: cols[k % 4] })); f.rotation.z = Math.PI; f.position.set(-1.1 + k * 0.27, 2.0 - Math.sin((k / 8) * Math.PI) * 0.15, 0.82); g.add(f); }
    for (const sx of [-1.1, 1.1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc860, toneMapped: false })); l.position.set(sx, 1.85, 0.8); g.add(l);
      const pl = new THREE.PointLight(0xffb050, 2.5, 5, 1.5); pl.position.copy(l.position); g.add(pl); } }
  if (tier >= 3) { for (let k = 0; k < 7; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 1.9), toon({ color: k % 2 ? 0xf3ead8 : 0x2f7a4a })); st.position.set(-1.2 + k * 0.4, 2.35, 0.05); st.rotation.x = -0.12; g.add(st); }
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.8), toon({ color: 0x9a6a3e })); t2.position.set(-1.8, 0.4, 0); t2.castShadow = true; g.add(t2); }
  return g; }
let shownTier = -1;
function showStall(tier, announce) { if (tier === shownTier) return; for (const p of stallParts) cartGroup.remove(p); stallParts.length = 0;
  const g = buildStall(tier); cartGroup.add(g); stallParts.push(g); shownTier = tier;
  if (announce) { toast(`Your ${S.STALL[tier - 1]?.name.toLowerCase() || 'cart'} became a ${S.STALL[tier].name.toLowerCase()}! Truffles sell for +${Math.round((S.STALL[tier].mult - 1) * 100)}%`); sfx.cleared(); } }

// ---------- game state, save ----------
const SAVE_KEY = 'truffle-wood-v1';
if (location.search.includes('reset')) { localStorage.removeItem(SAVE_KEY); history.replaceState(null, '', location.pathname); }
const G = Object.assign(S.createGame(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'));
G.levels = Object.assign(S.createGame().levels, G.levels);
const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify(G));
setInterval(save, 10000); addEventListener('beforeunload', save);
T.forEach(t => { t.kind = S.rollKind(G); drawTruffle(t); });
G.treeHarvest ||= spots.map(() => 0); G.picked ||= [];
for (const n of G.picked) { const t = T[n]; if (t) { t.alive = false; drawTruffle(t); drawHole(t, true); } }
G.treeHarvest.forEach((n, k) => DECOR_AT.forEach((at, lv) => { if (n >= at) decorate(k, lv + 1, false); }));

// ---------- sound (WebAudio, tiny synth) ----------
let ac = null; const audio = () => (ac ||= new AudioContext());
function blip(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) { const a = audio(), t = a.currentTime + delay, o2 = a.createOscillator(), g = a.createGain();
  o2.type = type; o2.frequency.setValueAtTime(f0, t); o2.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o2.connect(g).connect(a.destination); o2.start(t); o2.stop(t + dur); }
let noiseBuf = null;
function noise(a) { return noiseBuf ||= (() => { const b = a.createBuffer(1, a.sampleRate * 0.35, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })(); }
// footsteps by ground type: grass = soft swish, leaves = crunchy crackle, path = muffled earthy thud
function step(kind) { const a = audio(), t = a.currentTime, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = noise(a); src.playbackRate.value = 0.8 + Math.random() * 0.4;
  if (kind === 'leaves') { f.type = 'bandpass'; f.frequency.value = 2600 + Math.random() * 1500; f.Q.value = 0.7;
    g.gain.setValueAtTime(0, t); for (let k = 0; k < 5; k++) { const tk = t + k * 0.025 + Math.random() * 0.015; g.gain.setValueAtTime(0.06 * Math.random() + 0.02, tk); g.gain.exponentialRampToValueAtTime(0.002, tk + 0.03); } }
  else if (kind === 'path') { f.type = 'lowpass'; f.frequency.value = 380 + Math.random() * 120; g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); }
  else { f.type = 'bandpass'; f.frequency.value = 1700 + Math.random() * 900; f.Q.value = 0.5; g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.07); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); }
  src.connect(f).connect(g).connect(a.destination); src.start(t); src.stop(t + 0.35); }
const sfx = { cleared: () => [523, 659, 784, 1047].forEach((f, i) => blip(f, f * 1.01, 0.22, 'triangle', 0.06, i * 0.08)),
  sniff: () => { for (let k = 0; k < 3; k++) { const a = audio(), t = a.currentTime + k * 0.12, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); src.buffer = noise(a); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); src.connect(f).connect(g).connect(a.destination); src.start(t); src.stop(t + 0.12); } },
  pick: () => { blip(380, 720, 0.09, 'sine', 0.13); blip(120, 60, 0.12, 'triangle', 0.08); },
  special: () => [0, 0.08, 0.16].forEach((d, i) => blip(880 * (1 + i * 0.25), 1320 * (1 + i * 0.25), 0.18, 'sine', 0.08, d)),
  coin: () => { blip(988, 988, 0.08, 'square', 0.04); blip(1319, 1319, 0.2, 'square', 0.04, 0.08); },
  nope: () => blip(220, 160, 0.15, 'triangle', 0.08), buy: () => [523, 659, 784].forEach((f, i) => blip(f, f, 0.12, 'triangle', 0.08, i * 0.07)) };

// ---------- HUD ----------
const $ = id => document.getElementById(id);
function hud() { $('coins').textContent = G.coins; $('basket').textContent = `${G.basket.length} / ${S.stat(G, 'basket')}`; }
let toastT = 0; function toast(msg) { $('toast').textContent = msg; $('toast').style.opacity = 1; toastT = 2.5; }
function renderShop() {
  $('shop-list').innerHTML = Object.entries(S.UPGRADES).map(([k, u]) => { const m = S.maxed(G, k), c = S.costOf(G, k);
    return `<button data-k="${k}" ${m || G.coins < c ? 'disabled' : ''}><b>${u.name}</b>${u.max > 1 ? ` <i>lvl ${S.level(G, k)}</i>` : ''}<span>${u.desc}</span><em>${m ? 'Owned' : c + ' coins'}</em></button>`; }).join('');
}
$('shop-list').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (S.buy(G, b.dataset.k)) { sfx.buy(); save(); renderShop(); hud(); } });
const openShop = on => { $('shop').style.display = on ? 'block' : 'none'; if (on) { renderShop(); document.exitPointerLock(); } };

// ---------- controls: pointer lock look, WASD, click to pick, E sell, B shop, F truffle sense ----------
const player = new THREE.Vector3(0, 0, 8); let yaw = 0, pitch = 0.05; const keys = {}; let mouseDown = false, pickCD = 0, sniffAt = -99, sniffCD = 0; const vy = { y: 0, v: 0 };
addEventListener('keydown', e => { keys[e.code] = true;
  if (e.code === 'KeyB') openShop($('shop').style.display !== 'block');
  if (e.code === 'Escape') openShop(false);
  if (e.code === 'KeyF') { if (!S.stat(G, 'vision')) toast('Buy "Truffle sense" in the shop (B) to sniff out truffles');
    else if (sniffCD > 0) toast(`Your nose needs ${Math.ceil(sniffCD)} s to recover`);
    else { sniffAt = clock.elapsedTime; sniffCD = S.sniff(S.level(G, 'vision')).cooldown; sfx.sniff(); } }
  if (e.code === 'Space' && vy.y <= 0) vy.v = 5.2;
  if (e.code === 'KeyE') trySell(); });
addEventListener('keyup', e => keys[e.code] = false);
renderer.domElement.addEventListener('mousedown', e => { audio(); if (document.pointerLockElement !== renderer.domElement) { renderer.domElement.requestPointerLock(); return; } if (e.button === 0) { mouseDown = true; tryPick(true); } });
addEventListener('mouseup', () => mouseDown = false);
$('start').addEventListener('click', () => { audio(); renderer.domElement.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => { $('start').style.display = document.pointerLockElement ? 'none' : ($('shop').style.display === 'block' ? 'none' : 'flex'); });
addEventListener('mousemove', e => { if (document.pointerLockElement !== renderer.domElement) return; yaw -= e.movementX * 0.0024; pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0024, -1.35, 1.35); });

// aim: the truffle closest to the view ray, within reach
const REACH = 3.2, ray = new THREE.Vector3(), tmp = new THREE.Vector3(); let aimed = null;
const marker = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false })); marker.rotation.x = Math.PI / 2; marker.visible = false; scene.add(marker);
function findAim() {
  cam.getWorldDirection(ray); let best = null, bestAlong = 1e9;
  for (const t of T) { if (!t.alive) continue; tmp.set(t.x - cam.position.x, t.s * 0.45 - cam.position.y, t.z - cam.position.z);
    const along = tmp.dot(ray); if (along <= 0 || along > REACH) continue; const perp = tmp.addScaledVector(ray, -along).length();
    if (perp < 0.16 + along * 0.025 && along < bestAlong) { best = t; bestAlong = along; } }
  return best;
}
const sniffRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), new THREE.MeshBasicMaterial({ color: 0xffd21f, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
sniffRing.rotation.x = -Math.PI / 2; scene.add(sniffRing);
const flying = [];
function tryPick(click) {
  if (!aimed) return; if (S.room(G) <= 0) { if (click) { sfx.nope(); toast('Basket full: sell at the cart (E)'); } return; }
  const t = aimed; S.pick(G, t.kind); t.alive = false; G.picked.push(t.n); drawTruffle(t); drawHole(t, true);
  if (t.tree >= 0) { const n = ++G.treeHarvest[t.tree], lv = DECOR_AT.indexOf(n);
    if (lv >= 0) { decorate(t.tree, lv + 1, true); sfx.cleared(); toast(lv ? 'Wildflowers bloom where you harvested' : 'Mushrooms sprouted where you harvested'); } }
  const f = new THREE.Mesh(tGeos[t.v], t.kind === 'white' ? new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, color: 0xffffff, emissive: 0x6a5a30 }) : tMat);
  f.position.set(t.x, t.s * 0.45, t.z); f.scale.setScalar(t.s); f.rotation.copy(t.rot); scene.add(f); flying.push({ m: f, t: 0 });
  if (t.kind === 'white') { sfx.special(); toast('A white truffle! Worth ' + S.TRUFFLES.white.coins + ' coins'); } else sfx.pick();
  pickCD = S.stat(G, 'speed'); hud();
}
function trySell() {
  if (player.distanceTo(CART) > 3.6) { if (G.basket.length) toast('Walk to the cart to sell'); return; }
  if (!G.basket.length) { toast('Your basket is empty'); return; }
  const before = S.stallTier(G), n = G.basket.length, v = S.sell(G); sfx.coin(); setTimeout(() => showStall(S.stallTier(G), S.stallTier(G) > before), 900); toast(`Sold ${n} truffle${n > 1 ? 's' : ''} for ${v} coin${v > 1 ? 's' : ''}`); hud(); save();
}
hud(); showStall(S.stallTier(G), false);

// ---------- post: god rays, soft bloom, vignette, ACES ----------
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
composer.addPass(new RenderPass(scene, cam));
const rays = new GodRaysEffect(cam, sunDisc, { density: 0.95, decay: 0.92, weight: 0.35, exposure: 0.3, samples: 60, clampMax: 1, blur: true });
composer.addPass(new EffectPass(cam, rays, new BloomEffect({ luminanceThreshold: 0.9, intensity: 0.45, mipmapBlur: true }), new VignetteEffect({ darkness: 0.45 }),
  new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new SMAAEffect()));

addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); });
const clock = new THREE.Clock(), fwd = new THREE.Vector3(), side = new THREE.Vector3();
let stepT = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); side.set(-fwd.z, 0, fwd.x);
  const mv = new THREE.Vector3().addScaledVector(fwd, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)).addScaledVector(side, (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0));
  const speed = mv.lengthSq() ? 4.5 : 0; if (speed) { player.addScaledVector(mv.normalize(), speed * dt); if ((stepT -= dt) <= 0 && ac && vy.y <= 0) { step(onPath(player.x, player.z) ? 'path' : underTree(player.x, player.z) ? 'leaves' : 'grass'); stepT = 0.42; } }
  const r = Math.hypot(player.x, player.z); if (r > BOUND) player.multiplyScalar(BOUND / r);
  for (const tr of trees) { const dx = player.x - tr.position.x, dz = player.z - tr.position.z, d = Math.hypot(dx, dz), rr = tr.scale.x * tr.userData.trunkR + 0.3;
    if (d < rr && d > 0) { player.x = tr.position.x + dx / d * rr; player.z = tr.position.z + dz / d * rr; } }
  vy.v -= 16 * dt; vy.y = Math.max(0, vy.y + vy.v * dt); if (vy.y === 0 && vy.v < 0) { if (vy.v < -3 && ac) step('grass'); vy.v = 0; }
  if (player.distanceTo(CART) < 1.6) player.add(tmp.copy(player).sub(CART).setY(0).setLength(1.6 - player.distanceTo(CART)));
  cam.position.set(player.x, 1.6 + vy.y + (speed && !vy.y ? Math.sin(t * 9) * 0.03 : 0), player.z); cam.rotation.set(pitch, yaw, 0, 'YXZ');
  sun.position.copy(player).addScaledVector(SUN_DIR, 60); sun.target.position.copy(player);
  sky.position.copy(cam.position); sunDisc.position.copy(cam.position).addScaledVector(SUN_DIR, 180);
  cam.updateMatrixWorld(); shared.uTime.value = t; for (const v of treeVariants) v.update(t); for (const v of bushVariants) v.update(t); shared.uSunView.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse);
  // picking
  aimed = findAim(); marker.visible = !!aimed; if (aimed) marker.position.set(aimed.x, 0.02, aimed.z);
  $('prompt').textContent = aimed ? (S.room(G) > 0 ? (S.stat(G, 'hold') ? 'Click or hold to pick' : 'Click to pick') : 'Basket full') : (player.distanceTo(CART) < 3.6 && G.basket.length ? 'E: sell ' + G.basket.length + ' truffles (' + S.basketValue(G) + ' coins)' : '');
  pickCD -= dt; if (mouseDown && S.stat(G, 'hold') && pickCD <= 0) tryPick(false);
  for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.t += dt * 4; const k = Math.min(f.t, 1);
    f.m.position.lerp(tmp.copy(cam.position).addScaledVector(ray, 0.4).add(new THREE.Vector3(0, -0.35, 0)), k * 0.35); f.m.position.y += Math.sin(k * Math.PI) * 0.05; f.m.scale.multiplyScalar(1 - dt * 3);
    if (f.t >= 1) { scene.remove(f.m); flying.splice(i, 1); } }
  for (let i = growing.length - 1; i >= 0; i--) { const m = growing[i], k = Math.min(m.userData.target, m.scale.x + dt * 1.5 * m.userData.target); m.scale.setScalar(k); if (k >= m.userData.target) growing.splice(i, 1); }
  // sniff pulse: ring expands from you, truffles inside light up, then fade
  sniffCD = Math.max(0, sniffCD - dt);
  { const sp = S.sniff(S.level(G, 'vision')), age = t - sniffAt, R = sp.radius * Math.min(1, age / 0.8), on = age < sp.glow + 0.8;
    sniffRing.visible = age < 1.2; sniffRing.position.set(player.x, 0.05, player.z); sniffRing.scale.setScalar(Math.max(R, 0.01)); sniffRing.material.opacity = 0.7 * (1 - age / 1.2);
    glowMat.opacity = 0.9 * Math.min(1, Math.max(0, (sp.glow + 0.8 - age) / 0.8));
    for (const g of tGlow) g.visible = on;
    if (on) { for (const tr of T) { const inside = tr.alive && (tr.x - player.x) ** 2 + (tr.z - player.z) ** 2 < R * R;
        o.position.set(tr.x, tr.s * 0.45, tr.z); o.rotation.copy(tr.rot); o.scale.setScalar(inside ? tr.s * 1.12 : 0); o.updateMatrix(); tGlow[tr.v].setMatrixAt(tr.i, o.matrix); }
      for (const g of tGlow) g.instanceMatrix.needsUpdate = true; } }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0;
  updateLeaves(dt, t, player, speed);
  composer.render(dt);
});
window.__truffles = { scene, cam, player, look: (y, p) => { yaw = y; pitch = p; }, keys, G, S, T, pick: () => tryPick(true), pickT: tr => { aimed = tr; tryPick(true); }, sell: trySell, sniff: () => { sniffAt = clock.elapsedTime; }, save };
