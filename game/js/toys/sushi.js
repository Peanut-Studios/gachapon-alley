// Series 1: Sushi Neko. One loaf-shaped cat, eight toppings. This is the reference series for the look:
// one shared base figure (like a real capsule line), a different costume, coat and mood per toy.
import { cel, inside, face, ground, gloss, o, shade, sparkle, INK } from '../toykit.js';

const BODY = '<path d="M18 72 C18 52 32 45 50 45 C68 45 82 52 82 72 C82 86 70 90 50 90 C30 90 18 86 18 72Z"/>';
const EAR_L = '<path d="M23 58 L25 33 Q26 31 28 32 L44 46Z"/>';
const EAR_R = '<path d="M77 58 L75 33 Q74 31 72 32 L56 46Z"/>';

// The cat. opts: fur, ear (ear color, defaults to fur), inner (inner ear), marks (SVG drawn inside the body),
// eye / mouth (toykit styles), tail (false hides it)
function neko({ fur = '#fff8ec', ear = fur, inner = '#ffb3c7', marks = '', eye = 'sparkle', mouth = 'cat', tail = true } = {}) {
  const tailArt = tail
    ? `<path d="M78 80 Q95 80 91 62" fill="none" ${o(9.5)}/><path d="M78 80 Q95 80 91 62" fill="none" stroke="${ear}" stroke-width="4.6" stroke-linecap="round"/>`
    : '';
  return ground(50, 32)
    + tailArt
    + cel(EAR_L, ear) + cel(EAR_R, ear)
    + `<path d="M27.5 51 L28.5 39 L37 46Z" fill="${inner}"/><path d="M72.5 51 L71.5 39 L63 46Z" fill="${inner}"/>`
    + cel(BODY, fur)
    + (marks ? inside(BODY, marks) : '')
    + `<ellipse cx="38" cy="88.5" rx="6.5" ry="3.6" fill="${fur}" ${o(2.6)}/><ellipse cx="62" cy="88.5" rx="6.5" ry="3.6" fill="${fur}" ${o(2.6)}/>`
    + `<path d="M21 68 L29 70 M21 75 L29 74 M79 68 L71 70 M79 75 L71 74" fill="none" ${o(1.6)} opacity=".55"/>`
    + face(50, 68, { gap: 23, eye, mouth, s: 0.9 });
}

