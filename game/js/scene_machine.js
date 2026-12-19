// The capsule machine: cabinet art (cached), the tumbling window, crank dial, secret-meter lamps, marquee bulbs,
// the shutter of a locked machine and the lucky cat. Local units: origin at the feet, y up is negative.
import { SERIES, SECRET_SLOT, fmt } from './data.js';
import {
  INK, TAU, clamp, lerp, outBack, outCubic, makeLayer, put, putRot, glowLayer, rr, ink, celBox, star,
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
};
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

function drawCat(g) {
  const W = '#fffaf0'; const SH = '#ddd3ee';
  // tail
  g.beginPath(); g.moveTo(13, -5); g.quadraticCurveTo(27, -4, 25, -17); ink(g, 8.5); ink(g, 4.4, W);
  // body
  g.beginPath(); g.ellipse(0, -13, 17, 14, 0, 0, TAU); g.fillStyle = SH; g.fill();
  g.save(); g.clip(); g.beginPath(); g.ellipse(-2.5, -15, 17, 14, 0, 0, TAU); g.fillStyle = W; g.fill(); g.restore();
  g.beginPath(); g.ellipse(0, -13, 17, 14, 0, 0, TAU); ink(g, 2.8);
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 8.5, -2.5, 6.5, 4, 0, 0, TAU); g.fillStyle = W; g.fill(); ink(g, 2.4); }
  // koban coin and the resting paw
  g.save(); g.translate(-5, -10.5); g.rotate(-0.18);
  g.beginPath(); g.ellipse(0, 0, 6, 8.6, 0, 0, TAU); g.fillStyle = '#ffd23a'; g.fill(); ink(g, 2.2);
  g.beginPath(); g.moveTo(-2.4, -3); g.lineTo(2.4, -3); g.moveTo(-2.4, 0.5); g.lineTo(2.4, 0.5); g.moveTo(-2.4, 4); g.lineTo(2.4, 4); ink(g, 1.2, '#b0841a');
  g.restore();
  g.beginPath(); g.ellipse(-11.5, -15, 4.8, 4.2, 0, 0, TAU); g.fillStyle = W; g.fill(); ink(g, 2.2);
  // ears
  for (const sx of [-1, 1]) {
    g.beginPath(); g.moveTo(sx * 15, -40); g.lineTo(sx * 13.5, -55); g.lineTo(sx * 3.5, -46.5); g.closePath();
    g.fillStyle = sx > 0 ? '#ff9a3d' : W; g.fill(); ink(g, 2.8);
    g.beginPath(); g.moveTo(sx * 12.6, -43.5); g.lineTo(sx * 12, -50); g.lineTo(sx * 7.6, -46); g.closePath(); g.fillStyle = '#ff8fb3'; g.fill();
  }
  // head with calico patches
  g.beginPath(); g.ellipse(0, -34, 17, 14, 0, 0, TAU); g.fillStyle = SH; g.fill();
  g.save(); g.clip();
  g.beginPath(); g.ellipse(-2, -35.5, 17, 14, 0, 0, TAU); g.fillStyle = W; g.fill();
  g.beginPath(); g.arc(11, -46, 8, 0, TAU); g.fillStyle = '#ff9a3d'; g.fill();
  g.beginPath(); g.arc(-13, -45, 5.5, 0, TAU); g.fillStyle = '#4a3a78'; g.fill();
  g.restore();
  g.beginPath(); g.ellipse(0, -34, 17, 14, 0, 0, TAU); ink(g, 2.8);
  // face
  for (const sx of [-1, 1]) {
    g.beginPath(); g.arc(sx * 6.8, -33.5, 3.3, Math.PI * 1.08, Math.PI * 1.92); ink(g, 2.1);
    g.beginPath(); g.ellipse(sx * 11.5, -29.5, 3, 1.9, 0, 0, TAU); g.fillStyle = 'rgba(255,120,160,.75)'; g.fill();
    g.beginPath(); g.moveTo(sx * 13, -32); g.lineTo(sx * 20, -33.5); g.moveTo(sx * 13, -30); g.lineTo(sx * 20, -29.5); ink(g, 1.1);
  }
  g.beginPath(); g.moveTo(-1.6, -31.5); g.lineTo(1.6, -31.5); g.lineTo(0, -29.8); g.closePath(); g.fillStyle = '#ff5a7a'; g.fill();
  g.beginPath(); g.arc(-2, -29.6, 2, 0.1, Math.PI * 0.95); g.moveTo(4, -29.4); g.arc(2, -29.6, 2, 0.05, Math.PI * 0.9); ink(g, 1.4);
  // collar and bell
  g.beginPath(); g.moveTo(-12.5, -23.5); g.quadraticCurveTo(0, -18, 12.5, -23.5); ink(g, 7.4); ink(g, 4, '#ff3b4e');
  g.beginPath(); g.arc(0, -18.5, 4.6, 0, TAU); g.fillStyle = '#ffd23a'; g.fill(); ink(g, 2);
  g.beginPath(); g.moveTo(-2.5, -18); g.lineTo(2.5, -18); g.moveTo(0, -18); g.lineTo(0, -15); ink(g, 1.2);
}
function drawCatArm(g) {
  g.beginPath(); g.moveTo(0, 0); g.lineTo(2, -15); ink(g, 12.5); ink(g, 7.6, '#fffaf0');
  g.beginPath(); g.arc(2.4, -17.5, 6.2, 0, TAU); g.fillStyle = '#fffaf0'; g.fill(); ink(g, 2.4);
  g.beginPath(); g.moveTo(0.2, -22.5); g.lineTo(0.6, -19.5); g.moveTo(3.6, -23); g.lineTo(3.4, -20); ink(g, 1.2);
  g.beginPath(); g.ellipse(2.4, -15.5, 2.4, 1.9, 0, 0, TAU); g.fillStyle = '#ff8fb3'; g.fill();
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
    this.cat = makeLayer(-24, -58, 54, 62, ps, drawCat);
    this.arm = makeLayer(-9, -27, 20, 36, ps, drawCatArm);
    this.catSil = silhouette(this.cat, ps);
    this.glow = {};
    for (const c of [...RAINBOW, WARM, '#ffffff']) this.glow[c] = glowLayer(c, 16, ps);
    this.afford = glowLayer('#ffe14d', 100, ps);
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
    this.phase = i * 1.7; this.beat = 0; this.beatCd = 0;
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

  crank(manual, count = 1) {
    this.dialGoal += TAU;
    if (this.tumbler) this.tumbler.kick(manual ? 1 : 0.55);
    if (manual) this.bump = 1;
    else if (this.beatCd <= 0) { this.beat = 1; this.beatCd = 0.17; }
    this.flash = Math.max(this.flash, manual ? 1 : 0.4);
    void count;
  }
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
    // dial: a full turn per crank; when cranks pile up it just keeps spinning
    if (this.dialGoal - this.dial > TAU * 1.5) this.dial = this.dialGoal - TAU * 1.5;
    const gap = this.dialGoal - this.dial;
    if (gap > 0.0005) this.dial += Math.min(gap, Math.max(gap * 11, 5) * dt); else if (this.dialGoal > 1000) { this.dial = 0; this.dialGoal = 0; }
    this.bump *= Math.exp(-dt * 9); this.flash *= Math.exp(-dt * 6);
    this.beat *= Math.exp(-dt * 13); this.beatCd -= dt; this.sparkCd -= dt;
    const want = m.unlocked && m.helper > 0;
    if (want && !this.catOn) { this.catOn = true; this.catIn = Math.max(this.catIn, 0.001); }
    if (!want) { this.catOn = false; this.catIn = 0; }
    if (this.catOn && this.catIn < 1) this.catIn = Math.min(1, this.catIn + dt / 0.5);
    this.phase += dt * (2.6 + Math.min(30, m.helper) * 0.3);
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
  draw(ctx, sx, k, env) {
    const { kit, t, game } = env;
    const m = game.s.machines[this.i];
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
      putRot(ctx, this.dialL, G.DIAL.x, G.DIAL.y, this.dial);
    } else {
      putRot(ctx, this.dialL, G.DIAL.x, G.DIAL.y, 0);
    }
    if (this.open < 1) this.drawShutter(ctx, env);
    const dim = env.state === 'far' ? 0.8 : env.dim;
    if (dim > 0.01) { ctx.globalAlpha = dim; put(ctx, this.sil); ctx.globalAlpha = 1; }
    if (env.state === 'next' && this.open === 0) this.drawTag(ctx, env);
    if (this.lockDrop) putRot(ctx, kit.lock, this.lockDrop.x, -34 + this.lockDrop.y, this.lockDrop.rot);
    if (this.catIn > 0) this.drawCat(ctx, env, m, dim);
    ctx.restore();
  }

  drawLights(ctx, env, m) {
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
      ctx.globalAlpha = Math.min(1, on + 0.15);
      ctx.fillStyle = last ? '#ffe14d' : '#ff6aa8';
      ctx.beginPath(); ctx.arc(x, G.LAMP_Y, last ? 3.6 : 2.8, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = on * 0.8;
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
      ctx.beginPath(); ctx.arc(x, G.RAIL, 2.9, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * (fever ? 1 : 0.6);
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

  drawCat(ctx, env, m, dim) {
    const { kit, t } = env;
    const pop = this.catIn < 1 ? outBack(this.catIn, 2.6) : 1;
    const s = G.CAT_S * pop;
    const bob = Math.sin(this.phase * 2) * 0.6;
    ctx.save();
    ctx.translate(0, G.RAIL - 4.5); ctx.scale(s, s * (1 + bob * 0.012));
    const wave = Math.sin(this.phase * 2);
    const ang = lerp(0.08 + wave * 0.38, 0.95, clamp(this.beat));
    putRot(ctx, kit.arm, 13, -22, ang);
    put(ctx, kit.cat);
    if (dim > 0.01) { ctx.globalAlpha = dim; put(ctx, kit.catSil); ctx.globalAlpha = 1; }
    ctx.restore();
    void t; void m;
  }
}
