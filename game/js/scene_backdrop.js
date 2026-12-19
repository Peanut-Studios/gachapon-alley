// The night behind the alley: sky and moon, the far skyline, the radio tower, the nearer city blocks, the wet
// ground, spotlights and the vignette. Everything static is baked into layers; per frame it is a few blits.
import { TAU, clamp, makeLayer, put, glowLayer, rr, ink, rng, mix, rgba, dark, light, twinkle, RAINBOW } from './scene_util.js';

export const V = 500; // logical height of the scene
export const GROUND = 386; // where the wall meets the street
const P_FAR = 0.07; const P_TOWER = 0.1; const P_MID = 0.2; // parallax of the three city layers
const HORIZON = 304; // where the city stands (hidden behind the alley wall)
const SKY_H = 320;
const WINDOW_COLORS = ['#ffd98a', '#ffd98a', '#ffb86a', '#8fe9ff', '#ff9ac8'];
const NEON = ['#ff3d8b', '#2de2e6', '#ffe14d'];
const GT = 640; // ground tile width

function buildSky(W, ps) {
  return makeLayer(0, 0, W, SKY_H, ps, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 262);
    gr.addColorStop(0, '#0d0630'); gr.addColorStop(0.2, '#1b0d50'); gr.addColorStop(0.44, '#3d1778');
    gr.addColorStop(0.66, '#7d268c'); gr.addColorStop(0.84, '#d4488a'); gr.addColorStop(1, '#ff8d92');
    g.fillStyle = gr; g.fillRect(0, 0, W, SKY_H);
    const R = rng(77);
    for (let k = 0; k < Math.round(W / 7); k++) {
      const x = R.range(0, W); const y = R.range(0, 150); const a = (1 - y / 165) * R.range(0.25, 0.95);
      g.fillStyle = rgba(R() < 0.2 ? '#ffd9f0' : '#ffffff', a);
      const s = R() < 0.12 ? 1.3 : R.range(0.45, 0.9);
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (let k = 0; k < 7; k++) { twinkle(g, R.range(10, W - 10), R.range(12, 110), R.range(3, 5.5), 0.14); g.fill(); }
    // moon: flat cel shading, a soft halo, craters
    const mx = W * 0.3; const my = 84; const mr = 36;
    for (const [r, a] of [[150, 0.1], [90, 0.14], [56, 0.2]]) {
      const h = g.createRadialGradient(mx, my, mr * 0.8, mx, my, r);
      h.addColorStop(0, `rgba(255,236,170,${a})`); h.addColorStop(1, 'rgba(255,236,170,0)');
      g.fillStyle = h; g.fillRect(mx - r, my - r, r * 2, r * 2);
    }
    g.save();
    g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fillStyle = '#ffe9a6'; g.fill(); g.clip();
    g.beginPath(); g.arc(mx - 7, my - 6, mr, 0, TAU); g.fillStyle = '#fff8d8'; g.fill();
    g.fillStyle = 'rgba(240,190,120,.5)';
    for (const [dx, dy, r] of [[10, -12, 7], [-13, 6, 9.5], [14, 14, 5], [-4, -20, 4], [22, -2, 3.2], [-2, 22, 3.6]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, TAU); g.fill(); }
    g.restore();
    // flat cloud bars, anime style
    const cloud = (x, y, w, h, c) => {
      g.fillStyle = c;
      rr(g, x, y, w, h, h / 2); g.fill();
      rr(g, x + w * 0.18, y - h * 0.62, w * 0.5, h, h / 2); g.fill();
      rr(g, x - w * 0.16, y + h * 0.6, w * 0.62, h * 0.85, h / 2); g.fill();
    };
    cloud(mx - 14, my + 17, 112, 8, 'rgba(98,40,150,.86)');
    cloud(W * 0.58, 118, 150, 9, 'rgba(120,46,160,.55)');
    cloud(W * 0.84, 160, 170, 10, 'rgba(190,70,160,.5)');
    cloud(W * 0.06, 150, 130, 9, 'rgba(170,60,160,.45)');
    cloud(W * 0.7, 52, 110, 7, 'rgba(60,30,120,.6)');
  });
}

