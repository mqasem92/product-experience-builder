'use strict';
/**
 * Coach Guide Template: its own functional checks, run by factory/runtime/check.js on every guide built with it
 * (not part of the deliverable; build-demo.js loadThemes reads only shell.html, theme.css, theme.js, theme.json).
 *
 *   step()       runs in the page on the current, settled learner step (inside check.js's one walk over all steps):
 *                panel rendering (C2.2) and semantic rendering (C2.3: examples in the card and the floating bar, at most
 *                one highlighted control, no raw bold). Returns { issues: [], stats: {} }.
 *   journey(t)   the interaction scenario, once per guide: introduction, Before you start dialog, start, click-to-advance,
 *                keys, panel hiding, Contents drawer, shortcuts, appearance and persistence, URL options, task page,
 *                completion, restart, narrow widths. t = { p, ev, key, click, settle, ok, url }; settle(what, legacyMs) waits
 *                for the guide's settle signal (a timeout is a failure; builds without the signal wait legacyMs).
 *   decor        selectors of purely decorative animations check.js does not wait for (the hero preview's cursor).
 */
const decor = '#hcur, #pvw-c';

function step() {
  const R = GuideRuntime.active, c = R.cur(), k = R.S.k, out = [], st = {};
  const hero = R.isPage(c), sc = document.getElementById('lp-scroll'), g = R.group(k);
  if (hero) { if (document.getElementById('hero').hidden) out.push('full-page moment not shown'); if (c.kind === 'task') st.task = 1; return { issues: out, stats: st }; }
  const card = sc.querySelector('.lr-card'), gn = g && g.ks.length > 1 ? g.ks.length : 0;
  if (!document.getElementById('hero').hidden || !card) out.push('step panel missing');
  if ((c.kind === 'review') !== !!sc.querySelector('.lr-card.see')) out.push('review/action card mismatch');
  const seg = sc.querySelectorAll('.lr-seg i').length, also = sc.querySelectorAll('.lr-also li').length;
  if (gn && (seg !== gn || also !== gn - 1)) out.push('group segments ' + seg + '/' + gn + ', also ' + also);
  const learn = !!(c.learn || (c.group != null && R.G.groups[c.group].learn)), ins = !!sc.querySelector('.lr-ins');
  if (learn && !ins) out.push('learning content not shown');
  if (sc.scrollWidth > sc.clientWidth + 1) out.push('horizontal overflow in the panel');
  if ([...sc.querySelectorAll('li')].some(e => getComputedStyle(e).textDecorationLine.includes('line-through'))) out.push('strikethrough');
  if (document.querySelector('.val-c,[data-copy]') || document.querySelector('.p-rs')) out.push('copy button or resize handle present');
  if (!(sc.querySelector('h2')?.textContent || '').trim()) out.push('empty title');
  // semantic rendering (C2.3)
  if (/action|review/.test(c.kind) && card) {
    const want = (c.ui && c.ui.example) || [], ex = card.querySelectorAll('.lr-ex .exv').length, fex = document.querySelectorAll('#float .f-ex .exv').length;
    if (ex !== want.length || fex !== want.length) out.push('example shown ' + ex + '/' + want.length + ' (floating bar ' + fex + ')');
    const tg = card.querySelectorAll('.ins .tg').length;
    if (tg > 1) out.push(tg + ' highlighted controls');
    if (/\*\*|<strong/.test(card.innerHTML)) out.push('raw bold in the card');
    st.example = ex ? 1 : 0; st.highlight = tg;
  }
  st.grouped = gn ? 1 : 0; st.review = c.kind === 'review' ? 1 : 0; st.insight = ins ? 1 : 0;
  return { issues: out, stats: st };
}

