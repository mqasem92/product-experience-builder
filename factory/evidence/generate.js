#!/usr/bin/env node
'use strict';
const PATHS = require('../platform/paths.js');

/**
 * Product Experience Builder — Reference generator (M05.1, deterministic)
 *
 * Validates an AI-authored story (story.json) and reference knowledge (knowledge.json) against the
 * extracted evidence, then writes a generated Reference Demo folder that the existing player, themes
 * and Studio use unchanged: _internal/flow.json + chapters.json (+ the original captures, copied), and
 * the reusable intelligence under _internal/intelligence/. Shared by both paths (evidence layer): the caller builds
 * the deliverable (a Reference Demo: factory.js reference --generate; a Guide Reference: guides/build-guide.js).
 *
 * Usage:
 *   node factory/evidence/generate.js --input <reference-dir> --intel <dir with evidence.json, story.json, knowledge.json>
 *                                  --output <generated-reference-dir>
 *
 *   --check   validate only (fast authoring loop): nothing is written
 *
 * Guarantees (violations stop generation): every recorded screen visit appears in order; explanation
 * targets exist on their screen; navigation targets only on the last step of a visit, only with recorded
 * evidence for that transition; no invented screens or transitions; original captures untouched.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const C = require('./lookup.js');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--no-build') { /* accepted for compatibility: generation never builds */ } else if (a === '--guide') args.guide = true; else if (a === '--check') args.check = true; else if (a.startsWith('--')) args[a.slice(2)] = process.argv[++i];
}
const die = m => { console.error('ERROR:', m); process.exit(1); };
if (!args.input || !args.intel || !args.output) die('usage: generate.js --input <reference-dir> --intel <dir> --output <dir>');
const src = path.resolve(args.input), intel = path.resolve(args.intel), out = path.resolve(args.output);
if (out === src || out.startsWith(PATHS.internal(src))) die('output must be a separate folder (originals stay unchanged)');
if (!fs.existsSync(PATHS.internal(src, 'previews'))) die('the recording ' + path.basename(src) + ' has no screens (archived?): factory.js recording restore ' + path.basename(src) + (args.guide ? '' : ' --demo'));
const readJSON = (f, what) => { try { return require('../platform/util.js').loadJSON(f, what); } catch (e) { die(e.message); } };
const sha = require('../platform/util.js').sha256;

const flow0 = readJSON(PATHS.internal(src, 'flow.json'));
const evidence = readJSON(path.join(intel, 'evidence.json'));
const story = readJSON(path.join(intel, 'story.json'));
const knowledge = readJSON(path.join(intel, 'knowledge.json'));

const bare = C.bare, noArea = new Set();
for (const c of story.chapters || []) for (const st of c.steps || []) {
  // one element, several (the first is the step's own, the others are highlighted with it) or, in a Reference Demo, explicitly none
  const ex = C.targets(st.explain); if (st.explain === null) noArea.add(st.id);
  st.explain = ex[0] || null; if (ex.length > 1) st.also = ex.slice(1);
  st.navigate = bare(st.navigate);
}
for (const sc of knowledge.screens || []) for (const kc of sc.key_content || []) kc.id = bare(kc.id);
for (const p of knowledge.personalization_opportunities || []) for (const w of p.where || []) w.id = bare(w.id);

const errors = [], warnings = [];
// the share of a table row that is shown: a row can be wider than its table, which scrolls sideways (the player counts only what
// the table shows; the recorded rect is the whole row). Other elements are not judged here.
const visibleShare = (node, x) => {
  const q = x.rect; let r = Infinity;
  if (x.kind === 'row') for (const c of itemsOf(node)) {
    if (c.id === x.id || c.reach === 'scroll' || !c.rect || !/^(section|table)$/.test(c.kind) || c.rect.x > q.x + 2 || c.rect.x + c.rect.w < q.x + 2 || c.rect.y > q.y + 2 || c.rect.y + c.rect.h < q.y + q.h - 2) continue;
    r = Math.min(r, c.rect.x + c.rect.w);
  }
  return Math.max(0, Math.min(q.x + q.w, r) - q.x) / Math.max(1, q.w);
};
const err = m => errors.push(m), warn = m => warnings.push(m);
if (evidence.source_flow_id !== flow0.id) die('evidence was extracted from another reference (' + evidence.source_flow_id + ')');
if (story.schema_name !== 'reference-story') err('story.json: schema_name must be reference-story');
if (knowledge.schema_name !== 'reference-knowledge') err('knowledge.json: schema_name must be reference-knowledge');
for (const [n, d] of [['story', story], ['knowledge', knowledge]]) if (d.evidence_fingerprint !== evidence.evidence_fingerprint) err(n + '.json was written for other evidence (' + d.evidence_fingerprint + '); re-author it from the current evidence');

