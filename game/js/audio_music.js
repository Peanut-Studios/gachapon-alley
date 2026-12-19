// The music of Gachapon Alley: one chiptune city-pop loop, written as data and played by a lookahead scheduler
// on the AudioContext clock (audio.js calls tick() every 40 ms; notes are booked ~0.35 s ahead, never one timer per note).
//
// 32 bars in C major at 108 BPM (71 seconds a loop):
//   A  (bars 1-16)  the "royal road" of J-pop, IVmaj7 - V7 - iii7 - vi7, with a bouncy syncopated tune
//   B  (bars 17-32) ii7 - V7 - Imaj7 - vi7 with long held notes, then IVmaj7 - IVm6 - iii7 - VI7 up to the high point
//                   and a ii7 - V7 - Imaj7 - I7 turnaround back into A
// Every second time around, the first 8 bars drop the lead for a soft arpeggio (a breather), so the loop is 64 bars to the ear.
// FEVER: the same tune 12% faster, four-on-the-floor kick, 16th-note hats and a fast octave arpeggio on top.
// Instruments: 25% pulse lead (light vibrato, a dotted-eighth echo), a lowpassed square pad stabbing 7th chords,
// a triangle bass bouncing in octaves, sine kick, noise snare and hats.
import { hz, midi, MUSIC_LEVEL } from './audio_engine.js';

export const BPM = 108;
export const FEVER_SPEED = 1.12;
const SWING = 0.1; // the off 16ths arrive this fraction of a step late: the bounce
const AHEAD = 0.35; // seconds of music kept booked

// bass = the root the bass bounces on; pad = the three notes the pad stabs (third, fifth, seventh: with the bass, a 7th chord).
const CHORDS = {
  Fmaj7: { bass: 'F2', pad: ['A3', 'C4', 'E4'] },
  G7: { bass: 'G2', pad: ['B3', 'D4', 'F4'] },
  Em7: { bass: 'E2', pad: ['G3', 'B3', 'D4'] },
  Am7: { bass: 'A2', pad: ['G3', 'C4', 'E4'] },
  Cmaj7: { bass: 'C3', pad: ['G3', 'B3', 'E4'] },
  C7: { bass: 'C3', pad: ['G3', 'Bb3', 'E4'] },
  Dm7: { bass: 'D3', pad: ['A3', 'C4', 'F4'] },
  E7: { bass: 'E2', pad: ['G#3', 'B3', 'D4'] },
  A7: { bass: 'A2', pad: ['G3', 'C#4', 'E4'] },
  Fm6: { bass: 'F2', pad: ['Ab3', 'C4', 'D4'] },
};

// One bar per line: [chord, lead]. The lead is 'note:length' in 16ths ('-' is a rest); every bar adds up to 16.
export const SONG = [
  // A1
  ['Fmaj7', 'E5:2 -:1 E5:1 G5:2 A5:2 -:2 C6:2 A5:4'],
  ['G7', 'G5:3 F5:1 G5:2 D5:2 -:2 D5:2 F5:2 G5:2'],
  ['Em7', 'E5:2 -:1 E5:1 G5:2 B5:2 -:2 D6:2 B5:4'],
  ['Am7', 'A5:3 G5:1 E5:4 -:2 C5:2 D5:2 E5:2'],
  ['Fmaj7', 'A5:2 -:1 A5:1 C6:2 A5:2 -:2 G5:2 E5:4'],
  ['G7', 'D5:2 F5:2 G5:2 B5:2 A5:3 G5:1 F5:2 D5:2'],
  ['Cmaj7', 'E5:6 G5:2 C6:4 B5:2 G5:2'],
  ['C7', 'Bb5:3 G5:1 E5:4 -:4 C5:2 D5:2'],
  // A2
  ['Fmaj7', 'E5:2 -:1 E5:1 G5:2 A5:2 -:2 C6:2 E6:4'],
  ['G7', 'D6:3 B5:1 G5:2 F5:2 -:2 G5:2 A5:2 B5:2'],
  ['Em7', 'G5:2 -:1 G5:1 B5:2 D6:2 -:2 E6:2 D6:4'],
  ['Am7', 'C6:3 A5:1 E5:4 -:2 A5:2 G5:2 E5:2'],
  ['Dm7', 'F5:2 A5:2 C6:2 A5:2 D6:3 C6:1 A5:4'],
  ['G7', 'B5:2 -:1 B5:1 D6:2 B5:2 G5:2 F5:2 D5:4'],
  ['Cmaj7', 'E5:3 G5:3 C6:2 -:2 B5:2 C6:4'],
  ['C7', '-:2 G5:2 Bb5:2 C6:2 E6:4 -:4'],
  // B1
  ['Dm7', 'A5:6 F5:2 D5:4 F5:2 A5:2'],
  ['G7', 'G5:6 D5:2 B4:4 D5:2 G5:2'],
  ['Cmaj7', 'E5:4 -:2 E5:2 G5:4 B5:4'],
  ['Am7', 'A5:8 -:2 E5:2 G5:2 A5:2'],
  ['Dm7', 'C6:6 A5:2 F5:4 A5:2 C6:2'],
  ['E7', 'B5:6 G#5:2 E5:4 G#5:2 B5:2'],
  ['Am7', 'C6:4 -:2 C6:2 B5:2 A5:2 G5:4'],
  ['C7', 'E5:4 G5:4 Bb5:4 C6:2 D6:2'],
  // B2
  ['Fmaj7', 'E6:3 E6:3 C6:2 A5:4 C6:2 E6:2'],
  ['Fm6', 'D6:3 D6:3 C6:2 Ab5:4 C6:2 D6:2'],
  ['Em7', 'B5:3 B5:3 G5:2 E5:4 G5:2 B5:2'],
  ['A7', 'A5:4 C#6:4 E6:4 -:2 A5:2'],
  ['Dm7', 'D6:2 -:1 D6:1 C6:2 A5:2 -:2 F5:2 A5:4'],
  ['G7', 'G5:2 -:1 G5:1 B5:2 D6:2 -:2 F6:2 D6:4'],
  ['Cmaj7', 'E6:6 C6:2 G5:4 E5:4'],
  ['C7', 'G5:4 Bb5:4 -:4 C5:2 D5:2'],
];

