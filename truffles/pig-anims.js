// Shared pig "handling" animations + props, used by the game (babylon.js) and the showcase (pig-anim.html):
//  - three -> Babylon geometry conversion (toMeshIn)
//  - digger panniers (toon wicker, strap + buckle, ink hull) and the snout-to-pannier pick/place pose
//  - hauler crate lift (nudge onto the back, settle bounce) and unload (tilt, slide off, bounce)
//  - the loose-truffle integrator (pop, bounce, roll, trunk push)
// Timings are per-action seconds at handling x1; the per-pig `handling` upgrade divides them (separate from walk speed).
import * as B from '@babylonjs/core';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const HANDLE_T = { grab: 0.28, place: 0.4, wiggle: 0.22, lift: 0.75, unload: 0.75 };
export const handleT = (k, handling = 1) => HANDLE_T[k] / handling;
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// ---------- three BufferGeometry -> Babylon mesh (three CCW-front -> Babylon front in RH mode)
export function toMeshIn(scene, name, g) {
  const vd = new B.VertexData(), a = g.attributes;
  vd.positions = Array.from(a.position.array);
  if (a.normal) vd.normals = Array.from(a.normal.array);
  if (a.uv) vd.uvs = Array.from(a.uv.array);
  if (a.color) { const c = a.color.array, n = a.color.itemSize, out = new Float32Array(a.color.count * 4);
    for (let i = 0; i < a.color.count; i++) { out[i * 4] = c[i * n]; out[i * 4 + 1] = c[i * n + 1]; out[i * 4 + 2] = c[i * n + 2]; out[i * 4 + 3] = n === 4 ? c[i * n + 3] : 1; }
    vd.colors = out; }
  const idx = g.index ? Array.from(g.index.array) : Array.from({ length: a.position.count }, (_, i) => i);
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  vd.indices = idx;
  const m = new B.Mesh(name, scene); vd.applyToMesh(m); return m;
}

// ---------- toon props (pig's own toon material + an inflated back-face hull for the ink outline)
export const sRGBcol = (geo, hex) => { const g = geo.index ? geo.toNonIndexed() : geo; if (g.attributes.uv) g.deleteAttribute('uv');
  const c = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255], a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) a.set(c, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function inflate(geo, d) { const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); return g; }
const toonMats = new WeakMap();
export function toonPiece(scene, name, geo, parent, ink = 0.014) {
  let mats = toonMats.get(scene);
  if (!mats) { const hull = new B.StandardMaterial('propHull', scene), ph = scene.getMaterialByName('pigHull');
    hull.disableLighting = true; hull.diffuseColor = B.Color3.Black(); hull.emissiveColor = ph ? ph.emissiveColor.clone() : new B.Color3(0.1, 0.06, 0.06); hull.cullBackFaces = false;
    mats = { lit: scene.getMaterialByName('pigLit'), hull }; toonMats.set(scene, mats); }
  const m = toMeshIn(scene, name, geo); m.material = mats.lit; m.parent = parent; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
  const h = toMeshIn(scene, name + 'Ink', inflate(geo, ink)); h.material = mats.hull; h.parent = m; h.isPickable = false; h.alwaysSelectAsActiveMesh = true; return m;
}

