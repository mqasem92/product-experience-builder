// Coach (Guide Template). Presentation of an interactive guide: chapter tabs in the header, the captured screen on
// the left, the learning panel on the right; appearance (Light, Dark, System; accent with automatic contrast);
// panel resize, compact panel, focus mode and focus zoom. Behaviour comes from factory/player/guide-runtime.js.
// A composed guide (GUIDE.tasks, factory/guides/build-composed.js) has several tasks: the header shows the current
// task's chapters (the tasks on the introduction, task cards and completion), a task card opens every later task and
// the completion summarizes all tasks. Without GUIDE.tasks nothing changes.
(() => {
  const P = window.DemoPlayer, G = typeof GUIDE === 'object' ? GUIDE : null;
  if (!G || !window.GuideRuntime) return;
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bold = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const inline = s => bold(esc(s));
  // learner markdown: paragraphs, "- " lists, "### Heading" sections (Why it matters, Understanding options,
  // Examples, Best practices, …) and one "Tip: …" line
  const md = s => String(s || '').trim().split(/\n\s*\n/).filter(Boolean).map(block => {
    let lines = block.split('\n').map(l => l.trim()).filter(Boolean), out = '';
    while (lines.length && /^#{2,4}\s+/.test(lines[0])) { out += '<h4 class="p-sh">' + inline(lines.shift().replace(/^#{2,4}\s+/, '')) + '</h4>'; }
    if (!lines.length) return out;
    if (lines.every(l => l.startsWith('- '))) return out + '<ul>' + lines.map(l => '<li>' + inline(l.slice(2)) + '</li>').join('') + '</ul>';
    const t = lines.join(' ');
    return out + (/^Tip:/i.test(t) ? '<p class="tip"><span class="tip-k">Tip</span>' + inline(t.replace(/^Tip:\s*/i, '')) + '</p>' : '<p>' + inline(t) + '</p>');
  }).join('');
  // instruction (the step's narration): values to type or choose become value chips (typed ones can be copied)
  const instr = i => P.narrationHtml(i).replace(/\b(type|enter|add|Select|select|and)\s+<strong>(.+?)<\/strong>/g, (m, v, x) =>
    v + ' <span class="val' + (x.replace(/<[^>]+>/g, '').length > 40 ? ' long' : '') + '"' + (/type|enter|add|and/.test(v) ? ' data-copy' : '') + '>' + x + '</span>');
  const text = i => P.narrationHtml(i).replace(/<\/p><p>/g, ' ').replace(/<\/?p>/g, '');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const raf2 = f => requestAnimationFrame(() => requestAnimationFrame(f));
  const root = document.documentElement, app = $('#app');

  // ---- appearance (shell only; the captured screens keep their own colours) ----
  const params = new URLSearchParams(location.search);
  const ACCENTS = { orange: '#e8590c', violet: '#6d5dfc', blue: '#2f6fed', teal: '#0f9f8f', rose: '#e5484d', amber: '#f5a524' };
  const A = { mode: 'light', accent: 'orange', ...(G.appearance || {}) };
  if (/^(light|dark|system)$/.test(params.get('mode') || '')) A.mode = params.get('mode');
  const qa = params.get('accent') || '';
  if (ACCENTS[qa]) A.accent = qa; else if (/^[0-9a-f]{6}$/i.test(qa)) A.accent = '#' + qa;
  const darkQ = matchMedia('(prefers-color-scheme: dark)');
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  const lum = c => { const f = v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; const [r, g, b] = c.map(f); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // Filled controls keep white text whenever the colour allows it (>= 3:1), the fill darkened just enough for 4.5:1;
  // genuinely light colours (amber, yellow) use near-black text; accent text reaches 4.5:1 on the panel.
  function appearance() {
    const mode = A.mode === 'system' ? (darkQ.matches ? 'dark' : 'light') : A.mode; root.dataset.mode = mode;
    const a = rgb(ACCENTS[A.accent] || (/^#[0-9a-f]{6}$/i.test(A.accent) ? A.accent : ACCENTS.orange)), card = mode === 'dark' ? rgb('#15181d') : [1, 1, 1];
    const W = [1, 1, 1], K = rgb('#16181d'), white = contrast(a, W) >= 3;
    let fill = a; if (white) for (let k = .04; contrast(fill, W) < 4.5 && k <= 1; k += .04) fill = mixc(a, [0, 0, 0], k);
    let t = a; for (let k = .05; contrast(t, card) < 4.5 && k <= 1; k += .05) t = mixc(a, mode === 'dark' ? W : K, k);
    for (const [k, v] of [['--accent', hex(a)], ['--accent-fill', hex(fill)], ['--accent-ink', white ? '#ffffff' : '#16181d'], ['--accent-text', hex(t)]]) root.style.setProperty(k, v);
  }
  P.scope.on(darkQ, 'change', () => { if (A.mode === 'system') appearance(); });
  appearance();

  // ---- viewport: the screen keeps its captured aspect ratio inside the main area (fit, never stretched) ----
  const V = { pw: 0, compact: false, focus: false, shell: null, ins: null, grp: undefined };
  function layout() {
    const m = $('#main'), slot = $('#stage-slot'); if (!m || !slot) return;
    const vp = P.viewport || { width: 1920, height: 945 }, pad = 12, hero = /intro|done|task/.test(R.cur().kind);
    const strip = V.focus && !hero ? $('#fstrip').offsetHeight + 10 : 0;
    const aw = m.clientWidth - 2 * pad, ah = m.clientHeight - strip - 2 * pad, s = Math.max(0.01, Math.min(aw / vp.width, ah / vp.height));
    const w = vp.width * s, h = vp.height * s;
    Object.assign(slot.style, { left: Math.round(pad + (aw - w) / 2) + 'px', top: Math.round(strip + pad + (ah - h) / 2) + 'px', width: Math.round(w) + 'px', height: Math.round(h) + 'px' });
    P.relayout();
  }

  // ---- chrome ----
  const ARROW_L = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ARROW_R = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHECK = '<svg viewBox="0 0 16 16" width="11" height="11"><path d="M3.5 8.4 6.6 11.3 12.5 4.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const COPY = '<svg viewBox="0 0 16 16" width="12" height="12"><rect x="5.5" y="5.5" width="8" height="8" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 3.5v-.3A1.7 1.7 0 0 0 8.8 1.5H4.2A1.7 1.7 0 0 0 2.5 3.2v4.6a1.7 1.7 0 0 0 1.7 1.7h.3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
  const BULB = '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 1.8a4.4 4.4 0 0 0-2.6 8c.5.4.8.9.8 1.5v.4h3.6v-.4c0-.6.3-1.1.8-1.5A4.4 4.4 0 0 0 8 1.8zM6.4 13.6h3.2M7 15h2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const I_ZOOM_IN = '<svg viewBox="0 0 18 18" width="17" height="17"><circle cx="7.8" cy="7.8" r="5.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m11.8 11.8 4 4M5.4 7.8h4.8M7.8 5.4v4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const I_ZOOM_OUT = '<svg viewBox="0 0 18 18" width="17" height="17"><circle cx="7.8" cy="7.8" r="5.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m11.8 11.8 4 4M5.4 7.8h4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const I_NARROW = '<svg viewBox="0 0 18 18" width="17" height="17"><rect x="1.8" y="3" width="14.4" height="12" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 3v12" stroke="currentColor" stroke-width="1.5"/><path d="m4.6 7.2 1.8 1.8-1.8 1.8M8.6 7.2 6.8 9l1.8 1.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" transform="translate(1.2 0)"/></svg>';
  const I_HIDE = '<svg viewBox="0 0 18 18" width="17" height="17"><rect x="1.8" y="3" width="14.4" height="12" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 3v12" stroke="currentColor" stroke-width="1.5"/><path d="m12.8 7 2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const I_SHOW = '<svg viewBox="0 0 18 18" width="17" height="17"><rect x="1.8" y="3" width="14.4" height="12" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 3v12" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/><path d="m14.6 7-2 2 2 2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const tool = (a, on, icon, label) => '<button class="tb-b' + (on ? ' on' : '') + '" data-a="' + a + '" data-label="' + label + '" aria-label="' + label + '" aria-pressed="' + !!on + '">' + icon + '</button>';
  const toolbar = () => '<span class="tb">' + tool('zoom', R.S.zoom, R.S.zoom ? I_ZOOM_OUT : I_ZOOM_IN, R.S.zoom ? 'Zoom out (Z)' : 'Zoom in on the step (Z)') +
    (V.focus ? tool('focus', true, I_SHOW, 'Show the panel (F)') : tool('compact', V.compact, I_NARROW, V.compact ? 'Wider panel (C)' : 'Narrower panel (C)') + tool('focus', false, I_HIDE, 'Hide the panel: focus mode (F)')) + '</span>';
  const kind = () => R.cur().kind, last = () => R.L.length - 1;
  const nowCh = () => kind() === 'done' ? P.chapters.length : R.chapterOf(R.S.k);
  const chState = c => c < nowCh() ? 'done' : c === nowCh() && kind() !== 'intro' ? 'now' : kind() === 'intro' && c === 0 ? 'now' : 'next';
  const counter = () => kind() === 'intro' ? R.TOTAL + ' steps' : kind() === 'done' ? 'Complete' : kind() === 'task' ? 'Task ' + (taskOf(R.S.k) + 1) + ' of ' + TK.length : R.num[R.S.k] + ' / ' + R.TOTAL;
  const progress = () => kind() === 'done' ? 1 : kind() === 'intro' ? 0 : kind() === 'task' ? ((R.num[R.S.k + 1] || 1) - 1) / R.TOTAL : R.num[R.S.k] / R.TOTAL;
  function ring(p) { const r = 15, C = 2 * Math.PI * r; return '<svg class="ring" viewBox="0 0 36 36" width="34" height="34"><circle cx="18" cy="18" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".14" stroke-width="3"/><circle cx="18" cy="18" r="' + r + '" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - p)) + '" transform="rotate(-90 18 18)"/></svg>'; }
  const brand = () => TK && !hero()
    ? '<div class="brand"><span class="brand-m"></span><div><div class="brand-e">Task ' + (taskOf(R.S.k) + 1) + ' of ' + TK.length + '</div><div class="brand-t">' + esc(TK[taskOf(R.S.k)].title) + '</div></div></div>'
    : '<div class="brand"><span class="brand-m"></span><div><div class="brand-e">Interactive guide</div><div class="brand-t">' + esc(P.title) + '</div></div></div>';
  const TK = Array.isArray(G.tasks) && G.tasks.length ? G.tasks : null;
  const taskOf = k => R.L[k].task | 0, hero = () => /intro|done|task/.test(kind());
  const taskState = t => kind() === 'done' || t < taskOf(R.S.k) ? 'done' : t === taskOf(R.S.k) ? 'now' : 'next';
  const firstOfTask = t => R.L.findIndex(s => (s.task | 0) === t && (t ? true : s.kind !== 'intro'));
  const taskTabs = () => '<div class="tabs-w" data-fit="full"><nav class="tabs">' + TK.map((x, t) => '<button class="tab ' + taskState(t) + '" data-task="' + t + '" title="' + esc(x.title) + '"><span class="tab-n">' + (taskState(t) === 'done' ? CHECK : t + 1) + '</span><span class="tab-l">' + esc(x.title) + '</span></button>').join('<span class="tab-sep"></span>') + '</nav></div>';
  const chapterTabs = () => { const [a, b] = TK[taskOf(R.S.k)].chapters; return '<div class="tabs-w" data-fit="full"><nav class="tabs">' + P.chapters.slice(a, b + 1).map((x, j) => { const k = a + j; return '<button class="tab ' + chState(k) + '" data-ch="' + k + '" title="' + esc(x.title) + '"><span class="tab-n">' + (chState(k) === 'done' ? CHECK : j + 1) + '</span><span class="tab-l">' + esc(x.title) + '</span></button>'; }).join('<span class="tab-sep"></span>') + '</nav></div>'; };
  const tabs = () => TK ? (hero() ? taskTabs() : chapterTabs()) : '<div class="tabs-w" data-fit="full"><nav class="tabs">' + P.chapters.map((x, k) => '<button class="tab ' + chState(k) + '" data-ch="' + k + '" title="' + esc(x.title) + '"><span class="tab-n">' + (chState(k) === 'done' ? CHECK : k + 1) + '</span><span class="tab-l">' + esc(x.title) + '</span></button>').join('<span class="tab-sep"></span>') + '</nav></div>';
  // all labels when they fit; otherwise only the current chapter keeps its label; if still too wide, scroll
  function fitTabs() {
    const w = $('.tabs-w'); if (!w) return;
    for (const m of ['full', 'compact', 'scroll']) { w.dataset.fit = m; if (m === 'scroll' || w.querySelector('.tabs').scrollWidth <= w.clientWidth) break; }
    const a = w.querySelector('.tab.now');
    if (w.dataset.fit === 'scroll' && a) w.scrollTo({ left: a.offsetLeft - (w.clientWidth - a.offsetWidth) / 2, behavior: RM ? 'auto' : 'smooth' });
  }
  const nextLabel = () => kind() === 'intro' ? 'Start' : R.S.k === last() - 1 ? 'Finish' : 'Next';
  const navBtns = label => '<button class="nb prev" data-a="prev" aria-label="Previous step"' + (R.S.k === 0 ? ' disabled' : '') + '>' + ARROW_L + '</button><button class="nb next" data-a="next">' + (label ? '<span>' + label + '</span>' : '') + ARROW_R + '</button>';
  function instrBlock(cls) {
    const g = R.group(R.S.k);
    if (!g) return '<div class="' + cls + '">' + instr(R.cur().i) + '</div>';
    return '<div class="' + cls + '"><ol class="acts">' + g.ks.map((k, j) => '<li class="' + (j < g.sub ? 'done' : j === g.sub ? 'now' : 'next') + '"><span class="acts-n">' + (j < g.sub ? CHECK : j + 1) + '</span><div><div class="acts-t">' + esc(P.steps[R.L[k].i].title) + '</div>' + (j === g.sub ? '<div class="acts-i">' + instr(R.L[k].i) + '</div>' : '') + '</div></li>').join('') + '</ol></div>';
  }
  const T = G.task || {};
  function heroIntro() {
    if (TK) return '<div class="hero-card intro"><div class="h-e">Interactive guide · ' + TK.length + ' tasks' + (T.product ? ' · ' + esc(T.product) : '') + '</div><h1>' + esc(P.title) + '</h1><p class="h-lead">' + inline(G.intro.lead) + '</p>' +
      (T.minutes ? '<div class="h-meta"><span>about ' + T.minutes + ' min</span><span>' + R.TOTAL + ' steps</span></div>' : '') +
      '<div class="h-sec"><div class="h-k">In this guide</div><ol class="h-tasks">' + TK.map((x, t) => '<li><span class="h-tn">' + (t + 1) + '</span><span><b>' + esc(x.title) + '</b>' + (x.minutes ? '<span class="h-tm">about ' + x.minutes + ' min</span>' : '') + '</span></li>').join('') + '</ol></div>' +
      ((T.prerequisites || []).length ? '<div class="h-pre"><div class="h-k">Before you start</div><ul>' + T.prerequisites.map(t => '<li>' + inline(t) + '</li>').join('') + '</ul></div>' : '') +
      '<div class="h-cta"><button class="btn primary" data-a="next">Start the guide' + ARROW_R + '</button><span class="h-hint">or press Enter</span></div></div>';
    return '<div class="hero-card intro"><div class="h-e">Interactive guide' + (T.product ? ' · ' + esc(T.product) : '') + '</div><h1>' + esc(P.title) + '</h1><p class="h-lead">' + text(R.cur().i) + '</p>' +
      (T.minutes ? '<div class="h-meta"><span>about ' + T.minutes + ' min</span></div>' : '') +
      ((T.prerequisites || []).length ? '<div class="h-pre"><div class="h-k">Before you start</div><ul>' + T.prerequisites.map(t => '<li>' + inline(t) + '</li>').join('') + '</ul></div>' : '') +
      '<div class="h-cta"><button class="btn primary" data-a="next">Start the guide' + ARROW_R + '</button><span class="h-hint">or press Enter</span></div></div>';
  }
  const ICHK = '<span class="h-ic ok">' + '<svg viewBox="0 0 16 16" width="11" height="11"><path d="M3.5 8.4 6.6 11.3 12.5 4.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' + '</span>';
  const INEXT = '<span class="h-ic go"><svg viewBox="0 0 16 16" width="11" height="11"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  // a composed guide's task card: what the previous task achieved, how the next one builds on it, and its goal
  function heroTask() {
    const t = taskOf(R.S.k), x = TK[t], p = TK[t - 1], got = (p && p.achieved) || [];
    return '<div class="hero-card task">' + (p ? '<div class="h-sec h-was"><div class="h-k">' + ICHK + '<span>Task ' + t + ' complete · ' + esc(p.title) + '</span></div>' +
      (got.length ? '<ul class="h-list">' + got.map(a => '<li>' + ICHK + '<span>' + inline(a) + '</span></li>').join('') + '</ul>' : '') + '</div>' : '') +
      '<div class="h-e">Task ' + (t + 1) + ' of ' + TK.length + (x.minutes ? ' · about ' + x.minutes + ' min' : '') + '</div><h1>' + esc(x.title) + '</h1>' +
      (x.transition ? '<p class="h-lead">' + inline(x.transition) + '</p>' : '') + (x.lead ? '<p class="h-lead h-goal">' + inline(x.lead) + '</p>' : '') +
      '<div class="h-cta"><button class="btn ghost" data-a="prev">' + ARROW_L + 'Back</button><button class="btn primary" data-a="next">Start task ' + (t + 1) + ARROW_R + '</button></div></div>';
  }
  function heroDone() {
    const i = R.cur().i, got = T.achieved || [];
    if (TK) return '<div class="hero-card done"><svg class="h-check" viewBox="0 0 52 52" width="52" height="52"><circle cx="26" cy="26" r="23" fill="none" stroke="var(--accent)" stroke-width="2.5" pathLength="1"/><path d="M15.5 27 22.6 33.8 36.8 19" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>' +
      '<div class="h-e">Guide complete · ' + TK.length + ' tasks</div><h1>' + esc(G.done.title) + '</h1><p class="h-lead">' + inline(G.done.lead) + '</p>' +
      '<div class="h-sec"><div class="h-k">What you achieved</div>' + TK.map((x, t) => '<div class="h-task"><div class="h-tt"><span class="h-tn">' + (t + 1) + '</span>' + esc(x.title) + '</div>' +
        ((x.achieved || []).length ? '<ul class="h-list">' + x.achieved.map(a => '<li>' + ICHK + '<span>' + inline(a) + '</span></li>').join('') + '</ul>' : x.outcome ? md(x.outcome) : '') + '</div>').join('') + '</div>' +
      ((T.next || []).length ? '<div class="h-sec"><div class="h-k">Next steps</div><ul class="h-list next">' + T.next.map(t => '<li>' + INEXT + '<span>' + inline(t) + '</span></li>').join('') + '</ul></div>' : '') +
      '<div class="h-cta"><button class="btn ghost" data-a="prev">' + ARROW_L + 'Back</button><button class="btn primary" data-a="restart">Restart the guide</button></div></div>';
    return '<div class="hero-card done"><svg class="h-check" viewBox="0 0 52 52" width="52" height="52"><circle cx="26" cy="26" r="23" fill="none" stroke="var(--accent)" stroke-width="2.5" pathLength="1"/><path d="M15.5 27 22.6 33.8 36.8 19" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>' +
      '<div class="h-e">Guide complete</div><h1>' + esc(P.steps[i].title) + '</h1><p class="h-lead">' + text(i) + '</p>' +
      (got.length ? '<div class="h-sec"><div class="h-k">What you achieved</div><ul class="h-list">' + got.map(t => '<li>' + ICHK + '<span>' + inline(t) + '</span></li>').join('') + '</ul></div>'
        : T.outcome ? '<div class="h-sec"><div class="h-k">What you achieved</div>' + md(T.outcome) + '</div>' : '') +
      ((T.next || []).length ? '<div class="h-sec"><div class="h-k">Next steps</div><ul class="h-list next">' + T.next.map(t => '<li>' + INEXT + '<span>' + inline(t) + '</span></li>').join('') + '</ul></div>' : '') +
      '<div class="h-cta"><button class="btn ghost" data-a="prev">' + ARROW_L + 'Back</button><button class="btn primary" data-a="restart">Restart the guide</button></div></div>';
  }
  // learning insights: the group's context stays while its actions advance; the step adds its own
  function insights() {
    const c = R.cur(), g = c.group != null ? G.groups[c.group] : null;
    const parts = [g && g.learn ? '<div class="p-gl">' + md(g.learn) + '</div>' : '', c.learn ? md(c.learn) : ''].filter(Boolean);
    return parts.length ? parts.join('') : '<p class="p-none">' + (c.kind === 'review' ? 'Check this section against what you entered.' : 'No extra notes for this step. Click the highlighted control, or press Enter, to continue.') + '</p>';
  }
  function chrome() {
    const c = R.cur(), hero = /intro|done|task/.test(c.kind), bar = $('#bar'), panel = $('#panel'), fs = $('#fstrip');
    root.dataset.kind = c.kind;
    bar.innerHTML = brand() + tabs() + '<div class="bar-r">' + ring(progress()) + '<span class="count">' + counter() + '</span></div>';
    fitTabs();
    const anim = e => { if (!e) return; e.classList.add('enter'); raf2(() => e.classList.remove('enter')); };
    if (hero) { panel.innerHTML = '<div class="p-s">' + (c.kind === 'intro' ? heroIntro() : c.kind === 'task' ? heroTask() : heroDone()) + '</div>'; anim(panel.firstChild); V.shell = null; }
    else {
      // two stable areas: the action (title, instruction, grouped actions) and the learning insights below it;
      // the shell stays between steps, so the insights keep their place; only changed content is replaced
      if (V.shell !== 'step' || !panel.querySelector('.p-a')) {
        panel.innerHTML = '<div class="p-s"><div class="p-a"></div><section class="p-l" aria-label="Learning insights"><div class="p-k">' + BULB + 'Learning insights</div><div class="p-lb"></div></section></div><div class="p-n"></div>';
        V.shell = 'step'; V.ins = null; V.grp = undefined;
      }
      const g = R.group(R.S.k), title = g ? g.title : P.steps[c.i].title, a = panel.querySelector('.p-a');
      a.innerHTML = '<div class="p-h"><h2 class="p-t">' + esc(title) + '</h2>' + toolbar() + '</div>' + instrBlock('p-i');
      if (!g || V.grp !== c.group) anim(a);                    // within a group the action list advances in place
      const now = a.querySelector('.acts li.now'); if (now) now.scrollIntoView({ block: 'nearest' });
      V.grp = g ? c.group : undefined;
      const ins = insights(), lb = panel.querySelector('.p-lb');
      if (ins !== V.ins) { lb.innerHTML = ins; lb.scrollTop = 0; anim(lb); V.ins = ins; }
      panel.querySelector('.p-l').classList.toggle('empty', /p-none/.test(ins.slice(0, 20)));
      panel.querySelector('.p-n').innerHTML = navBtns(nextLabel());
    }
    if (!panel.querySelector('.p-rs')) panel.insertAdjacentHTML('beforeend', '<div class="p-rs" title="Drag to resize · double-click to reset"></div>');
    fs.innerHTML = hero ? '' : '<span class="fs-n">' + R.num[R.S.k] + '</span><div class="fs-i">' + instr(c.i) + '</div>' + toolbar() + navBtns('');
    document.querySelectorAll('.val[data-copy]').forEach(v => { const b = el('button', 'val-c', COPY); b.title = 'Copy value'; b.setAttribute('aria-label', 'Copy value'); v.appendChild(b); });
  }

  const R = window.GuideRuntime(P, G, { chrome, layout });
  window.GuideRuntime.active = R;   // read-only handle for checks and tests

  function panelState() { app.toggleAttribute('data-focus', V.focus); app.toggleAttribute('data-compact', V.compact); root.toggleAttribute('data-focus', V.focus); $('#panel').style.width = V.pw && !V.compact ? V.pw + 'px' : ''; }
  const toggleFocus = () => { V.focus = !V.focus; panelState(); R.relayout(); };
  const toggleCompact = () => { V.compact = !V.compact; panelState(); R.relayout(); };
  P.scope.on(document, 'click', e => {
    const t = e.target.closest('[data-a],[data-ch],[data-task],.val-c');
    if (!t) return;
    if (t.classList.contains('val-c')) { const v = t.parentElement.textContent; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).catch(() => {}); t.classList.add('ok'); setTimeout(() => t.classList.remove('ok'), 900); return; }
    if (t.dataset.task) { const k = firstOfTask(+t.dataset.task); if (k >= 0) R.go(k); return; }
    if (t.dataset.ch) { const k = R.firstOfChapter(+t.dataset.ch); if (k >= 0) R.go(k); return; }
    const a = t.dataset.a;
    if (a === 'next') R.next(); else if (a === 'prev') R.prev(); else if (a === 'restart') R.go(0);
    else if (a === 'zoom') R.toggleZoom(); else if (a === 'compact') toggleCompact(); else if (a === 'focus') toggleFocus();
  });
  P.scope.key(e => {
    const k = e.key.toLowerCase();
    if (k === 'z') { R.toggleZoom(); return true; }
    if (k === 'c' && !/intro|done|task/.test(kind())) { toggleCompact(); return true; }
    if (k === 'f' && !/intro|done|task/.test(kind())) { toggleFocus(); return true; }
    return false;
  });
  // drag the panel edge: the captured screen refits continuously; frames ignore the pointer while dragging
  P.scope.on(document, 'pointerdown', e => {
    if (!e.target.classList.contains('p-rs')) return;
    e.preventDefault(); app.classList.add('resizing'); root.classList.add('resizing'); V.compact = false; app.removeAttribute('data-compact');
    const mv = ev => { V.pw = Math.round(Math.max(300, Math.min(620, innerWidth - ev.clientX))); $('#panel').style.width = V.pw + 'px'; };
    const up = () => { app.classList.remove('resizing'); root.classList.remove('resizing'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); R.relayout(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  P.scope.on(document, 'dblclick', e => { if (e.target.classList.contains('p-rs')) { V.pw = 0; panelState(); R.relayout(); } });
  const ro = new ResizeObserver(() => { layout(); fitTabs(); });
  ro.observe($('#main')); ro.observe($('#bar'));
  P.scope.cleanup(() => ro.disconnect());
  panelState();
  R.start();
})();
