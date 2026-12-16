// Trees, rocks, logs, shrubs and landmarks: thin instances of the pack GLBs, placed from placements.json (exported from the Blender instances).
// Per model: LOD0 = the model, LOD1 = a cheap impostor (trunk + crown blob / cone) out to the fog. Per-frame CPU culling, caster-only buffers for the shadow pass.
// Also the colliders (colliders.json): circles with an 8 m hash, same API as before.
import * as B from '@babylonjs/core';
import { loadModel } from './data.js';
import { lin } from './materials.js';

const kindOf = p => /Tree|Willow/.test(p) ? 'tree' : /Rock/.test(p) ? 'rock' : /WoodLog/.test(p) ? 'log' : /Plant|Grass|Bush/.test(p) ? 'shrub' : 'prop';
const RM = { tree: 1, rock: 1, log: 0.55, shrub: 0.5, prop: 1 }; // range multipliers
const BOOST = { tree: 1.9, rock: 1.7, log: 1.5, shrub: 2.1, prop: 1 }; // pack colours are dark: toon boost
const CELLC = 8, ck = (i, j) => i * 4099 + j;

export async function createInstances(scene, { placements, colliders, pbr, shadow, root, st, opts }) {
  const mats = new Map(), casters = [], models = [], all = [];
  const matFor = (part, kind, crown, h, imp = false) => { const key = `${part.name}|${kind}|${crown}|${imp}`; if (mats.has(key)) return mats.get(key);
    const c = part.color.clone(), b = crown || kind !== 'tree' ? BOOST[kind] : 1.4; c.r = Math.min(1, c.r * b); c.g = Math.min(1, c.g * b); c.b = Math.min(1, c.b * b);
    if (kind === 'rock') { c.r = Math.min(1, c.r * 1.12); c.g *= 0.92; c.b *= 0.72; } // the pack's grey-blue stones pulled into the warm palette
    const m = pbr('i_' + key, { albedoColor: c, tex: part.tex, wrap: 0.9, rough: 0.9, translucent: crown && kind === 'tree' && !imp ? 0.35 : 0, glow: crown && kind === 'tree' ? (imp ? 0.25 : 1.1) : 0, sway: crown && kind === 'tree' ? 3 : null, swayAmp: 0.12 });
    mats.set(key, m); return m; };
  const host = (name, vd, mat, cast) => { const m = new B.Mesh(name, scene); vd.applyToMesh(m); m.material = mat; m.receiveShadows = true; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.parent = root; m.setEnabled(false); all.push(m); if (cast && shadow) { shadow.addShadowCaster(m); casters.push(m); } return m; };
  function impostor(mod) { // trunk + crown blob from the model's own part bounds
    const wood = mod.parts.filter(p => /wood/i.test(p.name)), crown = mod.parts.filter(p => !/wood/i.test(p.name)), bb = ps => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of ps) { const a = p.vd.positions; for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], a[i + k]); mx[k] = Math.max(mx[k], a[i + k]); } } return [mn, mx]; }, out = [];
    if (wood.length) { const [mn, mx] = bb(wood), r = Math.max(0.05, Math.min(mx[0] - mn[0], mx[2] - mn[2]) * 0.4), vd = B.VertexData.CreateCylinder({ height: mx[1] - mn[1], diameter: r * 2, tessellation: 5 }); vd.transform(B.Matrix.Translation((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2)); out.push({ vd, part: wood[0], crown: false }); }
    if (crown.length) { const [mn, mx] = bb(crown), pine = /Pine/.test(mod.path), w = Math.max(mx[0] - mn[0], mx[2] - mn[2]), hh = mx[1] - mn[1];
      const vd = pine ? B.VertexData.CreateCylinder({ height: hh, diameterTop: 0, diameterBottom: w, tessellation: 7 }) : B.VertexData.CreateSphere({ segments: 5, diameterX: mx[0] - mn[0], diameterY: hh, diameterZ: mx[2] - mn[2] });
      vd.transform(B.Matrix.Translation((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2)); out.push({ vd, part: crown[0], crown: true }); }
    return out; }
  // ---- load models + build instance tables
  const inst = { x: [], y: [], z: [], k: [], r: [], cy: [], nc: [], m: [] }; let NI = 0; const SD = opts.sunDir, SUNHN = Math.hypot(SD.x, SD.z) || 1, SUNHX = SD.x / SUNHN, SUNHZ = SD.z / SUNHN, TANEL = Math.max(0.02, SD.y / SUNHN), G = opts.grove;
  const shadesGrove = (x, z, h) => { if (!opts.groveClear || opts.groveSun === false) return false; const rx = x - G.x, rz = z - G.z, u = rx * SUNHX + rz * SUNHZ, v = rx * SUNHZ - rz * SUNHX, R = G.r + 6; return u > -R && u - h / TANEL < R && Math.abs(v) < R + 4; };
  const canopy = [];
  for (const [path, arr] of Object.entries(placements.models)) {
    const mod = await loadModel(scene, path); mod.path = path; const kind = kindOf(path), k = models.length, cast = kind !== 'shrub', ext = Math.max(mod.max.x - mod.min.x, mod.max.y - mod.min.y, mod.max.z - mod.min.z), mh = mod.max.y;
    const lod0 = mod.parts.map((p, i) => host(`m_${path}_${i}`, p.vd, matFor(p, kind, !/wood/i.test(p.name), mh), cast));
    const lod1 = kind === 'tree' ? impostor(mod).map((o, i) => host(`i_${path}_${i}`, o.vd, matFor(o.part, kind, o.crown, mh, true), true)) : [];
    const M = { path, kind, k, rm: RM[kind], cast, lod: [lod0, lod1], bufs: [new Float32Array(arr.length * 16), new Float32Array(arr.length * 16)], n: arr.length, h: mh }; models.push(M);
    for (const t of arr) { const [x, y, z, qx, qy, qz, qw, sx, sy, sz] = t, mtx = B.Matrix.Compose(new B.Vector3(sx, sy, sz), new B.Quaternion(qx, qy, qz, qw), new B.Vector3(x, y, z)).toArray(), sm = Math.max(sx, sy, sz);
      inst.x.push(x); inst.y.push(y); inst.z.push(z); inst.k.push(k); inst.r.push(0.55 * ext * sm); inst.cy.push((mod.min.y + mod.max.y) * 0.5 * sy); inst.nc.push(cast && shadesGrove(x, z, mh * sy) ? 1 : 0); inst.m.push(Float32Array.from(mtx)); NI++;
      if (kind === 'tree' && mh * sy > 3) canopy.push([x, z, mh * sy * 0.3]); }
    lod0.forEach(m => m.thinInstanceSetBuffer('matrix', M.bufs[0], 16, false)); lod1.forEach(m => m.thinInstanceSetBuffer('matrix', M.bufs[1], 16, false)); }
  // ---- colliders
  const colList = colliders.circles.map(([x, z, r]) => ({ x, z, r })), colGrid = new Map(); for (const c of colList) { const k = ck(Math.floor(c.x / CELLC), Math.floor(c.z / CELLC)); (colGrid.get(k) || colGrid.set(k, []).get(k)).push(c); }
  const collidersNear = (x, z, r = 0) => { const out = [], m = Math.ceil((r + 4) / CELLC), cx = Math.floor(x / CELLC), cz = Math.floor(z / CELLC);
    for (let i = cx - m; i <= cx + m; i++) for (let j = cz - m; j <= cz + m; j++) { const l = colGrid.get(ck(i, j)); if (l) for (const c of l) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + r) ** 2) out.push(c); } return out; };
  // ---- per-frame bucketing (same scheme as before: camera buckets, or caster-only buckets for the shadow pass)
  const cnt = models.map(() => [0, 0]); let stats = { l0: 0, l1: 0 };
  const push = (M, l, n) => { for (const m of M.lod[l]) { m.setEnabled(n > 0); if (n > 0) { m.thinInstanceCount = n; const vb = m._userThinInstanceBuffersStorage?.vertexBuffers?.matrix; if (vb?.updateDirectly) vb.updateDirectly(M.bufs[l].subarray(0, n * 16), 0); else m.thinInstanceBufferUpdated('matrix'); } } };
  function bucket(shadowMode, c) { // c: { camPos, ahead, frustum, gfx, fogEnd, shadow: {cx,cz,SUNH,PERP,S} }
    for (const a of cnt) a[0] = a[1] = 0; const px = c.camPos.x, pz = c.camPos.z, S = c.gfx.shS, fogC = c.fogEnd + 12, N2 = [], C2 = [];
    for (const M of models) { N2[M.k] = (c.gfx.mid * M.rm) ** 2; C2[M.k] = M.lod[1].length ? fogC ** 2 : (c.gfx.mid * M.rm * (M.kind === 'tree' ? 1.15 : 1.15)) ** 2; }
    outer: for (let i = 0; i < NI; i++) { const k = inst.k[i], M = models[k], dx = inst.x[i] - px, dz = inst.z[i] - pz, d2 = dx * dx + dz * dz; let l;
      if (shadowMode) { if (!M.cast || inst.nc[i]) continue; const sh = c.shadow, ox = inst.x[i] - sh.cx, oz = inst.z[i] - sh.cz, u = ox * sh.SUNH.x + oz * sh.SUNH.z, v = ox * sh.PERP.x + oz * sh.PERP.z; if (Math.abs(v) > S + 4 || u < -S - 4 || u > S + 75) continue; l = d2 < N2[k] ? 0 : 1; }
      else { if (d2 > C2[k]) continue; const r = inst.r[i], cy = inst.y[i] + inst.cy[i]; for (let p = 0; p < 6; p++) { const pl = c.frustum[p]; if (pl.normal.x * inst.x[i] + pl.normal.y * cy + pl.normal.z * inst.z[i] + pl.d < -r) continue outer; }
        const ex = inst.x[i] - c.ahead.x, ez = inst.z[i] - c.ahead.z, da = Math.min(d2, ex * ex + ez * ez); l = da < N2[k] ? 0 : 1; }
      if (l === 1 && !M.lod[1].length) { if (d2 < C2[k]) l = 0; else continue; } const n = cnt[k][l]; if (n >= M.n) continue; M.bufs[l].set(inst.m[i], n * 16); cnt[k][l] = n + 1; }
    stats = { l0: 0, l1: 0 }; for (const M of models) for (let l = 0; l < 2; l++) { if (M.lod[l].length) push(M, l, cnt[M.k][l]); if (M.kind === 'tree') stats['l' + l] += cnt[M.k][l]; } }
  return { models, casters, all, colList, collidersNear, bucket, canopy, count: NI, stats: () => ({ ...stats }), occluders: () => all,
    dispose() { all.forEach(m => m.dispose()); } };
}
