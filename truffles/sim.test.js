import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from './sim.js';

test('basket limits picking', () => {
  const g = S.createGame();
  for (let i = 0; i < 20; i++) S.pick(g, 'black');
  assert.equal(g.basket.length, 8);
  assert.equal(S.pick(g, 'black'), false);
});

test('selling pays and empties the basket', () => {
  const g = S.createGame(); S.pick(g, 'black'); S.pick(g, 'white');
  assert.equal(S.sell(g), 13); assert.equal(g.coins, 13); assert.equal(g.basket.length, 0);
});

test('special truffles are near-impossible at first and rise with the nose upgrade', () => {
  const g = S.createGame();
  assert.ok(S.stat(g, 'luck') <= 0.001);
  g.levels.luck = 10; assert.ok(S.stat(g, 'luck') >= 0.1);
});

test('hold-to-pick is the cheap first upgrade', () => {
  const g = S.createGame(); g.coins = 20;
  assert.equal(S.buy(g, 'hold'), true); assert.equal(S.stat(g, 'hold'), true); assert.equal(S.maxed(g, 'hold'), true);
});

test('pacing: a clicking player affords hold-to-pick within ~2 minutes', () => {
  // ~1 pick per 0.6 s, 4 s round trip to the cart per basket
  const g = S.createGame(); let t = 0;
  while (!S.maxed(g, 'hold') && t < 600) {
    while (S.room(g) > 0) { S.pick(g, 'black'); t += 0.6; }
    S.sell(g); t += 4; S.buy(g, 'hold');
  }
  assert.ok(t < 120, `took ${t.toFixed(0)} s`);
});

test('stall grows with lifetime earnings and pays more', () => {
  const g = S.createGame(); assert.equal(S.stallTier(g), 0);
  g.stats.earned = 150; assert.equal(S.stallTier(g), 2);
  for (let i = 0; i < 8; i++) S.pick(g, 'black'); assert.equal(S.sell(g), 10);
});

test('nose upgrades are separate and need truffle sense first', () => {
  const g = S.createGame(); g.coins = 1000;
  assert.equal(S.buy(g, 'sniffRadius'), false);
  S.buy(g, 'vision'); const r0 = S.sniff(g).radius; assert.equal(S.buy(g, 'sniffRadius'), true);
  assert.ok(S.sniff(g).radius > r0); assert.ok(S.sniff(g).glow > 0 && S.sniff(g).cooldown <= 12);
});

// ---------- pacing bot: a scripted (no AI) greedy player over zone 1 ----------
// World: 14 groves of 28 truffles (+14 near the cart); cart at (3, 13.5). Picked truffles never return.
const SPOTS = [[-6, -10], [3, -14], [9, -8], [-12, -18], [0, -24], [14, -20], [-18, -8], [20, -4], [-4, -32], [10, -32], [-22, -26], [24, -16], [-26, 4], [26, 10]];
const gd = (x, z) => Math.hypot(x - 3, z - 13.5) - 2;
const GROVES = [{ d: 9, n: 14 }, ...SPOTS.map(([x, z]) => ({ d: gd(x, z), n: 28 })).sort((a, b) => a.d - b.d)];
const TOTAL = GROVES.reduce((s, x) => s + x.n, 0); // 406
const rngOf = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// player model: seconds per pick action = pick interval (a plain click is 0.6 s before Steady hands) + a short hop to the next
// truffle (shrinks with reach) + aiming/looking (shrinks with the nose). Scoop picks several truffles per action.
const aimTime = g => { if (!S.stat(g, 'vision')) return 0.5; const n = S.sniff(g); return 0.5 - 0.3 * (0.5 * Math.min(1, n.radius / 16) + 0.5 * Math.min(1, n.glow / n.cooldown)); };
// (owner) picking up is a separate click per truffle after it is dug out: PICK_CLICK s each (perDig truffles per dig)
const PICK_CLICK = 0.35;
// Scoop: a click gathers ~1 + 0.2*pi*R^2 loose truffles (same grove density as the wide blade)
const perPick = g => 1 + 0.2 * Math.PI * S.pickRadius(g) ** 2;
const actionTime = g => PICK_CLICK * perDig(g) / perPick(g) + S.digTime(g) + (S.stat(g, 'hold') ? 0 : 0.25) + 1.0 * Math.pow(3.2 / S.stat(g, 'reach'), 2) / S.stat(g, 'boots') + aimTime(g);
// Wide blade: groves hold ~0.25 truffles/m2, so a dig of radius R takes 1 + 0.2*pi*R^2 truffles (fractional = on average)
const perDig = g => 1 + 0.2 * Math.PI * S.digRadius(g) ** 2;
const Z1_CAP = k => S.zoneCap(k);

