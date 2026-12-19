'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Engine layering (Phase 2A): dependencies point downward only, the Demo, Guide and Playbook domains never use each other.
// Covers require()/require.resolve() and child scripts named by path ('<folder>/<file>.js').
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const F = path.join(__dirname, '..');
const { LAYER, SAME, folderOf } = require('../platform/layers.js');   // one table for the test and the fingerprints

function edges() {
  const out = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'test', 'schema', 'standards'].includes(e.name)) walk(p); continue; }
    if (!e.name.endsWith('.js')) continue;
    const from = path.relative(F, p).split(path.sep).join('/'), t = fs.readFileSync(p, 'utf8');
    for (const m of t.matchAll(/require(?:\.resolve)?\((['"])(\.{1,2}\/[^'"]+)\1\)/g)) {
      const to = path.relative(F, path.resolve(path.dirname(p), m[2])).split(path.sep).join('/');
      if (!to.startsWith('..')) out.push({ from, to, how: 'require' });
    }
    for (const m of t.matchAll(/['"]((?:platform|capture|evidence|content|knowledge|library|guides|demos|playbooks|runtime)\/[a-z0-9\/-]+\.js)['"]/g)) out.push({ from, to: m[1], how: 'script path' });
  } };
  walk(F);
  return out;
}

test('layers: every dependency points to the same folder or a lower layer; domains never use each other', () => {
  const bad = [];
  for (const { from, to, how } of edges()) {
    const a = folderOf(from), b = folderOf(to);
    if (a === b || !(a in LAYER) || !(b in LAYER)) continue;
    if (LAYER[b] < LAYER[a]) continue;
    if (LAYER[b] === LAYER[a] && SAME.has(a + '>' + b)) continue;
    bad.push(`${from} → ${to} (${how}: ${a} layer ${LAYER[a]} → ${b} layer ${LAYER[b]})`);
  }
  assert.deepStrictEqual(bad, []);
});

test('layers: every engine folder has a layer', () => {
  const dirs = fs.readdirSync(F, { withFileTypes: true }).filter(e => e.isDirectory() && !['node_modules', 'test', 'schema', 'standards'].includes(e.name)).map(e => e.name);
  assert.deepStrictEqual(dirs.filter(d => !(d in LAYER)), []);
});

module.exports = { LAYER, SAME, edges, folderOf };