function windows(g, R, x, y, w, h, cw, ch, gx, gy, lit, alpha) {
  const cols = Math.floor((w - gx) / (cw + gx)); const rows = Math.floor((h - gy) / (ch + gy));
  if (cols < 1 || rows < 1) return;
  const ox = x + (w - cols * (cw + gx) + gx) / 2;
  for (let r = 0; r < rows; r++) {
    const floor = R(); // some floors are dark, some are all lit
    for (let c = 0; c < cols; c++) {
      const on = floor < 0.15 ? R() < 0.04 : floor > 0.9 ? R() < 0.85 : R() < lit;
      if (!on) continue;
      g.fillStyle = rgba(R.pick(WINDOW_COLORS), alpha * R.range(0.6, 1));
      g.fillRect(ox + c * (cw + gx), y + gy + r * (ch + gy), cw, ch);
    }
  }
}

// Far skyline: hazy towers that melt into the pink horizon.
function buildFar(w, ps) {
  const top = 40;
  const L = makeLayer(0, top, w, HORIZON - top, ps, (g) => {
    const R = rng(4242);
    let x = -12;
    while (x < w + 10) {
      const bw = R.range(20, 54); const tall = R() < 0.16;
      const bh = tall ? R.range(186, 240) : R.range(110, 178);
      const y = HORIZON - bh;
      const gr = g.createLinearGradient(0, y, 0, HORIZON);
      gr.addColorStop(0, tall ? '#2c1a74' : '#35207e'); gr.addColorStop(1, '#a8388e');
      g.fillStyle = gr;
      g.fillRect(x, y, bw, bh);
      const kind = R();
      if (kind < 0.3) g.fillRect(x + bw * 0.2, y - R.range(6, 14), bw * 0.6, 16);
      else if (kind < 0.45) { g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x + bw * 0.5, y - bw * 0.35); g.lineTo(x + bw, y + 1); g.fill(); }
      if (tall || R() < 0.3) { g.fillRect(x + bw * R.range(0.3, 0.7), y - R.range(14, 30), 1.4, 32); }
      windows(g, R, x, y, bw, bh, 2.4, 3.2, 2.8, 3.8, 0.34, tall ? 0.95 : 0.85);
      x += bw + (R() < 0.25 ? R.range(2, 12) : -R.range(0, 5));
    }
    const hz = g.createLinearGradient(0, 200, 0, HORIZON);
    hz.addColorStop(0, 'rgba(255,120,150,0)'); hz.addColorStop(1, 'rgba(255,120,150,.6)');
    g.fillStyle = hz; g.fillRect(0, 200, w, HORIZON - 200);
  });
  return L;
}

