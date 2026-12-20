'use strict';
/**
 * Product Experience Builder — Guide composition, C3: the shared business context of a guide (deterministic part).
 * Guide path only (docs/history/GUIDE-COMPOSITION-PLAN.md, factory/standards/guides/COMPOSITION.md 7); it never calls the customer demo
 * workflow. It reuses the shared text engine (content/text.js), the shared customer research (the customer's profile), and
 * the Guide Reference validation (build-guide.js prepare), which re-runs every check on the personalized screens.
 *
 * <output>/_internal/context/context.json (guide-context v1, written by the AI) names one business world: a scenario
 * and assets with stable ids. Each asset maps the references' baseline sample values to its context values. From it the
 * Factory derives, per reference and only in memory:
 *   - an overlay content map applied after the reference's own maps (learner screens only; evidence and pins unchanged),
 *     with each baseline entry's own scope and match (typed prefixes follow the value they are typed into);
 *   - a derived story and learner layer: sample values substituted in instructions, examples, content choices and
 *     learning content, then the context's explicit rewrites (examples, learning content, a short scenario note);
 *   - the guide-level checks: one identity per asset, no baseline value left on screens or in learner text, every
 *     displayed baseline value bound or kept, lengths, scenario text.
 * References are never written. A guide without context.json keeps its references' baseline worlds (decision 1).
 *
 *   pack(v, dir)              writes _internal/context/context-pack.md (the AI's compact input; no evidence, no screens)
 *   load(dir)                 reads context.json (null when absent)
 *   check(c, refs, v)         schema and cross-reference checks → { E, W }
 *   derive(c, ref)            one reference's overlay { map, story, guide, key, translate, pairs, subs, shown }
 *   pairs(c, ref)             the values in effect for a task: its task_values first, then the global values
 *   continuity(c, segs, comp) duplicate display, entity plan links and text claims (context tier) → { E, W }
 *   worldValues(c)            the global values a customer guide adds to the customer world (never task_values)
 *   screenCheck(c, seg, d)    leftovers on that reference's learner screens → { E, W, shown }
 *   textCheck(c, seg, d)      leftovers in its learner text → { E, W }
 *   reportText(...)           _internal/context/report.md
 */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const PATHS = require('../platform/paths.js'), T = require('../content/text.js'), WR = require('../content/writing.js'), MEMO = require('../platform/memo.js'), BC = require('../content/business-content.js');

const { readJSON } = require('../platform/util.js');
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const esc = require('../platform/util.js').reEscape;
const wordRe = s => new RegExp(T.bounded(String(s)), 'u');
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const kept = c => c.chosen === c.recorded || /\(kept\)\s*$/i.test(c.chosen || '');
const chosenOf = c => kept(c) ? String(c.recorded) : String(c.chosen);
const ID = /^[a-z][a-z0-9-]*:[a-z0-9]+(-[a-z0-9]+)*$/;
const REFRESH_DAYS = 90;    // a customer profile older than this is offered for refresh (COMPOSITION.md 7)

const dirOf = out => PATHS.internal(out, 'context');
const fileOf = out => path.join(dirOf(out), 'context.json');
const load = out => fs.existsSync(fileOf(out)) ? readJSON(fileOf(out)) || { unreadable: true } : null;

// ---- a reference's baseline sample content (what its own maps put on the learner screens) ----
function baseline(refPath) {
  const I = PATHS.internal(PATHS.resolveStored(refPath)), src = readJSON(path.join(I, 'source.json')) || {};
  const cm = require('../content/world.js').referenceMap(I, src) || {}, pm = (src.maps || []).filter(m => m.private).map(m => readJSON(path.join(I, m.file))).filter(Boolean);
  const by = new Map(), lib = readJSON(path.join(I, 'library.json')) || {}, world = require('../content/world.js').load(src.recording) || {};
  const products = [...new Set([...require('../content/world.js').products(world), ...(Array.isArray(lib.creates) ? lib.creates.map(x => String(x).split('/')[0]) : [])].filter(Boolean))];
  // occ: where the value comes from on the recorded screens (a recorded string, with its screens, or an element's screen)
  const add = (value, o) => { const v = String(value || '').trim(); if (!v) return; const e = by.get(v) || { value: v, assets: new Set(), match: 'exact', screens: new Set(), unscoped: false, sources: new Set(), occ: [] };
    if (o.asset) e.assets.add(o.asset); if (o.type) e.type = o.type; if (o.naming && !e.naming) e.naming = o.naming; if (o.match !== 'exact') e.match = 'words'; if (o.screens) o.screens.forEach(s => e.screens.add(s)); else e.unscoped = true; e.sources.add(o.source); e.occ.push(o.occ); by.set(v, e); };
  const WD = require('../content/world.js');
  for (const e of cm.entities || []) if (e.to !== undefined && (e.from !== e.to || (e.world && e.asset))) add(e.to, { asset: e.asset, type: e.type, naming: WD.namingOf(e, products), match: e.match, screens: e.screens, source: 'content map', occ: { from: String(e.from), screens: e.screens || null } });
  for (const e of cm.elements || []) add(e.to, { match: 'exact', screens: [e.node_key], source: 'field or element', occ: { node: e.node_key } });
  for (const m of pm) for (const e of m.entities || []) add(e.to, { match: e.match, screens: e.screens, source: 'people and organizations', occ: { from: String(e.from), screens: e.screens || null } });
  return { I, src, products, creates: lib.creates, entries: [...by.values()], guide: readJSON(path.join(I, 'guide.json')) || {}, story: readJSON(path.join(I, 'story.json')) || {} };
}
// the recording world's business values kept as recorded (they show unchanged on the learner screens)
function worldKeep(recording) {
  const w = require('../content/world.js').load(recording);
  // a keep entry is one value or a list of short values ("Example Org, Jordan Lee, JL"); a sentence stays whole (T.keepEntry: one rule)
  const parts = k => { const e = T.keepEntry(k); return !e ? [] : e.items.length ? e.items : [e.text]; };
  return ((w && w.keep) || []).filter(k => k.class === 'business').flatMap(parts).map(s => s.trim()).filter(s => s.length >= 2);
}

// ---- tell-tale terms of a recording's general world (world.json "terms": its industry and organization names) ----
// In a guide with a context, a term of another world left on a learner screen or in learner text is a remnant or a
// hybrid ("Insurance Travel Agency"), whatever produced it: an unmapped string, a partial replacement or a kept value.
// Not checked for the base recording (its world is kept) or where the context's own values or keep list use the word.
function tellTale(c, recording) {
  if (!c || (c.base && recording === c.base)) return [];
  const w = require('../content/world.js').load(recording), own = [...allTo(c), ...keptTexts(c), String((c.scenario || {}).organization || '')].join(' | ');
  // F1: a term also counts inside technical names (TWIN_CUSTOMER, dw_twinPines): their parts are read as words too
  const parts = s => String(s).replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  return ((w && w.terms) || []).filter(x => String(x).length >= 3 && !wordRe(x).test(own)).map(x => { const R = new RegExp(wordRe(x).source, 'iu'); return { term: x, re: { test: s => R.test(s) || R.test(parts(s)) } }; });
}

// ---- learner-visible text of a story or guide: every string except identifiers, evidence links and settings ----
// fn(text, where, isValue) returns the new text (isValue: a whole value such as an example, matched as a whole first)
const NOT_TEXT = new Set(['id', 'node_key', 'explain', 'anchor', 'focus', 'click', 'role', 'kind', 'field', 'recorded', 'chosen', 'evidence_fingerprint', 'story_fingerprint',
  'schema_name', 'schema_version', 'appearance', 'ui', 'depends_on', 'match', 'mode', 'source', 'product', 'reference', 'step', 'steps_ref', 'theme', 'on_result', 'url', 'icon']);
const VALUE_KEYS = new Set(['example', 'examples']);
function walkText(o, fn, skip = [], where = '') {
  if (!o || typeof o !== 'object') return o;
  for (const [k, v] of Object.entries(o)) {
    if (NOT_TEXT.has(k) || skip.includes(k)) continue;
    const w = (o.id ? o.id + ' ' : where) + k, val = VALUE_KEYS.has(k);
    if (typeof v === 'string') o[k] = fn(v, w, val);
    else if (Array.isArray(v)) o[k] = v.map(x => typeof x === 'string' ? fn(x, w, val) : (walkText(x, fn, skip, w + ' '), x));
    else if (v && typeof v === 'object') walkText(v, fn, skip, w + ' ');
  }
  return o;
}

// ---- the value pairs of a context (baseline value → context value), with their asset ----
// GLC C: without a task, the global values (applied to every task; recorded in the customer world). For a task, its
// task_values first (scope: that reference), then the global values of the other baseline strings.
const refKey = r => norm(r).replace(/\/$/, '');
const scoped = (a, ref) => { const k = Object.keys(a.task_values || {}).find(x => refKey(x) === refKey(ref)); return k ? a.task_values[k] || {} : {}; };
function pairs(c, ref) {
  const out = [], own = new Set();
  if (ref) for (const a of c.assets || []) for (const [from, to] of Object.entries(scoped(a, ref))) if (!own.has(from)) { own.add(from); out.push({ from: String(from), to: String(to), asset: a.id, scope: refKey(ref) }); }
  for (const a of c.assets || []) for (const [from, to] of Object.entries(a.values || {})) if (!own.has(from)) out.push({ from: String(from), to: String(to), asset: a.id });
  return out;
}
const taskValues = c => (c.assets || []).flatMap(a => Object.entries(a.task_values || {}).flatMap(([ref, vals]) => Object.entries(vals || {}).map(([from, to]) => ({ from: String(from), to: String(to), asset: a.id, scope: refKey(ref) }))));
const allTo = c => [...pairs(c), ...taskValues(c)].map(p => p.to);   // every context value (a baseline value inside one is not a leftover)
const worldValues = c => (c.assets || []).flatMap(a => Object.entries(a.values || {}).map(([value, to]) => ({ value, to, asset: a.id, type: a.type })));
const keptTexts = c => new Set((c.keep || []).flatMap(T.keepTexts).map(norm));   // a typed list keeps each item (L-191)

