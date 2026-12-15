// Treasure chests (DESIGN §22): data, props, simple collision, and the open animation. Pure layout data + three geometry; the game
// (babylon.js) turns it into meshes. To move a chest, change its x/z/ry here: its rocks, log and bushes are placed relative to it.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// kind: 'ledge' (on a rock ledge, reached by stepping rocks; needs Springy soles), 'log' (behind a fallen log and bushes in a far corner),
// 'buried' (only a mound shows; sparkles while sniffing; dig it out with taps, hp). coins: what is inside.
export const CHESTS = [
  { id: 'ledge', kind: 'ledge', x: -15, z: 4, ry: 0.4, coins: 60 },
  { id: 'log', kind: 'log', x: 17, z: -23.5, ry: 0, coins: 40 },
  { id: 'buried', kind: 'buried', x: -7, z: -21, ry: 0.8, coins: 100, hp: 20 },
];

// ledge layout, chest-local (x right, z forward of the chest, metres). top = standing height. Jump heights (sim.js): 0.85 m base,
// 1.0 m with Springy soles 1; the first step is 0.9 m up, so the base jump can't make it; a double jump reaches the ledge from the ground.
const LEDGE = { r: 1.6, top: 1.55 };
const STEPS = [{ dx: -3.4, dz: 2.0, r: 0.6, top: 0.9 }, { dx: -2.5, dz: 0.8, r: 0.55, top: 1.2 }];
const PEBBLES = [{ dx: 1.9, dz: 0.9, r: 0.45, top: 0.35 }, { dx: 0.6, dz: -2.0, r: 0.35, top: 0.25 }];

const rot = (c, dx, dz) => { const s = Math.sin(c.ry), k = Math.cos(c.ry); return [c.x + dx * k + dz * s, c.z - dx * s + dz * k]; };
const ang = c => Math.atan2(-c.x, -c.z); // facing the centre of the wood
// where the chest box sits (y = its floor) and which way it faces
export function chestPlace(c) {
  if (c.kind === 'ledge') return { x: c.x, z: c.z, y: LEDGE.top, ry: c.ry + Math.PI * 0.75 };
  return { x: c.x, z: c.z, y: 0, ry: ang(c) };
}
// rocks for the ledge chest, world space: [{ x, z, r, top, seed }]
export function chestRocks(c) {
  if (c.kind !== 'ledge') return [];
  return [{ dx: 0, dz: 0, ...LEDGE }, ...STEPS, ...PEBBLES].map((r, i) => { const [x, z] = rot(c, r.dx, r.dz); return { x, z, r: r.r, top: r.top, seed: i + 1 }; });
}
// the log chest: a fallen log between the chest and the middle of the wood, bushes either side
export function chestLog(c) {
  if (c.kind !== 'log') return null; const a = ang(c), fx = Math.sin(a), fz = Math.cos(a);
  return { x: c.x + fx * 1.4, z: c.z + fz * 1.4, ry: a + Math.PI / 2, len: 3.4, r: 0.34 };
}
export function chestBushes(c) {
  if (c.kind !== 'log') return []; const a = ang(c), fx = Math.sin(a), fz = Math.cos(a), sx = fz, sz = -fx;
  return [[-2.3, 1.2, 1.3], [2.3, 1.0, 1.2], [-1.6, 2.4, 0.9], [1.4, 2.5, 1.0], [0, -1.3, 1.4]].map(([s, f, size]) => ({ x: c.x + sx * s + fx * f, z: c.z + sz * s + fz * f, s: size }));
}
// collision circles (cylinders with a top height) for everything solid around the chests
export function chestColliders(list = CHESTS) {
  const out = [];
  for (const c of list) {
    for (const r of chestRocks(c)) out.push({ x: r.x, z: r.z, r: r.r, top: r.top });
    const lg = chestLog(c); if (lg) for (let k = -2; k <= 2; k++) out.push({ x: lg.x + Math.cos(lg.ry) * k * 0.7, z: lg.z - Math.sin(lg.ry) * k * 0.7, r: lg.r + 0.05, top: lg.r * 1.8 });
    const p = chestPlace(c); out.push({ x: p.x, z: p.z, r: 0.42, top: p.y + 0.6, chest: c.id });
  }
  return out;
}
// the floor under a body at (x, z) with feet at y: the highest top it is over and not below (tolerance `step`)
export function floorAt(cols, x, z, y, step = 0.04) {
  let f = 0; for (const c of cols) { if (c.top > f && c.top <= y + step && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) f = c.top; } return f;
}
// push a body of radius rad out of the sides of anything whose top is above its feet
export function pushOut(cols, p, y, rad = 0.3) {
  for (const c of cols) { if (c.top <= y + 0.02) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), rr = c.r + rad;
    if (d < rr && d > 1e-6) { p.x = c.x + dx / d * rr; p.z = c.z + dz / d * rr; } }
}

