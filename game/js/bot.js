// The playtest bot. It plays the real rules: it cranks the focused machine, grabs golden capsules
// and spends yen on whatever pays back fastest. tests/playtest.mjs calls the rules directly with
// its actions; tests/smoke.mjs turns the same actions into clicks on the real page.
//
// decide(game) returns a list of actions:
//   { type: 'crank' } | { type: 'golden' } | { type: 'focus', machine }
//   { type: 'machine', machine } | { type: 'upgrade', machine, track } | { type: 'shop', id }
import { SERIES, SHOP, ECON } from './data.js';

export class Bot {
  // activity: share of the time the bot holds the crank (1 = always, 0 = pure idle player).
  // pace: seconds between purchases (a person does not buy 20 things a second).
  constructor({ activity = 1, shop = true, pace = 1 } = {}) { this.activity = activity; this.shop = shop; this.pace = pace; this.nextBuy = 0; }

  // Yen per second the bot expects right now: lucky cats plus its own cranking.
  income(g) {
    const manual = (g.manualCapsules() / ECON.crankCooldown) * this.activity;
    return g.incomePerSec(false) + manual * g.pullEV(this.bestFocus(g), false);
  }
  bestFocus(g) {
    let best = 0; let ev = -1;
    for (let i = 0; i < SERIES.length; i++) {
      if (!g.s.machines[i].unlocked) continue;
      const e = g.pullEV(i, false);
      if (e > ev) { ev = e; best = i; }
    }
    return best;
  }

  // Every purchase the bot could make, with its price and how much income it adds.
  options(g) {
    const s = g.s; const base = this.income(g); const out = [];
    const tryIt = (act, cost, apply, undo) => {
      apply();
      const gain = this.income(g) - base;
      undo();
      out.push({ act, cost, gain, ratio: gain / cost });
    };
    for (let i = 0; i < SERIES.length; i++) {
      const m = s.machines[i];
      if (!m.unlocked) continue;
      for (const track of ['helper', 'value', 'luck']) {
        if (m[track] >= g.trackMax(track)) continue;
        tryIt({ type: 'upgrade', machine: i, track }, g.costAt(i, track, m[track]), () => { m[track] += 1; }, () => { m[track] -= 1; });
      }
    }
    const next = g.nextMachine();
    if (next >= 0) {
      const m = s.machines[next];
      tryIt({ type: 'machine', machine: next }, g.machineCost(next), () => { m.unlocked = true; m.helper += 1; }, () => { m.unlocked = false; m.helper -= 1; });
    }
    if (this.shop) {
      for (const u of SHOP) {
        if (g.shopMaxed(u.id)) continue;
        const cost = g.shopCost(u.id);
        if (['sign', 'grip', 'holo', 'twin'].includes(u.id)) tryIt({ type: 'shop', id: u.id }, cost, () => { s.shop[u.id] += 1; }, () => { s.shop[u.id] -= 1; });
        else out.push({ act: { type: 'shop', id: u.id }, cost, gain: 0, ratio: s.yen > cost * 12 ? Infinity : 0 }); // comfort upgrades: buy when cheap
      }
    }
    return out;
  }

  decide(g) {
    const acts = [];
    const s = g.s;
    if (s.golden.left > 0) acts.push({ type: 'golden' });
    const focus = this.bestFocus(g);
    if (focus !== s.focus) acts.push({ type: 'focus', machine: focus });
    if (this.activity > 0 && g.cool <= 0 && (this.activity >= 1 || g.rng.next() < this.activity)) acts.push({ type: 'crank' });
    // Shopping: buy the best payback it can afford; save up when something much better is close.
    if (s.playTime >= this.nextBuy) {
      const opts = this.options(g).filter((o) => o.ratio > 0).sort((a, b) => b.ratio - a.ratio);
      if (opts.length) {
        const best = opts[0];
        const pick = opts.find((o) => o.cost <= s.yen && o.ratio >= best.ratio * 0.35);
        if (pick) { acts.push(pick.act); this.nextBuy = s.playTime + this.pace; } else this.nextBuy = s.playTime + 0.25;
      }
    }
    return acts;
  }
}

// Applies a bot action to the rules. Returns true when it did something.
export function applyAction(g, a) {
  if (a.type === 'crank') return g.crank();
  if (a.type === 'golden') return !!g.claimGolden();
  if (a.type === 'focus') return g.setFocus(a.machine);
  if (a.type === 'machine') return g.buyMachine(a.machine);
  if (a.type === 'upgrade') return g.buyUpgrade(a.machine, a.track, 1) > 0;
  if (a.type === 'shop') return g.buyShop(a.id);
  return false;
}
