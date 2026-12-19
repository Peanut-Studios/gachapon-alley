// Leaderboard server test. Run: node tests/leaderboard.mjs
// Runs the Worker's request logic (server/worker.js handle()) in Node against a real SQLite engine
// (node:sqlite, loaded with server/schema.sql), behind a thin adapter with the D1 methods the Worker uses.
// Exit code 0 = pass, 1 = fail. Never delete a check to make it pass.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import worker, { handle, validate, CONFIG, GAMES, SQL } from '../server/worker.js';
import { TOYS, RARITY, ECON, GAME_ID, TOTAL_TOYS, REGULAR_TOYS } from '../game/js/data.js';
import { Game } from '../game/js/logic.js';

// ---------- a real SQLite ----------
// node:sqlite is in Node 22.5+. Node 22.5 to 22.12 want --experimental-sqlite (then this file starts itself
// again with the flag), and every Node 22 prints an ExperimentalWarning for it (silenced here, only that one).
const emitWarning = process.emitWarning;
process.emitWarning = (warning, ...rest) => {
  if (/SQLite is an experimental feature/i.test(String(warning?.message ?? warning))) return;
  emitWarning.call(process, warning, ...rest);
};
let DatabaseSync;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch (err) {
  if (process.env.LEADERBOARD_TEST_RESPAWNED) {
    console.log(`FAIL node:sqlite is not available in Node ${process.version} (needs Node 22.5 or newer): ${err.message}`);
    process.exit(1);
  }
  const again = spawnSync(process.execPath, ['--experimental-sqlite', fileURLToPath(import.meta.url)],
    { stdio: 'inherit', env: { ...process.env, LEADERBOARD_TEST_RESPAWNED: '1' } });
  process.exit(again.status ?? 1);
}

const SCHEMA = readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8');

const failures = [];
function check(ok, what) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The part of the D1 API the Worker uses, on top of node:sqlite, with D1's strictness: only ?NNN parameters,
// exactly as many values as the statement has parameters, no undefined, booleans stored as 0 / 1, batch() is
// one transaction. Every call waits a moment first, like a real database, so that requests can interleave;
// a test can set `gate` (a function that returns a promise) to decide how long. `log` gets the text of every
// statement that runs.
function makeD1(sqlite, log) {
  const pause = () => (d1.gate ? d1.gate() : new Promise((resolve) => setImmediate(resolve)));
  const exec = (sql, args) => {
    log.push(sql);
    const wanted = Math.max(0, ...[...sql.matchAll(/\?(\d+)/g)].map((m) => Number(m[1])));
    if (/\?(?!\d)/.test(sql)) throw new Error('test adapter: use numbered parameters (?1, ?2, ...)');
    if (args.length !== wanted) throw new Error(`D1_ERROR: wrong number of parameter bindings (${args.length} for ${wanted})`);
    const results = sqlite.prepare(sql).all(...args).map((row) => ({ ...row }));
    return { success: true, meta: {}, results };
  };
  const statement = (sql, args = []) => ({
    bind(...values) {
      for (const v of values) {
        if (v !== null && !['string', 'number', 'boolean'].includes(typeof v)) throw new TypeError(`D1_TYPE_ERROR: type '${typeof v}' not supported`);
      }
      return statement(sql, values.map((v) => (typeof v === 'boolean' ? Number(v) : v)));
    },
    async all() { await pause(); return exec(sql, args); },
    async run() { await pause(); return exec(sql, args); },
    async first(column) {
      await pause();
      const row = exec(sql, args).results[0];
      if (!row) return null;
      if (column === undefined) return row;
      if (!(column in row)) throw new Error(`D1_ERROR: no column ${column}`);
      return row[column];
    },
    now: () => exec(sql, args),
  });
  const d1 = {
    gate: null,
    prepare: (sql) => statement(sql),
    async batch(statements) {
      await pause();
      sqlite.exec('BEGIN');
      try {
        const out = statements.map((s) => s.now());
        sqlite.exec('COMMIT');
        return out;
      } catch (err) { sqlite.exec('ROLLBACK'); throw err; }
    },
  };
  return d1;
}

// A gate that holds the first database call of `n` requests until all of them have arrived, so that every
// one of them reads the database before any of them writes: the worst moment for a race.
function together(n) {
  let waiting = [];
  let open = false;
  return () => new Promise((resolve) => {
    if (open) { resolve(); return; }
    waiting.push(resolve);
    if (waiting.length === n) { open = true; for (const go of waiting) go(); waiting = []; }
  });
}

// ---------- helpers ----------
const BASE = 'https://board.test';
const ITCH = 'https://html-classic.itch.zone';
const START = 1_800_000_000_000;
let sqlite; let db; let sqlLog; let clock; let config;

function fresh(overrides = {}) {
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec(SCHEMA);
  sqlLog = [];
  db = makeD1(sqlite, sqlLog);
  clock = START;
  config = { ...CONFIG, ...overrides };
}
const rows = (sql, ...args) => sqlite.prepare(sql).all(...args).map((r) => ({ ...r }));

async function call(path, { method = 'GET', body, origin = ITCH, ip = '203.0.113.7', headers = {} } = {}) {
  const h = { ...headers };
  if (origin) h.origin = origin;
  if (ip) h['cf-connecting-ip'] = ip;
  if (body !== undefined && !h['content-type']) h['content-type'] = 'application/json';
  const res = await handle(new Request(BASE + path, { method, headers: h, body }), db, config, clock);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, headers: res.headers, text, data };
}

const GOOD = { game: 'gachapon-alley', id: 'player-0001', name: 'NEKO', score: 100, toys: 20, secrets: 0, holos: 0, time: 600, won: false };
let ipCount = 0;
// A submit of GOOD with some fields changed (undefined removes a field). Each call comes from a new IP
// address unless opts.ip says otherwise, so only the tests about the IP limit meet it.
function submit(over = {}, opts = {}) {
  const body = { ...GOOD, ...over };
  for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
  ipCount += 1;
  return call('/submit', { method: 'POST', body: JSON.stringify(body), ip: `198.51.${ipCount >> 8}.${ipCount & 255}`, ...opts });
}
const top = async (query = 'game=gachapon-alley') => (await call(`/top?${query}`)).data;
const names = async () => (await top()).entries.map((e) => e.name);
const later = (ms) => { clock += ms; };

// ---------- the checks ----------

async function checkStatus() {
  fresh();
  const r = await call('/');
  check(r.status === 200 && r.data.ok === true && same(r.data.games, Object.keys(GAMES)) && r.data.games.includes(GAME_ID), 'GET / answers { ok: true, games } with the game\'s id in it');
  check(r.headers.get('content-type').startsWith('application/json'), 'answers are JSON');
  const nf = await call('/nope');
  check(nf.status === 404 && typeof nf.data.error === 'string', 'an unknown path is a 404 in JSON');
  const m1 = await call('/submit');
  const m2 = await call('/top?game=gachapon-alley', { method: 'POST', body: '{}' });
  const m3 = await call('/', { method: 'DELETE' });
  check(m1.status === 405 && m2.status === 405 && m3.status === 405 && m1.data.error, 'a wrong method is a 405 in JSON');
  check(sqlLog.length === 0, 'none of these touch the database');
}

