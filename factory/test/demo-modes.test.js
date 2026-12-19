'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Customer Demo Generation Intelligence (demos/generation.js): modes, inherited words, the plan, data findings, continuity and the
// review's scope. Synthetic references; no files, no browser.
const test = require('node:test'), assert = require('node:assert');
const G = require('../demos/generation.js'), RV = require('../demos/review.js'), L = require('../library/library.js');

const text = t => [{ language: 'en', content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] }) }];
const step = (id, node, o = {}) => ({ id, node_key: node, appearance: o.type || 'TOOLTIP', title: o.title || 'Title ' + id, narration: o.type === 'INVISIBLE' ? [] : text(o.words || 'Words of ' + id + '.'), selector: o.on ? { nv_id: o.on } : null, beacons: o.click ? [{ id: 'b', selector: { nv_id: o.click }, actions: [{ type: 'next' }] }] : [] });
const item = (id, o = {}) => ({ id, kind: 'button', label: o.label || 'Go', rect: o.rect || { x: 10, y: 10, w: 50, h: 20 } });
const part = (p, steps, o = {}) => ({ eff: { flow: { steps }, structure: { chapters: o.chapters || [{ id: 'ch-' + p, title: p, step_ids: steps.map(s => s.id) }] } }, evidence: { recorded_sequence: o.seq || [] }, knowledge: o.knowledge || null });
const A = () => part('a', [step('a1', 'n1', { type: 'MODAL' }), step('a2', 'n1', { on: 1, click: 2, words: 'Acme sells.' }), step('a3', 'n2', { on: 3 }), step('a4', 'n2', { type: 'MODAL' })]);
const B = () => part('b', [step('b1', 'm1', { type: 'MODAL' }), step('b2', 'm1', { on: 1 }), step('b3', 'm1', { type: 'MODAL' })]);
const ids = r => r.story.chapters.flatMap(c => c.steps.map(s => s.from || s.id));

test('request: an approved mode and every need rated for every reference', () => {
  const ok = { mode: 'standard', needs: [{ need: 'Trust', coverage: { r: 'journey' } }] };
  assert.deepStrictEqual(G.requestProblems(ok, ['r']), []);
  assert.match(G.requestProblems({ ...ok, mode: 'mixed' }, ['r']).join(), /"mode" must be one of/);
  assert.match(G.requestProblems({ mode: 'standard' }, ['r']).join(), /"needs" is missing/);
  assert.match(G.requestProblems(ok, ['r', 'q']).join(), /coverage of q/);
});
test('standard: the complete journey in order, in the reference\'s own words', () => {
  const r = G.expand({ opening: { title: 'For Acme', narration: ['Illustrative data.'] } }, 'standard', { parts: [A()] });
  assert.deepStrictEqual([r.errors, ids(r)], [[], ['a1', 'a2', 'a3', 'a4']]);
  const s = r.story.chapters[0].steps; assert.strictEqual(s[0].title, 'For Acme'); assert.strictEqual(s[1].title, undefined, 'inherited later');
  assert.strictEqual(r.story.style, 'capability');
});
test('standard: words and highlights adapt; the journey, its clicks and its silent steps do not', () => {
  const bad = x => G.expand(x, 'standard', { parts: [A()] }).errors.join();
  assert.match(bad({ chapters: [] }), /remove "chapters"/);
  const r = G.expand({ steps: { a2: { title: 'x', narration: ['Ahmed **looks**.'] }, a3: { explain: ['9'], because: 'the picture is gone' } } }, 'standard', { parts: [A()] }), s = r.story.chapters[0].steps;
  assert.deepStrictEqual([r.errors, s[1].title, s[1].narration, s[2].explain, ids(r)], [[], 'x', ['Ahmed **looks**.'], ['9'], ['a1', 'a2', 'a3', 'a4']]);
  assert.match(bad({ steps: { a2: { explain: '9' } } }), /because/);
  assert.match(bad({ steps: { a1: { explain: '9', because: 'x' } } }), /area of an explanation/);
  assert.match(bad({ steps: { a2: { navigate: '9' } } }), /not "navigate"/);
  const quiet = part('q', [step('q1', 'n1', { on: 1, click: 2 }), step('q2', 'n2', { type: 'INVISIBLE', click: 3 })]);
  assert.match(G.expand({ steps: { q2: { title: 'x' } } }, 'standard', { parts: [quiet] }).errors.join(), /silent click/);
  assert.match(bad({ steps: { zz: { because: 'x' } } }), /not a step/);
  assert.match(bad({ bridges: [{ title: 'x', narration: ['y'] }] }), /needs 0 bridge/);
});
test('standard: several references in full; one summary and the next introduction become one bridge', () => {
  const r = G.expand({ bridges: [{ title: 'Next', narration: ['On.'] }] }, 'standard', { parts: [A(), B()] });
  assert.deepStrictEqual([r.errors, ids(r)], [[], ['a1', 'a2', 'a3', 'b1', 'b2', 'b3']]);
  assert.deepStrictEqual([...r.dropped], ['a4']);
  const b = r.story.chapters[1].steps[0]; assert.deepStrictEqual([b.bridge, b.type, b.title], [true, 'MODAL', 'Next']);
  assert.match(G.expand({}, 'standard', { parts: [A(), B()] }).errors.join(), /needs 1 bridge/);
});
test('standard: a reference without opening and summary pages loses no step', () => {
  const C = part('c', [step('c1', 'k1', { on: 1 }), step('c2', 'k1', { on: 2 })]);
  const r = G.expand({ bridges: [{ title: 'Next', narration: ['On.'] }] }, 'standard', { parts: [C, part('d', [step('d1', 'j1', { on: 1 })])] });
  assert.deepStrictEqual(ids(r), ['c1', 'c2', 'bridge-1', 'd1']); assert.strictEqual(r.story.chapters[1].steps[0].screen, 'j1');
});
test('the other modes are left to the author', () => { const s = { chapters: [] }; assert.strictEqual(G.expand(s, 'executive', { parts: [A()] }).story, s); });

