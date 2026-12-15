// Walk-in cottage for the playable build. Walls are separate pieces so the
// camera can lower whichever one is in the way; the roof hides indoors.
import * as THREE from 'three';
import { toon, box } from './look.js';

export const HOUSE = { hx: 4, hz: 3, h: 2.6, t: 0.22, door: [0.4, 1.7] }; // door gap along the front wall (x range)

const C = { wall: 0xf3e6cf, beam: 0x8a5a3c, roof: 0xc8553d, roofDark: 0xa9442f, floor: 0xc99a6b, plank: 0xb88a5d,
  stone: 0xa8a29a, rug: 0x6f9a8d, rugTrim: 0xe8dcc0, glass: 0xffe2a0, fire: 0xffa24a, brick: 0xb5715a, shelf: 0x9a6b4a };

export function makeCottage() {
  const g = new THREE.Group();
  const { hx, hz, h, t } = HOUSE;
  const walls = [];

  // floor + stone base
  g.add(box(hx * 2 + 0.6, 0.25, hz * 2 + 0.6, C.stone, 0, -0.1, 0));
  const floor = box(hx * 2, 0.06, hz * 2, C.floor, 0, 0.05, 0);
  floor.castShadow = false;
  g.add(floor);
  for (let i = -hz + 0.5; i < hz; i += 0.5) {
    const p = box(hx * 2, 0.005, 0.03, C.plank, 0, 0.085, i);
    p.castShadow = false;
    p.userData.noInk = true;
    g.add(p);
  }
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.03, 40), toon(C.rug));
  rug.scale.z = 0.7;
  rug.position.set(-1.6, 0.1, -0.6);
  rug.receiveShadow = true;
  g.add(rug);

  // wall pieces: { mesh group, normal, box (xz AABB) }
  function wall(cx, cz, w, d, nx, nz, windows = []) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const m = box(w, h, d, C.wall, 0, h / 2, 0);
    grp.add(m);
    // timber beams at the ends and top
    const along = w > d ? 'x' : 'z';
    const len = Math.max(w, d);
    for (const s of [-1, 1]) {
      const b = along === 'x' ? box(0.16, h, d + 0.04, C.beam, s * (len / 2 - 0.08), h / 2, 0) : box(w + 0.04, h, 0.16, C.beam, 0, h / 2, s * (len / 2 - 0.08));
      grp.add(b);
    }
    grp.add(along === 'x' ? box(w, 0.14, d + 0.05, C.beam, 0, h - 0.07, 0) : box(w + 0.05, 0.14, d, C.beam, 0, h - 0.07, 0));
    for (const off of windows) {
      for (const side of [-1, 1]) {
        const o = side * (t / 2 + 0.01);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.8), new THREE.MeshBasicMaterial({ color: C.glass }));
        pane.userData.noInk = true;
        if (along === 'x') { pane.position.set(off, 1.5, o); if (side < 0) pane.rotation.y = Math.PI; }
        else { pane.position.set(o, 1.5, off); pane.rotation.y = side * Math.PI / 2; }
        grp.add(pane);
        const fr = along === 'x' ? box(1.05, 0.1, 0.06, C.beam, off, 1.08, o * 1.3) : box(0.06, 0.1, 1.05, C.beam, o * 1.3, 1.08, off);
        grp.add(fr);
      }
    }
    g.add(grp);
    walls.push({ obj: grp, nx, nz, min: [cx - w / 2, cz - d / 2], max: [cx + w / 2, cz + d / 2], low: 0 });
  }
  const [d0, d1] = HOUSE.door;
  wall(0, -hz, hx * 2 + t, t, 0, -1, [-2, 1.5]);            // back
  wall(-hx, 0, t, hz * 2, -1, 0, [0]);                      // left
  wall(hx, 0, t, hz * 2, 1, 0, [0]);                        // right
  wall((-hx + d0) / 2, hz, d0 + hx, t, 0, 1, [-2.2]);       // front, left of door
  wall((d1 + hx) / 2, hz, hx - d1, t, 0, 1, []);            // front, right of door
  // lintel over the door belongs with the front wall
  const lintel = new THREE.Group();
  lintel.add(box(d1 - d0, 0.5, t, C.wall, (d0 + d1) / 2, h - 0.25, hz));
  g.add(lintel);
  walls.push({ obj: lintel, nx: 0, nz: 1, min: [d0, hz], max: [d1, hz], low: 0, noCollide: true });

  // roof (gable along x) + chimney
  const roof = new THREE.Group();
  const slope = 0.62, span = hz + 0.5, rl = span / Math.cos(slope);
  for (const s of [1, -1]) {
    const slab = box(hx * 2 + 0.8, 0.2, rl, C.roof, 0, 0, 0);
    slab.position.set(0, h + Math.sin(slope) * rl / 2, s * span / 2);
    slab.rotation.x = s * slope;
    roof.add(slab);
    for (let i = 1; i < 5; i++) {
      const row = box(hx * 2 + 0.85, 0.06, 0.08, C.roofDark, 0, 0, 0);
      const f = i / 5;
      row.position.set(0, h + Math.sin(slope) * rl * (1 - f) + 0.11, s * span * f);
      row.rotation.x = s * slope;
      roof.add(row);
    }
  }
  const tri = new THREE.Shape([new THREE.Vector2(-span, 0), new THREE.Vector2(span, 0), new THREE.Vector2(0, Math.tan(slope) * span)]);
  for (const x of [-hx - 0.1, hx - 0.02]) {
    const gab = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false }), toon(C.wall));
    gab.position.set(x, h, 0);
    gab.rotation.y = Math.PI / 2;
    roof.add(gab);
  }
  roof.add(box(0.7, 1.8, 0.7, C.brick, 2.4, h + 1.5, -1.2));
  roof.add(box(0.85, 0.16, 0.85, 0x8f5644, 2.4, h + 2.45, -1.2));
  g.add(roof);

  // interior: fireplace, shelves, window light
  const fp = new THREE.Group();
  fp.add(box(1.6, 1.3, 0.5, C.brick, 0, 0.65, 0));
  fp.add(box(0.9, 0.6, 0.1, 0x3a2a2a, 0, 0.45, 0.22));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: C.fire }));
  flame.scale.y = 1.4;
  flame.position.set(0, 0.42, 0.18);
  flame.userData.noInk = true;
  fp.add(flame);
  fp.add(box(1.9, 0.12, 0.6, C.beam, 0, 1.35, 0.05));
  fp.position.set(-1.6, 0, -hz + 0.35);
  g.add(fp);
  const glow = new THREE.PointLight(0xffa060, 6, 6, 1.6);
  glow.position.set(-1.6, 0.8, -hz + 1);
  g.add(glow);
  for (let i = 0; i < 2; i++) {
    const sh = box(0.3, 0.06, 1.4, C.shelf, -hx + 0.3, 1.2 + i * 0.5, 1);
    g.add(sh);
    for (let k = 0; k < 4; k++) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 14), toon([0xe0565b, 0xf2c14e, 0x4f9da6, 0xf28fad][(k + i) % 4]));
      jar.position.set(-hx + 0.3, 1.35 + i * 0.5, 0.5 + k * 0.32);
      jar.castShadow = true;
      g.add(jar);
    }
  }

  g.userData = { walls, roof, flame, glow };
  return g;
}