// One server, many boards: a second game is one more entry in GAMES (README.md, "Add a second game").
async function checkSecondGame() {
  fresh({ games: { ...GAMES, 'other-game': { maxScore: 1000, fields: { time: 3600 } } } });
  check(same((await call('/')).data.games, ['gachapon-alley', 'other-game']), 'a second game in GAMES is listed by GET /');
  const a = await submit({ game: 'other-game', id: 'shared-id-01', name: 'SOLO', score: 1000, toys: undefined, secrets: undefined, holos: undefined, time: 59, won: undefined });
  const b = await submit({ id: 'shared-id-01', name: 'NEKO', score: 100 });
  check(a.status === 200 && b.status === 200 && same(a.data, { rank: 1, best: 1000 }) && same(b.data, { rank: 1, best: 100 }), 'the same player id has one row on each board, and the 10 seconds are per board');
  check(same((await top('game=other-game')), { entries: [{ name: 'SOLO', score: 1000, toys: 0, secrets: 0, time: 59 }], total: 1 }) && same(await names(), ['NEKO']), 'each board shows its own rows (stats a game does not send are 0)');
  const over = await submit({ game: 'other-game', id: 'second-id-01', score: 1001, time: 1 });
  const slow = await submit({ game: 'other-game', id: 'second-id-01', score: 10, time: 3601 });
  const none = await submit({ game: 'other-game', id: 'second-id-01', score: 10, time: undefined });
  check(over.status === 400 && slow.status === 400 && none.status === 400, 'each game has its own highest score and its own stat limits');
  check((await submit({ game: 'other-game', id: 'second-id-01', score: 999, time: 1, toys: 'junk', holos: -4 })).status === 200 && rows("SELECT toys, holos FROM scores WHERE id = 'second-id-01'")[0].toys === 0, 'stats a game does not list are not read');
}

// README.md, "Delete a cheater's row": the same two statements.
async function checkCheaterRecipe() {
  fresh();
  await submit({ id: 'honest-0001', name: 'HONEST', score: 100 });
  await submit({ id: 'cheater-001', name: 'CHEAT', score: 3300 });
  await submit({ game: 'gachapon-alley', id: 'honest-0002', name: 'ALSO', score: 90 });
  const look = rows("SELECT id, name, score, toys, secrets, holos, time, won, datetime(updated_at / 1000, 'unixepoch') AS at FROM scores WHERE game = 'gachapon-alley' ORDER BY score DESC LIMIT 20");
  check(look[0].id === 'cheater-001' && look[0].at === '2027-01-15 08:00:00', 'the README\'s query lists the top rows with their ids and dates');
  sqlite.exec("DELETE FROM scores WHERE game = 'gachapon-alley' AND id = 'cheater-001'; UPDATE boards SET players = (SELECT COUNT(*) FROM scores WHERE game = 'gachapon-alley') WHERE game = 'gachapon-alley';");
  const t = await top();
  check(same(t.entries.map((e) => e.name), ['HONEST', 'ALSO']) && t.total === 2, 'the README\'s two statements delete a row and keep total right');
  later(60_000);
  check(same((await submit({ id: 'honest-0002', name: 'ALSO', score: 95 })).data, { rank: 2, best: 95 }), 'and the ranks close up');
}

async function checkEmptyAndFirst() {
  fresh();
  const empty = await call('/top?game=gachapon-alley');
  check(empty.status === 200 && same(empty.data, { entries: [], total: 0 }), 'an empty board is { entries: [], total: 0 }');
  check(empty.headers.get('cache-control') === 'public, max-age=15', '/top sends cache-control: public, max-age=15');

  const r = await submit({ name: 'NEKO', score: 120, toys: 20, secrets: 0, holos: 3, time: 601, won: false });
  check(r.status === 200 && same(r.data, { rank: 1, best: 120 }), 'the first submit answers { rank: 1, best }');
  check(r.headers.get('cache-control') === 'no-store', 'a submit answer is not cached');
  const t = await top();
  check(same(t, { entries: [{ name: 'NEKO', score: 120, toys: 20, secrets: 0, time: 601 }], total: 1 }), 'then /top shows it: exactly name, score, toys, secrets, time (no id)');
  const [row] = rows('SELECT * FROM scores');
  check(row.game === 'gachapon-alley' && row.id === 'player-0001' && row.holos === 3 && row.won === 0 && row.created_at === START && row.updated_at === START && row.seen_at === START,
    'the row keeps game, id, holos, won and the times');
  check(['score', 'toys', 'secrets', 'holos', 'time', 'won', 'created_at', 'updated_at', 'seen_at'].every((c) => rows(`SELECT typeof(${c}) AS t FROM scores`)[0].t === 'integer'), 'numbers are stored as integers');
}

async function checkOrderAndTies() {
  fresh();
  const a = await submit({ id: 'aaaaaaaa', name: 'A', score: 500 }); later(1000);
  const b = await submit({ id: 'bbbbbbbb', name: 'B', score: 700 }); later(1000);
  const c = await submit({ id: 'cccccccc', name: 'C', score: 500 }); later(1000);
  const d = await submit({ id: 'dddddddd', name: 'D', score: 700 }); later(1000);
  check(same([a.data, b.data, c.data, d.data], [{ rank: 1, best: 500 }, { rank: 1, best: 700 }, { rank: 3, best: 500 }, { rank: 2, best: 700 }]),
    'each submit answers the rank at that moment (a tie ranks behind the earlier score)');
  check(same(await names(), ['B', 'D', 'A', 'C']) && (await top()).total === 4, 'the board is ordered by score, highest first, then the earlier score first');
  // Two scores in the same millisecond: still one fixed order, and ranks 1 and 2 (not 1 and 1).
  fresh();
  await submit({ id: 'zzzzzzzz', name: 'Z', score: 50 });
  await submit({ id: 'yyyyyyyy', name: 'Y', score: 50 });
  check(same(await names(), ['Y', 'Z']), 'a tie in the same millisecond has a fixed order (by id)');
  later(60_000);
  const again = [await submit({ id: 'zzzzzzzz', name: 'Z', score: 50 }), await submit({ id: 'yyyyyyyy', name: 'Y', score: 50 })];
  check(same(await names(), ['Y', 'Z']) && again[0].data.rank === 2 && again[1].data.rank === 1, 'and the ranks match the rows of /top (1 and 2, never both 1)');
}

async function checkBestScoreWins() {
  fresh();
  await submit({ id: 'aaaaaaaa', name: 'AKI', score: 300, toys: 30, time: 100 }); later(1000);
  await submit({ id: 'bbbbbbbb', name: 'RIVAL', score: 300, toys: 31, time: 100 }); later(60_000);
  const lower = await submit({ id: 'aaaaaaaa', name: 'AKI2', score: 200, toys: 25, time: 900, won: true });
  let [row] = rows("SELECT * FROM scores WHERE id = 'aaaaaaaa'");
  check(same(lower.data, { rank: 1, best: 300 }), 'a lower score answers the best score and its rank');
  check(row.score === 300 && row.toys === 30 && row.time === 100 && row.won === 0 && row.updated_at === START, 'a lower score keeps the best score with its stats');
  check(row.name === 'AKI2' && row.seen_at === clock, 'but it does rename the player');
  later(60_000);
  const equal = await submit({ id: 'aaaaaaaa', name: 'AKI3', score: 300, toys: 40 });
  [row] = rows("SELECT * FROM scores WHERE id = 'aaaaaaaa'");
  check(equal.data.rank === 1 && row.updated_at === START && row.toys === 30 && same(await names(), ['AKI3', 'RIVAL']), 'the same score again keeps its place in a tie');
  later(60_000);
  const higher = await submit({ id: 'bbbbbbbb', name: 'RIVAL', score: 450, toys: 44, secrets: 1, holos: 2, time: 777, won: true });
  [row] = rows("SELECT * FROM scores WHERE id = 'bbbbbbbb'");
  check(same(higher.data, { rank: 1, best: 450 }) && row.score === 450 && row.toys === 44 && row.secrets === 1 && row.holos === 2 && row.time === 777 && row.won === 1 && row.updated_at === clock && row.created_at === START + 1000,
    'a higher score replaces the score and its stats');
  check(rows('SELECT COUNT(*) AS n FROM scores')[0].n === 2 && (await top()).total === 2, 'still one row per player, and total counts players');
  check(same((await top()).entries[0], { name: 'RIVAL', score: 450, toys: 44, secrets: 1, time: 777 }), '/top shows the new best');
}

