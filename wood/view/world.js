// The diorama ground: terrain with the stream and the hills, owned plots (tidy, fenced, grassy) vs land for sale (overgrown,
// darker, with bushes and a sign), and a forest bank all around so the farm sits in a clearing.
import * as B from '@babylonjs/core';
import * as F from '../core/farm.js';
import { rng, fbm } from '../core/rng.js';
import { mats, lin, mixc, placeInstances } from './toon.js';
import * as Mo from './models.js';

const C = {
  owned: [lin(0x93a64a), lin(0x7d9840), lin(0xb2ad58)], wild: [lin(0x5f7a3c), lin(0x4e6834), lin(0x74803e)],
  hills: [lin(0xb4ad6a), lin(0x9c9a5c), lin(0xcabf86)], stream: [lin(0x5f9a4c), lin(0x4f8a48), lin(0x78a856)],
  bank: lin(0x6b5640), forest: lin(0x4c6134), path: lin(0xc9aa7c),
};
const HALF = 70, STEP = 0.7;

export class World {
  constructor(scene, shadows, game) {
    this.scene = scene; this.shadows = shadows; this.game = game;
    this.buildGround(); this.buildStream(); this.buildForest();
    this.models = {
      bush: [0, 1, 2].map(i => Mo.bush(i * 7 + 2).build(scene, 'bush' + i)),
      tuft: Mo.tuft(3).build(scene, 'tuft', { wind: true }),
      post: Mo.post().build(scene, 'post'), rail: Mo.rail().build(scene, 'rail'),
      sign: Mo.sign().build(scene, 'sign'),
      flowers: [0, 1, 2].map(i => Mo.flowers(i).build(scene, 'flowers' + i, { wind: true })),
      reeds: Mo.reeds(4).build(scene, 'reeds', { wind: true }),
      lavender: Mo.lavender(6).build(scene, 'lavender', { wind: true }),
      limestone: Mo.limestone(8).build(scene, 'limestone', { solid: true }),
    };
    shadows.addShadowCaster(this.models.limestone); // no receiveShadows: its flat top gets shadow acne
    for (const m of [...this.models.flowers, this.models.reeds, this.models.lavender]) m.receiveShadows = true;
    for (const m of [...this.models.bush, this.models.post, this.models.rail, this.models.sign]) { shadows.addShadowCaster(m); m.receiveShadows = true; }
    this.models.tuft.receiveShadows = true;
    this.refresh();
  }
  buildGround() {
    const W = Math.round(2 * HALF / STEP) + 1, pos = new Float32Array(W * W * 3), idx = [];
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = -HALF + i * STEP, z = -HALF + j * STEP; pos.set([x, F.heightAt(x, z), z], (j * W + i) * 3);
    }
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    const nrm = new Float32Array(pos.length); B.VertexData.ComputeNormals(pos, idx, nrm, { useRightHandedSystem: true });
    const mesh = new B.Mesh('ground', this.scene), vd = new B.VertexData();
    vd.positions = pos; vd.indices = idx; vd.normals = nrm; vd.colors = new Float32Array(W * W * 4); vd.applyToMesh(mesh, true);
    mesh.material = mats(this.scene).lit; mesh.receiveShadows = true; mesh.isPickable = true;
    this.ground = mesh; this.W = W; this.pos = pos;
  }
  // recolour the ground from the owned plots (called when land is bought)
  colourGround() {
    const { W, pos } = this, col = new Float32Array(W * W * 4), plots = this.game.plots;
    for (let k = 0; k < W * W; k++) {
      const x = pos[k * 3], z = pos[k * 3 + 2], n1 = fbm(x / 9, z / 9, 21), n2 = fbm(x / 3, z / 3, 33);
      const pk = F.plotAt(x, z), owned = plots[pk], inside = F.inGrid(pk);
      // each biome has its own grass: dry ochre on the limestone hills, lush green by the stream; wild land is the same, darker
      const bio = C[F.biomeOf(pk)] || C.owned, pal = [0, 1, 2].map(i => mixc(C.owned[i], bio[i], bio === C.owned ? 0 : 0.75));
      let c = mixc(pal[0], pal[1], 0.5 + 0.5 * n1); c = mixc(c, pal[2], Math.max(0, n2) * 0.5);
      if (!owned) c = mixc(c, C.wild[0], 0.45);
      if (!inside) c = mixc(c, C.forest, 0.55);
      const sd = Math.abs(x - F.streamX(z)); if (sd < 2) c = mixc(c, C.bank, Math.min(1, (2 - sd) * 0.8));
      // a worn patch in front of the cart
      const cd = Math.hypot(x - F.CART.x, (z - F.CART.z - 0.6) * 1.3); if (cd < 2.6) c = mixc(c, C.path, Math.min(1, (2.6 - cd) * 0.7) * 0.85);
      col.set([c[0], c[1], c[2], 1], k * 4);
    }
    this.ground.setVerticesData(B.VertexBuffer.ColorKind, col, true);
  }
  buildStream() {
    const pts = [], idx = [], n = 120;
    for (let k = 0; k <= n; k++) {
      const z = -HALF + k * (2 * HALF / n), x = F.streamX(z), w = 1.05;
      pts.push(x - w, F.STREAM_Y, z, x + w, F.STREAM_Y, z);
      if (k < n) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const mesh = new B.Mesh('stream', this.scene), vd = new B.VertexData();
    vd.positions = pts; vd.indices = idx; vd.normals = pts.map((_, i) => (i % 3 === 1 ? 1 : 0)); vd.applyToMesh(mesh);
    const m = new B.StandardMaterial('water', this.scene);
    m.diffuseColor = new B.Color3(0.2, 0.5, 0.52); m.emissiveColor = new B.Color3(0.1, 0.24, 0.26);
    m.specularColor = new B.Color3(1, 0.85, 0.6); m.specularPower = 90; m.alpha = 0.85; m.backFaceCulling = false;
    mesh.material = m; mesh.isPickable = false;
  }
  // the forest bank outside the grid: rows of round trees, denser and taller farther out
  buildForest() {
    const r = rng(77), items = { oak: [[], [], []], pine: [[], [], []] }, lim = (F.GRID + 0.5) * F.PLOT;
    for (let k = 0; k < 1400; k++) {
      const x = (r() * 2 - 1) * (HALF - 2), z = (r() * 2 - 1) * (HALF - 2), edge = Math.max(Math.abs(x), Math.abs(z)) - lim;
      if (edge < 1.5 || r() > 0.25 + edge * 0.05) continue;
      if (Math.abs(x - F.streamX(z)) < 2.5) continue;
      const kind = r() < 0.35 + edge * 0.02 ? 'pine' : 'oak', v = Math.floor(r() * 3);
      items[kind][v].push({ x, y: F.heightAt(x, z) - 0.1, z, s: 0.9 + r() * 0.6 + edge * 0.01, yaw: r() * 6.28 });
    }
    for (const kind of ['oak', 'pine']) items[kind].forEach((list, v) => {
      if (!list.length) return;
      const mesh = Mo[kind](v * 11 + 5).build(this.scene, `forest-${kind}${v}`, { wind: true });
      placeInstances(mesh, list); this.shadows.addShadowCaster(mesh); mesh.receiveShadows = true;
    });
  }
  // overgrowth on land for sale, fences around the owned land, grass tufts, signs on buyable plots
  refresh() {
    const g = this.game, r = rng(5), bushes = [[], [], []], tufts = [], posts = [], rails = [], signs = [];
    const flowers = [[], [], []], reeds = [], lavender = [], limes = [], none = [{ x: 0, y: -99, z: 0, s: 0 }];
    this.colourGround();
    for (let px = -F.GRID; px <= F.GRID; px++) for (let pz = -F.GRID; pz <= F.GRID; pz++) {
      const k = F.key(px, pz), c = F.plotCenter(k), owned = g.plots[k];
      const pr = rng(px * 131 + pz * 7 + 1000);
      if (!owned) for (let i = 0; i < 6; i++) {
        const x = c.x + (pr() - 0.5) * F.PLOT * 0.9, z = c.z + (pr() - 0.5) * F.PLOT * 0.9;
        if (Math.abs(x - F.streamX(z)) < 1.8) continue;
        bushes[i % 3].push({ x, y: F.heightAt(x, z) - 0.05, z, s: 0.45 + pr() * 0.35, yaw: pr() * 6 });
      }
      // biome dressing: flowers in the meadow, reeds along the stream, lavender and limestone on the hills
      const bio = F.biomeOf(k), slots = [...Array(F.SLOTS).keys()].map(i => F.slotPos(k, i));
      for (let i = 0; i < (owned ? 14 : 8); i++) {
        const x = c.x + (pr() - 0.5) * F.PLOT * 0.95, z = c.z + (pr() - 0.5) * F.PLOT * 0.95, sd = Math.abs(x - F.streamX(z));
        if (sd < 1.2 || Math.hypot(x - F.CART.x, z - F.CART.z) < 2.6) continue;
        if (slots.some(p => Math.hypot(x - p.x, z - p.z) < 2.2)) continue; // keep the truffle rings around tree slots clear
        const it = { x, y: F.heightAt(x, z), z, s: 0.8 + pr() * 0.5, yaw: pr() * 6 };
        if (bio === 'meadow') flowers[i % 3].push(it);
        else if (bio === 'hills') {
          if (i % 3) { lavender.push(it); continue; }
          limes.push({ ...it, s: 0.6 + pr() * 0.6, y: it.y - 0.1 });
        }
        else if (sd < 3.2) reeds.push(it); else if (i % 2) flowers[0].push(it);
      }
      const n = owned ? 70 : 25;
      for (let i = 0; i < n; i++) {
        const x = c.x + (pr() - 0.5) * F.PLOT, z = c.z + (pr() - 0.5) * F.PLOT;
        if (Math.abs(x - F.streamX(z)) < 1.4 || Math.hypot(x - F.CART.x, z - F.CART.z) < 2.6) continue;
        tufts.push({ x, y: F.heightAt(x, z), z, s: (owned ? 0.8 : 1.4) * (0.8 + pr() * 0.5), yaw: pr() * 6 });
      }
      if (owned) { // fence on every edge that borders land we don't own
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (g.plots[F.key(px + dx, pz + dz)]) continue;
          const ex = c.x + dx * F.PLOT / 2, ez = c.z + dz * F.PLOT / 2, along = dx ? [0, 1] : [1, 0];
          for (let s = 0; s < 4; s++) {
            const t = -F.PLOT / 2 + s * F.PLOT / 4, x = ex + along[0] * t, z = ez + along[1] * t;
            if (Math.abs(x - F.streamX(z)) < 1.3) continue;
            posts.push({ x, y: F.heightAt(x, z), z, s: 1 });
            const x2 = x + along[0] * F.PLOT / 4, z2 = z + along[1] * F.PLOT / 4;
            if (Math.abs(x2 - F.streamX(z2)) < 1.3) continue;
            rails.push({ x, y: F.heightAt(x, z), z, s: [F.PLOT / 4, 1, 1], yaw: dx ? -Math.PI / 2 : 0,
              tilt: 0 });
          }
        }
      }
    }
    for (const k of F.buyablePlots(g.plots)) { const c = F.plotCenter(k); signs.push({ x: c.x, y: F.heightAt(c.x, c.z), z: c.z, s: 1.3, yaw: 0.3, key: k }); }
    this.models.bush.forEach((m, i) => placeInstances(m, bushes[i].length ? bushes[i] : [{ x: 0, y: -99, z: 0, s: 0 }]));
    placeInstances(this.models.tuft, tufts);
    placeInstances(this.models.post, posts.length ? posts : [{ x: 0, y: -99, z: 0, s: 0 }]);
    placeInstances(this.models.rail, rails.length ? rails : [{ x: 0, y: -99, z: 0, s: 0 }]);
    placeInstances(this.models.sign, signs.length ? signs : [{ x: 0, y: -99, z: 0, s: 0 }]);
    this.models.flowers.forEach((m, i) => placeInstances(m, flowers[i].length ? flowers[i] : none));
    placeInstances(this.models.reeds, reeds.length ? reeds : none);
    placeInstances(this.models.lavender, lavender.length ? lavender : none);
    placeInstances(this.models.limestone, limes.length ? limes : none);
    this.signs = signs;
  }
}
