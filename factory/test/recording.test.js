'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// The normalized recording contract (factory/capture/recording.js, docs/contracts/recording.md). Synthetic folders only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const R = require('../capture/recording.js');

function make(over = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-')), I = path.join(d, '_internal');
  fs.mkdirSync(path.join(I, 'previews'), { recursive: true });
  const manifest = { schema_name: 'captures-manifest', schema_version: '1', adapter: 'test-provider', source_fingerprint: 'abc',
    captures: [{ id: 'c1', node_key: 'n1', viewport: { width: 1280, height: 720 }, original_url: 'https://tenant.example.com/a' }], ...over.manifest };
  fs.writeFileSync(path.join(I, 'captures-manifest.json'), JSON.stringify(manifest));
  fs.writeFileSync(path.join(I, 'flow.json'), JSON.stringify({ schema_name: 'flow', steps: over.steps || [{ id: 's1', node_key: 'n1' }, { id: 's2', node_key: 'n1' }] }));
  if (!over.noPreview) fs.writeFileSync(path.join(I, 'previews', 'n1.html'), '<script>const DATA = "H4sI";</script>');
  return d;
}

test('recording contract: a complete recording is valid; without provenance it only warns', () => {
  const v = R.validate(make());
  assert.deepStrictEqual(v.E, []); assert.strictEqual(v.W.length, 1);
  assert.deepStrictEqual(R.validate(make({ manifest: { provenance: { authorization: 'Authorized by the user for internal demos' } } })), { E: [], W: [] });
});

test('recording contract: missing previews, unknown pages, duplicate step ids and empty provenance are errors', () => {
  assert.match(R.validate(make({ noPreview: true })).E.join(' '), /previews\/n1\.html missing/);
  assert.match(R.validate(make({ steps: [{ id: 's1', node_key: 'n9' }] })).E.join(' '), /not a captured page/);
  assert.match(R.validate(make({ steps: [{ id: 's1', node_key: 'n1' }, { id: 's1', node_key: 'n1' }] })).E.join(' '), /no unique id/);
  assert.match(R.validate(make({ manifest: { provenance: { authorization: ' ' } } })).E.join(' '), /authorization statement/);
  assert.match(R.validate(make({ manifest: { adapter: '' } })).E.join(' '), /adapter/);
});

test('recording contract: an archived recording is valid without its previews', () => {
  const d = make({ noPreview: true }); fs.writeFileSync(path.join(d, 'ARCHIVED.json'), '{}');
  const v = R.validate(d); assert.deepStrictEqual(v.E, []); assert.match(v.W.join(' '), /archived/);
});

test('recording: the tenant is the most frequent host of the captured pages', () => {
  assert.strictEqual(R.tenantOf(make()), 'tenant.example.com');
});
