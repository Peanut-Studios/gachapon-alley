// Content and numbers for Gachapon Alley. Pure data: no DOM, runs in Node.
// The rules that use these live in logic.js. docs/ARCHITECTURE.md describes the shapes.

export const SAVE_KEY = 'gachapon-alley.save.v1';
export const GAME_ID = 'gachapon-alley';
// Score server (server/ in this repo, a Cloudflare Worker). Empty = the leaderboard is hidden.
export const LEADERBOARD_URL = '';

// Colors shared by the canvas (scene.js), the toy art and the cover. The interface colors are the :root variables in style.css.
export const THEME = {
  ink: '#1b1033', night: '#140b2e', night2: '#2a1458', dusk: '#5b2a86',
  pink: '#ff3d8b', hot: '#ff2e63', cyan: '#2de2e6', yellow: '#ffe14d', lime: '#9dff5a',
  cream: '#fff6e0', white: '#ffffff', purple: '#9b5cff', orange: '#ff9a3d', red: '#ff4b4b', blue: '#3d7bff',
};

// Rarity tiers. weight = base chance (in %) of ONE toy of that tier; value = payout multiplier; points = leaderboard score.
export const RARITY = {
  N: { id: 'N', label: 'N', name: 'Normal', jp: 'ノーマル', weight: 13, value: 1, points: 1, color: '#9fb0d0' },
  R: { id: 'R', label: 'R', name: 'Rare', jp: 'レア', weight: 6, value: 3, points: 2, color: '#2de2e6' },
  SR: { id: 'SR', label: 'SR', name: 'Super Rare', jp: 'スーパーレア', weight: 2.5, value: 10, points: 5, color: '#9dff5a' },
  SSR: { id: 'SSR', label: 'SSR', name: 'Double Super Rare', jp: 'ダブルスーパーレア', weight: 1.2, value: 40, points: 15, color: '#ffe14d' },
  UR: { id: 'UR', label: 'UR', name: 'Ultra Rare', jp: 'ウルトラレア', weight: 0.1, value: 100, points: 60, color: '#ff9a3d' },
  SECRET: { id: 'SECRET', label: 'SECRET', name: 'Secret', jp: 'シークレット', weight: 0.0004, value: 2000, points: 500, color: '#ff3d8b' },
};
export const RARITY_ORDER = ['N', 'R', 'SR', 'SSR', 'UR', 'SECRET'];
// Every series has 16 toys in this order: 5 N, 4 R, 3 SR, 2 SSR, 1 UR, 1 SECRET.
export const SLOTS = ['N', 'N', 'N', 'N', 'N', 'R', 'R', 'R', 'R', 'SR', 'SR', 'SR', 'SSR', 'SSR', 'UR', 'SECRET'];
export const SECRET_SLOT = 15;

