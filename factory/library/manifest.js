'use strict';
/**
 * Product Experience Builder: item manifests (library layer, Phase 2A-4; docs/contracts/workspace.md). <item>/manifest.json
 * describes a reference or an output so that it can be recognized, checked and reused after a copy to another folder,
 * workspace or machine. Derived from the item's files (deterministic: no timestamps), written after a successful build,
 * never read by the build itself.
 *
 *   { schema_name: 'factory-manifest', schema_version: '1', id, kind, title, revision, entry, entry_sha256,
 *     products: [{ id, services }],             // derived from the recordings' classification (library/products.js)
 *     requires: [{ id, revision?, sha256? }],   // what it needs in the workspace: world, concepts, pinned references, customer
 *     contracts: { '<file>': '<schema_name> v<version>' }, engine: { version } }
 *
 *   build(dir)       the manifest of an item folder (null when the folder is not a reference or an output)
 *   write(dir)       writes it when it changed; returns the manifest
 *   check(dir)       { E, W }: the manifest matches the item; required items exist (doctor)
 * Readers keep unknown optional sections; an unknown major schema_version is refused (extension rule).
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), { readJSON, sha256 } = require('../platform/util.js');
const fileSha = f => fs.existsSync(f) ? sha256(fs.readFileSync(f)) : null;
const version = () => (readJSON(PATHS.engine('package.json')) || {}).version || null;
const contract = f => { const j = readJSON(f); return j && j.schema_name ? j.schema_name + ' v' + (j.schema_version || '?') : null; };

// the products whose concepts a demo's chapters name (chapters.json)
const concepts = products => products.filter(p => fs.existsSync(PATHS.knowledge(p, 'concepts.json'))).map(p => ({ id: 'concepts:' + p, sha256: fileSha(PATHS.knowledge(p, 'concepts.json')) }));   // optional knowledge: required only where it exists
const conceptProducts = dir => [...new Set(((readJSON(path.join(dir, 'chapters.json')) || {}).chapters || []).flatMap(c => c.concepts || []).map(x => x.split('/')[0]))].sort();

function build(dir) {
  dir = path.resolve(dir);
  const id = PATHS.idOf(dir), k = PATHS.kindOf(dir); if (!id || !k || !['references', 'outputs'].includes(k.stage)) return null;
  const I = p => PATHS.internal(dir, p), kind = id.split(':')[0], requires = [], contracts = {};
  const entry = k.kind === 'guides' ? 'guide.html' : 'demo.html';
  const note = (rel) => { const c = contract(I(rel)); if (c) contracts['_internal/' + rel] = c; };
  let title = null, revision = null;
  if (kind === 'guide-reference') {
    const src = readJSON(I('source.json')) || {}, story = readJSON(I('story.json')) || {};
    title = story.title || null; revision = require('./library.js').guideRevision(dir);
    if (src.recording) { const w = PATHS.worlds(src.recording, 'world.json'), wj = readJSON(w);
      requires.push({ id: 'world:' + src.recording, sha256: fileSha(w) });
      requires.push(...concepts(require('../content/world.js').products(wj))); }
    ['source.json', 'guide.json', 'story.json', 'content-map.json'].forEach(note);
  } else if (kind === 'demo-reference') {
    const flow = readJSON(I('flow.json')) || {}, ed = readJSON(path.join(dir, 'edits', path.basename(dir) + '.edits.json'));
    title = flow.title || null; revision = 'edits r' + ((ed && ed.revision) || 0) + ' · ' + String(flow.source_fingerprint || '').slice(0, 12);
    requires.push(...concepts(conceptProducts(dir)));
    ['flow.json', 'captures-manifest.json'].forEach(note);
  } else if (kind === 'guide-output') {
    const comp = readJSON(I('compose/composition.json')) || {}, pins = (readJSON(I('compose/pins.json')) || {}).pins || [], q = readJSON(I('compose/request.json')) || {};
    title = comp.title || q.title || null;
    const h = fs.existsSync(I('history')) ? fs.readdirSync(I('history')).filter(r => /^r\d{3}$/.test(r)).sort() : []; revision = h.length ? h[h.length - 1] : null;
    for (const p of pins) requires.push({ id: PATHS.keyOf(p.reference), revision: p.revision });
    if (q.customer && q.customer.slug) requires.push({ id: 'customer:' + q.customer.slug, sha256: fileSha(PATHS.customers(q.customer.slug, 'world.json')) });
    ['compose/request.json', 'compose/pins.json', 'compose/composition.json', 'context/context.json'].forEach(note);
  } else if (kind === 'demo-output') {
    const flow = readJSON(I('flow.json')) || {}, pin = readJSON(I('customer/pin.json')), q = readJSON(I('customer/request.json')) || {};
    const ed = readJSON(path.join(dir, 'edits', path.basename(dir) + '.edits.json'));
    title = flow.title || null; revision = 'edits r' + ((ed && ed.revision) || 0);
    for (const p of [].concat(pin || [])) if (p && p.reference) requires.push({ id: PATHS.keyOf(p.reference), revision: 'edits r' + (p.edits_revision || 0) });
    // the context's world (customer or other context): its content hash, as guides
    const k2 = PATHS.kindOf(dir), slug = q.customer ? PATHS.keyOf(q.customer).replace(/^customer:/, '') : q.experience && k2 ? k2.owner : null;
    if (slug) requires.push({ id: 'customer:' + slug, sha256: fileSha(PATHS.customers(slug, 'world.json')) });
    // a content map written by identity translates the business world of the reference's recording: it needs that world
    const cm = readJSON(I('customer/content-map.json')) || {};
    if ((cm.entities || []).some(e => e && !e.from) || fs.existsSync(I('customer/content-map.d'))) for (const p of [].concat(pin || [])) {
      const g = (readJSON(PATHS.internal(PATHS.resolveStored(String(p && p.reference || '').replace(/@[^#]*/, '')), 'flow.json')) || {}).generated || {}, rec = g.from_reference || g.source_flow_id;
      if (rec && fs.existsSync(PATHS.worlds(rec, 'world.json')) && !requires.some(r => r.id === 'world:' + rec)) requires.push({ id: 'world:' + rec, sha256: fileSha(PATHS.worlds(rec, 'world.json')) }); }
    requires.push(...concepts(conceptProducts(dir)));
    ['flow.json', 'customer/request.json', 'customer/pin.json'].forEach(note);
  }
  return { schema_name: 'factory-manifest', schema_version: '1', id, kind, title, revision, products: require('./products.js').of(dir), entry, entry_sha256: fileSha(path.join(dir, entry)), requires, contracts, engine: { version: version() } };
}
function write(dir) {
  const m = build(dir); if (!m) return null;
  const f = path.join(dir, 'manifest.json'), s = JSON.stringify(m, null, 2) + '\n';
  if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== s) fs.writeFileSync(f, s);
  return m;
}
function check(dir) {
  const E = [], W = [], f = path.join(dir, 'manifest.json'), m = readJSON(f);
  if (!m) { W.push('no manifest.json'); return { E, W }; }
  if (m.schema_name !== 'factory-manifest' || String(m.schema_version).split('.')[0] !== '1') { E.push('manifest.json: unsupported schema ' + m.schema_name + ' v' + m.schema_version); return { E, W }; }
  const now = build(dir);
  if (!now) { E.push('manifest.json: the folder is not a reference or an output'); return { E, W }; }
  if (m.id !== now.id) W.push('manifest.json names ' + m.id + ', the folder is ' + now.id + ' (copied or renamed: the next build updates it)');
  if (m.entry_sha256 !== now.entry_sha256) W.push(m.entry + ' differs from the manifest (rebuilt or changed since)');
  for (const r of m.requires || []) { let t; try { t = PATHS.resolveStored(r.id); } catch (e) { E.push('requires ' + r.id + ': ' + e.message); continue; } if (!fs.existsSync(t)) E.push('requires ' + r.id + ', which is not in this workspace'); }
  return { E, W };
}
module.exports = { build, write, check };
