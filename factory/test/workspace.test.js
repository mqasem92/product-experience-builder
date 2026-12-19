'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// The workspace (docs/contracts/workspace.md): roots, layouts, logical ids, init, doctor, migration. Synthetic workspaces
// in temporary folders only; every check runs in a child process with its own FACTORY_WORKSPACE.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const ENGINE = path.resolve(__dirname, '..', '..'), CLI = path.join(ENGINE, 'factory', 'factory.js'), PATHS_JS = path.join(ENGINE, 'factory', 'platform', 'paths.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ws-'));
const run = (ws, args) => { try { return { code: 0, out: execFileSync(process.execPath, [CLI, ...args], { cwd: os.tmpdir(), env: { ...process.env, FACTORY_WORKSPACE: ws }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; } };
const paths = (ws, expr) => JSON.parse(execFileSync(process.execPath, ['-e', 'const P = require(' + JSON.stringify(PATHS_JS) + '); const r = p => P.relPath(p); console.log(JSON.stringify(' + expr + '))'],
  { env: { ...process.env, FACTORY_WORKSPACE: ws }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
const write = (ws, rel, data) => { const f = path.join(ws, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n'); return f; };

test('workspace: FACTORY_WORKSPACE selects the content root; the engine stays the installation', () => {
  const ws = tmp();
  assert.deepStrictEqual(paths(ws, '[P.WORKSPACE, P.ENGINE, P.LAYOUT]'), [ws, ENGINE, 3], 'a new, empty workspace is organized by product (layout 3) by default');
  fs.mkdirSync(path.join(ws, 'library', 'references'), { recursive: true }); assert.strictEqual(paths(ws, 'P.LAYOUT'), 2, 'layout 2 content without workspace.json stays layout 2'); fs.rmSync(path.join(ws, 'library'), { recursive: true });
  fs.mkdirSync(path.join(ws, 'recordings', 'demos', 'x'), { recursive: true });
  assert.strictEqual(paths(ws, 'P.LAYOUT'), 1, 'a workspace with layout 1 content and no workspace.json stays layout 1 until migrated');
});

test('workspace: init creates an empty layout 3 workspace and refuses existing ones', () => {
  const ws = tmp(), r = run(ws, ['init', ws]);
  assert.strictEqual(r.code, 0, r.out);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ws, 'workspace.json'), 'utf8')).layout, 3);
  for (const d of ['inbox/demos', 'inbox/knowledge', 'library', 'experiences']) assert.ok(fs.existsSync(path.join(ws, d)), d);
  assert.match(run(ws, ['init', ws]).out, /already a workspace/);
  const old = tmp(); fs.mkdirSync(path.join(old, 'references')); assert.match(run(old, ['init', old]).out, /layout 1 workspace/);
});

test('workspace: layout 2 places deliverables in experiences/<context>/ and names them by logical id', () => {
  const ws = tmp(); write(ws, 'workspace.json', { schema_name: 'factory-workspace', schema_version: '1', layout: 2 });
  const r = paths(ws, `{
    ref: r(P.references('guides', 'g1')), rec: r(P.recordings('demos', 'd1')), world: r(P.worlds('r1')), prof: r(P.customers('acme', 'customer.json')),
    gen: r(P.outputs('guides', 'cdgc-fundamentals', 'o1')), cust: r(P.outputs('demos', 'acme', 'd2')),
    id1: P.idOf(P.outputs('guides', 'acme', 'o2')), id2: P.idOf(P.references('guides', 'g1')), id3: P.idOf(P.customers('acme')),
    back: r(P.resolveStored('guide-output:cdgc-fundamentals/o1')), legacy: r(P.resolveStored('references/guides/g1')), file: r(P.resolveStored('customers/acme/customer.json')),
    generic: P.legacyId('outputs/guides/general/o3'), ctxId: P.idOf(path.join(P.ROOT, 'experiences', 'acme')),
    key: [P.keyOf('references/guides/g1'), P.keyOf('guide-reference:g1@abc')], kind: P.kindOf(P.outputs('guides', 'acme', 'o2')) }`);
  assert.strictEqual(r.ref, 'library/references/guides/g1'); assert.strictEqual(r.rec, 'library/recordings/demos/d1');
  assert.strictEqual(r.world, 'library/worlds/r1'); assert.strictEqual(r.prof, 'experiences/acme/profile/customer.json');
  assert.strictEqual(r.gen, 'experiences/cdgc-fundamentals/guides/o1'); assert.strictEqual(r.cust, 'experiences/acme/demos/d2');
  assert.deepStrictEqual([r.id1, r.id2, r.id3], ['guide-output:acme/o2', 'guide-reference:g1', 'customer:acme']);
  assert.strictEqual(r.back, 'experiences/cdgc-fundamentals/guides/o1'); assert.strictEqual(r.legacy, 'library/references/guides/g1'); assert.strictEqual(r.file, 'experiences/acme/profile/customer.json');
  assert.strictEqual(r.generic, 'guide-output:o3/o3', 'a layout 1 generic guide becomes its own context');
  assert.strictEqual(r.ctxId, null, 'a context folder is not a customer: only its profile is');
  assert.deepStrictEqual(r.key, ['guide-reference:g1', 'guide-reference:g1']);
  assert.deepStrictEqual([r.kind.stage, r.kind.kind, r.kind.owner, r.kind.id], ['outputs', 'guides', 'acme', 'o2']);
});

test('workspace: an unknown layout is refused, never guessed', () => {
  const ws = tmp(); write(ws, 'workspace.json', { schema_name: 'factory-workspace', layout: 9 });
  assert.throws(() => paths(ws, 'P.LAYOUT'));
});

test('workspace: migrate shows a dry run, then moves items and rewrites stored references to ids (formatting kept)', () => {
  const ws = tmp();
  write(ws, 'references/guides/g1/_internal/source.json', { recording: 'r1' });
  write(ws, 'references/demos/d1/_internal/flow.json', { id: 'f' });
  write(ws, 'customers/acme/customer.json', { name: 'Acme' });
  const pins = write(ws, 'outputs/guides/acme/o1/_internal/compose/pins.json', '{\n    "pins": [ { "reference": "references/guides/g1", "revision": "abc" } ],\n    "note": "references/guides/g1 is mentioned in text"\n}\n');
  write(ws, 'outputs/guides/general/o2/_internal/history/r001/revision.json', { references: ['references/guides/g1@abc'] });
  write(ws, 'outputs/demos/acme/d2/_internal/customer/request.json', { customer: 'customers/acme', reference: 'references/demos/d1', sources: ['customers/acme/customer.json'] });
  const dry = run(ws, ['workspace', 'migrate']);
  assert.strictEqual(dry.code, 0, dry.out); assert.match(dry.out, /dry run/); assert.ok(fs.existsSync(pins), 'the dry run changes nothing');
  const r = run(ws, ['workspace', 'migrate', '--apply']); assert.strictEqual(r.code, 0, r.out);
  const p2 = path.join(ws, 'experiences', 'acme', 'guides', 'o1', '_internal', 'compose', 'pins.json');
  assert.strictEqual(fs.readFileSync(p2, 'utf8'), '{\n    "pins": [ { "reference": "guide-reference:g1", "revision": "abc" } ],\n    "note": "references/guides/g1 is mentioned in text"\n}\n');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(ws, 'experiences', 'o2', 'guides', 'o2', '_internal', 'history', 'r001', 'revision.json'), 'utf8')).references, ['guide-reference:g1@abc']);
  const q = JSON.parse(fs.readFileSync(path.join(ws, 'experiences', 'acme', 'demos', 'd2', '_internal', 'customer', 'request.json'), 'utf8'));
  assert.deepStrictEqual([q.customer, q.reference, q.sources[0]], ['customer:acme', 'demo-reference:d1', 'customer:acme#customer.json']);
  assert.ok(fs.existsSync(path.join(ws, 'experiences', 'acme', 'profile', 'customer.json')));
  assert.ok(fs.existsSync(path.join(ws, 'library', 'references', 'guides', 'g1')) && !['references', 'outputs', 'customers'].some(d => fs.existsSync(path.join(ws, d))));
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ws, 'workspace.json'), 'utf8')).layout, 2);
  assert.match(run(ws, ['workspace', 'migrate']).out, /layout 2 → 3/);
});

