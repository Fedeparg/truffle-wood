// Cookie Planet: first playable. One meadow, one oven, hand pulling, pocket,
// three upgrades and a picker robot. Every loose cookie is a Rapier body.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import * as S from './sim.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

await RAPIER.init();

// ---------- look: soft 2-tone cel shading, thin outlines ----------
const ramp = (() => {
  const d = [110, 110, 110, 125, 235, 255, 255, 255];
  const t = new THREE.DataTexture(new Uint8Array(d.flatMap((v) => [v, v, v, 255])), d.length, 1);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
const mats = new Map();
const toon = (color, extra = {}) => {
  const k = color + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra }));
  return mats.get(k);
};
const ink = new THREE.MeshBasicMaterial({ color: 0x2e1d14, side: THREE.BackSide });
function outline(mesh, s = 1.04) {
  const o = new THREE.Mesh(mesh.geometry, ink); o.scale.setScalar(s); o.userData.ink = true; mesh.add(o); return mesh;
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const SKY_TOP = new THREE.Color(0x7fb6e0), SKY_LOW = new THREE.Color(0xf7dcb6);
scene.fog = new THREE.Fog(SKY_LOW, 35, 110);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 300);
{ // sky dome
  const g = new THREE.SphereGeometry(200, 24, 12);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: SKY_TOP }, low: { value: SKY_LOW } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 low; varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.6+0.1,0.,1.); gl_FragColor = vec4(mix(low, top, h),1.); }' });
  scene.add(new THREE.Mesh(g, m));
}
scene.add(new THREE.HemisphereLight(0xfff1dc, 0x8a6a4a, 1.3));
const sun = new THREE.DirectionalLight(0xfff0d0, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

// ---------- physics ----------
const world = new RAPIER.World({ x: 0, y: -14, z: 0 });
world.createCollider(RAPIER.ColliderDesc.cuboid(80, 0.5, 80).setTranslation(0, -0.5, 0).setFriction(1));

// ---------- world: dough meadow ringed by chocolate mountains ----------
const LIMIT = 40;
{
  const g = new THREE.CircleGeometry(80, 96); g.rotateX(-Math.PI / 2);
  const col = [], pos = g.attributes.position, c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = Math.sin(x * 0.21) * Math.cos(z * 0.17) + Math.sin((x + z) * 0.07) * 0.6;
    c.set(0x8a5638).lerp(new THREE.Color(0x6a3f28), 0.35 + n * 0.25);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const ground = new THREE.Mesh(g, toon(0xffffff, { vertexColors: true }));
  ground.receiveShadow = true; scene.add(ground);
  // sprinkles on the ground
  const sg = new THREE.CapsuleGeometry(0.03, 0.12, 2, 6);
  const sprinkleColors = [0xf06a8a, 0x6ac0f0, 0xf7d046, 0x8ee07a, 0xffffff];
  for (const sc of sprinkleColors) {
    const im = new THREE.InstancedMesh(sg, toon(sc), 120), o = new THREE.Object3D();
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * 6.28, r = 3 + Math.random() * 36;
      o.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r); o.rotation.set(Math.PI / 2, 0, Math.random() * 6.28); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    scene.add(im);
  }
  // mountains: chocolate cones with frosting caps
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + Math.random() * 0.1, r = 50 + Math.random() * 8, h = 14 + Math.random() * 14, w = 9 + Math.random() * 5;
    const m = outline(new THREE.Mesh(new THREE.ConeGeometry(w, h, 9), toon(i % 3 ? 0x5b3523 : 0x6d4029)), 1.015);
    m.position.set(Math.cos(a) * r, h / 2 - 0.5, Math.sin(a) * r); m.castShadow = true; scene.add(m);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.36, h * 0.36, 9), toon(0xfff4ea));
    cap.position.copy(m.position).setY(h - 0.5 - h * 0.18 + 0.05); scene.add(cap);
  }
  // vegetation: cotton-candy trees (pale pink puffs on pretzel trunks), lollipop flowers, liquorice grass
  const puffMat = toon(0xf7c6d6), puffMat2 = toon(0xfbe0ea), trunkMat = toon(0x9a5a2e);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * 6.28, r = 19 + Math.random() * 20, h = 2.2 + Math.random() * 1.6;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - 7, z - 8) < 5) continue; // keep the oven clear
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.random() * 6.28;
    const trunk = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, h, 8), trunkMat), 1.08); trunk.position.y = h / 2; trunk.rotation.z = (Math.random() - 0.5) * 0.2;
    trunk.castShadow = true; g.add(trunk);
    for (let k = 0; k < 4 + Math.floor(Math.random() * 3); k++) {
      const s = 0.8 + Math.random() * 0.7;
      const p = outline(new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), k % 2 ? puffMat : puffMat2), 1.03);
      p.position.set((Math.random() - 0.5) * 1.6, h + (Math.random() - 0.2) * 1.0, (Math.random() - 0.5) * 1.6); p.castShadow = true; g.add(p);
    }
    scene.add(g);
    world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, 0.25).setTranslation(x, h / 2, z));
  }
  const lolliColors = [0xf06a8a, 0x8ee07a, 0xf7d046, 0x6ac0f0, 0xc98ef0];
  const stickGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.6, 5), headGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16);
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * 6.28, r = 17 + Math.random() * 22;
    const g = new THREE.Group(); g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    const st = new THREE.Mesh(stickGeo, toon(0xffffff)); st.position.y = 0.3;
    const hd = outline(new THREE.Mesh(headGeo, toon(lolliColors[i % 5])), 1.1); hd.position.y = 0.62; hd.rotation.x = Math.PI / 2; hd.rotation.z = Math.random();
    g.rotation.y = Math.random() * 6.28; g.add(st, hd); scene.add(g);
  }
  { // liquorice grass tufts
    const bg = new THREE.ConeGeometry(0.04, 0.45, 4); bg.translate(0, 0.22, 0);
    const im = new THREE.InstancedMesh(bg, toon(0x2a1a22), 900), o = new THREE.Object3D();
    for (let i = 0; i < 900; i++) {
      const a = Math.random() * 6.28, r = 16.5 + Math.random() * 24;
      o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); o.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 6, (Math.random() - 0.5) * 0.5); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    scene.add(im);
  }
  // a few chocolate rocks to give the meadow shape (with colliders)
  for (let i = 0; i < 9; i++) {
    const a = Math.random() * 6.28, r = 20 + Math.random() * 14, s = 0.8 + Math.random() * 1.6;
    const m = outline(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), toon(0x4a2a1c)));
    m.position.set(Math.cos(a) * r, s * 0.5, Math.sin(a) * r); m.castShadow = m.receiveShadow = true; scene.add(m);
    world.createCollider(RAPIER.ColliderDesc.ball(s * 0.9).setTranslation(m.position.x, m.position.y, m.position.z));
  }
}