async function checkRanks() {
  fresh();
  const scores = [40, 90, 10, 70, 90, 30, 60, 100, 20, 50];
  for (let i = 0; i < scores.length; i++) { await submit({ id: `player-${i}000`, name: `P${i}`, score: scores[i] }); later(1000); }
  later(60_000);
  const board = (await top()).entries.map((e) => e.name);
  check(same(board, ['P7', 'P1', 'P4', 'P3', 'P6', 'P9', 'P0', 'P5', 'P8', 'P2']), 'ten players are ordered right');
  let ok = true;
  for (let i = 0; i < scores.length; i++) {
    const r = await submit({ id: `player-${i}000`, name: `P${i}`, score: 0 });
    if (r.status !== 200 || r.data.rank !== board.indexOf(`P${i}`) + 1 || r.data.best !== scores[i]) ok = false;
  }
  check(ok, 'everybody\'s rank is their row in /top, and best is their best score');
  later(60_000);
  const up = await submit({ id: 'player-2000', name: 'P2', score: 95 });
  check(same(up.data, { rank: 2, best: 95 }) && same((await names()).slice(0, 3), ['P7', 'P2', 'P1']), 'a player who improves moves up, past the scores below theirs');
  const other = await submit({ id: 'player-1000', name: 'P1', score: 0 });
  check(other.data.rank === 3, 'and the players behind move down');
  // The rank walk is capped: far down the board the rank is reported as rankScanMax + 1.
  fresh({ rankScanMax: 3 });
  for (let i = 0; i < 6; i++) await submit({ id: `player-${i}000`, name: `P${i}`, score: 100 - i });
  later(60_000);
  const ranks = [];
  for (let i = 0; i < 6; i++) ranks.push((await submit({ id: `player-${i}000`, name: `P${i}`, score: 0 })).data.rank);
  check(same(ranks, [1, 2, 3, 4, 4, 4]), 'the rank walk stops at rankScanMax rows (rank is then rankScanMax + 1)');
}

async function checkValidation() {
  fresh();
  const raw = (body, headers) => call('/submit', { method: 'POST', body, headers });
  const bad = async (what, promise, status = 400) => {
    const r = await promise;
    check(r.status === status && typeof r.data?.error === 'string' && r.headers.get('access-control-allow-origin') === ITCH, `refused (${status}): ${what}`);
  };
  // the body
  await bad('a body that is not JSON', raw('score=1'));
  await bad('an empty body', raw(''));
  await bad('half a JSON object', raw('{"game":"gachapon-alley"'));
  await bad('a JSON array', raw(JSON.stringify([GOOD])));
  await bad('JSON null', raw('null'));
  await bad('a JSON number', raw('42'));
  await bad('a JSON string', raw('"hello"'));
  // game
  await bad('no game', submit({ game: undefined }));
  await bad('game is a number', submit({ game: 7 }));
  await bad('an unknown game', submit({ game: 'no-such-game' }), 404);
  await bad('the game "__proto__"', submit({ game: '__proto__' }), 404);
  await bad('the game "constructor"', submit({ game: 'constructor' }), 404);
  await bad('the game "toString"', submit({ game: 'toString' }), 404);
  // id
  await bad('no id', submit({ id: undefined }));
  await bad('id is a number', submit({ id: 12345678 }));
  await bad('id of 7 characters', submit({ id: 'a'.repeat(7) }));
  await bad('id of 65 characters', submit({ id: 'a'.repeat(65) }));
  await bad('id with a space', submit({ id: 'abcd efgh' }));
  await bad('id with a quote', submit({ id: "abcdefgh'" }));
  await bad('id with a dot and a slash', submit({ id: '../../etc/passwd' }));
  await bad('id with a non-ASCII letter', submit({ id: 'abcdefgé' }));
  await bad('id with a line break', submit({ id: 'abcdefgh\n' }));
  await bad('the client\'s storage-less fallback id "anon"', submit({ id: 'anon' }));
  // name
  await bad('no name', submit({ name: undefined }));
  await bad('name is a number', submit({ name: 123 }));
  await bad('name is null', submit({ name: null }));
  await bad('an empty name', submit({ name: '' }));
  await bad('a name of spaces only', submit({ name: '    ' }));
  await bad('a name of 13 characters', submit({ name: 'ABCDEFGHIJKLM' }));
  await bad('a name with <', submit({ name: '<b>hi</b>' }));
  await bad('a name with a quote', submit({ name: "O'NEIL" }));
  await bad('a name with a semicolon', submit({ name: 'a;b' }));
  await bad('a name with a dot', submit({ name: 'a.b' }));
  await bad('a name with an accent', submit({ name: 'naïve' }));
  await bad('a name with kana', submit({ name: 'ネコ' }));
  await bad('a name with an emoji', submit({ name: 'cat😺' }));
  await bad('a name with a tab inside', submit({ name: 'a\tb' }));
  await bad('a name with a line break inside', submit({ name: 'a\nb' }));
  await bad('a name with a zero-width space', submit({ name: 'a\u200bb' }));
  // score
  await bad('no score', submit({ score: undefined }));
  await bad('score as text', submit({ score: '100' }));
  await bad('score null', submit({ score: null }));
  await bad('score true', submit({ score: true }));
  await bad('score 1.5', submit({ score: 1.5 }));
  await bad('score -1', submit({ score: -1 }));
  await bad('score 1e400 (infinity)', raw(JSON.stringify(GOOD).replace('"score":100', '"score":1e400')));
  await bad('score 2^53', submit({ score: 2 ** 53 }));
  await bad('a score list', submit({ score: [100] }));
  await bad('a score one above the highest possible', submit({ score: GAMES[GAME_ID].maxScore + 1, toys: 128, secrets: 8, holos: 128 }));
  // toys, secrets, holos, time
  for (const [field, max] of [['toys', 128], ['secrets', 8], ['holos', 128], ['time', GAMES[GAME_ID].fields.time]]) {
    await bad(`no ${field}`, submit({ [field]: undefined }));
    await bad(`${field} as text`, submit({ [field]: '1' }));
    await bad(`${field} 0.5`, submit({ [field]: 0.5 }));
    await bad(`${field} -1`, submit({ [field]: -1 }));
    await bad(`${field} ${max + 1} (above ${max})`, submit({ [field]: max + 1, toys: field === 'toys' ? max + 1 : 128 }));
  }
  // won
  await bad('won as text', submit({ won: 'yes' }));
  await bad('won 1', submit({ won: 1 }));
  // plausibility
  await bad('more secrets than toys', submit({ toys: 2, secrets: 3 }));
  await bad('more holos than toys', submit({ toys: 2, holos: 3 }));
  await bad('128 toys with only 7 secrets (121 regular toys)', submit({ toys: 128, secrets: 7 }));
  await bad('301 points with one regular toy (a 5-star UR gives 300)', submit({ toys: 1, score: 301 }));
  await bad('601 points with one regular HOLO toy', submit({ toys: 1, holos: 1, score: 601 }));
  await bad('5001 points with one toy, a SECRET and a HOLO, but 0 secrets', submit({ toys: 1, holos: 1, score: 5001 }));
  await bad('2501 points with one SECRET, no HOLO', submit({ toys: 1, secrets: 1, score: 2501 }));
  await bad('a score for 0 toys', submit({ toys: 0, score: 1 }));
  await bad('the highest possible score with 127 toys', submit({ toys: 127, secrets: 8, holos: 127, score: GAMES[GAME_ID].maxScore }));
  check(rows('SELECT COUNT(*) AS n FROM scores')[0].n === 0 && rows('SELECT COUNT(*) AS n FROM rate_limits')[0].n === 0 && sqlLog.length === 0,
    'a refused submit never reaches the database');

  // ... and what is fine
  let n = 0;
  const fine = async (what, over, stored) => {
    const id = `ok-player-${n += 1}`;
    const r = await submit({ id, ...over });
    const row = rows('SELECT * FROM scores WHERE id = ?', id)[0];
    check(r.status === 200 && row && Object.entries(stored).every(([k, v]) => row[k] === v), `accepted: ${what}`);
  };
  await fine('a name of 12 characters', { name: 'ABCDEFGHIJKL' }, { name: 'ABCDEFGHIJKL' });
  await fine('a name with spaces around it (stored trimmed)', { name: '  NEKO 9  ' }, { name: 'NEKO 9' });
  await fine('12 characters with spaces around them', { name: ' ABCDEFGHIJKL ' }, { name: 'ABCDEFGHIJKL' });
  await fine('letters, digits, space, dash and underscore', { name: 'a_B-c 09' }, { name: 'a_B-c 09' });
  check((await submit({ id: 'abcdefgh' })).status === 200, 'accepted: an id of 8 characters');
  check((await submit({ id: 'Aa0_-'.repeat(12) + 'abcd' })).status === 200, 'accepted: an id of 64 characters of A-Z a-z 0-9 _ -');
  await fine('score 0 with 0 toys', { score: 0, toys: 0 }, { score: 0, toys: 0 });
  await fine('300 points with one regular toy', { toys: 1, score: 300 }, { score: 300 });
  await fine('600 points with one regular HOLO toy', { toys: 1, holos: 1, score: 600 }, { score: 600 });
  await fine('5000 points with one HOLO SECRET', { toys: 1, secrets: 1, holos: 1, score: 5000 }, { score: 5000 });
  await fine('no won field (the docs leave it out)', { won: undefined }, { won: 0 });
  await fine('won: true', { won: true, toys: 120 }, { won: 1 });
  await fine('fields the server does not know are ignored', { cheat: 'yes', rank: 1, updated_at: 0 }, { score: 100 });
  await fine('the highest possible score with all 128 toys', { toys: 128, secrets: 8, holos: 128, score: GAMES[GAME_ID].maxScore, won: true }, { score: 49440 });
}

