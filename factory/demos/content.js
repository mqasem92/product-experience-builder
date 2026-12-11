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
 */
const T = require('../content/text.js'), MEMO = require('../platform/memo.js');
const BC = require('../content/business-content.js'), ID = require('../content/identity.js'), WD = require('../content/world.js');
const typeOf = t => String(t || '').split('/').pop().replace(/^asset-type:/, '').replace(/-/g, ' ');
const productOf = t => /\//.test(t || '') ? String(t).split('/')[0] : null;

function lint(map) {
  const errors = [], warnings = [], ents = map.entities || [];
  const nameOf = asset => (ents.find(e => e.asset === asset && e.field === 'name') || {}).to;
  const one = (label, e, role) => {
    const r = BC.lint(e.to, { role, type: e.type ? typeOf(e.type) : e.asset ? String(e.asset).split(':')[0] : '', name: e.asset && e.field !== 'name' ? nameOf(e.asset) : undefined });
    for (const m of r.errors) (e.asset ? errors : warnings).push(label + ': ' + m);
    // without a declared asset the kind of text is a guess (a long company name is not a thin description)
    for (const m of r.warnings) if (e.asset || e.field || !/^thin /.test(m)) warnings.push(label + ': ' + m);
  };
  for (const e of ents) if (e && e.from && e.to && !/^(person|initials|metric|value|system)$/.test(e.kind || '')) one('"' + String(e.to).slice(0, 60) + '"', e, BC.role(e.from, e.field));
  for (const e of map.elements || []) if (e && e.to) one('element #' + e.id, e, BC.role(e.to, e.field));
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
function textsOf(file, baseline) {
  const k = MEMO.key('screen-texts', MEMO.fileHash(file), baseline ? MEMO.sha(JSON.stringify(baseline)) : null), was = MEMO.get('screen-texts', k);
  if (was) return was;
  const s = new Set(), add = t => { const x = String(t).trim(); if (x.length > 1) s.add(x); };
  T.walk(T.readPacked(file).html, (t, c) => { if (c.tag !== 'title') add(t); }, (n, v) => { add(v); });
  const l = [...s]; MEMO.put('screen-texts', k, l); return l;
}
const enc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const flat = t => String(t).normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
function unmatched(map, screens) {
  const ents = (map.entities || []).filter(e => e && e.from && e.to !== undefined), found = new Set();
  for (const s of screens) for (const h of T.personalize(s.texts.map(t => '<p>' + enc(t) + '</p>').join(''), T.compile({ entities: ents, email: false }, s.node), s.node).hits) if (h.entity) found.add(h.entity);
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
function leftovers(map, screens) {
  const ents = (map.entities || []).filter(e => e && e.from && e.to), kept = ents.map(e => e.to).join(' '), who = ents.filter(e => /^(person|organization)$/.test(e.kind));
  const re = (l, f) => l.length ? new RegExp(l.map(T.bounded).join('|'), f) : null;
  const full = re(who.map(e => e.from).filter(f => /\p{L}{3}/u.test(f) && !kept.includes(f)), 'iu'), terms = re((map.source_terms || []).filter(Boolean).map(String), 'iu');
  const part = re([...new Set(who.flatMap(e => e.from.split(/[^\p{L}'-]+/u)).filter(w => /^\p{Lu}[\p{L}'-]{3,}$/u.test(w) && !COMMON.test(w) && !new RegExp(T.bounded(w), 'u').test(kept)))], 'u');
  const names = new Map(), left = new Map(), add = (m, t, n) => { const k = t.replace(/\s+/g, ' ').trim().slice(0, 160); (m.get(k) || m.set(k, new Set()).get(k)).add(n); };
  for (const s of screens) {
    const see = t => { if (part && part.test(t)) add(names, t, s.node); if (terms && terms.test(t)) add(left, t, s.node); };
    T.walk(s.html, see, (n, v) => see(v));
    const m = full && full.exec(s.html); if (m) add(names, m[0], s.node);   // also in attributes nobody sees
  }
  const list = m => [...m].map(([text, n]) => ({ text, nodes: [...n] }));
  return { names: list(names), terms: list(left) };
}
module.exports = { lint, continuity, identities, pairs, known, conflicts, used, textsOf, unmatched, leftovers };
