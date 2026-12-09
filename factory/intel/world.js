'use strict';
/**
 * INFA Demo Factory — business worlds (F1; factory/intel/SAMPLE-CONTENT.md). Deterministic part; the AI writes worlds.
 *
 * Single sources of truth for business content:
 *   references/worlds/<recording>/world.json   the recording's business world: every business value its screens show,
 *       mapped to one coherent fictional (general) world, or kept with a class. Content-map format, extended:
 *       { schema_name: "business-world", schema_version: "1", recording, product, industry, organization,
 *         terms: [tell-tale words of the general world, e.g. its industry and organization names],
 *         entities: [{ from, to, match?, screens?, asset: "<type>:<id>", type: "<concept id>", field: "name|description|alias|…", technical? }],
 *         elements: [...], keep: [{ text, class: "native|technical|configuration|business", reason? }] }
 *   a Guide Reference's content-map.json         only its task values (typed values, element texts, scoped entries);
 *       it overrides the world for the same recorded string. The world is never copied into references.
 *   customers/<slug>/world.json                  the customer's translations of general-world values (shared by every
 *       guide for that customer, across recordings and products): { schema_name: "customer-world", customer,
 *       values: { "<general value>": { to, asset?, type?, guide, at } } }. Builds add new values only; a guide that uses
 *       another value keeps it in its own context and the difference is reported (never a silent change).
 *
 *   load(recording)              the world (null when absent); file(recording)
 *   effective(world, own)        one content map: the reference's entries, then the world's entries it does not override
 *   referenceMap(I, src)         a reference's effective content map (world ⊕ content-map.json), or null
 *   customer(slug) / recordCustomer(slug, pairs, guide)   the customer world; add new translations → { added, overrides }
 *   coverage(recording, opts)    business strings on the recording's screens that the world neither maps nor keeps
 *   check(recording)             { E, W }: schema, identities, terms, technical-name shape, coverage
 *
 *   node factory/intel/world.js --recording <id> [--check]   coverage list for the author; --check validates
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../paths.js'), T = require('../customer/text.js'), MEMO = require('../memo.js');

const readJSON = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = s => new RegExp(T.bounded(String(s)), 'iu');

const file = rec => PATHS.worlds(rec, 'world.json');
function load(rec) {
  if (!rec) return null;
  const w = readJSON(file(rec)); if (!w) return null;
  return { ...w, file: file(rec), entities: (w.entities || []).filter(e => e && e.from && e.to !== undefined), elements: w.elements || [], keep: (w.keep || []).filter(k => k && k.text), terms: w.terms || [] };
}
function effective(world, own) {
  own = own || {};
  if (!world) return own;
  const mine = new Set((own.entities || []).map(e => e.from)), kept = new Set((own.keep || []).map(k => norm(k.text)));
  const els = new Set((own.elements || []).map(e => e.node_key + '#' + e.id));
  return { ...own,
    entities: [...(own.entities || []), ...world.entities.filter(e => !mine.has(e.from) && !kept.has(norm(e.from))).map(e => ({ ...e, world: true }))],
    elements: [...(own.elements || []), ...world.elements.filter(e => !els.has(e.node_key + '#' + e.id))],
    keep: [...world.keep, ...(own.keep || [])] };
}
function referenceMap(I, src) {
  const own = readJSON(path.join(I, 'content-map.json')), w = load(src && src.recording);
  return own || w ? effective(w, own || {}) : null;
}

// ---- the customer world ----
const custFile = slug => PATHS.customers(slug, 'world.json');
function customer(slug) {
  const w = slug && readJSON(custFile(slug));
  return w && w.schema_name === 'customer-world' ? w : { schema_name: 'customer-world', schema_version: '1', customer: slug, values: {} };
}
// pairs: [{ value (general), to, asset?, type? }] from a built guide context; never changes an existing value
function recordCustomer(slug, pairs, guide) {
  if (!slug || slug === 'general') return { added: 0, overrides: [] };
  const w = customer(slug), at = new Date().toISOString().slice(0, 10), overrides = []; let added = 0;
  for (const p of pairs) {
    if (!p.value || p.to === undefined || p.value === p.to) continue;
    const cur = w.values[p.value];
    if (!cur) { w.values[p.value] = { to: p.to, ...(p.asset ? { asset: p.asset } : {}), ...(p.type ? { type: p.type } : {}), guide, at }; added++; }
    else if (cur.to !== p.to) overrides.push({ value: p.value, shared: cur.to, guide: p.to });
  }
  if (added) { fs.mkdirSync(path.dirname(custFile(slug)), { recursive: true }); fs.writeFileSync(custFile(slug), JSON.stringify(w, null, 1) + '\n'); }
  return { added, overrides };
}

// ---- coverage: business strings the world neither maps nor keeps (authoring time: reads the recording) ----
// dates, relative times and counters are computed by the product, not business content (F1: wider forms)
const DATE = /^(\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}|\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?|[\d\s.,:/%()+-]+)$/i;
const DATES = [
  /^(on |at |since |until |updated |created |modified )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}(st|nd|rd|th)?,? \d{4}(,? (at )?\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?)?$/i,
  /^(on )?\d{1,2}(st|nd|rd|th)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,? \d{4}$/i,
  /^(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.?(,? \d{4})?$/i,
  /^(about |over |almost )?(\d+|a|an|one) (second|minute|hour|day|week|month|year)s? ago$/i, /^(just now|today|yesterday|tomorrow|now)$/i,
  /^(of|page|showing|\d+\s*(-|–|to)\s*\d+ of) \d[\d,]*( (items|results|rows|assets|records))?$/i,
  /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d)/i ];
const isDate = s => DATE.test(s) || DATES.some(r => r.test(s));
// a keep entry is one value or a list of short values ("Actions, Sensitivity, Owner"); a sentence stays whole
const keepTexts = k => { const t = String(k.text), parts = t.split(/\s*,\s*/); return parts.length > 1 && parts.every(p => p && p.split(/\s+/).length <= 4) ? [t, ...parts] : [t]; };
function screenStrings(f) {
  const k = MEMO.key('world-strings', MEMO.fileHash(f)), m = MEMO.get('world-strings', k);
  if (m) return m;
  const r = [...new Set(T.strings(T.readCapture(f).html).filter(e => [...e.kinds].some(x => /^(text|value|title|placeholder|alt)$/.test(x))).map(e => e.text))];
  MEMO.put('world-strings', k, r); return r;
}
const evidenceOf = rec => readJSON(PATHS.recordings('guides', rec, '_internal', 'catalog', 'evidence', 'evidence.json'));
// values a learner (or the recording) typed or selected on a screen: T.entered, memoized per screen file
function screenEntered(f) {
  const k = MEMO.key('world-entered', MEMO.fileHash(f)), m = MEMO.get('world-entered', k);
  if (m) return m;
  const r = T.entered(T.readCapture(f).html).map(e => ({ kind: e.kind, value: e.value, field: e.field || '' }));
  MEMO.put('world-entered', k, r); return r;
}
// Region-based native labels (tabs, navigation, dialog/header buttons and headings). An entered value is never native by region
// (the typed name of an asset also shows as a breadcrumb or a tab). Breadcrumb segments equal to the page heading stay native with it.
function nativeOf(ev, exclude) {
  const s = new Set();
  for (const sc of (ev && ev.screens) || []) for (const i of sc.items || []) if (i.label && (/^(tab|nav)$/.test(i.kind || '') || (/^(link|text|button)$/.test(i.kind || '') && /^(nav|tabs)$/.test(i.region || '')) || (/^(button|heading)$/.test(i.kind || '') && /^(dialog|header)$/.test(i.region || '')))) { const k = norm(i.label); if (!(exclude && exclude.has(k))) s.add(k); }
  return s;
}
// entered values of a recording with their field label, steps, and the likelihood that they are functional dependencies
function enteredOf(rec, ev, files, P, priv) {
  const stepsOf = new Map(); ((ev && ev.recorded_sequence) || []).forEach((r, k) => { if (!stepsOf.has(r.node_key)) stepsOf.set(r.node_key, []); stepsOf.get(r.node_key).push(k + 1); });
  const out = new Map();   // value → { kind, fields: Set, steps: Set }
  for (const f of files) for (const e of screenEntered(path.join(P, f))) {
    const v = priv(e.value).replace(EMAILS, 'demo.user@example.com').trim(); if (v.length < 2) continue;
    const o = out.get(v) || { kind: e.kind, fields: new Set(), steps: new Set() }; if (e.field) o.fields.add(e.field);
    for (const st of stepsOf.get(f.slice(0, -5)) || []) o.steps.add(st); out.set(v, o);
  }
  // a value typed character by character: the prefixes are the same entry
  for (const [v, o] of [...out]) { const w = [...out].find(([x, p]) => x !== v && x.toLowerCase().startsWith(v.toLowerCase()) && [...o.fields].every(z => p.fields.has(z))); if (w) { for (const st of o.steps) w[1].steps.add(st); for (const z of o.fields) w[1].fields.add(z); out.delete(v); } }
  // dependencies: the entered value is also displayed in another role (a result row, a list) — functional if it must match
  const seq = (ev && ev.recorded_sequence) || [], role = i => /^(table|dialog|main)$/.test(i.region || '') && /^(text|link|button|value)$/.test(i.kind || '');
  for (const [v, o] of out) {
    const first = Math.min(...o.steps), k = norm(v); o.dep = null;
    ((ev && ev.screens) || []).forEach(sc => { const idx = seq.findIndex(r => r.node_key === sc.node_key); if (idx < 0 || o.dep && o.dep.after) return;
      if ((sc.items || []).some(i => role(i) && norm(i.label) === k)) { if (idx + 1 < first) o.dep = { before: idx + 1 }; else if (idx + 1 > first && o.kind === 'search query') o.dep = { after: idx + 1 }; } });
  }
  return out;
}
const range = set => { const a = [...set].sort((x, y) => x - y); return a.length ? (a[0] === a[a.length - 1] ? '' + a[0] : a[0] + '–' + a[a.length - 1]) : ''; };
function coverage(rec, opts = {}) {
  const w = load(rec), P = PATHS.recordings('guides', rec, '_internal', 'previews');
  const pm = readJSON(PATHS.recordings('guides', rec, '_internal', 'catalog', 'private-map.json')), priv = s => pm ? T.personalizeText(s, pm) : s;
  if (!fs.existsSync(P)) return { unavailable: true, items: [] };
  const C = require('./concepts.js'), conceptNative = C.native(w && w.product), ev = evidenceOf(rec);
  const files = fs.readdirSync(P).filter(f => f.endsWith('.html')), freq = new Map(), at = new Map(), where = new Map();
  const stepsOf = new Map(); ((ev && ev.recorded_sequence) || []).forEach((r, k) => { if (!stepsOf.has(r.node_key)) stepsOf.set(r.node_key, []); stepsOf.get(r.node_key).push(k + 1); });
  const entered = enteredOf(rec, ev, files, P, priv);
  const nat = new Set([...nativeOf(ev, new Set([...entered.keys()].map(norm))), ...conceptNative]);
  for (const f of files) for (const t0 of screenStrings(path.join(P, f))) { const t = priv(t0).replace(EMAILS, 'demo.user@example.com'); freq.set(t, (freq.get(t) || 0) + 1); if (!at.has(t)) at.set(t, f.slice(0, -5)); if (!where.has(t)) where.set(t, new Set()); for (const st of stepsOf.get(f.slice(0, -5)) || []) where.get(t).add(st); }
  for (const [v, o] of entered) if (!freq.has(v)) { freq.set(v, [...o.steps].length || 1); at.set(v, ''); where.set(v, new Set(o.steps)); }   // typed but not shown as text (an input value)
  const mapped = (w ? w.entities : []).map(e => e.from).filter(s => s.length >= 2), keep = (w ? w.keep : []).flatMap(keepTexts).map(norm);
  const res = mapped.map(m => wordRe(m)), keepPhrases = [...new Set((w ? w.keep : []).flatMap(x => keepTexts(x).map(norm).filter(t => x.class === 'technical' ? t.length >= 4 : t.split(/\s+/).length >= 3)))];
  const items = [];
  for (const [t, n] of freq) {
    const k = norm(t), en = entered.get(t);
    if (t.length < (en ? 2 : 3) || t.length > 400 || isDate(t) || (en ? conceptNative.has(k) : nat.has(k)) || t.replace(EMAILS, '').trim().length < 3) continue;
    // an entered value: a native option selected from the product's list or a technical identifier is not business content (kept as recorded)
    if (en && (en.kind === 'selected option' || TECH(t) || nat.has(k) && conceptNative.has(k))) continue;
    // a keep text covers a longer string only when it is a phrase (3+ words) or a technical fragment (an id prefix, a
    // path part); single labels match exactly (F1)
    if (keep.includes(k) || keepPhrases.some(x => k.includes(x))) continue;
    if (mapped.includes(t) || res.some(r => r.test(t))) continue;
    items.push({ text: t, screens: n, first: at.get(t), steps: range(where.get(t) || []), frequent: !en && files.length > 4 && n > files.length * (opts.chrome || 0.6),
      ...(en ? { entered: { field: [...en.fields].join(' / '), kind: en.kind, steps: range(en.steps), dep: en.dep } } : {}) });
  }
  return { items: items.sort((a, b) => (!!b.entered - !!a.entered) || b.screens - a.screens), screens: files.length };
}