async function checkBodySize() {
  fresh();
  const json = JSON.stringify(GOOD);
  const padded = (bytes) => json + ' '.repeat(bytes - Buffer.byteLength(json));
  const post = (body, headers) => call('/submit', { method: 'POST', body, headers });
  const at = await post(padded(2048));
  check(at.status === 200, 'a body of exactly 2048 bytes is read');
  later(60_000);
  const over = await post(padded(2049));
  check(over.status === 413 && over.data.error && over.headers.get('access-control-allow-origin') === ITCH, 'a body of 2049 bytes is refused (413)');
  const huge = await post(padded(1_000_000));
  check(huge.status === 413, 'a body of 1 MB is refused (413)');
  // 700 three-byte characters are 2100 bytes but only 700 characters: the limit is in bytes.
  const wide = await post(JSON.stringify({ ...GOOD, junk: 'あ'.repeat(700) }));
  check(wide.status === 413, 'the limit counts bytes, not characters');
  const declared = await post(json, { 'content-length': '5000' });
  check(declared.status === 413, 'a content-length header over the limit is refused before reading');
  // A body that arrives in many small pieces is cut off as soon as it is too long.
  let pulled = 0;
  const stream = new ReadableStream({ pull(c) { pulled += 1; if (pulled > 10_000) c.close(); else c.enqueue(new Uint8Array(100)); } });
  const res = await handle(new Request(`${BASE}/submit`, { method: 'POST', body: stream, duplex: 'half' }), db, config, clock);
  check(res.status === 413 && pulled < 100, `an endless body is cut off early (after ${pulled} pieces)`);
  check(rows('SELECT COUNT(*) AS n FROM scores')[0].n === 1, 'and none of them wrote anything');
}

async function checkUnknownGame() {
  fresh();
  const a = await call('/top?game=no-such-game');
  const b = await call('/top');
  const c = await call('/top?game=__proto__');
  const d = await call(`/top?game=${encodeURIComponent("gachapon-alley' OR '1'='1")}`);
  check(a.status === 404 && a.data.error && c.status === 404 && d.status === 404, '/top of an unknown game is a 404');
  check(b.status === 400 && b.data.error, '/top without a game is a 400');
  check(sqlLog.length === 0, 'neither touches the database');
}