async function journey(t) {
  const { p, ev, key, settle, ok } = t;
  const st = () => ev(() => { const R = GuideRuntime.active, s = document.getElementById('stage').getBoundingClientRect(), c = document.querySelector('.g-cursor');
    return { k: R.S.k, kind: R.cur().kind, n: R.L.length, zoom: R.S.zoom, stage: { x: Math.round(s.left), y: Math.round(s.top), w: Math.round(s.width), h: Math.round(s.height) }, cursor: c ? !c.classList.contains('away') : false,
      drawer: document.documentElement.classList.contains('drawer-open'), panel: document.documentElement.dataset.panel, mode: document.documentElement.dataset.mode }; });
  const accent = () => ev(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  const press = async (k, what, ms) => { await key(k); await settle(what, ms); };

  // opening
  let s = await st(); ok('opens on the introduction', s.kind === 'intro', s.kind);
  const intro = await ev(() => ({ h1: document.querySelector('.hero h1')?.textContent, meta: [...document.querySelectorAll('.hero .meta span')].map(x => x.textContent), ph: (() => { const r = document.getElementById('pvw-f')?.getBoundingClientRect(); return r && { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width) }; })(), tilt: getComputedStyle(document.getElementById('stage')).transform !== 'none', prereq: !!document.querySelector('.prereq') }));
  ok('intro: title and exactly three metadata items', intro.h1 && intro.meta.length === 3, intro.meta.join(' · '));
  ok('intro: live first screen placed over the tilted preview', intro.ph && Math.abs(intro.ph.w - s.stage.w) < 40 && intro.tilt, JSON.stringify({ ph: intro.ph, stage: s.stage }));
  if (intro.prereq) {
    const before = await ev(() => document.querySelector('.copy').getBoundingClientRect().height);
    await t.click('.prereq'); await settle('Before you start dialog', 450);
    const d = await ev(() => ({ open: document.getElementById('dlg').classList.contains('open'), n: document.querySelectorAll('.dlg-b li').length, h: document.querySelector('.copy').getBoundingClientRect().height }));
    ok('Before you start: dialog opens, no layout shift', d.open && d.n > 0 && Math.abs(d.h - before) < 1, d.n + ' items');
    await press('ArrowRight', 'arrow key with the dialog open', 300); ok('dialog open: arrow keys do not advance', (await st()).k === 0);
    await press('Escape', 'dialog closing', 300); ok('dialog closes with Escape', !(await ev(() => document.getElementById('dlg').classList.contains('open'))));
  }
  // start
  await t.click('.hero .btn.primary'); await settle('first step after Start', 2600); s = await st();
  const pv = await ev(() => { const r = document.getElementById('pv').getBoundingClientRect(), l = document.querySelector('.lp').getBoundingClientRect(); return { pvx: r.left, pvw: r.width, lpx: l.left, lpw: l.width }; });
  ok('step view: panel on the left, live screen inside the product area', pv.lpx < pv.pvx && s.stage.x >= pv.pvx && s.stage.x + s.stage.w <= pv.pvx + pv.pvw + 1, JSON.stringify(pv) + ' stage ' + JSON.stringify(s.stage));
  ok('cursor shown on the first step', s.cursor);
  ok('stage not tilted on steps', await ev(() => getComputedStyle(document.getElementById('stage')).transform === 'none'));
  // click-to-advance, keyboard, buttons
  const first = await ev(() => GuideRuntime.active.L.findIndex(x => x.kind === 'action' && x.click));
  await ev(k => { GuideRuntime.active.go(k); }, first); await settle('first clickable step', 2400);
  const clicked = await ev(() => { const R = GuideRuntime.active, d = DemoPlayer.frameDoc, e = d.querySelector('[data-capture-id="' + R.cur().click + '"]'); if (!e) return null; const k0 = R.S.k; e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: d.defaultView })); return k0; });
  await settle('step after the click', 400); ok('click on the highlighted control advances', clicked != null && (await st()).k === clicked + 1, 'from ' + clicked);
  let k0 = (await st()).k; await press('ArrowRight', '→', 300); const kA = (await st()).k; await press('ArrowLeft', '←', 300);
  ok('→ and ← navigate', kA === k0 + 1 && (await st()).k === k0);
  await t.click('.nav .btn.primary'); await settle('Next button', 300); ok('Next button advances', (await st()).k === k0 + 1); await t.click('.nav .btn.ghost'); await settle('Back button', 300);
  await press('z', 'focus zoom on', 900); ok('Z: focus zoom on', (await st()).zoom); await press('z', 'focus zoom off', 700);
  const w0 = (await st()).stage.w; await press('h', 'panel hidden', 900); s = await st();
  const fl = await ev(() => getComputedStyle(document.getElementById('float')).opacity);
  ok('H: panel hidden, larger screen, floating bar', s.panel === 'off' && s.stage.w > w0 && +fl > .9, w0 + ' → ' + s.stage.w);
  await press('h', 'panel shown', 700);
  await press('c', 'Contents drawer', 600); ok('C: Contents drawer opens', (await st()).drawer);
  k0 = (await st()).k; await press('ArrowRight', 'arrow key with the drawer open', 300); ok('drawer open: arrows do not advance', (await st()).k === k0);
  const row = await ev(() => { const b = [...document.querySelectorAll('#drawer [data-go]')].find(x => +x.dataset.go > GuideRuntime.active.S.k + 2 && (!x.closest('.tk') || x.closest('.tk').classList.contains('open')) && !x.closest('.chs:not(.tk.open > .chs)')); return b ? +b.dataset.go : -1; });
  if (row >= 0) { await t.click('#drawer [data-go="' + row + '"]'); await settle('drawer row', 500); s = await st(); ok('drawer: a row navigates and closes the drawer', s.k === row && !s.drawer); }
  await press('c', 'drawer', 300); await press('Escape', 'drawer closing', 300); ok('Escape closes the drawer', !(await st()).drawer);
  await press('?', 'shortcuts', 200); ok('? shows keyboard shortcuts', await ev(() => document.getElementById('pop-keys').classList.contains('open'))); await press('Escape', 'shortcuts closing', 200);
  // appearance and persistence
  await t.click('[data-a="look"]'); await settle('appearance menu', 250); await t.click('[data-mode="dark"]'); await settle('dark mode', 200); await t.click('[data-acc="teal"]'); await settle('accent', 200);
  ok('appearance: dark mode and accent applied', (await st()).mode === 'dark' && await accent() === '#0f9f8f');
  await press('Escape', 'appearance menu closing', 300);
  await t.load(''); ok('appearance remembered after reload', (await st()).mode === 'dark');
  await ev(() => { for (const x of Object.keys(localStorage)) if (x.startsWith('coach-guide')) localStorage.removeItem(x); });
  await t.load('?mode=dark&accent=rose'); ok('URL ?mode=dark&accent=rose applied', (await st()).mode === 'dark' && await accent() === '#e5484d');
  await ev(() => { for (const x of Object.keys(localStorage)) if (x.startsWith('coach-guide')) localStorage.removeItem(x); }); await t.load('');
  // task transition (composed guides) and completion
  const tk = await ev(() => GuideRuntime.active.L.findIndex(x => x.kind === 'task'));
  if (tk >= 0) { await ev(k => { GuideRuntime.active.go(k); }, tk); await settle('task page', 1800); ok('task transition page: badge, chapters, live preview', await ev(() => !!document.querySelector('.hero .badge') && !!document.querySelector('.hero .chips') && getComputedStyle(document.getElementById('stage')).transform !== 'none')); }
  await ev(() => { GuideRuntime.active.go(GuideRuntime.active.L.length - 1); }); await settle('completion page', 1800);
  const dn = await ev(() => ({ logo: typeof BRAND !== 'object' || !BRAND || !BRAND.logo || !!document.querySelector('.hero .brand.end img')?.naturalWidth, wins: document.querySelectorAll('.win,.tile').length, stage: getComputedStyle(document.getElementById('stage')).opacity, pnum: document.getElementById('pnum').textContent }));
  ok('completion page: logo of a registered brand, achievements, product hidden, "Complete"', dn.logo && dn.wins > 0 && dn.stage === '0' && dn.pnum === 'Complete', JSON.stringify(dn));
  await press('r', 'restart', 1500); ok('R restarts on the introduction', (await st()).k === 0);
  // narrow widths
  for (const [w, h] of [[1024, 768], [420, 860]]) {
    await p.setViewportSize({ width: w, height: h }); await ev(k => { GuideRuntime.active.go(k); }, first + 1); await settle(w + 'px layout', 1800);
    const o = await ev(() => ({ x: document.documentElement.scrollWidth > innerWidth + 1, sc: (() => { const e = document.getElementById('lp-scroll'); return e.scrollWidth > e.clientWidth + 1; })(), stage: document.getElementById('stage').getBoundingClientRect().width }));
    ok(w + 'px: no horizontal scrolling, screen visible', !o.x && !o.sc && o.stage > 100, JSON.stringify(o));
  }
}

module.exports = { step, journey, decor };