// ---------- geometry (three; vertex colours sRGB 0..1). Chest: 0.8 x 0.45 x 0.5 box, lid hinged at the back top edge.
const col = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; };
const box = (w, h, d, x, y, z, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return col(g, hex); };
const WOOD = 0x9a6234, DARK = 0x5a3820, BRASS = 0xe8b440, GOLD = 0xffd24a;
export function chestGeos() {
  const base = [box(0.8, 0.42, 0.5, 0, 0.21, 0, WOOD)];
  for (const x of [-0.27, 0.27]) base.push(box(0.07, 0.44, 0.52, x, 0.22, 0, DARK)); // iron-ish bands
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) base.push(box(0.06, 0.44, 0.06, sx * 0.38, 0.22, sz * 0.23, BRASS));
  base.push(box(0.12, 0.12, 0.03, 0, 0.36, 0.255, BRASS)); // lock plate
  base.push(box(0.72, 0.02, 0.42, 0, 0.405, 0, 0x2a180c)); // dark inside, seen when open
  const coins = []; for (let i = 0; i < 9; i++) { const g = new THREE.SphereGeometry(0.1 + (i % 3) * 0.02, 7, 5); g.scale(1, 0.45, 1); g.translate(((i % 3) - 1) * 0.2, 0.41, (Math.floor(i / 3) - 1) * 0.12); coins.push(col(g, GOLD)); }
  // lid: half-cylinder along x, origin at the hinge (back top edge)
  const lidG = new THREE.CylinderGeometry(0.25, 0.25, 0.8, 14, 1, false, 0, Math.PI); lidG.rotateZ(Math.PI / 2); lidG.translate(0, 0, 0.25);
  const lid = [col(lidG, WOOD)];
  for (const x of [-0.27, 0.27]) { const b = new THREE.CylinderGeometry(0.265, 0.265, 0.07, 14, 1, false, 0, Math.PI); b.rotateZ(Math.PI / 2); b.translate(x, 0, 0.25); lid.push(col(b, DARK)); }
  lid.push(box(0.08, 0.1, 0.03, 0, -0.02, 0.51, BRASS)); // hasp
  return { base, coins, lid };
}
// a boulder (owner: "too polygonal, like real stones"). Refs: Blender stylized-rock workflow (subdivided icosphere + layered noise
// displacement, flattened base), BotW / Genshin boulders (smooth rounded masses, flat-ish tops, moss and lichen on top, dark crevices).
// Smooth normals from a welded icosphere; sunk 0.3 m; the top is flattened near `top` (the standing height). One geometry with vertex colours.
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, u = t => t * t * (3 - 2 * t);
  const ux = u(fx), uy = u(fy), uz = u(fz), L = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash3(ix + a, iy + b, iz + c);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), ux), L(h(0, 1, 0), h(1, 1, 0), ux), uy), L(L(h(0, 0, 1), h(1, 0, 1), ux), L(h(0, 1, 1), h(1, 1, 1), ux), uy), uz) * 2 - 1; }
