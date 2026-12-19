'use strict';
/**
 * Implementation Playbook template: its own functional checks, run by factory/runtime/check.js on every folder with a
 * playbook.html (not part of the deliverable; the playbook build reads only look.js, shell.html, theme.css, theme.js).
 *
 *   quiet()      in the page: PlaybookRuntime.settled and no running finite animation, on three consecutive polls.
 *   layout()     in the page: the geometry of whatever is shown. Nothing scrolls sideways; the header, the plan and the
 *                reading column never intersect; header items stay inside the header; the sticky step bar sits under the
 *                header; a step with notes has its step notes panel (V3), inside the window and never on the step's text; the practice strip and the practice bar keep their items inside;
 *                plan rows are at least 28 px; buttons hold their content; open popovers and dialogs fit the window; no raw
 *                instruction markup ({kind:…}, **) and no internal field reaches the page. Returns { issues, below, navScroll }.
 *   inspect()    in the page: the task view against the data (title, steps, the open step, the outcome's criteria).
 *   walk(t, o)   every in-scope task, each step open and the outcome (o.light: the first, the longest, the longest-titled and
 *                the last task), at the page's window size: inspect() and layout() at the top of each view and scrolled to the
 *                end of the open step (the sticky bar). The header and the plan never move between views; the selected task
 *                stays in view in the plan; a small playbook (12 tasks or fewer) never scrolls the plan at 1366x768 or larger;
 *                reading never completes anything. Returns { views, tasks, below, sheetScroll, navScroll }.
 *   journey(t)   the interaction scenario, once (acceptance criteria A to F of P3.5): addressing (#welcome, #task=, #step=,
 *                #step=<task>.wrap, &item=), history, required-only progress and "next", completion and undo, the
 *                learner-answered step (unanswered, Yes, No, the scope notice across a reload, Reopen and Keep), repeat items
 *                (tabs, arrows, address, resume, unknown item), an action note lights its action, Before you start open on
 *                first entry and the open section remembered per task, implementation paths (the pick shows only its lines,
 *                persists, and every option has a line), command blocks (copy text, placeholders), the sidebar ([, reading place kept,
 *                phases collapse), appearance (theme, accent, persistence, restore defaults, no flash), contrast of every
 *                theme and accent, the menu (How to read, All deliverables, Reset), state v1 migration, corrupt and blocked
 *                storage, the page outside the plan, the drawer at 700x900, key window sizes; then practice().
 *   practice(t)  Practice Mode, when the playbook offers practice: the strip only where a step links a guide; entry at the
 *                linked chapter; one history entry and one fresh frame per opening; Back, Escape (in the playbook and
 *                forwarded from the simulation only when it used nothing) and the return button; skipped chapters, the
 *                recovery ("Practise <chapter>") and practised only after every chapter from the linked one; seen chapters
 *                persist; practice never completes a task; layout() in every state.
 *   t = { p, ev, key, click, settle(what), load(q), ok(name, pass, info), issue(text), open(viewport, init) }
 */
function quiet() {
  const R = window.PlaybookRuntime, idle = !!(R && R.settled);
  const anim = idle && document.getAnimations().some(a => a.playState === 'running' && isFinite(a.effect && a.effect.getComputedTiming().endTime));
  window.__quiet = idle && !anim ? (window.__quiet || 0) + 1 : 0;
  return window.__quiet >= 3;
}

// in the page: geometry of the current view
function layout() {
  const out = [], $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], E = 0.75;
  const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r : null; };
  const vis = e => { if (!e || !e.getClientRects().length) return false; for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; } return true; };
  const cut = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > E && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > E;
  const fmt = r => r ? [r.left, r.top, r.width, r.height].map(Math.round).join(',') : '-';
  const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  const inside = (box, n, sel) => { const r = R(box); if (!r || !vis(box)) return; let bad = 0;
    for (const e of box.querySelectorAll(sel || '*')) { const q = R(e); if (!q || !vis(e) || (e.closest('svg') && e.tagName.toLowerCase() !== 'svg')) continue;
      if (q.left < r.left - E || q.right > r.right + E || q.top < r.top - E || q.bottom > r.bottom + E) { if (!bad++) out.push(n + ': ' + name(e) + ' ' + fmt(q) + ' extends outside ' + fmt(r)); } }
    if (bad > 1) out.push(n + ': ' + (bad - 1) + ' more element(s) outside'); };
  const de = document.documentElement;
  // the layout width: the window less the scrollbar gutter V3 keeps stable (html { scrollbar-gutter: stable }); the root still
  // reports the whole window, the body the width the page lays out in
  const innerWidth = Math.min(de.clientWidth, Math.round(document.body.getBoundingClientRect().right) || de.clientWidth);
  if (de.scrollWidth > innerWidth + 1) out.push('the page scrolls sideways (' + de.scrollWidth + ' > ' + innerWidth + ')');
  // the instruction language is always rendered; internal fields never reach the page
  // (textContent: also what a closed explanation holds; a path or item guard is markup too)
  const txt = ($('#main') || document.body).textContent + ' ' + (($('#plan') || {}).innerText || '');
  const raw = /\{(app|svc|ref|nav|btn|field|val|opt|see|v):[^{}]*\}|\*\*[^*]+\*\*|(?:^|\s)\?[a-z][a-z0-9-]*=[a-z][a-z0-9-]*:/i.exec(txt); if (raw) out.push('raw instruction markup on the page: "' + raw[0].slice(0, 40) + '"');
  // Practice Mode: the bar and the simulation fill the window; the bar keeps its items
  const px = $('#px');
  if (px && !px.hidden) {
    const bar = R($('#pxBar')), st = R($('#pxStage'));
    if (!bar || !st) out.push('Practice Mode without its bar or simulation');
    else {
      if (bar.top > E || Math.abs(bar.width - innerWidth) > 1 || st.top < bar.bottom - E || st.bottom > innerHeight + E || st.left < -E || st.right > innerWidth + E || st.width * st.height < 0.9 * innerWidth * (innerHeight - bar.bottom)) out.push('Practice Mode does not fill the window (bar ' + fmt(bar) + ', simulation ' + fmt(st) + ')');
      inside($('#pxBar'), 'practice bar', ':scope > *, .btn, .px-t, .px-s');
      const tx = R($('#pxBar .px-tx')), acts = R($('#pxA')); if (cut(tx, acts)) out.push('the practice text overlaps its buttons');
      const fr = R($('#pxStage iframe')); if (fr && (Math.abs(fr.width - st.width) > 1 || Math.abs(fr.height - st.height) > 1)) out.push('the simulation does not fill its area');
    }
    return { issues: out, below: false, navScroll: false };
  }
  const top = R($('#top')), navOn = vis($('#navw')) && getComputedStyle($('#navw')).visibility !== 'hidden', nav = navOn ? R($('#navw')) : null, col = R($('#main .col')) || R($('#main .home'));
  if (!top || top.top < -E || top.left > E || Math.abs(top.right - innerWidth) > 1) out.push('the header ' + fmt(top) + ' does not span the top of the window');
  inside($('#top'), 'header', 'button, a, .ttl, .prog, img');
  const drawer = document.body.classList.contains('drawer');
  if (nav && col && !drawer && cut(nav, col)) out.push('the plan ' + fmt(nav) + ' overlaps the reading column ' + fmt(col));
  if (nav && top && !drawer && nav.top < top.bottom - E) out.push('the plan runs under the header');
  if (col && (col.right > innerWidth + E || col.left < -E)) out.push('the reading column ' + fmt(col) + ' leaves the window');
  // plan rows are comfortable targets
  if (nav) { const small = $$('#plan .tk-a, #plan .pt, #plan .ph-b, #plan .ovl').filter(e => vis(e) && R(e) && R(e).height < 28 - E); if (small.length) out.push(small.length + ' plan row(s) lower than 28 px (' + name(small[0]) + ' ' + Math.round(R(small[0]).height) + ')'); }
  // the sticky step bar: under the header, inside the window
  const sb = $('#sbar.on'), sbr = sb && R(sb);
  if (sbr && top && (sbr.top < top.bottom - 1.5 || sbr.right > innerWidth + E)) out.push('the sticky step bar ' + fmt(sbr) + ' is not under the header');
  if (sbr) inside(sb, 'sticky step bar', 'button, .sb-n, .sb-t');
  // the step notes panel (V3): one per open step with notes, one card per note, inside the window, never on the step's text
  const open = $('.si.open');
  if (open) {
    const notes = $$('.si.open .si-pad .note'), g = $('.si.open .step-guide'), gr = g && R(g);
    if (notes.length && !g) out.push('a step with ' + notes.length + ' note(s) has no step notes panel');
    if (g) {
      const cards = $$('.si.open .step-guide .guide-card').length, want = notes.reduce((n, x) => n + (x.dataset.k === 'w' ? Math.max(1, x.querySelectorAll(':scope > p:not(.nk)').length) : 1), 0);
      if (cards !== want) out.push('the step notes panel has ' + cards + ' card(s) for ' + want + ' note(s)');
      if (gr && (gr.right > innerWidth + E || gr.left < -E)) out.push('the step notes panel ' + fmt(gr) + ' leaves the window');
      const text = $$('.si.open .lead, .si.open .body-t, .si.open .acts > li > span, .si.open .ck, .si.open .tabs, .si.open .sim, .si.open .rec, .si.open .ng, .si.open .paths').filter(vis).map(R).filter(Boolean);
      if (gr) for (const q of text) if (cut(gr, q)) { out.push('the step notes panel ' + fmt(gr) + ' covers the text ' + fmt(q)); break; }
    }
  }
  for (const s of $$('.sim')) { if (vis(s)) inside(s, 'practice strip', ':scope > *, .btn'); }
  // controls keep their content
  { let bad = 0; for (const b of $$('#top button, #main button, #plan button, #look button, #menu button, dialog[open] button')) { if (!R(b) || !vis(b)) continue;
      // its text as laid out stays inside it (decoration placed outside on purpose, and text clipped on purpose, are skipped)
      const r = b.getBoundingClientRect(), tw = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), rg = document.createRange(); let over = false, n;
      while (!over && (n = tw.nextNode())) { if (!n.data.trim()) continue; let skip = false; for (let x = n.parentElement; x && x !== b.parentElement; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.position === 'absolute' || cs.position === 'fixed' || (x !== b && cs.overflow !== 'visible') || (x === b && cs.textOverflow === 'ellipsis' && cs.overflow !== 'visible')) { skip = true; break; } } if (skip) continue;
        rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width && (q.left < r.left - 2 || q.right > r.right + 2 || q.top < r.top - 2 || q.bottom > r.bottom + 2)) over = true; }
      if (over) { if (!bad++) out.push('button ' + name(b) + ' "' + b.textContent.trim().slice(0, 40) + '" ' + fmt(R(b)) + ' is too small for its content'); } }
    if (bad > 1) out.push((bad - 1) + ' more button(s) too small for their content'); }
  // open layers fit the window
  for (const e of $$('#look:not([hidden]), #menu:not([hidden]), dialog[open] .dlg')) { const r = R(e); if (!r || r.top < -E || r.left < -E || r.bottom > innerHeight + E || r.right > innerWidth + E) out.push(name(e) + ' does not fit the window (' + fmt(r) + ')'); }
  const plan = $('#plan');
  return { issues: out, below: de.scrollHeight > innerHeight + 8, navScroll: !!plan && !!nav && plan.scrollHeight > plan.clientHeight + 1 };
}

