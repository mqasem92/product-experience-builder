#!/usr/bin/env node
'use strict';

/**
 * INFA Demo Factory — workspace command (M07.1). Thin layer over the existing tools; the user talks to
 * Claude Code, Claude Code runs these. Nothing is ever deleted: set-aside files go to archive/.
 *
 * Workspace layout: factory/paths.js (inbox/, recordings/, references/ and outputs/, each with demos/ and guides/).
 *
 *   status                         recordings, references, customer demos, inbox; edits and build state
 *   inbox                          classify inbox/demos/ and inbox/guides/: install exported Studio edits automatically
 *                                  (newest revision, previous archived, demo rebuilt); list recordings and look files waiting
 *   import <file> [--id x] [--demo|--guide]   recording → recordings/{demos,guides}/<id>/ (captures, original flow,
 *                                  playback demo); the inbox subfolder gives the kind, a file elsewhere needs --demo or
 *                                  --guide; verified, then the original file moves to recordings/<kind>/<id>/original/
 *   reference <id> [--blind]       prepare the Reference Demo of a demo recording: screen evidence →
 *                                  references/demos/<id>/_internal/intelligence
 *   reference <id> --generate      after AI authoring: validate and build references/demos/<id>/
 *   context <id> [<folder>]        optional supporting documents for a recording (also detected automatically in a
 *                                  context/ folder next to the HARs): kept in recordings/<kind>/<id>/context/; for a demo
 *                                  recording the text is extracted for the AI author and enriches an existing reference
 *   refine <demo> [scope]          refinement brief (scope: --missing | --steps 3,4 | --chapter 2 | --targets | --request "…")
 *   refine <demo> --apply          apply the AI's refinement.json as a new edits revision and rebuild
 *   library [--brief] [--demos|--guides] ["<words>"]   the Reference Library: validated Demo and Guide References, searchable
 *   customer library | pack <dir> | build <dir>    customer demo tools (factory/customer/CUSTOMER-DEMO.md)
 *   look <appearance-file> <demo>  save a look (theme, accent, tooltip) into a demo's edits and rebuild
 *   rebuild <name|all>             demo.html + studio.html from the saved edits (no AI, no regeneration)
 *   check <name|path> … [--size WxH] [--focus] [--jobs N]   technical browser check of built demos, Guide References
 *                                  and composed guides (read-only; one pass per target, targets in parallel)
 *   evidence <guide id|reference|path> [--visits a-b] [--find "words"]   selective evidence for AI authors: the visits'
 *                                  sequence, transitions and screen items only (factory/intel/excerpt.js; demos and guides)
 *   metrics [--since YYYY-MM-DD] [--last N] | metrics note --agent <label> --tokens N --seconds S [--purpose "…"]
 *                                  run telemetry (.metrics/runs.jsonl): time per command, repeated checks, AI usage
 *   knowledge                      optional product documentation (Knowledge Engine, MCP "informatica-docs"):
 *                                  install or update from knowledge-updates/ (verified, then archived); else status
 *   tidy [--apply] [--clear-cache] list (or archive) development and review leftovers; show the .cache/ size;
 *        [--originals]           compress uncompressed original HARs in recordings/ and archive/ (lossless .har.gz,
 *                                  verified); --originals: only that
 *   guide brief <id> [--update-source]   G2 authoring brief of a Guide Reference (source.json: recording + steps):
 *                                  pins the evidence, writes _internal/authoring/brief.md + signals.json (GUIDING.md)
 *   guide build <id> [--check] [--update-source]   Guide Reference references/guides/<id>/ → guide.html with the
 *                                  Coach Guide Template; screens read from its guide recording; validates the learner
 *                                  layer (coverage, groups, content choices, targets); a changed source stops the build
 *   guide outputs ["<words>"] [--json]   guide outputs (outputs/guides/…): search, status, references, revision (GLC)
 *   guide output show|history <dir> · rollback <dir> --to rNNN · refine <dir> --request "…" [--task n]… [--steps a..b]
 *                                  | refine <dir> --apply [--check] | --discard   (factory/guides/outputs.js)
 *   guide output archive <dir> | restore <archived dir>   set a whole output aside in archive/<date>/outputs/guides/…, or back
 *   capture login                  optional Capture Assistant: log in to Navattic yourself in a normal browser window
 *   capture "<editor URL>" --id x --demo|--guide [--reference]   authorized Navattic flow → validated HAR in
 *                                  inbox/demos/<id>.har (--demo: showcase a capability) or inbox/guides/ (--guide: teach
 *                                  a task); one of them is required; --reference (implies --demo): then import it and
 *                                  prepare the reference, as for any recording
 *
 * <name> is any unique part of a demo's folder path, e.g. "stc", "emirates-nbd/steward", "ref-poc-15step".
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PATHS = require('./paths.js'), ROOT = PATHS.ROOT;
const OS = require('./platform.js');
const F = p => path.join(ROOT, p);
const rel = p => path.relative(ROOT, p) || '.';
const die = m => { console.error('ERROR: ' + m); process.exit(1); };
const [cmd, ...rest] = process.argv.slice(2);
const pos = [], opt = {};
for (let i = 0; i < rest.length; i++) { const a = rest[i]; if (a.startsWith('--')) { const k = a.slice(2); if (['brief', 'demos', 'json', 'all', 'superseded', 'accept-dependents', 'skip', 'keep-both', 'discard', 'blind', 'generate', 'apply', 'force', 'missing', 'targets', 'focus', 'clear-cache', 'reference', 'headless', 'originals', 'check', 'update-source', 'demo', 'guide', 'private-check', 'fix', 'confirm', 'compact', 'evict', 'clear', 'fast'].includes(k)) opt[k] = true; else opt[k] = rest[++i]; } else pos.push(a); }
const M = require('./metrics.js');
if (cmd && cmd !== 'metrics') M.start(cmd, pos, opt);   // one telemetry record per command (W1); scripts add their phases
// Screen evidence needs a local Chromium: use $CHROME, else the newest Playwright-installed one (macOS or Windows)
const chrome = OS.chrome;
const node = (script, args, quiet) => execFileSync(process.execPath, ['--max-old-space-size=12288', F('factory/' + script), ...args], { cwd: ROOT, env: { ...process.env, ...(chrome() ? { CHROME: chrome() } : {}) }, stdio: quiet ? ['ignore', 'pipe', 'inherit'] : 'inherit' });
const readJSON = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const today = () => new Date().toISOString().slice(0, 10);
const kebab = s => s.toLowerCase().replace(/\.(har|har\.gz|zip)$/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'recording';
const editsFileOf = dir => path.join(dir, 'edits', path.basename(dir) + '.edits.json');

// ---- every demo folder in the workspace ----
// (recordings of both kinds, Reference Demos, customer demos: everything with a demo.html; Guide References: guides())
const subdirs = d => fs.existsSync(d) ? fs.readdirSync(d).filter(x => !x.startsWith('.') && fs.statSync(path.join(d, x)).isDirectory()).sort() : [];
function demos() {
  const out = [];
  const add = (dir, kind) => { if (fs.existsSync(path.join(dir, '_internal', 'flow.json'))) out.push({ dir, kind, name: rel(dir) }); };
  for (const [stage, kind] of [['recordings', 'demos'], ['recordings', 'guides'], ['references', 'demos']]) for (const d of subdirs(PATHS[stage](kind))) add(PATHS[stage](kind, d), PATHS.LABELS[stage + '/' + kind]);
  for (const c of subdirs(PATHS.outputs('demos'))) for (const d of subdirs(PATHS.outputs('demos', c))) if (!d.startsWith('_')) add(PATHS.outputs('demos', c, d), 'Customer demo');
  return out;
}
const guides = () => subdirs(PATHS.references('guides')).filter(d => fs.existsSync(PATHS.references('guides', d, '_internal', 'source.json')));
// a recording by id, of either kind (ids are unique across demos and guides)
function recording(id) {
  const k = PATHS.KINDS.find(k => fs.existsSync(PATHS.recordings(k, id, '_internal', 'flow.json')));
  return k ? { kind: k, dir: PATHS.recordings(k, id) } : null;
}
const recordingIds = k => subdirs(PATHS.recordings(k)).join(', ') || 'none';
// an id is taken when any recording, reference or waiting inbox item of either kind uses it
const taken = (id, except) => PATHS.KINDS.flatMap(k => [PATHS.recordings(k, id), PATHS.references(k, id), PATHS.inbox(k, id), PATHS.inbox(k, id + '.har')]).find(p => p !== except && fs.existsSync(p));
function resolve(name) {
  const all = demos(), q = String(name || '').toLowerCase().replace(/\/$/, '');
  if (!q) die('which demo? e.g. ' + all.slice(0, 3).map(d => d.name).join(', '));
  const isRec = d => /recording/i.test(d.kind), pick = l => l.length > 1 && l.some(d => !isRec(d)) ? l.filter(d => !isRec(d)) : l;   // a bare name means the demo, not its recording
  const full = all.filter(d => d.name.toLowerCase() === q);
  const exact = full.length ? full : pick(all.filter(d => path.basename(d.dir).toLowerCase() === q));
  const hits = exact.length ? exact : pick(all.filter(d => d.name.toLowerCase().includes(q)));
  if (hits.length === 1) return hits[0];
  die((hits.length ? '"' + name + '" matches several demos: ' : 'no demo matches "' + name + '". Demos: ') + (hits.length ? hits : all).map(d => d.name).join(', '));
}
function state(d) {
  const flow = readJSON(path.join(d.dir, '_internal', 'flow.json')) || {};
  const ef = editsFileOf(d.dir), edits = fs.existsSync(ef) ? readJSON(ef) : null;
  const html = path.join(d.dir, 'demo.html'), studio = path.join(d.dir, 'studio.html');
  let built = null;
  if (fs.existsSync(html)) { const fd = fs.openSync(html, 'r'), b = Buffer.alloc(4096); fs.readSync(fd, b, 0, 4096, 0); fs.closeSync(fd); const m = b.toString().match(/name="demo-source" content="[^;"]*; ([^"]*)"/); built = m ? m[1] : 'unknown'; }
  const rev = edits?.revision || 0;
  const builtRev = built && /edits revision (\d+)/.test(built) ? +built.match(/edits revision (\d+)/)[1] : built === 'original' ? 0 : null;
  const studioOld = fs.existsSync(studio) && fs.existsSync(ef) && fs.statSync(studio).mtimeMs < fs.statSync(ef).mtimeMs;
  const isGuideRec = d.dir.startsWith(PATHS.recordings('guides') + path.sep);
  const st = !fs.existsSync(html) ? (isGuideRec ? 'playback not built' : 'not built') : builtRev === null ? 'built' : builtRev !== rev ? 'needs rebuild (saved revision ' + rev + ', demo.html has ' + builtRev + ')' : studioOld ? 'studio needs rebuild' : 'up to date';
  return { title: flow.title || '', steps: (flow.steps || []).length, id: flow.id, fingerprint: flow.source_fingerprint, edits, rev, st, html };
}

// task catalogs of the guide recordings (G3): fresh or stale, and the guides made from their tasks
function catalogsStatus(gl) {
  const TK = require('./intel/tasks.js'), recs = TK.guideRecordings();
  console.log('\nTask catalogs (guide recordings)' + (recs.length ? '' : ': none'));
  for (const r of recs) {
    const c = TK.loadCatalog(r);
    if (!c) { console.log('  ' + r.padEnd(48) + ' no catalog yet (factory.js guide discover ' + r + ')'); continue; }
    const used = gl.map(g => ({ g, src: readJSON(PATHS.references('guides', g, '_internal', 'source.json')) || {} })).filter(x => x.src.recording === r)
      .map(x => { const t = c.catalog.tasks.find(z => x.src.catalog ? z.id === x.src.catalog.task : z.steps[0] === x.src.steps[0] && z.steps[1] === x.src.steps[1]); return (t ? t.id : 'steps ' + x.src.steps.join('–')) + ' → ' + x.g + (x.src.catalog ? '' : ' (no pin)'); });
    console.log('  ' + r.padEnd(48) + ' ' + c.catalog.tasks.length + ' tasks, ' + (c.catalog.subtasks || []).length + ' shared subtasks · revision ' + c.catalog.revision + ' · ' + (c.stale ? 'STALE: ' + c.why : 'fresh') + (used.length ? ' · guides: ' + used.join(', ') : ''));
  }
}

// =====================================================================================================
function status() {
  const all = demos();
  const sections = [['Recording', 'Demo recordings (imported captures, as recorded)'], ['Guide recording', 'Guide recordings (imported captures, as recorded)'], ['Reference demo', 'Reference demos (customer library)'], ['Customer demo', 'Customer demos']];
  for (const [kind, title] of sections) {
    const list = all.filter(d => d.kind === kind);
    console.log('\n' + title + (list.length ? '' : ': none'));
    for (const d of list) { const s = state(d); console.log('  ' + d.name.padEnd(48) + ' ' + String(s.steps).padStart(3) + ' steps · ' + (s.rev ? 'edits r' + s.rev : 'no edits') + ' · ' + s.st + (s.title ? ' · ' + s.title.slice(0, 60) : '')); }
  }
  const gl = guides();
  console.log('\nGuide references (playable guide.html)' + (gl.length ? '' : ': none'));
  for (const g of gl) { const src = readJSON(PATHS.references('guides', g, '_internal', 'source.json')) || {}, html = PATHS.references('guides', g, 'guide.html');
    console.log('  ' + rel(PATHS.references('guides', g)).padEnd(48) + ' from ' + src.recording + ' steps ' + (src.steps || []).join('–') + ' · ' + (fs.existsSync(html) ? 'built' : 'not built')); }
  catalogsStatus(gl);
  const waiting = inboxItems();
  console.log('\nInbox: ' + (waiting.length ? waiting.map(x => rel(x.p)).join(', ') : 'empty'));
  const kp = fs.existsSync(F('knowledge-updates')) ? fs.readdirSync(F('knowledge-updates')).filter(f => !f.startsWith('.') && f !== 'README.md') : [];
  console.log('Product documentation (optional): ' + (kbState() || 'not installed') + (kp.length ? ' · waiting in knowledge-updates/: ' + kp.join(', ') + ' (run: knowledge)' : ''));
  console.log('\nDeliverables are the demo.html files; studio.html opens the same demo for editing. Edits saved only in a browser are not visible here.');
}

// ---- inbox: recordings wait for import; exported Studio edits are installed; looks wait for a target ----
function classify(file) {
  if (/\.(har|har\.gz|zip)$/i.test(file)) return { type: 'recording' };
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) return fs.readdirSync(file).some(f => /\.har(\.gz)?$/i.test(f)) ? { type: 'recording', docs: docsIn(path.join(file, 'context')).length } : docsIn(file).length || docsIn(path.join(file, 'context')).length ? { type: 'context' } : { type: 'unknown' };
  if (/\.json$/i.test(file)) {
    const j = readJSON(file);
    if (j?.schema_name === 'demo-edits') return { type: 'edits', json: j };
    if (j?.schema_name === 'demo-appearance') return { type: 'look', json: j };
  }
  return { type: 'unknown' };
}
// supporting documents in a folder (optional context, see factory/intel/context.js)
const docsIn = d => fs.existsSync(d) && fs.statSync(d).isDirectory() ? fs.readdirSync(d).filter(f => !f.startsWith('.') && !/\.(har|har\.gz|zip)$/i.test(f) && fs.statSync(path.join(d, f)).isFile()) : [];
function archive(file, sub) {
  const dest = F('archive/' + today() + '/' + sub);
  fs.mkdirSync(dest, { recursive: true });
  let t = path.join(dest, path.basename(file)), n = 1;
  while (fs.existsSync(t)) t = path.join(dest, path.basename(file).replace(/(\.[^.]+)?$/, '-' + ++n + '$1'));
  fs.renameSync(file, t);
  return rel(t);
}
// copy the current saved edits into edits/history/<slug>.edits.r<N>.json (once per revision); returns that path
function keepHistory(dir) {
  const ef = editsFileOf(dir); if (!fs.existsSync(ef)) return null;
  const h = path.join(dir, 'edits', 'history', path.basename(dir) + '.edits.r' + (readJSON(ef)?.revision || 0) + '.json');
  if (!fs.existsSync(h)) { fs.mkdirSync(path.dirname(h), { recursive: true }); fs.copyFileSync(ef, h); }
  return h;
}
// Install an exported Studio edits file as its demo's saved edits (only if newer), rebuild, roll back if the build rejects it.
// keep=true leaves the file where it is (Downloads); otherwise it moves to archive/<date>/inbox-processed.
// Several demos can share a demo id (references generated from the same recording): the source fingerprint decides.
function editsTarget(j) {
  const same = demos().map(d => ({ d, f: readJSON(path.join(d.dir, '_internal', 'flow.json')) })).filter(x => x.f?.id === j.demo_id);
  return (same.find(x => j.base_fingerprint && x.f.source_fingerprint === j.base_fingerprint) || same[0])?.d;
}
function installEdits(file, j, keep, only) {
  const target = only || editsTarget(j);
  const done = () => keep ? '' : '; file moved to ' + archive(file, 'inbox-processed');
  if (!target) return { msg: 'belongs to no demo in this workspace (id ' + j.demo_id + '): left where it is' };
  const ef = editsFileOf(target.dir), cur = fs.existsSync(ef) ? readJSON(ef) : null;
  const r = j.revision || 0, cr = cur?.revision || 0;
  if (cur && cr === r && cur.saved_at === j.saved_at) return { known: true, msg: 'already the saved edits of ' + target.name + ' (revision ' + r + ')' + done() };
  if (cur && cr >= r) return { msg: 'revision ' + r + ' is not newer than the saved revision ' + cr + ' of ' + target.name + ': left where it is (ask before replacing newer edits)' };
  const prev = keepHistory(target.dir);
  fs.mkdirSync(path.dirname(ef), { recursive: true });
  const { exported_at, ...edits } = j;
  fs.writeFileSync(ef, JSON.stringify(edits, null, 2) + '\n');
  try { rebuild(target, true); }
  catch (e) { if (prev) fs.copyFileSync(prev, ef); else fs.unlinkSync(ef); return { msg: 'rejected by the build: previous state restored, file left where it is' }; }
  return { msg: 'installed in ' + target.name + ' as revision ' + r + (cur ? ' (revision ' + cr + ' kept in edits/history)' : '') + ', demo rebuilt' + done() };
}
// Studio "Export edits" downloads <slug>.edits.r<N>.json; pick those up from ~/Downloads (copied, never moved).
// Windows: also OneDrive\Downloads, where OneDrive folder backup redirects the Downloads folder.
function downloads() {
  const home = require('os').homedir();
  for (const dl of [path.join(home, 'Downloads'), ...(OS.IS_WIN ? [path.join(home, 'OneDrive', 'Downloads')] : [])]) downloadsIn(dl);
}
function downloadsIn(dl) {
  if (!fs.existsSync(dl)) return;
  for (const f of fs.readdirSync(dl).filter(f => /\.edits\.r\d+(\s*\(\d+\))?\.json$/.test(f))) {
    const j = readJSON(path.join(dl, f)); if (j?.schema_name !== 'demo-edits') continue;
    const r = installEdits(path.join(dl, f), j, true);
    if (!r.known) console.log('- Downloads/' + f + ': Studio edits — ' + r.msg);
  }
}
// Studio exports saved into a demo's own edits/ folder (<slug>.edits.r<N>.json): install if newer, then keep in edits/history
function editsCopies() {
  for (const d of demos()) {
    const ed = path.join(d.dir, 'edits'); if (!fs.existsSync(ed)) continue;
    for (const f of fs.readdirSync(ed).filter(f => /\.edits\.r\d+(\s*\(\d+\))?\.json$/.test(f))) {
      const p = path.join(ed, f), j = readJSON(p), cur = readJSON(editsFileOf(d.dir));
      if (j?.schema_name !== 'demo-edits') continue;
      let r = { msg: 'copy of an older or the current revision' };
      if ((j.revision || 0) > (cur?.revision || 0)) { r = installEdits(p, j, true, d); if (/rejected/.test(r.msg)) { console.log('- ' + rel(p) + ': Studio edits — ' + r.msg); continue; } }
      const h = path.join(ed, 'history', path.basename(d.dir) + '.edits.r' + (j.revision || 0) + '.json');
      fs.mkdirSync(path.dirname(h), { recursive: true });
      const where = fs.existsSync(h) ? archive(p, 'duplicates') : (fs.renameSync(p, h), rel(h));
      console.log('- ' + rel(p) + ': Studio edits — ' + r.msg + '; file kept as ' + where);
    }
  }
}
// waiting items: inbox/demos/*, inbox/guides/* (kind = subfolder) and anything left directly in inbox/ (kind null)
function inboxItems() {
  const ls = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => !f.startsWith('.') && f !== 'README.md') : [];
  return [...PATHS.KINDS.flatMap(k => ls(PATHS.inbox(k)).map(f => ({ f, p: PATHS.inbox(k, f), kind: k }))),
    ...ls(F('inbox')).filter(f => !PATHS.KINDS.includes(f)).map(f => ({ f, p: F('inbox/' + f), kind: null }))];
}
// an inbox name (inbox/demos/<f>, inbox/guides/<f>) or a path
function inboxFile(f) {
  if (fs.existsSync(f)) return path.resolve(f);
  const hits = PATHS.KINDS.map(k => PATHS.inbox(k, f)).filter(p => fs.existsSync(p));
  if (hits.length > 1) die(f + ' is in both inbox/demos/ and inbox/guides/: give the path');
  return hits[0] || die('not found: ' + f + ' (looked in inbox/demos/ and inbox/guides/)');
}
function inbox() {
  for (const k of PATHS.KINDS) fs.mkdirSync(PATHS.inbox(k), { recursive: true });
  downloads();
  editsCopies();
  const items = inboxItems();
  if (!items.length) { console.log('Inbox is empty.'); return; }
  for (const { f, p, kind } of items) {
    const c = classify(p), name = rel(p);
    if (!kind) { console.log('- ' + name + ': directly in inbox/, not processed → move it to inbox/demos/ (demo recording, Studio edits, look) or inbox/guides/ (guide recording)'); continue; }
    if (c.type === 'recording') console.log('- ' + name + ': ' + (kind === 'guides' ? 'guide' : 'demo') + ' recording' + (c.docs ? ' with ' + c.docs + ' supporting document(s) in context/' : '') + ' → import with: factory.js import "' + f + '" --id ' + kebab(f) + (taken(kebab(f), p) ? ' (that id exists: choose another)' : ''));
    else if (c.type === 'context') console.log('- ' + name + ': supporting documents (no recording) → add to an existing recording with: factory.js context <recording-id> "' + f + '"');
    else if (kind === 'guides' && /edits|look/.test(c.type)) console.log('- ' + name + ': ' + (c.type === 'edits' ? 'Studio edits' : 'look file') + ' for a demo → move it to inbox/demos/');
    else if (c.type === 'edits') console.log('- ' + name + ': Studio edits — ' + installEdits(p, c.json).msg);
    else if (c.type === 'look') console.log('- ' + name + ': look (theme ' + (c.json.theme || 'default') + ', accent ' + (c.json.accent || 'default') + ') → apply with: factory.js look "' + f + '" <demo>');
    else console.log('- ' + name + ': not a recording, Studio edits or look file — left in the inbox');
  }
}

// ---- original recordings are stored losslessly compressed: x.har → x.har.gz ----
// The .har is removed only after the written archive decompresses to the identical bytes. The importer reads .har.gz
// transparently (same names and fingerprints). ZIP recordings are already compressed and stay as they are.
const zlib = require('zlib');
function compressHar(file) {
  const raw = fs.readFileSync(file), st = fs.statSync(file), gz = file + '.gz';
  if (fs.existsSync(gz)) {   // an earlier run stopped after writing the archive: keep it only if it is identical
    if (!zlib.gunzipSync(fs.readFileSync(gz)).equals(raw)) throw new Error(rel(gz) + ' exists and differs from ' + rel(file) + '; both kept');
  } else {
    const tmp = path.join(path.dirname(file), '.' + path.basename(gz) + '.partial');
    fs.writeFileSync(tmp, zlib.gzipSync(raw, { level: 9 }), { mode: st.mode & 0o777 });
    if (!zlib.gunzipSync(fs.readFileSync(tmp)).equals(raw)) { fs.unlinkSync(tmp); throw new Error('compression check failed for ' + rel(file) + '; kept uncompressed'); }
    fs.renameSync(tmp, gz); fs.utimesSync(gz, st.atime, st.mtime);
  }
  fs.unlinkSync(file);
  return { before: raw.length, after: fs.statSync(gz).size };
}
// uncompressed HARs in recordings/<kind>/<id>/original/ (the file, or the HARs of a recording folder; context/ is untouched)
const plainOriginals = dir => { const o = path.join(dir, 'original'), out = [];
  const scan = (d, depth) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory() && depth < 1 && e.name !== 'context') scan(path.join(d, e.name), depth + 1);
    else if (e.isFile() && /\.har$/i.test(e.name)) out.push(path.join(d, e.name)); } };
  scan(o, 0); return out; };
function compressOriginals(dir) {
  let before = 0, after = 0, n = 0;
  for (const f of plainOriginals(dir)) { try { const r = compressHar(f); before += r.before; after += r.after; n++; } catch (e) { console.log('Warning: ' + e.message); } }
  return { n, before, after };
}
const mb = b => (b / 1048576).toFixed(1) + ' MB';

// ---- import a recording ----
function importRecording() {
  const f = pos[0] || die('import <file> [--id <id>] [--demo | --guide]');
  const src = inboxFile(f);
  if (classify(src).type !== 'recording') die(f + ' is not a HAR or ZIP recording, or a folder of HARs');
  // the kind: the inbox subfolder, else the explicit flag (demo and guide recordings differ in purpose and content)
  const where = PATHS.kindOf(src), from = where && where.stage === 'inbox' ? where.kind : null;
  if (opt.demo && opt.guide) die('give --demo or --guide, not both');
  const flag = opt.guide ? 'guides' : opt.demo ? 'demos' : null;
  if (from && flag && from !== flag) die(rel(src) + ' is in inbox/' + from + '/ but --' + flag.slice(0, -1) + ' was given: move it or drop the flag');
  const kind = from || flag || die(rel(src) + ' is outside the inbox: is it a demo or a guide recording? Add --demo or --guide (ask the user if unclear)');
  const id = kebab(opt.id || path.basename(src));
  const out = PATHS.recordings(kind, id);
  if (taken(id, src)) die(rel(taken(id, src)) + ' exists: choose another --id (ids are unique across demos and guides)');
  node('import-har.js', ['--input', src, '--output', PATHS.recordings(kind), '--id', id]);
  const flow = readJSON(path.join(out, '_internal', 'flow.json')), man = readJSON(path.join(out, '_internal', 'captures-manifest.json'));
  if (!flow?.steps?.length || !man?.captures?.length) die('import did not produce a flow with captures: the original stays in the inbox; see ' + rel(out));
  if (kind === 'demos') { node('build-demo.js', ['--input', out], true); node('build-studio.js', ['--input', out], true); }
  else console.log('Guide recording: playback (demo.html, studio.html) not built; build it on demand with factory.js rebuild ' + id + '.');
  fs.mkdirSync(path.join(out, 'original'), { recursive: true });
  // a re-import from another recording's original/ copies it (that recording keeps its original)
  const dest = path.join(out, 'original', path.basename(src));
  if (PATHS.kindOf(src)?.stage === 'recordings') fs.cpSync(src, dest, { recursive: true, preserveTimestamps: true }); else fs.renameSync(src, dest);
  const z = compressOriginals(out);
  const rep = readJSON(path.join(out, '_internal', 'import-report.json'));
  console.log('Imported ' + rel(out) + ': ' + flow.steps.length + ' steps, ' + man.captures.length + ' captures' + (rep?.summary ? ' · ' + JSON.stringify(rep.summary).slice(0, 160) : '') + '; original stored in ' + rel(path.join(out, 'original')) + (z.n ? ' (compressed ' + mb(z.before) + ' → ' + mb(z.after) + ', verified)' : ''));
  console.log(kind === 'demos' ? 'Next: factory.js reference ' + id : 'Guide recording: find its tasks with factory.js guide discover ' + id + ' (then guide new --task "<words>").');
}

// ---- reference demo from a recording ----
function reference() {
  const id = pos[0] || die('reference <recording-id> [--blind | --generate]');
  const r = recording(id);
  if (!r) die('no recording ' + id + ' (recordings/demos/: ' + recordingIds('demos') + ')');
  if (r.kind !== 'demos') die(rel(r.dir) + ' is a guide recording: Reference Demos are made from demo recordings (recordings/demos/: ' + recordingIds('demos') + ')');
  const rec = r.dir;
  // an existing Reference demo of this recording keeps its folder (customer demos point to it)
  const existing = demos().find(d => d.kind === 'Reference demo' && readJSON(path.join(d.dir, '_internal', 'flow.json'))?.generated?.from_reference === id);
  const out = existing ? existing.dir : PATHS.references('demos', id), intel = path.join(out, '_internal', 'intelligence');
  if (!opt.generate) {
    node('intel/extract.js', ['--input', rec, '--output', intel, ...(opt.blind ? ['--blind'] : [])]);
    if (!opt.blind) node('intel/context.js', ['--recording', rec, '--intel', intel]);   // optional supporting documents (none: no output change)
    const ctx = !opt.blind && fs.existsSync(path.join(intel, 'context', 'context.md'));
    console.log('Next (AI): follow factory/intel/AUTHORING.md with ' + rel(path.join(intel, 'evidence.md')) + (ctx ? ' and the supporting context ' + rel(path.join(intel, 'context', 'context.md')) : '') + ' → write story.json and knowledge.json' + (ctx ? ' (and context-notes.md)' : '') + ' in ' + rel(intel) + '; then: factory.js reference ' + id + ' --generate');
    return;
  }
  const ef = editsFileOf(out);
  if (fs.existsSync(ef) && !opt.force) die(rel(out) + ' has Studio edits (revision ' + (readJSON(ef)?.revision || 0) + '). Regenerating replaces its story and those edits would no longer apply; use --force only if that is intended (the edits file is kept)');
  if (fs.existsSync(path.join(out, '_internal', 'flow.json')) && !opt['accept-dependents']) try { require('./library.js').guard(PATHS.store(out), 'regenerating the reference'); } catch (e) { die(e.message); }
  node('intel/generate.js', ['--input', rec, '--intel', intel, '--output', out]);
  require('./library.js').note(PATHS.store(out));
  if (fs.existsSync(path.join(intel, 'context', 'context.md')) && !fs.existsSync(path.join(intel, 'context-notes.md'))) console.log('Note: supporting context was available but ' + rel(path.join(intel, 'context-notes.md')) + ' is missing (AUTHORING.md, "Supporting context").');
}

// ---- optional supporting documents for a recording (and the reference generated from it) ----
function context() {
  const id = pos[0] || die('context <recording-id> [<folder with documents>]');
  const r = recording(id) || die('no recording ' + id + ' (demos: ' + recordingIds('demos') + '; guides: ' + recordingIds('guides') + ')');
  const rec = r.dir;
  if (pos[1]) {
    const src = inboxFile(pos[1]);
    const from = docsIn(path.join(src, 'context')).length ? path.join(src, 'context') : src;
    const files = fs.statSync(src).isFile() ? [src] : docsIn(from).map(f => path.join(from, f));
    if (!files.length) die('no documents in ' + pos[1]);
    const dest = path.join(rec, 'context'); fs.mkdirSync(dest, { recursive: true });
    for (const f of files) { let t = path.join(dest, path.basename(f)), n = 1; while (fs.existsSync(t)) t = path.join(dest, path.basename(f).replace(/(\.[^.]+)?$/, '-' + ++n + '$1')); fs.renameSync(f, t); console.log('- ' + path.basename(f) + ' → ' + rel(t)); }
    if (PATHS.kindOf(src)?.stage === 'inbox' && fs.statSync(src).isDirectory()) { try { if (!fs.readdirSync(src).filter(f => !f.startsWith('.')).some(f => docsIn(path.join(src, f)).length || fs.statSync(path.join(src, f)).isFile())) archive(src, 'inbox-processed'); } catch {} }
  }
  if (r.kind === 'guides') { console.log('Kept with the guide recording ' + rel(rec) + '.'); return; }
  const existing = demos().find(d => d.kind === 'Reference demo' && readJSON(path.join(d.dir, '_internal', 'flow.json'))?.generated?.from_reference === id);
  const out = existing ? existing.dir : PATHS.references('demos', id), intel = path.join(out, '_internal', 'intelligence');
  node('intel/context.js', ['--recording', rec, '--intel', intel]);
  console.log(existing ? 'Next: enrich ' + rel(out) + ' with it: regenerate (factory.js reference ' + id + ', AI authoring with the context, --generate; asks before replacing Studio edits) or refine chosen steps (factory.js refine ' + path.basename(out) + ' …, REFINING.md)' : 'Next: factory.js reference ' + id);
}

// ---- look file → a demo's edits (new revision) ----
function look() {
  const f = pos[0] || die('look <appearance-file> <demo>');
  const src = inboxFile(f);
  const c = classify(src);
  if (c.type !== 'look') die(f + ' is not a look (demo-appearance) file');
  const d = resolve(pos[1]);
  const E = require('./studio/edits.js'), B = require('./build-demo.js');
  const { flow } = B.loadInputs(d.dir);
  const ef = editsFileOf(d.dir), cur = fs.existsSync(ef) ? readJSON(ef) : null;
  const a = E.readAppearance(c.json, Object.keys(B.loadThemes()));
  if (!a.ok) die(a.error);
  const next = cur ? E.clone(cur) : E.empty(flow);
  keepHistory(d.dir);
  next.appearance = { ...(next.appearance || {}), ...Object.fromEntries(Object.entries(a.appearance).filter(([, v]) => v)) };
  next.revision = (cur?.revision || 0) + 1; next.saved_at = new Date().toISOString();
  fs.mkdirSync(path.dirname(ef), { recursive: true });
  fs.writeFileSync(ef, JSON.stringify(next, null, 2) + '\n');
  rebuild(d, true);
  console.log('Look applied to ' + d.name + ' (edits revision ' + next.revision + '); demo rebuilt' + (PATHS.kindOf(src)?.stage === 'inbox' ? '; look file moved to ' + archive(src, 'inbox-processed') : ''));
}

// ---- rebuild from saved edits ----
function rebuild(d, quiet) {
  const a = node('build-demo.js', ['--input', d.dir], true).toString();
  node('build-studio.js', ['--input', d.dir], true);
  if (!quiet) console.log('Rebuilt ' + d.name + ': ' + (a.match(/Edits applied: [^\n]*/)?.[0] || 'original (no saved edits)') + ' → ' + rel(path.join(d.dir, 'demo.html')) + ' + studio.html');
}

