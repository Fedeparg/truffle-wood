// Scripted playtest bot (no AI, DESIGN rule 8): plays the pure sim with simple, greedy rules and reports a timeline.
// Walk is straight-line at boots speed, a tap costs tapInterval, a pickup 0.35 s. It is a model, not a measurement.
import * as E from './economy.js';
import { createGame } from './state.js';
import { buildTrees, WELLS, SPAWN, ZONES, STEPS } from './map.js';
import { buildField } from './field.js';

const PICK_T = 0.35;
const reachable = (g, zone) => zone === 'grove' || (zone === 'riverside' && g.unlocks.bridge) || (zone === 'shelf' && E.stat(g, 'jump') >= 0.95);
const wellOpen = (g, w) => reachable(g, w.zone);

// which upgrade the bot buys next: the cheapest affordable one, skipping ones that don't help it
const BOT_SKIP = new Set(['sprint']);
function shopping(g, log, t) {
  for (;;) {
    const opts = Object.keys(E.UPGRADES).filter(k => !BOT_SKIP.has(k) && !E.maxed(g, k) && !E.locked(g, k))
      .filter(k => k !== 'jump' || E.stat(g, 'jump') < 0.95);
    const nextProject = !g.unlocks.bridge ? 'bridge' : null;
    // save up for the bridge once the grove is mostly dug
    if (nextProject && g._groveLeft < 0.4) { if (E.buyProject(g, nextProject)) { log.push({ t, buy: nextProject }); continue; } return; }
    const k = opts.sort((a, b) => E.costOf(g, a) - E.costOf(g, b))[0];
    if (!k || !E.buy(g, k)) return;
    log.push({ t, buy: `${k} ${E.level(g, k)}` });
  }
}

export function runBot({ minutes = 60, stopWhenClear = true } = {}) {
  const trees = buildTrees(), field = buildField(trees), g = createGame(), log = [];
  const total = {}; for (const f of field) total[f.zone] = (total[f.zone] || 0) + 1;
  const left = { ...total };
  let t = 0, x = SPAWN.x, z = SPAWN.z;
  const cleared = {};
  const walk = (tx, tz) => { t += Math.hypot(tx - x, tz - z) / E.stat(g, 'boots'); x = tx; z = tz; };
  while (t < minutes * 60) {
    g._groveLeft = left.grove / total.grove;
    shopping(g, log, t);
    if (E.room(g) <= 0 || (g.basket.length && !field.some(f => !g.dug[f.id] && reachable(g, f.zone)))) {
      const w = WELLS.filter(w => wellOpen(g, w)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      walk(w.x, w.z); g.coins += g.basket.reduce((s, k) => s + k, 0); g.stats.earned += g.basket.reduce((s, k) => s + k, 0);
      g.stats.sold += g.basket.length; g.basket = []; t += 1;
      continue;
    }
    // nearest undug truffle it can reach
    let best = null, bd = 1e9;
    for (const f of field) { if (g.dug[f.id] || !reachable(g, f.zone)) continue; const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; best = f; } }
    if (!best) { if (stopWhenClear && g.unlocks.bridge && reachable(g, 'shelf')) break; t += 5; continue; }
    const reach = E.stat(g, 'reach');
    if (bd > reach) { const k = (bd - reach * 0.8) / bd; walk(x + (best.x - x) * k, z + (best.z - z) * k); }
    t += E.digTime(g) + (E.stat(g, 'hold') ? 0 : 0.25);
    const R = E.digRadius(g);
    const got = field.filter(f => !g.dug[f.id] && (f === best || (R && Math.hypot(f.x - best.x, f.z - best.z) <= R)));
    for (const f of got) {
      if (E.room(g) <= 0) break;
      g.dug[f.id] = true; left[f.zone]--;
      g.basket.push(ZONES[f.zone].value); // the bot stores coin values directly
      if (!cleared[f.zone] && left[f.zone] === 0) { cleared[f.zone] = t; log.push({ t, cleared: f.zone }); }
    }
    // pickups: one click each, unless Scoop gathers them
    t += E.stat(g, 'scoop') ? PICK_T * Math.ceil(got.length / 3) : PICK_T * got.length;
  }
  return { g, log, t, total, left, cleared };
}

export const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
