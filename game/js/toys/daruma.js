// Series 2: Daruma Gang. One fat egg-round daruma doll with a cream face window, bold brows and a gold belly charm;
// every toy is that doll in a different paint job, costume and mood.
import { cel, inside, eyes, mouth, blush, ground, gloss, o, shade, sparkle, star, INK } from '../toykit.js';

const BODY_D = 'M50 25 C72 25 85 44 85 64 C85 82 71 91 50 91 C29 91 15 82 15 64 C15 44 28 25 50 25Z';
const BODY = `<path d="${BODY_D}"/>`;
const WIN_D = 'M50 38.5 Q57 34.5 64.5 37 C72 40 75 48 74 55 C73 65 62 70 50 70 C38 70 27 65 26 55 C25 48 28 40 35.5 37 Q43 34.5 50 38.5Z';
const WINDOW = `<path d="${WIN_D}"/>`;
const ARCS_D = 'M27 68 Q27 81 38 90 M20.5 64 Q19 81 30 93 M73 68 Q73 81 62 90 M79.5 64 Q81 81 70 93';
const GOLD = '#ffd23a'; const CREAM = '#fff3df'; const RED = '#e8342f'; const HAIR = '#2a2138';
const EY = 54; // eye line

const line = (d, color, w = 2.6, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
// A colored stroke with an ink outline (twigs, cords, rings).
const rope = (d, color, w = 3, extra = '') => `<path d="${d}" fill="none" ${o(w + 4.6)} ${extra}/>${line(d, color, w, extra)}`;
const BROWS = {
  bold: 'M31.5 46.5 Q37 41.5 44 44.5 M68.5 46.5 Q63 41.5 56 44.5',
  angry: 'M31 43 L44 47.5 M69 43 L56 47.5',
  worry: 'M31.5 47 L43.5 43.5 M68.5 47 L56.5 43.5',
  flat: 'M32 44.5 L44 45 M68 44.5 L56 45',
};
// The gold belly charm.
const emblem = (fill = GOLD, mark = shade(fill, -0.32)) => `<circle cx="50" cy="80.5" r="6.5" fill="${fill}" ${o(2.2)}/>${line('M47.4 81.6 Q46.8 77.6 50.4 77.6 Q53.4 78 52.8 81 Q52 83.4 49.8 82', mark, 1.6)}`;
// A band wrapped around the body (clip it with `over`). The middle sits `bend` lower than the ends.
const band = (y, h, bend, fill) => `<path d="M8 ${y} Q50 ${y + bend * 2} 92 ${y} L92 ${y + h} Q50 ${y + h + bend * 2} 8 ${y + h}Z" fill="${fill}" ${o(2.4)}/>`;
// Knot and two flying tails of a headband, at the right edge of the head.
const tails = (fill, y = 0) => `<g transform="translate(0 ${y})"><path d="M75 33 L89 24 L92 30.5 L77.5 37Z" fill="${fill}" ${o(2.4)}/><path d="M76 35.5 L93 38 L91.5 44.5 L76.5 39.5Z" fill="${fill}" ${o(2.4)}/><circle cx="76" cy="35.5" r="3.4" fill="${fill}" ${o(2.4)}/></g>`;

// The doll. opts: body / dark (paint and its rim), skin + win (the face window), lines (side stripes color or false),
// marks (drawn inside the body, under the face), over (clipped to the body, over the face), under (behind the body),
// belly (the charm), eye / mouth / brow (mouth may be raw SVG), cheeks, faceArt (replaces brows, eyes and mouth)
function daruma({ body = RED, dark, skin = CREAM, win = WINDOW, lines = GOLD, marks = '', over = '', under = '', belly = emblem(),
  eye = 'sparkle', mouth: m = 'smile', brow = 'bold', browColor = INK, r = 4.6, gap = 22, cheeks = true, faceArt } = {}) {
  const f = faceArt ?? ((brow ? line(BROWS[brow], browColor, 3.4) : '') + eyes(50, EY, { gap, r, style: eye })
    + (m[0] === '<' ? m : m === 'none' ? '' : mouth(50, EY + r * 1.5, m, 0.9)));
  return ground(50, 31) + under
    + cel(BODY, body, dark ? { dark } : {})
    + inside(BODY, (lines ? line(ARCS_D, lines) : '') + marks)
    + gloss(38, 30.5, 7, 2.4, -18, 0.6)
    + cel(win, skin, { w: 2.6, dx: -2, dy: -2.5 })
    + f + (cheeks ? blush(50, EY + 6.5, 35, { rx: 3.8, ry: 2.2 }) : '')
    + belly
    + (over ? inside(BODY, over) : '');
}

// Five-petal cherry blossom. w = 0 leaves it without an outline (for prints on the body).
function blossom(cx, cy, r, fill = '#ffe3ef', mid = GOLD, w = 2.2) {
  const pet = (attrs) => [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${cx}" cy="${cy - r * 0.55}" rx="${r * 0.42}" ry="${r * 0.5}" transform="rotate(${a} ${cx} ${cy})" ${attrs}/>`).join('');
  return (w ? pet(`fill="${fill}" ${o(w)}`) : '') + pet(`fill="${fill}"`) + `<circle cx="${cx}" cy="${cy}" r="${r * 0.24}" fill="${mid}"/>`;
}
// A coin with a square hole.
const coin = (cx, cy, r, rot = 0) => `<g transform="rotate(${rot} ${cx} ${cy})"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffe06a" ${o(2.2)}/><circle cx="${cx}" cy="${cy}" r="${r * 0.68}" fill="none" stroke="#e89a00" stroke-width="1.3"/><rect x="${cx - r * 0.24}" y="${cy - r * 0.24}" width="${r * 0.48}" height="${r * 0.48}" fill="#c98200" ${o(1.2)}/><circle cx="${cx - r * 0.45}" cy="${cy - r * 0.5}" r="${r * 0.14}" fill="#fff"/></g>`;
// A glowing tube: soft halo, color, white core.
const neon = (d, color, w = 1.8, extra = '') => line(d, color, w + 3.6, `opacity=".3" ${extra}`) + line(d, color, w, extra) + line(d, '#fff', w * 0.3, `opacity=".85" ${extra}`);
const seven = (x, y) => { const d = `M${x - 2.8} ${y - 3.4} L${x + 2.8} ${y - 3.4} L${x - 0.6} ${y + 3.8}`; return line(d, INK, 4.4) + line(d, RED, 2.2); };
const RAINBOW = ['#ff4d6d', '#ff9a3d', '#ffe14d', '#5fe08a', '#4dd2ff', '#5a7bff', '#b06bff'];

export default {
  // ---------- N ----------
  daruma_red: () => daruma(),
  daruma_blue: () => daruma({ body: '#3d7bff',
    // one eye painted, one still blank
    faceArt: line(BROWS.flat, INK, 3.4) + eyes(50, EY, { gap: 22, r: 4.6 }) + `<ellipse cx="61" cy="${EY}" rx="5" ry="6" fill="#fff" ${o(2.4)}/>` + mouth(50, 61.5, 'flat', 0.8),
    over: band(38, 5.5, -8.5, '#fff') + `<circle cx="50" cy="32.2" r="2.3" fill="${RED}"/>` }) + tails('#fff'),
  daruma_sleepy: () => daruma({ body: '#c9b5ff', lines: '#fff', belly: emblem('#fff6c9', '#b99cf0'), eye: 'sleepy', mouth: 'o', brow: 'worry' })
    // floppy nightcap and a snore
    + cel('<path d="M30 30 Q31 10 53 9 Q78 8 88 30 Q78 21 68 24.5 Q71 27 71 30 Q50 20 30 30Z"/>', '#6f7dff')
    + `<circle cx="44" cy="17" r="1.6" fill="${GOLD}"/><circle cx="58" cy="15" r="1.6" fill="${GOLD}"/><circle cx="73" cy="19" r="1.6" fill="${GOLD}"/>`
    + cel('<path d="M27 30.5 Q50 19 73 30.5 Q75 34 72 36 Q50 25.5 28 36 Q25 34 27 30.5Z"/>', '#ffffff', { dark: '#d9d2f5', w: 2.6 })
    + cel('<circle cx="88" cy="33" r="5"/>', '#ffffff', { dark: '#d9d2f5', w: 2.6 })
    + line('M8 10 L17 10 L8 20 L17 20 M19 24 L25 24 L19 31 L25 31', '#6a4fd0', 2.4),
  daruma_matcha: () => daruma({ body: '#86bd4b', lines: '#e6f5b8', belly: emblem('#e6f5b8', '#6c9c36'), eye: 'dot', brow: 'flat',
    mouth: line('M45.5 61.5 Q47.8 59.3 50 61.5 Q52.2 63.7 54.5 61.5', INK, 2.2) })
    // a tea sprout: it grows on you
    + rope('M50 27 Q49 21 50 16', '#4f9d3a', 1.8)
    + cel('<path d="M50 17.5 Q43 4 28 8 Q33 23 50 17.5Z"/>', '#5fc24a') + cel('<path d="M50 16.5 Q56 6 69 9 Q66 21 50 16.5Z"/>', '#5fc24a')
    + line('M46 15.5 Q40 11 33 10.5 M54 14.5 Q59 11.5 64 11.5', '#3f8f2e', 1.5),
  daruma_lemon: () => daruma({ body: '#ffe24a', dark: '#f2bd1f', lines: '#fff7b8', belly: emblem('#fffbe0', '#e8b800'), eye: 'cross', brow: 'worry',
    mouth: mouth(50, 61, 'o', 0.75) })
    // a lemon wheel worn like a beret
    + `<g transform="rotate(18 70 27)"><circle cx="70" cy="27" r="12.5" fill="#ffd21f" ${o()}/><circle cx="70" cy="27" r="9" fill="#fffbd0"/>`
    + line('M70 19 L70 35 M63 23 L77 31 M63 31 L77 23', '#ffd21f', 1.7) + `<circle cx="70" cy="27" r="1.6" fill="#fff"/></g>` + gloss(64, 19.5, 3.4, 1.3, -30, 0.8),
  // ---------- R ----------
  daruma_sakura: () => daruma({ body: '#ff9fc6', lines: false, belly: blossom(50, 80.5, 7.4, '#fff', GOLD), eye: 'happy', mouth: 'open',
    marks: [[22, 60, 5], [79, 56, 5], [31, 85, 4.4], [70, 86, 4.4], [64, 30, 3.6]].map(([x, y, r]) => blossom(x, y, r, '#ffd3e6', '#ff7aa8', 0)).join('') })
    + blossom(30, 27, 10.5) + blossom(72, 22, 6)
    + `<path d="M87 37 Q93 40 90 47 Q84 44 87 37Z" fill="#ffd3e6" ${o(2)}/>`,
  daruma_punk: () => daruma({ body: '#44316b', lines: false, belly: '', brow: 'angry', mouth: 'tongue',
    under: cel('<path d="M40 32 L33 17 L42.5 21 L41 5 L50 15 L56 2 L59 15 L69 8 L64 22 L72 21 L62 32Z"/>', '#b8ff3d'),
    // studded belt
    over: band(69, 7.5, 7.5, '#120d1c') + [[24, 77.4], [37, 79.6], [50, 80.3], [63, 79.6], [76, 77.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#eef1fa" ${o(1.3)}/>`).join('') })
    + `<circle cx="32.5" cy="42.5" r="2" fill="none" stroke="${GOLD}" stroke-width="1.5"/>`,
  daruma_snow: () => daruma({ body: '#fbfdff', dark: '#c5d9ee', skin: '#eef6ff', lines: false, belly: `<circle cx="50" cy="85.5" r="2.2" fill="${INK}"/>`,
    eye: 'dot', brow: 'bold', browColor: '#8a5a36', mouth: mouth(50, 64.5, 'smile', 0.9),
    under: rope('M17 60 L6 49 M10.5 53.5 L4.5 56 M83 60 L94 49 M89.5 53.5 L95.5 56', '#a06a3c', 2.2),
    over: band(62, 8.5, 7.5, RED) + line('M8 66.2 Q50 81.2 92 66.2', '#ff8f8a', 1.6) })
    // carrot nose, scarf tail, bucket hat
    + `<path d="M47.5 55 L60 58.5 L47.5 61Z" fill="#ff8a2e" ${o(2)}/>`
    + `<path d="M62 76 L60 90 L64 88.5 L66.5 91.5 L69.5 89 L72.5 91 L73 75Z" fill="${RED}" ${o(2.4)}/><ellipse cx="67" cy="73.5" rx="5" ry="4" fill="${RED}" ${o(2.4)}/>`
    + `<g transform="rotate(-12 50 27)">${cel('<path d="M33 30 L37 8 Q50 5 63 8 L67 30 Q50 25 33 30Z"/>', '#7fb2e6')}${line('M36.3 13.5 Q50 10.5 63.7 13.5', INK, 1.6, 'opacity=".55"')}${gloss(42, 18, 2, 5, 8, 0.6)}</g>`,
  daruma_sumo: () => daruma({ body: '#ffc9a3', dark: '#f0a57c', skin: '#ffe9d6', lines: false, belly: '', brow: 'angry', mouth: 'flat',
    marks: `<path d="M10 20 L90 20 L90 46 Q70 33 50 33 Q30 33 10 46Z" fill="${HAIR}"/>`,
    under: cel('<ellipse cx="50" cy="19" rx="9" ry="6.5"/>', HAIR),
    // ceremonial apron
    over: band(71, 8.5, 7.5, '#5548d9') + `<path d="M39 78 L61 78 L61 96 L39 96Z" fill="#5548d9" ${o(2.4)}/><path d="M39 87 L61 87" stroke="${GOLD}" stroke-width="3"/><circle cx="50" cy="82" r="2.4" fill="${GOLD}"/>` })
    + `<rect x="45" y="23.5" width="10" height="4" rx="1.5" fill="${RED}" ${o(2)}/>`,
  // ---------- SR ----------
  daruma_ninja: () => daruma({ body: '#2e3560', lines: false, cheeks: false,
    win: '<path d="M27.5 53 Q27 45 37 44 Q50 42.5 63 44 Q73 45 72.5 53 Q73 61 63 62.5 Q50 64.5 37 62.5 Q27 61 27.5 53Z"/>',
    marks: line('M30 69 Q50 75 70 69 M36 74 Q50 78 64 74', '#4a5390', 2),
    faceArt: line('M33.5 46 L44 48.8 M66.5 46 L56 48.8', INK, 3) + eyes(50, 54.5, { gap: 22, r: 4.2 }) + blush(50, 59, 32, { rx: 3, ry: 1.8 }),
    belly: `<g transform="rotate(18 50 80.5)"><path d="M50 70 L53 77.5 L60.5 80.5 L53 83.5 L50 91 L47 83.5 L39.5 80.5 L47 77.5Z" fill="#dfe5f2" ${o(2.2)}/><circle cx="50" cy="80.5" r="1.7" fill="${INK}"/></g>`,
    over: band(40, 6.5, -8.5, RED) }) + tails(RED, 2.5),
  daruma_gold: () => daruma({ body: '#ffc21f', dark: '#e89a00', lines: '#fff3b0', eye: 'happy', mouth: 'cat', belly: coin(50, 80, 8.5),
    marks: '<path d="M22 28 L44 20 L22 72 L6 72Z" fill="#fff" opacity=".3"/>',
    // sits on a festival cushion
    under: ground(50, 40) + cel('<path d="M12 84 Q50 79 88 84 Q95 89 88 94 Q50 97 12 94 Q5 89 12 84Z"/>', '#8a4fe0')
      + `<circle cx="8.5" cy="89.5" r="2.6" fill="${GOLD}" ${o(1.8)}/><circle cx="91.5" cy="89.5" r="2.6" fill="${GOLD}" ${o(1.8)}/>` }),
  daruma_oni: () => daruma({ body: '#d42248', lines: false, belly: '', brow: 'angry', mouth: 'fang',
    // tiger-stripe shorts
    marks: `<path d="M8 71 Q50 87 92 71 L92 100 L8 100Z" fill="${GOLD}" ${o(2.4)}/>`
      + `<path d="M22 76 L28.5 78 L27 87Z M35.5 79 L41 79.8 L39.5 89Z M47.5 80 L52.5 80 L50 87Z M59 79.8 L64.5 79 L60.5 89Z M71.5 78 L78 76 L73 87Z M30 96 L34 96 L32 85.5Z M66 96 L70 96 L68 85.5Z" fill="${INK}"/>` })
    // curly mop with two horns poking out
    + cel('<path d="M27 36 Q20 30 26.5 25.5 Q25.5 18 34 18.5 Q37 12.5 44 16 Q50 11 56 16 Q63 12.5 66 18.5 Q74.5 18 73.5 25.5 Q80 30 73 36 Q62 29.5 50 29.5 Q38 29.5 27 36Z"/>', HAIR)
    + line('M33 25 Q35 22.5 38 24 M61 23 Q64 21 66.5 23.5', '#4a3f66', 1.8)
    + cel('<path d="M33.5 21 Q32 10 38.5 3.5 Q44 11 44.5 20.5Z"/>', GOLD, { w: 2.6 }) + cel('<path d="M66.5 21 Q68 10 61.5 3.5 Q56 11 55.5 20.5Z"/>', GOLD, { w: 2.6 })
    + line('M35.5 14.5 L42 13.5 M64.5 14.5 L58 13.5', '#e89a00', 1.5),
  // ---------- SSR ----------
  daruma_samurai: () => daruma({ body: '#19a38f', lines: false, brow: 'angry', mouth: 'flat',
    marks: line('M8 68 Q50 84 92 68 M8 76 Q50 92 92 76', GOLD, 2.2) + line('M24 73 L24 79 M34 76 L34 82 M66 76 L66 82 M76 73 L76 79', '#fff3b0', 1.6),
    // neck guards behind the head
    under: cel('<path d="M27 30 Q8 35 4.5 56 Q14 62 25 57 L31 38Z"/>', '#19a38f') + cel('<path d="M73 30 Q92 35 95.5 56 Q86 62 75 57 L69 38Z"/>', '#19a38f')
      + line('M9 46 Q14 50 21 49 M6.5 53 Q13 57 21 55 M91 46 Q86 50 79 49 M93.5 53 Q87 57 79 55', GOLD, 1.8) })
    // the helmet: bowl, gold brim, horned crest
    + cel('<path d="M20 43 Q18 13 50 12 Q82 13 80 43 Q65 35 50 35 Q35 35 20 43Z"/>', '#2c3163')
    + line('M38 15.5 Q33.5 25 33 35 M62 15.5 Q66.5 25 67 35', '#5a64b0', 1.8)
    + `<path d="M21 42.5 Q35 34 50 34 Q65 34 79 42.5 L80 46.5 Q65 39 50 39 Q35 39 20 46.5Z" fill="${GOLD}" ${o(2.4)}/>`
    + cel('<path d="M49 37 Q29 34 21 6 Q33 24 50 28Z"/>', GOLD, { w: 2.6 }) + cel('<path d="M51 37 Q71 34 79 6 Q67 24 50 28Z"/>', GOLD, { w: 2.6 })
    + `<circle cx="50" cy="12.5" r="2.8" fill="${GOLD}" ${o(2)}/><circle cx="50" cy="33" r="5.6" fill="${GOLD}" ${o(2.4)}/><circle cx="50" cy="33" r="2.6" fill="${RED}" ${o(1.4)}/>`,
  daruma_neon: () => daruma({ body: '#1c1636', dark: '#110c24', skin: '#2a2152', lines: false, belly: '', cheeks: false,
    under: rope('M78 85 Q96 88 93 71', '#9a93bd', 2.2) + `<path d="M89.5 63 L89.5 60 M96 63 L96 60" fill="none" ${o(2)}/><rect x="88" y="63" width="9.5" height="8" rx="1.5" fill="#e6e3f5" ${o(2.2)}/>`,
    marks: neon(BODY_D, '#5af0ff', 2, 'transform="translate(50 58) scale(.87) translate(-50 -58)"') + neon(ARCS_D, '#ff5ac8', 1.6, 'transform="translate(5 -2) scale(.9)"'),
    faceArt: neon(BROWS.bold, '#ff5ac8', 2) + neon('M33.5 56 Q39 47.5 44.5 56 M55.5 56 Q61 47.5 66.5 56', '#5af0ff', 2.2)
      + neon('M45.5 60.5 Q47.8 64 50 60.8 Q52.2 64 54.5 60.5', '#ff5ac8', 1.8) + blush(50, 61, 37, { rx: 4, ry: 2.2, color: '#ff5ac8', opacity: 0.45 }) })
    + neon('M50 86 Q42.5 80.5 45 77 Q47.6 74.6 50 78 Q52.4 74.6 55 77 Q57.5 80.5 50 86Z', '#ffe14d', 1.8),
  // ---------- UR ----------
  daruma_galaxy: () => `<g transform="rotate(-10 50 74)">${rope('M9 74 A41 9 0 0 1 91 74', GOLD, 3.6)}</g>`
    + daruma({ body: '#3a2390', dark: '#24135f', skin: '#fff6ea', lines: false, belly: '', eye: 'star', mouth: 'open', r: 4.4,
      marks: '<ellipse cx="28" cy="72" rx="21" ry="11" fill="#c14bff" opacity=".5" transform="rotate(-35 28 72)"/><ellipse cx="74" cy="42" rx="17" ry="9" fill="#3dd6ff" opacity=".4" transform="rotate(40 74 42)"/>'
        + [[24, 48, 1.3], [20.5, 62, 1], [31, 86, 1.2], [45, 87.5, 0.9], [69, 86, 1.3], [80, 58, 1], [72, 33, 1.1], [30, 35, 1], [61, 29.5, 0.9], [57, 77, 1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`).join('')
        + sparkle(25, 56, 3.2) + sparkle(76, 49, 3.6, '#fff6b0') + sparkle(40, 79, 2.6, '#9ff0ff') })
    + `<g transform="rotate(-10 50 74)">${rope('M9 74 A41 9 0 0 0 91 74', GOLD, 3.6)}${line('M14 76.5 A41 9 0 0 0 86 76.5', '#fff6b0', 1)}</g>`
    + star(50, 18, 9.5, GOLD) + `<circle cx="47.5" cy="15.5" r="1.4" fill="#fff"/>`
    + sparkle(13, 30, 5, '#fff', true) + sparkle(88, 26, 6, '#fff', true) + sparkle(90, 86, 4, '#fff', true),
  // ---------- SECRET ----------
  daruma_seven: () => `<circle cx="50" cy="56" r="42" fill="#ffe14d" opacity=".35"/>`
    + RAINBOW.concat(RAINBOW).map((c, i) => `<path d="M50 56 L45 8 L55 8Z" fill="${c}" opacity=".5" transform="rotate(${(i * 360) / 14} 50 56)"/>`).join('')
    + daruma({ body: '#ffffff', lines: false, eye: 'star', mouth: 'open', r: 4.4,
      under: cel('<path d="M34 34 L30 9 L41 19 L50 5 L59 19 L70 9 L66 34Z"/>', GOLD),
      marks: `<g transform="rotate(20 50 58)">${RAINBOW.map((c, i) => `<rect x="${i ? 8 + i * 12 : -30}" y="-10" width="${i === 0 || i === 6 ? 60 : 12.4}" height="130" fill="${c}"/>`).join('')}</g>`
        + `<path d="${BODY_D} M47 21.5 C69 21.5 82 40.5 82 60.5 C82 78.5 68 87.5 47 87.5 C26 87.5 12 78.5 12 60.5 C12 40.5 25 21.5 47 21.5Z" fill="${INK}" fill-rule="evenodd" opacity=".18"/>`,
      // jackpot reels on the belly
      belly: `<rect x="29.5" y="73" width="41" height="15" rx="3.5" fill="#fffdf5" ${o(2.4)}/>${line('M43.2 74 L43.2 87 M56.8 74 L56.8 87', INK, 1.3, 'opacity=".5"')}${seven(36.5, 80.5)}${seven(50, 80.5)}${seven(63.5, 80.5)}` })
    + `<circle cx="30" cy="9" r="2.6" fill="#ff4d6d" ${o(1.8)}/><circle cx="50" cy="5" r="2.8" fill="#4dd2ff" ${o(1.8)}/><circle cx="70" cy="9" r="2.6" fill="#ff4d6d" ${o(1.8)}/>`
    + coin(9, 54, 6, -15) + coin(92, 44, 5.5, 20) + coin(89, 80, 5, -10)
    + sparkle(14, 26, 5, '#fff', true) + sparkle(87, 20, 6, '#fff', true) + sparkle(12, 82, 4, '#fff', true),
};