// One capsule series per machine. toys: [id suffix, name, flavor line] in SLOTS order.
const S = (id, name, jp, body, trim, capsules, toys) => ({
  id, name, jp, body, trim, capsules,
  toys: toys.map(([tid, tname, desc], k) => ({ id: `${id}_${tid}`, name: tname, rarity: SLOTS[k], desc })),
});
export const SERIES = [
  S('sushi', 'Sushi Neko', 'すしネコ', '#ff5a7a', '#ffe14d', ['#ff5a7a', '#ffe14d', '#ff9a3d'], [
    ['tamago', 'Tamago Neko', 'Sweet egg blanket, tied on with seaweed.'],
    ['kappa', 'Kappa Maki Neko', 'Wears a cucumber roll. Refuses to explain.'],
    ['salmon', 'Salmon Neko', 'Will trade the salmon for nothing.'],
    ['inari', 'Inari Neko', 'Tucked into a fried tofu sleeping bag.'],
    ['tekka', 'Tekka Maki Neko', 'Small roll, big opinions.'],
    ['ebi', 'Ebi Neko', 'The shrimp tail is its lucky charm.'],
    ['maguro', 'Maguro Neko', 'Prime cut. Knows it.'],
    ['tako', 'Tako Neko', 'Eight arms on its head, zero on its mind.'],
    ['anago', 'Anago Neko', 'Glazed, grilled and very relaxed.'],
    ['ikura', 'Ikura Neko', 'Carries exactly seven shiny pearls.'],
    ['uni', 'Uni Neko', 'Spiky outside, custard inside.'],
    ['tempura', 'Tempura Neko', 'Crunchy. Do not hug too hard.'],
    ['chef', 'Itamae Neko', 'Twenty years of training. Still eats the stock.'],
    ['wasabi', 'Wasabi Neko', 'Cries a little. Regrets nothing.'],
    ['otoro', 'Golden Otoro Neko', 'Served once a year, to nobody.'],
    ['emperor', 'Omakase Emperor', 'The whole menu, on one cat.'],
  ]),
  S('daruma', 'Daruma Gang', 'だるま団', '#e8342f', '#ffffff', ['#e8342f', '#ffffff', '#ffd23a'], [
    ['red', 'Classic Daruma', 'Falls down seven times, gets up eight.'],
    ['blue', 'Study Daruma', 'One eye filled in. Exams are next week.'],
    ['sleepy', 'Sleepy Daruma', 'Made a wish for five more minutes.'],
    ['matcha', 'Matcha Daruma', 'Bitter at first. Grows on you.'],
    ['lemon', 'Lemon Daruma', 'Sour face, sweet heart.'],
    ['sakura', 'Sakura Daruma', 'Blooms for one week, brags all year.'],
    ['punk', 'Punk Daruma', 'Rolls with the wrong crowd.'],
    ['snow', 'Snow Daruma', 'Technically a snowman. Do not tell him.'],
    ['sumo', 'Sumo Daruma', 'Undefeated. Impossible to push over.'],
    ['ninja', 'Ninja Daruma', 'You never saw it wobble.'],
    ['gold', 'Fortune Daruma', 'Solid luck, hollow inside.'],
    ['oni', 'Oni Daruma', 'Grew horns to look tough. It worked.'],
    ['samurai', 'Shogun Daruma', 'The helmet weighs more than he does.'],
    ['neon', 'Neon Daruma', 'Glows in the dark. Hums a little.'],
    ['galaxy', 'Galaxy Daruma', 'Both eyes filled. Every wish granted.'],
    ['seven', 'Lucky Seven Daruma', 'Seven colors, seven wishes, one jackpot.'],
  ]),
  S('konbini', 'Konbini Snacks', 'コンビニ', '#27c4a8', '#fff6e0', ['#27c4a8', '#ff8fb3', '#fff6e0'], [
    ['onigiri', 'Onigiri-kun', 'Filling unknown. Even to him.'],
    ['melonpan', 'Melon Pan', 'Contains no melon. Do not ask.'],
    ['pudding', 'Purin', 'Wobbles when nervous. Always nervous.'],
    ['sando', 'Egg Sando', 'Soft, square and always there for you.'],
    ['nikuman', 'Nikuman', 'A warm bun with a warm heart.'],
    ['taiyaki', 'Taiyaki', 'A fish full of red beans and dreams.'],
    ['dango', 'Dango Trio', 'Three friends on one stick.'],
    ['mochiice', 'Mochi Ice', 'Cold shoulder, soft everything else.'],
    ['milk', 'Ichigo Milk', 'Strawberry milk. Shake before hugging.'],
    ['ramune', 'Ramune Pop', 'The marble is the best part.'],
    ['ramen', 'Cup Ramen', 'Ready in three minutes. Gone in two.'],
    ['softcream', 'Matcha Swirl', 'Seven twists. Count them.'],
    ['bento', 'Deluxe Bento', 'Everything in its place. Even the plum.'],
    ['oden', 'Oden Pot', 'Simmering since the Showa era.'],
    ['parfait', 'Midnight Parfait', 'Only sold at 3 AM, to the worthy.'],
    ['yakisoba', 'Legendary Yakisoba Pan', 'Sold out since 1987. Until now.'],
  ]),
  S('kaiju', 'Pocket Kaiju', 'ポケ怪獣', '#4dbb3c', '#ffe14d', ['#4dbb3c', '#3d7bff', '#ff9a3d'], [
    ['leaf', 'Leafzilla', 'Stomps gardens. Waters them after.'],
    ['sea', 'Splashra', 'Terror of the bathtub.'],
    ['rock', 'Gorock', 'Has been napping since the Jurassic.'],
    ['sand', 'Sandon', 'Gets everywhere.'],
    ['puff', 'Puffgon', 'Mostly cloud. Slightly dragon.'],
    ['fire', 'Blazedon', 'Breath is spicy, not deadly.'],
    ['thunder', 'Voltara', 'Charges your phone if you ask nicely.'],
    ['toxic', 'Toxira', 'Purple, bubbly and misunderstood.'],
    ['moth', 'Mothling', 'Loves the lights of the big city.'],
    ['ice', 'Frostgon', 'Keeps the ice cream district cold.'],
    ['mecha', 'Mecha Leafzilla', 'Built to stop Leafzilla. They are friends now.'],
    ['twin', 'Twinhead', 'Two heads. They never agree on lunch.'],
    ['lava', 'Lavagon', 'The floor is him.'],
    ['crystal', 'Crystalon', 'Grows one new spike every hundred years.'],
    ['king', 'King Kaiju', 'Tokyo Tower is his back scratcher.'],
    ['zero', 'Kaiju Zero', 'Fell from space. Landed in a capsule.'],
  ]),
  S('yokai', 'Yokai Parade', '妖怪パレード', '#7a4bd6', '#ff9a3d', ['#7a4bd6', '#ff9a3d', '#2de2e6'], [
    ['lantern', 'Lantern Ghost', 'Sticks its tongue out at closing time.'],
    ['umbrella', 'Kasa Hopper', 'One leg, one eye, zero rain.'],
    ['kappa', 'Kappa', 'Will wrestle you for a cucumber.'],
    ['hitotsume', 'One-Eye Kozo', 'Stares. Wins every staring contest.'],
    ['nurikabe', 'Nurikabe', 'A wall. A friendly wall.'],
    ['tanuki', 'Tanuki', 'Pays in leaves. Check your change.'],
    ['kitsune', 'Kitsune', 'Guards the shrine. Steals the tofu.'],
    ['yuki', 'Yuki-Onna', 'Brings her own air conditioning.'],
    ['nekomata', 'Nekomata', 'Two tails. Twice the knocking things over.'],
    ['oni', 'Little Oni', 'Scared of beans.'],
    ['tengu', 'Tengu', 'Long nose, longer lectures.'],
    ['baku', 'Baku', 'Eats bad dreams. Burps good ones.'],
    ['raijin', 'Raijin', 'Plays the drums. Loudly. In the sky.'],
    ['fujin', 'Fujin', 'Keeps the wind in a bag.'],
    ['ninetail', 'Nine-Tail', 'Nine tails. Each one remembers a century.'],
    ['lord', 'Night Parade Lord', 'A hundred yokai walk behind him.'],
  ]),
  S('retro', 'Retro Arcade', 'レトロゲーム', '#3d7bff', '#ff3d8b', ['#3d7bff', '#ff3d8b', '#ffe14d'], [
    ['cart', 'Cartridge', 'Blow on it. It likes that.'],
    ['stick', 'Joystick', 'Down, down-forward, forward.'],
    ['token', 'Lucky Token', 'Good for one more try.'],
    ['floppy', 'Floppy Disk', 'Holds 1.44 megabytes of love.'],
    ['cassette', 'Mixtape', 'Side B is the good side.'],
    ['handheld', 'Pocket Player', 'Four shades of green. All of them perfect.'],
    ['crt', 'Tiny CRT', 'Hums the song of its people.'],
    ['gamepad', 'Gamepad', 'Player two has entered the game.'],
    ['vhs', 'VHS Tape', 'Be kind. Rewind.'],
    ['cabinet', 'Mini Cabinet', 'High score: AAA.'],
    ['boombox', 'Boombox', 'Plays city pop at night.'],
    ['crane', 'Crane Game', 'It let go on purpose. It always does.'],
    ['pachinko', 'Pachinko Pal', 'Ten thousand tiny silver friends.'],
    ['visor', 'Virtual Visor', 'The future, as seen from 1995.'],
    ['gold', 'Golden Cabinet', 'The kill screen is real.'],
    ['phantom', 'Phantom Cabinet', 'Nobody remembers installing it.'],
  ]),
  S('mecha', 'Mecha Buddies', 'メカバディ', '#e9eef7', '#ff4b4b', ['#e9eef7', '#ff4b4b', '#3d7bff'], [
    ['scout', 'Scout Unit', 'First to arrive. First to get lost.'],
    ['dozer', 'Dozer Unit', 'Pushes its luck. And everything else.'],
    ['diver', 'Diver Unit', 'Rated to the bottom of the koi pond.'],
    ['cargo', 'Cargo Unit', 'Carries the team. And the snacks.'],
    ['medic', 'Medic Unit', 'Fixes boo-boos up to 40 tons.'],
    ['ninja', 'Shinobi Unit', 'Runs silent. Beeps when happy.'],
    ['rocket', 'Rocket Unit', 'Launch first, aim later.'],
    ['drill', 'Drill Unit', 'Its drill will pierce the ceiling. Sorry.'],
    ['radar', 'Radar Unit', 'Hears you opening snacks from orbit.'],
    ['samurai', 'Samurai Frame', 'The blade is foam. The honor is real.'],
    ['angel', 'Seraph Frame', 'Wings sold separately. Just kidding.'],
    ['tank', 'Fortress Frame', 'Slow, heavy and always right behind you.'],
    ['dragon', 'Dragon Frame', 'Breathes fire. Runs on double-A batteries.'],
    ['phantom', 'Phantom Frame', 'Matte black. You never saw it.'],
    ['combiner', 'Dai-Gattai', 'Five robots in a trench coat.'],
    ['zero', 'Unit Zero', 'The prototype. Sealed away for a reason.'],
  ]),
  S('usagi', 'Moon Usagi', '月うさぎ', '#2b2a6b', '#ffe14d', ['#6d5cff', '#ffe14d', '#ff8fd0'], [
    ['mochi', 'Mochi Usagi', 'Pounds rice cakes on the moon.'],
    ['astro', 'Astro Usagi', 'One small hop for a bunny.'],
    ['comet', 'Comet Usagi', 'Always late, always fast.'],
    ['carrot', 'Carrot Usagi', 'Packed lunch for the long trip.'],
    ['crescent', 'Crescent Usagi', 'Sleeps on the moon like a hammock.'],
    ['alien', 'Alien Usagi', 'Comes in peace. Leaves with carrots.'],
    ['saturn', 'Saturn Usagi', 'Wears the ring. Liked it.'],
    ['rocket', 'Rocket Usagi', 'Three, two, one, hop.'],
    ['nebula', 'Nebula Usagi', 'Fluffy as a gas cloud.'],
    ['star', 'Star Idol Usagi', 'Sold out the Sea of Tranquility.'],
    ['hole', 'Void Usagi', 'Its tummy is a small black hole.'],
    ['sun', 'Solar Usagi', 'Too bright to look at. Wear shades.'],
    ['knight', 'Meteor Knight', 'Rides a falling star into battle.'],
    ['aurora', 'Aurora Usagi', 'Wears the northern lights as a scarf.'],
    ['kaguya', 'Princess Kaguya', 'Went home to the moon. Left you this.'],
    ['jade', 'Jade Rabbit', 'The one you see in the full moon.'],
  ]),
];

