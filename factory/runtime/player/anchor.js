'use strict';
// Placement of an annotation card that points at an area. Pure geometry: the same input always gives the same result,
// and nothing here knows a product, a screen or an element. Embedded in built demos (demo-parts.js).
//
//   place({ w, h, view: { w, h }, target, blocks, ink, pad })
//     target  the visible part of the explained area, or null: it is out of view, or the card explains no area (it then stays near the middle)
//     blocks  places that must stay free: the next control, its beacon, the floating control
//     ink     what is written or drawn on the screen; k > 1 marks controls, which weigh more than plain content
//   returns { x, y, side, tip }
//     side    where the card sits: top, left, right or bottom of what it points at (null: no honest pointer is possible)
//     tip     pointer position along the edge facing the area, in pixels from the card's left (top, bottom) or top edge
//   frames(boxes) → [[index, …]]: which of several explained elements share one outline. Elements that touch (cells of a row, rows of
//     a table) are one area; elements with space between them (cards, panels) keep an outline each.
function anchorKit() {
  const GAP = 14, EDGE = 20;                                   // distance to the area; least distance of the pointer from a corner
  const PREFER = { top: 0, left: 9, right: 14, bottom: 20 };   // the order of preference, in cost
  const across = side => side === 'top' || side === 'bottom';
  const common = (x, y, w, h, q) => Math.max(0, Math.min(x + w, q.r) - Math.max(x, q.l)) * Math.max(0, Math.min(y + h, q.b) - Math.max(y, q.t));

  // where the pointer leaves the card: near the area's start, where reading begins; null when card and area do not face each other
  function tip(side, x, y, w, h, T) {
    const [p, size, a, b] = across(side) ? [x, w, T.l, T.r] : [y, h, T.t, T.b], m = Math.min(EDGE, size / 2);
    const want = a + Math.min(28, (b - a) / 2), at = Math.max(p + m, Math.min(p + size - m, want));
    return at >= a && at <= b ? at - p : null;
  }
  const run = (from, to, step) => { const out = []; for (let v = from; v <= to; v += step) out.push(v); return out; };

  function candidates(p) {
    const { w, h, target: T } = p, tw = T.r - T.l, th = T.b - T.t, out = [];
    const xs = [T.l, T.l + tw / 2 - w / 2, T.r - w, ...run(T.l - w + EDGE * 2, T.r - EDGE * 2, 22)], ys = [T.t, T.t + th / 2 - h / 2, T.b - h, ...run(T.t - h + EDGE * 2, T.b - EDGE * 2, 18)];
    for (const far of [0, 14, 28]) {
      for (const x of xs) { const off = Math.min(12, Math.abs(x - T.l) / 22) + far * .3; out.push({ side: 'top', x, y: T.t - GAP - far - h, q: off }, { side: 'bottom', x, y: T.b + GAP + far, q: off }); }
      for (const y of ys) { const off = Math.min(12, Math.abs(y - T.t) / 22) + far * .3; out.push({ side: 'left', x: T.l - GAP - far - w, y, q: off }, { side: 'right', x: T.r + GAP + far, y, q: off }); }
    }
    // a large area (table, graph, panel) may hold the card along its own boundary; a small one would be covered by it
    if (tw > w * 1.35 && th > h * 1.15) {
      for (const inset of [GAP, GAP + 16]) {
        for (const x of run(T.l + GAP, T.r - GAP - w, 22)) out.push({ side: 'top', x, y: T.t + inset, q: 26, inside: true }, { side: 'bottom', x, y: T.b - inset - h, q: 8, inside: true });
        for (const y of run(T.t + GAP, T.b - GAP - h, 18)) out.push({ side: 'left', x: T.l + inset, y, q: 30, inside: true }, { side: 'right', x: T.r - inset - w, y, q: 10, inside: true });
      }
    }
    // inside, the pointer must look onto the body of the area, not at its nearest edge
    const ahead = c => ({ top: (T.b - c.y - h) / th, bottom: (c.y - T.t) / th, left: (T.r - c.x - w) / tw, right: (c.x - T.l) / tw })[c.side];
    return out.filter(c => !c.inside || ahead(c) > .35);
  }
  function cost(c, p, best) {
    const { w, h, view } = p, pad = p.pad || 10, A = w * h;
    if (c.x < pad || c.y < pad || c.x + w > view.w - pad || c.y + h > view.h - pad) return Infinity;
    let q = c.q + (c.side ? PREFER[c.side] : 0);
    for (const b of p.blocks) { const o = common(c.x, c.y, w, h, b); if (o) q += 600 + o / A * 400; }
    for (const i of p.ink) {
      if (q >= best) return q;
      let o = common(c.x - 4, c.y - 4, w + 8, h + 8, i); if (!o) continue;
      const own = (i.r - i.l) * (i.b - i.t); if (o > own * .04 && own < A) o = own;   // a label half covered is as unreadable as one fully covered
      q += o / A * 200 * (i.k || 1) * (c.inside ? 1.25 : i.close ? 1.6 : 1);
    }
    return q;
  }
  function place(p) {
    let best = null, least = Infinity;
    // the words right beside the area usually name it
    const T = p.target; if (T) p = { ...p, ink: p.ink.map(i => ({ ...i, close: i.l < T.r + 30 && i.r > T.l - 30 && i.t < T.b + 30 && i.b > T.t - 30 })) };
    const take = c => { const q = cost(c, p, least); if (q < least) { least = q; best = c; } };
    if (p.target) for (const c of candidates(p)) { c.x = Math.round(c.x); c.y = Math.round(c.y); c.tip = tip(c.side, c.x, c.y, p.w, p.h, p.target); if (c.tip != null) take(c); }
    if (!best) for (const x of run(16, p.view.w - p.w - 16, 24)) for (const y of run(16, p.view.h - p.h - 16, 20)) take({ x, y, side: null, tip: null, q: p.target ? Math.hypot(x - p.target.l, y - p.target.t) * .05 : Math.hypot(x + p.w / 2 - p.view.w / 2, y + p.h / 2 - p.view.h / 2) * .05 });
    return best || { x: 16, y: 16, side: null, tip: null };
  }
  function frames(boxes) {
    const NEAR = 10, hull = l => ({ l: Math.min(...l.map(i => boxes[i].l)), t: Math.min(...l.map(i => boxes[i].t)), r: Math.max(...l.map(i => boxes[i].r)), b: Math.max(...l.map(i => boxes[i].b)) });
    const neighbours = (p, q) => {
      const dx = Math.max(0, p.l - q.r, q.l - p.r), dy = Math.max(0, p.t - q.b, q.t - p.b);
      const w = Math.min(p.r - p.l, q.r - q.l), h = Math.min(p.b - p.t, q.b - q.t), sx = (Math.min(p.r, q.r) - Math.max(p.l, q.l)) / w, sy = (Math.min(p.b, q.b) - Math.max(p.t, q.t)) / h;
      if (!dx && !dy) return true;                                       // touching or overlapping
      if (!dx) return sx >= .5 && dy <= NEAR;   // above each other
      if (!dy) return sy >= .5 && dx <= NEAR;   // beside each other
      return false;
    };
    const out = boxes.map((_, i) => [i]);
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length && !again; j++) if (neighbours(hull(out[i]), hull(out[j]))) { out[i] = out[i].concat(out[j]); out.splice(j, 1); again = true; }
    }
    return out.map(l => l.sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
  }
  return { place, tip, frames };
}
module.exports = { anchorKit };
