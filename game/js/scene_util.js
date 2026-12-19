// Small helpers shared by the alley scene modules (scene.js, scene_*.js): math, colors, cached layers, text.
import { toyImage } from './toyart.js';

export const INK = '#1b1033';
export const TAU = Math.PI * 2;
export const FONT_BIG = "'Dela Gothic One', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', 'Noto Sans JP', sans-serif";
export const FONT_SMALL = "'DotGothic16', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', 'Noto Sans JP', sans-serif";

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const outCubic = (t) => 1 - (1 - t) ** 3;
export const outQuad = (t) => 1 - (1 - t) * (1 - t);
export const inQuad = (t) => t * t;
export const outBack = (t, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
export function outElastic(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
}

// Seeded random numbers for art that must look the same on every rebuild.
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.int = (lo, hi) => Math.floor(lo + f() * (hi - lo + 1));
  f.pick = (list) => list[Math.floor(f() * list.length)];
  return f;
}

// ---------- colors ----------
export function rgb(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const x = rgb(a); const y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
export const dark = (c, t = 0.25) => mix(c, INK, t);
export const light = (c, t = 0.3) => mix(c, '#ffffff', t);
export function rgba(c, a) { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; }
export function lum(c) { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
export const RAINBOW = ['#ff3d8b', '#ff9a3d', '#ffe14d', '#9dff5a', '#2de2e6', '#9b5cff'];

// ---------- cached layers ----------
// A layer is an offscreen canvas that covers the local box (x, y, w, h) in logical units, drawn at `ps` device
// pixels per unit. put() draws it back with its own origin, so art is written once in local coordinates.
export function makeLayer(x, y, w, h, ps, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * ps)); c.height = Math.max(1, Math.ceil(h * ps));
  const g = c.getContext('2d');
  g.scale(ps, ps); g.translate(-x, -y);
  g.lineJoin = 'round'; g.lineCap = 'round';
  draw(g);
  return { c, x, y, w: c.width / ps, h: c.height / ps };
}
export function put(ctx, L, x = 0, y = 0, s = 1) { ctx.drawImage(L.c, x + L.x * s, y + L.y * s, L.w * s, L.h * s); }
// Draws a layer rotated around its local origin.
export function putRot(ctx, L, x, y, rot, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.drawImage(L.c, L.x * s, L.y * s, L.w * s, L.h * s);
  ctx.restore();
}
// A soft round glow, drawn with 'lighter'. Radius r units.
export function glowLayer(color, r, ps, core = 0.0) {
  return makeLayer(-r, -r, r * 2, r * 2, Math.min(ps, 1.5), (g) => {
    const gr = g.createRadialGradient(0, 0, r * core, 0, 0, r);
    gr.addColorStop(0, rgba(color, 0.9)); gr.addColorStop(0.25, rgba(color, 0.42)); gr.addColorStop(0.6, rgba(color, 0.1)); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2);
  });
}

// ---------- paths ----------
export function rr(g, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + q, y); g.lineTo(x + w - q, y); g.quadraticCurveTo(x + w, y, x + w, y + q);
  g.lineTo(x + w, y + h - q); g.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
  g.lineTo(x + q, y + h); g.quadraticCurveTo(x, y + h, x, y + h - q);
  g.lineTo(x, y + q); g.quadraticCurveTo(x, y, x + q, y);
  g.closePath();
}
export function ink(g, w = 3.5, color = INK) { g.lineWidth = w; g.strokeStyle = color; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
// A rounded box with the toy-art look: flat fill, a darker rim on the lower right, thick outline.
export function celBox(g, x, y, w, h, r, fill, { rim = dark(fill, 0.22), d = 4, line = 3.5, hi = null } = {}) {
  g.save();
  rr(g, x, y, w, h, r); g.fillStyle = rim; g.fill(); g.clip();
  rr(g, x - d, y - d, w, h, r); g.fillStyle = fill; g.fill();
  if (hi) { g.fillStyle = hi; g.fillRect(x + 4, y + 3, w - 8 - d, 2.5); }
  g.restore();
  if (line) { rr(g, x, y, w, h, r); ink(g, line); }
}
export function star(g, x, y, r, points = 5, inner = 0.5, rot = -Math.PI / 2) {
  g.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const a = rot + (k * Math.PI) / points; const q = k % 2 ? r * inner : r;
    if (k) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
}
// A four-point twinkle.
export function twinkle(g, x, y, r, thin = 0.16) {
  g.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4; const q = k % 2 ? r * thin : r;
    if (k) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
}

// ---------- text ----------
export function font(g, size, big = true) { g.font = `${size}px ${big ? FONT_BIG : FONT_SMALL}`; }
// Sets the largest font up to `size` that fits `maxW`, returns the size used.
export function fitFont(g, text, size, maxW, big = true) {
  font(g, size, big);
  const w = g.measureText(text).width;
  if (w <= maxW) return size;
  const s = Math.max(4, (size * maxW) / w);
  font(g, s, big);
  return s;
}
// Text with a thick ink outline (the flyer look).
export function inkText(g, text, x, y, fill, line = 3, stroke = INK) {
  g.lineJoin = 'round'; g.lineWidth = line; g.strokeStyle = stroke; g.strokeText(text, x, y);
  g.fillStyle = fill; g.fillText(text, x, y);
}
// Japanese set vertically: one character per line, the long-vowel mark turned, small kana nudged.
export function verticalText(g, text, x, y, step, draw) {
  const chars = [...text];
  chars.forEach((ch, k) => {
    const cy = y + k * step;
    if (ch === 'ー') { g.save(); g.translate(x, cy); g.rotate(Math.PI / 2); draw(ch, 0, 0); g.restore(); }
    else if ('ャュョッ'.includes(ch)) draw(ch, x + step * 0.08, cy - step * 0.08);
    else draw(ch, x, cy);
  });
}

// ---------- toy pictures ----------
// Canvas copies of the SVG toys, so drawing one is a plain blit. Returns null until the picture has loaded.
const BMP = new Map();
const BMP_MAX = 110;
export function toyBitmap(id, holo = false, sil = false) {
  const key = `${id}|${holo ? 'h' : ''}${sil ? 's' : ''}`;
  const hit = BMP.get(key);
  if (hit) { BMP.delete(key); BMP.set(key, hit); return hit; }
  let img;
  try { img = toyImage(id, { holo, silhouette: sil }); } catch { return null; }
  if (!img || !(img.complete && img.naturalWidth)) return null;
  const c = document.createElement('canvas');
  c.width = 224; c.height = 224;
  try { c.getContext('2d').drawImage(img, 0, 0, 224, 224); } catch { return null; }
  BMP.set(key, c);
  if (BMP.size > BMP_MAX) BMP.delete(BMP.keys().next().value);
  return c;
}
// The same picture at an exact size in device pixels, drawn from the SVG so it stays sharp. Copying one of these
// onto whole pixels needs no filtering at all.
const SPR = new Map();
const SPR_MAX = 320;
export function toySprite(id, holo, px) {
  const key = `${id}|${holo ? 'h' : ''}|${px}`;
  const hit = SPR.get(key);
  if (hit) return hit;
  let img;
  try { img = toyImage(id, { holo }); } catch { return null; }
  if (!img || !(img.complete && img.naturalWidth)) return null;
  const c = document.createElement('canvas');
  c.width = px; c.height = px;
  try { c.getContext('2d').drawImage(img, 0, 0, px, px); } catch { return null; }
  SPR.set(key, c);
  if (SPR.size > SPR_MAX) SPR.delete(SPR.keys().next().value);
  return c;
}