test('workspace: content hashes are notation-independent (ids count as their layout 1 paths)', () => {
  const ws = tmp();
  const r = paths(ws, `[P.canonicalText(Buffer.from('{"a":"guide-reference:g1@abc","b":"customer:acme#customer.json","c":"x:y","d":"guide-output:acme/o1"}')),
    Buffer.isBuffer(P.canonicalText(Buffer.from('{"a":"references/guides/g1"}'))), P.canonicalText(Buffer.from('{"a":"guide-reference:g1"}')), P.canonicalText(Buffer.from('{"a":"guide-reference:g2"}'))]`);
  assert.strictEqual(r[0], '{"a":"references/guides/g1@abc","b":"customers/acme/customer.json","c":"x:y","d":"outputs/guides/acme/o1"}');
  assert.strictEqual(r[1], true, 'text without ids is hashed as its original bytes');
  assert.deepStrictEqual([r[2], r[3]], ['{"a":"references/guides/g1"}', '{"a":"references/guides/g2"}'], 'repeated calls do not skip matches');
});

test('workspace: item manifests name the item by id, list what it requires, and doctor --fix writes them', () => {
  const ws = tmp(); write(ws, 'workspace.json', { schema_name: 'factory-workspace', schema_version: '1', layout: 2 });
  write(ws, 'library/references/guides/g1/_internal/source.json', { recording: 'r1' });
  write(ws, 'library/references/guides/g1/_internal/story.json', { title: 'Create a Thing' });
  write(ws, 'library/references/guides/g1/guide.html', '<!DOCTYPE html>');
  const m = JSON.parse(execFileSync(process.execPath, ['-e', 'console.log(JSON.stringify(require(' + JSON.stringify(path.join(ENGINE, 'factory', 'library', 'manifest.js')) + ').build(process.argv[1])))', path.join(ws, 'library', 'references', 'guides', 'g1')],
    { env: { ...process.env, FACTORY_WORKSPACE: ws }, encoding: 'utf8' }));
  assert.deepStrictEqual([m.schema_name, m.id, m.kind, m.title, m.entry], ['factory-manifest', 'guide-reference:g1', 'guide-reference', 'Create a Thing', 'guide.html']);
  assert.deepStrictEqual(m.requires.map(x => x.id), ['world:r1']);
  let d = run(ws, ['doctor']); assert.match(d.out, /1 item\(s\) without manifest.json/);
  d = run(ws, ['doctor', '--fix']); assert.match(d.out, /1 written/); assert.match(d.out, /requires world:r1, which is not in this workspace/);
  write(ws, 'library/worlds/r1/world.json', { product: null });
  d = run(ws, ['doctor']); assert.doesNotMatch(d.out, /without manifest|requires world/);
});