test('inherited words carry the demo\'s names; own words are the story\'s', () => {
  const base = A().eff.flow.steps[1], map = { entities: [{ from: 'Acme', to: 'Nawa' }, { from: 'sells', to: 'lends', screens: ['other'] }] };
  const s = G.inherit({ type: 'TOOLTIP' }, base, map);
  assert.deepStrictEqual([s.narration, s.title, s.own, s.renamed], [['Nawa sells.'], 'Title a2', { title: false, narration: false }, true]);
  const o = G.inherit({ type: 'TOOLTIP', narration: ['Mine.'] }, base, map); assert.deepStrictEqual([o.own.narration, o.narration], [true, ['Mine.']]);
  assert.deepStrictEqual(G.inherit({ type: 'INVISIBLE' }, base, map).narration, [], 'a step made silent says nothing');
});

const caps = { capabilities: [{ id: 'cap-a', name: 'A', role: 'essential' }, { id: 'cap-b', name: 'B', role: 'supporting' }] };
test('plan: every capability is decided; leaving out an essential one needs a reason', () => {
  const R = { parts: [part('a', A().eff.flow.steps, { knowledge: caps })] }, P = l => G.planProblems({ plan: { need: 'x', capabilities: l } }, 'executive', R).join();
  assert.strictEqual(P([{ capability: 'cap-a', treatment: 'lead', point: 'p' }, { capability: 'cap-b', treatment: 'leave out' }]), '');
  assert.match(P([{ capability: 'cap-b', treatment: 'silent' }]), /decide capability "cap-a"/);
  assert.match(P([{ capability: 'cap-a', treatment: 'leave out' }, { capability: 'cap-b', treatment: 'silent' }]), /needs a reason/);
  assert.match(P([{ capability: 'cap-a', treatment: 'lead' }, { capability: 'cap-b', treatment: 'silent' }]), /"point" missing/);
  assert.deepStrictEqual(G.planProblems({}, 'standard', R), []); assert.deepStrictEqual(G.planProblems({}, null, R), [], 'demos made before the modes');
  const two = { parts: [R.parts[0], R.parts[0]] }; assert.deepStrictEqual(G.capabilities(two).map(c => c.key), ['1/cap-a', '1/cap-b', '2/cap-a', '2/cap-b']);
});
test('data findings: a proposed one on a shown screen is decided', () => {
  const R = { parts: [part('a', [], { seq: [{ node_key: 'n1' }, { node_key: 'n2' }], knowledge: { data_findings: [{ kind: 'contradiction', where: ['visit 1 #3'], found: 'x', status: 'proposed' }, { kind: 'private', where: ['visit 0 #1'], found: 'y', status: 'avoided' }] } })] };
  const l = G.findings(R); assert.deepStrictEqual(l.map(f => [f.id, f.nodes]), [['D1', ['n2']], ['D2', ['n1']]]);
  assert.strictEqual(G.findingProblems({}, l, new Set(['n2'])).length, 1); assert.strictEqual(G.findingProblems({}, l, new Set(['n1'])).length, 0, 'not shown');
  assert.deepStrictEqual(G.findingProblems({ data: { D1: { action: 'corrected' } } }, l, new Set(['n2'])), []);
  assert.match(G.findingProblems({ data: { D9: { action: 'kept' } } }, l, new Set()).join(), /D9 is not/);
});