// ---- one reference's overlay: map, derived story and learner layer ----
// GLC: edits = the output's task edits (guides/outputs.js): its own story / learner layer replaces the reference's here
// ---- where a string can occur on a task's recorded screens (GLC C) ----
// The raw screen text test of the learner screen cache (guide.js screenOccurs, memoized per screen bytes and text
// engine in .cache/guide-screens/occurs-*.json, shared with it). at(text) → the screens it occurs on, or null when a
// screen of the task is not in the reference's store (unknown: never an error, always kept in the validation key).
const sha256 = require('../platform/util.js').sha256;
let TEXT_ENGINE = null;
function rawIndex(refPath) {
  const G = require('./guide.js'), ST = require('../platform/store.js');
  let ctx, store; try { ctx = G.loadSource(PATHS.resolveStored(refPath), { write: false }); store = ST.open(ctx.storeDir); } catch { return null; }
  TEXT_ENGINE = TEXT_ENGINE || sha256(fs.readFileSync(require.resolve('../content/text.js'), 'utf8'));
  const CACHE = PATHS.cache('guide-screens'), have = ctx.nodes.filter(n => store.has(n)), partial = have.length < ctx.nodes.length;
  fs.mkdirSync(CACHE, { recursive: true });
  const occ = new Map(have.map(n => [n, G.screenOccurs([], n, () => { const k = store.skeleton(n); return ST.isSkeleton(k) ? k.slice(ST.HEAD.length) : k; }, path.join(CACHE, 'occurs-' + sha256(store.sha(n) + TEXT_ENGINE) + '.json'))]));
  // shows(node, text): the text is a whole displayed string on that recorded screen: the strict test
  // a candidate duplicate is confirmed with (the occurrence test above is a substring of the screen's bytes)
  const disp = new Map(), shows = (n, v) => { if (!disp.has(n)) { const mk = MEMO.key('raw-display-strings', store.sha(n)), m = MEMO.get('raw-display-strings', mk); if (m) { disp.set(n, m); } else { const k = store.skeleton(n), h = ST.isSkeleton(k) ? k.slice(ST.HEAD.length) : k;
    disp.set(n, T.strings(h).filter(e => [...e.kinds].some(x => /^(text|value|title|aria-label|placeholder|alt)$/.test(x))).map(e => e.text)); MEMO.put('raw-display-strings', mk, disp.get(n)); } }
    return disp.get(n).some(t => t === v || T.truncOf(v, t)); };   // a whole displayed string: a name in a list, not a word inside a label
  return { at: v => { const r = have.filter(n => occ.get(n)(v)); return r.length || !partial ? r : null; }, shows, save: () => occ.forEach(o => o.save()) };
}
// the screens of the task a baseline value (or a recorded value kept) is shown on: [] not shown, null unknown
function nodesOf(e, v, idx) {
  if (!idx) return null;
  const s = new Set(); let unknown = false;
  for (const o of e ? e.occ : [{ from: v, screens: null }]) {
    if (o.node) { s.add(o.node); continue; }
    const at = idx.at(o.from); if (at === null) { unknown = true; continue; }
    for (const n of at) if (!o.screens || o.screens.includes(n)) s.add(n);
  }
  return s.size ? [...s] : unknown ? null : [];
}
// the values whose overlay entry can change the task: shown (or unknown), inside another value a map puts on the
// screens (maps chain), or always kept (people: their e-mail forms are generated)
function effectiveFroms(P, shown, outs, always = new Set()) {
  return new Set(P.filter(p => { const n = shown.get(p.from); return always.has(p.from) || n === null || n === undefined || n.length || outs.some(x => x !== p.from && x.includes(p.from)); }).map(p => p.from));
}

function derive(c, refPath, edits) {
  const B = baseline(refPath), P = pairs(c, refPath), have = new Map(P.map(p => [p.from, p]));
  const ents = [], subs = [], derived = [];
  // a typed prefix of a mapped value ("Tw" while typing "Twin Pines …") follows the value it is typed into
  for (const e of B.entries) if (!have.has(e.value) && e.value.length <= 12 && !keptTexts(c).has(norm(e.value))) {   // a kept value stays as it is
    const sameAsset = p => { const f = B.entries.find(x => x.value === p.from); return !e.assets.size || !f || !f.assets.size || [...f.assets].some(a => e.assets.has(a)); };   // baseline ids of both values
    const full = P.filter(p => p.from.length > e.value.length && p.from.startsWith(e.value) && sameAsset(p)).sort((x, y) => x.from.length - y.from.length)[0];
    if (full) { const to = full.to.slice(0, e.value.length).trimEnd() || full.to.slice(0, 1); have.set(e.value, { from: e.value, to, asset: full.asset, prefix: full.from }); derived.push({ from: e.value, to, of: full.from }); }
  }
  for (const p of have.values()) {
    const e = B.entries.find(x => x.value === p.from);
    ents.push(e ? { kind: 'context', from: p.from, to: p.to, match: e.match, ...(e.unscoped ? {} : { screens: [...e.screens] }), asset: p.asset }
      : { kind: 'context', from: p.from, to: p.to, match: 'words', asset: p.asset });   // a recorded value the reference kept: wherever it is shown
  }
  // the reference's own maps already replaced every e-mail address: this overlay must not reset them to the default one
  const map = { entities: ents, ...((B.src.maps || []).length ? { email: false } : {}) };
  // learner text: whole-word substitution of the sample values (3+ characters; short avatars and prefixes stay screen-only)
  const textPairs = [...have.values()].filter(p => p.from.length >= 3 && !p.prefix).sort((x, y) => y.from.length - x.from.length);
  const re = textPairs.length ? new RegExp('(?<![\\p{L}\\p{N}_])(' + textPairs.map(p => esc(p.from)).join('|') + ')(?![\\p{L}\\p{N}_])', 'gu') : null;
  const byFrom = new Map(textPairs.map(p => [p.from, p]));
  // values as a whole (an example item, a choice, each part of a list such as "HR, Human Capital, HC") match exactly,
  // whatever their length; prose matches whole words of 3+ characters (short avatars and prefixes stay screen-only)
  const exact = new Map([...have.values()].filter(p => !p.prefix).map(p => [p.from, p.to]));
  const whole = s => exact.has(s.trim()) ? exact.get(s.trim()) : s.includes(', ') && s.split(', ').every(x => x.trim()) ? s.split(', ').map(x => exact.get(x.trim()) || (re ? x.replace(re, m => byFrom.get(m).to) : x)).join(', ') : null;
  const sub = (s, where, value) => { if (typeof s !== 'string') return s; const w = value ? whole(s) : null; const r = w != null ? w : re ? s.replace(re, m => byFrom.get(m).to) : s; if (r !== s) subs.push({ where, before: s, after: r }); return r; };
  const story = JSON.parse(JSON.stringify((edits && edits.story) || B.story)), guide = JSON.parse(JSON.stringify((edits && edits.guide) || B.guide));
  // F1: every learner-visible field of the story and the guide (titles, instructions, learning content, examples, goal,
  // outcome, achievements, next steps, prerequisites, objectives, group texts, …), not a list of known fields
  walkText(story, (s, where, value) => sub(s, where, value));
  walkText(guide, (s, where, value) => sub(s, where, value), ['content_choices']);
  for (const ch of guide.content_choices || []) {
    for (const k of ['why', 'behavior', 'note']) if (typeof ch[k] === 'string') ch[k] = sub(ch[k], 'choice ' + ch.field + ' ' + k);
    const before = chosenOf(ch), p = have.get(before) || have.get(String(ch.recorded));
    let after = p ? p.to : sub(before, 'choice ' + ch.field, true);
    if (after !== before) {
      ch.chosen = after; if (p) subs.push({ where: 'choice ' + ch.field, before, after });
      ch.why = String(ch.why || '') + ' · guide context: ' + (p ? p.asset : 'substituted');
      if (ch.kind === 'option' && !/\S{3,}/.test(ch.behavior || '')) ch.behavior = 'Guide context: the same recorded option, shown under its context name; the list, the fields and the dialogs are unchanged.';
    }
  }
  // explicit rewrites of the context (examples, learning content, a short scenario note)
  const rewrites = [];
  for (const t of (c.text || []).filter(t => norm(t.reference) === norm(refPath))) {
    const g = (guide.steps || {})[t.step]; if (!g) continue;
    if (t.example != null) { g.example = t.example; rewrites.push(t.step + ' example'); }
    if (t.learn) { g.learn = t.learn; rewrites.push(t.step + ' learning'); }
    if (t.note) { g.learn = (g.learn ? g.learn.trimEnd() + '\n\n' : '') + t.note; rewrites.push(t.step + ' note'); }
  }
  // option lists of the evidence (recorded labels) read as the learner sees them: every non-private map, unscoped
  const cm = readJSON(path.join(B.I, 'content-map.json')) || {}, strip = m => ({ entities: (m.entities || []).map(({ screens, ...e }) => e) });
  const translate = s => T.personalizeText(T.personalizeText(String(s), strip(cm)), strip(map));
  // GLC C: the validation key holds this task's effective bindings only (its task_values and the global values that can
  // occur on its screens, plus the derived learner layer), so a value bound for another task does not re-validate it
  const idx = rawIndex(refPath), byV = new Map(B.entries.map(e => [e.value, e])), shown = new Map();
  for (const p of have.values()) shown.set(p.from, nodesOf(byV.get(p.from), p.from, idx));
  if (idx) idx.save();
  const eff = effectiveFroms([...have.values()], shown, B.entries.map(e => e.value), new Set(B.entries.filter(e => e.sources.has('people and organizations')).map(e => e.value)));
  const key = sha(JSON.stringify({ map: { entities: ents.filter(e => eff.has(e.from)) }, story, guide }));
  // displayed(v): the screens where the value's recorded source is a displayed string (confirms a candidate duplicate)
  const displayed = v => { const n = shown.get(v); if (!idx || !n || !n.length) return n; const e = byV.get(v);
    return n.filter(x => (e ? e.occ : [{ from: v }]).some(o => o.node ? o.node === x : idx.shows(x, o.from))); };
  // visible(v): the same for any baseline value, bound or not
  const visible = v => { if (!shown.has(v)) shown.set(v, nodesOf(byV.get(v), v, idx)); return displayed(v); };
  return { map, story, guide, key, translate, pairs: [...have.values()], shown, displayed, visible, subs, rewrites, derived, baseline: B };
}

