import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../core/economy.js';
import * as F from '../core/farm.js';
import * as S from '../core/sim.js';
import { runBot, fmt } from '../core/bot.js';

test('every upgrade level changes its stat', () => {
  const g = S.createGame();
  for (const k of Object.keys(E.UPGRADES)) for (let l = 0; l < E.UPGRADES[k].max; l++) {
    g.levels[k] = l; const a = E.stat(g, k); g.levels[k] = l + 1;
    assert.notEqual(a, E.stat(g, k), `${k} L${l + 1}`); g.levels[k] = 0;
  }
});

test('start: one grown oak with spots about to ripen; hand digging fills the stock; selling pays', () => {
  const g = S.createGame(); assert.equal(g.trees.length, 1); assert.ok(S.mature(g.trees[0]));
  S.advance(g, 10);
  const t = g.trees[0], i = t.spots.findIndex(S.ripe); assert.ok(i >= 0, 'a spot ripens within 10 s');
  for (let k = 0; k < E.stat(g, 'trowel'); k++) S.tapSpot(g, t.id, i);
  assert.equal(g.stock.black, 1); assert.equal(t.spots[i].g, 0);
  assert.equal(S.sell(g), 3); assert.equal(g.coins, 3);
});

test('a pig finds, digs and brings truffles to the cart (and sometimes eats one)', () => {
  const g = S.createGame(); g.coins = 1000; S.buyPig(g); g.levels.basket = 0;
  S.advance(g, 240);
  assert.ok(g.stats.dug >= 8, `pig dug ${g.stats.dug}`);
  assert.ok(g.stock.black + g.pigs[0].carry.length + g.stats.eaten === g.stats.dug);
});

test('land, trees and biomes', () => {
  const g = S.createGame(); g.coins = 1e6;
  assert.equal(S.plantTree(g, 'poplar'), null, 'no stream land yet');
  assert.ok(S.buyLand(g, '1,0')); assert.ok(S.buyLand(g, '2,0'));
  assert.equal(F.biomeOf('2,0'), 'stream'); assert.ok(S.plantTree(g, 'poplar'));
  assert.equal(S.buyLand(g, '3,3'), false, 'not adjacent');
});

test('saves round-trip without events', () => {
  const g = S.createGame(); S.advance(g, 30); S.tapSpot(g, 1, 0);
  const back = S.load(S.serialize(g)); assert.equal(back.time, g.time); assert.equal(back._ev, undefined);
  assert.equal(S.load('nope'), null);
});

test('bot pacing: first pig < 2 min, 5 pigs < 8 min, stream < 15 min, hills < 45 min', () => {
  const r = runBot({ minutes: 90 });
  if (process.env.BOT_PRINT) {
    for (const e of r.log) if (e.mark || process.env.BOT_PRINT === 'all') console.log(fmt(e.t), e.mark ? `== ${e.mark}` : e.buy);
    console.log('coins', r.g.coins, 'pigs', r.g.pigs.length, 'trees', r.g.trees.length, 'plots', Object.keys(r.g.plots).length, r.g.stats, r.g.levels);
  }
  const m = r.marks;
  assert.ok(m['first pig'] < 120, `first pig ${fmt(m['first pig'] ?? 1e9)}`);
  assert.ok(m['5 pigs'] < 480, `5 pigs ${fmt(m['5 pigs'] ?? 1e9)}`);
  assert.ok(m.stream < 900, `stream ${fmt(m.stream ?? 1e9)}`);
  assert.ok(m.hills < 2700, `hills ${fmt(m.hills ?? 1e9)}`);
});

test('golden truffles appear, expire, and pay out when caught', () => {
  const g = S.createGame(); S.advance(g, 200);
  assert.ok(g.golden || g.goldenT < 130, 'a golden truffle has been scheduled');
  const g2 = S.createGame(); g2.time = 100; g2.golden = { x: 0, z: 0, ttl: 5 };
  const c0 = g2.coins; assert.equal(S.catchGolden(g2), 'coins', 'with no pigs the prize is coins');
  assert.ok(g2.coins - c0 >= 30); assert.equal(g2.golden, null); assert.equal(S.catchGolden(g2), null);
  g2.golden = { x: 0, z: 0, ttl: 0.5 }; S.advance(g2, 1); assert.equal(g2.golden, null, 'it sinks back');
});

test('Truffle Fair: ribbons from the season, farm resets, prices go up for good', () => {
  const g = S.createGame(); g.coins = 5000; S.buyPig(g); g.season.earned = 19999;
  assert.equal(S.goToFair(g), 0, 'not enough yet');
  g.season.earned = 50000; const won = S.fairRibbons(g); assert.equal(won, 5);
  assert.equal(S.goToFair(g), 5);
  assert.equal(g.pigs.length, 0); assert.equal(g.coins, 0); assert.equal(g.ribbons, 5); assert.equal(g.fairs, 1);
  assert.equal(E.priceOf(g, 'black'), 3 * 1.5);
  assert.equal(S.load(S.serialize(g)).ribbons, 5);
});

test('older saves are migrated, never thrown away', () => {
  const g = S.createGame(3); S.advance(g, 300, 0.1); g.coins = 777; g.ribbons = 2;
  const old = JSON.parse(S.serialize(g)); old.v = 1; delete old.stats.golden; delete old.season; delete old.levels.pet;
  const m = S.load(JSON.stringify(old));
  assert.ok(m, 'old save loads');
  assert.equal(m.coins, 777); assert.equal(m.ribbons, 2); assert.equal(m.trees.length, g.trees.length);
  assert.equal(m.stats.golden, 0); assert.equal(m.levels.pet, 0); assert.deepEqual(m.season, { earned: 0 }); assert.equal(m.v, S.VERSION);
  S.advance(m, 60, 0.1); // and it still runs
  assert.equal(S.load('not json'), null);
});
