'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// The .pxcap provider (factory/capture/pxcap): reading a package safely and writing a valid recording. Synthetic packages only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const P = require('../capture/pxcap/package.js'), { importPackage } = require('../capture/pxcap/import.js'), { zip, el, txt, make } = require('./package.js'), STORE = require('../platform/store.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pxcap-'));

const run = (o, id = 'x') => importPackage({ input: make(o), output: tmp(), id });

test('pxcap: a package becomes a valid recording: one step per visit, the action as its target, no scripts', () => {
  const r = run(), flow = JSON.parse(fs.readFileSync(path.join(r.dir, '_internal/flow.json'), 'utf8'));
  assert.deepStrictEqual(require('../capture/recording.js').validate(r.dir).E, []);
  assert.strictEqual(new Set(flow.steps.map(s => s.node_key)).size, 3);
  assert.deepStrictEqual(flow.steps.map(s => s.selector && s.selector.nv_id), ['6', null, null]);
  const html = STORE.readScreen(path.join(r.dir, '_internal/previews', flow.steps[0].node_key + '.html')).html;
  assert.match(html, /background:url\("data:image\/png;base64,/); assert.doesNotMatch(html, /onclick|asset:|Jane Doe/); assert.match(html, /data-cy="go-button"/);
  assert.ok(STORE.independent(path.join(r.dir, '_internal')));
});

test('pxcap: unsafe, damaged or newer packages are refused and leave nothing behind', () => {
  const refused = (o, re) => { const out = tmp(); assert.throws(() => importPackage({ input: make(o), output: out, id: 'x' }), re); assert.deepStrictEqual(fs.readdirSync(out), []); };
  refused({ manifest: { schema_version: '2.0' } }, /not supported/);
  refused({ tamper: true }, /does not match its hash/);
  refused({ visits: [{ id: '../x', state: 'a'.repeat(64), viewport: { width: 1, height: 1 } }] }, /unique id/);
  refused({ extra: [['intent.json', Buffer.from('{}'), { size: 5e9 % 2 ** 32 }]] }, /too large/);
  assert.throws(() => P.readZip(Buffer.from('not a zip, only some text to read')), /not a ZIP/);
  assert.deepStrictEqual([...P.readZip(fs.readFileSync(make({ extra: [['../evil.js', Buffer.from('x')]] }))).keys()].filter(k => /evil/.test(k)), []);
  const out = tmp(); fs.mkdirSync(path.join(out, 'x')); assert.throws(() => importPackage({ input: make(), output: out, id: 'x' }), /exists/); assert.ok(fs.existsSync(path.join(out, 'x')), 'an existing recording is untouched');
});

test('pxcap: what the recorder observed and the author marked stay with their step; scroll positions are kept', () => {
  const g = make(), vs = P.open(g).visits;
  vs[0].observed = { navigation: 'tab' }; vs[2].observed = { changes: [{ field: '5', label: 'Name', kind: 'text', before: '', after: 'one two' }, { field: '6', label: 'Pin', redacted: true }] }; vs[2].resumed = true;
  const intent = m => ['intent.json', Buffer.from(JSON.stringify({ marks: m }))];
  const steps = o => JSON.parse(fs.readFileSync(path.join(run({ visits: vs, ...o }).dir, '_internal/flow.json'), 'utf8')).steps;
  const s = steps({ extra: [intent([{ id: 'm1', visit: 'v2', scope: 'element', target: { id: '5', name: 'Text' }, note: 'Why it matters' }, { id: 'm2', visit: 'v2', scope: 'screen', note: 'All' }, { id: 'm3', visit: 'v9', scope: 'screen' }])] });
  assert.deepStrictEqual(s[0].beacons.map(b => [b.selector.nv_id, b.actions]), [['6', [{ type: 'next' }]]]);
  assert.deepStrictEqual(s[0].interaction, { type: 'click', arrived: 'tab' });
  assert.deepStrictEqual(s[1].interaction, { reason: 'manual' });
  assert.deepStrictEqual(s[2].interaction, { reason: 'final', gap: true, changes: [{ id: '5', label: 'Name', kind: 'text', value: 'one two' }, { id: '6', label: 'Pin', kind: '', redacted: true }] });
  assert.deepStrictEqual(s[1].marks, [{ id: '5', scope: 'element', label: 'Text', note: 'Why it matters' }, { id: null, scope: 'screen', label: '', note: 'All' }]);
  assert.strictEqual(s[0].marks, undefined);
  const x = P.expand({ type: 0, children: [el('1', 'html', [], { 'data-pxc-scroll': '0,40' })] }, () => null);
  assert.strictEqual(x.dom.children[0].attrs['data-capture-scroll'], '0,40');
});

test('pxcap: a file that was not captured is a warning, not an error', () => {
  const r = run({ manifest: { resources: {}, missing: [{ key: 'cc', reason: 'HTTP 404' }] } });
  assert.match(r.warnings.join(' '), /1 files could not be captured/);
});

test('the author\'s marks and recorded keys reach both authoring briefs; private names in notes are replaced', () => {
  const visit = { visit: 0, node: 'n1', name: 'Term', url: '/t', dialog: { now: null, next: null }, breadcrumb: [], recorded: null, anchor: null, suggest: null, entered: [], newText: [], selectedNew: [], preselected: [], hint: 'result', why: 'the author marked this screen', inferred: [], sections: [], interaction: { reason: 'moment', arrived: 'tab' }, marks: [{ id: '5', label: 'Owner Jane Doe', note: 'Ask Jane Doe' }, { id: null, label: '', note: 'All of it' }] };
  const ev = { recorded_sequence: [{ node_key: 'n1' }, { node_key: 'n1' }], transitions: [], screens: [{ node_key: 'n1', name: 'Term', items: [{ id: '5', kind: 'text', label: 'Owner', reach: 'scroll', detail: 'Owner Jane Doe 42' }] }], evidence_fingerprint: 'x' };
  const sig = { visits: [visit, { ...visit, visit: 1, marks: undefined, interaction: { type: 'key', key: 'Enter' } }], runs: [], dialogs: [] };
  const demo = require('../demos/brief.js').render(ev, sig, [], null);
  assert.match(demo, /MARKED BY THE AUTHOR: #5 "Owner Jane Doe": Ask Jane Doe \(below the visible area and reachable: the player scrolls to it.*its content: "Owner Jane Doe 42"/); assert.match(demo, /No click: the author marked this screen/); assert.match(demo, /another browser tab/);
  const ctx = { dir: 'g', I: 'g', src: { recording: 'r' }, from: 1, to: 2, world: null, maps: [{ private: true, map: { entities: [{ from: 'Jane Doe', to: 'Sam Lee' }] } }] };
  const guide = require('../guides/guide.js').brief(ctx, ev, sig, null);
  assert.match(guide, /MARKED BY THE AUTHOR: #5 "Owner Sam Lee": Ask Sam Lee \(below the visible area.*its content: "Owner Sam Lee 42" \(GUIDING-62\)/); assert.match(guide, /the whole screen: All of it/); assert.match(guide, /Done with: key Enter/); assert.doesNotMatch(guide, /Jane/);
});

test('guide check: a value the author replaced is not taught; two fields with the same value each get their own choice', () => {
  const { enteredValues } = require('../guides/guide.js'), visit = (n, ...entered) => ({ visit: n, entered });
  const V = [visit(1, { field: 'Name', value: 'asdf' }), visit(2, { field: 'Name', value: 'x' }), visit(3, { field: 'Alias', value: 'x' }), visit(4, { field: 'Code', value: 'kept' })];
  const out = enteredValues(V, [{ visit: 1, how: 'incidental: typed and corrected' }, { visit: 4, how: 'action' }], [{ field: 'Name', recorded: 'x', chosen: 'Customer' }, { field: 'Alias', recorded: 'x', chosen: 'Client' }]);
  assert.deepStrictEqual(out.map(o => [o.x.visit, o.want]), [[2, 'Customer'], [3, 'Client'], [4, 'kept']]);
});

test('author intent: a marked screen asks the plan what it means; unmarked recordings ask nothing', () => {
  const { spawnSync } = require('child_process'), root = tmp(), rec = path.join(root, 'rec'), intel = path.join(root, 'out', '_internal', 'intelligence');
  const put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(x)); };
  const item = { id: '12', kind: 'section', label: 'P', rect: { x: 0, y: 0, w: 600, h: 400 } }, N = ['a', 'b'];
  const far = { id: '14', kind: 'element', label: 'F1 Score', rect: { x: 0, y: 1200, w: 200, h: 150 }, reach: 'scroll' }, gone = { id: '15', kind: 'hidden', label: 'H', rect: { x: 0, y: 0, w: 9, h: 9 } };
  fs.mkdirSync(path.join(rec, '_internal/previews'), { recursive: true }); put(path.join(intel, 'product-docs.md'), {});
  put(path.join(intel, 'evidence.json'), { source_flow_id: 'f', evidence_fingerprint: 'e', recorded_sequence: N.map((n, run) => ({ run, node_key: n })), screens: N.map(n => ({ node_key: n, name: n, viewport: { width: 1728, height: 929 }, items: [item, far, gone] })), transitions: [{ from_run: 0, to_run: 1, candidates: [] }] });
  const check = (marks, intent, lit) => {
    put(path.join(intel, 'story.json'), { schema_name: 'reference-story', evidence_fingerprint: 'e', title: 'T', chapters: [{ id: 'c', title: 'C', steps: [{ id: 'a', visit: 0, type: 'MODAL', title: 'a', narration: ['Words here.'] }, ...(lit ? [{ id: 't', visit: 1, type: 'TOOLTIP', title: 't', narration: ['Words here.'], explain: lit }] : []), { id: 'b', visit: 1, type: 'MODAL', title: 'b', narration: ['Words here.'] }] }] });
    put(path.join(rec, '_internal/flow.json'), { id: 'f', steps: [{ node_key: 'a' }, { node_key: 'b', ...(marks ? { marks } : {}) }] });
    put(path.join(intel, 'knowledge.json'), { schema_name: 'reference-knowledge', evidence_fingerprint: 'e', visits: N.map((n, visit) => ({ visit, purpose: 'p', treatment: 'explain', ...(visit && intent ? { intent } : {}) })) });
    const r = spawnSync(process.execPath, [path.join(__dirname, '../evidence/generate.js'), '--input', rec, '--intel', intel, '--output', path.join(root, 'out'), '--check'], { encoding: 'utf8' }); assert.strictEqual(r.status, 0, r.stderr); return r.stdout + r.stderr; };
  try {
    assert.doesNotMatch(check(), /author marked/);
    assert.match(check([{ id: '12', label: 'P', note: 'The point' }, { id: null, note: '' }]), /visit 1: the author marked #12 "P": The point; the whole screen/);
    assert.doesNotMatch(check([{ id: '12', label: 'P' }], 'Highlighted.', '#12'), /author marked/);
    // a reachable mark that no step highlights needs a reason, whatever the plan says; off screen is not one; an unreachable mark does not
    const left = check([{ id: '14', label: 'F1 Score' }, { id: '15', label: 'H' }], 'Left out: the visible metrics stand for it.', '#12');
    assert.doesNotMatch(left, /does not say how/); assert.match(left, /#14 "F1 Score" \(reachable by scrolling\) and no step highlights it or its own area/); assert.doesNotMatch(left, /#15/);
    assert.doesNotMatch(check([{ id: '14', label: 'F1 Score' }], 'Highlighted; the player scrolls to it.', '#14'), /author marked/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('author marks: where each one is, and how highlights use it (direct, its own area, a later capture of the page, its click)', () => {
  const C = require('../evidence/lookup.js'), it = (id, x, y, w, h, o = {}) => ({ id, kind: 'section', label: id, rect: { x, y, w, h }, ...o });
  const sc = { viewport: { width: 1000, height: 800 }, items: [it('m', 100, 100, 200, 100), it('box', 90, 90, 220, 120), it('page', 0, 0, 1000, 3000), it('line', 120, 120, 100, 16), it('far', 0, 1200, 200, 150, { reach: 'scroll', kind: 'element', detail: 'F1 Score 90.32%' }), it('part', 0, 500, 900, 900, { reach: 'partial', kind: 'element', detail: 'Model Properties Purpose' }), { id: 'h', kind: 'hidden', label: '', rect: { x: 0, y: 0, w: 5, h: 5 } }] };
  const m = id => ({ id, label: id });
  assert.deepStrictEqual(['m', 'far', 'part', 'h', 'zz'].map(id => C.markReach(sc.items.find(i => i.id === id))), ['visible', 'scroll', 'partial', 'hidden', null]);
  assert.strictEqual(C.markUse(m('m'), ['#m'], [], sc), 'direct');
  assert.strictEqual(C.markUse(m('m'), ['box'], [], sc), 'region');                 // an area of about its size that holds it
  assert.strictEqual(C.markUse(m('m'), ['page'], [], sc), null);                    // the whole page is not its own area
  assert.strictEqual(C.markUse(m('line'), ['m'], [], sc), 'region');                // a marked line in a compact section
  assert.strictEqual(C.markUse(m('far'), ['m', 'box'], [], sc), null);              // a neighbour on screen does not stand for an off-screen mark
  assert.strictEqual(C.markUse(m('m'), [], ['box'], sc), 'click');
  assert.strictEqual(C.markUse(m('m'), [], [], sc, [{ screen: { viewport: sc.viewport, items: [it('m2', 100, 100, 200, 100)] }, ids: ['m2'] }]), 'region');
  assert.strictEqual(C.markUse({ id: null }, ['m'], [], sc), 'screen');
  assert.match(C.markLine(m('far'), sc.items.find(i => i.id === 'far')), /below the visible area and reachable: the player scrolls to it.*its content: "F1 Score 90.32%"/);
  assert.match(C.markLine(m('part'), sc.items.find(i => i.id === 'part')), /partly visible: highlight it here/);
  assert.match(C.markLine(m('h'), sc.items.find(i => i.id === 'h')), /not reachable on this screen/);
  assert.doesNotMatch(C.markLine(m('m'), sc.items.find(i => i.id === 'm')), /\(|content/);
  // the review lists every mark with how the steps use it (REVIEW-11)
  const steps = [{ node_key: 'n', appearance: 'TOOLTIP', selector: { nv_id: 'box' } }, { node_key: 'n', appearance: 'INVISIBLE', beacons: [{ selector: { nv_id: 'h' } }] }];
  const rep = require('../demos/review.js').markReport([{ node_key: 'n', intent: 'Why', marks: [m('m'), m('far'), m('part'), m('h')] }, { node_key: 'gone', marks: [m('x')] }], steps, { screens: [{ node_key: 'n', url_path: '/a', ...sc }] });
  assert.match(rep, /- Step 1, 2 → Why/); assert.match(rep, /#m "m": highlighted through its own area/); assert.match(rep, /#far "far" \[reachable by scrolling\]: NOT HIGHLIGHTED/);
  assert.match(rep, /#part "part" \[partly visible\]: NOT HIGHLIGHTED/); assert.match(rep, /#h "h" \[not reachable here\]: its click is shown/); assert.match(rep, /- Not shown\n  - #x "x": NOT SHOWN/);
});

test('preview: a web font whose family no style on the screen names is left out; used and unreadable faces stay (large captures)', () => {
  const { buildPreviewHTML } = require('../capture/preview.js'), font = n => ({ hash: n.repeat(64), mimeType: 'font/woff2', ext: 'woff2', buf: Buffer.from('FONT-' + n) });
  const fonts = ['a', 'b', 'c'].map(font), store = { byUrl: new Map(), byHash: new Map(fonts.map(f => [f.hash, f])) };
  const css = '@font-face{font-family:"Used Sans";src:url("asset:' + fonts[0].hash + '")}@font-face{font-family:"Never Used";src:url("asset:' + fonts[1].hash + '")}'
    + '@font-face{font-family:"\\5b8b\\4f53";src:url("asset:' + fonts[2].hash + '")}@font-face{font-family:"Local Only";src:local("Arial")}';
  const dom = { type: 0, children: [el('1', 'html', [el('2', 'head', [{ ...el('3', 'style', [txt(css)]), is_style: true }]), el('4', 'body', [el('5', 'p', [txt('x')], { style: "font-family:'used sans', serif" })])])] };
  const page = buildPreviewHTML({ node_key: 'n', viewport: { width: 10, height: 10 }, dom, asset_hashes: fonts.map(f => f.hash) }, store);
  const html = zlib.gunzipSync(Buffer.from(page.match(/const DATA = "([^"]*)"/)[1], 'base64')).toString('utf8'), b64 = n => Buffer.from('FONT-' + n).toString('base64');
  assert.ok(html.includes(b64('a')), 'a family named by a style is kept (names compare without case)');
  assert.ok(!html.includes(b64('b')), 'a family named nowhere is left out');
  assert.ok(html.includes(b64('c')), 'a family written with CSS escapes is kept');
  assert.match(html, /Local Only/); assert.match(html, /unused font left out/);
  assert.match(page, /3\/3 assets|const resolved = 3/, 'the left-out file still counts as captured');
});
