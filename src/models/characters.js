// Characters: the player grandma, 4 named helper grannies, sheep, cat. Metres, origin on ground, facing +Z.
// Every granny has a deliberately different silhouette (height, body shape, posture, hair, prop, dominant
// colour) so she is recognisable from the ~30 m diorama camera.
import * as THREE from 'three';
import { PALETTE, Builder, mesh, blobShadow } from './palette.js';
import { makeMobilityScooter } from './props.js';

const P = PALETTE;
const PI = Math.PI;
const sph = (r) => new THREE.SphereGeometry(r, 28, 18);
const cyl = (rt, rb, h, n = 20) => new THREE.CylinderGeometry(rt, rb, h, n);
const tor = (r, t, arc = PI * 2) => new THREE.TorusGeometry(r, t, 10, 32, arc);
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 8, 16);

/** Smooth surface of revolution from [radius, y] points, bottom to top. phi: [start, length] for partial (front = 0). */
function lathe(pts, phi = [0, PI * 2], seg = 32) {
  const curve = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)));
  return new THREE.LatheGeometry(curve.getPoints(pts.length * 8), seg, phi[0], phi[1]);
}

/** Small floating "Z" from three rounded bars. */
function makeZ(size, color) {
  const b = new Builder();
  const t = size * 0.24;
  b.add(new THREE.BoxGeometry(size, t, t), color, { y: size / 2 });
  b.add(new THREE.BoxGeometry(size, t, t), color, { y: -size / 2 });
  b.add(new THREE.BoxGeometry(size * 1.35, t, t), color, { rz: 0.9 });
  return b.build();
}

const SPECS = {};

// ---------------------------------------------------------------------------------------------------------
// Generic granny skeleton. S = spec (see SPECS below).
// ---------------------------------------------------------------------------------------------------------
function buildGranny(S, awake = true) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const k = S.headR / 0.2; // face scale

  // legs, pivot at the hip
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(S.hipX * side, S.hipY, 0);
    const b = new Builder();
    const L = S.hipY - 0.07;
    b.add(cap(S.legR, Math.max(0.02, L - 2 * S.legR)), S.legColor, { y: -L / 2 - 0.02 });
    b.add(sph(S.shoeR), S.shoe, { y: -S.hipY + S.shoeR * 0.75, z: S.shoeR * 0.6, s: [1, 0.7, 1.6] });
    if (S.legExtra) S.legExtra(b, side);
    leg.add(b.build());
    body.add(leg);
    legs.push(leg);
  }

  // torso layers (lathe profiles)
  const torso = new Builder();
  for (const L of S.layers) torso.add(lathe(L.pts, L.phi), L.color, { s: L.s, y: L.y || 0, z: L.z || 0 });
  body.add(torso.build());

  // arms, pivot at the shoulder; hand sits at local (0, -armLen, 0)
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(S.shoulderX * side, S.shoulderY, 0);
    const b = new Builder();
    b.add(cap(S.armR, S.armLen - 2 * S.armR), S.sleeve, { y: -S.armLen / 2 + 0.02 });
    b.add(tor(S.armR * 0.98, S.armR * 0.3), S.cuff, { y: -S.armLen + 0.12, rx: PI / 2 });
    b.add(sph(S.armR * 1.0), P.skin, { y: -S.armLen + 0.03 });
    if (S.armExtra) S.armExtra(b, side);
    arm.add(b.build());
    arm.rotation.set(S.armPose[0], 0, S.armPose[1] * side);
    body.add(arm);
    arms.push(arm);
  }

  // head
  const head = new THREE.Group();
  head.position.y = S.headY;
  body.add(head);
  const hb = new Builder();
  hb.add(sph(S.headR), P.skin, { s: [1, 1.04, 1] });
  hb.add(sph(0.034 * k), S.noseColor || P.skin, { y: -0.02 * k, z: S.headR * 0.97, s: [1, 1, 1.1] });
  for (const s of [-1, 1]) {
    hb.add(sph(0.036 * k), P.skin, { x: S.headR * 0.98 * s, y: -0.01 * k, s: [0.55, 1.2, 0.9] }); // ears
    hb.add(sph(0.04 * k), P.blush, { x: 0.1 * k * s, y: -0.06 * k, z: S.headR * 0.84, s: [1.3, 0.8, 0.45] }); // cheeks
  }
  head.add(hb.build());
  const eyes = new Builder({ ink: false });
  const closed = new Builder({ ink: false });
  for (const s of [-1, 1]) {
    eyes.add(sph(0.017 * k), P.charcoal, { x: 0.075 * k * s, y: 0.03 * k, z: S.headR * 0.93 });
    closed.add(tor(0.022 * k, 0.005 * k, PI), P.charcoal, { x: 0.075 * k * s, y: 0.035 * k, z: S.headR * 0.95, rz: PI });
  }
  const eyesOpen = eyes.build();
  const eyesClosed = closed.build();
  eyesClosed.visible = false;
  const sb = new Builder({ ink: false });
  sb.add(tor(0.034 * k, 0.0065 * k, PI), S.lip || P.dressRose, { y: -0.065 * k, z: S.headR * 0.92, rz: PI });
  head.add(eyesOpen, eyesClosed, sb.build());

  // everything unique to this granny
  const ctx = { g, body, head, arms, legs, torso, k, S };
  const out = S.extra ? S.extra(ctx) || {} : {};

  const zzz = new THREE.Group();
  const z1 = makeZ(0.12, P.scarfC);
  const z2 = makeZ(0.08, P.scarfC);
  z2.position.set(0.14, 0.16, 0);
  zzz.add(z1, z2);
  zzz.position.set(S.headR + 0.15, S.headY + S.headR + 0.1 + (S.zzzUp || 0), 0.1);
  zzz.visible = false;
  g.add(zzz);
  g.add(blobShadow(S.shadowR));

  const armPose = arms.map((a) => a.rotation.clone());
  const bodyRot0 = S.lean || 0;
  body.rotation.x = bodyRot0;
  function setAwake(a) {
    g.userData.awake = a;
    eyesOpen.visible = a;
    eyesClosed.visible = !a;
    zzz.visible = !a;
    head.rotation.x = a ? 0 : 0.5;
    head.position.set(0, a ? S.headY : S.headY - 0.06, a ? 0 : 0.08);
    body.rotation.x = a ? bodyRot0 : bodyRot0 + 0.12;
    arms.forEach((arm, i) => {
      if (a) arm.rotation.copy(armPose[i]);
      else arm.rotation.set(-0.3, 0, 0.2 * (i ? 1 : -1));
    });
    for (const f of out.sleepHide || []) f.visible = a;
  }
  g.userData = {
    body, head, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1],
    accessory: out.accessory || null, needles: out.needles || null, bun: out.bun || null,
    zzz, eyesOpen, eyesClosed, setAwake, awake: true, ...(out.userData || {}),
  };
  if (!awake) setAwake(false);
  return g;
}