// ---- tidy: development and review leftovers → archive/<date>/ (never deleted) ----
function tidy() {
  const found = [];
  const walk = (dir, depth) => { if (depth > 6 || !fs.existsSync(dir)) return; for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (['.scratch', '_shots', 'node_modules'].includes(e.name)) found.push([p, 'scratch folder']); else if (!['_internal', 'archive', '.git'].includes(e.name) || depth > 0) walk(p, depth + 1); }
    else if (/^refinement\.unapplied-\d+\.json$/.test(e.name)) found.push([p, 'unapplied refinement']);
  } };
  for (const top of PATHS.STAGES) walk(F(top), 1);
  if (fs.existsSync(F('review'))) for (const e of fs.readdirSync(F('review'))) if (!e.startsWith('.')) found.push([F('review/' + e), 'review artifact']);
  // edits exported into a demo's edits/ folder (the Studio's own advice) are handled first, like the inbox does
  if (opt.apply) editsCopies(); else for (const d of demos()) { const ed = path.join(d.dir, 'edits'); if (fs.existsSync(ed)) for (const f of fs.readdirSync(ed)) if (/\.edits\.r\d+(\s*\(\d+\))?\.json$/.test(f)) found.push([path.join(ed, f), 'exported edits copy → installed if newer, then kept in edits/history']); }
  // F1: set-aside folders in archive/<date>/ packed losslessly (factory/capture/archive.js; verified before the folder is removed)
  { const AR = require('./capture/archive.js'), A = F('archive'), items = [];
    if (fs.existsSync(A)) for (const d of fs.readdirSync(A)) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) for (const e of fs.readdirSync(path.join(A, d), { withFileTypes: true })) if (e.isDirectory() && !e.name.endsWith('.packed')) items.push(path.join(A, d, e.name));
    if (items.length && !opt.compact) console.log('archive/: ' + items.length + ' set-aside folder(s) not packed (--compact packs them losslessly, verified: ' + items.map(i => path.relative(F('archive'), i)).join(', ') + ')');
    if (opt.compact) for (const i of items) { const r = AR.compact(i); console.log('Packed ' + path.relative(F(''), i) + ': ' + (r.before / 1048576).toFixed(1) + ' MB → ' + (r.after / 1048576).toFixed(1) + ' MB (' + r.files + ' files, ' + r.screens + ' screens; verified; restore: factory.js tidy --expand ' + path.relative(F(''), r.dest) + ')'); }
    if (opt.expand) { const r = AR.expand(path.resolve(F(''), opt.expand)); console.log('Restored ' + r.files + ' files into ' + path.relative(F(''), r.to)); } }
  // derived data (.cache/, shared cache manager factory/cache.js): reported; --clear-cache removes it safely
  { const CA = require('./cache.js'), R = CA.report(), tot = R.reduce((a, x) => a + x.bytes, 0);
    if (opt['clear-cache']) { CA.clear(); console.log('Cleared .cache/ (' + (tot / 1048576).toFixed(1) + ' MB of derived data; rebuilt when needed).'); }
    else console.log('.cache/: ' + (tot / 1048576).toFixed(1) + ' MB (' + R.filter(x => x.files).map(x => x.type + ' ' + (x.bytes / 1048576).toFixed(0) + ' MB').join(', ') + '; factory.js cache for budgets; --clear-cache removes it safely).'); }
  // original HAR recordings not yet stored compressed (recorded before 2026-12-07): compressed losslessly with --apply
  // archived recordings (set-aside HARs in archive/) are originals too: same lossless, verified compression
  const archived = []; const scanA = d => { if (fs.existsSync(d)) for (const e of fs.readdirSync(d, { withFileTypes: true })) { const q = path.join(d, e.name); if (e.isDirectory()) scanA(q); else if (e.isFile() && /\.har$/i.test(e.name)) archived.push(q); } };
  scanA(F('archive'));
  const plain = [...PATHS.KINDS.flatMap(k => subdirs(PATHS.recordings(k)).flatMap(r => plainOriginals(PATHS.recordings(k, r)))), ...archived];
  if (plain.length && !opt.apply) for (const p of plain) console.log('- ' + rel(p) + ' (original recording, ' + mb(fs.statSync(p).size) + ') → compressed to .har.gz (lossless, verified)');
  if (plain.length && opt.apply) { let b = 0, a = 0; for (const p of plain) { try { const r = compressHar(p); b += r.before; a += r.after; console.log('- ' + rel(p) + '.gz: ' + mb(r.before) + ' → ' + mb(r.after) + ' (verified)'); } catch (e) { console.log('Warning: ' + e.message); } } console.log('Original recordings: ' + mb(b) + ' → ' + mb(a)); }
  if (opt.originals) found.length = 0;   // only the original recordings
  if (!found.length) { if (!plain.length) console.log('Nothing to tidy.'); else if (!opt.apply) console.log('\nDry run. Nothing changed; run with --apply.'); return; }
  for (const [p, why] of found) {
    if (!opt.apply) { console.log('- ' + rel(p) + ' (' + why + ')' + (/edits copy/.test(why) ? '' : ' → archive/' + today() + '/')); continue; }
    console.log('- ' + rel(p) + ' → ' + archive(p, path.relative(ROOT, path.dirname(p)).replace(/[\\/]/g, '-') || 'root'));
  }
  if (!opt.apply) console.log('\nDry run. Nothing moved; run with --apply to archive (nothing is deleted).');
}

