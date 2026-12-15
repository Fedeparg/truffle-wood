// Save slots for Truffle Wood (DESIGN §26). Pure: every function takes a Storage-like object (localStorage, or a Map-backed stub in tests).
// 3 named slots under `truffle-wood-bjs-v1:slot<N>`, the last-played slot under `truffle-wood-bjs-last`. The old single save
// (`truffle-wood-bjs-v1`) migrates into slot 1 once. A save is the game state G plus G.meta = { name, playTime (s), lastPlayed (ms), created }.
export const PREFIX = 'truffle-wood-bjs-v1', LAST = 'truffle-wood-bjs-last', SLOTS = 3;
export const slotKey = n => `${PREFIX}:slot${n}`;
const parse = t => { try { return JSON.parse(t); } catch { return null; } };

export function migrate(store) {
  const old = store.getItem(PREFIX); if (old == null) return false;
  if (store.getItem(slotKey(1)) == null) { const g = parse(old);
    if (g && typeof g === 'object') { g.meta = { name: 'Player 1', playTime: 0, lastPlayed: Date.now(), ...(g.meta || {}) }; store.setItem(slotKey(1), JSON.stringify(g)); if (store.getItem(LAST) == null) store.setItem(LAST, '1'); } }
  store.removeItem(PREFIX); return true;
}
export const readSlot = (store, n) => { const t = store.getItem(slotKey(n)); return t == null ? null : parse(t); };
export const hasSlot = (store, n) => store.getItem(slotKey(n)) != null;
export function writeSlot(store, n, g) { store.setItem(slotKey(n), JSON.stringify(g)); store.setItem(LAST, String(n)); }
export function deleteSlot(store, n) { store.removeItem(slotKey(n)); if (store.getItem(LAST) === String(n)) store.removeItem(LAST); }
// the slot to load: the last played if it still exists, else the first that exists, else 1 (an empty slot: nothing is written until a game starts)
export function activeSlot(store) {
  const l = +store.getItem(LAST); if (l >= 1 && l <= SLOTS && hasSlot(store, l)) return l;
  for (let n = 1; n <= SLOTS; n++) if (hasSlot(store, n)) return n; return 1;
}
export function newSave(base, name) { const now = Date.now(); return Object.assign(base, { meta: { name: String(name || 'Player').trim().slice(0, 24) || 'Player', playTime: 0, lastPlayed: now, created: now } }); }
export function summary(g) { if (!g) return null; const m = g.meta || {};
  return { name: m.name || 'Player', coins: Math.floor(g.coins || 0), zone: g.zone || 1, playTime: m.playTime || 0, lastPlayed: m.lastPlayed || 0 }; }
export function fmtTime(s) { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : m ? `${m} min` : `${s % 60} s`; }

// ---- export / import (a .json backup made in the browser; no server)
export const exportText = g => JSON.stringify({ game: 'truffle-wood', version: 1, exported: Date.now(), save: g }, null, 1);
export const exportName = (n, g) => `truffle-wood-${(g?.meta?.name || 'player').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'player'}-slot${n}.json`;
// a save must look like a Truffle Wood game: coins a number >= 0, levels an object of numbers, lists where lists belong
export function validate(g) {
  if (!g || typeof g !== 'object' || Array.isArray(g)) return 'Not a save file';
  if (typeof g.coins !== 'number' || !isFinite(g.coins) || g.coins < 0) return 'The save has no valid coin count';
  if (!g.levels || typeof g.levels !== 'object' || Object.values(g.levels).some(v => typeof v !== 'number' || !isFinite(v))) return 'The save has no valid upgrade levels';
  for (const k of ['basket', 'picked', 'crates', 'pigs', 'loose', 'chests']) if (g[k] != null && !Array.isArray(g[k])) return `The save's ${k} is broken`;
  if (g.meta != null && typeof g.meta !== 'object') return "The save's name and play time are broken";
  return null;
}
export function parseImport(text) {
  const o = parse(text); if (!o) return { error: 'This file is not JSON' };
  if (o.game != null && o.game !== 'truffle-wood') return { error: 'This file is from another game' };
  const g = o.game === 'truffle-wood' ? o.save : o, err = validate(g); if (err) return { error: err };
  g.meta = { name: 'Player', playTime: 0, lastPlayed: Date.now(), ...(g.meta || {}) }; return { save: g };
}