// ---------------------------------------------------------------------------------------------------------
// 0. The player: the classic granny. Medium height, round pear body, PURPLE dress, white apron, white bun,
//    big red/yellow/blue striped scarf around the neck with a long tail, knitting needles.
// ---------------------------------------------------------------------------------------------------------
SPECS.player = {
  hipY: 0.25, hipX: 0.12, legR: 0.055, legColor: P.apron, shoe: P.woodDark, shoeR: 0.09,
  shoulderX: 0.3, shoulderY: 0.98, armLen: 0.4, armR: 0.07, sleeve: 0x3f9d98, cuff: P.apron, armPose: [-0.8, 0.12],
  headR: 0.22, headY: 1.22, shadowR: 0.6, lean: 0.03,
  layers: [
    { pts: [[0.001, 0.26], [0.5, 0.23], [0.54, 0.3], [0.48, 0.5], [0.34, 0.75], [0.3, 0.9], [0.22, 1.0], [0.11, 1.06], [0.001, 1.08]], color: 0x3f9d98 }, // warm teal cardigan dress
    { pts: [[0.34, 0.26], [0.5, 0.34], [0.44, 0.54], [0.26, 0.74], [0.18, 0.86]], color: 0xfbf3df, phi: [-0.95, 1.9], s: [1.04, 1, 1.05] },
  ],
  extra({ body, head, arms, k }) {
    // white hair cap, big bun
    const h = new Builder();
    h.add(new THREE.SphereGeometry(0.232, 28, 18, 0, PI * 2, 0, 1.85), P.hair, { y: 0.015, z: -0.03 });
    h.add(sph(0.12), P.hair, { y: 0.23, z: -0.1, j: 0.006 });
    h.add(tor(0.11, 0.016), P.dressRose, { y: 0.2, z: -0.1, rx: 1.2 });
    for (const s of [-1, 1]) {
      h.add(sph(0.075), P.hair, { x: 0.14 * s, y: -0.04, z: -0.06, s: [0.7, 1, 0.9] });
      h.add(sph(0.04), P.hair, { x: 0.07 * s, y: 0.15, z: 0.11, s: [1.4, 0.7, 0.8] });
    }
    head.add(h.build());
    // round glasses
    const gl = new Builder({ ink: false });
    for (const s of [-1, 1]) gl.add(tor(0.058, 0.01), P.glasses, { x: 0.076 * s, y: 0.03, z: 0.19 });
    gl.add(cyl(0.007, 0.007, 0.04, 8), P.glasses, { y: 0.04, z: 0.195, rz: PI / 2 });
    head.add(gl.build());
    // THE scarf: chunky striped ring + a long tail down the front
    const sc = new Builder();
    const cols = [P.scarfA, P.scarfB, P.scarfC];
    const N = 12;
    for (let i = 0; i < N; i++) sc.add(new THREE.TorusGeometry(0.25, 0.12, 12, 8, PI * 2 / N), cols[i % 3], { y: 1.05, rx: PI / 2, rz: (i / N) * PI * 2 });
    for (let i = 0; i < 7; i++) sc.add(new THREE.BoxGeometry(0.22, 0.14, 0.09), cols[i % 3], { x: 0.15, y: 0.98 - i * 0.12, z: 0.33 + i * 0.012, rz: -0.06 * i, j: 0.004 });
    for (let i = 0; i < 4; i++) sc.add(cyl(0.014, 0.014, 0.12, 6), cols[i % 3], { x: 0.07 + i * 0.05, y: 0.12, z: 0.38 });
    body.add(sc.build());
    // knitting needles + work in progress
    const needles = new THREE.Group();
    needles.position.set(0, 0.62, 0.42);
    const nb = new Builder();
    for (const s of [-1, 1]) {
      nb.add(cyl(0.013, 0.008, 0.5, 8), P.woodLight, { x: 0.07 * s, rz: 0.75 * s, rx: 0.3 });
      nb.add(sph(0.025), P.scarfA, { x: 0.07 * s + 0.17 * s, y: 0.17, rz: 0 });
    }
    nb.add(new THREE.BoxGeometry(0.2, 0.12, 0.05), P.scarfA, { y: -0.07 });
    nb.add(new THREE.BoxGeometry(0.2, 0.03, 0.055), P.scarfB, { y: -0.03 });
    needles.add(nb.build());
    body.add(needles);
    return { needles, accessory: needles, bun: head, sleepHide: [needles] };
  },
};

