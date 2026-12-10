'use strict';
// Privacy sanitization shared by Demos and Guides (content/privacy.js). Synthetic data only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os');
const PV = require('../content/privacy.js'), T = require('../content/text.js'), PATHS = require('../platform/paths.js');

const body = extra => '<div data-testid="org-Pat Doe SubOrg" data-capture-id="1"><span>Pat Doe SubOrg</span><span>Pat Doe</span><span>pdoe@example.org</span>' + (extra || '') + '</div>';
const DATA = '<p>Retail Demo</p><p>Ann Lee</p><p>ann.lee@example.net</p><p>label.bServicesTab</p><p>No Secure Agent is active in group build01.corp.internal.</p><a href="https://help.vendor.example.com/x">Help</a>';
function recording() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-rec-')), I = PATHS.internal(dir), pv = path.join(I, 'previews'); fs.mkdirSync(pv, { recursive: true });
  [DATA, '', ''].forEach((x, i) => T.writeCapture(path.join(pv, 'n' + i + '.html'), '<script>const DATA = "x"</script>', body(x)));
  fs.writeFileSync(path.join(I, 'flow.json'), JSON.stringify({ id: 'Pat Doe', steps: [], title: 'Pat Doe' })); fs.writeFileSync(path.join(I, 'captures-manifest.json'), '{"captures":[]}');
  return { dir, files: fs.readdirSync(pv).map(f => path.join(pv, f)) };
}
const ev = { screens: [0, 1, 2].map(i => ({ node_key: 'n' + i, name: 's', viewport: { width: 1440 }, items: [{ id: '1', kind: 'text', region: 'header', label: 'Pat Doe SubOrg', rect: { x: 1300, y: 10, w: 90, h: 20 } }] })), recorded_sequence: [0, 1, 2].map(i => ({ node_key: 'n' + i })), transitions: [] };
const drop = d => fs.rmSync(d, { recursive: true, force: true });

test('privacy: the recorder, organization, e-mail and internal host are found; business data, product keys and links are not', () => {
  const r = recording();
  try {
    const e = PV.detect(ev, r.files), kinds = Object.fromEntries(e.map(x => [x.kind, x.from]));
    assert.deepStrictEqual(kinds, { organization: 'Pat Doe SubOrg', person: 'Pat Doe', 'e-mail': 'pdoe@example.org', hostname: 'build01.corp.internal' });
    assert.strictEqual(PV.detect(ev, r.files, { known: [{ from: 'Pat Doe', to: 'Sam Roe' }] }).find(x => x.kind === 'e-mail').to, 'sam.roe@example.com');
    assert.ok(!PV.detect(ev, r.files, { keep: ['build01.corp.internal'] }).some(x => x.kind === 'hostname'));
  } finally { drop(r.dir); }
});

test('privacy: the sanitized copy replaces visible and hidden values only there; the recording and other data stay', () => {
  const r = recording(); let out;
  try {
    const before = r.files.map(f => fs.readFileSync(f, 'utf8'));
    assert.strictEqual(PV.sanitized(r.dir), r.dir);   // no map: the recording itself
    fs.writeFileSync(PATHS.internal(r.dir, 'private-map.json'), JSON.stringify({ entities: PV.detect(ev, r.files) }));
    out = PV.sanitized(r.dir);
    const html = T.readCapture(PATHS.internal(out, 'previews', 'n0.html')).html;
    assert.ok(!/Pat Doe|pdoe|corp\.internal/.test(html), html);
    for (const x of ['ann.lee@example.net', 'Ann Lee', 'Retail Demo', 'No Secure Agent is active in group', 'data-capture-id="1"']) assert.ok(html.includes(x), x);
    const flow = JSON.parse(fs.readFileSync(PATHS.internal(out, 'flow.json'), 'utf8')); assert.deepStrictEqual([flow.id, flow.title.includes('Pat')], ['Pat Doe', false]);   // ids are never changed
    assert.deepStrictEqual(r.files.map(f => fs.readFileSync(f, 'utf8')), before);
  } finally { drop(r.dir); if (out && out !== r.dir) drop(out); }
});

test('privacy: a built page that still holds a mapped value is reported without printing it', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-ref-')), gz = s => require('zlib').gzipSync(s).toString('base64');
  try {
    fs.mkdirSync(PATHS.internal(d)); fs.writeFileSync(PATHS.internal(d, 'private-map.json'), JSON.stringify({ entities: [{ from: 'Pat Doe', to: 'Sam Roe', match: 'words' }] }));
    fs.writeFileSync(path.join(d, 'demo.html'), '<script>x="' + gz(body('')) + '"</script>');
    const s = PV.survivors(d); assert.strictEqual(s.length, 1); assert.ok(!s[0].includes('Pat Doe'));
    fs.writeFileSync(path.join(d, 'demo.html'), '<script>x="' + gz('<p>Sam Roe</p>') + '"</script>'); assert.deepStrictEqual(PV.survivors(d), []);
  } finally { drop(d); }
});

test('e-mail addresses: a reference replaces only its own; a customer demo still replaces all', () => {
  const html = '<p>a@example.org</p><p>b@example.net</p>', map = { entities: [{ from: 'a@example.org', to: 'x@example.com', match: 'words' }] };
  assert.strictEqual(T.baselineHtml(map, html, 'n'), '<p>x@example.com</p><p>b@example.net</p>');
  assert.ok(!/b@example\.net/.test(T.personalize(html, T.compile(map, 'n'), 'n').html));
});
