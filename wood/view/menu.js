// Main menu (DESIGN §33): title over the live farm, Continue / New farm, Settings (music, sounds), save code export/import.
// Opens at boot and with Esc or the ☰ button. Pure DOM; the farm keeps running behind it (it's an idle game).
import { t, LANGS, lang, setLang } from './i18n.js';
import logo from '../favicon.svg';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

const SETTINGS_KEY = 'truffle-v2:settings';
export function loadSettings() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch { /* defaults */ }
  if (s.music == null) s.music = localStorage.getItem('truffle-v2:music') === '0' ? 0 : 0.7; // the old M toggle
  if (s.sfx == null) s.sfx = 0.9;
  if (s.pigs == null) s.pigs = 0.9;
  if (s.master == null) s.master = 1;
  if (s.mute == null) s.mute = false;
  if (s.life == null) s.life = true;
  if (!['auto', 'high', 'low'].includes(s.gfx)) s.gfx = 'auto';
  return s;
}
export const saveSettings = s => localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));

// save codes: the save JSON, base64 (unicode-safe), with a prefix so a random paste is rejected early
export const encodeSave = json => 'TPIG1:' + btoa(unescape(encodeURIComponent(json)));
export function decodeSave(code) {
  code = (code || '').trim().replace(/\s+/g, '');
  if (!code.startsWith('TPIG1:')) return null;
  try { return decodeURIComponent(escape(atob(code.slice(6)))); } catch { return null; }
}

