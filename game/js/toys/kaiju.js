// Series 4: Pocket Kaiju. One chubby baby monster seen from the front (big head melted into a pear body, tiny arms,
// stubby feet, belly plate, a short tail to the right, three back plates behind the head), sixteen elements.
import { cel, inside, face, eyes, mouth, blush, ground, gloss, o, shade, sparkle, star, INK, SW, uid } from '../toykit.js';

const BODY = '<path d="M50 28 C66 28 75 38 75 50 C75 55 74 58 72 61 C78 66 81 74 79 82 C77 89 64 90 50 90 C36 90 23 89 21 82 C19 74 22 66 28 61 C26 58 25 55 25 50 C25 38 34 28 50 28Z"/>';
const TAIL = '<path d="M72 72 C82 78 86 72 88 64 C89 61 93 61 93.5 65 C95 82 84 91 70 89Z"/>';

// Draw `svg` (made around 0,0, pointing up) at a place, turned and scaled.
const at = (x, y, rot, svg, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${svg}</g>`;
// The row of back plates behind the head. `make` returns one plate drawn around (0,0): base at y 4, tip near y -15.
const P3 = [[35, 35, -33, 1], [65, 35, 33, 1], [50, 32, 0, 1.1]];
const row = (make, spots = P3) => spots.map(([x, y, r, s], i) => at(x, y, r, make(i), s)).join('');
const line = (d, color, w = 1.8, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const dots = (pts, fill, r = 1.6) => pts.map(([x, y, rr = r]) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="${fill}"/>`).join('');
const mirror = (svg) => `<g transform="translate(100 0) scale(-1 1)">${svg}</g>`;
// Cloud fluff: circles melted into one outlined shape.
const fluff = (pts, fill = '#ffffff', w = SW, rim = shade(fill, -0.13)) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + w / 2}" fill="${INK}"/>`).join('')
  + dots(pts.map(([x, y, r]) => [x, y, r - w / 2]), rim) + dots(pts.map(([x, y, r]) => [x - 1, y - 1.3, Math.max(r - w / 2 - 1.2, 0.5)]), fill);
const drop = (x, y, fill = '#7fd8ff', s = 1) => `<path d="M${x} ${y} Q${x - 4 * s} ${y + 6 * s} ${x} ${y + 9 * s} Q${x + 4 * s} ${y + 6 * s} ${x} ${y}Z" fill="${fill}" ${o(1.8)}/><circle cx="${x - 0.8 * s}" cy="${y + 5.5 * s}" r="${1 * s}" fill="#fff"/>`;

const arm = ([x, y, rot], fill) => `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="7.5" fill="${fill}" ${o(2.6)} transform="rotate(${rot} ${x} ${y})"/>`;
const foot = (x, fill) => `<ellipse cx="${x}" cy="87.5" rx="8.5" ry="4.8" fill="${fill}" ${o(2.6)}/>${line(`M${x - 3} 84.6 l0 2.2 M${x + 3} 84.6 l0 2.2`, INK, 1.5, 'opacity=".55"')}`;
const tummy = (fill, lines = shade(fill, -0.16)) => `<ellipse cx="50" cy="77" rx="16" ry="14.5" fill="${fill}"/>${line('M37.5 72 Q50 76 62.5 72 M35.5 79.5 Q50 84 64.5 79.5', lines)}`;

// The monster. opts: skin, rim (shade color), belly (color) or tum (SVG instead of the belly plate), limbL / limbR,
// back (SVG behind everything), plates, tail (SVG; '' hides it), marks (inside the body), over (on the body, under the
// arms), armL / armR ([x, y, rot]), eye / mouth / look (face options), art (SVG instead of the kit face), shadow
function kaiju({ skin = '#4dbb3c', rim, belly = shade(skin, 0.72), tum = tummy(belly), limbL = skin, limbR = limbL, back = '', plates = '', tail = cel(TAIL, skin),
  marks = '', over = '', armL = [24, 69, 28], armR = [76, 69, -28], eye = 'sparkle', mouth: m = 'fang', look = {}, art, shadow = ground(52, 33) } = {}) {
  return shadow + back + plates + tail
    + cel(BODY, skin, rim ? { dark: rim } : {}) + inside(BODY, tum + marks) + over
    + arm(armL, limbL) + arm(armR, limbR) + foot(36, limbL) + foot(64, limbR)
    + (art ?? face(50, 47, { gap: 25, r: 4.2, eye, mouth: m, s: 0.95, ...look }));
}

