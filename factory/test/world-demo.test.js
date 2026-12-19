'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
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

test('what must change: tell-tale terms always, frame terms only when the approved frame adapts; configuration counts too', () => {
  const fw = [{ rec: 'rec-x', world: { ...world, frame_terms: ['EU', 'Annex III'], keep: [{ text: 'EU AI Act Role', class: 'configuration' }, { text: 'Owner Group', class: 'configuration' }, { text: 'Save', class: 'native' }] } }];
  assert.deepStrictEqual(BCX.flagger(fw, false)('Annex III area for RetailCo loans'), ['RetailCo', 'loan'], 'any case for tell-tale terms; no frame terms without adapt');
  assert.deepStrictEqual(BCX.flagger(fw, true)('Annex III area'), ['Annex III']);
  assert.deepStrictEqual(BCX.flagger(fw, true)('EUROPE and eu'), [], 'frame terms are whole words, as written');
  assert.deepStrictEqual(BCX.flagger(fw, true)('EU_AI_Act_Risk'), ['EU'], 'an identifier carries the frame too');
  const pw = [{ rec: 'r', world: { ...world, frame_terms: ['Prohibited', 'Art'] } }];
  assert.deepStrictEqual(BCX.flagger(pw, true)('a prohibited practice, state of the art'), ['Prohibited'], 'a frame word in any case; a short term as written');
  assert.deepStrictEqual(BCX.flagger(fw, false)('retailco_loans_daily'), ['RetailCo', 'loan']);
  assert.deepStrictEqual(BCX.configTexts(fw).map(c => c.from), ['EU AI Act Role', 'Owner Group']);
  const X = BCX.expand({ entities: [] }, fw, { adapt: true }), gw = [...X.world, ...BCX.configTexts(fw)];
  const u = BCX.gate(X.map, gw, [{ node: 'n1', all: ['EU AI Act Role', 'Owner Group', 'Retail Lending', 'Credit Risk Model'] }], { flag: BCX.flagger(fw, true) });
  assert.deepStrictEqual(u.filter(x => x.flagged).map(x => x.text), ['EU AI Act Role'], 'only what carries the source world is refused');
  assert.deepStrictEqual(u.filter(x => !x.flagged).map(x => x.text).sort(), ['Credit Risk Model', 'Owner Group', 'Retail Lending'], 'the rest is listed for review');
  assert.ok(X.map.source_terms.includes('Annex III'), 'adapted frame terms join the source terms');
  const dw = [{ rec: 'rec-x', world: { ...fw[0].world, entities: [...world.entities, { from: 'Credit_Risk_Model_EU-ANNEX.pdf', asset: 'document:x', field: 'file-name', technical: true, of: 'ai-model:credit-risk' }] } }];
  const D = BCX.expand({ entities: [{ asset: 'ai-model:credit-risk', field: 'name', to: 'Crowd Safety Model' }] }, dw, { adapt: true });
  const du = BCX.gate(D.map, D.world, [{ node: 'n1', all: ['Credit_Risk_Model_EU-ANNEX.pdf'] }], { flag: BCX.flagger(dw, true) });
  assert.deepStrictEqual(du.map(x => [x.after, x.flagged]), [['Crowd_Safety_Model_EU-ANNEX.pdf', ['EU']]], 'a derived form that still carries the frame is refused, with what it became');
  assert.ok(!BCX.expand({ entities: [] }, fw).map.source_terms.includes('Annex III'));
  const Y = BCX.expand({ entities: [{ from: 'EU AI Act Role', to: 'SDAIA Risk Role', class: 'configured', basis: 'term:custom-attributes' }] }, fw, { adapt: true });
  assert.strictEqual(Y.map.entities.find(e => e.from === 'EU AI Act Role').match, 'exact', 'a configured label replaces whole texts');
  assert.strictEqual(T.personalizeText('EU AI Act Role', Y.map), 'SDAIA Risk Role');
  assert.deepStrictEqual(BCX.gate(Y.map, [...Y.world, ...BCX.configTexts(fw)], [{ node: 'n1', all: ['EU AI Act Role'] }], { flag: BCX.flagger(fw, true) }), []);
});

