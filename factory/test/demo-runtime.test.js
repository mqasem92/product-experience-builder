'use strict';
// The Presales Demo's presentation model (runtime/player/demo-stops.js) and its built parts: flows of different shapes, no product.
const test = require('node:test'), assert = require('node:assert'), zlib = require('zlib');
const { demoStops } = require('../runtime/player/demo-stops.js');
const DP = require('../runtime/player/demo-parts.js'), CORE = require('../runtime/player/core.js');

const text = t => [{ content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] }) }];
let no = 0;
const step = (node, type, o = {}) => ({ id: 's' + (++no), node_key: node, appearance: type, title: 'T', narration: o.words === false ? [] : text('Words.'),
  selector: o.on ? { nv_id: o.on } : null, beacons: o.act ? [{ selector: { nv_id: o.act }, actions: [o.action || { type: 'next' }], hide_beacon: !!o.hidden }] : [] });
const shape = st => st.map(s => (s.kind || '-') + ':' + s.points.map(p => p.i + (p.words ? '' : '~') + (p.on ? '@' + p.on : '')).join(',') + (s.acts.length ? '>' + s.acts.map(a => a.id).join() : ''));

test('demo stops: every step is exactly one point of one stop, in order', () => {
  const flow = [step('a', 'MODAL'), step('a', 'TOOLTIP', { on: 1 }), step('a', 'TOOLTIP', { on: 2, act: 9 }), step('b', 'INVISIBLE', { act: 5, words: false }), step('c', 'MODAL'), step('c', 'TOOLTIP', { on: 3 }), step('d', 'MODAL')];
  const st = demoStops(flow, [{ title: 'A', start: 0 }, { title: 'B', start: 4 }]);
  assert.deepStrictEqual(shape(st), ['open:0', '-:1@1,2@2>9', '-:3~>5', '-:4,5@3', 'close:6']);   // a message in the middle is a card without a pointer
  assert.deepStrictEqual(st.flatMap(s => s.points.map(p => p.i)), flow.map((_, i) => i));
  assert.deepStrictEqual(st.map(s => s.c), [0, 0, 0, 1, 1]);
});
test('demo stops: a click ends a stop, so does a chapter, also on the same screen', () => {
  assert.deepStrictEqual(shape(demoStops([step('a', 'TOOLTIP', { on: 1, act: 4 }), step('a', 'TOOLTIP', { on: 2 }), step('a', 'TOOLTIP', { on: 3 })], [{ title: 'A', start: 0 }, { title: 'B', start: 2 }])), ['-:0@1>4', '-:1@2', '-:2@3']);
});
test('demo stops: no opening, no completion, no click, no chapter, one step', () => {
  assert.deepStrictEqual(shape(demoStops([step('a', 'TOOLTIP', { on: 1 }), step('b', 'INVISIBLE')], [])), ['-:0@1', '-:1~']);
  assert.deepStrictEqual(shape(demoStops([step('a', 'MODAL')], [])), ['open:0']);
  assert.deepStrictEqual(demoStops([], []), []);
});
test('demo stops: click actions keep their meaning', () => {
  const [s] = demoStops([step('a', 'TOOLTIP', { on: 1, act: 4, action: { type: 'go-to-step', target_step_id: 'x' }, hidden: true })], []);
  assert.deepStrictEqual(s.acts, [{ id: '4', type: 'go-to-step', to: 'x', hidden: true }]);
});
test('demo entries: a value that appears in the clicked field on the next screen is typed there', () => {
  const gz = h => zlib.gzipSync(h).toString('base64'), page = v => '<html><body><input data-capture-id="7" value="' + v + '"><p>text</p></body></html>';
  const flow = { steps: [step('a', 'TOOLTIP', { act: 7 }), step('b', 'TOOLTIP', { act: 8 }), step('c', 'TOOLTIP')] };
  const inputs = DP.typedInputs(flow, { a: gz(page('')), b: gz(page('sales')), c: gz(page('sales')) });
  assert.deepStrictEqual(inputs, [{ from: 'a', to: 'b', id: '7', text: 'sales' }]);
  assert.deepStrictEqual(demoStops(flow.steps, [], inputs).map(s => s.type), [null, { id: '7', text: 'sales' }, null]);
  assert.deepStrictEqual(DP.typedInputs(flow, { a: gz(page('sales')), b: gz(page('sales')), c: gz(page('')) }), []);
});
test('templates: one for demos, the Coach for guides; neither carries the other', () => {
  assert.deepStrictEqual(Object.keys(CORE.loadThemes('demo')), [DP.THEME]);
  assert.deepStrictEqual(Object.keys(CORE.loadThemes('guide')), ['coach']);
  const p = DP.demoParts({ flow: { steps: [] }, captureData: {} });
  assert.ok(!/GuideRuntime|GUIDE_/.test(p.extraJs) && /"guides":\[\]/.test(p.extraJs));   // related guides: ready, and off until they exist
});
