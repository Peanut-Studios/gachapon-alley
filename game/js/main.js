// Boot, the loop, saving, input and wiring for Gachapon Alley. docs/ARCHITECTURE.md is the contract.
// Saving is the part that must never fail: it runs on its own timer and every other part of a frame is fenced
// with try/catch, so a bad event in the scene, the sound or the page can never stop the save from being written.
import { SAVE_KEY } from './data.js';
import { Game } from './logic.js';
import { Scene } from './scene.js';
import { audio } from './audio.js';
import { createUI } from './ui.js';

const params = new URLSearchParams(location.search);
const SEED = params.has('seed') ? Number(params.get('seed')) || 1 : 1 + Math.floor(Math.random() * 2e9);
const FRESH = params.get('fresh') === '1';
const NOSAVE = params.get('nosave') === '1';
const MUTE = params.get('mute') === '1';
const STEP = 1 / 60;
const BIG_GAP = 0.25; // seconds: a frame gap longer than this is fast-forwarded, not animated
const OFFLINE_AFTER = 30; // seconds: an older save gets offline time and the welcome-back card
const CODE = 'GACHA1.'; // prefix of an exported save code

// ?mute=1: no sound at all. The settings still read and write the real sound options.
const snd = MUTE ? { init() {}, handle() {}, ui() {}, set: (o) => audio.set(o), get: () => audio.get() } : audio;

let ui = null;
let scene = null;
let game = null;

// One part failing must not take the others (or the save) down with it. Each problem is logged once.
const seen = new Set();
function safe(what, fn) {
  try { return fn(); } catch (err) {
    if (!seen.has(what)) { seen.add(what); console.error(`[${what}]`, err); }
    return undefined;
  }
}

// ---------- storage: every call wrapped, the player is told once ----------
const saveInfo = { at: 0, ok: true, off: NOSAVE };
let storageWarned = false;
function storageFailed() {
  saveInfo.ok = false;
  if (storageWarned) return;
  storageWarned = true;
  const tell = () => ui && ui.toast('This browser is blocking saved data. You can keep playing, but progress will not be kept. Use the save code in Settings.', { kind: 'bad', ms: 9000, must: true });
  if (ui) tell(); else setTimeout(tell, 1500);
}
function read(key) { try { return localStorage.getItem(key); } catch { storageFailed(); return null; } }
function write(key, text) { try { localStorage.setItem(key, text); return true; } catch { storageFailed(); return false; } }

function save() {
  if (NOSAVE || !game) return false;
  const text = safe('serialize', () => game.serialize(Date.now()));
  if (!text || !write(SAVE_KEY, text)) return false;
  saveInfo.at = Date.now(); saveInfo.ok = true;
  return true;
}
function loadSave() {
  if (FRESH) return null;
  const text = read(SAVE_KEY);
  if (!text) return null;
  const g = safe('load', () => Game.load(text, SEED)) || null;
  if (!g && !NOSAVE) write(`${SAVE_KEY}.unreadable`, text); // keep what could not be read instead of losing it
  return g;
}

