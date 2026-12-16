// The valley generator, RETIRED from the game (DESIGN §31): it only runs inside the bake (tools/map/bake_from_generator.py -> dump.mjs).
// Pure maths, no Babylon: heights, river, lake, edges, ground paint, vegetation placement. Layout comes from truffles/world.js.
// Owner update Dec 16: walls are 15-25 m (still steeper than 48 deg for the first 6.4 m+), hills are gentle, the river has one centreline
// shared by the carve and the water, and nothing grows in or under water.
import * as THREE from 'three';
import * as W from '../../truffles/world.js';

export const TILE = 62.5, NTILE = 10, EXT = TILE * NTILE / 2, CELLS = 32, NG = NTILE * CELLS + 1, SP = TILE / CELLS; // 10x10 tiles (8x8 core + a ring of backdrop), 1.953 m grid
export const WATER_Y = -1.0, SLOPE_MAX = 1.11;
export const sm01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const inPoly = (x, z, pts) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) r = !r; } return r; };
// distance to a polyline / polygon: [distance, nearest segment, fraction along the whole line]
export function polyDist(x, z, pts, closed, lens) { let d = 1e9, k = -1, tt = 0, acc = 0, tot = 0; const n = pts.length, segs = closed ? n : n - 1;
  if (!lens) { lens = []; for (let i = 0; i < segs; i++) { const a = pts[i], b = pts[(i + 1) % n]; lens.push(Math.hypot(b[0] - a[0], b[1] - a[1])); } } for (let i = 0; i < segs; i++) tot += lens[i];
  for (let i = 0; i < segs; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), s = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
    if (s < d) { d = s; k = i; tt = (acc + t * lens[i]) / tot; } acc += lens[i]; }
  return [d, k, tt]; }

