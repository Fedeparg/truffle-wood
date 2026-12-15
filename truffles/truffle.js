// Procedural truffle: lumpy tuber covered in small pyramid warts. Same species, small variation per seed.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), (s ^= s >>> 16) >>> 0) / 4294967296); }

export function makeTruffleGeometry(seed = 1, detail = 4) {
  const r = rng(seed * 7919 + 13);
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  // big lobes: a few soft bumps/dents so no two are the same shape
  const lobes = Array.from({ length: 5 }, () => ({ d: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), a: (r() - 0.35) * 0.28, w: 2 + r() * 3 }));
  // warts: many feature points on the sphere, each a low pyramid
  const nW = 320 + Math.floor(r() * 80), warts = [];
  for (let i = 0; i < nW; i++) {
    const z = r() * 2 - 1, t = r() * Math.PI * 2, q = Math.sqrt(1 - z * z);
    warts.push(new THREE.Vector3(q * Math.cos(t), z, q * Math.sin(t)));
  }
  const stretch = new THREE.Vector3(1 + (r() - 0.5) * 0.25, 0.82 + r() * 0.15, 1 + (r() - 0.5) * 0.25);
  const pos = g.attributes.position, v = new THREE.Vector3(), col = new Float32Array(pos.count * 3);
  const base = new THREE.Color(0x6a4432), tip = new THREE.Color(0xa87a55), deep = new THREE.Color(0x2e1a12), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let h = 0;
    for (const l of lobes) h += l.a * Math.exp(-l.w * (1 - v.dot(l.d)));
    // nearest + second-nearest wart: pyramid height from the gap between them (gives sharp ridges in the valleys)
    let d1 = 9, d2 = 9;
    for (const w of warts) { const d = v.distanceToSquared(w); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const ridge = Math.sqrt(d2) - Math.sqrt(d1); // 0 on cell borders, high at wart centres
    const wart = Math.min(ridge, 0.11) * 0.75;
    h += wart;
    v.multiplyScalar(1 + h).multiply(stretch);
    pos.setXYZ(i, v.x, v.y, v.z);
    const k = wart / (0.11 * 0.75);
    c.copy(deep).lerp(base, Math.min(1, k * 2)).lerp(tip, Math.max(0, k - 0.6) * 1.6);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
