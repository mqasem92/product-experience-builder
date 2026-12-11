'use strict';
// Products and services (docs/contracts/ecosystems.md): classification of recordings, product folders (layout 3), migration by
// product and its reversal, unknown applications, several products, isolation of product knowledge. Synthetic workspaces only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { make } = require('./package.js');
const CL = require('../capture/classify.js'), ECO = require('../platform/ecosystems.js'), BRIEF = require('../demos/brief.js');
const F = path.resolve(__dirname, '..'), CLI = path.join(F, 'factory.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'prod-'));
const env = ws => ({ ...process.env, FACTORY_WORKSPACE: ws, FACTORY_CACHE_DIR: path.join(ws, '.cache') });
const run = (ws, args) => { try { return { code: 0, out: execFileSync(process.execPath, [CLI, ...args], { cwd: os.tmpdir(), env: env(ws), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; } };
const evaluate = (ws, expr) => JSON.parse(execFileSync(process.execPath, ['-e', 'const F = ' + JSON.stringify(F) + ', P = require(F + "/platform/paths.js"), PR = require(F + "/library/products.js"); console.log(JSON.stringify(' + expr + '))'], { env: env(ws), encoding: 'utf8' }));
const write = (ws, rel, data) => { const f = path.join(ws, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data)); return f; };
const has = (ws, rel) => fs.existsSync(path.join(ws, ...rel.split('/')));
const tree = d => { const out = {}; const walk = x => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isDirectory()) walk(p); else out[path.relative(d, p)] = fs.readFileSync(p, 'utf8'); } }; walk(d); return out; };
const shot = (url, title, node) => ({ original_url: url, source_name: title, node_key: node || 'n' });
const IDMC = (title, node) => shot('https://x.dm-us.informaticacloud.com/a', title, node), SF = (title, node) => shot('https://org.my.salesforce.com/a', title, node);
const layout = (ws, n) => write(ws, 'workspace.json', { schema_name: 'factory-workspace', schema_version: '1', layout: n });

test('classification: the product comes from the web address, the service from the page title within that product only', () => {
  const d = CL.detect([IDMC('Data Marketplace'), IDMC('Orders | Data Marketplace'), IDMC('Home'), shot('https://hr.acme.invalid/', 'Administrator | Acme HR'), shot('https://hr.acme.invalid/', 'People | Acme HR'), SF('Administrator')]);
  assert.deepStrictEqual(d.products.map(p => [p.id, p.screens, p.services.map(s => s.id)]), [['informatica', 3, ['data-marketplace']], ['salesforce', 1, []]], 'a title never gives another product\'s service');
  assert.deepStrictEqual(d.unknown.map(u => [u.id, u.name, u.screens]), [['acme-hr', 'Acme HR', 2]]);
  const t = CL.describe(d); assert.ok(!JSON.stringify(t).includes('acme.invalid'), 'an address is never shown');
  assert.strictEqual(t.value, 'informatica:data-marketplace; salesforce; acme-hr=Acme HR');
  const c = CL.parse(t.value, d);
  assert.deepStrictEqual(c.products, [{ id: 'informatica', services: ['data-marketplace'] }, { id: 'salesforce', services: [] }, { id: 'acme-hr', services: [] }]);
  assert.deepStrictEqual(c.register, [{ id: 'acme-hr', title: 'Acme HR', products: [], hosts: ['hr.acme.invalid'] }]);
  for (const [v, re] of [['cdgc', /service of informatica/], ['nope', /not registered/], ['', /at least one/], ['Bad Id=X', /lowercase/], ['references=X', /folder name/], ['informatica; informatica', /twice/]]) assert.throws(() => CL.parse(v, d), re);
});

test('classification: an item shows only the products of its own screens', () => {
  const both = [{ id: 'informatica', services: ['cdgc', 'data-marketplace'] }, { id: 'salesforce', services: ['custom-thing'] }];
  assert.deepStrictEqual(CL.of(both, [IDMC('Data Marketplace')]), [{ id: 'informatica', services: ['data-marketplace'] }]);
  assert.deepStrictEqual(CL.of(both, [IDMC('Data Marketplace'), SF('x')]).map(p => p.id), ['informatica', 'salesforce']);
  assert.deepStrictEqual(CL.of([{ id: 'acme', services: [] }], [shot('https://elsewhere.invalid/', 'x')]), [{ id: 'acme', services: [] }], 'one product: every screen is its');
  assert.deepStrictEqual([CL.folder(both), CL.folder(both.slice(0, 1))], ['cross-product', 'informatica']);
});

