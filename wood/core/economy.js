// Economy: upgrades, costs, digging maths, selling. Pure: the game state `g` is a plain object (see save.js).
// Every upgrade listed here must change something in play (test/economy.test.js checks the stat moves per level).

export const TRUFFLES = {
  black: { name: 'Truffle', coins: 1 },
  white: { name: 'White truffle', coins: 12 },
};

// group = shop group, base = first cost, growth = cost x per level, value(level) = the stat, show(v) = text for the shop
export const UPGRADES = {
  hold:     { group: 'Hands', name: 'Steady hands', desc: 'Hold the click to keep digging', base: 8, growth: 1, max: 1,
              value: l => l > 0, show: v => (v ? 'Hold to dig' : 'Click each tap') },
  speed:    { group: 'Hands', name: 'Quick fingers', desc: 'Faster taps while holding', base: 15, growth: 1.7, max: 7, need: 'hold',
              value: l => 0.24 * Math.pow(0.85, l), show: v => `${(1 / v).toFixed(1)} taps/s` },
  strength: { group: 'Hands', name: 'Strong hands', desc: 'Fewer taps to dig a truffle out', base: 14, growth: 1.9, max: 2,
              value: l => [1, 1.2, 1.5][l], show: v => `${(TRUFFLE_HP / v).toFixed(1)} taps` },
  reach:    { group: 'Hands', name: 'Long arms', desc: 'Dig and pick from farther away', base: 18, growth: 1.7, max: 6,
              value: l => 3 + 0.7 * l, show: v => `${v.toFixed(1)} m` },
  scoop:    { group: 'Hands', name: 'Scoop', desc: 'One click picks up the loose truffles around it', base: 30, growth: 1.9, max: 5,
              value: l => (l ? 0.8 + 0.5 * (l - 1) : 0), show: v => (v ? `${v.toFixed(1)} m` : 'One at a time') },
  machete:  { group: 'Tools', name: 'Truffle machete', desc: 'A narrow spade: every tap digs twice as deep', base: 36, growth: 1, max: 1,
              value: l => (l ? 2 : 1), show: v => `×${v} per tap` },
  sharp:    { group: 'Tools', name: 'Sharper blade', desc: 'Stronger machete taps', base: 22, growth: 1.7, max: 6, need: 'machete',
              value: l => Math.pow(1 / 0.85, l), show: v => `×${v.toFixed(2)} per tap` },
  wide:     { group: 'Tools', name: 'Wide blade', desc: 'Each tap also digs the truffles around the aimed one', base: 45, growth: 1.8, max: 6, need: 'machete',
              value: l => (l ? 0.7 + 0.3 * (l - 1) : 0), show: v => (v ? `${v.toFixed(1)} m` : 'One at a time') },
  basket:   { group: 'Basket', name: 'Bigger basket', desc: 'Carry more truffles', base: 14, growth: 1.85, max: 10,
              value: l => Math.round(8 * Math.pow(1.26, l)), show: v => `${v} truffles` },
  boots:    { group: 'Boots', name: 'Comfy boots', desc: 'Walk faster', base: 20, growth: 1.7, max: 8,
              value: l => 4.5 + 0.45 * l, show: v => `${v.toFixed(1)} m/s` },
  jump:     { group: 'Boots', name: 'Springy soles', desc: 'Jump higher (Space)', base: 60, growth: 1.8, max: 5,
              value: l => 0.8 + 0.2 * l, show: v => `${v.toFixed(2)} m` },
  sprint:   { group: 'Boots', name: 'Trotting', desc: 'Hold Shift to run', base: 70, growth: 1.75, max: 4,
              value: l => (l ? 1.3 + 0.1 * (l - 1) : 1), show: v => (v > 1 ? `×${v.toFixed(1)}` : 'No') },
};
export const GROUPS = ['Hands', 'Tools', 'Basket', 'Boots'];

// one-off world changes bought with coins (not upgrades): DESIGN §29 bridge, later wells
export const PROJECTS = {
  bridge: { name: 'Repair the bridge', desc: 'Opens Riverside across the river', cost: 100 },
};

export const TRUFFLE_HP = 6;          // digging needed per truffle; one bare-hand tap = 1
export const CLICK_INTERVAL = 0.2;    // s between taps when you click by hand (bot model)

export const level = (g, k) => g.levels[k] || 0;
export const stat = (g, k) => UPGRADES[k].value(level(g, k));
export const maxed = (g, k) => level(g, k) >= UPGRADES[k].max;
export const locked = (g, k) => !!UPGRADES[k].need && !level(g, UPGRADES[k].need);
export const costOf = (g, k) => Math.round(UPGRADES[k].base * Math.pow(UPGRADES[k].growth, level(g, k)));
export const canBuy = (g, k) => !maxed(g, k) && !locked(g, k) && g.coins >= costOf(g, k);
export function buy(g, k) {
  if (!canBuy(g, k)) return false;
  const c = costOf(g, k);
  g.coins -= c; g.levels[k] = level(g, k) + 1; g.stats.spent += c; return true;
}
export const canBuyProject = (g, k) => !g.unlocks[k] && g.coins >= PROJECTS[k].cost;
export function buyProject(g, k) {
  if (!canBuyProject(g, k)) return false;
  g.coins -= PROJECTS[k].cost; g.unlocks[k] = true; return true;
}

// digging
export const tapPower = g => stat(g, 'strength') * stat(g, 'machete') * (level(g, 'machete') ? stat(g, 'sharp') : 1);
export const tapsNeeded = g => Math.max(1, Math.ceil(TRUFFLE_HP / tapPower(g) - 1e-9));
export const tapInterval = g => (stat(g, 'hold') ? stat(g, 'speed') : CLICK_INTERVAL);
export const digTime = g => tapsNeeded(g) * tapInterval(g);
export const digRadius = g => (level(g, 'machete') ? stat(g, 'wide') : 0);

// basket
export const capacity = g => stat(g, 'basket');
export const room = g => capacity(g) - g.basket.length;
export function pick(g, kind) {
  if (room(g) <= 0) return false;
  g.basket.push(kind); g.stats.picked++; return true;
}
export const basketValue = g => g.basket.reduce((s, k) => s + TRUFFLES[k].coins, 0);
export const sellMult = () => 1;
export function sell(g) {
  const n = g.basket.length, v = Math.round(basketValue(g) * sellMult(g));
  g.coins += v; g.stats.sold += n; g.stats.earned += v; g.basket = [];
  return v;
}
