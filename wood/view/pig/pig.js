// Procedural truffle pigs, Babylon.js port of pig.js (same shapes, colours, states, animation).
// Right-handed scene (scene.useRightHandedSystem = true), same coordinates as the three.js original.
// Rendering: every sub-shape of an animated part is baked into ONE mesh with vertex colours (one lit material for the whole
// game), plus ONE back-face hull mesh for the outline. A material plugin turns StandardMaterial lighting into a soft toon ramp.
// ~16 lit meshes + ~9 hulls per pig, no per-pig materials.
import * as B from '@babylonjs/core';
import { makeStickers } from './face.js';

export const PIG_STYLE = { gain: 0.42, outline: 0x1a0f10 }; // tweak BEFORE the first makePig of a scene

// ---------- tiny affine math (three.js conventions: Euler XYZ, column vectors) ----------
const mul3 = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const rotXYZ = (x, y, z) => mul3(rotX(x), mul3(rotY(y), rotZ(z)));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cof = (m) => { const [a, b, c, d, e, f, g, h, i] = m; return [e * i - f * h, -(d * i - f * g), d * h - e * g, -(b * i - c * h), a * i - c * g, -(a * h - b * g), b * f - c * e, -(a * f - c * d), a * e - b * d]; };
const inv3 = (m) => { const c = cof(m), det = m[0] * c[0] + m[1] * c[1] + m[2] * c[2]; return [c[0], c[3], c[6], c[1], c[4], c[7], c[2], c[5], c[8]].map((v) => v / det); };
const app3 = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
const trsR = (pos, R, s = [1, 1, 1]) => ({ m: R.map((v, k) => v * s[k % 3]), t: pos });
const trs = (pos = [0, 0, 0], rot = [0, 0, 0], s = [1, 1, 1]) => trsR(pos, rotXYZ(rot[0], rot[1], rot[2]), s);
const apply = (T, p) => { const q = app3(T.m, p); return [q[0] + T.t[0], q[1] + T.t[1], q[2] + T.t[2]]; };
const compose = (A, B2) => ({ m: mul3(A.m, B2.m), t: apply(A, B2.t) });
const invT = (T) => { const mi = inv3(T.m), t = app3(mi, T.t); return { m: mi, t: [-t[0], -t[1], -t[2]] }; };
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const lookM = (dir) => { // three Object3D.lookAt (non-camera): +z toward dir
  const z = norm(dir); let x = cross([0, 1, 0], z); if (Math.hypot(...x) < 1e-6) x = [1, 0, 0]; x = norm(x); const y = cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
};
const eulerXYZ = (m) => { const y = Math.asin(Math.max(-1, Math.min(1, m[2]))); return Math.abs(m[2]) < 0.9999999 ? [Math.atan2(-m[5], m[8]), y, Math.atan2(-m[1], m[0])] : [Math.atan2(m[7], m[4]), y, 0]; };
const _ax = new B.Vector3(), _ay = new B.Vector3(), _az = new B.Vector3();
function setQuat(node, R) { // node orientation from a column-convention rotation matrix
  _ax.set(R[0], R[3], R[6]); _ay.set(R[1], R[4], R[7]); _az.set(R[2], R[5], R[8]);
  if (!node.rotationQuaternion) node.rotationQuaternion = new B.Quaternion();
  B.Quaternion.RotationQuaternionFromAxisToRef(_ax, _ay, _az, node.rotationQuaternion);
}
const setXYZ = (node, x, y, z) => setQuat(node, rotXYZ(x, y, z)); // three-style XYZ Euler (Babylon's own order is YXZ)