// estimate seconds to clear `left` truffles from group index gi with the current levels (used by the payback policy)
function estClear(g, left) {
  const cap = S.stat(g, 'basket'), m = perDig(g), w = S.stat(g, 'boots'); let gi = 0, t = 0, rem = left;
  const grp = GROVES.map(x => x.n); let used = 0; for (let i = 0; i < GROVES.length && used < TOTAL - left; i++) { const c = Math.min(grp[i], TOTAL - left - used); grp[i] -= c; used += c; }
  while (rem > 0) { while (grp[gi] === 0) gi++; let take = Math.min(cap, rem), walk = 2 * GROVES[gi].d, k = take; while (k > 0) { if (grp[gi] === 0) { gi++; walk += 12; } const c = Math.min(grp[gi], k); grp[gi] -= c; k -= c; } t += (take / m) * actionTime(g) + walk / w + 0.5; rem -= take; }
  return t;
}

export function play(policy = 'payback', { seed = 1, maxT = 7200, start = {} } = {}) {
  const g = S.createGame(), _s = Object.assign(S.createGame().levels, start), rnd = rngOf(seed), grp = GROVES.map(x => x.n), events = []; let t = 0, gi = 0, left = TOTAL, acc = 0;
  g.levels = _s;
  const useful = k => !S.maxed(g, k) && !S.locked(g, k) && (policy.startsWith('only:') || S.level(g, k) < Z1_CAP(k));
  const choose = () => {
    const all = Object.keys(S.UPGRADES).filter(k => useful(k)), opts = all.filter(k => S.canBuy(g, k));
    if (policy === 'none') return null;
    if (policy.startsWith('only:')) { const k = policy.slice(5); const pre = ['hold', S.UPGRADES[k].need].filter(Boolean).find(p => !S.level(g, p)); return pre ? (S.canBuy(g, pre) ? pre : null) : (opts.includes(k) ? k : null); }
    if (policy === 'cheapest') return opts.sort((a, b) => S.costOf(g, a) - S.costOf(g, b))[0] || null;
    // payback: seconds of the remaining clear time saved per coin (luck: extra coins converted at the current income rate).
    // Scores every useful upgrade, buys the best if affordable, else saves up when it is nearly affordable (<= 40 coins short).
    const base = estClear(g, left), rate = Math.max(0.3, (left * 1.2) / Math.max(1, base));
    let best = null, bs = 0, aff = null, as = 0;
    for (const k of all) { const c = S.costOf(g, k); g.levels[k]++; const v = (base - estClear(g, left) + (k === 'luck' ? left * 0.006 * 11 / rate : 0)) / c; g.levels[k]--; if (v > bs) { bs = v; best = k; } if (v > as && S.canBuy(g, k)) { as = v; aff = k; } }
    return best === aff || !best || S.costOf(g, best) > g.coins + 40 ? aff : null;
  };
  const buyAll = () => { for (let k; (k = choose());) { const c = S.costOf(g, k); S.buy(g, k); events.push({ t, key: k, lvl: S.level(g, k), cost: c, coins: g.coins, left }); } };
  buyAll();
  while (left > 0 && t < maxT) {
    const cap = S.stat(g, 'basket'), m = perDig(g), w = S.stat(g, 'boots'); while (grp[gi] === 0) gi++;
    let walk = 2 * GROVES[gi].d;
    while (S.room(g) > 0 && left > 0) {
      if (grp[gi] === 0) { gi++; walk += 12; }
      acc += m; for (; acc >= 1 && S.room(g) > 0 && grp[gi] > 0; acc--) { S.pick(g, S.rollKind(g, rnd())); grp[gi]--; left--; }
      if (S.room(g) <= 0 || grp[gi] === 0) acc = 0;
      t += actionTime(g);
    }
    t += walk / w + 0.5; S.sell(g); buyAll();
  }
  return { events, clearT: t, earned: g.stats.earned, specials: g.stats.specials, g };
}

