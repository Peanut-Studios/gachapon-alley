// The rules of Gachapon Alley. Pure: no DOM, no timers, runs in Node (tests/playtest.mjs).
// main.js calls step(dt) every frame and drains `events` for the scene, the interface and the sound.
// docs/ARCHITECTURE.md lists the state shape and every event.
import { SERIES, TOYS, TOY, RARITY, RARITY_ORDER, ECON, SHOP, SHOP_BY_ID, TOTAL_TOYS, REGULAR_TOYS, SECRET_SLOT } from './data.js';
import { makeRng } from './rng.js';

export const SAVE_VERSION = 1;
const LUCKY = { SSR: true, UR: true, SECRET: true }; // the luckiest pull is kept for these rarities

export function newState() {
  return {
    v: SAVE_VERSION,
    yen: 0, totalYen: 0, pulls: 0, playTime: 0,
    focus: 0,
    machines: SERIES.map((_, i) => ({ unlocked: i === 0, helper: 0, value: 0, luck: 0, pulls: 0, since: 0, yen: 0 })), // yen: all it ever paid
    toys: {}, // id -> { n: copies pulled, holo: holo copies pulled }
    shop: Object.fromEntries(SHOP.map((u) => [u.id, 0])),
    fever: { gauge: 0, left: 0 },
    golden: { wait: ECON.golden.every[0], left: 0 },
    won: false, wonAt: 0, // all 120 regular toys
    complete: false, completeAt: 0, // all 128, secrets included
    name: '', // leaderboard name
    stats: { cranks: 0, manual: 0, fevers: 0, goldens: 0, secrets: 0, holos: 0, offlineYen: 0 }, // manual: capsules from your own cranks
    // The STATS page's records. big: the capsule that paid most { toy, yen, holo }.
    // lucky: the luckiest drop of an SSR, UR or SECRET toy { toy, wait, odds, x }: a 1 in `odds` toy that came after `wait` capsules, x = odds / wait.
    records: { big: null, lucky: null },
  };
}

// The three sets a series can finish, smallest first, and what each multiplies all yen by.
// set: its 15 regular toys. full: all 16, the SECRET too. rainbow: all 16 in HOLO.
export const SET_KINDS = ['set', 'full', 'rainbow'];
export const SET_BONUS = { set: ECON.setBonus, full: ECON.fullSetBonus, rainbow: ECON.rainbowSetBonus };
export const SET_NAME = { set: 'SET', full: 'FULL SET', rainbow: 'RAINBOW SET' };

export function starsFor(copies) {
  let s = 0;
  for (const at of ECON.starAt) if (copies >= at) s += 1;
  return s;
}

export class Game {
  constructor(seed = 1, state = null) {
    this.rng = makeRng(seed);
    this.s = state || newState();
    this.events = [];
    this.cool = 0; // seconds until the next manual crank is allowed
    this.acc = SERIES.map(() => 0); // fractional helper cranks per machine
    this.recount();
  }

  // ---------- derived numbers ----------
  recount() {
    let owned = 0; let regular = 0; let holos = 0; let secrets = 0; let score = 0;
    const count = { set: 0, full: 0, rainbow: 0 }; const tiers = [];
    for (const series of SERIES) {
      let have = 0; let shiny = 0; let secret = false; let secretShiny = false;
      for (const t of series.toys) {
        const r = this.s.toys[t.id];
        if (!r || r.n <= 0) continue;
        owned += 1;
        if (t.rarity === 'SECRET') { secrets += 1; secret = true; secretShiny = r.holo > 0; } else { regular += 1; have += 1; if (r.holo > 0) shiny += 1; }
        if (r.holo > 0) holos += 1;
        score += RARITY[t.rarity].points * (starsFor(r.n) + (r.holo > 0 ? 5 : 0));
      }
      const all = series.toys.length - 1;
      const tier = { set: have === all, full: have === all && secret, rainbow: shiny === all && secretShiny, have, shiny, secret, secretShiny };
      for (const k of SET_KINDS) if (tier[k]) count[k] += 1;
      tiers.push(tier);
    }
    this.c = { owned, regular, holos, sets: count.set, fullSets: count.full, rainbowSets: count.rainbow, secrets, score, tiers };
  }
  // Which sets series i has: { set, full, rainbow } plus the counts behind them (have, shiny, secret, secretShiny).
  setsOf(i) { return this.c.tiers[i]; }
  // Yen multiplier from every finished set of every kind.
  setMult() { const c = this.c; return ECON.setBonus ** c.sets * ECON.fullSetBonus ** c.fullSets * ECON.rainbowSetBonus ** c.rainbowSets; }
  get owned() { return this.c.owned; }
  get holos() { return this.c.holos; }
  get sets() { return this.c.sets; }
  get regular() { return this.c.regular; }
  get secrets() { return this.c.secrets; }
  // Leaderboard score: rarity points x stars for every toy owned, x5 more for a HOLO copy.
  score() { this.recount(); return this.c.score; }
  get feverOn() { return this.s.fever.left > 0; }
  seriesOwned(i) { return SERIES[i].toys.filter((t) => this.copies(t.id) > 0).length; }
  // A series is complete with its 15 regular toys; the SECRET is a bonus.
  seriesComplete(i) { return SERIES[i].toys.every((t) => t.rarity === 'SECRET' || this.copies(t.id) > 0); }
  copies(id) { return this.s.toys[id]?.n || 0; }
  holoCopies(id) { return this.s.toys[id]?.holo || 0; }
  stars(id) { return starsFor(this.copies(id)); }
  nextStarAt(id) { return ECON.starAt[this.stars(id)] ?? null; }

