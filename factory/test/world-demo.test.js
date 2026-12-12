'use strict';
// The business world of a demo recording (content/world.js, kind "demo") and the customer content map written by identity
// (demos/content.js expand, gate, sortOrder): L-122. No browser, no user content. Run: npm test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const WD = require('../content/world.js'), BCX = require('../demos/content.js'), PATHS = require('../platform/paths.js'), T = require('../content/text.js');

const DESC = 'Scores each loan application for credit risk using bureau data and repayment history, reviewed every quarter by the model risk committee.';
const world = { kind: 'demo', organization: 'RetailCo', industry: 'retail banking', terms: ['RetailCo', 'loan'], entities: [
  { from: 'Credit Risk Model', to: 'Credit Risk Model', asset: 'ai-model:credit-risk', field: 'name', type: 'ai-model' },
  { from: DESC, to: DESC, asset: 'ai-model:credit-risk', field: 'description', type: 'ai-model' },
  { from: 'GEN-MOD-Credit-Risk-Model', to: 'GEN-MOD-Credit-Risk-Model', asset: 'ai-model:credit-risk', field: 'id', technical: true, of: 'ai-model:credit-risk' },
  { from: 'Credit Risk Model (Retail Lending)', to: 'Credit Risk Model (Retail Lending)', asset: 'ai-model:credit-risk', field: 'label', parts: true },
  { from: 'Retail Lending', to: 'Retail Lending', asset: 'domain:retail-lending', field: 'name', type: 'domain' },
  { from: 'Alex Rivera', to: 'Alex Rivera', asset: 'person:alex-rivera', field: 'name' }] };
const W = [{ rec: 'rec-x', world }];

test('demo world: technical forms follow the new name in their own case and separators', () => {
  assert.strictEqual(BCX.derive('GEN-MOD-Credit-Risk-Assessment-Model', 'Credit Risk Assessment Model', 'Crowd Safety Risk Model'), 'GEN-MOD-Crowd-Safety-Risk-Model');
  assert.strictEqual(BCX.derive('AIUC-FRAUD-DETECTION', 'Fraud Detection', 'Visa Fraud Screening'), 'AIUC-VISA-FRAUD-SCREENING');
  assert.strictEqual(BCX.derive('emp_emotion_recognition.pdf', 'Emotion Recognition', 'Crowd Flow'), 'emp_crowd_flow.pdf');
  assert.strictEqual(BCX.derive('unrelated_id', 'Credit Risk', 'Visitor Demand'), null);
});

test('customer map by identity: names, refs, derived technical and composite texts, world terms; "from" entries win', () => {
  const map = { entities: [{ asset: 'ai-model:credit-risk', field: 'name', to: 'Crowd Safety Model' }, { ref: WD.refOf(DESC), to: 'Forecasts crowd density at each heritage site from ticket and sensor data.' },
    { asset: 'domain:retail-lending', field: 'name', to: 'Visitor Services' }, { from: 'Alex Rivera', to: 'Reem Al-Harbi' }, { ref: 'ffffffff', to: 'x' }], source_terms: ['bank'] };
  const X = BCX.expand(map, W), by = new Map(X.map.entities.map(e => [e.from, e]));
  assert.ok(X.worldBacked); assert.strictEqual(X.notes.length, 1, 'an unknown ref is reported');
  assert.strictEqual(by.get('Credit Risk Model').to, 'Crowd Safety Model'); assert.strictEqual(by.get('Credit Risk Model').asset, 'ai-model:credit-risk');
  assert.strictEqual(by.get(DESC).match, 'exact');
  assert.strictEqual(by.get('GEN-MOD-Credit-Risk-Model').to, 'GEN-MOD-Crowd-Safety-Model');
  assert.strictEqual(by.get('Credit Risk Model (Retail Lending)').to, 'Crowd Safety Model (Visitor Services)');
  assert.strictEqual(by.get('Alex Rivera').to, 'Reem Al-Harbi');
  assert.deepStrictEqual(X.map.source_terms, ['bank', 'RetailCo', 'loan']);
  assert.strictEqual(T.personalizeText('Open Credit Risk Model', X.map), 'Open Crowd Safety Model');
  assert.strictEqual(BCX.expand({ entities: [{ from: 'a', to: 'b' }] }, []).worldBacked, false, 'without a world the map is unchanged');
  const two = [{ rec: 'r', world: { entities: [{ from: 'How it works', to: 'How it works', asset: 'ai-agent:x', field: 'description' }, { from: 'It orchestrates three tools', to: 'It orchestrates three tools', asset: 'ai-agent:x', field: 'description' }] } }];
  assert.match(BCX.expand({ entities: [{ asset: 'ai-agent:x', field: 'description', to: 'One text' }] }, two).notes[0], /translate each by its ref/);
});