// A save code is the save text in base64, so it survives chat apps and emails. Plain JSON is accepted too.
function encode(text) { let bin = ''; for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b); return CODE + btoa(bin); }
function decode(code) {
  const t = String(code || '').trim();
  if (t.startsWith('{')) return t;
  const bin = atob(t.replace(/^GACHA1\./, '').replace(/\s+/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function setGame(next) {
  game = next;
  hold.btn = hold.canvas = hold.key = false;
  acc = 0;
  safe('scene.setGame', () => scene.setGame(game));
  safe('ui.setGame', () => ui.setGame(game));
}

// ---------- events: rules -> scene, sound, page ----------
function drain() {
  if (!game.events.length) return;
  const events = game.events.splice(0);
  safe('scene.handle', () => scene.handle(events));
  safe('audio.handle', () => snd.handle(events, game));
  safe('ui.handle', () => ui.handle(events));
}

// Time that passed without frames (hidden tab, sleeping laptop, a long hitch): the cats kept cranking.
const awaySum = { seconds: 0, yen: 0, pulls: 0, newToys: [], secrets: 0 };
function skip(seconds) {
  const r = game.fastForward(seconds, { cap: game.offlineCap() });
  awaySum.seconds += r.seconds; awaySum.yen += r.yen; awaySum.pulls += r.pulls; awaySum.secrets += r.secrets;
  awaySum.newToys.push(...r.newToys);
}
function tellAway() {
  if (awaySum.seconds >= 20 && awaySum.pulls > 0) safe('ui.away', () => ui.away({ ...awaySum, newToys: awaySum.newToys.slice() }));
  awaySum.seconds = 0; awaySum.yen = 0; awaySum.pulls = 0; awaySum.secrets = 0; awaySum.newToys.length = 0;
}

// ---------- actions: what the page (and the tests) can do. Each plays its sound and saves when needed ----------
const bought = (ok) => { snd.ui(ok ? 'buy' : 'deny'); if (ok) { drain(); save(); } return !!ok; };
const actions = {
  crank: () => !!game.crank(),
  focus: (i) => { const ok = game.setFocus(i); snd.ui(ok ? 'click' : 'deny'); return ok; },
  buyMachine: (i) => bought(game.buyMachine(i)),
  upgrade: (track, count = 1) => bought(game.buyUpgrade(game.s.focus, track, count) > 0),
  shop: (id) => bought(game.buyShop(id)),
  golden: () => { const ev = game.claimGolden(); if (ev) { drain(); save(); } return !!ev; },
  save,
  saveInfo: () => ({ ...saveInfo }),
  reset() { setGame(new Game(1 + Math.floor(Math.random() * 2e9))); save(); return true; },
  exportSave: () => encode(game.serialize(Date.now())),
  importSave(code) {
    let next = null;
    try { // a wrong code is the player's typo, not an error: it is refused quietly and nothing changes
      const text = decode(code);
      const data = JSON.parse(text);
      if (data && data.s && Array.isArray(data.s.machines) && Number.isFinite(data.s.yen)) next = Game.load(text, SEED);
    } catch { next = null; }
    if (!next) { snd.ui('deny'); return false; }
    next.events.length = 0;
    setGame(next); save(); snd.ui('buy');
    return true;
  },
  setName(name) { game.s.name = String(name || '').replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 12); save(); return game.s.name; },
};

// ---------- the loop ----------
let last = performance.now();
let acc = 0;
const hold = { btn: false, canvas: false, key: false }; // the crank is held down: by the button, on the machine, with Space
const holding = () => hold.btn || hold.canvas || hold.key;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.max(0, (now - last) / 1000);
  last = Math.max(last, now);
  safe('rules', () => {
    if (dt > BIG_GAP) { skip(dt - BIG_GAP); dt = BIG_GAP; }
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      if (holding() && game.cool <= 0 && !ui.modalOpen()) game.crank();
      game.step(STEP);
    }
  });
  safe('events', drain);
  safe('scene', () => { scene.update(dt); scene.draw(); });
  safe('ui', () => ui.render());
}
// A hidden tab gets no frames: this timer keeps the cats cranking.
setInterval(() => {
  if (!document.hidden || !game) return;
  const now = performance.now();
  const dt = (now - last) / 1000;
  if (dt <= 0) return;
  last = now;
  safe('hidden', () => { skip(dt); drain(); });
}, 1000);

