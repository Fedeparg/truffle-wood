// Props and buildings. Metres, origin on ground, front faces +Z.
import * as THREE from 'three';
import { PALETTE, Builder, mesh, blobShadow, glowMat } from './palette.js';

const P = PALETTE;
const PI = Math.PI;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, n = 20) => new THREE.CylinderGeometry(rt, rb, h, Math.max(n, 12));
const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const sph = (r) => new THREE.SphereGeometry(r, 28, 18);

function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

// ------------------------------------------------------------------ yarn / wheel
export function makeYarnBall(color = P.scarfA) {
  const g = new THREE.Group();
  const b = new Builder();
  const light = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.25).getHex();
  b.add(ico(0.08, 1), color, { y: 0.08, j: 0.004 });
  for (const [rx, rz] of [[0, 0], [1.1, 0.5], [0.4, 1.3]]) b.add(new THREE.TorusGeometry(0.083, 0.008, 4, 14), light, { y: 0.08, rx: rx + PI / 2, rz });
  b.add(new THREE.TorusGeometry(0.04, 0.006, 4, 8, PI * 1.2), color, { x: 0.09, y: 0.03, rx: PI / 2 }); // loose end
  g.add(b.build());
  g.add(blobShadow(0.09));
  return g;
}

export function makeSpinningWheel() {
  const g = new THREE.Group();
  const frame = new Builder();
  frame.add(box(0.7, 0.05, 0.3), P.wood, { y: 0.4, z: 0 }); // bench
  for (const [x, z] of [[-0.3, 0.1], [0.3, 0.1], [-0.3, -0.1], [0.3, -0.1]]) frame.add(cyl(0.025, 0.035, 0.4, 6), P.woodDark, { x, y: 0.2, z, rx: z > 0 ? 0.12 : -0.12 });
  frame.add(box(0.3, 0.025, 0.12), P.woodLight, { x: -0.1, y: 0.07, z: 0.18, rx: 0.15 }); // treadle
  frame.add(cyl(0.012, 0.012, 0.3, 4), P.woodDark, { x: -0.1, y: 0.22, z: 0.18, rx: 0.1 });
  // mother-of-all with flyer on the left
  frame.add(box(0.28, 0.04, 0.05), P.wood, { x: 0.2, y: 0.62 });
  frame.add(box(0.04, 0.2, 0.04), P.woodDark, { x: 0.3, y: 0.52 });
  frame.add(box(0.04, 0.15, 0.04), P.woodDark, { x: 0.1, y: 0.52 });
  frame.add(cyl(0.012, 0.012, 0.24, 4), P.woodLight, { x: 0.2, y: 0.66, rz: PI / 2 }); // flyer spindle
  frame.add(new THREE.TorusGeometry(0.07, 0.008, 4, 10), P.woodLight, { x: 0.2, y: 0.66, ry: PI / 2 });
  frame.add(cyl(0.04, 0.03, 0.1, 6), P.wool, { x: 0.28, y: 0.66, rz: PI / 2, j: 0.005 }); // bobbin of yarn
  frame.add(cyl(0.015, 0.02, 0.3, 4), P.woodDark, { x: -0.25, y: 0.58 }); // distaff stem
  frame.add(ico(0.07, 1), P.wool, { x: -0.25, y: 0.76, j: 0.012 }); // wool on distaff
  // wheel supports
  frame.add(box(0.05, 0.5, 0.05), P.woodDark, { x: -0.05, y: 0.62, z: 0.14 });
  frame.add(box(0.05, 0.5, 0.05), P.woodDark, { x: -0.05, y: 0.62, z: -0.14 });
  g.add(frame.build());

  // wheel (spins around z-axis; sits in the xy plane)
  const wheel = new THREE.Group();
  wheel.position.set(-0.05, 0.75, 0.2);
  const wb = new Builder();
  wb.add(new THREE.TorusGeometry(0.34, 0.025, 5, 20), P.wood);
  wb.add(new THREE.TorusGeometry(0.3, 0.008, 4, 20), P.woodLight);
  for (let i = 0; i < 8; i++) wb.add(cyl(0.008, 0.008, 0.64, 4), P.woodLight, { rz: (i / 8) * PI });
  wb.add(cyl(0.04, 0.04, 0.07, 8), P.woodDark, { rx: PI / 2 });
  wb.add(sph(0.025, 5, 4), P.mustard, { x: 0.29, z: 0.03 }); // handle knob
  wheel.add(wb.build());
  g.add(wheel);
  g.add(blobShadow(0.55));
  g.userData = { wheel, spot: new THREE.Vector3(0.35, 0, 0.6), woolSpot: new THREE.Vector3(-0.25, 0.8, 0), yarnSpot: new THREE.Vector3(0.28, 0.66, 0.1), spinAxis: 'z' };
  return g;
}

// ------------------------------------------------------------------ garden
export function makeFence(lengthM = 4) {
  const g = new THREE.Group();
  const b = new Builder();
  const n = Math.max(1, Math.round(lengthM / 1.2));
  const step = lengthM / n;
  const r = rng(Math.round(lengthM * 7));
  for (let i = 0; i <= n; i++) {
    const x = -lengthM / 2 + i * step;
    b.add(box(0.1, 0.95 + r() * 0.1, 0.1), P.wood, { x, y: 0.47, ry: r() * 0.3, rz: (r() - 0.5) * 0.06, j: 0.008, seed: i });
    b.add(cyl(0.001, 0.07, 0.07, 4), P.woodLight, { x, y: 1.0 });
  }
  for (let i = 0; i < n; i++) {
    const x = -lengthM / 2 + (i + 0.5) * step;
    for (const y of [0.35, 0.7]) b.add(box(step + 0.04, 0.07, 0.045), P.woodLight, { x, y, z: 0.06, rz: (r() - 0.5) * 0.04, j: 0.005, seed: i * 3 });
  }
  g.add(b.build());
  return g;
}

export function makeTree(seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed);
  const b = new Builder();
  b.add(cyl(0.16, 0.3, 2.4, 7), P.wood, { y: 1.2, j: 0.03, seed });
  for (let i = 0; i < 3; i++) { // roots
    const a = (i / 3) * PI * 2 + r();
    b.add(cyl(0.04, 0.12, 0.5, 5), P.wood, { x: Math.cos(a) * 0.28, y: 0.1, z: Math.sin(a) * 0.28, rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9 });
  }
  b.add(cyl(0.05, 0.08, 1.0, 5), P.woodDark, { x: 0.35, y: 2.3, rz: -0.9 }); // branch
  const greens = [P.leaf, P.leafDark, P.leafLight];
  const blobs = [[0, 3.6, 0, 1.5], [0.9, 3.0, 0.3, 1.0], [-0.9, 3.1, -0.2, 1.1], [0.2, 4.5, -0.1, 0.9], [-0.3, 3.2, 0.9, 0.9], [0.4, 3.0, -0.9, 0.9]];
  blobs.forEach(([x, y, z, rad], i) => b.add(ico(rad, 1), greens[i % 3], { x, y, z, j: 0.1, seed: seed + i }));
  for (let i = 0; i < 5; i++) { // apples
    const a = r() * PI * 2;
    b.add(sph(0.07, 5, 4), P.scarfA, { x: Math.cos(a) * 1.2, y: 2.9 + r() * 0.8, z: Math.sin(a) * 1.2 });
  }
  g.add(b.build());
  g.add(blobShadow(1.4));
  return g;
}

export function makeBush(seed = 1) {
  const g = new THREE.Group();
  const b = new Builder();
  const r = rng(seed + 4);
  [[0, 0.4, 0, 0.5], [0.45, 0.3, 0.1, 0.38], [-0.4, 0.32, 0.1, 0.4], [0.05, 0.3, 0.4, 0.36], [0.05, 0.62, -0.05, 0.36]].forEach(([x, y, z, rad], i) =>
    b.add(ico(rad, 1), i % 2 ? P.leafDark : P.leaf, { x, y, z, j: 0.05, seed: seed + i }));
  for (let i = 0; i < 6; i++) {
    const a = r() * PI * 2;
    b.add(sph(0.04, 5, 4), P.scarfA, { x: Math.cos(a) * 0.55, y: 0.35 + r() * 0.3, z: Math.sin(a) * 0.45 + 0.1 });
  }
  g.add(b.build());
  g.add(blobShadow(0.7));
  return g;
}

export function makeRock(seed = 1) {
  const g = new THREE.Group();
  const b = new Builder();
  b.add(ico(0.6, 1), P.stone, { y: 0.35, s: [1.2, 0.8, 1], j: 0.08, seed });
  b.add(ico(0.35, 1), P.stoneDark, { x: 0.6, y: 0.2, z: 0.2, s: [1, 0.8, 1], j: 0.05, seed: seed + 1 });
  b.add(ico(0.2, 1), P.stone, { x: -0.55, y: 0.12, z: 0.35, j: 0.03, seed: seed + 2 });
  b.add(ico(0.3, 1), P.leafLight, { x: -0.1, y: 0.72, z: 0.0, s: [1, 0.3, 1], j: 0.04, seed: seed + 3 }); // moss
  g.add(b.build());
  g.add(blobShadow(0.9));
  return g;
}

