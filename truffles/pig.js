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
    earKind: 'floppy', patch: true, tail: 0xf08ca2, brow: 0x7a3a46, sock: 0xee8ea4, inner: 0xffc2d0, spots: true,
  },
  potbelly: {
    skin: 0x464752, skinDark: 0x2a2b32, snout: 0x55565f, hoof: 0x17171b, cheek: 0x7a4a5a,
    body: { y: 0.4, s: [0.7, 0.5, 0.74] },
    belly: { y: -0.2, s: [0.7, 0.52, 0.72] },
    head: { pos: [0, 0.6, 0.62], r: 0.46, s: [1.08, 0.95, 0.95] },
    legH: 0.17, legR: 0.1, legX: 0.3, legZ: [0.36, -0.34],
    earKind: 'upright', patch: false, tail: 0x2a2b32, brow: 0x8a8b9a, sock: 0x2a2b33, inner: 0x9a6070, spots: false,
  },
};

export function makePig(kind = 'pink') {
  const c = CFG[kind];
  const pig = new THREE.Group();
  pig.name = 'pig-' + kind;
  const root = new THREE.Group(); root.name = 'root'; pig.add(root);
  const V = (a, b, d) => new THREE.Vector3(a, b, d);

  // body (+ saggy belly)
  const bodyY = c.body.y + c.legH * 0.6;
  const body = ball(c.skin, 1, { pos: [0, bodyY, 0], scale: c.body.s, name: 'body' });
  root.add(body);
  if (c.belly) {
    const b = ball(c.skin, 1, { pos: [0, c.belly.y, 0.02], scale: c.belly.s, outline: 1.04, name: 'belly' });
    body.add(b);
    // belly wrinkle lines on both sides + a soft crease under the sag
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.2 + k * 0.05, 0.022, 6, 16, Math.PI * 0.8), toon(0x25262d));
      w.position.set(sx * (0.9 - k * 0.03), -0.06 - k * 0.13, 0.12 - k * 0.12);
      w.rotation.set(0, sx * Math.PI / 2, Math.PI * 1.1 + 0.1 * k);
      b.add(w);
    }
  }
  if (c.spots) {
    const spots = [[0.7, 0.55, 0.15, 0.15], [-0.5, 0.65, -0.45, 0.17], [0.25, 0.75, -0.6, 0.12], [-0.97, 0.05, 0.2, 0.13], [0.95, -0.1, -0.35, 0.1]];
    for (const [x, y, z, r] of spots) {
      const d = V(x, y, z).normalize();
      const p = d.clone().multiply(V(...c.body.s)).multiplyScalar(0.985).add(V(0, bodyY, 0));
      const sp = ball(0xe9889e, 1, { pos: p.toArray(), outline: 0 });
      sp.lookAt(p.clone().add(d)); sp.scale.set(r, r * 0.85, r * 0.2); sp.name = 'spot';
      root.add(sp);
    }
  }

  // head
  const head = new THREE.Group(); head.name = 'head';
  head.position.set(...c.head.pos); head.position.y += c.legH * 0.6;
  root.add(head);
  const R = c.head.r, hs = c.head.s;
  const HS = V(R * hs[0], R * hs[1], R * hs[2]);
  head.add(ball(c.skin, R, { scale: hs, name: 'skull' }));
  const onHead = (dir, k = 0.97) => dir.clone().normalize().multiply(HS).multiplyScalar(k);

  // snout: round disc with a bridge up to the forehead
  const snout = new THREE.Group(); snout.name = 'snout';
  snout.position.set(0, -R * 0.2, R * hs[2] * 0.9);
  snout.add(ball(c.snout, 1, { scale: [0.25, 0.21, 0.2], outline: 1.07 }));
  snout.add(ball(c.skin, 1, { pos: [0, 0.17, -0.1], scale: [0.15, 0.13, 0.17], outline: 0 })); // bridge
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 6, 24), toon(c.skinDark));
  rim.position.z = 0.1; rim.scale.set(1, 0.84, 1); snout.add(rim);
  for (const sx of [-1, 1]) {
    snout.add(ball(0x2a1218, 0.05, { pos: [sx * 0.085, 0.0, 0.17], scale: [0.7, 1.25, 0.5], rot: [0, 0, sx * -0.25], outline: 0 }));
  }
  if (kind === 'potbelly') {
    for (const dy of [0, 0.06]) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.17 + dy * 0.6, 0.012, 6, 20, Math.PI), toon(0x23242a));
      w.position.set(0, 0.17 + dy, -0.02); w.rotation.set(0.35, 0, 0); w.scale.set(1, 0.5, 1); snout.add(w);
    }
    for (const sx of [-1, 1]) snout.add(ball(c.skinDark, 0.06, { pos: [sx * 0.2, 0.1, -0.1], scale: [1, 0.35, 1], outline: 0 }));
    for (let k = 0; k < 2; k++) { // forehead wrinkles
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.12 + k * 0.04, 0.011, 6, 16, Math.PI * 0.8), toon(0x25262d));
      w.position.set(0, 0.36 + k * 0.07, -0.18 - k * 0.02); w.rotation.set(-0.5, 0, Math.PI * 0.1); snout.add(w);
    }
  }
  head.add(snout);

  // eyes: low and wide; each has pupil group (look + blink), closed arc, and an eyebrow
  const eyes = [], brows = [];
  for (const sx of [-1, 1]) {
    const dir = V(sx * 0.62, -0.02, 0.78).normalize();
    const e = new THREE.Group(); e.name = sx < 0 ? 'eyeL' : 'eyeR';
    e.position.copy(onHead(dir));
    e.lookAt(e.position.clone().add(dir));
    const pupil = new THREE.Group(); pupil.name = 'pupil';
    pupil.add(ball(0x120a0c, 0.092, { scale: [1, 1.12, 0.6], outline: 0 }));
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const h1 = new THREE.Mesh(sph, white); h1.scale.setScalar(0.03); h1.position.set(-sx * 0.02, 0.045, 0.045);
    const h2 = new THREE.Mesh(sph, white); h2.scale.setScalar(0.014); h2.position.set(sx * 0.03, -0.035, 0.05);
    pupil.add(h1, h2); e.add(pupil);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 14, Math.PI), new THREE.MeshBasicMaterial({ color: 0x120a0c }));
    arc.position.z = 0.025; arc.visible = false; arc.name = 'arc'; e.add(arc);
    e.userData = { pupil, arc, sx };
    head.add(e); eyes.push(e);

    const bg = new THREE.Group(); bg.name = sx < 0 ? 'browL' : 'browR';
    bg.position.copy(onHead(dir, 0.985)); bg.lookAt(bg.position.clone().add(dir));
    const bm = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI * 0.75), new THREE.MeshBasicMaterial({ color: c.brow }));
    bm.rotation.z = Math.PI * 0.125; bm.position.y = 0.135; bg.add(bm);
    bg.userData = { m: bm, sx }; head.add(bg); brows.push(bg);
  }
  // rosy cheeks
  for (const sx of [-1, 1]) {
    const dir = V(sx * 0.88, -0.28, 0.42).normalize(), p = onHead(dir);
    const ch = ball(c.cheek, 1, { pos: p.toArray(), outline: 0, name: sx < 0 ? 'cheekL' : 'cheekR' });
    ch.lookAt(p.clone().add(dir)); ch.scale.set(0.12, 0.09, 0.035);
    ch.material.transparent = true; ch.material.opacity = 0.7;
    head.add(ch);
  }
  // brown eye patch (pink pig, over the right eye)
  if (c.patch) {
    const dir = V(0.58, 0.08, 0.8).normalize(), p = onHead(dir, 0.96);
    const pa = ball(0x8a5434, 1, { pos: p.toArray(), outline: 0, name: 'patch' });
    pa.lookAt(p.clone().add(dir)); pa.scale.set(0.15, 0.15, 0.05);
    head.add(pa);
    eyes[1].position.multiplyScalar(1.015);
  }

  // ears (with inner colour)
  const ears = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group(); ear.name = sx < 0 ? 'earL' : 'earR';
    if (c.earKind === 'floppy') {
      ear.position.set(sx * R * 0.62, R * 0.72, R * 0.12);
      ear.add(blob(new THREE.ConeGeometry(0.2, 0.34, 4, 1), c.skinDark, { pos: [0, 0.1, 0], rot: [0.5, Math.PI / 4, sx * -0.15], scale: [1, 1, 0.55], outline: 1.07 }));
      ear.add(blob(new THREE.ConeGeometry(0.12, 0.22, 4, 1), c.inner, { pos: [0, 0.07, 0.035], rot: [0.5, Math.PI / 4, sx * -0.15], scale: [1, 1, 0.4], outline: 0 }));
      ear.rotation.set(0.35, 0, sx * -0.9);
    } else {
      ear.position.set(sx * R * 0.55, R * 0.8, R * 0.05);
      ear.add(blob(new THREE.ConeGeometry(0.17, 0.34, 5, 1), 0x4a4b56, { pos: [0, 0.12, 0], scale: [1, 1, 0.6], outline: 1.08 }));
      ear.add(blob(new THREE.ConeGeometry(0.1, 0.22, 5, 1), c.inner, { pos: [0, 0.09, 0.05], scale: [1, 1, 0.4], outline: 0 }));
      ear.rotation.set(-0.12, 0, sx * -0.28);
    }
    ear.userData.base = ear.rotation.clone();
    head.add(ear); ears.push(ear);
  }

  // legs: tiny and chunky, darker socks + hooves
  const legs = {};
  const [zf, zb] = c.legZ;
  for (const [n, sx, z] of [['legFL', -1, zf], ['legFR', 1, zf], ['legBL', -1, zb], ['legBR', 1, zb]]) {
    const leg = pivot(n, [sx * c.legX, c.legH + 0.06, z]);
    leg.add(blob(new THREE.CylinderGeometry(c.legR, c.legR * 1.1, c.legH + 0.02, 12), c.skin, { pos: [0, -c.legH / 2, 0], outline: 1.12 }));
    leg.add(blob(new THREE.CylinderGeometry(c.legR * 1.07, c.legR * 1.14, c.legH * 0.4, 12), c.sock, { pos: [0, -c.legH * 0.8, 0], outline: 0 }));
    leg.add(blob(new THREE.CylinderGeometry(c.legR * 1.12, c.legR * 1.2, 0.06, 12), c.hoof, { pos: [0, -c.legH - 0.005, 0], outline: 1.12 }));
    root.add(leg); legs[n] = leg;
  }

  // tail
  const tail = pivot('tail', [0, bodyY + 0.08, -c.body.s[2] * 0.95]);
  tail.add(curlyTail(c.tail));
  root.add(tail);

  // snort puffs
  const puffs = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(sph, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; m.userData = { life: 0, v: new THREE.Vector3() }; pig.add(m); puffs.push(m);
  }

  const zs = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTexture(), transparent: true, opacity: 0, depthWrite: false, fog: false }));
    sp.visible = false; sp.name = 'zzz'; pig.add(sp); zs.push(sp);
  }
  pig.userData = {
    zs, kind, root, body, head, snout, ears, tail, legs, eyes, brows, puffs, legH: c.legH,
    base: { headPos: head.position.clone(), bodyScale: body.scale.clone(), bodyY: body.position.y },
    open: 1, arcT: 0, nextBlink: 1 + Math.random() * 2, blinkT: -1, lastT: null, nextSnort: 0,
    browY: 0, browTilt: 0, earUp: 0, lx: 0, ly: 0, seed: Math.random() * 100,
  };
  pig.userData.parts = { body, head, snout, earL: ears[0], earR: ears[1], tail, ...legs };
  return pig;
}

