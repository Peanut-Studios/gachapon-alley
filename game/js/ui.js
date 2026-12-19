// Everything HTML: top bar, stage overlays (FEVER gauge, golden capsule, readouts), the machine strip, the tabs,
// tooltips, clicks, and what game events show (toasts, GET! cards, banners, modals).
// render() runs every frame and must stay cheap: values are written through the caching helpers in ui_dom.js,
// the slower parts (strip, panes, tooltips) run a few times a second, and lists are rebuilt only when they change.
import { SERIES, TOY, ECON, REGULAR_TOYS, TOTAL_TOYS, fmt } from './data.js';
import { SET_NAME } from './logic.js';
import { leaderboard } from './leaderboard.js';
import { toySVG } from './toyart.js';
import { $, esc, txt, html, cls, sty, attr, keyed, bump, shake, icon, yen, starRow } from './ui_dom.js';
import { createFx } from './ui_reveal.js';
import { createPanels } from './ui_panels.js';
import { createModals } from './ui_modals.js';

const SLOW_MS = 200; // the slower parts of render()
const rate = (x) => `${x < 10 ? x.toFixed(1) : fmt(x)}/s`;

export function createUI({ game: first, scene, audio, actions, firstTime = false }) {
  let game = first;
  const st = { tab: 'machine', mult: 1 };
  const fx = createFx();
  const deny = (el) => shake(el);
  const ctx = { get game() { return game; }, st, scene, audio, actions, toast: (h, o) => fx.toast(h, o), popups: fx.popups, deny, soundChanged: () => drawSound() };
  const panels = createPanels(ctx);
  const modals = createModals(ctx);

  // ---------- fixed pieces ----------
  const el = {
    yen: $('#yen'), rate: $('#rate'), toys: $('#toys'), score: $('#score'), chipRate: $('#chipRate'), chipToys: $('#chipToys'), chipScore: $('#chipScore'),
    stage: $('#stage'), fever: $('#fever'), feverFill: $('#feverFill'), feverTxt: $('#feverTxt'), feverX: $('#feverX b'),
    golden: $('#golden'), goldenArc: $('#goldenArc'), perCrank: $('#perCrank'), catRate: $('#catRate'), crankIco: $('#crankIco'),
    strip: $('#strip'), shopDot: $('#shopDot'), tip: $('#tip'), btnSound: $('#btnSound'), btnBoard: $('#btnBoard'),
  };
  $('#logoCap').innerHTML = icon('capsule'); $('#yenIco').innerHTML = icon('yen');
  $('#btnSettings').innerHTML = icon('gear'); $('#btnStats').innerHTML = icon('chart'); el.btnBoard.innerHTML = icon('crown');
  el.crankIco.innerHTML = icon('crank'); $('#goldenCap').innerHTML = icon('goldcap');
  el.btnBoard.hidden = !leaderboard.enabled;
  function drawSound() { const a = audio.get(); const on = a.sfx || a.music; keyed(el.btnSound, on ? 'on' : 'off', () => icon(on ? 'sound' : 'mute')); cls(el.btnSound, 'off', !on); }
  drawSound();

  // ---------- tabs ----------
  const tabs = [...document.querySelectorAll('[data-tab]')];
  function setTab(name, quiet = false) {
    st.tab = name;
    for (const t of tabs) { const on = t.dataset.tab === name; t.classList.toggle('on', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); $(`#pane-${t.dataset.tab}`).classList.toggle('on', on); }
    if (!quiet) audio.ui('tab');
    render(true);
  }

  // ---------- machine strip ----------
  const slots = SERIES.map(() => { const b = document.createElement('button'); b.className = 'mach'; el.strip.appendChild(b); return { el: b }; });
  // The toy on a machine's button: the rarest one owned.
  function featured(i) { const toys = SERIES[i].toys; for (let k = toys.length - 1; k >= 0; k--) if (game.copies(toys[k].id) > 0) return toys[k].id; return ''; }
  function renderStrip() {
    const next = game.nextMachine();
    SERIES.forEach((s, i) => {
      const sl = slots[i]; const b = sl.el; const open = game.s.machines[i].unlocked; const isNext = i === next;
      const feat = open ? featured(i) : '';
      if (keyed(b, `${open ? 'o' : isNext ? 'n' : 'l'}|${feat}`, () => `<span class="mach-key">${i + 1}</span>`
        + `<span class="mach-pic"${open ? ` style="--sc:${s.body}"` : ''}>${open ? (feat ? toySVG(feat) : icon('capsule')) : icon('lock')}</span>`
        + `<span class="mach-name">${open || isNext ? esc(s.name) : '???'}</span><span class="mach-meta"><b></b><i></i></span>`)) {
        sl.b = $('.mach-meta b', b); sl.i = $('.mach-meta i', b);
      }
      cls(b, 'lock', !open); cls(b, 'next', isNext); cls(b, 'on', open && game.s.focus === i);
      attr(b, 'data-focus', open ? String(i) : null); attr(b, 'data-buy-machine', isNext ? String(i) : null); attr(b, 'data-locked', !open && !isNext ? String(i) : null);
      if (open) {
        const have = game.seriesOwned(i);
        txt(sl.b, `${have}/16`); txt(sl.i, game.s.machines[i].helper ? rate(game.autoRate(i)) : '');
        cls(b, 'can', false);
        attr(b, 'data-tip', `<b>No.${i + 1} ${esc(s.name)}</b> ${s.jp}<br>${have} / 16 toys${game.setsOf(i).set ? ` · <u>${(game.setsOf(i).rainbow ? 'RAINBOW SET' : game.setsOf(i).full ? 'FULL SET' : 'SET').toLowerCase()} complete</u>` : ''}<br>Lucky cat: ${rate(game.autoRate(i))} · key <b>${i + 1}</b>`);
      } else {
        const cost = game.machineCost(i); const can = isNext && game.s.yen >= cost;
        txt(sl.b, yen(cost)); txt(sl.i, '');
        cls(b, 'can', can);
        attr(b, 'data-tip', isNext ? `<b>No.${i + 1} ${esc(s.name)}</b> ${s.jp}<br>16 new toys in richer capsules.<br>${can ? '<u>Click to open it!</u>' : `You need ${yen(cost - game.s.yen)} more.`}` : `<b>No.${i + 1} ???</b><br>Open the machines in order.`);
      }
    });
  }

  // ---------- tooltips: any element with data-tip (HTML) ----------
  let tipEl = null;
  function placeTip() {
    const r = tipEl.getBoundingClientRect(); const t = el.tip.getBoundingClientRect();
    let x = Math.max(6, Math.min(r.left + r.width / 2 - t.width / 2, window.innerWidth - t.width - 10));
    let y = r.top - t.height - 10;
    if (tipEl.closest('.side') && r.left - t.width - 14 > 6) { // rows of the right panel: beside it, so the row above stays readable
      x = r.left - t.width - 14; y = Math.max(6, Math.min(r.top + r.height / 2 - t.height / 2, window.innerHeight - t.height - 10));
    } else if (y < 6) y = Math.min(r.bottom + 10, window.innerHeight - t.height - 6);
    el.tip.style.left = `${Math.round(x)}px`; el.tip.style.top = `${Math.round(y)}px`;
  }
  function hideTip() { if (!tipEl) return; tipEl = null; el.tip.classList.remove('on'); }
  function showTip(target) { tipEl = target; html(el.tip, target.dataset.tip); placeTip(); el.tip.classList.add('on'); }
  document.addEventListener('pointerover', (ev) => {
    if (ev.pointerType === 'touch') return;
    const target = ev.target.closest ? ev.target.closest('[data-tip]') : null;
    if (target === tipEl) return;
    if (target) showTip(target); else hideTip();
  });
  document.addEventListener('pointerdown', hideTip, true);
  document.addEventListener('scroll', hideTip, true);
  window.addEventListener('blur', hideTip);
  document.documentElement.addEventListener('pointerleave', hideTip);

  // ---------- clicks ----------
  function pickMachine(i) {
    const m = game.s.machines[i];
    if (!m) return;
    if (m.unlocked) { actions.focus(i); render(true); return; }
    if (i === game.nextMachine()) { modals.offer(i); return; }
    audio.ui('deny');
    const n = game.nextMachine();
    fx.toast(`Machines open in order: <b>No.${n + 1} ${esc(SERIES[n].name)}</b> is next.`, { low: true, icon: 'lock' });
  }
  function buyMachine(i, btn) {
    if (actions.buyMachine(i)) { render(true); return; }
    deny(btn);
    if (i === game.nextMachine()) fx.toast(`<b>${esc(SERIES[i].name)}</b> needs ${yen(game.machineCost(i) - game.s.yen)} more.`, { low: true, icon: 'lock' });
  }
  const SEL = '[data-act],[data-tab],[data-focus],[data-buy-machine],[data-locked],[data-upgrade],[data-mult],[data-shop],[data-card]';
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest ? ev.target.closest(SEL) : null;
    if (!t) return;
    const d = t.dataset;
    if (d.act) {
      if (modals.act(d.act, t)) return;
      if (d.act === 'settings') modals.settings();
      else if (d.act === 'board') modals.board();
      else if (d.act === 'stats') modals.stats();
      else if (d.act === 'sound') { const a = audio.get(); const on = !(a.sfx || a.music); audio.set({ sfx: on, music: on }); drawSound(); audio.ui('click'); }
      return;
    }
    if (d.card) { modals.toyCard(d.card); return; }
    if (d.tab) { if (d.tab !== st.tab) setTab(d.tab); return; }
    if (d.focus !== undefined) { pickMachine(Number(d.focus)); return; }
    if (d.buyMachine !== undefined) { buyMachine(Number(d.buyMachine), t); return; }
    if (d.locked !== undefined) { pickMachine(Number(d.locked)); return; }
    if (d.mult) { st.mult = d.mult === 'max' ? 'max' : Number(d.mult); audio.ui('click'); render(true); return; }
    if (d.upgrade) { if (actions.upgrade(d.upgrade, st.mult)) render(true); else if (!t.classList.contains('maxed')) deny(t); return; }
    if (d.shop) { if (actions.shop(d.shop)) render(true); else if (!t.classList.contains('maxed')) deny(t); }
  });
  el.golden.addEventListener('click', () => { if (actions.golden()) render(true); });

  // ---------- render ----------
  let slowAt = 0; let goldOn = false; let yenBumpAt = 0; let rot = 0; let starAt = 0;
  function placeGolden() {
    const left = Math.random() < 0.5;
    sty(el.golden, '--gx', `${(left ? 4 + Math.random() * 9 : 78 + Math.random() * 8).toFixed(1)}%`);
    sty(el.golden, '--gy', `${(15 + Math.random() * 20).toFixed(1)}%`);
  }
  function fast() {
    txt(el.yen, yen(game.s.yen));
    const f = game.s.fever; const on = f.left > 0;
    cls(el.fever, 'on', on); cls(el.fever, 'hot', !on && f.gauge >= 75); cls(el.stage, 'fever-on', on);
    sty(el.feverFill, '--w', `${(on ? Math.min(1, f.left / game.feverTime()) * 100 : f.gauge).toFixed(1)}%`);
    txt(el.feverTxt, on ? `${f.left.toFixed(1)}s` : '');
    const g = game.s.golden.left;
    if (g > 0 !== goldOn) { goldOn = g > 0; if (goldOn) placeGolden(); el.golden.hidden = !goldOn; }
    if (goldOn) sty(el.goldenArc, '--off', (100 * (1 - g / ECON.golden.life)).toFixed(1));
  }
  function slow() {
    const fm = game.feverMult();
    txt(el.rate, `${yen(game.incomePerSec())}`);
    if (txt(el.toys, `${game.owned} / ${TOTAL_TOYS}`) && el.toys._seen) bump(el.toys); el.toys._seen = true;
    if (txt(el.score, fmt(game.score())) && el.score._seen) bump(el.score, 1.12); el.score._seen = true;
    txt(el.feverX, `x${fmt(fm)}`);
    attr(el.chipRate, 'data-tip', `<b>Yen per second</b><br>What your lucky cats earn by themselves, on average.<br>Your own cranks come on top.${game.feverOn ? `<br><em>FEVER: x${fmt(fm)} right now!</em>` : ''}`);
    attr(el.chipToys, 'data-tip', `<b>Toys</b> ずかん<br>Regular: ${game.regular} / ${REGULAR_TOYS}<br>SECRET: ${game.secrets} / ${TOTAL_TOYS - REGULAR_TOYS}<br>Every different toy: <u>+1% yen</u>.`);
    attr(el.chipScore, 'data-tip', `<b>Collector score</b><br>Rarity points x stars for every toy,<br>and more for HOLO copies.${leaderboard.enabled ? '<br>This is your ranking score.' : ''}`);
    const i = game.s.focus;
    txt(el.perCrank, `x${fmt(game.manualCapsules())}`); txt(el.catRate, rate(game.autoRate(i)));
    renderStrip();
    panels.render(game, st.tab);
    cls(el.shopDot, 'on', st.tab !== 'shop' && panels.shopHasDeal(game));
    modals.tick();
    if (tipEl) { if (!tipEl.isConnected || !tipEl.dataset.tip || !tipEl.getClientRects().length) hideTip(); else if (html(el.tip, tipEl.dataset.tip)) placeTip(); }
  }
  function render(force = false) {
    const now = performance.now();
    fx.tick(now);
    fast();
    if (force || now >= slowAt) { slowAt = now + SLOW_MS; slow(); }
  }

  // ---------- game events ----------
  function handle(events) {
    const now = performance.now();
    for (const e of events) {
      switch (e.type) {
        case 'pull':
          fx.pull(e, e.machine === game.s.focus);
          if (e.starUp && (e.starUp >= 4 || now - starAt > 1500)) { starAt = now; fx.toast(`${esc(TOY[e.toy].name)} ${starRow(e.starUp)}`, { low: true, chatter: true, icon: 'star' }); }
          break;
        case 'crank':
          if (e.manual) {
            rot += 90; sty(el.crankIco, '--rot', `${rot}deg`);
            if (now - yenBumpAt > 160) { yenBumpAt = now; bump(el.yen, 1.07); }
          }
          break;
        case 'unlock': fx.toast(`<b>NEW MACHINE!</b> ${esc(SERIES[e.machine].name)} ${SERIES[e.machine].jp}`, { kind: 'pink', icon: 'capsule', ms: 4000 }); break;
        case 'lucky': if (e.x >= 3 && fx.popups.wants(TOY[e.toy].rarity)) fx.toast(`<b>LUCKY x${fmt(e.x)}!</b> ${esc(TOY[e.toy].name)} is 1 in ${fmt(Math.round(e.odds))}, and it took ${fmt(e.wait)} capsule${e.wait === 1 ? '' : 's'}`, { kind: 'pink', icon: 'star', ms: 6000 }); break;
        case 'set': fx.toast(`<b>${SET_NAME[e.kind]}${e.kind === 'set' ? ' COMPLETE' : ''}!</b> ${esc(SERIES[e.machine].name)}: all yen x${e.mult}${e.kind === 'set' ? '' : ' more'}`, { kind: 'gold', icon: 'crown', ms: e.kind === 'set' ? 4500 : 7000, must: e.kind !== 'set' }); break;
        case 'fever': fx.toast(`<b>FEVER!</b> フィーバー Every machine pays x${fmt(e.mult)} for ${Math.round(e.time)}s`, { kind: 'pink', icon: 'bulb', low: true, chatter: true }); break;
        case 'golden': fx.toast('<b>ラッキー!</b> A golden capsule: catch it!', { kind: 'gold', icon: 'goldcap', low: true, chatter: true }); break;
        case 'goldenClaim':
          if (e.kind === 'yen') fx.toast(`<b>大当たり!</b> +${yen(e.yen)}`, { kind: 'gold', icon: 'yen', ms: 3200, chatter: true });
          else if (e.kind === 'fever') fx.toast('<b>INSTANT FEVER!</b> フィーバー', { kind: 'gold', icon: 'goldcap', ms: 3200, chatter: true });
          else fx.toast(`<b>10-PULL!</b> Ten capsules, the last one SR or better`, { kind: 'gold', icon: 'goldcap', ms: 3200, chatter: true });
          bump(el.yen, 1.15);
          break;
        case 'win': modals.ending('win'); break;
        case 'complete': modals.ending('complete'); break;
        default:
      }
    }
  }

  if (firstTime) modals.title();
  setTab('machine', true);

  return {
    render, handle, pickMachine,
    setGame(next) { game = next; goldOn = false; el.golden.hidden = true; fx.clear(); modals.reset(); render(true); },
    // After loading a save: what the cats did while the game was closed. With no cat on duty there is nothing to report.
    welcomeBack(sum) { if (sum.pulls > 0) modals.welcome(sum); else fx.toast('<b>おかえり!</b> Welcome back.', { kind: 'good', icon: 'cat' }); },
    // A short note after a hidden tab or a long hitch (main.js adds up what the cats did meanwhile).
    away(sum) { fx.toast(`<b>おかえり!</b> The cats opened ${fmt(sum.pulls)} capsules: +${yen(sum.yen)}${sum.newToys.length ? ` · ${sum.newToys.length} NEW` : ''}`, { kind: 'good', icon: 'cat', ms: 5000 }); },
    toast: (h, o) => fx.toast(h, o),
    modalOpen: () => modals.isOpen(),
    closeModal: () => modals.close(),
    setTab,
  };
}
