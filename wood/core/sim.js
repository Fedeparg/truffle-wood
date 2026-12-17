// The truffle farm simulation (DESIGN §32). Pure: the state `g` is a JSON-safe object, step(g, dt) advances it and actions
// change it. Things worth animating are pushed to g._ev (not saved): the view drains them with takeEvents(g).
import * as E from './economy.js';
import * as F from './farm.js';

export const VERSION = 3;
export const SAVE_KEY = 'truffle-v2:farm';
const PIG_NAMES = ['Truffle', 'Bean', 'Pudding', 'Hazel', 'Biscuit', 'Clover', 'Nutmeg', 'Peaches', 'Mochi', 'Pickle', 'Waffle', 'Acorn',
  'Muffin', 'Sprout', 'Butterbean', 'Dumpling', 'Pumpkin', 'Fig', 'Toffee', 'Porridge', 'Snickers', 'Maple', 'Olive', 'Crumpet'];

// ---------- state ----------
export function createGame(seed = 1) {
  const g = {
    v: VERSION, seed, rnd: seed * 9301 + 49297,
    coins: 0, stock: { black: 0, white: 0, burgundy: 0 },
    levels: Object.fromEntries(Object.keys(E.UPGRADES).map(k => [k, 0])),
    plots: { [F.key(0, 0)]: true },
    trees: [], pigs: [], nextId: 1, sellerT: 0, time: 0, golden: null, goldenT: 75, rushT: 0,
    stats: { dug: 0, byHand: 0, eaten: 0, sold: 0, earned: 0, petted: 0, golden: 0 },
    ribbons: 0, fairs: 0, season: { earned: 0 }, lifetime: { earned: 0 },
  };
  const t = addTree(g, 'oak', F.key(0, 0), 0); t.age = E.TREES.oak.grow; // the first oak is already grown
  t.spots.forEach((s, i) => (s.g = 0.55 + i * 0.2));                   // and two spots are nearly ripe
  return g;
}
const rand = g => { g.rnd = (g.rnd * 16807) % 2147483647; return (g.rnd - 1) / 2147483646; };
export const takeEvents = g => { const e = g._ev || []; g._ev = []; return e; };
const emit = (g, type, data) => (g._ev ||= []).push({ type, ...data });

export const serialize = g => JSON.stringify(g, (k, v) => (k === '_ev' ? undefined : v));
export function load(text) {
  let g; try { g = JSON.parse(text); } catch { return null; }
  if (!g || typeof g !== 'object' || !Array.isArray(g.trees) || !g.v || g.v > VERSION) return null;
  // never throw a farm away: fill in whatever an older save lacks from a fresh game's defaults
  const base = createGame(g.seed || 1);
  for (const k of ['stock', 'levels', 'stats', 'season', 'lifetime']) g[k] = { ...base[k], ...(g[k] || {}) };
  const out = Object.assign(base, g, { v: VERSION });
  for (const p of out.pigs) p.happy ??= 0;
  return out;
}

// ---------- queries ----------
export const treeById = (g, id) => g.trees.find(t => t.id === id);
export const mature = t => t.age >= E.TREES[t.kind].grow;
export const growth = t => Math.min(1, t.age / E.TREES[t.kind].grow);
export const spotWorld = (t, i) => F.spotPos(t, i, t.spots.length);
export const ripe = s => s.g >= 1;
export const freeSlots = (g, k) => [...Array(F.SLOTS).keys()].filter(s => !g.trees.some(t => t.plot === k && t.slot === s));
export const plantable = (g, kind) => Object.keys(g.plots).filter(k => F.biomeOf(k) === E.TREES[kind].biome && freeSlots(g, k).length);
export const stockValue = g => Object.entries(g.stock).reduce((s, [k, n]) => s + n * E.priceOf(g, k), 0);
export const stockCount = g => Object.values(g.stock).reduce((a, b) => a + b, 0);
export const unlockedTrees = g => Object.keys(E.TREES).filter(kind => Object.keys(g.plots).some(k => F.biomeOf(k) === E.TREES[kind].biome));

