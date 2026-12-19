// Check shots of the alley canvas, to look at by eye. Usage: node tools/scene_shots.mjs [name ...] [--big] [--small]
// Writes build/scene/<name>-800.png (800x500) and <name>-400.png (400x300). Names: see SHOTS below.
// Also: node tools/scene_shots.mjs --perf   measures update + draw time in late-game play at 800x500, 2x pixels.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

// name: [url parameters, steps run in the page before the picture]
const SHOTS = {
  fresh: ['bot=0', (s) => { s.advance(0.6); }],
  crank: ['t=45&seed=3', (s) => { s.advance(1.33); }],
  price: ['bot=0&yen=6000', (s) => { s.game.crank(); s.advance(0.75); }],
  fever: ['t=150&fever=1', (s) => { s.advance(3.2); }],
  ssr: ['t=30&crank=0', (s) => { s.advance(0.5); s.fire('SSR'); s.advance(1.15); }],
  ur: ['t=30&crank=0', (s) => { s.advance(0.5); s.fire('UR', { holo: true }); s.advance(1.3); }],
  secret: ['t=30&crank=0', (s) => { s.advance(0.5); s.fire('SECRET'); s.advance(1.7); }],
  late: ['rich=1&focus=4', (s) => { s.advance(3); }],
  late7: ['rich=1&focus=7', (s) => { s.advance(3); }],
  late1: ['rich=1&focus=1&crank=0', (s) => { s.advance(3); }],
  pan: ['rich=1&focus=2', (s) => { s.advance(2); s.focus(3); s.advance(0.16); }],
  unlock: ['bot=0&yen=6000', (s) => { s.advance(0.3); s.game.buyMachine(1); s.advance(0.4); }],
  fireworks: ['rich=1&focus=3&crank=0', (s) => { s.advance(1); s.event({ type: 'win', time: 1 }); s.advance(2.4); }],
  golden: ['rich=1&focus=5&crank=0', (s) => { s.advance(1); s.event({ type: 'goldenClaim', kind: 'yen', yen: 123456789 }); s.advance(0.45); }],
};

const args = process.argv.slice(2);
const names = args.filter((a) => !a.startsWith('--'));
const sizes = args.includes('--big') ? [[800, 500]] : args.includes('--small') ? [[400, 300]] : [[800, 500], [400, 300]];
const server = await serve('.');
const base = `http://127.0.0.1:${server.address().port}/tools/scene_demo.html`;
const browser = await chromium.launch();
fs.mkdirSync('build/scene', { recursive: true });

if (args.includes('--perf')) {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
  page.on('console', (m) => { if (m.text().startsWith('PERF') || m.type() === 'error') console.log(m.text()); });
  for (const url of ['rich=1&focus=0', 'rich=1&focus=0&fever=1', 'rich=1&focus=4', 't=600']) {
    await page.goto(`${base}?manual=1&${url}`);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 120000 });
    const r = await page.evaluate(() => { const s = window.__scene; s.advance(6); return [s.measure(400, false), s.measure(400, true)]; });
    const line = (m) => `mean ${m.mean.toFixed(2)} ms, median ${m.median.toFixed(2)}, p95 ${m.p95.toFixed(2)}, max ${m.max.toFixed(1)}`;
    console.log(`perf ${url} (particles ${r[1].particles}, capsules ${r[1].pops})\n  update + draw calls:        ${line(r[0])}\n  with the painting finished: ${line(r[1])}`);
  }
  await page.close();
} else {
  for (const [w, h] of sizes) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
    page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
    for (const name of names.length ? names : Object.keys(SHOTS)) {
      const [url, steps] = SHOTS[name];
      await page.goto(`${base}?manual=1&${url}`);
      await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
      await page.evaluate(`(${steps})(window.__scene)`);
      await page.screenshot({ path: `build/scene/${name}-${w}.png` });
      console.log(`saved build/scene/${name}-${w}.png`);
    }
    await page.close();
  }
}
await browser.close();
server.close();