const visits = evidence.recorded_sequence;
const screens = new Map(evidence.screens.map(s => [s.node_key, s]));
const itemsOf = node => screens.get(node).items;
const itemOf = (node, id) => C.itemOn(screens.get(node), id);
const trans = new Map(evidence.transitions.map(t => [t.from_run, t]));
// settled state (GUIDING.md 1.3): a visit without a recorded interaction may carry the previous visit's recorded control
// when that control is on its screen (a typed value has no click, so the recording attached the click to the screen before)
const REC = c => c.evidence.some(e => /^recorded-/.test(e));
const carriedOf = v => { const t = trans.get(v), tp = trans.get(v - 1); if (!t || !tp || t.candidates.some(REC)) return null;
  const c = tp.candidates.find(REC), id = c && C.twinOn(screens.get(visits[v - 1].node_key), c.id, screens.get(visits[v].node_key));   // ids differ per capture
  return id ? { ...c, id, evidence: ['carried-recorded-click'] } : null; };
// the visit plan of a Reference Demo (AUTHORING.md "Plan"): what each visit contributes; a skipped visit is declared with its reason
const plan = !args.guide && Array.isArray(knowledge.visits) ? new Map(knowledge.visits.map(v => [v.visit, v])) : null;
const skipped = new Set(plan ? [...plan.values()].filter(v => v.treatment === 'skip').map(v => v.visit) : []);
const nextShown = v => { let w = v + 1; while (skipped.has(w)) w++; return w; };
const sameOn = (v, id, w) => v === w ? id : C.twinOn(screens.get(visits[v].node_key), id, screens.get(visits[w].node_key));
// a visit before skipped ones may also use the click that leaves the last skipped one, when that control is on its screen
const viaSkipped = v => { const out = []; for (let k = v + 1; k < nextShown(v); k++) for (const c of (trans.get(k) || { candidates: [] }).candidates) { const id = sameOn(k, c.id, v); if (id && !out.some(x => x.id === id)) out.push({ ...c, id }); } return out; };
const candidatesOf = v => { const own = ownCandidates(v); return skipped.size ? [...own, ...viaSkipped(v).filter(c => !own.some(o => o.id === c.id))] : own; };
const ownCandidates = v => { const t = trans.get(v), cc = carriedOf(v); return t ? (cc ? [...t.candidates, cc] : t.candidates) : []; };

