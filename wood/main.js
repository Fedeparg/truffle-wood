// Truffle farm (v2, DESIGN §32): boot, game loop, input, events -> effects/sounds, save, debug API (window.game).
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/nunito/400.css';
import './style.css';
import * as B from '@babylonjs/core';
import * as E from './core/economy.js';
import * as F from './core/farm.js';
import * as S from './core/sim.js';
import { createScene, applyQuality, isPhone } from './view/scene.js';
import { World } from './view/world.js';
import { Entities } from './view/entities.js';
import { UI, fmt } from './view/ui.js';
import { FX } from './view/fx.js';
import { audio, sfx, pigsOut, audioStarted, setVolumes, busGains } from './view/sound.js';
import { Menu, loadSettings, saveSettings, encodeSave, decodeSave } from './view/menu.js';
import { setupControls } from './view/controls.js';
import { t as tr, nameOf } from './view/i18n.js'; // (t is the loop's clock here)
import { Life } from './view/life.js';
import { createPigSounds } from './view/pig/sound.js';

const params = new URLSearchParams(location.search);
const settings = loadSettings();
if (params.has('reset')) { // wipe once, then drop the flag so a later reload doesn't wipe again
  localStorage.removeItem(S.SAVE_KEY); localStorage.removeItem(S.SAVE_KEY + ':at');
  params.delete('reset'); history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
}

// ---------- load (with offline progress, up to 8 h) ----------
const savedText = localStorage.getItem(S.SAVE_KEY) || '';
let game = S.load(savedText);
if (!game && savedText) localStorage.setItem(S.SAVE_KEY + ':backup-' + Date.now(), savedText); // unreadable save: keep a copy, never lose it
game ||= S.createGame(Math.floor(Math.random() * 1e6));
const savedAt = Number(localStorage.getItem(S.SAVE_KEY + ':at') || 0);
// catch up on time the game didn't see (closed or background tab): same sim, bigger steps, capped at 8 h
const OFFLINE_CAP = 8 * 3600;
function catchUp(secs) {
  secs = Math.min(OFFLINE_CAP, secs); const c0 = game.coins + S.stockValue(game), plots = Object.keys(game.plots).length;
  S.advance(game, secs, secs > 600 ? 0.25 : 0.1);
  const evs = S.takeEvents(game);
  return { secs, coins: game.coins + S.stockValue(game) - c0, land: Object.keys(game.plots).length !== plots, evs };
}
let offline = 0;
if (savedAt && game.time > 0 && (Date.now() - savedAt) / 1000 > 30) offline = catchUp((Date.now() - savedAt) / 1000);
let lastSave = Date.now();
const save = () => { localStorage.setItem(S.SAVE_KEY, S.serialize(game)); localStorage.setItem(S.SAVE_KEY + ':at', String(Date.now())); lastSave = Date.now(); };
let wipe = false; // set when the save was replaced on purpose: don't let pagehide write the old farm back
const autosave = () => { if (!wipe) save(); };
setInterval(autosave, 5000); addEventListener('pagehide', autosave); addEventListener('visibilitychange', () => document.hidden && autosave());

// ---------- scene ----------
const canvas = document.getElementById('c');
// graphics quality: the Settings choice, or 'auto': phones start low, and any device that can't hold ~40 fps drops to low
let autoLow = isPhone();
const quality = () => (settings.gfx === 'auto' || !settings.gfx ? (autoLow ? 'low' : 'high') : settings.gfx);
const sceneCtx = createScene(canvas, quality());
const { engine, scene, cam, shadows } = sceneCtx;
let fpsT = -3, fpsN = 0; // skip the first seconds (shader compiles), then judge over ~5 s
const watchFps = dt => {
  if (autoLow || settings.gfx !== 'auto' || document.hidden) return;
  fpsT += dt; if (fpsT < 0) return; fpsN++;
  if (fpsT > 5) { if (fpsN / fpsT < 40) { autoLow = true; applyQuality(sceneCtx, 'low'); console.info('[gfx] auto → low', (fpsN / fpsT).toFixed(0), 'fps'); } fpsT = -1e9; }
};
const world = new World(scene, shadows, game);
if (innerWidth < 760) cam.target.z = 3; // narrow screens: the shop is a bottom sheet, so look a bit further south
const ents = new Entities(scene, shadows, game);
const fx = new FX(scene);
const life = new Life(scene, game); life.enabled = settings.life;
let pigSnd = null;
// music: the original in-house soundtrack (view/music.js, Tone.js), loaded lazily on the first click; volumes from the settings menu
let music = null;
const musicVol = () => (settings.mute ? 0 : settings.master) * settings.music * 0.65;
const mixer = () => ({ master: settings.mute ? 0 : settings.master, sfx: settings.sfx, pigs: settings.pigs });
const startMusic = () => { if (music || !musicVol()) return; music = 'loading';
  import('./view/music.js').then(m => { music = m.createMusic(audio()); music.setVolume?.(musicVol()); return music.start(); }).catch(e => { console.warn('[music]', e); music = null; }); };