// in the page: the current task view against the data
function inspect() {
  const out = [], P = window.PLAYBOOK, v = PlaybookRuntime.view(), $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  if (v.view !== 'task') return { issues: out };
  const t = P.tasks[v.task], h1 = $('#main h1');
  if (!h1 || h1.textContent.trim() !== t.title) out.push('the heading is not the task title');
  if (t.applicable === false || !PlaybookRuntime.inScope().includes(v.task)) { if (!$('#napage')) out.push('a task outside the plan without its notice'); if ($$('.si').length) out.push('a task outside the plan shows steps'); return { issues: out }; }
  const rows = $$('.tl > .si');
  if (rows.length !== t.steps.length) out.push(rows.length + ' step rows for ' + t.steps.length + ' steps');
  rows.forEach((r, i) => { const s = t.steps[i], tt = r.querySelector('.si-title'); if (!tt || !tt.textContent.includes(s.title)) out.push('step ' + (i + 1) + ': the title is not "' + s.title + '"'); });
  const open = $$('.tl > .si.open'); if (open.length > 1) out.push(open.length + ' steps open at once');
  if (v.open && (!open[0] || open[0].dataset.step !== v.open)) out.push('the open step is not ' + v.open);
  if (!$('#outcome')) out.push('no outcome');
  const sims = $$('.tl .sim').length, links = t.steps.filter(s => s.practice && PlaybookRuntime.practice.available()).length;
  if (sims !== links) out.push(sims + ' practice strips for ' + links + ' practice links');
  // the outcome's criteria follow the learner's answers: unconditional always; tied to a step shown unless answered No
  const st = PlaybookRuntime.state(), crit = (t.done || []).filter(c => typeof c === 'string' || !c.step || st.answers[c.step] !== false).length;
  if ($$('#outcome .dw > li').length !== crit) out.push($$('#outcome .dw > li').length + ' criteria shown for ' + crit);
  // the parts in the plan
  const parts = $$('#plan .tk.cur .pt'); if (parts.length && parts.length < t.steps.length + 1) out.push('the plan lists ' + parts.length + ' parts for ' + t.steps.length + ' steps');
  return { issues: out };
}

const frameWait = ev => ev(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))).then(r)))));

async function walk(t, o = {}) {
  const { ev, settle, issue } = t;
  const D = await ev(() => ({ ids: PlaybookRuntime.inScope(), steps: PlaybookRuntime.inScope().map(id => window.PLAYBOOK.tasks[id].steps.map(s => s.id)), titles: PlaybookRuntime.inScope().map(id => window.PLAYBOOK.tasks[id].title.length), all: Object.keys(window.PLAYBOOK.tasks).length, w: innerWidth, h: innerHeight }));
  let list = D.ids.map((id, i) => [id, D.steps[i], D.titles[i]]);
  if (o.light && list.length > 4) { const by = f => list.reduce((a, b) => f(b) > f(a) ? b : a); list = [...new Set([list[0], by(x => x[1].length), by(x => x[2]), list[list.length - 1]])]; }
  const small = D.all <= 12 && D.w >= 1366 && D.h >= 768;
  const frames = new Map(); let views = 0, below = 0, navScroll = 0;
  const frameKey = () => ev(() => ['#top', '#navw'].map(s => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return s + ':' + (r && r.width ? [r.x, r.y, r.width, r.height].map(Math.round).join(',') : '-'); }).join(' '));
  const look = async what => {
    await frameWait(ev);
    const r = await ev(inspect), l = await ev(layout); views++;
    r.issues.forEach(x => issue(what + ': ' + x)); l.issues.forEach(x => issue(what + ' (top): ' + x));
    below += l.below ? 1 : 0; navScroll += l.navScroll ? 1 : 0;
    if (small && l.navScroll) issue(what + ': the plan of a small playbook scrolls at ' + D.w + 'x' + D.h);
    const inView = await ev(() => { const c = document.querySelector('#plan .tk.cur'), p = document.getElementById('plan'); if (!c || !p.getClientRects().length) return true; const a = c.getBoundingClientRect(), b = p.getBoundingClientRect(); return a.top >= b.top - 1 && a.top + Math.min(a.height, 40) <= b.bottom + 1; });
    if (!inView) issue(what + ': the selected task is not in view in the plan');
    const k = await frameKey(); if (!frames.has(k)) frames.set(k, what);
    return l;
  };
  (await ev(layout)).issues.forEach(x => issue('overview: ' + x));
  for (const [id, steps] of list) {
    for (const sid of [...steps, id + '.wrap']) {
      await ev(h => { location.hash = h; }, '#step=' + encodeURIComponent(sid));
      const what = sid.endsWith('.wrap') ? id + ' outcome' : sid;
      if (!(await settle(what))) continue;
      const l = await look(what);
      // scrolled to the end of the open step: the sticky bar is on, notes and the bar stay apart
      if (!sid.endsWith('.wrap') && l.below) {
        await ev(sid => { const r = document.getElementById('row-' + sid); if (r) window.scrollBy(0, r.getBoundingClientRect().bottom - innerHeight * 0.7); }, sid);
        await frameWait(ev); await settle(what + ' scrolled');
        (await ev(layout)).issues.forEach(x => issue(what + ' (scrolled): ' + x));
      }
    }
  }
  if (frames.size > 1) issue('the header or the plan moves between views: ' + [...frames].slice(0, 3).map(([r, w]) => w + ' → ' + r).join(' | '));
  const done = await ev(() => Object.keys(PlaybookRuntime.state().complete).length);
  if (done) issue('walking the steps completed ' + done + ' task(s): moving and reading must never complete anything');
  return { views, tasks: o.light ? list.length + ' of ' + D.ids.length : D.ids.length, below, sheetScroll: 0, navScroll };
}

