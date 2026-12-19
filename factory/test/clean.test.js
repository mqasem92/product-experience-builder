'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// What a deliverable must not carry inside (content/clean.js). Synthetic data only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const C = require('../content/clean.js');
const gz = s => zlib.gzipSync(Buffer.from(s)).toString('base64');
const hide = s => s + ' { display: none !important; }';
const ads = Array.from({ length: 40 }, (_, i) => hide('a[href^="https://ad' + i + '.bad.test/x?a=1"], .ad-slot-' + i + ':not(.ok, [x="y"])')).join('\n');
const png = 'data:image/png;base64,' + (() => { const b = Buffer.alloc(40); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(344, 16); b.writeUInt32BE(170, 20); return b.toString('base64'); })();

test('clean: a filter sheet loses the rules that cannot match, and keeps one that may', () => {
  const r = C.screen('<html><style data-capture-id="9">' + ads + '\n' + hide('.banner, .absent') + '\n' + hide('ytd-thing') + '</style><p class="banner">x</p></html>');
  assert.ok(!/bad\.test|ad-slot|absent|ytd-thing/.test(r), r);
  assert.ok(r.includes('.banner { display: none !important; }') && r.includes('data-capture-id="9"'));
});
test('clean: a product stylesheet that also styles is not a filter sheet', () => {
  const css = ads + '\n.card { color: red; }', h = '<style>' + css + '</style><p>x</p>';
  assert.strictEqual(C.screen(h), h);
});
test('clean: addresses in markup go; visible text, tooltips, namespaces and embedded data stay', () => {
  const r = C.screen('<base href="https://c.rec.test"><a href="https://int.corp.test/asset/1?x=2" title="see https://shown.test/a">https://shown.test/b</a><iframe nv_src="//int.corp.test/y"></iframe>' +
    '<svg xmlns="http://www.w3.org/2000/svg"></svg><img src="https://c.rec.test/aGk"><img src="' + png + '"><input type="hidden" value="https://int.corp.test"><input value="https://typed.test"><b data-x="{&quot;u&quot;:&quot;https://int.corp.test/z&quot;}"></b>' +
    '<i style="background:url(&quot;https://int.corp.test/p.png&quot;)"></i><style>.a{background:url(https://int.corp.test/q.png)} /* see https://jira.corp.test/1 */ /*! MIT https://lib.test */</style>');
  assert.ok(!/corp\.test|rec\.test/.test(r), r);
  for (const x of ['title="see https://shown.test/a"', '>https://shown.test/b<', 'http://www.w3.org/2000/svg', png, 'value="https://typed.test"', '&quot;u&quot;:&quot;https://example.com/&quot;', 'https://lib.test']) assert.ok(r.includes(x), x);
});
test('clean: a picture cleared in place keeps its size, not its data; other pictures stay', () => {
  const r = C.screen('<img aria-hidden="true" data-demo-image="cleared" style="visibility:hidden!important" src="' + png + '" data-capture-id="5"><img src="' + png + '" data-capture-id="6">');
  assert.strictEqual(r.split(png).length, 2); assert.ok(/width='344' height='170'/.test(r));
  assert.strictEqual(C.screen(r), r);   // cleaning twice changes nothing
});
test('clean: the check names what a built page still carries, and is silent on a cleaned one', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'clean-')), html = '<html><style>' + ads + '</style><a href="https://int.corp.test/1">x</a><img data-demo-image="cleared" src="' + png + '"></html>';
  try {
    const put = h => fs.writeFileSync(path.join(d, 'demo.html'), '<script>x="' + gz(h) + '"</script>');
    put(html); assert.strictEqual(C.leftovers(d).length, 3);
    const c = C.deliverable({ n1: gz(html) }), u = require('../platform/pack.js').expand(zlib.gunzipSync(Buffer.from(c.n1, 'base64')).toString(), require('../platform/parts.js').part);
    put(u); assert.deepStrictEqual(C.leftovers(d), []);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
