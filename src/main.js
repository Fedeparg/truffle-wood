// Playable v2: start in the cottage, shear sheep in the meadow, spin (wheel at
// home, or a hand spindle anywhere), knit anywhere, and walk loops round things
// to wrap them for biscuits. Anything between the camera and grandma gets out
// of the way: roofs hide indoors, walls and trees in front fade out.
import * as THREE from 'three';
import * as G from './sim/loop.js';
import { Scarf, makeWrappedRing } from './scarf.js';
import { createLook, addInk, toon, box } from './game/look.js';
import { makeCottage, isInside, collideWalls, updateCutaway, updateOccluders } from './game/cottage.js';
import { makeGrandma, makeHelperGranny, makeSheep, makeCat } from './models/characters.js';
import {
  makeSpinningWheel, makeArmchair, makeGardenGnome, makeTree, makeShed, makeCar, makeChurchTower,
  makeFence, makeWoolBasket, makeRockingChair, makeBush, makeRock, makeFlowers,
} from './models/props.js';

const params = new URLSearchParams(location.search);
const SPEED = Number(params.get('speed') ?? 1);
const SAVE_KEY = 'grandmas-scarf-v2';
if (params.has('reset')) {
  localStorage.removeItem(SAVE_KEY);
  params.delete('reset'); // one-shot: a later reload must not wipe the save again
  history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
}
const HAND_SPINDLE = 0.5; // spinning anywhere works, at half the wheel's speed

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.getElementById('app').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 500);
const look = createLook(renderer, scene, camera);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  look.setSize(innerWidth, innerHeight);
});

// ---------- state ----------
let state = G.createGame();
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.sheep) state = Object.assign(G.createGame(), s); } catch {}
if (!state.started) { state.yarn = 2; state.started = true; } // one ball of yarn to start with

// ---------- world ----------
const WORLD_R = 36;
{
  const ground = new THREE.Mesh(new THREE.CircleGeometry(WORLD_R, 96), toon(0x8fbf6a));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.noInk = true;
  scene.add(ground);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = 6 + (i * 7.3) % 26;
    const p = new THREE.Mesh(new THREE.CircleGeometry(2 + (i % 4), 32), toon(i % 2 ? 0xa3cc78 : 0x82b462));
    p.rotation.x = -Math.PI / 2;
    p.position.set(Math.cos(a) * r, 0.01, Math.sin(a) * r);
    p.receiveShadow = true;
    p.userData.noInk = true;
    scene.add(p);
  }
  const pts = [[1, 3.4], [1.5, 5], [3.5, 6.2], [6, 5.8], [8.5, 4.6]];
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0.02, z)));
  for (let i = 0; i <= 30; i++) {
    const p = curve.getPoint(i / 30);
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), toon(0xe2c79a));
    d.rotation.x = -Math.PI / 2;
    d.position.copy(p);
    d.position.y = 0.02 + i * 0.0002;
    d.receiveShadow = true;
    d.userData.noInk = true;
    scene.add(d);
  }
  [[0x9a6b4a, 1.4], [0x6e4a35, 1.6]].reduce((y, [c, h], i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(WORLD_R - i * 1.2, WORLD_R - (i + 1) * 1.2 - 0.5, h, 64, 1, true), toon(c, { side: THREE.DoubleSide }));
    m.position.y = y - h / 2;
    m.userData.noInk = true;
    scene.add(m);
    return y - h;
  }, -0.01);
}

const house = makeCottage();
scene.add(house);
const walls = house.userData.walls;

const occluders = [];
function occluder(obj, pad = 0) {
  const b = new THREE.Box3().setFromObject(obj);
  occluders.push({ obj, min: [b.min.x - pad, b.min.z - pad], max: [b.max.x + pad, b.max.z + pad] });
}
const place = (obj, x, z, ry = 0) => { obj.position.set(x, 0, z); obj.rotation.y = ry; scene.add(obj); return obj; };

