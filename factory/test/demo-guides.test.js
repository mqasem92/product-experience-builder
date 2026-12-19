'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Interactive guides in a demo (demos/guides.js), and the stylesheet pictures nothing shows (content/clean.js).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const GUIDES = require('../demos/guides.js'), CLEAN = require('../content/clean.js'), { pageConstant } = require('../platform/util.js');

const flow = { steps: ['a', 'b', 'c', 'd'].map(id => ({ id })) };
function demo(guides, pages) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dg-'));
  for (const [name, html] of Object.entries(pages)) { fs.mkdirSync(path.join(dir, name)); fs.writeFileSync(path.join(dir, name, 'guide.html'), html); }
  fs.mkdirSync(path.join(dir, '_internal', 'customer'), { recursive: true });
  fs.writeFileSync(path.join(dir, '_internal', 'customer', 'guides.json'), JSON.stringify({ schema_name: 'demo-guides', schema_version: '1', guides: guides.map(g => ({ why: 'shown', ...g, page: path.join(dir, g.page) })) }));
  return dir;
}
const single = '<script>\nconst DEMO_TITLE = "One";\n</script>', set = '<script>\nconst DEMO_TITLE = "Set";\nconst GUIDE_SET = [{"id":"x","title":"X"},{"id":"y","title":"Y"}];\n</script>';

test('demo guides: none without the file; steps by id, in the order of the demo; one page embedded once', () => {
  assert.equal(GUIDES.load(os.tmpdir(), flow), null);
  const r = GUIDES.load(demo([{ page: 's', id: 'y', steps: ['d', 'c'] }, { page: 's', id: 'x', steps: ['b', 'b'] }, { page: 'o', steps: ['a', 'd'] }], { s: set, o: single }), flow);
  assert.deepStrictEqual(r.guides, [{ id: 'o', title: 'One', steps: [0, 3], file: 0, open: '' }, { id: 'x', title: 'X', steps: [1], file: 1, open: 'guide=x' }, { id: 'y', title: 'Y', steps: [2, 3], file: 1, open: 'guide=y' }]);
  assert.equal(r.files.length, 2);
  const html = GUIDES.embed(r.files), m = /id="dx-guide-file-0">([^<]+)</.exec(html);
  assert.equal(zlib.gunzipSync(Buffer.from(m[1], 'base64')).toString(), single);
});
test('demo guides: a step that left the demo is dropped with a warning; a guide without steps is not embedded', () => {
  const r = GUIDES.load(demo([{ page: 's', id: 'x', steps: ['a', 'gone'] }, { page: 'o', steps: ['gone'] }], { s: set, o: single }), flow);
  assert.deepStrictEqual(r.guides.map(g => [g.id, g.steps]), [['x', [0]]]);
  assert.equal(r.files.length, 1); assert.equal(r.warnings.length, 3);
});
test('demo guides: a missing page, an unknown guide and a guide listed twice are refused', () => {
  assert.throws(() => GUIDES.load(demo([{ page: 'no', steps: ['a'] }], {}), flow), /no built guide/);
  assert.throws(() => GUIDES.load(demo([{ page: 's', id: 'z', steps: ['a'] }], { s: set }), flow), /not a guide of/);
  assert.throws(() => GUIDES.load(demo([{ page: 's', id: 'x', steps: ['a'] }, { page: 's', id: 'x', steps: ['b'] }], { s: set }), flow), /twice/);
});
test('page constants are read by name', () => {
  assert.equal(pageConstant(single, 'DEMO_TITLE'), 'One'); assert.equal(pageConstant(single, 'GUIDE_SET'), undefined);
});
test('clean: a large stylesheet picture goes only when nothing on the screen has the class its rule needs', () => {
  const pic = n => 'url("data:image/png;base64,' + 'A'.repeat(n) + '")', big = pic(70000);
  const page = (css, body) => '<html><head><style>' + css + '</style></head><body>' + body + '</body></html>', kept = h => CLEAN.screen(h).length > 70000;
  assert.ok(!kept(page('.ap{background-image:' + big + '!important}', '<p class="apple map">x</p>')));   // a part of another class name is not the class
  assert.ok(kept(page('.ap{background-image:' + big + '}', '<i class="x ap"></i>')));
  assert.ok(kept(page('.ap{background-image:' + big + '}', "<template shadowrootmode='open'><i class='ap'></i></template>")));
  assert.ok(kept(page('.ap,div{background-image:' + big + '}', '<p>x</p>')));
  assert.ok(kept(page('[data-x] .ap{background-image:' + big + '}', '<p>x</p>')));   // a selector that cannot be told
  assert.ok(kept(page('@font-face{src:' + big + '}', '<p>x</p>')));
  assert.equal(CLEAN.screen(page('.ap{color:red;background-image:' + pic(100) + '}', '<p>x</p>')).includes(pic(100)), true);   // small ones stay
  const z = CLEAN.screen(page('.a{color:red}.ap{width:1px;background-image:' + big + ' !important}.b{color:blue}', '<p class="a b">x</p>'));
  assert.ok(z.includes('.a{color:red}.ap{width:1px;background-image:url("data:,") !important}.b{color:blue}'));
});
