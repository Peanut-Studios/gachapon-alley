// The sound effects of Gachapon Alley, as recipes for the engine's voices (audio_engine.js): retro arcade and
// pachinko parlor (chip tones, bells, coin clinks), all in C major so they sit on top of the music.
// Every recipe takes t (when it starts, context time) and v (a volume scale, 1 = normal). audio.js decides what plays.
// Priorities (VOICE_CAP in audio_engine.js): 0 pops and ticks, 1 interface and small things, 2 the full rare-capsule
// jingles, 3 jackpots, fanfares and the short sounds that must never be dropped (new, star, the short rare forms).
// A priority 3 recipe keeps to about 7 voices at once (9 for an instant where two phrases meet), so it fits on top of whatever else is going on.
import { hz } from './audio_engine.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const COINS = ['E7', 'G7', 'A7', 'C8', 'D8', 'E8'];

// Seconds each long jingle lasts (audio.js queues them so two never play on top of each other).
export const LENGTH = { secret: 2.7, unlock: 1.7, set: 1.55, win: 4.7, complete: 5.3 };
// Rare capsule jingles: [seconds they ring, voices they need at once] (audio.js plays the short form when they do not fit).
export const NEED = { ssr: [0.85, 4], ur: [1.45, 7], holo: [0.65, 2] };