test('one record\'s configured value applies on its own pages; a translated text takes the new names of other records', () => {
  const pages = new Map([['ai-model:credit-risk', ['n1']]]);
  const X = BCX.expand({ entities: [{ asset: 'ai-model:credit-risk', from: 'High', to: 'Unacceptable', class: 'configured', basis: 'recorded setting' }, { asset: 'person:alex-rivera', from: 'Yes', to: 'No' }] }, W, { pages });
  const v = X.map.entities.find(e => e.from === 'High'); assert.deepStrictEqual(v.screens, ['n1']); assert.strictEqual(v.match, 'exact');
  assert.strictEqual(T.personalizeText('High', X.map), 'High', 'not on another screen');
  assert.ok(X.refused.some(n => /no page of its own/.test(n) && /"screens"/.test(n)), 'a record without pages is refused: its value would change that text on every screen');
  const Y = BCX.expand({ entities: [{ asset: 'domain:retail-lending', field: 'name', to: 'Visitor Services' }, { ref: WD.refOf(DESC), to: 'Scores each visit request in Retail Lending and Credit Risk Model reviews.' }] }, W);
  assert.strictEqual(Y.map.entities.find(e => e.from === DESC).to, 'Scores each visit request in Visitor Services and Credit Risk Model reviews.', 'the owner of a name decides it everywhere');
  const Z = BCX.expand({ entities: [{ asset: 'domain:retail-lending', field: 'name', to: 'Retail Lending Services' }, { ref: WD.refOf(DESC), to: 'Reviews in Retail Lending.' }] }, W);
  assert.strictEqual(Z.map.entities.find(e => e.from === DESC).to, 'Reviews in Retail Lending.', 'a name that contains its own new name is not applied again');
});

test('names and frame labels fixed in the brief reach every translated text, authored glued texts included', () => {
  const X = BCX.expand({ entities: [{ asset: 'domain:retail-lending', field: 'name', to: 'Visitor Services', brief: true }, { from: 'Minimal-risk', to: 'Little or No Risk', brief: true },
    { ref: WD.refOf(DESC), to: 'Rated Minimal-risk in Retail Lending reviews.' }, { from: 'Retail LendingExecutive Summary: Minimal-risk', to: 'Retail LendingExecutive Summary: Minimal-risk', match: 'exact' }] }, W);
  assert.strictEqual(X.map.entities.find(e => e.from === DESC).to, 'Rated Little or No Risk in Visitor Services reviews.');
  assert.strictEqual(X.map.entities.find(e => e.from.startsWith('Retail LendingExecutive')).to, 'Retail LendingExecutive Summary: Little or No Risk', 'a name glued to more words is not a whole word; the frame label is');
  assert.strictEqual(X.map.entities.find(e => e.from === 'Minimal-risk').to, 'Little or No Risk');
});

test('industry portfolio: a record the brief renames is written whole; its own texts left as captured are refused, shared ones are not (L-136)', () => {
  const SHARED = 'A qualified human reviews and decides; the AI is decision-support.';
  const w2 = [{ rec: 'rec-x', world: { ...world, entities: [...world.entities,
    { from: SHARED, to: SHARED, asset: 'ai-model:credit-risk', field: 'human-oversight' }, { from: SHARED, to: SHARED, asset: 'domain:retail-lending', field: 'human-oversight' }] } }];
  const screens = [{ node: 'n1', all: ['Credit Risk Model', DESC, SHARED, 'GEN-MOD-Credit-Risk-Model'] }], renamed = new Set(['ai-model:credit-risk']);
  const brief = BCX.expand({ entities: [{ asset: 'ai-model:credit-risk', field: 'name', to: 'Pipeline Integrity Model', brief: true }] }, w2);
  const u = BCX.gate(brief.map, brief.world, screens, { renamed });
  assert.deepStrictEqual(u.filter(x => x.flagged).map(x => [x.text, x.flagged[0]]), [[DESC, BCX.RENAMED]], 'the description is a hybrid; the shared oversight text, the name and the derived id are not');
  assert.deepStrictEqual(BCX.gate(brief.map, brief.world, screens).filter(x => x.flagged), [], 'without a renamed set nothing is refused for it');
  const whole = BCX.expand({ entities: [{ asset: 'ai-model:credit-risk', field: 'name', to: 'Pipeline Integrity Model', brief: true }, { ref: WD.refOf(DESC), to: 'Scores each pipeline segment for corrosion risk from inline inspection and pressure data, reviewed every quarter by the integrity committee.' }] }, w2);
  assert.deepStrictEqual(BCX.gate(whole.map, whole.world, screens, { renamed }).filter(x => x.flagged), [], 'written whole: nothing refused');
});

