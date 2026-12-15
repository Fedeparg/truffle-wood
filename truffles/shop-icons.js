// Truffle Wood shop icons: small hand-drawn SVGs, warm flat colours with a soft dark outline.
const O = 'stroke="#3a2214" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
const svg = body => `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const SKIN = '#f6c9a0', SKIN_D = '#e0a37a', TRUF = '#6a4432', TRUF_L = '#a87a55';
const truffle = (x, y, r = 6, c = TRUF) => `<g transform="translate(${x} ${y})"><path d="M${-r} 0c0-${r * 0.9} ${r * 0.5}-${r * 1.1} ${r}-${r * 1.05}s${r} ${r * 0.2} ${r} ${r * 1.05}-${r * 0.45} ${r}-${r} ${r}-${r}-${r * 0.2}-${r}-${r}z" fill="${c}" ${O}/><circle cx="${-r * 0.3}" cy="${-r * 0.3}" r="${r * 0.15}" fill="${TRUF_L}"/><circle cx="${r * 0.35}" cy="${r * 0.1}" r="${r * 0.12}" fill="${TRUF_L}"/><circle cx="${-r * 0.05}" cy="${r * 0.45}" r="${r * 0.1}" fill="${TRUF_L}"/></g>`;
const hand = `<path d="M14 40c-3-4-5-9-5-14 0-2 2-3 3.5-2l3 4V10c0-2 3-2 3 0v12V7c0-2 3-2 3 0v15V8c0-2 3-2 3 0v14V11c0-2 3-2 3 0v17c0 6-2 9-4 12z" fill="${SKIN}" ${O}/><path d="M18 34c2 1.5 6 1.5 8 0" fill="none" stroke="${SKIN_D}" stroke-width="2" stroke-linecap="round"/>`;
const nose = (x = 24, y = 24, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="11" ry="8.5" fill="#f4a3b4" ${O}/><ellipse cx="-4" cy="0.5" rx="2.2" ry="3.2" fill="#7a3446"/><ellipse cx="4" cy="0.5" rx="2.2" ry="3.2" fill="#7a3446"/><ellipse cx="-5" cy="-4.5" rx="3" ry="1.3" fill="#fff" opacity=".55"/></g>`;
const sparkle = (x, y, s = 1, c = '#ffe27a') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-6L1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.6z" fill="${c}" stroke="#3a2214" stroke-width="1.2" stroke-linejoin="round"/>`;