test('layout 3: items are found by id in any product folder; ids, labels and stored references carry no product', () => {
  const ws = tmp();
  try {
    layout(ws, 3);
    for (const d of ['library/informatica/references/guides/g1', 'library/acme/recordings/guides/r1', 'library/cross-product/worlds/w1', 'experiences/stc/informatica/demos/d1']) fs.mkdirSync(path.join(ws, d), { recursive: true });
    const r = evaluate(ws, `{ g: P.relPath(P.references('guides', 'g1')), back: P.relPath(P.resolveStored('guide-reference:g1')), id: P.idOf(P.references('guides', 'g1')), world: P.idOf(P.worlds('w1')), near: P.relPath(P.worlds('r1', 'world.json')),
      out: P.relPath(P.resolveStored('demo-output:stc/d1')), kind: P.kindOf(P.outputs('demos', 'stc', 'd1')), owners: P.owners('demos').map(o => [o.owner, o.product]), ids: P.ids('references', 'guides'), label: [P.label(P.references('guides', 'g1')), P.label(P.outputs('demos', 'stc', 'd1'))], taken: P.relPath(P.recordings('guides', 'r1')) }`);
    assert.strictEqual(r.g, 'library/informatica/references/guides/g1'); assert.strictEqual(r.back, r.g); assert.strictEqual(r.id, 'guide-reference:g1'); assert.strictEqual(r.world, 'world:w1');
    assert.strictEqual(r.near, 'library/acme/worlds/r1/world.json', 'a new world belongs next to its recording');
    assert.strictEqual(r.out, 'experiences/stc/informatica/demos/d1'); assert.deepStrictEqual([r.kind.owner, r.kind.product, r.kind.id], ['stc', 'informatica', 'd1']);
    assert.deepStrictEqual(r.owners, [['stc', 'informatica']]); assert.deepStrictEqual(r.ids, ['g1']);
    assert.deepStrictEqual(r.label, ['library/references/guides/g1', 'experiences/stc/demos/d1'], 'cache and validation keys survive a move between products');
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
});

test('import: an unknown application needs confirmation, then works with no knowledge, concepts or brand; reclassifying moves it and keeps its id', () => {
  const ws = tmp();
  try {
    run(ws, ['init', ws]); fs.copyFileSync(make({ pages: [{ title: 'People | Acme HR', url: 'https://hr.acme.invalid/a' }, { title: 'Administrator | Acme HR', url: 'https://hr.acme.invalid/b' }] }), path.join(ws, 'inbox', 'guides', 'hr.pxcap'));
    const no = run(ws, ['import', 'hr.pxcap', '--id', 'hr']);
    assert.notStrictEqual(no.code, 0); assert.match(no.out, /not confirmed yet; nothing was imported/); assert.match(no.out, /Acme HR/); assert.doesNotMatch(no.out, /acme\.invalid/);
    assert.ok(has(ws, 'inbox/guides/hr.pxcap') && !fs.readdirSync(path.join(ws, 'library')).length);
    const yes = run(ws, ['import', 'hr.pxcap', '--id', 'hr', '--products', 'acme-hr=Acme HR']); assert.strictEqual(yes.code, 0, yes.out);
    assert.ok(has(ws, 'library/acme-hr/recordings/guides/hr/_internal/flow.json'));
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(ws, 'library/acme-hr/recordings/guides/hr/_internal/classification.json'), 'utf8')).products, [{ id: 'acme-hr', services: [] }]);
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(ws, 'library/ecosystems.json'), 'utf8')).ecosystems.map(e => [e.id, e.title]), [['acme-hr', 'Acme HR']]);
    for (const c of [['status'], ['inbox'], ['library'], ['doctor'], ['recording', 'list']]) { const r = run(ws, c); assert.strictEqual(r.code, 0, c + ': ' + r.out); }
    assert.deepStrictEqual(evaluate(ws, "[PR.services('hr'), require(F + '/platform/ecosystems.js').brandOf([{ original_url: 'https://hr.acme.invalid/a' }])]"), [[], null]);
    assert.deepStrictEqual(evaluate(ws, "require(F + '/capture/classify.js').detect([{ original_url: 'https://hr.acme.invalid/z', source_name: 'x' }]).products.map(p => p.id)"), ['acme-hr'], 'recognized from now on');
    const again = run(ws, ['import', path.join(ws, 'library/acme-hr/recordings/guides/hr/original/hr.pxcap'), '--guide', '--id', 'hr', '--products', 'acme-hr']); assert.match(again.out, /exists: choose another --id/);
    const move = run(ws, ['recording', 'classify', 'hr', '--products', 'mulesoft']); assert.strictEqual(move.code, 0, move.out);
    assert.ok(has(ws, 'library/mulesoft/recordings/guides/hr/_internal/flow.json') && !has(ws, 'library/acme-hr'));
    assert.strictEqual(evaluate(ws, "P.relPath(P.resolveStored('recording:guides/hr'))"), 'library/mulesoft/recordings/guides/hr');
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
});

