'use strict';
/** Factory CLI: workspace: status, inbox, tidy, cache, recording, library, check, evidence, metrics. */
const { fs, path, PATHS, ROOT, F, rel, die, pos, opt, node, readJSON, today, kebab, subdirs, demos, guides, findRecording, taken, resolve, state, classify, archive } = require('./common.js');
const { installEdits, editsCopies, downloads } = require('./demos.js');
const { kbState, waiting } = require('./knowledge.js');
const M = require('../platform/metrics.js');

// task catalogs of the guide recordings (G3): fresh or stale, and the guides made from their tasks
function catalogsData(gl) {
  const TK = require('../guides/tasks.js');
  return TK.guideRecordings().map(r => {
    const c = TK.loadCatalog(r);
    if (!c) return { recording: r, catalog: null };
    const used = gl.map(g => ({ g, src: readJSON(PATHS.internal(PATHS.references('guides', g), 'source.json')) || {} })).filter(x => x.src.recording === r)
      .map(x => { const t = c.catalog.tasks.find(z => x.src.catalog ? z.id === x.src.catalog.task : z.steps[0] === x.src.steps[0] && z.steps[1] === x.src.steps[1]); return { task: t ? t.id : null, steps: x.src.steps, guide: x.g, pinned: !!x.src.catalog }; });
    return { recording: r, catalog: { tasks: c.catalog.tasks.length, subtasks: (c.catalog.subtasks || []).length, revision: c.catalog.revision, stale: !!c.stale, why: c.stale ? c.why : null }, guides: used };
  });
}
// the workspace state as data (status --json, for integrations) and as text (status)
function statusData() {
  const all = demos(), gl = guides();
  return {
    demos: all.map(d => { const s = state(d); return { name: d.name, kind: d.kind, steps: s.steps, edits_revision: s.rev || 0, state: s.st, title: s.title || null }; }),
    guide_references: gl.map(g => { const src = readJSON(PATHS.internal(PATHS.references('guides', g), 'source.json')) || {};
      return { path: rel(PATHS.references('guides', g)), recording: src.recording, steps: src.steps || [], built: fs.existsSync(PATHS.references('guides', g, 'guide.html')) }; }),
    task_catalogs: catalogsData(gl),
    inbox: inboxItems().map(x => rel(x.p)),
    knowledge: { state: kbState() || null, waiting: waiting() },
  };
}
function status() {
  const S = statusData();
  if (opt.json) { console.log(JSON.stringify(S, null, 1)); return; }
  const sections = [['Recording', 'Demo recordings (imported captures, as recorded)'], ['Guide recording', 'Guide recordings (imported captures, as recorded)'], ['Reference demo', 'Reference demos'], ['Experience demo', 'Experience demos (customers, industries, use cases, products)']];
  for (const [kind, title] of sections) {
    const list = S.demos.filter(d => d.kind === kind);
    console.log('\n' + title + (list.length ? '' : ': none'));
    for (const d of list) console.log('  ' + d.name.padEnd(48) + ' ' + String(d.steps).padStart(3) + ' steps · ' + (d.edits_revision ? 'edits r' + d.edits_revision : 'no edits') + ' · ' + d.state + (d.title ? ' · ' + d.title.slice(0, 60) : ''));
  }
  console.log('\nGuide references (playable guide.html)' + (S.guide_references.length ? '' : ': none'));
  for (const g of S.guide_references) console.log('  ' + g.path.padEnd(48) + ' from ' + g.recording + ' steps ' + g.steps.join('–') + ' · ' + (g.built ? 'built' : 'not built'));
  console.log('\nTask catalogs (guide recordings)' + (S.task_catalogs.length ? '' : ': none'));
  for (const c of S.task_catalogs) {
    if (!c.catalog) { console.log('  ' + c.recording.padEnd(48) + ' no catalog yet (factory.js guide discover ' + c.recording + ')'); continue; }
    const used = c.guides.map(x => (x.task || 'steps ' + x.steps.join('–')) + ' → ' + x.guide + (x.pinned ? '' : ' (no pin)'));
    console.log('  ' + c.recording.padEnd(48) + ' ' + c.catalog.tasks + ' tasks, ' + c.catalog.subtasks + ' shared subtasks · revision ' + c.catalog.revision + ' · ' + (c.catalog.stale ? 'STALE: ' + c.catalog.why : 'fresh') + (used.length ? ' · guides: ' + used.join(', ') : ''));
  }
  console.log('\nInbox: ' + (S.inbox.length ? S.inbox.join(', ') : 'empty'));
  console.log('Product documentation (optional): ' + (S.knowledge.state || 'not installed') + (S.knowledge.waiting.length ? ' · waiting in inbox/knowledge/: ' + S.knowledge.waiting.join(', ') + ' (run: knowledge)' : ''));
  console.log('\nDeliverables are the demo.html and guide.html files. Change a demo in plain words (refine); the Studio is built only on request (factory.js studio <demo>).');
}