// ---------- digger panniers (owner; redone after "un poco feuchas"). Refs: Spanish/Basque donkey panniers (serones, aguaderas; the Basque
// "asto otarrea" on Google Arts & Culture): a pair on the flanks from one strap over the back; Moroccan market baskets used as panniers:
// round, tapered, chunky rim, two-tone bands; cozy-game baskets (Animal Crossing style): fat rounded weave, few big bands.
export const PANNIER = { x: 0.78, y: 0.9, z: -0.12 }; // pig root space (body ellipsoid radii 0.62 / 0.55 / 0.72 around y 0.676)
const WICKER = 0xe0b06a, WICKER_D = 0x9a6430, WICKER_L = 0xf3cf8a, LEATHER = 0x7a4326, BRASS = 0xe0b040;
let pannierGeo = null, strapGeo = null;
function buildPannierGeos() {
  const parts = [];
  // solid lathe profile: outer wall (rounded belly, tapered bottom), a rolled lip, inner wall, inner floor -> a closed shell that outlines cleanly
  const prof = [[0, -0.17], [0.09, -0.17], [0.135, -0.14], [0.17, -0.07], [0.188, 0.02], [0.19, 0.11], [0.2, 0.15], [0.198, 0.175], [0.178, 0.18], [0.168, 0.15], [0.165, 0.06], [0.145, -0.06], [0.11, -0.13], [0, -0.135]];
  parts.push(sRGBcol(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 20), WICKER));
  const band = (y, r, tube, hex) => { const g = new THREE.TorusGeometry(r, tube, 6, 24); g.rotateX(Math.PI / 2); g.translate(0, y, 0); parts.push(sRGBcol(g, hex)); };
  band(-0.11, 0.152, 0.016, WICKER_D); band(-0.055, 0.172, 0.014, WICKER_L); band(0.0, 0.185, 0.016, WICKER_D); band(0.055, 0.19, 0.014, WICKER_L); band(0.105, 0.191, 0.016, WICKER_D);
  band(0.178, 0.19, 0.026, WICKER_D); // chunky rim
  pannierGeo = mergeGeometries(parts);
  const sp = [], z = PANNIER.z, sx = PANNIER.x - 0.16, y0 = PANNIER.y + 0.17; // strap rim to rim, hugging the back
  const curve = new THREE.CatmullRomCurve3([[-sx, y0], [-0.5, 1.07], [-0.3, 1.2], [0, 1.262], [0.3, 1.2], [0.5, 1.07], [sx, y0]].map(([x, y]) => new THREE.Vector3(x, y, z)));
  const tube = new THREE.TubeGeometry(curve, 32, 0.022, 6, false); tube.translate(0, 0, -z); tube.scale(1, 1, 2.4); tube.translate(0, 0, z); sp.push(sRGBcol(tube, LEATHER));
  const at = curve.getPoint(0.66), tg = curve.getTangent(0.66), ang = Math.atan2(tg.y, tg.x); // brass buckle, tilted to the strap's slope
  for (const [dx, dz] of [[0, 0.05], [0, -0.05], [0.04, 0], [-0.04, 0]]) {
    const g = new THREE.BoxGeometry(dz ? 0.09 : 0.014, 0.014, dz ? 0.014 : 0.1); g.translate(dz ? 0 : dx, 0.024, dz); g.rotateZ(ang); g.translate(at.x, at.y, at.z); sp.push(sRGBcol(g, BRASS)); }
  for (const sgn of [-1, 1]) { const g = new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10); g.rotateX(Math.PI / 2); g.rotateY(Math.PI / 2); g.translate(sgn * (sx + 0.02), y0 - 0.02, z); sp.push(sRGBcol(g, BRASS)); }
  strapGeo = mergeGeometries(sp);
}
// panniers on a pig: returns { holder, sides: [{ node, fill, squash }] }; makeFill(parentNode) builds that side's truffle-lump mesh
// model (optional): a function returning the pannier pair as one mesh in pig root space with its origin at the strap top (the game passes
// custom/Pannier_Baskets.glb from assets.js); the side nodes then only carry the truffle fills
export function makePanniers(scene, pigNode, makeFill, shown = true, model = null) {
  if (!pannierGeo && !model) buildPannierGeos();
  const root = pigNode.metadata.root, holder = new B.TransformNode('basketRoot', scene); holder.parent = root;
  if (model) { const m = model(); m.parent = holder; m.position.set(0, 1.256, -0.12); } else toonPiece(scene, 'pigStrap', strapGeo, holder);
  const sides = [-1, 1].map(sx => { const n = new B.TransformNode('pannier', scene); n.parent = holder; n.position.set(sx * PANNIER.x, PANNIER.y, PANNIER.z); n.rotation.z = sx * 0.1;
    if (!model) toonPiece(scene, 'pigPannier', pannierGeo, n); return { node: n, fill: makeFill ? makeFill(n) : null, squash: 0 }; });
  holder.scaling.setAll(shown ? 1 : 0); return { holder, sides };
}
// truffle-lump placement inside one pannier (slot i), heaped so they peek over the rim
export const pannierSlot = (i, o) => { const a = i * 2.4, r = (i % 3) * 0.045; o.position.set(Math.cos(a) * r, 0.07 + Math.floor(i / 4) * 0.045, Math.sin(a) * r); o.scale.setScalar(0.1); };

