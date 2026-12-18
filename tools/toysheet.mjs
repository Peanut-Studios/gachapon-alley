// Contact sheet of the toy art, to check it by eye. Usage: node tools/toysheet.mjs [series id ...]
// Writes build/toys-<series>.png (big on cream, small on dark, HOLO and silhouette rows).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
import { SERIES } from '../game/js/data.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const want = process.argv.slice(2);
const list = SERIES.filter((s) => !want.length || want.includes(s.id));
const server = await serve('.');
const browser = await chromium.launch();
fs.mkdirSync('build', { recursive: true });
for (const s of list) {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/toysheet.html?series=${s.id}`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 });
  const el = await page.$('#sheet');
  await el.screenshot({ path: `build/toys-${s.id}.png` });
  await page.close();
  console.log(`saved build/toys-${s.id}.png`);
}
await browser.close();
server.close();
