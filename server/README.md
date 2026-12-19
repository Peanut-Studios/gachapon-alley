# Peanut leaderboard

One small score server for all of the studio's games: a Cloudflare Worker (`worker.js`, no dependencies) with a D1 (SQLite) database (`schema.sql`), on the free plan. The first game on it is Gachapon Alley.

| Request | Answer |
| --- | --- |
| `GET /` | `{ ok: true, games: [...] }` |
| `GET /top?game=<id>&limit=<1..100>` | `{ entries: [{ name, score, toys, secrets, time }], total }`, best first (ties: the earlier score first). `limit` defaults to 50. Browsers may reuse the answer for 15 seconds. |
| `POST /submit` with `{ game, id, name, score, toys, secrets, holos, time, won }` | `{ rank, best }`: the player's best score and its row on the board (1 = first). |

Errors are `{ error }` with status 400 (bad request), 404 (unknown game or path), 405, 413 (body over 2 KB), 429 (too many submits; it still carries `rank` and `best`) or 500.

What a game's client should know:

- One row per `(game, id)`. A submit adds the player, or renames them and, when the score is higher, replaces the score and its stats.
- A player gets one accepted submit per 10 seconds, an IP address 30 per 10 minutes. Send a score when it went up (or the name changed), not more than about once a minute. Do not send on a blind timer.
- A submit that brings nothing new (same name, score not higher) is answered with `rank` and `best` and writes nothing. It is the cheap way to ask "what is my rank now".
- `rank` is exact down to row 1000. Further down it is 1001: show it as "1000+". (`rankScanMax` in `worker.js`.)
- Names: 1 to 12 characters of `A-Z a-z 0-9`, space, `-`, `_`. A name from the small blocklist is stored as `PLAYER`.
- `id`: 8 to 64 characters of `A-Z a-z 0-9 _ -`, random, kept by the browser. Anything shorter (such as a fixed fallback like `anon`) is refused.
- The browser computes the score, so a determined cheater can always send a made-up score that passes the checks. The checks keep the board sane; the rest is "Delete a cheater's row" below.

## Test it here

```
node tests/leaderboard.mjs
```

It runs the Worker's request logic in Node against a real SQLite (Node 22's `node:sqlite`) loaded with `schema.sql`. It needs no Cloudflare account. It ends with `LEADERBOARD PASS`.

## Deploy

For a person or an agent on a Linux PC with Node, where `npx wrangler login` was already done. Every command runs in this `server/` directory.

1. Create the database:

   ```
   cd server
   npx wrangler d1 create peanut-leaderboard
   ```

   It prints a `d1_databases` block with a `"database_id"`. If it asks "Would you like Wrangler to add it on your behalf?", answer **no**: the binding is already in `wrangler.jsonc`, only the id is missing. (`npx wrangler d1 list` lists your databases again later.)

2. Paste the id into `wrangler.jsonc`, in place of `PASTE-THE-DATABASE-ID-HERE`. By hand, or:

   ```
   sed -i 's/PASTE-THE-DATABASE-ID-HERE/<the id>/' wrangler.jsonc
   ```

   Check that `d1_databases` still has exactly one entry and that its `"binding"` is `"DB"`.

3. Apply the schema to the remote database (`--remote` matters: without it wrangler writes to a local test database; `--yes` skips the confirmation):

   ```
   npx wrangler d1 execute peanut-leaderboard --remote --yes --file=./schema.sql
   ```

4. Deploy:

   ```
   npx wrangler deploy
   ```

   It prints the Worker's address, `https://peanut-leaderboard.<your-subdomain>.workers.dev`. (On an account that never used Workers it first asks you to pick the `workers.dev` subdomain.)

5. Test it with a submit and a top (put your address in the first line):

   ```
   URL=https://peanut-leaderboard.<your-subdomain>.workers.dev

   curl -s -X POST "$URL/submit" -H 'content-type: application/json' \
     -d '{"game":"gachapon-alley","id":"deploy-test-0001","name":"TEST","score":10,"toys":5,"secrets":0,"holos":0,"time":60,"won":false}'
   # {"rank":1,"best":10}

   curl -s "$URL/top?game=gachapon-alley&limit=5"
   # {"entries":[{"name":"TEST","score":10,"toys":5,"secrets":0,"time":60}],"total":1}
   ```

   Then remove the test row:

   ```
   npx wrangler d1 execute peanut-leaderboard --remote --yes --command "DELETE FROM scores WHERE game = 'gachapon-alley' AND id = 'deploy-test-0001'; UPDATE boards SET players = (SELECT COUNT(*) FROM scores WHERE game = 'gachapon-alley') WHERE game = 'gachapon-alley';"
   ```

