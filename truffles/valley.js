// VALLEY: the 500 m Truffle Wood map, LOADED from the Blender-authored files in truffles/assets/map/ (DESIGN §31). The generator is retired (tools/map/).
//
//   const valley = await buildValley(scene, { sun, shadow, sunDir, quality: 'medium', groveClear: true });
//   each frame:  valley.update(camera, dtSeconds);
//
// opts: sun + shadow (DirectionalLight + ShadowGenerator: valley re-centres the ortho box on the camera), sunDir (direction TOWARD the sun), quality 'low'|'medium'|'high',
//   groveClear (default true: no valley grass inside the flat 36 m disc at the grove; the map has no trees there), groveSun (default true: trees whose shadow would
//   fall on the grove do not cast), bridgeRepaired (false). (opts.size and opts.density are gone: the map is baked.)
// returns the SAME API as before:
//   size, half, bounds, spawn {x,z}, grove {x,z,r}, waterY, landmarks {id:{x,z,y}}, heightAt (with the repaired bridge deck), terrainAt, zoneAt, biomeAt,
//   walkable, blocked(x,z,fromY?), slopeAt, SLOPE_MAX, deepWater (water surface more than 0.35 m above the ground, from the baked water levels),
//   colliders / collidersNear(x,z,r), mist, setQuality, refreshShadows, setBridgeRepaired, occluders, casters, update(camera, dt, {instant}), stats(), dispose(), warmMs.
// NEW: setGroundTextures({grass:url,...}), groundLayers (tile size + tint per layer, edit then it applies live), map (the map.json meta).
// Everything the valley creates hangs under ONE root node ('valleyRoot'), so the game's root sweep never moves it.
import * as B from '@babylonjs/core';
import * as W from './world.js';
import { makeMaterials, LAYERS, lin } from './valley/materials.js';
import { fetchJson, fetchBuf, loadPng, mapUrl, textureUrl, parseMapGlb, meshFromGlb, loadModel } from './valley/data.js';
import { parseHeightfield, maskSampler, SLOPE_MAX } from './valley/heightfield.js';
import { createTerrain } from './valley/terrain.js';
import { createInstances } from './valley/instances.js';
import { createGrass } from './valley/grass.js';
import { biomeGrid, inPoly } from './valley/util.js';
import { makeWaterMaterial, makeMountainMaterial } from './valley/water.js';

export const QUALITY = { // grass radius / density, mid = distance of the full-detail trees, shadow radius
  low: { grass: 0.55, grassR: 32, shSize: 2048, shS: 32, near: 28, mid: 70, detail: 0 },
  medium: { grass: 0.8, grassR: 42, shSize: 2048, shS: 40, near: 36, mid: 90, detail: 1 },
  high: { grass: 1, grassR: 50, shSize: 4096, shS: 48, near: 46, mid: 115, detail: 1 },
};
const BIOMES = ['wilds', 'beech-oak', 'riverside', 'hollow', 'pines'];

