// Scripted playtest bot (no AI): plays the pure sim like an attentive player and logs milestones. A model, not a measurement:
// it clicks a ripe spot every CLICK s while it has few pigs, sells whenever the stock is worth it, and buys greedily.
import * as E from './economy.js';
import * as F from './farm.js';
import * as S from './sim.js';

const CLICK = 0.3;          // s per hand tap (incl. moving the mouse)
const HAND_UNTIL_PIGS = 6;  // the bot stops hand digging once it has this many pigs (a player gets bored of it)

// every buyable option with its cost; the bot buys the cheapest, weighting a few to keep a sane mix
function options(g) {
  const o = [];
  if (g.pigs.length < E.PIG.max) o.push({ what: 'pig', cost: E.pigCost(g) * 0.9, buy: () => S.buyPig(g) });
  for (const kind of S.unlockedTrees(g)) if (S.plantable(g, kind).length) o.push({ what: `tree ${kind}`, cost: E.treeCost(g, kind), buy: () => S.plantTree(g, kind) });
  const land = F.buyablePlots(g.plots);
  if (land.length) {
    const freeOak = S.plantable(g, 'oak').length;
    // prefer plots that open a new biome, then meadow
    const pick = land.find(k => !S.unlockedTrees(g).includes(Object.keys(E.TREES).find(t => E.TREES[t].biome === F.biomeOf(k)))) || land[0];
    o.push({ what: `land ${pick}`, cost: E.landCost(g) * (freeOak ? 1.5 : 0.8), buy: () => S.buyLand(g, pick) });
  }
  for (const k of E.UPGRADE_ORDER) if (!E.maxed(g, k)) o.push({ what: `${k}`, cost: E.upgradeCost(g, k) * (k === 'trowel' && g.pigs.length >= HAND_UNTIL_PIGS ? 99 : 1.2), buy: () => S.buyUpgrade(g, k) });
  return o.sort((a, b) => a.cost - b.cost);
}

export function runBot({ minutes = 60, seed = 1, fairAt = 0 } = {}) {
  const g = S.createGame(seed), log = [], dt = 0.1;
  let clickT = 0, marks = {};
  const mark = (name, t) => { if (!marks[name]) { marks[name] = t; log.push({ t, mark: name }); } };
  for (let t = 0; t < minutes * 60; t += dt) {
    S.step(g, dt); S.takeEvents(g);
    if (g.pigs.length < HAND_UNTIL_PIGS && (clickT -= dt) <= 0) {
      for (const tr of g.trees) { const i = tr.spots.findIndex(s => S.ripe(s) && !s.claim); if (i >= 0) { S.tapSpot(g, tr.id, i); clickT = CLICK; break; } }
    }
    if (!E.level(g, 'seller') && S.stockValue(g) >= Math.max(3, g.coins * 0.05)) S.sell(g);
    for (let k = 0; k < 5; k++) { const o = options(g)[0]; if (!o || g.coins < o.cost / 0.8 && g.coins < o.cost) break; if (!o.buy()) break; log.push({ t, buy: o.what }); }
    if (g.pigs.length >= 1) mark('first pig', t);
    if (g.pigs.length >= 5) mark('5 pigs', t);
    if (g.pigs.length >= 15) mark('15 pigs', t);
    if (S.unlockedTrees(g).includes('poplar')) mark('stream', t);
    if (g.trees.some(x => x.kind === 'poplar')) mark('first poplar', t);
    if (S.unlockedTrees(g).includes('hazel')) mark('hills', t);
    if (g.trees.some(x => x.kind === 'hazel')) mark('first hazel', t);
    if (Object.keys(g.plots).length >= 49) mark('all land', t);
    if (S.fairRibbons(g) >= 1) mark(`fair ready (season ${g.fairs + 1})`, t);
    if (fairAt && S.fairRibbons(g) >= fairAt) { const w = S.goToFair(g); log.push({ t, mark: `FAIR +${w} ribbons (total ${g.ribbons})` }); marks = {}; }
  }
  return { g, log, marks };
}
export const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
