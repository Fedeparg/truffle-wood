// Low-poly models built from primitives. One palette for everything.
import * as THREE from 'three';

export const PALETTE = {
  floor: 0xc8925a,
  floorDark: 0xb07c48,
  wall: 0xf3e3c6,
  rug: 0x6f9a8d,
  rugTrim: 0xe8dcc0,
  chair: 0x6b8f71,
  wood: 0x8a5a3b,
  dress: 0x7a6bb0,
  apron: 0xf4ecdd,
  skin: 0xf2c6a0,
  hair: 0xe8e8ee,
  glasses: 0x3a3a48,
  wool: 0xfbf7f0,
  sheepFace: 0x3b3340,
  cat: 0xe8964a,
  catDark: 0xc06d2a,
  plant: 0x5c9a5c,
  pot: 0xc0653d,
  lampShade: 0xffe2a8,
  scarfA: 0xd94f4f,
  scarfB: 0xf7d26a,
  scarfC: 0x4f9fd9,
};

let gradient;
function toonGradient() {
  if (!gradient) {
    const data = new Uint8Array([90, 170, 255]);
    gradient = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const matCache = new Map();
export function mat(color) {
  if (!matCache.has(color)) {
    matCache.set(color, new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() }));
  }
  return matCache.get(color);
}

function mesh(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s } = {}) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  if (s) m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Soft dark disc under characters (fake ambient occlusion).
export function blobShadow(radius) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  return m;
}

export function makeGrandma() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  // dress and apron
  body.add(mesh(new THREE.CylinderGeometry(0.22, 0.42, 0.85, 8), PALETTE.dress, { y: 0.45 }));
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.33, 0.55, 8, 1, false, -0.9, 1.8), PALETTE.apron, { y: 0.42, s: [1.03, 1, 1.03] }));
  // shoulders and arms
  body.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), PALETTE.dress, { y: 0.9, s: [1.1, 0.7, 0.9] }));
  for (const side of [-1, 1]) {
    body.add(mesh(new THREE.CapsuleGeometry(0.06, 0.28, 3, 6), PALETTE.dress, { x: 0.2 * side, y: 0.78, z: 0.12, rx: -1.0, rz: 0.35 * side }));
    body.add(mesh(new THREE.SphereGeometry(0.06, 6, 5), PALETTE.skin, { x: 0.1 * side, y: 0.68, z: 0.3 }));
  }
  // head
  const head = new THREE.Group();
  head.position.y = 1.12;
  body.add(head);
  head.add(mesh(new THREE.IcosahedronGeometry(0.19, 1), PALETTE.skin));
  head.add(mesh(new THREE.IcosahedronGeometry(0.2, 1), PALETTE.hair, { y: 0.05, z: -0.04, s: [1, 0.85, 1] }));
  head.add(mesh(new THREE.IcosahedronGeometry(0.1, 1), PALETTE.hair, { y: 0.2, z: -0.1 })); // bun
  head.add(mesh(new THREE.SphereGeometry(0.035, 6, 4), PALETTE.skin, { y: -0.02, z: 0.19 })); // nose
  for (const side of [-1, 1]) {
    head.add(mesh(new THREE.TorusGeometry(0.055, 0.012, 5, 10), PALETTE.glasses, { x: 0.07 * side, y: 0.02, z: 0.17 }));
  }
  head.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 4), PALETTE.glasses, { y: 0.02, z: 0.175, rz: Math.PI / 2 }));
  // knitting needles
  const needles = new THREE.Group();
  needles.position.set(0, 0.7, 0.36);
  for (const side of [-1, 1]) {
    needles.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5), PALETTE.wood, { x: 0.05 * side, rz: 0.9 * side, rx: 0.3 }));
  }
  needles.add(mesh(new THREE.BoxGeometry(0.16, 0.1, 0.04), PALETTE.scarfA, { y: -0.06 })); // work in progress
  body.add(needles);
  g.add(blobShadow(0.5));
  g.userData = { body, head, needles };
  return g;
}

export function makeSheep() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const puffs = [[0, 0.5, 0, 0.32], [0.2, 0.55, 0.15, 0.24], [-0.2, 0.55, 0.15, 0.24], [0.2, 0.55, -0.18, 0.24], [-0.2, 0.55, -0.18, 0.24], [0, 0.68, 0, 0.26]];
  for (const [x, y, z, r] of puffs) body.add(mesh(new THREE.IcosahedronGeometry(r, 0), PALETTE.wool, { x, y, z }));
  const head = mesh(new THREE.BoxGeometry(0.2, 0.24, 0.26), PALETTE.sheepFace, { y: 0.6, z: 0.42 });
  body.add(head);
  for (const side of [-1, 1]) {
    body.add(mesh(new THREE.BoxGeometry(0.12, 0.05, 0.07), PALETTE.sheepFace, { x: 0.15 * side, y: 0.66, z: 0.38, rz: -0.4 * side }));
    for (const front of [-1, 1]) {
      body.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 5), PALETTE.sheepFace, { x: 0.15 * side, y: 0.16, z: 0.18 * front }));
    }
  }
  body.add(mesh(new THREE.IcosahedronGeometry(0.11, 0), PALETTE.wool, { y: 0.78, z: 0.36 })); // fringe
  g.add(blobShadow(0.45));
  g.userData = { body };
  return g;
}

