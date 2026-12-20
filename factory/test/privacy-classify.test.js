'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Recorder-centred privacy (L-191, L-192): the recorder's environment and the users in operational places are protected; business
// content (records, sample names and addresses, profiling results, column names) is never inspected. Typed keep lists never exempt
// a person. The privacy level decides business e-mail addresses. Synthetic data only.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const PV = require('../content/privacy.js'), T = require('../content/text.js'), PATHS = require('../platform/paths.js');

const rect = (x, y, w, h) => ({ x, y, w, h });
let n = 0;
const it = (kind, region, label, r) => ({ id: String(++n), kind, region, label, rect: r });
const screen = (key, items) => ({ node_key: key, name: key, url_path: '/' + key, viewport: { width: 1440 }, items });
const evOf = screens => ({ screens, recorded_sequence: screens.map(s => ({ node_key: s.node_key })), transitions: screens.map(() => ({ candidates: [] })) });
const P = (ents = [], keep = [], privacy) => ({ ents, keep, map: { entities: ents, keep, ...(privacy ? { privacy } : {}) }, clean: s => T.personalizeText(String(s), { entities: ents }) });
const labels = found => found.map(f => f.label).sort();

// A table: a "table" item whose label lists its headers (as the evidence writes it), header cells and rows of cells.
function table(heads, rows, { x = 100, y = 200, colW = 220, rowH = 32, rowButton = false } = {}) {
  const items = [it('table', 'main', heads.join(' | '), rect(x, y, colW * heads.length, rowH * (rows.length + 1)))];
  heads.forEach((h, c) => items.push(it('text', 'table', h, rect(x + c * colW, y, 120, 20))));
  rows.forEach((row, r) => {
    const ry = y + rowH * (r + 1);
    if (rowButton) items.push(it('button', 'table', row.join(' '), rect(x, ry, colW * heads.length, rowH - 4)));
    row.forEach((v, c) => items.push(it('text', 'table', v, rect(x + c * colW, ry + 4, Math.min(200, 8 * v.length), 18))));
  });
  return items;
}
const PROFILE_ROWS = [['primary_care_physician', 'String', '2.10%'], ['insurance_plan', 'String', '0.00%'], ['blood_type', 'String', '1.30%'], ['patient_email', 'String', '98.00%'], ['mrn', 'Integer', '0.00%']];

test('profiling results: column names, data types and rows are never inspected (the reported bug), at every level', () => {
  const ev = evOf([screen('profile', [it('heading', 'main', 'Profile Results', rect(100, 100, 300, 30)), ...table(['Columns', 'Inferred Data Type', '% Null'], PROFILE_ROWS, { rowButton: true })])]);
  for (const level of [undefined, 'trusted', 'cautious', 'extended']) assert.deepStrictEqual(labels(PV.uncovered(ev, P([], [], level && { level }))), [], String(level));
});

test('MDM customer records stay as recorded; the operational user beside them is replaced (extended counts the name columns too)', () => {
  const ev = evOf([screen('customers', table(['Full Name', 'Email', 'Phone', 'Last Modified By'], [
    ['Jordan Mills', 'jordan.mills@acme-demo.com', '555-0100', 'avery_stone'], ['Maria Lopez', 'maria.lopez@acme-demo.com', '555-0101', 'avery_stone'], ['Kim Park', 'kim.park@acme-demo.com', '555-0102', 'Riley Stone']]))]);
  assert.deepStrictEqual(labels(PV.uncovered(ev, P([], [], { level: 'trusted' }))), ['Riley Stone', 'avery_stone'], 'customers are business content; who modified them is a user');
  assert.deepStrictEqual(labels(PV.uncovered(ev, P([], [], { level: 'extended' }))), ['Jordan Mills', 'Kim Park', 'Maria Lopez', 'Riley Stone', 'avery_stone'], 'extended: name columns hold people');
});

test('CDGC: a small asset table needs no peers; owners and creators are users whatever their spelling', () => {
  const ev = evOf([screen('fields', table(['Field', 'Data Type', 'Owner'], [['blood_type', 'varchar(20)', 'Jordan Mills'], ['insurance_plan', 'varchar(40)', 'Jordan Mills']])),
    screen('assets', table(['Asset', 'Created By', 'Owner'], [['Sales Report', 'john_smith', 'AHMAD ALI'], ['Churn Model', 'mchen', 'Riley Stone']])), screen('logins', table(['Login', 'Status'], [['a_khan', 'Active'], ['j.lee', 'Active']]))]);
  assert.deepStrictEqual(labels(PV.uncovered(ev, P())), ['AHMAD ALI', 'Jordan Mills', 'Riley Stone', 'a_khan', 'j.lee', 'john_smith', 'mchen']);
});

