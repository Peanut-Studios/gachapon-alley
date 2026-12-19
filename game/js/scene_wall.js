// The alley's back wall: one building front per gap between machines ("bay"), with pipes, air conditioners,
// windows, a vending machine, shop doors, neon signs, paper lanterns and power lines.
// Bay b covers world x from b*SP to (b+1)*SP; machine b stands on its left edge, so the middle of a bay is
// the gap you see between two machines. Bays are baked lazily; neon and lanterns are drawn live on top.
import {
  INK, TAU, makeLayer, put, putRot, glowLayer, rr, ink, celBox, star, rng, mix, rgba, dark, light,
  font, fitFont, verticalText,
} from './scene_util.js';
import { GROUND, NEON } from './scene_backdrop.js';

const PINK = 0; const CYAN = 1; const YELLOW = 2;
const WALLS = {
  brick: { base: '#48235f', lo: '#3a1b52', hi: '#5b3273', line: '#2b1244', cap: '#6d4a92' },
  tile: { base: '#2b3478', lo: '#232b66', hi: '#3a4796', line: '#1b2152', cap: '#5560b0' },
  concrete: { base: '#423b7c', lo: '#37316b', hi: '#4f488e', line: '#2b2558', cap: '#6a62a8' },
  metal: { base: '#35326f', lo: '#2a275c', hi: '#434084', line: '#201d4c', cap: '#5d59a0' },
};
const BOARD = '#150b36'; const GHOST = '#34246c';

// ---------- building fronts ----------
function facade(g, x0, x1, top, style, seed) {
  const C = WALLS[style]; const R = rng(seed); const w = x1 - x0; const h = GROUND - top;
  g.save(); g.beginPath(); g.rect(x0, top, w, h); g.clip();
  g.fillStyle = C.base; g.fillRect(x0, top, w, h);
  if (style === 'brick') {
    for (let y = top, row = 0; y < GROUND; y += 8, row++) {
      for (let x = x0 - (row % 2 ? 9 : 0); x < x1; x += 18) {
        const q = R();
        if (q < 0.16) { g.fillStyle = C.hi; g.fillRect(x, y, 18, 8); } else if (q < 0.3) { g.fillStyle = C.lo; g.fillRect(x, y, 18, 8); }
        g.fillStyle = C.line; g.fillRect(x, y, 1.1, 8);
      }
      g.fillStyle = C.line; g.fillRect(x0, y, w, 1.1);
    }
  } else if (style === 'tile') {
    for (let y = top; y < GROUND; y += 11) {
      for (let x = x0; x < x1; x += 11) { const q = R(); if (q < 0.12) { g.fillStyle = C.hi; g.fillRect(x, y, 11, 11); } else if (q < 0.2) { g.fillStyle = C.lo; g.fillRect(x, y, 11, 11); } }
      g.fillStyle = C.line; g.fillRect(x0, y, w, 1.2);
    }
    g.fillStyle = C.line; for (let x = x0; x < x1; x += 11) g.fillRect(x, top, 1.2, h);
  } else if (style === 'concrete') {
    for (let k = 0; k < 9; k++) { const x = R.range(x0, x1); const len = R.range(40, 150); const gr = g.createLinearGradient(0, top, 0, top + len); gr.addColorStop(0, rgba(C.line, 0.5)); gr.addColorStop(1, rgba(C.line, 0)); g.fillStyle = gr; g.fillRect(x, top, R.range(3, 9), len); }
    g.fillStyle = C.line;
    for (let y = top + 44; y < GROUND; y += 52) g.fillRect(x0, y, w, 1.4);
    for (let y = top - 8, row = 0; y < GROUND; y += 52, row++) for (let x = x0 + (row % 2 ? 40 : 4); x < x1; x += 78) { g.fillRect(x, y, 1.4, 52); g.beginPath(); g.arc(x + 7, y + 8, 1.5, 0, TAU); g.arc(x - 6, y + 8, 1.5, 0, TAU); g.fill(); }
  } else {
    for (let x = x0; x < x1; x += 9) { g.fillStyle = C.hi; g.fillRect(x, top, 2.2, h); g.fillStyle = C.lo; g.fillRect(x + 5, top, 2.6, h); }
    g.fillStyle = C.line; for (let y = top + 60; y < GROUND; y += 74) g.fillRect(x0, y, w, 1.6);
  }
  // night falls from above; the street lights the foot of the wall
  const sh = g.createLinearGradient(0, top, 0, GROUND);
  sh.addColorStop(0, 'rgba(9,4,30,.5)'); sh.addColorStop(0.45, 'rgba(9,4,30,.1)'); sh.addColorStop(1, 'rgba(255,90,170,.1)');
  g.fillStyle = sh; g.fillRect(x0, top, w, h);
  g.fillStyle = rgba(C.line, 0.72); g.fillRect(x0, GROUND - 30, w, 30);
  g.fillStyle = rgba(C.cap, 0.7); g.fillRect(x0, GROUND - 31.5, w, 2);
  g.restore();
  g.beginPath(); g.moveTo(x0, GROUND); g.lineTo(x0, top); g.lineTo(x1, top); g.lineTo(x1, GROUND); ink(g, 2.6);
  celBox(g, x0 - 3, top - 6, w + 6, 9, 2, C.cap, { d: 1.5, line: 2.4 });
}
function spill(g, x, y, r, color, a = 0.34) {
  const gr = g.createRadialGradient(x, y, r * 0.05, x, y, r);
  gr.addColorStop(0, rgba(color, a)); gr.addColorStop(0.45, rgba(color, a * 0.4)); gr.addColorStop(1, rgba(color, 0));
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}

