'use strict';
/**
 * Implementation Playbook template: its own functional checks, run by factory/runtime/check.js on every folder with a
 * playbook.html (not part of the deliverable; the playbook build reads only shell.html, theme.css, theme.js).
 *
 *   quiet()      in the page: PlaybookRuntime.settled and no running finite animation, on three consecutive polls.
 *   layout()     in the page: the geometry of whatever is shown. Frame regions (top bar, plan, task header, scrolling
 *                body, footer) never intersect; canvas and sheet never intersect, nor the sticky sheet the header or the
 *                footer; every visible element of the band, strip, step track, footer and top bar lies inside its region
 *                (a state class that restyles a small item into a tall tile is caught here); nothing scrolls sideways;
 *                the "More below" cue shows exactly when the step continues below; open dialogs fit the window.
 *                Returns { issues, below, sheetScroll, navScroll, stuck }.
 *   walk(t, o)   every applicable task and step (o.light: the first, the longest, the longest-titled and the last task),
 *                at the page's window size. Each view settles, is inspected (step track, canvas title, the progressive
 *                deliverable against the data, the example stamp) and measured by layout() at the top and again
 *                scrolled to the bottom (the condensed header). Frame positions (top bar, plan, footer, sheet column; the
 *                condensed header and track) are identical across every view; reading and moving never completes
 *                anything. Returns { views, tasks, rects, below, sheetScroll, navScroll }.
 *   journey(t)   the interaction scenario, once: addressing, keys, back and forward, task completion and undo (in the
 *                header and on the wrap-up) with their effect on progress and on later tasks' inputs, the required
 *                forward path (optional and out-of-scope tasks never on it), learner-facing numbering, the More-below
 *                cue and "This step adds" links, persistence and resume, corrupted or unavailable storage, the Case
 *                File, the not-applicable page, the completion state; layout() after each interaction and a resize.
 *   practice(t)  Practice Mode, when the playbook offers practice: the card where (and only where) a step links a guide, entry
 *                at the linked activity, the bar and the worked example beside the simulation, leaving and resuming at the same
 *                place without reloading, completion recorded only after every part, never as task completion, the browser's
 *                Back, repeating, switching guides, reopening the playbook, the wrap-up and Case File; layout() in every state.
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
  const out = [], $ = s => document.querySelector(s), E = 0.75;
  const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r : null; };
  const vis = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; } return true; };
  const cut = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > E && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > E;
  const fmt = r => r ? [r.left, r.top, r.width, r.height].map(Math.round).join(',') : '-';
  const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1) out.push('the page itself scrolls (' + document.documentElement.scrollWidth + 'x' + document.documentElement.scrollHeight + ')');
  // Practice Mode: the bar and the simulation fill the window; the bar's items stay inside it; the worked example beside it never covers the bar
  const pm = $('#pmode');
  if (pm && !pm.hidden) {
    const bar = R($('#pmbar')), st = R($('#pmstage')), pn = vis($('#pmpanel')) ? R($('#pmpanel')) : null;
    if (!bar || !st) out.push('Practice Mode without its bar or simulation');
    else {
      if (bar.top > E || Math.abs(bar.width - innerWidth) > 1 || Math.abs(st.bottom - innerHeight) > 1 || st.top < bar.bottom - E) out.push('Practice Mode does not fill the window (bar ' + fmt(bar) + ', simulation ' + fmt(st) + ')');
      for (const e of document.querySelectorAll('#pmbar > *, #pmbar .pmti, #pmbar .pmfor')) { const q = R(e); if (q && vis(e) && (q.left < bar.left - E || q.right > bar.right + E || q.top < bar.top - E || q.bottom > bar.bottom + E)) out.push('Practice Mode bar item ' + name(e) + ' ' + fmt(q) + ' outside the bar'); }
      const ti = $('#pmbar .pmctx'), tr = R(ti), right = [...document.querySelectorAll('#pmbar .pmst, #pmbar .pmscn')].filter(vis).map(R).filter(Boolean);
      for (const q of right) if (cut(tr, q)) out.push('the practice title overlaps the controls of the bar');
      if (pn && (cut(pn, bar) || (pn.left < st.right - E && getComputedStyle($('#pmpanel')).position !== 'absolute'))) out.push('the worked example panel ' + fmt(pn) + ' covers the bar or the simulation');
      const fr = R($('#pmstage iframe')); if (fr && (Math.abs(fr.width - st.width) > 1 || Math.abs(fr.height - st.height) > 1)) out.push('the simulation does not fill its area');
    }
    return { issues: out, below: 0, sheetScroll: 0, navScroll: 0, stuck: false };
  }
  const top = R($('#top')), side = vis($('#side')) ? R($('#side')) : null, scr = R($('#scroller')), foot = R($('#wfoot')), stage = R($('#stage'));
  const head = R($('#head')), headVis = head && scr ? { left: head.left, right: head.right, top: Math.max(head.top, scr.top), bottom: Math.min(head.bottom, scr.bottom) } : null;
  const frame = [['top bar', top], ['plan', side], ['task body', scr], ['footer', foot]].filter(x => x[1]);
  if (!scr) frame.push(['stage', stage]);
  for (let i = 0; i < frame.length; i++) for (let j = i + 1; j < frame.length; j++) if (cut(frame[i][1], frame[j][1])) out.push(frame[i][0] + ' ' + fmt(frame[i][1]) + ' overlaps ' + frame[j][0] + ' ' + fmt(frame[j][1]));
  for (const [n, r] of frame) if (r.right > innerWidth + E || r.bottom > innerHeight + E || r.left < -E || r.top < -E) out.push(n + ' ' + fmt(r) + ' extends outside the window');
  const canvas = R($('#canvas')), sheet = R($('#sheet')), more = $('#more'), moreR = more && !more.hidden ? R(more) : null;
  if (cut(canvas, sheet)) out.push('canvas ' + fmt(canvas) + ' overlaps the sheet ' + fmt(sheet));
  if (sheet && headVis && sheet.top < headVis.bottom - E && sheet.bottom > headVis.top) out.push('the sheet ' + fmt(sheet) + ' runs under the task header (bottom ' + Math.round(headVis.bottom) + ')');
  // the sheet as painted: the scroller clips it; a sheet escaping the scroller would paint over the footer
  const sheetEl = $('#sheet'), clipped = sheetEl && getComputedStyle($('#scroller') || document.body).overflowY !== 'visible';
  if (sheet && foot && !clipped && sheet.bottom > foot.top + E) out.push('the sheet ' + fmt(sheet) + ' runs under the footer');
  if (sheet && scr && head && $('#head.stuck') && sheet.bottom > scr.bottom + E && getComputedStyle(sheetEl).position === 'sticky') out.push('the sticky sheet ' + fmt(sheet) + ' is taller than the space under the condensed header');
  if (sheet && scr && sheet.right > scr.right + E) out.push('the sheet ' + fmt(sheet) + ' extends past the task body');
  // the cue lives in the footer and never covers content or another control
  if (moreR) {
    if (!foot || moreR.left < foot.left - E || moreR.right > foot.right + E || moreR.top < foot.top - E || moreR.bottom > foot.bottom + E) out.push('the More-below cue ' + fmt(moreR) + ' is not inside the footer');
    const clip = q => scr && q ? { left: Math.max(q.left, scr.left), right: Math.min(q.right, scr.right), top: Math.max(q.top, scr.top), bottom: Math.min(q.bottom, scr.bottom) } : q;   // content as painted
    for (const e of document.querySelectorAll('#wfoot button, #wfoot .ctx, #canvas, #sheet, #head, #canvas button, #canvas a, #canvas summary')) { if (e === more || e.contains(more)) continue; const q = R(e); if (q && vis(e) && cut(moreR, e.closest('#wfoot') ? q : clip(q))) { out.push('the More-below cue covers ' + name(e)); break; } }
  }
  // every visible descendant inside its region
  for (const [sel, n] of [['#band', 'band'], ['#strip', 'strip'], ['#seq', 'step track'], ['#wfoot', 'footer'], ['#top', 'top bar']]) {
    const box = $(sel), r = R(box); if (!r || !vis(box)) continue;
    let bad = 0;
    for (const e of box.querySelectorAll('*')) {
      const q = R(e); if (!q || !vis(e) || e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
      if (q.left < r.left - E || q.right > r.right + E || q.top < r.top - E || q.bottom > r.bottom + E) { if (!bad++) out.push(n + ': ' + name(e) + ' ' + fmt(q) + ' extends outside its region ' + fmt(r)); }
    }
    if (bad > 1) out.push(n + ': ' + (bad - 1) + ' more element(s) outside the region');
  }
  // nothing sideways
  for (const s of ['#scroller', '#canvas', '#seq', '#side', '.welcome', '.napage']) { const e = $(s); if (e && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'hidden') out.push(s + ' scrolls sideways (' + e.scrollWidth + ' > ' + e.clientWidth + ')'); }
  const cv = $('#canvas'); if (cv) for (const e of cv.querySelectorAll('h2, p, li, pre, table, .alt, .ver')) { const q = R(e); if (q && canvas && q.right > canvas.right + E) { out.push('canvas: ' + name(e) + ' extends past the canvas'); break; } }
  // controls keep their content inside (a class restyled by an unrelated rule squeezes or overflows a button)
  { let bad = 0; for (const b of document.querySelectorAll('#top button, #stage button, #side button, #drawer button, #dlg button')) { if (!R(b) || !vis(b)) continue;
      if (b.scrollWidth > b.clientWidth + 2 || b.scrollHeight > b.clientHeight + 2 && getComputedStyle(b).overflow !== 'visible') { if (!bad++) out.push('button ' + name(b) + ' "' + b.textContent.trim().slice(0, 40) + '" ' + fmt(R(b)) + ' is too small for its content'); } }
    if (bad > 1) out.push((bad - 1) + ' more button(s) too small for their content'); }
  // More below shows exactly when the step continues below
  const s = $('#scroller');
  const below = !!s && s.scrollHeight - s.scrollTop - s.clientHeight > 8;
  if (s && below !== !!moreR) out.push(below ? 'content continues below but there is no More-below cue' : 'a More-below cue with nothing below');
  // open layers fit the window
  for (const [on, sel, n] of [['dlg-open', '#dlg', 'deliverable dialog'], ['cf-open', '#drawer', 'case file']]) {
    if (!document.body.classList.contains(on)) continue; const r = R($(sel));
    if (!r || r.top < -E || r.left < -E || r.bottom > innerHeight + E || r.right > innerWidth + E) out.push(n + ' does not fit the window (' + fmt(r) + ')');
  }
  const shb = $('#shb'), sd = $('#side');
  return { issues: out, below: !!s && s.scrollHeight > s.clientHeight + 8, sheetScroll: !!shb && shb.scrollHeight > shb.clientHeight + 1, navScroll: !!sd && vis(sd) && sd.scrollHeight > sd.clientHeight + 1, stuck: !!$('#head.stuck') };
}

// in the page: the current task view against the data
function inspect() {
  // in the page: the first word that a cell's rendering breaks across two lines, or null
  function midWord(cells) {
    const rg = document.createRange();
    for (const c of cells) {
      const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let prev = null, n;
      while ((n = tw.nextNode())) for (let i = 0; i < n.length; i++) {
        rg.setStart(n, i); rg.setEnd(n, i + 1); const r = rg.getClientRects()[0], ch = n.data[i]; if (!r) { prev = null; continue; }
        if (prev && /[\p{L}\p{N}]/u.test(ch) && /[\p{L}\p{N}]/u.test(prev.ch) && r.top > prev.top + r.height / 2) { const w = (n.data.slice(0, i).match(/[\p{L}\p{N}]*$/u) || [''])[0] + (n.data.slice(i).match(/^[\p{L}\p{N}]*/u) || [''])[0]; return w; }
        prev = { ch, top: r.top };
      }
    }
    return null;
  }
  const R = window.PlaybookRuntime, v = R.view(), P = window.PLAYBOOK, out = [];
  if (v.kind !== 'task') return { issues: ['not a task view'] };
  const t = P.tasks[v.id], steps = t.steps || [], n = steps.length, wrap = v.s >= n;
  if (!document.getElementById('task')) out.push('task view missing');
  const sq = document.querySelectorAll('#seq .sqi'), now = [...sq].findIndex(x => x.classList.contains('now'));
  if (sq.length !== n + 1) out.push('step track shows ' + sq.length + ' entries for ' + n + ' steps and the wrap-up');
  if (now !== v.s) out.push('step track marks entry ' + now + ' as current, not ' + v.s);
  const cur = sq[now], lb = cur && cur.querySelector('.lb');
  if (cur && (!lb || getComputedStyle(lb).display === 'none')) out.push('the current step has no visible name in the track');
  for (const x of sq) { const l = x.querySelector('.lb'); if (l && getComputedStyle(l).display !== 'none' && x !== cur && l.scrollWidth > l.clientWidth + 1) out.push('step name cut short in the track: ' + l.textContent); }
  const h2 = document.querySelector('#canvas h2'); if (!h2 || !h2.textContent.trim()) out.push('empty canvas title');
  if (!wrap && h2 && h2.textContent.trim() !== String(steps[v.s].title).replace(/\*\*|`/g, '').trim()) out.push('canvas title is not the step title');
  if (document.querySelector('#wfoot [data-complete]')) out.push('the footer carries task completion (it is step navigation only)');
  if (!document.querySelector('#strip #tmark')) out.push('no task completion control in the task header');
  if (!/Step \d+ of \d+|Wrap-up/.test((document.querySelector('#wfoot .ctx') || {}).textContent || '')) out.push('the footer does not say which step this is');
  // progressive outcome: the elements whose step is this one or earlier; this step's highlighted; later parts as placeholders
  const sb = document.getElementById('shb'), did = sb && sb.dataset.deliverable;
  const ix = ref => { if (typeof ref === 'number') return Math.max(0, Math.min(n - 1, ref - 1)); const i = steps.findIndex(s => s.id === ref); if (i >= 0) return i; const m = /(?:^|[.\-_ ])s?(\d+)$/.exec(String(ref)); return m ? Math.max(0, Math.min(n - 1, +m[1] - 1)) : 0; };
  const els = b => b.type === 'fields' ? (b.items || []) : b.type === 'table' ? (b.rows || []) : b.type === 'list' ? (b.items || []) : b.type === 'text' ? [b] : [];
  const d = did && P.deliverables[did];
  if ((t.deliverables || []).some(id => P.deliverables[id]) && !d) out.push('deliverable sheet shows no deliverable');
  if (d) {
    const all = (d.blocks || []).flatMap(els).map(e => ix(e.step));
    const want = wrap ? all.length : all.filter(i => i <= v.s).length, hi = wrap ? 0 : all.filter(i => i === v.s).length;
    const got = sb.querySelectorAll('[data-el]').length, gotHi = sb.querySelectorAll('[data-el].add').length;
    if (got !== want) out.push('deliverable shows ' + got + ' elements, expected ' + want);
    if (gotHi !== hi) out.push(gotHi + ' elements highlighted, expected ' + hi);
    const blocks = (d.blocks || []).filter(b => els(b).length).length, secs = sb.querySelectorAll('.sec').length;
    if (secs !== blocks) out.push('the sheet shows ' + secs + ' sections of ' + blocks + ' (the whole structure shows from step 1)');
    if (!wrap && hi && !document.querySelector('#canvas [data-jump]')) out.push('this step adds to the deliverable but the canvas does not link to it');
    const nw = sb.querySelector('.sec.new .bt'), r = nw && nw.getBoundingClientRect(), br = sb.getBoundingClientRect();
    if (r && (r.top < br.top - 1 || r.bottom > br.bottom + 1)) out.push('the heading of the part this step adds is cut off or out of view in the sheet (' + Math.round(r.top - br.top) + 'px from its top)');
    const ns = sb.querySelector('.sec.new'), nr = ns && ns.getBoundingClientRect();
    if (nr && nr.height <= br.height && (nr.top < br.top - 1 || nr.bottom > br.bottom + 1)) out.push('the part this step adds fits in the sheet but is not shown whole');
    // what this step adds is in view in the sheet (in a long block: under its pinned title), not only the block's top
    const fa = sb.querySelector('.el.add'), stackedSheet = getComputedStyle(document.getElementById('sheet') || sb).position !== 'sticky';
    if (fa && !stackedSheet) { const a = fa.getBoundingClientRect(), pt = fa.closest('.sec').querySelector('.bt'), ptb = pt ? pt.getBoundingClientRect().bottom : br.top;
      if (a.top < Math.max(br.top, ptb) - 2 || a.top > br.bottom - 20) out.push('the first element this step adds is out of view in the sheet (' + Math.round(a.top - br.top) + 'px from its top)'); }
    // placeholders for later steps name the right steps and counts ("+ 2 more values: 1 in step 2, 1 in step 3")
    if (!wrap) (d.blocks || []).forEach((b, bi) => { const by = {}; els(b).map(e => ix(e.step)).filter(i => i > v.s).forEach(i => { by[i + 1] = (by[i + 1] || 0) + 1; });
      const sec = document.getElementById('b-' + did + '-' + bi), ph = sec && sec.querySelector('.phm'), txt = ph ? ph.textContent : '';
      if (!sec || sec.classList.contains('phd')) return;
      const got = {}; const multi = /:\s/.test(txt);
      if (multi) for (const m of txt.matchAll(/(\d+) in step (\d+)/g)) got[m[2]] = +m[1]; else { const m = /\+ (\d+) more .* in step (\d+)/.exec(txt); if (m) got[m[2]] = +m[1]; }
      if (JSON.stringify(Object.entries(got).sort()) !== JSON.stringify(Object.entries(by).map(([k, n]) => [k, n]).sort())) out.push('block "' + (b.title || bi) + '" says "' + txt.trim() + '" but later steps add ' + (JSON.stringify(by) === '{}' ? 'nothing' : Object.entries(by).map(([k, n]) => n + ' in step ' + k).join(', '))); });
    // the sheet's own (automatic) scroll never leaves a fragment of a block at its top edge
    for (const s of sb.querySelectorAll('.sec')) { const q = s.getBoundingClientRect(), pt = s.querySelector('.bt'); if (pt && getComputedStyle(pt).position === 'sticky' && pt.getBoundingClientRect().top >= br.top - 2 && pt.getBoundingClientRect().top <= br.top + 6) continue;   /* its title is pinned whole at the top: context, not a fragment */ if (q.top < br.top - 1 && q.bottom > br.top + 1) { out.push('the sheet opens with a fragment of "' + ((s.querySelector('h4,.phl') || s).textContent.trim().slice(0, 40)) + '" at its top edge (scrollTop ' + Math.round(sb.scrollTop) + ')'); break; } }
  }
  // practice: a card exactly where the step links a guide of the practice guide; the band names the steps with practice
  const PX = window.PLAYBOOK_PRACTICE, has = st => !!(st && st.practice && PX && PX.guides && PX.guides[st.practice.guide]);
  const card = document.querySelector('#canvas .prx');
  if (!wrap && has(steps[v.s]) !== !!card) out.push(card ? 'a practice card on a step without practice' : 'the step links practice but shows no practice card');
  if (card && !card.querySelector('[data-practice]')) out.push('the practice card has no action');
  if (card && /not available|missing|no guide/i.test(card.textContent)) out.push('the practice card talks about availability');
  if (!!document.querySelector('#band .prw') !== steps.some(has)) out.push('the task header ' + (steps.some(has) ? 'does not name' : 'names') + ' guided practice');
  // table cells wrap between words only
  const mid = midWord(document.querySelectorAll('#shb td, #shb th')); if (mid) out.push('a table cell breaks a word across lines: "' + mid + '"');
  // a short wrap-up: its main action is in view without scrolling
  if (wrap && (t.done || []).length <= 2 && innerHeight >= 720) { const m = document.getElementById('wmark'), sc = document.getElementById('scroller'); if (m && sc && m.getBoundingClientRect().bottom > sc.getBoundingClientRect().bottom + 1) out.push('the wrap-up main action "Mark this task complete" is below the fold (' + Math.round(m.getBoundingClientRect().bottom - sc.getBoundingClientRect().bottom) + 'px)'); }
  const st = document.querySelector('#sheet [data-stamp]'), ex = (P.scenario && P.scenario.example_label) || '';
  if (!st || (ex && !st.textContent.includes(ex))) out.push('the sheet is not labelled as the example ("' + ex + '")');
  if (st && /Completed by you/.test(st.textContent)) out.push('the sheet stamp mixes the learner\'s completion into the example label');
  return { issues: out };
}

async function walk(t, o = {}) {
  const { ev, settle, issue } = t;
  let list = await ev(() => { const P = window.PLAYBOOK; return P.phases.flatMap(p => p.applicable === false ? [] : p.tasks).filter(id => P.tasks[id] && P.tasks[id].applicable !== false).map(id => [id, (P.tasks[id].steps || []).length, String(P.tasks[id].title || '').length]); });
  const ntasks = list.length;
  if (o.light && list.length > 4) { const by = k => list.reduce((a, b) => b[k] > a[k] ? b : a); list = [...new Set([list[0], by(1), by(2), list[list.length - 1]])]; }
  const frames = new Map(), stuckF = new Map(); let views = 0, below = 0, sheetScroll = 0, navScroll = 0;
  const frameKey = () => ev(() => { const b = s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return '-'; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); };
    const sc = document.getElementById('sheetcol'), r = sc && sc.getBoundingClientRect(); return { f: ['#top', '#side', '#wfoot'].map(s => s + ':' + b(s)).join(' ') + ' #sheetcol:' + (r ? Math.round(r.x) + ',' + Math.round(r.width) : '-'), s: '#strip:' + b('#strip') + ' #seq:' + b('#seq') + ' #sheet.top:' + b('#sheet').split(',')[1] }; });
  const frameWait = () => ev(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))).then(r)))));
  (await ev(layout)).issues.forEach(x => issue('welcome page: ' + x));   // the walk opens on the welcome page
  for (const [id, n] of list) {
    for (let s = 0; s <= n; s++) {
      await ev(([id, s]) => { PlaybookRuntime.go({ kind: 'task', id, s }); }, [id, s]);
      const what = id + (s < n ? ' step ' + (s + 1) : ' wrap-up');
      if (!(await settle(what))) continue;
      await ev(() => { const s = document.getElementById('scroller'); if (s) s.scrollTop = 0; });
      await frameWait();
      const r = await ev(inspect), l = await ev(layout); views++;
      r.issues.forEach(x => issue(what + ': ' + x)); l.issues.forEach(x => issue(what + ' (top): ' + x));
      below += l.below ? 1 : 0; sheetScroll += l.sheetScroll ? 1 : 0; navScroll += l.navScroll ? 1 : 0;
      const k = await frameKey(); if (!frames.has(k.f)) frames.set(k.f, what);
      // scrolled to the bottom: the condensed header, the sticky sheet, the cue gone
      if (l.below) {
        await ev(() => { const s = document.getElementById('scroller'); s.scrollTop = s.scrollHeight; });
        await frameWait();
        const l2 = await ev(layout); l2.issues.forEach(x => issue(what + ' (scrolled): ' + x));
        const full = await ev(() => { const s = document.getElementById('scroller'), b = document.getElementById('band'); return !!document.querySelector('#head.stuck') && s.scrollTop >= b.getBoundingClientRect().height; });
        if (full) { const k2 = await frameKey(); if (!stuckF.has(k2.s)) stuckF.set(k2.s, what); }   // fully condensed (a scroll range ending inside the band is partial)
      }
    }
  }
  if (frames.size > 1) issue('the frame moves between views: ' + [...frames].slice(0, 3).map(([r, w]) => w + ' → ' + r).join(' | '));
  if (stuckF.size > 1) issue('the condensed header or the sheet moves between views: ' + [...stuckF].slice(0, 3).map(([r, w]) => w + ' → ' + r).join(' | '));
  const done = await ev(() => Object.keys(PlaybookRuntime.state().complete).length);
  if (done) issue('walking the steps completed ' + done + ' task(s): moving and reading must never complete anything');
  return { views, tasks: o.light ? list.length + ' of ' + ntasks : ntasks, rects: [...frames.keys()][0], below, sheetScroll, navScroll };
}

async function journey(t) {
  const { p, ev, key, settle, ok, load } = t;
  const KEY = await ev(() => 'peb-playbook:' + window.PLAYBOOK.id);
  const clear = () => ev(k => { try { localStorage.removeItem(k); } catch (e) { /* none */ } }, KEY);
  const view = () => ev(() => PlaybookRuntime.view()), state = () => ev(() => PlaybookRuntime.state()), prog = () => ev(() => PlaybookRuntime.progress());
  const lay = async what => { const l = await ev(layout); ok('layout holds after ' + what, !l.issues.length, l.issues.slice(0, 3).join(' | ')); };
  const D = await ev(() => {
    const P = window.PLAYBOOK, ord = P.phases.flatMap(ph => ph.tasks.map(id => ({ ...P.tasks[id], id, app: ph.applicable !== false && P.tasks[id].applicable !== false })));
    const app = ord.filter(x => x.app), req = app.filter(x => x.kind !== 'optional'), opt = app.filter(x => x.kind === 'optional');
    let pair = null;   // a required task whose deliverable is an input of a later applicable task
    for (const a of req) for (const b of app) if (b !== a && (b.inputs || []).some(i => (a.deliverables || []).includes(i.deliverable))) { pair = pair || { a: a.id, b: b.id, d: (b.inputs.find(i => (a.deliverables || []).includes(i.deliverable))).deliverable }; }
    const multi = app.find(x => x.steps.length >= 2);
    // a required task followed in order by an optional one: the forward path skips it, the wrap-up offers it
    const ri = app.findIndex((x, i) => x.kind !== 'optional' && app[i + 1] && app[i + 1].kind === 'optional');
    const skip = ri >= 0 ? { a: app[ri].id, opt: app[ri + 1].id, next: (app.slice(ri + 1).find(x => x.kind !== 'optional') || {}).id || null } : null;
    return { req: req.map(x => x.id), opt: opt.map(x => x.id), na: ord.filter(x => !x.app).map(x => x.id), naPh: P.phases.filter(x => x.applicable === false).length, pair, skip, multi: multi && { id: multi.id, s1: multi.steps[0].id, s2: multi.steps[1].id, n: multi.steps.length },
      inPh: P.phases.filter(x => x.applicable !== false).map(x => x.tasks.filter(id => P.tasks[id] && P.tasks[id].applicable !== false)) };
  });
  const goHash = async h => { await load(h); return view(); };

  // opening: no address and nothing saved → the welcome page; in-scope phases numbered 1..n, the others apart
  await clear(); await load('');
  ok('opens on the welcome page with the in-scope phases and a start action', await ev(n => !!document.getElementById('welcome') && document.querySelectorAll('.wph').length === n && !!document.querySelector('.wgo .btn.primary'), D.inPh.length), String(D.inPh.length));
  ok('in-scope phases are numbered 1..n on the welcome page', await ev(() => [...document.querySelectorAll('.wph .wn')].every((e, i) => e.textContent.trim() === String(i + 1))));
  if (D.naPh) ok('phases outside this implementation are listed apart, unnumbered', await ev(() => !!document.querySelector('.naph-row') && /Not part of this implementation/.test(document.querySelector('.naph-row').textContent)));
  ok('task numbers follow the learner-facing phase numbers', await ev(ph => ph.every((ids, i) => ids.every((id, k) => PlaybookRuntime.number(id) === (i + 1) + '.' + (k + 1))), D.inPh), JSON.stringify(D.inPh.map(x => x[0])));
  await lay('opening the welcome page');

  // addressing
  let v = await goHash('#task=' + encodeURIComponent(D.req[0]));
  ok('#task=<id> opens the task at its first step', v.kind === 'task' && v.id === D.req[0] && v.s === 0, JSON.stringify(v));
  await lay('a deep link');
  if (D.multi) {
    v = await goHash('#step=' + encodeURIComponent(D.multi.s2)); ok('#step=<step id> opens that step', v.kind === 'task' && v.id === D.multi.id && v.s === 1, JSON.stringify(v));
    v = await goHash('#step=' + encodeURIComponent(D.multi.id + '.wrap')); ok('#step=<task id>.wrap opens the wrap-up', v.kind === 'task' && v.s === D.multi.n, JSON.stringify(v));
  }
  v = await goHash('#task=no-such-task'); ok('an unknown task opens the welcome page', v.kind === 'welcome');
  v = await goHash('#step=no-such-step'); ok('an unknown step opens the welcome page', v.kind === 'welcome');
  v = await goHash('#welcome'); ok('#welcome opens the welcome page', v.kind === 'welcome');

  // keys, Next/Previous, back and forward
  if (D.multi) {
    await load('#task=' + encodeURIComponent(D.multi.id));
    ok('the breadcrumb says where the learner is', await ev(() => /Phase \d+ of \d+/.test(document.getElementById('crumb').textContent) && /Task \d+ of \d+/.test(document.getElementById('crumb').textContent)));
    await key('ArrowRight'); await settle('ArrowRight'); v = await view(); ok('ArrowRight moves to the next step', v.s === 1, JSON.stringify(v));
    await key('ArrowLeft'); await settle('ArrowLeft'); v = await view(); ok('ArrowLeft moves to the previous step', v.s === 0, JSON.stringify(v));
    await t.click('#wfoot .btn.primary'); await settle('Next'); v = await view(); ok('Next moves to the next step', v.s === 1);
    await p.goBack(); await settle('back'); v = await view(); ok('browser back returns to the previous step', v.s === 0, JSON.stringify(v));
    await p.goForward(); await settle('forward'); v = await view(); ok('browser forward returns again', v.s === 1, JSON.stringify(v));
    await t.click('#seq .sqi.wr'); await settle('wrap-up'); v = await view(); ok('the step track opens the wrap-up', v.s === D.multi.n);
    ok('the wrap-up offers task completion as its primary action', await ev(() => !!document.querySelector('#canvas #wmark[data-complete]')));
    ok('reading and moving completed nothing', !Object.keys((await state()).complete).length);
  }
  await key('Tab');
  ok('keyboard focus is visible', await ev(() => { const b = document.activeElement; return !!b && b !== document.body && b.matches(':focus-visible') && getComputedStyle(b).outlineStyle !== 'none'; }));

  // More below and "This step adds": both bring their target into view, whole
  let found = null;
  for (const id of D.req.concat(D.opt)) {
    await load('#task=' + encodeURIComponent(id));
    if (await ev(() => !document.getElementById('more').hidden)) { found = id; break; }
  }
  if (found) {
    const before = await ev(() => document.getElementById('scroller').scrollTop);
    await t.click('#more'); await settle('More below');
    ok('More below scrolls the step down and its target section shows below the header', await ev(b => { const s = document.getElementById('scroller'), m = document.getElementById('more'), h = document.getElementById('head').getBoundingClientRect().bottom;
      const tgt = m.dataset.target && [...document.querySelectorAll('#canvas [data-sec]')].find(x => x.dataset.sec === m.dataset.target);
      return s.scrollTop > b && (!tgt || tgt.getBoundingClientRect().top >= h - 1) || s.scrollTop > b && s.scrollHeight - s.scrollTop - s.clientHeight <= 8; }, before));
    await ev(() => { const s = document.getElementById('scroller'); s.scrollTop = s.scrollHeight; }); await ev(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    ok('scrolled to the bottom: the header condenses and the cue is gone', await ev(() => document.getElementById('more').hidden && (!!document.querySelector('#head.stuck') || document.getElementById('scroller').scrollTop < document.getElementById('band').offsetHeight)));
    ok('the task completion control stays in view when condensed', await ev(() => { const r = document.getElementById('tmark').getBoundingClientRect(), s = document.getElementById('scroller').getBoundingClientRect(); return r.top >= s.top - 1 && r.bottom <= s.bottom; }));
    await lay('scrolling to the bottom');
  }
  const jump = await ev(() => { const P = window.PLAYBOOK; for (const id of PlaybookRuntime.required()) { const t = P.tasks[id]; if ((t.steps || []).length >= 3) return t.steps[t.steps.length - 1].id; } return null; });
  if (jump) {
    await load('#step=' + encodeURIComponent(jump));
    if (await ev(() => !!document.querySelector('#canvas [data-jump]'))) {
      await t.click('#canvas [data-jump]'); await settle('This step adds');
      ok('"This step adds" brings that part of the deliverable into view', await ev(() => { const [d, b] = document.querySelector('#canvas [data-jump]').dataset.jump.split('|'), e = document.getElementById('b-' + d + '-' + b), sb = document.getElementById('shb').getBoundingClientRect(), r = e.getBoundingClientRect();
        return r.top >= sb.top - 2 && r.top < sb.bottom - 20 && r.top < innerHeight - 40; }));
      await lay('a "This step adds" link');
    }
  }
  // the step whose first new element sits deepest in its block (a long table or list): the link must show that element
  // the deepest contribution in the playbook (a new row far down a long table or list), at the smallest laptop window:
  // its "This step adds" link must show that element itself, not only the top of its block
  const deep = await ev(() => { const P = window.PLAYBOOK; let best = null;
    for (const id of PlaybookRuntime.required()) { const t = P.tasks[id]; for (const d of (t.deliverables || []).map(x => P.deliverables[x]).filter(Boolean)) (d.blocks || []).forEach((b, bi) => {
      const es = b.type === 'fields' || b.type === 'list' ? (b.items || []) : b.type === 'table' ? (b.rows || []) : []; const k = es.findIndex((e, j) => j > 0 && es.slice(0, j).every(p => p.step !== e.step));
      if (k > 0 && typeof es[k].step === 'string' && (!best || k > best.k)) best = { k, step: es[k].step, ref: d.id + '|' + bi }; }); }
    return best; });
  if (deep) {
    const vp = p.viewportSize(); await p.setViewportSize({ width: 1280, height: 720 });
    await load('#step=' + encodeURIComponent(deep.step));
    const sel = '#canvas [data-jump="' + deep.ref + '"]';
    if (await ev(q => !!document.querySelector(q), sel)) {
      await ev(() => { const s = document.getElementById('shb'); s.scrollTop = 0; });
      await t.click(sel); await settle('This step adds (deep)');
      ok('"This step adds" shows the new element itself, also deep in a long block (1280x720)', await ev(ref => { const [d, bi] = ref.split('|'), a = document.querySelector('#b-' + CSS.escape(d) + '-' + bi + ' .el.add'), sb = document.getElementById('shb').getBoundingClientRect(); if (!a) return false; const r = a.getBoundingClientRect();
        return r.top >= sb.top - 2 && r.bottom <= sb.bottom + 2 && r.top < innerHeight - 40; }, deep.ref));
      await lay('a "This step adds" link to a deep element');
    } else ok('"This step adds" links to the block with the deepest contribution', false);
    await p.setViewportSize(vp); await settle('resize back');
  }

  // task completion and undo: progress, the sheet, the inputs of a later task
  if (D.pair) {
    const before = await prog();
    await load('#task=' + encodeURIComponent(D.pair.a));
    await t.click('#tmark'); await settle('mark complete');
    let s = await state(), pr = await prog();
    ok('Mark this task complete records today\'s date', /^\d{4}-\d{2}-\d{2}$/.test(s.complete[D.pair.a] || ''), JSON.stringify(s.complete));
    ok('completing a required task advances required progress by one', pr.req === before.req + 1 && pr.opt === before.opt, JSON.stringify(pr));
    ok('the header says "Completed by you" with the date and an undo', await ev(() => /Completed by you/.test(document.getElementById('tmark').textContent) && /Undo/.test(document.getElementById('tmark').textContent)));
    ok('the sheet stays the example; the learner\'s completion is a quiet line apart', await ev(() => { const st = document.querySelector('#sheet [data-stamp]').textContent; return st.includes(PLAYBOOK.scenario.example_label) && !/Completed by you/.test(st) && !!document.querySelector('#sheet .mine'); }));
    await lay('marking a task complete');
    await load('#task=' + encodeURIComponent(D.pair.b));
    const chip = () => ev(d => { const c = document.querySelector('.bring [data-dlg="' + CSS.escape(d) + '"] [data-inp]'); return c ? c.dataset.inp : null; }, D.pair.d);
    ok('a later task shows that input as completed by you', await chip() === 'you', String(await chip()));
    ok('the sheet says what it builds on', await ev(d => !!document.querySelector('#sheet .bon [data-dlg="' + CSS.escape(d) + '"]'), D.pair.d));
    await t.click('.bring [data-dlg="' + D.pair.d + '"]'); await settle('input dialog');
    ok('an input opens its deliverable, read-only, with its provenance', await ev(() => document.body.classList.contains('dlg-open') && document.querySelectorAll('#dlg [data-el]').length > 0 && /You marked Task/.test(document.querySelector('#dlg .df').textContent) && !document.querySelector('#dlg input,#dlg textarea')));
    await lay('opening a deliverable dialog');
    await key('Escape'); await settle('dialog closed'); ok('Escape closes the deliverable dialog', await ev(() => !document.body.classList.contains('dlg-open')));
    await lay('closing the dialog');
    // persistence and resume
    await load('');
    v = await view(); s = await state();
    ok('progress and place persist across a reload', !!s.complete[D.pair.a] && v.kind === 'task' && v.id === D.pair.b, JSON.stringify({ v, at: s.at }));
    await lay('a reload');
    await load('#welcome');
    ok('the welcome page offers to resume', await ev(() => !!document.querySelector('[data-resume]')));
    await t.click('[data-resume]'); await settle('resume'); v = await view(); ok('resume returns to the saved place', v.kind === 'task' && v.id === D.pair.b, JSON.stringify(v));
    // undo, from the wrap-up's primary action
    await load('#step=' + encodeURIComponent(D.pair.a + '.wrap'));
    await t.click('#wmark'); await settle('undo');
    ok('task completion can be undone', !(await state()).complete[D.pair.a] && (await prog()).req === before.req);
    await lay('undoing a completion');
    await load('#task=' + encodeURIComponent(D.pair.b));
    ok('after the undo the input is the scenario\'s example again', await chip() === 'ex', String(await chip()));
  } else ok('the playbook has a required task feeding a later task (needed for the input checks)', false);

  // the forward path follows the required journey
  ok('the forward path never leads to an optional task or one outside this implementation', await ev(() => { const opt = new Set(PlaybookRuntime.optional()), req = new Set(PlaybookRuntime.required());
    return Object.keys(PLAYBOOK.tasks).every(id => { const n = PlaybookRuntime.nextRequired(id); return n === null || (req.has(n) && !opt.has(n)); }); }));
  if (D.skip) {
    await load('#step=' + encodeURIComponent(D.skip.a + '.wrap'));
    ok('the wrap-up before an optional task leads to the next required task and offers the optional one apart', await ev(k => {
      const prim = document.querySelector('.nextb .nx.req'), o = document.querySelector('.nextb .nx.opt[data-go="' + CSS.escape(k.opt) + '"]'), f = document.querySelector('#wfoot .r [data-go]');
      return (!k.next || (prim && prim.dataset.go === k.next && f && f.dataset.go === k.next)) && !!o; }, D.skip), JSON.stringify(D.skip));
    if (D.skip.next) ok('"Next up" names the next required task', await ev(() => /Next up/.test(document.querySelector('#wfoot .ctx').textContent)));
  }

  // optional tasks are counted apart and say so on entry
  if (D.opt.length) {
    const before = await prog();
    await load('#task=' + encodeURIComponent(D.opt[0]));
    ok('an optional task says it is optional on entry', await ev(() => !!document.querySelector('#crumb .tag.opt')));
    await t.click('#tmark'); await settle('optional complete');
    const pr = await prog(); ok('an optional task never counts toward required progress', pr.req === before.req && pr.opt === before.opt + 1, JSON.stringify(pr));
    await t.click('#tmark'); await settle('optional undo');
  }

  // not applicable
  if (D.na.length) {
    const before = await prog();
    await load('#task=' + encodeURIComponent(D.na[0]));
    ok('a task outside this implementation opens its short page', await ev(() => !!document.getElementById('napage') && /Not part of this implementation/.test(document.getElementById('napage').textContent) && !document.querySelector('#tmark,.mark')));
    ok('the plan shows it muted (in the group outside this implementation when its whole phase is)', await ev(id => { const ph = PLAYBOOK.phases.find(x => x.tasks.includes(id)), e = document.querySelector('#side .tk.na[data-go="' + CSS.escape(id) + '"]');
      return !!e && (ph.applicable !== false || !!e.closest('.naph')); }, D.na[0]));
    ok('it is never counted', JSON.stringify(await prog()) === JSON.stringify(before));
    await lay('the not-applicable page');
  }

  // the Case File
  await load('#task=' + encodeURIComponent(D.req[0]));
  await t.click('#tmark'); await settle('complete for case file');
  await t.click('#cfb'); await settle('case file');
  ok('the Case File opens with progress and explains the learner\'s ticks and the example', await ev(() => document.body.classList.contains('cf-open') && /required tasks complete/.test(document.querySelector('[data-cfprog]').textContent) && /confirmation/.test(document.querySelector('#drawer .legend').textContent)));
  ok('it lists the completed task with its date', await ev(id => { const a = document.querySelector('#drawer [data-cftask="' + CSS.escape(id) + '"]'); return !!a && a.classList.contains('ok') && /you marked it complete on \d/.test(a.textContent); }, D.req[0]));
  await lay('opening the case file');
  const dl = await ev(() => !!document.querySelector('#drawer .dls [data-dlg]'));
  if (dl) { await t.click('#drawer .dls [data-dlg]'); await settle('case file deliverable'); ok('a completed deliverable opens from the Case File', await ev(() => document.body.classList.contains('dlg-open'))); await lay('a deliverable over the case file'); await key('Escape'); await settle('dialog closed'); }
  await key('Escape'); await settle('case file closed'); ok('Escape closes the Case File', await ev(() => !document.body.classList.contains('cf-open')));
  await lay('closing the case file');
  // a resize keeps the frame whole
  const vp = p.viewportSize();
  for (const [w, h] of [[1280, 720], [1024, 768], [vp.width, vp.height]]) {
    await p.setViewportSize({ width: w, height: h }); await ev(() => new Promise(r => setTimeout(r, 200))); await settle('resize ' + w + 'x' + h);
    await lay('a resize to ' + w + 'x' + h);
  }
  await t.click('#cfb'); await settle('case file again');
  await t.click('[data-askreset]'); await settle('confirm');
  ok('Start over asks for confirmation inline', await ev(() => !!document.querySelector('[data-reset]')) && Object.keys((await state()).complete).length > 0);
  await t.click('[data-reset]'); await settle('start over');
  ok('Start over clears progress and returns to the welcome page', !Object.keys((await state()).complete).length && (await view()).kind === 'welcome');

  // the end of the required journey
  await ev(() => { for (const id of PlaybookRuntime.required()) PlaybookRuntime.complete(id, true); }); await settle('all complete');
  const last = D.req[D.req.length - 1];
  await load('#step=' + encodeURIComponent(last + '.wrap'));
  ok('the wrap-up announces the completed journey', await ev(() => !!document.querySelector('#canvas .jdone')));
  await lay('the completed journey');
  await load('#welcome'); ok('the welcome page shows the completed state', await ev(() => !!document.querySelector('.wgo [data-casefile]')));

  // robustness: corrupted storage, unknown ids, storage unavailable
  await ev(k => localStorage.setItem(k, '{not json'), KEY); await load('');
  ok('corrupted saved state is ignored', (await view()).kind === 'welcome' && !Object.keys((await state()).complete).length);
  await ev(k => localStorage.setItem(k, JSON.stringify({ v: 1, complete: { 'no-such-task': '2026-01-01' }, at: { task: 'no-such-task', step: 'x' } })), KEY); await load('');
  ok('unknown task ids in the saved state are ignored', (await view()).kind === 'welcome' && !Object.keys((await state()).complete).length);
  await clear();
  if (t.open) {
    const u = await t.open(null, () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('storage unavailable'); } }); });
    if (u && await u.load('#task=' + encodeURIComponent(D.req[0]))) {
      await u.click('#tmark'); await u.settle('complete without storage');
      ok('without storage the playbook works in memory', await u.ev(() => !PlaybookRuntime.storage() && PlaybookRuntime.progress().req === 1));
    } else ok('without storage the playbook opens', false);
    if (u) await u.close();
  }
  await practice(t);
}

// ---- Practice Mode (only when the playbook offers practice) ----
async function practice(t) {
  const { p, ev, settle, ok, load } = t;
  const L = await ev(() => PlaybookRuntime.practice && PlaybookRuntime.practice.available() ? PlaybookRuntime.practice.links() : []);
  if (!L.length) return;
  const KEY = await ev(() => 'peb-playbook:' + window.PLAYBOOK.id);
  await ev(k => localStorage.removeItem(k), KEY);
  const lay = async what => { const l = await ev(layout); ok('layout holds in ' + what, !l.issues.length, l.issues.slice(0, 3).join(' | ')); };
  const info = () => ev(() => PlaybookRuntime.practice.info()), rec = g => ev(g => PlaybookRuntime.state().practice[g] || null, g);
  const frame = () => p.frames().find(f => f !== p.mainFrame() && /guide=/.test(f.url()));
  const R = (f, a) => frame().evaluate(f, a);
  const ready = async what => { const okk = await p.waitForFunction(() => { const i = PlaybookRuntime.practice.info(); return i && (i.failed || (i.ready && PlaybookRuntime.settled)); }, null, { timeout: 60000 }).then(() => true, () => false); ok(what, okk && !(await info()).failed); await settle(what); };
  const closed = async what => { await p.waitForFunction(() => !PlaybookRuntime.practice.info().open, null, { timeout: 8000 }).catch(() => {}); await settle(what); };
  const step = async () => (await ev(() => PlaybookRuntime.state().practice))[L[0].guide] || {};
  const settledIn = () => p.waitForTimeout(700);
  const a = L[0], b = L.find(x => x.guide !== a.guide);

  await load('#step=' + encodeURIComponent(a.step));
  ok('the step that links practice offers it beside the instruction, with what, why and how long', await ev(() => { const c = document.querySelector('#canvas .prx'); return !!c && !!c.querySelector('.prx-t').textContent.trim() && !!c.querySelector('.prx-w').textContent.trim() && /Start practice/.test(c.textContent); }));
  const before = { hash: await ev(() => location.hash), top: await ev(() => document.getElementById('scroller').scrollTop), prog: await ev(() => PlaybookRuntime.progress()) };
  await t.click('#canvas [data-practice]');
  await ready('Practice Mode opens the linked guide');
  before.top = await ev(() => document.getElementById('scroller').scrollTop);   // after the click brought the card into view
  const i1 = await info(), g1 = await ev(() => PlaybookRuntime.practice.links()[0]);
  ok('it opens directly at the linked activity\'s first learner step (no collection to choose from)', i1.guide === a.guide && new RegExp('guide=' + a.guide + '&step=').test(i1.src) && await R(() => !GuideRuntime.active.isPage(GuideRuntime.active.cur())), i1.src);
  ok('the playbook stays underneath, inert', await ev(() => document.getElementById('app').inert && document.getElementById('top').inert && !!document.querySelector('#pmode:not([hidden])')));
  ok('one bar: back to the playbook, what is practised for which step, the worked example on demand', await ev(() => /Back to the playbook/.test(document.querySelector('#pmbar [data-pclose]').textContent) && /For Task .+ Step \d+/.test(document.getElementById('pmfor').textContent) && !!document.querySelector('#pmbar [data-pscn]')));
  await lay('Practice Mode');
  await t.click('#pmbar [data-pscn]'); await settle('worked example beside the simulation');
  ok('the worked example opens beside the simulation with the simulation\'s values told apart', await ev(g => { const pn = document.getElementById('pmpanel'), ex = window.PLAYBOOK_PRACTICE.guides[g].examples; return !pn.hidden && pn.querySelectorAll('.ppv li').length === ex.length && !!pn.querySelector('[data-el]'); }, a.guide));
  await lay('Practice Mode with the worked example');
  await p.keyboard.press('Escape'); await settle('escape closes the panel');
  ok('Escape closes the worked example first', await ev(() => document.getElementById('pmpanel').hidden && !!document.querySelector('#pmode:not([hidden])')));
  // the learner moves in the simulation, leaves before the end, and comes back to the same place
  await R(() => GuideRuntime.active.go(GuideRuntime.active.S.k + 2)); await settledIn();
  const mid = await step();
  ok('the learner\'s place in the simulation is recorded', !!mid.at && mid.num > 1 && !mid.done, JSON.stringify(mid));
  await t.click('#pmbar [data-pclose]'); await closed('leave practice');
  ok('leaving returns to the same step and scroll position, and takes its history entry with it', await ev(() => location.hash) === before.hash && Math.abs(await ev(() => document.getElementById('scroller').scrollTop) - before.top) < 2 && await ev(() => !(history.state && history.state.pebPractice)));
  ok('opening and leaving practice completes nothing', JSON.stringify(await ev(() => PlaybookRuntime.progress())) === JSON.stringify(before.prog) && !Object.keys((await ev(() => PlaybookRuntime.state())).complete).length);
  ok('the card offers to resume, with the place', await ev(() => /Resume practice/.test(document.querySelector('#canvas .prx').textContent) && /In progress · step \d+ of \d+/.test(document.querySelector('#canvas .prx').textContent)));
  await lay('the step after practice');
  const n0 = await ev(() => PlaybookRuntime.practice.times().length);
  await t.click('#canvas [data-pm="resume"]'); await ready('resume');
  await p.waitForFunction(n => PlaybookRuntime.practice.times().length > n, n0, { timeout: 10000 }).catch(() => {});   // the resumed simulation has reported
  const i2 = await info(), k2 = await R(() => GuideRuntime.active.S.k), times = await ev(() => PlaybookRuntime.practice.times());
  ok('resuming shows the same simulation at the same place, without reloading it', i2.frames === 1 && times[times.length - 1].how === 'reuse' && await R(id => DemoPlayer.steps[GuideRuntime.active.cur().i].id === id, mid.at), 'k ' + k2);
  // the end without every part is not practice; every part then the end is
  const parts = await R(() => CHAPTERS.length), seenNow = (await step()).seen || [];
  await R(() => GuideRuntime.active.go(GuideRuntime.active.L.length - 1)); await settledIn();
  if (seenNow.length < parts) ok('jumping to the end without the other parts is not recorded as practised', !(await step()).done);
  await R(async () => { const r = GuideRuntime.active; for (let k = 0; k < r.L.length; k++) { r.go(k); await new Promise(x => setTimeout(x, 120)); } }); await settledIn();
  const fin = await step();
  ok('finishing every part records the guide as practised, with the date', /^\d{4}-\d{2}-\d{2}$/.test(fin.done || '') && !fin.at, JSON.stringify(fin));
  ok('the bar says so and leads back to the step', await ev(() => document.getElementById('pmode').classList.contains('fin') && /Continue with step/.test(document.querySelector('#pmbar [data-pclose]').textContent)));
  ok('practice never completes the task or changes progress', JSON.stringify(await ev(() => PlaybookRuntime.progress())) === JSON.stringify(before.prog) && !Object.keys((await ev(() => PlaybookRuntime.state())).complete).length);
  await lay('Practice Mode after completion');
  await p.goBack(); await closed('browser back');
  ok('the browser\'s Back leaves Practice Mode on the same step', !(await info()).open && await ev(() => location.hash) === before.hash);
  ok('the card shows the practice date and offers to practise again', await ev(() => /Practised on/.test(document.querySelector('#canvas .prx').textContent) && !!document.querySelector('#canvas [data-pm="again"]')));
  await t.click('#canvas [data-pm="again"]'); await ready('practise again');
  ok('practising again starts at the activity and keeps the earlier date', await R(() => { const r = GuideRuntime.active; return r.L.findIndex(s => !r.isPage(s)) === r.S.k; }) && !!(await step()).done);
  await t.click('#pmbar [data-pclose]'); await closed('leave again');
  // another activity: another guide of the same practice guide
  if (b) {
    await load('#step=' + encodeURIComponent(b.step));
    await t.click('#canvas [data-practice]'); await ready('another practice activity');
    const i3 = await info();
    ok('another step opens its own guide, in one simulation frame', i3.guide === b.guide && i3.frames === 1 && new RegExp('guide=' + b.guide).test(i3.src) && await R(g => (/guide=([^&]*)/.exec(location.hash) || [])[1] === g, b.guide));
    await lay('a second practice activity');
    await t.click('#pmbar [data-pclose]'); await closed('leave the second activity');
  }
  // the wrap-up and the Case File keep practice apart from completion
  const task = a.task;
  await load('#step=' + encodeURIComponent(task + '.wrap'));
  ok('the wrap-up lists the task\'s practice with its state, apart from completion', await ev(() => { const s = document.querySelector('#canvas .prw2'); return !!s && /practised on/.test(s.textContent) && /does not complete the task/.test(s.textContent); }));
  await t.click('#cfb'); await settle('case file');
  ok('the Case File shows the practice beside the task, not as completion', await ev(id => { const a = document.querySelector('#drawer [data-cftask="' + CSS.escape(id) + '"]'); return !!a && !!a.querySelector('.prd') && !a.classList.contains('ok'); }, task));
  // reopening the playbook keeps practice and the place
  await load('#step=' + encodeURIComponent(a.step));
  ok('reopening the playbook keeps the practice record', !!(await step()).done);
  // narrow window
  const vp = p.viewportSize();
  await t.click('#canvas [data-practice]'); await ready('practice at a narrower window');
  for (const [w, h] of [[1280, 720], [1024, 768]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300); await settle('practice resize'); await lay('Practice Mode at ' + w + 'x' + h);
    await t.click('#pmbar [data-pscn]'); await settle('panel narrow'); await lay('Practice Mode with the worked example at ' + w + 'x' + h); await t.click('#pmbar [data-pscn]'); await settle('panel closed'); }
  await p.setViewportSize(vp); await t.click('#pmbar [data-pclose]'); await closed('leave');
  // a saved place in a guide that is not part of this playbook's practice is ignored
  await ev(k => { const o = JSON.parse(localStorage.getItem(k)); o.practice['no-such-guide'] = { done: '2026-01-01' }; localStorage.setItem(k, JSON.stringify(o)); }, KEY);
  await load('#welcome');
  ok('unknown practice guides in the saved state are ignored', !(await ev(() => PlaybookRuntime.state().practice))['no-such-guide']);
  await ev(k => localStorage.removeItem(k), KEY);
}

module.exports = { quiet, walk, journey, inspect, layout, practice };
