// Series 5: Yokai Parade. Friendly folklore spirits. The bodies differ (a lantern, an umbrella, a wall, imps and
// foxes), so the shared language is: one chibi base (big round head about 58 wide, tiny torso, stub arms, oval
// feet), the same kit face, and a little blue-white spirit flame (hitodama) floating beside every toy.
import { cel, inside, face, eyes, mouth, blush, ground, gloss, o, shade, sparkle, star, INK, SW } from '../toykit.js';

const HEAD = '<path d="M21 49 C21 32 33 24 50 24 C67 24 79 32 79 49 C79 64 67 71 50 71 C33 71 21 64 21 49Z"/>';
const TORSO = '<path d="M37 66 Q32 84 37 89 L63 89 Q68 84 63 66Z"/>';
const SKIN = '#ffe3c7';
const RED = '#e8344e';
const GOLD = '#ffd23a';

// The hitodama: every toy has one (or more) floating next to it.
const flame = (x, y, s = 1, fill = '#8fe6ff') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-6 2 C-6 -3 -2 -4.5 0 -7.5 C1.5 -10 0.5 -12 -2 -13.5 C5 -13.5 8 -9 6.2 -4.5 C8.5 0 7 8 0.5 8 C-4 8 -6 5.5 -6 2Z" fill="${fill}" ${o(2.2)}/><path d="M-2.6 3 Q-2.6 -0.5 1.5 -2.5 Q4 1 3.4 3.4 Q2.6 5.6 0.2 5.6 Q-2.6 5.6 -2.6 3Z" fill="#fff"/></g>`;
const feet = (fill, x1 = 42, x2 = 58, y = 89.5) => `<ellipse cx="${x1}" cy="${y}" rx="6.2" ry="3.5" fill="${fill}" ${o(2.6)}/><ellipse cx="${x2}" cy="${y}" rx="6.2" ry="3.5" fill="${fill}" ${o(2.6)}/>`;
const arms = (fill, x1 = 33, x2 = 67, y = 76) => `<ellipse cx="${x1}" cy="${y}" rx="4.4" ry="6.6" fill="${fill}" ${o(2.6)} transform="rotate(28 ${x1} ${y})"/><ellipse cx="${x2}" cy="${y}" rx="4.4" ry="6.6" fill="${fill}" ${o(2.6)} transform="rotate(-28 ${x2} ${y})"/>`;
const hand = (x, y, fill) => `<circle cx="${x}" cy="${y}" r="4" fill="${fill}" ${o(2.4)}/>`;
// An outlined thick line: tails, trunks, noses, legs.
const tube = (d, fill, w = 8) => `<path d="${d}" fill="none" ${o(w + 5.6)}/><path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const flip = (svg) => `<g transform="matrix(-1 0 0 1 100 0)">${svg}</g>`;
const line = (d, color, w = 2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

// The chibi base. opts: skin, robe (torso color), arm, foot, eye / mouth (kit styles), marks (inside the head),
// robeMarks (inside the torso), back (behind everything), mid (between body and head: ears, horns), fy (eye height)
function chibi({ skin = SKIN, robe = skin, arm = robe, foot = skin, eye = 'sparkle', mouth: m = 'smile', marks = '', robeMarks = '', back = '', mid = '', fy = 52, gap = 22, blush: b = true, w = SW } = {}) {
  return ground(50, 26) + back + cel(TORSO, robe, { w }) + (robeMarks ? inside(TORSO, robeMarks, { w }) : '') + feet(foot) + arms(arm) + mid
    + cel(HEAD, skin, { w }) + (marks ? inside(HEAD, marks, { w }) : '')
    + (eye === 'none' ? '' : face(50, fy, { gap, eye, mouth: m, blush: b }));
}
const earsP = (fill, inner) => cel('<path d="M24 46 L23 17 Q24 14 27 15 L46 29Z"/>', fill) + cel('<path d="M76 46 L77 17 Q76 14 73 15 L54 29Z"/>', fill)
  + `<path d="M27.5 36 L27 23 L38 30Z" fill="${inner}"/><path d="M72.5 36 L73 23 L62 30Z" fill="${inner}"/>`;
const earsR = (fill, inner) => cel('<circle cx="28" cy="29" r="8.5"/>', fill) + cel('<circle cx="72" cy="29" r="8.5"/>', fill)
  + `<circle cx="28.5" cy="29.5" r="3.8" fill="${inner}"/><circle cx="71.5" cy="29.5" r="3.8" fill="${inner}"/>`;
// A single big eye with the mouth under it (the kit's face() puts the mouth too high for one eye).
const oneEye = (cy, r, m, my, color = '#ff7aa8') => eyes(50, cy, { style: 'one', r }) + mouth(50, my, m) + blush(50, my - 1.5, 36, { color });
const nose = (y = 56) => `<ellipse cx="50" cy="${y}" rx="2.6" ry="1.8" fill="${INK}"/>`;
const kimono = (obi) => `${line('M41 65 L51 78 M59 65 L48 74', INK, 2)}<rect x="30" y="77.5" width="40" height="6" fill="${obi}" stroke="${INK}" stroke-width="2"/>`;
// Tiger-stripe shorts, the oni family uniform.
const shorts = (fill, stripe = INK) => `<rect x="30" y="77" width="40" height="14" fill="${fill}"/>${line('M30 77 L70 77', INK, 2.2)}${line('M39 78 l3 5 M47 78 l3 6 M55 78 l3 5 M62 79 l2 4 M43 86 l2 3 M52 86 l2 3', stripe, 2.2)}`;
const drop = (x, y) => `<path d="M${x} ${y} Q${x - 3} ${y + 5} ${x} ${y + 7} Q${x + 3} ${y + 5} ${x} ${y}Z" fill="#7fd8ff" ${o(1.4)}/>`;
const snow = (x, y, r) => [0, 60, 120].map((a) => `<g transform="rotate(${a} ${x} ${y})">${line(`M${x - r} ${y} L${x + r} ${y}`, INK, 4.2)}</g>`).join('')
  + [0, 60, 120].map((a) => `<g transform="rotate(${a} ${x} ${y})">${line(`M${x - r} ${y} L${x + r} ${y}`, '#bfe9ff', 1.8)}</g>`).join('');
const bolt = (x, y, s = 1) => `<path d="M1 -9 L-6 1 L-1.5 1 L-3 9 L6 -2 L1.5 -2 L3.5 -9Z" fill="#ffe14d" ${o(2)} transform="translate(${x} ${y}) scale(${s})"/>`;
const swirl = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s} 1)">${line('M-8 4 Q4 6 5 -1 Q5 -6 0 -5 Q-3 -4 -2 -1', INK, 4.6)}${line('M-8 4 Q4 6 5 -1 Q5 -6 0 -5 Q-3 -4 -2 -1', '#9ff3ff', 2)}</g>`;

