// Truffle Wood look test, Babylon.js port of truffles/main.js (engine comparison).
// Geometry (truffles, ez-tree oaks, grass blade, leaf cards) is generated with three.js and converted to Babylon VertexData.
import * as B from '@babylonjs/core';
import { PBRCustomMaterial } from '@babylonjs/materials/custom/pbrCustomMaterial';
import { SkyMaterial } from '@babylonjs/materials/sky/skyMaterial';
import * as THREE from 'three';
import { Tree } from '@dgreenheck/ez-tree';
import { makeTruffleGeometry } from './truffle.js';

const canvas = document.getElementById('c');
const engine = new B.Engine(canvas, false, { stencil: true, powerPreference: 'high-performance' }, false);
engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2));
const scene = new B.Scene(engine);
scene.useRightHandedSystem = true; // same coordinates as three.js
const params = new URLSearchParams(location.search);
const WRAP = +(params.get('wrap') ?? 1.5);
const GLOW = params.has('noglow') ? 0 : 1; // ?noglow: only Babylon's physical subsurface translucency, no hand-written backlight

// three.js colours are linear after hex decode; Babylon PBR works in linear too
const lin = (h) => { const c = new THREE.Color(h); return new B.Color3(c.r, c.g, c.b); };
// THREE.BufferGeometry -> Babylon mesh
function toMesh(name, g) {
  const vd = new B.VertexData(), a = g.attributes;
  vd.positions = Array.from(a.position.array);
  if (a.normal) vd.normals = Array.from(a.normal.array);
  if (a.uv) vd.uvs = Array.from(a.uv.array);
  if (a.color) { const c = a.color.array, n = a.color.itemSize, out = new Float32Array(a.color.count * 4);
    for (let i = 0; i < a.color.count; i++) { out[i * 4] = c[i * n]; out[i * 4 + 1] = c[i * n + 1]; out[i * 4 + 2] = c[i * n + 2]; out[i * 4 + 3] = n === 4 ? c[i * n + 3] : 1; }
    vd.colors = out; }
  const idx = g.index ? Array.from(g.index.array) : Array.from({ length: a.position.count }, (_, i) => i);
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } // three CCW-front -> Babylon front in RH mode
  vd.indices = idx;
  const m = new B.Mesh(name, scene); vd.applyToMesh(m); return m;
}
// thin instances from a list of three Matrix4 (same memory layout as Babylon matrices)
function setInstances(mesh, mats, dynamic = false) {
  const buf = new Float32Array(mats.length * 16); mats.forEach((m, i) => buf.set(m.elements, i * 16));
  mesh.thinInstanceSetBuffer('matrix', buf, 16, !dynamic); return buf;
}
const o = new THREE.Object3D();
const mat4 = (p, r, s) => { o.position.copy(p); o.rotation.copy(r); typeof s === 'number' ? o.scale.setScalar(s) : o.scale.copy(s); o.updateMatrix(); return o.matrix.clone(); };

// ---------- camera ----------
const cam = new B.FreeCamera('cam', new B.Vector3(0, 1.6, 8), scene);
cam.fov = 60 * Math.PI / 180; cam.minZ = 0.05; cam.maxZ = 300; cam.inputs.clear();

