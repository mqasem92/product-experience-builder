'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// GLC closure C: business continuity of a composed guide (factory/guides/context.js): task-scoped values, the entity
// plan, duplicate display and continuity checks. Synthetic data and the fixed fixtures only (no screens, no outputs).
// Run: npm test
const test = require('node:test'), assert = require('node:assert');
const CX = require('../guides/context.js');
const FX = 'factory/test/fixtures/guides/', POLICY = FX + 'cdgc-create-policy', SYSTEM = FX + 'cdgc-create-system';
const ctx = (assets, extra = {}) => ({ schema_name: 'guide-context', schema_version: '1', customer: null, base: null, scenario: { organization: 'Example', summary: 'A test.' }, assets, limits: [], ...extra });

test('scope: task_values apply to their task only, before the global value of the same baseline string', () => {
  const c = ctx([
    { id: 'policy:global-standard', type: 'policy', name: 'Global Standard', values: { 'Agent Data Standard': 'Global Standard' } },
    { id: 'policy:scoped-standard', type: 'policy', name: 'Scoped Standard', values: { Unused: 'Never Shown' }, task_values: { [POLICY]: { 'Agent Data Standard': 'Scoped Standard' } } }]);
  assert.deepStrictEqual(CX.pairs(c, POLICY).filter(p => p.from === 'Agent Data Standard').map(p => [p.to, p.scope]), [['Scoped Standard', POLICY]]);
  assert.strictEqual(CX.pairs(c, SYSTEM).find(p => p.from === 'Agent Data Standard').to, 'Global Standard');
  assert.ok(!CX.pairs(c).some(p => p.to === 'Scoped Standard'), 'pairs(c) without a task: global values only');
  const d = CX.derive(c, POLICY);
  assert.strictEqual(d.map.entities.find(e => e.from === 'Agent Data Standard').to, 'Scoped Standard');
  assert.strictEqual([].concat(d.guide.steps['enter-name'].example)[0], 'Scoped Standard');
});

test('scope: one identity per value holds per task; a task-scoped override of a global value is allowed', () => {
  const seq = [{ path: POLICY, recording: 'cdgc-guide-recording-2' }], v = { cust: null };
  const ok = ctx([
    { id: 'policy:a', type: 'policy', name: 'A', purpose: 'p', values: { 'Agent Data Standard': 'Alpha Standard' } },
    { id: 'policy:b', type: 'policy', name: 'B', purpose: 'p', values: { Unused: 'Beta Name' }, task_values: { [POLICY]: { 'Agent Data Standard': 'Beta Standard' } } }]);
  assert.ok(!CX.check(ok, seq, v).E.some(e => /one identity/.test(e)), CX.check(ok, seq, v).E.join('\n'));
  const twice = ctx([
    { id: 'policy:a', type: 'policy', name: 'A', purpose: 'p', values: { Unused: 'Alpha Name' }, task_values: { [POLICY]: { 'Agent Data Standard': 'Alpha Standard' } } },
    { id: 'policy:b', type: 'policy', name: 'B', purpose: 'p', values: { Unused2: 'Beta Name' }, task_values: { [POLICY]: { 'Agent Data Standard': 'Beta Standard' } } }]);
  assert.match(CX.check(twice, seq, v).E.join('\n'), /one identity per value in this task/);
  const bad = ctx([{ id: 'policy:a', type: 'policy', name: 'A', purpose: 'p', values: { x: 'y' }, task_values: { 'references/guides/elsewhere': { a: 'b' } }, parent: 'domain:missing' }]);
  const E = CX.check(bad, seq, v).E.join('\n');
  assert.match(E, /task_values reference references\/guides\/elsewhere is not in the guide/); assert.match(E, /parent "domain:missing" is not an asset of this context/);
});

test('customer world: only global values are recorded; task-scoped values stay in the guide', () => {
  const c = ctx([{ id: 'domain:a', type: 'domain', name: 'A', values: { 'Human Resources': 'Sports Facilities' }, task_values: { [POLICY]: { 'Distribution & Policy Administration': 'Sports Facilities' } } }]);
  assert.deepStrictEqual(CX.worldValues(c).map(x => x.value), ['Human Resources']);
});

