// Effects of the alley scene: capsules that roll out and pop into toys, floating yen, particles, rings, ray
// bursts, fireworks, screen shake and flashes. All positions are in world units (the scene applies the camera).
import { RARITY, RARITY_ORDER, fmt } from './data.js';
import {
  INK, TAU, clamp, lerp, outCubic, outQuad, outBack, makeLayer, glowLayer, rr, ink, star, twinkle,
  font, inkText, toySprite, light, rgba, RAINBOW,
} from './scene_util.js';
import { capsuleLayers, capsuleAtlas, drawFrame } from './scene_capsules.js';

export const TIER = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4, SECRET: 5 };
const SIZE = [44, 50, 58, 84, 118, 158]; // toy picture size by tier
const HANG = [0.34, 0.46, 0.62, 1.0, 1.5, 2.6]; // seconds the toy hangs in the air
const CAP_S = [1, 1, 1.08, 1.22, 1.4, 1.65]; // capsule size by tier
const YEN_SIZE = [12, 13, 15, 20, 27, 34];
const MAX_P = 400; const MAX_FLOATS = 26; const MAX_POPS = 44;
const T_ROLL = 0.4; const T_RISE = 0.28; const T_OUT = 0.38;
const DOT = 0; const CONF = 1; const SPARK = 2; const STAR = 3; const COIN = 4; const STREAK = 5; const HALF = 6;
const PARTY = ['#ff3d8b', '#2de2e6', '#ffe14d', '#9dff5a', '#ffffff', '#9b5cff', '#ff9a3d'];
const GOLD = '#ffd23a';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function raysLayer(colors, n) {
  return makeLayer(-128, -128, 256, 256, 1, (g) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU; const wdt = (Math.PI / n) * (k % 2 ? 0.5 : 0.82);
      const c = colors[k % colors.length];
      const gr = g.createRadialGradient(0, 0, 6, 0, 0, 128);
      gr.addColorStop(0, `${c}ee`); gr.addColorStop(0.55, `${c}77`); gr.addColorStop(1, `${c}00`);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - wdt) * 128, Math.sin(a - wdt) * 128); g.lineTo(Math.cos(a + wdt) * 128, Math.sin(a + wdt) * 128); g.closePath(); g.fill();
    }
  });
}

export class Fx {
  constructor() {
    this.ps = 0; this.reset();
    this.glow = {}; this.shock = {};
    this.rays = { 3: raysLayer(['#ffe14d', '#fff6c9'], 14), 4: raysLayer(['#ff9a3d', '#ffe14d'], 16), 5: raysLayer(RAINBOW, 18) };
    this.holoRing = makeLayer(-64, -64, 128, 128, 1.5, (g) => {
      for (let k = 0; k < 36; k++) {
        const a0 = (k / 36) * TAU; const a1 = ((k + 1.25) / 36) * TAU;
        g.beginPath(); g.arc(0, 0, 56, a0, a1); g.lineWidth = 5; g.strokeStyle = RAINBOW[Math.floor(k / 2) % 6]; g.stroke();
        g.beginPath(); g.arc(0, 0, 56, a0, a1); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
      }
    });
  }

  reset() {
    this.p = []; this.ow = 0; this.pops = []; this.floats = []; this.rings = []; this.rockets = [];
    this.shakeT = 0; this.shakeLen = 1; this.shakeAmp = 0; this.flash = 0; this.flashColor = '#ffffff';
    this.dim = 0; this.shower = 0; this.showerX = 0; this.sx = 0; this.sy = 0; this.t = 0;
  }

  // Sprites that depend on the pixel scale or on the fonts. Called on resize and when the fonts arrive.
  build(ps) {
    this.ps = ps;
    this.caps = RARITY_ORDER.map((r, k) => capsuleLayers(RARITY[r].color, 12 * CAP_S[k], ps)); // one set per rarity, at its own size
    this.atlas = []; this.halves = {}; this.spark = {}; this.bursts = {};
    this.newTag = makeLayer(-31, -13, 62, 26, ps, (g) => {
      rr(g, -27, -9, 56, 20, 7); g.fillStyle = '#b01f5c'; g.fill();
      rr(g, -29, -11, 56, 20, 7); g.fillStyle = '#ff3d8b'; g.fill(); ink(g, 2.6);
      g.textAlign = 'center'; g.textBaseline = 'middle'; font(g, 13, true);
      inkText(g, 'NEW!', -1, -0.5, '#ffe14d', 3);
    });
    this.starL = makeLayer(-10, -10, 20, 20, ps, (g) => { star(g, 0, 0.5, 8, 5, 0.5); g.fillStyle = '#ffe14d'; g.fill(); ink(g, 2.2); });
    this.coinL = makeLayer(-9, -9, 18, 18, ps, (g) => {
      g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fillStyle = '#e09a12'; g.fill();
      g.beginPath(); g.arc(-0.8, -0.8, 6, 0, TAU); g.fillStyle = GOLD; g.fill();
      g.beginPath(); g.arc(0, 0, 7, 0, TAU); ink(g, 1.8);
      g.fillStyle = '#fff6c9'; g.fillRect(-1.2, -3.6, 2.4, 7.2);
    });
  }

