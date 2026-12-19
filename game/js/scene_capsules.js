// Capsules: the two-tone sphere sprites, and the pile that tumbles inside a machine's window (circle physics).
import { INK, TAU, makeLayer, dark, light, ink, rng } from './scene_util.js';

const CLEAR = '#f4f1ff'; // the see-through half

// Sprites of one capsule color at radius r: whole, top half, bottom half, and the fixed highlight.
export function capsuleLayers(color, r, ps, base = CLEAR) {
  const pad = 3;
  const half = (g, top) => { g.beginPath(); g.arc(0, 0, r, top ? Math.PI : 0, top ? TAU : Math.PI); g.closePath(); };
  const paint = (g, top, withLine = true) => {
    const fill = top ? color : base;
    g.save();
    half(g, top); g.fillStyle = dark(fill, top ? 0.26 : 0.2); g.fill(); g.clip();
    g.beginPath(); g.arc(-r * 0.16, -r * 0.2, r * 0.98, 0, TAU); g.fillStyle = fill; g.fill();
    if (top) { g.beginPath(); g.arc(-r * 0.3, -r * 0.42, r * 0.62, 0, TAU); g.fillStyle = light(fill, 0.22); g.fill(); }
    else { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(-r, 0, r * 2, r * 0.2); }
    g.restore();
    if (withLine) { half(g, top); ink(g, Math.max(1.8, r * 0.19)); }
  };
  const box = (draw) => makeLayer(-r - pad, -r - pad, (r + pad) * 2, (r + pad) * 2, ps, draw);
  return {
    r,
    full: box((g) => {
      paint(g, false, false); paint(g, true, false);
      g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); ink(g, Math.max(1.4, r * 0.14));
      g.beginPath(); g.arc(0, 0, r, 0, TAU); ink(g, Math.max(1.8, r * 0.19));
    }),
    top: box((g) => paint(g, true)),
    bot: box((g) => paint(g, false)),
    shine: box((g) => {
      g.save(); g.translate(-r * 0.4, -r * 0.46); g.rotate(-0.7);
      g.fillStyle = 'rgba(255,255,255,.92)';
      g.beginPath(); g.ellipse(0, 0, r * 0.34, r * 0.16, 0, 0, TAU); g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.beginPath(); g.arc(r * 0.05, -r * 0.68, r * 0.08, 0, TAU); g.fill();
    }),
  };
}

// One capsule sprite turned to n angles in a strip, highlight included. Drawing a tumbling capsule is then a
// plain copy of one frame onto whole pixels, which a browser without a graphics card does ten times faster
// than a rotated sprite. S = capsuleLayers(...) made at `ps` device pixels per unit.
// part: 'full' (with the highlight), or 'top' / 'bot' for the halves of a capsule that has popped open.
export function capsuleAtlas(S, n = 32, part = 'full') {
  const size = S.full.c.width;
  const c = document.createElement('canvas'); c.width = size * n; c.height = size;
  const g = c.getContext('2d');
  for (let k = 0; k < n; k++) {
    g.setTransform(1, 0, 0, 1, k * size + size / 2, size / 2);
    g.save(); g.beginPath(); g.rect(-size / 2, -size / 2, size, size); g.clip();
    g.rotate((k / n) * TAU); g.drawImage(S[part].c, -size / 2, -size / 2); g.restore();
    if (part === 'full') g.drawImage(S.shine.c, -size / 2, -size / 2);
  }
  return { c, size, n };
}
// Copies the frame nearest to angle `a`, centered on device pixel (dx, dy). The context must be untransformed.
export function drawFrame(ctx, A, a, dx, dy) {
  const f = ((Math.round((a / TAU) * A.n) % A.n) + A.n) % A.n; const h = A.size >> 1;
  ctx.drawImage(A.c, f * A.size, 0, A.size, A.size, Math.round(dx) - h, Math.round(dy) - h, A.size, A.size);
}

// The pile of capsules in a window. Box is the inside of the window in the machine's local units.
export class Tumbler {
  constructor(seed, box, n = 17, r = 12) {
    this.box = box; this.n = n; this.r = r;
    const R = rng(seed * 977 + 13);
    this.x = new Float32Array(n); this.y = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.a = new Float32Array(n); this.va = new Float32Array(n);
    this.col = new Uint8Array(n);
    this.R = R;
    const perRow = Math.max(1, Math.floor((box.w - 4) / (r * 2)));
    for (let k = 0; k < n; k++) {
      const row = Math.floor(k / perRow); const c = k % perRow;
      this.x[k] = box.x + r + 2 + c * r * 2 + (row % 2 ? r * 0.6 : 0) + R.range(-1, 1);
      this.y[k] = box.y + box.h - r - row * r * 1.9 - R.range(0, 2);
      this.a[k] = R.range(0, TAU);
      this.col[k] = k % 3;
    }
    // Shuffle the colors so the rows are not striped.
    for (let k = n - 1; k > 0; k--) { const j = R.int(0, k); const t = this.col[k]; this.col[k] = this.col[j]; this.col[j] = t; }
    this.awake = 1;
    for (let k = 0; k < 150; k++) this.update(1 / 60);
  }

