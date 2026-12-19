// Peanut leaderboard: one Cloudflare Worker + one D1 database that holds the score boards of the studio's games.
// No dependencies. The request logic is the pure function handle(request, db, config, now), so that
// tests/leaderboard.mjs can run it in Node against a real SQLite engine. Deploy steps: server/README.md.
//
//   GET  /                          -> { ok: true, games: [...] }
//   GET  /top?game=<id>&limit=1..100 -> { entries: [{ name, score, toys, secrets, time }], total }
//   POST /submit { game, id, name, score, toys, secrets, holos, time, won } -> { rank, best }
//
// One row per (game, id). A submit inserts the player, or renames them and, when the score is higher, replaces
// the score and its stats. A player gets one accepted submit per 10 seconds and an IP address a few dozen per
// 10 minutes: past that the answer is a 429 (still with rank and best). A submit that brings nothing new
// (same name, score not higher) is answered with rank and best without writing anything.
// Errors are { error } with status 400 (bad request), 404 (unknown game or path), 405, 413 (body over 2 KB),
// 429 or 500. Every answer carries the CORS headers.
//
// This is a toy leaderboard: the browser computes the score, so a determined cheater can always send a
// made-up score that passes the checks below. The checks keep the board sane (no impossible scores, no
// junk names, no flooding); a cheater's row is removed by hand (README.md, "Delete a cheater's row").

// ---------- games ----------

// Gachapon Alley. Its score rule (game/js/logic.js recount(), RARITY.points in game/js/data.js):
//   score = sum over the owned toys of points x (stars + 5 if a HOLO copy is owned), with stars 1..5.
// One series has 5 N (1 point), 4 R (2), 3 SR (5), 2 SSR (15), 1 UR (60) and 1 SECRET (500):
//   5x1 + 4x2 + 3x5 + 2x15 + 1x60 + 1x500 = 618 points. There are 8 series: 8 x 618 = 4944 points.
// Every toy at 5 stars with HOLO counts (5 + 5) times: the highest possible score is 4944 x 10 = 49440.
const GACHA = {
  stars: 5, // most stars a toy can have
  holo: 5, // extra "stars" for owning a HOLO copy
  secretPoints: 500,
  secrets: 8,
  regular: [[60, 8], [15, 16], [5, 24], [2, 32], [1, 40]], // [points, how many toys] of the 120 regular toys, best first
};

// The points of the n most valuable regular toys.
function bestRegular(n) {
  let sum = 0;
  for (const [points, count] of GACHA.regular) {
    const take = Math.min(n, count);
    sum += take * points; n -= take;
    if (n <= 0) break;
  }
  return sum;
}

// The highest score a collection of `toys` different toys can have, when `secrets` of them are SECRET toys
// and `holos` of them have a HOLO copy. It is a safe bound (no real game can beat it) because:
//   - a toy gives at most 5 stars x its points, and the owned toys are `secrets` SECRETs (500 each) plus
//     toys - secrets regular toys, which are worth at most as much as the most valuable regular toys;
//   - HOLO adds 5 x points for `holos` of the owned toys, at best the SECRETs first, then the best regular toys.
// It is also exact: a player who owns precisely those toys, all at 5 stars, has that score.
function gachaponBound({ toys, secrets, holos }) {
  const holoSecrets = Math.min(secrets, holos);
  return GACHA.stars * (GACHA.secretPoints * secrets + bestRegular(toys - secrets))
    + GACHA.holo * (GACHA.secretPoints * holoSecrets + bestRegular(holos - holoSecrets));
}

function gachaponCheck(e) {
  const regular = GACHA.regular.reduce((n, [, count]) => n + count, 0); // 120
  if (e.secrets > e.toys) return 'more secrets than toys';
  if (e.holos > e.toys) return 'more holos than toys';
  if (e.toys - e.secrets > regular) return 'too many regular toys';
  if (e.score > gachaponBound(e)) return 'score too high for these toys';
  return null;
}