// ---------- oven ----------
const OVEN = new THREE.Vector3(7, 0, 8);
const ovenMouth = new THREE.Vector3();
{
  const g = new THREE.Group(); g.position.copy(OVEN); g.rotation.y = -0.6; scene.add(g);
  const base = outline(new THREE.Mesh(new THREE.BoxGeometry(3, 1.1, 2.6), toon(0xb5523b)), 1.02); base.position.y = 0.55;
  const dome = outline(new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xc8664a)), 1.02); dome.position.y = 1.1;
  const chimney = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.4, 10), toon(0x8c3d2c))); chimney.position.set(0.6, 2.6, -0.4);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
  mouth.position.set(0, 1.1, 1.31);
  const glow = new THREE.PointLight(0xff9a40, 6, 7); glow.position.set(0, 1.4, 1.9);
  for (const m of [base, dome, chimney]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  g.add(mouth, glow);
  const sign = document.createElement('canvas'); sign.width = 256; sign.height = 64;
  const cx = sign.getContext('2d'); cx.fillStyle = '#fff4e4'; cx.fillRect(0, 0, 256, 64); cx.fillStyle = '#3d2616'; cx.font = 'bold 34px system-ui'; cx.textAlign = 'center'; cx.fillText('OVEN', 128, 45);
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.33), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sign) }));
  sm.position.set(0, 0.6, 1.32); g.add(sm);
  g.updateMatrixWorld(); mouth.getWorldPosition(ovenMouth);
  const q = new THREE.Quaternion().setFromEuler(g.rotation);
  world.createCollider(RAPIER.ColliderDesc.cuboid(1.5, 1.2, 1.3).setTranslation(OVEN.x, 1.2, OVEN.z).setRotation(q));
}

