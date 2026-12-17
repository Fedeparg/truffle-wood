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
  // the stream: a ribbon with its own toon water shader (refs: Wind Waker / A Short Hike stylised water): flow streaks that
  // run downstream, foam along the banks, sun glints. u = across (0..1), v = metres along the stream.
  buildStream() {
    const pts = [], uvs = [], idx = [], n = 160, D = 0.8; // D: how far the falling sheet reaches past the lip
    // surface height: the upper pool, then a parabola over the lip (water leaves it moving forward and drops), then the channel
    const yAt = z => { const s = (z - F.FALL_Z) / D; return s <= 0 ? F.waterY(F.FALL_Z - 1) : s >= 1 ? F.STREAM_Y : F.STREAM_Y + F.FALL_H * (1 - s * s); };
    const zs = []; for (let k = 0; k <= n; k++) zs.push(-HALF + k * (2 * HALF / n));
    for (let k = 0; k <= 8; k++) zs.push(F.FALL_Z + D * (k / 8)); zs.push(F.FALL_Z - 0.3);
    zs.sort((a, b) => a - b);
    let v = 0, px = null, py = null, pz = null;
    zs.forEach((z, k) => {
      const x = F.streamX(z), y = yAt(z), w = 1.05;
      if (px != null) v += Math.hypot(x - px, y - py, z - pz); px = x; py = y; pz = z;
      pts.push(x - w, y, z, x + w, y, z); uvs.push(0, v, 1, v);
      if (k < zs.length - 1) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const mesh = new B.Mesh('stream', this.scene), vd = new B.VertexData();
    vd.positions = pts; vd.indices = idx; vd.uvs = uvs; vd.normals = pts.map((_, i) => (i % 3 === 1 ? 1 : 0)); vd.applyToMesh(mesh);
    B.Effect.ShadersStore.woodWaterVertexShader = `
      precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 worldViewProjection; uniform mat4 world;
      varying vec2 vUV; varying vec3 vW;
      void main() { vUV = uv; vW = (world * vec4(position, 1.0)).xyz; gl_Position = worldViewProjection * vec4(position, 1.0); }`;
    B.Effect.ShadersStore.woodWaterFragmentShader = `
      precision highp float; varying vec2 vUV; varying vec3 vW; uniform float time; uniform vec3 deep; uniform vec3 shallow; uniform vec3 foam;
      uniform vec3 fogColor; uniform float fogDensity; uniform vec3 eye; uniform vec4 stones[16]; uniform vec2 fall;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float u = vUV.x, v = vUV.y, edge = 1.0 - abs(u * 2.0 - 1.0);
        float flowV = v - time * 1.1;
        vec3 c = mix(shallow, deep, smoothstep(0.0, 0.75, edge));
        float wob = n2(vec2(u * 3.0, flowV * 0.35)) * 0.25;
        float streak = n2(vec2((u + wob) * 9.0, flowV * 0.55));
        c = mix(c, shallow * 1.18, step(0.72, streak) * 0.55);
        float streak2 = n2(vec2((u - wob) * 14.0 + 3.0, (v - time * 1.6) * 0.8));
        c = mix(c, foam, step(0.86, streak2) * 0.6 * edge);
        float bank = smoothstep(0.32, 0.0, edge + (n2(vec2(u * 5.0, (v - time * 0.6) * 1.3)) - 0.5) * 0.18);
        c = mix(c, foam, step(0.5, bank) * 0.85);
        for (int i = 0; i < 16; i++) {
          vec4 st = stones[i]; if (st.w <= 0.0) continue;
          vec2 dd = vW.xz - st.xz; dd.y = dd.y > 0.0 ? dd.y * 0.45 : dd.y;
          float dn = length(dd) - st.w * 0.9 + (n2(vec2(atan(dd.y, dd.x + 1e-4) * 3.0, time * 3.0)) - 0.5) * 0.12;
          c = mix(c, foam, step(dn, 0.06) * 0.9 + step(dn, 0.16) * step(0.55, n2(vec2(vW.x * 6.0, vW.z * 6.0 - time * 4.0))) * 0.5);
        }
        // the waterfall sheet: fast white ribbons pouring down, and churning foam where it lands
        float sheet = smoothstep(fall.y + 0.05, fall.y + 0.25, vW.y) * (1.0 - smoothstep(fall.x - 0.12, fall.x - 0.02, vW.y));
        float rib = n2(vec2(u * 16.0, v * 1.5 - time * 5.0));
        c = mix(c, mix(shallow * 1.25, foam, step(0.5, rib)), sheet);
        float below = vW.z - (${(F.FALL_Z + D).toFixed(2)}), pool = smoothstep(2.4, 0.0, below) * step(-0.3, below) * step(vW.y, fall.y + 0.05);
        c = mix(c, foam, pool * step(0.35 + 0.45 * smoothstep(0.0, 2.4, below), n2(vec2(vW.x * 5.0, vW.z * 5.0 - time * 3.0))));
        float g = n2(vec2(u * 26.0, (v - time * 1.4) * 5.0)) * n2(vec2(u * 17.0 + time * 0.3, v * 3.0 - time * 0.9));
        c += vec3(1.0, 0.95, 0.8) * step(0.6, g) * 0.6;
        float d = length(eye - vW), fog = 1.0 - exp(-pow(fogDensity * d, 2.0));
        gl_FragColor = vec4(clamp(pow(max(mix(c, fogColor, fog), 0.0), vec3(2.2)), 0.0, 4.0), 0.92); // linear, like the toon materials (post-process does the rest)
      }`;
    const m = new B.ShaderMaterial('water', this.scene, { vertex: 'woodWater', fragment: 'woodWater' },
      { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'world', 'time', 'deep', 'shallow', 'foam', 'fogColor', 'fogDensity', 'eye', 'stones', 'fall'], needAlphaBlending: true });
    m.setColor3('deep', new B.Color3(0.13, 0.36, 0.42)); m.setColor3('shallow', new B.Color3(0.36, 0.62, 0.6)); m.setColor3('foam', new B.Color3(0.92, 0.96, 0.92));
    m.setVector2('fall', new B.Vector2(F.waterY(F.FALL_Z - 1), F.STREAM_Y)); m.setColor3('fogColor', this.scene.fogColor); m.setFloat('fogDensity', this.scene.fogDensity); m.backFaceCulling = false;
    m.onBindObservable.add(() => { const e = m.getEffect(); e.setFloat('time', this.scene.metadata.time || 0); e.setVector3('eye', this.scene.activeCamera.globalPosition); });
    mesh.material = m; mesh.isPickable = false; this.stream = mesh;
    const stones = this.buildStreamStones(), arr = new Float32Array(64);
    stones.slice(0, 16).forEach((st, i) => arr.set([st.x, 0, st.z, st.s], i * 4)); m.setArray4('stones', Array.from(arr));
  }
  // stones in the stream with water splashing on their upstream side (white droplets, always on)
  buildStreamStones() {
    const r = rng(404), stones = [];
    for (let z = -26; z <= 26; z += 4.5 + r() * 3) {
      const x = F.streamX(z) + (r() - 0.5) * 1.1;
      if (Math.abs(z - F.FALL_Z) < 2.5) continue; // not on the waterfall
      stones.push({ x, y: F.waterY(z) - 0.08, z, s: 0.32 + r() * 0.22, yaw: r() * 6 });
    }
    // a boulder at the lip of the fall (the far bank; on the near bank it sat in its own shade)
    for (const side of [1]) stones.push({ x: F.streamX(F.FALL_Z) + side * 1.25, y: F.waterY(F.FALL_Z - 1) - 0.25, z: F.FALL_Z - 0.2, s: 0.55, yaw: side, frame: true });
    const rock = Mo.rock(31).build(this.scene, 'streamStones', { solid: true });
    placeInstances(rock, stones); rock.receiveShadows = false; this.shadows.addShadowCaster(rock);
    const tex = new B.DynamicTexture('splashTex', { width: 32, height: 32 }, this.scene, false), c = tex.getContext();
    const gr = c.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 32, 32); tex.hasAlpha = true; tex.update();
    const inStream = stones.filter(st => !st.frame);
    const ps = new B.ParticleSystem('splash', 400, this.scene);
    ps.particleTexture = tex; ps.emitter = new B.Vector3(0, 0, 0);
    // the water flows towards +z: droplets kick up on the stone's upstream (-z) face and fall back downstream
    ps.startPositionFunction = (wm, pos) => {
      const st = inStream[Math.floor(Math.random() * inStream.length)], a = Math.PI + (Math.random() - 0.5) * 2.2, rr = st.s * 0.95;
      pos.set(st.x + Math.sin(a) * rr, F.waterY(st.z) + 0.03, st.z + Math.cos(a) * rr);
    };
    ps.direction1 = new B.Vector3(-0.35, 1.0, 0.2); ps.direction2 = new B.Vector3(0.35, 1.6, 0.9);
    ps.minEmitPower = 0.5; ps.maxEmitPower = 1.1; ps.gravity = new B.Vector3(0, -6, 0.6);
    ps.minLifeTime = 0.25; ps.maxLifeTime = 0.55; ps.minSize = 0.05; ps.maxSize = 0.11;
    ps.color1 = new B.Color4(1, 1, 1, 0.95); ps.color2 = new B.Color4(0.85, 0.95, 1, 0.8); ps.colorDead = new B.Color4(0.85, 0.95, 1, 0);
    ps.emitRate = inStream.length * 9; ps.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; ps.updateSpeed = 1 / 60;
    ps.start(); this.splash = ps;
    // spray at the foot of the waterfall: a soft white cloud of droplets thrown up and downstream
    const sp = ps.clone('fallSpray'), fz = F.FALL_Z + 0.85;
    sp.startPositionFunction = (wm, pos) => pos.set(F.streamX(fz) + (Math.random() - 0.5) * 1.8, F.STREAM_Y + 0.05, fz + (Math.random() - 0.3) * 0.5);
    sp.direction1 = new B.Vector3(-0.6, 1.2, -0.3); sp.direction2 = new B.Vector3(0.6, 2.2, 1.2);
    sp.minSize = 0.08; sp.maxSize = 0.2; sp.minLifeTime = 0.4; sp.maxLifeTime = 0.8; sp.gravity = new B.Vector3(0, -4, 0.8);
    sp.color1 = new B.Color4(1, 1, 1, 0.75); sp.color2 = new B.Color4(0.9, 0.97, 1, 0.55); sp.emitRate = 110; sp.start(); this.spray = sp;
    return inStream;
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