if (process.env.BALANCE_PRINT) {
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  for (const pol of (process.env.BALANCE_PRINT === '1' ? ['payback', 'cheapest'] : process.env.BALANCE_PRINT.split(','))) {
    const r = play(pol); console.log(`\n== ${pol}: clear ${fmt(r.clearT)}, earned ${r.earned}, whites ${r.specials}, buys ${r.events.length}`);
    let prev = 0; for (const e of r.events) { console.log(`${fmt(e.t)}  +${String(Math.round(e.t - prev)).padStart(3)}s  ${S.UPGRADES[e.key].name.padEnd(16)} L${e.lvl}  -${e.cost}  left ${e.left}`); prev = e.t; }
  }
}

if (process.env.BALANCE_PRINT) {
  const base = play('none', { start: { hold: 1 } }), b0 = play('none');
  console.log(`\nno upgrades: ${Math.round(b0.clearT)}s earned ${b0.earned}; hold only: ${Math.round(base.clearT)}s`);
  for (const k of Object.keys(S.UPGRADES)) { if (k === 'hold' || S.UPGRADES[k].explore) continue; // explore = movement for secrets, not income
    const st = { hold: 1, ...(S.UPGRADES[k].need ? { [S.UPGRADES[k].need]: 1 } : {}) }, ref = play('none', { start: st }), r = play('none', { start: { ...st, [k]: S.zoneCap(k) } }), r1 = play('none', { start: { ...st, [k]: 1 } });
    console.log(`${k.padEnd(14)} L1 saves ${(100 * (1 - r1.clearT / ref.clearT)).toFixed(1)}%  z1(${S.zoneCap(k)}) saves ${(100 * (1 - r.clearT / ref.clearT)).toFixed(1)}%  earned ${ref.earned}->${r.earned}  cost z1 ${Array.from({ length: S.zoneCap(k) }, (_, l) => Math.round(S.UPGRADES[k].base * Math.pow(S.UPGRADES[k].growth, l))).reduce((a, b) => a + b, 0)}`); }
  for (const k of Object.keys(S.UPGRADES)) { if (k === 'hold' || S.UPGRADES[k].explore) continue; const r = play('only:' + k, { seed: 1 }); console.log(`only ${k.padEnd(14)} clear ${Math.round(r.clearT)}s buys ${r.events.length}`); }
}

// ---------- pacing assertions (the timeline targets; see BALANCE.md) ----------
const gaps = ev => ev.map((e, i) => e.t - (i ? ev[i - 1].t : 0));
const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

test('zone 1 holds roughly 400-700 coins in total, whatever the player buys', () => {
  assert.equal(TOTAL, 406);
  for (const pol of ['cheapest', 'payback']) for (const seed of [1, 2, 3, 4, 5]) {
    const r = play(pol, { seed }); assert.ok(r.earned >= 400 && r.earned <= 700, `${pol}/${seed}: earned ${r.earned}`);
  }
  const none = play('none'); assert.ok(none.earned >= 400, `no upgrades earn ${none.earned}`);
});

test('pacing: cheap Steady hands in ~30 s, then a purchase every ~30-90 s', () => {
  const { events, clearT } = play('cheapest');
  assert.equal(events[0].key, 'hold'); assert.ok(events[0].t >= 15 && events[0].t <= 40, `first buy at ${events[0].t.toFixed(0)} s`);
  assert.ok(events.length >= 11, `${events.length} purchases`);
  const gs = gaps(events).slice(1); // after the first one
  const body = events.filter(e => e.left >= 30), bg = gaps(events).slice(1, body.length); // ignore the tail, when the zone is nearly empty
  assert.ok(Math.max(...bg) <= 100, `longest gap ${Math.max(...bg).toFixed(0)} s`);
  assert.ok(Math.min(...gs) >= 20, `shortest gap ${Math.min(...gs).toFixed(0)} s`);
  const med = median(gs); assert.ok(med >= 40 && med <= 80, `median gap ${med.toFixed(0)} s`);
  assert.ok(clearT >= 8 * 60 && clearT <= 20 * 60, `zone cleared in ${(clearT / 60).toFixed(1)} min`); // (Dec 15) dig taps + separate pickup click made zone 1 ~19 min; owner wants it tedious early
  // costs climb gently: the second half of the purchases costs more than the first half
  const half = Math.floor(events.length / 2), avg = a => a.reduce((s, e) => s + e.cost, 0) / a.length;
  assert.ok(avg(events.slice(half)) > avg(events.slice(0, half)));
});

