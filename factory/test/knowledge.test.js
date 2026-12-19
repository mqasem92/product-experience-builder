'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Knowledge Bases (docs/contracts/ecosystems.md): an item reaches those of its own products only, the search server is asked by id,
// and findings from another product are reported. Synthetic workspace and Knowledge Bases; the retrieval runtime is never started.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const F = path.resolve(__dirname, '..'), CLI = path.join(F, 'factory.js');
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kb-'));
const write = (root, rel, data) => { const f = path.join(root, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data)); };
function setting(...bases) {
  const ws = dir(), home = path.join(ws, 'bases'); fs.mkdirSync(home); for (const b of bases) write(home, b + '/kb.json', '{}');
  write(ws, 'workspace.json', { schema_name: 'factory-workspace', schema_version: '1', layout: 3 });
  for (const [id, products] of [['r-one', [{ id: 'informatica', services: ['cdgc'] }]], ['r-two', [{ id: 'acme', services: ['billing'] }]], ['r-mixed', [{ id: 'informatica', services: [] }, { id: 'acme', services: [] }]], ['r-none', [{ id: 'nobody', services: [] }]]]) {
    write(ws, 'library/x/recordings/demos/' + id + '/_internal/classification.json', { schema_name: 'product-classification', schema_version: '1', products, confirmed_at: '2026-12-11' });
    write(ws, 'library/x/recordings/demos/' + id + '/_internal/captures-manifest.json', { captures: [] });
  }
  write(ws, 'library/ecosystems.json', { schema_name: 'ecosystems', schema_version: '1', ecosystems: [{ id: 'acme', title: 'Acme', products: ['billing', 'crm'], hosts: ['acme.invalid'], knowledge_bases: ['acme-core', { id: 'acme-crm', services: ['crm'] }] }] });
  const env = { ...process.env, FACTORY_WORKSPACE: ws, FACTORY_CACHE_DIR: path.join(ws, '.cache'), FACTORY_KNOWLEDGE_BASES: home };
  const run = (args, input) => { const r = spawnSync(process.execPath, args, { cwd: os.tmpdir(), env, encoding: 'utf8', input }); return { code: r.status, out: r.stdout + r.stderr }; };
  return { ws, run, search: (id, ...more) => run([CLI, 'knowledge', 'search', 'words', ...(id ? ['--for', id] : []), ...more]),
    bases: id => JSON.parse(run(['-e', 'const R = require(' + JSON.stringify(F + '/platform/knowledge.js') + '), P = require(' + JSON.stringify(F + '/library/products.js') + '), D = require(' + JSON.stringify(F + '/platform/paths.js') + '); console.log(JSON.stringify(R.bases(P.of(D.resolveId(' + JSON.stringify(id) + ')))))']).out),
    end: () => fs.rmSync(ws, { recursive: true, force: true }) };
}

test('knowledge: an item reaches the installed Knowledge Bases of its own products, and no other', () => {
  const s = setting('informatica', 'mulesoft', 'acme-core', 'acme-crm');
  try {
    assert.deepStrictEqual(s.bases('recording:demos/r-one'), ['informatica']);
    assert.deepStrictEqual(s.bases('recording:demos/r-two'), ['acme-core'], 'several Knowledge Bases of a platform: by the services shown');
    assert.deepStrictEqual(s.bases('recording:demos/r-mixed'), ['informatica', 'acme-core', 'acme-crm']);
    assert.deepStrictEqual(s.bases('recording:demos/r-none'), [], 'an unknown application has none');
    assert.match(s.search('recording:demos/r-none').out, /no Knowledge Base for/);
    assert.match(s.search('').out, /say what it is for/); assert.match(s.search('mulesoft').out, /is not a recording/);
    assert.match(s.search('recording:demos/r-one', '--in', 'mulesoft').out, /the item decides/);
    const r = s.run([CLI, 'knowledge', 'read', 'mulesoft:0123456789-0123456789ab', '--for', 'recording:demos/r-one']);
    assert.strictEqual(r.code, 1); assert.match(r.out, /not a passage of this item/);
  } finally { s.end(); }
  const only = setting('mulesoft');   // the only one installed is not the item's
  try { assert.deepStrictEqual(only.bases('recording:demos/r-one'), []); assert.strictEqual(only.search('recording:demos/r-one').code, 1); } finally { only.end(); }
});

test('knowledge: the search server is asked by the ids of installed Knowledge Bases only', () => {
  const s = setting('informatica', 'mulesoft'), guard = q => s.run([path.join(F, 'knowledge', 'guard.js')], typeof q === 'string' ? q : JSON.stringify({ tool_input: q }));
  try {
    assert.strictEqual(guard({ query: 'x', knowledge_bases: ['informatica'] }).code, 0);
    for (const q of [{ query: 'x' }, { knowledge_bases: [] }, { knowledge_bases: ['Customer 360'] }, { knowledge_bases: ['informatica', 'other'] }, 'not json']) { const r = guard(q); assert.strictEqual(r.code, 2, JSON.stringify(q)); assert.match(r.out, /Installed: informatica, mulesoft/); }
  } finally { s.end(); }
});

test('knowledge: a finding or concept from another product\'s Knowledge Base is an error', () => {
  const s = setting('informatica', 'mulesoft'), at = 'library/x/recordings/demos/r-one/_internal/intelligence/product-docs.md', REF = ':0123456789-0123456789ab';
  try {
    write(s.ws, at, 'Source: a.pdf p.1 (informatica' + REF + ')'); assert.doesNotMatch(s.run([CLI, 'doctor']).out, /another product/);
    write(s.ws, at, 'Source: b.md (mulesoft' + REF + ')'); const r = s.run([CLI, 'doctor']); assert.match(r.out, /another product's Knowledge Base \(mulesoft\)/); assert.strictEqual(r.code, 1);
    write(s.ws, 'library/acme/concepts/billing/concepts.json', { schema_name: 'product-concepts', schema_version: '1', product: 'billing', title: 'Billing', knowledge: { knowledge_base: 'acme-core', version: 1, checked_at: '2026-12-11' }, concepts: [{ id: 'asset-type:invoice', name: 'Invoice', kind: 'asset-type', definition: 'A request for payment.', sources: [{ doc: 'b', ref: 'mulesoft' + REF }] }] });
    const check = '{const C = require(' + JSON.stringify(F + '/knowledge/concepts.js') + '); console.log(JSON.stringify(C.check("billing", [{ id: "acme-core", version: 2 }])))}';
    const v = JSON.parse(s.run(['-e', check]).out);
    assert.ok(v.E.some(e => /not from a Knowledge Base of billing/.test(e)), JSON.stringify(v)); assert.ok(v.W.some(w => /version 2 is installed/.test(w)), JSON.stringify(v));
  } finally { s.end(); }
});

test('knowledge: optional: without Knowledge Bases every command works; only packages are taken from the inbox', () => {
  const s = setting();
  try { const r = s.run([CLI, 'knowledge']); assert.strictEqual(r.code, 0, r.out); assert.match(r.out, /none installed/); assert.strictEqual(s.run([CLI, 'status']).code, 0); } finally { s.end(); }
});