test('library uses: a workspace path and the logical id find the same dependents (layout 2)', () => {
  const ws = tmp(); write(ws, 'workspace.json', { schema_name: 'factory-workspace', schema_version: '1', layout: 2 });
  write(ws, 'library/references/guides/zz-ref/guide.json', { title: 'Z' });
  write(ws, 'experiences/zz-context/guides/zz-guide/_internal/compose/pins.json', { pins: [{ reference: 'guide-reference:zz-ref' }] });
  try {
    const byId = run(ws, ['library', 'uses', 'guide-reference:zz-ref']), byPath = run(ws, ['library', 'uses', 'library/references/guides/zz-ref']);
    assert.match(byId.out, /guide-output:zz-context\/zz-guide/);
    assert.strictEqual(byPath.out, byId.out, 'the path form resolves to the same key as the logical id');
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
});

test('workspace: without FACTORY_WORKSPACE or factory.local.json the workspace is <installation>/workspace/', () => {
  if (fs.existsSync(path.join(ENGINE, 'factory.local.json')) || !fs.existsSync(path.join(ENGINE, 'workspace'))) return;   // a configured installation
  // the child stands for a user's run (it only prints the path): not a test process, so the test-isolation guard does not apply
  const env = { ...process.env }; delete env.FACTORY_WORKSPACE; delete env.NODE_TEST_CONTEXT;
  const w = execFileSync(process.execPath, ['-e', 'console.log(require(' + JSON.stringify(PATHS_JS) + ').WORKSPACE)'], { env, encoding: 'utf8' }).trim();
  assert.strictEqual(w, path.join(ENGINE, 'workspace'));
});

test('compose: a guide without a customer names its own context; a customer\'s context needs the customer', () => {
  const ws = tmp(); write(ws, 'workspace.json', { schema_name: 'factory-workspace', schema_version: '1', layout: 2 });
  write(ws, 'experiences/acme/profile/customer.json', { name: 'Acme' });
  const plan = { request: 'r', customer: null, sequence: [], approval: null };
  write(ws, 'experiences/cdgc-fundamentals/guides/g/_internal/compose/request.json', plan);
  write(ws, 'experiences/acme/guides/g/_internal/compose/request.json', plan);
  try {
    assert.doesNotMatch(run(ws, ['guide', 'compose', 'check', path.join(ws, 'experiences', 'cdgc-fundamentals', 'guides', 'g')]).out, /belongs/);
    assert.match(run(ws, ['guide', 'compose', 'check', path.join(ws, 'experiences', 'acme', 'guides', 'g')]).out, /belongs to a customer/);
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
});

test('import: only .pxcap packages are recordings; HAR and ZIP files are refused and stay in the inbox (D-P23)', () => {
  const ws = tmp(); run(ws, ['init', ws]);
  for (const f of ['old.har', 'old.har.gz', 'old.zip']) {
    write(ws, 'inbox/demos/' + f, '{}');
    const r = run(ws, ['import', f, '--id', 'old']);
    assert.notStrictEqual(r.code, 0); assert.match(r.out, /not a recording: a \.pxcap package/);
    assert.ok(fs.existsSync(path.join(ws, 'inbox', 'demos', f)), f + ' stays');
  }
  assert.ok(!fs.existsSync(path.join(ws, 'library', 'informatica')));
  assert.match(run(ws, ['capture', 'login']).out, /usage: factory\.js/);
});
