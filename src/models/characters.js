// Characters: grandma (+ helper variants), sheep, cat. Metres, origin on ground, facing +Z.
import * as THREE from 'three';
import { PALETTE, Builder, mesh, blobShadow } from './palette.js';
import { makeMobilityScooter } from './props.js';

const P = PALETTE;

/** Small floating "Z" from three boxes. */
function makeZ(size, color) {
  const b = new Builder();
  const t = size * 0.22;
  b.add(new THREE.BoxGeometry(size, t, t), color, { y: size / 2 });
  b.add(new THREE.BoxGeometry(size, t, t), color, { y: -size / 2 });
  b.add(new THREE.BoxGeometry(size * 1.35, t, t), color, { rz: 0.9 });
  return b.build();
}

/**
 * opts: dress, hair, cardigan, apron, accessory ('needles'|'crook'|'spindle'|'basket'|'none'), awake
 * userData: body, head, armL, armR, legL, legR, accessory, needles?, bun, zzz, setAwake(bool)
 */
export function makeGrandma({ dress = P.dress, hair = P.hair, cardigan = P.cardigan, apron = P.apron, accessory = 'needles', awake = true, legColor = P.apron, decorate } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  // legs (stockings + shoes), pivot at hip
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(0.09 * side, 0.34, 0);
    const b = new Builder();
    b.add(new THREE.CylinderGeometry(0.045, 0.04, 0.3, 6), legColor, { y: -0.17 });
    b.add(new THREE.SphereGeometry(0.075, 7, 5), P.woodDark, { y: -0.31, z: 0.04, s: [1, 0.6, 1.5] }); // shoe
    b.add(new THREE.BoxGeometry(0.1, 0.02, 0.05), P.woodDark, { y: -0.335, z: -0.03 }); // heel
    leg.add(b.build());
    body.add(leg);
    legs.push(leg);
  }

  // dress, cardigan, apron, buttons
  const torso = new Builder();
  torso.add(new THREE.CylinderGeometry(0.21, 0.4, 0.58, 9), dress, { y: 0.6, j: 0.012, seed: 3 }); // skirt
  torso.add(new THREE.TorusGeometry(0.39, 0.02, 4, 12), P.apron, { y: 0.31, rx: Math.PI / 2, s: [1, 1, 1] }); // hem trim
  torso.add(new THREE.CylinderGeometry(0.19, 0.23, 0.34, 9), cardigan, { y: 0.97, j: 0.01, seed: 5 }); // cardigan torso
  torso.add(new THREE.SphereGeometry(0.22, 8, 6), cardigan, { y: 1.1, s: [1.05, 0.55, 0.85] }); // shoulders
  torso.add(new THREE.CylinderGeometry(0.2, 0.33, 0.5, 9, 1, false, -0.85, 1.7), apron, { y: 0.55, s: [1.04, 1, 1.04] });
  torso.add(new THREE.BoxGeometry(0.2, 0.02, 0.1), apron, { y: 0.86, z: 0.2 }); // apron bib hem
  torso.add(new THREE.BoxGeometry(0.14, 0.12, 0.03), P.mustard, { y: 0.5, z: 0.35 }); // apron pocket
  for (let i = 0; i < 3; i++) torso.add(new THREE.SphereGeometry(0.018, 5, 4), P.woodDark, { y: 1.06 - i * 0.1, z: 0.2 - i * 0.004 });
  torso.add(new THREE.TorusGeometry(0.12, 0.03, 5, 10), P.apron, { y: 1.2, z: 0.02, rx: Math.PI / 2, s: [1, 1, 0.8] }); // collar
  body.add(torso.build());

  // arms: pivot at shoulder, hand at local (0,-0.38,0)
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(0.24 * side, 1.12, 0);
    const b = new Builder();
    b.add(new THREE.CapsuleGeometry(0.052, 0.26, 3, 6), cardigan, { y: -0.17 });
    b.add(new THREE.TorusGeometry(0.052, 0.015, 4, 8), apron, { y: -0.3, rx: Math.PI / 2 }); // cuff
    b.add(new THREE.SphereGeometry(0.05, 6, 5), P.skin, { y: -0.37 });
    arm.add(b.build());
    arm.rotation.set(-0.75, 0, 0.12 * side);
    body.add(arm);
    arms.push(arm);
  }

  // head
  const head = new THREE.Group();
  head.position.y = 1.33;
  body.add(head);
  const hb = new Builder();
  hb.add(new THREE.IcosahedronGeometry(0.17, 1), P.skin, { s: [1, 1.05, 1] });
  hb.add(new THREE.SphereGeometry(0.033, 6, 5), P.skin, { y: -0.015, z: 0.17 }); // nose
  for (const s of [-1, 1]) {
    hb.add(new THREE.SphereGeometry(0.03, 5, 4), P.skin, { x: 0.17 * s, y: -0.01, s: [0.6, 1.2, 0.9] }); // ears
    hb.add(new THREE.SphereGeometry(0.032, 6, 4), P.blush, { x: 0.095 * s, y: -0.05, z: 0.13, s: [1.2, 0.8, 0.5] }); // cheeks
    hb.add(new THREE.TorusGeometry(0.052, 0.01, 5, 12), P.glasses, { x: 0.075 * s, y: 0.025, z: 0.155 }); // glasses
    hb.add(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 4), P.glasses, { x: 0.155 * s, y: 0.03, z: 0.08, rx: Math.PI / 2 }); // arms
    hb.add(new THREE.SphereGeometry(0.075, 6, 5), hair, { x: 0.1 * s, y: -0.04, z: -0.07, s: [0.7, 1, 0.9] }); // side hair
    hb.add(new THREE.SphereGeometry(0.03, 5, 4), hair, { x: 0.065 * s, y: 0.1, z: 0.14, s: [1.4, 0.7, 0.8] }); // fringe
  }
  hb.add(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 4), P.glasses, { y: 0.03, z: 0.16, rz: Math.PI / 2 }); // bridge
  hb.add(new THREE.IcosahedronGeometry(0.18, 1), hair, { y: 0.05, z: -0.045, s: [1, 0.85, 1.02] }); // hair cap
  hb.add(new THREE.IcosahedronGeometry(0.085, 1), hair, { y: 0.2, z: -0.1, j: 0.01 }); // bun
  hb.add(new THREE.TorusGeometry(0.075, 0.012, 4, 10), P.dressRose, { y: 0.17, z: -0.09, rx: 1.0 }); // hair tie
  head.add(hb.build());
  // face parts that swap with sleep
  const eyes = new Builder();
  const closed = new Builder();
  for (const s of [-1, 1]) {
    eyes.add(new THREE.SphereGeometry(0.013, 5, 4), P.charcoal, { x: 0.075 * s, y: 0.025, z: 0.168 });
    closed.add(new THREE.TorusGeometry(0.02, 0.005, 3, 6, Math.PI), P.charcoal, { x: 0.075 * s, y: 0.03, z: 0.168, rz: Math.PI });
  }
  const smile = new THREE.Group();
  const sb = new Builder();
  sb.add(new THREE.TorusGeometry(0.03, 0.006, 3, 8, Math.PI), P.dressRose, { rz: Math.PI });
  smile.add(sb.build());
  smile.position.set(0, -0.055, 0.165);
  const eyesOpen = eyes.build();
  const eyesClosed = closed.build();
  head.add(eyesOpen, eyesClosed, smile);
  eyesClosed.visible = false;

  // accessory
  let acc = null;
  let needles = null;
  const armR = arms[1];
  if (accessory === 'needles') {
    needles = new THREE.Group();
    needles.position.set(0, 0.78, 0.3);
    const b = new Builder();
    for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.011, 0.007, 0.4, 5), P.woodLight, { x: 0.06 * s, rz: 0.8 * s, rx: 0.3 });
    b.add(new THREE.BoxGeometry(0.15, 0.1, 0.04), P.scarfA, { y: -0.07 });
    b.add(new THREE.BoxGeometry(0.15, 0.025, 0.045), P.scarfB, { y: -0.03 });
    needles.add(b.build());
    body.add(needles);
    acc = needles;
  } else if (accessory === 'crook') {
    acc = new THREE.Group();
    acc.position.set(0.3, 0, 0.27);
    const b = new Builder();
    b.add(new THREE.CylinderGeometry(0.02, 0.025, 1.6, 6), P.wood, { y: 0.8, j: 0.004 });
    b.add(new THREE.TorusGeometry(0.1, 0.02, 5, 10, Math.PI * 1.3), P.wood, { y: 1.64, x: -0.1, rz: -0.2 });
    acc.add(b.build());
    body.add(acc);
    armR.rotation.set(-0.6, 0, -0.1);
  } else if (accessory === 'spindle') {
    acc = new THREE.Group();
    acc.position.set(0, -0.37, 0.02);
    const b = new Builder();
    b.add(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 4), P.woodLight, { y: -0.1 });
    b.add(new THREE.ConeGeometry(0.05, 0.12, 6), P.wool, { y: -0.12, j: 0.006 }); // wool on spindle
    b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8), P.wood, { y: -0.28 }); // whorl
    b.add(new THREE.CylinderGeometry(0.005, 0.005, 0.25, 3), P.wool, { y: 0.1 }); // thread
    acc.add(b.build());
    armR.add(acc);
    armR.rotation.set(-1.0, 0, -0.1);
  } else if (accessory === 'basket') {
    acc = new THREE.Group();
    acc.position.set(0.02, -0.4, 0.04);
    const b = new Builder();
    b.add(new THREE.CylinderGeometry(0.13, 0.1, 0.12, 8, 1, true), P.woodLight, { y: -0.08 });
    b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 8), P.wood, { y: -0.14 });
    b.add(new THREE.TorusGeometry(0.13, 0.01, 4, 10, Math.PI), P.wood, { y: -0.02, rz: 0 });
    for (const [x, z, c] of [[0, 0, P.scarfA], [0.06, 0.03, P.scarfC], [-0.05, 0.04, P.scarfB]]) b.add(new THREE.IcosahedronGeometry(0.06, 1), c, { x, y: -0.02, z });
    acc.add(b.build());
    armR.add(acc);
    armR.rotation.set(-0.2, 0, -0.15);
  }
  if (acc && accessory !== 'needles') acc.userData.kind = accessory;

  // sleepy "Z"s
  const zzz = new THREE.Group();
  const z1 = makeZ(0.1, P.scarfC);
  const z2 = makeZ(0.07, P.scarfC);
  z2.position.set(0.12, 0.14, 0);
  z1.position.set(0, 0, 0);
  zzz.add(z1, z2);
  zzz.position.set(0.3, 1.62, 0.1);
  zzz.visible = false;
  g.add(zzz);

  g.add(blobShadow(0.5));

  const armPose = arms.map((a) => a.rotation.clone());
  function setAwake(a) {
    g.userData.awake = a;
    eyesOpen.visible = a;
    eyesClosed.visible = !a;
    zzz.visible = !a;
    head.rotation.x = a ? 0 : 0.5;
    head.position.set(0, a ? 1.33 : 1.28, a ? 0 : 0.06);
    body.rotation.x = a ? 0 : 0.1;
    arms.forEach((arm, i) => {
      if (a) arm.rotation.copy(armPose[i]);
      else arm.rotation.set(-0.3, 0, 0.2 * (i ? 1 : -1));
    });
    if (needles) needles.visible = a;
  }
  const parts = { g, body, head, arms, legs, needles, accessory: acc, hair, dress, cardigan };
  if (decorate) decorate(parts);
  g.userData = { body, head, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1], accessory: acc, needles, bun: null, zzz, eyesOpen, eyesClosed, setAwake, awake: true };
  if (!awake) setAwake(false);
  return g;
}