// ---------- props ----------
function pipe(g, x, y0, y1, c = '#6c64ae') {
  g.fillStyle = dark(c, 0.3); g.fillRect(x - 3.2, y0, 6.4, y1 - y0);
  g.fillStyle = c; g.fillRect(x - 3.2, y0, 4.2, y1 - y0);
  g.fillStyle = light(c, 0.3); g.fillRect(x - 2.2, y0, 1.3, y1 - y0);
  g.beginPath(); g.rect(x - 3.2, y0, 6.4, y1 - y0); ink(g, 1.8);
  for (let y = y0 + 22; y < y1 - 8; y += 64) celBox(g, x - 5.5, y, 11, 5, 1.5, dark(c, 0.2), { d: 1, line: 1.6 });
}
function ac(g, x, y) {
  g.beginPath(); g.moveTo(x - 17, y + 16); g.lineTo(x - 17, y + 27); g.lineTo(x - 5, y + 16); g.moveTo(x + 17, y + 16); g.lineTo(x + 17, y + 27); g.lineTo(x + 5, y + 16); ink(g, 2.2);
  celBox(g, x - 24, y - 16, 48, 32, 4, '#a7a2d6', { d: 2.5, line: 2.6 });
  g.beginPath(); g.arc(x - 8, y, 11.5, 0, TAU); g.fillStyle = '#241c52'; g.fill(); ink(g, 2);
  g.strokeStyle = '#6d66ae'; g.lineWidth = 1.3;
  for (const r of [3.5, 7.5]) { g.beginPath(); g.arc(x - 8, y, r, 0, TAU); g.stroke(); }
  g.beginPath(); g.moveTo(x - 19, y); g.lineTo(x + 3, y); g.moveTo(x - 8, y - 11); g.lineTo(x - 8, y + 11); g.stroke();
  g.fillStyle = '#5f58a0'; for (let k = 0; k < 4; k++) g.fillRect(x + 9, y - 10 + k * 5.5, 10, 2);
  g.beginPath(); g.moveTo(x + 20, y + 16); g.quadraticCurveTo(x + 24, y + 40, x + 19, y + 58); ink(g, 1.6, '#6c64ae');
}
function meter(g, x, y) {
  g.fillStyle = '#6c64ae'; g.fillRect(x - 1.2, y + 12, 2.4, GROUND - y - 42);
  celBox(g, x - 11, y - 14, 22, 28, 3, '#8f89c4', { d: 2, line: 2.2 });
  g.beginPath(); g.arc(x, y - 3, 6, 0, TAU); g.fillStyle = '#e6e2ff'; g.fill(); ink(g, 1.6);
  g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 3, y - 6); ink(g, 1.3, '#ff3d8b');
  g.fillStyle = '#241c52'; g.fillRect(x - 6, y + 6, 12, 3.5);
}
function win(g, x, y, w, h, c, extra) {
  spill(g, x, y, Math.max(w, h) * 1.5, c, 0.3);
  celBox(g, x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 3, '#2a1b55', { d: 2, line: 2.4 });
  const gr = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  gr.addColorStop(0, light(c, 0.45)); gr.addColorStop(1, c);
  g.fillStyle = gr; g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = INK;
  if (extra === 'cat') {
    const bx = x + w * 0.16; const by = y + h / 2;
    g.beginPath(); g.ellipse(bx, by - 6, 7.5, 8, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(bx - 1, by - 16, 5.6, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(bx - 6.4, by - 17); g.lineTo(bx - 5.4, by - 24.5); g.lineTo(bx - 1.4, by - 20.5); g.moveTo(bx + 4.4, by - 17); g.lineTo(bx + 3.6, by - 24.5); g.lineTo(bx - 0.4, by - 20.5); g.fill();
    g.beginPath(); g.moveTo(bx + 6, by - 2); g.quadraticCurveTo(bx + 15, by - 3, bx + 12, by - 12); ink(g, 2.4);
  } else if (extra === 'plant') {
    const bx = x - w * 0.2; const by = y + h / 2;
    g.fillRect(bx - 4.5, by - 7, 9, 7);
    for (const a of [-0.9, -0.3, 0.3, 0.9]) { g.beginPath(); g.ellipse(bx + Math.sin(a) * 7, by - 9 - Math.cos(a) * 8, 2.4, 6.5, a, 0, TAU); g.fill(); }
  }
  g.fillRect(x - 1, y - h / 2, 2, h); g.fillRect(x - w / 2, y - 1, w, 2);
  g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); ink(g, 2);
  celBox(g, x - w / 2 - 6, y + h / 2 + 3, w + 12, 4.5, 1.5, '#5d59a0', { d: 1, line: 1.8 });
}
function poster(g, x, y, w, h, c, kind, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = dark(c, 0.3); g.fillRect(-w / 2 + 1.5, -h / 2 + 1.5, w, h);
  g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = mix(c, INK, 0.72);
  if (kind === 0) { g.beginPath(); g.arc(0, -h * 0.1, w * 0.28, 0, TAU); g.fill(); g.fillRect(-w * 0.32, h * 0.26, w * 0.64, 2.4); g.fillRect(-w * 0.22, h * 0.36, w * 0.44, 2); }
  else if (kind === 1) { star(g, 0, -h * 0.08, w * 0.32, 5, 0.5); g.fill(); g.fillRect(-w * 0.32, h * 0.3, w * 0.64, 2.4); }
  else { for (let k = 0; k < 4; k++) g.fillRect(-w * 0.34, -h * 0.34 + k * h * 0.2, w * (k % 2 ? 0.5 : 0.68), h * 0.1); }
  g.beginPath(); g.rect(-w / 2, -h / 2, w, h); ink(g, 1.8);
  g.restore();
}
function vending(g, x, body = '#ff4b6e') {
  const y = GROUND - 100;
  spill(g, x, y + 30, 105, '#9ff2ff', 0.36);
  celBox(g, x - 27, y, 54, 100, 5, body, { d: 3, line: 3 });
  g.fillStyle = '#eaffff'; g.fillRect(x - 21, y + 7, 42, 46);
  const cols = ['#ff3d8b', '#ffe14d', '#2de2e6', '#9dff5a', '#ff9a3d', '#9b5cff'];
  for (let r = 0; r < 3; r++) {
    g.fillStyle = '#b7dbe8'; g.fillRect(x - 21, y + 19.5 + r * 15, 42, 2.4);
    for (let c = 0; c < 6; c++) { g.fillStyle = cols[(c + r * 2) % 6]; rr(g, x - 19 + c * 6.6, y + 9.5 + r * 15, 4.6, 10, 1.6); g.fill(); }
  }
  g.beginPath(); g.rect(x - 21, y + 7, 42, 46); ink(g, 2.2);
  g.fillStyle = INK; g.fillRect(x - 21, y + 58, 42, 6);
  for (let c = 0; c < 6; c++) { g.fillStyle = c % 3 ? '#9dff5a' : '#ff9a3d'; g.fillRect(x - 19 + c * 6.6, y + 59.6, 4, 2.8); }
  celBox(g, x + 8, y + 68, 12, 9, 2, '#dfe3f5', { d: 1, line: 1.6 }); g.fillStyle = INK; g.fillRect(x + 13, y + 70, 2, 5);
  rr(g, x - 20, y + 81, 40, 12, 3); g.fillStyle = '#1b1033'; g.fill(); ink(g, 2);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x - 24, y + 4, 2.4, 60);
}
function doorway(g, x, w, h, cloth) {
  const y = GROUND - h;
  spill(g, x, GROUND - h * 0.45, h * 1.15, '#ffb45a', 0.3);
  celBox(g, x - w / 2 - 7, y - 7, w + 14, h + 7, 3, '#3a1f45', { d: 2.5, line: 3 });
  const gr = g.createLinearGradient(0, y, 0, GROUND);
  gr.addColorStop(0, '#ffe7a0'); gr.addColorStop(0.6, '#ffb45a'); gr.addColorStop(1, '#f0764a');
  g.fillStyle = gr; g.fillRect(x - w / 2, y, w, h);
  // inside: a counter, stools, a hanging lamp
  g.fillStyle = '#8a3a3a'; g.fillRect(x - w / 2, GROUND - 46, w, 6);
  g.fillStyle = '#5a2440';
  for (const dx of [-w * 0.26, w * 0.02, w * 0.3]) { rr(g, x + dx - 7, GROUND - 28, 14, 5, 2); g.fill(); g.fillRect(x + dx - 1.2, GROUND - 24, 2.4, 24); }
  g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(x + w * 0.22, y + h * 0.42, 5, 0, TAU); g.fill();
  g.beginPath(); g.rect(x - w / 2, y, w, h); ink(g, 2.4);
  // noren curtain
  const n = 4; const pw = (w + 6) / n; const top = y - 1; const len = h * 0.36;
  g.fillStyle = '#2a1438'; g.fillRect(x - w / 2 - 10, top - 3.5, w + 20, 4.5);
  for (let k = 0; k < n; k++) {
    const px = x - w / 2 - 3 + k * pw;
    g.beginPath(); g.moveTo(px + 0.8, top); g.lineTo(px + pw - 0.8, top); g.lineTo(px + pw - 0.8, top + len - (k % 2 ? 2 : 0)); g.quadraticCurveTo(px + pw / 2, top + len + 3, px + 0.8, top + len - (k % 2 ? 0 : 2)); g.closePath();
    g.fillStyle = cloth; g.fill(); ink(g, 2);
    g.beginPath(); g.arc(px + pw / 2, top + len * 0.52, pw * 0.24, 0, TAU); g.fillStyle = '#fff6e0'; g.fill();
  }
}
function crates(g, x) {
  const one = (cx, cy, c) => {
    celBox(g, cx - 15, cy - 20, 30, 20, 2.5, c, { d: 2, line: 2.4 });
    g.fillStyle = mix(c, INK, 0.6);
    for (let k = 0; k < 4; k++) g.fillRect(cx - 11.5 + k * 6.4, cy - 15, 3.6, 5);
    g.fillRect(cx - 11.5, cy - 7, 23, 2);
  };
  one(x, GROUND, '#ffc93a'); one(x + 31, GROUND, '#3d7bff'); one(x + 13, GROUND - 20, '#ff5a5a');
  for (let k = 0; k < 3; k++) { g.fillStyle = '#7de0a0'; rr(g, x + 3 + k * 7, GROUND - 47, 4.4, 8, 1.5); g.fill(); ink(g, 1.4); }
}
function tank(g, x, y) {
  g.beginPath(); g.moveTo(x - 13, y); g.lineTo(x - 10, y - 14); g.moveTo(x + 13, y); g.lineTo(x + 10, y - 14); g.moveTo(x - 12, y - 4); g.lineTo(x + 12, y - 11); ink(g, 2.2);
  celBox(g, x - 18, y - 46, 36, 33, 6, '#5e58a4', { d: 2.5, line: 2.6 });
  g.fillStyle = 'rgba(27,16,51,.4)'; g.fillRect(x - 18, y - 34, 36, 1.6); g.fillRect(x - 18, y - 24, 36, 1.6);
  g.beginPath(); g.moveTo(x - 14, y - 46); g.lineTo(x, y - 54); g.lineTo(x + 14, y - 46); g.closePath(); g.fillStyle = '#6d67b4'; g.fill(); ink(g, 2.4);
}
function antenna(g, x, y) {
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 52); g.moveTo(x - 12, y - 44); g.lineTo(x + 12, y - 44); g.moveTo(x - 9, y - 36); g.lineTo(x + 9, y - 36); g.moveTo(x - 6, y - 28); g.lineTo(x + 6, y - 28); ink(g, 2);
}
function pole(g, x) {
  g.fillStyle = '#39336e'; g.fillRect(x - 5, -20, 10, GROUND + 20);
  g.fillStyle = '#4f4890'; g.fillRect(x - 5, -20, 6, GROUND + 20);
  g.fillStyle = '#6a62a8'; g.fillRect(x - 3.5, -20, 1.6, GROUND + 20);
  g.beginPath(); g.moveTo(x - 5, -20); g.lineTo(x - 5, GROUND); g.moveTo(x + 5, -20); g.lineTo(x + 5, GROUND); ink(g, 2.2);
  for (const [y, hw] of [[62, 34], [88, 26]]) {
    celBox(g, x - hw, y - 3, hw * 2, 6, 2, '#4f4890', { d: 1.2, line: 2 });
    for (const dx of [-hw + 4, 0, hw - 4]) { g.fillStyle = '#c9c4f0'; rr(g, x + dx - 2, y - 9, 4, 6, 1.5); g.fill(); ink(g, 1.4); }
  }
  celBox(g, x + 7, 108, 20, 32, 6, '#6d67b4', { d: 2, line: 2.4 });
  g.fillStyle = 'rgba(27,16,51,.4)'; g.fillRect(x + 7, 118, 20, 1.6); g.fillRect(x + 7, 129, 20, 1.6);
  g.fillStyle = '#ffe14d'; g.fillRect(x - 5, GROUND - 60, 10, 26); g.fillStyle = INK;
  for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x - 5, GROUND - 60 + k * 10); g.lineTo(x + 5, GROUND - 54 + k * 10); g.lineTo(x + 5, GROUND - 49 + k * 10); g.lineTo(x - 5, GROUND - 55 + k * 10); g.fill(); }
}
function awning(g, x0, x1, y, c1, c2) {
  const n = Math.round((x1 - x0) / 17); const w = (x1 - x0) / n;
  for (let k = 0; k < n; k++) {
    g.beginPath(); g.moveTo(x0 + k * w, y); g.lineTo(x0 + (k + 1) * w, y); g.lineTo(x0 + (k + 1) * w, y + 15); g.quadraticCurveTo(x0 + (k + 0.5) * w, y + 22, x0 + k * w, y + 15); g.closePath();
    g.fillStyle = k % 2 ? c1 : c2; g.fill(); ink(g, 2);
  }
  celBox(g, x0 - 3, y - 5, x1 - x0 + 6, 6, 2, '#2a1438', { d: 1, line: 2 });
}

