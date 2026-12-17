// The truffle field: truffles poke out around tree roots, in clusters (DESIGN §2d, §4). Seeded, so ids are stable and
// picked truffles stay gone across saves (§9: they never come back).
import { rng } from './rng.js';
import { riverDepth, pathDist, STEPS } from './map.js';

export const PER_TREE = { grove: 9, riverside: 11, shelf: 12 };

export function buildField(trees) {
  const out = [];
  for (const t of trees) {
    const r = rng(t.seed + 99), n = PER_TREE[t.zone] + Math.floor(r() * 4) - 1;
    for (let k = 0; k < n; k++) {
      // a ring between the trunk and the canopy edge, clumped on one or two sides
      const side = r() < 0.6 ? t.rot : t.rot + Math.PI;
      const a = side + (r() - 0.5) * 2.6, d = t.trunkR + 0.7 + r() * 2.6 * t.scale;
      const x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
      if (riverDepth(x, z) > 0 || pathDist(x, z) < 1.2 || STEPS.some(s => Math.hypot(x - s.x, z - s.z) < 2)) continue;
      if (out.some(o => o.tree === t.id && Math.hypot(o.x - x, o.z - z) < 0.45)) continue;
      out.push({ id: `t${t.id}_${k}`, x, z, tree: t.id, zone: t.zone, size: 0.85 + r() * 0.35, rot: r() * 6.28, seed: (r() * 1e6) | 0 });
    }
  }
  return out;
}

export const countByZone = field => field.reduce((m, f) => ((m[f.zone] = (m[f.zone] || 0) + 1), m), {});