async function checkRateLimits() {
  // per player id: one accepted submit per 10 seconds
  fresh();
  await submit({ id: 'other-player', name: 'TOP', score: 900 });
  const first = await submit({ score: 100 });
  later(9_999);
  const early = await submit({ name: 'RENAMED', score: 500 });
  check(early.status === 429 && early.data.rank === 2 && early.data.best === 100 && early.data.error, 'a second submit within 10 seconds is a 429 with the current rank and best');
  check(Number(early.headers.get('retry-after')) === 1 && early.headers.get('access-control-allow-origin') === ITCH, 'with a retry-after header (and CORS)');
  let [row] = rows("SELECT * FROM scores WHERE id = 'player-0001'");
  check(first.status === 200 && row.score === 100 && row.name === 'NEKO' && row.seen_at === START, 'and it changes nothing (not the score, not the name)');
  check((await submit({ id: 'third-player', score: 50 })).status === 200, 'another player is not held back by it');
  later(1);
  const onTime = await submit({ name: 'RENAMED', score: 500 });
  [row] = rows("SELECT * FROM scores WHERE id = 'player-0001'");
  check(onTime.status === 200 && same(onTime.data, { rank: 2, best: 500 }) && row.name === 'RENAMED', 'after 10 seconds the submit is accepted');
  later(5_000);
  check((await submit({ score: 600 })).status === 429, 'and the 10 seconds start again');

  // per IP address: at most ipMax accepted submits per window, whatever the ids
  fresh();
  check(CONFIG.idCooldownMs === 10_000 && CONFIG.ipMax >= 10 && CONFIG.ipMax <= 120 && CONFIG.ipWindowMs >= 60_000, 'the limits are 10 seconds per player and a few dozen submits per IP per window');
  const ip = '203.0.113.50';
  let accepted = 0;
  for (let i = 0; i < config.ipMax; i++) { if ((await submit({ id: `flood-${1000 + i}` }, { ip })).status === 200) accepted += 1; later(100); }
  const blocked = await submit({ id: 'flood-one-more' }, { ip });
  check(accepted === config.ipMax && blocked.status === 429 && blocked.data.rank === null && blocked.data.best === null, `one IP gets ${config.ipMax} submits per window, then a 429 (no rank: it has no row)`);
  check(rows("SELECT COUNT(*) AS n FROM scores WHERE id = 'flood-one-more'")[0].n === 0 && (await top()).total === config.ipMax, 'the blocked submit wrote no score');
  later(config.idCooldownMs);
  const known = await submit({ id: 'flood-1000', score: 999 }, { ip });
  check(known.status === 429 && known.data.rank >= 1 && known.data.best === 100, 'a known player on that IP gets the 429 with their rank');
  check((await submit({ id: 'elsewhere-01' }, { ip: '203.0.113.51' })).status === 200, 'another IP is not held back');
  const stored = rows('SELECT * FROM rate_limits');
  check(stored.length === 2 && stored.every((r) => /^[0-9a-f]{32}$/.test(r.ip_hash) && r.window_start >= START) && !JSON.stringify(stored).includes('203.0.113'),
    'the table holds a hash and a timestamp per IP, never the address');
  check(stored.find((r) => r.count === config.ipMax) && stored.find((r) => r.count === 1), 'and counts the accepted submits only');
  clock = START + config.ipWindowMs - 1;
  check((await submit({ id: 'flood-late-01' }, { ip })).status === 429, 'the IP stays blocked until the window ends');
  later(1);
  const after = await submit({ id: 'flood-late-01' }, { ip });
  check(after.status === 200 && same(rows('SELECT count, window_start FROM rate_limits ORDER BY window_start DESC')[0], { count: 1, window_start: clock }), 'then a new window starts');
  later(config.ipWindowMs);
  await submit({ id: 'much-later-01' }, { ip: '203.0.113.52' });
  check(same(rows('SELECT count, window_start FROM rate_limits'), [{ count: 1, window_start: clock }]), 'and the windows that ended are deleted (no address is remembered for long)');

  // a submit refused by the player limit does not use up the IP's allowance
  fresh({ ipMax: 2 });
  await submit({ id: 'same-player' }, { ip });
  let refused = 0;
  for (let i = 0; i < 5; i++) if ((await submit({ id: 'same-player', score: 200 + i }, { ip })).status === 429) refused += 1;
  check(refused === 5 && rows('SELECT count FROM rate_limits')[0].count === 1, 'a submit refused by the player limit does not count against the IP');
  check((await submit({ id: 'next-player' }, { ip })).status === 200 && (await submit({ id: 'last-player' }, { ip })).status === 429, 'the IP limit follows config.ipMax');

  // a submit that brings nothing new (same name, score not higher) is answered without a write, at any pace
  fresh({ ipMax: 3 });
  await submit({ id: 'other-player', name: 'TOP', score: 900 }, { ip });
  await submit({ score: 100 }, { ip });
  const ran = sqlLog.length;
  let same200 = 0;
  for (let i = 0; i < 20; i++) { const r = await submit({ score: i % 2 ? 100 : 60 }, { ip }); if (r.status === 200 && same(r.data, { rank: 2, best: 100 })) same200 += 1; later(i < 10 ? 500 : 5000); }
  const [kept] = rows("SELECT * FROM scores WHERE id = 'player-0001'");
  check(same200 === 20 && kept.seen_at === START && kept.score === 100 && rows('SELECT count FROM rate_limits')[0].count === 2,
    'the same name with a score that is not higher: 200 with rank and best every time, nothing written, no allowance used');
  check(sqlLog.slice(ran).every((sql) => /^SELECT/.test(sql) || sql === SQL.takeIp) && !sqlLog.slice(ran).includes(SQL.upsert), 'such a submit never runs the write statements');
  const renamed = await submit({ name: 'NEKO2', score: 100 }, { ip });
  const higher = await submit({ name: 'NEKO2', score: 101 }, { ip });
  later(config.idCooldownMs);
  const blockedIp = await submit({ name: 'NEKO2', score: 101 }, { ip });
  check(renamed.status === 200 && higher.status === 429 && blockedIp.status === 429 && rows('SELECT count FROM rate_limits')[0].count === 3,
    'but a new name or a higher score is a real submit: it meets the 10 seconds and the IP limit (3 here)');

  // the IP hash uses the salt
  fresh();
  await submit({}, { ip });
  const plain = rows('SELECT ip_hash FROM rate_limits')[0].ip_hash;
  fresh({ ipSalt: 'another salt' });
  await submit({}, { ip });
  check(rows('SELECT ip_hash FROM rate_limits')[0].ip_hash !== plain, 'the IP hash depends on the salt');

  // two requests at the same moment
  fresh();
  db.gate = together(2);
  const pair = await Promise.all([submit({ score: 10 }), submit({ score: 20 })]);
  db.gate = null;
  const won = pair.findIndex((r) => r.status === 200); // whichever reached the database first
  check(same(pair.map((r) => r.status).sort(), [200, 429]) && pair[1 - won].data.best === [10, 20][won] && same(rows('SELECT score FROM scores'), [{ score: [10, 20][won] }]) && (await top()).total === 1,
    'two submits of one player at the same moment (both read before either writes): one is accepted, one gets a 429, one row');
  fresh();
  await submit({ score: 5 });
  later(60_000);
  db.gate = together(3);
  const trio = await Promise.all([submit({ score: 10 }), submit({ score: 30 }), submit({ score: 20 })]);
  db.gate = null;
  check(same(trio.map((r) => r.status).sort(), [200, 429, 429]) && same(rows('SELECT score, seen_at FROM scores'), [{ score: [10, 30, 20][trio.findIndex((r) => r.status === 200)], seen_at: clock }]) && (await top()).total === 1,
    'the same for a known player, three at once');
  fresh({ ipMax: 1 });
  db.gate = together(2);
  const race = await Promise.all([submit({ id: 'racer-one' }, { ip }), submit({ id: 'racer-two' }, { ip })]);
  db.gate = null;
  check(same(race.map((r) => r.status).sort(), [200, 429]) && (await top()).total === 1, 'two players on one IP at the same moment cannot both take the last submit');
}

async function checkBlocklist() {
  fresh();
  let n = 0;
  const stored = async (name) => {
    const id = `name-test-${n += 1}`;
    const r = await submit({ id, name });
    return r.status === 200 ? rows('SELECT name FROM scores WHERE id = ?', id)[0].name : `status ${r.status}`;
  };
  check(Array.isArray(CONFIG.blocklist) && CONFIG.blocklist.length >= 5 && CONFIG.blocklist.length <= 25 && CONFIG.blockedName === 'PLAYER', 'the blocklist is one short list');
  const dirty = [CONFIG.blocklist[0].toUpperCase(), `xX${CONFIG.blocklist[0]}Xx`, 'f u_c-k', 'FUUCK FUCK', 'sh1t-F4GG0T', 'N1GG3R', 'H1TL3R', 'Adolf Hitler'];
  const got = [];
  for (const name of dirty) got.push(await stored(name));
  check(got.every((n) => n === 'PLAYER'), `offensive names become PLAYER, also spaced out or with digits for letters (${got.join(', ')})`);
  const clean = ['NEKO', 'Peanut', 'TANUKI 99', 'ASSASSIN', 'GRAPE', 'A1_b2-C3', '1337'];
  const kept = [];
  for (const name of clean) kept.push(await stored(name));
  check(same(kept, clean), 'ordinary names are kept as they are');
  check((await top('game=gachapon-alley&limit=100')).entries.filter((e) => e.name === 'PLAYER').length === dirty.length, 'and the board shows PLAYER for them');
}

