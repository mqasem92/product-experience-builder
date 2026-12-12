'use strict';
/**
 * Product Experience Builder — the texts of a customer pack, split by screen (customize.js pack).
 *
 * pack.md stays compact; what an author reads about a screen's content lives in _internal/customer/pack/:
 *   screens/S<n>.md   that screen's texts by element (#capture id): kind, state, long texts in full; an element that holds
 *                     several text nodes lists them in order (what `texts` of a content-map element replaces one for one)
 *   shared.md         texts that recur on SHARED_MIN or more screens, once, with the screens they are on
 * Every text of a screen's entries is in exactly one of shared.md or that screen's file (layout() decides; the test checks it).
 *
 *   layout(screens, min)      screens: [{ no, entries: [{ id, text, state, kind?, long? }], ... }] → { shared, rest: Map(no → entries) }
 *   sharedMd(shared, total)   the markdown of shared.md
 *   screenMd(screen, rest)    the markdown of one screen's file
 */
const SHARED_MIN = 5;
const STATE = { visible: 'visible', scroll: 'below the fold or scrollable', hidden: 'hidden' };
const norm = t => String(t).replace(/\s+/g, ' ').trim();
// screen numbers, consecutive ones as a range: S1-S4,S7
function spans(nums) {
  const l = [...new Set(nums)].sort((a, b) => a - b), out = [];
  for (let i = 0, j; i < l.length; i = j + 1) { j = i; while (l[j + 1] === l[j] + 1) j++; out.push('S' + l[i] + (j > i ? '-S' + l[j] : '')); }
  return out.join(',');
}
const q = (t, max) => '"' + (max && t.length > max ? t.slice(0, max) + '…' : t) + '"';

function layout(screens, min = SHARED_MIN) {
  const by = new Map();   // normalized text → { text, screens: Set, states: Set, kinds: Set, ids: [], n }
  for (const s of screens) for (const e of s.entries) {
    const k = norm(e.text), x = by.get(k) || { text: k, screens: new Set(), states: new Set(), kinds: new Set(), ids: [], long: !!e.long, n: 0 };
    x.screens.add(s.no); x.states.add(e.state); if (e.kind) x.kinds.add(e.kind); if (e.id && x.ids.length < 4 && !x.ids.includes(e.id)) x.ids.push(e.id); x.n++; by.set(k, x);
  }
  const shared = [...by.values()].filter(x => x.screens.size >= min).sort((a, b) => b.screens.size - a.screens.size || a.text.localeCompare(b.text));
  const isShared = new Set(shared.map(x => x.text));
  return { shared, rest: new Map(screens.map(s => [s.no, s.entries.filter(e => !isShared.has(norm(e.text)))])) };
}

// A long text that recurs is cut here (the long texts of one screen are in full in its file): `customer find` prints any text in full
const CUT = 90;
const TAG = { visible: 'visible', scroll: 'scrollable', hidden: 'hidden' };
// product wording: a native label of the product's concepts, or short label-like text on 90% of the screens or more (menus, headers)
function sharedMd(shared, total, native = new Set()) {
  const chrome = x => !x.long && (native.has(norm(x.text).toLowerCase()) || (x.screens.size >= 0.9 * total && x.text.length <= 40 && !/[0-9]/.test(x.text) && x.text.split(' ').length <= 4));
  const wording = shared.filter(chrome), short = shared.filter(x => !x.long && !chrome(x)), long = shared.filter(x => x.long);
  // texts on the same screens in the same state share one heading
  const grouped = (list, text) => {
    const g = new Map();
    for (const x of list) { const k = [...x.states].map(s => TAG[s]).join('/') + ' · ' + (x.screens.size === total ? 'all ' + total + ' screens' : x.screens.size + ' screens: ' + spans([...x.screens])); (g.get(k) || g.set(k, []).get(k)).push(x); }
    return [...g].sort((a, b) => b[1].length - a[1].length).flatMap(([k, l]) => ['### ' + k + ' (' + l.length + ')', '', ...l.map(x => '- ' + text(x)), '']);
  };
  const cutText = x => (x.text.length > CUT ? '"' + x.text.slice(0, CUT) + '…" (' + x.text.length + ' characters)' : q(x.text));
  return ['# Texts that recur on many screens', '',
    'Each text below is on ' + SHARED_MIN + ' or more screens and is listed here once, not in the screen files, under the screens it is on and its state (visible, scrollable = below the fold or in a scrollable area, hidden = in the page, not shown in the captured state). A content-map entity with this spelling applies to every screen that shows it (unless it names `screens`). Look for names, organizations and sample data.', '',
    '## Short texts (' + short.length + ')', '', ...grouped(short, x => q(x.text)),
    '## Long texts (' + long.length + ')', '', 'Exact spelling for `from`; a long one is cut at ' + CUT + ' characters (`factory.js customer find <demo> "<words>"` prints it in full).', '', ...grouped(long, cutText),
    '## Product wording (' + wording.length + '; kept as captured unless configurable)', '', wording.map(x => q(x.text)).join(' · '), ''].join('\n');
}