// ---- context.json checks (schema, sequence, one identity per asset, scenario text) ----
function check(c, seq, v) {
  const E = [], W = [];
  if (!c || c.unreadable) return { E: ['context.json is not readable JSON (COMPOSITION.md 7)'], W };
  if (c.schema_name !== 'guide-context' || c.schema_version !== '1') E.push('schema_name must be "guide-context", schema_version "1"');
  const cust = v.cust;
  if (cust && c.customer !== cust.slug) E.push('customer: "' + cust.slug + '" (the plan is for ' + cust.name + ')');
  if (!cust && c.customer) E.push('customer: null (a generic guide)');
  const sc = c.scenario || {};
  if (!String(sc.organization || '').trim() || !String(sc.summary || '').trim()) E.push('scenario: organization and summary are required');
  if (cust) {   // customer-inspired, never customer-represented (COMPOSITION-50, CUSTOMER-DEMO-88): no text the guide shows names the customer
    const IN = require('../content/inspired.js'), skip = new Set(['customer', 'sources', 'from', 'base', 'value']);
    const texts = (o, where) => (typeof o === 'string' ? [{ where, text: o }] : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, x]) => (!Array.isArray(o) && skip.has(k) ? [] : texts(x, where + (Array.isArray(o) ? '[' + k + ']' : '.' + k)))) : []);
    for (const h of IN.find(texts(c, 'context'), IN.names({ name: cust.name, aliases: cust.aliases, slug: cust.slug }))) E.push(h.where + ': "' + h.text + '" shows the customer\'s name (describe the organization by its kind; name records by what they are)');
  }
  if (sc.summary && (words(sc.summary) > 60 || WR.sentenceCount(sc.summary) > 3)) W.push('scenario.summary: at most about three sentences');
  const recs = [...new Set(seq.map(s => s.recording))];
  if (c.base != null && !recs.includes(c.base)) E.push('base: one of the guide\'s recordings (' + recs.join(', ') + ') or null');
  if (cust && c.base) W.push('base: a customer guide normally rebinds every displayed baseline value (base keeps a recording\'s world as it is)');
  if (cust && !(c.sources || []).length) E.push('sources: a customer context cites its research (' + PATHS.relPath(PATHS.customers(cust.slug, 'customer.json')) + ')');
  const ids = new Set(), froms = new Map(), seqPaths = seq.map(s => s.path), hintAll = hints(seq), hintOf = new Map();
  for (const [k, a] of (Array.isArray(c.assets) ? c.assets : []).entries()) {
    const w = 'assets[' + k + '] ' + (a.id || '');
    if (!ID.test(a.id || '')) E.push(w + ': id "type:kebab-name" is required (a stable identity, e.g. "domain:permits-licensing")');
    else if (ids.has(a.id)) E.push(w + ': id used twice'); else ids.add(a.id);
    if (a.id && a.type && a.id.split(':')[0] !== a.type) E.push(w + ': type "' + a.type + '" differs from its id prefix');
    if (!String(a.name || '').trim()) E.push(w + ': name is required');
    if (a.naming !== undefined && !BC.NAMINGS.includes(a.naming)) E.push(w + ': naming is "business", "technical" or "code" (BUSINESS-CONTENT-14)');
    const vals = Object.entries(a.values || {}).map(([from, to]) => [from, to, null]);
    // GLC C: task_values apply to one task (one identity per value in that task; checked with that task's fields)
    for (const [ref, tv] of Object.entries(a.task_values || {})) { const s = seq.find(x => x.path === refKey(ref));
      if (!s) { E.push(w + ': task_values reference ' + ref + ' is not in the guide'); continue; }
      for (const [from, to] of Object.entries(tv || {})) vals.push([from, to, s]); }
    if (!vals.length) E.push(w + ': values { "<baseline value>": "<context value>" } are required');
    for (const [from, to, task] of vals) {
      const hint = task ? hintOf.get(task.path) || hintOf.set(task.path, hints([task])).get(task.path) : hintAll, k = task ? task.path + '|' + from : from, at = task ? ' in ' + task.path : '';
      if (!String(to).trim()) E.push(w + ': "' + from + '" maps to an empty value' + at);
      if (from === to) W.push(w + ': "' + from + '" maps to itself (list it in keep instead)');
      // a guide-wide value of a kept text contradicts the keep list; a task's own value (task_values) is the documented exception for that task
      else if (!task && keptTexts(c).has(norm(from))) E.push(w + ': "' + from + '" is kept (keep) and mapped for the whole guide: decide which (remove the value or the keep item), or map it only in the task that needs it (task_values)');
      // a global value is substituted as a whole word in every task: inside a kept text ("Branch" in "Branch Network") it
      // rewrites what the keep list protects. Scope it to the task that shows it (task_values).
      if (!task) { const re = new RegExp('(^|[^A-Za-z0-9])' + String(from).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9])', 'i');
        const hit = (c.keep || []).flatMap(T.keepTexts).find(t => t.toLowerCase() !== String(from).toLowerCase() && re.test(t));
        if (hit) W.push(w + ': the global value "' + from + '" is part of the kept text "' + hit + '" and would be replaced inside it in every task: put it in task_values for the task that shows it'); }
      if (froms.has(k) && froms.get(k) !== a.id) E.push('"' + from + '" belongs to ' + froms.get(k) + ' and ' + a.id + ': one identity per value' + (task ? ' in this task (' + task.path + ')' : '')); froms.set(k, a.id);
      // screen values are business content ("recorded when the payment is confirmed" is fine); the making-of rule
      // applies to the learner text (notes, leads, composition), not to values
      // a typed value is also the step's example (at most 160 characters): caught here, before the slower task validation
      if (hint.has(from) && !/people/.test(hint.get(from)) && String(to).length > 160) E.push(w + ': "' + String(to).slice(0, 50) + '…" is typed by the learner and shown as the example: at most 160 characters (' + String(to).length + ')');
      // business content quality (BUSINESS-CONTENT.md): the field the value fills decides what it must say and its length
      const r = BC.role(from, hint.get(from)), q = BC.lint(to, { role: r, type: a.type, name: a.name });
      q.errors.forEach(x => E.push(w + ': ' + r + ' "' + String(to).slice(0, 70) + '" ' + x + ' (BUSINESS-CONTENT.md)'));
      q.warnings.forEach(x => W.push(w + ': ' + r + ' "' + String(to).slice(0, 70) + '" ' + x));
      // name form by naming class (BUSINESS-CONTENT-14): the class the baseline value inherits from its world asset, or the asset's own
      // declaration for its name; people (fictional names and usernames) are not named assets
      if (!/people/.test(hint.get(from) || '') && a.type !== 'person') { const nf = BC.nameForm(to, { from, naming: hint.naming.get(from) || (r === 'name' ? a.naming : null) });
        nf.errors.forEach(x => E.push(w + ': ' + x + at)); nf.warnings.forEach(x => W.push(w + ': ' + x + at)); }
      const typed = hint.has(from) && !/people/.test(hint.get(from)), fields = [...(hint.all.get(from) || [])], bud = Math.min(BC.budget(r, from, typed), ...fields.map(fl => BC.budget(BC.role(from, fl), from, typed)));
      if (from.length >= 4 && to.length > bud) W.push(w + ': "' + String(to).slice(0, 60) + '…" is long for a ' + r + at + ' (' + to.length + ' characters; budget about ' + Math.round(bud) + '; the layout is fixed)' + (!task && fields.length > 1 ? '; it fills ' + fields.length + ' fields (' + fields.join(', ') + '): the narrowest decides, or give that task its own value in task_values' : ''));
    }
    for (const [k, x] of [['parent', a.parent], ...(a.relates || []).map(r => ['relates', r])]) if (x != null && (x === a.id || !(c.assets || []).some(b => b.id === x))) E.push(w + ': ' + k + ' "' + x + '" is not an asset of this context' + (x === a.id ? ' (itself)' : '') + ' (the entity plan links asset ids)');
    if (a.relates != null && !Array.isArray(a.relates)) E.push(w + ': relates is a list of asset ids');
    if (!/^(person|organization|comment)$/.test(a.type || '') && !String(a.purpose || '').trim()) E.push(w + ': purpose is required: one sentence on why the organization has this asset (BUSINESS-CONTENT.md, method 1)');
    for (const b of a.binds || []) { if (b.reference && !seqPaths.includes(norm(b.reference).replace(/\/$/, ''))) E.push(w + ': binds reference ' + b.reference + ', which is not in the guide'); if (b.asset && !ID.test(b.asset)) E.push(w + ': binds asset "' + b.asset + '" is not an asset id'); }
  }
  if (!(c.assets || []).length) E.push('assets: at least one');
  // context values never resemble the private data the references replace (a real name or username, also as part of a
  // fictional one: a recorded family name inside a fictional username); words of 5+ letters, and usernames without their first initial
  const priv = new Set();
  for (const s of seq) { const I = PATHS.internal(PATHS.resolveStored(s.path)), src = readJSON(path.join(I, 'source.json')) || {};
    for (const m of (src.maps || []).filter(m => m.private)) for (const e of ((readJSON(path.join(I, m.file)) || {}).entities || []))
      for (const w of String(e.from || '').replace(/@\S+/g, '').split(/[^\p{L}]+/u)) if (w.length >= 5) { priv.add(w.toLowerCase()); if (w === w.toLowerCase() && w.length >= 7) priv.add(w.slice(1)); } }   // e-mail domains are not people; a username without its initial counts from 6 letters (F1)
  // a parent chain without a cycle (domain → subdomain → term)
  for (const a of c.assets || []) { const seen = new Set([a.id]); let p = a.parent; while (p) { if (seen.has(p)) { E.push('assets ' + a.id + ': its parent chain loops (' + [...seen, p].join(' → ') + ')'); break; } seen.add(p); p = ((c.assets || []).find(b => b.id === p) || {}).parent; } }
  for (const a of c.assets || []) for (const to of [...Object.values(a.values || {}), ...taskValues({ assets: [a] }).map(p => p.to)]) { const t = String(to).toLowerCase(), hit = [...priv].find(w => t.includes(w));
    if (hit) E.push('assets ' + a.id + ': "' + to + '" resembles private data replaced in the references (choose another fictional value)'); }
  for (const p of (c.scenario && c.scenario.personas) || []) { const t = String(p.name || '').toLowerCase(); if ([...priv].some(w => t.includes(w))) E.push('scenario.personas: "' + p.name + '" resembles private data replaced in the references'); }
  for (const [k, t] of (c.text || []).entries()) {
    const w = 'text[' + k + '] (' + (t.reference || '?') + ' ' + (t.step || '?') + ')', s = seq.find(x => x.path === norm(t.reference).replace(/\/$/, ''));
    if (!s) { E.push(w + ': reference is not in the guide'); continue; }
    const g = readJSON(PATHS.internal(PATHS.resolveStored(s.path), 'guide.json')) || {};
    if (!(g.steps || {})[t.step]) E.push(w + ': unknown step');
    if (t.example == null && !t.learn && !t.note) E.push(w + ': give example, learn or note');
    if (t.note && (words(t.note) > 45 || WR.sentenceCount(t.note) > 2)) E.push(w + ': note is one or two short sentences (at most 45 words)');
    if (t.note && /\*\*/.test(t.note)) E.push(w + ': write the note without bold (it adds scenario meaning, not a control)');
    for (const x of [t.note, t.learn].filter(Boolean)) if (WR.MAKING.test(x)) E.push(w + ': narrates how the guide was made');
  }
  for (const [k, t] of (c.tasks || []).entries()) {
    const w = 'tasks[' + k + '] (' + (t.reference || '?') + ')';
    if (!seqPaths.includes(norm(t.reference).replace(/\/$/, ''))) E.push(w + ': reference is not in the guide');
    if (words(t.lead) < 6 || words(t.lead) > 45 || WR.sentenceCount(t.lead) > 2) E.push(w + ': lead is one or two short sentences, 6–45 words (the task\'s scenario framing)');
    if (t.lead && WR.MAKING.test(t.lead)) E.push(w + ': lead narrates how the guide was made');
  }
  for (const i of c.independent || []) if (!seqPaths.includes(refKey(i.reference)) || words(i.why) < 4) E.push('independent: { reference: a task of the guide, why: the reason it cannot be joined }');
  if (!Array.isArray(c.limits)) W.push('limits: list what the context could not personalize (an empty list when nothing)');
  return { E, W };
}

