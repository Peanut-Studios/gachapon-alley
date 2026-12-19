// Series 6: Retro Arcade. Sixteen different 80s and 90s gadgets, so the shared language does the work of a base
// figure: chunky rounded plastic about 60 wide, one face size (R) on every toy, stubby feet, a 90s palette and a
// gloss streak. A gadget with a screen wears its face ON the screen, in glowing phosphor colors.
import { cel, inside, eyes, mouth, blush, ground, gloss, o, shade, sparkle, star, INK } from '../toykit.js';

const R = 3.6; // one eye size for the whole set
const GLASS = '#2c2157'; // a dark screen
const DARK = '#453d63'; // "black" plastic (lighter than INK so the outline still reads)
const GRAY = '#c3c7d6'; const SILVER = '#b4bdd6'; const PINK = '#ff3d8b'; const TEAL = '#22d3c5'; const YELLOW = '#ffe14d'; const RED = '#ff3b4e';

const rr = (x, y, w, h, r = 6) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
// A flat outlined part (no cel rim), for small pieces.
const part = (shape, fill, w = 2.6) => shape.replace(/\s*\/>\s*$/, ` fill="${fill}" ${o(w)}/>`);
const feet = (x1, x2, fill, y = 89) => [x1, x2].map((x) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.4" fill="${fill}" ${o(2.6)}/>`).join('');
const btn = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${o(2)}/><circle cx="${cx - r * 0.3}" cy="${cy - r * 0.35}" r="${r * 0.28}" fill="#fff" opacity=".85"/>`;
const dpad = (cx, cy, a = 6, t = 2.2, fill = DARK) => `<path d="M${cx - t} ${cy - a} h${2 * t} v${a - t} h${a - t} v${2 * t} h${t - a} v${a - t} h${-2 * t} v${t - a} h${t - a} v${-2 * t} h${a - t}Z" fill="${fill}" ${o(2)}/>`;
const vents = (x, y, n = 3, len = 8, gap = 3.6) => `<path d="${Array.from({ length: n }, (_, i) => `M${x} ${y + i * gap} h${len}`).join(' ')}" fill="none" ${o(1.8)} opacity=".5"/>`;
const lines = (d, color, w = 2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// A cable, strap or antenna: an ink line with a colored core.
const cord = (d, color, w = 3) => `<path d="${d}" fill="none" ${o(w + 4.4)}/>${lines(d, color, w)}`;
const reel = (cx, cy, r = 5) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" ${o(2)}/><path d="M${cx - r * 0.5} ${cy} h${r} M${cx} ${cy - r * 0.5} v${r}" fill="none" ${o(1.6)}/>`;
const note = (x, y, fill, two = false) => `<path d="M${x + 2.8} ${y} v-11 ${two ? 'l8 -2 v11' : 'q5 1 4 6'}" fill="none" ${o(2.2)}/>`
  + [[x, y]].concat(two ? [[x + 8, y - 2]] : []).map(([a, b]) => `<ellipse cx="${a}" cy="${b}" rx="3.3" ry="2.6" fill="${fill}" ${o(2)} transform="rotate(-20 ${a} ${b})"/>`).join('');

// The face of the set: kit eyes at size R, a small mouth, tight blush. `color` is the ink (a glow color on screens).
const mug = (cx, cy, { gap = 18, eye = 'sparkle', mouth: m = 'smile', color = INK, cheek = '#ff7aa8', bw = gap + 11.5, s = 0.9 } = {}) =>
  eyes(cx, cy, { gap, r: R, style: eye, color }) + mouth(cx, cy + R * 1.35, m, s, color)
  + (cheek ? blush(cx, cy + R * 1.5, bw, { rx: 3.6, ry: 2.2, color: cheek }) : '');

// A glowing screen with the face on it. opts: glow, glass, r, fy (face offset), extra (drawn under the face), echo
// (a second, offset face color: the glitch), plus the mug() options.
function screen(x, y, w, h, { glow = '#8ff5ff', glass = GLASS, r = 4, fy = 0, extra = '', echo = '', glare = 0.1, ...f } = {}) {
  const shape = rr(x, y, w, h, r);
  let scan = '';
  for (let yy = y + 2.5; yy < y + h; yy += 4) scan += `M${x} ${yy} h${w} `;
  const shine = `<path d="M${x + w * 0.64} ${y} L${x + w * 0.84} ${y} L${x + w * 0.5} ${y + h} L${x + w * 0.3} ${y + h}Z" fill="#fff" opacity="${glare}"/>`;
  const cx = x + w / 2; const cy = y + h / 2 - 2 + fy;
  return cel(shape, glass, { w: 2.6, dark: shade(glass, -0.3) })
    + inside(shape, `<path d="${scan}" fill="none" stroke="#fff" stroke-width="1" opacity=".07"/>${shine}${extra}`, { w: 2.6 })
    + (echo ? `<g transform="translate(-1.7 .8)">${eyes(cx, cy, { gap: f.gap, r: R, style: f.eye, color: echo })}</g>` : '')
    + mug(cx, cy, { color: glow, cheek: '#ff5a9e', ...f });
}

// ---------- the arcade cabinet (Mini, Golden, Phantom) ----------
const CAB_TOP = 'M27 27 Q27 21 33 21 L67 21 Q73 21 73 27 L73 57 L78 61 L78 68 L73 68';
const CAB = `<path d="${CAB_TOP} L73 89 L27 89 L27 68 L22 68 L22 61 L27 57Z"/>`;
const GHOST = `<path d="${CAB_TOP} L74 85 L68 93 L62 85 L56 94 L50 86 L44 94 L38 85 L32 93 L26 85 L27 68 L22 68 L22 61 L27 57Z"/>`;
function cabinet({ body = '#3d7bff', trim = PINK, marq = YELLOW, marqArt = '', shape = CAB, marks, lower, legs = shade(body, -0.25), scr = {} } = {}) {
  const deco = marks ?? `<path d="M27 70 L37 70 L30 89 L27 89Z M73 70 L63 70 L70 89 L73 89Z" fill="${trim}"/><path d="M39.5 70 L43 70 L36 89 L32.5 89Z M60.5 70 L57 70 L64 89 L67.5 89Z" fill="${marq}"/>`;
  return cel(shape, body) + inside(shape, deco)
    + part(rr(31, 24, 38, 8, 2.5), marq, 2.4) + marqArt
    + screen(31, 34, 38, 21, { gap: 14, ...scr })
    + `<path d="M22 61 L27 57 L73 57 L78 61 L78 68 L22 68Z" fill="${trim}" ${o(2.6)}/>`
    + `<path d="M37 64.5 L37 60" fill="none" ${o(2.4)}/>${btn(37, 59.8, 2.9, RED)}${btn(56.5, 63, 2.5, YELLOW)}${btn(64.5, 63, 2.5, TEAL)}`
    + (lower ?? `${part(rr(43.5, 72.5, 13, 11, 2), shade(body, -0.3), 2.2)}${lines('M50 75.5 v5', YELLOW, 2)}`)
    + lines('M43.5 60.6 h7', shade(trim, 0.5), 1.8)
    + (legs ? feet(37, 63, legs) : '');
}

const CART = '<path d="M22 37 Q22 31 28 31 L72 31 Q78 31 78 37 L78 79 L72 79 L72 88 L28 88 L28 79 L22 79Z"/>';
const FLOPPY = '<path d="M22 37 Q22 32 27 32 L69 32 L78 41 L78 83 Q78 88 73 88 L27 88 Q22 88 22 83Z"/>';
const PAD = '<path d="M14 62 C14 46 24 42 36 42 L64 42 C76 42 86 46 86 62 C86 80 80 89 72 89 C66 89 64 81 58 81 L42 81 C36 81 34 89 28 89 C20 89 14 80 14 62Z"/>';
const PACHI = '<path d="M22 48 Q22 22 50 22 Q78 22 78 48 L78 84 Q78 89 73 89 L27 89 Q22 89 22 84Z"/>';
const VISOR = '<path d="M17 58 Q17 48 27 48 L73 48 Q83 48 83 58 L83 75 Q83 85 73 85 L63 85 Q57 85 55 80 Q50 75 45 80 Q43 85 37 85 L27 85 Q17 85 17 75Z"/>';

export default {
  // ---------- N ----------
  retro_cart: () => ground(50, 30) + cel(CART, GRAY)
    + lines('M31 36 h38 M31 40 h38', shade(GRAY, -0.3), 2.2)
    + part(rr(29, 44, 42, 13, 2.5), '#fff8ec', 2.4)
    + `<path d="M56 45.2 h4 v10.6 h-4Z" fill="${PINK}"/><path d="M60 45.2 h4 v10.6 h-4Z" fill="${YELLOW}"/><path d="M64 45.2 h4 v10.6 h-4Z" fill="${TEAL}"/>${lines('M33 50.5 h17', '#b9bdd0', 2)}`
    + mug(50, 67, { mouth: 'o' }) + gloss(26.5, 50, 1.5, 6, 0, 0.6) + feet(39, 61, GRAY),
  retro_stick: () => ground(50, 32) + cel(rr(18, 64, 64, 25, 8), DARK)
    + lines('M25 68.5 h14', '#6f6796', 2) + btn(30, 78, 4.6, YELLOW) + btn(70, 78, 4.6, TEAL)
    + part('<path d="M47 50 L47 66 L53 66 L53 50Z"/>', GRAY) + part('<path d="M39 70 Q39 60 50 60 Q61 60 61 70Z"/>', '#5a5278')
    + cel('<circle cx="50" cy="36" r="17"/>', RED) + gloss(41, 26.5, 4.6, 2.2, -40)
    + mug(50, 36.5, { gap: 14, eye: 'angry', cheek: '#ffb0b8' }) + feet(30, 70, DARK),
  retro_token: () => ground(52, 26) + cel('<circle cx="54.5" cy="59" r="27.5"/>', '#e39a12')
    + lines('M77.6 49.5 l2.4 -1 M79.4 59 h2 M77.6 68.5 l2.4 1', shade('#e39a12', -0.35), 1.6)
    + cel('<circle cx="48.5" cy="59" r="27.5"/>', '#ffd23a')
    + `<circle cx="48.5" cy="59" r="22.3" fill="none" stroke="#e39a12" stroke-width="2.2"/>`
    + star(48.5, 44.5, 6.4, '#fff3b0') + mug(48.5, 62, { eye: 'wink' }) + gloss(30.6, 41.6, 4.4, 1.5, -46) + feet(41, 57, '#ffd23a'),
  retro_floppy: () => ground(50, 30) + cel(FLOPPY, '#3d7bff')
    + part(rr(34, 32, 29, 17, 2), '#dfe5f0') + `<rect x="51" y="35.5" width="6.5" height="10.5" rx="1.5" fill="${DARK}"/>`
    + part('<path d="M29 88 L29 60 Q29 57 32 57 L68 57 Q71 57 71 60 L71 88Z"/>', '#fff8ec')
    + lines('M33 61.5 h34', '#ff8fc4', 2.6)
    + mug(50, 72.5, { eye: 'dot' }) + gloss(26.5, 44, 1.5, 6, 0, 0.6) + feet(39, 61, '#3d7bff'),
  retro_cassette: () => ground(50, 34) + cel(rr(16, 42, 68, 47, 6), '#efe9ff')
    + part(rr(21, 46, 58, 19, 3), '#ff8fc4') + lines('M24 62 h52', YELLOW, 2.4)
    + mug(50, 52.5, { gap: 20, eye: 'happy', mouth: 'cat', cheek: '#ff4f9a' })
    + part(rr(28, 67, 44, 13, 6.5), GLASS, 2.4) + `<rect x="43" y="70" width="14" height="7" rx="1" fill="#8a5a3c"/>` + reel(36.5, 73.5, 4.6) + reel(63.5, 73.5, 4.6)
    + lines('M31 88 L34 83 L66 83 L69 88', INK, 2) + gloss(19.5, 52, 1.2, 5, 0, 0.7) + feet(30, 70, '#efe9ff'),
  // ---------- R ----------
  retro_handheld: () => ground(50, 27) + cel(rr(26, 22, 48, 67, 8), '#b5d3bd')
    + part(rr(30.5, 26.5, 39, 30, 4), '#5a5278')
    + screen(34.5, 30, 31, 23, { glass: '#b7e07a', glow: '#27502a', gap: 13, r: 2, fy: 1, cheek: '#6fae3f' })
    + btn(35.5, 73, 4.2, PINK) + btn(45.5, 67, 4.2, YELLOW) + dpad(62, 69.5)
    + vents(45, 80.5, 2, 10) + gloss(29, 40, 1.2, 7, 0, 0.6) + feet(39, 61, '#b5d3bd'),
  retro_crt: () => ground(50, 32)
    + cord('M50 40 L35 20', GRAY, 2) + cord('M50 40 L65 20', GRAY, 2) + btn(35, 20, 3, PINK) + btn(65, 20, 3, PINK)
    + part('<path d="M43 39 Q43 33 50 33 Q57 33 57 39Z"/>', DARK)
    + cel(rr(16, 38, 68, 50, 9), '#22c1b4') + lines('M23 41.2 h9', '#8ff0e6', 1.8)
    + screen(21, 43, 44, 39, { r: 9, gap: 17, eye: 'sleepy', mouth: 'o', fy: 0.5 })
    + btn(74.5, 50, 3.8, YELLOW) + btn(74.5, 60.5, 3.8, '#ff8fc4') + vents(70.5, 69, 3, 8)
    + feet(31, 69, '#1a9a90'),
  retro_gamepad: () => ground(50, 34)
    + cord('M50 44 Q50 32 60 33 Q70 34 68 25 Q66 18 58 21', '#8d93a3', 2.6)
    + cel(PAD, '#9b7bff')
    + dpad(27.5, 60) + btn(68.5, 63.5, 3.5, TEAL) + btn(74.5, 56.5, 3.5, YELLOW) + btn(80, 64.5, 3.5, PINK)
    + mug(50, 60.5, { gap: 14, mouth: 'open', bw: 22, cheek: '#ff8fd0' })
    + `<path d="M44.5 76 h3 M52.5 76 h3" fill="none" ${o(3.4, DARK)}/>` + gloss(27, 47, 6, 2, -14),
  retro_vhs: () => ground(50, 35) + cel(rr(13, 40, 74, 49, 5), DARK)
    + [19, 55].map((x, i) => {
      const win = rr(x, 45, 26, 17, 4);
      return part(win, '#d4f4ff', 2.4) + inside(win, `<circle cx="${x + 13}" cy="53.5" r="${i ? 8 : 11}" fill="#6b4a3a"/>`, { w: 2.4 }) + reel(x + 13, 53.5, 5.4);
    }).join('')
    + lines('M48 46 v15 M52 46 v15', '#5a5278', 1.8)
    + part(rr(20, 66, 60, 19, 3), '#fff8ec') + `<path d="M21.3 67.3 h3.2 v16.4 h-3.2Z" fill="${TEAL}"/><path d="M24.5 67.3 h3.2 v16.4 h-3.2Z" fill="${PINK}"/><path d="M27.7 67.3 h3.2 v16.4 h-3.2Z" fill="${YELLOW}"/>`
    + mug(52, 73, { gap: 16, eye: 'cross', mouth: 'o', s: 0.8 }) + lines('M17 43.5 h16', '#6f6796', 1.8) + feet(30, 70, DARK),
  // ---------- SR ----------
  retro_cabinet: () => ground(50, 28)
    + cabinet({ marqArt: star(50, 28, 3.3, PINK, false) + lines('M36 28 h6 M58 28 h6', PINK, 2), scr: { mouth: 'cat' } }),
  retro_boombox: () => ground(50, 35)
    + cord('M26 42 L26 32 Q26 27 31 27 L69 27 Q74 27 74 32 L74 42', '#5a5278', 3.2)
    + cord('M21 41 L12 21', GRAY, 1.8) + btn(12, 21, 2.6, YELLOW)
    + cel(rr(13, 40, 74, 49, 7), GRAY)
    + [28, 72].map((x, i) => cel(`<circle cx="${x}" cy="73" r="11.5"/>`, DARK, { w: 2.8 }) + `<circle cx="${x}" cy="73" r="6.4" fill="#5a5278" ${o(2)}/><circle cx="${x}" cy="73" r="2.4" fill="${i ? TEAL : PINK}"/>`).join('')
    + part(rr(33, 44, 34, 18.5, 3), '#d4f4ff') + mug(50, 51.5, { gap: 14, eye: 'happy', mouth: 'open', s: 0.75, bw: 24 })
    + [42.5, 47.7, 52.9].map((x, i) => `<rect x="${x}" y="66.5" width="4.6" height="5" rx="1" fill="${[PINK, YELLOW, TEAL][i]}" ${o(1.6)}/>`).join('')
    + btn(50, 80, 3.2, '#fff8ec') + gloss(17, 46, 1.3, 4, 0, 0.7)
    + note(80, 27, PINK, true) + note(90, 40, TEAL) + feet(30, 70, GRAY),
  retro_crane: () => {
    const win = rr(28.5, 29.5, 43, 30, 3);
    return ground(50, 28) + cel(rr(24, 18, 52, 71, 6), '#ffd23a')
      + inside(rr(24, 18, 52, 71, 6), `<rect x="24" y="18" width="52" height="9.5" fill="${PINK}"/>`)
      + [32, 41, 50, 59, 68].map((x) => `<circle cx="${x}" cy="23" r="1.5" fill="#fff"/>`).join('')
      + part(win, '#d4f4ff')
      + inside(win, `<path d="M58 29 L66 29 L50 60 L42 60Z" fill="#fff" opacity=".55"/>`
        + btn(36, 54.5, 4.6, PINK) + btn(45.5, 55.5, 4, TEAL) + btn(62, 54.5, 4.8, '#b98cff')
        + `<path d="M36 51 q4 2.5 0 7.5 M62 51 q4 2.5 0 7.5" fill="none" ${o(1.3)}/>`
        + `<path d="M50 29 L50 37" fill="none" ${o(2)}/><rect x="46" y="36" width="8" height="4.5" rx="1.5" fill="${GRAY}" ${o(2)}/><path d="M47.5 40.5 Q41 44 45 50.5 M52.5 40.5 Q59 44 55 50.5 M50 40.5 L50 47.5" fill="none" ${o(2.2)}/>`)
      + part(rr(21, 60.5, 58, 6.5, 3), PINK) + `<path d="M67 61 L67 57" fill="none" ${o(2.2)}/>${btn(67, 56, 2.7, RED)}`
      + mug(50, 74, { eye: 'wink', mouth: 'tongue' }) + gloss(27, 72, 1.3, 4.5, 0, 0.7) + feet(37, 63, '#f5b400');
  },
  // ---------- SSR ----------
  retro_pachinko: () => ground(50, 30) + cel(PACHI, PINK)
    + `<path d="M50 14.5 v-3.5 M42 16 l-2.4 -2.8 M58 16 l2.4 -2.8" fill="none" ${o(1.8)}/>`
    + btn(29, 28.5, 3.6, TEAL) + btn(50, 21.5, 4, YELLOW) + btn(71, 28.5, 3.6, TEAL)
    + part('<circle cx="50" cy="50" r="22.5"/>', '#ffd23a') + cel('<circle cx="50" cy="50" r="19"/>', '#fff8ec', { w: 2.4 })
    + [[42.5, 37], [50, 34.5], [35.5, 44.5], [64.5, 44.5], [50, 66.5], [58.5, 64.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#e39a12" ${o(0.8)}/>`).join('')
    + btn(57.5, 36.5, 2.6, SILVER) + btn(41, 64.5, 2.6, SILVER)
    + mug(50, 49.5, { gap: 16, eye: 'wide', mouth: 'open', s: 0.8, bw: 25 }) + gloss(36.5, 39, 3.6, 1.3, -48, 0.9)
    + btn(36, 73.6, 2.9, SILVER) + btn(42.5, 73, 2.9, SILVER) + btn(49, 73.6, 2.9, SILVER)
    + part(rr(28, 76, 40, 9.5, 4), '#ffd23a') + lines('M32 79.5 h12', '#fff3b0', 1.8)
    + `<circle cx="74" cy="80.5" r="5.6" fill="${SILVER}" ${o(2.4)}/><circle cx="74" cy="80.5" r="2" fill="${DARK}"/>` + feet(36, 62, '#d92b74'),
  retro_visor: () => ground(50, 33)
    + cord('M25 52 Q25 22 50 22 Q75 22 75 52', '#5a5278', 4.4) + part(rr(44, 17.5, 12, 8, 2.5), RED)
    + part(rr(11.5, 56, 9, 17, 3.5), DARK) + part(rr(79.5, 56, 9, 17, 3.5), DARK)
    + cel(VISOR, RED) + lines('M30 51.5 h12', '#ff9aa5', 2)
    + screen(22, 54.5, 56, 19, { r: 8, glass: '#241a45', gap: 24, eye: 'star', mouth: 'cat', fy: 0.6, glow: '#ff8a96' })
    + vents(63, 50.5, 1, 10) + feet(33, 67, DARK),
  // ---------- UR ----------
  retro_gold: () => ground(50, 28)
    + cabinet({ body: '#ffd23a', trim: '#f59a00', marq: '#fff8ec', legs: '#f59a00', lower: star(50, 78.5, 6.2, '#fff3b0'),
      marks: `<path d="M27 70 L37 70 L30 89 L27 89Z M73 70 L63 70 L70 89 L73 89Z" fill="#fff3b0"/>`,
      marqArt: [[39, PINK], [50, '#5ad1ff'], [61, '#7dffb0']].map(([x, c]) => `<path d="M${x} 24.8 L${x + 3.4} 28 L${x} 31.2 L${x - 3.4} 28Z" fill="${c}" ${o(1.3)}/>`).join(''),
      scr: { glow: YELLOW, glass: '#4a1d5e', eye: 'happy', mouth: 'open', s: 0.8 } })
    + `<path d="M40.5 21.5 L39.5 10.5 L45.5 15.5 L50 8 L54.5 15.5 L60.5 10.5 L59.5 21.5Z" fill="${YELLOW}" ${o(2.6)}/><circle cx="50" cy="17" r="1.9" fill="${PINK}" stroke="${INK}" stroke-width="1"/>`
    + sparkle(16, 36, 5.5, '#fff', true) + sparkle(86, 26, 4.5, '#fff', true) + sparkle(87, 76, 3.5, '#fff', true),
  // ---------- SECRET ----------
  retro_phantom: () => `<circle cx="50" cy="53" r="44" fill="#9b7bff" opacity=".2"/><circle cx="50" cy="53" r="34" fill="#8ff5ff" opacity=".3"/>`
    + ground(50, 18)
    + `<g transform="rotate(-6 50 55) translate(0 -5)">${cabinet({ shape: GHOST, body: '#c9f7ff', trim: '#b79bff', marq: '#efe6ff', legs: false,
      marks: '<rect x="18" y="70" width="64" height="8" fill="#dcd4ff"/><rect x="18" y="78" width="64" height="20" fill="#bca6ff"/>',
      lower: lines('M33 74 h8 M59 80 h8', '#fff', 2),
      marqArt: lines('M35 28 l3 -2 l3 4 l3 -4 l3 4 l3 -4 l3 4 l3 -4 l3 4 l3 -2', '#9b7bff', 1.8),
      scr: { glass: '#3d2787', glow: '#9dfff0', echo: '#ff5ad1', glare: 0, gap: 18, cheek: false, eye: 'wide', mouth: 'cat', s: 0.8, fy: -0.5,
        extra: `<rect x="31" y="35.5" width="8" height="2" fill="#ff5ad1"/><rect x="61" y="51" width="9" height="2" fill="#5ad1ff"/><rect x="33" y="52" width="5" height="1.6" fill="#7dffb0"/>` } })}</g>`
    + [[9, 47, 6, '#8ff5ff'], [85, 40, 5, '#ff5ad1'], [84, 66, 7, '#b79bff'], [12, 71, 4.5, '#ff5ad1'], [20, 14, 4, '#b79bff']].map(([x, y, s, c]) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${c}" ${o(1.6)}/>`).join('')
    + sparkle(14, 28, 5.5, '#fff', true) + sparkle(89, 22, 6, '#fff', true) + sparkle(92, 84, 4, '#fff', true),
};
