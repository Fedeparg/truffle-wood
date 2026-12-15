// VALLEY: the 500 m x 500 m Truffle Wood map (layout from world.js), streamed. PROTOTYPE: built to be dropped into the game later.
//
//   const valley = await buildValley(scene, { sun, shadow, sunDir, quality: 'medium', groveClear: true });
//   each frame:  valley.update(camera, dtSeconds);   // streams terrain tiles, grass chunks, tree/rock LOD buckets, player-following shadow
//
// opts (all optional except scene):
//   size          500 (world.js is authored for 500; other sizes scale the layout, river width and heights stay)
//   sun           the DirectionalLight   } both needed for shadows; valley re-centres the ortho box on the camera and re-renders
//   shadow        its ShadowGenerator    } the map when the camera moved ~0.3 x radius (RENDER_ONCE). Casters are registered by valley.
//   sunDir        Vector3, direction TOWARD the sun (default (-0.32,0.14,-1) normalised, today's sunset)
//   quality       'low'|'medium'|'high' (see QUALITY): grass radius/density, tree LOD distances, shadow radius/size
//   groveClear    true (default): no valley trees/grass inside the flat 36 m disc at ZONE1_GROVE; the game's own 67 m grove goes there
//   bridgeRepaired false
//   density       tree density multiplier (1)
// returns {
//   size, half, bounds (polygon [[x,z]..]), spawn {x,z}, grove {x,z,r}, waterY, landmarks {id:{x,z,y}},
//   heightAt(x,z)   ground height (includes the repaired bridge deck), terrainAt(x,z) terrain only
//   zoneAt(x,z)     0 (wilds) | 1..4, biomeAt(x,z) 'beech-oak'|'riverside'|'hollow'|'pines'|'wilds'
//   walkable(x,z)   false outside the boundary, in deep water (river/lake) unless on the repaired bridge
//   mist            0..1 how far the camera is into the misty pines (apply to scene fog: shorter end, greyer colour)
//   update(camera, dt), setQuality(name|obj), refreshShadows(), setBridgeRepaired(bool), occluders (meshes for god rays), casters,
//   stats() -> {tiles, chunks, trees:{l0,l1,l2}, shown...}, dispose()
// }
// Needs: @babylonjs/core, @babylonjs/materials, three, @dgreenheck/ez-tree (same as babylon.js). Imports only pig-anims.js (toMeshIn) and world.js.
// Placeholders: windmill, waterfall, giant hollow tree, bridge, cliff path are simple shapes; fine for layout and scale.
import * as B from '@babylonjs/core';
import { PBRCustomMaterial } from '@babylonjs/materials/custom/pbrCustomMaterial';
import * as THREE from 'three';
import { Tree } from '@dgreenheck/ez-tree';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toMeshIn } from './pig-anims.js';
import * as W from './world.js';

export const QUALITY = { // mirrors babylon.js PRESETS' grass/shadow values + streaming radii
  low: { grass: 0.55, grassR: 32, shSize: 2048, shS: 32, near: 28, mid: 70, detail: 0 },
  medium: { grass: 0.8, grassR: 42, shSize: 2048, shS: 40, near: 36, mid: 90, detail: 1 },
  high: { grass: 1, grassR: 50, shSize: 4096, shS: 48, near: 46, mid: 115, detail: 1 },
};
const sm01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const inPoly = (x, z, pts) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) r = !r; } return r; };
// distance to a polyline / polygon; also the nearest segment index and the fraction along the whole line
function polyDist(x, z, pts, closed) { let d = 1e9, k = -1, tt = 0, acc = 0, tot = 0; const n = pts.length, segs = closed ? n : n - 1, lens = [];
  for (let i = 0; i < segs; i++) { const a = pts[i], b = pts[(i + 1) % n]; lens.push(Math.hypot(b[0] - a[0], b[1] - a[1])); tot += lens[i]; }
  for (let i = 0; i < segs; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), s = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
    if (s < d) { d = s; k = i; tt = (acc + t * lens[i]) / tot; } acc += lens[i]; }
  return [d, k, tt]; }