// ---------- unit geometries: {p, n, i}; triangles are re-oriented to agree with the analytic normals ----------
function finish(g) {
  const { p, n, i } = g;
  for (let k = 0; k < i.length; k += 3) {
    const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3;
    const e1 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], e2 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const f = cross(e1, e2);
    if (f[0] * (n[a] + n[b] + n[c]) + f[1] * (n[a + 1] + n[b + 1] + n[c + 1]) + f[2] * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; }
  }
  return g;
}
const sphereCache = new Map();
function sphereGeo(w, h) {
  const key = w + 'x' + h; if (sphereCache.has(key)) return sphereCache.get(key);
  const g = { p: [], n: [], i: [] };
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) {
    const u = x / w * Math.PI * 2, v = y / h * Math.PI, px = -Math.cos(u) * Math.sin(v), py = Math.cos(v), pz = Math.sin(u) * Math.sin(v);
    g.p.push(px, py, pz); g.n.push(px, py, pz);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = y * (w + 1) + x, b = a + 1, c = a + w + 1, d = c + 1; g.i.push(a, c, b, b, c, d); }
  finish(g); sphereCache.set(key, g); return g;
}
const SPH = { hi: sphereGeo(28, 20), mid: sphereGeo(18, 12), lo: sphereGeo(10, 7) };
function lathe(rings, seg, caps) { // rings: [{r, y}] top to bottom, smooth analytic normals
  const g = { p: [], n: [], i: [] }, R = rings.length;
  for (let k = 0; k < R; k++) {
    const a = rings[Math.max(0, k - 1)], b = rings[Math.min(R - 1, k + 1)];
    const dr = b.r - a.r, dy = b.y - a.y; // profile tangent -> normal (ny, nr) = (-dr, dy) rotated
    for (let s = 0; s <= seg; s++) {
      const th = s / seg * Math.PI * 2, sx = Math.sin(th), cz = Math.cos(th);
      g.p.push(rings[k].r * sx, rings[k].y, rings[k].r * cz);
      const nn = norm([sx * -dy, dr, cz * -dy]); g.n.push(nn[0], nn[1], nn[2]);
    }
  }
  for (let k = 0; k < R - 1; k++) for (let s = 0; s < seg; s++) { const a = k * (seg + 1) + s, b = a + 1, c = a + seg + 1, d = c + 1; g.i.push(a, c, b, b, c, d); }
  if (caps) for (const [ring, ny] of [[rings[0], 1], [rings[R - 1], -1]]) {
    if (ring.r === 0) continue;
    const c0 = g.p.length / 3; g.p.push(0, ring.y, 0); g.n.push(0, ny, 0);
    for (let s = 0; s <= seg; s++) { const th = s / seg * Math.PI * 2; g.p.push(ring.r * Math.sin(th), ring.y, ring.r * Math.cos(th)); g.n.push(0, ny, 0); }
    for (let s = 0; s < seg; s++) g.i.push(c0, c0 + 1 + s, c0 + 2 + s);
  }
  return finish(g);
}
const cylGeo = (rt, rb, h, seg) => lathe([{ r: rt, y: h / 2 }, { r: rb, y: -h / 2 }], seg, true);
const coneGeo = (r, h, seg) => cylGeo(0, r, h, seg);
function torusGeo(R, tube, rad, tub, arc = Math.PI * 2) {
  const g = { p: [], n: [], i: [] };
  for (let j = 0; j <= rad; j++) for (let k = 0; k <= tub; k++) {
    const u = k / tub * arc, v = j / rad * Math.PI * 2;
    const x = (R + tube * Math.cos(v)) * Math.cos(u), y = (R + tube * Math.cos(v)) * Math.sin(u), z = tube * Math.sin(v);
    g.p.push(x, y, z); const nn = norm([x - R * Math.cos(u), y - R * Math.sin(u), z]); g.n.push(nn[0], nn[1], nn[2]);
  }
  for (let j = 1; j <= rad; j++) for (let k = 1; k <= tub; k++) { const a = (tub + 1) * j + k - 1, b = (tub + 1) * (j - 1) + k - 1, c = (tub + 1) * (j - 1) + k, d = (tub + 1) * j + k; g.i.push(a, b, d, b, c, d); }
  return finish(g);
}
function crPoint(P, t) { // uniform Catmull-Rom through P
  const n = P.length - 1, f = t * n, i = Math.min(Math.floor(f), n - 1), u = f - i;
  const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, n)];
  return [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u));
}
function tubeGeo(P, segs, r, rad) {
  const g = { p: [], n: [], i: [] }, pts = [];
  for (let s = 0; s <= segs; s++) pts.push(crPoint(P, s / segs));
  let N = null;
  for (let s = 0; s <= segs; s++) {
    const a = pts[Math.max(0, s - 1)], b = pts[Math.min(segs, s + 1)], T = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    if (!N) N = norm(Math.abs(T[1]) < 0.9 ? cross(T, [0, 1, 0]) : cross(T, [1, 0, 0]));
    else { const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; N = norm([N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]); }
    const Bn = cross(T, N);
    for (let k = 0; k <= rad; k++) {
      const th = k / rad * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th), nx = N[0] * c + Bn[0] * sn, ny = N[1] * c + Bn[1] * sn, nz = N[2] * c + Bn[2] * sn;
      g.p.push(pts[s][0] + r * nx, pts[s][1] + r * ny, pts[s][2] + r * nz); g.n.push(nx, ny, nz);
    }
  }
  for (let s = 0; s < segs; s++) for (let k = 0; k < rad; k++) { const a = s * (rad + 1) + k, b = a + 1, c = a + rad + 1, d = c + 1; g.i.push(a, c, b, b, c, d); }
  return finish(g);
}

// ---------- accumulate pieces into one lit mesh (+ one hull mesh) ----------
const hexC = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; // sRGB 0..1
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const lc = (h) => hexC(h).map(toLin); // linear (what three's lit materials and Babylon PBR use)
const mix = (a, b, k) => a.map((v, i) => v * (1 - k) + b[i] * k);
class Acc {
  constructor(linear = true) { this.linear = linear; this.p = []; this.n = []; this.c = []; this.i = []; this.hp = []; this.hi = []; }
  add(geo, T, color, outline = 0) {
    const base = this.p.length / 3, N = cof(T.m), col = typeof color === 'number' ? (this.linear ? lc(color) : hexC(color)) : color;
    for (let k = 0; k < geo.p.length; k += 3) {
      const q = apply(T, [geo.p[k], geo.p[k + 1], geo.p[k + 2]]), nn = norm(app3(N, [geo.n[k], geo.n[k + 1], geo.n[k + 2]]));
      this.p.push(q[0], q[1], q[2]); this.n.push(nn[0], nn[1], nn[2]); this.c.push(col[0], col[1], col[2], 1);
    }
    for (const x of geo.i) this.i.push(base + x);
    if (outline) this.hull(geo, T, outline);
    return this;
  }
  hull(geo, T, s) { // geo scaled about its own origin, then placed: the same as three's scaled child
    const base = this.hp.length / 3;
    for (let k = 0; k < geo.p.length; k += 3) { const q = apply(T, [geo.p[k] * s, geo.p[k + 1] * s, geo.p[k + 2] * s]); this.hp.push(q[0], q[1], q[2]); }
    for (const x of geo.i) this.hi.push(base + x);
  }
}

