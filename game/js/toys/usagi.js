// Series 8: Moon Usagi. One mochi-soft space rabbit seen from the front, sixteen costumes.
// The base is usagi(): long upright ears (each can lean or flop), a round body-head, a puff tail, a pink nose.
import { cel, inside, eyes, mouth, blush, ground, gloss, o, shade, sparkle, star, uid, INK } from '../toykit.js';

const WHITE = '#fffaf2';
const BODY = '<path d="M22 70 C22 54 33 44 50 44 C67 44 78 54 78 70 C78 84 68 90 50 90 C32 90 22 84 22 70Z"/>';
// Left-side parts; flip() mirrors a path (absolute "x y" pairs only) for the right side, so the light stays upper left.
const EAR = 'M30 52 C24 38 27 19 33 16 C39 17 45 34 44 49Z';
const EAR_IN = 'M34 46 C30.5 37 31.5 27 34 23 C37 26 40 36 39.5 45Z';
const FLOP = 'M44 49 C45 40 44 32 40 27 C36 22 26 22 20 28 C15 33 13 40 16 45 C20 44 24 38 28 36 C29 41 29 46 29 52Z';
const flip = (d) => d.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (_, x, y) => `${+(100 - x).toFixed(2)} ${y}`);
const P = (d) => `<path d="${d}"/>`;

// One ear. pose: degrees of outward lean (negative leans inward), 'flop' (bent over at the middle) or false (none).
function ear(right, pose, color, inner) {
  if (pose === false) return '';
  const f = right ? flip : (d) => d;
  if (pose === 'flop') {
    return cel(P(f(FLOP)), color) + `<path d="${f('M33.5 47 C33 43 33.5 39 35 36.5 L40 32.5 C41 37 40.5 42 40 46Z')}" fill="${inner}"/>`
      + `<path d="${f('M40.5 27.5 Q34 30 28.5 36')}" fill="none" ${o(2.2)}/>`;
  }
  const art = cel(P(f(EAR)), color) + `<path d="${f(EAR_IN)}" fill="${inner}"/>`;
  return pose ? `<g transform="rotate(${right ? pose : -pose} ${right ? 63 : 37} 50)">${art}</g>` : art;
}

// The rabbit face: kit eyes, a small pink nose, a tiny mouth tucked under it, blush.
function bface(cx, cy, { eye = 'sparkle', m = 'cat', nose = '#ff7aa8', color = INK, gap = 22, cheeks = true } = {}) {
  return (eye === 'none' ? '' : eyes(cx, cy, { gap, style: eye, color }))
    + (nose ? `<path d="M${cx - 2.5} ${cy + 3} Q${cx} ${cy + 1.8} ${cx + 2.5} ${cy + 3} Q${cx} ${cy + 6.6} ${cx - 2.5} ${cy + 3}Z" fill="${nose}" ${o(1.3, color)}/>` : '')
    + (m === 'none' ? '' : mouth(cx, cy + 7.8, m, 0.62, color))
    + (cheeks ? blush(cx, cy + 5.5, gap + 14, typeof cheeks === 'string' ? { color: cheeks } : {}) : '');
}

// The rabbit (no ground shadow). opts: fur, ear, inner, tail (color or false), feet (color or false), marks (inside the body),
// body (another body shape), rim (shade color of the body), eye / mouth / nose / fy (face height), earL / earR (see ear()).
function usagi({ fur = WHITE, ear: ec = fur, inner = '#ffb3c7', tail = fur, feet = fur, marks = '', body = BODY, rim, eye = 'sparkle', mouth: m = 'cat', nose, color, fy = 65, cheeks = true, earL = 0, earR = 0 } = {}) {
  return (tail ? cel('<circle cx="79.5" cy="80" r="6.8"/>', tail) : '')
    + ear(false, earL, ec, inner) + ear(true, earR, ec, inner)
    + cel(body, fur, rim ? { dark: rim } : {})
    + (marks ? inside(body, marks) : '')
    + (feet ? `<ellipse cx="37" cy="88.5" rx="7.5" ry="3.6" fill="${feet}" ${o(2.6)}/><ellipse cx="63" cy="88.5" rx="7.5" ry="3.6" fill="${feet}" ${o(2.6)}/>` : '')
    + bface(50, fy, { eye, m, nose, color, cheeks });
}

