'use strict';
/**
 * Product Experience Builder — Anchor intelligence (G2; generic and reusable: no product-specific rules)
 *
 * Measures, on an offline-rendered captured screen, what a recorded interaction element really is, so authoring and
 * validation can choose meaningful targets and regions:
 *   - the element itself: tag, role, visible label, box, visibility, state (selected, checked, expanded, active);
 *   - the meaningful control around it (the clickable element the user actually operates);
 *   - its field row (label + control) for form fields;
 *   - the open list it belongs to, with its options (for supported configuration choices);
 *   - the enclosing components (inner → outer), like the POC region helper;
 * plus, per screen, the selected elements and the titled sections (review anchors).
 * The scans run inside the shared offline renderer (capture/render.js, cached by content). Guides use them today;
 * demos may adopt them later (separate approval). The approved runtime cursor logic (player/guide-runtime.js) is not
 * part of this module and is unchanged.
 */
const R = require('../capture/render.js');

// ---- runs in the page (serialized by render.js; must be self-contained) ----
function anchorScan(arg) {
  const ids = arg.ids || [], all = [];
  (function walk(r) { for (const e of r.querySelectorAll('*')) { all.push(e); if (e.shadowRoot) walk(e.shadowRoot); } })(document);
  const byId = new Map(); for (const e of all) { const id = e.getAttribute('data-capture-id'); if (id && !byId.has(id)) byId.set(id, e); }
  const up = e => e.parentElement || (e.getRootNode && e.getRootNode().host) || null;
  const cid = e => (e && e.getAttribute && e.getAttribute('data-capture-id')) || null;
  // the box of an element; a layout-only wrapper (display: contents, 0×0) gets the union of its children's boxes
  const rect = e => { let r = e.getBoundingClientRect();
    if (r.width < 1 && r.height < 1 && getComputedStyle(e).display !== 'none') { const bs = [...e.children].map(c => c.getBoundingClientRect()).filter(b => b.width >= 1 && b.height >= 1);
      if (bs.length) { const x = Math.min(...bs.map(b => b.left)), y = Math.min(...bs.map(b => b.top)); r = { left: x, top: y, width: Math.max(...bs.map(b => b.right)) - x, height: Math.max(...bs.map(b => b.bottom)) - y }; } }
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
  const area = b => b.w * b.h;
  const visible = e => { const r = rect(e); if (r.w < 1 || r.h < 1) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0; };
  const text = e => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
  const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const ROLE = /^(button|link|tab|option|menuitem|menuitemcheckbox|menuitemradio|checkbox|radio|switch|combobox|treeitem|gridcell|row|textbox|searchbox)$/;
  const isControl = e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) || e.getAttribute('contenteditable') === 'true' || /^(textbox|searchbox|combobox)$/.test(e.getAttribute('role') || '');
  const clickable = e => {
    if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(e.tagName)) return true;
    const r = e.getAttribute('role'); if (r && ROLE.test(r)) return true;
    if (e.getAttribute('contenteditable') === 'true') return true;
    if (e.hasAttribute('tabindex') && e.getAttribute('tabindex') !== '-1') return true;
    const p = up(e); return getComputedStyle(e).cursor === 'pointer' && !(p && p.nodeType === 1 && getComputedStyle(p).cursor === 'pointer');
  };
  const labelOf = e => {
    const a = e.getAttribute('aria-label'); if (a && a.trim()) return a.trim();
    const lb = e.getAttribute('aria-labelledby'); if (lb) { const t = lb.split(/\s+/).map(x => document.getElementById(x)).filter(Boolean).map(text).join(' '); if (t) return t; }
    if (e.id) { const l = document.querySelector('label[for="' + CSS.escape(e.id) + '"]'); if (l && text(l)) return text(l); }
    const t = text(e); if (t && !isControl(e)) return cut(t, 60);
    return e.getAttribute('title') || e.getAttribute('placeholder') || (e.querySelector && e.querySelector('img[alt]') ? e.querySelector('img[alt]').getAttribute('alt') : '') || '';
  };
  const stateOf = e => {
    const s = [];
    for (const n of ['selected', 'checked', 'expanded', 'pressed', 'current']) { const v = e.getAttribute('aria-' + n); if (v && v !== 'false') s.push(n); }
    if (e.checked) s.push('checked');
    const c = (typeof e.className === 'string' ? e.className : '') || '';
    if (/(^|[-_\s])(selected|active|checked|is-selected|current)([-_\s]|$)/i.test(c)) s.push('class:' + (c.match(/[\w-]*(selected|active|checked|current)[\w-]*/i) || [''])[0]);
    return [...new Set(s)];
  };
  const info = e => e ? { id: cid(e), tag: e.tagName.toLowerCase(), role: e.getAttribute('role') || null, label: labelOf(e), box: rect(e), visible: visible(e), editable: isControl(e) } : null;
  const W = innerWidth, H = innerHeight;
  // the clickable element the user operates: the element itself, or its nearest clickable ancestor of similar size
  function control(e) {
    // a visually hidden native input (custom checkbox, radio, switch): its small visible stand-in
    if (!visible(e) && /^(INPUT|SELECT)$/.test(e.tagName)) {
      for (let a = up(e), n = 0; a && a.nodeType === 1 && n < 4; a = up(a), n++) if (cid(a) && visible(a)) return area(rect(a)) <= Math.max(4 * area(rect(e)), 6000) ? a : null;
      return null;
    }
    if (clickable(e)) return e;
    for (let a = up(e), n = 0; a && a.nodeType === 1 && n < 5; a = up(a), n++) {
      if (!cid(a)) continue;
      if (clickable(a)) return area(rect(a)) <= Math.max(4 * area(rect(e)), 6000) && rect(a).h < H * 0.3 ? a : null;
    }
    return null;
  }
  // a form field's row: the smallest ancestor that adds a short label to the control and holds few controls
  function fieldRow(e) {
    const own = text(e);
    for (let a = up(e), n = 0; a && a.nodeType === 1 && n < 6; a = up(a), n++) {
      if (!cid(a) || !visible(a)) continue;
      const b = rect(a); if (b.h > 260 || b.w > W * 0.95) return null;
      if (/^FORM$/.test(a.tagName)) return null;
      const extra = text(a).replace(own, '').trim();
      const controls = a.querySelectorAll('input:not([type=hidden]), textarea, select, [contenteditable="true"]').length;
      if (extra && extra.length <= 80 && controls <= 3) return { id: cid(a), label: cut(extra, 60), box: b };
    }
    return null;
  }
  // the open list an option belongs to: the nearest ancestor with several similar clickable children
  function listOf(e) {
    for (let a = up(e), n = 0; a && a.nodeType === 1 && n < 6; a = up(a), n++) {
      if (a.tagName === 'TR') continue;   // the cells of one table row are not a list of choices
      const kids = [...a.children].filter(k => visible(k));
      if (kids.length < 2) continue;
      const opts = kids.map(k => { const c = clickable(k) ? k : k.querySelector('*') && [...k.querySelectorAll('*')].find(clickable); return c ? { k, c } : null; }).filter(Boolean);
      if (opts.length < 2) continue;
      const sig = o => o.k.tagName + '/' + (o.c.getAttribute('role') || o.c.tagName);
      if (!opts.every(o => sig(o) === sig(opts[0])) || opts.some(o => isControl(o.c))) return null;
      const h0 = rect(opts[0].k).h; if (!opts.every(o => Math.abs(rect(o.k).h - h0) <= Math.max(8, h0 * 0.4))) continue;
      return { id: cid(a), box: rect(a), options: opts.slice(0, 40).map(o => ({ id: cid(o.c) || cid(o.k), label: cut(text(o.k), 60), state: stateOf(o.c).concat(stateOf(o.k)) })) };
    }
    return null;
  }
  function chain(e) {
    const out = [];
    for (let a = e, n = 0; a && a.nodeType === 1 && n < 7; a = up(a)) {
      if (!cid(a) || !visible(a)) continue;
      const b = rect(a), p = out[out.length - 1]; if (p && Math.abs(p.box.w - b.w) < 2 && Math.abs(p.box.h - b.h) < 2) continue;
      out.push({ id: cid(a), tag: a.tagName.toLowerCase(), box: b, controls: a.querySelectorAll('input, textarea, select, [contenteditable="true"], button').length, text: cut(text(a), 60) });
      n++; if (b.w > W * 0.9 && b.h > H * 0.6) break;
    }
    return out;
  }
  const anchors = {};
  for (const id of ids) {
    const e = byId.get(String(id)); if (!e) { anchors[id] = { id, found: false }; continue; }
    const c = control(e), native = /^(INPUT|SELECT)$/.test(e.tagName);
    anchors[id] = { ...info(e), found: true, state: stateOf(e), control: c && c !== e ? info(c) : null, field: isControl(e) || native || (c && isControl(c)) ? fieldRow(c || e) : null, list: isControl(e) ? null : listOf(c || e), chain: chain(e) };
  }
  const out = { anchors, viewport: { w: W, h: H } };
  if (arg.screen) {
    // selected elements (state that may come from an unrecorded click) and titled sections (review anchors)
    out.selected = all.filter(e => cid(e) && visible(e) && stateOf(e).length && clickable(e) && area(rect(e)) < W * H * 0.2).slice(0, 20).map(e => ({ ...info(e), state: stateOf(e) }));
    const heads = all.filter(e => cid(e) && visible(e) && (/^H[1-6]$/.test(e.tagName) || e.getAttribute('role') === 'heading') && text(e).length > 1 && text(e).length < 60);
    const secs = new Map();
    for (const h of heads) {
      const hb = rect(h);
      let best = null;
      for (let a = up(h), n = 0; a && a.nodeType === 1 && n < 8; a = up(a), n++) {
        if (!cid(a)) continue; const b = rect(a);
        if (b.w > W * 0.95 || b.h > H * 0.9 || heads.some(o => o !== h && a.contains(o))) break;
        if (b.h >= hb.h * 2.5 && b.w >= hb.w && area(b) >= W * H * 0.01) best = { a, b };
      }
      if (best && !secs.has(cid(best.a))) secs.set(cid(best.a), { id: cid(best.a), label: cut(text(h), 50), box: best.b });
    }
    out.sections = [...secs.values()].slice(0, 20);
  }
  return out;
}

