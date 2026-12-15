import * as THREE from 'three';
import { createState, knit, unravel, catLossCap, currentZone, formatLength, EARTH_M } from './sim/economy.js';
import { makeGrandma, makeSheep, makeCat, makeLivingRoom } from './models.js';
import { Scarf } from './scarf.js';

const params = new URLSearchParams(location.search);
const SPEED = Number(params.get('speed') ?? 1); // dev multiplier for tuning

// --- renderer, scene, lights -------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf6e7d8);
scene.fog = new THREE.Fog(0xf6e7d8, 22, 45);

scene.add(new THREE.HemisphereLight(0xfff4e6, 0x8a6a55, 1.6));
const sun = new THREE.DirectionalLight(0xffe9c9, 2.2);
sun.position.set(6, 12, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
sun.shadow.bias = -0.0008;
scene.add(sun);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200);

// --- world -------------------------------------------------------------------
const room = makeLivingRoom();
scene.add(room);
const ROOM_HALF = room.userData.size / 2 - 0.5;
const anchor = room.userData.anchor;

const state = createState();

const grandma = makeGrandma();
grandma.position.set(anchor.x + 1.2, 0, anchor.z + 0.6);
scene.add(grandma);

const scarf = new Scarf(anchor);
scarf.setLength(state.lengthM);
scarf.follow(grandma.position);
scene.add(scarf.mesh);

const sheep = makeSheep();
sheep.position.set(anchor.x + 2.5, 0, anchor.z - 0.5);
scene.add(sheep);

const cat = makeCat();
const DOOR = new THREE.Vector3(6.2, 0, 6.2);
cat.position.copy(DOOR);
cat.visible = false;
scene.add(cat);
const catState = { mode: 'away', timer: 20, lost: 0, cap: 0, idx: 0, target: new THREE.Vector3() };

// --- input -------------------------------------------------------------------
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') { e.preventDefault(); action(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
renderer.domElement.addEventListener('pointerdown', (e) => action(e.clientX, e.clientY));

let knitBounce = 0;
let autoKnit = 0;

function action(x = innerWidth / 2, y = innerHeight / 2) {
  if (catState.mode === 'unravel' && grandma.position.distanceTo(cat.position) < 2.2) {
    shooCat();
    popText('Shoo!', x, y, '#c0392b');
    return;
  }
  const gained = knit(state, SPEED);
  knitBounce = 1;
  popText(`+${(gained * 100).toFixed(0)} cm`, x, y);
}

function shooCat() {
  catState.mode = 'flee';
  autoKnit = 5;
  showToast('The cat leaves, offended. Purr bonus: 5 s of free knitting!');
}

// --- HUD -----------------------------------------------------------------------
const hud = {
  length: document.getElementById('length'),
  bar: document.getElementById('bar'),
  zone: document.getElementById('zone'),
  stitches: document.getElementById('stitches'),
  toast: document.getElementById('toast'),
};

function popText(text, x, y, color = '#7a6bb0') {
  const el = document.createElement('div');
  el.className = 'pop';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

let toastTimer;
function showToast(text) {
  hud.toast.textContent = text;
  hud.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hud.toast.classList.remove('show'), 3500);
}

function updateHud() {
  hud.length.textContent = formatLength(state.lengthM);
  hud.bar.style.width = `${Math.max(0.4, (state.lengthM / EARTH_M) * 100)}%`;
  hud.zone.textContent = currentZone(state.lengthM).name;
  hud.stitches.textContent = state.stitches.toLocaleString('en');
}

// --- simulation step ------------------------------------------------------------
const tmp = new THREE.Vector3();
const camTarget = new THREE.Vector3();
let t = 0;