const EMAILS = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;   // always replaced on learner screens (customer/text.js)
// organization / brand names: the world's own and those of the other worlds of the same product (the world's `organization`;
// its words alone are not brand names). Matched as the phrase and its compact forms (TwinPines, twin_pines, twin-pines).
const orgForms = o => { const p = String(o || '').trim(); if (p.length < 3) return []; const w = p.split(/[\s_-]+/).filter(Boolean); return [...new Set([p, w.join(''), w.join('_'), w.join('-'), w.join('.')].map(x => x.toLowerCase()))]; };
function orgNames(w) {
  const out = [{ org: w.organization, forms: orgForms(w.organization) }];
  for (const r of fs.existsSync(PATHS.worlds()) ? fs.readdirSync(PATHS.worlds()) : []) { const o = r === w.recording ? null : load(r); if (o && o.product === w.product && o.organization && norm(o.organization) !== norm(w.organization) && !out.some(z => norm(z.org) === norm(o.organization))) out.push({ org: o.organization, forms: orgForms(o.organization) }); }
  return out;
}
// the organization named in a text (null when none)
function orgIn(text, orgs) {
  const lower = String(text).toLowerCase();
  for (const { org, forms } of orgs) if (forms.some(f => f.length >= 7 ? lower.includes(f) : new RegExp('(?<![\\p{L}\\p{N}])' + esc(f) + '(?![\\p{L}\\p{N}])', 'u').test(lower))) return org;
  return null;
}
const TECH = s => /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(s) ? 'UPPER_SNAKE' : /^[a-z]+([A-Z][a-z0-9]*)+$/.test(s) ? 'camelCase' : /^[a-z0-9]+(_[a-z0-9]+)+$/.test(s) ? 'lower_snake' : null;
function check(rec, opts = {}) {
  const E = [], W = [], w = load(rec);
  if (!w) return { E: ['no business world for ' + rec + ' (' + path.relative(PATHS.ROOT, file(rec)) + '; SAMPLE-CONTENT.md)'], W };
  if (w.schema_name !== 'business-world') E.push('world.json: schema_name must be "business-world"');
  if (w.recording !== rec) E.push('world.json: recording must be "' + rec + '"');
  if (!w.product) E.push('world.json: product is required (its concepts: references/knowledge/<product>/concepts.json)');
  if (!w.organization || !w.industry) E.push('world.json: organization and industry of the general world are required');
  if (!w.terms.length) E.push('world.json: terms (tell-tale words of the general world: its industry and organization names) are required');
  const C = require('./concepts.js'), nat = C.native(w.product), concepts = C.load(w.product);
  const orgs = orgNames(w), from = new Map(), ids = new Map();
  for (const e of w.entities) {
    if (from.has(e.from)) E.push('world: "' + e.from + '" is mapped twice'); from.set(e.from, e);
    if (!e.asset || !/^[a-z][a-z0-9-]*:[a-z0-9]+(-[a-z0-9]+)*$/.test(e.asset)) E.push('world: "' + String(e.from).slice(0, 50) + '": asset identity "<type>:<id>" is required');
    if (!e.field) W.push('world: "' + String(e.from).slice(0, 50) + '": field (name, description, alias, …) missing');
    if (e.type && concepts && !(concepts.concepts || []).some(c => c.id === e.type)) W.push('world: "' + String(e.from).slice(0, 50) + '": type ' + e.type + ' is not a product concept');
    if (nat.has(norm(e.from)) && norm(e.from) !== norm(e.to)) E.push('world: "' + e.from + '" is a native product label (concepts): keep it');
    const sh = TECH(String(e.from)); if (sh && e.from !== e.to && TECH(String(e.to)) !== sh) E.push('world: technical name "' + e.from + '" → "' + e.to + '" changes its form (' + sh + '); keep the naming convention');
    if (e.field === 'name') { const k = e.asset + '|' + norm(e.to); if (ids.has(norm(e.to)) && ids.get(norm(e.to)) !== e.asset) E.push('world: "' + e.to + '" names two assets (' + ids.get(norm(e.to)) + ', ' + e.asset + ')'); ids.set(norm(e.to), e.asset); }
    if (/^(name|description|alias|examples?)$/.test(e.field || '') && e.from !== e.to) { const o = orgIn(String(e.to), orgs); if (o) E.push('world: typed value "' + String(e.to).slice(0, 50) + '" (' + (e.field) + ' of "' + String(e.from).slice(0, 40) + '") names the organization' + (o === w.organization ? '' : ' of another world') + ': typed sample values never name the organization (SAMPLE-CONTENT.md)'); }
  }
  for (const other of fs.existsSync(PATHS.worlds()) ? fs.readdirSync(PATHS.worlds()).filter(r => r !== rec) : []) {
    const o = load(other); if (!o || o.product !== w.product) continue;
    const om = new Map(o.entities.map(e => [e.from, e]));
    for (const e of w.entities) { const x = om.get(e.from); if (x && x.to !== e.to) E.push('world: "' + String(e.from).slice(0, 50) + '" is "' + String(e.to).slice(0, 40) + '" here but "' + String(x.to).slice(0, 40) + '" in the world of ' + other + ' (one general world per tenant: use the same value)'); if (x && x.asset !== e.asset) W.push('world: "' + String(e.from).slice(0, 50) + '" has asset ' + e.asset + ' here, ' + x.asset + ' in ' + other); }
  }
  for (const k of w.keep) { const p = String(k.text).split(/\s*,\s*/); if (p.length > 2 && keepTexts(k).length === 1) W.push('world keep "' + String(k.text).slice(0, 50) + '…": read as one sentence (an item has more than 4 words); its items do not count separately: split it'); }
  for (const k of w.keep) if (k.class === 'business') { const o = orgIn(String(k.text), orgs); if (o) E.push('world keep "' + String(k.text).slice(0, 50) + '" (business) names the organization' + (o === w.organization ? '' : ' of another world') + ': rebind it to a value of this world (SAMPLE-CONTENT.md)'); }
  for (const k of w.keep) if (!/^(native|technical|configuration|business)$/.test(k.class || '')) E.push('world keep "' + String(k.text).slice(0, 50) + '": class native, technical, configuration or business');
  if (opts.coverage !== false) {
    const cv = coverage(rec);
    if (cv.unavailable) W.push('coverage not checked: the recording is not available');
    const fq = cv.items.filter(i => i.frequent); if (fq.length) W.push(fq.length + ' string(s) shown on most screens are neither mapped nor kept (interface or business? keep or map them), e.g. ' + fq.slice(0, 6).map(i => '"' + i.text.slice(0, 40) + '"').join(', '));
    cv.items = cv.items.filter(i => !i.frequent);
    if (cv.items.length) E.push(cv.items.length + ' business string(s) on the recording screens are neither mapped nor kept (node factory/intel/world.js --recording ' + rec + '), e.g. ' + cv.items.slice(0, 6).map(i => '"' + i.text.slice(0, 40) + '"').join(', '));
  }
  return { E, W };
}

