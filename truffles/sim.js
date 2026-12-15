// Truffle Wood economy: pure logic, no rendering.
export const TRUFFLES = {
  black: { name: 'Truffle', coins: 1 },
  white: { name: 'White truffle', coins: 12 }, // special: rare, worth more
};

// Many small, separate upgrades, grouped like tools. Each level is a visible step (incremental feel).
// `z1` = how many levels are meant to be reachable inside zone 1 (finite: ~406 truffles, ~500-600 coins in total).
// Levels above z1 are for later zones (use zoneCap). `max` is the full ladder. See BALANCE.md.
export const UPGRADES = {
  // Hands
  // (owner) hands stay modest (6 -> 4 taps) so the machete is the real upgrade (x2 per tap, Sharper blade on top).
  // (owner) digging is taps: a truffle needs TRUFFLE_HP of digging; each click is one tap. Strength = fewer taps; Steady hands = hold to tap automatically.
  hold:      { group: 'Hands', name: 'Steady hands', desc: 'Hold the click to keep tapping on its own', base: 8, growth: 1, max: 1, z1: 1, value: l => l > 0 },
  strength:  { group: 'Hands', name: 'Strong hands', desc: 'Fewer taps to dig a truffle out', base: 14, growth: 1.9, max: 2, z1: 2, value: l => [1, 1.2, 1.5][l], show: v => `${(TRUFFLE_HP / v).toFixed(1)} taps` },
  speed:     { group: 'Hands', name: 'Quick fingers', desc: 'Faster taps while holding', base: 15, growth: 1.7, max: 7, z1: 3, need: 'hold', value: l => 0.22 * Math.pow(0.85, l), show: v => `${(1 / v).toFixed(1)} taps/s` },
  reach:     { group: 'Hands', name: 'Long arms', desc: 'Pick from farther away', base: 18, growth: 1.7, max: 8, z1: 3, value: l => 3.2 + 0.8 * l, show: v => `${v.toFixed(1)} m` },
  // (owner) pick up several loose truffles with one click: every loose truffle within this radius of the clicked one
  scoop:     { group: 'Hands', name: 'Scoop', desc: 'One click picks up the loose truffles around it', base: 30, growth: 1.9, max: 5, z1: 2, value: l => (l ? 0.7 + 0.45 * (l - 1) : 0), show: v => (v ? `${v.toFixed(1)} m` : 'One at a time') },
  // Tools: the truffle machete digs twice as fast; sharper blade and wide blade build on it
  machete:   { group: 'Tools', name: 'Truffle machete', desc: 'A narrow spade: dig twice as fast', base: 36, growth: 1, max: 1, z1: 1, value: l => l > 0, show: v => (v ? 'Yes' : 'No') },
  sharp:     { group: 'Tools', name: 'Sharper blade', desc: 'Stronger taps with the machete', base: 20, growth: 1.7, max: 6, z1: 3, need: 'machete', value: l => Math.pow(0.85, l), show: v => `×${(1 / v).toFixed(2)} per tap` },
  wide:      { group: 'Tools', name: 'Wide blade', desc: 'Dig out every truffle around the aimed one at once', base: 42, growth: 1.8, max: 6, z1: 3, need: 'machete', value: l => (l > 0 ? 0.6 + 0.28 * (l - 1) : 0), show: v => (v ? `${v.toFixed(1)} m` : 'No') },
  // Basket
  basket:    { group: 'Basket', name: 'Bigger basket', desc: 'Carry more truffles', base: 14, growth: 1.85, max: 10, z1: 4, value: l => Math.round(8 * Math.pow(1.26, l)), show: v => `${v}` },
  // Boots
  boots:     { group: 'Boots', name: 'Comfy boots', desc: 'Walk faster', base: 20, growth: 1.7, max: 8, z1: 3, value: l => 4.5 + 0.4 * l, show: v => `${v.toFixed(1)} m/s` },
  // movement for hidden spots / secrets (owner, Dec 15): higher jumps, a double jump, a sprint
  jump:      { group: 'Boots', explore: true, name: 'Springy soles', desc: 'Jump higher (Space)', base: 60, growth: 1.8, max: 5, z1: 2, value: l => 0.85 + 0.15 * l, show: v => `${v.toFixed(2)} m` },
  doubleJump:{ group: 'Boots', explore: true, name: 'Hop again', desc: 'Jump once more in mid-air', base: 400, growth: 1, max: 1, z1: 1, need: 'jump', value: l => l > 0, show: v => (v ? 'Yes' : 'No') },
  sprint:    { group: 'Boots', explore: true, name: 'Trotting', desc: 'Hold Shift to run', base: 90, growth: 1.75, max: 4, z1: 2, value: l => (l ? 1.3 + 0.1 * (l - 1) : 1), show: v => (v > 1 ? `×${v.toFixed(1)}` : 'No') },
  // Nose
  vision:    { group: 'Nose', name: 'Truffle sense', desc: 'Press F to sniff: nearby truffles glow', base: 14, growth: 1, max: 1, z1: 1, value: l => l > 0 },
  sniffRadius:   { group: 'Nose', name: 'Wide sniff', desc: 'Sniff reaches farther', base: 18, growth: 1.6, max: 8, z1: 2, need: 'vision', value: l => 8 + 4 * l, show: v => `${v.toFixed(0)} m` },
  sniffGlow:     { group: 'Nose', name: 'Lingering scent', desc: 'Truffles glow for longer', base: 15, growth: 1.6, max: 8, z1: 2, need: 'vision', value: l => 4 + 2 * l, show: v => `${v.toFixed(1)} s` },
  sniffCooldown: { group: 'Nose', name: 'Fresh nose', desc: 'Sniff again sooner', base: 18, growth: 1.6, max: 6, z1: 3, need: 'vision', value: l => 12 * Math.pow(0.78, l), show: v => `${v.toFixed(1)} s` },
  luck:      { group: 'Nose', name: 'Keen nose', desc: 'More special white truffles', base: 28, growth: 1.8, max: 10, z1: 3, value: l => 0.001 + 0.006 * l + 0.0005 * l * l, show: v => `${(v * 100).toFixed(1)}%` },
};
// highest level meant for a zone (zone 1 = z1; later zones open the rest of the ladder)
export const zoneCap = (k, zone = 1) => (zone <= 1 ? UPGRADES[k].z1 ?? UPGRADES[k].max : UPGRADES[k].max);

