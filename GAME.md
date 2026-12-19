# Game design: Gachapon Alley

z asked for an idle gachapon game with a Tokyo / anime / retro arcade feel, sound, saved progress, 128 toys with
some REALLY rare ones, and a leaderboard (2026-12-18). No size limit: make it good.

- **Title:** Gachapon Alley (ガチャポン横丁)
- **One-line pitch:** Crank capsule machines in a neon Tokyo back alley until you own every toy.
- **Core mechanic (the one verb):** crank. Every crank drops a capsule; every capsule holds a toy and pays yen.
- **Loop:** crank the machine, watch the capsule pop, bank the yen. Spend yen on lucky cats that crank for you, on
  better capsules and luck charms, on shop upgrades, and on the next machine. Each loop of "save up, buy, new toys"
  takes 1 to 3 minutes; the whole alley takes about an hour, and the secrets take days of idling.
- **Goal:** collect all 120 regular toys (the ending, 30 to 60 minutes of active play). The 8 SECRET toys
  (1 in 250,000, with a secret meter that guarantees one) are the long chase: 128 of 128 is the true ending.
- **Machines:** 8, opened in order, one capsule series each: Sushi Neko, Daruma Gang, Konbini Snacks, Pocket Kaiju,
  Yokai Parade, Retro Arcade, Mecha Buddies, Moon Usagi.
- **Toys:** 16 per series: 5 N, 4 R, 3 SR, 2 SSR, 1 UR (1 in 1,000), 1 SECRET. Every toy can also come out HOLO
  (1%, up to 5%), worth x10. Copies turn into stars (1, 5, 25, 100, 500 copies), which raise that toy's value.
- **Collection bonuses:** +1% yen per different toy, +1% per HOLO toy, x1.5 per SECRET, and three sets per machine,
  each on top of the last (z, 2026-12-19: a bigger bonus for "every pull", then "every pull shiny", and they "need to
  be good" because the SECRET is so hard): SET x1.2 (the 15 regular toys), FULL SET x2 (all 16, the SECRET too),
  RAINBOW SET x5 (all 16 in HOLO, which takes about 20 SECRETs from that machine). The set meter in the MACHINE tab
  always shows the next one.
- **Per machine:** Lucky Cat (cranks for you, up to 15 a second; each machine has its own cat, dressed for its
  series), Premium Capsules (value, x2 every 10 levels), Lucky Charm (better odds, a shorter secret meter: a full
  charm about doubles the UR odds, from 1 in 990 to 1 in 464, and takes the secret meter from 500K to 300K capsules).
  Every odds number on the page (charm row, its hover text, secret meter, toy card, luckiest pull) is the chance of
  one capsule, from `Game.chances()`: the hover lists R, SR, SSR, UR, SECRET and the meter, now and after buying.
- **Shop (all machines):** Neon Sign, Power Grip, Twin Capsules, Holo Foil, Long Fever, Fever Lights, Lucky Bell, Night Shift.
- **FEVER:** your own cranks fill a gauge (the cats add a trickle). Full gauge = 12 seconds of x3 yen on every machine (not only the one on stage), lights and faster music.
- **Golden capsule:** turns up every minute or two and waits 18 seconds. Click it: a pile of yen, instant FEVER, or a
  10-pull that ends on an SR or better.
- **Idle:** the cats keep cranking in a hidden tab and while the game is closed (2 hours, up to 24 with Night Shift).
- **Saving:** automatic, in the browser (`localStorage`), every 5 seconds and on every purchase. Export / import a save
  code, and a reset, in Settings.
- **Popups (z, 2026-12-19: "an option to minimize/customize the number of popups", "i only want to be informed about
  mega rare"):** two rows in Settings. POPUPS picks which toys get a GET! card, a banner or a notice: ALL (every new
  toy, and SSR or better), SSR+, UR+ or SECRET only. NOTICES switches the small messages for FEVER, golden capsules
  and new stars; off keeps only the big news (sets, records, new machines) and answers to your own clicks. The choice
  is saved in the browser with the sound settings, and changes nothing about the rules.
- **Leaderboard:** collector score (rarity points x stars, more for HOLO), with a name. Needs the score server in
  `server/`; the board is hidden while `LEADERBOARD_URL` is empty.
- **Controls:** click or tap the crank (or the big CRANK button); hold to keep cranking. Space = crank, 1 to 8 = machine.
- **Screen (1280x720, no scrolling):** top bar (yen, yen per second, toys, score, sound, settings); the alley on the
  left (canvas: the focused machine big, its neighbors to the sides, FEVER gauge and CRANK button over it, the machine
  strip under it); on the right a panel with tabs: MACHINE (the 16 toys of this series, secret meter, 3 upgrades),
  SHOP, ZUKAN (the whole collection). Modals: toy card, welcome back, ending, settings, stats, leaderboard.
- **STATS page (z, 2026-12-19):** a button in the top bar and in the ZUKAN. Time played, capsules (by hand and by
  cats), cranks, yen earned, FEVERs, golden capsules, HOLO pulls, sets; three records with the toy's picture: the
  LUCKIEST PULL (an SSR, UR or SECRET that dropped by chance, its odds against the capsules it took, such as "1 in
  234K, and it came after only 50 capsules: x4,690 luck"; a new record of x3 or more also gets a toast), the BIGGEST
  CAPSULE and the MOST PULLED toy; a table of the machines (capsules, yen paid, share, yen per second) with a crown
  on the one that has paid the most; and how often each rarity really came out.
- **Art:** night alley, neon signs, lanterns and capsule machines drawn in code on a full-resolution canvas; toys are
  code-drawn SVG vinyl figures with thick outlines and anime eyes (`docs/TOYS.md`). Heisei-retro arcade flyer interface:
  candy pink, cyan and yellow on deep indigo, chunky outlined panels with hard shadows, katakana labels.
- **Juice:** capsules tumble in the machine and bounce out, pop with confetti, floating yen, the crank spins, rarity
  flashes and jingles, "NEW!" reveal cards, FEVER strobes, golden capsule sparkle, a chiptune city-pop loop.
- **Out of scope:** prestige / rebirth, trading, real-money anything, accounts, more than 8 machines, story.
- **Playtest bot:** cranks the best machine, takes golden capsules and buys whatever pays back fastest, at a
  person's pace. Checks: it finishes the 120 toys in 20 to 80 minutes, machines open in order with real waits, an idle
  player (no cranking) still progresses but slower, a player who buys nothing stays at machine one; plus rule checks
  for odds, the secret meter, stars, saving and offline time.

## What the stage shows
- Only the machine you are looking at opens capsules. The machines to the side keep turning their dials and
  tumbling their capsules (at full frame rate), with their cats beckoning.
- An ULTRA RARE on stage gets the banner. An ULTRA RARE from a machine to the side gets a small gold notice with
  the toy and the machine's name, and that machine's sign flashes. A SECRET always gets the banner.
- Speed: a lucky cat can crank 15 times a second. The dial, the capsules and the paw each show what the eye can
  follow (the dial tops out at two turns a second and trails a blur, the paw beckons about three times a second
  and leaves an after-image) instead of strobing.
