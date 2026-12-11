'use strict';
/**
 * Product Experience Builder: the lifecycle of a managed item (library layer, Phase 2B), shared by guide outputs
 * (guides/outputs.js) and demos (demos/outputs.js). An item owns a set of editable artifacts (files relative to `base`);
 * each successful build records the artifacts that produced it as a revision rNNN (deduplicated). Nothing is ever lost:
 * a failed change puts the previous files back, and an archived item moves as a whole.
 *
 *   hash(base, files)                          identity of the artifacts (notation-independent: logical ids = layout 1 paths)
 *   history(hist)                              [{ id, artifacts, at, reason, … }]
 *   record(base, hist, files, info)            a new revision when the artifacts changed → { id, hash, recorded }
 *   restoreRevision(base, hist, files, to)     copy that revision's artifacts back (current ones not in it are removed)
 *   transact(base, files, fn)                  run fn; if it throws, the artifacts (files() before and after) are put back
 *   swapIn(base, R, changed, opts)             put the work copies of a pending refinement (R/work) in place, originals kept in R/orig
 *   restoreSwap(base, R)                       put the originals back (after a check, a failure or an interrupted run)
 *   archiveItem(dir, opts) / restoreItem(dir, opts)   whole item → archive/<date>/<its workspace path>, and back
 *   walk(dir)                                  the files of a folder, relative, recursively
 */
const fs = require('fs'), path = require('path'), os = require('os');
const PATHS = require('../platform/paths.js'), { readJSON, sha256: sha } = require('../platform/util.js');

const put = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
function walk(d, pre = '') {
  const out = [];
  if (fs.existsSync(d)) for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = pre ? pre + '/' + e.name : e.name; if (e.isDirectory()) out.push(...walk(path.join(d, e.name), r)); else out.push(r); }
  return out;
}
const hash = (base, files) => sha(files.map(f => f + ':' + sha(PATHS.canonicalText(fs.readFileSync(path.join(base, f))))).join(';')).slice(0, 12);

// ---- revisions ----
function history(hist) {
  return (fs.existsSync(hist) ? fs.readdirSync(hist) : []).filter(n => /^r\d{3}$/.test(n)).sort().map(n => ({ id: n, ...(readJSON(path.join(hist, n, 'revision.json')) || {}) }));
}
function record(base, hist, files, info) {
  const h = history(hist), now = hash(base, files), last = h[h.length - 1];
  if (last && last.artifacts === now) return { id: last.id, hash: now, recorded: false };
  const id = 'r' + String(h.length + 1).padStart(3, '0'), H = path.join(hist, id);
  for (const f of files) put(path.join(base, f), path.join(H, f));
  fs.mkdirSync(H, { recursive: true });
  fs.writeFileSync(path.join(H, 'revision.json'), JSON.stringify({ artifacts: now, at: new Date().toISOString(), ...info }, null, 2) + '\n');
  return { id, hash: now, recorded: true };
}
const hasRevision = (hist, to) => /^r\d{3}$/.test(to || '') && fs.existsSync(path.join(hist, to, 'revision.json'));
function restoreRevision(base, hist, files, to) {
  const H = path.join(hist, to), want = walk(H).filter(f => f !== 'revision.json');
  for (const f of files) if (!want.includes(f)) fs.rmSync(path.join(base, f));
  for (const f of want) put(path.join(H, f), path.join(base, f));
  return want;
}
// files: a function giving the item's current artifacts
function transact(base, files, fn) {
  const keep = fs.mkdtempSync(path.join(os.tmpdir(), 'item-revision-')), cur = files();
  for (const f of cur) put(path.join(base, f), path.join(keep, f));
  try { return fn(); }
  catch (e) { for (const x of files()) if (!cur.includes(x)) fs.rmSync(path.join(base, x)); for (const x of cur) put(path.join(keep, x), path.join(base, x)); throw e; }
  finally { fs.rmSync(keep, { recursive: true, force: true }); }
}

