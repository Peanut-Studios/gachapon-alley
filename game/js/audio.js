// All the sound of Gachapon Alley (docs/ARCHITECTURE.md, "audio"): the public `audio` object, the settings,
// and the director that turns game events into effects without ever machine-gunning or clipping.
// The voices are in audio_engine.js, the effect recipes in audio_sfx.js, the tune in audio_music.js.
// Nothing here throws: without Web Audio (or before the first user gesture, or with ?mute=1) every call is a silent no-op.
import { createEngine, VOICE_CAP, SFX_LEVEL } from './audio_engine.js';
import { buildSfx, LENGTH, NEED } from './audio_sfx.js';
import { buildMusic } from './audio_music.js';

const KEY = 'gachapon-alley.audio';
const MUTED = (() => { try { return new URLSearchParams(location.search).get('mute') === '1'; } catch { return false; } })();
const RANK = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4, SECRET: 5 };
const PENTA = [0, 2, 4, 7, 9, 12]; // repeated pops walk along this scale so they never sound like a machine gun
const POP_GAP = 0.1; // at most 10 capsule pops a second
const GOLDEN_EVERY = 1.5; // the golden capsule chimes again this often while it waits

// ---------- settings (saved by this module) ----------
const settings = { sfx: true, music: true, volume: 0.7 };
function merge(next) {
  if (!next || typeof next !== 'object') return;
  if (typeof next.sfx === 'boolean') settings.sfx = next.sfx;
  if (typeof next.music === 'boolean') settings.music = next.music;
  if (Number.isFinite(next.volume)) settings.volume = Math.min(1, Math.max(0, next.volume));
}
try { merge(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { /* no storage, or not ours: keep the defaults */ }
function store() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* blocked storage: play on */ } }

// ---------- state ----------
let E = null; // the engine, once init() has made the AudioContext
let sfx = null;
let music = null;
let failed = false; // Web Audio is missing or broke: stay silent
let resumeAt = -1e9; // when the context was last asked to run (performance.now)
let hideTimer = 0;
const d = { popNext: 0, popStep: 2, tenAt: 0, jingleFree: 0, goldenNext: 0, goldenUntil: 0, last: {} };
const stats = { pops: 0, popsDropped: 0, merged: 0, minis: 0, errors: 0, lastError: '', popTimes: [] };

const hidden = () => typeof document !== 'undefined' && document.hidden;
const note = (e) => { stats.errors += 1; stats.lastError = String((e && e.stack) || e); };
const quietly = (promise) => { if (promise && promise.catch) promise.catch(() => {}); }; // resume() and suspend() may refuse
// Can a sound be started now? (Not while hidden, and not into a context that is not going to run: its sounds would
// pile up and all play at once later. A context that was just asked to resume counts as running.)
const live = () => !!E && !hidden() && (E.ctx.state === 'running' || performance.now() - resumeAt < 600);
// True (and remembered) when `name` has not played for `gap` seconds at time t.
function free(name, t, gap) {
  if (t - (d.last[name] === undefined ? -1e9 : d.last[name]) < gap) return false;
  d.last[name] = t;
  return true;
}
// Long jingles queue up instead of playing on top of each other (unless the wait would be over 3 seconds).
function jingleAt(t, len) {
  const start = d.jingleFree > t && d.jingleFree - t < 3.2 ? d.jingleFree : t;
  d.jingleFree = start + len;
  return start;
}

// Every recipe names itself on the engine while it books its voices, so the check can say whose voices were refused.
function tagged(recipes) {
  for (const name of Object.keys(recipes)) {
    const play = recipes[name];
    recipes[name] = (...args) => { const outer = E.tag; E.tag = name; try { return play(...args); } finally { E.tag = outer; } };
  }
  return recipes;
}

function applySettings() {
  if (!E) return;
  const now = E.ctx.currentTime;
  E.master.gain.setTargetAtTime(hidden() ? 0 : settings.volume, now, 0.02);
  E.sfxBus.gain.setTargetAtTime(settings.sfx ? SFX_LEVEL : 0, now, 0.02);
  if (settings.music) music.start(); else music.stop();
}

// Every 40 ms: keep the music booked ahead, and repeat the golden capsule's chime.
function tick() {
  try {
    if (!E || hidden() || E.ctx.state !== 'running') return;
    music.tick();
    const now = E.ctx.currentTime;
    if (d.goldenUntil > now && now >= d.goldenNext) {
      d.goldenNext = now + GOLDEN_EVERY;
      if (settings.sfx) sfx.golden(now + 0.02, 1, true);
    }
  } catch (e) { note(e); }
}

