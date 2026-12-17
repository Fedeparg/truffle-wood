// One look for everything (research/art-direction.md): vertex colours, one toon ramp lit by the sun + sky, the sun's
// shadow, and an ink outline drawn as a back-face hull. Same ramp maths as the round pig (view/pig/pig.js).
// Models are built from blobs (spheres, capsules, cylinders) into ONE mesh + ONE hull, then thin-instanced.
import * as B from '@babylonjs/core';
import { rng, noise2 } from '../core/rng.js';

export const INK = new B.Color3(0.11, 0.07, 0.07);
export const TOON = { gain: 0.5, shadowDark: 0.45, cloud: 0 }; // cloud: strength of the drifting cloud shadows (view/life.js) // shadowDark: how much sun is left inside shadows

const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const toLin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const lin = h => hex(h).map(toLin);
export const mixc = (a, b, k) => a.map((v, i) => v * (1 - k) + b[i] * k);

class ToonPlugin extends B.MaterialPluginBase {
  constructor(material, wind) {
    super(material, 'WoodToon', 250, { WOODTOON: false, WOODWIND: false });
    this.wind = wind; this._enable(true);
  }
  prepareDefines(defines) { defines.WOODTOON = true; defines.WOODWIND = !!this.wind; }
  getClassName() { return 'WoodToonPlugin'; }
  getUniforms() {
    return {
      ubo: [
        { name: 'tnSunDir', size: 3, type: 'vec3' }, { name: 'tnSunCol', size: 3, type: 'vec3' },
        { name: 'tnSky', size: 3, type: 'vec3' }, { name: 'tnGround', size: 3, type: 'vec3' },
        { name: 'tnTime', size: 1, type: 'float' }, { name: 'tnShadow', size: 1, type: 'float' }, { name: 'tnCloud', size: 1, type: 'float' },
      ],
      vertex: 'uniform float tnTime;',
      fragment: 'uniform vec3 tnSunDir; uniform vec3 tnSunCol; uniform vec3 tnSky; uniform vec3 tnGround; uniform float tnShadow; uniform float tnTime; uniform float tnCloud;',
    };
  }
  bindForSubMesh(ub, scene) {
    const { sun, hemi } = scene.metadata.lights;
    const d = sun.direction.normalizeToNew().scaleInPlace(-1), sc = sun.diffuse.scale(sun.intensity * TOON.gain);
    const sky = hemi.diffuse.scale(hemi.intensity * TOON.gain), gr = hemi.groundColor.scale(hemi.intensity * TOON.gain);
    ub.updateFloat3('tnSunDir', d.x, d.y, d.z); ub.updateFloat3('tnSunCol', sc.r, sc.g, sc.b);
    ub.updateFloat3('tnSky', sky.r, sky.g, sky.b); ub.updateFloat3('tnGround', gr.r, gr.g, gr.b);
    ub.updateFloat('tnTime', scene.metadata.time || 0); ub.updateFloat('tnShadow', TOON.shadowDark); ub.updateFloat('tnCloud', TOON.cloud);
  }
  getCustomCode(shaderType) {
    // No // comments inside the GLSL strings: Babylon joins the lines.
    if (shaderType === 'vertex') {
      if (!this.wind) return null;
      // gentle wind: a slow gust wave rolls across the farm (west to east) plus a small flutter; the higher the vertex
      // (local y), the more it moves, but only a little (tree tops ~10 cm, grass tips a few cm)
      return { CUSTOM_VERTEX_UPDATE_POSITION: `
        #ifdef WOODWIND
        vec4 wdW = finalWorld * vec4(positionUpdated, 1.0);
        float wdK = max(positionUpdated.y, 0.0);
        float wdAmp = 0.022 * wdK + 0.09 * min(wdK, 0.45);
        float wdGust = 0.55 + 0.45 * sin(tnTime * 0.45 - wdW.x * 0.07 - wdW.z * 0.03);
        float wdFl = sin(tnTime * 2.3 + wdW.x * 0.9 + wdW.z * 0.6) * 0.35;
        positionUpdated.x += (wdGust + wdFl) * wdAmp;
        positionUpdated.z += (wdGust * 0.4 + cos(tnTime * 1.9 + wdW.z * 0.8) * 0.25) * wdAmp;
        #endif
      ` };
    }
    return { CUSTOM_FRAGMENT_DEFINITIONS: `
      float tnHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float tnNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(tnHash(i), tnHash(i + vec2(1.0, 0.0)), f.x), mix(tnHash(i + vec2(0.0, 1.0)), tnHash(i + vec2(1.0, 1.0)), f.x), f.y); }
    `, CUSTOM_FRAGMENT_BEFORE_FOG: `
      vec3 tnN = normalize(normalW + vec3(0., 1e-4, 0.));
      float tnX = clamp(dot(tnN, normalize(tnSunDir)) * 0.5 + 0.5, 0., 1.) * 8. - 0.5;
      float tnRamp = 0.314 + 0.078 * clamp(tnX - 1., 0., 1.) + 0.275 * clamp(tnX - 2., 0., 1.) + 0.235 * clamp(tnX - 3., 0., 1.) + 0.078 * clamp(tnX - 4., 0., 1.) + 0.020 * clamp(tnX - 5., 0., 1.);
      vec3 tnAmb = mix(tnGround, tnSky, tnN.y * 0.5 + 0.5);
      float tnSh = mix(tnShadow, 1.0, shadow);
      vec2 tnC = vPositionW.xz * 0.035 + vec2(tnTime * 0.018, tnTime * 0.007);
      float tnCl = smoothstep(0.52, 0.78, tnNoise(tnC) * 0.65 + tnNoise(tnC * 2.3 + 7.0) * 0.35);
      tnSh *= 1.0 - tnCloud * tnCl * 0.5;
      color.rgb = baseColor.rgb * vDiffuseColor.rgb * (tnAmb + tnSunCol * tnRamp * tnSh);
      color.rgb = (color.r >= 0. && color.r < 16. && color.g >= 0. && color.g < 16. && color.b >= 0. && color.b < 16.) ? color.rgb : vec3(0.2, 0.17, 0.12);
      #ifdef IMAGEPROCESSINGPOSTPROCESS
      color.rgb = toGammaSpace(color.rgb);
      #endif
    ` };
  }
}

