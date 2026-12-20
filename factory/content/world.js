'use strict';
/**
 * Product Experience Builder — business worlds (F1; factory/standards/shared/SAMPLE-CONTENT.md). Deterministic part; the AI writes worlds.
 *
 * Single sources of truth for business content:
 *   references/worlds/<recording>/world.json   the recording's business world: every business value its screens show,
 *       mapped to one coherent fictional (general) world, or kept with a class. Content-map format, extended:
 *       { schema_name: "business-world", schema_version: "1", recording, product, products?, industry, organization,
 *         terms: [tell-tale words of the general world, e.g. its industry and organization names],
 *         frame_terms?: [a demo world's frame vocabulary, as written: its regulation, standard or business model ("EU", "Annex III"); a customer
 *                        demo whose approved frame adapts translates configuration and texts that carry them; absent: the recording has no frame],
 *         entities: [{ from, to, match?, screens?, asset: "<type>:<id>", type: "<concept id>", field: "name|description|alias|…", technical? }],
 *         elements: [...], keep: [{ text, class: "native|technical|configuration|business", reason? }] }
 *   a Guide Reference's content-map.json         only its task values (typed values, element texts, scoped entries);
 *       it overrides the world for the same recorded string. The world is never copied into references.
 *   <customer profile>/world.json                the customer's translations of general-world values (shared by every
 *       guide for that customer, across recordings and products), keyed by business identity (v2, below). Builds add new values only; a guide that uses
 *       another value keeps it in its own context and the difference is reported (never a silent change).
 *
 *   load(recording)              the world (null when absent); file(recording)
 *   effective(world, own)        one content map: the reference's entries, then the world's entries it does not override
 *   referenceMap(I, src)         a reference's effective content map (world ⊕ content-map.json), or null
 *   customer(slug) / known(cw, value, ids) / recordCustomer(slug, pairs, guide)   the customer world; add new translations → { added, overrides }
 *   coverage(recording, opts)    business strings on the recording's screens that the world neither maps nor keeps
 *   check(recording)             { E, W }: schema, identities, terms, technical-name shape, coverage
 *
 *   node factory/content/world.js --recording <id> [--check]   coverage list for the author; --check validates
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), T = require('./text.js'), MEMO = require('../platform/memo.js');

const { readJSON } = require('../platform/util.js');
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const esc = require('../platform/util.js').reEscape;
const wordRe = s => new RegExp(T.bounded(String(s)), 'iu');

const file = rec => PATHS.worlds(rec, 'world.json');
// the services whose native labels and concepts apply to a world: its main one ("product") and, for a recording of several, "products"
const products = w => w ? [...new Set([w.product, ...(Array.isArray(w.products) ? w.products : [])].filter(Boolean))] : [];
const related = (a, b) => products(a).some(p => products(b).includes(p));
function load(rec) {
  if (!rec) return null;
  const w = readJSON(file(rec)); if (!w) return null;
  const demo = w.kind === 'demo';   // a demo recording's world: an inventory of its own world (values map to themselves; the reference stays as captured)
  return { ...w, file: file(rec), entities: (w.entities || []).filter(e => e && e.from && (e.to !== undefined || demo)).map(e => e.to === undefined ? { ...e, to: e.from } : e), elements: w.elements || [], keep: (w.keep || []).filter(k => k && k.text), terms: w.terms || [] };
}
function effective(world, own) {
  own = own || {};
  if (!world) return own;
  const mine = new Set((own.entities || []).map(e => e.from)), kept = new Set((own.keep || []).flatMap(T.keepTexts).map(norm));   // a typed list keeps each item (L-191)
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

// ---- the customer world (v2 since Phase 2A-5: entries keyed by business identity, content/identity.js) ----
// v2: { schema_name: "customer-world", schema_version: "2", customer,
//       entries: [{ value (general), to, identity: { product, tenant_host, world, asset, field } | null, customer_asset?, type?, guide, at }] }
// v1 (before 2A-5): { values: { "<general value>": { to, asset?, type?, guide, at } } }: read as entries without identity
// (identity null: known by text only, never reused automatically); a v1 file stays v1 until factory.js workspace migrate
const custFile = slug => PATHS.customers(slug, 'world.json');
function customer(slug) {
  const w = slug && readJSON(custFile(slug));
  if (w && w.schema_name === 'customer-world' && String(w.schema_version).split('.')[0] === '2') return { ...w, entries: w.entries || [] };   // unknown optional fields are kept
  if (w && w.schema_name === 'customer-world' && !['1', 'undefined'].includes(String(w.schema_version).split('.')[0])) throw new Error(custFile(slug) + ': customer world schema v' + w.schema_version + ' is newer than this engine (update the engine; never read as an older version)');
  if (w && w.schema_name === 'customer-world') return { ...w, v1: true, entries: Object.entries(w.values || {}).map(([value, e]) => ({ value, to: e.to, identity: null, ...(e.asset ? { customer_asset: e.asset } : {}), ...(e.type ? { type: e.type } : {}), guide: e.guide, at: e.at })) };
  return { schema_name: 'customer-world', schema_version: '2', customer: slug, entries: [] };
}
// what the customer world knows about a general value shown with these identities:
// { entry: the translation of this identity (or null), text_only: entries of the same text without identity (v1),
//   other: entries of the same text and another identity (never reused) }
function known(cw, value, ids) {
  const ID = require('./identity.js'), r = { entry: null, text_only: [], other: [] };
  for (const e of (cw && cw.entries) || []) if (e.value === value) {
    if (!e.identity) r.text_only.push(e); else if ((ids || []).some(id => ID.same(id, e.identity))) r.entry = r.entry || e; else r.other.push(e);
  }
  return r;
}
// pairs: [{ value (general), to, asset?, type?, identities?: [identity] }] from a built guide context; never changes another
// experience's entry (a different translation is an override, reported). The same experience's own entry follows its latest
// build (a review correction is not left behind as stale; L-133). A v1 file keeps its v1 behavior and form.
function recordCustomer(slug, pairs, guide, opts = {}) {
  if (!slug || slug === 'general') return { added: 0, overrides: [] };
  const w = customer(slug), ID = require('./identity.js'), at = new Date().toISOString().slice(0, 10), overrides = []; let added = 0, changed = 0;
  for (const p of pairs) {
    if (!p.value || p.to === undefined || p.value === p.to) continue;
    const extra = { ...(p.asset ? { customer_asset: p.asset } : {}), ...(p.type ? { type: p.type } : {}) };
    if (w.v1) {
      const cur = w.entries.find(e => e.value === p.value);
      if (!cur) { w.entries.push({ value: p.value, to: p.to, identity: null, ...extra, guide, at }); added++; }
      else if (cur.to !== p.to) overrides.push({ value: p.value, shared: cur.to, guide: p.to });
      continue;
    }
    for (const id of (p.identities && p.identities.length ? p.identities : [null])) {
      const cur = w.entries.find(e => e.value === p.value && (id ? !!e.identity && ID.same(id, e.identity) : !e.identity));
      if (!cur) { w.entries.push({ value: p.value, to: p.to, identity: id, ...extra, guide, at }); added++; }
      else if (cur.to !== p.to && (opts.adopt || cur.guide === guide)) { Object.assign(cur, { to: p.to, guide, at }); changed++; }
      else if (cur.to !== p.to) overrides.push({ value: p.value, shared: cur.to, guide: p.to, identity: id });
    }
  }
  // the building experience's own earlier entries that its latest build no longer produces are removed (opts.prune, L-140: a name the brief
  // dropped must not come back from the context's memory); another experience's entry, or an entry without an identity, is never touched
  let removed = 0;
  if (opts.prune && !opts.adopt && !w.v1) {
    const wanted = e => pairs.some(p => p.value === e.value && p.to !== undefined && p.value !== p.to && (p.identities && p.identities.length ? !!e.identity && p.identities.some(id => ID.same(id, e.identity)) : !e.identity));
    const kept = w.entries.filter(e => e.guide !== guide || wanted(e)); removed = w.entries.length - kept.length; w.entries = kept;
  }
  if (added || changed || removed) writeCustomer(slug, w);
  return { added, changed, removed, overrides };
}
function writeCustomer(slug, w) {
  const out = w.v1
    ? { ...Object.fromEntries(Object.entries(w).filter(([k]) => !['v1', 'entries'].includes(k))), values: Object.fromEntries(w.entries.map(e => [e.value, { to: e.to, ...(e.customer_asset ? { asset: e.customer_asset } : {}), ...(e.type ? { type: e.type } : {}), guide: e.guide, at: e.at }])) }
    : { ...w, schema_name: 'customer-world', schema_version: '2', customer: w.customer || slug, entries: w.entries };
  fs.mkdirSync(path.dirname(custFile(slug)), { recursive: true }); fs.writeFileSync(custFile(slug), JSON.stringify(out, null, 1) + '\n');
}

// ---- the whole mapping of a recording's screens in this context (world.json "recordings": { <recording>: content map }) ----
// Every name, value and picture its demos replaced, not only the identified assets: the next demo on the same recording starts from it.
// Like the entries, it only grows; { adopt: true } (the user's decision) makes one demo's mapping the context's own. opts.demo (the
// building demo's stored path) marks what it adds ("demo"), and its later builds update their own replacements (never another demo's).
const idOf = x => String(x == null ? '' : x).replace(/^#/, ''), at_ = e => [...(e.screens || [])].sort().join();
const SCREEN_KEYS = { entities: e => JSON.stringify([e.from, e.match === 'exact', at_(e)]), elements: e => e.node_key + '#' + idOf(e.id), images: e => JSON.stringify([e.alt || '', idOf(e.id), at_(e)]), source_terms: t => String(t) };
function screenMap(slug, recs) {
  const w = slug ? customer(slug) : {}, out = { entities: [], elements: [], images: [], source_terms: [] };
  for (const r of recs) for (const [k, key] of Object.entries(SCREEN_KEYS)) for (const x of ((w.recordings || {})[r] || {})[k] || []) if (!out[k].some(y => key(y) === key(x))) out[k].push(typeof x === 'object' && x.demo ? (({ demo, ...y }) => y)(x) : x);
  return out;
}
function recordScreens(slug, rec, map, opts = {}) {
  const w = slug && rec ? customer(slug) : null, differ = []; let added = 0, changed = 0;
  if (!w || w.v1) return { added, changed, differ };
  const mine = { entities: [], elements: [], images: [], source_terms: [], ...((w.recordings || {})[rec] || {}) };
  const own = x => typeof x === 'object' && opts.demo ? { ...x, demo: opts.demo } : x, body = x => JSON.stringify(typeof x === 'object' ? { ...x, demo: undefined } : x);
  for (const [k, key] of Object.entries(SCREEN_KEYS)) for (const x of map[k] || []) {
    const i = mine[k].findIndex(y => key(y) === key(x)), cur = mine[k][i];
    if (i < 0) { mine[k].push(own(x)); added++; }
    else if (opts.demo && typeof cur === 'object' && cur.demo === opts.demo) { if (body(cur) !== body(x)) { mine[k][i] = own(x); changed++; } }   // this demo's own earlier build
    else if (cur.to !== x.to) { if (opts.adopt) { mine[k][i] = own(x); changed++; } else differ.push({ value: x.from || key(x), shared: cur.to, demo: x.to }); }
  }
  // this demo's own earlier entries that its latest build no longer produces are removed (opts.prune, L-140); another demo's entries stay
  let removed = 0;
  if (opts.prune && opts.demo && !opts.adopt) for (const [k, key] of Object.entries(SCREEN_KEYS)) {
    const kept = mine[k].filter(x => !(typeof x === 'object' && x.demo === opts.demo && !(map[k] || []).some(y => key(y) === key(x)))); removed += mine[k].length - kept.length; mine[k] = kept;
  }
  if (added || changed || removed) { w.recordings = { ...w.recordings, [rec]: mine }; writeCustomer(slug, w); }
  return { added, changed, removed, differ };
}
// the people, organizations and data the context's demos show, for another recording or a guide: [{ kind, to }]
function names(slug, except = []) {
  const out = new Map();
  for (const [r, m] of Object.entries((slug && customer(slug).recordings) || {})) if (!except.includes(r)) for (const e of m.entities || []) if (e.kind && !/^(other|value|initials|metric)$/.test(e.kind) && String(e.to).length <= 60) out.set(e.to, { kind: e.kind, to: e.to });
  return [...out.values()];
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
// Where a world's screens are read. A guide recording: its own screens, its private map and its catalog evidence. A demo recording:
// the screens of a Demo Reference made from it (privacy already applied, the reference's baseline content too): what every customer
// demo starts from, and what a Reference Bundle carries, so the world is prepared and checked without the original recording.
const refRecording = dir => { const g = (readJSON(PATHS.internal(dir, 'flow.json')) || {}).generated || {}; return g.from_reference || g.source_flow_id || null; };
const demoReference = rec => PATHS.ids('references', 'demos').map(id => PATHS.references('demos', id)).find(d => fs.existsSync(PATHS.internal(d, 'previews')) && refRecording(d) === rec) || null;
function source(rec) {
  const g = PATHS.recordings('guides', rec);
  if (fs.existsSync(PATHS.internal(g, 'previews'))) return { kind: 'guides', P: PATHS.internal(g, 'previews'), pm: readJSON(PATHS.internal(g, 'catalog', 'private-map.json')), ev: readJSON(PATHS.internal(g, 'catalog', 'evidence', 'evidence.json')), long: false };
  const ref = demoReference(rec); if (!ref) return null;
  return { kind: 'demos', ref, P: PATHS.internal(ref, 'previews'), pm: null, ev: readJSON(PATHS.internal(ref, 'intelligence', 'evidence.json')), long: true, products: PATHS.conceptProducts(ref) };
}
// a text's short, stable reference: a world entry may name it ("ref") instead of copying a long text (resolved to "from" by --check)
const refOf = t => require('crypto').createHash('sha1').update(String(t)).digest('hex').slice(0, 8);
// a keep entry is one value or a list of short values ("Actions, Sensitivity, Owner"); a sentence stays whole (one rule for every reader: T.keepEntry)
const keepTexts = T.keepTexts;
// a screen's business-text candidates in document order. long (demo worlds): every text up to 4000 characters, hidden and scrolled
// content included, with the capture id of its element; guide worlds keep their short form (160 characters, the recording's screens).
function screenStrings(f, long = false) {
  const k = long ? MEMO.key('world-strings', MEMO.fileHash(f), 'long') : MEMO.key('world-strings', MEMO.fileHash(f)), m = MEMO.get('world-strings', k);
  if (m) return m;
  const r = T.strings(T.readPacked(f, { baseline: long }).html, long ? 4000 : 160).filter(e => [...e.kinds].some(x => /^(text|value|title|placeholder|alt)$/.test(x)) && !(long && /[{}<>]/.test(e.text)));
  const out = long ? r.map(e => ({ text: e.text, id: [...e.ids][0] || null })) : [...new Set(r.map(e => e.text))];
  MEMO.put('world-strings', k, out); return out;
}
const textOf = x => typeof x === 'string' ? x : x.text;
// values a learner (or the recording) typed or selected on a screen: T.entered, memoized per screen file
function screenEntered(f, long = false) {
  const k = long ? MEMO.key('world-entered', MEMO.fileHash(f), 'long') : MEMO.key('world-entered', MEMO.fileHash(f)), m = MEMO.get('world-entered', k);
  if (m) return m;
  const r = T.entered(T.readPacked(f, { baseline: long }).html).map(e => ({ kind: e.kind, value: e.value, field: e.field || '' }));
  MEMO.put('world-entered', k, r); return r;
}
// native product labels, the broad strength (content/native.js): what the recording world must leave alone
const nativeOf = (ev, exclude) => require('./native.js').broad(ev, exclude);
// entered values of a recording with their field label, steps, and the likelihood that they are functional dependencies
function enteredOf(rec, ev, files, P, priv, long = false) {
  const stepsOf = new Map(); ((ev && ev.recorded_sequence) || []).forEach((r, k) => { if (!stepsOf.has(r.node_key)) stepsOf.set(r.node_key, []); stepsOf.get(r.node_key).push(k + 1); });
  const out = new Map();   // value → { kind, fields: Set, steps: Set }
  for (const f of files) for (const e of screenEntered(path.join(P, f), long)) {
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
  const w = opts.world !== undefined ? opts.world : load(rec), src = source(rec);
  if (!src) return { unavailable: true, items: [] };
  const { P, ev, long } = src, priv = s => src.pm ? T.personalizeText(s, src.pm) : s;
  const C = require('../knowledge/concepts.js'), conceptNative = C.native([...new Set([...products(w), ...(src.products || [])])]);   // a demo world: also every product the reference shows
  const files = fs.readdirSync(P).filter(f => f.endsWith('.html')), freq = new Map(), at = new Map(), where = new Map(), idOf = new Map(), nodes = new Map();
  const stepsOf = new Map(); ((ev && ev.recorded_sequence) || []).forEach((r, k) => { if (!stepsOf.has(r.node_key)) stepsOf.set(r.node_key, []); stepsOf.get(r.node_key).push(k + 1); });
  const entered = enteredOf(rec, ev, files, P, priv, long);
  const nat = new Set([...nativeOf(ev, new Set([...entered.keys()].map(norm))), ...conceptNative]);
  for (const f of files) for (const x of screenStrings(path.join(P, f), long)) {
    const t = priv(textOf(x)).replace(EMAILS, 'demo.user@example.com'), n = f.slice(0, -5);
    freq.set(t, (freq.get(t) || 0) + 1); if (!at.has(t)) { at.set(t, n); if (x.id) idOf.set(t, x.id); }
    if (!where.has(t)) where.set(t, new Set()); for (const st of stepsOf.get(n) || []) where.get(t).add(st);
    (nodes.get(t) || nodes.set(t, new Set()).get(t)).add(n);
  }
  for (const [v, o] of entered) if (!freq.has(v)) { freq.set(v, [...o.steps].length || 1); at.set(v, ''); where.set(v, new Set(o.steps)); }   // typed but not shown as text (an input value)
  const mapped = (w ? w.entities : []).map(e => e.from).filter(s => s && s.length >= 2), keep = (w ? w.keep : []).flatMap(keepTexts).map(norm);
  const exactly = new Set((w ? w.entities : []).filter(e => e.match === 'exact' || String(e.from || '').length > 60).map(e => e.from));
  const res = mapped.filter(m => !exactly.has(m)).map(m => wordRe(m)), keepPhrases = [...new Set((w ? w.keep : []).flatMap(x => keepTexts(x).map(norm).filter(t => x.class === 'technical' ? t.length >= 4 : t.split(/\s+/).length >= 3)))];
  const max = long ? 4000 : 400, items = [];
  for (const [t, n] of freq) {
    const k = norm(t), en = entered.get(t);
    if (t.length < (en ? 2 : 3) || t.length > max || isDate(t) || (en ? conceptNative.has(k) : nat.has(k)) || t.replace(EMAILS, '').trim().length < 3) continue;
    // an entered value: a native option selected from the product's list is not business content (kept as recorded); any other typed value is
    // decided by the world's author, whatever its spelling: mapped, or kept with its class ("testDomain" typed as a Name is business content; BUSINESS-CONTENT-14)
    if (en && (en.kind === 'selected option' || nat.has(k) && conceptNative.has(k))) continue;
    // a keep text covers a longer string only when it is a phrase (3+ words) or a technical fragment (an id prefix, a
    // path part); single labels match exactly (F1)
    if (keep.includes(k) || keepPhrases.some(x => k.includes(x))) continue;
    // a demo world names every text it changes as a whole (a long text is its own entry, not covered by a name inside it)
    if (mapped.includes(t) || (!long || t.length <= 60) && res.some(r => r.test(t))) continue;
    items.push({ text: t, ref: refOf(t), id: idOf.get(t) || null, screens: n, nodes: [...(nodes.get(t) || [])], first: at.get(t), steps: range(where.get(t) || []), frequent: !en && files.length > 4 && n > files.length * (opts.chrome || 0.6),
      ...(en ? { entered: { field: [...en.fields].join(' / '), kind: en.kind, steps: range(en.steps), dep: en.dep } } : {}) });
  }
  return { kind: src.kind, items: long ? items : items.sort((a, b) => (!!b.entered - !!a.entered) || b.screens - a.screens), screens: files.length, order: files.map(f => f.slice(0, -5)), seen: () => [...freq.keys()].map(norm) };
}
// every candidate text of a world's screens by its ref (resolving "ref" entries; the coverage without any world)
function texts(rec) { const cv = coverage(rec, { world: null }); return cv.unavailable ? null : new Map(cv.items.map(i => [i.ref, i])); }
// "ref" entries (a text named by its ref instead of copied) get their "from"; written back to world.json. → { resolved, unknown: [ref] }
function resolve(rec) {
  const f = file(rec), raw = readJSON(f); if (!raw) return { resolved: 0, unknown: [] };
  const lists = (raw.keep || []).filter(k => k && Array.isArray(k.refs));
  const todo = [...(raw.entities || []), ...(raw.keep || [])].filter(e => e && e.ref && !(e.from || e.text)); if (!todo.length && !lists.length) return { resolved: 0, unknown: [] };
  const tx = texts(rec), unknown = []; if (!tx) return { resolved: 0, unknown: [...todo.map(e => e.ref), ...lists.flatMap(k => k.refs)] };
  // a keep list ({ refs: [...], class, reason? }): one keep entry per text
  for (const k of lists) { const at = raw.keep.indexOf(k), add = []; for (const r of k.refs) { const t = tx.get(String(r).replace(/^@/, '')); if (t) add.push({ text: t.text, class: k.class, ...(k.reason ? { reason: k.reason } : {}) }); else unknown.push(r); } raw.keep.splice(at, 1, ...add); }
  let n = lists.reduce((a, k) => a + k.refs.length, 0); for (const e of todo) { const t = tx.get(String(e.ref).replace(/^@/, '')); if (!t) { unknown.push(e.ref); continue; } if ((raw.entities || []).includes(e)) { e.from = t.text; if (e.to === undefined || e.to === null) e.to = t.text; } else e.text = t.text; delete e.ref; n++; }
  fs.writeFileSync(f, JSON.stringify(raw, null, 1) + '\n'); return { resolved: n, unknown };
}
// world authoring in parallel: part files (world.part<k>.json, the same format, entities and keep only) merged into world.json → number merged
function mergeParts(rec) {
  const d = path.dirname(file(rec)); if (!fs.existsSync(d)) return 0;
  const parts = fs.readdirSync(d).filter(f => /^world\.part[\w-]*\.json$/.test(f)).sort(); if (!parts.length) return 0;
  const w = readJSON(file(rec)) || { schema_name: 'business-world', schema_version: '1', recording: rec, entities: [], keep: [] };
  for (const p of parts) { const x = readJSON(path.join(d, p)) || {}; for (const k of ['product', 'products', 'industry', 'organization', 'kind']) if (x[k] && !w[k]) w[k] = x[k];
    w.terms = [...new Set([...(w.terms || []), ...(x.terms || [])])]; if (x.frame_terms) w.frame_terms = [...new Set([...(w.frame_terms || []), ...x.frame_terms])]; w.entities = [...(w.entities || []), ...(x.entities || [])]; w.keep = [...(w.keep || []), ...(x.keep || [])]; w.elements = [...(w.elements || []), ...(x.elements || [])]; }
  fs.writeFileSync(file(rec), JSON.stringify(w, null, 1) + '\n'); for (const p of parts) fs.unlinkSync(path.join(d, p)); return parts.length;
}

const EMAILS = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;   // always replaced on learner screens (content/text.js)
// organization / brand names: the world's own and those of the other worlds of the same product (the world's `organization`;
// its words alone are not brand names). Matched as the phrase and its compact forms (TwinPines, twin_pines, twin-pines).
const orgForms = o => { const p = String(o || '').trim(); if (p.length < 3) return []; const w = p.split(/[\s_-]+/).filter(Boolean); return [...new Set([p, w.join(''), w.join('_'), w.join('-'), w.join('.')].map(x => x.toLowerCase()))]; };
function orgNames(w) {
  const out = [{ org: w.organization, forms: orgForms(w.organization) }];
  for (const r of PATHS.worldIds()) { const o = r === w.recording ? null : load(r); if (o && related(o, w) && o.organization && norm(o.organization) !== norm(w.organization) && !out.some(z => norm(z.org) === norm(o.organization))) out.push({ org: o.organization, forms: orgForms(o.organization) }); }
  return out;
}
// the organization named in a text (null when none)
function orgIn(text, orgs) {
  const lower = String(text).toLowerCase();
  for (const { org, forms } of orgs) if (forms.some(f => f.length >= 7 ? lower.includes(f) : new RegExp('(?<![\\p{L}\\p{N}])' + esc(f) + '(?![\\p{L}\\p{N}])', 'u').test(lower))) return org;
  return null;
}
const BCF = require('./business-content.js'), TECH = BCF.form;   // the programming form of a value (BUSINESS-CONTENT-14)
// The naming class of a world value (BUSINESS-CONTENT-14), from semantic evidence only, most specific first:
//   1. declared on the entry by its author ("naming"; "technical": true, a derived form "of" or a technical keep class mean technical)
//   2. the product concept of its field (an attribute concept: a Reference ID is a code), matched by its name or native labels
//   3. the product concept of its asset type ("type", or the asset id's type) → null when nothing declares it (the check asks for it)
const conceptIx = new Map();
function conceptsFor(products) {
  const key = [...new Set(products || [])].sort().join(','); if (conceptIx.has(key)) return conceptIx.get(key);
  const C = require('../knowledge/concepts.js'), ix = { byId: new Map(), attr: new Map() };
  for (const p of key ? key.split(',') : []) for (const c of ((C.load(p) || {}).concepts || [])) { if (!ix.byId.has(c.id)) ix.byId.set(c.id, c);
    if (c.kind === 'attribute') for (const l of [c.name, ...(c.native || [])]) if (l && !ix.attr.has(norm(l))) ix.attr.set(norm(l), c); }
  conceptIx.set(key, ix); return ix;
}
function namingOf(e, products) {
  if (!e) return null;
  if (BCF.NAMINGS.includes(e.naming)) return e.naming;
  if (e.technical === true || e.of !== undefined || e.class === 'technical') return 'technical';
  const ix = conceptsFor(products), a = e.field ? ix.attr.get(norm(e.field)) : null; if (a && a.naming) return a.naming;
  const t = e.type ? ix.byId.get(String(e.type).split('/').pop()) : null; if (t && t.naming) return t.naming;
  const at = e.asset ? ix.byId.get('asset-type:' + String(e.asset).split(':')[0]) : null; if (at && at.naming) return at.naming;
  return null;
}
function check(rec, opts = {}) {
  const E = [], W = [], w = load(rec);
  if (!w) return { E: ['no business world for ' + rec + ' (' + path.relative(PATHS.ROOT, file(rec)) + '; SAMPLE-CONTENT.md)'], W };
  if (w.schema_name !== 'business-world') E.push('world.json: schema_name must be "business-world"');
  if (w.recording !== rec) E.push('world.json: recording must be "' + rec + '"');
  if (!w.product) E.push('world.json: product is required (the service or application it shows; "products" lists further ones; concepts are optional)');
  const demo = w.kind === 'demo';
  if (w.kind !== undefined && !demo) E.push('world.json: kind is "demo" (the world of a demo recording) or absent (the general world of a guide recording)');
  if (!w.organization || !w.industry) E.push('world.json: organization and industry of the ' + (demo ? 'recorded' : 'general') + ' world are required');
  if (!w.terms.length) E.push('world.json: terms (tell-tale words of the ' + (demo ? 'recorded' : 'general') + ' world: its industry, organization, regulation and domain words) are required');
  if (w.frame_terms !== undefined && (!Array.isArray(w.frame_terms) || w.frame_terms.some(t => typeof t !== 'string' || !t.trim()))) E.push('world.json: frame_terms is a list of words (the vocabulary of the recorded frame, as written)');
  { const raw = readJSON(file(rec)) || {}, left = [...(raw.entities || []), ...(raw.keep || [])].filter(e => e && (e.ref || Array.isArray(e.refs)) && !(e.from || e.text)).length; if (left) E.push('world: ' + left + ' entr' + (left === 1 ? 'y names' : 'ies name') + ' a text by "ref" that is not resolved (world.js --recording ' + rec + ' --check resolves them; an unknown ref is not on the screens)'); }
  const C = require('../knowledge/concepts.js'), nat = C.native(products(w)), known = products(w).map(p => C.load(p)).filter(Boolean), concepts = known.length ? { concepts: known.flatMap(k => k.concepts || []) } : null;
  const orgs = orgNames(w), from = new Map(), ids = new Map();
  for (const e of w.entities) {
    if (from.has(e.from)) E.push('world: "' + e.from + '" is mapped twice'); from.set(e.from, e);
    if (!e.asset || !/^[a-z][a-z0-9-]*:[a-z0-9]+(-[a-z0-9]+)*$/.test(e.asset)) E.push('world: "' + String(e.from).slice(0, 50) + '": asset identity "<type>:<id>" is required');
    if (!e.field) W.push('world: "' + String(e.from).slice(0, 50) + '": field (name, description, alias, …) missing');
    if (e.type && concepts && !(concepts.concepts || []).some(c => c.id === e.type)) W.push('world: "' + String(e.from).slice(0, 50) + '": type ' + e.type + ' is not a product concept');
    if (e.of !== undefined && !w.entities.some(o => o.asset === e.of && o.field === 'name')) E.push('world: "' + String(e.from).slice(0, 50) + '": "of" names ' + e.of + ', which has no name entry (a technical form is derived from the name of its asset; a name shown only inside other texts is still an entry: "from" the name as the record has it)');
    if (e.of !== undefined && !e.technical) W.push('world: "' + String(e.from).slice(0, 50) + '": "of" is for technical forms (ids, file names): add "technical": true');
    if (nat.has(norm(e.from)) && norm(e.from) !== norm(e.to)) E.push('world: "' + e.from + '" is a native product label (concepts): keep it');
    // the name form follows the value's naming class, never the recorded spelling (BUSINESS-CONTENT-14): the world is the source of every name, so a
    // business name is in words even when the recording typed a placeholder like "testDomain"; a technical identifier keeps its convention
    if (e.naming !== undefined && !BCF.NAMINGS.includes(e.naming)) E.push('world: "' + String(e.from).slice(0, 50) + '": naming is "business", "technical" or "code"');
    for (const m of BCF.nameForm(String(e.to), { from: String(e.from), naming: namingOf(e, products(w)), source: true, what: e.asset + (e.field ? ' ' + e.field : '') }).errors) E.push('world: ' + m);
    if (e.field === 'name') { const k = e.asset + '|' + norm(e.to); if (ids.has(norm(e.to)) && ids.get(norm(e.to)) !== e.asset) E.push('world: "' + e.to + '" names two assets (' + ids.get(norm(e.to)) + ', ' + e.asset + ')'); ids.set(norm(e.to), e.asset); }
    if (/^(name|description|alias|examples?)$/.test(e.field || '') && e.from !== e.to) { const o = orgIn(String(e.to), orgs); if (o) E.push('world: typed value "' + String(e.to).slice(0, 50) + '" (' + (e.field) + ' of "' + String(e.from).slice(0, 40) + '") names the organization' + (o === w.organization ? '' : ' of another world') + ': typed sample values never name the organization (SAMPLE-CONTENT.md)'); }
  }
  // a name that repeats an alias of its own asset says nothing new (and one shown string cannot be both in a later context; BUSINESS-CONTENT-5)
  { const names = new Map(w.entities.filter(e => e.field === 'name' && e.from !== e.to).map(e => [e.asset + '|' + norm(e.to), e]));
    for (const e of w.entities) if (/^alias/i.test(e.field || '') && names.has(e.asset + '|' + norm(e.to))) W.push('world: "' + e.to + '" is both the name and an alias of ' + e.asset + ': give the name or the alias another value (BUSINESS-CONTENT-5)'); }
  for (const other of demo ? [] : PATHS.worldIds().filter(r => r !== rec)) {   // demo worlds keep their recorded values: nothing to agree on
    const o = load(other); if (!o || o.kind === 'demo' || !related(o, w)) continue;
    const om = new Map(o.entities.map(e => [e.from, e]));
    for (const e of w.entities) { const x = om.get(e.from); if (x && x.to !== e.to) E.push('world: "' + String(e.from).slice(0, 50) + '" is "' + String(e.to).slice(0, 40) + '" here but "' + String(x.to).slice(0, 40) + '" in the world of ' + other + ' (one general world per tenant: use the same value)'); if (x && x.asset !== e.asset) W.push('world: "' + String(e.from).slice(0, 50) + '" has asset ' + e.asset + ' here, ' + x.asset + ' in ' + other); }
  }
  for (const k of w.keep) { const p = String(k.text).split(/\s*[,;]\s*/); if (p.length > 2 && keepTexts(k).length === 1) W.push('world keep "' + String(k.text).slice(0, 50) + '…": read as one sentence (an item has more than 4 words, or it ends like a sentence); its items do not count separately: split it'); }
  // one value is either kept or mapped (L-191): a kept text (or an item of a kept list) that an entry also replaces is a contradiction to decide
  { const kept = new Set(w.keep.flatMap(keepTexts).map(norm));
    for (const e of w.entities) if (kept.has(norm(e.from)) && norm(e.from) !== norm(e.to)) E.push('world: "' + String(e.from).slice(0, 50) + '" is kept (keep list) and mapped to "' + String(e.to).slice(0, 40) + '": decide which (remove the entry or the keep item)'); }
  for (const k of w.keep) if (k.class === 'business') { const o = orgIn(String(k.text), orgs); if (o) E.push('world keep "' + String(k.text).slice(0, 50) + '" (business) names the organization' + (o === w.organization ? '' : ' of another world') + ': rebind it to a value of this world (SAMPLE-CONTENT.md)'); }
  for (const k of w.keep) if (!/^(native|technical|configuration|business)$/.test(k.class || '')) E.push('world keep "' + String(k.text).slice(0, 50) + '": class native, technical, configuration or business');
  if (opts.coverage !== false) {
    const cv = coverage(rec);
    if (cv.unavailable) W.push('coverage not checked: ' + (demo ? 'no Demo Reference of this recording is in the library' : 'the recording is not available'));
    const fq = demo ? [] : cv.items.filter(i => i.frequent); if (fq.length) W.push(fq.length + ' string(s) shown on most screens are neither mapped nor kept (interface or business? keep or map them), e.g. ' + fq.slice(0, 6).map(i => '"' + i.text.slice(0, 40) + '"').join(', '));
    if (!demo) cv.items = cv.items.filter(i => !i.frequent);   // a demo world names every text of its screens (a packed screen holds hidden panes too)
    // a keep item that matches nothing on the screens protects nothing (a typo, or another recording's value): said, never silently ignored
    if (!cv.unavailable && cv.seen) { const seen = cv.seen(), dead = [...new Set(w.keep.map(T.keepEntry).filter(Boolean).flatMap(e => e.items.length ? e.items : [e.text]))].filter(t => { const k = norm(t); return k.length >= 2 && !seen.some(x => x === k || x.includes(k)); });
      if (dead.length) W.push(dead.length + ' keep item(s) match nothing on the recording screens (a typo, or a text of another recording?), e.g. ' + dead.slice(0, 6).map(t => '"' + t.slice(0, 40) + '"').join(', ')); }
    if (cv.items.length) E.push(cv.items.length + ' business string(s) on the recording screens are neither mapped nor kept (node factory/content/world.js --recording ' + rec + '), e.g. ' + cv.items.slice(0, 6).map(i => '"' + i.text.slice(0, 40) + '"').join(', '));
  }
  return { E, W };
}

