'use strict';
/**
 * Factory CLI: workspace setup and migration (Phase 2A-4).
 *   init [<folder>]                 a new empty workspace (layout 2) at <folder> (default: the current workspace if empty);
 *                                   checks Node, Chromium and the optional Knowledge Engine
 *   doctor [--fix] [--json]         checks the workspace: layout, stored references resolve, manifests, recordings;
 *                                   --fix writes missing or outdated item manifests (nothing else)
 *   workspace migrate [--apply]     layout 1 → layout 2 (lifecycle: workspace/ with inbox, library, experiences; logical ids) and customer worlds v1 → v2
 *                                   (translations keyed by business identity). Without --apply: the dry run
 *                                   (every move, every rewritten stored reference, conflicts); nothing changes.
 * The migration never rebuilds deliverables; it moves folders, rewrites stored references to logical ids, writes
 * workspace.json and a journal (_migration/journal-<date>.json), then verifies that every stored id resolves.
 */
const { fs, path, PATHS, ROOT, rel, die, pos, opt, readJSON, today } = require('./common.js');

const LEGACY_ITEM = /^(recordings\/(demos|guides)\/[^/@#\s]+|references\/(demos|guides|worlds)\/[^/@#\s]+|outputs\/(demos|guides)\/[^/@#\s]+\/[^/@#\s]+|customers\/[^/@#\s]+)(\/[^@#\s]*)?(@[^\s#]+)?$/;
const lsDirs = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort() : [];
const lsFiles = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isFile()).map(e => e.name).sort() : [];

// content kept in the installation folder itself moves into <ENGINE>/workspace/ (the default workspace)
const TO = () => path.resolve(ROOT) === path.resolve(PATHS.ENGINE) ? 'workspace/' : '';
// the moves of layout 1 → 2 (relative to the current root, forward slashes); a layout 1 generic guide becomes its own
// context (experiences/<guide>/guides/<guide>), as PATHS.legacyId maps its stored path
function moves() {
  const M = [], W = (...p) => path.join(ROOT, ...p), to = TO();
  for (const k of PATHS.KINDS) for (const id of lsDirs(W('recordings', k))) M.push(['recordings/' + k + '/' + id, to + 'library/recordings/' + k + '/' + id]);
  for (const k of PATHS.KINDS) for (const id of lsDirs(W('references', k))) M.push(['references/' + k + '/' + id, to + 'library/references/' + k + '/' + id]);
  for (const r of lsDirs(W('references', 'worlds'))) M.push(['references/worlds/' + r, to + 'library/worlds/' + r]);
  if (fs.existsSync(W('references', 'organizations.json'))) M.push(['references/organizations.json', to + 'library/organizations.json']);
  for (const c of lsDirs(W('customers'))) M.push(['customers/' + c, to + 'experiences/' + c + '/profile']);
  for (const c of lsDirs(W('outputs', 'demos'))) for (const d of lsDirs(W('outputs', 'demos', c))) M.push(['outputs/demos/' + c + '/' + d, to + 'experiences/' + c + '/demos/' + d]);
  for (const o of lsDirs(W('outputs', 'guides'))) for (const g of lsDirs(W('outputs', 'guides', o))) M.push(['outputs/guides/' + o + '/' + g, to + 'experiences/' + (o === 'general' ? g : o) + '/guides/' + g]);
  if (to) for (const d of ['inbox', 'archive', 'review', '.cache', '.metrics']) if (fs.existsSync(W(d))) M.push([d, to + d]);
  return M;
}
// knowledge packages waiting in the installation's former knowledge-updates/ folder → the workspace inbox (absolute paths)
function knowledgeMoves() {
  const from = PATHS.engine('knowledge-updates'), dest = path.join(ROOT, TO(), 'inbox', 'knowledge');
  return fs.existsSync(from) ? fs.readdirSync(from).filter(f => !f.startsWith('.')).map(f => [path.join(from, f), path.join(dest, f)]) : [];
}
// concepts: workspace references/knowledge/<product>/ → engine knowledge/products/<product>/ (copied; identical or new)
function conceptCopies() {
  const out = [];
  for (const p of lsDirs(path.join(ROOT, 'references', 'knowledge'))) for (const f of lsFiles(path.join(ROOT, 'references', 'knowledge', p))) {
    const from = path.join(ROOT, 'references', 'knowledge', p, f), to = PATHS.knowledge(p, f);
    const state = !fs.existsSync(to) ? 'copy' : fs.readFileSync(to).equals(fs.readFileSync(from)) ? 'same' : 'conflict';
    out.push({ from, to, state });
  }
  return out;
}
// JSON files whose stored references are rewritten: every _internal/**/*.json of the moved items (screens excluded)
function jsonFiles(dir, out = []) {
  for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['screens', 'previews', 'assets', 'captures', 'node_modules'].includes(e.name)) jsonFiles(p, out); }
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}
// a stored legacy path → its logical id ("@revision" and "#file" kept); unchanged when it is not an item path
function toId(s) {
  const m = LEGACY_ITEM.exec(s); if (!m) return null;
  const rev = m[6] || '', base = s.slice(0, s.length - rev.length), id = PATHS.legacyId(base);
  if (!id) return null;
  return id.includes('#') ? id.replace('#', rev + '#') : id + rev;
}
// where the stored values sit (for the dry-run report only): key paths of the parsed JSON
function fieldsOf(v, where, out) {
  if (typeof v === 'string') { if (toId(v)) out.push(where); return out; }
  if (Array.isArray(v)) { v.forEach(x => fieldsOf(x, where + '[]', out)); return out; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (toId(k)) out.push(where + '.<key>'); fieldsOf(x, where + '.' + (toId(k) ? '<key>' : k), out); }
  return out;
}
// the rewrite replaces exactly the JSON string tokens that are stored item paths; formatting and all else stay byte-identical
const STRING_TOKEN = /"((?:[^"\\]|\\.)*)"/g;
function planRewrites() {
  const roots = [path.join(ROOT, 'outputs'), path.join(ROOT, 'references'), path.join(ROOT, 'customers'), path.join(ROOT, 'recordings')];
  const files = [];
  for (const r of roots) for (const f of jsonFiles(r)) {
    const text = fs.readFileSync(f, 'utf8'); let j; try { j = JSON.parse(text); } catch (e) { continue; }
    const hits = [];
    const out = text.replace(STRING_TOKEN, (m, s) => { const id = /\\/.test(s) ? null : toId(s); if (!id) return m; hits.push([s, id]); return JSON.stringify(id); });
    if (!hits.length) continue;
    const parsed = JSON.parse(out);   // still valid JSON
    files.push({ f, text: out, fields: fieldsOf(j, '', []), hits, check: parsed && true });
  }
  return files;
}

