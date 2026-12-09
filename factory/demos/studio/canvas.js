// Studio edit canvas agent. Runs inside the canvas document on top of the shared player
// (STUDIO_EDIT mode: product clicks never run demo actions or navigate). Adds element hover and
// selection, and labelled markers for the step's anchor and interactive elements.
(() => {
  const P = window.DemoPlayer, S = parent.STUDIO;
  const css = document.createElement('style');
  css.textContent = `
    html, body, #stage { background: #eceef2 !important; }
    #stage-slot { position: fixed !important; inset: 0 !important; }
    #overlay, #overlay * { pointer-events: none !important; }
    body[data-overlays-off] #overlay { visibility: hidden; }
    #pick-layer { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 6; }
    .pk { position: absolute; box-sizing: border-box; border-radius: 4px; }
    .pk-hover { outline: 1.5px solid #3d63dd; outline-offset: 1px; background: rgba(61, 99, 221, 0.07); }
    .pk-sel { outline: 2px solid #3d63dd; outline-offset: 1px; box-shadow: 0 0 0 5px rgba(61, 99, 221, 0.16); }
    .pk-mark { outline: 1.5px dashed rgba(22, 24, 29, 0.55); outline-offset: 2px; }
    .pk-mark.is-el { outline-color: rgba(194, 65, 12, 0.85); }
    .pk-mark.is-hot { outline: 2px solid #c2410c; outline-offset: 2px; box-shadow: 0 0 0 6px rgba(194, 65, 12, 0.16); }
    .pk-tag { position: absolute; left: -3px; bottom: calc(100% + 5px); padding: 2px 6px; border-radius: 4px; white-space: nowrap;
      font: 600 10.5px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; color: #fff; background: #3d63dd; }
    .pk-mark .pk-tag { background: rgba(22, 24, 29, 0.78); }
    .pk-mark.is-el .pk-tag, .pk-mark.is-hot .pk-tag { background: #c2410c; }
    .pk-flash { animation: pk-flash 0.9s ease-out 2; }
    @keyframes pk-flash { 50% { box-shadow: 0 0 0 10px rgba(61, 99, 221, 0.28); } }
    body[data-picking] #stage { cursor: crosshair; }
  `;
  document.head.appendChild(css);
  // Full narration on the canvas in every theme (Storyline shows it this way when its panel is closed)
  const fullCards = () => document.body.classList.add('st-collapsed');
  fullCards();
  document.addEventListener('demo:theme', fullCards);
  const layer = document.createElement('div');
  layer.id = 'pick-layer';
  document.getElementById('demo-wrap').appendChild(layer);
  const box = cls => { const b = document.createElement('div'); b.className = 'pk ' + cls; b.hidden = true; layer.appendChild(b); return b; };
  const hover = box('pk-hover'), sel = box('pk-sel');
  const selTag = document.createElement('span');
  selTag.className = 'pk-tag';
  sel.appendChild(selTag);
  let marks = [], selected = null, hoverEl = null, hot = null;

  const deepFind = (root, q) => {
    const el = root.querySelector(q);
    if (el) return el;
    for (const n of root.querySelectorAll('*')) if (n.shadowRoot) { const f = deepFind(n.shadowRoot, q); if (f) return f; }
    return null;
  };
  const find = id => { const d = P.frameDoc; return d && id ? deepFind(d, '[data-capture-id="' + CSS.escape(String(id)) + '"]') : null; };
  const place = (b, el) => {
    const r = el?.isConnected ? el.getBoundingClientRect() : null;
    if (!r || (!r.width && !r.height)) { b.hidden = true; return; }
    const s = P.scale;
    Object.assign(b.style, { left: r.left * s + 'px', top: r.top * s + 'px', width: r.width * s + 'px', height: r.height * s + 'px' });
    b.hidden = false;
  };
  const describe = el => {
    const label = (el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt') || el.getAttribute('placeholder') || el.textContent || '')
      .replace(/\s+/g, ' ').trim().slice(0, 90);
    const r = el.getBoundingClientRect();
    const trail = [];
    for (let n = el.parentNode; n && trail.length < 3;) {
      if (n.nodeType === 1 && n.dataset?.captureId && !/^(HTML|BODY)$/.test(n.tagName)) trail.push(n.tagName.toLowerCase());
      n = n.parentNode || n.host;
    }
    return {
      nv_id: el.dataset.captureId, tag: el.tagName.toLowerCase(), label,
      rect: { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
      trail: trail.reverse(), inShadow: el.getRootNode() !== el.ownerDocument,
    };
  };
  const pickable = e => {
    for (const n of e.composedPath()) if (n.nodeType === 1 && n.dataset?.captureId && !/^(HTML|BODY)$/.test(n.tagName)) return n;
    return null;
  };

  // Markers: the step's tooltip anchor and each interactive element, labelled
  function drawMarks() {
    marks.forEach(m => m.b.remove());
    marks = [];
    const step = P.steps[P.index];
    if (!step) return;
    const add = (selector, label, isEl, key) => {
      const el = find(selector?.nv_id);
      const b = box('pk-mark' + (isEl ? ' is-el' : '') + (hot === key ? ' is-hot' : ''));
      b.innerHTML = '<span class="pk-tag"></span>';
      b.firstChild.textContent = label;
      marks.push({ b, el, key });
    };
    if (step.appearance === 'TOOLTIP' && step.selector) add(step.selector, 'Tooltip anchor', false, 'anchor');
    (step.beacons || []).forEach((bc, i) => add(bc.selector, (i + 1) + ' · ' + (bc.hide_beacon ? 'Outline' : bc.show_highlight ? 'Beacon + outline' : 'Beacon'), true, 'el' + i));
    redraw();
  }
  function redraw() {
    const ov = document.getElementById('overlay');
    layer.style.width = ov.style.width;
    layer.style.height = ov.style.height;
    marks.forEach(m => place(m.b, m.el));
    place(sel, selected);
    if (hoverEl && hoverEl !== selected) place(hover, hoverEl); else hover.hidden = true;
  }

  P.onFrame(doc => {
    doc.addEventListener('pointermove', e => {
      const el = pickable(e);
      if (el !== hoverEl) { hoverEl = el; redraw(); }
    }, true);
    doc.addEventListener('pointerleave', () => { hoverEl = null; redraw(); }, true);
    doc.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const el = pickable(e);
      if (el) S.onPick(describe(el));
    }, true);
    doc.addEventListener('scroll', () => requestAnimationFrame(redraw), true);
    doc.addEventListener('keydown', e => S.onCanvasKey(e), true);
  });
  window.addEventListener('keydown', e => S.onCanvasKey(e), true);
  window.addEventListener('resize', () => requestAnimationFrame(redraw));
  document.addEventListener('demo:step', e => {
    if (selected && !selected.isConnected) selected = null;
    if (selected && selected.ownerDocument !== P.frameDoc) selected = null;
    hoverEl = null;
    requestAnimationFrame(drawMarks);
    S.onCanvasStep(e.detail.index);
  });
  new ResizeObserver(() => requestAnimationFrame(redraw)).observe(document.getElementById('overlay'));

  // API used by the Studio
  window.CANVAS = {
    select(id) { selected = id ? find(id) : null; if (selected) selTag.textContent = '<' + selected.tagName.toLowerCase() + '>'; redraw(); return !!selected; },
    exists: id => !!find(id),
    describe: id => { const el = find(id); return el ? describe(el) : null; },
    flash(id) {
      const el = find(id); if (!el) return false;
      P.reveal(id);   // the player's own automatic scrolling: inner panels first, never the Studio itself
      selected = el; selTag.textContent = '<' + el.tagName.toLowerCase() + '>'; redraw();
      sel.classList.remove('pk-flash'); void sel.offsetWidth; sel.classList.add('pk-flash');
      return true;
    },
    setHot(key) { hot = key; marks.forEach(m => m.b.classList.toggle('is-hot', m.key === key)); },
    setPicking(on) { document.body.toggleAttribute('data-picking', !!on); },
    setOverlays(on) { document.body.toggleAttribute('data-overlays-off', !on); },
    refresh() { drawMarks(); },
  };
  document.addEventListener('demo:ready', () => { drawMarks(); S.onCanvasReady(); });
})();
