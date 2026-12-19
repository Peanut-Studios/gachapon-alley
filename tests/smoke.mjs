// Browser smoke test: serves the game and plays it through the real page.
// The playtest bot decides, this file turns every decision into a real click; then it checks the layout,
// saving (reload, offline time, save code, reset), every tab and modal, and saves screenshots.
// It fails on any page error, console error or failed request.
// Run: node tests/smoke.mjs [dir]   (dir defaults to game/; verify.sh passes build/web)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const dir = process.argv[2] || 'game';
const OUT = 'build/screens';
fs.mkdirSync(OUT, { recursive: true });

const started = Date.now();
const server = await serve(dir);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`); });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

// Opens the game and waits until it is ready, with the helpers the test uses (the bot, fmt, the toy list).
async function open(query) {
  await page.goto(`${base}/?${query}`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 20000 });
  await page.evaluate(async () => {
    const [bot, data] = await Promise.all([import('./js/bot.js'), import('./js/data.js')]);
    window.__t = { bot: new bot.Bot({ pace: 0.5 }), data };
    await document.fonts.ready;
  });
}
const shot = async (name, opts = {}) => {
  await page.mouse.move(250, 30); // off every button: no hover state, no tooltip
  await page.waitForTimeout(180); // hover and tab transitions are done
  await page.screenshot({ path: `${OUT}/${name}.png`, ...opts });
};
const advance = (seconds) => page.evaluate((s) => window.__pw.advance(s), seconds);
// What must survive a save: money, toys, machines, upgrade and shop levels.
const snap = () => page.evaluate(() => {
  const g = window.__pw.game;
  return { yen: g.s.yen, owned: g.owned, copies: Object.values(g.s.toys).reduce((a, t) => a + t.n, 0), open: g.s.machines.filter((m) => m.unlocked).length,
    levels: JSON.stringify(g.s.machines.map((m) => [m.helper, m.value, m.luck])), shop: JSON.stringify(g.s.shop), rate: g.incomePerSec(false), modal: document.querySelector('#modal').classList.contains('on') };
});
const tab = async (name) => { if (!(await page.evaluate((n) => document.querySelector(`[data-tab="${n}"]`).classList.contains('on'), name))) await page.click(`[data-tab="${name}"]`); };
const closeModal = async () => { if (await page.isVisible('#modal.on')) await page.click('#modal.on [data-act="close"]'); };

// A real mouse click in the middle of an element, without Playwright's waits (the bot clicks hundreds of times).
// It still proves a person could click it: the element must be on screen and on top at that point.
async function tap(sel) {
  const at = await page.evaluate((q) => {
    const el = document.querySelector(q);
    if (!el || !el.getClientRects().length) return { error: `${q} is not on the page` };
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect(); const x = r.left + r.width / 2; const y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    if (!top || !(top === el || el.contains(top))) return { error: `${q} is covered by ${top ? top.className || top.id || top.tagName : 'nothing'}` };
    return { x, y };
  }, sel);
  if (at.error) throw new Error(at.error);
  await page.mouse.click(at.x, at.y);
}
// One bot action as real clicks. Returns false when the page had nothing to click.
async function act(a, focus) {
  if (a.type === 'crank') { await tap('#crank'); return true; }
  if (a.type === 'golden') { if (!(await page.isVisible('#golden'))) return false; await page.click('#golden'); return true; }
  if (a.type === 'focus') { await tap(`#strip [data-focus="${a.machine}"]`); return true; }
  if (a.type === 'machine') { await tap(`#strip [data-buy-machine="${a.machine}"]`); return true; }
  if (a.type === 'upgrade') {
    if (focus !== a.machine) await tap(`#strip [data-focus="${a.machine}"]`);
    if (side !== 'machine') { await tap('[data-tab="machine"]'); side = 'machine'; }
    await tap(`[data-upgrade="${a.track}"]`);
    return true;
  }
  if (a.type === 'shop') { if (side !== 'shop') { await tap('[data-tab="shop"]'); side = 'shop'; } await tap(`[data-shop="${a.id}"]`); return true; }
  return false;
}
let side = 'machine'; // the tab the bot left open