// ---- customer worlds v1 → v2 (Phase 2A-5): each translation gets the business identity of its general value, taken
// from the Guide References the guide that recorded it pins (content/identity.js). One entry per identity; a value whose
// identity cannot be found keeps identity null (known by text only) and is reported. Translations never change.
function customerWorldPlan() {
  const WD = require('../content/world.js'), ID = require('../content/identity.js'), out = [];
  for (const slug of PATHS.customerSlugs()) {
    const cw = WD.customer(slug); if (!cw.v1 || !cw.entries.length) continue;
    const entries = [], unresolved = [], multi = []; const idsOf = new Map();
    for (const e of cw.entries) {
      if (!idsOf.has(e.guide)) { const d = e.guide ? PATHS.outputs('guides', slug, e.guide) : null, pins = d ? ((readJSON(PATHS.internal(d, 'compose', 'pins.json')) || {}).pins || []) : [];
        idsOf.set(e.guide, ID.ofReferences(pins.map(p => p.reference))); }
      const ids = idsOf.get(e.guide).get(e.value) || [];
      if (!ids.length) { unresolved.push(e.value); entries.push({ ...e, identity: null }); continue; }
      if (ids.length > 1) multi.push(e.value + ' (' + ids.map(i => i.asset + ' ' + (i.field || '')).join('; ') + ')');
      for (const id of ids) entries.push({ ...e, identity: id });
    }
    out.push({ slug, file: rel(PATHS.customers(slug, 'world.json')), before: cw.entries.length, entries, unresolved, multi });
  }
  return out;
}
function printCustomerWorlds(P) {
  console.log('\nCustomer worlds v1 → v2 (translations keyed by business identity; none changes): ' + (P.length ? '' : 'none to upgrade'));
  for (const p of P) {
    console.log('  ' + p.file + ': ' + p.before + ' translation(s) → ' + p.entries.length + ' entr(ies); ' + (p.before - p.unresolved.length) + ' with identity, ' + p.unresolved.length + ' without');
    if (p.multi.length) console.log('    one text, several identities (one entry each): ' + p.multi.join(' · '));
    if (p.unresolved.length) console.log('    no identity found (kept as text only): ' + p.unresolved.slice(0, 12).map(v => '"' + v.slice(0, 50) + '"').join(', ') + (p.unresolved.length > 12 ? ' …' : ''));
  }
}
const applyCustomerWorlds = P => { const WD = require('../content/world.js'); for (const p of P) WD.writeCustomer(p.slug, { customer: p.slug, entries: p.entries }); };
// a workspace already in layout 2: only the customer worlds remain to upgrade
function migrateCustomerWorlds() {
  const P = customerWorldPlan();
  if (!P.length) die('the workspace ' + ROOT + ' is already layout ' + PATHS.LAYOUT + ' with current customer worlds: nothing to migrate');
  if (opt.json) console.log(JSON.stringify({ workspace: ROOT, customer_worlds: P.map(p => ({ file: p.file, before: p.before, after: p.entries.length, unresolved: p.unresolved, multi: p.multi })) }, null, 1));
  else { console.log('Workspace migration (' + (opt.apply ? 'APPLY' : 'dry run') + '): ' + ROOT); printCustomerWorlds(P); }
  if (!opt.apply) { if (!opt.json) console.log('\nDry run: nothing changed. Apply with: factory.js workspace migrate --apply (on a verified backup)'); return; }
  fs.mkdirSync(path.join(ROOT, '_migration'), { recursive: true });
  const jf = path.join(ROOT, '_migration', 'journal-' + today() + '-customer-worlds.json');
  fs.writeFileSync(jf, JSON.stringify({ schema_name: 'workspace-migration', step: 'customer-worlds-v2', at: new Date().toISOString(), customer_worlds: P.map(p => ({ file: p.file, before: p.before, after: p.entries.length, unresolved: p.unresolved })) }, null, 1) + '\n');
  for (const p of P) fs.copyFileSync(PATHS.customers(p.slug, 'world.json'), path.join(ROOT, '_migration', p.slug + '.world.v1.json'));
  applyCustomerWorlds(P);
  console.log('\nApplied. Journal: ' + rel(jf) + ' (v1 files kept in _migration/). Verify with: factory.js doctor');
}

