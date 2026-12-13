'use strict';
/**
 * Presales Demo template: its own functional checks, run by factory/runtime/check.js on every demo (not part of the
 * deliverable). They read what the demo itself declares (its steps, stops and click actions); nothing here names a product.
 *
 *   step(i)      in the page, on step i (0-based), settled → { issues: [], card: 0 | 1 }
 *   journey(t)   the interaction scenario, once per demo. t = { p, ev, key, click, settle, ok, load }
 *   decor        selectors of decorative or lingering animations that are not waited for
 */
const decor = '#dx-ribbon, #dx-fx, #dx-beacon, #dx-edge';

function step(i) {
  const R = DemoRuntime.active, P = DemoPlayer, s = P.steps[i], st = R.stops[R.stop], out = [], $ = id => document.getElementById(id), rect = e => e.getBoundingClientRect();
  if (R.step !== i || P.index !== i) out.push('shows step ' + (R.step + 1) + ' (player ' + (P.index + 1) + ')');
  if ($('dx-ctl').querySelector('.num').textContent !== String(i + 1)) out.push('the control shows ' + $('dx-ctl').querySelector('.num').textContent);
  const d = P.frameDoc; if (!d || !d.body || !d.body.querySelector('[data-capture-id]')) return { issues: [...out, 'screen did not load'], card: 0 };
  const deep = (r, id) => { const x = r.querySelector('[data-capture-id="' + id + '"]'); if (x) return x; for (const n of r.querySelectorAll('*')) if (n.shadowRoot) { const y = deep(n.shadowRoot, id); if (y) return y; } return null; };
  for (const id of [st.points[R.point].on, ...(st.points[R.point].also || []), ...st.acts.map(a => a.id)]) if (id && !deep(d, id)) out.push('element #' + id + ' is not on the screen');
  const shown = e => e.classList.contains('in'), meets = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  if (st.kind) {
    const g = $('dx-page'); if (!shown(g) || g.className.indexOf(st.kind) < 0) out.push(st.kind === 'open' ? 'opening not shown' : 'completion not shown');
    if (typeof BRAND === 'object' && BRAND && BRAND.logo && !g.querySelector('.brand img')?.naturalWidth) out.push('brand logo not shown');
    const q = rect(g); if (q.top < -1 || q.left < -1 || q.bottom > innerHeight + 1 || q.right > innerWidth + 1) out.push('page outside the window');
    const fine = g.querySelector('.fine'), act = g.querySelector('.row .bt.main');   // the template's illustrative statement (D-P30), and the actions, in view
    if (!fine || !/Illustrative demonstration/.test(fine.textContent) || rect(fine).bottom > q.bottom + 1 || rect(fine).height < 10) out.push('illustrative statement not shown');
    if (!act || rect(act).bottom > rect(fine || g).top + 1) out.push('page actions hidden');
    if (meets(q, rect($('dx-ctl')))) out.push('page covers the control');
    return { issues: out, card: 0 };
  }
  const note = $('dx-note'), x = R.said, beacon = $('dx-beacon'), edge = $('dx-edge');
  if (!!x !== shown(note)) out.push(x ? 'narration not shown' : 'narration shown without words');
  if (x) {
    const q = rect(note), say = note.querySelector('.say').textContent.trim();
    if (!say || (s.title && note.querySelector('h2').textContent !== s.title)) out.push('narration incomplete');
    if (q.top < 0 || q.left < 0 || q.bottom > innerHeight || q.right > innerWidth) out.push('narration outside the window');
    const marks = [...document.querySelectorAll('#dx-focus, .dx-focus')].filter(shown), whole = marks[0] && rect(marks[0]).width * rect(marks[0]).height > innerWidth * innerHeight * .58;
    if (x.on && R.visible(x.on) && !note.dataset.side && !whole) out.push('narration does not point at #' + x.on);
    if (x.on && !marks.length) out.push('no highlight for #' + x.on);
    for (const id of x.also || []) if (!R.visible(id)) out.push('#' + id + ' is explained but not in view');
    if (!x.on && note.dataset.side) out.push('narration points at nothing');
    if (shown(beacon) && meets(q, rect(beacon.querySelector('svg')))) out.push('narration covers the beacon');
    if (meets(q, rect($('dx-ctl')))) out.push('narration covers the control');
  }
  const later = st.points.some((q, k) => k > R.point && q.words);   // the click is shown after the last explanation on the screen
  if (later && (shown(beacon) || shown(edge))) out.push('the click is shown before the last explanation on this screen');
  if (st.acts.length && !st.acts[0].hidden && R.target && !later) {
    if (!shown(beacon) && !shown(edge)) out.push('no beacon for #' + R.target);
    if (shown(beacon)) {   // its tip is at the control, not somewhere else
      const m = /translate\(([-\d.]+)px, ?([-\d.]+)px\)/.exec(beacon.style.transform), e = deep(d, R.target), er = e && rect(e), fr = rect(d.defaultView.frameElement), k = fr.width / d.defaultView.innerWidth;
      if (m && er && (er.width || er.height)) { const a = rect($('stage')), X = +m[1] + a.left, Y = +m[2] + a.top; if (X < fr.left + er.left * k - 8 || X > fr.left + er.right * k + 8 || Y < fr.top + er.top * k - 8 || Y > fr.top + er.bottom * k + 8) out.push('beacon is away from #' + R.target); }
    }
  }
  return { issues: out, card: x ? 1 : 0 };
}

