// Pig face expressions for the GLB pig (DESIGN §30). Three layers, all driven from animatePig's existing state/blink maths:
//  1. eyes: white sclera + dark pupil (slides with u.lx/u.ly, widens when surprised), a skin eyelid shell that swings down for blinks / drowsy
//     eyes, and the little ^ / u arc shown for happy and sleep (animatePig toggles arc + pupil; this file hides the sclera + lid then);
//  2. decal planes (mouth on the snout, a blush on each cheek, a floating effect above the head) that show one cell of a procedural
//     texture atlas, swapped by rewriting the quad's UVs, like sprite frames;
//  3. brows, ears, snout stay part animations in animatePig.
import * as B from '@babylonjs/core';

const COLS = 4, ROWS = 3, CELL = 128;
export const CELLS = { none: -1, smile: 0, oh: 1, grin: 2, blush: 3, hearts: 4, bang: 5, bubble: 6, sleepy: 7, sweat: 8, spark: 9 };
const ink = '#4a1c28', paintCell = {
  smile: (g) => { g.beginPath(); g.moveTo(34, 52); g.quadraticCurveTo(52, 78, 64, 56); g.quadraticCurveTo(76, 78, 94, 52); g.stroke(); },
  oh: (g) => { g.beginPath(); g.ellipse(64, 66, 22, 28, 0, 0, 7); g.fillStyle = '#5a1c2c'; g.fill(); g.stroke(); g.beginPath(); g.ellipse(64, 80, 12, 8, 0, 0, 7); g.fillStyle = '#ff7f95'; g.fill(); },
  grin: (g) => { g.beginPath(); g.moveTo(22, 40); g.quadraticCurveTo(64, 50, 106, 40); g.quadraticCurveTo(100, 100, 64, 100); g.quadraticCurveTo(28, 100, 22, 40); g.fillStyle = '#5a1c2c'; g.fill(); g.stroke();
    g.save(); g.clip(); g.beginPath(); g.ellipse(64, 104, 26, 20, 0, 0, 7); g.fillStyle = '#ff7f95'; g.fill(); g.restore(); },
  blush: (g) => { g.fillStyle = 'rgba(255,92,128,0.62)'; g.beginPath(); g.ellipse(64, 64, 52, 34, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 5;
    for (const x of [44, 64, 84]) { g.beginPath(); g.moveTo(x, 52); g.lineTo(x - 8, 74); g.stroke(); } },
  hearts: (g) => { const heart = (x, y, s, c) => { g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.5, y - s * 0.2, x - s * 0.7, y - s * 1.1, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.5, y - s * 0.2, x, y + s * 0.9);
      g.fillStyle = c; g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); }; heart(38, 78, 24, '#ff4f78'); heart(88, 50, 30, '#ff7a98'); },
  bang: (g) => { g.lineWidth = 12; g.strokeStyle = '#7a2e12'; g.fillStyle = '#ffd23a'; g.beginPath(); g.roundRect(52, 14, 24, 62, 11); g.stroke(); g.fill(); g.beginPath(); g.arc(64, 100, 12, 0, 7); g.stroke(); g.fill(); },
  bubble: (g) => { g.lineWidth = 7; g.strokeStyle = 'rgba(120,170,220,0.95)'; g.fillStyle = 'rgba(200,230,255,0.6)'; g.beginPath(); g.arc(64, 66, 38, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(50, 50, 9, 6, -0.7, 0, 7); g.fill(); },
  sleepy: (g) => { g.beginPath(); g.moveTo(40, 66); g.quadraticCurveTo(52, 56, 64, 66); g.quadraticCurveTo(76, 76, 88, 66); g.stroke(); },
  sweat: (g) => { g.lineWidth = 7; g.strokeStyle = '#3f7fbf'; g.fillStyle = '#9bd2ff'; g.beginPath(); g.moveTo(64, 14); g.quadraticCurveTo(100, 62, 64, 100); g.quadraticCurveTo(28, 62, 64, 14); g.fill(); g.stroke(); },
  spark: (g) => { g.fillStyle = '#fff6b0'; g.strokeStyle = '#e0a020'; g.lineWidth = 6; for (const [x, y, s] of [[40, 70, 26], [88, 42, 20]]) { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? s * 0.28 : s; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); } },
};
const shared = new WeakMap();
function atlas(scene) { // one texture + one unlit alpha material per scene
  let s = shared.get(scene); if (s) return s;
  const tex = new B.DynamicTexture('pigFaceAtlas', { width: COLS * CELL, height: ROWS * CELL }, scene, true, B.Texture.BILINEAR_SAMPLINGMODE), g = tex.getContext();
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [name, i] of Object.entries(CELLS)) { if (i < 0) continue; g.save(); g.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL); g.lineWidth = 9; g.strokeStyle = ink; paintCell[name](g); g.restore(); }
  tex.update(); tex.hasAlpha = true;
  const mat = new B.StandardMaterial('pigFaceMat', scene); mat.disableLighting = true; mat.diffuseColor = B.Color3.Black(); mat.specularColor = B.Color3.Black();
  mat.emissiveTexture = tex; mat.opacityTexture = tex; mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.zOffset = -2;
  return (s = { tex, mat }, shared.set(scene, s), s);
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// state -> [mouth, cheeks, fx]
const FACES = { idle: ['smile', null, null], walk: ['smile', null, null], sniff: [null, null, null], happy: ['grin', 'blush', 'hearts'], surprised: ['oh', null, 'bang'], sleep: ['sleepy', 'blush', 'bubble'] };

