// Series 7: Mecha Buddies. One super-deformed robot seen from the front: a big rounded-box head with a dark visor
// (the kit's eyes glow on it), a barrel body with a chest light, mitten hands and big boots. "Units" are the small
// work robots; "Frames" wear hero armor (shoulder pads, a V crest). Each toy swaps colors, headgear, tool and mood.
import { cel, inside, eyes, mouth as kitMouth, blush, ground, gloss, o, shade, sparkle, star, INK } from '../toykit.js';

const HEAD = '<path d="M22 37 Q22 25 34 25 L66 25 Q78 25 78 37 L79 51 Q79 63 67 63 L33 63 Q21 63 21 51Z"/>';
const VISOR = '<path d="M29 43 Q29 37 35 37 L65 37 Q71 37 71 43 L71 50 Q71 57 64 57 L36 57 Q29 57 29 50Z"/>';
const BODY = '<path d="M35.5 60 L64.5 60 Q68.5 71 65 83 L35 83 Q31.5 71 35.5 60Z"/>';
const GOLD = '#ffd23a'; const STEEL = '#d3dbe9'; const WHITE = '#f6f8fd';

const X = (s, d) => 50 + s * d; // mirror around the center line: s is -1 (left) or 1 (right)
const both = (f) => f(-1) + f(1);
const paint = (shape, attrs) => shape.replace(/\s*\/>\s*$/, ` ${attrs}/>`);
const line = (d, color, w = 2, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
// A colored line with an ink edge (tubes, tails, signal arcs).
const tube = (d, color, w = 4, edge = 2.8) => `<path d="${d}" fill="none" ${o(w + edge * 2)}/>${line(d, color, w)}`;
const dot = (x, y, r, fill, w = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${w ? o(w) : ''}/>`;

// Arms: a thick tube from the shoulder through the pose points, ending in a mitten.
const POSE = { down: [[25.5, 77]], out: [[32, 70]], up: [[29, 67], [33.5, 57]], hip: [[28, 70], [20.5, 77]] };
const mitt = (s, pose, fill) => { const [x, y] = POSE[pose].at(-1); return cel(`<circle cx="${X(s, x)}" cy="${y}" r="5.6"/>`, fill, { w: 2.8, dx: -1.6, dy: -1.8 }); };
const arm = (s, pose, c, hand) => tube(`M${X(s, 17)} 66 ${POSE[pose].map(([x, y]) => `L${X(s, x)} ${y}`).join(' ')}`, c, 5.4, 3) + mitt(s, pose, hand);

const boot = (s) => `<path d="M${X(s, 1.8)} 91.5 L${X(s, 2.4)} 80 L${X(s, 13)} 80 Q${X(s, 19.5)} 81 ${X(s, 19.5)} 91.5Z"/>`;
const ear = (s, c) => cel(`<rect x="${X(s, 29) - 4.5}" y="41" width="9" height="13" rx="3.5"/>`, c, { w: 2.8 });
const ant = (c = '#ff4b5c') => `<path d="M50 27 V18" fill="none" ${o()}/>` + cel('<circle cx="50" cy="15.5" r="4"/>', c, { w: 2.6, dx: -1.2, dy: -1.4 });
const fin = (c) => cel('<path d="M45 28 L48 14 Q50 11.5 52 14 L55 28Z"/>', c, { w: 2.8 });
// Hero armor: shoulder pads and the V crest with a gem.
const pad = (s, c, trim = GOLD) => cel(`<path d="M${X(s, 13)} 60 L${X(s, 29)} 56.5 L${X(s, 37)} 62 L${X(s, 34)} 73 L${X(s, 15)} 71.5Z"/>`, c, { w: 2.8 }) + line(`M${X(s, 29.5)} 68.5 L${X(s, 34)} 69.5`, trim, 2.4);
const vcrest = (c = GOLD, k = 1, gem = '#ff4b5c') => `<path d="M50 39 L${50 - 18 * k} ${39 - 22 * k} L50 ${39 - 9 * k} L${50 + 18 * k} ${39 - 22 * k}Z" fill="${c}" ${o(2.8)}/>` + (gem ? dot(50, 39 - 5.2 * k, 2.3 * k, gem, 1.6) : '');
const plus = (cx, cy, r, fill) => { const t = r * 0.36; return `<path d="M${cx - t} ${cy - r} H${cx + t} V${cy - t} H${cx + r} V${cy + t} H${cx + t} V${cy + r} H${cx - t} V${cy + t} H${cx - r} V${cy - t} H${cx - t}Z" fill="${fill}" ${o(1.4)}/>`; };
const flame = (cx, cy, k = 1, rot = 0) => `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${k})"><path d="M0 -10 Q8 -2 6 4 Q4 9 0 9 Q-7 9 -7 2 Q-7 -2 -3 -4 Q-1 -7 0 -10Z" fill="#ff7a2e" ${o(2.6 / k)}/><path d="M0 -3 Q3.4 1 2.6 4 Q2 6.4 0 6.4 Q-3 6.4 -3 3 Q-3 0 0 -3Z" fill="#ffe14d"/></g>`;
const band = (fill, y1 = 27, y2 = 35) => `<path d="M15 ${y1} H85 V${y2} H15Z" fill="${fill}"/>`;

// The robot. opts: c head, b body, c2 limbs and ears, hand, boots, visor, glow (eye and chest light color), eye / mouth
// (kit styles), gap / r (eyes), la / ra (arm pose or null), lc / rc (arm colors), top (antenna, behind the head),
// back (behind everything), legs (replaces the boots), mid (over the body, behind the head: shoulder pads),
// headMarks / bodyMarks / vis (drawn inside the head, body, visor), vshape (visor shape), chest (light color or svg).
function bot({ c = WHITE, b = c, c2 = '#5ab8ff', hand = c, boots = c2, visor = '#262347', vshape = VISOR, glow = '#7df9ff', eye = 'sparkle', mouth = 'none',
  gap = 20, r = 3.8, cheeks = '#ff8fc0', la = 'down', ra = 'down', lc = c2, rc = c2, top = ant(), ears = c2, back = '', legs, mid = '', headMarks = '', bodyMarks = '', vis = '', chest = glow, gw = 29 } = {}) {
  const cy = mouth === 'none' ? 47 : 45.5;
  return ground(50, gw) + back
    + (la ? arm(-1, la, lc, hand) : '') + (ra ? arm(1, ra, rc, hand) : '')
    + (legs ?? both((s) => cel(boot(s), boots) + line(`M${X(s, 7)} 86.5 Q${X(s, 13)} 84.5 ${X(s, 19)} 87.5`, INK, 1.6, 'opacity=".5"')))
    + cel(BODY, b) + inside(BODY, bodyMarks + line('M30 79.5 H70', INK, 1.6, 'opacity=".5"'))
    + (chest.startsWith('#') ? dot(50, 71, 4.2, chest, 2.2) + dot(48.8, 69.8, 1.3, '#fff', 0) : chest)
    + mid + (ears ? both((s) => ear(s, ears)) : '') + top
    + cel(HEAD, c) + inside(HEAD, headMarks + line('M24 34 Q50 30.5 76 34', INK, 1.5, 'opacity=".4"')) + gloss(32, 30.5, 5.5, 2, -25, 0.75)
    + line('M46.5 59 V61 M50 59 V61 M53.5 59 V61', INK, 1.5, 'opacity=".6"') + dot(26.5, 57.5, 1.1, INK, 0) + dot(73.5, 57.5, 1.1, INK, 0)
    + paint(vshape, `fill="${visor}"`)
    + inside(vshape, `<path d="M56 30 L64 30 L52 62 L44 62Z" fill="#fff" opacity=".1"/>${eyes(50, cy, { gap, r, style: eye, color: glow })}`
      + (mouth === 'none' ? '' : kitMouth(50, cy + r * 1.4, mouth, 0.8, glow)) + (cheeks ? blush(50, cy + 6, gap + 14, { color: cheeks, rx: 3.6, ry: 2 }) : '') + vis, { w: 2.8 });
}

const hazard = (y1, y2, a = '#2b2840', bcol = '#ffc928') => band(a, y1, y2) + [12, 24, 36, 48, 60, 72, 84].map((x) => `<path d="M${x} ${y2 + 1} L${x + 7} ${y1 - 1}" stroke="${bcol}" stroke-width="5"/>`).join('');
const BLADE = '<path d="M14.5 75.5 Q50 71 85.5 75.5 L87 91.5 Q50 88 13 91.5Z"/>';
const bubble = (x, y, r) => dot(x, y, r, '#d6f6ff', 1.8) + dot(x - r * 0.3, y - r * 0.3, r * 0.3, '#fff', 0);
const drop = (x, y) => `<path d="M${x} ${y} Q${x - 3.4} ${y + 5.5} ${x} ${y + 7.5} Q${x + 3.4} ${y + 5.5} ${x} ${y}Z" fill="#7fd8ff" ${o(1.6)}/>`;
const shuriken = (cx, cy, r) => `<path d="M${cx} ${cy - r} L${cx + r * 0.3} ${cy - r * 0.3} L${cx + r} ${cy} L${cx + r * 0.3} ${cy + r * 0.3} L${cx} ${cy + r} L${cx - r * 0.3} ${cy + r * 0.3} L${cx - r} ${cy} L${cx - r * 0.3} ${cy - r * 0.3}Z" fill="${STEEL}" ${o(2.2)} transform="rotate(20 ${cx} ${cy})"/>` + dot(cx, cy, 1.5, INK, 0);
const chain = (pts) => pts.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${i % 2 ? 1.5 : 2.3}" ry="${i % 2 ? 2.3 : 1.7}" fill="none" ${o(3.4)}/><ellipse cx="${x}" cy="${y}" rx="${i % 2 ? 1.5 : 2.3}" ry="${i % 2 ? 2.3 : 1.7}" fill="none" stroke="${STEEL}" stroke-width="1.3"/>`).join('');
// A paper sealing tag (no writing: just brush squiggles and a red seal).
const tag = (x, y, rot, h = 24) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M-5 0 H5 V${h} L0 ${h - 3} L-5 ${h}Z" fill="#fff3c4" ${o(2.2)}/>${line(`M-2 4 Q2 6 -1.5 8.5 Q2 10 -1 12.5 M1.5 4.5 V${h - 9}`, '#e8344e', 1.5)}${dot(0, h - 6.5, 1.8, '#e8344e', 0)}</g>`;

export default {
  // ---------- N ----------
  mecha_scout: () => bot({ c2: '#4fb0ff', eye: 'wide', mouth: 'o', la: 'hip', ra: 'hip', top: ant(GOLD), headMarks: '<path d="M15 20 H85 V34 Q50 29.5 15 34Z" fill="#4fb0ff"/>',
    back: line('M80 44 L87 22', INK, 2.6) + dot(87.4, 20.5, 2.8, '#ff4b5c', 2) })
    // lost: reading the map with both hands
    + `<path d="M34.5 68 L45 66 L55 68 L65.5 66 L65.5 83 L55 85 L45 83 L34.5 85Z" fill="#fff3c4" ${o(2.6)}/>${line('M45 66 V83 M55 68 V85', '#d9c98f', 1.4)}`
    + line('M38.5 80 Q42 72 47.5 76.5 Q52 80 57 74.5', '#4fb0ff', 1.8, 'stroke-dasharray="2.4 2.4"') + line('M57.5 70 L62 74.5 M62 70 L57.5 74.5', '#ff4b5c', 2.2)
    + mitt(-1, 'hip', WHITE) + mitt(1, 'hip', WHITE),
  mecha_dozer: () => bot({ c: '#ffc928', c2: '#5d5873', eye: 'happy', mouth: 'grin', glow: '#fff7c2', la: 'hip', ra: 'hip', gw: 36, headMarks: hazard(24, 32),
    top: `<path d="M44 27 V22 Q44 16 50 16 Q56 16 56 22 V27Z" fill="#ff7a2e" ${o(2.8)}/>${gloss(47.5, 20, 2, 1.1, -30, 0.8)}` })
    + cel(BLADE, STEEL) + inside(BLADE, '<path d="M10 74 Q50 69.5 90 74 V79.5 Q50 75 10 79.5Z" fill="#f3f6fc"/>' + line('M10 91 Q50 87.5 90 91', '#5d5873', 4.4))
    + dot(22, 84, 1.3, INK, 0) + dot(78, 84, 1.3, INK, 0) + mitt(-1, 'hip', '#ffc928') + mitt(1, 'hip', '#ffc928'),
  mecha_diver: () => bubble(86, 33, 4.2) + bubble(90.5, 21, 2.8) + bubble(12, 30, 3.2)
    + bot({ c: '#25c4c0', c2: '#127f8f', mouth: 'o', gap: 16, cheeks: null, vshape: '<circle cx="50" cy="44.5" r="12.6"/>', visor: '#1d3a6e', chest: '#ffe14d', gw: 34,
      headMarks: dot(50, 44.5, 17.8, '#ffc94d', 2.4),
      top: tube('M67 30 Q68 13 80 15', '#ff7a2e', 3.4, 2.6),
      legs: both((s) => cel(`<path d="M${X(s, 2)} 91.5 L${X(s, 3)} 81 L${X(s, 12)} 81 L${X(s, 31)} 86.5 Q${X(s, 34)} 91.5 ${X(s, 29)} 91.5Z"/>`, '#ffb020', { w: 2.8 }) + line(`M${X(s, 13)} 85 L${X(s, 27)} 89 M${X(s, 9)} 86 L${X(s, 17)} 90`, INK, 1.5, 'opacity=".5"')) }),
  mecha_cargo: () => bot({ c: '#a9bb5c', c2: '#6c7c3a', hand: '#f0e2b0', eye: 'cross', mouth: 'o', glow: '#fff27a', la: 'up', ra: 'up', top: '', chest: '#ff9a3d',
    bodyMarks: line('M33 60 L67 84 M67 60 L33 84', '#8a5a2e', 3.6) })
    // the crate rides on its head, snacks poking out
    + `<path d="M36 13 L38 4.5 L43 5.5 L42 13Z" fill="#ff7aa8" ${o(2)}/><path d="M55 13 L55 6 Q59.5 2 64 6 L64 13Z" fill="#7dd6ff" ${o(2)}/>${line('M46.5 13 L48.5 5', '#8a5a2e', 2.6)}${dot(49, 4.6, 2.4, '#ffe14d', 1.8)}`
    + cel('<rect x="28" y="12" width="44" height="17" rx="2"/>', '#e9a856') + inside('<rect x="28" y="12" width="44" height="17" rx="2"/>', line('M27 20.5 H73', '#b5742f', 1.8) + line('M39 10 V30 M61 10 V30', '#6c7c3a', 4.6))
    + drop(86, 30),
  mecha_medic: () => bot({ c2: '#35cf9b', eye: 'happy', mouth: 'smile', glow: '#a8ffe0', ra: 'up', chest: plus(50, 71, 5, '#35cf9b'), headMarks: band('#c9f5e4', 24, 26.5),
    top: `<path d="M43.5 27 V21 Q43.5 14.5 50 14.5 Q56.5 14.5 56.5 21 V27Z" fill="#ff4b5c" ${o(2.8)}/>${gloss(47.3, 19.5, 2.2, 1.2, -30, 0.8)}${line('M38.5 17 L34.5 14 M61.5 17 L65.5 14 M50 10 V6.5', INK, 2)}` })
    + plus(50, 30.3, 4.4, '#35cf9b')
    // a giant sticking plaster for 40-ton boo-boos
    + `<g transform="rotate(18 85 46)"><rect x="80" y="32" width="10" height="27" rx="4.6" fill="#ffc9a0" ${o(2.4)}/><rect x="80" y="41" width="10" height="9" fill="#fff5ea" ${o(1.6)}/><path d="M83 35.5 l0 .1 M87 35.5 l0 .1 M83 55 l0 .1 M87 55 l0 .1" fill="none" stroke="#d99870" stroke-width="1.6" stroke-linecap="round"/></g>`
    + mitt(1, 'up', WHITE),
  // ---------- R ----------
  mecha_ninja: () => bot({ c: '#394b87', c2: '#27325c', hand: '#394b87', eye: 'wink', glow: '#b8ff5a', cheeks: null, la: 'up', chest: '#b8ff5a', top: cel('<path d="M46 28 L52 13 L56 28Z"/>', '#27325c', { w: 2.8 }), headMarks: band('#27325c', 26.5, 34.5) })
    + `<rect x="39" y="25.5" width="22" height="9.5" rx="2.2" fill="${STEEL}" ${o(2.4)}/>${sparkle(50, 30.3, 3.4, INK)}`
    // scarf over the mouth, tails flying
    + `<path d="M66 61 Q80 56 93 60 L88 64 L92 70 Q80 65 67 68Z" fill="#ff4b5c" ${o(2.6)}/><path d="M66 65 Q78 68 86 78 L80 77 L78 83 Q72 73 64 70Z" fill="${shade('#ff4b5c', -0.18)}" ${o(2.6)}/>`
    + cel('<path d="M29 58.5 Q50 64.5 71 58.5 L72.5 66.5 Q50 73 27.5 66.5Z"/>', '#ff4b5c', { w: 2.8 }) + line('M40 65 Q43 66.5 46 66.8', shade('#ff4b5c', -0.3), 1.6)
    + shuriken(13.5, 45.5, 7.5),
  mecha_rocket: () => bot({ c: WHITE, b: '#ff4b4b', c2: '#ff4b4b', eye: 'star', mouth: 'open', top: fin('#ff4b4b'), gw: 34, headMarks: band('#6b4a3e', 28.5, 33.5), bodyMarks: line('M30 66 H70', WHITE, 3),
    back: both((s) => flame(X(s, 35), 85.5, 0.82, 180) + cel(`<path d="M${X(s, 29.5)} 79 V63 Q${X(s, 35)} 51 ${X(s, 40.5)} 63 V79Z"/>`, WHITE, { w: 2.8 }) + inside(`<path d="M${X(s, 29.5)} 79 V63 Q${X(s, 35)} 51 ${X(s, 40.5)} 63 V79Z"/>`, `<path d="M${X(s, 28)} 50 H${X(s, 42)} V61.5 H${X(s, 28)}Z" fill="#ff4b4b"/><path d="M${X(s, 28)} 74.5 H${X(s, 42)} V80 H${X(s, 28)}Z" fill="#5d5873"/>`, { w: 2.8 })) })
    // flight goggles pushed up on the forehead
    + both((s) => dot(X(s, 8), 31, 5.4, '#9fe8ff', 2.6) + gloss(X(s, 8) - 1.4, 29.6, 1.8, 1, -30, 0.9)) + line('M47.4 31 H52.6', INK, 2.6),
  mecha_drill: () => bot({ c: '#ff8a2b', c2: '#655f7c', eye: 'angry', mouth: 'grin', glow: '#fff27a', la: 'hip', ra: 'up', chest: '#7df9ff',
    top: cel('<path d="M35 29 L50 5 L65 29Z"/>', STEEL) + inside('<path d="M35 29 L50 5 L65 29Z"/>', line('M34 26 L66 19 M36 19 L64 12.5 M40 12 L60 7.5', '#8893aa', 2.4)) + gloss(45, 17, 3.4, 1.2, -58, 0.8) })
    + `<rect x="33" y="23" width="34" height="7" rx="3.2" fill="#655f7c" ${o(2.8)}/>` + dot(39, 26.5, 1, STEEL, 0) + dot(50, 26.5, 1, STEEL, 0) + dot(61, 26.5, 1, STEEL, 0),
  mecha_radar: () => bot({ c: '#43d87e', c2: '#1b9a62', mouth: 'tongue', glow: '#fff27a', la: 'up', chest: '#ff7aa8',
    top: `<g transform="rotate(18 50 27)">${line('M50 29 V20', INK, 3.2)}${cel('<path d="M29 16.5 Q31 29 50 29 Q69 29 71 16.5Z"/>', STEEL)}<ellipse cx="50" cy="16.5" rx="21" ry="4.8" fill="#eef2fa" ${o(2.8)}/>${line('M50 16.5 V10', INK, 2.4)}${dot(50, 9, 2.6, '#ff4b5c', 2)}</g>` })
    + tube('M78.5 9.5 Q83.5 16 80.5 23', '#ffe14d', 2.2, 1.5) + tube('M85 6 Q92 16 87 27', '#ffe14d', 2.2, 1.5),
  // ---------- SR ----------
  mecha_samurai: () => bot({ c: '#e8344e', c2: '#3d3655', hand: '#e8344e', eye: 'angry', mouth: 'flat', glow: '#ffe14d', ra: 'out', ears: null, chest: GOLD,
    headMarks: line('M50 24 V36 M39 24 L37 35 M61 24 L63 35', shade('#e8344e', -0.28), 1.8), bodyMarks: line('M30 65.5 H70 M30 75 H70', GOLD, 2),
    top: both((s) => cel(`<path d="M${X(s, 26)} 33 L${X(s, 39)} 27 L${X(s, 37)} 42 L${X(s, 27)} 45Z"/>`, GOLD, { w: 2.8 })),
    mid: pad(-1, '#e8344e') + pad(1, '#e8344e') })
    // helmet crest: a golden crescent
    + cel('<path d="M31 11 Q36 27 50 28 Q64 27 69 11 Q66 36 50 37 Q34 36 31 11Z"/>', GOLD, { w: 2.8 }) + dot(50, 32.5, 2.4, '#e8344e', 1.6)
    // the foam katana
    + `<g transform="rotate(9 82 70)"><path d="M77.2 66 L77.6 31 Q82 20 86.4 31 L86.8 66Z" fill="#f1f5ff" ${o(2.8)}/>${line('M84 62 V33', '#bccbe6', 2)}${line('M80 60 V34', '#fff', 1.6)}<rect x="79.6" y="72" width="4.8" height="9" rx="1.6" fill="#3d3655" ${o(2.2)}/><ellipse cx="82" cy="66.5" rx="7.4" ry="2.6" fill="${GOLD}" ${o(2.2)}/></g>`
    + mitt(1, 'out', '#e8344e'),
  mecha_angel: () => bot({ c: '#fdfdff', c2: '#ffcf40', eye: 'sleepy', mouth: 'smile', glow: '#ffe89a', chest: '#7df9ff', ears: null, bodyMarks: line('M30 65 H70', GOLD, 2),
    top: tube('M37 14.5 A13 4 0 1 0 63 14.5 A13 4 0 1 0 37 14.5', GOLD, 2.8, 2.2),
    back: both((s) => cel(`<path d="M${X(s, 18)} 64 L${X(s, 27)} 40 Q${X(s, 37)} 25 ${X(s, 47.5)} 24 Q${X(s, 45.5)} 31 ${X(s, 42.5)} 35 Q${X(s, 47.5)} 37.5 ${X(s, 47)} 44.5 Q${X(s, 42.5)} 44 ${X(s, 39.5)} 46 Q${X(s, 43.5)} 50 ${X(s, 42)} 56.5 Q${X(s, 37)} 55 ${X(s, 34)} 57 Q${X(s, 35)} 63 ${X(s, 30)} 67Z"/>`, '#fdfdff', { w: 2.8, dark: '#c9dcff' })
      + line(`M${X(s, 31)} 44 Q${X(s, 37)} 37 ${X(s, 42)} 34.5 M${X(s, 32)} 51 Q${X(s, 36)} 47 ${X(s, 39.5)} 46`, '#a9c4f5', 1.6)),
    mid: pad(-1, '#fdfdff') + pad(1, '#fdfdff') })
    + vcrest(GOLD, 0.8, '#7df9ff'),
  mecha_tank: () => bot({ c: '#8a97b0', c2: '#59637c', eye: 'dot', mouth: 'flat', glow: '#ffb020', cheeks: null, la: null, ra: null, gw: 38, chest: '#ffb020',
    top: `<g transform="rotate(24 60 26)"><rect x="55" y="9" width="10" height="19" rx="1.6" fill="#59637c" ${o(2.8)}/><rect x="53" y="6.5" width="14" height="6" rx="2" fill="#8a97b0" ${o(2.6)}/></g>`,
    legs: `<rect x="17" y="79" width="66" height="13" rx="6.5" fill="#3b4156" ${o()}/>` + [26, 38, 50, 62, 74].map((x) => dot(x, 85.5, 3.3, '#aab4c8', 1.8)).join(''),
    mid: both((s) => cel(`<path d="M${X(s, 23.5)} 56 L${X(s, 41)} 54 L${X(s, 42.5)} 77 L${X(s, 34)} 87 L${X(s, 23.5)} 81Z"/>`, '#6f7c96') + line(`M${X(s, 27.5)} 62 L${X(s, 38)} 61`, '#ffb020', 3) + dot(X(s, 28), 77, 1.2, INK, 0) + dot(X(s, 37.5), 76, 1.2, INK, 0)) })
    + vcrest('#ffb020', 0.75, null),
  // ---------- SSR ----------
  mecha_dragon: () => bot({ c: '#14b673', c2: '#0c8357', hand: '#14b673', mouth: 'fang', glow: '#fff27a', la: 'up', ears: null, chest: '#ff4b5c',
    bodyMarks: '<ellipse cx="50" cy="73" rx="10.5" ry="12" fill="#ffe9a0"/>' + line('M41 67 H59 M40 73 H60 M41 78.5 H59', '#e0b85a', 1.5),
    back: tube('M64 84 Q93 88 89 66', '#14b673', 5.4, 3) + `<path d="M89 68 L82.5 62.5 L91 52 L96 64.5Z" fill="${GOLD}" ${o(2.6)}/>`,
    top: cel('<path d="M41 28 L44.5 19.5 L47.5 25 L50 16 L52.5 25 L55.5 19.5 L59 28Z"/>', '#ff7a2e', { w: 2.6 })
      + both((s) => cel(`<path d="M${X(s, 12)} 29 Q${X(s, 13)} 15 ${X(s, 29)} 6 Q${X(s, 23.5)} 17 ${X(s, 22)} 29Z"/>`, '#fff0b8', { w: 2.8, dark: GOLD }) + line(`M${X(s, 15.5)} 22.5 L${X(s, 20.5)} 23.5 M${X(s, 19)} 16 L${X(s, 23)} 17.5`, '#d9a520', 1.6) + cel(`<path d="M${X(s, 26)} 39 L${X(s, 37)} 35 L${X(s, 33.5)} 43 L${X(s, 38)} 47 L${X(s, 33.5)} 51 L${X(s, 36)} 57 L${X(s, 26)} 57Z"/>`, GOLD, { w: 2.6 })),
    vis: '<path d="M27 35 H73 V39.5 L68 44.5 L63 39.5 L58 44.5 L53.5 39.5 L50 43 L46.5 39.5 L42 44.5 L37 39.5 L32 44.5 L27 39.5Z" fill="#fff"/>',
    mid: pad(-1, '#14b673') + pad(1, '#14b673') })
    + dot(45.5, 31, 1.5, INK, 0) + dot(54.5, 31, 1.5, INK, 0) + line('M33 29 L41 31.5 M67 29 L59 31.5', shade('#14b673', -0.4), 2.2)
    + flame(14.5, 42, 0.95, -8),
  mecha_phantom: () => bot({ c: '#3f3a58', c2: '#2c2842', visor: '#150d26', glow: '#ff4fc3', gap: 0, r: 5, cheeks: null, ears: null, chest: '#ff4fc3',
    headMarks: line('M50 20 V37 M14 47 H29 M71 47 H86', '#ff4fc3', 2), bodyMarks: line('M35 62 L44 71 M65 62 L56 71', '#ff4fc3', 2),
    back: cel('<path d="M28 56 Q10 66 7 91 L14 84 L20 92 L27 85 L34 92 L50 86 L66 92 L73 85 L80 92 L86 84 L93 91 Q90 66 72 56Z"/>', '#7a2fbf', { w: 2.8 }),
    top: both((s) => cel(`<path d="M${X(s, 26)} 42 L${X(s, 38)} 28 L${X(s, 32)} 53Z"/>`, '#2c2842', { w: 2.6 })) + cel('<path d="M47 28 L43 10 L55 28Z"/>', '#2c2842', { w: 2.6 }),
    mid: pad(-1, '#3f3a58', '#ff4fc3') + pad(1, '#3f3a58', '#ff4fc3') })
    + vcrest('#ff4fc3', 0.72, null) + both((s) => line(`M${X(s, 6)} 86.5 H${X(s, 16)}`, '#ff4fc3', 2)),
  // ---------- UR ----------
  mecha_combiner: () => bot({ c: '#ff4b4b', b: '#3d7bff', hand: WHITE, boots: '#ff7ab8', eye: 'sparkle', mouth: 'grin', glow: '#fff27a', la: 'down', ra: 'up', lc: '#ffc928', rc: '#3fd67c', ears: WHITE, top: '', gw: 33,
    chest: star(50, 71, 6.6), bodyMarks: line('M30 79.5 H70', WHITE, 4), headMarks: band(WHITE, 59, 66),
    mid: both((s) => cel(`<path d="M${X(s, 12)} 59.5 L${X(s, 31)} 55 L${X(s, 39)} 59.5 L${X(s, 36.5)} 72 L${X(s, 14)} 71.5Z"/>`, s < 0 ? '#ffc928' : '#3fd67c', { w: 2.8 }) + dot(X(s, 31), 64.5, 2.2, WHITE, 1.6)) })
    + vcrest(GOLD, 1.3, '#3fd67c') + mitt(1, 'up', WHITE)
    + sparkle(13, 34, 5, '#fff', true) + sparkle(90, 34, 4.2, '#fff', true) + sparkle(11, 86, 3.4, '#fff', true),
  // ---------- SECRET ----------
  mecha_zero: () => `<circle cx="50" cy="52" r="42" fill="#5ad1ff" opacity=".3"/>`
    + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M50 52 L46 6 L54 6Z" fill="#a5ecff" opacity=".75" transform="rotate(${a + 22.5} 50 52)"/>`).join('')
    // the seal wheel behind its head
    + tube('M19 44 A31 31 0 1 1 81 44', GOLD, 3.6, 2.6) + [-60, -30, 0, 30, 60].map((a) => `<path d="M46.5 13 L50 4.5 L53.5 13 L50 16Z" fill="${GOLD}" ${o(2.2)} transform="rotate(${a} 50 44)"/>`).join('')
    + bot({ c: '#fff6e4', c2: '#e9c46a', hand: '#fff6e4', boots: GOLD, eye: 'sparkle', glow: '#7df9ff', cheeks: '#7df9ff', top: ant('#7df9ff'), ears: GOLD,
      headMarks: band(GOLD, 24, 27), bodyMarks: line('M30 64 H70', GOLD, 2.4),
      chest: `<circle cx="50" cy="71" r="9" fill="#7df9ff" opacity=".45"/>${dot(50, 71, 5.6, '#7df9ff', 2.4)}${dot(50, 71, 2.6, '#fff', 0)}` })
    + chain([[20, 82], [18, 85.5], [20, 89], [80, 82], [82, 85.5], [80, 89]]) + both((s) => line(`M${X(s, 21.5)} 80.5 Q${X(s, 26.5)} 83.5 ${X(s, 31)} 79.5`, GOLD, 2.6))
    + tag(61, 27.5, -7, 26) + tag(27, 61, 14, 17)
    + sparkle(11, 22, 5.5, '#fff', true) + sparkle(90, 18, 4.2, '#fff', true) + sparkle(91, 74, 4.6, '#fff', true) + sparkle(9, 62, 3.2, '#fff', true),
};
