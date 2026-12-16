// Grass: the game grove's curved tapered blades in Voronoi clumps (Ghost of Tsushima), 3 LODs, streamed in 16 m chunks around a point ahead of the player.
// WHERE grass grows comes from the baked grass-density mask (map/grassmask.png, painted in Blender): density(x,z) in 0..1, 0 on paths, rock and water.
import * as B from '@babylonjs/core';
import { lin } from './materials.js';

const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hsh = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
const CH = 16, BLADES_M2 = 44, CAP_FULL = Math.round(CH * CH * BLADES_M2), GLOD = [[4, 12], [2, 26], [1, 1e9]], CL = 0.55;

function bladeData(N) { const w = 0.03, h = 0.15, pos = [], nor = [], col = [], idx = [];
  const dark = lin(0x4a5622), mid = lin(0x8f9a3e), tip = lin(0xdccb6c), mix = (a, b, t) => [a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t];
  for (let i = 0; i <= N; i++) { const t = i / N, y = h * t * (1 - 0.1 * t * t), z = 0.32 * h * t * t, dy = h * (1 - 0.3 * t * t), dz = 0.64 * h * t, l = Math.hypot(dy, dz);
    const half = i === N ? 0 : w * Math.pow(1 - t, 0.75) * (1 + 0.25 * Math.sin(t * Math.PI)), c = t < 0.5 ? mix(dark, mid, t * 2) : mix(mid, tip, (t - 0.5) * 2);
    const ny = 0.75 + 0.25 * (-dz / l), nz = 0.25 * (dy / l); for (const x of (i === N ? [0] : [-half, half])) { pos.push(x, y, z); nor.push(0, ny, nz); col.push(c[0], c[1], c[2], 1); } }
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const a = (N - 1) * 2; idx.push(a, a + 1, a + 2);
  const vd = new B.VertexData(); vd.positions = pos; vd.normals = nor; vd.colors = col; vd.indices = idx; return vd; }
function seedData() { const pos = [], col = [], stalk = lin(0x9a9050), head = lin(0xe2cf92), H = 0.42, w = 0.006;
  for (const [y, z, x, c] of [[0, 0, w, stalk], [H * 0.5, 0.03, w * 0.8, stalk], [H * 0.82, 0.08, w * 0.6, stalk]]) { pos.push(-x, y, z, x, y, z); col.push(c.r, c.g, c.b, 1, c.r, c.g, c.b, 1); }
  pos.push(-0.016, H * 0.88, 0.09, 0.016, H * 0.88, 0.09, 0, H * 1.05, 0.11); for (let i = 0; i < 3; i++) col.push(head.r, head.g, head.b, 1);
  const vd = new B.VertexData(); vd.positions = pos; vd.normals = Array(pos.length / 3).fill(0).flatMap(() => [0, 1, 0]); vd.colors = col; vd.indices = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6, 6, 7, 8]; return vd; }

