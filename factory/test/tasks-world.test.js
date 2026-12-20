'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// GLC closure group B: private-data contexts and organization scope (guides/tasks.js), world coverage of entered values,
// organization names, product hints (content/world.js). Synthetic data only; temporary recordings/worlds are removed.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const TK = require('../guides/tasks.js'), WD = require('../content/world.js'), PATHS = require('../platform/paths.js'), T = require('../content/text.js');
const STORE = require('../platform/store.js');

const rect = (x, y, w, h) => ({ x, y, w, h });
const it = (id, kind, region, label, r) => ({ id: String(id), kind, region, label, rect: r });
const screen = (key, items) => ({ node_key: key, name: key, url_path: '/' + key, viewport: { width: 1440 }, items });
const evOf = screens => ({ screens, recorded_sequence: screens.map(s => ({ node_key: s.node_key })), transitions: screens.map(() => ({ candidates: [] })) });
const P = ents => ({ ents, clean: s => T.personalizeText(String(s), { entities: ents }) });

// A stakeholder area: heading, then an avatar button and a short name below it; "Info Tip" sits beside the heading on every screen
function area(key, who) {
  return screen(key, [
    it(1, 'heading', 'main', 'Stakeholders', rect(100, 100, 400, 24)),
    it(2, 'button', 'main', 'Info Tip', rect(220, 104, 15, 15)),
    it(3, 'button', 'main', who, rect(100, 150, 35, 35)),
    it(4, 'text', 'main', 'Created By', rect(100, 300, 69, 17)),
    it(5, 'button', 'main', who + ' Zedman', rect(100, 325, 35, 35)),
    it(6, 'button', 'main', 'View All', rect(380, 190, 46, 15)),
  ]);
}

test('private check: a person-shaped value under a stakeholder / created-by label is a person; native labels are not', () => {
  const ev = evOf([area('a', 'Riley'), area('b', 'Riley')]);
  const found = TK.uncovered(ev, P([]));
  const labels = found.map(f => f.label);
  assert.ok(labels.includes('Riley Zedman'), 'the name under "Created By" is found: ' + labels);   // directly below the label
  assert.ok(!labels.includes('Info Tip') && !labels.includes('View All') && !labels.includes('Created By'), 'native labels are never flagged: ' + labels);
});

test('private check: a list option under a label-like option is not a person (same kind and left edge)', () => {
  const ev = evOf([screen('a', [it(1, 'text', 'main', 'Governance Owner', rect(300, 200, 118, 17)), it(2, 'text', 'main', 'Governance Auditor', rect(300, 240, 162, 17))])]);
  assert.deepStrictEqual(TK.uncovered(ev, P([])), []);
});

test('private check: forms of a mapped person (initials, user name, short name) are flagged wherever they show', () => {
  const ev = evOf([screen('a', [
    it(1, 'text', 'header', 'RZ', rect(10, 10, 30, 30)),   // avatar initials: also persistent chrome
    it(2, 'button', 'table', 'rzedman', rect(10, 80, 60, 20)),
    it(3, 'button', 'main', 'Riley Z.', rect(10, 120, 60, 20)),
    it(4, 'button', 'main', 'Create', rect(10, 160, 60, 20)),
    it(5, 'text', 'main', 'Some text', rect(10, 200, 60, 20)),
  ])]);
  const found = TK.uncovered(ev, P([{ from: 'Riley Zedman', to: 'Alex Rivera', match: 'words' }]));
  assert.deepStrictEqual(found.map(f => f.shape + ':' + f.label).sort(), ['initials:RZ', 'person name:Riley Z.', 'user name:rzedman']);
  assert.deepStrictEqual(TK.formsOf('Riley Zedman').filter(([s]) => s === 'initials').map(x => x[1]).includes('RZ'), true);
});

test('private check: only the exact texts of the keep list are passed over; other people are still flagged', () => {
  const ev = evOf([area('a', 'Riley'), area('b', 'Riley')]);
  assert.deepStrictEqual(TK.uncovered(ev, { ...P([]), keep: ['Riley Zedman'] }).map(f => f.label).filter(l => l === 'Riley Zedman'), []);
  assert.ok(TK.uncovered(ev, { ...P([]), keep: ['Riley Zed', 'riley zedman'] }).some(f => f.label === 'Riley Zedman'), 'a partial or differently written text keeps nothing');
});

