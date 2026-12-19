// The capsule machine: cabinet art (cached), the tumbling window, crank dial, secret-meter lamps, marquee bulbs,
// the shutter of a locked machine and the lucky cat. Local units: origin at the feet, y up is negative.
import { SERIES, SECRET_SLOT, fmt } from './data.js';
import {
  INK, TAU, clamp, smooth, outBack, outCubic, makeLayer, put, putRot, glowLayer, rr, ink, celBox, star,
  dark, light, mix, rgba, lum, font, fitFont, inkText, toyBitmap, RAINBOW,
} from './scene_util.js';
import { capsuleLayers, capsuleAtlas, Tumbler, drawBackRow } from './scene_capsules.js';

export const G = {
  FEET: 400, // screen y of the feet
  MARQ: { x: -92, y: -300, w: 184, h: 31 },
  RAIL: -304, BULBS: 11,
  CARD: { x: -76, y: -261, w: 152, h: 55 },
  WIN: { x: -74, y: -197, w: 148, h: 95 },
  LAMPS: 10, LAMP_Y: -92,
  DIAL: { x: 0, y: -62, r: 20 },
  CHUTE: { x: 0, y: -27 },
  HIT: { x: -94, y: -308, w: 188, h: 310 },
  BOX: { x: -104, y: -314, w: 208, h: 322 }, // layer bounds
  FEATURED: [0, 6, 12],
  CAT_S: 0.82,
  // the lucky cat's raised arm, in the cat's own units: shoulder, wrist, and how far the paw folds down
  SHOULDER: { x: 15, y: -20 }, WRIST: { x: 21, y: -39 }, FOLD: 2.6,
};
const DIAL_MAX = TAU * 2; // the dial never turns faster than this (radians a second): faster only strobes
const BECKON_MIN = 0.34; const BECKON_MAX = 0.62; // seconds for one beckon of the paw
const CREAM = '#fff6e0';
const SIL = '#0b0620';
const WARM = '#fff1b8';

function drawBody(g, i, thumbs) {
  const s = SERIES[i]; const body = s.body; const trim = s.trim;
  const deep = lum(body) < 0.22;
  const frame = deep ? light(body, 0.22) : dark(body, 0.4);
  // feet
  for (const sx of [-1, 1]) celBox(g, sx * 60 - 15, -10, 30, 10, 3, dark(body, 0.62), { d: 2, line: 3 });
  // cabinet
  celBox(g, -86, -272, 172, 264, 13, body, { d: 7 });
  g.save(); rr(g, -86, -272, 172, 264, 13); g.clip();
  g.fillStyle = rgba('#ffffff', 0.3); rr(g, -80, -262, 4.5, 236, 2.2); g.fill();
  g.fillStyle = dark(body, 0.42); g.fillRect(-90, -13, 180, 8);
  g.restore();
  rr(g, -86, -272, 172, 264, 13); ink(g, 4);

  // bulb rail and marquee with the series name
  rr(g, -80, -309, 160, 12, 4); g.fillStyle = '#2a1b55'; g.fill(); ink(g, 3);
  for (let k = 0; k < G.BULBS; k++) { g.beginPath(); g.arc(-70 + k * 14, G.RAIL, 3.3, 0, TAU); g.fillStyle = '#4a3a78'; g.fill(); ink(g, 1.4); }
  const M = G.MARQ;
  celBox(g, M.x, M.y, M.w, M.h, 9, trim, { d: 4, line: 4, hi: rgba('#ffffff', 0.55) });
  const name = s.name.toUpperCase();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  fitFont(g, name, 19, M.w - 22, true);
  if (lum(trim) > 0.5) { g.fillStyle = INK; g.fillText(name, 0, M.y + M.h / 2 + 0.5); }
  else inkText(g, name, 0, M.y + M.h / 2 + 0.5, CREAM, 3.5);

  // header card: katakana band and four toy pictures on a sunburst
  const C = G.CARD;
  g.save(); rr(g, C.x, C.y, C.w, C.h, 6); g.fillStyle = CREAM; g.fill(); g.clip();
  const bx = 0; const by = C.y + C.h + 6;
  g.fillStyle = mix(CREAM, trim === '#ffffff' || trim === CREAM ? body : trim, 0.42);
  for (let k = 0; k < 16; k += 2) {
    const a0 = Math.PI + (k / 16) * Math.PI; const a1 = Math.PI + ((k + 1) / 16) * Math.PI;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a0) * 200, by + Math.sin(a0) * 200); g.lineTo(bx + Math.cos(a1) * 200, by + Math.sin(a1) * 200); g.closePath(); g.fill();
  }
  g.fillStyle = INK; g.fillRect(C.x, C.y, C.w, 15);
  font(g, 11.5, false); g.fillStyle = CREAM; g.fillText(s.jp, 0, C.y + 7.8);
  const tw = g.measureText(s.jp).width / 2 + 9;
  g.fillStyle = lum(trim) > 0.3 ? trim : CREAM;
  for (const sx of [-1, 1]) { star(g, sx * tw, C.y + 7.5, 4, 5, 0.48); g.fill(); }
  const size = 37; const cy = C.y + 15 + (C.h - 15) / 2 + 0.5;
  thumbs.forEach((th, k) => {
    const cx = -57 + k * 38;
    if (th.secret) {
      rr(g, cx - 17, cy - 18, 34, 36, 6); g.fillStyle = th.owned ? '#ffe14d' : '#3a1f6e'; g.fill(); ink(g, 2.2);
      if (th.owned) { g.fillStyle = '#fff6c9'; star(g, cx, cy, 17, 8, 0.6); g.fill(); }
    }
    if (th.bmp) g.drawImage(th.bmp, cx - size / 2, cy - size / 2 - 1, size, size);
    if (th.secret && !th.owned) {
      font(g, 21, true); inkText(g, '?', cx, cy + 1, '#ff3d8b', 3.2);
    }
  });
  g.restore();
  rr(g, C.x, C.y, C.w, C.h, 6); ink(g, 3.2);

  // window: frame, lit interior, a still back row of capsules
  const Wn = G.WIN;
  celBox(g, Wn.x - 6, Wn.y - 6, Wn.w + 12, Wn.h + 12, 12, frame, { d: 3, line: 3.5 });
  g.save(); rr(g, Wn.x, Wn.y, Wn.w, Wn.h, 7); g.clip();
  const wg = g.createLinearGradient(0, Wn.y, 0, Wn.y + Wn.h);
  wg.addColorStop(0, mix('#3a2a8a', body, 0.3)); wg.addColorStop(1, mix('#150c3a', body, 0.12));
  g.fillStyle = wg; g.fillRect(Wn.x, Wn.y, Wn.w, Wn.h);
  const lg = g.createRadialGradient(0, Wn.y, 4, 0, Wn.y, 90);
  lg.addColorStop(0, 'rgba(255,255,255,.34)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg; g.fillRect(Wn.x, Wn.y, Wn.w, Wn.h);
  drawBackRow(g, Wn, s.capsules, i + 1);
  g.restore();

  // secret meter lamp strip
  rr(g, -72, G.LAMP_Y - 6.5, 144, 13, 6.5); g.fillStyle = '#1d1244'; g.fill(); ink(g, 2.6);
  for (let k = 0; k < G.LAMPS; k++) { g.beginPath(); g.arc(lampX(k), G.LAMP_Y, k === G.LAMPS - 1 ? 4.2 : 3.3, 0, TAU); g.fillStyle = '#463772'; g.fill(); }

  // control panel: coin slot, dial seat, price plate, chute
  celBox(g, -76, -83, 152, 69, 9, deep ? light(body, 0.14) : dark(body, 0.26), { d: 3, line: 3.2 });
  celBox(g, -68, -79, 30, 33, 4, '#dfe3f5', { d: 2, line: 2.4 });
  rr(g, -55.5, -74, 5, 16, 2.5); g.fillStyle = INK; g.fill();
  g.beginPath(); g.arc(-53, -51.5, 3.6, 0, TAU); g.fillStyle = '#ffd23a'; g.fill(); ink(g, 1.6);
  celBox(g, 36, -77, 34, 17, 4, '#ffe14d', { d: 2, line: 2.4 });
  font(g, 11.5, false); g.fillStyle = INK; g.fillText('100円', 53, -68);
  // turn arrow under the price plate
  g.beginPath(); g.arc(53, -45, 7.5, Math.PI * 0.75, Math.PI * 2.15); g.lineWidth = 3; g.strokeStyle = lum(trim) > 0.3 ? trim : CREAM; g.stroke();
  g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(63, -44.5); g.lineTo(57.5, -38); g.lineTo(55, -46.5); g.closePath(); g.fill();
  const D = G.DIAL;
  g.beginPath(); g.arc(D.x, D.y, D.r + 3.5, 0, TAU); g.fillStyle = '#1d1244'; g.fill(); ink(g, 2.5);
  rr(g, -30, -39, 60, 22, 8); g.fillStyle = '#0a0520'; g.fill(); ink(g, 3.2);
  g.fillStyle = 'rgba(120,100,200,.28)'; rr(g, -25, -22.5, 50, 3, 1.5); g.fill();
  celBox(g, -35, -19.5, 70, 8, 4, lum(trim) > 0.3 ? trim : CREAM, { d: 1.5, line: 2.6 });
  // screws
  g.fillStyle = dark(body, 0.5);
  for (const [x, y] of [[-80, -266], [80, -266], [-80, -20], [80, -20]]) { g.beginPath(); g.arc(x, y, 1.7, 0, TAU); g.fill(); }
}
const lampX = (k) => -58.5 + k * 13;