// the decal half of the face: binds 4 quads (mouth, cheek L/R, fx) to the atlas; returns set(state, t)
function bindDecals(scene, decals) {
  const A = atlas(scene);
  for (const d of decals) { d.material = A.mat; d.metadata = { ...(d.metadata || {}), uv0: Array.from(d.getVerticesData(B.VertexBuffer.UVKind)) }; d.cell = -2; }
  const [mouth, cL, cR, fx] = decals, fxBase = { y: fx.position.y, s: fx.scaling.clone() };
  const setCell = (d, name) => { // show an atlas cell on a decal quad (name null = hidden); the quad's own 0..1 UVs are squeezed into the cell
    const i = name ? CELLS[name] : -1; if (d.cell === i) return; d.cell = i; d.isVisible = i >= 0; if (i < 0) return;
    const uv = d.metadata.uv0, out = new Array(uv.length), cu = (i % COLS) / COLS, cv = Math.floor(i / COLS) / ROWS;
    for (let k = 0; k < uv.length; k += 2) { out[k] = cu + uv[k] / COLS; out[k + 1] = 1 - (cv + uv[k + 1] / ROWS); /* texture v runs bottom-up (default invertY) */ }
    d.updateVerticesData(B.VertexBuffer.UVKind, out);
  };
  return (state, t) => {
    const F = FACES[state] || FACES.idle;
    setCell(mouth, F[0]); setCell(cL, F[1]); setCell(cR, F[1]); setCell(fx, F[2]);
    if (F[2]) { const k = state === 'sleep' ? 1 + Math.sin(t * 1.2) * 0.22 : 1 + Math.sin(t * 7) * 0.08; fx.position.y = fxBase.y + (state === 'happy' ? Math.abs(Math.sin(t * 3)) * 0.1 : 0);
      fx.scaling.set(fxBase.s.x * k, fxBase.s.y * k, 1); }
  };
}

// stickers only, for the procedural round pig (owner: keep its own eyes/shape, add mouth + blush + effects). Quads are built here, placed like the
// GLB pig's decals. head/snout: the pig's nodes; HS: head ellipsoid radii; dirOnHead(dir, k) -> point; lookQuat(dir) -> node rotation setter.
export function makeStickers(scene, head, snout, HS, dirOnHead, orient) {
  const quad = (name, w, h, parent) => { const m = new B.Mesh(name, scene), vd = new B.VertexData();
    vd.positions = [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0]; vd.uvs = [0, 1, 1, 1, 1, 0, 0, 0]; vd.indices = [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2];
    vd.normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]; vd.applyToMesh(m, true); m.parent = parent; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; return m; };
  const mouth = quad('stickerMouth', 0.16, 0.16, snout); mouth.position.set(0, -0.115, 0.185); orient(mouth, null, [-0.1, 0, 0]);
  const cheeks = [-1, 1].map((sx) => { const d = [sx * 0.88, -0.28, 0.42], m = quad('stickerCheek', 0.22, 0.22, head); m.position.set(...dirOnHead(d, 1.04)); orient(m, d); return m; });
  const fx = quad('stickerFx', 0.34, 0.34, head); fx.position.set(0, HS[1] + 0.2, 0.1); orient(fx, null, [-0.75, 0, 0]);
  const set = bindDecals(scene, [mouth, ...cheeks, fx]);
  return { update(u, state, t) { set(state, t); } };
}

export function makeFace(scene, by, kind) {
  const set = bindDecals(scene, ['decalMouth', 'decalCheekL', 'decalCheekR', 'decalFx'].map((n) => by[n]));
  return { kind,
    // called by animatePig after its own pupil/arc handling. o = eye openness (blink included), showArc = happy/sleep arcs are on
    update(u, state, t, o, showArc) {
      set(state, t);
      const wide = 1 + Math.max(0, o - 1) * 0.5;
      for (const e of u.eyes) {
        const m = e.metadata, side = e.name.slice(-1), scl = by['scl' + side], lid = by['lid' + side];
        scl.isVisible = !showArc; lid.isVisible = !showArc;
        m.pupil.scaling.set(wide, wide, 1); scl.scaling.set(1 + (wide - 1) * 0.5, 1 + (wide - 1) * 0.5, 1);
        lid.rotation.x = -clamp(o, 0, 1) * 2.7; // 0 = shut over the eye, ~155 deg = swung up and back into the head
      }
    } };
}