async function journey({ p, ev, key, click, settle, ok, load }) {
  const at = () => ev(() => { const R = DemoRuntime.active; return { stop: R.stop, point: R.point, step: R.step }; });
  const info = await ev(() => ({ stops: DemoRuntime.active.stops, chapters: DemoPlayer.chapters, ids: DemoPlayer.steps.map(s => s.id) })), ST = info.stops;
  const on = async i => { await ev(i => { DemoRuntime.active.goStep(i); }, i); await settle('step ' + (i + 1)); };
  const key1 = async k => { await key(k); await p.waitForTimeout(60); await settle('key ' + k); };
  const lastOf = k => ST[k].points[ST[k].points.length - 1].i;
  if (!(await load(''))) return;
  ok('starts at the first step', (await at()).step === 0);
  // a click that leads on: the presenter's own, and the assisted one
  const k = ST.findIndex((s, i) => !s.kind && s.acts.length && s.acts[0].type === 'next' && ST[i + 1] && ST[i + 1].v !== s.v && !ST[i + 1].type);
  if (k >= 0) {
    await on(lastOf(k));
    await ev(() => document.getElementById('dx-beacon').click()); await p.waitForTimeout(60); await settle('click');
    ok('a click on the control leads on', (await at()).stop === k + 1, JSON.stringify(await at()));
    await key1('ArrowLeft');
    const b = await at(); ok('Previous returns to the last explanation', b.stop === k && b.step === lastOf(k), JSON.stringify(b));
    // the cursor is shown only briefly: its press on the control is noted in the page, so a busy machine cannot miss it
    await ev(() => { const g = document.getElementById('dx-ghost'); window.__ghost = false; new MutationObserver((_, o) => { if (g.classList.contains('in') && g.classList.contains('press')) { window.__ghost = true; o.disconnect(); } }).observe(g, { attributes: true }); });
    await key('ArrowRight');
    const ghost = await p.waitForFunction(() => window.__ghost, null, { timeout: 5000 }).then(() => true, () => false);
    await settle('assisted Next');
    ok('Next shows the cursor and carries out the click', ghost && (await at()).stop === k + 1, 'cursor ' + ghost + ' ' + JSON.stringify(await at()));
    ok('the cursor leaves after the click', await ev(() => !document.getElementById('dx-ghost').classList.contains('in') && !document.documentElement.classList.contains('assist')));
    // a click anywhere else stays, and brings the intended view back
    await on(lastOf(k));
    const sig = () => ev(() => { const o = [], w = r => { for (const e of r.querySelectorAll('*')) { if (e.scrollTop || e.scrollLeft) o.push([e.dataset.captureId, Math.round(e.scrollTop), Math.round(e.scrollLeft)].join(':')); if (e.shadowRoot) w(e.shadowRoot); } }; w(DemoPlayer.frameDoc); return o.join(' '); });
    const before = await sig();
    await ev(() => { const d = DemoPlayer.frameDoc, x = [...d.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 200 && e.clientHeight > 200 && /auto|scroll/.test(d.defaultView.getComputedStyle(e).overflowY)); if (x) x.scrollTop += 5000; }); await p.waitForTimeout(400);
    const moved = await sig() !== before, hidden = !(await ev(() => DemoRuntime.active.visible(DemoRuntime.active.target)));
    await p.mouse.click(700, 845); await p.waitForTimeout(60); await settle('click elsewhere');
    const w = await at(); ok('a click elsewhere does not leave the step', w.stop === k && w.step === lastOf(k), JSON.stringify(w));
    if (moved && hidden) ok('a click elsewhere brings the control back into view', await ev(() => DemoRuntime.active.visible(DemoRuntime.active.target)));
  }
  // recorded typing
  const ty = ST.findIndex((s, i) => s.type && i > 0);
  if (ty > 0) {
    await on(lastOf(ty - 1)); await key1('ArrowRight');
    const v = await ev(id => { const f = r => { const x = r.querySelector('[data-capture-id="' + id + '"]'); if (x) return x; for (const n of r.querySelectorAll('*')) if (n.shadowRoot) { const y = f(n.shadowRoot); if (y) return y; } }; return (f(DemoPlayer.frameDoc) || {}).value; }, ST[ty].type.id);
    ok('the recorded entry is typed', (await at()).stop === ty && v === ST[ty].type.text, v);
  }
  // every recorded entry is typed in the view where the viewer clicked its field: nothing scrolls and the field stays put until the text is complete
  const moved = [];
  for (const [k, s] of ST.entries()) {
    if (!(s.type && k > 0)) continue;
    await on(lastOf(k - 1));
    const shown = await ev(id => {   // the field fully shown where it is clicked; then one sample per frame until the demo is still
      const f = r => { const x = r.querySelector('[data-capture-id="' + id + '"]'); if (x) return x; for (const n of r.querySelectorAll('*')) if (n.shadowRoot) { const y = f(n.shadowRoot); if (y) return y; } };
      const view = d => { const o = {}; for (const e of d.querySelectorAll('[data-capture-id]')) if (e.scrollTop || e.scrollLeft) o[e.dataset.captureId] = e.scrollTop + ',' + e.scrollLeft; return o; };
      const here = DemoPlayer.frameDoc, c = here && f(here), was = here ? view(here) : {}, log = window.__typed = [];
      const tick = () => {
        const d = DemoPlayer.frameDoc, e = d && f(d);
        if (e) { const now = view(d), off = Object.keys({ ...was, ...now }).some(i => (now[i] || '0,0') !== (was[i] || '0,0') && (i in now || d.querySelector('[data-capture-id="' + i + '"]'))); log.push([e.value.length, Math.round(e.getBoundingClientRect().top), off]); }
        if (log.length < 3000 && !(DemoRuntime.active.settled && log.length > 10)) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      return !!c && DEMO_REACH.visibility(c).ratio > .9;
    }, s.type.id);
    await key1('ArrowRight');
    const t = await ev(n => { const l = window.__typed.filter(([v]) => v < n && window.__typed.some(([w]) => w > 0)); return { tops: [...new Set(l.filter(([v]) => v > 0).map(([, y]) => y))], off: l.some(([, , o]) => o) }; }, s.type.text.length);
    if (t.tops.length > 1 || (shown && t.off)) moved.push('stop ' + k + ' (#' + s.type.id + '): ' + (t.off ? 'scrolled from the view where the field was clicked' : 'field moved ' + t.tops.slice(0, 4).join(' → ')));
  }
  if (ST.some((s, k) => s.type && k > 0)) ok('the screen stays still while an entry is typed', !moved.length, moved.join('; '));
  // several explanations on one screen
  const many = ST.findIndex(s => !s.kind && s.points.filter(q => q.words).length > 1);
  if (many >= 0) {
    const said = ST[many].points.filter(q => q.words);
    await on(said[0].i); await key1('ArrowRight');
    ok('Next shows the next explanation on the same screen', (await at()).step === said[1].i);
    await key1('h'); ok('H hides the narration', await ev(() => !document.getElementById('dx-note').classList.contains('in')));
    await key1('h'); ok('H shows it again', await ev(() => document.getElementById('dx-note').classList.contains('in')));
  }
  // every chapter, the menu, the step number, related guides off, appearance
  await key('c'); await click('#dx-menu [data-view="chapters"]'); await p.waitForTimeout(80);
  const menu = await ev(() => ({ open: !document.getElementById('dx-menu').hidden, chapters: document.querySelectorAll('#dx-menu [data-ch]').length }));
  ok('the menu lists every chapter', menu.open && menu.chapters === Math.max(1, info.chapters.length), JSON.stringify(menu));
  if (info.chapters.length > 1) { await click('#dx-menu [data-ch="1"]'); await settle('chapter 2'); ok('a chapter opens at its first step', (await at()).step === info.chapters[1].start, JSON.stringify(await at())); await key('c'); }
  else await click('#dx-menu [data-view="main"]');
  await p.waitForTimeout(80);
  ok('the menu shows the step of the flow', (await ev(() => document.querySelector('#dx-menu .top span').textContent)) === 'Step ' + ((await at()).step + 1) + ' of ' + info.ids.length);
  ok('interactive guides are off when there are none', await ev(() => (DEMO_DATA.guides.length > 0) === !document.querySelector('#dx-menu [data-view="guides"]').disabled && (DEMO_DATA.guides.length > 0 || document.getElementById('dx-book').hidden)));
  // Explore How: offered where it helps, opens over the demo, takes the keys, and leaves the demo exactly as it was
  const offer = await ev(() => DEMO_DATA.guides.map(g => ({ id: g.id, step: g.steps.find(i => DemoRuntime.active.stops.some(s => !s.kind && s.points.some(q => q.i === i))) })).find(g => g.step != null));
  if (offer) {
    const state = () => ev(() => JSON.stringify([DemoRuntime.active.stop, DemoRuntime.active.point, DemoRuntime.active.step, location.hash, (document.getElementById('dx-note').getAttribute('style') || ''), [...DemoPlayer.frameDoc.querySelectorAll('*')].filter(e => e.scrollTop || e.scrollLeft).map(e => [e.dataset.captureId, e.scrollTop, e.scrollLeft])]));
    await key('Escape'); await on(offer.step);
    ok('Explore How is offered at its step', await ev(() => !document.getElementById('dx-book').hidden));
    const was = await state();
    await click('#dx-book'); await click('#dx-guides [data-guide="' + offer.id + '"]');
    const inside = () => p.frames().find(f => f !== p.mainFrame() && f.url().startsWith('blob:') && f.parentFrame() === p.mainFrame());
    for (let k = 0; k < 150 && !(inside() && await inside().evaluate(() => !!(window.GuideRuntime && GuideRuntime.active && DemoPlayer.frameDoc)).catch(() => false)); k++) await p.waitForTimeout(200);
    const title = inside() ? await inside().evaluate(() => DemoPlayer.title).catch(() => null) : null;
    ok('the guide opens', !!title && title === await ev(id => DEMO_DATA.guides.find(g => g.id === id).title, offer.id), String(title));
    for (const k of ['ArrowRight', 'ArrowRight', ' ', 'Home', 'c']) await p.keyboard.press(k);
    ok('keys stay in the guide', await ev(() => !!document.querySelector('#dx-guide iframe')));
    await click('#dx-guide [data-do="closeGuide"]'); await p.waitForTimeout(400);
    ok('Back to demo returns to exactly the same state', await ev(() => !document.getElementById('dx-guide')) && (await state()) === was, was + ' / ' + await state());
    await key1('ArrowRight'); ok('the demo goes on', (await state()) !== was);
    await key('c');
  }
  await click('#dx-menu [data-view="look"]'); await click('#dx-menu [data-set="mode:dark"]'); await click('#dx-menu [data-set="accent:blue"]');
  const look = () => ev(() => document.documentElement.dataset.mode + ' ' + getComputedStyle(document.documentElement).getPropertyValue('--base').trim());
  ok('dark and an accent apply', /^dark #2b62d4/.test(await look()), await look());
  await load(''); ok('and are kept', /^dark/.test(await look()));
  await ev(() => { for (const x of Object.keys(localStorage)) if (x.startsWith('demo-view:')) localStorage.removeItem(x); });
  // deep links
  const deep = Math.min(info.ids.length - 1, lastOf(Math.max(many, 0)));
  await load('#step=' + info.ids[deep]); ok('a deep link opens its step', (await at()).step === deep, JSON.stringify(await at()));
  // the end
  await on(info.ids.length - 1); await key1('ArrowRight'); ok('Next at the end stays there', (await at()).step === info.ids.length - 1);
}

module.exports = { step, journey, decor };