6. Turn the board on in the game: in `game/js/data.js` set

   ```js
   export const LEADERBOARD_URL = 'https://peanut-leaderboard.<your-subdomain>.workers.dev';
   ```

   (no `/` at the end), commit it together with the filled-in `server/wrangler.jsonc` (a database id is not a secret) and ship the game as usual.

Optional, any time later:

- A private salt for the IP hashes (otherwise the salt is the one written in `worker.js`): `npx wrangler secret put IP_SALT`, then type any long random text. The Worker picks it up on its own.
- Live logs: `npx wrangler tail`.
- After changing `worker.js`: `npx wrangler deploy` again. The schema only needs applying again when `schema.sql` changed (it is safe to repeat).

## Add a second game

1. In `worker.js`, add an entry to `GAMES`:

   ```js
   'my-game': {
     maxScore: 9999,                   // the highest score the rules allow
     fields: { time: TEN_YEARS },      // the stats it sends: any of toys, secrets, holos, time, each 0..max
     // check(e) { return e.score > e.time * 10 ? 'too fast' : null; },   // optional plausibility rule
   },
   ```

2. `npx wrangler deploy`. No database change: every game uses the same tables, and its rows carry its game id.
3. The game posts `{ game: 'my-game', id, name, score, ...its fields }` and reads `/top?game=my-game`. Stats it does not list are stored as 0. If it runs somewhere else than itch.io, add its origin to `CONFIG.origins`.

## Delete a cheater's row

Look at the top of the board with the player ids:

```
npx wrangler d1 execute peanut-leaderboard --remote --command "SELECT id, name, score, toys, secrets, holos, time, won, datetime(updated_at / 1000, 'unixepoch') AS at FROM scores WHERE game = 'gachapon-alley' ORDER BY score DESC LIMIT 20"
```

Delete the row and correct the player count (`total` in `/top` comes from the `boards` table, so always run both statements):

```
npx wrangler d1 execute peanut-leaderboard --remote --yes --command "DELETE FROM scores WHERE game = 'gachapon-alley' AND id = '<the id>'; UPDATE boards SET players = (SELECT COUNT(*) FROM scores WHERE game = 'gachapon-alley') WHERE game = 'gachapon-alley';"
```

The same browser can submit again later. There is no ban list: if somebody keeps coming back, tighten the game's `check` in `worker.js` instead.

## Free plan limits, and why this stays below them

Looked up on 2026-12-19:

| Limit (free plan) | Per day | Resets |
| --- | --- | --- |
| Workers requests | 100,000 | midnight UTC |
| D1 rows read | 5 million | 00:00 UTC |
| D1 rows written | 100,000 | 00:00 UTC |

Also: 10 ms of CPU time per request, 50 D1 queries per request, 5 GB of D1 storage, 10 databases. Past the request limit Cloudflare answers with its error 1027; past a D1 limit the queries fail and the Worker answers 500 until the reset. Either way only the board is off for the rest of the day; the games do not need it to run.

What one request costs (rows are estimates: D1 counts every row a statement touches, index entries included, and its exact accounting is not something this repo can test):

| Request | D1 queries | Rows read | Rows written |
| --- | --- | --- | --- |
| `GET /` , a refused submit (400, 404, 413) | 0 | 0 | 0 |
| `GET /top` | 2 | `limit` to 2 x `limit`, + 1 | 0 |
| submit, nothing new | 3 | about 3 + the player's rank (at most 1000) | 0 |
| submit, 429 | 3 | the same | 0 |
| submit, accepted | 6 | the same + a few | 4 to 8 |