// ---------------------------------------------------------------------------------------------------------
// 1. REMEDIOS the shepherd: very TALL and lanky, green tracksuit/cardigan, ENORMOUS straw hat, long crook,
//    whistle. Upright, long stride.
// ---------------------------------------------------------------------------------------------------------
SPECS.shepherd = {
  hipY: 0.85, hipX: 0.1, legR: 0.07, legColor: 0x3f7a55, shoe: P.apron, shoeR: 0.1,
  legExtra(b, side) { b.add(new THREE.BoxGeometry(0.018, 0.72, 0.05), P.apron, { x: 0.065 * side, y: -0.42 }); },
  shoulderX: 0.22, shoulderY: 1.62, armLen: 0.72, armR: 0.055, sleeve: 0x7fae5a, cuff: P.apron, armPose: [-0.5, 0.1],
  headR: 0.19, headY: 1.9, shadowR: 0.55, zzzUp: 0.25, noseColor: 0xf0b898,
  layers: [
    { pts: [[0.001, 0.72], [0.2, 0.7], [0.215, 0.95], [0.18, 1.25], [0.23, 1.55], [0.17, 1.66], [0.09, 1.74], [0.001, 1.76]], color: 0x7fae5a }, // long cardigan
    { pts: [[0.205, 0.71], [0.22, 0.73], [0.22, 0.745]], color: P.apron }, // hem trim
  ],
  extra({ body, head, arms, k }) {
    // WIDE straw hat, brim almost 1.1 m across
    const hat = new Builder();
    hat.add(lathe([[0.17, 0.1], [0.4, 0.075], [0.62, 0.04], [0.66, 0.07], [0.62, 0.095], [0.4, 0.125], [0.17, 0.15]]), 0xe6c87a, { y: 0.1 });
    hat.add(lathe([[0.17, 0.12], [0.18, 0.26], [0.15, 0.36], [0.08, 0.4], [0.001, 0.4]]), 0xe6c87a, { y: 0.1 });
    hat.add(tor(0.185, 0.032), P.scarfA, { y: 0.26, rx: PI / 2 });
    hat.add(tor(0.64, 0.012), 0xc9a24e, { y: 0.16, rx: PI / 2 });
    head.add(hat.build());
    const hair = new Builder();
    for (const s of [-1, 1]) hair.add(cap(0.04, 0.3), 0xe8e4de, { x: 0.15 * s, y: -0.2, z: -0.06, rz: 0.1 * s }); // pigtails
    head.add(hair.build());
    // whistle on a red cord
    const w = new Builder();
    w.add(new THREE.TorusGeometry(0.15, 0.01, 6, 24, PI * 1.2), P.scarfA, { y: 1.6, z: 0.02, rx: -1.3, rz: PI * 1.1, s: [1, 1.5, 1] });
    w.add(cyl(0.028, 0.028, 0.1, 14), P.scarfB, { y: 1.42, z: 0.22, rz: PI / 2 });
    w.add(sph(0.034), P.scarfB, { x: -0.04, y: 1.42, z: 0.22 });
    body.add(w.build());
    // long crook in the right hand: 2.5 m, taller than she is
    const crook = new THREE.Group();
    const cb = new Builder();
    cb.add(cyl(0.028, 0.034, 2.3, 14), P.wood, { y: 1.15, j: 0.004 });
    cb.add(new THREE.TorusGeometry(0.22, 0.03, 12, 28, PI * 1.45), P.wood, { y: 2.3, x: -0.2, rz: -0.3 });
    cb.add(sph(0.042), P.wood, { y: 2.3 - 0.0, x: -0.45, z: 0, rz: 0 });
    crook.add(cb.build());
    crook.position.set(0.56, 0, 0.3);
    body.add(crook);
    arms[1].rotation.set(-0.5, 0, 0.55);
    // a little bell at the crook
    return { accessory: crook, userData: { crook }, sleepHide: [] };
  },
};