// ---- validate the story against the evidence ----
const steps = [];
(story.chapters || []).forEach((c, ci) => {
  if (!c.title) err('chapter ' + (ci + 1) + ' has no title');
  (c.steps || []).forEach(s => steps.push({ ...s, chapter: ci }));
  if (!(c.steps || []).length) err('chapter "' + c.title + '" has no steps');
});
if (!steps.length) die('story has no steps');
const ids = new Set();
let prev = -1;
steps.forEach((s, k) => {
  const where = 'step ' + (k + 1) + ' (' + s.id + ')';
  if (!s.id || ids.has(s.id)) err(where + ': id missing or duplicated'); ids.add(s.id);
  if (!Number.isInteger(s.visit) || s.visit < 0 || s.visit >= visits.length) { err(where + ': visit ' + s.visit + ' is not a recorded visit'); return; }
  if (s.visit < prev) err(where + ': goes back to visit ' + s.visit + ' (recorded order must be kept)');
  for (let v = prev + 1; v < s.visit; v++) if (!skipped.has(v)) err(where + ': skips visit ' + v + (args.guide ? '' : ' (the plan does not mark it "skip")'));
  if (skipped.has(s.visit)) err(where + ': visit ' + s.visit + ' is marked "skip" in the plan');
  if (args.guide && s.visit > prev + 1) err(where + ': skips visit ' + (prev + 1) + ' (every recorded screen visit must appear)');
  prev = Math.max(prev, s.visit);
  const node = visits[s.visit].node_key;
  if (!['MODAL', 'TOOLTIP', 'INVISIBLE'].includes(s.type)) err(where + ': type must be MODAL, TOOLTIP or INVISIBLE');
  if (!s.title) err(where + ': title missing'); else if (s.title.length > 70) warn(where + ': title longer than 70 characters');
  const words = C.wordCount(s.narration);
  if (s.type !== 'INVISIBLE' && !words) err(where + ': narration missing');
  for (const n of C.narrationNotes({ type: s.type, title: s.title, paras: s.narration }, { guide: args.guide })) warn(where + ': ' + n);   // NARRATION.md guidelines
  if (C.EMAIL.test((s.narration || []).join(' ') + s.title)) err(where + ': contains an e-mail address');
  if (s.type === 'TOOLTIP' && !s.explain && (args.guide || !noArea.has(s.id))) err(where + ': TOOLTIP needs an explanation target' + (args.guide ? '' : ' ("explain": null for a card without a highlight)'));
  if (args.guide && s.also) err(where + ': a guide step explains one element');
  if (s.type === 'TOOLTIP') for (const id of s.also || []) if (!itemOf(node, id)) err(where + ': explanation target #' + id + ' is not on screen ' + node);
  if (s.type === 'MODAL' && s.explain) warn(where + ': MODAL ignores its explanation target');
  if (s.explain && s.type !== 'MODAL' && !itemOf(node, s.explain)) err(where + ': explanation target #' + s.explain + ' is not on screen ' + node);
  if (s.type === 'INVISIBLE' && !s.navigate) err(where + ': INVISIBLE needs a navigation target');
});
for (let v = prev + 1; v < visits.length && skipped.has(v); v++) prev = v;
if (prev !== visits.length - 1) err('story ends at visit ' + prev + '; the recording continues to visit ' + (visits.length - 1));
// navigation targets: last step of a visit, with evidence for that transition
steps.forEach((s, k) => {
  if (!s.navigate) return;
  const where = 'step ' + (k + 1) + ' (' + s.id + ')';
  const lastOfVisit = !steps[k + 1] || steps[k + 1].visit !== s.visit;
  if (!lastOfVisit) { err(where + ': navigation target on a step that is not the last of its screen visit would skip explanations'); return; }
  const t = trans.get(s.visit);
  if (!t) { err(where + ': no next screen visit to navigate to'); return; }
  if (!candidatesOf(s.visit).some(c => c.id === String(s.navigate))) err(where + ': #' + s.navigate + ' is not a navigation candidate for visit ' + s.visit + ' → ' + (s.visit + 1));
});
for (const t of evidence.transitions) {
  const last = steps.filter(s => s.visit === t.from_run).pop();
  const best = t.candidates[0];
  if (last && !skipped.has(t.to_run) && !last.navigate && best?.confidence === 'high') warn('visit ' + t.from_run + ' → ' + t.to_run + ': high-confidence target #' + best.id + ' "' + best.label + '" not used (presenter gets no click cue)');
}
if (steps[0]?.type !== 'MODAL') warn('first step is not a MODAL introduction');
if (steps[steps.length - 1]?.type !== 'MODAL') warn('last step is not a MODAL summary');
// what the recording's author marked, per visit (docs/contracts/recording.md): the plan says what it means for the story (AUTHORING-43)
let at = 0;
const marked = args.guide ? [] : visits.map(v => { const n = v.recorded_steps || 1, marks = flow0.steps.slice(at, at + n).flatMap(s => s.marks || []); at += n; return { v, marks }; }).filter(x => x.marks.length);
for (const { v, marks } of marked) if (plan && !String((plan.get(v.run) || {}).intent || '').trim()) warn('visit ' + v.run + ': the author marked ' + marks.map(m => C.markText(m).slice(0, 120)).join('; ') + ': its plan entry does not say how that is used, or why not ("intent", AUTHORING-43)');
// a reachable mark (on screen, partly or by scrolling) that no step highlights, itself or through its own area: the plan gives
// the evidence for that; being off screen is not a reason (AUTHORING-43, the same classification as the review: REVIEW-11)
const lit = run => steps.filter(s => s.visit === run).flatMap(s => [...C.targets(s.explain), ...C.targets(s.also)]);
for (const { v, marks } of marked) {
  const sc = screens.get(v.node_key), items = (sc && sc.items) || [], clicks = steps.filter(s => s.visit === v.run).map(s => s.navigate).filter(Boolean);
  const later = []; for (let w = v.run + 1; visits[w] && screens.get(visits[w].node_key)?.url_path === sc?.url_path; w++) later.push({ screen: screens.get(visits[w].node_key), ids: lit(w) });
  for (const m of marks) {
    const r = m.id ? C.markReach(items.find(i => i.id === String(m.id))) : null;
    if (r && r !== 'hidden' && !C.markUse(m, lit(v.run), clicks, sc, later)) warn('visit ' + v.run + ': the author marked ' + C.markText(m).slice(0, 90) + (r === 'scroll' ? ' (reachable by scrolling)' : r === 'partial' ? ' (partly visible)' : '') + ' and no step highlights it or its own area: highlight it, or give in "intent" the evidence for using it otherwise; being off screen is not a reason (AUTHORING-43)');
  }
}
// Reference Demos: the plan, the required artifacts and the story's shape (AUTHORING.md)
if (!args.guide) {
  if (!plan) err('knowledge.json has no visit plan ("visits"): plan before writing (AUTHORING.md "Plan")');
  else for (const v of visits) {
    const p = plan.get(v.run), own = steps.filter(s => s.visit === v.run);
    if (!p) { err('plan: visit ' + v.run + ' is missing'); continue; }
    if (!['explain', 'silent', 'skip'].includes(p.treatment)) { err('plan: visit ' + v.run + ': treatment must be explain, silent or skip'); continue; }
    if (!p.purpose) err('plan: visit ' + v.run + ' has no purpose');
    if (p.treatment !== 'explain' && !p.reason) err('plan: visit ' + v.run + ' is ' + p.treatment + ' without a reason');
    if (p.treatment === 'silent' && own.some(s => s.type !== 'INVISIBLE')) err('plan: visit ' + v.run + ' is silent, but its steps explain something');
    if (p.treatment === 'explain' && own.length && own.every(s => s.type === 'INVISIBLE')) err('plan: visit ' + v.run + ' is explained, but its steps are silent');
  }
  if ((knowledge.data_findings || []).some(f => f.kind === 'private' && f.status === 'applied') && ![PATHS.internal(src, 'private-map.json'), PATHS.internal(out, 'content-map.json')].some(f => fs.existsSync(f))) err('data_findings say private names are masked, but there is no private map (AUTHORING-21)');
  if (!fs.existsSync(path.join(intel, 'product-docs.md'))) err('product-docs.md is missing (PRODUCT-DOCS-13)');
  for (const c of knowledge.capabilities || []) if (!(c.grounding || []).length) warn('capability "' + c.name + '" names no grounding (the screen or a source)');
  const said = new Set(steps.filter(s => s.type === 'TOOLTIP').map(s => s.id));
  for (const c of knowledge.capabilities || []) if (c.role === 'essential' && !(c.steps || []).some(id => said.has(id))) warn('capability "' + c.name + '" is essential, but no step explains it');
  // silence is for clicks, not for screens (AUTHORING-5): silent steps on a page not shown before, or beside a product switch (NARRATION-20)
  const pageOf = v => { const sc = visits[v] && screens.get(visits[v].node_key); return sc ? (sc.url_path || '') + '|' + (sc.name || '') : ''; }, productOf = s => s && story.chapters[s.chapter].product;
  const shownPages = new Set(), fresh = [], switches = [];
  steps.forEach((s, k) => {
    const first = !k || steps[k - 1].visit !== s.visit, t = trans.get(s.visit - 1), isNew = first && t && t.same_url === false && !shownPages.has(pageOf(s.visit));
    shownPages.add(pageOf(s.visit));
    if (s.type !== 'INVISIBLE') return;
    if ([steps[k - 1], steps[k + 1]].some(o => productOf(o) && productOf(s) && productOf(o) !== productOf(s))) switches.push(s.id); else if (isNew) fresh.push(s.id);
  });
  if (switches.length) warn('silent beside a product switch: ' + switches.join(', ') + ': is the move explained (NARRATION-20)?');
  if (fresh.length) warn('silent on a page not shown before: ' + fresh.join(', ') + ': would the audience ask what it is or why we are here (AUTHORING-5)?');
  steps.forEach((s, k) => {
    const where = 'step ' + (k + 1) + ' (' + s.id + ')', node = visits[s.visit] && visits[s.visit].node_key, it = node && s.explain ? itemOf(node, s.explain) : null;
    if (s.type === 'MODAL' && k > 0 && k < steps.length - 1) warn(where + ': a full-screen message inside the demo interrupts it (the chapter title already shows)');
    if (!it || s.type !== 'TOOLTIP') return;
    const vp = screens.get(node).viewport || { width: 1728, height: 929 };
    const boxes = [s.explain, ...(s.also || [])].map(id => itemOf(node, id)).filter(Boolean).map(x => x.rect);
    // in view in the player (its test, runtime/player/demo-runtime.js visible(): more than half of the element, not clipped by its panel, is in the window)
    for (const [n, id] of [s.explain, ...(s.also || [])].entries()) { const x = itemOf(node, id); if (!x || !x.rect) continue;
      if (x.reach === 'partial') continue;   // starts on screen; the player scrolls the rest in
      if (x.reach === 'scroll') { if (n && it.reach !== 'scroll' && x.rect.y + Math.min(x.rect.h, 60) > vp.height) warn(where + ': #' + id + ' is below the visible part of the screen (' + Math.round(x.rect.y) + ' of ' + vp.height + '): the player scrolls to it only while #' + s.explain + ' stays in view'); continue; }
      const share = visibleShare(node, x);
      if (share <= .5) warn(where + ': #' + id + ' would not be in view in the player (its table shows ' + Math.round(100 * share) + '% of this row): explain the table or a part of the row that is shown');
    }
    const top = Math.min(...boxes.map(r => r.y)), low = Math.max(...boxes.map(r => r.y + Math.min(r.h, 60)));   // the start of each element is enough
    if (s.also && low - top > .85 * vp.height) warn(where + ': its highlighted elements are too far apart to be seen together');
    // a highlight over much of the screen is right only when the words are about all of it (AUTHORING-42)
    const cut = (a, n, m) => Math.max(0, Math.min(a + n, m) - Math.max(a, 0)), share = boxes.reduce((t, r) => t + cut(r.x, r.w, vp.width) * cut(r.y, r.h, vp.height), 0) / (vp.width * vp.height);
    if (share > .35) {
      const inside = (r, q) => r.x >= q.x - 4 && r.y >= q.y - 4 && r.x + r.w <= q.x + q.w + 4 && r.y + r.h <= q.y + q.h + 4, size = r => r.w * r.h / (vp.width * vp.height);
      const less = itemsOf(node).filter((i, n, l) => /^(section|chart|table)$/.test(i.kind) && i.rect && i.reach !== 'scroll' && boxes.some(q => inside(i.rect, q)) && size(i.rect) > .04 && size(i.rect) < share * .7 && l.findIndex(x => x.id === i.id) === n).sort((a, b) => size(b.rect) - size(a.rect)).slice(0, 3);
      warn(where + ': its highlight covers ' + Math.min(100, Math.round(100 * share)) + '% of the screen: keep it only if the words are about all of that' + (less.length ? '; smaller areas in it: ' + less.map(i => '#' + i.id + ' "' + String(i.label || i.kind).slice(0, 30) + '" ' + Math.round(100 * size(i.rect)) + '%').join(', ') : ''));
    }
    if (!s.also && /^(button|link|tab|input|nav|element)$/.test(it.kind) && it.rect.w * it.rect.h < 0.004 * vp.width * vp.height) warn(where + ': explains a small control (' + it.rect.w + '×' + it.rect.h + '): is it the point itself?');
    const q = steps.slice(0, k).reverse().find(x => x.type === 'TOOLTIP' && x.explain), qi = q && visits[q.visit] && itemOf(visits[q.visit].node_key, q.explain);
    if (qi && String(s.also || '') === String(q.also || '') && qi.kind === it.kind && (qi.label || '') === (it.label || '') && Math.abs(qi.rect.x - it.rect.x) + Math.abs(qi.rect.y - it.rect.y) < 12) warn(where + ': explains the same area as ' + q.id + ' (merge, unless the point and the visible state differ)');
  });
}
// knowledge references
for (const c of knowledge.capabilities || []) for (const sid of c.steps || []) if (!ids.has(sid)) warn('knowledge capability "' + c.name + '" refers to unknown step ' + sid);
for (const sc of knowledge.screens || []) {
  if (!screens.has(sc.node_key)) { err('knowledge screen ' + sc.node_key + ' is not a captured screen'); continue; }
  for (const kc of sc.key_content || []) if (!itemOf(sc.node_key, kc.id)) warn('knowledge key content #' + kc.id + ' not on screen ' + sc.node_key);
}
for (const p of knowledge.personalization_opportunities || []) for (const w of p.where || []) if (!screens.has(w.node_key) || !itemOf(w.node_key, w.id)) warn('personalization "' + p.label + '": #' + w.id + ' not on screen ' + w.node_key);

