import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PREFIX, LAST, slotKey, migrate, readSlot, writeSlot, deleteSlot, activeSlot, newSave, summary, fmtTime, exportText, exportName, parseImport, validate } from './saves.js';

const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const game = (extra = {}) => ({ coins: 12, levels: { basket: 1 }, basket: [], picked: [3], ...extra });

test('the old single save migrates into slot 1, once', () => {
  const s = mem(); s.setItem(PREFIX, JSON.stringify(game()));
  assert.equal(migrate(s), true); assert.equal(s.getItem(PREFIX), null);
  const g = readSlot(s, 1); assert.equal(g.coins, 12); assert.equal(g.meta.name, 'Player 1'); assert.equal(s.getItem(LAST), '1');
  assert.equal(migrate(s), false);
});
test('migration never overwrites an existing slot 1', () => {
  const s = mem(); writeSlot(s, 1, game({ coins: 99 })); s.setItem(PREFIX, JSON.stringify(game()));
  migrate(s); assert.equal(readSlot(s, 1).coins, 99); assert.equal(s.getItem(PREFIX), null);
});
test('active slot: last played if it exists, else the first existing, else 1', () => {
  const s = mem(); assert.equal(activeSlot(s), 1);
  writeSlot(s, 3, game()); assert.equal(activeSlot(s), 3);
  writeSlot(s, 2, game()); assert.equal(activeSlot(s), 2);
  deleteSlot(s, 2); assert.equal(s.getItem(slotKey(2)), null); assert.equal(activeSlot(s), 3);
});
test('new save + summary + play time format', () => {
  const g = newSave(game({ zone: 2 }), '  Fede  '); const sm = summary(g);
  assert.equal(sm.name, 'Fede'); assert.equal(sm.coins, 12); assert.equal(sm.zone, 2); assert.equal(sm.playTime, 0);
  assert.equal(fmtTime(42), '42 s'); assert.equal(fmtTime(125), '2 min'); assert.equal(fmtTime(3600 + 5 * 60), '1 h 05 min');
});
test('export then import round-trips; bad files are refused', () => {
  const g = newSave(game(), 'Ana'); const back = parseImport(exportText(g));
  assert.deepEqual(back.save, g); assert.equal(exportName(2, g), 'truffle-wood-ana-slot2.json');
  assert.ok(parseImport('not json').error);
  assert.ok(parseImport(JSON.stringify({ game: 'cookies', save: g })).error);
  assert.ok(parseImport(JSON.stringify({ coins: -5, levels: {} })).error);
  assert.ok(parseImport(JSON.stringify({ coins: 5, levels: { a: 'x' } })).error);
  assert.ok(validate({ coins: 1, levels: {}, basket: 'nope' }));
  assert.equal(parseImport(JSON.stringify(game())).save.meta.name, 'Player'); // a raw save (no wrapper) is accepted too
});