// inside
const armchair = place(makeArmchair(), -2.5, -1.2, 0.5);
const wheel = place(makeSpinningWheel(), 2.6, -1.9, -0.4);
const yarnBasket = place(makeWoolBasket(), 3.2, 1.9);

// meadow
const MEADOW = { x0: 8, x1: 18, z0: -6, z1: 5 };
place(makeFence(10), MEADOW.x0, MEADOW.z0);
place(makeFence(10), MEADOW.x0, MEADOW.z1);
place(makeFence(11), MEADOW.x1, MEADOW.z1, Math.PI / 2);
place(makeFence(7), MEADOW.x0, MEADOW.z0 + 7, Math.PI / 2);
const woolBasket = place(makeWoolBasket(), 7.2, 3.2);

// wrappables (world positions + footprint radius)
const WR_POS = {
  gnome: { x: -3, z: 6.5, r: 0.35, make: makeGardenGnome },
  armchair: { x: -2.5, z: -1.2, r: 0.7, obj: armchair },
  tree: { x: -10, z: 5, r: 0.8, make: () => makeTree(3), occlude: true },
  shed: { x: -13, z: -9, r: 2.2, make: makeShed, occlude: true },
  car: { x: 6, z: 15, r: 2.4, make: makeCar, ry: 1.2, occlude: true },
  cottage: { x: 0, z: 0, r: 4.7, obj: house },
  tower: { x: -2, z: -25, r: 3.2, make: makeChurchTower, occlude: true },
  village: { x: 0, z: -4, r: 21 },
};
for (const w of Object.values(WR_POS)) if (w.make) { w.obj = place(w.make(), w.x, w.z, w.ry || 0); if (w.occlude) occluder(w.obj); }
const WR_DEF = Object.fromEntries(G.WRAPPABLES.map((w) => [w.id, w]));

// markers: a dashed scarf-coloured ring on the ground + a floating label for each unwrapped object
const markers = {};
const labelLayer = document.getElementById('labels');
for (const [id, w] of Object.entries(WR_POS)) {
  if (id === 'village') continue;
  const ring = new THREE.Group();
  const n = Math.max(12, Math.round(w.r * 14));
  const cols = [0xe0565b, 0xf2c14e, 0x4f9da6];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.12), new THREE.MeshBasicMaterial({ color: cols[i % 3] }));
    dash.position.set(Math.cos(a) * (w.r + 0.5), 0.05, Math.sin(a) * (w.r + 0.5));
    dash.rotation.y = -a;
    dash.userData.noInk = true;
    ring.add(dash);
  }
  ring.position.set(w.x, 0, w.z);
  scene.add(ring);
  const el = document.createElement('div');
  el.className = 'label';
  labelLayer.appendChild(el);
  markers[id] = { ring, el, h: w.obj ? Math.min(new THREE.Box3().setFromObject(w.obj).max.y, 7) + 0.6 : 1.5 };
}
function updateMarkers(t) {
  const next = G.nextWrappable(state);
  const v = new THREE.Vector3();
  for (const [id, m] of Object.entries(markers)) {
    const done = !!state.wrapped[id];
    const w = WR_POS[id];
    m.ring.visible = !done;
    const isNext = next && next.id === id;
    m.ring.rotation.y = t * 0.2;
    m.ring.scale.setScalar(isNext ? 1 + Math.sin(t * 4) * 0.05 : 1);
    v.set(w.x, m.h, w.z).project(camera);
    const d = Math.hypot(pos.x - w.x, pos.z - w.z);
    const show = !done && v.z < 1 && (isNext || d < w.r + 8);
    m.el.style.display = show ? 'block' : 'none';
    if (!show) continue;
    m.el.style.left = ((v.x + 1) / 2) * innerWidth + 'px';
    m.el.style.top = ((1 - v.y) / 2) * innerHeight + 'px';
    const need = G.neededM(WR_DEF[id]);
    m.el.classList.toggle('next', !!isNext);
    m.el.classList.toggle('ready', state.scarf >= need);
    m.el.textContent = `${WR_DEF[id].name} · ${fmtM(need)} → ${WR_DEF[id].biscuits} biscuits`;
  }
}