// in the page: contrast of every theme and accent preset, measured on the rendered roles
function contrastAll() {
  const L = window.PBLOOK, root = document.documentElement, out = [], saved = { theme: L.look.theme, accent: L.look.accent };
  const probe = document.createElement('i'); document.body.appendChild(probe);
  const col = v => { probe.style.color = 'var(' + v + ')'; const c = getComputedStyle(probe).color, m = c.match(/[\d.]+/g).map(Number); return c.startsWith('color(') ? m.slice(0, 3).map(x => x * 255) : m.slice(0, 3); };
  const hex = c => '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
  const pairs = [['text', '--on-acc', '--acc', 4.5], ['text', '--acc-text', '--bg', 4.5], ['text', '--acc-text', '--acc-tint', 4.5], ['text', '--acc-text', '--acc-tint-2', 4.5],
    ['text', '--ink-3', '--bg', 4.5], ['text', '--ink-3', '--nav-bg', 4.5], ['text', '--ink-3', '--surface-2', 4.5], ['text', '--ink-2', '--step-bg', 4.5],
    ['UI', '--acc-ui', '--bg', 3], ['UI', '--acc-ui', '--nav-bg', 3], ['UI', '--ink-4', '--bg', 3]];
  let n = 0;
  for (const th of ['light', 'dark']) for (const pr of L.PRESETS) {
    L.look.theme = th; L.look.accent = pr.id; L.apply();
    for (const [k, a, b, min] of pairs) { const c = L.contrast(hex(col(a)), hex(col(b))); n++; if (c < min) out.push(th + ' · ' + pr.name + ': ' + k + ' ' + a + ' on ' + b + ' ' + c.toFixed(2) + ' < ' + min); }
  }
  Object.assign(L.look, saved); L.apply(); probe.remove();
  return { out, n };
}

