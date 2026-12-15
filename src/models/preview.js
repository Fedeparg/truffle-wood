// Model preview. Uses src/render/look.js (toon + ink + sky + tilt-shift) so it matches the approved sketch.
// Views: lineup-far (gameplay distance, ~30 m), lineup-close, cottage-out, cottage-in, catalogue.
// Programmatic: window.__preview.snap('lineup-far') -> PNG dataURL; window.__preview.views lists names.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PALETTE, mat, countMeshes } from './palette.js';
import { addSky, addLights, configureRenderer, createComposer, setInkVisible, addInk } from '../render/look.js';
import { makeGrandma, makeHelperGranny, GRANNY_VARIANTS, makeSheep, makeCat } from './characters.js';
import * as props from './props.js';

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
configureRenderer(renderer);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
addSky(scene);
const { sun } = addLights(scene, { shadow: 4096, extent: 55, sunPos: [-18, 30, 20] });
sun.shadow.camera.far = 120;
const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 64), mat(0x8fbf6a));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
ground.userData.noInk = true;
scene.add(ground);

const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.3, 500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495;
const fx = createComposer(renderer, scene, camera, { tilt: true, vignette: false });

function label(text, scale = 1) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 64;
  const x = c.getContext('2d');
  x.font = 'bold 34px system-ui'; x.textAlign = 'center';
  x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(0, 0, 384, 64);
  x.fillStyle = '#3b3340'; x.fillText(text, 192, 44);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(2.4 * scale, 0.4 * scale, 1);
  s.renderOrder = 10;
  return s;
}

const anims = [];
const labels = [];
function put(obj, x, z, ry = 0, name, lscale = 1) {
  obj.position.x = x; obj.position.z = z; obj.rotation.y = ry;
  scene.add(obj);
  if (name) { const l = label(name, lscale); l.position.set(x, 0.02, z + 1.4 * lscale); l.center.set(0.5, 1); scene.add(l); labels.push(l); }
  return obj;
}

// ---- line-up of the five grannies (z = 0)
const LINE_X = [-8, -4, 0, 4, 8];
const lineup = [];
const asleepSet = [];
{
  const entries = [
    ['Grandma (player)', () => makeGrandma(), () => makeGrandma({ awake: false })],
    ...Object.keys(GRANNY_VARIANTS).map((k) => [`${GRANNY_VARIANTS[k].name} (${k})`, () => makeHelperGranny(k), () => makeHelperGranny(k, false)]),
  ];
  entries.forEach(([name, mk, mkSleep], i) => {
    const a = put(mk(), LINE_X[i], 0, 0, name, 1.2);
    lineup.push(a);
    anims.push((t) => {
      const u = a.userData;
      if (!u.awake) { u.zzz.position.y += Math.sin(t * 2) * 0.0005; return; }
      u.body.position.y = Math.abs(Math.sin(t * 3 + i)) * 0.015;
      if (u.head) u.head.rotation.y = Math.sin(t * 0.8 + i) * 0.25;
      if (u.wheels) u.wheels.forEach((w) => (w.rotation.x = t * 4));
    });
    const s = put(mkSleep(), LINE_X[i] - 60, 0, 0, name + ' asleep', 1.2);
    asleepSet.push(s);
  });
}

// ---- cottage (x = 40)
const cottage = put(props.makeCottage(), 40, 0, 0, null);
anims.push((t) => {
  cottage.userData.spinningWheel.userData.wheel.rotation.z = -t * 2;
  cottage.userData.fireLight.intensity = 6 + Math.sin(t * 9) * 0.6 + Math.sin(t * 13.3) * 0.4;
});
// granny knitting in the armchair, to judge scale indoors
{
  const gr = makeGrandma();
  gr.position.set(40 + 1.2, 0.16, 0.55 + 0.4);
  gr.rotation.y = 0.35;
  gr.userData.needles.visible = true;
  scene.add(gr);
}

// ---- catalogue of everything else (z = -40)
{
  let x = -24;
  const row = (n, f, step = 2.6, z = -40, o = {}) => { const obj = put(f(), x, z, o.ry || 0, n); x += step; return obj; };
  row('Sheep (wool)', makeSheep);
  row('Sheep (sheared)', () => { const s = makeSheep(); s.userData.setSheared(true); return s; });
  row('Cat', makeCat);
  const wheelProp = row('Spinning wheel', props.makeSpinningWheel);
  row('Yarn', () => props.makeYarnBall(PALETTE.scarfA), 1.6);
  row('Milk saucer', props.makeMilkSaucer, 1.6);
  const basket = row('Wool basket', props.makeWoolBasket);
  row('Gnome', props.makeGardenGnome, 1.8);
  row('Flowers', props.makeFlowers);
  row('Bush', props.makeBush);
  row('Rock', props.makeRock);
  row('Armchair', props.makeArmchair, 3);
  row('Rocking chair', props.makeRockingChair, 3);
  x = -20;
  row('Fence', () => props.makeFence(4), 6, -50);
  row('Washing line', props.makeWashingLine, 6, -50);
  row('Shed', props.makeShed, 6, -50);
  row('Car', props.makeCar, 6, -50);
  row('Tree', () => props.makeTree(1), 6, -50);
  row('Church tower', props.makeChurchTower, 8, -50);
  anims.push((t) => { wheelProp.userData.wheel.rotation.z = -t * 3; basket.userData.setFill((Math.sin(t * 0.8) + 1) / 2); });
}

