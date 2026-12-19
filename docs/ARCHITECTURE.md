# Architecture

The contract between the modules of Gachapon Alley. Change it together with the code.
`GAME.md` is the design; this file is the wiring.

## Modules (`game/js/`)

| File | Owns | DOM? |
| --- | --- | --- |
| `data.js` | All content and numbers: `SERIES`, `TOYS`, `RARITY`, `ECON`, `SHOP`, `THEME`, `fmt`, `fmtTime`, `SAVE_KEY` | no |
| `logic.js` | The rules: `Game` (state, actions, time, saving) | no |
| `rng.js` | Seeded random numbers | no |
| `bot.js` | Playtest bot: `Bot.decide(game)` returns actions, `applyAction(game, a)` | no |
| `toykit.js` | SVG drawing kit for toys (outline, cel shading, faces) | no (strings) |
| `toys/<series>.js` | The 16 toy drawings of one series: `export default { toy_id: () => svgFragment }` | no (strings) |
| `toyart.js` | `toySVG(id, { holo, silhouette, cls })` string, `toyImage(id, opts)` `<img>` for canvas, `preloadToys()` | image part only |
| `scene.js` | The alley canvas: machines, capsules, the lucky cats, effects. Its parts: `scene_backdrop.js` (sky, buildings, signs), `scene_wall.js`, `scene_machine.js`, `scene_capsules.js`, `scene_fx.js`, `scene_util.js` | canvas |
| `audio.js` | All sound: synthesized effects and music (WebAudio, no files). Its parts: `audio_engine.js` (context, mix bus, settings), `audio_sfx.js` (effects), `audio_music.js` (the city pop loop) | WebAudio |
| `ui.js` | Everything HTML: top bar, machine strip, panels, tabs, modals, toasts, reveal cards. Its parts: `ui_dom.js` (helpers, icons), `ui_panels.js` (MACHINE, SHOP, ZUKAN), `ui_modals.js`, `ui_reveal.js` (GET! cards, banners) | yes |
| `leaderboard.js` | Talks to the score server (off while `LEADERBOARD_URL` is empty) | fetch |
| `main.js` | Boot, the loop, saving, input, wiring, `window.__pw` | yes |

Rules stay pure and Node-runnable: `data.js`, `logic.js`, `rng.js`, `bot.js`, `toykit.js`, `toys/*`, and `toySVG`.

## State (`game.s`, saved as JSON)

```js
{
  v: 1,
  yen, totalYen, pulls, playTime,          // numbers; playTime in seconds
  focus,                                    // index of the machine the player is looking at
  machines: [ { unlocked, helper, value, luck, pulls, since, yen } ],   // 8; since = pulls since the last SECRET; yen = all it ever paid
  toys: { [toyId]: { n, holo } },           // copies pulled, HOLO copies pulled; missing = never pulled
  shop: { sign, grip, twin, holo, feverTime, feverMult, bell, night },   // levels
  fever: { gauge, left },                   // gauge 0..100; left = seconds of FEVER remaining (0 = off)
  golden: { wait, left },                   // seconds until the next golden capsule; seconds it stays (0 = none)
  won, wonAt,                               // all 120 regular toys
  complete, completeAt,                     // all 128
  name,                                     // leaderboard name ('' = not set)
  stats: { cranks, manual, fevers, goldens, secrets, holos, offlineYen },   // manual = capsules from the player's own cranks
  records: { big, lucky },                  // big: { toy, yen, holo } | null, the capsule that paid most.
                                            // lucky: { toy, wait, odds, x } | null, the luckiest chance drop of an SSR, UR or SECRET:
                                            // a 1 in `odds` toy after `wait` capsules, x = odds / wait
}
```

## `Game` (logic.js)

