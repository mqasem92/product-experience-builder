'use strict';
/**
 * Product Experience Builder: business content of a Presales Demo (Phase 2B). Applies the shared intelligence (business
 * content standard, business identity, context worlds) to a demo's content map; content-map entities may carry
 *   "asset": "<type>:<id>"   the business thing the value belongs to (one asset = one name on every screen and reference)
 *   "field": "name | description | alias | …"   the field it fills · "type": the concept ("<product>/asset-type:policy")
 *
 *   lint(map)                          { errors, warnings }: written values (content/business-content.js); errors only
 *                                      for values whose asset is declared
 *   continuity(map, composed)          { errors, warnings }: one asset keeps one name; one text, one replacement per screen
 *   identities(entity, recordings)     the business identities of an entity's recorded value (docs/contracts/identity.md)
 *   pairs(map, hits, recordingOf)      what a built demo adds to its context's world (content/world.js recordCustomer)
 *   known(slug, recordings)            { reuse, vocabulary }: the context world's entries of these recordings, and its others
 *   conflicts(map, slug, recordings)   entities that differ from the context world
 *   used(map, hits, recordingOf, images)   the parts of a content map that changed something, by recording (world.js recordScreens)
 *   unmatched(map, screens)            entities no screen shows, with the spelling the screen uses when it is nearly the same
 *   stringsOf(file, baseline)          { texts, all }: the distinct texts of a screen (all: also <title> and every attribute value), kept per screen file
 *   nodesOf(file, baseline)            [text, capture id, attribute name | 0]: every text node and text attribute of a screen in document order
 *   relevant(ents, node, strings)      the entities that can change this screen (a screen's result depends on these only: the per-screen memos are keyed by them)
 *   plan(map)                          the patterns of leftovers() (full, part, terms), also asked of a screen while it is personalized
 *   keepFinals(finals, plan)           the collected texts of a personalized screen that leftovers() and sourceWorld() can need
 *   sourceWorld(map, screens)          texts on the given screens that still hold a source term or a raw entity ("&amp;"): [{ node, id, text, terms, raw }]
 *   configured(map)                    { adapted, noBasis }: entities that are product configuration (class "configured", basis = its citation)
 */
const T = require('../content/text.js'), MEMO = require('../platform/memo.js');
const BC = require('../content/business-content.js'), ID = require('../content/identity.js'), WD = require('../content/world.js');
const typeOf = t => String(t || '').split('/').pop().replace(/^asset-type:/, '').replace(/-/g, ' ');
const productOf = t => /\//.test(t || '') ? String(t).split('/')[0] : null;