// A hidden tab is silent: fade out, then stop the clock (and the music with it); come back the same way.
function onVisibility() {
  try {
    if (!E) return;
    clearTimeout(hideTimer);
    if (document.hidden) {
      E.master.gain.setTargetAtTime(0, E.ctx.currentTime, 0.012);
      hideTimer = setTimeout(() => { if (document.hidden && E) quietly(E.ctx.suspend()); }, 90);
    } else {
      resumeAt = performance.now();
      quietly(E.ctx.resume());
      E.master.gain.setTargetAtTime(settings.volume, E.ctx.currentTime, 0.03);
      d.goldenNext = 0;
      music.resync();
    }
  } catch (e) { note(e); }
}

// ---------- the director: game events -> effects ----------
// One capsule. Machines that are not on screen only speak up for something special, and then quietly.
// Pops share one slot every 0.1 s (N and R give up first). SSR, UR, SECRET, new, HOLO and star sounds always get through:
// as the full jingle when the moment is rare, as a short form when they come in a stream (several in the same
// sixth of a second share one sound).
function pull(ev, focus, now) {
  const rank = RANK[ev.rarity] || 0;
  const ten = ev.tag === 'ten';
  const mine = ev.manual || ten || ev.machine === focus;
  const special = rank >= 3 || !!ev.isNew || !!ev.holo;
  if (!mine && !special) return;
  const keep = special || ev.starUp > 0;
  const v = ten ? 0.75 : mine ? 1 : rank === 5 ? 0.8 : 0.5;
  let t = now;
  let pop = false;
  if (ten) { // the ten capsules of a golden 10-pull pop one after another over the drum roll
    t = Math.max(now, d.tenAt);
    d.tenAt = t + 0.09;
    d.popNext = Math.max(d.popNext, t + POP_GAP);
    pop = true;
  } else {
    const patience = ev.manual ? 0.35 : keep ? 0.1 : [0.03, 0.06, 0.2][rank];
    if (d.popNext <= now + patience) { t = Math.max(now, d.popNext); d.popNext = t + POP_GAP; pop = true; }
  }
  if (!pop && !keep) { stats.popsDropped += 1; return; }
  if (pop) {
    d.popStep = Math.min(PENTA.length - 1, Math.max(0, d.popStep + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1)));
    const semis = PENTA[d.popStep] + Math.random() * 0.5 - 0.25;
    sfx.pop(t, v, rank, semis, ev.manual || ten, rank >= 2 ? 1 : 0);
    if (rank === 1) sfx.ping(t, v, PENTA[d.popStep]);
    if (rank === 2) sfx.sr(t, v);
    stats.pops += 1;
    if (stats.popTimes.length < 5000) stats.popTimes.push(t);
    if (ev.manual && free('coin', t, 0.45)) sfx.coin(t + 0.05, v);
  }
  const mini = (name, gap, play) => { if (free(name, t, gap)) { stats.minis += 1; play(); } else stats.merged += 1; };
  // A full jingle is for a rare moment: nothing of its kind for `gap` seconds, and room for all its voices.
  const full = (key, gap) => { const calm = free(key, t, gap); d.last[key] = t; return calm && E.room(t, t + NEED[key][0]) >= NEED[key][1]; };
  if (rank === 5 && free('secret', t, 3)) sfx.secret(jingleAt(t, LENGTH.secret), v);
  else if (rank >= 4 && full('ur', 1.6)) sfx.ur(t, v);
  else if (rank >= 3 && full('ssr', 1)) sfx.ssr(t, v);
  else if (rank >= 3) mini('ssrMini', 0.16, () => sfx.ssrMini(t, v * (rank > 3 ? 1.25 : 1)));
  if (ev.isNew) mini('fresh', 0.12, () => sfx.fresh(t + (rank >= 2 ? 0.3 : 0.11), v));
  if (ev.holo) {
    if (full('holo', 0.8)) sfx.holo(t + 0.04, v); else mini('holoMini', 0.16, () => sfx.holoMini(t + 0.04, v));
  }
  if (ev.starUp > 0) mini('star', 0.1, () => sfx.star(t + 0.08, v));
}

