import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../core/economy.js';
import { createGame, load, serialize } from '../core/state.js';
import * as M from '../core/map.js';
import { buildField, countByZone } from '../core/field.js';
import { runBot, fmt } from '../core/bot.js';

test('every upgrade level changes its stat by a visible step', () => {
  const g = createGame();
  for (const k of Object.keys(E.UPGRADES)) {
    for (let l = 0; l < E.UPGRADES[k].max; l++) {
      g.levels[k] = l; const a = E.stat(g, k); g.levels[k] = l + 1; const b = E.stat(g, k);
      assert.notEqual(a, b, `${k} level ${l} -> ${l + 1} changes nothing`);
      if (typeof a === 'number' && a !== 0) assert.ok(Math.abs(b - a) / Math.abs(a) >= 0.04, `${k} L${l + 1} step < 4%`);
    }
    g.levels[k] = 0;
  }
});

test('buying spends coins and respects needs', () => {
  const g = createGame(); g.coins = 1000;
  assert.equal(E.buy(g, 'sharp'), false, 'sharper blade needs the machete');
  assert.ok(E.buy(g, 'machete')); assert.ok(E.buy(g, 'sharp'));
  assert.equal(g.coins, 1000 - 36 - 22); assert.equal(g.stats.spent, 58);
});

test('digging: taps go down with strength and the machete', () => {
  const g = createGame();
  assert.equal(E.tapsNeeded(g), 6);
  g.levels.strength = 2; assert.equal(E.tapsNeeded(g), 4);
  g.levels.machete = 1; assert.equal(E.tapsNeeded(g), 2);
  g.levels.sharp = 6; assert.equal(E.tapsNeeded(g), 1);
});

test('basket and selling', () => {
  const g = createGame();
  for (let i = 0; i < 10; i++) E.pick(g, 'black');
  assert.equal(g.basket.length, 8, 'basket stops at 8');
  assert.equal(E.sell(g), 8); assert.equal(g.coins, 8); assert.equal(g.basket.length, 0);
});

test('save round-trip and migration of unknown versions', () => {
  const g = createGame(); g.coins = 42; g.dug.t1_1 = true;
  const back = load(serialize(g)); assert.equal(back.coins, 42); assert.ok(back.dug.t1_1);
  assert.equal(load('{"v":0,"coins":9}').coins, 0); assert.equal(load('garbage').coins, 0);
});

test('map: spawn and wells are on dry, gentle ground; the river and edges block', () => {
  for (const p of [M.SPAWN, ...M.WELLS]) assert.ok(!M.blocked(p.x, p.z), `${p.id || 'spawn'} blocked`);
  assert.equal(M.zoneAt(M.SPAWN.x, M.SPAWN.z), 'grove');
  for (const w of M.WELLS) assert.equal(M.zoneAt(w.x, w.z), w.zone, `well ${w.id} in its zone`);
  assert.ok(M.blocked(M.riverX(0), 0), 'the river blocks');
  assert.ok(!M.blocked(M.riverX(M.BRIDGE.z), M.BRIDGE.z, { bridge: true }), 'the repaired bridge crosses');
  assert.ok(M.heightAt(0, -M.RIM - 12) - M.heightAt(0, -M.RIM) > 12, 'mountains rise past the rim');
});

test('map: walking flood fill from spawn stays inside the bowl and respects the gates', () => {
  // grid walk with the same rules as the player: no blocked cells, no uphill slope > 45° (rock steps ignored here)
  const reach = (unlocks) => {
    const S = 1, seen = new Set(), q = [[M.SPAWN.x, M.SPAWN.z]], zones = new Set(); let maxR = 0;
    seen.add(`${M.SPAWN.x},${M.SPAWN.z}`);
    while (q.length) {
      const [x, z] = q.pop(); zones.add(M.zoneAt(x, z)); maxR = Math.max(maxR, Math.hypot(x, z));
      for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
        const nx = x + dx, nz = z + dz, key = `${nx},${nz}`; if (seen.has(key)) continue;
        if (M.blocked(nx, nz, unlocks)) continue;
        if (M.groundAt(nx, nz, unlocks) - M.groundAt(x, z, unlocks) > M.MAX_SLOPE * S) continue;
        seen.add(key); q.push([nx, nz]);
      }
    }
    return { zones, maxR };
  };
  const before = reach({});
  assert.ok(!before.zones.has('riverside'), 'riverside closed before the bridge');
  assert.ok(!before.zones.has('shelf'), 'the shelf is closed without jumping');
  assert.ok(before.maxR < M.RIM + 14, `escaped the bowl: ${before.maxR.toFixed(1)} m`);
  assert.ok(reach({ bridge: true }).zones.has('riverside'), 'bridge opens riverside');
});

test('truffle field: every zone has a few hundred, ids unique', () => {
  const f = buildField(M.buildTrees()), c = countByZone(f);
  for (const z of ['grove', 'riverside', 'shelf']) assert.ok(c[z] > 150, `${z}: ${c[z]}`);
  assert.equal(new Set(f.map(t => t.id)).size, f.length);
});

test('bot: the bridge comes at 10-25 min, and the whole map clears within an hour', () => {
  const r = runBot({ minutes: 240 });
  if (process.env.BOT_PRINT) { for (const e of r.log) console.log(fmt(e.t), e.buy || `CLEARED ${e.cleared}`); console.log(r.total, fmt(r.t)); }
  const bridge = r.log.find(e => e.buy === 'bridge');
  assert.ok(bridge && bridge.t > 600 && bridge.t < 1500, `bridge at ${fmt(bridge?.t || 0)}`);
  assert.ok(r.cleared.grove && r.cleared.riverside && r.cleared.shelf && r.t < 3600, `all zones cleared (${fmt(r.t)})`);
});
