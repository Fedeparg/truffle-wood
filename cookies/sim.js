// Cookie Planet: pure economy (no THREE, no physics). Tested with node --test.

export const COOKIES = {
  butter: { name: 'Butter cookie', coins: 1, color: 0xe8b86a },
  chip: { name: 'Chocolate chip', coins: 3, color: 0xf0c27a },
  double: { name: 'Double chocolate', coins: 8, color: 0x5a3422 },
  sandwich: { name: 'Sandwich cookie', coins: 20, color: 0x2b1d18 },
  golden: { name: 'Golden cookie', coins: 30, color: 0xf2c94c },
};

// Each upgrade: cost = base * growth^level, value(level) is what it gives.
export const UPGRADES = {
  grab: { name: 'Bigger hands', desc: 'Grab more loose cookies at once', base: 15, growth: 1.9, max: 6,
    value: (l) => [1, 3, 5, 8, 12, 18, 25][l] },
  pocket: { name: 'Deeper pockets', desc: 'Carry more cookies', base: 10, growth: 1.75, max: 8,
    value: (l) => [6, 12, 20, 32, 50, 75, 110, 160, 230][l] },
  pull: { name: 'Strong wrists', desc: 'Pull cookies out of the dough faster', base: 12, growth: 1.8, max: 6,
    value: (l) => 0.7 * Math.pow(0.68, l) }, // seconds of holding per cookie
  picker: { name: 'Picker robot', desc: 'Picks up loose cookies (or slowly pulls its own) and bakes them', base: 40, growth: 1.6, max: 8,
    value: (l) => l }, // number of robots
};

export function createGame() {
  return { coins: 0, pocket: [], levels: { grab: 0, pocket: 0, pull: 0, picker: 0 }, stats: { pulled: 0, baked: 0, earned: 0 }, time: 0 };
}

export const level = (g, id) => g.levels[id] || 0;
export const stat = (g, id) => UPGRADES[id].value(level(g, id));
export const costOf = (g, id) => Math.round(UPGRADES[id].base * Math.pow(UPGRADES[id].growth, level(g, id)));
export const maxed = (g, id) => level(g, id) >= UPGRADES[id].max;
export const canBuy = (g, id) => !maxed(g, id) && g.coins >= costOf(g, id);

export function buy(g, id) {
  if (!canBuy(g, id)) return false;
  g.coins -= costOf(g, id);
  g.levels[id] = level(g, id) + 1;
  return true;
}

export const pocketRoom = (g) => stat(g, 'pocket') - g.pocket.length;

/** Put loose cookies (array of type ids) in the pocket; returns how many fit. */
export function pickUp(g, types) {
  const n = Math.max(0, Math.min(types.length, pocketRoom(g), stat(g, 'grab')));
  for (let i = 0; i < n; i++) g.pocket.push(types[i]);
  return n;
}

/** Value of cookies of these types. */
export const valueOf = (types) => types.reduce((s, t) => s + COOKIES[t].coins, 0);

/** Bake cookies in an oven (from the pocket, a robot, or thrown in): pays at once. */
export function bake(g, types) {
  const v = valueOf(types);
  g.coins += v; g.stats.baked += types.length; g.stats.earned += v;
  return v;
}

export function emptyPocket(g) { const t = g.pocket; g.pocket = []; return t; }

/** Weighted pick of a cookie type for field 1. rnd in [0,1). */
export function fieldCookie(rnd) { return rnd < 0.82 ? 'butter' : rnd < 0.997 ? 'chip' : 'golden'; }
