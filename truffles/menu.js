// Main menu, save-slot screen, credits and pause panel (DESIGN §26). DOM only; the game passes callbacks and a slot lister.
// Screens: 'main' (Continue / New game / Load / Settings / Credits), 'slots' (mode 'load' or 'new'), 'credits'; plus the pause panel.
import { fmtTime, SLOTS } from './saves.js';

const CSS = `
#menu{position:fixed;inset:0;z-index:8;display:none;color:#fff8ec;font-family:'Fredoka','Nunito',Georgia,sans-serif;
  background:linear-gradient(90deg,rgba(30,14,6,.78) 0,rgba(30,14,6,.45) 38%,rgba(30,14,6,0) 70%)}
#menu .col{position:absolute;left:7vw;top:50%;transform:translateY(-50%);width:min(380px,80vw)}
#menu h1{font-family:'Fraunces Variable',Georgia,serif;font-weight:800;font-variation-settings:'SOFT' 100,'WONK' 1,'opsz' 144;color:#ffe6b8;font-size:72px;margin:0;line-height:1;text-shadow:0 4px 14px #000b;letter-spacing:.5px}
#menu .tag{margin:6px 0 26px;opacity:.85;font-size:17px;text-shadow:0 1px 4px #000c}
#menu button{display:block;width:100%;margin:8px 0;padding:12px 18px;border-radius:14px;border:1px solid #e8b87899;background:rgba(138,90,50,.88);
  color:#fff8ec;font:inherit;font-size:20px;text-align:left;cursor:pointer;box-shadow:0 4px 14px #0006}
#menu button:hover{background:#a46c3c}#menu button.main{background:#d9a35a;color:#3a1e0e;font-weight:600}#menu button.main:hover{background:#e8b878}
#menu button small{display:block;font-size:13px;opacity:.75;font-weight:400}
#menu .panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(760px,92vw);max-height:90vh;overflow:auto;background:rgba(70,38,20,.94);
  border:2px solid #e8b878;border-radius:18px;padding:18px 22px;box-shadow:0 10px 40px #0009}
#menu .panel h2{margin:0 0 12px;font-size:28px}
#menu .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
#menu .card{border:1px solid #e8b87888;border-radius:14px;padding:12px;background:#8a5a3255;display:flex;flex-direction:column;gap:4px;min-height:190px}
#menu .card.cur{border-color:#ffd27a;box-shadow:0 0 0 2px #ffd27a55}
#menu .card b{font-size:20px}#menu .card .st{font-size:14px;opacity:.85}#menu .card .empty{opacity:.6;font-style:italic;flex:1}
#menu .card button{font-size:15px;padding:7px 10px;margin:3px 0;text-align:center}
#menu .card .row{display:flex;gap:6px}#menu .card .row button{flex:1}
#menu .card input{font:inherit;font-size:16px;padding:6px 8px;border-radius:8px;border:1px solid #e8b878;background:#fff8ec;color:#3a1e0e}
#menu .err{color:#ffb4a0;font-size:13px}
#menu .back{width:auto;display:inline-block;margin-top:14px}
#menu .credits p{margin:6px 0;font-size:15px;line-height:1.4}#menu .credits a{color:#ffd27a}
#pause{position:fixed;inset:0;z-index:7;display:none;align-items:center;justify-content:center;background:rgba(30,14,6,.45);font-family:'Fredoka','Nunito',Georgia,sans-serif;color:#fff8ec}
#pause .box{width:min(340px,86vw);background:rgba(70,38,20,.94);border:2px solid #e8b878;border-radius:18px;padding:18px 20px;box-shadow:0 10px 40px #0009;text-align:center}
#pause h2{margin:0 0 6px;font-size:30px}#pause p{margin:0 0 12px;opacity:.8;font-size:14px}
#pause button{display:block;width:100%;margin:8px 0;padding:11px;border-radius:12px;border:1px solid #e8b87899;background:#8a5a32;color:#fff8ec;font:inherit;font-size:18px;cursor:pointer}
#pause button:hover{background:#a46c3c}#pause button.main{background:#d9a35a;color:#3a1e0e;font-weight:600}
body.in-menu #hud,body.in-menu #cross,body.in-menu #prompt,body.in-menu #help,body.in-menu #fps,body.in-menu #gear,body.in-menu .chip{visibility:hidden}
`;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ago = ms => { if (!ms) return ''; const s = (Date.now() - ms) / 1000; if (s < 90) return 'just now'; if (s < 3600) return `${Math.round(s / 60)} min ago`; if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(ms).toLocaleDateString(); };

