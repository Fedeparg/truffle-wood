// Valley materials: the game's toon look (wrap lighting, sun glow, translucency, wind sway) as PBRCustomMaterial, plus the GROUND material
// that blends the splat layers (grass / forest floor / leaf litter / dirt / sand / path / rock) with tiling textures (DESIGN §31).
import * as B from '@babylonjs/core';
import { PBRCustomMaterial } from '@babylonjs/materials/custom/pbrCustomMaterial';

export const lin = hex => B.Color3.FromHexString(typeof hex === 'number' ? '#' + hex.toString(16).padStart(6, '0') : hex).toLinearSpace();
export const WRAP = 1.5, GLOW = 1;

// ground layers: texture file (set by loader), tile size in metres (a second sample, rotated and scaled, hides repetition), toon tint (multiplier)
export const LAYERS = {
  grass: { tile: 18, tint: [1.45, 1.5, 1.05] }, forest: { tile: 15, tint: [2.2, 2.1, 1.5] }, leaves: { tile: 13, tint: [1.5, 1.35, 1.1] },
  dirt: { tile: 12, tint: [1.15, 1.1, 1] }, sand: { tile: 12, tint: [1, 1, 1] }, path: { tile: 8, tint: [1, 1, 1] }, rock: { tile: 9, tint: [1, 1, 1] },
};
const GROUND_GLSL = `
float gh21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(gh21(i), gh21(i + vec2(1., 0.)), f.x), mix(gh21(i + vec2(0., 1.)), gh21(i + vec2(1., 1.)), f.x), f.y); }
vec3 layerTx(sampler2D t, vec2 xz, float tile, vec3 tint) { // two samples (second rotated + scaled), blended by low-frequency noise: no visible tiling
  vec2 a = xz / tile, b = vec2(xz.x * 0.8776 - xz.y * 0.4794, xz.x * 0.4794 + xz.y * 0.8776) / (tile * 2.37) + 0.31;
  float m = smoothstep(0.3, 0.7, gvn(xz * 0.05 + 3.7));
  return pow(mix(texture2D(t, a).rgb, texture2D(t, b).rgb, m * 0.6), vec3(2.2)) * tint; }
vec3 rockTx(vec3 p, vec3 n) { // triplanar: no vertical stretching on steep slopes
  vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z + 1e-4;
  return layerTx(uRock, p.xz, uTile1.z, uTint6) * w.y + layerTx(uRock, p.zy + 7.3, uTile1.z, uTint6) * w.x + layerTx(uRock, p.xy + 3.1, uTile1.z, uTint6) * w.z; }
vec3 groundColor(vec2 xz, float wy, float detail, vec3 gN) {
  vec2 wuv = (xz + uExt) / (2. * uExt); vec4 sp = texture2D(uSplat, wuv); vec3 bio = texture2D(uBiome, wuv).rgb; float can = texture2D(uCanopy, wuv).r;
  float nA = gvn(xz * 0.7) * 0.6 + gvn(xz * 2.1) * 0.4, nB = gvn(xz * 0.11 + 9.), nC = gvn(xz * 0.045 + 21.);           // edge noise, patches, big patches
  vec3 c = layerTx(uGrass, xz, uTile0.x, uTint0);
  c = mix(c, layerTx(uForest, xz, uTile0.y, uTint1), clamp(bio.g * 0.9 + bio.b * 0.55, 0., 1.));                           // hollow + pines: forest floor
  c = mix(c, layerTx(uLeaves, xz, uTile0.z, uTint2), clamp(can * 0.85 + smoothstep(0.62, 0.8, nB) * 0.35, 0., 1.) * (1. - bio.g * 0.6)); // under trees and in patches: leaf litter
  float dirt = smoothstep(0.35, 0.65, sp.b + (nA - 0.5) * 0.6), rock = smoothstep(0.3, 0.6, sp.g + (nA - 0.5) * 0.5), path = smoothstep(0.25, 0.75, sp.r + (nA - 0.5) * 0.8);
  float sandy = dirt * (1. - smoothstep(0.1, 1.1, wy));                                                                    // the dirt channel low by the water reads as sand
  c = mix(c, layerTx(uDirt, xz, uTile0.w, uTint3), dirt * (1. - sandy)); c = mix(c, layerTx(uSand, xz, uTile1.x, uTint4), sandy);
  c = mix(c, rockTx(vec3(xz.x, wy, xz.y), gN), rock); c = mix(c, layerTx(uPath, xz, uTile1.y, uTint5), path);
  c *= mix(0.8, 1.2, nC) * mix(vec3(1.), vec3(1.06, 1., 0.9), smoothstep(0.4, 0.8, nB) * 0.5);                           // big soft colour patches (Ghibli floors)
  return c; }`;