function lint(map, opts = {}) {
  const errors = [], warnings = [], ents = map.entities || [];
  // the products whose concepts give a value's naming class (BUSINESS-CONTENT-14): the caller's, and those its entries name
  const prods = [...new Set([...(opts.products || []), ...ents.map(e => productOf(e.type)).filter(Boolean)])];
  const nameOf = asset => (ents.find(e => e.asset === asset && e.field === 'name') || {}).to;
  const one = (label, e, role) => {
    if (e.derived) return;
    // the recording may store a character as its HTML code ("HR &amp; Workforce"): a new text writes the character, or the code shows as written
    const raw = String(e.to).match(RAW_REF); if (raw) errors.push(label + ': "' + raw[0] + '" would show as written: write the character itself ("' + T.decode(raw[0]) + '")');   // a technical form or composite text derived from the world: no authored prose
    const o = { role, type: e.type ? typeOf(e.type) : e.asset ? String(e.asset).split(':')[0] : '', name: e.asset && e.field !== 'name' ? nameOf(e.asset) : undefined };
    // a translation keeps the form of what it translates: only what the recorded text did not already have is reported (a short fragment of a
    // rich description, a policy name used as its description, a recorded "Terms related to …" stay what they were)
    const kind = m => m.replace(/\s*\(.*?\)/g, '').slice(0, 40), was = e.from ? new Set(Object.values(BC.lint(e.from, o)).flat().map(kind)) : new Set();
    const r = BC.lint(e.to, o), fresh = m => !was.has(kind(m));
    for (const m of r.errors.filter(fresh)) (e.asset && !e.world ? errors : warnings).push(label + ': ' + m);   // an identity inherited from the business world counts as before (warning)
    // without a declared asset the kind of text is a guess (a long company name is not a thin description)
    for (const m of r.warnings.filter(fresh)) if (e.asset || e.field || !/^thin /.test(m)) warnings.push(label + ': ' + m);
    // name form by naming class (BUSINESS-CONTENT-14): declared on the entry (a brief name, an identifier stem), or given by the product
    // concept of its field or asset type; spelling only detects the form
    if (e.from) { if (e.naming !== undefined && !BC.NAMINGS.includes(e.naming)) errors.push(label + ': naming is "business", "technical" or "code"');
      const nf = BC.nameForm(e.to, { from: e.from, naming: WD.namingOf(e, prods) });
      nf.errors.forEach(m => (e.asset && !e.world ? errors : warnings).push(label + ': ' + m)); nf.warnings.forEach(m => warnings.push(label + ': ' + m)); }
  };
  for (const e of ents) if (e && e.from && e.to && !/^(person|initials|metric|value|system)$/.test(e.kind || '')) one('"' + String(e.to).slice(0, 60) + '"', e, /^(name|alias|id|label)$/.test(e.field || '') ? 'name' : BC.role(e.from, e.field));
  for (const e of map.elements || []) if (e) for (const to of e.texts !== undefined ? (Array.isArray(e.texts) ? e.texts : []) : e.to ? [e.to] : []) if (to) one('element #' + e.id, { ...e, to }, BC.role(to, e.field));
  return { errors, warnings };
}
function continuity(map, composed) {
  const errors = [], warnings = [], ents = (map.entities || []).filter(e => e && e.from && e.to), by = new Map();
  for (const e of ents) if (e.asset && e.field === 'name') { const l = by.get(e.asset) || new Set(); l.add(e.to); by.set(e.asset, l); }
  for (const [a, l] of by) if (l.size > 1) (composed ? errors : warnings).push('asset ' + a + ' has several names (' + [...l].map(x => '"' + x + '"').join(', ') + '): one asset keeps one name on every screen (a short form is field "alias")');
  const overlap = (a, b) => !a.screens || !b.screens || a.screens.some(s => b.screens.includes(s));
  ents.forEach((e, i) => { for (const o of ents.slice(i + 1)) if (o.from === e.from && o.to !== e.to && overlap(e, o)) warnings.push('"' + e.from + '" maps to both "' + e.to + '" and "' + o.to + '" on the same screens'); });
  return { errors, warnings };
}
const identities = (e, recordings) => e.asset && e.field ? recordings.filter(Boolean).map(world => ({ product: productOf(e.type), tenant_host: ID.tenantHost(world), scope: ID.scopeOf(world), world, asset: e.asset, field: e.field })) : [];
function pairs(map, hits, recordingOf) {
  return (map.entities || []).filter(e => e.asset && e.field && hits.some(h => h.entity === e.from))
    .map(e => ({ value: e.from, to: e.to, asset: e.asset, type: e.type, identities: identities(e, [...new Set(hits.filter(h => h.entity === e.from).map(h => recordingOf(h.node)))]) }))
    .filter(p => p.identities.length);
}
const belongs = (id, recordings) => !!id && recordings.some(r => id.world === r || (!!id.scope && id.scope === ID.scopeOf(r)));
function known(slug, recordings) {
  const w = slug ? WD.customer(slug) : { entries: [] }, reuse = [], vocabulary = [];
  for (const e of w.entries) (belongs(e.identity, recordings) ? reuse : vocabulary).push(e);
  return { reuse, vocabulary };
}
function conflicts(map, slug, recordings) {
  if (!slug) return [];
  const w = WD.customer(slug), out = [], shown = WD.screenMap(slug, recordings).entities, over = (a, b) => !a.screens || !b.screens || a.screens.some(s => b.screens.includes(s));
  for (const e of map.entities || []) {
    const ids = identities(e, recordings), k = ids.length ? WD.known(w, e.from, ids).entry : null;
    if (k && k.to !== e.to) out.push('"' + e.from + '" → "' + e.to + '" differs from this context\'s world, which says "' + k.to + '" (used by ' + k.guide + '): use one name, or keep the difference deliberately');
    const x = k ? null : shown.find(o => o.from === e.from && (o.match === 'exact') === (e.match === 'exact') && over(o, e));
    if (x && x.to !== e.to) out.push('"' + e.from + '" → "' + e.to + '" differs from this context\'s world, which says "' + x.to + '": use one name, or keep the difference deliberately');
  }
  return out;
}
const bare = x => String(x == null ? '' : x).replace(/^#/, '');
function used(map, hits, recordingOf, images) {
  const out = new Map(), recs = [...new Set(hits.map(h => recordingOf(h.node)).filter(Boolean))];
  const put = (rec, kind, x) => { if (!rec) return; const m = out.get(rec) || { entities: [], elements: [], images: [], source_terms: [...new Set((map.source_terms || []).filter(Boolean))] }; if (!m[kind].includes(x)) m[kind].push(x); out.set(rec, m); };
  for (const e of map.entities || []) for (const h of hits) if (h.entity === e.from && (!e.screens || e.screens.includes(h.node))) put(recordingOf(h.node), 'entities', e);
  for (const e of map.elements || []) for (const h of hits) if (h.element === bare(e.id) && h.node === e.node_key) put(recordingOf(h.node), 'elements', e);
  for (const r of map.images || []) for (const rec of images ? new Set(images.filter(x => (r.alt ? x.alt === r.alt : x.id === bare(r.id)) && (!r.screens || r.screens.includes(x.node))).map(x => recordingOf(x.node))) : recs) put(rec, 'images', r);
  return out;
}

// every text of a screen, as the personalization reads it; kept per screen file
// one walk of a screen gives its strings (stringsOf) and its text nodes in document order (nodesOf); both are kept per screen file
function scanScreen(file, baseline) {
  const base = [MEMO.fileHash(file), baseline ? MEMO.sha(JSON.stringify(baseline)) : null], ks = MEMO.key('screen-strings', ...base), kn = MEMO.key('screen-nodes', ...base);
  const s = new Set(), all = new Set(), nodes = [], add = (t, shown, id, where) => { const x = String(t).trim(); if (!x) return; all.add(x); nodes.push([x, id, where]); if (shown && x.length > 1) s.add(x); };
  T.walk(T.readPacked(file).html, (t, c) => { add(t, c.tag !== 'title', c.id, 0); }, (n, v, c) => { add(v, true, c.id, n); });
  const r = { texts: [...s], all: [...all] }; MEMO.put('screen-strings', ks, r); MEMO.put('screen-nodes', kn, nodes); return { ...r, nodes };
}
function stringsOf(file, baseline) {
  const was = MEMO.get('screen-strings', MEMO.key('screen-strings', MEMO.fileHash(file), baseline ? MEMO.sha(JSON.stringify(baseline)) : null));
  return was || scanScreen(file, baseline);
}
// [text, nearest capture id | null, 0 for a text node or the attribute's name], every non-blank text node and text attribute in document order
function nodesOf(file, baseline) {
  const was = MEMO.get('screen-nodes', MEMO.key('screen-nodes', MEMO.fileHash(file), baseline ? MEMO.sha(JSON.stringify(baseline)) : null));
  return was || scanScreen(file, baseline).nodes;
}
const textsOf = (file, baseline) => stringsOf(file, baseline).texts;
// What of a map can change one screen: an entity (that applies to it) whose value is, or is part of, a string of the screen.
// A screen's personalization depends on these entities only, so a per-screen memo keyed by them stays valid when another
// entity is edited. The tests are generous (substring of any text, title and attribute values included; the start of a truncated long value).
const blobs = new WeakMap();
function relevant(ents, node, st) {
  let b = blobs.get(st);
  if (!b) { b = { blob: '\n' + st.all.join('\n') + '\n', cut: st.all.filter(t => t.length >= 24).map(T.truncCore) }; blobs.set(st, b); }
  return ents.filter(e => {
    if (!e || !e.from || e.to === undefined || (e.screens && !e.screens.includes(node))) return false;
    const f = String(e.from).trim();
    return !f || b.blob.includes(f) || (e.from.length >= 40 && b.cut.some(t => t.length >= 24 && e.from.startsWith(t)));
  });
}
// everything besides the screen's own content that decides how a map personalizes it (the key of a per-screen memo)
const lookParts = (map, node, st) => [relevant((map.entities || []).filter(e => e && e.from && e.to !== undefined), node, st).map(e => sig(e, true)), (map.elements || []).filter(e => e && e.node_key === node), map.email === undefined ? null : map.email];
const sig = (e, withTo) => [e.from, ...(withTo ? [e.to] : []), e.match || '', e.screens || null, e.except || null];
const enc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const flat = t => String(t).normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
function unmatched(map, screens) {
  // an entry expanded from the business world names a text of some screen of the reference, not necessarily of a shown one: not reported
  const ents = (map.entities || []).filter(e => e && e.from && e.to !== undefined && !e.world), found = new Set();
  for (const s of screens) {   // a screen that carries its strings and key is remembered by the entities that can change it (not by their values: editing a "to" finds the same)
    const rel = s.all ? relevant(ents, s.node, s) : ents, k = s.key ? MEMO.key('screen-found', s.key, s.node, rel.map(e => sig(e))) : null, was = k ? MEMO.get('screen-found', k) : undefined;
    let hit = was; if (!hit) { hit = [...new Set(T.personalize(s.texts.map(t => '<p>' + enc(t) + '</p>').join(''), T.compile({ entities: rel, email: false }, s.node), s.node).hits.filter(h => h.entity).map(h => h.entity))]; if (k) MEMO.put('screen-found', k, hit); }
    hit.forEach(x => found.add(x));
  }
  return ents.filter(e => !found.has(e.from)).map(e => {
    const f = flat(e.from), mine = screens.filter(s => !e.screens || e.screens.includes(s.node));
    const near = mine.flatMap(s => s.texts).find(t => flat(t).includes(f)), away = !near && screens.some(s => s.texts.some(t => t.includes(e.from)));
    return { from: e.from, near: near || null, away };
  });
}
// What personalization left on the screens. screens: [{ node, html }] (personalized; packed or full, content/text.js readPacked)
//   names   people and organizations the map replaces that are still anywhere in a screen, hidden text included: [{ text, nodes }]
//   terms   texts that still hold one of the map's source_terms: [{ text, nodes }]
const COMMON = /^(Deleted|Unknown|User|Users|Admin|Team|Group|Demo|Organization|Company|Data)$/;
function plan(map) {
  const ents = (map.entities || []).filter(e => e && e.from && e.to), kept = ents.map(e => e.to).join(' '), who = ents.filter(e => /^(person|organization)$/.test(e.kind));
  const re = (l, f) => l.length ? new RegExp(l.map(T.bounded).join('|'), f) : null;
  return { full: re(who.map(e => e.from).filter(f => /\p{L}{3}/u.test(f) && !kept.includes(f)), 'iu'), terms: re((map.source_terms || []).filter(Boolean).map(String), 'iu'),
    part: re([...new Set(who.flatMap(e => e.from.split(/[^\p{L}'-]+/u)).filter(w => /^\p{Lu}[\p{L}'-]{3,}$/u.test(w) && !COMMON.test(w) && !new RegExp(T.bounded(w), 'u').test(kept)))], 'u') };
}
// screens: { node, html } (walked here), or { node, finals: [[text, id]], match } as personalize() collected them (T.personalize with opts.collect and opts.scan = plan(map).full)
function leftovers(map, screens) {
  const { full, terms, part } = plan(map);
  const names = new Map(), left = new Map(), add = (m, t, n) => { const k = t.replace(/\s+/g, ' ').trim().slice(0, 160); (m.get(k) || m.set(k, new Set()).get(k)).add(n); };
  for (const s of screens) {
    const see = t => { if (part && part.test(t)) add(names, t, s.node); if (terms && terms.test(t)) add(left, t, s.node); };
    if (s.finals) s.finals.forEach(([t]) => see(t)); else T.walk(s.html, see, (n, v) => see(v));
    const m = s.finals ? s.match : (() => { const x = full && full.exec(s.html); return x ? x[0] : null; })(); if (m) add(names, m, s.node);   // also in attributes nobody sees
  }
  const list = m => [...m].map(([text, n]) => ({ text, nodes: [...n] }));
  return { names: list(names), terms: list(left) };
}
// Texts of the screens the demo shows that still hold a content-map source term or a raw HTML reference ("&amp;" after decoding: the
// recording's text was escaped twice, or a replacement carried one). A review aid for the author: what belongs to the customer's world is adapted.
const RAW_REF = /&(?:#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/i;
function sourceWorld(map, screens) {
  const terms = (map.source_terms || []).filter(Boolean).map(String).map(w => [w, new RegExp(T.bounded(w), 'iu')]), out = new Map();
  for (const s of screens) for (const [text, id] of s.finals || []) {
    const t = text.replace(/\s+/g, ' ').trim(); if (!t) continue;
    const found = terms.filter(([, re]) => re.test(t)).map(([w]) => w), raw = RAW_REF.test(t);
    if (!found.length && !raw) continue;
    const k = [s.node, id || '', t].join('\u0000'); if (!out.has(k)) out.set(k, { node: s.node, id: id || null, text: t.length > 160 ? t.slice(0, 160) + '…' : t, terms: found, raw });
  }
  return [...out.values()];
}
// of a personalized screen's texts, those leftovers() and sourceWorld() can ever need (a memo keeps these, not all of them)
const keepFinals = (finals, pl) => finals.filter(([t]) => (pl.part && pl.part.test(t)) || (pl.terms && pl.terms.test(t)) || RAW_REF.test(t));
// the quick check shows each replacement once per screen: a memo keeps one hit per replacement with its number of occurrences (n), not every occurrence
const distinctHits = hits => { const m = new Map(); for (const h of hits) { const k = [h.entity, h.element, h.email, h.where, h.before, h.after].join(' '), x = m.get(k); if (x) x.n++; else m.set(k, { ...h, n: 1 }); } return [...m.values()]; };
function configured(map) {
  const cs = (map.entities || []).filter(e => e && e.class === 'configured' && e.from && e.to !== undefined);
  return { adapted: cs.filter(e => e.basis), noBasis: cs.filter(e => !e.basis) };
}
// ---- the recording's business world (content/world.js, kind "demo"): the customer map is written by identity, the engine applies it ----
// A world-backed content map may name what it translates instead of copying recorded texts:
//   { "asset": "<type>:<id>", "field": "name", "to": "…" }   every text of the world with that identity
//   { "ref": "<8 hex>", "to": "…" }                           one text of the world (pack/world.md and pack/prose list the refs)
//   "keep": [{ "asset" | "ref" | "type", "reason" }]           world texts this demo leaves as captured, deliberately (type: every asset of a concept or asset type)
// expand(map, worlds) turns them into ordinary entities (from = the recorded text, with the world's asset, field, type and match), derives
// the technical forms (ids, file names: "technical", "of") and the composite texts ("parts") of what was translated, adds the worlds'
// terms to source_terms and cites a configured type's basis from its product concept. worlds: [{ rec, world }] (WD.load, kind "demo").
const wordsOf = s => String(s).match(/[\p{L}\p{N}]+/gu) || [];
const CASES = [w => w, w => w.toLowerCase(), w => w.toUpperCase(), w => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w];
// the technical form of a renamed asset: the old name as it is written inside the identifier (separator and case), replaced by the new one in the same form
function derive(tech, oldName, newName) {
  const ow = wordsOf(oldName), nw = wordsOf(newName); if (!ow.length || !nw.length) return null;
  for (const sep of ['_', '-', ' ', '.', '']) for (const c of CASES) {
    const form = ow.map(c).join(sep); if (form.length < 4 || !tech.includes(form)) continue;
    return tech.split(form).join(nw.map(c).join(sep));
  }
  return null;
}
const refOf = t => WD.refOf(t);
// a name or identifier is also replaced inside longer texts (a risk titled "… [AIUC-ID]", a breadcrumb); a long text is replaced whole
const defaultMatch = (w, e = {}) => e.match || w.match || (String(w.from).length > 120 || !/\p{L}{2}/u.test(w.from) ? 'exact' : 'words');
function conceptOf(type, products) {
  if (!type) return null; const C = require('../knowledge/concepts.js'), p = productOf(type), id = String(type).replace(/^[^/]*\//, '');
  for (const pr of p ? [p] : products) { const c = ((C.load(pr) || {}).concepts || []).find(x => x.id === id); if (c) return c; }
  return null;
}
const basisOf = c => c && c.configurable && c.configurable.value ? c.configurable.note + ' (' + (c.configurable.sources || []).map(s => s.doc + (s.page ? ' p.' + s.page : '') + (s.ref ? ' ' + s.ref : '')).join('; ') + ')' : null;
// opts.pages: Map asset → the node keys of its own pages (an authored { asset, from } entry applies there only: a configured value of one record)
// opts.adapt: the approved frame adapts the reference's frame (request frame.approach "adapt"): its frame terms count as source terms
function expand(map, worlds, opts = {}) {
  const W = (worlds || []).filter(x => x && x.world).flatMap(x => x.world.entities.map(e => ({ ...e, rec: x.rec, products: WD.products(x.world) })));
  if (!W.length) return { map, worldBacked: false, notes: [], refused: [], world: [] };
  const byId = new Map(), byRef = new Map(), notes = [], refused = [];
  for (const w of W) { byRef.set(refOf(w.from), w); if (w.asset && w.field) (byId.get(w.asset + '|' + w.field) || byId.set(w.asset + '|' + w.field, []).get(w.asset + '|' + w.field)).push(w); }
  const out = [], have = new Set(), named = new Map(); let worldBacked = false;
  const key = e => e.from + '\u0000' + (e.screens || []).join() + '\u0000' + (e.match === 'exact' ? 'x' : '');
  const push = e => { const k = key(e); if (have.has(k)) return; have.add(k); out.push(e); };
  // a text that begins a longer world text (a name glued to its description) is also replaced exactly, so it is never read as that text cut short
  const starts = new Set(); { const all = [...new Set([...W.map(w => w.from), ...(map.entities || []).filter(e => e && e.from).map(e => e.from)])].sort(); for (let i = 0; i < all.length - 1; i++) if (all[i + 1].startsWith(all[i])) starts.add(all[i]); }
  for (const e of map.entities || []) {
    if (!e || e.to === undefined) continue;
    if (e.from) {   // authored entries stay as written (and win); a configured label or value replaces whole texts unless told otherwise
      let x = e.class === 'configured' && !e.match ? { ...e, match: 'exact' } : e;
      if (x.asset && !x.field && !x.ref && !x.screens && opts.pages) {   // one record's own value: on that record's pages only
        const p = opts.pages.get(x.asset); if (p && p.length) x = { ...x, screens: p }; else refused.push('content map: "' + String(x.from).slice(0, 60) + '" names ' + x.asset + ', which has no page of its own here, so it would change that text on every screen: give it "screens" (the node keys of the screens that show this record\'s value, as pack/screens and customer find list them), or remove "asset" if every screen should change');
      }
      have.add(key(x)); out.push(x); continue;
    }
    worldBacked = true;
    const targets = e.ref ? [byRef.get(String(e.ref).replace(/^@/, ''))].filter(Boolean) : byId.get(e.asset + '|' + e.field) || [];
    if (!e.ref && e.field !== 'name' && new Set(targets.map(w => w.from)).size > 1) { notes.push('content map: ' + e.asset + ' · ' + e.field + ' has ' + new Set(targets.map(w => w.from)).size + ' different texts (e.g. the pieces of a rich description): translate each by its ref'); continue; }
    if (!targets.length) { notes.push(e.ref ? 'content map: ref ' + e.ref + ' is not a text of the business world' : 'content map: ' + e.asset + ' · ' + e.field + ' is not in the business world (pack/world.md lists its assets and fields)'); continue; }
    for (const w of targets) {
      if (w.from === e.to) continue;
      const c = e.class === 'configured' && !e.basis ? basisOf(conceptOf(w.type, w.products)) : null;
      const x = { from: w.from, to: e.to, match: defaultMatch(w, e), ...(w.screens ? { screens: w.screens } : {}), ...(w.asset ? { asset: w.asset } : {}), ...(w.field ? { field: w.field } : {}), ...(w.type ? { type: w.type } : {}), ...(e.kind || w.kind ? { kind: e.kind || w.kind } : {}), ...(e.class ? { class: e.class } : {}), ...(e.naming || w.naming ? { naming: e.naming || w.naming } : {}), ...(e.basis || c ? { basis: e.basis || c } : {}), ...(e.keep_in_narration ? { keep_in_narration: true } : {}), world: w.rec };   // naming: the map's declaration, else the world's (BUSINESS-CONTENT-14)
      push(x); if (starts.has(w.from) && x.match !== 'exact') push({ ...x, match: 'exact' });
      if (w.field === 'name' && w.asset) named.set(w.asset, { from: w.from, to: e.to });
    }
  }
  // what follows from a translation: technical forms of a renamed asset, and texts made of other texts (a name glued to its description)
  const done = new Set(out.map(e => e.from));
  // a technical form starts from what the map already makes of it (a schema or folder part translated by its own entry), then follows the new name
  const cmOut = W.some(w => w.technical && w.of) ? T.compile({ entities: out.filter(e => !e.screens) }, null) : null;
  for (const w of W) if (!done.has(w.from) && w.technical && w.of && named.has(w.of)) { const n = named.get(w.of), base = applyText(cmOut, w.from), to = derive(base, n.from, n.to) || (base !== w.from ? base : null); if (to && to !== w.from) { push({ from: w.from, to, match: 'exact', asset: w.asset, field: w.field, ...(w.type ? { type: w.type } : {}), derived: 'technical', world: w.rec }); done.add(w.from); } }
  const parts = out.filter(e => e.from.length >= 4).sort((a, b) => b.from.length - a.from.length);
  for (const w of W) if (!done.has(w.from) && w.parts) { let t = w.from; for (const e of parts) if (t.includes(e.from)) t = t.split(e.from).join(e.to); if (t !== w.from) { push({ from: w.from, to: t, match: 'exact', ...(w.asset ? { asset: w.asset, field: w.field } : {}), derived: 'parts', world: w.rec }); done.add(w.from); } }
  // a translated text that still names another asset by its recorded name gets that asset's new name: authors working side by side leave the
  // names of assets they do not own as recorded, and every text agrees with the one owner of a name (a name that contains its own new name is skipped)
  const vocab = [...(map.entities || []).filter(e => e && e.brief && e.from && e.to && !e.asset).map(e => ({ from: e.from, to: e.to })),   // the brief's frame labels
    ...(map.entities || []).filter(e => e && e.brief && e.to && Array.isArray(e.was)).flatMap(e => e.was.filter(w => w && w !== e.to).map(w => ({ from: w, to: e.to })))];   // a brief name changed after authoring: the earlier one follows
  const renames = [...named.values(), ...vocab].filter(n => n.from !== n.to && n.from.length >= 4 && /\p{L}{2}/u.test(n.from) && !n.to.includes(n.from));
  if (renames.length) {
    const re = new RegExp(renames.sort((a, b) => b.from.length - a.from.length).map(n => T.bounded(n.from)).join('|'), 'gu'), to = new Map(renames.map(n => [n.from, n.to]));
    for (const e of out) if (!e.derived && !e.brief && e.field !== 'name' && !to.has(e.from) && e.to && re.test(e.to)) { re.lastIndex = 0; e.to = e.to.replace(re, m => to.get(m) || m); }
  }
  const frameTerms = opts.adapt ? (worlds || []).flatMap(x => (x.world && x.world.frame_terms) || []) : [];
  const terms = [...new Set([...(map.source_terms || []), ...(worlds || []).flatMap(x => (x.world && x.world.terms) || []), ...frameTerms].filter(Boolean))];
  return { map: { ...map, entities: out, source_terms: terms }, worldBacked, notes, refused, world: W };
}
// World texts on the screens the story shows that the content map leaves exactly as captured (hidden and scrolled content included), and not kept
// on purpose: [{ node, text, ref, asset, field }]. screens: [{ node, all: [texts], nodes?: nodesOf() }]; a text inside an element the map rewrites
// ("elements", by capture id) and a screen-scoped entity count as translated.
const applyText = (cm, s) => { let t = cm.exact.get(String(s).trim()) ? cm.exact.get(String(s).trim()).to : String(s); return cm.re ? t.replace(cm.re, m0 => (cm.byFrom.get(m0) ? cm.byFrom.get(m0).to : m0)) : t; };
// opts.flag(text) → the source-world or source-frame terms the text carries ([] or null: none): set on each item as "flagged". The build refuses
// flagged items only; a world text without such a term that stays as captured is listed for review (context-neutral content may stay).
// opts.renamed (Set of assets the brief renames, the industry portfolio; L-136): such a record is written whole. The texts that say what it is
// (its description, purpose, problem, solution, objective, intended use or summary; 80 characters or more, no other record holds them) left as the
// brief's names made them are a hybrid (PERSONALIZATION-15): flagged. Generic fields (oversight, data handling, rules, thresholds) may stay.
const RENAMED = 'renamed in the brief: write the record whole', MEANING = /^(description|purpose|problem|solution|business-objective|business-description|intended-use|summary)$/;
function gate(map, W, screens, opts = {}) {
  if (!W || !W.length) return [];
  const kept = new Set(), keepIds = new Set(), keepTypes = new Set(); for (const k of map.keep || []) { if (k && k.ref) kept.add(String(k.ref).replace(/^@/, '')); if (k && k.asset) keepIds.add(k.asset + (k.field ? '|' + k.field : '')); if (k && k.type) keepTypes.add(k.type); }
  const base = (map.entities || []).filter(e => !e.screens), cmAll = T.compile({ entities: base }, null), out = [], seen = new Set();
  const renamed = opts.renamed && opts.renamed.size ? opts.renamed : null, cmBrief = renamed ? T.compile({ entities: base.filter(e => e.brief) }, null) : null, holders = new Map();
  if (renamed) for (const w of W) if (w.asset) (holders.get(w.from) || holders.set(w.from, new Set()).get(w.from)).add(w.asset);
  const hybrid = (w, after) => renamed && renamed.has(w.asset) && MEANING.test(w.field || '') && !w.technical && !w.parts && !w.of && w.from.length >= 80 && (holders.get(w.from) || new Set()).size <= 1 && after === applyText(cmBrief, w.from);
  for (const s of screens) {
    const all = new Set(s.all || s.texts || []), scoped = (map.entities || []).filter(e => e.screens && e.screens.includes(s.node)).map(e => ({ ...e, screens: undefined }));
    const cm = scoped.length ? T.compile({ entities: [...base, ...scoped] }, null) : cmAll;
    const els = new Set((map.elements || []).filter(e => e.node_key === s.node).map(e => String(e.id))), inEl = new Set((s.nodes || []).filter(([, id]) => id !== null && id !== undefined && els.has(String(id))).map(([t]) => t));
    for (const w of W) {
      if (!all.has(w.from) || seen.has(w.from) || inEl.has(w.from)) continue;
      const r = refOf(w.from); if (kept.has(r) || keepIds.has(w.asset) || keepIds.has(w.asset + '|' + w.field) || keepTypes.has(w.type) || keepTypes.has(String(w.asset || '').split(':')[0])) continue;
      const after = applyText(cm, w.from);
      if (hybrid(w, after)) { seen.add(w.from); out.push({ node: s.node, text: w.from, ...(after !== w.from ? { after } : {}), ref: r, asset: w.asset || null, field: w.field || null, flagged: [RENAMED] }); continue; }
      if (after !== w.from) {   // translated; a translation (authored, or a form the engine derived: "…_EU-ANNEXIV.pdf") may still carry the source world
        const g = (opts.flagTo || opts.flag) ? (opts.flagTo || opts.flag)(after) : null;
        if (g && g.length) { seen.add(w.from); out.push({ node: s.node, text: w.from, after, ref: r, asset: w.asset || null, field: w.field || null, flagged: g }); }
        continue;
      }
      const f = opts.flag ? opts.flag(w.from) : null;
      seen.add(w.from); out.push({ node: s.node, text: w.from, ref: r, asset: w.asset || null, field: w.field || null, ...(f && f.length ? { flagged: f } : {}) });
    } }
  return out;
}
// What carries the source world in a text: its tell-tale terms (organization, industry; any case) and, when the approved frame adapts, the
// reference's frame terms (its regulation, standard or business model, as written: "EU", "Annex III"). → text => [terms found]
// opts.family (texts left as captured): a frame term also brings its family: the abbreviation that leads it ("EU" of "EU AI Act", "NIST" of
// "NIST AI RMF") and, when it is a numbered legal reference ("Annex III"), every numbered reference of that kind ("Annex IV", "Art 4a"). Not for
// translations: the customer's own frame may have numbered articles too.
function flagger(worlds, adapt, opts = {}) {
  const ws = (worlds || []).filter(x => x && x.world), esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // "_" and "-" separate words here: an identifier carries the source world too ("EU_AI_Act_Risk", "retail_sales"; PERSONALIZATION-18)
  const b = (l, f, plural) => [...new Set(l.filter(Boolean).map(String))].map(w => [w, new RegExp('(?<![\\p{L}\\p{N}])' + esc(w) + (plural && /\p{Ll}$/u.test(w) ? '(?:e?s)?' : '') + '(?![\\p{L}\\p{N}])', f)]);
  // frame terms as written, except a word of six letters or more ("Prohibited" finds "prohibited"); acronyms and short words stay exact ("EU", "DoC", "Art")
  const fts = ws.flatMap(x => x.world.frame_terms || []), word = w => (w.match(/\p{L}/gu) || []).length >= 6 && w !== w.toUpperCase();
  // opts.asWritten (narration): frame terms only as written, so prose may use the plain word ("prohibited") the frame capitalizes as a label
  const tell = b(ws.flatMap(x => x.world.terms || []), 'iu', true), frame = adapt ? [...b(fts.filter(w => opts.asWritten || !word(w)), 'u', false), ...(opts.asWritten ? [] : b(fts.filter(word), 'iu', false))] : [];   // "store" finds "stores"; frame terms as written
  const family = [];
  if (adapt && opts.family) {
    const heads = [...new Set(fts.map(w => String(w).split(/[\s/]+/)[0]).filter(h => /^\p{Lu}{2,6}$/u.test(h) && !fts.includes(h)))];
    family.push(...b(heads, 'u', false));
    if (fts.some(w => LEGAL.test(w))) family.push(['numbered legal reference', /(?<![\p{L}\p{N}])(?:Annex|Annexes|Article|Articles|Art\.?)\s*(?:[IVXLC]+|\d+[a-z]?)(?![\p{L}\p{N}])/u]);
  }
  return t => [...tell, ...frame, ...family].filter(([, re]) => re.test(t)).map(([w]) => w);
}
const LEGAL = /^(?:Annex|Article|Art\.?)\s*(?:[IVXLC]+|\d+[a-z]?)$/u;
// Shown texts the business world does not list as its own entries that carry the source world (kept texts of any class, a search summary
// with a record's name in it): gate items too, so no text that must follow the customer's world is left without an owner
const flaggedOthers = (W, screens, flag) => { const known = new Set(W.map(w => w.from)), out = new Map();
  for (const s of screens) for (const t of s.all || s.texts || []) if (!known.has(t) && !out.has(t) && t.length <= 4000 && flag(t).length) out.set(t, { from: t, field: 'text' });
  return [...out.values()]; };
// The configuration the reference shows (world "keep" texts of class configuration: labels, groups, option values the organization defined),
// as gate items: what carries the source world must follow the customer's; the rest may stay.
const configTexts = worlds => (worlds || []).filter(x => x && x.world).flatMap(x => (x.world.keep || []).filter(k => k.class === 'configuration').map(k => ({ from: k.text, field: 'configuration', type: 'configuration', rec: x.rec })));
// Lists sorted by name on a shown screen (4 or more names of one asset type, in document order) that renaming puts out of order: [{ node, type, names }]
function sortOrder(map, W, screens) {
  if (!W || !W.length) return [];
  const names = new Map(W.filter(w => w.field === 'name').map(w => [w.from, w.type || String(w.asset || '').split(':')[0]])), out = [];
  const sorted = l => l.every((x, i) => !i || l[i - 1].localeCompare(x, 'en', { sensitivity: 'base' }) <= 0);
  for (const s of screens) {
    const by = new Map(); for (const [t] of s.nodes || []) { const ty = names.get(t); if (ty) { const l = by.get(ty) || by.set(ty, []).get(ty); if (l[l.length - 1] !== t) l.push(t); } }
    const cm = T.compile({ entities: (map.entities || []).filter(e => !e.screens) }, null);
    for (const [ty, l] of by) { if (l.length < 4 || !sorted(l)) continue; const after = l.map(t => applyText(cm, t)); if (!sorted(after)) out.push({ node: s.node, type: ty, names: after.filter((x, i) => i && after[i - 1].localeCompare(x, 'en', { sensitivity: 'base' }) > 0) }); }
  }
  return out;
}
module.exports = { lint, continuity, identities, pairs, known, conflicts, used, textsOf, stringsOf, nodesOf, relevant, lookParts, unmatched, leftovers, plan, keepFinals, distinctHits, sourceWorld, configured, expand, gate, RENAMED, flagger, flaggedOthers, configTexts, sortOrder, derive, basisOf, conceptOf };
