// Automated playtest. Run: node tests/playtest.mjs
// Rule checks on the pure logic, then the bot plays whole games.
// Exit code 0 = pass, 1 = fail. Update the bot when the mechanic changes;
// never delete checks to make it pass.
import { SERIES, TOYS, TOY, RARITY, RARITY_ORDER, SLOTS, SECRET_SLOT, ECON, SHOP, TOTAL_TOYS, REGULAR_TOYS, fmt, fmtTime } from '../game/js/data.js';
import { Game, newState, starsFor, SET_KINDS, SET_BONUS } from '../game/js/logic.js';
import { Bot, applyAction } from '../game/js/bot.js';
import { ART, toySVG } from '../game/js/toyart.js';

const failures = [];
function check(ok, what) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
}
const STEP = 0.1;

function checkData() {
  check(SERIES.length === 8 && SERIES.every((s) => s.toys.length === 16), '8 series of 16 toys');
  check(TOTAL_TOYS === 128 && REGULAR_TOYS === 120 && new Set(TOYS.map((t) => t.id)).size === 128, '128 different toys, 120 of them regular');
  check(SERIES.every((s) => s.toys.every((t, k) => t.rarity === SLOTS[k])), 'every series is 5 N, 4 R, 3 SR, 2 SSR, 1 UR, 1 SECRET');
  check(TOYS.every((t) => t.name && t.desc && t.desc.length <= 60), 'every toy has a name and a short flavor line');
  const missing = TOYS.filter((t) => typeof ART[t.id] !== 'function').map((t) => t.id);
  check(missing.length === 0, `every toy has a drawing${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`);
  const extra = Object.keys(ART).filter((id) => !TOY[id]);
  check(extra.length === 0, `no drawing without a toy${extra.length ? ` (extra: ${extra.join(', ')})` : ''}`);
  const bad = TOYS.filter((t) => { const s = toySVG(t.id); return !s.startsWith('<svg') || s.includes('undefined') || s.includes('NaN') || /<(text|image|style|script)\b/.test(s); }).map((t) => t.id);
  check(bad.length === 0, `every drawing is clean SVG (no undefined, NaN, text, image, style)${bad.length ? `: ${bad.join(', ')}` : ''}`);
  check(TOYS.every((t) => toySVG(t.id, { holo: true }).includes('linearGradient') && toySVG(t.id, { silhouette: true }).includes('feColorMatrix')), 'every toy has a HOLO and a silhouette version');
  check(ECON.machineCost.length === 8 && ECON.machineValue.length === 8 && ECON.machineCost.every((c, i) => !i || c > ECON.machineCost[i - 1]), 'machine prices rise');
}