async function checkCors() {
  fresh();
  await submit();
  const allowed = [ITCH, 'https://html.itch.zone', 'https://peanut-games.itch.io', 'https://z.itch.io', 'http://localhost:8080', 'http://localhost', 'http://127.0.0.1:5500', 'http://127.0.0.1'];
  let ok = true;
  for (const origin of allowed) {
    const r = await call('/top?game=gachapon-alley', { origin });
    if (r.headers.get('access-control-allow-origin') !== origin || !/origin/i.test(r.headers.get('vary') || '')) ok = false;
  }
  check(ok, `an allowed origin is echoed, with vary: Origin (${allowed.length} origins: itch.zone, <user>.itch.io, localhost, 127.0.0.1)`);
  const refused = ['https://evil.example', 'https://itch.io.evil.example', 'https://html-classic.itch.zone.evil.example', 'http://html-classic.itch.zone', 'https://evil-itch.io',
    'https://a.b.itch.io', 'https://html-classic.itch.zone:8443', 'http://localhost.evil.example', 'http://localhost:8080.evil.example', 'http://127.0.0.1.evil.example',
    'https://localhost:8080', 'null', 'https://EVIL.itch.io/', 'https://x.itch.io@evil.example', 'https://.itch.io', 'https://itch.io', 'file://', 'http://localhost:', 'http://localhost:80a'];
  ok = true;
  for (const origin of refused) {
    const r = await call('/top?game=gachapon-alley', { origin });
    if (r.status !== 200 || r.headers.has('access-control-allow-origin')) { ok = false; console.log(`     allowed by mistake: ${origin}`); }
  }
  check(ok, `any other origin gets no access-control-allow-origin (${refused.length} tried, look-alikes included)`);
  const none = await call('/top?game=gachapon-alley', { origin: null });
  check(none.status === 200 && !none.headers.has('access-control-allow-origin') && none.data.total === 1, 'no Origin header (curl): answered, without the header');
  check([...(await call('/')).headers.keys()].every((k) => k !== 'access-control-allow-credentials') && (await call('/')).headers.get('access-control-allow-origin') !== '*', 'never "*" and never credentials');

  const pre = await call('/submit', { method: 'OPTIONS', headers: { 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } });
  check(pre.status === 204 && pre.text === '' && pre.headers.get('access-control-allow-origin') === ITCH, 'preflight (OPTIONS): 204 with the origin');
  check(/POST/.test(pre.headers.get('access-control-allow-methods')) && /GET/.test(pre.headers.get('access-control-allow-methods')) && /content-type/i.test(pre.headers.get('access-control-allow-headers')) && Number(pre.headers.get('access-control-max-age')) > 0,
    'preflight allows GET and POST with a content-type header');
  const preBad = await call('/submit', { method: 'OPTIONS', origin: 'https://evil.example', headers: { 'access-control-request-method': 'POST' } });
  check(preBad.status === 204 && !preBad.headers.has('access-control-allow-origin'), 'preflight from another origin gets no access-control-allow-origin');
  check((await call('/top', { method: 'OPTIONS' })).status === 204 && (await call('/anything', { method: 'OPTIONS' })).status === 204, 'preflight works on every path');

  // every kind of answer carries the header, errors included
  const statuses = {};
  const note = (r) => { statuses[r.status] = r.headers.get('access-control-allow-origin') === ITCH && r.headers.get('content-type').startsWith('application/json'); };
  note(await call('/'));
  note(await submit({ name: '' }));
  note(await call('/top?game=nope'));
  note(await call('/submit'));
  note(await call('/submit', { method: 'POST', body: 'x'.repeat(3000) }));
  note(await submit({ score: 101 }));
  const quiet = console.error; console.error = () => {};
  const broken = { prepare() { throw new Error('database is down'); }, batch() { throw new Error('database is down'); } };
  const res = await handle(new Request(`${BASE}/top?game=gachapon-alley`, { headers: { origin: ITCH } }), broken, config, clock);
  console.error = quiet;
  const err = await res.json();
  note({ status: res.status, headers: res.headers });
  check(same(Object.keys(statuses).sort(), ['200', '400', '404', '405', '413', '429', '500']) && Object.values(statuses).every(Boolean), 'every answer is JSON with CORS: 200, 400, 404, 405, 413, 429 and 500');
  check(res.status === 500 && same(err, { error: 'server error' }), 'a database failure is a plain 500 (no details leak)');
}

async function checkLimit() {
  fresh();
  for (let i = 0; i < 105; i++) await submit({ id: `crowd-${1000 + i}`, name: `C${i}`, score: 1000 - i });
  const count = async (q) => { const t = await top(`game=gachapon-alley${q}`); return [t.entries.length, t.total]; };
  check(same(await count(''), [50, 105]), 'no limit: 50 rows (and total is the whole board, 105)');
  check(same(await count('&limit=1'), [1, 105]) && same(await count('&limit=10'), [10, 105]) && same(await count('&limit=100'), [100, 105]), 'limit 1, 10 and 100 give that many rows');
  check(same(await count('&limit=101'), [100, 105]) && same(await count('&limit=999999999'), [100, 105]) && same(await count('&limit=99999999999999999999'), [50, 105]), 'a limit above 100 is clamped to 100 (an absurd one falls back to 50)');
  check(same(await count('&limit=0'), [1, 105]) && same(await count('&limit=-5'), [1, 105]), 'a limit below 1 is clamped to 1');
  check(same(await count('&limit=abc'), [50, 105]) && same(await count('&limit='), [50, 105]) && same(await count('&limit=2.5'), [50, 105]) && same(await count('&limit=1e2'), [50, 105])
    && same(await count(`&limit=${encodeURIComponent('5; DROP TABLE scores')}`), [50, 105]), 'a limit that is not a whole number falls back to 50');
  const t = await top('game=gachapon-alley&limit=3');
  check(same(t.entries.map((e) => e.name), ['C0', 'C1', 'C2']), 'the rows are the top of the board');
}