module.exports = { namingOf, conceptsFor, checkPart, products, orgNames, orgIn, file, load, effective, referenceMap, customer, known, recordCustomer, writeCustomer, screenMap, recordScreens, names, coverage, texts, resolve, mergeParts, source, refOf, refRecording, check, TECH, wordRe, keepTexts };

// A demo world's authoring list: candidates by screen, in the reference's story order, each with its ref (a world entry may name the text
// by it), its element (#capture id) and how many screens show it. part "k/n": the k-th of n parts (consecutive screens of about the same
// amount of text), so several authors can write world.part<k>.json side by side; the texts on most screens (product chrome) come with part 1.
function demoParts(rec, part) {
  const cv = coverage(rec), src = source(rec), flow = readJSON(PATHS.internal(src.ref, 'flow.json')) || { steps: [] };
  const order = [...new Set([...(flow.steps || []).map(st => st.node_key), ...cv.order])], pos = n => { const i = order.indexOf(n); return i < 0 ? 1e9 : i; };
  // every text counts: a demo's packed screens hold the whole page state (hidden panes and trees too), so a text on most screens is often business content
  const byScreen = new Map(order.map(n => [n, []]));
  for (const i of cv.items) { const first = [...i.nodes].sort((a, b) => pos(a) - pos(b))[0] || i.first; (byScreen.get(first) || byScreen.set(first, []).get(first)).push(i); }
  const screens = [...byScreen].filter(([, l]) => l.length), size = l => l.reduce((a, i) => a + 40 + Math.min(i.text.length, 200), 0);
  let k = 1, n = 1; if (part) { const m = String(part).match(/^(\d+)\/(\d+)$/); if (!m || +m[1] < 1 || +m[1] > +m[2]) throw new Error('--part k/n, e.g. 1/2'); k = +m[1]; n = +m[2]; }
  // parts of about the same amount of text, in story order (a screen with many texts may continue in the next part)
  const total = screens.reduce((a, [, l]) => a + size(l), 0), groups = Array.from({ length: n }, () => []); let acc = 0;
  for (const [nd, l] of screens) for (const i of l) { const g = groups[Math.min(n - 1, Math.floor(acc / (total / n)))], last = g[g.length - 1]; if (last && last[0] === nd) last[1].push(i); else g.push([nd, [i]]); acc += size([i]); }
  return { cv, src, groups, pos, k, n };
}
function demoListing(rec, part) {
  const { cv, src, groups, pos, k, n } = demoParts(rec, part), mine = groups[k - 1], S = nd => 'S' + (pos(nd) + 1), out = [];
  out.push('# Business world of ' + rec + ' (demo recording)' + (n > 1 ? ' · part ' + k + ' of ' + n : ''), '',
    'Reference read: ' + path.relative(PATHS.ROOT, src.ref) + ' (screens S<n> in its story order) · world: ' + path.relative(PATHS.ROOT, file(rec)) + (n > 1 ? ' · write this part to ' + path.relative(PATHS.ROOT, path.join(path.dirname(file(rec)), 'world.part' + k + '.json')) : '') + ' · products: ' + (src.products || []).join(', '),
    'Texts not yet mapped or kept: ' + mine.reduce((a, [, l]) => a + l.length, 0) + ' here' + (n > 1 ? ' (' + cv.items.length + ' in all parts)' : '') + '. Name a text by its ref ("ref": "<ref>"); --check copies the text in. A text longer than 200 characters is shown cut (its length follows).',
    'Asset ids: "<type>:<the recorded name in kebab-case>" (e.g. ai-model:credit-risk-model), so that every part names the same thing the same way.' + (n > 1 ? ' Check this part alone: --check --part ' + k + '/' + n + ' (never the whole world while other parts are being written).' : ''), '');
  for (const [nd, l] of mine) { out.push('## ' + S(nd) + ' `' + nd + '`'); for (const i of l) out.push('- ' + i.ref + (i.id ? ' #' + i.id : '') + ' "' + i.text.replace(/\s+/g, ' ').slice(0, 200) + (i.text.length > 200 ? '…" (' + i.text.length + ' chars)' : '"') + (i.screens > 1 ? ' · ' + i.screens + ' screens' : '') + (i.entered ? ' · ENTERED' + (i.entered.field ? ' in "' + i.entered.field + '"' : '') + ' (' + i.entered.kind + ')' : '')); out.push(''); }
  return out.join('\n');
}

