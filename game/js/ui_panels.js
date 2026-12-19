// The three panes of the right panel: MACHINE (the focused series and its upgrades), SHOP and ZUKAN (the whole
// collection). Each pane is built once; after that render() only writes the values that changed (ui_dom.js caches).
import { SERIES, RARITY, RARITY_ORDER, SLOTS, ECON, SHOP, REGULAR_TOYS, TOTAL_TOYS, SECRET_SLOT, fmt } from './data.js';
import { SET_KINDS, SET_BONUS, SET_NAME } from './logic.js';
import { $, $$, txt, html, cls, sty, attr, keyed, bump, icon, yen, oneIn, toyPic, toyKey } from './ui_dom.js';

export const TRACKS = [
  { id: 'helper', name: 'Lucky Cat', jp: '招き猫', icon: 'cat', tint: 'var(--yellow2)' },
  { id: 'value', name: 'Premium Capsules', jp: 'カプセル', icon: 'capsule', tint: '#ffd9e8' },
  { id: 'luck', name: 'Lucky Charm', jp: 'おまもり', icon: 'charm', tint: '#c9f7f8' },
];
const TINTS = ['#ffd9e8', '#c9f7f8', 'var(--yellow2)', '#e3d7ff'];
const num = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? fmt(Math.round(x)) : x < 10 ? x.toFixed(2).replace(/0$/, '') : fmt(x));
const rate = (x) => `${x < 10 ? x.toFixed(1) : fmt(x)}/s`;
const pips = (n) => `<span class="pips">${[0, 1, 2, 3, 4].map((k) => `<i${k < n ? ' class="on"' : ''}></i>`).join('')}</span>`;

// What a shop upgrade does at a level, in a few words (shown as "now -> next").
const SHOP_FX = {
  sign: (L) => ['All yen', `+${L * 10}%`],
  grip: (L) => ['Capsules per crank', `${1 + L}`],
  twin: (L) => ['Cats drop two', `${L * 10}%`],
  holo: (L, u) => ['HOLO chance', `${((ECON.holoBase + L * u.per) * 100).toFixed(1)}%`],
  feverTime: (L, u) => ['FEVER lasts', `${ECON.fever.time + L * u.per}s`],
  feverMult: (L, u) => ['FEVER pays', `x${ECON.fever.mult + L * u.per}`],
  bell: (L) => ['Golden capsules', `+${L * 15}%`],
  night: (L, u) => ['Cats work', `${u.hours[Math.min(L, u.hours.length - 1)]}h away`],
};

// A toy tile (a button that opens the toy card). Redrawn only when the toy's look changes.
export function drawTile(el, game, toy, mini = false) {
  const key = `${toy.id}${toyKey(game, toy.id)}`;
  if (el._k === key) return false;
  const was = el._k; const had = el._own;
  const own = game.copies(toy.id) > 0; const holo = game.holoCopies(toy.id) > 0;
  el._k = key; el._own = own;
  el.className = `tile${mini ? ' mini' : ''}${own ? ' own' : ' unk'}${holo ? ' holo' : ''}`;
  el.dataset.card = toy.id;
  el.style.setProperty('--rc', RARITY[toy.rarity].color);
  el.setAttribute('aria-label', own ? toy.name : 'Unknown toy');
  el.innerHTML = toyPic(game, toy.id) + (mini || !own ? '' : pips(game.stars(toy.id)));
  if (was && was.startsWith(toy.id) && own && had === false) bump(el, 1.35);
  return true;
}

// The sets of one series (Game.setsOf): the biggest one it has, their yen multiplier together, and the tooltip that lists all three.
const SET_WHAT = { set: 'the 15 regular toys', full: 'all 16 toys, the SECRET too', rainbow: 'all 16 toys in HOLO' };
const topSet = (tr) => (tr.rainbow ? 'rainbow' : tr.full ? 'full' : tr.set ? 'set' : '');
const setProduct = (tr) => SET_KINDS.reduce((m, k) => (tr[k] ? m * SET_BONUS[k] : m), 1);
const setTip = (tr) => '<b>Set bonuses of this machine.</b> Each one multiplies all yen, for good, on top of the last.<br>'
  + SET_KINDS.map((k) => `${tr[k] ? '★' : '☆'} <b>${SET_NAME[k]} x${SET_BONUS[k]}</b>: ${SET_WHAT[k]}`).join('<br>');