// the field each baseline value fills, from the references: a content choice's field label (Name, Description, Alias
// Names, …), or "people and organizations" for the private map's fictional names; otherwise the value's own shape
function hints(seq) {
  const h = new Map(); h.all = new Map(); h.naming = new Map();   // naming: the naming class each baseline value inherits from its world asset (BUSINESS-CONTENT-14)   // all: every field a value fills (a value shared by fields gets the smallest budget)
  for (const s of seq) { const B = baseline(s.path);
    for (const e of B.entries) { if (e.sources.has('people and organizations')) h.set(e.value, 'people and organizations'); if (e.naming && !h.naming.has(e.value)) h.naming.set(e.value, e.naming); }
    for (const c of B.guide.content_choices || []) { const v = chosenOf(c); if (v && !h.has(v)) h.set(v, c.field); for (const p of v.includes(', ') ? v.split(', ') : []) if (!h.has(p)) h.set(p, c.field);
      for (const x of [v, ...(v.includes(', ') ? v.split(', ') : [])]) if (x) (h.all.get(x) || h.all.set(x, new Set()).get(x)).add(c.field); } }
  return h;
}

// cross-reference completeness: an asset id bound in one reference is bound wherever it appears; every displayed
// baseline value is bound, kept, or part of the base recording's world (checked on the screens below)
function bindCheck(c, segs) {
  const E = [], W = [], P = new Set(pairs(c).map(p => p.from));
  const boundIds = new Set((c.assets || []).flatMap(a => (a.binds || []).map(b => b.asset).filter(Boolean)));
  // a value of a bound asset id is required only where the learner sees it (screenCheck, on the displayed values); map
  // values that no screen of the task shows (the pack lists them as not shown) need none
  return { E, W, boundIds, P };
}

