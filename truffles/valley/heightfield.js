// Heightfield sampler for the exported map (no Babylon, runs in Node tests). Files come from tools/map/export.py:
//   map.json (meta) + heightmap.bin = float32 [ng*ng] ground heights, then float32 [ng*ng] water surface heights (-10000 = no water).
// Same triangle split as the exported tiles, so heightAt() and the drawn ground agree.
export const SLOPE_MAX = 1.11; // tan 48 deg, the game's limit
export const NO_WATER = -1e3;
export function parseHeightfield(meta, buf) {
  const { ext: EXT, ng: NG, sp: SP } = meta, n = NG * NG, all = new Float32Array(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf), G = all.subarray(0, n), WL = all.subarray(n, 2 * n);
  const hm = (x, z) => { let fx = (x + EXT) / SP, fz = (z + EXT) / SP; fx = Math.min(NG - 1.001, Math.max(0, fx)); fz = Math.min(NG - 1.001, Math.max(0, fz));
    const i = Math.floor(fx), j = Math.floor(fz); fx -= i; fz -= j; const a = G[j * NG + i], b = G[(j + 1) * NG + i], c = G[j * NG + i + 1], d = G[(j + 1) * NG + i + 1];
    return fx + fz <= 1 ? a + fx * (c - a) + fz * (b - a) : d + (1 - fx) * (b - d) + (1 - fz) * (c - d); };
  const gi = (x, z) => Math.min(NG - 1, Math.max(0, Math.round((z + EXT) / SP))) * NG + Math.min(NG - 1, Math.max(0, Math.round((x + EXT) / SP)));
  const waterAt = (x, z) => { const w = WL[gi(x, z)]; return w > NO_WATER ? w : null; };                       // water surface height or null
  const deepWater = (x, z) => { const w = waterAt(x, z); return w !== null && w - hm(x, z) > 0.35; };            // water more than ~wading deep
  const slopeAt = (x, z) => Math.hypot((hm(x + 1, z) - hm(x - 1, z)) / 2, (hm(x, z + 1) - hm(x, z - 1)) / 2);
  return { meta, ng: NG, ext: EXT, sp: SP, heights: G, water: WL, hm, waterAt, deepWater, slopeAt, SLOPE_MAX };
}
/** grass density mask (0..1) from an 8-bit grey array, nearest-neighbour; row 0 = north (z = -ext) */
export const maskSampler = (data, n, ext, ch = 1, stride = 1) => (x, z) => { const i = Math.floor((x + ext) / (2 * ext) * n), j = Math.floor((z + ext) / (2 * ext) * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : data[(j * n + i) * stride + (ch - 1)] / 255; };