// ---------- signs ----------
// kind 'v' (stacked characters), 'h' (one line), 'o' (round). x = middle, y = top, in bay units.
function textOf(g, s, paint) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (s.kind === 'v') { font(g, s.fs, true); verticalText(g, s.text, s.x, s.y + 16 + s.fs * 0.58, s.step, paint); }
  else { fitFont(g, s.text, s.fs, s.w - (s.kind === 'o' ? 14 : 22), true); paint(s.text, s.x, s.y + s.h / 2 + 1); }
}
function tube(g, s) {
  if (s.kind === 'o') { g.beginPath(); g.arc(s.x, s.y + s.h / 2, s.w / 2 - 5, 0, TAU); } else rr(g, s.x - s.w / 2 + 5, s.y + 5, s.w - 10, s.h - 10, 7);
}
function board(g, s, color) {
  if (s.legs) { // scaffold up from the roof
    for (const dx of [-s.w * 0.34, s.w * 0.34]) { g.beginPath(); g.moveTo(s.x + dx, s.y + s.h); g.lineTo(s.x + dx, s.legs); ink(g, 3.4); }
    g.beginPath();
    for (let y = s.y + s.h; y < s.legs - 8; y += 22) { g.moveTo(s.x - s.w * 0.34, y); g.lineTo(s.x + s.w * 0.34, Math.min(y + 22, s.legs)); g.moveTo(s.x + s.w * 0.34, y); g.lineTo(s.x - s.w * 0.34, Math.min(y + 22, s.legs)); }
    ink(g, 1.6);
  }
  if (s.kind === 'v') for (const y of [s.y + 14, s.y + s.h - 14]) celBox(g, s.x - s.w / 2 - 9, y - 3, s.w + 18, 6, 2, '#5d59a0', { d: 1, line: 2 });
  spill(g, s.x, s.y + s.h / 2, Math.max(s.w, s.h) * 1.05, color, 0.3);
  if (s.kind === 'o') {
    g.beginPath(); g.arc(s.x + 2, s.y + s.h / 2 + 2, s.w / 2, 0, TAU); g.fillStyle = '#0b0524'; g.fill();
    g.beginPath(); g.arc(s.x, s.y + s.h / 2, s.w / 2, 0, TAU); g.fillStyle = BOARD; g.fill(); ink(g, 3);
  } else {
    celBox(g, s.x - s.w / 2, s.y, s.w, s.h, 9, BOARD, { rim: '#0b0524', d: 3, line: 3 });
    if (s.kind === 'v') { // colored end caps
      g.save(); rr(g, s.x - s.w / 2, s.y, s.w, s.h, 9); g.clip();
      g.fillStyle = dark(color, 0.35); g.fillRect(s.x - s.w / 2, s.y, s.w, 9); g.fillRect(s.x - s.w / 2, s.y + s.h - 9, s.w, 9);
      g.restore(); rr(g, s.x - s.w / 2, s.y, s.w, s.h, 9); ink(g, 3);
    }
  }
  tube(g, s); g.lineWidth = 2.2; g.strokeStyle = GHOST; g.stroke();
  g.fillStyle = GHOST; textOf(g, s, (ch, x, y) => g.fillText(ch, x, y));
}
function neonLayer(s, color, color2, ps) {
  const pad = 22; const q = Math.min(ps, 2);
  return makeLayer(s.x - s.w / 2 - pad, s.y - pad, s.w + pad * 2, s.h + pad * 2, q, (g) => {
    const hot = light(color, 0.74);
    g.shadowColor = color2; g.shadowBlur = 11 * q;
    tube(g, s); g.lineWidth = 2.6; g.strokeStyle = color2; g.stroke();
    g.shadowColor = color; g.fillStyle = color;
    for (let k = 0; k < 2; k++) textOf(g, s, (ch, x, y) => g.fillText(ch, x, y));
    g.shadowColor = color2; g.shadowBlur = 3 * q;
    tube(g, s); g.lineWidth = 1.2; g.strokeStyle = light(color2, 0.74); g.stroke();
    g.shadowBlur = 0; g.fillStyle = hot;
    textOf(g, s, (ch, x, y) => { g.lineWidth = 1.2; g.strokeStyle = color; g.strokeText(ch, x, y); g.fillText(ch, x, y); });
  });
}
const vsign = (text, x, y, color, o = {}) => ({ kind: 'v', text, x, y, w: 46, h: [...text].length * 38 + 24, fs: 30, step: 38, color, ...o });
const hsign = (text, x, y, w, h, fs, color, o = {}) => ({ kind: 'h', text, x, y, w, h, fs, color, ...o });

