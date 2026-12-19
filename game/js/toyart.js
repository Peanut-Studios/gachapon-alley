// Wraps the toy drawings (toys/*.js) into finished SVG: plain, HOLO foil, or a mystery silhouette.
// toySVG() is a pure string builder (Node-safe). toyImage() rasterizes for the canvas (browser only).
import { TOY, TOYS } from './data.js';
import { uid, INK, sparkle } from './toykit.js';
import sushi from './toys/sushi.js';
import daruma from './toys/daruma.js';
import konbini from './toys/konbini.js';
import kaiju from './toys/kaiju.js';
import yokai from './toys/yokai.js';
import retro from './toys/retro.js';
import mecha from './toys/mecha.js';
import usagi from './toys/usagi.js';

// id -> () => SVG fragment in a 100x100 box
export const ART = { ...sushi, ...daruma, ...konbini, ...kaiju, ...yokai, ...retro, ...mecha, ...usagi };

const RAINBOW = ['#ff5a9e', '#ffd84d', '#7dffb0', '#5ad1ff', '#b98cff', '#ff5a9e'];

// opts: holo (rainbow foil + twinkles), silhouette (undiscovered: flat dark shape), cls (extra class names)
export function toySVG(id, { holo = false, silhouette = false, cls = '' } = {}) {
  const draw = ART[id];
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="toy ${holo ? 'holo ' : ''}${silhouette ? 'sil ' : ''}${cls}" data-toy="${id}">`;
  if (!draw) return `${open}<circle cx="50" cy="55" r="30" fill="#888" stroke="${INK}" stroke-width="3"/></svg>`;
  if (silhouette) {
    const f = uid('f');
    return `${open}<defs><filter id="${f}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0.17  0 0 0 0 0.1  0 0 0 0 0.33  0 0 0 1 0"/></filter></defs><g filter="url(#${f})">${draw()}</g></svg>`;
  }
  if (!holo) return `${open}${draw()}</svg>`;
  const g = uid('h'); const w = uid('w'); const m = uid('m');
  const stops = RAINBOW.map((c, i) => `<stop offset="${(i / (RAINBOW.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('');
  return `${open}<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient>`
    + `<filter id="${w}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/></filter>`
    + `<mask id="${m}"><g filter="url(#${w})">${draw()}</g></mask></defs>${draw()}`
    + `<rect width="100" height="100" fill="url(#${g})" mask="url(#${m})" opacity=".5" style="mix-blend-mode:overlay"/>`
    + `<rect width="100" height="100" fill="url(#${g})" mask="url(#${m})" opacity=".22"/>`
    + `${sparkle(18, 22, 7)}${sparkle(84, 34, 5)}${sparkle(78, 80, 4)}${sparkle(14, 70, 3.5)}</svg>`;
}

// Raster copies for canvas drawing. Returns an <img> right away; check img.complete (or await img.decode()).
const cache = new Map();
export function toyImage(id, opts = {}) {
  const key = `${id}|${opts.holo ? 'h' : ''}${opts.silhouette ? 's' : ''}`;
  let img = cache.get(key);
  if (!img) {
    img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(toySVG(id, opts).replace('<svg ', '<svg width="256" height="256" '))}`;
    cache.set(key, img);
  }
  return img;
}
export function preloadToys() { return Promise.all(TOYS.map((t) => toyImage(t.id).decode().catch(() => {}))); }
export { TOY };