  feverMult() { return ECON.fever.mult + this.s.shop.feverMult * SHOP_BY_ID.feverMult.per; }
  feverTime() { return ECON.fever.time + this.s.shop.feverTime * SHOP_BY_ID.feverTime.per; }
  holoChance() { return ECON.holoBase + this.s.shop.holo * SHOP_BY_ID.holo.per; }
  twinChance() { return this.s.shop.twin * SHOP_BY_ID.twin.per; }
  manualCapsules() { return 1 + this.s.shop.grip * SHOP_BY_ID.grip.per; }
  offlineCap() { return SHOP_BY_ID.night.hours[this.s.shop.night] * 3600; }

  // Yen multiplier from the collection and the shop (not the machine, not fever).
  collectionMult() {
    return (1 + ECON.toyBonus * this.c.owned + ECON.holoBonus * this.c.holos) * this.setMult() * ECON.secretBonus ** this.c.secrets;
  }
  globalMult(withFever = true) {
    const sign = 1 + this.s.shop.sign * SHOP_BY_ID.sign.per;
    return this.collectionMult() * sign * (withFever && this.feverOn ? this.feverMult() : 1);
  }
  valueMult(level) { return (1 + ECON.value.step * level) * 2 ** Math.floor(level / ECON.value.milestone); }
  machineMult(i) { return ECON.machineValue[i] * this.valueMult(this.s.machines[i].value); }
  toyValue(toy, withFever = true) {
    const st = Math.max(1, this.stars(toy.id));
    return RARITY[toy.rarity].value * ECON.starValue[st - 1] * this.machineMult(toy.machine) * this.globalMult(withFever);
  }