test('content lint: a name field is linted as a name, however many words it has', () => {
  assert.deepStrictEqual(BCX.lint({ entities: [{ from: 'Office of the Privacy Commissioner (New Zealand)', to: 'Saudi Data & AI Authority (SDAIA)', asset: 'legal-entity:x', field: 'name' }] }).warnings, []);
});

test('content lint: a translation is not blamed for the form of the text it translates', () => {
  const thin = 'Terms related to loans', map = { entities: [{ from: thin, to: 'Terms related to visits', asset: 'policy:x', field: 'description', type: 'policy' }] };
  assert.deepStrictEqual(BCX.lint(map).errors, [], 'the recorded text had the same form');
  assert.ok(BCX.lint({ entities: [{ from: 'Loans must be reviewed every quarter by the committee before approval.', to: 'Terms related to visits', asset: 'policy:x', field: 'description', type: 'policy' }] }).errors.length > 0, 'a new defect is still an error');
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

// ---- personalization completeness (L-135): every text that carries the source world has an owner and is checked ----
const FW = [{ rec: 'rec-f', world: { kind: 'demo', terms: ['RetailCo'], frame_terms: ['EU AI Act', 'Annex III', 'High-risk'], entities: [{ from: 'Credit Risk Model', to: 'Credit Risk Model', asset: 'ai-model:credit-risk', field: 'name' }] } }];

test('frame family: a text left as captured is flagged by the frame\'s leading abbreviation and its numbered references; a translation only by the terms', () => {
  const left = BCX.flagger(FW, true, { family: true }), said = BCX.flagger(FW, true);
  assert.ok(left('EU Market Status').length && left('See Art 4a').length && left('Annex IV evidence').length && left('Article 13').length);
  assert.deepStrictEqual(left('Europe Unit'), []); assert.deepStrictEqual(left('Market Status'), []);
  assert.deepStrictEqual(said('Article 13 of the national framework'), [], 'the customer\'s own frame may number its articles');
  assert.deepStrictEqual(BCX.flagger(FW, false, { family: true })('EU Market Status'), [], 'a kept frame brings no family');
});

test('completeness gate: a translation that still names the source world, and a flagged text outside the world entries, must change', () => {
  const st = [{ node: 'n1', all: ['Credit Risk Model', 'EU Market Status', 'Why this EU AI Act category.', 'Owner'] }];
  const flag = BCX.flagger(FW, true, { family: true }), flagTo = BCX.flagger(FW, true), base = FW[0].world.entities;
  const items = [...base, ...BCX.flaggedOthers(base, st, flag)];
  assert.deepStrictEqual(items.slice(1).map(i => i.from), ['EU Market Status', 'Why this EU AI Act category.'], 'unflagged texts ("Owner") are not items');
  const map = { entities: [{ from: 'Credit Risk Model', to: 'RetailCo Demand Model' }, { from: 'EU Market Status', to: 'National Market Status' }] };
  const out = BCX.gate(map, items, st, { flag, flagTo });
  assert.deepStrictEqual(out.map(u => [u.text, !!u.flagged]), [['Credit Risk Model', true], ['Why this EU AI Act category.', true]]);
  assert.strictEqual(out[0].after, 'RetailCo Demand Model');
});

test('content lint: an HTML character code in a new text is refused (the recording may store "&amp;"; the screen would show it as written)', () => {
  const L = BCX.lint({ entities: [{ from: 'Northwind HR &amp; Workforce AI', to: 'Plant HR &amp; Workforce AI', asset: 'ai-system:hr', field: 'name' }, { from: 'A & B', to: 'Plant & Field' }], elements: [{ id: '7', to: 'Safety &#39;first&#39;' }] });
  assert.strictEqual(L.errors.filter(m => /would show as written/.test(m)).length, 2);
  assert.match(L.errors.join('\n'), /write the character itself \("&"\)/);
});

test('a brief name changed after authoring: the earlier name follows the new one in the texts already written', () => {
  const X = BCX.expand({ entities: [{ asset: 'domain:retail-lending', field: 'name', to: 'Plant Operations', brief: true, was: ['Field Operations'] }, { ref: WD.refOf(DESC), to: 'Reviewed by Field Operations every quarter.' }] }, W);
  assert.strictEqual(X.map.entities.find(e => e.from === DESC).to, 'Reviewed by Plant Operations every quarter.');
});