// One lucky cat per machine, dressed for its series: coat colors, what it wears and what it holds.
const CATS = [
  { fur: '#fffaf0', shade: '#ddd3ee', earR: '#ff9a3d', inner: '#ff8fb3', patches: [[11, -46, 8, '#ff9a3d'], [-13, -45, 5.5, '#4a3a78']], collar: '#ff3b4e', hat: 'hachimaki', hold: 'sushi' },
  { fur: '#f2453d', shade: '#c22a35', inner: '#ffb1a8', mask: '#fff1d6', belly: '#ffd23a', collar: '#ffd23a', hat: 'brows', hold: 'koban' },
  { fur: '#fffaf0', shade: '#ddd3ee', earL: '#8d93b0', earR: '#8d93b0', inner: '#ff8fb3', patches: [[13, -44, 5.5, '#8d93b0']], collar: '#ff8fb3', hat: 'cap', hold: 'onigiri' },
  { fur: '#63cf5a', shade: '#3fa04a', inner: '#ffe89a', belly: '#fff3c4', collar: '#3d7bff', cuff: '#ffe14d', hat: 'spikes', hold: 'egg' },
  { fur: '#f6f2ff', shade: '#cfc5f0', earL: '#7a4bd6', earR: '#7a4bd6', inner: '#ffb7dd', patches: [[14, -27, 5.5, '#b9a3f2']], collar: '#ff9a3d', cuff: '#7a4bd6', hat: 'ofuda', hold: 'koban', tails: 2, flame: true },
  { fur: '#fffaf0', shade: '#ddd3ee', earL: '#3d7bff', earR: '#3d7bff', inner: '#ff8fb3', patches: [[-13, -45, 6, '#3d7bff']], collar: '#ff3d8b', hat: 'glasses', hold: 'coin' },
  { fur: '#d5deee', shade: '#97a3c0', inner: '#ff4b4b', collar: '#ff4b4b', cuff: '#3d7bff', pad: '#2de2e6', hat: 'antenna', hold: 'gear', robot: true },
  { fur: '#fff6fb', shade: '#f0cfe3', inner: '#ff8fd0', collar: '#6d5cff', cuff: '#ffe14d', hat: 'bunny', hold: 'moon' },
];
const catOf = (i) => CATS[i % CATS.length];