// ---------- the bays ----------
// Each returns { top, draw(g), signs, strings, lights }. cx = middle of the gap.
function bays(SP) {
  const cx = SP / 2; const B = {};
  const tall = (style, seed) => ({ top: -14, style, seed });
  B[-1] = {
    top: 166, style: 'concrete', seed: 11,
    draw(g) {
      const dx = cx - 28;
      tank(g, cx + 84, 160); antenna(g, cx - 96, 160); ac(g, cx - 40, 145);
      pole(g, 34);
      awning(g, dx - 62, dx + 62, 236, '#ff4b6e', '#fff6e0');
      doorway(g, dx, 84, 118, '#2b3aa8');
      vending(g, cx + 62, '#ff4b6e');
      poster(g, cx + 108, 300, 26, 36, '#9dff5a', 0, 0.06); poster(g, cx + 110, 345, 24, 30, '#ff8fb3', 2, -0.04);
      meter(g, cx - 104, 300);
    },
    signs: [hsign('いらっしゃいませ', cx - 28, 184, 178, 40, 20, YELLOW)],
    strings: [{ x0: cx - 118, x1: cx - 76, y: 252, sag: 2, at: [0.5], big: 1 }],
    lights: [{ x: cx - 28, w: 110, color: '#ffb45a', a: 0.5 }, { x: cx + 62, w: 70, color: '#9ff2ff', a: 0.42 }],
  };
  B[0] = { top: 150, style: 'brick', seed: 21, draw(g) { tank(g, cx - 96, 144); antenna(g, cx + 104, 144); pipe(g, cx + 47, 150, GROUND - 30); poster(g, cx - 34, 326, 28, 38, '#2de2e6', 1, 0.05); }, signs: [vsign('ガチャ', cx - 4, 158, PINK)], strings: [] };
  B[1] = {
    top: 196, style: 'concrete', seed: 31,
    draw(g) { ac(g, cx - 22, 300); meter(g, cx + 36, 300); antenna(g, cx + 104, 190); },
    signs: [hsign('GACHA', cx, 70, 150, 46, 30, YELLOW, { legs: 190, bulbs: 1, color2: PINK })],
    strings: [{ x0: cx - 66, x1: cx + 66, y: 212, sag: 12, at: [0.2, 0.5, 0.8] }],
  };
  B[2] = { top: 112, style: 'tile', seed: 41, draw(g) { tank(g, cx - 92, 106); antenna(g, cx + 96, 106); pipe(g, cx + 46, 112, GROUND - 30, '#5aa0c8'); poster(g, cx + 22, 336, 26, 34, '#ffe14d', 2, -0.06); }, signs: [vsign('カプセル', cx - 10, 128, CYAN)], strings: [] };
  B[3] = {
    top: 204, style: 'metal', seed: 51,
    draw(g) { tank(g, cx + 70, 198); pole(g, cx - 52); crates(g, cx + 2); },
    signs: [{ kind: 'o', text: '100円', x: cx + 14, y: 106, w: 62, h: 62, fs: 19, color: YELLOW, legs: 198 }],
    strings: [{ x0: cx - 48, x1: cx + 66, y: 224, sag: 11, at: [0.3, 0.62, 0.9] }],
  };
  B[4] = { top: 140, style: 'brick', seed: 61, draw(g) { tank(g, cx + 92, 134); antenna(g, cx - 100, 134); ac(g, cx - 28, 330); pipe(g, cx - 49, 140, GROUND - 30); poster(g, cx + 38, 200, 26, 34, '#ff8fb3', 0, 0.04); }, signs: [vsign('ゲーム', cx + 2, 156, YELLOW)], strings: [] };
  B[5] = {
    top: 188, style: 'concrete', seed: 71,
    draw(g) { win(g, cx + 6, 300, 44, 40, '#ff9ac8', 'cat'); antenna(g, cx - 100, 182); tank(g, cx + 100, 182); },
    signs: [hsign('OPEN', cx, 74, 118, 44, 28, CYAN, { legs: 182, bulbs: 1 })],
    strings: [{ x0: cx - 66, x1: cx + 66, y: 206, sag: 12, at: [0.2, 0.5, 0.8] }],
  };
  B[6] = { top: 126, style: 'tile', seed: 81, draw(g) { ac(g, cx + 96, 99); antenna(g, cx - 96, 120); pipe(g, cx + 48, 126, GROUND - 30, '#5aa0c8'); meter(g, cx - 40, 336); }, signs: [vsign('大当たり', cx, 140, PINK, { color2: YELLOW })], strings: [] };
  B[7] = {
    top: 170, style: 'metal', seed: 91,
    draw(g) {
      const dx = cx + 40;
      pole(g, SP - 36); ac(g, cx - 96, 150);
      awning(g, dx - 60, dx + 60, 238, '#2de2e6', '#fff6e0');
      doorway(g, dx, 80, 116, '#c8324a');
      vending(g, cx - 52, '#3d7bff'); crates(g, cx - 122);
    },
    signs: [hsign('いらっしゃいませ', cx + 40, 186, 178, 40, 20, CYAN), hsign('ガチャ', cx - 40, 78, 104, 46, 30, PINK, { legs: 164, bulbs: 1 })],
    strings: [],
    lights: [{ x: cx + 40, w: 110, color: '#ffb45a', a: 0.5 }, { x: cx - 52, w: 70, color: '#9ff2ff', a: 0.42 }],
  };
  // past both ends of the row: tall blocks that close the street off
  for (const b of [-5, -4, -3, -2, 8, 9, 10, 11]) {
    const odd = ((b % 2) + 2) % 2;
    B[b] = {
      ...tall(odd ? 'tile' : 'brick', 100 + b * 7),
      draw(g) { pipe(g, cx + (odd ? 50 : -50), -14, GROUND - 30); win(g, cx - 10, odd ? 120 : 150, 34, 40, odd ? '#ffd98a' : '#8fe9ff', odd ? 'cat' : 'plant'); win(g, cx + 70, 250, 34, 40, '#ff9ac8'); poster(g, cx - 40, 300, 30, 40, odd ? '#2de2e6' : '#ffe14d', odd, -0.05); },
      signs: [], strings: [],
    };
  }
  return B;
}
const FIRST = -5; const LAST = 11;

