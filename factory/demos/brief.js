#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder: the authoring brief of a Reference Demo (Phase 2B), from the same evidence intelligence as
 * guides (evidence/signals.js, evidence/anchors.js), the rendered screens (screens.js: pictures, layout regions, what
 * changed) and the shared product concepts. It helps the author see each screen, choose accurate targets and understand
 * what each screen change does; it says nothing about teaching. Memoized: unchanged evidence and
 * code are not analysed again.
 *
 *   node factory/demos/brief.js --recording <dir> --intel <dir>   writes <intel>/brief.md and <intel>/signals.json
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), { loadJSON } = require('../platform/util.js'), T = require('../content/text.js'), MEMO = require('../platform/memo.js'), CN = require('../knowledge/concepts.js');
const SG = require('../evidence/signals.js'), A = require('../evidence/anchors.js'), L_ = require('../evidence/lookup.js'), SC = require('./screens.js'), M = require('../platform/metrics.js');
const screenOf = (ev, v) => ev.screens.find(s => s.node_key === ev.recorded_sequence[v].node_key), vis = b => b && b.w > 0 && b.h > 0;

// The panels, cards and regions the brief proposes become evidence items (kind section), so that a story or a refinement may
// explain exactly what the brief names: every id the brief prints is a valid target. Returns how many were added.
function addSections(ev, sig) {
  let n = 0;
  for (const x of sig.visits) {
    const s = screenOf(ev, x.visit), g = x.suggest || {}, a = x.anchor || {}, of = id => [a, a.control, ...(a.chain || [])].find(c => c && c.id === id && vis(c.box));
    const add = (id, label, b) => { if (!id || !vis(b) || s.items.some(i => i.id === String(id))) return; s.items.push({ id: String(id), kind: 'section', label, rect: { x: b.x, y: b.y, w: b.w, h: b.h }, region: 'main', source: 'signals' }); n++; };
    for (const c of x.sections) add(c.id, c.label, c.box);
    const f = g.focus && of(g.focus); if (f) add(g.focus, (f.text || f.label || x.recorded.label || '').slice(0, 70), f.box);
  }
  return n;
}