// ---- scenario continuity (GLC C; context tier: no rendering) ----
// What a task creates and selects, from its content choices and the data that describes them: the recording world's asset
// identities and the product's concepts (asset types and their screen labels). No product or field name is known here.
// asset: the context asset in effect there · base: the baseline identity · type: the concept (asset type).
const single = w => w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
const label = s => norm(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map(single).join(' ');
function assetTypes(B) {   // label → concept id, from the concepts of the task's products
  if (B.types) return B.types;
  const m = new Map(), cs = (B.products || []).flatMap(p => ((require('../knowledge/concepts.js').load(p) || {}).concepts || []).filter(x => x.kind === 'asset-type'));
  const add = (l, id) => { const k = label(l); if (k && !m.has(k)) m.set(k, id); };
  for (const x of cs) for (const l of [x.id.split(':')[1], x.name, ...(x.native || [])]) add(l, x.id);
  for (const x of cs) add(x.id.split(/[:-]/).pop(), x.id);   // the short form asset ids use ("term:" for a business term)
  return (B.types = m);
}
// the asset type a label ends with ("Related business term" → business term; "Role Name" → role; "Policy Type" → none)
function labelType(B, s) { const m = assetTypes(B), w = label(s).replace(/ name$/, '').split(' '); for (let k = 0; k < w.length; k++) { const id = m.get(w.slice(k).join(' ')); if (id) return id; } return null; }
const typeOfId = (B, id) => id ? labelType(B, String(id).split(':')[0]) || String(id).split(':')[0] : null;
function roles(d, c) {
  const B = d.baseline, ch = (B.guide.content_choices || []).filter(x => x.kind !== 'display'), entry = v => B.entries.find(x => x.value === v);
  const bound = base => base ? ((c && c.assets) || []).find(a => a.id === base || (a.binds || []).some(b => b.asset === base && !b.reference)) : null;
  const one = x => { const value = chosenOf(x), e = entry(value), base = e ? [...e.assets][0] || null : null, p = d.pairs.find(q => q.from === value), k = p ? null : bound(base);
    return { field: x.field, value, shown: p ? p.to : value, asset: p ? p.asset : k ? k.id : null, base, type: (e && e.type) || (base ? typeOfId(B, base) : labelType(B, x.field) || typeOfId(B, p && p.asset)) }; };
  const isName = x => /(^|\s)name$/i.test(x.field || ''), meta = B.creates;
  // created: the identity the learner types most fields of, one of them a name
  const typed = ch.filter(x => !/option|setting/.test(x.kind || '')).map(x => ({ ...one(x), name: isName(x) })), by = new Map();
  for (const t of typed) { const k = t.asset || t.base; if (k) (by.get(k) || by.set(k, []).get(k)).push(t); }
  const own = [...by.values()].filter(g => g.some(t => t.name)).sort((x, y) => y.length - x.length)[0];
  const n = (own || typed).find(t => /^name$/i.test(t.field)) || (own || typed).find(t => t.name);
  const creates = n && meta !== 'not-applicable' ? { ...n, type: (Array.isArray(meta) && meta.length === 1 ? meta[0].split('/').pop() : null) || n.type } : null;
  const selects = ch.filter(x => /option|setting/.test(x.kind || '')).map(x => ({ ...one(x), link: /parent/i.test(x.field || '') ? 'parent' : 'relates' }))
    .filter(x => (x.asset || x.base || x.type) && !(creates && ((x.asset && x.asset === creates.asset) || (x.base && x.base === creates.base))));
  return { creates, selects };
}
// the tasks that build on each other: a later task chooses an asset of the type an earlier task creates. joined: it is
// the same asset there. One entry per earlier asset type and later task.
function dependencies(R) {
  const out = [];
  R.forEach((r, t) => { for (const type of new Set(r.selects.map(x => x.type).filter(Boolean))) {
    const from = R.slice(0, t).map((q, s) => ({ s, k: q.creates })).filter(q => q.k && q.k.type === type), xs = r.selects.filter(x => x.type === type);
    if (!from.length) continue;
    const same = (x, k) => x.asset || k.asset ? x.asset === k.asset : x.base || k.base ? x.base === k.base : norm(x.shown) === norm(k.shown);
    out.push({ type, from: from.map(q => q.s), to: t, created: from.map(q => q.k), selected: xs, joined: xs.some(x => from.some(q => same(x, q.k) && norm(x.shown) === norm(q.k.shown))) });
  } });
  return out;
}
// text that claims a link to an earlier task's asset ("the term you created", "created earlier")
// The nouns: the first products' asset types, plus every asset type of the guide's own entity plan (any product: "account",
// "opportunity" …), so a new product needs no change here. One optional qualifier word ("business term", "glossary domain").
const CLAIM_NOUNS = ['domain', 'subdomain', 'term', 'policy', 'system', String.raw`data\s?set`];
const claimRe = (types = []) => new RegExp(String.raw`\b(?:the|this|that|your)\s+((?:business\s+|glossary\s+)?(?:` + [...new Set([...CLAIM_NOUNS,
  ...types.filter(x => /^[a-z][a-z0-9-]*$/.test(x)).map(x => x.replace(/-/g, String.raw`[\s-]?`))])].join('|')
  + String.raw`))\s+(?:that\s+)?you\s+(?:just\s+|have\s+|already\s+)*(?:created|defined|added|set up|made|built)\b|\b(?:created|defined|added)\s+(?:it\s+)?(?:earlier|before|in the (?:previous|last|first) task)\b`, 'i');
const CLAIM = claimRe();
// segs: [{ ref, d }] in guide order (d: derive()); comp: composition.json (transitions) or null
// collection: independent guides (COMPOSITION-76): nothing joins them, so only the display checks apply
function continuity(c, segs, comp, collection) {
  const E = [], W = [], A = new Map((c.assets || []).map(a => [a.id, a])), typeOf = id => String(id || '').split(':')[0];
  const planned = (c.assets || []).some(a => a.parent || (a.relates || []).length), R = segs.map(s => roles(s.d, c));
  const shownAs = (d, v) => { const p = d.pairs.find(x => x.from === v); return '"' + (p ? p.to : v) + '"' + (p ? ' (' + p.asset + ')' : ' (not bound)'); };
  segs.forEach((s, t) => {
    // (a) two different baseline strings shown in this task under one name of the same type: a duplicate in its lists
    const g = new Map();
    for (const p of s.d.pairs) { const n = s.d.shown && s.d.shown.get(p.from), ty = typeOf(p.asset); if (p.prefix || !n || !n.length || /^(person|organization|comment)$/.test(ty)) continue; const k = ty + '|' + norm(p.to); (g.get(k) || g.set(k, []).get(k)).push({ p, n }); }
    const ids = v => (s.d.baseline.entries.find(e => e.value === v) || { assets: new Set() }).assets;
    for (const xs of g.values()) dup: for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
      const a = xs[i], b = xs[j], ia = ids(a.p.from), ib = ids(b.p.from);
      if (a.p.from === b.p.from || [...ia].some(x => ib.has(x))) continue;   // two forms of one recorded asset may share a name
      // confirm on the displayed strings (a substring of the screen bytes is only a candidate)
      if (s.d.displayed) { a.n = s.d.displayed(a.p.from) || []; b.n = s.d.displayed(b.p.from) || []; if (!a.n.length || !b.n.length) continue; }
      const both = a.n.find(n => b.n.includes(n));
      E.push(s.ref + ': "' + a.p.from + '" and "' + b.p.from + '" are both shown in this task' + (both ? ' (e.g. together on ' + both + ')' : '') + ' and both display as "' + a.p.to + '" (' + typeOf(a.p.asset) + '): two assets under one name. Give one of them another name, or a task-scoped value (task_values) where the global binding collides (COMPOSITION.md 7)');
      break dup;
    }
    // … or under the name of a baseline asset the context leaves as it is
    for (const p of s.d.pairs) { const n = s.d.shown && s.d.shown.get(p.from); if (!s.d.visible || p.prefix || !n || !n.length || /^(person|organization|comment)$/.test(typeOf(p.asset))) continue;
      const e = s.d.baseline.entries.find(x => norm(x.value) === norm(p.to) && x.assets.size && !s.d.pairs.some(q => q.from === x.value) && ![...x.assets].some(i => ids(p.from).has(i)) && typeOfId(s.d.baseline, [...x.assets][0]) === typeOfId(s.d.baseline, p.asset));
      const a = e && s.d.displayed(p.from), b = e && s.d.visible(e.value);
      if (a && b && a.length && b.length) E.push(s.ref + ': "' + p.from + '" displays as "' + p.to + '", the name of another asset this task shows (' + [...e.assets][0] + '): give one of them another name in this task (task_values)'); }
    // (b) the entity plan: the parent or related asset a task chooses is the planned one of the asset it creates
    const r = R[t], C = r.creates && r.creates.asset && A.get(r.creates.asset);
    if (C) for (const x of r.selects) {
      // a choice of another type than the planned one is another field of the task, not a broken link
      const typed = x.type && [C.parent, ...(C.relates || [])].filter(Boolean).map(i => typeOfId(s.d.baseline, i)); if (typed && typed.length && !typed.includes(x.type)) continue;
      const plan = x.link === 'parent' ? (C.parent ? [C.parent] : null) : ((C.relates || []).length ? C.relates : null);
      if (plan && !plan.includes(x.asset)) E.push(s.ref + ': the plan ' + (x.link === 'parent' ? 'makes ' + C.id + ' a child of ' + C.parent : 'relates ' + C.id + ' to ' + plan.join(', ')) + ', but this task chooses ' + x.field + ' ' + shownAs(s.d, x.value) + ': bind that value to the planned asset in this task (task_values), or change the plan and keep the tasks independent');
      else if (!plan && planned && x.asset && A.has(x.asset)) W.push(s.ref + ': this task links ' + C.id + ' to ' + x.asset + ' (' + x.field + '), which the entity plan does not list: add it as ' + x.link + ', or keep the assets independent');
    }
    // (d) time: what a later task creates must not be on this task's screens yet
    if (!collection && s.d.visible) for (let l = t + 1; l < segs.length; l++) { const K = R[l].creates; if (!K || (!K.asset && !K.base) || R.slice(0, t + 1).some(q => q.creates && (K.asset ? q.creates.asset === K.asset : q.creates.base === K.base))) continue;
      const early = [...new Set([...s.d.pairs.filter(p => K.asset && p.asset === K.asset && !p.prefix && (s.d.displayed(p.from) || []).length).map(p => p.to), ...s.d.baseline.entries.filter(e => K.base && e.assets.has(K.base) && !s.d.pairs.some(p => p.from === e.value) && (s.d.visible(e.value) || []).length).map(e => e.value)])];
      if (early.length) E.push(s.ref + ': shows ' + early.map(v => '"' + v.slice(0, 50) + '"').join(', ') + ' before ' + segs[l].ref + ' creates it: give it other values in this task (task_values of another asset)'); }
    // (c) text that claims a link: backed when this task selects an asset an earlier task created (of the claimed type)
    const texts = [...((comp && comp.transitions) || []).filter(x => refKey(x.to) === s.ref).map(x => ['transition', x.text]), ...(c.tasks || []).filter(x => refKey(x.reference) === s.ref).map(x => ['task lead', x.lead]), ...(c.text || []).filter(x => refKey(x.reference) === s.ref).flatMap(x => [['note ' + x.step, x.note], ['learn ' + x.step, x.learn]])];
    for (const [where, txt] of texts) { const m = claimRe([...A.keys()].map(typeOf)).exec(String(txt || '')); if (!m) continue;
      const want = m[1] ? m[1].toLowerCase().replace(/^(business|glossary)\s+/, '').replace(/\s/g, '') : null;
      const ok = r.selects.some(x => x.asset && (!want || typeOf(x.asset).replace(/-/g, '') === want) && R.slice(0, t).some(e => e.creates && e.creates.asset === x.asset));
      if (!ok) W.push(s.ref + ': ' + where + ' claims a link ("' + m[0] + '") that the task does not show: no asset it selects is the one an earlier task created (plan and bind it, or write "a … such as …")'); }
  });
  // (e) tasks that build on each other are one story: the later task chooses what the earlier one created
  if (!collection) for (const d of dependencies(R)) { const ref = segs[d.to].ref; if (d.joined || (c.independent || []).some(i => refKey(i.reference) === refKey(ref) && String(i.why || '').trim())) continue;
    E.push(ref + ': builds on ' + d.from.map(k => segs[k].ref).join(', ') + ', which creates ' + d.created.map(k => '"' + k.shown + '"').join(', ') + ', but chooses ' + d.selected.map(x => x.field + ' "' + x.shown + '"').join(', ') + ': plan both as one asset (the choice in task_values), or state why they stay apart in `independent` (COMPOSITION.md 7)'); }
  return { E, W };
}

