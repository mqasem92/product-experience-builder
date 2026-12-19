'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Packed folders (factory/platform/archive.js): lossless pack, in-memory verification, corruption detected, restore
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const AR = require('../platform/archive.js'), ST = require('../platform/store.js');
const big = c => 'data:image/png;base64,' + Buffer.alloc(900, c).toString('base64');
const page = (n, html) => '<!DOCTYPE html><title>Capture Preview — ' + n + '</title><script>const DATA = "' + zlib.gzipSync(Buffer.from(html)).toString('base64') + '";</script>';
const screen = t => '<html><head><style>' + '.a{color:red}'.repeat(80) + '</style></head><body><p>' + t + '</p><img src="' + big(5) + '"></body></html>';

test('archive: a folder packs losslessly, verifies in memory, detects corruption and restores exactly', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'arch-')), src = path.join(d, 'item');
  fs.mkdirSync(path.join(src, 'rec', '_internal', 'previews'), { recursive: true }); fs.mkdirSync(path.join(src, 'ref', '_internal', 'previews'), { recursive: true });
  fs.writeFileSync(path.join(src, 'rec', '_internal', 'previews', 'n1.html'), page('n1', screen('one')));
  fs.writeFileSync(path.join(src, 'ref', '_internal', 'previews', 'n1.html'), page('n1', screen('personalized one')));   // same node, other folder
  fs.writeFileSync(path.join(src, 'rec', 'flow.json'), JSON.stringify({ steps: [1, 2, 3] }));
  fs.writeFileSync(path.join(src, 'rec', 'original.pxcap'), zlib.gzipSync('pxcap'));
  const before = Object.fromEntries(AR.list(src).map(p => [p, p.endsWith('.html') ? ST.contentHash(path.join(src, p)) : fs.readFileSync(path.join(src, p)).toString('base64')]));
  const r = AR.pack(src, path.join(d, 'item.packed'));
  assert.strictEqual(r.files, 4); assert.strictEqual(r.screens, 2);
  assert.ok(AR.verify(path.join(d, 'item.packed')).ok);
  const to = path.join(d, 'back'); AR.unpack(path.join(d, 'item.packed'), to);
  for (const [p, h] of Object.entries(before)) assert.strictEqual(p.endsWith('.html') ? ST.contentHash(path.join(to, p)) : fs.readFileSync(path.join(to, p)).toString('base64'), h, p);
  fs.writeFileSync(path.join(d, 'item.packed', 'files', 'rec', 'flow.json.gz'), zlib.gzipSync('{"steps":[1,2]}'));
  const v = AR.verify(path.join(d, 'item.packed')); assert.ok(!v.ok && /flow\.json/.test(v.problems[0]));
});
