'use strict';
/** Factory CLI: demos: import, reference, context, refine, customer, look, rebuild, and the Studio-edits install helpers. */
const MT = require('../platform/metrics.js');
const { fs, path, PATHS, ROOT, OS, rel, die, rest, pos, opt, node, readJSON, kebab, editsFileOf, demos, findRecording, guideRecording, recordingIds, taken, resolve, classify, docsIn, archive, inboxFile } = require('./common.js');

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
  const same = demos().map(d => ({ d, f: readJSON(PATHS.internal(d.dir, 'flow.json')) })).filter(x => x.f?.id === j.demo_id);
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

// ---- import a recording ----
function importRecording() {
  const f = pos[0] || die('import <file> [--id <id>] [--demo | --guide]');
  const src = inboxFile(f);
  if (classify(src).type !== 'recording') die(f + ' is not a recording: a .pxcap package of Product Experience Capture, or a folder with one');
  // the kind: the inbox subfolder, else the explicit flag (demo and guide recordings differ in purpose and content)
  const where = PATHS.kindOf(src), from = where && where.stage === 'inbox' ? where.kind : null;
  if (opt.demo && opt.guide) die('give --demo or --guide, not both');
  const flag = opt.guide ? 'guides' : opt.demo ? 'demos' : null;
  if (from && flag && from !== flag) die(rel(src) + ' is in inbox/' + from + '/ but --' + flag.slice(0, -1) + ' was given: move it or drop the flag');
  const kind = from || flag || die(rel(src) + ' is outside the inbox: is it a demo or a guide recording? Add --demo or --guide (ask the user if unclear)');
  const id = kebab(opt.id || path.basename(src));
  if (taken(id, src)) die(rel(taken(id, src)) + ' exists: choose another --id (ids are unique across demos and guides)');
  // a .pxcap package, alone or in a folder with its supporting documents (context/)
  const inside = fs.statSync(src).isDirectory() ? fs.readdirSync(src).filter(x => !x.startsWith('.') && /\.pxcap$/i.test(x)) : [];
  if (inside.length > 1) die(rel(src) + ' holds several recordings (' + inside.join(', ') + '): one .pxcap per folder');
  const file = inside.length ? path.join(src, inside[0]) : src;
  // its products and services: detected, then confirmed by the user before anything is imported (INTENT.md 2)
  const CL = require('../capture/classify.js'); let found, c;
  try { found = CL.ofPackage(file); } catch (e) { die('cannot read ' + rel(file) + ': ' + e.message); }
  if (typeof opt.products !== 'string') { const t = CL.describe(found); die('the products are not confirmed yet; nothing was imported. Detected in ' + rel(file) + ':\n- ' + t.lines.join('\n- ') + '\nConfirm with the user, then add --products "' + t.value + '"'); }
  try { c = CL.parse(opt.products, found); } catch (e) { die(e.message + '; nothing was imported'); }
  const home = PATHS.home(CL.folder(c.products), 'recordings', kind), out = path.join(home, id);
  MT.time('import package', () => node('capture/pxcap/import.js', ['--input', file, '--output', home, '--id', id, ...(opt.authorization ? ['--authorization', opt.authorization] : [])]));
  const flow =readJSON(PATHS.internal(out, 'flow.json')), man = readJSON(PATHS.internal(out, 'captures-manifest.json'));
  if (!flow?.steps?.length || !man?.captures?.length) die('import did not produce a flow with captures: the original stays in the inbox; see ' + rel(out));
  { const ECO = require('../platform/ecosystems.js'); c.register.forEach(e => ECO.register(e));
    for (const s of c.services) if (ECO.registerService(s.ecosystem, s)) console.log('Registered the new service ' + s.title + ' (' + s.ecosystem + ':' + s.id + ') in the product registry'); }
  CL.write(out, c.products);
  // no playback page of the recording itself (PERF-3): nothing uses it; factory.js rebuild <id> builds it on demand
  fs.mkdirSync(path.join(out, 'original'), { recursive: true });
  // a re-import from another recording's original/ copies it (that recording keeps its original)
  const dest = path.join(out, 'original', path.basename(src));
  if (PATHS.kindOf(src)?.stage === 'recordings') fs.cpSync(src, dest, { recursive: true, preserveTimestamps: true }); else fs.renameSync(src, dest);
  const rep = readJSON(PATHS.internal(out, 'import-report.json'));
  console.log('Imported ' + rel(out) + ': ' + flow.steps.length + ' steps, ' + man.captures.length + ' captures' + (rep?.summary ? ' · ' + JSON.stringify(rep.summary).slice(0, 160) : '') + ' · ' + CL.label(c.products) + '; original stored in ' + rel(path.join(out, 'original')));
  console.log(kind === 'demos' ? 'Next: factory.js reference ' + id : 'Guide recording: find its tasks with factory.js guide discover ' + id + ' (then guide new --task "<words>").');
}