let zTex = null;
function zTexture() {
  if (zTex) return zTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.font = 'bold 100px "Trebuchet MS", Arial Rounded MT Bold, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#2a1a1c'; g.strokeText('Z', 64, 70);
  g.fillStyle = '#fff6dc'; g.fillText('Z', 64, 70);
  zTex = new THREE.CanvasTexture(cv); zTex.colorSpace = THREE.SRGBColorSpace;
  return zTex;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const POSES = {
  //           eye open, arc(^ happy / u sleep), brow raise, brow tilt (+ = angry/focused), ear perk
  idle:      { open: 1,    arc: 0,  bY: 0,     bT: 0,     ear: 0 },
  walk:      { open: 1,    arc: 0,  bY: 0.005, bT: -0.05, ear: 0.05 },
  sniff:     { open: 0.6,  arc: 0,  bY: -0.03, bT: 0.3,   ear: -0.1 },
  happy:     { open: 0,    arc: 1,  bY: 0.03,  bT: -0.12, ear: 0.15 },
  surprised: { open: 1.3,  arc: 0,  bY: 0.07,  bT: -0.2,  ear: 0.5 },
  sleep:     { open: 0.14, arc: -1, bY: -0.02, bT: -0.25, ear: -0.3 },
};

// state: 'idle' | 'walk' | 'sniff' | 'happy' | 'surprised' | 'sleep', or { state, lookAt: Vector3 (world) }
export function animatePig(pig, t, stateArg = 'idle') {
  const state = typeof stateArg === 'string' ? stateArg : (stateArg.state || 'idle');
  const lookAt = typeof stateArg === 'string' ? null : stateArg.lookAt;
  const u = pig.userData, b = u.base, L = u.legs, P = POSES[state] || POSES.idle;
  const dt = u.lastT == null ? 0.016 : clamp(t - u.lastT, 0, 0.1); u.lastT = t;
  const k = 1 - Math.exp(-dt * 14);
  const asleep = state === 'sleep';

  // --- reset base pose
  const breathe = Math.sin(t * (asleep ? 1.2 : 2.2)) * (asleep ? 0.03 : 0.012);
  u.root.position.set(0, 0, 0); u.root.rotation.set(0, 0, 0);
  u.body.scale.copy(b.bodyScale).multiplyScalar(1 + breathe);
  u.body.position.y = b.bodyY;
  u.head.position.copy(b.headPos); u.head.rotation.set(0, 0, 0);
  u.snout.scale.set(1, 1, 1); u.snout.rotation.set(0, 0, 0);
  for (const n in L) L[n].rotation.set(0, 0, 0);

  // --- gaze: target in pig space, else slow wander
  let yaw = 0, pitch = 0;
  if (lookAt && !asleep) {
    pig.updateWorldMatrix(true, false);
    _v.copy(lookAt); pig.worldToLocal(_v);
    _v.sub(b.headPos);
    yaw = clamp(Math.atan2(_v.x, _v.z), -1.2, 1.2);
    pitch = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.6, 0.6);
    if (Math.abs(Math.atan2(_v.x, _v.z)) > 2.2) { yaw = 0; pitch = 0; }
  } else {
    yaw = Math.sin(t * 0.9 + u.seed) * Math.sin(t * 0.37 + u.seed) * 0.6;
    pitch = Math.sin(t * 0.7 + u.seed * 2) * 0.25;
  }
  const lookK = state === 'sniff' ? 0.2 : 1;
  u.lx += (clamp(yaw / 0.7, -1, 1) * 0.04 * lookK - u.lx) * k;
  u.ly += (clamp(pitch / 0.5, -1, 1) * 0.035 * lookK - u.ly) * k;
  if (!asleep && state !== 'sniff') {
    u.head.rotation.y = yaw * 0.45; u.head.rotation.x = -pitch * 0.3;
  }

  // --- blink (random), eyes open/closed
  if (u.blinkT < 0 && t > u.nextBlink) u.blinkT = t;
  let blink = 1;
  if (u.blinkT >= 0) {
    const p = (t - u.blinkT) / 0.16;
    if (p >= 1) { u.blinkT = -1; u.nextBlink = t + (asleep ? 3 : 1.2 + Math.random() * 3.6) + (Math.random() < 0.2 ? -1 : 0); if (Math.random() < 0.18) u.nextBlink = t + 0.2; }
    else blink = 1 - Math.sin(p * Math.PI);
  }
  let openT = P.open; if (asleep) openT = 0.14 + 0.06 * Math.sin(t * 0.6);
  u.open += (openT - u.open) * k;
  u.arcT += (P.arc - u.arcT) * k;
  u.browY += (P.bY - u.browY) * k;
  u.browTilt += (P.bT - u.browTilt) * k;
  u.earUp += (P.ear - u.earUp) * k;
  const o = Math.max(0.02, u.open * (P.open > 0.3 ? blink : 1));
  const showArc = Math.abs(u.arcT) > 0.5;
  for (const e of u.eyes) {
    const { pupil, arc } = e.userData;
    pupil.visible = !showArc;
    arc.visible = showArc;
    arc.rotation.z = u.arcT < 0 ? Math.PI : 0;
    arc.position.y = u.arcT < 0 ? 0.03 : -0.02;
    pupil.position.set(u.lx, u.ly, 0);
    pupil.scale.set(1 + Math.max(0, o - 1) * 0.8, o, 1);
  }
  for (const bg of u.brows) {
    bg.userData.m.position.y = 0.135 + u.browY + (state === 'idle' ? 0 : 0);
    bg.rotation.z = bg.userData.sx * u.browTilt;
  }

  // --- ears: flick + state reactions
  const flick = Math.max(0, Math.sin(t * 1.3 + 1 + u.seed)) ** 12 * Math.sin(t * 40) * 0.25;
  u.ears.forEach((e, i) => {
    const sx = i ? 1 : -1;
    e.rotation.copy(e.userData.base);
    e.rotation.z += sx * (u.earUp + (state === 'idle' ? flick * (i ? 1 : 0.4) : 0));
    e.rotation.x += Math.sin(t * 2.2 + i) * 0.02;
    if (state === 'surprised') e.rotation.z += sx * Math.sin(t * 30 + i) * 0.05;
    if (state === 'sniff') e.rotation.x += Math.max(0, Math.sin(t * 2.4 + i * 1.7)) ** 8 * 0.3; // little twitches
    if (state === 'walk') e.rotation.x += Math.sin(t * 8 - 1 + i) * 0.12;
    if (state === 'happy') e.rotation.z += sx * Math.abs(Math.sin(t * 6)) * 0.25;
  });

  // --- tail / state motion
  let wig = 0.25;
  u.tail.rotation.set(0, 0, 0);
  if (state === 'idle') { // occasional head tilt
    u.head.rotation.z = Math.max(0, Math.sin(t * 0.5 + 2 + u.seed)) ** 5 * 0.22 * Math.sign(Math.sin(t * 0.17 + u.seed) || 1);
  }
  if (state === 'walk') {
    const w = t * 8;
    L.legFL.rotation.x = L.legBR.rotation.x = Math.sin(w) * 0.7;
    L.legFR.rotation.x = L.legBL.rotation.x = -Math.sin(w) * 0.7;
    u.root.position.y = Math.abs(Math.sin(w)) * 0.035;
    u.root.rotation.z = Math.sin(w) * 0.035;
    u.head.rotation.x += Math.sin(w * 2) * 0.04;
    wig = 0.4;
  } else if (state === 'sniff') {
    u.head.rotation.x = 0.55 + Math.sin(t * 1.5) * 0.08;
    u.head.position.y -= 0.14; u.head.position.z += 0.06;
    const s = 1 + Math.sin(t * 22) * 0.1;
    u.snout.scale.set(s, 1 / s, s);
    u.snout.rotation.x = Math.sin(t * 22) * 0.05;
    u.head.rotation.y = Math.sin(t * 1.2) * 0.2 + yaw * 0.2;
    L.legFL.rotation.x = L.legFR.rotation.x = -0.15;
    u.root.rotation.x = 0.04;
    if (t > u.nextSnort) { // snort puff burst
      u.nextSnort = t + 0.9;
      u.snout.updateWorldMatrix(true, false);
      for (let n = 0; n < 3; n++) {
        const p = u.puffs.find((q) => !q.visible); if (!p) break;
        _w.setFromMatrixPosition(u.snout.matrixWorld); pig.worldToLocal(_w);
        p.position.copy(_w).add(_v.set((Math.random() - 0.5) * 0.12, 0.03, 0.16));
        p.userData.life = 0.8; p.userData.v.set((Math.random() - 0.5) * 0.15, 0.12 + Math.random() * 0.1, 0.35 + Math.random() * 0.2);
        p.visible = true;
      }
    }
  } else if (state === 'happy') {
    const h = Math.abs(Math.sin(t * 6));
    u.root.position.y = h * 0.22;
    const sq = 1 - (1 - h) * 0.05;
    u.root.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    u.head.rotation.z = Math.sin(t * 6) * 0.12; u.head.rotation.x = -0.12;
    Object.values(L).forEach((l, i) => { l.rotation.x = (h - 0.4) * (i % 2 ? 0.5 : -0.5); });
    wig = 0.7;
  } else if (state === 'surprised') {
    const pop = Math.exp(-((t * 3) % 6)) * 0; // (static: held pose)
    u.root.position.y = 0.03; u.root.scale.set(0.98, 1.03, 0.98);
    u.head.position.y += 0.03; u.head.rotation.x = -0.12 + pop;
    L.legFL.rotation.x = -0.1; L.legFR.rotation.x = 0.1;
    wig = 0.1;
  } else if (asleep) {
    u.root.position.y = -u.legH * 0.85;
    L.legFL.rotation.x = L.legFR.rotation.x = -1.35;
    L.legBL.rotation.x = L.legBR.rotation.x = 1.25;
    L.legFL.rotation.z = 0.25; L.legFR.rotation.z = -0.25;
    L.legBL.rotation.z = 0.3; L.legBR.rotation.z = -0.3;
    u.head.rotation.x = 0.28 + breathe * 2; u.head.rotation.z = 0.12; u.head.rotation.y = 0.25;
    u.head.position.y -= 0.1;
    wig = 0.05;
  }
  if (state !== 'happy' && state !== 'surprised') u.root.scale.set(1, 1, 1);
  if (!asleep) { L.legFL.rotation.z = L.legFR.rotation.z = L.legBL.rotation.z = L.legBR.rotation.z = 0; }
  const speed = state === 'happy' ? 18 : state === 'walk' ? 12 : asleep ? 1.5 : 6;
  u.tail.rotation.y = Math.sin(t * speed) * wig;
  u.tail.rotation.z = Math.sin(t * speed * 0.5) * wig * 0.3;

  // --- floating Zs while asleep
  u.zs.forEach((z, i) => {
    const ph = (t * 0.4 + i / 3) % 1;
    const on = asleep;
    z.visible = on;
    if (!on) return;
    z.position.set(b.headPos.x + 0.1 + ph * 0.35 + Math.sin(ph * 6 + i) * 0.05, b.headPos.y - u.legH * 0.85 - 0.1 + 0.35 + ph * 0.8, b.headPos.z + 0.05);
    z.scale.setScalar(0.12 + ph * 0.22);
    z.material.opacity = Math.min(1, ph * 6) * (1 - ph) * 1.3;
    z.material.rotation = -0.2 + Math.sin(ph * 5 + i) * 0.15;
  });

  // --- puffs
  for (const p of u.puffs) {
    if (!p.visible) continue;
    p.userData.life -= dt;
    if (p.userData.life <= 0) { p.visible = false; continue; }
    const a = p.userData.life / 0.8;
    p.position.addScaledVector(p.userData.v, dt);
    p.scale.setScalar(0.02 + (1 - a) * 0.05);
    p.material.opacity = a * 0.75;
  }
}