export async function buildValley(scene, opts = {}) {
  const t0 = performance.now(), sun = opts.sun, csm = opts.shadow, SUN_DIR = (opts.sunDir || new B.Vector3(-0.32, 0.14, -1)).clone().normalize(), groveClear = opts.groveClear !== false;
  const gfx = Object.assign({ preset: 'medium' }, QUALITY[opts.quality || 'medium']), st = { time: 0, camPos: new B.Vector3(), aheadPos: { x: 0, z: 0 }, gfx, SUN_DIR, SUN_COL: new B.Color3(1, 0.7, 0.4), groundDetail: 1, root: null, EXT: 0 };
  const root = st.root = new B.TransformNode('valleyRoot', scene), all = [];
  const [meta, hbuf, splat, gmask, placements, colliders] = await Promise.all([fetchJson('map.json'), fetchBuf('heightmap.bin'), loadPng('splat.png'), loadPng('grassmask.png'), fetchJson('placements.json'), fetchJson('colliders.json')]);
  const EXT = st.EXT = meta.ext, hf = parseHeightfield(meta, hbuf), hm = hf.hm, BOUND = W.BOUNDARY, GROVE = { x: meta.grove.x, z: meta.grove.z, r: 36 };
  // ---------- textures: splat + biome + canopy (world-mapped, row 0 = north), ground layers (tiling)
  const raw = (data, n, name, mip = true) => { const t = new B.RawTexture(data, n, n, B.Constants.TEXTUREFORMAT_RGBA, scene, mip, false, mip ? B.Texture.TRILINEAR_SAMPLINGMODE : B.Texture.BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE; t.name = name; return t; };
  const BN = 256, BD = biomeGrid(W.ZONES, EXT, BN), biomeTex = raw(BD, BN, 'biome', false), white = raw(new Uint8Array([255, 255, 255, 255]), 1, 'white', false);
  const splatTex = raw(new Uint8Array(splat.data), splat.n, 'splat'), CN = 1024, canopyData = new Uint8Array(CN * CN * 4), canopyTex = raw(canopyData, CN, 'canopy', false);
  const layerTex = {}, waits = []; const setLayer = (k, url) => { const t = new B.Texture(url, scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = B.Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; layerTex[k]?.dispose(); layerTex[k] = t; waits.push(new Promise(r => t.onLoadObservable.addOnce(r))); return t; };
  for (const k of Object.keys(LAYERS)) setLayer(k, textureUrl(k === 'grass' ? 'grass' : k));
  await Promise.all(waits); // (layer textures that do not exist as a file yet fall back to the grass one)
  const tex = { splat: splatTex, biome: biomeTex, canopy: canopyTex, white, get grass() { return layerTex.grass; }, get forest() { return layerTex.forest; }, get leaves() { return layerTex.leaves; }, get dirt() { return layerTex.dirt; }, get sand() { return layerTex.sand; }, get path() { return layerTex.path; }, get rock() { return layerTex.rock; } };
  const mats = makeMaterials(scene, st), groundMat = mats.groundMaterial(tex), grassMat = mats.grassMaterial(tex);
  // ---------- terrain (all LOD2 tiles up front), water, instances, grass
  const terrain = await createTerrain(scene, { meta, mat: groundMat, shadow: csm, root, st });
  const wg = parseMapGlb(await fetchBuf('water.glb')), water = meshFromGlb(scene, wg, 'water'), wm = makeWaterMaterial(scene, hf, st);
  water.material = wm; water.alphaIndex = 10; water.isPickable = false; water.alwaysSelectAsActiveMesh = true; water.parent = root; water.freezeWorldMatrix();
  const mtn = meshFromGlb(scene, parseMapGlb(await fetchBuf('mountains.glb')), 'mountains'); mtn.material = makeMountainMaterial(scene); mtn.isPickable = false; mtn.alwaysSelectAsActiveMesh = true; mtn.parent = root; mtn.freezeWorldMatrix(); mtn.applyFog = false;
  const inst = await createInstances(scene, { placements, colliders, pbr: mats.pbr, shadow: csm, root, st, opts: { sunDir: SUN_DIR, grove: GROVE, groveClear, groveSun: opts.groveSun } });
  for (const [x, z, r] of inst.canopy) { const cx = (x + EXT) / (2 * EXT) * CN, cy = (z + EXT) / (2 * EXT) * CN, R = Math.max(2, r * 1.15 / (2 * EXT) * CN); // soft canopy discs (row 0 = north)
    for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(CN - 1, Math.ceil(cy + R)); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(CN - 1, Math.ceil(cx + R)); i++) { const d = Math.hypot(i - cx, j - cy) / R; if (d < 1) { const v = Math.round(255 * 0.85 * (1 - d * d)), o = (j * CN + i) * 4; if (v > canopyData[o]) canopyData[o] = v; } } }
  for (let o = 3; o < canopyData.length; o += 4) canopyData[o] = 255; canopyTex.update(canopyData);
  const biomeAtTex = (x, z, k) => { const c = Math.floor((x + EXT) / (2 * EXT) * BN), r = Math.floor((z + EXT) / (2 * EXT) * BN); return c < 0 || r < 0 || c >= BN || r >= BN ? 0 : BD[(r * BN + c) * 4 + k] / 255; };
  const dens = maskSampler(gmask.data, gmask.n, EXT, 1, 4), grass = createGrass(scene, grassMat, { density: (x, z) => groveClear && Math.hypot(x - GROVE.x, z - GROVE.z) < GROVE.r - 2 ? 0 : dens(x, z), meshH: hm, tall: (x, z) => 1 + 0.6 * biomeAtTex(x, z, 0) }, st);
  // ---------- bridge: custom/Bridge_Plank(.Broken).glb at the baked spot; the deck is walkable once repaired
  const BR = meta.bridge, bridge = { repaired: !!opts.bridgeRepaired }, brMeshes = { broken: [], repaired: [] };
  for (const key of ['broken', 'repaired']) { const mod = await loadModel(scene, BR[key]), [x, y, z, qx, qy, qz, qw, sx, sy, sz] = BR.t;
    mod.parts.forEach((p, i) => { const m = new B.Mesh(`bridge_${key}_${i}`, scene); p.vd.applyToMesh(m); const c = p.color.clone(); c.r = Math.min(1, c.r * 2); c.g = Math.min(1, c.g * 2); c.b = Math.min(1, c.b * 2); m.material = mats.pbr(`bridgeM_${key}_${i}`, { albedoColor: c, tex: p.tex, wrap: 0.8, rough: 0.9 });
      m.position.set(x, y, z); m.rotationQuaternion = new B.Quaternion(qx, qy, qz, qw); m.scaling.set(sx, sy, sz); m.parent = root; m.receiveShadows = true; m.isPickable = false; m.freezeWorldMatrix(); brMeshes[key].push(m); all.push(m); if (csm) { csm.addShadowCaster(m); inst.casters.push(m); } }); }
  const showBridge = () => { brMeshes.broken.forEach(m => m.setEnabled(!bridge.repaired)); brMeshes.repaired.forEach(m => m.setEnabled(bridge.repaired)); }; showBridge();
  const onBridge = (x, z) => bridge.repaired && (() => { const dx = x - BR.x, dz = z - BR.z, u = dx * BR.ax + dz * BR.az, v = -dx * BR.az + dz * BR.ax; return Math.abs(u) < BR.L / 2 && Math.abs(v) < BR.wid / 2 + 0.3; })();
  const landmarks = { bridge: { x: BR.x, z: BR.z, y: BR.y } }; for (const l of W.LANDMARKS) landmarks[l.id === 'hollowTree' ? 'hollowTree' : l.id] = { x: l.at[0], z: l.at[1], y: hm(l.at[0], l.at[1]) };
  landmarks.waterfall.y = meta.waterY;
  // ---------- streaming focus, shadows
  const aheadPos = st.aheadPos, lastCam = { x: 1e9, z: 1e9 };
  function trackAhead(dt) { const px = st.camPos.x, pz = st.camPos.z; if (lastCam.x < 1e8 && dt > 0) { const vx = (px - lastCam.x) / dt, vz = (pz - lastCam.z) / dt, sp = Math.hypot(vx, vz), k = sp > 0.5 ? Math.min(14, sp * 1.2) / sp : 0; aheadPos.x += (px + vx * k - aheadPos.x) * Math.min(1, dt * 4); aheadPos.z += (pz + vz * k - aheadPos.z) * Math.min(1, dt * 4); } else { aheadPos.x = px; aheadPos.z = pz; } lastCam.x = px; lastCam.z = pz; }
  const SUNH = new B.Vector3(SUN_DIR.x, 0, SUN_DIR.z).normalize(), PERP = new B.Vector3(SUNH.z, 0, -SUNH.x), shadow = { cx: 1e9, cz: 1e9, SUNH, PERP };
  const sz = SUN_DIR, zA = sz.clone().normalize(), xA = B.Vector3.Cross(B.Vector3.Up(), zA).normalize(), yA = B.Vector3.Cross(zA, xA); // sun's view axes (for the ortho box)
  if (sun) { sun.autoUpdateExtends = false; sun.autoCalcShadowZBounds = false; }
  let frustum = null, lastView = { x: 1e9, z: 1e9, f: null }, shadowFrame = false, shadowCount = 0, mist = 0;
  const bctx = () => ({ camPos: st.camPos, ahead: aheadPos, frustum, gfx, fogEnd: scene.fogEnd, shadow });
  function refreshShadow() { const S = gfx.shS, cx = Math.round(st.camPos.x / 2) * 2, cz = Math.round(st.camPos.z / 2) * 2; shadow.cx = cx; shadow.cz = cz; const D = S + 110;
    sun.position.set(cx + SUN_DIR.x * D, SUN_DIR.y * D + 6, cz + SUN_DIR.z * D); sun.shadowMinZ = 10; sun.shadowMaxZ = D + S + 60; let mx = 0, my = 0;
    for (const x of [-S, S]) for (const y of [-12, 30]) for (const z of [-S, S]) { const p = new B.Vector3(x, y, z); mx = Math.max(mx, Math.abs(B.Vector3.Dot(p, xA))); my = Math.max(my, Math.abs(B.Vector3.Dot(p, yA))); }
    sun.orthoLeft = -mx; sun.orthoRight = mx; sun.orthoBottom = -my; sun.orthoTop = my; inst.bucket(true, bctx()); shadowFrame = true; shadowCount++; csm.getShadowMap().refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE; }
  function applyQuality() { st.groundDetail = gfx.detail; if (csm) { const sm = csm.getShadowMap(); if (sm.getSize().width !== gfx.shSize) sm.resize(gfx.shSize); } if (grass.cap() !== Math.round(256 * 44 * gfx.grass)) grass.newPool(); shadow.cx = 1e9; lastView.x = 1e9; }
  const slopeAt = hf.slopeAt, deepWater = hf.deepWater, zoneOf = W.zoneAt ? (x, z) => W.zoneAt([x, z]) : () => 0;
  const api = {
    size: 500, half: 250, bounds: BOUND, spawn: { x: GROVE.x, z: GROVE.z + 28 }, grove: GROVE, waterY: meta.waterY, landmarks, map: meta, groundLayers: LAYERS, root,
    terrain, occluders: inst.all, casters: [...inst.casters, ...terrain.casters],
    terrainAt: hm, heightAt: (x, z) => (onBridge(x, z) ? BR.y : hm(x, z)), zoneAt: zoneOf, biomeAt: (x, z) => BIOMES[zoneOf(x, z)],
    walkable: (x, z) => inPoly(x, z, BOUND) && (onBridge(x, z) || (!deepWater(x, z) && slopeAt(x, z) <= SLOPE_MAX)), deepWater, slopeAt, SLOPE_MAX,
    // blocked(x, z, fromY?): true if a player may NOT stand at (x, z): not walkable, or (with fromY = feet height) ground more than 1 m above the feet.
    blocked: (x, z, fromY) => !api.walkable(x, z) || (fromY != null && !onBridge(x, z) && hm(x, z) > fromY + 1),
    colliders: inst.colList, collidersNear: inst.collidersNear,
    get mist() { return mist; },
    setQuality(q) { Object.assign(gfx, typeof q === 'string' ? { preset: q, ...QUALITY[q] } : q); applyQuality(); },
    refreshShadows() { shadow.cx = 1e9; },
    setBridgeRepaired(b) { bridge.repaired = !!b; showBridge(); },
    setGroundTextures(map) { for (const [k, url] of Object.entries(map)) setLayer(k, url); },
    update(camera, dt, o = {}) {
      st.time += dt; st.camPos.copyFrom(camera.globalPosition || camera.position); if (camera.maxZ < 1800) camera.maxZ = 1800; // the layered mountains are 350-900 m away mist += (biomeAtTex(st.camPos.x, st.camPos.z, 2) - mist) * Math.min(1, dt * 0.8);
      trackAhead(o.instant ? 0 : dt); terrain.update(st.camPos, aheadPos); grass.update(o.instant ? 1e9 : 1, dt);
      const vm = camera.getViewMatrix(true), moved = Math.hypot(st.camPos.x - lastView.x, st.camPos.z - lastView.z), f = vm.m.slice(0, 16).map(v => Math.round(v * 400)).join(); let st2 = inst.stats();
      if (csm && sun && Math.hypot(st.camPos.x - shadow.cx, st.camPos.z - shadow.cz) > gfx.shS * 0.3) { frustum = B.Frustum.GetPlanes(vm.multiply(camera.getProjectionMatrix())); lastView = { x: st.camPos.x, z: st.camPos.z, f }; refreshShadow(); }
      else if (shadowFrame || moved > 0.15 || f !== lastView.f || st2.l0 + st2.l1 === 0) { frustum = B.Frustum.GetPlanes(vm.multiply(camera.getProjectionMatrix())); inst.bucket(false, bctx()); shadowFrame = false; lastView = { x: st.camPos.x, z: st.camPos.z, f }; }
    },
    stats: () => ({ tiles: terrain.tiles.length, terrain: terrain.stats(), chunks: grass.count(), trees: inst.stats(), placed: inst.count, shadowRefreshes: shadowCount, grassCap: grass.cap() }),
    dispose() { terrain.dispose(); inst.dispose(); grass.dispose(); all.forEach(m => m.dispose()); water.dispose(); mtn.dispose(); root.dispose(); },
  };
  if (csm) csm.getShadowMap().onAfterRenderObservable.add(() => { if (shadowFrame && frustum) { shadowFrame = false; inst.bucket(false, bctx()); } }); // the shadow pass used the caster-only buffers: put the camera's back before the main pass
  // compile the instance + ground materials now so nothing stalls a frame later
  { const ms = []; for (const m of inst.all) if (m.material) ms.push([m.material, m]); await Promise.all(ms.slice(0, 60).map(([mat, m]) => new Promise(res => { const to = setTimeout(res, 6000); try { mat.forceCompilation(m, () => { clearTimeout(to); res(); }, { useInstances: true }); } catch (e) { clearTimeout(to); res(); } }))); }
  applyQuality(); api.warmMs = Math.round(performance.now() - t0); return api;
}
