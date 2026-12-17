// Farm layout: a grid of square plots around the cart. Pure geometry, no state changes.
// Plot keys are "px,pz" (integers, 0,0 = the first clearing). Metres: x east, z south, y up.

export const PLOT = 8;          // plot side (m)
export const GRID = 3;          // plots go from -GRID to GRID on each axis
export const CART = { x: -0.6, z: 3.1 };
export const CART_DROP = { x: CART.x + 0.3, z: CART.z + 1.5 }; // where pigs hand over their truffles, in front of the cart

export const key = (px, pz) => `${px},${pz}`;
export const parse = k => k.split(',').map(Number);
export const plotCenter = k => { const [px, pz] = parse(k); return { x: px * PLOT, z: pz * PLOT }; };
export const plotAt = (x, z) => key(Math.round(x / PLOT), Math.round(z / PLOT));
export const inGrid = k => { const [px, pz] = parse(k); return Math.abs(px) <= GRID && Math.abs(pz) <= GRID; };

// biomes: the stream runs along the east, the hills rise in the north; the middle is meadow
export function biomeOf(k) {
  const [px, pz] = parse(k);
  if (px >= 2) return 'stream';
  if (pz <= -2) return 'hills';
  return 'meadow';
}
export const BIOMES = {
  meadow: { name: 'Meadow' },
  stream: { name: 'Streamside' },
  hills:  { name: 'Hazel hills' },
};

// two tree slots per plot, placed so trunks never sit on a plot border or the cart
const SLOT_OFFS = [[-1.9, -1.7], [2.0, 1.6]];
export function slotPos(k, slot) {
  const c = plotCenter(k), [ox, oz] = SLOT_OFFS[slot];
  const [px, pz] = parse(k), flip = (px + pz) & 1 ? -1 : 1; // alternate the diagonal so rows don't line up
  return { x: c.x + ox * flip, z: c.z + oz };
}
export const SLOTS = SLOT_OFFS.length;

// the spots where truffles ripen around a tree: a ring between the trunk and the canopy edge
export function spotPos(tree, i, n) {
  const a = tree.seed * 0.37 + i / n * Math.PI * 2 + 0.3 * Math.sin(i * 7.1 + tree.seed);
  const d = 1.5 + 0.6 * ((i * 0.618 + tree.seed * 0.1) % 1);
  return { x: tree.x + Math.cos(a) * d, z: tree.z + Math.sin(a) * d };
}

// neighbours you can buy next: inside the grid, touching an owned plot
export function buyablePlots(plots) {
  const out = new Set();
  for (const k of Object.keys(plots)) {
    const [px, pz] = parse(k);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = key(px + dx, pz + dz);
      if (!plots[n] && inGrid(n)) out.add(n);
    }
  }
  return [...out];
}

// ground height: a gentle meadow, a shallow stream on the east, hills rising in the north, and a forest bank past the grid
import { fbm, smoothstep } from './rng.js';
export const STREAM_X = 1.5 * PLOT - 0.4;
export const streamX = z => STREAM_X + Math.sin(z / 7) * 0.8;
export function heightAt(x, z) {
  let h = fbm(x / 18, z / 18, 3) * 0.35;
  h += smoothstep(-1.4 * PLOT, -2.4 * PLOT, z) * 2.2;                 // the hills
  const sd = Math.abs(x - streamX(z));
  h -= smoothstep(1.6, 0.4, sd) * 0.45;                               // the stream bed
  const edge = Math.max(Math.abs(x), Math.abs(z)) - (GRID + 0.5) * PLOT;
  if (edge > 0) h += (Math.min(edge, 30) * 0.12 + fbm(x / 7, z / 7, 9) * Math.min(edge, 6) * 0.15) * smoothstep(1.5, 5, sd);
  // the channel never rises above its water: a bed under the water, banks that climb back to the land (a little gorge in the hills)
  return Math.min(h, waterY(z) - 0.22 + smoothstep(0.7, 3.2, sd) * 2.4);
}
export const STREAM_Y = -0.28;
// the stream's surface: an upper pool in the hills, a waterfall at FALL_Z, then the meadow channel (flowing towards +z)
export const FALL_Z = -16.3, FALL_H = 1.6;
export const waterY = z => STREAM_Y + (z < FALL_Z ? FALL_H : 0);
