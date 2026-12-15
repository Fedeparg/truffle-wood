import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './loop.js';

test('shear: hold ~2s, grants wool, sheep bald until regrown', () => {
  const g = L.createGame();
  let p = 0;
  for (let i = 0; i < 30; i++) p = L.shear(g, 0, 0.1);
  assert.equal(g.yarn, L.CONFIG.autoSpin ? 2 : 0);
  assert.equal(L.shear(g, 0, 0.5), 0);
  L.tick(g, L.CONFIG.regrowS - 1); assert.equal(g.sheep[0].wool, false);
  L.tick(g, 2); assert.equal(g.sheep[0].wool, true);
});
test('spin/knit chain, no yarn no knitting', () => {
  const g = L.createGame();
  assert.equal(L.knitClick(g), 0);
  g.wool = 1;
  for (let i = 0; i < 20; i++) L.spin(g, 0.1);
  assert.equal(g.wool, 0); assert.equal(g.yarn, 2);
  let clicks = 0; while (L.knitClick(g) > 0) clicks++;
  assert.equal(clicks, 20); assert.ok(Math.abs(g.scarf - 2) < 1e-9);
});
test('unravel floor 0.5 m', () => {
  const g = L.createGame(); g.scarf = 10;
  L.unravel(g, 100); assert.equal(g.scarf, 0.5);
  g.scarf = 0.3; L.unravel(g, 1); assert.equal(g.scarf, 0.3);
});
test('wrap once, needs length', () => {
  const g = L.createGame();
  assert.equal(L.wrap(g, 'gnome'), 0);
  g.scarf = L.neededM(L.WRAPPABLES[0]); assert.equal(L.wrap(g, 'gnome'), L.WRAPPABLES[0].biscuits);
  assert.equal(L.wrap(g, 'gnome'), 0);
});
test('grannies activate once; upgrades gated and capped', () => {
  const g = L.createGame(); g.biscuits = 1e6;
  assert.equal(L.buy(g, 'shepherd_up'), false);
  assert.ok(L.activateGranny(g, 'shepherd'));
  assert.equal(L.activateGranny(g, 'shepherd'), false);
  for (let i = 0; i < 3; i++) assert.ok(L.buy(g, 'shepherd_up'));
  assert.equal(L.buy(g, 'shepherd_up'), false);
  assert.ok(L.costOf(g, 'sheep') < (L.buy(g, 'sheep'), L.costOf(g, 'sheep')));
  assert.equal(L.buy(g, 'porter'), false);
});
test('granny chain works on its own', () => {
  const g = L.createGame(); g.biscuits = 1e6;
  ['shepherd', 'spinner', 'knitter'].forEach((k) => L.activateGranny(g, k));
  g.cat.nextS = 1e9; // keep cats out of this test
  for (let i = 0; i < 1200; i++) L.tick(g, 0.1);
  assert.ok(g.scarf > 1);
});
test('state is JSON serialisable', () => {
  const g = L.createGame(); L.tick(g, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(g)), g);
});

