'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Packed screen store (factory/platform/store.js): lossless save/open/restore, skeleton previews, skeleton-aware pack()
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const ST = require('../platform/store.js'), PACK = require('../platform/pack.js'), T = require('../content/text.js');

const big = c => 'data:image/png;base64,' + Buffer.alloc(900, c).toString('base64');
const css = '<style>' + '.a{color:red}'.repeat(80) + 'body{background:url(' + big(7) + ')}</style>';
const screen = (title, text) => '<!DOCTYPE html><html><head>' + css + '</head><body><h1 title="' + title + '">' + text + '</h1><img src="' + big(3) + '"></body></html>';
const page = (n, html) => '<!DOCTYPE html><title>Capture Preview — ' + n + '</title><script>const DATA = "' + zlib.gzipSync(Buffer.from(html)).toString('base64') + '";</script>';
function fixture() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'store-')), P = path.join(d, 'previews'); fs.mkdirSync(P);
  const H = { n1: screen('Agent', 'Hello Agent'), n2: screen('Other', 'Second screen') };
  for (const [n, h] of Object.entries(H)) fs.writeFileSync(path.join(P, n + '.html'), page(n, h));
  return { d, P, H };
}

test('store: save shares parts, open expands every screen exactly, restore keeps wrapper and content', () => {
  const { d, P, H } = fixture(), S = path.join(d, 'store');
  const r = ST.save(S, ['n1', 'n2'], { previews: P });
  assert.ok(r.parts >= 2 && r.parts <= 4, 'shared style and images are stored once');
  const st = ST.open(S);
  assert.strictEqual(st.html('n1'), H.n1); assert.strictEqual(st.html('n2'), H.n2);
  assert.ok(ST.isSkeleton(st.skeleton('n1')) && st.skeleton('n1').length < H.n1.length / 3);
  const R = path.join(d, 'restored'); ST.restore(S, R);
  for (const n of ['n1', 'n2']) assert.strictEqual(ST.contentHash(path.join(R, n + '.html')), ST.contentHash(path.join(P, n + '.html')));
});

test('store: skeleton preview files expand through readCapture (parts.json pointer) and pack() matches the full screens', () => {
  const { d, P, H } = fixture(), S = path.join(d, 'store'); ST.save(S, ['n1', 'n2'], { previews: P });
  const st = ST.open(S), SK = path.join(d, 'tmp', '_internal', 'previews'); fs.mkdirSync(SK, { recursive: true });
  for (const n of ['n1', 'n2']) fs.writeFileSync(path.join(SK, n + '.html'), st.file(n));
  ST.linkPreviews(SK, [S]);
  assert.strictEqual(T.readCapture(path.join(SK, 'n1.html')).html, H.n1);
  const full = PACK.pack({ n1: zlib.gzipSync(Buffer.from(H.n1)).toString('base64') }), skel = PACK.pack({ n1: st.data('n1') });
  assert.strictEqual(PACK.unpack(skel, 'n1'), PACK.unpack(full, 'n1'));
  assert.deepStrictEqual(skel.uses.n1.sort(), full.uses.n1.sort());
});

test('store: personalizing the skeleton equals personalizing the recorded screen', () => {
  const { d, P, H } = fixture(), S = path.join(d, 'store'); ST.save(S, ['n1'], { previews: P });
  const st = ST.open(S), map = T.compile({ entities: [{ from: 'Agent', to: 'Travel Agency', match: 'words' }] }, 'n1');
  const sk = st.skeleton('n1'), viaSkeleton = ST.expand(ST.HEAD + T.personalize(sk.slice(4), map, 'n1').html);
  assert.strictEqual(viaSkeleton, T.personalize(H.n1, map, 'n1').html);
});

test('store: a packed screen gives the same personalization, entered values and empty picture states as the full one', () => {
  const look = '<style>' + '.a{color:red}'.repeat(80) + 'body:not(:has(#photo)) h1{top:0}</style>', html = '<!DOCTYPE html><html><head>' + look + '</head><body><h1 title="Agent">Hello Agent</h1><div id="photo"><img alt="Pic" src="' + big(3) + '"></div><input aria-label="Search" value="agent"></body></html>';
  const { d, P } = fixture(), I = path.join(d, 'ref', '_internal'); fs.writeFileSync(path.join(P, 'n1.html'), page('n1', html)); ST.packPreviews(I, P);
  const f = path.join(I, 'previews', 'n1.html'), x = T.readPacked(f), all = h => ST.expand(x.head + h);
  assert.ok(x.head && x.html.length < html.length / 2); assert.strictEqual(all(x.html), html);
  const rules = [{ alt: 'Pic', state: 'empty' }], map = T.compile({ entities: [{ from: 'Agent', to: 'Travel Agency' }] }, 'n1');
  const a = T.emptyImages(x.html, rules), b = T.emptyImages(html, rules); assert.strictEqual(all(a.html), b.html); assert.deepStrictEqual([a.emptied, a.cleared], [b.emptied, b.cleared]); assert.notStrictEqual(b.html, html);
  const p = T.personalize(a.html, map, 'n1'), q = T.personalize(b.html, map, 'n1'); assert.strictEqual(all(p.html), q.html); assert.deepStrictEqual(p.hits, q.hits); assert.deepStrictEqual(T.entered(p.html), T.entered(q.html));
});