// ---- temporary guide recordings: tenant scope of fixMap and product hints ----
function tmpRec(id, host, entities, titles) {
  const dir = PATHS.recordings('guides', id), cat = path.join(dir, '_internal', 'catalog');
  fs.mkdirSync(cat, { recursive: true });
  fs.writeFileSync(path.join(dir, '_internal', 'flow.json'), JSON.stringify({ schema_name: 'flow', source_fingerprint: 'x' }));
  fs.writeFileSync(path.join(dir, '_internal', 'captures-manifest.json'), JSON.stringify({ captures: (titles || ['Home | Demo Product']).map((t, i) => ({ id: 'c' + i, original_url: 'https://' + host + '/area/' + i, source_name: t })) }));
  if (entities) fs.writeFileSync(path.join(cat, 'private-map.json'), JSON.stringify({ entities }));
  return dir;
}
// runs in a child process with its own temporary workspace (FACTORY_WORKSPACE): organizations.json is never written to the live workspace
function isolated(fn) {
  const os = require('os'), ws = fs.mkdtempSync(path.join(os.tmpdir(), 'org-'));
  try {
    const out = require('child_process').execFileSync(process.execPath, ['-e', 'const F = ' + JSON.stringify(path.resolve(__dirname, '..')) + '; (' + fn.toString() + ')(F)'],
      { env: { ...process.env, FACTORY_WORKSPACE: ws }, encoding: 'utf8' });
    return JSON.parse(out.trim().split(String.fromCharCode(10)).pop());
  } finally { fs.rmSync(ws, { recursive: true, force: true }); }
}
test('private map reuse: only between recordings of one DECLARED organization; a shared host alone shares nothing', () => {
  const r = isolated(F => {
    const fs = require('fs'), path = require('path'), PATHS = require(F + '/platform/paths.js'), TK = require(F + '/guides/tasks.js');
    const rec = (id, host, entities) => { const dir = PATHS.recordings('guides', id), cat = path.join(dir, '_internal', 'catalog'); fs.mkdirSync(cat, { recursive: true });
      fs.writeFileSync(path.join(dir, '_internal', 'flow.json'), JSON.stringify({ schema_name: 'flow', source_fingerprint: 'x' }));
      fs.writeFileSync(path.join(dir, '_internal', 'captures-manifest.json'), JSON.stringify({ captures: [{ id: 'c0', original_url: 'https://' + host + '/area/0', source_name: 'Home | Demo Product' }] }));
      if (entities) fs.writeFileSync(path.join(cat, 'private-map.json'), JSON.stringify({ entities })); };
    rec('a', 'shared.example.invalid', null); rec('b', 'shared.example.invalid', [{ from: 'Pat Doe', to: 'Sam Reuse', match: 'words' }]);
    rec('c', 'shared.example.invalid', [{ from: 'Kim Roe', to: 'Lee OtherOrg', match: 'words' }]);
    const fix = () => { fs.rmSync(path.join(PATHS.recordings('guides', 'a'), '_internal', 'catalog', 'private-map.json'), { force: true }); const orig = console.log, said = []; console.log = m => said.push(m);
      try { TK.fixMap('a', [{ label: 'Pat Doe', shape: 'person name', steps: [1], where: [] }, { label: 'Kim Roe', shape: 'person name', steps: [1], where: [] }], { map: null, ents: [] }); } finally { console.log = orig; }
      const m = JSON.parse(fs.readFileSync(path.join(PATHS.recordings('guides', 'a'), '_internal', 'catalog', 'private-map.json'), 'utf8')).entities;
      return { pat: m.find(e => e.from === 'Pat Doe').to, kim: m.find(e => e.from === 'Kim Roe').to, note: said.join(' ') }; };
    const before = { host: TK.tenantOf('a') === TK.tenantOf('c'), same: TK.sameOrganization('a').same, ...fix() };
    fs.mkdirSync(path.dirname(PATHS.organizations()), { recursive: true }); fs.writeFileSync(PATHS.organizations(), JSON.stringify({ schema_name: 'organizations', schema_version: '1', scopes: [{ id: 'org-1', recordings: ['a', 'b'], statement: 'test', at: '2026-12-09' }] }));
    const after = { same: TK.sameOrganization('a').same, ...fix() };
    console.log(JSON.stringify({ before, after }));
  });
  assert.strictEqual(r.before.host, true, 'all three share one application host');
  assert.deepStrictEqual(r.before.same, [], 'no declaration: no recording shares replacements');
  assert.notStrictEqual(r.before.pat, 'Sam Reuse'); assert.notStrictEqual(r.before.kim, 'Lee OtherOrg');
  assert.ok(/not reused/.test(r.before.note) && !/example.invalid/.test(r.before.note), 'a note, without the host: ' + r.before.note);
  assert.deepStrictEqual(r.after.same, ['b']);
  assert.strictEqual(r.after.pat, 'Sam Reuse', 'declared organization: one person, one placeholder');
  assert.notStrictEqual(r.after.kim, 'Lee OtherOrg', 'an undeclared recording on the same host stays isolated');
});

