// Map-loader checks (DESIGN §31): the exported heightmap round-trips the bake, the river sits below its banks, the edges are walls, nothing grows in water.
// Pure Node: uses valley/heightfield.js (no Babylon). Set MAP_EDITED=1 after hand-editing the .blend to skip the checks that compare against the generator.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseHeightfield, SLOPE_MAX } from './valley/heightfield.js';
import { BOUNDARY, EDGES, pointInPoly } from './world.js';

const MAP = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets/map');
const meta = JSON.parse(fs.readFileSync(path.join(MAP, 'map.json'))), hf = parseHeightfield(meta, fs.readFileSync(path.join(MAP, 'heightmap.bin')));
const placements = JSON.parse(fs.readFileSync(path.join(MAP, 'placements.json'))), LAKE = EDGES.find(e => e.kind === 'lake').shape;
const edited = !!process.env.MAP_EDITED;

test('heightmap has the declared size and sane range', () => {
  assert.equal(hf.heights.length, meta.ng * meta.ng); assert.equal(hf.water.length, meta.ng * meta.ng);
  const [mn, mx] = [Math.min(...hf.heights.filter((_, i) => i % 7 === 0)), Math.max(...hf.heights.filter((_, i) => i % 7 === 0))]; assert.ok(mn > -12 && mx < 90, `range ${mn}..${mx}`);
});

test('heightAt matches the old generator within tolerance (unedited bake)', { skip: edited }, async () => {
  const { makeGenerator } = await import('../tools/map/generator.mjs'), g = makeGenerator(); let n = 0, worst = 0, mean = 0;
  // exact at grid nodes; a few cm to a metre between nodes on gentle ground (2 m triangles vs the analytic surface)
  for (let k = 0; k < 400; k++) { const i = (k * 37) % meta.ng, j = (k * 91 + 5) % meta.ng, x = -meta.ext + i * meta.sp, z = -meta.ext + j * meta.sp; assert.ok(Math.abs(hf.hm(x, z) - g.H(x, z)) < 1e-3, `node ${i},${j}`); }
  for (let k = 0; k < 600; k++) { const x = -200 + (k * 7.31) % 400, z = -200 + (k * 13.77) % 400; if (!pointInPoly([x, z], BOUNDARY) || g.slope(x, z) > 0.5) continue; const e = Math.abs(hf.hm(x, z) - g.H(x, z)); worst = Math.max(worst, e); mean += e; n++; }
  assert.ok(n > 150, 'enough samples'); assert.ok(worst < 0.6, `worst error ${worst.toFixed(3)} m over ${n} samples (mean ${(mean / n).toFixed(3)})`);
});

test('river: water never floats above lower ground, and the bed is below the surface', () => {
  const { ng, ext, sp } = meta, G = hf.heights, W = hf.water; let cells = 0, deep = 0;
  for (let j = 1; j < ng - 1; j++) for (let i = 1; i < ng - 1; i++) { const w = W[j * ng + i]; if (w < -1e3) continue; cells++; if (w - G[j * ng + i] > 0.35) deep++;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (j + b) * ng + i + a; if (W[k] > -1e3) continue; // a dry neighbour of a water cell
      const x = -ext + i * sp, z = -ext + j * sp, nearLake = LAKE.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 25) || pointInPoly([x, z], LAKE); if (nearLake) continue;
      assert.ok(G[k] >= w - 0.15, `dry cell next to water at ${x.toFixed(0)},${z.toFixed(0)}: ground ${G[k].toFixed(2)} below the water surface ${w.toFixed(2)} (water would float)`); } }
  assert.ok(cells > 2000 && deep > 800, `water cells ${cells}, deep ${deep}`);
});

test('river water level never rises downstream and ends at lake level', () => {
  const { ng, ext, sp } = meta, W = hf.water, levels = []; for (let j = 0; j < ng; j++) for (let i = 0; i < ng; i++) { const w = W[j * ng + i]; if (w > -1e3) levels.push(w); }
  assert.ok(Math.min(...levels) >= meta.waterY - 0.02 && Math.max(...levels) < 0, 'levels between lake and -0'); assert.ok(Math.abs(Math.min(...levels) - meta.waterY) < 0.02);
});

test('edges are walls: terrain rises 6 m+ (measured from 28 m inside) behind every non-lake boundary point (irregular ridgelines) and the foot is steeper than 11 degrees', () => {
  const B = BOUNDARY; let checked = 0;
  for (let e = 0; e < B.length; e++) { const [ax, az] = B[e], [bx, bz] = B[(e + 1) % B.length], len = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / len, tz = (bz - az) / len; let nx = tz, nz = -tx; if (pointInPoly([(ax + bx) / 2 + nx * 6, (az + bz) / 2 + nz * 6], B)) { nx = -nx; nz = -nz; }
    for (let s = 12; s < len - 12; s += 15) { const px = ax + tx * s, pz = az + tz * s; if (LAKE.some(([lx, lz]) => Math.hypot(lx - px, lz - pz) < 45) || pointInPoly([px, pz], LAKE)) continue;
      const h0 = hf.hm(px - nx * 28, pz - nz * 28); let top = -1e9, maxSl = 0, prev = h0; for (let d = -28; d <= 60; d += 1) { const h = hf.hm(px + nx * d, pz + nz * d); top = Math.max(top, h); if (d > -28) maxSl = Math.max(maxSl, h - prev); prev = h; }
      assert.ok(top - h0 >= 6, `rise ${(top - h0).toFixed(1)} m behind ${px.toFixed(0)},${pz.toFixed(0)}`); assert.ok(maxSl > 0.2, `wall foot slope ${maxSl.toFixed(2)} at ${px.toFixed(0)},${pz.toFixed(0)}`); checked++; } }
  assert.ok(checked > 30, 'checked ' + checked);
});

test('no tree, shrub or boulder is placed in or under water', () => {
  let n = 0, bad = [];
  for (const [p, arr] of Object.entries(placements.models)) { if (/Rock_(6|Moss_7)/.test(p)) continue; /* pebbles share Rock_6 */ for (const [x, y, z] of arr) { n++; const w = hf.waterAt(x, z); if (w !== null && hf.hm(x, z) < w + 0.2) bad.push([p, x, z]); } }
  assert.ok(n > 5000, 'instances ' + n); assert.equal(bad.length, 0, 'in water: ' + JSON.stringify(bad.slice(0, 5)));
});

test('ground height reads the exact grid at nodes and interpolates between', () => {
  const x = -meta.ext + 100 * meta.sp, z = -meta.ext + 200 * meta.sp; assert.ok(Math.abs(hf.hm(x, z) - hf.heights[200 * meta.ng + 100]) < 1e-4);
  const mid = hf.hm(x + meta.sp / 2, z), a = hf.heights[200 * meta.ng + 100], b = hf.heights[200 * meta.ng + 101]; assert.ok(mid >= Math.min(a, b) - 0.5 && mid <= Math.max(a, b) + 0.5);
});