function migrate() {
  if (PATHS.LAYOUT !== 1) return migrateCustomerWorlds();
  const M = moves(), K = knowledgeMoves(), C = conceptCopies(), R = planRewrites(), CWP = customerWorldPlan(), problems = [], TARGET = path.join(ROOT, TO());
  for (const [a, b] of M) if (fs.existsSync(path.join(ROOT, b))) problems.push('target exists: ' + b);
  for (const [a, b] of K) if (fs.existsSync(b)) problems.push('target exists: ' + rel(b));
  for (const c of C) if (c.state === 'conflict') problems.push('product concepts differ: ' + rel(c.from) + ' vs ' + c.to + ' (resolve first)');
  const fields = new Map(); for (const x of R) for (const w of x.fields) { const k = rel(x.f).replace(/\\/g, '/').replace(/^(outputs|references|recordings)\/(demos|guides)\/[^/]+(\/[^/]+)?/, (m, a, b) => a + '/' + b + '/…').replace(/\/r\d+\//, '/rNNN/') + ' :: ' + w; fields.set(k, (fields.get(k) || 0) + 1); }
  const summary = { workspace: ROOT, moves: M.length, concepts: C.map(c => ({ file: rel(c.from), state: c.state })), rewritten_files: R.length, rewritten_values: R.reduce((n, x) => n + x.hits.length, 0), problems };
  if (opt.json) console.log(JSON.stringify({ ...summary, move_list: M, fields: Object.fromEntries(fields), customer_worlds: CWP.map(p => ({ file: p.file, before: p.before, after: p.entries.length, unresolved: p.unresolved, multi: p.multi })) }, null, 1));
  else {
    console.log('Workspace migration layout 1 → 2 (' + (opt.apply ? 'APPLY' : 'dry run') + '): ' + ROOT + (TO() ? ' → ' + TARGET : ''));
    console.log('\nMoves (' + M.length + '):'); for (const [a, b] of M) console.log('  ' + a + '  →  ' + b);
    if (K.length) { console.log('\nKnowledge packages into the workspace inbox (' + K.length + '):'); for (const [a, b] of K) console.log('  ' + rel(a) + '  →  ' + rel(b)); }
    console.log('\nProduct concepts into the installation (' + C.length + '):'); for (const c of C) console.log('  ' + rel(c.from) + ' → ' + c.to + ' [' + c.state + ']');
    console.log('\nStored references → logical ids: ' + summary.rewritten_values + ' value(s) in ' + R.length + ' file(s):'); for (const [k, n] of [...fields].sort()) console.log('  ' + String(n).padStart(4) + '  ' + k);
    printCustomerWorlds(CWP);
    if (problems.length) console.log('\nProblems (nothing is changed while there are any):\n- ' + problems.join('\n- '));
  }
  if (!opt.apply || problems.length) { if (problems.length) process.exitCode = 1; else if (!opt.json) console.log('\nDry run: nothing changed. Apply with: factory.js workspace migrate --apply (on a verified backup)'); return; }
  // apply: rewrite first (in place, before the move), then move, then workspace.json, journal and verification
  const journal = { schema_name: 'workspace-migration', from_layout: 1, to_layout: 2, at: new Date().toISOString(), root: ROOT, target: TARGET, moves: M, knowledge_moves: K.map(([a, b]) => [rel(a), rel(b)]), concepts: C.map(c => ({ from: rel(c.from), to: c.to, state: c.state })), rewritten: R.map(x => ({ file: rel(x.f), values: x.hits })), customer_worlds: CWP.map(p => ({ file: p.file, before: p.before, after: p.entries.length, unresolved: p.unresolved })) };
  fs.mkdirSync(path.join(TARGET, '_migration'), { recursive: true });
  const jf = path.join(TARGET, '_migration', 'journal-' + today() + '.json');
  fs.writeFileSync(jf, JSON.stringify(journal, null, 1) + '\n');
  for (const c of C) if (c.state === 'copy') { fs.mkdirSync(path.dirname(c.to), { recursive: true }); fs.copyFileSync(c.from, c.to); }
  for (const x of R) fs.writeFileSync(x.f, x.text);
  for (const p of CWP) fs.copyFileSync(PATHS.customers(p.slug, 'world.json'), path.join(TARGET, '_migration', p.slug + '.world.v1.json'));   // v1 kept
  applyCustomerWorlds(CWP);
  for (const [a, b] of M) { fs.mkdirSync(path.dirname(path.join(ROOT, b)), { recursive: true }); fs.renameSync(path.join(ROOT, a), path.join(ROOT, b)); }
  if (TO()) require('../platform/metrics.js').retarget(TARGET);
  for (const [a, b] of K) { fs.mkdirSync(path.dirname(b), { recursive: true }); try { fs.renameSync(a, b); } catch (e) { fs.cpSync(a, b, { recursive: true }); fs.rmSync(a, { recursive: true, force: true }); } }
  if (K.length && fs.existsSync(PATHS.engine('knowledge-updates')) && !fs.readdirSync(PATHS.engine('knowledge-updates')).length) fs.rmdirSync(PATHS.engine('knowledge-updates'));
  // legacy folders the moves left empty are removed; files that are not items stay where they are and are reported
  const left = [], prune = d => { if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) prune(p); else left.push(rel(p)); }
    if (!fs.readdirSync(d).length) fs.rmdirSync(d); };
  for (const top of ['recordings', 'references', 'outputs', 'customers']) prune(path.join(ROOT, top));
  if (left.length) console.log('\nLeft in place (not items; review and remove after acceptance): ' + left.join(', '));
  fs.writeFileSync(path.join(TARGET, 'workspace.json'), JSON.stringify({ schema_name: 'factory-workspace', schema_version: '1', layout: 2, migrated_at: journal.at, journal: path.relative(TARGET, jf).replace(/\\/g, '/') }, null, 2) + '\n');
  if (path.resolve(ROOT) === path.resolve(PATHS.ENGINE)) for (const f of ['workspace.json']) fs.rmSync(path.join(ROOT, f), { force: true });
  console.log('\nApplied. Journal: ' + rel(jf) + '. Verify with: factory.js doctor');
}