if (errors.length) { console.error('Story rejected (' + errors.length + ' problem' + (errors.length > 1 ? 's' : '') + '):\n  - ' + errors.join('\n  - ')); if (warnings.length) console.error('Warnings:\n  - ' + warnings.join('\n  - ')); process.exit(1); }

// stable chapter identity and product concepts (demos; docs/contracts/addressing.md): optional in stories written before Phase 2B
if (!args.guide) { const seen = new Set(); for (const c of story.chapters || []) { if (c.id && seen.has(c.id)) { console.error('Story rejected: chapter id ' + c.id + ' is used twice'); process.exit(1); } seen.add(c.id); if (!c.id) warnings.push('chapter "' + c.title + '" has no id (a stable kebab-case id lets other experiences link to it)'); } }
if (args.check) { console.log((args.guide ? 'Check passed: ' : 'Structure valid (not a quality judgement): ') + steps.length + ' steps · ' + (story.chapters || []).length + ' chapters · ' + (visits.length - skipped.size) + ' visits shown' + (skipped.size ? ', ' + skipped.size + ' skipped by the plan' : '') + (warnings.length ? '\nWarnings (' + warnings.length + '):\n  - ' + warnings.join('\n  - ') : '\nWarnings: none')); process.exit(0); }
// ---- beacon placement: on the target's edge, where it covers the least text ----
const PREF = C.BEACON_PREF;
const beaconPosition = (node, item) => C.beaconPosition(screens.get(node), item);