// The radio tower: a red-and-white lattice landmark, lit warm.
function buildTower(ps) {
  const top = 20; const base = 304; const H = base - top;
  const half = (y) => 2.2 + 52 * clamp((y - top - 34) / (H - 34)) ** 1.7;
  return makeLayer(-110, 0, 220, 306, ps, (g) => {
    for (const [r, a] of [[105, 0.2], [60, 0.22]]) {
      const h = g.createRadialGradient(0, 170, 4, 0, 170, r * 1.5);
      h.addColorStop(0, `rgba(255,150,80,${a})`); h.addColorStop(1, 'rgba(255,150,80,0)');
      g.save(); g.scale(0.62, 1); g.fillStyle = h; g.fillRect(-190, 0, 380, 306); g.restore();
    }
    const RED = '#ff5436'; const WHITE = '#fff1dc';
    const bands = [top + 34, 78, 102, 128, 156, 182, 212, 244, 276, base];
    // spire
    g.strokeStyle = WHITE; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, top); g.lineTo(0, top + 36); g.stroke();
    g.strokeStyle = RED; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, top + 12); g.lineTo(0, top + 23); g.stroke();
    for (let k = 0; k < bands.length - 1; k++) {
      const y0 = bands[k]; const y1 = bands[k + 1]; const a = half(y0); const b = half(y1);
      const c = k % 2 ? WHITE : RED;
      g.strokeStyle = c; g.lineJoin = 'round';
      g.lineWidth = 1.25;
      // cross bracing in two bays
      const n = b > 26 ? 2 : 1;
      for (let q = 0; q < n; q++) {
        const xa0 = -a + (2 * a * q) / n; const xa1 = -a + (2 * a * (q + 1)) / n;
        const xb0 = -b + (2 * b * q) / n; const xb1 = -b + (2 * b * (q + 1)) / n;
        g.beginPath(); g.moveTo(xa0, y0); g.lineTo(xb1, y1); g.moveTo(xa1, y0); g.lineTo(xb0, y1); g.stroke();
        if (q) { g.beginPath(); g.moveTo(xa0, y0); g.lineTo(xb0, y1); g.stroke(); }
      }
      g.beginPath(); g.moveTo(-a, y0); g.lineTo(a, y0); g.stroke();
      g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(-a, y0); g.lineTo(-b, y1); g.moveTo(a, y0); g.lineTo(b, y1); g.stroke();
    }
    // the big arch between the legs
    g.strokeStyle = WHITE; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-half(base) + 6, base); g.quadraticCurveTo(0, 236, half(base) - 6, base); g.stroke();
    // decks
    const deck = (y, hw, h) => {
      g.fillStyle = '#3a1f6e'; g.fillRect(-hw, y, hw * 2, h);
      g.fillStyle = '#ffe9a8'; g.fillRect(-hw + 1.5, y + 2, hw * 2 - 3, h - 5);
      g.fillStyle = '#3a1f6e';
      for (let x = -hw + 5; x < hw; x += 5) g.fillRect(x, y + 2, 1, h - 5);
      g.fillStyle = WHITE; g.fillRect(-hw - 1.5, y - 1.5, hw * 2 + 3, 2); g.fillRect(-hw - 1.5, y + h - 1.5, hw * 2 + 3, 2);
    };
    deck(176, half(182) + 5, 12); deck(98, half(102) + 3.5, 7);
  });
}