async function checkInjection() {
  // The validation refuses these outright ...
  fresh();
  const attacks = ["Robert'); DROP TABLE scores;--", "x' OR '1'='1", '"; DELETE FROM scores; --', "a'||(SELECT id FROM scores)||'", '?1', '%', '\\'];
  await submit({ id: 'victim-0001', name: 'VICTIM', score: 77 });
  let refused = true;
  for (const text of [...attacks, 'name\u0000']) {
    if ((await submit({ name: text })).status !== 400) refused = false;
    if ((await submit({ id: `${text}-padding` })).status !== 400) refused = false;
  }
  check(refused && rows('SELECT COUNT(*) AS n FROM scores')[0].n === 1, 'SQL in a name or an id is refused by the validation');
  // ... and even with the validation switched off (any name, any id), the SQL is only ever data.
  fresh({ namePattern: /^[\s\S]+$/, idPattern: /^[\s\S]{8,64}$/, nameMax: 64, blocklist: [] });
  await submit({ id: 'victim-0001', name: 'VICTIM', score: 77 });
  let inert = true;
  for (const text of attacks) {
    const id = `${text} padding`;
    const r = await submit({ id, name: text, score: 5 });
    const found = rows('SELECT name FROM scores WHERE id = ?', id);
    if (r.status !== 200 || found.length !== 1 || found[0].name !== text.trim()) inert = false;
  }
  const tables = rows("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").map((r) => r.name);
  const victim = rows("SELECT name, score FROM scores WHERE id = 'victim-0001'")[0];
  check(inert && same(tables, ['boards', 'rate_limits', 'scores']) && same(victim, { name: 'VICTIM', score: 77 }) && rows('SELECT COUNT(*) AS n FROM scores')[0].n === attacks.length + 1,
    'with the validation switched off, SQL in a name or an id is stored as plain text: no table dropped, no row touched');
  const t = await top();
  check(t.total === attacks.length + 1 && t.entries[0].name === 'VICTIM' && attacks.every((text) => t.entries.some((e) => e.name === text.trim())), 'and /top gives those names back unchanged');
  const known = new Set(Object.values(SQL));
  check(sqlLog.length > 20 && sqlLog.every((sql) => known.has(sql)), 'every statement that ran is one of the fixed texts in SQL (values are always bound)');
  check(Object.values(SQL).every((sql) => !/\$\{|['"]\s*\+/.test(sql) && !sql.includes("'")), 'and those texts hold no values of their own');
}

async function checkQueryPlans() {
  fresh();
  const plan = (sql, ...args) => rows(`EXPLAIN QUERY PLAN ${sql}`, ...args).map((r) => r.detail).join(' | ');
  const topPlan = plan(SQL.top, 'gachapon-alley', 50);
  check(/USING INDEX scores_top/.test(topPlan) && !/TEMP B-TREE|SCAN scores(?! USING)/.test(topPlan), `/top walks the scores_top index, no sort (${topPlan})`);
  const standingPlan = plan(SQL.standing, 'gachapon-alley', 'player-0001', CONFIG.rankScanMax);
  check(/scores_top/.test(standingPlan) && !/TEMP B-TREE FOR ORDER/.test(standingPlan) && !/SCAN (o|s|scores)(?! USING)/.test(standingPlan), `the rank walks the same index, no sort (${standingPlan})`);
  const minePlan = plan(SQL.mine, 'gachapon-alley', 'player-0001');
  check(/SEARCH scores USING (INDEX sqlite_autoindex_scores_1|PRIMARY KEY)/.test(minePlan), 'a player\'s row is found by its primary key');
}

// The files a deploy needs (server/README.md).
function checkFiles() {
  const text = readFileSync(new URL('../server/wrangler.jsonc', import.meta.url), 'utf8');
  let cfg = null;
  try { cfg = JSON.parse(text.replace(/("(?:\\.|[^"\\])*")|\/\/.*$/gm, (all, str) => str || '')); } catch { /* checked below */ }
  const d1 = cfg?.d1_databases?.[0];
  check(cfg && cfg.name === 'peanut-leaderboard' && cfg.main === 'worker.js' && /^\d{4}-\d{2}-\d{2}$/.test(cfg.compatibility_date) && cfg.compatibility_date <= new Date().toISOString().slice(0, 10),
    `wrangler.jsonc: the Worker peanut-leaderboard, main worker.js, a compatibility_date that is not in the future (${cfg?.compatibility_date})`);
  check(cfg?.d1_databases?.length === 1 && d1.binding === 'DB' && d1.database_name === 'peanut-leaderboard' && typeof d1.database_id === 'string' && d1.database_id.length > 0,
    `wrangler.jsonc: one D1 database bound as DB (database_id: ${/^[0-9a-f-]{36}$/.test(d1?.database_id) ? 'set' : 'still the placeholder, see server/README.md'})`);
  const tables = rows("SELECT name FROM sqlite_master WHERE type IN ('table', 'index') AND name NOT LIKE 'sqlite_%' ORDER BY name").map((r) => r.name);
  check(same(tables, ['boards', 'rate_limits', 'scores', 'scores_top']), 'schema.sql makes scores (with the scores_top index), boards and rate_limits');
  const pk = rows("SELECT name FROM pragma_table_info('scores') WHERE pk > 0 ORDER BY pk").map((r) => r.name);
  check(same(pk, ['game', 'id']), 'the primary key of scores is (game, id)');
  let twice = true;
  try { sqlite.exec(SCHEMA); } catch { twice = false; }
  check(twice, 'schema.sql can be applied again without harm');
  const readme = readFileSync(new URL('../server/README.md', import.meta.url), 'utf8');
  check(['wrangler d1 create peanut-leaderboard', 'wrangler d1 execute peanut-leaderboard --remote --yes --file=./schema.sql', 'wrangler deploy', 'LEADERBOARD_URL', 'curl '].every((t) => readme.includes(t)), 'README.md has the deploy steps');
}

async function checkWorkerExport() {
  fresh();
  const env = { DB: db };
  const post = (e, over = {}) => worker.fetch(new Request(`${BASE}/submit`, { method: 'POST', headers: { origin: ITCH, 'cf-connecting-ip': '203.0.113.9', 'content-type': 'application/json' }, body: JSON.stringify({ ...GOOD, ...over }) }), e, {});
  const before = Date.now();
  const res = await post(env);
  const data = await res.json();
  const row = rows('SELECT seen_at FROM scores')[0];
  check(typeof worker.fetch === 'function' && res.status === 200 && same(data, { rank: 1, best: 100 }) && row.seen_at >= before && row.seen_at <= Date.now(), 'the Worker\'s fetch(request, env) uses env.DB and the real clock');
  const res2 = await post(env, { score: 101 });
  check(res2.status === 429 && same(await res2.json().then((d) => [d.rank, d.best]), [1, 100]), 'and its rate limit works on the real clock');
  const hash1 = rows('SELECT ip_hash FROM rate_limits')[0].ip_hash;
  fresh();
  await post({ DB: db, IP_SALT: 'a secret salt' });
  check(rows('SELECT ip_hash FROM rate_limits')[0].ip_hash !== hash1, 'the IP_SALT secret changes the IP hash');
  const res3 = await worker.fetch(new Request(`${BASE}/top?game=gachapon-alley`), { DB: db }, {});
  check(res3.status === 200 && (await res3.json()).total === 1, 'GET /top through fetch()');
}

// The real client (game/js/leaderboard.js) against the server, with fetch() wired straight into handle().
async function checkClient() {
  fresh();
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); } } });
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    sent.push({ url: String(url), init });
    return handle(new Request(new URL(String(url), `${BASE}/`), { method: init.method, body: init.body, headers: { ...init.headers, origin: ITCH, 'cf-connecting-ip': '203.0.113.99' } }), db, config, clock);
  };
  try {
    const { entryFor, leaderboard } = await import('../game/js/leaderboard.js');

    // a real game, played a little
    const g = new Game(7);
    for (let i = 0; i < 400; i++) { g.crank(); g.step(0.25); }
    g.s.name = '  Neko_7 ';
    const e = entryFor(g);
    check(same(Object.keys(e), ['name', 'score', 'toys', 'secrets', 'holos', 'time', 'won']) && e.score > 0 && e.toys > 0 && e.name === 'Neko_7', `entryFor(game) gives name, score, toys, secrets, holos, time, won (${JSON.stringify(e)})`);
    const v = validate({ game: GAME_ID, id: 'a'.repeat(24), ...e }, CONFIG);
    check(!!v.entry && same({ ...v.entry, won: !!v.entry.won }, { game: GAME_ID, id: 'a'.repeat(24), ...e }), 'the server accepts exactly that payload, and stores every field of it');
    const answer = await leaderboard.submit(g);
    check(same(answer, { rank: 1, best: e.score }), 'leaderboard.submit(game) gets { rank, best } back');
    const body = JSON.parse(sent[0].init.body);
    check(sent[0].url.endsWith('/submit') && sent[0].init.method === 'POST' && same(Object.keys(body), ['game', 'id', 'name', 'score', 'toys', 'secrets', 'holos', 'time', 'won']) && body.game === GAME_ID && /^[0-9a-f]{24}$/.test(body.id),
      'what the client posts: game, id (24 hex characters), name, score, toys, secrets, holos, time, won');
    const board = await leaderboard.top();
    check(same(board, { entries: [{ name: e.name, score: e.score, toys: e.toys, secrets: e.secrets, time: e.time }], total: 1 }) && sent[1].url.endsWith(`/top?game=${GAME_ID}&limit=50`), 'leaderboard.top() gets { entries, total } with the fields the page shows');
    check(same(await leaderboard.submit(g), answer) && rows('SELECT seen_at FROM scores')[0].seen_at === START, 'the same score sent again gets the same answer (and writes nothing)');
    let threw = false;
    g.s.name = 'Neko_8';
    try { await leaderboard.submit(g); } catch (err) { threw = /429/.test(err.message); }
    g.s.name = 'Neko_7';
    check(threw, 'a change sent within 10 seconds is a 429, which the client reports as an error');

    // the same player comes back with the whole collection: all 128 toys at 5 stars, all HOLO
    later(60_000);
    for (const t of TOYS) g.s.toys[t.id] = { n: ECON.starAt[ECON.starAt.length - 1], holo: 1 };
    g.s.won = true; g.s.wonAt = 5432.1; g.s.complete = true;
    const full = entryFor(g);
    const max = GAMES[GAME_ID].maxScore;
    check(full.score === max && max === 49440 && full.toys === 128 && full.secrets === 8 && full.holos === 128 && full.won === true && full.time === 5432, `a game with all 128 toys at 5 stars and all HOLO scores exactly the server's maximum (${full.score})`);
    const best = await leaderboard.submit(g);
    check(same(best, { rank: 1, best: max }) && (await leaderboard.top(5)).entries[0].score === max, 'and the server accepts it');
    for (const t of TOYS) g.s.toys[t.id].n += 1_000_000;
    check(entryFor(g).score === max, 'more copies never score above it');
    const cheat = await submit({ toys: 128, secrets: 8, holos: 128, score: max + 1 });
    check(cheat.status === 400, 'one point more is refused');
  } finally {
    globalThis.fetch = realFetch;
    delete globalThis.localStorage;
  }
}