function checkRules() {
  const g = new Game(1);
  check(g.s.yen === 0 && g.s.machines[0].unlocked && !g.s.machines[1].unlocked, 'a new game starts with the first machine and no yen');
  check(g.crank() && g.s.yen > 0 && g.s.pulls === 1 && g.owned === 1, 'a crank drops a capsule, pays yen and adds the toy');
  const pull = g.events.find((e) => e.type === 'pull');
  check(pull && pull.isNew && TOY[pull.toy].machine === 0, 'the capsule holds a toy of that machine, marked new');
  check(!g.crank(), 'the crank has a cooldown');
  g.step(ECON.crankCooldown + 0.01);
  check(g.crank(), 'and works again after it');
  check(!g.buyMachine(1) && !g.buyUpgrade(0, 'value', 1) && !g.buyShop('sign'), 'nothing can be bought without the yen');
  check(!g.setFocus(1) && g.s.focus === 0, 'a locked machine cannot be focused');

  // odds
  const o = new Game(2);
  const p = o.odds(0);
  check(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9, 'toy odds add up to 100%');
  check(p[0] > p[5] && p[5] > p[9] && p[9] > p[12] && p[12] > p[14] && p[14] > p[15], 'rarer tiers are less likely');
  check(1 / p[14] > 500 && 1 / p[14] < 2000, `a UR is about 1 in 1,000 (1 in ${Math.round(1 / p[14])})`);
  check(1 / p[15] > 100000, `a SECRET is REALLY rare (1 in ${fmt(1 / p[15])})`);
  o.s.machines[0].luck = ECON.luck.max;
  const pl = o.odds(0);
  // z (2026-12-19): the charm was too generous; a full charm now about triples a UR (it was x5) so one still feels rare
  check(pl[14] > p[14] * 2 && pl[14] < p[14] * 3.5 && pl[15] > p[15] && pl[0] < p[0], `luck makes rare toys more likely, but a UR stays rare (1 in ${Math.round(1 / pl[14])} with a full charm)`);
  check(o.pityAt(0) >= 300000, `a full charm still leaves a long secret meter (${fmt(o.pityAt(0))})`);
  const counts = Array(16).fill(0);
  const big = new Game(3);
  for (let i = 0; i < 200000; i++) counts[big.pull(0).index] += 1;
  big.events.length = 0;
  const pb = new Game(3).odds(0);
  check([0, 5, 9, 12].every((k) => Math.abs(counts[k] / 200000 - pb[k]) < pb[k] * 0.1), 'real pulls follow the odds');

  // the chances the page shows are the ones a capsule really rolls, and a Lucky Charm moves them as shown
  const ch = new Game(4); const c0 = ch.chances(0);
  check(Math.abs(c0.reduce((a, b) => a + b, 0) - 1) < 1e-12 && Math.abs(1 / c0[14] - 990) < 1 && Math.abs(1 / c0[SECRET_SLOT] - 247501) < 2, `chances add up to 1: UR 1 in ${Math.round(1 / c0[14])}, SECRET 1 in ${Math.round(1 / c0[SECRET_SLOT])}`);
  check([0, 5, 9, 12].every((k) => Math.abs(counts[k] / 200000 - c0[k]) < c0[k] * 0.1), 'real pulls follow the chances shown');
  ch.s.machines[0].luck = ECON.luck.max; const cM = ch.chances(0); const urSeen = { n: 0 };
  for (let k = 0; k < 400000; k++) if (ch.pull(0) === SERIES[0].toys[14]) urSeen.n += 1;
  check(Math.abs(1 / cM[14] - 464) < 1 && Math.abs(urSeen.n / 400000 - cM[14]) < cM[14] * 0.12, `a full Lucky Charm really gives the UR odds it shows (1 in ${Math.round(1 / cM[14])} shown, 1 in ${Math.round(400000 / urSeen.n)} pulled)`);
  check(cM[SECRET_SLOT] > c0[SECRET_SLOT] && cM[12] > c0[12] * 2 && cM[0] < c0[0] && ch.pityAt(0) === 300000, 'the charm raises every rarer toy, lowers the common ones and shortens the secret meter');

  // secret meter
  const s = new Game(4);
  s.s.machines[0].since = s.pityAt(0) - 1;
  check(s.pull(0).rarity === 'SECRET' && s.s.machines[0].since === 0 && s.secrets === 1, 'a full secret meter guarantees the SECRET and resets');
  check(!s.s.won, 'a secret alone does not end the game');

  // value, stars, holo, collection
  const v = new Game(5);
  const toy = SERIES[0].toys[0];
  const base = v.toyValue(toy);
  v.s.machines[0].value = 10;
  check(v.toyValue(toy) > base * 6, 'the value track multiplies what a capsule pays (x2 bonus at level 10)');
  check(starsFor(0) === 0 && starsFor(1) === 1 && starsFor(5) === 2 && starsFor(500) === 5, 'copies turn into stars');
  v.s.toys[toy.id] = { n: 500, holo: 0 }; v.recount();
  check(v.toyValue(toy) > base * 6 * 2.9, 'stars raise a toy\'s value');
  const c1 = v.collectionMult();
  v.s.toys[SERIES[0].toys[1].id] = { n: 1, holo: 1 }; v.recount();
  check(v.collectionMult() > c1, 'new toys and HOLO copies raise all income');
  const full = new Game(6);
  for (const t of SERIES[0].toys.slice(0, 15)) full.s.toys[t.id] = { n: 1, holo: 0 };
  full.recount();
  check(full.seriesComplete(0) && full.sets === 1 && !full.seriesComplete(1), 'the 15 regular toys complete a series');
  check(full.score() === 5 * 1 + 4 * 2 + 3 * 5 + 2 * 15 + 60, 'the leaderboard score counts rarity points per star');

  // the three sets of a series: SET (15 regular toys), FULL SET (the SECRET too), RAINBOW SET (all 16 in HOLO)
  const near = (x, y) => Math.abs(x - y) < 1e-9;
  const secretToy = SERIES[0].toys[SECRET_SLOT];
  check(SET_KINDS.join() === 'set,full,rainbow' && SET_BONUS.full > SET_BONUS.set && SET_BONUS.rainbow > SET_BONUS.full, 'the bigger sets pay more: SET, then FULL SET, then RAINBOW SET');
  check(near(full.setMult(), ECON.setBonus) && full.setsOf(0).set && !full.setsOf(0).full && !full.setsOf(1).set, 'a SET multiplies all yen once');
  const cSet = full.collectionMult();
  full.s.toys[secretToy.id] = { n: 1, holo: 0 }; full.recount();
  check(full.setsOf(0).full && full.c.fullSets === 1 && near(full.setMult(), ECON.setBonus * ECON.fullSetBonus), 'the SECRET on top of the 15 makes a FULL SET');
  check(full.collectionMult() > cSet * ECON.secretBonus * ECON.fullSetBonus, 'a FULL SET pays on top of the SECRET\'s own bonus');
  for (const t of SERIES[0].toys.slice(0, 15)) full.s.toys[t.id].holo = 1;
  full.recount();
  check(!full.setsOf(0).rainbow && full.c.rainbowSets === 0, '15 HOLO toys without a HOLO SECRET are not a RAINBOW SET');
  full.s.toys[secretToy.id].holo = 1; full.recount();
  check(full.setsOf(0).rainbow && near(full.setMult(), ECON.setBonus * ECON.fullSetBonus * ECON.rainbowSetBonus), 'all 16 in HOLO make a RAINBOW SET, on top of the other two');
  const lone = new Game(6); lone.s.toys[secretToy.id] = { n: 3, holo: 1 }; lone.recount();
  check(near(lone.setMult(), 1) && !lone.setsOf(0).full, 'a SECRET alone is no set');
  const kept = Game.load(full.serialize(1000), 6);
  check(near(kept.setMult(), full.setMult()) && kept.setsOf(0).rainbow, 'the sets come back from a save');
  // the events the page celebrates: each set is announced once, the moment it is finished
  const setEvents = (g) => g.events.filter((e) => e.type === 'set').map((e) => `${e.kind} x${e.mult}`).join();
  const ev = new Game(8);
  for (const t of SERIES[0].toys.slice(1, 15)) ev.s.toys[t.id] = { n: 1, holo: 0 };
  ev.recount();
  for (let k = 0; k < 3000 && !ev.setsOf(0).set; k++) ev.pull(0);
  check(setEvents(ev) === `set x${ECON.setBonus}`, 'finishing the 15 announces the SET');
  ev.events.length = 0; ev.s.machines[0].since = ev.pityAt(0) - 1; ev.pull(0);
  check(setEvents(ev) === `full x${ECON.fullSetBonus}`, 'the SECRET then announces the FULL SET');
  for (const t of SERIES[0].toys) ev.s.toys[t.id].holo = t === SERIES[0].toys[0] ? 0 : 1;
  ev.recount(); ev.events.length = 0; ev.s.shop.holo = SHOP.find((u) => u.id === 'holo').max;
  for (let k = 0; k < 60000 && !ev.setsOf(0).rainbow; k++) ev.pull(0);
  check(setEvents(ev) === `rainbow x${ECON.rainbowSetBonus}`, 'the last HOLO copy announces the RAINBOW SET, once');

  // the STATS page: where the yen came from, the biggest capsule and the luckiest pull
  const st = new Game(9);
  check(st.s.records.big === null && st.s.records.lucky === null && st.report().best === -1 && st.report().favorite === null, 'a new game has no records yet');
  st.pull(0, { force: 0, manual: true });
  check(st.s.stats.manual === 1 && st.s.machines[0].yen === st.s.totalYen && st.s.records.big.toy === SERIES[0].toys[0].id && st.s.records.big.yen === st.s.totalYen, 'a capsule counts for its machine and can be the biggest one');
  check(st.s.records.lucky === null, 'a golden capsule\'s toy and a common toy are never the luckiest pull');
  st.s.machines[1].unlocked = true;
  for (let k = 0; k < 400; k++) { st.pull(0); st.pull(1); }
  const rp = st.report();
  check(near(st.s.machines[0].yen + st.s.machines[1].yen, st.s.totalYen) && rp.best === 1 && rp.machines[1].yen > rp.machines[0].yen, 'every yen is counted for the machine that paid it, and the best machine is the one that paid most');
  check(RARITY_ORDER.reduce((a, r) => a + rp.byRarity[r], 0) === st.s.pulls && rp.byRarity.N > rp.byRarity.R && rp.byRarity.R > rp.byRarity.SR && rp.favorite.n === Math.max(...Object.values(st.s.toys).map((r) => r.n)), 'the report counts the capsules of every rarity and the most pulled toy');
  const lk = st.s.records.lucky;
  check(lk && ['SSR', 'UR', 'SECRET'].includes(TOY[lk.toy].rarity) && lk.wait >= 1 && near(lk.x, lk.odds / lk.wait) && st.events.some((e) => e.type === 'lucky' && e.toy === lk.toy), 'the first SSR or better is the luckiest pull so far, and it is announced');
  const lucky = new Game(10); const urOdds = 1 / lucky.odds(0)[14];
  lucky.s.machines[0].pulls = 9999; lucky.pull(0, { force: 14 });
  check(lucky.s.records.lucky === null, 'a forced toy is no luck');
  lucky.s.machines[0].since = lucky.pityAt(0) - 1; lucky.pull(0);
  check(lucky.secrets === 1 && lucky.s.records.lucky === null, 'a SECRET from a full secret meter is no luck');
  lucky.record(0, SECRET_SLOT, secretToy, { yen: 5, holo: false, isNew: false, waited: 50, plain: true });
  const sx = lucky.s.records.lucky;
  check(sx.toy === secretToy.id && sx.wait === 50 && sx.odds > 200000 && sx.x > 4000, 'a SECRET after 50 capsules is thousands of times luckier than average');
  lucky.record(0, 14, SERIES[0].toys[14], { yen: 5, holo: false, isNew: true, waited: 1, plain: true });
  check(lucky.s.records.lucky.toy === secretToy.id && urOdds > 500, 'a less lucky pull does not replace the record');
  const back = Game.load(lucky.serialize(1000), 3);
  check(canon(back.s.records) === canon(lucky.s.records) && back.s.machines[0].yen === lucky.s.machines[0].yen, 'records and machine earnings come back from a save');
  const older = JSON.parse(lucky.serialize(1000)); delete older.s.records; delete older.s.stats.manual; older.s.stats.cranks = 1; for (const m of older.s.machines) delete m.yen;
  const rep = Game.load(JSON.stringify(older), 3);
  check(rep && rep.s.records.big === null && rep.s.records.lucky === null && rep.s.machines[0].yen === 0 && rep.s.stats.manual === 1, 'a save from before the STATS page loads with empty records');
  const junk = JSON.parse(lucky.serialize(1000)); junk.s.records = { big: { toy: 'nope', yen: 5 }, lucky: { toy: secretToy.id, wait: 0, odds: -1 } };
  check(Game.load(JSON.stringify(junk), 3).s.records.big === null && Game.load(JSON.stringify(junk), 3).s.records.lucky === null, 'broken records in a save are dropped');

  // buying
  const b = new Game(7);
  b.s.yen = 1e15;
  check(b.buyUpgrade(0, 'helper', 1) === 1 && b.helperRate(0) === ECON.helper.rate, 'a lucky cat cranks for you');
  const before = b.s.pulls;
  for (let i = 0; i < 100; i++) b.step(STEP);
  check(b.s.pulls - before >= 4 && b.s.pulls - before <= 6, 'one cat level cranks once every two seconds');
  check(b.buyUpgrade(0, 'helper', 10) === 10 && b.s.machines[0].helper === 11, 'x10 buys ten levels');
  check(b.buyUpgrade(0, 'luck', 'max') === ECON.luck.max && b.buyUpgrade(0, 'luck', 1) === 0, 'MAX buys up to the cap, then stops');
  check(!b.buyMachine(2) && b.buyMachine(1) && b.s.focus === 1, 'machines open in order, and the new one gets the focus');
  check(b.buyShop('grip') && b.manualCapsules() === 2, 'Power Grip adds a capsule to your own cranks');
  b.events.length = 0; b.cool = 0; b.crank();
  check(b.events.filter((e) => e.type === 'pull' && e.manual).length === 2, 'and they really drop');
  check(SHOP.every((u) => { const g2 = new Game(1); g2.s.yen = Infinity; let n = 0; while (g2.buyShop(u.id)) n += 1; return n === u.max; }), 'every shop upgrade stops at its maximum');
  const q = new Game(8); q.s.yen = 1000;
  const quote = q.upgradeQuote(0, 'helper', 'max');
  check(quote.n > 3 && quote.cost <= 1000 && q.buyUpgrade(0, 'helper', 'max') === quote.n && q.s.yen === 1000 - quote.cost, 'the price shown is the price paid');

  // fever
  const f = new Game(9);
  const need = Math.ceil(100 / ECON.fever.perCrank);
  for (let i = 0; i < need; i++) { f.cool = 0; f.crank(); }
  check(f.feverOn && f.events.some((e) => e.type === 'fever'), `${need} cranks fill the gauge and start FEVER`);
  const y0 = f.toyValue(toy, false);
  check(Math.abs(f.toyValue(toy) / y0 - ECON.fever.mult) < 1e-9, 'FEVER multiplies yen');
  for (let i = 0; i < (ECON.fever.time + 1) / STEP; i++) f.step(STEP);
  check(!f.feverOn && f.events.some((e) => e.type === 'feverEnd'), 'FEVER ends');

  // golden capsule
  const gd = new Game(10);
  for (let i = 0; i < (ECON.golden.every[1] + 1) / STEP && gd.s.golden.left <= 0; i++) gd.step(STEP);
  check(gd.s.golden.left > 0 && gd.events.some((e) => e.type === 'golden'), 'a golden capsule appears');
  const y1 = gd.s.totalYen; const p1 = gd.s.pulls; const fv = gd.s.stats.fevers;
  const prize = gd.claimGolden();
  check(prize && (gd.s.totalYen > y1 || gd.s.pulls > p1 || gd.s.stats.fevers > fv) && gd.s.golden.left === 0, `claiming it pays a prize (${prize?.kind})`);
  check(gd.claimGolden() === null, 'only once');
  const ten = new Game(11); ten.s.golden.left = 5;
  let tries = 0;
  while (tries < 200) { ten.s.golden.left = 5; ten.events.length = 0; const e = ten.claimGolden(); tries += 1; if (e.kind === 'tenpull') break; }
  const tp = ten.events.filter((e) => e.type === 'pull' && e.tag === 'ten');
  check(tp.length === 10 && ['SR', 'SSR', 'UR'].includes(tp[9].rarity), 'the 10-pull prize ends on an SR or better');
}