// Nearer blocks: dark, with warm windows, roof billboards and stacked shop signs.
function buildMid(w, ps) {
  const top = 40;
  return makeLayer(0, top, w, HORIZON - top, ps, (g) => {
    const R = rng(9001);
    let x = -30; let n = 0;
    while (x < w + 20) {
      const bw = R.range(52, 104); const bh = R() < 0.3 ? R.range(150, 196) : R.range(96, 140);
      const y = HORIZON - bh;
      const base = R.pick(['#1f1156', '#1a0e4c', '#24135e', '#1d1052']);
      const gr = g.createLinearGradient(0, y, 0, HORIZON);
      gr.addColorStop(0, base); gr.addColorStop(1, mix(base, '#8a2f90', 0.55));
      g.fillStyle = gr; g.fillRect(x, y, bw, bh);
      g.fillStyle = 'rgba(8,4,26,.3)'; g.fillRect(x + bw - 7, y, 7, bh); // shaded side
      g.fillStyle = light(base, 0.12); g.fillRect(x - 1.5, y - 2.5, bw + 3, 3.5); // parapet
      windows(g, R, x + 3, y + 5, bw - 12, bh - 8, 4, 5.5, 4.2, 5.5, 0.27, 0.9);
      const roof = R();
      if (roof < 0.34) {
        // billboard on legs
        const sw = Math.min(bw - 10, R.range(38, 66)); const sh = R.range(17, 25); const sx = x + (bw - sw) / 2; const sy = y - sh - 9;
        const c = NEON[n % 3];
        g.fillStyle = '#120a34'; g.fillRect(sx + 5, sy + sh, 2.4, 9); g.fillRect(sx + sw - 7.4, sy + sh, 2.4, 9);
        const hl = g.createRadialGradient(sx + sw / 2, sy + sh / 2, 2, sx + sw / 2, sy + sh / 2, sw * 0.95);
        hl.addColorStop(0, rgba(c, 0.34)); hl.addColorStop(1, rgba(c, 0));
        g.fillStyle = hl; g.fillRect(sx - sw, sy - sw, sw * 3, sw * 2 + sh);
        g.fillStyle = '#120a34'; g.fillRect(sx - 1.5, sy - 1.5, sw + 3, sh + 3);
        g.fillStyle = mix(c, '#ffffff', 0.12); g.fillRect(sx, sy, sw, sh);
        g.fillStyle = 'rgba(255,255,255,.75)';
        const kind = R();
        if (kind < 0.4) { g.beginPath(); g.arc(sx + sh * 0.55, sy + sh / 2, sh * 0.3, 0, TAU); g.fill(); g.fillRect(sx + sh * 1.05, sy + sh * 0.28, sw - sh * 1.3, sh * 0.16); g.fillRect(sx + sh * 1.05, sy + sh * 0.56, (sw - sh * 1.3) * 0.7, sh * 0.16); }
        else if (kind < 0.7) { for (let q = 0; q < 3; q++) g.fillRect(sx + 4 + q * ((sw - 6) / 3), sy + 4, (sw - 6) / 3 - 3, sh - 8); }
        else { g.fillStyle = rgba(dark(c, 0.5), 0.8); for (let q = 0; q < 4; q++) g.fillRect(sx + 4, sy + 3.5 + q * ((sh - 6) / 4), (sw - 8) * R.range(0.45, 1), (sh - 6) / 4 - 1.6); }
      } else if (roof < 0.55) {
        // water tank
        g.fillStyle = light(base, 0.1); const tx = x + bw * R.range(0.2, 0.6);
        g.fillRect(tx + 2, y - 7, 1.6, 7); g.fillRect(tx + 13, y - 7, 1.6, 7);
        rr(g, tx, y - 21, 17, 15, 3); g.fill();
      } else if (roof < 0.8) {
        g.fillStyle = light(base, 0.1); const ax = x + bw * R.range(0.2, 0.8);
        g.fillRect(ax, y - 30, 1.5, 30); g.fillRect(ax - 5, y - 24, 11.5, 1.3); g.fillRect(ax - 3.5, y - 18, 8.5, 1.3);
        g.fillStyle = '#ff4b4b'; g.beginPath(); g.arc(ax + 0.75, y - 31, 1.9, 0, TAU); g.fill();
      }
      if (R() < 0.5 && bh > 100) {
        // a stack of little shop signs down the edge
        const c = NEON[(n + 1) % 3]; const sx = x + (R() < 0.5 ? 4 : bw - 16); const cnt = R.int(3, 5); const sy = y + R.range(10, 22);
        const hl = g.createRadialGradient(sx + 4, sy + cnt * 6, 2, sx + 4, sy + cnt * 6, 44);
        hl.addColorStop(0, rgba(c, 0.3)); hl.addColorStop(1, rgba(c, 0));
        g.fillStyle = hl; g.fillRect(sx - 44, sy - 40, 96, cnt * 12 + 80);
        g.fillStyle = '#120a34'; g.fillRect(sx - 1.2, sy - 1.2, 10.4, cnt * 11 + 1.6);
        for (let q = 0; q < cnt; q++) { g.fillStyle = q % 2 ? '#fff6e0' : c; g.fillRect(sx, sy + q * 11, 8, 9.4); }
      }
      x += bw + (R() < 0.4 ? R.range(8, 34) : -R.range(0, 6));
      n += 1;
    }
    const hz = g.createLinearGradient(0, 220, 0, HORIZON);
    hz.addColorStop(0, 'rgba(170,60,160,0)'); hz.addColorStop(1, 'rgba(190,70,160,.5)');
    g.fillStyle = hz; g.fillRect(0, 220, w, HORIZON - 220);
  });
}

