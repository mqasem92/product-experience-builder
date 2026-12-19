'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Business worlds (factory/content/world.js): effective map, customer world, technical-name shape; product concepts
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const WD = require('../content/world.js'), PATHS = require('../platform/paths.js'), T = require('../content/text.js');

test('world: the reference overrides the world for the same string; the world fills the rest; keep lists merge', () => {
  const world = { entities: [{ from: 'HR Domain', to: 'People Domain', asset: 'domain:people' }, { from: 'Claims', to: 'Bookings', asset: 'domain:bookings' }], elements: [{ node_key: 'n1', id: 4, to: 'x' }], keep: [{ text: 'Actions', class: 'native' }] };
  const own = { entities: [{ from: 'HR Domain', to: 'Typed Domain', screens: ['n2'] }], keep: [{ text: 'Claims', class: 'business' }] };
  const m = WD.effective(world, own);
  assert.deepStrictEqual(m.entities.map(e => e.from + '→' + e.to), ['HR Domain→Typed Domain']);   // overridden, and "Claims" kept by the reference
  assert.strictEqual(m.elements.length, 1); assert.strictEqual(m.keep.length, 2);
  const m2 = WD.effective(world, {}); assert.strictEqual(T.personalizeText('Claims in HR Domain', m2), 'Bookings in People Domain');
});

test('customer world: new translations are added, existing ones never change (reported as overrides)', () => {
  const slug = 'zz-test-' + process.pid, f = PATHS.customers(slug, 'world.json');
  try {
    let r = WD.recordCustomer(slug, [{ value: 'People Domain', to: 'Crew Domain', asset: 'domain:people' }], 'g1');
    assert.strictEqual(r.added, 1);
    r = WD.recordCustomer(slug, [{ value: 'People Domain', to: 'Cabin Crew', asset: 'domain:people' }, { value: 'Bookings', to: 'Reservations' }], 'g2');
    assert.strictEqual(r.added, 1); assert.deepStrictEqual(r.overrides, [{ value: 'People Domain', shared: 'Crew Domain', guide: 'Cabin Crew', identity: null }]);
    const cw = WD.customer(slug);   // v2 (Phase 2A-5): pairs without identities are kept with identity null, explicitly
    assert.strictEqual(cw.schema_version, '2'); assert.strictEqual(cw.entries.find(e => e.value === 'People Domain').to, 'Crew Domain');
    assert.strictEqual(WD.recordCustomer('general', [{ value: 'a', to: 'b' }], 'g').added, 0);
  } finally { fs.rmSync(PATHS.LAYOUT >= 2 ? path.dirname(PATHS.customers(slug)) : PATHS.customers(slug), { recursive: true, force: true }); }   // the whole context folder (layout 2: experiences/<slug>/profile/)
});

test('world: technical names keep their naming convention', () => {
  assert.strictEqual(WD.TECH('DW_CLAIMS'), 'UPPER_SNAKE'); assert.strictEqual(WD.TECH('twinPines'), 'camelCase');
  assert.strictEqual(WD.TECH('Claims Data'), null); assert.strictEqual(WD.TECH('dw_claims'), 'lower_snake');
});

test('name form: the naming class decides, the spelling only shows the form (BUSINESS-CONTENT-14)', () => {
  const BC = require('../content/business-content.js'), n = (to, o) => { const r = BC.nameForm(to, o); return r.errors.length ? 'E' : r.warnings.length ? 'W' : 'ok'; };
  // business: never in programming form, whatever the recorded placeholder looked like
  assert.strictEqual(n('salesPerformance', { from: 'testDomain', naming: 'business', source: true }), 'E');
  assert.strictEqual(n('Sales Performance', { from: 'testDomain', naming: 'business', source: true }), 'ok');
  assert.strictEqual(n('refiningOperations', { from: 'salesPerformance', naming: 'business' }), 'E');
  assert.strictEqual(n('Refining Operations', { from: 'Sales Performance', naming: 'business' }), 'ok');
  // technical: keeps the recorded convention; a technical name recorded in words is free
  assert.strictEqual(n('energy_demo', { from: 'retail_demo', naming: 'technical' }), 'ok');
  assert.strictEqual(n('energyDemo', { from: 'retail_demo', naming: 'technical' }), 'E');
  assert.strictEqual(n('Energy Demo', { from: 'retail_demo', naming: 'technical' }), 'E');
  assert.strictEqual(n('Plant Lakehouse', { from: 'HR Lakehouse', naming: 'technical' }), 'ok');
  // code: keeps its case and separators
  assert.strictEqual(n('BT_CUST_005', { from: 'BT_PROC_005', naming: 'code' }), 'ok');
  assert.strictEqual(n('DOM-REFINING-OPS', { from: 'DOM-SALES-PERF', naming: 'code' }), 'ok');
  assert.strictEqual(n('BtCust005', { from: 'BT_PROC_005', naming: 'code' }), 'E');
  // undeclared: a value in programming form asks for the class (an error in the business world, a warning in personalization); words pass
  assert.strictEqual(n('energy_demo', { from: 'retail_demo', source: true }), 'E');
  assert.strictEqual(n('energy_demo', { from: 'retail_demo' }), 'W');
  assert.strictEqual(n('Refinery Unit', { from: 'Branch Office' }), 'ok');
  // an unchanged value is never questioned
  assert.strictEqual(n('emotion_eval', { from: 'emotion_eval', naming: 'business', source: true }), 'ok');
});

