// Drawing kit for the capsule toys. Every toy is an SVG fragment in a 100x100 box, built from these parts so the
// whole collection shares one look: thick ink outline, flat color with a cel-shaded rim, a white gloss, anime eyes.
// Pure string building: runs in Node too. The series files in toys/ use it; toyart.js wraps the fragments.

export const INK = '#1b1033';
export const SW = 3.2; // outline width in toy units

let seq = 0;
export const uid = (p = 't') => `${p}${(seq += 1).toString(36)}`;

// Outline attributes for any shape.
export const o = (w = SW, color = INK) => `stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

// Lighten (amt > 0) or darken (amt < 0) a #rrggbb color. amt is -1..1.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

// A cel-shaded, outlined shape. `shape` is one SVG element WITHOUT fill or stroke, written self-closed:
//   cel('<ellipse cx="50" cy="60" rx="30" ry="26"/>', '#ff5a7a')
//   cel('<path d="M20 70 Q20 46 50 46 ... Z"/>', '#fff')
// The darker rim sits on the lower right (light comes from the upper left). dx/dy move the lit area.
export function cel(shape, fill, { dx = -3, dy = -3.5, dark = shade(fill, -0.2), w = SW, outline = true } = {}) {
  const id = uid('c');
  const el = (attrs) => shape.replace(/\s*\/>\s*$/, ` ${attrs}/>`);
  return `<clipPath id="${id}">${shape}</clipPath>${el(`fill="${dark}"`)}<g clip-path="url(#${id})">${el(`fill="${fill}" transform="translate(${dx} ${dy})"`)}</g>${outline ? el(`fill="none" ${o(w)}`) : ''}`;
}

// Things drawn inside a shape (stripes, spots, bellies): clipped to it. Put it after cel() of the same shape and
// before anything that overlaps. The outline is redrawn on top so stripes never cover it.
export function inside(shape, content, { w = SW } = {}) {
  const id = uid('i');
  const el = (attrs) => shape.replace(/\s*\/>\s*$/, ` ${attrs}/>`);
  return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${content}</g>${el(`fill="none" ${o(w)}`)}`;
}

// Soft shadow on the shelf under the toy.
export const ground = (cx = 50, rx = 28, y = 92.5) => `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="4.2" fill="${INK}" opacity=".2"/>`;

// White gloss streak. Put one on anything shiny.
export const gloss = (cx, cy, rx = 6, ry = 3, rot = -30, opacity = 0.7) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${opacity}" transform="rotate(${rot} ${cx} ${cy})"/>`;

