// Small DOM helpers shared by the interface modules (ui.js, ui_*.js): cached writes, icons, toy pictures, tags.
// "Cached" means the DOM is only touched when the value really changed, so ui.render() can run every frame.
import { RARITY, ECON, fmt } from './data.js';
import { toySVG } from './toyart.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const yen = (n) => `¥${fmt(n)}`;
// "1 in N" for a chance p.
// Odds as "1 in N", rounded the same way everywhere: one decimal under 100, whole numbers above.
export const oneIn = (p) => (p > 0 ? `1 in ${1 / p < 99.95 ? (1 / p).toFixed(1).replace(/\.0$/, '') : fmt(Math.round(1 / p))}` : 'never');
export const pct = (x, digits = 0) => `${(x * 100).toFixed(digits)}%`;

export function txt(el, v) {
  const s = String(v);
  if (!el || el._t === s) return false;
  el._t = s; el.textContent = s;
  return true;
}
export function html(el, v) {
  if (!el || el._h === v) return false;
  el._h = v; el.innerHTML = v;
  return true;
}
export function cls(el, name, on) {
  const b = !!on; const k = `_c_${name}`;
  if (!el || el[k] === b) return false;
  el[k] = b; el.classList.toggle(name, b);
  return true;
}
export function sty(el, prop, v) {
  const k = `_s_${prop}`;
  if (!el || el[k] === v) return false;
  el[k] = v; el.style.setProperty(prop, v);
  return true;
}
export function attr(el, name, v) {
  const k = `_a_${name}`;
  if (!el || el[k] === v) return false;
  el[k] = v;
  if (v === null || v === false) el.removeAttribute(name); else el.setAttribute(name, v === true ? '' : v);
  return true;
}
// Rebuilds el's HTML only when `key` changed. `build` is not even called otherwise (toy SVG strings are not free,
// and they carry fresh ids every time, so comparing the HTML itself would never match).
export function keyed(el, key, build) {
  if (!el || el._k === key) return false;
  el._k = key; el._h = undefined; el.innerHTML = build();
  return true;
}
// A quick pop when a value changes (220 ms). Skipped for people who asked for less motion.
export function bump(el, scale = 1.22) {
  if (!el || REDUCED || !el.animate) return;
  el.animate([{ transform: 'scale(1)' }, { transform: `scale(${scale})` }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
}
// A quick "no" shake (a purchase the player cannot afford).
export function shake(el) {
  if (!el || REDUCED || !el.animate) return;
  el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }], { duration: 200, easing: 'ease-out' });
}

// ---------- icons: inline SVG in the toy style (ink outline, flat candy colors). No emoji anywhere. ----------
const INK = '#1b1033';
const S = (w = 1.8) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const N = (w = 1.8) => `fill="none" ${S(w)}`;
const capsule = (cx, cy, r, top) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff6e0" ${S()}/><path d="M${cx - r} ${cy}a${r} ${r} 0 01${r * 2} 0z" fill="${top}" ${S()}/>`
  + `<ellipse cx="${cx - r * 0.38}" cy="${cy - r * 0.5}" rx="${r * 0.26}" ry="${r * 0.14}" fill="#fff" opacity=".85" transform="rotate(-35 ${cx - r * 0.38} ${cy - r * 0.5})"/>`;