// scenery
for (let i = 0; i < 46; i++) {
  const a = i * 2.39996, r = 20 + ((i * 13.7) % 14);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (Math.hypot(x - WR_POS.tower.x, z - WR_POS.tower.z) < 6) continue;
  const o = place(i % 4 === 0 ? makeBush(i) : i % 7 === 0 ? makeRock(i) : makeTree(i), x, z, a);
  if (i % 4 && i % 7) occluder(o, -0.3);
}
for (let i = 0; i < 20; i++) place(makeFlowers(i), Math.cos(i * 1.7) * (7 + (i % 9)), Math.sin(i * 1.7) * (7 + (i % 9)) + 2);

// sheep
const sheepObjs = [];
function syncSheepCount() {
  while (sheepObjs.length < state.sheep.length) {
    const o = makeSheep();
    o.position.set(THREE.MathUtils.lerp(MEADOW.x0 + 1, MEADOW.x1 - 1, Math.random()), 0, THREE.MathUtils.lerp(MEADOW.z0 + 1, MEADOW.z1 - 1, Math.random()));
    o.userData.target = o.position.clone();
    o.userData.wait = Math.random() * 3;
    addInk(o);
    scene.add(o);
    sheepObjs.push(o);
  }
}
syncSheepCount();

// helper grannies, dozing where you find them
const GRANNY_SPOTS = {
  shepherd: { name: 'Remedios', x: 7.4, z: -7.5, ry: 0.3, where: 'on the bench by the meadow', work: [12, 0, -1] },
  spinner: { name: 'Doña Pura', x: -7, z: -5, ry: 1.2, where: 'behind the cottage', work: [-6, 0, -3.8] },
  knitter: { name: 'Maruja', x: 5.3, z: 0.8, ry: -1.2, where: 'in her rocking chair', work: [5.3, 0, 0.8] },
  porter: { name: 'Chelo', x: -6, z: 12, ry: 2.6, where: 'at the bus stop (the bus stopped in 2009)', work: [2, 0, 9] },
};
const grannyObjs = {};
for (const [kind, s] of Object.entries(GRANNY_SPOTS)) {
  if (kind === 'knitter') place(makeRockingChair(), s.x, s.z, s.ry);
  if (kind === 'shepherd') { const b = box(1.6, 0.1, 0.45, 0x9a6b4a, s.x, 0.45, s.z); b.rotation.y = s.ry; scene.add(b); }
  if (kind === 'porter') { scene.add(box(0.12, 2.2, 0.12, 0x6b6b6b, s.x + 1, 1.1, s.z)); scene.add(box(0.7, 0.5, 0.06, 0x4f9da6, s.x + 1, 2.1, s.z)); }
  const o = makeHelperGranny(kind, !!state.grannies[kind]);
  o.position.set(s.x, kind === 'knitter' ? 0.25 : 0, s.z);
  o.rotation.y = s.ry;
  addInk(o);
  scene.add(o);
  grannyObjs[kind] = o;
}
if (state.grannies.spinner) place(makeSpinningWheel(), -5.2, -3.8, 1.5);

// player
const player = makeGrandma({ accessory: 'needles' });
addInk(player);
scene.add(player);
const pos = new THREE.Vector3(-1, 0, 0.6);
let vy = 0, heading = 0;

// cat
const cat = makeCat();
addInk(cat);
cat.visible = false;
scene.add(cat);

// scarf
const scarf = new Scarf(pos);
scene.add(scarf.mesh);
function addWrapped(id, loop) {
  scene.add(makeWrappedRing(loop, 0.06));
  const w = WR_POS[id];
  if (id === 'village') return;
  const h = w.obj ? new THREE.Box3().setFromObject(w.obj).max.y : 1;
  for (let k = 0; k < 3; k++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(w.r * 0.95, Math.max(0.06, w.r * 0.08), 10, 48), toon([0xe0565b, 0xf2c14e, 0x4f9da6][k]));
    t.rotation.x = Math.PI / 2;
    t.position.set(w.x, Math.min(h * 0.55, 6) - k * Math.max(0.12, w.r * 0.16), w.z);
    t.castShadow = true;
    scene.add(t);
  }
}
for (const id of Object.keys(state.wrapped)) {
  const w = WR_POS[id];
  addWrapped(id, Array.from({ length: 40 }, (_, i) => ({ x: w.x + Math.cos((i / 40) * 6.283) * (w.r + 0.6), z: w.z + Math.sin((i / 40) * 6.283) * (w.r + 0.6) })));
}

