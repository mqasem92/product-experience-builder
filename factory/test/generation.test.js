'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Reference generation, what is reused and what is not: review pictures (demos/review.js), packed screens (platform/store.js),
// name masking (runtime/inputs.js), and the library metadata the author writes. No browser; synthetic content.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const RV = require('../demos/review.js'), ST = require('../platform/store.js'), IN = require('../runtime/inputs.js'), L = require('../library/library.js'), PATHS = require('../platform/paths.js');

const text = t => [{ content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] }) }];
const step = (node, o = {}) => ({ id: o.id || node, node_key: node, appearance: o.type || 'TOOLTIP', title: o.title || 'T', narration: text(o.words || 'Words.'), selector: o.on ? { nv_id: o.on } : null, beacons: o.act ? [{ selector: { nv_id: o.act }, actions: [{ type: 'next' }] }] : [] });
const built = () => ({ shell: 'player', DEMO_TITLE: 'D', DEMO_DATA: { inputs: [], guides: [] }, VIEWPORTS: {}, CAPTURES: { a: 'A', b: 'B', c: 'C', d: 'D' },
  CHAPTERS: [{ title: 'One', start: 0 }, { title: 'Two', start: 3 }],
  FLOW: { steps: [step('a', { type: 'MODAL', id: 's1' }), step('a', { on: 1, act: 2 }), step('b', { on: 3 }), step('c', { on: 4, id: 's4' }), step('c', { on: 5, act: 6 }), step('d', { type: 'MODAL' })] } });
const changed = f => { const a = built(), b = built(); f(b); const x = RV.stepKeys(a, 'v'), y = RV.stepKeys(b, 'v'); return y.map((k, i) => k === x[i] ? 0 : i + 1).filter(Boolean); };

