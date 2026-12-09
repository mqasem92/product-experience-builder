'use strict';
// Product ecosystems as data (knowledge/ecosystems.json, platform/ecosystems.js): the engine names no vendor; products,
// product-name words, official sources and the optional Knowledge Engine come from the registry.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ECO = require('../platform/ecosystems.js');

test('ecosystems: Informatica is the first registered ecosystem; products resolve to it; unknown products to none', () => {
  assert.ok(ECO.list().some(e => e.id === 'informatica'));
  assert.strictEqual(ECO.ofProduct('cdgc').id, 'informatica');
  assert.strictEqual(ECO.ofProduct('salesforce-sales-cloud'), null, 'a product of a future ecosystem is unknown until it is registered');
  assert.ok(ECO.nameWords().includes('informatica'));
  const ke = ECO.engineOf('cdgc'); assert.strictEqual(ke.rel, 'knowledge/bases/informatica-kb'); assert.strictEqual(ke.mcp_server, 'informatica-docs');
});

test('ecosystems: engine code names no Knowledge Engine folder or vendor word outside the registry', () => {
  const F = path.resolve(__dirname, '..'), hits = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!['test', 'node_modules', 'navattic', 'capture-assistant', 'themes'].includes(e.name)) walk(p); continue; }
    if (!/\.js$/.test(e.name)) continue;
    fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => { const code = l.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, ''); if (/informatica-kb|informatica-docs|\binformatica\b/i.test(code)) hits.push(path.relative(F, p) + ':' + (i + 1)); }); } };
  walk(F);
  assert.deepStrictEqual(hits, [], 'vendor names belong in knowledge/ecosystems.json (comments may mention them)');
});