// ---- reference demo from a recording ----
function reference() {
  const id = pos[0] || die('reference <recording-id> [--blind | --with-source | --check | --generate | --review]');
  const r = findRecording(id);
  if (!r) die('no recording ' + id + ' (recordings/demos/: ' + recordingIds('demos') + ')');
  if (r.kind !== 'demos') die(rel(r.dir) + ' is a guide recording: Reference Demos are made from demo recordings (recordings/demos/: ' + recordingIds('demos') + ')');
  const rec = r.dir;
  // an existing Reference demo of this recording keeps its folder (customer demos point to it)
  const existing = demos().find(d => d.kind === 'Reference demo' && readJSON(PATHS.internal(d.dir, 'flow.json'))?.generated?.from_reference === id);
  const out = existing ? existing.dir : PATHS.references('demos', id), intel = PATHS.internal(out, 'intelligence'), PV = require('../content/privacy.js');
  if (opt.review) { node('demos/review.js', ['--input', out]); return; }
  if (opt.check) { conceptIds(intel); try { node('evidence/generate.js', ['--input', PV.sanitized(rec), '--intel', intel, '--output', out, '--check']); } catch { process.exit(1); } metaCheck(out); return; }
  if (!fs.existsSync(PATHS.internal(rec, 'previews'))) die('the recording ' + id + ' is archived: factory.js recording restore ' + id + ' first (its Reference Demo works without it)');
  if (!opt.generate) {
    MT.time('privacy map', () => privateMap(rec, out));
    const clean = MT.time('sanitized copy', () => PV.sanitized(rec));
    MT.time('evidence', () => node('evidence/extract.js', ['--input', clean, '--output', intel, ...(clean === rec ? [] : ['--identity', rec]), ...(opt['with-source'] ? [] : ['--blind'])]));
    if (!opt.blind) node('evidence/docs.js', ['--recording', rec, '--intel', intel]);   // optional supporting documents (none: no output change)
    if (!opt.blind) MT.time('brief', () => node('demos/brief.js', ['--recording', clean, '--intel', intel]));   // recorded interactions, suggested targets, concepts
    // the recorder's own titles and narration are editorial content: excluded unless --with-source
    const ctx = !opt.blind && fs.existsSync(path.join(intel, 'context', 'context.md'));
    console.log('Next (AI): follow factory/standards/demos/AUTHORING.md with ' + rel(path.join(intel, 'evidence.md')) + (ctx ? ' and the supporting context ' + rel(path.join(intel, 'context', 'context.md')) : '') + ' → write story.json and knowledge.json' + (ctx ? ' (and context-notes.md)' : '') + ' in ' + rel(intel) + '; then: factory.js reference ' + id + ' --generate');
    return;
  }
  const ef = editsFileOf(out);
  if (fs.existsSync(ef) && !opt.force) die(rel(out) + ' has Studio edits (revision ' + (readJSON(ef)?.revision || 0) + '). Regenerating replaces its story and those edits would no longer apply; use --force only if that is intended (the edits file is kept)');
  if (fs.existsSync(PATHS.internal(out, 'flow.json')) && !opt['accept-dependents']) try { require('../library/library.js').guard(PATHS.store(out), 'regenerating the reference'); } catch (e) { die(e.message); }
  conceptIds(intel);
  privateMap(rec, out);   // also when the evidence was prepared earlier and the recording's map is gone: a built demo is always sanitized
  MT.time('validate and generate', () => node('evidence/generate.js', ['--input', PV.sanitized(rec), '--intel', intel, '--output', out]));
  MT.time('build', () => rebuild({ dir: out, name: rel(out) }));
  try { MT.time('prepare customer screens', () => node('demos/customize.js', ['prepare', '--reference', out])); } catch { console.warn('Not prepared for customer demos (customer prepare, or the first pack, will do it).'); }
  require('../library/library.js').note(PATHS.store(out));
  { const wrec = require('../content/world.js').refRecording(out), wf = wrec && PATHS.worlds(wrec, 'world.json');   // customer demos translate the recorded world (L-122)
    if (wrec) console.log(fs.existsSync(wf) ? 'Business world: ' + rel(wf) + ' (texts of the regenerated screens: node factory/content/world.js --recording ' + wrec + ' --check)' : 'Next (AI, once; can run while the story is reviewed): the business world of the recording for customer demos (SAMPLE-CONTENT.md, demo recordings): node factory/content/world.js --recording ' + wrec + ' [--part k/n], then --check'); }
  if (fs.existsSync(path.join(intel, 'context', 'context.md')) && !fs.existsSync(path.join(intel, 'context-notes.md'))) console.log('Note: supporting context was available but ' + rel(path.join(intel, 'context-notes.md')) + ' is missing (AUTHORING.md, "Supporting context").');
}

