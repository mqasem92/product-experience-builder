'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// CLI entry point: the dispatcher and the command lookups (read-only; synthetic ids only, nothing is written).
// Regression: `reference <id>` and `context <id>` once died with the recording usage because the lookup
// function and the `recording` command handler shared one name.
const test = require('node:test'), assert = require('node:assert'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const run = (...args) => { const r = spawnSync(process.execPath, [path.join(ROOT, 'factory', 'factory.js'), ...args], { cwd: ROOT, encoding: 'utf8' }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };

test('reference <unknown id>: "no recording" error, not the recording usage', () => {
  const r = run('reference', 'no-such-recording');
  assert.notStrictEqual(r.code, 0);
  assert.match(r.out, /no recording no-such-recording/);
  assert.doesNotMatch(r.out, /recording list \| archive/);
});

test('context <unknown id>: "no recording" error, not the recording usage', () => {
  const r = run('context', 'no-such-recording');
  assert.notStrictEqual(r.code, 0);
  assert.match(r.out, /no recording no-such-recording/);
  assert.doesNotMatch(r.out, /recording list \| archive/);
});

test('unknown command: prints the usage and exits non-zero', () => {
  const r = run('no-such-command');
  assert.notStrictEqual(r.code, 0);
  assert.match(r.out, /usage: factory\.js status \| library/);
});

test('no command: prints the usage and exits non-zero', () => {
  const r = run();
  assert.notStrictEqual(r.code, 0);
  assert.match(r.out, /usage: factory\.js status \| library/);
});

test('customer find and fix: need a demo and the words, a screen or a corrections file, and say so', () => {
  const r = run('customer', 'find', 'no-such-demo');
  assert.notStrictEqual(r.code, 0);
  assert.match(r.out, /customer find <demo> \["<words>"\] \[--shown\] \[--screen S<n>\]/);
  assert.match(run('customer', 'fix', 'no-such-demo').out, /customer fix <demo> <corrections\.json>/);
});
