// Coach (Guide Template), approved C2.2 design: one unified Coach for single-task Guide References and composed guides.
// Header (current task, chapter navigation of the active task, one compact progress, controls), a narrow learning panel
// on the left, the live captured screen on the right, full-page opening / task transition / completion, a Contents
// drawer with the complete hierarchy, a "Before you start" dialog, appearance (Light, Dark, System; preset or custom
// accent with computed contrast), focus zoom, hide/show panel, fullscreen, keyboard and restart.
// Behaviour (cursor, scrolling, crossfade, zoom, click-to-advance, arrow keys) comes from factory/player/guide-runtime.js.
// The player keeps the live stage in its own layer over #stage-slot, so everything drawn over the product (popovers,
// drawer, dialog, floating bar, the opening's cursor) lives in #co-top above it.
(() => {
  const P = window.DemoPlayer, G = typeof GUIDE === 'object' ? GUIDE : null;
  if (!G || !window.GuideRuntime) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement, app = $('#app');
  const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const fmtMin = m => m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min';
  const I = {
    zin: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="7.8" cy="7.8" r="5.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m11.8 11.8 4 4M5.4 7.8h4.8M7.8 5.4v4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    zout: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="7.8" cy="7.8" r="5.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m11.8 11.8 4 4M5.4 7.8h4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    panel: '<svg width="18" height="18" viewBox="0 0 18 18"><rect x="1.8" y="3" width="14.4" height="12" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 3v12" stroke="currentColor" stroke-width="1.5"/><path d="M3.6 6.3h1.8M3.6 8.6h1.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    full: '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M2.5 6.5v-4h4M15.5 6.5v-4h-4M2.5 11.5v4h4M15.5 11.5v4h-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    unfull: '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M6.5 2.5v4h-4M11.5 2.5v4h4M6.5 15.5v-4h-4M11.5 15.5v-4h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    paint: '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M9 2a7 7 0 1 0 0 14c1.2 0 1.6-.8 1.3-1.7-.4-1 .2-2 1.3-2h1.6A2.8 2.8 0 0 0 16 9.5 7.3 7.3 0 0 0 9 2z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5.6" cy="8" r="1.1" fill="currentColor"/><circle cx="8" cy="5.2" r="1.1" fill="currentColor"/><circle cx="11.4" cy="6" r="1.1" fill="currentColor"/></svg>',
    dots: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="4" cy="9" r="1.4" fill="currentColor"/><circle cx="9" cy="9" r="1.4" fill="currentColor"/><circle cx="14" cy="9" r="1.4" fill="currentColor"/></svg>',
    list: '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M6.5 4.5h9M6.5 9h9M6.5 13.5h9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="3" cy="4.5" r="1.1" fill="currentColor"/><circle cx="3" cy="9" r="1.1" fill="currentColor"/><circle cx="3" cy="13.5" r="1.1" fill="currentColor"/></svg>',
    left: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chev: '<svg width="14" height="14" viewBox="0 0 16 16"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check: '<svg width="12" height="12" viewBox="0 0 16 16"><path d="M3.5 8.4 6.6 11.3 12.5 4.9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check20: '<svg width="20" height="20" viewBox="0 0 16 16"><path d="M3.5 8.4 6.6 11.3 12.5 4.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bulb: '<svg width="15" height="15" viewBox="0 0 16 16"><path d="M8 1.8a4.4 4.4 0 0 0-2.6 8c.5.4.8.9.8 1.5v.4h3.6v-.4c0-.6.3-1.1.8-1.5A4.4 4.4 0 0 0 8 1.8zM6.4 13.6h3.2M7 15h2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    clock: '<svg width="14" height="14" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.8V8l2.2 1.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    steps: '<svg width="14" height="14" viewBox="0 0 16 16"><path d="M3 12.5h3.3V9.2h3.4V5.8H13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    layers: '<svg width="14" height="14" viewBox="0 0 16 16"><path d="m8 2 6 3.2L8 8.4 2 5.2zM2 8.2l6 3.2 6-3.2M2 11l6 3.2 6-3.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    search: '<svg width="15" height="15" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m10.5 10.5 3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    x: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    restart: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5v2.8h2.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    key: '<svg width="16" height="16" viewBox="0 0 16 16"><rect x="1.5" y="4" width="13" height="8.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M4.5 7h1M7.5 7h1M10.5 7h1M5 9.8h6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    arrow: '<svg viewBox="0 0 30 30" width="30" height="30"><path d="M4.5 3.5 26 14.2 15.6 16.4 11 26.5z" fill="var(--accent)" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    spark: '<svg viewBox="0 0 16 16"><path d="M8 1.5 9.4 6.6 14.5 8 9.4 9.4 8 14.5 6.6 9.4 1.5 8 6.6 6.6z" fill="currentColor"/></svg>',
    tap: '<svg width="14" height="14" viewBox="0 0 16 16"><path d="M4.2 2.6 13 8.1l-3.9.8 2.3 4.2-1.6.9-2.3-4.2-2.8 2.7z" fill="currentColor"/></svg>',
    eye: '<svg width="15" height="15" viewBox="0 0 16 16"><path d="M1.5 8s2.4-4.6 6.5-4.6S14.5 8 14.5 8s-2.4 4.6-6.5 4.6S1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="2.1" fill="currentColor"/></svg>',
  };

  // ---- appearance: guide default < learner's last choice < URL (?mode=, ?accent=); accent contrast is computed ----
  const params = new URLSearchParams(location.search), STORE = 'coach-guide';
  const ACC = { orange: '#e8590c', violet: '#6d5dfc', blue: '#2f6fed', teal: '#0f9f8f', rose: '#e5484d', amber: '#f5a524' };
  const A = { mode: 'light', accent: 'orange', panel: true, ...(G.appearance || {}) };
  try { const s = JSON.parse(localStorage.getItem(STORE) || '{}'); for (const k of ['mode', 'accent', 'panel']) if (s[k] != null) A[k] = s[k]; } catch {}
  if (/^(light|dark|system)$/.test(params.get('mode') || '')) A.mode = params.get('mode');
  const qa = params.get('accent') || ''; if (ACC[qa]) A.accent = qa; else if (/^[0-9a-f]{6}$/i.test(qa)) A.accent = '#' + qa;
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ mode: A.mode, accent: A.accent, panel: A.panel })); } catch {} };
  const darkQ = matchMedia('(prefers-color-scheme: dark)');
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  const lum = c => { const f = v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; const [r, g, b] = c.map(f); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // filled controls: white text whenever the colour allows it (fill darkened to 4.5:1), otherwise near-black; accent text
  // reaches 4.6:1 on the card and on the 12% tint it sits on; indicators (progress, ring) reach 3:1
  function appearance() {
    const mode = A.mode === 'system' ? (darkQ.matches ? 'dark' : 'light') : A.mode; root.dataset.mode = mode;
    const a = rgb(ACC[A.accent] || (/^#[0-9a-f]{6}$/i.test(A.accent) ? A.accent : ACC.orange)), card = mode === 'dark' ? rgb('#15181d') : [1, 1, 1], W = [1, 1, 1], K = rgb('#16181d'), white = contrast(a, W) >= 3;
    let fill = a; if (white) for (let s = .04; contrast(fill, W) < 4.5 && s <= 1; s += .04) fill = mix(a, [0, 0, 0], s);
    const tint = mix(card, a, .12), toward = mode === 'dark' ? W : K, ok = (c, n) => contrast(c, card) >= n && contrast(c, tint) >= n;
    let t = a; for (let s = .03; !ok(t, 4.6) && s <= 1; s += .03) t = mix(a, toward, s);
    let u = a; for (let s = .04; contrast(u, card) < 3.1 && s <= 1; s += .04) u = mix(a, toward, s);
    for (const [n, v] of [['--accent', hex(a)], ['--accent-fill', hex(fill)], ['--accent-ink', white ? '#ffffff' : '#16181d'], ['--accent-text', hex(t)], ['--accent-ui', hex(u)]]) root.style.setProperty(n, v);
  }
  P.scope.on(darkQ, 'change', () => { if (A.mode === 'system') appearance(); });
  appearance();

  // ---- guide model: a single-task guide is one task with all chapters ----
  const T = G.task || {};
  const TK = Array.isArray(G.tasks) && G.tasks.length ? G.tasks : [{ title: P.title, minutes: T.minutes || 0, achieved: T.achieved || [], outcome: T.outcome || '', lead: '', chapters: [0, P.chapters.length - 1] }];
  const multi = TK.length > 1, PRE = T.prerequisites || [], NEXT = T.next || [];
  const kind = () => R.cur().kind, isHero = s => /intro|done|task/.test((s || R.cur()).kind);
  const taskOf = k => R.L[k].task | 0, chOf = k => R.chapterOf(k);
  const titleOf = k => P.steps[R.L[k].i].title || '';
  const totalMin = () => TK.reduce((a, t) => a + (t.minutes || 0), 0) || T.minutes || 0;
  const chaptersOf = t => { const [a, b] = TK[t].chapters || [0, P.chapters.length - 1]; return P.chapters.slice(a, b + 1).map((c, j) => ({ title: c.title, i: a + j })); };
  const firstOfTask = t => R.L.findIndex(s => (s.task | 0) === t && !isHero(s));
  const doneUpTo = j => { let last = 0; for (let i = 0; i < j; i++) if (R.num[i]) last = R.num[i]; return isHero(R.L[j]) ? last : R.num[j] - 1; };
  const stepsOf = f => new Set(R.L.map((x, j) => f(x, j) && R.num[j] ? R.num[j] : 0).filter(Boolean)).size;
  const doneIn = f => { const d = doneUpTo(R.S.k); return new Set(R.L.map((x, j) => f(x, j) && R.num[j] && R.num[j] <= d ? R.num[j] : 0).filter(Boolean)).size; };
  // a group of learner actions (shown as one step with segmented progress); a lone action is a plain step
  const group = k => { const g = R.group(k); return g && g.ks.length > 1 ? { ...g, learn: (G.groups[R.L[k].group] || {}).learn || '' } : null; };
  const ownLearn = k => { const s = R.L[k], g = s.group != null && G.groups[s.group]; return [g && !group(k) ? g.learn : '', s.learn].filter(Boolean).join('\n\n'); };
  const narr = i => P.narrationHtml(i), text = i => narr(i).replace(/<\/p><p>/g, ' ').replace(/<\/?p>/g, '');

  // ---- learner text (C2.3): the build classifies each bold label from the evidence (step.ui): the control to act on or
  // check is highlighted, a sample value is a neutral chip, other native labels stay plain; examples are shown apart ----
  const uiText = (h, ui) => { const has = (l, t) => (l || []).some(x => x.toLowerCase() === t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim().toLowerCase());
    return String(h || '').replace(/<strong>(.+?)<\/strong>/g, (m, t) => has(ui.target, t) ? '<span class="tg">' + t + '</span>' : has(ui.value, t) ? '<span class="tv">' + t + '</span>' : t); };
  const example = (ui, cls) => ui && ui.example && ui.example.length ? '<div class="' + cls + '"><span class="exk">Example</span>' + ui.example.map(e => '<span class="exv">' + esc(e) + '</span>').join('') + '</div>' : '';
  const instr = (h, ui) => ui ? uiText(h, ui) : legacy(h);
  // guides built before C2.3 (no step.ui): emphasis from the wording
  const legacy = h => String(h || '')
    .replace(/\b(type|enter|add|Type|Enter)\s+((?:<strong>.+?<\/strong>(?:,\s*|\s+and\s+)?)+)/g, (m, v, list) => v + ' ' + list.replace(/<strong>(.+?)<\/strong>/g, '<span class="tv">$1</span>'))
    .replace(/\b(click|select|choose|open|review|expand|check|clear|enable|press|switch to|Click|Select|Choose|Open|Review|Expand|Check|Clear|Enable|Press)\s+((?:the|on|your)\s+)?<strong>(.+?)<\/strong>/g, (m, v, a, t) => v + ' ' + (a || '') + '<span class="tg">' + t + '</span>')
    .replace(/<\/?strong>/g, '');
  // educational content: sections typed by their heading or prefix (Why it matters, Understanding options, Best practices,
  // Important, Tip: …); rendered as one Learning Insights flow, tips as a quiet callout; only present content is shown
  const EDU = [['bp', /^(best|good) practices?\b/i], ['imp', /^(important|note|caution|warning|consider)/i], ['tip', /^tips?\b/i], ['opt', /^(understanding )?options\b/i], ['why', /^why it matters$/i]];
  const eduKind = h => (EDU.find(e => e[1].test(h)) || ['explain'])[0];
  function eduParse(src) {
    const secs = []; let sec = null; const open = (type, title) => (sec = { type, title, blocks: [] }, secs.push(sec), sec);
    for (const block of String(src || '').trim().split(/\n\s*\n/).filter(Boolean)) {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      while (lines.length && /^#{2,4}\s+/.test(lines[0])) { const h = lines.shift().replace(/^#{2,4}\s+/, ''); const t = eduKind(h); open(t, t === 'explain' ? h : ''); }
      if (!lines.length) continue;
      const list = lines.every(l => l.startsWith('- ')), txt = lines.join(' '), m = !list && txt.match(/^(Tip|Best practice|Good practice|Important|Note|Caution|Warning):\s*/i);
      if (m) { const prev = sec; open(eduKind(m[1]), '').blocks.push({ p: txt.slice(m[0].length) }); sec = prev && /why|explain/.test(prev.type) ? null : prev; continue; }
      if (!sec) open('why', '');
      sec.blocks.push(list ? { ul: lines.map(l => l.slice(2)) } : { p: txt });
    }
    return secs.filter(x => x.blocks.length);
  }
  function insights(src) {
    const secs = eduParse(src); if (!secs.length) return '';
    const para = b => b.ul ? '<ul>' + b.ul.map(x => '<li>' + inline(x) + '</li>').join('') + '</ul>' : '<p>' + inline(b.p) + '</p>';
    const defs = items => '<dl>' + items.map(it => { const m = it.match(/^(.+?):\s+(.+)$/); return m ? '<div><dt>' + esc(m[1].replace(/\*\*/g, '')) + '</dt><dd>' + inline(m[2]) + '</dd></div>' : '<div><dd>' + inline(it) + '</dd></div>'; }).join('') + '</dl>';
    return secs.map(x => {
      if (x.type === 'tip') return x.blocks.map(b => '<div class="lr-tip">' + I.spark + '<div><span class="tl">Tip</span><p>' + (b.ul ? b.ul.map(inline).join(' ') : inline(b.p)) + '</p></div></div>').join('');
      if (x.type === 'why') return x.blocks.map(para).join('');
      if (x.type === 'explain') return '<h4>' + esc(x.title) + '</h4>' + x.blocks.map(para).join('');
      const n = x.blocks.flatMap(b => b.ul || [b.p]).length;
      const h = x.type === 'opt' ? 'Understanding options' : x.type === 'imp' ? 'Important considerations' : n > 1 ? 'Best practices' : 'Best practice';
      return '<h4>' + h + '</h4>' + x.blocks.map(b => b.ul ? (x.type === 'opt' ? defs(b.ul) : para(b)) : '<p>' + inline(b.p) + '</p>').join('');
    }).join('');
  }
  // markdown for completion outcomes (paragraphs and lists)
  const md = s => String(s || '').trim().split(/\n\s*\n/).filter(Boolean).map(b => { const l = b.split('\n').map(x => x.trim()).filter(Boolean);
    return l.every(x => x.startsWith('- ')) ? '<ul class="checks">' + l.map(x => '<li><span class="ic ok">' + I.check + '</span><span>' + inline(x.slice(2)) + '</span></li>').join('') + '</ul>' : '<p>' + inline(l.join(' ')) + '</p>'; }).join('');

  // ---- top layer (over the live stage) ----
  const top = document.createElement('div'); top.id = 'co-top';
  top.innerHTML = `
    <div class="pop" id="pop-look">
      <h6>Mode</h6><div class="seg" id="seg-mode"><button data-mode="light">Light</button><button data-mode="dark">Dark</button><button data-mode="system">System</button></div>
      <h6 style="margin-top:16px">Accent</h6><div class="sw" id="sw">${Object.entries(ACC).map(([n, c]) => `<button data-acc="${n}" style="background:${c}" aria-label="${n}" data-tip="${n[0].toUpperCase() + n.slice(1)}"></button>`).join('')}<label data-tip="Custom colour" aria-label="Custom colour"><input type="color" id="acc-custom"></label></div>
    </div>
    <div class="pop menu" id="pop-more" style="width:250px;padding:8px">
      <button data-a="restart">${I.restart}Restart guide<kbd>R</kbd></button>
      <button data-a="keys">${I.key}Keyboard shortcuts<kbd>?</kbd></button>
    </div>
    <div class="pop keys" id="pop-keys" style="width:280px">
      <h6>Keyboard</h6>
      <div>Next step<kbd>→ / Enter</kbd></div><div>Previous step<kbd>←</kbd></div><div>Contents<kbd>C</kbd></div>
      <div>Focus zoom<kbd>Z</kbd></div><div>Hide or show panel<kbd>H</kbd></div><div>Fullscreen<kbd>F</kbd></div><div>Restart guide<kbd>R</kbd></div>
    </div>
    <div class="float" id="float"></div>
    <div class="hcur" id="hcur" hidden></div>
    <div class="scrim" data-a="drawer"></div>
    <aside class="drawer" aria-label="Contents" id="drawer"></aside>
    <div class="dlg-scrim" id="dlg" data-a="prereq-close"></div>`;
  document.body.appendChild(top);
  const TIP = document.createElement('div'); TIP.className = 'tipx'; TIP.setAttribute('role', 'tooltip'); document.body.appendChild(TIP);
  P.scope.cleanup(() => { top.remove(); TIP.remove(); });

  // ---- header ----
  $('#hd').innerHTML = `
    <div class="hd-l"><button class="ib" data-a="drawer" data-tip="Contents (C)" aria-label="Contents">${I.list}</button><button class="who" data-a="drawer" id="who"></button></div>
    <nav class="hd-c" id="hdc" aria-label="Chapters of this task"></nav>
    <div class="hd-r">
      <div class="prog" id="prog" role="status"><svg width="20" height="20" viewBox="0 0 20 20"><circle class="rt" cx="10" cy="10" r="8"/><circle class="rv" cx="10" cy="10" r="8" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg><span id="pnum"></span></div>
      <button class="ib wide" data-a="zoom" id="b-zoom" data-tip="Focus zoom (Z)" aria-label="Focus zoom">${I.zin}</button>
      <button class="ib wide" data-a="panel" id="b-panel" data-tip="Hide learning panel (H)" aria-label="Hide or show the learning panel">${I.panel}</button>
      <button class="ib" data-a="full" id="b-full" data-tip="Fullscreen (F)" aria-label="Fullscreen">${I.full}</button>
      <span class="sep"></span>
      <button class="ib" data-a="look" data-tip="Appearance" aria-label="Appearance">${I.paint}</button>
      <button class="ib" data-a="more" data-tip="More" aria-label="More">${I.dots}</button>
    </div>`;
  function header() {
    const k = R.S.k, s = R.cur(), d = doneUpTo(k), p = s.kind === 'done' ? 1 : d / R.TOTAL, t = TK[taskOf(k)], who = $('#who');
    if (isHero(s) || !multi) { who.innerHTML = '<b>' + esc(P.title) + '</b>'; who.dataset.tip = P.title; }
    else { who.innerHTML = '<span class="tnum">' + (taskOf(k) + 1) + '</span><b>' + esc(t.title) + '</b>'; who.dataset.tip = P.title + ' › ' + t.title; }
    const pr = $('#prog'); pr.classList.toggle('done', s.kind === 'done');
    pr.querySelector('.rv').style.strokeDashoffset = 100 - p * 100;
    $('#pnum').textContent = s.kind === 'done' ? 'Complete' : s.kind === 'intro' ? pl(R.TOTAL, 'step') : Math.max(1, R.num[k] || d + 1) + ' / ' + R.TOTAL;
    pr.setAttribute('aria-label', s.kind === 'done' ? 'Guide complete' : 'Step ' + (R.num[k] || d + 1) + ' of ' + R.TOTAL);
    const hc = $('#hdc');
    if (isHero(s)) hc.innerHTML = '';
    else { const c0 = chOf(k), chs = chaptersOf(taskOf(k));
      hc.innerHTML = '<div class="chn" id="chn">' + chs.map((c, n) => { const st = c.i < c0 ? 'done' : c.i === c0 ? 'cur' : '';
        return (n ? '<i class="cl ' + (c.i <= c0 ? 'done' : '') + '"></i>' : '') + '<button class="cp ' + st + '" data-go="' + R.firstOfChapter(c.i) + '"' + (st === 'cur' ? ' aria-current="step"' : ' data-tip="' + esc(c.title) + '"') + '><span class="cn">' + (st === 'done' ? I.check : n + 1) + '</span><span class="ct">' + esc(c.title) + '</span></button>'; }).join('') + '</div>';
      fitChapters(); }
    $('#b-zoom').innerHTML = R.S.zoom ? I.zout : I.zin; $('#b-zoom').classList.toggle('on', R.S.zoom);
    $('#b-panel').classList.toggle('on', !A.panel); $('#b-panel').dataset.tip = A.panel ? 'Hide learning panel (H)' : 'Show learning panel (H)';
  }
  function fitChapters() { const c = $('#chn'); if (!c) return; c.classList.remove('compact'); if (c.scrollWidth > c.clientWidth + 1) c.classList.add('compact'); }

  // ---- learning panel ----
  let lastLearn = null, lastPanel = null;
  function learnView() {
    const k = R.S.k, s = R.cur(), g = group(k), act = s.kind !== 'review';
    let h = '<div class="lr"><h2>' + esc(g ? g.title : titleOf(k)) + '</h2>';
    if (g) h += '<div class="lr-seg" role="img" aria-label="Action ' + (g.sub + 1) + ' of ' + g.ks.length + '">' + g.ks.map((_, i) => '<i class="' + (i < g.sub ? 'done' : i === g.sub ? 'now' : '') + '"></i>').join('') + '</div><div class="lr-of">Action ' + (g.sub + 1) + ' of ' + g.ks.length + '</div>';
    const t = g && titleOf(k) !== g.title ? '<div class="lr-t">' + esc(titleOf(k)) + '</div>' : '';
    const kb = '<span class="lr-kb" data-tip="' + (act && s.click ? 'Click the highlighted control on the screen, or press Next' : 'Press Next when you are ready') + '">or <kbd>→</kbd></span>';
    h += '<div class="lr-card' + (act ? '' : ' see') + '"><div class="lr-top"><div class="lr-k">' + (act ? I.tap + 'Do this now' : I.eye + 'Check on the screen') + '</div>' + kb + '</div>' + t + '<div class="ins">' + instr(narr(s.i), s.ui) + '</div>' + example(s.ui, 'lr-ex') + '</div>';
    if (g) h += '<div class="lr-also"><div class="lr-al">Also in this step</div><ul>' + g.ks.map((j, i) => i === g.sub ? '' : '<li class="' + (i < g.sub ? 'done' : 'next') + '"><span class="lr-m">' + (i < g.sub ? I.check : i + 1) + '</span>' + esc(titleOf(j)) + '</li>').join('') + '</ul></div>';
    const ins = insights([g && g.learn, ownLearn(k)].filter(Boolean).join('\n\n')), same = ins && ins === lastLearn; lastLearn = ins;
    if (ins) h += '<div class="lr-ins' + (same ? '' : ' fade') + '"><div class="lr-ih">' + I.bulb + 'Learning Insights</div><div class="lr-ib">' + ins + '</div></div>';
    return h + '</div>';
  }
  function panel() {
    const k = R.S.k;
    if (lastPanel !== k) { const sc = $('#lp-scroll'); sc.innerHTML = learnView(); sc.scrollTop = 0; lastPanel = k; }
    const nx = R.L[k + 1], label = nx && nx.kind === 'task' ? 'Finish task' : nx && nx.kind === 'done' ? 'Finish' : 'Next', s = R.cur(), g = group(k);
    $('#nav').innerHTML = '<button class="btn ghost" data-a="prev" data-tip="Previous step (←)"' + (k === 0 ? ' disabled' : '') + '>' + I.left + 'Back</button><button class="btn primary" data-a="next" data-tip="' + label + ' (→ or Enter)">' + label + I.right + '</button>';
    $('#float').innerHTML = '<div class="ft"><b>' + esc(g ? g.title : titleOf(k)) + ':</b> ' + instr(narr(s.i), s.ui) + example(s.ui, 'f-ex') + '</div><button class="btn ghost" data-a="prev" aria-label="Back">' + I.left + '</button><button class="btn primary" data-a="next">' + label + I.right + '</button>';
  }

  // ---- contents drawer ----
  let open = new Set(), filter = '';
  function drawerView() {
    const k = R.S.k, s = R.cur(), d = s.kind === 'done' ? R.TOTAL : doneUpTo(k), f = filter.trim().toLowerCase(), c0 = chOf(k), t0 = taskOf(k);
    const hl = x => f ? esc(x).replace(new RegExp('(' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>') : esc(x);
    const stepRows = c => { const rows = [], seen = new Set(); R.L.forEach((x, j) => { if (chOf(j) !== c || !R.num[j] || seen.has(R.num[j])) return; seen.add(R.num[j]); const gg = group(j);
      rows.push('<li class="' + (R.num[j] <= d ? 'done' : R.num[j] === R.num[k] ? 'now' : '') + '"><button data-go="' + j + '">' + esc(gg ? gg.title : titleOf(j)) + '</button></li>'); }); return '<ul class="sts">' + rows.join('') + '</ul>'; };
    const chapterRows = t => chaptersOf(t).map(c => {
      const st = s.kind === 'done' || (c.i < c0 && s.kind !== 'intro') ? 'done' : c.i === c0 && !isHero(s) ? 'cur' : '';
      return '<div class="ch ' + st + '"><button class="chh" data-go="' + R.firstOfChapter(c.i) + '"><span class="cd">' + (st === 'done' ? I.check : '') + '</span><span class="tt">' + hl(c.title) + '</span></button>' + (st === 'cur' ? stepRows(c.i) : '') + '</div>'; }).join('');
    let tree;
    if (!multi) tree = '<div class="toc solo">' + chapterRows(0) + '</div>';
    else {
      const match = t => !f || TK[t].title.toLowerCase().includes(f) || chaptersOf(t).some(c => c.title.toLowerCase().includes(f));
      tree = '<div class="toc">' + (TK.map((t, i) => { if (!match(i)) return '';
        const n = stepsOf(x => (x.task | 0) === i), dn = s.kind === 'done' ? n : doneIn(x => (x.task | 0) === i), st = n && dn >= n ? 'done' : i === t0 && s.kind !== 'intro' ? 'cur' : '', isOpen = open.has(i) || !!f;
        return '<div class="tk ' + st + (isOpen ? ' open' : '') + '"><button class="tkh" data-tk="' + i + '" aria-expanded="' + isOpen + '"><span class="node">' + (st === 'done' ? I.check : i + 1) + '</span><span class="tkt"><b>' + hl(t.title) + '</b><span>' +
          pl(chaptersOf(i).length, 'chapter') + (t.minutes ? ' · ' + t.minutes + ' min' : '') + '</span>' + (dn && st !== 'done' ? '<div class="mini"><i style="width:' + (dn / n * 100) + '%"></i></div>' : '') + '</span><span class="chev">' + I.chev + '</span></button>' +
          '<div class="chs"><div>' + chapterRows(i) + '</div></div></div>'; }).join('') || '<div class="empty">No task or chapter matches “' + esc(filter) + '”.</div>') + '</div>';
    }
    const m = totalMin();
    return '<div class="dh"><span class="eb">' + (T.product ? esc(T.product) : 'Interactive guide') + '</span><button class="ib x" data-a="drawer" aria-label="Close contents">' + I.x + '</button><h2>' + esc(P.title) + '</h2>' +
      '<div class="dprog"><span>' + (multi ? pl(TK.length, 'task') : pl(P.chapters.length, 'chapter')) + (m ? ' · about ' + fmtMin(m) : '') + '</span><span class="bar"><i style="width:' + (d / R.TOTAL * 100) + '%"></i></span><span>' + Math.round(d / R.TOTAL * 100) + '%</span></div></div>' +
      (multi ? '<div class="dtools">' + (TK.length >= 6 ? '<label class="search">' + I.search + '<input id="flt" placeholder="Filter tasks and chapters" value="' + esc(filter) + '"></label>' : '') + '<button class="tool" data-a="expand">' + (open.size >= TK.length ? 'Collapse all' : 'Expand all') + '</button></div>' : '<div></div>') +
      '<div class="scroll" id="dscroll">' + tree + '</div>' +
      '<div class="df"><span>Press <kbd>C</kbd> to open or close</span><button data-a="restart">' + I.restart + 'Restart guide</button></div>';
  }
  const drawerOpen = () => root.classList.contains('drawer-open');
  function drawer(force) {
    const o = force != null ? force : !drawerOpen(); closePops();
    if (o) { const s = R.cur(); open = new Set(open); if (!isHero(s) || s.kind === 'task') open.add(taskOf(R.S.k)); if (s.kind === 'intro') open.add(0); renderDrawer(true); }
    root.classList.toggle('drawer-open', o);
  }
  function renderDrawer(center) {
    const dr = $('#drawer'), old = $('#dscroll'), y = old ? old.scrollTop : 0; dr.innerHTML = drawerView(); const sc = $('#dscroll');
    if (center) { const n = sc.querySelector('.sts .now') || sc.querySelector('.tk.cur'); if (n) n.scrollIntoView({ block: 'center' }); } else sc.scrollTop = y;
  }
  function prereq(on) {
    const d = $('#dlg'); if (!on) { d.classList.remove('open'); return; }
    const n = PRE.length;
    d.innerHTML = '<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dlg-h"><span class="ei">' + I.check20 + '</span><div><h2 id="dlg-t">Before you start</h2><p>' + (n === 1 ? 'What you need' : 'The ' + n + ' things you need') + ' to follow this guide</p></div><button class="ib" data-a="prereq-close" aria-label="Close">' + I.x + '</button></div>' +
      '<div class="dlg-b scroll"><ol>' + PRE.map(p => '<li><span>' + inline(p) + '</span></li>').join('') + '</ol></div>' +
      '<div class="dlg-f"><button class="btn ghost" data-a="prereq-close">Close</button><button class="btn primary" data-a="prereq-start">Start learning' + I.right + '</button></div></div>';
    d.classList.add('open'); setTimeout(() => { const b = d.querySelector('.dlg-f .btn.primary'); if (b) b.focus(); }, 60);
  }

  // ---- full-page moments: opening, task transition, completion ----
  const track = (t, n) => n <= 40 ? '<div class="track">' + Array.from({ length: n }, (_, i) => '<i class="' + (i < t ? 'done' : i === t ? 'now' : '') + '"></i>').join('') + '</div>' : '<div class="track cont"><i style="width:' + (t / n * 100) + '%"></i></div>';
  const vp = () => P.viewport || { width: 1920, height: 945 };
  // the live first screen sits over this placeholder (tilted); the cursor glides to its first target
  const showcase = extra => '<div class="show"><div class="pvw"><div class="pvw-f" id="pvw-f" style="--ar:' + (vp().width / vp().height).toFixed(4) + '"></div></div>' + (extra || '') + '</div>';
  const miniPath = (items, now, cap, footer) => '<ol class="mp">' + items.slice(0, cap).map((x, i) => '<li class="' + (i < now ? 'done' : i === now ? 'now' : '') + '"><span class="node">' + (i < now ? I.check : i + 1) + '</span><b>' + esc(x.title) + '</b><small>' + x.meta + '</small></li>').join('') + '</ol>' + footer;
  function heroIntro() {
    const items = multi ? TK.map(t => ({ title: t.title, meta: t.minutes ? t.minutes + ' min' : '' })) : P.chapters.map((c, i) => ({ title: c.title, meta: pl(stepsOf((x, j) => chOf(j) === i), 'step') }));
    const cap = items.length <= 5 ? 5 : 4, more = items.length - cap, m = totalMin();
    const foot = '<div class="peek-f"><span>' + (more > 0 ? '+ ' + pl(more, multi ? 'more task' : 'more chapter') : 'The full structure is always in Contents') + '</span><button class="btn link" data-a="drawer">' + (more > 0 ? 'View the full path' : 'Open contents') + '</button></div>';
    const peek = '<section class="peek"><h3>' + (multi ? 'Your learning path' : 'What you will do') + '<small>' + (multi ? pl(TK.length, 'task') : pl(P.chapters.length, 'chapter')) + '</small></h3>' + miniPath(items, 0, cap, foot) + '</section>';
    const lead = multi ? inline(G.intro.lead) : text(R.cur().i);
    return '<div class="stage"><div class="copy rise">' +
      '<div class="kicker">Interactive guide' + (T.product ? ' · ' + esc(T.product) : '') + '</div><h1>' + esc(P.title) + '</h1><p class="lead">' + lead + '</p>' +
      '<div class="meta">' + (m ? '<span>' + I.clock + 'About ' + fmtMin(m) + '</span>' : '') + '<span>' + I.layers + pl(TK.length, 'task') + '</span><span>' + I.steps + pl(R.TOTAL, 'step') + '</span></div>' +
      '<div class="cta"><button class="btn primary big" data-a="next">Start learning' + I.right + '</button>' + (PRE.length ? '<button class="prereq" data-a="prereq" aria-haspopup="dialog"><span class="ic pre">' + I.check + '</span><span>Before you start</span><span class="cnt">' + PRE.length + '</span></button>' : '<span class="hint">or press <kbd>Enter</kbd></span>') + '</div>' +
      '</div>' + showcase(peek) + '</div>';
  }
  function heroTask() {
    const t = taskOf(R.S.k), x = TK[t], p = TK[t - 1] || {}, got = p.achieved || [], chs = chaptersOf(t);
    const peek = got.length ? '<section class="peek"><h3>You just completed<small>' + esc(p.title) + '</small></h3><ul class="checks">' + got.slice(0, 3).map(a => '<li><span class="ic ok">' + I.check + '</span><span>' + inline(a) + '</span></li>').join('') + '</ul>' + (got.length > 3 ? '<div class="peek-f"><span>+ ' + pl(got.length - 3, 'more achievement') + '</span></div>' : '') + '</section>' : '';
    return '<div class="stage"><div class="copy rise">' + track(t, TK.length) +
      (t ? '<div class="badge"><span class="ic ok">' + I.check + '</span><span>Task ' + t + ' complete · ' + esc(p.title) + '</span></div>' : '') +
      '<div class="kicker">Up next · Task ' + (t + 1) + ' of ' + TK.length + '</div><h1>' + esc(x.title) + '</h1>' +
      '<p class="lead">' + inline(x.transition || x.lead || '') + '</p>' +
      '<div class="chips">' + chs.map((c, i) => '<span><em>' + (i + 1) + '</em>' + esc(c.title) + '</span>').join('') + '</div>' +
      '<div class="cta"><button class="btn primary big" data-a="next">Start task ' + (t + 1) + I.right + '</button><button class="btn ghost big" data-a="prev">' + I.left + 'Back</button>' + (x.minutes ? '<span class="hint">About ' + x.minutes + ' min</span>' : '') + '</div>' +
      '</div>' + showcase(peek) + '</div>';
  }
  function heroDone() {
    const N = TK.length, i = R.cur().i, m = totalMin();
    const title = multi ? G.done.title : P.steps[i].title, lead = multi ? inline(G.done.lead) : text(i);
    const sparks = Array.from({ length: 12 }, (_, j) => '<i class="spark" style="--a:' + (j * 30) + 'deg;--c:' + (j % 3 ? 'var(--accent)' : 'var(--ok)') + '"></i>').join('');
    const list = a => '<ul class="checks">' + a.map(x => '<li><span class="ic ok">' + I.check + '</span><span>' + inline(x) + '</span></li>').join('') + '</ul>';
    let wins = '';
    if (!multi) { const a = TK[0].achieved || []; wins = a.length || TK[0].outcome ? '<div class="sect"><h3>What you achieved</h3><div class="wins"><div class="win">' + (a.length ? list(a) : md(TK[0].outcome)) + '</div></div></div>' : ''; }
    else if (N <= 4) wins = '<div class="sect"><h3>What you achieved<small>' + pl(N, 'task') + '</small></h3><div class="wins">' + TK.map((t, j) => '<div class="win" style="animation-delay:' + (.5 + j * .08) + 's"><h4><span class="ic ok">' + I.check + '</span>' + esc(t.title) + '</h4>' + ((t.achieved || []).length ? list(t.achieved) : md(t.outcome)) + '</div>').join('') + '</div></div>';
    else wins = '<div class="sect"><h3>' + pl(N, 'task') + ' completed<small><button class="btn link" data-a="drawer">Review the full path</button></small></h3><div class="tiles">' + TK.map((t, j) => '<div class="tile" style="animation-delay:' + Math.min(1.2, .4 + j * .03) + 's" data-tip="' + esc(t.title) + '"><span class="ic ok">' + I.check + '</span><span>' + esc(t.title) + '</span></div>').join('') + '</div></div>';
    return '<div class="stage solo"><div class="copy rise"><div class="medal">' + sparks + '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" fill="none" stroke="var(--ok)" stroke-width="2.5" pathLength="1"/><path d="M15.5 27 22.6 33.8 36.8 19" fill="none" stroke="var(--ok)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg></div>' +
      '<div class="kicker">Guide complete</div><h1>' + esc(title) + '</h1><p class="lead">' + lead + '</p>' +
      '<div class="meta">' + (multi ? '<span>' + I.layers + pl(N, 'task') + '</span>' : '') + '<span>' + I.steps + pl(R.TOTAL, 'step') + '</span>' + (m ? '<span>' + I.clock + 'About ' + fmtMin(m) + '</span>' : '') + '</div>' +
      '<div class="cta"><button class="btn primary big" data-a="restart">' + I.restart + 'Restart the guide</button><button class="btn ghost big" data-a="drawer">' + I.list + 'Contents</button></div></div>' +
      wins + (NEXT.length ? '<div class="sect"><h3>Where to go next</h3><div class="nexts">' + NEXT.map(n => '<div><span class="ic go">' + I.right + '</span><span>' + inline(n) + '</span></div>').join('') + '</div></div>' : '') + '</div>';
  }

  // ---- chrome: called by the runtime on every step, zoom change and relayout ----
  let heroShown = null;
  function chrome() {
    const k = R.S.k, s = R.cur(), H = $('#hero'), sv = $('#sv');
    root.dataset.kind = s.kind;
    header();
    if (isHero(s)) {
      if (heroShown !== k) { H.hidden = false; sv.style.visibility = 'hidden'; lastLearn = null; lastPanel = null;
        H.innerHTML = '<div class="atmo"><i></i></div>' + (s.kind === 'intro' ? heroIntro() : s.kind === 'task' ? heroTask() : heroDone()); H.scrollTop = 0; heroShown = k; $('#hcur').hidden = true; }
    } else { H.hidden = true; H.innerHTML = ''; heroShown = null; sv.style.visibility = ''; $('#hcur').hidden = true; panel(); }
    if (drawerOpen()) renderDrawer(false);
  }
  // the live stage: inside the product area on steps (captured aspect ratio, never stretched); over the tilted preview on
  // the opening and task pages, clipped to the visible part of the page
  function layout() {
    const slot = $('#stage-slot'), body = $('#body'); if (!slot || !body) return;
    const b = body.getBoundingClientRect(), v = vp(); app.style.setProperty('--ar', (v.width / v.height).toFixed(4));
    let r;
    if (isHero()) {
      const ph = $('#pvw-f');
      if (!ph || !ph.offsetWidth) { root.classList.add('co-hide'); Object.assign(slot.style, { left: '0px', top: '0px', width: '320px', height: '180px' }); P.relayout(); return; }
      let x = 0, y = 0; for (let e = ph; e && e !== body; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
      const hs = $('#hero').scrollTop; r = { x, y: y - hs, w: ph.offsetWidth, h: ph.offsetHeight };
      const cut = Math.max(0, -r.y), cutB = Math.max(0, r.y + r.h - b.height);
      $('#stage').style.clipPath = cut || cutB ? 'inset(' + cut + 'px 0 ' + cutB + 'px 0)' : '';
      root.classList.remove('co-hide');
    } else {
      const pv = $('#pv'), q = pv.getBoundingClientRect(), pad = 12, aw = q.width - 2 * pad, ah = q.height - 2 * pad, sc = Math.max(.01, Math.min(aw / v.width, ah / v.height));
      r = { x: q.left - b.left + pad + (aw - v.width * sc) / 2, y: q.top - b.top + pad + (ah - v.height * sc) / 2, w: v.width * sc, h: v.height * sc };
      $('#stage').style.clipPath = ''; root.classList.remove('co-hide');
    }
    Object.assign(slot.style, { left: Math.round(r.x) + 'px', top: Math.round(r.y) + 'px', width: Math.round(r.w) + 'px', height: Math.round(r.h) + 'px' });
    P.relayout();
    if (isHero()) heroCursor(r, b);
  }
  // the opening's cursor: glides to the first target of what comes next when it is on the screen shown
  function heroCursor(r, b) {
    const hc = $('#hcur'), nx = R.L[R.S.k + 1], doc = P.frameDoc;
    hc.hidden = true;
    if (kind() === 'done' || !nx || !doc || P.steps[nx.i].node_key !== P.steps[R.cur().i].node_key) return;
    const id = nx.click || nx.anchor || (nx.focus && nx.focus[0]), e = id && doc.querySelector('[data-capture-id="' + id + '"]'); if (!e) return;
    const q = e.getBoundingClientRect(), v = vp(); if (!q.width || !q.height) return;
    const x = (q.left + Math.min(q.width * .5 + 8, q.width - 6)) / v.width * 100, y = (q.top + q.height * .58) / v.height * 100;
    if (x < 0 || y < 0 || x > 100 || y > 100) return;
    Object.assign(hc.style, { left: b.left + r.x + 'px', top: b.top + r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    if (hc.dataset.at !== R.S.k + ':' + x.toFixed(1)) { hc.innerHTML = '<div class="pvw-c" style="--x:' + x + '%;--y:' + y + '%"><i class="rp"></i><i class="rp rp2"></i>' + I.arrow + '</div>'; hc.dataset.at = R.S.k + ':' + x.toFixed(1); }
    hc.hidden = false;
  }

  // keys of the template run before the runtime's: nothing advances while the dialog or the drawer is open
  P.scope.key(e => {
    const key = e.key, dlg = $('#dlg').classList.contains('open');
    if (dlg) { if (key === 'Escape') prereq(false); else if (/^(Enter| )$/.test(key) && e.target.tagName === 'BUTTON') e.target.click(); return key !== 'Tab'; }
    if (key === 'Escape') { closePops(); drawer(false); return true; }
    if (/^c$/i.test(key)) { drawer(); return true; }
    if (drawerOpen()) return /^(ArrowRight|ArrowLeft|PageUp|PageDown| |Enter)$/.test(key) && !(key === 'Enter' && e.target.tagName === 'BUTTON');
    if (/^z$/i.test(key)) { R.toggleZoom(); return true; }
    if (/^h$/i.test(key)) { togglePanel(); return true; }
    if (/^f$/i.test(key)) { fullscreen(); return true; }
    if (/^r$/i.test(key)) { R.go(0); return true; }
    if (key === '?') { toggle('#pop-keys'); return true; }
    return false;
  });

  const R = window.GuideRuntime(P, G, { chrome, layout });
  window.GuideRuntime.active = R;   // read-only handle for checks and tests

  // ---- controls ----
  function closePops() { $$('.pop').forEach(p => p.classList.remove('open')); }
  function toggle(id) { const p = $(id); const o = !p.classList.contains('open'); closePops(); if (o) p.style.top = ($('#hd').getBoundingClientRect().bottom - 4) + 'px'; p.classList.toggle('open', o); }
  function bindLook() {
    $$('#seg-mode button').forEach(b => b.classList.toggle('on', b.dataset.mode === A.mode));
    $$('#sw [data-acc]').forEach(b => b.classList.toggle('on', b.dataset.acc === A.accent));
    $('#sw label').classList.toggle('on', /^#/.test(A.accent));
    const c = $('#acc-custom'); c.value = /^#/.test(A.accent) ? A.accent : '#6d5dfc';
    c.oninput = () => { A.accent = c.value; appearance(); bindLook(); save(); };
  }
  function panelState() { root.dataset.panel = A.panel ? 'on' : 'off'; app.dataset.panel = root.dataset.panel; }
  function togglePanel() { A.panel = !A.panel; panelState(); save(); header(); }
  function fullscreen() { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen().catch(() => {}); }
  P.scope.on(document, 'fullscreenchange', () => { const b = $('#b-full'); b.innerHTML = document.fullscreenElement ? I.unfull : I.full; b.dataset.tip = document.fullscreenElement ? 'Exit fullscreen (F)' : 'Fullscreen (F)'; });
  P.scope.on(document, 'click', e => {
    const t = e.target.closest('[data-a],[data-go],[data-tk],[data-mode],[data-acc]');
    if (!t) { if (!e.target.closest('.pop')) closePops(); return; }
    if (t.dataset.mode) { A.mode = t.dataset.mode; appearance(); bindLook(); save(); return; }
    if (t.dataset.acc) { A.accent = t.dataset.acc; appearance(); bindLook(); save(); return; }
    if (t.dataset.tk) { const i = +t.dataset.tk; open.has(i) ? open.delete(i) : open.add(i); const tk = t.closest('.tk'); tk.classList.toggle('open', open.has(i)); t.setAttribute('aria-expanded', open.has(i)); return; }
    if (t.dataset.go) { const j = +t.dataset.go; if (j >= 0) { root.classList.remove('drawer-open'); R.go(j); } return; }
    const a = t.dataset.a;
    if (a === 'prereq') return prereq(true);
    if (a === 'prereq-close') { if (t.id !== 'dlg' || e.target === t) prereq(false); return; }
    if (a === 'prereq-start') { prereq(false); return R.next(); }
    if (a !== 'look' && a !== 'more' && a !== 'keys') closePops();
    if (a === 'next') R.next(); else if (a === 'prev') R.prev(); else if (a === 'restart') { root.classList.remove('drawer-open'); R.go(0); }
    else if (a === 'zoom') R.toggleZoom();
    else if (a === 'panel') togglePanel();
    else if (a === 'full') fullscreen();
    else if (a === 'look') toggle('#pop-look'); else if (a === 'more') toggle('#pop-more'); else if (a === 'keys') toggle('#pop-keys');
    else if (a === 'drawer') drawer();
    else if (a === 'expand') { if (open.size >= TK.length) open.clear(); else TK.forEach((_, i) => open.add(i)); renderDrawer(false); }
  });
  P.scope.on(document, 'input', e => { if (e.target.id === 'flt') { filter = e.target.value; const pos = e.target.selectionStart; renderDrawer(false); const n = $('#flt'); n.focus(); n.setSelectionRange(pos, pos); } });
  P.scope.on(document, 'keydown', e => { if (e.target.id === 'flt' && e.key === 'Escape') e.target.blur(); });
  // tooltips stay inside the window: below by default, above near the bottom edge, shifted near the sides
  let tipFor = null;
  function showTip(el) {
    const t = el.dataset.tip; if (!t || el.disabled) return hideTip(); tipFor = el; TIP.textContent = t;
    const r = el.getBoundingClientRect(), W = root.clientWidth, H = root.clientHeight, m = 8, gap = 8;
    TIP.style.left = '0px'; TIP.style.top = '0px'; const tw = TIP.offsetWidth, th = TIP.offsetHeight;
    let y = r.bottom + gap, place = 'below'; if (y + th > H - m && r.top - gap - th >= m) { y = r.top - gap - th; place = 'above'; }
    const cx = r.left + r.width / 2, x = Math.max(m, Math.min(W - m - tw, cx - tw / 2));
    TIP.dataset.place = place; TIP.style.left = x + 'px'; TIP.style.top = y + 'px'; TIP.style.setProperty('--ax', Math.max(10, Math.min(tw - 10, cx - x)) + 'px');
    TIP.classList.add('on');
  }
  function hideTip() { tipFor = null; TIP.classList.remove('on'); }
  P.scope.on(document, 'mouseover', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { if (el !== tipFor) showTip(el); } else if (tipFor) hideTip(); });
  P.scope.on(document, 'focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && e.target.matches(':focus-visible')) showTip(el); else hideTip(); });
  for (const ev of ['scroll', 'mousedown', 'keydown', 'resize', 'blur']) P.scope.on(window, ev, hideTip, true);
  P.scope.on(document, 'scroll', e => { if (e.target.id === 'hero') layout(); }, true);

  const ro = new ResizeObserver(() => { layout(); fitChapters(); });
  ro.observe($('#pv')); ro.observe($('#body')); ro.observe($('#hd'));
  P.scope.cleanup(() => { ro.disconnect(); delete root.dataset.panel; delete root.dataset.kind; root.classList.remove('drawer-open', 'co-hide'); });
  panelState(); bindLook();
  R.start();
})();