test('review pictures: a change pictures the steps it can show on again, and no others', () => {
  assert.deepStrictEqual(changed(() => {}), []);
  assert.deepStrictEqual(changed(b => { b.FLOW.steps[2].narration = text('Other.'); }), [3]);
  assert.deepStrictEqual(changed(b => { b.FLOW.steps[2].selector = { nv_id: 9 }; }), [3]);
  assert.deepStrictEqual(changed(b => { b.FLOW.steps[4].title = 'New'; }), [4, 5], 'the explanations of one screen are one stop');
  assert.deepStrictEqual(changed(b => { b.CAPTURES.b = 'B2'; }), [3], 'the screen itself changed');
  assert.deepStrictEqual(changed(b => { b.VIEWPORTS.b = { width: 1 }; }), [3]);
});
test('check: a step is walked again only when something it depends on changed; the journey only when its inputs changed', () => {
  const B = require('../runtime/built.js'), keys = f => { const b = built(); f(b); return B.stepKeys(b, [1512, 860]); }, base = keys(() => {});
  const diff = f => keys(f).map((k, i) => k === base[i] ? 0 : i + 1).filter(Boolean), jk = f => { const b = built(); f(b); return B.journeyKey(b, [1512, 860]); }, j0 = jk(() => {});
  assert.deepStrictEqual(diff(b => { b.FLOW.steps[2].narration = text('Other.'); }), [3]);
  assert.notStrictEqual(B.stepKeys(built(), [1512, 860])[0], B.stepKeys(built(), [1536, 760])[0], 'the window is part of the key');
  assert.strictEqual(jk(b => { b.FLOW.steps[2].narration = text('Other.'); b.FLOW.steps[2].title = 'New'; }), j0, 'words do not change the journey');
  for (const f of [b => { b.shell = 'new'; }, b => { b.CAPTURES.c = 'C2'; }, b => { b.FLOW.steps[2].selector = { nv_id: 9 }; }, b => { b.CHAPTERS[1].start = 2; }, b => { b.FLOW.settings = { x: 1 }; }, b => { b.FLOW.steps[1].beacons = []; }]) assert.notStrictEqual(jk(f), j0);
});
test('review pictures: what every picture shows changes all of them', () => {
  const all = [1, 2, 3, 4, 5, 6];
  assert.deepStrictEqual(changed(b => { b.shell = 'new player'; }), all);
  assert.deepStrictEqual(changed(b => { b.CHAPTERS[1].start = 2; }), all, 'the Ring shows the chapters');
  assert.deepStrictEqual(changed(b => { b.FLOW.steps.splice(2, 0, step('b')); }).slice(0, 6), all, 'and the step numbers');
});
test('review pictures: a chapter title shows on its first step, after the opening, and on the opening and completion pages', () => {
  assert.deepStrictEqual(changed(b => { b.CHAPTERS[0].title = 'New'; }), [1, 2, 4, 6]);   // step 4: the title it gives way from
  assert.deepStrictEqual(changed(b => { b.CHAPTERS[1].title = 'New'; }), [1, 4, 6]);
});
test('review pictures: a value typed live belongs to the step that shows it', () => {
  assert.deepStrictEqual(changed(b => { b.DEMO_DATA.inputs.push({ from: 'a', to: 'b', id: '2', text: 'x' }); }), [3]);
});
test('review pictures: the content of a built page is read from the page; a page without it is refused', () => {
  const html = '<title>X</title><meta name="demo-source" content="a; edits revision 1">\nconst FLOW      = {"steps":[]};\nconst CAPTURES  = {};\nconst CAPTURE_PARTS = {};\nconst VIEWPORTS = {};\nconst CHAPTERS  = [];\nconst DEMO_TITLE = "X";\nconst DEMO_DATA = {"inputs":[],"guides":[]};\nplayer();';
  const b = RV.readBuilt(html);
  assert.deepStrictEqual([b.FLOW, b.DEMO_TITLE, /player\(\)/.test(b.shell), /FLOW|revision|"X"/.test(b.shell)], [{ steps: [] }, 'X', true, false]);
  assert.strictEqual(RV.readBuilt(html.replace('revision 1', 'revision 2')).shell, b.shell);
  assert.throws(() => RV.readBuilt(html.replace(/const DEMO_DATA.*/, '')), /rebuild/);
});
test('review: the areas a highlight can use, by their visible share', () => {
  const it = (id, kind, x, y, w, h, o = {}) => ({ id, kind, label: id, rect: { x, y, w, h }, ...o });
  const a = RV.areas({ viewport: { width: 1000, height: 1000 }, items: [it('half', 'section', 0, 0, 1000, 500), it('out', 'section', 0, 900, 1000, 1000), it('far', 'section', 0, 2000, 100, 100), it('r', 'row', 0, 0, 1000, 20), it('b', 'button', 0, 0, 500, 500), it('later', 'table', 0, 0, 900, 900, { reach: 'scroll' })] });
  assert.deepStrictEqual(a.map(x => x.id + ' ' + x.pct), ['half 50', 'out 10', 'r 2']);
});