// ---------- sun, sky, fog ----------
const SUN_DIR = new B.Vector3(-0.32, 0.14, -1).normalize();
const SUN_COL = lin(0xffb46a);
let sky;
if (params.get('sky') === 'preetham') { // Babylon's built-in physical sky
  const sm = new SkyMaterial('sky', scene); sm.backFaceCulling = false;
  sm.useSunPosition = true; sm.sunPosition = SUN_DIR.scale(100); sm.turbidity = 12; sm.rayleigh = 3; sm.luminance = 0.6; sm.mieCoefficient = 0.008; sm.mieDirectionalG = 0.85;
  sky = B.MeshBuilder.CreateSphere('sky', { diameter: 400, segments: 32, sideOrientation: B.Mesh.BACKSIDE }, scene); sky.material = sm;
} else { // the same hand-tuned sunset gradient as the three.js version
  B.Effect.ShadersStore.skyVertexShader = `precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 p;
    void main(){ p = normalize(position); gl_Position = worldViewProjection * vec4(position, 1.); }`;
  B.Effect.ShadersStore.skyFragmentShader = `precision highp float; uniform vec3 uSun; varying vec3 p;
    void main(){ float y = p.y; float s = max(dot(p, uSun), 0.);
      vec3 c = mix(vec3(0.95,0.5,0.24), vec3(0.85,0.45,0.48), smoothstep(0.0,0.2,y));
      c = mix(c, vec3(0.3,0.38,0.55), smoothstep(0.15,0.6,y));
      c = mix(vec3(0.9,0.6,0.42), c, smoothstep(-0.05,0.02,y));
      c += vec3(1.0,0.55,0.25) * pow(s, 12.) * 0.55;
      gl_FragColor = vec4(c, 1.); }`;
  const sm = new B.ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'uSun'] });
  sm.setVector3('uSun', SUN_DIR); sm.backFaceCulling = false; sm.disableDepthWrite = true;
  sky = B.MeshBuilder.CreateSphere('sky', { diameter: 400, segments: 32 }, scene); sky.material = sm;
}
sky.infiniteDistance = true; sky.isPickable = false; sky.applyFog = false;
const sunDisc = B.MeshBuilder.CreateSphere('sunDisc', { diameter: 12, segments: 24 }, scene);
{ const m = new B.StandardMaterial('sunM', scene); m.disableLighting = true; m.emissiveColor = lin(0xfff0c8).scale(1.6); m.fogEnabled = false; sunDisc.material = m; sunDisc.applyFog = false; }
scene.fogMode = B.Scene.FOGMODE_LINEAR; scene.fogStart = 18; scene.fogEnd = 90; scene.fogColor = new B.Color3(0.82, 0.52, 0.36); // three uses 0xd98a5a; matched to the sky's horizon colour here so the far ground melts into the sky instead of a red band
scene.clearColor = new B.Color4(0.9, 0.6, 0.42, 1);

// hemi is created first so the sun is the last light: after the light loop the shader's `shadow` holds the sun's shadow (used by the backlight glow)
const hemi = new B.HemisphericLight('hemi', new B.Vector3(0, 1, 0), scene);
hemi.diffuse = lin(0x9fb0e0); hemi.groundColor = lin(0x5a4a2a); hemi.specular = B.Color3.Black(); hemi.intensity = 0.9;
const sun = new B.DirectionalLight('sun', SUN_DIR.scale(-1), scene);
sun.diffuse = SUN_COL; sun.specular = SUN_COL; sun.intensity = 3.2;

const csm = new B.CascadedShadowGenerator(2048, sun);
csm.numCascades = 3; csm.lambda = 0.85; csm.shadowMaxZ = 70; csm.stabilizeCascades = true; csm.autoCalcDepthBounds = false;
csm.usePercentageCloserFiltering = true; csm.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
csm.bias = 0.002; csm.normalBias = 0.02; csm.darkness = 0.15; csm.transparencyShadow = false;