// ---- pass-through to the existing AI-assisted tools (same options), with demo names resolved ----
function refine() {
  const d = resolve(pos[0]);
  const scope = rest.slice(1).filter(a => a !== '--apply');
  if (opt.apply) { node('intel/refine.js', ['apply', '--input', d.dir]); if (PATHS.kindOf(d.dir)?.stage === 'references') require('./library.js').note(PATHS.store(d.dir)); }
  else node('intel/refine.js', ['brief', '--input', d.dir, ...scope]);
}
function customer() {
  const sub = pos[0];
  if (sub === 'library') return node('customer/customize.js', ['library', ...(process.argv.includes('--brief') ? ['--brief'] : []), ...(opt.only ? ['--only', opt.only] : [])]);
  if (!['pack', 'build'].includes(sub) || !pos[1]) die('customer library | customer pack <outputs/demos/customer/demo> | customer build <outputs/demos/customer/demo> [--check]');
  node('customer/customize.js', [sub, '--output', path.resolve(ROOT, pos[1]), ...(sub === 'build' && process.argv.includes('--check') ? ['--check'] : [])]);
}

// ---- knowledge: the optional Informatica Knowledge Engine (an independent project; consumed, never built here) ----
// Packages arrive in knowledge-updates/. A runtime bundle installs into tools/informatica-kb/ (uv sync --frozen, which
// needs internet only the first time); an index update goes through the engine's own verified, atomic `rag apply-update`.
// The Factory never copies the index itself. Successfully processed packages move to archive/<date>/knowledge-updates/.
const KB = F('tools/informatica-kb');
function rag(args, quiet) {
  return execFileSync('uv', ['run', '--quiet', '--frozen', '--directory', KB, 'rag', ...args], { cwd: ROOT, encoding: 'utf8', stdio: quiet ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'inherit', 'inherit'] });
}
function kbState() {
  const m = readJSON(path.join(KB, 'manifest.json'));
  return m ? 'generation ' + m.index?.generation + ' · ' + m.index?.documents + ' documents · index of ' + String(m.index?.updated_at || '').slice(0, 10) + ' · engine ' + m.engine?.version : null;
}
function knowledge() {
  const IN = F('knowledge-updates');
  fs.mkdirSync(IN, { recursive: true });
  try { execFileSync('uv', ['--version'], { stdio: 'ignore' }); } catch { die('uv is required for the Knowledge Engine (https://docs.astral.sh/uv/)'); }
  const pkgs = fs.readdirSync(IN).filter(f => !f.startsWith('.') && f !== 'README.md').sort();
  for (const name of pkgs) {
    const src = path.join(IN, name);
    let dir = src, tmp = null;
    if (/\.tar\.gz$|\.tgz$/.test(name)) {
      tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'kb-'));
      execFileSync(OS.tar(), ['-xzf', src, '-C', tmp]);
      const top = fs.readdirSync(tmp).filter(f => !f.startsWith('.'));
      dir = top.length === 1 && fs.statSync(path.join(tmp, top[0])).isDirectory() ? path.join(tmp, top[0]) : tmp;
    } else if (!fs.statSync(src).isDirectory()) { console.log('- ' + name + ': not a knowledge package (.tar.gz or folder), left in place'); continue; }
    const m = readJSON(path.join(dir, 'manifest.json'));
    if (!m || !/^docrag-bundle\//.test(m.format || '')) { console.log('- ' + name + ': no knowledge-package manifest, left in place'); continue; }
    try {
      if (m.kind === 'runtime-bundle') {
        const prev = fs.existsSync(KB) ? readJSON(path.join(KB, 'manifest.json')) : null;
        if (prev && (prev.index?.generation || 0) > (m.index?.generation || 0)) throw new Error('the installed index (generation ' + prev.index.generation + ') is newer than this bundle\'s (' + m.index?.generation + '); apply the matching index update after installing, or ask before downgrading');
        console.log('Installing the runtime bundle (engine ' + m.engine?.version + ', index generation ' + m.index?.generation + ') into ' + rel(KB) + ' …');
        const stage = KB + '.new';
        fs.rmSync(stage, { recursive: true, force: true });
        fs.mkdirSync(path.dirname(KB), { recursive: true });
        fs.cpSync(dir, stage, { recursive: true });
        if (fs.existsSync(KB)) {   // previous runtime kept in the archive (its .venv is a derived environment, recreated by uv)
          fs.rmSync(path.join(KB, '.venv'), { recursive: true, force: true });
          console.log('  previous runtime → ' + archive(KB, 'knowledge-updates/previous-runtime'));
        }
        fs.renameSync(stage, KB);
        console.log('  installing the isolated Python environment (uv sync --frozen; internet only the first time) …');
        execFileSync('uv', ['sync', '--quiet', '--frozen', '--directory', KB], { stdio: 'inherit' });
      } else if (m.kind === 'index-update') {
        if (!fs.existsSync(KB)) throw new Error('install a runtime bundle first (an index update needs the engine)');
        console.log('Applying index update (generation ' + m.index?.generation + ') …');
        rag(['apply-update', dir]);
      } else throw new Error('unknown package kind "' + m.kind + '"');
      rag(['verify']);
      console.log('  verified; package → ' + archive(src, 'knowledge-updates'));
    } catch (e) {
      // Windows locks files that are in use: the MCP server (a running Claude Code session) holds the engine's files
      const locked = OS.IS_WIN && /EPERM|EBUSY|EACCES/.test(String(e.code || e.message)) ? ' (Windows: files in use; quit Claude Code so the informatica-docs MCP server stops, then run again)' : '';
      console.log('- ' + name + ': NOT installed: ' + (e.stderr || e.message).toString().trim().split('\n').slice(-3).join(' ') + locked + '. The package stays in knowledge-updates/; the installed knowledge is unchanged.');
      process.exitCode = 1;
    } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  if (!fs.existsSync(KB)) { console.log('Knowledge Engine: not installed (optional). Put a runtime bundle into knowledge-updates/ and run again.'); return; }
  let ok = true; try { rag(['verify'], true); } catch { ok = false; }
  console.log('Knowledge Engine: ' + kbState() + ' · ' + (ok ? 'verified' : 'VERIFY FAILED (run: uv run --frozen --directory tools/informatica-kb rag verify)'));
  if (!pkgs.length) console.log('No new packages in knowledge-updates/.');
}