// ---------- per-scene shared materials ----------
class ToonPlugin extends B.MaterialPluginBase {
  constructor(material) { super(material, 'PigToon', 250, { PIGTOON: false }); this._enable(true); }
  prepareDefines(defines) { defines.PIGTOON = true; }
  getClassName() { return 'PigToonPlugin'; }
  getUniforms() {
    return {
      ubo: [{ name: 'pigSunDir', size: 3, type: 'vec3' }, { name: 'pigSunCol', size: 3, type: 'vec3' }, { name: 'pigSky', size: 3, type: 'vec3' }, { name: 'pigGround', size: 3, type: 'vec3' }],
      fragment: 'uniform vec3 pigSunDir; uniform vec3 pigSunCol; uniform vec3 pigSky; uniform vec3 pigGround;',
    };
  }
  bindForSubMesh(ub, scene) {
    let sun = null, hemi = null;
    for (const l of scene.lights) { if (!sun && l instanceof B.DirectionalLight) sun = l; else if (!hemi && l instanceof B.HemisphericLight) hemi = l; }
    const d = sun ? sun.direction.normalizeToNew().scaleInPlace(-1) : B.Vector3.Up(), sc = sun ? sun.diffuse.scale(sun.intensity * PIG_STYLE.gain) : B.Color3.Black();
    const up = hemi ? hemi.direction.normalizeToNew() : B.Vector3.Up();
    const sky = hemi ? hemi.diffuse.scale(hemi.intensity * PIG_STYLE.gain) : B.Color3.Black(), gr = hemi ? hemi.groundColor.scale(hemi.intensity * PIG_STYLE.gain) : B.Color3.Black();
    ub.updateFloat3('pigSunDir', d.x, d.y, d.z); ub.updateFloat3('pigSunCol', sc.r, sc.g, sc.b);
    ub.updateFloat3('pigSky', sky.r * up.y, sky.g * up.y, sky.b * up.y); ub.updateFloat3('pigGround', gr.r, gr.g, gr.b); // (hemisphere axis assumed +Y)
  }
  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    // toon lighting from the scene's sun + hemisphere light, same maths as three's MeshToonMaterial with the 8-texel gradient ramp
    // (the ramp is sampled with N.L * 0.5 + 0.5, so the unlit side still gets ~30% sun: warm shadows). No // comments in here: Babylon joins lines.
    return { CUSTOM_FRAGMENT_BEFORE_FOG: `
      float pgX = clamp(dot(normalize(normalW + vec3(0., 1e-4, 0.)), normalize(pigSunDir)) * 0.5 + 0.5, 0., 1.) * 8. - 0.5;
      float pgRamp = 0.314 + 0.078 * clamp(pgX - 1., 0., 1.) + 0.275 * clamp(pgX - 2., 0., 1.) + 0.235 * clamp(pgX - 3., 0., 1.) + 0.078 * clamp(pgX - 4., 0., 1.) + 0.020 * clamp(pgX - 5., 0., 1.);
      vec3 pgAmb = mix(pigGround, pigSky, dot(normalize(normalW + vec3(0., 1e-4, 0.)), vec3(0., 1., 0.)) * 0.5 + 0.5);
      color.rgb = baseColor.rgb * vDiffuseColor.rgb * (pgAmb + pigSunCol * pgRamp);
      color.rgb = (color.r >= 0. && color.r < 16. && color.g >= 0. && color.g < 16. && color.b >= 0. && color.b < 16.) ? color.rgb : vec3(0.2, 0.17, 0.12);
      #ifdef IMAGEPROCESSINGPOSTPROCESS
      color.rgb = toGammaSpace(color.rgb);
      #endif
    ` };
  }
}
const ctxs = new WeakMap();
function ctx(scene) {
  let c = ctxs.get(scene); if (c) return c;
  const lit = new B.StandardMaterial('pigLit', scene);
  lit.diffuseColor = B.Color3.White(); lit.specularColor = B.Color3.Black();
  new ToonPlugin(lit);
  const unlit = new B.StandardMaterial('pigUnlit', scene); unlit.disableLighting = true; unlit.diffuseColor = B.Color3.Black(); unlit.emissiveColor = B.Color3.White();
  const hull = new B.StandardMaterial('pigHull', scene); hull.disableLighting = true; hull.diffuseColor = B.Color3.Black(); hull.emissiveColor = new B.Color3(...hexC(PIG_STYLE.outline));
  const puffMat = new B.StandardMaterial('pigPuff', scene); puffMat.disableLighting = true; puffMat.diffuseColor = B.Color3.Black(); puffMat.emissiveColor = B.Color3.White(); puffMat.disableDepthWrite = true;
  const puffMaster = B.MeshBuilder.CreateSphere('pigPuffMaster', { diameter: 2, segments: 8 }, scene); puffMaster.material = puffMat; puffMaster.isVisible = false; puffMaster.isPickable = false;
  c = { lit, unlit, hull, puffMaster, zMgr: null };
  ctxs.set(scene, c); return c;
}
function zManager(scene) {
  const c = ctx(scene); if (c.zMgr) return c.zMgr;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.font = 'bold 100px "Trebuchet MS", Arial Rounded MT Bold, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#2a1a1c'; g.strokeText('Z', 64, 70);
  g.fillStyle = '#fff6dc'; g.fillText('Z', 64, 70);
  const m = new B.SpriteManager('pigZ', cv.toDataURL(), 600, 128, scene);
  m.fogEnabled = false; m.disableDepthWrite = true; m.isPickable = false;
  c.zMgr = m; return m;
}