async function journey(t) {
  const { ev, key, settle, ok, load, open } = t;
  const D = await ev(() => ({ id: window.PLAYBOOK.id, req: PlaybookRuntime.required(), opt: PlaybookRuntime.optional(), ins: PlaybookRuntime.inScope(), lookKey: PBLOOK.KEY,
    na: Object.keys(window.PLAYBOOK.tasks).filter(id => !PlaybookRuntime.inScope().includes(id)),
    steps: Object.fromEntries(PlaybookRuntime.inScope().map(id => [id, window.PLAYBOOK.tasks[id].steps.map(s => ({ id: s.id, applies: !!s.applies, rep: s.repeat && s.repeat.items ? s.repeat.items.length : 0, light: !!s.repeat && !(s.actions || []).concat(s.verify || []).some(a => /\{v:/.test(a)), notes: !!(s.why || s.tip || (s.troubleshoot || []).length), pr: !!s.practice,
      paths: [...new Set([s.instruction, ...(s.actions || []).map(a => typeof a === 'string' ? a : (a && a.do) || ''), ...[].concat(s.verify || [])].flatMap(x => { const o = [], re = /^\?([a-z][a-z0-9-]*)=[a-z][a-z0-9-]*:\s*/i; let r = String(x || ''), m; while ((m = re.exec(r))) { o.push(m[1]); r = r.slice(m[0].length); } return o; }))],
      cmds: (s.actions || []).filter(a => a && typeof a === 'object' && a.cmd).length, pre: !!((window.PLAYBOOK.tasks[id].prerequisites || []).length) }))])),
    inh: (() => { for (const id of PlaybookRuntime.inScope()) for (const c of window.PLAYBOOK.tasks[id].choices || []) if (c.inherits) return [c.id, c.inherits]; return null; })(),
    whenStep: (() => { for (const id of PlaybookRuntime.inScope()) for (const s of window.PLAYBOOK.tasks[id].steps) if (s.when) { const [c, o] = s.when.split('='), ch = Object.values(window.PLAYBOOK.tasks).flatMap(t => t.choices || []).find(x => x.id === c); const other = ch && ch.options.find(x => x.id !== o); if (other) return { id: s.id, c, other: other.id }; } return null; })(),
    multi: (() => { const all = {}; Object.values(window.PLAYBOOK.tasks).forEach(t => (t.choices || []).forEach(c => { all[c.id] = c.options.map(o => o.id); })); for (const id of PlaybookRuntime.inScope()) for (const s of window.PLAYBOOK.tasks[id].steps) for (const a of [s.instruction, ...(s.actions || []).map(a => typeof a === 'string' ? a : (a && a.do) || '')]) { const m = /^\?([a-z][a-z0-9-]*)=[a-z][a-z0-9-]*:\s*\?([a-z][a-z0-9-]*)=[a-z][a-z0-9-]*:/im.exec(String(a || '')); if (m && all[m[1]] && all[m[2]] && m[1] !== m[2]) return { id: s.id, c: [m[1], m[2]], o: [all[m[1]], all[m[2]]] }; } return null; })(),
    xref: (() => { for (const id of PlaybookRuntime.inScope()) for (const s of window.PLAYBOOK.tasks[id].steps) if (/\{ref:/.test(JSON.stringify([s.instruction, s.actions]))) return { from: '#step=' + s.id }; return null; })(),
    next: (window.PLAYBOOK.next || []).length }));
  const KEY = 'peb-playbook:' + D.id;
  const clear = () => ev(k => { try { localStorage.removeItem(k); sessionStorage.clear(); } catch (e) { /* none */ } }, KEY);
  const view = () => ev(() => PlaybookRuntime.view()), state = () => ev(() => PlaybookRuntime.state());
  const go = async h => { await ev(h => { location.hash = h; }, h); await settle('go ' + h); return view(); };
  const lay = async what => { const l = await ev(layout); ok('layout holds after ' + what, !l.issues.length, l.issues.slice(0, 3).join(' | ')); };
  const find = f => { for (const id of D.ins) for (const s of D.steps[id]) if (f(s)) return { task: id, ...s }; return null; };
  const text = s => ev(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, s);
  const has = s => ev(s => !!document.querySelector(s), s);
  const count = s => ev(s => document.querySelectorAll(s).length, s);

  // opening: nothing saved → the overview; the page carries no internal field
  await clear(); await load('');
  let v = await view();
  ok('opens on the overview with a start action', v.view === 'welcome' && await has('.home .go .btn'), JSON.stringify(v));
  ok('no internal field (sources, "_"-fields) in the page data', await ev(() => !/"sources"|"_[A-Za-z]/.test(JSON.stringify(window.PLAYBOOK))));
  ok('the appearance applies before the first paint (look.js in <head>)', await ev(() => !!window.PBLOOK && document.head.contains([...document.scripts].find(s => /peb-playbook-look:/.test(s.textContent))) && document.documentElement.hasAttribute('data-accent')));
  await lay('opening the overview');

  // A: progress, phase counts, the overview count and every "next" count required tasks only
  const pr = await ev(() => PlaybookRuntime.progress());
  ok('progress counts required tasks only', pr.of === D.req.length && pr.optOf === D.opt.length, JSON.stringify(pr));
  ok('the header progress names the required tasks', new RegExp('0 of ' + D.req.length + ' ' + (D.opt.length ? 'required tasks' : 'tasks')).test(await text('#prog')), await text('#prog'));
  ok('phase counts in the plan sum to the required tasks', await ev(n => [...document.querySelectorAll('#plan .ph-p')].reduce((a, e) => a + (+(e.textContent.split('/')[1] || 0)), 0) === n, D.req.length));
  ok('the overview counts the required tasks', (await text('.journey .jr-h')).includes('0 of ' + D.req.length + ' required tasks'), await text('.journey .jr-h'));
  ok('every "next" is a required task', await ev(() => PlaybookRuntime.inScope().every(id => { const n = PlaybookRuntime.nextRequired(id); return !n || PlaybookRuntime.required().includes(n); })));
  if (D.opt.length) {
    ok('optional tasks are marked Optional in the plan and on the overview', await ev(o => o.every(id => /Optional/.test((document.querySelector('#plan .tk[data-task="' + id + '"]') || {}).innerText || '')), D.opt) && /Optional/.test(await text('.journey')));
    await go('#task=' + encodeURIComponent(D.opt[0]));
    ok('an optional task says it is optional and never blocks the required journey', /Optional/.test(await text('#main .th')));
    const before = D.ins[D.ins.indexOf(D.opt[0]) - 1];
    if (before && D.req.includes(before)) { await go('#step=' + encodeURIComponent(before + '.wrap')); ok('the outcome before an optional task offers it apart, and "next" goes to a required task', await has('#outcome .optn') && await ev(o => !(document.querySelector('#outcome .nextc .btn') || {}).href || !document.querySelector('#outcome .nextc .btn').href.includes(encodeURIComponent(o)), D.opt[0])); }
  }

  // addressing and history (steps replace the address; opening a page adds one entry)
  const first = D.ins[0], s0 = D.steps[first][0].id, s1 = (D.steps[first][1] || {}).id;
  await go('#welcome'); v = await go('#task=' + encodeURIComponent(first));
  ok('#task=<id> opens the task with a part open (Before you start on the first entry, V3)', v.view === 'task' && v.task === first && (!!v.open || await has('#main .stage.open, #stage-before.open')), JSON.stringify(v));
  await lay('a task page');
  if (s1) {
    v = await go('#step=' + encodeURIComponent(s1)); ok('#step=<id> opens that step', v.open === s1, JSON.stringify(v));
    // history.length stops at 50 in Chromium: the current entry is marked instead, and a new entry would not carry the mark
    await ev(() => history.replaceState({ ...(history.state || {}), chkMark: 1 }, '', location.hash));
    await ev(() => { const b = document.querySelector('.si.open .cont .btn[data-cont], .si.open .cont .btn[data-goto]'); if (b) b.click(); }); await settle('continue');
    ok('Continue opens the next step and replaces the address (no history entry)', await ev(() => !!(history.state && history.state.chkMark)) && (await view()).open !== s1, JSON.stringify(await view()));
  }
  v = await go('#step=' + encodeURIComponent(first + '.wrap'));
  ok('#step=<task>.wrap opens the outcome', v.view === 'task' && !v.open && await ev(() => { const o = document.getElementById('outcome').getBoundingClientRect(); return o.top < innerHeight / 2; }), JSON.stringify(v));
  ok('an unknown address opens the overview', (await go('#step=no-such-step')).view === 'welcome' && (await go('#task=no-such')).view === 'welcome');
  await go('#welcome'); await ev(id => { location.hash = '#task=' + encodeURIComponent(id); }, first); await settle('task link');
  await ev(() => history.back()); await settle('back');
  ok('Back returns to the previous page', (await view()).view === 'welcome', JSON.stringify(await view()));

  // completion and undo; reading never completes
  ok('reading never completes a task', !Object.keys((await state()).complete).length);
  await go('#step=' + encodeURIComponent(first + '.wrap'));
  await ev(() => document.querySelector('#outcome [data-complete="1"]').click()); await settle('complete');
  let st = await state();
  ok('Mark task complete records the task with today', !!st.complete[first] && /^\d{4}-\d{2}-\d{2}$/.test(st.complete[first]));
  ok('completion shows in the header, the plan and the outcome', (await text('#prog')).startsWith(D.req.includes(first) ? '1 of' : '0 of') && await has('#plan .tk.done[data-task="' + first + '"]') && await has('#outcome .cmp.is-done'));
  await lay('completing a task');
  await ev(() => document.querySelector('#outcome [data-complete="0"]').click()); await settle('undo');
  ok('Undo removes the completion', !(await state()).complete[first]);
  await ev(r => r.forEach(id => PlaybookRuntime.complete(id, true)), D.req); await settle('all required');
  await go('#welcome');
  ok('every required task complete: the overview says the required journey is complete', /required journey is complete/i.test(await text('.home .go')) && (D.opt.length === 0 || (await state()).complete[D.opt[0]] === undefined));
  await go('#step=' + encodeURIComponent(D.req[D.req.length - 1] + '.wrap'));
  ok('the last outcome says the required journey is complete', /required journey is complete/i.test(await text('#outcome .nextc')));
  await ev(r => r.forEach(id => PlaybookRuntime.complete(id, false)), D.req); await settle('reset completions');

  // B: the learner-answered step
  const ap = find(s => s.applies);
  if (ap) {
    const crit = () => ev(id => [...document.querySelectorAll('#outcome .dw > li')].length, ap.task);
    await go('#step=' + encodeURIComponent(ap.id));
    const n0 = await crit();
    // the criterion of this step (a task may ask several questions: each criterion names its step)
    const mine = () => ev(id => { const k = [...document.querySelectorAll('.tl > li.si')].findIndex(li => li.id === 'row-' + id) + 1; return [...document.querySelectorAll('#outcome .dw .cond')].filter(e => new RegExp('step ' + k + '$').test(e.textContent.trim())).length; }, ap.id);
    ok('unanswered: the question shows and the work stays hidden; its criterion is marked conditional', await has('.si.open .gate .yn') && !(await has('.si.open .acts')) && await has('#outcome .dw .cond'));
    await lay('an unanswered question');
    await ev(id => document.querySelector('[data-scope="' + id + '|yes"]').click(), ap.id); await settle('answer yes');
    ok('Yes shows the work and makes its criterion unconditional', await has('.si.open .acts, .si.open .chain') && !(await mine()) && await crit() === n0 && (await state()).answers[ap.id] === true);
    await ev(id => document.querySelector('[data-scope="' + id + '|"]').click(), ap.id); await settle('change');
    await ev(id => document.querySelector('[data-scope="' + id + '|no"]').click(), ap.id); await settle('answer no');
    ok('No hides the work and its criterion and marks the step', await has('.si.open .skipped') && await crit() === n0 - 1 && await has('#plan .pt.na') && (await state()).answers[ap.id] === false);
    ok('an answer never counts as progress', !Object.keys((await state()).complete).length);
    await lay('answering No');
    // complete, then Yes: the notice at the question and the outcome, kept across a reload
    await ev(id => PlaybookRuntime.complete(id, true), ap.task); await ev(id => PlaybookRuntime.answer(id, true), ap.id); await settle('yes after complete');
    await load('#step=' + encodeURIComponent(ap.id));
    ok('complete, then Yes, then reload: the notice is at the question and at the outcome', await count('.notice') === 2 && !!(await state()).pending[ap.task], String(await count('.notice')));
    await ev(() => document.querySelector('.notice [data-keep]').click()); await settle('keep');
    st = await state();
    ok('Keep it complete clears only the notice', !(await count('.notice')) && !!st.complete[ap.task] && !st.pending[ap.task] && st.answers[ap.id] === true);
    await ev(id => PlaybookRuntime.answer(id, false), ap.id); await ev(id => PlaybookRuntime.answer(id, true), ap.id); await settle('yes again');
    await ev(() => document.querySelector('.notice [data-reopen]').click()); await settle('reopen');
    st = await state();
    ok('Reopen the task clears the completion and the notice', !st.complete[ap.task] && !st.pending[ap.task] && !(await count('.notice')));
    await ev(id => PlaybookRuntime.complete(id, true), ap.task); await ev(id => PlaybookRuntime.answer(id, false), ap.id); await settle('no after complete');
    ok('No on a completed task shows no notice', !(await count('.notice')) && !(await state()).pending[ap.task]);
    await ev(id => PlaybookRuntime.complete(id, false), ap.task); await ev(id => PlaybookRuntime.answer(id, null), ap.id); await settle('clear');
  } else ok('the playbook has a learner-answered step (FieldFlow covers it)', true, 'none in this playbook');

  // C: repeat items in the address and on resume
  const rp = find(s => s.rep >= 2 && !s.light);
  if (rp) {
    await go('#step=' + encodeURIComponent(rp.id) + '&item=2');
    ok('#step=<id>&item=2 selects the second item', (await view()).item === 1 && await ev(() => document.querySelector('.si.open .tab[aria-selected="true"] .o').textContent.trim() === '2'));
    ok('the address keeps the item', /&item=2$/.test(await ev(() => location.hash)));
    await lay('a repeat item');
    await load('');
    v = await view(); ok('reopening without an address resumes the step and the item', v.open === rp.id && v.item === 1, JSON.stringify(v));
    await go('#welcome'); await go('#step=' + encodeURIComponent(rp.id));
    ok('a plain reopen of the step restores the item', (await view()).item === 1);
    await ev(() => document.querySelector('.si.open .tab[aria-selected="true"]').focus()); await key('ArrowLeft'); await settle('arrow');
    ok('arrow keys move between items', (await view()).item === 0 && !/&item=/.test(await ev(() => location.hash)));
    await go('#step=' + encodeURIComponent(rp.id) + '&item=99');
    ok('an unknown item falls back to the first', (await view()).item === 0);
  }

  // the step notes panel: opening an action's note lights that action, and only one action note is open at a time
  const nt = find(s => s.notes);
  if (nt) {
    await go('#step=' + encodeURIComponent(nt.id));
    ok('a step with notes shows its step notes panel', await has('.si.open .step-guide .guide-card'));
    const an = await ev(() => [...document.querySelectorAll('.si.open .step-guide .guide-card')].filter(c => +c.dataset.at > 0 && +c.dataset.at < 1e5).length);
    if (an) {
      await ev(() => { const c = [...document.querySelectorAll('.si.open .step-guide .guide-card')].find(x => +x.dataset.at > 0 && +x.dataset.at < 1e5); c.open = true; }); await settle('open a note');
      ok('opening an action note lights its action', await ev(() => { const l = document.querySelector('.si.open .is-lit'); return !!l && l.matches('.acts > li'); }));
      ok('one action note is open at a time', await ev(() => [...document.querySelectorAll('.si.open .step-guide .guide-card[open]')].filter(c => +c.dataset.at > 0 && +c.dataset.at < 1e5).length <= 1));
    }
  }

  // Before you start opens on first entry; the open section is remembered per task (V3)
  // a task the walk has not entered yet (an entered task keeps the section it was left with)
  const seen = (await state()).sections || {};
  const bt = D.ins.find(id => !(id in seen) && D.steps[id].length && D.steps[id][0] && D.steps[id][0].pre);
  if (bt) {
    await go('#task=' + encodeURIComponent(bt));
    ok('Before you start is open on the first entry to a task', await has('#stage-before.open'));
    await ev(() => document.querySelector('[data-fold="outcome"]').click()); await settle('open the outcome');
    await go('#welcome'); await go('#task=' + encodeURIComponent(bt));
    ok('returning to the task reopens the section the learner left open', await has('#stage-outcome.open'), JSON.stringify((await state()).sections || {}));
  }

  // implementation paths (PLAYBOOK-41): the learner chooses in Before you start; a step shows a read-only line with Change; the pick
  // shows only its lines and persists; an inherited choice follows its parent until chosen, and choosing it never changes the parent
  // a step that depends on one choice only (with two, the other still shows the example and says so)
  const pt = find(s => (s.paths || []).length === 1) || find(s => (s.paths || []).length);
  if (pt) {
    const cid = pt.paths[0], stepText = () => ev(() => document.querySelector('.si.open .si-pad').textContent.replace(/\s+/g, ' ').length);
    await clear(); await load(''); await go('#step=' + encodeURIComponent(pt.id));
    ok('a step on a choice shows the example with a way to choose, and no selector', await has('.si.open .pathnote [data-chchange]') && !(await has('.si.open [data-path]')), await text('.si.open .pathnote'));
    await ev(() => document.querySelector('.si.open .pathnote [data-chchange]').click()); await settle('choose from the step');
    ok('Choose yours opens Before you start at the choice', await has('#stage-before.open #ch-' + cid + ' [data-path]'));
    const opts = await ev(c => [...document.querySelectorAll('#ch-' + c + ' [data-path]')].map(b => b.dataset.path), cid);
    ok('the choice offers its options, each saying when it fits', opts.length >= 2 && await ev(c => [...document.querySelectorAll('#ch-' + c + ' [data-path]')].every(b => !!b.querySelector('small')), cid), JSON.stringify(opts));
    const seen = {};
    for (const o of opts) {
      await go('#task=' + encodeURIComponent(pt.task)); if (!(await has('#ch-' + cid + ' [data-path]'))) { await ev(c => { const b = document.querySelector('#ch-' + c + ' [data-chopen]'); if (b) b.click(); }, cid); await settle('reopen choice'); }
      await ev(p => document.querySelector('[data-path="' + p + '"]').click(), o); await settle('path ' + o);
      ok('choosing ' + o + ' records it and the choice reads as a line with Change', (await state()).paths[cid] === o.split('|')[1] && await has('#ch-' + cid + ' [data-chopen]'));
      ok('after choosing ' + o + ' every step keeps its activity icon', await ev(() => [...document.querySelectorAll('.flow .si .flow-meta')].every(m => !m.textContent.trim() || !!m.querySelector('svg'))));
      await go('#step=' + encodeURIComponent(pt.id)); seen[o] = await stepText();
      ok('the step follows ' + o + ' read-only', /Following your choice/.test(await text('.si.open .pathnote')));
      await lay('path ' + o);
    }
    ok('each path shows its own lines', new Set(Object.values(seen)).size === opts.length, JSON.stringify(seen));
    await load(''); ok('the pick survives a reload', (await state()).paths[cid] === opts[opts.length - 1].split('|')[1]);
    // completed with one option, then changed: the task asks to keep or reopen (it stays complete until the learner decides)
    await ev(t => PlaybookRuntime.complete(t, true), pt.task); await settle('complete on a path');
    await go('#task=' + encodeURIComponent(pt.task)); await ev(c => { const b = document.querySelector('#ch-' + c + ' [data-chopen]'); if (b) b.click(); }, cid); await settle('reopen choice');
    await ev(p => document.querySelector('[data-path="' + p + '"]').click(), opts[0]); await settle('change after completion');
    ok('a changed choice on a completed task asks to keep or reopen', await has('[data-pathkeep]') && await has('[data-pathreopen]') && !!(await state()).complete[pt.task]);
    await ev(() => document.querySelector('[data-pathkeep]').click()); await settle('keep');
    ok('Keep records the new choice and the task stays complete', !(await has('[data-pathkeep]')) && !!(await state()).complete[pt.task] && ((await state()).donePaths || {})[pt.task][cid] === opts[0].split('|')[1]);
    await ev(t => PlaybookRuntime.complete(t, false), pt.task); await settle('undo path completion');
  }
  if (D.inh) {
    await clear(); await load(''); const [child, parent] = D.inh, po = await ev(p => window.PLAYBOOK.tasks[Object.keys(window.PLAYBOOK.tasks).find(k => (window.PLAYBOOK.tasks[k].choices || []).some(c => c.id === p))].choices.find(c => c.id === p).options.map(o => o.id), parent);
    await ev(([p, o]) => PlaybookRuntime.pick(p, o), [parent, po[1]]); await settle('parent pick');
    ok('an inherited choice follows its parent until chosen', await ev(c => PlaybookRuntime.pickOf(c), child) === po[1] && !(await state()).paths[child]);
    await ev(([c, o]) => PlaybookRuntime.pick(c, o), [child, po[0]]); await settle('child pick');
    ok('choosing the inherited choice never changes its parent', (await state()).paths[parent] === po[1] && await ev(c => PlaybookRuntime.pickOf(c), child) === po[0]);
  }
  // a line on two paths ("?a=x: ?b=y: …") shows only when both hold: every combination is clean and the lines differ
  if (D.multi) {
    await clear(); await load(''); const seen = new Set(); let n = 0;
    for (const x of D.multi.o[0]) for (const y of D.multi.o[1]) {
      await ev(([c, a, b]) => { PlaybookRuntime.pick(c[0], a); PlaybookRuntime.pick(c[1], b); }, [D.multi.c, x, y]); await settle('combination ' + x + '+' + y);
      await go('#step=' + encodeURIComponent(D.multi.id)); n++;
      if (!(await has('.si.open .skipped'))) seen.add(await ev(() => document.querySelector('.si.open .si-pad').textContent.replace(/\s+/g, ' ')));
      await lay('the combination ' + x + ' + ' + y);
    }
    ok('a line on two paths shows only when both hold (each combination its own lines)', seen.size >= 2, seen.size + ' distinct of ' + n);
  }
  // a step on one path only reads "Not on your path" on the other
  if (D.whenStep) { await clear(); await load(''); await ev(([c, o]) => PlaybookRuntime.pick(c, o), [D.whenStep.c, D.whenStep.other]); await settle('other path'); await go('#step=' + encodeURIComponent(D.whenStep.id)); ok('a step of another path says so and offers Change', /Not on your path/i.test(await text('.si.open')) && await has('.si.open [data-chchange]')); }
  // cross-references (PLAYBOOK-48): a link to the precise place, and a way back to the reading place
  const xr = D.xref;
  if (xr) {
    await clear(); await load(''); await go(xr.from);
    const opened = await ev(() => { const d = document.querySelector('#main details.more:not([open])'); if (!d) return -1; d.open = true; return [...document.querySelectorAll('#main details')].indexOf(d); });
    const href = await ev(() => { const a = [...document.querySelectorAll('.xref')].find(a => a.offsetParent); return a ? a.getAttribute('href') : null; });
    ok('a cross-reference shows as a link with a readable label, never an id', !!href && await ev(() => [...document.querySelectorAll('.xref')].every(a => !/^[A-Z][A-Z0-9]{1,9}-[PTDQ]\d{2}/.test(a.textContent))), href);
    if (href) {
      await ev(() => [...document.querySelectorAll('.xref')].find(a => a.offsetParent).click()); await settle('follow ref');
      ok('following it opens the target and offers the way back', decodeURIComponent((await ev(() => location.hash))) === decodeURIComponent(href) && await has('#xback:not([hidden])'));
      await ev(() => document.querySelector('#xback').click()); await settle('back from ref');
      ok('Back returns to the reading place', decodeURIComponent(await ev(() => location.hash)) === decodeURIComponent(xr.from) && !(await has('#xback:not([hidden])')));
      if (opened >= 0) ok('Back keeps open the explanation the learner was reading', await ev(k => !!(document.querySelectorAll('#main details')[k] || {}).open, opened));
    }
  }
  // What's next (PLAYBOOK-50): after the plan, never counted
  if (D.next) {
    const before = await text('#prog'); await go('#next');
    ok('What\'s next lists the recommendations and leaves progress alone', (await view()).view === 'next' && await count('.wns .wn') === D.next && await text('#prog') === before);
    await lay('What\'s next');
  }

  // command actions (PLAYBOOK-42): a block with the exact command to copy, its placeholders highlighted
  const cm = find(s => s.cmds > 0 && !(s.paths || []).length) || find(s => s.cmds > 0);
  if (cm) {
    await go('#step=' + encodeURIComponent(cm.id));
    const c = await ev(() => { const b = document.querySelector('.si.open .cmd'); if (!b) return null; const code = b.querySelector('code.t-v'), btn = b.querySelector('.cmd-copy'); return { same: !!btn && btn.dataset.copy === code.textContent, em: code.querySelectorAll('em').length }; });
    ok('a command action shows the exact command with a copy button', !!c && c.same, JSON.stringify(c));
    await lay('a command block');
  }

  // the sidebar: [ hides and restores it, the reading place stays; phases collapse
  await go('#step=' + encodeURIComponent(s0));
  await ev(() => window.scrollBy(0, 160));
  // the reading place is the first line the reader sees below the header and the sticky bar (a line scrolled under them may reflow)
  let ax = null;
  const anchor = () => ev(i => { const bar = document.querySelector('.sbar'), lim = Math.max(document.getElementById('top').getBoundingClientRect().bottom, bar ? bar.getBoundingClientRect().bottom : 0);
    const all = [...document.querySelectorAll('.si.open .lead, .si.open .body-t, .si.open .acts > li, #main h1')];
    const e = i != null ? all[i] : all.find(x => x.getBoundingClientRect().top >= lim); return e ? [all.indexOf(e), e.getBoundingClientRect().top] : [-1, 0]; }, ax).then(([i, t]) => { if (ax == null) ax = i; return t; });
  const y0 = await anchor(); await key('['); await settle('hide the plan');
  ok('[ hides the plan and keeps the reading place (±2 px)', await ev(() => document.documentElement.dataset.nav === 'off') && Math.abs(await anchor() - y0) <= 2, Math.round(await anchor() - y0) + ' px');
  await lay('hiding the plan');
  await key('['); await settle('show the plan');
  ok('[ restores the plan and keeps the reading place', await ev(() => document.documentElement.dataset.nav === 'on') && Math.abs(await anchor() - y0) <= 2, Math.round(await anchor() - y0) + ' px');
  const ph = await ev(() => { const b = document.querySelector('#plan .ph:not(.open) .ph-b'); return b && b.dataset.phase; });
  if (ph) { await ev(p => document.querySelector('[data-phase="' + p + '"]').click(), ph); await settle('phase');
    ok('a phase expands and collapses', await ev(p => document.querySelector('[data-phase="' + p + '"]').getAttribute('aria-expanded') === 'true', ph)); await lay('expanding a phase'); }

  // appearance: theme and accent persist per installation brand; restore defaults; no flash
  await go('#welcome');
  await ev(() => document.getElementById('lookBtn').click()); await settle('appearance');
  ok('the Appearance popover opens with the themes and the accents', await has('#look:not([hidden]) [data-theme-set="dark"]') && await count('#look [data-accent-set]') === await ev(() => PBLOOK.PRESETS.length));
  await lay('opening Appearance');
  const acc2 = await ev(() => PBLOOK.PRESETS[1].id);
  await ev(a => { document.querySelector('[data-theme-set="dark"]').click(); document.querySelector('[data-accent-set="' + a + '"]').click(); }, acc2); await settle('dark');
  await key('Escape'); await settle('close popover');
  ok('Escape closes the popover', await has('#look[hidden]'));
  await load('#welcome');
  ok('theme and accent persist across a reload', await ev(a => document.documentElement.dataset.theme === 'dark' && document.documentElement.dataset.accent === a && !!localStorage.getItem(PBLOOK.KEY), acc2));
  await lay('the dark theme');
  const t2 = await open({ width: 1366, height: 768 }, `(() => { try { localStorage.setItem(${JSON.stringify(D.lookKey)}, JSON.stringify({ theme: 'dark', accent: 'no-such', nav: true })); } catch (e) {} new MutationObserver((m, o) => { if (document.body) { window.__firstPaint = document.documentElement.dataset.theme; o.disconnect(); } }).observe(document, { childList: true, subtree: true }); })()`);
  if (await t2.load('#welcome')) ok('no flash: the stored theme is set before the body exists; an unknown accent falls back to the default', await t2.ev(() => window.__firstPaint === 'dark' && document.documentElement.dataset.accent === PBLOOK.DEF.accent), await t2.ev(() => window.__firstPaint + ' ' + document.documentElement.dataset.accent));
  await t2.close();
  await ev(() => document.getElementById('lookBtn').click()); await ev(() => document.querySelector('[data-look-reset]').click()); await settle('restore');
  ok('Restore defaults returns to the default theme and accent', await ev(() => document.documentElement.dataset.theme === 'light' && document.documentElement.dataset.accent === PBLOOK.DEF.accent));
  await key('Escape');
  const c = await ev(contrastAll);
  ok('contrast: text 4.5:1 and UI 3:1 in every theme and accent (' + c.n + ' pairs)', !c.out.length, c.out.slice(0, 4).join(' | '));

  // the menu: How to read (legend from the playbook's own tokens), All deliverables, Reset progress
  await ev(() => document.getElementById('menuBtn').click()); await settle('menu');
  const markup = await ev(() => /\{(app|nav|btn|field|val|opt|see|v):/.test(JSON.stringify(window.PLAYBOOK.tasks)));
  ok('the Playbook menu offers How to read (only with instruction markup), All deliverables and Reset', await has('#menu [data-howto]') === markup && await has('#menu [data-alldel]') && await has('#menu [data-askreset]'));
  if (markup) {
    await ev(() => document.querySelector('#menu [data-howto]').click()); await settle('how to read');
    ok('How to read shows the legend with the playbook\'s own examples', await count('#dlgHow[open] .legend dt') >= 1 && await ev(() => [...document.querySelectorAll('#dlgHow .legend dt')].every(e => JSON.stringify(window.PLAYBOOK).includes(e.innerText.trim().split(/\s*\n\s*/)[0]))));
    await lay('How to read');
  }
  await key('Escape'); await settle('close');
  await ev(id => PlaybookRuntime.complete(id, true), D.req[0]);
  await ev(() => { document.getElementById('menuBtn').click(); document.querySelector('#menu [data-alldel]').click(); }); await settle('all deliverables');
  ok('All deliverables lists every task\'s outcome as the worked example and marks completed tasks', (await view()).view === 'deliverables' && await count('.dv') >= 1 && await count('.dv .dv-s.on') === 1 && /worked example|illustration/i.test(await text('#main')));
  await lay('All deliverables');
  await ev(() => { document.getElementById('menuBtn').click(); document.querySelector('#menu [data-askreset]').click(); }); await settle('reset dialog');
  ok('Reset progress asks first and says what is removed and kept', await has('#dlgReset[open] [data-dlg="reset"]') && /appearance/i.test(await text('#dlgReset')));
  await lay('the reset dialog');
  await ev(() => document.querySelector('[data-accent-set]') || 0);
  await ev(() => localStorage.setItem(PBLOOK.KEY, JSON.stringify({ theme: 'dark', accent: PBLOOK.DEF.accent, nav: true })));
  await ev(() => document.querySelector('#dlgReset [data-dlg="reset"]').click()); await settle('reset');
  st = await state();
  ok('Reset clears completion, answers, items, practice and place, and keeps the appearance', !Object.keys(st.complete).length && !Object.keys(st.answers).length && !Object.keys(st.items).length && !Object.keys(st.practice).length && !!(await ev(() => localStorage.getItem(PBLOOK.KEY))));
  await ev(() => localStorage.removeItem(PBLOOK.KEY));

  // the page of a task outside the plan
  if (D.na.length) { await go('#task=' + encodeURIComponent(D.na[0])); ok('a task outside the plan says so and has no steps or completion', await has('#napage') && !(await count('.si')) && !(await has('[data-complete]'))); await lay('a task outside the plan'); }

  // learner state: v1 migration, corrupt and unavailable storage
  const t3 = await open({ width: 1366, height: 768 }, `(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify({ v: 1, complete: { ${JSON.stringify(D.req[0])}: '2026-01-02' }, practice: {}, at: { task: ${JSON.stringify(first)}, step: ${JSON.stringify(s0)} } })); } } catch (e) { /* about:blank */ } })()`);
  if (await t3.load('')) { const s3 = await t3.ev(() => PlaybookRuntime.state()), v3 = await t3.ev(() => PlaybookRuntime.view());
    ok('a v1 state migrates: completion and place are kept, the state becomes v2', s3.v === 2 && s3.complete[D.req[0]] === '2026-01-02' && v3.task === first, JSON.stringify(v3)); }
  await t3.close();
  const t4 = await open({ width: 1366, height: 768 }, `try { localStorage.setItem(${JSON.stringify(KEY)}, '{not json'); } catch (e) { /* about:blank */ }`);
  if (await t4.load('#welcome')) ok('corrupt saved progress starts fresh', await t4.ev(() => Object.keys(PlaybookRuntime.state().complete).length === 0 && PlaybookRuntime.view().view === 'welcome'));
  await t4.close();
  const t5 = await open({ width: 1366, height: 768 }, `Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })`);
  if (await t5.load('#task=' + encodeURIComponent(first))) { await t5.ev(id => PlaybookRuntime.complete(id, true), first);
    ok('without storage the playbook works in memory', await t5.ev(id => !PlaybookRuntime.storage() && !!PlaybookRuntime.state().complete[id], first)); }
  await t5.close();

  // F: key window sizes, the drawer at 700x900, root 16 px
  for (const [w, h] of [[1920, 1080], [2560, 1440], [700, 900]]) {
    const tw = await open({ width: w, height: h });
    if (await tw.load('#step=' + encodeURIComponent((nt || { id: s0 }).id))) {
      const l = await tw.ev(layout); ok(w + 'x' + h + ': a step with notes holds its layout', !l.issues.length, l.issues.slice(0, 3).join(' | '));
      if (w <= 900) {
        ok('700x900: the step notes follow the step, with a shortcut to them', await tw.ev(() => { const g = document.querySelector('.si.open .step-guide'), b = document.querySelector('.si.open .guide-shortcut'); return !g || (getComputedStyle(g).position !== 'sticky' && !!b && getComputedStyle(b).display !== 'none'); }));
        await tw.ev(() => document.getElementById('cbtn').click()); await tw.settle('drawer');
        const l2 = await tw.ev(layout);
        ok('700x900: Contents opens the plan as a drawer', await tw.ev(() => document.body.classList.contains('drawer')) && !l2.issues.length, l2.issues.slice(0, 2).join(' | '));
        await tw.key('Escape'); await tw.settle('close drawer');
        ok('700x900: Escape closes the drawer', await tw.ev(() => !document.body.classList.contains('drawer')));
        // the drawer left open while the window widens past the narrow layout, twice: nothing stays inert, the wide
        // layout's sidebar choice and the reading position are kept, and narrowing again starts with the drawer closed
        const look0 = await tw.ev(() => JSON.stringify(PBLOOK.look));
        let widenOk = true, info = ''; const view0 = await tw.ev(() => JSON.stringify(PlaybookRuntime.view()));
        for (let i = 0; i < 2; i++) {
          await tw.p.setViewportSize({ width: 700, height: 900 }); await tw.settle('narrow ' + i);
          await tw.ev(() => document.getElementById('cbtn').click()); await tw.settle('drawer ' + i);
          await tw.p.setViewportSize({ width: 1366, height: 768 }); await tw.settle('widen ' + i);
          const s = await tw.ev(() => { const hit = (el) => { const r = el.getBoundingClientRect(); const x = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20)); return !!x && el.contains(x) && !x.closest('[inert]'); };
            const btn = document.querySelector('#top button:not([hidden])'), a = [...document.querySelectorAll('#main a, #main button')].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 4 && r.top > 80 && r.bottom < innerHeight - 10 && r.left >= 0 && r.right <= innerWidth; });
            return { drawer: document.body.classList.contains('drawer'), inert: [...document.querySelectorAll('#main, #top, #main [inert]:not(.ph-body):not(.si-body)')].filter(e => e.inert && (e.id === 'main' || e.id === 'top')).map(e => e.id),
              expanded: document.getElementById('cbtn').getAttribute('aria-expanded'), topHit: !!btn && hit(btn), mainHit: !!a && hit(a), focusHidden: !!document.activeElement && document.activeElement !== document.body && document.activeElement.offsetParent === null && getComputedStyle(document.activeElement).position !== 'fixed' }; });
          if (s.drawer || s.inert.length || s.expanded !== 'false' || !s.topHit || !s.mainHit || s.focusHidden) { widenOk = false; info = JSON.stringify(s); }
        }
        ok('widening with the drawer open leaves the header and the page interactive (twice)', widenOk, info);
        ok('widening keeps the view and the open step', (await tw.ev(() => JSON.stringify(PlaybookRuntime.view()))) === view0, view0);
        ok('widening keeps the wide sidebar choice', (await tw.ev(() => JSON.stringify(PBLOOK.look))) === look0);
        await tw.p.setViewportSize({ width: 700, height: 900 }); await tw.settle('narrow again');
        ok('narrowing again starts with the drawer closed', await tw.ev(() => !document.body.classList.contains('drawer') && !document.getElementById('main').inert));
        await tw.p.setViewportSize({ width: w, height: h }); await tw.settle('back to ' + w);
      }
      await tw.load('#welcome'); const l3 = await tw.ev(layout); ok(w + 'x' + h + ': the overview holds its layout', !l3.issues.length, l3.issues.slice(0, 3).join(' | '));
    }
    await tw.close();
  }
  if (Object.keys(D.steps).length && (await ev(() => Object.keys(window.PLAYBOOK.tasks).length)) <= 12) {
    const t6 = await open({ width: 1366, height: 768 }, `document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '16px'; })`);
    let worst = 0;
    if (await t6.load('#welcome')) for (const id of D.ins) { await t6.ev(h => { location.hash = h; }, '#task=' + encodeURIComponent(id)); await t6.settle('16px ' + id); if ((await t6.ev(layout)).navScroll) worst++; }
    ok('1366x768 at a 16 px root: the plan of a small playbook never scrolls', !worst, worst + ' task(s)');
    await t6.close();
  }
  await clear();
  if (await ev(() => PlaybookRuntime.practice.available())) await practice(t);
}

async function practice(t) {
  const { p, ev, key, settle, ok, load } = t;
  const L = await ev(() => PlaybookRuntime.practice.links());
  const lay = async what => { const l = await ev(layout); ok('layout holds in ' + what, !l.issues.length, l.issues.slice(0, 3).join(' | ')); };
  const info = () => ev(() => PlaybookRuntime.practice.info()), state = () => ev(() => PlaybookRuntime.state());
  const frame = () => p.frames().find(f => /#guide=/.test(f.url()));
  const ready = async what => { await settle(what); return (await info()).ready; };
  const lk = L[0], g = lk.guide;
  await load('#step=' + encodeURIComponent(lk.step));
  ok('a practice strip shows in the step that links a guide', await ev(() => !!document.querySelector('.si.open .sim .btn')));
  // history.length stops at 50 in Chromium (a long journey reaches it): count the entries the opening adds instead
  await ev(() => { const P = history.pushState.bind(history); window.chkPush = 0; history.pushState = (...a) => { window.chkPush++; return P(...a); }; history.replaceState({ ...(history.state || {}), chkMark: 1 }, '', location.hash); });
  await ev(() => document.querySelector('.si.open .sim .btn').click());
  ok('the simulation opens and becomes ready', await ready('practice open'), JSON.stringify(await info()));
  let i = await info();
  ok('one history entry and one fresh frame per opening', await ev(() => window.chkPush === 1 && !(history.state && history.state.chkMark)) && i.frames === 1, JSON.stringify({ pushes: await ev(() => window.chkPush), frames: i.frames }));
  const at = await ev(([g, c]) => PlaybookRuntime.practice.links() && window.PLAYBOOK_PRACTICE.guides[g].chapters[c - 1].at, [g, lk.chapter]);
  ok('the simulation opens at the linked chapter', (i.src || '').includes(encodeURIComponent(at)), i.src);
  await lay('Practice Mode');
  // skip to the end: not practised; recovery offers the first missing chapter
  const f = frame(); await f.evaluate(() => window.__mark = 1);
  await f.evaluate(() => { const R = GuideRuntime.active; R.go(R.L.length - 1); }); await settle('skip to the end');
  i = await info(); let st = await state();
  ok('skipping chapters never records practised; the bar offers the first missing chapter', /skip/.test(i.bar) && !(st.practice[g] || {}).done && await ev(() => !document.getElementById('pxGo').hidden && /^Practise /.test(document.getElementById('pxGo').textContent)), i.bar);
  ok('the recovery never blocks returning', await ev(() => !!document.getElementById('pxClose').offsetParent));
  await lay('the skipped state');
  await ev(() => document.getElementById('pxGo').click()); await settle('go to the chapter');
  ok('"Practise <chapter>" opens that chapter in the simulation', !/skip/.test((await info()).bar));
  // walk every step from there to the end: practised
  await f.evaluate(async () => { const R = GuideRuntime.active; for (let k = R.S.k; k < R.L.length; k++) { R.go(k); await new Promise(r => setTimeout(r, 260)); } });
  await settle('to the end');
  i = await info(); st = await state();
  ok('practised only after every chapter from the linked one was seen', /done/.test(i.bar) && !!(st.practice[g] || {}).done, i.bar);
  ok('practice never completes a task', !Object.keys(st.complete).length);
  await lay('the practised state');
  await ev(() => document.getElementById('pxClose').click()); await settle('return');
  i = await info();
  ok('returning closes the simulation and removes its frame', !i.open && i.frames === 0 && await ev(() => !(history.state && history.state.pebPractice)));
  ok('the strip says practised', /Practised on/.test(await ev(() => document.querySelector('.si.open .sim').innerText)));
  await lay('the step after practice');
  // Back closes practice; a fresh frame per opening
  await ev(() => document.querySelector('.si.open .sim .btn').click()); await ready('reopen');
  ok('reopening uses a fresh frame', !(await frame().evaluate(() => window.__mark)));
  await p.goBack(); await settle('back');
  ok('the browser\'s Back closes the simulation and stays on the step', !(await info()).open && (await ev(() => PlaybookRuntime.view().open)) === lk.step);
  // seen chapters persist across a reload; a partial run is resumable
  await ev(() => document.querySelector('.si.open .sim .btn').click()); await ready('partial');
  await frame().evaluate(async () => { const R = GuideRuntime.active; const k = R.L.findIndex((s, j) => j > R.S.k && R.chapterOf(j) > R.chapterOf(R.S.k)); if (k > 0) R.go(k); await new Promise(r => setTimeout(r, 300)); });
  await settle('partway');
  await key('Escape'); await settle('escape in the playbook');
  ok('Escape in the playbook closes the simulation', !(await info()).open);
  await load('#step=' + encodeURIComponent(lk.step));
  st = await state();
  ok('seen chapters persist across a reload and the strip offers to continue', (st.practice[g].seen || []).length >= 1 && await ev(() => /Continue/.test(document.querySelector('.si.open .sim').innerText)));
  // D: Escape inside the simulation: forwarded only when the simulation used nothing
  await ev(() => document.querySelector('.si.open .sim .btn').click()); await ready('escape test');
  const fr = frame();
  await fr.evaluate(() => { const m = document.createElement('div'); m.className = 'open'; m.id = '__menu'; document.body.appendChild(m);
    addEventListener('keydown', e => { if (e.key === 'Escape') { const x = document.getElementById('__menu'); if (x) x.remove(); } }); document.body.tabIndex = -1; document.body.focus(); });
  await fr.focus('body'); await key('Escape'); await p.waitForTimeout(250); await settle('escape closes the menu');
  ok('Escape in the simulation with a menu open only closes that menu', (await info()).open && !(await fr.evaluate(() => !!document.getElementById('__menu'))));
  await fr.focus('body'); await key('Escape'); await p.waitForTimeout(250); await settle('escape returns');
  ok('Escape in the simulation with nothing open returns to the playbook', !(await info()).open);
  ok('practice never completed a task', !Object.keys((await state()).complete).length);
  await lay('closing practice');
}

module.exports = { quiet, walk, journey, inspect, layout, practice };