function lanternLayer(ps, s) {
  return makeLayer(-17 * s, -4, 34 * s, 50 * s, ps, (g) => {
    g.scale(s, s);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 6); ink(g, 1.6);
    g.beginPath(); g.moveTo(0, 36); g.lineTo(0, 43); ink(g, 2.6, '#ffd23a');
    g.beginPath(); g.ellipse(0, 21, 12.5, 15, 0, 0, TAU); g.fillStyle = '#c81d3a'; g.fill();
    g.save(); g.clip();
    g.beginPath(); g.ellipse(-2, 19, 11, 14, 0, 0, TAU); g.fillStyle = '#ff3b4e'; g.fill();
    g.beginPath(); g.ellipse(-1, 20, 6.5, 10, 0, 0, TAU); g.fillStyle = '#ff7a4a'; g.fill();
    g.beginPath(); g.ellipse(-1, 21, 3, 6, 0, 0, TAU); g.fillStyle = '#ffd98a'; g.fill();
    g.strokeStyle = 'rgba(120,10,40,.55)'; g.lineWidth = 1;
    for (const y of [12, 17, 22, 27, 31]) { g.beginPath(); g.moveTo(-13, y); g.quadraticCurveTo(0, y + 2.2, 13, y); g.stroke(); }
    g.restore();
    g.beginPath(); g.ellipse(0, 21, 12.5, 15, 0, 0, TAU); ink(g, 2.2);
    for (const y of [4.5, 33.5]) { rr(g, -6.5, y, 13, 4.5, 1.5); g.fillStyle = INK; g.fill(); }
  });
}