const spark4 = (cx, cy, r, fill = '#fff') => { const k = r * 0.28; return `<path d="M${cx} ${cy - r}Q${cx + k} ${cy - k} ${cx + r} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + r}Q${cx - k} ${cy + k} ${cx - r} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - r}Z" fill="${fill}" ${S(1.2)}/>`; };
const star5 = (cx, cy, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2; const rr = i % 2 ? r * 0.46 : r; d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`; } return `${d}Z`; };
const teeth = Array.from({ length: 8 }, (_, i) => `<rect x="10" y="1.6" width="4" height="5" rx="1" transform="rotate(${i * 45} 12 12)"/>`).join('');
const speaker = `<path d="M3 9.2h3.8L12 5v14l-5.2-4.2H3z" fill="#fff6e0" ${S()}/>`;

const ICONS = {
  yen: `<circle cx="12" cy="12" r="10" fill="#ffe14d" ${S()}/><circle cx="12" cy="12" r="7.4" fill="none" stroke="#ff9a3d" stroke-width="1.2"/><path d="M8.4 6.8l3.6 5.4 3.6-5.4M12 12.2v5.6M8.8 12.6h6.4M8.8 15.2h6.4" ${N(2)}/>`,
  crown: `<path d="M2.8 8.5l4.6 4L12 4.5l4.6 8 4.6-4-2 10.5H4.8z" fill="#ffe14d" ${S()}/><circle cx="12" cy="14.6" r="1.7" fill="#ff3d8b" ${S(1.2)}/>`,
  sound: `${speaker}<path d="M15.4 8.6a5 5 0 010 6.8M18 6a8.6 8.6 0 010 12" ${N()}/>`,
  mute: `${speaker}<path d="M15.8 9l5 6M20.8 9l-5 6" ${N(2.2)}/>`,
  gear: `<g fill="#fff6e0" ${S(1.6)}>${teeth}</g><circle cx="12" cy="12" r="7" fill="#fff6e0" ${S()}/><circle cx="12" cy="12" r="2.6" fill="${INK}"/>`,
  lock: `<path d="M7.6 11V8.2a4.4 4.4 0 018.8 0V11" ${N(2.4)}/><rect x="4.8" y="10.4" width="14.4" height="10.8" rx="2.6" fill="#ffe14d" ${S()}/><circle cx="12" cy="14.8" r="1.6" fill="${INK}"/><path d="M12 15v3" ${N(2)}/>`,
  cat: `<path d="M5 9.6L4.4 3.8l4.4 2.4a8 8 0 016.4 0l4.4-2.4-.6 5.8a7.2 6.9 0 11-14 0z" fill="#fff" ${S()}/><path d="M5.6 5.6l2.2 1.3-1.9 1.6zM18.4 5.6l-2.2 1.3 1.9 1.6z" fill="#ff8fb3"/>`
    + `<path d="M8.2 11.6q1.3-1.6 2.6 0M13.2 11.6q1.3-1.6 2.6 0" ${N()}/><path d="M12 13.3v1m-1.7.8q.85.9 1.7 0 .85.9 1.7 0" ${N(1.4)}/><path d="M7 18q5 2.6 10 0" fill="none" stroke="#ff3d8b" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="19.8" r="1.9" fill="#ffe14d" ${S(1.2)}/>`,
  goldcap: `<circle cx="12" cy="12" r="10" fill="#ffb81f" ${S()}/><path d="M2 12a10 10 0 0120 0z" fill="#ffe14d" ${S()}/><path d="M2 12h20" ${N()}/><ellipse cx="8" cy="7.2" rx="2.8" ry="1.4" fill="#fff" opacity=".9" transform="rotate(-35 8 7.2)"/>${spark4(12, 12.2, 4.4, '#fff')}`,
  music: `<path d="M9 17.5V5.5l10-2.2v11.4" ${N(2)}/><ellipse cx="6.4" cy="17.8" rx="3" ry="2.4" fill="#ff3d8b" ${S()}/><ellipse cx="16.4" cy="15" rx="3" ry="2.4" fill="#2de2e6" ${S()}/>`,
  capsule: capsule(12, 12, 9.5, '#ff3d8b') + `<path d="M2.5 12h19" ${N()}/>${spark4(18.5, 5.2, 3.4, '#ffe14d')}`,
  charm: `<path d="M12 5V2.4M9.4 2.4q2.6 2 5.2 0" ${N()}/><path d="M7 8l2.2-3.6h5.6L17 8v12a1.6 1.6 0 01-1.6 1.6H8.6A1.6 1.6 0 017 20z" fill="#ff3d8b" ${S()}/><rect x="9.6" y="10.2" width="4.8" height="7.6" rx="1" fill="#fff6e0" ${S(1.3)}/><path d="M12 12v4" ${N(1.4)}/>`,
  sign: `<path d="M7 16v5.5M17 16v5.5" ${N(2)}/><rect x="2.4" y="4" width="19.2" height="12.6" rx="2.6" fill="#2a1458" ${S()}/><path d="M6 13V7.6l3.6 5.4V7.6" fill="none" stroke="#2de2e6" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 7.6h5M13 10.3h3.6M13 13h5M13 7.6V13" fill="none" stroke="#ff3d8b" stroke-width="1.8" stroke-linecap="round"/>`,
  grip: `<circle cx="10" cy="14" r="7.4" fill="#2de2e6" ${S()}/><path d="M10 14l7.6-7.6" ${N(3.6)}/><path d="M10 14l7.6-7.6" fill="none" stroke="#fff6e0" stroke-width="1.4" stroke-linecap="round"/><circle cx="10" cy="14" r="2" fill="${INK}"/><circle cx="18.4" cy="5.6" r="3.4" fill="#ff3d8b" ${S()}/>`,
  twin: capsule(8.4, 9.4, 6.4, '#2de2e6') + capsule(15.8, 15, 6.4, '#ff3d8b'),
  holo: `<rect x="4" y="2.6" width="16" height="18.8" rx="2.6" fill="#fff" ${S()}/><path d="M5 12.6L14 3.6h-4L5 8.6z" fill="#ff8fd0"/><path d="M5 17.6l14-14v4L7 19.6H5z" fill="#7de8ff"/><path d="M10 20.4l9-9v4l-5 5z" fill="#ffe14d"/><rect x="4" y="2.6" width="16" height="18.8" rx="2.6" ${N()}/>${spark4(12, 12, 4.6)}`,
  clock: `<circle cx="12" cy="12" r="9.6" fill="#fff6e0" ${S()}/><path d="M12 6.4V12l3.8 2.6" ${N(2.2)}/><circle cx="12" cy="12" r="1.2" fill="#ff3d8b"/>`,
  bulb: `<path d="M12 2.4a7 7 0 00-4.2 12.6V17h8.4v-2A7 7 0 0012 2.4z" fill="#ffe14d" ${S()}/><path d="M9 19.6h6M10.2 22h3.6" ${N(2)}/><path d="M10 13l2-3 2 3" ${N(1.4)}/>`,
  bell: `<circle cx="12" cy="19.6" r="2.2" fill="#ff9a3d" ${S()}/><path d="M12 2.8a6 6 0 00-6 6v4.6L3.8 17.4h16.4L18 13.4V8.8a6 6 0 00-6-6z" fill="#ffe14d" ${S()}/><path d="M8.6 8.4a3.6 3.6 0 012.2-2.6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`,
  moon: `<path d="M14.6 2.8a9.4 9.4 0 106.6 14.6A8.2 8.2 0 0114.6 2.8z" fill="#ffe14d" ${S()}/>${spark4(18.6, 6.6, 3.2)}`,
  star: `<path d="${star5(12, 12.6, 10)}" fill="#ffe14d" ${S()}/>`,
  spark: spark4(12, 12, 10, '#fff6e0'),
  x: `<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`,
  copy: `<rect x="8" y="7.6" width="11.6" height="13.4" rx="2" fill="#fff6e0" ${S()}/><path d="M5 16.4V5a2 2 0 012-2h8.4" ${N()}/>`,
  crank: `<circle cx="10" cy="14" r="7.6" fill="#fff6e0" ${S()}/><path d="M10 14l7.6-7.6" ${N(3.6)}/><circle cx="10" cy="14" r="2.2" fill="${INK}"/><circle cx="18.4" cy="5.6" r="3.6" fill="#ffe14d" ${S()}/>`,
  chart: `<rect x="2.6" y="2.6" width="18.8" height="18.8" rx="3" fill="#fff6e0" ${S()}/><rect x="6" y="12.4" width="3" height="5.6" fill="#2de2e6" ${S(1.2)}/><rect x="10.5" y="9" width="3" height="9" fill="#ffe14d" ${S(1.2)}/><rect x="15" y="5.6" width="3" height="12.4" fill="#ff3d8b" ${S(1.2)}/>`,
  save: `<path d="M4 5.6A1.6 1.6 0 015.6 4h10.2L20 8.2v10.2a1.6 1.6 0 01-1.6 1.6H5.6A1.6 1.6 0 014 18.4z" fill="#2de2e6" ${S()}/><rect x="7.6" y="4" width="7" height="5" fill="#fff6e0" ${S(1.4)}/><rect x="7" y="13" width="10" height="7" rx="1" fill="#fff6e0" ${S(1.4)}/>`,
};
export const icon = (name, extra = '') => `<svg class="ico ${extra}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.spark}</svg>`;

// ---------- small shared pieces ----------
export const rarTag = (r) => `<span class="rar rar-${r}" style="--rc:${RARITY[r].color}">${RARITY[r].label}</span>`;
// Five stars, the first `n` lit.
export const starRow = (n) => `<span class="stars"><b>${'★'.repeat(n)}</b>${'★'.repeat(5 - n)}</span>`;
// A toy picture for the page: the real toy when owned, the mystery silhouette when not.
// Small tiles use the plain drawing (the HOLO mark is a CSS border); `foil` asks for the real HOLO artwork.
export function toyPic(game, id, { foil = false } = {}) {
  if (game.copies(id) <= 0) return toySVG(id, { silhouette: true });
  return toySVG(id, { holo: foil && game.holoCopies(id) > 0 });
}
// What decides how a toy tile looks. When this text changes the tile is redrawn.
export const toyKey = (game, id) => `${game.copies(id) > 0 ? 1 : 0}${game.stars(id)}${game.holoCopies(id) > 0 ? 1 : 0}`;
export const nextStar = (game, id) => ECON.starAt[game.stars(id)] ?? null;