// a synthetic derived task: pairs (effective values), where each baseline value is shown, its baseline entries and choices
const seg = (ref, pairs, shown, entries = [], choices = []) => ({ ref, d: { pairs, shown: new Map(Object.entries(shown)), baseline: { entries: entries.map(([value, ...assets]) => ({ value, assets: new Set(assets) })), guide: { content_choices: choices } } } });

test('duplicate display: two different source strings shown in one task under one name of the same type is an error', () => {
  const c = ctx([{ id: 'domain:sports-facilities', type: 'domain', name: 'Sports Facilities', values: {} }, { id: 'domain:clubs', type: 'domain', name: 'Clubs', values: {} }]);
  const P = [{ from: 'Human Resources', to: 'Sports Facilities', asset: 'domain:sports-facilities' }, { from: 'Distribution & Policy Administration', to: 'Sports Facilities', asset: 'domain:sports-facilities', scope: 'x' }];
  const ents = [['Human Resources', 'domain:human-resources'], ['Distribution & Policy Administration', 'domain:distribution-policy-administration']];
  const E = CX.continuity(c, [seg('references/guides/t', P, { 'Human Resources': ['n1'], 'Distribution & Policy Administration': ['n1', 'n2'] }, ents)], null).E.join('\n');
  assert.match(E, /both display as "Sports Facilities"/); assert.match(E, /n1/);
  // not shown together in this task (one of them not on its screens): no error
  assert.deepStrictEqual(CX.continuity(c, [seg('references/guides/t', P, { 'Human Resources': ['n1'], 'Distribution & Policy Administration': [] }, ents)], null).E, []);
  // unknown display (no screens to test) is never an error
  assert.deepStrictEqual(CX.continuity(c, [seg('references/guides/t', P, { 'Human Resources': ['n1'], 'Distribution & Policy Administration': null }, ents)], null).E, []);
  // two source strings of one recorded asset (a short and a long form) may share a name
  assert.deepStrictEqual(CX.continuity(c, [seg('references/guides/t', P, { 'Human Resources': ['n1'], 'Distribution & Policy Administration': ['n1'] }, [['Human Resources', 'domain:hr'], ['Distribution & Policy Administration', 'domain:hr']])], null).E, []);
  // people may share a persona
  const people = [{ from: 'Jordan Lee', to: 'Sam Doe', asset: 'person:sam' }, { from: 'Alex Rivera', to: 'Sam Doe', asset: 'person:sam' }];
  assert.deepStrictEqual(CX.continuity(c, [seg('references/guides/t', people, { 'Jordan Lee': ['n1'], 'Alex Rivera': ['n1'] })], null).E, []);
});