export function makeFlowers(seed = 1) {
  const g = new THREE.Group();
  const b = new Builder();
  const r = rng(seed + 11);
  const cols = [P.scarfA, P.scarfB, P.dressRose, P.scarfC, P.apron];
  for (let i = 0; i < 9; i++) {
    const a = r() * PI * 2;
    const d = Math.sqrt(r()) * 0.55;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.22 + r() * 0.2;
    b.add(cyl(0.007, 0.01, h, 3), P.leaf, { x, y: h / 2, z });
    b.add(new THREE.ConeGeometry(0.05, 0.1, 3), P.leaf, { x, y: 0.05, z, ry: r() * 3 });
    const c = cols[i % cols.length];
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * PI * 2;
      b.add(sph(0.035, 5, 4), c, { x: x + Math.cos(pa) * 0.04, y: h + 0.01, z: z + Math.sin(pa) * 0.04, s: [1, 0.5, 1] });
    }
    b.add(sph(0.025, 5, 4), P.mustard, { x, y: h + 0.025, z });
  }
  g.add(b.build());
  return g;
}

export function makeGardenGnome() {
  const g = new THREE.Group();
  const b = new Builder();
  b.add(cyl(0.11, 0.14, 0.26, 8), P.scarfC, { y: 0.2, j: 0.01 }); // coat
  b.add(box(0.22, 0.03, 0.04), P.woodDark, { y: 0.17, z: 0.115 }); // belt
  b.add(box(0.04, 0.04, 0.012), P.mustard, { y: 0.17, z: 0.14 }); // buckle
  for (const s of [-1, 1]) {
    b.add(sph(0.045, 6, 4), P.woodDark, { x: 0.06 * s, y: 0.035, z: 0.04, s: [1, 0.8, 1.4] }); // boots
    b.add(cyl(0.03, 0.03, 0.08, 5), P.scarfC, { x: 0.06 * s, y: 0.08 });
    b.add(cyl(0.028, 0.025, 0.16, 5), P.scarfC, { x: 0.14 * s, y: 0.26, z: 0.05, rz: 0.5 * s, rx: -0.5 }); // arms
    b.add(sph(0.03, 5, 4), P.skin, { x: 0.18 * s, y: 0.19, z: 0.1 });
  }
  b.add(sph(0.095, 7, 5), P.skin, { y: 0.4, z: 0.005 }); // head
  b.add(sph(0.025, 5, 4), P.blush, { y: 0.39, z: 0.09, s: [1.1, 0.9, 1] }); // nose
  for (const s of [-1, 1]) b.add(sph(0.01, 4, 3), P.charcoal, { x: 0.035 * s, y: 0.43, z: 0.085 });
  b.add(new THREE.ConeGeometry(0.1, 0.32, 8), P.scarfA, { y: 0.63, z: -0.02, rx: -0.2, j: 0.01 }); // hat
  b.add(cyl(0.11, 0.11, 0.025, 8), P.scarfA, { y: 0.47, z: 0.005 });
  b.add(sph(0.025, 5, 4), P.apron, { y: 0.78, z: -0.08 }); // pompom
  b.add(new THREE.ConeGeometry(0.1, 0.24, 8), P.wool, { y: 0.31, z: 0.06, rx: PI, s: [1, 1, 0.8], j: 0.01 });
  g.add(b.build());
  g.add(blobShadow(0.2));
  g.scale.setScalar(1.0);
  return g;
}

// ------------------------------------------------------------------ furniture
export function makeArmchair() {
  const g = new THREE.Group();
  const b = new Builder();
  b.add(box(1.0, 0.38, 0.95), P.chair, { y: 0.34, j: 0.015 }); // seat base
  b.add(box(0.85, 0.12, 0.8), 0x86ab8b, { y: 0.58, z: 0.04, j: 0.012, seed: 2 }); // cushion
  b.add(box(1.1, 0.95, 0.24), P.chair, { y: 0.88, z: -0.4, rx: -0.08, j: 0.015, seed: 3 }); // back
  b.add(sph(0.2, 7, 5), P.chair, { y: 1.38, z: -0.43, s: [2.5, 0.5, 0.7] }); // roll top
  for (const s of [-1, 1]) {
    b.add(box(0.2, 0.5, 0.95), P.chair, { x: 0.55 * s, y: 0.52, j: 0.015, seed: 4 });
    b.add(cyl(0.12, 0.12, 0.95, 8), 0x86ab8b, { x: 0.55 * s, y: 0.8, rx: PI / 2 }); // rolled arm
    b.add(cyl(0.05, 0.035, 0.18, 5), P.woodDark, { x: 0.45 * s, y: 0.09, z: 0.38 * 1 });
    b.add(cyl(0.05, 0.035, 0.18, 5), P.woodDark, { x: 0.45 * s, y: 0.09, z: -0.38 });
  }
  for (let i = 0; i < 6; i++) b.add(sph(0.025, 5, 4), P.leafDark, { x: -0.3 + (i % 3) * 0.3, y: 0.85 + Math.floor(i / 3) * 0.28, z: -0.27 }); // tufting buttons
  b.add(box(0.5, 0.03, 0.4), P.apron, { y: 1.08, z: -0.3, rx: -0.08 }); // doily
  b.add(box(0.3, 0.14, 0.12), P.mustard, { x: 0.22, y: 0.7, z: -0.1, rz: 0.3, ry: 0.4, j: 0.01 }); // cushion
  g.add(b.build());
  g.add(blobShadow(0.9));
  return g;
}

/** A little rocking chair, handy for dozing grannies. Seat top ~0.45 m. userData.rocker rocks. */
export function makeRockingChair() {
  const g = new THREE.Group();
  const rocker = new THREE.Group();
  const b = new Builder();
  b.add(box(0.5, 0.06, 0.5), P.woodLight, { y: 0.4, j: 0.005 });
  b.add(box(0.46, 0.08, 0.4), P.dressRose, { y: 0.46, z: 0.02, j: 0.01 }); // cushion
  b.add(box(0.5, 0.65, 0.05), P.woodLight, { y: 0.8, z: -0.23, rx: -0.15, j: 0.005 });
  for (let i = 0; i < 4; i++) b.add(cyl(0.012, 0.012, 0.5, 4), P.wood, { x: -0.15 + i * 0.1, y: 0.8, z: -0.24, rx: -0.15 });
  for (const s of [-1, 1]) {
    b.add(cyl(0.025, 0.025, 0.4, 5), P.wood, { x: 0.23 * s, y: 0.24, z: 0.18 });
    b.add(cyl(0.025, 0.025, 0.4, 5), P.wood, { x: 0.23 * s, y: 0.24, z: -0.2 });
    b.add(cyl(0.025, 0.025, 0.3, 5), P.wood, { x: 0.23 * s, y: 0.6, z: 0.15, rx: 0.1 }); // arm post
    b.add(box(0.06, 0.04, 0.45), P.woodLight, { x: 0.23 * s, y: 0.75, z: 0 }); // armrest
    // curved runner: arc of a torus lying in yz plane
    b.add(new THREE.TorusGeometry(0.9, 0.025, 4, 16, 0.7), P.woodDark, { x: 0.23 * s, y: 0.92, ry: PI / 2, rz: PI / 2 + PI + 0.35 - 0.0 + 0, s: [1, 1, 1] });
  }
  rocker.add(b.build());
  g.add(rocker);
  g.add(blobShadow(0.5));
  g.userData = { rocker, seatY: 0.46 };
  return g;
}

export function makeWashingLine() {
  const g = new THREE.Group();
  const b = new Builder();
  const L = 4;
  for (const s of [-1, 1]) {
    b.add(cyl(0.04, 0.05, 2.0, 6), P.wood, { x: (L / 2) * s, y: 1.0, rz: 0.04 * s, j: 0.006 });
    b.add(box(0.5, 0.05, 0.05), P.wood, { x: (L / 2) * s, y: 1.85 });
  }
  const sag = (x) => 1.8 - 0.18 * (1 - Math.pow(x / (L / 2), 2));
  for (let i = 0; i < 12; i++) {
    const x0 = -L / 2 + (i / 12) * L, x1 = -L / 2 + ((i + 1) / 12) * L;
    const y0 = sag(x0), y1 = sag(x1);
    b.add(cyl(0.006, 0.006, Math.hypot(x1 - x0, y1 - y0), 3), P.stoneDark, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rz: PI / 2 + Math.atan2(y1 - y0, x1 - x0) });
  }
  // clothes
  const hang = (x, geo, col, dy, o = {}) => { b.add(geo, col, { x, y: sag(x) - dy, ...o }); b.add(box(0.03, 0.06, 0.03), P.woodLight, { x: x - 0.02, y: sag(x), }); };
  hang(-1.4, box(0.5, 0.55, 0.03), P.scarfB, 0.28, { j: 0.01 }); // shirt
  b.add(box(0.2, 0.12, 0.03), P.scarfB, { x: -1.72, y: sag(-1.4) - 0.1, rz: 0.4 });
  b.add(box(0.2, 0.12, 0.03), P.scarfB, { x: -1.08, y: sag(-1.4) - 0.1, rz: -0.4 });
  hang(-0.4, box(0.1, 0.3, 0.03), P.scarfA, 0.16, { rz: 0.05 }); // sock
  hang(-0.1, box(0.1, 0.3, 0.03), P.scarfC, 0.16, { rz: -0.05 });
  hang(0.7, box(0.45, 0.4, 0.03), P.apron, 0.22, { j: 0.01 }); // giant bloomers
  b.add(box(0.18, 0.2, 0.03), P.apron, { x: 0.58, y: sag(0.7) - 0.5 });
  b.add(box(0.18, 0.2, 0.03), P.apron, { x: 0.82, y: sag(0.7) - 0.5 });
  hang(1.5, box(0.6, 0.35, 0.03), P.dressRose, 0.2, { j: 0.01 }); // tea towel
  g.add(b.build());
  return g;
}

