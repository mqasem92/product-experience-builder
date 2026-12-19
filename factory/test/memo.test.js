'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// W1 E3: the cache keys must change whenever an input or the Factory code changes (a stale result is never served).
// Run: npm test   (node --test, built in; no browser, a few seconds)
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const MEMO = require('../platform/memo.js'), { excerpt } = require('../evidence/excerpt.js');
const ROOT = path.resolve(__dirname, '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-test-'));
// the probe files go into a private copy of the engine: in the real one, a test running at the same time would see them
const COPY = path.join(tmp, 'engine');
fs.cpSync(path.join(ROOT, 'factory'), path.join(COPY, 'factory'), { recursive: true, filter: f => path.basename(f) !== 'node_modules' });
fs.cpSync(path.join(ROOT, 'knowledge', 'ecosystems.json'), path.join(COPY, 'knowledge', 'ecosystems.json'));
test.after(() => { fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(path.join(MEMO.DIR, 'test'), { recursive: true, force: true }); });

test('key: same inputs give the same key, any changed input a new one', () => {
  assert.strictEqual(MEMO.key('a', { x: 1 }), MEMO.key('a', { x: 1 }));
  assert.notStrictEqual(MEMO.key('a', { x: 1 }), MEMO.key('a', { x: 2 }));
  assert.notStrictEqual(MEMO.key('a', 'b'), MEMO.key('ab'));
});

test('fileHash: a file whose content changes gets a new hash', () => {
  const f = path.join(tmp, 'screen.html');
  fs.writeFileSync(f, 'one'); const h1 = MEMO.fileHash(f);
  fs.writeFileSync(f, 'two!'); const h2 = MEMO.fileHash(f);
  assert.notStrictEqual(h1, h2);
  assert.strictEqual(h2, MEMO.sha('two!'));
});

test('engine: a change to any Factory runtime code or JSON file changes the fingerprint; tests and fixtures do not', () => {
  const fp = () => execFileSync(process.execPath, ['-e', "process.stdout.write(require('./factory/platform/memo.js').engine())"], { cwd: COPY, encoding: 'utf8' });
  const probe = path.join(COPY, 'factory', 'guides', '.engine-probe.json'), testProbe = path.join(COPY, 'factory', 'test', '.engine-probe.json');
  const before = fp();
  try { fs.writeFileSync(testProbe, '{}'); assert.strictEqual(fp(), before); }
  finally { fs.rmSync(testProbe, { force: true }); }
  try { fs.writeFileSync(probe, '{}'); assert.notStrictEqual(fp(), before); }
  finally { fs.rmSync(probe, { force: true }); }
  assert.strictEqual(fp(), before);
});

test('engine: a component fingerprint covers its own folder and lower layers only (guides ignore demos, not platform)', () => {
  const script = path.join(COPY, 'factory', 'guides', '.fp-probe.js');
  const fp = () => execFileSync(process.execPath, [script], { cwd: COPY, encoding: 'utf8' });
  const inDemos = path.join(COPY, 'factory', 'demos', '.engine-probe.json'), inPlatform = path.join(COPY, 'factory', 'platform', '.engine-probe.json');
  try {
    fs.writeFileSync(script, "process.stdout.write(require('../platform/memo.js').engine())");
    const before = fp();
    try { fs.writeFileSync(inDemos, '{}'); assert.strictEqual(fp(), before); } finally { fs.rmSync(inDemos, { force: true }); }
    try { fs.writeFileSync(inPlatform, '{}'); assert.notStrictEqual(fp(), before); } finally { fs.rmSync(inPlatform, { force: true }); }
    const css = path.join(COPY, 'factory', 'runtime', '.engine-probe.css');   // templates and styles count too
    try { fs.writeFileSync(css, 'a{}'); assert.notStrictEqual(fp(), before); } finally { fs.rmSync(css, { force: true }); }
  } finally { fs.rmSync(script, { force: true }); }
});

test('get/put: a stored result round-trips; an unknown key is a miss', () => {
  const k = MEMO.key('test', Date.now(), Math.random());
  assert.strictEqual(MEMO.get('test', k), undefined);
  MEMO.put('test', k, { ok: true, n: 3 });
  assert.deepStrictEqual(MEMO.get('test', k), { ok: true, n: 3 });
});

test('get/put: an id with a colon is stored too (on Windows a colon in a file name loses the file)', () => {
  const k = 'screen:' + MEMO.key('test', Date.now(), Math.random());
  MEMO.put('test', k, { ok: 1 }); assert.deepStrictEqual(MEMO.get('test', k), { ok: 1 }); assert.strictEqual(MEMO.get('test', k + 'x'), undefined);
});

test('excerpt: only the requested visits and their screens', () => {
  const f = path.join(tmp, 'evidence.md');
  fs.writeFileSync(f, ['# Evidence — t', '', '## Recorded sequence (screen visits in order)', '', '- visit 0: nkA — Home', '- visit 1: nkB — Form', '- visit 2: nkA — Home',
    '', '## Transitions (screen visit → next visit) and navigation-target candidates', '', '- visit 0 → 1: #1 button "New"', '- visit 1 → 2: #2 button "Save"',
    '', '## Screen nkA', '', '- Name: Home', '- #1 button "New"', '', '## Screen nkB', '', '- Name: Form', '- #2 button "Save"', ''].join('\n'));
  const one = excerpt(f, { visits: [1, 1] });
  assert.match(one, /visit 1: nkB/); assert.doesNotMatch(one, /visit 0: nkA/);
  assert.match(one, /## Screen nkB \(visits 1\)/); assert.doesNotMatch(one, /## Screen nkA/);
  const found = excerpt(f, { find: 'save' });
  assert.match(found, /#2 button "Save"/); assert.doesNotMatch(found, /#1 button "New"/);
});