// ---------- back plates (drawn around 0,0, pointing up) ----------
const SPIKE = '<path d="M-7.5 4 Q-7 -6 0 -14 Q7 -6 7.5 4Z"/>';
const LEAF = '<path d="M0 5 Q-10 -2 -6 -9 Q-3 -13 0 -16 Q3 -13 6 -9 Q10 -2 0 5Z"/>';
const FIN = '<path d="M-8 4 Q-10 -9 4 -15 Q5 -6 8 4Z"/>';
const ROCK = '<path d="M-8 4 L-8 -5 L-3 -13 L4 -12 L8 -4 L8 4Z"/>';
const TOWER = '<path d="M-7.5 4 L-7.5 -12 L-3.5 -12 L-3.5 -8.5 L3.5 -8.5 L3.5 -12 L7.5 -12 L7.5 4Z"/>';
const FLAME = '<path d="M-7 4 Q-11 -4 -5 -9 Q-4 -6 -2 -8 Q-3 -13 2 -17 Q3 -12 6 -8 Q11 -3 7 4Z"/>';
const BOLT = '<path d="M5 -16 L-7 -4 L-1 -4 L-6 5 L6 5 L8 -8 L2 -8Z"/>';
const SHARD = '<path d="M-7 4 L-4 -8 L0 -17 L4 -8 L7 4Z"/>';
const GEM = '<path d="M-6 4 L-6 -8 L0 -16 L6 -8 L6 4Z"/>';
const spike = (fill) => () => cel(SPIKE, fill);
const leaf = (fill) => () => cel(LEAF, fill) + line('M0 1 L0 -10', shade(fill, -0.35), 1.6);
const fin = (fill) => () => cel(FIN, fill) + line('M-3 1 L-1 -9 M2.5 1 L3 -8', shade(fill, -0.3), 1.5);
const rock = (fill, top = '') => () => cel(ROCK, fill) + (top ? inside(ROCK, `<path d="M-10 -15 H10 V-7 L3 -5 L-2 -8 L-10 -5Z" fill="${top}"/>`) : line('M-2 -6 l3 3 l-2 3', shade(fill, -0.35), 1.5));
const flame = (fill = '#ff9a3d', core = '#ffe14d', w = SW) => () => cel(FLAME, fill, { dark: shade(fill, -0.12), w }) + `<path d="M-3 3 Q-5 -3 1 -9 Q5 -3 3.5 3Z" fill="${core}"/>`;
const shard = (fill) => () => cel(SHARD, fill) + line('M0 -15 L-1 2', '#fff', 1.6, 'opacity=".9"');
const gem = (fills) => (i = 0) => { const f = fills[i % fills.length]; return cel(GEM, f) + line('M-6 -8 L0 -3 L6 -8 M0 -3 L0 4', shade(f, 0.55), 1.4) + gloss(-2.6, -9, 2.4, 1, -50, 0.8); };
const cracks = (color, core, d = 'M31 34 l5 4 l-3 4 l4 3 M67 31 l-3 5 l4 3 M24 71 l6 2 l-2 5 M77 69 l-6 3 l2 5') => { return line(d, color, core ? 3.2 : 1.8) + (core ? line(d, core, 1.2) : ''); };
const sprout = `${line('M50 31 L50 22', INK, 2.6)}<path d="M50 23 Q41 23 38 14 Q47 13 50 23Z" fill="#b6f06a" ${o(2.4)}/><path d="M50 23 Q59 23 62 14 Q53 13 50 23Z" fill="#b6f06a" ${o(2.4)}/>`;