// What the cat holds against its chest, drawn around (0, 0).
function drawHeld(g, kind) {
  if (kind === 'sushi') {
    rr(g, -6.5, -1.5, 13, 8, 3.4); g.fillStyle = '#fffaf0'; g.fill(); ink(g, 2);
    rr(g, -7.6, -6.4, 15.2, 7, 3.4); g.fillStyle = '#ff8a5c'; g.fill(); ink(g, 2);
    g.beginPath(); g.moveTo(-3.4, -5); g.lineTo(-1.4, -1); g.moveTo(1, -5); g.lineTo(3, -1); ink(g, 1.3, '#ffd0b8');
  } else if (kind === 'onigiri') {
    g.beginPath(); g.moveTo(0, -8.6); g.quadraticCurveTo(10.5, 5, 6, 6.8); g.lineTo(-6, 6.8); g.quadraticCurveTo(-10.5, 5, 0, -8.6); g.closePath();
    g.fillStyle = '#fffaf0'; g.fill(); ink(g, 2.2);
    rr(g, -3.4, 1.2, 6.8, 5.6, 1.2); g.fillStyle = '#2b2a45'; g.fill();
  } else if (kind === 'egg') {
    g.beginPath(); g.ellipse(0, 0, 6.2, 8.2, 0, 0, TAU); g.fillStyle = '#fff3c4'; g.fill(); ink(g, 2.2);
    g.fillStyle = '#ff9a3d'; for (const [x, y, r] of [[-2, -3, 1.7], [2.4, 0.6, 1.4], [-1.4, 3.8, 1.2]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  } else if (kind === 'coin') {
    g.beginPath(); g.arc(0, 0, 7.4, 0, TAU); g.fillStyle = '#ffd23a'; g.fill(); ink(g, 2.2);
    g.beginPath(); g.arc(0, 0, 4.9, 0, TAU); ink(g, 1.2, '#b0841a');
    g.fillStyle = '#b0841a'; g.fillRect(-1, -3, 2, 6);
  } else if (kind === 'gear') {
    g.beginPath();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU + 0.2; const r = k % 2 ? 5.6 : 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#ffd23a'; g.fill(); ink(g, 2);
    g.beginPath(); g.arc(0, 0, 2.4, 0, TAU); g.fillStyle = '#3a4466'; g.fill();
  } else if (kind === 'moon') {
    g.beginPath(); g.arc(0, 0, 7.6, 0, TAU); g.fillStyle = '#ffe14d'; g.fill(); ink(g, 2.2);
    g.fillStyle = '#e9bf2a'; for (const [x, y, r] of [[-2.4, -2.2, 1.9], [2.6, 1.4, 1.5], [-1, 3.6, 1.1]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  } else { // koban
    g.beginPath(); g.ellipse(0, 0, 6, 8.6, 0, 0, TAU); g.fillStyle = '#ffd23a'; g.fill(); ink(g, 2.2);
    g.beginPath(); g.moveTo(-2.4, -3); g.lineTo(2.4, -3); g.moveTo(-2.4, 0.5); g.lineTo(2.4, 0.5); g.moveTo(-2.4, 4); g.lineTo(2.4, 4); ink(g, 1.2, '#b0841a');
  }
}

// The cat without its raised arm. i = the machine it sits on.
function drawCat(g, i) {
  const C = catOf(i); const W = C.fur; const SH = C.shade;
  // tail(s)
  g.beginPath(); g.moveTo(13, -5); g.quadraticCurveTo(27, -4, 25, -17); ink(g, 8.5); ink(g, 4.4, W);
  if (C.tails === 2) { g.beginPath(); g.moveTo(12, -8); g.quadraticCurveTo(30, -13, 23, -27); ink(g, 8.5); ink(g, 4.4, W); }
  // behind the head: spikes, an antenna, rabbit ears, a spirit flame
  if (C.hat === 'spikes') {
    g.fillStyle = '#ff9a3d';
    for (const [x, h] of [[-7, 8], [0, 11], [7, 8]]) { g.beginPath(); g.moveTo(x - 4.4, -45); g.lineTo(x, -46.5 - h); g.lineTo(x + 4.4, -45); g.closePath(); g.fill(); ink(g, 2.2); }
  }
  if (C.hat === 'antenna') {
    g.beginPath(); g.moveTo(0, -46); g.lineTo(0, -58); ink(g, 4.6); ink(g, 1.8, '#97a3c0');
    g.beginPath(); g.arc(0, -60.5, 3.4, 0, TAU); g.fillStyle = '#ff4b4b'; g.fill(); ink(g, 2);
  }
  if (C.hat === 'bunny') {
    for (const sx of [-1, 1]) {
      g.save(); g.translate(sx * 7.5, -46); g.rotate(sx * 0.2);
      g.beginPath(); g.ellipse(0, -11, 4.6, 12.5, 0, 0, TAU); g.fillStyle = sx > 0 ? W : SH; g.fill(); ink(g, 2.6);
      g.beginPath(); g.ellipse(0, -10.5, 2, 8.4, 0, 0, TAU); g.fillStyle = C.inner; g.fill();
      g.restore();
    }
  }
  if (C.flame) {
    g.beginPath(); g.moveTo(-23, -61); g.quadraticCurveTo(-14.5, -50, -22.5, -45.5); g.quadraticCurveTo(-31, -50, -23, -61); g.closePath();
    g.fillStyle = '#2de2e6'; g.fill(); ink(g, 2);
    g.beginPath(); g.ellipse(-22.8, -50, 2.2, 3, 0, 0, TAU); g.fillStyle = '#eaffff'; g.fill();
  }
  // body
  g.beginPath(); g.ellipse(0, -13, 17, 14, 0, 0, TAU); g.fillStyle = SH; g.fill();
  g.save(); g.clip();
  g.beginPath(); g.ellipse(-2.5, -15, 17, 14, 0, 0, TAU); g.fillStyle = W; g.fill();
  if (C.belly) { g.beginPath(); g.ellipse(1, -9, 10, 9.5, 0, 0, TAU); g.fillStyle = C.belly; g.fill(); }
  for (const [x, y, r, c] of C.patches || []) if (y > -30) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); }
  g.restore();
  g.beginPath(); g.ellipse(0, -13, 17, 14, 0, 0, TAU); ink(g, 2.8);
  if (C.robot) { g.fillStyle = SH; for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 12.5, -9, 1.5, 0, TAU); g.fill(); } }
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 8.5, -2.5, 6.5, 4, 0, 0, TAU); g.fillStyle = W; g.fill(); ink(g, 2.4); }
  // what it holds, and the resting paw
  g.save(); g.translate(-5, -10.5); g.rotate(-0.18); drawHeld(g, C.hold); g.restore();
  g.beginPath(); g.ellipse(-11.5, -15, 4.8, 4.2, 0, 0, TAU); g.fillStyle = W; g.fill(); ink(g, 2.2);
  // ears
  if (C.hat !== 'bunny') {
    for (const sx of [-1, 1]) {
      g.beginPath(); g.moveTo(sx * 15, -40); g.lineTo(sx * 13.5, -55); g.lineTo(sx * 3.5, -46.5); g.closePath();
      g.fillStyle = (sx > 0 ? C.earR : C.earL) || W; g.fill(); ink(g, 2.8);
      g.beginPath(); g.moveTo(sx * 12.6, -43.5); g.lineTo(sx * 12, -50); g.lineTo(sx * 7.6, -46); g.closePath(); g.fillStyle = C.inner; g.fill();
    }
  }
  // head with its markings
  g.beginPath(); g.ellipse(0, -34, 17, 14, 0, 0, TAU); g.fillStyle = SH; g.fill();
  g.save(); g.clip();
  g.beginPath(); g.ellipse(-2, -35.5, 17, 14, 0, 0, TAU); g.fillStyle = W; g.fill();
  for (const [x, y, r, c] of C.patches || []) if (y <= -30) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); }
  if (C.mask) { g.beginPath(); g.ellipse(0, -32, 13, 10, 0, 0, TAU); g.fillStyle = C.mask; g.fill(); }
  g.restore();
  g.beginPath(); g.ellipse(0, -34, 17, 14, 0, 0, TAU); ink(g, 2.8);
  // face
  if (C.robot) {
    rr(g, -13, -39, 26, 9.5, 4.5); g.fillStyle = '#1d2a4a'; g.fill(); ink(g, 2);
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 6.5, -34.2, 2.5, 0, TAU); g.fillStyle = '#2de2e6'; g.fill(); g.beginPath(); g.arc(sx * 6.5 - 0.8, -35, 0.9, 0, TAU); g.fillStyle = '#eaffff'; g.fill(); }
    g.beginPath(); for (const x of [-3, 0, 3]) { g.moveTo(x, -27.5); g.lineTo(x, -24.5); } ink(g, 1.3);
  } else {
    for (const sx of [-1, 1]) {
      if (C.hat !== 'glasses') { g.beginPath(); g.arc(sx * 6.8, -33.5, 3.3, Math.PI * 1.08, Math.PI * 1.92); ink(g, 2.1); }
      g.beginPath(); g.ellipse(sx * 11.5, -29.5, 3, 1.9, 0, 0, TAU); g.fillStyle = 'rgba(255,120,160,.75)'; g.fill();
      g.beginPath(); g.moveTo(sx * 13, -32); g.lineTo(sx * 20, -33.5); g.moveTo(sx * 13, -30); g.lineTo(sx * 20, -29.5); ink(g, 1.1);
    }
    g.beginPath(); g.moveTo(-1.6, -31.5); g.lineTo(1.6, -31.5); g.lineTo(0, -29.8); g.closePath(); g.fillStyle = '#ff5a7a'; g.fill();
    g.beginPath(); g.arc(-2, -29.6, 2, 0.1, Math.PI * 0.95); g.moveTo(4, -29.4); g.arc(2, -29.6, 2, 0.05, Math.PI * 0.9); ink(g, 1.4);
  }
  // on the head
  if (C.hat === 'hachimaki') {
    g.beginPath(); g.moveTo(-16.2, -40); g.quadraticCurveTo(0, -46.5, 16.2, -40); ink(g, 6.6); ink(g, 3.6, '#ffffff');
    g.beginPath(); g.arc(0, -43.3, 1.9, 0, TAU); g.fillStyle = '#ff3b4e'; g.fill();
    g.beginPath(); g.moveTo(-16.5, -40); g.lineTo(-22, -37); g.moveTo(-16.5, -40); g.lineTo(-20.5, -33.5); ink(g, 4.6); ink(g, 2, '#ffffff');
  } else if (C.hat === 'brows') {
    g.beginPath(); g.moveTo(-11, -40.5); g.lineTo(-4, -38.2); g.moveTo(11, -40.5); g.lineTo(4, -38.2); ink(g, 3);
    g.beginPath(); g.moveTo(-4, -45.5); g.quadraticCurveTo(0, -43, 4, -45.5); ink(g, 1.6, '#ffd23a');
  } else if (C.hat === 'cap') {
    g.beginPath(); g.moveTo(-11, -43.5); g.quadraticCurveTo(-10.5, -55, 0, -55); g.quadraticCurveTo(10.5, -55, 11, -43.5); g.closePath();
    g.fillStyle = '#27c4a8'; g.fill();
    g.save(); g.clip(); g.fillStyle = '#fff6e0'; g.fillRect(-2.6, -56, 5.2, 14); g.restore();
    g.beginPath(); g.moveTo(-11, -43.5); g.quadraticCurveTo(-10.5, -55, 0, -55); g.quadraticCurveTo(10.5, -55, 11, -43.5); g.closePath(); ink(g, 2.6);
    g.beginPath(); g.ellipse(2.5, -43.2, 12.5, 2.7, 0, 0, TAU); g.fillStyle = '#17937f'; g.fill(); ink(g, 2.2);
  } else if (C.hat === 'ofuda') {
    g.save(); g.translate(0, -44); g.rotate(-0.08);
    rr(g, -3.6, -7, 7.2, 13, 1); g.fillStyle = '#fff6c9'; g.fill(); ink(g, 1.8);
    g.beginPath(); g.moveTo(0, -4.5); g.lineTo(0, 3.5); g.moveTo(-1.8, -2.5); g.lineTo(1.8, -2.5); g.moveTo(-1.8, 0.8); g.lineTo(1.8, 0.8); ink(g, 1.1, '#ff3b4e');
    g.restore();
  } else if (C.hat === 'glasses') {
    g.beginPath(); g.moveTo(-14, -34.5); g.lineTo(14, -34.5); ink(g, 2.2);
    rr(g, -12.6, -38, 10.4, 7.4, 2.2); g.fillStyle = '#ff4b6e'; g.fill(); ink(g, 2);
    rr(g, 2.2, -38, 10.4, 7.4, 2.2); g.fillStyle = '#2de2e6'; g.fill(); ink(g, 2);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-10.6, -36.6, 2.6, 1.6); g.fillRect(4.2, -36.6, 2.6, 1.6);
  }
  // collar and bell
  g.beginPath(); g.moveTo(-12.5, -23.5); g.quadraticCurveTo(0, -18, 12.5, -23.5); ink(g, 7.4); ink(g, 4, C.collar);
  g.beginPath(); g.arc(0, -18.5, 4.6, 0, TAU); g.fillStyle = '#ffd23a'; g.fill(); ink(g, 2);
  g.beginPath(); g.moveTo(-2.5, -18); g.lineTo(2.5, -18); g.moveTo(0, -18); g.lineTo(0, -15); ink(g, 1.2);
}
// The raised arm is three sprites, so the paw can fold down from the wrist the way a real lucky cat beckons:
// the forearm (origin at the shoulder), the back of the paw held up (origin at the wrist) and the palm with its
// pink pads, seen once the paw has folded over toward you (origin at the wrist, hanging down).
const ARM_LEN = Math.hypot(G.WRIST.x - G.SHOULDER.x, G.WRIST.y - G.SHOULDER.y);
function drawCatArm(g, i) {
  const C = catOf(i);
  g.beginPath(); g.moveTo(0, 2); g.lineTo(0, -ARM_LEN); ink(g, 12.4); ink(g, 7.6, C.fur);
  g.beginPath(); g.moveTo(2.6, 1); g.lineTo(2.6, -ARM_LEN + 2.5); ink(g, 2, C.shade);
  g.beginPath(); g.moveTo(-3.3, -ARM_LEN + 1.4); g.lineTo(3.3, -ARM_LEN + 1.4); ink(g, 4.6); ink(g, 2.2, C.cuff || C.collar); // a cuff at the wrist
}
function drawCatPaw(g, i) {
  const C = catOf(i);
  g.beginPath(); g.ellipse(0, -6.6, 7, 7.4, 0, 0, TAU); g.fillStyle = C.shade; g.fill();
  g.save(); g.clip(); g.beginPath(); g.ellipse(-1.2, -7.6, 7, 7.4, 0, 0, TAU); g.fillStyle = C.fur; g.fill(); g.restore();
  g.beginPath(); g.ellipse(0, -6.6, 7, 7.4, 0, 0, TAU); ink(g, 2.4);
  g.beginPath(); g.moveTo(-2.3, -13.4); g.lineTo(-2, -10.2); g.moveTo(2.3, -13.4); g.lineTo(2, -10.2); ink(g, 1.3);
}
function drawCatPalm(g, i) {
  const C = catOf(i);
  g.beginPath(); g.ellipse(0, 6.6, 7, 7.4, 0, 0, TAU); g.fillStyle = C.fur; g.fill(); ink(g, 2.4);
  g.fillStyle = C.pad || '#ff8fb3';
  g.beginPath(); g.ellipse(0, 5.2, 3.5, 2.9, 0, 0, TAU); g.fill();
  for (const [x, y] of [[-3.7, 9.6], [0, 11], [3.7, 9.6]]) { g.beginPath(); g.ellipse(x, y, 1.5, 1.7, 0, 0, TAU); g.fill(); }
}
function silhouette(L, ps) {
  return makeLayer(L.x, L.y, L.w, L.h, ps, (g) => {
    put(g, L); g.globalCompositeOperation = 'source-in'; g.fillStyle = SIL; g.fillRect(L.x, L.y, L.w, L.h);
  });
}

