// Truffle Wood: props.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as S from '../sim.js';
import { sfx } from '../sound.js';
import { st } from './state.js';
import { GLOW, WRAP, csm, lin, o, refreshShadows, scene, toMesh } from './scene.js';
import { groundAt, leafTex, pbr } from './world.js';
import { spots, trees } from './vegetation.js';
import { T, VARIANTS, instBuf, putM, tGeos } from './truffles.js';
import { thinModel } from './assets.js';

// ---------- three.js Group -> Babylon: bake world matrices, merge by kind (lit vertex-colour / unlit / textured) ----------
function bakeGroup(group, name) {
  group.updateMatrixWorld(true); const lit = [], unlit = [], out = [];
  group.traverse(m => { if (!m.isMesh) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
    if (m.material.map) { const mesh = toMesh(name + 'Tex', g), mt = new B.StandardMaterial(name + 'TexM', scene);
      mt.emissiveTexture = new B.Texture(m.material.map.image.toDataURL(), scene); mt.disableLighting = true; mt.backFaceCulling = false; mesh.material = mt; out.push(mesh); return; }
    const c = m.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3), src = g.attributes.color;
    for (let i = 0; i < n; i++) col.set(src ? [src.getX(i) * c.r, src.getY(i) * c.g, src.getZ(i) * c.b] : [c.r, c.g, c.b], i * 3);
    const clean = new THREE.BufferGeometry(); clean.setAttribute('position', g.attributes.position); clean.setAttribute('normal', g.attributes.normal); clean.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (m.material.isMeshBasicMaterial ? unlit : lit).push(clean); });
  if (lit.length) { const mesh = toMesh(name + 'Lit', mergeGeometries(lit)); mesh.material = pbr(name + 'LitM', { rough: 0.85, wrap: WRAP * 0.5 }); mesh.receiveShadows = true; csm.addShadowCaster(mesh); out.push(mesh); }
  if (unlit.length) { const mesh = toMesh(name + 'Unlit', mergeGeometries(unlit)), mt = new B.StandardMaterial(name + 'UnlitM', scene); mt.disableLighting = true; mt.diffuseColor = B.Color3.Black(); mt.emissiveColor = B.Color3.White(); mesh.material = mt; out.push(mesh); }
  return out;
}
const basic = c => new THREE.MeshBasicMaterial({ color: c }), lam = c => new THREE.MeshLambertMaterial({ color: c });

// ---------- the buyer's cart in the clearing ----------
const CART = new THREE.Vector3(3, 0, 13.5);
const cartFrame = new THREE.Group(); cartFrame.position.copy(CART); cartFrame.rotation.y = 0.4; cartFrame.lookAt(0, 0, 8);
{ const g = new THREE.Group(), wood = lam(0x9a6a3e), dark = lam(0x5c3d24), cloth = lam(0xd9503a), tm = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(2.2, 0.15, 1.3), wood, 0, 0.75, 0);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(2.2, 0.45, 0.08), wood, 0, 1.0, sx * 0.62);
  for (const sx of [-1, 1]) { const w = add(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 16), dark, -0.3, 0.45, sx * 0.75); w.rotation.x = Math.PI / 2; }
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) add(new THREE.CylinderGeometry(0.04, 0.04, 1.3), dark, x, 1.45, z);
  const roof = add(new THREE.BoxGeometry(2.5, 0.06, 1.6), cloth, 0, 2.1, 0); roof.rotation.z = 0.08;
  for (let i = 0; i < 4; i++) { const tr = new THREE.Mesh(tGeos[i], tm); tr.scale.setScalar(0.09); tr.position.set(-0.6 + i * 0.35, 0.9, 0.1 * (i % 2)); g.add(tr); }
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#f3e2c0'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#5c3d24'; x.lineWidth = 10; x.strokeRect(5, 5, 502, 150);
  x.fillStyle = '#5c3d24'; x.font = 'bold 62px Georgia'; x.textAlign = 'center'; x.fillText('Truffles bought', 256, 82); x.font = 'italic 34px Georgia'; x.fillText('press E to sell', 256, 132);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: { image: c } })); sign.position.set(0, 2.45, 0); g.add(sign);
  cartFrame.add(g); bakeGroup(cartFrame, 'cart'); cartFrame.remove(g); }
const cartCollide = new THREE.Vector3(CART.x, 0, CART.z);

