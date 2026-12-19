'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Phase 2B: Presales Demo capabilities on temporary folders: experience contexts, content intelligence, chapter identity,
// own packed screens, managed outputs. No browser, no user content. Run: npm test
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), os = require('os');
const PATHS = require('../platform/paths.js'), XP = require('../demos/experience.js'), BCX = require('../demos/content.js'), OUT = require('../demos/outputs.js');
const REV = require('../library/revisions.js'), ST = require('../platform/store.js'), E = require('../runtime/edits.js'), { loadChapters } = require('../runtime/inputs.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'demo-2b-'));
const put = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v)); };
let n = 0;
const context = () => 'ctx-' + process.pid + '-' + (++n);
const demoDir = (slug, id = 'd') => PATHS.outputs('demos', slug, id);
const drop = slug => fs.rmSync(PATHS.W ? PATHS.W('experiences', slug) : path.dirname(PATHS.customers(slug)), { recursive: true, force: true });

// ---- experience contexts ----
test('experience: an industry, use case or product needs no customer; a request before Phase 2B is a customer request', () => {
  const s = context(), d = demoDir(s);
  for (const type of ['industry', 'use-case', 'product']) {
    const x = XP.of({ experience: { type, name: 'Any' } }, d);
    assert.deepStrictEqual([x.type, x.customer, x.world], [type, false, s]);
  }
  const c = XP.of({ customer: 'customer:acme', customer_name: 'Acme' }, d);
  assert.deepStrictEqual([c.type, c.customer, c.name, c.world], ['customer', true, 'Acme', 'acme']);
  assert.throws(() => XP.of({}, d), /say what the demo is for/);
  assert.throws(() => XP.of({ experience: { type: 'industry', name: 'x' }, customer: 'customer:acme' }, d), /names no customer/);
  assert.throws(() => XP.of({ experience: { type: 'planet', name: 'x' } }, d), /must be one of/);
});
test('experience: a context keeps its own profile, is never a customer, and never takes a customer\'s folder', () => {
  const s = context(), cust = context();
  try {
    const x = XP.of({ experience: { type: 'industry', name: 'Retail banking' } }, demoDir(s));
    XP.ensureProfile(x);
    assert.ok(fs.existsSync(PATHS.customers(s, 'context.json')));
    put(PATHS.customers(cust, 'customer.json'), { name: 'C' });
    assert.ok(PATHS.customerSlugs().includes(cust) && !PATHS.customerSlugs().includes(s));
    assert.throws(() => XP.of({ experience: { type: 'industry', name: 'x' } }, demoDir(cust)), /context of a customer/);
    assert.throws(() => XP.of({ experience: { type: 'product', name: 'x' } }, demoDir(s)), /context of a industry/);
  } finally { drop(s); drop(cust); }
});