// ---- generated flow (stable ids derived from the story's step ids) ----
const caps = readJSON(PATHS.internal(src, 'captures-manifest.json'));
const capId = new Map(caps.captures.map(c => [c.node_key, c.id]));
const storyHash = sha(JSON.stringify(story)).slice(0, 16);
const gid = (p, s) => p + '-' + sha(flow0.id + ':' + s).slice(0, 20);
const sel = (node, item) => C.selectorFor(screens.get(node), item);
const tiptap = paras => JSON.stringify(C.tiptapDoc(paras));
const positions = {};
const flow = {
  schema_version: flow0.schema_version, schema_name: flow0.schema_name,
  id: flow0.id + '-ref', title: story.title || flow0.title,
  source_fingerprint: sha(evidence.evidence_fingerprint + storyHash).slice(0, 32),
  settings: flow0.settings,
  generated: { by: 'factory/intel/generate.js', from_reference: evidence.reference, source_flow_id: flow0.id, evidence_fingerprint: evidence.evidence_fingerprint, story_fingerprint: storyHash, mode: evidence.mode },
  steps: steps.map((s, k) => {
    const node = visits[s.visit].node_key;
    const ex = s.explain && s.type !== 'MODAL' ? itemOf(node, s.explain) : null;
    const nav = s.navigate ? itemOf(node, s.navigate) : null;
    const beacons = [];
    if (nav) {
      const pos = s.beacon_position && PREF.includes(s.beacon_position) ? s.beacon_position : beaconPosition(node, nav);
      positions[pos] = (positions[pos] || 0) + 1;
      beacons.push({ id: gid('gb', s.id), selector: sel(node, nav), actions: [{ type: 'next' }], show_highlight: false, hide_beacon: false, ...(pos !== 'center' ? { beacon_position: pos } : {}) });
    }
    return {
      id: gid('gs', s.id), order: k, capture_id: capId.get(node) || 'cap-' + node, node_key: node,
      title: s.title, appearance: s.type, narration: [{ language: 'en', content: tiptap(s.narration) }],
      selector: ex ? C.selectorFor(screens.get(node), ex, (s.also || []).map(id => itemOf(node, id))) : null, beacons, settings: { backdrop: !!s.spotlight && !!ex }, patches: [],
    };
  }),
};
const chapterStarts = []; let n = 0;
(story.chapters || []).forEach(c => { chapterStarts.push({ ...(!args.guide && c.id ? { id: c.id } : {}), title: c.title, from_step: n + 1, ...(!args.guide && c.product ? { product: c.product } : {}), ...(!args.guide && (c.concepts || []).length ? { concepts: c.concepts } : {}) }); n += c.steps.length; });

