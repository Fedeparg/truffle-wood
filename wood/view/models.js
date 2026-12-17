// Every model in the farm, built from round blobs (art-direction.md: spheres, capsules, cylinders; one toon ramp, ink).
// Each function returns a Builder; call .build(scene, name, { wind }) once and instance it.
import { rng } from '../core/rng.js';
import { Builder, lin, mixc } from './toon.js';

export const PAL = {
  bark: lin(0x6b4a33), barkDark: lin(0x4f3726), poplarBark: lin(0xd8cfc0), hazelBark: lin(0x7a5638),
  oak: [lin(0xe8873a), lin(0xf2b84b), lin(0xc8502f), lin(0xd9a03c)],
  poplar: [lin(0xf4cf4e), lin(0xe9b93a), lin(0xd8c656)],
  hazel: [lin(0x9aa84a), lin(0xb7a947), lin(0x86983f)],
  pine: [lin(0x3f6b4a), lin(0x4d7a50), lin(0x5b6f3e)],
  bush: [lin(0x6f8a3a), lin(0x8a9a44), lin(0xa3893e)],
  sapling: lin(0x8fb04a),
  stone: lin(0xa39cab), stoneDark: lin(0x7d7688), moss: lin(0x7f9a48),
  wood: lin(0x9a6a40), woodDark: lin(0x6e4a2c), cloth: lin(0xd8573f), cloth2: lin(0xf3e4c6), rope: lin(0xcdb58a),
  grass: lin(0x7f9a3e), grassTip: lin(0xb8b04e),
  limestone: lin(0xbfb59c), limeDark: lin(0x8f8670), lavender: lin(0x9a7fd1), lavenderDark: lin(0x6f5aa8), sage: lin(0x8d9a78),
  reed: lin(0x6f9a46), reedTip: lin(0xa9b55a), cattail: lin(0x6b4128), petal: [lin(0xf6f1e4), lin(0xf3d35a), lin(0xe98fa6)],
  truffle: lin(0x2e221d), wart: lin(0x4a372c), white: lin(0xe6d3a8), whiteDark: lin(0xc9b182), burgundy: lin(0x5a2f2a), burgundyDark: lin(0x7a4536),
  dirt: lin(0x6e4e34), dirtDark: lin(0x4a3424), gold: lin(0xf6d36b), goldDark: lin(0xd99a2b), goldGlow: [2.4, 1.7, 0.45], goldGlowDark: [1.6, 0.95, 0.2],
};

