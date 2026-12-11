'use strict';
// Reference bundles (docs/contracts/bundle.md): package safety, masking, identity, import outcomes, replacement that keeps experiences,
// approval of plans. Synthetic workspaces only; building real references is covered by the acceptance run of the milestone.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const ZIP = require('../platform/zip.js'), ST = require('../platform/store.js'), { sha256 } = require('../platform/util.js');
const F = path.resolve(__dirname, '..'), CLI = path.join(F, 'factory.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-'));
const env = (ws, more) => ({ ...process.env, FACTORY_WORKSPACE: ws, FACTORY_CACHE_DIR: path.join(ws, '.cache'), FACTORY_KNOWLEDGE_BASES: path.join(ws, 'kb'), ...more });
const run = (ws, args, more) => { try { return { code: 0, out: execFileSync(process.execPath, [CLI, ...args], { cwd: os.tmpdir(), env: env(ws, more), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; } };
const evaluate = (ws, expr) => JSON.parse(execFileSync(process.execPath, ['-e', 'const F = ' + JSON.stringify(F) + ', P = require(F + "/platform/paths.js"), B = require(F + "/library/bundle.js"); console.log(JSON.stringify(' + expr + '))'], { env: env(ws), encoding: 'utf8' }));
const write = (ws, rel, data) => { const f = path.join(ws, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)); return f; };
const has = (ws, rel) => fs.existsSync(path.join(ws, ...rel.split('/'))), read = (ws, rel) => JSON.parse(fs.readFileSync(path.join(ws, ...rel.split('/')), 'utf8'));
const space = () => { const ws = tmp(); run(ws, ['init', ws]); return ws; };
const withSpaces = (n, fn) => { const l = Array.from({ length: n }, space); try { fn(...l); } finally { for (const w of l) fs.rmSync(w, { recursive: true, force: true }); } };
const code = out => (/--approve ([0-9a-f]{8})/.exec(out) || [])[1];

// the files of a small sound Reference Demo
function demoFiles(text) {
  return { 'manifest.json': { schema_name: 'factory-manifest', schema_version: '1', title: 'Demo', requires: [] }, '_internal/previews/n.html': '<script>const DATA = "' + ST.gz('<p>x</p>') + '";</script>', 'demo.html': '<p>demo</p>', '_internal/flow.json': { id: 'f', title: 'Demo ' + text, source_fingerprint: text, steps: [] },
    '_internal/captures-manifest.json': { captures: [] }, '_internal/intelligence/evidence.json': {}, '_internal/intelligence/reference-knowledge.json': {} };
}
const guideFiles = (rec, text) => ({ 'manifest.json': { title: 'Guide' }, 'guide.html': 'x', '_internal/source.json': { recording: rec }, '_internal/guide.json': { text } });
// a bundle file of { '<kind>/<id>': files } as another installation would make it
function bundle(file, items, over = {}) {
  const entries = [], list = [];
  for (const [k, files] of Object.entries(items)) { const [kind, id] = k.split('/');
    for (const [p, d] of Object.entries(files)) entries.push(['items/' + k + '/' + p, Buffer.from(typeof d === 'string' ? d : JSON.stringify(d))]);
    list.push({ id: (kind === 'demos' ? 'demo' : 'guide') + '-reference:' + id, title: id, revision: 'r', identity: over.identity ? over.identity(k) : 'i-' + id, products: over.products || [{ id: 'informatica', services: [] }], capabilities: [], world: null, concepts: over.concepts || [] }); }
  for (const [rec, w] of Object.entries(over.worlds || {})) { entries.push(['worlds/' + rec + '/world.json', Buffer.from(JSON.stringify(w))]); for (const i of list) if (kindG(i)) i.world = rec; }
  if (over.entries) entries.push(...over.entries);
  const nm = /([a-z0-9-]+)-v(\d+)\.pxbundle$/.exec(file);
  const m = { schema_name: 'reference-bundle', schema_version: '1', id: nm[1], version: +nm[2], title: 'T', engine: { minimum: '1.0.0' }, products: over.products || [{ id: 'informatica', services: [] }], knowledge: [], items: list, created: '2026-01-01',
    worlds: Object.entries(over.worlds || {}).map(([recording, w]) => ({ recording, identity: sha256(JSON.stringify(w)).slice(0, 16) })), ecosystems: over.ecosystems || [], organizations: [], files: entries.map(([p, d]) => ({ path: p, size: d.length, sha256: sha256(d) })), ...over.manifest };
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, ZIP.write([['bundle.json', Buffer.from(JSON.stringify(m))], ...(over.tamper ? entries.map(([p, d]) => [p, Buffer.concat([d, Buffer.from('!')])]) : entries)])); return file;
}
const kindG = i => /^guide/.test(i.id);
const inbox = (ws, name) => path.join(ws, 'inbox', 'bundles', name);
const put = (ws, rel, files) => { for (const [p, d] of Object.entries(files)) write(ws, 'library/informatica/references/' + rel + '/' + p, d); };

test('zip: the same files give the same bytes, and are read back', () => {
  const e = [['a/b.txt', Buffer.from('x'.repeat(5000))], ['c', Buffer.from([1, 2])], ['empty', Buffer.alloc(0)]], z = ZIP.write(e);
  assert.deepStrictEqual(z, ZIP.write(e)); const r = ZIP.read(z, /./);
  for (const [n, d] of e) assert.deepStrictEqual(Buffer.from(r.get(n)()), d);
});

test('open: damaged, unsafe, unlisted, newer or misnamed bundles are refused, and nothing is installed', () => withSpaces(1, ws => {
  const d = { 'demos/a': demoFiles('1') }, cases = [['t-v1', { tamper: 1 }, /damaged/], ['u-v1', { entries: [['items/demos/b/x.json', Buffer.from('{}')]] }, /no listed reference/], ['n-v1', { manifest: { engine: { minimum: '99.0.0' } } }, /needs Product Experience Builder 99/],
    ['m-v1', { manifest: { version: 2 } }, /is named m version 1/], ['p-v1', { products: [{ id: '../x', services: [] }] }, /product/], ['r-v1', { products: [{ id: 'retained', services: [] }] }, /product/]];
  for (const [n, over, re] of cases) { bundle(inbox(ws, n + '.pxbundle'), d, over); const r = run(ws, ['bundle', 'import', inbox(ws, n + '.pxbundle')]); assert.match(r.out, re, n); assert.strictEqual(r.code, 1, n); assert.ok(fs.existsSync(inbox(ws, n + '.pxbundle')), 'the file stays'); }
  const evil = { 'demos/a': { ...demoFiles('1'), '../../../x.json': '{}' } }; bundle(inbox(ws, 'e-v1.pxbundle'), evil); assert.match(run(ws, ['bundle', 'import', inbox(ws, 'e-v1.pxbundle')]).out, /missing from the bundle/);
  fs.writeFileSync(inbox(ws, 'z-v1.pxbundle'), 'x'); assert.match(run(ws, ['bundle', 'import', inbox(ws, 'z-v1.pxbundle')]).out, /not a ZIP/);
  assert.ok(!has(ws, 'library/informatica'));
}));

test('sync: new references are installed, identical ones skipped, and nothing waits', () => withSpaces(1, ws => {
  const id = {}; bundle(inbox(ws, 'demo-v1.pxbundle'), { 'demos/a': demoFiles('1') });
  let r = run(ws, ['sync']); assert.strictEqual(r.code, 0, r.out); assert.match(r.out, /Imported: demo-reference:a/); assert.match(r.out, /Ready: ask/);
  assert.ok(has(ws, 'library/informatica/references/demos/a/demo.html') && !fs.existsSync(inbox(ws, 'demo-v1.pxbundle')) && !has(ws, 'library/.installing.json'));
  assert.strictEqual(read(ws, 'library/informatica/references/demos/a/_internal/bundle.json').bundle, 'demo');
  id.a = evaluate(ws, "B.identityOf('demo-reference:a')");
  bundle(inbox(ws, 'demo-v1.pxbundle'), { 'demos/a': demoFiles('1') }, { identity: () => id.a }); r = run(ws, ['sync']); assert.match(r.out, /Skipped, already here and identical: demo-reference:a/);
  assert.match(run(ws, ['inbox']).out, /No recordings/, 'the bundles folder is not a waiting file');
}));

test('unresolved: a reference whose dependencies are missing is not installed; the others are', () => withSpaces(1, ws => {
  bundle(inbox(ws, 'x-v1.pxbundle'), { 'demos/a': demoFiles('1') }, { concepts: ['concepts:nowhere'] });
  const r = run(ws, ['bundle', 'import']); assert.match(r.out, /Unresolved \(not installed/); assert.match(r.out, /nowhere/); assert.ok(!has(ws, 'library/informatica/references')); assert.ok(fs.existsSync(inbox(ws, 'x-v1.pxbundle')));
}));

test('replacement: only with an approved plan; the experience keeps the version it was made from; --keep keeps yours', () => withSpaces(1, ws => {
  bundle(inbox(ws, 'demo-v1.pxbundle'), { 'demos/a': demoFiles('1') }); run(ws, ['sync']);
  write(ws, 'experiences/acme/profile/customer.json', { name: 'Acme' });
  const X = 'experiences/acme/informatica/demos/d'; write(ws, X + '/_internal/customer/customization.json', { reference: 'demo-reference:a' }); write(ws, X + '/_internal/customer/request.json', { customer: 'customer:acme', reference: 'demo-reference:a' }); write(ws, X + '/_internal/flow.json', { id: 'd', steps: [] }); write(ws, X + '/demo.html', 'x');
  const old = fs.readFileSync(path.join(ws, 'library/informatica/references/demos/a/_internal/flow.json'), 'utf8');
  const f = bundle(inbox(ws, 'demo-v2.pxbundle'), { 'demos/a': demoFiles('2') });
  let r = run(ws, ['sync']); assert.match(r.out, /Waiting for a decision/); assert.strictEqual(fs.readFileSync(path.join(ws, 'library/informatica/references/demos/a/_internal/flow.json'), 'utf8'), old); assert.ok(fs.existsSync(f));
  r = run(ws, ['bundle', 'import', f, '--replace', 'all']); const c = code(r.out); assert.ok(c, r.out); assert.match(r.out, /Nothing has been changed/);
  assert.match(run(ws, ['bundle', 'import', f, '--replace', 'all', '--approve', c]).out, /--statement/); assert.match(run(ws, ['bundle', 'import', f, '--replace', 'all', '--approve', '12345678', '--statement', 'yes']).out, /the plan changed/);
  const used = evaluate(ws, "require(F + '/library/library.js').dependents('demo-reference:a')");
  r = run(ws, ['bundle', 'import', f, '--replace', 'all', '--approve', c, '--statement', 'yes, take it']); assert.strictEqual(r.code, 0, r.out); assert.match(r.out, /Replaced: demo-reference:a/);
  assert.match(fs.readFileSync(path.join(ws, 'bundles/HISTORY.md'), 'utf8'), /imported demo version 2, replacing demo-reference:a \(approved: "yes, take it"\)/);
  assert.notStrictEqual(fs.readFileSync(path.join(ws, 'library/informatica/references/demos/a/_internal/flow.json'), 'utf8'), old);
  assert.deepStrictEqual(used, ['demo-output:acme/d']);
  const kept = read(ws, X + '/_internal/retained.json').items['demo-reference:a']; assert.ok(has(ws, kept + '/_internal/flow.json'));
  const seen = evaluate(ws, "P.within(P.resolveId('demo-output:acme/d'), () => P.relPath(P.resolveId('demo-reference:a')))"); assert.strictEqual(seen, kept); assert.strictEqual(evaluate(ws, "P.relPath(P.resolveId('demo-reference:a'))"), 'library/informatica/references/demos/a');
  assert.strictEqual(evaluate(ws, "B.experienceOf(['acme/informatica']) !== null && B.experienceOf(['demo-output:acme/d']) !== null && B.experienceOf(['other']) === null"), true);
  assert.strictEqual(run(ws, ['doctor']).code, 0); fs.rmSync(path.join(ws, 'library/informatica/retained'), { recursive: true }); assert.match(run(ws, ['doctor']).out, /retained demo-reference:a is missing/);
  const g = bundle(inbox(ws, 'demo-v3.pxbundle'), { 'demos/a': demoFiles('3') }); r = run(ws, ['bundle', 'import', g, '--keep']); assert.ok(!fs.existsSync(g)); assert.match(fs.readFileSync(path.join(ws, 'library/informatica/references/demos/a/_internal/flow.json'), 'utf8'), /Demo 2/);
}));

test('interrupted import: the next command takes it back, and it can be repeated', () => withSpaces(1, ws => {
  bundle(inbox(ws, 'two-v1.pxbundle'), { 'demos/a': demoFiles('1'), 'demos/b': demoFiles('2') });
  run(ws, ['bundle', 'import'], { FACTORY_TEST_STOP: 'demos/a' }); assert.ok(has(ws, 'library/.installing.json') && has(ws, 'library/informatica/references/demos/a'));
  const r = run(ws, ['doctor']); assert.match(r.out, /taken back/); assert.ok(!has(ws, 'library/informatica/references/demos/a') && !has(ws, 'library/.installing.json'));
  assert.match(run(ws, ['bundle', 'import']).out, /Imported: demo-reference:a, demo-reference:b/);
}));

test('business worlds: guides of one recording change together or not at all; your own and other guides are never put on another world', () => withSpaces(1, ws => {
  put(ws, 'guides/g1', guideFiles('rec', 'one')); put(ws, 'guides/g2', guideFiles('rec', 'two')); write(ws, 'library/informatica/worlds/rec/world.json', { name: 'A' });
  const same = evaluate(ws, "['g1', 'g2'].map(g => B.identityOf('guide-reference:' + g))"), here = k => same[k === 'guides/g1' ? 0 : 1];
  const status = f => evaluate(ws, `(P => [P.items.map(x => [x.id.slice(16), x.status]), [...P.worlds].map(x => x[1])])(B.plan(B.open(${JSON.stringify(f)})))`);
  const all = { 'guides/g1': guideFiles('rec', 'one'), 'guides/g2': guideFiles('rec', 'two') }, f = n => path.join(ws, n + '-v1.pxbundle');
  assert.deepStrictEqual(status(bundle(f('a'), all, { identity: here, worlds: { rec: { name: 'A' } } })), [[['g1', 'same'], ['g2', 'same']], []]);
  assert.deepStrictEqual(status(bundle(f('b'), all, { identity: here, worlds: { rec: { name: 'B' } } })), [[['g1', 'replace'], ['g2', 'replace']], ['replace']]);
  assert.deepStrictEqual(status(bundle(f('c'), { 'guides/g1': all['guides/g1'], 'guides/g3': guideFiles('rec', 'three') }, { identity: here, worlds: { rec: { name: 'B' } } })), [[['g1', 'same'], ['g3', 'unresolved']], ['unresolved']], 'g2 would change too');
  assert.deepStrictEqual(status(bundle(f('d'), { ...all, 'guides/g1': guideFiles('rec', 'new') }, { identity: k => k === 'guides/g1' ? 'other' : here(k), worlds: { rec: { name: 'B' } } })), [[['g1', 'unresolved'], ['g2', 'same']], ['unresolved']], 'yours was made here');
  assert.deepStrictEqual(status(bundle(f('e'), { 'guides/g3': guideFiles('rec', 'three') }, { worlds: { rec: { name: 'A' } } })), [[['g3', 'new']], []]);
  fs.rmSync(path.join(ws, 'library/informatica/worlds'), { recursive: true });
  assert.deepStrictEqual(status(bundle(f('h'), { 'guides/g3': guideFiles('rec', 'three') }, { worlds: { rec: { name: 'A' } } })), [[['g3', 'unresolved']], ['unresolved']], 'your guides have no world');
  assert.deepStrictEqual(status(bundle(f('g'), { 'guides/g4': guideFiles('rec2', 'x') }, { worlds: { rec2: { name: 'Z' } } })), [[['g4', 'new']], ['new']]);
}));

test('masking: private values, web addresses and drafts stay here; the identity is the same before and after', () => withSpaces(2, (ws, other) => {
  const secret = 'Zephyrine Quux', map = { schema_name: 'content-map', schema_version: '1', entities: [{ from: secret, to: 'Sam Example' }], keep: ['x'] };
  put(ws, 'demos/a', { ...demoFiles('1'), '_internal/private-map.json': map, '_internal/flow.json': { id: 'f', title: 'By ' + secret, steps: [] }, '_internal/captures-manifest.json': { captures: [{ node_key: 'n', original_url: 'https://h.example/a?token=SECRET#/p?x=1' }], source_files: [{ filename: secret + '.pxcap' }] }, '_internal/report.md': secret, '_internal/intelligence/context/x.md': secret, 'edits/history/r1.json': secret });
  const r = evaluate(ws, "(() => { const s = P.cache('t'), id = B.identityOf('demo-reference:a'); return id; })()");
  const to = path.join(other, 'library/informatica/references/demos/a'); evaluate(ws, `(() => { const fs = require('fs'), M = require(F + '/library/library.js'); M.entries = () => [{ path: 'demo-reference:a', state: 'validated', meta: 'current', platforms: [{ id: 'informatica', services: [] }] }]; const C = require('child_process'); const was = C.spawnSync; C.spawnSync = () => ({ status: 0, stdout: '', stderr: '' }); delete require.cache[require.resolve(F + '/library/bundle.js')]; const X = require(F + '/library/bundle.js'); X.prepare(['demo-reference:a'], P.cache('stage')); fs.cpSync(P.cache('stage') + '/library/informatica/references/demos/a', ${JSON.stringify(to)}, { recursive: true }); return 1; })()`);
  const all = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else all.push([path.relative(to, p).split(path.sep).join('/'), fs.readFileSync(p, 'utf8')]); } })(to);
  for (const [f, t] of all) { assert.ok(!t.includes(secret), f); assert.ok(!/SECRET|x=1/.test(t), f); }
  assert.ok(!all.some(([f]) => /report\.md|context\/|history\//.test(f)));
  assert.match(all.find(([f]) => /captures-manifest/.test(f))[1], /"https:\/\/h\.example\/a#\/p"/); assert.match(all.find(([f]) => /flow\.json/.test(f))[1], /By Sam Example/);
  assert.strictEqual(evaluate(other, "B.identityOf('demo-reference:a')"), r, 'made elsewhere from the masked copy: the same identity');
}));

test('received bundles: approved, retired and deleted only with an approved plan; never installed by sync', () => withSpaces(1, ws => {
  const name = 'demo-v1.pxbundle'; bundle(path.join(ws, 'bundles', 'incoming', name), { 'demos/a': demoFiles('1') });
  assert.match(run(ws, ['sync']).out, /No bundles waiting/); assert.ok(!has(ws, 'library/informatica'));
  for (const [what, gone] of [['approve', 'bundles/incoming/' + name], ['retire', 'bundles/informatica/' + name]]) {
    const r = run(ws, ['bundle', what, 'demo']); assert.ok(code(r.out), r.out); assert.ok(has(ws, gone), 'a plan changes nothing');
    const d = run(ws, ['bundle', what, 'demo', '--approve', code(r.out), '--statement', 'yes']); assert.strictEqual(d.code, 0, d.out); assert.ok(!has(ws, gone));
  }
  const day = new Date().toISOString().slice(0, 10); assert.ok(has(ws, 'archive/' + day + '/bundles/informatica/' + name));
  bundle(path.join(ws, 'bundles', 'informatica', name), { 'demos/a': demoFiles('1') }); const r = run(ws, ['bundle', 'delete', 'demo']); run(ws, ['bundle', 'delete', 'demo', '--approve', code(r.out), '--statement', 'yes']); assert.ok(!has(ws, 'bundles/informatica/' + name));
  const h = fs.readFileSync(path.join(ws, 'bundles/HISTORY.md'), 'utf8'); for (const w of ['approved demo version 1', 'retired demo version 1', 'deleted demo version 1']) assert.ok(h.includes(w), w);
}));

test('cross-product bundles install into their own folders', () => withSpaces(1, ws => {
  const p = [{ id: 'informatica', services: [] }, { id: 'mulesoft', services: [] }]; bundle(inbox(ws, 'mix-v1.pxbundle'), { 'demos/m': demoFiles('1') }, { products: p });
  const r = run(ws, ['sync']); assert.strictEqual(r.code, 0, r.out); assert.ok(has(ws, 'library/cross-product/references/demos/m/demo.html'), r.out);
}));

test('a private application and its concepts come with the bundle, and are never replaced', () => withSpaces(1, ws => {
  const eco = { id: 'acme', title: 'Acme', products: ['acme-app'], hosts: [] }, c = { schema_name: 'product-concepts', schema_version: '1', product: 'acme-app', title: 'Acme App', concepts: [] };
  bundle(inbox(ws, 'acme-v1.pxbundle'), { 'demos/a': demoFiles('1') }, { products: [{ id: 'acme', services: [] }], concepts: ['concepts:acme-app'], ecosystems: [eco], entries: [['concepts/acme-app/concepts.json', Buffer.from(JSON.stringify(c))]] });
  const r = run(ws, ['sync']); assert.match(r.out, /Imported: demo-reference:a/); assert.ok(has(ws, 'library/acme/references/demos/a/demo.html') && has(ws, 'library/acme/concepts/acme-app/concepts.json'));
  assert.deepStrictEqual(read(ws, 'library/ecosystems.json').ecosystems.map(e => e.title), ['Acme']);
}));

test('setup of a fresh clone: the inbox alone becomes a workspace', () => withSpaces(1, ws => {
  fs.rmSync(path.join(ws, 'workspace.json')); evaluate(ws, "(() => { const c = console.log; console.log = () => {}; require(F + '/cli/setup.js').structure(P.ROOT); console.log = c; return 1; })()");
  assert.strictEqual(read(ws, 'workspace.json').layout, 3); assert.ok(has(ws, 'inbox/bundles'));
}));
