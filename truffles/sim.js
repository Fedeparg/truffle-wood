// Truffle Wood economy: pure logic, no rendering.
export const TRUFFLES = {
  black: { name: 'Truffle', coins: 1 },
  white: { name: 'White truffle', coins: 12 }, // special: rare, worth more
};

export const UPGRADES = {
  hold: { name: 'Steady hands', desc: 'Hold the click to keep picking', base: 20, growth: 1, max: 1, value: l => l > 0 },
  vision: { name: 'Truffle sense', desc: 'Press F: a sniff that makes nearby truffles glow for a moment', base: 25, growth: 1.9, max: 5, value: l => l > 0 },
    speed: { name: 'Quick fingers', desc: 'Pick faster while holding', base: 35, growth: 1.7, max: 6, value: l => 0.45 * Math.pow(0.78, l) },
  basket: { name: 'Bigger basket', desc: 'Carry more truffles', base: 15, growth: 1.75, max: 8, value: l => [8, 15, 25, 40, 60, 90, 130, 180, 250][l] },
  nose: { name: 'Keen nose', desc: 'More chance of special truffles', base: 60, growth: 2.2, max: 6, value: l => [0.001, 0.005, 0.012, 0.025, 0.045, 0.07, 0.1][l] },
};

export const sniff = l => ({ radius: 6 + 3 * l, glow: 2.5 + 0.5 * l, cooldown: Math.max(6, 22 - 3 * l) });

export function createGame() {
  return { coins: 0, basket: [], levels: Object.fromEntries(Object.keys(UPGRADES).map(k => [k, 0])), stats: { picked: 0, sold: 0, earned: 0, specials: 0 } };
}
export const level = (g, k) => g.levels[k] || 0;
export const stat = (g, k) => UPGRADES[k].value(level(g, k));
export const maxed = (g, k) => level(g, k) >= UPGRADES[k].max;
export const costOf = (g, k) => Math.round(UPGRADES[k].base * Math.pow(UPGRADES[k].growth, level(g, k)));
export const canBuy = (g, k) => !maxed(g, k) && g.coins >= costOf(g, k);
export function buy(g, k) { if (!canBuy(g, k)) return false; g.coins -= costOf(g, k); g.levels[k]++; return true; }
export const room = g => stat(g, 'basket') - g.basket.length;

// roll what kind a freshly grown truffle is
export const rollKind = (g, rnd = Math.random()) => (rnd < stat(g, 'nose') ? 'white' : 'black');

export function pick(g, kind) {
  if (room(g) <= 0) return false;
  g.basket.push(kind); g.stats.picked++; if (kind === 'white') g.stats.specials++;
  return true;
}
export const basketValue = g => g.basket.reduce((s, k) => s + TRUFFLES[k].coins, 0);
// the buyer's cart grows into a shop as your lifetime earnings rise; each tier pays more per truffle
export const STALL = [
  { at: 0, name: 'Cart', mult: 1 },
  { at: 40, name: 'Cart with crates', mult: 1.1 },
  { at: 150, name: 'Market stall', mult: 1.25 },
  { at: 500, name: 'Truffle stall', mult: 1.5 },
];
export const stallTier = g => STALL.reduce((t, s, i) => (g.stats.earned >= s.at ? i : t), 0);
export function sell(g) {
  const v = Math.round(basketValue(g) * STALL[stallTier(g)].mult); g.coins += v; g.stats.sold += g.basket.length; g.stats.earned += v; g.basket = []; return v;
}