export function oak(seed) {
  const r = rng(seed), b = new Builder(), leaf = PAL.oak[seed % 4], leaf2 = PAL.oak[(seed + 1) % 4];
  b.add('cone', { at: [0, 0, 0], size: [0.42, 3.2, 0.42], color: PAL.bark, ink: 0.03, lumpy: 0.08, seed });
  b.add('cyl', { at: [0.3, 1.6, 0], size: [0.13, 1.4, 0.13], tilt: -0.7, color: PAL.bark, ink: 0.02 });
  b.add('cyl', { at: [-0.2, 1.9, 0.1], size: [0.12, 1.2, 0.12], tilt: 0.75, yaw: 0.5, color: PAL.bark, ink: 0.02 });
  b.add('sphere', { at: [0, 4.1, 0], size: [2.2, 1.7, 2.2], color: leaf, ink: 0.045, lumpy: 0.12, seed, shade: 0.35 });
  const blobs = 4 + Math.floor(r() * 2);
  for (let k = 0; k < blobs; k++) {
    const a = k / blobs * 6.28 + r(), d = 1.3 + r() * 0.5, s = 1.05 + r() * 0.45;
    b.add('sphere', { at: [Math.cos(a) * d, 3.3 + r() * 1.3, Math.sin(a) * d], size: [s, s * 0.82, s], color: mixc(leaf, leaf2, r() * 0.6),
      ink: 0.04, lumpy: 0.15, seed: seed + k, shade: 0.35 });
  }
  return b;
}
export function poplar(seed) { // tall and narrow, golden
  const r = rng(seed), b = new Builder(), leaf = PAL.poplar[seed % 3];
  b.add('cyl', { at: [0, 0, 0], size: [0.22, 3, 0.22], color: PAL.poplarBark, ink: 0.025 });
  for (let k = 0; k < 4; k++) {
    const y = 2.6 + k * 1.05, s = 0.95 - Math.abs(k - 1.3) * 0.17;
    b.add('sphere', { at: [(r() - 0.5) * 0.3, y, (r() - 0.5) * 0.3], size: [s, 1.05, s], color: mixc(leaf, PAL.poplar[(k + seed) % 3], 0.4),
      ink: 0.04, lumpy: 0.15, seed: seed + k, shade: 0.35 });
  }
  return b;
}
export function hazel(seed) { // a low, many-stemmed round bush-tree
  const r = rng(seed), b = new Builder(), leaf = PAL.hazel[seed % 3];
  for (let k = 0; k < 4; k++) b.add('cyl', { at: [Math.cos(k * 1.6) * 0.2, 0, Math.sin(k * 1.6) * 0.2], size: [0.08, 1.8, 0.08],
    tilt: Math.cos(k * 1.6) * 0.3, color: PAL.hazelBark, ink: 0.015 });
  b.add('sphere', { at: [0, 2.1, 0], size: [1.7, 1.25, 1.7], color: leaf, ink: 0.04, lumpy: 0.15, seed, shade: 0.35 });
  for (let k = 0; k < 4; k++) {
    const a = k * 1.57 + r(), s = 0.8 + r() * 0.3;
    b.add('sphere', { at: [Math.cos(a) * 1.1, 1.6 + r() * 0.6, Math.sin(a) * 1.1], size: [s, s * 0.85, s], color: mixc(leaf, PAL.hazel[(k + 1) % 3], 0.5),
      ink: 0.035, lumpy: 0.15, seed: seed + k, shade: 0.35 });
  }
  return b;
}
export function pine(seed) {
  const r = rng(seed), b = new Builder(), c = PAL.pine[seed % 3];
  b.add('cyl', { at: [0, 0, 0], size: [0.26, 2, 0.26], color: PAL.barkDark, ink: 0.025 });
  for (let k = 0; k < 4; k++) {
    const s = 2.0 - k * 0.42;
    b.add('sphere', { at: [0, 1.9 + k * 1.15, 0], size: [s, 0.85, s], color: mixc(c, PAL.pine[(k + seed) % 3], 0.3 + r() * 0.2), ink: 0.04,
      lumpy: 0.12, seed: seed + k, shade: 0.45 });
  }
  return b;
}
export function sapling() {
  const b = new Builder();
  b.add('cyl', { at: [0, 0, 0], size: [0.05, 0.7, 0.05], color: PAL.hazelBark, ink: 0.012 });
  b.add('sphere', { at: [0.12, 0.65, 0], size: [0.2, 0.12, 0.13], color: PAL.sapling, ink: 0.012 });
  b.add('sphere', { at: [-0.1, 0.5, 0.05], size: [0.17, 0.1, 0.12], color: PAL.sapling, ink: 0.012 });
  b.add('sphere', { at: [0, 0, 0], size: [0.32, 0.08, 0.32], color: PAL.dirt });
  return b;
}
export function bush(seed) {
  const r = rng(seed), b = new Builder(), c = PAL.bush[seed % 3];
  for (let k = 0; k < 3; k++) {
    const s = 0.6 + r() * 0.35;
    b.add('sphere', { at: [(r() - 0.5) * 0.9, s * 0.55, (r() - 0.5) * 0.9], size: [s, s * 0.8, s], color: mixc(c, PAL.bush[(k + 1) % 3], 0.3),
      ink: 0.03, lumpy: 0.18, seed: seed + k, shade: 0.4 });
  }
  return b;
}
export function rock(seed) {
  const b = new Builder();
  b.add('sphere', { at: [0, 0.2, 0], size: [1, 0.7, 0.9], ink: 0.03, lumpy: 0.22, seed, shade: 0.4,
    tint: (x, y, z, ny) => (ny > 0.55 ? mixc(PAL.stone, PAL.moss, Math.min(1, (ny - 0.55) * 4)) : PAL.stone) });
  return b;
}
export function limestone(seed) { // pale, flat-topped hill rock
  const b = new Builder();
  b.add('sphere', { at: [0, 0.2, 0], size: [1.1, 0.75, 0.9], ink: 0.03, lumpy: 0.25, seed, shade: 0.35,
    tint: (x, y, z, ny) => mixc(PAL.limeDark, PAL.limestone, Math.max(0, Math.min(1, ny + 0.3))) });
  return b;
}
export function lavender(seed) { // a grey-green mound with purple spikes
  const r = rng(seed), b = new Builder();
  b.add('sphere', { at: [0, 0.12, 0], size: [0.42, 0.3, 0.42], color: PAL.sage, ink: 0.02, lumpy: 0.2, seed, shade: 0.4 });
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + r(), d = 0.12 + r() * 0.15;
    b.add('cone', { at: [Math.cos(a) * d, 0.25, Math.sin(a) * d], size: [0.05, 0.45 + r() * 0.15, 0.05], tilt: Math.cos(a) * 0.3, yaw: a,
      tint: (x, y) => mixc(PAL.lavenderDark, PAL.lavender, Math.min(1, (y - 0.3) * 3)) });
  }
  return b;
}
export function reeds(seed) { // tall stream reeds, a few with cattail heads
  const r = rng(seed), b = new Builder();
  for (let k = 0; k < 6; k++) {
    const a = k * 1.1 + r(), d = r() * 0.2, h = 0.8 + r() * 0.6, t = Math.cos(a) * 0.12;
    b.add('cone', { at: [Math.cos(a) * d, 0, Math.sin(a) * d], size: [0.035, h, 0.035], tilt: t, yaw: a,
      tint: (x, y) => mixc(PAL.reed, PAL.reedTip, Math.min(1, y / 1.2)) });
    if (k % 2 === 0) b.add('sphere', { at: [Math.cos(a) * d - Math.sin(t) * h * 0.85, h * 0.85, Math.sin(a) * d], size: [0.06, 0.16, 0.06], tilt: t,
      color: PAL.cattail, ink: 0.012 });
  }
  return b;
}
export function flowers(seed) { // a little clump of meadow flowers
  const r = rng(seed), b = new Builder(), c = PAL.petal[seed % 3];
  for (let k = 0; k < 4; k++) {
    const a = k * 1.6 + r(), d = 0.05 + r() * 0.15, h = 0.2 + r() * 0.15;
    b.add('cyl', { at: [Math.cos(a) * d, 0, Math.sin(a) * d], size: [0.015, h, 0.015], color: PAL.grass });
    b.add('sphere', { at: [Math.cos(a) * d, h, Math.sin(a) * d], size: [0.08, 0.05, 0.08], color: c, ink: 0.01 });
  }
  return b;
}
export function tuft(seed) { // a clump of three rounded grass blades (thin capsules), sways in the wind
  const r = rng(seed), b = new Builder();
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + r(), h = 0.28 + r() * 0.18;
    b.add('cone', { at: [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], size: [0.035, h, 0.035], tilt: Math.cos(a) * 0.35, yaw: a,
      tint: (x, y) => mixc(PAL.grass, PAL.grassTip, Math.min(1, y / 0.4)) });
  }
  return b;
}
export function cart() { // the market cart: wooden box on two wheels, striped awning, a little sign
  const b = new Builder();
  b.add('sphere', { at: [0, 0.95, 0], size: [1.35, 0.42, 0.8], color: PAL.wood, ink: 0.03, shade: 0.4 });
  b.add('sphere', { at: [0, 1.3, 0], size: [1.2, 0.12, 0.68], color: PAL.woodDark, ink: 0.02 });
  for (const s of [-1, 1]) {
    b.add('cyl', { at: [0.2, 0.55, s * 0.85], size: [0.55, 0.08, 0.55], tilt: Math.PI / 2, yaw: Math.PI / 2, color: PAL.woodDark, ink: 0.025 });
    b.add('cyl', { at: [s * 1.1, 1.2, -0.55], size: [0.05, 1.35, 0.05], color: PAL.wood, ink: 0.015 });
    b.add('cyl', { at: [s * 1.1, 1.2, 0.55], size: [0.05, 1.35, 0.05], color: PAL.wood, ink: 0.015 });
  }
  for (let k = 0; k < 6; k++) b.add('sphere', { at: [-1.05 + k * 0.42, 2.6, 0], size: [0.23, 0.12, 0.85], color: k % 2 ? PAL.cloth : PAL.cloth2, ink: 0.02 });
  b.add('cyl', { at: [-1.6, 0.85, 0], size: [0.04, 1.2, 0.04], tilt: -Math.PI / 2, color: PAL.wood, ink: 0.012 });
  for (let k = 0; k < 7; k++) b.add('sphere', { at: [-0.5 + (k % 4) * 0.3, 1.42, -0.2 + Math.floor(k / 4) * 0.35], size: [0.12, 0.1, 0.12],
    color: PAL.truffle, lumpy: 0.2, seed: k, ink: 0.012 });
  return b;
}
export function post() {
  const b = new Builder();
  b.add('cyl', { at: [0, 0, 0], size: [0.07, 0.75, 0.07], color: PAL.wood, ink: 0.015 });
  b.add('sphere', { at: [0, 0.75, 0], size: [0.075, 0.05, 0.075], color: PAL.woodDark });
  return b;
}
export function rail() { // a unit rail along +x, length 1
  const b = new Builder();
  b.add('cyl', { at: [0, 0.55, 0], size: [0.035, 1, 0.035], tilt: -Math.PI / 2, color: PAL.woodDark, ink: 0.012 });
  b.add('cyl', { at: [0, 0.3, 0], size: [0.035, 1, 0.035], tilt: -Math.PI / 2, color: PAL.woodDark, ink: 0.012 });
  return b;
}
export function sign() { // a "for sale" plot sign
  const b = new Builder();
  b.add('cyl', { at: [0, 0, 0], size: [0.06, 1.1, 0.06], color: PAL.wood, ink: 0.015 });
  b.add('sphere', { at: [0, 1.15, 0], size: [0.5, 0.3, 0.07], color: PAL.wood, ink: 0.025 });
  b.add('sphere', { at: [0, 1.15, 0.05], size: [0.4, 0.22, 0.03], color: lin(0xe8d3ae) });
  b.add('sphere', { at: [0, 1.15, 0.075], size: [0.12, 0.12, 0.02], color: PAL.gold });
  return b;
}
export function truffle(kind) {
  const b = new Builder(), k2 = kind === 'gold' ? 'goldGlow' : kind, base = PAL[kind === 'black' ? 'truffle' : k2], wart = PAL[kind === 'black' ? 'wart' : k2 + 'Dark'];
  b.add('sphere', { at: [0, 0, 0], size: [1, 0.86, 1], ink: 0.08, lumpy: 0.2, seed: kind.length,
    tint: (x, y, z) => mixc(base, wart, (Math.sin(x * 40) * Math.sin(y * 37) * Math.sin(z * 43) > 0.2) ? 0.8 : 0) });
  return b;
}
export function mound() {
  const b = new Builder();
  b.add('sphere', { at: [0, -0.02, 0], size: [1, 0.35, 1], lumpy: 0.25, seed: 4, tint: (x, y, z, ny) => mixc(PAL.dirtDark, PAL.dirt, Math.max(0, ny)) });
  return b;
}