const fbm = (x, y, z, o = 3) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, z * f); f *= 2.03; a *= 0.5; } return v; };
export function rockGeos(r, top, seed = 1) {
  let g = new THREE.IcosahedronGeometry(1, r > 1 ? 9 : 6); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const cuts = [0, 1, 2].map(j => { const a = seed * 2.1 + j * 2.2 + hash3(seed, j, 1); return [Math.cos(a), Math.sin(a), 0.78 + 0.12 * hash3(j, seed, 3)]; });
  const p = g.attributes.position, H = top + 0.3, cy = (top - 0.3) / 2, ry = H / 2, o = seed * 17.3, cav = new Float32Array(p.count), flatY = top - 0.12;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const big = fbm(x * 1.3 + o, y * 1.3, z * 1.3 - o, 3), small = fbm(x * 4.5 - o, y * 4.5 + o, z * 4.5, 2), fine = vnoise(x * 13 + o, y * 13, z * 13);
    let d = 1 + 0.28 * big + 0.06 * small + 0.012 * fine;
    for (const [px, pz, k] of cuts) { const dp = x * px + z * pz; if (dp * d > k) d = k / dp + (d - k / dp) * 0.15; } // a few flat-ish faces, like split stone cav[i] = 0.05 * small + 0.2 * big;
    let X = x * r * d, Y = cy + y * ry * (0.92 + 0.08 * d) * 1.12, Z = z * r * d;
    if (Y > flatY) Y = flatY + (Y - flatY) * 0.28; // flattened top: a plateau you can stand on
    if (Y < -0.3) Y = -0.3; // flat base, under the ground
    p.setXYZ(i, X, Y, Z); }
  g.computeVertexNormals();
  const n = g.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color(), base = new THREE.Color(0xcdbfa6), cool = new THREE.Color(0x9c9488), dark = new THREE.Color(0x4f4438),
    moss = new THREE.Color(0x8aa244), lichen = new THREE.Color(0xd2b25a);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = n.getY(i);
    c.copy(base).lerp(cool, 0.5 + 0.5 * fbm(x * 2.2 + o, y * 2.2, z * 2.2, 2)); // two greys, patchy
    c.lerp(dark, Math.min(0.7, Math.max(0, -cav[i] * 3.2))); // crevices and dips darker
    const m = Math.max(0, up - 0.35) * 2.2 * (0.55 + 0.6 * fbm(x * 3 - o, y * 3, z * 3 + o, 2)); c.lerp(moss, Math.min(0.85, Math.max(0, m))); // moss on what faces up
    if (vnoise(x * 7 + o, y * 7, z * 7 - o) > 0.55 && up > -0.2) c.lerp(lichen, 0.55); // lichen spots
    if (y < 0.06) c.multiplyScalar(0.8); // damp foot
    col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
export function logGeos(len, r) {
  const bark = new THREE.CylinderGeometry(r * 0.92, r, len, 10); bark.rotateZ(Math.PI / 2); const out = [col(bark, 0x6b4a2e)];
  for (const sx of [-1, 1]) { const end = new THREE.CylinderGeometry(r * 0.85, r * 0.85, 0.02, 10); end.rotateZ(Math.PI / 2); end.translate(sx * len / 2, 0, 0); out.push(col(end, 0xd2aa74)); }
  const stub = new THREE.CylinderGeometry(0.05, 0.08, 0.4, 6); stub.rotateZ(-0.6); stub.translate(0.5, r + 0.1, 0); out.push(col(stub, 0x6b4a2e));
  return out;
}

// ---------- the open animation: k = 0..1 over OPEN_T s. Lid creaks open with an ease-out overshoot; glow swells then settles.
export const OPEN_T = 0.8, LID_OPEN = -1.95;
const easeOutBack = x => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export function chestOpenPose(k) { k = Math.min(1, Math.max(0, k));
  // a little hesitation (the creak) then the swing
  const lid = k < 0.18 ? -0.08 * Math.sin(k / 0.18 * Math.PI) : LID_OPEN * easeOutBack((k - 0.18) / 0.82);
  const glow = k < 0.18 ? 0 : Math.min(1, (k - 0.18) / 0.3); return { lid, glow }; }