const LANT = '<path d="M23 56 C23 37 34 28 50 28 C66 28 77 37 77 56 C77 75 66 84 50 84 C34 84 23 75 23 56Z"/>';
const KASA = '<path d="M50 17 Q55 19 59 29 L78 63 Q80 69 74 69 Q66 74 58 69 Q50 74 42 69 Q34 74 26 69 Q20 69 22 63 L41 29 Q45 19 50 17Z"/>';
const WALL = '<path d="M23 31 Q23 27 27 27 L73 27 Q77 27 77 31 L79 83 Q79 88 74 88 L26 88 Q21 88 21 83Z"/>';

// One fox tail of the nine: a petal from the base of the spine, with a flame-colored tip.
function foxTail(deg) {
  const r = (deg * Math.PI) / 180;
  const tx = 45 * Math.sin(r); const ty = 68 * Math.cos(r);
  const L = +Math.hypot(tx, ty).toFixed(1); const a = ((Math.atan2(tx, ty) * 180) / Math.PI).toFixed(1);
  const petal = `<path d="M0 0 C-5 ${-L * 0.35} -11 ${-L * 0.72} -5 ${-L * 0.94} Q0 ${-L - 1.5} 5 ${-L * 0.94} C11 ${-L * 0.72} 5 ${-L * 0.35} 0 0Z"/>`;
  return `<g transform="translate(50 72) rotate(${a})">${cel(petal, '#fff3c4', { w: 2.6 })}${inside(petal, `<circle cx="0" cy="${-L}" r="14" fill="#ff9a3d"/><circle cx="0" cy="${-L}" r="7.5" fill="#ff5a7a"/>`, { w: 2.6 })}</g>`;
}