function buildMesh(scene, name, acc, { lit = true, caster = true } = {}) {
  const C = ctx(scene), m = new B.Mesh(name, scene), vd = new B.VertexData();
  vd.positions = acc.p; vd.normals = acc.n; vd.colors = acc.c;
  const idx = acc.i.slice(); for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } // CCW-outward -> Babylon front in RH mode
  vd.indices = idx; vd.applyToMesh(m);
  m.material = lit ? C.lit : C.unlit; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.metadata = { caster: lit && caster };
  if (acc.hp.length) {
    const h = new B.Mesh(name + 'Outline', scene), hv = new B.VertexData();
    hv.positions = acc.hp; hv.indices = acc.hi; hv.applyToMesh(h); // un-swapped indices: only the inner faces face the camera
    h.material = C.hull; h.parent = m; h.isPickable = false; h.alwaysSelectAsActiveMesh = true; m.metadata.outline = h;
  }
  return m;
}
const pivotNode = (scene, name, pos) => { const n = new B.TransformNode(name, scene); n.position.set(...pos); return n; };

function curlyPoints() {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2.6, r = 0.11 * (1 - i / 34);
    pts.push([Math.sin(i * 0.2) * 0.02, r * (1 - Math.cos(a)) + i * 0.004, -(i / 24) * 0.12 - r * Math.sin(a)]);
  }
  return pts;
}

const CFG = {
  pink: {
    skin: 0xf7a1b4, skinDark: 0xe9798f, snout: 0xff86a0, hoof: 0xc4607a, cheek: 0xff6f8d,
    body: { y: 0.52, s: [0.62, 0.55, 0.72] }, belly: null,
    head: { pos: [0, 0.72, 0.58], r: 0.5, s: [1.08, 0.98, 0.95] },
    legH: 0.26, legR: 0.095, legX: 0.27, legZ: [0.36, -0.34],
    earKind: 'floppy', patch: true, tail: 0xf08ca2, brow: 0x7a3a46, sock: 0xee8ea4, inner: 0xffc2d0, spots: true,
  },
  potbelly: {
    skin: 0x464752, skinDark: 0x2a2b32, snout: 0x55565f, hoof: 0x17171b, cheek: 0x7a4a5a,
    body: { y: 0.4, s: [0.7, 0.5, 0.74] },
    belly: { y: -0.2, s: [0.7, 0.52, 0.72] },
    head: { pos: [0, 0.6, 0.62], r: 0.46, s: [1.08, 0.95, 0.95] },
    legH: 0.17, legR: 0.1, legX: 0.3, legZ: [0.36, -0.34],
    earKind: 'upright', patch: false, tail: 0x2a2b32, brow: 0x8a8b9a, sock: 0x2a2b33, inner: 0x9a6070, spots: false,
  },
};

