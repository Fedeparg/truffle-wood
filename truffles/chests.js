// Treasure chests (DESIGN §22): data, props, simple collision, and the open animation. Pure layout data + three geometry; the game
// (babylon.js) turns it into meshes. To move a chest, change its x/z/ry here: its rocks, log and bushes are placed relative to it.
import * as THREE from 'three';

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
// a rock: faceted, slightly irregular drum sunk 0.3 m, mossy cap at `top`
export function rockGeos(r, top, seed = 1) {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const h = top + 0.3, g = new THREE.CylinderGeometry(r * 0.86, r * 1.08, h, 9, 3); g.translate(0, h / 2 - 0.3, 0);
  const p = g.attributes.position, jit = {}; for (let i = 0; i < p.count; i++) { const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    const j = jit[key] ??= 0.9 + rnd() * 0.2; if (Math.abs(p.getY(i) - top) > 1e-3 || Math.hypot(p.getX(i), p.getZ(i)) > r * 0.5) { p.setX(i, p.getX(i) * j); p.setZ(i, p.getZ(i) * j); } }
  const rock = col(g, 0x8d877b); rock.computeVertexNormals();
  const moss = new THREE.CylinderGeometry(r * 0.78, r * 0.84, 0.05, 9); moss.translate(0, top + 0.02, 0);
  return [rock, col(moss, 0x6e8a3a)];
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