const applySettings = () => {
  setVolumes(mixer());
  if (music && music !== 'loading') music.setVolume?.(musicVol()); else if (audioStarted()) startMusic();
  life.enabled = settings.life;
  applyQuality(sceneCtx, quality());
};
// (a sound effect may have opened the audio context before the first click, so check the pig voices on their own)
const startAudio = () => { if (!pigSnd) pigSnd = createPigSounds(audio(), pigsOut()); startMusic(); };
setVolumes(mixer()); // volumes are applied as soon as the audio context exists
addEventListener('keydown', e => { if (e.code !== 'KeyM') return; settings.music = settings.music ? 0 : 0.7; saveSettings(settings); applySettings(); });
const oink = (kind, what = 'oink', gain = 0.6) => pigSnd?.[what]?.({ pitch: kind === 'potbelly' ? 0.85 : 1.1, gain });

// ---------- actions (shop + clicks) ----------
const actions = {
  sell: () => { startAudio(); S.sell(game); },
  buyPig: () => { startAudio(); const p = S.buyPig(game); if (!p) return sfx.nope(); },
  plant: kind => { startAudio(); if (!S.plantTree(game, kind)) sfx.nope(); },
  upgrade: k => { startAudio(); if (!S.buyUpgrade(game, k)) sfx.nope(); else ui.flash('up-' + k); },
  landHint: () => { startAudio(); landPulse = 3; },
  fair: () => { startAudio(); if (S.goToFair(game)) { sfx.chime(); save(); localStorage.setItem('truffle-v2:fairToast', '1'); sessionStorage.setItem('truffle-v2:skipMenu', '1'); setTimeout(() => location.reload(), 400); } },
};
const ui = new UI(game, actions);
if (localStorage.getItem('truffle-v2:fairToast')) { localStorage.removeItem('truffle-v2:fairToast'); ui.toast('🎀 ' + tr('The judges loved your truffles! You have <b>{n}</b> ribbons: every truffle sells for <b>+{p}%</b>', { n: game.ribbons, p: Math.round(game.ribbons * E.FAIR.perRibbon * 100) })); }
if (offline) ui.toast(tr('While you were away ({m} min) your pigs made <b>{c}</b> 🪙', { m: Math.round(offline.secs / 60), c: fmt(offline.coins) }));
let landPulse = 0;