// ---- learner screens of one reference: leftovers and the displayed baseline values ----
function displayStrings(file, max = 160) {   // max: the longest text read; the check of a personalized guide reads whole descriptions too
  const k = MEMO.key('display-strings', MEMO.fileHash(file), max), m = MEMO.get('display-strings', k);
  if (m) return m;
  const r = T.strings(T.readPacked(file, { baseline: false }).html, max).filter(e => [...e.kinds].some(x => /^(text|value|title|aria-label|placeholder|alt)$/.test(x))).map(e => e.text);
  MEMO.put('display-strings', k, r); return r;
}
function screenCheck(c, s, cust) {
  const E = [], W = [], shown = [], d = s.d, dir = PATHS.internal(s.finDir, 'previews');
  const strs = new Map(s.ctx.nodes.filter(n => fs.existsSync(path.join(dir, n + '.html'))).map(n => [n, displayStrings(path.join(dir, n + '.html'), 4000)]));
  const where = (v, exact) => { const re = wordRe(v), at = []; for (const [n, ss] of strs) if (ss.some(t => exact ? t === v || T.truncOf(v, t) : re.test(t))) at.push(n); return at; };
  const ctxValues = new Set(allTo(c).map(norm));
  const inContext = v => [...ctxValues].some(t => t.includes(norm(v)));
  // a rebound baseline value still shown (outside a context value that contains it)
  for (const p of d.pairs) if (p.from.length >= 3 && !inContext(p.from)) { const be = d.baseline.entries.find(x => x.value === p.from), at = where(p.from, !!(be && be.match === 'exact'));   /* the value's own match (F1) */ if (at.length) E.push(s.ref + ': "' + p.from + '" (' + p.asset + ') is still shown on ' + at.length + ' screen(s), e.g. ' + at[0] + ': the overlay does not reach it (scope or match)'); }
  // baseline values neither bound nor kept: fine in the base recording's world, otherwise outside the context
  const keep = keptTexts(c), P = new Set(d.pairs.map(p => p.from));
  const inBase = c.base && s.recording === c.base;
  for (const e of d.baseline.entries) {
    if (P.has(e.value) || keep.has(norm(e.value)) || e.value.length < 3 || inContext(e.value)) continue;
    const at = where(e.value, e.match === 'exact'); if (!at.length) continue;
    shown.push({ value: e.value, assets: [...e.assets], screens: at.length, inBase });
    const bound = [...e.assets].find(id => (c.assets || []).some(a => (a.binds || []).some(b => b.asset === id && (!b.reference || refKey(b.reference) === s.ref))));
    if (bound) { E.push(s.ref + ': "' + e.value + '" of ' + bound + ' is shown on ' + at.length + ' screen(s) but has no context value (the asset is bound: add it to that asset\'s values, or keep it)'); continue; }
    // a base-world value is kept as it is, so it must already meet the business content standard (the output owns the
    // quality, not the recording): a weak one is rebound like any other value
    if (inBase) { const type = ([...e.assets][0] || '').split(':')[0], hint = (s.d.baseline.guide.content_choices || []).find(c => chosenOf(c) === e.value), q = BC.lint(e.value, { role: BC.role(e.value, hint ? hint.field : (e.sources.has('people and organizations') ? 'people' : '')), type });
      q.errors.forEach(x => E.push(s.ref + ': base world value "' + e.value.slice(0, 70) + '"' + (type ? ' (' + type + ')' : '') + ' ' + x + ': rebind it to a context value (BUSINESS-CONTENT.md)')); }
    if (!inBase) (cust ? E : W).push(s.ref + ': baseline value "' + e.value + '"' + (e.assets.size ? ' (' + [...e.assets].join(', ') + ')' : '') + ' is shown on ' + at.length + ' screen(s) but is not part of the context: bind it to a context asset or keep it with a reason');
  }
  // F1: tell-tale terms of the recording's general world (remnants and hybrids)
  for (const { term, re } of tellTale(c, s.recording)) {
    const at = []; let ex = ''; for (const [n, ss] of strs) { const h = ss.find(x => re.test(x)); if (h) { at.push(n); ex = ex || h; } }
    if (at.length) (cust ? E : W).push(s.ref + ': "' + ex.slice(0, 80) + '" on ' + at.length + ' screen(s) (e.g. ' + at[0] + ') still carries "' + term + '" from the recording\'s general world: bind that string to a context value (a remnant or a hybrid of two worlds)');
  }
  // the recording world's kept business values (shown as recorded)
  for (const v of worldKeep(s.recording)) {
    if (P.has(v) || keep.has(norm(v)) || inContext(v) || (c.base && s.recording === c.base)) continue;
    const at = where(v, v.length <= 3); if (at.length) (cust ? E : W).push(s.ref + ': recorded business value "' + v + '" is shown on ' + at.length + ' screen(s) as recorded: bind it or keep it with a reason');
  }
  return { E, W, shown };
}

// ---- learner text of one reference: rebound or foreign baseline values left after substitution ----
function learnerTexts(d) {
  const out = [], st = d.story, g = d.guide;
  const take = (s, where) => { out.push([where, s]); return s; };
  walkText(JSON.parse(JSON.stringify(st)), take); walkText(JSON.parse(JSON.stringify(g)), take, ['content_choices']);
  // choices: the value is learner text (examples); the internal reason (why) never reaches the learner (F1)
  for (const ch of g.content_choices || []) out.push(['choice ' + ch.field, chosenOf(ch)]);
  return out.filter(([, t]) => typeof t === 'string' && t);
}
function textCheck(c, s, cust) {
  const E = [], W = [], d = s.d, texts = learnerTexts(d), keep = keptTexts(c), ctxValues = allTo(c).map(norm);
  const inContext = v => ctxValues.some(t => t.includes(norm(v)));
  const foreign = d.baseline.entries.filter(e => e.value.length >= 4 && !keep.has(norm(e.value)) && !inContext(e.value) && !(c.base && s.recording === c.base));
  const check = [...d.pairs.filter(p => p.from.length >= 4 && !inContext(p.from)).map(p => ({ v: p.from, why: 'rebound to "' + p.to + '"' })), ...foreign.filter(e => !d.pairs.some(p => p.from === e.value)).map(e => ({ v: e.value, why: 'not part of the context' }))];
  for (const { v, why } of check) { const hit = texts.find(([, t]) => wordRe(v).test(t)); if (hit) (cust || /rebound/.test(why) ? E : W).push(s.ref + ': ' + hit[0] + ' still names "' + v + '" (' + why + ')'); }
  for (const { term, re } of tellTale(c, s.recording)) { const hit = texts.find(([, t]) => re.test(t)); if (hit) (cust ? E : W).push(s.ref + ': ' + hit[0] + ' still uses "' + term + '" from the recording\'s general world: rewrite it for the context (text[] learn or example)'); }
  return { E, W };
}

// the reference's baseline learner screens (cached derived screens): is a value displayed?
function shownOn(refPath) {
  const G = require('./guide.js'), ctx = G.loadSource(PATHS.resolveStored(refPath), { write: false }), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'context-'));
  try { const fin = G.screens(ctx, tmp, 'final'), all = ctx.nodes.flatMap(n => displayStrings(PATHS.internal(fin.dir, 'previews', n + '.html')));
    return (v, exact) => { const re = wordRe(v); return all.some(t => exact ? t === v || T.truncOf(v, t) : re.test(t)); }; }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---- the authoring input: compact, by reference and asset (no evidence, no screens) ----
