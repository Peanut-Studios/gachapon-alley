// The alley canvas: a night street of capsule machines. docs/ARCHITECTURE.md ("Scene") is the contract.
// This file is the conductor: sizes, the camera, which events become which effects, the draw order, hit areas.
// The art lives in scene_backdrop.js (sky, city, street), scene_wall.js (wall, neon, lanterns),
// scene_machine.js (machines, lucky cats), scene_capsules.js (capsules) and scene_fx.js (pops, particles).
// The scene only reads the game. It never changes it.
import { SERIES, fmt } from './data.js';
import { G, Machine, MachineKit } from './scene_machine.js';
import { capsuleAtlas } from './scene_capsules.js';
import { Backdrop, V, GROUND } from './scene_backdrop.js';
import { Wall } from './scene_wall.js';
import { Fx, TIER } from './scene_fx.js';
import { clamp, light, lum } from './scene_util.js';

const K_FOCUS = 0.95; // the focused machine is about 60% of the canvas height
const K_SIDE = 0.86;
const POPS_PER_SEC = 12; // capsules animated per second on the focused machine (rare ones always get through)
const RARE_PER_SEC = 3; // of those, SSR / HOLO / star-up pops (UR, SECRET and new toys are never skipped)
const FOLD_EVERY = 0.3; // seconds: the rest are summed into one floating yen number
const SIDE = { x: 112, y: 372, w: 224, h: 386 }; // a side machine's own canvas: its box around the feet
const rnd = (a, b) => a + Math.random() * (b - a);
const FIREWORK = ['#ff3d8b', '#2de2e6', '#ffe14d', '#9dff5a', '#ff9a3d', '#9b5cff'];