// a check target: a folder with demo.html or guide.html, a Guide Reference id, or a demo name
function checkTarget(name) {
  const p = path.resolve(ROOT, name || '');
  if (name && ['demo.html', 'guide.html'].some(f => fs.existsSync(path.join(p, f)))) return p;
  if (name && fs.existsSync(PATHS.references('guides', name, 'guide.html'))) return PATHS.references('guides', name);
  return resolve(name).dir;
}
function check() {
  if (!pos.length) die('usage: factory.js check <name|path> … [--size WxH] [--focus] [--jobs N]');
  const dirs = pos.map(checkTarget);
  try { node('check.js', [...dirs, ...(opt.size ? ['--size', opt.size] : []), ...(opt.jobs ? ['--jobs', opt.jobs] : []), ...(process.argv.includes('--focus') ? ['--focus'] : []), ...(opt.force ? ['--force'] : [])]); }
  catch { process.exitCode = 1; }
}
// the evidence.md of a Guide Reference (id), a Demo Reference or demo (name), or a path (file or folder)
function evidence() {
  const t = pos[0] || die('usage: factory.js evidence <guide id|reference|path> [--visits a-b] [--find "words"]');
  const tries = [path.resolve(ROOT, t), path.join(path.resolve(ROOT, t), '_internal', 'evidence', 'evidence.md'), path.join(path.resolve(ROOT, t), '_internal', 'intelligence', 'evidence.md'), PATHS.references('guides', t, '_internal', 'evidence', 'evidence.md')];
  let f = tries.find(p => fs.existsSync(p) && fs.statSync(p).isFile());
  if (!f) { const d = resolve(t).dir; f = [path.join(d, '_internal', 'intelligence', 'evidence.md'), path.join(d, '_internal', 'evidence', 'evidence.md')].find(p => fs.existsSync(p)) || die('no evidence.md for ' + t); }
  try { node('intel/excerpt.js', [f, ...(opt.visits ? ['--visits', opt.visits] : []), ...(opt.find ? ['--find', opt.find] : [])]); } catch { process.exitCode = 1; }
}
function metrics() {
  if (pos[0] === 'note') { try { const r = M.note(opt); console.log('Recorded: ' + r.agent + ' · ' + r.tokens + ' tokens · ' + r.seconds + ' s'); } catch (e) { die(e.message); } return; }
  console.log(M.summary({ since: opt.since, last: opt.last ? +opt.last : 0 }));
}

