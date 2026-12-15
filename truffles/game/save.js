// Truffle Wood: save.js (split out of babylon.js; see game/main.js for the module order)
import * as S from '../sim.js';
import { sfx } from '../sound.js';
import { createHud } from '../hud.js';
import { migrate, activeSlot, hasSlot, readSlot, writeSlot, slotKey, newSave, LAST } from '../saves.js';
import { ZONES } from '../world.js';
import { st } from './state.js';
import { params, refreshShadows } from './scene.js';
import { V, valley, wx, wz } from './world.js';
import { spots } from './vegetation.js';
import { T, drawTruffle } from './truffles.js';
import { DECOR_AT, decorate, drawHole } from './props.js';

// ---------- game state, save (own key, so the three.js and Babylon versions don't clobber each other) ----------
// 3 named slots (saves.js, DESIGN §26). The running game is slot SLOT; nothing is written until that slot exists (New game / Load / ?play).
migrate(localStorage);
// DEV ?explore (owner: tour the map for the demo): a throwaway "Explorer" save in slot 3, rewritten on every ?explore load: every upgrade at
// its full ladder (zone caps ignored), the bridge repaired, lots of coins. The other slots and the 'last played' pointer are left alone.
// V toggles a noclip free camera (explore only). Use /truffles/?explore&play to skip the menu.
const EXPLORE = params.has('explore'), lastBefore = localStorage.getItem(LAST);
const SLOT = EXPLORE ? 3 : activeSlot(localStorage), SAVE_KEY = slotKey(SLOT);
if (EXPLORE) { const g = S.createGame(); for (const k in S.UPGRADES) g.levels[k] = S.UPGRADES[k].max;
  g.coins = 99999; g.bridge = true; g.zonesOpen = true; g.explore = true; g.posts = ['cart']; newSave(g, 'Explorer');
  localStorage.setItem(SAVE_KEY, JSON.stringify(g)); }
const keepLast = () => { if (!EXPLORE) return; if (lastBefore === null) localStorage.removeItem(LAST); else localStorage.setItem(LAST, lastBefore); };
if (!EXPLORE && location.search.includes('reset')) { localStorage.removeItem(SAVE_KEY); history.replaceState(null, '', location.pathname); } // wipes the active slot
// DEV: ?preset=mid writes a mid-game save (to test pigs without replaying) and reloads without the param.
// 200 coins: enough to hire both test pigs (40 + 120 coins) right away. Basket level 3, full. Implies ?pigs (the test pigs).
if (params.get('preset') === 'mid') {
  const g = S.createGame(); Object.assign(g.levels, { hold: 1, speed: 2, vision: 1, sniffRadius: 1, basket: 3 });
  g.coins = 200; g.basket = [...Array(15).fill('black'), 'white']; g.stats.earned = 60; g.stats.picked = 160; g.stats.sold = 30; g.stats.specials = 1;
  const trees3 = [8, 12, 13]; // three groves away from the pigs' homes: every truffle under them, then the nearest others, ~120 in all
  const near = t => Math.min(...trees3.map(k => Math.hypot(t.x - spots[k][0], t.z - spots[k][1])));
  const chosen = [...T].sort((a, b) => (trees3.includes(b.tree) - trees3.includes(a.tree)) || near(a) - near(b)).slice(0, 120);
  g.picked = chosen.map(t => t.n); g.treeHarvest = spots.map((_, k) => chosen.filter(t => t.tree === k).length); g.pigs = [];
  newSave(g, readSlot(localStorage, SLOT)?.meta?.name || `Player ${SLOT}`); writeSlot(localStorage, SLOT, g); location.replace(location.pathname + '?pigs&play'); await new Promise(() => {});
}
const G = Object.assign(S.createGame(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'));
G.levels = Object.assign(S.createGame().levels, G.levels);
let slotLive = hasSlot(localStorage, SLOT); Object.defineProperties(st, { slotLive: { get: () => slotLive, set: v => { slotLive = v; } } });
if (!slotLive && params.has('play')) { slotLive = true; newSave(G, `Player ${SLOT}`); } // dev: ?play starts straight into a fresh slot
G.meta ||= { name: `Player ${SLOT}`, playTime: 0, lastPlayed: Date.now() };
// ---------- the broken bridge to Riverside (zone 2): pay once to repair it (permanent, saved in G.bridge)
const BRIDGE = ZONES.find(z => z.unlock?.kind === 'bridge').unlock, bridgeAt = valley.landmarks.bridge;
V(() => valley.setBridgeRepaired(!!G.bridge));
function nearBridge() { return !G.bridge && Math.hypot(wx(st.player.x) - bridgeAt.x, wz(st.player.z) - bridgeAt.z) < 24; } // either bank (the deck is 36 m long)
const bridgePrompt = () => nearBridge() ? `E: repair bridge (${BRIDGE.cost} 🪙)` : '';
function bridgeE() { if (!nearBridge()) return false;
  if (G.coins < BRIDGE.cost) { ui.toast(`Repairing the bridge costs ${BRIDGE.cost} coins`); return true; }
  G.coins -= BRIDGE.cost; G.bridge = true; V(() => valley.setBridgeRepaired(true)); refreshShadows(); sfx.chime?.(); ui.toast('The bridge is fixed: Riverside is open'); ui.hud(); save(); return true; }
const save = () => { if (!slotLive) return; G.meta.lastPlayed = Date.now(); writeSlot(localStorage, SLOT, G); keepLast(); };
setInterval(save, 10000); addEventListener('beforeunload', save); addEventListener('pagehide', save); // autosave every 10 s and when leaving
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
G.picked ||= [];
for (const n of G.picked) if (T[n]) T[n].alive = false;
T.forEach(t => { t.kind = S.rollKind(G); drawTruffle(t); if (!t.alive) drawHole(t, true); });
G.treeHarvest ||= spots.map(() => 0);
G.treeHarvest.forEach((n, k) => DECOR_AT.forEach((at, lv) => { if (n >= at) decorate(k, lv + 1, false); }));
const ui = createHud({ G, S, save, sfx }); Object.defineProperties(st, { ui: { get: () => ui } });
const $ = ui.$;

export { $, EXPLORE, G, SLOT, bridgeE, bridgePrompt, nearBridge, save, slotLive, ui };
