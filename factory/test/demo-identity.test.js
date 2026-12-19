'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Customer demo identity (Phase 2A lesson: flow ids were derived from the folder path, so a re-build after a move or a
// layout migration re-keyed the steps and orphaned Studio edits). The id is kept once it exists (demos/identity.js).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const DI = require('../demos/identity.js'), PATHS = require('../platform/paths.js'), sha = require('../platform/util.js').sha256;

test('demo identity: a new demo derives its id from its stored location; an existing id is kept wherever the folder moves', () => {
  const a = DI.flowId(null, 'customers/acme/demos/x'), b = DI.flowId(null, 'customer:acme/demos/x');
  assert.match(a, DI.FLOW_ID); assert.notStrictEqual(a, b);
  assert.strictEqual(a, 'cust-' + sha('customers/acme/demos/x').slice(0, 16), 'unchanged formula for new demos');
  const prev = { id: 'cust-0123456789abcdef' };
  assert.strictEqual(DI.flowId(prev, 'outputs/demos/acme/x'), prev.id);
  assert.strictEqual(DI.flowId(prev, 'customer:acme/demos/x'), prev.id, 'layout 1 → 2 migration keeps the id');
  assert.strictEqual(DI.flowId({ id: 'not-a-customer-id' }, 'customer:acme/demos/x'), b, 'a malformed id is not adopted');
  assert.strictEqual(DI.stepId(prev.id, 's1'), DI.stepId(DI.flowId(prev, 'elsewhere'), 's1'), 'step ids (and the Studio edits keyed by them) survive the move');
});

test('demo identity: every existing customer demo in this workspace keeps its flow id and step ids on a re-build', () => {
  const dirs = PATHS.owners('demos').flatMap(o => fs.existsSync(o.dir) ? fs.readdirSync(o.dir).map(d => path.join(o.dir, d)) : []).filter(d => fs.existsSync(PATHS.internal(d, 'flow.json')));
  for (const d of dirs) {
    const flow = JSON.parse(fs.readFileSync(PATHS.internal(d, 'flow.json'), 'utf8'));
    if (!DI.FLOW_ID.test(flow.id || '')) continue;   // a reference copy, not a customer demo
    assert.strictEqual(DI.flowId(flow, PATHS.store(d)), flow.id, path.basename(d));
    const ids = (flow.steps || []).map(s => s.id), source = (flow.steps || []).map(s => s.source_step_id).filter(Boolean);
    if (source.length === ids.length) assert.deepStrictEqual(source.map(s => DI.stepId(flow.id, s)), ids, path.basename(d) + ' step ids');
  }
});