// Drum patterns, 16 steps a bar: x = hit, o = open hat, - = soft hit, . = nothing.
const DRUMS = {
  a: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.o.' },
  b1: { kick: 'x.......x.......', snare: '....-.......-...', hat: '..x...x...x...o.' },
  b2: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.' },
  fever: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x-x-x-x-x-x-x-o-' },
  rest: { kick: 'x.......x.......', snare: '............-...', hat: '..x...x...x...x.' },
};
const FILL = '....x.......x.x-'; // the snare at the end of every 8 bars
const LEVEL = { lead: 0.1, pad: 0.046, bass: 0.2, kick: 0.24, snare: 0.11, hat: 0.04, arp: 0.034, soft: 0.06 };

// SONG -> per bar: the chord, and for each of the 16 steps the lead note that starts there ([midi, length] or null).
export function compile(song = SONG) {
  return song.map(([name, line]) => {
    const chord = CHORDS[name];
    const lead = new Array(16).fill(null);
    let at = 0;
    for (const token of line.split(/\s+/)) {
      const [note, len] = token.split(':');
      if (note !== '-' && at < 16) lead[at] = [midi(note), Number(len)];
      at += Number(len);
    }
    return { name, steps: at, lead, pad: chord.pad.map(midi), bass: midi(chord.bass) };
  });
}

