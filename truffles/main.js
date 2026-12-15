// Truffle Wood look test: walk around a small autumn grove at sunset.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, GodRaysEffect, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect } from 'postprocessing';
import { makeTruffleGeometry } from './truffle.js';
import { Tree } from '@dgreenheck/ez-tree';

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
      transformed.x += sin(uTime*1.6 + ip.x*0.35 + ip.z*0.25) * 0.09 * hh * hh;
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

const bladeGeo = (() => { const g = new THREE.BufferGeometry(), w = 0.05, h = 0.3;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, h * 0.5, 0, w * 0.6, h * 0.5, 0, 0, h, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(15).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const dark = new THREE.Color(0x56622a), mid = new THREE.Color(0x8f9a3e), tip = new THREE.Color(0xd8c86a);
  g.setAttribute('color', new THREE.Float32BufferAttribute([...dark.toArray(), ...dark.toArray(), ...mid.toArray(), ...mid.toArray(), ...tip.toArray()], 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); return g; })();
const GRASS = 170000;
const grass = new THREE.InstancedMesh(bladeGeo, toon({ vertexColors: true, side: THREE.DoubleSide }, { translucent: 0.9, sway: 0.32 }), GRASS);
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
  const box = new THREE.Box3().setFromObject(t); t.userData.h = box.max.y; return t; });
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

// ---------- truffles: small, half-buried, clustered under the trees ----------
const VARIANTS = 6, tMat = new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true });
const tGeos = Array.from({ length: VARIANTS }, (_, i) => (() => { const g = makeTruffleGeometry(i + 1, 5).toNonIndexed(); g.computeVertexNormals(); return g; })());
const truffleSpots = [];
for (const [x, z] of spots) for (let i = 0; i < 28; i++) { const a = Math.random() * 6.28, r = 0.7 + Math.pow(Math.random(), 0.8) * 3.2; truffleSpots.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
for (let i = 0; i < 14; i++) truffleSpots.push([(Math.random() - 0.5) * 3, 3 + Math.random() * 2.5]); // a few near the start so you see them up close
const per = Math.ceil(truffleSpots.length / VARIANTS);
const dirtMat = toon({ color: 0x4a3322 }), dirtGeo = new THREE.CircleGeometry(0.22, 14); dirtGeo.rotateX(-Math.PI / 2);
const dirt = new THREE.InstancedMesh(dirtGeo, dirtMat, truffleSpots.length); dirt.receiveShadow = true;
for (let v = 0; v < VARIANTS; v++) {
  const list = truffleSpots.slice(v * per, (v + 1) * per), im = new THREE.InstancedMesh(tGeos[v], tMat, list.length), imInk = new THREE.InstancedMesh(tGeos[v], ink, list.length);
  list.forEach(([x, z], i) => { const s = 0.08 * (0.85 + Math.random() * 0.35);
    o.position.set(x, s * 0.45, z); o.rotation.set(Math.random(), Math.random() * 6.28, Math.random()); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    o.scale.setScalar(s * 1.05); o.updateMatrix(); imInk.setMatrixAt(i, o.matrix);
    o.position.set(x, 0.004, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1 + Math.random() * 0.3); o.updateMatrix(); dirt.setMatrixAt(v * per + i, o.matrix); });
  im.castShadow = true; scene.add(im, imInk);
}
scene.add(dirt);
{ const cell = new Map(), key = (x, z) => `${Math.floor(x)},${Math.floor(z)}`;
  for (const [x, z] of truffleSpots) { const k = key(x, z); (cell.get(k) || cell.set(k, []).get(k)).push([x, z]); }
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < GRASS; i++) { grass.getMatrixAt(i, m); p.setFromMatrixPosition(m);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const [x, z] of cell.get(key(p.x + dx, p.z + dz)) || [])
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < 0.09) grass.setMatrixAt(i, zero); }
  grass.instanceMatrix.needsUpdate = true; }

// ---------- leaves: curled cards on the ground that kick up as you walk, plus some falling ----------
const curled = (() => { const g = new THREE.PlaneGeometry(0.16, 0.16, 4, 4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (x * x + y * y * 0.4) * 2.2); } g.computeVertexNormals(); g.rotateX(-Math.PI / 2); return g; })();
const leafMat = toon({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide }, { translucent: 1.6 });
const leafCols = [0xd9622b, 0xeaa43a, 0xc0441f, 0xd99a3c, 0x9a3a1e].map(c => new THREE.Color(c));
const NL = 2600, NF = 260, leaves = new THREE.InstancedMesh(curled, leafMat, NL + NF);
const L = Array.from({ length: NL + NF }, (_, i) => {
  const falling = i >= NL, a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (falling ? 14 : 22);
  leaves.setColorAt(i, leafCols[i % 5].clone().offsetHSL((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.12));
  return { falling, p: new THREE.Vector3(Math.cos(a) * r, falling ? Math.random() * 8 : 0.01, Math.sin(a) * r - (falling ? 6 : 4)), v: new THREE.Vector3(),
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

// ---------- walk: WASD + drag to look ----------
const player = new THREE.Vector3(0, 0, 8); let yaw = 0, pitch = 0.05; const keys = {};
addEventListener('keydown', e => keys[e.code] = true); addEventListener('keyup', e => keys[e.code] = false);
let drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
addEventListener('pointermove', e => { if (!drag) return; yaw -= e.movementX * 0.004; pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.004, -1.2, 1.2); });

// ---------- post: god rays, soft bloom, vignette, ACES ----------
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
composer.addPass(new RenderPass(scene, cam));
const rays = new GodRaysEffect(cam, sunDisc, { density: 0.95, decay: 0.92, weight: 0.35, exposure: 0.3, samples: 60, clampMax: 1, blur: true });
composer.addPass(new EffectPass(cam, rays, new BloomEffect({ luminanceThreshold: 0.9, intensity: 0.45, mipmapBlur: true }), new VignetteEffect({ darkness: 0.45 }),
  new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new SMAAEffect()));

addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); });
const clock = new THREE.Clock(), fwd = new THREE.Vector3(), side = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); side.set(-fwd.z, 0, fwd.x);
  const mv = new THREE.Vector3().addScaledVector(fwd, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)).addScaledVector(side, (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0));
  const speed = mv.lengthSq() ? 4.5 : 0; if (speed) player.addScaledVector(mv.normalize(), speed * dt);
  cam.position.set(player.x, 1.6 + (speed ? Math.sin(t * 9) * 0.03 : 0), player.z); cam.rotation.set(pitch, yaw, 0, 'YXZ');
  sun.position.copy(player).addScaledVector(SUN_DIR, 60); sun.target.position.copy(player);
  sky.position.copy(cam.position); sunDisc.position.copy(cam.position).addScaledVector(SUN_DIR, 180);
  cam.updateMatrixWorld(); shared.uTime.value = t; treeVariants[0].update(t); for (const v of treeVariants) v.update(t); shared.uSunView.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse);
  updateLeaves(dt, t, player, speed);
  composer.render(dt);
});
window.__truffles = { scene, cam, player, look: (y, p) => { yaw = y; pitch = p; }, keys };
