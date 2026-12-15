// Procedural truffle pigs: chunky toon shapes, inverted-hull outlines, no external assets.
import * as THREE from 'three';

const ramp = (() => {
  const d = new Uint8Array([80, 80, 100, 170, 230, 250, 255, 255]);
  const t = new THREE.DataTexture(d, 8, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1a0f10, side: THREE.BackSide });
const sph = new THREE.SphereGeometry(1, 28, 20);

// mesh with a black back-face hull
function blob(geo, color, { pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], outline = 1.05, name } = {}) {
  const m = new THREE.Mesh(geo, toon(color));
  m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot);
  m.castShadow = true;
  if (outline) { const o = new THREE.Mesh(geo, outlineMat); o.scale.setScalar(outline); o.name = 'outline'; m.add(o); }
  if (name) m.name = name;
  return m;
}
const ball = (color, r, opts = {}) => {
  const s = opts.scale || [1, 1, 1];
  return blob(sph, color, { ...opts, scale: s.map((v) => v * r) });
};
const pivot = (name, pos) => { const g = new THREE.Group(); g.name = name; g.position.set(...pos); return g; };

function curlyTail(color) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2.6, r = 0.11 * (1 - i / 34);
    pts.push(new THREE.Vector3(Math.sin(i * 0.2) * 0.02, r * (1 - Math.cos(a)) + i * 0.004, -(i / 24) * 0.12 - r * Math.sin(a)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.032, 8), toon(color)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.05, 8), outlineMat));
  return g;
}

const CFG = {
  pink: {
    skin: 0xf7a1b4, skinDark: 0xe9798f, snout: 0xff86a0, hoof: 0xc4607a, cheek: 0xff6f8d,
    body: { y: 0.52, s: [0.62, 0.55, 0.72] }, belly: null,
    head: { pos: [0, 0.72, 0.58], r: 0.5, s: [1.08, 0.98, 0.95] },
    legH: 0.26, legR: 0.095, legX: 0.27, legZ: [0.36, -0.34],
    earKind: 'floppy', patch: true, tail: 0xf08ca2,
  },
  potbelly: {
    skin: 0x464752, skinDark: 0x2a2b32, snout: 0x55565f, hoof: 0x17171b, cheek: 0x7a4a5a,
    body: { y: 0.4, s: [0.7, 0.5, 0.74] },
    belly: { y: -0.12, s: [0.68, 0.46, 0.7] },
    head: { pos: [0, 0.6, 0.62], r: 0.46, s: [1.08, 0.95, 0.95] },
    legH: 0.17, legR: 0.1, legX: 0.3, legZ: [0.36, -0.34],
    earKind: 'upright', patch: false, tail: 0x2a2b32,
  },
};