test('continuity: a left-out step\'s click is found on the same screen, or as the same control on an earlier one', () => {
  const ref = [step('1', 'n1', { on: 1 }), step('2', 'n1', { on: 1, click: 7 }), step('3', 'n2', { on: 1, click: 8 }), step('4', 'n3', { on: 1 })];
  const scr = (...i) => ({ items: i }), R = { screens: new Map([['n1', scr(item('7', { label: 'A' }), item('20', { label: 'Tab' }))], ['n2', scr(item('8', { label: 'Tab' }))], ['n3', scr()]]) };
  assert.deepStrictEqual(G.routes(R, ref, 0, 2).map(x => [x.id, x.same]), [['7', true]]);
  assert.deepStrictEqual(G.routes(R, ref, 1, 3).map(x => [x.id, x.same]), [['20', false]], 'same control, other capture id');
  R.screens.set('n1', scr(item('7', { label: 'A' }))); assert.deepStrictEqual(G.routes(R, ref, 1, 3), [], 'the control is not there');
  assert.deepStrictEqual(G.routes(R, ref, 0, 1), [], 'same screen: nothing to connect');
});
test('continuity: moves and silent paths are counted, with no limit on their length', () => {
  const s = [step('1', 'a', { click: 1 }), step('2', 'b', { type: 'INVISIBLE', click: 1 }), step('3', 'c', { type: 'INVISIBLE', click: 1 }), step('4', 'd', { type: 'INVISIBLE', click: 1 }), step('5', 'e'), step('6', 'f')];
  assert.deepStrictEqual(G.moves(s).map(m => m.click), [true, true, true, true, false]); assert.deepStrictEqual(G.silentRuns(s), [3]);
});

test('review: only what differs from the approved reference', () => {
  const b = step('x', 'n', { on: 1, click: 2 }), own = { title: false, narration: false }, lab = (s, built, hit) => G.label({ base: b, own, ...s }, { ...b, ...built }, hit).change;
  assert.strictEqual(lab({}, {}, false), 'unchanged'); assert.strictEqual(lab({}, {}, true), 'personalized'); assert.strictEqual(lab({ renamed: true }, {}, false), 'personalized');
  assert.strictEqual(lab({ own: { narration: true } }, {}, false), 'adapted'); assert.strictEqual(lab({}, { selector: { nv_id: 9 } }, false), 'adapted');
  assert.strictEqual(lab({}, { beacons: [] }, false), 'adapted'); assert.strictEqual(G.label({}, b, false).change, 'adapted', 'a new step');
});
test('review: steps edited after the build are looked at; a reference has no scope', () => {
  const s = [step('x', 'n'), step('y', 'n')], ch = { steps: [{ id: 'x', change: 'unchanged' }, { id: 'y', change: 'unchanged' }] };
  assert.deepStrictEqual(RV.scope([s[0], { ...s[1], title: 'Edited' }], ch, { steps: s }).map(x => x.change), ['unchanged', 'adapted']);
  assert.deepStrictEqual(RV.scope([step('new', 'n')], ch, { steps: s })[0].change, 'adapted'); assert.strictEqual(RV.scope(s, null, null), null);
});
test('library: demos that match equally are ranked by focus; guides keep their order', () => {
  const e = (kind, id, more) => ({ kind, id, title: 'master data', products: [], capabilities: more });
  const order = k => L.rank([e(k, 'a', ['billing', 'lineage', 'ordering']), e(k, 'b', [])], 'master data').map(x => x.e.id);
  assert.deepStrictEqual(order('demo'), ['b', 'a']); assert.deepStrictEqual(order('guide'), ['a', 'b']);
});
