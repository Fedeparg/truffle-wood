import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encloses } from '../scarf.js';

const circle = (cx, cz, r, n = 40) =>
  Array.from({ length: n }, (_, i) => ({ x: cx + r * Math.cos((i / n) * 2 * Math.PI), z: cz + r * Math.sin((i / n) * 2 * Math.PI) }));

test('a loop around an object wraps it', () => {
  assert.equal(encloses(circle(0, 0, 2), { x: 0, z: 0, radius: 1 }), true);
});

test('a loop that cuts through the object does not', () => {
  assert.equal(encloses(circle(0, 0, 2), { x: 0, z: 0, radius: 3 }), false);
});

test('a loop next to the object does not', () => {
  assert.equal(encloses(circle(5, 5, 2), { x: 0, z: 0, radius: 0.5 }), false);
});
