// Props and buildings. Metres, origin on ground, front faces +Z.
import * as THREE from 'three';
import { PALETTE, Builder, mesh, blobShadow } from './palette.js';

const P = PALETTE;
const PI = Math.PI;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, n = 8) => new THREE.CylinderGeometry(rt, rb, h, n);
const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const sph = (r, a = 7, b = 5) => new THREE.SphereGeometry(r, a, b);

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

function roofSlab(b, length, rows, a, side, ridgeY, colors) {
  // slab plane in group-local space; side=+1 front (+z), -1 back
  const run = (2.5 + 0.4);
  const L = run / Math.cos(a);
  const cz = side * (run / 2);
  const cy = ridgeY - Math.tan(a) * (run / 2) + 0.04;
  b.add(box(length, 0.1, L), P.woodDark, { y: cy, z: cz, rx: side * a });
  for (let r = 0; r < rows; r++) {
    const t = -L / 2 + (r + 0.5) * (L / rows);
    const segs = 8;
    for (let s = 0; s < segs; s++) {
      const x = -length / 2 + (s + 0.5) * (length / segs);
      // position along slab: rotate (0, 0.07, t) by side*a about x
      const ang = side * a;
      const ly = 0.07 + (r % 2) * 0.012, lz = t;
      const py = ly * Math.cos(ang) - lz * Math.sin(ang);
      const pz = ly * Math.sin(ang) + lz * Math.cos(ang);
      b.add(box(length / segs - 0.01, 0.05, L / rows + 0.04), colors[(s + r) % 2], { x, y: cy + py, z: cz + pz, rx: ang, j: 0.008, seed: r * 11 + s });
    }
  }
}