export function makeWoolBasket() {
  const g = new THREE.Group();
  const b = new Builder();
  b.add(cyl(0.34, 0.28, 0.4, 10), P.woodLight, { y: 0.2, j: 0.008 });
  for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(0.31 + i * 0.01, 0.018, 4, 14), i % 2 ? P.wood : P.woodDark, { y: 0.06 + i * 0.1, rx: PI / 2 });
  b.add(new THREE.TorusGeometry(0.35, 0.03, 5, 14), P.woodDark, { y: 0.4, rx: PI / 2 }); // rim
  b.add(cyl(0.28, 0.28, 0.02, 10), P.woodDark, { y: 0.02 });
  g.add(b.build());
  const fill = new THREE.Group();
  const fb = new Builder();
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const a = i === 0 ? 0 : (i / 9) * PI * 2;
    const d = i === 0 ? 0 : 0.16;
    fb.add(ico(0.15, 1), P.wool, { x: Math.cos(a) * d, y: 0.04 + r() * 0.06, z: Math.sin(a) * d, j: 0.02, seed: i });
  }
  for (let i = 0; i < 4; i++) fb.add(ico(0.12, 1), P.wool, { x: (r() - 0.5) * 0.2, y: 0.18, z: (r() - 0.5) * 0.2, j: 0.02, seed: 20 + i });
  fill.add(fb.build());
  fill.position.y = 0.3;
  g.add(fill);
  g.add(blobShadow(0.4));
  function setFill(f) {
    const v = Math.max(0, Math.min(1, f));
    g.userData.fill = v;
    fill.visible = v > 0.02;
    fill.scale.set(0.6 + 0.4 * v, 0.2 + 0.9 * v, 0.6 + 0.4 * v);
    fill.position.y = 0.12 + 0.2 * v;
  }
  g.userData = { fill: 0, setFill };
  setFill(0.5);
  return g;
}

export function makeMilkSaucer() {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.09, 0], [0.12, 0.015], [0.17, 0.045], [0.165, 0.05], [0.115, 0.025], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(pts, 14), P.apron));
  g.add(mesh(new THREE.TorusGeometry(0.165, 0.007, 3, 14), P.scarfC, { y: 0.047, rx: PI / 2, shadow: false }));
  g.add(mesh(cyl(0.125, 0.125, 0.01, 14), P.wool, { y: 0.032, shadow: false }));
  g.add(mesh(sph(0.02, 4, 3), P.wool, { x: 0.05, y: 0.04, z: 0.03, s: [1, 0.3, 1], shadow: false }));
  g.add(blobShadow(0.2));
  return g;
}

// ------------------------------------------------------------------ buildings
export function makeShed() {
  const g = new THREE.Group();
  const b = new Builder();
  const W = 2.4, D = 1.8, H = 2.0;
  for (let i = 0; i < 12; i++) b.add(box(W / 12 + 0.01, H, 0.08), i % 2 ? P.wood : P.woodDark, { x: -W / 2 + (i + 0.5) * (W / 12), y: H / 2, z: D / 2 - 0.04, j: 0.006, seed: i });
  for (let i = 0; i < 9; i++) b.add(box(W / 12, H, 0.08), i % 2 ? P.wood : P.woodDark, { x: -W / 2 + (i + 0.5) * (W / 9), y: H / 2, z: -D / 2 + 0.04 });
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) b.add(box(0.08, H, D / 8), i % 2 ? P.wood : P.woodDark, { x: (W / 2 - 0.04) * s, y: H / 2, z: -D / 2 + (i + 0.5) * (D / 8) });
  // door and window
  b.add(box(0.8, 1.6, 0.05), P.woodLight, { x: -0.5, y: 0.8, z: D / 2 + 0.03 });
  b.add(box(0.07, 1.6, 0.06), P.woodDark, { x: -0.5, y: 0.8, z: D / 2 + 0.05 });
  b.add(box(0.8, 0.07, 0.06), P.woodDark, { x: -0.5, y: 1.3, z: D / 2 + 0.05 });
  b.add(box(0.8, 0.07, 0.06), P.woodDark, { x: -0.5, y: 0.3, z: D / 2 + 0.05 });
  b.add(sph(0.035, 5, 4), P.mustard, { x: -0.2, y: 0.8, z: D / 2 + 0.08 });
  b.add(box(0.07, 0.09, 0.03), P.stoneDark, { x: -0.2, y: 0.68, z: D / 2 + 0.08 }); // padlock
  b.add(box(0.6, 0.5, 0.04), P.glass, { x: 0.6, y: 1.3, z: D / 2 + 0.03 });
  for (const [w, h, x, y] of [[0.7, 0.05, 0.6, 1.3], [0.05, 0.6, 0.6, 1.3], [0.7, 0.05, 0.6, 1.05], [0.7, 0.05, 0.6, 1.55], [0.05, 0.6, 0.3, 1.3], [0.05, 0.6, 0.9, 1.3]]) b.add(box(w, h, 0.06), P.apron, { x, y, z: D / 2 + 0.05 });
  // lean-to roof
  b.add(box(W + 0.5, 0.08, D + 0.5), P.roofRed2, { y: H + 0.12, rx: 0.12, j: 0.01 });
  for (let i = 0; i < 4; i++) b.add(box(W + 0.5, 0.04, 0.3), i % 2 ? P.roofRed : P.roofRed2, { y: H + 0.2 - i * 0.07 + 0.12, z: -0.7 + i * 0.5, rx: 0.12 });
  // prop: bucket and watering can and leaning spade
  b.add(cyl(0.13, 0.1, 0.25, 8), P.stoneDark, { x: 1.4, y: 0.125, z: 0.7 });
  b.add(new THREE.TorusGeometry(0.12, 0.01, 3, 8, PI), P.stone, { x: 1.4, y: 0.25, z: 0.7 });
  b.add(cyl(0.015, 0.015, 1.1, 4), P.woodLight, { x: 1.35, y: 0.5, z: D / 2 + 0.12, rz: 0.2 });
  b.add(box(0.2, 0.25, 0.02), P.stoneDark, { x: 1.2, y: 0.05, z: D / 2 + 0.13, rz: 0.2 });
  g.add(b.build());
  g.add(blobShadow(1.8));
  return g;
}

export function makeCar() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const b = new Builder();
  const C = P.mustard, C2 = 0xc99a35;
  b.add(box(1.5, 0.5, 3.4), C, { y: 0.65, j: 0.015 }); // lower body
  b.add(box(1.48, 0.12, 3.35), C2, { y: 0.4 });
  b.add(box(1.4, 0.65, 1.7), C, { y: 1.15, z: -0.3, j: 0.015, seed: 2 }); // cabin
  b.add(box(1.45, 0.1, 1.8), C2, { y: 1.52, z: -0.3, j: 0.01 }); // roof
  for (const s of [-1, 1]) {
    b.add(box(0.02, 0.4, 0.8), P.glass, { x: 0.71 * s, y: 1.2, z: 0.05 });
    b.add(box(0.02, 0.4, 0.6), P.glass, { x: 0.71 * s, y: 1.2, z: -0.75 });
    b.add(box(0.5, 0.35, 0.02), P.glass, { x: 0.45 * s, y: 1.2, z: 0.57, rx: -0.25 });
    b.add(sph(0.12, 6, 5), P.apron, { x: 0.52 * s, y: 0.75, z: 1.72, s: [1, 1, 0.6] }); // headlamps
    b.add(sph(0.06, 5, 4), P.scarfA, { x: 0.58 * s, y: 0.72, z: -1.72, s: [1, 1, 0.6] }); // tail lamps
    b.add(box(0.5, 0.35, 0.1), C, { x: 0.78 * s, y: 0.52, z: 1.1, j: 0.01 }); // mudguards
    b.add(box(0.5, 0.35, 0.1), C, { x: 0.78 * s, y: 0.52, z: -1.1, j: 0.01 });
  }
  b.add(box(0.8, 0.35, 0.02), P.glass, { y: 1.2, z: -1.17, rx: 0.2 }); // rear window
  b.add(box(1.5, 0.08, 0.15), P.stone, { y: 0.35, z: 1.75 }); // bumpers
  b.add(box(1.5, 0.08, 0.15), P.stone, { y: 0.35, z: -1.75 });
  b.add(box(0.5, 0.25, 0.05), P.charcoal, { y: 0.62, z: 1.72 }); // grille
  for (let i = 0; i < 4; i++) b.add(box(0.5, 0.012, 0.06), P.stone, { y: 0.55 + i * 0.06, z: 1.72 });
  b.add(box(1.2, 0.05, 0.9), P.woodDark, { y: 1.6, z: -0.3 }); // roof rack
  b.add(box(0.5, 0.3, 0.4), P.dressTeal, { x: 0.2, y: 1.8, z: -0.3, ry: 0.2, j: 0.01 }); // suitcase
  body.add(b.build());
  const wheels = [];
  for (const sx of [-1, 1]) for (const z of [1.1, -1.1]) {
    const w = new THREE.Group();
    w.position.set(0.8 * sx, 0.3, z);
    const wb = new Builder();
    wb.add(cyl(0.3, 0.3, 0.2, 12), P.charcoal, { rz: PI / 2 });
    wb.add(cyl(0.16, 0.16, 0.22, 8), P.stone, { rz: PI / 2 });
    wb.add(cyl(0.05, 0.05, 0.24, 6), P.stoneDark, { rz: PI / 2 });
    w.add(wb.build());
    g.add(w);
    wheels.push(w);
  }
  g.add(blobShadow(1.9));
  g.userData = { body, wheels };
  return g;
}

