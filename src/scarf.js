// The scarf is laid along the path grandma walks, starting at the armchair.
// It can never be longer than what she has knitted: that's the leash. Walking
// back over it winds it back in. Drawn as a striped ribbon lying on the floor.
// World units are zone-relative (1 unit = 1 m in the living room).
import * as THREE from 'three';
import { PALETTE } from './models.js';

const MAX_POINTS = 400; // TODO zone 2+: resample when length outgrows MAX_POINTS * SEG
const SEG = 0.12;
const WIDTH = 0.34;
const Y = 0.065; // above the rug
const STRIPE_EVERY = 3;
const PICKUP = 0.6; // how close she must step to pick the scarf up

export class Scarf {
  constructor(anchor) {
    this.anchor = anchor.clone();
    this.points = [{ x: anchor.x, z: anchor.z }];
    this.maxLen = 0;
    this.mesh = this.#buildMesh();
  }

  get laidLength() {
    return (this.points.length - 1) * SEG;
  }

  // Knitted length changed. If a cat shortened it below what's laid out,
  // pull the end back. Returns the end point (grandma gets dragged there).
  setLength(lengthWorld) {
    this.maxLen = Math.min(lengthWorld, (MAX_POINTS - 2) * SEG);
    while (this.laidLength > this.maxLen && this.points.length > 1) this.points.pop();
    return this.end;
  }

  get end() {
    const p = this.points[this.points.length - 1];
    return new THREE.Vector3(p.x, 0, p.z);
  }

  // Grandma wants to be at `desired`. Lay or wind scarf, and return where she
  // is actually allowed to stand.
  follow(desired) {
    const pts = this.points;
    // stepping onto any earlier part of the scarf picks it up: wind it in to there
    let pick = -1, best = PICKUP;
    for (let i = 0; i < pts.length - 2; i++) {
      const d = Math.hypot(desired.x - pts[i].x, desired.z - pts[i].z);
      if (d < best) { best = d; pick = i; }
    }
    if (pick >= 0) pts.length = pick + 1;
    let last = pts[pts.length - 1];
    let dx = desired.x - last.x, dz = desired.z - last.z;
    let d = Math.hypot(dx, dz);
    while (d >= SEG) {
      if (this.laidLength + SEG > this.maxLen) {
        // out of scarf: she can't go further than one stitch from the end
        const k = (SEG * 0.98) / d;
        return { pos: new THREE.Vector3(last.x + dx * k, 0, last.z + dz * k), blocked: true };
      }
      const nx = last.x + (dx / d) * SEG, nz = last.z + (dz / d) * SEG;
      pts.push({ x: nx, z: nz });
      last = pts[pts.length - 1];
      dx = desired.x - last.x; dz = desired.z - last.z;
      d = Math.hypot(dx, dz);
    }
    return { pos: desired.clone(), blocked: false };
  }

  pointAt(t) {
    return this.pointIndex(Math.floor(t * (this.points.length - 1)));
  }

  pointIndex(i) {
    const p = this.points[Math.max(0, Math.min(i, this.points.length - 1))];
    return new THREE.Vector3(p.x, 0, p.z);
  }

  update(tip) {
    const pts = [...this.points, { x: tip.x, z: tip.z }];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      const len = Math.hypot(tx, tz) || 1;
      tx /= len; tz /= len;
      const nx = (-tz * WIDTH) / 2, nz = (tx * WIDTH) / 2;
      const y = Y + (i % 2) * 0.006; // knit bumps
      this.positions.set([pts[i].x + nx, y, pts[i].z + nz, pts[i].x - nx, y, pts[i].z - nz], i * 6);
    }
    const geo = this.mesh.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.setDrawRange(0, Math.max(0, pts.length - 1) * 6);
    geo.computeVertexNormals();
  }

  #buildMesh() {
    const geo = new THREE.BufferGeometry();
    this.positions = new Float32Array((MAX_POINTS + 1) * 2 * 3);
    const colors = new Float32Array((MAX_POINTS + 1) * 2 * 3);
    const stripes = [PALETTE.scarfA, PALETTE.scarfB, PALETTE.scarfC].map((c) => new THREE.Color(c));
    for (let i = 0; i <= MAX_POINTS; i++) {
      const c = stripes[Math.floor(i / STRIPE_EVERY) % stripes.length];
      for (let k = 0; k < 2; k++) colors.set([c.r, c.g, c.b], (i * 2 + k) * 3);
    }
    const index = [];
    for (let i = 0; i < MAX_POINTS; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      index.push(a, c, b, b, c, d);
    }
    geo.setIndex(index);
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }
}
