# Game repo rules

This repo is one small game made from the studio web template (`MiBingy/web-game-template`). Read `GAME.md` first: it is the design and the scope.

## Scope
- z asked for this game to be big and good (2026-12-18): one core verb (crank), a 1 to 3 minute "save up, buy, new toys" loop, inside a long collection (8 machines, 128 toys, secrets, a leaderboard). `GAME.md` is the scope.
- Cut features before cutting polish. If it is not in `GAME.md`, it is out of scope.
- `docs/ARCHITECTURE.md` is the contract between modules (state shape, events, page hooks). Change it together with the code.

## Stack and layout
- Plain JavaScript ES modules, HTML and CSS. No bundler, no framework, no build step: `game/` is the web build.
- `game/index.html` the page, `game/css/style.css` the interface, `game/js/` code, `game/assets/fonts` fonts, `tests/` the playtest, `tools/` scripts, `server/` the leaderboard Worker.
- Keep the rules pure and runnable in Node (`data.js`, `logic.js`, `bot.js`, `toykit.js`, `toys/*`: no DOM). Drawing lives in `scene.js`, sound in `audio.js`, the page in `index.html`, `ui.js` and `main.js`.
- `window.__pw` and the page hooks listed in `docs/ARCHITECTURE.md` are what the browser smoke test clicks. Keep them working.
- Progress is saved in `localStorage` (`SAVE_KEY`). Never break old saves: `Game.load` repairs missing fields, so add new state with a default there.

## Look (this game: Heisei-retro Tokyo arcade, NOT pixel art; z asked for a distinct style per game)
- Tokyo / anime / retro arcade: a neon back alley at night, candy pink, cyan and yellow on deep indigo, katakana labels, chunky outlined panels with hard offset shadows, like a 90s game-center flyer.
- Fonts: Dela Gothic One for headings, buttons and big numbers, DotGothic16 for body text and small numbers (`tools/fonts.py` respaces its narrow Latin letters, so words do not fall apart: z asked for that). Both are subset to the characters in use: after adding Japanese text run `python3 tools/fonts.py` (verify fails if a character is missing).
- The alley is a full-resolution canvas drawn in code (`scene.js`). Toys are code-drawn SVG vinyl figures (`toykit.js`, `toys/*.js`): follow `docs/TOYS.md`, and look at `node tools/toysheet.mjs <series>` output before calling a toy done.
- No image files and no audio files: art is code, sound is synthesized (WebAudio).
- Colors: the `:root` variables in `style.css`, plus `THEME` and each series' colors in `data.js`.
- Every asset not made in this repo gets a line in `CREDITS.md` with its source and license. No asset without a known license.

## Done means
- `tools/verify.sh` passes: syntax check, the font check, the playtest (rules and bot runs), the web build (under 10 MB) and the browser smoke test, where the bot plays a whole run by clicking the real interface with no script errors.
- Look at the screenshots in `build/screens/` before calling a visual change done.
- The playtest bot (`game/js/bot.js`) still plays the real mechanic. When the mechanic changes, update the bot and keep (or add) checks. Never delete a check to get green.
- `itch/cover.png` (630x500) is up to date: run `node tools/cover.mjs` after art changes. The studio PC uploads it to itch.io by itself within 15 minutes of the change reaching `main`, so never ask the person to upload it.
- `itch/embed.json` holds the itch.io embed size (default 1280x720). Keep it matching the game's layout; the studio PC applies it to the itch.io page automatically.
- `itch/page.json` is the itch.io store page: `tagline`, `genre` (action, adventure, puzzle, platformer, shooter, simulation, strategy, survival, rpg, other, ...), up to 10 `tags` (itch.io tag slugs people search, such as `roguelite` or `pixel-art`; not the genre or platform) and `description` (blank lines split paragraphs, `## ` starts a heading, `- ` lines make a list). Write it from `GAME.md` and replace the SAMPLE text. The studio PC applies it automatically.
- `itch/devlog/YYYY-MM-DD-short-name.md` tells players about an update. Add one in the same change whenever the game is public on itch.io and a player would notice what is new or fixed. Leave it out for internal, docs or store page work and before the game is public. The studio PC publishes it as an itch.io devlog by itself once that build is live, so never post by hand. The file starts with a `---` line, `title: ...`, `type: general` (`major` only for real new content, never for fixes) and another `---` line, then the text (same markup as the `page.json` description, plus `**bold**`). Keep it short and in plain words for players: what changed and what they had complained about. Only claim what this update contains and you have checked, and name known problems that are still open. One file per update; a posted file is never posted again.
- Work on a `claude/*` branch and push it. A green build of the branch ships it: `automerge.yml` merges its PR, or opens one itself (or merges the branch straight into main) when none is open, and `main` auto-ships to itch.io. Open a PR when your session can; it is fine if it cannot. Never ask the person to click or merge. To keep a branch from shipping, open it as a draft PR or label its PR `hold`.

## Git
- Small commits with plain messages. PR description: what changed, how it was verified (paste the playtest output).

## Balance
- `node tools/balance.mjs [activity] [seed] [hours]` prints a bot game's timeline; `node tools/sweep.mjs <ratio...>` compares value ratios between machines. The playtest pins the pace (the bot reaches the ending in 20 to 80 minutes).