export class Wall {
  constructor() { this.ps = 0; this.SP = 0; }

  build(ps, SP) {
    this.ps = Math.min(ps, 2.5); this.SP = SP;
    this.spec = bays(SP); this.layers = {}; this.neon = new Map();
    this.lantern = [lanternLayer(this.ps, 1), lanternLayer(this.ps, 1.35)];
    this.lglow = glowLayer('#ff5a3a', 30, 1.5);
    this.poles = [-SP + 34, 3 * SP + SP / 2 - 52, 8 * SP - 36];
  }

  layer(b) {
    if (this.layers[b]) return this.layers[b];
    const s = this.spec[b]; const SP = this.SP;
    const y0 = Math.max(-16, Math.min(s.top, ...s.signs.map((q) => q.y)) - 64);
    const L = makeLayer(-8, y0, SP + 16, GROUND - y0 + 1, this.ps, (g) => {
      facade(g, 0, SP, s.top, s.style, s.seed);
      for (const q of s.signs) board(g, q, NEON[q.color]);
      s.draw(g);
    });
    this.layers[b] = L;
    return L;
  }
  neonOf(b, k, s, ci) {
    const key = `${b}|${k}|${ci}`;
    let L = this.neon.get(key);
    if (!L) { L = neonLayer(s, NEON[ci], NEON[s.color2 === undefined ? ci : (ci + s.color2 - s.color + 3) % 3], this.ps); this.neon.set(key, L); }
    return L;
  }