test('pacing: a smarter (payback-driven) player is faster but not by a mile, and still buys regularly', () => {
  const smart = play('payback'), dumb = play('cheapest');
  assert.ok(smart.clearT < dumb.clearT && smart.clearT > 0.7 * dumb.clearT, `${smart.clearT.toFixed(0)} vs ${dumb.clearT.toFixed(0)} s`);
  assert.ok(smart.events.length >= 9);
});

test('no single upgrade path dominates (all-in on one upgrade is slower than a mixed build)', () => {
  const mixed = Math.min(play('cheapest').clearT, play('payback').clearT);
  for (const k of Object.keys(S.UPGRADES)) { if (k === 'hold' || S.UPGRADES[k].explore) continue; // explore = movement for secrets, not income
    const r = play('only:' + k); assert.ok(r.clearT >= 1.05 * mixed, `only ${k}: ${r.clearT.toFixed(0)} s vs mixed ${mixed.toFixed(0)} s`); }
});

test('no upgrade is useless in zone 1, and every level is a visible step', () => {
  for (const k of Object.keys(S.UPGRADES)) { if (k === 'hold' || S.UPGRADES[k].explore) continue; // explore = movement for secrets, not income
    const st = { hold: 1, ...(S.UPGRADES[k].need ? { [S.UPGRADES[k].need]: 1 } : {}) }, ref = play('none', { start: st }), r = play('none', { start: { ...st, [k]: S.zoneCap(k) } });
    if (k === 'luck') assert.ok(r.earned >= ref.earned * 1.15, `luck adds ${r.earned - ref.earned} coins`);
    else assert.ok(r.clearT <= ref.clearT * 0.99, `${k} saves ${(100 * (1 - r.clearT / ref.clearT)).toFixed(1)}%`);
  }
  for (const [k, u] of Object.entries(S.UPGRADES)) {
    assert.ok(u.z1 >= 1 && u.z1 <= u.max, k);
    for (let l = 1; l <= u.max; l++) {
      const a = u.value(l - 1), b = u.value(l); if (typeof a === 'boolean') continue;
      assert.ok(Math.abs(b - a) / Math.abs(a) >= 0.05, `${k} L${l}: ${a} -> ${b} is too small a step`);
      if (u.show) assert.notEqual(u.show(a), u.show(b), `${k} L${l} reads the same in the shop`);
    }
  }
});

test('zone 1 cannot max everything: the zone-1 ladder costs more than zone 1 pays', () => {
  const cost = k => Array.from({ length: S.zoneCap(k) }, (_, l) => Math.round(S.UPGRADES[k].base * Math.pow(S.UPGRADES[k].growth, l))).reduce((a, b) => a + b, 0);
  const total = Object.keys(S.UPGRADES).reduce((s, k) => s + cost(k), 0), earned = play('cheapest').earned;
  assert.ok(total > 1.5 * earned, `zone-1 ladder ${total} vs earned ${earned}`);
  assert.ok(Object.keys(S.UPGRADES).some(k => S.UPGRADES[k].max > S.zoneCap(k)));
});

test('pig upgrades are per pig and improve each level', () => {
  const g = S.createGame(); g.coins = 10000;
  const r0 = S.pigStat(g, 'a', 'digger', 'radius');
  assert.equal(S.buyPig(g, 'a', 'digger', 'radius'), true);
  assert.ok(S.pigStat(g, 'a', 'digger', 'radius') > r0);
  assert.equal(S.pigStat(g, 'b', 'digger', 'radius'), r0); // other pig unchanged
  for (const role of Object.keys(S.PIG_UPGRADES)) for (const [k, u] of Object.entries(S.PIG_UPGRADES[role]))
    for (let l = 0; l < u.max; l++) assert.notEqual(u.value(l), u.value(l + 1), `${role}.${k} level ${l}`);
  g.coins = 0; assert.equal(S.buyPig(g, 'a', 'hauler', 'crates'), false);
});
