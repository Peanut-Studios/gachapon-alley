// Things that pop up over the stage without ever blocking play: toasts, "GET!" reveal cards and the big
// ULTRA RARE / SECRET banners. At full speed there are hundreds of capsules a second, so everything here is capped.
import { TOY, RARITY, RARITY_ORDER, SERIES } from './data.js';
import { toySVG } from './toyart.js';
import { $, esc, yen, icon, rarTag } from './ui_dom.js';

const RANK = Object.fromEntries(RARITY_ORDER.map((r, i) => [r, i]));
const CARD_MS = 1600; const BANNER_MS = 3000; const OUT_MS = 220;
const MAX_CARDS = 3; const MAX_QUEUE = 6; const MAX_TOASTS = 4;
const STALE_MS = 6000; // a toast that waited this long for a free slot is dropped
const REPEAT_MS = 2500; // a card for a repeat SSR / UR pulled by a lucky cat: one every so often
const UR_REPEAT_MS = 20000; // a banner for a repeat UR pulled by a lucky cat: one every so often
// The player's popup choice (Settings), saved in the browser next to the sound settings, not in the game save.
// toys: the rarest-or-better rule for GET! cards, banners and the side-machine notice.
//   'all' = every new toy and SSR or better, 'ssr' = SSR or better only, 'ur' = ULTRA RARE and SECRET only, 'secret' = SECRET only.
// notices: the small messages that are news but not needed (FEVER, golden capsules, new stars). Off = only what matters.
export const POPUP_LEVELS = ['all', 'ssr', 'ur', 'secret'];
const POPUP_KEY = 'gachapon-alley.popups';
const POPUP_MIN = { all: 0, ssr: RANK.SSR, ur: RANK.UR, secret: RANK.SECRET };
const UR_ASIDE_MS = 4000; // the small notice for a repeat UR from a machine to the side: one every so often