export function makePig(kind = 'pink') {
  const c = CFG[kind];
  const pig = new THREE.Group();
  pig.name = 'pig-' + kind;
  const root = new THREE.Group(); root.name = 'root'; pig.add(root);

  // body (+ saggy belly)
  const body = ball(c.skin, 1, { pos: [0, c.body.y + c.legH * 0.6, 0], scale: c.body.s, name: 'body' });
  root.add(body);
  if (c.belly) {
    const b = ball(c.skin, 1, { pos: [0, c.belly.y, 0.02], scale: c.belly.s, outline: 1.04, name: 'belly' });
    body.add(b);
    // slight back dip / hunch
    body.userData.belly = b;
  }

  // head
  const head = new THREE.Group(); head.name = 'head';
  head.position.set(...c.head.pos); head.position.y += c.legH * 0.6;
  root.add(head);
  const skull = ball(c.skin, c.head.r, { scale: c.head.s, name: 'skull' });
  head.add(skull);
  const R = c.head.r, hs = c.head.s;

  // snout disc + nostrils
  const snout = new THREE.Group(); snout.name = 'snout';
  snout.position.set(0, -R * 0.2, R * hs[2] * 0.93);
  const disc = ball(c.snout, 1, { scale: [0.25, 0.2, 0.17], outline: 1.07 });
  snout.add(disc);
  if (kind === 'potbelly') { // wrinkles
    for (const dy of [-0.05, 0.02]) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.2 + dy * 0.2, 0.012, 6, 20, Math.PI), toon(0x23242a));
      w.position.set(0, 0.16 + dy + 0.03, -0.02); w.rotation.set(0.35, 0, 0); w.scale.set(1, 0.5, 1);
      snout.add(w);
    }
    for (const sx of [-1, 1]) {
      const f = ball(c.skinDark, 0.06, { pos: [sx * 0.19, 0.1, -0.1], scale: [1, 0.35, 1], outline: 0 });
      snout.add(f);
    }
  }
  for (const sx of [-1, 1]) {
    const n = ball(0x2a1218, 0.045, { pos: [sx * 0.085, 0.01, 0.15], scale: [0.7, 1.2, 0.5], outline: 0 });
    snout.add(n);
  }
  head.add(snout);

  // eyes: low and wide, big shiny dots
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.name = sx < 0 ? 'eyeL' : 'eyeR';
    const dir = new THREE.Vector3(sx * 0.62, -0.02, 0.78).normalize();
    e.position.copy(dir).multiply(new THREE.Vector3(R * hs[0], R * hs[1], R * hs[2])).multiplyScalar(0.97);
    e.lookAt(e.position.clone().add(dir));
    const eb = ball(0x120a0c, 0.092, { scale: [1, 1.12, 0.6], outline: 0 });
    e.add(eb);
    const h1 = new THREE.Mesh(sph, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    h1.scale.setScalar(0.03); h1.position.set(sx * -0.02 + 0.0, 0.045, 0.045); e.add(h1);
    const h2 = h1.clone(); h2.scale.setScalar(0.014); h2.position.set(sx * 0.03, -0.035, 0.05); e.add(h2);
    head.add(e); eyes.push(e);
  }
  // rosy cheeks
  for (const sx of [-1, 1]) {
    const dir = new THREE.Vector3(sx * 0.88, -0.28, 0.42).normalize();
    const p = dir.clone().multiply(new THREE.Vector3(R * hs[0], R * hs[1], R * hs[2])).multiplyScalar(0.97);
    const ch = ball(c.cheek, 0.1, { pos: p.toArray(), scale: [1, 0.8, 0.3], outline: 0, name: sx < 0 ? 'cheekL' : 'cheekR' });
    ch.lookAt(p.clone().add(dir)); ch.scale.set(0.1, 0.08, 0.035);
    ch.material.transparent = true; ch.material.opacity = 0.75;
    head.add(ch);
  }
  // brown eye patch (pink pig, over the right eye)
  if (c.patch) {
    const dir = new THREE.Vector3(0.58, 0.08, 0.8).normalize();
    const p = dir.clone().multiply(new THREE.Vector3(R * hs[0], R * hs[1], R * hs[2])).multiplyScalar(0.96);
    const pa = ball(0x8a5434, 0.2, { pos: p.toArray(), outline: 0, name: 'patch' });
    pa.lookAt(p.clone().add(dir)); pa.scale.set(0.15, 0.15, 0.05);
    head.add(pa);
    // move that eye outward a hair so it sits on the patch
    eyes[1].position.multiplyScalar(1.015);
  }

  // ears
  const ears = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group(); ear.name = sx < 0 ? 'earL' : 'earR';
    if (c.earKind === 'floppy') {
      ear.position.set(sx * R * 0.62, R * 0.72, R * 0.12);
      const cone = blob(new THREE.ConeGeometry(0.2, 0.34, 4, 1), c.skinDark, { pos: [0, 0.1, 0], rot: [0.5, Math.PI / 4, sx * -0.15], scale: [1, 1, 0.55], outline: 1.07 });
      ear.add(cone);
      ear.rotation.z = sx * -0.9; ear.rotation.x = 0.35;
      ear.userData.base = ear.rotation.clone();
    } else {
      ear.position.set(sx * R * 0.55, R * 0.8, R * 0.05);
      const cone = blob(new THREE.ConeGeometry(0.17, 0.34, 5, 1), 0x4a4b56, { pos: [0, 0.12, 0], scale: [1, 1, 0.6], outline: 1.08 });
      const inner = blob(new THREE.ConeGeometry(0.1, 0.22, 5, 1), 0x8a5a68, { pos: [0, 0.09, 0.05], scale: [1, 1, 0.4], outline: 0 });
      ear.add(cone, inner);
      ear.rotation.z = sx * -0.28; ear.rotation.x = -0.12;
      ear.userData.base = ear.rotation.clone();
    }
    head.add(ear); ears.push(ear);
  }

  // legs: tiny and chunky
  const legs = {};
  const [zf, zb] = c.legZ;
  for (const [n, sx, z] of [['legFL', -1, zf], ['legFR', 1, zf], ['legBL', -1, zb], ['legBR', 1, zb]]) {
    const leg = pivot(n, [sx * c.legX, c.legH + 0.06, z]);
    const cyl = blob(new THREE.CylinderGeometry(c.legR, c.legR * 1.1, c.legH + 0.02, 12), c.skin, { pos: [0, -c.legH / 2, 0], outline: 1.12 });
    const hoof = blob(new THREE.CylinderGeometry(c.legR * 1.12, c.legR * 1.2, 0.06, 12), c.hoof, { pos: [0, -c.legH - 0.005, 0], outline: 1.12 });
    leg.add(cyl, hoof);
    root.add(leg); legs[n] = leg;
  }

  // tail
  const tail = pivot('tail', [0, c.body.y + c.legH * 0.6 + 0.08, -c.body.s[2] * 0.95]);
  tail.add(curlyTail(c.tail));
  root.add(tail);

  pig.userData = {
    kind, root, body, head, snout, ears, tail, legs, eyes,
    base: { headPos: head.position.clone(), bodyScale: body.scale.clone(), bodyY: body.position.y },
  };
  pig.userData.parts = { body, head, snout, earL: ears[0], earR: ears[1], tail, ...legs };
  return pig;
}