// ---- content ----
test('content: errors only for declared assets; one asset keeps one name', () => {
  const bad = 'Data quality rules for claims data';
  const declared = BCX.lint({ entities: [{ from: 'A long recorded description of this policy.', to: bad, asset: 'policy:claims', field: 'description' }] });
  const loose = BCX.lint({ entities: [{ from: 'A long recorded description of this policy.', to: bad }] });
  assert.ok(declared.errors.length); assert.strictEqual(loose.errors.length, 0); assert.ok(loose.warnings.length);
  assert.deepStrictEqual(BCX.lint({ entities: [{ from: 'Acme Holding International Group Company Limited', to: 'Al Rawasi Holding Group Co., Ltd.' }] }).warnings, [], 'a long name is not a thin description');
  const map = { entities: [{ from: 'Sales', to: 'Deposits', asset: 'domain:sales', field: 'name' }, { from: 'SALES', to: 'Accounts', asset: 'domain:sales', field: 'name' }] };
  assert.strictEqual(BCX.continuity(map, true).errors.length, 1, 'composed demos: an error');
  assert.strictEqual(BCX.continuity(map, false).errors.length, 0);
  assert.strictEqual(BCX.continuity({ entities: [{ from: 'x', to: 'a' }, { from: 'x', to: 'b' }] }).warnings.length, 1);
  assert.strictEqual(BCX.continuity({ entities: [{ from: 'x', to: 'a', screens: ['s1'] }, { from: 'x', to: 'b', screens: ['s2'] }] }).warnings.length, 0);
});
test('content: a built demo adds identified names to its context world; other recordings never reuse them by text', () => {
  const s = context(), WD = require('../content/world.js');
  try {
    const map = { entities: [{ from: 'Insurance', to: 'Deposits', asset: 'domain:insurance', field: 'name', type: 'cdgc/asset-type:domain' }, { from: 'Loose', to: 'Text' }, { from: 'Unused', to: 'x', asset: 'a:b', field: 'name' }] };
    const ps = BCX.pairs(map, [{ entity: 'Insurance', node: 'n1' }, { entity: 'Loose', node: 'n1' }], () => 'rec-1');
    assert.strictEqual(ps.length, 1); assert.deepStrictEqual([ps[0].identities[0].product, ps[0].identities[0].world], ['cdgc', 'rec-1']);
    assert.strictEqual(WD.recordCustomer(s, ps, 'demo').added, 1);
    assert.strictEqual(BCX.known(s, ['rec-1']).reuse.length, 1);
    assert.deepStrictEqual([BCX.known(s, ['rec-2']).reuse.length, BCX.known(s, ['rec-2']).vocabulary.length], [0, 1]);
    assert.strictEqual(BCX.conflicts({ entities: [{ ...map.entities[0], to: 'Cards' }] }, s, ['rec-1']).length, 1);
    assert.strictEqual(BCX.conflicts({ entities: [{ ...map.entities[0], to: 'Cards' }] }, s, ['rec-2']).length, 0);
  } finally { drop(s); }
});