// sniff stats: pass the game (new) or a level number (old callers get base stats)
export const sniff = g => (typeof g === 'object'
  ? { radius: stat(g, 'sniffRadius'), glow: stat(g, 'sniffGlow'), cooldown: stat(g, 'sniffCooldown') }
  : { radius: 8, glow: 4, cooldown: 12 });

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
// Digging = taps. A truffle has TRUFFLE_HP; each tap removes tapPower (fractional; overkill is lost).
// tapPower = Strong hands x2 machete x Sharper blade. Hand clicking ~CLICK_INTERVAL s per tap; holding (Steady hands) taps every stat('speed') s.
export const TRUFFLE_HP = 6, CLICK_INTERVAL = 0.2;
export const tapPower = g => stat(g, 'strength') * (stat(g, 'machete') ? 2 : 1) / stat(g, 'sharp');
export const tapsNeeded = g => Math.max(1, Math.ceil(TRUFFLE_HP / tapPower(g) - 1e-9));
export const tapInterval = g => (stat(g, 'hold') ? stat(g, 'speed') : CLICK_INTERVAL);
// seconds to dig one truffle out (bot / pigs reference)
export const digTime = g => tapsNeeded(g) * tapInterval(g);
// Wide blade: radius (m) of truffles dug out together with the aimed one; 0 = not owned
// Scoop: radius (m) of loose truffles picked up with one click; 0 = one at a time
export const pickRadius = g => stat(g, 'scoop');
export const digRadius = g => (level(g, 'wide') > 0 ? stat(g, 'wide') : 0);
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
// collectibles: each figurine found adds +2% to every sale (g.figs = list of ids)
export const figBonus = g => 1 + 0.02 * (g.figs?.length || 0);
export const sellMult = g => STALL[stallTier(g)].mult * figBonus(g);
export function sell(g) {
  const v = Math.round(basketValue(g) * sellMult(g)); g.coins += v; g.stats.sold += g.basket.length; g.stats.earned += v; g.basket = []; return v;
}