// ---------- main menu ----------
const started = () => game.stats.byHand > 0 || game.pigs.length > 0 || game.time > 120;
const ago = () => { const s = Math.round((Date.now() - lastSave) / 1000); return s < 5 ? tr('saved just now') : s < 90 ? tr('saved {n} s ago', { n: s }) : tr('saved {n} min ago', { n: Math.round(s / 60) }); };
const restart = () => { sessionStorage.setItem('truffle-v2:skipMenu', '1'); location.reload(); };
let menuIdle = true, turnTo = null; // turnTo: an alpha the camera eases to (after the title screen, or a 45° turn)
const HOME_ALPHA = cam.alpha;
const turn = dir => { turnTo = (turnTo ?? cam.alpha) + dir * Math.PI / 4; };
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'KeyQ') turn(-1); if (e.code === 'KeyE') turn(1); });
{ // on-screen turn buttons (for trackpads and phones)
  const bar = document.createElement('div'); bar.className = 'turnbar';
  bar.innerHTML = `<button title="${tr('Turn left (Q)')}">⟲</button><button title="${tr('Turn right (E)')}">⟳</button>`;
  const [l, r] = bar.querySelectorAll('button'); l.onclick = () => turn(-1); r.onclick = () => turn(1);
  ui.root.append(bar);
}
const menu = new Menu(ui.root, {
  settings, hasFarm: started, savedAgo: ago,
  onPlay: () => { if (menuIdle) turnTo = HOME_ALPHA + 2 * Math.PI * Math.round((cam.alpha - HOME_ALPHA) / (2 * Math.PI)); menuIdle = false; startAudio(); },
  onSettings: applySettings,
  onLang: () => { save(); sessionStorage.setItem('truffle-v2:menuPage', 'settings'); location.reload(); },
  onNew: () => { wipe = true; localStorage.removeItem(S.SAVE_KEY); localStorage.removeItem(S.SAVE_KEY + ':at'); restart(); },
  exportCode: () => { save(); return encodeSave(S.serialize(game)); },
  importCode: code => {
    const json = decodeSave(code), g = json && S.load(json); if (!g) return false;
    localStorage.setItem(S.SAVE_KEY + ':backup-' + Date.now(), S.serialize(game)); // the farm being replaced, just in case
    wipe = true; localStorage.setItem(S.SAVE_KEY, json); localStorage.setItem(S.SAVE_KEY + ':at', String(Date.now()));
    setTimeout(restart, 700); return true;
  },
});
if (params.has('play') || sessionStorage.getItem('truffle-v2:skipMenu')) { sessionStorage.removeItem('truffle-v2:skipMenu'); menuIdle = false; }
else { menu.show(sessionStorage.getItem('truffle-v2:menuPage') || 'main'); sessionStorage.removeItem('truffle-v2:menuPage'); }
// teach the camera once (the owner didn't know how to turn it)
if (!localStorage.getItem('truffle-v2:camTip')) {
  localStorage.setItem('truffle-v2:camTip', '1');
  const touch = matchMedia('(pointer: coarse)').matches;
  setTimeout(() => ui.toast('📷 ' + (touch ? tr('<b>Drag</b> to move · <b>pinch</b> to zoom · <b>twist two fingers</b> or ⟲ ⟳ to turn')
    : tr('<b>Drag</b> to move · <b>wheel</b> to zoom · <b>right-drag</b> or <b>Shift+drag</b>, <b>Q/E</b> or ⟲ ⟳ to turn'))), 1500);
}

