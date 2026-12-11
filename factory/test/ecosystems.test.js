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

test('ecosystems: engine code names no product, vendor or Knowledge Engine outside the registry', () => {
  const words = ECO.list().filter(e => !e.local).flatMap(e => [e.id, e.title, ...(e.knowledge_engine ? [path.basename(e.knowledge_engine.dir), e.knowledge_engine.mcp_server] : [])]).filter(Boolean);
  const vendor = new RegExp('\\b(' + [...new Set(words)].map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'i');
  const F = path.resolve(__dirname, '..'), hits = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!['test', 'node_modules', 'themes'].includes(e.name)) walk(p); continue; }
    if (!/\.js$/.test(e.name)) continue;
    fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => { const code = l.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, ''); if (vendor.test(code)) hits.push(path.relative(F, p) + ':' + (i + 1)); }); } };
  walk(F);
  assert.deepStrictEqual(hits, [], 'vendor names belong in knowledge/ecosystems.json (comments may mention them)');
});

test('brand: the ecosystem most recorded screens come from supplies a local logo and accent; an unknown address none', () => {
  const shot = (...urls) => urls.map(u => ({ original_url: u }));
  const b = ECO.brandOf(shot('https://x.example.com/', 'https://usw1.dm-us.informaticacloud.com/a', 'https://usw1.informaticacloud.com/b', 'https://org.my.salesforce.com/'));
  assert.strictEqual(b.id, 'informatica'); assert.match(b.logo, /^data:image\/svg\+xml;base64,/);
  assert.strictEqual(ECO.brandOf(shot('https://notsalesforce.com/', 'about:blank', undefined)), null, 'a look-alike domain is not the ecosystem');
  assert.strictEqual(ECO.brandOf([]), null);
  for (const e of ECO.list().filter(x => x.brand)) {
    const x = ECO.brandOf(shot('https://a.' + e.hosts[0] + '/'));
    assert.strictEqual(x.id, e.id); assert.match(x.accent, /^#[0-9a-f]{6}$/i); assert.ok(x.logo, e.id + ': logo file'); assert.ok(['none', 'dark', 'tinted'].includes(x.ground));
  }
});