// the library metadata the author writes with the story (stamped by --generate): its problems, while the author can still fix them
function metaCheck(out) {
  const f = PATHS.internal(out, 'library.json'), m = readJSON(f), p = !m ? ['not written yet'] : m.basis ? [] : require('../library/library.js').metaProblems(m);
  if (p.length) console.log('Library metadata (' + rel(f) + '): ' + p.join('; '));
}

// Privacy: who recorded and where is replaced before the AI sees the screens (content/privacy.js). Written once per recording;
// entries may be corrected by hand (remove one and list its text under "keep" to show it).
function privateMap(rec, out) {
  const PV = require('../content/privacy.js'), f = PATHS.internal(rec, 'private-map.json');
  if (fs.existsSync(f)) return;
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'df-private-'));
  try {
    // text of all screens (packed), the layout of a sample for the user menu: no full evidence render (PERF-4)
    const own = (readJSON(PATHS.internal(out, 'content-map.json')) || {}).entities || [];
    fs.writeFileSync(path.join(tmp, 'options.json'), JSON.stringify({ known: own, hosts: require('../capture/recording.js').captureUrls(rec).map(c => c.u.host), notes: ((readJSON(PATHS.internal(rec, 'flow.json')) || {}).steps || []).flatMap(x => x.marks || []).map(m => m.note).filter(Boolean) }));
    node('evidence/extract.js', ['--sample', rec, '--out', path.join(tmp, 'sample.json')], true);
    node('content/privacy.js', ['--detect', rec, '--evidence', path.join(tmp, 'sample.json'), '--out', path.join(tmp, 'entities.json'), '--options', path.join(tmp, 'options.json')], true);
    const ents = readJSON(path.join(tmp, 'entities.json'));
    fs.writeFileSync(f, JSON.stringify({ schema_name: 'content-map', schema_version: '1', entities: ents, keep: [] }, null, 2) + '\n');
    console.log('Privacy: ' + (ents.length ? 'replaced automatically, visible and hidden: ' + ents.map(e => e.kind + ' → "' + e.to + '"').join(', ') : 'no signed-in person, organization or internal hostname found') + ' (' + rel(f) + '). The recording is unchanged.' + (ents.some(e => e.kind === 'person') ? '' : ' The signed-in person could not be confirmed: if the pictures show their name, add it to this file before authoring.'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// product concepts named by the story's chapters and the knowledge's capabilities must exist (PRODUCT-DOCS.md 5)
function conceptIds(intel) {
  const st = readJSON(path.join(intel, 'story.json')), k = readJSON(path.join(intel, 'knowledge.json'));
  const bad = require('../knowledge/concepts.js').unknown([...new Set([...(st?.chapters || []), ...(k?.capabilities || [])].flatMap(c => c.concepts || []))]);
  if (bad.length) die('unknown product concepts in story.json or knowledge.json:\n- ' + bad.join('\n- '));
}

// ---- optional supporting documents for a recording (and the reference generated from it) ----
function context() {
  const id = pos[0] || die('context <recording-id> [<folder with documents>]');
  const r = findRecording(id) || die('no recording ' + id + ' (demos: ' + recordingIds('demos') + '; guides: ' + recordingIds('guides') + ')');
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
  const existing = demos().find(d => d.kind === 'Reference demo' && readJSON(PATHS.internal(d.dir, 'flow.json'))?.generated?.from_reference === id);
  const out = existing ? existing.dir : PATHS.references('demos', id), intel = PATHS.internal(out, 'intelligence');
  node('evidence/docs.js', ['--recording', rec, '--intel', intel]);
  console.log(existing ? 'Next: enrich ' + rel(out) + ' with it: regenerate (factory.js reference ' + id + ', AI authoring with the context, --generate; asks before replacing Studio edits) or refine chosen steps (factory.js refine ' + path.basename(out) + ' …, REFINING.md)' : 'Next: factory.js reference ' + id);
}

// ---- look file → a demo's edits (new revision) ----
function look() {
  const f = pos[0] || die('look <appearance-file> <demo>');
  const src = inboxFile(f);
  const c = classify(src);
  if (c.type !== 'look') die(f + ' is not a look (demo-appearance) file');
  const d = resolve(pos[1]);
  const E = require('../runtime/edits.js'), B = require('../runtime/inputs.js');
  const { flow } = B.loadInputs(d.dir);
  const ef = editsFileOf(d.dir), cur = fs.existsSync(ef) ? readJSON(ef) : null;
  const a = E.readAppearance(c.json);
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
  const a = node('demos/build-demo.js', ['--input', d.dir], true).toString();
  record(d.dir, 'rebuild');
  if (!quiet) console.log('Rebuilt ' + d.name + ': ' + (a.match(/Edits applied: [^\n]*/)?.[0] || 'original (no saved edits)') + ' → ' + rel(path.join(d.dir, 'demo.html')));
}
// an experience demo keeps the revision that produced each successful build (factory/demos/outputs.js)
function record(dir, reason) { const k = PATHS.kindOf(dir); if (k && k.stage === 'outputs') require('../demos/outputs.js').record(dir, { reason }); }
// the Studio is an exceptional editing tool, built only when the user asks for it (Phase 2B)
function studio() {
  const d = resolve(pos[0]);
  node('demos/build-studio.js', ['--input', d.dir], true);
  console.log('Studio built: ' + rel(path.join(d.dir, 'studio.html')) + ' (it holds the demo as saved now; save edits, then factory.js inbox or rebuild)');
}
function rebuildCommand() {
  if (pos[0] === 'all') demos().filter(d => fs.existsSync(path.join(d.dir, 'demo.html')) || PATHS.kindOf(d.dir)?.stage !== 'recordings').forEach(d => rebuild(d)); else rebuild(resolve(pos[0]));
}

// ---- pass-through to the existing AI-assisted tools (same options), with demo names resolved ----
function refine() {
  const d = resolve(pos[0]);
  const scope = rest.slice(1).filter(a => a !== '--apply');
  if (opt.apply) { if (PATHS.kindOf(d.dir)?.stage === 'outputs') require('../demos/outputs.js').baseline(d.dir); node('demos/refine.js', ['apply', '--input', d.dir]); record(d.dir, 'refinement'); if (PATHS.kindOf(d.dir)?.stage === 'references') require('../library/library.js').note(PATHS.store(d.dir)); }
  else node('demos/refine.js', ['brief', '--input', d.dir, ...scope]);
}
// experience demos: list, show, history, refine, rollback, archive, restore (factory/demos/outputs.js; mirrors guide outputs)
function demo() {
  const sub = pos[0];
  if (!['outputs', 'output'].includes(sub)) die('usage: factory.js demo outputs ["<words>"] [--json] | demo output show|history|refine|review|rollback|archive|restore <folder>   (folders: ' + PATHS.outputHint('demos') + ')');
  const raw = process.argv.slice(process.argv.indexOf(sub) + 1);
  if (sub === 'output' && PATHS.isId(raw[1] || '')) raw[1] = PATHS.resolveStored(raw[1]);
  if (sub === 'output' && raw[1] && !raw[1].startsWith('--') && raw[0] !== 'restore' && !fs.existsSync(path.resolve(raw[1])) ) raw[1] = resolve(raw[1]).dir;
  try { node('demos/outputs.js', sub === 'outputs' ? ['list', ...raw] : raw); } catch { process.exit(1); }
}
function customer() {
  const sub = pos[0];
  if (sub === 'library') return node('demos/customize.js', ['library', ...(process.argv.includes('--brief') ? ['--brief'] : []), ...(opt.only ? ['--only', opt.only] : []), ...(opt.product ? ['--product', opt.product] : [])]);
  if (PATHS.isId(pos[1] || '')) pos[1] = PATHS.resolveStored(pos[1]);
  if (sub === 'prepare') return pos[1] ? node('demos/customize.js', ['prepare', '--reference', path.resolve(ROOT, pos[1])]) : die('customer prepare <reference> (e.g. demo-reference:<id>): makes what every customer demo of it reuses, once');
  if (!['pack', 'build', 'adopt', 'find', 'fix'].includes(sub) || !pos[1] || (sub === 'find' && !pos[2] && !opt.screen) || (sub === 'fix' && !pos[2])) die('customer adopt <demo> | customer library | customer prepare <reference> | customer pack <' + PATHS.outputHint('demos') + '> [--without-world] | customer build <' + PATHS.outputHint('demos') + '> [--check [--part <k>]] | customer find <demo> ["<words>"] [--shown] [--screen S<n>] | customer fix <demo> <corrections.json>');
  if (sub === 'find') return node('demos/customize.js', ['find', '--output', path.resolve(ROOT, pos[1]), '--words', pos.slice(2).join(' '), ...(opt.shown ? ['--shown'] : []), ...(opt.screen ? ['--screen', String(opt.screen)] : [])]);
  if (sub === 'fix') return node('demos/customize.js', ['fix', '--output', path.resolve(ROOT, pos[1]), '--file', path.resolve(pos[2])]);
  node('demos/customize.js', [sub, '--output', path.resolve(ROOT, pos[1]), ...(sub === 'build' && process.argv.includes('--check') ? ['--check'] : []), ...(sub === 'build' && opt.part ? ['--part', String(opt.part)] : []), ...(sub === 'pack' && process.argv.includes('--without-world') ? ['--without-world'] : [])]);
}

module.exports = { commands: { import: importRecording, reference, context, refine, customer, look, rebuild: rebuildCommand, studio, demo }, installEdits, editsCopies, downloads };
