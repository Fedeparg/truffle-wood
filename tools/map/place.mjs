// Vegetation / rock / log placement (the old valley.js placement loops, ported). Returns plain records; the bake turns them into linked instances.
// {t:'tree'|'rock'|'shrub'|'log'|'landmark', kind, x, z, y, yaw, h|sx,sy,sz, col}   t='tree': h = target height (m); others: sx,sy,sz multipliers of a ~1.8 m rock / 1 m shrub
import { mulberry32, vn, sm01, inPoly, polyDist, EXT } from './generator.mjs';

export function placeAll(g, { density = 1 } = {}) {
  const { hm, rockAt, zoneOf, underWater, trailAt, onBridgeDeck, GROVE, BOUND, LAKE, ZS, CLIFF_SEG, RIVER_W, riverSF, ZS: _z } = g, HALF = 250, rng = mulberry32(777), out = [], cols = [];
  const LM = Object.fromEntries(Object.entries({ windmill: [30, -15], hollowTree: null }).map(([k, v]) => [k, v])); // filled from world.js below
  return import('../../truffles/world.js').then(W => {
    const lm = id => W.LANDMARKS.find(l => l.id === id).at, windmill = lm('windmill'), hollow = lm('hollowTree'), bridgeAt = W.ZONES[1].unlock.at, BR = g.BRIDGE;
    const pick = a => a[Math.floor(rng() * a.length)], near = (x, z, pts, d, closed = false) => polyDist(x, z, pts, closed)[0] < d;
    const free = (x, z) => !(Math.hypot(x - GROVE.x, z - GROVE.z) < GROVE.r + 8) && Math.hypot(x - windmill[0], z - windmill[1]) > 14 && Math.hypot(x - hollow[0], z - hollow[1]) > 16 && Math.hypot(x - bridgeAt[0], z - bridgeAt[1]) > 12 && trailAt(x, z) < 0.25;
    function put(rec, force = false) { const { x, z } = rec; if (!force && (onBridgeDeck(x, z, 0.5) || trailAt(x, z) > 0.3)) return; if (underWater(x, z, 0.3) && rec.kind !== 'pebble') return; if (onBridgeDeck(x, z, 0.5)) return;
      rec.y = hm(x, z) + (rec.yOff ?? -0.15); rec.yaw = rec.yaw ?? rng() * 6.28; out.push(rec); }
    const tree = (kind, x, z, h, o = {}) => { const trunk = Math.max(o.minCol ?? 0.25, h * (kind === 'pine' ? 0.03 : 0.036)); put({ t: 'tree', kind, x, z, h, col: trunk, ...o }, o.force); };
    const rockRec = (x, z, s, sy, sz, yOff, o = {}) => { const m = Math.max(s, sz); put({ t: 'rock', kind: rng() < 0.5 ? 'rockA' : 'rockB', x, z, sx: s, sy, sz, yOff, col: 0.85 * m >= 0.45 ? 0.85 * m : 0, ...o }, o.force); };
    const OAK = 'oak', DARK = 'dark', PINE = 'pine', ZD = [0.6, 0.75, 0.5, 0.95, 0.7], cell = 5;
    for (let z = -HALF - 60; z < HALF + 60; z += cell) for (let x = -HALF - 60; x < HALF + 60; x += cell) { const px = x + rng() * cell, pz = z + rng() * cell; if (Math.abs(px) > EXT - 8 || Math.abs(pz) > EXT - 8) continue;
      const ins = inPoly(px, pz, BOUND), [dd, seg] = polyDist(px, pz, BOUND, true), db = ins ? dd : -dd;
      if (db < 22 && db > -60) { if (rng() < 0.7 * density && !(CLIFF_SEG.has(seg) && db < 5) && rockAt(px, pz) < 0.55 && !inPoly(px, pz, LAKE)) { const k = CLIFF_SEG.has(seg) ? (rng() < 0.7 ? PINE : DARK) : (rng() < 0.55 ? DARK : PINE); tree(k, px, pz, (8 + rng() * 3) * 1.1); } continue; }
      if (!ins || !free(px, pz) || near(px, pz, g.main, RIVER_W / 2 + 4) || inPoly(px, pz, LAKE) || rockAt(px, pz) > 0.3) continue;
      const zn = zoneOf(px, pz), n = vn(px * 0.03 + 5, pz * 0.03); let p = (0.08 + 0.92 * sm01(0.3, 0.62, n)) * ZD[zn] * density; if (zn === 2 && riverSF(px, pz)[0] < 30) p *= 1.5; if (rng() > p) continue;
      const k = zn === 1 ? OAK : zn === 2 ? (rng() < 0.75 ? 'willow' : OAK) : zn === 3 ? DARK : zn === 4 ? PINE : (n > 0.55 ? DARK : n < 0.3 ? PINE : OAK);
      tree(k, px, pz, 7 + rng() * 2.5 + (k === PINE ? 3 : 0)); }
    put({ t: 'landmark', kind: 'hollowTree', x: hollow[0], z: hollow[1], h: 22, col: 3.0, yOff: -0.2 }, true);
    put({ t: 'landmark', kind: 'windmill', x: windmill[0], z: windmill[1], h: 14, col: 3.4, yOff: -0.3, yaw: 0.5 }, true);
    // ferns in the hollow
    for (let z = -HALF; z < HALF; z += 3.2) for (let x = -HALF; x < HALF; x += 3.2) { const px = x + rng() * 3.2, pz = z + rng() * 3.2; if (!inPoly(px, pz, ZS[2].shape) || rng() > 0.5 || rockAt(px, pz) > 0.3 || !free(px, pz)) continue; put({ t: 'shrub', kind: 'fern', x: px, z: pz, h: 0.9 + rng() * 0.6, col: 0 }); }
    // reed clumps along the river banks (not in the water)
    for (let z = -HALF; z < HALF; z += 2.6) for (let x = -HALF; x < HALF; x += 2.6) { const px = x + rng() * 2.6, pz = z + rng() * 2.6; if (!inPoly(px, pz, BOUND)) continue; const [rd] = riverSF(px, pz); if (rd < g.RIVER_HW + 0.3 || rd > RIVER_W / 2 + 8 || rng() > 0.55 * (zoneOf(px, pz) === 2 ? 1 : 0.35)) continue; put({ t: 'shrub', kind: 'reed', x: px, z: pz, h: 1.3 + rng() * 0.9, col: 0 }); }
    // rocks: scree at the cliff foot, boulders in the pines, scattered
    for (let z = -HALF - 60; z < HALF + 60; z += 13) for (let x = -HALF - 60; x < HALF + 60; x += 13) { const px = x + rng() * 13, pz = z + rng() * 13, ins = inPoly(px, pz, BOUND), [dd, seg] = polyDist(px, pz, BOUND, true), db = ins ? dd : -dd; if (Math.abs(px) > EXT - 8 || Math.abs(pz) > EXT - 8 || inPoly(px, pz, LAKE)) continue;
      if (CLIFF_SEG.has(seg) && db > 6 && db < 16 && rng() < 0.3) { const s = 1.2 + rng() * 1.4; rockRec(px, pz, s * (0.8 + rng() * 0.5), s * (0.6 + rng() * 0.4), s * (0.8 + rng() * 0.5), -0.25); }
      else if (CLIFF_SEG.has(seg) && db < 6) continue;
      else if (ins && zoneOf(px, pz) === 4 && rng() < 0.45 && free(px, pz)) { const s = 0.8 + rng() * 2.2; rockRec(px, pz, s * 1.2, s, s, -0.2); }
      else if (ins && rng() < 0.08 && free(px, pz) && rockAt(px, pz) < 0.5) { const s = 0.5 + rng() * 1.1; rockRec(px, pz, s * 1.2, s, s, -0.2); } }
    // world edges: trunk rows, fallen logs, boulder piles on flat ground in front of the walls
    const nB = BOUND.length;
    for (let ei = 0; ei < nB; ei++) { if (CLIFF_SEG.has(ei)) continue; const A = BOUND[ei], Bp = BOUND[(ei + 1) % nB], len = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), tx = (Bp[0] - A[0]) / len, tz = (Bp[1] - A[1]) / len;
      let nx = -tz, nz = tx; if (!inPoly((A[0] + Bp[0]) / 2 + nx * 6, (A[1] + Bp[1]) / 2 + nz * 6, BOUND)) { nx = -nx; nz = -nz; }
      const at = (s, d) => [A[0] + tx * s + nx * d, A[1] + tz * s + nz * d], okSpot = (x, z) => !inPoly(x, z, LAKE) && polyDist(x, z, LAKE, true)[0] > 5 && polyDist(x, z, g.main, false)[0] > RIVER_W / 2 + 6;
      for (const [off, step, jit] of [[1.2, 2.6, 0.5], [5.5, 2.3, 0.6], [8, 2.6, 0.6], [10.5, 3, 0.8]]) for (let s0 = rng() * step; s0 < len; s0 += step) { const [x, z] = at(s0 + (rng() - 0.5) * jit, off + (rng() - 0.5) * jit * 2); if (!okSpot(x, z) || (off > 3 && rockAt(x, z) > 0.55)) continue;
        const k = rng() < 0.55 ? DARK : PINE, h = (8 + rng() * 3) * 1.1; tree(k, x, z, h, { force: true, col: Math.max(0.8, h * 0.036) }); }
      for (let s0 = 5 + rng() * 8; s0 < len - 4; s0 += 9 + rng() * 9) { const [x, z] = at(s0, 5 + rng() * 2); if (!okSpot(x, z)) continue; const L = 3.5 + rng() * 2.5, r = 0.32 + rng() * 0.15, yaw = Math.atan2(-tz, tx) + (rng() - 0.5) * 0.7;
        put({ t: 'log', kind: 'log', x, z, sx: L, sy: r * 2, sz: r * 2, yaw, yOff: 0.0, col: 0 }, true); for (let q = -L / 2 + 0.4; q <= L / 2 - 0.3; q += 1.1) cols.push({ x: x + Math.cos(yaw) * q, z: z - Math.sin(yaw) * q, r: r + 0.15 }); }
      for (let s0 = 8 + rng() * 10; s0 < len - 6; s0 += 16 + rng() * 12) { const [cx0, cz0] = at(s0, 6 + rng() * 2); if (!okSpot(cx0, cz0)) continue; for (let k = 0, n = 4 + Math.floor(rng() * 3); k < n; k++) { const a = rng() * 6.28, rr = rng() * 2.6, sc = 0.9 + rng() * 1.3; rockRec(cx0 + Math.cos(a) * rr, cz0 + Math.sin(a) * rr, sc * 1.2, sc * 0.9, sc, -0.2, { force: true }); } } }
    // river-side rocks and pebbles
    const mn = g.main; for (let d = 0; d < mn.length - 2; d += 5) { const p = mn[d], q = mn[d + 1], tl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tgx = (q[0] - p[0]) / tl, tgz = (q[1] - p[1]) / tl;
      for (const side of [-1, 1]) { if (rng() > 0.5) continue; const o = g.RIVER_HW + 0.8 + rng() * 3, px = p[0] - tgz * o * side, pz = p[1] + tgx * o * side; if (!free(px, pz)) continue; const s = 0.35 + rng() * 0.9; rockRec(px, pz, s * 1.3, s, s, -0.15); } }
    for (let z = -HALF; z < HALF; z += 1.9) for (let x = -HALF; x < HALF; x += 1.9) { const px = x + rng() * 1.9, pz = z + rng() * 1.9, [rd] = riverSF(px, pz), zn = zoneOf(px, pz), dl = polyDist(px, pz, LAKE, true)[0];
      if (!((zn === 2 && rd < 16) || (dl < 8 && !inPoly(px, pz, LAKE))) || rng() > 0.4 || rockAt(px, pz) > 0.5) continue; const s = 0.1 + rng() * 0.28; put({ t: 'rock', kind: 'pebble', x: px, z: pz, sx: s * 1.3, sy: s * 0.8, sz: s, yOff: -0.1, col: 0 }); }
    return { items: out, cols };
  });
}