// A slab of fish (or egg) lying across the top of the head.
const SLAB = '<path d="M27 49 Q26 36 38 34 Q50 31 62 34 Q74 36 73 49 Q62 44 50 44 Q38 44 27 49Z"/>';
const slab = (fill, marks = '') => cel(SLAB, fill) + (marks ? inside(SLAB, marks) : '') + gloss(38, 38.5, 6, 2, -12, 0.75);
const stripes = (color, w = 3) => [34, 44, 54, 64].map((x) => `<path d="M${x} 30 L${x + 6} 50" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
const nori = (x = 45, w = 10) => `<path d="M${x} 32 Q${x + w / 2} 30.5 ${x + w} 32 L${x + w} 47 Q${x + w / 2} 45.5 ${x} 47Z" fill="#23303a" ${o(2.4)}/>`;

// A gunkan ("battleship") roll worn as a crown: a seaweed wall with the filling piled on top.
const gunkan = (filling) => `${filling}<path d="M30 49 L30 39 Q50 33 70 39 L70 49 Q50 43 30 49Z" fill="#23303a" ${o()}/><path d="M34 41 Q40 38.5 46 38" fill="none" stroke="#4a6170" stroke-width="2" stroke-linecap="round"/>`;

// A maki roll worn as a hat: seaweed wall, rice, and the filling in the middle.
const maki = (filling) => `<path d="M33 37 L33 46 Q50 53 67 46 L67 37Z" fill="#23303a" ${o()}/><ellipse cx="50" cy="37" rx="17" ry="7" fill="#fffdf5" ${o()}/><ellipse cx="50" cy="37" rx="7.5" ry="3.4" fill="${filling}" ${o(2)}/><circle cx="48" cy="36.4" r="1" fill="#fff"/>`;
const noWhiskers = (svg) => svg.replace(/opacity="\.55"/, 'opacity="0"');
const tear = (x, y) => `<path d="M${x} ${y} Q${x - 3} ${y + 5} ${x} ${y + 7} Q${x + 3} ${y + 5} ${x} ${y}Z" fill="#7fd8ff" ${o(1.4)}/>`;

export default {
  // ---------- N ----------
  sushi_tamago: () => neko() + slab('#ffd84d', '<path d="M27 42 Q50 36 73 42" fill="none" stroke="#f2b632" stroke-width="2"/>') + nori(),
  sushi_kappa: () => neko({ fur: '#c9ccd6', ear: '#aab0bd', eye: 'sleepy', marks: '<path d="M44 45 L46 53 M50 44 L50 53 M56 45 L54 53" stroke="#8d93a3" stroke-width="3" stroke-linecap="round"/>' }) + maki('#7ed957'),
  sushi_salmon: () => neko({ fur: '#ffb45e', ear: '#f79a3e', eye: 'happy', marks: '<path d="M22 60 L30 63 M21 67 L28 69 M78 60 L70 63 M79 67 L72 69" stroke="#e8822a" stroke-width="3.4" stroke-linecap="round"/>' })
    + slab('#ff8a4c', stripes('#ffd9bf')),
  sushi_inari: () => neko({ fur: '#fff8ec', eye: 'happy', mouth: 'smile' })
    // tucked into a fried tofu pouch
    + cel('<path d="M15 81 Q24 74 33 78 Q42 73 50 78 Q58 73 67 78 Q76 74 85 81 Q87 92 50 93 Q13 92 15 81Z"/>', '#e0a040')
    + `<path d="M30 85 Q34 83 38 85 M56 86 Q61 84 66 86" fill="none" stroke="${shade('#e0a040', -0.3)}" stroke-width="1.8" stroke-linecap="round"/>` + gloss(27, 82, 5, 1.6, -8, 0.6),
  sushi_tekka: () => neko({ fur: '#4a4660', ear: '#3a3650', inner: '#ff9bb0', eye: 'dot', marks: '<ellipse cx="50" cy="80" rx="17" ry="13" fill="#fff8ec"/>' }) + maki('#e8344e'),
  // ---------- R ----------
  sushi_ebi: () => neko({ eye: 'wink', inner: '#ff9bb0' })
    + `<path d="M68 40 L84 28 Q88 34 84 39 Q88 43 84 49 L69 46Z" fill="#ff6b4a" ${o()}/><path d="M73 41 L83 34 M74 44 L84 43" fill="none" ${o(1.6)} opacity=".6"/>`
    + slab('#ffe9df', [33, 42, 51, 60].map((x) => `<path d="M${x} 30 Q${x + 5} 40 ${x} 50" fill="none" stroke="#ff7d5c" stroke-width="3.6" stroke-linecap="round"/>`).join('')),
  sushi_maguro: () => noWhiskers(neko({ fur: '#3a3350', ear: '#2c2640', inner: '#ff7aa8', mouth: 'fang' })) + slab('#e8344e', stripes('#ff8597', 2.2)),
  sushi_tako: () => neko({ fur: '#e6d4ff', ear: '#c9aef5', inner: '#ff9bd0', eye: 'wide', mouth: 'o' })
    // a slice of octopus: white, with a purple frilled edge and suckers
    + slab('#fff4f7', '<path d="M24 50 Q30 40 36 47 Q42 39 50 46 Q58 39 64 47 Q70 40 76 50 L76 54 L24 54Z" fill="#b0508a"/>')
    + [36, 46, 55, 64].map((x) => `<circle cx="${x}" cy="38" r="2.3" fill="#fff" ${o(1.5)}/>`).join(''),
  sushi_anago: () => neko({ fur: '#c98d54', ear: '#a86f3c', eye: 'sleepy', mouth: 'smile', marks: '<path d="M22 60 L30 63 M21 67 L28 69 M78 60 L70 63 M79 67 L72 69" stroke="#8c5a2e" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="50" cy="80" rx="14" ry="10" fill="#f3d9b5"/>' })
    + slab('#b5672d', '<path d="M30 43 Q36 34 42 42 Q48 34 54 42 Q60 34 66 42 Q70 36 73 41" fill="none" stroke="#4a2410" stroke-width="2.6" stroke-linecap="round"/>'),
  // ---------- SR ----------
  sushi_ikura: () => neko({ marks: '<ellipse cx="24" cy="60" rx="12" ry="10" fill="#ff9a3d"/><ellipse cx="78" cy="82" rx="12" ry="9" fill="#4a4258"/>', ear: '#ff9a3d', eye: 'wide' })
    + gunkan([[38, 35], [47, 32], [56, 33], [63, 36], [43, 38], [52, 38.5], [59, 39.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ff7a2e" ${o(2)}/><circle cx="${x - 1.4}" cy="${y - 1.6}" r="1.4" fill="#ffe3c2"/>`).join('')),
  sushi_uni: () => neko({ fur: '#f4e3c8', ear: '#7a5a48', inner: '#c98f7a', marks: '<ellipse cx="50" cy="73" rx="15" ry="12" fill="#8a6753" opacity=".55"/>', eye: 'star', mouth: 'smile' })
    + gunkan(`<path d="M33 39 Q31 30 38 30 Q40 24 46 28 Q50 22 55 28 Q61 24 63 31 Q70 31 67 39Z" fill="#ffb020" ${o()}/><path d="M40 34 Q42 31 45 33 M52 31 Q55 29 57 32" fill="none" stroke="${shade('#ffb020', 0.5)}" stroke-width="2" stroke-linecap="round"/>`),
  sushi_tempura: () => neko({ fur: '#fff8ec', ear: '#ffd9a0', eye: 'sparkle', mouth: 'open' })
    + `<path d="M68 41 L85 30 Q88 36 84 40 Q88 44 84 50 L69 46Z" fill="#ff6b4a" ${o()}/>`
    // crunchy batter: a bumpy golden slab
    + cel('<path d="M26 48 Q22 42 28 39 Q27 33 34 34 Q37 28 43 32 Q48 27 53 31 Q59 27 63 32 Q70 30 71 37 Q77 40 73 47 Q66 51 60 46 Q54 51 48 46 Q41 51 35 46 Q30 51 26 48Z"/>', '#f7b733')
    + `<path d="M36 38 l3 -2 M47 36 l3 2 M58 37 l3 -2 M42 42 l2 1 M54 42 l3 0" fill="none" stroke="${shade('#f7b733', -0.35)}" stroke-width="1.8" stroke-linecap="round"/>` + gloss(34, 37, 4, 1.6, -15, 0.7),
  // ---------- SSR ----------
  sushi_chef: () => neko({ marks: '<ellipse cx="74" cy="60" rx="12" ry="10" fill="#ff9a3d"/><ellipse cx="22" cy="80" rx="11" ry="9" fill="#4a4258"/>', ear: '#4a4258', eye: 'angry', mouth: 'flat' })
    // the tall hat of a sushi master, with a twisted headband
    + cel('<path d="M35 44 L34 22 Q34 17 39 17 L61 17 Q66 17 66 22 L65 44Z"/>', '#ffffff')
    + `<path d="M40 22 L40 40 M50 21 L50 40 M60 22 L60 40" fill="none" stroke="#d5dbe8" stroke-width="1.8" stroke-linecap="round"/>`
    + `<path d="M28 47 Q50 40 72 47 L72 52 Q50 45 28 52Z" fill="#3d7bff" ${o(2.6)}/><path d="M36 46 l4 3 M46 44 l4 3 M56 44 l4 3 M65 45 l3 3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`
    + `<path d="M72 48 L82 42 L80 50 L86 54 L74 53Z" fill="#3d7bff" ${o(2.4)}/>`,
  sushi_wasabi: () => neko({ fur: '#a8dc5c', ear: '#86c23d', inner: '#e8ffb0', eye: 'cross', mouth: 'o', marks: '<ellipse cx="50" cy="82" rx="15" ry="10" fill="#d6f59a"/>' })
    + tear(33, 72) + tear(67, 72)
    // a swirl of wasabi
    + cel('<path d="M36 47 Q32 40 39 38 Q37 31 45 31 Q46 24 53 27 Q60 25 59 32 Q66 33 63 39 Q69 42 64 47 Q50 43 36 47Z"/>', '#6fbf3a')
    + `<path d="M44 40 Q50 35 55 39 Q52 43 48 41" fill="none" stroke="${shade('#6fbf3a', -0.3)}" stroke-width="1.8" stroke-linecap="round"/>` + gloss(43, 34, 3.5, 1.5, -20, 0.7),
  // ---------- UR ----------
  sushi_otoro: () => neko({ fur: '#ffd23a', ear: '#f5b400', inner: '#fff3b0', eye: 'happy', mouth: 'open' })
    + slab('#ff9fb4', `${stripes('#fff0f3', 2.6)}<path d="M27 43 Q50 37 73 43" fill="none" stroke="#fff0f3" stroke-width="1.8"/>`)
    + `<path d="M41 33 L41 23 L46 28 L50 20 L54 28 L59 23 L59 33Z" fill="#ffe14d" ${o(2.6)}/><circle cx="50" cy="29" r="1.8" fill="#ff3d8b" stroke="${INK}" stroke-width="1"/>`
    + sparkle(22, 40, 5, '#fff', true) + sparkle(82, 52, 4, '#fff', true) + sparkle(16, 82, 3, '#fff', true),
  // ---------- SECRET ----------
  sushi_emperor: () => `<circle cx="50" cy="56" r="41" fill="#ffe14d" opacity=".35"/>`
    + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M50 56 L46 10 L54 10Z" fill="#fff3b0" opacity=".7" transform="rotate(${a} 50 56)"/>`).join('')
    + neko({ fur: '#fff8ec', ear: '#b98cff', inner: '#ffe14d', eye: 'star', mouth: 'cat' })
    // royal cape collar
    + `<path d="M18 80 Q50 70 82 80 L84 90 Q50 82 16 90Z" fill="#e8344e" ${o(2.6)}/><path d="M24 84 l0 .1 M34 81.5 l0 .1 M44 80 l0 .1 M56 80 l0 .1 M66 81.5 l0 .1 M76 84 l0 .1" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>`
    // a golden platter with three sushi for a crown
    + `<path d="M26 46 Q50 38 74 46 L72 51 Q50 44 28 51Z" fill="#ffd23a" ${o(2.6)}/>`
    + `<g transform="translate(-13 -7) scale(.62)"><path d="M62 62 Q62 50 74 50 Q86 50 86 62Z" fill="#fffdf5" ${o(3.6)}/><path d="M59 54 Q74 42 89 54 Q74 50 59 54Z" fill="#ff8a4c" ${o(3.6)}/></g>`
    + `<g transform="translate(4 -14) scale(.62)"><path d="M62 62 Q62 50 74 50 Q86 50 86 62Z" fill="#fffdf5" ${o(3.6)}/><path d="M59 54 Q74 42 89 54 Q74 50 59 54Z" fill="#e8344e" ${o(3.6)}/></g>`
    + `<g transform="translate(21 -7) scale(.62)"><path d="M62 62 Q62 50 74 50 Q86 50 86 62Z" fill="#fffdf5" ${o(3.6)}/><path d="M59 54 Q74 42 89 54 Q74 50 59 54Z" fill="#ffd84d" ${o(3.6)}/></g>`
    + sparkle(14, 30, 5, '#fff', true) + sparkle(88, 26, 6, '#fff', true) + sparkle(90, 74, 4, '#fff', true),
};