// ---------------------------------------------------------------------------------------------------------
// 2. DOÑA PURA the spinner: slim, upright and posh (leans back), long flared PINK dress, extremely tall silver
//    bun tower, big pearl necklace, little pillbox hat, pink fan, glasses on a chain.
// ---------------------------------------------------------------------------------------------------------
SPECS.spinner = {
  hipY: 0.42, hipX: 0.07, legR: 0.04, legColor: P.apron, shoe: 0xb04a6a, shoeR: 0.075,
  shoulderX: 0.17, shoulderY: 1.45, armLen: 0.5, armR: 0.04, sleeve: 0xf4e4ea, cuff: P.apron, armPose: [-0.9, 0.2],
  headR: 0.17, headY: 1.77, shadowR: 0.5, lean: -0.05, lip: 0xc0405a, zzzUp: 0.5,
  layers: [
    { pts: [[0.001, 0.12], [0.4, 0.08], [0.43, 0.16], [0.32, 0.5], [0.2, 0.95], [0.13, 1.2]], color: 0xe8a0b4 },
    { pts: [[0.4, 0.1], [0.43, 0.13], [0.4, 0.17]], color: P.apron },
    { pts: [[0.13, 1.15], [0.11, 1.25], [0.14, 1.42], [0.17, 1.52], [0.09, 1.6], [0.001, 1.62]], color: 0xf4e4ea },
    { pts: [[0.14, 1.17], [0.12, 1.22], [0.14, 1.26]], color: 0xc0405a, s: [1.3, 1, 1.3] },
  ],
  extra({ body, head, arms, k }) {
    // tower of silver bun
    const h = new Builder();
    h.add(new THREE.SphereGeometry(0.2, 28, 18, 0, PI * 2, 0, 1.7), 0xc8c6d4, { y: 0.02, z: -0.02 });
    const stack = [[0.13, 0.22], [0.115, 0.34], [0.1, 0.46], [0.085, 0.57], [0.07, 0.68], [0.055, 0.78]];
    stack.forEach(([r, y], i) => h.add(sph(r), 0xc8c6d4, { y, z: -0.02, s: [1, 0.85, 1], j: 0.004, seed: i }));
    h.add(tor(0.11, 0.016), P.mustard, { y: 0.28, z: -0.02, rx: PI / 2 });
    h.add(tor(0.085, 0.014), P.mustard, { y: 0.52, z: -0.02, rx: PI / 2 });
    h.add(tor(0.065, 0.012), P.mustard, { y: 0.74, z: -0.02, rx: PI / 2 });
    h.add(new THREE.ConeGeometry(0.03, 0.14, 10), P.scarfA, { y: 0.9, z: -0.02 }); // hairpin jewel
    // a rose pin and a feather on the tower
    for (let i = 0; i < 5; i++) h.add(sph(0.04), P.dressRose, { x: 0.1 + Math.cos(i * 1.26) * 0.04, y: 0.32 + Math.sin(i * 1.26) * 0.04, z: 0.07, s: [1, 1, 0.8] });
    h.add(new THREE.CapsuleGeometry(0.012, 0.22, 4, 8), P.scarfC, { x: 0.12, y: 0.55, z: 0.04, rz: -0.5 });
    head.add(h.build());
    // glasses on a chain
    const gl = new Builder({ ink: false });
    for (const s of [-1, 1]) gl.add(tor(0.044, 0.007), P.charcoal, { x: 0.07 * s, y: 0.03, z: 0.178 });
    gl.add(new THREE.TorusGeometry(0.16, 0.005, 6, 24, PI * 1.1), P.mustard, { y: 1.72, z: 0.02, rx: -1.1, rz: PI * 1.0, s: [1, 1.2, 1] });
    head.add(gl.build());
    // pearl necklace (two drooping ropes) + brooch
    const n = new Builder();
    for (let r = 0; r < 2; r++) for (let i = 0; i < 20; i++) {
      const a = (i / 20) * PI * 2; // 0 = front
      const rad = 0.18 + r * 0.03, front = Math.max(0, Math.cos(a));
      n.add(sph(0.032), P.apron, { x: Math.sin(a) * rad, y: 1.5 - front * (0.1 + r * 0.09), z: Math.cos(a) * rad });
    }
    n.add(sph(0.05), P.scarfC, { y: 1.3, z: 0.22 });
    body.add(n.build());
    // pink fan held out to the side, fully visible
    const fan = new THREE.Group();
    const fb = new Builder();
    for (let i = 0; i < 7; i++) fb.add(new THREE.CylinderGeometry(0.36, 0.36, 0.014, 14, 1, false, PI - 1.26 + i * 0.36, 0.36), i % 2 ? 0xf08fa6 : P.apron, { rx: PI / 2 });
    fb.add(new THREE.CapsuleGeometry(0.018, 0.12, 4, 8), P.woodDark, { y: -0.06 });
    fan.add(fb.build());
    fan.position.set(0.64, 1.62, 0.2);
    fan.rotation.set(0, -0.3, 0.1);
    fan.scale.setScalar(1.15);
    body.add(fan);
    arms[1].rotation.set(-0.9, 0, 1.75);
    arms[0].rotation.set(-0.8, 0, 0.3);
    return { accessory: fan, userData: { fan }, sleepHide: [fan] };
  },
};

