'use strict';
/**
 * Product Experience Builder: reference bundles (docs/contracts/bundle.md). A bundle (<id>-v<N>.pxbundle) is a ZIP file with Reference Demos
 * and Guide References and what they need, so that demos and guides can be made from them without their recordings. Commands: cli/bundles.js.
 *
 *   prepare(ids, stage)     masked copies of references, with what they need, as a workspace in the folder `stage` → { items, worlds }
 *   identityOf(id)          the identity of a reference here: a hash of its masked sources and screens (no built pages, no dates)
 *   validate(stage)         the one validation (creating, importing, receiving): the problems; [] = sound
 *   remarks(stage)          what a person should look at: e-mail addresses and web addresses no ecosystem knows
 *   seal(stage, P, meta)    the package of a prepared, validated stage → { manifest, buffer }
 *   open(file)              a package, checked against its own hashes → { file, manifest, sha, size, data(name), unpack(stage), concepts }
 *   plan(b)                 what importing would do here → { items: [{ id, status, why?, local?, used_by? }], worlds, code }
 *   install(b, plan, ids)   installs the new references, and replaces those of `ids` (approved); whole units or nothing
 *   recover()               takes back an installation that was interrupted
 *   experienceOf(args) · follow(dir, current)    experiences that keep retained references (PATHS.within)
 *
 * Privacy: a reference keeps the recorded private values (private-map.json) and, for guides, the screens as recorded. Only masked copies
 * leave: the map is applied to screens and texts, web addresses lose their parameters, and the map keeps only the replacements (masked: true).
 * Replacing: experiences made from the old reference keep using a retained copy of it and of its world, so they can always be rebuilt.
 */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const PATHS = require('../platform/paths.js'), ECO = require('../platform/ecosystems.js'), ZIP = require('../platform/zip.js'), ST = require('../platform/store.js');
const { readJSON, sha256 } = require('../platform/util.js'), CL = require('../capture/classify.js'), T = require('../content/text.js'), PV = require('../content/privacy.js');
const LIB = require('./library.js'), MF = require('./manifest.js'), { walk } = require('./revisions.js');

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)-v(\d+)\.pxbundle$/;
const NAME = /^(bundle\.json|(items\/(demos|guides)|worlds|concepts)\/[a-z0-9][a-z0-9-]*\/(?!.*(^|\/)\.)(?!.*\.(\/|$))[\w.\/ -]+)$/;
// what never leaves: drafts, supporting documents, pending work, earlier versions, this workspace's own notes
const LEAVE = [/^_internal\/(authoring|refine|refinement|history)\//, /^_internal\/(report\.md|bundle\.json|archived\.json)$/, /^_internal\/intelligence\/((context|refinement|review)\/|(brief|generation-report|context-notes)\.md$|signals\.json$)/,
  /^edits\/history\//, /^studio\.html$/, /(^|\/)\./, /\.(new|old|tmp)\//];
// what is made from the rest: not part of the identity
const DERIVED = [/^(guide|demo)\.html$/, /^manifest\.json$/, /^_internal\/(library\.json|parts\.json)$/, /^_internal\/(previews|screens)\//], DERIVED_GUIDE = /^_internal\/(flow|chapters)\.json$/;
const json = x => JSON.stringify(x, null, 2) + '\n', put = (f, data) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
const rm = d => fs.rmSync(d, { recursive: true, force: true }), rel = PATHS.relPath, today = () => new Date().toISOString().slice(0, 10);
const kindOf = id => /^demo-reference:/.test(id) ? 'demos' : /^guide-reference:/.test(id) ? 'guides' : null, nameOf = id => id.split(':')[1];
const idFor = (kind, name) => (kind === 'demos' ? 'demo' : 'guide') + '-reference:' + name;
const engineVersion = () => readJSON(PATHS.engine('package.json')).version;
const older = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number), i = [0, 1, 2].find(k => (x[k] || 0) !== (y[k] || 0)); return i !== undefined && (x[i] || 0) < (y[i] || 0); };
const recordingOf = dir => (readJSON(PATHS.internal(dir, 'source.json')) || {}).recording || null;   // a guide's recording: its world applies
const guidesOf = rec => PATHS.ids('references', 'guides').filter(g => recordingOf(PATHS.references('guides', g)) === rec);
// a Demo Reference's recording, when its business world is prepared (content/world.js, kind "demo"): the world travels with it
const demoWorldOf = dir => { const g = (readJSON(PATHS.internal(dir, 'flow.json')) || {}).generated || {}, r = g.from_reference || g.source_flow_id; return r && (readJSON(PATHS.worlds(r, 'world.json')) || {}).kind === 'demo' ? r : null; };
const scratch = name => PATHS.cache('bundle', name + '-' + process.pid);