// ---------- digger pose (call after animatePig, which resets the root). Tasks: grab -> place -> wiggle; p.poseT counts up within the task.
// grab = whole front tilts down (pigs have no neck), place = head and front twist toward the pannier while the truffle goes snout -> pannier,
// wiggle = happy shimmy; the pannier squashes when the truffle lands (p.basket.sides[s].squash = 1).
const SNOUT = new B.Vector3(0, 0.62, 1.05), _sw = new B.Vector3();
// world point -> the node's parent space (the game parents everything to a grove node placed in the valley; in the showcase this is a no-op)
const _inv = new B.Matrix();
function inParent(node, v) { const par = node.parent; if (!par) return v; par.computeWorldMatrix(true); par.getWorldMatrix().invertToRef(_inv); return B.Vector3.TransformCoordinates(v, _inv); }
export function diggerPose(p, dt) {
  const root = p.node.metadata.root, H = p.handling || 1;
  if (p.task === 'grab') { const k = sm(p.poseT / (0.2 / H)); root.rotation.x = 0.32 * k; root.position.y = 0.04 * k; }
  else if (p.task === 'place' && p.carry) { const c = p.carry, k = Math.min(1, p.poseT / handleT('place', H)), sgn = c.side ? 1 : -1, s = Math.sin(k * Math.PI);
    root.rotation.x = 0.32 * (1 - sm(k * 2.5)) + 0.08 * s; root.rotation.y = sgn * 0.6 * s; root.rotation.z = -sgn * 0.08 * s;
    root.computeWorldMatrix(true); const from = B.Vector3.TransformCoordinates(SNOUT, root.getWorldMatrix()), side = p.basket.sides[c.side].node; side.computeWorldMatrix(true);
    const to = side.getAbsolutePosition(), q = sm((k - 0.25) / 0.75), fromL = inParent(c.mesh, from), toL = inParent(c.mesh, to); // held at the snout first, then carried round into the pannier
    c.mesh.position.copyFrom(B.Vector3.Lerp(fromL, toL, q)); c.mesh.position.y += Math.sin(q * Math.PI) * 0.12; }
  else if (p.task === 'wiggle') root.rotation.z = Math.sin(p.poseT * 40 * H) * 0.07;
  for (const s of p.basket.sides) { if (s.squash <= 0) { s.node.scaling.setAll(1); continue; } s.squash = Math.max(0, s.squash - dt * 4); const w = Math.sin((1 - s.squash) * Math.PI) * 0.2;
    s.node.scaling.set(1 + w * 0.5, 1 - w, 1 + w * 0.5); }
}

// ---------- hauler crate handling. Crates ride on the back at crateSlot(); crate world scale on the back is CRATE_BACK.
export const CRATE_BACK = 0.7;
export const crateSlot = (pigNode, slot, pigScale) => { const b = pigNode.metadata.base; return new B.Vector3(0, b.bodyY + b.bodyScale.y - 0.06 + slot * 0.36 * CRATE_BACK / pigScale, -0.08); };
// p.handle = { kind: 'lift' | 'unload', crates: [{ node, from: Vector3, to: Vector3 (unload only), slot }], side }; from/to are in the crate node's parent space
// lift: head down -> nudge with a little hop, the crate arcs onto the back -> settles with a bounce. unload: tilt -> slide off -> bounce.
// While handled, crate nodes are unparented (world space); the caller parents them on the back (lift) or leaves them on the ground (unload).
export function haulerPose(p, pigScale) {
  const h = p.handle; if (!h) return; const root = p.node.metadata.root, k = Math.min(1, p.poseT / handleT(h.kind, p.handling || 1));
  root.computeWorldMatrix(true); const W = root.getWorldMatrix();
  if (h.kind === 'lift') {
    const down = sm(k / 0.3) * (1 - sm((k - 0.55) / 0.3)), hop = Math.sin(sm((k - 0.3) / 0.35) * Math.PI);
    root.rotation.x = 0.34 * down - 0.12 * hop; root.position.y = 0.1 * hop;
    for (const c of h.crates) { const to = inParent(c.node, B.Vector3.TransformCoordinates(crateSlot(p.node, c.slot, pigScale), W)), q = sm((k - 0.3) / 0.4);
      c.node.position.copyFrom(B.Vector3.Lerp(c.from, to, q)); c.node.position.y += Math.sin(q * Math.PI) * 0.35;
      const settle = k > 0.7 ? Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.18 : 0, sc = 1 + (CRATE_BACK - 1) * q;
      c.node.scaling.set(sc * (1 + settle * 0.5), sc * (1 - settle), sc * (1 + settle * 0.5)); c.node.rotation.set(0, p.ry + Math.PI / 2 * q, 0); }
  } else {
    const sgn = h.side || 1, tilt = sm(k / 0.3) * (1 - sm((k - 0.7) / 0.3));
    root.rotation.z = -sgn * 0.28 * tilt; root.rotation.x = -0.06 * tilt;
    for (const c of h.crates) { const from = inParent(c.node, B.Vector3.TransformCoordinates(crateSlot(p.node, c.slot, pigScale), W)), q = sm((k - 0.25) / 0.5);
      c.node.position.copyFrom(B.Vector3.Lerp(from, c.to, q)); c.node.position.y += Math.sin(q * Math.PI) * 0.08;
      const bounce = k > 0.75 ? Math.sin(((k - 0.75) / 0.25) * Math.PI) * 0.16 : 0, sc = CRATE_BACK + (1 - CRATE_BACK) * q;
      c.node.scaling.set(sc * (1 + bounce * 0.5), sc * (1 - bounce), sc * (1 + bounce * 0.5)); c.node.rotation.set(0, p.ry + Math.PI / 2, -sgn * 0.5 * Math.sin(q * Math.PI)); }
  }
}