// screen position of a world point
const toScreen = (x, y, z) => {
  const p = B.Vector3.Project(new B.Vector3(x, y, z), B.Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
  const k = canvas.clientWidth / engine.getRenderWidth(); return { x: p.x * k, y: p.y * k, behind: p.z > 1 };
};
// what's under the mouse: the nearest clickable thing on screen (forgiving), else the plot under the cursor
function hover(mx, my) {
  let best = null, bd = 34;
  const test = (sx, sy, what, r = 34) => { const d = Math.hypot(sx - mx, sy - my); if (d < Math.min(bd, r)) { bd = d; best = what; } };
  if (game.golden) { const q = toScreen(game.golden.x, F.heightAt(game.golden.x, game.golden.z) + 0.35, game.golden.z); test(q.x, q.y, { type: 'golden' }, 60); if (best) return best; }
  for (const t of game.trees) if (S.mature(t)) t.spots.forEach((s, i) => {
    if (!S.ripe(s)) return; const w = S.spotWorld(t, i), p = toScreen(w.x, F.heightAt(w.x, w.z) + 0.1, w.z); test(p.x, p.y, { type: 'spot', tree: t.id, i, w });
  });
  for (const p of game.pigs) { const q = toScreen(p.x, F.heightAt(p.x, p.z) + 0.35, p.z); test(q.x, q.y, { type: 'pig', id: p.id }, 40); }
  { const q = toScreen(F.CART.x, F.heightAt(F.CART.x, F.CART.z) + 1.1, F.CART.z); test(q.x, q.y, { type: 'cart' }, 60); }
  for (const s of world.signs) { const q = toScreen(s.x, s.y + 1.5, s.z); test(q.x, q.y, { type: 'land', key: s.key }, 50); }
  return best; // land is bought only by clicking its sign (a click on the grass must never spend coins)
}
function click(h) {
  startAudio();
  if (!h) return;
  if (h.type === 'golden') S.catchGolden(game);
  else if (h.type === 'spot') { if (!S.tapSpot(game, h.tree, h.i)) sfx.nope(); }
  else if (h.type === 'pig') S.pet(game, h.id);
  else if (h.type === 'cart') { if (!S.sell(game)) sfx.nope(); }
  else if (h.type === 'land') { if (!S.buyLand(game, h.key)) { sfx.nope(); ui.toast(tr('This plot costs <b>{c}</b> 🪙', { c: fmt(E.landCost(game)) })); } }
}
let mouse = { x: -1, y: -1 }, hovered = null, touchCard = 0;
setupControls(canvas, cam, {
  onHover: (x, y) => { mouse = { x, y }; },
  onOrbit: () => { turnTo = null; },
  // a tap: play it; on touch there's no hover, so show the pig card of what was tapped for a moment
  onTap: (x, y, type) => { const h = hover(x, y); click(h); if (type !== 'mouse') { mouse = { x, y }; touchCard = 2.5; } },
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; });
addEventListener('keyup', e => { keys[e.code] = false; });

// ---------- events from the sim ----------
function onEvent(ev) {
  const pigOf = id => game.pigs.find(p => p.id === id);
  switch (ev.type) {
    case 'tap': { const t = S.treeById(game, ev.tree), w = S.spotWorld(t, ev.spot); ents.wob.set(ev.tree + ':' + ev.spot, 1);
      fx.burst(fx.dirt, w.x, F.heightAt(w.x, w.z) + 0.05, w.z, 10); sfx.scratch(1 + ev.taps * 0.15); break; }
    case 'dug': { const t = S.treeById(game, ev.tree), w = S.spotWorld(t, ev.spot), y = F.heightAt(w.x, w.z);
      fx.burst(fx.dirt, w.x, y + 0.05, w.z, 18); fx.burst(fx.gold, w.x, y + 0.2, w.z, 8); sfx.pick();
      const p = toScreen(w.x, y + 0.3, w.z); ui.float(p.x, p.y, `+1 ${nameOf(E.TRUFFLES[ev.kind].name)}`, 'truffle'); break; }
    case 'found': { const p = pigOf(ev.pig); if (!p) break; const y = F.heightAt(p.x, p.z);
      fx.burst(fx.dirt, p.x, y + 0.05, p.z, 12); ents.mood(ev.pig, 'surprised', 0.5);
      if (Math.random() < 0.35) oink(p.kind, 'squeal', 0.35); break; }
    case 'eaten': { const p = pigOf(ev.pig); if (!p) break; const q = toScreen(p.x, F.heightAt(p.x, p.z) + 0.8, p.z);
      ui.float(q.x, q.y, tr('nom!'), 'nom'); oink(p.kind, 'grunt', 0.5); break; }
    case 'deliver': { const p = pigOf(ev.pig); if (p && Math.random() < 0.5) oink(p.kind, 'oink', 0.35); break; }
    case 'sold': { const y = F.heightAt(F.CART.x, F.CART.z); fx.burst(fx.gold, F.CART.x, y + 1.6, F.CART.z, 16 + Math.min(40, ev.n));
      const q = toScreen(F.CART.x, y + 2.2, F.CART.z); ui.float(q.x, q.y, `+${fmt(ev.coins)} 🪙`, 'coins'); ui.earned(ev.coins); sfx.coin(); break; }
    case 'petted': { const p = pigOf(ev.pig); if (!p) break; fx.burst(fx.hearts, p.x, F.heightAt(p.x, p.z) + 0.7, p.z, 6);
      ents.mood(ev.pig, 'happy', 1.5); oink(p.kind, 'happy', 0.6); break; }
    case 'pig': { const p = pigOf(ev.pig); sfx.buy(); setTimeout(() => oink(p.kind, 'happy', 0.6), 300); ui.toast(tr('<b>{name}</b> joined your farm! 🐷', { name: p.name })); break; }
    case 'planted': { const t = S.treeById(game, ev.tree); sfx.buy(); fx.burst(fx.dirt, t.x, F.heightAt(t.x, t.z) + 0.1, t.z, 20); break; }
    case 'grown': { const t = S.treeById(game, ev.tree), e = ents.trees.get(ev.tree); if (e) e.pop = 1;
      fx.burst(fx.gold, t.x, F.heightAt(t.x, t.z) + 3, t.z, 20); sfx.special(); break; }
    case 'land': { world.refresh(); sfx.chime(); fitAnim = 3; const k = ev.plot, b = F.biomeOf(k);
      if (Object.keys(game.plots).filter(p => F.biomeOf(p) === b).length === 1 && b !== 'meadow')
        ui.toast(tr('New land: <b>{biome}</b>! Now you can plant {trees} here', { biome: tr(F.BIOMES[b].name), trees: nameOf(Object.values(E.TREES).find(t => t.biome === b).name + 's') }));
      break; }
    case 'upgrade': sfx.buy(); break;
    case 'golden': sfx.special(); ui.toast('✨ ' + tr('A <b>golden truffle</b> popped up! Catch it before it sinks')); break;
    case 'caught': { const y = F.heightAt(ev.x, ev.z); fx.burst(fx.gold, ev.x, y + 0.4, ev.z, 50); sfx.chime();
      const q = toScreen(ev.x, y + 0.8, ev.z);
      if (ev.prize === 'coins') { ui.float(q.x, q.y, `+${fmt(ev.coins)} 🪙`, 'coins'); ui.toast('✨ ' + tr('Lucky find: <b>+{c}</b> 🪙', { c: fmt(ev.coins) })); }
      if (ev.prize === 'rush') ui.toast('✨ ' + tr('<b>Truffle rush!</b> Every truffle is ripe, and they ripen 4× faster for {s} s', { s: S.GOLDEN.rush }));
      if (ev.prize === 'party') { ui.toast('✨ ' + tr('<b>Pig party!</b> Every pig is happy for 30 s: faster, and no nibbling')); for (const p of game.pigs) { ents.mood(p.id, 'happy', 1.2); fx.burst(fx.hearts, p.x, F.heightAt(p.x, p.z) + 0.7, p.z, 3); } }
      break; }
    case 'goldenGone': break;
  }
}

// ---------- loop ----------
let fitRadius = 0, fitAnim = 0, t = 0, paused = false, timeScale = Number(params.get('speed') || 1), autoplay = null;
let wall = performance.now();
engine.runRenderLoop(() => {
  const now = performance.now(), gap = (now - wall) / 1000; wall = now;
  if (gap > 1.5 && !paused) { const r = catchUp(gap); if (r.land) world.refresh(); if (r.secs > 20) ui.toast(tr('While you were away your pigs made <b>{c}</b> 🪙', { c: fmt(r.coins) })); }
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.1); t += dt; scene.metadata.time = t; watchFps(engine.getDeltaTime() / 1000);
  if (!paused) {
    const n = Math.max(1, Math.round(timeScale));
    for (let k = 0; k < n; k++) S.step(game, dt);
    if (autoplay) autoplay(dt * n);
    for (const ev of S.takeEvents(game)) onEvent(ev);
  }
  // WASD pans the camera target over the farm
  const pan = 14 * dt * (cam.radius / 30), fwdX = -Math.cos(cam.alpha), fwdZ = -Math.sin(cam.alpha);
  const mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  if (mx || mz) { cam.target.x += (fwdX * mz - fwdZ * mx) * pan; cam.target.z += (fwdZ * mz + fwdX * mx) * pan; }
  { const ext = Math.max(...Object.keys(game.plots).map(k => { const c = F.plotCenter(k); return Math.max(Math.abs(c.x), Math.abs(c.z)); })) + F.PLOT / 2;
    /* portrait phones: back off so the width fits */ const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight), want = Math.max(19, ext * 2.3) / Math.min(1, aspect * 1.5); if (!fitRadius) cam.radius = want; if (fitRadius < want) { fitRadius = want; } if (cam.radius < fitRadius - 0.05 && fitAnim > 0) { cam.radius += (fitRadius - cam.radius) * Math.min(1, dt * 1.5); fitAnim -= dt; } }
  const lim = (F.GRID + 0.5) * F.PLOT; cam.target.x = Math.max(-lim, Math.min(lim, cam.target.x)); cam.target.z = Math.max(-lim, Math.min(lim, cam.target.z));
  ents.update(t, dt);
  if (touchCard > 0 && (touchCard -= dt) <= 0) mouse = { x: -1, y: -1 };
  if (menu.open && menuIdle) cam.alpha += dt * 0.04; // the title screen: the farm slowly turning behind the menu
  else if (turnTo != null) { const d = turnTo - cam.alpha; cam.alpha += d * Math.min(1, dt * 6); if (Math.abs(d) < 0.002) { cam.alpha = turnTo; turnTo = null; } }
  life.update(t, dt);
  hovered = mouse.x >= 0 ? hover(mouse.x, mouse.y) : null;
  canvas.style.cursor = hovered ? 'pointer' : 'default';
  { const pig = hovered?.type === 'pig' && game.pigs.find(p => p.id === hovered.id); ui.pigCard(pig, pig && toScreen(pig.x, F.heightAt(pig.x, pig.z) + 1.1, pig.z)); }
  ui.update(dt);
  landPulse = Math.max(0, landPulse - dt);
  { const can = game.coins >= E.landCost(game); ui.landTags(can || landPulse > 0 ? world.signs.map(sg => toScreen(sg.x, sg.y + 2.0, sg.z)) : [], E.landCost(game), can); }
  if (game.golden && Math.random() < 0.3) fx.burst(fx.gold, game.golden.x, F.heightAt(game.golden.x, game.golden.z) + 0.35, game.golden.z, 1);
  scene.render();
});
addEventListener('resize', () => engine.resize());