// ---------- actions ----------
function addTree(g, kind, plot, slot) {
  const p = F.slotPos(plot, slot), T = E.TREES[kind];
  const t = { id: g.nextId++, kind, plot, slot, x: p.x, z: p.z, seed: Math.floor(rand(g) * 1000), age: 0, spots: [] };
  for (let i = 0; i < T.spots; i++) t.spots.push({ g: rand(g) * 0.3, taps: 0, claim: 0 });
  g.trees.push(t); return t;
}
export function plantTree(g, kind, plot = plantable(g, kind)[0], slot = plot && freeSlots(g, plot)[0]) {
  if (!plot || slot === undefined || !g.plots[plot] || F.biomeOf(plot) !== E.TREES[kind].biome) return null;
  const c = E.treeCost(g, kind); if (g.coins < c) return null;
  g.coins -= c; const t = addTree(g, kind, plot, slot); emit(g, 'planted', { tree: t.id }); return t;
}
export function buyLand(g, k) {
  if (!F.buyablePlots(g.plots).includes(k)) return false;
  const c = E.landCost(g); if (g.coins < c) return false;
  g.coins -= c; g.plots[k] = true; emit(g, 'land', { plot: k }); return true;
}
export function buyUpgrade(g, k) {
  if (E.maxed(g, k)) return false;
  const c = E.upgradeCost(g, k); if (g.coins < c) return false;
  g.coins -= c; g.levels[k]++; emit(g, 'upgrade', { key: k }); return true;
}
export function buyPig(g) {
  if (g.pigs.length >= E.PIG.max) return null;
  const c = E.pigCost(g); if (g.coins < c) return null;
  g.coins -= c;
  const pig = { id: g.nextId++, name: PIG_NAMES[g.pigs.length % PIG_NAMES.length], kind: g.pigs.length % 4 === 3 ? 'potbelly' : 'pink',
    x: F.CART_DROP.x + (rand(g) - 0.5) * 2, z: F.CART_DROP.z + 0.5, state: 'wander', tx: F.CART.x, tz: F.CART.z - 2, wait: 0.5,
    target: null, carry: [], t: 0, happy: 0, idleCarry: 0 };
  g.pigs.push(pig); emit(g, 'pig', { pig: pig.id }); return pig;
}
// hand digging: each click on a ripe spot is one tap; Trowel sets how many taps it takes
export function tapSpot(g, treeId, i) {
  const t = treeById(g, treeId), s = t?.spots[i];
  if (!s || !ripe(s)) return false;
  if (s.claim && g.pigs.some(p => p.id === s.claim && p.state === 'dig')) return false; // a pig is already digging it
  s.taps++;
  emit(g, 'tap', { tree: treeId, spot: i, taps: s.taps, need: E.stat(g, 'trowel') });
  if (s.taps >= E.stat(g, 'trowel')) {
    harvest(g, t, i); g.stock[E.TREES[t.kind].truffle]++; g.stats.byHand++;
    emit(g, 'dug', { tree: treeId, spot: i, kind: E.TREES[t.kind].truffle, by: 'hand' });
  }
  return true;
}
function harvest(g, t, i) {
  const s = t.spots[i]; s.g = 0; s.taps = 0; s.claim = 0; g.stats.dug++;
  for (const p of g.pigs) if (p.target && p.target[0] === t.id && p.target[1] === i && p.state !== 'dig') { p.target = null; p.state = 'wander'; p.wait = 0; }
}
export function sell(g) {
  const v = stockValue(g), n = stockCount(g); if (!n) return 0;
  const coins = Math.round(v);
  g.coins += coins; g.stats.earned += coins; g.stats.sold += n; g.season.earned += coins; g.lifetime.earned += coins;
  for (const k in g.stock) g.stock[k] = 0;
  emit(g, 'sold', { coins, n }); return coins;
}
export function pet(g, pigId) {
  const p = g.pigs.find(q => q.id === pigId); if (!p) return false;
  p.happy = E.stat(g, 'pet'); g.stats.petted++; emit(g, 'petted', { pig: p.id }); return true;
}