// ---------------------------------------------------------------------------------------------------------
// 3. MARUJA the knitter: short, wide and ROUND like a yellow bowling pin, hunched forward, a gigantic blue-rinse
//    perm with a red sports headband, huge needles, gold medal, wristbands.
// ---------------------------------------------------------------------------------------------------------
SPECS.knitter = {
  hipY: 0.24, hipX: 0.15, legR: 0.07, legColor: 0xf2e6d2, shoe: P.scarfA, shoeR: 0.12,
  shoulderX: 0.42, shoulderY: 0.98, armLen: 0.42, armR: 0.085, sleeve: 0xf2b632, cuff: P.scarfA, armPose: [-1.0, 0.0],
  headR: 0.25, headY: 1.3, shadowR: 0.75, lean: 0.14, zzzUp: 0.3, lip: P.scarfA,
  layers: [
    { pts: [[0.001, 0.2], [0.34, 0.16], [0.52, 0.38], [0.6, 0.65], [0.5, 0.92], [0.3, 1.08], [0.15, 1.13], [0.001, 1.15]], color: 0xf2b632 },
    { pts: [[0.3, 0.17], [0.47, 0.3], [0.54, 0.42]], color: 0x2f8f8f, s: [1.0, 1, 1.0] }, // teal skirt peeking out
  ],
  extra({ body, head, arms, k }) {
    // GIANT blue-rinse perm: ring behind/at the sides of the face, big dome on top
    const h = new Builder();
    for (let i = 0; i < 22; i++) { // ring (skip the face side)
      const a = (i / 22) * PI * 2;
      const x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3 - 0.04;
      if (z > 0.06) continue;
      h.add(sph(0.15), 0x8fb0f2, { x, y: 0.03 + (i % 2) * 0.08, z, j: 0.01, seed: i });
    }
    for (let i = 0; i < 9; i++) { // top dome
      const a = (i / 9) * PI * 2;
      h.add(sph(0.15), 0xa6c0f7, { x: Math.cos(a) * 0.15, y: 0.2 + (i % 2) * 0.04, z: Math.sin(a) * 0.14 - 0.05, j: 0.01, seed: 40 + i });
    }
    h.add(sph(0.19), 0xa6c0f7, { y: 0.33, z: -0.06, j: 0.01, seed: 90 });
    for (const s of [-1, 1]) h.add(sph(0.14), 0x8fb0f2, { x: 0.28 * s, y: 0.02, z: 0.04, j: 0.01, seed: 70 + s }); // side curls by the ears
    head.add(h.build());
    // sports headband + sweat bead
    const hb = new Builder();
    hb.add(tor(0.255, 0.04), P.scarfA, { y: 0.1, z: 0, rx: PI / 2 + 0.1 });
    hb.add(new THREE.BoxGeometry(0.1, 0.04, 0.02), P.apron, { y: 0.1, z: 0.265 });
    head.add(hb.build());
    // glasses (sporty, round)
    const gl = new Builder({ ink: false });
    for (const s of [-1, 1]) gl.add(tor(0.065, 0.011), P.charcoal, { x: 0.095 * s, y: 0.035, z: 0.235 });
    gl.add(cyl(0.008, 0.008, 0.05, 8), P.charcoal, { y: 0.045, z: 0.24, rz: PI / 2 });
    head.add(gl.build());
    // gold medal on a ribbon (round, big), on the chest
    const m = new Builder();
    m.add(cyl(0.12, 0.12, 0.035, 28), P.mustard, { y: 0.78, z: 0.5, rx: PI / 2 - 0.3 });
    m.add(tor(0.12, 0.02), 0xc9962a, { y: 0.78, z: 0.51, rx: -0.3 });
    m.add(new THREE.BoxGeometry(0.1, 0.3, 0.02), P.scarfA, { x: -0.05, y: 0.98, z: 0.42, rz: 0.3, rx: -0.9 });
    m.add(new THREE.BoxGeometry(0.1, 0.3, 0.02), P.scarfC, { x: 0.05, y: 0.98, z: 0.42, rz: -0.3, rx: -0.9 });
    body.add(m.build());
    // ENORMOUS needles (1.2 m) crossed low in front, with a knitted scarf growing below
    const needles = new THREE.Group();
    needles.position.set(0, 0.55, 0.62);
    const nb = new Builder();
    for (const s of [-1, 1]) {
      nb.add(cyl(0.025, 0.016, 1.3, 12), s > 0 ? P.scarfC : P.dressRose, { x: 0.12 * s, rz: 0.62 * s, rx: 0.1 });
      nb.add(sph(0.055), s > 0 ? P.scarfC : P.dressRose, { x: 0.12 * s - 0.38 * s * 0.99 + 0.0, y: 0.53, z: 0.065 });
    }
    nb.add(new THREE.BoxGeometry(0.46, 0.1, 0.09), P.scarfA, { y: -0.02, z: 0.04 });
    nb.add(new THREE.BoxGeometry(0.46, 0.1, 0.09), P.scarfB, { y: -0.12, z: 0.04 });
    nb.add(new THREE.BoxGeometry(0.46, 0.1, 0.09), P.scarfA, { y: -0.22, z: 0.04 });
    needles.add(nb.build());
    body.add(needles);
    const ball = new Builder();
    ball.add(sph(0.14), P.scarfA, { x: 0.6, y: 0.18, z: 0.5 });
    ball.add(tor(0.145, 0.012, PI * 2), 0xe97878, { x: 0.6, y: 0.18, z: 0.5, rx: 1.2 });
    ball.add(tor(0.145, 0.012, PI * 2), 0xe97878, { x: 0.6, y: 0.18, z: 0.5, ry: 1.0 });
    body.add(ball.build());
    return { needles, accessory: needles, userData: { ball }, sleepHide: [needles] };
  },
};