// Four-point twinkle and five-point star.
export function sparkle(cx, cy, r = 5, fill = '#fff', outline = false) {
  const k = r * 0.28;
  const d = `M${cx} ${cy - r} Q${cx + k} ${cy - k} ${cx + r} ${cy} Q${cx + k} ${cy + k} ${cx} ${cy + r} Q${cx - k} ${cy + k} ${cx - r} ${cy} Q${cx - k} ${cy - k} ${cx} ${cy - r}Z`;
  return `<path d="${d}" fill="${fill}" ${outline ? o(1.6) : ''}/>`;
}
export function star(cx, cy, r = 6, fill = '#ffe14d', outline = true, rot = 0) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2 + (rot * Math.PI) / 180;
    const rr = i % 2 ? r * 0.46 : r;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`;
  }
  return `<path d="${d}Z" fill="${fill}" ${outline ? o(2) : ''}/>`;
}

// ---------- faces ----------
// Eyes, centered on (cx, cy), `gap` apart (center to center). Styles:
//   sparkle (default anime eye) | dot | happy (^ ^) | sleepy (- -) | wink | angry | star | cross (> <) | wide | one (a single big eye)
export function eyes(cx, cy, { gap = 20, r = 3.8, style = 'sparkle', color = INK } = {}) {
  const lx = cx - gap / 2; const rx = cx + gap / 2;
  const spark = (x, big = 1) => `<ellipse cx="${x}" cy="${cy}" rx="${r * big}" ry="${r * 1.22 * big}" fill="${color}"/><circle cx="${x - r * 0.32 * big}" cy="${cy - r * 0.45 * big}" r="${r * 0.42 * big}" fill="#fff"/><circle cx="${x + r * 0.36 * big}" cy="${cy + r * 0.5 * big}" r="${r * 0.2 * big}" fill="#fff"/>`;
  const arc = (x, up) => `<path d="M${x - r} ${cy + (up ? r * 0.3 : -r * 0.1)} Q${x} ${cy + (up ? -r * 1.2 : r * 1.1)} ${x + r} ${cy + (up ? r * 0.3 : -r * 0.1)}" fill="none" ${o(2.4, color)}/>`;
  switch (style) {
    case 'dot': return `<circle cx="${lx}" cy="${cy}" r="${r * 0.8}" fill="${color}"/><circle cx="${rx}" cy="${cy}" r="${r * 0.8}" fill="${color}"/>`;
    case 'happy': return arc(lx, true) + arc(rx, true);
    case 'sleepy': return arc(lx, false) + arc(rx, false);
    case 'wink': return spark(lx) + arc(rx, true);
    case 'wide': return spark(lx, 1.3) + spark(rx, 1.3);
    case 'one': return `<ellipse cx="${cx}" cy="${cy}" rx="${r * 2}" ry="${r * 2.2}" fill="#fff" ${o(2.4)}/>${spark(cx, 1.15)}`;
    case 'angry': return `${spark(lx)}${spark(rx)}<path d="M${lx - r * 1.5} ${cy - r * 2.2} L${lx + r * 1.2} ${cy - r * 1.3} M${rx + r * 1.5} ${cy - r * 2.2} L${rx - r * 1.2} ${cy - r * 1.3}" fill="none" ${o(2.6, color)}/>`;
    case 'star': return star(lx, cy, r * 1.5, '#ffe14d', true) + star(rx, cy, r * 1.5, '#ffe14d', true);
    case 'cross': return `<path d="M${lx - r} ${cy - r} L${lx + r * 0.6} ${cy} L${lx - r} ${cy + r} M${rx + r} ${cy - r} L${rx - r * 0.6} ${cy} L${rx + r} ${cy + r}" fill="none" ${o(2.4, color)}/>`;
    default: return spark(lx) + spark(rx);
  }
}

// Mouth centered on (cx, cy). Styles: smile | cat (the "w" mouth) | open | o | flat | fang | tongue | grin | frown
export function mouth(cx, cy, style = 'smile', s = 1, color = INK) {
  const w = 3.2 * s;
  switch (style) {
    case 'cat': return `<path d="M${cx - w * 1.5} ${cy - w * 0.2} Q${cx - w * 0.75} ${cy + w * 0.9} ${cx} ${cy - w * 0.1} Q${cx + w * 0.75} ${cy + w * 0.9} ${cx + w * 1.5} ${cy - w * 0.2}" fill="none" ${o(2.2, color)}/>`;
    case 'open': return `<path d="M${cx - w} ${cy - w * 0.4} Q${cx} ${cy + w * 2.2} ${cx + w} ${cy - w * 0.4}Z" fill="#c2334d" ${o(2.2, color)}/><ellipse cx="${cx}" cy="${cy + w * 0.75}" rx="${w * 0.45}" ry="${w * 0.3}" fill="#ff8fb3"/>`;
    case 'o': return `<ellipse cx="${cx}" cy="${cy + w * 0.2}" rx="${w * 0.5}" ry="${w * 0.65}" fill="#c2334d" ${o(2, color)}/>`;
    case 'flat': return `<path d="M${cx - w} ${cy} L${cx + w} ${cy}" fill="none" ${o(2.2, color)}/>`;
    case 'fang': return `<path d="M${cx - w * 1.3} ${cy - w * 0.2} Q${cx} ${cy + w * 1.2} ${cx + w * 1.3} ${cy - w * 0.2}" fill="none" ${o(2.2, color)}/><path d="M${cx + w * 0.2} ${cy + w * 0.35} L${cx + w * 0.75} ${cy + w * 1.3} L${cx + w * 1.05} ${cy + w * 0.1}Z" fill="#fff" ${o(1.4, color)}/>`;
    case 'tongue': return `<path d="M${cx - w * 1.2} ${cy - w * 0.2} Q${cx} ${cy + w} ${cx + w * 1.2} ${cy - w * 0.2}" fill="none" ${o(2.2, color)}/><path d="M${cx - w * 0.1} ${cy + w * 0.3} Q${cx + w * 0.5} ${cy + w * 2} ${cx + w * 1} ${cy + w * 0.2}Z" fill="#ff6b9a" ${o(1.6, color)}/>`;
    case 'grin': return `<path d="M${cx - w * 1.5} ${cy - w * 0.4} Q${cx} ${cy + w * 2} ${cx + w * 1.5} ${cy - w * 0.4}Z" fill="#fff" ${o(2.2, color)}/>`;
    case 'frown': return `<path d="M${cx - w} ${cy + w * 0.4} Q${cx} ${cy - w * 0.6} ${cx + w} ${cy + w * 0.4}" fill="none" ${o(2.2, color)}/>`;
    default: return `<path d="M${cx - w} ${cy - w * 0.2} Q${cx} ${cy + w} ${cx + w} ${cy - w * 0.2}" fill="none" ${o(2.2, color)}/>`;
  }
}

// Two blush ovals `gap` apart, a little under the eyes.
export const blush = (cx, cy, gap = 32, { rx = 4.2, ry = 2.4, color = '#ff7aa8', opacity = 0.7 } = {}) =>
  `<ellipse cx="${cx - gap / 2}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${opacity}"/><ellipse cx="${cx + gap / 2}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${opacity}"/>`;

// A whole face: eyes at (cx, cy), the mouth just below and between them, blush outside the eyes.
// opts: gap, r, eye (eye style), mouth (mouth style or 'none'), blush (true | false | color), s (mouth scale), color
export function face(cx, cy, { gap = 20, r = 3.8, eye = 'sparkle', mouth: m = 'smile', blush: b = true, s = 1, color = INK } = {}) {
  return eyes(cx, cy, { gap, r, style: eye, color })
    + (m === 'none' ? '' : mouth(cx, cy + r * 1.35, m, s, color))
    + (b ? blush(cx, cy + r * 1.5, gap + r * 3.6, typeof b === 'string' ? { color: b } : {}) : '');
}