export function buildSfx(E) {
  const { tone, noise, bell, run } = E;
  const up = (f, semis) => f * 2 ** (semis / 12);
  // A rising hiss (the "something big is coming" swell).
  const swell = (t, v, dur, pri = 3) => noise({ t, dur, vol: 0.1 * v, f: 700, to: 6500, q: 0.8, pts: [[dur * 0.75, 0.55], [dur * 0.93, 1]], pri });
  const cymbal = (t, v, dur, pri = 3) => noise({ t, dur, vol: 0.075 * v, filter: 'highpass', f: 5200, pri });
  const ping = (t, name, vol, dur, pri = 3) => tone({ t, f: hz(name), dur, vol, type: 'sine', a: 0.003, pri });

  const S = {
    // ----- the crank -----
    // A plastic ratchet: three clacks (one noise voice) and a little thunk.
    crank(t, v = 1) {
      noise({ t, dur: 0.15, vol: 0.5 * v, f: 2100, to: 2600, q: 2.2, pts: [[0.003, 1], [0.03, 0.05], [0.052, 0.05], [0.055, 0.75], [0.082, 0.05], [0.104, 0.05], [0.107, 1], [0.14, 0.05]] });
      tone({ t, f: 170, to: 110, dur: 0.05, vol: 0.12 * v, type: 'triangle' });
    },
    // A lucky cat's crank: one quiet tick.
    tick(t, v = 1) { noise({ t, dur: 0.018, vol: 0.05 * v, filter: 'highpass', f: 3800, pri: 0 }); },

    // ----- capsules -----
    // The capsule pop: a sine that drops fast. rank 0..5 raises it, semis moves it along a little tune.
    pop(t, v, rank, semis, rich, pri = 0) {
      const f = up([500, 560, 640, 720, 800, 900][rank], semis);
      tone({ t, f: f * 1.9, to: f * 0.8, glide: 0.06, dur: 0.1, vol: 0.26 * v, type: 'sine', pri });
      if (rich) noise({ t, dur: 0.02, vol: 0.07 * v, filter: 'highpass', f: 2600, pri: 0 });
    },
    ping(t, v, semis) { tone({ t: t + 0.03, f: up(hz('C6'), semis), dur: 0.22, vol: 0.16 * v, type: 'triangle', pri: 0 }); },
    sr(t, v) { run({ t: t + 0.03, notes: ['C6', 'E6', 'G6'], step: 0.055, tail: 0.14, vol: 0.15 * v, type: 'p25', pri: 1 }); },
    ssr(t, v) {
      run({ t: t + 0.03, notes: ['C6', 'E6', 'G6', 'C7', 'E7'], step: 0.06, tail: 0.2, vol: 0.17 * v, type: 'p25', pri: 2 });
      run({ t: t + 0.03, notes: ['E5', 'G5', 'C6', 'E6', 'G6'], step: 0.06, tail: 0.2, vol: 0.13 * v, type: 'triangle', pri: 2 });
      bell({ t: t + 0.27, f: hz('G6'), dur: 0.55, vol: 0.15 * v, pri: 2 });
    },
    // The short form that plays when a rare jingle is already ringing (late in the game they come many a second).
    ssrMini(t, v) { run({ t, notes: ['G6', 'C7'], step: 0.045, tail: 0.09, vol: 0.085 * v, type: 'p12', pri: 3 }); },
    ur(t, v) {
      swell(t, v, 0.3, 2);
      run({ t: t + 0.1, notes: ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', ['C7', 2]], step: 0.065, tail: 0.3, vol: 0.15 * v, type: 'p25', pri: 2 });
      run({ t: t + 0.1, notes: ['G4', 'C5', 'E5', 'G5', 'C6', 'E6', ['G6', 2]], step: 0.065, tail: 0.3, vol: 0.12 * v, type: 'triangle', pri: 2 });
      tone({ t: t + 0.1, f: hz('C4'), dur: 0.46, vol: 0.15 * v, type: 'triangle', shape: 'hold', r: 0.08, pri: 2 });
      bell({ t: t + 0.49, f: hz('C6'), dur: 0.9, vol: 0.16 * v, pri: 2 });
      ping(t + 0.6, 'G6', 0.13 * v, 0.8, 2);
      cymbal(t + 0.49, v * 0.7, 0.4, 2);
    },
    // The jackpot: swell and a two-octave run, a "ta-ta-ta-TAA" with bells, then a big chord with sparkles on top.
    secret(t, vol) {
      const v = vol * 1.12;
      const b = 0.105; // one step of the fanfare
      const f0 = t + 0.6;
      const c0 = f0 + b * 9; // the final chord
      swell(t, v * 1.2, 0.55);
      run({ t, notes: ['G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7'], step: 0.041, tail: 0.02, vol: 0.15 * v, type: 'p25', pri: 3 });
      run({ t, notes: ['C3', 'G3', 'C4', 'G4'], step: 0.14, tail: 0.02, vol: 0.18 * v, type: 'triangle', pri: 3 });
      run({ t: f0, notes: ['C6', 'C6', 'C6', ['E6', 2], 'D6', ['E6', 2], 'G6'], step: b, tail: 0.02, vol: 0.18 * v, type: 'p25', keep: 0.5, pri: 3 });
      run({ t: f0, notes: ['E5', 'E5', 'E5', ['G5', 2], 'F5', ['G5', 2], 'B5'], step: b, tail: 0.02, vol: 0.14 * v, type: 'triangle', keep: 0.5, pri: 3 });
      run({ t: f0, notes: [['C4', 3], ['C4', 2], ['G3', 3], 'G3'], step: b, tail: 0.02, vol: 0.19 * v, type: 'triangle', keep: 0.6, pri: 3 });
      bell({ t: f0, f: hz('C7'), dur: 0.5, vol: 0.14 * v, pri: 3 });
      bell({ t: f0 + b * 3, f: hz('E7'), dur: 0.5, vol: 0.14 * v, pri: 3 });
      for (const [k, name] of ['C6', 'E6', 'G6'].entries()) tone({ t: c0 + k * 0.012, f: hz(name), dur: 1.15, vol: 0.11 * v, type: 'p25', a: 0.006, pri: 3 });
      tone({ t: c0, f: hz('C3'), dur: 1.15, vol: 0.22 * v, type: 'triangle', shape: 'hold', r: 0.3, pri: 3 });
      ping(c0, 'C7', 0.17 * v, 1.1);
      cymbal(c0, v * 1.1, 0.36);
      ping(c0 + 0.42, 'G7', 0.12 * v, 0.7);
      run({ t: c0 + 0.1, notes: ['C7', 'E7', 'G7', 'C8', 'G7', 'E7', 'C7', 'E7', 'G7', 'C8', 'E8', 'C8', 'G7', 'C8', 'E8', 'G8'], step: 0.052, tail: 0.2, vol: 0.065 * v, type: 'p12', pri: 3 });
    },
    // "New toy!": two rising notes.
    fresh(t, v) { run({ t, notes: ['A6', 'D7'], step: 0.075, tail: 0.12, vol: 0.11 * v, type: 'p12', pri: 3 }); },
    // HOLO: a shimmering glissando (two interleaved runs a fifth apart).
    holo(t, v) {
      run({ t, notes: ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7', 'G7', 'A7', 'C8'], step: 0.03, tail: 0.25, vol: 0.085 * v, type: 'triangle', keep: 0.6, pri: 2 });
      run({ t: t + 0.015, notes: ['G6', 'A6', 'C7', 'D7', 'E7', 'G7', 'A7', 'C8', 'D8', 'E8', 'G8'], step: 0.03, tail: 0.3, vol: 0.045 * v, type: 'sine', keep: 0.6, pri: 2 });
    },
    holoMini(t, v) { run({ t, notes: ['E7', 'A7', 'C8'], step: 0.03, tail: 0.1, vol: 0.06 * v, type: 'triangle', pri: 3 }); },
    star(t, v) { bell({ t, f: hz('A6'), dur: 0.45, vol: 0.15 * v, pri: 3 }); },
    // A light coin clink for the yen.
    coin(t, v) { run({ t, notes: ['B6', 'E7'], step: 0.04, tail: 0.12, vol: 0.055 * v, type: 'sine', keep: 0.6, pri: 0 }); },

    // ----- buying -----
    // Ka-ching: a drawer click, then two bells.
    kaching(t, v = 1) {
      noise({ t, dur: 0.03, vol: 0.3 * v, f: 2800, q: 1.5 });
      tone({ t, f: 1250, to: 900, dur: 0.045, vol: 0.1 * v, type: 'triangle' });
      bell({ t: t + 0.07, f: hz('B6'), dur: 0.4, vol: 0.15 * v });
      ping(t + 0.13, 'E7', 0.15 * v, 0.5, 1);
    },
    // A new machine: its metal shutter rattles up, clunks, and a bright fanfare.
    unlock(t, v = 1) {
      const pts = [];
      for (let i = 0; i <= 20; i++) pts.push([0.005 + i * 0.03, (i % 2 ? 0.3 : 1) * (0.45 + 0.55 * (i / 20))]);
      noise({ t, dur: 0.66, vol: 0.3 * v, f: 380, to: 2700, q: 1.3, pts, pri: 3 });
      tone({ t, f: 70, to: 150, dur: 0.64, vol: 0.08 * v, type: 'sawtooth', lp: 700, shape: 'hold', pri: 3 });
      tone({ t: t + 0.66, f: 120, to: 70, dur: 0.09, vol: 0.2 * v, type: 'triangle', pri: 3 });
      noise({ t: t + 0.66, dur: 0.06, vol: 0.2 * v, filter: 'lowpass', f: 900, pri: 3 });
      const f0 = t + 0.8;
      run({ t: f0, notes: ['C5', 'E5', 'G5', 'C6', ['E6', 4]], step: 0.085, tail: 0.25, vol: 0.15 * v, type: 'p25', keep: 0.5, pri: 3 });
      run({ t: f0, notes: ['G4', 'C5', 'E5', 'G5', ['C6', 4]], step: 0.085, tail: 0.25, vol: 0.12 * v, type: 'triangle', keep: 0.5, pri: 3 });
      tone({ t: f0 + 0.34, f: hz('C4'), dur: 0.5, vol: 0.16 * v, type: 'triangle', shape: 'hold', r: 0.15, pri: 3 });
      bell({ t: f0 + 0.34, f: hz('C7'), dur: 0.6, vol: 0.14 * v, pri: 3 });
    },
    // A finished series: a proud fanfare.
    set(t, vol = 1) {
      const v = vol * 0.85;
      const b = 0.11;
      run({ t, notes: ['G4', 'C5', 'E5', ['G5', 2], 'E5', 'G5', ['C6', 5]], step: b, tail: 0.22, vol: 0.15 * v, type: 'p25', keep: 0.5, pri: 3 });
      run({ t, notes: ['E4', 'G4', 'C5', ['E5', 2], 'C5', 'E5', ['G5', 5]], step: b, tail: 0.22, vol: 0.12 * v, type: 'triangle', keep: 0.5, pri: 3 });
      run({ t, notes: [['C4', 3], ['G3', 2], ['G3', 2], ['C3', 5]], step: b, tail: 0.22, vol: 0.17 * v, type: 'triangle', keep: 0.6, pri: 3 });
      noise({ t, dur: 0.09, vol: 0.12 * v, f: 1700, q: 0.8, pri: 3 });
      bell({ t: t + b * 7, f: hz('C7'), dur: 0.75, vol: 0.14 * v, pri: 3 });
      ping(t + b * 7 + 0.12, 'E7', 0.1 * v, 0.6);
      cymbal(t + b * 7, v * 0.8, 0.45);
    },
    // The ending (all 120): IV, V, I, each a rising figure, a drum roll, then "ta, ta-DAA" and the long last chord.
    // grand = the true ending (all 128): a lead-in run, an octave doubling, a deeper last chord and more bells.
    victory(t, vol = 1, grand = false) {
      const v = vol * (grand ? 1.04 : 1.08);
      const b = 0.118;
      let t0 = t;
      if (grand) {
        swell(t, v, 0.55);
        run({ t, notes: ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'E7'], step: 0.045, tail: 0.02, vol: 0.13 * v, type: 'p25', pri: 3 });
        t0 = t + 0.6;
      }
      const rise = ['A4', ['C5', 2], 'F5', ['C5', 2], 'F5', 'A5', 'B4', ['D5', 2], 'G5', ['D5', 2], 'G5', 'B5', ['C6', 2], 'G5', 'E5', 'G5', 'C6', ['E6', 2]]; // 24 steps
      const lead = [...rise, ['G6', 2], '-', 'G6', ['C7', 9]];
      const alto = ['F4', ['A4', 2], 'C5', ['A4', 2], 'C5', 'F5', 'G4', ['B4', 2], 'D5', ['B4', 2], 'D5', 'G5', ['E5', 2], 'E5', 'C5', 'E5', 'G5', ['C6', 2], ['E6', 2], '-', 'E6', ['G6', 9]];
      const bass = [['F3', 3], 'F3', ['F3', 2], ['C4', 2], ['G3', 3], 'G3', ['G3', 2], ['D4', 2], ['C4', 2], ['G3', 2], ['C4', 2], ['E4', 2], ['G3', 2], '-', 'G3', [grand ? 'C2' : 'C3', 9]];
      run({ t: t0, notes: lead, step: b, tail: 0.3, vol: 0.14 * v, type: 'p25', keep: 0.5, pri: 3 });
      run({ t: t0, notes: alto, step: b, tail: 0.3, vol: 0.11 * v, type: 'triangle', keep: 0.5, pri: 3 });
      run({ t: t0, notes: bass, step: b, tail: 0.3, vol: (grand ? 0.21 : 0.18) * v, type: 'triangle', keep: 0.65, pri: 3 });
      if (grand) run({ t: t0, notes: rise, step: b, tail: 0.02, vol: 0.05 * v, type: 'p12', keep: 0.5, shift: 12, pri: 3 });
      for (const k of [0, 8, 16, 24]) noise({ t: t0 + b * k, dur: 0.1, vol: 0.13 * v, f: 1700, q: 0.8, pri: 3 }); // a snare on each chord
      const roll = [];
      for (let i = 0; i < 9; i++) roll.push([i * 0.036, 0.35 + 0.07 * i], [i * 0.036 + 0.02, 0.1]);
      noise({ t: t0 + b * 25, dur: 0.34, vol: 0.16 * v, f: 1900, q: 0.8, pts: roll, pri: 3 });
      const c0 = t0 + b * 28; // the last chord lands
      cymbal(c0, v * 1.1, 0.5);
      run({ t: c0, notes: [['C7', 2], ['E7', 2], ['G7', 2]], step: 0.055, tail: 0.6, vol: 0.14 * v, type: 'sine', keep: 0.7, pri: 3 }); // three bells on one voice
      run({ t: c0 + 0.3, notes: ['C7', 'E7', 'G7', 'C8', 'E8', 'C8', 'G7', 'E7', 'C7', 'E7', 'G7', 'C8'], step: 0.055, tail: 0.25, vol: 0.055 * v, type: 'p12', pri: 3 });
      if (grand) {
        ping(c0 + 0.55, 'C8', 0.08 * v, 0.7);
        ping(c0 + 0.8, 'G7', 0.08 * v, 0.55);
      }
    },

    // ----- FEVER -----
    // A rising siren into a fast arpeggio.
    fever(t, v = 1) {
      tone({ t, f: 420, to: 1500, dur: 0.5, vol: 0.17 * v, type: 'p25', shape: 'hold', r: 0.05, pri: 3 });
      tone({ t, f: 424, to: 1512, dur: 0.5, vol: 0.11 * v, type: 'sawtooth', lp: 3200, shape: 'hold', r: 0.05, pri: 3 });
      swell(t, v * 1.1, 0.5);
      run({ t: t + 0.52, notes: ['C5', 'E5', 'G5', 'C6', 'E5', 'G5', 'C6', 'E6', 'G5', 'C6', 'E6', ['G6', 2]], step: 0.045, tail: 0.25, vol: 0.21 * v, type: 'p25', pri: 3 });
      cymbal(t + 0.52, v * 1.1, 0.45);
    },
    // FEVER over: a falling "power down".
    feverEnd(t, v = 1) {
      run({ t, notes: ['G6', 'E6', 'C6', 'G5', 'E5', 'C5', 'G4', ['C4', 2]], step: 0.05, tail: 0.1, vol: 0.1 * v, type: 'p25', pri: 3 });
      tone({ t, f: 520, to: 55, dur: 0.5, vol: 0.11 * v, type: 'triangle', shape: 'hold', r: 0.12, pri: 3 });
    },

    // ----- the golden capsule -----
    // A sparkling chime. soft = the quiet repeat while the capsule waits.
    golden(t, v = 1, soft = false) {
      const k = soft ? 0.45 : 1;
      const pri = soft ? 1 : 3;
      run({ t, notes: ['E7', 'G7', 'C8', 'G7', ['C8', 2]], step: 0.065, tail: 0.3, vol: 0.11 * v * k, type: 'triangle', keep: 0.55, pri });
      run({ t: t + 0.03, notes: ['C7', 'E7', 'G7', 'E7', ['G7', 2]], step: 0.065, tail: 0.3, vol: 0.055 * v * k, type: 'sine', keep: 0.55, pri });
      if (!soft) bell({ t, f: hz('C7'), dur: 0.7, vol: 0.12 * v, pri });
    },
    // A shower of coins: `n` clinks on two interleaved voices.
    shower(t, v = 1, n = 22) {
      const half = Math.ceil(n / 2);
      for (const k of [0, 1]) {
        const notes = Array.from({ length: half }, () => pick(COINS));
        run({ t: t + k * rnd(0.018, 0.03), notes, step: 0.052, tail: 0.14, vol: (k ? 0.07 : 0.085) * v, type: k ? 'sine' : 'triangle', keep: 0.3, pri: 3 });
      }
    },
    goldenYen(t, v = 1) {
      S.shower(t, v, 26);
      run({ t: t + 0.08, notes: ['E6', 'G6', 'C7', 'E7', ['G7', 3]], step: 0.075, tail: 0.25, vol: 0.12 * v, type: 'p25', keep: 0.5, pri: 3 });
      bell({ t: t + 0.38, f: hz('C7'), dur: 0.7, vol: 0.14 * v, pri: 3 });
      S.kaching(t + 0.66, v * 0.8);
    },
    // The golden FEVER prize: a few coins only, the FEVER siren follows by itself.
    goldenFever(t, v = 1) { S.shower(t, v * 1.3, 10); },
    // The golden 10-pull: a drum roll that swells for `dur` seconds (the ten pops play over it), then a crash.
    drumroll(t, v = 1, dur = 1.1) {
      const pts = [];
      const n = Math.floor(dur / 0.04);
      for (let i = 0; i < n; i++) pts.push([i * 0.04, 0.3 + 0.7 * (i / n)], [i * 0.04 + 0.024, 0.08]);
      noise({ t, dur, vol: 0.14 * v, f: 1900, q: 0.7, pts, pri: 3 });
      tone({ t, f: 180, to: 240, dur, vol: 0.05 * v, type: 'triangle', shape: 'hold', pri: 3 });
      cymbal(t + dur, v * 0.8, 0.6);
      tone({ t: t + dur, f: 150, to: 50, dur: 0.16, vol: 0.08 * v, type: 'sine', pri: 3 });
    },

    // ----- the interface -----
    click(t) { tone({ t, f: 1500, to: 1050, dur: 0.035, vol: 0.11, type: 'sine' }); },
    tab(t) { tone({ t, f: hz('A6'), dur: 0.045, vol: 0.06, type: 'p12' }); },
    open(t) { tone({ t, f: 420, to: 980, dur: 0.12, vol: 0.12, type: 'triangle' }); },
    close(t) { tone({ t, f: 980, to: 420, dur: 0.12, vol: 0.12, type: 'triangle' }); },
    // "No": a low, gentle double buzz.
    deny(t) {
      for (const dt of [0, 0.115]) tone({ t: t + dt, f: 165, dur: 0.085, vol: 0.12, type: 'square', lp: 850, shape: 'hold', a: 0.008, r: 0.025 });
    },
  };
  return S;
}