const cache = new WeakMap();
// the shared materials of a scene: lit (vertex colours), lit with wind, ink hull
export function mats(scene) {
  let m = cache.get(scene); if (m) return m;
  const make = (name, wind) => {
    const mat = new B.StandardMaterial(name, scene);
    mat.diffuseColor = B.Color3.White(); mat.specularColor = B.Color3.Black();
    new ToonPlugin(mat, wind); return mat;
  };
  const ink = new B.StandardMaterial('ink', scene);
  ink.disableLighting = true; ink.diffuseColor = B.Color3.Black(); ink.emissiveColor = INK;
  ink.backFaceCulling = true; ink.sideOrientation = B.Material.ClockWiseSideOrientation; // draw the hull's inside only
  m = { lit: make('toon', false), windy: make('toonWind', true), ink };
  cache.set(scene, m); return m;
}

// ---------- geometry builder ----------
// shapes are unit meshes { p, n, i } transformed by position/scale (+ optional yaw) and coloured per vertex.
function sphereGeo(seg = 10) {
  const p = [], n = [], i = [];
  for (let y = 0; y <= seg; y++) {
    const v = y / seg, th = v * Math.PI;
    for (let x = 0; x <= seg * 2; x++) {
      const u = x / (seg * 2), ph = u * Math.PI * 2;
      const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
      p.push(nx, ny, nz); n.push(nx, ny, nz);
    }
  }
  const w = seg * 2 + 1;
  for (let y = 0; y < seg; y++) for (let x = 0; x < seg * 2; x++) {
    const a = y * w + x, b = a + w;
    i.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return { p, n, i };
}
function cylGeo(seg = 10, top = 1, bottom = 1) { // y from 0 to 1, radius bottom->top, capped
  const p = [], n = [], i = [], slope = bottom - top;
  for (let y = 0; y <= 1; y++) for (let x = 0; x <= seg; x++) {
    const a = x / seg * Math.PI * 2, r = y ? top : bottom, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, slope);
    p.push(c * r, y, s * r); n.push(c / l, slope / l, s / l);
  }
  for (let x = 0; x < seg; x++) { const a = x, b = x + seg + 1; i.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const [y, r, ny] of [[1, top, 1], [0, bottom, -1]]) { // caps
    const c0 = p.length / 3; p.push(0, y, 0); n.push(0, ny, 0);
    for (let x = 0; x <= seg; x++) { const a = x / seg * Math.PI * 2; p.push(Math.cos(a) * r, y, Math.sin(a) * r); n.push(0, ny, 0); }
    for (let x = 0; x < seg; x++) ny > 0 ? i.push(c0, c0 + x + 2, c0 + x + 1) : i.push(c0, c0 + x + 1, c0 + x + 2);
  }
  return { p, n, i };
}
const GEO = { sphere: sphereGeo(10), sphereLo: sphereGeo(6), cyl: cylGeo(10), cone: cylGeo(10, 0.15, 1) };