// Inside the four walls?
export function isInside(p) {
  return Math.abs(p.x) < HOUSE.hx - 0.05 && Math.abs(p.z) < HOUSE.hz - 0.05;
}

// Push a circle (radius r) out of the wall boxes. Mutates p.
export function collideWalls(walls, p, r = 0.3) {
  for (const w of walls) {
    if (w.noCollide) continue;
    const cx = Math.max(w.min[0], Math.min(p.x, w.max[0]));
    const cz = Math.max(w.min[1], Math.min(p.z, w.max[1]));
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d < r) {
      if (d > 1e-6) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
      else p.z += r;
    }
  }
}

// Lower walls that hide the player: indoors every wall facing the camera,
// outdoors any wall crossing the camera→player line. Roof hides indoors.
export function updateCutaway(house, camPos, player, dt) {
  const inside = isInside(player);
  const { walls, roof } = house.userData;
  const hx = camPos.x - player.x, hz = camPos.z - player.z;
  const bmin = [Infinity, Infinity], bmax = [-Infinity, -Infinity];
  for (const w of walls) { bmin[0] = Math.min(bmin[0], w.min[0]); bmin[1] = Math.min(bmin[1], w.min[1]); bmax[0] = Math.max(bmax[0], w.max[0]); bmax[1] = Math.max(bmax[1], w.max[1]); }
  const blocked = !inside && segmentHitsBox(camPos.x, camPos.z, player.x, player.z, bmin, bmax, 1.2);
  for (const w of walls) {
    // indoors: the camera-side walls drop. Outdoors only the cottage itself gets out of the way when it hides grandma
    // (trees and other buildings always stay visible).
    const hide = inside ? w.nx * hx + w.nz * hz > 0.5 : blocked;
    const target = hide ? 1 : 0;
    w.low += (target - w.low) * Math.min(1, dt * 8);
    w.obj.scale.y = 1 - w.low * 0.86;
  }
  roof.visible = !inside && !blocked;
}

// Any other building/tree between the camera and the player fades out of the way.
// occluders: [{ obj, min:[x,z], max:[x,z] }]
export function updateOccluders(occluders, camPos, player) {
  for (const o of occluders) {
    const hide = segmentHitsBox(camPos.x, camPos.z, player.x, player.z, o.min, o.max, 0.3)
      && !(player.x > o.min[0] && player.x < o.max[0] && player.z > o.min[1] && player.z < o.max[1] && o.walkIn === false);
    o.obj.visible = !hide;
  }
}

export function segmentHitsBox(x0, z0, x1, z1, min, max, pad) {
  const lo = [min[0] - pad, min[1] - pad], hi = [max[0] + pad, max[1] + pad];
  let t0 = 0, t1 = 1;
  const d = [x1 - x0, z1 - z0], o = [x0, z0];
  for (let i = 0; i < 2; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return false; continue; }
    let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
}
