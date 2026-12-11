'use strict';
/**
 * Product Experience Builder: the products (or platforms) and services of every item, derived from the one confirmed classification of
 * each recording (capture/classify.js; docs/contracts/ecosystems.md), and the folder each item belongs in (docs/contracts/workspace.md).
 *
 *   of(dir)                 [{ id, services }] of a recording, reference or output (a recording nobody confirmed yet: as detected)
 *   ofSteps(rec, steps)     of the steps [a, b] of a guide recording (a Guide Reference about to be created)
 *   ofReferences(refs)      of several references together (an experience)
 *   services(rec)           the service ids whose product knowledge applies to a recording: the confirmed ones, else all of its products
 *   has(products, id)       whether a product or service id is among them (library search)
 *   place(dir, products)    null, or the problem: the folder the output belongs in instead
 *   misplaced()             { moves: [[from, to]], problems: [] }: items outside their product's folder (doctor, migration, reclassification)
 *   move(moves)             moves them, all or none
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), ECO = require('../platform/ecosystems.js'), CL = require('../capture/classify.js'), { readJSON } = require('../platform/util.js');

const capturesOf = dir => (readJSON(PATHS.internal(dir, 'captures-manifest.json')) || {}).captures || [];
const recDir = id => PATHS.KINDS.map(k => PATHS.recordings(k, id)).find(d => fs.existsSync(PATHS.internal(d, 'captures-manifest.json'))) || null;
const detected = captures => CL.detect(captures).products.map(p => ({ id: p.id, services: p.services.map(s => s.id) }));
// the part of a recording's products these captures show; a recording that is not here: as its bundle states, as detected, else what the item's manifest kept
function narrowed(rec, captures, dir) {
  const d = rec && recDir(rec), known = d && CL.read(d);
  if (known) return CL.of(known, captures);
  const own = dir && (readJSON(PATHS.internal(dir, 'bundle.json')) || {}).products; if (own && own.length) return own;   // from a bundle: as its designer confirmed
  const found = detected(captures); if (found.length) return found;
  return (dir && (readJSON(path.join(dir, 'manifest.json')) || {}).products) || [];
}
function union(lists) {
  const out = new Map();
  for (const l of lists) for (const p of l) out.set(p.id, [...new Set([...(out.get(p.id) || []), ...(p.services || [])])]);
  return [...out].map(([id, services]) => ({ id, services }));
}
const ofReferences = refs => union(refs.map(r => of(PATHS.resolveStored(String(r).replace(/@[^#]*/, '')))));
function of(dir) {
  const I = (...p) => PATHS.internal(dir, ...p);
  const pins = readJSON(I('compose', 'pins.json')), q = readJSON(I('compose', 'request.json')), c = readJSON(I('customer', 'request.json'));
  if (pins || q) return ofReferences(((pins && pins.pins) || (q && q.sequence) || []).map(x => x.reference).filter(Boolean));
  if (c) return ofReferences(c.references || [c.reference].filter(Boolean));
  const src = readJSON(I('source.json'));
  if (src) return narrowed(src.recording, ((readJSON(I('recording.json')) || {}).manifest || {}).captures || [], dir);
  const own = CL.read(dir); if (own) return own;
  const g = (readJSON(I('flow.json')) || {}).generated;
  return g ? narrowed(g.from_reference || g.source_flow_id, capturesOf(dir), dir) : detected(capturesOf(dir));
}
function ofSteps(rec, [a, b]) {
  const d = PATHS.recordings('guides', rec), keys = new Set(((readJSON(PATHS.internal(d, 'flow.json')) || {}).steps || []).slice(a - 1, b).map(s => s.node_key));
  return narrowed(rec, capturesOf(d).filter(c => keys.has(c.node_key)));
}
function services(rec) {
  const d = recDir(rec), l = d ? of(d) : [];
  return [...new Set(l.flatMap(p => { const e = ECO.get(p.id); return p.services.length ? p.services : e ? e.products : []; }))];
}
const has = (products, id) => (products || []).some(p => p.id === id || (p.services || []).includes(id));