// ---- Pig upgrades: each hired pig has its own levels (G.pigUp[pigId][key]). Pink = digger, potbelly = hauler.
export const PIG_DIG_RADIUS = 1.5; // m, for multiDig
export const PIG_ROLE = { pink: 'digger', potbelly: 'hauler' };
export const PIG_UPGRADES = {
  digger: {
    radius:    { name: 'Truffle snout', desc: 'Smells truffles farther from home', base: 60, growth: 1.6, max: 8, value: l => 10 + 2.5 * l, show: v => `${v.toFixed(1)} m` },
    digTime:   { name: 'Strong trotters', desc: 'Digs each truffle faster', base: 50, growth: 1.55, max: 8, value: l => 2 * Math.pow(0.85, l), show: v => `${v.toFixed(1)} s` },
    multiDig:  { name: 'Double dig', desc: 'Digs several truffles out per dig (within 1.5 m)', base: 150, growth: 2.2, max: 2, value: l => 1 + l, show: v => `${v} per dig` },
    // (owner) handling speed is its own upgrade, separate from walking: how fast the grab/place (diggers) and crate load/unload (haulers) animations play
    handling:  { name: 'Nimble snout', desc: 'Picks truffles up and stows them faster', base: 45, growth: 1.6, max: 6, value: l => 1 + 0.2 * l, show: v => `×${v.toFixed(1)} speed` },
    basketCap: { name: 'Bigger pig basket', desc: 'Basket (and crate) holds more', base: 70, growth: 1.65, max: 8, value: l => Math.round(8 * Math.pow(1.3, l)), show: v => `${v}` },
  },
  hauler: {
    crates:    { name: 'Strong back', desc: 'Carries more crates at once', base: 120, growth: 2.2, max: 3, value: l => 1 + l, show: v => `${v} crate${v > 1 ? 's' : ''}` },
    handling:  { name: 'Quick loader', desc: 'Loads and unloads crates faster', base: 55, growth: 1.6, max: 6, value: l => 1 + 0.2 * l, show: v => `×${v.toFixed(1)} speed` },
    walkSpeed: { name: 'Trotting', desc: 'Walks faster to the cart', base: 50, growth: 1.55, max: 8, value: l => 2.2 * (1 + 0.12 * l), show: v => `${v.toFixed(1)} m/s` },
    fetchRadius: { name: 'Wanderer', desc: 'Fetches crates from farther away', base: 60, growth: 1.6, max: 5, value: l => 30 + 6 * l, show: v => `${v} m` },
  },
};
export const pigLevel = (g, id, k) => (g.pigUp?.[id]?.[k]) || 0;
export const pigStat = (g, id, role, k) => PIG_UPGRADES[role][k].value(pigLevel(g, id, k));
export const pigCost = (g, id, role, k) => Math.round(PIG_UPGRADES[role][k].base * Math.pow(PIG_UPGRADES[role][k].growth, pigLevel(g, id, k)));
export const pigMaxed = (g, id, role, k) => pigLevel(g, id, k) >= PIG_UPGRADES[role][k].max;
export function buyPig(g, id, role, k) {
  if (pigMaxed(g, id, role, k)) return false; const c = pigCost(g, id, role, k); if (g.coins < c) return false;
  g.coins -= c; ((g.pigUp ||= {})[id] ||= {})[k] = pigLevel(g, id, k) + 1; return true;
}
