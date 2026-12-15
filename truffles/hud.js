// Truffle Wood HUD: coin/basket chips, toast, upgrade shop. Engine-agnostic; expects the DOM from index.html
// (#coins, #basket, #toast, #shop, #shop-list, #start).
import '@fontsource-variable/fraunces/full.css'; import '@fontsource/fredoka/500.css'; import '@fontsource/fredoka/600.css'; import '@fontsource/nunito/600.css'; import '@fontsource/nunito/800.css';
import { ICONS } from './shop-icons.js';
// The one coin icon: HUD chip, shop prices, prompts and toasts all use it (owner: same icon everywhere).
const COIN_SVG = '<svg viewBox="0 0 34 32" width="26" height="24"><path d="M4 25.5v3a8 2.6 0 0 0 16 0v-3z" fill="#d1921f" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="12" cy="25.5" rx="8" ry="2.6" fill="#f6c443" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="12" cy="25.5" rx="5" ry="1.4" fill="none" stroke="#ffe590" stroke-width=".8"/><path d="M5.199999999999999 22v3a8 2.6 0 0 0 16 0v-3z" fill="#d1921f" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="13.2" cy="22" rx="8" ry="2.6" fill="#f6c443" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="13.2" cy="22" rx="5" ry="1.4" fill="none" stroke="#ffe590" stroke-width=".8"/><path d="M3.3000000000000007 18.5v3a8 2.6 0 0 0 16 0v-3z" fill="#d1921f" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="11.3" cy="18.5" rx="8" ry="2.6" fill="#f6c443" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="11.3" cy="18.5" rx="5" ry="1.4" fill="none" stroke="#ffe590" stroke-width=".8"/><path d="M4.6 15v3a8 2.6 0 0 0 16 0v-3z" fill="#d1921f" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="12.6" cy="15" rx="8" ry="2.6" fill="#f6c443" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="12.6" cy="15" rx="5" ry="1.4" fill="none" stroke="#ffe590" stroke-width=".8"/><path d="M3.9000000000000004 11.5v3a8 2.6 0 0 0 16 0v-3z" fill="#d1921f" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="11.9" cy="11.5" rx="8" ry="2.6" fill="#f6c443" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="11.9" cy="11.5" rx="5" ry="1.4" fill="none" stroke="#ffe590" stroke-width=".8"/><g transform="rotate(16 25 22)"><ellipse cx="25.6" cy="22" rx="5.6" ry="7" fill="#d1921f" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="24.8" cy="22" rx="5.6" ry="7" fill="#f6c443" stroke="#7a4a0c" stroke-width="1.1"/><ellipse cx="24.8" cy="22" rx="3.5" ry="4.6" fill="none" stroke="#ffe590" stroke-width="1"/></g></svg>';
const COIN_INLINE = COIN_SVG.replace('width="26" height="24"', 'class="coin-in" width="1.3em" height="1.2em"');
// "40 coins" / "40 🪙" -> "40 <coin>" (text is built by the game, never user input)
const withCoins = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/(\d+)\s*(?:🪙|coins?\b)/g, `$1&nbsp;${COIN_INLINE}`);
export function createHud({ G, S, save, sfx, onOpenShop }) {
  const $ = id => document.getElementById(id);
  let toastT = 0;
  // zone progress chip (owner): truffles dug out in this zone / total in this zone
  const zc = document.createElement('div'); zc.className = 'chip'; zc.id = 'zone-chip'; zc.title = 'Truffles found in this zone';
  zc.innerHTML = `<small class="chip-ic">${ICONS.sniffGlow}</small><span id="zone-name">Truffle Wood</span>&nbsp;<span id="zone-n">0 / 0</span><i class="zone-bar"><b id="zone-fill"></b></i>`;
  const zst = document.createElement('style'); zst.textContent = '#zone-chip{position:relative;padding-bottom:9px}#zone-chip .zone-bar{position:absolute;left:12px;right:12px;bottom:5px;height:4px;border-radius:2px;background:rgba(255,246,216,.18);overflow:hidden}#zone-fill{display:block;height:100%;width:0;border-radius:2px;background:linear-gradient(90deg,#f2b632,#ffe590);transition:width .4s}'; document.head.appendChild(zst);
  $('hud')?.appendChild(zc);
  const hud = () => { const Tz = window.__truffles?.T; if (Tz) $('zone-n').textContent = `${(G.picked || []).length} / ${Tz.length}`;
    $('coins').textContent = G.coins; $('basket').textContent = `${G.basket.length} / ${S.stat(G, 'basket')}`; };
  const toast = msg => { $('toast').innerHTML = withCoins(msg); $('toast').style.opacity = 1; toastT = 2.5; };
  // ---- shop: tabs → grouped rows with icons; hover shows a side panel with stats and a level chart
  const STAT = { hold: 'Hold to keep digging', strength: 'Taps per truffle', speed: 'Taps while holding', reach: 'Reach', scoop: 'Pick-up area', machete: 'Machete', sharp: 'Dig time', wide: 'Dig area', jump: 'Jump height', doubleJump: 'Double jump', sprint: 'Run speed', basket: 'Basket capacity', boots: 'Walk speed',
    vision: 'Sniff with F', sniffRadius: 'Sniff radius', sniffGlow: 'Glow time', sniffCooldown: 'Recharge time', luck: 'White truffle chance' };
  const good = (k, v) => (typeof v === 'boolean' ? +v : k === 'speed' || k === 'sniffCooldown' ? 1 / v : v); // bar height: higher = better
  const fmt = (u, v) => (u.show ? u.show(v) : v === true ? 'Yes' : v === false ? 'No' : v);
  const TABS = [{ id: 'player', name: 'You' }, { id: 'pigs', name: 'Pigs' }, { id: 'stall', name: 'Stall' }];
  let tab = 'player', focus = 'hold', pigFocus = null;
  const PIG_ICON = { radius: 'sniffRadius', digTime: 'speed', basketCap: 'basket', crates: 'Stall', walkSpeed: 'boots', fetchRadius: 'reach', multiDig: 'multiDig', handling: 'speed' };
  const PIG_STAT = { radius: 'Smell range', digTime: 'Time per truffle', basketCap: 'Basket & crate size', crates: 'Crates at once', walkSpeed: 'Walk speed', fetchRadius: 'Fetch range', multiDig: 'Truffles per dig', handling: 'Handling speed' };
  const hiredPigs = () => (window.__pigsState?.() || []).filter(p => p.id);
  const coin = COIN_INLINE;
  // segmented ring around an icon: one segment per level, filled as you buy
  const ring = (l, max, size) => { if (max <= 1) return ''; const r = size / 2 - 3, c = size / 2, gap = max > 10 ? 4 : 7, seg = 360 / max;
    const arc = (a0, a1) => { const p = a => [c + r * Math.sin(a * Math.PI / 180), c - r * Math.cos(a * Math.PI / 180)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
    return `<svg class="sc-ring" viewBox="0 0 ${size} ${size}">${Array.from({ length: max }, (_, i) => `<path d="${arc(i * seg + gap / 2, (i + 1) * seg - gap / 2)}" class="${i < l ? 'on' : i === l ? 'nx' : ''}"/>`).join('')}</svg>`; };
  if (!$('sc-style')) document.head.insertAdjacentHTML('beforeend', `<style id="sc-style">
body,button,#hud,#toast,#prompt,#help,#start,#shop{font-family:'Nunito',system-ui,sans-serif!important;font-weight:600}
#start h1{font-family:'Fraunces Variable',Georgia,serif!important;font-weight:800!important;font-variation-settings:'SOFT' 100,'WONK' 1,'opsz' 144;font-size:76px!important;letter-spacing:-.01em;color:#ffe6b8;text-shadow:0 3px 0 #7a3e1a,0 6px 18px #000a!important}
h2,h3,#shop b,#shop .sc-tab,#shop .sc-cost,#shop .sc-stat .v,.chip b,#coins,#basket{font-family:'Fredoka','Nunito',sans-serif!important;font-weight:600}
#shop.sc{width:min(880px,94vw);height:min(580px,88vh);padding:0;display:none;grid-template-rows:auto 1fr;overflow:hidden;background:linear-gradient(#5a2f18f2,#46230ff2)}
#shop.sc .sc-top{display:flex;align-items:center;gap:8px;padding:14px 18px 0;border-bottom:2px solid #e8b87855}
#shop.sc .sc-top h2{margin:0 14px 10px 0;font-size:24px}#shop.sc .sc-top .x{margin-left:auto;margin-bottom:10px;font-size:13px;opacity:.65}
#shop.sc .sc-tab{display:flex;align-items:center;gap:6px;padding:6px 14px 8px;border:2px solid transparent;border-bottom:none;border-radius:12px 12px 0 0;background:none;color:#fff8ec;font:inherit;font-size:16px;cursor:pointer;opacity:.7}
#shop.sc .sc-tab svg{width:26px;height:26px}#shop.sc .sc-tab.on{opacity:1;background:#8a5a3266;border-color:#e8b87877}
#shop.sc .sc-body{display:grid;grid-template-columns:1fr 290px;min-height:0}
#shop.sc .sc-list{overflow-y:auto;padding:6px 14px 14px}
#shop.sc .sc-group{display:flex;align-items:center;gap:8px;margin:12px 0 4px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;opacity:.75}#shop.sc .sc-group svg{width:22px;height:22px}
#shop.sc .sc-row{display:grid;grid-template-columns:50px 1fr auto;align-items:center;gap:12px;width:100%;margin:5px 0;padding:6px 12px 6px 6px;border-radius:14px;border:1px solid #e8b87844;background:#8a5a3255;color:#fff8ec;font:inherit;text-align:left;cursor:pointer;transition:background .12s,transform .12s}
#shop.sc .sc-row>span{grid-column:auto;grid-row:auto;font-size:inherit;opacity:1}#shop.sc .sc-row:hover,#shop.sc .sc-row.f{background:#a46c3c99;transform:translateX(2px)}
#shop.sc .sc-row .ic{width:50px;height:50px;border-radius:12px;background:#fff3dd22;display:grid;place-items:center}#shop.sc .sc-row .ic svg{width:42px;height:42px}
#shop.sc .sc-row b{font-size:16px;display:block}#shop.sc .sc-pips{display:flex;gap:3px;margin-top:4px}#shop.sc .sc-pips i{width:10px;height:6px;border-radius:3px;background:#fff3dd33}#shop.sc .sc-pips i.on{background:#ffcf5a}
#shop.sc .sc-cost{font-weight:bold;white-space:nowrap;display:flex;align-items:center;gap:5px}#shop.sc .sc-row.poor .sc-cost{color:#ff9d84}#shop.sc .sc-row.max .sc-cost{color:#9fe08a}
#shop.sc .sc-row.locked{opacity:.45}#shop.sc .sc-row.locked .ic{filter:grayscale(1)}
svg.coin-in{vertical-align:-0.28em;display:inline-block}
#shop.sc .sc-coin{display:inline-block;width:14px;height:14px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff2a8,#f2b632 60%,#b07816);border:1px solid #6a4410}
#shop.sc .sc-side{border-left:2px solid #e8b87833;padding:18px;background:#00000022;display:flex;flex-direction:column;gap:10px;overflow-y:auto}
#shop.sc .sc-side .big{width:96px;height:96px;margin:0 auto;border-radius:24px;background:#fff3dd22;display:grid;place-items:center}#shop.sc .sc-side .big svg{width:80px;height:80px}
#shop.sc .sc-side h3{margin:0;text-align:center;font-size:21px}#shop.sc .sc-side p{margin:0;font-size:14px;opacity:.85;text-align:center}
#shop.sc .sc-stat{background:#fff3dd14;border-radius:12px;padding:10px 12px}#shop.sc .sc-stat small{opacity:.7;font-size:12px;text-transform:uppercase;letter-spacing:.08em}
#shop.sc .sc-stat .v{font-size:22px;font-weight:bold;display:flex;align-items:center;gap:8px;flex-wrap:wrap}#shop.sc .sc-stat .v .to{color:#9fe08a}#shop.sc .sc-stat .v .ar{opacity:.6;font-size:16px}
#shop.sc .sc-chart{display:flex;align-items:flex-end;gap:3px;height:64px;padding:6px 4px 0;border-bottom:1px solid #fff3dd44}
#shop.sc .sc-chart i{flex:1;border-radius:3px 3px 0 0;background:#fff3dd2a;min-height:3px}#shop.sc .sc-chart i.on{background:#ffcf5a}#shop.sc .sc-chart i.nx{background:#9fe08a;animation:scp 1s ease-in-out infinite alternate}
@keyframes scp{from{opacity:.55}to{opacity:1}}
#shop.sc .sc-buy{margin-top:auto;padding:12px;border-radius:14px;border:2px solid #e8b878;background:#e8823a;color:#fff;font:inherit;font-size:18px;font-weight:bold;cursor:pointer;display:flex;justify-content:center;align-items:center;gap:8px}
#shop.sc .sc-buy:disabled{background:#8a5a32;opacity:.6;cursor:default}
#shop.sc .sc-soon{display:grid;place-items:center;text-align:center;height:100%;opacity:.85}#shop.sc .sc-soon svg{width:120px;height:120px}
#shop.sc .sc-bar{height:14px;border-radius:7px;background:#fff3dd22;overflow:hidden}#shop.sc .sc-bar i{display:block;height:100%;background:linear-gradient(90deg,#ffcf5a,#e8823a)}
#shop.sc .sc-strip{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px}
#shop.sc .sc-tile{display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 6px 9px;border-radius:16px;border:1px solid #e8b87844;background:#8a5a3255;color:#fff8ec;font:inherit;cursor:pointer;transition:background .12s,transform .12s;text-align:center}
#shop.sc .sc-tile:hover,#shop.sc .sc-tile.f{background:#a46c3c99;transform:translateY(-2px)}
#shop.sc .sc-tile .ic{width:56px;height:56px;border-radius:14px;background:#fff3dd1c;display:grid;place-items:center;color:#fff3dd}#shop.sc .sc-tile .ic svg{width:44px;height:44px}
#shop.sc .sc-tile b{font-size:14px;line-height:1.15;min-height:2.3em;display:flex;align-items:center}
#shop.sc .sc-tile .sc-pips{justify-content:center;flex-wrap:wrap;max-width:100px}#shop.sc .sc-tile .sc-pips i{width:7px;height:5px}
#shop.sc .sc-tile.poor .sc-cost{color:#ff9d84}#shop.sc .sc-tile.max .sc-cost{color:#9fe08a}#shop.sc .sc-tile.locked{opacity:.45}
#shop.sc .sc-side .big,#shop.sc .sc-group,#shop.sc .sc-tab{color:#fff3dd}
#shop.sc .sc-tile .ic,#shop.sc .sc-side .big{position:relative;border-radius:50%}#shop.sc .sc-tile .ic{width:64px;height:64px}#shop.sc .sc-side .big{width:112px;height:112px}
#shop.sc .sc-ring,#shop.sc .sc-tile .ic svg.sc-ring,#shop.sc .sc-side .big svg.sc-ring{position:absolute;left:-5px;top:-5px;width:calc(100% + 10px);height:calc(100% + 10px);overflow:visible}
#shop.sc .sc-ring path{fill:none;stroke:#fff3dd30;stroke-width:4.5;stroke-linecap:round}#shop.sc .sc-ring path.on{stroke:#ffcf5a}
#shop.sc .sc-tile:hover .sc-ring path.nx,#shop.sc .sc-tile.f .sc-ring path.nx,#shop.sc .sc-side .sc-ring path.nx{stroke:#9fe08a;animation:scp 1s ease-in-out infinite alternate}
#shop.sc .sc-tile.max .sc-ring path{stroke:#9fe08a}
</style>`);
  // HUD chips: icons instead of words (no translation needed)
  for (const [id, svg] of [['coins', COIN_SVG], ['basket', ICONS.Basket]]) { const small = $(id)?.parentElement?.querySelector('small'); if (small) { small.innerHTML = svg; small.className = 'chip-ic'; } }
  document.head.insertAdjacentHTML('beforeend', '<style>.chip{display:flex;align-items:center;gap:8px}.chip .chip-ic{display:grid;place-items:center;width:26px;height:24px;margin:0;opacity:1;color:#fff3dd}.chip .chip-ic svg{width:26px;height:24px}</style>');
  const shopEl = $('shop'); shopEl.classList.add('sc');
  shopEl.innerHTML = `<div class="sc-top"><h2>Upgrades</h2>${TABS.map(t => `<button class="sc-tab" data-tab="${t.id}">${ICONS[t.id === 'player' ? 'Hands' : t.id === 'pigs' ? 'Pigs' : 'Stall']}${t.name}</button>`).join('')}<span class="x">B / Esc to close</span></div><div class="sc-body"><div class="sc-list" id="shop-list"></div><div class="sc-side" id="sc-side"></div></div>`;
  const side = () => {
    const el = $('sc-side');
    if (tab === 'stall') { const i = S.stallTier(G), cur = S.STALL[i], nx = S.STALL[i + 1];
      el.innerHTML = `<div class="big">${ICONS.Stall}</div><h3>${cur.name}</h3><p>Your cart grows as you earn. Each step pays more for every truffle.</p>
      <div class="sc-stat"><small>Price bonus</small><div class="v">+${Math.round((cur.mult - 1) * 100)}%${nx ? `<span class="ar">→</span><span class="to">+${Math.round((nx.mult - 1) * 100)}%</span>` : ''}</div></div>
      <div class="sc-stat"><small>Lifetime earnings</small><div class="v">${G.stats.earned}${nx ? ` <span class="ar">/ ${nx.at}</span>` : ''} ${coin}</div>${nx ? `<div class="sc-bar"><i style="width:${Math.min(100, G.stats.earned / nx.at * 100)}%"></i></div>` : ''}</div>
      <div class="sc-stat"><small>Truffles sold</small><div class="v">${G.stats.sold}</div></div><div class="sc-stat"><small>White truffles found</small><div class="v">${G.stats.specials}</div></div>`; return; }
    if (tab === 'pigs') { const pf = pigFocus;
      if (!pf) { el.innerHTML = `<div class="big">${ICONS.Pigs}</div><h3>Truffle pigs</h3><p>Pink pigs dig truffles into the basket on their back; when it is full it becomes a crate. Black pigs carry crates to the cart and sell them.</p><div class="sc-stat"><small>Pigs hired</small><div class="v">${hiredPigs().length}</div></div>`; return; }
      const u = S.PIG_UPGRADES[pf.role][pf.k], l = S.pigLevel(G, pf.id, pf.k), m = l >= u.max, c = S.pigCost(G, pf.id, pf.role, pf.k);
      el.innerHTML = `<div class="big">${ICONS[PIG_ICON[pf.k]] || ''}${ring(l, u.max, 122)}</div><h3>${u.name}</h3><p>${u.desc}</p>
        <div class="sc-stat"><small>${PIG_STAT[pf.k]}</small><div class="v">${u.show(u.value(l))}${m ? '' : `<span class="ar">→</span><span class="to">${u.show(u.value(l + 1))}</span>`}</div></div>
        <button class="sc-buy" data-pk="${pf.id}|${pf.role}|${pf.k}" ${m || G.coins < c ? 'disabled' : ''}>${m ? 'Maxed' : `Buy · ${c} ${coin}`}</button>`; return; }
    const k = focus, u = S.UPGRADES[k], l = S.level(G, k), m = S.maxed(G, k), lk = S.locked?.(G, k), c = S.costOf(G, k);
    const vals = Array.from({ length: u.max + 1 }, (_, i) => good(k, u.value(i))), lo = Math.min(...vals), hi = Math.max(...vals);
    const bars = u.max > 1 ? `<div class="sc-chart">${vals.map((v, i) => `<i class="${i <= l ? 'on' : i === l + 1 ? 'nx' : ''}" style="height:${12 + 88 * (hi > lo ? (v - lo) / (hi - lo) : 1)}%"></i>`).join('')}</div>` : '';
    el.innerHTML = `<div class="big">${ICONS[k] || ''}${ring(l, u.max, 122)}</div><h3>${u.name}</h3><p>${u.desc}</p>
      <div class="sc-stat"><small>${STAT[k] || 'Effect'}</small><div class="v">${fmt(u, u.value(l))}${m ? '' : `<span class="ar">→</span><span class="to">${fmt(u, u.value(l + 1))}</span>`}</div></div>
      <button class="sc-buy" data-k="${k}" ${m || lk || G.coins < c ? 'disabled' : ''}>${m ? 'Maxed' : lk ? 'Needs ' + S.UPGRADES[u.need].name : `Buy · ${c} ${coin}`}</button>`;
  };
  const renderShop = () => {
    shopEl.querySelectorAll('.sc-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const list = $('shop-list');
    if (tab === 'pigs') { const ps = hiredPigs();
      list.innerHTML = !ps.length ? `<div class="sc-soon"><div>${ICONS.Pigs}<h3>No pigs yet</h3><p>Truffle pigs sleep somewhere in the forest. Pay one in truffles to hire it.</p></div></div>`
        : ps.map((p, i) => { const role = S.PIG_ROLE[p.kind], label = `${p.kind === 'pink' ? 'Pink pig' : 'Pot-bellied pig'} · ${role}`;
          return `<div class="sc-group">${ICONS.Pigs}${label}</div><div class="sc-strip">` + Object.entries(S.PIG_UPGRADES[role]).map(([k, u]) => { const l = S.pigLevel(G, p.id, k), m = l >= u.max, c = S.pigCost(G, p.id, role, k);
            const f = pigFocus && pigFocus.id === p.id && pigFocus.k === k;
            return `<button class="sc-tile ${f ? 'f' : ''} ${m ? 'max' : G.coins < c ? 'poor' : ''}" data-pk="${p.id}|${role}|${k}" data-label="${label}"><span class="ic">${ICONS[PIG_ICON[k]] || ''}${ring(l, u.max, 74)}</span><b>${u.name}</b><span class="sc-cost">${m ? 'Max' : `${c} ${coin}`}</span></button>`; }).join('') + '</div>'; }).join(''); }
    else if (tab === 'stall') list.innerHTML = S.STALL.map((s, i) => `<div class="sc-row ${i <= S.stallTier(G) ? 'max' : 'locked'}"><span class="ic">${ICONS.Stall}</span><span><b>${s.name}</b><span style="font-size:13px;opacity:.8">+${Math.round((s.mult - 1) * 100)}% per truffle</span></span><span class="sc-cost">${i <= S.stallTier(G) ? '✓' : s.at + ' earned'}</span></div>`).join('');
    else { const groups = {};
      for (const [k, u] of Object.entries(S.UPGRADES)) (groups[u.group] ||= []).push([k, u]);
      list.innerHTML = Object.entries(groups).map(([g, items]) => `<div class="sc-group">${ICONS[g] || ''}${g}</div><div class="sc-strip">` + items.map(([k, u]) => { const l = S.level(G, k), m = S.maxed(G, k), c = S.costOf(G, k), lk = S.locked?.(G, k);
        return `<button class="sc-tile ${k === focus ? 'f' : ''} ${m ? 'max' : lk ? 'locked' : G.coins < c ? 'poor' : ''}" data-k="${k}"><span class="ic">${ICONS[k] || ''}${ring(l, u.max, 74)}</span><b>${u.name}</b><span class="sc-cost">${m ? 'Max' : lk ? 'Locked' : `${c} ${coin}`}</span></button>`; }).join('') + '</div>').join(''); }
    side();
  };
  const tryBuy = k => { if (S.buy(G, k)) { sfx.buy(); save(); renderShop(); hud(); } else sfx.nope?.(); };
  shopEl.addEventListener('click', e => { const t = e.target.closest('.sc-tab'); if (t) { tab = t.dataset.tab; renderShop(); return; }
    const pb = e.target.closest('[data-pk]'); if (pb) { if (pb.disabled) return; const [id, role, k] = pb.dataset.pk.split('|'); pigFocus = { id, role, k, label: pb.dataset.label || pigFocus?.label || '' };
      if (S.buyPig(G, id, role, k)) { sfx.buy(); save(); renderShop(); hud(); window.__applyPigStats?.(); } else sfx.nope?.(); return; }
    const b = e.target.closest('.sc-tile[data-k],.sc-buy'); if (b && !b.disabled) { focus = b.dataset.k; tryBuy(b.dataset.k); } });
  shopEl.addEventListener('mouseover', e => { const pt = e.target.closest('.sc-tile[data-pk]'); if (pt) { const [id, role, k] = pt.dataset.pk.split('|'); if (!pigFocus || pigFocus.id !== id || pigFocus.k !== k) { pigFocus = { id, role, k, label: pt.dataset.label }; shopEl.querySelectorAll('.sc-tile').forEach(r => r.classList.toggle('f', r === pt)); side(); } return; }
    const b = e.target.closest('.sc-tile[data-k]'); if (b && b.dataset.k !== focus) { focus = b.dataset.k; shopEl.querySelectorAll('.sc-tile').forEach(r => r.classList.toggle('f', r === b)); side(); } });
  const shopOpen = () => $('shop').style.display === 'grid';
  const openShop = on => { $('shop').style.display = on ? 'grid' : 'none'; if (on) { renderShop(); document.exitPointerLock(); onOpenShop?.(); } else relock(); };
  // back to the game: grab the mouse again straight away (the closing key press counts as the user gesture)
  const relock = () => { const c = document.querySelector('canvas'); if (c && document.pointerLockElement !== c) { const r = c.requestPointerLock(); r?.catch?.(() => {}); } };
  let lastPrompt = null; const setPrompt = text => { if (lastPrompt !== text) { lastPrompt = text; $('prompt').innerHTML = withCoins(text); } };
  let zoneT = 0; const zoneTick = dt => { if ((zoneT -= dt) > 0) return; zoneT = 0.5; const Tz = window.__truffles?.T; if (Tz) { const n = (G.picked || []).length, t = `${n} / ${Tz.length}`; if ($('zone-n').textContent !== t) { $('zone-n').textContent = t; $('zone-fill').style.width = `${(100 * n / Math.max(1, Tz.length)).toFixed(1)}%`; } }
    const zn = window.__truffles?.zoneName?.(); if (zn && $('zone-name').textContent !== zn) $('zone-name').textContent = zn; }; // valley zone under the player (babylon.js: valley.zoneAt)
  const tick = dt => { zoneTick(dt); if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0; };
  return { hud, toast, renderShop, openShop, shopOpen, setPrompt, tick, $ };
}