// ------------------------------------------------------------------ the cottage (exterior + walk-in interior)
const keep = (g) => { g.userData.keep = true; return g; };
const stoneGeo = () => keep(new THREE.IcosahedronGeometry(0.5, 2));
const tileGeo = () => keep(new THREE.CapsuleGeometry(0.1, 0.3, 3, 8));
const GLASS = glowMat(0xcfe8ef);
const WARM = glowMat(0xffe39a);
const FLAME = glowMat(0xffa23a);
const FLAME2 = glowMat(0xffd25a);

/** A wall run with rectangular openings. ax 'x' => runs along x at z=at; 'z' => along z at x=at. */
function wallRun(b, { ax, at, a, bb, T, y0 = 0.12, H, color, holes = [] }) {
  const piece = (u0, u1, v0, v1) => {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    if (ax === 'x') b.add(box(u1 - u0, v1 - v0, T), color, { x: u, y: v, z: at });
    else b.add(box(T, v1 - v0, u1 - u0), color, { x: at, y: v, z: u });
  };
  let cur = a;
  for (const h of [...holes].sort((p, q) => p.c - q.c)) {
    piece(cur, h.c - h.w / 2, y0, H);
    if (h.y0 > y0) piece(h.c - h.w / 2, h.c + h.w / 2, y0, h.y0);
    piece(h.c - h.w / 2, h.c + h.w / 2, h.y1, H);
    cur = h.c + h.w / 2;
  }
  piece(cur, bb, y0, H);
}

/** Window with frame, cross mullions, glowing pane. (x,z) centre of the wall; ax run axis; out = +1/-1 outward side. */
function windowAt(b, { ax, at, c, out, w = 1.2, y0 = 1.0, y1 = 2.0, T, shutters = true, flowers = true, seed = 1 }) {
  const cy = (y0 + y1) / 2, h = y1 - y0;
  const put = (u, v, su, sv, sd, off, col, o = {}) => { // su along wall, sd across wall
    if (ax === 'x') b.add(box(su, sv, sd), col, { x: c + u, y: v, z: at + out * off, ...o });
    else b.add(box(sd, sv, su), col, { x: at + out * off, y: v, z: c + u, ...o });
  };
  put(0, cy, w, h, 0.06, 0, GLASS); // pane
  for (const s of [-1, 1]) {
    put(s * (w / 2 + 0.05), cy, 0.12, h + 0.2, T + 0.1, 0, P.apron);
    put(0, s > 0 ? y1 + 0.05 : y0 - 0.05, w + 0.22, 0.12, T + 0.1, 0, P.apron);
  }
  put(0, cy, 0.06, h, 0.1, 0, P.apron); // mullions
  put(0, cy, w, 0.06, 0.1, 0, P.apron);
  put(0, y0 - 0.1, w + 0.4, 0.07, 0.3, T / 2 + 0.08, P.stone); // sill
  if (shutters) for (const s of [-1, 1]) {
    put(s * (w / 2 + 0.36), cy, 0.34, h + 0.12, 0.07, T / 2 + 0.05, P.leafDark, { ry: 0 });
    for (let i = 0; i < 4; i++) put(s * (w / 2 + 0.36), y0 + 0.2 + i * (h - 0.2) / 3, 0.2, 0.035, 0.09, T / 2 + 0.06, P.leaf);
  }
  if (flowers) { // flower box with blooms
    put(0, y0 - 0.22, w + 0.1, 0.22, 0.26, T / 2 + 0.2, P.wood);
    const cols = [P.scarfA, P.scarfB, P.dressRose, 0xffffff, P.scarfC];
    for (let i = 0; i < 7; i++) {
      const u = -w / 2 + 0.1 + i * ((w - 0.2) / 6);
      const o = T / 2 + 0.2;
      const pos = ax === 'x' ? { x: c + u, z: at + out * o } : { x: at + out * o, z: c + u };
      b.add(sph(0.1), i % 2 ? P.leaf : P.leafLight, { ...pos, y: y0 - 0.06, s: [1, 0.8, 1] });
      b.add(sph(0.055), cols[(i + seed) % cols.length], { ...pos, y: y0 + 0.04 + (i % 3) * 0.03 });
    }
  }
}