// ---------- golden truffles: a shiny one pops up now and then somewhere on your land; catch it before it sinks ----------
export const GOLDEN = { every: [70, 130], life: 13, rush: 20 };
export const GOLDEN_PRIZES = ['rush', 'coins', 'party'];
function stepGolden(g, dt) {
  g.rushT = Math.max(0, g.rushT - dt); g.partyT = Math.max(0, (g.partyT || 0) - dt);
  if (g.golden) { g.golden.ttl -= dt; if (g.golden.ttl <= 0) { g.golden = null; emit(g, 'goldenGone', {}); } return; }
  if ((g.goldenT -= dt) > 0 || g.time < 40) return;
  const w = wanderPoint(g); g.golden = { x: w.x, z: w.z, ttl: GOLDEN.life };
  g.goldenT = GOLDEN.every[0] + rand(g) * (GOLDEN.every[1] - GOLDEN.every[0]);
  emit(g, 'golden', { x: w.x, z: w.z });
}
// what the last minute or so of farming is worth: used to size the coin prize so it stays meaningful all game
export const incomeEstimate = g => Math.max(30, g.stats.earned / Math.max(60, g.time) * 90);
export function catchGolden(g) {
  if (!g.golden) return null;
  const { x, z } = g.golden; g.golden = null; g.stats.golden++;
  const prize = g.pigs.length ? GOLDEN_PRIZES[Math.floor(rand(g) * GOLDEN_PRIZES.length)] : 'coins';
  let coins = 0;
  if (prize === 'rush') { g.rushT = GOLDEN.rush; for (const t of g.trees) if (mature(t)) for (const s of t.spots) s.g = 1; }
  if (prize === 'coins') { coins = Math.round(incomeEstimate(g)); g.coins += coins; g.stats.earned += coins; g.season.earned += coins; g.lifetime.earned += coins; }
  if (prize === 'party') { g.partyT = 30; for (const p of g.pigs) p.happy = Math.max(p.happy, 30); }
  emit(g, 'caught', { prize, coins, x, z }); return prize;
}

// ---------- the Truffle Fair: start a new season with your ribbons ----------
export const fairRibbons = g => E.ribbonsFor(g.season.earned);
export function goToFair(g) {
  const won = fairRibbons(g); if (!won) return 0;
  const keep = { ribbons: g.ribbons + won, fairs: g.fairs + 1, lifetime: g.lifetime, seed: g.seed + 1 };
  const fresh = createGame(keep.seed);
  for (const k of Object.keys(g)) delete g[k];
  Object.assign(g, fresh, keep, { season: { earned: 0 } });
  emit(g, 'fair', { won, ribbons: g.ribbons }); return won;
}