// ---------- loose truffle integrator: ballistic pop, ground bounce (restitution 0.35), rolling friction, roll + spin, pushed out of trunks.
// l = { m (mesh with rotationQuaternion), r (radius = rest height), vel, w (spin), restT, rest }; trunks = [{ x, z, r }]. Returns true when it settles.
export function launch(l, dx, dz) {
  l.vel = new B.Vector3(dx * (0.5 + Math.random() * 0.5), 2.6 + Math.random() * 0.6, dz * (0.5 + Math.random() * 0.5));
  l.w = new B.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14); l.rest = false; l.restT = 0; }
const _q = new B.Quaternion(), _ax = new B.Vector3();
export function stepBody(l, dt, trunks, onBounce) {
  const p = l.m.position, v = l.vel;
  for (let k = 0, n = dt > 0.02 ? 2 : 1, h = dt / n; k < n; k++) {
    v.y -= 9.8 * h; p.addInPlace(v.scale(h));
    for (const tr of trunks) { const ox = p.x - tr.x, oz = p.z - tr.z, od = Math.hypot(ox, oz), rr = tr.r + l.r;
      if (od < rr && od > 0) { const nx = ox / od, nz = oz / od, vn = v.x * nx + v.z * nz; p.x = tr.x + nx * rr; p.z = tr.z + nz * rr; if (vn < 0) { v.x -= 1.35 * vn * nx; v.z -= 1.35 * vn * nz; } } }
    const g0 = l.ground ? l.ground(p.x, p.z) : 0, ground = p.y <= g0 + l.r; // l.ground(x, z): terrain height (valley truffles; the grove is flat at 0)
    if (ground) { p.y = g0 + l.r;
      if (v.y < -0.7) { v.y = -v.y * 0.35; v.x *= 0.75; v.z *= 0.75; l.w.scaleInPlace(0.6); if (onBounce) onBounce(l); }
      else { v.y = 0; const f = Math.max(0, 1 - 6 * h); v.x *= f; v.z *= f; l.w.scaleInPlace(f); } }
    const hs = Math.hypot(v.x, v.z); let ang = 0; // roll on the ground (axis perpendicular to motion), free spin in the air
    if (ground && hs > 1e-3) { _ax.set(v.z / hs, 0, -v.x / hs); ang = hs / l.r * h; }
    else if (!ground) { const wl = l.w.length(); if (wl > 1e-3) { _ax.copyFrom(l.w).scaleInPlace(1 / wl); ang = wl * h; } }
    if (ang) { B.Quaternion.RotationAxisToRef(_ax, ang, _q); _q.multiplyToRef(l.m.rotationQuaternion, l.m.rotationQuaternion); }
    if (ground && v.y === 0 && hs < 0.06) { if ((l.restT += h) > 0.15) { l.rest = true; return true; } } else l.restT = 0;
  }
  return false;
}

// ---------- crate geometry (shared shape; the game bakes it PBR, the showcase draws it toon)
export function crateParts() { const out = [], wood = 0x8a5a32, dark = 0x5c3d24, add = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); out.push([g, c]); };
  add(0.8, 0.05, 0.6, 0, 0.03, 0, dark);
  for (const sz of [-1, 1]) for (const y of [0.1, 0.26]) add(0.8, 0.1, 0.04, 0, y, sz * 0.28, wood);
  for (const sx of [-1, 1]) for (const y of [0.1, 0.26]) add(0.04, 0.1, 0.6, sx * 0.38, y, 0, wood);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(0.06, 0.34, 0.06, sx * 0.38, 0.17, sz * 0.28, dark);
  return out; }