Read:
`owned`, `regular`, `secrets`, `holos`, `sets`, `feverOn`, `score()`, `copies(id)`, `holoCopies(id)`, `stars(id)` (0..5), `nextStarAt(id)`,
`seriesOwned(i)`, `seriesComplete(i)`, `setsOf(i)` -> `{ set, full, rainbow, have, shiny, secret, secretShiny }`, `setMult()`, `report()` (what the STATS page shows: `{ byRarity, favorite, machines: [{ pulls, yen, perSec }], best }`), `toyValue(toy)`, `pullEV(i)`, `incomePerSec()`, `helperRate(i)`, `autoRate(i)`,
`chances(i)` (chance of each of the 16 toys in one capsule: what `pull()` rolls, and the only odds the page shows), `odds(i)` (long-run share of each toy with the secret meter folded in: for averages, not for display), `pityAt(i)` (pulls at which the secret meter guarantees a SECRET; progress is `s.machines[i].since`),
`collectionMult()`, `globalMult()`, `valueMult(level)`, `manualCapsules()`, `feverMult()`, `feverTime()`, `holoChance()`, `twinChance()`, `offlineCap()`,
`machineCost(i)`, `nextMachine()` (index or -1), `upgradeQuote(i, track, count)` -> `{ n, cost, maxed }` (count: number or `'max'`),
`trackMax(track)`, `shopCost(id)`, `shopMaxed(id)`, `cool` (seconds until the next manual crank).

Act (each returns truthy on success, and pushes events):
`crank()` (focused machine), `setFocus(i)`, `buyMachine(i)`, `buyUpgrade(i, track, count)`, `buyShop(id)`, `claimGolden()`.

Time: `step(dt)` for live play (dt <= 0.25 s). `fastForward(seconds, { cap, countPlay })` for offline time and hidden tabs: no per-capsule events, returns `{ seconds, yen, pulls, newToys, secrets }`.

Saving: `serialize(now)` -> text. `Game.load(text, seed)` -> `Game` or `null`; `game.savedAt` is the wall-clock ms of the save.

## Events (`game.events`, drained by main.js every frame)

| type | fields | when |
| --- | --- | --- |
| `crank` | `machine, manual, count` | a crank turned (by the player or a lucky cat); `count` capsules follow |
| `pull` | `machine, toy, rarity, holo, newHolo, yen, isNew, starUp, manual, pity, tag` | one capsule opened. `starUp` = new star count or 0. `tag: 'ten'` = part of a golden 10-pull |
| `unlock` | `machine` | a machine was bought |
| `upgrade` | `machine, track, level, n` | `track`: `helper`, `value` or `luck` |
| `shop` | `id, level` | a shop upgrade was bought |
| `fever` / `feverEnd` | `time, mult` / none | FEVER started / ended |
| `golden` / `goldenGone` | `life` / none | a golden capsule appeared / left unclaimed |
| `goldenClaim` | `kind, yen` | `kind`: `yen`, `fever` or `tenpull` |
| `set` | `machine, kind, mult` | a series finished a set. `kind`: `set` (its 15 regular toys), `full` (all 16), `rainbow` (all 16 in HOLO); `mult` = its yen multiplier (`SET_KINDS`, `SET_BONUS`, `SET_NAME` in logic.js) |
| `lucky` | `toy, wait, odds, x` | a new luckiest pull (`state.records.lucky`) |
| `win` | `time` | all 120 regular toys: the ending |
| `complete` | `time` | all 128: the true ending |

At full speed there can be a few hundred `pull` events a second. The scene and the sound must throttle: animate and play at most a handful per frame, always let rare ones through (`isNew`, `SSR` and up, `holo`, `starUp`).

## `Scene` (scene.js)

```js
const scene = new Scene(canvas, game);   // canvas is sized by CSS; the scene handles devicePixelRatio
scene.resize();        // after the canvas's CSS size changes
scene.handle(events);  // the same event list as above
scene.update(dt);      // seconds
scene.draw();
scene.hit(x, y);       // CSS pixels inside the canvas -> 'crank' | { machine: i } | null
scene.setGame(game);   // after a reset or an import
```
The scene reads `game.s` every frame (focus, unlocked, helper levels, fever, secret meter). It never changes the game.