// Layers shared by all machines. Rebuilt when the pixel scale changes.
export class MachineKit {
  constructor(ps) {
    this.ps = ps;
    const Wn = G.WIN;
    this.glass = makeLayer(Wn.x - 4, Wn.y - 4, Wn.w + 8, Wn.h + 8, ps, (g) => {
      g.save(); rr(g, Wn.x, Wn.y, Wn.w, Wn.h, 7); g.clip();
      g.fillStyle = 'rgba(255,255,255,.15)';
      g.beginPath(); g.moveTo(Wn.x + 26, Wn.y); g.lineTo(Wn.x + 52, Wn.y); g.lineTo(Wn.x + 8, Wn.y + Wn.h); g.lineTo(Wn.x - 18, Wn.y + Wn.h); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.09)';
      g.beginPath(); g.moveTo(Wn.x + 62, Wn.y); g.lineTo(Wn.x + 72, Wn.y); g.lineTo(Wn.x + 28, Wn.y + Wn.h); g.lineTo(Wn.x + 18, Wn.y + Wn.h); g.closePath(); g.fill();
      const sg = g.createLinearGradient(0, Wn.y, 0, Wn.y + 16);
      sg.addColorStop(0, 'rgba(10,5,32,.5)'); sg.addColorStop(1, 'rgba(10,5,32,0)');
      g.fillStyle = sg; g.fillRect(Wn.x, Wn.y, Wn.w, 16);
      g.restore();
      rr(g, Wn.x, Wn.y, Wn.w, Wn.h, 7); ink(g, 3.2);
    });
    // shutter: the slat sheet and the bottom bar are separate so the bar rides the edge as it rolls up
    this.slats = makeLayer(-82, -264, 164, 240, ps, (g) => {
      g.fillStyle = '#8489c4'; g.fillRect(-80, -264, 160, 240);
      for (let y = -264; y < -24; y += 10) {
        g.fillStyle = 'rgba(255,255,255,.26)'; g.fillRect(-80, y + 1, 160, 2.2);
        g.fillStyle = 'rgba(27,16,51,.34)'; g.fillRect(-80, y + 7.6, 160, 2.4);
      }
      g.fillStyle = 'rgba(27,16,51,.2)'; g.fillRect(52, -264, 28, 240);
      g.fillStyle = 'rgba(27,16,51,.4)'; g.fillRect(-80, -264, 5, 240); g.fillRect(75, -264, 5, 240);
      g.beginPath(); g.moveTo(-80, -264); g.lineTo(-80, -24); g.moveTo(80, -264); g.lineTo(80, -24); ink(g, 3.5);
    });
    this.bar = makeLayer(-84, -22, 168, 24, ps, (g) => {
      celBox(g, -81, -19, 162, 17, 4, '#676ba6', { d: 2.5, line: 3.5 });
      rr(g, -12, -13, 24, 5, 2.5); g.fillStyle = INK; g.fill();
    });
    this.lock = makeLayer(-13, -19, 26, 34, ps, (g) => {
      g.beginPath(); g.arc(0, -4, 6.4, Math.PI, TAU); g.lineTo(6.4, 2); g.moveTo(-6.4, -4); g.lineTo(-6.4, 2); ink(g, 6.2); ink(g, 2.6, '#dfe3f5');
      celBox(g, -10.5, -3, 21, 16, 4, '#ffd23a', { d: 2, line: 2.8 });
      g.beginPath(); g.arc(0, 3.4, 2.3, 0, TAU); g.fillStyle = INK; g.fill(); g.fillRect(-1, 3.4, 2, 5.4);
    });
    this.cats = [];
    this.glow = {};
    for (const c of [...RAINBOW, WARM, '#ffffff']) this.glow[c] = glowLayer(c, 16, ps);
    this.afford = glowLayer('#ffe14d', 100, ps);
  }

  // The lucky cat of machine i: its sprites and their silhouettes (for a machine in the shade). Made when first needed.
  catOf(i) {
    if (this.cats[i]) return this.cats[i];
    const ps = this.ps;
    const cat = makeLayer(-33, -74, 68, 80, ps, (g) => drawCat(g, i));
    const arm = makeLayer(-8, -ARM_LEN - 8, 16, ARM_LEN + 18, ps, (g) => drawCatArm(g, i));
    const paw = makeLayer(-10, -17, 20, 20, ps, (g) => drawCatPaw(g, i));
    const palm = makeLayer(-10, -3, 20, 20, ps, (g) => drawCatPalm(g, i));
    return (this.cats[i] = { cat, arm, paw, palm, catSil: silhouette(cat, ps), armSil: silhouette(arm, ps), pawSil: silhouette(paw, ps), palmSil: silhouette(palm, ps) });
  }
}