// ---- inbox: recordings wait for import; exported Studio edits are installed; looks wait for a target ----
// waiting items: inbox/demos/*, inbox/guides/* (kind = subfolder) and anything left directly in inbox/ (kind null)
function inboxItems() {
  const ls = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => !f.startsWith('.') && f !== 'README.md') : [];
  return [...PATHS.KINDS.flatMap(k => ls(PATHS.inbox(k)).map(f => ({ f, p: PATHS.inbox(k, f), kind: k }))),
    ...ls(F('inbox')).filter(f => ![...PATHS.KINDS, 'knowledge', 'bundles'].includes(f)).map(f => ({ f, p: F('inbox/' + f), kind: null }))];
}
function inbox() {
  for (const k of PATHS.KINDS) fs.mkdirSync(PATHS.inbox(k), { recursive: true });
  downloads();
  editsCopies();
  const items = inboxItems();
  if (!items.length) { console.log('No recordings or Studio files are waiting.'); return; }
  for (const { f, p, kind } of items) {
    const c = classify(p), name = rel(p);
    if (!kind) { console.log('- ' + name + ': directly in inbox/, not processed → move it to inbox/demos/ (demo recording, Studio edits, look) or inbox/guides/ (guide recording)'); continue; }
    let shows = '', value = ''; if (c.type === 'recording') try { const CL = require('../capture/classify.js'), x = fs.statSync(p).isDirectory() ? path.join(p, fs.readdirSync(p).find(y => /\.pxcap$/i.test(y))) : p, t = CL.describe(CL.ofPackage(x)); shows = '; shows ' + t.lines.join('; '); value = t.value; } catch (e) { shows = '; cannot be read: ' + e.message; }
    if (shows) console.log('- ' + name + shows + (value ? ' (confirm the products with the user, then import with --products "' + value + '")' : ''));
    if (c.type === 'recording') console.log('- ' + name + ': ' + (kind === 'guides' ? 'guide' : 'demo') + ' recording' + (c.docs ? ' with ' + c.docs + ' supporting document(s) in context/' : '') + ' → import with: factory.js import "' + f + '" --id ' + kebab(f) + (taken(kebab(f), p) ? ' (that id exists: choose another)' : ''));
    else if (c.type === 'context') console.log('- ' + name + ': supporting documents (no recording) → add to an existing recording with: factory.js context <recording-id> "' + f + '"');
    else if (kind === 'guides' && /edits|look/.test(c.type)) console.log('- ' + name + ': ' + (c.type === 'edits' ? 'Studio edits' : 'look file') + ' for a demo → move it to inbox/demos/');
    else if (c.type === 'edits') console.log('- ' + name + ': Studio edits — ' + installEdits(p, c.json).msg);
    else if (c.type === 'look') console.log('- ' + name + ': look (accent ' + (c.json.accent || 'default') + ', ' + (c.json.mode || 'light') + ') → apply with: factory.js look "' + f + '" <demo>');
    else console.log('- ' + name + ': not a recording, Studio edits or look file — left in the inbox');
  }
}

