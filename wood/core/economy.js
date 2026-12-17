// Truffle farm economy: data tables and costs (DESIGN §32). Pure.

export const TRUFFLES = {
  black:    { name: 'Black truffle', value: 3 },
  white:    { name: 'White truffle', value: 14 },
  burgundy: { name: 'Burgundy truffle', value: 60 },
};

// trees: what each one grows, how long it takes to mature, how fast its spots ripen
export const TREES = {
  oak:    { name: 'Oak', truffle: 'black', grow: 45, ripen: 18, spots: 3, base: 12, growth: 1.22, biome: 'meadow' },
  poplar: { name: 'Poplar', truffle: 'white', grow: 90, ripen: 30, spots: 3, base: 250, growth: 1.25, biome: 'stream' },
  hazel:  { name: 'Hazel', truffle: 'burgundy', grow: 150, ripen: 45, spots: 4, base: 6000, growth: 1.28, biome: 'hills' },
};

export const PIG = { base: 18, growth: 1.26, max: 40 };
export const LAND = { base: 40, growth: 1.55 };

// global upgrades: value(level) is the stat; show(v) the shop text
export const UPGRADES = {
  snout:   { name: 'Keen snouts', desc: 'Pigs smell ripe truffles from farther away', base: 30, growth: 1.7, max: 10,
             value: l => 5 + 1.6 * l, show: v => `${v.toFixed(1)} m` },
  trotters:{ name: 'Quick trotters', desc: 'Pigs trot faster', base: 40, growth: 1.75, max: 10,
             value: l => 1.5 * Math.pow(1.16, l), show: v => `${v.toFixed(1)} m/s` },
  dig:     { name: 'Strong snouts', desc: 'Pigs dig truffles out faster', base: 45, growth: 1.75, max: 10,
             value: l => 2.6 * Math.pow(0.85, l), show: v => `${v.toFixed(1)} s` },
  basket:  { name: 'Panniers', desc: 'Each pig carries more truffles per trip', base: 60, growth: 1.9, max: 8,
             value: l => 2 + l, show: v => `${v} per trip` },
  muzzle:  { name: 'Muzzles', desc: 'Pigs eat fewer of the truffles they find', base: 80, growth: 2.1, max: 5,
             value: l => 0.3 * Math.pow(0.55, l), show: v => `${Math.round(v * 100)}% eaten` },
  spores:  { name: 'Truffle spores', desc: 'Truffles ripen faster', base: 50, growth: 1.8, max: 10,
             value: l => Math.pow(1.2, l), show: v => `×${v.toFixed(2)} speed` },
  compost: { name: 'Compost', desc: 'Trees grow up faster', base: 35, growth: 1.7, max: 8,
             value: l => Math.pow(1.35, l), show: v => `×${v.toFixed(2)} speed` },
  trowel:  { name: 'Trowel', desc: 'Fewer clicks to dig a truffle by hand', base: 15, growth: 2.5, max: 3,
             value: l => 4 - l, show: v => `${v} click${v > 1 ? 's' : ''}` },
  grading: { name: 'Truffle grading', desc: 'Sort truffles by quality: they sell for more', base: 120, growth: 2.0, max: 10,
             value: l => Math.pow(1.25, l), show: v => `×${v.toFixed(2)} price` },
  seller:  { name: 'Cart seller', desc: 'Someone at the cart sells for you', base: 150, growth: 1.9, max: 6,
             value: l => (l ? 20 * Math.pow(0.7, l - 1) : 0), show: v => (v ? `every ${v.toFixed(0)} s` : 'You sell by hand') },
  pet:     { name: 'Belly rubs', desc: 'A petted pig stays happy (fast, never eats) for longer', base: 25, growth: 1.8, max: 6,
             value: l => 8 + 4 * l, show: v => `${v} s` },
};
export const UPGRADE_ORDER = ['trowel', 'snout', 'trotters', 'dig', 'basket', 'muzzle', 'pet', 'spores', 'compost', 'grading', 'seller'];

export const level = (g, k) => g.levels[k] || 0;
export const stat = (g, k) => UPGRADES[k].value(level(g, k));
export const maxed = (g, k) => level(g, k) >= UPGRADES[k].max;
export const upgradeCost = (g, k) => Math.round(UPGRADES[k].base * Math.pow(UPGRADES[k].growth, level(g, k)));
export const pigCost = g => Math.round(PIG.base * Math.pow(PIG.growth, g.pigs.length));
export const treeCost = (g, kind) => {
  const n = g.trees.filter(t => t.kind === kind).length, T = TREES[kind];
  return Math.round(T.base * Math.pow(T.growth, Math.max(0, n - (kind === 'oak' ? 1 : 0))));
};
export const landCost = g => Math.round(LAND.base * Math.pow(LAND.growth, Object.keys(g.plots).length - 1));
// Truffle Fair (prestige): ribbons from this season's earnings; each ribbon is +10% on every truffle sold, forever
export const FAIR = { minEarned: 20000, perRibbon: 0.1 };
export const ribbonsFor = earned => (earned < FAIR.minEarned ? 0 : Math.floor(Math.sqrt(earned / 2000)));
export const ribbonMult = g => 1 + FAIR.perRibbon * (g.ribbons || 0);
export const priceOf = (g, kind) => TRUFFLES[kind].value * stat(g, 'grading') * ribbonMult(g);
