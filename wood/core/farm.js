// Farm layout: a grid of square plots around the cart. Pure geometry, no state changes.
// Plot keys are "px,pz" (integers, 0,0 = the first clearing). Metres: x east, z south, y up.

export const PLOT = 8;          // plot side (m)
export const GRID = 3;          // plots go from -GRID to GRID on each axis
export const CART = { x: 0, z: 2.6 };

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