export const ICONS = {
  // groups / tabs
  Hands: svg(hand),
  Basket: svg(`<path d="M10 20h28l-3 18c0 2-2 3-4 3H17c-2 0-4-1-4-3z" fill="#d79b52" ${O}/><path d="M15 20c0-9 18-9 18 0" fill="none" ${O}/><path d="M12 27h24M13 33h22M20 20l-1 21M28 20l1 21" stroke="#a86c32" stroke-width="2"/>${truffle(19, 17, 5)}${truffle(29, 17, 5)}`),
  Boots: svg(`<path d="M15 8h12v18c4 1 13 3 13 9v4H10v-6c0-2 2-3 5-3z" fill="#8a5a32" ${O}/><path d="M15 14h12" stroke="#e8b878" stroke-width="2.4"/><path d="M10 39h30" ${O}/><rect x="13" y="6" width="16" height="5" rx="2" fill="#a46c3c" ${O}/>`),
  Nose: svg(`<circle cx="24" cy="24" r="18" fill="#ffe7a8" stroke="#e0a63a" stroke-width="2.2" stroke-dasharray="4 3"/>${nose()}`),
  Pigs: svg(`<path d="M11 15l-3-8 9 4M37 15l3-8-9 4" fill="#f4a3b4" ${O}/><ellipse cx="24" cy="26" rx="16" ry="14" fill="#f9bccb" ${O}/><circle cx="18" cy="22" r="2.2" fill="#3a2214"/><circle cx="30" cy="22" r="2.2" fill="#3a2214"/><ellipse cx="24" cy="31" rx="7" ry="5" fill="#f4a3b4" ${O}/><ellipse cx="21.5" cy="31" rx="1.4" ry="2" fill="#7a3446"/><ellipse cx="26.5" cy="31" rx="1.4" ry="2" fill="#7a3446"/><ellipse cx="13" cy="28" rx="3" ry="2" fill="#ff8fa8" opacity=".6"/><ellipse cx="35" cy="28" rx="3" ry="2" fill="#ff8fa8" opacity=".6"/>`),
  Stall: svg(`<path d="M8 18h32v20H8z" fill="#c98a4a" ${O}/><path d="M6 18l4-10h28l4 10z" fill="#e84a3a" ${O}/><path d="M14 8l-2 10M22 8v10M30 8l2 10" stroke="#fff3e0" stroke-width="3"/><rect x="13" y="24" width="22" height="8" rx="2" fill="#8a5a32" ${O}/>${truffle(19, 26, 4)}${truffle(28, 26, 4)}`),
  // upgrades
  hold: svg(`${hand}${truffle(24, 13, 6)}<path d="M8 12l3 2M40 12l-3 2M24 3v3" ${O}/>`),
  speed: svg(`<g transform="translate(4 0)">${hand}</g><path d="M4 16h7M2 23h8M4 30h7" stroke="#e8823a" stroke-width="3" stroke-linecap="round"/>`),
  reach: svg(`<path d="M4 30h22" stroke="${SKIN}" stroke-width="8" stroke-linecap="round"/><path d="M4 30h22" fill="none" ${O} stroke-dasharray="0" opacity=".0"/><path d="M4 26h22M4 34h22" ${O}/><circle cx="31" cy="30" r="7" fill="${SKIN}" ${O}/><path d="M36 25l5-4M37 30h6M36 35l5 4" ${O}/><path d="M8 14h30M33 9l5 5-5 5" fill="none" stroke="#e8823a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`),
  multi: svg(`<path d="M6 26h36c0 9-8 15-18 15S6 35 6 26z" fill="#c9a06a" ${O}/><path d="M40 27l6-6" ${O}/>${truffle(15, 22, 5)}${truffle(24, 19, 5.5)}${truffle(33, 22, 5)}`),
  basket: svg(`<path d="M10 20h28l-3 18c0 2-2 3-4 3H17c-2 0-4-1-4-3z" fill="#d79b52" ${O}/><path d="M15 20c0-9 18-9 18 0" fill="none" ${O}/><path d="M12 27h24M13 33h22M20 20l-1 21M28 20l1 21" stroke="#a86c32" stroke-width="2"/>${truffle(18, 17, 5)}${truffle(24, 14, 5)}${truffle(30, 17, 5)}<path d="M40 6v8M36 10h8" stroke="#3aa04a" stroke-width="3" stroke-linecap="round"/>`),
  boots: svg(`<g transform="translate(5 0)"><path d="M15 8h12v18c4 1 13 3 13 9v4H10v-6c0-2 2-3 5-3z" fill="#8a5a32" ${O}/><path d="M15 14h12" stroke="#e8b878" stroke-width="2.4"/><path d="M10 39h30" ${O}/></g><path d="M3 22h8M1 29h9M3 36h8" stroke="#e8823a" stroke-width="3" stroke-linecap="round"/>`),
  vision: svg(`<circle cx="24" cy="24" r="19" fill="#fff4c8" stroke="#e0a63a" stroke-width="2.4"/>${nose()}`),
  sniffRadius: svg(`<circle cx="24" cy="24" r="21" fill="none" stroke="#e0a63a" stroke-width="2" stroke-dasharray="3 3"/><circle cx="24" cy="24" r="15" fill="#fff4c8" stroke="#e0a63a" stroke-width="2"/>${nose(24, 24, 0.75)}<path d="M41 7l4-4M45 3h-5M45 3v5" fill="none" stroke="#e8823a" stroke-width="2.6" stroke-linecap="round"/>`),
  sniffGlow: svg(`<circle cx="22" cy="26" r="16" fill="#ffe27a" opacity=".55"/><circle cx="22" cy="26" r="10" fill="#fff1a8" opacity=".8"/>${truffle(22, 27, 8)}${sparkle(38, 10, 1.1)}${sparkle(9, 11, 0.8)}${sparkle(40, 32, 0.7)}`),
  sniffCooldown: svg(`${nose(22, 26, 0.85)}<path d="M37 12a17 17 0 1 0 4 14" fill="none" stroke="#3aa04a" stroke-width="3.2" stroke-linecap="round"/><path d="M34 6l4 7-8 1" fill="none" stroke="#3aa04a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`),
  luck: svg(`<circle cx="24" cy="26" r="15" fill="#fff" opacity=".5"/>${truffle(24, 27, 10, '#efe6d6').replace(new RegExp(TRUF_L, 'g'), '#cbbfa8')}${sparkle(39, 11, 1.2)}${sparkle(9, 14, 0.9, '#fff')}${sparkle(40, 36, 0.8)}`),
};