// ---- chapters ----
test('chapters: ids and concepts survive chapters.json, saved edits and the player; older files keep their positional ids', () => {
  const d = tmp(), flow = { id: 'f', steps: ['a', 'b', 'c'].map(id => ({ id, node_key: 'n', title: id })) };
  try {
    put(path.join(d, 'chapters.json'), { chapters: [{ id: 'ch-trust', title: 'Trust', from_step: 1, concepts: ['p/feature:x'] }, { id: 'ch-trace', title: 'Trace', from_step: 3 }] });
    const ch = loadChapters(path.join(d, 'chapters.json'), flow), base = E.baseStructure(flow, ch);
    assert.deepStrictEqual(base.chapters.map(c => c.id), ['ch-trust', 'ch-trace']);
    const ed = E.empty(flow); ed.structure = { chapters: [{ id: 'ch-trust', title: 'Renamed', step_ids: ['b', 'a'] }, { id: 'ch-trace', title: 'Trace', step_ids: ['c'] }] };
    const eff = E.apply(flow, ch, ed).chapters;
    assert.deepStrictEqual(eff.map(c => [c.id, c.title]), [['ch-trust', 'Renamed'], ['ch-trace', 'Trace']]);
    assert.deepStrictEqual(eff[0].concepts, ['p/feature:x'], 'concepts follow the chapter id');
    const old = E.apply(flow, [{ title: 'One', start: 0 }], null);
    assert.deepStrictEqual(old.chapters, [{ title: 'One', start: 0 }], 'no id: exactly as before');
    assert.strictEqual(old.structure.chapters[0].id, 'ch-1');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('content map: names that are still anywhere in a screen and texts with a source term are reported', () => {
  const map = { entities: [{ kind: 'person', from: 'Pat Merrow (Deleted)', to: 'Ana Roe' }, { kind: 'person', from: 'Kim Lee', to: 'Kim Poe' }, { kind: 'dataset', from: 'Sales Data', to: 'Mobile Data' }], source_terms: ['retail'] };
  const L = BCX.leftovers(map, [{ node: 'n1', html: '<div data-owner="Pat Merrow (Deleted)"><p hidden>Ask Merrow about it</p><p>Retail store</p><p>Kim Poe</p></div>' }, { node: 'n2', html: '<p>Ana Roe · Mobile Data</p>' }]);
  assert.deepStrictEqual(L.names.map(x => [x.text, x.nodes]), [['Ask Merrow about it', ['n1']], ['Pat Merrow (Deleted)', ['n1']]]);
  assert.deepStrictEqual(L.terms, [{ text: 'Retail store', nodes: ['n1'] }]);
});

// ---- own packed screens ----
test('packed screens: a folder owns its screens, identical after packing, and repacking is safe', () => {
  const d = tmp(), src = path.join(d, 'rec', 'previews'), I = path.join(d, 'ref');
  const css = '<style>' + '.a{color:red}'.repeat(4000) + '</style>', page = h => '<html><script>const DATA = "' + ST.gz(h) + '"</script></html>';
  try {
    const html = { n1: '<html>' + css + '<body>one</body></html>', n2: '<html>' + css + '<body>two</body></html>' };
    for (const k of Object.keys(html)) put(path.join(src, k + '.html'), page(html[k]));
    assert.strictEqual(ST.packPreviews(I, src).screens, 2);
    const hashes = () => Object.keys(html).map(k => ST.contentHash(path.join(I, 'previews', k + '.html')));
    for (const k of Object.keys(html)) assert.strictEqual(ST.readScreen(path.join(I, 'previews', k + '.html')).html, html[k]);
    assert.ok(ST.independent(I)); const h = hashes();
    fs.rmSync(path.join(d, 'rec'), { recursive: true });
    ST.packPreviews(I); assert.deepStrictEqual(hashes(), h); assert.ok(ST.independent(I));
    assert.ok(!fs.existsSync(path.join(I, 'screens.new')) && !fs.existsSync(path.join(I, 'screens.old')));
    // skeletons whose parts live elsewhere are not independent
    const other = path.join(d, 'other'); fs.cpSync(path.join(I, 'previews'), path.join(other, 'previews'), { recursive: true }); ST.linkPreviews(path.join(other, 'previews'), [path.join(I, 'screens')]);
    if (fs.readdirSync(path.join(I, 'screens', 'parts')).length) assert.ok(!ST.independent(other));
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

// ---- managed outputs ----
const makeDemo = d => {
  put(path.join(d, '_internal/customer/request.json'), { experience: { type: 'industry', name: 'Retail banking' }, reference: 'demo-reference:r' });
  put(path.join(d, '_internal/customer/customer-story.json'), { title: 'A', chapters: [{ id: 'ch-a', title: 'One', steps: [{ id: 's', title: 'S', narration: ['n'] }] }] });
  put(path.join(d, '_internal/customer/content-map.json'), { entities: [] }); put(path.join(d, '_internal/customer/pin.json'), { reference: 'demo-reference:r', edits_revision: 0 });
  put(path.join(d, '_internal/flow.json'), { id: 'cust-x', title: 'A', steps: [{ id: 's' }] }); put(path.join(d, 'demo.html'), '<html></html>');
};
test('demo outputs: revisions record only changes; rollback restores the files and gives saved edits a new number', () => {
  const s = context(), d = demoDir(s);
  try {
    makeDemo(d); const ed = path.join(d, 'edits', 'd.edits.json');
    assert.strictEqual(OUT.record(d, { reason: 'build' }).id, 'r001'); assert.strictEqual(OUT.record(d, {}).recorded, false);
    put(path.join(d, '_internal/customer/customer-story.json'), { title: 'B' }); put(ed, { schema_name: 'demo-edits', revision: 3, steps: { s: { title: 'x' } }, added: {}, structure: null });
    assert.strictEqual(OUT.record(d, {}).id, 'r002');
    OUT.rollback(d, 'r001');
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(d, '_internal/customer/customer-story.json'), 'utf8')).title, 'A');
    const e = JSON.parse(fs.readFileSync(ed, 'utf8')); assert.deepStrictEqual([e.revision, e.steps], [4, {}]);
    assert.ok(fs.existsSync(path.join(d, 'edits/history/d.edits.r3.json')), 'the replaced edits stay recoverable');
    assert.throws(() => OUT.rollback(d, 'r009'), /no revision/);
  } finally { drop(s); }
});
test('demo outputs: a failed change puts every file back', () => {
  const s = context(), d = demoDir(s);
  try {
    makeDemo(d); OUT.record(d, {}); const before = REV.hash(d, OUT.artifacts(d));
    assert.throws(() => REV.transact(d, () => OUT.artifacts(d), () => { put(path.join(d, '_internal/customer/content-map.json'), { entities: [1] }); put(path.join(d, 'edits/d.edits.json'), {}); throw new Error('x'); }));
    assert.strictEqual(REV.hash(d, OUT.artifacts(d)), before);
  } finally { drop(s); }
});
test('demo outputs: list, refinement work copies, archive and restore; a pending refinement blocks archiving', () => {
  const s = context(), d = demoDir(s);
  try {
    makeDemo(d);
    assert.strictEqual(OUT.find(OUT.outputs(), 'retail banking').filter(x => x.context === s).length, 1);
    OUT.refinePrepare(d, 'shorter');
    assert.deepStrictEqual(OUT.history(d).map(h => h.id), ['r001'], 'a demo without history gets its current state as r001 first');
    assert.throws(() => OUT.refineApply(d, true), /unchanged/);
    assert.throws(() => OUT.refinePrepare(d, 'again'), /already pending/);
    assert.throws(() => OUT.archiveOutput(d), /refinement is pending/);
    OUT.refineDiscard(d);
    const a = OUT.archiveOutput(d); assert.ok(!fs.existsSync(d));
    const dir = path.join(PATHS.ROOT, a.to); OUT.restoreOutput(dir);
    assert.ok(fs.existsSync(path.join(d, 'demo.html')) && !fs.existsSync(path.join(d, '_internal/archived.json')));
  } finally { drop(s); }
});

// ---- authoring brief ----
test('brief: the recorded click of a visit is the last recorded step\'s beacon, and concepts need evidence', () => {
  const B = require('../demos/brief.js');
  const flow = { steps: [{ selector: { nv_id: '1' } }, { selector: { nv_id: '2' }, beacons: [{ selector: { nv_id: '9' } }] }, { selector: { nv_id: '3' } }] };
  const ev = { recorded_sequence: [{ recorded_steps: 2 }, { recorded_steps: 1 }], screens: [{ name: 'X', items: [{ label: 'nothing known' }] }] };
  assert.deepStrictEqual(B.visitSteps(flow, ev).map(x => x.selector.nv_id), ['9', '3']);
  assert.deepStrictEqual(B.conceptsShown(ev), []);
});
test('brief: every panel it proposes is a valid target of the evidence', () => {
  const B = require('../demos/brief.js'), L = require('../evidence/lookup.js');
  const ev = { recorded_sequence: [{ node_key: 'n' }], screens: [{ node_key: 'n', items: [{ id: '1', kind: 'heading', label: 'H', rect: { x: 0, y: 0, w: 9, h: 9 } }] }], transitions: [] };
  const sig = { visits: [{ visit: 0, name: 'N', dialog: {}, entered: [], inferred: [], newText: [], sections: [{ id: '7', label: 'Panel', box: { x: 1, y: 2, w: 300, h: 200 } }, { id: '1', label: 'H', box: { x: 0, y: 0, w: 9, h: 9 } }] }] };
  assert.strictEqual(B.addSections(ev, sig), 1); assert.strictEqual(B.addSections(ev, sig), 0);
  assert.strictEqual(L.itemOn(ev.screens[0], '7').kind, 'section');
  assert.match(B.render(ev, sig, []), /#7 "Panel"/);
});
test('screens: what changed between visits, and layout regions become explainable areas once', () => {
  const S = require('../demos/screens.js'), L = require('../evidence/lookup.js'), it = (id, label) => ({ id, kind: 'text', label, rect: { x: 0, y: 0, w: 9, h: 9 } });
  const ev = { recorded_sequence: [{ node_key: 'a' }, { node_key: 'b' }, { node_key: 'c' }], screens: [{ node_key: 'a', items: [it('1', 'X')] }, { node_key: 'b', items: [it('2', 'X')] }, { node_key: 'c', items: [it('3', 'X'), it('4', 'Y')] }] };
  assert.deepStrictEqual(S.changes(ev).map(c => c && [c.same, c.added]), [null, [true, []], [false, ['Y']]]);
  const map = new Map([['a', { regions: [{ id: '9', label: 'Panel', rect: { x: 0, y: 0, w: 300, h: 200 } }] }]]);
  assert.strictEqual(S.addRegions(ev, map), 1); assert.strictEqual(S.addRegions(ev, map), 0);
  assert.strictEqual(L.itemOn(ev.screens[0], '9').kind, 'section');
});
test('reference story: a visit may be left out only when the plan says why', () => {
  const { spawnSync } = require('child_process'), root = require('fs').mkdtempSync(path.join(require('os').tmpdir(), 'ref-plan-')), rec = path.join(root, 'rec'), intel = path.join(root, 'out', '_internal', 'intelligence');
  const item = id => ({ id, kind: 'section', label: 'P' + id, rect: { x: 0, y: 0, w: 600, h: 400 } }), sc = n => ({ node_key: n, name: n, viewport: { width: 1728, height: 929 }, items: [item('1'), item('2')] });
  put(path.join(rec, '_internal/flow.json'), { id: 'f', steps: [] }); fs.mkdirSync(path.join(rec, '_internal/previews'));
  put(path.join(intel, 'product-docs.md'), {});
  put(path.join(intel, 'evidence.json'), { source_flow_id: 'f', evidence_fingerprint: 'e', recorded_sequence: ['a', 'b', 'c'].map((n, run) => ({ run, node_key: n })), screens: ['a', 'b', 'c'].map(sc), transitions: [0, 1].map(k => ({ from_run: k, to_run: k + 1, candidates: [] })) });
  const st = (id, visit, type, explain) => ({ id, visit, type, title: id, narration: ['Words here.'], explain });
  put(path.join(intel, 'story.json'), { schema_name: 'reference-story', evidence_fingerprint: 'e', title: 'T', chapters: [{ id: 'c', title: 'C', steps: [st('i', 0, 'MODAL'), st('x', 2, 'TOOLTIP', '1'), st('z', 2, 'MODAL')] }] });
  const know = reason => put(path.join(intel, 'knowledge.json'), { schema_name: 'reference-knowledge', evidence_fingerprint: 'e', visits: [{ visit: 0, purpose: 'p', treatment: 'explain' }, { visit: 1, purpose: 'p', treatment: 'skip', reason }, { visit: 2, purpose: 'p', treatment: 'explain' }] });
  const run = () => spawnSync(process.execPath, [path.join(__dirname, '../evidence/generate.js'), '--input', rec, '--intel', intel, '--output', path.join(root, 'out'), '--check'], { encoding: 'utf8' });
  try { know('a duplicate'); const ok = run(); assert.strictEqual(ok.status, 0, ok.stderr); assert.match(ok.stdout, /2 visits shown, 1 skipped/);
    know(''); assert.match(run().stderr, /skip without a reason/); } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('reference story: silent pages and product switches are questioned, mechanical clicks are not', () => {
  const { spawnSync } = require('child_process'), root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ref-silent-')), rec = path.join(root, 'rec'), intel = path.join(root, 'out', '_internal', 'intelligence');
  const item = { id: '1', kind: 'section', label: 'P', rect: { x: 0, y: 0, w: 600, h: 400 } }, sc = (n, u) => ({ node_key: n, name: n, url_path: u, viewport: { width: 1728, height: 929 }, items: [item] });
  put(path.join(rec, '_internal/flow.json'), { id: 'f', steps: [] }); fs.mkdirSync(path.join(rec, '_internal/previews')); put(path.join(intel, 'product-docs.md'), {});
  // a: home · b: a menu on the same page · c: a new page · d: the page before the switch · e: the other product
  const N = ['a', 'b', 'c', 'd', 'e'], to = { 1: true, 2: false, 3: true, 4: false };
  put(path.join(intel, 'evidence.json'), { source_flow_id: 'f', evidence_fingerprint: 'e', recorded_sequence: N.map((n, run) => ({ run, node_key: n })), screens: N.map(n => sc(n, n === 'b' ? '/a' : '/' + n)), transitions: [0, 1, 2, 3].map(k => ({ from_run: k, to_run: k + 1, same_url: to[k + 1], candidates: [{ id: '1', label: 'x', confidence: 'medium', evidence: [] }] })) });
  put(path.join(intel, 'knowledge.json'), { schema_name: 'reference-knowledge', evidence_fingerprint: 'e', visits: N.map((n, visit) => ({ visit, purpose: 'p', treatment: visit % 4 ? 'silent' : 'explain', reason: 'r' })) });
  const st = (id, visit, type) => ({ id, visit, type, title: id, ...(type === 'INVISIBLE' ? { navigate: '1' } : { narration: ['Words here.'] }) });
  const run = products => { put(path.join(intel, 'story.json'), { schema_name: 'reference-story', evidence_fingerprint: 'e', title: 'T', chapters: [{ id: 'c', title: 'C', product: products[0], steps: [st('home', 0, 'MODAL'), st('menu', 1, 'INVISIBLE'), st('page', 2, 'INVISIBLE'), st('leave', 3, 'INVISIBLE')] }, { id: 'd', title: 'D', product: products[1], steps: [st('end', 4, 'MODAL')] }] });
    const r = spawnSync(process.execPath, [path.join(__dirname, '../evidence/generate.js'), '--input', rec, '--intel', intel, '--output', path.join(root, 'out'), '--check'], { encoding: 'utf8' }); return r.stdout + r.stderr; };
  try {
    const two = run(['One', 'Two']); assert.match(two, /Structure valid/); assert.match(two, /product switch: leave:/); assert.match(two, /not shown before: page:/); assert.doesNotMatch(two, /menu/);
    assert.doesNotMatch(run(['One', 'One']), /product switch/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('library: a Reference Demo with chapter ids is listed (chapters.json is an object, not a list)', () => {
  const dir = PATHS.references('demos', 'ref-x'), LIB = require('../library/library.js');
  put(path.join(dir, '_internal/flow.json'), { id: 'f', title: 'T', steps: [{ id: 'a', node_key: 'n' }] });
  put(path.join(dir, 'chapters.json'), { chapters: [{ id: 'ch-a', title: 'A', from_step: 1, concepts: ['p/feature:x'] }] });
  assert.strictEqual(LIB.entries().find(e => e.id === 'ref-x').steps, 1);
});
test('brief: a screen still loading is told from its own content, not from another view or a form', () => {
  const B = require('../demos/brief.js'), words = n => [...Array(n)].map((_, i) => 'w' + i);
  const ev = u => ({ recorded_sequence: [{ node_key: 'a' }, { node_key: 'b' }], screens: [{ node_key: 'a', url_path: '/x' }, { node_key: 'b', url_path: u }] });
  const s = (disabled, n, busy = 0, labels = words(n)) => ({ disabled, busy, content: n, labels });
  assert.deepStrictEqual(B.loadingVisits(ev('/x'), [s(6, 20), s(0, 40)]).map(x => x.visit), [0]);
  assert.deepStrictEqual(B.loadingVisits(ev('/x'), [s(0, 20, 1), s(0, 40)]).map(x => x.visit), [0]);
  assert.deepStrictEqual(B.loadingVisits(ev('/y'), [s(6, 20), s(0, 40)]), [], 'another page');
  assert.deepStrictEqual(B.loadingVisits(ev('/x'), [s(6, 20), s(0, 40, 0, words(40).map(w => 'other ' + w))]), [], 'another view');
  assert.deepStrictEqual(B.loadingVisits(ev('/x'), [s(6, 20), s(0, 22)]), [], 'a form whose buttons become usable');
});
test('brief: product concepts follow the product the pages name, not a launcher tile or everyday words', () => {
  const B = require('../demos/brief.js'), tile = { id: '1', kind: 'section', label: 'Product 360', region: 'main' };
  const ev = name => ({ recorded_sequence: [], screens: [{ name: 'Launcher', items: [tile] }, { name, items: ['Search', 'Name', 'Home page', 'Hierarchy', 'Geography', 'Workflow', 'Stakeholders'].map(label => ({ label, kind: 'text' })) }] });
  assert.deepStrictEqual(B.conceptsShown(ev('Product 360 | RECORD | A thing')).map(p => p.product), ['product-360']);
  assert.deepStrictEqual(B.conceptsShown(ev('Something else')), []);
});
test('screens: pages with their own sections and repeated layouts are stated as facts', () => {
  const S = require('../demos/screens.js'), tab = l => ({ id: l, kind: 'tab', region: 'tabs', label: l, rect: { x: 0, y: 0, w: 90, h: 40 } }), box = (x, y) => ({ id: x + '-' + y, kind: 'section', region: 'main', label: 'P', rect: { x, y, w: 400, h: 300 } });
  const sc = (n, tabs, boxes) => ({ node_key: n, items: [...tabs.map(tab), ...boxes] }), A = [box(0, 0), box(500, 0)], C = [box(0, 400), box(700, 500)];
  const ev = { recorded_sequence: ['a', 'b', 'c'].map(node_key => ({ node_key })), screens: [sc('a', ['Lines', 'Approval', 'History'], A), sc('b', ['Lines', 'Approval', 'History'], A), sc('c', ['Details', 'Contacts', 'History'], C)] };
  assert.deepStrictEqual(S.relations(ev).map(r => [r.alike, r.sections && r.sections[0]]), [[[], 'Lines'], [[0], null], [[], 'Details']]);
});
test('reference story: several elements or explicitly none; a missing target is still an error', () => {
  const { spawnSync } = require('child_process'), root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ref-explain-')), rec = path.join(root, 'rec'), intel = path.join(root, 'out', '_internal', 'intelligence');
  const item = id => ({ id, kind: 'section', label: 'P' + id, rect: { x: 0, y: 0, w: 600, h: 400 } });
  put(path.join(rec, '_internal/flow.json'), { id: 'f', steps: [] }); fs.mkdirSync(path.join(rec, '_internal/previews')); put(path.join(intel, 'product-docs.md'), {});
  put(path.join(intel, 'evidence.json'), { source_flow_id: 'f', evidence_fingerprint: 'e', recorded_sequence: [{ run: 0, node_key: 'a' }], screens: [{ node_key: 'a', name: 'a', viewport: { width: 1728, height: 929 }, items: [item('1'), item('2'), { ...item('3'), rect: { x: 100, y: 100, w: 1500, h: 2000 } }, { ...item('4'), rect: { x: 0, y: 1500, w: 400, h: 200 } }] }], transitions: [] });
  put(path.join(intel, 'knowledge.json'), { schema_name: 'reference-knowledge', evidence_fingerprint: 'e', visits: [{ visit: 0, purpose: 'p', adds: 'x', treatment: 'explain' }] });
  const run = x => { put(path.join(intel, 'story.json'), { schema_name: 'reference-story', evidence_fingerprint: 'e', title: 'T', chapters: [{ id: 'c', title: 'C', steps: [{ id: 'i', visit: 0, type: 'MODAL', title: 'i', narration: ['Words here.'] }, { id: 'x', visit: 0, type: 'TOOLTIP', title: 'x', narration: ['Words here.'], ...x }, { id: 'z', visit: 0, type: 'MODAL', title: 'z', narration: ['Words here.'] }] }] });
    const r = spawnSync(process.execPath, [path.join(__dirname, '../evidence/generate.js'), '--input', rec, '--intel', intel, '--output', path.join(root, 'out'), '--check'], { encoding: 'utf8' }); return r.stdout + r.stderr; };
  try {
    assert.match(run({ explain: ['1', '#2'] }), /Structure valid/); assert.match(run({ explain: null }), /Structure valid/);
    assert.match(run({}), /needs an explanation target/); assert.match(run({ explain: ['1', '9'] }), /#9 is not on screen/);
    assert.match(run({ explain: ['1', '4'] }), /too far apart/);
    const know = steps => put(path.join(intel, 'knowledge.json'), { schema_name: 'reference-knowledge', evidence_fingerprint: 'e', capabilities: [{ id: 'cap', name: 'Cap', role: 'essential', grounding: ['screen'], steps }], visits: [{ visit: 0, purpose: 'p', treatment: 'explain' }] });
    know(['i']); assert.match(run({ explain: '1' }), /"Cap" is essential, but no step explains it/); know(['x']); assert.doesNotMatch(run({ explain: '1' }), /essential/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