addInk(scene);

// ---------- input ----------
const keys = new Set();
let camYaw = 0.6;
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space') { e.preventDefault(); if (pos.y <= 0.001) vy = 6.5; }
  if (e.code === 'KeyB') toggleShop();
  if (e.code === 'KeyE') tapInteract();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
let drag = null;
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button === 2) { drag = e.clientX; return; }
  if (e.button === 0) onClick();
});
addEventListener('pointermove', (e) => { if (drag !== null) { camYaw -= (e.clientX - drag) * 0.006; drag = e.clientX; } });
addEventListener('pointerup', () => { drag = null; });

// ---------- HUD helpers ----------
const $ = (id) => document.getElementById(id);
let toastT = 0;
function toast(msg, s = 2.4) { $('toast').textContent = msg; $('toast').classList.add('show'); toastT = s; }
function pop(text, world, color = '#4a3b52') {
  const v = world.clone().project(camera);
  const el = document.createElement('div');
  el.className = 'pop';
  el.textContent = text;
  el.style.color = color;
  el.style.left = ((v.x + 1) / 2) * innerWidth + 'px';
  el.style.top = ((1 - v.y) / 2) * innerHeight + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 900);
}
const fmtM = (m) => (m < 10 ? m.toFixed(1) : Math.round(m)) + ' m';

// ---------- interaction ----------
function nearest() {
  let best = null, bd = Infinity;
  const consider = (d, item) => { if (d < bd) { bd = d; best = item; } };
  const dist = (x, z) => Math.hypot(pos.x - x, pos.z - z);
  if (state.cat.present && cat.visible) consider(dist(cat.position.x, cat.position.z) - 0.6, { type: 'cat' });
  sheepObjs.forEach((o, i) => { if (state.sheep[i].wool) consider(dist(o.position.x, o.position.z) - 0.2, { type: 'sheep', i }); });
  consider(dist(wheel.position.x, wheel.position.z), { type: 'wheel' });
  if (G.getBasketWool(state) > 0) consider(dist(woolBasket.position.x, woolBasket.position.z), { type: 'basket' });
  for (const [kind, s] of Object.entries(GRANNY_SPOTS)) if (!state.grannies[kind]) consider(dist(s.x, s.z) - 0.3, { type: 'granny', kind });
  return bd < 1.6 ? best : null;
}
function tapInteract() {
  const n = nearest();
  if (!n) return;
  if (n.type === 'cat') { if (G.shoo(state)) { toast('Shoo! The cat leaves, offended.'); cat.visible = false; } }
  if (n.type === 'basket') { const k = G.collectBasket(state); pop('+' + k + ' wool', woolBasket.position.clone().setY(1.2)); }
  if (n.type === 'granny') {
    const s = GRANNY_SPOTS[n.kind];
    if (G.activateGranny(state, n.kind)) {
      grannyObjs[n.kind].userData.setAwake(true);
      if (n.kind === 'spinner') place(makeSpinningWheel(), -5.2, -3.8, 1.5);
      toast(`${s.name} is awake and on the job!`, 3.5);
    } else toast(`${s.name} wakes up for ${G.costOf(state, n.kind)} biscuits.`);
  }
}
function onClick() {
  const n = nearest();
  if (n && n.type === 'cat') return tapInteract();
  const m = G.knitClick(state);
  if (m > 0) pop('+' + Math.round(m * 100) + ' cm', pos.clone().setY(1.9), '#c2413f');
  else toast(state.wool > 0 ? 'Out of yarn: hold E to spin your wool (faster at the spinning wheel).' : 'Out of yarn: shear a sheep in the meadow (hold E next to it).');
}