const TEN_YEARS = 10 * 365 * 24 * 3600; // seconds: a generous cap for a play time

// One entry per game id. Unknown game ids are refused with 404.
//   maxScore: the highest score the rules allow (nothing is added on top).
//   fields:   the whole-number stats this game sends with a score, each 0..max. Stats that are not listed
//             are not read and stay 0 in the table (the columns exist for every game).
//   check(e): optional extra plausibility rule; returns a reason (text) to refuse, or null.
export const GAMES = {
  'gachapon-alley': {
    maxScore: 49440, // 8 x 618 x (5 + 5), see the arithmetic above
    fields: { toys: 128, secrets: 8, holos: 128, time: TEN_YEARS },
    check: gachaponCheck,
    bound: gachaponBound, // exported for the test
  },
};

// ---------- config ----------

export const CONFIG = {
  games: GAMES,

  // CORS: the origins the games really run from. An Origin that matches one of these is echoed back;
  // any other origin gets no access-control-allow-origin header. (CORS only stops other web pages from
  // using the board from a browser; it is not a defence against scripts, the limits below are.)
  origins: [
    /^https:\/\/html-classic\.itch\.zone$/, // itch.io's HTML game frame (the default)
    /^https:\/\/html\.itch\.zone$/, // the same frame when "SharedArrayBuffer support" is ticked on the itch.io page
    /^https:\/\/[a-z0-9-]+\.itch\.io$/, // <user>.itch.io pages
    /^http:\/\/localhost(:\d+)?$/, // development
    /^http:\/\/127\.0\.0\.1(:\d+)?$/,
  ],

  maxBody: 2048, // bytes of a POST body
  idCooldownMs: 10_000, // one accepted submit per player id per 10 seconds
  // Per IP address: at most ipMax accepted submits per window (a window starts with the address's first
  // submit). It caps how many rows one address can create: 30 per 10 minutes. The table keeps a hash of the
  // address and the start of its window, never the address; the first accepted submit (from anyone) after
  // the window is over deletes that row.
  ipWindowMs: 10 * 60_000,
  ipMax: 30,
  ipSalt: 'peanut-leaderboard', // mixed into the IP hash; the IP_SALT secret replaces it (README.md)
  topDefault: 50, topMax: 100, // rows of /top
  // The rank is found by walking the board from the top down to the player, and D1 bills every row read
  // (5 million a day are free). The walk stops after this many rows, so one submit never reads more than
  // that: a player further down gets the rank rankScanMax + 1, which a game can show as "1000+".
  // Ranks are exact on any board of up to rankScanMax players.
  rankScanMax: 1000,
  topMaxAge: 15, // seconds a browser may reuse a /top answer

  // Names: 1 to 12 characters after trimming: A-Z a-z 0-9, space, dash, underscore. This is what the games'
  // name boxes let through (Gachapon Alley: setName in main.js), what their subset fonts can draw, and what the
  // blocklist below can read. To allow letters of every alphabet: /^[\p{L}\p{Nd} _-]+$/u.
  nameMax: 12,
  namePattern: /^[A-Za-z0-9 _-]+$/,
  idPattern: /^[A-Za-z0-9_-]{8,64}$/,
  // Obviously offensive names become `blockedName`. Short on purpose; matched anywhere in the name after
  // lowercasing, undoing 0/1/3/4/5/7 "leet" digits and dropping everything that is not a to z.
  blocklist: ['fuck', 'cunt', 'nigger', 'nigga', 'faggot', 'bitch', 'whore', 'slut', 'penis', 'porn', 'nazi', 'hitler'],
  blockedName: 'PLAYER',
};

// ---------- SQL (parameterized only: values never become part of the SQL text) ----------

