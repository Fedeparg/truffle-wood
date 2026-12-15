import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PALETTE, mat, countMeshes } from './palette.js';
import { makeGrandma, makeHelperGranny, GRANNY_VARIANTS, makeSheep, makeCat } from './characters.js';
import * as props from './props.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe6ef);
scene.fog = new THREE.Fog(0xcfe6ef, 60, 160);
scene.add(new THREE.HemisphereLight(0xfff3dc, 0x7a8f6a, 1.5));
const sun = new THREE.DirectionalLight(0xfff0d0, 2.2);
sun.position.set(20, 40, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 140 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat(0x9cc27a));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 400);
camera.position.set(0, 14, 34);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.maxPolarAngle = Math.PI * 0.49;

function label(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 48;
  const x = c.getContext('2d');
  x.font = 'bold 26px system-ui'; x.textAlign = 'center';
  x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(0, 0, 256, 48);
  x.fillStyle = '#3b3340'; x.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  s.scale.set(2.4, 0.45, 1);
  s.renderOrder = 10;
  return s;
}

const items = [];
const anims = [];
function place(name, obj, x, z, { ry = 0, labelY = 2.2, scale = 1 } = {}) {
  obj.position.set(x, obj.position.y, z);
  obj.rotation.y += ry;
  scene.add(obj);
  const l = label(name);
  l.position.set(x, 0.05, z + 0.0);
  l.position.y = 0.02;
  l.center.set(0.5, 1.3);
  l.position.z = z + 1.2 * scale;
  scene.add(l);
  items.push({ name, x, z, obj });
  return obj;
}

// Row 1: characters
let x = -20;
const row = (n, f, o) => { const obj = place(n, f(), x, 0, o); x += 2.6; return obj; };
const gr = row('Grandma', () => makeGrandma());
const gAsleep = row('Grandma (asleep)', () => makeGrandma({ awake: false }));
const sleepers = [];
for (const k of ['shepherd', 'spinner', 'knitter', 'porter']) {
  const a = row(`${GRANNY_VARIANTS[k].name} (${k})`, () => makeHelperGranny(k));
  anims.push((t) => { a.userData.armL.rotation.x = -0.75 + Math.sin(t * 2) * 0.1; });
  sleepers.push(row(`${GRANNY_VARIANTS[k].name} asleep`, () => makeHelperGranny(k, false)));
}
const sheepW = row('Sheep (wool)', makeSheep);
const sheepB = row('Sheep (sheared)', () => { const s = makeSheep(); s.userData.setSheared(true); return s; });
const cat = row('Cat', makeCat);
anims.push((t) => {
  cat.userData.tail.rotation.z = Math.sin(t * 3) * 0.4;
  cat.userData.tailTip.rotation.z = Math.sin(t * 3 - 1) * 0.5;
  gr.userData.head.rotation.y = Math.sin(t) * 0.3;
  [gAsleep, ...sleepers].forEach((s) => { s.userData.zzz.position.y = 1.62 + Math.sin(t * 2) * 0.04; s.userData.body.position.y = Math.sin(t * 1.2) * 0.008; });
});
const togg = makeSheepToggle();
function makeSheepToggle() { let b = false; return () => { b = !b; sheepW.userData.setSheared(b); sheepB.userData.setSheared(!b); }; }
setInterval(() => document.getElementById('anim').checked && togg(), 2500);

// Row 2: small props
x = -18;
const z2 = 6;
const small = (n, f, o) => { const obj = place(n, f(), x, z2, o); x += 2.6; return obj; };
const wheelProp = small('Spinning wheel', props.makeSpinningWheel);
small('Yarn red', () => props.makeYarnBall(PALETTE.scarfA));
small('Yarn yellow', () => props.makeYarnBall(PALETTE.scarfB));
small('Yarn blue', () => props.makeYarnBall(PALETTE.scarfC));
small('Milk saucer', props.makeMilkSaucer);
const basket = small('Wool basket (fill)', props.makeWoolBasket);
small('Garden gnome', props.makeGardenGnome);
small('Flowers', props.makeFlowers);
small('Bush', props.makeBush);
small('Rock', props.makeRock);
const rocker = small('Rocking chair', props.makeRockingChair);
small('Armchair', props.makeArmchair);
small('Mobility scooter', props.makeMobilityScooter);
anims.push((t) => {
  wheelProp.userData.wheel.rotation.z = -t * 3;
  basket.userData.setFill((Math.sin(t * 0.8) + 1) / 2);
  rocker.userData.rocker.rotation.x = Math.sin(t * 1.5) * 0.08;
});
// granny dozing on the rocking chair
const dozer = makeHelperGranny('knitter', false);
dozer.position.set(0, 0.0, 0.0);
dozer.scale.setScalar(1);
// seated: legs forward
dozer.userData.legL.rotation.x = dozer.userData.legR.rotation.x = -1.4;
dozer.position.y = 0.2; dozer.position.z = 0.05;
rocker.userData.rocker.add(dozer);

// Row 3: garden + medium
x = -12;
const z3 = 14;
const mid = (n, f, step = 5, o) => { const obj = place(n, f(), x, z3, o); x += step; return obj; };
mid('Fence 4 m', () => props.makeFence(4), 5);
mid('Washing line', props.makeWashingLine, 6);
mid('Shed', props.makeShed, 5);
mid('Car', props.makeCar, 5);
mid('Tree', () => props.makeTree(1), 5);
mid('Tree 2', () => props.makeTree(7), 5);

// Row 4: buildings
const cot = place('Cottage', props.makeCottage(), -8, 28);
place('Church tower', props.makeChurchTower(), 8, 28);
anims.push((t) => { cot.userData.spinningWheel.userData.wheel.rotation.z = -t * 2; });
document.getElementById('anim');

// focus UI
const sel = document.getElementById('focus');
sel.innerHTML = items.map((i, n) => `<option value="${n}">${i.name}</option>`).join('');
function focusOn(i) {
  const it = items[i];
  const box = new THREE.Box3().setFromObject(it.obj);
  const size = box.getSize(new THREE.Vector3()).length();
  const c = box.getCenter(new THREE.Vector3());
  controls.target.copy(c);
  camera.position.set(c.x + size * 0.5, c.y + size * 0.35, c.z + size * 0.9 + 1);
}
sel.onchange = () => focusOn(+sel.value);
document.getElementById('all').onclick = () => { controls.target.set(0, 1, 14); camera.position.set(0, 22, 52); };
controls.target.set(0, 1, 12); camera.position.set(0, 24, 58);

document.getElementById('info').textContent = items.map((i) => `${i.name}:${countMeshes(i.obj)}`).join('  ');
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  if (document.getElementById('anim').checked) anims.forEach((f) => f(t));
  controls.update();
  renderer.render(scene, camera);
});
