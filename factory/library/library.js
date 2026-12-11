#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder — the Reference Library (G3.1a)
 *
 * The Reference Library is the unified, searchable collection of validated Demo References (references/demos/) and
 * Guide References (references/guides/). It is DERIVED on every call from the reference folders and stores nothing,
 * so it cannot drift after a refinement, rebuild or re-import. (A Task Catalog is a different thing: the recording-level
 * discovery of available tasks, recordings/guides/<id>/_internal/catalog/. A task enters the library only through a
 * validated Guide Reference; the library keeps the task as provenance.)
 *
 *   node factory/library/library.js [--brief] [--demos|--guides] [--product <id>] [--json] ["<words>"]   (--product: a product, platform or service id)
 *
 * Entry: id, kind, path, title, steps, products, platforms (product and service ids), capabilities, revision, state, provenance (guides), dependents.
 * State: validated (built and current) · needs build (files changed since the last validated build) ·
 *        not built · no knowledge (a demo without reference knowledge). Upstream changes (recording, Task Catalog) are
 *        information on the entry, never a state.
 * Library metadata (AI, optional): <reference>/_internal/library.json = { schema_name:'library-meta', revision, summary, products[],
 * capabilities[], also_known_as[] } gives canonical product names, capability names and related terms/synonyms. It is used while its
 * revision equals the entry's revision (stale or missing metadata falls back to the reference knowledge and is reported).
 * `library meta` prints what the AI needs to write or refresh it; `library meta --check` validates the files. Reference files are never edited.
 * Concept metadata (Phase 2A, optional; for later composition such as Demo-to-Guide, not used for ranking yet):
 *   concepts[] (what the reference shows), creates[] (assets its journey creates), requires[] (what must exist before it),
 *   roles[] (roles the user needs). concepts/creates/requires are product-qualified concept ids "<product>/<concept id>"
 *   of knowledge/products/<product>/concepts.json (identity is never a bare name). Each field is a list (empty = verified
 *   none), "unknown" or "not-applicable"; an absent field means not assessed yet (reported by --check, never an error).
 *   Values come from the recorded evidence only.
 * The Guide Reference's content revision is stamped in source.json ("validated") by `build-guide.js` after a successful build.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const PATHS = require('../platform/paths.js'), E = require('../runtime/edits.js');

const { readJSON } = require('../platform/util.js');
const sha = require('../platform/util.js').sha256;
const subdirs = d => fs.existsSync(d) ? fs.readdirSync(d).filter(n => !n.startsWith('.') && fs.statSync(path.join(d, n)).isDirectory()).sort() : [];

// Guide Reference content revision: what the learner sees plus what it was written for (never source.json itself)
const GUIDE_FILES = ['story.json', 'guide.json', 'knowledge.json', 'content-map.json', 'private-map.json'];
function guideRevision(dir) {
  const I = PATHS.internal(dir), src = readJSON(path.join(I, 'source.json')) || {}, h = crypto.createHash('sha256');
  for (const f of GUIDE_FILES) { const p = path.join(I, f); h.update(f + ':' + (fs.existsSync(p) ? sha(fs.readFileSync(p)) : '-') + ';'); }
  h.update(JSON.stringify([src.recording, src.steps, src.evidence_fingerprint]));
  return h.digest('hex').slice(0, 12);
}

const names = (a, k) => (a || []).map(x => x[k || 'name']).filter(Boolean);