  helperRate(i) { const m = this.s.machines[i]; return m.unlocked ? m.helper * ECON.helper.rate : 0; }
  // Capsules per second a machine's lucky cat really drops (with Twin Capsules).
  autoRate(i) { return this.helperRate(i) * (1 + this.twinChance()); }
  pityAt(i) { return ECON.luck.pity - ECON.luck.pityStep * this.s.machines[i].luck; }
  weights(i, lucky = 1) {
    const L = this.s.machines[i].luck;
    return SERIES[i].toys.map((t) => {
      const w = RARITY[t.rarity].weight;
      if (t.rarity === 'N') return w;
      return w * (1 + ECON.luck[t.rarity] * L) * (t.rarity === 'SECRET' ? 1 : lucky);
    });
  }
  // Chance of each of the 16 toys in one capsule: exactly what pull() rolls. This is the number the page shows
  // everywhere (charm, secret meter, toy card, luckiest pull). The secret meter's guarantee comes on top.
  chances(i) {
    const w = this.weights(i);
    const sum = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / sum);
  }
  // Long-run share of each of the 16 toys, with the secret meter folded in (for averages such as pullEV, not for display).
  odds(i) {
    const w = this.weights(i);
    const sum = w.reduce((a, b) => a + b, 0);
    const p = w.map((x) => x / sum);
    const ps = p[SECRET_SLOT];
    const eff = ps / (1 - (1 - ps) ** this.pityAt(i)); // secrets per pull once the meter guarantees one
    const scale = (1 - eff) / (1 - ps);
    return p.map((x, k) => (k === SECRET_SLOT ? eff : x * scale));
  }
  // Average yen of one capsule from machine i.
  pullEV(i, withFever = true) {
    const p = this.odds(i);
    let ev = 0;
    SERIES[i].toys.forEach((t, k) => { ev += p[k] * this.toyValue(t, withFever); });
    return ev * (1 + this.holoChance() * (ECON.holoValue - 1));
  }
  incomePerSec(withFever = true) {
    let sum = 0;
    for (let i = 0; i < SERIES.length; i++) if (this.s.machines[i].unlocked && this.s.machines[i].helper) sum += this.autoRate(i) * this.pullEV(i, withFever);
    return sum;
  }

  // ---------- prices ----------
  machineCost(i) { return ECON.machineCost[i]; }
  nextMachine() { const i = this.s.machines.findIndex((m) => !m.unlocked); return i; }
  trackMax(track) { return ECON[track].max ?? Infinity; }
  costUnit(i) { return i ? ECON.machineCost[i] / ECON.unitDiv : 1; }
  costAt(i, track, level) { return Math.ceil(ECON[track].base * this.costUnit(i) * ECON[track].growth ** level); }
  // Price of the next `count` levels of a track ('helper' | 'value' | 'luck'). count may be 'max'.
  upgradeQuote(i, track, count = 1) {
    const m = this.s.machines[i];
    const max = this.trackMax(track);
    let level = m[track]; let cost = 0; let n = 0;
    if (count === 'max') {
      while (level < max && n < 500) {
        const c = this.costAt(i, track, level);
        if (cost + c > this.s.yen) break;
        cost += c; level += 1; n += 1;
      }
      if (n === 0 && level < max) return { n: 1, cost: this.costAt(i, track, level), maxed: false };
      return { n, cost, maxed: level >= max && n === 0 };
    }
    while (n < count && level < max) { cost += this.costAt(i, track, level); level += 1; n += 1; }
    return { n, cost, maxed: n === 0 };
  }
  shopCost(id) { const u = SHOP_BY_ID[id]; return Math.ceil(u.base * u.growth ** this.s.shop[id]); }
  shopMaxed(id) { return this.s.shop[id] >= SHOP_BY_ID[id].max; }

  // ---------- actions ----------
  setFocus(i) {
    if (!this.s.machines[i]?.unlocked) return false;
    this.s.focus = i;
    return true;
  }
  buyMachine(i) {
    const m = this.s.machines[i];
    if (!m || m.unlocked || i !== this.nextMachine() || this.s.yen < this.machineCost(i)) return false;
    this.s.yen -= this.machineCost(i);
    m.unlocked = true;
    this.s.focus = i;
    this.events.push({ type: 'unlock', machine: i });
    return true;
  }
  buyUpgrade(i, track, count = 1) {
    const m = this.s.machines[i];
    if (!m || !m.unlocked) return 0;
    const q = this.upgradeQuote(i, track, count);
    if (q.maxed || q.n === 0 || q.cost > this.s.yen) return 0;
    this.s.yen -= q.cost;
    m[track] += q.n;
    this.events.push({ type: 'upgrade', machine: i, track, level: m[track], n: q.n });
    return q.n;
  }
  buyShop(id) {
    if (!SHOP_BY_ID[id] || this.shopMaxed(id) || this.s.yen < this.shopCost(id)) return false;
    this.s.yen -= this.shopCost(id);
    this.s.shop[id] += 1;
    this.events.push({ type: 'shop', id, level: this.s.shop[id] });
    return true;
  }

  // The player turns the crank of the focused machine.
  crank() {
    const i = this.s.focus;
    if (this.cool > 0 || !this.s.machines[i].unlocked) return false;
    this.cool = ECON.crankCooldown;
    this.s.stats.cranks += 1;
    const n = this.manualCapsules();
    this.events.push({ type: 'crank', machine: i, manual: true, count: n });
    for (let k = 0; k < n; k++) this.pull(i, { manual: true });
    this.addFever(ECON.fever.perCrank);
    return true;
  }

  addFever(x) {
    const f = this.s.fever;
    if (f.left > 0) return;
    f.gauge = Math.min(100, f.gauge + x);
    if (f.gauge >= 100) this.startFever();
  }
  startFever() {
    const f = this.s.fever;
    f.gauge = 0;
    f.left = this.feverTime();
    this.s.stats.fevers += 1;
    this.events.push({ type: 'fever', time: f.left, mult: this.feverMult() });
  }

  // One capsule drops from machine i. opts: manual, lucky (weight multiplier for R and better), force (toy index), tag.
  pull(i, opts = {}) {
    const s = this.s; const m = s.machines[i];
    m.pulls += 1; s.pulls += 1; m.since += 1;
    const waited = m.since;
    let k;
    let pity = false;
    if (opts.force !== undefined) k = opts.force;
    else if (m.since >= this.pityAt(i)) { k = SECRET_SLOT; pity = true; }
    else {
      const w = this.weights(i, opts.lucky || 1);
      let r = this.rng.next() * w.reduce((a, b) => a + b, 0);
      k = 0;
      const last = w.length - 1;
      while (k < last && r >= w[k]) { r -= w[k]; k += 1; }
    }
    const toy = SERIES[i].toys[k];
    if (toy.rarity === 'SECRET') { m.since = 0; s.stats.secrets += 1; }
    const rec = s.toys[toy.id] || (s.toys[toy.id] = { n: 0, holo: 0 });
    const isNew = rec.n === 0;
    const before = starsFor(rec.n);
    rec.n += 1;
    const star = starsFor(rec.n);
    const holo = this.rng.next() < this.holoChance();
    let newHolo = false;
    if (holo) { rec.holo += 1; s.stats.holos += 1; newHolo = rec.holo === 1; }
    const had = isNew || newHolo ? this.c.tiers[i] : null;
    if (had) this.recount();
    let yen = this.toyValue(toy) * (holo ? ECON.holoValue : 1) * (isNew ? ECON.newBonus : 1);
    yen = Math.max(1, Math.round(yen));
    s.yen += yen; s.totalYen += yen; m.yen += yen;
    if (opts.manual) s.stats.manual += 1;
    this.record(i, k, toy, { yen, holo, isNew, waited, plain: !pity && opts.force === undefined });
    this.events.push({ type: 'pull', machine: i, toy: toy.id, rarity: toy.rarity, holo, newHolo, yen, isNew, starUp: star > before && !isNew ? star : 0, manual: !!opts.manual, pity, tag: opts.tag || '' });
    if (had) for (const kind of SET_KINDS) if (!had[kind] && this.c.tiers[i][kind]) this.events.push({ type: 'set', machine: i, kind, mult: SET_BONUS[kind] });
    if (isNew) this.checkWin();
    return toy;
  }

  // The goal is all 120 regular toys ('win'); all 128 with the secrets is the true ending ('complete').
  checkWin() {
    const s = this.s;
    if (!s.won && this.c.regular >= REGULAR_TOYS) { s.won = true; s.wonAt = s.playTime; this.events.push({ type: 'win', time: s.playTime }); }
    if (!s.complete && this.c.owned >= TOTAL_TOYS) { s.complete = true; s.completeAt = s.playTime; this.events.push({ type: 'complete', time: s.playTime }); }
  }

  // The golden capsule: click it for a prize.
  goldenWait() {
    const [lo, hi] = ECON.golden.every;
    return (lo + this.rng.next() * (hi - lo)) / (1 + this.s.shop.bell * SHOP_BY_ID.bell.per);
  }
  claimGolden() {
    const g = this.s.golden;
    if (g.left <= 0) return null;
    g.left = 0; g.wait = this.goldenWait();
    this.s.stats.goldens += 1;
    const r = this.rng.next();
    let kind = r < 0.4 ? 'yen' : r < 0.7 ? 'tenpull' : 'fever';
    if (kind === 'fever' && this.feverOn) kind = 'yen';
    const ev = { type: 'goldenClaim', kind, yen: 0 };
    this.events.push(ev);
    if (kind === 'yen') {
      const top = this.s.machines.reduce((a, m, i) => (m.unlocked ? i : a), 0);
      ev.yen = Math.round(Math.max(this.incomePerSec(false) * ECON.golden.yenSeconds, this.pullEV(top, false) * 40));
      this.s.yen += ev.yen; this.s.totalYen += ev.yen;
    } else if (kind === 'fever') {
      this.startFever();
    } else {
      // A 10-pull on the focused machine: better odds, and the last capsule is SR or better.
      const i = this.s.focus;
      for (let k = 0; k < ECON.golden.tenPull; k++) {
        if (k === ECON.golden.tenPull - 1) {
          // SR or better: pick among the SR, SSR and UR toys by their weights (UR four times as likely as usual).
          const w = this.weights(i).map((x, slot) => (slot >= 9 && slot < SECRET_SLOT ? x * (slot === 14 ? 4 : 1) : 0));
          let r2 = this.rng.next() * w.reduce((a, b2) => a + b2, 0);
          let slot = 9;
          while (slot < 14 && r2 >= w[slot]) { r2 -= w[slot]; slot += 1; }
          this.pull(i, { force: slot, tag: 'ten' });
        } else this.pull(i, { lucky: 3, tag: 'ten' });
      }
    }
    return ev;
  }

  // ---------- time ----------
  step(dt) {
    const s = this.s;
    s.playTime += dt;
    if (this.cool > 0) this.cool -= dt;
    if (s.fever.left > 0) {
      s.fever.left -= dt;
      if (s.fever.left <= 0) { s.fever.left = 0; this.events.push({ type: 'feverEnd' }); }
    }
    const twin = this.twinChance();
    for (let i = 0; i < SERIES.length; i++) {
      const rate = this.helperRate(i);
      if (!rate) continue;
      this.acc[i] += rate * dt;
      while (this.acc[i] >= 1) {
        this.acc[i] -= 1;
        const two = twin > 0 && this.rng.next() < twin;
        this.events.push({ type: 'crank', machine: i, manual: false, count: two ? 2 : 1 });
        this.pull(i);
        if (two) this.pull(i);
        this.addFever(ECON.fever.perHelperPull * (two ? 2 : 1));
      }
    }
    const g = s.golden;
    if (g.left > 0) {
      g.left -= dt;
      if (g.left <= 0) { g.left = 0; g.wait = this.goldenWait(); this.events.push({ type: 'goldenGone' }); }
    } else {
      g.wait -= dt;
      if (g.wait <= 0) { g.left = ECON.golden.life; this.events.push({ type: 'golden', life: g.left }); }
    }
  }

  // Keeps the STATS page's records (state.records) after a pull.
  // Luck counts for SSR, UR and SECRET toys that dropped by chance (no secret meter, no golden capsule): the first copy of
  // an SSR or UR against the capsules its machine had opened, every SECRET against the capsules since the last one.
  record(i, k, toy, { yen, holo, isNew, waited, plain }) {
    const R = this.s.records;
    if (!R.big || yen > R.big.yen) R.big = { toy: toy.id, yen, holo };
    if (!plain || !LUCKY[toy.rarity]) return;
    const secret = toy.rarity === 'SECRET';
    if (!secret && !isNew) return;
    const odds = 1 / this.chances(i)[k];
    const wait = secret ? waited : this.s.machines[i].pulls;
    const x = odds / wait;
    if (!R.lucky || x > R.lucky.x) { R.lucky = { toy: toy.id, wait, odds, x }; this.events.push({ type: 'lucky', toy: toy.id, wait, odds, x }); }
  }
  // What the STATS page shows that is not a plain counter:
  // { byRarity: { N: copies pulled, ... }, favorite: { toy, n } | null, machines: [{ pulls, yen, perSec }], best: machine index or -1 }
  report() {
    const s = this.s; const byRarity = {}; let favorite = null;
    for (const r of RARITY_ORDER) byRarity[r] = 0;
    for (const t of TOYS) {
      const n = s.toys[t.id]?.n || 0;
      byRarity[t.rarity] += n;
      if (n > 0 && (!favorite || n > favorite.n)) favorite = { toy: t.id, n };
    }
    const machines = s.machines.map((m, i) => ({ pulls: m.pulls, yen: m.yen, perSec: m.unlocked && m.helper ? this.autoRate(i) * this.pullEV(i, false) : 0 }));
    let best = -1;
    machines.forEach((m, i) => { if (m.yen > 0 && (best < 0 || m.yen > machines[best].yen)) best = i; });
    return { byRarity, favorite, machines, best };
  }

  // Skip ahead without animating: the lucky cats keep cranking (used for offline time and hidden tabs).
  // Returns what happened: { seconds, yen, pulls, newToys: [ids], secrets }.
  fastForward(seconds, { cap = Infinity, countPlay = true } = {}) {
    const s = this.s;
    const t = Math.max(0, Math.min(seconds, cap));
    const out = { seconds: t, yen: 0, pulls: 0, newToys: [], secrets: 0 };
    if (countPlay) s.playTime += t;
    if (s.fever.left > 0) s.fever.left = Math.max(0, s.fever.left - t);
    const roundR = (x) => Math.floor(x) + (this.rng.next() < x % 1 ? 1 : 0);
    for (let i = 0; i < SERIES.length; i++) {
      const n = roundR(this.autoRate(i) * t);
      if (!n) continue;
      const m = s.machines[i];
      const w = this.weights(i);
      const sum = w.reduce((a, b) => a + b, 0);
      const mult = this.machineMult(i) * this.globalMult(false);
      let paid = 0;
      SERIES[i].toys.forEach((toy, k) => {
        let c = roundR(n * (w[k] / sum));
        if (k === SECRET_SLOT) {
          c = Math.max(c, Math.floor((m.since + n) / this.pityAt(i)));
          m.since = c ? (m.since + n) % this.pityAt(i) : m.since + n;
          s.stats.secrets += c; out.secrets += c;
        }
        if (!c) return;
        const rec = s.toys[toy.id] || (s.toys[toy.id] = { n: 0, holo: 0 });
        if (rec.n === 0) out.newToys.push(toy.id);
        const st = Math.max(1, starsFor(rec.n));
        const h = roundR(c * this.holoChance());
        rec.n += c; rec.holo += h; s.stats.holos += h;
        paid += RARITY[toy.rarity].value * ECON.starValue[st - 1] * mult * (c + h * (ECON.holoValue - 1));
        out.pulls += c;
      });
      m.pulls += n; m.yen += Math.round(paid); out.yen += paid;
    }
    out.yen = Math.round(out.yen);
    s.yen += out.yen; s.totalYen += out.yen; s.pulls += out.pulls;
    this.recount();
    this.checkWin();
    return out;
  }

  // ---------- saving ----------
  // The save is the plain state plus the wall-clock time it was written.
  serialize(now = Date.now()) { return JSON.stringify({ v: SAVE_VERSION, at: now, s: this.s }); }

  // Rebuilds a game from serialize() text. Unknown or broken text returns null.
  // Missing fields (older saves) fall back to a new game's values.
  static load(text, seed = 1) {
    let data;
    try { data = JSON.parse(text); } catch { return null; }
    if (!data || typeof data !== 'object' || !data.s || typeof data.s !== 'object') return null;
    const base = newState(); const src = data.s;
    const num = (x, d) => (Number.isFinite(x) && x >= 0 ? x : d);
    const st = base;
    for (const k of ['yen', 'totalYen', 'pulls', 'playTime', 'wonAt', 'completeAt']) st[k] = num(src[k], base[k]);
    st.won = !!src.won; st.complete = !!src.complete;
    st.name = typeof src.name === 'string' ? src.name.slice(0, 12) : '';
    (src.machines || []).slice(0, SERIES.length).forEach((m, i) => {
      if (!m) return;
      const b = st.machines[i];
      b.unlocked = i === 0 || !!m.unlocked;
      b.helper = Math.min(ECON.helper.max, Math.floor(num(m.helper, 0)));
      b.value = Math.floor(num(m.value, 0));
      b.luck = Math.min(ECON.luck.max, Math.floor(num(m.luck, 0)));
      b.pulls = num(m.pulls, 0); b.since = num(m.since, 0); b.yen = num(m.yen, 0);
    });
    for (const t of TOYS) {
      const r = src.toys?.[t.id];
      if (r && num(r.n, 0) > 0) st.toys[t.id] = { n: Math.floor(num(r.n, 0)), holo: Math.floor(num(r.holo, 0)) };
    }
    for (const u of SHOP) st.shop[u.id] = Math.min(u.max, Math.floor(num(src.shop?.[u.id], 0)));
    st.fever.gauge = Math.min(100, num(src.fever?.gauge, 0));
    st.fever.left = Math.min(60, num(src.fever?.left, 0));
    st.golden.wait = num(src.golden?.wait, base.golden.wait);
    st.golden.left = Math.min(ECON.golden.life, num(src.golden?.left, 0));
    for (const k of Object.keys(base.stats)) st.stats[k] = num(src.stats?.[k], 0);
    if (src.stats?.manual === undefined) st.stats.manual = Math.min(st.pulls, st.stats.cranks); // saves from before the STATS page: at least one capsule a crank
    const big = src.records?.big; const lucky = src.records?.lucky;
    if (big && TOY[big.toy] && num(big.yen, 0) > 0) st.records.big = { toy: big.toy, yen: big.yen, holo: !!big.holo };
    if (lucky && TOY[lucky.toy] && num(lucky.wait, 0) >= 1 && num(lucky.odds, 0) > 0) st.records.lucky = { toy: lucky.toy, wait: lucky.wait, odds: lucky.odds, x: lucky.odds / lucky.wait };
    st.focus = st.machines[src.focus]?.unlocked ? src.focus : 0;
    const game = new Game(seed, st);
    game.savedAt = num(data.at, 0);
    return game;
  }
}