// ---------- leaves: curled cards on the ground that kick up as you walk, plus some falling ----------
const curled = (() => { const g = new THREE.PlaneGeometry(0.16, 0.16, 4, 4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (x * x + y * y * 0.4) * 2.2); } g.computeVertexNormals(); g.rotateX(-Math.PI / 2); return g; })();
const leafCols = [0xd9622b, 0xeaa43a, 0xc0441f, 0xd99a3c, 0x9a3a1e].map(c => new THREE.Color(c));
const NL = 3400, NF = 260;
const leafMesh = toMesh('leaves', curled);
leafMesh.material = pbr('leafM', { tex: leafTex, alpha: true, twoSided: true, translucent: 0.4, glow: GLOW * 1.6, wrap: WRAP });
leafMesh.receiveShadows = true; leafMesh.alwaysSelectAsActiveMesh = true; // no shadow casting: the shadow map is static
const leafCol = new Float32Array((NL + NF) * 4);
const L = Array.from({ length: NL + NF }, (_, i) => {
  const falling = i % 14 === 13, a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (falling ? 14 : 22), tr = !falling && i % 3 ? spots[i % spots.length] : null;
  const c = leafCols[i % 5].clone().offsetHSL((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.12); leafCol.set([c.r, c.g, c.b, 1], i * 4);
  const lr = Math.sqrt(Math.random()) * 3.8;
  return { falling, p: tr ? new THREE.Vector3(tr[0] + Math.cos(a) * lr, 0.01, tr[1] + Math.sin(a) * lr) : new THREE.Vector3(Math.cos(a) * r, falling ? Math.random() * 8 : 0.01, Math.sin(a) * r - (falling ? 6 : 4)), v: new THREE.Vector3(),
    rot: new THREE.Euler((Math.random() - 0.5) * 0.4, Math.random() * 6.28, (Math.random() - 0.5) * 0.4), spin: new THREE.Vector3(), ph: Math.random() * 6.28, s: 0.45 + Math.random() * 1.0 };
});
const leafBuf = new Float32Array((NL + NF) * 16);
leafMesh.thinInstanceSetBuffer('matrix', leafBuf, 16, false);
leafMesh.thinInstanceSetBuffer('color', leafCol, 4, true);
leafMesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-50, -1, -60), new B.Vector3(50, 20, 40)));
let leafCount = NL + NF; Object.defineProperties(st, { leafCount: { get: () => leafCount, set: v => { leafCount = v; } } });
function updateLeaves(dt, t, feet, speed) {
  for (let i = 0; i < leafCount; i++) {
    const l = L[i];
    if (l.falling) {
      const sw = Math.sin(t * 2.2 + l.ph);
      l.p.y -= dt * (0.45 + 0.35 * Math.abs(sw)); l.p.x += sw * dt * 0.7 + dt * 0.3; l.p.z += Math.cos(t * 1.7 + l.ph) * dt * 0.3;
      l.rot.x = 0.9 * sw; l.rot.z = 0.6 * Math.cos(t * 2.2 + l.ph); l.rot.y += dt * 0.5;
      if (l.p.y < 0.02) {
        const near = trees.filter(tr => tr.position.distanceToSquared(feet) < 900); const tr = near[Math.floor(Math.random() * near.length)] || trees[0];
        const a = Math.random() * 6.28, r = Math.random() * tr.crownR;
        l.p.set(tr.crown.x + Math.cos(a) * r, tr.crown.y + (Math.random() - 0.5) * 1.5, tr.crown.z + Math.sin(a) * r);
      }
    } else {
      const dx = l.p.x - feet.x, dz = l.p.z - feet.z, d2 = dx * dx + dz * dz;
      if (speed > 0.5 && d2 < 0.8 && l.p.y < 0.05) { const d = Math.sqrt(d2) + 0.01; const k = 0.4 + Math.random() * 0.6; l.v.set(dx / d * 0.9 * k, (0.5 + Math.random() * 0.7) * k, dz / d * 0.9 * k); l.spin.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 5); }
      if (l.p.y > 0.01 || l.v.y > 0) {
        l.v.y -= 3.2 * dt; l.v.multiplyScalar(1 - 3 * dt); l.p.addScaledVector(l.v, dt);
        l.rot.x += l.spin.x * dt; l.rot.y += l.spin.y * dt; l.rot.z += l.spin.z * dt; l.spin.multiplyScalar(1 - 2 * dt);
        if (l.p.y <= 0.01) { l.p.y = 0.01; l.v.set(0, 0, 0); l.rot.x = (Math.random() - 0.5) * 0.4; l.rot.z = (Math.random() - 0.5) * 0.4; }
      }
    }
    o.position.copy(l.p); o.rotation.copy(l.rot); o.scale.setScalar(l.s); o.updateMatrix(); leafBuf.set(o.matrix.elements, i * 16);
  }
  leafMesh.thinInstanceBufferUpdated('matrix');
}