// ---- reusable reference knowledge: AI semantics + deterministic facts ----
// with skipped visits, a transition joins the visits that are shown
const shownTransitions = !skipped.size ? evidence.transitions : visits.map(v => v.run).filter(v => !skipped.has(v)).map(v => ({ v, w: nextShown(v) })).filter(x => x.w < visits.length).map(({ v, w }) => w === v + 1 ? trans.get(v) : { from: visits[v].node_key, to: visits[w].node_key, from_run: v, to_run: w, same_url: Array.from({ length: w - v }, (_, i) => trans.get(v + i)).every(t => t && t.same_url), candidates: candidatesOf(v) });
const used = (from_run, s) => s && s.navigate ? String(s.navigate) : null;
const transitions = shownTransitions.map(t => {
  const last = steps.filter(s => s.visit === t.from_run).pop();
  const chosen = used(t.from_run, last);
  const c = candidatesOf(t.from_run).find(x => x.id === chosen);
  return { from: t.from, to: t.to, from_visit: t.from_run, to_visit: t.to_run, in_page: t.same_url, navigation_target: c ? { id: c.id, label: c.label, kind: c.kind, confidence: c.confidence, evidence: c.evidence } : null, fallback: c ? null : 'next', candidates: t.candidates.length };
});
const refKnowledge = {
  ...knowledge, schema_name: 'reference-knowledge', schema_version: '1',
  reference: evidence.reference, generated_flow_id: flow.id, source_flow_id: flow0.id, source_fingerprint: flow0.source_fingerprint || null,
  evidence_fingerprint: evidence.evidence_fingerprint, story_fingerprint: storyHash, mode: evidence.mode,
  recorded_sequence: visits.map(v => ({ visit: v.run, node_key: v.node_key, screen: screens.get(v.node_key).name, steps: steps.filter(s => s.visit === v.run).map(s => s.id) })),
  transitions,
  ...(marked.length ? { author_intent: marked.map(({ v, marks }) => ({ visit: v.run, node_key: v.node_key, marks, intent: (plan && plan.get(v.run) || {}).intent || null, steps: steps.filter(s => s.visit === v.run && s.type !== 'INVISIBLE').map(s => s.id) })) } : {}),   // inherited by customer demos
  chapters: (story.chapters || []).map(c => ({ id: c.id, title: c.title, ...((c.concepts || []).length ? { concepts: c.concepts } : {}), steps: c.steps.map(s => s.id) })),
};