export const TOYS = SERIES.flatMap((s, si) => s.toys.map((t, ti) => Object.assign(t, { series: s.id, machine: si, index: ti })));
export const REGULAR_TOYS = TOYS.filter((t) => t.rarity !== 'SECRET').length; // 120: the goal of the game
export const TOY = Object.fromEntries(TOYS.map((t) => [t.id, t]));
export const TOTAL_TOYS = TOYS.length;

// ---------- economy ----------
export const ECON = {
  // Machine i: the price to open it, and the base yen of one of its N capsules (x6 per machine, from tools/sweep.mjs:
  // the bot reaches the ending in about 40 minutes, a person in about an hour).
  // Its upgrades are priced in units of machineCost / unitDiv (machine 0: 1 yen).
  machineCost: [0, 5e3, 150e3, 4.5e6, 150e6, 5e9, 150e9, 5e12],
  machineValue: [1, 6, 36, 220, 1300, 7800, 47e3, 280e3],
  unitDiv: 400,
  newBonus: 3, // the first copy of a toy pays this many times its value

  crankCooldown: 0.3, // seconds between manual cranks

  // Per-machine upgrade tracks. cost(level) = base * machineUnit * growth^level.
  helper: { base: 10, growth: 1.25, max: 30, rate: 0.5 }, // pulls per second per level
  value: { base: 40, growth: 1.5, step: 0.25, milestone: 10 }, // x(1 + step*level) and x2 every milestone levels
  luck: { base: 200, growth: 2.2, max: 10, R: 0.1, SR: 0.15, SSR: 0.2, UR: 0.2, SECRET: 0.05, pity: 500000, pityStep: 20000 }, // +weight per level; the secret meter guarantees a SECRET

  // Collection.
  starAt: [1, 5, 25, 100, 500], // copies needed for 1 to 5 stars
  starValue: [1, 1.25, 1.5, 2, 3],
  toyBonus: 0.01, // +1% yen for every different toy owned
  setBonus: 1.2, // x1.2 yen for every series with its 15 regular toys
  // The bigger sets, each on top of the one before (z, 2026-12-19: "those need to be good"):
  fullSetBonus: 2, // x2 for every series with all 16 toys: the 15 and its SECRET
  rainbowSetBonus: 5, // x5 for every series with all 16 in HOLO, the SECRET too
  secretBonus: 1.5, // x1.5 yen for every SECRET toy owned
  holoBase: 0.01, holoValue: 10, holoBonus: 0.01,

  // Fever: manual cranks (and a trickle from helpers) fill the gauge to 100.
  fever: { perCrank: 1.25, perHelperPull: 0.012, time: 12, mult: 3 },

  // Lucky capsule: a golden capsule that waits to be clicked.
  golden: { every: [75, 150], life: 18, yenSeconds: 90, tenPull: 10 },
};