// The server's numbers against the game's real rules (data.js, logic.js).
function checkRules() {
  const game = GAMES[GAME_ID];
  const stars = ECON.starAt.length; // 5
  const holo = 5; // logic.js recount(): + 5 for a HOLO copy
  const fromData = TOYS.reduce((sum, t) => sum + RARITY[t.rarity].points, 0) * (stars + holo);
  check(game.maxScore === fromData && fromData === 8 * 618 * 10, `the highest possible score is 8 series x 618 points x (5 stars + 5 HOLO) = ${fromData}, from data.js too`);
  check(same(game.fields, { toys: TOTAL_TOYS, secrets: TOTAL_TOYS - REGULAR_TOYS, holos: TOTAL_TOYS, time: game.fields.time }) && TOTAL_TOYS === 128 && REGULAR_TOYS === 120, 'toys 0..128, secrets 0..8, holos 0..128');
  check(game.bound({ toys: 128, secrets: 8, holos: 128 }) === game.maxScore && game.bound({ toys: 0, secrets: 0, holos: 0 }) === 0, 'the plausibility bound of a full collection is the maximum; of an empty one, 0');

  // The bound from the real toy list: the best `toys` toys at 5 stars, the best `holos` of them HOLO.
  const regular = TOYS.filter((t) => t.rarity !== 'SECRET').map((t) => RARITY[t.rarity].points).sort((a, b) => b - a);
  const secret = RARITY.SECRET.points;
  let exact = true;
  for (let toys = 0; toys <= 128 && exact; toys++) {
    for (let secrets = Math.max(0, toys - 120); secrets <= Math.min(8, toys) && exact; secrets++) {
      for (const holos of [0, 1, Math.min(secrets, toys), Math.floor(toys / 2), toys]) {
        if (holos > toys) continue;
        const points = [...Array(secrets).fill(secret), ...regular.slice(0, toys - secrets)]; // best first
        const want = stars * points.reduce((a, b) => a + b, 0) + holo * points.slice(0, holos).reduce((a, b) => a + b, 0);
        if (game.bound({ toys, secrets, holos }) !== want) exact = false;
      }
    }
  }
  check(exact, 'the bound is the score of the best possible collection with that many toys, secrets and holos (every size checked against data.js)');

  // Random real collections never beat the bound, and their real payloads are always accepted.
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  let accepted = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const g = new Game(1);
    const density = rnd(); const lucky = rnd() ** 3; const shiny = rnd();
    for (const t of TOYS) {
      if (rnd() > (t.rarity === 'SECRET' ? lucky : density)) continue;
      const copies = [1, 3, 5, 24, 25, 99, 100, 499, 500, 100000][Math.floor(rnd() * 10)];
      g.s.toys[t.id] = { n: rnd() < 0.5 ? copies : 500, holo: rnd() < shiny ? 1 + Math.floor(rnd() * 3) : 0 };
    }
    g.s.playTime = Math.floor(rnd() * 500000);
    const body = { game: GAME_ID, id: 'random-player', name: 'RND', score: g.score(), toys: g.owned, secrets: g.secrets, holos: g.holos, time: Math.round(g.s.playTime), won: false };
    const bound = game.bound(body);
    if (validate(body, CONFIG).entry && body.score <= bound) accepted += 1;
    if (bound < game.maxScore && validate({ ...body, score: bound + 1 }, CONFIG).entry) accepted = -1e9;
  }
  check(accepted === N, `${N} random real collections: every one is accepted, none beats its bound, one point above the bound is refused`);
}

fresh();
checkFiles();
await checkStatus();
await checkSecondGame();
await checkCheaterRecipe();
await checkEmptyAndFirst();
await checkOrderAndTies();
await checkBestScoreWins();
await checkRanks();
await checkValidation();
await checkBodySize();
await checkUnknownGame();
await checkRateLimits();
await checkBlocklist();
await checkCors();
await checkLimit();
await checkInjection();
await checkQueryPlans();
await checkWorkerExport();
await checkClient();
checkRules();

if (failures.length) {
  console.log(`\nLEADERBOARD FAIL (${failures.length})`);
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('\nLEADERBOARD PASS');