function codeParts(scene, kind) {
  const c = CFG[kind];
  const pig = new B.TransformNode('pig-' + kind, scene);
  const root = new B.TransformNode('root', scene); root.parent = pig;
  const casters = [];
  const reg = (m, parent) => { m.parent = parent; if (m.metadata?.caster) casters.push(m); return m; };
  const V = (a, b, d) => [a, b, d];

  // body (+ saggy belly, wrinkles, spots), all in the body's unit-sphere space (the mesh itself carries scale/position)
  const bodyY = c.body.y + c.legH * 0.6;
  const bacc = new Acc().add(SPH.hi, trs(), c.skin, 1.05);
  if (c.belly) {
    const Tb = trs([0, c.belly.y, 0.02], [0, 0, 0], c.belly.s);
    bacc.add(SPH.hi, Tb, c.skin, 1.04);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++)
      bacc.add(torusGeo(0.2 + k * 0.05, 0.022, 6, 16, Math.PI * 0.8), compose(Tb, trs([sx * (0.9 - k * 0.03), -0.06 - k * 0.13, 0.12 - k * 0.12], [0, sx * Math.PI / 2, Math.PI * 1.1 + 0.1 * k])), 0x25262d);
  }
  if (c.spots) {
    const invBody = invT(trs([0, bodyY, 0], [0, 0, 0], c.body.s));
    for (const [x, y, z, r] of [[0.7, 0.55, 0.15, 0.15], [-0.5, 0.65, -0.45, 0.17], [0.25, 0.75, -0.6, 0.12], [-0.97, 0.05, 0.2, 0.13], [0.95, -0.1, -0.35, 0.1]]) {
      const d = norm([x, y, z]), p = [d[0] * c.body.s[0] * 0.985, d[1] * c.body.s[1] * 0.985 + bodyY, d[2] * c.body.s[2] * 0.985];
      bacc.add(SPH.mid, compose(invBody, trsR(p, lookM(d), [r, r * 0.85, r * 0.2])), 0xe9889e);
    }
  }
  const body = reg(buildMesh(scene, 'body', bacc), root);
  body.position.set(0, bodyY, 0); body.scaling.set(...c.body.s);

  // head: skull + rosy cheeks + eye patch baked into one mesh
  const R = c.head.r, hs = c.head.s, HS = [R * hs[0], R * hs[1], R * hs[2]];
  const onHead = (dir, k = 0.97) => { const d = norm(dir); return [d[0] * HS[0] * k, d[1] * HS[1] * k, d[2] * HS[2] * k]; };
  const hacc = new Acc().add(SPH.hi, trs([0, 0, 0], [0, 0, 0], HS), c.skin, 1.05);
  for (const sx of [-1, 1]) {
    const dir = norm(V(sx * 0.88, -0.28, 0.42));
    hacc.add(SPH.lo, trsR(onHead(dir), lookM(dir), [0.12, 0.09, 0.035]), mix(lc(c.skin), lc(c.cheek), 0.7)); // cheek opacity 0.7 baked in
  }
  if (c.patch) { const dir = norm(V(0.58, 0.08, 0.8)); hacc.add(SPH.mid, trsR(onHead(dir, 0.96), lookM(dir), [0.15, 0.15, 0.05]), 0x8a5434); }
  const head = reg(buildMesh(scene, 'head', hacc), root);
  head.position.set(c.head.pos[0], c.head.pos[1] + c.legH * 0.6, c.head.pos[2]);

  // snout: disc + bridge + rim + nostrils (+ potbelly wrinkles); scales in 'sniff'
  const sacc = new Acc().add(SPH.mid, trs([0, 0, 0], [0, 0, 0], [0.25, 0.21, 0.2]), c.snout, 1.07)
    .add(SPH.mid, trs([0, 0.17, -0.1], [0, 0, 0], [0.15, 0.13, 0.17]), c.skin)
    .add(torusGeo(0.19, 0.012, 6, 24), trs([0, 0, 0.1], [0, 0, 0], [1, 0.84, 1]), c.skinDark);
  for (const sx of [-1, 1]) sacc.add(SPH.lo, trs([sx * 0.085, 0, 0.17], [0, 0, sx * -0.25], [0.05 * 0.7, 0.05 * 1.25, 0.05 * 0.5]), 0x2a1218);
  if (kind === 'potbelly') {
    for (const dy of [0, 0.06]) sacc.add(torusGeo(0.17 + dy * 0.6, 0.012, 6, 20, Math.PI), trs([0, 0.17 + dy, -0.02], [0.35, 0, 0], [1, 0.5, 1]), 0x23242a);
    for (const sx of [-1, 1]) sacc.add(SPH.lo, trs([sx * 0.2, 0.1, -0.1], [0, 0, 0], [0.06, 0.06 * 0.35, 0.06]), c.skinDark);
    for (let k = 0; k < 2; k++) sacc.add(torusGeo(0.12 + k * 0.04, 0.011, 6, 16, Math.PI * 0.8), trs([0, 0.36 + k * 0.07, -0.18 - k * 0.02], [-0.5, 0, Math.PI * 0.1]), 0x25262d);
  }
  const snout = reg(buildMesh(scene, 'snout', sacc), head);
  snout.position.set(0, -R * 0.2, R * hs[2] * 0.9);

  // eyes + brows
  const eyes = [], brows = [];
  for (const sx of [-1, 1]) {
    const dir = norm(V(sx * 0.62, -0.02, 0.78));
    const e = new B.TransformNode(sx < 0 ? 'eyeL' : 'eyeR', scene); e.parent = head;
    e.position.set(...onHead(dir)); setQuat(e, lookM(dir));
    const pacc = new Acc(false).add(SPH.mid, trs([0, 0, 0], [0, 0, 0], [0.092, 0.092 * 1.12, 0.092 * 0.6]), 0x120a0c)
      .add(SPH.lo, trs([-sx * 0.02, 0.045, 0.045], [0, 0, 0], [0.03, 0.03, 0.03]), 0xffffff)
      .add(SPH.lo, trs([sx * 0.03, -0.035, 0.05], [0, 0, 0], [0.014, 0.014, 0.014]), 0xffffff);
    const pupil = buildMesh(scene, 'pupil', pacc, { lit: false }); pupil.parent = e;
    const arc = buildMesh(scene, 'arc', new Acc(false).add(torusGeo(0.07, 0.016, 6, 14, Math.PI), trs(), 0x120a0c), { lit: false });
    arc.parent = e; arc.position.z = 0.025; arc.isVisible = false;
    e.metadata = { pupil, arc, sx }; eyes.push(e);

    const bg = new B.TransformNode(sx < 0 ? 'browL' : 'browR', scene); bg.parent = head;
    bg.position.set(...onHead(dir, 0.985));
    const bm = buildMesh(scene, 'brow', new Acc(false).add(torusGeo(0.07, 0.014, 6, 12, Math.PI * 0.75), trs(), c.brow), { lit: false });
    bm.parent = bg; bm.rotation.z = Math.PI * 0.125; bm.position.y = 0.135;
    const R0 = lookM(dir); bg.metadata = { m: bm, sx, euler: eulerXYZ(R0) }; setQuat(bg, R0); brows.push(bg);
  }
  if (c.patch) eyes[1].position.scaleInPlace(1.015);

  // ears
  const ears = [];
  for (const sx of [-1, 1]) {
    let acc, pos, rot;
    if (c.earKind === 'floppy') {
      acc = new Acc().add(coneGeo(0.2, 0.34, 4), trs([0, 0.1, 0], [0.5, Math.PI / 4, sx * -0.15], [1, 1, 0.55]), c.skinDark, 1.07)
        .add(coneGeo(0.12, 0.22, 4), trs([0, 0.07, 0.035], [0.5, Math.PI / 4, sx * -0.15], [1, 1, 0.4]), c.inner);
      pos = [sx * R * 0.62, R * 0.72, R * 0.12]; rot = [0.35, 0, sx * -0.9];
    } else {
      acc = new Acc().add(coneGeo(0.17, 0.34, 5), trs([0, 0.12, 0], [0, 0, 0], [1, 1, 0.6]), 0x4a4b56, 1.08)
        .add(coneGeo(0.1, 0.22, 5), trs([0, 0.09, 0.05], [0, 0, 0], [1, 1, 0.4]), c.inner);
      pos = [sx * R * 0.55, R * 0.8, R * 0.05]; rot = [-0.12, 0, sx * -0.28];
    }
    const ear = reg(buildMesh(scene, sx < 0 ? 'earL' : 'earR', acc), head);
    ear.position.set(...pos); ear.rotation.set(...rot);
    ear.metadata = { ...ear.metadata, base: ear.rotation.clone() }; ears.push(ear);
  }

  // legs
  const legs = {};
  const [zf, zb] = c.legZ;
  for (const [n, sx, z] of [['legFL', -1, zf], ['legFR', 1, zf], ['legBL', -1, zb], ['legBR', 1, zb]]) {
    const acc = new Acc()
      .add(cylGeo(c.legR, c.legR * 1.1, c.legH + 0.02, 12), trs([0, -c.legH / 2, 0]), c.skin, 1.12)
      .add(cylGeo(c.legR * 1.07, c.legR * 1.14, c.legH * 0.4, 12), trs([0, -c.legH * 0.8, 0]), c.sock)
      .add(cylGeo(c.legR * 1.12, c.legR * 1.2, 0.06, 12), trs([0, -c.legH - 0.005, 0]), c.hoof, 1.12);
    const leg = reg(buildMesh(scene, n, acc), root); leg.position.set(sx * c.legX, c.legH + 0.06, z); legs[n] = leg;
  }

  // curly tail
  const tacc = new Acc(); const tp = curlyPoints();
  tacc.add(tubeGeo(tp, 40, 0.032, 8), trs(), c.tail); tacc.hull(tubeGeo(tp, 40, 0.05, 8), trs(), 1);
  const tail = reg(buildMesh(scene, 'tail', tacc), root); tail.position.set(0, bodyY + 0.08, -c.body.s[2] * 0.95);

  // face stickers (owner: on the round pig): mouth on the snout, blush on the cheeks, effect above the head; the pig's own eyes stay as they are
  const orient = (node, dir, rot) => setQuat(node, dir ? lookM(norm(dir)) : rotXYZ(...rot));
  const face = makeStickers(scene, head, snout, HS, onHead, orient);
  return { pig, root, body, head, snout, ears, tail, legs, eyes, brows, casters, legH: c.legH, face };
}

