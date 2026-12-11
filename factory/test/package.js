'use strict';
// Test helper: a synthetic .pxcap package. make({ manifest, visits, pages: [{ title, url }], tamper, extra }) → its path in a temporary folder.
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), P = require('../capture/pxcap/package.js');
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
  if (over.pages) over.pages.forEach((page, i) => { visits[i] = { ...visits[i], page }; });
  const f = path.join(tmp(), 'x.pxcap');
  fs.writeFileSync(f, zip([['manifest.json', Buffer.from(JSON.stringify(man))], ['timeline.json', Buffer.from(JSON.stringify({ visits }))], ['states/' + R(a) + '.json', over.tamper ? Buffer.from('{}') : a], ['states/' + R(b) + '.json', b], ['res/' + R(png) + '.png', png], ['res/' + R(css) + '.css', css], ...(over.extra || [])]));
  return f;
}
module.exports = { zip, el, txt, make };
