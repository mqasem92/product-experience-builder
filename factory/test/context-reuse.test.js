'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// A context's demos share one mapping of a recording's screens (world.js recordScreens), and the quick check says which names no
// screen shows (demos/content.js unmatched). Synthetic data only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const WD = require('../content/world.js'), BCX = require('../demos/content.js'), PATHS = require('../platform/paths.js'), G = require('../demos/generation.js');
const drop = s => fs.rmSync(PATHS.customers(s), { recursive: true, force: true });

test('context world: the next demo starts from every replacement; it only grows, unless the user adopts another mapping', () => {
  const s = 'zz-test-reuse'; drop(s);
  try {
    const map = { entities: [{ kind: 'person', from: 'Ann Lee', to: 'Sara Hamdan' }, { from: 'TV', to: 'Milk', match: 'exact', screens: ['n1'] }], elements: [{ node_key: 'n1', id: '#7', to: 'x' }], source_terms: ['TV'] };
    assert.strictEqual(WD.recordScreens(s, 'rec-1', map).added, 4);
    assert.strictEqual(WD.recordScreens(s, 'rec-1', map).added, 0, 'recording twice adds nothing');
    const other = { entities: [{ kind: 'person', from: 'Ann Lee', to: 'Samar Hadi' }] };
    assert.deepStrictEqual(WD.recordScreens(s, 'rec-1', other).differ, [{ value: 'Ann Lee', shared: 'Sara Hamdan', demo: 'Samar Hadi' }]);
    assert.strictEqual(WD.screenMap(s, ['rec-1']).entities[0].to, 'Sara Hamdan');
    assert.match(BCX.conflicts(other, s, ['rec-1']).join(), /differs from this context's world, which says "Sara Hamdan"/);
    assert.deepStrictEqual(BCX.conflicts(other, s, ['rec-2']), [], 'another recording is another thing');
    assert.deepStrictEqual([WD.names(s).map(x => x.to), WD.names(s, ['rec-1'])], [['Sara Hamdan'], []]);
    WD.recordCustomer(s, [{ value: 'Policy', to: 'Plan', asset: 'term:p', identities: [{ product: null, world: 'rec-1', asset: 'term:p', field: 'name' }] }], 'g');
    assert.strictEqual(WD.screenMap(s, ['rec-1']).entities.length, 2, 'a guide that adds its names keeps the screens\' mapping');
    assert.strictEqual(WD.recordScreens(s, 'rec-1', other, { adopt: true }).changed, 1);
    assert.strictEqual(WD.screenMap(s, ['rec-1']).entities[0].to, 'Samar Hadi');
  } finally { drop(s); }
});
test('context world: a demo\'s later build updates its own replacements and names, never another demo\'s (L-133)', () => {
  const s = 'zz-test-own'; drop(s);
  try {
    const first = { entities: [{ kind: 'person', from: 'Ann Lee', to: 'Sara Hamdan' }] }, reviewed = { entities: [{ kind: 'person', from: 'Ann Lee', to: 'Mona Saeed' }] };
    assert.strictEqual(WD.recordScreens(s, 'rec-1', first, { demo: 'demo-a' }).added, 1);
    assert.strictEqual(WD.screenMap(s, ['rec-1']).entities[0].demo, undefined, 'the next demo starts from the mapping, without its source');
    assert.strictEqual(WD.recordScreens(s, 'rec-1', reviewed, { demo: 'demo-a' }).changed, 1, 'the review correction of the same demo follows');
    assert.strictEqual(WD.screenMap(s, ['rec-1']).entities[0].to, 'Mona Saeed');
    const r = WD.recordScreens(s, 'rec-1', first, { demo: 'demo-b' });
    assert.deepStrictEqual([r.changed, r.differ.length, WD.screenMap(s, ['rec-1']).entities[0].to], [0, 1, 'Mona Saeed'], 'another demo never changes it silently');
    const id = [{ product: null, world: 'rec-1', asset: 'term:p', field: 'name' }];
    WD.recordCustomer(s, [{ value: 'Policy', to: 'Plan', asset: 'term:p', identities: id }], 'demo-a');
    assert.strictEqual(WD.recordCustomer(s, [{ value: 'Policy', to: 'Charter', asset: 'term:p', identities: id }], 'demo-a').changed, 1);
    assert.strictEqual(WD.recordCustomer(s, [{ value: 'Policy', to: 'Rule', asset: 'term:p', identities: id }], 'demo-b').overrides.length, 1);
  } finally { drop(s); }
});
test('context world: only what changed a screen is kept, under its own recording', () => {
  const map = { entities: [{ from: 'A', to: 'B' }, { from: 'unused', to: 'x' }], elements: [{ node_key: 'm', id: '3', to: 'y' }], images: [{ alt: 'p', state: 'empty' }] };
  const u = BCX.used(map, [{ entity: 'A', node: 'n' }, { element: '3', node: 'm' }], n => ({ n: 'rec-1', m: 'rec-2' })[n], [{ alt: 'p', node: 'm' }]);
  assert.deepStrictEqual([u.get('rec-1').entities.length, u.get('rec-1').elements.length, u.get('rec-2').elements.length, u.get('rec-2').images.length, u.get('rec-1').images.length], [1, 0, 1, 1, 0]);
});
test('quick check: a name no screen shows is reported, with the spelling the screen uses', () => {
  const r = BCX.unmatched({ entities: [{ from: 'Sales Report', to: 'a' }, { from: 'Ann Lee', to: 'b' }, { from: 'Ghost', to: 'c' }, { from: 'Only Here', to: 'd', match: 'exact', screens: ['n2'] }] },
    [{ node: 'n1', texts: ['The Sales Report & more', 'Ann Lee', 'Only Here'] }, { node: 'n2', texts: ['x'] }]);
  assert.deepStrictEqual(r.map(x => [x.from, x.near, x.away]), [['Ann Lee', 'Ann Lee', false], ['Ghost', null, false], ['Only Here', null, true]]);
});
test('brief: the experience type settles the audience; three storytelling styles', () => {
  assert.deepStrictEqual(G.MODES.map(m => G.AUDIENCE[m]), ['mixed', 'executive', 'business', 'technical']);
  assert.deepStrictEqual(Object.values(G.STYLES), ['Product-led', 'Persona-led', 'Use case-led']);
});