// ---- views
const V = (pos, target, fov) => ({ pos, target, fov });
const VIEWS = {
  // ~32 m from the line-up, high angle, narrow fov: the gameplay "diorama" camera
  'lineup-far': V([0, 22, 24], [0, 0.8, 0], 28),
  'lineup-close': V([0, 3.2, 17], [0, 1.0, 0], 38),
  'lineup-asleep': V([-60, 22, 24], [-60, 0.8, 0], 28),
  'cottage-out': V([49, 10, 16], [40, 1.8, 0.5], 34),
  'cottage-in': V([40, 11, 9.5], [40, 0.4, -0.4], 38),
  'cottage-door': V([40, 2.0, 12], [40, 1.5, 0], 40),
  'catalogue': V([0, 24, -22], [0, 0.5, -44], 36),
};
['player', 'shepherd', 'spinner', 'knitter', 'porter'].forEach((k, i) => { VIEWS['close-' + k] = V([LINE_X[i] + 1.8, 1.9, 5.2], [LINE_X[i], k === 'shepherd' ? 1.2 : 0.9, 0], 34); });
let current = 'lineup-far';
let insideMode = false;
function updateLabels(force) {
  const on = force ?? (flags.labels && (current.startsWith('lineup') || current === 'catalogue'));
  labels.forEach((s) => (s.visible = on));
}
function setView(name) {
  const v = VIEWS[name];
  if (!v) return;
  current = name;
  camera.fov = v.fov;
  const f = Math.max(1, 1.7 / camera.aspect); // keep wide shots framed on narrow windows
  const T = new THREE.Vector3(...v.target);
  camera.position.copy(T).add(new THREE.Vector3(...v.pos).sub(T).multiplyScalar(name.startsWith('close-') ? 1 : f));
  controls.target.copy(T);
  camera.updateProjectionMatrix();
  controls.update();
  const inside = name === 'cottage-in';
  cottage.userData.setInside(inside);
  insideMode = inside;
  updateLabels();
  document.querySelectorAll('#ui button[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
}

// ---- UI
const ui = document.getElementById('ui');
for (const name of Object.keys(VIEWS)) {
  const b = document.createElement('button');
  b.textContent = name; b.dataset.view = name;
  b.onclick = () => setView(name);
  ui.appendChild(b);
}
const flags = { anim: true, tilt: true, ink: true, labels: true };
for (const [k, text] of [['anim', 'animate'], ['tilt', 'tilt-shift'], ['ink', 'ink'], ['labels', 'labels']]) {
  const l = document.createElement('label');
  l.innerHTML = `<input type="checkbox" checked> ${text}`;
  l.firstChild.onchange = (e) => {
    flags[k] = e.target.checked;
    if (k === 'tilt') fx.setTilt(flags.tilt);
    if (k === 'ink') setInkVisible(scene, flags.ink);
    if (k === 'labels') updateLabels();
  };
  ui.appendChild(l);
}
document.getElementById('info').textContent = 'Views: ' + Object.keys(VIEWS).join(', ') + '. Meshes: grannies ' + lineup.map((a) => countMeshes(a)).join('/') + ', cottage ' + countMeshes(cottage);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  fx.resize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
function frame() {
  const t = clock.getElapsedTime();
  if (flags.anim) anims.forEach((f) => f(t));
  controls.update();
  fx.render(clock.getDelta());
}
renderer.setAnimationLoop(frame);
setView('lineup-far');

/** snap(view?, {labels, tilt}) -> PNG dataURL of the canvas for that view (renders synchronously). */
window.__preview = {
  views: Object.keys(VIEWS),
  scene, camera, renderer,
  snap(view = current, { labels: showLabels, tilt = true, width = 1280, height = 720 } = {}) {
    const prevView = current;
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    fx.resize(width, height);
    camera.aspect = width / height;
    setView(view);
    fx.setTilt(tilt);
    if (showLabels !== undefined) updateLabels(showLabels);
    fx.render(0);
    const url = renderer.domElement.toDataURL('image/png');
    // restore
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight);
    fx.resize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    fx.setTilt(flags.tilt);
    updateLabels();
    void prevView;
    return url;
  },
  setView,
};
