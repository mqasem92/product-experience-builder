'use strict';
/**
 * Product Experience Builder: the workspace layout. The only place that knows where content lives.
 *
 * Two roots: ENGINE is the installation (factory/, knowledge/, docs/, tools/); WORKSPACE holds the user content and its
 * caches (.cache/, .metrics/). WORKSPACE is $FACTORY_WORKSPACE, else "workspace" in <ENGINE>/factory.local.json
 * (machine-local, not versioned), else <ENGINE>/workspace/ (the default). An installation from before Phase 2A that keeps
 * its content in the installation folder itself is read there until `workspace migrate` moves it into workspace/.
 * ROOT is the workspace; engine files are reached with engine(...).
 *
 * The workspace states its layout in workspace.json ({ schema_name: 'factory-workspace', layout: 3 }). Layout 3, the default,
 * is lifecycle-oriented and organized by product: inbox/ (incoming), library/<product>/ (reusable), experiences/<context>/
 * (generated deliverables, by product). <product> is a product or platform (an ecosystem id of the registry), or
 * "cross-product" for an item that spans several; services and modules are metadata, never folders. A context is a customer,
 * use case, product overview or learning objective; a customer's context is its slug and holds its reusable profile.
 * Layouts 1 and 2 are still read until `workspace migrate`. Without workspace.json the content decides; none: layout 3.
 *   item                      layout 2 (layout 1: no library/ or experiences/)   layout 3
 *   waiting recordings        inbox/{demos,guides}/                 inbox/{demos,guides}/
 *   knowledge packages        inbox/knowledge/                      inbox/knowledge/
 *   reference bundles                                               inbox/bundles/ (to install), bundles/<product>/, bundles/incoming/
 *   recordings                library/recordings/<kind>/<id>/       library/<product>/recordings/<kind>/<id>/
 *   references                library/references/<kind>/<id>/       library/<product>/references/<kind>/<id>/
 *   recording worlds          library/worlds/<recording>/           library/<product>/worlds/<recording>/
 *   customer profile + world  experiences/<slug>/profile/           experiences/<slug>/profile/
 *   demo outputs              experiences/<context>/demos/<demo>/   experiences/<context>/<product>/demos/<demo>/
 *   guide outputs             experiences/<context>/guides/<guide>/ experiences/<context>/<product>/guides/<guide>/
 *   playbook outputs          experiences/<context>/playbooks/<p>/  experiences/<context>/<product>/playbooks/<playbook>/
 *   archive                   archive/                              archive/
 * Ids are unique across products, so an item is always found by its id alone: the folder is looked up, never part of the id.
 * An id that does not exist yet resolves next to its recording, else to library/_unplaced/ (doctor reports anything there);
 * home(product, …) is where a new item is created.
 * Product knowledge belongs to the installation (both layouts): knowledge/ecosystems.json, knowledge/products/<product>/
 * concepts.json and the installed Knowledge Bases, outside the engine fingerprint. Private
 * applications are registered in the workspace (library/ecosystems.json, their concepts in library/<product>/concepts/).
 *
 * Logical ids name items independently of layout, folder and machine: recording:<kind>/<id>, demo-reference:<id>,
 * guide-reference:<id>, world:<recording>, customer:<slug>, demo-output:<context>/<demo>, guide-output:<context>/<guide>,
 * playbook-output:<context>/<playbook> (an Implementation Playbook: not a recording kind, so not in KINDS; playbooks(), playbookOwners());
 * "#<file>" addresses a file inside the item. store(dir) gives what is stored for an item: its logical id in a layout 2
 * workspace, its workspace-relative path in layout 1 (unchanged); resolveStored() reads both, and legacy layout 1 paths
 * in a layout 2 workspace (compatibility). Every item folder keeps its working files in <item>/_internal/ (internal()).
 */
const path = require('path'), fs = require('fs');