export default {
  // ---------- N ----------
  yokai_lantern: () => ground(50, 22) + flame(88, 34)
    + `<path d="M41 21 Q50 6 59 21" fill="none" ${o(2.6)}/><rect x="38" y="20" width="24" height="10" rx="3" fill="#3a3350" ${o()}/><rect x="39" y="82" width="22" height="9" rx="3" fill="#3a3350" ${o()}/>`
    + cel(LANT, '#ff7a3d') + inside(LANT, [35, 41, 80].map((y) => line(`M20 ${y} Q50 ${y + 4} 80 ${y}`, shade('#ff7a3d', -0.22), 1.8)).join('')) + gloss(34, 41, 5, 2.2)
    + face(50, 51, { gap: 24, mouth: 'none' })
    // the paper split open into a mouth, with a long tongue
    + `<path d="M31 61 Q50 65 69 61 Q68 75 50 76 Q32 75 31 61Z" fill="#7a1230" ${o(2.6)}/><path d="M44 68 Q42 84 49 89 Q57 91 58 81 Q58 73 55 67Z" fill="#ff6b9a" ${o(2.2)}/>${line('M50 71 Q50 80 52 85', '#d94a7c', 1.6)}`,
  yokai_umbrella: () => ground(50, 18) + flame(86, 30)
    + tube('M50 68 L50 83', SKIN, 4.6) + `<ellipse cx="51" cy="83" rx="7" ry="3.6" fill="${SKIN}" ${o(2.4)}/>`
    + `<rect x="40" y="85" width="22" height="4.4" rx="1.5" fill="#c98d54" ${o(2.4)}/>${line('M45 89.5 L45 91.5 M57 89.5 L57 91.5', INK, 3.4)}${line('M45 85 Q50 79 55 85', RED, 2.2)}`
    + cel(KASA, '#ff6fa5') + inside(KASA, line('M50 17 L42 70 M50 17 L58 70 M50 17 L26 70 M50 17 L74 70', shade('#ff6fa5', -0.25), 1.8)) + gloss(40, 38, 6, 2, -62)
    + `<circle cx="50" cy="15" r="3.6" fill="${GOLD}" ${o(2.4)}/>`
    + oneEye(46, 4.2, 'tongue', 60, '#e8347a'),
  yokai_kappa: () => chibi({ skin: '#8fdc5a', foot: '#ffc23a', mouth: 'none', robeMarks: '<ellipse cx="50" cy="80" rx="10" ry="9" fill="#e8ffb0"/>',
    back: `${flame(12, 36)}<ellipse cx="50" cy="77" rx="25" ry="14" fill="#a86f3c" ${o()}/>` })
    + `<path d="M43 57 Q50 53 57 57 Q56 64 50 64 Q44 64 43 57Z" fill="#ffc23a" ${o(2.2)}/>${line('M45 59.5 Q50 61.5 55 59.5', INK, 1.6)}`
    // the water dish with its fringe of hair
    + `<path d="M34 25 L29 33 L38 31 L41 37 L47 32 L50 38 L53 32 L59 37 L62 31 L71 33 L66 25 Q50 19 34 25Z" fill="#3f9a48" ${o(2.4)}/><ellipse cx="50" cy="24" rx="13" ry="5" fill="#c4f0ff" ${o(2.4)}/>` + gloss(46, 23, 4, 1.4, -8, 0.9)
    + `<g transform="rotate(24 72 76)"><rect x="68" y="58" width="8.5" height="26" rx="4.2" fill="#3fa34d" ${o(2.4)}/>${line('M71 63 l0 .1 M73.5 69 l0 .1 M71 75 l0 .1', '#8fdc5a', 2)}</g>` + hand(71, 79, '#8fdc5a'),
  yokai_hitotsume: () => chibi({ robe: '#5b78c7', eye: 'none', robeMarks: kimono('#3a4f96'),
    back: flame(88, 34), mid: `<circle cx="21" cy="51" r="4.5" fill="${SKIN}" ${o(2.6)}/><circle cx="79" cy="51" r="4.5" fill="${SKIN}" ${o(2.6)}/>` })
    + gloss(36, 32, 6, 2.4) + oneEye(48, 5, 'flat', 64),
  yokai_nurikabe: () => ground(50, 28) + flame(89, 16)
    + arms('#cfd3de', 20, 80, 62) + feet('#cfd3de', 37, 63)
    + cel(WALL, '#dfe2ea') + inside(WALL, `${line('M21 40 L42 40 M35 40 L35 27 M60 76 L79 76 M66 76 L66 88 M21 70 L30 70', '#a9aec0', 2)}<path d="M62 27 L66 36 L63 41 L68 47" fill="none" stroke="#a9aec0" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`)
    // a little tiled roof cap, like a garden wall
    + `<path d="M17 28 Q50 15 83 28 L83 33 Q50 22 17 33Z" fill="#4a6170" ${o()}/>${line('M30 24.5 l0 3 M40 22 l0 3 M50 21 l0 3 M60 22 l0 3 M70 24.5 l0 3', '#8fa6b5', 1.8)}`
    + face(50, 56, { gap: 26, eye: 'dot', mouth: 'smile' }),
  // ---------- R ----------
  yokai_tanuki: () => chibi({ skin: '#c98d54', eye: 'sparkle', mouth: 'cat',
    marks: '<ellipse cx="37" cy="51" rx="10" ry="8.5" fill="#8c5a2e"/><ellipse cx="63" cy="51" rx="10" ry="8.5" fill="#8c5a2e"/><ellipse cx="50" cy="62" rx="12" ry="8" fill="#f3d9b5"/>',
    robeMarks: `<ellipse cx="50" cy="80" rx="11" ry="10" fill="#f3d9b5"/>${line('M48.5 80 l3 3 M51.5 80 l-3 3', '#8c5a2e', 1.6)}`,
    // the straw hat hangs on its back
    back: `${flame(11, 62)}${tube('M62 84 Q80 88 81 72', '#8c5a2e', 9)}${cel('<ellipse cx="50" cy="38" rx="36" ry="27"/>', '#f2c14e')}${line('M19 38 Q22 17 50 15 Q78 17 81 38', shade('#f2c14e', -0.25), 1.8)}`,
    mid: earsR('#8c5a2e', '#f3d9b5') })
    + nose(56) + `<path d="M50 29 Q40 23 46 14 Q57 14 59 23 Q57 29 50 29Z" fill="#5fc85a" ${o(2.4)}/>${line('M50 27 Q51 21 49 17', '#2f8f3a', 1.6)}`,
  yokai_kitsune: () => chibi({ skin: '#fffaf0', eye: 'happy', mouth: 'cat', blush: false,
    marks: `<path d="M50 29 L53.5 36 L50 43 L46.5 36Z" fill="${RED}"/>${line('M24 53 L31 54.5 M25 60 L31 59 M76 53 L69 54.5 M75 60 L69 59', RED, 2.6)}`,
    robeMarks: `<path d="M36 65 Q50 71 64 65 L62 79 Q50 86 38 79Z" fill="${RED}" stroke="${INK}" stroke-width="2.2"/><circle cx="50" cy="76" r="2.8" fill="${GOLD}" stroke="${INK}" stroke-width="1.6"/>`,
    back: flame(89, 38) + cel('<path d="M60 86 Q82 92 86 74 Q88 62 80 56 Q80 68 70 72 Q62 76 60 86Z"/>', '#fffaf0'),
    mid: earsP('#fffaf0', RED) })
    + nose(56)
    // a slice of fried tofu
    + `<path d="M12 68 L32 67 L23 84Z" fill="#e0a040" ${o(2.4)}/>${line('M19 72 L26 71.6', shade('#e0a040', 0.45), 2)}` + hand(30, 78, '#fffaf0'),
  yokai_yuki: () => chibi({ skin: '#f6fbff', robe: '#ffffff', foot: '#ffffff', robeMarks: kimono('#6db6ff'), blush: '#ff9ec8',
    marks: `<path d="M19 52 C19 30 32 20 50 20 C68 20 81 30 81 52 Q73 40 64 40 Q59 43 50 35 Q44 43 34 41 Q26 42 19 52Z" fill="#a9dcff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`,
    back: flame(11, 30) + cel('<path d="M19 50 C19 30 32 21 50 21 C68 21 81 30 81 50 L85 85 Q78 90 71 86 L68 64 L32 64 L29 86 Q22 90 15 85Z"/>', '#a9dcff') })
    + gloss(37, 29, 6, 2, -24, 0.8) + snow(66, 31, 4) + snow(88, 28, 5) + snow(91, 52, 3.5) + snow(8, 60, 3.5),
  yokai_nekomata: () => chibi({ skin: '#b79cf2', eye: 'wink', mouth: 'fang',
    marks: line('M43 25 L44 33 M50 24 L50 34 M57 25 L56 33 M22 50 L28 51.5 M23 57 L28 56.5 M78 50 L72 51.5 M77 57 L72 56.5', '#8263d1', 3),
    robeMarks: '<ellipse cx="50" cy="80" rx="10" ry="9" fill="#efe6ff"/>',
    back: tube('M40 85 Q16 90 14 70', '#b79cf2', 6.5) + tube('M60 85 Q84 90 86 70', '#b79cf2', 6.5) + flame(13, 60, 0.9) + flame(87, 60, 0.9),
    mid: earsP('#b79cf2', '#ff9bd0') }),
  // ---------- SR ----------
  yokai_oni: () => chibi({ skin: '#ff7d7d', eye: 'wide', mouth: 'none', robeMarks: shorts(GOLD),
    back: flame(12, 34),
    mid: cel('<path d="M30 36 L27 14 Q28 11 31 13 L43 27Z"/>', '#fff1b8') + cel('<path d="M70 36 L73 14 Q72 11 69 13 L57 27Z"/>', '#fff1b8') })
    + `<path d="M35 34 Q30 27 37 25 Q37 18 44 21 Q48 15 53 20 Q59 16 62 22 Q69 22 66 29 Q70 33 65 35 Q50 28 35 34Z" fill="#3a3350" ${o(2.6)}/>`
    // nervous: a wobbly mouth, one fang, a sweat drop, and beans in the air
    + line('M44 60 q1.5 -2.4 3 0 t3 0 t3 0 t3 0', INK, 2.2) + `<path d="M52 60.5 l1.6 3.4 l1.6 -3.2Z" fill="#fff" ${o(1.2)}/>` + drop(26, 37)
    + [[9, 58, 20], [15, 70, -30], [8, 80, 60]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="2.2" fill="#f3d9b5" ${o(1.6)} transform="rotate(${a} ${x} ${y})"/>`).join('')
    + `<g transform="rotate(24 72 78)"><path d="M69.5 80 L67 54 Q72 48 77 54 L74.5 80Z" fill="#8a8fa3" ${o(2.4)}/>${line('M67 57 l-3 1.5 l3 1.5 M77 57 l3 1.5 l-3 1.5 M67.6 66 l-3 1.5 l3 1.5 M76.4 66 l3 1.5 l-3 1.5', INK, 2)}${line('M72 56 l0 .1 M72 63 l0 .1 M72 70 l0 .1', '#e9eef7', 2.2)}</g>` + hand(71, 79, '#ff7d7d'),
  yokai_tengu: () => chibi({ skin: RED, robe: '#fffdf5', foot: '#3a3350', eye: 'angry', mouth: 'none', fy: 47, blush: '#ff9a3d',
    marks: '<path d="M19 46 C22 28 34 20 50 20 C66 20 78 28 81 46 Q70 33 50 32 Q30 33 19 46Z" fill="#fffdf5"/>',
    robeMarks: `${line('M41 65 L51 78 M59 65 L48 74', INK, 2)}<circle cx="43" cy="77" r="3.2" fill="#ffb020" stroke="${INK}" stroke-width="1.6"/><circle cx="57" cy="77" r="3.2" fill="#ffb020" stroke="${INK}" stroke-width="1.6"/>`,
    back: (() => { const w = cel('<path d="M38 62 Q20 46 5 56 Q11 60 9 67 Q15 66 15 73 Q21 71 23 78 Q29 75 34 80Z"/>', '#3a3350'); return flame(90, 28) + w + flip(w); })() })
    + `<path d="M43 19 L57 19 L59 30 L41 30Z" fill="#23303a" ${o(2.6)}/>${line('M46 22 L46 27 M50 22 L50 27 M54 22 L54 27', '#4a6170', 1.6)}`
    + line('M44 66 Q49 63 54 66', INK, 2.2)
    // the famous nose
    + tube('M51 58 L82 51', '#ff5a6e', 6.6) + gloss(72, 52, 4, 1.2, -12, 0.7)
    // a feather fan
    + `<g transform="translate(7 -1) rotate(-20 22 86)"><path d="M21 86 L19.5 75 L9 72 L15 66 L10 57 L18.5 60 L21 50 L24.5 60 L33 57 L28 66 L34 72 L23.5 75 L23 86Z" fill="#7ed957" ${o(2.4)}/>${line('M21.3 74 L21.3 58 M21.3 70 L14 63 M21.3 70 L29 63', '#3f9a48', 1.6)}</g>` + hand(28, 81, RED),
  yokai_baku: () => chibi({ skin: '#ece2ff', eye: 'happy', mouth: 'none', fy: 49, gap: 28,
    marks: '<ellipse cx="27" cy="37" rx="12" ry="9" fill="#ffc2dd"/><ellipse cx="72" cy="65" rx="11" ry="8" fill="#bff0d8"/><ellipse cx="66" cy="28" rx="8" ry="5.5" fill="#fff1a8"/>',
    robeMarks: '<ellipse cx="40" cy="84" rx="8" ry="7" fill="#bfe0ff"/><ellipse cx="62" cy="72" rx="6" ry="5" fill="#ffc2dd"/>',
    back: flame(10, 62) + tube('M62 84 Q72 86 73 78', '#ece2ff', 3.4),
    mid: earsR('#d6c4fb', '#ffc2dd') })
    + tube('M50 54 Q51 65 44 67.5', '#d6c4fb', 6.4) + `<circle cx="42.6" cy="67.6" r="1.1" fill="${INK}"/>`
    // the dream it just ate (and burped back up)
    + `<circle cx="71" cy="27" r="1.8" fill="#ffd9ec" ${o(1.6)}/><circle cx="75" cy="22" r="2.6" fill="#ffd9ec" ${o(1.8)}/>`
    + `<path d="M70 17 Q65 17 65 12.5 Q65 8 70.5 8.5 Q72 3 79 4.5 Q85 2 88 7.5 Q94 8 93.5 13.5 Q93 17.5 88 17.5Z" fill="#ffd9ec" ${o(2.4)}/>` + star(79, 11, 4, '#ffe14d', true, 12),
  // ---------- SSR ----------
  yokai_raijin: () => chibi({ skin: '#5ab8ff', eye: 'happy', mouth: 'open', robeMarks: shorts('#ff9a3d'),
    // the ring of thunder drums
    back: `<circle cx="50" cy="47" r="36" fill="none" ${o(5.6)}/><circle cx="50" cy="47" r="36" fill="none" stroke="${GOLD}" stroke-width="2.2"/>`
      + [-96, -58, -20, 20, 58, 96].map((d) => { const r = (d * Math.PI) / 180; const x = (50 + 36 * Math.sin(r)).toFixed(1); const y = (47 - 36 * Math.cos(r)).toFixed(1);
        return `<circle cx="${x}" cy="${y}" r="6.4" fill="${RED}" ${o(2.4)}/><circle cx="${x}" cy="${y}" r="3.6" fill="#fff3d6"/><circle cx="${x}" cy="${y}" r="1.3" fill="${RED}"/>`; }).join('')
      + flame(10, 80) + bolt(90, 76, 1.1) + bolt(13, 16, 0.8) })
    + `<path d="M24 43 L17 31 L27 33 L25 20 L36 27 L41 13 L50 24 L59 13 L64 27 L75 20 L73 33 L83 31 L76 43 L68 35 L62 41 L56 34 L50 40 L44 34 L38 41 L32 35Z" fill="#ffe14d" ${o(2.6)}/>`
    + tube('M27 75 L19 62', '#c98d54', 2) + `<circle cx="18.5" cy="61" r="3" fill="#fff3d6" ${o(2)}/>` + hand(28, 76, '#5ab8ff')
    + tube('M73 75 L81 62', '#c98d54', 2) + `<circle cx="81.5" cy="61" r="3" fill="#fff3d6" ${o(2)}/>` + hand(72, 76, '#5ab8ff'),
  yokai_fujin: () => chibi({ skin: '#4fd0a0', eye: 'cross', mouth: 'o', robeMarks: `<rect x="30" y="77" width="40" height="14" fill="#b98cff"/>${line('M30 77 L70 77', INK, 2.2)}${line('M40 82 l0 .1 M48 85 l0 .1 M56 81.5 l0 .1 M62 86 l0 .1', '#fff', 2.6)}`,
    // the wind bag billows over his shoulders
    back: `${cel('<path d="M19 82 C3 34 26 5 50 5 C74 5 97 34 81 82 L75 80 C86 44 68 22 50 22 C32 22 14 44 25 80Z"/>', '#fff0cc')}${line('M15 50 Q20 47 24 51 M33 11 Q37 16 35 23 M67 11 Q63 16 65 23 M85 50 Q80 47 76 51 M20 30 Q25 30 27 35 M80 30 Q75 30 73 35', '#d9bf85', 2)}${flame(91, 86, 0.8)}`,
    mid: cel('<path d="M45 28 L50 11 L55 28Z"/>', '#fff1b8', { w: 2.6 }) })
    + `<path d="M24 41 Q19 32 28 29 Q29 21 38 24 Q43 17 50 23 Q57 17 62 24 Q71 21 72 29 Q81 32 76 41 Q64 30 50 31 Q36 30 24 41Z" fill="#ff9a3d" ${o(2.6)}/>`
    + line('M22 74 L26 84 M78 74 L74 84', '#8c5a2e', 2.6) + hand(25, 79, '#4fd0a0') + hand(75, 79, '#4fd0a0')
    + swirl(10, 88) + swirl(60, 62, 1),
  // ---------- UR ----------
  yokai_ninetail: () => ground(50, 30) + [-72, 72, -54, 54, -36, 36, -18, 18, 0].map(foxTail).join('')
    + `<g transform="translate(50 92) scale(.88) translate(-50 -92)">` + chibi({ w: 3.6, skin: '#fff6d6', eye: 'sparkle', mouth: 'cat',
      marks: `<path d="M50 28 Q54 33 50 41 Q46 33 50 28Z" fill="${RED}"/>`,
      robeMarks: `<path d="M34 66 Q50 74 66 66 L66 71 Q50 79 34 71Z" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><circle cx="50" cy="78" r="3" fill="${GOLD}" stroke="${INK}" stroke-width="1.6"/>`,
      mid: earsP(GOLD, '#fff3b0') }).replace(ground(50, 26), '')
    + nose(56) + '</g>' + flame(10, 86, 0.85)
    + sparkle(9, 22, 5, '#fff', true) + sparkle(92, 16, 4, '#fff', true) + sparkle(91, 84, 4.5, '#fff', true),
  // ---------- SECRET ----------
  yokai_lord: () => `<circle cx="50" cy="50" r="44" fill="#b98cff" opacity=".28"/><circle cx="50" cy="45" r="33" fill="#ffe98a" opacity=".55"/>`
    + [-106, -72, -38, 38, 72, 106].map((d) => { const r = (d * Math.PI) / 180; return flame((50 + 41 * Math.sin(r)).toFixed(1), (50 - 41 * Math.cos(r)).toFixed(1), 0.85); }).join('')
    + chibi({ skin: '#f3ecff', robe: '#5a34b0', foot: '#2c1a5e', eye: 'sleepy', mouth: 'smile',
      robeMarks: `${line('M41 65 L51 78 M59 65 L48 74', GOLD, 2.4)}<rect x="30" y="78" width="40" height="5.5" fill="${GOLD}" stroke="${INK}" stroke-width="1.8"/>`,
      back: cel('<path d="M33 66 Q22 78 17 90 L83 90 Q78 78 67 66Z"/>', '#2c1a5e') + line('M21 86.5 L79 86.5', GOLD, 2) })
    // the tall court hat with a crescent crest
    + cel('<path d="M35 30 Q31 8 46 4 Q60 1 63 12 Q66 20 65 30 Q50 24 35 30Z"/>', '#2c1a5e')
    + `<path d="M33 29 Q50 22 67 29 L67 34.5 Q50 27.5 33 34.5Z" fill="${GOLD}" ${o(2.4)}/><path d="M53 9 A6 6 0 1 0 53 21 A7.5 7.5 0 0 1 53 9Z" fill="${GOLD}" ${o(1.6)}/>`
    // a folding fan
    + `<path d="M30 80 L13 70 Q16 58 28 55Z" fill="${GOLD}" ${o(2.4)}/>${line('M30 80 L17 64 M30 80 L22 58.5', '#e8a400', 1.6)}<circle cx="21" cy="66" r="2.6" fill="${RED}"/>` + hand(30, 79, '#f3ecff')
    + sparkle(8, 14, 5, '#fff', true) + sparkle(92, 12, 6, '#fff', true) + sparkle(93, 82, 4, '#fff', true) + sparkle(7, 86, 3.5, '#fff', true),
};
