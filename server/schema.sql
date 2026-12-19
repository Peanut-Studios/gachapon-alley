-- Peanut leaderboard: the D1 (SQLite) schema. One database holds the boards of every game.
-- Safe to apply again: every statement is IF NOT EXISTS, nothing is dropped.
-- Apply:  npx wrangler d1 execute peanut-leaderboard --remote --yes --file=./schema.sql   (see README.md)

-- One row per player per game: the player's best score and the numbers shown next to it.
-- Times are Unix milliseconds. toys / secrets / holos / time / won are the stats that came with the best score;
-- a game that does not use one of them leaves it at 0.
CREATE TABLE IF NOT EXISTS scores (
  game       TEXT    NOT NULL,            -- game id, a key of GAMES in worker.js
  id         TEXT    NOT NULL,            -- the random player id the browser keeps
  name       TEXT    NOT NULL,            -- display name, already checked by the Worker
  score      INTEGER NOT NULL,            -- best score
  toys       INTEGER NOT NULL DEFAULT 0,
  secrets    INTEGER NOT NULL DEFAULT 0,
  holos      INTEGER NOT NULL DEFAULT 0,
  time       INTEGER NOT NULL DEFAULT 0,  -- seconds
  won        INTEGER NOT NULL DEFAULT 0,  -- 0 or 1
  created_at INTEGER NOT NULL,            -- first submit
  updated_at INTEGER NOT NULL,            -- when the best score was set (ties: the earlier one ranks higher)
  seen_at    INTEGER NOT NULL,            -- last accepted submit (the per-player rate limit)
  PRIMARY KEY (game, id)
);

-- The board order. /top walks this index from the start and stops after `limit` rows;
-- the rank of a player is a short walk over the same index (never a sort, never a full scan).
CREATE INDEX IF NOT EXISTS scores_top ON scores (game, score DESC, updated_at, id);

-- How many players each board has, kept up to date by the Worker when a new player is added,
-- so that /top never has to count the rows (a COUNT(*) reads every row, and D1 bills rows read).
CREATE TABLE IF NOT EXISTS boards (
  game    TEXT PRIMARY KEY,
  players INTEGER NOT NULL
);

-- Per-IP rate limit: accepted submits in the current window. ip_hash is a salted SHA-256 of the
-- CF-Connecting-IP header: no raw IP address is stored. The Worker deletes a row once its window is over
-- (with the next accepted submit).
CREATE TABLE IF NOT EXISTS rate_limits (
  ip_hash      TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL
);
