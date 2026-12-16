// Vegetation / rock / log placement (round 2, owner feedback): clumps with clearings (~30% open meadow), colour clusters (orange groves beside green, pines, bare trees),
// scale 0.7-1.3, no orchard rows; irregular belts of dark forest along the edges; rocks on the far lake bank. Returns plain records; the bake makes them linked instances.
// {t:'tree'|'rock'|'shrub'|'log'|'landmark', kind, x, z, y, yaw, h|sx,sy,sz, col}
import { mulberry32, vn, sm01, inPoly, polyDist, EXT } from './generator.mjs';
import * as W from '../../truffles/world.js';

export async function placeAll(g, { density = 1 } = {}) {
  const { hm, rockAt, zoneOf, underWater, trailAt, onBridgeDeck, GROVE, BOUND, LAKE, ZS, CLIFF_SEG, riverSF, rhw } = g, HALF = 250, rng = mulberry32(777), out = [], cols = [];
  const lm = id => W.LANDMARKS.find(l => l.id === id).at, windmill = lm('windmill'), hollow = lm('hollowTree'), bridgeAt = W.ZONES[1].unlock.at;
  const near = (x, z, pts, d, closed = false) => polyDist(x, z, pts, closed)[0] < d, lakeD = (x, z) => polyDist(x, z, LAKE, true)[0];
  const free = (x, z) => !(Math.hypot(x - GROVE.x, z - GROVE.z) < GROVE.r + 8) && Math.hypot(x - windmill[0], z - windmill[1]) > 14 && Math.hypot(x - hollow[0], z - hollow[1]) > 16 && Math.hypot(x - bridgeAt[0], z - bridgeAt[1]) > 12 && trailAt(x, z) < 0.25;
  function put(rec, force = false) { const { x, z } = rec; if (!force && (onBridgeDeck(x, z, 0.5) || trailAt(x, z) > 0.3)) return; if (underWater(x, z, 0.3) && rec.kind !== 'pebble') return; if (onBridgeDeck(x, z, 0.5)) return;
    rec.y = hm(x, z) + (rec.yOff ?? -0.15); rec.yaw = rec.yaw ?? rng() * 6.28; out.push(rec); }
  const tree = (kind, x, z, h, o = {}) => { const trunk = Math.max(0.25, h * (kind === 'pine' ? 0.03 : 0.036)); put({ t: 'tree', kind, x, z, h, col: trunk, ...o }, o.force); };
  const rockRec = (x, z, s, sy, sz, yOff, o = {}) => { const m = Math.max(s, sz); put({ t: 'rock', kind: rng() < 0.5 ? 'rockA' : 'rockB', x, z, sx: s, sy, sz, yOff, col: 0.85 * m >= 0.45 ? 0.85 * m : 0, ...o }, o.force); };
  const clump = (x, z) => vn(x * 0.017 + 5, z * 0.017) * 0.6 + vn(x * 0.043, z * 0.043 + 3) * 0.4;           // forest where high, clearings where low (~30% open)
  const colour = (x, z) => vn(x * 0.021 + 90, z * 0.021 + 11);                                                // colour cluster
  const scaleV = () => 0.7 + 0.6 * rng();
  const ZD = [0.9, 0.95, 0.8, 1.0, 0.9], cell = 4.2;
  function pickKind(zn, x, z) { const c = colour(x, z), r = rng();
    if (zn === 3) return r < 0.06 ? 'dead' : 'dark'; if (zn === 4) return r < 0.1 ? 'dead' : r < 0.85 ? 'pine' : 'green';
    if (r < 0.06) return 'dead'; if (r < 0.2) return 'pine'; if (zn === 2) return r < 0.7 ? 'willow' : c < 0.45 ? 'oak' : 'green';
    return c < 0.44 ? 'oak' : c < 0.7 ? 'green' : (r < 0.55 ? 'green' : 'oak'); }
  const baseH = k => (k === 'pine' ? 8.2 : k === 'dead' ? 5.8 : 6.0) + rng() * 1.2;
  for (let z = -HALF - 60; z < HALF + 60; z += cell) for (let x = -HALF - 60; x < HALF + 60; x += cell) { const px = x + rng() * cell, pz = z + rng() * cell; if (Math.abs(px) > EXT - 8 || Math.abs(pz) > EXT - 8) continue;
    const ins = inPoly(px, pz, BOUND), [dd, seg] = polyDist(px, pz, BOUND, true), db = ins ? dd : -dd, cn = clump(px, pz);
    if (db < 26 && db > -70) { if (rng() < 0.8 * density * sm01(0.36, 0.5, cn) && !(CLIFF_SEG.has(seg) && db < 5) && rockAt(px, pz) < 0.5 && !inPoly(px, pz, LAKE) && lakeD(px, pz) > 4) { const k = CLIFF_SEG.has(seg) ? (rng() < 0.7 ? 'pine' : 'dark') : (rng() < 0.5 ? 'dark' : 'pine'); tree(k, px, pz, baseH(k) * 1.15 * scaleV()); } continue; }
    if (!ins || !free(px, pz) || near(px, pz, g.main, 12) || inPoly(px, pz, LAKE) || rockAt(px, pz) > 0.3) continue;
    const zn = zoneOf(px, pz); let p = sm01(0.45, 0.58, cn) * ZD[zn] * density; if (zn === 2 && riverSF(px, pz)[0] < 30) p *= 1.2; if (rng() > p) continue;
    const k = pickKind(zn, px, pz); tree(k, px, pz, baseH(k) * scaleV()); }
  put({ t: 'landmark', kind: 'hollowTree', x: hollow[0], z: hollow[1], h: 17, col: 2.4, yOff: -0.2 }, true);
  put({ t: 'landmark', kind: 'windmill', x: windmill[0], z: windmill[1], h: 14, col: 3.4, yOff: -0.3, yaw: 0.5 }, true);
  for (let z = -HALF; z < HALF; z += 3.2) for (let x = -HALF; x < HALF; x += 3.2) { const px = x + rng() * 3.2, pz = z + rng() * 3.2; if (!inPoly(px, pz, ZS[2].shape) || rng() > 0.4 * sm01(0.4, 0.55, clump(px + 40, pz)) || rockAt(px, pz) > 0.3 || !free(px, pz)) continue; put({ t: 'shrub', kind: 'fern', x: px, z: pz, h: 0.9 + rng() * 0.6, col: 0 }); }
  for (let z = -HALF; z < HALF; z += 2.6) for (let x = -HALF; x < HALF; x += 2.6) { const px = x + rng() * 2.6, pz = z + rng() * 2.6; if (!inPoly(px, pz, BOUND)) continue; const [rd, rs] = riverSF(px, pz); if (rd < rhw(rs) + 0.3 || rd > rhw(rs) + 6 || rng() > 0.5 * (zoneOf(px, pz) === 2 ? 1 : 0.35)) continue; put({ t: 'shrub', kind: 'reed', x: px, z: pz, h: 1.0 + rng() * 0.7, col: 0 }); }
  // rocks: scree at the cliff foot, boulders in the pines, scattered; big rocks on the terraced far lake bank
  for (let z = -HALF - 60; z < HALF + 60; z += 13) for (let x = -HALF - 60; x < HALF + 60; x += 13) { const px = x + rng() * 13, pz = z + rng() * 13, ins = inPoly(px, pz, BOUND), [dd, seg] = polyDist(px, pz, BOUND, true), db = ins ? dd : -dd; if (Math.abs(px) > EXT - 8 || Math.abs(pz) > EXT - 8 || inPoly(px, pz, LAKE)) continue;
    if (CLIFF_SEG.has(seg) && db > 6 && db < 22 && rng() < 0.3) { const s = 1.2 + rng() * 1.4; rockRec(px, pz, s * (0.8 + rng() * 0.5), s * (0.6 + rng() * 0.4), s * (0.8 + rng() * 0.5), -0.25); }
    else if (CLIFF_SEG.has(seg) && db < 6) continue;
    else if (ins && zoneOf(px, pz) === 4 && rng() < 0.45 && free(px, pz)) { const s = 0.8 + rng() * 2.2; rockRec(px, pz, s * 1.2, s, s, -0.2); }
    else if (ins && rng() < 0.08 && free(px, pz) && rockAt(px, pz) < 0.5) { const s = 0.5 + rng() * 1.1; rockRec(px, pz, s * 1.2, s, s, -0.2); } }
  for (let z = -HALF - 40; z < HALF + 40; z += 4.5) for (let x = -HALF - 40; x < HALF + 40; x += 4.5) { const px = x + rng() * 4.5, pz = z + rng() * 4.5, dl = inPoly(px, pz, LAKE) ? -1 : lakeD(px, pz); if (dl < 2 || dl > 55 || Math.abs(px) > EXT - 8 || Math.abs(pz) > EXT - 8) continue;
    const steep = g.slope(px, pz); if (steep < 0.45 || rng() > 0.3) continue; const s = 1.1 + rng() * 2.2; rockRec(px, pz, s * 1.2, s * 0.9, s, -0.3, { force: true }); }
  const nB = BOUND.length;
  for (let ei = 0; ei < nB; ei++) { if (CLIFF_SEG.has(ei)) continue; const A = BOUND[ei], Bp = BOUND[(ei + 1) % nB], len = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), tx = (Bp[0] - A[0]) / len, tz = (Bp[1] - A[1]) / len;
    let nx = -tz, nz = tx; if (!inPoly((A[0] + Bp[0]) / 2 + nx * 6, (A[1] + Bp[1]) / 2 + nz * 6, BOUND)) { nx = -nx; nz = -nz; }
    const at = (s, d) => [A[0] + tx * s + nx * d, A[1] + tz * s + nz * d], okSpot = (x, z) => !inPoly(x, z, LAKE) && lakeD(x, z) > 5 && polyDist(x, z, g.main, false)[0] > 14;
    for (let s0 = 5 + rng() * 8; s0 < len - 4; s0 += 9 + rng() * 9) { const [x, z] = at(s0, 4 + rng() * 3); if (!okSpot(x, z)) continue; const L = 3.2 + rng() * 2.2, r = 0.3 + rng() * 0.14, yaw = Math.atan2(-tz, tx) + (rng() - 0.5) * 0.7;
      put({ t: 'log', kind: 'log', x, z, sx: L, sy: r * 2, sz: r * 2, yaw, yOff: 0.0, col: 0 }, true); for (let q = -L / 2 + 0.4; q <= L / 2 - 0.3; q += 1.1) cols.push({ x: x + Math.cos(yaw) * q, z: z - Math.sin(yaw) * q, r: r + 0.15 }); }
    for (let s0 = 8 + rng() * 10; s0 < len - 6; s0 += 16 + rng() * 12) { const [cx0, cz0] = at(s0, 5 + rng() * 3); if (!okSpot(cx0, cz0)) continue; for (let k = 0, n = 4 + Math.floor(rng() * 3); k < n; k++) { const a = rng() * 6.28, rr = rng() * 2.6, sc = 0.9 + rng() * 1.3; rockRec(cx0 + Math.cos(a) * rr, cz0 + Math.sin(a) * rr, sc * 1.2, sc * 0.9, sc, -0.2, { force: true }); } } }
  const mn = g.main; for (let d = 0; d < mn.length - 2; d += 5) { const p = mn[d], q = mn[d + 1], tl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tgx = (q[0] - p[0]) / tl, tgz = (q[1] - p[1]) / tl, w = rhw(d / (mn.length - 1));
    for (const side of [-1, 1]) { if (rng() > 0.5) continue; const o = w + 0.8 + rng() * 3, px = p[0] - tgz * o * side, pz = p[1] + tgx * o * side; if (!free(px, pz)) continue; const s = 0.35 + rng() * 0.9; rockRec(px, pz, s * 1.3, s, s, -0.15); } }
  for (let z = -HALF; z < HALF; z += 1.9) for (let x = -HALF; x < HALF; x += 1.9) { const px = x + rng() * 1.9, pz = z + rng() * 1.9, [rd, rs] = riverSF(px, pz), zn = zoneOf(px, pz), dl = lakeD(px, pz);
    if (!((zn === 2 && rd < 16) || (dl < 8 && !inPoly(px, pz, LAKE))) || rng() > 0.4 || rockAt(px, pz) > 0.5) continue; const s = 0.1 + rng() * 0.28; put({ t: 'rock', kind: 'pebble', x: px, z: pz, sx: s * 1.3, sy: s * 0.8, sz: s, yOff: -0.1, col: 0 }); }
  return { items: out, cols };
}