// ---------- boot ----------
game = loadSave();
const loaded = !!game;
if (!game) game = new Game(SEED);
const firstTime = !loaded || (game.s.pulls === 0 && game.s.stats.cranks === 0); // nothing played yet: show the title card
let welcome = null;
if (loaded && game.savedAt > 0) {
  const away = (Date.now() - game.savedAt) / 1000;
  if (away > OFFLINE_AFTER) {
    welcome = game.fastForward(away, { cap: game.offlineCap(), countPlay: false });
    welcome.away = away; welcome.cap = game.offlineCap();
    game.s.stats.offlineYen += welcome.yen;
  }
}
await safe('fonts', () => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]));
const canvas = document.getElementById('scene');
const crankBtn = document.getElementById('crank');
// If the scene cannot start (no canvas support), the page still works and still saves.
scene = safe('scene.new', () => new Scene(canvas, game)) || { resize() {}, handle() {}, update() {}, draw() {}, hit: () => null, setGame() {} };
ui = createUI({ game, scene, audio: snd, actions, firstTime });
if (welcome && !firstTime) ui.welcomeBack(welcome);
save();

// The stage follows the window (and the phone layout): tell the scene when its canvas changes size.
const fit = () => safe('scene.resize', () => scene.resize());
if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(canvas); else window.addEventListener('resize', fit);

// Saving: every 5 seconds, when the tab is hidden or closed, and after every purchase (see `bought`).
setInterval(save, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { hold.btn = hold.canvas = hold.key = false; save(); } else tellAway(); });
window.addEventListener('pagehide', save);
window.addEventListener('beforeunload', save);

// ---------- input: the crank (button, canvas, Space), hold to repeat; 1 to 8 pick a machine ----------
const wake = () => safe('audio.init', () => snd.init());
window.addEventListener('pointerdown', wake, true);
window.addEventListener('keydown', wake, true);
const release = () => { hold.btn = false; hold.canvas = false; };
crankBtn.addEventListener('pointerdown', (ev) => { if (ev.button) return; hold.btn = true; actions.crank(); });
crankBtn.addEventListener('click', (ev) => { if (ev.detail === 0) actions.crank(); }); // keyboard and assistive clicks
canvas.addEventListener('pointerdown', (ev) => {
  if (ev.button) return;
  const r = canvas.getBoundingClientRect();
  const hit = safe('scene.hit', () => scene.hit(ev.clientX - r.left, ev.clientY - r.top));
  if (hit === 'crank') { hold.canvas = true; actions.crank(); } else if (hit && Number.isInteger(hit.machine)) ui.pickMachine(hit.machine);
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, release);
window.addEventListener('blur', () => { release(); hold.key = false; });
for (const el of [crankBtn, canvas]) el.addEventListener('contextmenu', (ev) => ev.preventDefault());
const typing = (ev) => /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName || '');
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') { ui.closeModal(); return; }
  if (typing(ev) || ui.modalOpen() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.code === 'Space') { ev.preventDefault(); hold.key = true; if (!ev.repeat) actions.crank(); return; }
  const n = /^(Digit|Numpad)[1-8]$/.test(ev.code) ? Number(ev.code.slice(-1)) : 0;
  if (n) ui.pickMachine(n - 1);
});
window.addEventListener('keyup', (ev) => {
  if (ev.code !== 'Space') return;
  hold.key = false;
  if (!typing(ev) && !ui.modalOpen()) ev.preventDefault(); // a focused button must not be "clicked" by the crank key
});

// Hooks for the browser smoke test (tests/smoke.mjs) and for debugging. Keep these.
window.__pw = {
  get game() { return game; },
  get ui() { return ui; },
  get scene() { return scene; },
  actions,
  // Runs the rules forward in 1/20 s steps with every event handled, so tests do not wait in real time.
  advance(seconds = 0) {
    const n = Math.round(seconds * 20);
    for (let i = 0; i < n; i++) {
      safe('rules', () => { if (holding() && game.cool <= 0 && !ui.modalOpen()) game.crank(); game.step(0.05); });
      safe('events', drain);
    }
    safe('events', drain);
    safe('ui', () => ui.render(true));
    return game.s.playTime;
  },
  save,
  fresh() { return actions.reset(); },
};
requestAnimationFrame(frame);
document.body.dataset.ready = '1';
