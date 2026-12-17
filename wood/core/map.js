// The map, as pure data and functions (DESIGN §32). Metres; x = east, z = south, y = up. North is -z.
// One bowl ~200 m across, closed by steep slopes (> 45°, you can't walk up them: no invisible walls).
//   Grove (start)  : the middle and south, oaks, well 1.
//   Riverside      : east of the river; the bridge must be repaired. Well 2.
//   Pine Shelf     : a plateau in the north behind a 5.5 m cliff; rock steps need Springy soles.
import { rng, fbm, clamp, smoothstep } from './rng.js';

export const SIZE = 240;            // terrain square side (m), centred on 0
export const RIM = 100;             // bowl radius where the mountains start
export const WATER_Y = -1.1;
export const SHELF_Y = 5.5;
export const SHELF_Z = -42;          // cliff line (north of it is the shelf)
export const MAX_SLOPE = 1.0;        // tan(45°): steeper ground can't be walked up
export const BRIDGE = { z: 18, half: 2.2, deckY: 0.35 };

export const riverX = z => 40 + 7 * Math.sin(z / 22) + 3 * Math.sin(z / 9 + 1);
const RIVER_HALF = 5;

// distance from (x, z) to a polyline
function distToPath(x, z, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

export const SPAWN = { x: 0, z: 58, yaw: 0 };   // yaw 0 = looking north (-z)
export const WELLS = [
  { id: 'grove', x: 4, z: 44, zone: 'grove' },
  { id: 'river', x: 70, z: 12, zone: 'riverside' },
  { id: 'shelf', x: -28, z: -62, zone: 'shelf' },
];
// worn paths: the spine from the start to the bridge, a spur north to the cliff steps, one on the far bank
export const PATHS = [
  [[0, 66], [2, 50], [8, 34], [18, 24], [30, BRIDGE.z], [riverX(BRIDGE.z) + 14, BRIDGE.z], [64, 14], [72, 4]],
  [[8, 34], [-6, 10], [-18, -14], [-30, -34], [-34, -40]],
  [[-34, -48], [-30, -60], [-18, -70]],
];
export const pathDist = (x, z) => Math.min(...PATHS.map(p => distToPath(x, z, p)));

// rock steps up the cliff: tops rise 0.9 m each, so the base jump (0.8 m) can't climb them; Springy soles L1 (1.0 m) can
export const STEPS = [0.9, 1.8, 2.7, 3.6, 4.5, 5.4].map((top, i) => ({ x: -38 + i * 0.9, z: -34 - i * 1.5, r: 0.85, top }));

function cliff(x, z) { // 0 south of the cliff, 1 on the shelf (only west of the river)
  const edge = SHELF_Z + 3 * Math.sin(x / 13) + 2 * Math.sin(x / 5.3);
  return smoothstep(edge + 0.35, edge - 0.35, z) * smoothstep(riverX(z) - 9, riverX(z) - 10, x);
}

export function riverDepth(x, z) { // 0 out of the river, up to 1 in the middle
  const d = Math.abs(x - riverX(z));
  return smoothstep(RIVER_HALF + 2.5, RIVER_HALF - 1, d);
}

export function heightAt(x, z) {
  const r = Math.hypot(x * 0.95, z);
  let h = fbm(x / 28, z / 28, 3) * 1.4 + fbm(x / 9, z / 9, 7) * 0.25;
  h += cliff(x, z) * SHELF_Y;
  h -= riverDepth(x, z) * 3.6;
  if (r > RIM) h += Math.pow(r - RIM, 1.25) * 1.6; // the mountains: well over 45°
  return h;
}

// gradient (rise per metre) along a move direction
export const slopeAlong = (x, z, dx, dz) => {
  const l = Math.hypot(dx, dz) || 1, e = 0.25;
  return (heightAt(x + dx / l * e, z + dz / l * e) - heightAt(x, z)) / e;
};

export const onBridge = (x, z) => Math.abs(z - BRIDGE.z) < BRIDGE.half && Math.abs(x - riverX(z)) < RIVER_HALF + 4;

// ground the player stands on (bridge deck once repaired)
export function groundAt(x, z, unlocks = {}) {
  const h = heightAt(x, z);
  if (unlocks.bridge && onBridge(x, z)) return Math.max(h, BRIDGE.deckY);
  return h;
}

// hard barrier: deep water (until the bridge is repaired) and the map edge
export function blocked(x, z, unlocks = {}) {
  if (Math.abs(x) > SIZE / 2 - 4 || Math.abs(z) > SIZE / 2 - 4) return true;
  if (riverDepth(x, z) > 0.45 && !(unlocks.bridge && onBridge(x, z))) return true;
  return false;
}

export function zoneAt(x, z) {
  if (x > riverX(z)) return 'riverside';
  if (cliff(x, z) > 0.5) return 'shelf';
  return 'grove';
}
export const ZONES = {
  grove:     { name: 'The Grove', value: 1, tree: 'oak' },
  riverside: { name: 'Riverside', value: 2, tree: 'birch' },
  shelf:     { name: 'Pine Shelf', value: 4, tree: 'pine' },
};

// trees: dart throwing per zone, away from paths, wells, the river and the cliff face
export function buildTrees(seed = 11) {
  const r = rng(seed), trees = [];
  const want = { grove: 34, riverside: 28, shelf: 22 };
  const count = { grove: 0, riverside: 0, shelf: 0 };
  for (let tries = 0; tries < 20000 && trees.length < 84; tries++) {
    const x = (r() * 2 - 1) * (RIM - 6), z = (r() * 2 - 1) * (RIM - 6);
    if (Math.hypot(x * 0.95, z) > RIM - 8) continue;
    const zone = zoneAt(x, z);
    if (count[zone] >= want[zone]) continue;
    if (pathDist(x, z) < 4.5 || riverDepth(x, z) > 0 || Math.abs(x - riverX(z)) < 9) continue;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 9) continue;
    if (WELLS.some(w => Math.hypot(x - w.x, z - w.z) < 8)) continue;
    const c = cliff(x, z); if (c > 0.05 && c < 0.95) continue;
    if (STEPS.some(s => Math.hypot(x - s.x, z - s.z) < 6)) continue;
    if (trees.some(t => Math.hypot(x - t.x, z - t.z) < 7.5)) continue;
    const scale = 0.85 + r() * 0.4;
    trees.push({ id: trees.length, x, z, zone, kind: ZONES[zone].tree, scale, trunkR: 0.45 * scale, rot: r() * 6.28, seed: (r() * 1e6) | 0 });
    count[zone]++;
  }
  return trees;
}

// boulders: decoration plus a few on the bowl edge
export function buildRocks(seed = 5) {
  const r = rng(seed), rocks = [];
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2, d = 30 + r() * (RIM - 30), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (pathDist(x, z) < 3 || riverDepth(x, z) > 0 || Math.hypot(x - SPAWN.x, z - SPAWN.z) < 6) continue;
    if (WELLS.some(w => Math.hypot(x - w.x, z - w.z) < 6)) continue;
    rocks.push({ x, z, r: 0.5 + r() * 1.1, seed: (r() * 1e6) | 0 });
  }
  return rocks;
}