// JSON with sorted keys, so two states compare by value.
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((key) => [key, v[key]])) : v));

function checkSaving() {
  const g = new Game(21); const bot = new Bot();
  for (let i = 0; i < 3000; i++) { g.step(STEP); for (const a of bot.decide(g)) applyAction(g, a); g.events.length = 0; }
  const text = g.serialize(1000);
  const h = Game.load(text, 5);
  check(h && canon(h.s) === canon(g.s) && h.savedAt === 1000, 'a save loads back to the same game');
  check(h.owned === g.owned && Math.abs(h.incomePerSec() - g.incomePerSec()) < 1e-6, 'with the same collection and income');
  check(Game.load('not json') === null && Game.load('{}') === null && Game.load('null') === null, 'broken save text is refused');
  const old = JSON.parse(text); delete old.s.shop; delete old.s.fever; old.s.machines.length = 3; old.s.toys.bogus = { n: 5 }; old.s.yen = 'lots';
  const o = Game.load(JSON.stringify(old));
  check(o && o.s.shop.sign === 0 && o.s.machines.length === 8 && !o.s.toys.bogus && o.s.yen === 0, 'a damaged or older save is repaired, not trusted');
  check(canon(Game.load(new Game(1).serialize()).s) === canon(newState()), 'a fresh game survives a round trip');

  // offline
  const off = Game.load(text, 6);
  const rate = off.incomePerSec(false); const yen = off.s.yen; const play = off.s.playTime;
  const sum = off.fastForward(10 * 3600, { cap: off.offlineCap(), countPlay: false });
  check(sum.seconds === ECON.offlineHours * 3600 || sum.seconds === off.offlineCap(), `time away is capped (${fmtTime(sum.seconds)})`);
  check(sum.yen > rate * sum.seconds * 0.5 && sum.yen < rate * sum.seconds * 2 && off.s.yen === yen + sum.yen, `the lucky cats earn while you are away (${fmt(sum.yen)} yen)`);
  check(off.s.playTime === play, 'time away does not count as play time');
  const idle = new Game(7);
  check(idle.fastForward(3600).yen === 0, 'no lucky cats, no offline yen');
}

