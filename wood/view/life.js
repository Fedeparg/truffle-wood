// Ambient life (DESIGN §33): a few butterflies, leaves drifting down from the trees in the wind,
// drifting cloud shadows (in the toon shader, toon.js) and a slow, never-dark light cycle. Looks only: no gameplay effect.
import * as B from '@babylonjs/core';
import * as F from '../core/farm.js';
import * as S from '../core/sim.js';
import { Builder, lin, TOON } from './toon.js';
import { LOOK } from './scene.js';

const N_FLY = 7;
function butterfly(color) {
  const b = new Builder();
  for (const sx of [-1, 1]) {
    b.add('sphere', { at: [sx * 0.13, 0, 0.02], size: [0.13, 0.012, 0.1], color, ink: 0.008 });
    b.add('sphere', { at: [sx * 0.09, 0, -0.08], size: [0.08, 0.012, 0.06], color, ink: 0.008 });
  }
  b.add('sphere', { at: [0, 0, 0], size: [0.02, 0.02, 0.1], color: lin(0x3b2a22) });
  return b;
}
function leafTex(scene) {
  const t = new B.DynamicTexture('leafTex', { width: 64, height: 64 }, scene, false), c = t.getContext();
  c.clearRect(0, 0, 64, 64); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(32, 4); c.quadraticCurveTo(62, 30, 32, 60); c.quadraticCurveTo(2, 30, 32, 4); c.fill();
  t.hasAlpha = true; t.update(); return t;
}

export class Life {
  constructor(scene, game) {
    this.scene = scene; this.game = game; this._on = true;
    const cols = [lin(0xfffaf0), lin(0xffe04a), lin(0x7fc0f5)]; // white, yellow and blue: they read against the green
    this.flyMeshes = cols.map((c, i) => butterfly(c).build(scene, 'butterfly' + i, { solid: true }));
    this.flies = [...Array(N_FLY)].map((_, i) => ({ m: i % 3, x: 0, z: 0, y: 0, a: Math.random() * 6.28, ph: Math.random() * 10, speed: 0.6 + Math.random() * 0.5, home: null }));
    this.flyBufs = this.flyMeshes.map(m => { const n = this.flies.filter(f => f.m === this.flyMeshes.indexOf(m)).length; const buf = new Float32Array(n * 16); m.thinInstanceSetBuffer('matrix', buf, 16, false); m.metadata.hull.thinInstanceSetBuffer('matrix', buf, 16, false); m.alwaysSelectAsActiveMesh = true; m.metadata.hull.alwaysSelectAsActiveMesh = true; return buf; });
    // leaves: one particle system, emitted from random canopies of grown trees
    const ps = this.leaves = new B.ParticleSystem('leaves', 220, scene);
    ps.particleTexture = leafTex(scene); ps.emitter = new B.Vector3(0, -50, 0);
    ps.color1 = new B.Color4(0.95, 0.55, 0.2, 1); ps.color2 = new B.Color4(0.98, 0.78, 0.3, 1); ps.colorDead = new B.Color4(0.8, 0.45, 0.2, 0);
    ps.minSize = 0.2; ps.maxSize = 0.32; ps.minLifeTime = 4; ps.maxLifeTime = 6.5; ps.minEmitPower = 0.1; ps.maxEmitPower = 0.3;
    ps.gravity = new B.Vector3(0.25, -0.55, 0.1); ps.direction1 = new B.Vector3(-0.5, -0.2, -0.5); ps.direction2 = new B.Vector3(0.5, 0.1, 0.5);
    ps.minAngularSpeed = -2; ps.maxAngularSpeed = 2; ps.minEmitBox = new B.Vector3(-1, -0.3, -1); ps.maxEmitBox = new B.Vector3(1, 0.3, 1);
    ps.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; ps.emitRate = 0; ps.manualEmitCount = 0; ps.start();
    this.leafT = 0;
    this.light = { sun: scene.metadata.lights.sun, hemi: scene.metadata.lights.hemi };
  }
  get enabled() { return this._on; }
  set enabled(v) {
    this._on = !!v; TOON.cloud = v ? 1 : 0;
    for (const m of this.flyMeshes) m.setEnabled(this._on);
  }
  // homes for butterflies: owned plots (flowers grow there)
  pickHome(f) {
    const plots = Object.keys(this.game.plots), c = F.plotCenter(plots[Math.floor(Math.random() * plots.length)]);
    f.home = { x: c.x + (Math.random() - 0.5) * F.PLOT, z: c.z + (Math.random() - 0.5) * F.PLOT, t: 8 + Math.random() * 10 };
    if (!f.x && !f.z) { f.x = f.home.x; f.z = f.home.z; }
  }
  update(t, dt) {
    // a slow light cycle (~7 min): golden morning → bright noon → warm evening, never dark
    const k = Math.sin(t * (2 * Math.PI / 420)) * 0.5 + 0.5, { sun, hemi } = this.light;
    sun.intensity = LOOK.sunI * (0.88 + 0.16 * k);
    sun.diffuse.set(1.0, 0.8 + 0.08 * k, 0.56 + 0.14 * k);
    hemi.intensity = LOOK.hemiI * (0.94 + 0.08 * k);
    if (!this._on) return;
    const m = B.Matrix.Identity(), q = new B.Quaternion(), sc = new B.Vector3(), tr = new B.Vector3();
    // butterflies: wander around a home spot, flap, bob; pick a new home now and then
    const idx = [0, 0, 0];
    for (const f of this.flies) {
      if (!f.home || (f.home.t -= dt) < 0) this.pickHome(f);
      const dx = f.home.x - f.x, dz = f.home.z - f.z, want = Math.atan2(dz, dx) + Math.sin(t * 1.3 + f.ph) * 1.2;
      let da = want - f.a; da = Math.atan2(Math.sin(da), Math.cos(da)); f.a += da * Math.min(1, dt * 2);
      const sp = Math.hypot(dx, dz) < 1 ? f.speed * 0.4 : f.speed;
      f.x += Math.cos(f.a) * sp * dt; f.z += Math.sin(f.a) * sp * dt;
      f.y = F.heightAt(f.x, f.z) + 0.7 + Math.sin(t * 2.1 + f.ph) * 0.25;
      const flap = 0.25 + 0.75 * Math.abs(Math.sin(t * 14 + f.ph));
      B.Quaternion.FromEulerAnglesToRef(0, -f.a + Math.PI / 2, 0, q);
      B.Matrix.ComposeToRef(sc.set(flap * 1.1, 1.1, 1.1), q, tr.set(f.x, f.y, f.z), m);
      m.copyToArray(this.flyBufs[f.m], idx[f.m]++ * 16);
    }
    for (const mesh of this.flyMeshes) { mesh.thinInstanceBufferUpdated('matrix'); mesh.metadata.hull.thinInstanceBufferUpdated('matrix'); }
    // leaves: a few per second from grown trees
    this.leafT -= dt;
    const grown = this.game.trees.filter(S.mature);
    if (grown.length && this.leafT < 0) {
      this.leafT = 1.2 / Math.min(8, grown.length);
      const tr0 = grown[Math.floor(Math.random() * grown.length)], h = tr0.kind === 'hazel' ? 1.8 : tr0.kind === 'poplar' ? 3.4 : 2.6;
      this.leaves.emitter = new B.Vector3(tr0.x, F.heightAt(tr0.x, tr0.z) + h, tr0.z);
      this.leaves.manualEmitCount = (this.leaves.manualEmitCount > 0 ? this.leaves.manualEmitCount : 0) + 1;
    }
  }
}