test('product hints: title segments and URL path areas, never the tenant host', () => {
  const id = 'zz-h-' + process.pid, dir = tmpRec(id, 'tenant.example.invalid', null, ['Cloud Catalog | Home | Dashboard', 'Cloud Catalog | Asset | Overview', 'Cloud Catalog | Asset | Overview']);
  try {
    const ev = evOf([screen('a', [it(1, 'heading', 'header', 'Cloud Catalog', rect(0, 0, 100, 20)), it(2, 'button', 'header', 'Help', rect(0, 0, 10, 10))])]);
    const H = TK.productHints(id, ev, { clean: s => s }, TK.facts(ev));
    assert.deepStrictEqual(H.header, ['"Cloud Catalog" (1 screens)']);
    assert.ok(H.first[0].startsWith('"Cloud Catalog"') && H.last[0].startsWith('"Overview"'), JSON.stringify(H));
    assert.ok(H.paths[0].startsWith('/area') && !JSON.stringify(H).includes('example.invalid'));
    assert.strictEqual(H.hosts, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// ---- world: organization names, entered values in coverage ----
const wfile = rec => PATHS.worlds(rec, 'world.json');
function tmpWorld(rec, w) { fs.mkdirSync(path.dirname(wfile(rec)), { recursive: true }); fs.writeFileSync(wfile(rec), JSON.stringify({ schema_name: 'business-world', schema_version: '1', recording: rec, product: 'zz-prod', industry: 'Retail', terms: ['retail'], keep: [], elements: [], ...w })); }
test('world check: typed values and business keeps never name the organization (own or another world of the product)', () => {
  const a = 'zz-wa-' + process.pid, b = 'zz-wb-' + process.pid;
  try {
    tmpWorld(a, { organization: 'Maple Court', entities: [
      { from: 'Old description', to: 'Serves Maple Court shoppers', asset: 'domain:one', field: 'description' },
      { from: 'Old name', to: 'Maple_Court Ledger', asset: 'domain:two', field: 'name' },
      { from: 'Other', to: 'Used by Birch Hill staff', asset: 'domain:three', field: 'description' },
      { from: 'Tenant label', to: 'Tenant label', asset: 'domain:four', field: 'name' },
      { from: 'Clean', to: 'Stores and orders', asset: 'domain:five', field: 'description' }],
    keep: [{ text: 'MapleCourt Warehouse', class: 'business' }, { text: 'MapleCourt Warehouse (system)', class: 'technical' }] });
    tmpWorld(b, { organization: 'Birch Hill', entities: [] });
    const r = WD.check(a, { coverage: false }), org = r.E.filter(e => /organization/.test(e));
    assert.strictEqual(org.length, 4, r.E.join('\n'));
    assert.ok(org.some(e => /another world/.test(e) && /Birch Hill/.test(e)) && org.some(e => /Maple_Court Ledger/.test(e)) && org.some(e => /keep/.test(e)));
    assert.ok(!org.some(e => /Tenant label|Stores and orders/.test(e)));
    assert.strictEqual(WD.orgIn('The Mapleton store', WD.orgNames({ recording: 'x', product: 'zz-prod', organization: 'Maple Court' })), null);   // a partial word is no match
  } finally { for (const x of [a, b]) fs.rmSync(path.dirname(wfile(x)), { recursive: true, force: true }); }
});

test('world coverage: an entered value is listed with its field and steps even when navigation also shows it; dependencies are marked', () => {
  const rec = 'zz-wc-' + process.pid, dir = PATHS.recordings('guides', rec), prev = path.join(dir, '_internal', 'previews'), ev = path.join(dir, '_internal', 'catalog', 'evidence');
  const page = html => '<html><script>const DATA = "' + STORE.gz(html) + '";</script></html>';
  try {
    fs.mkdirSync(prev, { recursive: true }); fs.mkdirSync(ev, { recursive: true });
    const s1 = '<main><label>Search</label><input aria-label="Find assets" data-testid="search" value="orders"><table><tr><td>Orders table</td></tr></table></main>';
    const s2 = '<main><nav><a>Zeta Warehouse</a></nav><input aria-label="Name" value="Zeta Warehouse"><select><option selected>Draft status</option></select><p>Orders table</p></main>';
    const s3 = '<main><nav><a>Zeta Warehouse</a></nav><h1>Zeta Warehouse</h1></main>';
    ['n1', 'n2', 'n3'].forEach((k, i) => fs.writeFileSync(path.join(prev, k + '.html'), page([s1, s2, s3][i])));
    const evd = evOf([screen('n1', [it(1, 'input', 'main', 'orders', rect(0, 0, 10, 10)), it(2, 'text', 'table', 'Orders table', rect(0, 50, 10, 10))]),
      screen('n2', [it(1, 'link', 'nav', 'Zeta Warehouse', rect(0, 0, 10, 10)), it(2, 'text', 'main', 'Orders table', rect(0, 50, 10, 10))]), screen('n3', [it(1, 'link', 'nav', 'Zeta Warehouse', rect(0, 0, 10, 10))])]);
    fs.writeFileSync(path.join(ev, 'evidence.json'), JSON.stringify(evd));
    tmpWorld(rec, { organization: 'Zed Corp', entities: [], keep: [] });
    const cv = WD.coverage(rec), by = new Map(cv.items.map(i => [i.text, i]));
    const z = by.get('Zeta Warehouse'); assert.ok(z && z.entered, 'listed: ' + JSON.stringify(cv.items.map(i => i.text)));
    assert.strictEqual(z.entered.field, 'Name'); assert.strictEqual(z.entered.steps, '2'); assert.strictEqual(z.frequent, false);
    const o = by.get('orders'); assert.ok(o && o.entered && o.entered.kind === 'search query', 'search text listed');
    assert.deepStrictEqual(o.entered.dep, null);   // the result row says "Orders table", not the search text itself
    assert.ok(!by.has('Draft status'), 'a selected option (a native list choice) is kept');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(path.dirname(wfile(rec)), { recursive: true, force: true }); }
});

test('discovery: a progress marker is a text a persistent label gains and loses; an object name or a list counter is content (L-101, L-137)', () => {
  const nav = l => ({ region: 'nav', kind: 'link', label: l }), N = 12;
  const labels = k => [nav('Customer Onboarding Step Two' + (k >= 3 && k <= 6 ? ' has unsaved changes' : '')), ...(k >= 5 ? [nav('send email notifications now')] : []), nav('Showing 1 - 20 of ' + (k < 8 ? 42 : 43) + ' items')];
  const ev = { recorded_sequence: Array.from({ length: N }, (_, k) => ({ node_key: 'n' + k })), transitions: [],
    screens: Array.from({ length: N }, (_, k) => ({ node_key: 'n' + k, url_path: '/p', items: labels(k + 1) })) };
  assert.deepStrictEqual(TK.analyze(ev).markers, [{ text: 'has unsaved changes', from: 3, to: 6, gone: 7 }]);
});

test('world check: a text is either kept or mapped; a typed keep list counts item by item, and a content map over the world honours its items (L-191)', () => {
  const a = 'zz-wk-' + process.pid;
  try {
    tmpWorld(a, { organization: 'Maple Court', entities: [
      { from: 'mrn', to: 'case_ref', asset: 'field:mrn', field: 'name', naming: 'technical' },
      { from: 'Old name', to: 'Stores and Orders', asset: 'domain:one', field: 'name' }],
    keep: [{ text: 'mrn, patient_id; blood_type', class: 'technical' }] });
    const r = WD.check(a, { coverage: false }), hit = r.E.filter(e => /is kept \(keep list\) and mapped/.test(e));
    assert.strictEqual(hit.length, 1, r.E.join('\n')); assert.ok(/"mrn"/.test(hit[0]));
    // the effective map of a guide whose own content map keeps a typed list: the world's entry for a listed item does not apply
    const eff = WD.effective(WD.load(a), { entities: [], keep: [{ text: 'mrn, patient_id' }] });
    assert.ok(!eff.entities.some(e => e.from === 'mrn') && eff.entities.some(e => e.from === 'Old name'));
  } finally { fs.rmSync(path.dirname(wfile(a)), { recursive: true, force: true }); }
});