// ---- tidy: development and review leftovers → archive/<date>/ (never deleted) ----
function tidy() {
  const found = [];
  const walk = (dir, depth) => { if (depth > 6 || !fs.existsSync(dir)) return; for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (['.scratch', '_shots', 'node_modules'].includes(e.name)) found.push([p, 'scratch folder']); else if (![PATHS.INTERNAL, 'archive', '.git'].includes(e.name) || depth > 0) walk(p, depth + 1); }
    else if (/^refinement\.unapplied-\d+\.json$/.test(e.name)) found.push([p, 'unapplied refinement']);
  } };
  for (const top of PATHS.contentRoots()) walk(top, 1);
  if (fs.existsSync(F('review'))) for (const e of fs.readdirSync(F('review'))) if (!e.startsWith('.')) found.push([F('review/' + e), 'review artifact']);
  // edits exported into a demo's edits/ folder (the Studio's own advice) are handled first, like the inbox does
  if (opt.apply) editsCopies(); else for (const d of demos()) { const ed = path.join(d.dir, 'edits'); if (fs.existsSync(ed)) for (const f of fs.readdirSync(ed)) if (/\.edits\.r\d+(\s*\(\d+\))?\.json$/.test(f)) found.push([path.join(ed, f), 'exported edits copy → installed if newer, then kept in edits/history']); }
  // F1: set-aside folders in archive/<date>/ packed losslessly (factory/platform/archive.js; verified before the folder is removed)
  { const AR = require('../platform/archive.js'), A = F('archive'), items = [];
    if (fs.existsSync(A)) for (const d of fs.readdirSync(A)) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) for (const e of fs.readdirSync(path.join(A, d), { withFileTypes: true })) if (e.isDirectory() && !e.name.endsWith('.packed')) items.push(path.join(A, d, e.name));
    if (items.length && !opt.compact) console.log('archive/: ' + items.length + ' set-aside folder(s) not packed (--compact packs them losslessly, verified: ' + items.map(i => path.relative(F('archive'), i)).join(', ') + ')');
    if (opt.compact) for (const i of items) { const r = AR.compact(i); console.log('Packed ' + path.relative(F(''), i) + ': ' + (r.before / 1048576).toFixed(1) + ' MB → ' + (r.after / 1048576).toFixed(1) + ' MB (' + r.files + ' files, ' + r.screens + ' screens; verified; restore: factory.js tidy --expand ' + path.relative(F(''), r.dest) + ')'); }
    if (opt.expand) { const r = AR.expand(path.resolve(F(''), opt.expand)); console.log('Restored ' + r.files + ' files into ' + path.relative(F(''), r.to)); } }
  // derived data (.cache/, shared cache manager factory/platform/cache.js): reported; --clear-cache removes it safely
  { const CA = require('../platform/cache.js'), R = CA.report(), tot = R.reduce((a, x) => a + x.bytes, 0);
    if (opt['clear-cache']) { CA.clear(); console.log('Cleared .cache/ (' + (tot / 1048576).toFixed(1) + ' MB of derived data; rebuilt when needed).'); }
    else console.log('.cache/: ' + (tot / 1048576).toFixed(1) + ' MB (' + R.filter(x => x.files).map(x => x.type + ' ' + (x.bytes / 1048576).toFixed(0) + ' MB').join(', ') + '; factory.js cache for budgets; --clear-cache removes it safely).'); }
  if (!found.length) { console.log('Nothing to tidy.'); return; }
  for (const [p, why] of found) {
    if (!opt.apply) { console.log('- ' + rel(p) + ' (' + why + ')' + (/edits copy/.test(why) ? '' : ' → archive/' + today() + '/')); continue; }
    console.log('- ' + rel(p) + ' → ' + archive(p, path.relative(ROOT, path.dirname(p)).replace(/[\\/]/g, '-') || 'root'));
  }
  if (!opt.apply) console.log('\nDry run. Nothing moved; run with --apply to archive (nothing is deleted).');
}