function demoEntry(id) {
  const dir = PATHS.references('demos', id), I = PATHS.internal(dir);
  const flow = readJSON(path.join(I, 'flow.json'));
  if (!flow) return null;
  const k = readJSON(path.join(I, 'intelligence', 'reference-knowledge.json'));
  const edits = readJSON(path.join(dir, 'edits', id + '.edits.json')), rev = edits?.revision || 0;
  const eff = E.apply(flow, [], edits);   // the current storyline (saved edits applied)
  const html = path.join(dir, 'demo.html');
  let built = null;
  if (fs.existsSync(html)) { const fd = fs.openSync(html, 'r'), b = Buffer.alloc(4096); fs.readSync(fd, b, 0, 4096, 0); fs.closeSync(fd); built = (b.toString().match(/name="demo-source" content="[^;"]*; ([^"]*)"/) || [])[1] || 'unknown'; }
  const builtRev = built && /edits revision (\d+)/.test(built) ? +built.match(/edits revision (\d+)/)[1] : built === 'original' ? 0 : null;
  const state = !k ? 'no knowledge' : !built ? 'not built' : builtRev !== null && builtRev !== rev ? 'needs build' : 'validated';
  return { id, kind: 'demo', path: PATHS.store(dir), title: flow.title || id, steps: eff.flow.steps.length, products: names(k?.products), capabilities: names(k?.capabilities),
    summary: k?.scenario?.summary || '', revision: 'edits r' + rev, state, provenance: flow.generated?.source_flow_id ? { recording: flow.generated.source_flow_id } : null };
}

function guideEntry(id) {
  const dir = PATHS.references('guides', id), I = PATHS.internal(dir);
  const src = readJSON(path.join(I, 'source.json'));
  if (!src) return null;
  const flow = readJSON(path.join(I, 'flow.json')), k = readJSON(path.join(I, 'knowledge.json')), cur = guideRevision(dir);
  const built = fs.existsSync(path.join(dir, 'guide.html')), stamp = src.validated?.revision;
  const state = !built ? 'not built' : stamp === cur ? 'validated' : 'needs build';
  // provenance: where the guide came from. Upstream changes are information, never a state.
  const upstream = [], recDir = PATHS.internal(PATHS.recordings('guides', src.recording));
  if (!fs.existsSync(path.join(recDir, 'flow.json'))) { if (!fs.existsSync(path.join(I, 'recording.json'))) upstream.push('recording missing'); }   // F1: a reference with its own recorded source does not need it
  else {
    const cat = readJSON(path.join(recDir, 'catalog', 'catalog.json'));
    if (src.catalog && cat?.revision && cat.revision !== src.catalog.revision) upstream.push('Task Catalog revision ' + cat.revision + ' (pinned ' + src.catalog.revision + ')');
  }
  return { id, kind: 'guide', path: PATHS.store(dir), title: flow?.title || id, steps: (flow?.steps || []).length, products: names(k?.products), capabilities: names(k?.capabilities),
    summary: '', goal: readJSON(path.join(I, 'guide.json'))?.task?.goal || '', revision: cur, state, validated_on: src.validated?.at || null,
    provenance: { recording: src.recording, steps: src.steps, task: src.catalog?.task || null, task_catalog_revision: src.catalog?.revision || null, upstream },
    supersedes: src.supersedes || null,
    depends_on: fs.existsSync(path.join(I, 'recording.json')) ? [] : [PATHS.store(PATHS.recordings('guides', src.recording))] };   // F1: a reference owns its screens (recording.json, screens/)
}

// products (platforms) and services: as the item's manifest states them, else derived (library/products.js)
const PR = require('./products.js'), platformsOf = dir => (readJSON(path.join(dir, 'manifest.json')) || {}).products || PR.of(dir);
// the entries of one product or service id; an id that no reference shows is an error, never an empty answer
function ofProduct(list, id) {
  const known = [...new Set(list.flatMap(e => e.platforms.flatMap(p => [p.id, ...p.services])))].sort();
  if (!known.includes(id)) throw new Error('no reference shows the product or service "' + id + '" (' + (known.join(', ') || 'none yet') + ')');
  return list.filter(e => PR.has(e.platforms, id));
}

const metaFile = e => PATHS.internal(PATHS.resolveStored(e.path), 'library.json');
// the semantic content the metadata describes (title, scenario, products, capabilities): metadata stays valid while this is unchanged,
// so a rebuild, an edit of learner text or a new revision never needs a new AI call
function material(e) {
  const I = PATHS.internal(PATHS.resolveStored(e.path));
  const k = readJSON(path.join(I, e.kind === 'demo' ? 'intelligence/reference-knowledge.json' : 'knowledge.json')) || {};
  return { title: e.title, scenario: k.scenario?.summary || '', products: (k.products || []).map(p => p.name), capabilities: (k.capabilities || []).map(c => [c.name, c.what || '']) };
}
const basisOf = e => sha(JSON.stringify(material(e))).slice(0, 16);
function withMeta(e) {
  const m = readJSON(metaFile(e));
  e.meta = !m ? 'missing' : m.basis === basisOf(e) ? 'current' : 'stale';
  if (e.meta === 'current') { e.products = m.products?.length ? m.products : e.products; e.capabilities = m.capabilities?.length ? m.capabilities : e.capabilities; e.summary = m.summary || e.summary; e.also_known_as = m.also_known_as || []; }
  return e;
}
function entries(kind) {
  const out = [];
  if (!kind || kind === 'demos') for (const id of PATHS.ids('references', 'demos')) { const e = demoEntry(id); if (e) out.push(withMeta(e)); }
  if (!kind || kind === 'guides') for (const id of PATHS.ids('references', 'guides')) { const e = guideEntry(id); if (e) out.push(withMeta(e)); }
  for (const e of out) e.platforms = platformsOf(PATHS.resolveStored(e.path));
  for (const e of out) { const by = out.find(o => o.supersedes === e.id && o.kind === e.kind); if (by) e.superseded_by = by.id; }
  return out;
}

// what depends on a source: a recording (guides made from it) or a reference (customer demos that pin it). Reporting only (G3.1a).
function dependents(stored) {
  if (stored) stored = PATHS.store(PATHS.resolveStored(stored));   // any form (logical id, workspace path, legacy path) compares as one key
  const found = [], is = (p) => p && PATHS.store(PATHS.resolveStored(p)) === stored;
  for (const id of PATHS.ids('references', 'guides')) { const s = readJSON(PATHS.internal(PATHS.references('guides', id), 'source.json')); if (s && PATHS.store(PATHS.recordings('guides', s.recording)) === stored) found.push(PATHS.store(PATHS.references('guides', id))); }
  for (const id of PATHS.ids('references', 'demos')) { const g = (readJSON(PATHS.internal(PATHS.references('demos', id), 'flow.json')) || {}).generated; if (g && g.from_reference && PATHS.store(PATHS.recordings('demos', g.from_reference)) === stored) found.push(PATHS.store(PATHS.references('demos', id))); }
  for (const { dir: outs } of PATHS.owners('demos')) for (const d of subdirs(outs)) {
    const r = readJSON(PATHS.internal(path.join(outs, d), 'customer', 'request.json'));
    if (r && [r.reference, ...(r.references || [])].some(is)) found.push(PATHS.store(path.join(outs, d)));
  }
  // composed guides (factory/guides/compose.js) that pin a Guide Reference
  for (const { dir: gouts } of PATHS.owners('guides')) for (const d of subdirs(gouts)) {
    const p = readJSON(PATHS.internal(path.join(gouts, d), 'compose', 'pins.json'));
    if (p && (p.pins || []).some(x => is(x.reference))) found.push(PATHS.store(path.join(gouts, d)));
  }
  return found;
}

// GLC discovery (shared by both reference kinds): ranked by the share of the request's word stems (WRITING.md stems: plural,
// inflection and generic words aside) found in the title, id, goal, products, capabilities, summary and also-known-as;
// an exact phrase ranks first. A candidate list for the AI, which selects by meaning (factory/standards/shared/INTENT.md); entries
// that match no stem are left out (all entries when no words).
const hayOf = e => [e.title, e.id, e.goal, ...e.products, ...e.capabilities, e.summary, ...(e.also_known_as || [])].filter(Boolean).join(' | ');
function rank(list, words, hay = hayOf) {
  const WR = require('../content/writing.js'), w = [...new Set(WR.stems(String(words || '')))];
  if (!w.length) return list.map(e => ({ e, score: 1, matched: [] }));
  const phrase = String(words).toLowerCase().trim();
  return list.map(e => { const h = hay(e), have = new Set(WR.stems(h)), matched = w.filter(t => have.has(t)); return { e, score: matched.length / w.length + (h.toLowerCase().includes(phrase) ? 1 : 0), matched }; })
    .filter(x => x.matched.length).sort((a, b) => b.score - a.score || (a.e.kind === 'demo' && b.e.kind === 'demo' ? focus(hay, b) - focus(hay, a) : 0));
}
// demos that match equally: the one that is more about these words comes first
const focus = (hay, x) => x.matched.length / (new Set(require('../content/writing.js').stems(hay(x.e))).size || 1);
const find = (list, words) => rank(list, words).map(x => x.e);
// recorded tasks that no Guide Reference teaches yet (Task Catalogs): candidates for `guide new`, never composable
function candidates(words, refs = entries('guides')) {
  const TK = require('./catalog.js'), out = [];
  for (const rec of TK.guideRecordings()) { const c = TK.loadCatalog(rec); if (!c) continue;
    for (const t of c.catalog.tasks) if (!refs.some(e => e.provenance && e.provenance.recording === rec && e.provenance.task === t.id)) out.push({ recording: rec, task: t.id, title: t.title, goal: t.goal || '', steps: t.steps }); }
  return words ? rank(out, words, t => [t.title, t.goal].join(' | ')).map(x => ({ ...x.e, matched: x.matched })) : out;
}

function render(list, brief, words) {
  const found = new Map(words ? rank(list, words).map(x => [x.e, x.matched]) : []), all = words ? [...new Set(require('../content/writing.js').stems(String(words)))] : [];
  const md = ['# Reference Library · ' + list.filter(e => e.kind === 'demo').length + ' Demo References, ' + list.filter(e => e.kind === 'guide').length + ' Guide References', ''];
  for (const e of list) {
    md.push('## `' + e.path + '` · ' + e.kind + ' · ' + e.state + ' · revision ' + e.revision, '- ' + e.title + ' · ' + e.steps + ' steps');
    if (e.kind === 'demo' && found.has(e)) { const no = all.filter(t => !found.get(e).includes(t)); md.push('- Matches words: ' + found.get(e).join(', ') + (no.length ? ' · not found: ' + no.join(', ') + ' (a word match is not coverage)' : '')); }
    md.push('- Products: ' + (e.products.join('; ') || '—') + (e.platforms.length ? ' · ' + PR.label(e.platforms) : ''));
    if (e.superseded_by) md.push('- Superseded by `' + e.superseded_by + '` (kept; nothing removed)');
    if (!brief) md.push('- Capabilities: ' + (e.capabilities.join('; ') || '—'));
    if (e.provenance?.recording) md.push('- Source: recording `' + e.provenance.recording + '`' + (e.provenance.task ? ', task ' + e.provenance.task + ' (steps ' + e.provenance.steps.join('–') + ')' : '') + (e.provenance.upstream?.length ? ' · upstream: ' + e.provenance.upstream.join(', ') : ''));
    if (!brief) { const d = dependents(e.path); if (d.length) md.push('- Used by: ' + d.join(', ')); }
    md.push('');
  }
  return md.join('\n');
}

// lightweight protection: a replacing action stops while something depends on the target (the user decides)
function guard(stored, what) {
  const d = dependents(stored);
  if (d.length) throw new Error(what + ' would change ' + stored + ', which is used by: ' + d.join(', ') + '. Those keep their pinned copies, but their pins will no longer match: ask the user, then repeat with --accept-dependents.');
}

// what the AI needs to write or refresh library.json: entries whose metadata is missing or stale (or --all)
function metaBrief(all) {
  const out = [];
  for (const e of entries().filter(x => all || x.meta !== 'current')) {
    const m = material(e);
    out.push('## ' + e.path + ' · metadata ' + e.meta, '- Title: ' + m.title + (m.scenario ? '\n- Scenario: ' + m.scenario : ''),
      '- Products as recorded: ' + m.products.join('; '), '- Capabilities as recorded: ' + m.capabilities.map(c => c[0] + (c[1] ? ' (' + c[1] + ')' : '')).join('; '), '');
  }
  return out.length ? out.join('\n') + 'Write <reference>/_internal/library.json WITHOUT "basis" (keep an unchanged summary/names where they still fit), exactly this shape:\n' +
    '{"schema_name":"library-meta","summary":"…","products":["…"],"capabilities":["…"],"also_known_as":["…"]}\n' +
    'Optional concept metadata, from the recorded evidence only: "concepts", "creates", "requires" (product-qualified concept ids "<product>/<id>" ' +
    'of knowledge/products/<product>/concepts.json) and "roles" (role names); each a list (empty = verified none), "unknown" or "not-applicable". ' +
    'Leave a field out when it was not assessed.\n' +
    'basis and revision are added by --apply (do not write them). Then run: factory.js library meta --apply (validates each new file and stamps only the valid ones, listing the problems; afterwards factory.js library meta --check confirms every reference is current, read-only).' : 'Every reference has current library metadata.';
}
const CONCEPT_FIELDS = ['concepts', 'creates', 'requires'], EXPLICIT = ['unknown', 'not-applicable'];
// concept metadata problems: a field is a list of strings, or "unknown" / "not-applicable"; concept ids must exist
function conceptProblems(m) {
  const C = require('../knowledge/concepts.js'), bad = [];
  for (const k of [...CONCEPT_FIELDS, 'roles']) {
    if (!(k in m) || EXPLICIT.includes(m[k])) continue;
    if (!Array.isArray(m[k]) || m[k].some(x => typeof x !== 'string' || !x.trim())) { bad.push(k + ' must be a list of non-empty strings, "unknown" or "not-applicable"'); continue; }
    if (k === 'roles') continue;
    bad.push(...C.unknown(m[k]).map(p => k + ': ' + p));
  }
  return bad;
}
const notAssessed = m => [...CONCEPT_FIELDS, 'roles'].filter(k => !(k in m));
const metaProblems = m => {
  const bad = conceptProblems(m);
  if (m.schema_name !== 'library-meta') bad.push('schema_name must be "library-meta"');
  for (const f of ['products', 'capabilities', 'also_known_as']) if (!Array.isArray(m[f]) || m[f].some(x => typeof x !== 'string' || !x.trim())) bad.push(f + ' must be a list of non-empty strings');
  if (!m.summary || typeof m.summary !== 'string') bad.push('summary missing');
  return bad;
};
// stamps files written by the AI (no "basis" yet) after validating them; files that already carry a basis are never re-stamped
function metaApply(only) {
  const done = [], bad = [];
  for (const e of entries().filter(x => !only || x.path === only)) {
    const f = metaFile(e), m = readJSON(f);
    if (!m || m.basis) continue;
    const p = metaProblems(m);
    if (p.length) { bad.push(e.path + ': ' + p.join('; ')); continue; }
    fs.writeFileSync(f, JSON.stringify({ ...m, revision: e.revision, basis: basisOf(e) }, null, 2) + '\n'); done.push(e.path);
  }
  return { done, bad };
}
function metaCheck() {
  const bad = [];
  for (const e of entries()) {
    const m = readJSON(metaFile(e));
    if (!m) bad.push(e.path + ': library.json missing');
    else { const p = metaProblems(m); if (p.length) bad.push(e.path + ': ' + p.join('; ')); else if (!m.basis) bad.push(e.path + ': not stamped (library meta --apply)'); else if (m.basis !== basisOf(e)) bad.push(e.path + ': stale (its products, capabilities or scenario changed)'); }
  }
  return bad;
}
// after a successful generation, build or refinement: stamps metadata its author just wrote, and says what is still needed
function note(stored) {
  const r = metaApply(stored);
  if (r.bad.length) console.log('library.json has problems (fix, then library meta --apply):\n- ' + r.bad.join('\n- '));
  const e = entries().find(x => x.path === stored);
  console.log('Reference Library metadata of ' + stored + ': ' + (!e ? 'n/a' : e.meta === 'current' ? r.done.length ? 'current (written by the author, now stamped)' : 'current (unchanged semantic content: reused, no AI call)' : e.meta + (r.done.length || r.bad.length ? '' : ' → refresh it: factory.js library meta (AI), then library meta --apply')));
}

module.exports = { entries, ofProduct, find, rank, candidates, dependents, guard, guideRevision, render, metaBrief, metaCheck, metaApply, metaProblems, note };

if (require.main === module) {
  const a = process.argv.slice(2), pi = a.indexOf('--product'), product = pi < 0 ? null : a.splice(pi, 2)[1], flag = k => a.includes('--' + k), words = a.filter(x => !x.startsWith('--')).join(' ');
  const first = a.find(x => !x.startsWith('--'));
  if (first === 'meta') {
    if (flag('apply')) { const r = metaApply(); console.log((r.done.length ? 'Stamped: ' + r.done.join(', ') : 'Nothing to stamp.') + (r.bad.length ? '\nProblems:\n- ' + r.bad.join('\n- ') : '')); process.exit(r.bad.length ? 1 : 0); }
    if (flag('check')) { const bad = metaCheck(); console.log(bad.length ? 'Library metadata problems:\n- ' + bad.join('\n- ') : 'Library metadata is current for every reference.');
      const na = entries().map(e => [e.path, notAssessed(readJSON(metaFile(e)) || {})]).filter(x => x[1].length);
      if (na.length) console.log('Note: concept metadata not assessed yet (optional) for ' + na.length + ' reference(s): ' + na.map(x => x[0].split('/').pop()).join(', '));
      process.exit(bad.length ? 1 : 0); }
    console.log(metaBrief(flag('all'))); process.exit(0);
  }
  if (first === 'uses') { const d = dependents(a[a.indexOf('uses') + 1] || ''); console.log(d.length ? d.join('\n') : 'Nothing depends on ' + a[1] + '.'); process.exit(0); }
  const every = entries(flag('demos') ? 'demos' : flag('guides') ? 'guides' : null); let all = every;
  if (product) try { all = ofProduct(all, product); } catch (e) { console.error('ERROR: ' + e.message); process.exit(1); }
  const hidden = flag('superseded') ? 0 : all.filter(e => e.superseded_by).length;
  const list = find(all.filter(e => flag('superseded') || !e.superseded_by), words);
  if (flag('json')) console.log(JSON.stringify(list, null, 2));
  const cand = words && !flag('demos') && !flag('json') ? candidates(words, every.filter(e => e.kind === 'guide')) : [], NL = '\n';
  if (!flag('json')) console.log((list.length ? render(list, flag('brief'), words) : 'The Reference Library has no entry' + (words ? ' for "' + words + '"' : '') + '.') + (cand.length ? NL + '## Recorded tasks without a Guide Reference (candidates for guide new; not composable)' + NL + cand.map(c => '- ' + c.recording + ' ' + c.task + ': ' + c.title + ' (steps ' + c.steps.join('–') + ')').join(NL) + NL : '') + (hidden ? '\n(' + hidden + ' superseded hidden: --superseded shows them; they stay in place and keep their dependents)' : ''));
}