// ---------- cookies ----------
const COOKIE_R = 0.3, COOKIE_H = 0.09;
const cookieGeo = new THREE.CylinderGeometry(COOKIE_R, COOKIE_R * 0.96, COOKIE_H, 22);
const chipGeo = new THREE.SphereGeometry(0.045, 6, 4);
const colored = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const chipCookieGeo = (() => {
  const parts = [colored(cookieGeo.clone().toNonIndexed(), 0xffffff)];
  for (let side of [1, -1]) for (let i = 0; i < 6; i++) {
    const a = i * 1.1 + side, r = 0.07 + (i % 3) * 0.07, c = chipGeo.clone().toNonIndexed();
    c.scale(1, 0.6, 1); c.translate(Math.cos(a) * r, side * COOKIE_H / 2, Math.sin(a) * r); parts.push(colored(c, 0x3a2216));
  }
  for (const p of parts) { p.deleteAttribute('uv'); }
  return mergeGeometries(parts);
})();
function cookieMesh(type) {
  const m = type === 'chip' ? new THREE.Mesh(chipCookieGeo, toon(S.COOKIES.chip.color, { vertexColors: true }))
    : new THREE.Mesh(cookieGeo, toon(S.COOKIES[type].color, type === 'golden' ? { emissive: 0x6a4a00 } : {}));
  m.castShadow = true;
  const o = new THREE.Mesh(cookieGeo, ink); o.scale.setScalar(1.06); m.add(o);
  return m;
}

// Buried cookies: one instanced mesh per type, stuck upright-ish in the dough.
const FIELD = { x: 0, z: -6, r: 15 };
const params = new URLSearchParams(location.search);
const SAVE_KEY = 'cookie-planet-v1';
if (params.has('reset')) { localStorage.removeItem(SAVE_KEY); history.replaceState(null, '', location.pathname); }
const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
const G = saved?.g ? Object.assign(S.createGame(), saved.g) : S.createGame();

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const buried = [];
for (let gx = -FIELD.r; gx <= FIELD.r; gx += 1.05) for (let gz = -FIELD.r; gz <= FIELD.r; gz += 1.05) {
  const x = gx + (rnd() - 0.5) * 0.6, z = gz + (rnd() - 0.5) * 0.6;
  if (Math.hypot(x, z) > FIELD.r) { rnd(); rnd(); rnd(); continue; }
  buried.push({ type: S.fieldCookie(rnd()), x: FIELD.x + x, z: FIELD.z + z, ry: rnd() * 6.28, tilt: 1.15 + rnd() * 0.3, alive: true });
}
if (saved?.alive) saved.alive.split('').forEach((c, i) => { if (buried[i]) buried[i].alive = c === '1'; });
const inst = {};
for (const type of Object.keys(S.COOKIES)) {
  const list = buried.filter((b) => b.type === type);
  if (!list.length) continue;
  const im = type === 'chip' ? new THREE.InstancedMesh(chipCookieGeo, toon(S.COOKIES.chip.color, { vertexColors: true }), list.length) : new THREE.InstancedMesh(cookieGeo, toon(S.COOKIES[type].color, type === 'golden' ? { emissive: 0x6a4a00 } : {}), list.length);
  im.castShadow = true;
  const hull = new THREE.InstancedMesh(cookieGeo, ink, list.length);
  list.forEach((b, i) => { b.im = im; b.hull = hull; b.i = i; });
  scene.add(im, hull); inst[type] = im;
}
const tmp = new THREE.Object3D();
function placeBuried(b, wiggle = 0) {
  const s = b.alive ? 1 : 0;
  tmp.position.set(b.x, 0.12, b.z); tmp.rotation.set(b.tilt + wiggle, b.ry, 0, 'YXZ'); tmp.scale.setScalar(s); tmp.updateMatrix();
  b.im.setMatrixAt(b.i, tmp.matrix);
  tmp.scale.setScalar(s * 1.07); tmp.updateMatrix(); b.hull.setMatrixAt(b.i, tmp.matrix);
  b.im.instanceMatrix.needsUpdate = b.hull.instanceMatrix.needsUpdate = true;
}
buried.forEach((b) => placeBuried(b));