export function makeMaterials(scene, st) { // st: { time, camPos, gfx, SUN_DIR, SUN_COL, groundDetail } (mutable, shared with the loader)
  const all = [];
  function pbr(name, { color = 0xffffff, rough = 0.95, translucent = 0, glow = 0, sway = null, swayAmp = 0.05, tex = null, alpha = false, twoSided = false, emissive = null, wrap = 0, albedoColor = null, vertexColors = false } = {}) {
    const m = new PBRCustomMaterial(name, scene); m.albedoColor = albedoColor || lin(color); m.metallic = 0; m.roughness = rough; m.environmentIntensity = 0;
    if (tex) m.albedoTexture = tex; if (alpha) { tex.hasAlpha = true; m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST; m.alphaCutOff = 0.5; m.useAlphaFromAlbedoTexture = true; }
    if (twoSided) { m.backFaceCulling = false; m.twoSidedLighting = true; } if (emissive) m.emissiveColor = emissive;
    if (translucent) { m.subSurface.isTranslucencyEnabled = true; m.subSurface.translucencyIntensity = translucent; m.subSurface.minimumThickness = 0; m.subSurface.maximumThickness = 0.05; m.subSurface.diffusionDistance = new B.Color3(1, 0.6, 0.3); m.subSurface.useAlbedoToTintTranslucency = true; }
    m.AddUniform('uTime', 'float', 0); m.AddUniform('uSunDir', 'vec3', st.SUN_DIR); m.AddUniform('uSunCol', 'vec3', st.SUN_COL);
    if (sway) m.Vertex_After_WorldPosComputed(`float hh = clamp(position.y / ${sway.toFixed(2)}, 0., 1.); vec3 ip = finalWorld[3].xyz;
      worldPos.x += sin(uTime*1.6 + ip.x*0.35 + ip.z*0.25) * ${swayAmp.toFixed(3)} * hh * hh; worldPos.z += cos(uTime*1.3 + ip.x*0.2) * ${swayAmp.toFixed(3)} * hh * hh; vPositionW = worldPos.xyz;`);
    if (wrap) m.Fragment_Before_Lights(`normalW = normalize(normalW + uSunDir * ${wrap.toFixed(2)});`);
    if (glow) m.Fragment_Before_FinalColorComposition(`float back = pow(max(dot(-viewDirectionW, uSunDir), 0.), 5.); finalDiffuse += surfaceAlbedo.rgb * uSunCol * back * shadow * ${glow.toFixed(2)};`);
    m.onBindObservable.add(() => { const e = m.getEffect(); if (e) e.setFloat('uTime', st.time); });
    all.push(m); return m;
  }
  // grass blades take the ground's colour (BotW): same groundColor() as the terrain
  const groundUniforms = (m, tex) => {
    m.AddUniform('uSplat', 'sampler2D', tex.splat); m.AddUniform('uBiome', 'sampler2D', tex.biome); m.AddUniform('uCanopy', 'sampler2D', tex.canopy);
    for (const [k, n] of [['grass', 'uGrass'], ['forest', 'uForest'], ['leaves', 'uLeaves'], ['dirt', 'uDirt'], ['sand', 'uSand'], ['path', 'uPath'], ['rock', 'uRock']]) m.AddUniform(n, 'sampler2D', tex[k]);
    m.AddUniform('uExt', 'float', st.EXT); m.AddUniform('uDetail', 'float', 1); m.AddUniform('uCam', 'vec3', new B.Vector3()); m.AddUniform('uGrassR', 'float', 42);
    m.AddUniform('uTile0', 'vec4', new B.Vector4(LAYERS.grass.tile, LAYERS.forest.tile, LAYERS.leaves.tile, LAYERS.dirt.tile)); m.AddUniform('uTile1', 'vec4', new B.Vector4(LAYERS.sand.tile, LAYERS.path.tile, LAYERS.rock.tile, 1));
    ['grass', 'forest', 'leaves', 'dirt', 'sand', 'path', 'rock'].forEach((k, i) => m.AddUniform('uTint' + i, 'vec3', new B.Vector3(...LAYERS[k].tint)));
    m.Fragment_Definitions(GROUND_GLSL);
    m.onBindObservable.add(() => { const e = m.getEffect(); if (e) { e.setFloat('uDetail', st.groundDetail); e.setVector3('uCam', st.camPos); e.setFloat('uGrassR', st.gfx.grassR);
      e.setVector4('uTile0', new B.Vector4(LAYERS.grass.tile, LAYERS.forest.tile, LAYERS.leaves.tile, LAYERS.dirt.tile)); e.setVector4('uTile1', new B.Vector4(LAYERS.sand.tile, LAYERS.path.tile, LAYERS.rock.tile, 1));
      ['grass', 'forest', 'leaves', 'dirt', 'sand', 'path', 'rock'].forEach((k, i) => e.setVector3('uTint' + i, new B.Vector3(...LAYERS[k].tint))); } });
  };
  function groundMaterial(tex, wrapK = WRAP) {
    const m = pbr('groundM', { color: 0xffffff, wrap: wrapK, tex: tex.white }); groundUniforms(m, tex);
    m.Fragment_Custom_Albedo(`vec3 gc = groundColor(vPositionW.xz, vPositionW.y, uDetail, normalW); float fd = smoothstep(uGrassR * 0.7, uGrassR * 1.4, distance(vPositionW.xz, uCam.xz)); gc *= mix(vec3(1.), vec3(1.08, 1.1, 0.9), fd); surfaceAlbedo = gc;`); return m; }
  function grassMaterial(tex) { const m = pbr('valleyGrassM', { twoSided: true, translucent: 0.3, glow: GLOW * 0.9, sway: 0.15, wrap: WRAP, tex: tex.white }); groundUniforms(m, tex);
    m.Fragment_Custom_Albedo(`vec3 gcg = groundColor(vPositionW.xz, vPositionW.y, uDetail, normalW); vec3 bg = texture2D(uBiome, (vPositionW.xz + uExt) / (2. * uExt)).rgb; float fo = clamp(bg.g * 0.9 + bg.b * 0.55, 0., 1.);
    surfaceAlbedo *= mix(mix(vec3(1.), gcg * vec3(1.45, 1.6, 0.9), 0.6), gcg * 1.25, fo * 0.75);`); return m; }
  return { pbr, groundMaterial, grassMaterial, all };
}