// Board order everywhere: score descending, then the earlier updated_at, then id (so the order is total).
export const SQL = {
  top: `SELECT name, score, toys, secrets, time FROM scores
    WHERE game = ?1 ORDER BY score DESC, updated_at, id LIMIT ?2`,

  total: 'SELECT players FROM boards WHERE game = ?1',

  mine: 'SELECT name, score, seen_at FROM scores WHERE game = ?1 AND id = ?2',

  // Takes one submit from the IP's allowance, and answers with a row only when it did. Atomic: two requests
  // at the same moment cannot both take the last one. It takes nothing when the submit will not be written
  // anyway (the NOT EXISTS part): while the player id is still cooling down, or when the submit brings nothing
  // new. So those cost neither the allowance nor a database write.
  // ?1 ip hash, ?2 now, ?3 game, ?4 id, ?5 now - idCooldownMs, ?6 now - ipWindowMs, ?7 ipMax, ?8 score, ?9 name
  takeIp: `INSERT INTO rate_limits (ip_hash, window_start, count)
    SELECT ?1, ?2, 1
    WHERE NOT EXISTS (SELECT 1 FROM scores WHERE game = ?3 AND id = ?4 AND (seen_at > ?5 OR (score >= ?8 AND name = ?9)))
    ON CONFLICT(ip_hash) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start <= ?6 THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start <= ?6 THEN excluded.window_start ELSE rate_limits.window_start END
    WHERE rate_limits.window_start <= ?6 OR rate_limits.count < ?7
    RETURNING count`,

  // Counts a new player on the board (runs just before the insert, in the same transaction).
  countPlayer: `INSERT INTO boards (game, players)
    SELECT ?1, 1 WHERE NOT EXISTS (SELECT 1 FROM scores WHERE game = ?1 AND id = ?2)
    ON CONFLICT(game) DO UPDATE SET players = players + 1`,

  // One row per (game, id). A new player is inserted. A known player always gets the new name; the score and
  // its stats change only when the new score is higher (updated_at too, so a tie keeps its place).
  // Answers with a row only when it wrote: nothing is written while the player id is cooling down (?11).
  // ?1 game, ?2 id, ?3 name, ?4 score, ?5 toys, ?6 secrets, ?7 holos, ?8 time, ?9 won, ?10 now, ?11 now - idCooldownMs
  upsert: `INSERT INTO scores (game, id, name, score, toys, secrets, holos, time, won, created_at, updated_at, seen_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, ?10)
    ON CONFLICT(game, id) DO UPDATE SET
      name = excluded.name,
      seen_at = excluded.seen_at,
      score = MAX(scores.score, excluded.score),
      toys = CASE WHEN excluded.score > scores.score THEN excluded.toys ELSE scores.toys END,
      secrets = CASE WHEN excluded.score > scores.score THEN excluded.secrets ELSE scores.secrets END,
      holos = CASE WHEN excluded.score > scores.score THEN excluded.holos ELSE scores.holos END,
      time = CASE WHEN excluded.score > scores.score THEN excluded.time ELSE scores.time END,
      won = CASE WHEN excluded.score > scores.score THEN excluded.won ELSE scores.won END,
      updated_at = CASE WHEN excluded.score > scores.score THEN excluded.updated_at ELSE scores.updated_at END
    WHERE scores.seen_at <= ?11
    RETURNING score`,

  forgetIps: 'DELETE FROM rate_limits WHERE window_start <= ?1',

  // The player's best score and rank. The inner query takes the board from the top down to the player's
  // score (at most ?3 rows, straight from the scores_top index); the rank is 1 + how many of those rows are
  // ahead of the player. So rank N means row N of /top.
  standing: `SELECT s.score AS best, 1 + (
      SELECT COUNT(*) FROM (
        SELECT o.score, o.updated_at, o.id FROM scores o
        WHERE o.game = s.game AND o.score >= s.score
        ORDER BY o.score DESC, o.updated_at, o.id LIMIT ?3
      ) t
      WHERE t.score > s.score OR t.updated_at < s.updated_at OR (t.updated_at = s.updated_at AND t.id < s.id)
    ) AS rank
    FROM scores s WHERE s.game = ?1 AND s.id = ?2`,
};

// ---------- small helpers ----------