- Nothing ever scans a whole table or sorts: `/top` and the rank walk the `scores_top` index from the top (the test checks the query plans), `total` is a counter in `boards` and not a `COUNT(*)`, and the rank walk stops after 1000 rows.
- Bad requests are refused before the database is touched.
- Rows written: 100,000 a day is about 12,000 accepted submits. That is why a player is limited to one accepted submit per 10 seconds, an address to 30 per 10 minutes, and why a submit with nothing new writes nothing.
- Rows read: a submit reads about as many rows as the player's rank, so 5 million a day is 50,000 submits on a board of 200 players (average rank 100), and never fewer than 5,000 on a board of any size (the walk stops at 1000).
- A busy day for a small itch.io game: 50 players, on a board of 300 players in all, each opening the board 10 times and sending 20 scores. That is 1,500 requests (1.5% of the limit), at most 8,000 rows written (8%) and about 350,000 rows read (7%: 500 boards x 101 rows + 1,000 submits x 303 rows, as if every player were last).
- If a game takes off, rows read are the number to watch (the D1 database's metrics in the Cloudflare dashboard), because they grow with submits x board size. The two knobs: make the game submit less often, or lower `rankScanMax` in `worker.js`.

Nobody can be stopped from sending 100,000 requests in a day with a script. That only switches the board off until midnight UTC; the games do not need it to run.

## What is stored

`scores`: per game and player id, the name, best score, its stats and three timestamps. `boards`: the player count per game. `rate_limits`: per IP address a salted SHA-256 hash, the start of its 10 minute window and a count; never the address itself, and the row is deleted by the first accepted submit after the window is over.

## Docs checked (2026-12-19)

Read through a fetch tool that served copies from November and December 2026:

- [D1: Getting started](https://developers.cloudflare.com/d1/get-started/): `npx wrangler d1 create`, the `d1_databases` block, `d1 execute --remote --file`, `npx wrangler deploy`.
- [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/): `wrangler.jsonc` is the recommended format; `name`, `main`, `compatibility_date` are required; `binding`, `database_name`, `database_id`; `workers_dev`.
- [Wrangler commands: D1](https://developers.cloudflare.com/workers/wrangler/commands/d1/): `d1 create`, `d1 execute` (`--command`, `--file`, `--local` is the default, `--remote`, `--yes`), `d1 list`.
- [Wrangler commands: Workers](https://developers.cloudflare.com/workers/wrangler/commands/workers/): `deploy`, `secret put`, `tail`.
- [D1 Worker API: prepared statements](https://developers.cloudflare.com/d1/worker-api/prepared-statements/), [D1 database](https://developers.cloudflare.com/d1/worker-api/d1-database/), [return object](https://developers.cloudflare.com/d1/worker-api/return-object/): `prepare().bind()`, `?NNN` parameters, `first()` (null when there is no row), `batch()` (one transaction, an array of results with `.results`).
- [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/): the numbers above.
- itch.io: games in the page run in a frame served from `https://html-classic.itch.zone` (named in a browser error in [this 2025 thread](https://itch.io/t/4956331/-securityerror-failed-to-read-a-named-property-constructor-from-window-blocked-a-frame-with-origin-httpshtml-classicitchzone-from-accessing-a-cross-origin-frame)), or from `https://html.itch.zone` when "SharedArrayBuffer support" is ticked ([itch.io's announcement](https://itch.io/t/2025776/experimental-sharedarraybuffer-support)). Both are in `CONFIG.origins`, with `https://<user>.itch.io`, `http://localhost:*` and `http://127.0.0.1:*`.

Not verified (nothing here can reach Cloudflare, so the Worker has never run on the real D1):

- What `wrangler deploy` prints and the `workers.dev` subdomain question in step 4 (the doc page does not show the output).
- What the "add it on your behalf" question in step 1 does to a config that already has the binding; that is why the step says to answer no.
- That D1's SQLite accepts the two upsert statements (`INSERT ... ON CONFLICT ... DO UPDATE ... RETURNING`). The D1 docs mention `RETURNING` but not upserts; both are plain SQLite (3.35 and newer) and pass on SQLite 3.54 in the test. If step 5's submit answers `{"error":"server error"}`, run `npx wrangler tail`, repeat the curl, and read the SQL error.
- How D1 counts the rows of these statements (the table above is an estimate).
- If the board does not load inside the itch.io page, open the browser console there: a CORS error names the origin the game really runs from. Add it to `CONFIG.origins` and deploy again.