// ---------- forest memory: holes where you dug, mushrooms/flowers under trees you've harvested ----------
const holeGeo = new THREE.CircleGeometry(0.075, 12); holeGeo.rotateX(-Math.PI / 2);
const moundGeo = new THREE.TorusGeometry(0.085, 0.025, 5, 14); moundGeo.rotateX(Math.PI / 2); moundGeo.scale(1, 0.5, 1);
const holes = toMesh('holes', holeGeo), mounds = toMesh('mounds', moundGeo);
holes.material = pbr('holeM', { color: 0x4a3020, wrap: WRAP }); holes.material.zOffset = -3; holes.material.zOffsetUnits = -6; mounds.material = pbr('moundM', { color: 0x6a4a30, wrap: WRAP * 0.6 });
for (const m of [holes, mounds]) { m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; instBuf(m, 'matrix', new Float32Array(T.length * 16), 16); }
function drawHole(t, on) { o.position.set(t.x, on ? 0.011 : -1, t.z); o.rotation.set(0, t.rot.y, 0); o.scale.setScalar(on ? 1 : 0); o.updateMatrix(); putM(holes, t.n); o.position.y = on ? 0.015 : -1; o.updateMatrix(); putM(mounds, t.n); }
T.forEach(t => drawHole(t, false));
// decor prototypes (one merged vertex-coloured mesh each), placed as thin instances so a fully grown forest stays cheap
const colored = (geo, c) => { const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function mushroomGeo(red) { const parts = [];
  const stem = new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8); stem.translate(0, 0.06, 0); parts.push(colored(stem, 0xf2e6cf));
  const cap = new THREE.SphereGeometry(0.075, 14, 8, 0, 6.29, 0, 1.6); cap.scale(1, 0.7, 1); cap.translate(0, 0.12, 0); parts.push(colored(cap, red ? 0xc8402a : 0x9a6a42));
  if (red) for (let k = 0; k < 5; k++) { const d = new THREE.SphereGeometry(0.012, 6, 4), a = k * 1.3; d.translate(Math.cos(a) * 0.05, 0.155, Math.sin(a) * 0.05); parts.push(colored(d, 0xfff6e8)); }
  return mergeGeometries(parts); }
function flowerGeo(col) { const parts = [];
  const st = new THREE.CylinderGeometry(0.006, 0.006, 0.22, 4); st.translate(0, 0.11, 0); parts.push(colored(st, 0x5a7a2a));
  for (let k = 0; k < 5; k++) { const p = new THREE.SphereGeometry(0.022, 6, 4), a = k * 1.256; p.scale(1, 0.4, 1); p.translate(Math.cos(a) * 0.025, 0.22, Math.sin(a) * 0.025); parts.push(colored(p, col)); }
  const c = new THREE.SphereGeometry(0.015, 6, 4); c.translate(0, 0.225, 0); parts.push(colored(c, 0xffd040)); return mergeGeometries(parts); }
const decorMat = pbr('decorM', { rough: 0.7, wrap: WRAP * 0.5, glow: GLOW * 0.5 });
const FLOWER_COLS = [0xf2f0ff, 0xc9a0e8, 0xf0c040, 0xf28a8a];
// mushrooms are models now (assets.js: custom/Mushroom_Cep, Mushroom_Toadstool; thin instances + ink hull); wildflowers stay procedural
const decorProto = [...['cep', 'toadstool'].map(k => { const tm = thinModel(k, { name: 'decor' + k, scale: 1.1, ink: 0.006 }); return { mesh: tm.mesh, hull: tm.hull }; }),
  ...FLOWER_COLS.map(flowerGeo).map((g, k) => { const m = toMesh('decor' + (k + 2), g); m.material = decorMat; return { mesh: m }; })]
  .map(p => { for (const m of [p.mesh, p.hull]) if (m) { m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; } csm.addShadowCaster(p.mesh); p.items = []; writeDecor(p); return p; });
const growing = [];
function placeDecor(p, x, z, s, rot, animate, y = 0) { const it = { x, y, z, s, rot, cur: animate ? 0.001 : s }; p.items.push(it); if (animate) growing.push({ p, it }); writeDecor(p); }
// an empty prototype keeps one zero-size instance and stays "visible", so its shaders compile at load
// (making it visible for the first time mid-game cost a ~1 s shader-compile hang when the first mushrooms grew)
function writeDecor(p) { const buf = new Float32Array(Math.max(1, p.items.length) * 16);
  p.items.forEach((it, i) => { o.position.set(it.x, it.y, it.z); o.rotation.copy(it.rot); o.scale.setScalar(it.cur); o.updateMatrix(); buf.set(o.matrix.elements, i * 16); });
  p.mesh.thinInstanceSetBuffer('matrix', buf, 16, false); p.hull?.thinInstanceSetBuffer('matrix', buf, 16, false); }
