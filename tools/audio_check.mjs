// Measures every sound of the game in a real (headless) browser, because nobody can listen in CI.
// Usage: node tools/audio_check.mjs      (about 40 seconds; exits 1 when a check fails)
// It opens tools/audio_demo.html, taps the final output (after the limiter) with an AudioWorklet and prints, for every
// effect and for 20 seconds of music (normal and FEVER): the peak, the RMS level and how long it was audible.
// Fails when: a sound is silent, anything peaks above 0.98, any call throws, a storm of 2,000 pulls in 5 seconds
// starts more voices than the cap, anything sounds before init(), with ?mute=1, in a hidden tab or with the
// effects / music switched off, the FEVER music is not faster, or the SECRET jingle is not the biggest capsule sound.
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
import { SONG, BPM, FEVER_SPEED, compile } from '../game/js/audio_music.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const started = Date.now();
const server = await serve('.');
const url = `http://127.0.0.1:${server.address().port}/tools/audio_demo.html`;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const fails = [];
const fail = (msg) => { fails.push(msg); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const f3 = (x) => x.toFixed(3);

async function open(query = '') {
  const page = await browser.newPage();
  page.on('pageerror', (e) => fail(`page error: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') fail(`console error: ${m.text()}`); });
  await page.goto(url + query);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 });
  return page;
}
// init() + the tap. settings: what to pass to audio.set().
async function start(page, settings) {
  await page.evaluate(async (s) => { demo.audio.set(s); demo.init(); await demo.tap(); }, settings);
  await page.waitForFunction(() => demo.debug.engine && demo.debug.engine.ctx.state === 'running', null, { timeout: 5000 });
  await sleep(200);
}
const errorsOf = (page) => page.evaluate(() => ({ n: demo.debug.stats.errors, last: demo.debug.stats.lastError }));
async function noErrors(page, where) { const e = await errorsOf(page); if (e.n) fail(`${where}: ${e.n} error(s) inside audio.js: ${e.last}`); }

// Fires one effect and measures it until it has been quiet for `settle` seconds (or for `hold` seconds flat).
async function measure(page, name, { settle = 0.35, max = 9, hold = 0, after = null } = {}) {
  const from = await page.evaluate(() => { demo.debug.engine.meter.peakSfx = 0; return demo.mark(); });
  await page.evaluate((n) => demo.fire(n), name);
  const t0 = Date.now();
  let m;
  for (;;) {
    await sleep(70);
    m = await page.evaluate((f) => demo.measure(f), from);
    const waited = (Date.now() - t0) / 1000;
    if (hold ? waited >= hold : (m.audible > 0 && m.quiet >= settle) || waited >= max) break;
  }
  if (after) { await page.evaluate((n) => demo.fire(n), after); await sleep(600); m = await page.evaluate((f) => demo.measure(f), from); }
  m.voices = await page.evaluate(() => demo.debug.engine.meter.peakSfx);
  // every voice must have ended and unplugged itself
  try { await page.waitForFunction(() => demo.debug.engine.stats.live === 0, null, { timeout: 3000 }); } catch { fail(`${name}: ${await page.evaluate(() => demo.debug.engine.stats.live)} voice(s) never ended`); }
  await sleep(150);
  return { name, ...m };
}
function judge(row) {
  if (row.peak < 0.01) fail(`${row.name}: silent (peak ${f3(row.peak)})`);
  if (row.peak > 0.98) fail(`${row.name}: peaks at ${f3(row.peak)} after the limiter`);
  return row;
}
// Stays silent for `seconds`?
async function silent(page, what, seconds = 0.6) {
  const from = await page.evaluate(() => demo.mark());
  await sleep(seconds * 1000);
  const m = await page.evaluate((f) => demo.measure(f), from);
  if (m.peak >= 0.002) fail(`${what}: expected silence, peak ${f3(m.peak)}`);
  return m.peak;
}
async function hide(page, on) {
  await page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, on);
}

// The tempo of a recording, from the autocorrelation of its loudness: the 8th-note period p that best lines up
// with itself at p, 2p, 4p and 8p (the long lags make it precise to a fraction of a percent).
function tempo(env, rate) {
  const block = 128 / rate;
  const mean = env.reduce((a, b) => a + b, 0) / env.length;
  const x = env.map((v) => v - mean);
  const lo = 0.215 / block; const hi = 0.32 / block; // 8th notes from 94 to 140 BPM
  const ac = new Float64Array(Math.ceil(hi * 8) + 2);
  for (let lag = 1; lag < ac.length; lag++) { let s = 0; for (let i = lag; i < x.length; i++) s += x[i] * x[i - lag]; ac[lag] = s / (x.length - lag); }
  const at = (lag) => { const i = Math.floor(lag); return ac[i] + (ac[i + 1] - ac[i]) * (lag - i); };
  let best = -Infinity; let period = lo;
  for (let p = lo; p <= hi; p += 0.02) { const score = at(p) + at(2 * p) + at(4 * p) + at(8 * p); if (score > best) { best = score; period = p; } }
  return 30 / (period * block);
}

const PULLS = ['crank (manual)', 'crank (lucky cat)', 'pull N', 'pull N manual (+coin)', 'pull R', 'pull SR', 'pull SSR', 'pull UR', 'pull SECRET', 'pull N + new', 'pull N + holo', 'pull N + star', 'pull SSR, other machine'];
const EVENTS = ['unlock', 'upgrade', 'shop', 'set', 'win', 'complete', 'fever', 'feverEnd', 'goldenClaim yen', 'goldenClaim fever', 'goldenClaim tenpull'];
const UI = ['ui click', 'ui buy', 'ui deny', 'ui tab', 'ui open', 'ui close'];
const QUIET = { sfx: true, music: false, volume: 0.7 };

// ----- job: capsule and crank sounds -----
async function jobPulls() {
  const page = await open();
  await start(page, QUIET);
  const rows = [];
  for (const name of PULLS) rows.push(judge(await measure(page, name)));
  await noErrors(page, 'pulls');
  await page.close();
  return rows;
}
// ----- job: the other game events -----
async function jobEvents() {
  const page = await open();
  await start(page, QUIET);
  const rows = [];
  for (const name of EVENTS) rows.push(judge(await measure(page, name)));
  // the golden capsule: the chime must repeat while it waits and stop when it goes
  const g = judge(await measure(page, 'golden', { hold: 3.6, after: 'goldenGone' }));
  g.name = 'golden (3.6 s, with repeats)';
  if (g.audible < 3.0) fail(`golden: the chime did not repeat (audible for ${f3(g.audible)} s)`);
  rows.push(g);
  await sleep(700);
  await silent(page, 'after goldenGone', 2.0);
  await noErrors(page, 'events');
  await page.close();
  return rows;
}
// 2,000 pull events in 5 seconds through audio.handle(): the voice cap, the limiter and the pop throttle must hold.
async function storm(page, mix) {
  const mark = await page.evaluate(() => {
    const E = demo.debug.engine; const s = demo.debug.stats;
    E.meter.peakSfx = 0; E.meter.peakMusic = 0; E.meter.peakTotal = 0; E.stats.started = 0; E.stats.refused = [0, 0, 0, 0]; E.stats.refusedMusic = 0; E.stats.refusedIn = {};
    s.pops = 0; s.popsDropped = 0; s.merged = 0; s.minis = 0; s.popTimes.length = 0;
    return demo.mark();
  });
  const sent = await page.evaluate((m) => demo.storm(2000, 5, m), mix);
  await sleep(3500);
  const st = await page.evaluate((f) => {
    const E = demo.debug.engine; const s = demo.debug.stats;
    const times = s.popTimes.slice().sort((a, b) => a - b);
    let most = 0;
    for (let i = 0, j = 0; i < times.length; i++) { while (times[i] - times[j] >= 1) j += 1; most = Math.max(most, i - j + 1); }
    return { level: demo.measure(f), peakSfx: E.meter.peakSfx, peakMusic: E.meter.peakMusic, peakTotal: E.meter.peakTotal, voices: E.stats.started, refused: E.stats.refused, refusedIn: E.stats.refusedIn, refusedMusic: E.stats.refusedMusic, pops: s.pops, popsDropped: s.popsDropped, minis: s.minis, merged: s.merged, mostPopsInASecond: most, caps: demo.debug.caps };
  }, mark);
  const name = `${mix} storm`;
  if (st.peakTotal > st.caps.total) fail(`${name}: ${st.peakTotal} voices at once, the cap is ${st.caps.total}`);
  if (st.level.peak > 0.98) fail(`${name}: peaks at ${f3(st.level.peak)} after the limiter`);
  if (st.level.peak < 0.05) fail(`${name}: silent`);
  if (st.mostPopsInASecond > 12) fail(`${name}: ${st.mostPopsInASecond} pops in one second, expected about 10`);
  if (st.refusedMusic) fail(`${name}: ${st.refusedMusic} music notes were refused a voice`);
  return { mix, sent, ...st };
}
// ----- job: before init, interface sounds, switches, hidden tab, the chain gain, the storm -----
async function jobMisc() {
  const page = await open();
  const out = { rows: [] };
  const pre = await page.evaluate(() => {
    let threw = '';
    try {
      demo.audio.handle([{ type: 'pull', machine: 0, rarity: 'SECRET', isNew: true, holo: true, manual: true }, { type: 'fever' }, { type: 'win' }], demo.game);
      for (const n of ['click', 'buy', 'deny', 'tab', 'open', 'close', 'nonsense']) demo.audio.ui(n);
      demo.audio.handle(null); demo.audio.handle([{}], null); demo.audio.set(null); demo.audio.set({ volume: 'x' });
    } catch (e) { threw = String(e); }
    return { threw, contexts: window.__ctxCount, engine: !!demo.debug.engine, get: demo.audio.get() };
  });
  out.pre = pre;
  if (pre.threw) fail(`before init(): a call threw: ${pre.threw}`);
  if (pre.contexts !== 0 || pre.engine) fail('before init(): an AudioContext was made');
  if (pre.get.sfx !== true || pre.get.music !== true || pre.get.volume !== 0.7) fail(`defaults are wrong: ${JSON.stringify(pre.get)}`);
  await start(page, QUIET);
  out.contexts = await page.evaluate(() => { for (let i = 0; i < 5; i++) demo.audio.init(); return window.__ctxCount; });
  if (out.contexts !== 1) fail(`init() made ${out.contexts} AudioContexts, expected 1`);
  out.saved = await page.evaluate(() => localStorage.getItem('gachapon-alley.audio'));
  if (out.saved !== JSON.stringify(QUIET)) fail(`settings were not saved: ${out.saved}`);
  for (const name of UI) out.rows.push(judge(await measure(page, name)));

  // effects off: nothing sounds
  await page.evaluate(() => { demo.audio.set({ sfx: false }); demo.fire('pull SSR'); demo.fire('ui buy'); demo.fire('unlock'); });
  out.sfxOff = await silent(page, 'effects off');
  await page.evaluate(() => demo.audio.set({ sfx: true }));
  // hidden tab: the context stops, events make no sound and nothing bursts out afterwards
  await hide(page, true);
  await sleep(350);
  out.hiddenState = await page.evaluate(() => { demo.fire('pull UR'); demo.fire('win'); return demo.debug.engine.ctx.state; });
  if (out.hiddenState !== 'suspended') fail(`hidden tab: context is ${out.hiddenState}, expected suspended`);
  await sleep(300);
  await hide(page, false);
  await page.waitForFunction(() => demo.debug.engine.ctx.state === 'running', null, { timeout: 3000 });
  out.afterHidden = await silent(page, 'after a hidden tab', 0.8);

  // the master chain passes a quiet tone at its own level (the compressor's make-up gain is trimmed out)
  await page.evaluate(() => demo.audio.set({ volume: 1 }));
  await sleep(150);
  const from = await page.evaluate(() => { const E = demo.debug.engine; const m = demo.mark(); E.tone({ t: E.now() + 0.05, f: 440, dur: 0.6, vol: 0.1, type: 'sine', shape: 'hold' }); return m; });
  await sleep(900);
  out.chainGain = (await page.evaluate((f) => demo.measure(f), from)).peak / 0.1 / (await page.evaluate(() => demo.debug.engine.sfxBus.gain.value));
  if (out.chainGain < 0.9 || out.chainGain > 1.1) fail(`chain gain is ${f3(out.chainGain)}, expected about 1 (fix TRIM in audio_engine.js)`);

  // two storms of 2,000 pulls in 5 seconds at full volume with the FEVER music playing (the worst case)
  await page.evaluate(() => { demo.game.s.fever.left = 12; demo.audio.set({ music: true }); demo.audio.handle([{ type: 'fever', time: 12, mult: 3 }], demo.game); });
  await sleep(2600);
  out.storm = await storm(page, 'harsh');
  await sleep(1500);
  out.late = await storm(page, 'late');
  // with the real odds the one SECRET and every full jingle must play whole (short sounds may give way to the jackpot)
  const lost = ['secret', 'ur', 'ssr', 'holo'].filter((k) => out.late.refusedIn[k]);
  if (lost.length) fail(`late-game storm: a jingle lost voices: ${JSON.stringify(out.late.refusedIn)}`);
  await noErrors(page, 'misc / storm');
  // the settings come back after a reload
  await page.evaluate(() => demo.audio.set({ sfx: false, music: false, volume: 0.3 }));
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 });
  out.reloaded = await page.evaluate(() => demo.audio.get());
  if (JSON.stringify(out.reloaded) !== JSON.stringify({ sfx: false, music: false, volume: 0.3 })) fail(`settings were not loaded back: ${JSON.stringify(out.reloaded)}`);
  await page.close();
  return out;
}
// ----- job: 20 seconds of music (normal or FEVER), then the switches -----
async function jobMusic(fever) {
  const page = await open();
  await start(page, { sfx: false, music: true, volume: 0.7 });
  if (fever) {
    await page.evaluate(() => { demo.game.s.fever.left = 12; demo.audio.handle([{ type: 'fever', time: 12, mult: 3 }], demo.game); });
    await page.waitForFunction(() => demo.debug.music.stats.fever === true, null, { timeout: 4000 }); // switches on the next bar line
  }
  await sleep(700);
  const from = await page.evaluate(() => { const E = demo.debug.engine; E.meter.peakMusic = 0; return demo.mark(); });
  const s0 = await page.evaluate(() => ({ ...demo.debug.music.stats }));
  await sleep(20000);
  const got = await page.evaluate((f) => ({ level: demo.measure(f), env: demo.envelope(f), rate: demo.rec.rate, stats: { ...demo.debug.music.stats }, voices: demo.debug.engine.meter.peakMusic, refused: demo.debug.engine.stats.refusedMusic }), from);
  const row = { name: fever ? 'music, FEVER (20 s)' : 'music (20 s)', ...got.level, voices: got.voices };
  judge(row);
  row.bpmAudio = tempo(got.env, got.rate);
  row.bpmClock = (15 * (got.stats.steps - s0.steps)) / (got.stats.lastT - s0.lastT); // from the times the notes were booked at
  if (got.level.audible < 19) fail(`${row.name}: only audible for ${f3(got.level.audible)} s`);
  if (got.refused) fail(`${row.name}: ${got.refused} notes were refused a voice`);
  if (fever) { // back to normal on feverEnd
    await page.evaluate(() => { demo.game.s.fever.left = 0; demo.audio.handle([{ type: 'feverEnd' }], demo.game); });
    try { await page.waitForFunction(() => demo.debug.music.stats.fever === false, null, { timeout: 4000 }); } catch { fail('music did not leave FEVER on feverEnd'); }
  } else { // hidden tab: the music stops being booked; music off: silence
    await hide(page, true);
    await sleep(400);
    const a = await page.evaluate(() => demo.debug.music.stats.steps);
    await sleep(900);
    const b = await page.evaluate(() => demo.debug.music.stats.steps);
    if (a !== b) fail(`music kept playing in a hidden tab (${b - a} steps)`);
    await hide(page, false);
    await sleep(900);
    const c = await page.evaluate(() => demo.debug.music.stats.steps);
    if (c <= b) fail('music did not come back after the tab was shown again');
    await page.evaluate(() => demo.audio.set({ music: false }));
    await sleep(700);
    await silent(page, 'music off', 0.8);
  }
  await noErrors(page, row.name);
  await page.close();
  return row;
}
// ----- job: ?mute=1 -----
async function jobMute() {
  const page = await open('?mute=1');
  const r = await page.evaluate(async () => {
    let threw = '';
    try {
      demo.audio.set({ sfx: true, music: true, volume: 1 });
      for (let i = 0; i < 3; i++) demo.audio.init();
      for (const name of Object.keys(demo.effects)) demo.fire(name);
      await new Promise((res) => setTimeout(res, 1200));
      demo.audio.init(); demo.fire('pull SECRET');
    } catch (e) { threw = String(e); }
    return { threw, contexts: window.__ctxCount, engine: !!demo.debug.engine, muted: demo.debug.muted };
  });
  if (r.threw) fail(`?mute=1: a call threw: ${r.threw}`);
  if (r.contexts !== 0 || r.engine || !r.muted) fail(`?mute=1: not silent (${JSON.stringify(r)})`);
  await page.close();
  return r;
}

// The song itself: 32+ bars, every bar 16 steps.
const bars = compile(SONG);
if (bars.length < 32) fail(`the song has ${bars.length} bars, expected at least 32`);
for (const [i, b] of bars.entries()) if (b.steps !== 16) fail(`bar ${i + 1} of the song has ${b.steps} steps`);

const [pulls, events, misc, music, feverMusic, mute] = await Promise.all([jobPulls(), jobEvents(), jobMisc(), jobMusic(false), jobMusic(true), jobMute()]);
await browser.close();
server.close();

const table = (title, rows) => {
  console.log(`\n${title}`);
  console.log(`  ${'sound'.padEnd(30)} ${'peak'.padStart(6)} ${'rms'.padStart(6)} ${'audible s'.padStart(9)} ${'voices'.padStart(6)}`);
  for (const r of rows) console.log(`  ${r.name.padEnd(30)} ${f3(r.peak).padStart(6)} ${f3(r.rms).padStart(6)} ${r.audible.toFixed(2).padStart(9)} ${String(r.voices).padStart(6)}`);
};
table('capsules and crank (volume 0.7, music off)', pulls);
table('events', events);
table('interface', misc.rows);
table('music (volume 0.7, effects off)', [music, feverMusic]);
const ratio = feverMusic.bpmAudio / music.bpmAudio;
console.log(`  tempo measured from the audio: ${music.bpmAudio.toFixed(1)} BPM, FEVER ${feverMusic.bpmAudio.toFixed(1)} BPM (x${ratio.toFixed(3)}); from the note clock: ${music.bpmClock.toFixed(1)} and ${feverMusic.bpmClock.toFixed(1)}; written: ${BPM} and ${(BPM * FEVER_SPEED).toFixed(1)}`);
console.log(`  song: ${bars.length} bars, ${((bars.length * 240) / BPM).toFixed(0)} s a loop`);
if (Math.abs(music.bpmAudio - BPM) > 3) fail(`music tempo measured at ${music.bpmAudio.toFixed(1)} BPM, written as ${BPM}`);
if (ratio < 1.08 || ratio > 1.16) fail(`FEVER music is x${ratio.toFixed(3)} the normal tempo, expected about x${FEVER_SPEED}`);

// The mix: effects around 0.2 to 0.6, the music clearly under them, the SECRET the biggest capsule sound.
const by = Object.fromEntries([...pulls, ...events, ...misc.rows].map((r) => [r.name, r]));
const main = ['pull N', 'pull R', 'pull SR', 'pull SSR', 'pull UR', 'pull SECRET', 'crank (manual)', 'unlock', 'upgrade', 'set', 'win', 'complete', 'fever', 'goldenClaim yen', 'ui buy'].map((n) => by[n]);
for (const r of main) if (r.peak < 0.15 || r.peak > 0.7) fail(`${r.name}: peak ${f3(r.peak)} is outside 0.15 to 0.7`);
const median = (list) => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];
const fxRms = median(main.map((r) => r.rms));
console.log(`\nmix: median effect RMS ${f3(fxRms)}, music RMS ${f3(music.rms)} (${(music.rms / fxRms * 100).toFixed(0)}% of it), FEVER music RMS ${f3(feverMusic.rms)}`);
if (music.rms > fxRms * 0.75) fail(`the music (RMS ${f3(music.rms)}) does not sit under the effects (median RMS ${f3(fxRms)})`);
const secret = by['pull SECRET'];
for (const r of pulls) {
  if (r === secret) continue;
  if (r.audible >= secret.audible) fail(`${r.name} lasts longer than the SECRET jingle`);
  if (r.peak >= secret.peak) fail(`${r.name} peaks higher than the SECRET jingle`);
}
for (const r of [...events, ...misc.rows]) {
  if (r.rms > secret.rms) fail(`${r.name} is louder (RMS ${f3(r.rms)}) than the SECRET jingle (${f3(secret.rms)})`);
  if (r.peak > secret.peak + 0.03) fail(`${r.name} peaks higher (${f3(r.peak)}) than the SECRET jingle (${f3(secret.peak)})`);
}
if (by['crank (lucky cat)'].peak > by['crank (manual)'].peak * 0.5) fail('the lucky cat tick is not much quieter than the manual crank');
if (by.complete.audible <= by.win.audible) fail('the true ending jingle is not longer than the ending jingle');

console.log(`\nbefore init(): contexts ${misc.pre.contexts}, threw: ${misc.pre.threw || 'no'}; after 6 init() calls: ${misc.contexts} context; ?mute=1: contexts ${mute.contexts}`);
console.log(`settings saved as ${misc.saved}; after set + reload: ${JSON.stringify(misc.reloaded)}`);
console.log(`effects off: peak ${f3(misc.sfxOff)}; hidden tab: context ${misc.hiddenState}, peak after ${f3(misc.afterHidden)}; chain gain x${f3(misc.chainGain)}`);
for (const s of [misc.storm, misc.late]) {
  console.log(`${s.mix} storm (2,000 pulls in 5 s, volume 1, FEVER music on): sent N ${s.sent.N} R ${s.sent.R} SR ${s.sent.SR} SSR ${s.sent.SSR} UR ${s.sent.UR} SECRET ${s.sent.SECRET}, new ${s.sent.isNew}, holo ${s.sent.holo}, star ${s.sent.starUp} in ${s.sent.batches} batches`);
  console.log(`  voices at once: ${s.peakTotal} (effects ${s.peakSfx}, music ${s.peakMusic}; cap ${s.caps.total}); voices started ${s.voices}; refused a voice, by priority [0 pops, 1 small, 2 rare, 3 jackpot and short forms] ${JSON.stringify(s.refused)}, by effect ${JSON.stringify(s.refusedIn)}`);
  console.log(`  pops ${s.pops} (most in one second: ${s.mostPopsInASecond}), dropped ${s.popsDropped}; rare sounds in short form ${s.minis}, merged into one already starting ${s.merged}`);
  console.log(`  output peak ${f3(s.level.peak)}, RMS ${f3(s.level.rms)}`);
}

console.log(`\n${((Date.now() - started) / 1000).toFixed(0)} s`);
if (fails.length) { console.log(`\nAUDIO CHECK FAILED (${fails.length})`); for (const m of fails) console.log(`  - ${m}`); process.exit(1); }
console.log('AUDIO CHECK PASS');