function corsHeaders(request, config) {
  const origin = request.headers.get('origin');
  const headers = { vary: 'Origin' };
  if (origin && config.origins.some((re) => re.test(origin))) headers['access-control-allow-origin'] = origin;
  return headers;
}

function json(request, config, status, data, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...corsHeaders(request, config), ...extra },
  });
}

// The body as text, or null when it is longer than `max` bytes. Stops reading as soon as it is too long.
async function readBody(request, max) {
  if (Number(request.headers.get('content-length')) > max) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const bytes = new Uint8Array(max);
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.byteLength > max) { await reader.cancel().catch(() => {}); return null; }
    bytes.set(value, size); size += value.byteLength;
  }
  return new TextDecoder().decode(bytes.subarray(0, size));
}

// A salted SHA-256 of the IP address: enough to count submits per address without storing the address.
async function hashIp(ip, salt) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${ip}`));
  return Array.from(new Uint8Array(digest).subarray(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
function cleanName(name, config) {
  const folded = name.normalize('NFKC').toLowerCase().replace(/[013457]/g, (d) => LEET[d]).replace(/[^a-z]/g, '');
  return config.blocklist.some((word) => folded.includes(word)) ? config.blockedName : name;
}

const isCount = (x) => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;

// Checks a submit body. -> { status, error } or { entry } (the values to store).
export function validate(body, config) {
  const bad = (error, status = 400) => ({ status, error });
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('the body must be a JSON object');
  if (typeof body.game !== 'string') return bad('game must be text');
  const game = Object.hasOwn(config.games, body.game) ? config.games[body.game] : null;
  if (!game) return bad('unknown game', 404);
  if (typeof body.id !== 'string' || !config.idPattern.test(body.id)) return bad('id must be 8 to 64 characters of A-Z a-z 0-9 _ -');
  if (typeof body.name !== 'string') return bad('name must be text');
  const name = body.name.trim();
  if (!name) return bad('name is empty');
  if ([...name].length > config.nameMax) return bad(`name is longer than ${config.nameMax} characters`);
  if (!config.namePattern.test(name)) return bad('name may only have letters, digits, space, dash and underscore');
  if (!isCount(body.score)) return bad('score must be a whole number, 0 or more');
  if (body.score > game.maxScore) return bad('score is above the highest possible score');
  const entry = { game: body.game, id: body.id, name: cleanName(name, config), score: body.score, toys: 0, secrets: 0, holos: 0, time: 0, won: 0 };
  for (const [field, max] of Object.entries(game.fields)) {
    const value = body[field];
    if (!isCount(value)) return bad(`${field} must be a whole number, 0 or more`);
    if (value > max) return bad(`${field} is above ${max}`);
    entry[field] = value;
  }
  if (body.won !== undefined && typeof body.won !== 'boolean') return bad('won must be true or false');
  entry.won = body.won ? 1 : 0;
  const reason = game.check ? game.check(entry) : null;
  if (reason) return bad(reason);
  return { entry };
}

// ---------- endpoints ----------

async function top(request, url, db, config) {
  const id = url.searchParams.get('game');
  if (!id) return json(request, config, 400, { error: 'game is missing' });
  if (!Object.hasOwn(config.games, id)) return json(request, config, 404, { error: 'unknown game' });
  const asked = url.searchParams.get('limit');
  const n = asked !== null && /^-?\d{1,9}$/.test(asked) ? Number(asked) : config.topDefault;
  const limit = Math.min(config.topMax, Math.max(1, n));
  const [rows, total] = await db.batch([
    db.prepare(SQL.top).bind(id, limit),
    db.prepare(SQL.total).bind(id),
  ]);
  return json(request, config, 200, { entries: rows.results, total: total.results[0]?.players ?? 0 },
    { 'cache-control': `public, max-age=${config.topMaxAge}` });
}

async function tooMany(request, db, config, entry, error, seconds) {
  const mine = await db.prepare(SQL.standing).bind(entry.game, entry.id, config.rankScanMax).first();
  const retryAfter = Math.max(1, Math.ceil(seconds));
  return json(request, config, 429, { error, rank: mine?.rank ?? null, best: mine?.best ?? null, retryAfter }, { 'retry-after': String(retryAfter) });
}

async function submit(request, db, config, now) {
  const text = await readBody(request, config.maxBody);
  if (text === null) return json(request, config, 413, { error: `the body is over ${config.maxBody} bytes` });
  let body;
  try { body = JSON.parse(text); } catch { return json(request, config, 400, { error: 'the body is not JSON' }); }
  const checked = validate(body, config);
  if (!checked.entry) return json(request, config, checked.status, { error: checked.error });
  const e = checked.entry;

  // First the player's row and one submit from the IP's allowance (one round trip, and no write when the
  // submit is not going to be accepted) ...
  const ip = await hashIp(request.headers.get('cf-connecting-ip') || 'unknown', config.ipSalt);
  const idCutoff = now - config.idCooldownMs;
  const [mine, taken] = await db.batch([
    db.prepare(SQL.mine).bind(e.game, e.id),
    db.prepare(SQL.takeIp).bind(ip, now, e.game, e.id, idCutoff, now - config.ipWindowMs, config.ipMax, e.score, e.name),
  ]);
  const old = mine.results[0];
  // Nothing new (same name, a score that is not higher): answer the standing and write nothing. A game that
  // sends its score on a timer then costs no database writes, which are the scarce thing on the free plan.
  if (old && old.score >= e.score && old.name === e.name) {
    const { rank, best } = await db.prepare(SQL.standing).bind(e.game, e.id, config.rankScanMax).first();
    return json(request, config, 200, { rank, best });
  }
  // The rate limits: 429, with the current rank.
  if (old && old.seen_at > idCutoff) return tooMany(request, db, config, e, 'one submit per player every few seconds', (old.seen_at + config.idCooldownMs - now) / 1000);
  if (!taken.results.length) return tooMany(request, db, config, e, 'too many submits from this address', config.ipWindowMs / 1000);

  // ... then the write and the new standing, as one transaction.
  const [, wrote, , standing] = await db.batch([
    db.prepare(SQL.countPlayer).bind(e.game, e.id),
    db.prepare(SQL.upsert).bind(e.game, e.id, e.name, e.score, e.toys, e.secrets, e.holos, e.time, e.won, now, idCutoff),
    db.prepare(SQL.forgetIps).bind(now - config.ipWindowMs),
    db.prepare(SQL.standing).bind(e.game, e.id, config.rankScanMax),
  ]);
  // No row written: another submit of the same player got in between the two steps.
  if (!wrote.results.length) return tooMany(request, db, config, e, 'one submit per player every few seconds', config.idCooldownMs / 1000);
  const { rank, best } = standing.results[0];
  return json(request, config, 200, { rank, best });
}

// The whole request logic. db is a D1 database (or anything with prepare().bind().first() and batch());
// now is the time in Unix milliseconds. Every answer, errors included, is JSON with the CORS headers.
export async function handle(request, db, config = CONFIG, now = Date.now()) {
  try {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...corsHeaders(request, config),
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '86400',
        },
      });
    }
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
    const route = { '/': ['GET'], '/top': ['GET'], '/submit': ['POST'] }[path];
    if (!route) return json(request, config, 404, { error: 'not found' });
    if (!route.includes(request.method)) return json(request, config, 405, { error: 'method not allowed' }, { allow: `${route[0]}, OPTIONS` });
    if (path === '/top') return await top(request, url, db, config);
    if (path === '/submit') return await submit(request, db, config, now);
    return json(request, config, 200, { ok: true, games: Object.keys(config.games) });
  } catch (err) {
    console.error('leaderboard error:', err?.stack || err);
    return json(request, config, 500, { error: 'server error' });
  }
}

export default {
  async fetch(request, env, ctx) {
    const config = env.IP_SALT ? { ...CONFIG, ipSalt: env.IP_SALT } : CONFIG;
    return handle(request, env.DB, config, Date.now());
  },
};