export function makeCottage() {
  const g = new THREE.Group();
  const W = 6, D = 5, H = 2.4, T = 0.25;
  const wall = P.cream;
  const b = new Builder();
  b.add(box(W + 0.2, 0.15, D + 0.2), P.stone, { y: 0.075 }); // plinth
  b.add(box(W - 0.2, 0.06, D - 0.2), P.woodLight, { y: 0.16 }); // floor
  for (let i = 0; i < 6; i++) b.add(box(W - 0.2, 0.012, 0.02), P.wood, { y: 0.195, z: -D / 2 + 0.6 + i * 0.75 }); // plank lines
  // back wall and two side walls with gable tops
  b.add(box(W, H, T), wall, { y: H / 2 + 0.1, z: -D / 2 + T / 2, j: 0.005 });
  // front wall with a door gap
  const doorW = 1.1, fz = D / 2 - T / 2;
  const sideLen = (W - doorW) / 2;
  b.add(box(sideLen, H, T), wall, { x: -(doorW / 2 + sideLen / 2), y: H / 2 + 0.1, z: fz, j: 0.005, seed: 1 });
  b.add(box(sideLen, H, T), wall, { x: doorW / 2 + sideLen / 2, y: H / 2 + 0.1, z: fz, j: 0.005, seed: 2 });
  b.add(box(doorW, H - 2.0, T), wall, { y: 2.0 + (H - 2.0) / 2 + 0.1, z: fz });
  // gable end walls (triangle prism)
  const shape = new THREE.Shape();
  shape.moveTo(-D / 2, 0); shape.lineTo(D / 2, 0); shape.lineTo(0, H * 0.54 + 0.2); shape.lineTo(-D / 2, 0);
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
  for (const s of [-1, 1]) {
    b.add(box(T, H, D), wall, { x: (W / 2 - T / 2) * s, y: H / 2 + 0.1, j: 0.005, seed: 5 });
    b.add(gableGeo, wall, { x: s > 0 ? W / 2 : -W / 2 + T, y: H + 0.1, ry: -PI / 2 });
  }
  // timber beams
  for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) b.add(box(0.2, H, 0.2), P.wood, { x, y: H / 2 + 0.1, z: D / 2 - 0.1 });
  b.add(box(W, 0.14, 0.12), P.wood, { y: H + 0.1, z: D / 2 + 0.02 });
  // door frame, open door
  b.add(box(0.1, 2.05, 0.3), P.wood, { x: -doorW / 2 - 0.05, y: 1.125, z: fz });
  b.add(box(0.1, 2.05, 0.3), P.wood, { x: doorW / 2 + 0.05, y: 1.125, z: fz });
  b.add(box(doorW + 0.2, 0.1, 0.3), P.wood, { y: 2.15, z: fz });
  b.add(box(1.6, 0.14, 0.7), P.stone, { y: 0.07, z: D / 2 + 0.45, j: 0.01 }); // doorstep
  // windows with frames, panes, mullions, flower boxes
  const winXs = [[-2.0, D / 2 + 0.01, 0, 1]];
  const windows = [[-2.1, fz + 0.05, 0], [2.1, fz + 0.05, 0]];
  for (const [x, z] of windows) {
    b.add(box(1.0, 0.9, 0.06), P.glass, { x, y: 1.5, z });
    b.add(box(1.2, 0.1, 0.14), P.apron, { x, y: 2.0, z: z + 0.02 });
    b.add(box(1.2, 0.1, 0.14), P.apron, { x, y: 1.0, z: z + 0.02 });
    b.add(box(0.1, 1.0, 0.14), P.apron, { x: x - 0.55, y: 1.5, z: z + 0.02 });
    b.add(box(0.1, 1.0, 0.14), P.apron, { x: x + 0.55, y: 1.5, z: z + 0.02 });
    b.add(box(0.05, 0.9, 0.1), P.apron, { x, y: 1.5, z: z + 0.03 });
    b.add(box(1.0, 0.05, 0.1), P.apron, { x, y: 1.5, z: z + 0.03 });
    b.add(box(0.14, 1.1, 0.06), P.leafDark, { x: x - 0.7, y: 1.5, z: z + 0.04 }); // shutters
    b.add(box(0.14, 1.1, 0.06), P.leafDark, { x: x + 0.7, y: 1.5, z: z + 0.04 });
    b.add(box(1.1, 0.2, 0.25), P.wood, { x, y: 0.88, z: z + 0.15 }); // flower box
    const r = rng(Math.round(x * 3));
    for (let i = 0; i < 6; i++) {
      b.add(ico(0.09, 0), P.leaf, { x: x - 0.45 + i * 0.18, y: 1.03, z: z + 0.15, j: 0.01, seed: i });
      b.add(sph(0.05, 5, 4), [P.scarfA, P.scarfB, P.dressRose][i % 3], { x: x - 0.45 + i * 0.18 + (r() - 0.5) * 0.06, y: 1.12, z: z + 0.17 });
    }
  }
  // side windows
  for (const s of [-1, 1]) {
    b.add(box(0.06, 0.8, 0.8), P.glass, { x: (W / 2 - 0.1) * s + 0.03 * s, y: 1.5, z: 0.4 });
    b.add(box(0.14, 0.08, 1.0), P.apron, { x: (W / 2) * s, y: 1.95, z: 0.4 });
    b.add(box(0.14, 0.08, 1.0), P.apron, { x: (W / 2) * s, y: 1.05, z: 0.4 });
    b.add(box(0.14, 0.9, 0.08), P.apron, { x: (W / 2) * s, y: 1.5, z: 0.4 });
  }
  // chimney
  const chim = new THREE.Group();
  chim.position.set(-1.8, 0, -0.9);
  const cb = new Builder();
  cb.add(box(0.7, 2.4, 0.7), P.stone, { y: 3.3, j: 0.015 });
  for (let i = 0; i < 6; i++) cb.add(box(0.74, 0.05, 0.74), P.stoneDark, { y: 2.3 + i * 0.4 });
  cb.add(box(0.85, 0.12, 0.85), P.stoneDark, { y: 4.55 });
  for (const [x, z] of [[-0.28, -0.28], [0.28, 0.28]]) cb.add(box(0.12, 0.2, 0.12), P.stoneDark, { x, y: 4.7, z });
  chim.add(cb.build());
  g.add(chim);
  // roof (separate group so the game can hide it)
  const roof = new THREE.Group();
  const rb = new Builder();
  const a = Math.atan(1.3 / 2.5);
  const ridgeY = H + 0.1 + 1.3 * 2.9 / 2.5 - 0.1;
  roofSlab(rb, W + 0.6, 7, a, 1, ridgeY, [P.roofRed, P.roofRed2]);
  roofSlab(rb, W + 0.6, 7, a, -1, ridgeY, [P.roofRed2, P.roofRed]);
  rb.add(cyl(0.12, 0.12, W + 0.7, 5), P.roofRed2, { y: ridgeY + 0.08, rz: PI / 2 });
  roof.add(rb.build());
  g.add(roof);
  g.add(b.build());
  // interior: rug, wheel, shelf, lamp
  const inside = new Builder();
  inside.add(cyl(1.0, 1.0, 0.02, 14), P.rugTrim, { x: 1.0, y: 0.2, z: -0.3 });
  inside.add(cyl(0.8, 0.8, 0.025, 14), P.rug, { x: 1.0, y: 0.2, z: -0.3 });
  inside.add(box(1.4, 0.06, 0.35), P.wood, { x: 1.7, y: 1.5, z: -D / 2 + 0.45 }); // shelf
  for (const [x, c] of [[1.2, P.scarfA], [1.5, P.scarfB], [1.8, P.scarfC], [2.1, P.dressRose]]) inside.add(ico(0.1, 1), c, { x, y: 1.65, z: -D / 2 + 0.45 });
  g.add(inside.build());
  const wheel = makeSpinningWheel();
  wheel.position.set(-1.8, 0.19, 0.6);
  wheel.rotation.y = 0.6;
  g.add(wheel);
  g.add(blobShadow(4.2));
  g.userData = {
    roof,
    spinningWheel: wheel,
    wheelSpot: new THREE.Vector3(-1.8, 0, 0.6),
    doorway: new THREE.Vector3(0, 0, D / 2),
    size: { w: W, d: D, h: H + 1.4 },
    interior: { minX: -W / 2 + T, maxX: W / 2 - T, minZ: -D / 2 + T, maxZ: D / 2 - T },
    smokePoint: new THREE.Vector3(-1.8, 4.9, -0.9),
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

/** Mobility scooter with a wicker-basket trailer. Faces +Z. Seat top at ~0.5 m, seat centre z=-0.15. userData.wheels, trailer. */
export function makeMobilityScooter() {
  const g = new THREE.Group();
  const b = new Builder();
  const C = P.dressTeal;
  b.add(box(0.5, 0.1, 1.1), C, { y: 0.2, z: 0.05, j: 0.01 }); // chassis
  b.add(box(0.46, 0.03, 0.5), P.charcoal, { y: 0.27, z: 0.25 }); // footplate
  b.add(box(0.5, 0.2, 0.4), C, { y: 0.32, z: -0.4, j: 0.01 }); // rear motor cover
  b.add(box(0.42, 0.1, 0.4), P.roofRed, { y: 0.46, z: -0.15, j: 0.01 }); // seat
  b.add(box(0.42, 0.4, 0.08), P.roofRed, { y: 0.7, z: -0.38, rx: -0.1, j: 0.01 }); // backrest
  b.add(cyl(0.035, 0.04, 0.55, 6), P.stoneDark, { y: 0.55, z: 0.45, rx: 0.25 }); // steering column
  b.add(box(0.5, 0.04, 0.06), P.stoneDark, { y: 0.85, z: 0.38 }); // handlebars
  for (const s of [-1, 1]) {
    b.add(sph(0.035, 5, 4), P.charcoal, { x: 0.25 * s, y: 0.85, z: 0.38 });
    b.add(box(0.16, 0.025, 0.2), C, { x: 0.3 * s, y: 0.4, z: -0.2 }); // armrests
  }
  b.add(sph(0.05, 6, 4), P.scarfA, { y: 0.86, z: 0.36 }); // bell
  b.add(sph(0.06, 6, 5), P.apron, { y: 0.45, z: 0.72, s: [1, 1, 0.6] }); // headlamp
  b.add(box(0.45, 0.04, 0.3), P.stone, { y: 0.52, z: 0.6 }); // front shelf
  b.add(cyl(0.015, 0.015, 0.5, 3), P.mustard, { x: 0.2, y: 1.15, z: -0.4 }); // flag pole
  b.add(box(0.2, 0.14, 0.01), P.scarfA, { x: 0.3, y: 1.35, z: -0.4 }); // flag
  // front wicker basket
  b.add(cyl(0.2, 0.16, 0.18, 8), P.woodLight, { y: 0.66, z: 0.62 });
  b.add(new THREE.TorusGeometry(0.2, 0.015, 3, 10), P.woodDark, { y: 0.75, z: 0.62, rx: PI / 2 });
  b.add(ico(0.1, 1), P.scarfB, { y: 0.78, z: 0.62 });
  g.add(b.build());
  const wheels = [];
  const wheel = (x, z, r) => {
    const w = new THREE.Group();
    w.position.set(x, r, z);
    const wb = new Builder();
    wb.add(cyl(r, r, 0.08, 10), P.charcoal, { rz: PI / 2 });
    wb.add(cyl(r * 0.5, r * 0.5, 0.09, 6), P.stone, { rz: PI / 2 });
    w.add(wb.build());
    g.add(w);
    wheels.push(w);
  };
  for (const s of [-1, 1]) { wheel(0.27 * s, 0.5, 0.14); wheel(0.27 * s, -0.4, 0.17); }
  // trailer with basket
  const trailer = new THREE.Group();
  const tb = new Builder();
  tb.add(cyl(0.012, 0.012, 0.55, 4), P.stoneDark, { y: 0.25, z: 0.0, rx: PI / 2 + 0.2 }); // hitch
  tb.add(box(0.6, 0.05, 0.6), P.wood, { y: 0.2, z: -0.55 });
  tb.add(box(0.6, 0.3, 0.04), P.woodLight, { y: 0.37, z: -0.85 });
  tb.add(box(0.6, 0.3, 0.04), P.woodLight, { y: 0.37, z: -0.25 });
  for (const s of [-1, 1]) tb.add(box(0.04, 0.3, 0.6), P.woodLight, { x: 0.3 * s, y: 0.37, z: -0.55 });
  for (const [x, z, c] of [[-0.12, -0.45, P.scarfA], [0.12, -0.6, P.scarfC], [-0.1, -0.72, P.wool], [0.1, -0.4, P.scarfB], [0, -0.55, P.wool]]) tb.add(ico(0.14, 1), c, { x, y: 0.42, z, j: 0.015 });
  for (const s of [-1, 1]) tb.add(cyl(0.14, 0.14, 0.05, 8), P.charcoal, { x: 0.33 * s, y: 0.14, z: -0.55, rz: PI / 2 });
  trailer.add(tb.build());
  trailer.position.z = -0.9;
  g.add(trailer);
  g.add(blobShadow(0.9));
  g.userData = { wheels, trailer, seat: new THREE.Vector3(0, 0.5, -0.15) };
  return g;
}