// ---- write the generated reference (originals untouched; captures copied) ----
const oi = PATHS.internal(out);
fs.mkdirSync(path.join(oi, 'previews'), { recursive: true });
fs.mkdirSync(path.join(oi, 'intelligence'), { recursive: true });
const srcPreviews = PATHS.internal(src, 'previews');
if (args.guide) {
  for (const f of fs.readdirSync(srcPreviews)) fs.copyFileSync(path.join(srcPreviews, f), path.join(oi, 'previews', f));
  // skeleton previews (packed screen store): their parts resolve through the same pointer (factory/platform/store.js)
  if (fs.existsSync(PATHS.internal(src, 'parts.json'))) fs.copyFileSync(PATHS.internal(src, 'parts.json'), path.join(oi, 'parts.json'));
} else {
  // a Reference Demo owns its screens (packed store, verified): it never needs the recording again
  const r = require('../platform/store.js').packPreviews(oi, srcPreviews);
  console.log('Screens: ' + r.screens + (r.reused ? ' unchanged in' : ' packed into') + ' the reference\'s own store (' + r.parts + ' shared parts)');
}
fs.copyFileSync(PATHS.internal(src, 'captures-manifest.json'), path.join(oi, 'captures-manifest.json'));
if (!args.guide && fs.existsSync(PATHS.internal(src, 'private-map.json'))) fs.copyFileSync(PATHS.internal(src, 'private-map.json'), path.join(oi, 'private-map.json'));   // what was replaced (checked in the built page)
fs.writeFileSync(path.join(oi, 'flow.json'), JSON.stringify(flow, null, 1));
fs.writeFileSync(path.join(out, 'chapters.json'), JSON.stringify({ note: 'Generated from story.json (factory/evidence/generate.js). from_step is 1-based.', chapters: chapterStarts }, null, 2));
for (const f of ['evidence.json', 'evidence.md', 'story.json', 'knowledge.json']) if (path.resolve(intel, f) !== path.resolve(oi, 'intelligence', f)) fs.copyFileSync(path.join(intel, f), path.join(oi, 'intelligence', f));
fs.writeFileSync(path.join(oi, 'intelligence', 'reference-knowledge.json'), JSON.stringify(refKnowledge, null, 1));