// the recorded step that ends each visit, with the element its click was recorded on (its beacon, else its selector)
function visitSteps(flow, ev) {
  let i = -1;
  return ev.recorded_sequence.map(v => { i += v.recorded_steps || 1; const s = flow.steps[i] || {}, b = (s.beacons || []).find(x => x.selector && x.selector.nv_id); return { selector: b ? b.selector : s.selector || null, ...(s.interaction ? { interaction: s.interaction } : {}), ...(s.marks ? { marks: s.marks } : {}) }; });
}
// Products whose concepts the screens show: the products the pages name themselves after (page name or page header). What a
// page merely lists (a launcher tile) does not count, nor do everyday words that are also concept names ("Search", "Name"):
// without a named product, one whose concepts of two or more words appear at least five times is proposed.
// allowed: the services of the recording's confirmed products (library/products.js); another product's concepts never apply.
function conceptsShown(ev, allowed = PATHS.conceptProducts()) {
  const out = [], low = x => String(x).toLowerCase().replace(/\s+/g, ' ').trim();
  const textOf = l => new Set(l.flatMap(s => [s.name, ...(s.breadcrumb || []), ...s.items.map(i => i.label)]).filter(Boolean).map(low));
  const namesOf = s => [...String(s.name || '').split('|'), ...s.items.filter(i => i.kind === 'heading' && i.region === 'header').map(i => i.label)].filter(Boolean).map(low);
  const isTitle = (t, n) => n === t || (n.split(' ').length >= 2 && t.endsWith(' ' + n));
  const shown = textOf(ev.screens), hits = (c, set) => c.concepts.filter(x => [x.name, ...(x.native || [])].some(n => set.has(low(n)))), guesses = [];
  for (const p of allowed) {
    const c = CN.load(p); if (!c || !(c.concepts || []).length) continue;
    const own = ev.screens.filter(s => c.title && namesOf(s).some(n => isTitle(low(c.title), n)));
    if (own.length) out.push({ product: p, title: c.title, ids: hits(c, textOf(own)).map(x => x.id) });
    else { const hit = hits(c, shown); if (hit.filter(x => / /.test(x.name.trim())).length >= 5) guesses.push({ product: p, title: c.title, ids: hit.map(x => x.id) }); }
  }
  return out.length ? out : guesses;
}
// Screens captured while they were still loading, from what the capture itself shows (not from the click): a loading marker, or
// several controls that are disabled here and usable on the next screen, which is this screen with more content on it.
//   state  per visit: { busy, disabled, content, labels } (screenState)
function loadingVisits(ev, state) {
  const url = v => ev.screens.find(s => s.node_key === ev.recorded_sequence[v].node_key).url_path, out = [];
  for (let v = 0; v + 1 < state.length; v++) {
    const a = state[v], b = state[v + 1]; if (!a || !b || url(v) !== url(v + 1)) continue;
    const kept = a.labels.filter(x => b.labels.includes(x)).length / (a.labels.length || 1); if (kept < .9) continue;   // another view, not this one filling up
    const grows = b.content - a.content >= 8, opens = a.disabled - b.disabled >= 3;
    if (opens && grows) out.push({ visit: v, why: (a.disabled - b.disabled) + ' controls are disabled here and usable on visit ' + (v + 1) + ', where more content appears' });
    else if (a.busy > b.busy && grows) out.push({ visit: v, why: 'it shows a loading marker, and its content appears on visit ' + (v + 1) });
  }
  return out;
}
const screenState = (html, s) => { const n = re => (html.match(re) || []).length; return { busy: n(/\saria-busy="true"/g) + n(/\srole="progressbar"/g) + n(/\sclass="(?:[^"]*[\s_-])?(?:spinner|skeleton|loader|loading)(?:[\s_-][^"]*)?"/gi), disabled: Math.max(n(/\saria-disabled="true"/g), n(/\sdisabled(?=[\s=>\/])/g)), content: s.items.filter(i => !i.source && i.reach !== 'scroll').length, labels: [...new Set(s.items.filter(i => !i.source && i.reach !== 'scroll' && i.label).map(i => i.label))] }; };
// what supports a visit's click: an editorial anchor of the recorder is a hint, a link or label match confirms it
function clickNote(c) {
  if (!c) return 'no reliable click';
  const e = c.evidence || [];
  return e.includes('recorded-click') ? 'recorded click' : e.some(x => /^(link-to|label-of)/.test(x)) ? 'click confirmed by its link or label' : 'source anchor only: check it on the picture';
}
const LIST = (l, n) => l.slice(0, n).map(x => '"' + String(x).slice(0, 60) + '"').join(', ') + (l.length > n ? ' +' + (l.length - n) : '');
// full: the complete brief (brief-full.md: also the rows further down, the content of the page, what appears next, the full-size
// picture of each visit); the default brief leaves these out, so the author's context stays small, and names brief-full.md
function render(ev, sig, products, pics, { full = false, shots = [] } = {}) {
  const CH = pics ? SC.changes(ev) : [], REL = pics ? SC.relations(ev) : [], LV = sig.states ? loadingVisits(ev, sig.states) : [];
  const valid = (v, id) => !!L_.itemOn(screenOf(ev, v), id), navOf = v => ((ev.transitions[v] || {}).candidates || [])[0], uniq = l => (l || []).filter((t, i) => t !== l[i - 1]).join(' / ');
  const V = sig.visits, cell = s => String(s || '').replace(/\s*\|\s*/g, ' / '), box = b => b ? b.w + '×' + b.h + ' at ' + b.x + ',' + b.y : '';
  const L = ['# Authoring brief (Reference Demo)', '',
    'Read with evidence.md (AUTHORING.md). Signals are proposals from the recording, not decisions. Say what each capability is and why it matters to a business; the audience watches, so never write instructions.', '',
    ...(full ? ['Complete brief: every row further down, the content of each page as a whole, the text that appears next, and the full-size picture of each visit.', ''] : pics ? ['More detail when a visit needs it: `brief-full.md` next to this file (rows further down, text that appears next, the full-size picture of each visit) and `factory.js evidence <id> --visits a-b`.', ''] : []),
    '## Journey at a glance', '', '| Visit | Screen | Click (candidate) | What changes |', '|---|---|---|---|'];
  for (const x of V) L.push('| ' + x.visit + ' | ' + cell(x.name).slice(0, 60) + (x.dialog.now ? ' · ' + x.dialog.now : '') + ' | ' + (x.recorded ? '#' + x.recorded.id + ' "' + cell(x.recorded.label).slice(0, 40) + '"' : '—') + ' | '
    + ([x.url_change ? 'opens another page' : '', x.dialog.next !== x.dialog.now ? (x.dialog.next ? 'opens "' + x.dialog.next + '"' : 'closes the dialog') : '', ...x.entered.map(e => e.field + ' = "' + e.value.slice(0, 40) + '"')].filter(Boolean).join('; ') || '—') + ' |');
  if (pics) L.push('', '## Screen pictures (read all of them before planning)', '', 'Outlined areas carry the capture ids you may explain; CLICK marks the source\'s click candidate. Two visits per picture.', '', ...pics.map((f, i) => '- visits ' + i * 2 + '–' + Math.min(V.length - 1, i * 2 + 1) + ': ' + f));
  const dup = CH.map((c, v) => c && c.same ? v : null).filter(v => v !== null);
  if (dup.length) L.push('', '- Visits that show the same screen as the visit before (candidates for `skip`): ' + dup.join(', '));
  const last = V.length - 1, settled = V.filter(x => x.hint === 'settled'), loading = V.filter(x => x.hint === 'transition' && x.visit < last && /loading/.test(x.why) && !LV.some(l => l.visit === x.visit));
  L.push('', '## Screen states', '');
  for (const x of settled) L.push('- Visit ' + x.visit + ' shows the settled result of visit ' + x.settled.from + ' (same page): explain the result here; its click target is #' + x.settled.target + '.');
  for (const l of LV) L.push('- Visit ' + l.visit + ' was captured while still loading: ' + l.why + '. Candidate for `skip` (AUTHORING-5): explain the result on visit ' + (l.visit + 1) + '; a click recorded here is not a reason to show it.');
  for (const x of V) if (x.recorded && !navOf(x.visit) && x.visit < last) L.push('- Visit ' + x.visit + ': the recorded click has no reliable target; leave `navigate` out (the presenter uses Next).');
  for (const x of loading) L.push('- Visit ' + x.visit + ': ' + x.why + '. Check the picture: if it is still loading, it is a candidate for `skip` (AUTHORING-5).');
  for (const x of V) for (const i of x.inferred) L.push('- Visit ' + x.visit + ': ' + i + '; the narration must not claim a click there.');
  if (!L[L.length - 1].startsWith('- ') && !settled.length && !loading.length && !LV.length && !V.some(x => x.inferred.length)) L.push('- no settled, loading or unexplained screen state found');
  const firstOf = new Map(); REL.forEach((r, v) => { if (r.sections) firstOf.set(v, r.sections); });
  if (REL.some((r, v) => firstOf.has(v) || r.alike.length)) {
    L.push('', '## How screens relate (facts from the layout; what they mean for the story is your judgement)', '');
    for (const [v, t] of firstOf) L.push('- Visit ' + v + ' opens a page with its own sections: ' + LIST(t, 8) + '.');
    for (let v = 0, done = new Set(); v < REL.length; v++) { if (done.has(v)) continue; const g = [v, ...REL.map((r, w) => r.alike.includes(v) ? w : -1).filter(w => w > v)]; if (g.length > 1) { g.forEach(w => done.add(w)); L.push('- Visits ' + g.join(', ') + ' show the same layout.'); } }
  }
  const marked = V.filter(x => x.marks);
  if (marked.length) L.push('', '## What the recording\'s author marked', '', 'What the author wants noticed: give it real priority, with your own judgement (AUTHORING-43).', '', ...marked.map(x => '- Visit ' + x.visit + ': ' + x.marks.map(m => L_.markText(m)).join('; ')));
  L.push('', '## Product concepts', '');
  if (!products.length) L.push('- none retained for what these screens show: ground the capabilities in the official documentation (PRODUCT-DOCS.md) and retain what is reusable');
  for (const p of products) L.push('### ' + p.title + ' (cite as `' + p.product + '/<id>` in `concepts` of chapters and capabilities)', '', ...CN.brief(p.product, p.ids), '');
  L.push('', '## Visits: accurate targets', '');
  for (const x of V) {
    L.push('### Visit ' + x.visit + ' · ' + (x.name || x.node) + (x.dialog.now ? ' · dialog "' + x.dialog.now + '"' : '') + (x.breadcrumb && x.breadcrumb.length ? ' · ' + uniq(x.breadcrumb) : ''));
    const ch = CH[x.visit]; if (ch && ch.url) L.push(ch.same ? '- Same screen as visit ' + (x.visit - 1) + '.' : '- Changed since visit ' + (x.visit - 1) + ': ' + [ch.added.length ? 'new ' + LIST(ch.added, 8) : '', ch.removed.length ? 'gone ' + LIST(ch.removed, 4) : ''].filter(Boolean).join('; '));
    if (!x.interaction && x.anchor && x.anchor.editable && !x.entered.length && x.visit < last) L.push('- An input is used here without a detected value: look at the next pictures; unless they show it, do not claim that something was typed.');
    if (x.recorded) {
      const a = x.anchor || {}, g = x.suggest || {};
      L.push('- Click: ' + clickNote(navOf(x.visit)) + ' · #' + x.recorded.id + ' "' + (a.label || x.recorded.label) + '"' + (navOf(x.visit) ? ' → `navigate` #' + navOf(x.visit).id : '') + (g.focus && g.focus !== g.target && valid(x.visit, g.focus) ? '; region #' + g.focus + ' (' + g.why + ')' : ''));
      if (a.chain && a.chain.slice(1, 6).some(c => valid(x.visit, c.id))) L.push('  - around it: ' + a.chain.slice(1, 6).filter(c => valid(x.visit, c.id)).slice(0, 3).map(c => '#' + c.id + ' ' + c.box.w + '×' + c.box.h + ' "' + c.text.slice(0, 40) + '"').join(' › '));
    } else if (x.interaction && x.why) L.push('- No click: ' + x.why + '.');
    else if (x.visit < last) L.push('- No recorded click (the evidence lists the navigation candidates, if any).');
    if (x.interaction && x.interaction.type && x.interaction.type !== 'click') L.push('- Done with: ' + x.interaction.type + (x.interaction.key ? ' ' + x.interaction.key : ''));
    if (x.interaction && x.interaction.arrived === 'tab') L.push('- This screen is in another browser tab than the visit before.');
    for (const m of x.marks || []) { const it = m.id && screenOf(ev, x.visit).items.find(i => i.id === String(m.id)), where = !it ? '' : /^(missing|hidden)$/.test(it.kind) ? ' (not visible on this screen: it cannot be highlighted here)' : it.reach === 'scroll' ? ' (below the visible area: the demo scrolls to it)' : '';
      L.push('- MARKED BY THE AUTHOR: ' + L_.markText(m) + where); }
    const main = screenOf(ev, x.visit).items.filter(i => /^(chart|table)$/.test(i.kind) && i.rect && i.rect.w * i.rect.h > 60000 && i.rect.y >= 0 && i.rect.y < 900);
    const ow = pics && screenOf(ev, x.visit).items.find(i => i.source === 'overview'), rows = pics ? screenOf(ev, x.visit).items.filter(i => i.source === 'row' && i.reach !== 'scroll') : [], lower = pics ? screenOf(ev, x.visit).items.filter(i => i.source === 'row' && i.reach === 'scroll') : [];
    if (ow && full) L.push('- Content of the page as a whole: #' + ow.id + ' ' + box(ow.rect));
    if (main.length) L.push('- Main content: ' + main.map(i => '#' + i.id + ' ' + i.kind + (i.label ? ' "' + cell(i.label).slice(0, 40) + '"' : '') + ' ' + box(i.rect)).join(', '));
    if (x.sections.length) L.push('- Titled sections worth explaining: ' + x.sections.map(s => '#' + s.id + ' "' + s.label + '" ' + box(s.box)).join(', '));
    const reg = pics ? screenOf(ev, x.visit).items.filter(i => i.source && !/^(signals|overview|row)$/.test(i.source)) : [];
    if (reg.length) L.push('- Other areas (groups, panels, lists): ' + reg.map(i => '#' + i.id + (i.source === 'group' ? ' group' : '') + ' "' + cell(i.label).slice(0, 50) + '" ' + box(i.rect)).join(', '));
    if (rows.length) L.push('- Table rows: ' + rows.slice(0, 14).map(i => '#' + i.id + ' "' + cell(i.label).slice(0, 44) + '"').join(', ') + (rows.length > 14 ? ' +' + (rows.length - 14) : ''));
    // the default brief: only the rows further down that this visit's click or marks use; the others are counted (brief-full.md)
    const used = new Set([x.recorded && x.recorded.id, ...(x.marks || []).map(m => m.id)].filter(Boolean).map(String)), lowerShown = full ? lower : lower.filter(i => used.has(String(i.id)));
    if (!full && lower.length > lowerShown.length) L.push('- ' + (lower.length - lowerShown.length) + ' more table rows further down (brief-full.md)');
    if (lowerShown.length) L.push('- Table rows further down (the demo scrolls to a row it explains): ' + lowerShown.slice(0, 14).map(i => '#' + i.id + ' "' + cell(i.label).slice(0, 44) + '"').join(', ') + (lowerShown.length > 14 ? ' +' + (lowerShown.length - 14) : ''));
    if (full && shots[x.visit]) L.push('- Full-size picture: ' + shots[x.visit]);
    if (full && x.newText.length) L.push('- Appears next: ' + x.newText.map(t => '"' + t.slice(0, 80) + '"').join(', '));
    L.push('');
  }
  return L.join('\n');
}
async function main(recording, intel) {
  const ev = loadJSON(path.join(intel, 'evidence.json')), flow = loadJSON(PATHS.internal(recording, 'flow.json')), steps = visitSteps(flow, ev);
  const nodes = [...new Set(ev.recorded_sequence.map(v => v.node_key))], file = n => PATHS.internal(recording, 'previews', n + '.html');
  const key = MEMO.key('demo-signals-4', ev.evidence_fingerprint, steps, nodes.map(n => MEMO.fileHash(file(n))));
  let sig = MEMO.get('demo-signals', key);
  // the screens packed (their stylesheets and embedded files not inlined, baseline content applied: T.readPacked); the text
  // functions read them as they read the full screens, and the renderer serves their pictures and fonts (capture/render.js)
  const html = new Map(), htmlOf = n => { if (!html.has(n)) { const c = T.readPacked(file(n)); html.set(n, c.head + c.html); } return html.get(n); };
  const src = { steps, nodes, html: htmlOf, entered: T.entered };
  // pictures and layout regions (derived data in the workspace cache), with the signals' scans in the same page loads: one per screen
  const dir = PATHS.cache('screens', path.basename(recording)), clicksOf = n => ev.recorded_sequence.map((v, i) => v.node_key === n ? ((ev.transitions[i] || {}).candidates || [])[0] : null).filter(Boolean).map(c => c.id);
  const seen = await M.time('brief render', () => SC.collect(nodes.map(n => ({ key: n, htmlHash: MEMO.fileHash(file(n)), html: () => htmlOf(n), viewport: ev.screens.find(s => s.node_key === n).viewport, items: ev.screens.find(s => s.node_key === n).items.filter(i => !i.source), clicks: clicksOf(n) })),
    { shots: path.join(dir, 'shots'), also: sig ? [] : A.renderJobs(SG.jobs(src, ev)) }));
  if (!sig) {
    sig = await M.time('brief signals', () => SG.collect(src, ev));   // its scans are cached by now
    sig.states = ev.recorded_sequence.map((r, v) => screenState(htmlOf(r.node_key), screenOf(ev, v)));
    sig.visits.forEach(v => { delete v.text; }); MEMO.put('demo-signals', key, sig);
  }
  fs.writeFileSync(path.join(intel, 'signals.json'), JSON.stringify({ ...sig, states: undefined }, null, 1));
  const added = addSections(ev, sig);
  if (SC.addRegions(ev, seen) + added) fs.writeFileSync(path.join(intel, 'evidence.json'), JSON.stringify(ev, null, 2) + '\n');
  // sheets of two visits at 1100 px (enough to read the screens and the ids; the full-size picture of each visit is in brief-full.md)
  const pics = await M.time('brief sheets', () => SC.sheets(ev.recorded_sequence.map((v, i) => ({ title: 'VISIT ' + i + ' · ' + (screenOf(ev, i).name || ''), jpeg: seen.get(v.node_key).shot })), dir, { width: 1100 }));
  const shots = ev.recorded_sequence.map(v => seen.get(v.node_key).file);
  const PR = require('../library/products.js'), own = PATHS.recordings('demos', path.basename(recording));   // `recording` may be its private copy
  const concepts = conceptsShown(ev, PR.services(path.basename(recording))), scope = () => '\n' + require('../platform/knowledge.js').scope(own, PR.of(own)) + '\n\n## Journey at a glance';
  const md = render(ev, sig, concepts, pics).replace('\n## Journey at a glance', scope);
  fs.writeFileSync(path.join(intel, 'brief.md'), md + '\n');
  fs.writeFileSync(path.join(intel, 'brief-full.md'), render(ev, sig, concepts, pics, { full: true, shots }).replace('\n## Journey at a glance', scope) + '\n');
  console.log('Authoring brief: ' + PATHS.relPath(path.join(intel, 'brief.md')) + ' (' + sig.visits.length + ' visits, ' + sig.visits.filter(v => v.recorded).length + ' recorded clicks, ' + Math.round(md.length / 1024) + ' KB)');
}
module.exports = { loadingVisits, screenState, visitSteps, conceptsShown, addSections, render };
if (require.main === module) {
  const a = process.argv.slice(2), val = k => { const i = a.indexOf('--' + k); return i < 0 ? null : path.resolve(a[i + 1]); };
  if (!val('recording') || !val('intel')) { console.error('ERROR: usage: brief.js --recording <dir> --intel <dir>'); process.exit(1); }
  main(val('recording'), val('intel')).catch(e => { console.error('ERROR: ' + (e && e.message || e)); process.exit(1); });
}
