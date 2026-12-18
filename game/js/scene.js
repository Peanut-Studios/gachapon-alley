// STUB of the alley scene: the real one is being built against docs/ARCHITECTURE.md ("Scene").
// It keeps the page running: a dark backdrop and the right hit areas.
import { THEME } from './data.js';

export class Scene {
  constructor(canvas, game) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.game = game; this.resize(); }
  setGame(game) { this.game = game; }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  handle() {}
  update() {}
  draw() {
    const c = this.ctx;
    c.fillStyle = THEME.night; c.fillRect(0, 0, this.w, this.h);
    c.fillStyle = THEME.pink; c.font = '20px sans-serif'; c.textAlign = 'center';
    c.fillText(`machine ${this.game.s.focus + 1} (scene stub)`, this.w / 2, this.h / 2);
  }
  hit(x, y) { return Math.abs(x - this.w / 2) < 80 && Math.abs(y - this.h / 2) < 80 ? 'crank' : null; }
}
