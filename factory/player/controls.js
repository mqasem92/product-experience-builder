// Shared presentation controls for every theme: restart, focus zoom, narration, full screen,
// chapter navigation, step search, dimming, appearance and keyboard shortcuts.
// Behaviour lives here; themes only style it (controls.css tokens) and may mark their own
// chapter/step label with [data-pc-chapters] to make it open the chapter list.
(() => {
  const P = window.DemoPlayer;
  const pad = n => String(n).padStart(2, '0');
  const svg = d => '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    jump: svg('<path d="M2.5 4h11M2.5 8h11M2.5 12h7"/>'),
    restart: svg('<path d="M3 8a5 5 0 1 0 1.6-3.7"/><path d="M3 2.5v2.8h2.8"/>'),
    focus: svg('<circle cx="7" cy="7" r="4.5"/><path d="m10.4 10.4 3.1 3.1M7 5v4M5 7h4"/>'),
    focusOff: svg('<circle cx="7" cy="7" r="4.5"/><path d="m10.4 10.4 3.1 3.1M5 7h4"/>'),
    narration: svg('<path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/>'),
    narrationOff: svg('<path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" opacity=".45"/><path d="M2 2l12 12"/>'),
    full: svg('<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>'),
    fullExit: svg('<path d="M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5"/>'),
    more: svg('<circle cx="3.5" cy="8" r=".9" fill="currentColor"/><circle cx="8" cy="8" r=".9" fill="currentColor"/><circle cx="12.5" cy="8" r=".9" fill="currentColor"/>'),
    dim: svg('<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5a5.5 5.5 0 0 0 0 11z" fill="currentColor" stroke="none"/>'),
    search: svg('<circle cx="7" cy="7" r="4.5"/><path d="m10.4 10.4 3.1 3.1"/>'),
    appearance: svg('<path d="M8 1.8a6.2 6.2 0 1 0 0 12.4c.9 0 1.3-.6 1.3-1.2 0-.8-.7-1.1-.7-1.9 0-.7.6-1.2 1.3-1.2h1.5a2.8 2.8 0 0 0 2.8-2.8C14.2 4.1 11.4 1.8 8 1.8z"/><circle cx="4.9" cy="7.2" r=".8" fill="currentColor"/><circle cx="7.3" cy="4.6" r=".8" fill="currentColor"/><circle cx="10.5" cy="5.2" r=".8" fill="currentColor"/>'),
    keys: svg('<rect x="1.5" y="4" width="13" height="8" rx="1.5"/><path d="M4 7h.01M6.5 7h.01M9 7h.01M11.5 7h.01M5 9.5h6"/>'),
  };
  const make = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const refocus = () => { document.activeElement?.blur?.(); window.focus(); };

  // ---- popovers: compact, anchored to the control that opened them ----
  let openPop = null;      // { el, anchor, keys, toggleKey }
  function showPop(el, anchor, opts = {}) {
    closePop();
    closePanel();
    if (el === appearance) renderAppearance();
    el.hidden = false;
    openPop = { el, anchor, ...opts };
    placePop();
    anchor?.setAttribute('aria-expanded', 'true');
    (el.querySelector('[data-nav].is-current') || el.querySelector('[data-nav]'))?.focus({ preventScroll: true });
  }
  function placePop() {
    if (!openPop) return;
    const { el, anchor } = openPop;
    const r = anchor?.isConnected ? anchor.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight - 80, bottom: innerHeight - 80 };
    const w = el.offsetWidth, h = el.offsetHeight;
    const above = r.top > innerHeight / 2;
    el.style.top = Math.max(8, above ? r.top - h - 10 : r.bottom + 10) + 'px';
    const left = el.dataset.align === 'end' ? r.right - w : r.left;
    el.style.left = Math.max(8, Math.min(left, innerWidth - w - 8)) + 'px';
    el.dataset.side = above ? 'above' : 'below';
  }
  function closePop(restore) {
    if (!openPop) return;
    const { el, anchor } = openPop;
    el.hidden = true;
    anchor?.setAttribute('aria-expanded', 'false');
    openPop = null;
    if (restore) refocus();
  }
  const popEl = cls => {
    const el = make('div', 'pc-pop ' + cls);
    el.hidden = true;
    document.body.appendChild(el);
    return el;
  };
  addEventListener('resize', placePop);
  document.addEventListener('pointerdown', e => {
    if (openPop && !openPop.el.contains(e.target) && !openPop.anchor?.contains(e.target)) closePop();
  }, true);

  // ---- toolbar (themes place it with {{TOOLS}}; floating otherwise). Rebuilt on theme switch ----
  const btn = {};
  function mountTools() {
    let tools = document.getElementById('pc-tools');
    if (!tools) {
      tools = make('div', 'pc-tools pc-floating');
      tools.id = 'pc-tools';
      document.body.appendChild(tools);
    }
    const tool = (key, icon, label, fn) => {
      const b = make('button', 'pc-btn', icon);
      b.type = 'button';
      b.title = label;
      b.setAttribute('aria-label', label);
      b.onclick = fn;
      tools.appendChild(b);
      btn[key] = b;
      return b;
    };
    // The theme's own chapter/step label opens chapters; otherwise a toolbar button does
    const triggers = [...document.querySelectorAll('[data-pc-chapters]')];
    triggers.forEach(t => {
      t.setAttribute('aria-haspopup', 'dialog');
      t.setAttribute('aria-expanded', 'false');
      t.onclick = () => toggleChapters(t);
      t.onkeydown = e => { if (t.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleChapters(t); } };
    });
    btn.jump = triggers.length ? null : tool('jump', ICON.jump, 'Chapters (K)', () => toggleChapters(btn.jump));
    tool('restart', ICON.restart, 'Restart demo (R)', () => P.restart());
    tool('focus', ICON.focus, 'Focus zoom (Z)', () => P.setFocus(!P.focus));
    tool('narr', ICON.narration, 'Hide narration (N)', () => P.setNarration(!P.narration));
    tool('full', ICON.full, 'Full screen (F)', () => toggleFull());
    tool('more', ICON.more, 'More options', () => (openPop?.el === menu ? closePop() : showPop(menu, btn.more, { align: 'end' })));
    btn.more.setAttribute('aria-haspopup', 'menu');
    menu.dataset.align = 'end';
    syncFocus(); syncNarration(); syncFull();
  }
  const chapterTrigger = () => document.querySelector('[data-pc-chapters]') || btn.jump;

  // ---- overflow menu: dimming, step search, appearance, shortcuts ----
  const menu = popEl('pc-menu');
  menu.setAttribute('role', 'menu');
  const menuItem = (icon, label, key, fn) => {
    const b = make('button', 'pc-item', icon + '<span></span><kbd></kbd>');
    b.type = 'button';
    b.dataset.nav = '';
    b.querySelector('span').textContent = label;
    b.querySelector('kbd').textContent = key;
    b.setAttribute('role', 'menuitem');
    b.onclick = fn;
    menu.appendChild(b);
    return b;
  };
  const dimItem = menuItem(ICON.dim, 'Dimming', 'D', () => P.setDimming(!P.dimming));
  dimItem.setAttribute('role', 'menuitemcheckbox');
  dimItem.querySelector('span').insertAdjacentHTML('beforeend', '<em class="pc-state"></em>');
  menuItem(ICON.search, 'Search all steps', '/', () => { closePop(); openSearch(); });
  menu.appendChild(make('div', 'pc-sep'));
  menuItem(ICON.appearance, 'Appearance', '', () => showPop(appearance, btn.more, { align: 'end' }));
  menuItem(ICON.keys, 'Keyboard shortcuts', '?', () => { closePop(); openKeys(); });
  function syncDim() {
    dimItem.setAttribute('aria-checked', String(P.dimming));
    dimItem.querySelector('.pc-state').textContent = P.dimming ? 'On' : 'Off';
  }
  document.addEventListener('demo:dimming', syncDim);
  syncDim();

  // ---- state sync ----
  function syncFocus() {
    if (!btn.focus) return;
    btn.focus.innerHTML = P.focus ? ICON.focusOff : ICON.focus;
    btn.focus.title = (P.focus ? 'Exit focus zoom' : 'Focus zoom') + ' (Z)';
    btn.focus.setAttribute('aria-label', btn.focus.title);
    btn.focus.setAttribute('aria-pressed', String(P.focus));
  }
  function syncNarration() {
    if (!btn.narr) return;
    const on = P.narration;
    btn.narr.innerHTML = on ? ICON.narration : ICON.narrationOff;
    btn.narr.title = (on ? 'Hide' : 'Show') + ' narration (N)';
    btn.narr.setAttribute('aria-label', btn.narr.title);
    btn.narr.setAttribute('aria-pressed', String(!on));
  }
  function syncFull() {
    if (!btn.full) return;
    const on = !!document.fullscreenElement;
    btn.full.innerHTML = on ? ICON.fullExit : ICON.full;
    btn.full.title = (on ? 'Exit full screen' : 'Full screen') + ' (F)';
    btn.full.setAttribute('aria-label', btn.full.title);
  }
  document.addEventListener('demo:focus', syncFocus);
  document.addEventListener('demo:narration', syncNarration);
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  document.addEventListener('fullscreenchange', () => { syncFull(); setTimeout(() => { P.relayout(); placePop(); }, 50); });

  // ---- chapters popover: titles only; step search is the secondary option ----
  const chapters = popEl('pc-chapters');
  chapters.setAttribute('role', 'dialog');
  chapters.setAttribute('aria-label', 'Chapters');
  function renderChapters() {
    const cur = P.chapterIndexOf(P.index);
    chapters.replaceChildren();
    const list = make('div', 'pc-chlist');
    P.chapters.forEach((c, i) => {
      const end = P.chapters[i + 1]?.start ?? P.steps.length;
      const b = make('button', 'pc-ch' + (i === cur ? ' is-current' : '') + (P.index >= end ? ' is-done' : ''), '<b></b><span></span><em></em>');
      b.type = 'button';
      b.dataset.nav = '';
      b.querySelector('b').textContent = i + 1;
      b.querySelector('span').textContent = c.title;
      b.querySelector('em').textContent = i === cur ? (P.index - c.start + 1) + ' / ' + (end - c.start) : '';
      if (i === cur) b.setAttribute('aria-current', 'true');
      b.onclick = () => { closePop(true); P.go(c.start); };
      list.appendChild(b);
    });
    const all = make('button', 'pc-chall', ICON.search + '<span>Search all steps</span><kbd>/</kbd>');
    all.type = 'button';
    all.dataset.nav = '';
    all.onclick = () => { closePop(); openSearch(); };
    chapters.append(list, all);
  }
  function toggleChapters(anchor) {
    if (openPop?.el === chapters) { closePop(true); return; }
    renderChapters();
    showPop(chapters, anchor || chapterTrigger(), { toggleKey: 'k' });
  }
  document.addEventListener('demo:step', () => { if (openPop?.el === chapters) closePop(); });

  // ---- appearance popover: theme, accent, Keynote tooltip style. Applied instantly ----
  const appearance = popEl('pc-appearance');
  appearance.setAttribute('role', 'dialog');
  appearance.setAttribute('aria-label', 'Appearance');
  appearance.dataset.align = 'end';
  function renderAppearance() {
    appearance.replaceChildren(make('h3', '', 'Appearance'));
    AppearanceForm.render(appearance,
      { themes: P.themes, theme: P.theme, accent: P.accent, tooltip: P.tooltipStyle },
      { theme: t => P.setTheme(t), accent: c => P.setAccent(c), tooltip: v => P.setTooltipStyle(v) });
  }
  const rerenderAppearance = () => {
    if (appearance.hidden) return;
    const focusedIdx = [...appearance.querySelectorAll('button, input')].indexOf(document.activeElement);
    renderAppearance();
    placePop();
    if (focusedIdx >= 0) appearance.querySelectorAll('button, input')[focusedIdx]?.focus({ preventScroll: true });
  };
  document.addEventListener('demo:appearance', () => { if (document.activeElement?.type !== 'color') rerenderAppearance(); });

  // A theme switch replaces the shell: rebuild the toolbar and keep an open popover anchored
  document.addEventListener('demo:theme', () => {
    const wasOpen = openPop?.el;
    if (openPop) { openPop.el.hidden = true; openPop = null; }
    mountTools();
    if (wasOpen === appearance) showPop(appearance, btn.more, { align: 'end' });
  });

  // ---- centred panels (secondary): step search and shortcuts ----
  const layer = make('div', 'pc-layer');
  layer.hidden = true;
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  document.body.appendChild(layer);
  let panelKeys = null;
  function openPanel(node, label, keys) {
    closePop();
    layer.replaceChildren(node);
    layer.setAttribute('aria-label', label);
    layer.hidden = false;
    panelKeys = keys || null;
  }
  function closePanel() {
    if (layer.hidden) return;
    layer.hidden = true;
    layer.replaceChildren();
    panelKeys = null;
    refocus();
  }
  layer.addEventListener('pointerdown', e => { if (e.target === layer) closePanel(); });

  function openSearch() {
    const panel = make('div', 'pc-panel pc-jump',
      '<input class="pc-q" type="text" placeholder="Search steps…" autocomplete="off" spellcheck="false" aria-label="Search steps">' +
      '<div class="pc-list" role="listbox"></div>' +
      '<div class="pc-hint"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div>');
    const q = panel.querySelector('.pc-q'), list = panel.querySelector('.pc-list');
    let items = [], active = 0;
    const mark = i => {
      if (!items.length) return;
      active = (i + items.length) % items.length;
      items.forEach((b, k) => b.classList.toggle('is-active', k === active));
      items[active].scrollIntoView({ block: 'nearest' });
    };
    const render = () => {
      const term = q.value.trim().toLowerCase();
      list.replaceChildren();
      items = [];
      P.chapters.forEach((c, ci) => {
        const end = P.chapters[ci + 1]?.start ?? P.steps.length;
        const chMatch = c.title.toLowerCase().includes(term);
        const rows = [];
        for (let s = c.start; s < end; s++) {
          const t = (P.steps[s].title || '').toLowerCase();
          if (!term || chMatch || t.includes(term) || String(s + 1) === term) rows.push(s);
        }
        if (!rows.length) return;
        const g = make('button', 'pc-group');
        g.innerHTML = '<span></span><b></b>';
        g.querySelector('span').textContent = c.title;
        g.querySelector('b').textContent = 'Chapter ' + (ci + 1);
        g.onclick = () => { closePanel(); P.go(c.start); };
        list.appendChild(g);
        items.push(g);
        rows.forEach(s => {
          const b = make('button', 'pc-row' + (s === P.index ? ' is-current' : ''), '<b></b><span></span>');
          b.setAttribute('role', 'option');
          b.querySelector('b').textContent = pad(s + 1);
          b.querySelector('span').textContent = P.steps[s].title || 'Step ' + (s + 1);
          b.onclick = () => { closePanel(); P.go(s); };
          b.onmousemove = () => mark(items.indexOf(b));
          list.appendChild(b);
          items.push(b);
        });
      });
      const cur = items.findIndex(b => b.classList.contains('is-current'));
      mark(term ? items.findIndex(b => b.classList.contains('pc-row')) : cur);
    };
    q.addEventListener('input', render);
    openPanel(panel, 'Search steps', e => {
      if (e.key === 'ArrowDown') mark(active + 1);
      else if (e.key === 'ArrowUp') mark(active - 1);
      else if (e.key === 'Enter') items[active]?.click();
      else return false;
      return true;
    });
    render();
    q.focus();
  }

  function openKeys() {
    const panel = make('div', 'pc-panel pc-keys', '<h2>Keyboard shortcuts</h2><dl></dl><p>Shortcuts also work while the product screen has focus, except when typing in a field.</p>');
    const dl = panel.querySelector('dl');
    for (const s of P.shortcuts) {
      const dt = make('dt'), dd = make('dd');
      s.keys.forEach(k => { const kb = make('kbd'); kb.textContent = k; dt.appendChild(kb); });
      dd.textContent = s.label;
      dl.append(dt, dd);
    }
    openPanel(panel, 'Keyboard shortcuts');
  }

  // Popover and panel keys are captured before the player's shortcuts
  window.addEventListener('keydown', e => {
    if (!layer.hidden) {
      if (e.key === 'Escape') closePanel();
      else if (!(panelKeys && panelKeys(e))) return;
    } else if (openPop) {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === 'Escape' || (openPop.toggleKey && k === openPop.toggleKey)) closePop(true);
      else if (k === 'ArrowDown' || k === 'ArrowUp') {
        const nav = [...openPop.el.querySelectorAll('[data-nav]')];
        if (!nav.length) return;
        const i = nav.indexOf(document.activeElement);
        nav[(i + (k === 'ArrowDown' ? 1 : -1) + nav.length) % nav.length].focus();
      }
      else if (k === '/' && openPop.el === chapters) { closePop(); openSearch(); }
      else { if (!openPop.el.contains(e.target) || !/^(Tab|Enter| )$/.test(e.key)) closePop(); return; }
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  // Clicking into the product closes any open popover
  P.onFrame(doc => doc.addEventListener('pointerdown', () => closePop(), true));

  // ---- shortcuts ----
  P.shortcuts.push(
    { keys: ['R', 'Home'], label: 'Restart demo' },
    { keys: ['Z'], label: 'Focus zoom on or off' },
    { keys: ['K'], label: 'Chapters' },
    { keys: ['/'], label: 'Search all steps' },
    { keys: ['N'], label: 'Show or hide narration' },
    { keys: ['D'], label: 'Dimming on or off' },
    { keys: ['F'], label: 'Full screen' },
    { keys: ['?'], label: 'Keyboard shortcuts' },
    { keys: ['Esc'], label: 'Close or exit focus zoom' },
  );
  P.onKey(e => {
    switch (e.key.length === 1 ? e.key.toLowerCase() : e.key) {
      case 'r': case 'Home': P.restart(); return true;
      case 'z': P.setFocus(!P.focus); return true;
      case 'k': toggleChapters(); return true;
      case '/': openSearch(); return true;
      case 'n': P.setNarration(!P.narration); return true;
      case 'd': P.setDimming(!P.dimming); return true;
      case 'f': toggleFull(); return true;
      case '?': openKeys(); return true;
      case 'Escape': if (P.focus) { P.setFocus(false); return true; } return false;
    }
    return false;
  });

  mountTools();
})();