// ---------- material helper: PBR + wind sway + "sun shining through" ----------
const timeMats = [];
// glow: three-style view-dependent backlight (looking toward the sun through thin things), added on top of Babylon's physical translucency
function pbr(name, { color = 0xffffff, rough = 0.95, translucent = 0, glow = 0, sway = null, swayTree = 0, tex = null, alpha = false, twoSided = false, emissive = null, wrap = 0 } = {}) {
  const m = new PBRCustomMaterial(name, scene);
  m.albedoColor = lin(color); m.metallic = 0; m.roughness = rough; m.environmentIntensity = 0;
  if (tex) { m.albedoTexture = tex; }
  if (alpha) { tex.hasAlpha = true; m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST; m.alphaCutOff = 0.5; m.useAlphaFromAlbedoTexture = true; }
  if (twoSided) { m.backFaceCulling = false; m.twoSidedLighting = true; }
  if (emissive) m.emissiveColor = emissive;
  if (translucent) { m.subSurface.isTranslucencyEnabled = true; m.subSurface.translucencyIntensity = translucent; m.subSurface.minimumThickness = 0; m.subSurface.maximumThickness = 0.05;
    m.subSurface.diffusionDistance = new B.Color3(1, 0.6, 0.3); m.subSurface.useAlbedoToTintTranslucency = true; }
  m.AddUniform('uTime', 'float', 0); m.AddUniform('uSunDir', 'vec3', SUN_DIR); m.AddUniform('uSunCol', 'vec3', SUN_COL);
  if (sway) m.Vertex_After_WorldPosComputed(`
    float hh = clamp(position.y / ${sway.toFixed(2)}, 0., 1.); vec3 ip = finalWorld[3].xyz;
    worldPos.x += sin(uTime*1.6 + ip.x*0.35 + ip.z*0.25) * 0.09 * hh * hh;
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
  m.onBindObservable.add(() => { const e = m.getEffect(); if (e) e.setFloat('uTime', time); });
  timeMats.push(m); return m;
}
let time = 0;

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

// ---------- ground + grass ----------
const R = 40;
const groundGeo = new THREE.CircleGeometry(R + 60, 96); groundGeo.rotateX(-Math.PI / 2);
const ground = toMesh('ground', groundGeo); ground.material = pbr('groundM', { color: 0x7c8a3a, wrap: WRAP }); ground.receiveShadows = true;

const bladeGeo = (() => { const g = new THREE.BufferGeometry(), w = 0.05, h = 0.3;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, h * 0.5, 0, w * 0.6, h * 0.5, 0, 0, h, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(15).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const dark = new THREE.Color(0x56622a), mid = new THREE.Color(0x8f9a3e), tip = new THREE.Color(0xd8c86a);
  g.setAttribute('color', new THREE.Float32BufferAttribute([...dark.toArray(), ...dark.toArray(), ...mid.toArray(), ...mid.toArray(), ...tip.toArray()], 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); return g; })();
const GRASS = +(params.get('grass') || 170000);
const grass = toMesh('grass', bladeGeo);
grass.material = pbr('grassM', { twoSided: true, translucent: 0.3, glow: GLOW * 0.9, sway: 0.32, wrap: WRAP });
grass.receiveShadows = true; grass.alwaysSelectAsActiveMesh = true; grass.isPickable = false;

// ---------- trees: ez-tree oaks, converted ----------
const TREE_TINTS = [0xff8a3a, 0xffb347, 0xe0502e, 0xffc860];
const imgSrc = (t) => t.image?.src || t.source?.data?.src;
const trees3 = TREE_TINTS.map((tint, k) => {
  const t = new Tree(); t.loadPreset(k % 2 ? 'Oak Medium' : 'Oak Large'); t.options.seed = 1000 + k * 77;
  t.options.leaves.tint = tint; t.options.bark.tint = 0xc8b8a8; t.generate(); return t; });
// three's TextureLoader only sets texture.image once loaded: wait for the ez-tree data URLs
await new Promise(res => { const ok = () => trees3.every(t => imgSrc(t.leavesMesh.material.map) && imgSrc(t.branchesMesh.material.map)) ? res() : setTimeout(ok, 20); ok(); });
const treeVariants = trees3.map((t, k) => { const tint = TREE_TINTS[k];
  const h = new THREE.Box3().setFromObject(t).max.y;
  const lm3 = t.leavesMesh.material, bm3 = t.branchesMesh.material;
  const leafT = new B.Texture(imgSrc(lm3.map), scene); leafT.anisotropicFilteringLevel = 8;
  const leaves = toMesh('treeLeaves' + k, t.leavesMesh.geometry);
  leaves.material = pbr('treeLeavesM' + k, { color: tint, tex: leafT, alpha: true, twoSided: true, translucent: 0.4, glow: GLOW * 1.3, swayTree: 0.18, emissive: lin(tint).scale(0.12), wrap: WRAP * 0.6 });
  const barkT = new B.Texture(imgSrc(bm3.map), scene); barkT.vScale = bm3.map.repeat.y; barkT.uScale = bm3.map.repeat.x;
  const branches = toMesh('treeBark' + k, t.branchesMesh.geometry);
  const bm = pbr('treeBarkM' + k, { color: 0xc8b8a8, tex: barkT, rough: 0.9, emissive: lin(0x2a1d14), wrap: WRAP * 0.4 });
  if (bm3.normalMap) { const n = new B.Texture(imgSrc(bm3.normalMap), scene); n.vScale = barkT.vScale; n.uScale = barkT.uScale; bm.bumpTexture = n; }
  branches.material = bm;
  for (const m of [leaves, branches]) { m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; csm.addShadowCaster(m); }
  return { h, leaves, branches, mats: [] };
});
const trees = [];
const spots = [[-6, -10], [3, -14], [9, -8], [-12, -18], [0, -24], [14, -20], [-18, -8], [20, -4], [-4, -32], [10, -32], [-22, -26], [24, -16], [-26, 4], [26, 10]];
spots.forEach(([x, z], i) => {
  const v = treeVariants[i % treeVariants.length], s = (7 + Math.random() * 2.5) / v.h;
  v.mats.push(mat4(new THREE.Vector3(x, 0, z), new THREE.Euler(0, Math.random() * 6.28, 0), s));
  trees.push({ pos: new THREE.Vector3(x, 0, z), crown: new THREE.Vector3(x, v.h * s * 0.72, z), crownR: v.h * s * 0.3 });
});
for (const v of treeVariants) { setInstances(v.leaves, v.mats); setInstances(v.branches, v.mats); }

// ---------- truffles: small, half-buried, clustered under the trees ----------
const VARIANTS = 6; const INK_CULL = false;
const tMat = pbr('truffleM', { rough: 0.55, wrap: WRAP * 0.3 });
const ink = new B.StandardMaterial('ink', scene); ink.disableLighting = true; ink.emissiveColor = lin(0x1a0f08); ink.cullBackFaces = INK_CULL; // back-face hull outline
const truffleSpots = [];
for (const [x, z] of spots) for (let i = 0; i < 28; i++) { const a = Math.random() * 6.28, r = 0.7 + Math.pow(Math.random(), 0.8) * 3.2; truffleSpots.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
for (let i = 0; i < 14; i++) truffleSpots.push([(Math.random() - 0.5) * 3, 3 + Math.random() * 2.5]);
const per = Math.ceil(truffleSpots.length / VARIANTS);
const dirtGeo = new THREE.CircleGeometry(0.22, 14); dirtGeo.rotateX(-Math.PI / 2);
const dirt = toMesh('dirt', dirtGeo); dirt.material = pbr('dirtM', { color: 0x4a3322, wrap: WRAP }); dirt.receiveShadows = true; dirt.alwaysSelectAsActiveMesh = true;
dirt.material.zOffset = -2;
const dirtMats = [];
for (let v = 0; v < VARIANTS; v++) {
  const g = makeTruffleGeometry(v + 1, 5).toNonIndexed(); g.computeVertexNormals();
  const list = truffleSpots.slice(v * per, (v + 1) * per), tm = [], im = [];
  list.forEach(([x, z]) => { const s = 0.08 * (0.85 + Math.random() * 0.35), r = new THREE.Euler(Math.random(), Math.random() * 6.28, Math.random());
    tm.push(mat4(new THREE.Vector3(x, s * 0.45, z), r, s)); im.push(mat4(new THREE.Vector3(x, s * 0.45, z), r, s * 1.05));
    dirtMats.push(mat4(new THREE.Vector3(x, 0.004, z), new THREE.Euler(), 1 + Math.random() * 0.3)); });
  const m = toMesh('truffle' + v, g); m.material = tMat; setInstances(m, tm); m.alwaysSelectAsActiveMesh = true; m.receiveShadows = true; csm.addShadowCaster(m);
  const mi = toMesh('truffleInk' + v, g); mi.material = ink; setInstances(mi, im); mi.alwaysSelectAsActiveMesh = true;
}
setInstances(dirt, dirtMats);

// grass blades, skipping any within 0.3 m of a truffle (keeps them visible)
{ const cell = new Map(), key = (x, z) => `${Math.floor(x)},${Math.floor(z)}`;
  for (const [x, z] of truffleSpots) { const k = key(x, z); (cell.get(k) || cell.set(k, []).get(k)).push([x, z]); }
  const mats = new Float32Array(GRASS * 16), cols = new Float32Array(GRASS * 4), tint = new THREE.Color(); let n = 0;
  outer: for (let i = 0; i < GRASS; i++) {
    const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.7) * R, px = Math.cos(a) * r, pz = Math.sin(a) * r;
    const rx = (Math.random() - 0.5) * 0.4, ry = Math.random() * 6.28, rz = (Math.random() - 0.5) * 0.4, sy = 0.5 + Math.random() * 0.6;
    tint.setHSL(0.17 + (Math.random() - 0.5) * 0.06, 0.5, 0.45 + Math.random() * 0.15).multiplyScalar(1.4);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const [x, z] of cell.get(key(px + dx, pz + dz)) || []) if ((px - x) ** 2 + (pz - z) ** 2 < 0.09) continue outer;
    o.position.set(px, 0, pz); o.rotation.set(rx, ry, rz); o.scale.set(1, sy, 1); o.updateMatrix();
    mats.set(o.matrix.elements, n * 16); cols.set([tint.r, tint.g, tint.b, 1], n * 4); n++;
  }
  grass.thinInstanceSetBuffer('matrix', mats.subarray(0, n * 16), 16, true);
  grass.thinInstanceSetBuffer('color', cols.subarray(0, n * 4), 4, true);
}

// ---------- leaves on the ground (kicked up when walking) + falling from crowns ----------
const curled = (() => { const g = new THREE.PlaneGeometry(0.16, 0.16, 4, 4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (x * x + y * y * 0.4) * 2.2); } g.computeVertexNormals(); g.rotateX(-Math.PI / 2); return g; })();
const leafCols = [0xd9622b, 0xeaa43a, 0xc0441f, 0xd99a3c, 0x9a3a1e].map(c => new THREE.Color(c));
const NL = 2600, NF = 260;
const leafMesh = toMesh('leaves', curled);
leafMesh.material = pbr('leafM', { tex: leafTex, alpha: true, twoSided: true, translucent: 0.4, glow: GLOW * 1.6, wrap: WRAP });
leafMesh.receiveShadows = true; leafMesh.alwaysSelectAsActiveMesh = true; csm.addShadowCaster(leafMesh);
const leafCol = new Float32Array((NL + NF) * 4);
const L = Array.from({ length: NL + NF }, (_, i) => {
  const falling = i >= NL, a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (falling ? 14 : 22);
  const c = leafCols[i % 5].clone().offsetHSL((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.12); leafCol.set([c.r, c.g, c.b, 1], i * 4);
  return { falling, p: new THREE.Vector3(Math.cos(a) * r, falling ? Math.random() * 8 : 0.01, Math.sin(a) * r - (falling ? 6 : 4)), v: new THREE.Vector3(),
    rot: new THREE.Euler((Math.random() - 0.5) * 0.4, Math.random() * 6.28, (Math.random() - 0.5) * 0.4), spin: new THREE.Vector3(), ph: Math.random() * 6.28, s: 0.45 + Math.random() * 1.0 };
});
const leafBuf = new Float32Array((NL + NF) * 16);
leafMesh.thinInstanceSetBuffer('matrix', leafBuf, 16, false);
leafMesh.thinInstanceSetBuffer('color', leafCol, 4, true);
leafMesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-50, -1, -60), new B.Vector3(50, 20, 40)));
function updateLeaves(dt, t, feet, speed) {
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (l.falling) {
      const sw = Math.sin(t * 2.2 + l.ph);
      l.p.y -= dt * (0.45 + 0.35 * Math.abs(sw)); l.p.x += sw * dt * 0.7 + dt * 0.3; l.p.z += Math.cos(t * 1.7 + l.ph) * dt * 0.3;
      l.rot.x = 0.9 * sw; l.rot.z = 0.6 * Math.cos(t * 2.2 + l.ph); l.rot.y += dt * 0.5;
      if (l.p.y < 0.02) {
        const near = trees.filter(tr => tr.pos.distanceToSquared(feet) < 900); const tr = near[Math.floor(Math.random() * near.length)] || trees[0];
        const a = Math.random() * 6.28, r = Math.random() * tr.crownR;
        l.p.set(tr.crown.x + Math.cos(a) * r, tr.crown.y + (Math.random() - 0.5) * 1.5, tr.crown.z + Math.sin(a) * r);
      }
    } else {
      const dx = l.p.x - feet.x, dz = l.p.z - feet.z, d2 = dx * dx + dz * dz;
      if (speed > 0.5 && d2 < 0.8 && l.p.y < 0.05) { const d = Math.sqrt(d2) + 0.01; const k = 0.4 + Math.random() * 0.6; l.v.set(dx / d * 0.9 * k, (0.5 + Math.random() * 0.7) * k, dz / d * 0.9 * k); l.spin.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 5); }
      if (l.p.y > 0.01 || l.v.y > 0) {
        l.v.y -= 3.2 * dt; l.v.multiplyScalar(1 - 3 * dt); l.p.addScaledVector(l.v, dt);
        l.rot.x += l.spin.x * dt; l.rot.y += l.spin.y * dt; l.rot.z += l.spin.z * dt; l.spin.multiplyScalar(1 - 2 * dt);
        if (l.p.y <= 0.01) { l.p.y = 0.01; l.v.set(0, 0, 0); l.rot.x = (Math.random() - 0.5) * 0.4; l.rot.z = (Math.random() - 0.5) * 0.4; }
      }
    }
    o.position.copy(l.p); o.rotation.copy(l.rot); o.scale.setScalar(l.s); o.updateMatrix(); leafBuf.set(o.matrix.elements, i * 16);
  }
  leafMesh.thinInstanceBufferUpdated('matrix');
}

// ---------- walk: WASD + drag to look ----------
const player = new THREE.Vector3(0, 0, 8); let yaw = 0, pitch = 0.05; const keys = {};
addEventListener('keydown', e => keys[e.code] = true); addEventListener('keyup', e => keys[e.code] = false);
let drag = false; canvas.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
addEventListener('pointermove', e => { if (!drag) return; yaw -= e.movementX * 0.004; pitch = Math.max(-1.2, Math.min(1.2, pitch - e.movementY * 0.004)); });

// ---------- post: god rays, bloom, ACES, vignette, MSAA + FXAA ----------
const rays = new B.VolumetricLightScatteringPostProcess('godrays', { postProcessRatio: 1.0, passRatio: 0.5 }, cam, sunDisc, 60, B.Texture.BILINEAR_SAMPLINGMODE, engine, false, scene);
rays.exposure = 0.32; rays.decay = 0.965; rays.weight = 0.55; rays.density = 0.95;
rays.excludedMeshes = [grass, sky];
// god rays is the first pass, so it owns the scene buffer: make that HDR + 4x MSAA (no public option for this)
rays._textureType = B.Constants.TEXTURETYPE_HALF_FLOAT; rays.samples = +(params.get('msaa') || 4); // ?msaa=1 for speed
const pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [cam]);
pipe.fxaaEnabled = true;
pipe.bloomEnabled = true; pipe.bloomThreshold = 0.85; pipe.bloomWeight = 0.35; pipe.bloomKernel = 64; pipe.bloomScale = 0.5;
pipe.imageProcessingEnabled = true;
const ip = pipe.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.0; ip.contrast = 1.0;
ip.vignetteEnabled = true; ip.vignetteWeight = 2.2; ip.vignetteColor = new B.Color4(0.1, 0.03, 0, 0); ip.vignetteBlendMode = B.ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;

// ---------- loop ----------
const fpsEl = document.getElementById('fps');
let fpsAcc = 0, fpsN = 0, fpsT = 0;
console.log(`[babylon] scene built at ${performance.now() | 0} ms`);
scene.executeWhenReady(() => { console.log(`[babylon] shaders ready, first frame at ${performance.now() | 0} ms`); engine.runRenderLoop(() => { // wait for shader compiles: no half-built first frames
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05); time += dt;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), sx = -fz, sz = fx;
  const mf = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), ms = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  let mx = fx * mf + sx * ms, mz = fz * mf + sz * ms; const ml = Math.hypot(mx, mz), speed = ml ? 4.5 : 0;
  if (ml) { player.x += mx / ml * speed * dt; player.z += mz / ml * speed * dt; }
  cam.position.set(player.x, 1.6 + (speed ? Math.sin(time * 9) * 0.03 : 0), player.z);
  cam.setTarget(cam.position.add(new B.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))));
  sunDisc.position.copyFrom(cam.position).addInPlace(SUN_DIR.scale(180));
  updateLeaves(dt, time, player, speed);
  scene.render();
  fpsAcc += engine.getDeltaTime(); fpsN++; fpsT += dt;
  if (fpsT > 0.5) { fpsEl.textContent = (1000 * fpsN / fpsAcc).toFixed(0) + ' fps'; fpsAcc = 0; fpsN = 0; fpsT = 0; }
}); });
addEventListener('resize', () => engine.resize());
window.__babylon = { scene, camera: cam, engine, pipe, rays, csm, look: (y, p) => { yaw = y; pitch = p; }, setPos: (x, z) => { player.x = x; player.z = z; }, keys, fps: () => engine.getFps(),
  // measure for `ms` milliseconds: GPU frame time (timer query), CPU frame time, draw calls
  stats: async (ms = 3000) => { const ei = new B.EngineInstrumentation(engine), si = new B.SceneInstrumentation(scene); ei.captureGPUFrameTime = true; si.captureFrameTime = true;
    await new Promise(r => setTimeout(r, ms)); const res = { gpuMs: +(ei.gpuFrameTimeCounter.average * 1e-6).toFixed(2), cpuMs: +si.frameTimeCounter.average.toFixed(2), drawCalls: si.drawCallsCounter.current, fps: +engine.getFps().toFixed(1) };
    ei.dispose(); si.dispose(); return res; } };
