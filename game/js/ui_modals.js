// The modal frame and everything shown in it: title card, toy card, welcome back, the two endings, the offer to
// open a machine, settings (sound, save code, reset) and the ranking. One modal at a time: a modal asked for by a
// game event waits in a queue; one opened by the player replaces what is showing.
import { SERIES, TOY, RARITY, RARITY_ORDER, ECON, REGULAR_TOYS, TOTAL_TOYS, SECRET_SLOT, fmt, fmtTime } from './data.js';
import { leaderboard } from './leaderboard.js';
import { toySVG } from './toyart.js';
import { POPUP_LEVELS } from './ui_reveal.js';
import { $, esc, txt, html, icon, yen, oneIn, rarTag, starRow, toyKey } from './ui_dom.js';

const X = `<button class="m-x" data-act="close" aria-label="Close">${icon('x')}</button>`;
const head = (en, jp, color = '') => `<div class="m-head"><div class="label ${color}"><h2>${en}</h2><span>${jp}</span></div></div>`;
const cleanName = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9 _-]/g, '').slice(0, 12);
const POSTED_KEY = 'gachapon-alley.posted';

export function createModals(ctx) {
  const root = $('#modal'); const card = $('#modalCard');
  let cur = null; const queue = [];
  const G = () => ctx.game;

  function show(spec) {
    cur = spec;
    card.className = `modal-card ${spec.cls || ''}`;
    card.innerHTML = spec.html();
    card.scrollTop = 0;
    root.classList.add('on');
    if (!spec.quiet) ctx.audio.ui('open');
    if (spec.ready) spec.ready();
    card.scrollTop = 0; // ready() may have filled the card
  }
  // queued: wait for the open modal to close (game events). Otherwise replace it (the player asked).
  function open(spec, queued = false) {
    if (cur && queued) { queue.push(spec); return; }
    if (cur && cur.keep && !queued) queue.unshift(cur); // an ending or welcome card comes back after a peek at something else
    show(spec);
  }
  function close(silent = false) {
    if (!cur) return false;
    const was = cur; cur = null;
    root.classList.remove('on'); card.innerHTML = '';
    if (!silent) ctx.audio.ui('close');
    if (was.done) was.done();
    if (queue.length) show(queue.shift());
    return true;
  }
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root && cur && !cur.sticky) close(); });

  // ---------- title (first visit only) ----------
  function title() {
    const toys = ['sushi_salmon', 'daruma_red', 'konbini_onigiri', 'kaiju_leaf', 'usagi_mochi'];
    open({ cls: 'title', sticky: true, quiet: true, html: () => `<div class="title-rays"></div><div class="title-jp">ガチャポン横丁</div>`
      + `<h1><span>GACHAPON</span><em>ALLEY</em></h1><div class="title-toys">${toys.map((id) => `<span>${toySVG(id)}</span>`).join('')}</div>`
      + `<ol class="howto"><li>${icon('crank')}<span><b>CRANK</b> the machine. Every capsule holds a toy and pays yen.</span></li>`
      + `<li>${icon('cat')}<span>Hire <b>LUCKY CATS</b> to crank for you, even while you are away.</span></li>`
      + `<li>${icon('star')}<span>Collect all <b>${REGULAR_TOYS} TOYS</b>. Then chase the ${TOTAL_TOYS - REGULAR_TOYS} <b>SECRET</b> ones.</span></li></ol>`
      + `<button class="btn big" id="start" data-act="close">START<i>まわす</i></button><p class="fine">Your progress saves by itself in this browser.</p>` });
  }

  // ---------- toy card ----------
  function toyCard(id) {
    const toy = TOY[id];
    if (!toy) return;
    const r = RARITY[toy.rarity]; const s = SERIES[toy.machine];
    let key = '';
    const body = () => {
      const g = G(); const own = g.copies(id) > 0; const holo = g.holoCopies(id) > 0;
      key = toyKey(g, id);
      return `${X}<div class="tc"><div class="tc-art${own ? '' : ' unk'}${holo ? ' holo' : ''}" style="--rc:${r.color}">${toySVG(id, { silhouette: !own, holo })}</div>`
        + `<div class="tc-info"><div class="tc-tags" style="--rc:${r.color}">${rarTag(toy.rarity)}<span>${r.jp}</span>${holo ? '<b class="tag-holo">HOLO</b>' : ''}</div>`
        + `<h2>${own ? esc(toy.name) : '???'}</h2><p class="tc-desc">${own ? esc(toy.desc) : '??? Not found yet. Keep cranking!'}</p>`
        + `<dl class="tc-list"><dt>Machine</dt><dd>No.${toy.machine + 1} ${esc(s.name)}</dd>`
        + `<dt>Odds</dt><dd><b data-f="odds"></b></dd><dt>Copies</dt><dd><b data-f="copies"></b></dd>`
        + `<dt>Stars</dt><dd data-f="stars"></dd><dt>HOLO copies</dt><dd><b data-f="holo"></b></dd>`
        + `<dt>One capsule pays</dt><dd><b data-f="pays"></b></dd></dl></div></div>`;
    };
    const fill = () => {
      const g = G(); const n = g.copies(id); const st = g.stars(id); const next = g.nextStarAt(id);
      const f = (name) => $(`[data-f="${name}"]`, card);
      txt(f('odds'), oneIn(g.chances(toy.machine)[toy.index]));
      txt(f('copies'), fmt(n)); txt(f('holo'), fmt(g.holoCopies(id)));
      html(f('stars'), `${starRow(st)} ${next ? `${fmt(n)} / ${fmt(next)}` : 'MAX'}`);
      txt(f('pays'), `${yen(g.toyValue(toy))}${n ? '' : ` (first one x${ECON.newBonus})`}`);
    };
    open({ cls: 'wide', html: body, ready: fill, tick() { if (toyKey(G(), id) !== key) { card.innerHTML = body(); } fill(); } });
  }

  // ---------- welcome back ----------
  function welcome(sum) {
    const g = G(); const worked = sum.seconds; const away = sum.away || sum.seconds; const capped = away > worked + 1;
    const pics = sum.newToys.slice(0, 12).map((id) => `<button class="tile own" data-card="${id}" style="--rc:${RARITY[TOY[id].rarity].color}">${toySVG(id)}</button>`).join('');
    open({ keep: true, html: () => `${X}${head('WELCOME BACK', 'おかえり')}`
      + `<p class="m-p">You were away for <b>${fmtTime(away)}</b>. The lucky cats kept cranking${capped ? ` for <b>${fmtTime(worked)}</b> (their limit: Night Shift in the shop makes it longer)` : ''}.</p>`
      + `<div class="wb-big"><span>YEN EARNED</span><b>+${yen(sum.yen)}</b></div>`
      + `<div class="statgrid"><div><b>${fmt(sum.pulls)}</b><span>capsules</span></div><div><b>${sum.newToys.length}</b><span>new toys</span></div><div><b>${sum.secrets}</b><span>secrets</span></div></div>`
      + (pics ? `<div class="toyrow${sum.newToys.length > 12 ? ' more' : ''}" data-more="+${sum.newToys.length - 12}">${pics}</div>` : '')
      + `<div class="m-foot"><button class="btn big" data-act="close">COLLECT</button></div>`
      + `<p class="fine">Toys: ${g.owned} / ${TOTAL_TOYS}</p>` }, true);
  }

  // ---------- endings ----------
  function ending(kind) {
    const full = kind === 'complete';
    open({ keep: true, cls: 'wide', html: () => {
      const g = G(); const s = g.s;
      const secretPics = SERIES.map((se) => se.toys[SECRET_SLOT].id).map((id) => `<button class="tile ${g.copies(id) > 0 ? 'own' : 'unk'}" data-card="${id}" style="--rc:${RARITY.SECRET.color}">${toySVG(id, { silhouette: g.copies(id) <= 0 })}</button>`).join('');
      // the party at the top: the rarest toys of the collection
      const stars = SERIES.map((se) => se.toys[full ? SECRET_SLOT : 14].id).filter((id) => g.copies(id) > 0).slice(0, 5);
      return `${X}<div class="end"><div class="fest${full ? ' pink' : ''}"><span class="bn-rays"></span>${head(full ? `${TOTAL_TOYS} / ${TOTAL_TOYS}!` : `ALL ${REGULAR_TOYS} TOYS!`, '大当たり', full ? '' : 'pink')}`
        + `<div class="fest-toys">${stars.map((id) => `<span>${toySVG(id, { holo: g.holoCopies(id) > 0 })}</span>`).join('')}</div></div>`
        + `<p class="m-p">${full ? 'You found <b>every SECRET</b>. The alley has nothing left to hide. You are the collector of legend.' : 'The zukan is full: <b>every regular toy</b> in the alley is yours. Congratulations!'}</p>`
        + `<div class="statgrid"><div><b>${fmtTime(full ? s.completeAt : s.wonAt)}</b><span>time</span></div><div><b>${fmt(s.pulls)}</b><span>capsules</span></div><div><b>${fmt(s.stats.cranks)}</b><span>cranks</span></div><div><b>${fmt(g.score())}</b><span>score</span></div></div>`
        + `<div class="toyrow">${secretPics}</div>`
        + (full ? '' : `<p class="end-secret">...but the <b>${TOTAL_TOYS - REGULAR_TOYS} SECRET</b> toys are still out there (${g.secrets} found). Fill the secret meters, and keep the stars and HOLO copies coming for the ranking.</p>`)
        + `<div class="m-foot">${leaderboard.enabled ? '<button class="btn cyan" data-act="board">RANKING</button>' : ''}<button class="btn big" data-act="close">KEEP PLAYING</button></div></div>`;
    } }, true);
  }

  // ---------- offer: open the next machine (asked from the alley or the number keys) ----------
  function offer(i) {
    const s = SERIES[i];
    open({ html: () => {
      const g = G(); const cost = g.machineCost(i); const can = g.s.yen >= cost;
      const pics = [0, 5, 9, 12, 14].map((k) => `<span class="tile unk" style="--rc:${RARITY[s.toys[k].rarity].color}">${toySVG(s.toys[k].id, { silhouette: true })}</span>`).join('');
      return `${X}<div class="offer">${head(`No.${i + 1} ${esc(s.name.toUpperCase())}`, s.jp)}<p class="m-p">A new machine with <b>16 new toys</b>, and capsules worth about <b>x${fmt(ECON.machineValue[i] / ECON.machineValue[i - 1])}</b> the last one.</p>`
        + `<div class="toyrow">${pics}</div><div class="m-foot"><button class="btn big ${can ? 'pink can' : 'no'}" data-act="offer-buy">OPEN ${yen(cost)}</button></div>`
        + (can ? '' : `<p class="fine">You need ${yen(cost - g.s.yen)} more.</p>`) + '</div>';
    }, acts: { 'offer-buy': () => { if (ctx.actions.buyMachine(i)) close(true); else ctx.deny($('[data-act="offer-buy"]', card)); } } });
  }

  // ---------- settings ----------
  function settings() {
    const A = ctx.audio; const act = ctx.actions;
    const sw = (name, on) => `<button class="switch${on ? ' on' : ''}" data-act="${name}">${on ? 'ON' : 'OFF'}</button>`;
    const danger = (step) => (step === 0 ? `<span>Start over from nothing.</span><div><button class="btn small red" data-act="reset">RESET GAME</button></div>`
      : step === 1 ? `<span><b>Erase ALL progress?</b> Every toy and all your yen will be gone.</span><div><button class="btn small plain" data-act="reset-yes">YES, ERASE</button><button class="btn small" data-act="reset-no">NO</button></div>`
        : `<span><b>Really sure?</b> This cannot be undone.</span><div><button class="btn small" data-act="reset-no">KEEP MY GAME</button><button class="btn small plain" data-act="reset-really">ERASE EVERYTHING</button></div>`);
    const setDanger = (step) => { const el = $('#danger', card); el.className = `danger${step ? ' ask' : ''}`; el.innerHTML = danger(step); };
    const msg = (text, ok = false) => { const el = $('#setMsg', card); el.className = `set-msg ${ok ? 'ok' : 'bad'}`; el.textContent = text; };
    const status = () => {
      const i = act.saveInfo(); const el = $('#saveStat', card);
      if (!el) return;
      el.className = i.off || !i.ok ? 'bad' : 'ok';
      txt(el, i.off ? 'saving is off (nosave)' : !i.ok ? 'this browser blocks saving!' : i.at ? `saved ${Math.max(0, Math.round((Date.now() - i.at) / 1000))} s ago` : 'not saved yet');
    };
    const P = ctx.popups; const POPUP_LABEL = { all: 'ALL', ssr: 'SSR+', ur: 'UR+', secret: 'SECRET' };
    const POPUP_SAYS = { all: 'new toys, SSR and up', ssr: 'SSR and up', ur: 'UR and SECRET', secret: 'SECRET only' };
    const popSeg = () => { const p = P.get(); return `<span class="seg">${POPUP_LEVELS.map((k) => `<button data-act="pop-${k}" class="${p.toys === k ? 'on' : ''}">${POPUP_LABEL[k]}</button>`).join('')}</span>`; };
    const popDraw = () => { const p = P.get(); html($('#popSeg', card), popSeg()); txt($('#popSays', card), POPUP_SAYS[p.toys]); html($('#swNotes', card), sw('notes', p.notices)); };
    const toggles = () => { const a = A.get(); html($('#swSfx', card), sw('sfx', a.sfx)); html($('#swMusic', card), sw('music', a.music)); };
    open({ html: () => { const a = A.get(); return `${X}${head('SETTINGS', 'せってい')}`
      + `<div class="set-row"><span><b>SOUND</b>effects</span><span id="swSfx">${sw('sfx', a.sfx)}</span></div>`
      + `<div class="set-row"><span><b>MUSIC</b>♪ city pop</span><span id="swMusic">${sw('music', a.music)}</span></div>`
      + `<div class="set-row"><span><b>VOLUME</b></span><input type="range" id="vol" min="0" max="100" step="1" value="${Math.round(a.volume * 100)}" aria-label="Volume"></div>`
      + `<div class="set-row" data-tip="Which toys get a <b>GET!</b> card, a banner or a notice.<br>Fewer popups change nothing else: every toy still counts, pays and lands in your zukan."><span><b>POPUPS</b><i id="popSays">${POPUP_SAYS[P.get().toys]}</i></span><span id="popSeg">${popSeg()}</span></div>`
      + `<div class="set-row" data-tip="The small messages for FEVER, golden capsules and new stars.<br>Off keeps only the big news: sets, records, new machines."><span><b>NOTICES</b>FEVER, golden, stars</span><span id="swNotes">${sw('notes', P.get().notices)}</span></div>`
      + `<div class="set-row"><span><b>NAME</b>for the ranking</span><input class="field" id="nameIn" maxlength="12" placeholder="YOUR NAME" value="${esc(G().s.name)}" autocomplete="off" spellcheck="false" aria-label="Ranking name"></div>`
      + `<div class="set-box"><div class="set-box-h"><b>SAVE</b><span id="saveStat"></span><button class="btn small cyan" data-act="save-now">SAVE NOW</button></div>`
      + `<div class="code-row"><textarea id="saveCode" readonly aria-label="Your save code"></textarea><button class="btn" data-act="copy">${icon('copy')}COPY</button></div>`
      + `<div class="code-row"><textarea id="loadCode" placeholder="Paste a save code here to load it" aria-label="Save code to load" spellcheck="false"></textarea><button class="btn plain" data-act="import">LOAD</button></div>`
      + `<div class="set-msg" id="setMsg">Keep the code somewhere safe, or use it to move to another browser.</div></div>`
      + `<div class="danger" id="danger">${danger(0)}</div>`; },
    ready() {
      $('#saveCode', card).value = act.exportSave();
      status();
      $('#vol', card).addEventListener('input', (ev) => { A.set({ volume: Number(ev.target.value) / 100 }); });
      $('#vol', card).addEventListener('change', () => A.ui('click'));
      const nameIn = $('#nameIn', card);
      nameIn.addEventListener('input', () => { nameIn.value = cleanName(nameIn.value); });
      nameIn.addEventListener('change', () => { nameIn.value = act.setName(cleanName(nameIn.value)); });
      $('#saveCode', card).addEventListener('focus', (ev) => ev.target.select());
    },
    tick: status,
    acts: {
      sfx() { A.set({ sfx: !A.get().sfx }); toggles(); A.ui('click'); ctx.soundChanged(); },
      music() { A.set({ music: !A.get().music }); toggles(); A.ui('click'); ctx.soundChanged(); },
      notes() { P.set({ notices: !P.get().notices }); popDraw(); A.ui('click'); },
      ...Object.fromEntries(POPUP_LEVELS.map((k) => [`pop-${k}`, () => { P.set({ toys: k }); popDraw(); A.ui('click'); }])),
      'save-now': () => { const ok = act.save(); status(); A.ui(ok ? 'click' : 'deny'); $('#saveCode', card).value = act.exportSave(); },
      async copy() {
        const box = $('#saveCode', card); box.value = act.exportSave();
        let ok = false;
        try { await navigator.clipboard.writeText(box.value); ok = true; } catch { try { box.focus(); box.select(); ok = document.execCommand('copy'); } catch { ok = false; } }
        if (cur) msg(ok ? 'Copied! Paste it somewhere safe.' : 'Could not copy by itself: select the code and copy it.', ok);
        A.ui(ok ? 'click' : 'deny');
      },
      import() {
        const text = $('#loadCode', card).value.trim();
        if (!text) { msg('Paste a save code into the box first.'); A.ui('deny'); return; }
        if (act.importSave(text)) { close(true); ctx.toast('<b>Save loaded.</b> Welcome back!', { kind: 'good', icon: 'save' }); } else msg('That code does not look right. Nothing was changed.');
      },
      reset() { setDanger(1); A.ui('click'); },
      'reset-yes': () => { setDanger(2); A.ui('click'); },
      'reset-no': () => { setDanger(0); A.ui('click'); },
      'reset-really': () => { act.reset(); close(true); ctx.toast('<b>New game.</b> The alley is waiting.', { kind: 'pink', icon: 'capsule' }); },
    } });
  }

  // ---------- stats ----------
  // Counters are refilled on every tick; the three record cards are rebuilt only when a record changes.
  function stats() {
    const rate = (x) => (x >= 100 ? fmt(x) : x >= 10 ? x.toFixed(1) : x.toFixed(2));
    const pic = (id, holo) => `<button class="tile own${holo ? ' holo' : ''}" data-card="${id}" style="--rc:${RARITY[TOY[id].rarity].color}">${toySVG(id, { holo })}</button>`;
    const rec = (title, jp, body, empty) => `<div class="st-rec${body ? '' : ' none'}"><div class="st-rec-h"><b>${title}</b><span>${jp}</span></div>${body || `<p>${empty}</p>`}</div>`;
    const who = (id) => `<h3>${esc(TOY[id].name)}</h3>${rarTag(TOY[id].rarity)}`;
    const recKey = (g, rp) => { const R = g.s.records; return [R.lucky?.toy, R.lucky?.wait, R.big?.toy, R.big?.yen, rp.favorite?.toy, fmt(rp.favorite?.n || 0)].join(); };
    const records = (g, rp) => {
      const R = g.s.records; const L = R.lucky; const B = R.big; const F = rp.favorite;
      return rec('LUCKIEST PULL', 'ラッキー', L && `${pic(L.toy)}<div class="st-who">${who(L.toy)}<p><b>${oneIn(1 / L.odds)}</b>, and it came after ${L.wait < L.odds ? 'only ' : ''}<b>${fmt(L.wait)}</b> capsule${L.wait === 1 ? '' : 's'}.</p></div>`
          + `<div class="st-x${L.x >= 2 ? ' hot' : ''}"><b>x${L.x >= 10 ? fmt(L.x) : L.x.toFixed(L.x >= 1 ? 1 : 2)}</b><span>luck</span></div>`, 'Pull an <b>SSR</b>, <b>UR</b> or <b>SECRET</b> toy by chance. The luckiest one is kept here.')
        + rec('BIGGEST CAPSULE', 'おおあたり', B && `${pic(B.toy, B.holo)}<div class="st-who">${who(B.toy)}${B.holo ? '<b class="tag-holo">HOLO</b>' : ''}<p>The best single capsule so far.</p></div><div class="st-x"><b>${yen(B.yen)}</b><span>paid</span></div>`, 'Open a capsule.')
        + rec('MOST PULLED', 'いっぱい', F && `${pic(F.toy)}<div class="st-who">${who(F.toy)}<p>You know this one well.</p></div><div class="st-x"><b>${fmt(F.n)}</b><span>copies</span></div>`, 'Open a capsule.');
    };
    let key = '';
    const fill = () => {
      const g = G(); const s = g.s; const rp = g.report();
      const f = (name) => $(`[data-f="${name}"]`, card);
      txt(f('time'), fmtTime(s.playTime)); txt(f('caps'), fmt(s.pulls)); txt(f('cranks'), fmt(s.stats.cranks));
      txt(f('hand'), fmt(s.stats.manual)); txt(f('cats'), fmt(Math.max(0, s.pulls - s.stats.manual)));
      txt(f('yen'), yen(s.totalYen)); txt(f('away'), yen(s.stats.offlineYen)); txt(f('fevers'), fmt(s.stats.fevers)); txt(f('goldens'), fmt(s.stats.goldens));
      txt(f('holos'), fmt(s.stats.holos)); txt(f('sets'), `${g.c.sets} · ${g.c.fullSets} · ${g.c.rainbowSets}`); txt(f('score'), fmt(g.score()));
      const k = recKey(g, rp);
      if (k !== key) { key = k; f('records').innerHTML = records(g, rp); }
      const total = s.machines.reduce((a, m) => a + m.yen, 0);
      html(f('machines'), `<div class="st-row h"><span>MACHINE</span><span>CAPSULES</span><span>YEN PAID</span><span>SHARE</span><span>PER SEC</span></div>`
        + SERIES.map((se, i) => { const m = rp.machines[i]; const open = s.machines[i].unlocked;
          return `<div class="st-row${i === rp.best ? ' best' : ''}${open ? '' : ' locked'}"><span class="nm">${i === rp.best ? icon('crown') : `<i>${i + 1}</i>`}${open ? esc(se.name) : '???'}</span>`
            + `<span>${open ? fmt(m.pulls) : '-'}</span><span class="sc">${open ? yen(m.yen) : '-'}</span><span>${open && total > 0 && m.yen > 0 ? (m.yen / total < 0.01 ? '<1%' : `${Math.round(m.yen / total * 100)}%`) : '-'}</span><span>${open && m.perSec > 0 ? yen(m.perSec) : '-'}</span></div>`; }).join(''));
      html(f('rarity'), RARITY_ORDER.map((r) => { const n = rp.byRarity[r];
        return `<div style="--rc:${RARITY[r].color}">${rarTag(r)}<b>${fmt(n)}</b><span>${n > 0 && s.pulls > 0 ? `1 in ${rate(s.pulls / n)}` : 'none yet'}</span></div>`; }).join(''));
    };
    const tile = (name, label, tip = '') => `<div${tip ? ` data-tip="${tip}"` : ''}><b data-f="${name}"></b><span>${label}</span></div>`;
    open({ cls: 'wide stats', html: () => `${X}${head('STATS', 'きろく', 'cyan')}`
      + `<div class="statgrid st-grid">${tile('time', 'time played')}${tile('caps', 'capsules opened')}${tile('yen', 'yen earned')}${tile('score', 'score')}`
      + `${tile('cranks', 'cranks by hand')}${tile('hand', 'capsules by hand', 'Capsules from your own cranks. Power Grip gives more than one a crank.')}${tile('cats', 'capsules by cats', 'Capsules the lucky cats cranked, away time and golden capsules too.')}${tile('away', 'yen while away')}`
      + `${tile('fevers', 'FEVERs')}${tile('goldens', 'golden capsules')}${tile('holos', 'HOLO pulls')}${tile('sets', 'sets · full · rainbow', 'Finished <b>SET</b>s, <b>FULL SET</b>s and <b>RAINBOW SET</b>s.')}</div>`
      + `<div class="st-recs" data-f="records"></div>`
      + `<div class="st-h"><b>MACHINES</b><span>The crown is on the machine that has paid the most.</span></div><div class="st-table" data-f="machines"></div>`
      + `<div class="st-h"><b>CAPSULES BY RARITY</b><span>How often each kind really came out.</span></div><div class="st-rar" data-f="rarity"></div>`,
    ready: fill, tick: fill });
  }

  // ---------- ranking ----------
  let posted = null;
  try { posted = JSON.parse(localStorage.getItem(POSTED_KEY) || 'null'); } catch { posted = null; }
  function board() {
    if (!leaderboard.enabled) return;
    let alive = true;
    const msg = (text, kind = '') => { const el = $('#lbMsg', card); if (el && alive) { el.className = `lb-msg ${kind}`; el.textContent = text; } };
    const mine = () => { const g = G(); return `<b>${fmt(g.score())}</b>your score · ${g.owned} toys · ${g.secrets} secret${g.secrets === 1 ? '' : 's'}`; };
    async function load() {
      const list = $('#lbList', card);
      try {
        const data = await leaderboard.top(50);
        if (!alive || !$('#lbList', card)) return;
        const rows = (data.entries || []).slice(0, 50);
        const me = cleanName(G().s.name);
        const isMe = (e) => !!e.you || (!!me && posted && cleanName(e.name) === me && posted.name === me && Number(e.score) === Number(posted.best));
        list.innerHTML = `<div class="lb-row h"><span>No.</span><span>NAME</span><span>SCORE</span><span>TOYS</span><span>SECRET</span></div>`
          + (rows.length ? rows.map((e, k) => `<div class="lb-row${k < 3 ? ` top${k + 1}` : ''}${isMe(e) ? ' me' : ''}"><span class="rk">${k + 1}</span><span class="nm">${esc(cleanName(e.name) || '???')}</span>`
            + `<span class="sc">${esc(Number(e.score || 0).toLocaleString('en-US'))}</span><span>${esc(Number(e.toys || 0))}</span><span>${esc(Number(e.secrets || 0))}</span></div>`).join('')
            : '<div class="lb-empty">Nobody is on the board yet. Be the first!</div>');
        const row = $('.lb-row.me', list);
        if (row) list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 2);
      } catch {
        if (alive && list) list.innerHTML = '<div class="lb-empty">The ranking could not be reached right now.<br>Your game is fine: try again in a little while.</div>';
      }
    }
    open({ html: () => `${X}${head('RANKING', 'ランキング', 'cyan')}`
      + `<div class="lb-me"><span class="mine" id="lbMine">${mine()}</span>`
      + `<input class="field" id="lbName" maxlength="12" placeholder="YOUR NAME" value="${esc(G().s.name)}" autocomplete="off" spellcheck="false" aria-label="Your name"><button class="btn pink" data-act="post">POST MY SCORE</button></div>`
      + `<div class="lb-msg" id="lbMsg">Top 50 collectors. Letters, digits, space, - and _ (12 at most).</div><div class="lb-list" id="lbList"><div class="lb-empty">Loading...</div></div>`,
    ready() {
      const nameIn = $('#lbName', card);
      nameIn.addEventListener('input', () => { nameIn.value = cleanName(nameIn.value); });
      nameIn.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') $('[data-act="post"]', card).click(); });
      load();
    },
    tick() { html($('#lbMine', card), mine()); },
    done() { alive = false; },
    acts: {
      async post() {
        const name = ctx.actions.setName(cleanName($('#lbName', card).value).trim());
        if ($('#lbName', card)) $('#lbName', card).value = name;
        if (!name) { msg('Type a name first (up to 12 characters).', 'bad'); ctx.audio.ui('deny'); return; }
        msg('Sending...');
        try {
          const res = await leaderboard.submit(G());
          posted = { name, best: Number(res.best ?? G().score()) };
          try { localStorage.setItem(POSTED_KEY, JSON.stringify(posted)); } catch { /* the board still works without it */ }
          msg(`Posted! You are number ${res.rank} with ${Number(posted.best).toLocaleString('en-US')} points.`, 'ok');
          ctx.audio.ui('buy');
          await load();
        } catch {
          msg('The ranking could not be reached. Your score is safe here: try again later.', 'bad');
          ctx.audio.ui('deny');
        }
      },
    } });
  }

  return {
    title, toyCard, welcome, ending, offer, settings, stats, board, close,
    isOpen: () => !!cur,
    tick() { if (cur && cur.tick) cur.tick(); },
    // A click on something with data-act inside (or outside) the modal. Returns true when it was handled here.
    act(name, el) {
      if (name === 'close') { close(); return true; }
      if (cur && cur.acts && cur.acts[name]) { cur.acts[name](el); return true; }
      return false;
    },
    reset() { queue.length = 0; close(true); },
  };
}