export function makeGenerator() {
  const BOUND = W.BOUNDARY, LAKE = W.EDGES.find(e => e.kind === 'lake').shape, ZS = W.ZONES, RIVER_W = W.RIVER.width, PLAT = 14;
  const HILL = { c: W.HILL.centre, rx: W.HILL.rx, rz: W.HILL.rz, h: 15 }; // gentler than the old 22 m
  const GROVE = { x: W.ZONE1_GROVE[0], z: W.ZONE1_GROVE[1], r: 36 };
  const CLIFFPATH = [W.ZONES[3].unlock.from, [98, -18], [108, -36], [100, -58]];
  const CLIFF_SEG = new Set([0, 1, 2]);
  const zoneOf = (x, z) => { for (const zn of ZS) if (inPoly(x, z, zn.shape)) return zn.id; return 0; };

  // ---- the river: ONE centreline (Catmull-Rom, 1 m samples) shared by the carve and the water; water level never rises downstream and ends at lake level
  const cr = new THREE.CatmullRomCurve3(W.RIVER.path.map(([x, z]) => new THREE.Vector3(x, 0, z))), RL = cr.getLength(), NS = Math.ceil(RL);
  const main = []; for (let i = 0; i <= NS; i++) { const p = cr.getPoint(i / NS); main.push([p.x, p.z]); }
  const t0 = cr.getTangent(0), CLtail = []; for (let k = 40; k > 0; k -= 2) CLtail.push([main[0][0] - t0.x * k, main[0][1] - t0.z * k]); // 40 m past the source, through the cliff
  const CL = [...CLtail, ...main], CLlens = []; for (let i = 0; i < CL.length - 1; i++) CLlens.push(Math.hypot(CL[i + 1][0] - CL[i][0], CL[i + 1][1] - CL[i][1]));
  const TAILN = CLtail.length, CLtot = CLlens.reduce((a, b) => a + b, 0);
  const WL_SRC = -0.55, WL = s => WL_SRC + (WATER_Y - WL_SRC) * Math.min(1, Math.max(0, s));  // s: 0 source .. 1 lake
  const TAILLEN = CLlens.slice(0, TAILN).reduce((a, b) => a + b, 0);
  const riverSF = (x, z) => { const [d, , tt] = polyDist(x, z, CL, false, CLlens); return [d, Math.min(1, Math.max(0, (tt * CLtot - TAILLEN) / (CLtot - TAILLEN)))]; };
  const lakeDist = (x, z) => polyDist(x, z, LAKE, true)[0];

  function hRaw(x, z) {
    const d0 = Math.hypot(x - GROVE.x, z - GROVE.z);
    let h = 2.2 + ((vn(x * 0.010 + 3, z * 0.010) * 0.65 + vn(x * 0.03, z * 0.03 + 9) * 0.3 + vn(x * 0.09, z * 0.09) * 0.05) - 0.5) * 5 * (0.35 + 0.65 * sm01(5, 30, d0)); // gentle rolling ground
    h += (vn(x * 0.005 + 50, z * 0.005) - 0.5) * 8;
    const hr = Math.hypot((x - HILL.c[0]) / HILL.rx, (z - HILL.c[1]) / HILL.rz); if (hr < 1) h += HILL.h * 0.5 * (1 + Math.cos(Math.PI * hr));
    const [dr, s] = riverSF(x, z), wl = WL(s), wb = RIVER_W / 2, bank = wl + 0.5, bed = wl - 1.3; // river valley: bed, steep-ish banks, a floodplain that rises gently into the land
    const floor = bank + (h - bank) * sm01(wb + 1.5, wb + 34, dr); h = bed + (floor - bed) * sm01(wb - 2.5, wb + 1.5, dr);
    const z4 = ZS[3].shape, in4 = inPoly(x, z, z4); // zone 4 is a plateau (as before); a stepped ledge path climbs it
    if (in4 || Math.abs(x - 130) < 140) { let raise = in4 ? PLAT * sm01(0, 7, polyDist(x, z, z4, true)[0]) : 0;
      const [dp, , t] = polyDist(x, z, CLIFFPATH, false); if (dp < 8) { const w = 1 - sm01(2.2, 6.5, dp), q = t * 5, ramp = PLAT * (Math.floor(q) + sm01(0.3, 1, q - Math.floor(q))) / 5; raise = raise * (1 - w) + ramp * w; }
      h += raise; }
    // edges: cliffs N/NE ~22 m, wooded escarpments E/W/S ~16 m (slope > 48 deg over the first 12 m+), the lake drops into deep water; behind the wall a soft mountain backdrop
    const inside = inPoly(x, z, BOUND), [db, seg] = polyDist(x, z, BOUND, true);
    const lakeIn = inPoly(x, z, LAKE), dl = lakeDist(x, z), lakeW = lakeIn ? 1 : 1 - sm01(0, 6, dl);
    const cl = CLIFF_SEG.has(seg), nz3 = 3 * vn(x * 0.05 + 17, z * 0.05), o = inside ? Math.max(0, nz3 - db) : db + nz3;
    if (o > 0) { const Hc = cl ? 22 : 16, s0 = cl ? 3.5 : 3.1; let w = Hc * Math.tanh(o * s0 / Hc);
      w = w * (0.92 + 0.16 * vn(x * 0.05 + 3, z * 0.05 + 8)) + (vn(x * 0.3, z * 0.3) - 0.5) * (cl ? 1.6 : 1) * sm01(0.5, 4, o);
      if (!inside) w += (cl ? 34 : 24) * sm01(8, 85, db) * (0.75 + 0.5 * vn(x * 0.02 + 5, z * 0.02)); h += w * (1 - lakeW); }
    if (lakeIn) h = -0.7 - 7.8 * sm01(0, 5, dl); else if (dl < 6 && h > -0.7) h += (-0.7 - h) * (1 - sm01(0, 6, dl)); // beach at the water line, then a steep drop
    return h;
  }
  const GROVE_Y = hRaw(GROVE.x, GROVE.z);
  const H = (x, z) => { const h = hRaw(x, z), dg = Math.hypot(x - GROVE.x, z - GROVE.z); return dg < 62 ? h + (GROVE_Y - h) * (1 - sm01(GROVE.r, 62, dg)) : h; };

  // ---- height grid (the bake's terrain) + helpers on it (same triangle split as the rendered tiles)
  const G = new Float32Array(NG * NG); for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) G[j * NG + i] = H(-EXT + i * SP, -EXT + j * SP);
  const gAt = (i, j) => G[Math.min(NG - 1, Math.max(0, j)) * NG + Math.min(NG - 1, Math.max(0, i))];
  const hm = (x, z) => { let fx = (x + EXT) / SP, fz = (z + EXT) / SP; fx = Math.min(NG - 1.001, Math.max(0, fx)); fz = Math.min(NG - 1.001, Math.max(0, fz));
    const i = Math.floor(fx), j = Math.floor(fz); fx -= i; fz -= j; const a = G[j * NG + i], b = G[(j + 1) * NG + i], c = G[j * NG + i + 1], d = G[(j + 1) * NG + i + 1];
    return fx + fz <= 1 ? a + fx * (c - a) + fz * (b - a) : d + (1 - fx) * (b - d) + (1 - fz) * (c - d); };
  const slope = (x, z) => Math.hypot((hm(x + 1, z) - hm(x - 1, z)) / 2, (hm(x, z + 1) - hm(x, z - 1)) / 2);
  const rockAt = (x, z) => { const g = slope(x, z), ny = 1 / Math.sqrt(1 + g * g); return sm01(0.12, 0.28, 1 - ny); };

  // ---- water: level at (x,z) or null. River = within the water half-width of the centreline; lake = inside the lake polygon
  const RIVER_HW = RIVER_W / 2 + 1.2;
  const waterAt = (x, z) => { if (inPoly(x, z, LAKE) || lakeDist(x, z) < 2.5) return WATER_Y; // (the 2 m grid cannot follow the steep shore drop exactly: keep a margin)
    const [d, s] = riverSF(x, z); return d < RIVER_HW + 3 ? WL(s) : null; };
  const underWater = (x, z, margin = 0.4) => { const w = waterAt(x, z); return w !== null && hm(x, z) < w + margin; }; // in or right beside water: no vegetation there

  // ---- trails: Catmull-Rom curves sampled to polylines (the old canvas stroke); distance function + paint
  const TRAILS = [...W.TRAILS, CLIFFPATH].map(tr => { const cv = new THREE.CatmullRomCurve3(tr.map(([x, z]) => new THREE.Vector3(x, 0, z))), pts = []; for (let i = 0; i <= 160; i++) { const p = cv.getPoint(i / 160); pts.push([p.x, p.z]); } return pts; });
  const trailDist = (x, z) => { let d = 1e9; for (const t of TRAILS) { const [dd] = polyDist(x, z, t, false); if (dd < d) d = dd; } return d; };
  const trailAt = (x, z) => 1 - sm01(0.9, 2.3, trailDist(x, z));

  // ---- bridge (deck axis across the river at the zone-2 unlock point)
  const BR_AT = W.ZONES[1].unlock.at; let bu = 0, bd = 1e9; for (let i = 0; i <= 400; i++) { const p = cr.getPoint(i / 400), d = Math.hypot(p.x - BR_AT[0], p.z - BR_AT[1]); if (d < bd) { bd = d; bu = i / 400; } }
  const bc = cr.getPoint(bu), btg = cr.getTangent(bu), bs = riverSF(bc.x, bc.z)[1];
  const BRIDGE = (() => { const ax = -btg.z, az = btg.x, L = 20.4, yA = hm(bc.x + ax * 10, bc.z + az * 10), yB = hm(bc.x - ax * 10, bc.z - az * 10); // deck axis (ax,az) crosses the river
    return { x: bc.x, z: bc.z, ax, az, L, wid: 2.5, yaw: Math.atan2(-az, ax), y: Math.max(WL(bs) + 1.1, (yA + yB) / 2 + 0.05) }; })(); // yaw: rotation about +Y taking +X to (ax,az)
  const onBridgeDeck = (x, z, m = 0) => { const dx = x - BRIDGE.x, dz = z - BRIDGE.z, u = dx * BRIDGE.ax + dz * BRIDGE.az, v = -dx * BRIDGE.az + dz * BRIDGE.ax; return Math.abs(u) < BRIDGE.L / 2 + 3 + m && Math.abs(v) < 1.3 + 2.5 + m; };

  // ---- water geometry: river ribbon (follows the sampled centreline, at the profile level, buried at its edges), lake fan, waterfall strip draped down the cliff
  function earClip(P) { // triangulate a simple polygon (the lake): a fan from the centroid would cover land where the shape is concave
    const n = P.length, ix = [...Array(n).keys()], area = P.reduce((a, p, i) => a + (p[0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * p[1]), 0) / 2, sgn = area > 0 ? 1 : -1, out = [];
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inTri = (p, a, b, c) => cross(a, b, p) * sgn >= 0 && cross(b, c, p) * sgn >= 0 && cross(c, a, p) * sgn >= 0;
    let guard = 0; while (ix.length > 3 && guard++ < 1000) { let clipped = false;
      for (let k = 0; k < ix.length; k++) { const i0 = ix[(k + ix.length - 1) % ix.length], i1 = ix[k], i2 = ix[(k + 1) % ix.length], a = P[i0], b = P[i1], c = P[i2]; if (cross(a, b, c) * sgn <= 0) continue;
        if (ix.some(j => j !== i0 && j !== i1 && j !== i2 && inTri(P[j], a, b, c))) continue; out.push([i0, i1, i2]); ix.splice(k, 1); clipped = true; break; }
      if (!clipped) break; }
    out.push([ix[0], ix[1], ix[2]]); return out; }
  function waterGeometry() {
    const pos = [], idx = [], step = 3; let last = -1;
    for (let i = -TAILN; i < main.length; i += step) { const A = i < 0 ? CLtail[i + TAILN] : main[i], Bp = i < 0 ? CL[i + TAILN + 1] : main[Math.min(main.length - 1, i + 1)], tx = Bp[0] - A[0], tz = Bp[1] - A[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l, s = Math.max(0, i) / (main.length - 1);
      if (inPoly(A[0], A[1], LAKE)) break; const y = WL(s); pos.push(A[0] + nx * RIVER_HW, y, A[1] + nz * RIVER_HW, A[0] - nx * RIVER_HW, y, A[1] - nz * RIVER_HW); last++; if (last) { const k = 2 * last; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } }
    const o = pos.length / 3; LAKE.forEach(p => pos.push(p[0], WATER_Y, p[1])); for (const [a, b, c] of earClip(LAKE)) idx.push(o + a, o + b, o + c);
    const wf = main[0], wo = pos.length / 3, top = H(wf[0], wf[1] - 60) * 0.97; let n = 0; // waterfall: from the source up the cliff until the wall top
    for (let k = 0; k <= 40; k++) { const z = wf[1] - k * 1.2, y = Math.max(hm(wf[0], z), WL(0)) + 0.35; pos.push(wf[0] - 3.4, y, z, wf[0] + 3.4, y, z); if (n) { const a = wo + 2 * (n - 1); idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } n++; if (y > top && k > 4) break; }
    return { pos, idx, lakeFan: [o, LAKE.length] };
  }

  // ---- checks the bake must pass (owner: the river must sit right)
  function checkRiver() { const bad = []; for (let i = 0; i < main.length; i += 5) { const a = main[i], b = main[Math.min(main.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l, s = i / (main.length - 1), wl = WL(s); if (inPoly(a[0], a[1], LAKE) || lakeDist(a[0], a[1]) < 14) break; // the last metres run into the lake
      const bedH = hm(a[0], a[1]); if (bedH > wl - 0.5) bad.push(['bed', i, bedH, wl]);
      for (const side of [-1, 1]) { const q = [a[0] + nx * side * (RIVER_W / 2 + 3), a[1] + nz * side * (RIVER_W / 2 + 3)]; if (!inPoly(q[0], q[1], LAKE) && hm(q[0], q[1]) < wl + 0.2) bad.push(['bank', i, side, hm(q[0], q[1]), wl]); } }
    return bad; }

  return { H, hm, G, gAt, slope, rockAt, zoneOf, waterAt, underWater, trailAt, trailDist, TRAILS, BRIDGE, onBridgeDeck, waterGeometry, checkRiver, GROVE, GROVE_Y, CLIFFPATH, BOUND, LAKE, ZS, CLIFF_SEG, main, RIVER_W, RIVER_HW, WL, riverSF, HILL,
    mat: { sm01, vn, inPoly, polyDist } };
}