// a check target: a folder with demo.html, guide.html or playbook.html, a Guide Reference id, or a demo name
function checkTarget(name) {
  const p = PATHS.isId(name || '') ? PATHS.resolveStored(name) : path.resolve(ROOT, name || '');
  if (name && ['demo.html', 'guide.html', 'playbook.html'].some(f => fs.existsSync(path.join(p, f)))) return p;
  if (name && fs.existsSync(PATHS.references('guides', name, 'guide.html'))) return PATHS.references('guides', name);
  return resolve(name).dir;
}
function check() {
  if (!pos.length) die('usage: factory.js check <name|path> … [--size WxH] [--focus] [--jobs N]');
  const dirs = pos.map(checkTarget);
  try { node('runtime/check.js', [...dirs, ...(opt.size ? ['--size', opt.size] : []), ...(opt.jobs ? ['--jobs', opt.jobs] : []), ...(process.argv.includes('--focus') ? ['--focus'] : []), ...(opt.force ? ['--force'] : [])]); }
  catch { process.exitCode = 1; }
}
// the evidence.md of a Guide Reference (id), a Demo Reference or demo (name), or a path (file or folder)
function evidence() {
  const t = pos[0] || die('usage: factory.js evidence <guide id|reference|path> [--visits a-b] [--find "words"]');
  const tries = [path.resolve(ROOT, t), PATHS.internal(path.resolve(ROOT, t), 'evidence', 'evidence.md'), PATHS.internal(path.resolve(ROOT, t), 'intelligence', 'evidence.md'), PATHS.internal(PATHS.references('guides', t), 'evidence', 'evidence.md'), PATHS.internal(PATHS.references('demos', t), 'intelligence', 'evidence.md')];
  let f = tries.find(p => fs.existsSync(p) && fs.statSync(p).isFile());
  if (!f) { const d = resolve(t).dir; f = [PATHS.internal(d, 'intelligence', 'evidence.md'), PATHS.internal(d, 'evidence', 'evidence.md')].find(p => fs.existsSync(p)) || die('no evidence.md for ' + t); }
  try { node('evidence/excerpt.js', [f, ...(opt.visits ? ['--visits', opt.visits] : []), ...(opt.find ? ['--find', opt.find] : [])]); } catch { process.exitCode = 1; }
}
function metrics() {
  if (pos[0] === 'note') { try { const r = M.note(opt); console.log('Recorded: ' + r.agent + ' · ' + r.tokens + ' tokens · ' + r.seconds + ' s'); } catch (e) { die(e.message); } return; }
  console.log(M.summary({ since: opt.since, last: opt.last ? +opt.last : 0, purpose: opt.purpose && opt.purpose !== true ? opt.purpose : null }));
}

const library = () => { if (pos[0] === 'remove' || pos[0] === 'restore') return require('./bundles.js').reference(pos[0], pos[1]);   // D-P29
  try { node('library/library.js', [...['brief', 'demos', 'guides', 'json'].filter(k => process.argv.includes('--' + k)).map(k => '--' + k), ...(['check', 'all', 'apply', 'superseded'].filter(k => process.argv.includes('--' + k)).map(k => '--' + k)), ...(opt.product ? ['--product', opt.product] : []), ...pos]); } catch { process.exit(1); } };
