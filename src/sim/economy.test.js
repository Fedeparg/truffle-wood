import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, knit, unravel, catLossCap, currentZone, formatLength } from './economy.js';

test('a click knits stitch length times the wool multiplier', () => {
  const s = createState();
  const before = s.lengthM;
  knit(s);
  assert.ok(Math.abs(s.lengthM - before - 0.1) < 1e-9);
  assert.equal(s.stitches, 1);
});

test('a cat never takes more than its cap, and never the whole scarf', () => {
  const s = createState();
  s.lengthM = 10;
  const cap = catLossCap(s.lengthM); // 0.8 m
  let lost = 0;
  for (let i = 0; i < 100; i++) lost += unravel(s, 0.1, lost, cap);
  assert.ok(Math.abs(lost - 0.8) < 1e-9);
  assert.ok(Math.abs(s.lengthM - 9.2) < 1e-9);
  s.lengthM = 0.6;
  unravel(s, 5, 0, 5);
  assert.equal(s.lengthM, 0.5);
});

test('zones and formatting', () => {
  assert.equal(currentZone(5).id, 'room');
  assert.equal(currentZone(25).id, 'street');
  assert.equal(formatLength(1.5), '1.50 m');
  assert.equal(formatLength(2500), '2.5 km');
});