// ---------- shop ----------
function toggleShop(force) {
  const el = $('shop');
  el.classList.toggle('open', force ?? !el.classList.contains('open'));
  renderShop();
}
function renderShop() {
  const el = $('shop-list');
  el.innerHTML = '';
  for (const u of G.UPGRADES) {
    if (u.kind === 'activate' || !G.isAvailable(state, u.id)) continue;
    const cost = G.costOf(state, u.id);
    const b = document.createElement('button');
    b.disabled = state.biscuits < cost;
    const lvl = u.kind === 'granny' ? ` (level ${state.levels[u.granny] + 1}/${u.maxLevel})` : u.kind === 'sheep' ? ` (${state.sheep.length})` : '';
    b.innerHTML = `<b>${u.name}${lvl}</b><span>${cost} biscuits</span><i>${u.flavour}</i>`;
    b.onclick = () => { if (G.buy(state, u.id)) { syncSheepCount(); renderShop(); } };
    el.appendChild(b);
  }
  if (!el.children.length) el.innerHTML = '<p>Nothing to buy yet. Wake the grannies first: walk up to them and press E.</p>';
}
$('shop-btn').onclick = () => toggleShop();

// ---------- loop ----------
const clock = new THREE.Clock();
let saveT = 0, shopT = 0, catAnchor = 0.5;
const shortT = {};
const camPos = new THREE.Vector3();
const tmp = new THREE.Vector3();