// screen: { no, node, name, purpose?, seq: { id → [{ text, state }] } (every text node of an element that holds several), labels: { id → { kind, label } } }
function screenMd(screen, rest, sharedCount) {
  const by = new Map();
  for (const e of rest) { const k = e.id || ''; (by.get(k) || by.set(k, []).get(k)).push(e); }
  const multi = [], single = { visible: new Map(), scroll: new Map(), hidden: new Map() }, long = [];
  for (const [id, l] of by) {
    const lab = screen.labels[id] || {}, kind = lab.kind || l.find(e => e.kind)?.kind || '', seq = screen.seq[id], at = id ? '#' + id : '(no capture id)';
    if (seq && seq.length > 1 && l.some(e => !e.long)) {
      multi.push('- ' + at + (kind ? ' ' + kind : '') + (lab.label && !seq.some(n => norm(n.text) === norm(lab.label)) ? ' ' + q(lab.label, 100) : '') + ' · ' + seq.length + ' text nodes in order:', ...seq.map((n, i) => '  ' + (i + 1) + '. ' + (norm(n.text).length > 85 ? q(n.text, 40) + ' (in full under Long texts)' : q(n.text, 120)) + (n.state === 'visible' ? '' : ' (' + TAG[n.state] + ')')));
      for (const e of l.filter(e => e.long)) long.push({ e, at });
      continue;
    }
    for (const e of l) {
      if (e.long) { long.push({ e, at }); continue; }
      const m = single[e.state], k = norm(e.text), x = m.get(k) || { text: e.text, ids: [], kind: '' };
      if (id && !x.ids.includes(id)) x.ids.push(id); if (!x.kind) x.kind = e.kind || kind; m.set(k, x);
    }
  }
  const sect = (title, m, bare) => ['### ' + title + ' (' + m.size + ')', '', ...(m.size ? [...m.values()].map(x => bare ? '- ' + q(x.text, 200) : '- ' + (x.ids.length ? x.ids.slice(0, 6).map(i => '#' + i).join(', ') + (x.ids.length > 6 ? ' +' + (x.ids.length - 6) : '') : '(no capture id)') + (x.kind ? ' ' + x.kind : '') + ' ' + q(x.text, 200)) : ['- none']), ''];
  return ['# S' + screen.no + ' · ' + screen.name, '', '`' + screen.node + '`' + (screen.purpose ? ' — ' + screen.purpose : ''), '',
    'The texts of this screen by element (#capture id, kind from the evidence); the same text on several elements is one line. ' + (sharedCount ? sharedCount + ' text(s) that recur on ' + SHARED_MIN + ' or more screens are in shared.md, not here. ' : '') + 'Any element in detail: `factory.js evidence`; any text with its capture id and what the content map makes of it: `factory.js customer find`.', '',
    '## Elements with several text nodes (' + multi.filter(x => x[0] === '-').length + ')', '', 'The text nodes in document order; `texts` of a content-map element replaces them one for one (the count must match).', '', ...(multi.length ? multi : ['- none']), '',
    '## Texts by element', '', ...sect('Visible', single.visible), ...sect('Below the fold or scrollable (capture ids: `customer find`)', single.scroll, true), ...sect('Hidden (in the page, not shown in the captured state; capture ids: `customer find`)', single.hidden, true),
    '## Long texts in full (' + long.length + ')', '', 'Exact spelling for `from`.', '', ...(long.length ? long.map(({ e, at }) => '- ' + at + ' · ' + TAG[e.state] + ': ' + q(e.text)) : ['- none']), ''].join('\n');
}


module.exports = { SHARED_MIN, layout, sharedMd, screenMd, spans, norm };
