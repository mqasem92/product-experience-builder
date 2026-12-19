'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Customer-inspired personalization (D-P30, CUSTOMER-DEMO-88, COMPOSITION-50): the customer's name never reaches what the audience sees.
// Run: npm test   (node --test, built in; no browser)
const test = require('node:test'), assert = require('node:assert');
const IN = require('../content/inspired.js'), CX = require('../guides/context.js');

test('customer name forms: full name without its qualifier, aliases and slug; short or repeated forms are dropped', () => {
  assert.deepStrictEqual(IN.names({ name: 'Ministry of Health and Prevention (UAE)', aliases: ['MOHAP'], slug: 'mohap' }).map(f => f.name), ['Ministry of Health and Prevention', 'MOHAP']);
  assert.deepStrictEqual(IN.names({ name: 'stc', slug: 'st' }).map(f => f.name), ['stc']);
});

test('customer name gate: any case, inside identifiers and joined forms, never inside a longer word', () => {
  const forms = IN.names({ name: 'Saudi Aramco', slug: 'aramco' });
  const hit = t => IN.find([{ where: 'x', text: t }], forms).length === 1;
  for (const t of ['Aramco HR & Workforce AI', 'AIUC-ARAMCO-UC02', 'aramco_demo.ai.model', 'SaudiAramco', 'saudi_aramco', 'Imagine Nora at Saudi Aramco']) assert.ok(hit(t), t);
  const blob = 'iVBORw0KGgo' + 'Ab3x'.repeat(40) + '1aramco1' + 'Zq9+'.repeat(40);
  assert.ok(!hit(blob), 'a form found by chance inside encoded data');
  assert.ok(hit('data ' + 'Ab3x'.repeat(40) + ' then Aramco'), 'a name next to encoded data');
  for (const t of ['Paramcore pipeline', 'Industrial Workforce AI', 'industrial_demand_forecast', 'A global energy enterprise']) assert.ok(!hit(t), t);
});

test('guide context: a customer guide refuses the customer\'s name in what it shows, not in its internal fields', () => {
  const v = { cust: { slug: 'aramco', name: 'Aramco' } };
  const ctx = scenario => ({ schema_name: 'guide-context', schema_version: '1', customer: 'aramco', base: null, scenario, assets: [], limits: [], sources: ['experiences/aramco/profile/customer.json'] });
  const named = CX.check(ctx({ organization: 'Aramco', summary: 'Aramco governs its refinery data.' }), [], v).E.join('\n');
  assert.match(named, /scenario\.organization: "Aramco" shows the customer's name/); assert.match(named, /scenario\.summary/);
  const inspired = CX.check(ctx({ organization: 'A global energy enterprise', summary: 'An energy enterprise governs its refinery data.' }), [], v).E.join('\n');
  assert.doesNotMatch(inspired, /customer's name/);
});