// a workspace with a one-product and a two-product recording, their references, a world and an experience (layout 2)
function sample(ws) {
  layout(ws, 2);
  const rec = (kind, id, captures) => { write(ws, 'library/recordings/' + kind + '/' + id + '/_internal/captures-manifest.json', { captures }); write(ws, 'library/recordings/' + kind + '/' + id + '/_internal/flow.json', { id, steps: captures.map(c => ({ node_key: c.node_key })) }); };
  rec('demos', 'mix', [IDMC('Data Marketplace', 'a'), SF('Account', 'b')]); rec('guides', 'one', [IDMC('Data Governance and Catalog', 'a')]);
  rec('guides', 'two', [IDMC('Data Governance and Catalog', 'a'), SF('Account', 'b')]);
  write(ws, 'library/worlds/one/world.json', { recording: 'one', product: 'cdgc' });
  write(ws, 'library/references/demos/mix/_internal/flow.json', { id: 'f', title: 'Mix', generated: { from_reference: 'mix' }, steps: [] });
  write(ws, 'library/references/demos/mix/_internal/captures-manifest.json', { captures: [IDMC('Data Marketplace', 'a'), SF('Account', 'b')] });
  const guide = (id, r, captures) => { write(ws, 'library/references/guides/' + id + '/_internal/source.json', { recording: r, steps: [1, 1] }); write(ws, 'library/references/guides/' + id + '/_internal/recording.json', { manifest: { captures } }); };
  guide('g-one', 'one', [IDMC('Data Governance and Catalog')]); guide('g-two', 'two', [SF('Account')]); guide('g-two-all', 'two', [IDMC('Data Governance and Catalog'), SF('Account')]);
  write(ws, 'experiences/acme/profile/customer.json', { name: 'Acme' });
  write(ws, 'experiences/acme/guides/both/_internal/compose/pins.json', { pins: [{ reference: 'guide-reference:g-one' }, { reference: 'guide-reference:g-two' }] });
  write(ws, 'experiences/acme/demos/d/_internal/customer/request.json', { customer: 'customer:acme', reference: 'demo-reference:mix' });
}
const CONFIRM = [['mix', 'informatica:data-marketplace; salesforce'], ['one', 'informatica:cdgc'], ['two', 'informatica:cdgc; salesforce']];

