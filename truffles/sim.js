// Truffle Wood economy: pure logic, no rendering.
export const TRUFFLES = {
  black: { name: 'Truffle', coins: 1 },
  white: { name: 'White truffle', coins: 12 }, // special: rare, worth more
};

// Many small, separate upgrades, grouped like tools. Each level is a visible step (incremental feel).
export const UPGRADES = {
  // Hands
  hold:      { group: 'Hands', name: 'Steady hands', desc: 'Hold the click to keep picking', base: 20, growth: 1, max: 1, value: l => l > 0 },
  speed:     { group: 'Hands', name: 'Quick fingers', desc: 'Faster picking while holding', base: 30, growth: 1.55, max: 10, value: l => 0.45 * Math.pow(0.85, l), show: v => `${(1 / v).toFixed(1)}/s` },
  reach:     { group: 'Hands', name: 'Long arms', desc: 'Pick from farther away', base: 40, growth: 1.6, max: 8, value: l => 3.2 + 0.4 * l, show: v => `${v.toFixed(1)} m` },
  multi:     { group: 'Hands', name: 'Scoop', desc: 'Grab nearby truffles together in one pick', base: 90, growth: 1.9, max: 6, value: l => 1 + l, show: v => `${v} at once` },
  // Basket
  basket:    { group: 'Basket', name: 'Bigger basket', desc: 'Carry more truffles', base: 15, growth: 1.5, max: 15, value: l => Math.round(8 * Math.pow(1.45, l)), show: v => `${v}` },
  // Boots
  boots:     { group: 'Boots', name: 'Comfy boots', desc: 'Walk faster', base: 25, growth: 1.6, max: 8, value: l => 4.5 * (1 + 0.08 * l), show: v => `${v.toFixed(1)} m/s` },
  // Nose
  vision:    { group: 'Nose', name: 'Truffle sense', desc: 'Press F to sniff: nearby truffles glow', base: 25, growth: 1, max: 1, value: l => l > 0 },
  sniffRadius:   { group: 'Nose', name: 'Wide sniff', desc: 'Sniff reaches farther', base: 35, growth: 1.55, max: 10, need: 'vision', value: l => 6 + 2.5 * l, show: v => `${v.toFixed(0)} m` },
  sniffGlow:     { group: 'Nose', name: 'Lingering scent', desc: 'Truffles glow for longer', base: 30, growth: 1.5, max: 8, need: 'vision', value: l => 2.5 + 0.6 * l, show: v => `${v.toFixed(1)} s` },
  sniffCooldown: { group: 'Nose', name: 'Fresh nose', desc: 'Sniff again sooner', base: 40, growth: 1.6, max: 10, need: 'vision', value: l => Math.max(4, 20 * Math.pow(0.85, l)), show: v => `${v.toFixed(0)} s` },
  luck:      { group: 'Nose', name: 'Keen nose', desc: 'More special white truffles', base: 60, growth: 1.75, max: 10, value: l => 0.001 * Math.pow(1.6, l), show: v => `${(v * 100).toFixed(1)}%` },
};

// sniff stats: pass the game (new) or a level number (old callers get base stats)
export const sniff = g => (typeof g === 'object'
  ? { radius: stat(g, 'sniffRadius'), glow: stat(g, 'sniffGlow'), cooldown: stat(g, 'sniffCooldown') }
  : { radius: 6, glow: 2.5, cooldown: 20 });

export function createGame() {
  return { coins: 0, basket: [], levels: Object.fromEntries(Object.keys(UPGRADES).map(k => [k, 0])), stats: { picked: 0, sold: 0, earned: 0, specials: 0 } };
}
export const level = (g, k) => g.levels[k] || 0;
export const stat = (g, k) => UPGRADES[k].value(level(g, k));
export const maxed = (g, k) => level(g, k) >= UPGRADES[k].max;
export const costOf = (g, k) => Math.round(UPGRADES[k].base * Math.pow(UPGRADES[k].growth, level(g, k)));
export const locked = (g, k) => !!UPGRADES[k].need && !level(g, UPGRADES[k].need);
export const canBuy = (g, k) => !maxed(g, k) && !locked(g, k) && g.coins >= costOf(g, k);
export function buy(g, k) { if (!canBuy(g, k)) return false; g.coins -= costOf(g, k); g.levels[k]++; return true; }
export const room = g => stat(g, 'basket') - g.basket.length;

// roll what kind a freshly grown truffle is
export const rollKind = (g, rnd = Math.random()) => (rnd < stat(g, 'luck') ? 'white' : 'black');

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