// cb: { slots(): [{ n, s: summary|null }], current(): n|null (slot of the running game, if saved), onContinue(), onNew(n, name), onLoad(n),
//       onSettings(), onExport(n), onImport(n, file) -> Promise<error|null>, onDelete(n), onResume(), onQuit() }
export function createMenu(cb) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'menu'; document.body.appendChild(root);
  const pause = document.createElement('div'); pause.id = 'pause'; document.body.appendChild(pause);
  let screen = null, mode = 'load', confirm = null, naming = null, err = {};
  const on = (sel, fn) => root.querySelectorAll(sel).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); fn(b, e); }));
  function render() {
    if (screen === 'main') {
      const list = cb.slots(), cur = list.find(x => x.n === cb.current() && x.s), any = list.some(x => x.s);
      root.innerHTML = `<div class="col"><h1>Truffle Wood</h1><div class="tag">Sniff, dig, sell. A cozy truffle hunt.</div>
        ${cur ? `<button class="main" data-a="continue">Continue<small>${esc(cur.s.name)} · ${cur.s.coins} coins · ${fmtTime(cur.s.playTime)}</small></button>` : ''}
        <button class="${cur ? '' : 'main'}" data-a="new">New game</button>
        ${any ? '<button data-a="load">Load</button>' : ''}
        <button data-a="settings">Settings</button><button data-a="credits">Credits</button></div>`;
      on('[data-a=continue]', () => cb.onContinue()); on('[data-a=new]', () => show('slots', 'new')); on('[data-a=load]', () => show('slots', 'load'));
      on('[data-a=settings]', () => cb.onSettings()); on('[data-a=credits]', () => show('credits'));
    } else if (screen === 'slots') {
      const list = cb.slots(), cur = cb.current();
      root.innerHTML = `<div class="panel"><h2>${mode === 'new' ? 'New game: pick a slot' : 'Saved games'}</h2><div class="cards">${list.map(({ n, s }) => {
        let body;
        if (naming === n) body = `<div class="st">Your name</div><input maxlength="24" value="${esc(s?.name || '')}" placeholder="Player ${n}" data-name="${n}"><div class="row"><button data-a="start" data-n="${n}">Start</button><button data-a="cancel">Cancel</button></div>`;
        else if (confirm?.n === n) body = `<div class="st">${confirm.what === 'delete' ? `Delete <b>${esc(s.name)}</b>? This can't be undone.` : `Start over in this slot? <b>${esc(s.name)}</b> will be lost.`}</div>
          <div class="row"><button data-a="yes" data-n="${n}">Yes</button><button data-a="cancel">No</button></div>`;
        else if (!s) body = `<div class="empty">Empty</div>${mode === 'new' ? `<button data-a="pick" data-n="${n}">New game here</button>` : ''}<button data-a="import" data-n="${n}">Import…</button>`;
        else body = `<b>${esc(s.name)}</b><div class="st">${s.coins} coins · Zone ${s.zone}</div><div class="st">Played ${fmtTime(s.playTime)}</div><div class="st">${ago(s.lastPlayed)}</div>
          ${mode === 'new' ? `<button data-a="pick" data-n="${n}">Start over here</button>` : `<button data-a="play" data-n="${n}">${n === cur ? 'Continue' : 'Play'}</button>`}
          <div class="row"><button data-a="export" data-n="${n}">Export</button><button data-a="import" data-n="${n}">Import</button><button data-a="del" data-n="${n}">Delete</button></div>`;
        return `<div class="card ${n === cur && s ? 'cur' : ''}" data-card="${n}"><div class="st">Slot ${n}</div>${body}${err[n] ? `<div class="err">${esc(err[n])}</div>` : ''}</div>`; }).join('')}</div>
        <button class="back" data-a="back">Back</button><input type="file" accept=".json,application/json" hidden></div>`;
      const file = root.querySelector('input[type=file]'); let importTo = 0;
      file.addEventListener('change', async () => { const f = file.files[0]; file.value = ''; if (!f) return; err[importTo] = await cb.onImport(importTo, f) || ''; render(); });
      on('[data-a=back]', () => show('main')); on('[data-a=cancel]', () => { confirm = null; naming = null; render(); });
      on('[data-a=play]', b => cb.onLoad(+b.dataset.n)); on('[data-a=export]', b => cb.onExport(+b.dataset.n));
      on('[data-a=import]', b => { importTo = +b.dataset.n; err[importTo] = ''; file.click(); });
      on('[data-a=del]', b => { confirm = { n: +b.dataset.n, what: 'delete' }; err[confirm.n] = ''; render(); });
      on('[data-a=pick]', b => { const n = +b.dataset.n; if (list.find(x => x.n === n).s) confirm = { n, what: 'over' }; else naming = n; render(); });
      on('[data-a=yes]', b => { const n = +b.dataset.n, what = confirm.what; confirm = null; if (what === 'delete') { cb.onDelete(n); } else naming = n; render(); });
      on('[data-a=start]', b => { const n = +b.dataset.n, v = root.querySelector(`[data-name="${n}"]`).value.trim() || `Player ${n}`; naming = null; cb.onNew(n, v); });
      const inp = root.querySelector('input[data-name]'); if (inp) { inp.focus(); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') root.querySelector('[data-a=start]').click(); }); }
    } else if (screen === 'credits') {
      root.innerHTML = `<div class="panel credits"><h2>Credits</h2>
        <p>Made with <b>Babylon.js</b> and <b>three.js</b> (geometry), trees by <b>ez-tree</b> (Dan Greenheck, MIT).</p>
        <p>Music and ambience: generated live with <b>Tone.js</b> (MIT). Sound effects synthesized in the browser.</p>
        <p>Pig sounds: CC0 recordings by <b>felix.blume</b> and <b>Foleyhaven</b> (freesound.org), see sfx/pig/CREDITS.md.</p>
        <p>Fonts: <b>Fraunces</b>, <b>Fredoka</b> and <b>Nunito</b> (SIL Open Font License).</p>
        <button class="back" data-a="back">Back</button></div>`;
      on('[data-a=back]', () => show('main'));
    }
  }
  function show(s, m) { screen = s; if (m) mode = m; confirm = null; naming = null; err = {}; root.style.display = 'block'; document.body.classList.add('in-menu'); hidePause(); render(); }
  function hide() { screen = null; root.style.display = 'none'; root.innerHTML = ''; document.body.classList.remove('in-menu'); }
  function showPause(title = 'Paused', sub = '') {
    pause.innerHTML = `<div class="box"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}<button class="main" data-a="resume">${title === 'Paused' ? 'Resume' : 'Play'}</button>
      <button data-a="settings">Settings</button><button data-a="quit">Save &amp; quit to menu</button></div>`;
    pause.style.display = 'flex';
    pause.querySelector('[data-a=resume]').onclick = e => { e.stopPropagation(); cb.onResume(); };
    pause.querySelector('[data-a=settings]').onclick = e => { e.stopPropagation(); cb.onSettings(); };
    pause.querySelector('[data-a=quit]').onclick = e => { e.stopPropagation(); cb.onQuit(); };
    pause.onclick = e => { if (e.target === pause) cb.onResume(); }; // a click outside the box resumes too
  }
  function hidePause() { pause.style.display = 'none'; }
  return { show, hide, isOpen: () => screen != null, screen: () => screen, showPause, hidePause, pauseOpen: () => pause.style.display === 'flex', render };
}
