# Gachapon Alley (ガチャポン横丁)

An idle collecting game: crank capsule machines in a neon Tokyo back alley until you own every toy. 8 machines, 128 toys in six rarities, HOLO copies, lucky cats that crank for you, FEVER time, offline earnings and a ranking. `GAME.md` is the design, `docs/ARCHITECTURE.md` the contract between modules, `docs/TOYS.md` the guide for drawing toys.

Plain JavaScript modules, HTML and CSS: no engine, no build step, no image or audio files. The alley is a canvas drawn in code, the toys are SVG figures built in code, the sound is synthesized.

## Commands
```bash
npm run dev                      # serve game/ on http://127.0.0.1:8080/ (?seed=123 fixed game, ?fresh=1 new save, ?nosave=1, ?mute=1, ?board=mock)
node tests/playtest.mjs          # rule checks + the bot plays whole games
node tests/smoke.mjs             # the bot plays in Chromium by clicking; screenshots to build/screens
node tests/leaderboard.mjs       # the ranking server's rules, against an in-memory database
tools/verify.sh                  # everything above + the font check and the web build in build/web
node tools/cover.mjs             # itch.io cover to itch/cover.png, from tools/cover.html
node tools/toysheet.mjs sushi    # contact sheet of one series' toys to build/toys-sushi.png
node tools/scene_shots.mjs       # staged pictures of the alley to build/scene
node tools/catsheet.mjs          # the eight lucky cats in their beckon poses to build/cats.png
node tools/audio_check.mjs       # renders every sound and checks loudness and timing
node tools/balance.mjs           # a bot game's timeline; node tools/sweep.mjs compares machine value ratios
python3 tools/fonts.py           # re-subset the fonts after adding Japanese text (pip install fonttools brotli)
```
Playwright: `npm ci && npx playwright install chromium` (CI does this).

## Layout
- `game/`: the web build. `index.html`, `css/style.css` (colors in `:root`), `js/` (`data.js` content, `logic.js` rules, `bot.js` playtest bot, `scene*.js` the alley, `toykit.js` + `toys/` the toy art, `audio*.js` sound, `ui*.js` + `main.js` the page, `leaderboard.js` the ranking client), `assets/fonts`.
- `tests/`: `playtest.mjs` (Node), `smoke.mjs` (Chromium), `leaderboard.mjs` (the Worker).
- `tools/`: verify, ship, cover, fonts, balance and the art and sound harnesses.
- `server/`: the ranking server, a Cloudflare Worker with a D1 database. See `server/README.md`. The game hides the ranking while `LEADERBOARD_URL` in `data.js` is empty.
- `itch/`: `cover.png`, `embed.json` (1280x720) and `page.json` (store text), applied to the itch.io page by the studio PC.

## Shipping
Push a `claude/*` branch. A green build merges itself into `main`, and `main` ships to itch.io.