// one part of a demo world, alone: its entries are valid and every text of its share of the listing is mapped or kept → { E, W }
function checkPart(rec, part) {
  const { cv, groups, k } = demoParts(rec, part), f = path.join(path.dirname(file(rec)), 'world.part' + k + '.json'), x = readJSON(f), E = [], W = [];
  if (!x) return { E: ['no ' + path.relative(PATHS.ROOT, f)], W };
  const byRef = new Map(cv.items.map(i => [i.ref, i.text])), done = new Set(), from = new Set();
  const textOfEntry = e => e.ref ? byRef.get(String(e.ref).replace(/^@/, '')) : e.from || e.text;
  for (const e of x.entities || []) { const t = textOfEntry(e); if (e.ref && !t) { E.push('unknown ref ' + e.ref); continue; } if (!t) { E.push('an entity without "ref" or "from"'); continue; }
    if (from.has(t)) E.push('"' + t.slice(0, 50) + '" is mapped twice'); from.add(t); done.add(t);
    if (!e.asset || !/^[a-z][a-z0-9-]*:[a-z0-9]+(-[a-z0-9]+)*$/.test(e.asset)) E.push('"' + t.slice(0, 50) + '": asset identity "<type>:<id>" is required'); if (!e.field) W.push('"' + t.slice(0, 50) + '": field missing'); }
  for (const kp of x.keep || []) { if (!/^(native|technical|configuration|business)$/.test(kp.class || '')) E.push('keep "' + String(kp.text || kp.ref || (kp.refs || []).join(',')).slice(0, 40) + '": class native, technical, configuration or business');
    for (const r of kp.refs || (kp.ref ? [kp.ref] : [])) { const t = byRef.get(String(r).replace(/^@/, '')); if (t) done.add(t); else E.push('unknown ref ' + r); } if (kp.text) done.add(kp.text); }
  const left = groups[k - 1].flatMap(([, l]) => l).filter(i => !done.has(i.text));
  if (left.length) E.push(left.length + ' text(s) of this part are neither mapped nor kept, e.g. ' + left.slice(0, 8).map(i => i.ref + ' "' + i.text.slice(0, 40) + '"').join(', '));
  return { E, W };
}