/** Named helper grannies, each with a distinct silhouette. */
export const GRANNY_VARIANTS = {
  shepherd: {
    name: 'Remedios',
    dress: P.leafDark, hair: 0xd8d4cc, accessory: 'crook', cardigan: 0xc9a27a, legColor: 0x3f5f8a,
    decorate({ body, head, legs }) {
      // wide-brimmed straw hat
      const h = new Builder();
      h.add(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 14), 0xe0c27a, { y: 0.14, j: 0.01 });
      h.add(new THREE.CylinderGeometry(0.15, 0.18, 0.15, 10), 0xe0c27a, { y: 0.22, j: 0.008 });
      h.add(new THREE.TorusGeometry(0.17, 0.02, 4, 12), P.scarfA, { y: 0.17, rx: Math.PI / 2 });
      head.add(h.build());
      // whistle on a cord
      const w = new Builder();
      w.add(new THREE.TorusGeometry(0.11, 0.006, 3, 12), P.apron, { y: 1.12, z: 0.06, rx: 1.35, s: [1, 1.2, 1] });
      w.add(new THREE.CylinderGeometry(0.015, 0.015, 0.06, 5), P.stone, { y: 0.97, z: 0.22, rz: Math.PI / 2 });
      w.add(new THREE.SphereGeometry(0.02, 5, 4), P.stone, { x: 0.03, y: 0.97, z: 0.22 });
      body.add(w.build());
      // tracksuit stripe on the legs
      legs.forEach((leg, i) => {
        const s = i ? 1 : -1;
        const stripe = new Builder();
        stripe.add(new THREE.BoxGeometry(0.012, 0.3, 0.02), P.apron, { x: 0.044 * s, y: -0.17 });
        leg.add(stripe.build());
      });
    },
  },
  spinner: {
    name: 'Doña Pura',
    dress: 0x8b8aa8, hair: 0xaeacb6, accessory: 'spindle', cardigan: 0xe6dcea, legColor: P.apron,
    decorate({ body, head }) {
      const h = new Builder();
      h.add(new THREE.IcosahedronGeometry(0.07, 1), 0xaeacb6, { y: 0.31, z: -0.1, j: 0.006 }); // tall perfect bun
      h.add(new THREE.CylinderGeometry(0.05, 0.075, 0.1, 8), 0xaeacb6, { y: 0.26, z: -0.1 });
      h.add(new THREE.TorusGeometry(0.06, 0.008, 3, 10), P.mustard, { y: 0.24, z: -0.1, rx: Math.PI / 2 }); // hair pin
      head.add(h.build());
      const n = new Builder();
      for (let i = 0; i < 14; i++) { // pearls
        const a = Math.PI * 0.1 + (i / 13) * Math.PI * 0.8;
        n.add(new THREE.SphereGeometry(0.018, 5, 4), P.apron, { x: Math.cos(a) * 0.13, y: 1.17 - Math.sin(a) * 0.07 + 0.05, z: Math.sin(a) * 0.13 * 0.9 + 0.04 });
      }
      n.add(new THREE.TorusGeometry(0.15, 0.007, 3, 14, Math.PI * 1.3), P.mustard, { y: 1.12, z: 0.03, rx: 1.0, rz: Math.PI * 1.35 }); // glasses chain
      n.add(new THREE.BoxGeometry(0.1, 0.01, 0.01), P.mustard, { x: 0.0, y: 1.0, z: 0.22 });
      body.add(n.build());
    },
  },
  knitter: {
    name: 'Maruja',
    dress: P.dressTeal, hair: 0xe8e0d0, accessory: 'needles', cardigan: P.mustard, legColor: P.apron,
    decorate({ body, head, arms, needles }) {
      const h = new Builder();
      for (let i = 0; i < 12; i++) { // curly perm
        const a = (i / 12) * Math.PI * 2;
        h.add(new THREE.IcosahedronGeometry(0.06, 1), 0xe8e0d0, { x: Math.cos(a) * 0.17, y: 0.04 + (i % 2) * 0.05, z: Math.sin(a) * 0.17 - 0.03, j: 0.008, seed: i });
      }
      for (let i = 0; i < 5; i++) h.add(new THREE.IcosahedronGeometry(0.07, 1), 0xe8e0d0, { x: (i - 2) * 0.07, y: 0.17, z: -0.03 + (i % 2) * 0.05, j: 0.008, seed: 30 + i });
      h.add(new THREE.TorusGeometry(0.17, 0.022, 4, 14), P.scarfA, { y: 0.1, z: 0.0, rx: Math.PI / 2 + 0.15 }); // sweatband
      h.add(new THREE.BoxGeometry(0.06, 0.03, 0.01), P.apron, { y: 0.1, z: 0.19 });
      head.add(h.build());
      for (const arm of arms) { // wristbands
        const w = new Builder();
        w.add(new THREE.CylinderGeometry(0.058, 0.058, 0.05, 7), P.scarfA, { y: -0.33 });
        arm.add(w.build());
      }
      if (needles) needles.scale.setScalar(1.7);
      // headband sweat drops
    },
  },
  porter: {
    name: 'Chelo',
    dress: P.roofRed, hair: 0xb8b4bc, accessory: 'basket', cardigan: 0xe0c8a8, legColor: P.apron,
    decorate({ head }) {
      const s = new Builder();
      for (const x of [-1, 1]) s.add(new THREE.BoxGeometry(0.075, 0.05, 0.015), P.charcoal, { x: 0.075 * x, y: 0.025, z: 0.175, j: 0.003 });
      s.add(new THREE.BoxGeometry(0.04, 0.012, 0.012), P.charcoal, { y: 0.035, z: 0.175 });
      s.add(new THREE.BoxGeometry(0.012, 0.012, 0.15), P.charcoal, { x: 0.12, y: 0.035, z: 0.1 });
      s.add(new THREE.BoxGeometry(0.012, 0.012, 0.15), P.charcoal, { x: -0.12, y: 0.035, z: 0.1 });
      head.add(s.build());
      const k = new Builder(); // headscarf
      k.add(new THREE.SphereGeometry(0.185, 8, 5, 0, Math.PI * 2, 0, 1.0), P.scarfC, { y: 0.03, z: -0.01 });
      k.add(new THREE.ConeGeometry(0.05, 0.14, 4), P.scarfC, { y: 0.0, z: -0.2, rx: -1.9 });
      head.add(k.build());
    },
  },
};

