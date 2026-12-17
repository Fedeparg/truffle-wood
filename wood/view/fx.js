// Little bursts: dirt when digging, gold sparkles on ripe truffles and sales, hearts when petting.
import * as B from '@babylonjs/core';

function dotTexture(scene, draw) {
  const t = new B.DynamicTexture('fxTex', { width: 64, height: 64 }, scene, false), c = t.getContext();
  c.clearRect(0, 0, 64, 64); draw(c); t.hasAlpha = true; t.update(); return t;
}
const softDot = c => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); };
const star = c => { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 7 : 30; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.fill(); };
const heart = c => { c.fillStyle = '#ff6f91'; c.beginPath(); c.moveTo(32, 54); c.bezierCurveTo(4, 34, 10, 8, 32, 22); c.bezierCurveTo(54, 8, 60, 34, 32, 54); c.fill(); };

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.dirt = this.system(dotTexture(scene, softDot), { c1: [0.42, 0.3, 0.2, 1], c2: [0.3, 0.2, 0.13, 1], size: [0.06, 0.14], life: [0.35, 0.7], power: [2, 4], grav: -9, blend: B.ParticleSystem.BLENDMODE_STANDARD });
    this.gold = this.system(dotTexture(scene, star), { c1: [1, 0.9, 0.5, 1], c2: [1, 0.75, 0.3, 1], size: [0.12, 0.26], life: [0.5, 0.9], power: [1.5, 3.5], grav: -3, blend: B.ParticleSystem.BLENDMODE_ADD });
    this.hearts = this.system(dotTexture(scene, heart), { c1: [1, 1, 1, 1], c2: [1, 1, 1, 1], size: [0.18, 0.3], life: [0.8, 1.2], power: [0.6, 1.2], grav: 1.2, blend: B.ParticleSystem.BLENDMODE_STANDARD });
  }
  system(tex, o) {
    const ps = new B.ParticleSystem('fx', 300, this.scene);
    ps.particleTexture = tex; ps.emitter = new B.Vector3(0, -50, 0);
    ps.color1 = new B.Color4(...o.c1); ps.color2 = new B.Color4(...o.c2); ps.colorDead = new B.Color4(o.c2[0], o.c2[1], o.c2[2], 0);
    ps.minSize = o.size[0]; ps.maxSize = o.size[1]; ps.minLifeTime = o.life[0]; ps.maxLifeTime = o.life[1];
    ps.minEmitPower = o.power[0]; ps.maxEmitPower = o.power[1]; ps.gravity = new B.Vector3(0, o.grav, 0);
    ps.direction1 = new B.Vector3(-0.6, 1, -0.6); ps.direction2 = new B.Vector3(0.6, 1.6, 0.6);
    ps.minEmitBox = new B.Vector3(-0.05, 0, -0.05); ps.maxEmitBox = new B.Vector3(0.05, 0.05, 0.05);
    ps.blendMode = o.blend; ps.emitRate = 0; ps.manualEmitCount = 0; ps.updateSpeed = 1 / 60;
    ps.start(); return ps;
  }
  burst(ps, x, y, z, n) { ps.emitter = new B.Vector3(x, y, z); ps.manualEmitCount = (ps.manualEmitCount > 0 ? ps.manualEmitCount : 0) + n; }
}
