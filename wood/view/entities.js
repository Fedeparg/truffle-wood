// Living things on the farm: trees (sapling -> grown), truffle spots, pigs and the cart. Reads the sim state every frame.
import * as B from '@babylonjs/core';
import * as F from '../core/farm.js';
import * as E from '../core/economy.js';
import * as S from '../core/sim.js';
import * as Mo from './models.js';
import { makePig, animatePig } from './pig/pig.js';

const PIG_SCALE = 0.62;
const TRUFFLE_R = 0.17;

export class Entities {
  constructor(scene, shadows, game) {
    this.scene = scene; this.shadows = shadows; this.game = game;
    this.treeModels = {};
    for (const kind of Object.keys(E.TREES)) this.treeModels[kind] = [0, 1, 2].map(v => this.prep(Mo[kind](v * 13 + 7).build(scene, `${kind}${v}`, { wind: true })));
    this.saplingModel = this.prep(Mo.sapling().build(scene, 'sapling'));
    this.trees = new Map();   // tree id -> { node, big, small }
    this.pigs = new Map();    // pig id -> { node, x, z, yaw, mood, moodT }
    const cart = Mo.cart().build(scene, 'cart');
    cart.position.set(F.CART.x, F.heightAt(F.CART.x, F.CART.z), F.CART.z + 0.3); cart.rotation.y = Math.PI; cart.scaling.setAll(0.62);
    shadows.addShadowCaster(cart); cart.receiveShadows = true; this.cart = cart;
    // spots: thin instances (mound always under a grown tree's spots; the truffle shows when ripe)
    this.spotMesh = { mound: Mo.mound().build(scene, 'mound', { solid: true }) };
    for (const kind of Object.keys(E.TRUFFLES)) this.spotMesh[kind] = Mo.truffle(kind).build(scene, 'truffle-' + kind);
    for (const m of Object.values(this.spotMesh)) { m.receiveShadows = true; shadows.addShadowCaster(m); m.alwaysSelectAsActiveMesh = true; if (m.metadata?.hull) m.metadata.hull.alwaysSelectAsActiveMesh = true; }
    this.mat = new B.Matrix(); this.q = new B.Quaternion(); this.v3 = new B.Vector3(); this.s3 = new B.Vector3();
    this.wob = new Map(); // "tree:spot" -> wobble amount (hand taps)
    this.golden = Mo.truffle('gold').build(scene, 'golden'); this.golden.setEnabled(false); shadows.addShadowCaster(this.golden);
    this.bubbles = new B.SpriteManager('ripe', bubbleTexture(), 500, 128, scene);
    this.bubbles.fogEnabled = false; this.bubbles.isPickable = false; this.bubblePool = [];
  }
  prep(mesh) { mesh.setEnabled(false); this.shadows.addShadowCaster(mesh); mesh.receiveShadows = true; return mesh; }
  inst(model, name) {
    const node = new B.TransformNode(name, this.scene), m = model.createInstance(name + 'm'); m.parent = node;
    const hull = model.metadata?.hull; if (hull) { const h = hull.createInstance(name + 'h'); h.parent = node; }
    this.shadows.addShadowCaster(m); return node;
  }
  syncTrees(t) {
    const g = this.game;
    for (const tree of g.trees) {
      let e = this.trees.get(tree.id);
      if (!e) {
        const big = this.inst(this.treeModels[tree.kind][tree.seed % 3], 'tree' + tree.id), small = this.inst(this.saplingModel, 'sap' + tree.id);
        const y = F.heightAt(tree.x, tree.z);
        for (const n of [big, small]) { n.position.set(tree.x, y - 0.05, tree.z); n.rotation.y = tree.seed; }
        e = { big, small, shown: 0, pop: 0 }; this.trees.set(tree.id, e);
      }
      const gr = S.growth(tree), k = gr < 0.15 ? 0 : (gr - 0.15) / 0.85;
      e.shown += (k - e.shown) * 0.1;
      const grown = e.shown > 0.02, base = tree.kind === 'oak' ? 0.52 : tree.kind === 'poplar' ? 0.62 : 0.6;
      e.small.setEnabled(!grown);
      e.big.setEnabled(grown);
      if (e.pop > 0) e.pop = Math.max(0, e.pop - 0.03);
      const sq = 1 + Math.sin(t * 20) * e.pop * 0.12;
      e.big.scaling.set(base * (0.3 + 0.7 * e.shown) * sq, base * (0.3 + 0.7 * e.shown) / sq, base * (0.3 + 0.7 * e.shown) * sq);
      e.small.scaling.setAll(1.2 + gr * 3);
    }
  }
  syncSpots(t) {
    const g = this.game, bufs = {}, count = {}; let nb = 0;
    for (const k of Object.keys(this.spotMesh)) { bufs[k] = []; count[k] = 0; }
    for (const tree of g.trees) {
      if (!S.mature(tree)) continue;
      const kind = E.TREES[tree.kind].truffle;
      tree.spots.forEach((s, i) => {
        const w = S.spotWorld(tree, i), y = F.heightAt(w.x, w.z), key = tree.id + ':' + i, wob = this.wob.get(key) || 0;
        const m = 0.18 + 0.12 * Math.min(1, s.g * 1.2);
        bufs.mound.push(this.compose(w.x, y, w.z, m * (1 + wob * 0.2), m * (1 - wob * 0.3), m, 0, tree.seed + i, 0));
        if (S.ripe(s)) { // pokes out of the mound and breathes a little so it catches the eye
          const lift = (s.taps / Math.max(1, E.stat(g, 'trowel'))) * 0.08 + wob * 0.05, b = 1 + Math.sin(t * 3 + i) * 0.04;
          bufs[kind].push(this.compose(w.x, y + 0.07 + lift, w.z, TRUFFLE_R * b, TRUFFLE_R * b, TRUFFLE_R * b, wob * 0.6, tree.seed * 3 + i, wob * 0.4));
          if (!s.claim) { // a little bubble over ripe truffles no pig is going for: "dig me!"
            const sp = this.bubblePool[nb] || (this.bubblePool[nb] = new B.Sprite('b', this.bubbles));
            sp.isVisible = true; sp.position.set(w.x, y + 0.95 + Math.sin(t * 3 + i * 1.7) * 0.06, w.z); sp.size = 0.95; nb++;
          }
        }
        if (wob) this.wob.set(key, Math.max(0, wob - 0.08));
      });
    }
    for (let k = nb; k < this.bubblePool.length; k++) this.bubblePool[k].isVisible = false;
    for (const [k, list] of Object.entries(bufs)) {
      const mesh = this.spotMesh[k], arr = new Float32Array(Math.max(1, list.length) * 16);
      if (!list.length) B.Matrix.Scaling(0, 0, 0).copyToArray(arr, 0); else list.forEach((m, i) => m.copyToArray(arr, i * 16));
      for (const tgt of [mesh, mesh.metadata?.hull].filter(Boolean)) tgt.thinInstanceSetBuffer('matrix', arr, 16, false);
    }
  }
  compose(x, y, z, sx, sy, sz, rx, ry, rz) {
    B.Quaternion.FromEulerAnglesToRef(rx, ry, rz, this.q);
    return B.Matrix.Compose(this.s3.set(sx, sy, sz), this.q, this.v3.set(x, y, z));
  }
  syncPigs(t, dt) {
    for (const p of this.game.pigs) {
      let e = this.pigs.get(p.id);
      if (!e) {
        const node = makePig(this.scene, p.kind); node.scaling.setAll(PIG_SCALE);
        node.getChildMeshes().forEach(m => { this.shadows.addShadowCaster(m); m.receiveShadows = true; });
        e = { node, x: p.x, z: p.z, yaw: p.dir || 0, mood: null, moodT: 0 }; this.pigs.set(p.id, e);
      }
      const moved = Math.hypot(p.x - e.x, p.z - e.z); e.x = p.x; e.z = p.z;
      if (moved > 1e-4 && p.dir !== undefined) { let d = p.dir - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, dt * 10); }
      e.node.position.set(p.x, F.heightAt(p.x, p.z), p.z); e.node.rotation.y = e.yaw;
      e.moodT = Math.max(0, e.moodT - dt);
      let state = moved > 1e-4 ? 'walk' : 'idle';
      if (p.state === 'dig') state = 'sniff';
      if (p.state === 'munch') state = 'happy';
      if (p.happy > 0 && state === 'idle') state = 'happy';
      if (e.moodT > 0) state = e.mood;
      animatePig(e.node, t, state);
      if (p.state === 'dig') e.node.position.y += Math.abs(Math.sin(t * 14)) * 0.03; // digging: a busy little bounce
    }
  }
  mood(pigId, state, secs) { const e = this.pigs.get(pigId); if (e) { e.mood = state; e.moodT = secs; } }
  syncGolden(t) {
    const gd = this.game.golden; this.golden.setEnabled(!!gd);
    this.goldBubble ||= Object.assign(new B.Sprite('gold', this.bubbles), { color: new B.Color4(1, 0.82, 0.35, 1), size: 1.25 });
    this.goldBubble.isVisible = !!gd; if (!gd) return;
    const fade = Math.min(1, gd.ttl / 1.5), rise = Math.min(1, (13 - gd.ttl) * 3), s = 0.5 * Math.min(fade, rise) * (1 + Math.sin(t * 6) * 0.06);
    this.golden.position.set(gd.x, F.heightAt(gd.x, gd.z) + 0.3 + Math.sin(t * 2.5) * 0.08, gd.z);
    this.golden.rotation.y = t * 1.6; this.golden.scaling.setAll(Math.max(0.001, s));
    this.goldBubble.position.set(gd.x, this.golden.position.y + 1.25 + Math.sin(t * 4) * 0.1, gd.z);
  }
  update(t, dt) { this.syncTrees(t); this.syncSpots(t); this.syncPigs(t, dt); this.syncGolden(t); }
}

// the "ripe truffle" bubble: a cream speech bubble with a little truffle and a sparkle
function bubbleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.lineJoin = 'round'; x.lineWidth = 8; x.strokeStyle = '#3b2a22'; x.fillStyle = '#fff6e6';
  x.beginPath(); x.arc(64, 54, 40, 0, Math.PI * 2); x.moveTo(52, 90); x.lineTo(64, 118); x.lineTo(76, 90); x.closePath();
  x.stroke(); x.fill(); x.beginPath(); x.arc(64, 54, 36, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#3a2a22'; x.beginPath(); x.ellipse(62, 60, 20, 17, 0.3, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#5a4436'; for (const [a, b] of [[54, 54], [66, 50], [70, 62], [58, 66]]) { x.beginPath(); x.arc(a, b, 3, 0, 6.3); x.fill(); }
  x.fillStyle = '#f2b84b'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 3 : 10; x.lineTo(86 + Math.cos(a) * r, 34 + Math.sin(a) * r); } x.fill();
  return c.toDataURL();
}
