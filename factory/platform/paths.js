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
 * Two layouts; the workspace states its layout in workspace.json ({ schema_name: 'factory-workspace', layout: 2 }).
 * Without that file: layout 1 when layout 1 content exists (recordings/, references/ or outputs/: a workspace from before
 * Phase 2A-4, to migrate), otherwise layout 2, the default for every new installation and workspace. Layout 2 is
 * lifecycle-oriented: inbox/ (incoming), library/ (reusable), experiences/<context>/ (generated deliverables). A context
 * is a customer, use case, product overview or learning objective; a customer's context is its slug and holds its
 * reusable profile (customer.json, world.json).
 *   item                      layout 1                              layout 2 (lifecycle)
 *   waiting recordings        inbox/{demos,guides}/                 inbox/{demos,guides}/
 *   knowledge packages        inbox/knowledge/                      inbox/knowledge/
 *   recordings                recordings/<kind>/<id>/               library/recordings/<kind>/<id>/
 *   references                references/<kind>/<id>/               library/references/<kind>/<id>/
 *   recording worlds          references/worlds/<recording>/        library/worlds/<recording>/
 *   customer profile + world  customers/<slug>/                     experiences/<slug>/profile/
 *   demo outputs              outputs/demos/<customer>/<demo>/      experiences/<context>/demos/<demo>/
 *   guide outputs             outputs/guides/<owner>/<guide>/       experiences/<context>/guides/<guide>/  (layout 1
 *                                                                   generic guides: context = the guide's name)
 *   archive                   archive/                              archive/
 * Product knowledge belongs to the installation (both layouts): knowledge/ecosystems.json, knowledge/products/<product>/
 * concepts.json and the installed Knowledge Engine (registered in ecosystems.json), outside the engine fingerprint.
 *
 * Logical ids name items independently of layout, folder and machine: recording:<kind>/<id>, demo-reference:<id>,
 * guide-reference:<id>, world:<recording>, customer:<slug>, demo-output:<context>/<demo>, guide-output:<context>/<guide>;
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
const WORKSPACE_FILE = path.join(WORKSPACE, 'workspace.json');
function layoutOf() {
  if (!fs.existsSync(WORKSPACE_FILE)) return ['recordings', 'references', 'outputs'].some(d => fs.existsSync(path.join(WORKSPACE, d))) ? 1 : 2;
  let w; try { w = JSON.parse(fs.readFileSync(WORKSPACE_FILE, 'utf8')); } catch (e) { throw new Error('cannot read ' + WORKSPACE_FILE + ': ' + e.message); }
  if (w.schema_name !== 'factory-workspace' || ![1, 2].includes(w.layout)) throw new Error(WORKSPACE_FILE + ': unsupported workspace (schema factory-workspace, layout 1 or 2 expected); a newer Factory may be needed');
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
const L2 = LAYOUT === 2;

const inbox = (kind, ...p) => W('inbox', kindOk(kind), ...p);
const recordings = (kind, ...p) => L2 ? W('library', 'recordings', kindOk(kind), ...p) : W('recordings', kindOk(kind), ...p);
const references = (kind, ...p) => L2 ? W('library', 'references', kindOk(kind), ...p) : W('references', kindOk(kind), ...p);
const worlds = (...p) => L2 ? W('library', 'worlds', ...p) : W('references', 'worlds', ...p);
// declared organization scopes of recordings (docs/contracts/identity.md): the only evidence that two recordings share an organization
const organizations = () => L2 ? W('library', 'organizations.json') : W('references', 'organizations.json');
// knowledge packages waiting to be installed (factory.js knowledge)
const knowledgeInbox = (...p) => W('inbox', 'knowledge', ...p);
// a customer's reusable profile (customer.json, world.json): layout 2 experiences/<slug>/profile/
const customers = (slug, ...p) => slug === undefined ? W(L2 ? 'experiences' : 'customers') : L2 ? W('experiences', slug, 'profile', ...p) : W('customers', slug, ...p);
// the customers that have a profile (a context of another type, e.g. an industry, has profile/context.json instead: demos/experience.js)
const customerSlugs = () => { const root = customers(); return fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.') && (!L2 || (fs.existsSync(path.join(root, e.name, 'profile')) && !fs.existsSync(path.join(root, e.name, 'profile', 'context.json'))))).map(e => e.name).sort() : []; };
// folder hints for messages, in this workspace's layout
const outputHint = kind => kind === 'demos' ? (L2 ? 'experiences/<context>/demos/<demo>' : 'outputs/demos/<customer>/<demo>')
  : (L2 ? 'experiences/<context>/guides/<guide>' : 'outputs/guides/general/<guide> or outputs/guides/<customer>/<guide>');
// outputs(kind, owner, ...): one owner's (layout 2: context's) outputs; outputs(kind) only in layout 1 (use owners(kind) to list them)
function outputs(kind, owner, ...p) {
  kindOk(kind);
  if (!L2) return W('outputs', kind, ...(owner === undefined ? [] : [owner]), ...p);
  if (owner === undefined) throw new Error('layout 2 has no single outputs folder: use owners()');
  return W('experiences', owner, kind, ...p);
}
// the owners of outputs of a kind: [{ owner, dir }] (layout 2: the contexts; layout 1: customer slug or "general")
function owners(kind) {
  kindOk(kind);
  const ls = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort() : [];
  if (!L2) return ls(W('outputs', kind)).map(owner => ({ owner, dir: W('outputs', kind, owner) }));
  return ls(W('experiences')).filter(c => fs.existsSync(W('experiences', c, kind))).map(owner => ({ owner, dir: W('experiences', owner, kind) }));
}

// where a folder sits: { stage, kind, label, id, owner } (null outside the item folders); id = item folder name
function kindOf(dir) {
  const r = path.relative(ROOT, path.resolve(dir)).split(path.sep);
  if (r[0] === '..' || path.isAbsolute(r[0])) return null;
  const mk = (stage, kind, id, owner) => KINDS.includes(kind) ? { stage, kind, label: LABELS[stage + '/' + kind] || null, ...(id ? { id } : {}), ...(owner ? { owner } : {}) } : null;
  if (r[0] === 'inbox') return mk('inbox', r[1], r[2]);
  if (!L2) {
    if (!STAGES.includes(r[0])) return null;
    return r[0] === 'outputs' ? mk('outputs', r[1], r[3], r[2]) : mk(r[0], r[1], r[2]);
  }
  if (r[0] === 'library' && (r[1] === 'recordings' || r[1] === 'references')) return mk(r[1], r[2], r[3]);
  if (r[0] === 'experiences' && KINDS.includes(r[2])) return mk('outputs', r[2], r[3], r[1]);
  return null;
}

// ---- logical ids ----
const ID_RE = /^(recording|demo-reference|guide-reference|world|customer|demo-output|guide-output|concepts):([^#@\s]+)(?:@([^#\s]+))?(?:#(.+))?$/;
const isId = s => typeof s === 'string' && ID_RE.test(s);
function idOf(dir) {
  const d = path.resolve(dir), k = kindOf(d);
  if (k && k.id && k.stage === 'recordings') return 'recording:' + k.kind + '/' + k.id;
  if (k && k.id && k.stage === 'references') return (k.kind === 'demos' ? 'demo' : 'guide') + '-reference:' + k.id;
  if (k && k.id && k.stage === 'outputs' && k.owner) return (k.kind === 'demos' ? 'demo' : 'guide') + '-output:' + k.owner + '/' + k.id;
  const w = path.relative(worlds(), d); if (w && !w.startsWith('..') && !w.includes(path.sep)) return 'world:' + w;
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
    : path.join(ENGINE, 'knowledge', 'products', name);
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
    customer: 'customers/', 'demo-output': 'outputs/demos/', 'guide-output': 'outputs/guides/', concepts: 'references/knowledge/' }[type] + name;
  return base + (file ? '/' + file : '') + (rev ? '@' + rev : '');
}
// the text of a JSON file with every stored logical id written in layout 1 notation (unchanged bytes when it has none)
const ID_TOKEN = /"((?:recording|demo-reference|guide-reference|world|customer|demo-output|guide-output|concepts):[^"\\]*)"/g;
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
const label = f => { const e = path.relative(ENGINE, path.resolve(f)).split(path.sep); return e[0] !== '..' && !path.isAbsolute(e[0]) && ENGINE_DIRS.includes(e[0]) ? 'engine:' + e.join('/') : relPath(f); };

// the workspace folders that hold content (tidy, doctor)
const contentRoots = () => (L2 ? ['inbox', 'library', 'experiences'] : STAGES).map(d => W(d));

module.exports = {
  contentRoots,
  ROOT, ENGINE, WORKSPACE, WORKSPACE_FILE, LAYOUT, KINDS, STAGES, LABELS, INTERNAL,
  DEFAULT_WORKSPACE, outputHint, kindOf, store, resolveStored, relPath, isId, idOf, resolveId, legacyId, legacyPath, canonicalText, keyOf, label, owners,
  engine: (...p) => path.join(ENGINE, ...p),
  internal: (dir, ...p) => path.join(dir, INTERNAL, ...p),
  inbox, knowledgeInbox, recordings, references, outputs, customers, customerSlugs, worlds, organizations,
  cache: (...p) => W('.cache', ...p),
  knowledge: (...p) => path.join(ENGINE, 'knowledge', 'products', ...p),
};