function frame() {
  const rdt = Math.min(clock.getDelta(), 0.05);
  const dt = rdt * SPEED;
  const t = clock.elapsedTime;

  // move (camera-relative WASD)
  let mx = 0, mz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyQ')) camYaw += rdt * 1.8;
  if (keys.has('KeyR')) camYaw -= rdt * 1.8;
  const moving = mx || mz;
  if (moving) {
    const l = Math.hypot(mx, mz);
    const c = Math.cos(camYaw), s = Math.sin(camYaw);
    const wx = (mx * c + mz * s) / l, wz = (-mx * s + mz * c) / l;
    pos.x += wx * 3.4 * rdt;
    pos.z += wz * 3.4 * rdt;
    heading = Math.atan2(wx, wz);
  }
  collideWalls(walls, pos);
  const rr = Math.hypot(pos.x, pos.z);
  if (rr > WORLD_R - 1) { pos.x *= (WORLD_R - 1) / rr; pos.z *= (WORLD_R - 1) / rr; }
  vy -= 20 * rdt;
  pos.y = Math.max(0, pos.y + vy * rdt);
  if (pos.y === 0) vy = 0;
  player.position.copy(pos);
  let dr = heading - player.rotation.y;
  dr = Math.atan2(Math.sin(dr), Math.cos(dr));
  player.rotation.y += dr * Math.min(1, rdt * 12);
  const ud = player.userData;
  if (ud.body) ud.body.rotation.z = moving ? Math.sin(t * 12) * 0.06 : 0;
  if (ud.legL) { ud.legL.rotation.x = moving ? Math.sin(t * 12) * 0.5 : 0; ud.legR.rotation.x = moving ? -Math.sin(t * 12) * 0.5 : 0; }

  // hold E: shear / spin (wheel, or hand spindle anywhere)
  const n = nearest();
  let prompt = '';
  const holdE = keys.has('KeyE');
  if (n && n.type === 'sheep') {
    prompt = 'Hold E to shear';
    if (holdE) {
      const p = G.shear(state, n.i, dt);
      prompt = 'Shearing… ' + Math.round(p * 100) + '%';
      if (p >= 1) { pop('+1 wool', sheepObjs[n.i].position.clone().setY(1.2), '#7a6a5a'); prompt = ''; }
    }
  } else if (n && n.type === 'basket') prompt = `E: take ${G.getBasketWool(state)} wool from Remedios' basket`;
  else if (n && n.type === 'cat') prompt = 'E or click: shoo the cat!';
  else if (n && n.type === 'granny') {
    const s = GRANNY_SPOTS[n.kind];
    prompt = `${s.name} is asleep ${s.where}. E: wake her for ${G.costOf(state, n.kind)} biscuits`;
  } else if (state.wool >= 1) {
    const atWheel = n && n.type === 'wheel';
    prompt = atWheel ? `Hold E to spin at the wheel (${state.wool} wool)` : `Hold E to spin with your hand spindle (${state.wool} wool)`;
    if (holdE) {
      const p = G.spin(state, atWheel ? dt : dt * HAND_SPINDLE);
      if (atWheel) wheel.userData.wheel.rotation.z += dt * 12;
      prompt = 'Spinning… ' + Math.round(p * 100) + '%';
      if (p >= 1) pop('+2 m yarn', pos.clone().setY(1.9), '#c2413f');
    }
  } else if (n && n.type === 'wheel') prompt = 'Spinning wheel: bring wool from the sheep';
  if (!prompt) {
    for (const [id, w] of Object.entries(WR_POS)) {
      if (state.wrapped[id] || id === 'village') continue;
      if (Math.hypot(pos.x - w.x, pos.z - w.z) < w.r + 2) {
        const need = G.neededM(WR_DEF[id]);
        prompt = state.scarf >= need ? `Walk a loop around the ${WR_DEF[id].name.toLowerCase()} to wrap it!` : `${WR_DEF[id].name}: needs ${fmtM(need)} of scarf (you have ${fmtM(state.scarf)})`;
        break;
      }
    }
  }
  $('prompt').textContent = prompt;
  $('prompt').style.opacity = prompt ? 1 : 0;

  // sim
  G.tick(state, dt);
  syncSheepCount();

  // scarf follows; loops round things wrap them
  scarf.setLength(state.scarf);
  const wrappables = Object.entries(WR_POS)
    .filter(([id]) => !state.wrapped[id])
    .map(([id, w]) => ({ id, x: w.x, z: w.z, radius: w.r, tooShort: !G.canWrap(state, id) }));
  const hit = scarf.follow(pos, wrappables);
  if (hit && hit.tooShort) {
    if (t - (shortT[hit.id] || -99) > 4) {
      shortT[hit.id] = t;
      toast(`Not enough scarf to wrap the ${WR_DEF[hit.id].name.toLowerCase()}: you have ${fmtM(state.scarf)}, it needs ${fmtM(G.neededM(WR_DEF[hit.id]))}. Knit more!`, 4);
    }
  } else if (hit && G.canWrap(state, hit.id)) {
    const b = G.wrap(state, hit.id);
    addWrapped(hit.id, hit.loop);
    toast(`${WR_DEF[hit.id].name} wrapped! +${b} biscuits. ${WR_DEF[hit.id].joke}`, 5);
    pop('+' + b + ' biscuits', new THREE.Vector3(WR_POS[hit.id].x, 2, WR_POS[hit.id].z), '#b8742c');
    if (G.isFinished(state)) $('end').classList.add('show');
    if (hit.id === 'gnome' && !state.grannies.shepherd) setTimeout(() => toast('Biscuits wake up the grannies! Remedios is snoozing on the bench by the meadow: walk up and press E. The shop (B) has more.', 7), 5200);
  }
  scarf.update(pos);

  // sheep wander + wool state
  sheepObjs.forEach((o, i) => {
    const s = state.sheep[i];
    if (o.userData.sheared !== !s.wool) o.userData.setSheared(!s.wool);
    const u = o.userData;
    if (n && n.type === 'sheep' && n.i === i && holdE) { o.rotation.z = Math.sin(t * 30) * 0.05; return; }
    o.rotation.z = 0;
    if ((u.wait -= dt) > 0) return;
    tmp.subVectors(u.target, o.position).setY(0);
    if (tmp.length() < 0.2) {
      u.target.set(THREE.MathUtils.lerp(MEADOW.x0 + 1, MEADOW.x1 - 1, Math.random()), 0, THREE.MathUtils.lerp(MEADOW.z0 + 1, MEADOW.z1 - 1, Math.random()));
      u.wait = 2 + Math.random() * 5;
      return;
    }
    tmp.normalize();
    o.position.addScaledVector(tmp, 0.7 * rdt);
    o.rotation.y = Math.atan2(tmp.x, tmp.z) - Math.PI / 2;
    o.position.y = Math.abs(Math.sin(t * 8 + i)) * 0.05;
  });

  // grannies at work
  for (const [kind, o] of Object.entries(grannyObjs)) {
    if (!state.grannies[kind]) continue;
    const s = GRANNY_SPOTS[kind];
    if (kind === 'shepherd') { o.position.set(s.work[0] + Math.sin(t * 0.3) * 4, 0, s.work[2] + Math.cos(t * 0.23) * 3); o.rotation.y = t * 0.3 + Math.PI / 2; }
    else if (kind === 'porter') { const a = t * 0.25; o.position.set(Math.cos(a) * 9, 0, 6 + Math.sin(a) * 5); o.rotation.y = -a; }
    else if (kind === 'spinner') o.position.set(s.work[0], 0, s.work[2]);
    if (o.userData.body) o.userData.body.rotation.z = Math.sin(t * 6) * 0.04;
  }
  woolBasket.userData.setFill(Math.min(1, state.basket / 6));
  yarnBasket.userData.setFill(Math.min(1, state.yarn / 10));

  // cat sits on the scarf
  if (state.cat.present) {
    if (!cat.visible) { cat.visible = true; toast('A cat is sitting on your scarf and unravelling it!'); }
    const p = scarf.pointIndex(Math.floor((scarf.points.length - 1) * catAnchor));
    cat.position.lerp(p, 0.2);
    if (cat.userData.tail) cat.userData.tail.rotation.z = Math.sin(t * 4) * 0.4;
  } else cat.visible = false;

  // camera: diorama angle, closer indoors
  const inside = isInside(pos);
  const dist = inside ? 9 : 14;
  const want = tmp.set(pos.x + Math.sin(camYaw) * dist, pos.y * 0.3 + dist * 0.95, pos.z + Math.cos(camYaw) * dist);
  if (camPos.lengthSq() === 0) camPos.copy(want);
  camPos.lerp(want, Math.min(1, rdt * 4));
  camera.position.copy(camPos);
  camera.lookAt(pos.x, pos.y * 0.3 + 0.8, pos.z);
  updateCutaway(house, camPos, pos, rdt);
  updateOccluders(occluders, camPos, pos);
  house.userData.flame.scale.y = 1.3 + Math.sin(t * 9) * 0.15;
  look.follow(pos);
  updateMarkers(t);

  // HUD
  const next = G.nextWrappable(state);
  $('wool').textContent = state.wool;
  $('yarn').textContent = fmtM(state.yarn);
  $('scarf').textContent = fmtM(state.scarf);
  $('biscuits').textContent = Math.floor(state.biscuits);
  const sleepy = Object.entries(GRANNY_SPOTS).find(([k]) => !state.grannies[k] && G.isAvailable(state, k) && state.biscuits >= G.costOf(state, k));
  if (sleepy) $('goal').textContent = `You can wake ${sleepy[1].name} (${G.costOf(state, sleepy[0])} biscuits), ${sleepy[1].where}. Walk up and press E.`;
  else $('goal').textContent = next ? `Next: wrap the ${next.name.toLowerCase()} (needs ${fmtM(G.neededM(next))} of scarf). Walk a loop around it.` : 'Everything is wrapped!';
  if ((toastT -= rdt) <= 0) $('toast').classList.remove('show');
  if ((shopT -= rdt) <= 0 && $('shop').classList.contains('open')) { renderShop(); shopT = 0.5; }
  if ((saveT -= rdt) <= 0) { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); saveT = 5; }

  look.render();
}
renderer.setAnimationLoop(frame);

window.__game = { state, G, pos, scarf, keys, WR_POS, sheepObjs, setPos: (x, z) => pos.set(x, 0, z) };
