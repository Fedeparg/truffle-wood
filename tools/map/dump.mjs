// Step 1 of the bake: run the (retired) generator and write everything the Blender bake needs into assets-src/map/_dump/.
//   node tools/map/dump.mjs     -> heights.f32 (NG x NG), splat.u8 (2048^2 RGB: R path, G rock, B dirt/sand), grass.u8 (1024^2 density), dump.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeGenerator, mountainGeometry, NG, EXT, SP, TILE, NTILE, WATER_Y, sm01, vn, polyDist, inPoly } from './generator.mjs';
import { placeAll } from './place.mjs';
import * as W from '../../truffles/world.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'assets-src/map/_dump'); fs.mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = s => console.log(`[dump ${((Date.now() - t0) / 1000).toFixed(1)}s] ${s}`);
const g = makeGenerator(); log('generator ready, heights ' + NG + 'x' + NG);
const bad = g.checkRiver(); if (bad.length) { console.error('RIVER CHECK FAILED', bad.slice(0, 8)); process.exit(1); } log('river check ok (bed below water, banks above it, along its whole course)');
fs.writeFileSync(path.join(OUT, 'heights.f32'), Buffer.from(g.G.buffer));

// ---- splat 2048^2 + grass 1024^2
const SN = 2048, GN = 1024, splat = new Uint8Array(SN * SN * 3), grass = new Uint8Array(GN * GN), path_ = new Float32Array(SN * SN);
const tx = i => -EXT + (i + 0.5) * (2 * EXT / SN);
for (const tr of g.TRAILS) for (let s = 0; s < tr.length - 1; s++) { const [ax, az] = tr[s], [bx, bz] = tr[s + 1], dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1, R = 3.2, k = SN / (2 * EXT);
  const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + EXT) * k)), i1 = Math.min(SN - 1, Math.ceil((Math.max(ax, bx) + R + EXT) * k)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - R + EXT) * k)), j1 = Math.min(SN - 1, Math.ceil((Math.max(az, bz) + R + EXT) * k));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = tx(i), z = tx(j), t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ll)), d = Math.hypot(x - ax - t * dx, z - az - t * dz), w = 1 - sm01(0.6, 2.9, d); if (w > path_[j * SN + i]) path_[j * SN + i] = w; } }
log('trails rasterised');
for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) { const x = tx(i), z = tx(j), o = (j * SN + i) * 3, h = g.hm(x, z), rock = g.rockAt(x, z), wl = g.waterAt(x, z);
  let dirt = 0; if (wl !== null) dirt = 1 - sm01(0.15, 1.2, h - wl); // shore
  dirt = Math.max(dirt, 0.45 * sm01(0.8, 0.9, vn(x * 0.05 + 40, z * 0.05 + 7))); // bare patches
  splat[o] = Math.round(255 * path_[j * SN + i]); splat[o + 1] = Math.round(255 * rock); splat[o + 2] = Math.round(255 * dirt * (1 - rock)); }
log('splat done');
const k2 = SN / GN;
for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = -EXT + (i + 0.5) * (2 * EXT / GN), z = -EXT + (j + 0.5) * (2 * EXT / GN), si = Math.min(SN - 1, Math.floor((i + 0.5) * k2)), sj = Math.min(SN - 1, Math.floor((j + 0.5) * k2)), so = (sj * SN + si) * 3;
  const h = g.hm(x, z), wl = g.waterAt(x, z), pw = splat[so] / 255, rw = splat[so + 1] / 255, dw = splat[so + 2] / 255; let d = 1;
  let pw2 = pw; for (const [ox, oz] of [[8, 0], [-8, 0], [0, 8], [0, -8], [16, 0], [-16, 0], [0, 16], [0, -16]]) { const ii = Math.min(SN - 1, Math.max(0, si + ox)), jj = Math.min(SN - 1, Math.max(0, sj + oz)); pw2 = Math.max(pw2, splat[(jj * SN + ii) * 3] / 255 * (Math.abs(ox + oz) > 8 ? 0.6 : 0.9)); } d *= 1 - sm01(0.0, 0.5, pw2); d *= 1 - sm01(0.25, 0.6, rw); d *= 1 - 0.6 * dw; if (wl !== null) d *= sm01(wl + 0.1, wl + 0.7, h);
  const [db] = polyDist(x, z, g.BOUND, true), ins = inPoly(x, z, g.BOUND); d *= ins ? 1 : 1 - sm01(0, 30, db);
  const zn = g.zoneOf(x, z); d *= zn === 4 ? 0.5 : zn === 3 ? 0.4 : 1; if (g.onBridgeDeck(x, z, 1.5)) d = 0; if (Math.hypot(x - g.BRIDGE.x, z - g.BRIDGE.z) < 0) d = 0;
  d *= 0.78 + 0.22 * vn(x * 0.06 + 11, z * 0.06 + 3); grass[j * GN + i] = Math.round(255 * Math.min(1, Math.max(0, d))); }
log('grass mask done');
fs.writeFileSync(path.join(OUT, 'splat.u8'), splat); fs.writeFileSync(path.join(OUT, 'grass.u8'), grass);

const pl = await placeAll(g); log(`placements ${pl.items.length}, extra colliders ${pl.cols.length}`);
const wg = g.waterGeometry(); log(`water: ${wg.pos.length / 3} verts`);
const json = { mountains: mountainGeometry(), ext: EXT, ng: NG, sp: SP, tile: TILE, ntile: NTILE, waterY: WATER_Y, splatN: SN, grassN: GN, items: pl.items, cols: pl.cols, water: wg, bridge: g.BRIDGE, grove: g.GROVE, groveY: g.GROVE_Y, lake: g.LAKE,
  river: { w: g.RIVER_W, centre: g.main.filter((_, i) => i % 4 === 0), wl0: g.WL(0), wl1: g.WL(1) } };
fs.writeFileSync(path.join(OUT, 'dump.json'), JSON.stringify(json)); log('written ' + OUT);
