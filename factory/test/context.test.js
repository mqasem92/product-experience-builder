'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// C3: the guide business context derivation (factory/guides/context.js) on fixed Guide Reference fixtures, read-only.
// Run: npm test   (node --test, built in; no browser)
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const CX = require('../guides/context.js'), L = require('../library/library.js'), PATHS = require('../platform/paths.js');
// fixed fixtures (authored JSON of three references, no screens): engine tests never depend on regenerable test assets (F1)
const FX = 'factory/test/fixtures/guides/', POLICY = FX + 'cdgc-create-policy', SYSTEM = FX + 'cdgc-create-system', DOMAIN = FX + 'cdgc-create-domain';
const ctx = (assets, extra = {}) => ({ schema_name: 'guide-context', schema_version: '1', customer: null, base: null, scenario: { organization: 'Example', summary: 'A test.' }, assets, limits: [], ...extra });

test('overlay: a baseline value keeps its own scope and match; a kept recorded value applies wherever it is shown', () => {
  const B = CX.baseline(POLICY), name = B.entries.find(e => e.value === 'Agent Data Standard');
  const d = CX.derive(ctx([{ id: 'policy:permit-standard', type: 'policy', name: 'Permit Data Standard', values: { 'Agent Data Standard': 'Permit Data Standard', Agent: 'Building Permit' } }]), POLICY);
  const e = d.map.entities.find(x => x.from === 'Agent Data Standard');
  assert.strictEqual(e.to, 'Permit Data Standard');
  assert.strictEqual(e.match, name.match);
  assert.deepStrictEqual(new Set(e.screens || []), name.unscoped ? new Set() : name.screens);
  const k = d.map.entities.find(x => x.from === 'Agent');
  assert.strictEqual(k.match, 'words'); assert.ok(!k.screens);
});

test('learner layer: examples, instructions and content choices follow the context; a changed option states its behaviour', () => {
  const d = CX.derive(ctx([{ id: 'policy:permit-standard', type: 'policy', name: 'Permit Data Standard', values: { 'Agent Data Standard': 'Permit Data Standard', Agent: 'Building Permit' } }]), POLICY);
  assert.strictEqual([].concat(d.guide.steps['enter-name'].example)[0], 'Permit Data Standard');
  const rel = d.guide.content_choices.find(c => c.field === 'Related asset');
  assert.strictEqual(rel.chosen, 'Building Permit');
  assert.strictEqual(rel.recorded, 'Agent');   // the recorded value is evidence and never changes
  assert.match(rel.behavior, /unchanged/);
  const kept = d.guide.content_choices.find(c => c.field === 'Policy Type');
  assert.match(kept.chosen, /\(kept\)$/);   // native options stay
});

test('typed prefix: a value the context keeps stays as it is', () => {
  const values = { 'Twin Pines Policy & Claims DW': 'Riyadh Permits DW' }, asset = [{ id: 'system:permits-dw', type: 'system', name: 'Permits DW', values }];
  const free = CX.derive(ctx(asset), SYSTEM).pairs.find(p => p.prefix); assert.ok(free);
  assert.ok(!CX.derive({ ...ctx(asset), keep: [{ text: free.from, why: 'kept' }] }, SYSTEM).pairs.some(p => p.from === free.from));
});
test('typed prefix: a value shown while typing follows the value it is typed into', () => {
  const d = CX.derive(ctx([{ id: 'system:permits-dw', type: 'system', name: 'Permits DW', values: { 'Twin Pines Policy & Claims DW': 'Riyadh Permits DW' } }]), SYSTEM);
  const p = d.map.entities.find(x => x.from === 'Tw');
  assert.ok(p, 'prefix entity derived'); assert.strictEqual(p.to, 'Ri');
  assert.deepStrictEqual(d.derived.map(x => x.from), ['Tw']);
});

test('key: any change to the context gives a new overlay key; the same context the same key', () => {
  const a = ctx([{ id: 'policy:a', type: 'policy', name: 'A', values: { 'Agent Data Standard': 'Alpha Standard' } }]);
  const b = ctx([{ id: 'policy:a', type: 'policy', name: 'A', values: { 'Agent Data Standard': 'Beta Standard' } }]);
  assert.strictEqual(CX.derive(a, POLICY).key, CX.derive(a, POLICY).key);
  assert.notStrictEqual(CX.derive(a, POLICY).key, CX.derive(b, POLICY).key);
});