export class Machine {
  constructor(i, game) {
    this.i = i; this.series = SERIES[i];
    const m = game.s.machines[i];
    this.open = m.unlocked ? 1 : 0; // 0 = shutter down, 1 = rolled up
    this.opening = false;
    this.dial = 0; this.dialGoal = 0;
    this.bump = 0; this.flash = 0;
    this.catIn = m.unlocked && m.helper > 0 ? 1 : 0; this.catOn = this.catIn > 0;
    this.phase = i * 1.7; this.rate = 0;
    this.stroke = 1; this.strokeLen = BECKON_MAX; this.strokeDue = false; // the cat's beckon: 0..1 while the paw folds down and comes back
    this.spin = 0; this.kickCd = 0;
    this.tumbler = null; this.key = ''; this.keyT = 0;
    this.body = null; this.sil = null; this.refl = null; this.caps = null; this.dialL = null; this.back = null;
    this.ps = 0; this.sparkCd = 0; this.lockDrop = null;
  }

  // Which pictures the header card shows right now: a short key, so the body is redrawn only when it changes.
  thumbs(game) {
    const list = [...G.FEATURED, SECRET_SLOT].map((k) => {
      const toy = this.series.toys[k]; const owned = game.copies(toy.id) > 0;
      return { secret: k === SECRET_SLOT, owned, bmp: toyBitmap(toy.id, false, !owned) };
    });
    return { list, key: list.map((t) => (t.owned ? 'o' : 's') + (t.bmp ? 1 : 0)).join('') };
  }