// ---------- small shared parts ----------
const G = ground(50, 30);
// Scale a drawing around its feet (x 50, y 90) and stand it on `bottom`.
const at = (svg, s, bottom = 90, cx = 50) => `<g transform="translate(${+(cx - 50 * s).toFixed(2)} ${+(bottom - 90 * s).toFixed(2)}) scale(${s})">${svg}</g>`;
const rot = (svg, a, cx = 50, cy = 70) => `<g transform="rotate(${a} ${cx} ${cy})">${svg}</g>`;
const paw = (x, y, fur = WHITE, r = 3.8) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.86}" fill="${fur}" ${o(2.2)}/>`;
// An outlined line (handles, poles, rings).
const stick = (d, color, w = 4, ow = w + 4.6) => `<path d="${d}" fill="none" ${o(ow)}/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d, color, w = 3.2) => `<path d="${d}" fill="${color}" ${o(w)}/>`;
const dots = (pts, color, r = 1.4) => pts.map(([x, y, rr = r]) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="${color}"/>`).join('');
// A puffy cloud outline around an ellipse (n bumps).
function cloud(cx, cy, rx, ry, n, k = 1.22, a0 = 0) {
  let d = '';
  const p = (a, s) => `${(cx + Math.cos(a) * rx * s).toFixed(1)} ${(cy + Math.sin(a) * ry * s).toFixed(1)}`;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    d += i ? `Q${p(a - Math.PI / n, k)} ${p(a, 1)}` : `M${p(a, 1)}`;
  }
  return `${d}Z`;
}
// Flame tongues around the top of an ellipse, from angle a0 to a1 (radians, clockwise on screen).
function flames(cx, cy, rx, ry, n, k = 1.34, a0 = Math.PI - 0.6, a1 = Math.PI * 2 + 0.6) {
  let d = '';
  const step = (a1 - a0) / n;
  const p = (a, s) => `${(cx + Math.cos(a) * rx * s).toFixed(1)} ${(cy + Math.sin(a) * ry * s).toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const a = a0 + step * i;
    d += `${i ? '' : `M${p(a, 1)}`}Q${p(a + step * 0.1, (1 + k) / 2 + 0.06)} ${p(a + step * 0.72, k)}Q${p(a + step * 0.8, (1 + k) / 2)} ${p(a + step, 1)}`;
  }
  return `${d}Z`;
}
function spiral(cx, cy, r0, r1, turns, a0 = 0) {
  let d = '';
  for (let i = 0; i <= 44; i++) {
    const t = i / 44; const a = a0 + t * turns * Math.PI * 2; const r = r0 + (r1 - r0) * t;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  }
  return d;
}
const flame = (d, d2, c = '#ff7a2e', c2 = '#ffd84d') => fill(d, c) + `<path d="${d2}" fill="${c2}"/>`;
const ice = (x, y, s, r = 0) => `<g transform="rotate(${r} ${x} ${y})"><path d="M${x} ${y - s} L${x + s * 0.55} ${y - s * 0.4} L${x + s * 0.55} ${y + s * 0.4} L${x} ${y + s} L${x - s * 0.55} ${y + s * 0.4} L${x - s * 0.55} ${y - s * 0.4}Z" fill="#c8f6ff" ${o(1.8)}/><path d="M${x - s * 0.15} ${y - s * 0.55} L${x - s * 0.15} ${y + s * 0.2}" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></g>`;

export default {
  // ---------- N ----------
  usagi_mochi: () => ground(47, 35) + usagi({ mouth: 'open' })
    // the mallet, raised
    + stick('M58 84 L75 49', '#e0a868', 3.2)
    + `<g transform="rotate(30 76 45)">${cel('<rect x="63.5" y="38.5" width="25" height="13" rx="3.5"/>', '#c98d54')}<path d="M69 39.5 L69 50.5 M83 39.5 L83 50.5" fill="none" stroke="${shade('#c98d54', -0.35)}" stroke-width="1.8" stroke-linecap="round"/></g>`
    + paw(60, 79.5)
    // the mortar, with a blob of mochi
    + cel('<path d="M10 77 L42 77 L39 90 Q26 93.5 13 90Z"/>', '#b5773f')
    + `<path d="M14 84.5 Q26 87.5 38 84.5" fill="none" stroke="${shade('#b5773f', -0.35)}" stroke-width="1.8" stroke-linecap="round"/>`
    + `<ellipse cx="26" cy="77" rx="16" ry="4.6" fill="#7d4f28" ${o(2.6)}/>`
    + fill('M16 77 Q14 68 21.5 68 Q26 62.5 31 68 Q38.5 68 36 77 Q26 81 16 77Z', '#fff', 2.6) + gloss(22, 71, 3, 1.3, -20, 0.9),
  usagi_astro: () => {
    const c = uid('k');
    return G + usagi({ earL: false, earR: false, eye: 'wide', mouth: 'o', tail: false, feet: '#aab4cc' })
      // a glass bubble with the ears poking through
      + `<path d="M17 76 C15 52 30 38.5 50 38.5 C70 38.5 85 52 83 76Z" fill="#8fd6ff" opacity=".3"/><path d="M17 76 C15 52 30 38.5 50 38.5 C70 38.5 85 52 83 76" fill="none" ${o()}/>`
      + `<path d="M24 62 Q25 49 37 44" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>`
      + `<clipPath id="${c}"><rect x="0" y="0" width="100" height="44.5"/></clipPath><g clip-path="url(#${c})">${ear(false, 4, WHITE, '#ffb3c7')}${ear(true, 4, WHITE, '#ffb3c7')}</g>`
      + `<ellipse cx="35.5" cy="44.5" rx="9" ry="3.2" fill="#aab4cc" ${o(2.2)} transform="rotate(-14 35.5 44.5)"/><ellipse cx="64.5" cy="44.5" rx="9" ry="3.2" fill="#aab4cc" ${o(2.2)} transform="rotate(14 64.5 44.5)"/>`
      + cel('<path d="M15 73 Q50 85 85 73 L85 80.5 Q50 92.5 15 80.5Z"/>', '#ff8a3d') + `<circle cx="50" cy="83.5" r="2.4" fill="#fff" ${o(1.4)}/>`
      // a little flag
      + stick('M88 92 L86.5 47', '#e6ebf5', 1.6, 5) + fill('M86 47.5 L69 52 L86.2 58.5Z', '#ff5a9e', 2.4);
  },
  usagi_comet: () => ground(42, 26)
    + flame('M52 52 Q76 44 97 13 Q91 36 99 38 Q89 50 98 60 Q86 68 78 90 Q60 84 52 52Z', 'M62 56 Q79 48 90 31 Q87 44 93 46 Q84 55 88 63 Q79 68 74 80Z', '#ffd23a', '#fff6bf')
    + `<path d="M84 80 L95 74 M82 88 L90 84" fill="none" ${o(2.2)}/>`
    + at(usagi({ fur: '#bfe6ff', ear: '#a3d6ff', tail: false, eye: 'angry', mouth: 'flat', earL: -30, earR: 34 }), 0.88, 91, 42),
  usagi_carrot: () => G
    // the backpack: a spare carrot behind the shoulder
    + fill('M12 52 Q18 45 25 51 L24 68 Q19 73 14 68Z', '#ff8a2e') + fill('M18 50 Q12 42 15 36 Q19 38 19 44 Q22 36 27 37 Q27 45 20 51Z', '#5cc24a', 2.4)
    + usagi({ fur: '#ffe9c4', eye: 'happy', mouth: 'smile', earR: 'flop', inner: '#ffb59a' })
    // the big one, hugged
    + fill('M77 73 Q80 60 88 57 Q89 64 86 69 Q92 65 96 69 Q92 78 82 80Z', '#5cc24a', 2.6)
    + cel('<path d="M11 91 Q40 76 72 71 Q84 73 80 85 Q52 93 11 91Z"/>', '#ff8a2e')
    + `<path d="M36 81 L39 85 M52 76.5 L55 81 M66 76 L68 79.5 M27 86 L29 88.5" fill="none" stroke="${shade('#ff8a2e', -0.3)}" stroke-width="1.8" stroke-linecap="round"/>` + gloss(58, 76.5, 6, 1.5, -12, 0.7)
    + paw(43, 80.5, '#ffe9c4') + paw(64, 75.5, '#ffe9c4'),
  usagi_crescent: () => ground(50, 30, 95)
    + `<path d="M70 22 l8 0 l-8 8 l8 0" fill="none" ${o(2.4)}/><path d="M83 10 l5.5 0 l-5.5 5.5 l5.5 0" fill="none" ${o(2)}/>`
    + rot(at(usagi({ fur: '#d9c8ff', ear: '#c3adf7', tail: false, feet: false, eye: 'sleepy', mouth: 'o', earL: 112, earR: 112 }), 0.9, 85)
      + cel('<path d="M10 55 Q13 95 50 95 Q87 95 90 55 Q79 81 50 81 Q21 81 10 55Z"/>', '#ffe14d')
      + `<circle cx="34" cy="88" r="2.6" fill="${shade('#ffe14d', -0.18)}"/><circle cx="62" cy="89.5" r="3.4" fill="${shade('#ffe14d', -0.18)}"/><circle cx="76" cy="82" r="1.8" fill="${shade('#ffe14d', -0.18)}"/>` + gloss(20, 76, 5, 1.6, 62, 0.8), -9, 50, 75),
  // ---------- R ----------
  usagi_alien: () => ground(50, 20, 95.5)
    + `<ellipse cx="50" cy="88" rx="16" ry="5" fill="#7d8aa8" ${o(2.6)}/>`
    + at(usagi({ fur: '#9df2c4', ear: '#7fe0ad', inner: '#ff9bd0', tail: false, feet: false, mouth: 'smile' }) + eyes(50, 54, { gap: 0, r: 3.3 })
      + `<circle cx="33" cy="15.5" r="4" fill="#ffe14d" ${o(2.4)}/><circle cx="67" cy="15.5" r="4" fill="#ffe14d" ${o(2.4)}/><circle cx="31.8" cy="14.3" r="1.2" fill="#fff"/><circle cx="65.8" cy="14.3" r="1.2" fill="#fff"/>`, 0.88, 82)
    + cel('<ellipse cx="50" cy="81" rx="37" ry="8.6"/>', '#c3cde0')
    + [[20, 80], [34.5, 84], [50, 85.4], [65.5, 84], [80, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#ffe14d" ${o(1.6)}/>`).join('') + gloss(27, 76.5, 6, 1.4, -8, 0.8),
  usagi_saturn: () => G
    + rot(stick('M12 76 A38 9 0 0 1 88 76', '#ffe9a8', 5), -10, 50, 76)
    + usagi({ fur: '#ffc09a', ear: '#ffa877', inner: '#fff0c2', eye: 'happy', mouth: 'open', earL: 10, earR: -6,
      marks: '<path d="M18 53 Q50 46 82 53" fill="none" stroke="#ffa877" stroke-width="5"/><path d="M18 86 Q50 80 82 86" fill="none" stroke="#ffa877" stroke-width="4"/>' })
    + rot(stick('M12 76 A38 9 0 0 0 88 76', '#ffe9a8', 5) + '<path d="M13 77.5 A38 9 0 0 0 87 77.5" fill="none" stroke="#ff9f6b" stroke-width="1.4" stroke-linecap="round"/>', -10, 50, 76)
    + paw(29, 86, '#ffc09a') + paw(70, 79, '#ffc09a'),
  usagi_rocket: () => ground(48, 24, 95.5) + rot(
    flame('M74 75 Q90 73 97 81 Q90 89 74 87Z', 'M76 78 Q86 78 90 81 Q86 84 76 84Z')
    + fill('M58 73 L80 59 L79 76Z', '#ff4d5e') + fill('M58 89 L78 98 L78 86Z', '#ff4d5e')
    + cel('<path d="M27 72 L71 72 Q78 73 78 81 Q78 89 71 90 L27 90 Q12 88 6 81 Q12 74 27 72Z"/>', '#ffffff')
    + inside('<path d="M27 72 L71 72 Q78 73 78 81 Q78 89 71 90 L27 90 Q12 88 6 81 Q12 74 27 72Z"/>', `<path d="M0 60 L26 60 L26 100 L0 100Z" fill="#ff4d5e"/><path d="M26 70 L26 92" fill="none" ${o(2.4)}/><path d="M68 70 L68 92" fill="none" stroke="#ff4d5e" stroke-width="4"/>`)
    + gloss(18, 77, 4, 1.4, -24, 0.8)
    + at(usagi({ ear: '#ff4d5e', inner: '#ffd0d6', tail: false, eye: 'wide', mouth: 'open', earL: -16, earR: 18,
      marks: '<path d="M18 53 Q50 47 82 53" fill="none" stroke="#ff4d5e" stroke-width="6"/>' })
      + `<circle cx="41" cy="50.5" r="6" fill="#7fd8ff" ${o(2.4)}/><circle cx="59" cy="50.5" r="6" fill="#7fd8ff" ${o(2.4)}/><circle cx="39.4" cy="48.8" r="1.6" fill="#fff"/><circle cx="57.4" cy="48.8" r="1.6" fill="#fff"/>`, 0.8, 80, 46), -7, 50, 80),
  usagi_nebula: () => {
    const fluff = P(cloud(50, 67.5, 27, 22.5, 12, 1.2, 0.26));
    return G + cel(P(cloud(80, 80, 6, 6, 6, 1.35)), '#ffd6f2')
      + usagi({ fur: '#ff9fd8', ear: '#b98cff', inner: '#ffd6f2', tail: false, feet: '#b98cff', body: fluff,
        marks: '<ellipse cx="24" cy="56" rx="15" ry="12" fill="#b98cff"/><ellipse cx="76" cy="84" rx="17" ry="12" fill="#8f7bff"/><ellipse cx="30" cy="88" rx="12" ry="7" fill="#ffc4ec"/><ellipse cx="68" cy="50" rx="10" ry="6" fill="#ffc4ec"/>'
          + star(29, 55, 3.6, '#ffe14d', false) + star(70, 82, 4.2, '#ffe14d', false, 20) + star(64, 50.5, 2.6, '#fff', false) + dots([[36, 84, 1.5], [24, 66, 1.2], [76, 72, 1.3], [44, 51, 1.2], [58, 86, 1.1]], '#fff') });
  },
  // ---------- SR ----------
  usagi_star: () => G
    + star(22.5, 52, 5.2) + star(78, 51, 5.2)
    + usagi({ fur: '#ffa6cf', ear: '#ff86bd', inner: '#ffe14d', tail: '#fff', eye: 'wink', mouth: 'open', earR: 'flop',
      marks: `<path d="M16 84 Q22 77 28 82 Q34 76 40 81 Q45 76 50 80 Q55 76 60 81 Q66 76 72 82 Q78 77 84 84 L84 96 L16 96Z" fill="#fff" ${o(2.2)}/><path d="M24 87.5 l0 .1 M34 87 l0 .1 M66 87 l0 .1 M76 87.5 l0 .1" stroke="#5ad1ff" stroke-width="2.6" stroke-linecap="round"/>` })
    // a big bow
    + fill('M48 43 L34 35 Q31 43 35 51Z', '#5ad1ff', 2.8) + fill('M52 43 L66 35 Q69 43 65 51Z', '#5ad1ff', 2.8) + `<circle cx="50" cy="43.5" r="4.2" fill="#8fe2ff" ${o(2.6)}/>`
    // the microphone
    + stick('M27 91 L32 80', '#5b5670', 2.6) + `<circle cx="33.5" cy="76" r="5.4" fill="#d5dbe8" ${o(2.6)}/><circle cx="32" cy="74.4" r="1.5" fill="#fff"/>` + paw(29, 85.5, '#ffa6cf', 3.6)
    + star(62, 79.5, 3.4, '#ffe14d', true, 12),
  usagi_hole: () => G
    + `<path d="M12 60 Q18 66 24 74" fill="none" stroke="#b98cff" stroke-width="2.2" stroke-linecap="round"/><path d="M90 66 Q86 74 78 78" fill="none" stroke="#ff8fd0" stroke-width="2.2" stroke-linecap="round"/>` + star(11, 57, 3.6, '#ffe14d', true, 10) + star(91, 63, 3, '#fff', true)
    + usagi({ fur: '#2c2548', ear: '#2c2548', inner: '#8a5cff', tail: '#8a5cff', feet: '#3a3160', rim: '#6a4bd6', eye: 'none', mouth: 'none', nose: '#b98cff', fy: 56, cheeks: '#b98cff',
      marks: dots([[30, 54, 1.2], [70, 50, 1.3], [27, 70, 1], [73, 66, 1.1], [40, 48, 0.9]], '#fff') })
    // glowing eyes
    + [39, 61].map((x) => `<ellipse cx="${x}" cy="56" rx="6" ry="6.6" fill="#b98cff" opacity=".45"/><ellipse cx="${x}" cy="56" rx="3.7" ry="4.5" fill="#fff8b8"/>`).join('')
    // the tummy
    + `<circle cx="50" cy="76" r="11.5" fill="#ff8fd0" ${o(2.6)}/><circle cx="50" cy="76" r="8.8" fill="#12081f"/>`
    + `<path d="${spiral(50, 76, 0.5, 8, 2.1, 0.6)}" fill="none" stroke="#b98cff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` + `<circle cx="50" cy="76" r="1.6" fill="#fff"/>`,
  usagi_sun: () => G
    + fill(flames(50, 66, 30, 25, 11, 1.36), '#ff6a2e')
    + usagi({ fur: '#ffc234', ear: '#ffa51f', inner: '#fff3b0', tail: false, eye: 'none', mouth: 'grin', cheeks: '#ff6a2e' })
    + inside(BODY, `<path d="${flames(50, 69, 27, 23.5, 11, 1.02, Math.PI - 0.6, Math.PI * 2 + 0.6).replace(/Z$/, '')}" fill="none" stroke="#ffe680" stroke-width="2.6" opacity="0"/>`)
    // shades
    + `<path d="M29 59.5 L71 59.5" fill="none" ${o(2.6)}/>` + fill('M30 59.5 L47.5 59.5 Q48.5 70 39 70 Q30 70 30 59.5Z', '#2c2548', 2.6) + fill('M52.5 59.5 L70 59.5 Q70 70 61 70 Q51.5 70 52.5 59.5Z', '#2c2548', 2.6)
    + `<path d="M33.5 62.5 L37.5 62.5 M56 62.5 L60 62.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>`,
  // ---------- SSR ----------
  usagi_knight: () => ground(50, 30, 95)
    + flame('M40 97 Q72 100 85 84 Q94 70 97 42 Q91 56 87 47 Q86 62 79 55 Q79 68 70 70 L40 80Z', 'M54 93 Q72 93 81 81 Q87 72 90 60 Q85 68 81 64 Q79 74 71 77 L54 84Z')
    + cel('<path d="M21 84 Q21 75 36 74 L64 74 Q79 75 79 84 Q78 95 50 96 Q22 95 21 84Z"/>', '#7d6a96')
    + inside('<path d="M21 84 Q21 75 36 74 L64 74 Q79 75 79 84 Q78 95 50 96 Q22 95 21 84Z"/>', '<path d="M14 78 Q22 99 58 99 L58 93.5 Q32 93 25 78Z" fill="#ffb02e"/><ellipse cx="62" cy="87" rx="5" ry="2.8" fill="#5d4c75"/><ellipse cx="40" cy="85" rx="3" ry="1.8" fill="#5d4c75"/>')
    + at(usagi({ tail: false, feet: '#c9d3e6', mouth: 'flat', fy: 67,
      marks: `<path d="M18 81 Q50 75 82 81 L82 95 L18 95Z" fill="#c9d3e6" ${o(2.4)}/><path d="M50 79 L50 92" fill="none" stroke="#ffd23a" stroke-width="2.6"/><path d="M44 84 L56 84" fill="none" stroke="#ffd23a" stroke-width="2.6"/>` })
      // helmet with a plume; its brim makes the frown
      + cel('<path d="M50 45 C43 35 45 21 57 14 C66 20 67 32 59 39 C57 42 55 44 54 46Z"/>', '#ff4d5e')
      + cel('<path d="M22.5 57 C24 49 34 42.5 50 42.5 C66 42.5 76 49 77.5 57 L55.5 60.5 L50 66 L44.5 60.5Z"/>', '#d5dcec')
      + `<path d="M50 43 L50 65" fill="none" ${o(2)}/>` + gloss(35, 48.5, 5, 1.6, -24, 0.85), 0.8, 81)
    // the lance
    + cel('<path d="M17.5 87 L28.5 84.5 L11 15Z"/>', '#eef1f8') + inside('<path d="M17.5 87 L28.5 84.5 L11 15Z"/>', '<path d="M10 62 L30 54 M8 46 L28 38 M12 78 L32 70" stroke="#ff4d5e" stroke-width="3.4"/>')
    + `<ellipse cx="23.5" cy="75" rx="8.5" ry="3.8" fill="#ffd23a" ${o(2.4)} transform="rotate(-12 23.5 75)"/>` + paw(28, 79.5, WHITE, 3.4),
  usagi_aurora: () => {
    const R = '<path d="M68 77 Q81 76 82 62 Q83 45 96 36 L98 49 Q91 54 91 66 Q91 85 70 89Z"/>';
    const L = '<path d="M31 78 Q17 80 13 90 Q9 97 3 93 L4 83 Q8 85 10 80 Q15 70 32 70Z"/>';
    const bands = (a, b) => `<path d="${a}" fill="none" stroke="#5ad1ff" stroke-width="4.4"/><path d="${b}" fill="none" stroke="#ff7ad0" stroke-width="4.4"/>`;
    return G + ice(13, 30, 7, -12) + ice(88, 82, 5.5, 14) + ice(10, 58, 4, 20)
      + usagi({ fur: '#1f8aa0', ear: '#166f86', inner: '#9af7e4', tail: '#eafcff', feet: '#166f86', mouth: 'smile',
        marks: '<ellipse cx="50" cy="92" rx="22" ry="12" fill="#7fe3dc"/>' + dots([[30, 55, 1.6], [36, 50, 1.1], [68, 52, 1.5], [73, 59, 1.1]], '#eafcff') })
      + `<path d="M30 30 Q33 20 36.5 30" fill="#eafcff"/><path d="M63.5 30 Q67 20 70 30" fill="#eafcff"/>`
      // the scarf of northern lights
      + cel(L, '#6dffb0') + inside(L, bands('M33 78 Q18 82 14 92', 'M30 82 Q22 84 18 96'))
      + cel(R, '#6dffb0') + inside(R, bands('M68 83 Q86 82 86.5 64 Q87 50 98 43', 'M69 88 Q91 86 91 66 Q91 56 99 50'))
      + cel('<path d="M24 75 Q50 85 76 75 Q80 79 77 84 Q50 93 23 84 Q20 79 24 75Z"/>', '#6dffb0')
      + inside('<path d="M24 75 Q50 85 76 75 Q80 79 77 84 Q50 93 23 84 Q20 79 24 75Z"/>', bands('M20 79.5 Q50 89 80 79.5', 'M20 84 Q50 93.5 80 84'));
  },
  // ---------- UR ----------
  usagi_kaguya: () => {
    const KIMONO = '<path d="M23 73 L50 85 L77 73 L84 90 Q50 96 16 90Z"/>';
    const SLEEVE = 'M26 73 Q9 76 7 90 Q19 95 31 91 Q30 82 34 77Z';
    return ground(50, 36) + `<circle cx="50" cy="48" r="36" fill="#fff1a8" ${o(2.6)}/>` + dots([[30, 30, 5], [70, 26, 3.4], [76, 60, 4.4], [22, 56, 3]], '#ffe07a')
      // long black hair
      + fill('M21 62 C19 45 32 39.5 50 39.5 C68 39.5 81 45 79 62 L87 90 Q50 95 13 90Z', '#2a2140')
      + usagi({ tail: false, feet: false, mouth: 'smile', fy: 66,
        marks: `<path d="M16 38 L84 38 L84 73 L72.5 73 L72.5 58 Q50 53.5 27.5 58 L27.5 73 L16 73Z" fill="#2a2140" ${o(2.2)}/><path d="M34 49 Q42 46 50 46.5" fill="none" stroke="#6a5a9a" stroke-width="2" stroke-linecap="round"/>` })
      // the kimono: pink over red, white and gold collars
      + cel(KIMONO, '#ff8fc0') + inside(KIMONO, dots([[30, 86, 2], [42, 89.5, 1.6], [60, 89.5, 1.6], [71, 86, 2]], '#ffe14d'))
      + stick('M25 72.5 L50 83.5 L75 72.5', '#fff', 2, 5.6) + stick('M22.5 76 L50 88 L77.5 76', '#ffd23a', 3, 7)
      + cel(P(SLEEVE), '#ff6fae') + cel(P(flip(SLEEVE)), '#ff6fae')
      + `<path d="M9 86.5 Q19 90.5 30 87.5" fill="none" stroke="#ffd23a" stroke-width="2.4" stroke-linecap="round"/><path d="M91 86.5 Q81 90.5 70 87.5" fill="none" stroke="#ffd23a" stroke-width="2.4" stroke-linecap="round"/>`
      // hair ornament
      + `<path d="M70 48 L74 60" fill="none" ${o(1.6)}/><circle cx="74.3" cy="61" r="2.2" fill="#ff3d8b" ${o(1.4)}/>` + [0, 72, 144, 216, 288].map((a) => `<circle cx="69" cy="41.5" r="3" fill="#ffd23a" ${o(1.6)} transform="rotate(${a} 69 45.5)"/>`).join('') + `<circle cx="69" cy="45.5" r="2.2" fill="#ff3d8b" ${o(1.4)}/>`
      + sparkle(13, 24, 5.5, '#fff', true) + sparkle(89, 34, 4.5, '#fff', true) + sparkle(9, 66, 3.5, '#fff', true);
  },
  // ---------- SECRET ----------
  usagi_jade: () => {
    const J = '#45cfa0';
    const swirl = (x, y, s = 1, f = 1) => `<path d="M${x} ${y} q${4 * s * f} ${-7 * s} ${10 * s * f} ${-2 * s} q${3 * s * f} ${5 * s} ${-3 * s * f} ${6 * s} q${-5 * s * f} 0 ${-3 * s * f} ${-4 * s}" fill="none" stroke="#b9f7de" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    const cuff = 'M26.6 37 Q35 33.5 43.2 35 L43.8 40.5 Q35 39 27.6 42.5Z';
    return `<circle cx="50" cy="50" r="46" fill="#ffe14d" opacity=".3"/>`
      + Array.from({ length: 12 }, (_, i) => `<path d="M50 50 L${i % 2 ? 48 : 46.5} ${i % 2 ? 9 : 3} L${i % 2 ? 52 : 53.5} ${i % 2 ? 9 : 3}Z" fill="#fff3b0" opacity=".75" transform="rotate(${i * 30 + 15} 50 50)"/>`).join('')
      + `<circle cx="50" cy="50" r="36" fill="#fff8d2" stroke="#ffc93a" stroke-width="2.4"/>` + dots([[28, 34, 5.5], [72, 30, 3.6], [24, 58, 3.2], [76, 52, 2.6]], '#ffeaa0')
      // a lucky cloud to stand on
      + cel(P(cloud(50, 90, 36, 4.6, 9, 1.5, 0.3)), '#ffffff', { w: 2.6 })
      + usagi({ fur: J, ear: '#2fb589', inner: '#ffd84d', tail: false, feet: false, eye: 'star', fy: 63,
        marks: `${swirl(25, 79)}${swirl(27, 58, 0.8)}${swirl(52, 53, 0.7)}<path d="M18 76 Q50 86 82 76 L82 81 Q50 91 18 81Z" fill="#ffd23a" ${o(2)}/>` })
      + fill(cuff, '#ffd23a', 2.2) + fill(flip(cuff), '#ffd23a', 2.2) + gloss(34, 51, 6, 2.2, -28, 0.8)
      + `<circle cx="40" cy="83.5" r="3" fill="#ff3d8b" ${o(1.6)}/>`
      // golden mortar and pestle
      + stick('M81 49 L73 76', '#ffd23a', 3.6) + `<circle cx="81.5" cy="47.5" r="4.6" fill="#ffe680" ${o(2.4)}/>`
      + cel('<path d="M56 77 L90 77 Q90 88 81 92 L65 92 Q56 88 56 77Z"/>', '#ffd23a') + `<ellipse cx="73" cy="77" rx="17" ry="4.4" fill="#fff3b0" ${o(2.6)}/>` + gloss(62, 83, 3.6, 1.4, -60, 0.8)
      + stick('M77.8 60 L73.5 75', '#ffd23a', 3.6, 3.6) + paw(77, 64, J, 4)
      + star(14, 22, 4.5, '#ffe14d', true, -10) + star(90, 70, 3.6, '#ffe14d', true, 14) + star(12, 72, 3, '#fff', true)
      + sparkle(86, 18, 6, '#fff', true) + sparkle(16, 46, 4, '#fff', true) + sparkle(73, 70.5, 3.2, '#fff', true) + sparkle(93, 44, 3, '#fff', true);
  },
};