function handle(events, game) {
  const now = E.ctx.currentTime;
  const s = game && game.s;
  const focus = s && Number.isInteger(s.focus) ? s.focus : 0;
  const quiet = !settings.sfx || !live();
  const has = (type) => events.some((ev) => ev.type === type);
  const big = has('complete') ? 3 : has('win') ? 2 : 0; // the ending jingle replaces the smaller fanfares of the same moment
  for (const ev of events) {
    // these keep the music and the golden chime in step even while the effects are off
    if (ev.type === 'fever') music.setFever(true);
    else if (ev.type === 'feverEnd') music.setFever(false);
    else if (ev.type === 'golden') { d.goldenUntil = now + (Number.isFinite(ev.life) ? ev.life : 18) + 0.5; d.goldenNext = now + GOLDEN_EVERY; } else if (ev.type === 'goldenGone' || ev.type === 'goldenClaim') d.goldenUntil = 0;
    if (quiet) continue;
    switch (ev.type) {
      case 'pull': pull(ev, focus, now); break;
      case 'crank':
        if (ev.manual) { if (free('crank', now, 0.12)) sfx.crank(now); } else if (ev.machine === focus && free('tick', now, 0.165)) sfx.tick(now); // at most 6 ticks a second
        break;
      case 'upgrade': case 'shop': if (free('kaching', now, 0.09)) sfx.kaching(now); break; // the buy button already rang: once is enough
      case 'unlock': sfx.unlock(jingleAt(now + 0.12, LENGTH.unlock)); break;
      case 'set': if (!big) sfx.set(jingleAt(now, LENGTH.set)); break;
      case 'win': if (big === 2) sfx.victory(jingleAt(now, LENGTH.win), 1, false); break;
      case 'complete': sfx.victory(jingleAt(now, LENGTH.complete), 1, true); break;
      case 'fever': sfx.fever(now); break;
      case 'feverEnd': sfx.feverEnd(now); break;
      case 'golden': sfx.golden(now); break;
      case 'goldenClaim':
        if (ev.kind === 'tenpull') { sfx.drumroll(now, 1, 1.15); d.tenAt = now + 0.2; } else if (ev.kind === 'fever') sfx.goldenFever(now); else sfx.goldenYen(now);
        break;
      default:
    }
  }
  // The game is the truth (a reset or a loaded save can skip `feverEnd` or `goldenGone`).
  if (s && s.fever) music.setFever(s.fever.left > 0);
  if (s && s.golden && !(s.golden.left > 0)) d.goldenUntil = 0;
}

const UI = { click: ['click', 0.03], tab: ['tab', 0.03], open: ['open', 0.05], close: ['close', 0.05], deny: ['deny', 0.12], buy: ['kaching', 0.09] };

export const audio = {
  // Call from any user gesture: makes the AudioContext the first time, wakes it up after that. Safe to repeat.
  init() {
    if (MUTED || failed || typeof window === 'undefined') return;
    try {
      if (!E) {
        E = createEngine(settings.volume);
        if (!E) { failed = true; return; }
        sfx = tagged(buildSfx(E));
        music = buildMusic(E);
        setInterval(tick, 40);
        document.addEventListener('visibilitychange', onVisibility);
        applySettings();
      }
      if (E.ctx.state !== 'running' && !hidden()) { resumeAt = performance.now(); quietly(E.ctx.resume()); }
    } catch (e) { note(e); if (!E) failed = true; }
  },
  // Effects for a list of game events (docs/ARCHITECTURE.md, "Events"). `game` tells which machine is on screen.
  handle(events, game) {
    if (!E || !Array.isArray(events) || !events.length) return;
    try { handle(events, game); } catch (e) { note(e); }
  },
  // Interface sounds: 'click', 'buy', 'deny', 'tab', 'open', 'close'.
  ui(name) {
    if (!E || !settings.sfx || !UI[name]) return;
    try {
      if (!live()) return;
      const now = E.ctx.currentTime;
      const [fn, gap] = UI[name];
      if (free(fn, now, gap)) sfx[fn](now, 1);
    } catch (e) { note(e); }
  },
  set(next) {
    try { merge(next); store(); applySettings(); } catch (e) { note(e); }
  },
  get() { return { ...settings }; },
};

// For tools/audio_check.mjs and tools/audio_demo.html only: the game never touches this.
export const audioDebug = {
  get engine() { return E; },
  get music() { return music; },
  get muted() { return MUTED; },
  stats,
  caps: VOICE_CAP,
};