test('check: one identity per value, id format, notes without bold', () => {
  const seq = [{ path: POLICY, recording: 'cdgc-guide-recording-2' }], v = { cust: null };
  const c = ctx([{ id: 'policy:a', type: 'policy', name: 'A', values: { Agent: 'X' } }, { id: 'term:b', type: 'term', name: 'B', values: { Agent: 'Y' } }, { id: 'Bad Id', name: 'C', values: { z: 'w' } }],
    { text: [{ reference: POLICY, step: 'enter-name', note: 'A **bold** note.' }] });
  const E = CX.check(c, seq, v).E.join('\n');
  assert.match(E, /one identity per value/); assert.match(E, /id "type:kebab-name"/); assert.match(E, /without bold/);
});

test('check: a global value inside a kept text is scoped to its task (task_values)', () => {
  const seq = [{ path: POLICY, recording: 'cdgc-guide-recording-2' }], v = { cust: null };
  const W = c => CX.check(c, seq, v).W.join('\n');
  assert.match(W(ctx([{ id: 'policy:a', type: 'policy', name: 'A', values: { Agent: 'Permit' } }], { keep: [{ text: 'Agent Network' }] })), /global value "Agent" is part of the kept text "Agent Network"/);
  assert.doesNotMatch(W(ctx([{ id: 'policy:a', type: 'policy', name: 'A', values: { Agent: 'Permit' } }], { keep: [{ text: 'Agency Network' }] })), /kept text/);
});

test('references are never written by a derivation', () => {
  const dir = PATHS.resolveStored(POLICY), before = L.guideRevision(dir), mt = fs.statSync(path.join(dir, '_internal', 'guide.json')).mtimeMs;
  CX.derive(ctx([{ id: 'policy:a', type: 'policy', name: 'A', values: { 'Agent Data Standard': 'Alpha Standard' } }]), POLICY);
  assert.strictEqual(L.guideRevision(dir), before);
  assert.strictEqual(fs.statSync(path.join(dir, '_internal', 'guide.json')).mtimeMs, mt);
});

test('values as a whole: short parts of a list example or choice follow the context (alias lists, initials)', () => {
  const d = CX.derive(ctx([{ id: 'domain:permits', type: 'domain', name: 'Building Permits', values: { 'Human Resources': 'Building Permits', 'Human Capital': 'Construction Licenses', HR: 'BP', HC: 'CL' } }]), DOMAIN);
  assert.deepStrictEqual([].concat(d.guide.steps['add-aliases'].example), ['BP', 'Construction Licenses', 'CL']);
  assert.strictEqual(d.guide.content_choices.find(c => c.field === 'Alias Names').chosen, 'BP, Construction Licenses, CL');
});

test('check: a context value that resembles private data replaced in the references is refused', () => {
  const B = require('../guides/context.js'), I = path.join(PATHS.resolveStored(POLICY), '_internal'), src = JSON.parse(fs.readFileSync(path.join(I, 'source.json'), 'utf8'));
  const pm = JSON.parse(fs.readFileSync(path.join(I, src.maps.find(m => m.private).file), 'utf8')), real = pm.entities.map(e => e.from).find(f => /[A-Za-z]{5,}/.test(f));
  const word = real.match(/[A-Za-z]{5,}/)[0];
  const c = ctx([{ id: 'person:x', type: 'person', name: 'X', values: { 'Jordan Lee': 'Sam ' + word + 'son' } }]);
  assert.match(B.check(c, [{ path: POLICY, recording: 'cdgc-guide-recording-2' }], { cust: null }).E.join('\n'), /resembles private data/);
});

test('business content: category phrases, restated names and policies without a requirement are refused; real content passes', () => {
  const BC = require('../content/business-content.js');
  assert.ok(BC.lint('Data quality rules for surveyed plot records.', { role: 'description', type: 'policy' }).errors.length >= 2);
  assert.ok(BC.lint('Business concepts for building permits.', { role: 'description', type: 'domain' }).errors.length);
  assert.ok(BC.lint('Plot data standard for plot data.', { role: 'description', type: 'policy', name: 'Plot Data Standard' }).errors.some(e => /restates/.test(e)));
  assert.deepStrictEqual(BC.lint('Every plot record must carry a verified cadastral survey number and boundary coordinates before a permit can be approved.', { role: 'description', type: 'policy' }).errors, []);
  assert.deepStrictEqual(BC.lint('Concepts used to receive, assess and approve building permit applications, from plot eligibility to final inspection.', { role: 'description', type: 'domain' }).errors, []);
  assert.strictEqual(BC.role('Data quality rules for licensed agent records.', 'Description'), 'description');
  assert.strictEqual(BC.role('HR, Human Capital, HC', 'Alias Names'), 'list');
});