// ---------------------------------------------------------------------------------------------------------
// 4. CHELO the porter: rides a mobility scooter with a trailer (a long horizontal silhouette), big sunglasses,
//    polka-dot headscarf with long tails, coral jacket, the scooter is turquoise with a tall red pennant.
// ---------------------------------------------------------------------------------------------------------
SPECS.porter = {
  hipY: 0.3, hipX: 0.12, legR: 0.07, legColor: 0x2f6f9a, shoe: P.apron, shoeR: 0.1,
  shoulderX: 0.25, shoulderY: 1.05, armLen: 0.5, armR: 0.065, sleeve: 0xe8714a, cuff: P.apron, armPose: [-1.1, 0.1],
  headR: 0.2, headY: 1.35, shadowR: 0.0001, lean: 0.08, lip: P.scarfA,
  layers: [
    { pts: [[0.001, 0.3], [0.3, 0.28], [0.34, 0.5], [0.3, 0.8], [0.28, 1.0], [0.2, 1.12], [0.1, 1.18], [0.001, 1.2]], color: 0xe8714a },
    { pts: [[0.3, 0.6], [0.31, 0.8], [0.26, 1.0]], color: P.apron, phi: [-0.3, 0.6], s: [1.03, 1, 1.03] },
  ],
  extra({ body, head, arms }) {
    // polka headscarf with two long tails streaming back
    const k = new Builder();
    k.add(new THREE.SphereGeometry(0.215, 28, 18, 0, PI * 2, 0, 1.55), P.scarfA, { y: 0.02, z: -0.015 });
    for (let i = 0; i < 16; i++) {
      const th = 0.2 + (i % 4) * 0.28, ph = (i / 16) * PI * 2 * 1.3;
      k.add(sph(0.026), P.apron, { x: Math.sin(th) * Math.sin(ph) * 0.222, y: 0.02 + Math.cos(th) * 0.222, z: Math.sin(th) * Math.cos(ph) * 0.222 - 0.015, s: [1, 1, 0.5] });
    }
    k.add(sph(0.06), P.scarfA, { y: 0.0, z: -0.23 });
    for (const s of [-1, 1]) k.add(new THREE.CapsuleGeometry(0.035, 0.45, 6, 12), P.scarfA, { x: 0.06 * s, y: -0.06, z: -0.4, rx: PI / 2 + 0.15 * s, rz: 0.2 * s });
    head.add(k.build());
    // sunglasses
    const sg = new Builder();
    for (const s of [-1, 1]) sg.add(new THREE.SphereGeometry(0.075, 20, 14), P.charcoal, { x: 0.085 * s, y: 0.035, z: 0.185, s: [1.15, 0.9, 0.35] });
    sg.add(cyl(0.01, 0.01, 0.06, 8), P.mustard, { y: 0.05, z: 0.2, rz: PI / 2 });
    for (const s of [-1, 1]) sg.add(cyl(0.008, 0.008, 0.2, 8), P.mustard, { x: 0.19 * s, y: 0.04, z: 0.1, rx: PI / 2 });
    head.add(sg.build());
    // gold hoops + bracelets
    const e = new Builder();
    for (const s of [-1, 1]) e.add(tor(0.035, 0.007), P.mustard, { x: 0.2 * s, y: -0.07, ry: PI / 2 });
    head.add(e.build());
    // seated pose
    return { userData: { seated: true } };
  },
};

/** The player grandma. userData: body, head, armL, armR, legL, legR, needles, zzz, setAwake(bool). */
export function makeGrandma({ awake = true } = {}) {
  const g = buildGranny(SPECS.player, awake);
  g.userData.kind = 'player';
  return g;
}

/** Display names and one-line looks (used by the preview and the game's UI). */
export const GRANNY_VARIANTS = {
  shepherd: { name: 'Remedios', look: 'very tall, green, huge straw hat, long crook, whistle' },
  spinner: { name: 'Doña Pura', look: 'slim and upright, pink bell dress, tall silver bun, pearls, fan' },
  knitter: { name: 'Maruja', look: 'short and round, yellow, giant blue perm, red headband, huge needles, medal' },
  porter: { name: 'Chelo', look: 'on a turquoise mobility scooter with trailer, sunglasses, polka headscarf' },
};

