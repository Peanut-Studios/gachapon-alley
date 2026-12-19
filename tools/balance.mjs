// Balance report: the bot plays whole games and prints when each machine opens and each series completes.
// Usage: node tools/balance.mjs [activity=1] [seed=1] [hours=6]
import { SERIES, fmt, fmtTime } from '../game/js/data.js';
import { Game } from '../game/js/logic.js';
import { Bot, applyAction } from '../game/js/bot.js';

const activity = Number(process.argv[2] ?? 1); const seed = Number(process.argv[3] ?? 1); const hours = Number(process.argv[4] ?? 6);
const g = new Game(seed); const bot = new Bot({ activity });
const STEP = 1 / 20;
const log = []; const unlockedAt = []; const setAt = []; const secretAt = [];
let nextReport = 60;
while (!g.s.won && g.s.playTime < hours * 3600) {
  g.step(STEP);
  for (const a of bot.decide(g)) applyAction(g, a);
  for (const e of g.events) {
    if (e.type === 'unlock') unlockedAt[e.machine] = g.s.playTime;
    if (e.type === 'set') setAt[e.machine] = g.s.playTime;
    if (e.type === 'pull' && e.rarity === 'UR' && e.isNew) secretAt[e.machine] = g.s.playTime;
  }
  g.events.length = 0;
  if (g.s.playTime >= nextReport) {
    nextReport += g.s.playTime < 600 ? 60 : 180;
    log.push(`${fmtTime(g.s.playTime).padStart(8)}  yen ${fmt(g.s.yen).padStart(8)}  /s ${fmt(g.incomePerSec(false)).padStart(8)}  bot/s ${fmt(bot.income(g)).padStart(8)}  toys ${g.owned} sec ${g.secrets}  x${g.collectionMult().toFixed(1)}  ` +
      g.s.machines.map((m, i) => (m.unlocked ? `${m.helper}/${m.value}/${m.luck}:${Math.round(100 * g.autoRate(i) * g.pullEV(i, false) / (g.incomePerSec(false) || 1))}%` : '-')).join(' ') + `  shop ${Object.values(g.s.shop).join('')}`);
  }
}
console.log(log.join('\n'));
SERIES.forEach((s, i) => console.log(`${s.name.padEnd(16)} open ${fmtTime(unlockedAt[i] ?? (i ? NaN : 0)).padStart(8)}  UR ${fmtTime(secretAt[i] ?? NaN).padStart(8)}  set ${fmtTime(setAt[i] ?? NaN).padStart(8)}  pulls ${fmt(g.s.machines[i].pulls)}`));
console.log(`won=${g.s.won} at ${fmtTime(g.s.wonAt)}  pulls ${fmt(g.s.pulls)} cranks ${g.s.stats.cranks} fevers ${g.s.stats.fevers} goldens ${g.s.stats.goldens} holos ${g.holos}`);