// ---- report ----
const types = steps.reduce((a, s) => ((a[s.type] = (a[s.type] || 0) + 1), a), {});
const words = steps.map(s => C.wordCount(s.narration));
const navUsed = transitions.filter(t => t.navigation_target);
const agree = navUsed.filter(t => t.navigation_target.evidence.some(e => e.startsWith('recorded'))).length;
const report = [
  '# Generation report — ' + evidence.reference, '',
  '- Generated flow: `' + flow.id + '` · ' + flow.steps.length + ' steps · ' + chapterStarts.length + ' chapters · ' + visits.length + ' recorded screen visits' + (skipped.size ? ' (' + skipped.size + ' skipped by the plan)' : ' covered') + ' (' + screens.size + ' screens)',
  '- Evidence: ' + evidence.mode + ' · fingerprint `' + evidence.evidence_fingerprint + '` · story `' + storyHash + '`',
  '- Step types: ' + Object.entries(types).map(([k, v]) => k + ' ' + v).join(', '),
  '- Explanation targets: ' + steps.filter(s => s.explain && s.type !== 'MODAL').length + ' · spotlight on ' + steps.filter(s => s.spotlight).length,
  '- Navigation beacons: ' + navUsed.length + ' of ' + transitions.length + ' transitions (' + agree + ' match the recorded interaction; others by link/label evidence) · Next fallback on ' + (transitions.length - navUsed.length) + ' · positions ' + Object.entries(positions).map(([k, v]) => k + ' ' + v).join(', '),
  '- Narration: ' + Math.min(...words) + '–' + Math.max(...words) + ' words per step (median ' + words.slice().sort((a, b) => a - b)[Math.floor(words.length / 2)] + ')',
  '', '## Transitions', '',
  ...transitions.map(t => '- visit ' + t.from_visit + ' → ' + t.to_visit + ': ' + (t.navigation_target ? '#' + t.navigation_target.id + ' "' + t.navigation_target.label + '" (' + t.navigation_target.confidence + ': ' + t.navigation_target.evidence.join('+') + ')' : 'Next (' + (t.candidates ? 'candidate not used' : 'no reliable target') + ')')),
  '', '## Warnings', '', ...(warnings.length ? warnings.map(w => '- ' + w) : ['- none']), '',
];
fs.writeFileSync(path.join(oi, 'intelligence', 'generation-report.md'), report.join('\n'));
console.log(report.slice(2, 8).join('\n'));
if (warnings.length) console.log('Warnings: ' + warnings.length + ' (see _internal/intelligence/generation-report.md)');
console.log('Generated reference: ' + path.relative(process.cwd(), out));