// Wet asphalt, one tile that repeats sideways. The seams and glints are a second layer that goes over the
// neon reflections, which is what makes the street look wet.
function buildGround(ps) {
  return makeLayer(0, GROUND - 2, GT, V - GROUND + 16, ps, (g) => {
    const gr = g.createLinearGradient(0, GROUND, 0, V);
    gr.addColorStop(0, '#34206f'); gr.addColorStop(0.14, '#241555'); gr.addColorStop(0.5, '#170d3e'); gr.addColorStop(1, '#0b0524');
    g.fillStyle = gr; g.fillRect(0, GROUND, GT, V - GROUND + 16);
    // curb
    g.fillStyle = '#5a4c9c'; g.fillRect(0, GROUND - 1, GT, 5);
    g.fillStyle = '#8173c8'; g.fillRect(0, GROUND - 1, GT, 1.5);
    g.fillStyle = '#120a30'; g.fillRect(0, GROUND + 4, GT, 2);
    for (let x = 0; x < GT; x += 64) { g.fillStyle = '#2a1e62'; g.fillRect(x + 20, GROUND - 1, 1.5, 5); }
  });
}
function buildSeams(ps) {
  return makeLayer(0, GROUND + 6, GT, V - GROUND + 8, ps, (g) => {
    const R = rng(31337);
    for (const y of [404, 424, 452, 490]) {
      g.fillStyle = 'rgba(8,4,24,.7)'; g.fillRect(0, y, GT, y > 440 ? 2.4 : 1.8);
      g.fillStyle = 'rgba(190,170,255,.13)'; g.fillRect(0, y + (y > 440 ? 2.4 : 1.8), GT, 1);
    }
    // short dark breaks and pale glints: ripples in the film of water
    for (let k = 0; k < 150; k++) {
      const y = R.range(GROUND + 8, V + 8); const far = (y - GROUND) / 110; const w = R.range(6, 30) * (0.5 + far); const x = R.range(2, GT - w - 2);
      g.fillStyle = R() < 0.4 ? `rgba(200,180,255,${R.range(0.05, 0.16)})` : `rgba(8,4,24,${R.range(0.25, 0.5)})`;
      rr(g, x, y, w, R.range(1, 1.6) + far, 0.9); g.fill();
    }
  });
}

function buildPuddle(ps, w, h, seed) {
  return makeLayer(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, ps, (g) => {
    const R = rng(seed);
    const shape = () => {
      g.beginPath();
      g.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU);
      g.ellipse(-w * 0.22, h * 0.12, w * 0.24, h * 0.42, 0, 0, TAU);
      g.ellipse(w * 0.26, -h * 0.1, w * 0.2, h * 0.36, 0, 0, TAU);
    };
    shape(); g.fillStyle = 'rgba(190,170,255,.3)'; g.fill();
    g.save(); g.translate(0, -1.2); shape(); g.fillStyle = 'rgba(12,6,36,.9)'; g.fill(); g.restore();
    g.save(); g.translate(0, -1.2); shape(); g.clip();
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, 'rgba(70,40,150,.75)'); gr.addColorStop(1, 'rgba(200,80,160,.42)');
    g.fillStyle = gr; g.fillRect(-w, -h, w * 2, h * 2);
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let k = 0; k < 3; k++) { rr(g, R.range(-w * 0.34, w * 0.2), R.range(-h * 0.2, h * 0.24), R.range(8, 20), 1.2, 0.6); g.fill(); }
    g.restore();
  });
}

export class Backdrop {
  constructor() { this.key = ''; }

