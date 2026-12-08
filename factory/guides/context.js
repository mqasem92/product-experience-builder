'use strict';
/**
 * INFA Demo Factory — Guide composition, C3: the shared business context of a guide (deterministic part).
 * Guide path only (docs/GUIDE-COMPOSITION-PLAN.md, factory/guides/COMPOSITION.md 7); it never calls the customer demo
 * workflow. It reuses the shared text engine (customer/text.js), the shared customer research (customers/<slug>/), and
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
 *   derive(c, ref)            one reference's overlay { map, story, guide, key, translate, pairs, subs }
 *   screenCheck(c, seg, d)    leftovers on that reference's learner screens → { E, W, shown }
 *   textCheck(c, seg, d)      leftovers in its learner text → { E, W }
 *   reportText(...)           _internal/context/report.md
 */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const PATHS = require('../paths.js'), T = require('../customer/text.js'), WR = require('../intel/writing.js'), MEMO = require('../memo.js'), BC = require('../intel/business-content.js');

const readJSON = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = s => new RegExp('(?<![\\p{L}\\p{N}_])' + esc(s) + '(?![\\p{L}\\p{N}_])', 'u');
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const kept = c => c.chosen === c.recorded || /\(kept\)\s*$/i.test(c.chosen || '');
const chosenOf = c => kept(c) ? String(c.recorded) : String(c.chosen);
const ID = /^[a-z][a-z0-9-]*:[a-z0-9]+(-[a-z0-9]+)*$/;
const REFRESH_DAYS = 90;    // a customer profile older than this is offered for refresh (COMPOSITION.md 7)

const dirOf = out => path.join(out, '_internal', 'context');
const fileOf = out => path.join(dirOf(out), 'context.json');
const load = out => fs.existsSync(fileOf(out)) ? readJSON(fileOf(out)) || { unreadable: true } : null;

// ---- a reference's baseline sample content (what its own maps put on the learner screens) ----
function baseline(refPath) {
  const I = path.join(PATHS.resolveStored(refPath), '_internal'), src = readJSON(path.join(I, 'source.json')) || {};
  const cm = readJSON(path.join(I, 'content-map.json')) || {}, pm = (src.maps || []).filter(m => m.private).map(m => readJSON(path.join(I, m.file))).filter(Boolean);
  const by = new Map();
  const add = (value, o) => { const v = String(value || '').trim(); if (!v) return; const e = by.get(v) || { value: v, assets: new Set(), match: 'exact', screens: new Set(), unscoped: false, sources: new Set() };
    if (o.asset) e.assets.add(o.asset); if (o.match !== 'exact') e.match = 'words'; if (o.screens) o.screens.forEach(s => e.screens.add(s)); else e.unscoped = true; e.sources.add(o.source); by.set(v, e); };
  for (const e of cm.entities || []) if (e.to !== undefined && e.from !== e.to) add(e.to, { asset: e.asset, match: e.match, screens: e.screens, source: 'content map' });
  for (const e of cm.elements || []) add(e.to, { match: 'exact', screens: [e.node_key], source: 'field or element' });
  for (const m of pm) for (const e of m.entities || []) add(e.to, { match: e.match, screens: e.screens, source: 'people and organizations' });
  return { I, src, entries: [...by.values()], guide: readJSON(path.join(I, 'guide.json')) || {}, story: readJSON(path.join(I, 'story.json')) || {} };
}
// the recording world's business values kept as recorded (they show unchanged on the learner screens)
function worldKeep(recording) {
  const w = readJSON(PATHS.recordings('guides', recording, '_internal', 'catalog', 'content-map.json'));
  // a keep entry is one value or a list of short values ("Example Org, Jordan Lee, JL"); a sentence stays whole
  const parts = t => { const p = String(t).split(/,\s*/); return /[.!?]$/.test(String(t).trim()) || p.some(x => words(x) > 4) ? [String(t)] : p; };
  return ((w && w.keep) || []).filter(k => k.class === 'business').flatMap(k => parts(k.text)).map(s => s.trim()).filter(s => s.length >= 2);
}