export function makeCottage() {
  const g = new THREE.Group();
  const W = 8, D = 6, H = 2.7, T = 0.28, FY = 0.16; // floor top at FY
  const RIDGE = H + 1.9;
  const cream = 0xf3e3c6;
  const fz = D / 2 - T / 2, sx = W / 2 - T / 2; // wall centre-lines
  const doorW = 1.2, doorH = 2.15;
  const win = { w: 1.2, y0: 1.0, y1: 2.0 };

  // ---- foundation + floor
  const base = new Builder();
  base.add(box(W + 0.5, 0.16, D + 0.5), P.stoneDark, { y: 0.08 });
  base.add(box(W - 0.1, 0.1, D - 0.1), P.woodLight, { y: FY - 0.05 });
  for (let i = 1; i < 12; i++) base.add(box(0.025, 0.012, D - 0.3), P.wood, { x: -W / 2 + i * (W / 12), y: FY + 0.005 }); // plank seams
  // lumpy stone footing outside (all around, a gap for the door)
  const stones = (ax, at, a, bb, out, gap) => {
    for (let row = 0; row < 2; row++) for (let u = a + 0.3 + row * 0.24; u < bb - 0.2; u += 0.5) {
      if (gap !== undefined && Math.abs(u - gap) < doorW / 2 + 0.3) continue;
      const sd = 0.22 + (Math.sin(u * 7.1 + row) * 0.5 + 0.5) * 0.06;
      const col = ((Math.round(u * 2) + row) % 3 === 0) ? P.stoneDark : P.stone;
      const o = { y: 0.3 + row * 0.33, s: [0.3 + sd * 0.4, 0.17, 0.12], j: 0.012, seed: Math.round(u * 10) + row };
      if (ax === 'x') base.add(stoneGeo(), col, { ...o, x: u, z: at + out * 0.0, s: [0.3 + sd * 0.4, 0.17, 0.2] });
      else base.add(stoneGeo(), col, { ...o, x: at, z: u, s: [0.2, 0.17, 0.3 + sd * 0.4] });
    }
  };
  stones('x', D / 2 + 0.02, -W / 2, W / 2, 1, 0);
  stones('x', -D / 2 - 0.02, -W / 2, W / 2, -1);
  stones('z', W / 2 + 0.02, -D / 2, D / 2, 1);
  stones('z', -W / 2 - 0.02, -D / 2, D / 2, -1);
  g.add(base.build());

  // ---- interior floor decor (room dressing)
  const room = new Builder();
  // oval rug (round, striped in scarf colours)
  const rug = [[1.55, P.rugTrim], [1.4, P.scarfA], [1.28, P.rug], [1.15, P.scarfB], [1.03, P.rug], [0.9, P.scarfC], [0.78, P.rugTrim]];
  rug.forEach(([r, c], i) => room.add(cyl(r, r, 0.022, 36), c, { x: 0.3, y: FY + 0.012 + i * 0.0035, z: 0.55, s: [1.45, 1, 1] }));
  // a sleeping cat blob on the rug edge? (kept as a soft orange cushion)
  room.add(sph(0.22), P.cat, { x: 1.7, y: FY + 0.08, z: 0.9, s: [1.4, 0.55, 1], j: 0.01 });
  room.add(sph(0.12), P.cat, { x: 2.0, y: FY + 0.1, z: 0.95, s: [1, 0.8, 1] });
  room.add(new THREE.ConeGeometry(0.04, 0.08, 4), P.catDark, { x: 1.96, y: FY + 0.2, z: 0.9 });
  room.add(new THREE.ConeGeometry(0.04, 0.08, 4), P.catDark, { x: 2.06, y: FY + 0.2, z: 1.0 });
  // wainscot panels inside
  const wain = (ax, at, a, bb, inward) => { // one run, skip door gap handled by caller
    const L = bb - a, u = (a + bb) / 2;
    if (ax === 'x') room.add(box(L, 0.9, 0.05), P.woodLight, { x: u, y: FY + 0.45, z: at });
    else room.add(box(0.05, 0.9, L), P.woodLight, { x: at, y: FY + 0.45, z: u });
  };
  const innerX = W / 2 - T, innerZ = D / 2 - T;
  wain('x', -innerZ + 0.025, -innerX, innerX);
  wain('x', innerZ - 0.025, -innerX, -doorW / 2 - 0.05);
  wain('x', innerZ - 0.025, doorW / 2 + 0.05, innerX);
  wain('z', -innerX + 0.025, -innerZ, innerZ);
  wain('z', innerX - 0.025, -innerZ, innerZ);
  for (const [ax, at, a, bb] of [['x', -innerZ + 0.04, -innerX, innerX], ['z', -innerX + 0.04, -innerZ, innerZ], ['z', innerX - 0.04, -innerZ, innerZ]]) { // chair rail
    if (ax === 'x') room.add(box(bb - a, 0.07, 0.09), P.wood, { y: FY + 0.92, z: at });
    else room.add(box(0.09, 0.07, bb - a), P.wood, { x: at, y: FY + 0.92, z: (a + bb) / 2 });
  }
  g.add(room.build());

  // ---- walls: separate groups so the game can cut away the ones facing the camera
  const walls = {};
  const mk = (name) => { walls[name] = new THREE.Group(); walls[name].name = 'wall_' + name; g.add(walls[name]); return new Builder({ ink: 0.035 }); };
  const timber = (b, ax, at, out, a, bb, openings) => {
    const put = (u, v, su, sv, sd, off, o = {}) => {
      if (ax === 'x') b.add(box(su, sv, sd), P.wood, { x: u, y: v, z: at + out * off, ...o });
      else b.add(box(sd, sv, su), P.wood, { x: at + out * off, y: v, z: u, ...o });
    };
    put((a + bb) / 2, H - 0.08, bb - a + 0.1, 0.18, T + 0.12, 0); // top plate
    put((a + bb) / 2, 0.82, bb - a, 0.12, T + 0.1, 0); // sill beam above stone base
    for (const u of [a + 0.06, bb - 0.06]) put(u, (H + 0.8) / 2, 0.16, H - 0.8 + 0.1, T + 0.12, 0);
    for (const o of openings) for (const s of [-1, 1]) {
      const u = o.c + s * (o.w / 2 + 0.7);
      if (u > a + 0.3 && u < bb - 0.3) put(u, (H + 0.8) / 2, 0.12, H - 0.8, T + 0.1, 0);
    }
  };

  // FRONT (+z): split in two pieces either side of the doorway (so the doorway is walkable)
  const colliders = [];
  const doorTop = new THREE.Group(); // lintel + porch hood: hidden while inside
  doorTop.name = 'doorTop';
  g.add(doorTop);
  const frontParts = {};
  for (const [name, sgn] of [['frontL', -1], ['frontR', 1]]) {
    const b = mk(name);
    const a0 = sgn < 0 ? -W / 2 : doorW / 2, b0 = sgn < 0 ? -doorW / 2 : W / 2;
    const holes = [{ c: sgn * 2.5, w: win.w, y0: win.y0, y1: win.y1 }];
    wallRun(b, { ax: 'x', at: fz, a: a0, bb: b0, T, H, color: cream, holes });
    timber(b, 'x', fz, 1, a0, b0, holes);
    windowAt(b, { ax: 'x', at: fz, c: sgn * 2.5, out: 1, T, seed: sgn > 0 ? 2 : 0 });
    b.add(box(0.14, doorH + 0.1, T + 0.14), P.wood, { x: sgn * (doorW / 2 + 0.07), y: doorH / 2 + 0.05, z: fz }); // door post
    if (sgn > 0) { // lantern, ivy
      b.add(box(0.14, 0.2, 0.14), WARM, { x: 1.0, y: 1.9, z: fz + 0.3 });
      b.add(box(0.06, 0.06, 0.25), P.charcoal, { x: 1.0, y: 2.05, z: fz + 0.15 });
      const rnd = rng(9);
      for (let i = 0; i < 14; i++) b.add(sph(0.14 + rnd() * 0.08), i % 3 ? P.leaf : P.leafDark, { x: W / 2 - 0.15 + (rnd() - 0.5) * 0.25, y: 0.9 + i * 0.13 + rnd() * 0.2, z: fz + 0.16, s: [1, 1, 0.6], j: 0.02, seed: i });
    }
    frontParts[name] = b;
    colliders.push({ name, nx: 0, nz: 1, min: [a0, D / 2 - T], max: [b0, D / 2] });
  }
  {
    const b = new Builder({ ink: 0.035 });
    b.add(box(doorW + 0.5, 0.18, T + 0.2), P.wood, { y: doorH + 0.1, z: fz });
    b.add(box(doorW + 0.5, H - doorH - 0.1, T), cream, { y: (doorH + H) / 2 + 0.05, z: fz });
    b.add(box(doorW + 0.9, 0.12, 0.5), P.roofRed2, { y: doorH + 0.5, z: fz + 0.3, rx: 0.35 }); // little porch hood
    for (const s of [-1, 1]) b.add(box(0.1, 0.5, 0.1), P.wood, { x: s * (doorW / 2 + 0.4), y: doorH + 0.2, z: fz + 0.15, rx: -0.5 });
    doorTop.add(b.build());
    const s = new Builder({ ink: 0.035 });
    s.add(box(doorW + 0.8, 0.14, 0.8), P.stone, { y: 0.07, z: D / 2 + 0.4 }); // step
    s.add(box(0.85, 0.03, 0.55), P.scarfA, { y: 0.16, z: D / 2 + 0.55 }); // welcome mat
    s.add(box(0.85, 0.032, 0.08), P.scarfB, { y: 0.16, z: D / 2 + 0.55 });
    g.add(s.build());
    const leaf = new Builder({ ink: 0.035 });
    leaf.add(box(doorW - 0.05, doorH - 0.05, 0.1), P.woodLight, { x: (doorW - 0.05) / 2, y: (doorH - 0.05) / 2 });
    for (let i = 0; i < 4; i++) leaf.add(box(doorW - 0.4, 0.03, 0.12), P.wood, { x: (doorW - 0.05) / 2, y: 0.4 + i * 0.5 });
    leaf.add(sph(0.045), P.mustard, { x: doorW - 0.2, y: 1.05, z: 0.08 });
    leaf.add(box(0.5, 0.38, 0.12), GLASS, { x: (doorW - 0.05) / 2, y: 1.6, z: 0.0 });
    const door = leaf.build();
    door.position.set(-doorW / 2, 0, fz - 0.05);
    door.rotation.y = 1.25; // swung open into the room
    walls.frontL.add(door);
  }
  for (const k of ['frontL', 'frontR']) walls[k].add(frontParts[k].build());
  // BACK (-z): window; fireplace stack is separate
  {
    const b = mk('back');
    const holes = [{ c: 1.4, w: win.w, y0: win.y0, y1: win.y1 }];
    wallRun(b, { ax: 'x', at: -fz, a: -W / 2, bb: W / 2, T, H, color: cream, holes });
    timber(b, 'x', -fz, -1, -W / 2, W / 2, holes);
    windowAt(b, { ax: 'x', at: -fz, c: 1.4, out: -1, T, shutters: true, flowers: false });
    walls.back.add(b.build());
    colliders.push({ name: 'back', nx: 0, nz: -1, min: [-W / 2, -D / 2], max: [W / 2, -D / 2 + T] });
  }
  // LEFT (-x) and RIGHT (+x)
  for (const [name, s] of [['left', -1], ['right', 1]]) {
    const b = mk(name);
    const holes = [{ c: s < 0 ? 0.4 : 1.2, w: win.w, y0: win.y0, y1: win.y1 }];
    wallRun(b, { ax: 'z', at: s * sx, a: -D / 2, bb: D / 2, T, H, color: cream, holes });
    timber(b, 'z', s * sx, s, -D / 2, D / 2, holes);
    windowAt(b, { ax: 'z', at: s * sx, c: holes[0].c, out: s, T, seed: 1 });
    walls[name].add(b.build());
    colliders.push({ name, nx: s, nz: 0, min: s < 0 ? [-W / 2, -D / 2] : [W / 2 - T, -D / 2], max: s < 0 ? [-W / 2 + T, D / 2] : [W / 2, D / 2] });
  }

  // ---- fireplace + chimney stack (stone), glowing fire
  const fp = new Builder({ ink: 0.035 });
  const fx = -1.7, fzc = -D / 2 + 0.28 + 0.38; // stack centre
  fp.add(box(1.5, 0.12, 0.95), P.stoneDark, { x: fx, y: FY + 0.06, z: fzc + 0.02 }); // hearth slab
  fp.add(box(1.3, 1.5, 0.8), P.stone, { x: fx, y: FY + 0.75, z: fzc }); // breast
  fp.add(box(1.0, H - FY - 1.5, 0.78), P.stone, { x: fx, y: (FY + 1.5 + H) / 2, z: fzc }); // lower stack (the upper part is in the roof group)
  for (let i = 0; i < 5; i++) fp.add(box(1.06, 0.04, 0.84), P.stoneDark, { x: fx, y: FY + 0.4 + i * 0.5, z: fzc }); // coursing bands
  fp.add(box(1.7, 0.1, 1.05), P.wood, { x: fx, y: FY + 1.5, z: fzc + 0.1 }); // mantel shelf
  fp.add(box(0.7, 0.6, 0.05), P.charcoal, { x: fx, y: FY + 0.45, z: fzc + 0.4 }); // firebox opening
  fp.add(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 20, 1, false, -PI / 2, PI), P.charcoal, { x: fx, y: FY + 0.75, z: fzc + 0.4, rx: PI / 2 }); // arch top
  for (let i = 0; i < 3; i++) fp.add(cyl(0.05, 0.05, 0.5, 12), P.woodDark, { x: fx - 0.1 + i * 0.1, y: FY + 0.2 + (i % 2) * 0.07, z: fzc + 0.32, rz: PI / 2, ry: 0.2 * (i - 1) }); // logs
  fp.add(new THREE.ConeGeometry(0.17, 0.5, 14), FLAME, { x: fx - 0.05, y: FY + 0.5, z: fzc + 0.36, ink: false });
  fp.add(new THREE.ConeGeometry(0.1, 0.32, 14), FLAME2, { x: fx + 0.1, y: FY + 0.42, z: fzc + 0.4 });
  // mantel objects: candlesticks, a framed photo, a clock, scarf drying
  fp.add(cyl(0.04, 0.05, 0.26, 12), P.mustard, { x: fx - 0.6, y: FY + 1.68, z: fzc + 0.15 });
  fp.add(cyl(0.012, 0.012, 0.07, 6), WARM, { x: fx - 0.6, y: FY + 1.85, z: fzc + 0.15 });
  fp.add(box(0.4, 0.5, 0.05), P.woodDark, { x: fx + 0.05, y: FY + 1.86, z: fzc + 0.25, rx: -0.1 });
  fp.add(box(0.32, 0.42, 0.02), 0xf5cf8a, { x: fx + 0.05, y: FY + 1.86, z: fzc + 0.28, rx: -0.1 });
  fp.add(cyl(0.12, 0.12, 0.12, 20), P.apron, { x: fx + 0.58, y: FY + 1.62, z: fzc + 0.15, rx: PI / 2 });
  fp.add(sph(0.045), P.charcoal, { x: fx + 0.58, y: FY + 1.62, z: fzc + 0.22 });
  g.add(fp.build());
  const fireLight = new THREE.PointLight(0xffa050, 6, 7, 1.6);
  fireLight.position.set(fx, FY + 0.9, fzc + 0.9);
  g.add(fireLight);

  // ---- furniture
  const chair = makeArmchair();
  chair.position.set(-0.55, FY, -0.7);
  chair.rotation.y = PI + 0.5;
  g.add(chair);
  { // gag: a cat asleep on the armchair, half-knitted scarf draped from its arm
    const cb = new Builder();
    cb.add(sph(0.26), P.cat, { y: 0.76, z: 0.0, s: [1.2, 0.6, 1.5], j: 0.01 });
    cb.add(sph(0.14), P.cat, { y: 0.78, z: 0.3, s: [1.1, 0.9, 1] });
    for (const s of [-1, 1]) cb.add(new THREE.ConeGeometry(0.045, 0.1, 4), P.catDark, { x: 0.08 * s, y: 0.92, z: 0.3 });
    cb.add(new THREE.TorusGeometry(0.2, 0.04, 10, 24, PI * 1.2), P.catDark, { y: 0.7, z: -0.2, rx: PI / 2, rz: 2.2 });
    for (let i = 0; i < 4; i++) cb.add(box(0.5, 0.02, 0.05), P.catDark, { y: 0.9 - Math.abs(i - 1.5) * 0.02, z: -0.12 + i * 0.1 });
    const colsS = [P.scarfA, P.scarfB, P.scarfC];
    for (let i = 0; i < 9; i++) cb.add(box(0.2, 0.12, 0.05), colsS[i % 3], { x: 0.6, y: 0.9 - i * 0.1 + (i > 6 ? 0.0 : 0), z: 0.35 + 0.02 * i, j: 0.004 });
    cb.add(box(0.22, 0.05, 0.4), P.scarfA, { x: 0.6, y: 0.05, z: 0.9 });
    cb.add(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 8), P.woodLight, { x: 0.5, y: 0.9, z: 0.1, rz: 0.5 });
    chair.add(cb.build());
  }
  const basket = makeWoolBasket();
  basket.position.set(0.4, FY, -1.5);
  g.add(basket);
  const yarnBalls = [[0.1, -1.2, P.scarfA], [0.75, -1.55, P.scarfB], [-0.1, -1.7, P.scarfC]].map(([x, z, c], i) => {
    const y = makeYarnBall(c); y.position.set(x, FY, z); y.rotation.y = i; g.add(y); return y;
  });
  const wheel = makeSpinningWheel();
  wheel.position.set(-2.55, FY, 0.4);
  wheel.rotation.y = -0.45 + PI / 2 * 0; // faces into the room
  g.add(wheel);
  const decor = new Builder();
  // stool beside the wheel
  decor.add(cyl(0.2, 0.22, 0.04, 20), P.woodLight, { x: -1.9, y: FY + 0.38, z: 0.75 });
  for (const [x, z] of [[-0.1, -0.1], [0.1, -0.1], [0, 0.12]]) decor.add(cyl(0.025, 0.03, 0.38, 10), P.wood, { x: -1.9 + x, y: FY + 0.19, z: 0.75 + z });
  // shelves on the right wall (back part)
  const sxw = W / 2 - T - 0.02;
  for (const y of [1.25, 1.85]) {
    decor.add(box(0.3, 0.06, 1.7), P.wood, { x: sxw - 0.15, y, z: -1.9 });
    for (const s of [-1, 1]) decor.add(box(0.06, 0.2, 0.2), P.woodDark, { x: sxw - 0.03, y: y - 0.12, z: -1.9 + s * 0.7 }); // brackets
  }
  [[-2.5, P.scarfA], [-2.2, P.scarfB], [-1.9, P.scarfC], [-1.6, P.dressRose], [-1.35, P.leaf]].forEach(([z, c], i) => decor.add(sph(0.11), c, { x: sxw - 0.15, y: 1.25 + 0.14, z, j: 0.006, seed: i })); // yarn balls
  [[-2.4, P.dressTeal, 0.3], [-2.05, P.scarfA, 0.24], [-1.8, P.mustard, 0.28], [-1.5, P.woodDark, 0.26]].forEach(([z, c, h]) => decor.add(box(0.2, h, 0.1), c, { x: sxw - 0.15, y: 1.85 + 0.03 + h / 2, z })); // books
  decor.add(cyl(0.1, 0.08, 0.2, 20), P.glass, { x: sxw - 0.15, y: 1.98, z: -1.15 }); // jar
  decor.add(sph(0.1), P.leafDark, { x: sxw - 0.15, y: 2.14, z: -1.15 });
  // small round table with teapot, under the back window
  decor.add(cyl(0.38, 0.38, 0.05, 28), P.woodLight, { x: 1.4, y: FY + 0.72, z: -2.3 });
  decor.add(cyl(0.05, 0.08, 0.7, 14), P.wood, { x: 1.4, y: FY + 0.35, z: -2.3 });
  decor.add(cyl(0.2, 0.2, 0.025, 20), P.wood, { x: 1.4, y: FY + 0.03, z: -2.3 });
  decor.add(cyl(0.38, 0.38, 0.015, 28), P.apron, { x: 1.4, y: FY + 0.755, z: -2.3 }); // doily
  decor.add(sph(0.11), P.dressTeal, { x: 1.35, y: FY + 0.85, z: -2.3, s: [1, 0.85, 1] }); // teapot
  decor.add(sph(0.03), P.apron, { x: 1.35, y: FY + 0.97, z: -2.3 });
  decor.add(cyl(0.05, 0.04, 0.07, 14), P.apron, { x: 1.6, y: FY + 0.8, z: -2.2 });
  // pictures and a clock on the back wall, hanging lamp on the left
  const bz = -D / 2 + T + 0.03;
  [[0.3, 1.9, 0.5, 0.4, P.leafLight], [0.95, 2.0, 0.34, 0.44, P.scarfC], [-0.2, 2.15, 0.3, 0.3, P.dressRose]].forEach(([x, y, w, h, c]) => {
    decor.add(box(w + 0.1, h + 0.1, 0.05), P.woodDark, { x, y, z: bz });
    decor.add(box(w, h, 0.03), c, { x, y, z: bz + 0.02 });
  });
  // floor lamp (soft glow) beside the armchair
  decor.add(cyl(0.12, 0.14, 0.04, 16), P.woodDark, { x: -1.0, y: FY + 0.02, z: -1.9 });
  decor.add(cyl(0.02, 0.02, 1.4, 8), P.woodDark, { x: -1.0, y: FY + 0.7, z: -1.9 });
  decor.add(new THREE.CylinderGeometry(0.1, 0.2, 0.28, 20, 1, true), WARM, { x: -1.0, y: FY + 1.5, z: -1.9 });
  // coat hooks by the door with a spare scarf
  decor.add(box(0.7, 0.07, 0.07), P.wood, { x: 2.3, y: 1.7, z: D / 2 - T - 0.04 });
  for (let i = 0; i < 3; i++) decor.add(sph(0.04), P.mustard, { x: 2.05 + i * 0.25, y: 1.7, z: D / 2 - T - 0.1 });
  decor.add(box(0.12, 0.7, 0.04), P.scarfA, { x: 2.3, y: 1.3, z: D / 2 - T - 0.09 });
  decor.add(box(0.12, 0.1, 0.045), P.scarfB, { x: 2.3, y: 1.22, z: D / 2 - T - 0.09 });
  decor.add(box(0.12, 0.1, 0.045), P.scarfC, { x: 2.3, y: 1.02, z: D / 2 - T - 0.09 });
  // hanging herbs / dried flowers
  for (let i = 0; i < 5; i++) decor.add(sph(0.06), [P.dressRose, P.scarfB, P.leaf][i % 3], { x: 2.9 - (i % 2) * 0.1, y: 2.0 - i * 0.04, z: bz + 0.05 + (i - 2) * 0.0 + (i % 2) * 0.04 });
  g.add(decor.build());

  // ---- window light on the floor (soft warm patches)
  const lightMat = new THREE.MeshBasicMaterial({ color: 0x6a5420, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const [x, z, rot, sw, sd] of [[-2.0, 0.5, 0, 1.4, 1.2], [2.0, 1.4, 0, 1.4, 1.2], [1.4, -1.7, 0, 1.2, 1.4]]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.6, 28), lightMat);
    m.rotation.x = -PI / 2;
    m.position.set(x, FY + 0.026, z);
    m.scale.set(sw, sd, 1);
    m.userData.noInk = true;
    m.renderOrder = 2;
    g.add(m);
  }

  // ---- roof (hideable): gables, slopes with rounded tile rows, ridge, barge boards
  const roof = new THREE.Group();
  roof.name = 'roof';
  const rb = new Builder({ ink: 0.035 });
  const gableGeo = (() => {
    const sh = new THREE.Shape();
    sh.moveTo(-D / 2, 0); sh.lineTo(D / 2, 0); sh.lineTo(0, RIDGE - H); sh.lineTo(-D / 2, 0);
    return new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  })();
  rb.add(gableGeo, cream, { x: W / 2, y: H, ry: -PI / 2 });
  rb.add(gableGeo, cream, { x: -W / 2, y: H, ry: PI / 2 });
  const run = D / 2 + 0.5, rise = (RIDGE - H) / (D / 2) * run;
  const L = Math.hypot(run, rise), ang = Math.atan2(rise, run);
  const dirY = -Math.sin(ang), dirZ = Math.cos(ang);
  const rowsN = 5, per = 8, length = W + 1.0;
  for (const s of [-1, 1]) {
    rb.add(box(length, 0.14, L), P.woodDark, { y: RIDGE - rise / 2 - 0.02, z: s * run / 2, rx: s * ang });
    for (let r = 0; r < rowsN; r++) {
      const t = (r + 0.5) * (L / rowsN);
      for (let i = 0; i < per; i++) {
        const x = -length / 2 + (i + 0.5 + (r % 2) * 0.5) * (length / per);
        if (x > length / 2 - 0.1 || x < -length / 2 + 0.1) continue;
        rb.add(tileGeo(), (i + r) % 2 ? P.roofRed : P.roofRed2, { x, y: RIDGE + dirY * t + Math.cos(ang) * 0.07, z: s * (dirZ * t + Math.sin(ang) * 0.07), rz: PI / 2, rx: s * ang, s: [1, 1.7, 2.5] });
      }
    }
    for (const e of [-1, 1]) rb.add(box(0.12, 0.2, L + 0.12), P.wood, { x: e * (length / 2 + 0.02), y: RIDGE - rise / 2 + 0.03, z: s * run / 2, rx: s * ang }); // barge boards
  }
  rb.add(cyl(0.16, 0.16, length + 0.3, 18), P.roofRed2, { y: RIDGE + 0.08, rz: PI / 2 }); // ridge
  for (const s of [-1, 1]) rb.add(sph(0.2), P.roofRed2, { x: s * (length / 2 + 0.15), y: RIDGE + 0.08, s: [0.6, 1, 1] });
  // upper chimney stack (visible above the roof only)
  rb.add(box(1.0, 3.1, 0.78), P.stone, { x: fx, y: H + 1.55, z: fzc });
  for (let i = 0; i < 6; i++) rb.add(box(1.06, 0.04, 0.84), P.stoneDark, { x: fx, y: H + 0.3 + i * 0.5, z: fzc });
  rb.add(box(1.14, 0.18, 0.92), P.stoneDark, { x: fx, y: H + 3.15, z: fzc }); // chimney cap
  for (const s of [-1, 1]) rb.add(box(0.2, 0.28, 0.2), P.stoneDark, { x: fx + s * 0.3, y: H + 3.38, z: fzc });
  roof.add(rb.build());
  g.add(roof);

  // ---- garden (outside the front door)
  const garden = new THREE.Group();
  garden.name = 'garden';
  const gb = new Builder();
  const rnd = rng(21);
  for (let i = 0; i < 6; i++) gb.add(cyl(0.42, 0.45, 0.07, 22), i % 2 ? P.stone : P.stoneDark, { x: Math.sin(i * 1.7) * 0.22, y: 0.035, z: D / 2 + 1.1 + i * 0.85, s: [1, 1, 0.8] }); // stepping stones
  gb.add(cyl(0.4, 0.4, 0.45, 20), P.woodDark, { x: -3.3, y: 0.22, z: D / 2 - 0.1 }); // rain barrel
  gb.add(new THREE.TorusGeometry(0.4, 0.03, 8, 24), P.mustard, { x: -3.3, y: 0.15, z: D / 2 - 0.1, rx: PI / 2 });
  gb.add(new THREE.TorusGeometry(0.4, 0.03, 8, 24), P.mustard, { x: -3.3, y: 0.38, z: D / 2 - 0.1, rx: PI / 2 });
  // vegetable patch right
  gb.add(box(2.6, 0.18, 1.6), P.wood, { x: 3.5, y: 0.09, z: D / 2 + 2.2 });
  gb.add(box(2.4, 0.2, 1.4), 0x7a5640, { x: 3.5, y: 0.11, z: D / 2 + 2.2 });
  for (let i = 0; i < 8; i++) { const x = 2.7 + (i % 4) * 0.55, z = D / 2 + 1.8 + Math.floor(i / 4) * 0.7;
    gb.add(sph(0.2), i % 3 ? P.leafLight : P.leaf, { x, y: 0.32, z, s: [1, 0.8, 1], j: 0.02, seed: i });
    gb.add(sph(0.12), i % 3 ? P.leaf : P.leafLight, { x, y: 0.4, z, j: 0.02, seed: i + 9 }); }
  // mailbox
  gb.add(cyl(0.04, 0.04, 0.9, 10), P.wood, { x: -1.9, y: 0.45, z: D / 2 + 4.0 });
  gb.add(box(0.3, 0.2, 0.2), P.scarfA, { x: -1.9, y: 0.95, z: D / 2 + 4.0 });
  gb.add(cyl(0.1, 0.1, 0.3, 14), P.scarfA, { x: -1.9, y: 1.05, z: D / 2 + 4.0, rz: PI / 2, s: [0.9, 1, 1] });
  g.add(gb.build());
  const gnome = makeGardenGnome();
  gnome.position.set(1.9, 0, D / 2 + 1.5);
  gnome.rotation.y = -0.5;
  gnome.scale.setScalar(1.6);
  garden.add(gnome);
  for (const [x, z, sd] of [[-2.2, D / 2 + 1.6, 3], [-1.3, D / 2 + 2.2, 5], [2.5, D / 2 + 0.9, 7], [-3.6, D / 2 + 1.5, 9]]) {
    const f = makeFlowers(sd); f.position.set(x, 0, z); f.scale.setScalar(1.25); garden.add(f);
  }
  const bushL = makeBush(2); bushL.position.set(-W / 2 + 0.2, 0, D / 2 + 0.55); garden.add(bushL);
  const bushR = makeBush(5); bushR.position.set(W / 2 - 0.3, 0, D / 2 + 0.6); bushR.scale.setScalar(1.2); garden.add(bushR);
  const fenceB = makeFence(4.2); fenceB.position.set(-2.0, 0, D / 2 + 5.0); garden.add(fenceB);
  const fenceC = makeFence(4.2); fenceC.position.set(2.8, 0, D / 2 + 5.0); garden.add(fenceC);
  for (const s of [-1, 1]) { const f = makeFence(5); f.position.set(s * 4.5, 0, D / 2 + 2.5); f.rotation.y = PI / 2; garden.add(f); }
  g.add(garden);
  void rnd;

  g.add(blobShadow(4.6));

  // ---- API for the game
  function setInside(inside) {
    roof.visible = !inside;
    doorTop.visible = !inside;
    walls.frontL.scale.y = walls.frontR.scale.y = inside ? 0.16 : 1;
  }
  for (const c of colliders) c.obj = walls[c.name];
  const inside = (pt) => Math.abs(pt.x) < W / 2 - T && Math.abs(pt.z) < D / 2 - T;
  function cutaway(name, on) { walls[name].scale.y = on ? 0.16 : 1; }
  g.userData = {
    roof, walls, garden, fireLight, spinningWheel: wheel, chair, basket, yarnBalls,
    setInside, cutaway, colliders, inside,
    wheelSpot: new THREE.Vector3(-1.75, FY, 0.55),
    doorway: new THREE.Vector3(0, 0, D / 2),
    doorOutside: new THREE.Vector3(0, 0, D / 2 + 1.2),
    floorY: FY,
    size: { w: W, d: D, h: RIDGE },
    interior: { minX: -W / 2 + T + 0.2, maxX: W / 2 - T - 0.2, minZ: -D / 2 + T + 0.2, maxZ: D / 2 - T - 0.2 },
    door: { x: 0, z: D / 2, width: doorW },
    smokePoint: new THREE.Vector3(fx, H + 3.6, fzc),
  };
  return g;
}