/** kind: shepherd|spinner|knitter|porter. Porter (Chelo) comes seated on a mobility scooter. */
export function makeHelperGranny(kind, awake = true) {
  const v = GRANNY_VARIANTS[kind];
  const gr = buildGranny(SPECS[kind], awake);
  gr.userData.kind = kind;
  gr.userData.name = v.name;
  if (kind !== 'porter') return gr;
  const root = new THREE.Group();
  const sc = makeMobilityScooter();
  root.add(sc);
  const seatPose = () => {
    gr.userData.legL.rotation.x = gr.userData.legR.rotation.x = -1.45;
    gr.userData.armL.rotation.set(-1.15, 0, 0.25);
    gr.userData.armR.rotation.set(-1.15, 0, -0.25);
  };
  gr.position.set(0, sc.userData.seat.y - 0.26, sc.userData.seat.z);
  gr.userData.body.position.y = -0.0;
  seatPose();
  gr.remove(gr.children[gr.children.length - 1]); // her blob shadow: the scooter has one
  root.add(gr);
  const baseSet = gr.userData.setAwake;
  const pose0 = gr.userData.armL.rotation.clone();
  root.userData = {
    ...gr.userData, granny: gr, scooter: sc, wheels: sc.userData.wheels, trailer: sc.userData.trailer, kind, name: v.name,
    setAwake: (a) => { baseSet(a); gr.userData.legL.rotation.x = gr.userData.legR.rotation.x = -1.45; if (a) seatPose(); root.userData.awake = a; },
  };
  void pose0;
  if (!awake) root.userData.setAwake(false);
  return root;
}

/** userData: body, head, legs[], ears[], tail, wool (Group), setSheared(bool), sheared */
export function makeSheep() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  // bald pink body underneath (always there, visible when sheared)
  const skin = new Builder();
  skin.add(new THREE.SphereGeometry(0.26, 8, 6), P.sheepPink, { y: 0.52, s: [0.85, 0.85, 1.35], j: 0.01 });
  skin.add(new THREE.SphereGeometry(0.1, 6, 5), P.sheepPink, { y: 0.56, z: -0.36, s: [1, 0.9, 1] });
  skin.add(new THREE.SphereGeometry(0.07, 6, 5), P.sheepPink, { y: 0.58, z: -0.44 }); // rump
  body.add(skin.build());

  // wool: lots of lumpy puffs
  const wool = new Builder();
  const spots = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 * 3.1;
    const ring = i % 3;
    const x = Math.cos(a) * (0.17 + ring * 0.02);
    const z = Math.sin(a * 1.0) * 0.3;
    const y = 0.45 + (ring === 0 ? 0.15 : ring === 1 ? 0.08 : -0.02) + (i % 2) * 0.03;
    spots.push([x, y, z]);
  }
  spots.push([0, 0.74, 0.05], [0, 0.72, -0.2], [0, 0.7, 0.28], [0.14, 0.7, 0], [-0.14, 0.7, 0.1]);
  spots.forEach(([x, y, z], i) => wool.add(new THREE.IcosahedronGeometry(0.1 + (i % 4) * 0.015, 1), P.wool, { x, y, z, j: 0.012, seed: i }));
  const woolGroup = wool.build();
  body.add(woolGroup);

  // tail (small wool tuft, stays when sheared)
  const tail = mesh(new THREE.IcosahedronGeometry(0.06, 1), P.wool, { y: 0.55, z: -0.5, j: 0.008 });
  body.add(tail);

  // head
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.38);
  body.add(head);
  const hb = new Builder();
  hb.add(new THREE.SphereGeometry(0.13, 28, 18), P.charcoal, { z: 0.08, y: -0.02, s: [0.9, 1.05, 1.3] });
  hb.add(new THREE.SphereGeometry(0.06, 20, 14), P.sheepPink, { y: -0.07, z: 0.19, s: [1, 0.8, 1] }); // muzzle
  hb.add(new THREE.SphereGeometry(0.014, 5, 4), P.charcoal, { y: -0.04, z: 0.225 }); // nose
  for (const s of [-1, 1]) {
    hb.add(new THREE.SphereGeometry(0.022, 5, 4), P.wool, { x: 0.065 * s, y: 0.03, z: 0.15 });
    hb.add(new THREE.SphereGeometry(0.01, 4, 3), P.charcoal, { x: 0.067 * s, y: 0.03, z: 0.168 });
  }
  head.add(hb.build());
  const topknot = mesh(new THREE.IcosahedronGeometry(0.075, 1), P.wool, { y: 0.1, z: 0.0, j: 0.01 });
  head.add(topknot);
  const ears = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(0.1 * s, 0.04, 0);
    const b = new Builder();
    b.add(new THREE.SphereGeometry(0.06, 6, 4), P.charcoal, { x: 0.05 * s, s: [1, 0.3, 0.6] });
    b.add(new THREE.SphereGeometry(0.035, 5, 3), P.sheepPink, { x: 0.05 * s, y: 0.01, z: 0.003, s: [1, 0.3, 0.55] });
    ear.add(b.build());
    ear.rotation.z = -0.35 * s;
    head.add(ear);
    ears.push(ear);
  }

  // legs
  const legs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(0.13 * sx, 0.3, 0.22 * sz);
    const b = new Builder();
    b.add(new THREE.CylinderGeometry(0.035, 0.028, 0.3, 5), P.charcoal, { y: -0.15 });
    b.add(new THREE.BoxGeometry(0.06, 0.03, 0.07), P.charcoal, { y: -0.29, z: 0.01 });
    leg.add(b.build());
    body.add(leg);
    legs.push(leg);
  }
  g.add(blobShadow(0.5));

  function setSheared(v) {
    g.userData.sheared = v;
    woolGroup.visible = !v;
    topknot.scale.setScalar(v ? 0.7 : 1);
  }
  g.userData = { body, head, legs, ears, tail, wool: woolGroup, setSheared, sheared: false };
  return g;
}