function step(dt) {
  t += dt;

  if (autoKnit > 0) {
    autoKnit -= dt;
    if (Math.floor(t * 8) !== Math.floor((t - dt) * 8)) { knit(state, SPEED); knitBounce = 0.6; }
  }

  // grandma movement (screen-relative WASD), leashed by the scarf
  const move = new THREE.Vector3(
    (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
    0,
    (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0),
  );
  const walking = move.lengthSq() > 0;
  if (walking) {
    move.normalize().multiplyScalar(2.4 * dt);
    const next = grandma.position.clone().add(move);
    next.x = THREE.MathUtils.clamp(next.x, -ROOM_HALF, ROOM_HALF);
    next.z = THREE.MathUtils.clamp(next.z, -ROOM_HALF, ROOM_HALF);
    const res = scarf.follow(next);
    next.copy(res.pos);
    if (res.blocked && Math.random() < dt * 2) showToast('Not enough scarf! Knit more to go further.');
    grandma.position.copy(next);
    grandma.rotation.y = Math.atan2(move.x, move.z);
  }
  const { body, needles } = grandma.userData;
  body.position.y = walking ? Math.abs(Math.sin(t * 10)) * 0.06 : 0;
  body.rotation.z = walking ? Math.sin(t * 10) * 0.05 : 0;
  knitBounce = Math.max(0, knitBounce - dt * 5);
  needles.rotation.x = Math.sin(t * 30) * 0.25 * knitBounce;
  needles.position.y = 0.7 + knitBounce * 0.04;

  // a cat may have shortened the scarf: grandma gets tugged back to its end
  const before = scarf.points.length;
  scarf.setLength(state.lengthM);
  if (scarf.points.length < before && grandma.position.distanceTo(scarf.end) > 0.15) {
    grandma.position.lerp(scarf.end, 0.5);
  }
  scarf.update(grandma.position);

  // sheep follows a little behind
  tmp.set(-Math.sin(grandma.rotation.y), 0, -Math.cos(grandma.rotation.y)).multiplyScalar(1.4).add(grandma.position).add(new THREE.Vector3(0.9, 0, 0));
  const sheepGap = sheep.position.distanceTo(tmp);
  if (sheepGap > 0.3) {
    const dir = tmp.clone().sub(sheep.position).setY(0).normalize();
    sheep.position.addScaledVector(dir, Math.min(sheepGap, 2.2 * dt));
    sheep.rotation.y = Math.atan2(dir.x, dir.z);
    sheep.userData.body.position.y = Math.abs(Math.sin(t * 12)) * 0.08;
  } else {
    sheep.userData.body.position.y = 0;
  }

  updateCat(dt);

  // camera follows, pulled out a bit as the scarf grows
  const zoom = 1 + Math.min(0.6, Math.log10(1 + state.lengthM) * 0.25);
  camTarget.lerp(grandma.position, 1 - Math.exp(-dt * 4));
  camera.position.set(camTarget.x, 8.5 * zoom, camTarget.z + 9 * zoom);
  camera.lookAt(camTarget.x, 0.6, camTarget.z);
  sun.position.set(camTarget.x + 6, 12, camTarget.z + 5);
  sun.target.position.copy(camTarget);
  sun.target.updateMatrixWorld();

  updateHud();
}

function walkTowards(obj, target, speed, dt) {
  const d = tmp.subVectors(target, obj.position).setY(0);
  const dist = d.length();
  if (dist < 0.05) return true;
  obj.position.addScaledVector(d.normalize(), Math.min(dist, speed * dt));
  obj.rotation.y = Math.atan2(d.x, d.z);
  obj.userData.body.position.y = Math.abs(Math.sin(t * 16)) * 0.05;
  return false;
}

function updateCat(dt) {
  const { head, tail } = cat.userData;
  tail.rotation.z = Math.sin(t * 4) * 0.4;
  switch (catState.mode) {
    case 'away':
      catState.timer -= dt;
      if (catState.timer <= 0 && state.lengthM > 3) {
        catState.mode = 'approach';
        cat.position.copy(DOOR);
        cat.visible = true;
        showToast('A cat has spotted your scarf…');
      }
      break;
    case 'approach':
      if (catState.idx === 0) catState.idx = Math.floor(scarf.points.length * 0.45);
      catState.target.copy(scarf.pointIndex(catState.idx));
      if (walkTowards(cat, catState.target, 2.8, dt)) {
        catState.mode = 'unravel';
        catState.lost = 0;
        catState.cap = catLossCap(state.lengthM);
        showToast('The cat is unravelling your scarf! Walk over and click to shoo it.');
      }
      break;
    case 'unravel': {
      catState.idx = Math.min(catState.idx, scarf.points.length - 1);
      cat.position.copy(scarf.pointIndex(catState.idx));
      cat.userData.body.position.y = 0;
      head.rotation.x = Math.sin(t * 9) * 0.3;
      const rate = Math.max(0.08, 0.025 * state.lengthM);
      unravel(state, rate * dt, catState.lost, catState.cap);
      catState.lost += rate * dt;
      break;
    }
    case 'flee':
      head.rotation.x = 0;
      if (walkTowards(cat, DOOR, 6, dt)) {
        cat.visible = false;
        catState.mode = 'away';
        catState.timer = 40;
        catState.idx = 0;
      }
      break;
  }
}

// --- loop and test hook ----------------------------------------------------------
const clock = new THREE.Clock();
const manual = params.has('test');
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  if (!manual) step(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
step(0.016);
frame();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

window.__game = {
  state,
  step: (seconds = 1, dt = 1 / 60) => { for (let s = 0; s < seconds; s += dt) step(dt); },
  knit: (n = 1) => knit(state, n),
  press: (code) => keys.add(code),
  release: (code) => keys.delete(code),
  grandma: () => grandma.position.clone(),
  cat: () => ({ mode: catState.mode, ...cat.position }),
  spawnCat: () => { catState.timer = 0; },
};