test('continuity: a planned parent or related entity must be what the task selects; unplanned links and text claims are flagged', () => {
  const c = ctx([
    { id: 'domain:sports-facilities', type: 'domain', name: 'Sports Facilities', values: {} },
    { id: 'domain:clubs', type: 'domain', name: 'Clubs', values: {} },
    { id: 'subdomain:facility-licensing', type: 'subdomain', name: 'Facility Licensing', parent: 'domain:sports-facilities', values: {} },
    { id: 'term:active-license', type: 'term', name: 'Active License', parent: 'subdomain:facility-licensing', values: {} },
    { id: 'policy:license-standard', type: 'policy', name: 'License Standard', relates: ['term:active-license'], values: {} }],
    { tasks: [{ reference: 'references/guides/policy', lead: 'The Ministry governs the term you created in the previous task with a policy.' }] });
  const sub = (parentTo, parentAsset) => seg('references/guides/sub',
    [{ from: 'Customer Identity', to: 'Facility Licensing', asset: 'subdomain:facility-licensing' }, { from: 'Customer Management', to: parentTo, asset: parentAsset }], {},
    [], [{ field: 'Name', kind: 'text', recorded: 'x', chosen: 'Customer Identity' }, { field: 'Parent', kind: 'option', recorded: 'y', chosen: 'Customer Management' }]);
  assert.deepStrictEqual(CX.continuity(c, [sub('Sports Facilities', 'domain:sports-facilities')], null).E, []);
  assert.match(CX.continuity(c, [sub('Clubs', 'domain:clubs')], null).E.join('\n'), /plan makes subdomain:facility-licensing a child of domain:sports-facilities/);
  const term = seg('references/guides/term', [{ from: 'Active Employee', to: 'Active License', asset: 'term:active-license' }], {}, [], [{ field: 'Name', kind: 'text', recorded: 'a', chosen: 'Active Employee (kept)' }]);
  term.d.baseline.guide.content_choices[0].recorded = 'Active Employee';
  const policy = to => seg('references/guides/policy', [{ from: 'Agent Data Standard', to: 'License Standard', asset: 'policy:license-standard' }, { from: 'Agent', to, asset: to === 'Active License' ? 'term:active-license' : 'term:other' }], {}, [],
    [{ field: 'Name', kind: 'text', recorded: 'p', chosen: 'Agent Data Standard' }, { field: 'Related business term', kind: 'option', recorded: 'Agent', chosen: 'Agent (kept)' }]);
  const ok = CX.continuity(c, [term, policy('Active License')], null);
  assert.deepStrictEqual(ok.E, []); assert.ok(!ok.W.some(w => /claims a link/.test(w)), ok.W.join('\n'));
  const off = CX.continuity({ ...c, assets: [...c.assets, { id: 'term:other', type: 'term', name: 'Other', values: {} }] }, [term, policy('Other')], null);
  assert.match(off.E.join('\n'), /plan relates policy:license-standard to term:active-license/);
  assert.match(off.W.join('\n'), /claims a link/);
  // a transition that claims continuity where the task selects nothing an earlier task created
  const W = CX.continuity(c, [term, seg('references/guides/x', [], {})], { transitions: [{ to: 'references/guides/x', text: 'Next, you relate the business term you just created to a policy.' }] }).W.join('\n');
  assert.match(W, /claims a link/);
});

test('effective bindings: the validation key keeps only values that can occur in the task', () => {
  const pairs = [{ from: 'Shown' }, { from: 'Absent' }, { from: 'Unknown' }, { from: 'Inside' }];
  const shown = new Map([['Shown', ['n1']], ['Absent', []], ['Unknown', null], ['Inside', []]]);
  assert.deepStrictEqual([...CX.effectiveFroms(pairs, shown, ['Shown', 'Text Inside Another'])].sort(), ['Inside', 'Shown', 'Unknown']);
});

