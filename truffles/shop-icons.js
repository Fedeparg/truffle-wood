// Truffle Wood shop icons: single-colour glyphs (currentColor). Solid silhouettes, details cut out as negative space.
// Each ICONS[key] getter builds a fresh <svg> so mask ids are unique per instance (safe to show the same icon twice).
let uid = 0;
const svg = body => `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" fill="currentColor">${body}</svg>`;
// G: solid shapes with `cut` shapes punched out (cut is drawn black inside a mask).
const G = (solid, cut = '') => {
  if (!cut) return `<g>${solid}</g>`;
  const id = `tw${++uid}`;
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><rect width="48" height="48" fill="#fff"/><g fill="#000" stroke="#000" stroke-linejoin="round">${cut}</g></mask><g mask="url(#${id})">${solid}</g>`;
};
const sep = (shape, w = 3.6) => `<g stroke-width="${w}">${shape}</g>`; // filled + stroked black: hides what is behind, with a gap
const cline = (d, w = 1.8) => `<path d="${d}" fill="none" stroke-width="${w}"/>`;
const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
const star = (x, y, s) => `<path d="M${x} ${y - 7 * s}Q${x + 2 * s} ${y - 2 * s} ${x + 7 * s} ${y}Q${x + 2 * s} ${y + 2 * s} ${x} ${y + 7 * s}Q${x - 2 * s} ${y + 2 * s} ${x - 7 * s} ${y}Q${x - 2 * s} ${y - 2 * s} ${x} ${y - 7 * s}Z"/>`;

// Truffle blob (lumpy round), absolute coordinates.
const blobD = (x, y, r, k = r / 10) => `M${x - 10 * k} ${y + 2 * k}C${x - 12 * k} ${y - 5 * k} ${x - 5 * k} ${y - 9.5 * k} ${x} ${y - 9.5 * k}S${x + 12 * k} ${y - 5 * k} ${x + 10 * k} ${y + 2 * k}C${x + 9 * k} ${y + 8 * k} ${x + 4 * k} ${y + 10 * k} ${x} ${y + 10 * k}S${x - 9 * k} ${y + 8 * k} ${x - 10 * k} ${y + 2 * k}Z`;
const blob = (x, y, r) => `<path d="${blobD(x, y, r)}"/>`;
const truffle = (x, y, r) => G(blob(x, y, r), r >= 7 ? `<circle cx="${x - 0.35 * r}" cy="${y - 0.3 * r}" r="1.4"/><circle cx="${x + 0.35 * r}" cy="${y - 0.05 * r}" r="1.3"/><circle cx="${x - 0.05 * r}" cy="${y + 0.45 * r}" r="1.4"/><circle cx="${x + 0.4 * r}" cy="${y + 0.5 * r}" r="1"/>` : '');

// Pig snout: oval with two nostril holes.
const snout = (x, y, s = 1) => `<path fill-rule="evenodd" d="${ell(x, y, 12 * s, 9.5 * s)}${ell(x - 4.5 * s, y + 0.8 * s, 2.3 * s, 3.4 * s)}${ell(x + 4.5 * s, y + 0.8 * s, 2.3 * s, 3.4 * s)}"/>`;

// Open hand (fingers up), x 5..38, y 6..42. tf positions it; thumb is separated from the palm by a gap.
const hand = (tf = '', s = 1, extraCut = '') => {
  const t = tf ? ` transform="${tf}"` : '';
  const fingers = [[12, 14], [19, 8], [26, 9], [33, 15]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5.4" height="${30 - y}" rx="2.7"/>`).join('');
  const thumb = `<ellipse cx="9" cy="31" rx="4.6" ry="8.6" transform="rotate(-28 9 31)"/>`;
  return G(`<g${t}>${fingers}<rect x="12" y="24" width="26.4" height="18" rx="8"/>${thumb}</g>`, extraCut);
};
const at = (x, y, s) => `translate(${x} ${y}) scale(${s}) translate(-24 -24)`;

// Boot, x 11..44, y 6..43: cuff line, sole line and laces are cut out.
const boot = (tf = '', s = 1) => {
  const w = 2.2 / s;
  return G(`<g transform="${tf}"><path d="M12 6H30V23C30 27 33 28.5 37 29.5C42 31 44 34 44 38V40C44 41.700 42.700 43 41 43H13C11.800 43 11 42.200 11 41V7C11 6.400 11.500 6 12 6Z"/></g>`,
    `<g transform="${tf}">${cline('M9 14H32', w)}${cline('M9 36.500H46', w)}${cline('M17 20.500H25M17 25.500H25', w)}</g>`);
};
const speed = (rows) => rows.map(([x, y, l]) => `<rect x="${x}" y="${y}" width="${l}" height="4" rx="2"/>`).join('');