export function createFx() {
  const toastBox = $('#toasts'); const cardBox = $('#reveals'); const bannerBox = $('#banners');
  const leave = (el, gone) => { el.classList.add('out'); setTimeout(() => { el.remove(); if (gone) gone(); }, OUT_MS); };

  // ---------- the popup choice ----------
  const prefs = { toys: 'all', notices: true };
  const setPrefs = (next) => {
    if (next && POPUP_LEVELS.includes(next.toys)) prefs.toys = next.toys;
    if (next && typeof next.notices === 'boolean') prefs.notices = next.notices;
  };
  try { setPrefs(JSON.parse(localStorage.getItem(POPUP_KEY) || 'null')); } catch { /* no storage, or not ours: keep the defaults */ }
  const popups = {
    get: () => ({ ...prefs }),
    set(next) { setPrefs(next); try { localStorage.setItem(POPUP_KEY, JSON.stringify(prefs)); } catch { /* blocked storage: play on */ } return { ...prefs }; },
    // Is a popup about this rarity wanted?
    wants: (rarity) => RANK[rarity] >= POPUP_MIN[prefs.toys],
  };

  // ---------- toasts ----------
  let showing = 0; const waiting = [];
  // opts: kind ('good' | 'bad' | 'gold' | 'pink'), ms, icon (icon name), low (drop it when the stack is busy),
  // must (show it now even when the stack is full: for the one thing the player has to know),
  // chatter (news the player can switch off in Settings: FEVER, golden capsules, new stars)
  function toast(html, opts = {}) {
    if (opts.chatter && !prefs.notices) return;
    if (showing >= MAX_TOASTS && !opts.must) {
      if (!opts.low && waiting.length < 6) waiting.push([html, opts, performance.now()]);
      return;
    }
    showing += 1;
    const el = document.createElement('div');
    el.className = `toast ${opts.kind || ''}`;
    el.innerHTML = `${opts.pic ? `<span class="toast-pic">${opts.pic}</span>` : opts.icon ? icon(opts.icon) : ''}<span>${html}</span>`;
    toastBox.appendChild(el);
    setTimeout(() => leave(el, () => {
      showing -= 1;
      while (waiting.length && performance.now() - waiting[0][2] > STALE_MS) waiting.shift(); // old news is not shown late
      if (waiting.length && showing < MAX_TOASTS) { const [h, o] = waiting.shift(); toast(h, o); }
    }), opts.ms || 2600);
  }

  // ---------- reveal cards ----------
  const queue = []; const live = []; let leaving = 0;
  const weight = (e) => RANK[e.rarity] * 4 + (e.isNew ? 2 : 0) + (e.newHolo ? 1 : 0);
  function showCard(e, now) {
    const toy = TOY[e.toy];
    const el = document.createElement('div');
    el.className = `reveal${e.holo ? ' holo' : ''}`;
    el.style.setProperty('--rc', RARITY[e.rarity].color);
    el.innerHTML = `<span class="rv-pic">${toySVG(e.toy, { holo: e.holo })}</span><span class="rv-body">`
      + `<span class="rv-top"><b class="rv-get">GET!</b>${rarTag(e.rarity)}${e.isNew ? '<b class="tag-new">NEW!</b>' : ''}${e.holo ? '<b class="tag-holo">HOLO</b>' : ''}</span>`
      + `<span class="rv-name">${esc(toy.name)}</span><span class="rv-yen">+${yen(e.yen)}</span></span>`;
    cardBox.appendChild(el);
    live.push({ el, until: now + CARD_MS });
  }

  // ---------- banners (UR and SECRET) ----------
  const bannerQueue = []; let banner = null;
  function showBanner(e, now) {
    const toy = TOY[e.toy]; const secret = e.rarity === 'SECRET';
    const el = document.createElement('div');
    el.className = `banner ${secret ? 'b-secret' : 'b-ur'}`;
    el.innerHTML = `<span class="bn-rays"></span><span class="bn-pic">${toySVG(e.toy, { holo: e.holo })}</span>`
      + `<span class="bn-txt"><b>${secret ? 'SECRET!! <i>大当たり</i>' : 'ULTRA RARE!'}</b>`
      + `<span>${esc(toy.name)}${e.isNew ? ' <em class="tag-new">NEW!</em>' : ''}${e.holo ? ' <em class="tag-holo">HOLO</em>' : ''} <u>+${yen(e.yen)}</u></span></span>`;
    bannerBox.appendChild(el);
    banner = { el, until: now + BANNER_MS };
  }

  // A capsule opened. Decides whether it deserves a card, a banner, or nothing.
  // New toys, new HOLO toys, the player's own lucky pulls and every SECRET always show. Repeats that the lucky cats
  // pull are rationed, or a late game (hundreds of capsules a second) would bury the stage in cards and banners.
  // An ULTRA RARE from a machine the player is not looking at gets a small notice instead of the banner: the big
  // show belongs to the machine on stage, but no ULTRA RARE goes by unseen.
  let lastBanner = -1e9; let lastRepeat = -1e9; let lastAside = -1e9;
  function pull(e, focused = true) {
    const now = performance.now();
    const fresh = e.isNew || e.newHolo; const mine = e.manual || e.tag === 'ten';
    if (!popups.wants(e.rarity)) return; // the player asked for fewer popups (Settings)
    if (e.rarity === 'UR' && !focused && !mine) {
      if (!fresh && now - lastAside < UR_ASIDE_MS) return;
      lastAside = now;
      const toy = TOY[e.toy];
      toast(`<b>ULTRA RARE!</b> ${esc(toy.name)}${e.isNew ? ' <em class="tag-new">NEW!</em>' : ''}${e.holo ? ' <em class="tag-holo">HOLO</em>' : ''}<br><i>${esc(SERIES[e.machine].name)}</i> <u>+${yen(e.yen)}</u>`,
        { kind: 'ur', pic: toySVG(e.toy, { holo: e.holo }), ms: 3600, must: true }); // never lost in a busy stack
      return;
    }
    const big = e.rarity === 'SECRET' || (e.rarity === 'UR' && (fresh || mine || now - lastBanner > UR_REPEAT_MS));
    if (big) {
      lastBanner = now;
      if (bannerQueue.length >= 3) { const k = bannerQueue.findIndex((b) => b.rarity === 'UR' && !b.isNew); bannerQueue.splice(k >= 0 ? k : 0, 1); }
      bannerQueue.push(e);
      return;
    }
    if (!(fresh || RANK[e.rarity] >= RANK.SSR)) return;
    if (!fresh && !mine) { if (now - lastRepeat < REPEAT_MS) return; lastRepeat = now; }
    queue.push(e);
    if (queue.length > MAX_QUEUE) {
      let k = 0;
      for (let i = 1; i < queue.length; i++) if (weight(queue[i]) < weight(queue[k])) k = i;
      queue.splice(k, 1); // the commonest one goes
    }
  }

  // Called every frame by ui.render().
  function tick(now) {
    while (live.length && now >= live[0].until) { leaving += 1; leave(live.shift().el, () => { leaving -= 1; }); }
    while (live.length + leaving < MAX_CARDS && queue.length) showCard(queue.shift(), now); // a card on its way out still takes a place
    if (banner && now >= banner.until) { leave(banner.el); banner = null; }
    if (!banner && bannerQueue.length) showBanner(bannerQueue.shift(), now);
  }
  function clear() {
    queue.length = 0; bannerQueue.length = 0; waiting.length = 0;
    for (const c of live.splice(0)) c.el.remove();
    if (banner) { banner.el.remove(); banner = null; }
  }
  return { toast, pull, tick, clear, popups, counts: () => ({ cards: live.length, queue: queue.length, banner: !!banner }) };
}