const big = c => 'data:image/png;base64,' + Buffer.alloc(900, c).toString('base64');
const gz = h => zlib.gzipSync(Buffer.from(h)).toString('base64'), page = h => '<!DOCTYPE html><script>const DATA = "' + gz(h) + '";</script>';
const screen = t => '<!DOCTYPE html><html><head><style>' + '.a{color:red}'.repeat(80) + '</style></head><body><h1 data-capture-id="1">' + t + '</h1><img src="' + big(3) + '"></body></html>';
function folder() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-')), src = path.join(d, 'src', 'previews'), I = path.join(d, 'ref', '_internal');
  fs.mkdirSync(src, { recursive: true }); fs.mkdirSync(I, { recursive: true });
  for (const n of ['n1', 'n2']) fs.writeFileSync(path.join(src, n + '.html'), page(screen('Pat Doe ' + n)));
  return { d, src, I, html: n => ST.readScreen(path.join(I, 'previews', n + '.html')).html };
}
test('packed screens: unchanged ones are kept, a changed or damaged one is packed again', t => {
  const { d, src, I, html } = folder(); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  assert.ok(!ST.packPreviews(I, src).reused);
  assert.ok(ST.packPreviews(I, src).reused);
  fs.writeFileSync(path.join(src, 'n2.html'), page(screen('Other')));
  assert.ok(!ST.packPreviews(I, src).reused); assert.strictEqual(html('n2'), screen('Other'));
  fs.rmSync(path.join(I, 'screens', 'parts', fs.readdirSync(path.join(I, 'screens', 'parts'))[0]));
  assert.ok(!ST.packPreviews(I, src).reused, 'a missing part');
  fs.writeFileSync(path.join(I, 'previews', 'n1.html'), 'damaged');
  assert.ok(!ST.packPreviews(I, src).reused, 'a damaged screen'); assert.strictEqual(html('n1'), screen('Pat Doe n1'));
});
test('name masking: the same result from the cache, and a new one when the map or the screen changes', t => {
  const { d, src, I } = folder(), dir = path.dirname(I); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  ST.packPreviews(I, src);
  fs.writeFileSync(path.join(I, 'flow.json'), JSON.stringify({ steps: [{ node_key: 'n1' }, { node_key: 'n2' }] }));
  fs.writeFileSync(path.join(I, 'captures-manifest.json'), JSON.stringify({ captures: ['n1', 'n2'].map(n => ({ node_key: n })) }));
  const map = to => fs.writeFileSync(path.join(I, 'content-map.json'), JSON.stringify({ entities: [{ from: 'Pat Doe', to, match: 'words' }] }));
  const shown = () => { const x = IN.loadInputs(dir).captureData, h = zlib.gunzipSync(Buffer.from(x.n1, 'base64')).toString('utf8'); return ST.isSkeleton(h) ? ST.expand(h) : h; };
  map('Alex Roe'); const first = shown();
  assert.strictEqual(first, screen('Alex Roe n1')); assert.strictEqual(shown(), first);
  map('Sam Poe'); assert.strictEqual(shown(), screen('Sam Poe n1'));
  fs.writeFileSync(path.join(src, 'n1.html'), page(screen('Pat Doe again'))); ST.packPreviews(I, src);
  assert.strictEqual(shown(), screen('Sam Poe again'));
  fs.rmSync(PATHS.cache('pack'), { recursive: true, force: true, maxRetries: 10, retryDelay: 20 });   // other test files use the same folder
  assert.strictEqual(shown(), screen('Sam Poe again'), 'after the cached parts were cleared');
});
test('library metadata: what the author wrote is stamped by the generation; a stamped one is left alone', t => {
  const dir = PATHS.references('demos', 'ref-gen'), I = PATHS.internal(dir); fs.mkdirSync(path.join(I, 'intelligence'), { recursive: true });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(I, 'flow.json'), JSON.stringify({ title: 'T', steps: [{ id: 's', node_key: 'a' }] }));
  const know = s => fs.writeFileSync(path.join(I, 'intelligence', 'reference-knowledge.json'), JSON.stringify({ scenario: { summary: s }, products: [], capabilities: [] }));
  const f = path.join(I, 'library.json'), read = () => JSON.parse(fs.readFileSync(f, 'utf8')), log = console.log, said = []; console.log = x => said.push(x); t.after(() => { console.log = log; });
  know('one'); fs.writeFileSync(f, JSON.stringify({ schema_name: 'library-meta', summary: 's', products: ['p'], capabilities: ['c'] }));
  L.note(PATHS.store(dir)); assert.ok(!read().basis); assert.match(said.join('\n'), /also_known_as/);
  fs.writeFileSync(f, JSON.stringify({ schema_name: 'library-meta', summary: 's', products: ['p'], capabilities: ['c'], also_known_as: [] }));
  L.note(PATHS.store(dir)); const b = read().basis; assert.ok(b); assert.match(said.pop(), /current/);
  know('two'); L.note(PATHS.store(dir)); assert.strictEqual(read().basis, b, 'never re-stamped silently'); assert.match(said.pop(), /stale.*refresh/);
});