  ensure(kit, game, epoch) {
    if (!this.tumbler) this.tumbler = new Tumbler(this.i + 1, { x: G.WIN.x + 1, y: G.WIN.y + 1, w: G.WIN.w - 2, h: G.WIN.h - 1 });
    const ps = kit.ps;
    if (this.ps !== ps) {
      this.ps = ps; this.key = '';
      this.caps = this.series.capsules.map((c) => capsuleLayers(c, 12, ps)); this.atlas = null;
      const trim = this.series.trim; const D = G.DIAL;
      this.dialL = makeLayer(-D.r - 4, -D.r - 4, D.r * 2 + 8, D.r * 2 + 8, ps, (g) => {
        g.beginPath(); g.arc(0, 0, D.r, 0, TAU); g.fillStyle = '#d8cfe6'; g.fill();
        g.save(); g.clip(); g.beginPath(); g.arc(-2, -2.4, D.r, 0, TAU); g.fillStyle = CREAM; g.fill(); g.restore();
        g.beginPath(); g.arc(0, 0, D.r, 0, TAU); ink(g, 3);
        for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.39; g.beginPath(); g.arc(Math.cos(a) * (D.r - 4.4), Math.sin(a) * (D.r - 4.4), 1.2, 0, TAU); g.fillStyle = '#b9aed2'; g.fill(); }
        const bar = lum(trim) > 0.9 ? '#ff3d8b' : trim;
        celBox(g, -D.r + 2.5, -6, D.r * 2 - 5, 12, 6, bar, { d: 1.6, line: 2.8 });
        g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fillStyle = CREAM; g.fill(); ink(g, 1.8);
      });
      this.back = glowLayer(lum(this.series.body) < 0.22 ? '#7d6bff' : light(this.series.body, 0.15), 100, ps);
    }
    const th = this.thumbs(game);
    const key = `${epoch}|${th.key}`;
    if (key !== this.key) {
      this.key = key;
      const B = G.BOX;
      this.body = makeLayer(B.x, B.y, B.w, B.h, ps, (g) => drawBody(g, this.i, th.list));
      this.sil = silhouette(this.body, ps);
      this.refl = makeLayer(B.x, 0, B.w, 120, ps * 0.5, (g) => {
        g.save(); g.scale(1, -0.62); put(g, this.body); g.restore();
        g.globalCompositeOperation = 'destination-in';
        const gr = g.createLinearGradient(0, 0, 0, 120);
        gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(0.25, 'rgba(0,0,0,.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(B.x, 0, B.w, 120);
      });
    }
  }

  // One crank. A fast lucky cat cranks many times a second: the dial, the capsules and the paw each take what
  // they can show and let the rest go by (see update).
  crank(manual, count = 1) {
    this.dialGoal += TAU;
    if (manual) { if (this.tumbler) this.tumbler.kick(1); this.bump = 1; this.kickCd = 0.1; }
    else {
      if (this.tumbler && this.kickCd <= 0) { this.tumbler.kick(0.5 + 0.25 * clamp((this.rate - 3) / 12)); this.kickCd = 0.2; }
      this.strokeDue = true;
    }
    this.flash = Math.max(this.flash, manual ? 1 : 0.4);
    void count;
  }
  // True when only the small parts move (capsules, dial, lights, cat): the scene then keeps the cabinet as a
  // still picture and draws just those parts each frame.
  settled() { return this.open >= 1 && !this.lockDrop && this.bump < 0.02; }
  startOpen() { this.opening = true; this.open = Math.min(this.open, 0.001); this.lockDrop = { y: 0, vy: -120, x: 0, vx: 40, rot: 0 }; this.flash = 1; }
  popCat() { this.catIn = 0.001; this.catOn = true; }

  update(dt, game, visible) {
    const m = game.s.machines[this.i];
    if (m.unlocked && this.open < 1) {
      if (!this.opening && this.open === 0) this.opening = true; // unlocked without an event (load, import)
      this.open = Math.min(1, this.open + dt / 0.85);
    } else if (!m.unlocked) { this.open = 0; this.opening = false; this.lockDrop = null; }
    if (this.lockDrop) {
      const L = this.lockDrop; L.vy += 900 * dt; L.y += L.vy * dt; L.x += L.vx * dt; L.rot += 7 * dt;
      if (L.y > 80) this.lockDrop = null;
    }
    // dial: a full turn per crank. When cranks pile up it spins steadily at a speed the eye can follow
    // (a faster dial only strobes) and trails a blur instead.
    if (this.dialGoal - this.dial > TAU * 1.5) this.dial = this.dialGoal - TAU * 1.5;
    const gap = this.dialGoal - this.dial;
    if (gap > 0.0005) this.dial += Math.min(gap, clamp(gap * 11, 5, DIAL_MAX) * dt); else if (this.dialGoal > 1000) { this.dial = 0; this.dialGoal = 0; }
    this.spin += ((gap > TAU * 0.8 ? 1 : 0) - this.spin) * (1 - Math.exp(-dt * 6));
    this.bump *= Math.exp(-dt * 9); this.flash *= Math.exp(-dt * 6);
    this.kickCd -= dt; this.sparkCd -= dt;
    // the cat: one beckon per crank while it is slow; a fast cat beckons without a pause, as fast as a paw can
    this.rate = game.helperRate(this.i);
    if (this.stroke < 1) this.stroke = Math.min(1, this.stroke + dt / this.strokeLen);
    if (this.stroke >= 1 && this.strokeDue) { this.stroke = 0; this.strokeDue = false; this.strokeLen = clamp(1 / Math.max(this.rate, 0.01), BECKON_MIN, BECKON_MAX); }
    const want = m.unlocked && m.helper > 0;
    if (want && !this.catOn) { this.catOn = true; this.catIn = Math.max(this.catIn, 0.001); }
    if (!want) { this.catOn = false; this.catIn = 0; }
    if (this.catOn && this.catIn < 1) this.catIn = Math.min(1, this.catIn + dt / 0.5);
    this.phase += dt * 2.6;
    if (visible && this.tumbler) this.tumbler.update(dt);
  }

