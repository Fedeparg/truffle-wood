// The scarf trails behind grandma like a snake: its length is everything she
// has knitted (minus what is wrapped around things). Closing a loop around a
// wrappable object wraps it: that stretch of scarf stays around the object.
// Drawn as a striped ribbon on the ground. World units are metres.
import * as THREE from 'three';
import { PALETTE } from './models/palette.js';

const SEG = 0.2;
const MAX_POINTS = 1600; // 320 m of trail on screen
const WIDTH = 0.34;
const Y = 0.05;
const STRIPE_EVERY = 3;
const CLOSE = 0.7;       // how near the head must come to an earlier point to close a loop
const MIN_LOOP = 12;     // points: ignore the stretch right behind her

const STRIPES = [PALETTE.scarfA, PALETTE.scarfB, PALETTE.scarfC].map((c) => new THREE.Color(c));

export class Scarf {
  constructor(start) {
    this.points = [{ x: start.x, z: start.z }];
    this.tailOffset = 0; // stitches dropped off the tail, so stripes don't swim
    this.maxLen = 0;
    this.mesh = buildRibbon(MAX_POINTS + 1);
    this.mesh.frustumCulled = false;
  }

  get length() {
    return (this.points.length - 1) * SEG;
  }

  setLength(metres) {
    this.maxLen = Math.min(metres, (MAX_POINTS - 1) * SEG);
    this.#trimTail();
  }

  #trimTail() {
    const excess = this.points.length - 1 - Math.floor(this.maxLen / SEG);
    if (excess > 0) {
      this.points.splice(0, excess);
      this.tailOffset += excess;
    }
  }

  // Lay scarf up to the head. `wrappables` = [{id, x, z, radius}] not yet wrapped.
  // Returns { id, loop: [{x,z}], loopLength } when a loop closes around one.
  follow(head, wrappables = []) {
    const pts = this.points;
    let last = pts[pts.length - 1];
    let d = Math.hypot(head.x - last.x, head.z - last.z);
    while (d >= SEG) {
      last = { x: last.x + ((head.x - last.x) / d) * SEG, z: last.z + ((head.z - last.z) / d) * SEG };
      pts.push(last);
      d = Math.hypot(head.x - last.x, head.z - last.z);
      const hit = this.#checkLoop(wrappables);
      if (hit) return hit;
    }
    this.#trimTail();
    return null;
  }

  #checkLoop(wrappables) {
    const pts = this.points;
    const head = pts[pts.length - 1];
    for (let i = pts.length - 1 - MIN_LOOP; i >= 0; i--) {
      if (Math.hypot(head.x - pts[i].x, head.z - pts[i].z) > CLOSE) continue;
      const loop = pts.slice(i);
      for (const w of wrappables) {
        if (encloses(loop, w)) {
          if (w.tooShort) return { id: w.id, tooShort: true }; // loop stays as it is: nothing wrapped
          // the loop stays around the object; the rest of the scarf carries on
          const loopLength = (loop.length - 1) * SEG;
          pts.length = i + 1;
          return { id: w.id, loop, loopLength };
        }
      }
      return null; // crossed own scarf but nothing inside: just a tangle, no effect
    }
    return null;
  }

  pointIndex(i) {
    const p = this.points[Math.max(0, Math.min(i, this.points.length - 1))];
    return new THREE.Vector3(p.x, 0, p.z);
  }

  update(head) {
    writeRibbon(this.mesh, [...this.points, { x: head.x, z: head.z }], this.tailOffset);
  }
}

// Is the object's footprint circle inside the loop polygon?
export function encloses(loop, { x, z, radius }) {
  let inside = false;
  let minDist = Infinity;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i], b = loop[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
    minDist = Math.min(minDist, distToSegment(x, z, a, b));
  }
  return inside && minDist >= radius * 0.85;
}

function distToSegment(px, pz, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
  return Math.hypot(px - (a.x + t * dx), pz - (a.z + t * dz));
}

// A wrapped loop, left lying around the object as a static ribbon.
export function makeWrappedRing(loop, height = 0.05) {
  const closed = [...loop, loop[0]];
  const m = buildRibbon(closed.length);
  writeRibbon(m, closed, 0, height);
  return m;
}

function buildRibbon(maxPoints) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(maxPoints * 2 * 3);
  const colors = new Float32Array(maxPoints * 2 * 3);
  const index = [];
  for (let i = 0; i < maxPoints - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    index.push(a, c, b, b, c, d);
  }
  geo.setIndex(index);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}

function writeRibbon(mesh, pts, offset, y0 = Y) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position.array;
  const col = geo.attributes.color.array;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len; tz /= len;
    const nx = (-tz * WIDTH) / 2, nz = (tx * WIDTH) / 2;
    const y = y0 + ((i + offset) % 2) * 0.008; // knit bumps
    pos.set([pts[i].x + nx, y, pts[i].z + nz, pts[i].x - nx, y, pts[i].z - nz], i * 6);
    const c = STRIPES[Math.floor((i + offset) / STRIPE_EVERY) % STRIPES.length];
    col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.color.needsUpdate = true;
  geo.setDrawRange(0, Math.max(0, pts.length - 1) * 6);
  geo.computeVertexNormals();
}