export class Menu {
  // opts: { hasFarm, settings, onPlay, onNew, onSettings(settings), exportCode(), importCode(code) -> true|false, savedAgo() }
  constructor(root, opts) {
    this.o = opts; this.open = false;
    this.el = el('div', 'menu');
    root.append(this.el);
    this.btn = el('button', 'menubtn', '☰'); this.btn.title = t('Menu (Esc)'); this.btn.onclick = () => this.show();
    root.append(this.btn);
    // quick mute, always on screen next to the menu button
    this.mute = el('button', 'mutebtn'); this.mute.title = t('Sound on/off');
    const paintMute = () => (this.mute.textContent = opts.settings.mute ? '🔇' : '🔊'); paintMute();
    this.mute.onclick = () => { opts.settings.mute = !opts.settings.mute; saveSettings(opts.settings); paintMute(); opts.onSettings(opts.settings); };
    this.paintMute = paintMute; root.append(this.mute);
    addEventListener('keydown', e => { if (e.code !== 'Escape') return; if (this.open) { this.hide(); this.o.onPlay(); } else this.show(); });
  }
  show(page = 'main') {
    this.open = true; this.paintMute(); this.el.classList.add('on'); this.el.parentNode.classList.add('menuopen'); this.btn.style.display = 'none';
    const o = this.o, s = o.settings, started = o.hasFarm();
    const langs = Object.entries(LANGS).map(([k, n]) => `<option value="${k}" ${k === lang() ? 'selected' : ''}>${n}</option>`).join('');
    const pages = {
      main: `<div class="title"><img class="pig" src="${logo}" alt=""><h1>Truffle Pigs</h1><p>${t('a little farm of truffle-sniffing pigs')}</p></div>
        <div class="col">
          <button class="big yes" data-a="play">${started ? t('Continue') : t('Start farming')}</button>
          ${started ? `<button data-a="new">${t('New farm')}</button>` : ''}
          <button data-a="settings">${t('Settings')}</button>
          <button data-a="save">${t('Save & load')}</button>
        </div>
        <p class="foot">${started ? t('Your farm saves itself in this browser ({ago}).', { ago: o.savedAgo() }) : t('Your farm saves itself in this browser.')}</p>`,
      settings: `<h2>${t('Settings')}</h2>
        <label>🌐 ${t('Language')} <select data-lang>${langs}</select></label>
        <label>🖥️ ${t('Graphics')} <select data-gfx>${[['auto', 'Auto'], ['high', 'High'], ['low', 'Low (faster)']].map(([k, n]) => `<option value="${k}" ${k === s.gfx ? 'selected' : ''}>${t(n)}</option>`).join('')}</select></label>
        <label class="check"><input type="checkbox" data-s="mute" ${s.mute ? 'checked' : ''}> 🔇 ${t('Mute everything')}</label>
        <label>🔊 ${t('Volume')} <input type="range" min="0" max="1" step="0.05" data-s="master" value="${s.master}"></label>
        <label>🎵 ${t('Music')} <input type="range" min="0" max="1" step="0.05" data-s="music" value="${s.music}"></label>
        <label>🐷 ${t('Pigs')} <input type="range" min="0" max="1" step="0.05" data-s="pigs" value="${s.pigs}"></label>
        <label>✨ ${t('Effects')} <input type="range" min="0" max="1" step="0.05" data-s="sfx" value="${s.sfx}"></label>
        <p class="foot">${t('Tip: <b>M</b> turns the music on and off.')}</p>
        <label class="check"><input type="checkbox" data-s="life" ${s.life ? 'checked' : ''}> 🦋 ${t('Butterflies, leaves and clouds')}</label>
        <p class="foot">${t('<b>Camera</b> · drag to move · wheel or pinch to zoom · turn with right-drag or Shift+drag, Q/E, two fingers or the ⟲ ⟳ buttons.')}<br>
          ${t('Click or tap truffles to dig, the cart to sell, a pig to pet it.')}</p>
        <div class="col"><button class="yes" data-a="main">${t('Back')}</button></div>`,
      save: `<h2>${t('Save & load')}</h2>
        <p>${t('Your farm saves itself every few seconds in this browser ({ago}). To move it to another device or keep a backup, copy this <b>save code</b>:', { ago: o.savedAgo() })}</p>
        <textarea readonly class="code">${o.exportCode()}</textarea>
        <div class="row2"><button data-a="copy">${t('Copy code')}</button></div>
        <p>${t('Load a farm from a code (it replaces this one):')}</p>
        <textarea class="paste" placeholder="${t('Paste a save code here')}"></textarea>
        <p class="msg"></p>
        <div class="row2"><button data-a="main">${t('Back')}</button><button class="yes" data-a="load">${t('Load farm')}</button></div>`,
      new: `<h2>${t('Start a new farm?')}</h2>
        <p class="warn">${t('Your current farm (coins, pigs, land and ribbons) will be gone. Copy its save code first if you might want it back.')}</p>
        <div class="row2"><button data-a="main">${t('Keep my farm')}</button><button class="yes danger" data-a="reallyNew">${t('Start over')}</button></div>`,
    };
    this.el.innerHTML = `<div class="panel ${page}">${pages[page]}</div>`;
    const $ = q => this.el.querySelector(q);
    this.el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'play') { this.hide(); o.onPlay(); }
      else if (a === 'copy') { const ta = $('.code'); ta.select(); navigator.clipboard?.writeText(ta.value).catch(() => document.execCommand('copy')); b.textContent = t('Copied ✓'); }
      else if (a === 'load') { const ok = o.importCode($('.paste').value); $('.msg').textContent = ok ? t('Loaded! Starting your farm…') : t("That code doesn't look right. Paste the whole thing, starting with TPIG1:"); $('.msg').className = 'msg ' + (ok ? 'ok' : 'bad'); }
      else if (a === 'reallyNew') o.onNew();
      else this.show(a);
    });
    const sel = this.el.querySelector('[data-lang]'); if (sel) sel.onchange = () => { setLang(sel.value); o.onLang(); };
    const gfx = this.el.querySelector('[data-gfx]'); if (gfx) gfx.onchange = () => { s.gfx = gfx.value; saveSettings(s); o.onSettings(s); };
    this.el.querySelectorAll('[data-s]').forEach(i => i.oninput = () => { s[i.dataset.s] = i.type === 'checkbox' ? i.checked : +i.value; saveSettings(s); o.onSettings(s); });
  }
  hide() { this.paintMute(); this.open = false; this.el.classList.remove('on'); this.el.parentNode.classList.remove('menuopen'); this.btn.style.display = ''; }
}