// Loose cookies: dynamic bodies.
const loose = [];
function spawnLoose(type, pos, vel) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z)
    .setLinvel(vel.x, vel.y, vel.z).setAngvel({ x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 8, z: (Math.random() - 0.5) * 14 })
    .setCcdEnabled(true).setLinearDamping(0.1).setAngularDamping(0.4));
  world.createCollider(RAPIER.ColliderDesc.cylinder(COOKIE_H / 2, COOKIE_R).setRestitution(0.25).setFriction(0.9).setDensity(1.2), body);
  const mesh = cookieMesh(type); scene.add(mesh);
  const c = { type, body, mesh, claimed: null }; loose.push(c); return c;
}
function removeLoose(c) {
  world.removeRigidBody(c.body); scene.remove(c.mesh);
  const i = loose.indexOf(c); if (i >= 0) loose.splice(i, 1);
}

// ---------- player (Rapier kinematic character controller) ----------
const EYE = 1.55;
const pBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 12));
const pCol = world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.35), pBody);
const kcc = world.createCharacterController(0.02);
kcc.enableAutostep(0.4, 0.2, true); kcc.enableSnapToGround(0.3); kcc.setApplyImpulsesToDynamicBodies(true); kcc.setCharacterMass(60);
let yaw = 0, pitch = -0.15, vy = 0, grounded = false;
const keys = new Set();

// ---------- robots ----------
const robots = [];
const ROBOT_PULL_S = 2.5; // robots pull buried cookies slower than your hands
function makeRobot() {
  const g = new THREE.Group();
  const body = outline(new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.3, 6, 14), toon(0x9fd6c8)), 1.05); body.position.y = 0.55;
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: 0x2e1d14 })); eye.position.set(0, 0.68, 0.29);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); shine.position.set(0.04, 0.72, 0.38);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3), toon(0x2e1d14)); ant.position.y = 1.05;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a7a })); bulb.position.y = 1.22;
  const basket = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.18, 12, 1, true), toon(0xc49a5a, { side: THREE.DoubleSide })), 1.04); basket.position.set(0, 0.62, -0.32);
  body.castShadow = true; g.add(body, eye, shine, ant, bulb, basket);
  g.position.set(OVEN.x - 2 + Math.random() * 2, 0, OVEN.z + 2); scene.add(g);
  return { g, carry: [], target: null, dig: null, digT: 0, think: 0, cap: 4, speed: 3.2, bob: Math.random() * 6 };
}
function syncRobots() { while (robots.length < S.stat(G, 'picker')) robots.push(makeRobot()); }
syncRobots();

// ---------- HUD, sound, juice ----------
const $ = (id) => document.getElementById(id);
let actx;
function beep(f0, f1, dur, type = 'sine', vol = 0.12) {
  try {
    actx ||= new AudioContext();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch { /* no audio */ }
}
const sfx = { pop: () => beep(300, 900, 0.12), pick: () => beep(700, 1100, 0.07, 'triangle', 0.08), coin: () => { beep(988, 988, 0.08, 'square', 0.05); setTimeout(() => beep(1319, 1319, 0.12, 'square', 0.05), 70); }, nope: () => beep(200, 140, 0.15, 'sawtooth', 0.05) };
function pop(text, world3, color = '#fff') {
  const v = world3.clone().project(camera); if (v.z > 1) return;
  const el = document.createElement('div'); el.className = 'pop'; el.textContent = text; el.style.color = color;
  el.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; el.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px';
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = 'translateY(-60px)'; el.style.opacity = '0'; });
  setTimeout(() => el.remove(), 950);
}
let toastT = 0;
function toast(t) { $('toast').textContent = t; $('toast').style.display = 'block'; toastT = 2.5; }

function renderShop() {
  $('shop-list').innerHTML = '';
  for (const id of Object.keys(S.UPGRADES)) {
    const u = S.UPGRADES[id], d = document.createElement('div'); d.className = 'up';
    const now = id === 'pull' ? S.stat(G, id).toFixed(2) + ' s' : S.stat(G, id);
    d.innerHTML = `<b>${u.name} <small>(${now})</small></b><small>${u.desc}</small>`;
    const b = document.createElement('button');
    b.textContent = S.maxed(G, id) ? 'Max' : `${S.costOf(G, id)} 🪙`; b.disabled = !S.canBuy(G, id);
    b.onclick = () => { if (S.buy(G, id)) { sfx.coin(); syncRobots(); renderShop(); } };
    d.appendChild(b); $('shop-list').appendChild(d);
  }
}
const shopOpen = () => $('shop').style.display === 'block';
function toggleShop() {
  const open = !shopOpen(); $('shop').style.display = open ? 'block' : 'none';
  if (open) { renderShop(); document.exitPointerLock?.(); } else renderer.domElement.requestPointerLock?.();
}

