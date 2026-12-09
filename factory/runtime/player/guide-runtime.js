// Guide runtime (Guide Templates only; demos never load it). Runs inside the shared player through DemoPlayer.host():
// learner steps over the faithful flow (transitions are not part of GUIDE.steps, so they are skipped), live targets
// clipped to what is visible, the smart cursor, prepared screen changes (crossfade), smooth same-screen scrolling,
// optional focus zoom and click-to-advance. The template renders the panel, tabs and appearance through ui.chrome()
// and sizes the stage through ui.layout(). Behaviour follows the approved Coach design (decisions D-G1, D-G2).
window.GuideRuntime = function (P, G, ui) {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = document.getElementById('stage'), scaler = document.getElementById('scaler');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const L = G.steps;
  // page types (data-driven): full-page moments that are not learner steps. before: the page precedes its chapter's
  // steps. A new page type is one entry here plus its template rendering; nothing else tests kinds.
  const PAGES = { intro: { before: true }, task: { before: true }, done: { before: false } };
  const isPage = s => !!s && Object.hasOwn(PAGES, s.kind);
  // one number per learner step; the actions of a group share their group's number
  const num = []; let n = 0;
  L.forEach((s, k) => { num[k] = isPage(s) ? 0 : s.group != null && k > 0 && L[k - 1].group === s.group ? num[k - 1] : ++n; });
  const S = { k: 0, zoom: false };
  const step = () => L[S.k];
  const cur = step;
  const chapterOf = k => P.chapterIndexOf(L[k].i);
  const group = k => { const g = L[k].group; if (g == null) return null; const ks = L.map((s, j) => s.group === g ? j : -1).filter(j => j >= 0); return { title: G.groups[g].title, ks, sub: ks.indexOf(k) }; };

  // ---- layers over the captured screen (inside the player's stage) ----
  const ov = el('div'); ov.id = 'gx';
  const veil = el('div'); veil.id = 'gveil';
  stage.append(veil, ov);

  // ---- captured screens: no product cursor or navigation; the click target shows a pointer ----
  P.onFrame(doc => {
    const st = doc.createElement('style');
    st.textContent = '*{cursor:default!important;scroll-behavior:auto!important}.gx-click,.gx-click *{cursor:pointer!important}';
    (doc.head || doc.documentElement).appendChild(st);
    for (const t of ['mousedown', 'dblclick']) doc.addEventListener(t, e => { e.preventDefault(); e.stopPropagation(); }, true);
  });
  const docOf = () => P.frameDoc;
  const idCache = new WeakMap();
  function find(doc, id) {
    if (!doc || !id) return null;
    let m = idCache.get(doc); if (!m) idCache.set(doc, m = new Map());
    if (m.has(id)) return m.get(id);
    const deep = r => { const e = r.querySelector('[data-capture-id="' + id + '"]'); if (e) return e; for (const x of r.querySelectorAll('*')) if (x.shadowRoot) { const y = deep(x.shadowRoot); if (y) return y; } return null; };
    const e = deep(doc); m.set(id, e); return e;
  }

  // ---- scrolling: the shared reach model (factory/capture/reach.js, GUIDE_REACH) finds every container that clips
  // the step's region and its click target, nested panels included, innermost first. Same screen: eased, about half a
  // second; a new screen of another page is scrolled before it appears, one of the same page continues from the previous
  // screen's positions (eased). The click target wins when both cannot be in view. ----
  const KIT = typeof GUIDE_REACH === 'object' ? GUIDE_REACH : null;
  // the element to reveal: a layout-only wrapper (no box of its own) is represented by its first child with a box
  function boxed(e) {
    if (!e) return null; const r = e.getBoundingClientRect(); if (r.width || r.height) return e;
    for (const c of e.children) { const x = boxed(c); if (x) return x; }
    return null;
  }
  function revealPlan(doc, els) {
    if (!KIT) return [];
    const touched = new Map();
    // the region (the target with its context) goes to a comfortable, centred position; the click target is then
    // only made visible if it is not (the least distance, so the region stays where it was put)
    els.forEach((e, k) => { const b = boxed(e); if (b) KIT.reveal(b, touched, 12, { comfort: k === 0 }); });
    const plan = [];
    for (const [c, p] of touched) if (c.scrollTop !== p.y || c.scrollLeft !== p.x) plan.push({ c, fx: p.x, fy: p.y, tx: c.scrollLeft, ty: c.scrollTop });
    plan.forEach(p => { p.c.scrollLeft = p.fx; p.c.scrollTop = p.fy; });   // runScroll moves them (animated or at once)
    return plan;
  }
  function runScroll(plan, animate) {
    if (!plan.length) return Promise.resolve();
    const set = (p, e) => { p.c.scrollLeft = p.fx + (p.tx - p.fx) * e; p.c.scrollTop = p.fy + (p.ty - p.fy) * e; };
    if (!animate || RM) { plan.forEach(p => set(p, 1)); return Promise.resolve(); }
    const d = Math.max(...plan.map(p => Math.hypot(p.tx - p.fx, p.ty - p.fy))), dur = Math.min(720, 360 + d * 0.45), t0 = performance.now();
    return new Promise(res => { const f = now => { const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      plan.forEach(p => set(p, e)); place(); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  }
  // what the step must show: its region, then its click target (last, so it wins)
  const revealEls = (doc, c) => [...new Set([c.focus && c.focus[0], c.click].filter(Boolean))].map(id => find(doc, id)).filter(Boolean);
  // A new screen continues the previous one: it shows its recorded state at once (the product's own entrance animations,
  // e.g. a dialog and its dimmer fading in, would otherwise replay on every screen change of a wizard), and a container
  // that is also on the previous screen (same capture id, tag and class) keeps the scroll position the learner saw there
  // (captures start at 0), so a list does not jump back between consecutive screens of one page.
  function still(doc) { try { for (const a of doc.getAnimations()) if (a instanceof doc.defaultView.CSSAnimation && isFinite(a.effect.getComputedTiming().endTime)) a.finish(); } catch {} }
  // the same panel on screen doc: same capture id, else (a recapture renumbers ids) the same tag and class at the same
  // place. The page itself is never carried over: another page may share its ids.
  const like = (a, b) => a.tagName === b.tagName && a.getAttribute('class') === b.getAttribute('class');
  function twin(doc, e) {
    if (!doc || !e || /^(HTML|BODY)$/.test(e.tagName) || !e.getAttribute('class')) return null;
    const t = e.dataset && e.dataset.captureId && find(doc, e.dataset.captureId); if (t && like(t, e)) return t;
    const r = e.getBoundingClientRect(), near = x => { const q = x.getBoundingClientRect(); return Math.abs(q.left - r.left) + Math.abs(q.top - r.top) + Math.abs(q.width - r.width) + Math.abs(q.height - r.height) < 8; };
    try { return [...doc.querySelectorAll(e.tagName + [...e.classList].map(c => '.' + CSS.escape(c)).join(''))].find(x => like(x, e) && near(x)) || null; } catch { return null; }
  }
  function carry(from, to) {
    let n = 0; if (!from || !to || from === to) return 0;
    const walk = r => { for (const e of r.querySelectorAll('*')) {
      if (e.scrollTop || e.scrollLeft) { const t = twin(to, e); if (t) { t.scrollTop = e.scrollTop; t.scrollLeft = e.scrollLeft; n++; } }
      if (e.shadowRoot) walk(e.shadowRoot); } };
    try { walk(from); } catch {}
    return n;
  }
  // visible part of an element (capture px), or null when it is scrolled away, clipped or covered
  function seen(e) {
    const b = boxed(e); if (!b) return null;
    if (!KIT) { const r = b.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }
    const v = KIT.visibility(b); return v.ratio > 0.02 ? v.visible : null;
  }

  // ---- geometry: capture px (live, visible part only) → stage px through the player's current scale and zoom ----
  const box = () => ({ w: stage.clientWidth, h: stage.clientHeight });
  function view() { const st = stage.getBoundingClientRect(), sc = scaler.getBoundingClientRect(); return { s: P.scale, ox: sc.left - st.left, oy: sc.top - st.top }; }
  function rawRect(ids) {
    const doc = docOf(); if (!doc || !ids || !ids.length) return null;
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    for (const id of ids) { const e0 = find(doc, id); if (!e0) continue; let e = e0, q = e.getBoundingClientRect();
      if (!q.width && !q.height) { const kids = [...e0.children].map(boxed).filter(Boolean); if (!kids.length) continue;
        const rs = kids.map(k => k.getBoundingClientRect()); e = kids[0];
        q = { left: Math.min(...rs.map(x => x.left)), top: Math.min(...rs.map(x => x.top)), right: Math.max(...rs.map(x => x.right)), bottom: Math.max(...rs.map(x => x.bottom)) }; }
      // clipped by scrolling or clipping containers (a table row wider than its list)
      let ql = q.left, qt = q.top, qr = q.right, qb = q.bottom;
      for (let a = e.parentElement || e.getRootNode().host; a && a !== doc.documentElement; a = a.parentElement || (a.getRootNode && a.getRootNode().host)) {
        const cs = doc.defaultView.getComputedStyle(a);
        if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const c = a.getBoundingClientRect();
          if (cs.overflowX !== 'visible') { ql = Math.max(ql, c.left); qr = Math.min(qr, c.right); }
          if (cs.overflowY !== 'visible') { qt = Math.max(qt, c.top); qb = Math.min(qb, c.bottom); } }
      }
      if (qr <= ql || qb <= qt) continue;
      l = Math.min(l, ql); t = Math.min(t, qt); r = Math.max(r, qr); b = Math.max(b, qb); }
    if (l > r) return null;
    return { x: l, y: t, w: r - l, h: b - t };
  }

  // ---- focus zoom (optional): a moderate zoom around the target, centred slightly left so field labels stay ----
  let vc = { z: 1, cx: 0, cy: 0 };
  function zoomTo() {
    const vp = P.viewport || { width: 1920, height: 945 }, f = rawRect(cur().focus);
    let g = { z: 1, cx: vc.cx || vp.width / 2, cy: vc.cy || vp.height / 2 };
    if (S.zoom && f && !isPage(cur())) g = { z: Math.max(1.12, Math.min(1.6, vp.width / (f.w + 460), vp.height / (f.h + 320))), cx: f.x + f.w / 2 - Math.min(140, f.x * 0.25), cy: f.y + f.h / 2 };
    const same = Math.abs(g.z - vc.z) < .01 && Math.hypot(g.cx - vc.cx, g.cy - vc.cy) < 2;
    vc = g;
    return same ? Promise.resolve() : P.view(g.z, g.cx, g.cy, !RM);
  }

  // ---- cursor: like an instructor's hand. It never disappears between steps: it stays where it was while the next
  // screen loads, waits until the new target is resolved and visible, then glides there on a slight arc with a short
  // fading trail; it presses once on arrival and, while waiting for the learner, pulses gently ----
  const ARROW = '<svg viewBox="0 0 30 30" width="30" height="30"><path d="M4.5 3.5 26 14.2 15.6 16.4 11 26.5z" fill="var(--accent)" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>';
  const CUR = { x: null, y: null, raf: 0, moving: false, hold: false, timer: 0 };
  let cursorEl = null;
  // Where the cursor rests: on the step's own anchor (the clicked element, else the story's anchor), right after the
  // anchor's first line of visible text so it never covers the words, past a following small icon; past the typed
  // value in a field; on the arrow area of an empty list box; at the lower-right corner of an icon. Capture px.
  function anchorPoint(id) {
    const doc = docOf(), e = id && find(doc, id); if (!e) return null;
    const r = e.getBoundingClientRect(); if (!r.width && !r.height) return null;
    const win = doc.defaultView;
    if (/^(INPUT|TEXTAREA)$/.test(e.tagName)) {
      const cs = win.getComputedStyle(e), cv = anchorPoint.cv || (anchorPoint.cv = document.createElement('canvas').getContext('2d'));
      cv.font = cs.font; const w = e.value ? Math.min(cv.measureText(e.value).width, r.width - 30) : 0;
      return { x: r.left + parseFloat(cs.paddingLeft || 0) + w + 8, y: r.top + r.height * 0.55 };
    }
    const lines = [], tw = doc.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      if (!t.textContent.trim()) continue;
      const pe = t.parentElement, pb = pe && pe.getBoundingClientRect(), pcs = pe && win.getComputedStyle(pe);
      if (!pb || pb.width < 4 || pb.height < 4 || pcs.visibility === 'hidden' || +pcs.opacity === 0 || /rect\(0/.test(pcs.clip) || pcs.clipPath === 'inset(50%)') continue;
      const rg = doc.createRange(); rg.selectNodeContents(t);
      for (const x of rg.getClientRects()) if (x.width > 2 && x.height > 2 && x.top >= r.top - 2 && x.bottom <= r.bottom + 2 && x.left >= r.left - 2 && x.right <= r.right + 2) lines.push({ x, n: t });
    }
    if (lines.length) {
      const top = Math.min(...lines.map(l => l.x.top)), first = lines.filter(l => l.x.top < top + 6), q = first.reduce((a, b) => (b.x.right > a.x.right ? b : a)).x;
      let x = Math.min(q.right + 7, r.right + 7);
      const more = lines.some(l => l.x.top > q.bottom - 2);
      const y = more ? q.top + 3 : q.top + q.height * 0.55;
      for (let k = 0, dx = 0; k < 12 && dx <= 26; k++, dx += 4) {
        const h = doc.elementFromPoint(x + dx, q.top + q.height / 2); if (!h || h === e) continue;
        const b = h.getBoundingClientRect();
        if (b.width <= 40 && b.height <= 40 && b.left >= q.right - 2 && !first.some(l => h.contains(l.n))) { x = b.right + 6; dx = -4; }
      }
      return { x, y };
    }
    return r.width > 80 ? { x: r.right - 24, y: r.top + r.height * 0.6 } : { x: r.right - 5, y: r.bottom - 5 };
  }
  function cursorTarget() {
    const c = cur(), doc = docOf(), f0 = c.focus && c.focus[0];
    let id = c.click || c.anchor || f0, e = id && find(doc, id), vis = e && seen(e);
    if (!vis && f0 && id !== f0) { id = f0; e = find(doc, id); vis = e && seen(e); }   // anchor id missing or hidden: fall back to the step's region
    if (!vis) return null;                                              // scrolled away, clipped or covered: no position
    const p = anchorPoint(id); if (!p) return null;
    const q = { x: Math.max(vis.l + 2, Math.min(vis.r - 2, p.x)), y: Math.max(vis.t + 2, Math.min(vis.b - 2, p.y)) };   // on the visible part
    const v = view(), b = box(), x = v.ox + q.x * v.s, y = v.oy + q.y * v.s;
    if (x < 0 || y < 0 || x > b.w || y > b.h) return null;              // outside the stage (zoomed away): no position
    return { x, y };
  }
  function setCursor(x, y) { CUR.x = x; CUR.y = y; if (cursorEl) cursorEl.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
  function holdCursor() { cancelAnimationFrame(CUR.raf); clearTimeout(CUR.timer); CUR.moving = false; CUR.seek = false; CUR.hold = true; if (cursorEl) cursorEl.classList.remove('press', 'wait'); }
  function moveCursor(click, tries = 0) {
    const me = cursorEl; if (!me) return;
    cancelAnimationFrame(CUR.raf); clearTimeout(CUR.timer); me.classList.remove('press', 'wait', 'arrived');
    const t1 = cursorTarget();
    if (!t1) { CUR.seek = tries < 40; if (CUR.seek) CUR.raf = requestAnimationFrame(() => moveCursor(click, tries + 1)); else { me.classList.add('away'); CUR.hold = false; } return; }
    CUR.seek = false;   // wait for the target; never point at the wrong place
    me.classList.remove('away'); CUR.hold = false;
    if (CUR.x == null) { const b = box(); setCursor(b.w * 0.5, b.h * 0.92); }
    const sx = CUR.x, sy = CUR.y, d = Math.hypot(t1.x - sx, t1.y - sy);
    if (RM || d < 3) { setCursor(t1.x, t1.y); return arrive(click); }
    const dur = Math.min(1000, 420 + d * 0.5), t0 = performance.now(), bow = Math.min(48, d * 0.1), nx = -(t1.y - sy) / d, ny = (t1.x - sx) / d;
    let lx = sx, ly = sy; CUR.moving = true;
    const frame = now => {
      if (me !== cursorEl) return;
      const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const t = cursorTarget() || t1, arc = Math.sin(Math.PI * e) * bow;
      const x = sx + (t.x - sx) * e + nx * arc, y = sy + (t.y - sy) * e + ny * arc;
      setCursor(x, y);
      if (Math.hypot(x - lx, y - ly) > 7 && k < .92) { ghost(x, y, 1 - k); lx = x; ly = y; }
      if (k < 1) CUR.raf = requestAnimationFrame(frame); else { CUR.moving = false; arrive(click); }
    };
    CUR.raf = requestAnimationFrame(frame);
  }
  function ghost(x, y, strength) {
    const g = el('div', 'g-ghost'); g.style.transform = 'translate(' + x + 'px,' + y + 'px)'; g.style.setProperty('--o', (0.18 + 0.22 * strength).toFixed(2));
    ov.insertBefore(g, cursorEl); setTimeout(() => g.remove(), 560);
  }
  function arrive(click) {
    const me = cursorEl; if (!me) return;
    me.classList.add('arrived');
    idle(click ? 900 : 250);
    if (!click) return;
    CUR.timer = setTimeout(() => { if (me !== cursorEl || CUR.moving) return; me.classList.remove('press'); void me.offsetWidth; me.classList.add('press');
      CUR.timer = setTimeout(() => { me.classList.remove('press'); if (!RM) me.classList.add('wait'); }, 650); }, 140);
  }
  function guidance() {
    const c = cur();
    // intro and completion: the cursor rests out of the way (the panel shows what was achieved)
    if (isPage(c)) { if (cursorEl) { holdCursor(); cursorEl.classList.add('away'); } idle(250); return; }
    if (!cursorEl) { cursorEl = el('div', 'g g-keep g-cursor c-arrow', '<i class="pl"></i><i class="rp"></i><i class="rp rp2"></i><div class="cv">' + ARROW + '</div>'); ov.appendChild(cursorEl); if (CUR.x != null) setCursor(CUR.x, CUR.y); }
    cursorEl.classList.remove('away');
    CUR.hold = true;
    place();
    moveCursor(!!c.click && c.kind !== 'review');
  }
  function place() {
    if (cursorEl && !CUR.hold && !CUR.moving && !isPage(cur())) { const t = cursorTarget(); if (t) { setCursor(t.x, t.y); cursorEl.classList.remove('away'); } else cursorEl.classList.add('away'); }   // follows scrolling, zoom and resizing at rest
  }
  function nudge() { if (cursorEl && !CUR.moving && !isPage(cur())) { setCursor(CUR.x + 70, CUR.y + 50); moveCursor(!!cur().click); } }

  // ---- preloading: the next learner screen (transitions skipped) loads only once the cursor has settled, so the
  // page parse never interrupts a glide or a crossfade ----
  let ahead = null, aheadT = 0;
  function idle(ms) { clearTimeout(aheadT); aheadT = setTimeout(() => { const f = ahead; ahead = null; if (f) f(); }, RM ? 0 : ms); }
  function queuePreload(load) { const nx = L[S.k + 1]; ahead = nx ? () => load(nx.i) : null; }

  // ---- navigation over learner steps (the player shows the step's own recorded state) ----
  let seq = 0, rendered = 0, shownNode = null, shownDoc = null, pending = null;
  async function render() {
    const my = ++seq, c = cur();
    clearTimeout(aheadT); ahead = null;   // a pending preload would otherwise run during this step's glide
    holdCursor(); pending = null;
    ui.chrome();
    for (let tries = 0; P.index !== c.i || tries === 0; tries++) {   // the player may still be loading the previous screen
      if (tries) await sleep(60);
      if (my !== seq || tries > 100) return;
      await P.go(c.i);
    }
    if (my !== seq) return;
    const node = P.steps[c.i].node_key, changed = node !== shownNode; shownNode = node;
    const doc = docOf(); if (!doc) return;
    const cont = pending && pending.doc === doc ? pending.plan : null; pending = null;
    if (changed) still(doc);   // the first screen (no crossfade)
    shownDoc = doc;
    doc.querySelectorAll('.gx-click').forEach(e => e.classList.remove('gx-click'));
    const ce = c.click && find(doc, c.click); if (ce) ce.classList.add('gx-click');
    ui.layout();
    if (!changed) { await runScroll(revealPlan(doc, revealEls(doc, c)), true); if (my !== seq) return; }
    else {
      await sleep(RM ? 0 : 180);   // let the new screen settle in before the cursor moves
      if (cont && my === seq) await runScroll(cont, true);   // same page: the remaining scroll is eased from where the learner was
    }
    if (my !== seq) return;
    // verify after scrolling: the click target (else the region) must be visible before the cursor goes there
    const must = (c.click && find(doc, c.click)) || (c.focus && c.focus[0] && find(doc, c.focus[0]));
    if (must && !seen(must)) { runScroll(revealPlan(doc, [must]), false); await sleep(30); if (my !== seq) return; }
    await zoomTo(); if (my !== seq) return;
    guidance();
    rendered = my;
  }
  const go = k => { S.k = Math.max(0, Math.min(L.length - 1, k)); return render(); };
  const next = () => { if (S.k < L.length - 1) go(S.k + 1); };
  const prev = () => { if (S.k > 0) go(S.k - 1); };

  P.host({
    crossfade: true, ownView: true,
    overlay() {},                                  // the player's tooltips and beacons are not used in guides
    layout: () => place(),
    preload(idx, load) { queuePreload(load); },
    // a new screen: another page is scrolled before it appears; the same page continues from the previous positions
    prepare(doc) { still(doc); const kept = carry(shownDoc, doc), plan = revealPlan(doc, revealEls(doc, cur()));
      if (shownDoc !== doc && (kept || plan.some(p => twin(shownDoc, p.c)))) pending = { doc, plan }; else runScroll(plan, false); },
    click(e, path) { const c = cur(); if (!c.click) return nudge(); const t = find(docOf(), c.click); if (t && path.includes(t)) next(); else nudge(); },
  });
  P.scope.key(e => {
    const k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || (k === 'Enter' && !(e.target && e.target.tagName === 'BUTTON'))) { next(); return true; }
    if (k === 'ArrowLeft' || k === 'PageUp') { prev(); return true; }
    return false;
  });

  return {
    G, L, S, num, TOTAL: n, step, cur, group, chapterOf, go, next, prev, place,
    PAGES, isPage,
    firstOfChapter: c => L.findIndex((s, k) => chapterOf(k) === c && !(isPage(s) && PAGES[s.kind].before)),   // a composed guide's task card (kind 'task') is not a chapter's first step
    async toggleZoom() { S.zoom = !S.zoom; ui.chrome(); await zoomTo(); guidance(); },
    async relayout() { ui.chrome(); ui.layout(); await zoomTo(); guidance(); },
    // deep link (addressing contract): #step=<flow step id> opens at the learner step showing it; else the start
    start() { const id = P.link && P.link.step, k = id ? L.findIndex(s => !isPage(s) && P.steps[s.i] && P.steps[s.i].id === id) : -1;
      document.addEventListener('demo:ready', () => go(Math.max(0, k)), { once: true }); },
    // settle signal for checks (factory/runtime/check.js): the current step is rendered, the cursor rests (not gliding, not
    // waiting for its target) and the player is idle. A check that never sees it reports a timeout as a failure.
    get settled() { return rendered === seq && seq > 0 && !CUR.moving && !CUR.seek && !P.busy; },
  };
};