// ---- Capture Assistant (optional, factory/capture-assistant/): authorized Navattic flow → validated HAR in inbox/ ----
// The capture is staged in a private temporary folder, checked (completeness, sanitization, a trial import there)
// and only then placed in inbox/ under a new name. A failed capture leaves inbox/ and recordings/ untouched.
async function capture() {
  const CA = require('./capture-assistant/navattic.js');
  const needChrome = () => chrome() || die('no local Chromium: run "npx playwright install chromium" once, or set CHROME');
  if (pos[0] === 'login') {
    const ch = needChrome();
    console.log('A normal browser window opens (not automated). Log in to Navattic yourself, e.g. "Continue with Google", open your demo once, then QUIT the browser: ' + OS.QUIT_BROWSER + '.');
    await CA.login(ch);
    console.log('Browser closed. The session is kept in ' + CA.PROFILE + ' (private to your user; ' + OS.SESSION_PROTECTION + ').');
    return;
  }
  const url = pos[0] || die('capture login | capture "<Navattic editor URL>" --id <name> --demo [--reference] | --guide');
  if (!CA.URL_RE.test(url)) die('give the Navattic editor URL of the flow: https://app.navattic.com/<workspace>/product-demos/<id>?flow_id=<flow>');
  const id = kebab(opt.id || die('--id <name> is required (short kebab-case name of the journey)'));
  // the purpose decides the kind (no silent default): teaching a task = guide recording; showcasing a capability = demo recording
  if (opt.reference) opt.demo = true;   // --reference prepares a Reference Demo: it implies --demo
  if (opt.guide && opt.demo) die(opt.reference ? '--reference prepares a Reference Demo; it applies to demo recordings only (not --guide)' : 'give --demo or --guide, not both');
  if (!opt.guide && !opt.demo) die('say what the capture is for: --demo (showcase a capability: a Reference Demo journey) or --guide (teach a task: a guide recording). The purpose decides it; nothing is assumed and nothing was captured.');
  const ch = needChrome();
  const kind = opt.guide ? 'guides' : 'demos', target = PATHS.inbox(kind, id + '.har');
  if (taken(id)) die(rel(taken(id)) + ' already exists: choose another --id (nothing is overwritten; ids are unique across demos and guides)');
  const stage = fs.mkdtempSync(path.join(require('os').tmpdir(), 'df-capture-'));   // mode 700
  let report;
  try {
    const playwright = require('./capture/render.js').loadPlaywright();
    const res = await CA.capture({ url, id, outDir: stage, playwright, chrome: ch, headless: opt.headless });
    report = res.report;
    const problems = CA.audit(res.har);
    if (problems.length) throw new Error('sanitization check failed: ' + problems.slice(0, 3).join('; '));
    // trial import into the staging folder, with the Factory importer (as a separate process)
    let out = '';
    try { out = execFileSync(process.execPath, [F('factory/import-har.js'), '--input', res.har, '--output', path.join(stage, 'trial'), '--id', id], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { throw new Error('the importer rejected the capture: ' + (String(e.stderr || e.message).split('\n').find(l => /ERROR|Error/.test(l)) || 'no details')); }
    const num = re => +((out.match(re) || [])[1] || 0);
    const steps = num(/Flow steps:\s+(\d+)/), caps = num(/Captures:\s+(\d+)/), unresolved = num(/Unresolved:\s+(\d+)/);
    if (!steps || !caps) throw new Error('the trial import found ' + steps + ' flow steps and ' + caps + ' screens');
    report.trial_import = { flow_steps: steps, screens: caps, unresolved_assets: unresolved };
    // place it: copy beside the target under a hidden name, then rename (no half-written file in inbox/)
    fs.mkdirSync(PATHS.inbox(kind), { recursive: true });
    const part = PATHS.inbox(kind, '.' + id + '.har.partial');
    fs.copyFileSync(res.har, part); fs.renameSync(part, target);
  } catch (e) {
    console.error('Capture failed: ' + e.message + '. Nothing was placed in the inbox.');
    process.exitCode = 1;
    return;
  } finally { fs.rmSync(stage, { recursive: true, force: true }); }
  const r = report, miss = r.assets_missing.length;
  console.log('Captured "' + (r.flow || id) + '": ' + r.steps + ' steps, ' + r.screens + ' screens, ' + (r.assets_referenced - miss) + '/' + r.assets_referenced + ' assets' + (miss ? ' (' + miss + ' not available on Navattic: ' + r.assets_missing.slice(0, 2).map(a => { let n = a.url.split('/').pop(); try { const d = Buffer.from(n, 'base64url').toString('utf8'); if (/^https?:\/\//.test(d)) n = d.replace(/^https?:\/\//, ''); } catch {} return n + (a.status ? ' ' + a.status : ''); }).join(', ') + ')' : '') + ' in ' + r.seconds + ' s');
  console.log('Validated: trial import ' + r.trial_import.flow_steps + ' flow steps, ' + r.trial_import.screens + ' screens, ' + r.trial_import.unresolved_assets + ' unresolved assets; sanitization check passed.');
  console.log('Placed: ' + rel(target) + ' (' + (fs.statSync(target).size / 1048576).toFixed(0) + ' MB)');
  if (!opt.reference) { console.log('Next: factory.js import "' + id + '.har" --id ' + id + ', or "process the inbox"'); return; }
  node('factory.js', ['import', id + '.har', '--id', id]);
  node('factory.js', ['reference', id]);
}

// ---- interactive guides: task discovery and catalog (G3), authoring brief (G2) and build of one Guide Reference ----
// guide discover <recording> [--steps a-b | --apply | --private-check [--fix]]   task outline, detail, validation
// guide tasks ["<words>"] [--from <recording>]                                   tasks and shared subtasks, ranked by words
// guide new --task "<words or id>" [--id <guide>] [--from <recording>]           a Guide Reference from a catalog task
function guideNew() {
  const TK = require('./intel/tasks.js');
  if (!opt.task) die('usage: factory.js guide new --task "<what the guide teaches, or a task id>" [--id <guide-id>] [--from <recording>]   (list them: factory.js guide tasks)');
  if (!TK.entries(opt.from).length) die('no task catalog' + (opt.from ? ' for ' + opt.from : '') + ' yet: factory.js guide discover <recording> (guide recordings: ' + (TK.guideRecordings().join(', ') || 'none') + ')');
  const r = TK.find(opt.task, opt.from);
  if (!r.length) die('no task matches "' + opt.task + '". Available:\n' + TK.entries(opt.from).map(e => '  - ' + TK.label(e)).join('\n'));
  if (r.length > 1 && !(r[0].score > r[1].score + 0.4)) die('"' + opt.task + '" matches several tasks; nothing was created. Say which one (a more specific description, or its id with --from):\n' + r.slice(0, 6).map(e => '  - ' + TK.label(e) + '  [id ' + e.id + ']').join('\n'));
  const e = r[0];
  if (e.stale) die('the catalog of ' + e.recording + ' is stale: ' + e.why);
  const AU = require('./intel/auto.js'), tk = TK.loadCatalog(e.recording).catalog.tasks.find(z => z.id === e.id);
  const blocked = tk && AU.gate(e.recording, tk); if (blocked) die(blocked);
  const dec = tk && AU.decisions(e.recording).find(x => x.task === e.id && x.decision === 'replace');
  const id = opt.id || kebab(e.title.replace(/\b(a|an|the|in|under|by|of)\b/gi, ' '));
  const dir = PATHS.references('guides', id);
  if (fs.existsSync(dir)) die(rel(dir) + ' exists: choose another --id (nothing is overwritten)');
  // F1: references use the recording's business world (SAMPLE-CONTENT.md): it is written before the first reference
  const WD = require('./intel/world.js'); if (!WD.load(e.recording)) die('no business world for ' + e.recording + ' yet: write ' + rel(WD.file(e.recording)) + ' first (factory/intel/SAMPLE-CONTENT.md; node factory/intel/world.js --recording ' + e.recording + ')');
  const cat = TK.catDirOf(e.recording), I = path.join(dir, '_internal'), copy = (f, to) => { if (fs.existsSync(path.join(cat, f))) fs.copyFileSync(path.join(cat, f), path.join(I, to || f)); return fs.existsSync(path.join(cat, f)); };
  fs.mkdirSync(I, { recursive: true });
  const hasPrivate = copy('private-map.json');
  fs.writeFileSync(path.join(I, 'content-map.json'), JSON.stringify({ schema_name: 'content-map', schema_version: '1', entities: [], elements: [], source_terms: [] }, null, 2) + '\n');
  fs.writeFileSync(path.join(I, 'source.json'), JSON.stringify({ schema_name: 'guide-source', schema_version: '2', recording: e.recording, steps: e.steps,
    maps: [...(hasPrivate ? [{ file: 'private-map.json', private: true, note: 'people and organization on the recorded screens (copied from the task catalog)' }] : []), { file: 'content-map.json', note: 'the guide\'s sample values' }],
    catalog: { recording: e.recording, revision: e.revision, task: e.id, steps: e.steps }, ...(dec ? { supersedes: dec.replaces } : {}), created: 'G3 from the task catalog (' + today() + ')' }, null, 2) + '\n');
  // F1: the reference holds its recorded source from the start (recording.json, screens/): it builds without the recording
  require('./intel/guide.js').loadSource(dir);
  console.log('Guide ' + id + ' created from ' + e.recording + ' · ' + TK.label(e) + '\n  ' + rel(dir) + '/_internal/ (source.json pinned to catalog revision ' + e.revision + ', ' + (hasPrivate ? 'private map, ' : 'no private map, ') + 'empty content-map.json for task values, its recorded source recording.json and screens/; the business world references/worlds/' + e.recording + '/ applies)\nNext: factory.js guide brief ' + id + ' → write the guide by factory/intel/GUIDING.md → factory.js guide build ' + id + ' [--check]');
}
function guide() {
  const sub = pos[0];
  if (sub === 'discover') {
    const TK = require('./intel/tasks.js'), rec = pos[1];
    if (!rec || !TK.guideRecordings().includes(rec)) die('usage: factory.js guide discover <guide recording> [--steps a-b | --apply | --private-check [--fix]]   (guide recordings: ' + (TK.guideRecordings().join(', ') || 'none') + ')');
    try { node('intel/tasks.js', ['--recording', rec, ...(opt.steps ? ['--steps', opt.steps] : []), ...['apply', 'private-check', 'fix'].filter(k => opt[k]).map(k => '--' + k)]); } catch { process.exit(1); }
    return;
  }
  if (sub === 'tasks') { try { node('intel/tasks.js', ['--list', pos.slice(1).join(' ') || '', ...(opt.from ? ['--recording', opt.from] : [])]); } catch { process.exit(1); } return; }
  if (sub === 'new') return guideNew();
  // GLC (factory/guides/outputs.js): guide outputs — list/search, show, history, rollback, refine
  if (sub === 'outputs' || sub === 'output') {
    const raw = process.argv.slice(process.argv.indexOf(sub) + 1);
    try { node('guides/outputs.js', sub === 'outputs' ? ['list', ...raw] : raw); } catch { process.exit(1); } return;
  }
  if (sub === 'compose') {   // guide composition C1–C2 (factory/guides/COMPOSITION.md): list | check <dir> | pack <dir> | build <dir> [--check]
    if (!['list', 'check', 'pack', 'context', 'build'].includes(pos[1]) || (pos[1] !== 'list' && !pos[2])) die('usage: factory.js guide compose list [--json] | check <guide folder> | pack <guide folder> | context <guide folder> | build <guide folder> [--check [--fast]]   (folders: outputs/guides/general/<guide> or outputs/guides/<customer>/<guide>)');
    try { if (pos[1] === 'build') node('guides/build-composed.js', [pos[2], ...(process.argv.includes('--check') ? ['--check'] : []), ...(process.argv.includes('--fast') ? ['--fast'] : [])]);
      else node('guides/compose.js', [pos[1], ...(pos[2] ? [pos[2]] : []), ...(opt.json ? ['--json'] : []), ...(opt.all ? ['--all'] : [])]); } catch { process.exit(1); } return;
  }
  if (sub === 'plan') { if (!pos[1]) die('usage: factory.js guide plan <guide recording> [--json | --confirm [--by user]]'); try { node('intel/auto.js', ['plan', pos[1], ...(opt.json ? ['--json'] : []), ...(opt.confirm ? ['--confirm'] : []), ...(opt.by ? ['--by', opt.by] : [])]); } catch { process.exit(1); } return; }
  if (sub === 'decide') { if (!pos[2]) die('usage: factory.js guide decide <recording> <task id> --skip | --keep-both | --replace <guide id> [--note "…"] [--by user]'); try { node('intel/auto.js', ['decide', pos[1], pos[2], ...(opt.skip ? ['--skip'] : opt['keep-both'] ? ['--keep-both'] : opt.replace ? ['--replace', opt.replace] : []), ...(opt.note ? ['--note', opt.note] : []), ...(opt.by ? ['--by', opt.by] : [])]); } catch { process.exit(1); } return; }
  if (sub === 'refine') {
    const gd = PATHS.references('guides', pos[1] || ''); if (!pos[1] || !fs.existsSync(path.join(gd, '_internal', 'source.json'))) die('usage: factory.js guide refine <guide id> --request "<what to change>" [--steps a..b] | --apply [--check] | --discard   (guides: ' + (guides().join(', ') || 'none') + ')');
    const mode = opt.apply ? 'apply' : opt.discard ? 'discard' : 'prepare';
    try { node('guide-refine.js', [mode, '--guide', gd, ...(mode === 'prepare' ? ['--request', opt.request || '', ...(opt.steps ? ['--steps', opt.steps] : [])] : []), ...(mode === 'apply' && process.argv.includes('--check') ? ['--check'] : [])]); } catch { process.exit(1); } return;
  }
  if (!['build', 'brief'].includes(sub) || !pos[1]) die('usage: factory.js guide discover <recording> | tasks ["<words>"] | new --task "<words>" [--id x] | brief|build <id> [--check] [--update-source]   (Guide References: ' + (guides().join(', ') || 'none') + ')');
  const dir = PATHS.references('guides', pos[1]);
  if (!fs.existsSync(path.join(dir, '_internal', 'source.json'))) die('no Guide Reference ' + pos[1] + ' in references/guides/ (' + (guides().join(', ') || 'none') + ')');
  const up = process.argv.includes('--update-source') ? ['--update-source'] : [];
  try { if (sub === 'brief') node('intel/guide.js', ['brief', '--guide', dir, ...up]); else node('build-guide.js', ['--guide', dir, ...(process.argv.includes('--check') ? ['--check'] : []), ...up]); } catch { process.exit(1); }
}

const library = () => { try { node('library.js', [...['brief', 'demos', 'guides', 'json'].filter(k => process.argv.includes('--' + k)).map(k => '--' + k), ...(['check', 'all', 'apply', 'superseded'].filter(k => process.argv.includes('--' + k)).map(k => '--' + k)), ...pos]); } catch { process.exit(1); } };
// ---- recording: archive, restore, verify a processed recording (factory/capture/archive.js; F1) ----
function recording() {
  const AR = require('./capture/archive.js'), sub = pos[0], id = pos[1], kind = process.argv.includes('--demo') ? 'demos' : 'guides', mb = b => (b / 1048576).toFixed(1) + ' MB';
  if (sub === 'list' || !sub) { for (const k of PATHS.KINDS) for (const r of subdirs(PATHS.recordings(k))) console.log('- ' + k + '/' + r + ': ' + AR.state(k, r)); return; }
  if (!['archive', 'restore', 'verify'].includes(sub) || !id) die('usage: factory.js recording list | archive|restore|verify <id> [--demo]');
  if (sub === 'verify') { const v = AR.verify(AR.archDir(kind, id)); console.log(v.ok ? 'Archive of ' + kind + '/' + id + ' verified: ' + v.files + ' files restore exactly.' : 'Archive problems:\n- ' + v.problems.join('\n- ')); if (!v.ok) process.exitCode = 1; return; }
  if (sub === 'restore') { const r = AR.restore(kind, id); console.log('Restored ' + kind + '/' + id + ': ' + r.files + ' file(s) written back and verified.'); return; }
  if (kind === 'guides') {   // every Guide Reference of the recording must hold its own recorded source first
    const deps = subdirs(PATHS.references('guides')).filter(g => { try { return JSON.parse(fs.readFileSync(PATHS.references('guides', g, '_internal', 'source.json'), 'utf8')).recording === id; } catch (e) { return false; } });
    const G = require('./intel/guide.js'); for (const g of deps) G.loadSource(PATHS.references('guides', g));
    if (deps.length) console.log('Guide References with their own recorded source: ' + deps.join(', '));
  }
  const r = AR.archive(kind, id);
  console.log('Archived ' + kind + '/' + id + ': ' + r.files + ' files (' + r.screens + ' screens) · ' + mb(r.before) + ' → archive ' + mb(r.after) + ' (verified by a full restoration) · ' + r.removed + ' active file(s) removed; metadata and catalog stay active. Restore: factory.js recording restore ' + id + (kind === 'demos' ? ' --demo' : ''));
}

// ---- cache: the shared cache manager (factory/cache.js) ----
function cache() {
  const CA = require('./cache.js'), mb = b => (b / 1048576).toFixed(1) + ' MB';
  if (process.argv.includes('--clear')) { const l = CA.clear(pos.filter(p => CA.TYPES.includes(p))); console.log('Cleared: ' + (l.join(', ') || 'nothing') + ' (derived data; the next run recomputes it).'); return; }
  if (process.argv.includes('--evict')) { const r = CA.enforce(); console.log('Evicted ' + r.removed + ' file(s), ' + mb(r.freed) + '.'); }
  const R = CA.report();
  console.log('Cache (.cache/, derived data; budgets in .cache-settings.json):');
  for (const x of R) console.log('- ' + x.type.padEnd(14) + mb(x.bytes).padStart(11) + ' · ' + String(x.files).padStart(6) + ' files' + (x.budget ? ' · budget ' + x.budget + ' MB' : x.budget === 0 ? ' · no limit' : ''));
  console.log('Total ' + mb(R.reduce((a, x) => a + x.bytes, 0)) + '. factory.js cache --evict | --clear [type…]');
}

const C = { recording, cache, library, guide, capture: () => capture().catch(e => die(e.message)), status, inbox, import: importRecording, reference, context, refine, customer, look, rebuild: () => { if (pos[0] === 'all') demos().filter(d => fs.existsSync(path.join(d.dir, 'demo.html')) || !d.dir.startsWith(PATHS.recordings('guides') + path.sep)).forEach(d => rebuild(d)); else rebuild(resolve(pos[0])); }, check, metrics, evidence, knowledge, tidy };
if (!C[cmd]) die('usage: factory.js status | library [--brief] [--demos|--guides] [\"<words>\"] | guide discover|tasks|plan|decide|new|refine|brief|build|compose|outputs|output | inbox | import <file> [--id x] [--demo|--guide] | reference <id> [--blind|--generate] | context <id> [<folder>] | refine <demo> [scope] [--apply] | customer library|pack|build [<folder>] [--check] | look <file> <demo> | rebuild <name|all> | check <name|path> … [--size WxH] [--focus] [--jobs N] | evidence <guide|reference> [--visits a-b] [--find words] | metrics [--since d] [--last n] | metrics note --agent x --tokens n --seconds s | knowledge | tidy [--apply] [--clear-cache] [--originals] | capture login | capture "<url>" --id x [--guide] [--reference]');
if (cmd !== 'cache') { try { require('./cache.js').begin(); } catch (e) { /* cache protection is best effort */ } }   // active operation: never evicted under it
C[cmd]();
// shared cache manager: keep every cache type within its budget after any command (least recently used first)
if (cmd !== 'cache') process.on('exit', () => { try { require('./cache.js').enforce(); } catch (e) { /* never fails a command */ } });