  // W: logical width, ps: device pixels per unit, range: how far the camera travels.
  build(W, ps, range) {
    const key = `${W.toFixed(1)}|${ps.toFixed(3)}|${range.toFixed(0)}`;
    if (key === this.key) return false;
    this.key = key; this.W = W; this.range = range;
    const q = Math.min(ps, 2.5);
    this.sky = buildSky(W, q);
    this.far = buildFar(W + range * P_FAR + 30, q);
    this.tower = buildTower(q);
    this.mid = buildMid(W + range * P_MID + 40, q);
    this.ground = buildGround(q); this.seams = buildSeams(q);
    this.puddles = [buildPuddle(q, 118, 15, 5), buildPuddle(q, 86, 11, 9), buildPuddle(q, 150, 17, 12)];
    this.smear = {};
    this.vig = makeLayer(0, 0, W, V, Math.min(0.5, ps), (g) => {
      const gr = g.createRadialGradient(W / 2, V * 0.52, V * 0.36, W / 2, V * 0.52, Math.max(W * 0.62, V * 0.8));
      gr.addColorStop(0, 'rgba(6,3,22,0)'); gr.addColorStop(1, 'rgba(6,3,22,.62)');
      g.fillStyle = gr; g.fillRect(0, 0, W, V);
    });
    // FEVER edge glow: one row of pixels per color, stretched down the sides of the screen
    this.edgeW = W * 0.15;
    this.edge = NEON.map((c) => {
      const L = document.createElement('canvas'); L.width = Math.max(2, Math.round(this.edgeW * Math.min(ps, 2))); L.height = 1;
      const g = L.getContext('2d'); const gr = g.createLinearGradient(0, 0, L.width, 0);
      gr.addColorStop(0, rgba(c, 0.8)); gr.addColorStop(0.4, rgba(c, 0.3)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.fillRect(0, 0, L.width, 1);
      return L;
    });
    this.beam = NEON.map((c) => makeLayer(-60, -520, 120, 520, Math.min(1, ps), (g) => {
      const gr = g.createLinearGradient(0, 0, 0, -520);
      gr.addColorStop(0, rgba(light(c, 0.3), 0.34)); gr.addColorStop(0.6, rgba(c, 0.2)); gr.addColorStop(1, rgba(c, 0.03));
      g.fillStyle = gr;
      for (let k = 0; k < 7; k++) { // nested wedges: a soft-edged cone
        const hw = 54 * (1 - k / 8);
        g.beginPath(); g.moveTo(-3, 0); g.lineTo(3, 0); g.lineTo(hw, -520); g.lineTo(-hw, -520); g.closePath(); g.fill();
      }
    }));
    this.beacon = glowLayer('#ff4b4b', 12, q);
    return true;
  }

  smearOf(color) {
    if (!this.smear[color]) this.smear[color] = glowLayer(color, 24, 1.5);
    return this.smear[color];
  }

  // Sky, skyline, tower and city blocks for a camera position. Holds still while the camera does.
  drawSky(ctx, cam) {
    const c = clamp(cam, -60, this.range + 60);
    put(ctx, this.sky);
    put(ctx, this.far, -8 - c * P_FAR);
    put(ctx, this.tower, this.W * 0.84 - c * P_TOWER, 0);
    put(ctx, this.mid, -14 - c * P_MID);
  }
  // The blinking light on the tower.
  drawLive(ctx, cam, t) {
    if (Math.sin(t * 2.4) < 0.2) return;
    const tx = this.W * 0.84 - clamp(cam, -60, this.range + 60) * P_TOWER;
    ctx.globalCompositeOperation = 'lighter';
    put(ctx, this.beacon, tx, 20); put(ctx, this.beacon, tx, 20, 0.5);
    ctx.globalCompositeOperation = 'source-over';
  }
  // FEVER: two spotlights sweep the sky (the caller clips them to the sky).
  drawBeams(ctx, t, fever) {
    const W = this.W;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fever; ctx.imageSmoothingEnabled = false; // soft cones: no filtering needed
    const beams = [[0.22, 0.9, 0], [0.78, 1.13, 2.1]];
    beams.forEach(([fx, sp, ph], k) => {
      const L = this.beam[(k + Math.floor(t * 1.5)) % 3];
      ctx.save(); ctx.translate(W * fx, GROUND + 10); ctx.rotate(Math.sin(t * sp * 1.7 + ph) * 0.55 + (fx < 0.5 ? 0.25 : -0.25));
      ctx.drawImage(L.c, L.x, L.y, L.w, L.h);
      ctx.restore();
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true;
  }

  // The street. `lights` = [{ x (screen), w, color, a, h }] reflect as soft vertical smears.
  drawGround(ctx, cam, lights) {
    const W = this.W; const L = this.ground;
    const x0 = -(((cam - W / 2) % GT) + GT) % GT;
    for (let x = x0; x < W + 8; x += GT - 0.5) ctx.drawImage(L.c, x - 8, L.y, L.w, L.h);
    // puddles sit at fixed spots on the street
    const first = Math.floor((cam - W / 2 - 200) / 230);
    const last = Math.ceil((cam + W / 2 + 200) / 230);
    for (let k = first; k <= last; k++) {
      const h = ((Math.imul(k + 77, 2654435761) >>> 0) % 1000) / 1000;
      if (h < 0.25) continue;
      const P = this.puddles[((k % 3) + 3) % 3];
      put(ctx, P, W / 2 + k * 230 + h * 110 - cam, 436 + ((h * 7.7) % 1) * 44);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const S = this.smearOf(l.color).c; const h = l.h || 104;
      ctx.globalAlpha = Math.min(1, l.a);
      ctx.drawImage(S, 0, S.height / 2, S.width, S.height / 2, l.x - l.w / 2, GROUND + 4, l.w, h);
      ctx.globalAlpha = Math.min(1, l.a * 0.8);
      ctx.drawImage(S, 0, S.height / 2, S.width, S.height / 2, l.x - l.w * 0.2, GROUND + 4, l.w * 0.4, h * 0.8);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  // FEVER: a jackpot sunburst behind the focused machine, flat wedges in pink and yellow. It holds still, so
  // the scene bakes it into its backdrop; `phase` (0 or 1) swaps the two colors, and the scene blinks between them.
  drawBurst(ctx, x, phase) {
    const r = Math.max(this.W, V) * 0.9; const n = 12;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.11;
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = (pass + phase) % 2 ? '#ffe14d' : '#ff3d8b';
      ctx.beginPath();
      for (let k = pass; k < n; k += 2) { const a = 0.13 + (k / n) * TAU; ctx.moveTo(x, 250); ctx.lineTo(x + Math.cos(a) * r, 250 + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a + TAU / n) * r, 250 + Math.sin(a + TAU / n) * r); ctx.closePath(); }
      ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  // Seams and ripples, over the reflections (and over the machines' reflections).
  drawWet(ctx, cam) {
    const W = this.W; const L = this.seams;
    const x0 = -(((cam - W / 2) % GT) + GT) % GT;
    for (let x = x0; x < W + 8; x += GT - 0.5) ctx.drawImage(L.c, x - 8, L.y, L.w, L.h);
  }

  drawVignette(ctx) { put(ctx, this.vig); }
  // FEVER: the sides of the screen pulse in the three neon colors.
  drawEdges(ctx, t, fever) {
    const W = this.W; const w = this.edgeW; const E = this.edge[Math.floor(t * 3) % 3];
    const smooth = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fever * (0.62 + 0.3 * Math.sin(t * 9));
    ctx.drawImage(E, 0, 0, w, V);
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(E, 0, 0, w, V); ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = smooth;
  }
}
export { NEON, RAINBOW, ink };