function play(seed, bot, maxSeconds, until = (g) => g.s.won) {
  const g = new Game(seed);
  const open = [0];
  while (!until(g) && g.s.playTime < maxSeconds) {
    g.step(STEP);
    for (const a of bot.decide(g)) applyAction(g, a);
    for (const e of g.events) if (e.type === 'unlock') open[e.machine] = g.s.playTime;
    g.events.length = 0;
  }
  g.open = open;
  return g;
}

checkData();
checkRules();
checkSaving();

const g = play(12345, new Bot(), 4 * 3600);
console.log(`bot: won=${g.s.won} at ${fmtTime(g.s.wonAt)}, machines opened at ${g.open.map((t) => fmtTime(t)).join(', ')}`);
console.log(`     ${fmt(g.s.pulls)} capsules, ${g.s.stats.cranks} cranks, ${g.s.stats.fevers} fevers, ${g.s.stats.goldens} golden capsules, ${g.holos} holo toys, ${g.secrets} secrets, score ${g.score()}`);
check(g.s.won && g.regular === REGULAR_TOYS, 'the bot collects all 120 regular toys');
check(g.s.wonAt > 20 * 60 && g.s.wonAt < 80 * 60, `the ending takes the bot 20 to 80 minutes (${fmtTime(g.s.wonAt)})`);
check(g.open[1] > 30 && g.open[1] < 150, `the second machine opens in the first minutes (${fmtTime(g.open[1])})`);
check(g.open.every((t, i) => !i || t > g.open[i - 1] + 20), 'every machine takes a while to reach');
check(g.s.stats.fevers >= 5 && g.s.stats.goldens >= 3, 'FEVER and golden capsules happen along the way');