test('completeness gate: a world text on a shown screen left as captured is reported unless kept on purpose (hidden text counts)', () => {
  const X = BCX.expand({ entities: [{ asset: 'ai-model:credit-risk', field: 'name', to: 'Crowd Safety Model' }], keep: [{ asset: 'person:alex-rivera', reason: 'the presenter' }] }, W);
  const screens = [{ node: 'n1', all: ['Credit Risk Model', 'Retail Lending', 'Alex Rivera', 'Save'] }];
  assert.deepStrictEqual(BCX.gate(X.map, X.world, screens).map(u => u.text), ['Retail Lending']);
  assert.deepStrictEqual(BCX.gate(X.map, X.world, [{ node: 'n2', all: ['Save'] }]), [], 'not shown: not counted');
  assert.deepStrictEqual(BCX.gate({ ...X.map, keep: [...X.map.keep, { type: 'domain', reason: 'fits' }] }, X.world, screens), [], 'kept by type');
  const el = { ...X.map, elements: [{ node_key: 'n1', id: 7, to: 'Visitor Services' }], entities: [...X.map.entities, { from: 'Alex Rivera', to: 'Reem Al-Harbi', screens: ['n1'] }] };
  assert.deepStrictEqual(BCX.gate(el, X.world, [{ ...screens[0], nodes: [['Retail Lending', 7, 0]] }]), [], 'an element rewrite and a screen-scoped entity count as translated');
});

test('sort order: a name-sorted list that renaming puts out of order is reported', () => {
  const w = { kind: 'demo', entities: ['Alpha Model', 'Beta Model', 'Delta Model', 'Gamma Model'].map(n => ({ from: n, to: n, asset: 'ai-model:' + n.split(' ')[0].toLowerCase(), field: 'name', type: 'ai-model' })) };
  const X = BCX.expand({ entities: [{ asset: 'ai-model:alpha', field: 'name', to: 'Zeta Model' }] }, [{ rec: 'r', world: w }]);
  const screens = [{ node: 'n1', nodes: ['Alpha Model', 'Beta Model', 'Delta Model', 'Gamma Model'].map(t => [t, {}]) }];
  assert.strictEqual(BCX.sortOrder(X.map, X.world, screens).length, 1);
  const Y = BCX.expand({ entities: [{ asset: 'ai-model:gamma', field: 'name', to: 'Omega Model' }] }, [{ rec: 'r', world: w }]);
  assert.strictEqual(BCX.sortOrder(Y.map, Y.world, screens).length, 0);
});

test('demo world file: values map to themselves, parts merge, the check knows the demo kind', () => {
  const rec = 'zz-demo-world-' + process.pid, f = PATHS.worlds(rec, 'world.json');
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify({ schema_name: 'business-world', schema_version: '1', recording: rec, kind: 'demo', product: 'cdgc', organization: 'RetailCo', industry: 'retail banking', terms: ['RetailCo'], entities: [{ from: 'Credit Risk Model', asset: 'ai-model:credit-risk', field: 'name' }], keep: [] }));
    fs.writeFileSync(path.join(path.dirname(f), 'world.part2.json'), JSON.stringify({ entities: [{ from: 'GEN-MOD-Credit-Risk-Model', asset: 'ai-model:credit-risk', field: 'id', technical: true, of: 'ai-model:missing' }], keep: [{ text: 'Monthly', class: 'native' }] }));
    assert.strictEqual(WD.mergeParts(rec), 1); assert.ok(!fs.existsSync(path.join(path.dirname(f), 'world.part2.json')));
    const w = WD.load(rec); assert.strictEqual(w.entities.length, 2); assert.strictEqual(w.entities[0].to, 'Credit Risk Model'); assert.strictEqual(w.keep.length, 1);
    const r = WD.check(rec, { coverage: false });
    assert.ok(r.E.some(e => /"of" names ai-model:missing/.test(e)), r.E.join('\n'));
    assert.ok(!r.E.some(e => /in the world of/.test(e)), 'no cross-world agreement for a demo world');
  } finally { fs.rmSync(path.dirname(f), { recursive: true, force: true }); }
});

test('a shown start of a long value: a whole sentence takes the whole translated sentence, a cut start is cut at the same length', () => {
  const from = 'Foundation LLM for Northwind Retail generative assistants.Managed as a Tier 2 asset with a qualified human review.';
  const cm = T.compile({ entities: [{ from, to: 'Foundation LLM for the Ministry of Tourism generative assistants.Managed as a Tier 2 asset with a qualified human review.', match: 'exact' }] }, null);
  const out = html => T.personalize(html, cm, 'n1').html;
  assert.match(out('<p>Foundation LLM for Northwind Retail generative assistants.</p>'), />Foundation LLM for the Ministry of Tourism generative assistants\.</);
  assert.match(out('<p>Foundation LLM for Northwind Retail gen…</p>'), />Foundation LLM for the Ministry of Tour…</);
});