// ---------- Twinhead: its own two-lobed body, split in two colors ----------
const TWIN = '<path d="M33 26 C43 26 49 32 50 38 C51 32 57 26 67 26 C78 26 84 35 84 45 C84 52 81 57 76 61 C80 66 81 74 79 82 C77 89 64 90 50 90 C36 90 23 89 21 82 C19 74 20 66 24 61 C19 57 16 52 16 45 C16 35 22 26 33 26Z"/>';
function twin(L = '#ff7aa8', R = '#35c9c0') {
  const id = uid('k');
  const head = (x, eye, m, s) => face(x, 45, { gap: 15, r: 3.7, eye, mouth: m, s, blush: false }) + blush(x, 51.5, 22, { rx: 3, ry: 1.8 });
  return ground(52, 33) + row(spike('#ffe14d'), [[21, 36, -42, 0.9], [79, 36, 42, 0.9], [33, 30, 0, 1], [67, 30, 0, 1]]) + cel(TAIL, R)
    + cel(TWIN, L, { outline: false }) + `<clipPath id="${id}"><rect x="50" y="0" width="50" height="100"/></clipPath><g clip-path="url(#${id})">${cel(TWIN, R, { outline: false })}</g>`
    + inside(TWIN, tummy('#fff3cf') + line('M50 39 L50 62', INK, 2, 'opacity=".45" stroke-dasharray="0.1 4.2"'))
    + arm([24, 69, 28], L) + arm([76, 69, -28], R) + foot(36, L) + foot(64, R)
    + head(33, 'happy', 'open', 0.85) + head(67, 'angry', 'frown', 0.8);
}

const wing = (dx) => cel('<path d="M38 52 C28 26 10 15 7 31 C5 46 14 58 34 62Z"/>', '#ff8fb3', { dx })
  + line('M30 35 Q25 46 31 56', '#ffd0df', 2.4) + `<circle cx="17.5" cy="36" r="5.6" fill="#5ad1ff" ${o(2)}/><circle cx="17.5" cy="36" r="2.2" fill="${INK}"/><circle cx="16.6" cy="35" r=".9" fill="#fff"/>`
  + cel('<path d="M34 58 C18 57 8 69 14 79 C20 87 31 81 37 70Z"/>', '#ffd84d', { dx }) + dots([[20, 72, 2.6]], '#ff9a3d');
const feather = `<path d="M42 32 Q27 28 23 12 Q38 15 46 29Z" fill="#ffcf8a" ${o(2.6)}/>${line('M42 29 Q33 24 27 16 M33 26 l-4 0 M37 22 l0 -4', shade('#ffcf8a', -0.3), 1.5)}`;

