'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Product ecosystems as data (knowledge/ecosystems.json, platform/ecosystems.js): the engine names no vendor; products,
// product-name words, official sources and the Knowledge Bases come from the registry.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ECO = require('../platform/ecosystems.js');

test('ecosystems: Informatica is the first registered ecosystem; products resolve to it; unknown products to none', () => {
  assert.ok(ECO.list().some(e => e.id === 'informatica'));
  assert.strictEqual(ECO.ofProduct('cdgc').id, 'informatica');
  assert.strictEqual(ECO.ofProduct('salesforce-sales-cloud'), null, 'a product of a future ecosystem is unknown until it is registered');
  assert.ok(ECO.nameWords().includes('informatica'));
  assert.deepStrictEqual(ECO.knowledgeBases([{ id: 'informatica', services: ['cdgc'] }]), ['informatica'], 'a Knowledge Base belongs to the product with its id');
});

test('ecosystems: engine code names no product, vendor or Knowledge Base outside the registry', () => {
  const words = ECO.list().filter(e => !e.local).flatMap(e => [e.id, e.title]).filter(Boolean);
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

// Registry integrity (run after every registry change, e.g. a Knowledge Base update): ids unique across ecosystems (a service id resolves to one
// ecosystem, ofProduct, and names its concepts folder), no title or alias shared by two services of one ecosystem, every concepts folder registered.
test('registry: service ids are unique across ecosystems and never an ecosystem id; no title or alias collides within an ecosystem', () => {
  const CL = require('../capture/classify.js'), PATHS = require('../platform/paths.js'), own = ECO.list().filter(e => !e.local);
  const norm = s => String(s).toLowerCase().replace(/\s+/g, ' ').trim(), seen = new Map(), eco = new Set(own.map(e => e.id));
  for (const e of own) {
    const names = new Map(), words = new Set((e.product_name_words || []).map(norm));
    for (const s of e.services) {
      assert.match(s.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, e.id + ': ' + s.id);
      assert.ok(!seen.has(s.id), s.id + ' is a service of ' + seen.get(s.id) + ' and of ' + e.id);
      assert.ok(!eco.has(s.id) && !CL.RESERVED.includes(s.id), s.id + ' is an ecosystem id or a reserved folder name');
      seen.set(s.id, e.id);
      for (const n of new Set([s.title, ...s.names].map(norm))) {
        assert.ok(!names.has(n), e.id + ': "' + n + '" names both ' + names.get(n) + ' and ' + s.id);
        assert.ok(n !== norm(e.title) && !words.has(n), e.id + ': "' + n + '" (' + s.id + ') is the ecosystem\'s own name');
        names.set(n, s.id);
      }
    }
    const raw = (JSON.parse(fs.readFileSync(PATHS.engine('knowledge', 'ecosystems.json'), 'utf8')).ecosystems.find(x => x.id === e.id) || {}).products || [];
    for (const p of raw) if (typeof p === 'object' && 'family' in p) assert.ok(typeof p.family === 'string' && p.family.trim(), e.id + ':' + p.id + ': family is a name');
  }
  for (const p of PATHS.conceptProducts()) assert.ok(ECO.ofProduct(p), 'concepts of ' + p + ' belong to no registered service');
});

test('registry: representative pages are recognized as their service, only within their own ecosystem; Knowledge Bases follow the ecosystem', () => {
  const CL = require('../capture/classify.js'), at = (url, title) => CL.detect([{ original_url: url, source_name: title }]);
  const svc = d => d.products.map(p => p.id + ':' + p.services.map(s => s.id).join(','));
  const cases = [
    ['https://usw1.dm-us.informaticacloud.com/cdgc/', 'Data Governance and Catalog', 'informatica:cdgc'],
    ['https://usw1.dm-us.informaticacloud.com/a', 'Informatica | Cloud Data Quality', 'informatica:data-quality'],
    ['https://usw1.dm-us.informaticacloud.com/a', 'Multidomain MDM SaaS - Informatica', 'informatica:multidomain-mdm'],
    ['https://usw1.dm-us.informaticacloud.com/a', 'Customer 360 SaaS', 'informatica:customer-360'],
    ['https://anypoint.mulesoft.com/exchange/', 'Anypoint Exchange', 'mulesoft:anypoint-exchange'],
    ['https://anypoint.mulesoft.com/cloudhub/', 'Runtime Manager | Anypoint Platform', 'mulesoft:runtime-manager'],
    ['https://anypoint.mulesoft.com/x', 'Flex Gateway', 'mulesoft:omni-gateway'],
    ['https://anypoint.mulesoft.com/x', 'Data Quality', 'mulesoft:'],          // another ecosystem's service name is never recognized
    ['https://usw1.dm-us.informaticacloud.com/a', 'API Manager', 'informatica:']
  ];
  for (const [u, t, want] of cases) assert.deepStrictEqual(svc(at(u, t)), [want], t);
  const u = at('https://portal.acme.invalid/home', 'Acme Portal | Home').unknown;
  assert.strictEqual(u.length, 1, 'an unknown application stays unknown, named by its pages');
  assert.deepStrictEqual(ECO.knowledgeBases([{ id: 'informatica', services: ['metadata-command-center'] }]), ['informatica']);
  assert.deepStrictEqual(ECO.knowledgeBases([{ id: 'mulesoft', services: ['anypoint-mq'] }]), ['mulesoft']);
  assert.strictEqual(ECO.ofProduct('rpa-manager').id, 'mulesoft'); assert.strictEqual(ECO.ofProduct('supplier-360').id, 'informatica');
});

// A recording can span several services; a title part can also be a user's asset named like a service. A page's service follows only from the titles:
// the place its web address gives a service's name (learned from pages that name one service), else first, last, inside. Never from how often a
// service appears, never from the order of the registry.
test('registry: multi-service recordings keep every service; asset names and repetition never suppress or invent one; registry order never decides', () => {
  const CL = require('../capture/classify.js'), H = s => 'https://' + s + '.dmp-us.informaticacloud.com/x', rep = (n, h, title) => Array.from({ length: n }, () => [H(h), title]);
  const run = pages => CL.detect(pages.map(([u, t]) => ({ original_url: u, source_name: t }))).products.flatMap(p => p.services.map(s => s.id + ' ' + s.screens)).sort();
  const cases = [
    ['three services, one dominant', [...rep(2, 'usw1', 'Administrator | Users'), ...rep(10, 'cdgc', 'Data Governance and Catalog | Home'), ...rep(1, 'mcc', 'Metadata Command Center | Catalog Sources')], ['administrator 2', 'cdgc 10', 'metadata-command-center 1']],
    ['three services on one host', [...rep(2, 'mdm', 'Business 360 Console | Data Model'), ...rep(9, 'mdm', 'Customer 360 | Home'), ...rep(1, 'mdm', 'Reference 360 | Code Lists')], ['business-360-console 2', 'customer-360 9', 'reference-360 1']],
    ['a secondary page names the dominant service as its asset', [...rep(9, 'mdm', 'Customer 360 | Home'), ...rep(1, 'dqprofile', 'Data Profiling | Customer 360')], ['customer-360 9', 'data-profiling 1']],
    ['an asset named like a service, repeated', [...rep(3, 'cdgc', 'Data Governance and Catalog | Data Quality'), ...rep(1, 'dq', 'Data Quality | Rule Specification')], ['cdgc 3', 'data-quality 1']],
    ['one host, an asset repeated at one place by two services', [...rep(9, 'mdm', 'Customer 360 | Home'), ...rep(5, 'mdm', 'Business 360 Console | Customer 360'), ...rep(3, 'mdm', 'Reference 360 | Customer 360')], ['business-360-console 5', 'customer-360 9', 'reference-360 3']],
    ['one host, the repeated asset only, no page naming one service', [...rep(6, 'mdm', 'Business 360 Console | Customer 360'), ...rep(1, 'mdm', 'Reference 360 | Customer 360')], ['business-360-console 6', 'reference-360 1']],
    ['a service named last, an asset named like a service first and more often', [...rep(4, 'cdmp-app', 'Search | Data Marketplace'), ...rep(6, 'cdmp-app', 'Data Quality | Data Marketplace')], ['data-marketplace 10']],
    ['one page, a newly registered name as its asset', [[H('cdgc'), 'Data Governance and Catalog | Monitor']], ['cdgc 1']]
  ];
  const all = () => cases.map(([, pages]) => run(pages));
  const once = all(); cases.forEach(([what, , want], i) => assert.deepStrictEqual(once[i], want, what));
  const own = ECO.list().filter(e => !e.local); for (const e of own) e.services.reverse();
  try { assert.deepStrictEqual(all(), once, 'the same with the registry in reverse order'); } finally { for (const e of own) e.services.reverse(); }
});