const lazy = play(777, new Bot({ activity: 0, pace: 4 }), 4 * 3600);
console.log(`idle bot (never cranks: only shops and takes golden capsules): ${lazy.regular} toys, machines ${lazy.s.machines.filter((m) => m.unlocked).length}, won=${lazy.s.won} at ${fmtTime(lazy.s.wonAt)}`);
check(lazy.s.machines.filter((m) => m.unlocked).length >= 6, 'a player who only shops still gets far in 4 hours');
check(!lazy.s.won || lazy.s.wonAt > g.s.wonAt, 'cranking yourself is faster than idling');

const none = play(5, new Bot({ activity: 1, shop: false, pace: 1e9 }), 600, () => false);
check(none.s.machines.filter((m) => m.unlocked).length === 1 && none.s.yen > 0, 'a player who never buys anything stays at machine one');

let total = 0; const N = 5;
for (let s = 1; s <= N; s++) total += play(s * 7919, new Bot(), 4 * 3600).s.wonAt;
console.log(`balance: ${N} bot games, average ending at ${fmtTime(total / N)}`);
check(total / N > 25 * 60 && total / N < 70 * 60, 'the average bot game ends between 25 and 70 minutes');

if (failures.length) { console.log(`PLAYTEST FAIL (${failures.length})`); process.exit(1); }
console.log('PLAYTEST PASS');