// state: 'idle' | 'walk' | 'sniff' | 'happy'
export function animatePig(pig, t, state = 'idle') {
  const u = pig.userData, b = u.base, L = u.legs;
  const breathe = Math.sin(t * 2.2) * 0.012;
  u.root.position.y = 0; u.root.rotation.set(0, 0, 0);
  u.body.scale.copy(b.bodyScale).multiplyScalar(1 + breathe);
  u.body.position.y = b.bodyY;
  u.head.position.copy(b.headPos); u.head.rotation.set(0, 0, 0);
  u.snout.scale.set(1, 1, 1); u.snout.rotation.set(0, 0, 0);
  for (const k in L) L[k].rotation.set(0, 0, 0);

  // ear flick every few seconds
  const flick = Math.max(0, Math.sin(t * 1.3 + 1)) ** 12 * Math.sin(t * 40) * 0.25;
  u.ears.forEach((e, i) => {
    e.rotation.copy(e.userData.base);
    e.rotation.z += (i ? 1 : -1) * flick * (i ? 1 : 0.4);
    e.rotation.x += Math.sin(t * 2.2) * 0.02;
  });
  // tail wiggle
  let wig = 0.25;
  u.tail.rotation.set(0, 0, 0);

  if (state === 'walk') {
    const w = t * 8;
    L.legFL.rotation.x = Math.sin(w) * 0.7; L.legBR.rotation.x = Math.sin(w) * 0.7;
    L.legFR.rotation.x = -Math.sin(w) * 0.7; L.legBL.rotation.x = -Math.sin(w) * 0.7;
    u.root.position.y = Math.abs(Math.sin(w)) * 0.035;
    u.root.rotation.z = Math.sin(w) * 0.035;
    u.head.rotation.x = Math.sin(w * 2) * 0.04;
    wig = 0.4;
  } else if (state === 'sniff') {
    const dip = 0.55 + Math.sin(t * 1.5) * 0.08;
    u.head.rotation.x = dip;
    u.head.position.y -= 0.14; u.head.position.z += 0.06;
    const s = 1 + Math.sin(t * 22) * 0.1;
    u.snout.scale.set(s, 1 / s, s);
    u.snout.rotation.x = Math.sin(t * 22) * 0.05;
    u.head.rotation.y = Math.sin(t * 1.2) * 0.2;
    L.legFL.rotation.x = -0.15; L.legFR.rotation.x = -0.15;
    u.root.rotation.x = 0.04;
  } else if (state === 'happy') {
    const h = Math.abs(Math.sin(t * 6));
    u.root.position.y = h * 0.22;
    const squash = 1 - (1 - h) * 0.05;
    u.root.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    u.head.rotation.z = Math.sin(t * 6) * 0.12;
    u.head.rotation.x = -0.12;
    Object.values(L).forEach((l, i) => { l.rotation.x = (h - 0.4) * (i % 2 ? 0.5 : -0.5); });
    u.ears.forEach((e, i) => { e.rotation.z += (i ? 1 : -1) * h * 0.25; });
    wig = 0.7;
  }
  if (state !== 'happy') u.root.scale.set(1, 1, 1);
  const speed = state === 'happy' ? 18 : state === 'walk' ? 12 : 6;
  u.tail.rotation.y = Math.sin(t * speed) * wig;
  u.tail.rotation.z = Math.sin(t * speed * 0.5) * wig * 0.3;
}