// ---- init: a new, empty layout 2 workspace ----
const LAYOUT2_DIRS = ['inbox/demos', 'inbox/guides', 'inbox/knowledge', 'library/recordings/demos', 'library/recordings/guides', 'library/references/demos', 'library/references/guides', 'library/worlds', 'experiences', 'archive'];
function environment() {
  const OS = require('../platform/os.js'), KE = require('../platform/ecosystems.js').engines()[0], kb = KE && readJSON(path.join(KE.dir, 'manifest.json'));   // knowledge/ecosystems.json
  const major = +process.versions.node.split('.')[0], NODE_MIN = +(/\d+/.exec(readJSON(path.join(PATHS.ENGINE, 'package.json'))?.engines?.node || '24') || [24])[0];   // package.json engines
  return [
    { check: 'Node.js', ok: major >= NODE_MIN, detail: process.versions.node + (major >= NODE_MIN ? '' : ' (' + NODE_MIN + ' or newer needed)') },
    { check: 'Chromium (screen evidence, browser checks)', ok: !!OS.chrome(), detail: OS.chrome() || 'not found: npx playwright install chromium' },
    { check: 'Knowledge Engine (optional)', ok: true, detail: !kb ? 'not installed (optional)' : !fs.existsSync(path.join(KE.dir, 'index', 'docrag.sqlite')) ? 'index not installed (optional: a knowledge package via factory.js knowledge, see docs/user/INSTALL.md)' : 'generation ' + (kb.index && kb.index.generation) },
  ];
}
function init() {
  const dir = path.resolve(pos[0] || ROOT), wf = path.join(dir, 'workspace.json');
  if (fs.existsSync(wf)) die(dir + ' is already a workspace (' + wf + ')');
  const legacy = ['recordings', 'references', 'outputs'].filter(d => fs.existsSync(path.join(dir, d)));
  if (legacy.length) die(dir + ' holds a layout 1 workspace (' + legacy.join(', ') + '): migrate it with factory.js workspace migrate');
  for (const d of LAYOUT2_DIRS) fs.mkdirSync(path.join(dir, ...d.split('/')), { recursive: true });
  fs.writeFileSync(wf, JSON.stringify({ schema_name: 'factory-workspace', schema_version: '1', layout: 2, created_at: new Date().toISOString() }, null, 2) + '\n');
  if (opt.use) fs.writeFileSync(PATHS.engine('factory.local.json'), JSON.stringify({ workspace: dir }, null, 2) + '\n');
  console.log('Workspace created: ' + dir + ' (layout 2)');
  for (const e of environment()) console.log((e.ok ? '  ok   ' : '  MISSING ') + e.check + ': ' + e.detail);
  if (path.resolve(dir) !== path.resolve(ROOT) && !opt.use) console.log('Use it with: set FACTORY_WORKSPACE=' + dir + '   (or: factory.js init "' + dir + '" --use, which records it in factory.local.json)');
}