export function makeCat() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  body.add(mesh(new THREE.CapsuleGeometry(0.13, 0.32, 3, 7), PALETTE.cat, { y: 0.2, rx: Math.PI / 2 }));
  const head = new THREE.Group();
  head.position.set(0, 0.36, 0.26);
  body.add(head);
  head.add(mesh(new THREE.IcosahedronGeometry(0.13, 1), PALETTE.cat));
  for (const side of [-1, 1]) {
    head.add(mesh(new THREE.ConeGeometry(0.05, 0.1, 4), PALETTE.catDark, { x: 0.08 * side, y: 0.12, rz: -0.2 * side }));
    head.add(mesh(new THREE.SphereGeometry(0.02, 5, 4), 0x2a2a2a, { x: 0.05 * side, y: 0.02, z: 0.11 }));
    for (const front of [-1, 1]) {
      body.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 5), PALETTE.cat, { x: 0.08 * side, y: 0.08, z: 0.14 * front }));
    }
  }
  const tail = mesh(new THREE.CapsuleGeometry(0.03, 0.34, 2, 5), PALETTE.catDark, { y: 0.36, z: -0.3, rx: -0.6 });
  body.add(tail);
  g.add(blobShadow(0.3));
  g.userData = { body, head, tail };
  return g;
}

export function makeLivingRoom() {
  const room = new THREE.Group();
  const SIZE = 14;
  // plank floor with alternating vertex-free stripes
  for (let i = 0; i < SIZE; i++) {
    const plank = mesh(new THREE.BoxGeometry(1, 0.1, SIZE), i % 2 ? PALETTE.floor : PALETTE.floorDark, { x: i - SIZE / 2 + 0.5, y: -0.05 });
    plank.castShadow = false;
    room.add(plank);
  }
  // two low cutaway walls
  room.add(mesh(new THREE.BoxGeometry(SIZE, 1.2, 0.3), PALETTE.wall, { y: 0.6, z: -SIZE / 2 }));
  room.add(mesh(new THREE.BoxGeometry(0.3, 1.2, SIZE), PALETTE.wall, { x: -SIZE / 2, y: 0.6 }));
  room.add(mesh(new THREE.BoxGeometry(SIZE, 0.12, 0.35), PALETTE.wood, { y: 1.2, z: -SIZE / 2 }));
  room.add(mesh(new THREE.BoxGeometry(0.35, 0.12, SIZE), PALETTE.wood, { x: -SIZE / 2, y: 1.2 }));
  // rug
  const rug = mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.03, 24), PALETTE.rugTrim, { x: -2, y: 0.015, z: -2 });
  room.add(rug);
  room.add(mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.035, 24), PALETTE.rug, { x: -2, y: 0.02, z: -2 }));
  // armchair (the scarf's anchor)
  const chair = new THREE.Group();
  chair.position.set(-4.5, 0, -4.5);
  chair.rotation.y = Math.PI / 4;
  chair.add(mesh(new THREE.BoxGeometry(1.3, 0.45, 1.1), PALETTE.chair, { y: 0.3 }));
  chair.add(mesh(new THREE.BoxGeometry(1.3, 1.0, 0.3), PALETTE.chair, { y: 0.8, z: -0.45 }));
  for (const side of [-1, 1]) chair.add(mesh(new THREE.BoxGeometry(0.25, 0.7, 1.1), PALETTE.chair, { x: 0.6 * side, y: 0.45 }));
  chair.add(mesh(new THREE.BoxGeometry(1.0, 0.12, 0.85), 0x86ab8b, { y: 0.56, z: 0.05 }));
  room.add(chair);
  // side table with lamp
  room.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 10), PALETTE.wood, { x: -6, y: 0.75, z: -2.5 }));
  room.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.75, 6), PALETTE.wood, { x: -6, y: 0.38, z: -2.5 }));
  room.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 5), PALETTE.glasses, { x: -6, y: 1.0, z: -2.5 }));
  room.add(mesh(new THREE.ConeGeometry(0.32, 0.38, 8, 1, true), PALETTE.lampShade, { x: -6, y: 1.35, z: -2.5 }));
  // plant
  room.add(mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.45, 8), PALETTE.pot, { x: 5.8, y: 0.22, z: -5.8 }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    room.add(mesh(new THREE.ConeGeometry(0.15, 0.9, 4), PALETTE.plant, { x: 5.8 + Math.cos(a) * 0.12, y: 0.8, z: -5.8 + Math.sin(a) * 0.12, rx: Math.sin(a) * 0.35, rz: -Math.cos(a) * 0.35 }));
  }
  // basket of yarn balls
  room.add(mesh(new THREE.CylinderGeometry(0.45, 0.38, 0.35, 10), PALETTE.wood, { x: -3, y: 0.17, z: -6 }));
  [[PALETTE.scarfA, -0.15, 0], [PALETTE.scarfB, 0.15, 0.05], [PALETTE.scarfC, 0, -0.15]].forEach(([c, dx, dz]) =>
    room.add(mesh(new THREE.IcosahedronGeometry(0.18, 1), c, { x: -3 + dx, y: 0.42, z: -6 + dz })));
  room.userData = { size: SIZE, anchor: new THREE.Vector3(-4.0, 0, -4.0) };
  return room;
}