// Global upgrades (the SHOP tab). cost(level) = base * growth^level.
export const SHOP = [
  { id: 'sign', name: 'Neon Sign', jp: 'ネオン', icon: 'sign', base: 500, growth: 2.3, max: 40, desc: '+10% yen from every capsule.', per: 0.1 },
  { id: 'grip', name: 'Power Grip', jp: 'グリップ', icon: 'grip', base: 100, growth: 25, max: 9, desc: '+1 capsule on every crank you turn yourself.', per: 1 },
  { id: 'twin', name: 'Twin Capsules', jp: 'ツイン', icon: 'twin', base: 5000, growth: 9, max: 10, desc: 'Lucky cats get +10% chance to drop two capsules at once.', per: 0.1 },
  { id: 'holo', name: 'Holo Foil', jp: 'ホロ', icon: 'holo', base: 2500, growth: 15, max: 8, desc: '+0.5% chance that a toy comes out HOLO (worth x10).', per: 0.005 },
  { id: 'feverTime', name: 'Long Fever', jp: 'ロング', icon: 'clock', base: 10000, growth: 200, max: 4, desc: 'FEVER lasts 3 seconds longer, on every machine.', per: 3 },
  { id: 'feverMult', name: 'Fever Lights', jp: 'ライト', icon: 'bulb', base: 100000, growth: 2000, max: 3, desc: 'FEVER pays one more multiple of yen, on every machine.', per: 1 },
  { id: 'bell', name: 'Lucky Bell', jp: 'すず', icon: 'bell', base: 15000, growth: 40, max: 5, desc: 'Golden capsules turn up 15% more often.', per: 0.15 },
  { id: 'night', name: 'Night Shift', jp: '夜勤', icon: 'moon', base: 12000, growth: 60, max: 4, desc: 'The lucky cats keep cranking longer while you are away.', hours: [2, 4, 8, 12, 24] },
];
export const SHOP_BY_ID = Object.fromEntries(SHOP.map((u) => [u.id, u]));

// Short number format used everywhere: 1,234 -> 1.23K -> 4.56M ...
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmt(n) {
  if (!Number.isFinite(n)) return '∞';
  if (n < 0) return `-${fmt(-n)}`;
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : `${Math.floor(n)}`;
  let u = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3));
  let m = n / 10 ** (u * 3);
  if (m >= 999.5 && u < UNITS.length - 1) { u += 1; m /= 1000; }
  return `${m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2)}${UNITS[u]}`;
}
export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m) return `${m}m ${String(r).padStart(2, '0')}s`;
  return `${r}s`;
}