export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.hp = []; this.hi = []; }
  // add a shape. o: { at:[x,y,z], size:[sx,sy,sz], yaw, tilt, color:[r,g,b] linear, ink: outline thickness (m) or 0,
  //   lumpy: displacement amount, seed, shade: darken the underside (0..1), tint: (x,y,z)->[r,g,b] per-vertex colour }
  add(kind, o) {
    const g = GEO[kind], [ax, ay, az] = o.at, [sx, sy, sz] = o.size, base = this.p.length / 3;
    const cy = Math.cos(o.yaw || 0), syw = Math.sin(o.yaw || 0), ct = Math.cos(o.tilt || 0), st = Math.sin(o.tilt || 0);
    const lump = o.lumpy || 0, seed = o.seed || 1;
    const out = [], nrm = [];
    for (let k = 0; k < g.p.length; k += 3) {
      let x = g.p[k], y = g.p[k + 1], z = g.p[k + 2];
      if (lump) { const d = 1 + lump * (noise2(x * 2.3 + seed, z * 2.3 + y * 1.7, seed) * 0.7 + noise2(x * 5 + y * 3, z * 5, seed + 3) * 0.3); x *= d; y *= d; z *= d; }
      x *= sx; y *= sy; z *= sz;
      // tilt about z, then yaw about y
      let tx = x * ct - y * st, ty = x * st + y * ct; x = tx; y = ty;
      tx = x * cy + z * syw; const tz = -x * syw + z * cy;
      out.push(tx + ax, y + ay, tz + az);
      let nx = g.n[k] / sx, ny = g.n[k + 1] / sy, nz = g.n[k + 2] / sz;
      let qx = nx * ct - ny * st, qy = nx * st + ny * ct; nx = qx; ny = qy;
      qx = nx * cy + nz * syw; const qz = -nx * syw + nz * cy; const l = Math.hypot(qx, ny, qz) || 1;
      nrm.push(qx / l, ny / l, qz / l);
    }
    for (let k = 0; k < out.length; k += 3) {
      this.p.push(out[k], out[k + 1], out[k + 2]); this.n.push(nrm[k], nrm[k + 1], nrm[k + 2]);
      let col = o.tint ? o.tint(out[k], out[k + 1], out[k + 2], nrm[k + 1]) : o.color;
      if (o.shade) col = col.map(v => v * (1 - o.shade * Math.max(0, -nrm[k + 1])));
      this.c.push(col[0], col[1], col[2], 1);
    }
    for (const x of g.i) this.i.push(base + x);
    if (o.ink) { // hull: the same vertices pushed out along the normal
      const hb = this.hp.length / 3;
      for (let k = 0; k < out.length; k += 3) this.hp.push(out[k] + nrm[k] * o.ink, out[k + 1] + nrm[k + 1] * o.ink, out[k + 2] + nrm[k + 2] * o.ink);
      for (const x of g.i) this.hi.push(hb + x);
    }
    return this;
  }
  // build the lit mesh (+ hull as its child). opts.wind: sway with the wind shader
  build(scene, name, opts = {}) {
    const M = mats(scene), mesh = new B.Mesh(name, scene), vd = new B.VertexData();
    vd.positions = this.p; vd.normals = this.n; vd.colors = this.c; vd.indices = this.i; vd.applyToMesh(mesh);
    mesh.material = opts.wind ? M.windy : M.lit; mesh.isPickable = false;
    // The blob geometry is wound inside-out, so by default we see each blob's far inner wall; that gives trees and bushes their
    // inner ink seams (the look we keep). Models half sunk in the ground (rocks, mounds) need their real outside: opts.solid.
    if (opts.solid) mesh.overrideMaterialSideOrientation = B.Material.CounterClockWiseSideOrientation;
    if (this.hp.length) {
      const hull = new B.Mesh(name + 'Ink', scene), hd = new B.VertexData();
      hd.positions = this.hp; hd.indices = this.hi; hd.applyToMesh(hull);
      hull.material = M.ink; hull.parent = mesh; hull.isPickable = false;
      mesh.metadata = { hull };
    }
    return mesh;
  }
}

// thin instances on a mesh and its hull together. items: [{ x, y, z, s (scale, number or [x,y,z]), yaw }]
export function placeInstances(mesh, items) {
  const buf = new Float32Array(items.length * 16), m = new B.Matrix(), q = new B.Quaternion(), sc = new B.Vector3(), tr = new B.Vector3();
  items.forEach((it, k) => {
    const s = Array.isArray(it.s) ? it.s : [it.s ?? 1, it.s ?? 1, it.s ?? 1];
    B.Quaternion.FromEulerAnglesToRef(it.tilt || 0, it.yaw || 0, 0, q);
    B.Matrix.ComposeToRef(sc.set(s[0], s[1], s[2]), q, tr.set(it.x, it.y, it.z), m);
    m.copyToArray(buf, k * 16);
  });
  for (const target of [mesh, mesh.metadata?.hull].filter(Boolean)) {
    target.thinInstanceSetBuffer('matrix', buf.slice(), 16, false);
    target.alwaysSelectAsActiveMesh = false;
    target.thinInstanceRefreshBoundingInfo(false);
  }
  return buf;
}

export const seeded = rng;