test('migration by product: dry run, refused until products are confirmed, moves only, reversed exactly', () => {
  const ws = tmp();
  try {
    sample(ws);
    const blocked = run(ws, ['workspace', 'migrate']); assert.notStrictEqual(blocked.code, 0); assert.match(blocked.out, /recording mix: its products are not confirmed/);
    for (const [id, v] of CONFIRM) { const r = run(ws, ['recording', 'classify', id, '--products', v]); assert.strictEqual(r.code, 0, r.out); }
    const before = tree(ws), dry = run(ws, ['workspace', 'migrate']);
    assert.strictEqual(dry.code, 0, dry.out); assert.match(dry.out, /dry run/); for (const k of Object.keys(before)) if (!/\.metrics|\.cache/.test(k)) assert.strictEqual(fs.readFileSync(path.join(ws, k), 'utf8'), before[k], k);
    const r = run(ws, ['workspace', 'migrate', '--apply']); assert.strictEqual(r.code, 0, r.out);
    for (const p of ['library/cross-product/recordings/demos/mix', 'library/informatica/recordings/guides/one', 'library/cross-product/recordings/guides/two', 'library/informatica/worlds/one', 'library/cross-product/references/demos/mix',
      'library/informatica/references/guides/g-one', 'library/salesforce/references/guides/g-two', 'library/cross-product/references/guides/g-two-all', 'experiences/acme/cross-product/guides/both', 'experiences/acme/cross-product/demos/d', 'experiences/acme/profile/customer.json']) assert.ok(has(ws, p), p);
    for (const p of ['library/recordings', 'library/references', 'library/worlds', 'experiences/acme/guides', 'experiences/acme/demos']) assert.ok(!has(ws, p), p + ' is gone');
    const content = t => Object.entries(t).filter(([k]) => !/workspace\.json|_migration|\.metrics|\.cache/.test(k)).map(([, v]) => v).sort();
    assert.deepStrictEqual(content(tree(ws)), content(before), 'nothing inside a folder changed');
    assert.deepStrictEqual(evaluate(ws, "[...PR.misplaced().moves, ...PR.misplaced().problems]"), []);
    // one reference, found under both of its products, stored once
    const find = p => run(ws, ['library', '--json', '--product', p]).out;
    for (const p of ['informatica', 'salesforce']) assert.match(find(p), /"id": "mix"/); assert.doesNotMatch(find('salesforce'), /"id": "g-one"/); assert.match(run(ws, ['library', '--product', 'nope']).out, /no reference shows/);
    const u = run(ws, ['workspace', 'migrate', '--undo']); assert.strictEqual(u.code, 0, u.out);
    const clean = t => Object.fromEntries(Object.entries(t).filter(([k]) => !/\.metrics|\.cache/.test(k)));
    assert.deepStrictEqual(clean(tree(ws)), clean(before), 'exactly as before');
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
});

test('experiences: a folder that does not match what the references show is refused, with the right folder', () => {
  const ws = tmp();
  try {
    sample(ws); for (const [id, v] of CONFIRM) run(ws, ['recording', 'classify', id, '--products', v]); run(ws, ['workspace', 'migrate', '--apply']);
    const place = (p, refs) => evaluate(ws, "PR.place(P.ROOT + '/" + p + "', PR.ofReferences(" + JSON.stringify(refs) + '))');
    assert.match(place('experiences/new/informatica/guides/x', ['guide-reference:g-one', 'guide-reference:g-two']), /belongs in experiences\/new\/cross-product\/guides\/x/);
    assert.strictEqual(place('experiences/new/salesforce/guides/x', ['guide-reference:g-two']), null);
    fs.mkdirSync(path.join(ws, 'experiences/acme/informatica/guides/both'), { recursive: true });
    assert.match(place('experiences/acme/informatica/guides/both', ['guide-reference:g-one']), /already has guides\/both under cross-product/);
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
});

test('isolation: product knowledge never crosses to another product', () => {
  assert.strictEqual(ECO.engineOf('some-service'), null, 'no Knowledge Engine of another ecosystem'); assert.strictEqual(ECO.engineOf('salesforce'), null);
  assert.ok(!ECO.nameWords(['salesforce']).includes('informatica'));
  const ev = { screens: [{ name: 'Administrator | Acme HR', items: [] }] };
  assert.deepStrictEqual(BRIEF.conceptsShown(ev, []), [], 'an application without confirmed services gets no concepts');
  assert.deepStrictEqual(BRIEF.conceptsShown(ev, ['cdgc']), []);
  const kb = execFileSync(process.execPath, ['-e', 'const F = ' + JSON.stringify(F) + '; require(F + "/platform/ecosystems.js").engines = () => []; console.log(JSON.stringify(require(F + "/cli/knowledge.js").kbState() || null))'], { encoding: 'utf8' });
  assert.strictEqual(JSON.parse(kb), null, 'no Knowledge Engine: the commands still work');
});
