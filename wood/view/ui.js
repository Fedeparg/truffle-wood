// DOM interface: top bar (coins, rate, stock), the shop panel on the right, onboarding hints, toasts and floating numbers.
import * as E from '../core/economy.js';
import * as F from '../core/farm.js';
import * as S from '../core/sim.js';
import { t, nameOf, showUp } from './i18n.js';

export const fmtPrice = n => (n < 100 && n % 1 ? n.toFixed(1) : fmt(n));
export const fmt = n => {
  n = Math.floor(n);
  if (n < 10000) return n.toLocaleString('en-US');
  const u = ['', 'k', 'M', 'B', 'T']; let i = 0; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + u[i];
};
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const ICON = { coin: '🪙', pig: '🐷', oak: '🌳', poplar: '🌲', hazel: '🌰', black: '⚫', white: '⚪', burgundy: '🟤',
  trowel: '🧤', snout: '👃', trotters: '🐾', dig: '⛏️', basket: '🧺', muzzle: '😷', pet: '💗', spores: '🍄', compost: '🪱', grading: '⭐', seller: '🧑‍🌾', land: '🪧' };

export class UI {
  constructor(game, actions) {
    this.game = game; this.actions = actions; this.rows = new Map(); this.earn = []; this.since = game.time;
    const root = this.root = el('div', 'ui'); document.body.append(root);
    this.top = el('div', 'top');
    this.top.innerHTML = `<div class="chip coins"><span class="ic">${ICON.coin}</span><b id="coins">0</b><small id="rate"></small></div>
      <div class="chip stock" title="${t('Truffles waiting at the cart')}"><span class="ic">🧺</span><b id="stock">0</b><small id="stockv"></small></div>
      <button class="sell" id="sell">${t('Sell')}</button><div class="chip ribbons" id="ribbons" title="${t('Ribbons from the Truffle Fair')}"></div>`;
    root.append(this.top);
    this.top.querySelector('#sell').onclick = () => actions.sell();
    this.shop = el('div', 'shop'); root.append(this.shop);
    // on phones the shop is a bottom sheet: the grab bar folds it down so the farm gets the whole screen
    this.grab = el('button', 'grab', `<i></i><span>${t('Shop')}</span>`); this.shop.append(this.grab);
    this.grab.onclick = () => { this.shop.classList.toggle('min'); this.grab.querySelector('span').textContent = this.shop.classList.contains('min') ? t('Open shop') : t('Shop'); };
    this.hint = el('div', 'hint'); root.append(this.hint);
    this.toasts = el('div', 'toasts'); root.append(this.toasts);
    this.floats = el('div', 'floats'); root.append(this.floats);
    this.tip = el('div', 'tip'); root.append(this.tip);
    this.buildShop();
  }
  section(title) { const s = el('div', 'sec'); s.append(el('h3', '', t(title))); this.shop.append(s); return s; }
  row(parent, id, icon, onBuy) {
    const r = el('button', 'row');
    r.innerHTML = `<span class="ic">${icon}</span><span class="txt"><b class="name"></b><small class="sub"></small></span><span class="cost"></span>`;
    r.onclick = () => onBuy(); parent.append(r); this.rows.set(id, r); return r;
  }
  buildShop() {
    this.fairSec = this.section('Truffle Fair');
    this.row(this.fairSec, 'fair', '🎀', () => this.confirmFair());
    const farm = this.section('Farm');
    this.row(farm, 'pig', ICON.pig, () => this.actions.buyPig());
    for (const kind of Object.keys(E.TREES)) this.row(farm, 'tree-' + kind, ICON[kind], () => this.actions.plant(kind));
    this.row(farm, 'land', ICON.land, () => this.actions.landHint());
    const up = this.section('Upgrades');
    for (const k of E.UPGRADE_ORDER) this.row(up, 'up-' + k, ICON[k], () => this.actions.upgrade(k)).onmouseenter = e => this.showTip(k, e);
    this.shop.addEventListener('mouseleave', () => (this.tip.style.display = 'none'));
  }
  confirmFair() {
    const g = this.game, won = S.fairRibbons(g); if (!won) return;
    const m = el('div', 'modal'), pct = Math.round(E.FAIR.perRibbon * 100);
    m.innerHTML = `<div class="card"><h2>🎀 ${t('The Truffle Fair')}</h2>
      <p>${t("Take this season's truffles to the fair. The judges award you <b>{n} 🎀</b>.", { n: won })}</p>
      <p>${t("Every ribbon makes every truffle sell for <b>+{pct}%</b>, forever. You'll have <b>{n}</b> (+{total}%).", { pct, n: g.ribbons + won, total: (g.ribbons + won) * pct })}</p>
      <p class="warn">${t('Your farm starts a new season: coins, land, trees, pigs and upgrades go back to the start.')}</p>
      <div class="btns"><button class="no">${t('Not yet')}</button><button class="yes">${t('Go to the fair!')}</button></div></div>`;
    m.querySelector('.no').onclick = () => m.remove();
    m.querySelector('.yes').onclick = () => { m.remove(); this.actions.fair(); };
    this.root.append(m);
  }
  showTip(k, e) {
    const g = this.game, U = E.UPGRADES[k], l = E.level(g, k), now = showUp(k, U.value(l)), next = E.maxed(g, k) ? 'max' : showUp(k, U.value(l + 1));
    this.tip.innerHTML = `<b>${t(U.name)}</b> <small>${t('level {l}/{max}', { l, max: U.max })}</small><p>${t(U.desc)}</p><p class="delta">${now} → <b>${next}</b></p>`;
    const r = e.currentTarget.getBoundingClientRect();
    Object.assign(this.tip.style, { display: 'block', top: `${r.top}px`, right: `${innerWidth - r.left + 8}px` });
  }
  setRow(id, { name, sub, cost, can, hidden, done }) {
    const r = this.rows.get(id); if (!r) return;
    r.style.display = hidden ? 'none' : '';
    if (hidden) return;
    r.querySelector('.name').textContent = name; r.querySelector('.sub').textContent = sub;
    r.querySelector('.cost').innerHTML = done ? '✓' : `${ICON.coin} ${fmt(cost)}`;
    r.classList.toggle('can', !!can && !done); r.classList.toggle('done', !!done);
  }
  update(dt) {
    const g = this.game, $ = id => this.root.querySelector('#' + id);
    $('coins').textContent = fmt(g.coins);
    const rb = $('ribbons'); rb.style.display = g.ribbons ? '' : 'none'; rb.innerHTML = `<span class="ic">🎀</span><b>${g.ribbons}</b><small>+${Math.round(g.ribbons * E.FAIR.perRibbon * 100)}%</small>`;
    const now = g.time; this.earn = this.earn.filter(e => now - e.t < 60);
    const perMin = now < 30 ? 0 : this.earn.reduce((s, e) => s + e.v, 0) * (60 / Math.min(60, Math.max(30, now - this.since)));
    $('rate').textContent = perMin > 0 ? t('{v}/min', { v: fmt(perMin) }) : '';
    const n = S.stockCount(g), v = S.stockValue(g);
    $('stock').textContent = fmt(n); $('stockv').textContent = n ? t('worth {v}', { v: fmt(v) }) : '';
    const sell = $('sell'); sell.disabled = !n; sell.classList.toggle('hot', n > 0 && !E.level(g, 'seller'));
    sell.style.display = E.level(g, 'seller') ? 'none' : '';
    // shop rows
    const won = S.fairRibbons(g), need = E.FAIR.minEarned;
    this.fairSec.style.display = won || g.ribbons || g.season.earned > need * 0.3 ? '' : 'none';
    this.setRow('fair', { name: won ? t('Go to the fair: +{n} 🎀', { n: won }) : t('Truffle Fair'), can: won > 0, cost: 0,
      sub: won ? t('Each ribbon: +{p}% truffle prices, forever', { p: Math.round(E.FAIR.perRibbon * 100) }) : t('Earn {need} this season to enter ({have})', { need: fmt(need), have: fmt(g.season.earned) }) });
    this.rows.get('fair').querySelector('.cost').innerHTML = g.ribbons ? `${g.ribbons} 🎀` : '';
    const pc = E.pigCost(g);
    this.setRow('pig', { name: t('Truffle pig ({n})', { n: g.pigs.length }), sub: g.pigs.length ? t('Sniffs, digs, brings truffles back') : t('Finds and digs truffles for you'), cost: pc, can: g.coins >= pc, done: g.pigs.length >= E.PIG.max });
    for (const kind of Object.keys(E.TREES)) {
      const T = E.TREES[kind], unlocked = S.unlockedTrees(g).includes(kind), free = S.plantable(g, kind).length, c = E.treeCost(g, kind);
      const count = g.trees.filter(t => t.kind === kind).length;
      this.setRow('tree-' + kind, { hidden: !unlocked, name: t('Plant {tree} ({n})', { tree: nameOf(T.name), n: count }),
        sub: free ? t('{truffles} · {price} each', { truffles: t(E.TRUFFLES[T.truffle].name + 's'), price: fmtPrice(E.priceOf(g, T.truffle)) })
          : t('No room: buy more {biome} land', { biome: t(F.BIOMES[T.biome].name) }), cost: c, can: free && g.coins >= c });
    }
    const lc = E.landCost(g), buyable = F.buyablePlots(g.plots).length;
    this.setRow('land', { name: t('More land'), sub: buyable ? t('Click a sign on the map') : t('All land is yours'), cost: lc, can: buyable && g.coins >= lc, done: !buyable });
    for (const k of E.UPGRADE_ORDER) {
      const U = E.UPGRADES[k], l = E.level(g, k), c = E.upgradeCost(g, k), max = E.maxed(g, k);
      const show = (k === 'trowel') || g.pigs.length > 0 || g.stats.earned > 60;
      this.setRow('up-' + k, { hidden: !show || (k === 'seller' && g.stats.earned < 100), name: `${t(U.name)}${l ? ' ' + roman(l) : ''}`,
        sub: max ? showUp(k, U.value(l)) : `${showUp(k, U.value(l))} → ${showUp(k, U.value(l + 1))}`, cost: c, can: g.coins >= c, done: max });
    }
    this.updateHint();
    const rush = g.rushT > 0, party = g.partyT > 0;
    this.buff ||= Object.assign(el('div', 'buff'), {}); if (!this.buff.parentNode) this.top.append(this.buff);
    this.buff.innerHTML = rush ? `🍄 ${t('Truffle rush')} ${Math.ceil(g.rushT)}s` : party ? `💗 ${t('Pig party')} ${Math.ceil(g.partyT)}s` : ''; this.buff.style.display = rush || party ? '' : 'none';
  }
  updateHint() {
    const g = this.game, s = g.stats;
    let h = '';
    if (s.byHand === 0) h = t('Click a <b>truffle</b> poking out under the oak to dig it up');
    else if (s.sold === 0) h = t('Click the <b>cart</b> (or Sell) to sell your truffles');
    else if (!g.pigs.length) h = t('Save up <b>{c}</b> coins for your first <b>truffle pig</b>', { c: fmt(E.pigCost(g)) });
    else if (s.petted === 0 && g.time > 0) h = t('Click a pig to <b>pet</b> it: a happy pig trots faster and never eats a truffle');
    else if (Object.keys(g.plots).length === 1 && g.trees.length >= 2) h = t('Buy <b>land</b>: click a sign on the edge of your farm');
    this.hint.innerHTML = h; this.hint.style.opacity = h ? 1 : 0;
  }
  earned(v) { this.earn.push({ t: this.game.time, v }); }
  toast(html) {
    // long enough to read: ~7 s, plus time for long text; tap to dismiss; at most 4 on screen (the oldest goes first)
    const t = el('div', 'toast', html); this.toasts.append(t);
    while (this.toasts.children.length > 4) this.toasts.firstChild.remove();
    const life = 6000 + Math.min(6000, t.textContent.length * 45), bye = () => { t.classList.add('out'); setTimeout(() => t.remove(), 500); };
    let timer = setTimeout(bye, life);
    t.onpointerdown = e => { e.stopPropagation(); clearTimeout(timer); bye(); };
    t.onpointerenter = () => clearTimeout(timer); t.onpointerleave = () => { clearTimeout(timer); timer = setTimeout(bye, 2500); };
  }
  // floating text at a screen position (projected by the caller)
  float(x, y, html, cls = '') {
    const f = el('div', 'float ' + cls, html); f.style.left = x + 'px'; f.style.top = y + 'px'; this.floats.append(f);
    setTimeout(() => f.remove(), 1400);
  }
  // price tags over the land-for-sale signs: list of { x, y, key } in screen px, and whether you can afford it
  landTags(list, cost, can) {
    this.tags ||= [];
    list.forEach((p, i) => {
      const e = this.tags[i] || (this.tags[i] = Object.assign(el('div', 'tag'), { onclick: null }));
      if (!e.parentNode) this.root.append(e);
      e.style.display = p.behind ? 'none' : ''; e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
      e.innerHTML = `🪙 ${fmt(cost)}`; e.classList.toggle('can', can); e.classList.toggle('pulse', !can);
    });
    for (let i = list.length; i < this.tags.length; i++) this.tags[i].style.display = 'none';
  }
  // a little card over the hovered pig: name and what it's up to
  pigCard(pig, p) {
    this.card ||= Object.assign(el('div', 'pigcard'), {}); if (!this.card.parentNode) this.root.append(this.card);
    if (!pig) { this.card.style.display = 'none'; return; }
    const doing = t({ wander: pig.carry.length ? 'looking for more' : 'sniffing around', go: 'smells a truffle!', dig: 'digging…', munch: 'eating one 😋', return: 'carrying truffles to the cart' }[pig.state]);
    this.card.innerHTML = `<b>${pig.name}</b> ${pig.kind === 'potbelly' ? `<small>${t('potbelly')}</small>` : ''}<br>${doing}${pig.carry.length ? ` · 🧺 ${pig.carry.length}` : ''}${pig.happy > 0 ? `<br>💗 ${t('happy')}` : `<br><small>${t('click to pet')}</small>`}`;
    Object.assign(this.card.style, { display: 'block', left: p.x + 'px', top: p.y + 'px' });
  }
  flash(id) { const r = this.rows.get(id); if (r) { r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); } }
}
const roman = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || n;