// opts.glb: true/false overrides the ?pigmodel=glb flag (side-by-side comparisons)
export function makePig(scene, kind = 'pink', opts = {}) {
  const { pig, root, body, head, snout, ears, tail, legs, eyes, brows, casters, legH, face } = codeParts(scene, kind);
  // snort puffs (clones share geometry + material; visibility is their alpha) and floating Zs (sprites)
  const C = ctx(scene), puffs = [];
  for (let i = 0; i < 12; i++) {
    const m = C.puffMaster.clone('puff'); m.parent = pig; m.isVisible = false; m.visibility = 0; m.isPickable = false;
    m.metadata = { life: 0, v: new B.Vector3() }; puffs.push(m);
  }
  const zs = [];
  const zm = zManager(scene);
  for (let i = 0; i < 3; i++) { const sp = new B.Sprite('zzz', zm); sp.isVisible = false; sp.isPickable = false; sp.color = new B.Color4(1, 1, 1, 0); zs.push(sp); }
  pig.onDisposeObservable.add(() => zs.forEach((s) => s.dispose()));

  pig.metadata = {
    zs, kind, root, body, head, snout, ears, tail, legs, eyes, brows, puffs, legH, casters, face,
    base: { headPos: head.position.clone(), bodyScale: body.scaling.clone(), bodyY: body.position.y },
    open: 1, arcT: 0, nextBlink: 1 + Math.random() * 2, blinkT: -1, lastT: null, nextSnort: 0,
    browY: 0, browTilt: 0, earUp: 0, lx: 0, ly: 0, seed: Math.random() * 100,
  };
  pig.metadata.parts = { body, head, snout, earL: ears[0], earR: ears[1], tail, ...legs };
  return pig;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const _v = new B.Vector3(), _w = new B.Vector3(), _w2 = new B.Vector3(), _m = new B.Matrix();
const POSES = {
  //           eye open, arc(^ happy / u sleep), brow raise, brow tilt (+ = angry/focused), ear perk
  idle:      { open: 1,    arc: 0,  bY: 0,     bT: 0,     ear: 0 },
  walk:      { open: 1,    arc: 0,  bY: 0.005, bT: -0.05, ear: 0.05 },
  sniff:     { open: 0.6,  arc: 0,  bY: -0.03, bT: 0.3,   ear: -0.1 },
  happy:     { open: 0,    arc: 1,  bY: 0.03,  bT: -0.12, ear: 0.15 },
  surprised: { open: 1.3,  arc: 0,  bY: 0.07,  bT: -0.2,  ear: 0.5 },
  sleep:     { open: 0.14, arc: -1, bY: -0.02, bT: -0.25, ear: -0.3 },
};
function toLocal(node, v, out) { node.computeWorldMatrix(true); node.getWorldMatrix().invertToRef(_m); B.Vector3.TransformCoordinatesToRef(v, _m, out); return out; }

// state: 'idle' | 'walk' | 'sniff' | 'happy' | 'surprised' | 'sleep', or { state, lookAt: Vector3 (world) }
export function animatePig(pig, t, stateArg = 'idle') {
  const state = typeof stateArg === 'string' ? stateArg : (stateArg.state || 'idle');
  const lookAt = typeof stateArg === 'string' ? null : stateArg.lookAt;
  const u = pig.metadata, b = u.base, L = u.legs, P = POSES[state] || POSES.idle;
  const dt = u.lastT == null ? 0.016 : clamp(t - u.lastT, 0, 0.1); u.lastT = t;
  const k = 1 - Math.exp(-dt * 14);
  const asleep = state === 'sleep';
  const hr = { x: 0, y: 0, z: 0 }; // head euler (three XYZ)

  // --- reset base pose
  const breathe = Math.sin(t * (asleep ? 1.2 : 2.2)) * (asleep ? 0.03 : 0.012);
  u.root.position.set(0, 0, 0); u.root.rotation.set(0, 0, 0);
  u.body.scaling.copyFrom(b.bodyScale).scaleInPlace(1 + breathe);
  u.body.position.y = b.bodyY;
  u.head.position.copyFrom(b.headPos);
  u.snout.scaling.set(1, 1, 1); u.snout.rotation.set(0, 0, 0);
  for (const n in L) L[n].rotation.set(0, 0, 0);

  // --- gaze: target in pig space, else slow wander
  let yaw = 0, pitch = 0;
  if (lookAt && !asleep) {
    toLocal(pig, lookAt, _v).subtractInPlace(b.headPos);
    yaw = clamp(Math.atan2(_v.x, _v.z), -1.2, 1.2);
    pitch = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.6, 0.6);
    if (Math.abs(Math.atan2(_v.x, _v.z)) > 2.2) { yaw = 0; pitch = 0; }
  } else {
    yaw = Math.sin(t * 0.9 + u.seed) * Math.sin(t * 0.37 + u.seed) * 0.6;
    pitch = Math.sin(t * 0.7 + u.seed * 2) * 0.25;
  }
  const lookK = state === 'sniff' ? 0.2 : 1;
  u.lx += (clamp(yaw / 0.7, -1, 1) * 0.04 * lookK - u.lx) * k;
  u.ly += (clamp(pitch / 0.5, -1, 1) * 0.035 * lookK - u.ly) * k;
  if (!asleep && state !== 'sniff') { hr.y = yaw * 0.45; hr.x = -pitch * 0.3; }

  // --- blink (random), eyes open/closed
  if (u.blinkT < 0 && t > u.nextBlink) u.blinkT = t;
  let blink = 1;
  if (u.blinkT >= 0) {
    const p = (t - u.blinkT) / 0.16;
    if (p >= 1) { u.blinkT = -1; u.nextBlink = t + (asleep ? 3 : 1.2 + Math.random() * 3.6) + (Math.random() < 0.2 ? -1 : 0); if (Math.random() < 0.18) u.nextBlink = t + 0.2; }
    else blink = 1 - Math.sin(p * Math.PI);
  }
  let openT = P.open; if (asleep) openT = 0.14 + 0.06 * Math.sin(t * 0.6);
  u.open += (openT - u.open) * k;
  u.arcT += (P.arc - u.arcT) * k;
  u.browY += (P.bY - u.browY) * k;
  u.browTilt += (P.bT - u.browTilt) * k;
  u.earUp += (P.ear - u.earUp) * k;
  const o = Math.max(0.02, u.open * (P.open > 0.3 ? blink : 1));
  const showArc = Math.abs(u.arcT) > 0.5;
  for (const e of u.eyes) {
    const { pupil, arc } = e.metadata;
    pupil.isVisible = !showArc; if (pupil.metadata.outline) pupil.metadata.outline.isVisible = !showArc;
    arc.isVisible = showArc;
    arc.rotation.z = u.arcT < 0 ? Math.PI : 0;
    arc.position.y = u.arcT < 0 ? 0.03 : -0.02;
    pupil.position.set(u.lx, u.ly, 0);
    pupil.scaling.set(1 + Math.max(0, o - 1) * 0.8, o, 1);
  }
  if (u.face) u.face.update(u, state, t, o, showArc); // GLB pig: eyelids, sclera and the decal expressions (pig-face.js)
  for (const bg of u.brows) {
    const d = bg.metadata;
    d.m.position.y = 0.135 + u.browY;
    setXYZ(bg, d.euler[0], d.euler[1], d.sx * u.browTilt); // three: lookAt's x,y kept, z replaced
  }

  // --- ears: flick + state reactions
  const flick = Math.max(0, Math.sin(t * 1.3 + 1 + u.seed)) ** 12 * Math.sin(t * 40) * 0.25;
  u.ears.forEach((e, i) => {
    const sx = i ? 1 : -1, r = e.rotation;
    r.copyFrom(e.metadata.base);
    r.z += sx * (u.earUp + (state === 'idle' ? flick * (i ? 1 : 0.4) : 0));
    r.x += Math.sin(t * 2.2 + i) * 0.02;
    if (state === 'surprised') r.z += sx * Math.sin(t * 30 + i) * 0.05;
    if (state === 'sniff') r.x += Math.max(0, Math.sin(t * 2.4 + i * 1.7)) ** 8 * 0.3; // little twitches
    if (state === 'walk') r.x += Math.sin(t * 8 - 1 + i) * 0.12;
    if (state === 'happy') r.z += sx * Math.abs(Math.sin(t * 6)) * 0.25;
  });

  // --- tail / state motion
  let wig = 0.25;
  u.tail.rotation.set(0, 0, 0);
  if (state === 'idle') { // occasional head tilt
    hr.z = Math.max(0, Math.sin(t * 0.5 + 2 + u.seed)) ** 5 * 0.22 * Math.sign(Math.sin(t * 0.17 + u.seed) || 1);
  }
  if (state === 'walk') {
    const w = t * 8;
    L.legFL.rotation.x = L.legBR.rotation.x = Math.sin(w) * 0.7;
    L.legFR.rotation.x = L.legBL.rotation.x = -Math.sin(w) * 0.7;
    u.root.position.y = Math.abs(Math.sin(w)) * 0.035;
    u.root.rotation.z = Math.sin(w) * 0.035;
    hr.x += Math.sin(w * 2) * 0.04;
    wig = 0.4;
  } else if (state === 'sniff') {
    hr.x = 0.55 + Math.sin(t * 1.5) * 0.08;
    u.head.position.y -= 0.14; u.head.position.z += 0.06;
    const s = 1 + Math.sin(t * 22) * 0.1;
    u.snout.scaling.set(s, 1 / s, s);
    u.snout.rotation.x = Math.sin(t * 22) * 0.05;
    hr.y = Math.sin(t * 1.2) * 0.2 + yaw * 0.2;
    L.legFL.rotation.x = L.legFR.rotation.x = -0.15;
    u.root.rotation.x = 0.04;
    if (t > u.nextSnort) { // snort puff burst
      u.nextSnort = t + 0.9;
      u.snout.computeWorldMatrix(true);
      for (let n = 0; n < 3; n++) {
        const p = u.puffs.find((q) => !q.isVisible); if (!p) break;
        toLocal(pig, u.snout.getAbsolutePosition(), _w2);
        p.position.copyFrom(_w2).addInPlace(_v.set((Math.random() - 0.5) * 0.12, 0.03, 0.16));
        p.metadata.life = 0.8; p.metadata.v.set((Math.random() - 0.5) * 0.15, 0.12 + Math.random() * 0.1, 0.35 + Math.random() * 0.2);
        p.isVisible = true;
      }
    }
  } else if (state === 'happy') {
    const h = Math.abs(Math.sin(t * 6));
    u.root.position.y = h * 0.22;
    const sq = 1 - (1 - h) * 0.05;
    u.root.scaling.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    hr.z = Math.sin(t * 6) * 0.12; hr.x = -0.12;
    Object.values(L).forEach((l, i) => { l.rotation.x = (h - 0.4) * (i % 2 ? 0.5 : -0.5); });
    wig = 0.7;
  } else if (state === 'surprised') {
    u.root.position.y = 0.03; u.root.scaling.set(0.98, 1.03, 0.98);
    u.head.position.y += 0.03; hr.x = -0.12;
    L.legFL.rotation.x = -0.1; L.legFR.rotation.x = 0.1;
    wig = 0.1;
  } else if (asleep) {
    u.root.position.y = -u.legH * 0.85;
    L.legFL.rotation.x = L.legFR.rotation.x = -1.35;
    L.legBL.rotation.x = L.legBR.rotation.x = 1.25;
    L.legFL.rotation.z = 0.25; L.legFR.rotation.z = -0.25;
    L.legBL.rotation.z = 0.3; L.legBR.rotation.z = -0.3;
    hr.x = 0.28 + breathe * 2; hr.z = 0.12; hr.y = 0.25;
    u.head.position.y -= 0.1;
    wig = 0.05;
  }
  setXYZ(u.head, hr.x, hr.y, hr.z);
  if (state !== 'happy' && state !== 'surprised') u.root.scaling.set(1, 1, 1);
  if (!asleep) { L.legFL.rotation.z = L.legFR.rotation.z = L.legBL.rotation.z = L.legBR.rotation.z = 0; }
  const speed = state === 'happy' ? 18 : state === 'walk' ? 12 : asleep ? 1.5 : 6;
  u.tail.rotation.y = Math.sin(t * speed) * wig;
  u.tail.rotation.z = Math.sin(t * speed * 0.5) * wig * 0.3;

  // --- floating Zs while asleep (sprites in world space)
  if (asleep || u.zsOn) {
    pig.computeWorldMatrix(true);
    const wm = pig.getWorldMatrix();
    u.zs.forEach((z, i) => {
      z.isVisible = asleep;
      if (!asleep) return;
      const ph = (t * 0.4 + i / 3) % 1;
      _w.set(b.headPos.x + 0.1 + ph * 0.35 + Math.sin(ph * 6 + i) * 0.05, b.headPos.y - u.legH * 0.85 - 0.1 + 0.35 + ph * 0.8, b.headPos.z + 0.05);
      B.Vector3.TransformCoordinatesToRef(_w, wm, z.position);
      z.size = 0.12 + ph * 0.22;
      z.color.a = clamp(Math.min(1, ph * 6) * (1 - ph) * 1.3, 0, 1);
      z.angle = -(-0.2 + Math.sin(ph * 5 + i) * 0.15); // Babylon sprite angle is the opposite sense
    });
    u.zsOn = asleep;
  }

  // --- puffs
  for (const p of u.puffs) {
    if (!p.isVisible) continue;
    p.metadata.life -= dt;
    if (p.metadata.life <= 0) { p.isVisible = false; continue; }
    const a = p.metadata.life / 0.8;
    p.position.addInPlace(_w.copyFrom(p.metadata.v).scaleInPlace(dt));
    p.scaling.setAll(0.02 + (1 - a) * 0.05);
    p.visibility = a * 0.75;
  }
}