export default {
  // ---------- N ----------
  kaiju_leaf: () => kaiju({ skin: '#4dbb3c', belly: '#eefaa6', plates: row(leaf('#2f9e44')), marks: dots([[32, 38], [36, 33, 1.2], [69, 68], [72, 73, 1.2]], '#39a02e') }) + sprout,
  kaiju_sea: () => kaiju({ skin: '#3d8bff', belly: '#d9f3ff', eye: 'wide', mouth: 'open', plates: row(fin('#2de2e6')),
    back: [0, 1].map((i) => { const f = `<path d="M28 41 L14 34 Q17 40 12 45 Q17 48 15 55 L29 53Z" fill="#2de2e6" ${o()}/>${line('M26 45 L17 41 M26 49 L17 50', shade('#2de2e6', -0.3), 1.5)}`; return i ? mirror(f) : f; }).join('')
      + `<path d="M88 67 Q83 57 89 51 Q91 57 97 56 Q97 64 92 68Z" fill="#2de2e6" ${o(2.6)}/>`,
    marks: dots([[33, 37, 2], [38, 33, 1.3], [67, 35, 1.6]], '#7fb6ff') }) + drop(12, 18) + drop(89, 30, '#7fd8ff', 0.8),
  kaiju_rock: () => kaiju({ skin: '#b09a84', belly: '#e2d5c0', eye: 'sleepy', mouth: 'smile', plates: row(rock('#8a7663')),
    marks: `<path d="M22 42 Q26 24 46 25 Q54 26 55 30 Q49 36 41 34 Q37 41 31 38 Q28 44 22 42Z" fill="#8fdc5a"/>${dots([[33, 33], [41, 30, 1.2]], '#5fb83a')}${cracks('#7a6654', '', 'M66 31 l-3 5 l4 3 M24 71 l6 2 l-2 5 M77 69 l-6 3 l2 5')}` })
    + line('M77 22 h7 l-7 8 h7', INK, 2.4) + line('M87 10 h5 l-5 6 h5', INK, 2),
  kaiju_sand: () => kaiju({ skin: '#f0c675', eye: 'happy', mouth: 'cat', plates: row((i) => (i === 2 ? `${line('M0 -9 L0 -18', INK, 2.2)}<path d="M0 -18 L7 -15.5 L0 -13Z" fill="#ff5a7a" ${o(1.8)}/>` : '') + cel(TOWER, '#e3a55a')),
    tum: `<ellipse cx="50" cy="77" rx="16" ry="14.5" fill="#fff3cf"/>${line('M50 77 q3 -3 6 0 q2 6 -6 6 q-9 -1 -8 -9 q2 -8 11 -7 q9 2 9 11', '#e0a85a', 2.2)}`,
    marks: dots([[31, 39], [35, 34, 1.2], [70, 70], [26, 76, 1.2]], '#dba652') })
    + fluff([[9.5, 87, 4.2], [14.5, 84.5, 5.2], [20, 87.5, 4.2]], '#f9e9c3', 2.4) + fluff([[88, 90, 3.8], [92.5, 88, 3.4]], '#f9e9c3', 2.4),
  kaiju_puff: () => kaiju({ skin: '#ffffff', rim: '#cfe4f7', belly: '#bfe6ff', eye: 'dot', mouth: 'smile',
    back: fluff([[29, 39, 8], [37, 28, 9.5], [50, 23, 10.5], [63, 28, 9.5], [71, 39, 8]]), tail: fluff([[82, 80, 6.5], [89, 73, 6], [91, 82, 5]]) })
    + fluff([[19, 83.5, 6.5], [29, 85.5, 7.5], [40, 86.5, 7.5], [50, 87, 7.5], [60, 86.5, 7.5], [71, 85.5, 7.5], [81, 83.5, 6.5]]),
  // ---------- R ----------
  kaiju_fire: () => kaiju({ skin: '#ff5a3c', belly: '#ffd978', eye: 'angry', mouth: 'open', plates: row(flame()), back: at(91, 65, 14, flame()(), 0.85) })
    + at(45.5, 56.5, -112, flame('#ff9a3d', '#fff3b0', 4.6)(), 0.62),
  kaiju_thunder: () => kaiju({ skin: '#ffe14d', eye: 'wink', mouth: 'open', plates: row(() => cel(BOLT, '#5ad1ff')),
    tum: `<ellipse cx="50" cy="77" rx="16" ry="14.5" fill="#fffbe0"/>${at(50, 77, 0, `<path d="M4 -11 L-6 1 L-1 1 L-4 10 L6 -3 L1 -3Z" fill="#ff9a3d" ${o(2)}/>`)}`,
    // the tail is a power cord with a plug
    tail: `${line('M74 83 Q93 87 91 68', INK, 8)}${line('M74 83 Q93 87 91 68', '#6b6485', 3.6)}<g transform="rotate(8 91 60)">${line('M88 56 L88 49.5 M94 56 L94 49.5', INK, 2.6)}<rect x="84.5" y="55" width="13" height="11" rx="3" fill="#fff8ec" ${o(2.6)}/></g>`,
    marks: line('M27 40 l5 2 l-4 3 M73 40 l-5 2 l4 3', '#f5a800', 2.2) }),
  kaiju_toxic: () => kaiju({ skin: '#a45ee8', belly: '#dcffa8', eye: 'sparkle', mouth: 'frown', tail: cel(TAIL, '#a45ee8') + inside(TAIL, '<circle cx="92" cy="63" r="7" fill="#a6f04d"/>'),
    plates: row(() => `<circle cx="0" cy="-5" r="7.5" fill="#a6f04d" ${o()}/>${gloss(-2.5, -8, 2.6, 1.2, -30, 0.85)}`),
    marks: `<path d="M20 20 H80 V37 Q77 43 73 37 Q69 31 64 37 Q61 44 56 37 Q51 31 46 36 Q42 43 38 36 Q33 31 29 38 Q26 42 24 38Z" fill="#a6f04d"/>${dots([[26, 72, 3], [74, 68, 2.4], [71, 80, 1.6]], '#a6f04d')}${dots([[44, 73, 2.2], [56, 81, 2.8], [47, 84, 1.4]], '#b9ec7c')}` })
    + gloss(41, 33, 4, 1.4, -14, 0.75)
    + [[13, 30, 4.6], [88, 38, 5.2], [84, 20, 3.2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d6ff9a" ${o(1.8)}/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.28}" fill="#fff"/>`).join(''),
  kaiju_moth: () => kaiju({ skin: '#fff1d6', eye: 'wide', mouth: 'smile', tail: '', back: wing(-3) + mirror(wing(3)) + feather + mirror(feather),
    tum: `<ellipse cx="50" cy="77" rx="16" ry="14.5" fill="#ffe3b3"/>${line('M36 75 Q50 79 64 75 M36 82.5 Q50 87 64 82.5', '#f5ae5c', 3.4)}`,
    over: fluff([[30, 62.5, 5.4], [37, 65, 6], [43.5, 66.5, 6], [50, 67, 6.2], [56.5, 66.5, 6], [63, 65, 6], [70, 62.5, 5.4]], '#ffcf8a', 2.6) }),
  // ---------- SR ----------
  kaiju_ice: () => kaiju({ skin: '#7fe3ff', belly: '#f2fdff', eye: 'happy', mouth: 'tongue', plates: row(shard('#dff9ff')), armL: [20.5, 67, 62],
    tail: cel(TAIL, '#7fe3ff') + inside(TAIL, '<path d="M84 60 L98 60 L98 72 Q92 68 84 70Z" fill="#f2fdff"/>'),
    marks: '<path d="M20 20 H80 V34 L72 37 L66 32 L58 37 L50 32 L42 37 L34 32 L28 37 L20 34Z" fill="#f2fdff"/>',
    // a strawberry ice pop
    over: `<rect x="12.5" y="57" width="4" height="13" rx="1.6" fill="#f0c878" ${o(2)}/>${cel('<path d="M7.5 46 Q7.5 38 14.5 38 Q21.5 38 21.5 46 L21.5 60 L7.5 60Z"/>', '#ff7aa8', { w: 2.6 })}${gloss(11.5, 46, 1.4, 4, 0, 0.8)}` })
    + fluff([[83.5, 51, 3.2], [87.5, 48.5, 4.2], [91.5, 51.5, 3.2]], '#f2fdff', 2.2),
  kaiju_mecha: () => kaiju({ skin: '#bcc8da', limbL: '#93a3bd', eye: 'sparkle', plates: row(() => cel(LEAF, '#4dbb3c') + dots([[0, -6, 1.5]], '#23303a'), P3.slice(0, 2)),
    tail: cel(TAIL, '#bcc8da') + line('M79 78 L83 87 M85 73 L91 80', '#6f809d', 1.8),
    tum: `<rect x="37" y="66.5" width="26" height="19" rx="5" fill="#93a3bd" ${o(2.2)}/><circle cx="50" cy="76" r="5.4" fill="#9dff5a" ${o(2)}/><circle cx="48.4" cy="74.4" r="1.5" fill="#fff"/>`,
    marks: line('M27 61.5 Q50 67 73 61.5 M50 28 L50 36', '#6f809d', 1.8) + dots([[30, 38], [70, 38], [27, 79], [73, 79], [45, 32, 1.1], [55, 32, 1.1]], '#6f809d', 1.4),
    over: [24.5, 75.5].map((x) => `<circle cx="${x}" cy="47" r="4.6" fill="#93a3bd" ${o(2.4)}/>${line(`M${x - 2} 47 h4`, INK, 1.6)}`).join(''),
    art: `<rect x="30" y="39.5" width="40" height="15" rx="7.5" fill="#23303a" ${o(2.6)}/>${eyes(50, 47, { gap: 20, r: 3.5, color: '#9dff5a' })}${line('M34 43 Q38 41 43 41', '#4a6170', 1.8)}${mouth(50, 58.5, 'smile', 0.8)}${blush(50, 58.5, 32, { rx: 3.4, ry: 2 })}` })
    // one antenna, with a leaf-shaped lamp (it misses the sprout)
    + `${line('M50 29 L50 19', INK, 2.6)}<path d="M50 22 Q42 16 50 7 Q58 16 50 22Z" fill="#9dff5a" ${o(2.4)}/><circle cx="48.6" cy="14" r="1.3" fill="#fff"/>`,
  kaiju_twin: () => twin(),
  // ---------- SSR ----------
  kaiju_lava: () => kaiju({ skin: '#40364a', limbL: '#40364a', eye: 'angry', mouth: 'fang', look: { color: '#ffd84d', blush: '#ff7a2e' }, plates: row(rock('#5a4b63', '#ff9a3d')),
    shadow: `<ellipse cx="50" cy="91" rx="36" ry="5.6" fill="#ff7a2e" ${o(2.6)}/><ellipse cx="24" cy="90.5" rx="5" ry="1.6" fill="#ffd84d"/><ellipse cx="78" cy="92" rx="4" ry="1.3" fill="#ffd84d"/>`,
    tail: cel(TAIL, '#40364a') + inside(TAIL, '<circle cx="92" cy="63" r="8" fill="#ff7a2e"/><circle cx="91.5" cy="64" r="3.6" fill="#ffd84d"/>'),
    tum: '<path d="M34 77 Q34 70 38 66 Q42 69 46 65 Q50 68 54 65 Q58 69 62 66 Q66 70 66 77 Q66 92 50 92 Q34 92 34 77Z" fill="#ff7a2e"/><ellipse cx="45" cy="74" rx="5" ry="3.4" fill="#ffd84d"/><ellipse cx="56" cy="81" rx="6" ry="3.8" fill="#ffd84d"/><circle cx="58" cy="72" r="1.8" fill="#fff3b0"/>',
    marks: cracks('#ff7a2e', '#ffe14d', 'M51 28 l-3 4 l4 3 l-2 3 M27 54 l4 3 M24 71 l6 2 l-2 5 M77 69 l-6 3 l2 5') })
    + [[13, 42, 2.4], [88, 36, 2], [17, 28, 1.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffb020" ${o(1.4)}/>`).join(''),
  kaiju_crystal: () => kaiju({ skin: '#ff8fc8', belly: '#7df0ff', mouth: 'cat', back: at(91, 64, 22, gem(['#7df0ff'])(), 0.8) + at(86, 70, 58, gem(['#ff5ab0'])(), 0.6),
    plates: row(gem(['#7df0ff', '#7df0ff', '#ff5ab0', '#ff5ab0', '#7df0ff']), [[27, 43, -62, 0.75], [73, 43, 62, 0.75], [36, 35, -32, 1], [64, 35, 32, 1], [50, 32, 0, 1.2]]),
    tum: `<path d="M41 66.5 L59 66.5 L65.5 74 L50 89 L34.5 74Z" fill="#7df0ff"/><path d="M41 66.5 L59 66.5 L65.5 74 L34.5 74Z" fill="#cdfbff"/>${line('M34.5 74 H65.5 M44 74 L50 89 L56 74 M44 74 L50 66.5 L56 74', '#fff', 1.5)}${line('M41 66.5 L59 66.5 L65.5 74 L50 89 L34.5 74Z', INK, 2.2)}`,
    marks: '<path d="M27 46 L33 31 L45 29 L37 40Z M66 30 L74 42 L70 52Z" fill="#fff" opacity=".4"/><path d="M22 74 L30 64 L33 80Z M79 72 L70 64 L69 84Z" fill="#e0569c" opacity=".55"/>' })
    + gloss(34, 35, 5, 1.8, -40, 0.85),
  // ---------- UR ----------
  kaiju_king: () => kaiju({ skin: '#7a4bd6', belly: '#ffd23a', eye: 'angry', mouth: 'fang', plates: row(spike('#ffd23a'), [[29, 40, -55, 0.95], [71, 40, 55, 0.95]]),
    back: cel('<path d="M28 58 Q8 68 8 90 Q21 84 33 89 L67 89 Q79 84 92 90 Q92 68 72 58Z"/>', '#e8344e'),
    over: fluff([[29.5, 62, 5.2], [36.5, 64.8, 5.8], [43.5, 66.3, 5.8], [50, 66.8, 6], [56.5, 66.3, 5.8], [63.5, 64.8, 5.8], [70.5, 62, 5.2]], '#fffdf5', 2.6) + dots([[33, 63], [40, 65.6], [46.8, 66.8], [53.2, 66.8], [60, 65.6], [67, 63]], INK, 1.2) })
    + cel('<path d="M33 34 L30 17 L41 26 L50 13 L59 26 L70 17 L67 34 Q50 28.5 33 34Z"/>', '#ffd23a') + gloss(37, 26, 1.4, 3, -20, 0.8)
    + `<circle cx="50" cy="26.5" r="3.2" fill="#ff3d8b" ${o(1.6)}/><circle cx="39.5" cy="29" r="2" fill="#5ad1ff" ${o(1.4)}/><circle cx="60.5" cy="29" r="2" fill="#5ad1ff" ${o(1.4)}/>`
    + [[30, 16], [50, 12], [70, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff3b0" ${o(1.8)}/>`).join('')
    + sparkle(13, 36, 5, '#fff', true) + sparkle(89, 44, 4, '#fff', true) + sparkle(12, 60, 3, '#fff', true),
  // ---------- SECRET ----------
  kaiju_zero: () => { const ring = (d, tag = 'path') => [[INK, 6.6], ['#ffe14d', 3.2]].map(([c, w]) => `<${tag} ${d} fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" transform="rotate(-14 50 61)"/>`).join('');
    return `<circle cx="50" cy="56" r="42" fill="#5ad1ff" opacity=".3"/>`
    + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M50 56 L46.5 ${a % 90 ? 16 : 9} L53.5 ${a % 90 ? 16 : 9}Z" fill="#d6f6ff" opacity=".75" transform="rotate(${a + 22} 50 56)"/>`).join('')
    + ring('cx="50" cy="61" rx="42" ry="10"', 'ellipse')
    + kaiju({ skin: '#2a2f8f', belly: '#5a44c4', eye: 'wide', mouth: 'smile', look: { color: '#7df5ff', blush: '#ff7ad9' }, plates: row(() => star(0, -6, 8.5, '#ffe14d')), shadow: ground(52, 33),
      // a comet for a tail
      tail: cel('<path d="M72 72 C80 77 85 72 87 59 Q90 67 95.5 62 Q95.5 71 93 75 Q96 75.5 98 72 Q96 89 70 89Z"/>', '#7df5ff') + line('M80 84 Q89 80 91 70', '#fff', 2.6),
      tum: `<ellipse cx="50" cy="78" rx="16" ry="14" fill="#5a44c4"/><circle cx="50" cy="79" r="7" fill="#7df5ff" ${o(2.2)}/><circle cx="50" cy="79" r="3.2" fill="#fff"/>`,
      marks: dots([[31, 40, 1.3], [38, 32, 1], [45, 36, 0.8], [62, 33, 1.3], [70, 41, 0.9], [27, 72, 1.2], [73, 70, 1], [30, 82, 0.8], [71, 82, 1.2], [56, 30.5, 0.8]], '#fff') + sparkle(67, 36, 3.2, '#ffe14d') + sparkle(29, 66, 2.6, '#ffe14d') })
    + ring('d="M8 61 A42 10 0 0 0 92 61"') + `<circle cx="13" cy="71" r="4" fill="#ff7ad9" ${o(2)}/><circle cx="11.8" cy="69.8" r="1.1" fill="#fff"/>`
    + sparkle(12, 24, 5, '#fff', true) + sparkle(90, 28, 6, '#fff', true) + sparkle(90, 90, 3.5, '#fff', true) + sparkle(22, 44, 3, '#fff', true); },
};
