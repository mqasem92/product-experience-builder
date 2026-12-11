'use strict';
/**
 * Product Experience Builder: recorded-interaction signals (evidence layer; extracted from the guide path in Phase 2B and
 * shared by Guide References and Demo References). Generic, evidence-backed facts per visit: the recorded interaction,
 * the meaningful control and region around it (anchors.js), entered values, dialogs, navigation, open lists, selections
 * without a recorded click, settled and loading states; plus runs of actions and dialogs. Proposals for the author only.
 *
 *   collect({ steps, nodes, html, entered }, evidence) → { visits, runs, dialogs }
 *     steps    the recorded steps, one per visit (their selector is the recorded interaction)
 *     nodes    the screens; html(node) → a screen's HTML
 *     entered  html → the values entered or selected on it (content/text.js entered, passed in: the same layer)
 *
 * A step may carry what the recorder observed (docs/contracts/recording.md): `interaction` (the action, the fields changed on
 * the way to this screen, why a screen without an action was kept) and `marks` (what the author pointed at). Observed facts
 * take the place of the guesses below; without them everything is inferred from the screens as before.
 */
const A = require('./anchors.js'), CM = require('./lookup.js');
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const plain = h => norm(h.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
// a screen kept without an action: why (recording contract, interaction.reason)
const KEPT = { manual: 'the author captured this screen', moment: 'the author marked this screen', outcome: 'a message that disappeared before the next action', switch: 'the screen left when the journey moved to another tab', pause: 'the recording was paused here' };

// the scans collect() needs, one per visit (anchors.js jobs): rendered by collect(), or earlier by a caller that loads the same
// screens anyway (demos/brief.js: one page load per screen), whose cached results collect() then reads
function jobs(src, ev) {
  const { steps, entered: enteredOf } = src;
  const V = ev.recorded_sequence.length, scr = v => ev.screens.find(s => s.node_key === ev.recorded_sequence[v].node_key);
  const rec = v => (steps[v] && steps[v].selector && steps[v].selector.nv_id) ? String(steps[v].selector.nv_id) : null;
  const html = new Map(src.nodes.map(n => [n, src.html(n)]));
  const seen = v => (steps[v] && steps[v].interaction) || null;
  return [...Array(V).keys()].map(v => {
    const s = scr(v), t = ev.transitions[v];
    return { html: html.get(s.node_key), viewport: s.viewport, screen: true, text: true, ids: [rec(v), ...(t ? t.candidates.map(c => c.id) : []), ...enteredOf(html.get(s.node_key)).map(e => e.id), ...(seen(v) && seen(v).changes || []).map(c => c.id)].filter(Boolean) };   // field values: is each input rendered visibly?
  });
}
async function collect(src, ev) {
  const { steps, entered: enteredOf } = src;
  const V = ev.recorded_sequence.length, scr = v => ev.screens.find(s => s.node_key === ev.recorded_sequence[v].node_key);
  const rec = v => (steps[v] && steps[v].selector && steps[v].selector.nv_id) ? String(steps[v].selector.nv_id) : null;
  const html = new Map(src.nodes.map(n => [n, src.html(n)]));
  const seen = v => (steps[v] && steps[v].interaction) || null;
  const scans = await A.analyze(jobs(src, ev));
  const out = [];
  for (let v = 0; v < V; v++) {
    const s = scr(v), nx = v + 1 < V ? scr(v + 1) : null, t = ev.transitions[v], r = rec(v), a = scans[v];
    const anc = r ? a.anchors[r] : null, sug = r ? A.suggest(anc) : null;
    const item = r && s.items.find(i => i.id === r);
    const cand = t ? t.candidates.find(c => c.evidence.includes('recorded-anchor')) : null;
    const entNow = enteredOf(html.get(s.node_key)), entNext = nx ? enteredOf(html.get(nx.node_key)) : [];
    // values the learner enters or chooses: changed fields of the same page after a recorded interaction (not page
    // numbers, not the defaults a newly opened form shows)
    // a search box counts only when the recorded interaction is on it (otherwise it is a restored earlier search);
    // a value still being typed counts as the value its field shows when typing ends on the same page
    const onField = e => e.id && [r, anc && anc.control && anc.control.id].includes(e.id);
    const typedEnd = e => { let val = e.value;
      for (let w = v + 2; w < V; w++) { const sw = scr(w); if (sw.url_path !== s.url_path) break; const f = enteredOf(html.get(sw.node_key)).find(x => x.id === e.id && x.field === e.field); if (!f) break; if (f.value.length > val.length && f.value.startsWith(val)) val = f.value; else if (f.value !== val) break; }
      return val === e.value ? e : { ...e, value: val, typing: e.value }; };
    // learner input, not screen state (C2.3): the field was already on this screen (or the interaction is on it), its
    // value changed, and the value is visible on the rendered next screen. A field that first appears with a value
    // shows restored or default state (an earlier search, a prefilled form), and a hidden input is no evidence.
    const cur = html.get(s.node_key), attrOf = f => ['aria-label', 'placeholder', 'name'].some(a => cur.includes(a + '="' + f + '"'));
    const hadField = e => onField(e) || (e.id && cur.includes('data-capture-id="' + e.id + '"')) || (e.field && attrOf(e.field));
    const shownNext = e => { const an = e.id && scans[v + 1] && (scans[v + 1].anchors || {})[e.id]; return an ? !!(an.found && an.visible) : true; };
    const entered = !r || (nx && nx.url_path !== s.url_path) ? [] : entNext.filter(e => (e.kind !== 'search query' || onField(e)) && !/\bpage\b/i.test(e.field) && !entNow.some(x => x.field === e.field && x.value === e.value) && hadField(e) && shownNext(e)).map(typedEnd);
    // fields the recorder saw change on the way to the next screen; the value is read from that screen (its private data may be replaced)
    for (const c of (nx && seen(v + 1) && seen(v + 1).changes) || []) {
      if (c.redacted || typeof c.value !== 'string' || !c.value.trim()) continue;
      const next = html.get(nx.node_key), e = entNext.find(x => x.id === c.id), f = scans[v + 1] && (scans[v + 1].anchors || {})[c.id];
      const value = e ? e.value : plain(next).includes(norm(c.value)) ? c.value.trim() : null;
      if (value === null || entered.some(x => x.id === c.id || x.value === value)) continue;
      entered.push({ kind: c.kind === 'select' ? 'selected option' : e ? e.kind : 'input', value, field: (e && e.field) || c.label || (f && f.field && f.field.label) || '', id: c.id });
    }
    const labels = new Set(s.items.map(i => i.label));
    const newText = nx ? nx.items.filter(i => /^(text|value)$/.test(i.kind) && !/^(header|nav)$/.test(i.region || '') && i.label && i.label.length >= 3 && i.label.length <= 160 && !labels.has(i.label)).map(i => i.label).slice(0, 4) : [];
    // selections without a recorded click: an element of the previous screen (same page) that became selected
    const pv = v ? scr(v - 1) : null, pa = v ? (scans[v - 1].anchors[rec(v - 1)] || {}) : {};
    const prevSel = new Set(v ? (scans[v - 1].selected || []).map(x => x.label) : []), prevLabels = new Set(pv ? pv.items.map(i => i.label) : []);
    const selectedNew = !pv || pv.url_path !== s.url_path ? [] : (a.selected || []).filter(x => x.label && prevLabels.has(x.label) && !prevSel.has(x.label) && x.id !== r && ![pa.label, pa.control && pa.control.label].includes(x.label));
    const dialog = { now: s.dialog || null, next: nx ? nx.dialog || null : null };
    // a preselected choice before a confirming interaction (Create, Select, OK): the screen shows an option as
    // selected and the recorded click confirms it. The default is not necessarily the task's choice, so the author
    // decides whether the learner selects it explicitly.
    const confirms = anc && (anc.tag === 'button' || anc.role === 'button') && nx && (nx.url_path !== s.url_path || dialog.next !== dialog.now);
    const itemOf = id => s.items.find(i => i.id === id) || {};
    // chosen by an earlier recorded interaction of this page (its label is part of the option), or a view tab
    const chosenBefore = x => out.slice(-4).some(o => o.url === s.url_path && o.recorded && o.recorded.label.length >= 3 && norm(x.label).includes(norm(o.recorded.label)));
    const preselected = !confirms ? [] : (a.selected || []).filter(x => x.id !== r && x.state.some(t => /^(selected|checked)$|class:.*(selected|checked)/.test(t)) &&
      !/^(header|nav|tabs)$/.test(itemOf(x.id).region || '') && itemOf(x.id).kind !== 'tab' && x.role !== 'tab' && ![pa.label, pa.control && pa.control.label].includes(x.label) && !chosenBefore(x)).map(x => ({ id: x.id, tag: x.tag, label: x.label, state: x.state }));
    // settled state: no recorded interaction, the same page and dialog state as the previous visit, the value entered
    // there now shown, and the previous visit's recorded control still visible. A typed value has no click, so the
    // recording attached the next click to the screen captured before the value appears: that interaction is shown here.
    // capture ids are renumbered per capture: the control is matched by kind, label and box (common.js twinOn)
    const pr = v ? out[v - 1] : null, pc = pr && pr.recorded ? CM.twinOn(scr(v - 1), (pr.suggest && pr.suggest.target) || pr.recorded.id, s) : null;
    const settled = !r && v < V - 1 && pr && pr.recorded && pr.entered.length && pr.url === s.url_path && pr.dialog.now === dialog.now && pr.dialog.next === dialog.now && pc
      ? { from: v - 1, recorded: pr.recorded.id, target: pc } : null;
    let hint = 'action', why = '';
    if (v === V - 1) { hint = 'result'; why = 'last screen of the task'; }
    else if (settled) { hint = 'settled'; why = 'no recorded interaction: shows the value entered on visit ' + (v - 1) + ' (' + pr.entered.map(e => e.field + ' = "' + e.value.slice(0, 40) + '"').join('; ') + ') with the control of its recorded interaction still on screen (#' + pc + ' here): put that learner action here, after the entry (GUIDING.md 1.3)'; }
    else if (!r && seen(v) && KEPT[seen(v).reason]) { hint = /^(switch|pause)$/.test(seen(v).reason) ? 'transition' : 'result'; why = KEPT[seen(v).reason]; }
    else if (!r) { hint = 'transition'; why = v && rec(v - 1) ? 'no recorded interaction: the screen is still loading after the interaction of visit ' + (v - 1) : 'no recorded interaction'; }
    else if (!anc || !anc.found || !(anc.visible || (anc.control && anc.control.visible))) { hint = 'transition'; why = 'the recorded element is not visible'; }
    else if (!seen(v) && !anc.control && !anc.editable && !/^(input|textarea|select)$/.test(anc.tag) && !entered.length && item && /^(element|section|table|text|heading)$/.test(item.kind)) { hint = 'transition?'; why = 'the recorded element is not a control (' + item.kind + ' "' + (item.label || '').slice(0, 30) + '")'; }
    const inferred = [];
    const told = seen(v) && !seen(v).gap;   // every action was recorded: nothing to infer
    if (!told && !r && !(v && rec(v - 1)) && dialog.next && dialog.next !== dialog.now) inferred.push('the dialog "' + dialog.next + '" opens on the next screen without a recorded click');
    if (!told) for (const x of selectedNew) inferred.push('"' + x.label + '" (#' + x.id + ') is selected on this screen without a recorded click');
    out.push({ visit: v, node: s.node_key, name: s.name, url: s.url_path, dialog, breadcrumb: s.breadcrumb, url_change: !!(nx && nx.url_path !== s.url_path),
      recorded: r ? { id: r, label: (anc && (anc.label || (anc.field && anc.field.label))) || (cand && cand.label) || '', kind: item ? item.kind : (anc ? anc.tag : null), candidate: cand ? cand.id : null } : null,
      anchor: anc, suggest: sug, entered, newText, selectedNew, preselected, hint, why, inferred, settled, sections: a.sections || [], text: a.text || '',
      ...(seen(v) ? { interaction: seen(v) } : {}), ...(steps[v] && steps[v].marks ? { marks: steps[v].marks } : {}) });
  }
  // group candidates: runs of actions on one page, split by navigation; dialogs inside a run are subtasks
  const groups = []; let run0 = null;
  for (const x of out) {
    if (x.hint === 'action') { if (!run0) run0 = { from: x.visit, url: x.url }; run0.to = x.visit; }
    if (x.hint !== 'action' && x.hint !== 'transition?' || x.url_change) { if (run0 && run0.to > run0.from) groups.push(run0); run0 = null; }
  }
  if (run0 && run0.to > run0.from) groups.push(run0);
  const dialogs = []; let d0 = null;
  out.forEach(x => { if (x.dialog.now && (!d0 || d0.title !== x.dialog.now)) { if (d0) dialogs.push(d0); d0 = { title: x.dialog.now, from: x.visit, to: x.visit }; } else if (x.dialog.now && d0) d0.to = x.visit; else if (!x.dialog.now && d0) { dialogs.push(d0); d0 = null; } });
  if (d0) dialogs.push(d0);
  return { visits: out, runs: groups, dialogs };
}

module.exports = { collect, jobs };
