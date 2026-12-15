// Truffle Wood HUD: coin/basket chips, toast, upgrade shop. Engine-agnostic; expects the DOM from index.html
// (#coins, #basket, #toast, #shop, #shop-list, #start).
export function createHud({ G, S, save, sfx, onOpenShop }) {
  const $ = id => document.getElementById(id);
  let toastT = 0;
  const hud = () => { $('coins').textContent = G.coins; $('basket').textContent = `${G.basket.length} / ${S.stat(G, 'basket')}`; };
  const toast = msg => { $('toast').textContent = msg; $('toast').style.opacity = 1; toastT = 2.5; };
  const renderShop = () => {
    let last = '';
    $('shop-list').innerHTML = Object.entries(S.UPGRADES).map(([k, u]) => { const m = S.maxed(G, k), c = S.costOf(G, k), lk = S.locked?.(G, k);
      const head = u.group && u.group !== last ? `<h3 style="margin:12px 0 2px;font-size:15px;letter-spacing:.08em;text-transform:uppercase;opacity:.7">${(last = u.group)}</h3>` : '';
      const now = u.show ? u.show(u.value(S.level(G, k))) : '', next = u.show && !m ? ' → ' + u.show(u.value(S.level(G, k) + 1)) : '';
      return head + `<button data-k="${k}" ${m || lk || G.coins < c ? 'disabled' : ''}><b>${u.name}</b>${u.max > 1 ? ` <i>lvl ${S.level(G, k)}/${u.max}</i>` : ''}<span>${lk ? 'Needs ' + S.UPGRADES[u.need].name : u.desc}${now ? ` · ${now}${next}` : ''}</span><em>${m ? 'Owned' : c + ' coins'}</em></button>`; }).join('');
  };
  $('shop-list').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (S.buy(G, b.dataset.k)) { sfx.buy(); save(); renderShop(); hud(); } });
  const shopOpen = () => $('shop').style.display === 'block';
  const openShop = on => { $('shop').style.display = on ? 'block' : 'none'; if (on) { renderShop(); document.exitPointerLock(); onOpenShop?.(); } };
  const setPrompt = text => { if ($('prompt').textContent !== text) $('prompt').textContent = text; };
  const tick = dt => { if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0; };
  return { hud, toast, renderShop, openShop, shopOpen, setPrompt, tick, $ };
}