const ENGINE = path.resolve(__dirname, '..', '..'), DEFAULT_WORKSPACE = path.join(ENGINE, 'workspace');
function workspaceRoot() {
  if (process.env.FACTORY_WORKSPACE) return path.resolve(process.env.FACTORY_WORKSPACE);
  const f = path.join(ENGINE, 'factory.local.json');
  if (fs.existsSync(f)) { let c; try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('cannot read ' + f + ': ' + e.message); }
    if (c && c.workspace) return path.resolve(ENGINE, c.workspace); }
  if (fs.existsSync(DEFAULT_WORKSPACE)) return DEFAULT_WORKSPACE;
  // content in the installation folder itself (an installation from before Phase 2A): read there until migrated
  if (['workspace.json', 'recordings', 'references', 'outputs'].some(d => fs.existsSync(path.join(ENGINE, d)))) return ENGINE;
  return DEFAULT_WORKSPACE;
}
const WORKSPACE = workspaceRoot(), ROOT = WORKSPACE;
// Tests never touch a real workspace (L-161): under the test runner, or in a test file run directly, the workspace must be a
// temporary one (factory/test/env.js makes it). One guard here covers every test, even one that omits its setup.
(function testGuard() {
  const main = (require.main && require.main.filename) || '';
  const testing = !!process.env.NODE_TEST_CONTEXT || /\.test\.[cm]?js$/.test(main) || main.split(path.sep).join('/').includes('/factory/test/');
  if (!testing) return;
  const real = p => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
  const inside = (p, dir) => { const r = path.relative(real(dir), real(p)); return r === '' || (!!r && !r.startsWith('..') && !path.isAbsolute(r)); };
  const tmp = require('os').tmpdir(), root = process.env.FACTORY_TEST_ROOT;
  if ((root && inside(WORKSPACE, root)) || inside(WORKSPACE, tmp)) return;
  throw new Error('test isolation: a test resolved the workspace ' + WORKSPACE + ', which is not a temporary test workspace. Run tests with npm test, or load factory/test/env.js first.');
})();
const WORKSPACE_FILE = path.join(WORKSPACE, 'workspace.json');
function layoutOf() {
  if (!fs.existsSync(WORKSPACE_FILE)) return ['recordings', 'references', 'outputs'].some(d => fs.existsSync(path.join(WORKSPACE, d))) ? 1 : ['recordings', 'references'].some(d => fs.existsSync(path.join(WORKSPACE, 'library', d))) ? 2 : 3;
  let w; try { w = JSON.parse(fs.readFileSync(WORKSPACE_FILE, 'utf8')); } catch (e) { throw new Error('cannot read ' + WORKSPACE_FILE + ': ' + e.message); }
  if (w.schema_name !== 'factory-workspace' || ![1, 2, 3].includes(w.layout)) throw new Error(WORKSPACE_FILE + ': unsupported workspace (schema factory-workspace, layout 1 to 3 expected); a newer Factory may be needed');
  return w.layout;
}
const LAYOUT = layoutOf();
const KINDS = ['demos', 'guides'];
const INTERNAL = '_internal';
const STAGES = ['inbox', 'recordings', 'references', 'outputs'];
const LABELS = {
  'recordings/demos': 'Recording', 'recordings/guides': 'Guide recording',
  'references/demos': 'Reference demo', 'references/guides': 'Guide reference',
  'outputs/demos': 'Experience demo', 'outputs/guides': 'Experience guide',
};
const W = (...p) => path.join(ROOT, ...p);
const kindOk = kind => { if (!KINDS.includes(kind)) throw new Error('unknown kind ' + kind); return kind; };
const L2 = LAYOUT >= 2, L3 = LAYOUT === 3;   // L2: the lifecycle layouts
const CROSS = 'cross-product', UNPLACED = '_unplaced', RETAINED = 'retained';   // RETAINED: library/<product>/retained/<tag>/ mirrors library/<product>/
const dirs = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort() : [];
// layout 3: the product folder that holds <...tail>, below library/ or one context of experiences/ (null: none)
// (remembered for the run; forget() after folders moved)
const found = new Map(), forget = () => found.clear();
function productOf(base, ...tail) {
  const k = [base, ...tail].join('|'), at = found.get(k); if (at) return at;
  const p = dirs(base).find(x => fs.existsSync(path.join(base, x, ...tail))) || null; if (p) found.set(k, p); return p;
}
const LIB = W('library');
// retained references (library/bundle.js): an experience whose reference was replaced since keeps using the copy it was made from.
// <experience>/_internal/retained.json names it: { active, items: { <logical id>: <workspace path> } }. within(dir, fn): for that experience only;
// FACTORY_EXPERIENCE: for a whole command (set by factory.js) and the scripts it starts
let kept = null;
function retainedOf(dir) { try { const j = JSON.parse(fs.readFileSync(path.join(dir, INTERNAL, 'retained.json'), 'utf8')); return j.active === false ? null : j.items; } catch (e) { return null; } }
const retained = id => kept && kept[id] ? path.join(ROOT, ...kept[id].split('/')) : null;
function within(dir, fn) { const was = kept; kept = retainedOf(dir) || was; try { return fn(); } finally { kept = was; } }
const keepTo = dir => { kept = retainedOf(dir); found.clear(); };
if (process.env.FACTORY_EXPERIENCE) kept = retainedOf(process.env.FACTORY_EXPERIENCE);
function inProduct(stage, kind, id, p) {
  if (id === undefined) throw new Error('library items are kept by product: use ids(\'' + stage + '\', \'' + kind + '\')');
  const old = stage === 'references' && retained((kind === 'demos' ? 'demo' : 'guide') + '-reference:' + id); if (old) return path.join(old, ...p);
  const at = productOf(LIB, stage, kind, id) || KINDS.map(k => productOf(LIB, 'recordings', k, id)).find(Boolean) || UNPLACED;   // not there yet: next to its recording
  return path.join(LIB, at, stage, kind, id, ...p);
}
function worldDir(rec, p) {
  if (rec === undefined) throw new Error('worlds are kept by product: use worldIds()');
  const old = retained('world:' + rec); if (old) return path.join(old, ...p);
  const at = productOf(LIB, 'worlds', rec) || KINDS.map(k => productOf(LIB, 'recordings', k, rec)).find(Boolean) || KINDS.map(k => productOf(LIB, 'references', k, rec)).find(Boolean) || UNPLACED;   // a reference of the recording (same id) places it when the recording is not here (a bundle)
  return path.join(LIB, at, 'worlds', rec, ...p);
}
// the ids of the library items of a kind, and of the recording worlds (every product)
const ids = (stage, kind) => L3 ? [...new Set(dirs(LIB).flatMap(p => dirs(path.join(LIB, p, stage, kindOk(kind)))))].sort() : dirs(L2 ? W('library', stage, kindOk(kind)) : W(stage, kindOk(kind)));
const worldIds = () => L3 ? [...new Set(dirs(LIB).flatMap(p => dirs(path.join(LIB, p, 'worlds'))))].sort() : dirs(L2 ? W('library', 'worlds') : W('references', 'worlds'));
// where new library items of a product are created
const home = (product, stage, kind) => L3 ? path.join(LIB, product, stage, kindOk(kind)) : stage === 'recordings' ? recordings(kind) : references(kind);

