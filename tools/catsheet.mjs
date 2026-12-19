// Contact sheet of the eight lucky cats, to look at by eye: node tools/catsheet.mjs  ->  build/cats.png
// Rows: paw up, folding, folded down, a very fast cat mid-beckon, and in the shade (a machine to the side).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve('.');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${server.address().port}/tools/scene_demo.html?manual=1&rich=1&bot=0`);
await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
await page.evaluate(async () => {
  const { MachineKit, G } = await import('../game/js/scene_machine.js');
  const sc = window.__scene.scene; const Z = 3; const kit = new MachineKit(Z * G.CAT_S);
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 900; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:9';
  document.body.appendChild(cv);
  const c = cv.getContext('2d'); c.fillStyle = '#2a1763'; c.fillRect(0, 0, 1280, 900);
  const rows = [[1, 0, 0], [0.2, 0, 0], [0.4, 0, 0], [0.55, 15, 0], [0.3, 0, 0.36]];
  rows.forEach(([stroke, rate, dim], r) => {
    for (let i = 0; i < 8; i++) {
      const m = sc.machines[i]; const keep = [m.stroke, m.rate, m.catIn];
      m.stroke = stroke; m.rate = rate; m.catIn = 1;
      c.save(); c.translate(80 + i * 158, 170 + r * 172); c.scale(Z, Z); c.translate(0, -(G.RAIL - 4.5));
      m.drawCat(c, { kit }, dim);
      c.restore();
      [m.stroke, m.rate, m.catIn] = keep;
    }
  });
});
fs.mkdirSync('build', { recursive: true });
await page.screenshot({ path: 'build/cats.png' });
await browser.close(); server.close();
console.log('saved build/cats.png');