export function makeChurchTower() {
  const g = new THREE.Group();
  const b = new Builder();
  const S = 4;
  const H = 9;
  b.add(box(S + 0.4, 0.5, S + 0.4), P.stoneDark, { y: 0.25 });
  for (let i = 0; i < 18; i++) b.add(box(S - (i < 2 ? 0 : 0.0), H / 18 + 0.005, S), i % 2 ? P.stone : 0xc4bcad, { y: 0.5 + (i + 0.5) * (H / 18), j: 0.01, seed: i }); // stone courses
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // buttresses
    b.add(box(0.5, 2.6, 0.5), P.stoneDark, { x: (S / 2) * sx, y: 1.3, z: (S / 2) * sz, j: 0.01 });
    b.add(box(0.5, 0.6, 0.5), P.stoneDark, { x: (S / 2) * sx, y: 3.0, z: (S / 2) * sz, s: [0.8, 1, 0.8], rx: 0 });
  }
  // arched door (front +z)
  b.add(box(1.3, 2.0, 0.2), P.woodDark, { y: 1.5, z: S / 2 + 0.02 });
  b.add(cyl(0.65, 0.65, 0.2, 10), P.woodDark, { y: 2.5, z: S / 2 + 0.02, rx: PI / 2 });
  b.add(box(1.7, 0.18, 0.3), P.stoneDark, { y: 0.59, z: S / 2 + 0.15 });
  b.add(new THREE.TorusGeometry(0.8, 0.1, 4, 10, PI), P.stoneDark, { y: 2.5, z: S / 2 + 0.1 });
  b.add(sph(0.05, 5, 4), P.mustard, { x: 0.35, y: 1.5, z: S / 2 + 0.15 });
  // clock
  b.add(cyl(0.85, 0.85, 0.12, 14), P.apron, { y: 6.2, z: S / 2 + 0.05, rx: PI / 2 });
  b.add(new THREE.TorusGeometry(0.85, 0.07, 4, 14), P.woodDark, { y: 6.2, z: S / 2 + 0.1 });
  b.add(box(0.07, 0.55, 0.05), P.charcoal, { y: 6.45, z: S / 2 + 0.14 });
  b.add(box(0.5, 0.07, 0.05), P.charcoal, { x: 0.22, y: 6.2, z: S / 2 + 0.14 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; b.add(box(0.05, 0.05, 0.03), P.charcoal, { x: Math.sin(a) * 0.7, y: 6.2 + Math.cos(a) * 0.7, z: S / 2 + 0.13 }); }
  // narrow windows
  for (const y of [4.0, 7.2]) for (const s of [-1, 1]) {
    b.add(box(0.3, 0.9, 0.1), P.charcoal, { x: s * 0.0, y, z: S / 2 + 0.03 });
  }
  b.add(box(1.8, 0.8, 0.1), P.charcoal, { y: 7.8, z: S / 2 + 0.03 });
  // belfry
  const BY = 0.5 + H;
  b.add(box(S + 0.5, 0.25, S + 0.5), P.stoneDark, { y: BY + 0.12 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(box(0.6, 2.0, 0.6), P.stone, { x: (S / 2 - 0.1) * sx, y: BY + 1.25, z: (S / 2 - 0.1) * sz, j: 0.01 });
  for (const s of [-1, 1]) {
    b.add(box(S - 0.4, 0.6, 0.35), P.stone, { y: BY + 1.9, z: (S / 2 - 0.1) * s });
    b.add(box(0.35, 0.6, S - 0.4), P.stone, { x: (S / 2 - 0.1) * s, y: BY + 1.9 });
  }
  // bell
  b.add(new THREE.CylinderGeometry(0.2, 0.5, 0.8, 8), P.mustard, { y: BY + 1.3 });
  b.add(sph(0.1, 5, 4), P.woodDark, { y: BY + 0.85 });
  b.add(box(0.15, 0.15, S - 0.6), P.woodDark, { y: BY + 1.8 });
  // spire
  b.add(new THREE.ConeGeometry(S * 0.78, 4.2, 4), P.roofRed2, { y: BY + 3.2 + 1.0, ry: PI / 4, j: 0.02 });
  b.add(new THREE.ConeGeometry(S * 0.5, 2.6, 4), P.roofRed, { y: BY + 3.2 + 1.2, ry: PI / 4, s: [1.02, 1, 1.02] });
  b.add(cyl(0.03, 0.03, 0.8, 4), P.mustard, { y: BY + 5.7 });
  b.add(box(0.4, 0.05, 0.05), P.mustard, { y: BY + 5.75 });
  b.add(new THREE.ConeGeometry(0.1, 0.35, 3), P.mustard, { x: 0.2, y: BY + 6.05, rz: -PI / 2 }); // weathervane
  g.add(b.build());
  g.add(blobShadow(3.2));
  return g;
}

/**
 * Chelo's turquoise mobility scooter with a wicker trailer, tall red pennant and horn.
 * Built at 1.25x so it reads from the diorama camera. Faces +Z. Seat top ~0.62 m (after scale), seat centre z=-0.25.
 * userData: wheels[], trailer, seat (Vector3, already scaled).
 */
export function makeMobilityScooter() {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const b = new Builder();
  const C = 0x3fb5b0, C2 = 0x2e8f8c;
  b.add(box(0.56, 0.14, 1.2), C, { y: 0.24, z: 0.05 }); // chassis
  b.add(sph(0.3), C, { y: 0.36, z: 0.5, s: [1.0, 0.7, 1.5] }); // front cowl
  b.add(sph(0.3), C2, { y: 0.34, z: -0.45, s: [1.05, 0.8, 1.25] }); // rear motor cover
  b.add(box(0.5, 0.03, 0.5), P.charcoal, { y: 0.33, z: 0.25 }); // footplate
  b.add(box(0.46, 0.14, 0.44), P.roofRed, { y: 0.55, z: -0.25 }); // seat cushion
  b.add(box(0.46, 0.5, 0.12), P.roofRed, { y: 0.88, z: -0.52, rx: -0.12 }); // backrest
  b.add(sph(0.12), P.roofRed, { y: 1.15, z: -0.54, s: [1.8, 0.6, 0.6] }); // headrest roll
  for (const s of [-1, 1]) b.add(box(0.07, 0.04, 0.34), C2, { x: 0.28 * s, y: 0.76, z: -0.26 }); // armrests
  b.add(cyl(0.035, 0.045, 0.62, 12), P.stoneDark, { y: 0.68, z: 0.45, rx: 0.3 }); // steering column
  b.add(cyl(0.025, 0.025, 0.56, 12), P.stoneDark, { y: 1.0, z: 0.35, rz: PI / 2 }); // handlebar
  for (const s of [-1, 1]) b.add(sph(0.045), P.charcoal, { x: 0.3 * s, y: 1.0, z: 0.35 }); // grips
  b.add(sph(0.085), P.scarfB, { x: -0.18, y: 1.06, z: 0.34, s: [1, 1, 1.4] }); // horn bulb
  b.add(cyl(0.025, 0.07, 0.15, 14), P.scarfB, { x: -0.18, y: 1.08, z: 0.46, rx: PI / 2 });
  b.add(sph(0.09), glowMat(0xfff2b0), { y: 0.5, z: 0.82, s: [1, 1, 0.6], ink: false }); // headlamp
  // pennant on a very tall pole (readable from far above)
  b.add(cyl(0.015, 0.02, 1.7, 8), P.stoneDark, { x: 0.22, y: 1.2, z: -0.52 });
  b.add(box(0.5, 0.26, 0.02), P.scarfA, { x: 0.47, y: 1.95, z: -0.52 });
  b.add(box(0.5, 0.07, 0.025), P.scarfB, { x: 0.47, y: 1.95, z: -0.52 });
  b.add(sph(0.035), P.mustard, { x: 0.22, y: 2.06, z: -0.52 });
  // front wicker basket with wool
  inner.add(b.build());
  const wheels = [];
  const wheel = (x, z, r) => {
    const w = new THREE.Group();
    w.position.set(x, r, z);
    const wb = new Builder();
    wb.add(new THREE.TorusGeometry(r * 0.78, r * 0.3, 12, 28), P.charcoal, { ry: PI / 2 });
    wb.add(cyl(r * 0.55, r * 0.55, r * 0.34, 20), P.stone, { rz: PI / 2 });
    wb.add(cyl(r * 0.22, r * 0.22, r * 0.4, 12), P.mustard, { rz: PI / 2 });
    w.add(wb.build());
    inner.add(w);
    wheels.push(w);
  };
  for (const s of [-1, 1]) { wheel(0.32 * s, 0.62, 0.16); wheel(0.34 * s, -0.5, 0.2); }
  // trailer: one block continuing the scooter's width and colour, with a single wool pile on top
  const trailer = new THREE.Group();
  const tb = new Builder();
  tb.add(box(0.62, 0.36, 0.95), C2, { y: 0.42, z: -0.55 });
  tb.add(box(0.66, 0.08, 0.99), P.woodLight, { y: 0.62, z: -0.55 });
  tb.add(ico(0.3, 2), P.wool, { y: 0.8, z: -0.55, s: [1, 0.8, 1.5], j: 0.02 });
  tb.add(ico(0.15, 2), P.scarfA, { x: 0.12, y: 0.95, z: -0.4, j: 0.01 });
  tb.add(ico(0.15, 2), P.scarfC, { x: -0.12, y: 0.95, z: -0.75, j: 0.01 });
  for (const s of [-1, 1]) tb.add(new THREE.TorusGeometry(0.14, 0.05, 12, 24), P.charcoal, { x: 0.33 * s, y: 0.16, z: -0.55, ry: PI / 2 });
  trailer.add(tb.build());
  trailer.position.z = -0.7;
  inner.add(trailer);
  inner.scale.setScalar(1.25);
  g.add(blobShadow(1.2));
  g.scale.setScalar(1);
  g.userData = { wheels, trailer, seat: new THREE.Vector3(0, 0.78, -0.31), scale: 1.25 };
  return g;
}
