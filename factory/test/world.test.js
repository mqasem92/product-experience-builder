'use strict';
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
  } finally { fs.rmSync(PATHS.LAYOUT === 2 ? path.dirname(PATHS.customers(slug)) : PATHS.customers(slug), { recursive: true, force: true }); }   // the whole context folder (layout 2: experiences/<slug>/profile/)
});

test('world: technical names keep their naming convention', () => {
  assert.strictEqual(WD.TECH('DW_CLAIMS'), 'UPPER_SNAKE'); assert.strictEqual(WD.TECH('twinPines'), 'camelCase');
  assert.strictEqual(WD.TECH('Claims Data'), null); assert.strictEqual(WD.TECH('dw_claims'), 'lower_snake');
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