// visible text of a screen (rendered), plus the values shown in form fields
function textScan() {
  const parts = [document.body ? document.body.innerText : ''];
  const walk = r => { for (const e of r.querySelectorAll('*')) { if (/^(INPUT|TEXTAREA)$/.test(e.tagName)) { if (e.value) parts.push(e.value); else if (e.placeholder) parts.push(e.placeholder); } if (e.shadowRoot) { parts.push(e.shadowRoot.textContent || ''); walk(e.shadowRoot); } } };
  walk(document);
  return parts.join('\n').replace(/[ \t]+/g, ' ');
}

// jobs: [{ html, viewport, ids, screen?: true, text?: true }] → [{ anchors, viewport, selected?, sections?, text? }]
// the render jobs of analyze(): a caller may render them earlier, in the same page load as its own work (capture/render.js)
const renderJobs = jobs => jobs.map(j => ({ html: j.html, viewport: j.viewport, scans: { a: [anchorScan, { ids: [...new Set((j.ids || []).map(String))].sort(), screen: !!j.screen }], ...(j.text ? { t: [textScan] } : {}) } }));
async function analyze(jobs, opts) {
  const res = await R.render(renderJobs(jobs), opts);
  return res.map(r => ({ ...r.a, ...(r.t !== undefined ? { text: r.t } : {}) }));
}

// The suggested learner target and highlight region for a recorded interaction element (from anchorScan)
function suggest(a) {
  if (!a || !a.found) return { target: null, focus: null, why: 'not on screen' };
  const target = a.control ? a.control : a;
  const why = [];
  if (a.control) why.push('recorded #' + a.id + ' is inside the control #' + a.control.id);
  let focus = target;
  if (a.field) { focus = a.field; why.push('field row "' + a.field.label + '"'); }
  else if (a.list && a.list.options.length >= 3 && a.list.options.some(o => o.id === target.id) && (/^(option|menuitem|menuitemradio|treeitem|tab|radio)$/.test(target.role || '') || /^(li|option)$/.test(target.tag))) { focus = { id: a.list.id, box: a.list.box, label: 'open list' }; why.push('option of an open list (' + a.list.options.length + ' options)'); }
  return { target: target.id, focus: focus.id, label: target.label || (a.field && a.field.label) || '', why: why.join('; ') };
}

module.exports = { analyze, renderJobs, suggest, anchorScan, textScan };