// ---- masking ----
const values = map => (map && !map.masked ? map.entities || [] : []).filter(e => e.from && e.from !== e.to).sort((a, b) => b.from.length - a.from.length);
const plain = (s, ents) => ents.reduce((r, e) => e.match === 'exact' ? (r === e.from ? e.to : r) : r.split(e.from).join(e.to), s);
const bare = u => { const m = /^([^?#]*)(?:\?[^#]*)?(#\/[^?]*)?/.exec(u); return m[1] + (m[2] || ''); };   // a web address without its parameters ("#/page" stays)
function maskText(f, ents) {
  const t = fs.readFileSync(f, 'utf8'); let out = t;
  if (/\.json$/.test(f)) {
    const m = JSON.parse(t, (k, v) => typeof v !== 'string' ? v : k === 'original_url' ? plain(bare(v), ents) : /(^|_)(id|key|fingerprint|sha\d*|hash)$/.test(k) ? v : plain(v, ents));
    for (const s of [m.source_files, m.manifest && m.manifest.source_files]) for (const x of s || []) if (x.filename) x.filename = 'recording' + path.extname(x.filename);
    if (JSON.stringify(JSON.parse(t)) !== JSON.stringify(m)) out = JSON.stringify(m, null, 1);
  } else out = plain(t, ents);
  if (out !== t) fs.writeFileSync(f, out);
}
// attributes that hold addresses or data (classes, ids and styles stay: the page needs them unchanged)
const attrs = (html, ents) => html.replace(/(\s(?:href|src|action|name|content|data-(?!capture)[\w-]+)=")([^"]*)"/g, (x, a, v) => a + plain(v, ents) + '"');
function maskScreens(I, kind, map, ents) {
  const SD = path.join(I, 'screens'); if (!fs.existsSync(path.join(SD, 'screens.json'))) return;
  const st = ST.open(SD), tmp = path.join(I, 'masking.tmp'), P = path.join(tmp, 'previews'), M = kind === 'demos' ? { ...map, email: false } : map, words = ents.filter(e => e.match !== 'exact'); let changed = false;
  fs.mkdirSync(P, { recursive: true });
  for (const n of st.nodes) {
    const skel = st.skeleton(n), packed = ST.isSkeleton(skel), body = packed ? skel.slice(ST.HEAD.length) : skel;
    const html = attrs(PV.hidden(T.personalize(body, T.compile(M, n), n).html, map.entities), words), page = st.file(n, ''), clean = plain(page, words);
    if (html !== body || clean !== page) changed = true;
    fs.writeFileSync(path.join(P, n + '.html'), clean.replace('const DATA = ""', () => 'const DATA = "' + ST.gz(packed ? ST.HEAD + html : html) + '"'));
  }
  if (changed && kind === 'demos') ST.packPreviews(I, P);
  else if (changed) { ST.save(path.join(tmp, 'screens'), st.nodes, { previews: P }); rm(SD); fs.renameSync(path.join(tmp, 'screens'), SD); }
  rm(tmp);
}
// the masked copy of a reference in a folder → the values it masked
function maskedCopy(dir, kind, to) {
  rm(to);
  for (const f of walk(dir)) if (!LEAVE.some(r => r.test(f))) { const t = path.join(to, f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(dir, f), t); }
  const I = PATHS.internal(to), mf = path.join(I, 'private-map.json'), map = readJSON(mf), ents = values(map), mask = map && !map.masked;
  if (mask) maskScreens(I, kind, map, ents);
  for (const f of walk(to)) if (/\.(json|md)$/.test(f) && !/private-map\.json$|_internal\/(screens|previews)\//.test(f)) maskText(path.join(to, f), ents);
  if (mask) { const seen = new Set(); fs.writeFileSync(mf, json({ schema_name: 'content-map', schema_version: '1', entities: (map.entities || []).filter(e => !seen.has(e.to) && seen.add(e.to)).map(e => ({ ...e, from: e.to })), masked: true, ...(map.privacy && map.privacy.level ? { email: false } : {}) })); }   // email false: a privacy level was applied to the screens (L-192)
  return ents;
}
// the text of a file, with the screens it holds
const unzip = s => { try { return ST.gunzip(s); } catch (e) { return ''; } };
function textOf(f) {
  const t = fs.readFileSync(f, 'utf8'), name = f.split(path.sep).join('/');
  if (/\/screens\.json$/.test(name)) return Object.values(JSON.parse(t).screens || {}).map(x => unzip(x.w) + unzip(x.s)).join('\n');
  if (/\/parts\/[^/]+$/.test(name)) return unzip(t);
  return /\.html$/.test(name) ? t + [...t.matchAll(/"(H4sI[A-Za-z0-9+\/=]+)"/g)].map(m => unzip(m[1])).join('\n') : t;
}
// files of a masked copy that still hold a private value (the values are never named)
function leftovers(dir, ents) {
  const vals = [...new Set(ents.filter(e => e.match !== 'exact' && e.from.length > 4).map(e => e.from))]; if (!vals.length) return [];
  const re = new RegExp(vals.map(T.bounded).join('|'), 'u');
  return walk(dir).filter(f => re.test(textOf(path.join(dir, f))));
}

// ---- identity ----
function identity(dir, kind) {
  const parts = [], SD = PATHS.internal(dir, 'screens');
  for (const f of walk(dir).sort()) {
    if (LEAVE.some(r => r.test(f)) || DERIVED.some(r => r.test(f)) || (kind === 'guides' && DERIVED_GUIDE.test(f))) continue;
    let data = fs.readFileSync(path.join(dir, f));
    if (f === '_internal/source.json') { const j = JSON.parse(data); delete j.validated; delete j.created; data = JSON.stringify(j); }
    parts.push(f + ':' + sha256(data));
  }
  if (fs.existsSync(path.join(SD, 'screens.json'))) { const st = ST.open(SD); for (const n of [...st.nodes].sort()) parts.push('screen ' + n + ':' + sha256(st.skeleton(n)) + sha256(st.page(n))); }
  return sha256(parts.join('\n')).slice(0, 16);
}
function identityOf(id) {
  const tmp = scratch('identity');
  try { maskedCopy(PATHS.resolveId(id), kindOf(id), tmp); return identity(tmp, kindOf(id)); } finally { rm(tmp); }
}
// a recording's world as it leaves: masked with the maps of all its guides here (null: it has none)
function worldText(rec) {
  const f = PATHS.worlds(rec, 'world.json'); if (!fs.existsSync(f)) return null;
  const ents = guidesOf(rec).flatMap(g => values(readJSON(PATHS.internal(PATHS.references('guides', g), 'private-map.json'))));
  return json(JSON.parse(fs.readFileSync(f, 'utf8'), (k, v) => typeof v === 'string' ? plain(v, ents) : v));
}
const worldId = text => text === null ? null : sha256(JSON.stringify(JSON.parse(text))).slice(0, 16);

// ---- a stage: a workspace of its own that holds the references to check ----
const staged = (stage, product, ...p) => path.join(stage, 'library', product, ...p);
function startStage(stage) { rm(stage); put(path.join(stage, 'workspace.json'), json({ schema_name: 'factory-workspace', schema_version: '1', layout: 3 })); fs.mkdirSync(path.join(stage, 'library'), { recursive: true }); }
function run(stage, args) {
  const env = { ...process.env, FACTORY_WORKSPACE: stage, FACTORY_CACHE_DIR: PATHS.cache() }; delete env.FACTORY_EXPERIENCE;
  const r = spawnSync(process.execPath, [PATHS.engine('factory', 'factory.js'), ...args], { env, encoding: 'utf8', maxBuffer: 1 << 27 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
const tail = s => s.trim().split('\n').slice(-6).join('\n  ');
const products = stage => fs.readdirSync(path.join(stage, 'library'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
const stagedItems = stage => products(stage).flatMap(product => PATHS.KINDS.flatMap(kind => { const d = staged(stage, product, 'references', kind); return fs.existsSync(d) ? fs.readdirSync(d).map(name => ({ kind, name, id: idFor(kind, name), product, dir: path.join(d, name) })) : []; }));
const stagedWorld = (stage, rec) => products(stage).map(p => staged(stage, p, 'worlds', rec)).find(d => fs.existsSync(d));
const localEcosystems = () => (readJSON(PATHS.ecosystems()) || {}).ecosystems || [];
const ecosystemFile = list => json({ schema_name: 'ecosystems', schema_version: '1', ecosystems: list });
// this workspace's private applications (those named) and their concepts, as they are here
function stageEcosystems(stage, ids, more = []) {
  const own = localEcosystems().filter(e => ids.includes(e.id)), all = [...own, ...more]; if (all.length) put(path.join(stage, 'library', 'ecosystems.json'), ecosystemFile(all));
  for (const e of own) for (const p of (ECO.get(e.id) || { products: [] }).products) { const f = PATHS.knowledge(p, 'concepts.json'); if (fs.existsSync(f)) put(staged(stage, e.id, 'concepts', p, 'concepts.json'), fs.readFileSync(f)); }
  return own;
}

function prepare(ids, stage) {
  const list = LIB.entries(), items = [], worlds = new Map(), E = [];
  for (const id of ids) {
    const e = list.find(x => x.path === id); if (!e) { E.push(id + ' is not a reference of this workspace'); continue; }
    if (e.state !== 'validated') E.push(id + ': ' + e.state + ' (only validated references go into a bundle)');
    if (e.superseded_by) E.push(id + ': superseded by ' + e.superseded_by);
    if (e.meta !== 'current') E.push(id + ': its library metadata is ' + e.meta + ' (factory.js library meta)');
    if (!e.platforms.length) E.push(id + ': its product is not known');
    items.push({ id, kind: kindOf(id), name: nameOf(id), entry: e, products: e.platforms, product: CL.folder(e.platforms) });
  }
  if (E.length) throw new Error(E.join('\n- '));
  startStage(stage);
  for (const x of items) {
    const dir = PATHS.resolveId(x.id), rec = x.kind === 'guides' ? recordingOf(dir) : demoWorldOf(dir); x.dir = staged(stage, x.product, 'references', x.kind, x.name);
    x.masked = maskedCopy(dir, x.kind, x.dir); x.identity = identity(x.dir, x.kind); x.world = null;
    put(PATHS.internal(x.dir, 'bundle.json'), json({ products: x.products }));   // in the stage only: the products as confirmed here
    const text = rec && worldText(rec); if (!text) continue;
    x.world = rec; if (!worlds.has(rec)) { worlds.set(rec, worldId(text)); put(staged(stage, x.product, 'worlds', rec, 'world.json'), text); }
  }
  stageEcosystems(stage, items.flatMap(x => x.products.map(p => p.id)));
  // pages are built again from the masked sources (a demo only when something was masked)
  for (const x of items) {
    if (x.kind === 'demos' && !x.masked.length) continue;
    const r = run(stage, x.kind === 'guides' ? ['guide', 'build', x.name] : ['rebuild', x.id]);
    if (r.code !== 0) throw new Error(x.id + ': its masked copy could not be built:\n  ' + tail(r.out));
    if (identity(x.dir, x.kind) !== x.identity) throw new Error(x.id + ': building changed its content (an engine error: report it)');
  }
  const all = items.flatMap(x => x.masked), left = items.flatMap(x => leftovers(x.dir, all).map(f => x.id + ': ' + f));
  if (left.length) throw new Error('private values would leave with the bundle, so nothing was made:\n- ' + left.join('\n- '));
  return { items, worlds };
}

function validate(stage) {
  const E = [], r = run(stage, ['doctor', '--json']); let d = null; try { d = JSON.parse(r.out.slice(r.out.indexOf('{'))); } catch (e) { /* below */ }
  if (!d) E.push('the check could not run: ' + tail(r.out)); else E.push(...d.errors.filter(x => !/^Knowledge Base /.test(x)));   // a Knowledge Base of this computer is not the bundle's problem
  for (const x of stagedItems(stage)) {
    if (x.kind === 'guides') { const b = run(stage, ['guide', 'build', x.name, '--check']); if (b.code !== 0) E.push(x.id + ': ' + tail(b.out)); continue; }
    const I = PATHS.internal(x.dir), flow = readJSON(path.join(I, 'flow.json')), miss = [...new Set(((flow && flow.steps) || []).map(s => s.node_key))].filter(n => !fs.existsSync(path.join(I, 'previews', n + '.html')));
    if (!flow || !fs.existsSync(path.join(x.dir, 'demo.html'))) E.push(x.id + ': no ' + (flow ? 'demo.html' : 'flow'));
    if (miss.length || !ST.independent(I)) E.push(x.id + ': its screens are not complete');
    for (const f of ['evidence.json', 'reference-knowledge.json']) if (!fs.existsSync(path.join(I, 'intelligence', f))) E.push(x.id + ': no ' + f);
  }
  return E;
}
function remarks(stage) {
  const out = [];
  for (const x of stagedItems(stage)) {
    const mails = new Set(); for (const f of walk(x.dir).filter(f => /screens\.json$/.test(f))) for (const m of textOf(path.join(x.dir, f)).match(/[\w.+-]+@[\w-]+\.[a-z]{2,}(?:\.[a-z]{2,})?/gi) || []) if (!/@example\.(com|org|net)$|\.(png|svg|js|css|webp)$/i.test(m)) mails.add(m.toLowerCase());
    const man = readJSON(PATHS.internal(x.dir, 'captures-manifest.json')) || (readJSON(PATHS.internal(x.dir, 'recording.json')) || {}).manifest || {}, hosts = new Set((man.captures || []).map(c => ECO.hostOf(c.original_url)).filter(h => h && !ECO.ofHost(h)));
    if (mails.size) out.push(x.id + ': ' + mails.size + ' e-mail address(es) on its screens');
    if (hosts.size) out.push(x.id + ': recorded at ' + hosts.size + ' web address(es) that no known product uses');
  }
  return out;
}

// ---- the package ----
function union(lists) { const out = new Map(); for (const p of lists.flat()) out.set(p.id, [...new Set([...(out.get(p.id) || []), ...(p.services || [])])]); return [...out].map(([id, services]) => ({ id, services })); }
function seal(stage, P, meta) {
  const files = [], add = (name, f) => files.push([name, fs.readFileSync(f)]), items = [];
  for (const x of P.items) {
    const m = readJSON(path.join(x.dir, 'manifest.json')) || {};
    for (const f of walk(x.dir).sort()) if (!LEAVE.some(r => r.test(f))) add('items/' + x.kind + '/' + x.name + '/' + f, path.join(x.dir, f));
    items.push({ id: x.id, title: m.title, revision: m.revision, identity: x.identity, products: x.products, capabilities: x.entry.capabilities || [], summary: x.entry.summary || x.entry.goal || '', world: x.world, concepts: (m.requires || []).map(r => r.id).filter(r => /^concepts:/.test(r)) });
  }
  for (const rec of P.worlds.keys()) add('worlds/' + rec + '/world.json', path.join(stagedWorld(stage, rec), 'world.json'));
  const eco = (readJSON(path.join(stage, 'library', 'ecosystems.json')) || {}).ecosystems || [], shown = union(items.map(i => i.products));
  for (const e of eco) for (const p of ECO.get(e.id).products) { const f = staged(stage, e.id, 'concepts', p, 'concepts.json'); if (fs.existsSync(f)) add('concepts/' + p + '/concepts.json', f); }
  const scopes = ((readJSON(PATHS.organizations()) || {}).scopes || []).map(s => ({ id: s.id, recordings: (s.recordings || []).filter(r => P.worlds.has(r)) })).filter(s => s.recordings.length > 1);
  const manifest = { schema_name: 'reference-bundle', schema_version: '1', id: meta.id, version: meta.version, title: meta.title, description: meta.description || '', created: today(), engine: { minimum: engineVersion() },
    products: shown, knowledge: ECO.knowledgeBases(shown), items, worlds: [...P.worlds].map(([recording, id]) => ({ recording, identity: id })), ecosystems: eco, organizations: scopes, files: files.map(([p, d]) => ({ path: p, size: d.length, sha256: sha256(d) })) };
  return { manifest, buffer: ZIP.write([['bundle.json', Buffer.from(json(manifest))], ...files]) };
}
const folderOf = m => CL.folder(m.products);

function open(file) {
  const buf = fs.readFileSync(file), zip = ZIP.read(buf, NAME), bad = m => { throw new Error(m); }, data = n => zip.get(n)();
  if (!zip.has('bundle.json')) bad('it is not a reference bundle (no bundle.json)');
  let m; try { m = JSON.parse(data('bundle.json').toString('utf8')); } catch (e) { bad('bundle.json: ' + e.message); }
  if (m.schema_name !== 'reference-bundle') bad('it is not a reference bundle');
  const needs = (m.engine || {}).minimum || '0';
  if (String(m.schema_version).split('.')[0] !== '1' || older(engineVersion(), needs)) bad('it needs Product Experience Builder ' + needs + ' or newer (this is ' + engineVersion() + '): update first (docs/user/INSTALL.md, "Update")');
  if (!ID.test(m.id || '') || !Number.isInteger(m.version) || m.version < 1) bad('bundle.json: no valid id and version');
  const nm = FILE.exec(path.basename(file).replace(/ ?\(\d+\)(?=\.pxbundle$)/, '')); if (nm && (nm[1] !== m.id || +nm[2] !== m.version)) bad('the file is named ' + nm[1] + ' version ' + nm[2] + ', but it holds ' + m.id + ' version ' + m.version);
  if (!Array.isArray(m.items) || !m.items.length || !Array.isArray(m.files)) bad('bundle.json: no references listed');
  const list = new Set(m.files.map(f => f.path)), okProducts = l => Array.isArray(l) && l.length && l.every(p => p && ID.test(p.id || '') && !CL.RESERVED.includes(p.id));
  for (const n of zip.keys()) if (n !== 'bundle.json' && !list.has(n)) bad(n + ' is not listed in the bundle');
  for (const f of m.files) { if (!NAME.test(f.path) || !zip.has(f.path)) bad('a file is missing from the bundle: ' + f.path); const d = data(f.path); if (d.length !== f.size || sha256(d) !== f.sha256) bad('the bundle is damaged (' + f.path + '): get it again'); }
  if (!okProducts(m.products)) bad('bundle.json: no valid products');
  const names = new Set();
  for (const i of m.items) {
    if (!kindOf(i.id || '') || !ID.test(nameOf(i.id)) || !okProducts(i.products) || names.has(i.id)) bad('bundle.json: a reference without a valid id or product'); names.add(i.id);
    if (!list.has('items/' + kindOf(i.id) + '/' + nameOf(i.id) + '/manifest.json')) bad(i.id + ' is listed but not in the bundle');
    if (i.world && !list.has('worlds/' + i.world + '/world.json')) bad(i.id + ': its business world is not in the bundle');
  }
  for (const n of list) { const [a, k, name] = n.split('/'); if (a === 'items' && !names.has(idFor(k, name))) bad(n + ' belongs to no listed reference'); }
  // private applications and concepts that this workspace does not have yet
  const ecosystems = (m.ecosystems || []).filter(e => ID.test(e.id || '') && !CL.RESERVED.includes(e.id) && !ECO.get(e.id)), concepts = [];
  for (const e of m.ecosystems || []) { const here = ECO.get(e.id); if (here && !here.local) continue;
    for (const p of (e.products || []).map(x => typeof x === 'string' ? x : x.id)) { const n = 'concepts/' + p + '/concepts.json', at = 'library/' + e.id + '/concepts/' + p + '/concepts.json'; if (ID.test(p) && zip.has(n) && !fs.existsSync(path.join(PATHS.ROOT, at))) concepts.push({ product: p, at, data: data(n) }); } }
  return { file, manifest: m, sha: sha256(buf), size: buf.length, data, ecosystems, concepts,
    // as a stage; what this workspace already has of private applications is used as it is here, so the check is of what will really be used
    unpack(stage) {
      startStage(stage);
      const product = new Map(m.items.map(i => [i.id, CL.folder(i.products)])), ofWorld = new Map(m.items.filter(i => i.world).map(i => [i.world, product.get(i.id)]));
      for (const f of m.files) { const [a, b, c, ...rest] = f.path.split('/');
        if (a === 'items') put(staged(stage, product.get(idFor(b, c)), 'references', b, c, ...rest), data(f.path)); else if (a === 'worlds' && ofWorld.has(b)) put(staged(stage, ofWorld.get(b), 'worlds', b, c, ...rest), data(f.path)); }
      for (const i of m.items) put(PATHS.internal(staged(stage, product.get(i.id), 'references', kindOf(i.id), nameOf(i.id)), 'bundle.json'), json({ schema_name: 'bundle-receipt', schema_version: '1', bundle: m.id, version: m.version, identity: i.identity, products: i.products }));
      stageEcosystems(stage, m.items.flatMap(i => i.products.map(p => p.id)), ecosystems);
      for (const c of concepts) put(path.join(stage, c.at), c.data);
    } };
}

// ---- installed bundles (D-P29): library/bundles.json ----
// { bundles: { <id>: { version, title, description, products, items: [{ id, identity }], worlds, installed } },
//   removed: { <reference>: { at, from, date, by: 'you'|'bundle', bundles } }, removed_bundles: { <id>: entry + { removed } } }
// A workspace that installed bundles before it existed has receipts only: the record is rebuilt from them.
const RECORD = () => path.join(PATHS.ROOT, 'library', 'bundles.json');
function installed() {
  const r = readJSON(RECORD()); if (r) return { bundles: {}, removed: {}, removed_bundles: {}, ...r };
  const out = { schema_name: 'installed-bundles', schema_version: '1', bundles: {}, removed: {}, removed_bundles: {} };
  for (const k of PATHS.KINDS) for (const n of PATHS.ids('references', k)) {
    const rc = readJSON(PATHS.internal(PATHS.references(k, n), 'bundle.json')); if (!rc || rc.schema_name !== 'bundle-receipt' || !rc.bundle) continue;
    const e = out.bundles[rc.bundle] || (out.bundles[rc.bundle] = { version: 0, title: rc.bundle, description: '', products: [], items: [], worlds: [], installed: null, rebuilt: true });
    e.version = Math.max(e.version, rc.version || 0); e.items.push({ id: idFor(k, n), identity: rc.identity });
  }
  return out;
}
const saveInstalled = r => put(RECORD(), json(r));
const entryOf = m => ({ version: m.version, title: m.title, description: m.description || '', products: m.products, items: m.items.map(i => ({ id: i.id, identity: i.identity })), worlds: m.worlds || [], installed: today() });
// the other installed bundles that deliver a reference
const listedBy = (R, id, except) => Object.keys(R.bundles).filter(b => b !== except && R.bundles[b].items.some(i => i.id === id));
// whether a reference here was installed and not changed since: null, or why it is the user's own
function ownership(id, here) { const rc = readJSON(PATHS.internal(PATHS.resolveId(id), 'bundle.json')); return !rc || rc.schema_name !== 'bundle-receipt' ? 'made in this workspace' : rc.identity !== here ? 'changed in this workspace' : null; }

// ---- what importing would do here ----
// new: installed · same: skipped · update: installed earlier and unchanged here, replaced without a question · replace: yours (made or changed
// here) or another installed bundle delivers the version here: waits for approval · declined: you removed it, not installed · unresolved: not
// installed (why). withdraw: in the earlier version of this bundle and not in this one: archived (yours: waits). Guides of one recording share
// its business world, so guides whose world differs from the one here change together or not at all.
function plan(b) {
  const m = b.manifest, worlds = new Map(), ids = new Set(m.items.map(i => i.id)), groups = new Map(), R = installed(), prev = R.bundles[m.id] || null;
  const items = m.items.map(i => {
    const dir = PATHS.resolveId(i.id), x = { id: i.id, title: i.title, rec: null, exists: fs.existsSync(dir) };
    if (!x.exists && R.removed[i.id] && R.removed[i.id].by === 'you') { x.status = 'declined'; return x; }
    if (kindOf(i.id) === 'guides') { x.rec = (JSON.parse(b.data('items/guides/' + nameOf(i.id) + '/_internal/source.json')) || {}).recording || null; if (x.rec) (groups.get(x.rec) || groups.set(x.rec, []).get(x.rec)).push(x); }
    else if (i.world) { x.rec = i.world; (groups.get(x.rec) || groups.set(x.rec, []).get(x.rec)).push(x); }   // a Demo Reference with its recording's business world
    const missing = (i.concepts || []).map(c => c.slice(9)).filter(c => !fs.existsSync(PATHS.knowledge(c, 'concepts.json')) && !b.concepts.some(y => y.product === c));
    if (missing.length) x.why = 'it needs product concepts this installation does not have (' + missing.join(', ') + '): update Product Experience Builder';
    if (!x.exists) { x.status = 'new'; return x; }
    const receipt = readJSON(PATHS.internal(dir, 'bundle.json')); x.here = identityOf(i.id);
    x.status = x.here === i.identity ? 'same' : 'replace';
    if (x.status === 'replace') {
      x.local = !receipt ? 'made in this workspace' : receipt.identity !== x.here ? 'changed in this workspace' : null;
      // another installed bundle delivers the version that is here: the user decides which one stays
      x.shared = listedBy(R, i.id, m.id).filter(o => (R.bundles[o].items.find(y => y.id === i.id) || {}).identity === x.here);
    }
    return x;
  });
  for (const [rec, group] of groups) {
    const theirs = ((m.worlds || []).find(w => w.recording === rec) || {}).identity || null, mine = worldId(worldText(rec)), others = guidesOf(rec).map(g => idFor('guides', g));
    if (theirs === mine) continue;
    if (mine === null && !others.length) { worlds.set(rec, 'new'); continue; }
    const out = others.filter(o => !ids.has(o)), own = group.filter(x => x.local);
    const why = mine === null ? 'the bundle brings a business world for its recording, which your own guides of that recording do not have' : theirs === null ? 'your library has a business world for its recording and the bundle has none' : out.length ? 'the bundle brings another business world for its recording, which would also change ' + out.join(', ')
      : own.length ? 'the bundle brings another business world for its recording, and you have your own ' + own.map(x => x.id).join(', ') : null;
    worlds.set(rec, why ? 'unresolved' : 'replace');
    for (const x of group) if (!why) { x.status = 'replace'; x.note = 'its business world is another one'; } else if (x.status === 'same') x.note = 'your own business world stays'; else x.why = x.why || why;
  }
  for (const x of items) if (x.why) x.status = 'unresolved';
  for (const [rec, s] of worlds) if (s === 'replace') { const bad = groups.get(rec).find(x => x.status === 'unresolved'); if (bad) { worlds.set(rec, 'unresolved'); for (const x of groups.get(rec)) { x.status = 'unresolved'; x.why = x.why || 'it changes together with ' + bad.id; } } }
  // installed from a bundle and unchanged here, delivered by no other bundle in the version here: updated without a question
  for (const x of items) if (x.status === 'replace' && x.exists && x.local === undefined) x.local = ownership(x.id, x.here);   // same content, but its world changes
  for (const x of items) if (x.status === 'replace' && !x.local && !(x.shared || []).length) x.status = 'update';
  // a group whose business world changes moves as one: when one of it needs a decision, all of it waits
  for (const [rec, s] of worlds) if (s === 'replace' && groups.get(rec).some(x => x.status === 'replace')) for (const x of groups.get(rec)) if (x.status === 'update') x.status = 'replace';
  for (const x of items) if (x.status === 'replace' || x.status === 'update') x.used_by = LIB.dependents(x.id);
  // the version here: an older one changes nothing; the same version with other content is refused
  const older = prev && m.version < prev.version ? prev.version : null, key = l => JSON.stringify(l.map(i => [i.id, i.identity]).sort());
  const clash = prev && !prev.rebuilt && m.version === prev.version && key(prev.items) !== key(m.items) ? 'you have ' + m.id + ' version ' + m.version + ' with other content: ask its maker for a new version' : null;
  // in the earlier version and not in this one: archived, unless another installed bundle delivers it; yours waits
  const withdraw = [], kept = [];
  if (prev && m.version > prev.version) for (const o of prev.items) {
    if (ids.has(o.id) || !fs.existsSync(PATHS.resolveId(o.id))) continue;
    const also = listedBy(R, o.id, m.id); if (also.length) { kept.push({ id: o.id, also }); continue; }
    const here = identityOf(o.id); withdraw.push({ id: o.id, status: 'withdraw', here, local: ownership(o.id, here), used_by: LIB.dependents(o.id) });
  }
  const waiting = [...items.filter(x => x.status === 'replace'), ...withdraw.filter(x => x.local)];
  return { items, worlds, withdraw, kept, older, clash, previous: prev ? prev.version : null, waiting,
    code: sha256(JSON.stringify([b.sha, items.map(x => [x.id, x.status, x.here || null]), [...worlds], withdraw.map(x => [x.id, x.here, x.local])])).slice(0, 8) };
}

// ---- installing ----
const journal = () => path.join(PATHS.ROOT, 'library', '.installing.json');
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
// an installation that did not finish: every folder goes back → true when there was one
function recover() {
  const j = readJSON(journal()); if (!j || (j.pid !== process.pid && alive(j.pid))) return false;
  for (const [from, to] of [...j.moves].reverse()) { const a = path.join(PATHS.ROOT, from), z = path.join(PATHS.ROOT, to); if (fs.existsSync(z) && !fs.existsSync(a)) { fs.mkdirSync(path.dirname(a), { recursive: true }); fs.renameSync(z, a); } }
  fs.rmSync(journal()); rm(path.join(PATHS.ROOT, j.stage)); PATHS.forget(); return true;
}
// a copy of a reference or world for the experiences made from it → its workspace path
function retain(dir, tag) {
  const [l, product, ...rest] = rel(dir).split('/'), to = [l, product, PATHS.RETAINED, tag, ...rest].join('/'), abs = path.join(PATHS.ROOT, to);
  if (!fs.existsSync(abs)) { rm(abs + '.tmp'); fs.cpSync(dir, abs + '.tmp', { recursive: true }); fs.renameSync(abs + '.tmp', abs); }
  return to;
}
// equal content with another private map is another copy: an experience is bound to the exact one
const copyTag = (dir, id) => { const f = PATHS.internal(dir, 'private-map.json'); return sha256(id + (fs.existsSync(f) ? sha256(fs.readFileSync(f)) : '')).slice(0, 16); };
function keepFor(experience, entries) {
  const f = PATHS.internal(PATHS.resolveStored(experience), 'retained.json'), j = readJSON(f);
  put(f, json({ schema_name: 'retained-references', schema_version: '1', active: true, items: { ...entries, ...(j && j.active !== false ? j.items : {}) } }));   // what it keeps already stays
}
function freeName(p) { let t = p, n = 1; while (fs.existsSync(path.join(PATHS.ROOT, t))) t = p + '-' + ++n; return t; }
// the folder moves of one change, with a journal: an interruption is taken back by the next command (recover)
function moveAll(moves, stage, what) {
  put(journal(), json({ pid: process.pid, stage: rel(stage), moves }));
  try {
    for (const [from, to] of moves) {
      const t = path.join(PATHS.ROOT, to); if (fs.existsSync(t)) throw new Error('target exists: ' + to);
      fs.mkdirSync(path.dirname(t), { recursive: true }); fs.renameSync(path.join(PATHS.ROOT, from), t);
      if (process.env.FACTORY_TEST_STOP && to.endsWith(process.env.FACTORY_TEST_STOP)) process.kill(process.pid, 'SIGKILL');   // tests: the computer stops here
    }
  } catch (e) { recover(); throw new Error('nothing was ' + what + ' (' + e.message + (/EPERM|EBUSY|EACCES/.test(e.code || '') ? ': a file is open in another program' : '') + ')'); }
}
// before a reference leaves the library: the experiences made from it keep a copy of it
function keepForDependents(x, dir, more = {}) { if (x.used_by && x.used_by.length) { const entries = { [x.id]: retain(dir, copyTag(dir, x.here)), ...more }; for (const u of x.used_by) keepFor(u, entries); } }
function install(b, P, approved = []) {
  const units = new Set(P.items.filter(x => (approved.includes(x.id) || x.status === 'update') && x.rec && P.worlds.get(x.rec) === 'replace').map(x => x.rec));
  const take = P.items.filter(x => x.status === 'new' || x.status === 'update' || (x.status === 'replace' && (approved.includes(x.id) || units.has(x.rec))));
  const out = (P.withdraw || []).filter(x => !x.local || approved.includes(x.id));
  // a world new here for references that are already here unchanged (a Demo Reference whose world was prepared later): the world alone
  const worldOnly = [...P.worlds].filter(([r, st]) => st === 'new' && !take.some(x => x.rec === r)).map(([r]) => r);
  const none = { installed: [], updated: [], replaced: [], withdrawn: [], worlds: [] };
  if (!take.length && !worldOnly.length && !out.length) return none;
  const stage = scratch('import'), recs = [...new Set([...take.map(x => x.rec).filter(r => r && ['new', 'replace'].includes(P.worlds.get(r))), ...worldOnly])];
  try {
    const moves = [], aside = d => { const to = freeName('archive/' + today() + '/' + rel(d)); moves.push([rel(d), to]); return to; }, gone = [];
    if (take.length || worldOnly.length) {
      b.unpack(stage);
      for (const s of stagedItems(stage)) if (!take.some(x => x.id === s.id)) rm(s.dir);
      const E = validate(stage); if (E.length) throw new Error('its references did not pass the check; nothing was installed:\n- ' + E.join('\n- '));
    } else startStage(stage);
    for (const x of take.filter(x => x.exists)) {
      const dir = PATHS.resolveId(x.id);
      keepForDependents(x, dir, recs.includes(x.rec) && fs.existsSync(PATHS.worlds(x.rec)) ? { ['world:' + x.rec]: retain(PATHS.worlds(x.rec), worldId(worldText(x.rec))) } : {});
      aside(dir);
    }
    // withdrawn from the bundle: archived like a removal (restore brings it back); its business world stays for the others and for a restore
    for (const x of out) { const dir = PATHS.resolveId(x.id); keepForDependents(x, dir); gone.push([x.id, rel(dir), aside(dir)]); }
    for (const r of recs) { if (fs.existsSync(PATHS.worlds(r))) aside(PATHS.worlds(r)); const s = stagedWorld(stage, r); moves.push([rel(s), 'library/' + path.relative(path.join(stage, 'library'), s).split(path.sep).join('/')]); }
    for (const s of stagedItems(stage)) moves.push([rel(s.dir), ['library', s.product, 'references', s.kind, s.name].join('/')]);
    moveAll(moves, stage, 'installed');
    for (const c of b.concepts) put(path.join(PATHS.ROOT, c.at), c.data);
    for (const e of b.ecosystems) ECO.register(e);
    joinScopes(b.manifest);
    if (gone.length) { const R = installed(); for (const [id, from, at] of gone) R.removed[id] = { at, from, date: today(), by: 'bundle', bundles: [b.manifest.id] }; saveInstalled(R); }
    fs.rmSync(journal()); PATHS.forget();
    for (const x of take) MF.write(PATHS.resolveId(x.id));
    return { installed: take.filter(x => !x.exists).map(x => x.id), updated: take.filter(x => x.exists && x.status === 'update').map(x => x.id), replaced: take.filter(x => x.exists && x.status !== 'update').map(x => x.id), withdrawn: out.map(x => x.id), worlds: recs };
  } finally { if (!fs.existsSync(journal())) rm(stage); }
}
// the bundle is installed as far as it goes: the record names its version and content
function finish(m) { const R = installed(); R.bundles[m.id] = entryOf(m); delete R.removed_bundles[m.id]; saveInstalled(R); }

// ---- removing and restoring (D-P29) ----
// references leave the library: into the archive (restore brings them back) or, permanent, deleted. The experiences made from them keep a copy.
// list: [{ id, here, used_by }]; how: { by: 'you', bundles: [ids], permanent }
function remove(list, how) {
  const stage = scratch('remove'), moves = [], gone = [];
  for (const x of list) { const dir = PATHS.resolveId(x.id); keepForDependents(x, dir); const to = freeName('archive/' + today() + '/' + rel(dir)); moves.push([rel(dir), to]); gone.push([x.id, rel(dir), to]); }
  fs.mkdirSync(stage, { recursive: true }); moveAll(moves, stage, 'removed');
  const R = installed();
  for (const [id, from, at] of gone) { if (how.permanent) rm(path.join(PATHS.ROOT, at)); else R.removed[id] = { at, from, date: today(), by: how.by || 'you', bundles: how.bundles || [] }; }
  if (how.bundle) { const e = R.bundles[how.bundle]; if (e) { R.removed_bundles[how.bundle] = { ...e, removed: today(), permanent: !!how.permanent }; delete R.bundles[how.bundle]; } }
  saveInstalled(R); fs.rmSync(journal()); rm(stage); PATHS.forget();
  return gone.map(g => g[0]);
}
// a removed reference back where it was → its workspace path; throws when it cannot
function restore(id) {
  const R = installed(), e = R.removed[id];
  if (!e) throw new Error(fs.existsSync(PATHS.resolveId(id)) ? id + ' is in the library' : id + ' is not in the archive (removed for good, or never removed): install its bundle again');
  if (!e.at) { delete R.removed[id]; saveInstalled(R); return null; }   // removed for good: no longer held back, its bundle brings it again
  const from = path.join(PATHS.ROOT, e.at), to = path.join(PATHS.ROOT, e.from);
  if (fs.existsSync(to)) throw new Error(id + ' is in the library again: nothing was restored');
  if (!fs.existsSync(from)) throw new Error(id + ': its archived copy (' + e.at + ') is gone: install its bundle again');
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.renameSync(from, to); delete R.removed[id]; saveInstalled(R); PATHS.forget();
  return e.from;
}
// organization scopes the bundle declares; one declared here never changes
function joinScopes(m) {
  const f = PATHS.organizations(), d = readJSON(f) || { schema_name: 'organizations', schema_version: '1', scopes: [] }, taken = new Set(d.scopes.flatMap(s => s.recordings || []));
  const add = (m.organizations || []).filter(s => !d.scopes.some(x => x.id === s.id) && !s.recordings.some(r => taken.has(r)));
  if (add.length) { d.scopes.push(...add.map(s => ({ id: s.id, recordings: s.recordings, statement: 'declared in the bundle ' + m.id, at: today() }))); put(f, json(d)); }
}

// ---- experiences that keep retained references ----
const lsDirs = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(d, e.name)) : [];
const keeping = all => PATHS.LAYOUT !== 3 || !all && !lsDirs(path.join(PATHS.ROOT, 'library')).some(p => fs.existsSync(path.join(p, PATHS.RETAINED))) ? []
  : PATHS.KINDS.flatMap(k => PATHS.owners(k).flatMap(o => lsDirs(o.dir))).filter(d => fs.existsSync(PATHS.internal(d, 'retained.json')));
// the one that a command's words name (its folder, id or part of its name), or null
function experienceOf(args) {
  const list = keeping(); if (!list.length) return null;
  const words = args.filter(a => a.length > 1 && !a.startsWith('--')), inside = (d, a) => { const r = path.relative(d, a); return !r.startsWith('..') && !path.isAbsolute(r); };
  const exact = list.find(d => words.some(a => PATHS.isId(a) ? PATHS.keyOf(a) === PATHS.idOf(d) : inside(d, path.resolve(a)) || inside(d, path.resolve(PATHS.ROOT, a)) || path.basename(d).toLowerCase() === a.toLowerCase()));
  if (exact) return exact;
  const loose = list.filter(d => words.some(a => !PATHS.isId(a) && rel(d).toLowerCase().includes(a.toLowerCase().replace(/\\/g, '/').replace(/\/$/, ''))));
  return loose.length === 1 ? loose[0] : null;
}
// which references it uses from now on: the current ones, or its retained ones
// → null, or why it cannot use the current ones (a reference it keeps was removed from the library)
function follow(dir, current) {
  const f = PATHS.internal(dir, 'retained.json'), j = readJSON(f); if (!j) return null;
  const gone = current ? Object.keys(j.items || {}).filter(k => kindOf(k) && !fs.existsSync(PATHS.resolveId(k))) : [];
  if (gone.length) return gone.join(', ') + ' was removed from the library: this experience keeps its own copy (restore it to use the current one)';
  put(f, json({ ...j, active: !current })); return null;
}

module.exports = { ID, FILE, prepare, identityOf, validate, remarks, seal, open, plan, install, finish, remove, restore, installed, saveInstalled, listedBy, ownership, recover, journal, experienceOf, keeping, follow, folderOf, scratch, kindOf, nameOf, idFor, engineVersion };
