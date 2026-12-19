/* Implementation Playbook template runtime (accepted design: Concept A3). Product-agnostic: everything shown comes from
   window.PLAYBOOK (the playbook contract, section 3, schema v2), window.PLAYBOOK_BRAND (or null) and window.PLAYBOOK_PRACTICE.
   The appearance (theme, accent, sidebar) is applied before the first paint by look.js (window.PBLOOK).
   Views: the overview (#welcome), a task (#task=<id>; #step=<step id>[&item=<n>] opens a step, #step=<task id>.wrap its
   outcome), a task outside this implementation, and All deliverables (#deliverables). One task per page: Before you start,
   an expandable step timeline with a sticky step bar, margin notes anchored to their lines, the Outcome with completion.
   Learner facts (PLAYBOOK-8): a task is complete or not; a step's applicability question may be answered (it shows or hides
   that step's work and the criteria tied to it, never progress). Progress counts the required journey only (PLAYBOOK-9).
   Learner state: localStorage "peb-playbook:<id>" = { v: 2, complete, answers, pending, items, practice, at, ver, sections, paths } (contract
   section 4; v1 is migrated; in memory when storage is unavailable). ver: each completed task's material fingerprint (task.fp)
   when it was completed; a completed task whose fingerprint changed since (a refinement changed what it configures) is
   offered for review and not counted as complete until the learner marks it again or keeps it. Guided practice opens over the page (contract section 5).
   Settle signal for the browser check: window.PlaybookRuntime.settled. */