  // The crank stirs the pile: everything jumps, with a swirl around the middle.
  kick(power = 1) {
    const b = this.box; const cx = b.x + b.w / 2; const R = this.R;
    for (let k = 0; k < this.n; k++) {
      const dx = (this.x[k] - cx) / (b.w / 2);
      this.vy[k] -= power * R.range(90, 230);
      this.vx[k] += power * (R.range(-90, 90) - dx * 60);
      this.va[k] += R.range(-9, 9) * power;
    }
    this.awake = 1.2;
  }

  update(dt) {
    if (this.awake <= 0) return;
    const { n, r, box: b, x, y, vx, vy, a, va } = this;
    const steps = 3; const h = Math.min(dt, 1 / 30) / steps;
    const x0 = b.x + r; const x1 = b.x + b.w - r; const y0 = b.y + r; const y1 = b.y + b.h - r;
    const d2 = r * r * 4;
    let fast = 0;
    for (let s = 0; s < steps; s++) {
      for (let k = 0; k < n; k++) {
        vy[k] += 780 * h;
        vx[k] *= 0.996; vy[k] *= 0.998;
        x[k] += vx[k] * h; y[k] += vy[k] * h; a[k] += va[k] * h;
        if (x[k] < x0) { x[k] = x0; vx[k] = Math.abs(vx[k]) * 0.42; }
        else if (x[k] > x1) { x[k] = x1; vx[k] = -Math.abs(vx[k]) * 0.42; }
        if (y[k] < y0) { y[k] = y0; vy[k] = Math.abs(vy[k]) * 0.3; }
        else if (y[k] > y1) {
          y[k] = y1; vy[k] = -Math.abs(vy[k]) * 0.34; vx[k] *= 0.93;
          va[k] = va[k] * 0.8 + (vx[k] / r) * 0.2; // rolling on the floor
        }
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const dx = x[j] - x[i]; const dy = y[j] - y[i];
          const q = dx * dx + dy * dy;
          if (q >= d2 || q === 0) continue;
          const d = Math.sqrt(q); const nx = dx / d; const ny = dy / d;
          const push = (r * 2 - d) * 0.5;
          x[i] -= nx * push; y[i] -= ny * push; x[j] += nx * push; y[j] += ny * push;
          const rel = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
          if (rel < 0) {
            const imp = -rel * 0.62; // (1 + restitution) / 2
            vx[i] -= nx * imp; vy[i] -= ny * imp; vx[j] += nx * imp; vy[j] += ny * imp;
            const tang = ((vx[j] - vx[i]) * -ny + (vy[j] - vy[i]) * nx) * 0.02;
            va[i] += tang; va[j] += tang;
          }
        }
      }
    }
    for (let k = 0; k < n; k++) {
      va[k] *= 0.985;
      const sp = Math.abs(vx[k]) + Math.abs(vy[k]);
      if (sp > fast) fast = sp;
      if (sp < 9) { vx[k] *= 0.8; vy[k] *= 0.9; va[k] *= 0.8; }
    }
    if (fast < 16) this.awake -= dt; else this.awake = Math.max(this.awake, 0.5);
  }

  // sprites: the three capsule color sprite sets of this machine. With atlases and T (the context's transform,
  // which must be a whole-pixel translate at the atlases' own scale) the capsules are plain frame copies.
  draw(ctx, sprites, atlases, T) {
    const { n, x, y, a } = this;
    if (atlases && T) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let k = 0; k < n; k++) drawFrame(ctx, atlases[this.col[k]], a[k], T.e + x[k] * T.a, T.f + y[k] * T.d);
      ctx.setTransform(T.a, 0, 0, T.d, T.e, T.f);
      return;
    }
    for (let k = 0; k < n; k++) {
      const L = sprites[this.col[k]].full;
      const c = Math.cos(a[k]); const s = Math.sin(a[k]);
      ctx.save();
      ctx.transform(c, s, -s, c, x[k], y[k]);
      ctx.drawImage(L.c, L.x, L.y, L.w, L.h);
      ctx.restore();
      const S = sprites[this.col[k]].shine;
      ctx.drawImage(S.c, x[k] + S.x, y[k] + S.y, S.w, S.h);
    }
  }
}

// A still back row of dimmer capsules, baked into the window so it looks full.
export function drawBackRow(g, box, colors, seed, r = 11) {
  const R = rng(seed * 31 + 7);
  const cols = Math.floor(box.w / (r * 1.7));
  for (let row = 2; row >= 0; row--) {
    for (let c = 0; c <= cols; c++) {
      const x = box.x + c * r * 1.75 + (row % 2 ? r * 0.8 : 0) + R.range(-2, 2);
      const y = box.y + box.h - r * 0.7 - row * r * 1.55 - R.range(0, 5) - 34;
      const col = dark(R.pick(colors), 0.52);
      const rot = R.range(0, TAU);
      g.save(); g.translate(x, y); g.rotate(rot);
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = dark('#cfc8ee', 0.5); g.fill();
      g.beginPath(); g.arc(0, 0, r, Math.PI, TAU); g.closePath(); g.fillStyle = col; g.fill();
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      g.restore();
    }
  }
}