// ---- pacing simulation: scripted reasonable player ----
function newPlayer() { return { busy: 0, last: '', shearIdx: -1 }; }
// one dt of "reasonable player" behaviour: shoo cats, wrap, then shear/spin/knit with walking overhead
function playerStep(g, P, dt) {
  if (P.busy > 0) { P.busy -= dt; return; }
  if (g.cat.present && g.cat.stayS > 8) { L.shoo(g); P.busy = 4; P.last = 'cat'; return; }
  const nw = L.nextWrappable(g);
  if (nw && L.canWrap(g, nw.id)) { L.wrap(g, nw.id); P.busy = 4; P.last = 'wrap'; return; }
  const sheepIdx = g.sheep.findIndex((s) => s.wool);
  let act = 'idle';
  if (g.yarn >= 1 || (g.yarn > 0 && g.wool < 1 && g.basket < 1)) act = 'knit';
  else if (g.wool >= 3 || (g.wool > 0 && sheepIdx < 0)) act = 'spin';
  else if (g.basket >= 1 && !g.grannies.spinner) act = 'basket';
  else if (sheepIdx >= 0) act = 'shear';
  else if (g.wool > 0) act = 'spin';
  else if (g.yarn > 0) act = 'knit';
  if (act !== P.last && act !== 'idle') { P.busy = 1.5; P.last = act; return; }
  if (act === 'shear') { if (!(g.sheep[P.shearIdx] && g.sheep[P.shearIdx].wool)) P.shearIdx = sheepIdx; L.shear(g, P.shearIdx, dt); }
  else if (act === 'spin') L.spin(g, dt);
  else if (act === 'basket') L.collectBasket(g);
  else if (act === 'knit') L.knitClick(g); // ~4 clicks/s at dt .25
}
// Reasonable player: buys the affordable upgrade with the best (log speed-up of its chain stage) per biscuit.
const C = L.CONFIG;
function stageSpeed(kind, level) {
  if (kind === 'shepherd') { const l = C.shepherdLevels[level - 1]; return l ? l.batch / l.shearMult : 1; }
  if (kind === 'spinner') { const l = C.spinnerLevels[level - 1]; return l ? l.mult * l.batch : 1; }
  if (kind === 'knitter') { const l = C.knitterLevels[level - 1]; return l ? l.mult : 1; }
  const l = C.porterLevels[level - 1]; return l ? l.mult : 1;
}
const TOOL = { shears: 0.35, pedal: 0.35, needles: 0.35, milk: 0.1, bell: 0.05 }; // assumed value of player tools / cat helps
function upgradeValue(g, u) {
  if (u.kind === 'activate') return Math.log(3);
  if (u.kind === 'granny') { const n = g.levels[u.granny]; return Math.log(stageSpeed(u.granny, n + 1) / stageSpeed(u.granny, n)); }
  if (u.kind === 'sheep') return Math.log((g.sheep.length + 1) / g.sheep.length);
  return TOOL[u.id] ?? 0.1;
}
function chooseUpgrade(g) {
  let best = null, bestV = 0;
  for (const u of L.UPGRADES) {
    if (!L.canAfford(g, u.id)) continue;
    const v = upgradeValue(g, u) / L.costOf(g, u.id);
    if (v > bestV) { bestV = v; best = u.id; }
  }
  return best;
}
function simulate(maxMin = 180) {
  const g = L.createGame(), dt = 0.25, log = [], seen = new Set(), P = newPlayer();
  let target = null;
  const mark = (k) => { if (!seen.has(k)) { seen.add(k); log.push([k, g.time / 60]); } };
  while (g.time < maxMin * 60 && !L.isFinished(g)) {
    L.tick(g, dt);
    target = Math.floor(g.time / dt) % 40 === 0 ? chooseUpgrade(g) : null;
    if (target) {
      L.buy(g, target); mark('buy:' + target + '#' + (L.ownedOf(g, target)));
      for (const k of ['shepherd', 'spinner', 'knitter', 'porter']) if (g.grannies[k]) mark('granny:' + k);
      target = null;
    }
    for (const w of L.WRAPPABLES) if (g.wrapped[w.id]) mark('wrap:' + w.id);
    playerStep(g, P, dt);
    if (process.env.DBG2 && Math.abs(g.time % 60) < dt) console.log('  ST', (g.time/60).toFixed(0), 'scarf', g.scarf.toFixed(1), 'yarn', g.yarn.toFixed(1), 'wool', g.wool, 'bask', g.basket.toFixed(1), 'bisc', g.biscuits, 'cat', g.cat.present, P.last, 'shooed', g.stats.catsShooed, 'unrav', g.stats.unravelledM.toFixed(0));
  }
  for (const w of L.WRAPPABLES) if (g.wrapped[w.id]) mark('wrap:' + w.id);
  return { g, log };
}

test('pacing: whole village wrapped in 60-90 simulated minutes, gaps bounded', () => {
  const { g, log } = simulate();
  for (const [k, m] of log) console.log(`  ${m.toFixed(1).padStart(6)} min  ${k}`);
  const wr = log.filter(([k]) => k.startsWith('wrap:')).map(([, m]) => m);
  const gaps = wr.map((m, i) => m - (i ? wr[i - 1] : 0));
  console.log('  wrap gaps (min):', gaps.map((x) => x.toFixed(1)).join(' '));
  console.log(`  finished=${L.isFinished(g)} sheep=${g.sheep.length} levels=${JSON.stringify(g.levels)}`);
  assert.ok(L.isFinished(g));
  const m = g.time / 60;
  assert.ok(m >= 60 && m <= 90, `finished at ${m.toFixed(1)} min`);
  assert.ok(gaps[gaps.length - 1] <= 12, 'last gap');
  assert.ok(Math.max(...gaps.slice(0, -1)) <= 11.5, 'middle gaps');
});