  range(view) { return [Math.max(FIRST, Math.floor(view.x / this.SP)), Math.min(LAST, Math.floor((view.x + view.W) / this.SP))]; }
  // The two "broken" signs blink now and then, so they are drawn live.
  flickers(b) { return b === 2 || b === 6; }
  topOf(b) { return this.spec[b] ? this.spec[b].top : -14; }

  // Everything that holds still (the scene caches it): fronts, power lines, lit signs, lantern strings.
  // view: { x: world x of the left edge, W }. ctx is in world units. hot = FEVER (signs are then drawn live).
  // Fills `lights` (screen x) for the reflections on the wet street.
  drawStatic(ctx, view, hot, lights) {
    const SP = this.SP; const [b0, b1] = this.range(view);
    for (let b = b0; b <= b1; b++) put(ctx, this.layer(b), b * SP, 0);
    // power lines between the poles, and off both ends
    ctx.strokeStyle = '#0d0726'; ctx.lineWidth = 1.3;
    const xs = [this.poles[0] - 900, ...this.poles, this.poles[2] + 900];
    ctx.beginPath();
    for (let k = 0; k < xs.length - 1; k++) {
      if (xs[k + 1] < view.x || xs[k] > view.x + view.W) continue;
      for (const [y, dx, sag] of [[56, -30, 44], [56, 30, 52], [82, -22, 38], [82, 22, 46]]) {
        ctx.moveTo(xs[k] + dx, y); ctx.quadraticCurveTo((xs[k] + xs[k + 1]) / 2 + dx, y + sag * 2, xs[k + 1] + dx, y);
      }
    }
    ctx.stroke();
    for (let b = b0; b <= b1; b++) {
      const s = this.spec[b]; const ox = b * SP;
      s.signs.forEach((q, k) => {
        if (!hot && !this.flickers(b)) put(ctx, this.neonOf(b, k, q, q.color), ox, 0);
        lights.push({ x: ox + q.x - view.x, w: Math.min(q.w * 1.15, 110), color: NEON[q.color], a: q.kind === 'v' ? 0.6 : 0.4 });
      });
      for (const l of s.lights || []) lights.push({ x: ox + l.x - view.x, w: l.w, color: l.color, a: l.a });
      for (const st of s.strings) {
        const { x0, x1, y, sag } = st;
        ctx.strokeStyle = '#0d0726'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(ox + x0, y); ctx.quadraticCurveTo(ox + (x0 + x1) / 2, y + sag * 2, ox + x1, y); ctx.stroke();
        const G = this.lglow.c; const gs = st.big ? 44 : 34;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5;
        for (const u of st.at) {
          const x = ox + x0 + (x1 - x0) * u; const yy = y + sag * 4 * u * (1 - u);
          ctx.drawImage(G, x - gs, yy + 22 - gs, gs * 2, gs * 2);
          lights.push({ x: x - view.x, w: 34, color: '#ff5a3a', a: 0.3, h: 70 });
        }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
    }
  }

  // What moves: blinking and FEVER signs, chase bulbs, swaying lanterns.
  drawLive(ctx, view, t, fever) {
    const SP = this.SP; const [b0, b1] = this.range(view);
    const hot = fever > 0.5; const tick = Math.floor(t * 5);
    for (let b = b0; b <= b1; b++) {
      const s = this.spec[b]; const ox = b * SP;
      s.signs.forEach((q, k) => {
        if (hot) put(ctx, this.neonOf(b, k, q, (q.color + tick + b + 30) % 3), ox, 0);
        else if (this.flickers(b)) {
          const n = Math.sin(t * 13.7 + b * 5) + Math.sin(t * 7.3 + b * 2.1);
          ctx.globalAlpha = n > 1.62 ? 0.3 : 1;
          put(ctx, this.neonOf(b, k, q, q.color), ox, 0);
          ctx.globalAlpha = 1;
        }
        if (q.bulbs) this.bulbs(ctx, ox, q, t, hot);
      });
      for (const st of s.strings) {
        const L = this.lantern[st.big ? 1 : 0];
        for (const u of st.at) {
          const x = ox + st.x0 + (st.x1 - st.x0) * u; const yy = st.y + st.sag * 4 * u * (1 - u);
          putRot(ctx, L, x, yy, Math.sin(t * 1.5 + x * 0.05) * (0.09 + fever * 0.14) + Math.sin(t * 0.63 + x) * 0.04);
        }
      }
    }
  }

  // chase bulbs around a roof sign
  bulbs(ctx, ox, q, t, hot) {
    const n = Math.round(q.w / 12); const step = Math.floor(t * (hot ? 12 : 3));
    for (let k = 0; k <= n; k++) {
      for (const y of [q.y - 1, q.y + q.h + 1]) {
        const on = (k + step + (y > q.y ? 1 : 0)) % 3 === 0;
        ctx.fillStyle = on ? '#fff6c9' : '#5a4c9c';
        ctx.beginPath(); ctx.arc(ox + q.x - q.w / 2 + 6 + k * ((q.w - 12) / n), y, on ? 2.6 : 2, 0, TAU); ctx.fill();
      }
    }
  }
}