(function () {
  'use strict';
  const P = window.PLAYBOOK || {}, BR = window.PLAYBOOK_BRAND || null, LK = window.PBLOOK;
  const root = document.documentElement;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------------------------------------------------------------- text and the instruction language (PLAYBOOK-16)
     {app:X} {nav:A > B} {btn:X} {field:X} {val:X} {opt:X} {see:X} {v:key} **concept** `code`; "?key:" shows an action only for
     the repeat items that have that key. Values to enter are the one interactive part: a click copies them. */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const TI = {
    app: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M1.75 5.75h12.5" stroke="currentColor" stroke-width="1.4"/><circle cx="3.9" cy="4.25" r=".6" fill="currentColor"/><circle cx="5.6" cy="4.25" r=".6" fill="currentColor"/></svg>',
    chev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    opt: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="2.6" fill="currentColor"/></svg>',
    see: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.4 6.4 11.4 12.8 4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    copy: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.25" y="5.25" width="8" height="8" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.75 3.25V3A1.25 1.25 0 0 0 9.5 1.75H4A1.25 1.25 0 0 0 2.75 3v5.5A1.25 1.25 0 0 0 4 9.75h.25" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    ok: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.4 6.4 11.4 12.8 4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const tVal = v => `<button type="button" class="t-val" data-copy="${esc(v)}" title="Copy “${esc(v)}”"><span class="t-v">${esc(v)}</span><span class="t-cp" aria-hidden="true">${TI.copy}</span><span class="t-ok" aria-hidden="true">${TI.ok}</span><span class="sr">, copy</span></button>`;
  const listJoin = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const KINDS = {
    app: x => `<span class="t-app">${TI.app}<span>${esc(x)}</span></span>`,
    // a service named inside another one (a list item, a value of a field): looks like a service, never changes where the work happens
    svc: x => `<span class="t-app t-svc">${TI.app}<span>${esc(x)}</span></span>`,
    ref: x => refHtml(x),
    nav: x => `<span class="t-nav">${x.split(/\s*>\s*/).map(p => `<span>${esc(p)}</span>`).join(`<i aria-label=" then ">${TI.chev}</i>`)}</span>`,
    btn: x => `<span class="t-btn">${x.split(/\s*>\s*/).map(esc).join(' <i aria-label=" then ">›</i> ')}</span>`,
    field: x => `<span class="t-field">${esc(x)}</span>`,
    val: x => tVal(x),
    opt: x => `<span class="t-opt">${TI.opt}<span>${esc(x)}</span></span>`,
    see: x => `<span class="t-see">${TI.see}<span>${esc(x)}</span></span>`
  };
  // implementation paths (PLAYBOOK-41): a line that starts with "?choice=option:" shows only on that path; a command action
  // ({ do, cmd, where, params }) reads as its "do" text wherever an action's text is needed
  const PATHRE = /^\?([a-z][a-z0-9-]*)=([a-z][a-z0-9-]*):\s*/i;
  const isCmd = a => !!a && typeof a === 'object' && !Array.isArray(a);
  const actTx = a => typeof a === 'string' ? a : isCmd(a) ? String(a.do == null ? '' : a.do) : '';
  // every leading path guard: "?runtime=new: ?agent-os=linux: …" holds when both hold
  const pathsOf = s => { let x = String(s == null ? '' : s), m; const out = []; while ((m = PATHRE.exec(x))) { out.push({ c: m[1], o: m[2] }); x = x.slice(m[0].length); } return out; };
  const unpath = s => { let x = String(s == null ? '' : s), m; while ((m = PATHRE.exec(x))) x = x.slice(m[0].length); return x; };
  const onPath = s => pathsOf(actTx(s)).every(p => !CHOICES[p.c] || (chOn(p.c) && pickOf(p.c) === p.o));
  const whenOn = x => { const w = x ? whenParse(x.when) : null; return !w || !CHOICES[w.c] || (chOn(w.c) && pickOf(w.c) === w.o); };
  const guard = s => { const m = /^\?([A-Za-z0-9_]+):/.exec(unpath(actTx(s))); return m ? m[1] : null; };
  const shows = (s, item) => { if (!onPath(s)) return false; const g = guard(s); return !g || !!(item && item[g] != null && item[g] !== ''); };
  function R(text, item) {
    const s = unpath(text).replace(/^\?[A-Za-z0-9_]+:/, '');
    return s.split(/(`[^`\n]+`|\{(?:app|svc|ref|nav|btn|field|val|opt|see|v):[^{}]+\})/).map(part => {
      if (/^`[^`\n]+`$/.test(part)) return '<code class="t-code">' + esc(part.slice(1, -1)) + '</code>';
      const m = /^\{(app|svc|ref|nav|btn|field|val|opt|see|v):([^{}]+)\}$/.exec(part);
      if (!m) return esc(part).replace(/\*\*(.+?)\*\*/g, '<b class="t-em">$1</b>');
      if (m[1] === 'v') { const v = item ? item[m[2].trim()] : null; if (v == null) return `<span class="t-slot">${esc(m[2])}</span>`; return Array.isArray(v) ? listJoin(v.map(tVal)) : tVal(v); }
      return KINDS[m[1]](m[2]);
    }).join('');
  }
  const plain = s => unpath(s).replace(/^\?[A-Za-z0-9_]+:/, '').replace(/\{ref:([^{}]+)\}/g, (m, x) => refOf(x).label).replace(/\{(?:app|svc|nav|btn|field|val|opt|see):([^{}]+)\}/g, '$1').replace(/\{v:([^{}]+)\}/g, '$1').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
  const paras = s => String(s == null ? '' : s).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  const has = v => Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== '';
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.t-val[data-copy],.cmd-copy[data-copy]'); if (!b) return;
    const v = b.dataset.copy, done = () => { b.classList.add('copied'); announceCopy('Copied'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('copied'), 1400); };
    const fallback=()=>{const range=document.createRange(), sel=getSelection(); range.selectNodeContents((b.closest(".cmd")||b).querySelector('.t-v')||b);sel.removeAllRanges();sel.addRange(range);
      try{if(document.execCommand('copy')){sel.removeAllRanges(); done();return}}catch(e){}
      announceCopy('Text selected. Press Ctrl+C or ⌘C to copy.');};
    try { navigator.clipboard.writeText(v).then(done,fallback); } catch (x) { fallback(); }
  });

  /* ---------------------------------------------------------------- icons */
  const sv = d => `<svg class="i" viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`;
  const st = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
  const ic = {
    chev: sv(`<path d="M6 3.5 10.5 8 6 12.5" ${st} stroke-width="1.6"/>`),
    down: sv(`<path d="M3.5 6 8 10.5 12.5 6" ${st} stroke-width="1.7"/>`),
    arrow: sv(`<path d="M3 8h9.5M8.5 4l4 4-4 4" ${st} stroke-width="1.6"/>`),
    back: sv(`<path d="M13 8H3.5M7.5 4l-4 4 4 4" ${st} stroke-width="1.6"/>`),
    clock: sv(`<circle cx="8" cy="8" r="6" ${st} stroke-width="1.4"/><path d="M8 4.8V8l2.2 1.4" ${st} stroke-width="1.4"/>`),
    people: sv(`<circle cx="6" cy="5.5" r="2.3" ${st} stroke-width="1.4"/><path d="M1.8 13c.5-2.3 2.2-3.5 4.2-3.5s3.7 1.2 4.2 3.5M10.6 3.4a2.2 2.2 0 0 1 0 4.2M12 9.7c1.2.5 2 1.6 2.3 3.3" ${st} stroke-width="1.4"/>`),
    window: sv(`<rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" ${st} stroke-width="1.4"/><path d="M1.75 5.75h12.5" ${st} stroke-width="1.4"/>`),
    pin: sv(`<path d="M8 14.25s4.25-4 4.25-7.5a4.25 4.25 0 0 0-8.5 0c0 3.5 4.25 7.5 4.25 7.5z" ${st} stroke-width="1.4"/><circle cx="8" cy="6.75" r="1.5" ${st} stroke-width="1.4"/>`),
    check: sv(`<path d="M3.2 8.4 6.4 11.4 12.8 4.8" ${st} stroke-width="2"/>`),
    checkc: sv(`<circle cx="8" cy="8" r="6.3" ${st} stroke-width="1.4"/><path d="M5.2 8.2 7.2 10.1 10.9 6.2" ${st} stroke-width="1.6"/>`),
    flag: sv(`<path d="M4 14V2.5M4 2.8h7.7l-1.6 2.9 1.6 2.9H4" ${st} stroke-width="1.6"/>`),
    org: sv(`<path d="M2 6.2 8 2.8l6 3.4M3 6.6v5.6M6.3 6.6v5.6M9.7 6.6v5.6M13 6.6v5.6M2 13.5h12" ${st} stroke-width="1.35"/>`),
    tag: sv(`<path d="M2.5 2.5h5.2l6 6-5.2 5.2-6-6Z" ${st} stroke-width="1.4"/><circle cx="5.4" cy="5.4" r="1" fill="currentColor"/>`),
    list: sv(`<path d="M2.5 4h11M2.5 8h11M2.5 12h7" ${st} stroke-width="1.6"/>`),
    prep: sv(`<path d="M3 3.5h10M3 8h10M3 12.5h6" ${st} stroke-width="1.5"/>`),
    x: sv(`<path d="M4 4l8 8M12 4l-8 8" ${st} stroke-width="1.7"/>`),
    side: sv(`<rect x="1.75" y="2.25" width="12.5" height="11.5" rx="2.2" ${st} stroke-width="1.4"/><path d="M6.25 2.5v11" ${st} stroke-width="1.4"/><path d="M3.6 5.3h1M3.6 7.4h1" ${st} stroke-width="1.3"/>`),
    look: sv(`<circle cx="8" cy="8" r="6.1" ${st} stroke-width="1.4"/><path d="M8 1.9a6.1 6.1 0 0 1 0 12.2Z" fill="currentColor"/>`),
    dots: sv(`<circle cx="3.4" cy="8" r="1.3" fill="currentColor"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="12.6" cy="8" r="1.3" fill="currentColor"/>`),
    sun: sv(`<circle cx="8" cy="8" r="2.8" ${st} stroke-width="1.4"/><path d="M8 1.6v1.3M8 13.1v1.3M1.6 8h1.3M13.1 8h1.3M3.5 3.5l.9.9M11.6 11.6l.9.9M3.5 12.5l.9-.9M11.6 4.4l.9-.9" ${st} stroke-width="1.4"/>`),
    moon: sv(`<path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z" ${st} stroke-width="1.4"/>`),
    monitor: sv(`<rect x="1.75" y="2.5" width="12.5" height="8.5" rx="1.6" ${st} stroke-width="1.4"/><path d="M5.5 13.6h5M8 11v2.6" ${st} stroke-width="1.4"/>`),
    reset: sv(`<path d="M2.8 7.8a5.2 5.2 0 1 0 1.6-3.7M2.6 2.4v2.9h2.9" ${st} stroke-width="1.5"/>`),
    read: sv(`<path d="M1.8 3.4c2.4-.6 4.4-.2 6.2 1.2 1.8-1.4 3.8-1.8 6.2-1.2v9.2c-2.4-.6-4.4-.2-6.2 1.2-1.8-1.4-3.8-1.8-6.2-1.2ZM8 4.6v9.2" ${st} stroke-width="1.35"/>`),
    stack: sv(`<path d="m8 2 6 3.2L8 8.4 2 5.2zM2 8.2l6 3.2 6-3.2M2 11l6 3.2 6-3.2" ${st} stroke-width="1.35"/>`),
    info: sv(`<circle cx="8" cy="8" r="6.3" ${st} stroke-width="1.4"/><path d="M8 7.3v3.6" ${st} stroke-width="1.6"/><circle cx="8" cy="5" r=".9" fill="currentColor"/>`),
    dash: sv(`<path d="M5 8h6" ${st} stroke-width="1.6"/>`),
    /* note kinds: why · tip · if it goes wrong · the scenario's voice */
    why: sv(`<circle cx="8" cy="8" r="6" ${st} stroke-width="1.4"/><circle cx="8" cy="8" r="2.3" fill="currentColor"/>`),
    tip: sv(`<path d="M8 1.6 9.5 6.5 14.4 8 9.5 9.5 8 14.4 6.5 9.5 1.6 8 6.5 6.5Z" fill="currentColor"/>`),
    warn: sv(`<path d="M8 2.2 14.3 13.3H1.7Z" ${st} stroke-width="1.45"/><path d="M8 6.6v3.1" ${st} stroke-width="1.6"/><circle cx="8" cy="11.5" r=".85" fill="currentColor"/>`),
    voice: sv(`<path d="M2.2 9.4c0-2.7 1.3-4.6 3.8-5.5l.5 1.1c-1.3.6-2 1.5-2.1 2.6h1.9v4.3H2.2Zm7 0c0-2.7 1.3-4.6 3.8-5.5l.5 1.1c-1.3.6-2 1.5-2.1 2.6h1.9v4.3H9.2Z" fill="currentColor"/>`)
  };
  /* the one glyph of guided practice: a miniature product window; the highlighted control carries the accent ("you act") */
  const SIM_ART = '<svg viewBox="0 0 64 46" aria-hidden="true"><rect x=".75" y=".75" width="62.5" height="44.5" rx="5.5" style="fill:var(--bg);stroke:var(--line-3)" stroke-width="1.5"/><path d="M1.5 9.25h61" style="stroke:var(--line-2)"/><circle cx="6" cy="5" r="1.4" style="fill:var(--line-3)"/><circle cx="10.5" cy="5" r="1.4" style="fill:var(--line-3)"/><circle cx="15" cy="5" r="1.4" style="fill:var(--line-3)"/><path d="M1.5 9.75h12.5V41.5a3 3 0 0 1-3 3H6a4.5 4.5 0 0 1-4.5-4.5Z" style="fill:var(--surface-3)"/><rect x="4.5" y="14" width="6.5" height="2" rx="1" style="fill:var(--line-3)"/><rect x="4.5" y="19" width="6.5" height="2" rx="1" style="fill:var(--line-3)"/><rect x="19" y="14" width="18" height="2.5" rx="1.25" style="fill:var(--line-2)"/><rect x="19" y="19.5" width="38" height="6" rx="1.5" style="fill:var(--bg);stroke:var(--line-3)"/><rect x="17.25" y="29.75" width="20.5" height="10.5" rx="3.5" fill="none" style="stroke:var(--acc-line)" stroke-width="1.5"/><rect x="19.5" y="32" width="16" height="6" rx="2" style="fill:var(--acc)"/><path d="M33.6 33.2v9.6l2.5-2.4 1.9 4 1.9-.9-1.9-3.9h3.5Z" style="fill:var(--ink);stroke:var(--bg)" stroke-width="1" stroke-linejoin="round"/></svg>';

  /* ---------------------------------------------------------------- the playbook as a model: numbers count what is part of
     this implementation; progress, phase counts, the homepage and every "next" count the required journey only */
  const SC = P.scenario || {}, ORGO = SC.organization || {}, ORG = ORGO.name || '';
  const POSS = ORG ? ORG + (/s$/i.test(ORG) ? '’' : '’s') : 'The scenario’s';
  const EX = SC.example_label || (ORG ? ORG + ' example' : 'Worked example');
  const CAST = {}; (SC.cast || []).forEach(c => { if (c && c.id) CAST[c.id] = c; });
  const cname = id => (CAST[id] || {}).name || id;
  const DL = P.deliverables || {};
  const PH = (P.phases || []).map(p => ({ ...p, na: p.applicable === false, list: [] }));
  let pn = 0; PH.forEach(p => { if (!p.na) p.n = ++pn; });
  const TK = {}, ORDER = [];
  PH.forEach(p => (p.tasks || []).forEach(id => {
    const t = (P.tasks || {})[id]; if (!t || TK[id]) return;
    const x = { ...t, id, ph: p, app: t.applicable !== false && !p.na, steps: Array.isArray(t.steps) ? t.steps.filter(s => s && s.id) : [] };
    if (!x.app) x.steps = [];
    TK[id] = x; ORDER.push(x); p.list.push(x);
  }));
  const INS = ORDER.filter(t => t.app);
  INS.forEach((t, i) => { t.num = i + 1; });
  const isReq = t => t.app && t.kind !== 'optional', isOpt = t => t.app && t.kind === 'optional';
  const REQ = ORDER.filter(isReq), OPT = ORDER.filter(isOpt);
  const SIDX = {}; INS.forEach(t => t.steps.forEach((s, i) => { SIDX[s.id] = { t, s, i }; }));
  const producer = {}; ORDER.forEach(t => (t.deliverables || []).forEach(d => { producer[d] = t; }));
  const fmtMin = m => !m ? '' : m < 60 ? `About ${m} min` : m % 60 ? `About ${Math.floor(m / 60)} h ${m % 60} min` : `About ${m / 60} h`;
  const words = n => ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] || String(n);
  const Words = n => { const w = words(n); return w.charAt(0).toUpperCase() + w.slice(1); };
  const delsOf = t => (t.deliverables || []).map(id => DL[id] && { ...DL[id], id }).filter(Boolean);
  const tipOf = s => s.tip == null ? null : typeof s.tip === 'string' ? { text: s.tip } : s.tip;
  // implementation choices (PLAYBOOK-41), declared by the task where the learner makes them; the learner's pick (ST.paths)
  // or, until they pick, the scenario's example
  const CHOICES = {}; INS.forEach(t => (Array.isArray(t.choices) ? t.choices : []).forEach(c => { if (c && c.id && Array.isArray(c.options) && c.options.length > 1 && !CHOICES[c.id]) CHOICES[c.id] = { ...c, task: t }; }));
  const optOf = (cid, oid) => (CHOICES[cid].options || []).find(o => o.id === oid);
  const whenParse = w => { const m = typeof w === 'string' ? /^([a-z][a-z0-9-]*)=([a-z][a-z0-9-]*)$/i.exec(w.trim()) : null; return m ? { c: m[1], o: m[2] } : null; };
  // the option a choice follows: the learner's own pick, else the pick of the choice it inherits (a second environment that is
  // the same as the first unless the learner says otherwise), else the scenario's example, shown as such until the learner chooses
  function pickOf(cid, seen = []) {
    const c = CHOICES[cid];
    if (ST.paths && optOf(cid, ST.paths[cid])) return ST.paths[cid];
    if (c.inherits && CHOICES[c.inherits] && !seen.includes(cid)) { const p = pickOf(c.inherits, [...seen, cid]); if (optOf(cid, p)) return p; }
    return optOf(cid, c.example) ? c.example : c.options[0].id;
  }
  // how the pick came about: 'own', 'inherited' or null (not chosen yet: the steps show the example's option, and say so)
  function pickHow(cid, seen = []) {
    const c = CHOICES[cid];
    if (ST.paths && optOf(cid, ST.paths[cid])) return 'own';
    if (c.inherits && CHOICES[c.inherits] && !seen.includes(cid) && pickHow(c.inherits, [...seen, cid]) && optOf(cid, pickOf(c.inherits))) return 'inherited';
    return null;
  }
  // a choice with "when" applies only on another choice's option; off the learner's path none of its lines show
  const chOn = (cid, d = 0) => { const w = whenParse(CHOICES[cid].when); return !w || !CHOICES[w.c] || d > 5 || (chOn(w.c, d + 1) && pickOf(w.c) === w.o); };
  const stepOff = s => !whenOn(s);   // a step on another implementation path (step "when")
  const verifyOf = s => (Array.isArray(s.verify) ? s.verify : s.verify == null ? [] : [s.verify]).filter(v => has(v) && onPath(v));
  const prereqsOf = x => (x.prerequisites || []).filter(whenOn);
  // the choices a step's lines or notes depend on, in the order they first appear
  function choicesOf(s) {
    const out = [], add = id => { if (CHOICES[id] && !out.includes(id)) out.push(id); };
    const scan = x => pathsOf(actTx(x)).forEach(p => add(p.c));
    paras(s.instruction).forEach(scan); (s.actions || []).forEach(scan); (Array.isArray(s.verify) ? s.verify : [s.verify]).forEach(scan);
    [s, ...(s.troubleshoot || []), tipOf(s), ...(s.prerequisites || []), s.decision, ...(s.alternatives || []), ...(s.more || [])].forEach(x => { const w = x && whenParse(x.when); if (w) add(w.c); });
    [...(s.place == null ? [] : [].concat(s.place)), ...(s.practice && s.practice.note != null ? [].concat(s.practice.note) : [])].forEach(scan);
    return out;
  }
  // the choices a task depends on: those of its steps and prerequisites, those it declares, and the choices they apply under
  function choicesOfTask(t) {
    const out = [], add = (id, d = 0) => { if (!CHOICES[id] || out.includes(id) || d > 5) return; const w = whenParse(CHOICES[id].when); if (w) add(w.c, d + 1); out.push(id); };
    (t.choices || []).forEach(c => c && add(c.id));
    (t.steps || []).forEach(s => choicesOf(s).forEach(id => add(id)));
    (t.prerequisites || []).forEach(p => { const w = whenParse(p && p.when); if (w) add(w.c); });
    return out;
  }
  // step presentation, derived: a decision, a workshop (guidance with several people), guidance, or work in the product
  const typeOf = (t, s) => s.decision ? 'decide' : s.kind === 'guidance' ? ((t.people || []).length >= 2 ? 'workshop' : 'guide') : s.kind === 'product' ? 'product' : 'technical';
  const repKey = r => r.key || 'name';
  const shortOf = s => s.short || s.title;   // the plan, the step bar and "next" lines use the short title
  const isLight = s => !!s.repeat && !(s.actions || []).map(actTx).concat(s.verify || []).some(a => /\{v:/.test(a));
  // the applications a task works in, from the {app:} markup of its steps
  const appsOf = t => { const out = []; for (const s of t.steps) for (const x of [s.instruction, ...(s.actions || []).map(actTx)]) for (const m of String(x || '').matchAll(/\{app:([^{}]+)\}/g)) if (!out.includes(m[1].trim())) out.push(m[1].trim()); return out; };

  /* ---------------------------------------------------------------- learner state v2 (contract section 4) */
  const KEY = 'peb-playbook:' + (P.id || 'playbook');
  let store = null; try { store = window.localStorage; store.getItem(KEY); } catch (e) { store = null; }
  const blank = () => ({ v: 2, complete: {}, answers: {}, pending: {}, items: {}, practice: {}, at: null, ver: {}, sections: {}, paths: {}, donePaths: {} });
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const PX = window.PLAYBOOK_PRACTICE || null;
  const PXOK = !!(PX && PX.guides && (PX.package === 'folder' ? !!PX.src : typeof DecompressionStream === 'function' && !!$('#pebpx')));
  const PG = PXOK ? PX.guides : {};
  function loadState() {
    let o = null; try { const raw = store && store.getItem(KEY); o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    const x = blank(); if (!o || typeof o !== 'object' || Array.isArray(o)) return x;
    if (o.complete && typeof o.complete === 'object') for (const [id, d] of Object.entries(o.complete)) if (TK[id] && TK[id].app && typeof d === 'string' && DAY.test(d)) x.complete[id] = d;
    if (o.answers && typeof o.answers === 'object') for (const [sid, a] of Object.entries(o.answers)) if (SIDX[sid] && SIDX[sid].s.applies && typeof a === 'boolean') x.answers[sid] = a;
    if (o.pending && typeof o.pending === 'object') for (const [tid, sid] of Object.entries(o.pending)) if (x.complete[tid] && SIDX[sid] && SIDX[sid].t.id === tid && x.answers[sid] === true) x.pending[tid] = sid;
    if (o.items && typeof o.items === 'object') for (const [sid, k] of Object.entries(o.items)) { const r = SIDX[sid] && SIDX[sid].s.repeat; if (r && (r.items || []).some(it => it[repKey(r)] === k)) x.items[sid] = k; }
    if (o.practice && typeof o.practice === 'object') for (const [g, r] of Object.entries(o.practice)) {
      if (!PG[g] || !r || typeof r !== 'object') continue;
      const y = { seen: Array.isArray(r.seen) ? r.seen.filter(n => Number.isInteger(n) && n >= 0) : [] };
      if (typeof r.at === 'string' && r.at) { y.at = r.at; y.num = Number.isInteger(r.num) ? r.num : 0; y.total = Number.isInteger(r.total) ? r.total : 0; }
      for (const k of ['done', 'last']) if (typeof r[k] === 'string' && DAY.test(r[k])) y[k] = r[k];
      x.practice[g] = y;
    }
    if (o.ver && typeof o.ver === 'object') for (const [id, f] of Object.entries(o.ver)) if (x.complete[id] && typeof f === 'string') x.ver[id] = f;
    if (o.paths && typeof o.paths === 'object') for (const [cid, oid] of Object.entries(o.paths)) if (CHOICES[cid] && optOf(cid, oid)) x.paths[cid] = oid;
    if (o.donePaths && typeof o.donePaths === 'object') for (const [tid, m] of Object.entries(o.donePaths)) if (x.complete[tid] && m && typeof m === 'object') { const y = {}; for (const [cid, oid] of Object.entries(m)) if (CHOICES[cid] && optOf(cid, oid)) y[cid] = oid; x.donePaths[tid] = y; }
    for (const [tid,key] of Object.entries(o.sections||{})) {
      if(TK[tid]?.app && (key==='before'||key==='outcome'||key==='closed'||SIDX[key]?.t.id===tid))x.sections[tid]=key;
    }
    if (o.at && typeof o.at === 'object' && TK[o.at.task]) x.at = { task: o.at.task, step: typeof o.at.step === 'string' && SIDX[o.at.step] && SIDX[o.at.step].t.id === o.at.task ? o.at.step : null, item: typeof o.at.item === 'string' ? o.at.item : undefined };
    return x;
  }
  let ST = loadState();
  const save = () => { try { if (store) store.setItem(KEY, JSON.stringify(ST)); } catch (e) { /* storage full or blocked: keep working in memory */ } };
  // completed tasks whose material content changed since they were completed (CHG: task id → completion date); a completion
  // from before fingerprints existed adopts the current one
  const CHG = {};
  (() => { let adopt = false; for (const id of Object.keys(ST.complete)) { const fp = TK[id] && TK[id].fp; if (!fp) continue; if (!ST.ver[id]) { ST.ver[id] = fp; adopt = true; } else if (ST.ver[id] !== fp) CHG[id] = ST.complete[id]; } if (adopt) save(); })();
  // a completed task remembers the options it was completed with; a later change of one of them asks the learner to keep or reopen it
  const picksOf = t => { const m = {}; for (const cid of choicesOfTask(t)) if (chOn(cid)) m[cid] = pickOf(cid); return m; };
  (() => { let adopt = false; for (const id of Object.keys(ST.complete)) if (!ST.donePaths[id] && TK[id]) { ST.donePaths[id] = picksOf(TK[id]); adopt = true; } if (adopt) save(); })();
  function pathChg(t) {
    if (!t || !ST.complete[t.id] || CHG[t.id]) return null;
    const was = ST.donePaths[t.id] || {}, out = [];
    for (const cid of choicesOfTask(t)) if (chOn(cid) && was[cid] && was[cid] !== pickOf(cid)) out.push({ cid, from: was[cid], to: pickOf(cid) });
    return out.length ? out : null;
  }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmtDate = d => { const m = DAY.exec(d || '') && d.split('-').map(Number); if (!m) return ''; return new Date(m[0], m[1] - 1, m[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const done = t => !!t && t.app && !!ST.complete[t.id] && !CHG[t.id];
  const nReq = () => REQ.filter(done).length, nOpt = () => OPT.filter(done).length;
  const allDone = () => REQ.length > 0 && nReq() === REQ.length;
  const answer = sid => ST.answers[sid] === true ? 'yes' : ST.answers[sid] === false ? 'no' : null;
  const applies = s => !s.applies || ST.answers[s.id] !== false;
  const nextReq = t => ORDER.slice(ORDER.indexOf(t) + 1).find(x => isReq(x)) || null;
  const firstTodo = () => REQ.find(t => !done(t)) || REQ[0] || INS[0] || null;

  /* ---------------------------------------------------------------- ui state */
  const ui = { view: null, task: null, open: null, lastOpen: {}, disc: {}, unsure: {}, phOpen: {}, chOpen: {}, back: null };
  try { ui.phOpen = JSON.parse(sessionStorage.getItem('peb-playbook-phases:' + P.id) || '{}') || {}; } catch (e) { ui.phOpen = {}; }
  const rem = () => parseFloat(getComputedStyle(root).fontSize);
  const hdrH = () => $('#top').getBoundingClientRect().height;
  const SB_H = () => 4.15 * rem();
  const narrow = () => innerWidth <= 900;
  const curT = () => ui.view === 'task' ? TK[ui.task] : null;

  /* ---------------------------------------------------------------- settle signal */
  const RT = window.PlaybookRuntime = { settled: false };
  let gen = 0, gliding = 0;
  function settleSoon() {
    RT.settled = false; const g = ++gen;
    const wait = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      if (g !== gen) return;
      if (gliding) return setTimeout(wait, 40);
      const a = document.getAnimations().filter(x => { const e = x.effect && x.effect.getComputedTiming(); return e && isFinite(e.endTime) && x.playState !== 'finished'; });
      Promise.all(a.map(x => x.finished.catch(() => {}))).then(() => { if (g !== gen) return; if (gliding) return wait(); RT.settled = !(pxS && !pxS.ready && !pxS.failed); });
    }));
    wait();
  }

  /* ---------------------------------------------------------------- appearance: theme, accent, sidebar; remembered per brand */
  const look = LK.look;
  function applyLook(animate) {
    if (!animate) root.classList.add('no-anim');
    LK.apply(); LK.save();
    if (!animate) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('no-anim')));
    navChrome(); settleSoon();
  }
  LK.darkQ.addEventListener && LK.darkQ.addEventListener('change', () => { if (look.theme === 'system') { applyLook(); if (popOpen && popOpen.p.id === 'look') renderLook(); } });
  function renderLook() {
    const a = LK.PRESETS.find(x => x.id === look.accent) || LK.PRESETS[0];
    $('#look').innerHTML = `<h2 class="pop-h">Appearance</h2>
      <p class="pop-l" id="lkT">Theme</p>
      <div class="seg" role="radiogroup" aria-labelledby="lkT">${[['light', 'Light', ic.sun], ['dark', 'Dark', ic.moon], ['system', 'System', ic.monitor]].map(([v, n, g]) =>
        `<button type="button" role="radio" aria-checked="${look.theme === v}" tabindex="${look.theme === v ? 0 : -1}" data-theme-set="${v}">${g}${n}</button>`).join('')}</div>
      <p class="pop-l" id="lkA">Accent <span>${esc(a.name)}</span></p>
      <div class="sws" role="radiogroup" aria-labelledby="lkA">${LK.PRESETS.map(x => { const r = LK.ramp(x.id);
        return `<button class="sw" type="button" role="radio" aria-checked="${x.id === look.accent}" tabindex="${x.id === look.accent ? 0 : -1}" aria-label="${esc(x.name)}" title="${esc(x.name)}" data-accent-set="${x.id}" style="--c-l:${r['--a-600']};--c-d:${r['--a-400']}">${ic.check}</button>`; }).join('')}</div>
      <div class="pop-row"><span id="lkS">Show the plan</span><kbd>[</kbd><button class="sw-t" type="button" role="switch" aria-checked="${look.nav}" aria-labelledby="lkS" data-nav-set="1"></button></div>
      <div class="pop-f"><button class="lk quiet" type="button" data-look-reset="1">Restore defaults</button></div>`;
  }
  /* popovers: one open at a time; Esc and outside clicks close them and return focus to their button */
  let popOpen = null;
  function openPop(id) {
    closePop();
    const p = $('#' + id), btn = id === 'look' ? $('#lookBtn') : $('#menuBtn');
    if (id === 'look') renderLook(); else renderMenu();
    p.hidden = false; btn.setAttribute('aria-expanded', 'true'); popOpen = { p, btn };
    const f = id === 'look' ? $('[aria-checked="true"]', p) : $('button', p); if (f) f.focus({preventScroll:true});
    settleSoon();
  }
  function closePop(refocus) { if (!popOpen) return false; popOpen.p.hidden = true; popOpen.btn.setAttribute('aria-expanded', 'false'); if (refocus) popOpen.btn.focus({preventScroll:true}); popOpen = null; settleSoon(); return true; }
  function renderMenu() {
    const markup = /\{(?:app|svc|nav|btn|field|val|opt|see|v):/.test(JSON.stringify(P.tasks || {}));   // How to read only when the playbook uses the instruction language
    $('#menu').innerHTML = `${markup ? `<button type="button" role="menuitem" data-howto="1">${ic.read}How to read instructions</button>` : ''}<button type="button" role="menuitem" data-alldel="1">${ic.stack}All deliverables</button>${NEXT.length ? `<button type="button" role="menuitem" data-whatsnext="1">${ic.arrow}What’s next</button>` : ''}<hr><button type="button" role="menuitem" data-askreset="1">${ic.reset}Reset progress…</button>`;
  }
  document.addEventListener('mousedown', e => { if (popOpen && !popOpen.p.contains(e.target) && !popOpen.btn.contains(e.target)) closePop(); });

  /* ---------------------------------------------------------------- header */
  if (BR && BR.logo) {
    $('#logo').src = BR.logo; $('#logo').alt = (BR.title || '') + ' · overview'; $('#brand').hidden = false; $('#hsep').hidden = false;
  }
  $('#pbTitle').textContent = P.title || '';
  $('#cbtn').innerHTML = ic.list + '<span>Contents</span>';
  $('#navBtn').innerHTML = ic.side; $('#lookBtn').innerHTML = ic.look; $('#menuBtn').innerHTML = ic.dots;
  $('#pxArt').innerHTML = SIM_ART; $('#pxOk').innerHTML = ic.check;
  function navChrome() {
    const on = look.nav;
    $('#navBtn').setAttribute('aria-expanded', String(on));
    $('#navBtn').setAttribute('aria-label', on ? 'Hide the plan' : 'Show the plan');
    $('#navBtn').title = (on ? 'Hide the plan' : 'Show the plan') + '   [';
    headerSub();
  }
  function headerSub() {
    const sub = $('#pbSub'); if (!sub) return;
    const base = (ORG ? ORG + ' · ' : '') + 'Implementation Playbook';
    if (look.nav || !ui.view) { sub.textContent = base; sub.className = ''; return; }
    if (ui.view === 'welcome') { sub.innerHTML = '<b>Overview</b>' + (ORG ? ' · ' + esc(ORG) : ''); sub.className = 'crumb'; return; }
    if (ui.view === 'deliverables' || ui.view === 'next') { sub.innerHTML = '<b>' + (ui.view === 'next' ? 'What’s next' : 'All deliverables') + '</b>' + (ORG ? ' · ' + esc(ORG) : ''); sub.className = 'crumb'; return; }
    const t = TK[ui.task]; const pos = t.app ? `Task ${t.num} of ${INS.length}` : 'Not in this plan';
    sub.innerHTML = `${esc(t.ph.title)} · <b>${pos}</b>`; sub.className = 'crumb';
  }
  function renderProgress() {
    const n = nReq(), N = REQ.length;
    const segs = N <= 12 ? REQ.map(t => `<i${done(t) ? ' class="on"' : ''}></i>`).join('') : Array.from({ length: 10 }, (_, i) => `<i${i < Math.round(n / Math.max(N, 1) * 10) ? ' class="on"' : ''}></i>`).join('');
    const what = OPT.length ? 'required tasks' : 'tasks';
    $('#prog').innerHTML = `<span><b>${n}</b> of ${N} ${what}</span><span class="segs" aria-hidden="true">${segs}</span>`;
    $('#prog').setAttribute('aria-label', `${n} of ${N} ${what} complete` + (OPT.length ? `; ${nOpt()} of ${OPT.length} optional tasks complete, not counted` : ''));
  }

  /* ---------------------------------------------------------------- the plan (sidebar): phases with their tasks; the selected task lists its parts */
  function resumePlace() { const a = ST.at; return a && TK[a.task] ? a : null; }
  function curPhase() {
    const t = curT(); if (t) return t.ph;
    const pl = resumePlace(); const x = pl ? TK[pl.task] : firstTodo(); return x ? x.ph : PH[0];
  }
  function phaseIsOpen(p) { const e = ui.phOpen[p.id]; return e != null ? e : p === curPhase(); }
  const stepNa = s => !applies(s) || stepOff(s);
  const hasBefore = t => !!(bringOf(t).length || prereqsOf(t).length || choicesOfTask(t).some(cid => chOn(cid)));
  function partsOf(t) {
    const p = [];
    if (hasBefore(t)) p.push({ key: 'before', m: ic.prep, title: 'Before you start', href: '#task=' + encodeURIComponent(t.id) });
    t.steps.forEach((s, i) => p.push({ key: s.id, m: i + 1, title: shortOf(s), na: stepNa(s), href: '#step=' + encodeURIComponent(s.id) }));
    p.push({ key: 'outcome', m: ic.flag, title: 'Outcome', href: '#step=' + encodeURIComponent(t.id + '.wrap') });
    return p;
  }
  const taskSub = t => !t.app ? 'Not in this plan' : t.kind === 'optional' ? 'Optional' : '';
  function renderPlan() {
    const cur = curT(), cp = curPhase();
    let h = `<div class="dr-h"><span>Contents</span><button class="dr-x" type="button" data-drawer="0" aria-label="Close contents">${ic.x}</button></div>`;
    h += `<a class="ovl" href="#welcome"${ui.view === 'welcome' ? ' aria-current="page"' : ''}><span class="ov-i" aria-hidden="true">${ic.org}</span><span><b>Overview</b>${ORG ? `<small>${esc(ORG)}</small>` : ''}</span></a>`;
    PH.forEach(p => {
      const rq = p.list.filter(isReq), nd = rq.filter(done).length;
      const open = phaseIsOpen(p), isCur = p === cp, full = rq.length > 0 && nd === rq.length;
      h += `<section class="ph${open ? ' open' : ''}${isCur ? ' cur' : ''}${full ? ' full' : ''}${p.na ? ' na' : ''}" data-ph="${esc(p.id)}">
        <h2 class="ph-h"><button class="ph-b" type="button" aria-expanded="${open}" aria-controls="phl-${esc(p.id)}" data-phase="${esc(p.id)}" title="${esc(p.title)}">
          <span class="ph-n" aria-hidden="true">${p.na ? "Excluded" : "Phase " + String(p.n).padStart(2,"0")}</span><span class="ph-t"><span class="sr">${p.na ? 'Not in this plan: ' : 'Phase ' + p.n + ': '}</span>${esc(p.title)}</span>
          <span class="ph-p" aria-hidden="true">${rq.length ? nd + ' / ' + rq.length : ''}</span><span class="sr">${rq.length ? ', ' + nd + ' of ' + rq.length + ' required tasks complete' : ''}</span><span class="ph-c" aria-hidden="true">${ic.chev}</span></button></h2>
        <div class="ph-body" id="phl-${esc(p.id)}"${open ? '' : ' inert'}><div class="ph-in"><ol class="tks">`;
      p.list.forEach(t => {
        const d = done(t), c = cur === t, na = !t.app, sub = taskSub(t);
        h += `<li class="tk${d ? ' done' : ''}${c ? ' cur' : ''}${na ? ' na' : ''}${isOpt(t) ? ' opt' : ''}" data-task="${esc(t.id)}"><a class="tk-a" href="#task=${encodeURIComponent(t.id)}" title="${esc(t.title)}"${c ? ' aria-current="page"' : ''}><span class="tk-n" aria-hidden="true">${d ? ic.check : na ? '' : String(t.num).padStart(2,'0')}</span><span class="tk-tx">${na?'':`<span class="sr">Task ${t.num}. </span>`}<span class="tk-t">${esc(t.title)}</span>${sub ? `<span class="tk-s">${esc(sub)}</span>` : ''}${d ? '<span class="sr"> (complete)</span>' : ''}</span></a>${c && !na ? partsHtml(t) : ''}</li>`;
      });
      h += '</ol></div></div></section>';
    });
    $('#plan').innerHTML = h;
    const sel = $('.tk.cur', $('#plan')) || $('.ovl[aria-current]', $('#plan'));
    if (sel) keepInView(sel);
    $('#ttlN').textContent = cur ? cur.title : ui.view === 'deliverables' ? 'All deliverables' : ui.view === 'next' ? 'What’s next' : 'Overview';
    renderProgress(); headerSub();
  }
  function partsHtml(t) {
    return `<ol class="parts" aria-label="In this task">${partsOf(t).map(p => `<li><a class="pt${p.na ? ' na' : ''}" href="${p.href}" data-part="${esc(p.key)}" title="${esc(p.title)}"><span class="pt-m" aria-hidden="true">${p.m}</span><span class="pt-t">${typeof p.m === 'number' ? `<span class="sr">Step ${p.m}: </span>` : ''}${esc(p.title)}${p.na ? '<span class="sr"> (not part of your implementation)</span>' : ''}</span></a></li>`).join('')}</ol>`;
  }
  function keepInView(el) {
    const plan = $('#plan'), r = el.getBoundingClientRect(), pr = plan.getBoundingClientRect();
    if (!pr.height) return;
    if (r.top < pr.top + 8) plan.scrollTop += r.top - pr.top - 8;
    else if (r.bottom > pr.bottom - 8) plan.scrollTop += Math.min(r.bottom - pr.bottom + 8, r.top - pr.top - 8);
  }
  function togglePhase(pid) {
    const p = PH.find(x => x.id === pid); if (!p) return;
    const open = !phaseIsOpen(p);
    ui.phOpen[pid] = open; try { sessionStorage.setItem('peb-playbook-phases:' + P.id, JSON.stringify(ui.phOpen)); } catch (e) { /* session only */ }
    const sec = $(`.ph[data-ph="${CSS.escape(pid)}"]`), b = $('.ph-b', sec), body = $('.ph-body', sec);
    sec.classList.toggle('open', open); b.setAttribute('aria-expanded', open); body.inert = !open;
    settleSoon();
  }

  /* ---------------------------------------------------------------- the sidebar hides and returns; the reading place is kept */
  function placeAnchor() {
    const top = hdrH() + parseFloat(getComputedStyle(root).getPropertyValue('--sb') || 0) + 8;
    const cands = $$('#main .si-btn, #main .acts > li, #main .lead, #main .body-t, #main .th h1, #main .th-out, #main .pre, #main .tabs, #main .ck, #main .cont, #main .oc-h, #main .dw li, #main .ng, #main .rec, #main .sim, #main .gate-q, #main .chain > li, #main .hero, #main .journey, #main .dv-t');
    let best = null;
    for (const el of cands) { const r = el.getBoundingClientRect(); if (r.height && r.bottom > top && (!best || r.top < best.r.top)) best = { el, r }; }
    return best && { el: best.el, top: best.r.top };
  }
  function setNav(on) {
    if (narrow()) { on ? openDrawer() : closeDrawer(); return; }
    const a = placeAnchor();
    look.nav = on; applyLook(true);
    const t0 = performance.now(); gliding++;
    const hold = () => { if (a && a.el.isConnected) { const d = a.el.getBoundingClientRect().top - a.top; if (Math.abs(d) > .5) window.scrollBy(0, d); } layoutNotes(); if (performance.now() - t0 < 420) requestAnimationFrame(hold); else { gliding--; stickyBar(); spy(); settleSoon(); } };
    requestAnimationFrame(hold);
    if (on) setTimeout(() => { const sel = $('.tk.cur', $('#plan')); if (sel) keepInView(sel); }, 300);
  }

  /* ---------------------------------------------------------------- notes (why, tip, if it goes wrong, the scenario's voice),
     anchored to a line: why and tip to the lead (or the action "at"), troubleshooting to the check (or "at"), the scene to
     the first step's lead (or "at") */
  const NK = { y: ['why', 'Why it matters'], t: ['tip', 'Tip'], w: ['warn', 'If it goes wrong'], v: ['voice', ORG || 'The scenario'] };
  let noteSeq = 0;
  function note(kind, label, html) { return `<aside class="note note-${kind}" id="nt${++noteSeq}" data-k="${kind}" aria-label="${esc(label)}"><p class="nk">${ic[NK[kind][0]]}<span>${esc(label)}</span></p>${html}</aside>`; }
  const at = (n, def) => Number.isInteger(n) && n > 0 ? 'a' + (n - 1) : def;
  function notesFor(t, s) {
    const N = {}, add = (k, h) => (N[k] = N[k] || []).push(h);
    const chk = verifyOf(s).length ? 'check' : 'intro';
    if (t.steps[0] === s && t.scene && has(t.scene.text)) { const c = CAST[t.scene.person]; add(at(t.scene.at, 'intro'), note('v', ORG || 'The scenario', `<p class="q">“${esc(t.scene.text)}”</p>${c ? `<p class="by">${esc(c.name)}, ${esc(c.role)}</p>` : ''}`)); }
    if (has(s.why)) add('intro', note('y', 'Why it matters', `<p>${R(s.why)}</p>`));
    const tp = tipOf(s); if (tp && has(tp.text) && whenOn(tp)) add(at(tp.at, s.decision && !(s.actions || []).length ? 'question' : 'intro'), note('t', 'Tip', `<p>${R(tp.text)}</p>`));
    const cur = s.repeat && !isLight(s) ? (s.repeat.items[itemIndex(s)] || {})[repKey(s.repeat)] : null;
    const by = {}; (s.troubleshoot || []).forEach(x => {
      if (!whenOn(x) || (Array.isArray(x.items) && cur != null && !x.items.includes(cur))) return;
      const k = at(x.at, chk); (by[k] = by[k] || []).push(x); });
    Object.entries(by).forEach(([k, xs]) => add(k, note('w', 'If it goes wrong', xs.map(x => `<p><b>${esc(plain(x.problem))}</b> ${R(x.fix)}</p>`).join(''))));
    return N;
  }
  const take = (N, k) => { const h = (N[k] || []).join(''); delete N[k]; return h; };

  /* ---------------------------------------------------------------- instruction fragments */
  let copyTimer;
  function announceCopy(msg){
    let status=$('#copy-msg');
    if(!status){status=document.createElement('div');status.id='copy-msg';status.setAttribute('role','status');document.body.append(status)}
    status.hidden=false;status.textContent=msg;clearTimeout(copyTimer);copyTimer=setTimeout(()=>status.hidden=true,1900);
  }
  function actionText(a,item){
    a=unpath(a);const html=R(a,item);
    const fields=[...a.matchAll(/\{field:([^}]+)\} \{v:([^}]+)\}/g)];
    if(item && fields.length>=2 && /^(?:\?\w+: *)?Enter \{field:/.test(a) && a.replace(/\{field:[^}]+\} \{v:[^}]+\}/g,'').match(/^(?:\?\w+: *)?Enter [, ]*(?:and )?\.$/)){
      return 'Enter the following values.'+'<span class="field-pairs">'+fields.map(m=>'<span>'+R(m[0].replace('} {','}{'),item)+'</span>').join('')+'</span>';
    }
    return html.replace(/(<button type="button" class="t-val" data-copy="[^"]{52,}"[\s\S]*?<\/button>)\.?$/,v=>v.replace('class="t-val"','class="t-val block-val"').replace(/\.$/,''));
  }
  // a command action (PLAYBOOK-42): the command block with its copy button, the placeholders it declares highlighted, and what
  // each placeholder means
  function terminal(a) {
    const params = (Array.isArray(a.params) ? a.params : []).filter(p => p && has(p.name));
    const names = params.map(p => esc(p.name)).sort((x, y) => y.length - x.length);
    let example = esc(a.cmd);
    if (names.length) example = example.replace(new RegExp('(' + names.map(reEsc).join('|') + ')', 'g'), '<em>$1</em>');
    return '<span class="cmd"><span class="cmd-top">'+esc(a.where || '')+'<button type="button" class="cmd-copy" data-copy="'+esc(a.cmd)+'" aria-label="Copy command">'+TI.copy+' Copy</button></span><code class="t-v">'+example+'</code></span>'+
      (params.length?'<span class="cmd-info">'+params.map(p=>'<code>'+esc(p.name)+'</code><span>'+esc(p.means || '')+'</span>').join('')+'</span>':'');
  }

  function acts(list, item, N, cls) {
    const shown = list.map((a, i) => [a, i]).filter(([a]) => shows(a, item));
    if (N) list.forEach((a, i) => { if (!shows(a,item)) delete N['a'+i]; });
    return `<ol class="acts${cls ? ' ' + cls : ''}">${shown.map(([a, i]) => { const nh = N ? take(N, 'a' + i) : ''; return `<li${nh ? ' class="anc"' : ''}><span>${isCmd(a) && has(a.cmd) ? R(a.do, item)+terminal(a) : actionText(actTx(a), item)}</span>${nh}</li>`; }).join('')}</ol>`;
  }
  const checkLabel = (t, s) => ({ workshop: 'Agreed when', decide: 'Decided when', guide: 'Check', product: 'You should see', technical: 'You should see' })[typeOf(t, s)];
  const SEE_RUN = /\{see:[^{}]+\}(?:(?:,\s*(?:and\s+)?|\s+and\s+)\{see:[^{}]+\}){3,}/;
  function checkText(text,item){
    const t=unpath(text), m=SEE_RUN.exec(t);
    if(!m)return R(t,item);
    const before=t.slice(0,m.index), after=t.slice(m.index+m[0].length).replace(/\.\s*$/,'');
    return R(before+'the following'+after,item)+':'+'<span class="check-list">'+m[0].match(/\{see:[^{}]+\}/g).map(x=>R(x,item)).join('')+'</span>';
  }
  const checkBlock = (label, text, item, N) => { const nh = N ? take(N, 'check') : ''; const lines = (Array.isArray(text) ? text : [text]).filter(has); return `<div class="ck${nh ? ' anc' : ''}">${ic.checkc}<div><p class="lbl">${label}</p>${lines.map(x => `<p>${checkText(x, item)}</p>`).join('')}</div></div>${nh}`; };
  const scen = label => `<p class="sk">${ic.org}<span>${esc(label)}</span></p>`;
  const ngFigure = (kick, title, inner, cls) => `<figure class="ng${cls ? ' ' + cls : ''}"><figcaption class="ng-cap">${scen(kick)}${title ? `<span class="ttl2">${esc(title)}</span>` : ''}</figcaption>${inner}</figure>`;
  // a deliverable element whose step the learner answered No: the scenario's work, not part of the learner's implementation
  const off = x => x && x.step && SIDX[x.step] && answer(x.step) === 'no';
  const only = () => `<span class="only">${esc(ORG ? ORG + ' only' : 'Example only')}</span>`;
  function blockHtml(b, keep) {
    const els = (b.type === 'table' ? b.rows : b.type === 'text' ? [b] : b.items || []).filter(keep);
    if (!els.length) return '';
    if (b.type === 'text') return `<p class="rule${off(b) ? ' off' : ''}">${R(b.text)}${off(b) ? ' ' + only() : ''}</p>`;
    if (b.type === 'list') return `<ul class="bul">${els.map(x => `<li${off(x) ? ' class="off"' : ''}>${R(x.text)}${off(x) ? ' ' + only() : ''}</li>`).join('')}</ul>`;
    if (b.type === 'fields') return `<dl class="flds">${els.map(x => `<div${off(x) ? ' class="off"' : ''}><dt>${esc(x.label)}</dt><dd>${esc(x.value)}${off(x) ? ' ' + only() : ''}</dd></div>`).join('')}</dl>`;
    if (b.type === 'table') return `<div class="tw"><table><thead><tr>${(b.columns || []).map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${els.map(r => `<tr${off(r) ? ' class="off"' : ''}>${(r.cells || []).map((c, i) => `<td>${i === 0 ? '<b>' + esc(c) + '</b>' + (off(r) ? ' ' + only() : '') : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if (b.type === 'tree') {
      const ids = new Set(els.map(x => x.id)), kids = {}, tops = [];
      els.forEach(x => { if (x.parent != null && ids.has(x.parent)) (kids[x.parent] = kids[x.parent] || []).push(x); else tops.push(x); });
      const node = (x, depth) => {
        const chips = (x.attrs || []).filter(a => a.step).map(a => off(a) ? `<span class="lock off" title="${esc(a.label)}">${ic.tag}${esc(a.value)} · <i>${esc(ORG ? ORG + ' only' : 'Example only')}</i></span>` : `<span class="lock" title="${esc(a.label)}">${ic.tag}${esc(a.value)}</span>`).join('');
        const plainA = (x.attrs || []).filter(a => !a.step).map(a => `<span><small>${esc(a.label)}</small>${esc(a.value)}</span>`).join('');
        return `<div class="tn${depth ? ' child' : ''}${off(x) ? ' off' : ''}" style="--dp:${depth}"><div class="nm">${esc(x.label)}${x.kind ? `<span class="ty">${esc(x.kind)}</span>` : ''}${chips}${off(x) ? only() : ''}</div>${plainA ? `<div class="who">${plainA}</div>` : ''}</div>` + (kids[x.id] || []).map(c => node(c, depth + 1)).join('');
      };
      return `<div class="tree">${tops.map(x => `<div>${node(x, 0)}</div>`).join('')}</div>`;
    }
    return '';
  }
  // a figure of deliverable blocks (keep: which elements); one block shows its title as the figure's title
  function blocksFigure(kick, title, blocks, keep, cls) {
    const parts = blocks.map(b => [b, blockHtml(b, keep)]).filter(x => x[1]);
    if (!parts.length) return '';
    if (parts.length === 1 && !title) return ngFigure(kick, parts[0][0].title, parts[0][1], cls);
    if (parts.length === 1) return ngFigure(kick, title || parts[0][0].title, parts[0][1], cls);
    return ngFigure(kick, title, parts.map(([b, h]) => `<div class="ng-sec">${b.title && b.title !== title ? `<h4>${esc(b.title)}</h4>` : ''}${h}</div>`).join(''), cls);
  }
  const elStep = x => x.step;
  // what a step adds to its task's deliverables: shown in the step (a decision's text elements explain the decision instead)
  function stepResult(t, s) {
    const blocks = delsOf(t).flatMap(d => d.blocks || []);
    const keep = x => elStep(x) === s.id && !(s.decision && x.type === 'text') || (x.attrs || []).some(a => a.step === s.id) && false;
    const mine = blocks.filter(b => (b.type === 'table' ? b.rows : b.type === 'text' ? [b] : b.items || []).some(keep));
    if (!mine.length) return '';
    return blocksFigure(typeOf(t, s) === 'workshop' ? POSS + ' agreed result — an example' : POSS + ' result — an example', '', mine, keep, 'in-step');
  }

  function prereq(p) {
    const mode = ui.disc[p.id] || null, id = 'pq-' + p.id;
    const how = `<button class="lk quiet" type="button" aria-expanded="${mode === 'how'}" aria-controls="${esc(id)}" data-disc="${esc(p.id)}|how">How to tell</button>`;
    const fix = p.setup ? `<button class="lk" type="button" aria-expanded="${mode === 'set'}" aria-controls="${esc(id)}" data-disc="${esc(p.id)}|set">Not yet? Set it up${ic.down}</button>`
      : p.missing ? `<button class="lk" type="button" aria-expanded="${mode === 'set'}" aria-controls="${esc(id)}" data-disc="${esc(p.id)}|set">Not yet?${ic.down}</button>` : '<span></span>';
    let more = '';
    if (mode === 'how') more = `<p>${R(p.check)}</p>${p.note ? `<p class="pn">${R(p.note)}</p>` : ''}`;
    else if (mode === 'set' && p.setup) {
      const s = p.setup;
      more = `<div class="su-h"><b>${esc(s.title)}</b><span>${fmtMin(s.minutes)} · ${esc(s.who)}</span></div>${(s.parts || []).map(pt => `<div class="su-part">${s.parts.length > 1 && pt.title ? `<p class="su-pt">${esc(pt.title)}</p>` : ''}${acts(pt.actions || [], null, null, 'sm')}${pt.check ? `<p class="su-ck">${ic.checkc}<span>${R(pt.check)}</span></p>` : ''}${pt.note ? `<p class="su-note">${R(pt.note)}</p>` : ''}</div>`).join('')}<div class="su-back"><button class="btn sec sm" type="button" data-disc="${esc(p.id)}|">${ic.check}Done, back to the list</button></div>`;
    } else if (mode === 'set') more = `<p>${R(p.missing)}</p>`;
    return `<div class="pq-line"><span class="pq-claim">${esc(p.title)}</span><span class="pq-acts">${how}${fix}</span></div><div class="pq-more" id="${esc(id)}"${more ? '' : ' hidden'}>${more}</div>`;
  }

  /* ---------------------------------------------------------------- what a step is and where it happens (PLAYBOOK-46, -47) */
  const asv = d => `<svg class="i" viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`;
  const ACT = {
    assess: ['Assess', asv(`<circle cx="7" cy="7" r="4.4" ${st} stroke-width="1.4"/><path d="m10.3 10.3 3.3 3.3" ${st} stroke-width="1.5"/>`)],
    design: ['Design', asv(`<path d="M2.8 13.2l.6-2.8 7.2-7.2a1.5 1.5 0 0 1 2.1 2.1l-7.2 7.2Z" ${st} stroke-width="1.35"/><path d="m9.4 4.4 2.2 2.2" ${st} stroke-width="1.35"/>`)],
    configure: ['Configure', asv(`<path d="M2.5 4.5h5M10.5 4.5h3M2.5 11.5h2M7.5 11.5h6" ${st} stroke-width="1.4"/><circle cx="9" cy="4.5" r="1.5" ${st} stroke-width="1.35"/><circle cx="6" cy="11.5" r="1.5" ${st} stroke-width="1.35"/>`)],
    setup: ['Technical setup', asv(`<rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" ${st} stroke-width="1.35"/><path d="m4.6 6.3 2 1.7-2 1.7M8.2 10h3.2" ${st} stroke-width="1.35"/>`)],
    validate: ['Validate', asv(`<path d="M8 1.9 13 3.8v3.7c0 3-2.1 5.4-5 6.6-2.9-1.2-5-3.6-5-6.6V3.8Z" ${st} stroke-width="1.35"/><path d="M5.6 8 7.3 9.6 10.5 6.4" ${st} stroke-width="1.45"/>`)],
    operate: ['Operate', asv(`<path d="M13 6.2A5.2 5.2 0 0 0 3.6 5M3 9.8A5.2 5.2 0 0 0 12.4 11" ${st} stroke-width="1.4"/><path d="M3.4 2.6v2.6H6M12.6 13.4v-2.6H10" ${st} stroke-width="1.4"/>`)]
  };
  const actHtml = s => { const a = ACT[s.activity]; return a ? `<span class="act" data-act="${esc(s.activity)}" title="${a[0]}">${a[1]}<span class="act-l">${a[0]}</span></span>` : ''; };
  function placeHtml(s) {
    const line = (s.place == null ? [] : [].concat(s.place)).find(x => has(x) && onPath(x));
    if (!line) return '';
    const segs = unpath(line).split(/\s+>\s+/);
    return `<p class="where"><span class="sr">Where you work: </span>${ic.pin}<span class="wh">${segs.map(x => `<span>${R(x)}</span>`).join(`<i aria-hidden="true">${ic.chev}</i>`)}</span></p>`;
  }
  // a table or list in a step (a decision table, an access matrix, a checklist): cells use the instruction language
  function stepBlock(b) {
    if (!b || typeof b !== 'object') return '';
    const cap = has(b.title) ? `<figcaption class="sb-cap">${esc(b.title)}</figcaption>` : '';
    const cells = r => Array.isArray(r) ? r : (r && r.cells) || [];
    if (b.type === 'table') return `<figure class="st-b">${cap}<div class="tw"><table><thead><tr>${(b.columns || []).map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${(b.rows || []).map(r => `<tr>${cells(r).map(c => `<td>${R(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></figure>`;
    if (b.type === 'list') return `<figure class="st-b">${cap}<ul class="bul">${(b.items || []).filter(x => has(x) && onPath(x)).map(x => `<li>${R(x)}</li>`).join('')}</ul></figure>`;
    return '';
  }
  // deeper explanations: collapsed, titled by what the learner will learn (PLAYBOOK-45)
  function moreHtml(list, cls) {
    const xs = (Array.isArray(list) ? list : []).filter(m => m && has(m.title) && has(m.text) && whenOn(m));
    if (!xs.length) return '';
    return `<div class="mores${cls ? ' ' + cls : ''}">${xs.map(m => `<details class="more"><summary><span class="more-i" aria-hidden="true">${ic.read}</span><span class="more-t">${esc(m.title)}</span><span class="more-c" aria-hidden="true">${ic.chev}</span></summary><div class="more-b">${paras(m.text).filter(onPath).map(x => `<p>${R(x)}</p>`).join('')}${(m.blocks || []).map(stepBlock).join('')}</div></details>`).join('')}</div>`;
  }
  // cross-references (PLAYBOOK-48): {ref:ID} or {ref:ID|text}, ID a task, a step or a deliverable; the learner reads titles, never ids
  function refOf(x) {
    const i = x.indexOf('|'), id = (i < 0 ? x : x.slice(0, i)).trim(), text = i < 0 ? '' : x.slice(i + 1).trim();
    if (SIDX[id]) { const r = SIDX[id]; return { href: '#step=' + encodeURIComponent(id), label: text || r.s.title, tip: 'Step ' + (r.i + 1) + ' of task ' + r.t.num + ', ' + r.t.title }; }
    const sm = /^(.+)\.s\d+$/.exec(id), tid = TK[id] ? id : sm && TK[sm[1]] ? sm[1] : null;
    if (tid) { const t = TK[tid]; return t.app ? { href: '#task=' + encodeURIComponent(tid), label: text || t.title, tip: 'Task ' + t.num } : { href: '#task=' + encodeURIComponent(tid), label: text || t.title, tip: 'Not part of this plan', na: true }; }
    if (DL[id]) { const t = TK[DL[id].task]; return t && t.app ? { href: '#step=' + encodeURIComponent(t.id + '.wrap'), label: text || DL[id].title, tip: 'The outcome of task ' + t.num + ', ' + t.title } : { label: text || DL[id].title, na: true }; }
    return { label: text || id };
  }
  function refHtml(x) {
    const r = refOf(x), na = r.na ? ' <span class="xref-na">(not part of this plan)</span>' : '';
    return r.href ? `<a class="xref" href="${r.href}" data-xref="1" title="${esc(r.tip)}">${esc(r.label)}</a>${na}` : esc(r.label) + na;
  }

  /* ---------------------------------------------------------------- guided practice: the strip in a step */
  const prOf = s => s && s.practice && PG[s.practice.guide] && (PG[s.practice.guide].chapters || []).length ? s.practice : null;
  const pnote = p => (p.note == null ? [] : [].concat(p.note)).filter(x => has(x) && onPath(x)).map(unpath).join(' ');
  const pathNote2 = p => (p.note == null ? [] : [].concat(p.note)).filter(x => has(x) && PATHRE.test(x) && onPath(x)).map(unpath).join(' ');
  const recOf = g => ST.practice[g] || null;
  const normV = s => plain(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // the simulation's example values against the scenario: shared with the worked example, or the simulation's own
  function valuesOf(t, s, g) {
    const hay = []; const walk = v => { if (typeof v === 'string') hay.push(normV(v)); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
    walk(delsOf(t).map(d => d.blocks)); if (s.repeat) walk(s.repeat.items);
    const inEx = v => { const n = normV(v); if (n.length < 2) return false; const re = new RegExp('(^|[^a-z0-9])' + reEsc(n) + '($|[^a-z0-9])'); return hay.some(x => x === n || (n.length >= 4 && re.test(x))); };
    const shared = [], own = []; for (const v of g.examples || []) (inEx(v) ? shared : own).push(v);
    return { shared, own };
  }
  // which values the simulation uses: one short line for the card; the bar adds the author's note or the simulation's own values
  function simValues(t, s, long) {
    const p = s.practice, g = PG[p.guide], ex = g.examples || [];
    if (!ex.length) return long ? plain(pnote(p)) : '';
    const v = valuesOf(t, s, g);
    let txt = '';
    if (s.repeat) {
      const key = repKey(s.repeat), exn = ex.map(normV); let best = null, bn = 0;
      for (const it of s.repeat.items || []) { const vals = Object.values(it).flat().map(normV); const n = vals.filter(x => exn.includes(x)).length; if (n > bn) { bn = n; best = it; } }
      if (best) txt = `Uses ${best[key]}’s values`;
    }
    if (!txt) txt = !v.own.length ? `Uses the same values as the ${EX}` : v.shared.length ? `Shares ${listJoin(v.shared.slice(0, 2))} with the ${EX}` : 'Uses sample values of its own';
    if (!long) return txt + ((v.own.length && (s.repeat || v.shared.length)) || has(pnote(p)) ? '; some names in the simulated environment differ.' : '.');   // the details (own values, the note) are in the practice bar
    const own = v.own.length && (s.repeat || v.shared.length) ? ` Its own values: ${listJoin(v.own.slice(0, 4))}${v.own.length > 4 ? ' and others' : ''}.` : '';
    return txt + '.' + (has(pnote(p)) ? ' ' + plain(pnote(p)) : own);
  }
  function simHtml(t, s) {
    const p = prOf(s); if (!p) return '';
    const g = PG[p.guide], r = recOf(p.guide), part = r && r.at && r.num > 1 ? r : null;
    const meta = [];
    if (r && r.done) meta.push(`<span class="pr">${ic.check}Practised on ${fmtDate(r.done)}</span>`);
    meta.push([g.steps ? g.steps + ' steps' : '', g.minutes ? 'about ' + g.minutes + ' min' : ''].filter(Boolean).join(' · '));
    let act;
    if (part) act = `<button class="btn" type="button" data-practice="${esc(s.id)}|resume">Continue · step ${part.num} of ${part.total}</button><button class="lk quiet" type="button" data-practice="${esc(s.id)}|fresh">Start over</button>`;
    else if (r && r.done) act = `<button class="btn sec" type="button" data-practice="${esc(s.id)}|fresh">Practise again</button>`;
    else act = `<button class="btn" type="button" data-practice="${esc(s.id)}|fresh">Start the simulation</button>`;
    return `<div class="sim" id="sim-${esc(s.id)}"><span class="sim-art">${SIM_ART}</span><div><p class="sim-t"${has(p.why) ? ` title="${esc(plain(p.why))}"` : ''}>Try it in the simulation <span>· ${esc(g.title)}</span></p><p class="sim-m">${meta.filter(Boolean).join(' · ')}. ${esc(simValues(t, s))}</p>${pathNote2(p) ? `<p class="sim-n">${ic.info}<span>${R(pathNote2(p))}</span></p>` : ''}</div><div class="sim-a">${act}</div></div>`;
  }

  /* ---------------------------------------------------------------- the procedure; repeat items are the tabs of the panel they control */
  // two columns for 2, 4 and 8 items, otherwise three; four in a wide panel when they fill rows of four (or leave one gap)
  const tabCols = n => `data-cols="${n === 2 || (n % 4 === 0 && n <= 8) ? 2 : 3}"${n >= 4 && (n % 4 === 0 || n % 4 === 3) ? ' data-wide="4"' : ''}`;
  function itemIndex(s) { const r = s.repeat, k = ST.items[s.id]; const i = (r.items || []).findIndex(x => x[repKey(r)] === k); return i < 0 ? 0 : i; }
  const subOf = (r, x) => r.sub ? String(r.sub).replace(/\{([A-Za-z0-9_]+)\}/g, (m, k) => x[k] == null ? '' : plain(Array.isArray(x[k]) ? listJoin(x[k]) : x[k])).trim() : '';
  function procLabel(t, s) { const ty = typeOf(t, s); return ty === 'workshop' ? 'Agenda' : ty === 'decide' ? (s.kind === 'product' ? 'Then set it in the product' : 'Then') : ty === 'product' ? 'In the product' : ty === 'technical' ? 'How' : 'What to do'; }
  function procedure(t, s, N) {
    const r = s.repeat;
    if (r && !isLight(s)) {
      const k = itemIndex(s), key = repKey(r);
      const lead = r.lead || `Do this for each ${r.noun}${r.from ? ' of ' + r.from : ''}${r.order ? ', ' + r.order : ''}.`;
      const tabs = r.items.map((x, i) => { const sb = subOf(r, x); return `<button class="tab" type="button" role="tab" id="tab-${esc(s.id)}-${i}" aria-selected="${i === k}" aria-controls="panel-${esc(s.id)}" tabindex="${i === k ? 0 : -1}" data-item="${esc(s.id)}|${i}"><span class="o" aria-hidden="true">${i + 1}</span><span class="tx"><span class="nm">${esc(plain(x[key]))}</span>${sb ? `<span class="sub">${esc(sb)}</span>` : ''}</span></button>`; }).join('');
      return `<div class="proc" id="proc-${esc(s.id)}"><p class="rp-lead">${esc(lead)}</p><div class="tabs" ${tabCols(r.items.length)} role="tablist" aria-label="${esc(r.noun)}">${tabs}</div><div class="panel acts-wrap" id="panel-${esc(s.id)}" role="tabpanel" aria-labelledby="tab-${esc(s.id)}-${k}" tabindex="-1">${panelBody(t, s, N)}</div></div>`;
    }
    const light = r ? `<p class="light-rp">On each ${esc(r.noun)} in turn: ${r.items.map(x => `<b>${esc(plain(x[repKey(r)]))}</b>`).join(', then ')}.</p>` : '';
    const nh = take(N, 'proc');
    return `<div class="proc acts-wrap" id="proc-${esc(s.id)}" tabindex="-1"><div class="sec-h"><h3 class="lbl">${procLabel(t, s)}</h3></div>${nh}${light}${acts(s.actions, null, N)}</div>`;
  }
  function panelBody(t, s, N) {
    N = N || notesFor(t, s);
    const r = s.repeat, key = repKey(r), k = itemIndex(s), item = r.items[k], nx = r.items[k + 1];
    const list = acts(s.actions, item, N);
    const vs = verifyOf(s), chk = vs.length ? checkBlock(checkLabel(t, s), vs, item, N) : '';
    const i = t.steps.indexOf(s), nxStep = t.steps[i + 1];
    const stepCont = nxStep ? `Continue to step ${i + 2}` : 'Continue to the outcome';
    const stepTarget = nxStep ? `data-open="${esc(nxStep.id)}" data-cont="1"` : 'data-goto="outcome"';
    let cont;
    if (nx) cont = `<div class="cont"><button class="btn" type="button" data-item="${esc(s.id)}|${k + 1}" data-next="1">Next ${esc(r.noun)}: ${esc(plain(nx[key]))}${ic.arrow}</button><span class="nx">${esc(r.done || 'All done?')} <button class="linkbtn tall" type="button" ${stepTarget}>${stepCont}</button></span></div>`;
    else cont = `<div class="cont"><span class="last">${r.items.length > 1 ? `${esc(plain(item[key]))} is the last ${esc(r.noun)}.` : ''}</span><button class="btn" type="button" ${stepTarget}>${stepCont}${ic.arrow}</button>${nxStep ? `<span class="nx">${esc(shortOf(nxStep))}</span>` : ''}</div>`;
    return list + chk + cont;
  }
  function stepCont(t, s) {
    if (s.repeat && !isLight(s) && applies(s)) return '';
    const i = t.steps.indexOf(s), nx = t.steps[i + 1];
    if (nx) return `<div class="cont"><button class="btn" type="button" data-open="${esc(nx.id)}" data-cont="1">Continue to step ${i + 2}${ic.arrow}</button><span class="nx">${esc(shortOf(nx))}</span></div>`;
    return `<div class="cont"><button class="btn" type="button" data-goto="outcome">Continue to the outcome${ic.arrow}</button></div>`;
  }

  /* ---------------------------------------------------------------- a step's body */
  const changedHtml = t => `<div class="notice" role="status">${ic.info}<p>You marked this task complete on ${fmtDate(CHG[t.id])}. It has changed since: review the updated steps, then mark it complete again.</p><div class="na-a"><button class="btn sec sm" type="button" data-keepchg="1">It is still complete</button></div></div>`;
  const noticeHtml = () => `<div class="notice" role="status">${ic.info}<p>This task is marked complete. Your answer adds this step to it.</p><div class="na-a"><button class="btn sec sm" type="button" data-reopen="1">Reopen the task</button><button class="lk quiet" type="button" data-keep="1">Keep it complete</button></div></div>`;
  function gateHtml(t, s) {
    const w = s.applies, a = answer(s.id);
    const nt = ST.pending[t.id] === s.id ? noticeHtml() : '';
    if (a === 'yes') return `<p class="gate-a"><span>${esc(w.label ? w.label + ':' : w.question)}</span><b>Yes</b><button class="lk" type="button" data-scope="${esc(s.id)}|">Change</button></p>${nt}`;
    const un = !!ui.unsure[s.id];
    const ex = w.example || {};
    return `<div class="gate"><h3 class="gate-q">${esc(w.question)}</h3><p class="gate-s">${R(w.means)}</p>
      <div class="yn" role="group" aria-label="Your answer"><button class="ans" type="button" aria-pressed="${a === 'yes'}" data-scope="${esc(s.id)}|yes">Yes</button><button class="ans" type="button" aria-pressed="${a === 'no'}" data-scope="${esc(s.id)}|no">No</button>${w.unsure ? `<button class="lk quiet" type="button" aria-expanded="${un}" aria-controls="un-${esc(s.id)}" data-unsure="${esc(s.id)}">Not sure?</button>` : ''}</div>
      ${w.unsure ? `<p class="unsure" id="un-${esc(s.id)}"${un ? '' : ' hidden'}>${R(w.unsure)}</p>` : ''}
      ${has(ex.text) ? `<p class="gate-ng">${ic.org}<span><span class="sg">${esc(ORG || EX)}:</span> ${ex.answer ? 'yes' : 'no'} — ${R(ex.text)}</span></p>` : ''}</div>`;
  }
  function decisionHtml(t, s, N) {
    const d = s.decision, alts = s.alternatives || [], ch = d.choice - 1, nQ = take(N, 'question');
    const why = delsOf(t).flatMap(x => x.blocks || []).filter(b => b.type === 'text' && b.step === s.id).map(b => b.text).join(' ');
    const by = CAST[d.by];
    return `<div class="rec"><div class="rec-q${nQ ? ' anc' : ''}"><p class="kick">The question</p><h3>${esc(d.question)}</h3></div>${nQ}
      <ol class="rec-o" aria-label="Options">${alts.map((o, i) => `<li class="${i === ch ? 'ch' : ''}"><span class="t">${esc(o.title)}</span>${o.recommended ? '<span class="mark">Recommended</span>' : ''}<p>${R(o.text)}</p></li>`).join('')}</ol>
      ${alts[ch] ? `<div class="rec-d">${scen(POSS + ' decision')}<p class="txt"><b>${esc(alts[ch].title)}.</b> ${esc(why)}</p>${by ? `<p class="by">Decided by <b>${esc(by.name)}</b>, ${esc(by.role.charAt(0).toLowerCase() + by.role.slice(1))}</p>` : ''}</div>` : ''}</div>`;
  }
  // the learner's implementation path (PLAYBOOK-41): one choice for the whole playbook, offered where a step depends on it
  function pathNote(t, s) {
    const cs = choicesOf(s).filter(cid => chOn(cid)); if (!cs.length) return '';
    const labels = cs.map(cid => '<b>' + esc(optOf(cid, pickOf(cid)).label) + '</b>').join(' · '), unset = cs.some(cid => !pickHow(cid));
    return `<p class="pathnote${unset ? ' unset' : ''}">${ic.tag}<span>${unset ? `Showing ${esc(POSS)} example: ${labels}.` : `Following your ${cs.length > 1 ? 'choices' : 'choice'}: ${labels}.`} <button class="linkbtn" type="button" data-chchange="${esc(cs.find(cid => !pickHow(cid)) || cs[0])}">${unset ? 'Choose yours' : 'Change'}</button></span></p>`;
  }
  // the choices of a task, in Before you start: a question, the options with when each fits; a choice already made reads as a line
  function choiceHtml(t, cid) {
    const c = CHOICES[cid], how = pickHow(cid), pick = pickOf(cid), open = !how || !!ui.chOpen[cid], qid = 'chq-' + cid, ex = optOf(cid, c.example);
    const par = c.inherits && CHOICES[c.inherits];
    const status = how === 'own' ? `Your choice: <b>${esc(optOf(cid, pick).label)}</b>${c.task !== t ? ` <small>· made in task ${c.task.num}</small>` : ''}`
      : how === 'inherited' ? `<b>${esc(optOf(cid, pick).label)}</b>, as you chose for “${esc(par.question)}”${par.task !== t ? ` <small>· task ${par.task.num}</small>` : ''}. Choose here only if this one differs.`
      : `${ex ? esc(POSS.charAt(0).toUpperCase() + POSS.slice(1)) + ' example uses <b>' + esc(ex.label) + '</b>. ' : ''}Choose yours: every step, note and check that depends on it follows your choice.`;
    const opts = open ? `<div class="ch-o" role="radiogroup" aria-labelledby="${esc(qid)}">${c.options.map((o, i) => { const on = !!how && o.id === pick; return `<button class="path" type="button" role="radio" aria-checked="${on}" tabindex="${on || (!how && i === 0) ? 0 : -1}" data-path="${esc(cid)}|${esc(o.id)}"><span class="path-r" aria-hidden="true"></span><span class="path-t"><span class="path-l">${esc(o.label)}</span>${has(o.text) ? `<small>${esc(o.text)}</small>` : ''}</span></button>`; }).join('')}</div>` : '';
    return `<div class="ch${open ? ' open' : ''}" id="ch-${esc(cid)}" role="group" aria-labelledby="${esc(qid)}"><p class="ch-q" id="${esc(qid)}">${esc(c.question)}</p>${has(c.why) && open ? `<p class="ch-why">${esc(c.why)}</p>` : ''}${opts}<p class="ch-s">${status}${how && !open ? ` <button class="linkbtn" type="button" data-chopen="${esc(cid)}">Change</button>` : ''}</p></div>`;
  }
  // completed tasks a choice change affects (each shows what differs and asks to keep or reopen)
  function affHtml(t, cs) {
    const xs = INS.filter(x => x !== t && pathChg(x) && pathChg(x).some(y => cs.includes(y.cid)));
    return xs.length ? `<p class="ch-aff">${ic.info}<span>Your change affects ${xs.length === 1 ? 'a completed task' : words(xs.length) + ' completed tasks'}: ${xs.map(x => `<a class="linkbtn" href="#step=${encodeURIComponent(x.id + '.wrap')}">task ${x.num}, ${esc(x.title)}</a>`).join('; ')}. Each one shows what differs and asks whether it is still complete.</span></p>` : '';
  }
  function pathChgHtml(t) {
    const ch = pathChg(t); if (!ch) return '';
    const lab = (cid, oid) => esc((optOf(cid, oid) || {}).label || oid);
    const ns = t.steps.map((s, i) => [s, i + 1]).filter(([s]) => choicesOf(s).some(c => ch.some(x => x.cid === c)) || (whenParse(s.when) && ch.some(x => x.cid === whenParse(s.when).c))).map(x => x[1]);
    return `<div class="notice" role="status">${ic.info}<p>You completed this task with ${listJoin(ch.map(x => '<b>' + lab(x.cid, x.from) + '</b>'))}; you now follow ${listJoin(ch.map(x => '<b>' + lab(x.cid, x.to) + '</b>'))}. ${ns.length ? (ns.length === 1 ? 'Step ' + ns[0] + ' differs' : 'Steps ' + listJoin(ns.map(String)) + ' differ') + ' on your new path: review ' + (ns.length === 1 ? 'it' : 'them') + ', then' : 'Then'} keep the task complete or reopen it.</p><div class="na-a"><button class="btn sec sm" type="button" data-pathreopen="1">Reopen the task</button><button class="lk quiet" type="button" data-pathkeep="1">Keep it complete</button></div></div>`;
  }
  function pathsHtml(s, cid) {
    const c = CHOICES[cid], pick = pickOf(cid), mine = !!(ST.paths && ST.paths[cid]), ex = optOf(cid, c.example);
    const qid = 'pathq-' + s.id + '-' + cid;
    return `<div class="paths" role="group" aria-labelledby="${esc(qid)}"><p class="paths-q" id="${esc(qid)}">${esc(c.question)}</p>
      <div class="paths-o" role="radiogroup" aria-labelledby="${esc(qid)}">${c.options.map(o => `<button class="path" type="button" role="radio" aria-checked="${o.id === pick}" tabindex="${o.id === pick ? 0 : -1}" data-path="${esc(cid)}|${esc(o.id)}"><span class="path-r" aria-hidden="true"></span><span>${esc(o.label)}</span></button>`).join('')}</div>
      <p class="paths-s">${mine ? `The steps follow your choice${c.task !== curT() ? `, made in task ${c.task.num}` : ''}. ${ex ? esc(POSS.charAt(0).toUpperCase() + POSS.slice(1)) + ' example uses ' + esc(ex.label) + '.' : ''}` : `${ex ? esc(POSS.charAt(0).toUpperCase() + POSS.slice(1)) + ' example uses ' + esc(ex.label) + '. ' : ''}Choose yours: every step that depends on it follows your choice.`}</p></div>`;
  }
  function stepBody(t, s) {
    const N = notesFor(t, s), ty = typeOf(t, s), ps = paras(s.instruction);
    let h = '';
    if (s.applies) {
      h += gateHtml(t, s);
      const a = answer(s.id);
      if (a !== 'yes') {
        if (a === 'no') h += `<p class="skipped">Not part of your implementation: nothing to do in this step, and the outcome does not ask for it.</p>` + stepCont(t, s);
        return h;
      }
    }
    if (stepOff(s)) {
      const w = whenParse(s.when), c = CHOICES[w.c];
      return h + placeHtml(s) + `<p class="lead">${R(ps[0] || '')}</p><p class="skipped">Not on your path: it applies only when you choose <b>${esc((optOf(w.c, w.o) || {}).label || w.o)}</b> for “${esc(c.question)}” You chose <b>${esc(optOf(w.c, pickOf(w.c)).label)}</b>. <button class="linkbtn" type="button" data-chchange="${esc(w.c)}">Change it in Before you start</button></p>` + stepCont(t, s);
    }
    const nIntro = take(N, 'intro');
    h += placeHtml(s) + `<p class="lead${nIntro ? ' anc' : ''}">${R(ps[0] || '')}</p>${nIntro}`;
    h += pathNote(t, s);
    for (const x of ps.slice(1).filter(onPath)) h += `<p class="body-t">${R(x)}</p>`;
    h += (s.blocks || []).map(stepBlock).join('') + moreHtml(s.more);
    const sp = prereqsOf(s);
    if (sp.length) {
      const n = sp.length;
      h += `<div><div class="chain-h"><h3>${n === 1 ? 'You need one thing in place first' : `You need ${words(n)} things in place, in this order`}</h3>${(s.actions || []).length ? `<span>Already in place? <button class="linkbtn tall" type="button" data-jump="proc-${esc(s.id)}">Go straight to the procedure</button></span>` : ''}</div>
        <ol class="chain">${sp.map((p, i) => `<li><span class="cn" aria-hidden="true">${i + 1}</span><div>${prereq(p)}</div></li>`).join('')}</ol></div>`;
    }
    // a decision with "when" belongs to one path, with its alternatives; without a decision, each alternative may carry "when"
    const alts = (s.alternatives || []).filter(whenOn);
    if (s.decision) { if (whenOn(s.decision)) h += decisionHtml(t, s, N) + take(N, 'decision'); }
    else if (alts.length) {
      const n = alts.length;
      h += `<div><h3 class="lbl sec-h">${n === 1 ? 'One approach' : Words(n) + ' approaches'}</h3><ul class="ways">${alts.map(o => `<li><span class="t">${esc(o.title)}</span>${o.recommended ? '<span class="mark">Recommended</span>' : ''}<p>${R(o.text)}</p></li>`).join('')}</ul></div>`;
    }
    h += simHtml(t, s);
    if ((s.actions || []).length) h += procedure(t, s, N);
    if (!s.repeat || isLight(s)) {
      if (!s.repeat) h += stepResult(t, s);
      if (verifyOf(s).length) h += checkBlock(checkLabel(t, s), verifyOf(s), null, N);
    }
    const rest = Object.keys(N).map(k => take(N, k)).join('');
    return h + rest + stepCont(t, s);
  }

  /* ---------------------------------------------------------------- the task page */
  // Before you start: what to bring (the task's inputs and what comes from outside) and what to check (its prerequisites)
  function bringOf(t) {
    const out = [];
    for (const i of t.inputs || []) {
      const d = DL[i.deliverable], pr = producer[i.deliverable];
      out.push({ title: (d && d.title) || i.deliverable, from: pr && pr.app ? pr : null, ifAvail: !!i.if_available, na: pr && !pr.app });
    }
    for (const x of t.external || []) if (has(x)) out.push({ title: x, outside: true });
    return out;
  }
  function beforeZone(t) {
    const b = bringOf(t), p = prereqsOf(t), cs = choicesOfTask(t).filter(cid => chOn(cid));
    if (!b.length && !p.length && !cs.length) return '';
    let h = `<section class="pre" id="before" aria-labelledby="pre-h" tabindex="-1"><h2 class="pre-h" id="pre-h">${ic.prep}Before you start</h2>${pathChgHtml(t)}`;
    if (cs.length) h += `<div class="chs"><h3 class="lbl chs-h">Your implementation ${cs.length > 1 ? 'choices' : 'choice'}</h3>${cs.map(cid => choiceHtml(t, cid)).join('')}${affHtml(t, cs)}</div>`;
    if (!b.length && !p.length) return h + '</section>';
    h += '<dl class="pre-g">';
    if (b.length) h += `<dt>Bring</dt><dd><ul class="brl">${b.map(x => {
      const from = x.from ? ` <small>· <a class="linkbtn" href="#step=${encodeURIComponent(x.from.id + '.wrap')}">from task ${x.from.num}</a>${done(x.from) ? ' (complete)' : ''}</small>` : '';
      return `<li>${R(x.title)}${x.ifAvail ? '<small> · if available</small>' : ''}${from}</li>`; }).join('')}</ul></dd>`;
    if (p.length) h += `<dt>Check</dt><dd><ul>${p.map(x => `<li>${prereq(x)}</li>`).join('')}</ul></dd>`;
    return h + '</dl></section>';
  }


  function edgeRow(t,key){
    const pre=key==='before',body=pre?beforeZone(t):outcomeHtml(t);
    if(!body)return '';
    const on=ui.edge===key;
    const meta=pre?'':pathChg(t)?'Review needed':done(t)?'Task complete':ST.pending[t.id]?'Decision needed':'';
    return `<div id="stage-${key}" class="edge ${key}${on?' open':''}"><h2><button type="button" class="si-btn" data-fold="${key}" aria-expanded="${on}" aria-controls="fold-${key}">
     <span class="si-n" aria-hidden="true">${pre?ic.prep:done(t)?ic.check:ic.flag}</span><span class="si-title">${pre?'Before you start':'Outcome'}</span><span class="flow-meta">${meta}</span><span class="si-chev" aria-hidden="true">${ic.chev}</span></button></h2>
     <div id="fold-${key}" class="fold-body" ${on?'':'hidden'}>${body}${pre?`<button type="button" class="btn" data-open="${esc(t.steps[0].id)}" data-cont="1">Continue to step 1 ${ic.arrow}</button>`:''}</div></div>`;
  }
  function syncEdges(){
    $$('.flow > .edge').forEach(el=>{
      const btn=$('[data-fold]',el),on=ui.edge===btn.dataset.fold;
      el.classList.toggle('open',on);btn.setAttribute('aria-expanded',String(on));
      $('.fold-body',el).hidden=!on;
    });
  }
  function stepRow(t, s, i) {
    const open = ui.open === s.id, na = stepNa(s);
    return `<li class="si${open ? ' open' : ''}${na ? ' na' : ''}" id="row-${esc(s.id)}" data-step="${esc(s.id)}"><span class="si-bg" aria-hidden="true"></span>
      <h2 class="si-h"><button class="si-btn" type="button" aria-expanded="${open}" aria-controls="body-${esc(s.id)}" data-open="${esc(s.id)}" id="h-${esc(s.id)}">
        <span class="si-n" aria-hidden="true">${i + 1}</span>
        <span class="si-tt"><span class="si-title"><span class="sr">Step ${i + 1}: </span>${esc(s.title)}</span>${stepOff(s) ? '<span class="si-tag">Not on your path</span>' : na ? '<span class="si-tag">Not part of your implementation</span>' : s.optional ? '<span class="si-tag">Optional</span>' : ''}</span>
        <span class="flow-meta">${actHtml(s)}</span><span class="si-chev" aria-hidden="true">${ic.chev}</span>
      </button></h2>
      <div class="si-body" id="body-${esc(s.id)}"${open ? '' : ' inert'}><div class="si-in"><div class="si-pad">${stepBody(t, s)}</div></div></div>
    </li>`;
  }
  function taskMeta(t) {
    const li = [], apps = appsOf(t);
    if (t.minutes) li.push(`<li>${ic.clock}<span>${fmtMin(t.minutes)}</span></li>`);
    if (apps.length) li.push(`<li>${ic.window}<span class="apps">${apps.map(a => KINDS.app(a)).join('')}</span></li>`);
    else if (has(t.where)) li.push(`<li>${ic.pin}<span>${esc(t.where)}</span></li>`);
    if ((t.people || []).length) li.push(`<li>${ic.people}<span>With ${esc(listJoin(t.people.map(cname)))}</span></li>`);
    return li.length ? `<ul class="th-meta" aria-label="About this task">${li.join('')}</ul>` : '';
  }
  function criteria(t) {
    return (t.done || []).map(c => {
      const x = typeof c === 'string' ? { text: c } : c;
      if (!x.step) return `<li>${ic.checkc}<span>${R(x.text)}</span></li>`;
      const a = answer(x.step), si = SIDX[x.step];
      if (a === 'no') return '';
      if (a === 'yes') return `<li>${ic.checkc}<span>${R(x.text)}</span></li>`;
      return `<li>${ic.checkc}<span><span class="cond">Only if you answer Yes in step ${si ? si.i + 1 : ''}</span>${R(x.text)}</span></li>`;
    }).join('');
  }
  function nextHtml(t) {
    const nx = nextReq(t), opts = ORDER.slice(ORDER.indexOf(t) + 1, nx ? ORDER.indexOf(nx) : undefined).filter(x => isOpt(x) && !done(x));
    const optLine = opts.length ? `<p class="optn">${ic.info}<span>Optional${nx ? ' before it' : ''}: ${opts.map(o => `<a class="linkbtn" href="#task=${encodeURIComponent(o.id)}">${esc(o.title)}</a>`).join(', ')}. ${opts.length === 1 && has(opts[0].when) ? esc(opts[0].when) : 'Skip it unless you need it.'}</span></p>` : '';
    if (nx) return `<div class="nextc"><div><span class="kick">Next · task ${nx.num}</span><span class="t">${esc(nx.title)}</span>${has(nx.objective) ? `<span class="o">${esc(nx.objective)}</span>` : ''}</div><a class="btn ${done(t) ? '' : 'sec'}" href="#task=${encodeURIComponent(nx.id)}" data-next-req="${esc(nx.id)}">Go to task ${nx.num}${ic.arrow}</a></div>${optLine}`;
    return `<div class="nextc end"><div><span class="kick">${allDone() ? 'The required journey is complete' : 'The end of the plan'}</span><span class="t">${esc(P.title)}</span>${!allDone() && firstTodo() ? `<span class="o">Still open: task ${firstTodo().num}, ${esc(firstTodo().title)}.</span>` : ''}</div>${!allDone() && firstTodo() ? `<a class="btn sec" href="#task=${encodeURIComponent(firstTodo().id)}">Go to task ${firstTodo().num}${ic.arrow}</a>` : NEXT.length ? `<a class="btn" href="#next">What’s next${ic.arrow}</a>` : ''}</div>${optLine}${!allDone() && NEXT.length ? `<p class="optn">${ic.info}<span>When you finish: <a class="linkbtn" href="#next">What’s next</a>, ${words(NEXT.length)} ways to extend the implementation.</span></p>` : ''}`;
  }
  function outcomeHtml(t) {
    const d = done(t) ? ST.complete[t.id] : null;
    const res = delsOf(t).map(x => blocksFigure(POSS + ' result — an illustration', x.title, x.blocks || [], () => true)).join('');
    const cr = criteria(t);
    const doneList = cr ? `<div><h3 class="lbl">Your task is done when</h3><ul class="dw">${cr}</ul></div>` : '';
    const nt = CHG[t.id] ? changedHtml(t) : pathChg(t) ? pathChgHtml(t) : ST.pending[t.id] ? noticeHtml() : '';
    const cmp = d
      ? `<div class="cmp is-done" role="status"><span class="cmp-s"><span class="cc">${ic.check}</span><span><b>Task complete</b> · marked on ${fmtDate(d)}</span></span><button class="linkbtn tall" type="button" data-complete="0">Undo</button></div>`
      : `<div class="cmp"><button class="btn" type="button" data-complete="1">${ic.check}Mark task complete</button><span class="cmp-s">Done in your environment, or already in place. You can undo it.</span></div>`;
    return `<section class="oc${d ? ' done' : ''}" id="outcome" aria-labelledby="oc-h" tabindex="-1"><span class="oc-n" aria-hidden="true">${d ? ic.check : ic.flag}</span><h2 class="oc-h" id="oc-h">Outcome</h2>${has(t.objective) ? `<p class="oc-s">${esc(t.objective)}</p>` : ''}${doneList}${nt}${res}${cmp}${nextHtml(t)}</section>`;
  }
  function sbarHtml() { return `<div class="sanchor"><div class="sbar" id="sbar"><span class="sb-n" id="sbN" aria-hidden="true"></span><button class="sb-t" type="button" id="sbT" data-sbtop="1"></button><span class="sb-x" id="sbX"></span></div></div>`; }
  function headK(t) {
    const pos = t.app ? `Task ${t.num} of ${INS.length}` : 'Not in this plan';
    const dn = pathChg(t) ? '<span class="dot"></span><span class="th-opt">Your choices changed since you completed it</span>' : done(t) ? `<span class="dot"></span><span class="th-done"><span class="cc">${ic.check}</span>Complete</span>` : CHG[t.id] ? '<span class="dot"></span><span class="th-opt">Changed since you completed it</span>' : '';
    const opt = isOpt(t) ? '<span class="dot"></span><span class="th-opt">Optional</span>' : '';
    return `<p class="th-k"><span class="task-index">${pos}</span><span class="phase-path">${t.ph.na?'':'Phase '+t.ph.n+' · '}${esc(t.ph.title)}</span>${opt}${dn}</p>`;
  }
  // the header is the title and a one-sentence subtitle (the objective); the introduction opens the task's collapsed explanations
  const introHtml = t => has(t.objective) ? `<p class="th-out">${esc(t.objective)}</p>` : '';
  const taskMores = t => [...(has(t.intro) ? [{ title: 'About this task', text: t.intro, intro: true }] : []), ...(Array.isArray(t.more) ? t.more : [])];
  const condText = t => String(t.condition || (t.ph.na ? t.ph.condition : '') || '').replace(/^when\s+/i, '').replace(/\.$/, '');
  function renderTask(t) {
    let h = `<div class="mfade"></div><div class="page m"><div class="col">${sbarHtml()}<header class="th"><div class="banner"><div>${headK(t)}<h1 id="th-h">${esc(t.title)}</h1>${introHtml(t)}</div>${taskMeta(t)}</div>${moreHtml(taskMores(t), 'th-more')}`;
    if (!t.app) {
      h += `<div class="scope" id="napage">${ic.info}<div><b>Not part of this implementation.</b> ${condText(t) ? `It applies when ${esc(condText(t))}, which ${ORG ? esc(POSS) + ' plan' : 'this plan'} does not include.` : ''}${has(t.when) ? ` ${R(t.when)}` : ''}</div></div></header>`;
      const nx = ORDER.slice(ORDER.indexOf(t) + 1).find(isReq) || null;
      if (nx) h += `<div class="nextc" style="margin-top:1.8rem"><div><span class="kick">Continue with task ${nx.num}</span><span class="t">${esc(nx.title)}</span></div><a class="btn sec" href="#task=${encodeURIComponent(nx.id)}">Go to task ${nx.num}${ic.arrow}</a></div>`;
      $('#main').innerHTML = h + '</div></div>';
      return;
    }
    if (t.kind === 'conditional') h += `<div class="scope">${ic.info}<div><b>Applies when</b> ${esc(condText(t))}.${has(t.when) ? ' ' + R(t.when) : ''}<br><span class="sg">${esc(ORG || EX)}:</span> yes, it is part of this plan.</div></div>`;
    else if (t.kind === 'optional') h += `<div class="scope">${ic.info}<div><b>Optional.</b> ${R(t.when || '')} It never blocks the required journey.</div></div>`;
    h += `</header>`;
    h += '<div class="flow">'+edgeRow(t,'before');
    h += `<ol class="tl" aria-label="Steps of this task">${t.steps.map((s, i) => stepRow(t, s, i)).join('')}</ol>`;
    h += edgeRow(t,'outcome')+'</div>';
    $('#main').innerHTML = h + '</div></div>';
  }

  /* ---------------------------------------------------------------- the overview (homepage): what, why, the scenario, where to begin or continue */
  function renderOverview() {
    const pl = resumePlace(), ft = firstTodo();
    const pt = pl && TK[pl.task];
    const returning = !!(pt && pt.app && (pt !== INS[0] || pl.step) );
    let go;
    if (returning) {
      const si = pl.step && SIDX[pl.step], s = si && si.s;
      const href = s ? '#step=' + encodeURIComponent(s.id) + (pl.item && s.repeat ? '&item=' + (Math.max(0, s.repeat.items.findIndex(x => x[repKey(s.repeat)] === pl.item)) + 1) : '') : '#task=' + encodeURIComponent(pt.id);
      go = `<div class="resume"><div><p class="kick">Continue where you left off</p><p class="rt">Task ${pt.num}${si ? ` · Step ${si.i + 1}` : ''}${s ? `: ${esc(s.title)}` : ''}</p><p class="rs">${esc(pt.title)}</p></div><a class="btn" href="${href}" data-resume="1">Continue${ic.arrow}</a></div>`;
    } else if (ft) {
      go = `<div class="go-first"><a class="btn" href="#task=${encodeURIComponent(ft.id)}" data-start="${esc(ft.id)}">Start with task ${ft.num}${ic.arrow}</a><span class="gm"><b>${esc(ft.title)}</b>${ft.minutes ? fmtMin(ft.minutes) : ''}</span></div>`;
    } else go = '';
    if (allDone()) go = `<div class="resume fin"><div><p class="kick">The required journey is complete</p><p class="rt">All ${REQ.length} required tasks are marked complete</p><p class="rs">Review every outcome in one place, or revisit any task.</p></div>${NEXT.length ? `<a class="btn" href="#next">What’s next${ic.arrow}</a><button class="btn sec" type="button" data-alldel="1">All deliverables</button>` : `<button class="btn" type="button" data-alldel="1">All deliverables${ic.arrow}</button>`}</div>`;
    const here = returning ? pt : ft;
    const total = REQ.every(t => t.minutes > 0) ? REQ.reduce((m, t) => m + t.minutes, 0) : 0;
    let d = 4;
    const phases = PH.map(p => {
      const rq = p.list.filter(isReq), nd = rq.filter(done).length, full = rq.length > 0 && nd === rq.length;
      const cur = here && p.list.includes(here);
      return `<li class="jp${full ? ' full' : ''}${cur ? ' cur' : ''}${p.na ? ' na' : ''}" data-in style="--d:${d++}"><div class="jp-rail"><span class="jp-n" aria-hidden="true">${p.na ? ic.dash : full ? ic.check : p.n}</span></div>
        <h3><span class="sr">${p.na ? 'Not in this plan: ' : 'Phase ' + p.n + ': '}</span>${esc(p.title)}</h3><p class="pp">${esc(p.na ? 'Not in this plan.' : p.purpose || '')}</p>
        <ol class="jt">${p.list.map(t => { const na = !t.app, dn = done(t);
          return `<li><a class="${dn ? 'done' : ''}${t === here ? ' here' : ''}${na ? ' na' : ''}" href="#task=${encodeURIComponent(t.id)}"><span class="tn2" aria-hidden="true">${dn ? ic.check : na ? '' : t.num}</span><span>${esc(t.title)}${na ? '<small>Not in this plan</small>' : t === here ? `<small>${returning ? 'You are here' : 'Start here'}</small>` : isOpt(t) ? '<small>Optional</small>' : ''}${dn ? '<span class="sr"> (complete)</span>' : ''}</span></a></li>`; }).join('')}</ol></li>`;
    }).join('');
    const product = P.product || (P.methodology && P.methodology.title) || '';
    $('#main').innerHTML = `<div class="home">
      <section class="hero">
        <div>
          <p class="hk" data-in style="--d:0">Implementation Playbook${product ? ' · ' + esc(product) : ''}</p>
          <h1 data-in style="--d:1">${esc(P.title)}</h1>
          <p class="promise" data-in style="--d:2">${esc(P.subtitle || '')}</p>
          <div class="go" data-in style="--d:3">${go}</div>
        </div>
        <aside class="story" aria-label="The scenario" data-in style="--d:2">
          ${scen('The scenario')}
          <p class="who">${esc(ORG)}${has(ORGO.kind) ? `<span>${esc(ORGO.kind)}</span>` : ''}</p>
          <p class="pb">${esc(SC.problem || '')}</p>
          <p class="goal"><b>The goal:</b> ${esc(SC.goal || '')}</p>
          ${(SC.cast || []).length ? `<details class="people"><summary>Meet the team <span>${SC.cast.length} people</span>${ic.down}</summary><ul class="cast" aria-label="The people">${SC.cast.map(c => `<li>${esc(c.name)}<small>${esc(c.role)}</small></li>`).join('')}</ul></details>` : ''}
        </aside>
      </section>
      <section class="journey" aria-labelledby="jr-h">
        <div class="jr-h" data-in style="--d:3"><h2 id="jr-h">The plan</h2><span>${PH.filter(p => !p.na).length} phases · ${nReq()} of ${REQ.length} required tasks complete${OPT.length ? ' · ' + words(OPT.length) + ' optional' : ''}${total ? ' · about ' + Math.max(1, Math.round(total / 60)) + ' hours of work' : ''}</span></div>
        <ol class="jr${PH.length > 4 ? ' many' : ''}">${phases}</ol>
        ${NEXT.length ? `<p class="jr-next">${ic.arrow}<span>After the plan: <a class="linkbtn" href="#next">What’s next</a> · ${words(NEXT.length)} ways to extend the implementation</span></p>` : ''}
      </section>
    </div>`;
  }

  /* ---------------------------------------------------------------- What's next: ways to extend the implementation (PLAYBOOK-50); never progress */
  const NEXT = (Array.isArray(P.next) ? P.next : []).filter(x => x && has(x.title) && has(x.text));
  function renderNext() {
    const items = NEXT.map((x, i) => `<li class="wn"><span class="wn-n" aria-hidden="true">${i + 1}</span><div><h2 class="wn-t">${esc(x.title)}</h2>${paras(x.text).map(p => `<p>${R(p)}</p>`).join('')}${has(x.first) ? `<p class="wn-f"><b>A first step:</b> ${R(x.first)}</p>` : ''}</div></li>`).join('');
    $('#main').innerHTML = `<div class="mfade"></div><div class="page dlv"><div class="col"><header class="th"><div class="banner single"><div><p class="th-k"><span><b>What’s next</b></span><span class="dot"></span><span>${allDone() ? 'The required journey is complete' : nReq() + ' of ' + REQ.length + ' required tasks marked complete'}</span></p><h1 id="th-h">Where to go from here</h1>
      <p class="th-out">Ways to extend the implementation once the plan is done. They are suggestions, not part of the plan: they do not count towards your progress.</p></div></div></header><ol class="wns">${items}</ol></div></div>`;
  }
  // where the learner is, for the way back from a cross-reference
  const hereLabel = () => ui.view === 'task' ? (ui.open && SIDX[ui.open] ? SIDX[ui.open].s.title : ui.edge === 'before' ? 'Before you start' : ui.edge === 'outcome' ? 'Outcome' : curT().title) : ui.view === 'deliverables' ? 'All deliverables' : ui.view === 'next' ? 'What’s next' : 'Overview';
  function renderBack() {
    let b = $('#xback');
    if (!ui.back) { if (b) b.hidden = true; return; }
    if (!b) { b = document.createElement('button'); b.id = 'xback'; b.type = 'button'; b.className = 'xback'; b.dataset.xback = '1'; document.body.appendChild(b); }
    b.innerHTML = `${ic.back}<span>Back to “${esc(ui.back.label)}”</span>`; b.hidden = false;
  }

  /* ---------------------------------------------------------------- All deliverables: every task's outcome in one place (decision 21) */
  function renderDeliverables() {
    const rows = INS.map(t => {
      const figs = delsOf(t).map(x => blocksFigure(POSS + ' result — an illustration', x.title, x.blocks || [], () => true)).join('');
      if (!figs) return '';
      const st = done(t) ? `<span class="dv-s on"><span class="cc">${ic.check}</span>You marked it complete on ${fmtDate(ST.complete[t.id])}</span>` : `<span class="dv-s">${isOpt(t) ? 'Optional · ' : ''}Not marked complete</span>`;
      return `<section class="dv" aria-labelledby="dv-${esc(t.id)}"><div class="dv-h"><span class="dv-n" aria-hidden="true">${t.num}</span><div><h2 class="dv-t" id="dv-${esc(t.id)}"><a href="#step=${encodeURIComponent(t.id + '.wrap')}">${esc(t.title)}</a></h2>${st}</div></div>${figs}</section>`;
    }).join('');
    $('#main').innerHTML = `<div class="mfade"></div><div class="page dlv"><div class="col"><header class="th"><div class="banner single"><div><p class="th-k"><span><b>All deliverables</b></span><span class="dot"></span><span>${nReq()} of ${REQ.length} required tasks marked complete</span></p><h1 id="th-h">What each task produces</h1>
      <p class="th-out">Every task’s outcome in one place. The content is ${esc(POSS)} worked example, an illustration of the result, not a record of your own work; your own completed tasks are marked.</p></div></div></header>${rows}</div></div>`;
  }

  /* ---------------------------------------------------------------- routing: #welcome, #deliverables, #task=<id>, #step=<id>[&item=<n>], #step=<task>.wrap */
  function parse(h) {
    let q; try { q = new URLSearchParams(String(h || '').replace(/^#/, '')); } catch (e) { return { view: 'welcome' }; }
    if (/^#?deliverables$/.test(h || '')) return { view: 'deliverables' };
    if (/^#?next$/.test(h || '') && NEXT.length) return { view: 'next' };
    const item = q.has('item') && /^\d+$/.test(q.get('item')) ? +q.get('item') - 1 : null;
    if (q.has('step')) {
      const sid = q.get('step');
      if (SIDX[sid]) return { view: 'task', task: SIDX[sid].t.id, step: sid, item };
      const m = /^(.+)\.wrap$/.exec(sid); if (m && TK[m[1]] && TK[m[1]].app) return { view: 'task', task: m[1], sub: 'outcome' };
      return { view: 'welcome' };
    }
    if (q.has('task') && TK[q.get('task')]) return { view: 'task', task: q.get('task') };
    return { view: 'welcome' };
  }
  function hashNow() {
    if (ui.view === 'welcome') return '#welcome';
    if (ui.view === 'deliverables') return '#deliverables';
    if (ui.view === 'next') return '#next';
    const t = curT();
    if (t.app && ui.edge==='outcome') return '#step='+encodeURIComponent(t.id+'.wrap');
    if (!t.app || !ui.open) return '#task=' + encodeURIComponent(t.id);
    const s = SIDX[ui.open].s;
    return '#step=' + encodeURIComponent(s.id) + (s.repeat && !isLight(s) && itemIndex(s) ? '&item=' + (itemIndex(s) + 1) : '');
  }
  function setHash() {
    const h = hashNow();
    if (location.hash !== h) history.replaceState(history.state, '', h);
    const t = curT();
    if(t&&t.app)ST.sections[t.id]=ui.edge||ui.open||'closed';
    if (t) { const s = ui.open && SIDX[ui.open].s; ST.at = { task: t.id, step: ui.open || null }; if (s && s.repeat && !isLight(s)) ST.at.item = s.repeat.items[itemIndex(s)][repKey(s.repeat)]; save(); }
  }
  const setItemIx = (s, i) => { const r = s.repeat; if (!r || isLight(s)) return; const x = r.items[i] || r.items[0]; ST.items[s.id] = x[repKey(r)]; save(); };
  function route(initial) {
    let r = parse(location.hash);
    if (initial && (!location.hash || location.hash === '#')) { const a = resumePlace(); if (a) { r = { view: 'task', task: a.task, step: a.step }; if (a.step && a.item) ST.items[a.step] = ST.items[a.step] || a.item; } }
    const t = r.view === 'task' ? TK[r.task] : null;
    if (!initial && r.view === 'task' && ui.view === 'task' && r.task === ui.task && t && t.app) {   // same task: open, glide, select the item
      if (r.step) { const s = SIDX[r.step].s; const was = ui.open; if (r.item != null) setItemIx(s, r.item); if (was !== r.step) openStep(r.step, { toggle: false }); if (r.item != null && s.repeat && !isLight(s)) setItem(s.id, itemIndex(s)); if (was === r.step) glideTo($('#h-' + CSS.escape(r.step))); }
      else if (r.sub === 'outcome') gotoOutcome();
      else {if($('#stage-before'))openEdge('before');else if(t.steps.length)openStep(t.steps[0].id,{toggle:false});else openEdge(null); ++glideId;window.scrollTo(0,0)}
      settleSoon(); return;
    }
    closeDrawer(); closePop();
    if (!initial && t && ui.phOpen[t.ph.id] === false && ui.task !== r.task) { delete ui.phOpen[t.ph.id]; try { sessionStorage.setItem('peb-playbook-phases:' + P.id, JSON.stringify(ui.phOpen)); } catch (e) { /* session only */ } }
    ui.view = r.view; ui.task = t ? t.id : null;
    const saved=t?.app&&!r.step&&!r.sub?ST.sections[t.id]:null;
    const pre=t?.app && hasBefore(t);
    ui.edge=r.sub==='outcome'||saved==='outcome'?'outcome':
      !r.step&&pre&&(!saved||saved==='before')?'before':null;
    if(saved&&SIDX[saved]?.t.id===t.id)r.step=saved;
    if(t?.app&&!r.step&&!r.sub&&!pre&&!saved&&t.steps.length)r.step=t.steps[0].id;   // nothing to prepare: the first step opens (a part is always open on entry)
    root.style.setProperty('--sb','0px');
    if (t && t.app) {
      ui.open = r.step || null;
      if (r.step && r.item != null) setItemIx(SIDX[r.step].s, r.item);
      if (ui.open) ui.lastOpen[t.id] = ui.open;
    } else ui.open = null;
    renderPlan();
    if (ui.view === 'welcome') renderOverview(); else if (ui.view === 'deliverables') renderDeliverables(); else if (ui.view === 'next') renderNext(); else renderTask(t);
    document.title = (t ? t.title + ' · ' : ui.view === 'deliverables' ? 'All deliverables · ' : ui.view === 'next' ? 'What’s next · ' : '') + (P.title || '');
    const row = ui.open && $('#row-' + CSS.escape(ui.open));
    if (row) settle(row, true);
    if (ui.edge==='outcome') jumpTo($('#stage-outcome'));
    else if (r.step && row) jumpTo($('#h-' + CSS.escape(ui.open)));
    else window.scrollTo(0, 0);
    setHash(); spy(); stickyBar(); settleSoon();
  }

  /* ---------------------------------------------------------------- motion: open a step, keep its heading where the learner expects it */
  const target = () => hdrH() + 0.75 * rem();
  let glideId = 0;
  function glide(el, startTop, dur) {
    const id = ++glideId, to = target()+(el.classList.contains('tabs')||el.closest('.si-pad') ? SB_H() : 0);
    gliding++; const end = () => { gliding = Math.max(0, gliding - 1); };
    if (reduce.matches || !dur) { requestAnimationFrame(() => { if (id === glideId) window.scrollBy(0, el.getBoundingClientRect().top - to); end(); }); return; }
    const t0 = performance.now();
    const step = now => {
      if (id !== glideId) return end();
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      const want = startTop + (to - startTop) * e, cur = el.getBoundingClientRect().top;
      if (Math.abs(cur - want) > .5) window.scrollBy(0, cur - want);
      if (p < 1) requestAnimationFrame(step); else end();
    };
    requestAnimationFrame(step);
  }
  const glideTo = el => { if (el) { glide(el, el.getBoundingClientRect().top, 260); settleSoon(); } };
  const jumpTo = el => { if (el) window.scrollBy(0, el.getBoundingClientRect().top - target()); };
  function setOpen(row, on) {
    row.classList.toggle('open', on);
    if (!on) row.classList.remove('settled');
    const b = $('.si-btn', row), body = $('.si-body', row);
    if (b) b.setAttribute('aria-expanded', on);
    if (body) { if (on) body.removeAttribute('inert'); else body.setAttribute('inert', ''); }
  }
  function settle(row) {
    if(row.classList.contains('open')){row.classList.add('settled');observe(row);settleSoon()}
  }
  function reveal(head,start){
    const y=target(),gap=Math.min(74,Math.max(0,start-y));
    window.scrollBy(0,head.getBoundingClientRect().top-y-gap);
    glide(head,y+gap,205);
    spy();stickyBar();settleSoon();
  }
  function openEdge(key,toggle=false){
    const btn=key && $('[data-fold="'+key+'"]');
    if(key&&!btn)return;
    const start=btn?.getBoundingClientRect().top;
    if(ui.open)setOpen($('#row-'+CSS.escape(ui.open)),false);
    ui.open=null;
    ui.edge=toggle&&ui.edge===key?null:key;
    syncEdges();setHash();
    if(ui.edge){btn.focus({preventScroll:true});reveal(btn,start)}
    else{++glideId;spy();stickyBar();settleSoon()}
  }
  function openStep(id, opts) {
    opts = opts || {};
    const row = $('#row-' + CSS.escape(id)); if (!row) return;
    if (ui.open === id) {
      if (opts.toggle === false) return;
      ++glideId; setOpen(row, false); ui.open = null; setHash(); spy(); stickyBar(); settleSoon(); return;
    }
    const head = $('.si-btn', row), start = head.getBoundingClientRect().top;
    const prev = ui.open && $('#row-' + CSS.escape(ui.open));
    if (prev) { setOpen(prev, false); $$('.nmk, .nld', prev).forEach(e => e.remove()); }
    ui.edge=null;syncEdges();ui.open = id; ui.lastOpen[ui.task] = id;
    setOpen(row, true); makeGuide(row); settle(row);
    reveal(head,start);
    if (opts.focus) head.focus({ preventScroll: true });
    setHash(); setTimeout(() => { spy(); stickyBar(); }, 260); settleSoon();
  }
  function gotoOutcome() { openEdge('outcome'); }
  function rerenderStep(id) {
    const t = curT(), si = SIDX[id]; if (!si || !t) return;
    const row = $('#row-' + CSS.escape(id)); if (!row) return;
    const fresh = document.createElement('div'); fresh.innerHTML = stepRow(t, si.s, si.i);
    const nr = fresh.firstElementChild;
    $('.si-pad', row).innerHTML = $('.si-pad', nr).innerHTML;
    $('.si-tt', row).innerHTML = $('.si-tt', nr).innerHTML;
    $('.flow-meta',row).innerHTML=$('.flow-meta',nr).innerHTML;
    row.classList.toggle('na', nr.classList.contains('na'));
    layoutNotes();
  }
  function rerenderOutcome() { const o = $('#outcome'), t = curT(); if (o && t) {$('#stage-outcome').outerHTML=edgeRow(t,'outcome');stickyBar();} }
  function rerenderHead() { const k = $('#main .th-k'), t = curT(); if (k && t) { const d = document.createElement('div'); d.innerHTML = headK(t); k.replaceWith(d.firstElementChild); } }

  // One guide per expanded step. Resolve references against the visible action list.
  function adjacent(n) {
    if(n.parentElement.matches('.acts > li'))return n.parentElement;
    let h=n.previousElementSibling;
    while(h?.classList.contains('note'))h=h.previousElementSibling;
    return h||n.parentElement;
  }
  function observe(row){if(row) makeGuide(row)}
  function layoutNotes(){
    const row=$('.si.open');
    if(row)makeGuide(row);
  }
  function makeGuide(row) {
    const content=$('.si-in',row),pad=$('.si-pad',row);
    const list=$$('.note',pad), old=$('.step-guide',content);
    if(!list.length){old?.remove();$('.guide-shortcut',pad)?.remove();return}
    if(old && old._source.length===list.length && list.every((v,i)=>v===old._source[i]))return;
    old?.remove();
    $$('.is-lit',pad).forEach(e=>e.classList.remove('is-lit'));
    const sid=row.dataset.step,si=SIDX[sid],num=si.i+1;
    const side=document.createElement('aside');
    side.className='step-guide';side._source=list;
    side.setAttribute('aria-label','Notes for step '+num);
    const notes=[],problems=[];
    for(const n of list) {
      const host=adjacent(n), kind=n.dataset.k;
      const at=host.matches('.acts > li')?[...host.parentElement.children].indexOf(host)+1:0;
      const tag=at?'Action '+at:host.classList.contains('ck')?'Verification':host.classList.contains('lead')?'Overview':'This step';
      const body=[...n.children].filter(x=>!x.classList.contains('nk'));
      if(kind!=='w'){
        notes.push({kind,host,at,tag,body:body.map(e=>e.outerHTML).join(''),title:n.getAttribute('aria-label')});continue;
      }
      for(const part of body) {
        const copy=part.cloneNode(true),title=$('b',copy);
        const text=title?.textContent||'Check this step';title?.remove();
        problems.push({kind,host,at,tag,body:copy.outerHTML,title:text});
      }
    }
    const jump=a=>'<button type="button" class="note-link">Show '+(a.at?'action '+a.at:a.tag.toLowerCase())+' '+ic.arrow+'</button>';
    const caret='<span class="guide-chevron">'+ic.down+'</span>';
    const rank=a=>a.at|| (a.tag==='Verification'?1e5:0);
    const entries=[...notes,...problems].sort((a,b)=>rank(a)-rank(b));
    let inside='';
    entries.forEach((a,i)=>{
      const issue=a.kind==='w', name=issue?'Troubleshooting':a.title;
      const label=a.at||a.tag==='Verification'?a.tag:name;
      const title=issue?a.title:label===name?'':name;
      const first=!i||a.host!==entries[i-1].host, grouped=a.at&&entries.filter(e=>e.host===a.host).length>1;
      if(grouped&&first)inside+='<section class="related-notes" aria-label="'+esc(label)+'"><div class="related-title">'+esc(label)+'</div>';
      const summary='<span class="guide-txt">'+(title?(grouped?'':'<small>'+esc(label)+'</small>')+esc(title):esc(label))+'</span>';
      inside+='<details class="guide-card '+(issue?'issue':'g-'+a.kind)+'" data-at="'+rank(a)+'" '+(!i&&!issue&&!a.at?'open':'')+'><summary>'+ic[NK[a.kind][0]]+summary+caret+'</summary><div class="guide-body">'+a.body+(a.at||issue?jump(a):'')+'</div></details>';
      if(grouped&&a.host!==entries[i+1]?.host)inside+='</section>';
    });
    side.innerHTML='<div class="guide-head"><h3>Step notes</h3><span>'+entries.length+'</span></div>'+inside;
    content.append(side);
    $('.guide-shortcut',pad)?.remove();
    const shortcut=document.createElement('button');
    shortcut.className='guide-shortcut';shortcut.type='button';
    shortcut.innerHTML=ic.tip+' Step notes ('+(notes.length+problems.length)+') '+ic.down;
    shortcut.onclick=()=>{side.tabIndex=-1;side.focus({preventScroll:true});side.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'})};
    pad.prepend(shortcut);
    const cards=$$('.guide-card',side);
    $$('.related-title',side).forEach(label=>{
      const jump=document.createElement('button');jump.type='button';
      jump.textContent=label.textContent;jump.className='related-title';
      const first=$('details',label.parentNode);
      jump.setAttribute('aria-label','Show '+label.textContent.toLowerCase());
      jump.onclick=()=>{const current=$('details[open]',jump.parentNode);if(current) $('.note-link',current)?.click();else first.open=true};
      label.replaceWith(jump);
    });
    function sync(){
      $$('.is-lit',pad).forEach(el=>el.classList.remove('is-lit'));
      const index=cards.findIndex(el=>el.open&&el.dataset.at>0);
      if(index>=0)entries[index].host.classList.add('is-lit');
    }
    cards.forEach((card,i)=>{
      const ent=entries[i],h=ent.host;
      function locate(){
        if(!row.classList.contains('open')||!h.isConnected)return;
        ++glideId;
        const b=h.getBoundingClientRect(),top=hdrH()+SB_H()+rem(),available=innerHeight-top;
        const inset=Math.min(available*.24,Math.max(0,(available-b.height)/2));
        window.scrollBy({top:b.top-top-inset,behavior:reduce.matches?'instant':'smooth'});
      }
      const button=$('.note-link',card);
      if(button){
        if(!h.id)h.id='anchor-'+sid+'-'+i;
        button.setAttribute('aria-controls',h.id);
        button.onclick=()=>{
          $$('.is-lit',pad).forEach(el=>el.classList.remove('is-lit'));
          h.classList.add('is-lit');locate();
        };
      }
      card.addEventListener('toggle',()=>{
        if(!side.isConnected)return;
        if(card.open && ent.at)locate();
        if(card.open && ent.at) cards.forEach(x=>{if(x!==card && x.dataset.at>0)x.open=false});
        sync();
        if(card.open) {
          const showBody=()=>{
          if(!card.open||!side.isConnected||side.scrollHeight<=side.clientHeight+1)return;
          const box=card.getBoundingClientRect(),s=side.getBoundingClientRect();
          const dy=box.top<s.top?box.top-s.top:Math.min(box.top-s.top,box.bottom-s.bottom+5);
          if(box.bottom>s.bottom||box.top<s.top)side.scrollBy({top:dy,behavior:reduce.matches?'instant':'smooth'});
          };
          if(reduce.matches)showBody();else setTimeout(showBody,205);
        }
      });
      if(ent.at){
        card.onmouseenter=()=>h.classList.add('guide-hover');
        card.onmouseleave=()=>h.classList.remove('guide-hover');
      }
    });
  }
  addEventListener('resize',()=>{stickyBar();settleSoon()});

  /* ---------------------------------------------------------------- orientation: scroll-spy in the sidebar, the sticky step header */
  let spyRaf=0;
  function spy(){
    const part=ui.edge||ui.open;
    const now=$('.pt[aria-current]');if(now&&now.dataset.part===part)return;
    now?.removeAttribute('aria-current');if(part) $('.pt[data-part="'+CSS.escape(part)+'"]')?.setAttribute('aria-current','location');
  }
  function stickyBar(){
    const bar=$('#sbar');if(!bar)return;
    const row=ui.edge?$('#stage-'+ui.edge):ui.open&&$('#row-'+CSS.escape(ui.open));
    const h=hdrH(),on=!!(row&&$('.si-btn',row).getBoundingClientRect().bottom<h+2&&row.getBoundingClientRect().bottom>h+SB_H()+rem());
    if(on&&bar.dataset.current!==(ui.open||ui.edge)){
      const t=curT(),si=SIDX[ui.open],nx=ui.edge==='before'?t.steps[0]:si&&t.steps[si.i+1];
      bar.dataset.current=ui.open||ui.edge;
      $('#sbN').textContent=si?'Step '+(si.i+1)+' of '+t.steps.length:'Task '+t.num;
      $('#sbT').textContent=si?si.s.title:ui.edge==='before'?'Before you start':'Outcome';
      $('#sbX').innerHTML=nx ? `<button class="lk" type="button" data-open="${esc(nx.id)}" data-cont="1"><span>Next · <b>${esc(shortOf(nx))}</b></span>${ic.arrow}</button>` : ui.edge==='outcome'?`<button class="lk" type="button" data-finish="1">Task status ${ic.down}</button>`:`<button class="lk" type="button" data-goto="outcome">Outcome ${ic.arrow}</button>`;
    }
    if(bar.classList.contains('on')!==on){
      bar.classList.toggle('on',on);root.style.setProperty('--sb',on?SB_H()+'px':'0px');
    }
  }
  addEventListener('scroll', () => { cancelAnimationFrame(spyRaf); spyRaf = requestAnimationFrame(() => { spy(); stickyBar(); }); }, { passive: true });

  /* ---------------------------------------------------------------- repeat items: the actions update in place, the page does not move */
  function setItem(sid, k, next) {
    const t = curT(), si = SIDX[sid]; if (!si || !t) return;
    setItemIx(si.s, k); k = itemIndex(si.s);
    $$(`#proc-${CSS.escape(sid)} .tab`).forEach((b, i) => { b.setAttribute('aria-selected', i === k); b.tabIndex = i === k ? 0 : -1; });
    const panel = $('#panel-' + CSS.escape(sid)); if (!panel) return;
    panel.setAttribute('aria-labelledby', `tab-${sid}-${k}`);
    panel.innerHTML = panelBody(t, si.s);
    observe($('#row-'+ CSS.escape(sid))); layoutNotes(); setHash();
    if (next) { const tabs = $(`#proc-${CSS.escape(sid)} .tabs`); glideTo(tabs); const tb = $(`#tab-${CSS.escape(sid)}-${k}`); if (tb) tb.focus({ preventScroll: true }); }
    settleSoon();
  }

  /* ---------------------------------------------------------------- dialogs: reset progress (exactly what is removed and kept), how to read */
  function askReset() {
    closePop();
    const nd = Object.keys(ST.complete).length, np = Object.keys(ST.practice).length, ns = Object.keys(ST.answers).length;
    const d = $('#dlgReset');
    d.innerHTML = `<div class="dlg"><h2 id="rsH">Reset your progress?</h2><p>This removes, from this browser:</p>
      <ul class="rm"><li>Task completions <small>(${nd})</small></li><li>Practice records and your places in the simulations <small>(${np})</small></li><li>Your answers to the questions in steps <small>(${ns})</small></li><li>Where you left off</li></ul>
      <p class="kept">Kept: your appearance settings. This cannot be undone.</p>
      <div class="dlg-a"><button class="btn sec" type="button" data-dlg="cancel" autofocus>Cancel</button><button class="btn danger" type="button" data-dlg="reset">Reset progress</button></div></div>`;
    d.showModal(); $('[data-dlg="cancel"]', d).focus(); settleSoon();
  }
  // the legend's examples are the playbook's own: the first token of each kind it uses
  function legendRows() {
    const first = {};
    for (const t of INS) for (const s of t.steps) {
      const texts = [s.instruction, ...(s.actions || []).map(actTx), ...(Array.isArray(s.verify) ? s.verify : [s.verify]), ...((s.prerequisites || []).flatMap(p => [p.check, ...((p.setup && p.setup.parts) || []).flatMap(x => x.actions || [])]))];
      for (const x of texts) for (const m of String(x || '').matchAll(/\{(app|nav|btn|field|val|opt|see|v):([^{}]+)\}/g)) {
        let k = m[1], v = m[2]; if (k === 'v') { const it = s.repeat && s.repeat.items && s.repeat.items[0]; const y = it && it[v.trim()]; if (y == null) continue; k = 'val'; v = Array.isArray(y) ? y[0] : y; }
        if (!first[k]) first[k] = String(v);
      }
    }
    const D = { app: 'An application to open', nav: 'A place to go: page, tab or menu', btn: 'A button or link to click', field: 'A field or section', opt: 'An option to choose', val: 'A value to enter; click it to copy', see: 'What the product shows when it worked' };
    return Object.keys(D).filter(k => first[k]).map(k => `<dt>${k === 'val' ? `<span class="t-val t-demo"><span class="t-v">${esc(first[k])}</span></span>` : KINDS[k](first[k])}</dt><dd>${D[k]}</dd>`).join('');
  }
  function showHow() {
    closePop();
    const d = $('#dlgHow'), rows = legendRows();
    d.innerHTML = `<div class="dlg"><h2 id="hwH">How to read instructions</h2><p>Every instruction names what you meet in the product, written the same way throughout.</p>
      ${rows ? `<dl class="legend">${rows}</dl>` : ''}
      <div class="dlg-a"><button class="btn" type="button" data-dlg="close" autofocus>Got it</button></div></div>`;
    d.showModal(); $('[data-dlg="close"]', d).focus(); settleSoon();
  }
  $$('dialog').forEach(d => d.addEventListener('close', () => settleSoon()));

  /* ---------------------------------------------------------------- learner actions */
  function setComplete(id, on) {
    const t = TK[id]; if (!t || !t.app) return;
    if (on) { ST.complete[id] = today(); if (t.fp) ST.ver[id] = t.fp; ST.donePaths[id] = picksOf(t); } else { delete ST.complete[id]; delete ST.ver[id]; delete ST.donePaths[id]; }
    delete CHG[id];
    delete ST.pending[id];
    save();
    if (ui.view === 'task' && ui.task === id) {
      renderPlan(); spy(); rerenderHead();
      const sid = t.steps.find(s => s.applies && ST.answers[s.id] === true); if (sid) rerenderStep(sid.id);
      rerenderOutcome();
    } else if (ui.view) route();
    settleSoon();
  }
  // after a choice changes: the steps, Before you start, the outcome, the header and the plan follow it, the reading place stays
  function refreshChoices() {
    const t = curT(); if (!t || ui.view !== 'task' || !t.app) return;
    const anchor = $('#stage-before') || $('#main'), y0 = anchor.getBoundingClientRect().top;
    t.steps.forEach(x => rerenderStep(x.id)); if ($('#stage-before')) $('#stage-before').outerHTML = edgeRow(t, 'before'); syncEdges();
    rerenderOutcome(); rerenderHead(); renderPlan();
    const a2 = $('#stage-before') || $('#main'), dy = a2.getBoundingClientRect().top - y0; if (Math.abs(dy) > .5) window.scrollBy(0, dy);
    spy(); stickyBar(); settleSoon();
  }
  function setAnswer(sid, a) {   // a: true, false or null (unanswered)
    const si = SIDX[sid]; if (!si || !si.s.applies) return;
    const was = ST.answers[sid], tid = si.t.id;
    if (a == null) delete ST.answers[sid]; else ST.answers[sid] = a;
    // a completed task whose new answer adds work: say so at the question and the outcome; the learner decides (finding B)
    if (a === true && was !== true && ST.complete[tid]) ST.pending[tid] = sid; else if (a !== true && ST.pending[tid] === sid) delete ST.pending[tid];
    save();
    if (ui.view === 'task' && ui.task === tid) {
      const row = $('#row-' + CSS.escape(sid)), y0 = row ? row.getBoundingClientRect().top : 0;
      rerenderStep(sid); renderPlan(); rerenderOutcome();
      if (row) { const dy = row.getBoundingClientRect().top - y0; if (Math.abs(dy) > .5) window.scrollBy(0, dy); }
      spy();
    }
    settleSoon();
  }

  /* ---------------------------------------------------------------- events */
  document.addEventListener('click', e => {
    const el = e.target.closest('button, a'); if (!el) return;
    const d = el.dataset;
    if (d.dlg) {
      const dl = el.closest('dialog');
      if (d.dlg === 'reset') {
        const keepAt = null; ST = blank(); ST.at = keepAt; for (const k of Object.keys(CHG)) delete CHG[k]; save(); ui.disc = {}; ui.lastOpen = {}; ui.unsure = {};
        dl.close();
        if (location.hash === '#welcome') route(); else location.hash = '#welcome';
      } else dl.close();
      settleSoon(); return;
    }
    if (el.id === 'navBtn') { setNav(!look.nav); return; }
    if (el.id === 'lookBtn') { popOpen && popOpen.p.id === 'look' ? closePop() : openPop('look'); return; }
    if (el.id === 'menuBtn') { popOpen && popOpen.p.id === 'menu' ? closePop() : openPop('menu'); return; }
    if (d.themeSet) { look.theme = d.themeSet; applyLook(); renderLook(); $(`[data-theme-set="${d.themeSet}"]`).focus(); return; }
    if (d.accentSet) { look.accent = d.accentSet; applyLook(); renderLook(); $(`[data-accent-set="${d.accentSet}"]`).focus(); return; }
    if (d.navSet) { setNav(!look.nav); renderLook(); $('[data-nav-set]').focus(); return; }
    if (d.lookReset) { const navWas = look.nav; Object.assign(look, LK.DEF, { nav: navWas }); applyLook(); if (navWas !== LK.DEF.nav) setNav(LK.DEF.nav); renderLook(); $('[data-look-reset]').focus(); return; }
    if (d.howto) { showHow(); return; }
    if (d.alldel) { closePop(); if (location.hash === '#deliverables') route(); else location.hash = '#deliverables'; return; }
    if (d.whatsnext) { closePop(); if (location.hash === '#next') route(); else location.hash = '#next'; return; }
    if (d.xback) { history.back(); return; }
    if (d.xref) { history.replaceState({ ...(history.state || {}), pebY: window.scrollY, pebOpen: $$('#main details').map((x, k) => x.open ? k : -1).filter(k => k >= 0) }, '', location.hash); ui.back = { label: hereLabel(), from: location.hash, to: el.getAttribute('href') }; return; }
    if (d.askreset) { askReset(); return; }
    if (d.phase) { togglePhase(d.phase); return; }
    if(d.finish){const btn=$('#outcome [data-complete]');if(btn){btn.focus({preventScroll:true});btn.scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'})}return}
    if (d.fold) {openEdge(d.fold,true);return}
    if(el.matches('a.tk-a[aria-current]')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){
      e.preventDefault();closeDrawer(); ++glideId;
      window.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'});return;
    }
    if (d.part) {
      e.preventDefault(); closeDrawer();
      if (d.part === 'before') openEdge('before');
      else if (d.part === 'outcome') gotoOutcome();
      else if (ui.open === d.part) glideTo($('#h-' + CSS.escape(d.part)));
      else openStep(d.part, { toggle: false });
      settleSoon();
    } else if (d.open) {
      openStep(d.open, { focus: !!d.cont || e.detail === 0, toggle: !d.cont });
    } else if (d.item) {
      const [sid, k] = d.item.split('|'); const si = SIDX[sid]; if (!si) return;
      if (+k === itemIndex(si.s) && !d.next) return;
      setItem(sid, +k, !!d.next);
    } else if (d.disc != null) {
      const [id, mode] = d.disc.split('|');
      const cur = ui.disc[id] || '';
      ui.disc[id] = mode && cur !== mode ? mode : '';
      refreshPrereq(id, !ui.disc[id] && mode === '');
    } else if (d.path != null) {
      // the learner's implementation path: kept for the playbook; every step and note of the task follows it
      const [cid, oid] = d.path.split('|'); if (!CHOICES[cid] || !optOf(cid, oid)) return;
      ST.paths[cid] = oid; ui.chOpen[cid] = false; save();
      refreshChoices();
      const f = $(`#ch-${CSS.escape(cid)} [data-chopen]`) || $(`#ch-${CSS.escape(cid)} [data-path="${cid}|${oid}"]`); if (f) f.focus({ preventScroll: true });
    } else if (d.chopen) {
      ui.chOpen[d.chopen] = true; refreshChoices();
      const f = $(`#ch-${CSS.escape(d.chopen)} [aria-checked="true"]`) || $(`#ch-${CSS.escape(d.chopen)} [data-path]`); if (f) f.focus({ preventScroll: true });
    } else if (d.chchange) {
      ui.chOpen[d.chchange] = true; openEdge('before');
      const c = $('#ch-' + CSS.escape(d.chchange)); if (c) { glideTo(c); const f = $('[aria-checked="true"]', c) || $('[data-path]', c); if (f) f.focus({ preventScroll: true }); }
    } else if (d.pathkeep || d.pathreopen) {
      const tid = ui.task, t = TK[tid]; if (!t) return;
      if (d.pathreopen) setComplete(tid, false); else { ST.donePaths[tid] = picksOf(t); save(); refreshChoices(); }
      const f = $('#outcome [data-complete]'); if (f && d.pathreopen) f.focus({ preventScroll: true });
    } else if (d.scope != null) {
      const [sid, a] = d.scope.split('|');
      setAnswer(sid, a === 'yes' ? true : a === 'no' ? false : null);
      const f = a ? $(`#row-${CSS.escape(sid)} [data-scope="${sid}|${a === 'yes' ? '' : 'no'}"]`) : $(`#row-${CSS.escape(sid)} [data-scope="${sid}|yes"]`);
      if (f) f.focus({ preventScroll: true });
    } else if (d.keepchg) {
      const tid = ui.task, t = TK[tid]; if (t && t.fp) ST.ver[tid] = t.fp; delete CHG[tid];
      save(); renderPlan(); rerenderHead(); rerenderOutcome(); spy(); settleSoon();
    } else if (d.reopen || d.keep) {
      const tid = ui.task, sid = ST.pending[tid]; delete ST.pending[tid];
      if (d.reopen) delete ST.complete[tid];
      save();
      if (d.reopen) { renderPlan(); rerenderHead(); }
      if (sid) rerenderStep(sid);
      rerenderOutcome(); spy();
      const f = sid && $(`#row-${CSS.escape(sid)} [data-scope="${sid}|"]`); if (f) f.focus({ preventScroll: true });
      settleSoon();
    } else if (d.unsure) {
      ui.unsure[d.unsure] = !ui.unsure[d.unsure];
      el.setAttribute('aria-expanded', ui.unsure[d.unsure]); $('#un-' + CSS.escape(d.unsure)).hidden = !ui.unsure[d.unsure];
      layoutNotes(); settleSoon();
    } else if (d.goto === 'outcome') {
      gotoOutcome();
    } else if (d.sbtop) {
      const h=ui.edge?$('[data-fold="'+ui.edge+'"]'):ui.open&&$('#h-'+CSS.escape(ui.open));if(h){glideTo(h);h.focus({preventScroll:true})}
    } else if (d.complete) {
      setComplete(ui.task, d.complete === '1');
      const f = $(d.complete === '1' ? '#outcome .nextc .btn' : '#outcome [data-complete]') || $('#outcome [data-complete]'); if (f) f.focus({ preventScroll: true });
    } else if (d.jump) {
      const j = $('#' + CSS.escape(d.jump)); if (j) { glideTo(j); j.focus({ preventScroll: true }); }
    } else if (d.practice) {
      const [sid, mode] = d.practice.split('|'); openPractice(sid, mode === 'resume');
    } else if (d.drawer != null) {
      d.drawer === '1' ? openDrawer() : closeDrawer();
    }
  });
  function refreshPrereq(id, backToLine) {
    const box = $('#pq-' + CSS.escape(id)); if (!box) return;
    const li = box.parentElement, t = curT();
    const p = (t.prerequisites || []).concat(...t.steps.map(s => s.prerequisites || [])).find(x => x.id === id);
    const lineTop = li.getBoundingClientRect().top;
    li.innerHTML = $('.cn', li) ? `<span class="cn" aria-hidden="true">${$('.cn', li).textContent}</span><div>${prereq(p)}</div>` : prereq(p);
    if (backToLine) { const nt = li.getBoundingClientRect().top; if (nt < hdrH()) window.scrollBy(0, nt - lineTop); }
    const f = $(`[data-disc^="${CSS.escape(id)}|"]${ui.disc[id] ? `[data-disc="${CSS.escape(id)}|${ui.disc[id]}"]` : '.lk:not(.quiet)'}`, li) || $(`[data-disc^="${CSS.escape(id)}|"]`, li);
    if (f) f.focus({ preventScroll: true });
    if (ui.disc[id] === 'set') { const more = $('#pq-' + CSS.escape(id)), r = more.getBoundingClientRect(); if (r.bottom > innerHeight - 16) window.scrollBy({ top: Math.min(r.bottom - innerHeight + 24, r.top - target() - 3 * rem()), behavior: 'auto' }); }
    layoutNotes(); settleSoon();
  }
  document.addEventListener('keydown', e => {
    const tab = e.target.closest && e.target.closest('.tab');
    if (tab && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End')) {
      const tabs = $$('.tab', tab.parentElement), i = tabs.indexOf(tab);
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      e.preventDefault(); const [sid] = tab.dataset.item.split('|'); setItem(sid, j); const nt = $(`#tab-${CSS.escape(sid)}-${j}`); if (nt) nt.focus({ preventScroll: true });
    }
    const rg = e.target.closest && e.target.closest('[role="radiogroup"]');
    if (rg && /^Arrow(Right|Left|Up|Down)$/.test(e.key)) {
      const bs = $$('[role="radio"]', rg), i = bs.indexOf(e.target), j = (i + (/Right|Down/.test(e.key) ? 1 : -1) + bs.length) % bs.length;
      e.preventDefault(); bs[j].click();
    }
    if (e.key === 'Escape') {
      if (pxS) { e.preventDefault(); closePractice(true); return; }
      if (popOpen) { closePop(true); return; }
      if (document.body.classList.contains('drawer')) closeDrawer(true);
    }
    if (e.key === '[' && !e.ctrlKey && !e.metaKey && !e.altKey && !pxS && !$('dialog[open]') && !(e.target.closest && e.target.closest('input, textarea, [contenteditable]'))) { e.preventDefault(); setNav(!look.nav); }
  });
  window.addEventListener('hashchange', () => {
    if (pxS) return;
    const st = history.state, y = st && st.pebY;
    if (ui.back && location.hash !== ui.back.to && location.hash !== ui.back.from) ui.back = null;
    route();
    if (y != null) {   // back from a cross-reference: the reading place the learner left
      // the explanations the learner had open are open again, before the reading place is restored
      const ds = $$('#main details'); (st.pebOpen || []).forEach(k => { if (ds[k]) ds[k].open = true; });
      ui.back = null; history.replaceState({ ...st, pebY: undefined, pebOpen: undefined }, '', location.hash); ++glideId;
      requestAnimationFrame(() => requestAnimationFrame(() => { window.scrollTo(0, y); spy(); stickyBar(); settleSoon(); }));
    }
    renderBack();
  });

  /* ---------------------------------------------------------------- the drawer (beside the product, 900 px and narrower) */
  function openDrawer() { document.body.classList.add('drawer'); $('#cbtn').setAttribute('aria-expanded', 'true'); $('#main').inert = true; $('#top').inert = true; const c = $('.pt[aria-current]', $('#plan')) || $('.tk.cur .tk-a', $('#plan')) || $('.dr-x'); setTimeout(() => { keepInView(c); c.focus({ preventScroll: true }); settleSoon(); }, 30); }
  function closeDrawer(focusBtn) { if (!document.body.classList.contains('drawer')) return; document.body.classList.remove('drawer'); $('#cbtn').setAttribute('aria-expanded', 'false'); $('#main').inert = false; $('#top').inert = false; if (focusBtn) $('#cbtn').focus(); settleSoon(); }
  // the drawer exists only at the narrow layout: crossing to the wide one closes it (no inert content left behind), and focus
  // that was inside the drawer moves to the same place in the plan sidebar; the wide layout's own sidebar choice is untouched
  const narrowMQ = matchMedia('(max-width: 900px)');
  narrowMQ.addEventListener('change', e => {
    if (e.matches || !document.body.classList.contains('drawer')) return;
    const inDrawer = $('#plan').contains(document.activeElement);
    closeDrawer(false);
    if (inDrawer && document.activeElement && document.activeElement.offsetParent === null) ($('.tk.cur .tk-a', $('#plan')) || $('#main')).focus({ preventScroll: true });
  });
  $('#cbtn').addEventListener('click', openDrawer);
  $('#scrim').addEventListener('click', () => closeDrawer(true));

  /* ---------------------------------------------------------------- guided practice (PLAYBOOK-12 to PLAYBOOK-15): the real simulation
     over the page. A fresh frame per opening, removed on close; one history entry per opening, so "Back to step N", the browser's
     Back and Escape (in the playbook, or forwarded by the bridge when the simulation did not use it) all return in one action.
     Practised = the completion page reached after every chapter from the linked one was seen, counted across sessions. */
  const px = $('#px'), stage = $('#pxStage'), load = $('#pxLoad');
  let pxS = null, pmUrl = null;
  const PMT = [];   // measured practice launches (for the check and the packaging measurements)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  // the practice page's address: beside the playbook (folder package), or opened from memory (single file; decoded once)
  async function pmBase() {
    if (PX.package === 'folder') return PX.src;
    if (pmUrl) return pmUrl;
    try {
      const b64 = $('#pebpx').textContent.trim(); let bin;
      try { bin = await (await fetch('data:application/octet-stream;base64,' + b64)).blob(); }
      catch (e) { const a = atob(b64), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); bin = new Blob([u]); }
      const html = await new Response(bin.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
      pmUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      return pmUrl;
    } catch (e) { return null; }
  }
  const backLabel = n => `${ic.back}Back to step ${n}<kbd class="esc" title="Escape returns you to the playbook">Esc</kbd>`;
  function pxPlain() {
    const p = pxS;
    $('#pxBar').classList.remove('done', 'skip'); $('#pxGo').hidden = true;
    $('#pxT').textContent = 'Practising · ' + p.g.title;
    $('#pxS').textContent = 'A simulation: nothing here changes your environment. ' + p.values;
    $('#pxClose').innerHTML = backLabel(p.n); $('#pxClose').className = 'btn sec';
  }
  async function openPractice(sid, resume) {
    const si = SIDX[sid]; if (!si || pxS) return;
    const p = prOf(si.s); if (!p) return;
    const g = PG[p.guide], entryCh = p.chapter ? p.chapter - 1 : 0, r = recOf(p.guide);
    if (!resume && r) { delete r.at; save(); }
    const at = resume && r && r.at ? r.at : g.chapters[entryCh].at;
    closePop();
    pxS = { sid, guide: p.guide, g, entryCh, n: si.i + 1, values: simValues(si.t, si.s, true), focus: document.activeElement, y: window.scrollY, ready: false, failed: false, t0: performance.now(), frame: null };
    pxPlain();
    $('#pxCtr').textContent = resume && r && r.num ? `Step ${r.num} of ${r.total}` : `Step 1 of ${g.steps || '…'}`;
    load.classList.remove('gone'); $('#pxLoadT').textContent = 'Opening the simulation…';
    px.hidden = false; root.style.overflow = 'hidden'; ['#top', '#shell'].forEach(q => { $(q).inert = true; });
    history.pushState({ pebPractice: sid }, '', location.href);
    $('#pxClose').focus();
    settleSoon();
    const my = pxS, base = await pmBase();
    if (pxS !== my) return;
    if (!base) return pxFail();
    const f = document.createElement('iframe');
    f.title = 'Practice simulation: ' + g.title; f.setAttribute('allow', 'fullscreen');
    f.src = base + '#guide=' + encodeURIComponent(p.guide) + '&step=' + encodeURIComponent(at);
    my.frame = f; stage.insertBefore(f, load);
    my.timer = setTimeout(() => { if (pxS === my && !my.ready) pxFail(); }, 45000);
  }
  function pxFail() {
    if (!pxS) return; pxS.failed = true; clearTimeout(pxS.timer);
    $('#pxLoadT').textContent = PX.package === 'folder' ? 'The simulation could not be opened. Keep the “practice” folder next to this playbook file, then try again.' : 'The simulation could not be opened. Go back and try again.';
    $('#pxLoad .spin').hidden = true;
    settleSoon();
  }
  function closePractice(viaHistory) {
    if (!pxS) return;
    if (viaHistory && history.state && history.state.pebPractice) { history.back(); return; }   // popstate closes it
    const { sid, frame, timer, focus, y } = pxS; pxS = null;
    clearTimeout(timer); if (frame) frame.remove(); root.classList.remove('frame-focus');
    $('#pxLoad .spin').hidden = false;
    ['#top', '#shell'].forEach(q => { $(q).inert = false; }); px.hidden = true; root.style.overflow = '';
    window.scrollTo(0, y);
    const si = SIDX[sid], sim = $('#sim-' + CSS.escape(sid)); if (sim && si) sim.outerHTML = simHtml(si.t, si.s);
    const w = $(`#proc-${CSS.escape(sid)} .acts-wrap`) || $('#proc-' + CSS.escape(sid));
    if (w) { w.classList.remove('flash'); void w.offsetWidth; w.classList.add('flash'); setTimeout(() => { w.classList.remove('flash'); settleSoon(); }, 1400); }
    const back = $('#sim-' + CSS.escape(sid) + ' .btn') || focus;
    if (back && back.isConnected) back.focus({ preventScroll: true });
    layoutNotes(); settleSoon();
  }
  $('#pxClose').addEventListener('click', () => closePractice(true));
  $('#pxGo').addEventListener('click', () => {
    if (!pxS || !pxS.goAt || !pxS.frame) return;
    pxS.frame.contentWindow.postMessage({ peb: 'practice', type: 'go', guide: pxS.guide, at: pxS.goAt }, '*');
    pxS.goAt = null; pxPlain(); settleSoon();
  });
  window.addEventListener('popstate', () => { if (pxS) closePractice(false); });
  /* where Esc works: the bar says it honestly (forwarded by the simulation when it did not use the key itself) */
  window.addEventListener('blur', () => setTimeout(() => { if (pxS && document.activeElement && document.activeElement.tagName === 'IFRAME') root.classList.add('frame-focus'); }, 0));
  window.addEventListener('focus', () => root.classList.remove('frame-focus'));
  window.addEventListener('message', e => {
    const d = e.data; if (!pxS || !pxS.frame || e.source !== pxS.frame.contentWindow || !d || d.peb !== 'practice' || d.guide !== pxS.guide) return;
    if (d.type === 'key' && d.key === 'Escape') { closePractice(true); return; }
    if (d.type !== 'step') return;
    const my = pxS, g = my.guide;
    if (d.settled && !my.ready) { my.ready = true; clearTimeout(my.timer); load.classList.add('gone'); PMT.push({ guide: g, ms: Math.round(performance.now() - my.t0) }); }
    const rec = ST.practice[g] || (ST.practice[g] = { seen: [] });
    rec.seen = rec.seen || [];
    if (d.kind === 'done') {
      if (my.practised) return settleSoon();
      const nCh = d.chapters || (my.g.chapters || []).length;
      const missing = []; for (let c = my.entryCh; c < nCh; c++) if (!rec.seen.includes(c)) missing.push(c);
      if (!missing.length) {
        my.practised = true; rec.done = today(); rec.last = rec.done; delete rec.at; rec.seen = []; save();
        $('#pxBar').classList.remove('skip'); $('#pxBar').classList.add('done'); $('#pxGo').hidden = true;
        $('#pxT').textContent = 'Practised. Now do it in your environment';
        $('#pxS').textContent = `Step ${my.n} shows the same actions with the values to use in your environment.`;
        $('#pxClose').innerHTML = `Continue with step ${my.n}${ic.arrow}`; $('#pxClose').className = 'btn lg';
      } else {
        save();
        const ch = my.g.chapters || [], names = missing.map(c => (ch[c] || {}).title || `part ${c + 1}`), first = ch[missing[0]];
        $('#pxBar').classList.remove('done'); $('#pxBar').classList.add('skip');
        $('#pxT').textContent = 'Almost there';
        $('#pxS').textContent = `You skipped ${listJoin(names)}. Practise ${missing.length > 1 ? 'them' : 'it'} to count this simulation as practised.`;
        my.goAt = first && first.at;
        if (my.goAt) { $('#pxGo').hidden = false; $('#pxGo').innerHTML = `Practise ${esc(first.title)}${ic.arrow}`; $('#pxGo').className = 'btn'; }
        else { $('#pxGo').hidden = true; $('#pxS').textContent += ' Start over from the simulation card to see them.'; }
        $('#pxClose').innerHTML = backLabel(my.n); $('#pxClose').className = 'btn sec';
      }
      return settleSoon();
    }
    if (d.at && d.num) {
      if (!rec.seen.includes(d.chapter)) rec.seen.push(d.chapter);
      Object.assign(rec, { at: d.at, num: d.num, total: d.total, last: today() }); save();
      $('#pxCtr').textContent = `Step ${d.num} of ${d.total}`;
      if ($('#pxBar').classList.contains('skip') || $('#pxBar').classList.contains('done')) { my.practised = false; pxPlain(); }
    }
    settleSoon();
  });

  /* ---------------------------------------------------------------- the runtime's surface for the browser check */
  Object.assign(RT, {
    view: () => ({ view: ui.view, task: ui.task, open: ui.open, item: ui.open && SIDX[ui.open].s.repeat ? itemIndex(SIDX[ui.open].s) : null }),
    state: () => JSON.parse(JSON.stringify(ST)), storage: () => !!store,
    go: h => { location.hash = h; }, complete: (id, on) => setComplete(id, on !== false), answer: (sid, a) => setAnswer(sid, a),
    pick: (cid, oid) => { if (!CHOICES[cid] || !optOf(cid, oid)) return false; ST.paths[cid] = oid; ui.chOpen[cid] = false; save(); refreshChoices(); return true; }, pickOf: cid => CHOICES[cid] ? pickOf(cid) : null,
    required: () => REQ.map(t => t.id), optional: () => OPT.map(t => t.id), inScope: () => INS.map(t => t.id),
    progress: () => ({ req: nReq(), of: REQ.length, opt: nOpt(), optOf: OPT.length }),
    nextRequired: id => { const n = TK[id] && nextReq(TK[id]); return n ? n.id : null; }, number: id => TK[id] ? TK[id].num || null : null,
    look: () => ({ ...look }),
    practice: { links: () => INS.flatMap(t => t.steps.filter(prOf).map(s => ({ task: t.id, step: s.id, guide: s.practice.guide, chapter: s.practice.chapter || 1 }))),
      open: (sid, mode) => openPractice(sid, mode === 'resume'), close: () => closePractice(true),
      info: () => pxS ? { open: true, guide: pxS.guide, step: pxS.sid, ready: !!pxS.ready, failed: !!pxS.failed, frames: $$('#pxStage iframe').length, src: pxS.frame ? pxS.frame.getAttribute('src') : null, bar: $('#pxBar').className } : { open: false, frames: $$('#pxStage iframe').length },
      times: () => PMT.slice(), available: () => PXOK, package: () => PX && PX.package }
  });

  /* start: the address, else the saved place, else the overview */
  navChrome();
  route(true);
})();
