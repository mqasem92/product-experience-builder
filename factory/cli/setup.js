'use strict';
/**
 * Factory CLI: installation, workspace setup and migration (Phase 2A-4).
 *   setup                           after cloning or updating: Playwright and its Chromium, the workspace, the knowledge runtime and its model
 *                                   (optional: needs uv), then the knowledge packages waiting in the inbox
 *   init [<folder>]                 a new empty workspace (layout 3) at <folder> (default: the current workspace if empty);
 *                                   checks Node, Chromium and the optional Knowledge Bases
 *   doctor [--fix] [--json]         checks the workspace: layout, stored references resolve, manifests, recordings;
 *                                   --fix writes missing or outdated item manifests (nothing else)
 *   workspace migrate [--apply | --undo]   layout 2 → layout 3 (library and experiences by product; needs every recording's confirmed
 *                                   products): moves only, all or none, with a journal that --undo reverses; layout 1 → layout 2 (lifecycle: workspace/ with inbox, library, experiences; logical ids) and customer worlds v1 → v2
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

// ---- layout 2 → 3: library and experiences by product (docs/contracts/workspace.md). Folders move, nothing inside them changes. ----
const PRODUCTS_JOURNAL = 'journal-products.json';
function byProduct() {
  const P = require('../library/products.js'), { moves: M, problems } = P.misplaced(), wf = path.join(ROOT, 'workspace.json'), jf = path.join(ROOT, '_migration', PRODUCTS_JOURNAL);
  if (opt.json) console.log(JSON.stringify({ workspace: ROOT, from_layout: 2, to_layout: 3, moves: M, problems }, null, 1));
  else {
    console.log('Workspace migration layout 2 → 3, by product (' + (opt.apply ? 'APPLY' : 'dry run') + '): ' + ROOT + '\n\nMoves (' + M.length + '; nothing inside a folder changes):');
    for (const [a, b] of M) console.log('  ' + a + '  →  ' + b);
    if (problems.length) console.log('\nProblems (nothing is changed while there are any):\n- ' + problems.join('\n- '));
  }
  if (problems.length) { process.exitCode = 1; return; }
  if (!opt.apply) { if (!opt.json) console.log('\nDry run: nothing changed. Apply with: factory.js workspace migrate --apply (on a verified backup; --undo reverses it)'); return; }
  const before = fs.existsSync(wf) ? fs.readFileSync(wf, 'utf8') : null;
  fs.mkdirSync(path.dirname(jf), { recursive: true });
  fs.writeFileSync(jf, JSON.stringify({ schema_name: 'workspace-migration', from_layout: 2, to_layout: 3, at: new Date().toISOString(), workspace_json: before, moves: M }, null, 1) + '\n');   // before the first move
  try { P.move(M); } catch (e) { fs.rmSync(jf, { force: true }); die(e.message); }
  fs.writeFileSync(wf, JSON.stringify({ ...(before ? JSON.parse(before) : { schema_name: 'factory-workspace', schema_version: '1' }), layout: 3, migrated_at: new Date().toISOString(), journal: '_migration/' + PRODUCTS_JOURNAL }, null, 2) + '\n');
  if (!opt.json) console.log('\nApplied. Journal: ' + rel(jf) + '. Now run factory.js doctor --fix (refreshes the manifests); to reverse: factory.js workspace migrate --undo');
}
function undoByProduct() {
  const jf = path.join(ROOT, '_migration', PRODUCTS_JOURNAL), j = readJSON(jf); if (!j) die('no migration by product to reverse (' + rel(jf) + ')');
  const here = p => fs.existsSync(path.join(ROOT, ...p.split('/')));
  const changed = j.moves.filter(([a, b]) => !here(b) && !here(a)); if (changed.length) die('cannot reverse, these items moved again since: ' + changed.map(m => m[1]).join(', '));
  const known = new Set(j.moves.map(m => m[1])), later = [...PATHS.KINDS.flatMap(k => ['recordings', 'references'].flatMap(s => PATHS.ids(s, k).map(id => PATHS.relPath(PATHS[s](k, id))))), ...PATHS.worldIds().map(r => PATHS.relPath(PATHS.worlds(r))), ...PATHS.KINDS.flatMap(k => PATHS.owners(k).flatMap(o => lsDirs(o.dir).map(id => PATHS.relPath(path.join(o.dir, id)))))].filter(p => !known.has(p));
  if (later.length) die('cannot reverse, these items were created since the migration: ' + later.join(', '));
  require('../library/products.js').move(j.moves.filter(([, b]) => here(b)).map(([a, b]) => [b, a]));
  const wf = path.join(ROOT, 'workspace.json'); if (j.workspace_json) fs.writeFileSync(wf, j.workspace_json); else fs.writeFileSync(wf, JSON.stringify({ schema_name: 'factory-workspace', schema_version: '1', layout: 2 }, null, 2) + '\n');
  fs.rmSync(jf); console.log('Reversed: ' + j.moves.length + ' folder(s) are back in layout 2.');
}

function migrate() {
  if (opt.undo) return undoByProduct();
  if (PATHS.LAYOUT === 2 && !customerWorldPlan().length) return byProduct();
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


// ---- init: a new, empty workspace (a product's folders come with its first recording) ----
const DIRS = ['inbox/demos', 'inbox/guides', 'inbox/knowledge', 'inbox/bundles', 'library', 'experiences', 'archive'];
function environment() {
  const OS = require('../platform/os.js'), state = require('./knowledge.js').kbState();
  const major = +process.versions.node.split('.')[0], NODE_MIN = +(/\d+/.exec(readJSON(path.join(PATHS.ENGINE, 'package.json'))?.engines?.node || '24') || [24])[0];   // package.json engines
  return [
    { check: 'Node.js', ok: major >= NODE_MIN, detail: process.versions.node + (major >= NODE_MIN ? '' : ' (' + NODE_MIN + ' or newer needed)') },
    { check: 'Chromium (screen evidence, browser checks)', ok: !!OS.chrome(), detail: OS.chrome() || 'not found: npx playwright install chromium' },
    { check: 'Knowledge Bases (optional)', ok: true, detail: state || 'none installed (docs/user/INSTALL.md)' },
  ];
}
// ---- setup: everything a fresh clone (or a new version) needs; safe to repeat. Downloads only what is missing ----
function setup() {
  const { execFileSync, execSync } = require('child_process'), RT = require('../platform/knowledge.js'), EN = (...p) => path.join(PATHS.ENGINE, ...p);
  const run = (cmd, args, o = {}) => execFileSync(cmd, args, { cwd: PATHS.ENGINE, stdio: 'inherit', ...o });
  const want = readJSON(EN('package.json')).devDependencies.playwright;
  if ((readJSON(EN('node_modules', 'playwright', 'package.json')) || {}).version !== want) {
    console.log('Installing Playwright …');
    // the npm that came with this Node.js, also when PATH does not have it yet (Node.js installed during the same session: guided setup)
    const bin = path.dirname(process.execPath), cli = [path.join(bin, 'node_modules', 'npm', 'bin', 'npm-cli.js'), path.join(bin, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')].find(f => fs.existsSync(f));
    if (cli) run(process.execPath, [cli, 'ci']); else execSync('npm ci', { cwd: PATHS.ENGINE, stdio: 'inherit' });
  }
  console.log('Checking Chromium …'); run(process.execPath, [EN('node_modules', 'playwright', 'cli.js'), 'install', 'chromium']);
  console.log('Setting up the knowledge runtime (optional) …');
  try {
    run('uv', ['sync', '--quiet', '--frozen', '--project', RT.DIR]);
    const m = RT.kb(['fetch-model']); if (m.code !== 0) throw new Error(m.err);
  } catch (e) {
    process.exitCode = 1;
    console.error(e.code === 'ENOENT' ? '  uv is not installed (https://docs.astral.sh/uv/). Everything else works without it; with it, run setup again for local product documentation.'
      : '  The knowledge runtime is not ready: ' + e.message + '\n  Everything else works without it. If Claude Code is open, close it and run setup again.');
  }
  if (PATHS.LAYOUT === 3) structure(ROOT);   // a fresh clone has only its inbox folders
  if (PATHS.LAYOUT === 1 && !['recordings', 'references', 'outputs'].some(d => fs.existsSync(path.join(ROOT, d)))) init();
  else for (const e of environment()) console.log((e.ok ? '  ok   ' : '  MISSING ') + e.check + ': ' + e.detail);
  console.log('');
  require('./bundles.js').sync();
}
// the folders of a workspace and its workspace.json (what exists stays as it is)
function structure(dir) {
  for (const d of DIRS) fs.mkdirSync(path.join(dir, ...d.split('/')), { recursive: true });
  const wf = path.join(dir, 'workspace.json'); if (!fs.existsSync(wf)) fs.writeFileSync(wf, JSON.stringify({ schema_name: 'factory-workspace', schema_version: '1', layout: 3, created_at: new Date().toISOString() }, null, 2) + '\n');
}
function init() {
  const dir = path.resolve(pos[0] || ROOT), wf = path.join(dir, 'workspace.json');
  if (fs.existsSync(wf)) die(dir + ' is already a workspace (' + wf + ')');
  const legacy = ['recordings', 'references', 'outputs'].filter(d => fs.existsSync(path.join(dir, d)));
  if (legacy.length) die(dir + ' holds a layout 1 workspace (' + legacy.join(', ') + '): migrate it with factory.js workspace migrate');
  structure(dir);
  if (opt.use) fs.writeFileSync(PATHS.engine('factory.local.json'), JSON.stringify({ ...(readJSON(PATHS.engine('factory.local.json')) || {}), workspace: dir }, null, 2) + '\n');   // other machine-local choices (Capture) stay
  console.log('Workspace created: ' + dir + ' (layout 3)');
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
function health() {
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
    // an experience that keeps its own copy of a replaced or removed reference resolves it there (D-P29)
    let own = path.dirname(x.f); while (own.length > ROOT.length && !fs.existsSync(path.join(own, '_internal', 'retained.json'))) own = path.dirname(own);
    n++; let t; try { t = own.length > ROOT.length ? PATHS.within(own, () => PATHS.resolveStored(x.v.replace(/@[^#]*/, ''))) : PATHS.resolveStored(x.v.replace(/@[^#]*/, '')); } catch (e) { E.push(rel(x.f) + ': ' + x.v + ': ' + e.message); continue; }
    if (!fs.existsSync(t)) (x.f.includes(path.sep + 'history' + path.sep) ? W : E).push(rel(x.f) + ': ' + x.v + ' does not resolve (' + rel(t) + ')');
  }
  I.push(n + ' stored reference(s) checked');
  // recordings meet the recording contract
  const REC = require('../capture/recording.js');
  for (const k of PATHS.KINDS) for (const id of PATHS.ids('recordings', k)) { const v = REC.validate(PATHS.recordings(k, id)); for (const e of v.E) E.push('recording ' + k + '/' + id + ': ' + e); }
  // every recording's products are confirmed and every item sits in its product's folder (library/products.js)
  if (PATHS.LAYOUT === 2) W.push('layout 2 (before the product folders): factory.js workspace migrate shows the move');
  if (PATHS.LAYOUT === 3) {
    const { moves: M, problems } = require('../library/products.js').misplaced(); W.push(...problems);
    for (const [a, b] of M) W.push(a + ' belongs in ' + b + ' (its recording was classified differently): factory.js recording classify moves it');
    const seen = new Map(), dup = (key, d) => { if (seen.has(key)) E.push(key + ' exists twice: ' + seen.get(key) + ' and ' + d); seen.set(key, d); };
    for (const p of lsDirs(path.join(ROOT, 'library'))) { for (const s of ['recordings', 'references']) for (const k of PATHS.KINDS) for (const id of lsDirs(path.join(ROOT, 'library', p, s, k))) dup(s + '/' + k + '/' + id, 'library/' + p); for (const id of lsDirs(path.join(ROOT, 'library', p, 'worlds'))) dup('worlds/' + id, 'library/' + p); }
    for (const k of PATHS.KINDS) for (const o of PATHS.owners(k)) for (const id of lsDirs(o.dir)) dup('experiences/' + o.owner + ' ' + k + '/' + id, rel(o.dir));
  }
  // item manifests (docs/contracts/workspace.md): present, of this folder, their required items in this workspace
  const MF = require('../library/manifest.js'), items = [];
  for (const k of PATHS.KINDS) { for (const id of PATHS.ids('references', k)) items.push(PATHS.references(k, id));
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
  // findings kept with an item (product-docs.md) come from the Knowledge Bases of its own products
  const PR = require('../library/products.js'), ECO = require('../platform/ecosystems.js');
  const kept = PATHS.KINDS.flatMap(k => [...['recordings', 'references'].flatMap(s => PATHS.ids(s, k).map(id => PATHS[s](k, id))), ...PATHS.owners(k).flatMap(o => lsDirs(o.dir).map(n => path.join(o.dir, n)))]);
  for (const d of kept) for (const sub of ['intelligence', 'customer']) {
    const f = PATHS.internal(d, sub, 'product-docs.md'); if (!fs.existsSync(f)) continue;
    const own = ECO.knowledgeBases(PR.of(d)), other = [...new Set([...fs.readFileSync(f, 'utf8').matchAll(/\b([a-z0-9-]+):[0-9a-f]{10}-[0-9a-f]{12}\b/g)].map(m => m[1]))].filter(x => !own.includes(x));
    if (other.length) E.push(rel(f) + ': findings from another product\'s Knowledge Base (' + other.join(', ') + '): remove them and what they support (PRODUCT-DOCS.md 6)');
  }
  const C = require('../knowledge/concepts.js'), kbs = require('../platform/knowledge.js').status();
  for (const s of kbs) for (const x of s.problems) E.push('Knowledge Base ' + s.id + ': ' + x);
  for (const p of PATHS.conceptProducts()) { const v = C.check(p, kbs); for (const e of v.E) E.push('concepts ' + p + ': ' + e); for (const w of v.W) W.push('concepts ' + p + ': ' + w); }
  // the registry's services were reviewed against a version of each installed Knowledge Base of their ecosystem (docs/contracts/ecosystems.md, Maintenance)
  for (const e of ECO.list().filter(x => !x.local)) for (const id of ECO.knowledgeBases([{ id: e.id }])) {
    const now = kbs.find(s => s.id === id), r = (e.services_reviewed || {})[id];
    if (now && (!r || now.version > r.version)) W.push('for the maintainer (nothing to do for your work): registry ' + e.id + ': its services were ' + (r ? 'reviewed against version ' + r.version : 'never reviewed against') + ' of the Knowledge Base ' + id + '; version ' + now.version + ' is installed: review the registry for new, renamed or retired products (docs/contracts/ecosystems.md, Maintenance)');
  }
  // experiences that keep a retained reference (library/bundle.js) have it
  for (const d of require('../library/bundle.js').keeping(true)) for (const [id, p] of Object.entries(PATHS.retainedOf(d) || {})) if (!fs.existsSync(path.join(ROOT, p))) E.push(rel(d) + ': its retained ' + id + ' is missing (' + p + ')');
  return { errors: E, warnings: W, info: I };
}
// ---- doctor --summary: what is ready, what the workspace holds, what is waiting and what can be made. Fast and read-only: folder listings and
// small files only (no manifest scan, no knowledge runtime, no network), for a first start or a returning user (docs/user/USER-GUIDE.md section 0) ----
// the Builder's version: the newest dated entry of CHANGES.md (the user-facing changelog) and, in a Git clone, the commit
function version() {
  const t = fs.existsSync(path.join(PATHS.ENGINE, 'CHANGES.md')) ? fs.readFileSync(path.join(PATHS.ENGINE, 'CHANGES.md'), 'utf8') : '', m = /^## (\d{4}-\d{2}-\d{2}(?:\.\d+)?)\b[:\s-]*(.*)$/m.exec(t);
  let commit = null;
  if (fs.existsSync(path.join(PATHS.ENGINE, '.git'))) try { commit = require('child_process').execFileSync('git', ['-C', PATHS.ENGINE, 'log', '-1', '--format=%h %cs'], { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null; } catch { /* no git: the changelog date is enough */ }
  return { version: m ? m[1] : null, title: m ? m[2].trim() : null, commit };
}
// the Product Experience Capture version of the newest recording (its manifest's `recorder`), read without loading the recording
function captureSeen() {
  const ZIP = require('../platform/zip.js'), files = [];
  const add = d => { if (fs.existsSync(d)) for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isFile() && /\.pxcap$/i.test(e.name)) files.push(p); else if (e.isDirectory()) for (const f of lsFiles(p).filter(x => /\.pxcap$/i.test(x))) files.push(path.join(p, f)); } };
  for (const k of PATHS.KINDS) { add(PATHS.inbox(k)); for (const id of PATHS.ids('recordings', k)) add(path.join(PATHS.recordings(k, id), 'original')); }
  const newest = files.map(f => ({ f, t: fs.statSync(f).mtimeMs })).sort((a, b) => b.t - a.t)[0];
  if (!newest) return null;
  try { const r = JSON.parse(ZIP.entry(newest.f, 'manifest.json')).recorder || {}; return r.version ? { version: String(r.version), browser: r.browser || null } : null; } catch { return null; }
}
function summary() {
  const OS = require('../platform/os.js'), RT = require('../platform/knowledge.js'), EN = (...p) => path.join(PATHS.ENGINE, ...p);
  const major = +process.versions.node.split('.')[0], NODE_MIN = +(/\d+/.exec(readJSON(EN('package.json'))?.engines?.node || '24') || [24])[0];
  const want = readJSON(EN('package.json')).devDependencies.playwright, have = (readJSON(EN('node_modules', 'playwright', 'package.json')) || {}).version;
  const bases = RT.installed().map(id => ({ id, title: (readJSON(path.join(RT.home(), id, 'kb.json')) || {}).title || id, version: (readJSON(path.join(RT.home(), id, 'current.json')) || {}).version || null }));
  const setup = { node: { ok: major >= NODE_MIN, version: process.versions.node, needs: NODE_MIN }, browser_engine: !!OS.chrome() && have === want, knowledge_runtime: RT.ready(), knowledge_bases: bases };
  const count = (kind) => PATHS.owners(kind).reduce((n, o) => n + lsDirs(o.dir).length, 0);
  const outputs = [...PATHS.KINDS.flatMap(k => PATHS.owners(k).flatMap(o => lsDirs(o.dir).map(id => ({ kind: k === 'demos' ? 'demo' : 'guide', context: o.owner, id, file: path.join(o.dir, id, k === 'demos' ? 'demo.html' : 'guide.html') })))),
    ...PATHS.playbookOwners().flatMap(o => lsDirs(o.dir).map(id => ({ kind: 'playbook', context: o.owner, id, file: path.join(o.dir, id, 'playbook.html') })))].filter(x => fs.existsSync(x.file));
  const recent = outputs.map(x => ({ ...x, t: fs.statSync(x.file).mtimeMs })).sort((a, b) => b.t - a.t).slice(0, 3).map(x => ({ kind: x.kind, context: x.context, name: x.id, file: rel(x.file), built: new Date(x.t).toISOString().slice(0, 10) }));
  const bundles = Object.entries((readJSON(path.join(ROOT, 'library', 'bundles.json')) || {}).bundles || {}).map(([id, b]) => ({ id, title: b.title || id, version: b.version }));
  const waiting = { recordings: PATHS.KINDS.reduce((n, k) => n + (fs.existsSync(PATHS.inbox(k)) ? fs.readdirSync(PATHS.inbox(k), { withFileTypes: true }).filter(e => (e.isFile() && /\.pxcap$/i.test(e.name)) || (e.isDirectory() && lsFiles(path.join(PATHS.inbox(k), e.name)).some(f => /\.pxcap$/i.test(f)))).length : 0), 0),
    bundles: lsFiles(PATHS.bundleInbox()).filter(f => /\.pxbundle$/i.test(f)).length, knowledge_packages: lsFiles(PATHS.knowledgeInbox()).filter(f => /\.kb\.zip$/i.test(f)).length };
  const content = { demo_references: PATHS.ids('references', 'demos').length, guide_references: PATHS.ids('references', 'guides').length, demo_recordings: PATHS.ids('recordings', 'demos').length, guide_recordings: PATHS.ids('recordings', 'guides').length,
    demos: count('demos'), guides: count('guides'), playbooks: PATHS.playbookOwners().reduce((n, o) => n + lsDirs(o.dir).length, 0), bundles };
  const methodologies = require('../knowledge/methodology.js').list().map(m => m.id);
  const can = [];
  if (content.demo_references) can.push(content.demo_references + ' Reference Demo(s), reusable and ready to explore as they are, or tailored into a Presales Demo for a customer, an industry, a use case or a product');
  if (content.guide_references) can.push('Interactive Guides, alone or combined, generic or for a customer, from ' + content.guide_references + ' Guide Reference(s)');
  if (methodologies.length) can.push('Implementation Playbooks (' + methodologies.join(', ') + ')');
  if (bases.length) can.push('Answers to product questions from the official documentation in the installed Knowledge Bases (' + bases.map(b => b.title).join(', ') + '), no recording needed');
  can.push('New references from a recording of Product Experience Capture');
  const next = [];
  if (!setup.node.ok) next.push('Install Node.js ' + NODE_MIN + ' or newer');
  if (!setup.browser_engine) next.push('Finish the installation: node factory/factory.js setup');
  if (waiting.bundles || waiting.knowledge_packages) next.push('Install what is waiting in the inbox (sync): ' + [waiting.bundles && waiting.bundles + ' bundle(s)', waiting.knowledge_packages && waiting.knowledge_packages + ' knowledge package(s)'].filter(Boolean).join(', '));
  if (waiting.recordings) next.push('Process ' + waiting.recordings + ' recording(s) waiting in the inbox');
  if (!content.demo_references && !content.guide_references && !content.guide_recordings && !waiting.recordings && !waiting.bundles) next.push('Get content: say "Get started" for the published Reference Bundles, or make a new recording');
  // a newer version, from the cached update check (factory/update/check.js; no network here)
  const st = readJSON(EN('.update-state.json')) || {}, upd = st.ok && st.behind && (st.new_entries || []).length ? { version: st.new_entries[0].version, title: st.new_entries[0].title, checked: (st.checked_at || '').slice(0, 10) } : null;
  if (upd) next.push('Update the Builder to ' + upd.version + ' (' + upd.title + '): node factory/factory.js update');
  if (!bases.length) next.push(setup.knowledge_runtime ? 'Optional: install a Knowledge Package for official product documentation' : 'Optional: official product documentation needs the knowledge runtime (uv, then setup)');
  return { builder: { ...version(), update: upd }, workspace: { folder: ROOT, layout: PATHS.LAYOUT }, setup, content, waiting, capture: captureSeen(), recent, can_make: can, next,
    ready: setup.node.ok && setup.browser_engine };
}
function printSummary(s) {
  const L = [];
  L.push('Product Experience Builder ' + (s.builder.version || '(version unknown)') + (s.builder.commit ? ' · commit ' + s.builder.commit : '') + (s.builder.update ? ' · newer version available: ' + s.builder.update.version : ''));
  L.push('Installation: ' + (s.ready ? 'ready' : 'not finished') + ' · Node.js ' + s.setup.node.version + ' · browser engine ' + (s.setup.browser_engine ? 'ready' : 'missing') + ' · product documentation ' + (s.setup.knowledge_bases.length ? s.setup.knowledge_bases.map(b => b.title + (b.version ? ' v' + b.version : '')).join(', ') : s.setup.knowledge_runtime ? 'none installed' : 'not set up (optional)'));
  L.push('Workspace: ' + s.workspace.folder);
  const c = s.content; L.push('Library: ' + c.demo_references + ' Reference Demo(s), ' + c.guide_references + ' Guide Reference(s), ' + (c.demo_recordings + c.guide_recordings) + ' recording(s)' + (c.bundles.length ? '; bundles: ' + c.bundles.map(b => b.title + ' v' + b.version).join(', ') : ''));
  L.push('Made here: ' + c.demos + ' demo(s), ' + c.guides + ' guide(s), ' + c.playbooks + ' playbook(s)' + (s.recent.length ? '; latest: ' + s.recent.map(r => r.name + ' (' + r.kind + ', ' + r.built + ')').join(', ') : ''));
  const w = s.waiting; if (w.recordings + w.bundles + w.knowledge_packages) L.push('Waiting in the inbox: ' + [w.recordings && w.recordings + ' recording(s)', w.bundles && w.bundles + ' bundle(s)', w.knowledge_packages && w.knowledge_packages + ' knowledge package(s)'].filter(Boolean).join(', '));
  if (s.capture) L.push('Newest recording made with Product Experience Capture ' + s.capture.version + (s.capture.browser ? ' (' + s.capture.browser + ')' : ''));
  L.push('You can make: ' + s.can_make.join('; '));
  if (s.next.length) L.push('Next: ' + s.next.join('; '));
  console.log(L.join('\n'));
}
function doctor() {
  if (opt.summary) { const s = summary(); if (opt.json) console.log(JSON.stringify(s, null, 1)); else printSummary(s); return; }
  const { errors: E, warnings: W, info: I } = health();
  if (opt.json) { console.log(JSON.stringify({ ok: !E.length, errors: E, warnings: W, info: I }, null, 1)); }
  else {
    console.log('Workspace check\n- ' + I.join('\n- '));
    if (W.length) console.log('\nWarnings:\n- ' + W.join('\n- '));
    console.log(E.length ? '\nProblems:\n- ' + E.join('\n- ') : '\nNo problems found.');
  }
  if (E.length) process.exitCode = 1;
}
function workspace() {
  if (pos[0] !== 'migrate') die('usage: factory.js workspace migrate [--apply | --undo] [--json]   (to the current layout; without --apply a dry run)');
  migrate();
}

module.exports = { commands: { setup, init, doctor, workspace }, captureSeen, summary, health, structure, moves, conceptCopies, planRewrites, toId, migrate };