/** ctx: { density(x,z) 0..1, meshH(x,z) height of the drawn ground, tall(x,z) height multiplier }; st: shared state {camPos, aheadPos, gfx} */
export function createGrass(scene, mat, ctx, st) {
  const lodVD = GLOD.map(([n]) => bladeData(n)), seedVD = seedData(), live = new Map(); let CAP = 0, building = [], warm = null;
  const _m = new B.Matrix(), _q = new B.Quaternion(), _p = new B.Vector3(), _s = new B.Vector3();
  function dropChunk(c) { for (const m of c.meshes) m.dispose(false, false); c.meshes = []; }
  function newPool() { for (const c of live.values()) dropChunk(c); live.clear(); building = []; CAP = Math.round(CAP_FULL * st.gfx.grass); }
  function buildChunk(c, deadline = Infinity) {
    if (!c.st) { const x0 = c.cx * CH, z0 = c.cz * CH, r = mulberry32(Math.imul(c.cx + 5000, 73856093) ^ Math.imul(c.cz + 5000, 19349663));
      c.st = { r, B_: new Float32Array(CAP * 16), C_: new Float32Array(CAP * 4), S_: new Float32Array(Math.ceil(CAP * 0.02) * 16), SC_: new Float32Array(Math.ceil(CAP * 0.02) * 4), nb: 0, ns: 0, x0, z0, lo: 1e9, hi: -1e9, i: 0 }; }
    let { r, B_, C_, S_, SC_, nb, ns, x0, z0, lo, hi, i } = c.st;
    for (; i < CAP; i++) { if ((i & 255) === 0 && performance.now() > deadline) { Object.assign(c.st, { nb, ns, lo, hi, i }); return false; }
      const px = x0 + r() * CH, pz = z0 + r() * CH, rr = r(), ra = r(), rb = r(), rc = r(), rd = r(), de = r();
      if (de > ctx.density(px, pz)) continue; const y = ctx.meshH(px, pz);
      const gi = Math.floor(px / CL), gj = Math.floor(pz / CL); let bi = 0, bj = 0, bcx = 0, bcz = 0, bd = 1e9;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = gi + a, jj = gj + b, cx = (ii + hsh(ii, jj, 1)) * CL, cz = (jj + hsh(ii, jj, 2)) * CL, d = (px - cx) ** 2 + (pz - cz) ** 2; if (d < bd) { bd = d; bi = ii; bj = jj; bcx = cx; bcz = cz; } }
      const ch = (0.75 + hsh(bi, bj, 3) * 0.8) * ctx.tall(px, pz), lean = 0.1 + hsh(bi, bj, 4) * 0.3, f = Math.min(1, Math.sqrt(bd) / (CL * 0.7));
      const col = hsl(0.17 + (hsh(bi, bj, 5) - 0.5) * 0.07, 0.46 + hsh(bi, bj, 6) * 0.12, 0.45 + hsh(bi, bj, 7) * 0.13), k = 1.4 * (1 + (rr - 0.5) * 0.13);
      B.Quaternion.RotationYawPitchRollToRef(Math.atan2(px - bcx, pz - bcz) + (ra - 0.5) * 0.8, -lean * f, (rb - 0.5) * 0.2, _q);
      _s.set(0.7 + rc * 0.5, ch * (1.15 - 0.4 * f) * (0.7 + rd * 0.5), 1); _p.set(px, y - 0.02, pz); B.Matrix.ComposeToRef(_s, _q, _p, _m); _m.copyToArray(B_, nb * 16);
      C_[nb * 4] = col[0] * k; C_[nb * 4 + 1] = col[1] * k; C_[nb * 4 + 2] = col[2] * k; C_[nb * 4 + 3] = 1; nb++; lo = Math.min(lo, y); hi = Math.max(hi, y + 0.6);
      if (ra < 0.006 && ns * 16 < S_.length) { B.Quaternion.RotationYawPitchRollToRef(rc * 6.28, (rb - 0.5) * 0.3, (rd - 0.5) * 0.3, _q); _s.setAll(0.8 + rr * 0.5); B.Matrix.ComposeToRef(_s, _q, _p, _m); _m.copyToArray(S_, ns * 16); SC_.set([col[0] * k * 0.95, col[1] * k * 0.95, col[2] * k * 0.95, 1], ns * 4); ns++; } }
    c.st = null; c.n = nb; c.ns = ns; c.meshes = []; c.lods = []; c.seeds = null; c.lod = -1; c.shown = -1;
    if (nb) { c.mb = B_.slice(0, nb * 16); c.cb = C_.slice(0, nb * 4); c.bb = new B.BoundingInfo(new B.Vector3(x0 - 0.5, lo - 0.1, z0 - 0.5), new B.Vector3(x0 + CH + 0.5, hi + 0.2, z0 + CH + 0.5)); c.lods = [null, null, null]; }
    if (ns) { const m = new B.Mesh('gseed', scene); seedVD.applyToMesh(m); m.material = mat; m.receiveShadows = true; m.isPickable = false; m.thinInstanceSetBuffer('matrix', S_.slice(0, ns * 16), 16, true); m.thinInstanceSetBuffer('color', SC_.slice(0, ns * 4), 4, true);
      m.setBoundingInfo(new B.BoundingInfo(new B.Vector3(x0, lo - 0.1, z0), new B.Vector3(x0 + CH, hi + 0.5, z0 + CH))); m.doNotSyncBoundingInfo = true; m.freezeWorldMatrix(); m.parent = st.root; c.seeds = m; c.meshes.push(m); }
    c.built = true; return true; }
  // each chunk needs its own geometry (thin-instance buffers live on the geometry)
  function lodMesh(c, l) { if (c.lods[l]) return c.lods[l]; const m = new B.Mesh('gchunk', scene); lodVD[l].applyToMesh(m); m.material = mat; m.receiveShadows = true; m.isPickable = false;
    m.thinInstanceSetBuffer('matrix', c.mb, 16, true); m.thinInstanceSetBuffer('color', c.cb, 4, true); m.setBoundingInfo(c.bb); m.doNotSyncBoundingInfo = true; m.freezeWorldMatrix(); m.parent = st.root; c.lods[l] = m; c.meshes.push(m); return m; }
  function update(budget) {
    const px0 = st.camPos.x, pz0 = st.camPos.z, R = st.gfx.grassR, want = (R + CH * 0.72) ** 2, keep = (R + CH * 0.72 + 12) ** 2, ax = st.aheadPos.x, az = st.aheadPos.z;
    const cdA = c => ((c.cx + 0.5) * CH - ax) ** 2 + ((c.cz + 0.5) * CH - az) ** 2, cdP = c => Math.hypot((c.cx + 0.5) * CH - px0, (c.cz + 0.5) * CH - pz0);
    for (const [key, c] of live) if (cdA(c) > keep && cdP(c) ** 2 > keep) { dropChunk(c); live.delete(key); }
    const need = []; for (let cz = Math.floor((az - R - CH) / CH); cz <= Math.floor((az + R + CH) / CH); cz++) for (let cx = Math.floor((ax - R - CH) / CH); cx <= Math.floor((ax + R + CH) / CH); cx++) { const key = cx + ',' + cz; if (live.has(key)) continue;
      const d2 = ((cx + 0.5) * CH - ax) ** 2 + ((cz + 0.5) * CH - az) ** 2; if (d2 <= want) need.push([((cx + 0.5) * CH - px0) ** 2 + ((cz + 0.5) * CH - pz0) ** 2, cx, cz, key]); }
    need.sort((a, b) => a[0] - b[0]); const deadline = budget > 1e8 ? Infinity : performance.now() + 3;
    for (const c of building) if (!c.built && live.has(c.cx + ',' + c.cz)) { if (performance.now() > deadline) break; buildChunk(c, deadline); }
    building = building.filter(c => !c.built && live.has(c.cx + ',' + c.cz));
    for (const [, cx, cz, key] of need) { if (performance.now() > deadline || (deadline < Infinity && building.length > 3)) break; const c = { cx, cz, meshes: [], built: false }; live.set(key, c); if (!buildChunk(c, deadline)) building.push(c); }
    for (const c of live.values()) { if (!c.built || !c.n) continue; const dx = Math.max(0, Math.abs(px0 - (c.cx + 0.5) * CH) - CH / 2), dz = Math.max(0, Math.abs(pz0 - (c.cz + 0.5) * CH) - CH / 2), d = Math.hypot(dx, dz);
      const l = GLOD.findIndex(([, max]) => d < max), f = d < R * 0.35 ? 1 : 1 - 0.75 * Math.min(1, (d - R * 0.35) / (R * 0.65)), n = Math.max(1, Math.round(c.n * f));
      if (l !== c.lod) { const nm = lodMesh(c, l); nm.setEnabled(true); if (c.lod >= 0) c.lods[c.lod].setEnabled(false); c.lod = l; c.shown = -1; } // new LOD mesh is enabled before the old one goes: no blank frame
      if (n !== c.shown) { c.shown = n; c.lods[l].thinInstanceCount = n; } if (c.seeds) c.seeds.setEnabled(d < 30); } }
  { const m = new B.Mesh('grassWarm', scene); lodVD[2].applyToMesh(m); m.material = mat; m.thinInstanceSetBuffer('matrix', new Float32Array(B.Matrix.Identity().asArray()), 16, true); m.thinInstanceSetBuffer('color', new Float32Array([1, 1, 1, 1]), 4, true);
    warm = m; mat.forceCompilation(m, () => { m.dispose(); warm = null; }, { useInstances: true }); }
  return { update, newPool, count: () => live.size, cap: () => CAP, dispose() { for (const c of live.values()) dropChunk(c); live.clear(); } };
}
