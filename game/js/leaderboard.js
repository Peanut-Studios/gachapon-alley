// Leaderboard client. Talks to the score server in server/ (see docs/ARCHITECTURE.md, "Leaderboard").
// The board is off while LEADERBOARD_URL in data.js is empty. `?board=mock` shows a fake board for testing the page.
import { LEADERBOARD_URL, GAME_ID } from './data.js';

const ID_KEY = 'gachapon-alley.player';
const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const MOCK = params.get('board') === 'mock';

// A random id for this browser: one row per player on the board.
// One random id per browser. Where storage is blocked the id lasts for this visit only.
let memoryId = '';
const randomId = () => Array.from({ length: 12 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('');
function playerId() {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch { memoryId = memoryId || randomId(); return memoryId; }
}

// What gets sent: the collector score and a few numbers shown next to it.
export function entryFor(game) {
  return {
    name: (game.s.name || '').trim().slice(0, 12),
    score: game.score(),
    toys: game.owned,
    secrets: game.secrets,
    holos: game.holos,
    time: Math.round(game.s.won ? game.s.wonAt : game.s.playTime),
    won: !!game.s.won,
  };
}

const mockRows = [
  ['NEKO', 14820, 128, 8], ['AKI', 12990, 127, 7], ['MOCHI', 11210, 125, 5], ['ZZZ', 9806, 122, 2], ['UFO', 9120, 121, 1],
  ['TANUKI', 8640, 120, 0], ['RAMUNE', 7015, 117, 0], ['AAA', 5120, 96, 0], ['KAPPA', 2210, 61, 0], ['DANGO', 480, 22, 0],
].map(([name, score, toys, secrets]) => ({ name, score, toys, secrets, time: 3600 + score }));

async function call(path, body) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(`${LEADERBOARD_URL}${path}`, body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal }
      : { signal: ctl.signal });
    if (!res.ok) throw new Error(`score server answered ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

export const leaderboard = {
  enabled: MOCK || !!LEADERBOARD_URL,
  mock: MOCK,

  // -> { entries: [{ name, score, toys, secrets, time }], total }. Throws when the server cannot be reached.
  async top(limit = 50) {
    if (MOCK) return { entries: mockRows.slice(0, limit), total: mockRows.length };
    return call(`/top?game=${GAME_ID}&limit=${limit}`);
  },

  // Sends the player's score (needs a name). -> { rank, best } or throws.
  async submit(game) {
    const e = entryFor(game);
    if (!e.name) throw new Error('name needed');
    if (MOCK) {
      const mine = mockRows.find((r) => r.you);
      if (mine) Object.assign(mine, e); else mockRows.push({ ...e, you: true });
      mockRows.sort((a, b) => b.score - a.score);
      return { rank: mockRows.findIndex((r) => r.you) + 1, best: e.score };
    }
    return call('/submit', { game: GAME_ID, id: playerId(), ...e });
  },
};