/** userData: body, head, tail (pivot at base), tailTip, legs[] */
export function makeCat() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const b = new Builder();
  b.add(new THREE.CapsuleGeometry(0.12, 0.3, 3, 7), P.cat, { y: 0.2, rx: Math.PI / 2, s: [1, 1, 0.95] });
  b.add(new THREE.SphereGeometry(0.1, 6, 5), P.catLight, { y: 0.15, z: 0.12, s: [1, 0.8, 1.2] }); // chest bib
  for (let i = 0; i < 3; i++) b.add(new THREE.BoxGeometry(0.22, 0.02, 0.03), P.catDark, { y: 0.31 - Math.abs(i - 1) * 0.015, z: -0.08 + i * 0.1, rx: 0 }); // stripes
  body.add(b.build());
  const legs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lb = new Builder();
    lb.add(new THREE.CylinderGeometry(0.03, 0.028, 0.16, 5), P.cat, { y: 0.08 });
    lb.add(new THREE.SphereGeometry(0.035, 5, 4), P.catLight, { y: 0.015, z: 0.012, s: [1, 0.6, 1.3] });
    const leg = lb.build();
    leg.position.set(0.075 * sx, 0, 0.14 * sz);
    body.add(leg);
    legs.push(leg);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.36, 0.27);
  body.add(head);
  const hb = new Builder();
  hb.add(new THREE.IcosahedronGeometry(0.12, 1), P.cat, { s: [1.1, 0.95, 1] });
  hb.add(new THREE.SphereGeometry(0.05, 6, 4), P.catLight, { y: -0.04, z: 0.09, s: [1.3, 0.8, 0.8] }); // muzzle
  hb.add(new THREE.SphereGeometry(0.014, 4, 3), P.dressRose, { y: -0.01, z: 0.125 }); // nose
  for (const s of [-1, 1]) {
    hb.add(new THREE.ConeGeometry(0.05, 0.1, 4), P.catDark, { x: 0.075 * s, y: 0.12, rz: -0.25 * s });
    hb.add(new THREE.ConeGeometry(0.028, 0.06, 4), P.dressRose, { x: 0.075 * s, y: 0.115, z: 0.012, rz: -0.25 * s });
    hb.add(new THREE.SphereGeometry(0.02, 6, 4), P.mustard, { x: 0.052 * s, y: 0.03, z: 0.1, s: [1, 1.1, 0.6] });
    hb.add(new THREE.BoxGeometry(0.008, 0.032, 0.01), P.charcoal, { x: 0.052 * s, y: 0.03, z: 0.112 }); // slit pupil
    for (const k of [-1, 0, 1]) hb.add(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 3), P.apron, { x: 0.09 * s, y: -0.03 + k * 0.015, z: 0.095, rz: Math.PI / 2 + k * 0.15 }); // whiskers
  }
  head.add(hb.build());
  // tail: 3 segments hanging from a pivot
  const tail = new THREE.Group();
  tail.position.set(0, 0.25, -0.3);
  tail.rotation.x = -0.9;
  const tb = new Builder();
  tb.add(new THREE.CapsuleGeometry(0.03, 0.14, 2, 5), P.cat, { y: 0.09 });
  tail.add(tb.build());
  const tailTip = new THREE.Group();
  tailTip.position.y = 0.2;
  tailTip.rotation.x = 0.5;
  const tt = new Builder();
  tt.add(new THREE.CapsuleGeometry(0.028, 0.14, 2, 5), P.cat, { y: 0.08 });
  tt.add(new THREE.SphereGeometry(0.03, 5, 4), P.catDark, { y: 0.17 });
  tt.add(new THREE.TorusGeometry(0.029, 0.01, 3, 7), P.catDark, { y: 0.06, rx: Math.PI / 2 });
  tailTip.add(tt.build());
  tail.add(tailTip);
  body.add(tail);
  g.add(blobShadow(0.3));
  g.userData = { body, head, tail, tailTip, legs };
  return g;
}