// ---------- simulation ----------
const PIG_REACH = 0.55, CART_REACH = 0.6, SNIFF_EVERY = 0.4;
function moveTo(p, x, z, speed, dt, reach) {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  if (d <= reach) return true;
  const k = Math.min(1, speed * dt / d); p.x += dx * k; p.z += dz * k; p.dir = Math.atan2(dx, dz);
  return d - speed * dt <= reach;
}
function sniff(g, p) {
  const R = E.stat(g, 'snout'); let best = null, bd = R;
  for (const t of g.trees) {
    if (!mature(t)) continue;
    t.spots.forEach((s, i) => {
      if (!ripe(s) || s.claim) return;
      const w = spotWorld(t, i), d = Math.hypot(w.x - p.x, w.z - p.z);
      if (d < bd) { bd = d; best = [t.id, i]; }
    });
  }
  return best;
}
function wanderPoint(g) {
  const plots = Object.keys(g.plots), k = plots[Math.floor(rand(g) * plots.length)], c = F.plotCenter(k);
  return { x: c.x + (rand(g) - 0.5) * F.PLOT * 0.8, z: c.z + (rand(g) - 0.5) * F.PLOT * 0.8 };
}
function stepPig(g, p, dt) {
  const happy = p.happy > 0; p.happy = Math.max(0, p.happy - dt);
  const speed = E.stat(g, 'trotters') * (happy ? 1.5 : 1), cap = E.stat(g, 'basket');
  p.t += dt;
  // keep out of tree trunks and the cart: push out of their circles
  for (const t of g.trees) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), r = mature(t) ? 0.75 : 0.35; if (d < r && d > 1e-4) { p.x = t.x + dx / d * r; p.z = t.z + dz / d * r; } }
  { const dx = p.x - F.CART.x, dz = (p.z - F.CART.z) * 1.6, d = Math.hypot(dx, dz); if (d < 1.2 && d > 1e-4) { p.x = F.CART.x + dx / d * 1.2; p.z = F.CART.z + dz / d * 1.2 / 1.6; } }
  switch (p.state) {
    case 'wander': {
      if (p.t >= SNIFF_EVERY && p.carry.length < cap) {
        p.t = 0; const s = sniff(g, p);
        if (s) { p.target = s; treeById(g, s[0]).spots[s[1]].claim = p.id; p.state = 'go'; emit(g, 'smell', { pig: p.id }); break; }
      }
      if (p.carry.length) { p.idleCarry += dt; if (p.idleCarry > 5 || p.carry.length >= cap) { p.state = 'return'; break; } }
      if (p.wait > 0) { p.wait -= dt; break; }
      if (moveTo(p, p.tx, p.tz, speed * 0.6, dt, 0.2)) { const w = wanderPoint(g); p.tx = w.x; p.tz = w.z; p.wait = 1 + rand(g) * 2.5; }
      break;
    }
    case 'go': {
      const t = treeById(g, p.target?.[0]), s = t?.spots[p.target?.[1]];
      if (!s || !ripe(s) || s.claim !== p.id) { p.state = 'wander'; p.target = null; break; }
      const w = spotWorld(t, p.target[1]);
      if (moveTo(p, w.x, w.z, speed, dt, PIG_REACH)) { p.state = 'dig'; p.t = 0; p.dir = Math.atan2(w.x - p.x, w.z - p.z); }
      break;
    }
    case 'dig': {
      if (p.t < E.stat(g, 'dig')) break;
      const [id, i] = p.target, t = treeById(g, id), kind = E.TREES[t.kind].truffle;
      if (!ripe(t.spots[i])) { p.state = 'wander'; p.target = null; break; }
      harvest(g, t, i); p.target = null; p.t = 0; p.idleCarry = 0;
      if (!happy && rand(g) < E.stat(g, 'muzzle')) { g.stats.eaten++; p.state = 'munch'; emit(g, 'eaten', { pig: p.id, kind }); break; }
      p.carry.push(kind); emit(g, 'found', { pig: p.id, kind, tree: id, spot: i });
      p.state = p.carry.length >= cap ? 'return' : 'wander';
      break;
    }
    case 'munch': if (p.t > 1.6) { p.state = 'wander'; p.t = 0; } break;
    case 'return': {
      if (moveTo(p, F.CART_DROP.x, F.CART_DROP.z, speed, dt, CART_REACH)) {
        for (const k of p.carry) g.stock[k]++;
        emit(g, 'deliver', { pig: p.id, n: p.carry.length }); p.carry = []; p.state = 'wander'; p.t = 0; p.idleCarry = 0;
        const w = wanderPoint(g); p.tx = w.x; p.tz = w.z; p.wait = 0.3;
      }
      break;
    }
  }
}

export function step(g, dt) {
  g.time += dt;
  const ripen = E.stat(g, 'spores') * (g.rushT > 0 ? 4 : 1), grow = E.stat(g, 'compost');
  for (const t of g.trees) {
    const T = E.TREES[t.kind], was = mature(t);
    t.age = Math.min(T.grow, t.age + dt * grow);
    if (!was && mature(t)) emit(g, 'grown', { tree: t.id });
    if (!mature(t)) continue;
    t.spots.forEach((s, i) => {
      if (s.g >= 1) return;
      s.g = Math.min(1, s.g + dt * ripen / T.ripen);
      if (s.g >= 1) emit(g, 'ripe', { tree: t.id, spot: i });
    });
  }
  for (const p of g.pigs) stepPig(g, p, dt);
  stepGolden(g, dt);
  const every = E.stat(g, 'seller');
  if (every && (g.sellerT += dt) >= every) { g.sellerT = 0; sell(g); }
}

// fast-forward (offline progress, bot): fixed small steps so pigs behave the same as in real time
export function advance(g, seconds, dt = 0.1) {
  for (let t = 0; t < seconds; t += dt) step(g, Math.min(dt, seconds - t));
}