  // The light a machine throws on the wall behind it. It holds still, so the scene bakes it into its backdrop.
  drawHalo(ctx, sx, k, env) {
    const lit = env.state === 'open' && this.open >= 1;
    if (!lit && !(env.state === 'next' && env.afford)) return;
    ctx.save(); ctx.translate(sx, G.FEET); ctx.scale(k, k);
    ctx.globalCompositeOperation = 'lighter';
    if (lit) { ctx.globalAlpha = 0.3 * (1 - env.dim * 0.6); ctx.drawImage(this.back.c, -200, -330, 400, 380); }
    else { ctx.globalAlpha = 0.42; ctx.drawImage(env.kit.afford.c, -190, -330, 380, 370); }
    ctx.restore();
  }

  // env: { t, fever (0..1), dim (0..1), state: 'open' | 'next' | 'far', afford, game, kit, snap }
  // snap = device pixels per unit: a machine at rest is put on whole pixels, so its big layers are plain copies.
  // part: 'all' draws the whole machine. A machine to the side is drawn in two parts instead (see settled()):
  // 'base' is the cabinet, already in the shade, which the scene keeps as a still picture; 'live' is what moves
  // on top of it (capsules, glass, lights, dial, cat), drawn every frame.
  draw(ctx, sx, k, env, part = 'all') {
    const { kit, t, game } = env;
    const m = game.s.machines[this.i];
    const dim = env.state === 'far' ? 0.8 : env.dim;
    if (part !== 'all') {
      ctx.save();
      ctx.translate(sx, G.FEET); ctx.scale(k, k);
      const Wn = G.WIN; const D = G.DIAL;
      if (part === 'base') {
        put(ctx, this.body);
        if (dim > 0.01) { // the shade, everywhere but the window and the dial: those are shaded with what moves in them
          const B = G.BOX;
          ctx.save(); ctx.beginPath(); ctx.rect(B.x, B.y, B.w, B.h); ctx.rect(Wn.x, Wn.y, Wn.w, Wn.h); ctx.arc(D.x, D.y, D.r + 1.5, 0, TAU); ctx.clip('evenodd');
          ctx.globalAlpha = dim; put(ctx, this.sil); ctx.restore();
        }
      } else {
        ctx.save(); ctx.beginPath(); ctx.rect(Wn.x, Wn.y, Wn.w, Wn.h); ctx.clip();
        this.tumbler.draw(ctx, this.caps, null, null);
        ctx.restore();
        put(ctx, kit.glass);
        if (dim > 0.01) { ctx.fillStyle = SIL; ctx.globalAlpha = dim; ctx.fillRect(Wn.x, Wn.y, Wn.w, Wn.h); ctx.globalAlpha = 1; }
        this.drawLights(ctx, env, m, 1 - dim);
        this.drawDial(ctx);
        if (dim > 0.01) { ctx.fillStyle = SIL; ctx.globalAlpha = dim; ctx.beginPath(); ctx.arc(D.x, D.y, D.r + 1.5, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
        if (this.catIn > 0) this.drawCat(ctx, env, dim);
      }
      ctx.restore();
      return;
    }
    // A crank squashes the cabinet for a moment, then it only rattles (on whole pixels, see snap).
    const b = this.bump < 0.02 ? 0 : this.bump; const sq = b > 0.4 ? b : 0;
    let x = sx + Math.sin(t * 55) * b * 1.6; let y = G.FEET + (sq ? 0 : b * 2.2);
    if (env.snap && !sq) { x = Math.round((x + G.BOX.x * k) * env.snap) / env.snap - G.BOX.x * k; y = Math.round((y + G.BOX.y * k) * env.snap) / env.snap - G.BOX.y * k; }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k * (1 + sq * 0.014), k * (1 - sq * 0.022));
    // At rest on whole pixels (and at the size the layers were made for) the big parts are plain copies.
    const T = env.snap && !sq && Math.abs(k * env.snap - this.ps) < 1e-6 ? ctx.getTransform() : null;
    const blit = (L) => {
      if (!T) { put(ctx, L); return; }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(L.c, Math.round(T.e + L.x * T.a), Math.round(T.f + L.y * T.d));
      ctx.setTransform(T.a, 0, 0, T.d, T.e, T.f);
    };
    blit(this.body);
    if (this.open > 0) {
      if (T && !this.atlas) this.atlas = this.caps.map((S) => capsuleAtlas(S));
      this.tumbler.draw(ctx, this.caps, T ? this.atlas : null, T);
      blit(kit.glass);
      this.drawLights(ctx, env, m);
      this.drawDial(ctx);
    } else {
      putRot(ctx, this.dialL, G.DIAL.x, G.DIAL.y, 0);
    }
    if (this.open < 1) this.drawShutter(ctx, env);
    if (dim > 0.01) { ctx.globalAlpha = dim; put(ctx, this.sil); ctx.globalAlpha = 1; }
    if (env.state === 'next' && this.open === 0) this.drawTag(ctx, env);
    if (this.lockDrop) putRot(ctx, kit.lock, this.lockDrop.x, -34 + this.lockDrop.y, this.lockDrop.rot);
    if (this.catIn > 0) this.drawCat(ctx, env, dim);
    ctx.restore();
  }

  // The dial, with a short trail behind the handle while it spins flat out.
  drawDial(ctx) {
    const D = G.DIAL;
    if (this.spin > 0.05) {
      ctx.globalAlpha = 0.2 * this.spin; putRot(ctx, this.dialL, D.x, D.y, this.dial - 0.5);
      ctx.globalAlpha = 0.38 * this.spin; putRot(ctx, this.dialL, D.x, D.y, this.dial - 0.25);
      ctx.globalAlpha = 1;
    }
    putRot(ctx, this.dialL, D.x, D.y, this.dial);
  }

  drawLights(ctx, env, m, lit = 1) {
    const { kit, t, game } = env;
    ctx.imageSmoothingEnabled = false; // tiny soft glows: no filtering needed
    // secret meter
    const frac = clamp(m.since / Math.max(1, game.pityAt(this.i)));
    const litN = Math.floor(frac * G.LAMPS + 1e-9); const part = frac * G.LAMPS - litN;
    const pink = kit.glow['#ff3d8b'];
    for (let k = 0; k < G.LAMPS; k++) {
      const on = k < litN ? 1 : k === litN ? part * (0.55 + 0.45 * Math.sin(t * 5)) : 0;
      if (on <= 0.02) continue;
      const x = lampX(k); const last = k === G.LAMPS - 1;
      ctx.globalAlpha = Math.min(1, on + 0.15) * lit;
      ctx.fillStyle = last ? '#ffe14d' : '#ff6aa8';
      ctx.beginPath(); ctx.arc(x, G.LAMP_Y, last ? 3.6 : 2.8, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = on * 0.8 * lit;
      ctx.drawImage(pink.c, x - 9, G.LAMP_Y - 9, 18, 18);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    // marquee bulbs: a slow alternate twinkle, a rainbow chase in FEVER
    const fever = env.fever > 0.5;
    const tick = Math.floor(t * (fever ? 14 : 1.7));
    for (let k = 0; k < G.BULBS; k++) {
      let color = WARM; let a = 1;
      if (fever) { color = RAINBOW[(k + tick) % RAINBOW.length]; a = (k + tick) % 3 === 0 ? 1 : 0.7; } else if ((k + tick) % 2) continue;
      const x = -70 + k * 14;
      ctx.fillStyle = fever ? light(color, 0.35) : color;
      ctx.globalAlpha = lit;
      ctx.beginPath(); ctx.arc(x, G.RAIL, 2.9, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * (fever ? 1 : 0.6) * lit;
      const L = kit.glow[color]; const r = fever ? 13 : 9;
      ctx.drawImage(L.c, x - r, G.RAIL - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.imageSmoothingEnabled = true;
  }

  drawShutter(ctx, env) {
    const { kit } = env;
    const top = -264; const full = 240; // slat sheet height
    const e = outCubic(this.open);
    const vis = full * (1 - e);
    if (vis > 0.5) {
      const S = kit.slats; const ps = S.c.width / S.w;
      ctx.drawImage(S.c, 0, (S.h - vis) * ps, S.c.width, vis * ps, S.x, top, S.w, vis);
    }
    put(ctx, kit.bar, 0, top + vis + 20);
    if (this.open === 0) put(ctx, kit.lock, 0, -34);
    if (this.flash > 0.02 && this.opening) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, this.flash) * 0.5;
      ctx.fillStyle = '#ffffff'; rr(ctx, -84, -270, 168, 262, 12); ctx.fill();
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
  }

  // The price tag of the next machine, hanging from the padlock.
  drawTag(ctx, env) {
    const { t, game } = env;
    const text = `¥${fmt(game.machineCost(this.i))}`;
    const sway = Math.sin(t * 1.6 + this.i) * 0.06;
    const pulse = env.afford ? 1 + 0.06 * Math.sin(t * 6.4) : 1;
    ctx.save();
    ctx.translate(0, -136); ctx.rotate(-0.07 + sway); ctx.scale(pulse, pulse);
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, -44); ink(ctx, 2);
    ctx.beginPath();
    ctx.moveTo(-66, -30); ctx.lineTo(66, -30); ctx.lineTo(66, 22); ctx.lineTo(-66, 22); ctx.closePath();
    rr(ctx, -66, -30, 132, 54, 9);
    ctx.fillStyle = dark(env.afford ? '#ffe14d' : CREAM, 0.2); ctx.fill();
    ctx.save(); ctx.clip(); rr(ctx, -70, -34, 132, 54, 9); ctx.fillStyle = env.afford ? '#ffe14d' : CREAM; ctx.fill(); ctx.restore();
    rr(ctx, -66, -30, 132, 54, 9); ink(ctx, 3.5);
    ctx.beginPath(); ctx.arc(0, -22, 3, 0, TAU); ctx.fillStyle = INK; ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fitFont(ctx, text, 27, 116, true);
    ctx.fillStyle = INK; ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  // The lucky cat on the roof. It beckons the way the real ones do: the raised paw folds down from the wrist
  // toward you and comes back up, while the forearm dips a little. No sideways wave.
  drawCat(ctx, env, dim) {
    const L = env.kit.catOf(this.i);
    const pop = this.catIn < 1 ? outBack(this.catIn, 2.6) : 1;
    const s = G.CAT_S * pop;
    // 0 = paw up, 1 = folded all the way down: a quick fold, a slower return
    const p = this.stroke;
    const fold = p >= 1 ? 0 : p < 0.4 ? smooth(p / 0.4) : 1 - smooth((p - 0.4) / 0.6);
    const hot = clamp((this.rate - 3) / 12); // a very fast cat: the body bounces and the paw leaves a trail
    const bob = Math.sin(this.phase * 2) * 0.6 + fold * (1 + hot);
    ctx.save();
    ctx.translate(0, G.RAIL - 4.5); ctx.scale(s, s * (1 - bob * 0.014));
    const shade = (sil) => { if (dim > 0.01) { ctx.globalAlpha = dim; put(ctx, sil); ctx.globalAlpha = 1; } };
    // forearm: behind the body, leaning toward you as the paw folds (seen from the front it gets shorter)
    const lean = 1 - 0.16 * fold;
    const ax = G.WRIST.x - G.SHOULDER.x; const ay = G.WRIST.y - G.SHOULDER.y;
    ctx.save(); ctx.translate(G.SHOULDER.x, G.SHOULDER.y); ctx.scale(1, lean); ctx.rotate(Math.atan2(ax, -ay));
    put(ctx, L.arm); shade(L.armSil);
    ctx.restore();
    put(ctx, L.cat); shade(L.catSil);
    // the paw, hinged at the wrist: up it shows its back, past level it shows its pads
    const wx = G.SHOULDER.x + ax; const wy = G.SHOULDER.y + ay * lean;
    const paw = (f, alpha) => {
      const c = Math.cos(f * G.FOLD); const up = c >= 0; const h = Math.max(0.26, Math.abs(c));
      ctx.save(); ctx.translate(wx, wy); ctx.scale(1, h); ctx.globalAlpha = alpha;
      put(ctx, up ? L.paw : L.palm);
      if (alpha === 1 && dim > 0.01) { ctx.globalAlpha = dim; put(ctx, up ? L.pawSil : L.palmSil); }
      ctx.restore();
    };
    if (hot > 0.05 && p < 1) { // where the paw just was
      const back = (q) => { const u = clamp(p - q); return u < 0.4 ? smooth(u / 0.4) : 1 - smooth((u - 0.4) / 0.6); };
      paw(back(0.16), 0.2 * hot * (1 - dim)); paw(back(0.08), 0.36 * hot * (1 - dim));
    }
    paw(fold, 1);
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
