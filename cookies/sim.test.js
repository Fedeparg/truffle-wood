import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './sim.js';

test('pick up respects grab size and pocket room', () => {
  const g = S.createGame();
  assert.equal(S.pickUp(g, ['butter', 'butter', 'chip']), 1); // grab 1 at start
  g.levels.grab = 2; // grab 5
  assert.equal(S.pickUp(g, Array(10).fill('butter')), 5); // pocket 6, had 1
  assert.equal(S.pocketRoom(g), 0);
  assert.equal(S.pickUp(g, ['chip']), 0);
});

test('baking pays by type and empties the pocket', () => {
  const g = S.createGame();
  g.pocket = ['butter', 'chip', 'golden'];
  assert.equal(S.bake(g, S.emptyPocket(g)), 34);
  assert.equal(g.coins, 34); assert.deepEqual(g.pocket, []);
});

test('upgrades cost more each level and stop at max', () => {
  const g = S.createGame(); g.coins = 1e9;
  let last = 0;
  while (S.buy(g, 'pocket')) { const c = S.costOf(g, 'pocket'); assert.ok(c > last); last = c; }
  assert.equal(S.level(g, 'pocket'), S.UPGRADES.pocket.max);
  assert.ok(S.stat(g, 'pull') > 0);
});

test('pacing bot: a player saving for it affords the first robot within ~4 min', () => {
  // ~1 cookie pulled + picked per pull time + 1 s walking; a trip to the oven every pocketful (+8 s)
  const g = S.createGame(); let t = 0, r = 0.37;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  while (S.level(g, 'picker') < 1 && t < 600) {
    if (!S.buy(g, 'picker') && g.coins - S.costOf(g, 'pocket') > 25) S.buy(g, 'pocket'); // a player saving for the robot
    while (S.pocketRoom(g) > 0) { t += S.stat(g, 'pull') + 1; S.pickUp(g, [S.fieldCookie(rnd())]); }
    t += 8; S.bake(g, S.emptyPocket(g));
  }
  assert.ok(t < 240, `first robot at ${t.toFixed(0)} s`);
});
