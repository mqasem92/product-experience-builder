// Demo runtime: the behaviour of the Presales Demo template (Guides never load it). Runs inside the shared player through
// DemoPlayer.host(): stops (demo-stops.js), the beacon, the assisted cursor, anchored narration (anchor.js), the intended view of every
// step (reach.js), recorded typing, chapter transitions, opening and completion, the Ring control and its menus. It knows no product,
// screen or element: everything it shows comes from the flow, the chapters and the captured screens.
// Contract: Demo experience.
window.DemoRuntime = function (P, D) {
  'use strict';
  const CH = (P.chapters.length ? P.chapters : [{ title: P.title, start: 0 }]).map(c => ({ t: c.title, p: c.product || '', start: c.start }));
  const ST = demoStops(P.steps, CH, D.inputs), TOTAL = P.steps.length, GUIDES = D.guides || [], R = document.documentElement, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id), esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const ico = d => '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const I = {
    prev: ico('<path d="m11 4-5 5 5 5"/>'), next: ico('<path d="m7 4 5 5-5 5"/>'), down: ico('<path d="m4 7 5 5 5-5"/>'), x: ico('<path d="m5.5 5.5 7 7M12.5 5.5l-7 7"/>'), ok: ico('<path d="m4 9.5 3.5 3.500L14 6"/>'),
    book: ico('<path d="M9 5C7.4 3.7 5.4 3.4 3 3.500v10c2.4-.1 4.4.2 6 1.5 1.6-1.3 3.6-1.6 6-1.500v-10c-2.4-.1-4.4.2-6 1.500zM9 5v10"/>'), full: ico('<path d="M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4"/>'), again: ico('<path d="M4 9a5 5 0 1 0 1.6-3.700M4 3v3h3"/>'),
    list: ico('<path d="M3 5h12M3 9h12M3 13h8"/>'), words: ico('<path d="M3 4h12v8H8.500L5 15v-3H3z"/>'), zoom: ico('<circle cx="8" cy="8" r="4.5"/><path d="m11.5 11.5 3.5 3.500M8 6.200v3.600M6.2 8h3.6"/>'), look: ico('<circle cx="9" cy="9" r="6"/><path d="M9 3v12a6 6 0 0 0 0-12z" fill="currentColor"/>'),
  };
  // the chaptered ring: one arc per chapter, filled as the demo advances
  const ring = (d, w, fr) => {
    const r = (d - w) / 2, u = 70 / CH.length, g = u * .2, arc = (i, f, c) => '<circle class="' + c + '" style="--i:' + i + '" cx="' + d / 2 + '" cy="' + d / 2 + '" r="' + r + '" pathLength="70" fill="none" stroke-width="' + w + '" stroke-dasharray="' + (u - g) * f + ' 70" stroke-dashoffset="' + -(i * u + g / 2) + '"/>';
    return '<svg class="ring" width="' + d + '" height="' + d + '" viewBox="0 0 ' + d + ' ' + d + '" aria-hidden="true">' + CH.map((_, i) => arc(i, 1, 't')).join('') + CH.map((_, i) => arc(i, fr[i], 'f')).join('') + '</svg>';
  };

  // ---- settings ----
  const ACCENT = { orange: ['Orange', '#e2570b'], blue: ['Blue', '#2b62d4'], teal: ['Teal', '#0b8276'], gold: ['Gold', '#b07a12'], slate: ['Slate', '#47566b'] };
  // the ecosystem's brand (its logo and accent; the registered brand colors join the accents), when the page has one
  const BR = typeof BRAND === 'object' ? BRAND : null; for (const a of BR ? BR.accents : []) ACCENT[a.id] = [a.title, a.accent];
  const logo = end => BR && BR.logo ? '<span class="brand ' + BR.ground + (end ? ' end' : '') + '"><img style="height:' + Math.round(BR.height * (end ? .64 : 1)) + 'px" alt="' + esc(BR.title) + '" src="' + BR.logo + '"></span>' : '';
  // what the demo opens with (its appearance, or ?mode= and ?accent=), then what this viewer last chose in this demo
  const ask = new URLSearchParams(location.search), mode = [ask.get('mode'), (DEFAULT_APPEARANCE || {}).mode].find(m => m === 'light' || m === 'dark');
  const KEY = 'demo-view:' + FLOW.id; let mine = {};
  try { mine = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
  if (ask.has('mode')) delete mine.mode;
  if (ask.has('accent')) delete mine.accent;
  const S = { words: 'on', zoom: 'off', mode: mode || 'light', accent: P.accent || (BR ? BR.id : 'orange'), fit: 'fill', ...mine };
  P.setAccent(null);   // the template derives its accent for light and dark from --base
  function paint() { R.dataset.mode = S.mode; R.style.setProperty('--base', ACCENT[S.accent] ? ACCENT[S.accent][1] : /^#[0-9a-f]{6}$/i.test(S.accent) ? S.accent : ACCENT.orange[1]); brandTone(); }
  // a brand color may be too dark for the dark theme: lightened until it reads on the panels (4.5:1), with dark text on it
  function brandTone() {
    const b = S.mode === 'dark' && BR && BR.accents.find(a => a.id === S.accent); for (const v of ['--accent', '--onaccent']) R.style.removeProperty(v);
    if (!b) return;
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = c => { const [r, g, l] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * l; };
    const face = lum(rgb('#1f2630')), c = rgb(b.accent); let p = .75, t; do t = c.map(v => Math.round(v * p + 255 * (1 - p))); while ((lum(t) + .05) / (face + .05) < 4.5 && (p -= .01) > .2);
    R.style.setProperty('--accent', 'rgb(' + t.join(',') + ')'); R.style.setProperty('--onaccent', '#1b2430');
  }
  function set(o, v) { S[o] = mine[o] = v; paint(); try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {} }
  paint();

  let s = 0, n = 0, seq = 0, moving = false, assisting = false, typing = false, fast = false, typed = 0, arriving = null, z = 1, cx = 0, cy = 0;
  let started = false, jobs = 0, moved = false, dragged = false, loadStep = null, beak = null, scrolling = false, view = 'main';
  const opened = new WeakMap(), views = {}, typedFrom = new WeakMap();   // scroll positions: of each screen as it opened, of each explanation as last shown, and where typing into a screen starts

  // ---- viewport: the captured page takes the shape of the window, as the real application does ----
  const REC = {};
  for (const key in VIEWPORTS) REC[key] = { ...VIEWPORTS[key] };
  function shape() {
    const a = innerWidth / innerHeight, fill = S.fit === 'fill';
    for (const key in REC) {
      const { width: w, height: h } = REC[key], own = w / h;
      VIEWPORTS[key] = { ...REC[key], width: fill && a > own ? Math.round(h * Math.min(a, 2.5)) : w, height: fill && a < own ? Math.round(w / Math.max(a, 1.4)) : h };
    }
  }
  shape();
  addEventListener('resize', () => { shape(); z = 1; P.relayout(); P.view(1, 0, 0); later(() => { if (moving) return; inked.t = 0; focusZoom(); choose(); keepNote(true); place(); dock(); }); });

  // ---- elements ----
  // the Drop: a direction marker whose tip is at (0, 0) and points right until it is turned
  const DROP = '<i class="turn"><i class="echo"></i><svg width="30" height="22" viewBox="-28 -11 30 22"><path class="o" d="M0 0C-4.6-2.3-8.2-8.2-17-8.2a8.2 8.2 0 1 0 0 16.400C-8.2 8.2-4.6 2.3 0 0z"/><path class="c" d="M-18.6-3.700l3.7 3.7-3.7 3.7"/></svg></i>';
  const stage = $('stage'), layer = document.createElement('div'), ui = document.createElement('div');
  layer.id = 'dx-layer'; ui.id = 'dx';
  layer.innerHTML = '<div id="dx-ribbon" aria-hidden="true"></div><div id="dx-focus"></div><div id="dx-veil"></div><button id="dx-beacon" tabindex="-1" aria-label="Click to continue">' + DROP + '</button><button id="dx-edge" tabindex="-1" aria-label="Show where to click" title="Show where to click">' + DROP + '</button><div id="dx-note" role="status"></div><div id="dx-page"></div><div id="dx-fx"></div><div id="dx-ghost">' +
    '<svg class="c-system" width="24" height="30" viewBox="0 0 24 30"><path d="M3 2v21l5-4.8 3.2 7.3 3.6-1.6-3.2-7.100H19z" fill="#fff" stroke="#15181d" stroke-width="1.5" stroke-linejoin="round"/></svg></div>';
  ui.innerHTML = '<button id="dx-go" data-do="next" hidden>Continue' + I.next + '</button><div id="dx-menu" class="dx-panel" hidden></div><div id="dx-guides" class="dx-panel" hidden></div>' +
    '<div id="dx-ctl"><button class="main" data-do="menu" title="Menu (C)" aria-label="Demo menu">' + ring(54, 3.5, CH.map(() => 0)) + '<span class="num"></span></button><button id="dx-book" data-do="guides" title="Explore How (G)" aria-label="Explore How" hidden>' + I.book + '</button></div>' +
    '';
  stage.append(layer); document.body.append(ui);
  const focus = $('dx-focus'), veil = $('dx-veil'), beacon = $('dx-beacon'), edge = $('dx-edge'), note = $('dx-note'), page = $('dx-page'), fxs = $('dx-fx'), ghost = $('dx-ghost'), ctl = $('dx-ctl'), menu = $('dx-menu'), guides = $('dx-guides'), book = $('dx-book'), goBtn = $('dx-go'), ribbon = $('dx-ribbon');

  const stop = () => ST[s], point = () => stop().points[n], said = () => (S.words === 'on' && !stop().kind && point().words ? point() : null), live = my => my === seq, tick = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => requestAnimationFrame(r));
  const later = f => requestAnimationFrame(() => requestAnimationFrame(f));
  const pause = async (ms, my) => { const t = performance.now(); while (live(my) && !fast && performance.now() - t < ms) await tick(16); };

  // ---- elements of the captured screen ----
  let cache = {};
  function find(id, doc = P.frameDoc) {
    if (!doc || !id) return null;
    if (cache.doc === doc && cache[id] && cache[id].isConnected) return cache[id];
    const deep = r => { const e = r.querySelector('[data-capture-id="' + id + '"]'); if (e) return e; for (const x of r.querySelectorAll('*')) if (x.shadowRoot) { const y = deep(x.shadowRoot); if (y) return y; } return null; };
    const e = deep(doc); if (cache.doc !== doc) cache = { doc }; cache[id] = e; return e;
  }
  // an element without a box of its own is represented by its first child with one (as in the Guides)
  function boxed(e) { if (!e) return null; const r = e.getBoundingClientRect(); if (r.width || r.height) return e; for (const c of e.children) { const x = boxed(c); if (x) return x; } return null; }
  const rectOf = e => { const b = boxed(e); return b && b.getBoundingClientRect(); };
  const origin = () => { const a = stage.getBoundingClientRect(), b = $('scaler').getBoundingClientRect(); return { k: P.scale, x: b.left - a.left, y: b.top - a.top }; };
  const box = r => { const o = origin(); return r && { l: o.x + r.left * o.k, t: o.y + r.top * o.k, r: o.x + r.right * o.k, b: o.y + r.bottom * o.k }; };
  const typingLeft = () => stop().type && typed < stop().type.text.length;
  const more = () => S.words === 'on' && stop().points.some((q, k) => k > n && q.words);   // explanations still to come on this screen
  const target = () => (typingLeft() ? stop().type.id : stop().acts.length ? stop().acts[0].id : null);

  // ---- scrolling and visibility: one routine for explanations, wrong clicks and Next ----
  const seen = e => { const b = boxed(e); return b ? DEMO_REACH.visibility(b) : null; };
  const inStage = (r, m = 10) => { const b = box(r), x = b && (b.l + b.r) / 2, y = b && (b.t + b.b) / 2; return !!b && x > m && y > m && x < stage.clientWidth - m && y < stage.clientHeight - m; };
  function visible(id) { const e = find(id), v = seen(e); return !!v && v.ratio > .5 && inStage(rectOf(e)); }
  function comfortable(id) {
    const v = seen(find(id)); if (!v) return true;
    const h = v.clip.b - v.clip.t, r = v.rect;
    if (r.b - r.t > h * .7) return r.t >= v.clip.t - 4 && r.t < v.clip.t + h * .5;   // larger than the panel: its start is in view
    return v.ratio > .97 && r.t >= v.clip.t && r.b <= v.clip.b - 10;
  }
  // ---- intended view: how a screen is meant to look for an explanation or the next click, whatever the user scrolled ----
  // It starts from the screen as it opened and adds only the scrolling the explanation or the control needs, so it is always the same.
  const spots = doc => scrolls(doc).map(a => ({ a, x: a.scrollLeft, y: a.scrollTop }));
  function scrollTo(list, doc = P.frameDoc) {   // exactly these positions; what is not listed was not scrolled
    const put = list.map(p => ({ ...p, a: p.a && p.a.isConnected && p.a.ownerDocument === doc ? p.a : find(p.id, doc) })).filter(p => p.a), keep = new Set(put.map(p => p.a));
    for (const a of scrolls(doc)) if (!keep.has(a)) { a.scrollLeft = 0; a.scrollTop = 0; }
    for (const p of put) { p.a.scrollLeft = p.x; p.a.scrollTop = p.y; }
  }
  const share = id => { const v = seen(find(id)); return v && inStage(rectOf(find(id))) ? v.ratio : 0; };
  function intended(forClick) {   // the scroll positions of the intended view; nothing has moved when it returns
    const doc = P.frameDoc, now = spots(doc), base = (typingLeft() && typedFrom.get(doc)) || opened.get(doc) || [], x = said(), id = target();
    const bringIn = i => { const e = boxed(find(i)); if (e) DEMO_REACH.reveal(e, new Map(), 56, { comfort: true }); };
    scrollTo(base);
    const plain = id ? share(id) : 1;
    if (x && !comfortable(x.on)) bringIn(x.on);
    for (const o of (x && x.also) || []) if (!comfortable(o)) { const was = spots(doc); bringIn(o); if (share(x.on) < .9) scrollTo(was); }   // the others too, as long as the first stays
    if ((forClick || !x) && id && share(id) < .9) {   // the control is not properly in this view: the screen as it opened shows it, or it is brought in
      if (share(id) < plain || plain > .5) scrollTo(base);
      if (plain <= .5) bringIn(id);
    }
    const to = spots(doc); scrollTo(now); return to;
  }
  let stopScroll = () => {};
  // Moves to the intended view, smoothly, and resolves when the layout is still. The user's own wheel, key or press takes over at once.
  async function show(my, forClick, at) {
    const doc = P.frameDoc, from = spots(doc), to = intended(forClick), all = new Map();
    for (const p of from) all.set(p.a, { a: p.a, x0: p.x, y0: p.y, x1: 0, y1: 0 });
    for (const p of to) all.set(p.a, { x0: 0, y0: 0, ...all.get(p.a), a: p.a, x1: p.x, y1: p.y });
    const plan = [...all.values()].filter(p => Math.abs(p.x1 - p.x0) > 1 || Math.abs(p.y1 - p.y0) > 1);
    if (plan.length) {
      let go = true; stopScroll = () => { go = false; }; scrolling = true;
      const d = Math.max(...plan.map(p => Math.hypot(p.x1 - p.x0, p.y1 - p.y0))), ms = RM || fast || at ? 1 : Math.min(760, 340 + d * .45), t0 = performance.now();
      for (let q = 0; q < 1 && go && live(my);) {
        await frame(); q = Math.min(1, (performance.now() - t0) / ms); const k = q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
        for (const p of plan) { p.a.scrollLeft = p.x0 + (p.x1 - p.x0) * k; p.a.scrollTop = p.y0 + (p.y1 - p.y0) * k; }
      }
      scrolling = false; stopScroll = () => {};
    }
    if (!live(my)) return false;
    const e = boxed(find((!forClick && said() && said().on) || target())); if (!e) return true;
    if (z > 1 && !inStage(rectOf(e), 60)) { const r = rectOf(e); cx = (r.left + r.right) / 2; cy = (r.top + r.bottom) / 2; await P.view(z, cx, cy, true); }   // zoomed: move the view to it
    await still(e, my); return live(my);
  }
  async function still(e, my) {
    let last = '', same = 0;
    for (let i = 0; i < 40 && same < 3 && live(my); i++) { await frame(); const r = e.getBoundingClientRect(), o = origin(), k = [r.left, r.top, r.width, o.x, o.y, o.k].map(v => Math.round(v * 10)).join(); same = k === last ? same + 1 : 0; last = k; }
  }
  function scrolls(doc) {   // every scrolled container of a screen
    const out = [], walk = r => { for (const e of r.querySelectorAll('*')) { if (e.scrollTop || e.scrollLeft) out.push(e); if (e.shadowRoot) walk(e.shadowRoot); } };
    try { walk(doc); } catch {} return out;
  }
  // ---- what is written or drawn on the screen (stage pixels), to keep the beacon and the narration off it ----
  let inked = { t: 0, list: [] };
  function ink() {
    if (performance.now() - inked.t < 250) return inked.list;
    const doc = P.frameDoc, out = [], W = doc.documentElement.clientWidth, H = doc.documentElement.clientHeight;
    const seenAt = (e, r) => {   // not hidden behind a menu or dialog
      const x = Math.max(1, Math.min(W - 1, r.left + r.width / 2)), y = Math.max(1, Math.min(H - 1, r.top + r.height / 2));
      let h = doc.elementFromPoint(x, y); while (h && h.shadowRoot) { const d = h.shadowRoot.elementFromPoint(x, y); if (!d || d === h) break; h = d; }
      const holds = (a, b) => { for (let p = b; p; p = p.parentNode || p.host) if (p === a) return true; return false; };
      return !h || holds(h, e) || holds(e, h) || doc.defaultView.getComputedStyle(e).pointerEvents === 'none';
    };
    const add = (r, k) => { if (r.width > 2 && r.height > 2 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H && r.width * r.height < W * H * .2) out.push({ ...box(r), k }); };
    const walk = root => {
      for (const e of root.querySelectorAll('*')) {
        if (out.length > 3500) return;
        if (e.shadowRoot) walk(e.shadowRoot);
        const media = /^(img|canvas|input|textarea|button|rect|circle|path)$/i.test(e.tagName), txt = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
        if (!(media || txt) || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        const k = e.closest('button,a,input,textarea,select,[role=tab],[role=button],[role=checkbox]') ? 2 : 1;
        if (!seenAt(e, e.getBoundingClientRect())) continue;
        if (!txt) { const r = e.getBoundingClientRect(); e.tagName === 'path' && r.width * r.height > 2500 ? add(r, .2) : add(r, k); continue; }
        const g = doc.createRange(); g.selectNodeContents(e); for (const r of g.getClientRects()) add(r, k);
      }
    };
    try { walk(doc); } catch {}
    inked = { t: performance.now(), list: out }; return out;
  }

  // ---- beacon: the Drop. Its tip touches the control, its body lies where the least content is ----
  function label(e, r) {   // the visible words only, not the boxes around them
    let l = 1e9, x = 0, t = 1e9, b = 0;
    const g = e.ownerDocument.createRange(), words = k => { for (const m of k.childNodes) if (m.nodeType === 3 && m.textContent.trim()) { g.selectNodeContents(m); for (const q of g.getClientRects()) if (q.width > 1 && q.bottom > r.top && q.top < r.bottom) { l = Math.min(l, q.left); x = Math.max(x, q.right); t = Math.min(t, q.top); b = Math.max(b, q.bottom); } } else if (m.nodeType === 1) words(m); };
    try { words(e); } catch {}
    return x ? { left: l, right: Math.min(x, r.right), top: t, bottom: b } : r;
  }
  // what the tip points at: the outline of a control that has one, otherwise its words
  function mark(e) {
    const r = e.getBoundingClientRect(), cs = e.ownerDocument.defaultView.getComputedStyle(e), b = box(r);
    const outlined = /^(BUTTON|INPUT|SELECT|TEXTAREA|IMG|SVG)$/i.test(e.tagName) || (!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor) && b.r - b.l < 260);
    return outlined ? b : box(label(e, r));
  }
  const LONG = 27, HALF = 10, OFF = 3;
  const SIDES = {   // where the Drop lies: its tip, its turn and the space it takes
    right: m => ({ x: m.r + OFF, y: (m.t + m.b) / 2, a: 180 }), bottom: m => ({ x: m.l + Math.min((m.r - m.l) / 2, 90), y: m.b + OFF, a: -90 }),
    top: m => ({ x: m.l + Math.min((m.r - m.l) / 2, 90), y: m.t - OFF, a: 90 }), left: m => ({ x: m.l - OFF, y: (m.t + m.b) / 2, a: 0 }),
  };
  const body = (p, g = 0) => { const c = Math.round(Math.cos(p.a * Math.PI / 180)), q = Math.round(Math.sin(p.a * Math.PI / 180)), x = p.x - c * LONG, y = p.y - q * LONG, hx = c ? 0 : HALF, hy = q ? 0 : HALF; return { l: Math.min(p.x, x) - hx - g, t: Math.min(p.y, y) - hy - g, r: Math.max(p.x, x) + hx + g, b: Math.max(p.y, y) + hy + g }; };
  const meet = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  function choose() {
    const e = boxed(find(target())); beak = null; if (!e) return;
    const m = mark(e), b = box(e.getBoundingClientRect()), own = (b.r - b.l) * (b.b - b.t), W = stage.clientWidth, H = stage.clientHeight, pb = ctl.getBoundingClientRect();
    const near = ink().filter(q => (q.r - q.l) * (q.b - q.t) < Math.max(9000, own * .9) && !(q.l <= b.l + 3 && q.r >= b.r - 3 && q.t <= b.t + 3 && q.b >= b.b - 3));
    let best = 1e9;
    Object.keys(SIDES).forEach((k, i) => {
      const c = body(SIDES[k](m)), tail = body(SIDES[k](m), 9); let q = i * 4;
      if (c.l < 4 || c.t < 4 || c.r > W - 4 || c.b > H - 4) q += 500;
      if (meet(c, pb)) q += 300;
      for (const x of near) q += meet(c, x) / (LONG * HALF * 2) * 70 * x.k;
      if (near.some(x => x.k > 1 && meet(tail, x) && !meet(x, b))) q += 9;   // close to another control: prefer a side where only this one is meant
      if (q < best) { best = q; beak = k; }
    });
  }
  function place() {
    drawFocus(); followNote();
    const id = !moving && !assisting && !typing && !more() && !(stop().acts.length && stop().acts[0].hidden && !typingLeft()) ? target() : null, e = boxed(find(id)), shown = e && visible(id);
    drawEdge(e && !shown && !scrolling ? e : null);
    if (!shown) return beacon.classList.remove('in');
    if (!beak) choose();
    const p = SIDES[beak](mark(e));
    beacon.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)'; beacon.style.setProperty('--turn', p.a + 'deg'); beacon.classList.add('in');
  }
  // the next control is scrolled out of view: a faint Drop at the edge it lies behind
  function drawEdge(e) {
    if (!e) return edge.classList.remove('in');
    const v = DEMO_REACH.visibility(e), c = box({ left: v.clip.l, top: v.clip.t, right: v.clip.r, bottom: v.clip.b }), W = stage.clientWidth, H = stage.clientHeight;
    const C = { l: Math.max(0, c.l), t: Math.max(0, c.t), r: Math.min(W, c.r), b: Math.min(H, c.b) }, b = box(e.getBoundingClientRect()), x = (b.l + b.r) / 2, y = (b.t + b.b) / 2;
    const to = y > C.b - 8 ? 'down' : y < C.t + 8 ? 'up' : x > C.r - 8 ? 'right' : 'left', upright = to === 'down' || to === 'up';
    const pb = ctl.getBoundingClientRect(), px = upright ? Math.max(C.l + 60, Math.min(C.r - 60, x)) : to === 'right' ? C.r - 4 : C.l + 4, py = upright ? (to === 'down' ? C.b - 4 : C.t + 4) : Math.max(C.t + 60, Math.min(C.b - 60, y));
    edge.style.transform = 'translate(' + (to === 'down' ? Math.min(px, pb.top < C.b ? Math.max(C.l + 60, pb.left - 60) : px) : px) + 'px,' + py + 'px)';
    edge.style.setProperty('--turn', { down: 90, up: -90, right: 0, left: 180 }[to] + 'deg'); edge.dataset.to = to; edge.classList.add('in');
  }
  function nudge() { beacon.classList.remove('nudge'); void beacon.offsetWidth; beacon.classList.add('nudge'); clearTimeout(nudge.t); nudge.t = setTimeout(() => beacon.classList.remove('nudge'), 1500); }
  const intendedBetter = id => { const doc = P.frameDoc, now = spots(doc), was = share(id); scrollTo(intended(true)); const is = share(id); scrollTo(now); return is > was + .05; };
  async function showWay() {   // a click somewhere else: bring the target into view when needed, then point it out
    const id = more() ? null : target(); if (!id) { if (!goBtn.hidden || note.classList.contains('in')) nudgeGo(); return; }
    if (share(id) < .9 && (!visible(id) || intendedBetter(id))) { const my = ++seq; if (!await show(my, true)) return; inked.t = 0; choose(); if (said() && !noteShown) showNote(my); keepNote(); place(); }
    nudge();
  }
  const nudgeGo = () => { const b = note.querySelector('.go') || goBtn; b.animate && b.animate([{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); };

  // ---- focus: a lasting outline of the area being explained ----
  // An explanation may name several elements: neighbours share one outline, separate ones get an outline each (anchor.js frames).
  const outlines = [focus];
  function areas(x) {   // the visible outlines of what a step explains, the one of its own element first
    const all = [];
    for (const id of x && x.on ? [x.on, ...(x.also || [])] : []) { const e = boxed(find(id)), v = e && DEMO_REACH.visibility(e); if (v && v.ratio > .06) all.push({ e, v: v.visible, r: v.rect, b: box({ left: v.visible.l, top: v.visible.t, right: v.visible.r, bottom: v.visible.b }) }); }
    const hull = l => ({ l: Math.min(...l.map(q => q.l)), t: Math.min(...l.map(q => q.t)), r: Math.max(...l.map(q => q.r)), b: Math.max(...l.map(q => q.b)) });
    return DEMO_ANCHOR.frames(all.map(a => a.b)).map(g => ({ e: all[g[0]].e, v: hull(g.map(i => all[i].v)), r: hull(g.map(i => all[i].r)), b: hull(g.map(i => all[i].b)) }));
  }
  function drawFocus() {
    const x = said(), list = moving || !noteShown ? [] : areas(x), W = stage.clientWidth, H = stage.clientHeight;
    while (outlines.length < list.length) { const d = document.createElement('div'); d.className = 'dx-focus'; focus.after(d); outlines.push(d); }
    outlines.forEach((o, i) => outline(o, list[i], W, H));
  }
  function outline(focus, a, W, H) {
    if (!a) return focus.classList.remove('in');
    const b = a.b, e = a.e, g = 3, l = Math.max(3, b.l - g), t = Math.max(3, b.t - g);
    Object.assign(focus.style, { left: l + 'px', top: t + 'px', width: Math.max(0, Math.min(W - 3, b.r + g) - l) + 'px', height: Math.max(0, Math.min(H - 3, b.b + g) - t) + 'px', borderRadius: Math.max(6, parseFloat(e.ownerDocument.defaultView.getComputedStyle(e).borderTopLeftRadius) * P.scale || 0) + g + 'px' });
    focus.classList.add('in');
  }

  // ---- narration: an annotation that points at what it explains (placement: anchor.js) ----
  // It stays until the user moves on, closes it or turns it off, and keeps its place beside its area while the page scrolls.
  let noteShown = false, at = { x: 0, y: 0 }, hold = null;   // hold: where the card and its area were when it was placed
  const noteArea = () => {   // the visible part of the explained area, and the area itself
    const v = point().on && seen(find(point().on)); if (!v) return {};
    if (point().also) { const a = areas(point())[0]; if (a) { v.visible = a.v; v.rect = a.r; v.ratio = Math.max(v.ratio, .07); } }   // an outline shared with its neighbours
    const W = stage.clientWidth, H = stage.clientHeight, q = box({ left: v.visible.l, top: v.visible.t, right: v.visible.r, bottom: v.visible.b }), T = { l: Math.max(0, q.l) - 3, t: Math.max(0, q.t) - 3, r: Math.min(W, q.r) + 3, b: Math.min(H, q.b) + 3 };
    const whole = (T.r - T.l) * (T.b - T.t) > W * H * .6;   // nearly the whole screen: there is no one place to point at
    return { whole, T: v.ratio > .06 && T.r - T.l > 10 && T.b - T.t > 10 ? T : null, raw: box({ left: v.rect.l, top: v.rect.t, right: v.rect.r, bottom: v.rect.b }) };
  };
  function setNote(x, y, side, tip) {
    at = { x: Math.round(x), y: Math.round(y) }; note.style.transform = 'translate(' + at.x + 'px,' + at.y + 'px)';
    if (side) { note.dataset.side = side; note.style.setProperty('--tip', Math.round(tip) + 'px'); } else delete note.dataset.side;
  }
  const taken = () => {   // places the card keeps free
    const pb = ctl.getBoundingClientRect(), out = [{ l: pb.left - 16, t: pb.top - 16, r: pb.right + 8, b: pb.bottom + 8 }], id = target(), e = id && visible(id) && boxed(find(id));
    if (point().also) for (const a of areas(point()).slice(1)) if ((a.b.r - a.b.l) * (a.b.b - a.b.t) < 90000) out.push(a.b);   // the other explained elements stay readable
    if (e) { const b = box(e.getBoundingClientRect()), m = mark(e), big = (b.r - b.l) * (b.b - b.t) > 40000 ? m : b; out.push({ l: big.l - 6, t: big.t - 6, r: big.r + 6, b: big.b + 6 }); if (beak) out.push(body(SIDES[beak](m), 8)); }
    return out;
  };
  function placeNote() {
    const { T, raw, whole } = noteArea(), r = ribbon.classList.contains('in') && ribbon.querySelector('.tx').getBoundingClientRect();
    const p = DEMO_ANCHOR.place({ w: note.offsetWidth, h: note.offsetHeight, view: { w: stage.clientWidth, h: stage.clientHeight }, target: T || null, blocks: taken(), ink: r ? ink().concat({ l: r.left, t: r.top, r: r.right, b: r.bottom, k: 3 }) : ink() });
    if (whole) p.side = p.tip = null;
    hold = { x: p.x, y: p.y, side: p.side, inside: p.inside, raw }; setNote(p.x, p.y, p.side, p.tip);
  }
  // scrolling: the card moves with its area, stops at the window's edge, and drops its pointer rather than point at something else
  function followNote() {
    if (!noteShown || moving || !hold || !hold.raw) return;
    const { T, raw } = noteArea(); if (!raw) return;
    const w = note.offsetWidth, h = note.offsetHeight, x = Math.max(10, Math.min(stage.clientWidth - w - 10, hold.x + raw.l - hold.raw.l)), y = Math.max(10, Math.min(stage.clientHeight - h - 10, hold.y + raw.t - hold.raw.t));
    const apart = T && ({ top: y + h - T.t, left: x + w - T.l, right: T.r - x, bottom: T.b - y })[hold.side], tip = T && hold.side && (hold.inside ? x > T.l && y > T.t && x + w < T.r && y + h < T.b : Math.abs(apart) < 60) ? DEMO_ANCHOR.tip(hold.side, Math.round(x), Math.round(y), w, h, T) : null;
    if (Math.round(x) !== at.x || Math.round(y) !== at.y || (tip == null) !== !note.dataset.side) setNote(x, y, tip != null ? hold.side : null, tip);
  }
  // once things are still: a new place only when the window or the view changed, the pointer was lost, or the next click is covered
  function keepNote(force) {
    if (!noteShown) return;
    const w = note.offsetWidth, h = note.offsetHeight, c = { l: at.x, t: at.y, r: at.x + w, b: at.y + h };
    if (!force && !taken().some(b => meet(b, c)) && (note.dataset.side || !noteArea().T || noteArea().whole)) return;
    note.classList.toggle('glide', !force); placeNote(); setTimeout(() => note.classList.remove('glide'), 420);
  }
  const noteHtml = x => {
    const l = stop().points.filter(q => q.words), k = l.indexOf(x), t = P.steps[x.i].title;
    return '<i class="tip"></i><div class="in">' + (t ? '<h2>' + esc(t) + '</h2>' : '<h2></h2>') + '<div class="say">' + P.narrationHtml(x.i) + '</div>' +
      (l.length > 1 || !atEnd() ? '<footer>' + (l.length > 1 ? '<span class="segs" aria-hidden="true">' + l.map((_, i) => '<i class="' + (i <= k ? 'on' : '') + '"></i>').join('') + '</span><span class="of">' + (k + 1) + ' of ' + l.length + '</span>' : '') + (atEnd() ? '' : '<button class="go" data-do="next" title="Next (right arrow)">Next' + I.next + '</button>') + '</footer>' : '') +
      '</div><button class="x" data-do="words" title="Hide narration (H)" aria-label="Hide narration">' + I.x + '</button>';
  };
  async function showNote(my) {
    const x = said(); if (!x) return hideNote();
    if (noteShown) {   // another point on the same screen: the card moves to it and its words change
      note.classList.add('swap'); await tick(RM ? 0 : 140); if (!live(my) || !noteShown) return note.classList.remove('swap');
      note.classList.add('glide'); note.innerHTML = noteHtml(x); placeNote(); void note.offsetWidth; note.classList.remove('swap'); setTimeout(() => note.classList.remove('glide'), 420);
    } else { note.classList.remove('glide', 'swap'); note.innerHTML = noteHtml(x); placeNote(); note.classList.add('in'); noteShown = true; }
    outlines.forEach(o => o.classList.remove('new')); drawFocus(); void focus.offsetWidth; outlines.forEach(o => o.classList.add('new'));
  }
  function hideNote() { noteShown = false; note.classList.remove('in'); outlines.forEach(o => o.classList.remove('in', 'new')); }

  // ---- opening, completion and chapter transitions ----
  // the illustrative-demonstration statement belongs to the template (D-P30): the same words in every demo, never written by the story
  const FINE = '<div class="fine"><p><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><path d="M8 7.2v4M8 4.9v.1" stroke-linecap="round"/></svg><span><b>Illustrative demonstration.</b> Scenarios, personas, data and configurations in this demonstration are illustrative examples prepared for this presentation. They do not represent any organization’s actual environment, systems, data or operations.</span></p></div>';
  function showPage() {
    const st = stop(), head = esc(P.steps[point().i].title || P.title), say = '<div class="say">' + P.narrationHtml(point().i) + '</div>'; page.className = st.kind;
    page.innerHTML = st.kind === 'open'
      ? logo() + '<div class="em">' + ring(68, 4, CH.map(() => 1)) + '<svg width="30" height="32" viewBox="0 0 32 34"><path d="M5.4 3.4c-.8-.4-1.6.3-1.4 1.2l5 21.6c.2 1 1.5 1.2 2.1.4l4.7-6.6c.3-.4.7-.6 1.2-.7l8-.8c1-.1 1.3-1.3.5-1.9z" fill="currentColor"/></svg></div><h1>' + head + '</h1><div class="sc">' + say + '</div><div class="row"><button class="bt main" data-do="next">Begin</button><button class="bt" data-do="chapters">Chapters</button></div>' + FINE
      : '<div class="hd"><div class="ok">' + ring(58, 4, CH.map(() => 1)) + I.ok + '</div><h1>' + head + '</h1></div><div class="sc">' + say + '<ul>' + CH.map((c, i) => '<li><button data-ch="' + i + '">' + I.ok + esc(c.t) + '</button></li>').join('') + '</ul></div><div class="row"><button class="bt main" data-do="restart">Start again</button>' + logo(true) + '</div>' + FINE;
    void page.offsetWidth; page.classList.add('in'); veil.classList.add('in');
  }
  function hidePage() { page.classList.remove('in'); veil.classList.remove('in'); }
  // A chapter change is a continuation: the line fills on from the last chapter and its name gives way to the next one.
  function announce(c, from) {
    const was = from == null ? '' : '<span class="was" aria-hidden="true">' + esc(CH[from].t) + '</span>';
    ribbon.innerHTML = '<div class="tx"><div class="roll' + (was ? ' two' : '') + '">' + was + '<h3>' + esc(CH[c].t) + '</h3></div>' + (CH[c].p ? '<p>' + esc(CH[c].p) + '</p>' : '') + '</div><div class="line">' + CH.map((_, i) => '<i class="' + (i < c ? 'done' : i === c ? 'now' : '') + '"></i>').join('') + '</div>';
    ribbon.className = ''; void ribbon.offsetWidth; ribbon.classList.add('in');
    clearTimeout(announce.t); announce.t = setTimeout(dismiss, 7000);
  }
  function dismiss() { clearTimeout(announce.t); if (ribbon.classList.contains('in')) ribbon.className = 'out'; }

  // ---- moving between screens ----
  async function go(to, o = {}) {   // o: at (explanation), back (restore where the user was), by (arrived with a click)
    if (!(to >= 0 && to < ST.length)) { if (assisting) { ghostOff(); place(); update(); } return; }
    stopScroll();
    const my = ++seq, from = stop(), st = ST[to], at = Math.min(o.at || 0, st.points.length - 1), i = st.points[at].i, fresh = !started || P.steps[P.index].node_key !== st.v;
    ghostOff(); typing = false; moving = true; s = to; n = at;
    typed = st.type && o.back ? st.type.text.length : 0;
    arriving = { st, to, o, carry: st.type && o.by && !o.back && P.frameDoc ? scrolls(P.frameDoc).map(e => ({ id: e.dataset.captureId, x: e.scrollLeft, y: e.scrollTop })).filter(p => p.id) : null };
    hideNote(); hidePage(); closeAll(); place(); update(); beacon.classList.remove('over', 'nudge');
    if (!st.kind && (!started || st.c !== from.c || from.kind === 'open')) announce(st.c, !started || from.kind === 'open' ? null : from.c); else dismiss();
    started = true;
    for (let k = 0; P.index !== i && k < 200 && live(my); k++) { await P.go(i); if (P.index !== i) await tick(50); }
    if (!live(my)) return;
    if (fresh) { z = 1; cache = {}; prepare(P.frameDoc); }
    arriving = null;
    for (const x of st.acts) { const e = find(x.id); if (e) e.style.cursor = 'pointer'; }
    if (fresh) await tick(RM ? 0 : 340);
    if (!live(my)) return;
    moving = false;
    await look(my, o.back);
    if (live(my) && st.type && o.by) autoType(my);
  }
  function prepare(doc) {
    if (!doc) return;
    if (!opened.has(doc)) opened.set(doc, spots(doc));
    for (const t of doc.querySelectorAll('textarea[value]')) if (!t.value) t.value = t.getAttribute('value');   // a recorded multi-line entry: browsers ignore the attribute
    if (!arriving) return;
    const { st, to, o } = arriving;
    if (st.type) { const f = find(st.type.id, doc); if (f) f.value = o.back ? st.type.text : ''; }
    for (const [id, y, x] of (o.back && views[to + '.' + n]) || []) { const e = find(id, doc); if (e) { e.scrollTop = y; e.scrollLeft = x; } }   // set before the screen appears
    if (st.type && arriving.carry && !typedFrom.has(doc)) typedFrom.set(doc, typingView(doc, st.type.id, arriving.carry));
  }
  // The screen of a typed entry was captured after the typing, often scrolled on to the next control. The typing starts in the
  // view the viewer had when they clicked the field (set before the screen appears), as long as the field is fully shown there;
  // once the text is written the demo moves on to the screen's own view (autoType). Otherwise the screen opens as captured.
  function typingView(doc, id, carry) {
    const was = spots(doc); scrollTo(carry, doc);
    const f = boxed(find(id, doc)), v = f && DEMO_REACH.visibility(f);
    if (v && v.ratio > .9) return spots(doc);
    scrollTo(was, doc); return null;
  }
  async function look(my, kept) {   // show the current explanation in its intended view
    if (P.index !== point().i) P.go(point().i);   // same screen: the player follows to this step
    if (said() || target()) await show(my, false, kept);
    if (!live(my)) return;
    await focusZoom(); if (!live(my)) return;
    inked.t = 0; choose(); if (stop().kind) showPage(); else await showNote(my);
    if (!live(my)) return;
    views[s + '.' + n] = scrolls(P.frameDoc).map(e => [e.dataset.captureId, e.scrollTop, e.scrollLeft]).filter(v => v[0]);
    const q = target() && visible(target()) && box(rectOf(find(target())));
    if (q && q.b > stage.clientHeight - 120 && ribbon.classList.contains('in')) { clearTimeout(announce.t); announce.t = setTimeout(dismiss, 2500); }   // the next click lies under it
    place(); update(); ahead();
  }
  // the next screen loads in the background, but only once the current one has arrived
  function ahead() { const nx = ST.slice(s + 1).find(x => x.v !== stop().v); if (loadStep && nx && !moving) loadStep(nx.points[0].i); }

  // ---- focus zoom (off by default): what is explained and the next click, together; never less ----
  function focusZoom() {
    const ids = [said() && said().on, ...((said() && said().also) || []), target()].filter(Boolean), vp = P.viewport;
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    for (const id of ids) { const v = seen(find(id)); if (v && v.ratio > .1) { l = Math.min(l, v.visible.l); t = Math.min(t, v.visible.t); r = Math.max(r, v.visible.r); b = Math.max(b, v.visible.b); } }
    const to = S.zoom === 'on' && r > l && !stop().kind ? Math.min(1.6, vp.width * .84 / (r - l), vp.height * .8 / (b - t)) : 1;
    if (to < 1.08) { if (z === 1) return Promise.resolve(); z = 1; return P.view(1, vp.width / 2, vp.height / 2, true); }
    z = to; cx = (l + r) / 2; cy = (t + b) / 2; return P.view(z, cx, cy, true);
  }

  // ---- prepared data entry: the user clicks the field, the demo types the recorded value ----
  async function autoType(my) {
    const t = stop().type, f = find(t.id); if (!f) return;
    typing = true; fast = false; place();
    f.addEventListener('beforeinput', e => e.preventDefault()); try { f.focus({ preventScroll: true }); } catch {}
    await pause(220, my);
    while (live(my) && typed < t.text.length) { typed++; f.value = t.text.slice(0, typed); await pause(85 + (typed * 47) % 70, my); }
    if (!live(my)) return;
    await pause(160, my); typing = false; fast = false;
    if (typedFrom.get(f.ownerDocument) && !await show(my, true)) return;   // typing started in the viewer's view: now on to the screen's own view
    inked.t = 0; choose(); place(); update();
  }

  // ---- click effect: the same for the user's click and the assisted one ----
  function clickFx(x, y) {
    const e = document.createElement('div');
    e.className = 'fx rings'; e.innerHTML = '<i></i><i></i>'; Object.assign(e.style, { left: x + 'px', top: y + 'px' });
    fxs.append(e); setTimeout(() => e.remove(), 900);
  }

  // ---- Next: the assisted way. An animated cursor carries out the recorded click, then disappears ----
  let gx = 0, gy = 0, startAt = null, mouse = null, last = null, mouseThen = null;   // last: where the previous interaction ended (parts of the stage)
  const setGhost = (x, y) => { gx = x; gy = y; ghost.style.transform = 'translate(' + x + 'px,' + y + 'px)'; };
  const frames = f => { for (const id of ['frame-a', 'frame-b']) try { f($(id).contentDocument.documentElement); } catch {} };
  const oneCursor = on => { ghost.classList.toggle('in', on); R.classList.toggle('assist', on); frames(d => d.classList.toggle('assist', on)); };
  function ghostOn() {
    // from where the last interaction ended; from the user's own mouse only when they have moved it since
    const W = stage.clientWidth, H = stage.clientHeight, own = mouse && (!last || !mouseThen || Math.hypot(mouse.x - mouseThen.x, mouse.y - mouseThen.y) > 12);
    let p = own ? mouse : last ? { x: last.x * W, y: last.y * H } : { x: W * .55, y: H * .7 };
    const t = aim(target()); if (t && Math.hypot(t.x - p.x, t.y - p.y) < 40) p = { x: t.x + (t.x < W * .7 ? 70 : -70), y: t.y + (t.y < H * .7 ? 50 : -50) };   // already there: a short approach
    setGhost(Math.max(20, Math.min(W - 30, p.x)), Math.max(20, Math.min(H - 40, p.y)));
    mouseThen = mouse && { ...mouse };
    startAt = { t: performance.now(), p: mouse && { ...mouse } }; ghost.classList.remove('at', 'press'); oneCursor(true);
  }
  const ended = (x, y) => { last = { x: x / stage.clientWidth, y: y / stage.clientHeight }; };
  function ghostOff() { assisting = false; startAt = null; fast = false; oneCursor(false); ghost.classList.remove('press'); }
  // the user's own mouse moves: it takes over at once, and the step they asked for completes without the animation
  function mouseAt(x, y) {
    mouse = { x, y };
    if (!assisting || fast || !startAt) return;
    if (!startAt.p || performance.now() - startAt.t < 250) { startAt.p = { x, y }; return; }
    if (Math.hypot(x - startAt.p.x, y - startAt.p.y) > 10) { fast = true; oneCursor(false); }
  }
  function aim(id) {   // the visible part of the control
    const v = seen(find(id)); if (!v) return null;
    const b = box(v.visible.r > v.visible.l && v.visible.b > v.visible.t ? { left: v.visible.l, top: v.visible.t, right: v.visible.r, bottom: v.visible.b } : rectOf(find(id)));
    return { x: b.l + Math.min((b.r - b.l) * .6, 120), y: b.t + (b.b - b.t) * .6 };
  }
  function glide(id, my) {
    return new Promise(done => {
      const t1 = aim(id); if (!t1) return done(false);
      const sx = gx, sy = gy, d = Math.hypot(t1.x - sx, t1.y - sy), dur = Math.min(950, 340 + d * .55), bow = Math.min(40, d * .08), nx = -(t1.y - sy) / (d || 1), ny = (t1.x - sx) / (d || 1), t0 = performance.now();
      (function f(now) {
        if (!live(my)) return done(false);
        const q = fast || RM ? 1 : Math.max(0, Math.min(1, (now - t0) / dur)), e = q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2, t = aim(id) || t1, arc = Math.sin(Math.PI * e) * bow;
        setGhost(sx + (t.x - sx) * e + nx * arc, sy + (t.y - sy) * e + ny * arc);
        ghost.classList.toggle('at', q > .9);
        if (q < 1) requestAnimationFrame(f); else done(true);
      })(t0);
    });
  }
  async function assist() {
    const my = ++seq, id = target(), entry = typingLeft(); assisting = true; fast = false; beacon.classList.remove('in'); edge.classList.remove('in'); update();
    await show(my, true);   // the intended view first: the cursor never aims at something off screen
    if (!live(my)) return;
    inked.t = 0; choose(); keepNote();
    ghostOn();
    if (await glide(id, my)) { await pause(90, my); if (!live(my)) return; ended(gx, gy); ghost.classList.add('press'); clickFx(gx, gy, id); await pause(230, my); }
    if (!live(my)) return;
    if (entry) { ghostOff(); return autoType(my); }
    follow(stop().acts[0]);
  }
  function cancel() { if (!assisting) return; seq++; ghostOff(); place(); update(); }
  // ---- click actions: where each leads ----
  const stopOf = i => ST.findIndex(x => x.points.some(q => q.i === i));
  const stepOf = a => (a && a.type === 'go-to-step' ? P.steps.findIndex(x => x.id === a.to) : -1);
  const leadsTo = a => (a.type === 'previous' ? s - 1 : stepOf(a) >= 0 ? stopOf(stepOf(a)) : s + 1);
  function goStep(i, o = {}) { const k = stopOf(i); return k < 0 ? Promise.resolve() : go(k, { ...o, at: ST[k].points.findIndex(q => q.i === i) }); }
  function follow(a) {
    if (a && a.type === 'previous') return go(s - 1, { at: S.words === 'on' ? 99 : 0, back: true });
    const i = stepOf(a);
    return i >= 0 ? goStep(i, { by: true, back: leadsTo(a) <= s }) : go(s + 1, { by: true });
  }
  const atEnd = () => s === ST.length - 1 && (S.words === 'off' || !stop().points.some((q, k) => k > n && q.words)) && !stop().acts.length;
  function next() {
    closeAll(); dismiss();
    if (moving) return;
    if (assisting || typing) { fast = true; return; }
    const on = S.words === 'on' ? stop().points.findIndex((q, k) => k > n && q.words) : -1;   // the next explanation on this screen
    if (on >= 0) { n = on; focus.classList.remove('in'); update(); return look(++seq); }
    if (typingLeft() || (stop().acts.length && leadsTo(stop().acts[0]) === s + 1)) return assist();   // Next carries out the click that leads on; any other click is the presenter's own
    go(s + 1);   // no recorded click here: a plain transition
  }
  function prev() {
    closeAll(); if (moving) return; cancel();
    const back = S.words === 'on' ? stop().points.findLastIndex((q, k) => k < n && q.words) : -1;
    if (back >= 0) { n = back; focus.classList.remove('in'); update(); return look(++seq); }
    if (s > 0) go(s - 1, { at: S.words === 'on' ? 99 : 0, back: true });
  }

  // ---- the product: only the recorded control leads on ----
  function hit(id, e, path) {
    const t = find(id); if (!t) return false;
    if (path.includes(t)) return true;
    const r = rectOf(t); return !!r && r.width < 60 && e.clientX >= r.left - 3 && e.clientX <= r.right + 3 && e.clientY >= r.top - 3 && e.clientY <= r.bottom + 3;
  }
  function act(x, y) {
    if (moving || !target()) return;
    const id = target(); cancel(); dismiss(); ended(x, y); mouseThen = mouse && { ...mouse }; clickFx(x, y, id);
    if (typingLeft()) return autoType(++seq);
    follow(stop().acts[0]);
  }
  P.host({
    crossfade: true, overlay() {}, layout: () => place(),
    preload(idx, load) { loadStep = load; if (!moving) ahead(); },
    prepare(doc) { try { for (const a of doc.getAnimations()) if (isFinite(a.effect.getComputedTiming().endTime)) a.finish(); } catch {} prepare(doc); },
    click(e, path) {
      if (dragged) { dragged = false; return; }
      if (moving) return;
      closeAll();
      const o = origin(), x = o.x + e.clientX * o.k, y = o.y + e.clientY * o.k;
      if (stop().type && (typing || typingLeft()) && stop().acts.length && hit(stop().acts[0].id, e, path)) { typed = stop().type.text.length; find(stop().type.id).value = stop().type.text; }   // pressed before the word was finished
      else if (typing) { fast = true; return; }
      if (hit(target(), e, path)) return act(x, y);
      const other = stop().acts.slice(1).find(a => hit(a.id, e, path));
      if (other) { seq++; dismiss(); ended(x, y); clickFx(x, y); return follow(other); }
      showWay();
    },
  });
  beacon.onclick = e => { const a = stage.getBoundingClientRect(); act(e.clientX - a.left, e.clientY - a.top); };
  edge.onclick = () => showWay();
  let settleT;
  P.onFrame(doc => {
    const css = doc.createElement('style'); css.textContent = '*{scroll-behavior:auto!important}html.assist,html.assist *{cursor:none!important}'; (doc.head || doc.documentElement).appendChild(css);
    let d = null;
    doc.addEventListener('pointerdown', e => { stopScroll(); cancel(); dragged = false; d = z > 1 && e.button === 0 ? { x: e.screenX, y: e.screenY, cx, cy } : null; }, true);
    doc.addEventListener('mousedown', e => { if (z > 1) e.preventDefault(); }, true);
    doc.addEventListener('pointermove', e => {
      const o = origin(); mouseAt(o.x + e.clientX * o.k, o.y + e.clientY * o.k);
      const t = find(target()); beacon.classList.toggle('over', !!t && e.composedPath().includes(t));
      if (d && e.buttons & 1) {   // zoomed: drag the product to look around
        const dx = e.screenX - d.x, dy = e.screenY - d.y;
        if (dragged || Math.hypot(dx, dy) > 6) { dragged = true; cx = d.cx - dx / P.scale; cy = d.cy - dy / P.scale; P.view(z, cx, cy); }
      }
    }, true);
    doc.addEventListener('wheel', () => { stopScroll(); cancel(); }, { capture: true, passive: true });
    doc.addEventListener('scroll', () => { if (!moving && doc === P.frameDoc) place(); clearTimeout(settleT); settleT = setTimeout(() => { if (!moving && !scrolling && doc === P.frameDoc) { inked.t = 0; choose(); keepNote(); place(); } }, 160); }, true);
  });
  let sleepy; function wake() { R.classList.remove('still'); clearTimeout(sleepy); sleepy = setTimeout(() => R.classList.add('still'), 3500); }
  document.addEventListener('pointermove', e => { const a = stage.getBoundingClientRect(); mouseAt(e.clientX - a.left, e.clientY - a.top); wake(); });
  document.addEventListener('demo:activity', wake);

  // ---- floating control and its menu ----
  function fractions() { return CH.map((c, k) => { const end = k + 1 < CH.length ? CH[k + 1].start : TOTAL; return stop().kind === 'open' ? 0 : Math.max(0, Math.min(1, (point().i - c.start + 1) / Math.max(1, end - c.start))); }); }
  function update() {
    const st = stop(), fr = fractions(), arcs = ctl.querySelectorAll('.ring .f'), u = 70 / CH.length * .8;
    fr.forEach((f, i) => { arcs[i].setAttribute('stroke-dasharray', u * f + ' 70'); });
    ctl.querySelector('.num').textContent = point().i + 1;
    book.hidden = moving || !guidesHere().length;
    goBtn.hidden = moving || st.acts.length > 0 || !!st.kind || !!said() || atEnd();   // no recorded click and no narration: a way on
    drawMenu(); dock();
  }
  const guidesHere = () => (stop().kind ? [] : GUIDES.filter(g => g.steps.includes(point().i)));
  function dock() {   // the panels stay beside the control, wherever it was dragged
    const r = ctl.getBoundingClientRect(), up = r.top > innerHeight / 2;
    for (const e of [menu, guides, goBtn]) Object.assign(e.style, { right: Math.max(8, Math.min(innerWidth - r.right, innerWidth - e.offsetWidth - 8)) + 'px', top: up ? 'auto' : r.bottom + 12 + 'px', bottom: up ? innerHeight - r.top + 12 + 'px' : 'auto', maxHeight: e === goBtn ? '' : (up ? r.top : innerHeight - r.bottom) - 22 + 'px' });
  }
  const seg = (o, vs) => '<div class="seg">' + Object.entries(vs).map(([v, t]) => '<button data-set="' + o + ':' + v + '" aria-pressed="' + (S[o] === v) + '">' + t + '</button>').join('') + '</div>';
  function drawMenu() {
    if (menu.hidden) return;
    const st = stop(), fr = fractions(), back = t => '<div class="top"><button class="ib" data-view="main" aria-label="Back">' + I.prev + '</button><div><h3>' + t + '</h3></div></div>';
    const sw = (o, i, t) => '<button class="li" role="switch" aria-checked="' + (S[o] === 'on') + '" data-do="' + o + '">' + i + '<span>' + t + '</span><i class="sw"></i></button>';
    if (view === 'chapters') menu.innerHTML = back('Chapters') + CH.map((c, i) => '<button class="li ch ' + (st.kind !== 'open' && i < st.c ? 'done' : i === st.c ? 'now' : '') + '" data-ch="' + i + '"><i class="dot"></i><span>' + esc(c.t) + (c.p ? '<small>' + esc(c.p) + '</small>' : '') + '</span></button>').join('');
    else if (view === 'guides') menu.innerHTML = back('Explore How') + '<div class="scroll">' + CH.map((c, i) => [c, GUIDES.filter(g => CH.findLastIndex(x => x.start <= g.steps[0]) === i)]).filter(x => x[1].length).map(([c, l]) => '<h4>' + esc(c.t) + '</h4>' + l.map(guideHtml).join('')).join('') + '</div>';
    else if (view === 'look') menu.innerHTML = back('Display') + '<div class="opt"><span>Appearance</span>' + seg('mode', { light: 'Light', dark: 'Dark' }) + '</div><div class="opt"><span>Accent color</span><div class="sws">' + Object.entries(ACCENT).map(([v, [t, c]]) => '<button style="--c:' + c + '" data-set="accent:' + v + '" aria-pressed="' + (S.accent === v) + '" title="' + t + '" aria-label="' + t + '"></button>').join('') + '</div></div><div class="opt"><span>Screen</span>' + seg('fit', { fill: 'Fill', rec: 'As recorded' }) + '</div>';
    else menu.innerHTML = '<div class="top"><div><h3>' + esc(st.kind === 'open' ? 'Introduction' : CH[st.c].t) + '</h3><span>Step ' + (point().i + 1) + ' of ' + TOTAL + '</span></div><button class="ib" data-do="prev" title="Previous (left arrow)" aria-label="Previous"' + (s === 0 && n === 0 ? ' disabled' : '') + '>' + I.prev + '</button><button class="ib" data-do="next" title="Next (right arrow)" aria-label="Next"' + (atEnd() ? ' disabled' : '') + '>' + I.next + '</button></div><div class="seg7">' + fr.map(f => '<i style="--f:' + f + '"></i>').join('') + '</div>' +
      '<button class="li" data-view="chapters">' + I.list + '<span>Chapters</span>' + I.next + '</button>' + '<button class="li" data-view="guides"' + (GUIDES.length ? '' : ' disabled') + '>' + I.book + '<span>Explore How</span><em>' + GUIDES.length + '</em>' + (GUIDES.length ? I.next : '') + '</button>' + '<hr>' +
      sw('words', I.words, 'Narration') + sw('zoom', I.zoom, 'Focus zoom') + '<button class="li" data-view="look">' + I.look + '<span>Display</span>' + I.next + '</button><hr><button class="li" data-do="full">' + I.full + '<span>' + (document.fullscreenElement ? 'Exit full screen' : 'Full screen') + '</span></button><button class="li" data-do="restart">' + I.again + '<span>Start again</span></button>';
  }
  const guideHtml = g => '<button class="li" data-guide="' + esc(g.id) + '">' + I.book + '<span>' + esc(g.title) + '</span>' + I.next + '</button>';
  function closeAll() { menu.hidden = guides.hidden = true; R.classList.remove('open'); }
  function openMenu(v) { const was = !menu.hidden; closeAll(); if (was && !v) return; view = v || 'main'; menu.hidden = false; R.classList.add('open'); drawMenu(); dock(); }

  const DO = {
    next, prev, menu: () => openMenu(), chapters: () => openMenu('chapters'), restart: () => go(0),
    words() { set('words', S.words === 'on' ? 'off' : 'on'); if (!moving) { showNote(seq); place(); } update(); },
    zoom() { set('zoom', S.zoom === 'on' ? 'off' : 'on'); if (!moving) focusZoom().then(() => { inked.t = 0; choose(); keepNote(true); place(); }); update(); },
    full() { if (document.fullscreenElement) document.exitFullscreen(); else R.requestFullscreen().catch(() => {}); },
    allGuides: () => openMenu('guides'),
    guides() {
      const l = guidesHere(), was = !guides.hidden; closeAll(); if (!l.length || was) return;
      guides.innerHTML = '<h3>Explore How</h3><div class="scroll">' + l.map(guideHtml).join('') + '</div><hr><button class="li" data-do="allGuides"><span>All interactive guides</span><em>' + GUIDES.length + '</em>' + I.next + '</button>';
      guides.hidden = false; R.classList.add('open'); dock();
    },
    closeGuide,
  };
  // ---- interactive guides: each is a whole, independent page kept inside this file and opened over the demo, which stays exactly as it is ----
  const pages = {};
  let guideView = null;
  function guidePage(n) {   // unpacked once, ahead of time; the browser keeps it outside the page's memory
    return pages[n] || (pages[n] = (async () => {
      const el = $('dx-guide-file-' + n), raw = el.textContent; el.textContent = '';
      const bytes = await fetch('data:application/octet-stream;base64,' + raw).then(r => r.blob()).catch(() => new Blob([Uint8Array.from(atob(raw), c => c.charCodeAt(0))]));
      return URL.createObjectURL(new Blob([await new Response(bytes.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()], { type: 'text/html' }));
    })());
  }
  const behind = () => [...document.body.children].filter(e => e !== ui).concat([...ui.children].filter(e => e !== guideView));
  async function openGuide(id) {
    const g = GUIDES.find(x => x.id === id); closeAll(); if (!g || guideView || moving || typing) return;
    cancel();
    const v = guideView = document.createElement('div'); v.id = 'dx-guide'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', g.title);
    v.innerHTML = '<div class="bar"><button data-do="closeGuide">' + I.prev + '<span>Back to demo</span></button><b>' + esc(g.title) + '</b></div><div class="pg"><p>Opening the guide\u2026</p></div>';
    ui.append(v); for (const e of behind()) e.inert = true;   // nothing behind the guide takes keys or clicks
    v.tabIndex = -1; v.focus({ preventScroll: true });   // not on the button: a key pressed while the guide loads must not close it
    let url; try { url = await guidePage(g.file); } catch { v.querySelector('p').textContent = 'This browser cannot open the guide.'; return; }
    if (guideView !== v) return;
    const f = document.createElement('iframe'); f.title = g.title; f.allow = 'fullscreen';
    f.onload = () => { if (guideView === v && document.activeElement !== v.querySelector('button')) f.contentWindow.focus(); };
    f.src = url + (g.open ? '#' + g.open : ''); v.querySelector('.pg').append(f);
  }
  function closeGuide() {
    if (!guideView) return;
    const v = guideView; guideView = null; v.remove();
    for (const e of behind()) e.inert = false;
    window.focus();
  }
  if (GUIDES.length) document.addEventListener('demo:ready', () => setTimeout(() => { const run = () => guidePage(0).catch(() => {}); window.requestIdleCallback ? requestIdleCallback(run, { timeout: 4000 }) : run(); }, 1500), { once: true });
  document.addEventListener('click', e => {
    if (moved) { moved = false; return; }
    const t = e.target.closest('[data-do],[data-ch],[data-set],[data-view],[data-guide]');
    if (!t) { if (!e.target.closest('.dx-panel')) closeAll(); return; }
    if (e.detail) t.blur();
    if (t.dataset.ch != null) goStep(Math.max(CH[+t.dataset.ch].start, ST[0].kind === 'open' ? 1 : 0));
    else if (t.dataset.guide) openGuide(t.dataset.guide);
    else if (t.dataset.view) { view = t.dataset.view; drawMenu(); dock(); }
    else if (t.dataset.set) { const [o, v] = t.dataset.set.split(':'); set(o, v); if (o === 'fit') dispatchEvent(new Event('resize')); drawMenu(); dock(); }
    else DO[t.dataset.do]();
  });
  document.addEventListener('fullscreenchange', drawMenu);

  // a press that starts on the guidance layer stays there: the captured page below neither selects nor drags
  for (const e of [layer, ui]) e.addEventListener('pointerdown', () => {
    const wrap = $('demo-wrap'), done = () => { wrap.style.pointerEvents = ''; for (const n of ['pointerup', 'pointercancel', 'blur']) removeEventListener(n, done); };
    wrap.style.pointerEvents = 'none'; for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, done);
  });
  // the control can be dragged out of the way
  function draggable(e, move) {
    e.addEventListener('pointerdown', ev => {
      if (ev.button) return;
      const r = e.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY, wrap = $('demo-wrap'); let on = false;
      const mv = m => {
        if (!on && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
        on = true; e.classList.add('drag');
        move(Math.max(6, Math.min(innerWidth - r.width - 6, r.left + m.clientX - x0)), Math.max(6, Math.min(innerHeight - r.height - 6, r.top + m.clientY - y0)), r);
      };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); wrap.style.pointerEvents = ''; e.classList.remove('drag'); if (on) { moved = true; setTimeout(() => { moved = false; }, 60); } };
      wrap.style.pointerEvents = 'none'; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
  draggable(ctl, (x, y, r) => { Object.assign(ctl.style, { right: innerWidth - x - r.width + 'px', bottom: innerHeight - y - r.height + 'px' }); dock(); });

  P.scope.key(e => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key, b = e.target.ownerDocument === document && e.target.closest('button');
    if (b && (key === ' ' || key === 'Enter')) { b.click(); return true; }
    if (guideView) { if (e.key === 'Escape') closeGuide(); return e.key !== 'Tab'; }   // a guide is open: the demo does not move
    const m = { ArrowRight: next, PageDown: next, ' ': next, ArrowLeft: prev, PageUp: prev, Home: DO.restart, h: DO.words, z: DO.zoom, c: () => openMenu(), f: DO.full, g: DO.guides, Escape: () => { closeAll(); cancel(); } }[key];
    if (!m) return false;
    m(); return true;
  });
  // settle signal for checks (factory/runtime/check.js): counts everything that is still on its way
  const tracked = f => async (...a) => { jobs++; try { return await f(...a); } finally { jobs--; } };
  go = tracked(go); look = tracked(look); assist = tracked(assist); autoType = tracked(autoType); showWay = tracked(showWay);

  update(); wake();
  // deep link (addressing contract): #step=<step id>; else where the player starts
  document.addEventListener('demo:ready', () => { const i = P.link.step ? P.steps.findIndex(x => x.id === P.link.step) : -1; shape(); P.relayout(); goStep(i >= 0 ? i : P.index); }, { once: true });
  return { stops: ST, next, prev, goStep, visible, get target() { return target(); }, get said() { return said(); }, get stop() { return s; }, get point() { return n; }, get step() { return point().i; }, get settled() { return started && !jobs && !moving && !assisting && !typing && !scrolling && !P.busy; } };
};