// Basket with truffles heaped in it. Returned as layers so it can be scaled by a wrapper.
const basket = () => {
  const body = 'M9 26H39L36.500 39.500C36 41.800 34.500 43 32 43H16C13.500 43 12 41.800 11.500 39.500Z';
  const rim = '<rect x="6" y="20" width="36" height="6.200" rx="3.100"/>';
  const hideBehind = sep(`<path d="${body}"/>${rim}`);
  const wv = cline('M5 26.200H43') + cline('M5 32.500H43') + cline('M5 38.500H43');
  const cs = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const sides = cs(15.500, 19.500, 6) + cs(32.500, 19.500, 6), mid = cs(24, 15.500, 6.500);
  return G(line('M8 24C8 -2 40 -2 40 24', 3.400), sep(sides + mid, 3)) + G(sides, hideBehind + sep(mid)) + G(mid, hideBehind) + G(`<path d="${body}"/>${rim}`, wv);
};

// Truffle machete: narrow flat spade blade + short wooden handle with a grip bar, drawn upright then tilted. tf positions it.
const machete = (tf = '') => `<g transform="${tf}">` + G('<rect x="21.500" y="2" width="5" height="14" rx="1.500"/><rect x="17" y="1.500" width="14" height="4.500" rx="2.200"/><path d="M19 18.500H29V38Q29 44.500 24 44.500Q19 44.500 19 38Z"/>', cline('M24 22V40', 1.4)) + '</g>';
const ICON_DEFS = {
  // groups / tabs
  Hands: () => hand(),
  Basket: () => basket(),
  Boots: () => boot('translate(0 0)'),
  Nose: () => `<path fill-rule="evenodd" d="${ell(24, 24, 21.500, 21.500)}${ell(24, 24, 18, 18)}"/>${snout(24, 24.500, 1)}`,
  Pigs: () => G(`<ellipse cx="24" cy="27" rx="17" ry="15"/><path d="M8 23L7 8Q7 6 9 6.500L20 13Z"/><path d="M40 23L41 8Q41 6 39 6.500L28 13Z"/>`,
    `<path d="M10.500 17.500L10 10.500L16.500 14Z"/><path d="M37.500 17.500L38 10.500L31.500 14Z"/><circle cx="16.500" cy="23" r="2.700"/><circle cx="31.500" cy="23" r="2.700"/>${sep(`<ellipse cx="24" cy="32" rx="8.500" ry="6.200"/>`, 3)}`) +
    `<path fill-rule="evenodd" d="${ell(24, 32, 8.5, 6.2)}${ell(21, 32.2, 1.6, 2.4)}${ell(27, 32.2, 1.6, 2.4)}"/>`,
  Stall: () => {
    const counter = '<rect x="5" y="32" width="38" height="10.500" rx="2.500"/>';
    const awn = [0, 1, 2, 3, 4].map(i => { const t0 = 10 + 5.6 * i, t1 = t0 + 5.6, b0 = 4 + 8 * i, b1 = b0 + 8; const d = `M${t0} 5L${t1} 5L${b1 - 0.5} 16A3.750 3.750 0 0 1 ${b0 + 0.5} 16Z`; return i % 2 ? `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round"/>` : `<path d="${d}"/>`; }).join('');
    return awn + `<rect x="7.500" y="17" width="3.500" height="18"/><rect x="37" y="17" width="3.500" height="18"/>` +
      G(blob(15.500, 27, 4.800) + blob(24, 26.500, 5.200) + blob(32.500, 27, 4.800), sep(counter)) + G(counter, cline('M4 37H44'));
  },
  Tools: () => machete('translate(24 24) rotate(40) scale(.95) translate(-24 -24)'),
  // upgrades
  machete: () => machete('translate(24 24) rotate(40) scale(.95) translate(-24 -24)'),
  sharp: () => machete('translate(22 26) rotate(40) scale(.85) translate(-24 -24)') + star(38, 10, 1.15) + star(42, 27, 0.55),
  wide: () => machete('translate(15 26) rotate(40) scale(.8) translate(-24 -24)') + line('M29 12Q40 24 29 38', 2.600) + line('M35 7Q50 24 35 43', 2.600),
  multiDig: () => truffle(12, 32, 8) + truffle(36, 32, 8) + truffle(24, 14, 8),
  hold: () => G('<rect x="2" y="29" width="8" height="13" rx="2"/><path d="M11 30C12.500 25 14 21.500 16.800 21C19.300 20.600 20 23 19.300 25.500L18.600 29.800Q27 34 36.500 30C38.500 27.500 40.500 24 42.800 23.600C45.300 23.200 46.300 25.300 45.600 27.800C44.300 33.500 38 40.500 28 41L11 41Z"/>', cline('M20 36.500Q28 38 36 34.500', 1.6) + cline('M38 32.500L41.600 30', 1.4)) + truffle(28, 20.500, 7.200),
  speed: () => speed([[2, 17, 10], [1, 24, 12], [2, 31, 10]]) + hand(at(30, 24, 0.9), 0.9),
  strength: () => hand(at(22, 26, 0.8)) + line('M38 8L43 3M41 14H47M33 5V0', 2.6) + truffle(39, 39, 6),
  reach: () => G('<rect x="2" y="20.500" width="26" height="9" rx="4.500"/>', cline('M9.500 17V33', 2)) + hand('translate(31 25) rotate(90) scale(.62) translate(-24 -30)', 0.62),
  scoop: () => ICON_DEFS.multi(),
  multi: () => {
    const bowl = 'M3 29H41C41 37 34 43.500 22 43.500S3 37 3 29Z';
    const cut = sep(`<path d="${bowl}"/>`);
    return line('M33 37L45 21', 4.600) + G(blob(10.500, 23, 6.500) + blob(35.500, 23, 6.500), cut + sep(blob(23, 18, 8))) +
      G(blob(23, 18, 8), cut + '<circle cx="20.500" cy="16.500" r="1.400"/><circle cx="26" cy="18.500" r="1.300"/><circle cx="23" cy="21.500" r="1.300"/>') + `<path d="${bowl}"/>`;
  },
  basket: () => G(`<g transform="translate(2 8) scale(.8)">${basket()}</g>`, sep('<circle cx="39.500" cy="9.500" r="8"/>')) +
    G('<circle cx="39.500" cy="9.500" r="8"/>', cline('M39.500 5V14M35 9.500H44', 3)),
  jump: () => boot('translate(10 13) scale(.7)', 0.7) + line('M24 10V2.500M19 6.500L24 1.500L29 6.500', 2.6) + line('M8 46H40', 2.4),
  doubleJump: () => boot('translate(14 17) scale(.62)', 0.62) + line('M17 13L22 8L27 13M17 7L22 2L27 7', 2.6),
  sprint: () => boot('translate(17 3) scale(.75) rotate(14 24 24)', 0.75) + `<circle cx="9" cy="39" r="4.500"/><circle cx="14.500" cy="43" r="3"/><circle cx="4.500" cy="31" r="3"/><circle cx="3.500" cy="43" r="2"/>`,
  boots: () => speed([[1, 18, 9], [0, 25, 11], [1, 32, 9]]) + boot('translate(9 3.500) scale(.85)', 0.85),
  vision: () => {
    const rays = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (22.5 + 45 * i) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return `M${(24 + 19 * c).toFixed(2)} ${(24 + 19 * s).toFixed(2)}L${(24 + 22.500 * c).toFixed(2)} ${(24 + 22.500 * s).toFixed(2)}`; }).join('');
    return line(rays, 2.800) + `<path fill-rule="evenodd" d="${ell(24, 24, 15, 15)}${ell(24, 24, 12.200, 12.200)}"/>` + snout(24, 24.500, 0.72);
  },
  sniffRadius: () => `<path fill-rule="evenodd" d="${ell(24, 24, 21.500, 21.500)}${ell(24, 24, 19, 19)}${ell(24, 24, 15.500, 15.500)}${ell(24, 24, 13, 13)}"/>` + snout(24, 24.500, 0.62),
  sniffGlow: () => truffle(21, 29, 11) + star(38, 11, 1.2) + star(8, 14, 0.8) + star(41, 36, 0.65),
  sniffCooldown: () => line('M37.400 10.600A19 19 0 1 0 41.900 30.500', 3.600) + '<path d="M44.500 23.500L47.500 32.500L37 29.500Z" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/>' + snout(24, 24.500, 0.7),
  luck: () => `<path fill-rule="evenodd" d="${blobD(21, 29, 12)}${blobD(21, 29.500, 8.200)}"/><circle cx="18" cy="26.500" r="1.700"/><circle cx="25" cy="29" r="1.600"/><circle cx="20" cy="33.500" r="1.600"/>` + star(38, 11, 1.2) + star(8, 14, 0.8) + star(41, 37, 0.65),
};
export const ICONS = {};
for (const [k, fn] of Object.entries(ICON_DEFS)) Object.defineProperty(ICONS, k, { enumerable: true, get: () => svg(fn()) });
