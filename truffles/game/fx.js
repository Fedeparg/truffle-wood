// Truffle Wood: fx.js (split out of babylon.js; see game/main.js for the module order)
import * as B from '@babylonjs/core';
import { makePanniers, pannierSlot } from '../pig-anims.js';
import { makeModel } from './assets.js';
import { st } from './state.js';
import { o, scene } from './scene.js';
import { GY, wx, wz } from './world.js';
import { lumpMesh, lumpSlots } from './posts.js';
Object.defineProperties(st, { burst: { get: () => burst } });
Object.defineProperties(st, { dustPuff: { get: () => dustPuff } });

// ---- digger's panniers + the snout-to-pannier pose live in pig-anims.js (shared with the showcase page)
const pannierSlots = lumpSlots(i => pannierSlot(i, o));
const makeBasket = p => makePanniers(scene, p.node, n => lumpMesh('pannierFill', pannierSlots, n), p.hired, // custom/Pannier_Baskets.glb, fitted to our pig
  () => { const m = makeModel('panniers', { name: 'pigPannierM', ink: 0.012, material: scene.getMaterialByName('pigLit'), srgb: true }); m.alwaysSelectAsActiveMesh = true; m.metadata.ink.alwaysSelectAsActiveMesh = true; return m; });

// blob shadows: soft dark disc under each pig (cheaper than re-rendering the shadow map every frame)
const blobMat = new B.StandardMaterial('pigBlobM', scene);
blobMat.diffuseTexture = new B.Texture((() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c.toDataURL(); })(), scene);
blobMat.diffuseTexture.hasAlpha = true; blobMat.useAlphaFromDiffuseTexture = true; blobMat.disableLighting = true; blobMat.emissiveColor = B.Color3.Black(); blobMat.disableDepthWrite = true; blobMat.zOffset = -2;
// heart (petting) and star (white-truffle joy) particles: small sprite pools, kept alive at alpha 0 so their shaders compile at load
const spriteTex = draw => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); return c.toDataURL(); };
const heartMgr = new B.SpriteManager('heart', spriteTex(x => { x.fillStyle = '#ff5a7a'; x.strokeStyle = '#5a1020'; x.lineWidth = 5; x.beginPath(); x.moveTo(32, 54);
  x.bezierCurveTo(4, 34, 8, 8, 32, 20); x.bezierCurveTo(56, 8, 60, 34, 32, 54); x.fill(); x.stroke(); }), 6, 64, scene);
const starMgr = new B.SpriteManager('star', spriteTex(x => { x.fillStyle = '#fff3a0'; x.strokeStyle = '#8a6a10'; x.lineWidth = 4; x.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 11 : 28; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); }), 16, 64, scene);
for (const m of [heartMgr, starMgr]) { m.fogEnabled = false; m.disableDepthWrite = true; m.isPickable = false; }
const fx = [...Array(6)].map(() => ({ sp: new B.Sprite('h', heartMgr), life: 0, star: false })).concat([...Array(16)].map(() => ({ sp: new B.Sprite('s', starMgr), life: 0, star: true })));
fx.forEach(f => { f.sp.color = new B.Color4(1, 1, 1, 0); f.sp.size = 0.01; f.v = new B.Vector3(); });
function burst(star, x, y, z, n) { for (const f of fx) { if (!n) break; if (f.star !== !!star || f.life > 0) continue; n--;
  f.life = f.max = star ? 1.1 : 1.3; f.sp.position.set(wx(x + (Math.random() - 0.5) * 0.2), GY + y, wz(z + (Math.random() - 0.5) * 0.2));
  f.v.set((Math.random() - 0.5) * (star ? 1.6 : 0.3), star ? 1 + Math.random() : 0.5, (Math.random() - 0.5) * (star ? 1.6 : 0.3)); f.sp.angle = Math.random() - 0.5; } }
// dust/leaf puff at the feet (double jump): a small sprite pool like the hearts
const dustMgr = new B.SpriteManager('dust', spriteTex(x => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(150,115,75,0.9)'); g.addColorStop(1, 'rgba(150,115,75,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), 10, 64, scene);
dustMgr.fogEnabled = false; dustMgr.disableDepthWrite = true; dustMgr.isPickable = false;
const dust = [...Array(10)].map(() => ({ sp: new B.Sprite('d', dustMgr), life: 0, v: new B.Vector3() })); Object.defineProperties(st, { dust: { get: () => dust } }); dust.forEach(f => { f.sp.color = new B.Color4(1, 1, 1, 0); f.sp.size = 0.01; });
function dustPuff(x, y, z) { dust.forEach((f, i) => { const a = i / dust.length * 6.28; f.life = f.max = 0.55; f.sp.position.set(wx(x + Math.cos(a) * 0.15), GY + y, wz(z + Math.sin(a) * 0.15));
  f.v.set(Math.cos(a) * 1.4, -0.3, Math.sin(a) * 1.4); f.sp.angle = Math.random() * 6; }); }
const _fv = new B.Vector3();
function updateFx(dt) { for (const f of dust) { if (f.life <= 0) continue; f.life -= dt; const a = Math.max(0, f.life / f.max); f.sp.position.addInPlace(f.v.scaleToRef(dt, _fv)); f.v.scaleInPlace(0.9); f.sp.size = f.small ? 0.07 + (1 - a) * 0.05 : 0.25 + (1 - a) * 0.35; f.sp.color.a = a * 0.8; if (f.small) f.v.y -= 9 * dt; if (f.life <= 0) f.small = false; }
  for (const f of fx) { if (f.life <= 0) continue; f.life -= dt; const a = Math.max(0, f.life / f.max);
  f.sp.position.addInPlace(f.v.scaleToRef(dt, _fv)); if (f.star) f.v.y -= 2.2 * dt; f.sp.size = f.star ? 0.12 + 0.1 * a : 0.16 + (1 - a) * 0.12; f.sp.color.a = Math.min(1, a * 2.5); } }

// voices (pig-sound.js), started lazily after the first user gesture; distance-attenuated and panned by angle to the listener

export { blobMat, burst, makeBasket, updateFx };
