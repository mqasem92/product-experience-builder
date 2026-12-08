'use strict';
// Shared visibility and reach model for captured screens. The player and the Studio use it to reveal step
// targets (embedded in the player script), and the evidence extractor uses it to tell genuinely hidden elements
// from elements that are reachable by scrolling (inlined into its page scan). It is generic: it reads only
// standard layout and never changes a capture except for scroll positions.
//
// reachKit() runs inside a page and returns:
//   clippers(el)    ancestors whose overflow really clips el, innermost first. This follows the CSS
//                   containing-block rule: an absolutely positioned box escapes the overflow of ancestors
//                   outside its containing block, and a fixed box escapes all of them unless one is transformed.
//   visibility(el)  el's box, the part of it not clipped or covered by other UI (sticky bars), and the share.
//   reveal(el, t)   scrolls the containers around el, innermost first, by the least distance on both axes
//                   (with a margin, clear of sticky bars) until el is in view. It changes positions instantly
//                   and records each container's start position in the Map t, so the caller can animate.
//                   It does nothing when el is already in view.
//   reach(el)       'visible' | 'scroll' (scrolling its containers brings it into view) | null (hidden: not
//                   rendered, clipped without scrolling, outside every scroll range, or its panel is covered).
function reachKit() {
  const up = n => n.parentElement || (n.getRootNode && n.getRootNode().host) || null;
  const style = e => e.ownerDocument.defaultView.getComputedStyle(e);
  const none = v => !v || v === 'none';
  // box establishes a containing block for absolutely and fixed positioned descendants
  const holdsFixed = s => !none(s.transform) || !none(s.perspective) || !none(s.filter) || !none(s.backdropFilter) ||
    /paint|layout|strict|content/.test(s.contain || '') || /transform|perspective|filter/.test(s.willChange || '') ||
    (s.containerType && s.containerType !== 'normal');
  const scrollerOf = doc => doc.scrollingElement || doc.documentElement;

  function clippers(el) {
    const doc = el.ownerDocument, root = doc.documentElement, body = doc.body, list = [];
    const rs = style(root), bodyToViewport = rs.overflowX === 'visible' && rs.overflowY === 'visible';
    let pos = style(el).position;
    for (let a = up(el); a && a !== root; a = up(a)) {
      const s = style(a);
      if (s.display === 'contents') continue;
      const contains = pos === 'fixed' ? holdsFixed(s) : pos === 'absolute' ? s.position !== 'static' || holdsFixed(s) : true;
      if (!contains) continue;
      pos = s.position;
      if (a === body && bodyToViewport) continue;          // the body's overflow applies to the viewport
      const x = s.overflowX !== 'visible', y = s.overflowY !== 'visible';
      if (x || y) list.push({ a, x, y, s });
    }
    return { list, fixed: pos === 'fixed' };
  }
  // padding box of a clipping container (scrollbars excluded), viewport coordinates
  const boxOf = a => {
    const doc = a.ownerDocument;
    if (a === scrollerOf(doc)) { const w = doc.defaultView; return { l: 0, t: 0, r: a.clientWidth || w.innerWidth, b: a.clientHeight || w.innerHeight }; }
    const r = a.getBoundingClientRect();
    if (!a.clientWidth && !a.clientHeight) return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    const l = r.left + a.clientLeft, t = r.top + a.clientTop;
    return { l, t, r: l + a.clientWidth, b: t + a.clientHeight };
  };
  const cut = (p, q) => ({ l: Math.max(p.l, q.l), t: Math.max(p.t, q.t), r: Math.min(p.r, q.r), b: Math.min(p.b, q.b) });
  const rectOf = el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const hitAt = (doc, x, y) => { let h = doc.elementFromPoint(x, y); while (h && h.shadowRoot) { const d = h.shadowRoot.elementFromPoint(x, y); if (!d || d === h) break; h = d; } return h; };
  const inside = (a, b) => { for (let e = b; e; e = up(e)) if (e === a) return true; return false; };
  const related = (el, h) => inside(el, h) || inside(h, el);

  // How far other elements cover the top and bottom of a visible box (rows where most sample points hit
  // something that is neither the element, inside it, nor one of its ancestors).
  function covered(el, v) {
    const doc = el.ownerDocument, out = { top: 0, bottom: 0 };
    if (v.r - v.l <= 8 || v.b - v.t <= 8) return out;
    const xs = [0.15, 0.5, 0.85].map(k => v.l + k * (v.r - v.l));
    const row = y => xs.filter(x => { const h = hitAt(doc, x, y); return h && !related(el, h); }).length >= 2;
    const max = Math.min(240, (v.b - v.t) / 2);
    for (let d = 1; d < max && row(v.t + d); d += 3) out.top = d + 2;
    for (let d = 1; d < max && row(v.b - d); d += 3) out.bottom = d + 2;
    return out;
  }

  function visibility(el) {
    const win = el.ownerDocument.defaultView, r = rectOf(el);
    let clip = { l: 0, t: 0, r: win.innerWidth, b: win.innerHeight };
    for (const c of clippers(el).list) {
      const b = boxOf(c.a);
      clip = cut(clip, { l: c.x ? b.l : -Infinity, t: c.y ? b.t : -Infinity, r: c.x ? b.r : Infinity, b: c.y ? b.b : Infinity });
    }
    const v = cut(r, clip);
    if (v.r - v.l > 8 && v.b - v.t > 8) { const c = covered(el, v); v.t += c.top; v.b -= c.bottom; }
    const w = Math.max(0, v.r - v.l), h = Math.max(0, v.b - v.t);
    const area = Math.max(1, r.r - r.l) * Math.max(1, r.b - r.t);
    return { rect: r, visible: { l: v.l, t: v.t, r: v.l + w, b: v.t + h }, clip, ratio: (w * h) / area, dir: (r.t + r.b) / 2 < clip.t ? 'up' : 'down' };
  }

  // Least scroll distance that shows [lo, hi] in [bl, bh] with a margin; a span larger than the box shows its start.
  function need(lo, hi, bl, bh, m) {
    const room = bh - bl, size = hi - lo;
    if (size > room - 2) return lo >= bl && lo < bh - Math.min(48, room / 3) ? 0 : lo - bl - Math.min(m, Math.max(0, room - size) / 2);
    const mm = Math.min(m, (room - size) / 2);
    return lo < bl + mm ? lo - bl - mm : hi > bh - mm ? hi - bh + mm : 0;
  }
  // Comfortable position (opt-in): no scroll while [lo, hi] sits inside the comfort zone (the box minus a margin of
  // about 18% of its size, 40–160 px); otherwise bring its centre to the box's centre, or its start to the zone's start
  // when it is larger than the zone. Scroll limits are applied by the caller.
  function comfort(lo, hi, bl, bh) {
    const room = bh - bl, z = Math.max(40, Math.min(160, room * 0.18)), size = hi - lo;
    if (lo >= bl + z && hi <= bh - z) return 0;
    if (size > room - 2 * z) return lo - bl - Math.min(z, Math.max(12, (room - size) / 2));
    return (lo + hi) / 2 - (bl + bh) / 2;
  }
  // Height of sticky or fixed bars over the top and bottom edges of container a (a's own UI, not el's)
  function bars(a, el, box, x) {
    const doc = el.ownerDocument, out = { top: 0, bottom: 0 }, win = doc.defaultView;
    if (x < 0 || x >= win.innerWidth) return out;
    const barAt = y => {
      if (y < 0 || y >= win.innerHeight) return null;
      const h = hitAt(doc, x, y); if (!h || related(el, h)) return null;
      for (let e = h; e && e !== a; e = up(e)) if (/sticky|fixed/.test(style(e).position)) return e;
      return null;
    };
    for (let y = box.t + 1, n = 0; n < 3; n++) { const b = barAt(y); if (!b) break; const bb = b.getBoundingClientRect().bottom; if (bb - box.t > (box.b - box.t) / 2 || bb <= y) break; out.top = bb - box.t; y = bb + 1; }
    for (let y = box.b - 2, n = 0; n < 3; n++) { const b = barAt(y); if (!b) break; const bt = b.getBoundingClientRect().top; if (box.b - bt > (box.b - box.t) / 2 || bt >= y) break; out.bottom = box.b - bt; y = bt - 1; }
    return out;
  }
  // Only what a viewer can scroll too: panels with overflow auto/scroll/overlay, and the page unless its root or
  // body hides overflow. Containers with overflow hidden are masks (carousels, collapsed content): never scrolled.
  const userScroll = v => /auto|scroll|overlay/.test(v);
  const canScroll = (a, s, axis) => {
    const y = axis === 'y', room = y ? a.scrollHeight > a.clientHeight + 1 : a.scrollWidth > a.clientWidth + 1;
    if (!room) return false;
    if (s) return userScroll(y ? s.overflowY : s.overflowX);
    const doc = a.ownerDocument, k = y ? 'overflowY' : 'overflowX';
    return ![doc.documentElement, doc.body].some(e => e && /hidden|clip/.test(style(e)[k]));
  };
  const remember = (t, a) => { if (t && !t.has(a)) t.set(a, { x: a.scrollLeft, y: a.scrollTop }); };

  // opts.comfort: centre el in a comfortable zone of each container (guides) instead of the least scroll distance
  // (the player's default, unchanged)
  function reveal(el, touched, m = 12, opts = {}) {
    const easy = !!opts.comfort;
    const doc = el.ownerDocument, se = scrollerOf(doc);
    const { list, fixed } = clippers(el);
    const chain = list.map(c => ({ a: c.a, s: c.s }));
    if (!fixed && !chain.some(c => c.a === se)) chain.push({ a: se, s: null });
    const own = new Map(), before = visibility(el).ratio;
    if (before > 0.98 && !easy) return false;            // already in view: never move
    const move = (a, dx, dy) => {
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      remember(own, a);
      if (Math.abs(dy) >= 1) a.scrollTop = Math.max(0, Math.min(a.scrollHeight - a.clientHeight, a.scrollTop + dy));
      if (Math.abs(dx) >= 1) a.scrollLeft = Math.max(0, Math.min(a.scrollWidth - a.clientWidth, a.scrollLeft + dx));
    };
    const done = [];
    for (const c of chain) {
      const a = c.a, box = boxOf(a);
      let t = rectOf(el);
      for (const d of done) t = cut(t, boxOf(d));
      if (t.r <= t.l || t.b <= t.t) t = rectOf(el);          // hidden by an inner panel: aim at the element itself
      const bar = bars(a, el, box, Math.min(box.r - 2, Math.max(box.l + 2, (t.l + t.r) / 2)));
      const f = easy ? comfort : (lo, hi, bl, bh) => need(lo, hi, bl, bh, m);
      move(a, canScroll(a, c.s, 'x') ? f(t.l, t.r, box.l, box.r) : 0,
        canScroll(a, c.s, 'y') ? f(t.t, t.b, box.t + bar.top, box.b - bar.bottom) : 0);
      done.push(a);
    }
    // Product UI still painted over the top or bottom (a bar the probe could not see): move it clear once
    const v = visibility(el), r = v.rect, h = r.b - r.t;
    const coverTop = v.visible.t - Math.max(r.t, v.clip.t), coverBottom = Math.min(r.b, v.clip.b) - v.visible.b;
    if (v.ratio > 0 && (coverTop > 2 || coverBottom > 2) && h < v.clip.b - v.clip.t - coverTop - coverBottom) {
      const d = coverTop > 2 ? -(coverTop + m) : coverBottom + m;
      const c = chain.find(c => canScroll(c.a, c.s, 'y') && (d < 0 ? c.a.scrollTop > 0 : c.a.scrollTop < c.a.scrollHeight - c.a.clientHeight - 1));
      if (c) move(c.a, 0, d);
    }
    // No gain (unreachable target): leave everything where it was
    const after = visibility(el).ratio;
    if (easy ? after < before - 0.01 : after <= before + 0.01) { for (const [a, p] of own) { a.scrollLeft = p.x; a.scrollTop = p.y; } return false; }
    let moved = false;
    for (const [a, p] of own) { if (a.scrollLeft !== p.x || a.scrollTop !== p.y) moved = true; if (touched && !touched.has(a)) touched.set(a, p); }
    return moved;
  }

  function reach(el) {
    const doc = el.ownerDocument, win = doc.defaultView;
    let t = rectOf(el);
    if (t.r - t.l < 1 || t.b - t.t < 1) return null;
    const s0 = style(el);
    if (s0.visibility !== 'visible') return null;
    for (let e = el; e; e = up(e)) { const s = style(e); if (s.display === 'none' || +s.opacity < 0.05) return null; }
    const { list, fixed } = clippers(el);
    const chain = list.map(c => ({ a: c.a, s: c.s, x: c.x, y: c.y }));
    const se = scrollerOf(doc);
    chain.push({ a: se, s: null, x: true, y: true, view: true });
    let scrolled = null, firstScroller = null;
    for (const c of chain) {
      const box = c.view ? { l: 0, t: 0, r: win.innerWidth, b: win.innerHeight } : boxOf(c.a);
      const scroll = !(c.view && fixed);
      for (const axis of ['y', 'x']) {
        if (!(axis === 'y' ? c.y : c.x)) continue;
        const lo = axis === 'y' ? 't' : 'l', hi = axis === 'y' ? 'b' : 'r';
        if (t[hi] > box[lo] + 1 && t[lo] < box[hi] - 1) continue;        // already overlaps on this axis
        if (!scroll || !canScroll(c.a, c.s, axis)) return null;          // clipped and cannot scroll there
        const pos = axis === 'y' ? c.a.scrollTop : c.a.scrollLeft;
        const max = axis === 'y' ? c.a.scrollHeight - c.a.clientHeight : c.a.scrollWidth - c.a.clientWidth;
        const d = Math.max(-pos, Math.min(max - pos, need(t[lo], t[hi], box[lo], box[hi], 0)));
        t = { ...t, [lo]: t[lo] - d, [hi]: t[hi] - d };
        if (!(t[hi] > box[lo] + 1 && t[lo] < box[hi] - 1)) return null; // outside the scroll range
        scrolled = 'scroll'; if (!firstScroller) firstScroller = c.a;
      }
      t = cut(t, { l: c.x ? box.l : -Infinity, t: c.y ? box.t : -Infinity, r: c.x ? box.r : Infinity, b: c.y ? box.b : Infinity });
    }
    if (!scrolled) return 'visible';
    // the panel it scrolls into must itself be on screen and not covered (e.g. by a dialog)
    if (firstScroller && firstScroller !== se) {
      const p = visibility(firstScroller).visible;   // its part on screen now (none: an outer scroll shows it)
      if (p.r - p.l > 2 && p.b - p.t > 2) {
        const h = hitAt(doc, (p.l + p.r) / 2, (p.t + p.b) / 2);
        if (h && !inside(firstScroller, h) && !inside(h, firstScroller)) return null;
      }
    }
    return scrolled;
  }

  return { clippers, visibility, reveal, reach, covered, upNode: up };
}

module.exports = { reachKit };