export async function buildValley(scene, opts = {}) {
  const SIZE = opts.size || 500, SC = SIZE / 500, HALF = SIZE / 2, DENS = opts.density ?? 1, sun = opts.sun, csm = opts.shadow;
  const SUN_DIR = (opts.sunDir || new B.Vector3(-0.32, 0.14, -1)).clone().normalize(), SUN_COL = new B.Color3(1, 0.7, 0.4); const WRAP = 1.5, GLOW = 1;
  const lin = h => { const c = new THREE.Color(h); return new B.Color3(c.r, c.g, c.b); };
  const toMesh = (n, g) => toMeshIn(scene, n, g);
  const gfx = Object.assign({ preset: 'medium' }, QUALITY[opts.quality || 'medium']);
  const all = []; const track = m => (all.push(m), m);

  // ---------- layout (world.js scaled) ----------
  const sp = p => p.map(([x, z]) => [x * SC, z * SC]);
  const BOUND = sp(W.BOUNDARY), RIVER = sp(W.RIVER.path), LAKE = sp(W.EDGES.find(e => e.kind === 'lake').shape), ZS = W.ZONES.map(z => ({ ...z, shape: sp(z.shape) }));
  const HILL = { c: [W.HILL.centre[0] * SC, W.HILL.centre[1] * SC], rx: W.HILL.rx * SC, rz: W.HILL.rz * SC, h: W.HILL.height };
  const GROVE = { x: W.ZONE1_GROVE[0] * SC, z: W.ZONE1_GROVE[1] * SC, r: 36 };
  const CLIFFPATH = sp([W.ZONES[3].unlock.from, [98, -18], [108, -36], [100, -58]].map(p => p)); // from world.js 'from', then up the cliff to zone 4
  CLIFFPATH[0] = [W.ZONES[3].unlock.from[0] * SC, W.ZONES[3].unlock.from[1] * SC];
  const WATER_Y = -1.0, RIVER_W = W.RIVER.width, PLAT = 14;
  const CLIFF_SEG = new Set([0, 1, 2]); // boundary edges N / NE: rock cliffs; others dark forest + fog
  const zoneOf = (x, z) => { for (const zn of ZS) if (inPoly(x, z, zn.shape)) return zn.id; return 0; };
  const BIOMES = ['wilds', 'beech-oak', 'riverside', 'hollow', 'pines'];
  let lastDr = 99;
  function hRaw(x, z) {
    const d0 = Math.hypot(x - GROVE.x, z - GROVE.z);
    let h = ((vn(x * 0.012 + 3, z * 0.012) * 0.65 + vn(x * 0.03, z * 0.03 + 9) * 0.3 + vn(x * 0.09, z * 0.09) * 0.05) - 0.5) * 10 * (0.35 + 0.65 * sm01(5, 30, d0));
    h += (vn(x * 0.005 + 50, z * 0.005) - 0.5) * 16;
    const hr = Math.hypot((x - HILL.c[0]) / HILL.rx, (z - HILL.c[1]) / HILL.rz); if (hr < 1) h += HILL.h * 0.5 * (1 + Math.cos(Math.PI * hr));
    const [dr] = polyDist(x, z, RIVER, false); lastDr = dr; h += (-2.2 - h) * (1 - sm01(RIVER_W / 2 - 1, RIVER_W / 2 + 16, dr)); // river channel
    const z4 = ZS[3].shape, in4 = inPoly(x, z, z4); // zone 4 is a plateau; a stepped ledge path climbs it
    if (in4 || Math.abs(x - 130 * SC) < 140 * SC) { let raise = in4 ? PLAT * sm01(0, 16, polyDist(x, z, z4, true)[0]) : 0;
      const [dp, , t] = polyDist(x, z, CLIFFPATH, false); if (dp < 8) { const w = 1 - sm01(2.2, 6.5, dp), q = t * 5, ramp = PLAT * (Math.floor(q) + sm01(0.55, 1, q - Math.floor(q))) / 5; raise = raise * (1 - w) + ramp * w; }
      h += raise; }
    const inside = inPoly(x, z, BOUND), [db, seg] = polyDist(x, z, BOUND, true);
    const lakeIn = inPoly(x, z, LAKE), dl = polyDist(x, z, LAKE, true)[0], lakeW = lakeIn ? 1 : 1 - sm01(0, 12, dl);
    const out = inside ? 0 : db, cl = CLIFF_SEG.has(seg), rise = (cl ? 52 : 26) * sm01(0, cl ? 30 : 70, out) + out * (cl ? 0.35 : 0.15) + (inside ? 0 : (vn(x * 0.2, z * 0.2) - 0.5) * (cl ? 9 : 3) * sm01(0, 8, out));
    h += rise * (1 - lakeW); if (inside || lakeW > 0) h += (-3.8 - h) * lakeW * (lakeIn ? 1 : 0.8);
    return h;
  }
  const GROVE_Y = hRaw(GROVE.x, GROVE.z);
  const H = (x, z) => { const h = hRaw(x, z), dg = Math.hypot(x - GROVE.x, z - GROVE.z); return dg < 62 ? h + (GROVE_Y - h) * (1 - sm01(GROVE.r, 62, dg)) : h; }; // today's grove sits on a flat disc
  const nT = Math.ceil((SIZE + 150 * SC) / 64), EXT = nT * 32, NG = nT * 32 + 1;
  const G = new Float32Array(NG * NG), ROCK = new Float32Array(NG * NG), RIVD = new Float32Array(NG * NG);
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { G[j * NG + i] = H(-EXT + i * 2, -EXT + j * 2); RIVD[j * NG + i] = lastDr; }
  const gAt = (i, j) => G[Math.min(NG - 1, Math.max(0, j)) * NG + Math.min(NG - 1, Math.max(0, i))];
  const nrm = (i, j, s) => { const gx = (gAt(i + s, j) - gAt(i - s, j)) / (2 * s * 2), gz = (gAt(i, j + s) - gAt(i, j - s)) / (2 * s * 2), ny = 1 / Math.sqrt(1 + gx * gx + gz * gz); return [-gx * ny, ny, -gz * ny]; };
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) ROCK[j * NG + i] = sm01(0.12, 0.28, 1 - nrm(i, j, 1)[1]);
  const hm = (x, z) => { let fx = (x + EXT) / 2, fz = (z + EXT) / 2; fx = Math.min(NG - 1.001, Math.max(0, fx)); fz = Math.min(NG - 1.001, Math.max(0, fz));
    const i = Math.floor(fx), j = Math.floor(fz); fx -= i; fz -= j; const a = G[j * NG + i], b = G[(j + 1) * NG + i], c = G[j * NG + i + 1], d = G[(j + 1) * NG + i + 1];
    return fx + fz <= 1 ? a + fx * (c - a) + fz * (b - a) : d + (1 - fx) * (b - d) + (1 - fz) * (c - d); };
  const gi = (x, z) => Math.min(NG - 1, Math.max(0, Math.round((z + EXT) / 2))) * NG + Math.min(NG - 1, Math.max(0, Math.round((x + EXT) / 2)));
  const rockAt = (x, z) => ROCK[gi(x, z)], riverDist = (x, z) => RIVD[gi(x, z)];

  // ---------- biome + trail maps (textures sampled by the ground shader, and read on the CPU for placement) ----------
  const CANW = SIZE + 160 * SC, BN = 256, TN = 1024, CANTEX = 2048;
  const mkTex = (name, n) => { const t = new B.DynamicTexture(name, { width: n, height: n }, scene, true); t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE; return track(t); };
  const canopyTex = mkTex('canopyMap', CANTEX), biomeTex = mkTex('biomeMap', BN), trailTex = mkTex('trailMap', TN);
  const whiteTex = new B.DynamicTexture('white', { width: 4, height: 4 }, scene, false); { const x = whiteTex.getContext(); x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); whiteTex.update(); }
  const BD = new Uint8ClampedArray(BN * BN * 4); // r zone2 g zone3 b zone4 (soft edges)
  for (let r = 0; r < BN; r++) for (let c = 0; c < BN; c++) { const x = (c + 0.5) / BN * CANW - CANW / 2, z = CANW / 2 - (r + 0.5) / BN * CANW; for (let k = 1; k <= 3; k++) { const s = ZS[k].shape, d = polyDist(x, z, s, true)[0] * (inPoly(x, z, s) ? 1 : -1); BD[(r * BN + c) * 4 + k - 1] = 255 * sm01(-9, 9, d); } BD[(r * BN + c) * 4 + 3] = 255; }
  { const ctx = biomeTex.getContext(), im = ctx.createImageData(BN, BN); im.data.set(BD); ctx.putImageData(im, 0, 0); biomeTex.update(false); }
  const TRAILS = [...W.TRAILS.map(sp), CLIFFPATH];
  { const ctx = trailTex.getContext(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, TN, TN); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.4 * TN / CANW;
    for (const tr of TRAILS) { const cv = new THREE.CatmullRomCurve3(tr.map(([x, z]) => new THREE.Vector3(x, 0, z))); ctx.beginPath(); for (let i = 0; i <= 120; i++) { const p = cv.getPoint(i / 120), px = (p.x + CANW / 2) / CANW * TN, py = (CANW / 2 - p.z) / CANW * TN; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
    trailTex.update(false); var TD = ctx.getImageData(0, 0, TN, TN).data; }
  const trailAt = (x, z) => { const c = Math.floor((x + CANW / 2) / CANW * TN), r = Math.floor((CANW / 2 - z) / CANW * TN); return c < 0 || r < 0 || c >= TN || r >= TN ? 0 : TD[(r * TN + c) * 4] / 255; };
  const biomeW = (x, z, k) => { const c = Math.floor((x + CANW / 2) / CANW * BN), r = Math.floor((CANW / 2 - z) / CANW * BN); return c < 0 || r < 0 || c >= BN || r >= BN ? 0 : BD[(r * BN + c) * 4 + k] / 255; };

  // ---------- material helper (babylon.js pbr(), plus biome + trail layers in the ground shader) ----------
  const GROUND_GLSL = `
float gh21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(gh21(i), gh21(i + vec2(1., 0.)), f.x), mix(gh21(i + vec2(0., 1.)), gh21(i + vec2(1., 1.)), f.x), f.y); }
vec3 groundTint(vec2 xz, float detail) {
  float a = gvn(xz * 0.13) * 0.6 + gvn(xz * 0.34 + 7.1) * 0.4, b = gvn(xz * 0.09 + 31.) * 0.65 + gvn(xz * 0.29 + 3.3) * 0.35;
  float e = gvn(xz * 0.2 + 57.) * 0.7 + gvn(xz * 0.55 + 5.) * 0.3, f = gvn(xz * 0.27 + 91.) * 0.6 + gvn(xz * 0.8 + 13.) * 0.4;
  vec3 c = vec3(1.);
  c = mix(c, vec3(0.40, 0.70, 0.32), smoothstep(0.5, 0.72, a)); c = mix(c, vec3(1.75, 1.42, 0.52), smoothstep(0.5, 0.7, b));
  c = mix(c, vec3(1.70, 0.98, 0.48), smoothstep(0.36, 0.14, a)); c = mix(c, vec3(0.52, 0.92, 1.25), smoothstep(0.58, 0.76, e) * 0.9);
  c = mix(c, vec3(1.55, 0.62, 0.42), smoothstep(0.64, 0.8, f) * 0.85);
  c *= mix(1., 0.62 + 0.76 * gvn(xz * 0.85 + 11.), detail); c *= mix(1., 0.8 + 0.4 * gvn(xz * 3.1 + 2.), detail * 0.8);
  vec2 wuv = xz / uWorldW + 0.5; float can = texture2D(uCanopy, wuv).r; c *= mix(vec3(1.), vec3(0.62, 0.66, 0.6), can);
  vec4 bm = texture2D(uBiome, wuv);
  c = mix(c, c * vec3(0.62, 1.18, 0.78) + vec3(0., 0.06, 0.), bm.r * 0.85);                              // riverside: lush, wet green
  c = mix(c, vec3(0.34, 0.5, 0.42) * (0.6 + 0.8 * gvn(xz * 0.5)) * (0.8 + 0.4 * gvn(xz * 2.3)), bm.g * 0.85); // hollow: dark damp floor
  c = mix(c, vec3(0.46, 0.47, 0.42) * (0.55 + 0.9 * gvn(xz * 0.6)), bm.b * 0.85);                           // pines: needle litter, grey earth
  return c; }`;
  let time = 0, groundDetail = 1; const camPos = new B.Vector3();
  function pbr(name, { color = 0xffffff, rough = 0.95, translucent = 0, glow = 0, sway = null, swayTree = 0, tex = null, alpha = false, twoSided = false, emissive = null, wrap = 0, ground = null } = {}) {
    const m = new PBRCustomMaterial(name, scene); m.albedoColor = lin(color); m.metallic = 0; m.roughness = rough; m.environmentIntensity = 0;
    if (tex) m.albedoTexture = tex; if (alpha) { tex.hasAlpha = true; m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST; m.alphaCutOff = 0.5; m.useAlphaFromAlbedoTexture = true; }
    if (twoSided) { m.backFaceCulling = false; m.twoSidedLighting = true; } if (emissive) m.emissiveColor = emissive;
    if (translucent) { m.subSurface.isTranslucencyEnabled = true; m.subSurface.translucencyIntensity = translucent; m.subSurface.minimumThickness = 0; m.subSurface.maximumThickness = 0.05; m.subSurface.diffusionDistance = new B.Color3(1, 0.6, 0.3); m.subSurface.useAlbedoToTintTranslucency = true; }
    m.AddUniform('uTime', 'float', 0); m.AddUniform('uSunDir', 'vec3', SUN_DIR); m.AddUniform('uSunCol', 'vec3', SUN_COL);
    if (ground) { m.AddUniform('uCanopy', 'sampler2D', canopyTex); m.AddUniform('uBiome', 'sampler2D', biomeTex); m.AddUniform('uTrail', 'sampler2D', trailTex); m.AddUniform('uDetail', 'float', 1); m.AddUniform('uWorldW', 'float', CANW); m.AddUniform('uCam', 'vec3', new B.Vector3()); m.AddUniform('uGrassR', 'float', 42); m.Fragment_Definitions(GROUND_GLSL); m.Fragment_Custom_Albedo(ground); }
    if (sway) m.Vertex_After_WorldPosComputed(`float hh = clamp(position.y / ${sway.toFixed(2)}, 0., 1.); vec3 ip = finalWorld[3].xyz;
      worldPos.x += sin(uTime*1.6 + ip.x*0.35 + ip.z*0.25) * 0.05 * hh * hh; worldPos.z += cos(uTime*1.3 + ip.x*0.2) * 0.05 * hh * hh; vPositionW = worldPos.xyz;`);
    if (swayTree) m.Vertex_After_WorldPosComputed(`float wo = 6.28 * (sin(worldPos.x*0.21 + worldPos.y*0.13) * 0.5 + cos(worldPos.z*0.17 - worldPos.y*0.11) * 0.5);
      float w = 0.5*sin(uTime*0.5 + wo) + 0.3*sin(2.*uTime*0.5 + 1.3*wo) + 0.2*sin(5.*uTime*0.5 + 1.5*wo); worldPos.xz += uv.y * ${swayTree.toFixed(3)} * w; vPositionW = worldPos.xyz;`);
    if (wrap) m.Fragment_Before_Lights(`normalW = normalize(normalW + uSunDir * ${wrap.toFixed(2)});`);
    if (glow) m.Fragment_Before_FinalColorComposition(`float back = pow(max(dot(-viewDirectionW, uSunDir), 0.), 5.); finalDiffuse += surfaceAlbedo.rgb * uSunCol * back * shadow * ${glow.toFixed(2)};`);
    m.onBindObservable.add(() => { const e = m.getEffect(); if (e) { e.setFloat('uTime', time); if (ground) { e.setFloat('uDetail', groundDetail); e.setFloat('uWorldW', CANW); e.setVector3('uCam', camPos); e.setFloat('uGrassR', gfx.grassR); } } });
    return track(m);
  }

  // ---------- terrain tiles (64 m; 2 m grid near, 8 m far) ----------
  const groundMat = pbr('groundM', { color: 0x7c8a3a, wrap: WRAP, tex: whiteTex, ground: `
    float rk = vMainUV1.x; vec3 gc = surfaceAlbedo * groundTint(vPositionW.xz, uDetail);
    float fd = smoothstep(uGrassR * 0.7, uGrassR * 1.4, distance(vPositionW.xz, uCam.xz)); gc *= mix(vec3(1.), vec3(1.12, 1.22, 0.78), fd);
    float tr = smoothstep(0.3, 0.7, texture2D(uTrail, vPositionW.xz / uWorldW + 0.5).r * (0.7 + 0.6 * gvn(vPositionW.xz * 1.7)));
    gc = mix(gc, vec3(0.25, 0.155, 0.085) * (0.8 + 0.4 * gvn(vPositionW.xz * 5.)) * (0.9 + 0.2 * gvn(vPositionW.xz * 0.8)), tr * 0.92);
    vec3 rc = vec3(0.30, 0.24, 0.19) * (0.55 + 0.9 * gvn(vPositionW.xz * 0.45)) * (0.8 + 0.4 * gvn(vPositionW.xz * 2.1));
    surfaceAlbedo = mix(gc, rc, rk);` });
  function tileMesh(tx, tz, step) {
    const n = 32 / step, i0 = tx * 32, j0 = tz * 32, pos = [], nor = [], uv = [], idx = []; let lo = 1e9, hi = -1e9;
    for (let jj = 0; jj <= n; jj++) for (let ii = 0; ii <= n; ii++) { const gx = i0 + ii * step, gz = j0 + jj * step, y = gAt(gx, gz), nn = nrm(gx, gz, step);
      pos.push(-EXT + gx * 2, y, -EXT + gz * 2); nor.push(nn[0], nn[1], nn[2]); uv.push(sm01(0.12, 0.28, 1 - nn[1]), 0); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = (j + 1) * (n + 1) + i, c = a + 1, d = b + 1; idx.push(a, c, b, b, c, d); }
    const vd = new B.VertexData(); vd.positions = pos; vd.normals = nor; vd.uvs = uv; vd.indices = idx;
    const m = new B.Mesh(`tile${tx}_${tz}_${step}`, scene); vd.applyToMesh(m); m.material = groundMat; m.receiveShadows = step === 1;
    const x0 = -EXT + i0 * 2, z0 = -EXT + j0 * 2; m.setBoundingInfo(new B.BoundingInfo(new B.Vector3(x0, lo, z0), new B.Vector3(x0 + 64, hi, z0 + 64))); m.doNotSyncBoundingInfo = true; m.freezeWorldMatrix(); m.isPickable = false; m.setEnabled(false); return track(m);
  }
  const tiles = []; for (let tz = 0; tz < nT; tz++) for (let tx = 0; tx < nT; tx++) tiles.push({ tx, tz, cx: -EXT + tx * 64 + 32, cz: -EXT + tz * 64 + 32, far: tileMesh(tx, tz, 4), near: null });
  const TILE_NEAR = 150;
  function updateTiles(budget) {
    const cull = (scene.fogEnd + 60) ** 2, nr = TILE_NEAR ** 2;
    for (const t of tiles) { const d2 = (t.cx - camPos.x) ** 2 + (t.cz - camPos.z) ** 2;
      if (d2 > cull) { t.far.setEnabled(false); t.near?.setEnabled(false); continue; }
      if (d2 < nr && !t.near && budget-- > 0) t.near = tileMesh(t.tx, t.tz, 1);
      const useNear = d2 < nr && t.near; t.far.setEnabled(!useNear); t.near?.setEnabled(!!useNear); }
  }

  // ---------- water: river ribbon + lake fan, waterfall strip down the north cliff ----------
  { const waterMat = track(new B.StandardMaterial('water', scene)); waterMat.disableLighting = true; waterMat.emissiveColor = new B.Color3(0.16, 0.34, 0.42); waterMat.alpha = 0.78; waterMat.backFaceCulling = false;
    const pos = [], idx = [], N = 400, curve = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N), tg = curve.getTangent(i / N), w = RIVER_W * 0.62; pos.push(p.x - tg.z * w, WATER_Y, p.z + tg.x * w, p.x + tg.z * w, WATER_Y, p.z - tg.x * w); if (i) idx.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1); }
    const o = pos.length / 3, cx = LAKE.reduce((a, p) => a + p[0], 0) / LAKE.length, cz = LAKE.reduce((a, p) => a + p[1], 0) / LAKE.length; pos.push(cx, WATER_Y, cz); LAKE.forEach(p => pos.push(p[0], WATER_Y, p[1]));
    for (let i = 0; i < LAKE.length; i++) idx.push(o, o + 1 + i, o + 1 + (i + 1) % LAKE.length);
    // waterfall: a strip following the terrain north from the river's source, a little above it
    const wf = RIVER[0], wo = pos.length / 3; for (let k = 0; k <= 30; k++) { const z = wf[1] - k * 1.6, y = H(wf[0], z) + 0.35; pos.push(wf[0] - 3.8, y, z, wf[0] + 3.8, y, z); if (k) { const a = wo + 2 * (k - 1); idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const vd = new B.VertexData(); vd.positions = pos; vd.indices = idx; vd.normals = pos.map((_, i) => i % 3 === 1 ? 1 : 0); const m = new B.Mesh('water', scene); vd.applyToMesh(m); m.material = waterMat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.freezeWorldMatrix(); track(m); }

  // ---------- tree / shrub / rock variants (thin instances, 3 LODs, per-instance culling) ----------
  const imgSrc = t => t?.image?.src || t?.source?.data?.src;
  const mkTree = (preset, seed, tint, far) => { const t = new Tree(); t.loadPreset(preset); t.options.seed = seed; t.options.leaves.tint = tint; t.options.bark.tint = 0xc8b8a8;
    if (far) { t.options.leaves.count = Math.max(2, Math.round(t.options.leaves.count * 0.45)); t.options.leaves.size *= 1.35; } t.generate(); return t; };
  const SPEC = [ // [preset, seed, tint, kind]
    ['Oak Large', 1000, 0xff8a3a, 'oak'], ['Oak Medium', 1077, 0xffb347, 'oak'], ['Oak Large', 1154, 0xe0502e, 'oak'], ['Oak Medium', 1231, 0xffc860, 'oak'], // 0-3 beech-oak (today's autumn)
    ['Ash Medium', 2000, 0xb5c25a, 'willow'], ['Ash Large', 2051, 0x9fb84e, 'willow'],                                                                         // 4-5 riverside willows
    ['Oak Large', 3000, 0x3f7a4a, 'oak'], ['Oak Medium', 3051, 0x2f6a52, 'oak'],                                                                              // 6-7 hollow: dark damp oaks
    ['Pine Medium', 4000, 0x2f6a44, 'pine'], ['Pine Large', 4051, 0x3a7a50, 'pine'],                                                                          // 8-9 misty pines
    ['Bush 1', 5000, 0x3f8a3c, 'fern'], ['Bush 2', 5051, 0xb8b060, 'reed']];                                                                                  // 10 ferns, 11 reed clumps
  const near3 = SPEC.map(s => mkTree(s[0], s[1], s[2], false)), mid3 = SPEC.map(s => mkTree(s[0], s[1], s[2], true));
  await new Promise(res => { const ok = () => [...near3, ...mid3].every(t => imgSrc(t.leavesMesh.material.map) && imgSrc(t.branchesMesh.material.map)) ? res() : setTimeout(ok, 20); ok(); });
  const casters = [];
  function convertTree(t, name, tint, cast) {
    const lm3 = t.leavesMesh.material, bm3 = t.branchesMesh.material, leafT = new B.Texture(imgSrc(lm3.map), scene); leafT.anisotropicFilteringLevel = 8;
    const leaves = toMesh(name + 'Leaves', t.leavesMesh.geometry); leaves.material = pbr(name + 'LM', { color: tint, tex: leafT, alpha: true, twoSided: true, translucent: 0.4, glow: GLOW * 1.3, swayTree: 0.18, emissive: lin(tint).scale(0.12), wrap: WRAP * 0.6 });
    const barkT = new B.Texture(imgSrc(bm3.map), scene); barkT.vScale = bm3.map.repeat.y; barkT.uScale = bm3.map.repeat.x;
    const branches = toMesh(name + 'Bark', t.branchesMesh.geometry), bm = pbr(name + 'BM', { color: 0xc8b8a8, tex: barkT, rough: 0.9, emissive: lin(0x2a1d14), wrap: WRAP * 0.4 });
    if (bm3.normalMap) { const n = new B.Texture(imgSrc(bm3.normalMap), scene); n.vScale = barkT.vScale; n.uScale = barkT.uScale; bm.bumpTexture = n; } branches.material = bm;
    for (const m of [leaves, branches]) { m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; track(m); if (cast && csm) { csm.addShadowCaster(m); casters.push(m); } }
    return { h: new THREE.Box3().setFromObject(t).max.y, trunkR: +(t.options.branch.radius[0] ?? t.options.branch.radius['0'] ?? 1), meshes: [leaves, branches] };
  }
  const impMat = pbr('impM', { wrap: WRAP * 0.6 });
  function impostor(k, h, kind, tintHex) {
    const tint = new THREE.Color(tintHex), bark = new THREE.Color(0x4a3320), parts = [];
    const add = (g, col, dark) => { g = g.toNonIndexed(); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const f = dark ? 1 : 0.55 + 0.6 * Math.min(1, Math.max(0, (p.getY(i) - 0.3 * h) / (0.9 * h))); c.set([col.r * f * 1.3, col.g * f * 1.3, col.b * f * 1.3], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); parts.push(g); };
    const trunk = new THREE.CylinderGeometry(0.025 * h, 0.04 * h, 0.5 * h, 5); trunk.translate(0, 0.25 * h, 0); add(trunk, bark, true);
    if (kind === 'pine') { const c1 = new THREE.ConeGeometry(0.2 * h, 0.55 * h, 7, 1); c1.translate(0, 0.45 * h, 0); add(c1, tint, false); const c2 = new THREE.ConeGeometry(0.14 * h, 0.4 * h, 7, 1); c2.translate(0, 0.78 * h, 0); add(c2, tint, false); }
    else if (kind === 'willow') { const b1 = new THREE.IcosahedronGeometry(0.36 * h, 1); b1.scale(1, 0.75, 1); b1.translate(0, 0.55 * h, 0); add(b1, tint, false); }
    else { const b1 = new THREE.IcosahedronGeometry(0.32 * h, 1); b1.scale(1, 0.85, 1); b1.translate(0, 0.62 * h, 0); add(b1, tint, false); const b2 = new THREE.IcosahedronGeometry(0.22 * h, 1); b2.translate(0.08 * h, 0.85 * h, 0.04 * h); add(b2, tint, false); }
    const out = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) { const n = parts.reduce((s, g) => s + g.attributes[a].array.length, 0), arr = new Float32Array(n); let o = 0; for (const g of parts) { arr.set(g.attributes[a].array, o); o += g.attributes[a].array.length; } out.setAttribute(a, new THREE.BufferAttribute(arr, 3)); }
    const m = toMesh('imp' + k, out); m.material = impMat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; return track(m);
  }
  // V: { lod:[[meshes],[meshes],[meshes]], h, rm (range multiplier), cast, kind, trunkR }
  const V = SPEC.map(([preset, seed, tint, kind], k) => { const shrub = kind === 'fern' || kind === 'reed', n = convertTree(near3[k], 'v' + k, tint, !shrub), m = convertTree(mid3[k], 'vm' + k, tint, !shrub);
    return { kind, h: n.h, trunkR: n.trunkR, rm: shrub ? 0.5 : 1, cast: !shrub, lod: [n.meshes, m.meshes, shrub ? [] : [impostor(k, n.h, kind, tint)]] }; });
  function rockGeo(seed, detail, sq) {
    let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position; // smooth, rounded: displaced sphere with smooth normals
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      const n = vn(x * 1.5 + seed, z * 1.5 + y * 1.3 + seed * 0.5) * 0.6 + vn(x * 3.3 + seed * 2, z * 3.3 + y * 2.7) * 0.25 + 0.15, r = 0.72 + 0.5 * n; p.setXYZ(i, x * r, Math.max(-0.42, y * r * sq), z * r); }
    g.computeVertexNormals(); return g; }
  const rockMat = [pbr('rockA', { color: 0x8c8478, wrap: WRAP * 0.5 }), pbr('rockB', { color: 0x6f7468, wrap: WRAP * 0.5 })];
  const rockMesh = (name, seed, detail, sq, mat, cast) => { const m = toMesh(name, rockGeo(seed, detail, sq)); m.material = mat; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; track(m); if (cast && csm) { csm.addShadowCaster(m); casters.push(m); } return m; };
  const RK = V.length; // rock variants: 12 boulder A, 13 boulder B (rounded, 3 LODs), 14 pebbles (one LOD, short range)
  V.push({ kind: 'rock', h: 1, rm: 1, cast: true, lod: [[rockMesh('rkA0', 1.3, 3, 0.7, rockMat[0], true)], [rockMesh('rkA1', 1.3, 1, 0.7, rockMat[0], true)], [rockMesh('rkA2', 1.3, 1, 0.7, rockMat[0], false)]] });
  V.push({ kind: 'rock', h: 1, rm: 1, cast: true, lod: [[rockMesh('rkB0', 7.1, 3, 0.55, rockMat[1], true)], [rockMesh('rkB1', 7.1, 1, 0.55, rockMat[1], true)], [rockMesh('rkB2', 7.1, 1, 0.55, rockMat[1], false)]] });
  V.push({ kind: 'pebble', h: 1, rm: 0.35, cast: false, lod: [[rockMesh('pbl', 3.3, 2, 0.6, rockMat[0], false)], [], []] });

  // ---------- placement ----------
  const TX = [], TY = [], TZ = [], TR = [], TCY = [], TV = [], TM = []; let NTREE = 0; const inner = [];
  const near = (x, z, pts, d, closed = false) => polyDist(x, z, pts, closed)[0] < d;
  const LM = { windmill: W.LANDMARKS.find(l => l.id === 'windmill').at, hollowTree: W.LANDMARKS.find(l => l.id === 'hollowTree').at, waterfall: W.LANDMARKS.find(l => l.id === 'waterfall').at };
  const lmPos = Object.fromEntries(Object.entries(LM).map(([k, p]) => [k, { x: p[0] * SC, z: p[1] * SC }]));
  const rng = mulberry32(777);
  function put(vi, x, z, sx, sy, sz, yOff = -0.15) { const a = rng() * 6.28, c = Math.cos(a), s = Math.sin(a), y = hm(x, z) + yOff * (vi >= RK ? sy * 1.2 : 1), v = V[vi];
    TX.push(x); TY.push(y); TZ.push(z); TV.push(vi); const e = vi >= RK ? 1.15 * Math.max(sx, sz, sy) : 0.6 * v.h * sy; TR.push(e); TCY.push(vi >= RK ? sy * 0.4 : v.h * sy * 0.5);
    TM.push(c * sx, 0, -s * sx, 0, 0, sy, 0, 0, s * sz, 0, c * sz, 0, x, y, z, 1); NTREE++; if (vi < RK && v.kind !== 'fern' && v.kind !== 'reed') inner.push([x, z, v.h * sy * (v.kind === 'pine' ? 0.18 : 0.3)]); }
  const tree = (vi, x, z, targetH) => { const s = targetH / V[vi].h; put(vi, x, z, s, s, s); };
  const OAK = [0, 1, 2, 3], WILLOW = [4, 5], DARK = [6, 7], PINE = [8, 9], pick = a => a[Math.floor(rng() * a.length)];
  const groveClear = opts.groveClear !== false, bridgeAt = [W.ZONES[1].unlock.at[0] * SC, W.ZONES[1].unlock.at[1] * SC];
  const free = (x, z) => !(groveClear && Math.hypot(x - GROVE.x, z - GROVE.z) < GROVE.r + 8) && Math.hypot(x - lmPos.windmill.x, z - lmPos.windmill.z) > 14 && Math.hypot(x - lmPos.hollowTree.x, z - lmPos.hollowTree.z) > 16 && Math.hypot(x - bridgeAt[0], z - bridgeAt[1]) > 12 && trailAt(x, z) < 0.25;
  { const cell = 5, ZD = [0.6, 0.75, 0.5, 0.95, 0.7];
    for (let z = -HALF - 60; z < HALF + 60; z += cell) for (let x = -HALF - 60; x < HALF + 60; x += cell) { const px = x + rng() * cell, pz = z + rng() * cell; if (Math.abs(px) > EXT - 8 || Math.abs(pz) > EXT - 8) continue;
      const ins = inPoly(px, pz, BOUND), [dd, seg] = polyDist(px, pz, BOUND, true), db = ins ? dd : -dd;
      if (db < 22 && db > -60) { if (rng() < 0.7 * DENS && rockAt(px, pz) < 0.55 && !inPoly(px, pz, LAKE) && hm(px, pz) > WATER_Y + 0.4) { // dark treeline ring: pines on the cliff side, dark oaks and pines in the forest/fog edges
          const vi = CLIFF_SEG.has(seg) ? (rng() < 0.7 ? pick(PINE) : pick(DARK)) : (rng() < 0.55 ? pick(DARK) : pick(PINE)); tree(vi, px, pz, (8 + rng() * 3) * 1.35); } continue; }
      if (!ins || !free(px, pz) || near(px, pz, RIVER, RIVER_W / 2 + 3) || inPoly(px, pz, LAKE) || rockAt(px, pz) > 0.3) continue;
      const zn = zoneOf(px, pz), n = vn(px * 0.03 + 5, pz * 0.03); let p = (0.08 + 0.92 * sm01(0.3, 0.62, n)) * ZD[zn] * DENS; if (zn === 2 && riverDist(px, pz) < 30) p *= 1.5; if (rng() > p) continue;
      const vi = zn === 1 ? pick(OAK) : zn === 2 ? (rng() < 0.75 ? pick(WILLOW) : pick(OAK)) : zn === 3 ? pick(DARK) : zn === 4 ? pick(PINE) : (n > 0.55 ? pick(DARK) : n < 0.3 ? pick(PINE) : pick(OAK));
      tree(vi, px, pz, 7 + rng() * 2.5 + (V[vi].kind === 'pine' ? 3 : 0)); }
    // giant hollow tree (landmark, zone 3): one dark oak at ~3.2x with a dark opening on its south side
    { const p = lmPos.hollowTree, s = 22 / V[6].h; put(6, p.x, p.z, s, s, s); var HOLLOW = { x: p.x, z: p.z, y: hm(p.x, p.z), s, r: V[6].trunkR * s }; }
    // shrubs: ferns in the hollow, reed clumps along the river
    for (let z = -HALF; z < HALF; z += 3.2) for (let x = -HALF; x < HALF; x += 3.2) { const px = x + rng() * 3.2, pz = z + rng() * 3.2; if (!inPoly(px, pz, ZS[2].shape) || rng() > 0.5 || rockAt(px, pz) > 0.3 || !free(px, pz)) continue; tree(10, px, pz, 0.9 + rng() * 0.6); }
    for (let z = -HALF; z < HALF; z += 2.6) for (let x = -HALF; x < HALF; x += 2.6) { const px = x + rng() * 2.6, pz = z + rng() * 2.6; if (!inPoly(px, pz, BOUND)) continue; const rd = riverDist(px, pz); if (rd < RIVER_W / 2 + 0.5 || rd > RIVER_W / 2 + 7 || rng() > 0.55 * (zoneOf(px, pz) === 2 ? 1 : 0.35) || hm(px, pz) < WATER_Y + 0.3) continue; tree(11, px, pz, 1.3 + rng() * 0.9); }
    // rocks: boulders on the cliff slopes, scattered in the pines, along the river; pebbles on the riverside + lake shore
    for (let z = -HALF - 60; z < HALF + 60; z += 13) for (let x = -HALF - 60; x < HALF + 60; x += 13) { const px = x + rng() * 13, pz = z + rng() * 13, ins = inPoly(px, pz, BOUND), [dd, seg] = polyDist(px, pz, BOUND, true), db = ins ? dd : -dd; if (Math.abs(px) > EXT - 8 || Math.abs(pz) > EXT - 8 || inPoly(px, pz, LAKE)) continue;
      if (CLIFF_SEG.has(seg) && db < 14 && db > -55 && rng() < 0.5) { const s = 3 + rng() * 8; put(RK + (rng() < 0.5 ? 0 : 1), px, pz, s * (0.8 + rng() * 0.5), s * (0.7 + rng() * 0.6), s * (0.8 + rng() * 0.5), -0.25); }
      else if (ins && zoneOf(px, pz) === 4 && rng() < 0.45 && free(px, pz)) { const s = 0.8 + rng() * 2.2; put(RK + (rng() < 0.5 ? 0 : 1), px, pz, s * 1.2, s, s, -0.2); }
      else if (ins && rng() < 0.08 && free(px, pz) && rockAt(px, pz) < 0.5 && hm(px, pz) > WATER_Y) { const s = 0.5 + rng() * 1.1; put(RK + (rng() < 0.5 ? 0 : 1), px, pz, s * 1.2, s, s, -0.2); } }
    const cvR = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => new THREE.Vector3(x, 0, z))), RL = cvR.getLength();
    for (let d = 0; d < RL; d += 5) { const u = d / RL, p = cvR.getPoint(u), tg = cvR.getTangent(u); for (const side of [-1, 1]) { if (rng() > 0.5) continue; const o = RIVER_W / 2 + 0.5 + rng() * 3, px = p.x - tg.z * o * side, pz = p.z + tg.x * o * side; if (hm(px, pz) < WATER_Y - 0.2 || !free(px, pz)) continue; const s = 0.35 + rng() * 0.9; put(RK + (rng() < 0.5 ? 0 : 1), px, pz, s * 1.3, s, s, -0.15); } }
    for (let z = -HALF; z < HALF; z += 1.9) for (let x = -HALF; x < HALF; x += 1.9) { const px = x + rng() * 1.9, pz = z + rng() * 1.9, rd = riverDist(px, pz), zn = zoneOf(px, pz); const dl = polyDist(px, pz, LAKE, true)[0];
      if (!((zn === 2 && rd < 16) || (dl < 8 && !inPoly(px, pz, LAKE))) || rng() > 0.4 || hm(px, pz) < WATER_Y - 0.3 || rockAt(px, pz) > 0.5) continue; const s = 0.1 + rng() * 0.28; put(RK + 2, px, pz, s * 1.3, s * 0.8, s, -0.1); }
  }
  // canopy darkening map (world-wide)
  { const x = canopyTex.getContext(); x.fillStyle = '#000'; x.fillRect(0, 0, CANTEX, CANTEX);
    for (const [tx, tz, cr] of inner) { const cx = (tx + CANW / 2) / CANW * CANTEX, cy = (CANW / 2 - tz) / CANW * CANTEX, r = Math.max(2, cr * 1.15 / CANW * CANTEX); const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.6, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
    canopyTex.update(false); }
  const TMf = new Float32Array(TM);
  const CAPL = [320, 700, 2200], bufs = V.map(() => CAPL.map(c => new Float32Array(c * 16))), lodCount = new Int32Array(V.length * 3);
  V.forEach((v, k) => v.lod.forEach((ms, l) => ms.forEach(m => m.thinInstanceSetBuffer('matrix', bufs[k][l], 16, false))));
  const pushBucket = (k, l, n) => { for (const m of V[k].lod[l]) { m.setEnabled(n > 0); if (n > 0) { m.thinInstanceCount = n; const vb = m._userThinInstanceBuffersStorage?.vertexBuffers?.matrix; if (vb?.updateDirectly) vb.updateDirectly(bufs[k][l].subarray(0, n * 16), 0); else m.thinInstanceBufferUpdated('matrix'); } } };
  const shadow = { cx: 1e9, cz: 1e9 }, SUNH = new B.Vector3(SUN_DIR.x, 0, SUN_DIR.z).normalize(), PERP = new B.Vector3(SUNH.z, 0, -SUNH.x);
  let frustum = null, lastView = { x: 1e9, z: 1e9, f: null }, treeStats = { l0: 0, l1: 0, l2: 0 }, shadowFrame = false, shadowCount = 0;
  function bucket(shadowMode) {
    lodCount.fill(0); const px = camPos.x, pz = camPos.z, S = gfx.shS, fogC = scene.fogEnd + 12, N2 = [], M2 = [], C2 = [];
    V.forEach((v, k) => { N2[k] = (gfx.near * v.rm) ** 2; M2[k] = (gfx.mid * v.rm) ** 2; C2[k] = v.lod[2].length ? fogC ** 2 : (gfx.mid * v.rm * (v.kind === 'pebble' ? 0.6 : 1.15)) ** 2; });
    outer: for (let i = 0; i < NTREE; i++) { const k = TV[i], dx = TX[i] - px, dz = TZ[i] - pz, d2 = dx * dx + dz * dz; let l;
      if (shadowMode) { if (!V[k].cast) continue; const ox = TX[i] - shadow.cx, oz = TZ[i] - shadow.cz, u = ox * SUNH.x + oz * SUNH.z, v = ox * PERP.x + oz * PERP.z; if (Math.abs(v) > S + 4 || u < -S - 4 || u > S + 75) continue; l = d2 < N2[k] ? 0 : 1; }
      else { if (d2 > C2[k]) continue; const r = TR[i], cy = TY[i] + TCY[i]; for (let p = 0; p < 6; p++) { const pl = frustum[p]; if (pl.normal.x * TX[i] + pl.normal.y * cy + pl.normal.z * TZ[i] + pl.d < -r) continue outer; }
        l = d2 < N2[k] ? 0 : d2 < M2[k] ? 1 : 2; if (l === 2 && !V[k].lod[2].length) { if (V[k].lod[1].length && d2 < C2[k]) l = 1; else continue; } }
      const idx = k * 3 + l, n = lodCount[idx]; if (n >= CAPL[l] || !V[k].lod[l].length) continue; const o = n * 16, s = i * 16, b = bufs[k][l]; for (let q = 0; q < 16; q++) b[o + q] = TMf[s + q]; lodCount[idx] = n + 1; }
    treeStats = { l0: 0, l1: 0, l2: 0 }; for (let k = 0; k < V.length; k++) for (let l = 0; l < 3; l++) { if (V[k].lod[l].length) pushBucket(k, l, lodCount[k * 3 + l]); if (V[k].kind !== 'rock' && V[k].kind !== 'pebble' && V[k].kind !== 'fern' && V[k].kind !== 'reed') treeStats['l' + l] += lodCount[k * 3 + l]; }
  }

  // ---------- grass chunks (curved blades), biome-aware ----------
  const CH = 16, CAP_FULL = Math.round(CH * CH * 48);
  const bladeGeo = (() => { const g = new THREE.BufferGeometry(), w = 0.045, h = 0.17, ts = [0, 0.4, 0.75], ws = [1, 0.85, 0.55], pos = [], col = [];
    const dark = new THREE.Color(0x56622a), mid = new THREE.Color(0x8f9a3e), tip = new THREE.Color(0xd8c86a), cs = [dark, mid, mid.clone().lerp(tip, 0.5)];
    ts.forEach((t, i) => { const y = h * t * (1 - 0.1 * t), z = h * 0.5 * t * t; pos.push(-w * ws[i], y, z, w * ws[i], y, z); col.push(...cs[i].toArray(), ...cs[i].toArray()); }); pos.push(0, h * 0.93, h * 0.5); col.push(...tip.toArray()); // curved: leans forward as it rises
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(21).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]); return g; })();
  const grassBase = toMesh('grassBase', bladeGeo); grassBase.setEnabled(false); track(grassBase);
  const grassMat = pbr('grassM', { twoSided: true, translucent: 0.3, glow: GLOW * 0.9, sway: 0.17, wrap: WRAP, ground: 'surfaceAlbedo *= groundTint(vPositionW.xz, uDetail * 0.75);' });
  const PAL = new Float32Array(64 * 4); { const c = new THREE.Color(), r = mulberry32(5); for (let i = 0; i < 64; i++) { c.setHSL(0.17 + (r() - 0.5) * 0.06, 0.5, 0.45 + r() * 0.15).multiplyScalar(1.4); PAL.set([c.r, c.g, c.b, 1], i * 4); } }
  let pool = [], poolCap = 0, CAP = 0; const live = new Map();
  function newPool() { for (const c of pool) c.mesh.dispose(); pool = []; live.clear(); CAP = Math.round(CAP_FULL * gfx.grass); poolCap = Math.ceil(Math.PI * (gfx.grassR + CH) ** 2 / (CH * CH)) + 4; }
  function getChunk() { for (const c of pool) if (c.key === null) return c; if (pool.length >= poolCap) return null;
    const mesh = grassBase.clone('gchunk' + pool.length); mesh.material = grassMat; mesh.receiveShadows = true; mesh.isPickable = false; mesh.doNotSyncBoundingInfo = true; mesh.setEnabled(false);
    const c = { mesh, key: null, built: false, n: 0, cx: 0, cz: 0, mat: new Float32Array(CAP * 16), col: new Float32Array(CAP * 4), shown: -1 }; mesh.thinInstanceSetBuffer('matrix', c.mat, 16, false); mesh.thinInstanceSetBuffer('color', c.col, 4, false); pool.push(c); return c; }
  function buildChunk(c) {
    const x0 = c.cx * CH, z0 = c.cz * CH, r = mulberry32(Math.imul(c.cx + 5000, 73856093) ^ Math.imul(c.cz + 5000, 19349663)), M = c.mat, C = c.col; let n = 0, lo = 1e9, hi = -1e9;
    for (let i = 0; i < CAP; i++) {
      const px = x0 + r() * CH, pz = z0 + r() * CH, ry = r() * 6.28, rx = (r() - 0.5) * 0.4, rz = (r() - 0.5) * 0.4; let sy = 0.5 + r() * 0.6; const pi = (r() * 64) | 0, rr = r();
      if (rockAt(px, pz) > 0.3 || (groveClear && Math.hypot(px - GROVE.x, pz - GROVE.z) < GROVE.r - 2)) continue; if (!inPoly(px, pz, BOUND) && polyDist(px, pz, BOUND, true)[0] > 2) continue;
      if (trailAt(px, pz) > 0.35) continue; const b4 = biomeW(px, pz, 2); if (b4 > 0.5 && rr < 0.55 * b4) continue; // sparse grass in the pines
      const y = hm(px, pz); if (y < WATER_Y + 0.25) continue; const rd = riverDist(px, pz); if (rd < 11 && biomeW(px, pz, 0) > 0.3) sy *= 1 + 1.6 * (1 - Math.min(1, (rd - RIVER_W / 2) / 6)); // taller grass along the riverbank (reeds)
      const cy = Math.cos(ry), sY = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), o = n * 16;
      M[o] = cz * cy + sz * sx * sY; M[o + 1] = sz * cx; M[o + 2] = -cz * sY + sz * sx * cy; M[o + 3] = 0; M[o + 4] = (-sz * cy + cz * sx * sY) * sy; M[o + 5] = cz * cx * sy; M[o + 6] = (sz * sY + cz * sx * cy) * sy; M[o + 7] = 0;
      M[o + 8] = cx * sY; M[o + 9] = -sx; M[o + 10] = cx * cy; M[o + 11] = 0; M[o + 12] = px; M[o + 13] = y - 0.02; M[o + 14] = pz; M[o + 15] = 1;
      C[n * 4] = PAL[pi * 4]; C[n * 4 + 1] = PAL[pi * 4 + 1]; C[n * 4 + 2] = PAL[pi * 4 + 2]; C[n * 4 + 3] = 1; lo = Math.min(lo, y); hi = Math.max(hi, y + 0.5); n++; }
    c.n = n; if (n) { c.mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(x0, lo - 0.1, z0), new B.Vector3(x0 + CH, hi + 0.6, z0 + CH))); const vb = c.mesh._userThinInstanceBuffersStorage?.vertexBuffers; vb?.matrix?.updateDirectly?.(M.subarray(0, n * 16), 0); vb?.color?.updateDirectly?.(C.subarray(0, n * 4), 0); }
    c.built = true; c.shown = -1;
  }
  function updateGrass(budget) {
    const R = gfx.grassR, want = (R + CH * 0.72) ** 2, keep = (R + CH * 0.72 + 8) ** 2, px = camPos.x, pz = camPos.z, cd = c => ((c.cx + 0.5) * CH - px) ** 2 + ((c.cz + 0.5) * CH - pz) ** 2;
    for (const c of pool) if (c.key !== null && cd(c) > keep) { live.delete(c.key); c.key = null; c.built = false; c.mesh.setEnabled(false); }
    const need = []; for (let cz = Math.floor((pz - R - CH) / CH); cz <= Math.floor((pz + R + CH) / CH); cz++) for (let cx = Math.floor((px - R - CH) / CH); cx <= Math.floor((px + R + CH) / CH); cx++) { const d2 = ((cx + 0.5) * CH - px) ** 2 + ((cz + 0.5) * CH - pz) ** 2, key = cx + ',' + cz; if (d2 <= want && !live.has(key)) need.push([d2, cx, cz, key]); }
    need.sort((a, b) => a[0] - b[0]); for (const [, cx, cz, key] of need) { const c = getChunk(); if (!c) break; c.key = key; c.cx = cx; c.cz = cz; c.built = false; live.set(key, c); }
    for (const c of pool.filter(c => c.key !== null && !c.built).sort((a, b) => cd(a) - cd(b))) { if (budget-- <= 0) break; buildChunk(c); }
    for (const c of pool) if (c.key !== null && c.built) { const d = Math.sqrt(cd(c)), f = d < R * 0.3 ? 1 : 1 - 0.8 * Math.min(1, (d - R * 0.3) / (R * 0.7)), n = Math.round(c.n * f); if (n !== c.shown) { c.shown = n; c.mesh.thinInstanceCount = n; } c.mesh.setEnabled(n > 0); }
  }

  // ---------- props: windmill, hollow-tree opening, bridge (placeholders, vertex-coloured, merged) ----------
  const merge = (parts) => { const out = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) { const n = parts.reduce((s, g) => s + g.attributes[a].array.length, 0), arr = new Float32Array(n); let o = 0; for (const g of parts) { arr.set(g.attributes[a].array, o); o += g.attributes[a].array.length; } out.setAttribute(a, new THREE.BufferAttribute(arr, 3)); } return out; };
  const colored = (g, hex, m4) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (m4) g.applyMatrix4(m4); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const propMat = pbr('propM', { rough: 0.9, wrap: WRAP * 0.5 });
  const propMesh = (name, parts) => { const m = toMesh(name, merge(parts)); m.material = propMat; m.receiveShadows = true; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; track(m); if (csm) { csm.addShadowCaster(m); casters.push(m); } return m; };
  const TR_ = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  const landmarks = {};
  { const p = lmPos.windmill, y = hm(p.x, p.z); landmarks.windmill = { x: p.x, z: p.z, y };
    const parts = [colored(new THREE.CylinderGeometry(2.4, 3.6, 12, 12), 0xd8c4a0, TR_(0, 6, 0)), colored(new THREE.ConeGeometry(3.4, 4, 12), 0x8a3a2a, TR_(0, 14, 0)), colored(new THREE.BoxGeometry(1.4, 2.4, 0.3), 0x4a3320, TR_(0, 1.2, 3.55)), colored(new THREE.CylinderGeometry(0.35, 0.35, 1.6, 8), 0x4a3320, TR_(0, 11, 2.3, 0, Math.PI / 2))];
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, m4 = new THREE.Matrix4().makeTranslation(0, 11, 3.2).multiply(new THREE.Matrix4().makeRotationZ(a)); parts.push(colored(new THREE.BoxGeometry(1.3, 9, 0.18), 0xe8d8b0, m4.clone().multiply(new THREE.Matrix4().makeTranslation(0, 5.3, 0))), colored(new THREE.BoxGeometry(0.25, 9.5, 0.25), 0x6a4a2a, m4.clone().multiply(new THREE.Matrix4().makeTranslation(0, 4.8, 0)))); }
    const m = propMesh('windmill', parts); m.position.set(p.x, y - 0.3, p.z); m.rotation.y = 0.5; m.freezeWorldMatrix(); }
  { const h = HOLLOW; landmarks.hollowTree = { x: h.x, z: h.z, y: h.y }; const m = toMesh('hollowDoor', colored(new THREE.SphereGeometry(1, 16, 12), 0x0a0604)); m.material = propMat; m.isPickable = false; track(m);
    m.position.set(h.x, h.y + 1.9, h.z + Math.max(1.2, h.r) * 0.92); m.scaling.set(Math.max(0.8, h.r * 0.38), 1.7, 0.45); m.freezeWorldMatrix(); }
  landmarks.waterfall = { x: RIVER[0][0], z: RIVER[0][1], y: WATER_Y };
  // bridge across the river at zone 2's unlock point: broken (gap in the middle) until repaired
  const bridge = { repaired: !!opts.bridgeRepaired }; let bridgeBase, bridgeFix;
  { const cvR = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => new THREE.Vector3(x, 0, z))); let bu = 0, bd = 1e9; for (let i = 0; i <= 400; i++) { const p = cvR.getPoint(i / 400), d = Math.hypot(p.x - bridgeAt[0], p.z - bridgeAt[1]); if (d < bd) { bd = d; bu = i / 400; } }
    const c = cvR.getPoint(bu), tg = cvR.getTangent(bu), ax = -tg.z, az = tg.x, L = 36, wid = 2.6, yA = hm(c.x + ax * L / 2, c.z + az * L / 2), yB = hm(c.x - ax * L / 2, c.z - az * L / 2), y = Math.max(WATER_Y + 1.2, (yA + yB) / 2);
    const ang = Math.atan2(ax, az); Object.assign(bridge, { cx: c.x, cz: c.z, ax, az, L, wid, y }); landmarks.bridge = { x: c.x, z: c.z, y };
    const wood = 0x9a6a3e, dark = 0x5c3d24, base = [], fix = [], pl = 0.3, nP = Math.floor(L / pl), lx = az, lz = -ax; // (lx,lz): across the deck
    const at = (u, v, yy) => new THREE.Matrix4().makeTranslation(c.x + ax * u + lx * v, y + yy, c.z + az * u + lz * v), rotY = new THREE.Matrix4().makeRotationY(ang);
    for (let i = 0; i < nP; i++) { const u = (i + 0.5) * pl - L / 2, mid = Math.abs(u) < L * 0.16; (mid ? fix : base).push(colored(new THREE.BoxGeometry(wid, 0.1, pl * 0.88), i % 3 ? wood : 0x8a5a32, at(u, 0, -0.05 + rng() * 0.04).multiply(rotY))); }
    for (const sd of [-1, 1]) { for (let i = 0; i < Math.floor(L / 3); i++) { const u = (i + 0.5) * 3 - L / 2, mid = Math.abs(u) < L * 0.16; (mid ? fix : base).push(colored(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), dark, at(u, sd * (wid / 2 - 0.05), 0.55))); }
      const rail = (len, u0, arr) => arr.push(colored(new THREE.BoxGeometry(0.08, 0.08, len), dark, at(u0, sd * (wid / 2 - 0.05), 1.05).multiply(rotY))); rail(L * 0.34, -L * 0.33, base); rail(L * 0.34, L * 0.33, base); rail(L * 0.32, 0, fix); }
    for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) base.push(colored(new THREE.CylinderGeometry(0.22, 0.26, 3.4, 8), dark, at(-L / 2 + 3 + k * 6.4, sd * wid * 0.45, WATER_Y - 0.4 - y))); // piers
    bridgeBase = propMesh('bridge', base); bridgeFix = propMesh('bridgeFix', fix); bridgeFix.setEnabled(bridge.repaired); }
  const onBridge = (x, z) => bridge.repaired && (() => { const dx = x - bridge.cx, dz = z - bridge.cz, u = dx * bridge.ax + dz * bridge.az, v = -dx * bridge.az + dz * bridge.ax; return Math.abs(u) < bridge.L / 2 && Math.abs(v) < bridge.wid / 2 + 0.3; })();

  // ---------- shadows: ortho box follows the player, re-rendered when it moved ~0.3 x radius ----------
  const sunV = new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z), lookM = new THREE.Matrix4().lookAt(sunV, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert();
  if (sun) { sun.autoUpdateExtends = false; sun.autoCalcShadowZBounds = false; }
  function refreshShadow() {
    const S = gfx.shS, cx = Math.round(camPos.x / 2) * 2, cz = Math.round(camPos.z / 2) * 2; shadow.cx = cx; shadow.cz = cz; const D = S + 110;
    sun.position.set(cx + SUN_DIR.x * D, SUN_DIR.y * D + 6, cz + SUN_DIR.z * D); sun.shadowMinZ = 10; sun.shadowMaxZ = D + S + 60; let mx = 0, my = 0;
    for (const x of [-S, S]) for (const y of [-12, 30]) for (const z of [-S, S]) { const p = new THREE.Vector3(x, y, z).applyMatrix4(lookM); mx = Math.max(mx, Math.abs(p.x)); my = Math.max(my, Math.abs(p.y)); }
    sun.orthoLeft = -mx; sun.orthoRight = mx; sun.orthoBottom = -my; sun.orthoTop = my; bucket(true); shadowFrame = true; shadowCount++; csm.getShadowMap().refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE; }
  function applyQuality() { groundDetail = gfx.detail; if (csm) { const sm = csm.getShadowMap(); if (sm.getSize().width !== gfx.shSize) sm.resize(gfx.shSize); }
    if (CAP !== Math.round(CAP_FULL * gfx.grass) || poolCap !== Math.ceil(Math.PI * (gfx.grassR + CH) ** 2 / (CH * CH)) + 4) newPool(); shadow.cx = 1e9; lastView.x = 1e9; }
  const cam0 = { v: new B.Matrix() };
  let mist = 0, streamBudget = 1;
  const api = {
    size: SIZE, half: HALF, bounds: BOUND, spawn: { x: GROVE.x, z: GROVE.z + 28 }, grove: GROVE, waterY: WATER_Y, landmarks, occluders: V.flatMap(v => v.lod.flat()).filter((m, i) => true), casters,
    terrainAt: hm, heightAt: (x, z) => (onBridge(x, z) ? bridge.y : hm(x, z)), zoneAt: zoneOf, biomeAt: (x, z) => BIOMES[zoneOf(x, z)],
    walkable: (x, z) => inPoly(x, z, BOUND) && (onBridge(x, z) || hm(x, z) > WATER_Y - 0.35),
    get mist() { return mist; },
    setQuality(q) { Object.assign(gfx, typeof q === 'string' ? { preset: q, ...QUALITY[q] } : q); applyQuality(); },
    refreshShadows() { shadow.cx = 1e9; },
    setBridgeRepaired(b) { bridge.repaired = !!b; bridgeFix.setEnabled(!!b); },
    /** call once per frame after the camera has moved */
    update(camera, dt, o = {}) {
      time += dt; camPos.copyFrom(camera.globalPosition || camera.position);
      mist += ((biomeW(camPos.x, camPos.z, 2)) - mist) * Math.min(1, dt * 0.8);
      updateTiles(o.instant ? 1e9 : 2); updateGrass(o.instant ? 1e9 : streamBudget);
      const vm = camera.getViewMatrix(true), moved = Math.hypot(camPos.x - lastView.x, camPos.z - lastView.z);
      if (csm && sun && Math.hypot(camPos.x - shadow.cx, camPos.z - shadow.cz) > gfx.shS * 0.3) refreshShadow();
      else { const f = vm.m.slice(0, 16).map(v => Math.round(v * 400)).join(); if (shadowFrame || moved > 0.15 || f !== lastView.f || treeStats.l0 + treeStats.l1 + treeStats.l2 === 0) { frustum = B.Frustum.GetPlanes(vm.multiply(camera.getProjectionMatrix())); bucket(false); shadowFrame = false; lastView = { x: camPos.x, z: camPos.z, f }; } }
    },
    stats: () => ({ tiles: tiles.filter(t => t.far.isEnabled() || t.near?.isEnabled()).length, chunks: live.size, trees: { ...treeStats }, placed: NTREE, shadowRefreshes: shadowCount, grassCap: CAP }),
    dispose() { for (const m of all) m.dispose?.(); for (const v of V) for (const ms of v.lod) for (const m of ms) m.dispose(); for (const c of pool) c.mesh.dispose(); },
  };
  api.occluders = V.flatMap(v => v.lod.flat());
  newPool(); applyQuality(); return api;
}