export function buildMusic(E) {
  const { ctx, tone, noise } = E;
  const bars = compile();

  // The pad goes through one soft lowpass; the lead through a gentler one and a quiet dotted-eighth echo.
  const padBus = ctx.createBiquadFilter();
  padBus.type = 'lowpass'; padBus.frequency.value = 1700; padBus.Q.value = 0.4;
  padBus.connect(E.musicBus);
  const leadBus = ctx.createBiquadFilter();
  leadBus.type = 'lowpass'; leadBus.frequency.value = 5200; leadBus.Q.value = 0.4;
  leadBus.connect(E.musicBus);
  const echo = ctx.createDelay(1);
  const echoOut = ctx.createGain();
  const echoBack = ctx.createGain();
  echoOut.gain.value = 0.17; echoBack.gain.value = 0.26;
  leadBus.connect(echo); echo.connect(echoOut); echoOut.connect(E.musicBus); echo.connect(echoBack); echoBack.connect(echo);

  let playing = false;
  let bar = 0; let step = 0; let pass = 0;
  let nextT = 0;
  let fever = false; let wantFever = false;
  let sd = 60 / BPM / 4; // seconds per 16th step
  echo.delayTime.value = sd * 3;
  const stats = { steps: 0, bars: 0, firstT: 0, lastT: 0, bpm: BPM, fever: false };

  // The tempo and the FEVER variation only change on a bar line.
  function startBar(t) {
    if (fever !== wantFever || stats.bars === 0) {
      fever = wantFever;
      sd = 60 / (BPM * (fever ? FEVER_SPEED : 1)) / 4;
      echo.delayTime.cancelScheduledValues(t);
      echo.delayTime.setTargetAtTime(sd * 3, t, 0.03);
    }
    stats.bars += 1; stats.bpm = 15 / sd; stats.fever = fever;
  }

  function playStep(t0) {
    const B = bars[bar];
    const odd = step & 1;
    const t = t0 + (odd ? sd * SWING : 0);
    const gate = (len) => len * sd - 0.03 - (odd ? sd * SWING : 0); // a note ends before the next one starts
    const breather = (pass & 1) === 1 && bar < 8 && !fever;
    const kit = fever ? DRUMS.fever : breather ? DRUMS.rest : bar < 16 ? DRUMS.a : bar < 24 ? DRUMS.b1 : DRUMS.b2;
    const m = { music: true };

    // lead
    const note = B.lead[step];
    if (note && !breather) {
      const dur = gate(note[1]);
      const pts = dur > 0.2 ? [[0.008, 1], [0.1, 0.74], [dur - 0.05, 0.64]] : [[0.008, 1], [dur - 0.04, 0.7]];
      tone({ ...m, t, f: hz(note[0]), dur, vol: LEVEL.lead, type: 'p25', vib: note[1] >= 3, out: leadBus, pts });
    }
    // breather: a soft arpeggio of the chord in 8ths instead of the lead
    if (breather && !odd) {
      const k = step >> 1;
      tone({ ...m, t, f: hz(B.pad[[0, 1, 2, 1, 0, 1, 2, 1][k]] + (k === 6 ? 24 : 12)), dur: gate(2), vol: LEVEL.soft, type: 'triangle', out: leadBus });
    }
    // pad: stabs on 1 and on the "and" of 2; held for the whole bar in the first half of B
    const held = bar >= 16 && bar < 24 && !fever;
    const padLen = held ? (step === 0 ? 15 : 0) : step === 0 ? 5 : step === 6 ? 9 : 0;
    if (padLen) {
      for (const p of B.pad) tone({ ...m, t, f: hz(p), dur: gate(padLen), vol: LEVEL.pad * (held ? 0.85 : 1), type: 'square', shape: 'hold', a: held ? 0.04 : 0.012, r: 0.09, out: padBus });
    }
    // bass: low root on the beats, the octave above on the off-beats, a fifth to turn around every other bar
    if (!odd) {
      const hi = (step & 2) === 2;
      const turn = step === 14 && (bar & 1) === 1;
      const p = B.bass + (turn ? 7 : hi ? 12 : 0);
      const dur = gate(hi ? 1.4 : 2);
      tone({ ...m, t, f: hz(p), dur, vol: LEVEL.bass * (hi ? 0.8 : 1), type: 'triangle', pts: [[0.006, 1], [0.07, 0.8], [dur - 0.03, 0.6]] });
    }
    // drums
    if (kit.kick[step] === 'x') tone({ ...m, t, f: 150, to: 48, glide: 0.09, dur: 0.15, vol: LEVEL.kick, type: 'sine', a: 0.003 });
    const sn = (bar & 7) === 7 ? FILL[step] : kit.snare[step];
    if (sn !== '.') noise({ ...m, t, dur: 0.11, vol: LEVEL.snare * (sn === '-' ? 0.5 : 1), f: 1900, q: 0.6 });
    const hat = kit.hat[step];
    if (hat !== '.') noise({ ...m, t, dur: hat === 'o' ? 0.09 : 0.03, vol: LEVEL.hat * (hat === '-' ? 0.55 : 1), filter: 'highpass', f: 7500 });
    // FEVER: a fast octave arpeggio over the chord
    if (fever) {
      const p = B.pad[(step >> 1) % 3] + (odd ? 24 : 12);
      tone({ ...m, t, f: hz(p), dur: gate(1), vol: LEVEL.arp, type: 'p12', out: leadBus });
    }
  }

  return {
    stats,
    get playing() { return playing; },
    start() {
      if (playing) return;
      playing = true;
      nextT = 0;
      E.musicBus.gain.cancelScheduledValues(ctx.currentTime);
      E.musicBus.gain.setTargetAtTime(MUSIC_LEVEL, ctx.currentTime, 0.08);
    },
    stop() {
      if (!playing) return;
      playing = false;
      E.musicBus.gain.cancelScheduledValues(ctx.currentTime);
      E.musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
    setFever(on) { wantFever = !!on; },
    resync() { nextT = 0; },
    // Books every step that starts in the next AHEAD seconds.
    tick() {
      if (!playing) return;
      const now = ctx.currentTime;
      if (nextT < now + 0.02) nextT = now + 0.08; // fell behind (a long hitch, a hidden tab): carry on from here, no burst of notes
      while (nextT < now + AHEAD) {
        if (step === 0) startBar(nextT);
        playStep(nextT);
        if (!stats.steps) stats.firstT = nextT;
        stats.steps += 1; stats.lastT = nextT;
        nextT += sd;
        step += 1;
        if (step === 16) { step = 0; bar += 1; if (bar === bars.length) { bar = 0; pass += 1; } }
      }
    },
  };
}
