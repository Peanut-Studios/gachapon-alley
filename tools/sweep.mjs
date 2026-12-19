// Sweeps the value ratio between machines and prints when the bot opens each one.
// Usage: node tools/sweep.mjs <ratio...>
import { ECON, fmtTime } from '../game/js/data.js';
import { Game } from '../game/js/logic.js';
import { Bot, applyAction } from '../game/js/bot.js';
const base = [...ECON.machineValue];
for (const arg of process.argv.slice(2)) {
  const rho = Number(arg);
  ECON.machineValue = base.map((_, i) => rho ** i);
  const rows = [];
  for (const seed of [11, 22, 33]) {
    const g = new Game(seed); const bot = new Bot(); const open = [0];
    while (!g.s.won && g.s.playTime < 3 * 3600) {
      g.step(0.1);
      for (const a of bot.decide(g)) applyAction(g, a);
      for (const e of g.events) if (e.type === 'unlock') open[e.machine] = g.s.playTime;
      g.events.length = 0;
    }
    rows.push(`${open.map((t) => fmtTime(t).padStart(7)).join(' ')}  win ${fmtTime(g.s.wonAt)} sec ${g.secrets}`);
  }
  console.log(`ratio ${rho}\n  ${rows.join('\n  ')}`);
}