test('naming class: declared on the entry, else the concept of its field, else the concept of its asset type; never the spelling', () => {
  const WD = require('../content/world.js'), C = require('../knowledge/concepts.js'), orig = C.load;
  C.load = p => p === 'tst' ? { concepts: [
    { id: 'asset-type:glossary-area', kind: 'asset-type', name: 'Glossary Area', naming: 'business' },
    { id: 'asset-type:table', kind: 'asset-type', name: 'Table', naming: 'technical' },
    { id: 'asset-type:report', kind: 'asset-type', name: 'Report' },
    { id: 'attribute:ref-code', kind: 'attribute', name: 'Ref Code', native: ['Reference Code'], naming: 'code' }] } : orig(p);
  try {
    const P = ['tst'];
    // a field labelled "name" belongs to a business area or to a table: the asset's concept decides, not the label
    assert.strictEqual(WD.namingOf({ asset: 'glossary-area:sales', field: 'name', type: 'asset-type:glossary-area' }, P), 'business');
    assert.strictEqual(WD.namingOf({ asset: 'table:orders', field: 'name', type: 'asset-type:table' }, P), 'technical');
    assert.strictEqual(WD.namingOf({ asset: 'table:orders', field: 'name' }, P), 'technical');   // the type from the asset id
    assert.strictEqual(WD.namingOf({ asset: 'glossary-area:sales', field: 'reference code', type: 'asset-type:glossary-area' }, P), 'code');   // a field concept, by a native label
    assert.strictEqual(WD.namingOf({ asset: 'glossary-area:sales', field: 'name', type: 'tst/asset-type:glossary-area' }, P), 'business');   // a demo map's product-prefixed type
    // the entry's own declaration wins (a concept can hold both kinds: a model registered under a technical name)
    assert.strictEqual(WD.namingOf({ asset: 'glossary-area:x', field: 'name', type: 'asset-type:glossary-area', naming: 'technical' }, P), 'technical');
    assert.strictEqual(WD.namingOf({ field: 'name', technical: true }, P), 'technical');
    assert.strictEqual(WD.namingOf({ field: 'name', of: 'table:orders' }, P), 'technical');
    // nothing declares it: unknown (the check asks), whatever it looks like
    assert.strictEqual(WD.namingOf({ asset: 'report:sales_kpis', field: 'name', type: 'asset-type:report' }, P), null);
    assert.strictEqual(WD.namingOf({ from: 'retail_demo', to: 'energy_demo' }, P), null);
  } finally { C.load = orig; }
});

test('naming class travels: a brief name or map entry declares it, and the expansion from the business world keeps it', () => {
  const BCX = require('../demos/content.js');
  const worlds = [{ rec: 'r', world: { product: 'none', entities: [{ from: 'sales_forecast_model', to: 'sales_forecast_model', asset: 'ai-model:sales-forecast-model', field: 'name' }] } }];
  const map = { entities: [{ asset: 'ai-model:sales-forecast-model', field: 'name', to: 'refinery_demand_forecast_model', naming: 'technical' }] };
  const x = BCX.expand(map, worlds).map.entities.find(e => e.from === 'sales_forecast_model');
  assert.strictEqual(x.naming, 'technical');
  assert.deepStrictEqual(BCX.lint({ entities: [x] }).warnings.filter(m => /BUSINESS-CONTENT-14/.test(m)), []);
  const bare = BCX.expand({ entities: [{ asset: 'ai-model:sales-forecast-model', field: 'name', to: 'refinery_demand_forecast_model' }] }, worlds).map.entities.find(e => e.from === 'sales_forecast_model');
  assert.ok(BCX.lint({ entities: [bare] }).warnings.some(m => /declare "naming"/.test(m)), 'undeclared: the check asks for the class');
});

test('context: every learner-visible field is walked (goal, outcome, achieved, next, prerequisites, objectives), identifiers are not', () => {
  const CX = require('../guides/context.js');
  const guide = { task: { goal: 'Track Claims', outcome: 'Claims tracked', achieved: ['Claims are governed'], next: ['Review Claims'], prerequisites: ['Access to Claims'], objective: 'Know Claims' },
    steps: { s1: { role: 'action', learn: 'Claims matter', click: 'Claims', example: 'Claims' } }, content_choices: [{ field: 'Name', recorded: 'Claims', chosen: 'Claims' }] };
  const seen = []; CX.walkText(guide, (s, w) => { seen.push(w); return s.replace(/Claims/g, 'Bookings'); }, ['content_choices']);
  assert.ok(['task goal', 'task outcome', 'task achieved', 'task next', 'task prerequisites', 'task objective'].every(w => seen.includes(w)), seen.join(', '));
  assert.strictEqual(guide.task.achieved[0], 'Bookings are governed'); assert.strictEqual(guide.steps.s1.click, 'Claims'); assert.strictEqual(guide.content_choices[0].chosen, 'Claims');
  assert.strictEqual(guide.steps.s1.example, 'Bookings');
});