// ---------- debug API (bots and me) ----------
window.game = {
  get g() { return game; }, get quality() { return quality(); }, get pigSnd() { return pigSnd; }, get mixer() { return { bus: busGains(), music: music && music !== 'loading' ? +musicVol().toFixed(2) : music }; }, S, E, F, scene, cam, engine, ui, actions, toScreen, hover, click, save,
  reset() { wipe = true; localStorage.removeItem(S.SAVE_KEY); localStorage.removeItem(S.SAVE_KEY + ':at'); location.reload(); },
  give(c) { game.coins += c; },
  skip(secs) { S.advance(game, secs, 0.1); for (const ev of S.takeEvents(game)) if (ev.type === 'land') world.refresh(); },
  pause(v = true) { paused = v; },
  catchUp(secs) { const r = catchUp(secs); if (r.land) world.refresh(); return { secs: r.secs, coins: Math.round(r.coins) }; },
  speed(x) { timeScale = x; },
  // fast-forward with the autoplayer, independent of the render loop (works in a hidden pane)
  fast(seconds) { if (!autoplay) this.autoplay(); for (let k = 0; k < seconds * 10; k++) { S.step(game, 0.1); autoplay(0.1); for (const ev of S.takeEvents(game)) if (ev.type === 'land') world.refresh(); } return this.summary(); },
  summary() { return { min: +(game.time / 60).toFixed(1), coins: Math.round(game.coins), pigs: game.pigs.length, trees: game.trees.map(t => t.kind).join(','),
    plots: Object.keys(game.plots).length, stats: game.stats, levels: game.levels }; },
  // a scripted player (no AI) that uses the same click path as the mouse: digs by hand, sells, buys the cheapest useful thing
  autoplay(on = true) {
    let clickT = 0, sellT = 0;
    autoplay = !on ? null : (dt) => {
      if ((clickT -= dt) <= 0 && game.pigs.length < 6) { const s = this.spotsOnScreen().find(o => !o.claim); if (s) { click(hover(s.x, s.y)); clickT = 0.3; } }
      if (game.golden && game.golden.ttl < 8) S.catchGolden(game);
      if ((sellT -= dt) <= 0 && !E.level(game, 'seller')) { S.sell(game); sellT = 8; }
      const opts = [];
      if (game.pigs.length < E.PIG.max) opts.push([E.pigCost(game) * 0.9, () => S.buyPig(game)]);
      for (const kind of S.unlockedTrees(game)) if (S.plantable(game, kind).length) opts.push([E.treeCost(game, kind), () => S.plantTree(game, kind)]);
      const land = F.buyablePlots(game.plots); if (land.length) opts.push([E.landCost(game) * (S.plantable(game, 'oak').length ? 1.5 : 0.8), () => S.buyLand(game, land[0])]);
      for (const k of E.UPGRADE_ORDER) if (!E.maxed(game, k)) opts.push([E.upgradeCost(game, k) * 1.2, () => S.buyUpgrade(game, k)]);
      opts.sort((a, b) => a[0] - b[0]); if (opts[0] && game.coins >= opts[0][0]) opts[0][1]();
    };
  },
  // click the screen position of something, like a player would
  spotsOnScreen() { const o = []; for (const tr of game.trees) tr.spots.forEach((s, i) => { if (!S.ripe(s)) return; const w = S.spotWorld(tr, i), p = toScreen(w.x, F.heightAt(w.x, w.z) + 0.1, w.z); o.push({ tree: tr.id, i, x: Math.round(p.x), y: Math.round(p.y), claim: s.claim }); }); return o; },
  clickSpot() { for (const tr of game.trees) { const i = tr.spots.findIndex(S.ripe); if (i >= 0) { click({ type: 'spot', tree: tr.id, i }); return true; } } return false; },
  stats: async (ms = 2000) => { const f0 = scene.getFrameId(), t0 = performance.now(); await new Promise(r => setTimeout(r, ms));
    return { fps: +(1000 * (scene.getFrameId() - f0) / (performance.now() - t0)).toFixed(1), meshes: scene.getActiveMeshes().length }; },
};