const DECOR_AT = [15, 45]; // truffles harvested under a tree -> mushrooms, then wildflowers
function decorate(k, level, animate, at = spots[k]) { const [x, z] = at, gy = at.length > 2 ? groundAt : () => 0; // at: [x, z, y] for zone clusters (zones.js): follow the terrain
  if (level === 1) for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 2.5; placeDecor(decorProto[i % 3 === 0 ? 1 : 0], x + Math.cos(a) * r, z + Math.sin(a) * r, 0.8 + Math.random() * 0.9, new THREE.Euler((Math.random() - 0.5) * 0.3, Math.random() * 6, (Math.random() - 0.5) * 0.3), animate, gy(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
  if (level === 2) for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, r = 1.2 + Math.random() * 3; placeDecor(decorProto[2 + i % 4], x + Math.cos(a) * r, z + Math.sin(a) * r, 1, new THREE.Euler(), animate, gy(x + Math.cos(a) * r, z + Math.sin(a) * r)); } }

// ---------- the stall grows with your sales ----------
let stallMeshes = [], stallLights = [], shownTier = -1;
function buildStall(tier) {
  const g = new THREE.Group(), tm = new THREE.MeshLambertMaterial({ color: 0xffffff }), lanterns = [];
  if (tier >= 1) for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.4), lam(0xb07a46)); c.position.set(1.5 + (k % 2) * 0.6, 0.175 + (k === 2 ? 0.35 : 0), -0.2 + (k === 2 ? 0.1 : 0)); g.add(c);
    for (let j = 0; j < 5; j++) { const tr = new THREE.Mesh(tGeos[j % VARIANTS], tm); tr.scale.setScalar(0.06); tr.position.set(c.position.x - 0.15 + (j % 3) * 0.15, c.position.y + 0.2, c.position.z - 0.08 + Math.floor(j / 3) * 0.16); g.add(tr); } }
  if (tier >= 2) { const cols = [0xd9503a, 0xf0c040, 0x5a8ad0, 0xf0f0e0];
    for (let k = 0; k < 9; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 3), lam(cols[k % 4])); f.rotation.z = Math.PI; f.position.set(-1.1 + k * 0.27, 2.0 - Math.sin((k / 8) * Math.PI) * 0.15, 0.82); g.add(f); }
    for (const sx of [-1.1, 1.1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), basic(0xffc860)); l.position.set(sx, 1.85, 0.8); g.add(l); lanterns.push(l); } }
  if (tier >= 3) { for (let k = 0; k < 7; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 1.9), lam(k % 2 ? 0xf3ead8 : 0x2f7a4a)); st.position.set(-1.2 + k * 0.4, 2.35, 0.05); st.rotation.x = -0.12; g.add(st); }
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.8), lam(0x9a6a3e)); t2.position.set(-1.8, 0.4, 0); g.add(t2); }
  return { g, lanterns };
}
function showStall(tier, announce) { if (tier === shownTier) return;
  stallMeshes.forEach(m => { m.material?.dispose(); m.dispose(); }); stallLights.forEach(l => l.dispose()); stallMeshes = []; stallLights = [];
  const { g, lanterns } = buildStall(tier); cartFrame.add(g); cartFrame.updateMatrixWorld(true);
  if (g.children.length) stallMeshes = bakeGroup(cartFrame, 'stall' + tier);
  const cartMeshes = scene.meshes.filter(m => m.name.startsWith('cart') || m.name.startsWith('stall'));
  for (const l of lanterns) { const p = new THREE.Vector3().setFromMatrixPosition(l.matrixWorld), pl = new B.PointLight('lantern', new B.Vector3(p.x, p.y, p.z), scene);
    pl.diffuse = lin(0xffb050); pl.intensity = 2.5; pl.range = 5; pl.includedOnlyMeshes = cartMeshes; stallLights.push(pl); }
  cartFrame.remove(g); shownTier = tier; refreshShadows?.();
  if (announce) { st.ui.toast(`Your ${S.STALL[tier - 1]?.name.toLowerCase() || 'cart'} became a ${S.STALL[tier].name.toLowerCase()}! Truffles sell for +${Math.round((S.STALL[tier].mult - 1) * 100)}%`); sfx.cleared(); } }

export { CART, DECOR_AT, holes, mounds, NF, NL, bakeGroup, buildStall, cartCollide, cartFrame, decorate, drawHole, growing, lam, leafMesh, showStall, shownTier, updateLeaves, writeDecor };
