import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from './sim.js';

test('basket limits picking', () => {
  const g = S.createGame();
  for (let i = 0; i < 20; i++) S.pick(g, 'black');
  assert.equal(g.basket.length, 8);
  assert.equal(S.pick(g, 'black'), false);
});

test('selling pays and empties the basket', () => {
  const g = S.createGame(); S.pick(g, 'black'); S.pick(g, 'white');
  assert.equal(S.sell(g), 13); assert.equal(g.coins, 13); assert.equal(g.basket.length, 0);
});

test('special truffles are near-impossible at first and rise with the nose upgrade', () => {
  const g = S.createGame();
  assert.ok(S.stat(g, 'luck') <= 0.001);
  g.levels.luck = 10; assert.ok(S.stat(g, 'luck') >= 0.1);
});

test('hold-to-pick is the cheap first upgrade', () => {
  const g = S.createGame(); g.coins = 20;
  assert.equal(S.buy(g, 'hold'), true); assert.equal(S.stat(g, 'hold'), true); assert.equal(S.maxed(g, 'hold'), true);
});

test('pacing: a clicking player affords hold-to-pick within ~2 minutes', () => {
  // ~1 pick per 0.6 s, 4 s round trip to the cart per basket
  const g = S.createGame(); let t = 0;
  while (!S.maxed(g, 'hold') && t < 600) {
    while (S.room(g) > 0) { S.pick(g, 'black'); t += 0.6; }
    S.sell(g); t += 4; S.buy(g, 'hold');
  }
  assert.ok(t < 120, `took ${t.toFixed(0)} s`);
});

test('stall grows with lifetime earnings and pays more', () => {
  const g = S.createGame(); assert.equal(S.stallTier(g), 0);
  g.stats.earned = 150; assert.equal(S.stallTier(g), 2);
  for (let i = 0; i < 8; i++) S.pick(g, 'black'); assert.equal(S.sell(g), 10);
});

test('nose upgrades are separate and need truffle sense first', () => {
  const g = S.createGame(); g.coins = 1000;
  assert.equal(S.buy(g, 'sniffRadius'), false);
  S.buy(g, 'vision'); const r0 = S.sniff(g).radius; assert.equal(S.buy(g, 'sniffRadius'), true);
  assert.ok(S.sniff(g).radius > r0); assert.ok(S.sniff(g).glow > 0 && S.sniff(g).cooldown <= 20);
});
