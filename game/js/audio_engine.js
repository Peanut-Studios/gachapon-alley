// The sound engine of Gachapon Alley: the AudioContext, the master chain and the four kinds of voice
// (tone, noise, bell, run) that the effects (audio_sfx.js) and the music (audio_music.js) are built from.
// Everything is synthesized: no audio files. audio.js owns the settings and decides what plays when.
//
// Chain: voices -> sfx bus / music bus -> master (volume) -> compressor (limiter) -> trim -> soft clip -> speakers.
// Every voice fades in (>= 3 ms) and fades to zero before its source stops, then disconnects itself: no clicks, no leaks.

// The most voices that may sound at once: 24 in total, 10 kept for the music (it is never starved) and 14 for effects.
// An effect voice has a priority:
//   0 = pops, ticks and coins: at most own[0] of them at once
//   1 = interface, crank and small jingles: at most own[1] of them at once
//   2 = the full rare-capsule jingles: only while fewer than `rare` effect voices sound (audio.js asks room() first)
//   3 = jackpots, fanfares and the short sounds that must not be dropped: anything up to the 14
// Low priorities book their voices at the last moment and jingles book theirs seconds ahead, so a jingle keeps its voices.
export const VOICE_CAP = { total: 24, music: 10, sfx: 14, rare: 11, own: [4, 5] };
export const MUSIC_LEVEL = 0.48; // gain of the music bus: it sits under the effects
export const SFX_LEVEL = 1.5; // gain of the effects bus
// The compressor adds make-up gain by itself (x1.29 with the settings below); this takes it back out, so that a quiet
// sound passes at its own level. Measured by tools/audio_check.mjs ("chain gain").
const TRIM = 0.777;

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'C5', 'G#4', 'Bb3' -> MIDI note number (numbers pass through).
export function midi(name) {
  if (typeof name === 'number') return name;
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note: ${name}`);
  return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1);
}
export const hz = (note) => 440 * 2 ** ((midi(note) - 69) / 12);

// Counts the voices booked for every 10 ms of the near future, so that the caps hold for sounds scheduled ahead.
const SLOT = 0.01;
const RING = 4096; // 41 seconds
function makeMeter() {
  const at = new Int32Array(RING).fill(-1);
  const sfx = new Uint8Array(RING); // all effect voices
  const own = [new Uint8Array(RING), new Uint8Array(RING)]; // of those, the priority 0 and the priority 1 voices
  const mus = new Uint8Array(RING);
  const cell = (k) => { const i = k & (RING - 1); if (at[i] !== k) { at[i] = k; sfx[i] = 0; own[0][i] = 0; own[1][i] = 0; mus[i] = 0; } return i; };
  const span = (t0, t1) => { const k0 = Math.floor(t0 / SLOT); return [k0, Math.max(k0, Math.ceil(t1 / SLOT) - 1)]; };
  const meter = {
    peakSfx: 0, peakMusic: 0, peakTotal: 0,
    // Books n voices from t0 to t1 when the caps allow it; otherwise books nothing and returns false.
    // pri: 0..3 for an effect voice, 'music' for a music voice.
    claim(t0, t1, n, pri) {
      const [k0, k1] = span(t0, t1);
      const music = pri === 'music';
      const mine = music ? mus : own[pri];
      const limit = music ? VOICE_CAP.music : pri === 2 ? VOICE_CAP.rare : VOICE_CAP.sfx;
      for (let k = k0; k <= k1; k++) {
        const i = cell(k);
        if ((music ? mus[i] : sfx[i]) + n > limit) return false;
        if (!music && mine && mine[i] + n > VOICE_CAP.own[pri]) return false;
      }
      for (let k = k0; k <= k1; k++) {
        const i = cell(k);
        if (music) mus[i] += n; else { sfx[i] += n; if (mine) mine[i] += n; }
        if (sfx[i] > meter.peakSfx) meter.peakSfx = sfx[i];
        if (mus[i] > meter.peakMusic) meter.peakMusic = mus[i];
        if (sfx[i] + mus[i] > meter.peakTotal) meter.peakTotal = sfx[i] + mus[i];
      }
      return true;
    },
    // The most effect voices booked at any moment from t0 to t1.
    busiest(t0, t1) {
      const [k0, k1] = span(t0, t1);
      let most = 0;
      for (let k = k0; k <= k1; k++) most = Math.max(most, sfx[cell(k)]);
      return most;
    },
  };
  return meter;
}

// A pulse wave with the given duty cycle (the classic chip lead), band-limited to 24 harmonics so it is never harsh.
function pulseWave(ctx, duty) {
  const n = 25;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) real[k] = (4 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return ctx.createPeriodicWave(real, imag);
}

// Linear up to 0.6, then a smooth knee that never passes 0.89: whatever gets past the compressor cannot clip.
function softClipCurve() {
  const n = 4097;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
  }
  return c;
}

// Returns the engine, or null when the browser has no Web Audio. May throw: the caller catches.
export function createEngine(volume) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  let ctx;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = new AC(); }

  const master = ctx.createGain();
  master.gain.value = volume;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 6;
  limiter.ratio.value = 14;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.16;
  const trim = ctx.createGain();
  trim.gain.value = TRIM;
  const clip = ctx.createWaveShaper();
  clip.curve = softClipCurve();
  master.connect(limiter); limiter.connect(trim); trim.connect(clip); clip.connect(ctx.destination);

  const sfxBus = ctx.createGain();
  sfxBus.gain.value = SFX_LEVEL;
  sfxBus.connect(master);
  const musicBus = ctx.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(master);

  // One shared vibrato for the music lead (5.6 Hz, 7 cents): notes plug into it while they sound.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.6;
  const vibrato = ctx.createGain();
  vibrato.gain.value = 7;
  lfo.connect(vibrato);
  lfo.start();

  const noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const waves = { p25: pulseWave(ctx, 0.25), p12: pulseWave(ctx, 0.125) };
  const meter = makeMeter();
  const stats = { started: 0, live: 0, refused: [0, 0, 0, 0], refusedMusic: 0, refusedIn: {} }; // refusedIn: by effect (E.tag), for the check

  const setWave = (osc, type) => { if (waves[type]) osc.setPeriodicWave(waves[type]); else osc.type = type || 'square'; };
  const startAt = (o) => Math.max(o.t || 0, ctx.currentTime + 0.003);
  function book(t0, t1, o, n = 1) {
    const pri = o.pri === undefined ? 1 : o.pri;
    const ok = meter.claim(t0, t1, n, o.music ? 'music' : pri);
    if (ok) { stats.started += n; stats.live += n; } else if (o.music) stats.refusedMusic += n; else { stats.refused[pri] += n; stats.refusedIn[E.tag] = (stats.refusedIn[E.tag] || 0) + n; }
    return ok;
  }
  // The volume envelope: from zero, a short attack, then 'pluck' (decays over the whole note, the default),
  // 'hold' (stays, short release) or `pts` ([[seconds, level 0..1], ...] joined by straight lines). Always ends at zero.
  function envelope(gain, t0, end, o) {
    const dur = end - t0;
    const vol = o.vol === undefined ? 0.2 : o.vol;
    gain.setValueAtTime(0, t0);
    if (o.pts) {
      for (const [dt, level] of o.pts) if (dt < dur - 0.004) gain.linearRampToValueAtTime(level * vol, t0 + Math.max(0.003, dt));
      gain.linearRampToValueAtTime(0, end);
      return;
    }
    gain.linearRampToValueAtTime(vol, t0 + Math.min(o.a || 0.004, dur * 0.4));
    if (o.shape === 'hold') {
      gain.setValueAtTime(vol, end - Math.min(o.r || 0.03, dur * 0.5));
    } else {
      gain.exponentialRampToValueAtTime(Math.max(vol * 0.02, 1e-4), end - 0.008);
    }
    gain.linearRampToValueAtTime(0, end);
  }
  // Wires source -> (filter) -> gain -> bus, and unplugs everything when the source ends.
  function wire(src, g, o, filter, vibTarget) {
    if (filter) { src.connect(filter); filter.connect(g); } else src.connect(g);
    g.connect(o.out || (o.music ? musicBus : sfxBus));
    if (vibTarget) vibrato.connect(vibTarget);
    src.onended = () => {
      stats.live -= 1;
      try { src.disconnect(); g.disconnect(); if (filter) filter.disconnect(); if (vibTarget) vibrato.disconnect(vibTarget); } catch { /* already gone */ }
    };
  }

  const E = {
    ctx, master, sfxBus, musicBus, meter, stats, tap: clip, tag: '',
    now: () => ctx.currentTime,
    // How many more voices a full rare-capsule jingle may take from t0 to t1 (one that needs more plays its short form).
    room: (t0, t1) => VOICE_CAP.rare - meter.busiest(Math.max(t0, ctx.currentTime), t1),

    // One oscillator note. o: t (start, context time), f (Hz), dur (seconds, fade included), vol, type ('square',
    // 'triangle', 'sine', 'sawtooth', 'p25', 'p12'), to + glide (pitch slide), lp (lowpass Hz), vib (lead vibrato),
    // shape / a / r / pts (see envelope), pri (0..3), music (books a music voice), out (node to play into).
    tone(o) {
      const t0 = startAt(o);
      const end = t0 + Math.max(0.016, o.dur || 0.1);
      if (!book(t0, end + 0.02, o)) return false;
      const osc = ctx.createOscillator();
      setWave(osc, o.type);
      osc.frequency.setValueAtTime(o.f, t0);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + (o.glide || end - t0));
      const g = ctx.createGain();
      envelope(g.gain, t0, end, o);
      let filter = null;
      if (o.lp) { filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = o.lp; filter.Q.value = 0.5; }
      wire(osc, g, o, filter, o.vib ? osc.detune : null);
      osc.start(t0);
      osc.stop(end + 0.02);
      return true;
    },

    // Filtered white noise. o: t, dur, vol, filter ('bandpass' | 'highpass' | 'lowpass'), f, q, to (filter sweep), envelope fields.
    noise(o) {
      const t0 = startAt(o);
      const end = t0 + Math.max(0.016, o.dur || 0.05);
      if (!book(t0, end + 0.02, o)) return false;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = o.filter || 'bandpass';
      filter.frequency.setValueAtTime(o.f || 2000, t0);
      if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, end);
      filter.Q.value = o.q || 1;
      const g = ctx.createGain();
      envelope(g.gain, t0, end, o);
      wire(src, g, o, filter, null);
      src.start(t0, Math.random() * 1.2);
      src.stop(end + 0.02);
      return true;
    },

    // A bell: a sine with a shorter, quieter inharmonic partial above it (two voices).
    bell(o) {
      const dur = o.dur || 0.6;
      const ok = E.tone({ ...o, type: 'sine', dur, a: 0.003, shape: 'pluck' });
      if (ok) E.tone({ ...o, type: 'sine', f: o.f * 2.76, to: 0, vol: (o.vol || 0.2) * 0.3, dur: dur * 0.45, a: 0.003, shape: 'pluck' });
      return ok;
    },

    // A whole phrase on ONE oscillator (how a sound chip plays an arpeggio): the pitch steps from note to note and
    // the volume re-attacks on each. o: notes (each a note name / MIDI number, null for a rest, or [note, steps]),
    // step (seconds), shift (semitones), keep (level a note has decayed to when the next one starts), tail (seconds the last note rings on).
    run(o) {
      const t0 = startAt(o);
      const seq = o.notes.map((x) => (Array.isArray(x) ? x : [x, 1]));
      const total = seq.reduce((sum, x) => sum + x[1], 0) * o.step;
      const end = t0 + total + (o.tail === undefined ? 0.06 : o.tail);
      if (!book(t0, end + 0.02, o)) return false;
      const osc = ctx.createOscillator();
      setWave(osc, o.type);
      const g = ctx.createGain();
      const vol = o.vol === undefined ? 0.15 : o.vol;
      const keep = o.keep || 0.4;
      let t = t0;
      let level = 0;
      for (const [note, len] of seq) {
        const t1 = t + len * o.step;
        g.gain.setValueAtTime(level, t);
        if (note === null || note === '-') {
          g.gain.linearRampToValueAtTime(0, Math.min(t1, t + 0.02));
          level = 0;
        } else {
          osc.frequency.setValueAtTime(hz(midi(note) + (o.shift || 0)), t);
          g.gain.linearRampToValueAtTime(vol, t + 0.004);
          level = vol * keep;
          g.gain.exponentialRampToValueAtTime(level, t1);
        }
        t = t1;
      }
      g.gain.setValueAtTime(level, t);
      if (level > 0 && end - t > 0.012) g.gain.exponentialRampToValueAtTime(Math.max(vol * 0.02, 1e-4), end - 0.008);
      g.gain.linearRampToValueAtTime(0, end);
      wire(osc, g, o, null, null);
      osc.start(t0);
      osc.stop(end + 0.02);
      return true;
    },
  };
  return E;
}