test('user administration: a list that shows the recorder (or an address at the recorder\'s domain) is a list of users', () => {
  const rows = [['patdoe', 'Pat Doe', 'pat.doe@corp-tenant.io'], ['rpatel', 'Riley Patel', 'riley.patel@corp-tenant.io'], ['data_stewards', 'Data Stewards', 'stewards@corp-tenant.io']];
  const users = evOf([screen('users', table(['User Name', 'Full Name', 'Email'], rows))]);
  const rec = [{ from: 'Pat Doe', to: 'Alex Rivera', match: 'words', kind: 'person' }, { from: 'pat.doe@corp-tenant.io', to: 'alex.rivera@example.com', match: 'words', kind: 'e-mail' }];
  assert.deepStrictEqual(labels(PV.uncovered(users, P(rec))), ['Data Stewards', 'Riley Patel', 'data_stewards', 'patdoe', 'rpatel'], 'every account in a list of users is replaced (a group account too: replacing a synthetic name costs nothing)');
  // the same columns without the recorder: a business list (contacts, customers), not inspected
  const contacts = evOf([screen('contacts', table(['Full Name', 'Email', 'City'], [['Riley Patel', 'riley@shop-demo.com', 'Austin'], ['Kim Park', 'kim@shop-demo.com', 'Leeds']]))]);
  assert.deepStrictEqual(labels(PV.uncovered(contacts, P(rec))), []);
  // anchored by the recorder's domain alone (the recorder is not in the list)
  const team = evOf([screen('team', table(['Full Name', 'Email'], [['Riley Patel', 'riley.patel@corp-tenant.io']]))]);
  assert.deepStrictEqual(labels(PV.uncovered(team, P(rec))), ['Riley Patel']);
});

test('a form of a known person is flagged wherever it appears (also as a column name)', () => {
  const ev = evOf([screen('profile', table(['Columns', 'Inferred Data Type'], [['patdoe', 'String'], ['region_code', 'String']]))]);
  assert.deepStrictEqual(labels(PV.uncovered(ev, P([{ from: 'Pat Doe', to: 'Alex Rivera', match: 'words' }]))), ['patdoe']);
});

test('typed keep lists: an item never exempts a person (a conflict to resolve); the whole text is the user\'s decision', () => {
  const ev = evOf([screen('p', table(['Owner'], [['Jordan Lee'], ['Doe, Jordan'], ['rpatel']]))]);
  const C = PV.classify(ev, P([], ['Doe, Jordan', 'Smith, Jordan Lee']));
  assert.deepStrictEqual(labels(C.found), ['rpatel']);
  assert.deepStrictEqual(labels(C.conflicts), ['Jordan Lee'], '"Doe, Jordan" is kept whole; its item does not protect Jordan Lee');
  assert.deepStrictEqual(labels(PV.classify(ev, P([], ['rpatel'])).found), ['Jordan Lee'], 'an explicit single entry is kept');
  const both = PV.classify(ev, P([{ from: 'Jordan Lee', to: 'Riley Patel', match: 'words' }], ['Jordan Lee']));
  assert.ok(both.conflicts.some(c => c.label === 'Jordan Lee' && /mapped and also kept/.test(c.why)));
  assert.strictEqual(PV.classify(ev, P([], ['zz_not_here, rpatel'])).unmatched, 1, 'a keep item that matches nothing is reported');
});

test('one keep reader: lists, sentences and explicit entries read the same everywhere', () => {
  assert.deepStrictEqual(T.keepTexts('mrn, patient_id; blood_type'), ['mrn, patient_id; blood_type', 'mrn', 'patient_id', 'blood_type']);
  assert.deepStrictEqual(T.keepTexts({ text: 'Records are reviewed monthly, quarterly and yearly.' }), ['Records are reviewed monthly, quarterly and yearly.']);
  assert.deepStrictEqual(T.keepTexts({ text: 'Doe, Jordan' }), ['Doe, Jordan', 'Doe', 'Jordan']);
  assert.deepStrictEqual(T.keepTexts('Customer Master'), ['Customer Master']);
  assert.deepStrictEqual(T.keepTexts(''), []);
});

test('e-mail rule: legacy maps keep the placeholder, new business maps keep addresses, levels decide the rest', () => {
  const html = '<p>a.b@shop-demo.com c@example.com pat.doe@corp-tenant.io</p>', run = map => T.personalize(html, T.compile({ entities: [], ...map }, null), null).html;
  assert.strictEqual(run({}), '<p>demo.user@example.com demo.user@example.com demo.user@example.com</p>', 'a map written before L-192: unchanged behaviour');
  assert.strictEqual(run({ email: false }), html, 'a new business map: addresses stay');
  const trusted = run({ privacy: { level: 'trusted', domains: ['corp-tenant.io'], salt: 's' } });
  assert.ok(trusted.includes('a.b@shop-demo.com') && trusted.includes('c@example.com') && !trusted.includes('corp-tenant.io'), 'trusted: only the recorder\'s domain');
  const cautious = run({ privacy: { level: 'cautious', salt: 's' } });
  assert.ok(!cautious.includes('shop-demo') && cautious.includes('c@example.com'), 'cautious: business addresses replaced, reserved test domains kept');
});

