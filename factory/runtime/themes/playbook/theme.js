/* Implementation Playbook template runtime (design baseline: Concept C3 "Coach"). Product-agnostic: everything shown comes
   from window.PLAYBOOK (the playbook contract, section 3) and window.PLAYBOOK_BRAND (or null).
   Views: the welcome page (#welcome), a task step (#task=<id>, #step=<step id>), the task's wrap-up (#step=<task id>.wrap),
   the page of a task that is not part of this implementation. One learner fact per task: complete or not (PLAYBOOK-8).
   A task view is one scrolling column: the task header (band, task completion, step track) condenses into a sticky bar,
   the step's instruction and the deliverable sheet (sticky beside it) scroll together, the footer is step navigation.
   Learner state: localStorage "peb-playbook:<id>" = { v: 1, complete, practice, at: { task, step } } (in memory when storage
   is unavailable). Guided practice (window.PLAYBOOK_PRACTICE, contract section 5): a step may offer a practice guide; Practice
   Mode opens it over the playbook, at its first learner step or where the learner left it, and records practice apart from
   completion (practice: { <guide id>: { at, num, total, seen, done, last } }). Settle signal: window.PlaybookRuntime.settled. */
(function () {
  'use strict';
  const P = window.PLAYBOOK || {}, BR = window.PLAYBOOK_BRAND || null;
  const root = document.documentElement, $ = id => document.getElementById(id);
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- safe text: escaped; only **bold** and `code` ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const inl = s => String(s == null ? '' : s).split(/(`[^`\n]+`)/).map(p => /^`[^`\n]+`$/.test(p) ? '<code>' + esc(p.slice(1, -1)) + '</code>' : esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')).join('');
  const paras = s => String(s == null ? '' : s).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map(x => '<p>' + inl(x).replace(/\n/g, '<br>') + '</p>').join('');
  const plain = s => String(s == null ? '' : s).replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
  const has = v => Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== '';
  const firstSentence = s => { const t = plain(s).trim(), m = /^(.+?[.!?])(\s|$)/.exec(t); return m ? m[1] : t; };

  /* ---------- icons ---------- */
  const sv = (d, s = 16, w = 1.5) => `<svg width="${s}" height="${s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    sun: sv('<circle cx="8" cy="8" r="3"/><path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M13 3l-1 1M4 12l-1 1"/>', 18),
    moon: sv('<path d="M13.5 9.6A5.75 5.75 0 016.4 2.5 5.75 5.75 0 1013.5 9.6z"/>', 18),
    folder: sv('<path d="M1.75 4.25c0-.7.55-1.25 1.25-1.25h3l1.5 1.75h5.5c.7 0 1.25.55 1.25 1.25v6.25c0 .7-.55 1.25-1.25 1.25H3c-.7 0-1.25-.55-1.25-1.25z"/>'),
    doc: sv('<path d="M4 1.75h5.25L12.5 5v8c0 .7-.55 1.25-1.25 1.25H4c-.7 0-1.25-.55-1.25-1.25V3c0-.7.55-1.25 1.25-1.25z"/><path d="M9 1.75V5.25h3.5M5.5 8.5h5M5.5 11h3.5"/>'),
    compass: sv('<circle cx="8" cy="8" r="6.25"/><path d="M10.5 5.5L9 9 5.5 10.5 7 7z"/>', 14),
    app: sv('<rect x="2" y="2.75" width="12" height="10.5" rx="1.75"/><path d="M2 5.75h12"/>', 14),
    term: sv('<rect x="1.75" y="2.75" width="12.5" height="10.5" rx="1.75"/><path d="M4.5 6.5l2 1.75-2 1.75M8 10.5h3.5"/>', 14),
    org: sv('<path d="M2 6l6-3.5L14 6M3 6.5v5.5M6.3 6.5v5.5M9.7 6.5v5.5M13 6.5v5.5M1.75 13.75h12.5"/>', 14),
    bulb: sv('<path d="M6 12.25h4M6.5 14.25h3M8 1.75a4.25 4.25 0 00-2.5 7.7c.4.3.75.8.75 1.3v.25h3.5v-.25c0-.5.35-1 .75-1.3A4.25 4.25 0 008 1.75z"/>'),
    info: sv('<circle cx="8" cy="8" r="6.25"/><path d="M8 7.25v4M8 4.9v.1"/>'),
    branch: sv('<circle cx="4" cy="3.5" r="1.5"/><circle cx="4" cy="12.5" r="1.5"/><circle cx="12" cy="6" r="1.5"/><path d="M4 5v6M12 7.5c0 2.5-3 2.5-6.5 4"/>', 14),
    wrench: sv('<path d="M10.25 2a3.25 3.25 0 00-3 4.5L2.5 11.25a1.4 1.4 0 002 2l4.75-4.75A3.25 3.25 0 0014 5.25l-2 2-2-.5-.5-2 2-2a3.3 3.3 0 00-1.25-.75z"/>', 14),
    check: sv('<path d="M3.5 8.5l3 3 6-7"/>', 16, 1.75), checkS: sv('<path d="M3.5 8.5l3 3 6-7"/>', 10, 2.4), checkM: sv('<path d="M3.5 8.5l3 3 6-7"/>', 12, 2.2), checkL: sv('<path d="M3.5 8.5l3 3 6-7"/>', 24, 1.75),
    flag: sv('<path d="M3.5 14V2.5M3.5 3h8l-1.75 3 1.75 3h-8"/>', 12, 1.75),
    chev: sv('<path d="M6 3.5L10.5 8 6 12.5"/>'), down: sv('<path d="M3.5 6L8 10.5 12.5 6"/>', 14, 1.75),
    rail: sv('<rect x="2" y="2.75" width="12" height="10.5" rx="1.75"/><path d="M6 2.75v10.5"/>', 18),
    x: sv('<path d="M4 4l8 8M12 4l-8 8"/>', 18),
    play: sv('<rect x="1.75" y="2.75" width="12.5" height="9" rx="1.75"/><path d="M6.75 5.4v3.7l3.1-1.85z"/><path d="M5 14.25h6"/>'),
    home: sv('<path d="M2.5 7.5L8 2.75l5.5 4.75M4 6.5v6.75h8V6.5"/>'),
    left: sv('<path d="M10 3.5L5.5 8l4.5 4.5"/>'), right: sv('<path d="M6 3.5L10.5 8 6 12.5"/>'),
    pin: sv('<path d="M8 14.25s4.25-4 4.25-7.5a4.25 4.25 0 00-8.5 0c0 3.5 4.25 7.5 4.25 7.5z"/><circle cx="8" cy="6.75" r="1.5"/>', 14),
    quote: sv('<path d="M3 9.5c0-2.5 1.2-4 3-4.75M9 9.5c0-2.5 1.2-4 3-4.75M3 9.5h3v3H3zM9 9.5h3v3H9z"/>', 14)
  };

  /* ---------- the playbook as a model: learner-facing numbers count only what is part of this implementation ---------- */
  const SC = P.scenario || {}, ORGO = SC.organization || {}, ORG = ORGO.name || '';
  const POSS = ORG ? esc(ORG) + (/s$/i.test(ORG) ? '’' : '’s') : '';
  const EX = SC.example_label || (ORG ? ORG + ' example' : 'Worked example');
  const MT = (P.methodology && P.methodology.title) || '';
  const CAST = {}; (SC.cast || []).forEach(c => { if (c && c.id) CAST[c.id] = c; });
  const DL = P.deliverables || {};
  const PH = (P.phases || []).map(p => ({ ...p, na: p.applicable === false, list: [], nApp: 0 }));
  const INPH = PH.filter(p => !p.na), NAPH = PH.filter(p => p.na);
  INPH.forEach((p, i) => { p.ln = i + 1; });
  const TK = {}, ORDER = [];
  PH.forEach(p => (p.tasks || []).forEach(id => {
    const t = (P.tasks || {})[id]; if (!t || TK[id]) return;
    const x = { ...t, id, ph: p, app: t.applicable !== false && !p.na, steps: Array.isArray(t.steps) ? t.steps.filter(s => s && s.id) : [] };
    if (x.app) { x.k = ++p.nApp; x.num = p.ln + '.' + x.k; } else { x.steps = []; x.num = null; }
    TK[id] = x; ORDER.push(x); p.list.push(x);
  }));
  const isReq = t => t.app && t.kind !== 'optional', isOpt = t => t.app && t.kind === 'optional';
  const REQ = ORDER.filter(isReq), OPT = ORDER.filter(isOpt);
  /* guided practice: a step's link to a guide of the playbook's practice guide; shown only when that guide can be opened */
  const PX = window.PLAYBOOK_PRACTICE || null;
  const PXOK = !!(PX && PX.guides && (PX.package === 'folder' ? !!PX.src : typeof DecompressionStream === 'function' && !!$('pebpx')));
  const PG = PXOK ? PX.guides : {};
  const prOf = st => st && st.practice && PG[st.practice.guide] && PG[st.practice.guide].chapters && PG[st.practice.guide].chapters.length ? st.practice : null;
  const pracOf = t => t.steps.map((st, i) => prOf(st) ? { i, st, p: st.practice, g: PG[st.practice.guide] } : null).filter(Boolean);
  const naWhy = t => plain(t.condition || (t.ph.na ? t.ph.condition : '') || '').replace(/^when\s+/i, '');
  const initials = n => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·';
  const tname = t => t.num ? 'Task ' + t.num : 'Not in this implementation';
  const kindTag = t => !t.app ? '<span class="tag na">Not in this implementation</span>' : t.kind === 'optional' ? '<span class="tag opt">Optional</span>' : t.kind === 'conditional' ? '<span class="tag cond">Applies here</span>' : '';
  const nextReq = t => ORDER.slice(ORDER.indexOf(t) + 1).find(isReq) || null;
  const optBefore = (t, nr) => ORDER.slice(ORDER.indexOf(t) + 1, nr ? ORDER.indexOf(nr) : undefined).filter(x => isOpt(x) && !done(x));

  /* a deliverable's elements, each with the index of the step that adds it (the step id; a number counts from 1) */
  function stepIx(t, ref) {
    const n = t.steps.length; if (!n) return 0;
    if (typeof ref === 'number' && isFinite(ref)) return Math.max(0, Math.min(n - 1, Math.round(ref) - 1));
    if (typeof ref === 'string') { const i = t.steps.findIndex(s => s.id === ref); if (i >= 0) return i; const m = /(?:^|[.\-_ ])s?(\d+)$/.exec(ref); if (m) return Math.max(0, Math.min(n - 1, +m[1] - 1)); }
    return 0;
  }
  const elsOf = b => b.type === 'fields' ? (b.items || []) : b.type === 'table' ? (b.rows || []) : b.type === 'list' ? (b.items || []) : b.type === 'text' ? [b] : [];
  const delsOf = t => (t.deliverables || []).map(id => DL[id] && { ...DL[id], id }).filter(Boolean);
  const consumers = id => ORDER.filter(t => t.app && (t.inputs || []).some(i => i.deliverable === id));
  // the steps that add to a block, exactly: "step 2", "steps 2 and 3", "steps 1, 3 and 4", a run of 3+ as "steps 1–6"
  const stepsText = ix => { const u = [...new Set(ix)].sort((a, b) => a - b).map(i => i + 1); if (u.length === 1) return 'step ' + u[0];
    if (u.length > 2 && u[u.length - 1] - u[0] === u.length - 1) return 'steps ' + u[0] + '–' + u[u.length - 1];
    return 'steps ' + u.slice(0, -1).join(', ') + ' and ' + u[u.length - 1]; };
  // what later steps add to a block, by step: "+ 2 more rows in step 2" or "+ 2 more values: 1 in step 2, 1 in step 3"
  const laterText = (b, later) => { const by = {}; for (const x of later) by[x.i] = (by[x.i] || 0) + 1; const ks = Object.keys(by).map(Number).sort((a, c) => a - c);
    return '+ ' + later.length + ' more ' + unit(b, later.length) + (ks.length === 1 ? ' in step ' + (ks[0] + 1) : ': ' + ks.map(k => by[k] + ' in step ' + (k + 1)).join(', ')); };
  const unit = (b, n) => b.type === 'table' ? (n === 1 ? 'row' : 'rows') : b.type === 'fields' ? (n === 1 ? 'value' : 'values') : b.type === 'list' ? (n === 1 ? 'item' : 'items') : 'text';

  /* ---------- learner state (PLAYBOOK-8, contract section 4) ---------- */
  const KEY = 'peb-playbook:' + (P.id || 'playbook');
  let store = null; try { store = window.localStorage; store.getItem(KEY); } catch (e) { store = null; }
  const fresh = () => ({ v: 1, complete: {}, practice: {}, at: null });
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  function loadState() {
    let o = null; try { const raw = store && store.getItem(KEY); o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    const st = fresh(); if (!o || typeof o !== 'object' || Array.isArray(o)) return st;
    if (o.complete && typeof o.complete === 'object') for (const [id, d] of Object.entries(o.complete)) if (TK[id] && typeof d === 'string' && DAY.test(d)) st.complete[id] = d;
    // practice: per guide of the practice guide, apart from completion (unknown guides and malformed values are dropped)
    if (o.practice && typeof o.practice === 'object') for (const [g, r] of Object.entries(o.practice)) {
      if (!PG[g] || !r || typeof r !== 'object') continue;
      const x = { seen: Array.isArray(r.seen) ? r.seen.filter(n => Number.isInteger(n) && n >= 0) : [] };
      if (typeof r.at === 'string' && r.at) { x.at = r.at; x.num = Number.isInteger(r.num) ? r.num : 0; x.total = Number.isInteger(r.total) ? r.total : 0; }
      for (const k of ['done', 'last']) if (typeof r[k] === 'string' && DAY.test(r[k])) x[k] = r[k];
      st.practice[g] = x;
    }
    if (o.at && typeof o.at === 'object' && TK[o.at.task]) st.at = { task: o.at.task, step: typeof o.at.step === 'string' ? o.at.step : null };
    return st;
  }
  let ST = loadState();
  const save = () => { try { if (store) store.setItem(KEY, JSON.stringify(ST)); } catch (e) { /* storage full or blocked: keep working in memory */ } };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmt = d => { const m = DAY.exec(d || '') && d.split('-').map(Number); if (!m) return ''; return new Date(m[0], m[1] - 1, m[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const done = t => !!t && t.app && !!ST.complete[t.id];
  const nReq = () => REQ.filter(done).length, nOpt = () => OPT.filter(done).length;
  const allDone = () => REQ.length > 0 && nReq() === REQ.length;
  const progText = () => `<b>${nReq()} of ${REQ.length}</b> required tasks complete${OPT.length ? `<span class="op"> · ${nOpt()} of ${OPT.length} optional</span>` : ''}`;

  /* ---------- view and address ---------- */
  let V = { kind: 'welcome' }, openPh = new Set(), railPref = null, MODE = 'light', confirmReset = false, dlgFrom = null, popFor = null, tabFor = {};
  const hashOf = v => v.kind !== 'task' ? '#welcome' : !TK[v.id].app || !v.s ? '#task=' + encodeURIComponent(v.id)
    : v.s >= TK[v.id].steps.length ? '#step=' + encodeURIComponent(v.id + '.wrap') : '#step=' + encodeURIComponent(TK[v.id].steps[v.s].id);
  function parse(h) {
    let q; try { q = new URLSearchParams(String(h || '').replace(/^#/, '')); } catch (e) { return { kind: 'welcome' }; }
    if (q.has('step')) {
      const sid = q.get('step');
      for (const t of ORDER) { if (!t.app) continue; const i = t.steps.findIndex(s => s.id === sid); if (i >= 0) return { kind: 'task', id: t.id, s: i }; if (sid === t.id + '.wrap') return { kind: 'task', id: t.id, s: t.steps.length }; }
      return { kind: 'welcome' };
    }
    if (q.has('task') && TK[q.get('task')]) return { kind: 'task', id: q.get('task'), s: 0 };
    return { kind: 'welcome' };
  }
  const atOf = v => { const t = TK[v.id]; return { task: t.id, step: v.s >= t.steps.length ? t.id + '.wrap' : t.steps[v.s].id }; };
  function fromAt(at) { const t = at && TK[at.task]; if (!t || !t.app) return null; const s = at.step === t.id + '.wrap' ? t.steps.length : Math.max(0, t.steps.findIndex(x => x.id === at.step)); return { kind: 'task', id: t.id, s }; }
  const resumeView = () => fromAt(ST.at);
  const firstOpen = list => list.find(t => isReq(t) && !done(t)) || list.find(t => t.app && !done(t)) || list.find(t => t.app) || list[0];

  /* ---------- settle signal ---------- */
  const RT = window.PlaybookRuntime = { settled: false };
  let gen = 0;
  function settleSoon() {
    RT.settled = false; const g = ++gen;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const a = document.getAnimations().filter(x => { const e = x.effect && x.effect.getComputedTiming(); return e && isFinite(e.endTime) && x.playState !== 'finished'; });
      Promise.all(a.map(x => x.finished.catch(() => {}))).then(() => { if (g === gen) RT.settled = !(PM && PM.open && !PM.ready && !PM.failed); });
    }));
  }

  /* ---------- shared bits ---------- */
  const ringSvg = (dn, n, na) => na ? `<svg class="ring" viewBox="0 0 20 20" aria-hidden="true"><circle class="na" cx="10" cy="10" r="8" fill="none" stroke-width="1.5" stroke-dasharray="2.5 3"/></svg>`
    : n && dn === n ? `<svg class="ring" viewBox="0 0 20 20" aria-hidden="true"><circle class="fl" cx="10" cy="10" r="9"/><path class="ck" d="M6.2 10.4l2.5 2.4 5-5.6" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    : `<svg class="ring" viewBox="0 0 20 20" aria-hidden="true"><circle class="tr" cx="10" cy="10" r="8" fill="none" stroke-width="2.5"/><circle class="ar" cx="10" cy="10" r="8" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="50.27" stroke-dashoffset="${n ? 50.27 * (1 - dn / n) : 50.27}" transform="rotate(-90 10 10)"${dn ? '' : ' style="display:none"'}/></svg>`;
  const phaseCount = p => { const r = p.list.filter(isReq), o = p.list.filter(isOpt); return { r, o, dr: r.filter(done).length, dop: o.filter(done).length }; };
  const isRail = () => railPref === null ? innerWidth < 1100 : railPref;
  const exStamp = () => `<span class="stamp" data-stamp><span class="ex">${I.org}${esc(EX)}</span></span>`;

  /* ---------- top bar ---------- */
  function renderTop() {
    const N = REQ.length;
    $('ovp').innerHTML = `<span>${progText()}</span><span class="bar" aria-hidden="true"><i style="width:${N ? nReq() / N * 100 : 0}%"></i></span>`;
  }
  function renderBrand() {
    const logo = BR && BR.logo ? `<span class="logo${BR.ground && BR.ground !== 'none' ? ' ground' : ''}"><img src="${esc(BR.logo)}" alt="${esc(BR.title || '')}"></span><span class="sep"></span>` : '';
    $('brand').innerHTML = `${logo}<span class="tt"><b>${esc(P.title || 'Implementation Playbook')}</b><span>${esc(MT && MT !== P.title ? 'Implementation Playbook · ' + MT : 'Implementation Playbook')}</span></span>`;
    $('brand').setAttribute('aria-label', (P.title || 'Implementation Playbook') + ', back to the overview');
    if (BR && /^#[0-9a-f]{6}$/i.test(BR.accent || '')) root.style.setProperty('--brand', BR.accent);
    $('cfb').innerHTML = `${I.folder}<span class="lab">Case file</span>`;
  }

  /* ---------- plan sidebar: labelled; a rail below 1100px or by choice ---------- */
  function taskBtn(t, curT) {
    const cls = 'tk' + (done(t) ? ' done' : '') + (curT === t ? ' cur' : '') + (isOpt(t) ? ' opt' : '') + (t.app ? '' : ' na');
    const sub = t.app ? tname(t) + (isOpt(t) ? ' <span class="tag opt">Optional</span>' : '') + (done(t) ? ' · complete' : '') : t.ph.na ? (naWhy(t) ? 'Applies when ' + esc(naWhy(t)) : 'Not counted') : 'Not part of this implementation' + (naWhy(t) ? ': applies when ' + esc(naWhy(t)) : '');   // inside the out-of-scope group the group says it
    return `<button class="${cls}" data-go="${esc(t.id)}"${curT === t ? ' aria-current="page"' : ''}><span class="nd">${done(t) ? I.checkS : ''}</span><span class="tt2">${esc(t.title)}</span><span class="tid">${sub}</span></button>`;
  }
  function renderSide() {
    const side = $('side'), rail = isRail(), curT = V.kind === 'task' ? TK[V.id] : null;
    document.body.classList.toggle('rail', rail); side.classList.toggle('rail', rail);
    const isOpen = p => (curT && curT.ph === p) || openPh.has(p.id);
    if (rail) {
      side.innerHTML = `<button class="ib" id="railbtn" aria-label="Show the implementation plan" data-tip="Show the plan">${I.rail}</button>
        <button class="rk" data-go="welcome" aria-label="Overview" data-tip="Overview">${I.home}</button>
        ${INPH.map(p => { const c = phaseCount(p), ok = c.r.length && c.dr === c.r.length;
          return `<div class="rl" role="group" aria-label="Phase ${p.ln}: ${esc(p.title)}"><button class="rph${ok ? ' ok' : ''}" data-ph="${esc(p.id)}" aria-expanded="${isOpen(p)}" data-tip="Phase ${p.ln} · ${esc(p.title)} · ${c.dr} of ${c.r.length} complete">${ringSvg(c.dr, c.r.length, false)}<span class="pnn">${p.ln}</span></button>
            ${isOpen(p) ? p.list.filter(t => t.app).map(t => `<button class="rk${done(t) ? ' done' : ''}${curT === t ? ' cur' : ''}${isOpt(t) ? ' opt' : ''}" data-go="${esc(t.id)}"${curT === t ? ' aria-current="page"' : ''} data-tip="${tname(t)} · ${esc(t.title)}${isOpt(t) ? ' (optional)' : ''}" aria-label="${tname(t)}: ${esc(t.title)}${done(t) ? ', complete' : ''}"><span class="si">${done(t) ? I.checkM : t.num}</span></button>`).join('') : ''}</div>`; }).join('')}`;
    } else {
      side.innerHTML = `<div class="sdh"><h2>Implementation plan</h2><button class="ib" id="railbtn" aria-label="Collapse the implementation plan" data-tip="Collapse">${I.rail}</button></div>
        <button class="home${V.kind === 'welcome' ? ' cur' : ''}" data-go="welcome">${I.home} Overview</button>
        ${INPH.map(p => { const c = phaseCount(p), open = isOpen(p), ok = c.r.length && c.dr === c.r.length;
          const sub = `Phase ${p.ln} · ${c.dr} of ${c.r.length} complete${c.o.length ? ' · ' + c.o.length + ' optional' : ''}`;
          return `<section class="ph${curT && curT.ph === p ? ' cur' : ''}${ok ? ' ok' : ''}">
            <button class="phh" data-ph="${esc(p.id)}" aria-expanded="${open}"><span><span class="pn">${esc(p.title)}</span><span class="pc">${sub}</span></span>${ringSvg(c.dr, c.r.length, false)}</button>
            ${open ? `<div class="tl">${p.list.map(t => taskBtn(t, curT)).join('')}</div>` : ''}</section>`; }).join('')}
        ${NAPH.length ? `<section class="ph naph${openPh.has('__na') || (curT && curT.ph.na) ? ' open' : ''}"><button class="phh" data-ph="__na" aria-expanded="${openPh.has('__na') || !!(curT && curT.ph.na)}"><span><span class="pn">Not part of this implementation</span><span class="pc">${NAPH.map(p => esc(p.title)).join(', ')}</span></span>${ringSvg(0, 0, true)}</button>
          ${openPh.has('__na') || (curT && curT.ph.na) ? `<div class="tl">${NAPH.flatMap(p => p.list).map(t => taskBtn(t, curT)).join('')}</div>` : ''}</section>` : ''}`;
    }
    const c = side.querySelector('.tk.cur, .rk.cur');
    if (c) { const r = c.getBoundingClientRect(), s = side.getBoundingClientRect(); if (r.top < s.top + 8 || r.bottom > s.bottom - 8) side.scrollTop += r.top - s.top - s.height / 3; }
  }

  /* ---------- welcome ---------- */
  function renderWelcome() {
    const res = resumeView(), complete = allDone(), started = nReq() + nOpt() > 0 || !!res;
    const first = firstOpen(ORDER);
    const m = P.methodology || {};
    const cols = INPH.length <= 4 ? Math.max(INPH.length, 1) : Math.ceil(INPH.length / 2);
    const cta = complete ? `<button class="btn primary lg" data-casefile>Review your case file ${I.right}</button><span class="alt">or <button class="lnk" data-go="${esc(REQ[0] && REQ[0].id)}">revisit the first task</button></span>`
      : res && started ? `<button class="btn primary lg" data-resume>Continue with Task ${TK[res.id].num} ${I.right}</button><span class="alt">or <button class="lnk" data-go="${esc(first && first.id)}">go to the first open task</button></span>`
      : `<button class="btn primary lg" data-go="${esc(first && first.id)}">Start the implementation ${I.right}</button>`;
    const cast = (SC.cast || []).slice(0, 4);
    $('stage').innerHTML = `<div class="welcome" id="welcome"><div class="wi">
      <div class="wtop"><div>
        <div class="eyebrow">Implementation Playbook${MT && MT !== P.title ? ' · ' + esc(MT) : ''}${ORG ? ' · ' + esc(ORG) : ''}</div>
        <h1 id="vh">${esc(P.title || '')}</h1>
        ${has(P.subtitle) ? `<p class="intro">${inl(P.subtitle)}</p>` : ''}
        <p class="how">${I.info}<span>Follow the tasks in order or open any task directly. Each step says what to do, why, and how to check it, beside ${POSS || 'the'} worked example growing step by step. When a task is done, or already in place, mark it complete.${ANYPR ? ' Where a step offers guided practice, you can rehearse it first in a simulation.' : ''}</span></p>
        <div class="wgo">${cta}</div>
      </div>
      <article class="case" aria-label="The case"><div class="ch">${I.folder} ${esc(ORG)}${ORGO.kind ? ` <small>${esc(ORGO.kind)}</small>` : ''}</div>
        ${has(SC.problem) ? `<p class="lead">${inl(SC.problem)}</p>` : ''}
        ${has(ORGO.summary) ? `<p>${inl(ORGO.summary)}</p>` : ''}
        ${has(SC.goal) ? `<p class="goal"><b>Goal</b>${inl(SC.goal)}</p>` : ''}
        ${cast.length ? `<div class="cast">${cast.map(c => `<div><span class="av" aria-hidden="true">${esc(initials(c.name))}</span><span><b>${esc(c.name)}</b><span>${esc(c.role || '')}</span></span></div>`).join('')}</div>` : ''}
      </article></div>
      <section class="wj" aria-label="Your journey"><h2>Your journey</h2><p class="wjs">${INPH.length} ${INPH.length === 1 ? 'phase' : 'phases'} · ${REQ.length} required ${REQ.length === 1 ? 'task' : 'tasks'}${OPT.length ? ' · ' + OPT.length + ' optional' : ''}${complete ? ' · all required tasks complete' : nReq() ? ' · ' + nReq() + ' of ' + REQ.length + ' required complete' : ''}</p>
        <ol class="wmap" style="--cols:${cols}">${INPH.map(p => { const c = phaseCount(p), ok = c.r.length > 0 && c.dr === c.r.length, on = !ok && (c.dr + c.dop > 0 || (res && TK[res.id].ph === p));
          const go = firstOpen(p.list);
          const state = ok ? `${I.checkM}<span>Completed${c.o.length ? ` · ${c.dop} of ${c.o.length} optional` : ''}</span>` : on ? `<i class="pr" style="--p:${c.r.length ? c.dr / c.r.length * 100 : 0}%"></i><span>In progress, ${c.dr} of ${c.r.length}</span>` : `<span>Not started</span>`;
          return `<li class="wph${ok ? ' ok' : on ? ' on' : ''}"><button${go ? ` data-go="${esc(go.id)}"` : ''} aria-label="Phase ${p.ln}, ${esc(p.title)}: ${ok ? 'completed' : c.dr + ' of ' + c.r.length + ' tasks complete'}. Open">
            <span class="wn">${ok ? I.checkM : p.ln}</span><span class="wct">${c.r.length} ${c.r.length === 1 ? 'task' : 'tasks'}${c.o.length ? ' · ' + c.o.length + ' optional' : ''}</span>
            <b>${esc(p.title)}</b><span class="wdsc">${inl(p.purpose || '')}</span><span class="wst">${state}</span></button></li>`; }).join('')}</ol>
        ${NAPH.length ? `<p class="naph-row"><b>Not part of this implementation:</b> ${NAPH.map(p => `<button class="lnk2" data-go="${esc(p.list[0] ? p.list[0].id : '')}">${esc(p.title)}</button>${p.condition ? ` <span>(applies when ${esc(plain(p.condition).replace(/^when\s+/i, ''))})</span>` : ''}`).join('; ')}</p>` : ''}</section>
      <p class="fict"><span>The worked examples are ${POSS || 'the scenario’s'}, labelled “${esc(EX)}”. Marking a task complete is your own confirmation; nothing here acts on a product.</span>${m.status && m.status !== 'approved' ? `<span>Based on ${esc(m.status)} methodology ${esc(m.id || '')} ${esc(m.version || '')}</span>` : ''}</p>
    </div></div>`;
  }

  /* ---------- not applicable ---------- */
  function renderNA(t) {
    const why = naWhy(t), next = ORDER.slice(ORDER.indexOf(t) + 1).find(isReq) || REQ.find(x => !done(x));
    $('stage').innerHTML = `<div class="napage" id="napage"><div class="nb">
      <div class="k"><span>${esc(t.ph.na ? t.ph.title : 'Phase ' + t.ph.ln + ' · ' + t.ph.title)}</span></div>
      <h1 id="vh">${esc(t.title)}</h1>
      ${has(t.objective) ? `<p class="obj">${inl(t.objective)}</p>` : ''}
      <div class="cnd"><b>Not part of this implementation</b>${why ? 'It applies when ' + esc(why) + '. The plan for this implementation decided that it does not, so it is not counted and you can skip it.' : 'The plan for this implementation leaves it out, so it is not counted and you can skip it.'}</div>
      ${has(t.when) ? `<div class="cnd"><b>When it is needed</b>${inl(t.when)}</div>` : ''}
      <div class="go">${next ? `<button class="btn primary" data-go="${esc(next.id)}"><span class="pre">Next required task</span> <span class="lbx">${esc(next.title)}</span> ${I.right}</button>` : ''}<button class="btn line" data-go="welcome">Overview</button></div>
    </div></div>`;
  }

  /* ---------- task view ---------- */
  function inputsOf(t) {
    const out = [];
    for (const inp of t.inputs || []) {
      const d = DL[inp.deliverable]; if (!d) continue;
      const pr = TK[d.task]; if (pr && !pr.app) continue;   // its producer is not part of this implementation
      out.push({ d: { ...d, id: inp.deliverable }, pr, ifa: !!inp.if_available, you: done(pr) });
    }
    return out;
  }
  function chipsHtml(t) {
    const ins = inputsOf(t), ext = (t.external || []).filter(has);
    if (!ins.length && !ext.length) return '<span class="none">Nothing to bring: this task starts here.</span>';
    return ins.map(x => `<button class="chip" data-dlg="${esc(x.d.id)}" aria-haspopup="dialog" data-tip="${x.pr ? 'From Task ' + x.pr.num + ' · ' : ''}${x.you ? 'you marked it complete' : 'the worked example'}${x.ifa ? ' · used if available' : ''}"><span class="gl ${x.you ? 'you' : 'ex'}">${x.you ? I.checkS : ''}</span><b>${esc(x.d.title)}</b><span class="sub" data-inp="${x.you ? 'you' : 'ex'}">${x.you ? 'Completed by you' : esc(EX)}${x.ifa ? ' · if available' : ''}</span></button>`).join('')
      + ext.map((e, k) => `<button class="chip" data-ext="${k}" aria-haspopup="dialog" aria-expanded="false" data-tip="From outside this playbook"><span class="gl ext"></span><span class="cx">${esc(plain(e))}</span></button>`).join('')
      + '<button class="chip more" data-more hidden aria-haspopup="dialog" aria-expanded="false"></button>';
  }
  function fitChips() {
    const b = document.querySelector('.bring'); if (!b) return;
    const chips = [...b.querySelectorAll('.chip:not(.more)')], more = b.querySelector('.chip.more'); if (!more) return;
    chips.forEach(c => { c.hidden = false; }); more.hidden = true;
    if (b.scrollWidth <= b.clientWidth + 1) return;
    more.hidden = false; let hid = 0;
    for (let k = chips.length - 1; k >= 0 && b.scrollWidth > b.clientWidth + 1; k--) { chips[k].hidden = true; hid++; more.textContent = '+' + hid + ' more'; }
  }
  // the step track: every step keeps its number; names show in full where they fit, the current one always
  function fitTrack() {
    const q = $('sqt'); if (!q) return;
    const items = [...q.querySelectorAll('.sqi')], cur = items.findIndex(x => x.classList.contains('now'));
    items.forEach(x => x.classList.remove('nl')); q.classList.add('measure');   // measured at full width: nothing may shrink
    const order = items.map((x, i) => i).filter(i => i !== cur && !items[i].classList.contains('wr')).sort((a, b) => Math.abs(b - cur) - Math.abs(a - cur));
    for (const i of order) { if (q.scrollWidth <= q.clientWidth + 1) break; items[i].classList.add('nl'); }
    if (q.scrollWidth > q.clientWidth + 1) { const w = items.find(x => x.classList.contains('wr')); if (w && !w.classList.contains('now')) w.classList.add('nl'); }
    q.classList.remove('measure');
  }
  const whenLine = t => `<p class="whenx${t.kind === 'conditional' ? ' cond' : ''}">${t.kind === 'optional' ? '<span class="tag opt">Optional</span>' : '<span class="tag cond">Applies here</span>'}<span>${inl(t.when)}</span></p>`;
  const SECS = { why: 'Why it matters', actions: 'How', alternatives: 'Decide', verify: 'Check it worked', troubleshoot: 'If something goes wrong', tip: 'Tip' };
  function addsLinks(t, s, dels) {
    const out = [];
    dels.forEach(d => (d.blocks || []).forEach((b, bi) => { const n = elsOf(b).filter(e => stepIx(t, e.step) === s).length; if (n) out.push(`<button class="addl" data-jump="${esc(d.id)}|${bi}">${esc(plain(b.title || d.title))} <span>${b.type === 'text' ? 'text' : n + ' ' + unit(b, n)}</span> ${I.right}</button>`); }));
    return out.length ? `<div class="adds"><span class="ah">This step adds to the deliverable</span>${out.join('')}</div>` : '';
  }
  function stepBody(t, s, dels) {
    const st = t.steps[s], kind = ['guidance', 'product', 'technical'].includes(st.kind) ? st.kind : 'guidance';
    const kl = { guidance: [I.compass, 'Guidance'], product: [I.app, 'In the product'], technical: [I.term, 'Technical'] }[kind];
    return `${s === 0 && t.kind !== 'mandatory' && has(t.when) ? whenLine(t) : ''}
      <div class="skind k-${kind}"><span class="ki">${kl[0]}${kl[1]}</span>${st.optional ? '<span class="tag opt">Optional step</span>' : ''}</div>
      <h2 id="vh" tabindex="-1">${esc(st.title)}</h2>
      <div class="ins">${paras(st.instruction)}</div>
      ${addsLinks(t, s, dels)}
      ${practiceCard(t, s)}
      ${has(st.why) ? `<aside class="why" data-sec="${SECS.why}"><div class="al">${I.bulb}${SECS.why}</div>${paras(st.why)}</aside>` : ''}
      ${has(st.actions) ? `<section class="blk" data-sec="${SECS.actions}"><h3 class="bh">${SECS.actions}</h3><ol class="acts">${st.actions.map((a, k) => `<li><span class="an">${k + 1}</span><div>${inl(a)}</div></li>`).join('')}</ol></section>` : ''}
      ${has(st.alternatives) ? `<section class="blk" data-sec="${SECS.alternatives}"><h3 class="bh">${I.branch}${SECS.alternatives}</h3><div class="alts">${st.alternatives.map(a => `<div class="alt"><b>${inl(a.title)}</b><p>${inl(a.text)}</p></div>`).join('')}</div></section>` : ''}
      ${has(st.verify) ? `<div class="ver" data-sec="${SECS.verify}"><span class="vi">${I.checkM}</span><div><div class="vt">${SECS.verify}</div>${paras(st.verify)}</div></div>` : ''}
      ${has(st.troubleshoot) ? `<details class="trb" data-sec="${SECS.troubleshoot}"><summary><span>${I.wrench}${SECS.troubleshoot} <small>(${st.troubleshoot.length})</small></span>${I.chev}</summary><dl>${st.troubleshoot.map(x => `<div class="tp"><dt>${inl(x.problem)}</dt><dd>${inl(x.fix)}</dd></div>`).join('')}</dl></details>` : ''}
      ${has(st.tip) ? `<div class="tipx" data-sec="${SECS.tip}">${I.bulb}<p>${inl(st.tip)}</p></div>` : ''}`;
  }
  function wrapBody(t) {
    const dn = done(t), nr = nextReq(t), opts = optBefore(t, nr);
    return `<div class="wh"><span class="seal${dn ? ' on' : ''}" aria-hidden="true">${I.check}</span><h2 id="vh" tabindex="-1">${dn ? `Task ${t.num} is complete.` : 'Review the deliverable, then mark this task complete.'}</h2></div>
      <p class="ins">${dn ? `You marked it complete on ${esc(fmt(ST.complete[t.id]))}. You can undo it at any time.` : `Mark it complete when the conditions below hold, whether you did the work now or it was already in place.${isOpt(t) ? ' This task is optional: it never blocks the required journey.' : ''}`}</p>
      ${has(t.done) ? `<section class="blk" data-sec="Done when"><h3 class="bh">Done when</h3><ul class="donel">${t.done.map(d => `<li>${I.check}<span>${inl(d)}</span></li>`).join('')}</ul></section>` : ''}
      <button class="mark" id="wmark" data-complete="${esc(t.id)}" aria-pressed="${dn}"><span class="bx">${dn ? I.checkM : ''}</span><span>${dn ? `Completed by you · ${esc(fmt(ST.complete[t.id]))}<small>Select to undo</small>` : 'Mark this task complete'}</span></button>
      ${practiceWrap(t)}
      ${dn && allDone() ? `<div class="jdone"><b>Every required task is complete.</b><p>Your implementation journey is done.${OPT.length - nOpt() ? ` ${OPT.length - nOpt()} optional ${OPT.length - nOpt() === 1 ? 'task remains' : 'tasks remain'} available when you need ${OPT.length - nOpt() === 1 ? 'it' : 'them'}.` : ''}</p><button class="lnk" data-casefile>Open the case file</button></div>` : ''}
      <section class="nextb" data-sec="Next up"><h3 class="bh">Next up</h3>
        ${nr ? `<button class="nx req" data-go="${esc(nr.id)}"><small>Next required task · Task ${nr.num}</small><b>${esc(nr.title)}</b>${I.right}</button>` : `<p class="ins" style="margin-top:0">This is the last required task of the journey.</p>`}
        ${opts.slice(0, 2).map(o => `<button class="nx opt" data-go="${esc(o.id)}"><small><span class="tag opt">Optional</span> Task ${o.num}</small><b>${esc(o.title)}</b>${has(o.when) ? `<span class="wn2">When you need it: ${esc(firstSentence(o.when))}</span>` : ''}</button>`).join('')}
      </section>`;
  }
  /* a deliverable at step k (final: the whole deliverable, nothing highlighted). Later parts show as quiet placeholders. */
  function blocksHtml(t, d, k, final) {
    const out = [];
    (d.blocks || []).forEach((b, bi) => {
      const all = elsOf(b).map(e => ({ e, i: stepIx(t, e.step) })); if (!all.length) return;
      const lo = Math.min(...all.map(x => x.i)), hi = Math.max(...all.map(x => x.i));
      const vis = final ? all : all.filter(x => x.i <= k), later = final ? [] : all.filter(x => x.i > k);
      const add = x => !final && x.i === k ? ' add' : '';
      const title = esc(plain(b.title || ''));
      const st = stepsText(all.map(x => x.i)), origin = t.steps.length ? `<span class="orig">${st[0].toUpperCase() + st.slice(1)}</span>` : '';
      const isNew = !final && vis.some(x => x.i === k);
      const id = 'b-' + esc(d.id) + '-' + bi;
      if (!vis.length) { out.push(`<section class="sec phd" id="${id}"><div class="phl">Added in ${st} · <b>${title}</b></div></section>`); return; }
      let body = '';
      if (b.type === 'fields') body = `<dl class="kv">${vis.map(x => `<div class="kvr el${add(x)}" data-el><dt>${inl(x.e.label)}</dt><dd>${inl(x.e.value)}</dd></div>`).join('')}</dl>`;
      else if (b.type === 'table') body = `<div class="dtw"><table>${has(b.columns) ? `<thead><tr>${b.columns.map(c => `<th scope="col">${inl(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${vis.map(x => `<tr class="el${add(x)}" data-el>${(x.e.cells || []).map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      else if (b.type === 'list') body = `<ul class="pl">${vis.map(x => `<li class="li el${add(x)}" data-el><span>${inl(x.e.text)}</span></li>`).join('')}</ul>`;
      else body = `<div class="txt el${add(vis[0])}" data-el>${paras(b.text)}</div>`;
      const lat = later.length ? `<div class="phm">${esc(laterText(b, later))}</div>` : '';
      out.push(`<section class="sec${isNew ? ' new' : ''}" id="${id}"><div class="bt"><h4>${title}</h4>${isNew ? '<span class="nw">New</span>' : ''}${origin}</div>${body}${lat}</section>`);
    });
    return out.join('') || '<p class="sempty">This deliverable has no content yet.</p>';
  }
  function renderTask(t, s, dir, keepScroll) {
    const n = t.steps.length, wrap = s >= n, dn = done(t), dels = delsOf(t), p = t.ph, nr = nextReq(t);
    const sc = t.scene && has(t.scene.text) ? t.scene : null, who = sc ? CAST[sc.person] || { name: '', role: '' } : null;
    const longQ = sc && plain(sc.text).length > 170;
    const whoHtml = sc ? `<div class="who"><span class="av" aria-hidden="true">${esc(initials(who.name))}</span><div class="wb"><div class="nm">${esc(who.name)}<span class="rl2">${esc(who.role || '')}</span></div>
        ${longQ ? `<button class="storyb" data-story aria-expanded="false" aria-controls="storypop">${I.quote}Read ${esc(who.name.split(' ')[0] || 'the')}’s view of this task ${I.chev}</button>` : `<p class="say">“${inl(sc.text)}”</p>`}</div></div>` : '';
    let di = 0;
    if (dels.length > 1) { const want = tabFor[t.id], k = dels.findIndex(d => d.id === want); di = want && k >= 0 ? k : Math.max(0, dels.findIndex(d => !wrap && (d.blocks || []).some(b => elsOf(b).some(e => stepIx(t, e.step) === s)))); }
    const D = dels[di], used = D ? consumers(D.id) : [];
    const addsTo = d => !wrap && (d.blocks || []).some(b => elsOf(b).some(e => stepIx(t, e.step) === s));
    const nAdd = D && !wrap ? (D.blocks || []).reduce((a, b) => a + elsOf(b).filter(e => stepIx(t, e.step) === s).length, 0) : 0;
    const stg = wrap ? 'The whole deliverable' : `After step ${s + 1} of ${n}${nAdd ? ` · ${nAdd} new` : ''}`;
    const ins = inputsOf(t);
    const crumb = `<span>Phase ${p.ln} of ${INPH.length}</span><span class="dv"></span><span class="ph-k">${esc(p.title)}</span><span class="dv"></span><span>Task ${t.k} of ${p.nApp}</span>${kindTag(t)}`;
    const tm = `<button class="tmark" id="tmark" data-complete="${esc(t.id)}" aria-pressed="${dn}" aria-label="${dn ? `Task ${t.num} completed by you on ${esc(fmt(ST.complete[t.id]))}. Select to undo` : `Mark task ${t.num} complete`}"><span class="bx">${dn ? I.checkS : ''}</span>${dn ? `<span class="tml">Completed by you · ${esc(fmt(ST.complete[t.id]))}</span><span class="undo">Undo</span>` : '<span class="tml">Mark this task complete</span>'}</button>`;
    const right = wrap
      ? (nr ? `<button class="btn ${dn ? 'primary' : 'line'}" data-go="${esc(nr.id)}"><span class="lbx">Next required task</span> ${I.right}</button>` : `<button class="btn ${dn ? 'primary' : 'line'}" data-casefile>Open the case file ${I.right}</button>`)
      : `<button class="btn primary" data-step="${s + 1}"><span class="lbx">${s < n - 1 ? 'Next step' : 'Wrap up'}</span> ${I.right}</button>`;
    const upNext = (wrap || s === n - 1) && nr ? `<span class="nu" title="${esc(nr.title)}">Next up: Task ${nr.num} · ${esc(nr.title)}</span>` : '';
    const prevScroll = keepScroll ? ($('scroller') || {}).scrollTop || 0 : null, wasStuck = !!document.querySelector('#head.stuck');
    $('stage').innerHTML = `<div class="task" id="task" data-id="${esc(t.id)}">
      <div class="scroller" id="scroller" tabindex="-1">
      <header class="head" id="head">
        <div class="band${whoHtml ? '' : ' nowho'}" id="band">
          <div class="bmain"><div class="bk" id="crumb">${crumb}</div>
            <h1 id="th">${esc(t.title)}</h1>${has(t.objective) ? `<p class="obj">${inl(t.objective)}</p>` : ''}${has(t.where) ? `<p class="where">${/product/i.test(t.where) ? I.app : I.pin}<span>${esc(plain(t.where))}</span></p>` : ''}${practiceLine(t)}</div>
          ${whoHtml}
        </div>
        <div class="strip" id="strip">
          <div class="sleft"><div class="bring" aria-label="Bring with you"><span class="bl">Bring with you</span>${chipsHtml(t)}</div>
            <div class="ident" aria-hidden="true"><span class="ph-k">${esc(p.title)}</span><span class="dv"></span><span>Task ${t.num}</span><b>${esc(t.title)}</b></div></div>
          ${tm}
        </div>
        <nav class="seq" id="seq" aria-label="Steps of Task ${t.num}"><ol class="sqt" id="sqt">${t.steps.map((x, k) => `<li><button class="sqi${k === s ? ' now' : k < s ? ' cov' : ''}${x.optional ? ' opt' : ''}" data-step="${k}"${k === s ? ' aria-current="step"' : ''} data-tip="Step ${k + 1}: ${esc(plain(x.title))}${x.optional ? ' (optional)' : ''}" aria-label="Step ${k + 1}: ${esc(plain(x.title))}${x.optional ? ', optional' : ''}"><span class="n">${k + 1}</span><span class="lb">${esc(plain(x.title))}</span></button></li>`).join('')}
          <li><button class="sqi wr${wrap ? ' now' : ''}${dn ? ' isdone' : ''}" data-step="${n}"${wrap ? ' aria-current="step"' : ''} data-tip="Wrap up the task" aria-label="Wrap up${dn ? ', task complete' : ''}"><span class="n">${dn ? I.checkM : I.flag}</span><span class="lb">Wrap up</span></button></li></ol></nav>
      </header>
      <div class="ws" id="ws">
        <section class="canvas${dir > 0 ? ' go-next' : dir < 0 ? ' go-prev' : ''}" id="canvas" aria-label="What to do now"><div class="cin">${wrap ? wrapBody(t) : stepBody(t, s, dels)}</div></section>
        <div class="sheetcol" id="sheetcol"><article class="sheet${dn ? ' sealed' : ''}" id="sheet" aria-label="The worked example of the deliverable">
          <header class="shh"><div class="r1">${exStamp()}<span class="wx">Worked example</span></div>
            <h3>${D ? esc(D.title) : 'No written deliverable'}</h3>
            ${dels.length > 1 ? `<div class="dtabs" role="tablist" aria-label="Deliverables of this task">${dels.map((d, k) => `<button role="tab" data-tab="${esc(d.id)}" aria-selected="${k === di}" class="${addsTo(d) ? 'has' : ''}">${esc(d.title)}</button>`).join('')}</div>` : ''}
            <div class="r2"><span class="meter" aria-hidden="true">${[...t.steps, 0].map((_, k) => `<i class="${k <= s ? 'on' : ''}"></i>`).join('')}</span><span class="stg">${stg}</span></div>
            ${ins.length ? `<p class="bon">Builds on ${ins.map(x => `<button class="lnk2" data-dlg="${esc(x.d.id)}">${esc(x.d.title)}</button>${x.pr ? ` <span>(Task ${x.pr.num})</span>` : ''}`).join(', ')}</p>` : ''}</header>
          <div class="shb${dir ? ' xf' : ''}" id="shb" data-deliverable="${D ? esc(D.id) : ''}" tabindex="0" aria-label="Deliverable content">${D ? blocksHtml(t, D, s, wrap) : `<p class="sempty">This task does not produce a written deliverable. It is done when its conditions hold (see the wrap-up).</p>`}</div>
          <footer class="shf">${used.length ? `<div class="used"><span>Used next in</span>${used.slice(0, 2).map(u => `<button class="lnk2" data-go="${esc(u.id)}">${esc(u.title)} <span>(Task ${u.num})</span> ${I.right}</button>`).join('')}</div>` : ''}
            ${dn ? `<p class="mine">You marked this task complete on ${esc(fmt(ST.complete[t.id]))}. The values above are ${POSS || 'the scenario’s'} example; yours are in your product.</p>` : ''}
            ${has(t.sources) ? `<button class="srcb" data-sources aria-haspopup="dialog" aria-expanded="false">Sources (${t.sources.length})</button>` : ''}</footer>
        </article></div>
      </div>
      </div>
      <footer class="wfoot" id="wfoot"><span class="l">${s > 0 ? `<button class="btn ghost" data-step="${s - 1}">${I.left} Previous</button>` : ''}<button class="morecue" id="more" hidden data-morecue><span>More below: <b id="morel"></b></span>${I.down}</button></span>
        <span class="ctx"><span class="sx">${wrap ? '<b>Wrap-up</b>' : `<b>Step ${s + 1}</b> of ${n}${t.steps[s].optional ? ' · optional' : ''}`}</span>${upNext}</span><span class="r">${right}</span></footer>
      ${sc && longQ ? `<div class="storypop" id="storypop" role="dialog" aria-label="${esc(who.name)}"><span class="av" aria-hidden="true">${esc(initials(who.name))}</span><div><div class="nm">${esc(who.name)}</div><div class="rl2">${esc(who.role || '')}</div><p>“${inl(sc.text)}”</p></div><button class="ib" data-story aria-label="Close">${I.x}</button></div>` : ''}
    </div>`;
    layoutTask();
    const scr = $('scroller'), hx = Math.ceil($('band').getBoundingClientRect().height);
    scr.scrollTop = prevScroll != null ? prevScroll : wasStuck && dir ? hx : 0;
    scr.addEventListener('scroll', onScroll, { passive: true });
    const sb = $('shb'); sb.addEventListener('scroll', fades, { passive: true }); sb.querySelectorAll('details').forEach(x => x.addEventListener('toggle', fades));
    // the first part this step adds comes into view whole (its heading at the top), never as a clipped fragment
    const nw = sb.querySelector('.sec.new');
    if (nw && sb.scrollHeight > sb.clientHeight + 1) { const top = secTop(sb, nw); if (top + nw.offsetHeight > sb.clientHeight || top < 0) showAdds(sb, nw); }
    onScroll(); fades();
  }
  // measurements the CSS needs: the band's height (how far the header condenses) and the visible height of the scroller
  function layoutTask() {
    const tk = $('task'); if (!tk) return;
    fitChips(); fitTrack();
    const hx = $('band').getBoundingClientRect().height, scr = $('scroller');
    tk.style.setProperty('--hx', hx + 'px'); tk.style.setProperty('--vh', scr.clientHeight + 'px');
  }
  let scrollRaf = 0;
  function onScroll() { if (scrollRaf) return; scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; updateScroll(); }); }
  function updateScroll() {
    const scr = $('scroller'), head = $('head'); if (!scr || !head) return;
    const hx = $('band').offsetHeight, stuck = scr.scrollTop >= hx - 1 && hx > 0;
    head.classList.toggle('stuck', stuck);
    head.querySelector('.ident').setAttribute('aria-hidden', String(!stuck)); head.querySelector('.bring').toggleAttribute('inert', stuck);
    // More below: the next section of the step under the visible area
    const more = $('more'), left = scr.scrollHeight - scr.scrollTop - scr.clientHeight;
    if (left <= 8) { more.hidden = true; return; }
    const bottom = scr.getBoundingClientRect().bottom - 24;
    const sec = [...document.querySelectorAll('#canvas [data-sec]')].find(e => e.getBoundingClientRect().bottom > bottom + 8);   // the first section the fold cuts or hides
    const sheet = $('sheetcol'), stacked = sheet && sheet.getBoundingClientRect().top >= $('canvas').getBoundingClientRect().bottom - 1;
    $('morel').textContent = sec ? sec.dataset.sec : stacked && sheet.getBoundingClientRect().top > bottom ? 'the worked example' : 'the rest of this step';
    more.dataset.target = sec ? sec.dataset.sec : '';
    more.hidden = false;
  }
  function scrollToSec(el) {
    const scr = $('scroller'); if (!scr || !el) return;
    const hc = $('strip').offsetHeight + $('seq').offsetHeight;
    const top = scr.scrollTop + el.getBoundingClientRect().top - scr.getBoundingClientRect().top - hc - 16;
    RT.settled = false;
    scr.scrollTo({ top: Math.max(0, top), behavior: reduce() ? 'auto' : 'smooth' });
    const fin = () => { scr.removeEventListener('scrollend', fin); clearTimeout(tm); updateScroll(); settleSoon(); };
    const tm = setTimeout(fin, 700); scr.addEventListener('scrollend', fin);
  }
  // a section's offset inside the sheet's scrolling body (the sticky sheet, not the body, is its offset parent)
  // where an element rests in the sheet: its own entrance animation (a few pixels of translation) is not its place
  const shiftY = el => { const m = getComputedStyle(el).transform; return m && m !== 'none' ? new DOMMatrixReadOnly(m).m42 : 0; };
  const secTop = (sb, el) => sb.scrollTop + el.getBoundingClientRect().top - shiftY(el) - sb.getBoundingClientRect().top;
  // scroll the sheet so that a block boundary, never part of a block, is at its top edge: the block itself when the
  // sheet can scroll that far, else the last boundary before it when the whole block shows below it; otherwise a spacer
  // after the last block lets the block reach the top
  function sheetTo(sb, sec) {
    const old = sb.querySelector('.shpad'); if (old) old.remove();
    const want = Math.round(secTop(sb, sec)), max = sb.scrollHeight - sb.clientHeight;
    if (want <= max + 0.5) { sb.scrollTop = want; return; }
    const t = Math.max(0, ...[...sb.querySelectorAll('.sec')].map(x => Math.round(secTop(sb, x))).filter(v => v <= max + 0.5));
    if (want + sec.offsetHeight <= t + sb.clientHeight) { sb.scrollTop = t; return; }   // the whole block in view below the boundary
    const pad = document.createElement('div'); pad.className = 'shpad'; pad.setAttribute('aria-hidden', 'true'); pad.style.height = Math.ceil(want - max) + 'px'; sb.append(pad);
    sb.scrollTop = want;
  }
  // bring what this step adds into view. A block that fits shows whole (sheetTo). A taller block whose new elements
  // still show with its top does the same. Otherwise the first new element goes just under the block's title, which
  // stays pinned at the top of the sheet (sticky), so a new row deep in a long table is in view with its context.
  // a block cut at the sheet's top edge whose pinned title is itself pushed out (too little of the block left in view)
  const squeezed = sb => { const br = sb.getBoundingClientRect(); return [...sb.querySelectorAll('.sec')].some(x => { const q = x.getBoundingClientRect(), b = x.querySelector('.bt'); return q.top < br.top - 1 && q.bottom > br.top + 1 && (!b || b.getBoundingClientRect().top < br.top - 2); }); };
  function showAdds(sb, sec) {
    const adds = sec.querySelectorAll('.el.add'), first = adds[0], last = adds[adds.length - 1];
    if (!first || sec.offsetHeight <= sb.clientHeight) return sheetTo(sb, sec);
    const top = secTop(sb, sec);
    if (secTop(sb, last) + last.offsetHeight - top <= sb.clientHeight) return sheetTo(sb, sec);
    const old = sb.querySelector('.shpad'); if (old) old.remove();
    const bt = sec.querySelector('.bt'), want = Math.round(secTop(sb, first) - (bt ? bt.offsetHeight : 0) - 6), max = sb.scrollHeight - sb.clientHeight;
    // near the end of the sheet: scroll to the end, so the new elements show with the earlier ones above them as context
    // (only if no block above is left as a title-less fragment); otherwise a spacer lets the first new element reach the top
    if (want > max + 0.5 && secTop(sb, last) + last.offsetHeight <= max + sb.clientHeight) { sb.scrollTop = max; if (!squeezed(sb)) return; }
    if (want > max + 0.5) { const pad = document.createElement('div'); pad.className = 'shpad'; pad.setAttribute('aria-hidden', 'true'); pad.style.height = Math.ceil(want - max) + 'px'; sb.append(pad); }
    sb.scrollTop = want;
  }
  function fades() { const b = $('shb'); if (!b) return; b.classList.toggle('fb', b.scrollHeight - b.clientHeight - b.scrollTop > 2); b.classList.toggle('ft', b.scrollTop > 2); }
  function jumpTo(ref) {
    const [did, bi] = ref.split('|'), t = TK[V.id];
    if (($('shb') || {}).dataset.deliverable !== did) { tabFor[t.id] = did; renderTask(t, V.s, 0, true); }
    const sec = $('b-' + did + '-' + bi), sb = $('shb'); if (!sec) return;
    if (sb.scrollHeight > sb.clientHeight + 1) showAdds(sb, sec);
    const tgt = sec.querySelector('.el.add') || sec, r = tgt.getBoundingClientRect(), scr = $('scroller'), sr = scr.getBoundingClientRect();
    if (r.top < sr.top + $('strip').offsetHeight + $('seq').offsetHeight || r.top > sr.bottom - 40) scrollToSec(tgt);
    sec.classList.remove('flash'); void sec.offsetWidth; sec.classList.add('flash');
    settleSoon();
  }

  /* ---------- deliverable dialog (inputs, case file): read-only, with its provenance ---------- */
  function openDlg(id, from) {
    const d = DL[id]; if (!d) return;
    const pr = TK[d.task], dn = done(pr);
    dlgFrom = from || document.activeElement;
    $('dlg').innerHTML = `<div class="dh"><div><div class="k">${pr ? 'Deliverable of Task ' + pr.num + ', ' + esc(pr.title) : ''}</div><h3 id="dlgt">${esc(d.title)}</h3>${exStamp()}</div>
        <button class="ib" data-dlgclose aria-label="Close">${I.x}</button></div>
      <div class="db">${pr ? blocksHtml(pr, d, pr.steps.length, true) : ''}</div>
      <div class="df"><span>${dn ? `You marked Task ${pr.num} complete on ${esc(fmt(ST.complete[pr.id]))}. The values are ${POSS || 'the scenario’s'} example; yours are in your product.` : `${POSS ? POSS.charAt(0).toUpperCase() + POSS.slice(1) : 'The scenario’s'} worked example. You have not marked Task ${pr ? pr.num : ''} complete.`}</span>${pr ? `<button class="lnk" data-go="${esc(pr.id)}">Open Task ${pr.num}</button>` : ''}</div>`;
    $('dlg').setAttribute('aria-labelledby', 'dlgt');
    document.body.classList.add('dlg-open'); $('dlg').setAttribute('aria-hidden', 'false'); inertBack();
    $('dlg').querySelector('[data-dlgclose]').focus(); settleSoon();
  }
  function closeDlg() {
    if (!document.body.classList.contains('dlg-open')) return false;
    document.body.classList.remove('dlg-open'); $('dlg').setAttribute('aria-hidden', 'true'); inertBack();
    if (dlgFrom && dlgFrom.isConnected) dlgFrom.focus(); dlgFrom = null; settleSoon(); return true;
  }
  function inertBack() {
    const cf = document.body.classList.contains('cf-open'), dl = document.body.classList.contains('dlg-open');
    for (const id of ['top', 'app']) $(id).inert = cf || dl;
    $('drawer').inert = dl;
  }
  function openPop(btn, html) {
    const p = $('pop'); if (popFor === btn) return closePop();
    closePop(); popFor = btn; btn.setAttribute('aria-expanded', 'true');
    p.innerHTML = html;
    const r = btn.getBoundingClientRect(), up = r.bottom + 220 > innerHeight;
    p.style.left = Math.max(16, Math.min(r.left, innerWidth - 396)) + 'px';
    p.style.top = up ? '' : (r.bottom + 8) + 'px'; p.style.bottom = up ? (innerHeight - r.top + 8) + 'px' : '';
    p.classList.add('on'); settleSoon();
  }
  function closePop() {
    const p = $('pop'), sp = $('storypop'); let was = false;
    if (p.classList.contains('on')) { p.classList.remove('on'); was = true; }
    if (popFor) { popFor.setAttribute('aria-expanded', 'false'); popFor = null; }
    if (sp && sp.classList.contains('on')) { sp.classList.remove('on'); const m = document.querySelector('.who .storyb'); if (m) m.setAttribute('aria-expanded', 'false'); was = true; }
    return was;
  }

  /* ---------- case file: your progress, and the example deliverables of the tasks you completed ---------- */
  function renderCase() {
    const N = REQ.length, m = P.methodology || {};
    $('drawer').innerHTML = `<div class="ch2"><div class="row"><div><div class="k">${esc(P.title || '')}</div><h2 id="cft">Case file</h2></div><span class="sp"></span><button class="ib" data-close aria-label="Close the case file">${I.x}</button></div>
        <div class="pbar" aria-hidden="true"><i style="width:${N ? nReq() / N * 100 : 0}%"></i></div>
        <p class="pgt" data-cfprog>${progText()}</p>
        <div class="legend"><p><span class="lgd you">${I.checkS}</span><span><b>Your progress.</b> A tick is your own confirmation that a task is done, or was already in place.</span></p>
          <p><span class="lgd ex">${I.org}</span><span><b>${POSS ? POSS.charAt(0).toUpperCase() + POSS.slice(1) : 'The scenario’s'} examples.</b> The deliverables are worked examples (“${esc(EX)}”) for comparison, not your data.</span></p>
          ${PRACTICED() ? `<p><span class="lgd pr">${I.play}</span><span><b>Practice.</b> A simulation you finished is recorded apart. It never completes a task.</span></p>` : ''}</div></div>
      <div class="cb2">${INPH.map(p => { const list = p.list.filter(x => x.app), c = phaseCount(p);
        return `<section class="grp"><h3 class="gh"><span>Phase ${p.ln} · ${esc(p.title)}</span><small>${c.dr} of ${c.r.length}${c.o.length ? ` · ${c.dop} of ${c.o.length} optional` : ''}</small></h3>${list.map(t => { const dn = done(t), dels = delsOf(t);
          return `<article class="art${dn ? ' ok' : ''}${isOpt(t) ? ' opt' : ''}" data-cftask="${esc(t.id)}"><div class="ah"><span class="aid">${dn ? I.checkM : ''}</span><div style="min-width:0"><button class="at" data-go="${esc(t.id)}">${esc(t.title)}</button><div class="as${dn ? ' ok' : ''}">Task ${t.num}${isOpt(t) ? ' · optional' : ''} · ${dn ? 'you marked it complete on ' + esc(fmt(ST.complete[t.id])) : 'not marked complete yet'}</div></div></div>
            ${practicedLine(t)}
            ${dn && dels.length ? `<div class="dls"><span>Example deliverable</span>${dels.map(d => `<button data-dlg="${esc(d.id)}" aria-haspopup="dialog">${I.doc}${esc(d.title)}</button>`).join('')}</div>` : ''}</article>`; }).join('')}</section>`; }).join('')}
        ${ORDER.some(t => !t.app) ? `<p class="exp" style="margin-top:20px">Not part of this implementation, and never counted: ${ORDER.filter(t => !t.app).map(t => esc(t.title)).join(', ')}.</p>` : ''}</div>
      <div class="cf3"><span>${m.status && m.status !== 'approved' ? `Based on ${esc(m.status)} methodology ${esc(m.id || '')} ${esc(m.version || '')}` : ''}</span>${confirmReset ? `<span><span class="warn">Clear your ticks and place?</span> <button data-reset>Yes, start over</button><button data-noreset>Keep</button></span>` : `<button data-askreset>Start over</button>`}</div>`;
    $('drawer').setAttribute('aria-labelledby', 'cft');
  }
  function openCase() { closePop(); confirmReset = false; renderCase(); document.body.classList.add('cf-open'); $('drawer').setAttribute('aria-hidden', 'false'); inertBack(); $('drawer').querySelector('[data-close]').focus(); settleSoon(); }
  function closeCase(focus = true) { if (!document.body.classList.contains('cf-open')) return false; document.body.classList.remove('cf-open'); $('drawer').setAttribute('aria-hidden', 'true'); inertBack(); if (focus) $('cfb').focus(); settleSoon(); return true; }

  /* ---------- guided practice (PLAYBOOK-12 to PLAYBOOK-15) ----------
     A step that offers practice shows a card: what the learner rehearses, why, how long, and how the simulation's sample values
     relate to the worked example. Practice Mode opens over the playbook (which stays exactly where it was) with one slim bar:
     back to the playbook, what is being practised for which step, the learner's place, and the worked example on demand.
     The practice guide loads on first use (one page for every guide; the bridge in it reports the learner's place). A guide
     counts as practised when its completion page is reached after every part was seen; it never completes a task. */
  const ANYPR = ORDER.some(t => t.app && pracOf(t).length > 0);
  const PRACTICED = () => ANYPR;
  const recOf = g => ST.practice[g] || null;
  const pState = g => { const r = recOf(g); return r && r.at ? 'progress' : r && r.done ? 'done' : 'new'; };
  const normV = s => plain(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\  /* ---------- render and navigate ---------- */');
  // the simulation's example values against the task's worked example: shared, or the simulation's own
  function valuesOf(t, g) {
    const ex = [];
    for (const d of delsOf(t)) { ex.push(d.title); for (const b of d.blocks || []) { ex.push(b.title); for (const e of elsOf(b)) { if (b.type === 'fields') ex.push(e.label, e.value); else if (b.type === 'table') ex.push(...(e.cells || [])); else ex.push(e.text); } } }
    const hay = ex.filter(has).map(normV);
    const inEx = v => { const n = normV(v); if (n.length < 2) return false; const re = new RegExp('(^|[^a-z0-9])' + reEsc(n) + '($|[^a-z0-9])'); return hay.some(x => x === n || (n.length >= 4 && re.test(x))); };
    const shared = [], own = []; for (const v of g.examples || []) (inEx(v) ? shared : own).push(v);
    return { shared, own };
  }
  const listOf = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  function relText(t, g) {
    const v = valuesOf(t, g); if (!(g.examples || []).length) return '';
    if (!v.own.length) return `It uses the same values as the ${esc(EX)}.`;
    if (v.shared.length) return `It shares ${listOf(v.shared.slice(0, 2).map(x => '<b>' + esc(x) + '</b>'))} with the ${esc(EX)}; its other values are sample values of the simulation.`;
    return `It uses sample values of its own; ${POSS || 'the scenario’s'} values are in the worked example.`;
  }
  function practiceLine(t) { const L = pracOf(t); return L.length ? `<p class="where prw">${I.play}<span>Guided practice in ${stepsText(L.map(x => x.i))}</span></p>` : ''; }
  function practiceCard(t, s) {
    const st = t.steps[s], p = prOf(st); if (!p) return '';
    const g = PG[p.guide], r = recOf(p.guide), stt = pState(p.guide), ch = p.chapter ? g.chapters[p.chapter - 1] : null;
    const meta = [g.minutes ? 'About ' + g.minutes + ' min' : '', g.steps ? g.steps + ' steps' : ''].filter(Boolean).join(' · ');
    const rel = relText(t, g);
    const status = stt === 'progress' ? `<span class="prx-s">In progress · step ${r.num} of ${r.total}${r.done ? ` · practised on ${esc(fmt(r.done))}` : ''}</span>`
      : stt === 'done' ? `<span class="prx-s ok">${I.checkS}Practised on ${esc(fmt(r.done))}</span>` : '';
    const btn = stt === 'progress' ? `<button class="btn primary sm" data-practice="${esc(st.id)}" data-pm="resume">${I.play}Resume practice</button><button class="lnk" data-practice="${esc(st.id)}" data-pm="again">Start over</button>`
      : stt === 'done' ? `<button class="btn line sm" data-practice="${esc(st.id)}" data-pm="again">${I.play}Practise again</button>`
      : `<button class="btn primary sm" data-practice="${esc(st.id)}" data-pm="start">${I.play}Start practice</button>`;
    return `<section class="prx prx-${stt}" data-prx="${esc(st.id)}" data-sec="Practice" aria-label="Guided practice: ${esc(g.title)}">
      <span class="prx-i" aria-hidden="true">${stt === 'done' ? I.checkM : I.play}</span>
      <div class="prx-b"><div class="prx-k"><span>Practise it first in a simulation</span>${meta ? `<span class="prx-m">${esc(meta)}</span>` : ''}</div>
        <h3 class="prx-t">${esc(g.title)}${ch ? ` <small>from “${esc(ch.title)}”</small>` : ''}</h3>
        <p class="prx-w">${inl(p.why)}</p>${rel ? `<p class="prx-v">${rel}</p>` : ''}
        <div class="prx-a">${btn}${status}</div></div></section>`;
  }
  function practiceWrap(t) {
    const L = pracOf(t); if (!L.length) return '';
    return `<section class="blk prw2" data-sec="Practice"><h3 class="bh">Practice</h3><ul class="prl">${L.map(x => { const r = recOf(x.p.guide), stt = pState(x.p.guide);
      return `<li data-prx="${esc(x.st.id)}"><span class="pi${stt === 'done' ? ' ok' : ''}" aria-hidden="true">${stt === 'done' ? I.checkS : I.play}</span><span class="pt"><b>${esc(x.g.title)}</b><small>Step ${x.i + 1} · ${stt === 'done' ? 'practised on ' + esc(fmt(r.done)) : stt === 'progress' ? 'in progress, step ' + r.num + ' of ' + r.total + (r.done ? ' · practised on ' + esc(fmt(r.done)) : '') : 'not practised yet'}</small></span>
        <button class="lnk" data-practice="${esc(x.st.id)}" data-pm="${stt === 'progress' ? 'resume' : stt === 'done' ? 'again' : 'start'}">${stt === 'progress' ? 'Resume' : stt === 'done' ? 'Practise again' : 'Practise'}</button></li>`; }).join('')}</ul>
      <p class="exp">Practice is recorded apart: finishing a simulation does not complete the task.</p></section>`;
  }
  function practicedLine(t) {
    const seen = new Set(), L = pracOf(t).filter(x => { const r = recOf(x.p.guide); if (!r || !r.done || seen.has(x.p.guide)) return false; seen.add(x.p.guide); return true; });
    return L.length ? `<div class="prd">${I.play}<span>Practised in simulation: ${L.map(x => esc(x.g.title) + ' · ' + esc(fmt(recOf(x.p.guide).done))).join('; ')}</span></div>` : '';
  }

  let PM = null, pmUrl = null;
  const PMT = [];   // measured practice launches (for the check and the packaging measurements)
  function pmEnsure() {
    if ($('pmode')) return;
    const d = document.createElement('div'); d.id = 'pmode'; d.className = 'pmode'; d.hidden = true;
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'pmt');
    d.innerHTML = `<header class="pmbar" id="pmbar"><button class="pmback" data-pclose><span class="pmbi">${I.left}</span><span class="pmbl">Back to the playbook</span><span class="pmbr">${I.right}</span></button>
        <div class="pmctx"><span class="pmk">${I.play}Practice</span><span class="pmtt"><span id="pmt" class="pmti"></span><span class="pmfor" id="pmfor"></span></span></div>
        <span class="pmst" id="pmst" aria-live="polite"></span>
        <button class="pmscn" id="pmscn" data-pscn aria-expanded="false" aria-controls="pmpanel">${I.org}<span>${esc(EX)}</span></button></header>
      <div class="pmbody"><div class="pmstage" id="pmstage"><div class="pmload" id="pmload" role="status"></div></div><aside class="pmpanel" id="pmpanel" aria-label="${esc(EX)}" hidden></aside></div>`;
    document.body.append(d);
  }
  // the practice page's address: beside the playbook (folder package), or opened from memory (single file; decoded once)
  async function pmBase() {
    if (PX.package === 'folder') return PX.src;
    if (pmUrl) return pmUrl;
    try {
      const b64 = $('pebpx').textContent.trim(); let bin;
      try { bin = await (await fetch('data:application/octet-stream;base64,' + b64)).blob(); }
      catch (e) { const a = atob(b64), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); bin = new Blob([u]); }
      const html = await new Response(bin.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
      pmUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      return pmUrl;
    } catch (e) { return null; }
  }
  async function pmOpen(sid, mode) {
    const t = ORDER.find(x => x.app && x.steps.some(s => s.id === sid)); if (!t) return;
    const s = t.steps.findIndex(x => x.id === sid), p = prOf(t.steps[s]); if (!p) return;
    const g = PG[p.guide], entryCh = p.chapter ? p.chapter - 1 : 0, entry = g.chapters[entryCh].at;
    let r = recOf(p.guide);
    if (mode === 'again' && r) { r.seen = []; delete r.at; save(); }
    const at = mode === 'resume' && r && r.at ? r.at : entry;
    closePop(); closeDlg(); closeCase(false);
    pmEnsure();
    const reuse = !!(PM && PM.frame && PM.g === p.guide && PM.ready && !PM.failed);
    PM = Object.assign(reuse ? PM : { frame: PM && PM.frame, hist: PM && PM.hist }, { t: t.id, s, sid, g: p.guide, entryCh, open: true, fin: false, t0: performance.now(), how: reuse ? 'reuse' : 'load', measured: false });
    $('pmt').textContent = g.title; $('pmfor').textContent = `For Task ${t.num} · Step ${s + 1}: ${plain(t.steps[s].title)}`;
    pmPanel(false); pmStatus();
    $('pmode').hidden = false; document.body.classList.add('pm-open'); $('top').inert = true; $('app').inert = true;
    if (!PM.hist) { try { history.pushState({ pebPractice: 1 }, ''); PM.hist = true; } catch (e) { PM.hist = false; } }
    if (reuse) { PM.frame.contentWindow.postMessage({ peb: 'practice', type: 'go', guide: p.guide, at }, '*'); PM.frame.focus(); settleSoon(); return; }
    if (PM.frame) PM.frame.remove();
    PM.frame = null; PM.ready = false; PM.failed = false;
    const ld = $('pmload'); ld.hidden = false; ld.innerHTML = `<span class="spin" aria-hidden="true"></span><span>Opening the simulation…</span>`;
    settleSoon();
    const my = PM, base = await pmBase();
    if (PM !== my || !my.open) return;
    if (!base) return pmFail();
    const f = document.createElement('iframe');
    f.className = 'pmframe'; f.title = 'Practice: ' + g.title; f.setAttribute('allow', 'fullscreen');
    f.src = base + '#guide=' + encodeURIComponent(p.guide) + '&step=' + encodeURIComponent(at);
    my.frame = f; $('pmstage').append(f);
    clearTimeout(my.timer); my.timer = setTimeout(() => { if (PM === my && !my.ready) pmFail(); }, 45000);
  }
  function pmFail() {
    if (!PM) return; PM.failed = true; clearTimeout(PM.timer);
    const ld = $('pmload'); ld.hidden = false;
    ld.innerHTML = `<b>The practice could not be opened.</b><span>${PX.package === 'folder' ? 'Keep the “practice” folder next to this playbook file, then try again.' : 'Close it and try again.'}</span><button class="btn line sm" data-pclose>Back to the playbook</button>`;
    if (PM.frame) PM.frame.classList.remove('on');
    settleSoon();
  }
  addEventListener('message', e => {
    if (!PM || !PM.frame || e.source !== PM.frame.contentWindow) return;
    const d = e.data; if (!d || d.peb !== 'practice' || d.type !== 'step' || d.guide !== PM.g) return;
    pmStep(d);
  });
  function pmStep(d) {
    const r = ST.practice[PM.g] || (ST.practice[PM.g] = { seen: [] });
    if (d.settled && (!PM.ready || !PM.measured)) {
      if (!PM.ready) { PM.ready = true; clearTimeout(PM.timer); $('pmload').hidden = true; PM.frame.classList.add('on'); if (PM.open) PM.frame.focus(); }
      if (PM.open && !PM.measured) { PM.measured = true; PMT.push({ guide: PM.g, how: PM.how, ms: Math.round(performance.now() - PM.t0) }); }
      settleSoon();
    }
    if (d.at) { r.at = d.at; r.num = d.num; r.total = d.total; r.last = today(); if (!r.seen.includes(d.chapter)) r.seen.push(d.chapter); PM.fin = false; }
    if (d.kind === 'done') {
      const need = []; for (let c = PM.entryCh; c < d.chapters; c++) need.push(c);
      if (need.every(c => r.seen.includes(c))) { r.done = today(); r.last = r.done; delete r.at; r.seen = []; PM.fin = true; }
    }
    save(); pmStatus();
  }
  function pmStatus() {
    if (!PM || !$('pmode')) return;
    const m = $('pmode'); m.classList.toggle('fin', !!PM.fin);
    $('pmst').innerHTML = PM.fin ? `${I.checkS}<span>Practised · now do it in your environment</span>` : '';   // the guide shows its own step count
    m.querySelector('.pmbl').textContent = PM.fin ? `Continue with step ${PM.s + 1}` : 'Back to the playbook';
  }
  function pmPanel(on) {
    const pn = $('pmpanel'), b = $('pmscn'); if (!pn || !PM) return;
    if (on == null) on = pn.hidden;
    pn.hidden = !on; b.setAttribute('aria-expanded', String(on)); $('pmode').classList.toggle('panel', on);
    if (!on) { pn.innerHTML = ''; return; }
    const t = TK[PM.t], st = t.steps[PM.s], g = PG[PM.g], v = valuesOf(t, g), dels = delsOf(t);
    const D = dels.find(d => (d.blocks || []).some(b => elsOf(b).some(e => stepIx(t, e.step) === PM.s))) || dels[0];
    pn.innerHTML = `<div class="pph">${exStamp()}<button class="ib" data-pscn aria-label="Close the ${esc(EX)}">${I.x}</button></div>
      <div class="ppb"><p class="ppk">Task ${t.num} · Step ${PM.s + 1}</p><h3>${esc(st.title)}</h3><div class="ppi">${paras(st.instruction)}</div>
        ${(g.examples || []).length ? `<h4>Values in this simulation</h4><ul class="ppv">${g.examples.map(x => `<li class="${v.shared.includes(x) ? 'sh' : ''}"><span>${esc(x)}</span><small>${v.shared.includes(x) ? 'Also in the ' + esc(EX) : 'Simulation only'}</small></li>`).join('')}</ul>` : ''}
        ${D ? `<h4>${esc(D.title)} <small>after step ${PM.s + 1}</small></h4><div class="ppd">${blocksHtml(t, D, PM.s, false).replace(/ id="[^"]*"/g, '')}</div>` : ''}
        <p class="ppn">The simulation is a copy of the product with sample values: nothing you do in it changes a product. In your environment, use your organization’s values; the ${esc(EX)} shows what they look like.</p></div>`;
  }
  function pmClose(fromPop) {
    if (!PM || !PM.open) return false;
    if (!fromPop && PM.hist) { PM.hist = false; history.back(); return true; }   // popstate closes it: the browser's Back does the same
    PM.hist = false; PM.open = false; clearTimeout(PM.timer);
    $('pmode').hidden = true; document.body.classList.remove('pm-open'); $('top').inert = false; $('app').inert = false;
    if (PM.failed || !PM.ready) { if (PM.frame) PM.frame.remove(); PM.frame = null; PM.ready = false; }
    pmRefresh();
    const b = document.querySelector(`[data-prx="${CSS.escape(PM.sid)}"] [data-practice]`);
    if (b) b.focus({ preventScroll: true });
    settleSoon(); return true;
  }
  addEventListener('popstate', () => { if (PM && PM.open) { PM.hist = false; pmClose(true); } });
  // after practice: only the practice parts of the current view are drawn again (scroll positions and the sheet stay)
  function pmRefresh() {
    if (V.kind !== 'task') return; const t = TK[V.id]; if (!t || !t.app) return;
    if (V.s >= t.steps.length) { const old = document.querySelector('.prw2'); if (old) { const n = document.createElement('div'); n.innerHTML = practiceWrap(t); old.replaceWith(n.firstElementChild); } return; }
    const old = document.querySelector('.prx'); if (old) { const n = document.createElement('div'); n.innerHTML = practiceCard(t, V.s); old.replaceWith(n.firstElementChild); }
  }

  /* ---------- render and navigate ---------- */
  function render(dir = 0, keepScroll = false) {
    closePop();
    const fk = focusKey();
    document.body.classList.toggle('welcome-on', V.kind === 'welcome');
    renderTop(); renderSide();
    if (V.kind === 'welcome') renderWelcome();
    else { const t = TK[V.id]; if (!t.app) renderNA(t); else renderTask(t, V.s, dir, keepScroll); }
    if (document.body.classList.contains('cf-open')) renderCase();
    restoreFocus(fk, dir);
    settleSoon();
  }
  function focusKey() { const a = document.activeElement; if (!a || a === document.body) return null; for (const k of ['go', 'step', 'complete', 'ph', 'tab']) if (a.dataset && k in a.dataset) return '[data-' + k + '="' + CSS.escape(a.dataset[k]) + '"]' + (a.id ? '#' + CSS.escape(a.id) : ''); return a.id ? '#' + CSS.escape(a.id) : null; }
  function restoreFocus(sel, dir) {
    if (document.activeElement && document.activeElement !== document.body && document.activeElement.isConnected) return;
    const e = sel && !dir && document.querySelector(sel);
    if (e) { e.focus({ preventScroll: true }); return; }
    const h = $('vh'); if (h && sel) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function show(v, dir = 0) {
    if (v.kind === 'task') { const t = TK[v.id]; if (!t) v = { kind: 'welcome' }; else if (t.app) { v.s = Math.max(0, Math.min(t.steps.length, v.s | 0)); ST.at = atOf(v); save(); } }
    const same = V.kind === 'task' && v.kind === 'task' && V.id === v.id;
    V = v; render(same ? dir : 0);
  }
  let pendingDir = 0;
  function go(v, dir = 0) {
    const h = hashOf(v);
    pendingDir = dir;
    if (location.hash === h) { show(v, dir); return; }
    location.hash = h;   // hashchange shows it (one history entry per move: back and forward work)
  }
  addEventListener('hashchange', () => { if (PM && PM.open) { PM.hist = false; pmClose(true); } const v = parse(location.hash); const dir = pendingDir || (V.kind === 'task' && v.kind === 'task' && v.id === V.id ? Math.sign(v.s - V.s) : 0); pendingDir = 0; closeCase(false); closeDlg(); show(v, dir); });
  function goStep(s) { if (V.kind !== 'task' || !TK[V.id].app) return; const n = TK[V.id].steps.length; s = Math.max(0, Math.min(n, s)); if (s === V.s) return; go({ kind: 'task', id: V.id, s }, s > V.s ? 1 : -1); }
  function goTask(id) { if (id === 'welcome') return go({ kind: 'welcome' }); const t = TK[id]; if (t) go({ kind: 'task', id, s: 0 }); }
  function setComplete(id, on) {
    const t = TK[id]; if (!t || !t.app) return;
    if (on) ST.complete[id] = today(); else delete ST.complete[id];
    save();
    if (on) { const b = $('cfb'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    render(0, true);
  }

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    if (!e.target.closest('#pop,[data-ext],[data-more],[data-sources],#storypop,[data-story]')) closePop();
    const t = e.target.closest('[data-practice],[data-pclose],[data-pscn],[data-go],[data-step],[data-complete],[data-dlg],[data-dlgclose],[data-ext],[data-more],[data-story],[data-ph],[data-tab],[data-sources],[data-casefile],[data-close],[data-askreset],[data-noreset],[data-reset],[data-resume],[data-jump],[data-morecue],#railbtn,#cfb,#mode,#scrim,#brand');
    if (!t) return;
    const d = t.dataset;
    if ('practice' in d) return pmOpen(d.practice, d.pm || 'start');
    if ('pclose' in d) return pmClose();
    if ('pscn' in d) { pmPanel(); const b = $('pmscn'); if (b && $('pmpanel').hidden) b.focus(); return settleSoon(); }
    if (t.id === 'mode') { MODE = MODE === 'dark' ? 'light' : 'dark'; appearance(); return settleSoon(); }
    if (t.id === 'brand') return go({ kind: 'welcome' });
    if (t.id === 'railbtn') { railPref = !isRail(); renderSide(); layoutTask(); updateScroll(); $('railbtn').focus(); return settleSoon(); }
    if (t.id === 'cfb' || 'casefile' in d) { closeDlg(); return openCase(); }
    if (t.id === 'scrim') { if (closeDlg()) return; return closeCase(); }
    if ('close' in d) return closeCase();
    if ('dlgclose' in d) return closeDlg();
    if ('askreset' in d || 'noreset' in d) { confirmReset = 'askreset' in d; renderCase(); const f = $('drawer').querySelector(confirmReset ? '[data-noreset]' : '[data-askreset]'); if (f) f.focus(); return settleSoon(); }
    if ('reset' in d) { ST = fresh(); save(); confirmReset = false; closeCase(false); tabFor = {}; return go({ kind: 'welcome' }); }
    if ('dlg' in d) return openDlg(d.dlg, t);
    if ('morecue' in d) { const s = d.target && [...document.querySelectorAll('#canvas [data-sec]')].find(x => x.dataset.sec === d.target); if (s) return scrollToSec(s); const scr = $('scroller'); return scrollToSec({ getBoundingClientRect: () => ({ top: scr.getBoundingClientRect().top + scr.clientHeight * .8 }) }); }
    if ('jump' in d) return jumpTo(d.jump);
    if ('ext' in d) { const x = (TK[V.id].external || []).filter(has)[+d.ext]; return openPop(t, `<div class="pk">Bring from outside this playbook</div><p>${inl(x)}</p>`); }
    if ('more' in d) { const hid = [...document.querySelectorAll('.bring .chip:not(.more)')].filter(c => c.hidden); openPop(t, `<div class="pk">Also bring</div><ul>${hid.map((c, k) => `<li><button data-proxy="${k}">${esc(c.textContent)}</button></li>`).join('')}</ul>`); $('pop').querySelectorAll('[data-proxy]').forEach((b, k) => b.addEventListener('click', () => { closePop(); const c = hid[k]; if (c.dataset.dlg) openDlg(c.dataset.dlg, t); else openPop(t, `<div class="pk">Bring from outside this playbook</div><p>${esc(c.textContent)}</p>`); })); return; }
    if ('story' in d) { const sp = $('storypop'); if (!sp) return; const on = !sp.classList.contains('on'); closePop(); sp.classList.toggle('on', on); const m = document.querySelector('.who .storyb'); if (m) m.setAttribute('aria-expanded', on); (on ? sp.querySelector('[data-story]') : m).focus(); return settleSoon(); }
    if ('ph' in d) { if (openPh.has(d.ph)) openPh.delete(d.ph); else openPh.add(d.ph); renderSide(); const b = document.querySelector(`[data-ph="${CSS.escape(d.ph)}"]`); if (b) b.focus(); return settleSoon(); }
    if ('tab' in d) { tabFor[V.id] = d.tab; render(0, true); return; }
    if ('sources' in d) { const t2 = TK[V.id]; return openPop(t, `<div class="pk">Sources</div><ul>${(t2.sources || []).map(s => `<li class="src">${inl(s.title)}${s.ref ? ` <span>· ${esc(s.ref)}</span>` : ''}${s.url ? `<br><span class="u">${esc(s.url)}</span>` : ''}</li>`).join('')}</ul>`); }
    if ('complete' in d) return setComplete(d.complete, !done(TK[d.complete]));
    if ('resume' in d) { const v = resumeView(); return v ? go(v) : goTask(firstOpen(ORDER).id); }
    if ('step' in d) return goStep(+d.step);
    if ('go' in d) { closeDlg(); closeCase(false); return goTask(d.go); }
  });
  document.addEventListener('keydown', e => {
    if (PM && PM.open) { if (e.key === 'Escape') { e.preventDefault(); if (!$('pmpanel').hidden) { pmPanel(false); $('pmscn').focus(); settleSoon(); } else pmClose(); } return; }
    if (e.key === 'Escape') { if (closePop()) return settleSoon(); if (closeDlg()) return; if (closeCase()) return; return; }
    if (e.altKey || e.ctrlKey || e.metaKey || V.kind !== 'task' || document.body.classList.contains('cf-open') || document.body.classList.contains('dlg-open')) return;
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable],summary')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goStep(V.s + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goStep(V.s - 1); }
  });
  let rz; addEventListener('resize', () => { closePop(); clearTimeout(rz); RT.settled = false; rz = setTimeout(() => { renderSide(); layoutTask(); updateScroll(); fades(); settleSoon(); }, 120); });
  // one tooltip for every [data-tip] (rail, step numbers, chips): on hover and on keyboard focus
  const tip = document.createElement('div'); tip.className = 'tipb'; tip.id = 'tipb'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.append(tip);
  const showTip = el => { const s = el && el.dataset.tip; if (!s) { tip.hidden = true; return; } tip.textContent = s; tip.hidden = false; const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const side = el.closest('.side.rail'); let x = side ? r.right + 8 : r.left + r.width / 2 - w / 2, y = side ? r.top + r.height / 2 - h / 2 : r.bottom + 8;
    if (!side && y + h > innerHeight - 8) y = r.top - h - 8; tip.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px'; tip.style.top = Math.max(8, y) + 'px'; };
  document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) showTip(el); else tip.hidden = true; });
  document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && el.matches(':focus-visible')) showTip(el); else tip.hidden = true; });
  document.addEventListener('scroll', () => { tip.hidden = true; }, true);

  function appearance() { root.dataset.mode = MODE; const m = $('mode'); m.innerHTML = MODE === 'dark' ? I.sun : I.moon; m.setAttribute('aria-label', MODE === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); }

  /* the runtime's surface for the browser check */
  Object.assign(RT, {
    view: () => JSON.parse(JSON.stringify(V)), state: () => JSON.parse(JSON.stringify(ST)), storage: () => !!store,
    go: v => go(v), step: s => goStep(s), complete: (id, on) => setComplete(id, on !== false),
    required: () => REQ.map(t => t.id), optional: () => OPT.map(t => t.id), progress: () => ({ req: nReq(), of: REQ.length, opt: nOpt(), optOf: OPT.length }),
    practice: { links: () => ORDER.flatMap(t => pracOf(t).map(x => ({ task: t.id, step: x.st.id, guide: x.p.guide, chapter: x.p.chapter || 1 }))), open: (sid, mode) => pmOpen(sid, mode || 'start'), close: () => pmClose(), panel: on => pmPanel(on),
      info: () => PM ? { open: !!PM.open, guide: PM.g, step: PM.sid, ready: !!PM.ready, fin: !!PM.fin, failed: !!PM.failed, frames: document.querySelectorAll('#pmstage iframe').length, src: PM.frame ? PM.frame.getAttribute('src') : null } : null, times: () => PMT.slice(), available: () => PXOK, package: () => PX && PX.package },
    nextRequired: id => { const n = TK[id] && nextReq(TK[id]); return n ? n.id : null; }, number: id => TK[id] ? TK[id].num : null
  });

  /* start: the address, else the saved place, else the welcome page */
  appearance(); renderBrand();
  if (location.hash && location.hash !== '#') show(parse(location.hash));
  else { const v = resumeView(); if (v) { history.replaceState(null, '', hashOf(v)); show(v); } else show({ kind: 'welcome' }); }
})();