test('business content: a comment with list-like commas is a comment; typed descriptions keep the example limit', () => {
  const BC = require('../content/business-content.js');
  assert.strictEqual(BC.role('I like it, thanks for this.'), 'comment');
  assert.strictEqual(BC.budget('description', 'x', true), 160);
});

test('learner screen cache key: changes only when an entry that applies to the screen changes', () => {
  const { finalScreenKey: K } = require('../guides/guide.js');
  const m = (ents, els = [], priv = false) => ({ file: priv ? 'private-map.json' : 'content-map.json', private: priv, map: { entities: ents, elements: els } });
  const base = [{ from: 'Alpha', to: 'A1' }, { from: 'Beta', to: 'B1', screens: ['n2'] }];
  const k0 = K([m(base)], 'n1', 'sha');
  assert.strictEqual(K([m([base[0], { ...base[1], to: 'B2' }])], 'n1', 'sha'), k0, 'an entry scoped to another screen does not invalidate n1');
  assert.notStrictEqual(K([m([base[0], { ...base[1], to: 'B2' }])], 'n2', 'sha'), K([m(base)], 'n2', 'sha'), 'it invalidates its own screen');
  assert.notStrictEqual(K([m([{ ...base[0], to: 'A2' }, base[1]])], 'n1', 'sha'), k0, 'an unscoped entry invalidates every screen');
  assert.notStrictEqual(K([m(base, [{ node_key: 'n1', id: 'x', text: 'T' }])], 'n1', 'sha'), k0, 'an element of the screen invalidates it');
  assert.strictEqual(K([m(base, [{ node_key: 'n9', id: 'x', text: 'T' }])], 'n1', 'sha'), k0, 'an element of another screen does not');
  const p = to => m([{ from: 'Real', to, screens: ['n9'] }], [], true);
  assert.notStrictEqual(K([m(base), p('Fake')], 'n1', 'sha'), K([m(base), p('Other')], 'n1', 'sha'), 'private entries count in full (data attributes ignore screen lists)');
  assert.notStrictEqual(K([m(base)], 'n1', 'other-bytes'), k0, 'the screen bytes count');
  assert.notStrictEqual(K([m(base), m([])], 'n1', 'sha'), k0, 'the map list counts');
});

test('composed build: --fast is refused without --check (a build always validates fully)', () => {
  const r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, '..', 'guides', 'build-composed.js'), 'outputs/guides/general/x', '--fast'], { encoding: 'utf8' });
  assert.notStrictEqual(r.status, 0); assert.match(r.stderr + r.stdout, /--fast is a check/);
});

test('learner screen cache key: an unscoped entry counts only where its text can occur (screen or chained map output)', () => {
  const { finalScreenKey: K, screenOccurs } = require('../guides/guide.js'), C = (use, n, html) => screenOccurs(use, n, () => html);
  const m = ents => ({ file: 'context', private: false, map: { entities: ents } });
  const use = to => [m([{ from: 'Snowflake warehouse', to }])];
  const html = '<p>Other text only</p>';
  assert.strictEqual(K(use('A'), 'n1', 'sha', C(use('A'), 'n1', html)), K(use('B'), 'n1', 'sha', C(use('B'), 'n1', html)), 'text absent: the change does not invalidate the screen');
  const shown = '<p>Snowflake warehouse</p>';
  assert.notStrictEqual(K(use('A'), 'n1', 'sha', C(use('A'), 'n1', shown)), K(use('B'), 'n1', 'sha', C(use('B'), 'n1', shown)), 'text shown: it invalidates the screen');
  const amp = '<p>R&amp;D</p>', u = to => [m([{ from: 'R&D', to }])];
  assert.notStrictEqual(K(u('A'), 'n1', 'sha', C(u('A'), 'n1', amp)), K(u('B'), 'n1', 'sha', C(u('B'), 'n1', amp)), 'encoded text counts (decoded)');
  const chain = to => [m([{ from: 'Old', to: 'Middle' }]), m([{ from: 'Middle', to }])];
  const old = '<p>Old</p>';
  assert.notStrictEqual(K(chain('A'), 'n1', 'sha', C(chain('A'), 'n1', old)), K(chain('B'), 'n1', 'sha', C(chain('B'), 'n1', old)), 'a value produced by an earlier map counts');
  assert.notStrictEqual(K(use('A'), 'n1', 'sha'), K(use('B'), 'n1', 'sha'), 'no occurrence test: every unscoped entry counts');
});