function place(dir, products) {
  const k = PATHS.kindOf(dir);
  if (PATHS.LAYOUT !== 3 || !k || k.stage !== 'outputs' || !products.length) return null;
  const twin = PATHS.owners(k.kind).find(o => o.owner === k.owner && o.product !== k.product && fs.existsSync(path.join(o.dir, k.id)));
  if (twin) return 'the context ' + k.owner + ' already has ' + k.kind + '/' + k.id + ' under ' + twin.product + ': choose another name (names are unique in a context)';
  const f = CL.folder(products);
  return f === k.product ? null : 'it shows ' + CL.label(products) + ', so it belongs in ' + ['experiences', k.owner, f, k.kind, k.id].join('/') + ': move the folder there';
}
function misplaced() {
  const moves = [], problems = [], at = new Map();
  const add = (dir, target) => { const to = path.join(PATHS.ROOT, ...target); if (path.resolve(dir) === path.resolve(to)) return; if (fs.existsSync(to)) problems.push('target exists: ' + PATHS.relPath(to)); else moves.push([PATHS.relPath(dir), PATHS.relPath(to)]); };
  const folder = (what, l) => { if (l.length) return CL.folder(l); problems.push(what + ': its product is not known'); return null; };
  for (const k of PATHS.KINDS) for (const id of PATHS.ids('recordings', k)) {
    const d = PATHS.recordings(k, id), l = CL.read(d);
    if (!l) { problems.push('recording ' + id + ': its products are not confirmed (factory.js recording classify ' + id + ')'); continue; }
    at.set(id, CL.folder(l)); add(d, ['library', CL.folder(l), 'recordings', k, id]);
  }
  for (const k of PATHS.KINDS) for (const id of PATHS.ids('references', k)) {
    const d = PATHS.references(k, id), f = folder('reference ' + id, of(d)); if (!f) continue;
    const rec = (readJSON(PATHS.internal(d, 'source.json')) || {}).recording; if (rec && !at.has(rec)) at.set(rec, f);
    add(d, ['library', f, 'references', k, id]);
  }
  for (const rec of PATHS.worldIds()) { const f = at.get(rec); if (f) add(PATHS.worlds(rec), ['library', f, 'worlds', rec]); else problems.push('world ' + rec + ': its product is not known'); }
  for (const k of PATHS.KINDS) for (const o of PATHS.owners(k)) for (const e of fs.readdirSync(o.dir, { withFileTypes: true })) {
    const d = path.join(o.dir, e.name); if (!e.isDirectory() || /^[._]/.test(e.name) || !fs.existsSync(PATHS.internal(d))) continue;
    const f = folder(PATHS.relPath(d), of(d)); if (f) add(d, ['experiences', o.owner, f, k, e.name]);
  }
  return { moves, problems };
}
// the empty folders above a moved item go too (never the workspace's own top folders)
function prune(dir) { for (let d = dir; PATHS.relPath(d).split('/').length > 1; d = path.dirname(d)) { try { fs.rmdirSync(d); } catch { return; } } }
function move(moves) {
  PATHS.forget();
  const done = [], abs = p => path.join(PATHS.ROOT, ...p.split('/'));
  try {
    for (const [a, b] of moves) { if (fs.existsSync(abs(b))) throw new Error('target exists: ' + b); fs.mkdirSync(path.dirname(abs(b)), { recursive: true }); fs.renameSync(abs(a), abs(b)); done.push([a, b]); }
  } catch (e) {
    for (const [a, b] of done.reverse()) { fs.mkdirSync(path.dirname(abs(a)), { recursive: true }); fs.renameSync(abs(b), abs(a)); prune(path.dirname(abs(b))); }
    throw new Error('nothing was moved (' + e.message + (/EPERM|EBUSY|EACCES/.test(e.code || '') ? ': a file is open in another program' : '') + ')');
  }
  for (const [a] of moves) prune(path.dirname(abs(a)));
}
module.exports = { of, ofSteps, ofReferences, services, has, label: CL.label, place, misplaced, move };