try {
  // ---------- 1. first visit: the title card ----------
  await open('fresh=1&seed=4242&mute=1');
  check(await page.evaluate(() => document.fonts.check('16px "Dela Gothic One"') && document.fonts.check('16px "DotGothic16"')), 'both fonts loaded');
  check(await page.isVisible('#modal.on #start'), 'a first visit shows the title card with START');
  await shot('1-title');
  await page.click('#start');
  check(!(await page.isVisible('#modal.on')), 'START closes the title card');

  // ---------- 2. the bot plays through the real page ----------
  // The first cranks are single clicks on CRANK. After that the test holds Space (hold to keep cranking), lets game
  // time pass with __pw.advance, and clicks whatever the bot wants to buy.
  const t0 = Date.now(); let rounds = 0; const clicks = {}; let held = false;
  const turn = (seconds) => page.evaluate((s) => {
    const g = window.__pw.game;
    if (s) window.__pw.advance(s);
    return { acts: window.__t.bot.decide(g), focus: g.s.focus, open: g.s.machines.filter((m) => m.unlocked).length, owned: g.owned };
  }, seconds);
  let st = await turn(0);
  while (rounds < 1500 && Date.now() - t0 < 45000 && !(st.open >= 3 && st.owned >= 30)) {
    const single = rounds < 25;
    if (!single && !held) { await page.keyboard.down('Space'); held = true; }
    let focus = st.focus;
    for (const a of st.acts) {
      if (a.type === 'crank' && !single) continue; // the held key does it
      if (await act(a, focus)) clicks[a.type] = (clicks[a.type] || 0) + 1;
      if (a.type === 'focus' || a.type === 'upgrade' || a.type === 'machine') focus = a.machine;
    }
    st = await turn(single ? 0.32 : 0.6);
    rounds += 1;
  }
  if (held) await page.keyboard.up('Space');
  // holding the mouse down on CRANK keeps cranking too
  const c0 = await page.evaluate(() => window.__pw.game.s.stats.cranks);
  const cb = await page.locator('#crank').boundingBox();
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await page.mouse.down();
  await advance(2);
  await page.mouse.up();
  const c1 = await page.evaluate(() => window.__pw.game.s.stats.cranks);
  await advance(1);
  const c2 = await page.evaluate(() => window.__pw.game.s.stats.cranks);
  check(c1 - c0 >= 5 && c2 - c1 <= 1, `holding the mouse on CRANK keeps cranking, letting go stops (${c1 - c0} cranks in 2 s, then ${c2 - c1})`);
  console.log(`smoke: bot played ${rounds} rounds in ${((Date.now() - t0) / 1000).toFixed(1)} s: ${JSON.stringify(clicks)}`);
  const played = await page.evaluate(() => { const g = window.__pw.game; return { open: g.s.machines.filter((m) => m.unlocked).length, owned: g.owned, cranks: g.s.stats.cranks, ups: g.s.machines.reduce((a, m) => a + m.helper + m.value + m.luck, 0), shop: Object.values(g.s.shop).reduce((a, b) => a + b, 0), time: g.s.playTime }; });
  console.log(`smoke: ${JSON.stringify(played)}`);
  check(played.open >= 3 && played.owned >= 30, `the bot opens the second and third machine and owns 30 toys by clicking the page (${played.open} machines, ${played.owned} toys)`);
  check(clicks.crank >= 10 && played.cranks > clicks.crank * 3, `clicks on CRANK turn the crank and holding Space keeps cranking (${clicks.crank} clicks, ${played.cranks} cranks)`);
  check(played.ups === (clicks.upgrade || 0) && played.ups > 5, `every click on an upgrade button bought a level (${played.ups} levels, ${clicks.upgrade} clicks)`);
  check(played.shop === (clicks.shop || 0) && played.shop > 0, `every click on a shop button bought a level (${played.shop} levels, ${clicks.shop} clicks)`);

  // the page shows what the rules say
  await tab('machine');
  const text = await page.evaluate(() => {
    window.__pw.advance(0);
    const g = window.__pw.game; const f = window.__t.data.fmt; const q = (s) => document.querySelector(s).textContent;
    const m = g.s.machines[g.s.focus];
    return { yen: [q('#yen'), `¥${f(g.s.yen)}`], toys: [q('#toys'), `${g.owned} / 128`], score: [q('#score'), f(g.score())],
      levels: [['helper', 'value', 'luck'].map((t) => q(`#pane-machine [data-row="${t}"] .lv`)).join(), ['helper', 'value', 'luck'].map((t) => `Lv ${m[t]}`).join()],
      series: [q('#mCount'), String(g.seriesOwned(g.s.focus))], tiles: document.querySelectorAll('#mGrid .tile.own').length, focusOn: document.querySelector(`#strip [data-focus="${g.s.focus}"]`).classList.contains('on') };
  });
  for (const k of ['yen', 'toys', 'score', 'levels', 'series']) check(text[k][0] === text[k][1], `the page shows the right ${k} (${text[k][0]})`);
  check(String(text.tiles) === text.series[1] && text.focusOn, 'the MACHINE tab shows the owned toys of the focused machine');
  await tab('shop');
  const shopText = await page.evaluate(() => { window.__pw.advance(0); const g = window.__pw.game; return window.__t.data.SHOP.map((u) => [document.querySelector(`#pane-shop [data-row="${u.id}"] .lv`).textContent, `${g.s.shop[u.id]} / ${u.max}`]); });
  check(shopText.every(([a, b]) => a === b), `the SHOP tab shows the right levels (${shopText.map((x) => x[0]).join(', ')})`);

  // ---------- 3. layout at 1280x720: no page scroll, nothing off screen ----------
  await tab('machine');
  const layout = await page.evaluate(() => {
    const de = document.documentElement; const out = [];
    for (const el of document.querySelectorAll('.topbar, .topbar > *, .chip, .tool, .stage, .fever, .crankbar > *, #strip > *, .side, .tabs > *, .side-body, .pane.on > *')) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5)) out.push(`${el.className || el.id}: ${Math.round(r.left)}..${Math.round(r.right)} x ${Math.round(r.top)}..${Math.round(r.bottom)}`);
    }
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    const stage = box('#stage'); const fever = box('#fever'); const crank = box('#crank'); const pane = document.querySelector('.pane.on');
    let small = '';
    for (const el of document.querySelectorAll('#app *')) {
      if (!el.getClientRects().length || el.closest('svg')) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own && parseFloat(getComputedStyle(el).fontSize) < 11.99) { small = `${el.className || el.tagName}: ${getComputedStyle(el).fontSize}`; break; }
    }
    return { sh: de.scrollHeight, sw: de.scrollWidth, out, small, logoGap: box('.chips').left - box('.logo').right,
      feverIn: (fever.bottom - stage.top) / stage.height, crankIn: (stage.bottom - crank.top) / stage.height, paneFits: pane.scrollHeight <= pane.clientHeight + 1, paneW: pane.scrollWidth <= pane.clientWidth + 1 };
  });
  check(layout.sh <= 720 && layout.sw <= 1280, `the page does not scroll at 1280x720 (${layout.sw}x${layout.sh})`);
  check(layout.out.length === 0, `nothing sticks out of the window${layout.out.length ? `: ${layout.out.join(' | ')}` : ''}`);
  check(layout.logoGap >= 8, `the logo and the chips do not touch (gap ${Math.round(layout.logoGap)} px)`);
  check(layout.feverIn <= 0.12 && layout.crankIn <= 0.14, `the FEVER gauge stays in the top 12% of the stage and CRANK in the bottom 14% (${(layout.feverIn * 100).toFixed(1)}%, ${(layout.crankIn * 100).toFixed(1)}%)`);
  check(layout.paneFits && layout.paneW, 'the MACHINE tab fits its panel without scrolling');
  check(!layout.small, `no text under 12 px${layout.small ? ` (${layout.small})` : ''}`);

  // ---------- 5/6. tabs, toy card (screenshots) ----------
  await shot('2-play');
  await tab('shop'); await shot('3-shop');
  await tab('zukan');
  check((await page.locator('#pane-zukan .tile.own').count()) === played.owned || (await page.locator('#pane-zukan .tile.own').count()) >= played.owned, 'the ZUKAN tab shows every owned toy');
  // advance(0) redraws the page from the game as it is now, so the number read is the number shown
  const totals = await page.evaluate(() => { window.__pw.advance(0); const g = window.__pw.game; const f = window.__t.data.fmt(g.s.pulls); const sum = g.s.machines.reduce((a, m) => a + m.pulls, 0); return { ok: document.querySelector('#zTotal').textContent.includes(f), sum, all: g.s.pulls, f }; });
  check(totals.ok && totals.all >= totals.sum && totals.all > 0, `the ZUKAN shows the capsules opened on all machines together (${totals.f})`);
  await shot('4-zukan');
  await tab('machine');
  await page.click('#mGrid .tile.own');
  check(await page.isVisible('#modal.on .tc-art svg[data-toy]'), 'a click on a toy opens its card');
  const card = await page.evaluate(() => document.querySelector('#modalCard').textContent);
  check(/1 in /.test(card) && /¥/.test(card) && /Copies/.test(card), 'the toy card shows odds, copies and what it pays');
  await shot('5-toy-card');
  await closeModal();
  await page.click('#mGrid .tile.unk');
  check(/\?\?\?/.test(await page.evaluate(() => document.querySelector('#modalCard h2').textContent)) && /1 in /.test(await page.evaluate(() => document.querySelector('#modalCard').textContent)), 'an unknown toy keeps its name secret but shows its odds');
  await closeModal();

  // FEVER, a golden capsule, an ULTRA RARE banner
  await page.evaluate(() => { const g = window.__pw.game; g.s.fever.left = 0; g.s.fever.gauge = 99.5; g.s.golden.left = 0; g.s.golden.wait = 0.2; g.cool = 0; });
  await page.click('#crank');
  await advance(0.5);
  check(await page.evaluate(() => window.__pw.game.feverOn && document.querySelector('#fever').classList.contains('on')), 'a full gauge starts FEVER and the gauge shows it');
  check(await page.waitForSelector('#golden', { state: 'visible', timeout: 3000 }).then(() => true, () => false), 'a golden capsule shows up as a button');
  await page.evaluate(() => { const g = window.__pw.game; g.pull(g.s.focus, { force: 14, manual: true }); g.pull(g.s.focus, { force: 12, manual: true }); window.__pw.advance(0.1); });
  const seen = (sel) => page.waitForSelector(sel, { state: 'visible', timeout: 3000 }).then(() => true, () => false);
  check((await seen('#banners .banner')) && (await seen('#reveals .reveal')), 'an ULTRA RARE gets a banner and a rare toy a GET! card');
  await page.waitForTimeout(350); // the cards slide in
  await shot('6-fever');
  // An ULTRA RARE from a machine to the side: a small notice, no second banner, and no capsule opens over there.
  // Looking at another machine drops the plain capsules still rolling at the one you left.
  const aside = await page.evaluate(async () => {
    const g = window.__pw.game; const sc = window.__pw.scene; const other = g.s.focus === 0 ? 1 : 0;
    // A NEW toy always gets its notice; repeats are rationed to one every 4 real seconds, and the cats at the side machines
    // pull repeats all the time. So the toy is taken out of the collection for the pull, and its copies are put back after.
    const toy = window.__t.data.SERIES[other].toys[14]; const keep = g.s.toys[toy.id]; delete g.s.toys[toy.id]; g.recount();
    const mine = () => [...document.querySelectorAll('#toasts .toast.ur')].filter((el) => el.textContent.includes(toy.name) && el.textContent.includes('NEW!')).length;
    const banners = document.querySelectorAll('#banners .banner').length; const pops = sc.fx.pops.length;
    g.pull(other, { force: 14 }); window.__pw.advance(0.1);
    const out = { notice: mine() === 1, banners: document.querySelectorAll('#banners .banner').length - banners, pops: sc.fx.pops.length - pops };
    const urs = document.querySelectorAll('#toasts .toast.ur').length;
    g.pull(other, { force: 14 }); window.__pw.advance(0.1);
    out.repeat = document.querySelectorAll('#toasts .toast.ur').length - urs; // a repeat right after it: no second notice
    if (keep) { g.s.toys[toy.id].n += keep.n; g.s.toys[toy.id].holo += keep.holo; g.recount(); }
    for (let k = 0; k < 6; k++) g.pull(g.s.focus, { force: 0, manual: true });
    window.__pw.advance(0.05);
    const back = g.s.focus; const here = (p) => !p.big && p.mx === sc.machineX(back); // the new machine's own capsules do not count
    out.rolling = sc.fx.pops.filter(here).length;
    window.__pw.actions.focus(other);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    out.left = sc.fx.pops.filter(here).length;
    window.__pw.actions.focus(back);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return out;
  });
  check(aside.notice && aside.repeat === 0 && aside.banners === 0 && aside.pops <= 0, `an ULTRA RARE from a machine to the side gets a small notice, not a banner (${JSON.stringify(aside)})`);
  check(aside.rolling > 0 && aside.left === 0, `looking at another machine drops the capsules rolling at the old one (${aside.rolling} then ${aside.left})`);
  await shot('6b-ultra-rare-aside');
  const before = await page.evaluate(() => window.__pw.game.s.stats.goldens);
  await page.click('#golden');
  check(await page.evaluate((b) => window.__pw.game.s.stats.goldens === b + 1 && document.querySelector('#golden').hidden, before), 'a click claims the golden capsule');
  // keys: Space cranks, digits pick a machine
  const keys = await page.evaluate(() => { const g = window.__pw.game; g.cool = 0; return g.s.stats.cranks; });
  await page.keyboard.press('Space');
  await page.keyboard.press('Digit1');
  check(await page.evaluate((c) => window.__pw.game.s.stats.cranks > c && window.__pw.game.s.focus === 0, keys), 'Space cranks and the number keys pick a machine');
  // the alley itself: hold the mouse on the machine to crank, click another machine to look at it
  // the camera slides to the machine: let it arrive before looking for places to click
  await page.evaluate(() => { window.__pw.actions.focus(1); window.__pw.advance(0.1); });
  await page.waitForFunction(() => { const s = window.__pw.scene; return s.cam === window.__pw.game.s.focus * s.SP; }, null, { timeout: 5000 }).catch(() => {});
  const spots = await page.evaluate(() => {
    const c = document.querySelector('#scene'); const r = c.getBoundingClientRect(); const g = window.__pw.game; const out = {};
    for (let y = 0.2; y < 0.85; y += 0.025) for (let x = 0.02; x < 0.98; x += 0.02) {
      const hit = window.__pw.scene.hit(r.width * x, r.height * y); const px = r.left + r.width * x; const py = r.top + r.height * y;
      if (!hit || document.elementFromPoint(px, py) !== c) continue;
      const key = hit === 'crank' ? 'crank' : hit.machine === g.s.focus ? null : g.s.machines[hit.machine].unlocked ? 'open' : hit.machine === g.nextMachine() ? 'next' : null;
      if (key && !out[key]) out[key] = { x: px, y: py, machine: hit.machine };
    }
    return out;
  });
  check(!!spots.crank, 'the scene has a crank to click');
  if (spots.crank) {
    const h0 = await page.evaluate(() => window.__pw.game.s.stats.cranks);
    await page.mouse.move(spots.crank.x, spots.crank.y); await page.mouse.down(); await advance(2); await page.mouse.up();
    const h1 = await page.evaluate(() => window.__pw.game.s.stats.cranks);
    check(h1 - h0 >= 5, `holding the mouse on the machine in the alley cranks it (${h1 - h0} cranks in 2 s)`);
  }
  if (spots.open) {
    await page.mouse.click(spots.open.x, spots.open.y);
    check(await page.evaluate((m) => window.__pw.game.s.focus === m, spots.open.machine), `a click on another machine in the alley looks at it (machine ${spots.open.machine + 1})`);
  } else console.log('note: no other open machine was on screen to click');
  await advance(4);

  // ---------- 4. saving ----------
  const stored = await page.evaluate(() => { const g = window.__pw.game; const d = JSON.parse(localStorage.getItem(window.__t.data.SAVE_KEY)).s; return JSON.stringify([d.machines.map((m) => [m.unlocked, m.helper, m.value, m.luck]), d.shop]) === JSON.stringify([g.s.machines.map((m) => [m.unlocked, m.helper, m.value, m.luck]), g.s.shop]); });
  check(stored, 'every purchase is in the saved game at once');
  const hid = await page.evaluate(async () => {
    const key = window.__t.data.SAVE_KEY; const at = () => JSON.parse(localStorage.getItem(key)).at;
    const a = at(); await new Promise((r) => setTimeout(r, 30));
    document.dispatchEvent(new Event('visibilitychange')); const b = at(); // not hidden: no save
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange')); const c = at();
    delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((r) => setTimeout(r, 30)); window.dispatchEvent(new Event('pagehide')); const d = at();
    return { a, b, c, d };
  });
  check(hid.c > hid.b && hid.d > hid.c, 'hiding the tab and leaving the page save the game');
  await page.evaluate(() => window.__pw.save());
  const saved = await snap();
  await open('seed=4242&mute=1');
  const back = await snap();
  check(back.yen >= saved.yen && back.yen <= saved.yen + saved.rate * 30 + 1 && back.copies >= saved.copies && back.copies <= saved.copies + 600, `yen and toys survive a reload (¥${Math.round(saved.yen)} -> ¥${Math.round(back.yen)}, ${saved.owned} -> ${back.owned} toys)`);
  check(back.open === saved.open && back.levels === saved.levels && back.shop === saved.shop, 'machines, upgrade levels and shop levels survive a reload');
  check(!back.modal, 'a quick reload shows no title card and no welcome-back card');

  // an hour away: the save is rewritten as one hour old (from a page that never saves, so nothing overwrites it)
  await open('seed=4242&mute=1&nosave=1');
  const old = await page.evaluate((key) => { const d = JSON.parse(localStorage.getItem(key)); d.at = Date.now() - 3600 * 1000; localStorage.setItem(key, JSON.stringify(d)); return d.s.yen; }, await page.evaluate(() => window.__t.data.SAVE_KEY));
  await open('seed=4242&mute=1');
  const later = await snap();
  check(later.modal && /WELCOME BACK/.test(await page.evaluate(() => document.querySelector('#modalCard').textContent)), 'after an hour away the welcome-back card shows');
  check(later.yen > old + saved.rate * 3000 && later.levels === saved.levels, `the lucky cats earned yen while away (¥${Math.round(old)} -> ¥${Math.round(later.yen)})`);
  await shot('7-welcome-back');
  await closeModal();
  check(!(await page.isVisible('#modal.on')), 'the welcome-back card closes');

  // the save code, and reset through the real settings buttons
  await page.click('#btnSettings');
  const code = await page.inputValue('#saveCode');
  check(code.startsWith('GACHA1.') && code.length > 100, 'settings show a save code');
  await page.fill('#loadCode', 'GACHA1.this-is-not-a-save');
  await page.click('[data-act="import"]');
  check((await page.isVisible('#modal.on #setMsg')) && (await snap()).levels === saved.levels, 'a broken code is refused and changes nothing');
  await page.click('[data-act="reset"]');
  await page.click('[data-act="reset-yes"]');
  check((await snap()).levels === saved.levels, 'reset asks twice');
  await page.click('[data-act="reset-really"]');
  const fresh = await snap();
  check(fresh.owned === 0 && fresh.open === 1 && fresh.yen === 0 && !fresh.modal, 'reset gives a new game');
  await open('seed=4242&mute=1');
  const fresh2 = await snap();
  check(fresh2.owned === 0 && fresh2.open === 1 && fresh2.yen < 5, 'and a reload loads that new game');
  await closeModal();
  await page.click('#btnSettings');
  await page.fill('#loadCode', code);
  const same = await page.evaluate((c) => {
    document.querySelector('[data-act="import"]').click(); // the real button; read back in the same task so no frame runs in between
    const want = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(c.slice(7)), (ch) => ch.charCodeAt(0)))).s; const got = window.__pw.game.s;
    const flat = (v) => JSON.stringify(v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().map((k) => [k, v[k]]) : v);
    return ['yen', 'totalYen', 'pulls', 'toys', 'machines', 'shop', 'stats'].filter((k) => flat(want[k]) !== flat(got[k]));
  }, code);
  check(same.length === 0, `the save code loads back the same game${same.length ? ` (different: ${same.join(', ')})` : ''}`);
  check(!(await page.isVisible('#modal.on')), 'loading a code closes settings');
  await page.evaluate(() => window.__pw.save());
  await open('seed=4242&mute=1');
  check((await snap()).levels === saved.levels, 'and the loaded game is what a reload loads');

  // ---------- late game (a prepared save), settings, ranking, the ending ----------
  await open('seed=4242&mute=1&nosave=1');
  await page.evaluate(() => {
    const { TOYS, SAVE_KEY } = window.__t.data; const d = JSON.parse(window.__pw.game.serialize()); const s = d.s;
    Object.assign(s, { yen: 8.4e15, totalYen: 3.1e16, pulls: 2.1e6, playTime: 3300, focus: 5, name: 'MOCHI' });
    // Machine 8 has no lucky cat yet: its capsules would sooner or later drop the one missing toy and start the ending too early.
    s.machines = s.machines.map((m, i) => ({ unlocked: true, helper: i === 7 ? 0 : 30 - i, value: 44 - i * 4, luck: 10 - i, pulls: 3e5 - i * 3e4, since: 310000 - i * 37000 }));
    const base = { N: 5200, R: 2300, SR: 940, SSR: 430, UR: 37, SECRET: 1 };
    s.toys = {};
    TOYS.forEach((t, k) => {
      if (t.rarity === 'SECRET' && t.machine !== 0) return;
      if (t.id === 'usagi_knight') return; // the one regular toy still missing
      const n = Math.max(1, Math.round(base[t.rarity] / (1 + t.machine * 0.9)));
      s.toys[t.id] = { n, holo: k % 3 === 0 ? Math.ceil(n / 60) : 0 };
    });
    s.shop = { sign: 24, grip: 7, twin: 8, holo: 6, feverTime: 3, feverMult: 2, bell: 4, night: 3 };
    s.stats = { cranks: 5200, fevers: 61, goldens: 33, secrets: 1, holos: 4100, offlineYen: 0 };
    s.fever = { gauge: 64, left: 0 }; s.golden = { wait: 60, left: 0 };
    d.at = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(d));
  });
  await open('seed=4242&mute=1&board=mock');
  const late = await snap();
  check(late.open === 8 && late.owned === 120 && !late.modal, `a late-game save loads (${late.owned} toys, ${late.open} machines)`);
  await advance(1.5);
  await shot('8-late-game');
  const lateFit = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, gap: document.querySelector('.chips').getBoundingClientRect().left - document.querySelector('.logo').getBoundingClientRect().right }));
  check(lateFit.sh <= 720 && lateFit.sw <= 1280 && lateFit.gap >= 8, `big numbers still fit the top bar (gap ${Math.round(lateFit.gap)} px)`);
  await tab('zukan'); await shot('8b-late-zukan');
  const badges = await page.evaluate(() => [...document.querySelectorAll('.zk-h em')].map((el) => (el.hidden ? '' : el.textContent)));
  check(badges[0] === 'FULL SET' && badges[1] === 'SET' && badges[7] === '', `the ZUKAN names each machine's biggest set (${badges.map((x) => x || '-').join(' ')})`);
  await tab('shop'); await shot('8c-late-shop');
  await tab('machine');
  await page.evaluate(() => { const g = window.__pw.game; g.s.focus = 0; window.__pw.advance(0.3); });
  const setMeter = await page.evaluate(() => ({ name: document.querySelector('#mSetName').textContent, txt: document.querySelector('#mSetTxt').textContent, tip: document.querySelector('#mSet').dataset.tip }));
  check(setMeter.name === 'FULL SET' && /HOLO \d+ \/ 16/.test(setMeter.txt) && setMeter.tip.includes('RAINBOW SET'), `the set meter shows the set you have and the next one (${setMeter.name}: ${setMeter.txt})`);
  // Lucky Charm: the row, its hover text, the toy card and the rules all give the same odds, before and after buying
  const charm = await page.evaluate(async () => {
    const g = window.__pw.game; const T = window.__t.data; g.s.focus = 1; g.s.machines[1].luck = 3; g.s.yen = Math.max(g.s.yen, 1e40); window.__pw.advance(0.3);
    const strip = (h) => h.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '');
    const read = () => { const row = document.querySelector('[data-row="luck"]'); return { now: strip(row.querySelector('.up-now').innerHTML), tip: strip(row.dataset.tip), real: Math.round(1 / g.chances(1)[14]), sec: Math.round(1 / g.chances(1)[15]), pity: g.pityAt(1) }; };
    const a = read();
    document.querySelector('[data-mult="1"]').click(); window.__pw.advance(0.3);
    const a1 = read();
    document.querySelector('[data-upgrade="luck"]').click(); window.__pw.advance(0.3);
    const b = read();
    document.querySelector(`#mGrid [data-card="${T.SERIES[1].toys[14].id}"]`).click(); window.__pw.advance(0.3);
    const card = document.querySelector('#modalCard [data-f="odds"]').textContent;
    document.querySelector('#modal.on [data-act="close"]').click();
    return { a: a1, b, card, level: g.s.machines[1].luck, f: (n) => T.fmt(n) };
  });
  const urOf = (t) => (t.match(/UR(?: toy)?:? 1 in ([\d.,KM]+) → 1 in ([\d.,KM]+)/) || []).slice(1);
  const [rowNow, rowNext] = urOf(charm.a.now); const [tipNow, tipNext] = urOf(charm.a.tip); const [rowNow2] = urOf(charm.b.now);
  check(charm.level === 4 && rowNow === String(charm.a.real) && rowNow === tipNow && rowNext === tipNext, `the Lucky Charm's row and its hover text show the same real odds (UR 1 in ${rowNow} → 1 in ${rowNext})`);
  check(rowNow2 === rowNext && rowNow2 === String(charm.b.real) && charm.card === `1 in ${charm.b.real}`, `after buying, the odds are the ones it promised, on the toy card too (${charm.card})`);
  check(/an SSR toy: 1 in [\d.]+ →/.test(charm.a.tip) && /the SECRET: 1 in \d+K →/.test(charm.a.tip) && /Secret meter: \d+K → \d+K capsules/.test(charm.a.tip), 'the hover text lists every rarity the charm changes and the secret meter');
  await page.evaluate(() => { const g = window.__pw.game; g.s.focus = 0; window.__pw.advance(0.3); });
  // STATS, on a save from before the page existed (no records in it)
  await page.click('#btnStats');
  const st0 = await page.evaluate(() => { const g = window.__pw.game; const q = (f) => document.querySelector(`#modalCard [data-f="${f}"]`); return {
    caps: q('caps').textContent === window.__t.data.fmt(g.s.pulls), rows: document.querySelectorAll('#modalCard .st-row:not(.h)').length, rar: document.querySelectorAll('#modalCard .st-rar > div').length,
    recs: document.querySelectorAll('#modalCard .st-rec').length, top: document.querySelector('#modalCard').scrollTop }; });
  check(st0.caps && st0.rows === 8 && st0.rar === 6 && st0.recs === 3 && st0.top === 0, 'the STATS page opens with the counters, three record cards, eight machines and six rarities');
  const st1 = await page.evaluate(() => {
    const g = window.__pw.game; const toy = window.__t.data.SERIES[2].toys[15];
    for (let k = 0; k < 40; k++) g.pull(6, { manual: k < 4 }); // not machine 8: its missing toy would start the ending
    g.record(2, 15, toy, { yen: 1, holo: false, isNew: true, waited: 50, plain: true }); // what a SECRET after 50 capsules looks like
    window.__pw.advance(0.4);
    const card = document.querySelector('#modalCard'); const best = card.querySelector('.st-row.best .nm');
    return { lucky: card.querySelector('.st-rec').textContent, hot: !!card.querySelector('.st-x.hot'), best: best ? best.textContent : '', big: card.querySelectorAll('.st-rec')[1].textContent, want: window.__t.data.SERIES[g.report().best].name };
  });
  check(/1 in \d+K, and it came after only 50 capsules/.test(st1.lucky) && st1.hot, `the luckiest pull is shown with its odds and how fast it came (${st1.lucky.replace(/\s+/g, ' ').slice(0, 90)})`);
  check(st1.best === st1.want && /¥/.test(st1.big), `the machine that paid the most wears the crown (${st1.best}), and the biggest capsule is kept`);
  await shot('9b-stats');
  await closeModal();
  check(!(await page.evaluate(() => document.querySelector('#modal').classList.contains('on'))), 'the STATS page closes');
  await page.click('#btnSettings');
  check(/saved \d+ s ago/.test(await page.textContent('#saveStat')), `settings show the save status (${await page.textContent('#saveStat')})`);
  await page.click('[data-act="sfx"]');
  check(await page.evaluate(() => document.querySelector('[data-act="sfx"]').textContent === 'OFF'), 'the sound switch flips');
  await page.click('[data-act="sfx"]');
  // POPUPS: only ULTRA RARE and SECRET, and no small notices
  await page.click('[data-act="pop-ur"]'); await page.click('[data-act="notes"]');
  const popSet = await page.evaluate(() => ({ on: [...document.querySelectorAll('#popSeg button.on')].map((x) => x.textContent).join(), notes: document.querySelector('[data-act="notes"]').textContent, says: document.querySelector('#popSays').textContent, saved: localStorage.getItem('gachapon-alley.popups') }));
  check(popSet.on === 'UR+' && popSet.notes === 'OFF' && popSet.saved === '{"toys":"ur","notices":false}', `settings keep the popup choice (${popSet.on}: ${popSet.says}; notices ${popSet.notes})`);
  await shot('9-settings');
  await closeModal();
  await page.waitForTimeout(2600); // the cards and notices from before the choice leave
  const quiet = await page.evaluate(() => {
    const g = window.__pw.game; const ui = window.__pw.ui; const n = (sel) => document.querySelectorAll(sel).length;
    const before = { cards: n('#reveals .reveal'), toasts: n('#toasts .toast') };
    g.pull(g.s.focus, { force: 12, manual: true }); g.pull(g.s.focus, { force: 9, manual: true }); // an SSR and an SR of your own: cards, normally
    ui.toast('test chatter', { chatter: true }); window.__pw.advance(0.2);
    const out = { cards: n('#reveals .reveal') - before.cards, toasts: n('#toasts .toast') - before.toasts };
    ui.toast('test news'); out.news = n('#toasts .toast') - before.toasts;
    g.pull(g.s.focus, { force: 14, manual: true }); window.__pw.advance(0.2);
    return out;
  });
  check(quiet.cards === 0 && quiet.toasts === 0 && quiet.news === 1, `with POPUPS on UR+ and NOTICES off, an SSR gets no card and FEVER-type notices stay away (${JSON.stringify(quiet)})`);
  check(await page.waitForSelector('#banners .banner', { state: 'visible', timeout: 4000 }).then(() => true, () => false), 'and an ULTRA RARE still gets its banner');
  await page.click('#btnSettings'); await page.click('[data-act="pop-all"]'); await page.click('[data-act="notes"]');
  check(await page.evaluate(() => localStorage.getItem('gachapon-alley.popups') === '{"toys":"all","notices":true}'), 'the popup choice goes back to ALL');
  await closeModal();
  check(await page.isVisible('#btnBoard'), 'the ranking button shows when the board is on');
  await page.click('#btnBoard');
  await page.waitForSelector('#lbList .lb-row.top1');
  await page.fill('#lbName', 'mochi-2!');
  await page.click('[data-act="post"]');
  await page.waitForSelector('#lbList .lb-row.me');
  check(/MOCHI-2/.test(await page.textContent('#lbList .lb-row.me')) && /number \d+/.test(await page.textContent('#lbMsg')), `posting a score puts the player on the board (${await page.textContent('#lbMsg')})`);
  await shot('10-leaderboard');
  await closeModal();
  // the last regular toy: the ending
  await page.evaluate(() => { const g = window.__pw.game; const t = window.__t.data.TOY.usagi_knight; g.pull(t.machine, { force: t.index }); window.__pw.advance(0.1); });
  check((await page.isVisible('#modal.on .end')) && (await page.evaluate(() => window.__pw.game.s.won)), 'the 120th toy shows the ending');
  await shot('12-ending');
  await closeModal();
  check(!(await page.isVisible('#modal.on')), 'and the game goes on after it');

  // ---------- phone width ----------
  await page.setViewportSize({ width: 400, height: 800 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await advance(0.2);
  const narrow = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('.topbar > *, .chip, .tool, .stage, .fever, .crankbar > *, #strip > *, .side-body, .pane.on > *, .up > *')) { const r = el.getBoundingClientRect(); if (r.width && (r.left < -0.5 || r.right > innerWidth + 0.5)) out.push(`${el.className}: ${Math.round(r.left)}..${Math.round(r.right)}`); }
    const stage = document.querySelector('#stage').getBoundingClientRect(); const side = document.querySelector('#side').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, out, stacked: side.top >= stage.bottom, canvas: document.querySelector('#scene').width };
  });
  check(narrow.sw <= 400 && narrow.out.length === 0, `at 400 px nothing is wider than the screen (${narrow.sw} px)${narrow.out.length ? `: ${narrow.out.join(' | ')}` : ''}`);
  check(narrow.stacked, 'at 400 px the panel sits under the stage');
  await shot('11-narrow', { fullPage: true });
  const nc = await page.evaluate(() => { window.scrollTo(0, 0); window.__pw.game.cool = 0; return window.__pw.game.s.stats.cranks; });
  await page.click('#crank');
  check(await page.evaluate((c) => window.__pw.game.s.stats.cranks === c + 1, nc), 'CRANK works at 400 px');

  // a browser that blocks storage: the game goes on and says so once
  const blocked = await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new Error('storage is blocked'); };
    const ok = window.__pw.save(); window.__pw.save(); window.__pw.advance(1);
    return { ok, info: window.__pw.actions.saveInfo().ok, toasts: document.querySelectorAll('.toast.bad').length, yen: window.__pw.game.s.yen > 0 };
  });
  check(blocked.ok === false && blocked.info === false && blocked.toasts === 1 && blocked.yen, `blocked storage does not stop the game and is reported once (${JSON.stringify(blocked)})`);
} catch (e) {
  failures.push(String(e));
  console.log(`FAIL ${String(e).split('\n').slice(0, 6).join('\n')}`);
  await page.screenshot({ path: `${OUT}/0-failure.png` }).catch(() => {});
}
check(errors.length === 0, `no script errors, console errors or failed requests${errors.length ? `: ${[...new Set(errors)].slice(0, 6).join(' | ')}` : ''}`);
await browser.close();
server.close();
console.log(`smoke: ${((Date.now() - started) / 1000).toFixed(1)} s`);
if (failures.length) { console.log('SMOKE FAIL'); process.exit(1); }
console.log(`SMOKE PASS (screenshots in ${OUT}/)`);
