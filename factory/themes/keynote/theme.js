// Keynote theme (default for live presentations). Presentation only: the controls stay behind a small
// floating button (fixed, bottom-right) and open there as a compact chapter dock; the product keeps its full size.
(() => {
  const P = window.DemoPlayer, T = P.scope, $ = id => document.getElementById(id);
  const body = document.body, dock = $('kn-dock'), fab = $('kn-fab');
  const segs = P.chapters.map((c, i) => {
    const end = P.chapters[i + 1]?.start ?? P.steps.length;
    const b = document.createElement('button');
    b.className = 'kn-seg';
    b.style.flexGrow = end - c.start;
    b.dataset.title = c.title;
    b.setAttribute('aria-label', 'Chapter ' + (i + 1) + ': ' + c.title);
    b.appendChild(document.createElement('i'));
    b.onclick = () => P.go(c.start);
    $('kn-track').appendChild(b);
    return { b, start: c.start, end };
  });

  // ---- open / dismiss: button, close button, C; a control opened by its shortcut (K, menu) opens the dock ----
  const setOpen = (open, focus) => {
    body.classList.toggle('kn-open', open);
    fab.setAttribute('aria-expanded', String(open));
    if (open && focus) $('btn-next')?.focus({ preventScroll: true });
    if (!open && dock.contains(document.activeElement)) fab.focus({ preventScroll: true });
    if (open) armClose();
  };
  fab.onclick = () => setOpen(true, true);
  $('kn-close').onclick = () => setOpen(false);
  T.shortcut({ keys: ['C'], label: 'Show or hide the controls' });
  T.key(e => {
    const open = body.classList.contains('kn-open');
    if (e.key.toLowerCase() === 'c') { setOpen(!open); return true; }
    if (e.key === 'Escape' && open) { setOpen(false); return true; }   // after popovers and focus zoom
    return false;
  });

  // ---- auto-close: 2 s after the pointer leaves the dock (never while it is over the dock or a menu,
  // chapter list or panel is open); at once when the product is clicked (the click still goes through) ----
  let closeTimer;
  const busy = () => dock.matches(':hover') || document.querySelector('.pc-pop:not([hidden]), .pc-layer:not([hidden])');
  const armClose = () => {
    clearTimeout(closeTimer);
    if (!body.classList.contains('kn-open')) return;
    closeTimer = setTimeout(function check() {
      if (busy()) { closeTimer = setTimeout(check, 500); return; }
      setOpen(false);
    }, 2000);
  };
  T.on(dock, 'pointerleave', armClose);
  T.on(dock, 'pointerenter', () => clearTimeout(closeTimer));
  T.on(document, 'demo:productpointer', () => { if (body.classList.contains('kn-open') && !busy()) setOpen(false); });
  T.cleanup(() => clearTimeout(closeTimer));
  const expanded = new MutationObserver(() => { if (dock.querySelector('[aria-expanded="true"]') && !body.classList.contains('kn-open')) setOpen(true); });
  expanded.observe(dock, { attributes: true, attributeFilter: ['aria-expanded'], subtree: true });
  T.cleanup(() => { expanded.disconnect(); body.classList.remove('kn-open', 'kn-idle'); });

  // ---- idle: the floating button fades back after a few seconds; activity brings it back ----
  let idle;
  const keepAwake = () => dock.matches(':hover') || fab.matches(':hover') || document.querySelector('.pc-pop:not([hidden]), .pc-layer:not([hidden])');
  const wake = () => {
    body.classList.remove('kn-idle');
    clearTimeout(idle);
    idle = setTimeout(function sleep() {
      if (keepAwake()) { idle = setTimeout(sleep, 1500); return; }
      body.classList.add('kn-idle');
    }, 2800);
  };
  ['mousemove', 'pointerdown', 'keydown'].forEach(ev => T.on(document, ev, wake, true));
  T.on(document, 'demo:activity', wake);
  T.cleanup(() => clearTimeout(idle));

  T.on(document, 'demo:step', e => {
    const { index, total, chapter } = e.detail;
    segs.forEach((s, i) => {
      const f = index >= s.end ? 1 : index < s.start ? 0 : (index - s.start + 1) / (s.end - s.start);
      s.b.firstChild.style.transform = 'scaleX(' + f + ')';
      s.b.classList.toggle('is-current', i === chapter);
    });
    $('kn-chapter').textContent = P.chapters[chapter]?.title || '';
    $('kn-count').textContent = (index + 1) + ' / ' + total;
    $('kn-ring').style.strokeDasharray = ((index + 1) / total * 100).toFixed(1) + ' 100';
    $('kn-num').textContent = index + 1;
    fab.title = (index + 1) + ' / ' + total + ' · Show controls (C)';
    fab.setAttribute('aria-label', 'Step ' + (index + 1) + ' of ' + total + '. Show controls (C)');
    wake();
  });
})();