test('synthetic addresses keep distinct values, repeats, frequencies, patterns and lengths', () => {
  const r = T.emailRule({ level: 'cautious', salt: 'k' }), vals = ['ann.lee@acme-health.com', 'bob.ray@acme-health.com', 'ann.lee@acme-health.com', 'ANN.LEE@acme-health.com', 'zoe77@globex.co.uk'];
  const out = vals.map(r), shape = s => s.replace(/\p{Lu}/gu, 'A').replace(/\p{Ll}/gu, 'a').replace(/\d/g, '9');
  assert.strictEqual(new Set(out.map(s => s.toLowerCase())).size, new Set(vals.map(s => s.toLowerCase())).size, 'distinct values');
  assert.strictEqual(out[0], out[2], 'a repeated value repeats');
  assert.strictEqual(out[3], out[0].toUpperCase().replace(/@.*/, '') + out[0].slice(out[0].indexOf('@')), 'case variants stay one value');
  out.forEach((o, k) => assert.strictEqual(shape(o), shape(vals[k]), 'pattern and length: ' + o));
  assert.strictEqual(out[0].split('@')[1], out[1].split('@')[1], 'one domain, one synthetic domain');
  assert.ok(out.every((o, k) => o !== vals[k]));
});

test('levels: a new map is cautious, credible exposure makes it extended, the user\'s decision outweighs an inherited level', () => {
  const recs = ['zz-pa-' + process.pid, 'zz-pb-' + process.pid];
  for (const r of recs) fs.mkdirSync(path.join(PATHS.recordings('guides', r), '_internal', 'catalog'), { recursive: true });
  const orgF = PATHS.organizations(), had = fs.existsSync(orgF) ? fs.readFileSync(orgF) : null;
  try {
    assert.strictEqual(PV.initialPrivacy(recs[1], [], { n: 0 }).level, 'cautious');
    assert.strictEqual(PV.initialPrivacy(recs[1], [], { n: PV.EXPOSURE_MIN }).level, 'extended');
    assert.throws(() => PV.setLevel(recs[0], 'trusted', ''), /statement/);
    fs.mkdirSync(path.dirname(orgF), { recursive: true });
    fs.writeFileSync(orgF, JSON.stringify({ schema_name: 'organizations', schema_version: '1', scopes: [{ id: 'zz-org', recordings: recs, statement: 'test', at: '2026-12-20' }] }));
    const a = PV.setLevel(recs[0], 'trusted', 'Our demo tenant, synthetic data').map.privacy;
    const b = PV.initialPrivacy(recs[1], [], { n: 0 });
    assert.strictEqual(b.level, 'trusted'); assert.strictEqual(b.source, 'scope'); assert.strictEqual(b.salt, a.salt, 'one address, one synthetic address across the scope');
    assert.strictEqual(PV.initialPrivacy(recs[1], [], { n: PV.EXPOSURE_MIN }).level, 'extended', 'credible exposure outweighs an inherited level');
    assert.strictEqual(PV.setLevel(recs[1], 'extended', 'This one holds production data').map.privacy.level, 'extended', 'the recording\'s own decision outweighs the scope');
    assert.strictEqual(PV.levelOf({ privacy: { level: 'whatever' } }), null);
  } finally { for (const r of recs) fs.rmSync(PATHS.recordings('guides', r), { recursive: true, force: true }); if (had) fs.writeFileSync(orgF, had); else fs.rmSync(orgF, { force: true }); }
});

test('exposure: addresses at the recorder\'s own domain in business content are credible evidence; in operational places they are not', () => {
  const rec = [{ from: 'pat.doe@corp-tenant.io', to: 'alex.rivera@example.com', match: 'words', kind: 'e-mail' }];
  const rows = k => Array.from({ length: k }, (_, j) => ['Case ' + j, 'person' + j + '@corp-tenant.io']);
  assert.strictEqual(PV.exposure(evOf([screen('cases', table(['Case', 'Contact Email'], rows(6)))]), P(rec)).n, 6);
  assert.strictEqual(PV.exposure(evOf([screen('cases', table(['Case', 'Created By'], rows(6)))]), P(rec)).n, 0, 'who created a case is an operational place');
  assert.strictEqual(PV.exposure(evOf([screen('cases', table(['Case', 'Contact Email'], rows(6)))]), P()).n, 0, 'no recorder domain, no signal: business vocabulary is never evidence');
});
