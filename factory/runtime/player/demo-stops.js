'use strict';
// The presentation model of a Presales Demo (Demo experience contract): the flow's steps, grouped into stops.
// A stop is what the audience sees without the screen changing; its points are its steps, one for one and in order, so every
// step keeps its own number, id and deep link. Pure data: runs in the page (built demos, Studio preview) and in Node (tests).
//
//   demoStops(steps, chapters, inputs) → [{ v, c, kind, points: [{ i, words, on, also? }], acts: [{ id, type, to, hidden }], type }]
//     v       the captured screen (node_key)            c     index of its chapter
//     kind    'open' | 'close': the first or last step is a MODAL, shown as the opening or completion page; otherwise null
//     points  i: flow step index; words: the step has narration to show; on: the explained element (null: a card without a pointer);
//             also: further elements of the same explanation
//     acts    what the presenter may click, in order; the first one carries the beacon. A click ends the stop
//     type    { id, text }: the recorded value is typed here, after the presenter clicked its field on the previous stop
//   inputs    [{ from, to, id, text }] recorded entries between two screens (demo-parts.js)
function demoStops(steps, chapters, inputs) {
  const says = n => !!n && (n.type === 'text' ? !!String(n.text || '').trim() : (n.content || []).some(says));
  const hasText = s => {
    let d = s.narration && s.narration.length ? s.narration[0].content : null;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return !!d.trim(); } }
    return says(d);
  };
  const idOf = x => (x && x.nv_id != null ? String(x.nv_id) : null);
  const chapterOf = i => { let c = 0; (chapters || []).forEach((x, k) => { if (x.start <= i) c = k; }); return c; };
  const out = [], last = steps.length - 1;
  steps.forEach((s, i) => {
    const kind = s.appearance !== 'MODAL' ? null : i === 0 ? 'open' : i === last ? 'close' : null, c = chapterOf(i), prev = out[out.length - 1];
    const acts = (s.beacons || []).filter(b => idOf(b.selector)).map(b => {
      const a = (b.actions || [])[0] || {};
      return { id: idOf(b.selector), type: a.type || 'next', to: a.target_step_id || null, hidden: !!b.hide_beacon && !b.show_highlight };
    });
    let st = prev;
    if (!prev || kind || prev.kind || prev.acts.length || prev.v !== s.node_key || prev.c !== c) {
      const t = prev && prev.v !== s.node_key && prev.acts.length ? (inputs || []).find(x => x.from === prev.v && x.to === s.node_key && x.id === prev.acts[0].id) : null;
      out.push(st = { v: s.node_key, c, kind, points: [], acts: [], type: t ? { id: t.id, text: t.text } : null });
    }
    const on = s.appearance === 'TOOLTIP' ? idOf(s.selector) : null, also = on && s.selector.with ? s.selector.with.map(String).filter(x => x !== on) : [];
    st.points.push({ i, words: s.appearance !== 'INVISIBLE' && hasText(s), on, ...(also.length ? { also } : {}) });
    st.acts.push(...acts);
  });
  return out;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { demoStops };