module.exports = { orgNames, orgIn, file, load, effective, referenceMap, customer, recordCustomer, coverage, check, TECH, wordRe, keepTexts };

if (require.main === module) {
  const a = process.argv.slice(2), rec = a[a.indexOf('--recording') + 1];
  if (!rec || a.indexOf('--recording') < 0) { console.error('usage: world.js --recording <id> [--check]'); process.exit(1); }
  if (a.includes('--check')) { const r = check(rec); r.W.forEach(x => console.log('WARN  ' + x)); r.E.forEach(x => console.log('ERROR ' + x)); console.log(r.E.length ? 'World check: ' + r.E.length + ' error(s)' : 'World check passed (' + rec + ')'); process.exit(r.E.length ? 1 : 0); }
  { const tn = require('./tasks.js'), me = tn.tenantOf(rec), prod = load(rec) ? load(rec).product : null;
    const tpl = fs.existsSync(PATHS.worlds()) ? fs.readdirSync(PATHS.worlds()).filter(r => r !== rec && load(r) && (me ? tn.tenantOf(r) === me : load(r).product === prod)) : [];
    console.log('Recording: ' + path.relative(PATHS.ROOT, PATHS.recordings('guides', rec)) + ' (world: ' + path.relative(PATHS.ROOT, file(rec)) + (load(rec) ? '' : ', not written yet') + ')');
    console.log('Template world (same ' + (me ? 'tenant' : 'product') + '): ' + (tpl.map(r => path.relative(PATHS.ROOT, file(r))).join(', ') || 'none') + '\n'); }
  const cv = coverage(rec);
  if (cv.unavailable) { console.log('The recording ' + rec + ' is not available (restore it first).'); process.exit(1); }
  console.log('# Business strings of ' + rec + ' not mapped or kept by its world (' + cv.items.length + ', across ' + cv.screens + ' screens)', '', 'Map each to the general world (entities) or keep it with a class (SAMPLE-CONTENT.md). Count = screens showing it; first = first screen.', '');
  console.log('Entered values (typed or searched) are marked ENTERED: the region rule never hides them. Decide for each: business content to map, a technical or native value to keep, or a dependency that must stay identical to another value.', '');
  for (const i of cv.items) console.log('- ' + (i.frequent ? '(on most screens) ' : '') + '"' + i.text.replace(/\s+/g, ' ').slice(0, 160) + '" · ' + i.screens + ' · ' + (i.first || 'input') + (i.steps ? ' · steps ' + i.steps : '')
    + (i.entered ? ' · ENTERED' + (i.entered.field ? ' in "' + i.entered.field + '"' : '') + ' (' + i.entered.kind + ', steps ' + i.entered.steps + ')' + (i.entered.dep ? (i.entered.dep.after ? ' · LIKELY DEPENDENCY: also shown as a result at step ' + i.entered.dep.after + ' (the search text must keep finding it)' : ' · LIKELY DEPENDENCY: already shown at step ' + i.entered.dep.before + ' before it was entered (an existing asset or a picked choice?)') : '') : ''));
}