function pack(v, out, all) {   // all: every task in full (a whole-guide refinement such as scenario continuity)
  const seq = v.seq.map(s => s.x), cust = v.cust, o = [];
  o.push('# Context pack: ' + PATHS.store(out), '', 'Input for `_internal/context/context.json` (factory/standards/guides/COMPOSITION.md 7). The keys of `values`: the baseline values each task shows today, with the field each fills. References are never changed.', '',
    '**The baseline wording is a placeholder, not a template.** Write every value from the asset type, the field it fills, the purpose of the asset and the organization (factory/standards/shared/BUSINESS-CONTENT.md): a policy description states the requirement, a term description defines the concept, a domain description gives its scope. Budgets are in characters.', '');
  o.push('## Request', '- Words: "' + v.q.request + '"', '- Objective: ' + (v.q.objective || '—'), '- Approved context sentence: ' + (v.q.context || '—'), '- Instructions: ' + (v.q.instructions || '—'));
  const recs = [...new Set(seq.map(x => x.recording))];
  if (cust) {
    const f = PATHS.customers(cust.slug, 'customer.json'), p = readJSON(f), age = p && p.researched_at ? Math.round((Date.now() - Date.parse(p.researched_at)) / 864e5) : null;
    o.push('- Customer: ' + cust.name + ' · profile `' + PATHS.relPath(f) + '`: ' + (!p ? 'none yet: research the customer and write it (customer-context v1, factory/standards/demos/CUSTOMER-DEMO.md section 2; shared with demos)' : 'researched ' + p.researched_at + ' (' + age + ' days)' + (age > REFRESH_DAYS ? ', older than ' + REFRESH_DAYS + ' days: refresh it unless the user declines' : ', reuse it (refresh only when the user asks or facts are missing)') + ' · ' + (p.facts || []).length + ' facts'));
    o.push('- Customer-inspired, never customer-represented (COMPOSITION-50): the research shapes the scenario; the guide never shows the customer\'s name (the check refuses it), its facts or claims. Describe the organization by its kind.');
  } else o.push('- Generic guide: one coherent fictional organization. ' + (recs.length > 1 ? 'The tasks come from ' + recs.length + ' recordings with different baseline worlds: rebind the minority world, or all of them; `base` may keep one recording\'s world as it is.' : 'One recording world: keep it as `base`. A context.json is needed only for the links and the order listed under "Tasks that build on each other", or when the request asks for another scenario.'));
  // existing contexts of the same owner (reuse a world across guides; copy, never link)
  const others = PATHS.owners('guides').filter(o => o.owner === v.at.owner).flatMap(o => fs.readdirSync(o.dir).filter(g => g !== v.at.slug && fs.existsSync(fileOf(path.join(o.dir, g)))).map(g => path.join(o.dir, g)));
  o.push('- Existing contexts of `' + v.at.owner + '` (copy and adapt one to share its world): ' + (others.length ? others.map(g => '`' + PATHS.relPath(fileOf(g)) + '`').join(', ') : 'none'));
  // F1: the customer's business world (profile world.json): translations earlier guides validated
  const WD = require('../content/world.js'), ID = require('../content/identity.js'), CW = cust ? WD.customer(cust.slug) : null, nKnown = CW ? CW.entries.length : 0;
  if (cust) o.push('- Customer world `' + PATHS.relPath(PATHS.customers(cust.slug, 'world.json')) + '`: ' + nKnown + ' validated translation(s) of general-world values, keyed by business identity (marked "known" below)' + (CW && CW.v1 ? '; v1 file: its translations carry no identity (known by text only, never prefilled; factory.js workspace migrate adds them)' : '') + '. Reuse them for one consistent customer world; a different value stays in this guide\'s context and is reported as an override (the shared world never changes silently).');
  { const shown = cust ? WD.names(cust.slug) : []; if (shown.length) o.push('- Names this customer\'s demos show (use the same ones where the meaning is the same): ' + shown.slice(0, 40).map(x => x.kind + ' "' + x.to + '"').join(', ')); }
  o.push('', '## Baseline worlds by recording');
  for (const r of recs) {
    const w = require('../content/world.js').load(r), ids = [...new Set(((w && w.entities) || []).map(e => e.asset).filter(Boolean))];
    o.push('- `' + r + '`: ' + (w ? ids.length + ' asset identities (' + ids.join(', ') + ')' : 'no recording world (values without asset ids; bind them by value)') + ' · used by ' + seq.filter(x => x.recording === r).map(x => x.id).join(', '));
    const k = worldKeep(r); if (k.length) o.push('  - recorded business values kept as recorded (shown as is): ' + k.map(x => '"' + x + '"').join(', '));
  }
  // GLC C: an existing context (an extended guide) keeps its entity plan and bindings; tasks unchanged since its last
  // validated build are listed in one line, only new or changed tasks in full (and only those are rendered here)
  const exC = (() => { const e = load(out); return e && !e.unreadable && Array.isArray(e.assets) ? e : null; })();
  const C0 = PATHS.internal(out, 'compose'), built = (readJSON(path.join(C0, 'build.json')) || {}).references || [], pinned = (readJSON(path.join(C0, 'pins.json')) || {}).pins || [];
  const same = x => !!exC && !all && built.some(b => b.reference === x.path && pinned.some(p => p.reference === x.path && p.revision === b.revision));
  if (exC) {
    const plan = exC.assets.filter(a => a.parent || (a.relates || []).length), un = seq.filter(same);
    o.push('', '## Existing context: keep its entity plan', '- `_internal/context/context.json` already binds this guide (' + exC.assets.length + ' assets). Keep its scenario, assets and values; bind only the new or changed tasks below to them.',
      '- Entity plan: ' + (plan.length ? plan.map(a => a.id + (a.parent ? ' (parent ' + a.parent + ')' : '') + ((a.relates || []).length ? ' (relates ' + a.relates.join(', ') + ')' : '')).join('; ') : 'none yet (add `parent` / `relates` where tasks join: Scenario continuity, below)'));
    if (un.length) o.push('- Unchanged since the last validated build (bound; not repeated here): ' + un.map(x => x.id).join(', '));
  }
  for (const x of seq) {
    if (same(x)) continue;
    const B0 = baseline(x.path), on = shownOn(x.path), B = { ...B0, entries: B0.entries.filter(e => on(e.value, e.match === 'exact')) }, hidden = B0.entries.length - B.entries.length, g = B.guide, steps = new Map((B.story.chapters || []).flatMap(c => c.steps || []).map(s => [s.id, s]));
    o.push('', '## ' + x.title + ' (`' + x.path + '`)', '- Recording `' + x.recording + '` · goal: ' + x.goal);
    o.push('', 'Baseline values shown on its screens (value · asset · where it comes from · scope; "business naming": written in words, "technical": keeps its convention, "code": keeps its pattern, BUSINESS-CONTENT-14)' + (hidden ? '; ' + hidden + ' more map entries are not shown on this task\'s screens' : '') + ':');
    const byAsset = new Map();
    for (const e of B.entries) { const k = [...e.assets][0] || '(no asset id)'; (byAsset.get(k) || byAsset.set(k, []).get(k)).push(e); }
    const hint = hints([x]);
    for (const [k, es] of byAsset) o.push('- **' + k + '**: ' + es.map(e => { const r = BC.role(e.value, hint.get(e.value)); return r + (hint.get(e.value) && !/people/.test(hint.get(e.value)) ? ' (' + hint.get(e.value) + ')' : '') + ' "' + e.value + '" [' + (e.unscoped ? 'all screens' : e.screens.size + ' screen(s)') + (e.match === 'exact' ? ', exact' : '') + (e.naming && !/^(description|comment)$/.test(r) ? ', ' + e.naming + ' naming' : '') + ', budget ≈' + Math.round(BC.budget(r, e.value, !!hint.get(e.value) && !/people/.test(hint.get(e.value)))) + ']'; }).join(' · '));
    // what the task creates and selects (its content choices), and the other names it shows by type: a displayed name
    // must not repeat on this task's screens
    const P0 = exC ? pairs(exC, x.path) : [], rl = roles({ baseline: B0, pairs: P0 }, exC), cur = v => { const p = P0.find(q => q.from === v); return p ? ' → "' + p.to + '" (' + p.asset + (p.scope ? ', this task only' : '') + ')' : ''; };
    if (rl.creates || rl.selects.length) o.push('- Continuity: ' + [rl.creates ? 'creates "' + rl.creates.value + '"' + (rl.creates.base ? ' (' + rl.creates.base + ')' : '') + cur(rl.creates.value) : null, ...rl.selects.map(y => 'selects ' + y.link + ' (' + y.field + ') "' + y.value + '"' + (y.base ? ' (' + y.base + ')' : '') + cur(y.value))].filter(Boolean).join(' · '));
    const byType = new Map(); for (const e of B.entries) { const ty = ([...e.assets][0] || '').split(':')[0]; if (ty && !/^(person|organization)$/.test(ty) && BC.role(e.value, hint.get(e.value)) === 'name') (byType.get(ty) || byType.set(ty, []).get(ty)).push(e.value); }
    const coll = [...byType].filter(([, vs]) => vs.length > 1), now = v => { const p = P0.find(q => q.from === v); return p ? ' → "' + p.to + '"' : ''; };
    if (coll.length) o.push('- Shown together on this task\'s screens (collision hints: one displayed name per asset; bind a planned entity here with task_values when its global name would repeat one of these): ' + coll.map(([ty, vs]) => ty + ': ' + vs.slice(0, 14).map(v => '"' + v + '"' + now(v)).join(', ') + (vs.length > 14 ? ', … (' + vs.length + ')' : '')).join(' · '));
    // F1 / 2A-5: a translation is known for this task's value only for the same business identity (content/identity.js)
    const IDS = cust ? ID.ofReference(x.path) : new Map(), K = B.entries.map(e => ({ e, k: WD.known(CW, e.value, IDS.get(e.value)) }));
    const q = (e, s) => '"' + e.value.slice(0, 60) + '" → "' + String(s.to).slice(0, 80) + '"';
    const kn = K.filter(r => r.k.entry), tx = K.filter(r => !r.k.entry && r.k.text_only.length), ot = K.filter(r => !r.k.entry && r.k.other.length);
    if (kn.length) o.push('- Known in the customer world: ' + kn.map(r => q(r.e, r.k.entry)).join('; '));
    if (tx.length) o.push('- Known by text only (v1 translations without identity; confirm they mean the same asset before reusing): ' + tx.map(r => q(r.e, r.k.text_only[0])).join('; '));
    if (ot.length) o.push('- Same text, another asset in the customer world (not the same value here; translate it for this asset): ' + ot.map(r => q(r.e, r.k.other[0]) + ' (' + r.k.other[0].identity.asset + ' ' + (r.k.other[0].identity.field || '') + ')').join('; '));
    const ch = (g.content_choices || []).filter(c => c.kind !== 'display');
    if (ch.length) { o.push('', 'What the learner enters or chooses (content choices; `option` = a value of a recorded list):'); for (const c of ch) o.push('- ' + c.field + ' (' + (c.kind || 'value') + ', step ' + (c.step || '—') + '): "' + chosenOf(c) + '"' + (kept(c) ? ' (recorded value kept)' : '')); }
    const disp = (g.content_choices || []).filter(c => c.kind === 'display');
    if (disp.length) o.push('', 'Display content (shown, never taught): ' + disp.map(c => '"' + chosenOf(c) + '"').join(', '));
    const ex = Object.entries(g.steps || {}).filter(([, s]) => s.example != null);
    if (ex.length) { o.push('', 'Examples (step: example · instruction):'); for (const [id, s] of ex) o.push('- ' + id + ': ' + [].concat(s.example).join(' / ') + ' · ' + [].concat((steps.get(id) || {}).narration || []).join(' ')); }
    const learn = Object.entries(g.steps || {}).filter(([, s]) => s.learn && /action|review/.test(s.role || 'action')).map(([id, s]) => id + ' (' + words(s.learn) + ' words, room for about ' + Math.max(0, 100 - words(s.learn)) + ')');
    o.push('', 'Steps with learning content (candidates for a scenario note; the note is appended, and learning content over 100 words is flagged): ' + (learn.join(', ') || 'none'));
  }
  const counts = new Map(); for (const x of seq) for (const e of baseline(x.path).entries) for (const a of e.assets) counts.set(a, new Set([...(counts.get(a) || []), x.id]));
  const shared = [...counts].filter(([, s]) => s.size > 1);
  o.push('', '## Across tasks', '- Asset identities already shared by several tasks (one context asset binds them all): ' + (shared.length ? shared.map(([a, s]) => a + ' (' + [...s].join(', ') + ')').join('; ') : 'none'));
  o.push('- Tasks from one recording may already show each other\'s assets; tasks from separate recordings can be joined by binding when it is safe (Scenario continuity, below).');
  if (!v.collection) { const E0 = needs(exC || { assets: [] }, seq.map(x => x.path)); o.push('', '## Tasks that build on each other', ...(E0.length ? ['The context must resolve each of these (the build stops on them):', ...E0.map(x => '- ' + x)] : ['- nothing to resolve'])); }
  o.push('', '## Scenario continuity (COMPOSITION.md 7)',
    '1. Define the entity plan first: the scenario\'s entities as assets, linked with `parent` (a hierarchy, e.g. domain → subdomain) and `relates` (an asset and what it uses or governs, e.g. a group and its role). Each task\'s "Continuity" line says what it creates and selects.',
    '2. Bind each task\'s displayed instance of a planned entity to it: the value it creates, the parent or related asset it chooses, and the parent chain shown with a selected asset. Where the global binding of that baseline string would collide in another task, bind it in this task only (`task_values`).',
    '3. Join only when it is safe, otherwise keep the tasks independent (each its own entity, no claimed link): same asset type and hierarchy role; no duplicate name on any screen of that task (collision hints); the shown counts, children, dates, status and owner do not contradict the plan; the name fits the tightest budget; native labels, predefined options and system-defined items stay as recorded. A custom item of the organization (a custom role or group) may take the name of the planned entity when the guide teaches creating that type.',
    '4. Text claims a link ("the term you created") only where the plan links the assets and the task selects the earlier task\'s asset; otherwise "a business term such as …".');
  // F1: a customer world prefills a draft (known translations of the values these tasks show, grouped by asset)
  if (cust && nKnown && !fs.existsSync(fileOf(out))) {
    const shown = new Map(); for (const x of seq) { const B0 = baseline(x.path), on = shownOn(x.path), IDS = ID.ofReference(x.path); for (const e of B0.entries) if (on(e.value, e.match === 'exact')) shown.set(e.value, [...(shown.get(e.value) || []), ...(IDS.get(e.value) || [])]); }
    const prefill = [...shown].map(([v, ids]) => [v, WD.known(CW, v, ids).entry]).filter(([, k]) => k).map(([v, k]) => [v, { to: k.to, asset: k.customer_asset, type: k.type }]);
    const by = new Map(); for (const [v, k] of prefill) { const id = k.asset || 'asset:' + v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); const a = by.get(id) || by.set(id, { id, type: k.type || id.split(':')[0], name: '', purpose: '', values: {} }).get(id); a.values[v] = k.to; if (!a.name) a.name = k.to; }
    if (by.size) {
      fs.mkdirSync(dirOf(out), { recursive: true });
      fs.writeFileSync(path.join(dirOf(out), 'context.draft.json'), JSON.stringify({ schema_name: 'guide-context', schema_version: '1', customer: cust.slug, base: null, scenario: { organization: cust.name, summary: '' }, assets: [...by.values()], keep: [], text: [], tasks: [] }, null, 1) + '\n');
      o.push('', '## Draft from the customer world', '- `_internal/context/context.draft.json` holds the ' + [...by.values()].reduce((n, a) => n + Object.keys(a.values).length, 0) + ' known translation(s) of values these tasks show, in ' + by.size + ' asset(s): copy it to `context.json`, complete names, purposes, the scenario and the values still missing.');
    }
  }
  fs.mkdirSync(dirOf(out), { recursive: true });
  fs.writeFileSync(path.join(dirOf(out), 'context-pack.md'), o.join('\n') + '\n');
  return path.join(dirOf(out), 'context-pack.md');
}

