// Shared palette and geometry helpers for the v2 models. Toon material + ink live in ../render/look.js.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, inkMesh, LOOK } from '../render/look.js';

export const PALETTE = {
  // --- warm neutrals
  cream: 0xf3e3c6,
  apron: 0xf4ecdd,
  wool: 0xfbf7f0,
  hair: 0xe8e8ee,
  charcoal: 0x3b3340,
  glasses: 0x3a3a48,
  // --- skin
  skin: 0xf2c6a0,
  blush: 0xee8f80,
  sheepPink: 0xf1b2a6,
  // --- wood and stone
  wood: 0x8a5a3b,
  woodDark: 0x5e3a26,
  woodLight: 0xc9965f,
  stone: 0xb9b1a2,
  stoneDark: 0x8e877b,
  // --- roofs
  roofRed: 0xc0653d,
  roofRed2: 0xa9532f,
  // --- plants
  leaf: 0x5c9a5c,
  leafDark: 0x437a4a,
  leafLight: 0x8cbc6c,
  // --- clothes / accents
  dress: 0x7a6bb0,
  dressTeal: 0x6f9a8d,
  dressRose: 0xd9788a,
  mustard: 0xe0b04a,
  cardigan: 0xe8c7b0,
  glass: 0xa9d3e2,
  // --- animals
  cat: 0xe8964a,
  catDark: 0xc06d2a,
  catLight: 0xf6d2a6,
  // --- scarf stripes (shared with the game's scarf)
  scarfA: 0xd94f4f,
  scarfB: 0xf7d26a,
  scarfC: 0x4f9fd9,
  // --- legacy keys kept for the v1 room code
  floor: 0xc8925a,
  floorDark: 0xb07c48,
  wall: 0xf3e3c6,
  rug: 0x6f9a8d,
  rugTrim: 0xe8dcc0,
  chair: 0x6b8f71,
  plant: 0x5c9a5c,
  pot: 0xc0653d,
  lampShade: 0xffe2a8,
};

export { mat, glowMat, addInk } from '../render/look.js';

// ---------------------------------------------------------------- soften
// Every primitive is upgraded to a round, soft version (the approved look is
// "round and soft, not faceted"). Pyramids (<=4 radial segments) stay pointy on purpose.
function soften(geo) {
  const p = geo.parameters;
  if (!p || geo.userData.keep) return geo;
  switch (geo.type) {
    case 'BoxGeometry': {
      const r = Math.min(Math.min(p.width, p.height, p.depth) * 0.32, 0.07);
      return r < 0.004 ? geo : new RoundedBoxGeometry(p.width, p.height, p.depth, 2, r);
    }
    case 'SphereGeometry':
      return p.widthSegments >= 20 ? geo : new THREE.SphereGeometry(p.radius, 28, 18, p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
    case 'IcosahedronGeometry':
      return p.detail >= 3 ? geo : new THREE.IcosahedronGeometry(p.radius, p.radius < 0.06 ? 2 : 3);
    case 'CylinderGeometry':
      return p.radialSegments < 5 || p.radialSegments >= 16 ? geo
        : new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 20, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength);
    case 'ConeGeometry':
      return p.radialSegments < 5 || p.radialSegments >= 16 ? geo
        : new THREE.ConeGeometry(p.radius, p.height, 20, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength);
    case 'TorusGeometry':
      return p.tubularSegments >= 24 && p.radialSegments >= 8 ? geo
        : new THREE.TorusGeometry(p.radius, p.tube, Math.max(p.radialSegments, 8), Math.max(p.tubularSegments, 28), p.arc);
    case 'CapsuleGeometry':
      return p.capSegments >= 6 ? geo : new THREE.CapsuleGeometry(p.radius, p.height ?? p.length, 8, 16);
    default:
      return geo;
  }
}

// ---------------------------------------------------------------- jitter
function hash(x, y, z, seed) {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Move vertices by up to `amt` metres; coincident vertices move together (no cracks).
 * Spheres and blobs get recomputed smooth normals, boxes keep their own.
 */
export function jitterGeometry(geo, amt, seed = 1) {
  let g = geo.clone();
  const smooth = geo.type === 'SphereGeometry' || geo.type === 'IcosahedronGeometry';
  if (smooth) {
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    g = mergeVertices(g, 1e-4);
  }
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = Math.round(p.getX(i) * 1e4) / 1e4;
    const y = Math.round(p.getY(i) * 1e4) / 1e4;
    const z = Math.round(p.getZ(i) * 1e4) / 1e4;
    p.setXYZ(
      i,
      x + (hash(x, y, z, seed) - 0.5) * 2 * amt,
      y + (hash(y, z, x, seed + 1) - 0.5) * 2 * amt,
      z + (hash(z, x, y, seed + 2) - 0.5) * 2 * amt,
    );
  }
  if (smooth) g.computeVertexNormals();
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
function localMatrix({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s } = {}) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  if (s === undefined) _s.set(1, 1, 1);
  else if (typeof s === 'number') _s.set(s, s, s);
  else _s.set(s[0], s[1], s[2]);
  return _m.compose(_v.set(x, y, z), _q, _s);
}
const matOf = (c) => (c && c.isMaterial ? c : mat(c));

/** Single mesh with the cached toon material (+ ink). opts: x y z rx ry rz s (number|[x,y,z]) j (jitter) seed shadow ink(false|thickness) */
export function mesh(geo, color, opts = {}) {
  geo = soften(geo);
  const g = opts.j ? jitterGeometry(geo, opts.j, opts.seed ?? 1) : geo;
  const m = new THREE.Mesh(g, matOf(color));
  m.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
  m.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
  if (opts.s !== undefined) typeof opts.s === 'number' ? m.scale.setScalar(opts.s) : m.scale.set(...opts.s);
  m.castShadow = opts.shadow !== false;
  m.receiveShadow = true;
  if (opts.ink === false) m.userData.noInk = true;
  else inkMesh(m, opts.ink || LOOK.inkThickness);
  return m;
}

/**
 * Collects many primitives and merges them into ONE mesh per colour
 * (keeps mesh counts tiny). Same options as mesh(). `color` may be a hex number or a THREE material.
 * new Builder({ ink: 0.03 | false }) sets the outline for the built meshes.
 */
export class Builder {
  constructor({ ink = LOOK.inkThickness, shadow = true } = {}) {
    this.parts = new Map();
    this.shadow = shadow;
    this.ink = ink;
  }
  add(geo, color, opts = {}) {
    geo = soften(geo);
    let g = opts.j ? jitterGeometry(geo, opts.j, opts.seed ?? 1) : geo.clone();
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(localMatrix(opts));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!this.parts.has(color)) this.parts.set(color, []);
    this.parts.get(color).push(g);
    return this;
  }
  build() {
    const grp = new THREE.Group();
    for (const [color, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list, false), matOf(color));
      m.castShadow = this.shadow;
      m.receiveShadow = true;
      if (this.ink === false) m.userData.noInk = true;
      else inkMesh(m, this.ink);
      grp.add(m);
      list.forEach((g) => g.dispose());
    }
    return grp;
  }
}

/** Soft dark disc under things (fake ambient occlusion). */
export function blobShadow(radius) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  return m;
}

/** Count meshes in an object tree (debug / budget checks). */
export function countMeshes(obj) {
  let n = 0;
  obj.traverse((o) => { if (o.isMesh) n++; });
  return n;
}
