// Truffle Wood: world.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import { PBRCustomMaterial } from '@babylonjs/materials/custom/pbrCustomMaterial';
import { buildValley } from '../valley.js';
import { ZONES } from '../world.js';
import { st } from './state.js';
import { SUN_COL, SUN_DIR, csm, lin, scene, sun } from './scene.js';

// ---------- the 500 m valley (valley.js) around the grove. The grove's own content keeps its old local coordinates (centre 0,0, ground y 0)
// under groveNode, which sits at valley.grove on the valley's flat grove disc; saves, sim positions and colliders are unchanged.
// Every root node the game creates is moved under groveNode by sweep() (Babylon notifies onNewMeshAdded a tick later, too late for
// freezeWorldMatrix, so this is done by hand); nodes that exist after valley code ran (V) belong to the valley and stay world-space.
const valley = await buildValley(scene, { sun, shadow: csm, sunDir: SUN_DIR, quality: 'medium', groveClear: true });
const GX = valley.grove.x, GZ = valley.grove.z, GY = valley.terrainAt(GX, GZ);
const groveNode = new B.TransformNode('grove', scene); groveNode.position.set(GX, GY, GZ);
const valleyOwned = new Set(scene.rootNodes); let streamKick = true; Object.defineProperties(st, { streamKick: { get: () => streamKick, set: v => { streamKick = v; } } });
function sweep() { for (const n of [...scene.rootNodes]) { if (n === groveNode || valleyOwned.has(n) || n instanceof B.Camera) continue;
  const frozen = [n, ...n.getDescendants(false)].filter(d => d.isWorldMatrixFrozen); frozen.forEach(d => d.unfreezeWorldMatrix());
  n.parent = groveNode; frozen.forEach(d => d.freezeWorldMatrix()); } }
const V = f => { sweep(); const r = f(); for (const n of scene.rootNodes) valleyOwned.add(n); return r; };
const wx = x => x + GX, wz = z => z + GZ; // grove-local -> valley world
// valley.walkable() treats all ground below waterY - 0.35 as water, but the grove and the low land east of it sit at y -2.5..-3 with no water
// there (stuck at the grove's edge). Same rule, but "water" = the water mesh is actually under you (ray test, only on low ground).
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const _wr = new B.Ray(new B.Vector3(), new B.Vector3(0, -1, 0), 200);
function walkable(x, z) { if (!inPoly(x, z, valley.bounds)) return false; if (valley.heightAt(x, z) > valley.terrainAt(x, z) + 0.01) return true; // on the bridge deck
  if (valley.terrainAt(x, z) > valley.waterY - 0.35) return true; const wm = scene.getMeshByName('water'); if (!wm) return true; _wr.origin.set(x, 50, z); return !_wr.intersectsMesh(wm).hit; }
const groundAt = (x, z) => valley.heightAt(x + GX, z + GZ) - GY; // valley ground in grove-local height
const VQ = { low: 'low', medium: 'medium', high: 'high', ultra: 'high' }, FOG_BASE = { low: 110, medium: 140, high: 170, ultra: 170 };
const FOG_COL = new B.Color3(0.82, 0.52, 0.36), MIST_COL = new B.Color3(0.66, 0.62, 0.66);
const ZONE_NAME = Object.fromEntries(ZONES.map(z => [z.id, z.name])); ZONE_NAME[0] = 'The Wilds';

// ---------- material helper: PBR + wind sway + "sun shining through" ----------
const timeMats = [];
// ---------- ground breakup (owner: the ground read flat). Procedural, no assets. Refs: Ghibli/Kazuo Oga forest floors (big soft hue patches),
// BotW (grass takes the ground colour), A Short Hike (few flat tones, patchy), Sable (worn paths). Shared by ground, grass and path edges.
// groundTint(xz) multiplies the base albedo (owner: exaggerated): low-freq moss / dry olive / ochre bare / cool damp / reddish leaf-litter patches, mid-freq mottling (uDetail, 0 on Low), darker under canopies.
const GROUND_GLSL = `
float gh21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(gh21(i), gh21(i + vec2(1., 0.)), f.x), mix(gh21(i + vec2(0., 1.)), gh21(i + vec2(1., 1.)), f.x), f.y); }
vec3 groundTint(vec2 xz, float detail) {
  float a = gvn(xz * 0.13) * 0.6 + gvn(xz * 0.34 + 7.1) * 0.4, b = gvn(xz * 0.09 + 31.) * 0.65 + gvn(xz * 0.29 + 3.3) * 0.35;
  float e = gvn(xz * 0.2 + 57.) * 0.7 + gvn(xz * 0.55 + 5.) * 0.3, f = gvn(xz * 0.27 + 91.) * 0.6 + gvn(xz * 0.8 + 13.) * 0.4;
  vec3 c = vec3(1.);
  c = mix(c, vec3(0.40, 0.70, 0.32), smoothstep(0.5, 0.72, a));
  c = mix(c, vec3(1.75, 1.42, 0.52), smoothstep(0.5, 0.7, b));
  c = mix(c, vec3(1.70, 0.98, 0.48), smoothstep(0.36, 0.14, a));
  c = mix(c, vec3(0.52, 0.92, 1.25), smoothstep(0.58, 0.76, e) * 0.9);
  c = mix(c, vec3(1.55, 0.62, 0.42), smoothstep(0.64, 0.8, f) * 0.85);
  c *= mix(1., 0.62 + 0.76 * gvn(xz * 0.85 + 11.), detail);
  c *= mix(1., 0.8 + 0.4 * gvn(xz * 3.1 + 2.), detail * 0.8);
  float can = texture2D(uCanopy, (xz - vec2(${GX.toFixed(3)}, ${GZ.toFixed(3)})) / 100. + 0.5).r; // canopy map is grove-local
  c *= mix(vec3(1.), vec3(0.62, 0.66, 0.6), can);
  return c; }`;