// ---- the value pairs of a context (baseline value → context value), with their asset ----
function pairs(c) {
  const out = [];
  for (const a of c.assets || []) for (const [from, to] of Object.entries(a.values || {})) out.push({ from: String(from), to: String(to), asset: a.id });
  return out;
}
const keptTexts = c => new Set((c.keep || []).map(k => norm(k.text)));

// ---- one reference's overlay: map, derived story and learner layer ----
function derive(c, refPath) {
  const B = baseline(refPath), P = pairs(c), have = new Map(P.map(p => [p.from, p]));
  const ents = [], subs = [], derived = [];
  // a typed prefix of a mapped value ("Tw" while typing "Twin Pines …") follows the value it is typed into
  for (const e of B.entries) if (!have.has(e.value) && e.value.length <= 12) {
    const sameAsset = p => { const f = B.entries.find(x => x.value === p.from); return !e.assets.size || !f || !f.assets.size || [...f.assets].some(a => e.assets.has(a)); };   // baseline ids of both values
    const full = P.filter(p => p.from.length > e.value.length && p.from.startsWith(e.value) && sameAsset(p)).sort((x, y) => x.from.length - y.from.length)[0];
    if (full) { const to = full.to.slice(0, e.value.length).trimEnd() || full.to.slice(0, 1); have.set(e.value, { from: e.value, to, asset: full.asset, prefix: full.from }); derived.push({ from: e.value, to, of: full.from }); }
  }
  for (const p of have.values()) {
    const e = B.entries.find(x => x.value === p.from);
    ents.push(e ? { kind: 'context', from: p.from, to: p.to, match: e.match, ...(e.unscoped ? {} : { screens: [...e.screens] }), asset: p.asset }
      : { kind: 'context', from: p.from, to: p.to, match: 'words', asset: p.asset });   // a recorded value the reference kept: wherever it is shown
  }
  const map = { entities: ents };
  // learner text: whole-word substitution of the sample values (3+ characters; short avatars and prefixes stay screen-only)
  const textPairs = [...have.values()].filter(p => p.from.length >= 3 && !p.prefix).sort((x, y) => y.from.length - x.from.length);
  const re = textPairs.length ? new RegExp('(?<![\\p{L}\\p{N}_])(' + textPairs.map(p => esc(p.from)).join('|') + ')(?![\\p{L}\\p{N}_])', 'gu') : null;
  const byFrom = new Map(textPairs.map(p => [p.from, p]));
  // values as a whole (an example item, a choice, each part of a list such as "HR, Human Capital, HC") match exactly,
  // whatever their length; prose matches whole words of 3+ characters (short avatars and prefixes stay screen-only)
  const exact = new Map([...have.values()].filter(p => !p.prefix).map(p => [p.from, p.to]));
  const whole = s => exact.has(s.trim()) ? exact.get(s.trim()) : s.includes(', ') && s.split(', ').every(x => x.trim()) ? s.split(', ').map(x => exact.get(x.trim()) || (re ? x.replace(re, m => byFrom.get(m).to) : x)).join(', ') : null;
  const sub = (s, where, value) => { if (typeof s !== 'string') return s; const w = value ? whole(s) : null; const r = w != null ? w : re ? s.replace(re, m => byFrom.get(m).to) : s; if (r !== s) subs.push({ where, before: s, after: r }); return r; };
  const story = JSON.parse(JSON.stringify(B.story)), guide = JSON.parse(JSON.stringify(B.guide));
  story.title = sub(story.title, 'title');
  for (const ch of story.chapters || []) { ch.title = sub(ch.title, 'chapter'); for (const s of ch.steps || []) { s.title = sub(s.title, s.id + ' title'); if (Array.isArray(s.narration)) s.narration = s.narration.map(n => sub(n, s.id + ' instruction')); else s.narration = sub(s.narration, s.id + ' instruction'); } }
  for (const [id, g] of Object.entries(guide.steps || {})) {
    if (g.learn) g.learn = sub(g.learn, id + ' learning');
    if (g.example != null) g.example = Array.isArray(g.example) ? g.example.map(x => sub(x, id + ' example', true)) : sub(g.example, id + ' example', true);
  }
  for (const g of guide.groups || []) { if (g.learn) g.learn = sub(g.learn, 'group learning'); g.title = sub(g.title, 'group title'); }
  for (const ch of guide.content_choices || []) {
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
  const key = sha(JSON.stringify({ map, story, guide }));
  return { map, story, guide, key, translate, pairs: [...have.values()], subs, rewrites, derived, baseline: B };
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
  if (cust && norm(sc.organization) !== norm(cust.name)) W.push('scenario.organization "' + sc.organization + '" differs from the customer name "' + cust.name + '"');
  if (sc.summary && (words(sc.summary) > 60 || WR.sentenceCount(sc.summary) > 3)) W.push('scenario.summary: at most about three sentences');
  const recs = [...new Set(seq.map(s => s.recording))];
  if (c.base != null && !recs.includes(c.base)) E.push('base: one of the guide\'s recordings (' + recs.join(', ') + ') or null');
  if (cust && c.base) W.push('base: a customer guide normally rebinds every displayed baseline value (base keeps a recording\'s world as it is)');
  if (cust && !(c.sources || []).length) E.push('sources: a customer context cites its research (customers/' + cust.slug + '/customer.json)');
  const ids = new Set(), froms = new Map(), seqPaths = seq.map(s => s.path), hint = hints(seq);
  for (const [k, a] of (Array.isArray(c.assets) ? c.assets : []).entries()) {
    const w = 'assets[' + k + '] ' + (a.id || '');
    if (!ID.test(a.id || '')) E.push(w + ': id "type:kebab-name" is required (a stable identity, e.g. "domain:permits-licensing")');
    else if (ids.has(a.id)) E.push(w + ': id used twice'); else ids.add(a.id);
    if (a.id && a.type && a.id.split(':')[0] !== a.type) E.push(w + ': type "' + a.type + '" differs from its id prefix');
    if (!String(a.name || '').trim()) E.push(w + ': name is required');
    const vals = Object.entries(a.values || {});
    if (!vals.length) E.push(w + ': values { "<baseline value>": "<context value>" } are required');
    for (const [from, to] of vals) {
      if (!String(to).trim()) E.push(w + ': "' + from + '" maps to an empty value');
      if (from === to) W.push(w + ': "' + from + '" maps to itself (list it in keep instead)');
      if (froms.has(from) && froms.get(from) !== a.id) E.push('"' + from + '" belongs to ' + froms.get(from) + ' and ' + a.id + ': one identity per value'); froms.set(from, a.id);
      // screen values are business content ("recorded when the payment is confirmed" is fine); the making-of rule
      // applies to the learner text (notes, leads, composition), not to values
      // a typed value is also the step's example (at most 160 characters): caught here, before the slower task validation
      if (hint.has(from) && !/people/.test(hint.get(from)) && String(to).length > 160) E.push(w + ': "' + String(to).slice(0, 50) + '…" is typed by the learner and shown as the example: at most 160 characters (' + String(to).length + ')');
      // business content quality (BUSINESS-CONTENT.md): the field the value fills decides what it must say and its length
      const r = BC.role(from, hint.get(from)), q = BC.lint(to, { role: r, type: a.type, name: a.name });
      q.errors.forEach(x => E.push(w + ': ' + r + ' "' + String(to).slice(0, 70) + '" ' + x + ' (BUSINESS-CONTENT.md)'));
      q.warnings.forEach(x => W.push(w + ': ' + r + ' "' + String(to).slice(0, 70) + '" ' + x));
      if (from.length >= 4 && to.length > BC.budget(r, from, hint.has(from) && !/people/.test(hint.get(from)))) W.push(w + ': "' + String(to).slice(0, 60) + '…" is long for a ' + r + ' (' + to.length + ' characters; budget about ' + Math.round(BC.budget(r, from, hint.has(from) && !/people/.test(hint.get(from)))) + '; the layout is fixed)');
    }
    if (!/^(person|organization|comment)$/.test(a.type || '') && !String(a.purpose || '').trim()) E.push(w + ': purpose is required: one sentence on why the organization has this asset (BUSINESS-CONTENT.md, method 1)');
    for (const b of a.binds || []) { if (b.reference && !seqPaths.includes(norm(b.reference).replace(/\/$/, ''))) E.push(w + ': binds reference ' + b.reference + ', which is not in the guide'); if (b.asset && !ID.test(b.asset)) E.push(w + ': binds asset "' + b.asset + '" is not an asset id'); }
  }
  if (!(c.assets || []).length) E.push('assets: at least one');
  // context values never resemble the private data the references replace (a real name or username, also as part of a
  // fictional one: "Alqahtani" in "falqahtani"); words of 5+ letters, and usernames without their first initial
  const priv = new Set();
  for (const s of seq) { const I = path.join(PATHS.resolveStored(s.path), '_internal'), src = readJSON(path.join(I, 'source.json')) || {};
    for (const m of (src.maps || []).filter(m => m.private)) for (const e of ((readJSON(path.join(I, m.file)) || {}).entities || []))
      for (const w of String(e.from || '').split(/[^\p{L}]+/u)) if (w.length >= 5) { priv.add(w.toLowerCase()); if (w === w.toLowerCase() && w.length >= 6) priv.add(w.slice(1)); } }
  for (const a of c.assets || []) for (const to of Object.values(a.values || {})) { const t = String(to).toLowerCase(), hit = [...priv].find(w => t.includes(w));
    if (hit) E.push('assets ' + a.id + ': "' + to + '" resembles private data replaced in the references (choose another fictional value)'); }
  for (const p of (c.scenario && c.scenario.personas) || []) { const t = String(p.name || '').toLowerCase(); if ([...priv].some(w => t.includes(w))) E.push('scenario.personas: "' + p.name + '" resembles private data replaced in the references'); }
  for (const [k, t] of (c.text || []).entries()) {
    const w = 'text[' + k + '] (' + (t.reference || '?') + ' ' + (t.step || '?') + ')', s = seq.find(x => x.path === norm(t.reference).replace(/\/$/, ''));
    if (!s) { E.push(w + ': reference is not in the guide'); continue; }
    const g = readJSON(path.join(PATHS.resolveStored(s.path), '_internal', 'guide.json')) || {};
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
  if (!Array.isArray(c.limits)) W.push('limits: list what the context could not personalize (an empty list when nothing)');
  return { E, W };
}

// the field each baseline value fills, from the references: a content choice's field label (Name, Description, Alias
// Names, …), or "people and organizations" for the private map's fictional names; otherwise the value's own shape
function hints(seq) {
  const h = new Map();
  for (const s of seq) { const B = baseline(s.path);
    for (const e of B.entries) if (e.sources.has('people and organizations')) h.set(e.value, 'people and organizations');
    for (const c of B.guide.content_choices || []) { const v = chosenOf(c); if (v && !h.has(v)) h.set(v, c.field); for (const p of v.includes(', ') ? v.split(', ') : []) if (!h.has(p)) h.set(p, c.field); } }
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

// ---- learner screens of one reference: leftovers and the displayed baseline values ----
function displayStrings(file) {
  const k = MEMO.key('display-strings', MEMO.fileHash(file)), m = MEMO.get('display-strings', k);
  if (m) return m;
  const r = T.strings(T.readCapture(file).html).filter(e => [...e.kinds].some(x => /^(text|value|title|aria-label|placeholder|alt)$/.test(x))).map(e => e.text);
  MEMO.put('display-strings', k, r); return r;
}
function screenCheck(c, s, cust) {
  const E = [], W = [], shown = [], d = s.d, dir = path.join(s.finDir, '_internal', 'previews');
  const strs = new Map(s.ctx.nodes.filter(n => fs.existsSync(path.join(dir, n + '.html'))).map(n => [n, displayStrings(path.join(dir, n + '.html'))]));
  const where = (v, exact) => { const re = wordRe(v), at = []; for (const [n, ss] of strs) if (ss.some(t => exact ? t === v : re.test(t))) at.push(n); return at; };
  const ctxValues = new Set(pairs(c).map(p => norm(p.to)));
  const inContext = v => [...ctxValues].some(t => t.includes(norm(v)));
  // a rebound baseline value still shown (outside a context value that contains it)
  for (const p of d.pairs) if (p.from.length >= 3 && !inContext(p.from)) { const at = where(p.from, false); if (at.length) E.push(s.ref + ': "' + p.from + '" (' + p.asset + ') is still shown on ' + at.length + ' screen(s), e.g. ' + at[0] + ': the overlay does not reach it (scope or match)'); }
  // baseline values neither bound nor kept: fine in the base recording's world, otherwise outside the context
  const keep = keptTexts(c), P = new Set(d.pairs.map(p => p.from));
  const inBase = c.base && s.recording === c.base;
  for (const e of d.baseline.entries) {
    if (P.has(e.value) || keep.has(norm(e.value)) || e.value.length < 3 || inContext(e.value)) continue;
    const at = where(e.value, e.match === 'exact'); if (!at.length) continue;
    shown.push({ value: e.value, assets: [...e.assets], screens: at.length, inBase });
    const bound = [...e.assets].find(id => (c.assets || []).some(a => (a.binds || []).some(b => b.asset === id)));
    if (bound) { E.push(s.ref + ': "' + e.value + '" of ' + bound + ' is shown on ' + at.length + ' screen(s) but has no context value (the asset is bound: add it to that asset\'s values, or keep it)'); continue; }
    // a base-world value is kept as it is, so it must already meet the business content standard (the output owns the
    // quality, not the recording): a weak one is rebound like any other value
    if (inBase) { const type = ([...e.assets][0] || '').split(':')[0], hint = (s.d.baseline.guide.content_choices || []).find(c => chosenOf(c) === e.value), q = BC.lint(e.value, { role: BC.role(e.value, hint ? hint.field : (e.sources.has('people and organizations') ? 'people' : '')), type });
      q.errors.forEach(x => E.push(s.ref + ': base world value "' + e.value.slice(0, 70) + '"' + (type ? ' (' + type + ')' : '') + ' ' + x + ': rebind it to a context value (BUSINESS-CONTENT.md)')); }
    if (!inBase) (cust ? E : W).push(s.ref + ': baseline value "' + e.value + '"' + (e.assets.size ? ' (' + [...e.assets].join(', ') + ')' : '') + ' is shown on ' + at.length + ' screen(s) but is not part of the context: bind it to a context asset or keep it with a reason');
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
  for (const ch of st.chapters || []) { out.push(['chapter', ch.title]); for (const s of ch.steps || []) { out.push([s.id + ' title', s.title]); [].concat(s.narration || []).forEach(n => out.push([s.id + ' instruction', n])); } }
  for (const [id, x] of Object.entries(g.steps || {})) { if (x.learn) out.push([id + ' learning', x.learn]); [].concat(x.example == null ? [] : x.example).forEach(e => out.push([id + ' example', e])); }
  for (const x of g.groups || []) out.push(['group', (x.title || '') + ' ' + (x.learn || '')]);
  return out.filter(([, t]) => typeof t === 'string' && t);
}
function textCheck(c, s, cust) {
  const E = [], W = [], d = s.d, texts = learnerTexts(d), keep = keptTexts(c), ctxValues = pairs(c).map(p => norm(p.to));
  const inContext = v => ctxValues.some(t => t.includes(norm(v)));
  const foreign = d.baseline.entries.filter(e => e.value.length >= 4 && !keep.has(norm(e.value)) && !inContext(e.value) && !(c.base && s.recording === c.base));
  const check = [...d.pairs.filter(p => p.from.length >= 4 && !inContext(p.from)).map(p => ({ v: p.from, why: 'rebound to "' + p.to + '"' })), ...foreign.filter(e => !d.pairs.some(p => p.from === e.value)).map(e => ({ v: e.value, why: 'not part of the context' }))];
  for (const { v, why } of check) { const hit = texts.find(([, t]) => wordRe(v).test(t)); if (hit) (cust || /rebound/.test(why) ? E : W).push(s.ref + ': ' + hit[0] + ' still names "' + v + '" (' + why + ')'); }
  return { E, W };
}

// the reference's baseline learner screens (cached derived screens): is a value displayed?
function shownOn(refPath) {
  const G = require('../intel/guide.js'), ctx = G.loadSource(PATHS.resolveStored(refPath), { write: false }), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'context-'));
  try { const fin = G.screens(ctx, tmp, 'final'), all = ctx.nodes.flatMap(n => displayStrings(path.join(fin.dir, '_internal', 'previews', n + '.html')));
    return (v, exact) => { const re = wordRe(v); return all.some(t => exact ? t === v : re.test(t)); }; }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---- the authoring input: compact, by reference and asset (no evidence, no screens) ----
function pack(v, out) {
  const seq = v.seq.map(s => s.x), cust = v.cust, o = [];
  o.push('# Context pack: ' + PATHS.store(out), '', 'Input for `_internal/context/context.json` (factory/guides/COMPOSITION.md 7). The keys of `values`: the baseline values each task shows today, with the field each fills. References are never changed.', '',
    '**The baseline wording is a placeholder, not a template.** Write every value from the asset type, the field it fills, the purpose of the asset and the organization (factory/intel/BUSINESS-CONTENT.md): a policy description states the requirement, a term description defines the concept, a domain description gives its scope. Budgets are in characters.', '');
  o.push('## Request', '- Words: "' + v.q.request + '"', '- Objective: ' + (v.q.objective || '—'), '- Approved context sentence: ' + (v.q.context || '—'), '- Instructions: ' + (v.q.instructions || '—'));
  const recs = [...new Set(seq.map(x => x.recording))];
  if (cust) {
    const f = PATHS.customers(cust.slug, 'customer.json'), p = readJSON(f), age = p && p.researched_at ? Math.round((Date.now() - Date.parse(p.researched_at)) / 864e5) : null;
    o.push('- Customer: ' + cust.name + ' · profile `customers/' + cust.slug + '/customer.json`: ' + (!p ? 'none yet: research the customer and write it (customer-context v1, factory/customer/CUSTOMER-DEMO.md section 2; shared with demos)' : 'researched ' + p.researched_at + ' (' + age + ' days)' + (age > REFRESH_DAYS ? ', older than ' + REFRESH_DAYS + ' days: refresh it unless the user declines' : ', reuse it (refresh only when the user asks or facts are missing)') + ' · ' + (p.facts || []).length + ' facts'));
  } else o.push('- Generic guide: one coherent fictional organization. ' + (recs.length > 1 ? 'The tasks come from ' + recs.length + ' recordings with different baseline worlds: rebind the minority world, or all of them; `base` may keep one recording\'s world as it is.' : 'One recording world: keep it (no context.json needed) unless the request asks for another scenario.'));
  // existing contexts of the same owner (reuse a world across guides; copy, never link)
  const own = PATHS.outputs('guides', v.at.owner), others = fs.existsSync(own) ? fs.readdirSync(own).filter(g => g !== v.at.slug && fs.existsSync(fileOf(path.join(own, g)))) : [];
  o.push('- Existing contexts of `' + v.at.owner + '` (copy and adapt one to share its world): ' + (others.length ? others.map(g => '`outputs/guides/' + v.at.owner + '/' + g + '/_internal/context/context.json`').join(', ') : 'none'));
  o.push('', '## Baseline worlds by recording');
  for (const r of recs) {
    const w = readJSON(PATHS.recordings('guides', r, '_internal', 'catalog', 'content-map.json')), ids = [...new Set(((w && w.entities) || []).map(e => e.asset).filter(Boolean))];
    o.push('- `' + r + '`: ' + (w ? ids.length + ' asset identities (' + ids.join(', ') + ')' : 'no recording world (values without asset ids; bind them by value)') + ' · used by ' + seq.filter(x => x.recording === r).map(x => x.id).join(', '));
    const k = worldKeep(r); if (k.length) o.push('  - recorded business values kept as recorded (shown as is): ' + k.map(x => '"' + x + '"').join(', '));
  }
  for (const x of seq) {
    const B0 = baseline(x.path), on = shownOn(x.path), B = { ...B0, entries: B0.entries.filter(e => on(e.value, e.match === 'exact')) }, hidden = B0.entries.length - B.entries.length, g = B.guide, steps = new Map((B.story.chapters || []).flatMap(c => c.steps || []).map(s => [s.id, s]));
    o.push('', '## ' + x.title + ' (`' + x.path + '`)', '- Recording `' + x.recording + '` · goal: ' + x.goal);
    o.push('', 'Baseline values shown on its screens (value · asset · where it comes from · scope)' + (hidden ? '; ' + hidden + ' more map entries are not shown on this task\'s screens' : '') + ':');
    const byAsset = new Map();
    for (const e of B.entries) { const k = [...e.assets][0] || '(no asset id)'; (byAsset.get(k) || byAsset.set(k, []).get(k)).push(e); }
    const hint = hints([x]);
    for (const [k, es] of byAsset) o.push('- **' + k + '**: ' + es.map(e => { const r = BC.role(e.value, hint.get(e.value)); return r + (hint.get(e.value) && !/people/.test(hint.get(e.value)) ? ' (' + hint.get(e.value) + ')' : '') + ' "' + e.value + '" [' + (e.unscoped ? 'all screens' : e.screens.size + ' screen(s)') + (e.match === 'exact' ? ', exact' : '') + ', budget ≈' + Math.round(BC.budget(r, e.value, !!hint.get(e.value) && !/people/.test(hint.get(e.value)))) + ']'; }).join(' · '));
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
  o.push('- Tasks from different recordings never show each other\'s assets. One context asset may give the same name to assets of the same type in several tasks; the text must not claim a recorded link (COMPOSITION.md 7).');
  fs.mkdirSync(dirOf(out), { recursive: true });
  fs.writeFileSync(path.join(dirOf(out), 'context-pack.md'), o.join('\n') + '\n');
  return path.join(dirOf(out), 'context-pack.md');
}

// ---- the context report (internal; reviewed with the guide) ----
function reportText(c, v, segs, res) {
  const L = ['# Context report: outputs/guides/' + v.at.owner + '/' + v.at.slug, '', new Date().toISOString().slice(0, 10) + ' · ' + (v.cust ? 'customer guide for ' + v.cust.name : 'generic guide') + (c.base ? ' · base world: `' + c.base + '`' : ''), ''];
  const sc = c.scenario || {};
  L.push('## Scenario', '', '- Organization: ' + sc.organization + (sc.industry ? ' · ' + sc.industry : '') + (sc.unit ? ' · ' + sc.unit : ''), '- ' + sc.summary);
  if ((sc.personas || []).length) L.push('- Personas: ' + sc.personas.map(p => p.name + ' (' + p.role + ')').join(', '));
  L.push('', '## Assets', '', '| asset | baseline → context |', '|---|---|');
  for (const a of c.assets || []) L.push('| ' + a.id + ' · ' + a.name + ' | ' + Object.entries(a.values || {}).map(([f, t]) => '"' + f + '" → "' + t + '"').join('<br>') + ' |');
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

module.exports = { load, fileOf, dirOf, baseline, pairs, derive, check, bindCheck, screenCheck, textCheck, pack, reportText, worldKeep };