if (require.main === module) {
  const a = process.argv.slice(2), rec = a[a.indexOf('--recording') + 1];
  if (!rec || a.indexOf('--recording') < 0) { console.error('usage: world.js --recording <id> [--check] [--part k/n]'); process.exit(1); }
  if (a.includes('--check') && a.includes('--part')) { const r = checkPart(rec, a[a.indexOf('--part') + 1]); r.W.slice(0, 30).forEach(x => console.log('WARN  ' + x)); r.E.forEach(x => console.log('ERROR ' + x)); console.log(r.E.length ? 'Part check: ' + r.E.length + ' error(s)' : 'Part check passed'); process.exit(r.E.length ? 1 : 0); }
  if (a.includes('--check')) {
    const m = mergeParts(rec); if (m) console.log('Merged ' + m + ' part file(s) into ' + path.relative(PATHS.ROOT, file(rec)));
    const rs = resolve(rec); if (rs.resolved) console.log('Resolved ' + rs.resolved + ' text ref(s)'); if (rs.unknown.length) console.log('ERROR unknown ref(s), not on the screens: ' + rs.unknown.slice(0, 20).join(', '));
    const r = check(rec); r.W.forEach(x => console.log('WARN  ' + x)); r.E.forEach(x => console.log('ERROR ' + x)); console.log(r.E.length ? 'World check: ' + r.E.length + ' error(s)' : 'World check passed (' + rec + ')'); process.exit(r.E.length || rs.unknown.length ? 1 : 0);
  }
  const src0 = source(rec);
  if (src0 && src0.kind === 'demos') { try { console.log(demoListing(rec, a.includes('--part') ? a[a.indexOf('--part') + 1] : null)); } catch (e) { console.error(e.message); process.exit(1); } process.exit(0); }
  { const ID = require('./identity.js'), mine = ID.sameScope(rec), own = load(rec);   // declared organization first; a shared host is no evidence
    const tpl = PATHS.worldIds().filter(r => r !== rec && load(r) && (mine.length ? mine.includes(r) : related(load(r), own)));
    console.log('Recording: ' + path.relative(PATHS.ROOT, PATHS.recordings('guides', rec)) + ' (world: ' + path.relative(PATHS.ROOT, file(rec)) + (load(rec) ? '' : ', not written yet') + ')');
    console.log('Template world (same ' + (mine.length ? 'declared organization' : 'product') + '): ' + (tpl.map(r => path.relative(PATHS.ROOT, file(r))).join(', ') || 'none') + '\n'); }
  const cv = coverage(rec);
  if (cv.unavailable) { console.log('The recording ' + rec + ' is not available (restore it first).'); process.exit(1); }
  console.log('# Business strings of ' + rec + ' not mapped or kept by its world (' + cv.items.length + ', across ' + cv.screens + ' screens)', '', 'Map each to the general world (entities) or keep it with a class (SAMPLE-CONTENT.md). Count = screens showing it; first = first screen.', '');
  console.log('Entered values (typed or searched) are marked ENTERED: the region rule never hides them. Decide for each: business content to map, a technical or native value to keep, or a dependency that must stay identical to another value.', '');
  for (const i of cv.items) console.log('- ' + (i.frequent ? '(on most screens) ' : '') + '"' + i.text.replace(/\s+/g, ' ').slice(0, 160) + '" · ' + i.screens + ' · ' + (i.first || 'input') + (i.steps ? ' · steps ' + i.steps : '')
    + (i.entered ? ' · ENTERED' + (i.entered.field ? ' in "' + i.entered.field + '"' : '') + ' (' + i.entered.kind + ', steps ' + i.entered.steps + ')' + (i.entered.dep ? (i.entered.dep.after ? ' · LIKELY DEPENDENCY: also shown as a result at step ' + i.entered.dep.after + ' (the search text must keep finding it)' : ' · LIKELY DEPENDENCY: already shown at step ' + i.entered.dep.before + ' before it was entered (an existing asset or a picked choice?)') : '') : ''));
}