const inbox = (kind, ...p) => W('inbox', kindOk(kind), ...p);
const recordings = (kind, ...p) => L3 ? inProduct('recordings', kindOk(kind), p[0], p.slice(1)) : L2 ? W('library', 'recordings', kindOk(kind), ...p) : W('recordings', kindOk(kind), ...p);
const references = (kind, ...p) => L3 ? inProduct('references', kindOk(kind), p[0], p.slice(1)) : L2 ? W('library', 'references', kindOk(kind), ...p) : W('references', kindOk(kind), ...p);
const worlds = (...p) => L3 ? worldDir(p[0], p.slice(1)) : L2 ? W('library', 'worlds', ...p) : W('references', 'worlds', ...p);
// declared organization scopes of recordings (docs/contracts/identity.md): the only evidence that two recordings share an organization
const organizations = () => L2 ? W('library', 'organizations.json') : W('references', 'organizations.json');
// knowledge packages waiting to be installed (factory.js knowledge)
const knowledgeInbox = (...p) => W('inbox', 'knowledge', ...p);
// reference bundles (docs/contracts/bundle.md): those waiting to be installed; the local collection, by product, and those received for review
const bundleInbox = (...p) => W('inbox', 'bundles', ...p), bundles = (...p) => W('bundles', ...p);
// a customer's reusable profile (customer.json, world.json): layout 2 experiences/<slug>/profile/
const customers = (slug, ...p) => slug === undefined ? W(L2 ? 'experiences' : 'customers') : L2 ? W('experiences', slug, 'profile', ...p) : W('customers', slug, ...p);
// the customers that have a profile (a context of another type, e.g. an industry, has profile/context.json instead: demos/experience.js)
const customerSlugs = () => { const root = customers(); return fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.') && (!L2 || (fs.existsSync(path.join(root, e.name, 'profile')) && !fs.existsSync(path.join(root, e.name, 'profile', 'context.json'))))).map(e => e.name).sort() : []; };
// folder hints for messages, in this workspace's layout
const outputHint = kind => L3 ? 'experiences/<context>/<product>/' + kind + '/<' + (kind === 'demos' ? 'demo' : 'guide') + '>' : kind === 'demos' ? (L2 ? 'experiences/<context>/demos/<demo>' : 'outputs/demos/<customer>/<demo>')
  : (L2 ? 'experiences/<context>/guides/<guide>' : 'outputs/guides/general/<guide> or outputs/guides/<customer>/<guide>');
// outputs(kind, owner, id, ...): an output of an owner (layouts 2 and 3: a context); list them with owners(kind)
function outputs(kind, owner, ...p) {
  kindOk(kind);
  if (!L2) return W('outputs', kind, ...(owner === undefined ? [] : [owner]), ...p);
  if (owner === undefined) throw new Error('layout 2 has no single outputs folder: use owners()');
  if (!L3) return W('experiences', owner, kind, ...p);
  if (p[0] === undefined) throw new Error('outputs are kept by product: use owners()');
  const base = W('experiences', owner);
  return path.join(base, productOf(base, kind, p[0]) || UNPLACED, kind, ...p);
}
// Implementation Playbook outputs (not a recording kind): playbooks(owner, id, ...) finds one by its id in any product folder;
// playbookHome(owner, product) is where a new one is created; playbookOwners() lists the folders that hold them
const PLAYBOOKS = 'playbooks';
function playbooks(owner, id, ...p) {
  if (!L2) return W('outputs', PLAYBOOKS, owner, id, ...p);
  if (!L3) return W('experiences', owner, PLAYBOOKS, id, ...p);
  const base = W('experiences', owner);
  return path.join(base, productOf(base, PLAYBOOKS, id) || UNPLACED, PLAYBOOKS, id, ...p);
}
const playbookHome = (owner, product) => L3 ? W('experiences', owner, product, PLAYBOOKS) : L2 ? W('experiences', owner, PLAYBOOKS) : W('outputs', PLAYBOOKS, owner);
function playbookOwners() {
  const ls = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort() : [];
  if (!L2) return ls(W('outputs', PLAYBOOKS)).map(owner => ({ owner, dir: W('outputs', PLAYBOOKS, owner) }));
  if (L3) return ls(W('experiences')).flatMap(owner => ls(W('experiences', owner)).map(product => ({ owner, product, dir: W('experiences', owner, product, PLAYBOOKS) })).filter(o => o.product !== 'profile' && fs.existsSync(o.dir)));
  return ls(W('experiences')).filter(c => fs.existsSync(W('experiences', c, PLAYBOOKS))).map(owner => ({ owner, dir: W('experiences', owner, PLAYBOOKS) }));
}
// the playbook output a folder is (its context and id), or null
function playbookOf(dir) {
  const r = path.relative(ROOT, path.resolve(dir)).split(path.sep);
  if (L3 && r.length === 5 && r[0] === 'experiences' && r[3] === PLAYBOOKS) return { owner: r[1], product: r[2], id: r[4] };
  if (L2 && !L3 && r.length === 4 && r[0] === 'experiences' && r[2] === PLAYBOOKS) return { owner: r[1], id: r[3] };
  if (!L2 && r.length === 4 && r[0] === 'outputs' && r[1] === PLAYBOOKS) return { owner: r[2], id: r[3] };
  return null;
}

// the folders with outputs of a kind: [{ owner, dir, product? }] (layout 3: one per context and product; layout 2: per context;
// layout 1: owner = customer slug or "general")
function owners(kind) {
  kindOk(kind);
  const ls = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort() : [];
  if (!L2) return ls(W('outputs', kind)).map(owner => ({ owner, dir: W('outputs', kind, owner) }));
  if (L3) return ls(W('experiences')).flatMap(owner => ls(W('experiences', owner)).map(product => ({ owner, product, dir: W('experiences', owner, product, kind) })).filter(o => o.product !== 'profile' && fs.existsSync(o.dir)));
  return ls(W('experiences')).filter(c => fs.existsSync(W('experiences', c, kind))).map(owner => ({ owner, dir: W('experiences', owner, kind) }));
}

// where a folder sits: { stage, kind, label, id, owner, product } (null outside the item folders); id = item folder name
function kindOf(dir) {
  const r = path.relative(ROOT, path.resolve(dir)).split(path.sep);
  if (L3 && r[0] === 'library' && r[2] === RETAINED) r.splice(2, 2);   // a retained reference: the item it is a copy of
  if (r[0] === '..' || path.isAbsolute(r[0])) return null;
  const mk = (stage, kind, id, owner, product) => KINDS.includes(kind) ? { stage, kind, label: LABELS[stage + '/' + kind] || null, ...(id ? { id } : {}), ...(owner ? { owner } : {}), ...(product ? { product } : {}) } : null;
  if (r[0] === 'inbox') return mk('inbox', r[1], r[2]);
  if (!L2) {
    if (!STAGES.includes(r[0])) return null;
    return r[0] === 'outputs' ? mk('outputs', r[1], r[3], r[2]) : mk(r[0], r[1], r[2]);
  }
  if (L3) return r[0] === 'library' && ['recordings', 'references'].includes(r[2]) ? mk(r[2], r[3], r[4], null, r[1])
    : r[0] === 'experiences' && KINDS.includes(r[3]) ? mk('outputs', r[3], r[4], r[1], r[2]) : null;
  if (r[0] === 'library' && (r[1] === 'recordings' || r[1] === 'references')) return mk(r[1], r[2], r[3]);
  if (r[0] === 'experiences' && KINDS.includes(r[2])) return mk('outputs', r[2], r[3], r[1]);
  return null;
}

// ---- logical ids ----
const ID_RE = /^(recording|demo-reference|guide-reference|world|customer|demo-output|guide-output|playbook-output|concepts):([^#@\s]+)(?:@([^#\s]+))?(?:#(.+))?$/;
const isId = s => typeof s === 'string' && ID_RE.test(s);
function idOf(dir) {
  const d = path.resolve(dir), k = kindOf(d);
  if (k && k.id && k.stage === 'recordings') return 'recording:' + k.kind + '/' + k.id;
  if (k && k.id && k.stage === 'references') return (k.kind === 'demos' ? 'demo' : 'guide') + '-reference:' + k.id;
  if (k && k.id && k.stage === 'outputs' && k.owner) return (k.kind === 'demos' ? 'demo' : 'guide') + '-output:' + k.owner + '/' + k.id;
  const pb = playbookOf(d); if (pb) return 'playbook-output:' + pb.owner + '/' + pb.id;
  const w = path.relative(ROOT, d).split(path.sep), n = L3 ? 2 : 1; if (L3 && w[0] === 'library' && w[2] === RETAINED) w.splice(2, 2);   // worlds: library/[<product>/]worlds/<recording>, layout 1 references/worlds/<recording>
  if (w.length === n + 2 && w[0] === (L2 ? 'library' : 'references') && w[n] === 'worlds') return 'world:' + w[n + 1];
  const c = path.relative(customers(), d).split(path.sep);
  if (c[0] && c[0] !== '..' && (L2 ? c.length === 2 && c[1] === 'profile' : c.length === 1)) return 'customer:' + c[0];
  return null;
}
// the folder (or file, with "#file") of a logical id; revision suffixes are ignored here (callers compare them)
function resolveId(id) {
  const m = ID_RE.exec(id); if (!m) throw new Error('not a logical id: ' + id);
  const [, type, name, , file] = m, two = name.split('/');
  const need2 = () => { if (two.length !== 2) throw new Error('logical id ' + id + ' needs <owner>/<name>'); return two; };
  const dir = type === 'recording' ? recordings(need2()[0], two[1])
    : type === 'demo-reference' ? references('demos', name) : type === 'guide-reference' ? references('guides', name)
    : type === 'world' ? worlds(name) : type === 'customer' ? customers(name)
    : type === 'demo-output' ? outputs('demos', need2()[0], two[1]) : type === 'guide-output' ? outputs('guides', need2()[0], two[1])
    : type === 'playbook-output' ? playbooks(need2()[0], two[1])
    : knowledge(name);
  return file ? path.join(dir, ...file.split('/')) : dir;
}
// a layout 1 workspace-relative path → its logical id (with "#file" for a file inside the item); null if none
function legacyId(p) {
  const s = String(p).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, ''), r = s.split('/');
  const rest = (n, id) => r.length > n ? id + '#' + r.slice(n).join('/') : id;
  if (r[0] === 'recordings' && KINDS.includes(r[1]) && r[2]) return rest(3, 'recording:' + r[1] + '/' + r[2]);
  if (r[0] === 'references' && r[1] === 'worlds' && r[2]) return rest(3, 'world:' + r[2]);
  if (r[0] === 'references' && r[1] === 'knowledge' && r[2]) return rest(3, 'concepts:' + r[2]);
  if (r[0] === 'references' && KINDS.includes(r[1]) && r[2]) return rest(3, (r[1] === 'demos' ? 'demo' : 'guide') + '-reference:' + r[2]);
  // a layout 1 generic guide (outputs/guides/general/<g>) becomes its own context in layout 2: guide-output:<g>/<g>
  if (r[0] === 'outputs' && KINDS.includes(r[1]) && r[2] && r[3]) return rest(4, (r[1] === 'demos' ? 'demo' : 'guide') + '-output:' + (r[1] === 'guides' && r[2] === 'general' ? r[3] : r[2]) + '/' + r[3]);
  if (r[0] === 'customers' && r[1]) return rest(2, 'customer:' + r[1]);
  return null;
}
// a logical id → its layout 1 notation ("@revision" and "#file" kept): one canonical notation for content hashes
function legacyPath(id) {
  const m = ID_RE.exec(id); if (!m) return null;
  const [, type, name, rev, file] = m;
  const base = { recording: 'recordings/', 'demo-reference': 'references/demos/', 'guide-reference': 'references/guides/', world: 'references/worlds/',
    customer: 'customers/', 'demo-output': 'outputs/demos/', 'guide-output': 'outputs/guides/', 'playbook-output': 'outputs/playbooks/', concepts: 'references/knowledge/' }[type] + name;
  return base + (file ? '/' + file : '') + (rev ? '@' + rev : '');
}
// the text of a JSON file with every stored logical id written in layout 1 notation (unchanged bytes when it has none)
const ID_TOKEN = /"((?:recording|demo-reference|guide-reference|world|customer|demo-output|guide-output|playbook-output|concepts):[^"\\]*)"/g;
const HAS_ID = new RegExp(ID_TOKEN.source);
const canonicalText = buf => { const t = buf.toString('utf8'); return HAS_ID.test(t) ? t.replace(ID_TOKEN, (m, s) => isId(s) ? JSON.stringify(legacyPath(s)) : m) : buf; };
// what is stored for an item (pins, requests, history): the logical id (layout 2) or the relative path (layout 1)
const relPath = dir => path.relative(ROOT, path.resolve(dir)).split(path.sep).join('/');
const store = dir => (L2 && idOf(dir)) || relPath(dir);
function resolveStored(p) {
  if (isId(p)) return resolveId(p);
  if (L2) { const id = legacyId(p); if (id) return resolveId(id); }
  return path.resolve(ROOT, p);
}
// one comparable key for any stored form (id, legacy path, absolute folder): its logical id when it has one
const keyOf = p => isId(p) ? p.replace(/@[^#]*/, '') : (legacyId(p) || idOf(path.resolve(ROOT, String(p))) || relPath(path.resolve(ROOT, String(p))));
// a location-independent label of a file for cache keys: engine files relative to ENGINE, workspace files to ROOT
const ENGINE_DIRS = ['factory', 'tools', 'knowledge', 'docs'];
const label = f => { const e = path.relative(ENGINE, path.resolve(f)).split(path.sep); return e[0] !== '..' && !path.isAbsolute(e[0]) && ENGINE_DIRS.includes(e[0]) ? 'engine:' + e.join('/')
  : L3 ? relPath(f).replace(/^library\/[^/]+\/(recordings|references|worlds)\//, 'library/$1/').replace(/^(experiences\/[^/]+)\/[^/]+\/(demos|guides)\//, '$1/$2/') : relPath(f); };   // without the product folder: results stay valid when an item changes folder

// a product's concepts folder: in the installation; a private application's in the workspace (registered there)
function knowledge(product, ...p) {
  const e = product === undefined ? null : require('./ecosystems.js').ofProduct(product);
  return e && e.local ? W('library', e.id, 'concepts', product, ...p) : path.join(ENGINE, 'knowledge', 'products', ...(product === undefined ? [] : [product]), ...p);
}
// the products that have a concepts file (installation and workspace)
const conceptProducts = () => [...new Set([...dirs(knowledge()), ...require('./ecosystems.js').list().filter(e => e.local).flatMap(e => dirs(W('library', e.id, 'concepts')))])].sort().filter(p => fs.existsSync(knowledge(p, 'concepts.json')));

// the workspace folders that hold content (tidy, doctor)
const contentRoots = () => (L2 ? ['inbox', 'library', 'experiences'] : STAGES).map(d => W(d));

module.exports = {
  contentRoots,
  ROOT, ENGINE, WORKSPACE, WORKSPACE_FILE, LAYOUT, KINDS, STAGES, LABELS, INTERNAL,
  DEFAULT_WORKSPACE, outputHint, kindOf, store, resolveStored, relPath, isId, idOf, resolveId, legacyId, legacyPath, canonicalText, keyOf, label, owners,
  engine: (...p) => path.join(ENGINE, ...p),
  internal: (dir, ...p) => path.join(dir, INTERNAL, ...p),
  playbooks, playbookHome, playbookOwners, playbookOf,
  inbox, knowledgeInbox, bundleInbox, bundles, within, keepTo, retainedOf, RETAINED, recordings, references, outputs, customers, customerSlugs, worlds, organizations,
  cache: (...p) => process.env.FACTORY_CACHE_DIR ? path.join(process.env.FACTORY_CACHE_DIR, ...p) : W('.cache', ...p),
  knowledge, conceptProducts, ids, worldIds, home, forget, CROSS, UNPLACED,
  methodologies: (...p) => path.join(ENGINE, 'knowledge', 'methodologies', ...p),   // implementation methodologies: installation only (METHODOLOGY-1)
  ecosystems: () => W('library', 'ecosystems.json'),   // private applications of this workspace (same format as knowledge/ecosystems.json)
};
