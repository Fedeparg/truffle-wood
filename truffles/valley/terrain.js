// Terrain tiles: every tile's LOD2 mesh is loaded up front and stays (always visible, so distant mountains are always drawn); LOD1 / LOD0 are fetched in the
// background as the camera (or the point ahead of it) comes near and SWAPPED IN ONLY WHEN READY (the new mesh is enabled in the same frame the old one is
// disabled: no blank frames). Mountain-height tiles also have an invisible caster clone (shadow pass only) so cliffs shade the valley from far away.
import * as B from '@babylonjs/core';
import { fetchBuf, parseMapGlb, meshFromGlb } from './data.js';

export const CASTER_MASK = 0x20000000; // not in any camera's layerMask: drawn in the shadow map only
const LOD_AT = [115, 230]; // metres from the camera: < 115 LOD0 (1.95 m grid), < 230 LOD1 (3.9 m), else LOD2 (7.8 m)

export async function createTerrain(scene, { meta, mat, shadow, root, st }) {
  const NT = meta.ntile, T = meta.tile, EXT = meta.ext, tiles = [], casters = [];
  let inflight = 0, swaps = 0;
  const file = (i, j, l) => `terrain_${i}_${j}_lod${l}.glb`;
  const finish = (m, i, j, l) => { m.material = mat; m.receiveShadows = true; m.isPickable = false; m.parent = root; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; m.setEnabled(false); m.name = `tile_${i}_${j}_lod${l}`; return m; };
  async function loadTile(i, j, l) { return finish(meshFromGlb(scene, parseMapGlb(await fetchBuf(file(i, j, l)))), i, j, l); }
  // ---- all LOD2 tiles up front (in batches)
  const list = []; for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) list.push([i, j]);
  for (let k = 0; k < list.length; k += 12) await Promise.all(list.slice(k, k + 12).map(async ([i, j]) => {
    const m = await loadTile(i, j, 2); m.setEnabled(true); const bi = m.getBoundingInfo().boundingBox, t = { i, j, cx: -EXT + (i + 0.5) * T, cz: -EXT + (j + 0.5) * T, lods: [null, null, m], cur: 2, want: 2, pending: [false, false, false], hi: bi.maximumWorld.y, lo: bi.minimumWorld.y };
    if (t.hi > 12 && shadow) { const c = m.clone(`caster_${i}_${j}`, root); c.layerMask = CASTER_MASK; c.setEnabled(true); c.freezeWorldMatrix(); c.isPickable = false; shadow.addShadowCaster(c); casters.push(c); t.caster = c; }
    tiles.push(t); }));
  function desired(t, camPos, ahead) { const d = Math.min(Math.hypot(t.cx - camPos.x, t.cz - camPos.z), Math.hypot(t.cx - ahead.x, t.cz - ahead.z)) - T * 0.5; return d < LOD_AT[0] ? 0 : d < LOD_AT[1] ? 1 : 2; }
  function update(camPos, ahead) {
    for (const t of tiles) {
      const w = desired(t, camPos, ahead); t.want = w;
      if (w < t.cur) { // finer wanted: make the finest missing one ready (not blocking), swap when ready
        for (let l = w; l < t.cur; l++) { if (t.lods[l]) { t.lods[l].setEnabled(true); t.lods[t.cur].setEnabled(false); t.cur = l; swaps++; break; }
          if (!t.pending[l] && inflight < 4) { t.pending[l] = true; inflight++; loadTile(t.i, t.j, l).then(m => { t.lods[l] = m; }).catch(e => console.warn('tile', e)).finally(() => { t.pending[l] = false; inflight--; }); } } }
      else if (w > t.cur) { const ww = t.lods[w] ? w : 2; if (ww > t.cur) { t.lods[ww].setEnabled(true); t.lods[t.cur].setEnabled(false); t.cur = ww; swaps++; } } // coarser: LOD2 always exists, LOD1 only if loaded
      if (t.caster) t.caster.setEnabled(Math.hypot(t.cx - camPos.x, t.cz - camPos.z) > 70); // near the camera the fine mesh must not be shadowed by its own coarse copy
    }
    // keep memory bounded: dispose fine meshes of tiles far away
    for (const t of tiles) for (let l = 0; l < 2; l++) if (t.lods[l] && t.cur !== l && t.want > l && Math.hypot(t.cx - camPos.x, t.cz - camPos.z) > LOD_AT[1] + 140) { t.lods[l].dispose(); t.lods[l] = null; }
  }
  return { tiles, update, casters, stats: () => ({ tiles: tiles.length, lod: [0, 1, 2].map(l => tiles.filter(t => t.cur === l).length), swaps }), dispose() { for (const t of tiles) t.lods.forEach(m => m?.dispose()); casters.forEach(c => c.dispose()); } };
}