  glowOf(c) { return this.glow[c] || (this.glow[c] = glowLayer(c, 16, 1.5)); }
  atlasOf(tier) { return this.atlas[tier] || (this.atlas[tier] = capsuleAtlas(this.caps[tier])); }
  halfOf(tier, part) { const key = part + tier; return this.halves[key] || (this.halves[key] = capsuleAtlas(this.caps[tier], 20, part)); }
  // A glowing four-point twinkle, baked: one sprite per color.
  sparkOf(c) {
    if (this.spark[c]) return this.spark[c];
    const L = makeLayer(-16, -16, 32, 32, 2, (g) => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 16);
      gr.addColorStop(0, rgba(c, 0.85)); gr.addColorStop(0.3, rgba(c, 0.36)); gr.addColorStop(0.7, rgba(c, 0.08)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.fillRect(-16, -16, 32, 32);
      g.fillStyle = '#ffffff'; twinkle(g, 0, 0, 9, 0.2); g.fill();
    });
    this.spark[c] = L;
    return L;
  }
  // A shockwave: a ring that is crisp outside and soft inside. 'rainbow' gives the six-color one.
  shockOf(c) {
    if (this.shock[c]) return this.shock[c];
    const L = makeLayer(-64, -64, 128, 128, 2, (g) => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 64);
      const col = c === 'rainbow' ? '#ffffff' : c;
      gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.74, rgba(col, 0)); gr.addColorStop(0.9, rgba(col, 0.34));
      gr.addColorStop(0.955, rgba(light(col, 0.55), 1)); gr.addColorStop(0.985, rgba(col, 0.85)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(-64, -64, 128, 128);
      if (c === 'rainbow') {
        g.globalCompositeOperation = 'source-atop';
        for (let k = 0; k < 12; k++) { g.fillStyle = RAINBOW[k % 6]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 70, (k / 12) * TAU, ((k + 1) / 12) * TAU + 0.02); g.closePath(); g.fill(); }
      }
    });
    this.shock[c] = L;
    return L;
  }

  add(p) {
    if (this.p.length < MAX_P) this.p.push(p);
    else { this.p[this.ow] = p; this.ow = (this.ow + 1) % MAX_P; }
  }
  part(k, x, y, vx, vy, life, s, c, o) {
    const p = { k, x, y, vx, vy, t: 0, life, s, c, g: 0, drag: 0, r: 0, vr: 0, fl: 0, L: null };
    if (o) Object.assign(p, o);
    this.add(p);
  }
  ring(x, y, r0, r1, life, c, w = 4, rainbow = false) { if (this.rings.length < 40) this.rings.push({ x, y, r0, r1, t: 0, life, c, w, rainbow }); }
  float(text, x, y, size, c, life = 0.9) {
    if (this.floats.length >= MAX_FLOATS) this.floats.shift();
    this.floats.push({ L: this.textLayer(text, size, c), x, y, t: 0, life });
  }
  // A yen number is drawn once into its own little canvas; after that it is a plain copy every frame.
  textLayer(text, size, c) {
    if (!this.measure) this.measure = document.createElement('canvas').getContext('2d');
    font(this.measure, size, true);
    const w = this.measure.measureText(text).width + size * 0.7; const h = size * 1.6;
    return makeLayer(-w / 2, -h / 2, w, h, this.ps || 1, (g) => {
      g.textAlign = 'center'; g.textBaseline = 'middle'; font(g, size, true);
      inkText(g, text, 0, 0, c, Math.max(3, size * 0.26));
    });
  }
  shake(amp, len) { if (amp >= this.shakeAmp * (this.shakeT / this.shakeLen || 0)) { this.shakeAmp = amp; this.shakeT = len; this.shakeLen = len; } }
  flashNow(a, c = '#ffffff') { if (a > this.flash) { this.flash = a; this.flashColor = c; } }

  sparkle(x, y, c, n = 4, spread = 60) {
    for (let k = 0; k < n; k++) {
      const a = rnd(0, TAU); const v = rnd(0.3, 1) * spread;
      this.part(SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v - spread * 0.4, rnd(0.3, 0.6), rnd(3, 6), c, { g: 120, drag: 2 });
    }
  }
  confetti(x, y, n, power = 220, colors = PARTY) {
    for (let k = 0; k < n; k++) {
      const a = rnd(-Math.PI, 0); const v = rnd(0.35, 1) * power;
      this.part(CONF, x + rnd(-10, 10), y, Math.cos(a) * v * 0.8, Math.sin(a) * v, rnd(1, 1.9), rnd(3.5, 6.5), pick(colors), { g: 330, drag: 1.5, r: rnd(0, TAU), vr: rnd(-9, 9) });
    }
  }
  coins(x, y, n, floor) {
    for (let k = 0; k < n; k++) {
      const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05); const v = rnd(140, 380);
      this.part(COIN, x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(1.2, 2), rnd(0.8, 1.2), GOLD, { g: 720, r: rnd(0, TAU), vr: rnd(6, 16), fl: floor + rnd(0, 60) });
    }
    this.sparkle(x, y, '#ffe14d', 10, 160);
    this.ring(x, y, 10, 90, 0.45, GOLD, 5);
  }
  rocket(x, y, ty, c) { if (this.rockets.length < 12) this.rockets.push({ x, y, ty, c, vx: rnd(-14, 14), t: 0 }); }
  boom(x, y, c) {
    const n = 34; const c2 = light(c, 0.55); const big = rnd(0.85, 1.25);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + rnd(-0.06, 0.06); const v = (k % 2 ? 1 : 0.55) * rnd(250, 300) * big;
      this.part(STREAK, x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.9, 1.35), 2.6, k % 2 ? c : c2, { g: 60, drag: 2.5 });
    }
    for (let k = 0; k < 8; k++) this.part(SPARK, x + rnd(-60, 60) * big, y + rnd(-60, 60) * big, 0, 0, rnd(0.6, 1.3), rnd(4, 8), '#ffffff', { g: 30 });
    this.ring(x, y, 10, 110 * big, 0.5, c2, 5);
    this.rings.push({ x, y, r0: 50, r1: 100, t: 0, life: 0.22, c, w: 0, glow: true });
  }

  // Makes a toy's picture at the size its capsule will show it, ahead of time (see Scene.warm).
  warmToy(toy) { const px = Math.round(SIZE[TIER[toy.rarity]] * this.ps); toySprite(toy.id, false, px); toySprite(toy.id, true, px); }

  // The player looks at another machine: the plain capsules still rolling or opening at the old one are dropped
  // (their yen is already in the wallet). An ULTRA RARE or SECRET that is being shown off finishes its show.
  leave() {
    this.pops = this.pops.filter((p) => p.big && p.popped);
    this.floats.length = 0;
  }

  // A capsule leaves the chute at (x, y), lands near (tx, gy) and opens. mx = the machine's middle.
  pop(o) {
    if (this.pops.length >= MAX_POPS) { // never drop a rare one: push out the oldest plain capsule instead
      const k = this.pops.findIndex((q) => q.tier < 3);
      if (o.tier < 3 || k < 0) return false;
      this.pops.splice(k, 1);
    }
    const tier = o.tier; const size = SIZE[tier];
    // where the toy hangs: plain ones right above their capsule, rare ones up in front of the machine
    // (a "lite" UR is one of many in a row: it stays down by its capsule like an SSR)
    const big = tier >= 4 && !o.lite;
    const hx = big ? o.mx : o.tx;
    const hy = big ? (tier === 4 ? 258 : 232) : o.gy - (tier >= 3 ? 26 : 12) - size * 0.5;
    this.pops.push({
      hx, hy, big,
      ...o, t: -(o.delay || 0), popped: false, speed: o.speed || 1,
      r: 12 * CAP_S[tier], size, hang: HANG[tier] * (o.quick ? 0.6 : 1), wob: tier >= 3 ? 0.42 : 0.12,
      spin: rnd(-0.5, 0.5), seed: Math.random() * 10,
    });
    return true;
  }

  burst(p) {
    const { tier } = p; const x = p.tx; const y = p.gy - p.r; const c = RARITY[p.rarity].color;
    const dir = p.tx < p.mx ? -1 : 1;
    this.part(HALF, x, y - 3, dir * rnd(40, 90), rnd(-250, -170), 0.6, 1, c, { g: 620, vr: dir * rnd(6, 12), L: this.halfOf(tier, 'top') });
    this.part(HALF, x, y + 3, -dir * rnd(50, 100), rnd(-150, -90), 0.5, 1, c, { g: 620, vr: -dir * rnd(5, 10), L: this.halfOf(tier, 'bot') });
    for (let k = 0; k < 5 + tier * 2; k++) {
      const a = rnd(0, TAU); const v = rnd(50, 130 + tier * 20);
      this.part(DOT, x, y, Math.cos(a) * v, Math.sin(a) * v - 40, rnd(0.25, 0.5), rnd(2, 4), k % 2 ? c : '#ffffff', { g: 200, drag: 2.5 });
    }
    if (tier === 0) this.ring(x, y, 4, 20, 0.22, '#ffffff', 3);
    else { this.ring(x, y, 8, 30 + tier * 13, 0.4, c, 5 + tier); this.sparkle(x, y, c, 2 + tier * 3, 90 + tier * 30); }
    if (tier >= 2) {
      for (let k = 0; k < tier * 2; k++) { const a = rnd(-Math.PI, 0); const v = rnd(120, 260); this.part(STAR, x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.6, 1), rnd(0.5, 0.9), c, { g: 420, drag: 1, r: rnd(0, TAU), vr: rnd(-8, 8) }); }
      this.confetti(x, y, tier * 4, 200 + tier * 30, [c, '#ffffff', light(c, 0.5)]);
    }
    if (tier >= 3) { this.ring(x, y, 10, 84, 0.5, '#ffffff', 5); if (!p.calm) this.flashNow(0.13 + (tier - 3) * 0.16, light(c, 0.6)); }
    if (p.big) { this.ring(p.hx, p.hy, 20, 230, 0.75, c, 12); this.ring(p.hx, p.hy, 10, 170, 0.6, '#ffffff', 6); this.shake(tier === 4 ? 5 : 8, tier === 4 ? 0.4 : 0.95); this.confetti(x, y, 24, 330); }
    if (tier >= 5) {
      for (let k = 0; k < 3; k++) this.rings.push({ x: p.hx, y: p.hy, r0: 20, r1: 300 + k * 70, t: -k * 0.12, life: 0.9, c, w: 10, rainbow: true });
      this.shower = 2.6; this.showerX = p.hx;
      this.flashNow(0.7, '#ffffff');
    }
    if (p.holo) { this.sparkle(p.hx, p.hy, '#ffffff', 8, 140); this.ring(x, y, 10, 90, 0.5, '#ffffff', 4, true); }
    if (p.showYen) this.float(`+¥${fmt(p.yen)}`, p.hx + p.size * 0.05, p.hy - p.size * 0.62 - 4, YEN_SIZE[tier], tier >= 3 ? c : '#ffe14d', 0.7 + p.hang * 0.7);
  }

  update(dt, view) {
    this.t += dt;
    // pops
    for (let k = this.pops.length - 1; k >= 0; k--) {
      const p = this.pops[k];
      p.t += dt * (p.t < 0 ? 1 : p.speed);
      if (p.t < 0) continue;
      const tPop = T_ROLL + p.wob;
      if (!p.popped && p.t >= tPop) { p.popped = true; this.burst(p); }
      if (p.popped) {
        const tp = p.t - tPop;
        if (p.tier >= 3 && Math.random() < dt * (p.big ? 26 : 8)) this.part(SPARK, p.hx + rnd(-0.7, 0.7) * p.size, p.hy + rnd(-0.7, 0.7) * p.size, 0, -20, rnd(0.3, 0.6), rnd(3, 7), p.tier === 5 ? pick(RAINBOW) : '#ffffff');
        else if (p.holo && Math.random() < dt * 8) this.part(SPARK, p.hx + rnd(-0.6, 0.6) * p.size, p.hy + rnd(-0.6, 0.6) * p.size, 0, -20, 0.4, rnd(3, 5), pick(RAINBOW));
        if (tp > T_RISE + p.hang + T_OUT) this.pops.splice(k, 1);
      }
    }
    let dim = 0;
    for (const p of this.pops) if (p.popped && p.big) { const tp = p.t - T_ROLL - p.wob; if (tp < T_RISE + p.hang) dim = Math.max(dim, p.tier === 5 ? 0.62 : 0.4); }
    this.dim += (dim - this.dim) * (1 - Math.exp(-dt * 9));
    // particles
    const P = this.p;
    for (let k = P.length - 1; k >= 0; k--) {
      const p = P[k];
      p.t += dt;
      if (p.t >= p.life) { P[k] = P[P.length - 1]; P.pop(); continue; }
      if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      if (p.fl && p.y > p.fl && p.vy > 0) { p.y = p.fl; p.vy *= -0.45; p.vx *= 0.7; p.vr *= 0.6; }
    }
    if (this.ow >= P.length) this.ow = 0;
    for (let k = this.rings.length - 1; k >= 0; k--) { const r = this.rings[k]; r.t += dt; if (r.t >= r.life) this.rings.splice(k, 1); }
    for (let k = this.floats.length - 1; k >= 0; k--) { const f = this.floats[k]; f.t += dt; f.y -= dt * (26 + 40 * Math.max(0, 1 - f.t * 3)); if (f.t >= f.life) this.floats.splice(k, 1); }
    for (let k = this.rockets.length - 1; k >= 0; k--) {
      const r = this.rockets[k];
      r.t += dt; r.y -= dt * 420; r.x += r.vx * dt;
      if (Math.random() < dt * 50) this.part(SPARK, r.x, r.y + 6, rnd(-10, 10), 60, 0.3, 3.5, r.c);
      if (r.y <= r.ty) { this.boom(r.x, r.y, r.c); this.rockets.splice(k, 1); }
    }
    if (this.shower > 0) {
      this.shower -= dt;
      const n = Math.random() < dt * 70 ? 2 : 0;
      for (let k = 0; k < n; k++) this.part(Math.random() < 0.5 ? SPARK : CONF, this.showerX + rnd(-0.5, 0.5) * view.W, view.top - 10, rnd(-20, 20), rnd(120, 220), 2.4, rnd(4, 7), pick(RAINBOW), { r: rnd(0, TAU), vr: rnd(-8, 8), g: 20 });
    }
    this.flash *= Math.exp(-dt * 5.5);
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      const a = this.shakeAmp * (this.shakeT / this.shakeLen) ** 1.3;
      this.sx = Math.sin(this.t * 71) * a; this.sy = Math.cos(this.t * 93) * a * 0.8;
      if (this.shakeT === 0) this.shakeAmp = 0;
    } else { this.sx = 0; this.sy = 0; }
  }

  // FEVER: confetti falls from the top of the view.
  rain(dt, view, rate = 34) {
    let n = rate * dt; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    for (let k = 0; k < n; k++) this.part(CONF, view.x + rnd(0, view.W), view.top - 8, rnd(-30, 30), rnd(90, 190), 3.2, rnd(4, 7.5), pick(PARTY), { r: rnd(0, TAU), vr: rnd(-8, 8), g: 30 });
  }

  // ---------- drawing ----------
  // T = the context's transform, { a: device pixels per unit, e, f }. Sprites that are at their own size and not
  // turning are copied onto whole pixels with no filtering (copy), which is what keeps a busy screen cheap.
  copy(ctx, T, img, x, y) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(img, Math.round(T.e + x * T.a - img.width / 2), Math.round(T.f + y * T.a - img.height / 2));
    ctx.setTransform(T.a, 0, 0, T.a, T.e, T.f);
  }
  // The SSR starburst: flat wedges in two tones, long and short, as two frames (the second turned by one wedge)
  // at the exact size. Blinking between the two copies costs a fraction of filling or turning the shape.
  burstOf(c, r) {
    const key = `${c}|${Math.round(r * this.ps)}`;
    if (this.bursts[key]) return this.bursts[key];
    const n = 14; const c2 = light(c, 0.55);
    const frame = (turn) => makeLayer(-r, -r, r * 2, r * 2, this.ps, (g) => {
      const halo = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.8);
      halo.addColorStop(0, rgba(c, 0.6)); halo.addColorStop(1, rgba(c, 0));
      g.fillStyle = halo; g.fillRect(-r, -r, r * 2, r * 2);
      for (let k = 0; k < n; k++) {
        const a = ((k + turn) / n) * TAU; const w = (TAU / n) * 0.3; const q = (k + turn) % 2 ? r * 0.74 : r;
        g.fillStyle = rgba((k + turn) % 2 ? c2 : c, (k + turn) % 2 ? 0.5 : 0.62);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * q, Math.sin(a - w) * q); g.lineTo(Math.cos(a + w) * q, Math.sin(a + w) * q); g.closePath(); g.fill();
      }
    });
    return (this.bursts[key] = [frame(0), frame(1)]);
  }

  drawCapsule(ctx, T, p) {
    const u = clamp(p.t / T_ROLL);
    const x = lerp(p.x, p.tx, outQuad(u));
    let y;
    if (u < 0.36) y = lerp(p.y, p.gy - p.r, (u / 0.36) ** 2);
    else if (u < 0.74) { const q = (u - 0.36) / 0.38; y = p.gy - p.r - 16 * 4 * q * (1 - q); } else { const q = (u - 0.74) / 0.26; y = p.gy - p.r - 5 * 4 * q * (1 - q); }
    let rot = ((x - p.x) / p.r) * 0.9 + p.spin; let sc = 1;
    let ox = 0;
    if (p.t > T_ROLL) { // the wobble before it opens; rare capsules also swell and rattle
      const w = (p.t - T_ROLL) / p.wob;
      rot += Math.sin(w * TAU * (p.tier >= 3 ? 4 : 1.5)) * 0.3 * (p.tier >= 3 ? w : 1);
      if (p.tier >= 3) { sc = 1 + 0.16 * w * w; ox = Math.sin(w * 60) * 1.6 * w; }
    }
    ctx.fillStyle = 'rgba(5,2,18,.34)';
    ctx.beginPath(); ctx.ellipse(x, p.gy + 1, p.r * 0.95, p.r * 0.26, 0, 0, TAU); ctx.fill();
    if (p.tier >= 3 && p.t > T_ROLL) {
      const G = this.glowOf(RARITY[p.rarity].color).c; const gs = p.r * (3 + 3 * (p.t - T_ROLL) / p.wob);
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(G, x - gs, y - gs, gs * 2, gs * 2); ctx.globalCompositeOperation = 'source-over';
    }
    if (sc === 1) { // rolling at full size: one frame of the strip
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawFrame(ctx, this.atlasOf(p.tier), rot, T.e + x * T.a, T.f + y * T.a);
      ctx.setTransform(T.a, 0, 0, T.a, T.e, T.f);
      return;
    }
    const S = this.caps[p.tier]; const L = S.full;
    const c = Math.cos(rot) * sc; const s = Math.sin(rot) * sc;
    ctx.save(); ctx.transform(c, s, -s, c, x + ox, y);
    ctx.drawImage(L.c, L.x, L.y, L.w, L.h);
    ctx.restore();
    ctx.drawImage(S.shine.c, x + ox + S.shine.x * sc, y + S.shine.y * sc, S.shine.w * sc, S.shine.h * sc);
  }

  drawToy(ctx, T, p) {
    const tp = p.t - T_ROLL - p.wob;
    const rise = outCubic(clamp(tp / T_RISE));
    const out = clamp((tp - T_RISE - p.hang) / T_OUT);
    const a = 1 - out * out;
    let sc = outBack(clamp(tp / 0.26), 2.4);
    if (p.big) sc *= (1 + 0.03 * Math.sin(tp * 9)) * (1 - 0.12 * out);
    const x = lerp(p.tx, p.hx, rise);
    const y = lerp(p.gy - p.r, p.hy, rise) + Math.sin(tp * 5 + p.seed) * 2 - out * out * 46;
    const size = p.size * sc; const c = RARITY[p.rarity].color;
    // behind the toy: a starburst for SSR and up (the big ones get soft rays and a glow)
    if (p.big) {
      ctx.globalCompositeOperation = 'lighter';
      const G = this.glowOf(c).c; const gs = size * 1.2;
      ctx.globalAlpha = a * 0.9; ctx.drawImage(G, x - gs, y - gs, gs * 2, gs * 2);
      const R = this.rays[p.tier].c; const rs = size * (p.tier === 5 ? 2.5 : 1.7);
      ctx.globalAlpha = a * 0.85;
      ctx.save(); ctx.translate(x, y); ctx.rotate(tp * (p.tier === 5 ? 0.9 : 0.6) + p.seed);
      ctx.drawImage(R, -rs, -rs, rs * 2, rs * 2);
      if (p.tier === 5) { ctx.rotate(-tp * 1.6); ctx.globalAlpha = a * 0.5; ctx.drawImage(R, -rs * 0.7, -rs * 0.7, rs * 1.4, rs * 1.4); }
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    } else if (p.tier >= 3) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * Math.min(1, tp * 6);
      this.copy(ctx, T, this.burstOf(c, p.size * 0.98)[Math.floor(tp * 9) % 2].c, x, y);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (p.holo) {
      const H = this.holoRing.c; const hs = size * 0.74;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.imageSmoothingEnabled = p.big;
      ctx.save(); ctx.translate(x, y); ctx.rotate(tp * 2.4); ctx.drawImage(H, -hs, -hs, hs * 2, hs * 2); ctx.restore();
      ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true;
    }
    ctx.globalAlpha = a;
    const spx = Math.round(p.size * T.a);
    const spr = toySprite(p.toy, p.holo, spx) || (p.holo ? toySprite(p.toy, false, spx) : null);
    const tilt = p.big ? Math.sin(tp * 6) * 0.05 : 0;
    if (!spr) { ctx.beginPath(); ctx.arc(x, y, size * 0.3, 0, TAU); ctx.fillStyle = c; ctx.fill(); ink(ctx, 3); }
    else if (sc === 1 && !tilt) this.copy(ctx, T, spr, x, y);
    else if (!tilt) ctx.drawImage(spr, x - size / 2, y - size / 2, size, size);
    else { ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.drawImage(spr, -size / 2, -size / 2, size, size); ctx.restore(); }
    if (p.isNew) {
      const q = outBack(clamp((tp - 0.12) / 0.2), 3);
      if (q > 0) {
        const L = this.newTag; const k = q * (0.8 + p.tier * 0.14);
        ctx.save(); ctx.translate(x + size * 0.36, y - size * 0.36); ctx.rotate(0.2 + Math.sin(tp * 8) * 0.06); ctx.scale(k, k);
        ctx.drawImage(L.c, L.x, L.y, L.w, L.h); ctx.restore();
      }
    }
    if (p.starUp) {
      const L = this.starL; const n = p.starUp;
      for (let k = 0; k < n; k++) {
        const q = outBack(clamp((tp - 0.1 - k * 0.07) / 0.2), 3);
        if (q <= 0) continue;
        const sx = x + (k - (n - 1) / 2) * 15; const sy = y + size * 0.48 + 4 - Math.abs(k - (n - 1) / 2) * 1.5;
        ctx.drawImage(L.c, sx + L.x * q, sy + L.y * q, L.w * q, L.h * q);
      }
    }
    ctx.globalAlpha = 1;
  }

  // view: { x (world x of the left edge), W, top }
  draw(ctx, view, T) {
    if (this.dim > 0.01) { ctx.fillStyle = `rgba(6,3,22,${this.dim})`; ctx.fillRect(view.x - 20, -20, view.W + 40, 560); }
    // rings
    for (const r of this.rings) {
      if (r.t < 0) continue;
      const u = r.t / r.life; const rad = lerp(r.r0, r.r1, outCubic(u));
      ctx.imageSmoothingEnabled = rad > 110; // small soft sprites do not need filtering, and it is much cheaper without
      ctx.globalCompositeOperation = 'lighter';
      if (r.glow) {
        ctx.globalAlpha = (1 - u) * 0.8;
        ctx.drawImage(this.glowOf(r.c).c, r.x - rad, r.y - rad, rad * 2, rad * 2);
        continue;
      }
      const S = this.shockOf(r.rainbow ? 'rainbow' : r.c).c;
      ctx.globalAlpha = Math.min(1, (1 - u) ** 1.4 * (0.55 + r.w * 0.08));
      if (r.rainbow) { ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(u * 2.2); ctx.drawImage(S, -rad, -rad, rad * 2, rad * 2); ctx.restore(); }
      else ctx.drawImage(S, r.x - rad, r.y - rad, rad * 2, rad * 2);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
    // capsules still rolling first, then open toys (rarest on top)
    for (const p of this.pops) if (!p.popped && p.t >= 0) this.drawCapsule(ctx, T, p);
    for (let tier = 0; tier <= 5; tier++) for (const p of this.pops) if (p.popped && p.tier === tier) this.drawToy(ctx, T, p);

    // flat particles, one path per color: dots and confetti (they shrink away instead of fading)
    const by = this.by || (this.by = new Map());
    for (const list of by.values()) list.length = 0;
    for (const p of this.p) if (p.k === DOT || p.k === CONF) { let l = by.get(p.c); if (!l) by.set(p.c, l = []); l.push(p); }
    for (const [color, list] of by) {
      if (!list.length) continue;
      ctx.fillStyle = color; ctx.beginPath();
      for (const p of list) {
        const u = p.t / p.life;
        if (p.k === DOT) { const r = p.s * (1 - u * u); ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, TAU); continue; }
        const q = u > 0.8 ? (1 - u) * 5 : 1; const hw = p.s * 0.5 * q; const hh = p.s * 0.32 * q * Math.cos(p.r * 1.7 + p.s);
        const c = Math.cos(p.r); const s = Math.sin(p.r);
        ctx.moveTo(p.x - c * hw + s * hh, p.y - s * hw - c * hh); ctx.lineTo(p.x + c * hw + s * hh, p.y + s * hw - c * hh);
        ctx.lineTo(p.x + c * hw - s * hh, p.y + s * hw + c * hh); ctx.lineTo(p.x - c * hw - s * hh, p.y - s * hw + c * hh); ctx.closePath();
      }
      ctx.fill();
    }
    // sprites: stars, coins, capsule halves
    ctx.imageSmoothingEnabled = false;
    for (const p of this.p) {
      if (p.k !== STAR && p.k !== COIN && p.k !== HALF) continue;
      const u = p.t / p.life;
      if (p.k === HALF) { // a frame of the half's strip, copied onto whole pixels
        ctx.globalAlpha = 1 - u * u * u;
        ctx.setTransform(1, 0, 0, 1, 0, 0); drawFrame(ctx, p.L, p.r, T.e + p.x * T.a, T.f + p.y * T.a); ctx.setTransform(T.a, 0, 0, T.a, T.e, T.f);
        continue;
      }
      // stars and coins spin by flipping, which needs no rotation
      const L = p.k === STAR ? this.starL : this.coinL; const flip = Math.abs(Math.cos(p.r)) * 0.85 + 0.15;
      const q = p.s * (p.k === STAR && u > 0.7 ? (1 - u) / 0.3 : 1);
      ctx.globalAlpha = p.k === COIN && u > 0.8 ? (1 - u) * 5 : 1;
      ctx.drawImage(L.c, p.x + L.x * q * flip, p.y + L.y * q, L.w * q * flip, L.h * q);
    }
    // glowing particles
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.p) {
      if (p.k !== SPARK && p.k !== STREAK) continue;
      const u = p.t / p.life;
      if (p.k === SPARK) {
        const s = p.s * (1 - u * u) * (0.6 + 0.4 * Math.sin(p.t * 22 + p.s * 9)) * 1.9;
        ctx.globalAlpha = 1; ctx.drawImage(this.sparkOf(p.c).c, p.x - s, p.y - s, s * 2, s * 2);
      } else {
        const tw = u > 0.55 ? 0.55 + 0.45 * Math.sin(p.t * 40 + p.x) : 1;
        ctx.globalAlpha = (1 - u * u) * tw; ctx.strokeStyle = p.c; ctx.lineWidth = p.s * (1 - u * 0.5); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.1, p.y - p.vy * 0.1); ctx.stroke();
        ctx.drawImage(this.glowOf(p.c).c, p.x - 9, p.y - 9, 18, 18);
      }
    }
    for (const r of this.rockets) { ctx.globalAlpha = 1; ctx.drawImage(this.glowOf(r.c).c, r.x - 10, r.y - 10, 20, 20); ctx.fillStyle = '#ffffff'; ctx.fillRect(r.x - 1, r.y - 4, 2, 9); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // yen numbers (already drawn into their own little canvases)
    for (const f of this.floats) {
      const u = f.t / f.life; const k = outBack(clamp(f.t / 0.16), 2.6); const L = f.L;
      ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
      if (k === 1) this.copy(ctx, T, L.c, f.x, f.y);
      else { ctx.imageSmoothingEnabled = true; ctx.drawImage(L.c, f.x + L.x * k, f.y + L.y * k, L.w * k, L.h * k); ctx.imageSmoothingEnabled = false; }
    }
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
  }
}
export { INK };