Only the focused machine opens capsules (`pull` events of other machines are not animated; a `UR` or `SECRET` there flashes that machine's sign). A side machine at rest is drawn in two parts: its cabinet as a cached picture (`Machine.draw(..., 'base')`) and what moves on top every frame (`'live'`: capsules, dial, lights, cat). Sprites that are costly to make (capsule strips, toy pictures) are queued by `Scene.warm()` and made one per frame, the focused machine's first, so that looking at a machine for the first time does not stall a frame.

## `audio` (audio.js)

```js
audio.init();                  // call from any user gesture; safe to repeat
audio.handle(events, game);    // effects for game events (throttled)
audio.ui('click' | 'buy' | 'deny' | 'tab' | 'open' | 'close');
audio.set({ sfx, music, volume });   // booleans and 0..1; saved by audio.js under 'gachapon-alley.audio'
audio.get();                   // -> { sfx, music, volume }
```

## `ui` (ui.js)

```js
const ui = createUI({ game, scene, audio, actions });
ui.render();           // cheap: call every frame, it only touches the DOM when a value changed
ui.handle(events);     // toasts, reveal cards, banners, modals for win / set / unlock
ui.setGame(game);
ui.welcomeBack(summary);   // the fastForward() result after loading a save
```
`actions` (built by main.js, every one plays its sound and saves when needed):
`crank()`, `focus(i)`, `buyMachine(i)`, `upgrade(track, count)` (focused machine), `shop(id)`, `golden()`, `save()`, `reset()`, `exportSave()` -> text, `importSave(text)` -> bool, `setName(name)`.

## Page hooks (the smoke test and the bot click these; keep them)

| Selector | What |
| --- | --- |
| `body[data-ready="1"]` | set when boot is done |
| `#scene` | the canvas |
| `#crank` | the big CRANK button (Space does the same) |
| `#golden` | the golden capsule button, only in the DOM / visible while one is waiting |
| `[data-focus="i"]` | machine strip button of an unlocked machine |
| `[data-buy-machine="i"]` | buy button of the next locked machine |
| `[data-tab="machine" / "shop" / "zukan"]` | right panel tabs |
| `[data-upgrade="helper" / "value" / "luck"]` | upgrade buttons of the focused machine (MACHINE tab) |
| `[data-mult="1" / "10" / "max"]` | buy amount toggle |
| `[data-shop="<id>"]` | shop buttons (SHOP tab) |
| `#modal.on`, `[data-act="close"]` | the modal and its close / continue button |
| `[data-toy="<id>"]` | every toy picture (`toySVG` adds it) |
| `#btnStats`, `[data-act="stats"]`, `#modalCard [data-f="<name>"]` | the STATS button (top bar and ZUKAN) and the fields of its page (`caps`, `hand`, `records`, `machines`, `rarity`, ...) |
| `[data-act="pop-all" / "pop-ssr" / "pop-ur" / "pop-secret"]`, `[data-act="notes"]`, `#popSeg` | Settings: which toys get popups, and the switch for small notices. Kept by `ui_reveal.js` in `localStorage` under `gachapon-alley.popups` as `{ toys, notices }` (not in the game save); `fx.popups.wants(rarity)` and the `chatter` toast option apply it |
| `#mSet`, `#mSetName`, `#mSetTxt` | the set meter of the focused machine: the set it has and the next one |

`window.__pw = { game, actions, advance(seconds), save(), fresh() }`: `game` is a getter for the live `Game`; `advance` runs the rules forward in small steps (with events handled) so CI does not wait in real time.

URL parameters: `?seed=N` fixed random numbers, `?fresh=1` start a new game without reading the save, `?nosave=1` never write the save, `?mute=1` no sound.

## Saving (main.js)

- Key `SAVE_KEY` in `localStorage`. Written every 5 seconds, after every purchase, and on `visibilitychange` (hidden), `pagehide` and `beforeunload`.
- On boot: `Game.load`. If the save is older than 30 seconds, `fastForward(elapsed, { cap: game.offlineCap(), countPlay: false })` and show the welcome-back modal.
- A hidden tab stops `requestAnimationFrame`: a 1-second timer keeps time moving with `fastForward` while hidden, and any frame gap over 0.25 s is fast-forwarded too.
- `localStorage` can throw (private mode, blocked storage in an iframe): wrap every call, keep playing, tell the player once with a toast.
- Settings: export (text code), import, hard reset (asks twice).

## Leaderboard

`LEADERBOARD_URL` in `data.js` ('' = off; the interface hides the board). Server code in `server/` (Cloudflare Worker + D1).
`GET  {url}/top?game=gachapon-alley&limit=50` -> `{ entries: [{ name, score, toys, secrets, time }], total }`
`POST {url}/submit` `{ game, id, name, score, toys, secrets, holos, time }` -> `{ rank, best }`
`id` is a random player id kept in `localStorage`; one row per player, highest score wins.
