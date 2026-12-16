export const sm01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const inPoly = (x, z, pts) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) r = !r; } return r; };
export function polyDist(x, z, pts, closed) { let d = 1e9; const n = pts.length, segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), s = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); if (s < d) d = s; } return d; }
/** soft zone weights (r zone 2 riverside, g zone 3 hollow, b zone 4 pines) on an N x N RGBA grid over +-ext; row 0 = north */
export function biomeGrid(zones, ext, N = 256) { const D = new Uint8Array(N * N * 4);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const x = (c + 0.5) / N * 2 * ext - ext, z = (r + 0.5) / N * 2 * ext - ext; for (let k = 1; k <= 3; k++) { const s = zones[k].shape, d = polyDist(x, z, s, true) * (inPoly(x, z, s) ? 1 : -1); D[(r * N + c) * 4 + k - 1] = 255 * sm01(-9, 9, d); } D[(r * N + c) * 4 + 3] = 255; }
  return D; }
