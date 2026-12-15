// Zone layout sanity: the river is the border between zones, the bridge crosses from Truffle Wood into Riverside.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ZONES, RIVER, zoneAt, pointInPoly, BOUNDARY } from './world.js';

const nearestOnRiver = ([x, z]) => { let best = { d: 1e9 }; const P = RIVER.path;
  for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), px = ax + t * dx, pz = az + t * dz, d = Math.hypot(x - px, z - pz);
    if (d < best.d) { const l = Math.hypot(dx, dz); best = { d, px, pz, nx: -dz / l, nz: dx / l }; } } return best; }; // (nx,nz): normal to the river
const side = (b, k) => [b.px + b.nx * k, b.pz + b.nz * k];

test('bridge crosses from Truffle Wood (near bank) into Riverside (far bank)', () => {
  const b = nearestOnRiver(ZONES[1].unlock.at), a = side(b, 14), c = side(b, -14), za = zoneAt(a), zc = zoneAt(c);
  assert.deepEqual([za, zc].sort(), [1, 2], `bridge ends are in zones ${za} and ${zc}`);
});

test('every point 10 m off the river in zones 1/2/3 is on the side its zone claims', () => {
  const P = RIVER.path; let checked = 0;
  for (let i = 0; i < P.length - 1; i++) for (const f of [0.25, 0.5, 0.75]) { const x = P[i][0] + (P[i + 1][0] - P[i][0]) * f, z = P[i][1] + (P[i + 1][1] - P[i][1]) * f, b = nearestOnRiver([x, z]);
    for (const k of [10, -10]) { const q = side(b, k); if (!pointInPoly(q, BOUNDARY)) continue; const zn = zoneAt(q); if (zn === 0) continue; checked++;
      // the two banks of one river stretch must never be the same zone (a zone must not straddle the river)
      const other = zoneAt(side(b, -k)); if (other) assert.notEqual(zn, other, `river segment ${i} at ${f}: both banks are zone ${zn}`); } }
  assert.ok(checked > 6);
});

test('zones do not overlap', () => {
  for (let x = -250; x <= 250; x += 5) for (let z = -250; z <= 250; z += 5) { const n = ZONES.filter(zn => pointInPoly([x, z], zn.shape)).length; assert.ok(n <= 1, `(${x},${z}) is in ${n} zones`); }
});
