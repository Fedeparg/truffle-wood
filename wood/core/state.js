// Game state (the save) and its versioning. One plain object, JSON-safe.
import { UPGRADES } from './economy.js';
import { SPAWN } from './map.js';

export const SAVE_KEY = 'truffle-v2:slot1';
export const VERSION = 1;

export function createGame() {
  return {
    v: VERSION,
    coins: 0,
    basket: [],                                   // kinds of truffle carried, e.g. ['black', 'black']
    levels: Object.fromEntries(Object.keys(UPGRADES).map(k => [k, 0])),
    unlocks: {},                                  // one-off projects: { bridge: true }
    dug: {},                                      // truffle id -> true once dug out (never comes back)
    digHP: {},                                    // truffle id -> digging done so far (partial digs survive)
    loose: [],                                    // dug truffles lying on the ground: { id, kind, x, y, z }
    player: { x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw },
    stats: { picked: 0, sold: 0, earned: 0, spent: 0, playTime: 0 },
  };
}

// fill missing fields from a fresh game, so older saves keep loading as fields are added
export function migrate(raw) {
  const g = createGame();
  if (!raw || typeof raw !== 'object' || raw.v !== VERSION) return g;
  for (const k of Object.keys(g)) if (raw[k] !== undefined) g[k] = typeof g[k] === 'object' && !Array.isArray(g[k]) ? { ...g[k], ...raw[k] } : raw[k];
  return g;
}

export const serialize = g => JSON.stringify(g);
export const load = text => { try { return migrate(JSON.parse(text)); } catch { return createGame(); } };
