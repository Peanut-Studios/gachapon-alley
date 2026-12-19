// Series 3: Konbini Snacks. Convenience-store food with faces. There is no single body here (every toy is a
// different snack), so the product line is held together by: one chubby size (about 60 wide, sitting on the shelf),
// one face (F: same eyes, low on the snack), stubby feet, and the same small parts (steam, sticks, bands, crumbs).
import { cel, inside, face, blush, ground, gloss, o, shade, sparkle, star, INK } from '../toykit.js';

const P = (d) => `<path d="${d}"/>`;
const E = (cx, cy, rx, ry = rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
// A thin detail line, and an outlined "tube" (sticks, straws, steam, noodles): ink underneath, color on top.
const ln = (d, color, w = 1.8, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const tube = (d, color, w = 3, k = 4.6) => ln(d, INK, w + k) + ln(d, color, w);
const dots = (pts, color, r = 1.3) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
const part = (d, fill, w = 2.6) => `<path d="${d}" fill="${fill}" ${o(w)}/>`;

// The shared face: same eye size and spacing on every snack.
const F = (cx, cy, eye = 'sparkle', m = 'smile', bg = 32) => face(cx, cy, { gap: 20, s: 0.9, eye, mouth: m, blush: false }) + blush(cx, cy + 5.6, bg);
const feet = (fill, x1 = 38, x2 = 62, y = 88.8) => [x1, x2].map((x) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.4" fill="${fill}" ${o(2.6)}/>`).join('');
const hands = (fill, x1, x2, y) => [x1, x2].map((x) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="4.2" fill="${fill}" ${o(2.6)}/>`).join('');
const steam = (x, y, h = 9) => tube(`M${x} ${y} q-5 ${-h / 2} 0 ${-h} q5 ${-h / 2} 0 ${-h}`, '#fff', 2.6, 3.4);
// A wrapper band or stripe across a shape (labels, cup stripes).
const band = (shape, y, h, fill) => inside(shape, `<rect x="0" y="${y}" width="100" height="${h}" fill="${fill}" ${o(2.4)}/>`);
const drop = (x, y) => part(`M${x} ${y} Q${x - 3.4} ${y + 5.5} ${x} ${y + 7.5} Q${x + 3.4} ${y + 5.5} ${x} ${y}Z`, '#7fd8ff', 1.6);
const frost = (x, y, r = 4) => tube(`M${x - r} ${y} L${x + r} ${y} M${x} ${y - r} L${x} ${y + r} M${x - r * 0.6} ${y - r * 0.6} L${x + r * 0.6} ${y + r * 0.6} M${x + r * 0.6} ${y - r * 0.6} L${x - r * 0.6} ${y + r * 0.6}`, '#9be4ff', 1.4, 2.4);
const rays = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="41" fill="#ffe14d" opacity=".35"/>`
  + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M${cx} ${cy} L${cx - 4} ${cy - 46} L${cx + 4} ${cy - 46}Z" fill="#fff3b0" opacity=".7" transform="rotate(${a} ${cx} ${cy})"/>`).join('');

// ---------- shapes ----------
const RICE = P('M50 22 Q59 22 65 33 L83 68 Q90 88 68 89 L32 89 Q10 88 17 68 L35 33 Q41 22 50 22Z');
const DOME = P('M15 70 C15 46 31 34 50 34 C69 34 85 46 85 70 C85 85 72 90 50 90 C28 90 15 85 15 70Z');
const CRUST = P('M15.5 64 C17 45 31 34 50 34 C69 34 83 45 84.5 64 Q78 58 71 61 Q64 56 57 59 Q50 55 43 59 Q36 56 29 61 Q22 58 15.5 64Z');
const PUD = P('M31 41 Q50 36 69 41 Q72.5 42 73 46 L81 78 Q82 84 76 85 Q50 90 24 85 Q18 84 19 78 L27 46 Q27.5 42 31 41Z');
const SLAB_T = P('M22 39 Q22 34 27 34 L73 34 Q78 34 78 39 L78 49 Q78 52 75 52 L25 52 Q22 52 22 49Z');
const SLAB_B = P('M21 62 Q21 59 24 59 L76 59 Q79 59 79 62 L80 84 Q80 89 75 89 L25 89 Q20 89 20 84Z');
const NIKU = P('M15 74 C15 55 29 42 43 37 Q50 29 57 37 C71 42 85 55 85 74 C85 86 71 90 50 90 C29 90 15 86 15 74Z');
const FISH = P('M14 66 C14 51 27 43 43 43 C57 43 66 50 72 58 L84 47 Q88 45 88 50 L85 66 L88 82 Q88 87 84 85 L72 75 C66 83 57 90 43 90 C27 90 14 81 14 66Z');
const MOCHI = P('M16 68 C16 50 30 41 50 41 Q54 41 58 42.5 Q56 51 64 52 Q64 60 72 59.5 Q73 66 81 64.5 Q84 66 84 68 C84 84 70 90 50 90 C30 90 16 84 16 68Z');
const CARTON = P('M24 46 L76 46 L76 85 Q76 89 72 89 L28 89 Q24 89 24 85Z');
const BOTTLE = P('M43 24 Q37 31 43 38 Q45 40 45 43 Q29 47 28 60 L28 82 Q28 89 35 89 L65 89 Q72 89 72 82 L72 60 Q71 47 55 43 Q55 40 57 38 Q63 31 57 24Z');
const CUP = P('M24 50 L76 50 L71 85 Q70.5 89 66 89 L34 89 Q29.5 89 29 85Z');
const WALL = P('M13 60 L87 60 L85 85 Q84.5 90 80 90 L20 90 Q15.5 90 15 85Z');
const WELL = P('M26 39 L74 39 L80 57 L20 57Z');
const POT = P('M14 59 Q50 72 86 59 Q88 80 77 87 Q70 90 50 90 Q30 90 23 87 Q12 80 14 59Z');
const GLASS = P('M24 42 L76 42 Q77 62 62 75 Q58 79 50 79 Q42 79 38 75 Q23 62 24 42Z');
const ROLL = P('M14 70 Q14 58 26 58 L74 58 Q86 58 86 70 L86 76 Q86 90 72 90 L28 90 Q14 90 14 76Z');

// One coil of soft serve, with cream stripes at the given x positions.
function coil(x1, x2, y1, y2, stripes, rot = 0) {
  const shape = P(`M${x1} ${(y1 + y2) / 2} Q${x1} ${y1} 50 ${y1} Q${x2} ${y1} ${x2} ${(y1 + y2) / 2} Q${x2} ${y2} 50 ${y2} Q${x1} ${y2} ${x1} ${(y1 + y2) / 2}Z`);
  return `<g transform="rotate(${rot} 50 ${y2})">${cel(shape, '#a5d65a')}${inside(shape, stripes.map((x) => ln(`M${x} ${y1 - 2} L${x + 7} ${y2 + 2}`, '#f1f6cf', 4.4)).join(''))}</g>`;
}
const crescent = (cx, cy, r) => `M${cx + r * 0.5} ${cy - r * 0.866} A${r} ${r} 0 1 0 ${cx + r * 0.866} ${cy + r * 0.5} A${r * 0.8} ${r * 0.8} 0 0 1 ${cx + r * 0.5} ${cy - r * 0.866}Z`;
const dango = (cx, cy, fill, eye, m) => cel(E(cx, cy, 14.5), fill) + gloss(cx - 6, cy - 8, 3.4, 1.6, -30, 0.7)
  + face(cx, cy + 1, { gap: 12, r: 3.1, s: 0.7, eye, mouth: m, blush: false }) + blush(cx, cy + 5.4, 20, { rx: 2.6, ry: 1.6 });
const skewer = (x, rot, food) => `<g transform="rotate(${rot} ${x} 58)">${tube(`M${x} 60 L${x} 20`, '#e8c48a', 2.2, 3.6)}${food}</g>`;

export default {
  // ---------- N ----------
  konbini_onigiri: () => ground(50, 32) + cel(RICE, '#fffdf5')
    + inside(RICE, `${part('M34 74 Q50 70 66 74 L67 95 L33 95Z', '#23303a')}${ln('M38 78 Q44 76 50 76', '#4a6170', 2)}`)
    + ln('M47 31 l4 -1 M57 41 l2 3 M40 44 l3 -2 M71 63 l1 3 M26 67 l2 -3', '#d6cdb8', 2)
    + feet('#fffdf5', 28, 72) + F(50, 58, 'sparkle', 'cat'),
  konbini_melonpan: () => ground(50, 32) + cel(DOME, '#ffe9b0')
    + inside(DOME, cel(CRUST, '#f2c14e') + inside(CRUST, [8, 22, 36, 50, 64, 78, 92].map((x) => ln(`M${x} 28 L${x + 26} 70 M${x} 28 L${x - 26} 70`, '#c9952a', 2.2)).join(''), { w: 2.6 }))
    + dots([[36, 44], [50, 38.5], [64, 44], [29, 54], [71, 54], [50, 50.5]], '#fff', 1.4) + gloss(33, 43, 5, 2, -35, 0.6)
    + feet('#ffe9b0') + F(50, 73, 'dot', 'flat'),
  konbini_pudding: () => ground(50, 37) + cel(E(50, 86, 36, 6), '#f4f8ff')
    + `<g transform="rotate(-4 50 88)">${cel(PUD, '#ffd95e')}`
    + inside(PUD, `${part('M15 30 L85 30 L85 50 Q80 57 75 51 Q70 46 65 51 Q60 59 55 51 Q50 46 45 51 Q40 58 35 51 Q30 46 25 52 Q20 57 15 50Z', '#9c4f1c', 2.4)}${gloss(40, 44.5, 6, 1.8, -8, 0.5)}`)
    + `${F(50, 68, 'sparkle', 'none')}${ln('M44.6 74.6 q1.8 -2.6 3.6 0 t3.6 0 t3.6 0', INK, 2.2)}</g>`
    + drop(76, 50) + ln('M12.5 60 q-3 5 0 10 M87.5 56 q3 5 0 10', INK, 2, 'opacity=".55"'),
  konbini_sando: () => ground(50, 32)
    + cel(SLAB_T, '#fffaf0') + inside(SLAB_T, `<rect x="0" y="30" width="100" height="7.4" fill="#e3a556"/>`)
    + cel(SLAB_B, '#fffaf0')
    + cel(P('M19 61 Q13 57 18 52 Q17 46 24 47 Q28 44 33 47 Q39 44 44 47 Q50 44 56 47 Q61 44 67 47 Q72 44 76 47 Q83 46 82 52 Q87 57 81 61 Q78 64 72 62 Q66 65 60 62 Q55 65 50 62 Q44 65 39 62 Q33 65 28 62 Q23 64 19 61Z'), '#ffd84d')
    + dots([[27, 53], [42, 55.5], [57, 52.5], [72, 55]], '#fffdf5', 2.6) + dots([[35, 52], [50, 57], [65, 56.5], [78, 53]], '#f0a81e', 1.5)
    + feet('#fffaf0') + F(50, 75, 'happy', 'smile'),
  konbini_nikuman: () => ground(50, 32) + steam(28, 36) + steam(73, 33, 8)
    + cel(NIKU, '#fffaf0', { dark: '#e3d6c2' })
    + ln('M50 35 Q49 43 44 49 M50 35 Q53 43 59 47 M46 37 Q40 41 35 49 M54 37 Q61 40 67 48', '#cdb99c', 2.2)
    + feet('#fffaf0') + F(50, 72, 'sparkle', 'open'),
  // ---------- R ----------
  konbini_taiyaki: () => ground(49, 34) + part('M35 47 Q46 31 61 41 L60 51Z', '#d48a2a', 3.2)
    + cel(FISH, '#eba63e')
    + inside(FISH, ln('M55 45 Q49 66 55 88', '#b06c16', 2.4)
      + [[58, 54], [65, 54], [61.5, 61], [68.5, 61], [58, 68], [65, 68], [61.5, 75], [68.5, 75], [58, 82]].map(([x, y]) => ln(`M${x} ${y} q3.5 5 7 0`, '#b06c16', 2)).join('')
      + ln('M77 62 L84 53 M78 66 L85 66 M77 70 L84 80', '#b06c16', 2.2))
    + gloss(27, 51, 5, 2, -30, 0.6) + part('M40 84 Q46 93 54 86Z', '#d48a2a') + F(35, 66, 'sparkle', 'o', 30),
  konbini_dango: () => ground(42, 30) + tube('M15 91 L84 15', '#e8c48a', 2.6, 4)
    + dango(69, 31, '#ff9ec0', 'happy', 'smile') + dango(50, 52, '#fffdf5', 'sparkle', 'cat') + dango(31, 73, '#a5d65a', 'sleepy', 'smile'),
  konbini_mochiice: () => ground(50, 32) + tube('M37 46 L29 22', '#ff6b9a', 3, 5) + part('M24 24 L33 20.5 L31 15 L22 18.5Z', '#ff6b9a')
    + cel(E(53, 65, 27, 20.5), '#ffb3cf') + gloss(70, 52.5, 2.4, 1.2, 40, 0.8)
    + cel(MOCHI, '#e3f2ff', { dark: '#b5d3f0' }) + gloss(30, 52, 5, 2, -40, 0.8)
    + frost(17, 40, 4.5) + frost(87, 80, 3.5)
    + feet('#e3f2ff') + F(46, 71, 'sleepy', 'smile'),
  konbini_milk: () => ground(50, 30) + tube('M58 36 L64 19 L75 16', '#fff', 3, 5) + ln('M59.5 31 L61 27 M63.5 20.5 L64 19 L66 18.4 M71 17.1 L73 16.5', '#ff6b9a', 3)
    + hands('#fffaf5', 21, 79, 68)
    + cel(P('M24 46 L33 31 L67 31 L76 46Z'), '#ffc4d9') + cel(P('M33 24 L67 24 L67 31 L33 31Z'), '#fffaf5', { w: 2.8 })
    + cel(CARTON, '#fffaf5')
    + inside(CARTON, part('M20 40 L80 40 L80 57 Q72 63 64 57 Q56 51 48 57 Q40 63 32 57 Q27 54 20 58Z', '#ff8fb8', 2.4))
    + part('M44.5 36 Q50 33 55.5 36 Q56 41 50 44.5 Q44 41 44.5 36Z', '#ff4d6d', 2) + part('M46 35 L50 37 L54 35 L50 32.5Z', '#5cc95c', 1.6) + dots([[48, 39.5], [52, 39.5], [50, 42]], '#ffe14d', 0.8)
    + feet('#fffaf5') + F(50, 72, 'sparkle', 'open'),
  // ---------- SR ----------
  konbini_ramune: () => ground(50, 27)
    + part('M68 30 a3.4 3.4 0 1 0 .1 0Z M77 20 a2.4 2.4 0 1 0 .1 0Z M26 40 a2.6 2.6 0 1 0 .1 0Z', '#eafcff', 1.8)
    + cel(BOTTLE, '#8fe6ee', { dark: '#5cc6d8' })
    + inside(BOTTLE, dots([[34, 62], [66, 61], [42, 64], [58, 64.5], [50, 61.5], [34, 81], [66, 83], [50, 46.5]], '#fff', 1.7) + gloss(33, 70, 1.8, 9, 0, 0.75))
    + band(BOTTLE, 49.5, 7, '#ff6b9a') + dots([[38, 53], [46, 53], [54, 53], [62, 53]], '#fff', 1.2)
    + `<circle cx="50" cy="31.5" r="4.8" fill="#fff" ${o(2)}/>${ln('M48 30.5 Q50 28.5 52 31', '#3d7bff', 1.8)}`
    + cel(P('M39 17 Q39 14 42 14 L58 14 Q61 14 61 17 L61 23 Q61 25 59 25 L41 25 Q39 25 39 23Z'), '#3d7bff', { w: 2.8 })
    + feet('#8fe6ee', 39, 61) + F(50, 74, 'sparkle', 'grin'),
  konbini_ramen: () => ground(50, 30) + steam(47, 28, 7)
    + part('M26 46 Q11 41 13 27 Q15 20 25 23 Q23 34 33 41Z', '#e4eaf5') + part('M13.5 26 Q15 20 25 23 L24.5 27.5Z', '#e8344e', 2.2)
    + tube('M61 42 L82 13', '#e8c48a', 2.2, 3.6) + tube('M67 43 L88 17', '#e8c48a', 2.2, 3.6)
    + cel(P('M25 47 Q22 38 31 37 Q33 31 41 34 Q47 29 54 34 Q61 30 66 36 Q77 36 75 47Z'), '#ffd66b')
    + ln('M31 42 q4 -4 8 0 t8 0 M52 40 q4 -4 8 0 t8 0', '#d99a1e', 2) + `<circle cx="41" cy="38.5" r="4.6" fill="#fff" ${o(2)}/>${ln('M39.5 38.5 q1.5 -2 3 0 q-1.5 1.6 -1.5 0', '#ff6b9a', 1.5)}` + dots([[52, 36], [58, 38], [34, 38]], '#5cc95c', 1.5)
    + cel(CUP, '#fffaf0') + band(CUP, 54, 6, '#e8344e') + band(CUP, 84, 8, '#e8344e')
    + cel(P('M21 46 Q21 43.5 23.5 43.5 L76.5 43.5 Q79 43.5 79 46 L79 49 Q79 51.5 76.5 51.5 L23.5 51.5 Q21 51.5 21 49Z'), '#fffaf0', { w: 2.8 })
    + feet('#fffaf0') + F(50, 71, 'cross', 'open'),
  konbini_softcream: () => ground(50, 26)
    + tube('M65 33 L77 16', '#c98d54', 4, 4.6) + ln('M67 30 l3 2 M70.5 25 l3 2 M74 20 l3 2', '#8c5a2e', 1.6)
    + cel(P('M30 66 L70 66 L62.5 86 Q61.5 89 58 89 L42 89 Q38.5 89 37.5 86Z'), '#f0b35a') + ln('M40 72 L47 88 M50 72 L55 88 M60 72 L46 88 M50 72 L41 82 M66 72 L57 84', '#c07f2a', 1.8)
    + cel(P('M29 61 L71 61 Q74 61 74 64 L74 67 Q74 70 71 70 L29 70 Q26 70 26 67 L26 64 Q26 61 29 61Z'), '#f0b35a', { w: 2.8 })
    + coil(21, 79, 43, 66, [21, 71]) + coil(28, 72, 32, 49, [32, 46, 60], -3) + coil(36, 64, 23, 38, [39, 52], 3)
    + cel(P('M42 27 Q42 15 54 14 Q60 14 58 18 Q52 19 57 27Z'), '#a5d65a')
    + gloss(36, 36, 4, 1.6, -20, 0.7) + gloss(43, 26.5, 3, 1.3, -20, 0.7)
    + F(50, 56, 'happy', 'tongue'),
  // ---------- SSR ----------
  konbini_bento: () => ground(50, 35)
    + cel(P('M24 36 L29 19 Q30 16 33 16 L67 16 Q70 16 71 19 L76 36Z'), '#2b2440') + dots([[50, 21.5], [46.4, 24.2], [53.6, 24.2], [47.8, 28.4], [52.2, 28.4]], '#ffd23a', 2.5) + dots([[50, 25.4]], '#e8344e', 1.4)
    + cel(P('M23 34 L77 34 Q80 34 81 37 L87 60 L13 60 L19 37 Q20 34 23 34Z'), '#2b2440')
    + `<path d="M26 39 L74 39 L80 57 L20 57Z" fill="#8fd957"/>`
    + inside(WELL, `<path d="M18 37 L50 37 L50 59 L18 59Z" fill="#fffdf5"/>${ln('M50 38 L50 58', INK, 2.2)}`
      + ln('M27 43 l2 -1 M42 44 l2 1 M26 52 l2 1 M43 53 l2 -1', '#d6cdb8', 1.6) + `<circle cx="35.5" cy="48" r="4.4" fill="#e8344e" ${o(2)}/><circle cx="34.2" cy="46.6" r="1.2" fill="#ffb3c0"/>`
      + part('M54 41 L61 41 L61.6 48 L53.6 48Z', '#ffd84d', 2) + part('M63 41 L70 41 L71 48 L63.4 48Z', '#ffd84d', 2) + ln('M56 44.5 q1.6 -2 3 0 M65.4 44.5 q1.6 -2 3 0', '#d99a1e', 1.4)
      + star(58.5, 52.6, 3.6, '#ff9a3d', true)
      + part('M67 57 L67 53 Q67 49 71.5 49 Q76 49 76 53 L76 57 L73.7 55 L71.5 57 L69.3 55Z', '#ff5a4d', 2) + dots([[70, 52.6], [73, 52.6]], INK, 0.9), { w: 2.6 })
    + cel(WALL, '#e8344e') + ln('M17 65 L83 65 M19.5 85.5 L80.5 85.5', '#ffd23a', 1.8) + gloss(22, 71, 2, 4.5, 8, 0.5)
    + F(50, 74.5, 'sparkle', 'cat'),
  konbini_oden: () => ground(50, 36) + steam(16, 52, 7) + steam(87, 50, 6)
    + part('M10 62 Q8 62 8 65 L8 68 Q8 71 11 71 L20 71 L20 62Z M90 62 Q92 62 92 65 L92 68 Q92 71 89 71 L80 71 L80 62Z', '#a85a2c')
    + cel(E(50, 58, 36, 8.5), '#8a4a26') + `<ellipse cx="50" cy="58" rx="30.5" ry="5.6" fill="#f5c869" ${o(2.4)}/>`
    + skewer(32, -10, part('M32 21 L42 39 L22 39Z', '#a3a9b5') + dots([[30, 33], [35, 35.5], [32, 28], [27, 36.5]], '#5d6472', 1))
    + skewer(50, 0, cel(E(50, 34, 10, 8.5), '#fff3c4', { w: 2.6 }) + ln('M44 33 Q50 29 56 33', '#e2cf8c', 1.8))
    + skewer(68, 10, cel(E(68, 31, 7.6, 9.6), '#f0c088', { w: 2.6 }) + gloss(65.5, 27, 2.4, 1.3, -30, 0.7))
    + cel(POT, '#cf7a40') + inside(POT, ln('M10 82 Q20 78 28 82 Q36 86 44 82 Q52 78 60 82 Q68 86 76 82 Q84 78 92 82', '#8a4a26', 2.4) + `<path d="M10 82 Q20 78 28 82 Q36 86 44 82 Q52 78 60 82 Q68 86 76 82 Q84 78 92 82 L92 95 L10 95Z" fill="#a85a2c" opacity=".7"/>`)
    + gloss(24, 71, 2.2, 4.5, 14, 0.5) + F(50, 74.5, 'sleepy', 'smile'),
  // ---------- UR ----------
  konbini_parfait: () => ground(50, 22)
    + part(crescent(66, 25, 10), '#ffd23a', 2.8)
    + tube('M35 40 L33 30', '#ffd23a', 2, 3.6) + star(32, 25, 8, '#ffe14d', true, -10)
    + cel(P('M35 45 Q35 28 50 28 Q65 28 65 45Z'), '#3b4bd8') + dots([[43, 35], [55, 33], [59, 40], [49, 40]], '#ffe14d', 1.3) + gloss(42.5, 32.5, 3.6, 1.5, -30, 0.5)
    + cel(P('M22 44 Q20 37 27 36.5 Q30 32 35 35.5 Q41 35 40 41 L41 44Z'), '#fffdf5', { w: 2.6 }) + cel(P('M59 44 Q58 38 64 37.5 Q69 34 73 37.5 Q80 37 78 44Z'), '#fffdf5', { w: 2.6 })
    + cel(P('M45 78 L55 78 L55 86 L45 86Z'), '#ffd23a', { w: 2.8 }) + cel(P('M31 88 Q31 84.5 38 84.5 L62 84.5 Q69 84.5 69 88 Q69 91 62 91 L38 91 Q31 91 31 88Z'), '#ffd23a', { w: 2.8 })
    + cel(GLASS, '#efe9ff')
    + inside(GLASS, `<path d="M20 40 L80 40 L80 48 Q72 51 65 48 Q57 45 50 48 Q43 51 35 48 Q27 45 20 48Z" fill="#2f3fb0"/><path d="M20 67 Q30 64 40 67 Q50 70 60 67 Q70 64 80 67 L80 72 L20 72Z" fill="#ffc93a"/><path d="M20 72 L80 72 L80 82 L20 82Z" fill="#3a2a8c"/>`
      + dots([[30, 45], [44, 44.5], [58, 45], [70, 44.5], [45, 75.5], [55, 74.5]], '#ffe14d', 1) + gloss(29.5, 56, 1.6, 7, -6, 0.8))
    + F(50, 56, 'wink', 'cat', 30)
    + sparkle(13, 40, 5, '#fff', true) + sparkle(87, 54, 4.5, '#fff', true) + sparkle(19, 74, 3.5, '#fff', true),
  // ---------- SECRET ----------
  konbini_yakisoba: () => rays(50, 56) + ground(50, 34)
    + cel(P('M20 60 L20 52 Q20 41 33 41 L67 41 Q80 41 80 52 L80 60Z'), '#d48a2a')
    + hands('#f2ad4e', 13, 87, 71) + cel(ROLL, '#f2ad4e') + gloss(22, 68, 2, 4, 10, 0.6)
    + cel(P('M17 60 Q12 53 20 51 Q19 44 28 46 Q32 39 39 44 Q45 38 51 44 Q58 38 63 44 Q70 39 73 46 Q82 44 80 51 Q88 54 83 60 Q79 64 74 61 Q69 65 63 61 Q57 65 51 61 Q45 65 39 61 Q33 65 28 61 Q22 64 17 60Z'), '#e09a3e')
    + ln('M21 56 q4 -5 8 0 t8 0 M60 56 q4 -5 8 0 t8 0 M27 50 q3 -4 7 0 t7 0 M58 49 q3 -4 7 0 t7 0 M40 58 q4 -4 8 0 t8 0', '#a8641a', 2)
    + ln('M43 51 l5 2 M48 48 l4 -2 M52 53 l5 -1 M55 48 l3 2 M45 55 l4 -1', '#e8344e', 3) + dots([[27, 54], [36, 47.5], [66, 53], [73, 49.5], [34, 57.5]], '#5cc95c', 1.4)
    + `<g transform="rotate(10 50 34)">${part('M40 41 L38 25 L45 32 L50 21 L55 32 L62 25 L60 41Z', '#ffe14d')}<circle cx="50" cy="34.5" r="2" fill="#ff3d8b" stroke="${INK}" stroke-width="1"/></g>`
    + feet('#f2ad4e') + F(50, 74, 'star', 'open')
    + sparkle(13, 30, 5.5, '#fff', true) + sparkle(89, 24, 6, '#fff', true) + sparkle(91, 80, 4, '#fff', true) + sparkle(10, 86, 3.5, '#fff', true),
};