// ---- tasks that build on each other (an invented product: the engine knows no product or field name) ----
const TYPES = new Map([['berth', 'asset-type:berth'], ['vessel', 'asset-type:vessel']]);
const PIER = 'references/guides/berth', SHIP = 'references/guides/vessel';
function harbor(pairsShip = [], opt = {}) {
  const berth = seg(PIER, opt.pairsBerth || [], {}, [['North Pier', 'berth:north'], ['Sea Star', 'vessel:star']], [{ field: 'Berth Name', kind: 'text', recorded: 'x', chosen: 'North Pier' }]);
  const ship = seg(SHIP, pairsShip, {}, [['Sea Star', 'vessel:star'], ['North Pier', 'berth:north']], [{ field: 'Name', kind: 'text', recorded: 'y', chosen: 'Sea Star' }, { field: 'Home berth', kind: 'setting', recorded: 'Dock 9', chosen: 'Dock 9 (kept)' }, { field: 'Berth Type', kind: 'option', recorded: 'Deep', chosen: 'Deep (kept)' }]);
  for (const s of [berth, ship]) { s.d.baseline.types = TYPES; s.d.displayed = v => s.on[v] || []; s.d.visible = v => s.on[v] || []; s.on = {}; }
  berth.on = opt.onBerth || {}; ship.on = opt.onShip || {}; for (const s of [berth, ship]) for (const [k, n] of Object.entries(s.on)) s.d.shown.set(k, n);
  return [berth, ship];
}
test('dependency: a later task that chooses another asset than the one an earlier task created is an error, with or without a context', () => {
  const r = CX.roles(harbor()[1].d);
  assert.strictEqual(r.creates.value, 'Sea Star'); assert.deepStrictEqual(r.selects.map(x => [x.field, x.type]), [['Home berth', 'asset-type:berth']], 'a type of a berth is not a berth');
  assert.match(CX.continuity({ assets: [] }, harbor(), null).E.join(' '), /builds on references.guides.berth, which creates "North Pier", but chooses Home berth "Dock 9"/);
  // planned as one asset: the later choice takes the created asset's name in that task
  const c = ctx([{ id: 'berth:north', type: 'berth', name: 'North Pier', values: {}, task_values: { [SHIP]: { 'Dock 9': 'North Pier' } } }]);
  assert.deepStrictEqual(CX.continuity(c, harbor(CX.pairs(c, SHIP)), null).E, []);
  // declared independent, or a collection of independent guides
  assert.deepStrictEqual(CX.continuity({ assets: [], independent: [{ reference: SHIP, why: 'the recorded berth cannot be renamed' }] }, harbor(), null).E, []);
  assert.deepStrictEqual(CX.continuity({ assets: [] }, harbor(), null, true).E, []);
  assert.deepStrictEqual(CX.continuity({ assets: [] }, harbor().reverse(), null).E, [], 'nothing was created before');
});
test('time: what a later task creates must not be shown before', () => {
  const c = ctx([{ id: 'berth:north', type: 'berth', name: 'North Pier', values: {}, task_values: { [SHIP]: { 'Dock 9': 'North Pier' } } }]), P = CX.pairs(c, SHIP);
  assert.match(CX.continuity(c, harbor(P, { onBerth: { 'Sea Star': ['n1'] } }), null).E.join(' '), /shows "Sea Star" before references.guides.vessel creates it/);
  const other = [{ from: 'Sea Star', to: 'Sea Fox', asset: 'vessel:fox' }];
  assert.deepStrictEqual(CX.continuity(c, harbor(P, { onBerth: { 'Sea Star': ['n1'] }, pairsBerth: other }), null).E, []);
});
test('duplicate display: a planned name must not repeat the name of an asset the context leaves as it is', () => {
  const c = ctx([{ id: 'berth:north', type: 'berth', name: 'North Pier', values: {}, task_values: { [SHIP]: { 'Dock 9': 'North Pier' } } }]);
  assert.match(CX.continuity(c, harbor(CX.pairs(c, SHIP), { onShip: { 'Dock 9': ['n1'], 'North Pier': ['n1'] } }), null).E.join(' '), /displays as "North Pier", the name of another asset/);
});
test('e-mail: a guide context never resets the addresses the reference already replaced, and has its own screen cache key', () => {
  const G = require('../guides/guide.js'), T = require('../content/text.js');
  const c = ctx([{ id: 'policy:a', type: 'policy', name: 'A', values: { 'Agent Data Standard': 'Alpha Standard' } }]);
  const map = { ...CX.derive(c, POLICY).map, email: false }, html = '<p>sam.doe@example.com</p>';
  assert.strictEqual(CX.derive(c, POLICY).map.email, (CX.baseline(POLICY).src.maps || []).length ? false : undefined);
  assert.match(T.personalize(html, T.compile(map, 'n'), 'n').html, /sam.doe@example.com/);
  if (G.finalScreenKey) assert.notStrictEqual(G.finalScreenKey([{ file: 'x', map: { ...map, email: false } }], 'n', 's'), G.finalScreenKey([{ file: 'x', map: { entities: map.entities } }], 'n', 's'));
});
test('joined screens: a later task never changes what an earlier task shows on a screen both recorded', () => {
  const { mergeScreens } = require('../guides/compose.js'), seg2 = data => ({ ctx: { nodes: Object.keys(data) }, inp: { captureData: data, captureViewports: {} } });
  const cap = {}, vp = {}, a = mergeScreens(cap, vp, seg2({ list: 'early', same: 'x' }), 0), b = mergeScreens(cap, vp, seg2({ list: 'late', same: 'x' }), 1);
  assert.deepStrictEqual([cap[a('list')], cap[b('list')]], ['early', 'late']);
  assert.strictEqual(a('same'), b('same'), 'an identical screen is stored once');
});
