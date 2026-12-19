'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Test fixtures are versioned with the Factory (git): they must hold synthetic data only, never recorded private data,
// tenant addresses or capture-service URLs (F1 closure). Run: npm test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, 'fixtures');
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];

test('fixtures carry no real e-mail addresses, tenant hosts or capture URLs', () => {
  const bad = [];
  for (const f of walk(ROOT)) {
    const t = fs.readFileSync(f, 'utf8'), rel = path.relative(ROOT, f);
    for (const m of t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []) if (!/@example\.(com|net|org)$/i.test(m)) bad.push(rel + ': e-mail ' + m);
    for (const m of t.match(/https?:\/\/[A-Za-z0-9.-]+/g) || []) if (!/\.(example|invalid)$|example\.(com|net|org)$|\.example\.invalid$/i.test(m)) bad.push(rel + ': address ' + m);
    if (path.basename(f) === 'private-map.json' && Object.prototype.hasOwnProperty.call(JSON.parse(t), 'email')) bad.push(rel + ': recorded e-mail field');
  }
  assert.deepStrictEqual(bad, [], 'replace recorded data in fixtures with synthetic values');
});