// ---- recording classify: show or correct the products and services of a recording (capture/classify.js); its items follow ----
function classifyRecording(id) {
  const CL = require('../capture/classify.js'), P = require('../library/products.js'), ECO = require('../platform/ecosystems.js');
  const r = findRecording(id || '') || die('usage: factory.js recording classify <id> [--products "<product>:<service>,…"]');
  const d = CL.detect((readJSON(PATHS.internal(r.dir, 'captures-manifest.json')) || {}).captures), t = CL.describe(d), cur = CL.read(r.dir), f = CL.file(r.dir);
  if (typeof opt.products !== 'string') { console.log((cur ? 'Confirmed: ' + CL.label(cur) : 'Not confirmed yet') + '\nDetected:\n- ' + t.lines.join('\n- ') + '\nConfirm or correct it with the user, then: factory.js recording classify ' + id + ' --products "' + t.value + '"'); return; }
  let c; try { c = CL.parse(opt.products, d); } catch (e) { die(e.message); }
  const before = fs.existsSync(f) ? fs.readFileSync(f) : null;
  c.register.forEach(e => ECO.register(e));
  for (const s of c.services) if (ECO.registerService(s.ecosystem, s)) console.log('Registered the new service ' + s.title + ' (' + s.ecosystem + ':' + s.id + ') in the product registry');
  CL.write(r.dir, c.products);
  if (PATHS.LAYOUT === 3) {   // the recording, its world, its references and the experiences made from them
    const m = P.misplaced(), bad = m.problems.filter(p => /^target exists/.test(p));
    try { if (bad.length) throw new Error(bad.join('; ')); P.move(m.moves); }
    catch (e) { if (before) fs.writeFileSync(f, before); else fs.rmSync(f, { force: true }); die(e.message + '; the classification is unchanged'); }
    for (const [a, b] of m.moves) console.log('- ' + a + ' → ' + b);
  }
  const MF = require('../library/manifest.js');
  for (const k of PATHS.KINDS) for (const x of [...PATHS.ids('references', k).map(i => PATHS.references(k, i)), ...PATHS.owners(k).flatMap(o => subdirs(o.dir).map(i => path.join(o.dir, i)))]) if (fs.existsSync(path.join(x, 'manifest.json'))) MF.write(x);
  console.log('Recording ' + id + ': ' + CL.label(c.products));
}
// ---- recording: archive, restore, verify a processed recording (factory/platform/archive.js; F1) ----
function recording() {
  const AR = require('../platform/archive.js'), sub = pos[0], id = pos[1], kind = process.argv.includes('--demo') || (id && !fs.existsSync(PATHS.recordings('guides', id)) && fs.existsSync(PATHS.recordings('demos', id))) ? 'demos' : 'guides', mb = b => (b / 1048576).toFixed(1) + ' MB';
  if (sub === 'list' || !sub) { const l = PATHS.KINDS.flatMap(k => PATHS.ids('recordings', k).map(r => ({ kind: k, id: r, state: AR.state(k, r) })));
    if (opt.json) console.log(JSON.stringify(l, null, 1)); else for (const x of l) console.log('- ' + x.kind + '/' + x.id + ': ' + x.state); return; }
  if (sub === 'classify') return classifyRecording(id);
  if (sub === 'organization') {   // declare that recordings come from one organization: the only cross-recording identity evidence (docs/contracts/identity.md)
    const ID = require('../content/identity.js'), all = ID.organizations(), recs = String(opt.recordings || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!id) { console.log(all.length ? all.map(s => '- ' + s.id + ': ' + s.recordings.join(', ') + ' (' + s.at + ': "' + s.statement + '")').join('\n') : 'No organization scope declared: every recording world is isolated (a shared application host is no evidence).'); return; }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || !recs.length || typeof opt.statement !== 'string' || !opt.statement.trim()) die('usage: factory.js recording organization [<scope> --recordings a,b --statement "<the user\'s words: why these recordings come from one organization>"]');
    for (const r of recs) if (!PATHS.KINDS.some(k => fs.existsSync(PATHS.recordings(k, r))) && !fs.existsSync(PATHS.worlds(r))) die('no recording ' + r);
    const other = all.find(s => s.id !== id && recs.some(r => (s.recordings || []).includes(r)));
    if (other) die('a recording belongs to one organization scope only: ' + recs.filter(r => other.recordings.includes(r)).join(', ') + ' is in ' + other.id);
    let cur = all.find(s => s.id === id); if (!cur) { cur = { id, recordings: [] }; all.push(cur); }
    cur.recordings = [...new Set([...cur.recordings, ...recs])].sort(); cur.statement = opt.statement.trim(); cur.at = today();
    const f = PATHS.organizations(); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify({ schema_name: 'organizations', schema_version: '1', scopes: all }, null, 1) + '\n');
    console.log('Organization scope ' + id + ': ' + cur.recordings.join(', ') + ' (' + rel(f) + '). Their worlds now share business identities and private-data replacements.'); return;
  }
  if (sub === 'privacy') {   // the user's decision on a recording's privacy level (L-192; content/privacy.js): trusted | cautious | extended
    const PV = require('../content/privacy.js'), level = pos[2];
    if (!id || !level) die('usage: factory.js recording privacy <recording> trusted|cautious|extended --statement "<the user\'s words>"');
    let r; try { r = PV.setLevel(id, level, opt.statement); } catch (e) { die(e.message); }
    // the Guide References made from it carry a copy of its private map: the level travels (their screens change at their next build)
    const refs = PATHS.ids('references', 'guides').filter(g => { try { return JSON.parse(fs.readFileSync(PATHS.internal(PATHS.references('guides', g), 'source.json'), 'utf8')).recording === id; } catch (e) { return false; } });
    const moved = refs.filter(g => { const f = PATHS.internal(PATHS.references('guides', g), 'private-map.json'), m = readJSON(f); if (!m) return false; fs.writeFileSync(f, JSON.stringify({ ...m, privacy: r.map.privacy }, null, 2) + '\n'); return true; });
    console.log('Privacy level of ' + id + ': ' + level + ' (' + rel(r.file) + ')' + (moved.length ? '\nGuide References that take it at their next build: ' + moved.join(', ') : '')); return;
  }
  if (!['archive', 'restore', 'verify'].includes(sub) || !id) die('usage: factory.js recording list | classify <id> [--products "<product>:<service>,…"] | organization [<scope> --recordings a,b --statement "…"] | privacy <id> trusted|cautious|extended --statement "…" | archive|restore|verify <id> [--demo]');
  if (sub === 'verify') { const v = AR.verify(AR.archDir(kind, id)); console.log(v.ok ? 'Archive of ' + kind + '/' + id + ' verified: ' + v.files + ' files restore exactly.' : 'Archive problems:\n- ' + v.problems.join('\n- ')); if (!v.ok) process.exitCode = 1; return; }
  if (sub === 'restore') { const r = AR.restore(kind, id); console.log('Restored ' + kind + '/' + id + ': ' + r.files + ' file(s) written back and verified.'); return; }
  if (kind === 'guides') {   // every Guide Reference of the recording must hold its own recorded source first
    const deps = PATHS.ids('references', 'guides').filter(g => { try { return JSON.parse(fs.readFileSync(PATHS.internal(PATHS.references('guides', g), 'source.json'), 'utf8')).recording === id; } catch (e) { return false; } });
    const G = require('../guides/guide.js'); for (const g of deps) G.loadSource(PATHS.references('guides', g));
    if (deps.length) console.log('Guide References with their own recorded source: ' + deps.join(', '));
  }
  else {   // every Reference Demo of the recording must hold its own screens first (packed and verified when it does not)
    const ST = require('../platform/store.js'), deps = PATHS.ids('references', 'demos').filter(g => readJSON(PATHS.internal(PATHS.references('demos', g), 'flow.json'))?.generated?.from_reference === id);
    for (const g of deps) { const I = PATHS.internal(PATHS.references('demos', g)); if (!ST.independent(I)) { ST.packPreviews(I); if (!ST.independent(I)) die('Reference Demo ' + g + ' still needs the recording: nothing archived'); console.log('Reference Demo ' + g + ': its screens were packed into its own store'); } }
    if (deps.length) console.log('Reference Demos with their own screens: ' + deps.join(', '));
  }
  const r = AR.archive(kind, id);
  console.log('Archived ' + kind + '/' + id + ': ' + r.files + ' files (' + r.screens + ' screens) · ' + mb(r.before) + ' → archive ' + mb(r.after) + ' (verified by a full restoration) · ' + r.removed + ' active file(s) removed; metadata and catalog stay active. Restore: factory.js recording restore ' + id + (kind === 'demos' ? ' --demo' : ''));
}

// ---- cache: the shared cache manager (factory/platform/cache.js) ----
function cache() {
  const CA = require('../platform/cache.js'), mb = b => (b / 1048576).toFixed(1) + ' MB';
  if (process.argv.includes('--clear')) { const l = CA.clear(pos.filter(p => CA.TYPES.includes(p))); console.log('Cleared: ' + (l.join(', ') || 'nothing') + ' (derived data; the next run recomputes it).'); return; }
  if (process.argv.includes('--evict')) { const r = CA.enforce(); console.log('Evicted ' + r.removed + ' file(s), ' + mb(r.freed) + '.'); }
  const R = CA.report();
  console.log('Cache (.cache/, derived data; budgets in .cache-settings.json):');
  for (const x of R) console.log('- ' + x.type.padEnd(14) + mb(x.bytes).padStart(11) + ' · ' + String(x.files).padStart(6) + ' files' + (x.budget ? ' · budget ' + x.budget + ' MB' : x.budget === 0 ? ' · no limit' : ''));
  console.log('Total ' + mb(R.reduce((a, x) => a + x.bytes, 0)) + '. factory.js cache --evict | --clear [type…]');
}

module.exports = { commands: { status, inbox, tidy, cache, recording, library, check, evidence, metrics } };