// ---- doctor: is the workspace sound? ----
function storedValues(dir, out = []) {
  for (const f of jsonFiles(dir)) {
    if (path.basename(f) === 'manifest.json') continue;   // item manifests: checked by their own section
    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { out.push({ f, bad: 'unreadable JSON: ' + e.message }); continue; }
    (function walk(v) { if (typeof v === 'string') { if (PATHS.isId(v) || toId(v)) out.push({ f, v }); } else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(j);
  }
  return out;
}
function doctor() {
  const E = [], W = [], I = [];
  I.push('engine: ' + PATHS.ENGINE, 'workspace: ' + ROOT + ' (layout ' + PATHS.LAYOUT + ')');
  const content = ['recordings', 'references', 'outputs', 'customers'].some(x => fs.existsSync(path.join(ROOT, x)));
  if (PATHS.LAYOUT === 1 && !content && ROOT === PATHS.ENGINE) W.push('no workspace set: the installation folder holds no content. Create one with factory.js init <folder> --use, or set FACTORY_WORKSPACE');
  else if (PATHS.LAYOUT === 1) W.push('layout 1 (before Phase 2A-4): factory.js workspace migrate shows the move to the lifecycle layout (workspace/)');
  for (const e of environment()) (e.ok ? I : E).push(e.check + ': ' + e.detail);
  // stored references resolve (ids and legacy paths; "@revision" is compared by the commands that use it)
  let n = 0;
  for (const root of PATHS.contentRoots()) for (const x of storedValues(root)) {
    if (x.bad) { E.push(rel(x.f) + ': ' + x.bad); continue; }
    n++; let t; try { t = PATHS.resolveStored(x.v.replace(/@[^#]*/, '')); } catch (e) { E.push(rel(x.f) + ': ' + x.v + ': ' + e.message); continue; }
    if (!fs.existsSync(t)) (x.f.includes(path.sep + 'history' + path.sep) ? W : E).push(rel(x.f) + ': ' + x.v + ' does not resolve (' + rel(t) + ')');
  }
  I.push(n + ' stored reference(s) checked');
  // recordings meet the recording contract
  const REC = require('../capture/recording.js');
  for (const k of PATHS.KINDS) for (const id of lsDirs(PATHS.recordings(k))) { const v = REC.validate(PATHS.recordings(k, id)); for (const e of v.E) E.push('recording ' + k + '/' + id + ': ' + e); }
  // item manifests (docs/contracts/workspace.md): present, of this folder, their required items in this workspace
  const MF = require('../library/manifest.js'), items = [];
  for (const k of PATHS.KINDS) { for (const id of lsDirs(PATHS.references(k))) items.push(PATHS.references(k, id));
    for (const o of PATHS.owners(k)) for (const id of lsDirs(o.dir)) items.push(path.join(o.dir, id)); }
  let missing = 0, fixed = 0;
  for (const d of items) {
    if (opt.fix) { const before = fs.existsSync(path.join(d, 'manifest.json')) ? fs.readFileSync(path.join(d, 'manifest.json'), 'utf8') : null;
      if (MF.write(d) && before !== fs.readFileSync(path.join(d, 'manifest.json'), 'utf8')) fixed++; }
    const v = MF.check(d);
    for (const e of v.E) E.push(rel(d) + ': ' + e);
    for (const w of v.W) if (/^no manifest.json/.test(w)) missing++; else W.push(rel(d) + ': ' + w);
  }
  I.push(items.length + ' item manifest(s) checked' + (fixed ? ', ' + fixed + ' written' : ''));
  if (missing) W.push(missing + ' item(s) without manifest.json (written by their next build; factory.js doctor --fix writes them now)');
  // customer worlds key translations by business identity (v2, Phase 2A-5)
  const WD = require('../content/world.js');
  for (const c of PATHS.customerSlugs()) { const cw = WD.customer(c); if (cw.v1 && cw.entries.length) W.push('customer world ' + c + ': v1 (translations without business identity; known by text only): factory.js workspace migrate upgrades it'); }
  // product concepts are sound and hold no customer data
  const C = require('../knowledge/concepts.js');
  for (const p of lsDirs(PATHS.knowledge())) { const v = C.check(p); for (const e of v.E) E.push('concepts ' + p + ': ' + e); for (const w of v.W) W.push('concepts ' + p + ': ' + w); }
  if (opt.json) { console.log(JSON.stringify({ ok: !E.length, errors: E, warnings: W, info: I }, null, 1)); }
  else {
    console.log('Workspace check\n- ' + I.join('\n- '));
    if (W.length) console.log('\nWarnings:\n- ' + W.join('\n- '));
    console.log(E.length ? '\nProblems:\n- ' + E.join('\n- ') : '\nNo problems found.');
  }
  if (E.length) process.exitCode = 1;
}
function workspace() {
  if (pos[0] !== 'migrate') die('usage: factory.js workspace migrate [--apply] [--json]   (layout 1 → 2; without --apply a dry run)');
  migrate();
}

module.exports = { commands: { init, doctor, workspace }, moves, conceptCopies, planRewrites, toId, migrate, LAYOUT2_DIRS };
