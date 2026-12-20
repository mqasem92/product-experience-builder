'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Readiness and versions (User Experience milestone, Phase 2): the readiness summary (doctor --summary), the Capture version of the newest
// recording read without loading it, the Builder's version from CHANGES.md, and a new service registered on the user's confirmation.
// Synthetic workspaces only; the installation's registry is never written (insertService is tested on text).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { make } = require('./package.js');
const ZIP = require('../platform/zip.js'), ECO = require('../platform/ecosystems.js'), CL = require('../capture/classify.js');
const F = path.resolve(__dirname, '..'), CLI = path.join(F, 'factory.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ready-'));
const env = ws => ({ ...process.env, FACTORY_WORKSPACE: ws, FACTORY_CACHE_DIR: path.join(ws, '.cache') });
const run = (ws, args) => { try { return { code: 0, out: execFileSync(process.execPath, [CLI, ...args], { cwd: os.tmpdir(), env: env(ws), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; } };

test('zip: one entry is read from a file without loading the rest; a missing entry is null', () => {
  const d = tmp();
  try {
    const f = path.join(d, 'a.zip'), big = Buffer.alloc(300000, 7);
    fs.writeFileSync(f, ZIP.write([['big.bin', big], ['manifest.json', Buffer.from('{"recorder":{"version":"1.2.0"}}')]]));
    assert.deepStrictEqual(JSON.parse(ZIP.entry(f, 'manifest.json')), { recorder: { version: '1.2.0' } });
    assert.ok(ZIP.entry(f, 'big.bin').equals(big));
    assert.strictEqual(ZIP.entry(f, 'nothing.json'), null);
    fs.writeFileSync(path.join(d, 'b.zip'), 'not a zip'); assert.throws(() => ZIP.entry(path.join(d, 'b.zip'), 'manifest.json'), /not a ZIP/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('registry: a new service is added as one line in the hand-made layout, and nothing else changes', () => {
  const text = '{\n "schema_name": "ecosystems",\n "schema_version": "1",\n "ecosystems": [\n  {\n   "id": "acme",\n   "title": "Acme",\n   "products": [\n    { "id": "alpha", "title": "Alpha" },\n    { "id": "beta", "title": "Beta", "names": ["B"] }\n   ],\n   "hosts": ["acme.invalid"]\n  },\n  {\n   "id": "zeta",\n   "title": "Zeta",\n   "products": []\n  }\n ]\n}\n';
  const out = ECO.insertService(text, 'acme', { id: 'gamma', title: 'Gamma' });
  assert.strictEqual(out, text.replace('"names": ["B"] }\n', '"names": ["B"] },\n    { "id": "gamma", "title": "Gamma" }\n'), 'one added line; the rest byte-identical');
  const empty = JSON.parse(ECO.insertService(text, 'zeta', { id: 'z1', title: 'Z One' }));
  assert.deepStrictEqual(empty.ecosystems[1].products, [{ id: 'z1', title: 'Z One' }]);
  assert.deepStrictEqual(JSON.parse(ECO.insertService(text, 'zeta', { id: 'z1', title: 'Z One' })).ecosystems[0], JSON.parse(text).ecosystems[0], 'another ecosystem is untouched');
  assert.throws(() => ECO.insertService(text, 'nope', { id: 'x', title: 'X' }), /no ecosystem nope/);
});

test('classification: a service the registry lacks is registered only when the user named it; ids stay unique', () => {
  const e = ECO.get('informatica'), known = e.products[0];
  assert.throws(() => CL.parse('informatica:new-thing', null), /not a registered service of Informatica.*informatica:new-thing=<Name>/);
  const c = CL.parse('informatica:' + known + ',new-thing=New Thing', null);
  assert.deepStrictEqual(c.products, [{ id: 'informatica', services: [known, 'new-thing'] }]);
  assert.deepStrictEqual(c.services, [{ ecosystem: 'informatica', id: 'new-thing', title: 'New Thing' }]);
  const other = ECO.list().find(x => x.id !== 'informatica' && x.products.length);
  assert.throws(() => CL.parse('informatica:' + other.products[0] + '=Taken', null), /already a service of/);
  assert.throws(() => CL.parse('informatica:mulesoft=Taken', null), /already a product/);
  assert.throws(() => CL.parse('informatica:a=A,a=B', null), /named twice/);
  assert.deepStrictEqual(CL.parse('acme-portal=Acme Portal: portal-admin=Admin, reports', null).register[0].products, [{ id: 'portal-admin', title: 'Admin' }, 'reports'], 'a new application keeps its named services');
});

test('classification: a new service of a workspace application is written to the workspace registry on confirmation', () => {
  const ws = tmp();
  try {
    run(ws, ['init', ws]);
    fs.copyFileSync(make({ pages: [{ title: 'People | Acme HR', url: 'https://hr.acme.invalid/a' }] }), path.join(ws, 'inbox', 'guides', 'hr.pxcap'));
    assert.strictEqual(run(ws, ['import', 'hr.pxcap', '--id', 'hr', '--products', 'acme-hr=Acme HR']).code, 0);
    const r = run(ws, ['recording', 'classify', 'hr', '--products', 'acme-hr:payroll=Payroll']);
    assert.strictEqual(r.code, 0, r.out); assert.match(r.out, /Registered the new service Payroll \(acme-hr:payroll\)/);
    const reg = JSON.parse(fs.readFileSync(path.join(ws, 'library', 'ecosystems.json'), 'utf8')).ecosystems.find(x => x.id === 'acme-hr');
    assert.deepStrictEqual(reg.products, [{ id: 'payroll', title: 'Payroll' }]);
    const again = run(ws, ['recording', 'classify', 'hr', '--products', 'acme-hr:payroll']); assert.strictEqual(again.code, 0, again.out); assert.doesNotMatch(again.out, /Registered/);
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
});

test('doctor --summary: readiness, content, waiting items, the Capture version and what can be made, quickly and without the full check', () => {
  const ws = tmp();
  try {
    run(ws, ['init', ws]);
    const empty = JSON.parse(run(ws, ['doctor', '--summary', '--json']).out);
    assert.deepStrictEqual(Object.keys(empty), ['builder', 'workspace', 'setup', 'content', 'waiting', 'capture', 'recent', 'can_make', 'next', 'ready']);
    assert.strictEqual(empty.capture, null); assert.strictEqual(empty.content.demo_references, 0);
    assert.ok(empty.next.some(n => /^Get content/.test(n)), 'an empty workspace points to content');
    assert.ok(/^\d{4}-\d{2}-\d{2}/.test(empty.builder.version || ''), 'the version comes from CHANGES.md');
    fs.copyFileSync(make({ manifest: { recorder: { name: 'Product Experience Capture', version: '9.8.7', browser: 'Test Browser 1' } } }), path.join(ws, 'inbox', 'demos', 'new.pxcap'));
    fs.writeFileSync(path.join(ws, 'inbox', 'knowledge', 'acme-v1.kb.zip'), 'x');
    const t0 = Date.now(), s = JSON.parse(run(ws, ['doctor', '--summary', '--json']).out), ms = Date.now() - t0;
    assert.deepStrictEqual(s.waiting, { recordings: 1, bundles: 0, knowledge_packages: 1 });
    assert.deepStrictEqual(s.capture, { version: '9.8.7', browser: 'Test Browser 1' });
    assert.ok(s.next.some(n => /recording\(s\) waiting/.test(n)) && s.next.some(n => /knowledge package/.test(n)));
    assert.ok(ms < 3000, 'the summary takes ' + ms + ' ms');
    const text = run(ws, ['doctor', '--summary']); assert.strictEqual(text.code, 0); assert.match(text.out, /^Product Experience Builder /); assert.match(text.out, /Waiting in the inbox: 1 recording/);
    assert.doesNotMatch(text.out, /manifest|stored reference|layout/i, 'plain words, no internal terms');
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
});

test('conversation: COMMUNICATION.md is the single source of how the Builder talks; skills and standards cite it and define no presentation of their own (COMMUNICATION-2, -4, L-193)', () => {
  const root = path.resolve(F, '..'), skills = path.join(root, '.claude', 'skills'), STD = path.join(F, 'standards'), COMM = path.join(STD, 'shared', 'COMMUNICATION.md');
  const line = 'Conversation: `factory/standards/shared/COMMUNICATION.md` defines how to talk to the user (tone, format, questions, progress, delivery, problems); this skill says what to accomplish and ask.';
  const emoji = /[🌀-🫿☀-⛿✀-➿]️|[🌀-🫿]|[⏳✅⚙]/u;
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []);
  const skillFiles = fs.readdirSync(skills).map(d => path.join(skills, d, 'SKILL.md')).filter(fs.existsSync);
  for (const f of skillFiles) assert.ok(fs.readFileSync(f, 'utf8').includes(line), path.relative(root, f) + ' lacks the Conversation line');
  const rel = f => path.relative(root, f);
  for (const f of [...skillFiles, ...walk(STD).filter(f => f !== COMM), path.join(root, '.claude', 'agents', 'factory-author.md')]) {
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(!/AskUserQuestion|multiSelect/.test(t), rel(f) + ' defines how a question is presented: cite COMMUNICATION-4 instead');
    const m = t.match(emoji); assert.ok(!m, rel(f) + ' uses an emoji: ' + (m && m[0]));
  }
  const c = fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), m = c.match(emoji);
  assert.ok(!m, 'CLAUDE.md uses an emoji'); assert.match(c, /COMMUNICATION.md` is the single source of truth/);
});