// ---------- input ----------
const locked = () => document.pointerLockElement === renderer.domElement;
$('start').onclick = () => { renderer.domElement.requestPointerLock(); $('start').style.display = 'none'; };
document.addEventListener('pointerlockchange', () => { if (!locked() && !shopOpen()) $('start').style.display = 'flex'; });
addEventListener('mousemove', (e) => {
  if (!locked()) return;
  yaw -= e.movementX * 0.0022; pitch = Math.max(-1.45, Math.min(1.45, pitch - e.movementY * 0.0022));
});
let mouseDown = false;
addEventListener('mousedown', (e) => {
  if (!locked()) return;
  if (e.button === 0) { mouseDown = true; tryPick(); }
  if (e.button === 2) throwOne();
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyB') toggleShop();
  if (e.code === 'KeyE') { if (!tryBake()) tryPick(); }
  if (e.code === 'Space' && grounded) vy = 6.2;
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- aiming ----------
const REACH = 3.4;
const eye = new THREE.Vector3(), dir = new THREE.Vector3();
function rayHit(p, radius) { // distance along the view ray, or Infinity
  const vx = p.x - eye.x, vy2 = p.y - eye.y, vz = p.z - eye.z;
  const t = vx * dir.x + vy2 * dir.y + vz * dir.z;
  if (t < 0 || t > REACH) return Infinity;
  const d2 = vx * vx + vy2 * vy2 + vz * vz - t * t;
  return d2 < radius * radius ? t : Infinity;
}
function aimed() {
  let best = null, bt = Infinity;
  for (const c of loose) { if (c.claimed) continue; const t = rayHit(c.body.translation(), 0.42); if (t < bt) { bt = t; best = { kind: 'loose', c }; } }
  for (const b of buried) { if (!b.alive || b.claimed) continue; const t = rayHit({ x: b.x, y: 0.15, z: b.z }, 0.45); if (t < bt) { bt = t; best = { kind: 'buried', b }; } }
  return best;
}
const nearOven = () => Math.hypot(eye.x - ovenMouth.x, eye.z - ovenMouth.z) < 3;

function tryPick() {
  const a = aimed(); if (!a || a.kind !== 'loose') return false;
  if (S.pocketRoom(G) <= 0) { sfx.nope(); toast('Pocket full! Take them to the oven (E there), or right-click to throw them in.'); return true; }
  const p = a.c.body.translation();
  const near = loose.filter((c) => !c.claimed).map((c) => ({ c, d: Math.hypot(c.body.translation().x - p.x, c.body.translation().y - p.y, c.body.translation().z - p.z) }))
    .filter((o) => o.d < 1.6).sort((x, y) => x.d - y.d).map((o) => o.c);
  const n = S.pickUp(G, near.map((c) => c.type));
  near.slice(0, n).forEach(removeLoose);
  sfx.pick(); pop(`+${n}`, new THREE.Vector3(p.x, p.y + 0.4, p.z));
  return true;
}
function tryBake() {
  if (!nearOven() || !G.pocket.length) return false;
  const n = G.pocket.length, v = S.bake(G, S.emptyPocket(G));
  sfx.coin(); pop(`+${v} 🪙  (${n} cookies)`, ovenMouth.clone().setY(2.4), '#ffe08a');
  return true;
}
function throwOne() {
  if (!G.pocket.length) return;
  const type = G.pocket.pop();
  spawnLoose(type, eye.clone().addScaledVector(dir, 0.7), dir.clone().multiplyScalar(10).add(new THREE.Vector3(0, 2, 0)));
  beep(500, 250, 0.1, 'triangle', 0.06);
}

// ---------- loop ----------
let pullT = 0, pullTarget = null, acc = 0, saveT = 0, last = performance.now();
const fwd = new THREE.Vector3(), right = new THREE.Vector3();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; G.time += dt;

  // movement
  fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(-fwd.z, 0, fwd.x);
  const mv = new THREE.Vector3();
  if (keys.has('KeyW')) mv.add(fwd); if (keys.has('KeyS')) mv.sub(fwd);
  if (keys.has('KeyD')) mv.add(right); if (keys.has('KeyA')) mv.sub(right);
  if (mv.lengthSq()) mv.normalize().multiplyScalar(5.2 * dt);
  vy = grounded && vy <= 0 ? -1 : vy - 18 * dt;
  mv.y = vy * dt;
  kcc.computeColliderMovement(pCol, mv);
  const m = kcc.computedMovement(), t = pBody.translation();
  let nx = t.x + m.x, nz = t.z + m.z; const rr = Math.hypot(nx, nz);
  if (rr > LIMIT) { nx *= LIMIT / rr; nz *= LIMIT / rr; }
  pBody.setNextKinematicTranslation({ x: nx, y: t.y + m.y, z: nz });
  grounded = kcc.computedGrounded();

  // physics
  acc += dt; while (acc >= 1 / 60) { world.step(); acc -= 1 / 60; }
  const pt = pBody.translation();
  camera.position.set(pt.x, pt.y - 0.85 + EYE, pt.z);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  eye.copy(camera.position); camera.getWorldDirection(dir);
  sun.position.set(pt.x + 18, 30, pt.z + 10); sun.target.position.set(pt.x, 0, pt.z);

  for (const c of loose) {
    const p = c.body.translation(), r = c.body.rotation();
    c.mesh.position.set(p.x, p.y, p.z); c.mesh.quaternion.set(r.x, r.y, r.z, r.w);
  }
  // anything that lands in the oven mouth gets baked
  for (const c of [...loose]) {
    const p = c.body.translation();
    if (Math.hypot(p.x - ovenMouth.x, p.y - ovenMouth.y, p.z - ovenMouth.z) < 0.85 || (Math.hypot(p.x - OVEN.x, p.z - OVEN.z) < 1.6 && p.y > 1.2)) {
      const v = S.bake(G, [c.type]); removeLoose(c); sfx.coin(); pop(`+${v}`, ovenMouth.clone().setY(2.2), '#ffe08a');
    }
    if (p.y < -5) removeLoose(c);
  }

  // pulling
  const a = locked() ? aimed() : null;
  let prompt = '';
  if (mouseDown && a?.kind === 'buried') {
    if (pullTarget !== a.b) { pullTarget = a.b; pullT = 0; }
    pullT += dt;
    const need = S.stat(G, 'pull');
    placeBuried(a.b, Math.sin(G.time * 50) * 0.12 * (pullT / need));
    $('pull').style.display = 'block'; $('pull').firstChild.style.width = Math.min(100, (pullT / need) * 100) + '%';
    if (pullT >= need) {
      const b = a.b; b.alive = false; placeBuried(b); G.stats.pulled++;
      spawnLoose(b.type, new THREE.Vector3(b.x, 0.35, b.z), { x: (Math.random() - 0.5) * 2, y: 4 + Math.random() * 2, z: (Math.random() - 0.5) * 2 });
      sfx.pop(); pullTarget = null; pullT = 0;
      if (b.type === 'golden') toast('A golden cookie! Worth 30 coins in the oven.');
    }
  } else {
    if (pullTarget) placeBuried(pullTarget); pullTarget = null; pullT = 0; $('pull').style.display = 'none';
  }
  if (a?.kind === 'buried' && !mouseDown) prompt = `Hold click: pull the ${S.COOKIES[a.b.type].name.toLowerCase()}`;
  if (a?.kind === 'loose') prompt = S.pocketRoom(G) > 0 ? `Click: pick up (${S.COOKIES[a.c.type].name}, ${S.COOKIES[a.c.type].coins} 🪙)` : 'Pocket full!';
  if (nearOven() && G.pocket.length) prompt = `E: bake ${G.pocket.length} cookies (+${S.valueOf(G.pocket)} 🪙)`;

  syncRobots();
  // robots: go for the nearest loose cookie; if there are none, pull the nearest buried one
  // themselves (slower than the player); bake when the basket is full or there's nothing left.
  for (const r of robots) {
    r.bob += dt * 8; r.think -= dt;
    const unclaimed = (c) => !c.claimed || c.claimed === r;
    const here = r.g.position;
    const dist = (x, z) => Math.hypot(x - here.x, z - here.z);
    const release = () => { if (r.target) r.target.claimed = null; if (r.dig) r.dig.claimed = null; r.target = r.dig = null; r.digT = 0; };
    if (r.target && !loose.includes(r.target)) r.target = null;
    if (r.dig && !r.dig.alive) { r.dig = null; r.digT = 0; }
    // re-think a few times a second so it always heads for the closest job
    if (r.carry.length < r.cap && r.think <= 0) {
      r.think = 0.4;
      let best = null, bd = Infinity;
      for (const c of loose) { if (!unclaimed(c)) continue; const p = c.body.translation(); if (p.y > 0.6) continue; const d = dist(p.x, p.z); if (d < bd) { bd = d; best = c; } }
      if (best && best !== r.target) { release(); r.target = best; best.claimed = r; }
      if (!best && !r.dig) {
        let bb = null, bbd = Infinity;
        for (const k of buried) { if (!k.alive || k.claimed) continue; const d = dist(k.x, k.z); if (d < bbd) { bbd = d; bb = k; } }
        if (bb) { release(); r.dig = bb; bb.claimed = r; r.digT = 0; }
      }
    }
    let goal = null;
    if (r.carry.length >= r.cap || (r.carry.length && !r.target && !r.dig)) goal = ovenMouth;
    else if (r.target) { const p = r.target.body.translation(); goal = { x: p.x, z: p.z }; }
    else if (r.dig) goal = { x: r.dig.x, z: r.dig.z };
    if (!goal) { r.g.position.y = Math.abs(Math.sin(r.bob * 0.3)) * 0.05; continue; }
    const dx = goal.x - here.x, dz = goal.z - here.z, d = Math.hypot(dx, dz);
    r.g.rotation.y = Math.atan2(dx, dz);
    const reach = goal === ovenMouth ? 1.8 : 0.5;
    if (d > reach) { const st = Math.min(d, r.speed * dt); here.x += (dx / d) * st; here.z += (dz / d) * st; here.y = Math.abs(Math.sin(r.bob)) * 0.08; }
    else if (goal === ovenMouth) { const v = S.bake(G, r.carry); r.carry = []; pop(`+${v}`, ovenMouth.clone().setY(2.2), '#bff5e6'); beep(880, 880, 0.06, 'square', 0.03); }
    else if (r.target) { r.carry.push(r.target.type); removeLoose(r.target); r.target = null; r.think = 0; }
    else if (r.dig) { // robot pulling: 2.5 s, wiggles the cookie, then it goes straight in the basket
      r.digT += dt; here.y = Math.abs(Math.sin(r.bob * 2)) * 0.12;
      placeBuried(r.dig, Math.sin(G.time * 40) * 0.1);
      if (r.digT >= ROBOT_PULL_S) { const k = r.dig; k.alive = false; k.claimed = null; placeBuried(k); G.stats.pulled++; r.carry.push(k.type); r.dig = null; r.digT = 0; r.think = 0; beep(400, 800, 0.08, 'sine', 0.04); }
    }
  }

  // HUD
  $('coins').textContent = G.coins; $('pocket').textContent = `${G.pocket.length}/${S.stat(G, 'pocket')}`;
  $('left').textContent = buried.filter((b) => b.alive).length;
  $('prompt').style.display = prompt ? 'block' : 'none'; $('prompt').textContent = prompt;
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.display = 'none';
  if (shopOpen() && Math.floor(G.time * 4) !== Math.floor((G.time - dt) * 4)) renderShop();

  saveT += dt; if (saveT > 30) { save(); saveT = 0; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function save() { localStorage.setItem(SAVE_KEY, JSON.stringify({ g: G, alive: buried.map((b) => (b.alive ? 1 : 0)).join('') })); }
addEventListener('visibilitychange', () => { if (document.hidden) save(); });
addEventListener('beforeunload', save);
requestAnimationFrame(frame);

// test hook for scripted checks (no gameplay effect)
window.__cookies = { G, S, buried, loose, robots, world, setLook: (y, p) => { yaw = y; pitch = p; }, teleport: (x, z) => pBody.setTranslation({ x, y: 1, z }, true), pullNow: (i) => { const b = buried[i]; b.alive = false; placeBuried(b); spawnLoose(b.type, new THREE.Vector3(b.x, 0.35, b.z), { x: 0, y: 4, z: 0 }); }, save };