/** kind: shepherd|spinner|knitter|porter. Porter (Chelo) comes seated on a mobility scooter. */
export function makeHelperGranny(kind, awake = true) {
  const v = GRANNY_VARIANTS[kind];
  const gr = makeGrandma({ ...v, awake });
  gr.userData.kind = kind;
  gr.userData.name = v.name;
  if (kind !== 'porter') return gr;
  const root = new THREE.Group();
  const sc = makeMobilityScooter();
  root.add(sc);
  gr.position.set(0, 0.2, -0.15);
  gr.userData.legL.rotation.x = gr.userData.legR.rotation.x = -1.35;
  gr.userData.armL.rotation.x = gr.userData.armR.rotation.x = -1.1;
  gr.remove(gr.children[gr.children.length - 1]); // drop her blob shadow, scooter has one
  root.add(gr);
  root.userData = { ...gr.userData, granny: gr, scooter: sc, wheels: sc.userData.wheels, setAwake: (a) => { gr.userData.setAwake(a); if (a) { gr.userData.legL.rotation.x = gr.userData.legR.rotation.x = -1.35; gr.userData.armL.rotation.x = gr.userData.armR.rotation.x = -1.1; } } };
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
  hb.add(new THREE.BoxGeometry(0.17, 0.2, 0.26), P.charcoal, { z: 0.05, y: -0.02, j: 0.01 });
  hb.add(new THREE.BoxGeometry(0.1, 0.07, 0.1), P.sheepPink, { y: -0.07, z: 0.17 }); // muzzle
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