const canopyTex = new B.DynamicTexture('canopyMap', { width: 256, height: 256 }, scene, false); canopyTex.wrapU = canopyTex.wrapV = B.Texture.CLAMP_ADDRESSMODE;
const groundMats = [];
// glow: three-style view-dependent backlight (looking toward the sun through thin things), added on top of Babylon's physical translucency
function pbr(name, { color = 0xffffff, rough = 0.95, translucent = 0, glow = 0, sway = null, swayTree = 0, tex = null, alpha = false, twoSided = false, emissive = null, wrap = 0, ground = null } = {}) {
  const m = new PBRCustomMaterial(name, scene);
  m.albedoColor = lin(color); m.metallic = 0; m.roughness = rough; m.environmentIntensity = 0;
  if (tex) { m.albedoTexture = tex; }
  if (alpha) { tex.hasAlpha = true; m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST; m.alphaCutOff = 0.5; m.useAlphaFromAlbedoTexture = true; }
  if (twoSided) { m.backFaceCulling = false; m.twoSidedLighting = true; }
  if (emissive) m.emissiveColor = emissive;
  if (translucent) { m.subSurface.isTranslucencyEnabled = true; m.subSurface.translucencyIntensity = translucent; m.subSurface.minimumThickness = 0; m.subSurface.maximumThickness = 0.05;
    m.subSurface.diffusionDistance = new B.Color3(1, 0.6, 0.3); m.subSurface.useAlbedoToTintTranslucency = true; }
  m.AddUniform('uTime', 'float', 0); m.AddUniform('uSunDir', 'vec3', SUN_DIR); m.AddUniform('uSunCol', 'vec3', SUN_COL);
  if (ground) { m.AddUniform('uCanopy', 'sampler2D', canopyTex); m.AddUniform('uDetail', 'float', 1); m.Fragment_Definitions(GROUND_GLSL); m.Fragment_Custom_Albedo(ground); groundMats.push(m); }
  if (sway) m.Vertex_After_WorldPosComputed(`
    float hh = clamp(position.y / ${sway.toFixed(2)}, 0., 1.); vec3 ip = finalWorld[3].xyz;
    worldPos.x += sin(uTime*1.6 + ip.x*0.35 + ip.z*0.25) * 0.05 * hh * hh;
    worldPos.z += cos(uTime*1.3 + ip.x*0.2) * 0.05 * hh * hh;
    vPositionW = worldPos.xyz;`);
  if (swayTree) m.Vertex_After_WorldPosComputed(` // ez-tree style leaf wind: tip of each leaf card moves, phase varies over the crown
    float wo = 6.28 * (sin(worldPos.x*0.21 + worldPos.y*0.13) * 0.5 + cos(worldPos.z*0.17 - worldPos.y*0.11) * 0.5);
    float w = 0.5*sin(uTime*0.5 + wo) + 0.3*sin(2.*uTime*0.5 + 1.3*wo) + 0.2*sin(5.*uTime*0.5 + 1.5*wo);
    worldPos.xz += uv.y * ${swayTree.toFixed(3)} * w;
    vPositionW = worldPos.xyz;`);
  // wrap: bend the shading normal toward the sun so a grazing sunset sun still lights the scene (stands in for three's toon ramp)
  if (wrap) m.Fragment_Before_Lights(`normalW = normalize(normalW + uSunDir * ${wrap.toFixed(2)});`);
  if (glow) m.Fragment_Before_FinalColorComposition(`
    float back = pow(max(dot(-viewDirectionW, uSunDir), 0.), 5.);
    finalDiffuse += surfaceAlbedo.rgb * uSunCol * back * shadow * ${glow.toFixed(2)};`);
  m.onBindObservable.add(() => { const e = m.getEffect(); if (e) { e.setFloat('uTime', time); if (ground) e.setFloat('uDetail', groundDetail); } });
  timeMats.push(m); return m;
}
let time = 0, groundDetail = 1; Object.defineProperties(st, { time: { get: () => time, set: v => { time = v; } }, groundDetail: { get: () => groundDetail, set: v => { groundDetail = v; } } });

// leaf canvases (same drawing as three version)
function leafCanvas(clump) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const leaf = (cx, cy, s, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.scale(s, s);
    x.beginPath(); x.moveTo(0, -60); x.bezierCurveTo(38, -40, 40, 20, 0, 60); x.bezierCurveTo(-40, 20, -38, -40, 0, -60); x.fillStyle = '#fff'; x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -50); x.lineTo(0, 58); x.stroke(); x.restore(); };
  if (!clump) leaf(128, 128, 1.9, 0);
  else for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 85; leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 0.55 + Math.random() * 0.3, Math.random() * 6.28); }
  const t = new B.Texture(c.toDataURL(), scene); t.anisotropicFilteringLevel = 8; return t;
}
const leafTex = leafCanvas(false);

export { FOG_BASE, FOG_COL, GX, GY, GZ, MIST_COL, V, VQ, ZONE_NAME, canopyTex, groundAt, groveNode, leafTex, pbr, sweep, time, valley, walkable, wx, wz };