// ---- the context report (internal; reviewed with the guide) ----
// the continuity errors of a guide as its references stand (with a context: as it stands)
function needs(c, refs) { return continuity(c, refs.map(r => ({ ref: r, d: derive(c, r) })), null).E; }

function reportText(c, v, segs, res) {
  const L = ['# Context report: ' + PATHS.relPath(PATHS.outputs('guides', v.at.owner, v.at.slug)), '', new Date().toISOString().slice(0, 10) + ' · ' + (v.cust ? 'customer guide for ' + v.cust.name : 'generic guide') + (c.base ? ' · base world: `' + c.base + '`' : ''), ''];
  const sc = c.scenario || {};
  L.push('## Scenario', '', '- Organization: ' + sc.organization + (sc.industry ? ' · ' + sc.industry : '') + (sc.unit ? ' · ' + sc.unit : ''), '- ' + sc.summary);
  if ((sc.personas || []).length) L.push('- Personas: ' + sc.personas.map(p => p.name + ' (' + p.role + ')').join(', '));
  L.push('', '## Assets', '', '| asset | baseline → context |', '|---|---|');
  for (const a of c.assets || []) L.push('| ' + a.id + ' · ' + a.name + (a.parent ? ' (parent ' + a.parent + ')' : '') + ((a.relates || []).length ? ' (relates ' + a.relates.join(', ') + ')' : '') + ' | ' +
    [...Object.entries(a.values || {}).map(([f, t]) => '"' + f + '" → "' + t + '"'), ...taskValues({ assets: [a] }).map(p => '"' + p.from + '" → "' + p.to + '" (only in ' + p.scope.split('/').pop() + ')')].join('<br>') + ' |');
  L.push('', '## Per task', '');
  for (const s of segs) {
    const d = s.d, hits = Object.entries(s.hits || {}).filter(([k]) => d.pairs.some(p => p.from === k)).reduce((n, [, x]) => n + x, 0);
    L.push('### ' + s.ref, '- Screen replacements by the context: ' + hits + ' · derived typed prefixes: ' + (d.derived.map(x => '"' + x.from + '" → "' + x.to + '"').join(', ') || 'none'),
      '- Learner text substitutions: ' + d.subs.length + (d.subs.length ? ' (' + [...new Set(d.subs.map(x => x.where))].slice(0, 12).join(', ') + (d.subs.length > 12 ? ', …' : '') + ')' : ''),
      '- Context rewrites: ' + (d.rewrites.join(', ') || 'none'));
    const kept = (s.shown || []).filter(x => x.inBase); if (kept.length) L.push('- Base world values shown unchanged: ' + kept.map(x => '"' + x.value + '"').join(', '));
    L.push('');
  }
  if ((c.keep || []).length) L.push('## Kept as they are', '', ...c.keep.map(k => '- "' + k.text + '": ' + k.why), '');
  L.push('## Limits', '', ...((c.limits || []).length ? c.limits.map(x => '- ' + x) : ['- none stated']), '');
  if ((c.sources || []).length) L.push('## Sources', '', ...c.sources.map(x => '- ' + (typeof x === 'string' ? x : JSON.stringify(x))), '');
  L.push('## Checks', '', '- Errors: ' + (res.E.length || 'none'), ...(res.W.length ? ['- Warnings:', ...res.W.map(w => '  - ' + w)] : ['- Warnings: none']));
  return L.join('\n') + '\n';
}

module.exports = { walkText, learnerTexts, load, fileOf, dirOf, baseline, pairs, worldValues, effectiveFroms, derive, check, bindCheck, continuity, needs, roles, dependencies, screenCheck, textCheck, pack, reportText, worldKeep };