// ---- a pending refinement: work copies in R/work, originals kept in R/orig while they are swapped in ----
// opts.drop(f): the work file equals the item's default, so the own copy is removed instead of replaced
// opts.also(keep): further changes; keep(f) saves the current file f first (restored with the others)
function swapIn(base, R, changed, opts = {}) {
  const W = path.join(R, 'work'), B = path.join(R, 'orig'), files = [...changed];
  const save = () => fs.writeFileSync(path.join(R, 'swap.json'), JSON.stringify({ files }, null, 1));
  const keep = f => { const cur = path.join(base, f); if (fs.existsSync(cur)) put(cur, path.join(B, f)); if (!files.includes(f)) files.push(f); };
  save();
  for (const f of changed) { keep(f); const cur = path.join(base, f); if (opts.drop && opts.drop(f)) fs.rmSync(cur, { force: true }); else put(path.join(W, f), cur); }
  if (opts.also) opts.also(keep);
  save();
}
function restoreSwap(base, R) {
  const sw = readJSON(path.join(R, 'swap.json')); if (!sw) return false;
  const B = path.join(R, 'orig');
  for (const f of sw.files) { const cur = path.join(base, f), o = path.join(B, f); if (fs.existsSync(o)) put(o, cur); else fs.rmSync(cur, { force: true }); }
  fs.rmSync(B, { recursive: true, force: true }); fs.rmSync(path.join(R, 'swap.json'), { force: true });
  return true;
}

// ---- archive and restore of a whole item (worlds, profiles and other items are not touched) ----
const isoDay = () => new Date().toISOString().slice(0, 10);
// opts: { what: "guide output", pending: folder of a pending refinement, discard: the command that discards it, day }
function archiveItem(dir, opts) {
  const rel = PATHS.store(dir);
  if (opts.pending && fs.existsSync(path.join(opts.pending, 'base.json'))) throw new Error('a refinement is pending for ' + rel + ': discard it first (' + opts.discard + '), then archive');
  const name = path.basename(dir), base = path.join(PATHS.ROOT, 'archive', opts.day || isoDay(), path.relative(PATHS.ROOT, path.dirname(dir)));   // mirrors the workspace
  let t = path.join(base, name), n = 1;
  while (fs.existsSync(t)) t = path.join(base, name + '-' + ++n);
  fs.writeFileSync(PATHS.internal(dir, 'archived.json'), JSON.stringify({ from: rel, at: new Date().toISOString() }, null, 2) + '\n');
  fs.mkdirSync(base, { recursive: true });
  fs.renameSync(dir, t);
  for (let d = path.dirname(dir), n = 0; n < (PATHS.LAYOUT === 3 ? 2 : 1); n++, d = path.dirname(d)) { try { fs.rmdirSync(d); } catch { break; /* not empty */ } }
  return { from: rel, to: PATHS.store(t) };
}
function restoreItem(dir, opts) {
  const meta = readJSON(PATHS.internal(dir, 'archived.json')), rel = PATHS.store(dir);
  if (!meta || !/^archive\//.test(rel)) throw new Error(rel + ' is not an archived ' + opts.what + ' (archive/<date>/…/<' + opts.what.split(' ')[0] + '>)');
  let t = PATHS.resolveStored(meta.from);
  if (PATHS.LAYOUT === 3 && !fs.existsSync(t)) { const l = require('./products.js').of(dir), k = PATHS.kindOf(t); if (l.length && k && k.stage === 'outputs') t = path.join(PATHS.ROOT, 'experiences', k.owner, require('../capture/classify.js').folder(l), k.kind, k.id); }   // in its product's folder
  if (fs.existsSync(t)) throw new Error(meta.from + ' exists again: nothing was restored (nothing is overwritten); archive or rename it first');
  fs.rmSync(PATHS.internal(dir, 'archived.json'));
  fs.mkdirSync(path.dirname(t), { recursive: true });
  fs.renameSync(dir, t);
  return { from: rel, to: meta.from };
}

module.exports = { walk, hash, history, hasRevision, record, restoreRevision, transact, swapIn, restoreSwap, archiveItem, restoreItem };
