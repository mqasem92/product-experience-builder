'use strict';
// The .pxcap provider (factory/capture/pxcap): reading a package safely and writing a valid recording. Synthetic packages only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const P = require('../capture/pxcap/package.js'), { importPackage } = require('../capture/pxcap/import.js'), STORE = require('../platform/store.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pxcap-'));

function zip(entries) {
  const parts = [], dir = []; let at = 0;
  for (const [name, data, o = {}] of entries) {
    const n = Buffer.from(name), z = zlib.deflateRawSync(data), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(z.length, 18); l.writeUInt32LE(data.length, 22); l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(o.size ?? data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(l, n, z); dir.push(c, n); at += 30 + n.length + z.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}
const el = (id, tag, children = [], attrs = {}) => ({ type: 2, tag, attrs: { 'data-capture-id': id, ...attrs }, children }), txt = t => ({ type: 3, text: t });
function make(over = {}) {
  const css = Buffer.from('p{color:red;background:url("asset:~ab~")}'), png = Buffer.from([137, 80, 78, 71]), R = b => P.sha256(b);
  const screen = t => Buffer.from(JSON.stringify({ type: 0, children: [{ type: 1 }, el('1', 'html', [el('2', 'head', [{ ...el('3', 'style'), is_style: true, css: 'cc' }]), el('4', 'body', [el('5', 'p', [txt(t)]), el('6', 'button', [txt('Go')], { onclick: 'bad()', 'data-testid': 'row-Jane Doe', 'data-cy': 'go-button' })])])] }));
  const a = screen('one'), b = screen('two'), vp = { width: 1280, height: 720, dpr: 1 };
  const man = { schema_name: 'pxcap', schema_version: '1.0', recording: { id: 'r', title: 'T', fingerprint: 'f'.repeat(64) }, resources: { ab: { sha256: R(png), file: 'res/' + R(png) + '.png', media_type: 'image/png' }, cc: { sha256: R(css), file: 'res/' + R(css) + '.css', media_type: 'text/css', kind: 'sheet' } }, missing: [], ...over.manifest };
  const visits = over.visits || [{ id: 'v1', state: R(a), kind: 'action', viewport: vp, page: { title: 'P', url: 'https://t.example.com/' }, action: { type: 'click', target: { id: '99', control: '6', rect: [1, 2, 3, 4] } } }, { id: 'v2', state: R(a), kind: 'manual', viewport: vp }, { id: 'v3', state: R(b), kind: 'final', viewport: vp }];
  const f = path.join(tmp(), 'x.pxcap');
  fs.writeFileSync(f, zip([['manifest.json', Buffer.from(JSON.stringify(man))], ['timeline.json', Buffer.from(JSON.stringify({ visits }))], ['states/' + R(a) + '.json', over.tamper ? Buffer.from('{}') : a], ['states/' + R(b) + '.json', b], ['res/' + R(png) + '.png', png], ['res/' + R(css) + '.css', css], ...(over.extra || [])]));
  return f;
}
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
  const ev = { recorded_sequence: [{ node_key: 'n1' }, { node_key: 'n1' }], transitions: [], screens: [{ node_key: 'n1', name: 'Term', items: [{ id: '5', kind: 'text', label: 'Owner' }] }], evidence_fingerprint: 'x' };
  const sig = { visits: [visit, { ...visit, visit: 1, marks: undefined, interaction: { type: 'key', key: 'Enter' } }], runs: [], dialogs: [] };
  const demo = require('../demos/brief.js').render(ev, sig, [], null);
  assert.match(demo, /MARKED BY THE AUTHOR: #5 "Owner Jane Doe": Ask Jane Doe/); assert.match(demo, /No click: the author marked this screen/); assert.match(demo, /another browser tab/);
  const ctx = { dir: 'g', I: 'g', src: { recording: 'r' }, from: 1, to: 2, world: null, maps: [{ private: true, map: { entities: [{ from: 'Jane Doe', to: 'Sam Lee' }] } }] };
  const guide = require('../guides/guide.js').brief(ctx, ev, sig, null);
  assert.match(guide, /MARKED BY THE AUTHOR: #5 "Owner Sam Lee": Ask Sam Lee/); assert.match(guide, /the whole screen: All of it/); assert.match(guide, /Done with: key Enter/); assert.doesNotMatch(guide, /Jane/);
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
  fs.mkdirSync(path.join(rec, '_internal/previews'), { recursive: true }); put(path.join(intel, 'product-docs.md'), {});
  put(path.join(intel, 'evidence.json'), { source_flow_id: 'f', evidence_fingerprint: 'e', recorded_sequence: N.map((n, run) => ({ run, node_key: n })), screens: N.map(n => ({ node_key: n, name: n, viewport: { width: 1728, height: 929 }, items: [item] })), transitions: [{ from_run: 0, to_run: 1, candidates: [] }] });
  put(path.join(intel, 'story.json'), { schema_name: 'reference-story', evidence_fingerprint: 'e', title: 'T', chapters: [{ id: 'c', title: 'C', steps: N.map((id, visit) => ({ id, visit, type: 'MODAL', title: id, narration: ['Words here.'] })) }] });
  const check = (marks, intent) => {
    put(path.join(rec, '_internal/flow.json'), { id: 'f', steps: [{ node_key: 'a' }, { node_key: 'b', ...(marks ? { marks } : {}) }] });
    put(path.join(intel, 'knowledge.json'), { schema_name: 'reference-knowledge', evidence_fingerprint: 'e', visits: N.map((n, visit) => ({ visit, purpose: 'p', treatment: 'explain', ...(visit && intent ? { intent } : {}) })) });
    const r = spawnSync(process.execPath, [path.join(__dirname, '../evidence/generate.js'), '--input', rec, '--intel', intel, '--output', path.join(root, 'out'), '--check'], { encoding: 'utf8' }); assert.strictEqual(r.status, 0, r.stderr); return r.stdout + r.stderr; };
  try {
    assert.doesNotMatch(check(), /author marked/);
    assert.match(check([{ id: '12', label: 'P', note: 'The point' }, { id: null, note: '' }]), /visit 1: the author marked #12 "P": The point; the whole screen/);
    assert.doesNotMatch(check([{ id: '12', label: 'P' }], 'Left out: the next screen says it better.'), /author marked/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