export function createPanels(ctx) {
  const paneM = $('#pane-machine'); const paneS = $('#pane-shop'); const paneZ = $('#pane-zukan');

  // ---------- MACHINE ----------
  paneM.innerHTML = `<div class="pane-head"><div class="label" id="mLabel"><h2 id="mName"></h2><span id="mJp"></span></div><span class="count"><b id="mCount"></b><small> / 16</small></span></div>`
    + `<div class="grid16" id="mGrid">${Array.from({ length: 16 }, () => '<button class="tile"></button>').join('')}</div>`
    + `<div class="meters"><div class="meter" id="mSet"><div class="meter-top"><b id="mSetName">SET BONUS</b><span id="mSetTxt"></span></div><div class="bar"><i></i></div></div>`
    + `<div class="meter secret" id="mSecret"><div class="meter-top"><b>SECRET<span class="wide-only"> METER</span></b><span id="mSecTxt"></span></div><div class="bar-row"><div class="bar"><i></i></div><b id="mSecPct"></b></div></div></div>`
    + `<div class="pane-head"><div class="label pink"><b>UPGRADES</b><span id="mUpJp">マシン</span></div><div class="seg" data-tip="How many levels one click buys."><span>BUY</span><button data-mult="1">x1</button><button data-mult="10">x10</button><button data-mult="max">MAX</button></div></div>`
    + `<div class="ups">${TRACKS.map((t) => `<div class="up" data-row="${t.id}"><span class="up-ico" style="--tint:${t.tint}">${icon(t.icon)}<em class="lv"></em></span>`
      + `<div class="up-txt"><div class="up-name"><b>${t.name}</b><i>${t.jp}</i></div><div class="up-now"></div></div>`
      + `<button class="btn buy" data-upgrade="${t.id}"><small></small><b></b></button></div>`).join('')}</div>`
    + `<button class="btn next-m" id="mNext">${icon('lock')}<span></span><b></b></button>`
    + `<div class="pane-foot" id="mFoot" data-tip="What one capsule of this machine pays on average, with every bonus you have right now."></div>`;
  const m = {
    name: $('#mName'), jp: $('#mJp'), count: $('#mCount'), tiles: $$('#mGrid .tile'),
    set: $('#mSet'), setName: $('#mSetName'), setTxt: $('#mSetTxt'), setBar: $('#mSet .bar i'), sec: $('#mSecret'), secTxt: $('#mSecTxt'), secPct: $('#mSecPct'), secBar: $('#mSecret .bar i'),
    mults: $$('[data-mult]', paneM), next: $('#mNext'), foot: $('#mFoot'),
    rows: TRACKS.map((t) => { const row = $(`[data-row="${t.id}"]`, paneM); return { t, row, lv: $('.lv', row), now: $('.up-now', row), btn: $('.buy', row), small: $('.buy small', row), price: $('.buy b', row) }; }),
  };

  // What a Lucky Charm at `level` does on machine i (read only: the level is put back):
  // the chance of one capsule to hold a toy of each rarity (any of its toys), and the length of the secret meter.
  function luckAt(game, i, level) {
    const mc = game.s.machines[i]; const keep = mc.luck;
    mc.luck = level;
    const p = game.chances(i); const by = {};
    SLOTS.forEach((r, k) => { by[r] = (by[r] || 0) + p[k]; });
    const out = { by, pity: game.pityAt(i) };
    mc.luck = keep;
    return out;
  }
  function upgradeText(game, i, track, level, n, maxed) {
    const to = level + n; const arrow = (s) => (maxed ? '' : ` <u>→ ${s}</u>`);
    if (track === 'helper') {
      const r = ECON.helper.rate;
      return { now: `Cranks <b>${level ? rate(level * r) : 'none yet'}</b>${arrow(rate(to * r))}<br>${level ? 'Works while you are away' : 'A cat that cranks for you'}`,
        tip: `<b>Lucky Cat</b> 招き猫<br>Cranks this machine by itself, even while the game is closed.<br>Each level: <u>+${r} cranks a second</u> (up to ${ECON.helper.max * r}).<br>This machine now earns about <u>${yen(game.autoRate(i) * game.pullEV(i, false))}/s</u>.` };
    }
    if (track === 'value') {
      const ms = ECON.value.milestone; const nextMs = (Math.floor(level / ms) + 1) * ms; const jump = to >= nextMs;
      return { now: `Yen <b>x${num(game.valueMult(level))}</b>${arrow(`x${num(game.valueMult(to))}`)}<br>${jump ? `<em>x2 JUMP at Lv ${nextMs}!</em>` : `x2 jump at Lv ${nextMs} (${nextMs - level} to go)`}`,
        tip: `<b>Premium Capsules</b> カプセル<br>Every capsule of this machine pays more.<br>Each level: <u>+${ECON.value.step * 100}%</u> of the base value.<br>Every ${ms} levels: <u>x2 on top</u>.<br>Lv ${nextMs} will be <u>x${num(game.valueMult(nextMs))}</u>.` };
    }
    const a = luckAt(game, i, level); const b = luckAt(game, i, to);
    // The row shows two of the hover's lines (UR and the secret meter), with the very same numbers.
    const many = { R: 'an R toy', SR: 'an SR toy', SSR: 'an SSR toy', UR: 'the UR toy', SECRET: 'the SECRET' };
    return { now: `UR <b>${oneIn(a.by.UR)}</b>${arrow(oneIn(b.by.UR))}<br>Secret meter <b>${fmt(a.pity)}</b>${arrow(fmt(b.pity))}`,
      tip: `<b>Lucky Charm</b> おまもり<br>Rarer toys drop more often from this machine, and its secret meter gets shorter.<br>One capsule holds${maxed ? '' : ` (now <u>→ ${n === 1 ? 'next level' : `+${n} levels`}</u>)`}:<br>`
        + RARITY_ORDER.filter((r) => r !== 'N').map((r) => `${many[r]}: <b>${oneIn(a.by[r])}</b>${arrow(oneIn(b.by[r]))}`).join('<br>')
        + `<br>Secret meter: <b>${fmt(a.pity)}</b>${arrow(fmt(b.pity))} capsules` };
  }

  function renderMachine(game) {
    const i = game.s.focus; const s = SERIES[i]; const mc = game.s.machines[i]; const mult = ctx.st.mult;
    txt(m.name, s.name.toUpperCase()); txt(m.jp, s.jp);
    const have = game.seriesOwned(i);
    if (txt(m.count, have) && m.count._seen) bump(m.count); m.count._seen = true;
    s.toys.forEach((toy, k) => drawTile(m.tiles[k], game, toy));
    // set bonus
    // The meter always shows the next set to finish: SET (15 regular toys), FULL SET (the SECRET too), RAINBOW SET (all 16 in HOLO).
    const tr = game.setsOf(i); const need = s.toys.length - 1; const top = topSet(tr);
    const shiny = tr.shiny + (tr.secretShiny ? 1 : 0); const now = `x${num(setProduct(tr))}`;
    cls(m.set, 'done', !!top); cls(m.set, 'full', top === 'full'); cls(m.set, 'rainbow', top === 'rainbow');
    txt(m.setName, top ? SET_NAME[top] : 'SET BONUS');
    html(m.setTxt, !top ? `<b>${tr.have} / ${need}</b> for the set bonus`
      : top === 'set' ? `<b>${now}</b> · SECRET for <b>x${ECON.fullSetBonus}</b> more`
        : top === 'full' ? `<b>${now}</b> · HOLO <b>${shiny} / 16</b> for <b>x${ECON.rainbowSetBonus}</b> more`
          : `<b>COMPLETE!</b> ${now} yen`);
    sty(m.setBar, '--w', `${((!top ? tr.have / need : top === 'full' ? shiny / 16 : 1) * 100).toFixed(1)}%`);
    attr(m.set, 'data-tip', setTip(tr));
    // secret meter
    const at = game.pityAt(i); const since = Math.min(mc.since, at); const p = since / at;
    const got = game.copies(s.toys[SECRET_SLOT].id) > 0;
    txt(m.secPct, `${(p * 100).toFixed(p < 0.1 ? 2 : 1)}%`);
    html(m.secTxt, `guaranteed in <b>${fmt(at - since)}</b> capsules`);
    sty(m.secBar, '--w', `${Math.max(p * 100, 0.5).toFixed(2)}%`);
    attr(m.sec, 'data-tip', `<b>SECRET</b> シークレット<br>Every capsule has a tiny chance (${oneIn(game.chances(i)[SECRET_SLOT])}) to hold this machine's SECRET toy.<br>The meter fills with every capsule: at <u>${fmt(at)}</u> the next one is <u>guaranteed</u>.<br>${got ? 'You own this one. <em>大当たり!</em>' : 'Lucky Charms make the meter shorter.'}`);
    // buy amount
    for (const b of m.mults) cls(b, 'on', b.dataset.mult === String(mult));
    // upgrades
    for (const r of m.rows) {
      const track = r.t.id; const level = mc[track]; const max = game.trackMax(track);
      const q = game.upgradeQuote(i, track, mult);
      const maxed = level >= max; const can = !maxed && q.n > 0 && q.cost <= game.s.yen;
      if (txt(r.lv, `Lv ${level}`) && r.lv._seen === i) bump(r.lv, 1.3); r.lv._seen = i;
      if (r._k !== `${i}|${level}|${q.n}|${maxed}`) {
        r._k = `${i}|${level}|${q.n}|${maxed}`;
        const t = upgradeText(game, i, track, level, q.n, maxed);
        html(r.now, t.now); attr(r.row, 'data-tip', t.tip);
      }
      txt(r.small, maxed ? '' : `BUY +${q.n}`); txt(r.price, maxed ? 'MAX' : yen(q.cost));
      cls(r.btn, 'maxed', maxed); cls(r.btn, 'no', !maxed && !can); cls(r.btn, 'can', can);
    }
    html(m.foot, `<b>${fmt(mc.pulls)}</b> capsules opened here · <b>${fmt(game.s.pulls)}</b> in all · about <b>${yen(game.pullEV(i))}</b> each`);
    // the next machine
    const next = game.nextMachine();
    if (attr(m.next, 'hidden', next < 0 ? true : null) || next >= 0) {
      if (next >= 0) {
        const can = game.s.yen >= game.machineCost(next);
        attr(m.next, 'data-buy-machine', String(next));
        txt(m.next.children[1], `OPEN No.${next + 1} ${SERIES[next].name.toUpperCase()}`); txt(m.next.children[2], yen(game.machineCost(next)));
        cls(m.next, 'no', !can); cls(m.next, 'can', can);
      }
    }
  }

  // ---------- SHOP ----------
  paneS.innerHTML = `<div class="pane-head"><div class="label cyan"><h2>SHOP</h2><span>ショップ</span></div><span class="count"><small>for every machine</small></span></div>`
    + `<div class="ups">${SHOP.map((u, k) => `<div class="up shop" data-row="${u.id}"><span class="up-ico" style="--tint:${TINTS[k % TINTS.length]}">${icon(u.icon)}<em class="lv"></em></span>`
      + `<div class="up-txt"><div class="up-name"><b>${u.name}</b><i>${u.jp}</i></div><div class="up-desc">${u.desc}</div><div class="up-now"></div></div>`
      + `<button class="btn buy" data-shop="${u.id}"><small></small><b></b></button></div>`).join('')}</div>`;
  const shopRows = SHOP.map((u) => { const row = $(`[data-row="${u.id}"]`, paneS); return { u, row, lv: $('.lv', row), now: $('.up-now', row), btn: $('.buy', row), small: $('.buy small', row), price: $('.buy b', row) }; });

  function renderShop(game) {
    for (const r of shopRows) {
      const u = r.u; const level = game.s.shop[u.id]; const maxed = game.shopMaxed(u.id);
      const cost = game.shopCost(u.id); const can = !maxed && cost <= game.s.yen;
      if (txt(r.lv, `${level} / ${u.max}`) && r.lv._seen) bump(r.lv, 1.3); r.lv._seen = true;
      const [what, now] = SHOP_FX[u.id](level, u);
      html(r.now, `${what} <b>${now}</b>${maxed ? '' : ` <u>→ ${SHOP_FX[u.id](level + 1, u)[1]}</u>`}`);
      txt(r.small, maxed ? '' : 'BUY +1'); txt(r.price, maxed ? 'MAX' : yen(cost));
      cls(r.btn, 'maxed', maxed); cls(r.btn, 'no', !maxed && !can); cls(r.btn, 'can', can);
    }
  }
  // True when something in the shop can be bought right now (the dot on the SHOP tab).
  const shopHasDeal = (game) => SHOP.some((u) => !game.shopMaxed(u.id) && game.shopCost(u.id) <= game.s.yen);

  // ---------- ZUKAN ----------
  paneZ.innerHTML = `<div class="zk-top"><div class="zk-big"><b id="zOwned">0</b><span>/ ${TOTAL_TOYS} toys</span></div>`
    + `<div class="zk-right"><div class="meter" id="zReg"><div class="meter-top"><b>REGULAR</b><span id="zRegTxt"></span></div><div class="bar"><i></i></div></div>`
    + `<div class="zk-stats"><div data-tip="SECRET toys found. Each one: <b>x${ECON.secretBonus} yen</b>."><b id="zSecret"></b><span>SECRET</span></div><div data-tip="Toys you own a HOLO copy of. Each one: <b>+${ECON.holoBonus * 100}% yen</b>."><b id="zHolo"></b><span>HOLO</span></div>`
    + `<div id="zSetsBox"><b id="zSets"></b><span>SETS</span></div><div data-tip="<b>Collector score</b><br>Rarity points x stars for every toy, more for HOLO. This is your ranking score."><b id="zScore"></b><span>SCORE</span></div></div></div>`
    + `<div class="zk-mult" id="zMult"></div><div class="zk-mult zk-total"><span id="zTotal" data-tip="Every capsule opened so far, on all eight machines together: your own cranks and the lucky cats'."></span><button class="btn small cyan" data-act="stats">STATS</button></div></div>`
    + SERIES.map((s, i) => `<div class="zk-s" data-s="${i}"><div class="zk-h"><b></b><i></i><em hidden>SET</em><span></span></div><div class="zk-row">${s.toys.map(() => '<button class="tile mini"></button>').join('')}</div></div>`).join('');
  const z = {
    owned: $('#zOwned'), regTxt: $('#zRegTxt'), regBar: $('#zReg .bar i'), secret: $('#zSecret'), holo: $('#zHolo'), sets: $('#zSets'), setsBox: $('#zSetsBox'), score: $('#zScore'), mult: $('#zMult'), total: $('#zTotal'),
    series: $$('.zk-s', paneZ).map((el) => ({ el, name: $('.zk-h b', el), jp: $('.zk-h i', el), set: $('.zk-h em', el), count: $('.zk-h span', el), tiles: $$('.tile', el) })),
  };

  function renderZukan(game) {
    txt(z.owned, game.owned);
    html(z.regTxt, game.s.won ? '<b>ALL 120!</b>' : `<b>${game.regular} / ${REGULAR_TOYS}</b> to the ending`);
    sty(z.regBar, '--w', `${(game.regular / REGULAR_TOYS * 100).toFixed(1)}%`);
    txt(z.secret, `${game.secrets}/${SERIES.length}`); txt(z.holo, game.holos); txt(z.sets, `${game.sets}/${SERIES.length}`); txt(z.score, fmt(game.score()));
    const pc = (x) => `+${Math.round(x * 100)}%`;
    html(z.mult, `Collection bonus <b>x${num(game.collectionMult())}</b> yen = <u>toys ${pc(ECON.toyBonus * game.owned)}</u> · <u>HOLO ${pc(ECON.holoBonus * game.holos)}</u> · <u>sets x${num(game.setMult())}</u> · <u>secrets x${num(ECON.secretBonus ** game.secrets)}</u>`);
    attr(z.setsBox, 'data-tip', `<b>Finished sets.</b> Each one multiplies all yen, on top of the others.<br>`
      + [['set', game.c.sets], ['full', game.c.fullSets], ['rainbow', game.c.rainbowSets]].map(([k, n]) => `${SET_NAME[k]} <b>x${SET_BONUS[k]}</b>: ${SET_WHAT[k]} · <b>${n} / ${SERIES.length}</b>`).join('<br>'));
    html(z.total, `Capsules opened on all machines <b>${fmt(game.s.pulls)}</b> · <u>${fmt(game.s.stats.cranks)} cranks by hand</u>`);
    SERIES.forEach((s, i) => {
      const r = z.series[i]; const open = game.s.machines[i].unlocked;
      cls(r.el, 'locked', !open);
      txt(r.name, open ? s.name : `No.${i + 1} ???`); txt(r.jp, open ? s.jp : '');
      txt(r.count, open ? `${game.seriesOwned(i)}/16` : '');
      const top = open ? topSet(game.setsOf(i)) : '';
      attr(r.set, 'hidden', top ? null : true); txt(r.set, top ? SET_NAME[top] : ''); attr(r.set, 'data-k', top);
      attr(r.set, 'data-tip', top ? setTip(game.setsOf(i)) : null);
      s.toys.forEach((toy, k) => drawTile(r.tiles[k], game, toy, true));
    });
  }

  return {
    // Draws the pane that is showing. Hidden panes cost nothing.
    render(game, tab) {
      if (tab === 'machine') renderMachine(game); else if (tab === 'shop') renderShop(game); else renderZukan(game);
    },
    shopHasDeal,
  };
}