export class Scene {
  constructor(canvas, game) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.back = new Backdrop(); this.wall = new Wall(); this.fx = new Fx();
    this.t = 0; this.epoch = 0; this.ps = 0; this.SP = 290; this.W = 800; this.u = 1; this.dpr = 1; this.kit = null;
    this.lights = []; this.frame = 0; this.px = 1;
    this.plates = []; // the cached backdrop; FEVER blinks between two of them
    this.setGame(game);
    this.resize();
    // The neon and the machine cards are baked with the page fonts: bake again once they have loaded.
    const fonts = typeof document !== 'undefined' && document.fonts;
    if (fonts && fonts.load) {
      const again = () => this.rebake();
      Promise.all([fonts.load("20px 'Dela Gothic One'", 'ガチャ100円'), fonts.load("20px 'DotGothic16'", 'ガチャ100円')]).then(again, again);
    }
  }

  setGame(game) {
    this.game = game;
    this.machines = SERIES.map((_, i) => new Machine(i, game));
    this.cam = game.s.focus * this.SP;
    this.fever = game.feverOn ? 1 : 0;
    this.tokens = 3; this.rareTokens = 2; this.lastBig = -99; this.lastFlash = -99; this.fold = 0; this.foldT = 0; this.lane = 0; this.side = 1; this.tenK = 0;
    this.show = 0; this.showCd = 0; this.queue = [];
    this.focus = game.s.focus; this.jobs = [];
    this.fx.reset();
    this.warm();
  }

  // Sprites that are made the first time they are needed (a machine's capsule strips, the rarity capsules, the
  // toy pictures at their sizes) would each cost a frame right when a machine is first looked at. This queues
  // them instead: update() makes one per frame. Looking at another machine puts that machine's first.
  warm() {
    if (!this.kit) return;
    const g = this.game; const fx = this.fx; const jobs = [];
    const order = [g.s.focus, ...SERIES.map((_, i) => i).filter((i) => i !== g.s.focus).sort((a, b) => Math.abs(a - g.s.focus) - Math.abs(b - g.s.focus))];
    for (let tier = 0; tier < 6; tier++) jobs.push(() => fx.atlasOf(tier), () => fx.halfOf(tier, 'top'), () => fx.halfOf(tier, 'bot'));
    for (const i of order) {
      if (!g.s.machines[i].unlocked) continue;
      const m = this.machines[i];
      jobs.push(() => { m.ensure(this.kit, g, this.epoch); this.kit.catOf(i); });
      const strips = [];
      for (let c = 0; c < 3; c++) jobs.push(() => { if (!m.caps || m.atlas) return; strips[c] = capsuleAtlas(m.caps[c]); if (strips[0] && strips[1] && strips[2]) m.atlas = strips; });
      if (i === g.s.focus) for (const toy of SERIES[i].toys) jobs.push(() => fx.warmToy(toy));
    }
    this.jobs = jobs;
  }

  rebake() {
    if (!this.kit) return;
    this.epoch += 1;
    this.wall.build(this.ps, this.SP);
    this.fx.build(this.ps);
    this.warm();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect ? this.canvas.getBoundingClientRect() : { width: 0, height: 0 };
    const w = Math.max(1, r.width || this.canvas.clientWidth || 800); const h = Math.max(1, r.height || this.canvas.clientHeight || 500);
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const pw = Math.round(w * dpr); const ph = Math.round(h * dpr);
    if (this.canvas.width !== pw) this.canvas.width = pw;
    if (this.canvas.height !== ph) this.canvas.height = ph;
    this.w = w; this.h = h; this.dpr = dpr;
    this.u = h / V; this.W = w / this.u;
    const ps = this.u * dpr; this.px = ps;
    const SP = Math.round(clamp(this.W * 0.42, 214, 290));
    const camAt = this.SP ? this.cam / this.SP : this.game.s.focus;
    if (ps !== this.ps) { this.ps = ps; this.kit = new MachineKit(ps * K_FOCUS); this.fx.build(ps); this.SP = 0; }
    if (SP !== this.SP) { this.SP = SP; this.wall.build(ps, SP); }
    this.cam = camAt * SP;
    this.back.build(this.W, ps, 7 * SP);
    if (this.jobs) this.warm();
  }

  // ---------- events ----------
  machineX(i) { return i * this.SP; }
  scaleOf(i) { return K_FOCUS - (K_FOCUS - K_SIDE) * clamp(Math.abs(i * this.SP - this.cam) / this.SP); }
  onScreen(i, pad = 100) { return Math.abs(i * this.SP - this.cam) < this.W / 2 + pad; }

  handle(events) {
    if (!events || !events.length) return;
    const g = this.game; const focus = g.s.focus; const fx = this.fx;
    let batch = 0;
    for (const e of events) {
      const m = e.machine !== undefined ? this.machines[e.machine] : null;
      switch (e.type) {
        case 'crank': m.crank(e.manual, e.count); break; // the dial turns, the capsules jump, the cat beckons
        case 'pull': {
          const tier = TIER[e.rarity] || 0;
          const rare = e.isNew || tier >= 3 || e.holo || e.starUp || e.tag === 'ten';
          // Only the machine you are looking at opens capsules. The others just keep turning; an ULTRA RARE or a
          // SECRET from one of them lights its sign for a moment (the page shows a small notice).
          if (e.machine !== focus) {
            if (tier >= 4 && this.onScreen(e.machine)) {
              const k = this.scaleOf(e.machine); const x = this.machineX(e.machine); const y = G.FEET + (G.MARQ.y + G.MARQ.h / 2) * k;
              const c = tier >= 5 ? '#ff3d8b' : '#ffe14d';
              fx.ring(x, y, 20, 112, 0.6, c, 7, tier >= 5); fx.sparkle(x, y, '#ffffff', 10, 150); fx.sparkle(x, y, c, 8, 110);
            }
            break;
          }
          // Who gets animated: SECRET, UR and new toys always; SSR, HOLO and star-ups a few a second;
          // plain capsules with what is left of the 12 a second. The rest only add to the summed number.
          const top = tier >= 4 || e.isNew || e.tag === 'ten';
          let shown = false;
          if (top || (rare && this.rareTokens >= 1) || (!rare && this.tokens >= 1)) {
            const k = K_FOCUS; const mx = this.machineX(focus);
            const delay = e.tag === 'ten' ? (this.tenK++) * 0.13 : Math.min(0.42, batch * 0.045);
            const lite = tier === 4 && !e.isNew && this.t - this.lastBig < 5;
            const calm = tier === 3 && this.t - this.lastFlash < 1.5;
            const busy = fx.pops.length;
            this.side = -this.side;
            const off = tier >= 4 && !lite ? rnd(18, 46) : tier >= 3 ? rnd(64, 150) : rnd(22, 150);
            shown = fx.pop({
              x: mx + G.CHUTE.x * k, y: G.FEET + G.CHUTE.y * k, tx: mx + this.side * off, gy: G.FEET + (tier >= 4 && !lite ? 24 : rnd(10, 34)), mx,
              tier, rarity: e.rarity, toy: e.toy, holo: e.holo, isNew: e.isNew, starUp: e.starUp, yen: e.yen,
              delay, lite, calm, quick: busy > 12, speed: busy > 20 ? 1.4 : 1, showYen: tier >= 3 || e.isNew || e.holo || busy < 4,
            });
            if (shown) {
              this.tokens -= 1; batch += 1;
              if (rare && !top) this.rareTokens -= 1;
              if (tier >= 4 && !lite) this.lastBig = this.t + delay;
              if (tier === 3 && !calm) this.lastFlash = this.t + delay;
              if (!(tier >= 3 || e.isNew || e.holo || busy < 4)) this.fold += e.yen;
            }
          }
          if (!shown) this.fold += e.yen;
          break;
        }
        case 'unlock': {
          m.startOpen();
          const x = this.machineX(e.machine);
          fx.flashNow(0.45, '#fff6c9'); fx.shake(3, 0.3);
          fx.confetti(x - 60, 300, 26, 320); fx.confetti(x + 60, 300, 26, 320);
          fx.ring(x, 250, 30, 260, 0.7, '#ffe14d', 8); fx.sparkle(x, 240, '#ffffff', 14, 240);
          break;
        }
        case 'upgrade': {
          if (!this.onScreen(e.machine)) break;
          const k = this.scaleOf(e.machine); const x = this.machineX(e.machine);
          const y = G.FEET + (e.track === 'helper' ? G.RAIL - 24 : e.track === 'value' ? G.WIN.y + 46 : G.LAMP_Y) * k;
          const c = e.track === 'helper' ? '#ffe14d' : e.track === 'value' ? '#2de2e6' : '#ff3d8b';
          fx.sparkle(x, y, c, 9, 130); fx.ring(x, y, 8, 60, 0.4, c, 4);
          if (e.track === 'helper' && e.level - (e.n || 1) <= 0) m.popCat();
          break;
        }
        case 'fever': {
          fx.flashNow(0.55, '#ffd0ea');
          const x0 = this.cam - this.W / 2;
          fx.confetti(x0 + this.W * 0.12, 420, 30, 430); fx.confetti(x0 + this.W * 0.88, 420, 30, 430);
          for (let k = 0; k < 3; k++) fx.rings.push({ x: this.cam, y: 250, r0: 30, r1: 380 + k * 90, t: -k * 0.12, life: 0.9, c: '#ff3d8b', w: 9, rainbow: true });
          break;
        }
        case 'goldenClaim': {
          const x = this.cam; this.tenK = 0;
          fx.coins(x, 230, e.kind === 'yen' ? 46 : 22, G.FEET + 6);
          fx.flashNow(0.3, '#ffe9a6');
          if (e.kind === 'yen' && e.yen) fx.float(`+¥${fmt(e.yen)}`, x, 200, 34, '#ffe14d', 1.8);
          break;
        }
        case 'set': {
          // SET: six rockets over the machine. FULL SET and RAINBOW SET: a longer show and a flash.
          const x = this.machineX(e.machine); const n = e.kind === 'rainbow' ? 22 : e.kind === 'full' ? 14 : 6;
          for (let k = 0; k < n; k++) this.queue.push({ at: this.t + k * 0.22, x: x + rnd(-110, 110) * (n > 6 ? 1.5 : 1), ty: rnd(64, 170) });
          if (n > 6) { this.show = Math.max(this.show, n * 0.22 + 1); fx.flashNow(0.45, '#ffe9a6'); }
          break;
        }
        case 'win': this.show = Math.max(this.show, 7); fx.flashNow(0.6); break;
        case 'complete': this.show = Math.max(this.show, 10); fx.flashNow(0.8); fx.shake(6, 0.6); break;
        default:
      }
    }
  }

  // ---------- time ----------
  update(dt) {
    dt = clamp(dt || 0, 0, 0.1);
    const g = this.game; const s = g.s; const fx = this.fx; const SP = this.SP;
    this.t += dt;
    if (s.focus !== this.focus) { // looking at another machine: the capsules still rolling at the old one are gone
      this.focus = s.focus; this.fold = 0; this.tenK = 0;
      fx.leave();
      this.warm();
    }
    if (this.jobs.length && dt < 0.03) this.jobs.shift()(); // one small piece of preparation per frame, never in a slow one
    const target = s.focus * SP;
    this.cam += (target - this.cam) * (1 - Math.exp(-dt * 6.5));
    if (Math.abs(target - this.cam) < 0.04) this.cam = target;
    this.fever += ((g.feverOn ? 1 : 0) - this.fever) * (1 - Math.exp(-dt * 7));
    this.tokens = Math.min(3, this.tokens + dt * POPS_PER_SEC);
    this.rareTokens = Math.min(2, this.rareTokens + dt * RARE_PER_SEC);
    for (let i = 0; i < this.machines.length; i++) this.machines[i].update(dt, g, this.onScreen(i));
    const view = { x: this.cam - this.W / 2, W: this.W, top: 0 };
    // the capsules nobody saw: one summed number by the chute
    this.foldT += dt;
    if (this.foldT >= FOLD_EVERY) {
      this.foldT = 0;
      if (this.fold > 0) { this.lane = 1 - this.lane; fx.float(`+¥${fmt(this.fold)}`, target + (this.lane - 0.5) * 104, G.FEET + (G.LAMP_Y - 8) * K_FOCUS, 15, '#ffe14d', 0.75); this.fold = 0; }
    }
    if (this.fever > 0.5) fx.rain(dt, view);
    // fireworks
    if (this.show > 0) {
      this.show -= dt; this.showCd -= dt;
      if (this.showCd <= 0) { this.showCd = rnd(0.12, 0.3); this.queue.push({ at: this.t, x: view.x + rnd(0.08, 0.92) * this.W, ty: rnd(56, 190) }); }
    }
    for (let k = this.queue.length - 1; k >= 0; k--) {
      const q = this.queue[k];
      if (q.at <= this.t) { fx.rocket(q.x, GROUND - 20, q.ty, FIREWORK[Math.floor(Math.random() * FIREWORK.length)]); this.queue.splice(k, 1); }
    }
    fx.update(dt, view);
  }

  // ---------- drawing ----------
  // Most of the picture holds still while the camera does: sky, city, wall, lit signs, street, reflections,
  // the light behind each machine, the vignette. paintStatic() draws all of that; draw() keeps it in one
  // opaque canvas (the "plate") and copies it each frame, then adds what moves. While the camera pans the
  // static parts are painted straight to the screen instead.
  paintStatic(c, list, env, ox, oy) {
    const px = this.px; const W = this.W; const SP = this.SP; const cam = this.cam; const s = this.game.s;
    const view = { x: cam - W / 2, W, top: 0 };
    const screen = () => c.setTransform(px, 0, 0, px, ox * px, oy * px);
    const world = () => c.setTransform(px, 0, 0, px, (ox - view.x) * px, oy * px);
    const lights = this.lights; lights.length = 0;
    screen(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    this.back.drawSky(c, cam);
    world();
    this.wall.drawStatic(c, view, env.hot, lights);
    for (const i of list) {
      const m = this.machines[i];
      if (s.machines[i].unlocked) lights.push({ x: i * SP - view.x, w: 170, color: lum(m.series.body) < 0.22 ? '#7d6bff' : light(m.series.body, 0.1), a: 0.3, h: 96 });
    }
    screen();
    this.back.drawGround(c, cam, lights);
    world();
    for (const i of list) {
      const m = this.machines[i]; const k = this.scaleOf(i); const x = i * SP;
      this.stateOf(i, env);
      m.drawHalo(c, x, k, env);
      c.fillStyle = 'rgba(5,2,18,.5)';
      c.beginPath(); c.ellipse(x, G.FEET + 1, 98 * k, 8 * k, 0, 0, Math.PI * 2); c.fill();
      if (m.refl) {
        c.globalAlpha = env.state === 'far' ? 0.25 : 0.9;
        c.drawImage(m.refl.c, x + m.refl.x * k, G.FEET + 3 + m.refl.y * k, m.refl.w * k, m.refl.h * k);
        c.globalAlpha = 1;
      }
    }
    screen();
    this.back.drawWet(c, cam);
    if (env.hot) this.back.drawBurst(c, s.focus * SP - view.x, env.phase);
    this.back.drawVignette(c);
  }

  stateOf(i, env) {
    const d = clamp(Math.abs(i * this.SP - this.cam) / this.SP);
    env.dim = d * 0.36 * (1 - this.fever * 0.55);
    env.state = this.game.s.machines[i].unlocked ? 'open' : i === env.next ? 'next' : 'far';
  }

  // A machine to the side: its cabinet holds still, so it is kept as a picture in a small canvas of its own
  // and copied from there. What moves (capsules, dial, lights, the cat) is drawn on top every frame, so a side
  // machine runs as smoothly as the one in the middle. A machine whose shutter is down or rolling up has no
  // such parts and is drawn whole into its canvas.
  drawSide(c, i, env, ox, oy) {
    const m = this.machines[i]; const px = this.px; const k = this.scaleOf(i);
    const cw = Math.ceil(SIDE.w * k * px); const ch = Math.ceil(SIDE.h * k * px);
    let S = m.side;
    if (!S || S.c.width !== cw || S.c.height !== ch) {
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      S = m.side = { c: cv, g: cv.getContext('2d'), key: '' };
    }
    const live = m.settled();
    const key = `${live}|${env.state}|${env.afford}|${env.dim.toFixed(2)}|${m.key}`;
    const moving = !live && ((m.opening && m.open < 1) || m.lockDrop || m.bump >= 0.02 || (env.state === 'next' && this.frame % 2 === 0)); // the price tag sways
    if (moving || key !== S.key) {
      S.key = key;
      S.g.setTransform(1, 0, 0, 1, 0, 0); S.g.clearRect(0, 0, cw, ch);
      S.g.setTransform(px, 0, 0, px, SIDE.x * k * px, (SIDE.y * k - G.FEET) * px);
      env.snap = 0;
      m.draw(S.g, 0, k, env, live ? 'base' : 'all');
    }
    const dx = Math.round((i * this.SP - this.cam + this.W / 2 - SIDE.x * k + ox) * px); const dy = Math.round((G.FEET - SIDE.y * k + oy) * px);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(S.c, dx, dy);
    if (live) { // on the same whole pixels as the picture under it
      c.setTransform(px, 0, 0, px, dx + SIDE.x * k * px, dy + (SIDE.y * k - G.FEET) * px);
      m.draw(c, 0, k, env, 'live');
    }
  }

  draw() {
    const c = this.ctx; const g = this.game; const s = g.s; const fx = this.fx; const back = this.back;
    const W = this.W; const SP = this.SP; const cam = this.cam; const t = this.t; const fever = this.fever;
    const px = this.px = this.u * this.dpr;
    const view = { x: cam - W / 2, W, top: 0 };
    const ox = fx.sx; const oy = fx.sy; // screen shake
    const screen = () => c.setTransform(px, 0, 0, px, ox * px, oy * px);
    const world = () => c.setTransform(px, 0, 0, px, (ox - view.x) * px, oy * px);
    this.frame += 1;

    // which machines are in view, far ones first so the focused one is drawn last
    const next = g.nextMachine();
    const env = { t, fever, game: g, kit: this.kit, dim: 0, state: 'open', next, afford: next >= 0 && s.yen >= g.machineCost(next), hot: fever > 0.5, phase: fever > 0.5 ? Math.floor(t * 4) % 2 : 0, snap: 0 };
    const list = [];
    for (let i = 0; i < this.machines.length; i++) if (this.onScreen(i, 110)) list.push(i);
    list.sort((a, b) => Math.abs(b * SP - cam) - Math.abs(a * SP - cam));
    let key = `${cam}|${env.hot}|${env.afford}|${this.epoch}|${back.key}`;
    for (const i of list) {
      const m = this.machines[i];
      m.ensure(this.kit, g, this.epoch);
      key += `|${i}${s.machines[i].unlocked ? (m.open >= 1 ? 'o' : 'r') : i === next ? 'n' : 'f'}${m.key}`;
    }

    const still = cam === s.focus * SP;
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (still) {
      let P = this.plates[env.phase];
      if (!P) { const pc = document.createElement('canvas'); P = this.plates[env.phase] = { c: pc, g: pc.getContext('2d', { alpha: false }), key: '' }; }
      if (P.c.width !== this.canvas.width || P.c.height !== this.canvas.height) { P.c.width = this.canvas.width; P.c.height = this.canvas.height; P.key = ''; }
      if (P.key !== key) { P.key = key; this.paintStatic(P.g, list, env, 0, 0); }
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (ox || oy) { c.fillStyle = '#0b0524'; c.fillRect(0, 0, this.canvas.width, this.canvas.height); }
      c.drawImage(P.c, Math.round(ox * px), Math.round(oy * px));
    } else this.paintStatic(c, list, env, ox, oy);

    // what moves in the backdrop
    screen();
    back.drawLive(c, cam, t);
    if (fever > 0.01) {
      c.save(); c.beginPath();
      const [b0, b1] = this.wall.range(view);
      for (let b = b0; b <= b1; b++) c.rect(b * SP - view.x - 1, -20, SP + 2, Math.max(0, this.wall.topOf(b) + 14));
      c.clip(); back.drawBeams(c, t, fever); c.restore();
    }
    world();
    this.wall.drawLive(c, view, t, fever);

    // machines
    for (const i of list) {
      this.stateOf(i, env);
      if (still && i !== s.focus) { this.drawSide(c, i, env, ox, oy); continue; }
      screen();
      env.snap = still && !ox && !oy ? px : 0;
      this.machines[i].draw(c, i * SP - view.x, this.scaleOf(i), env);
    }
    world();
    fx.draw(c, view, { a: px, e: (ox - view.x) * px, f: oy * px });
    c.setTransform(px, 0, 0, px, 0, 0);
    if (fever > 0.01) back.drawEdges(c, t, fever);
    if (fx.flash > 0.01) { c.globalAlpha = Math.min(1, fx.flash); c.fillStyle = fx.flashColor; c.fillRect(0, 0, W, V); c.globalAlpha = 1; }
  }

  // CSS pixels inside the canvas -> 'crank' | { machine: i } | null
  hit(x, y) {
    const lx = x / this.u + this.cam - this.W / 2; const ly = y / this.u;
    const inside = (i) => {
      const k = this.scaleOf(i); const hx = (lx - i * this.SP) / k; const hy = (ly - G.FEET) / k;
      return hx >= G.HIT.x && hx <= G.HIT.x + G.HIT.w && hy >= G.HIT.y && hy <= G.HIT.y + G.HIT.h;
    };
    const focus = this.game.s.focus;
    if (inside(focus)) return 'crank';
    for (let i = 0; i < this.machines.length; i++) if (i !== focus && this.onScreen(i, 60) && inside(i)) return { machine: i };
    return null;
  }
}
