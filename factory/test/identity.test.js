'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Business identity (docs/contracts/identity.md): values are identified by product, declared scope, world, asset and
// field, never by text alone; customer worlds v2 key translations by identity; the v1 → v2 upgrade. Synthetic
// workspaces in temporary folders; each scenario runs in a child process with its own FACTORY_WORKSPACE.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const F = path.resolve(__dirname, '..'), CLI = path.join(F, 'factory.js');
const write = (ws, rel, data) => { const f = path.join(ws, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data, null, 1) + '\n'); return f; };
const inWs = (ws, body) => JSON.parse(execFileSync(process.execPath, ['-e', 'const F = ' + JSON.stringify(F) + ', ID = require(F + "/content/identity.js"), WD = require(F + "/content/world.js"); console.log(JSON.stringify((() => {' + body + '})()))'],
  { env: { ...process.env, FACTORY_WORKSPACE: ws }, encoding: 'utf8' }));
const cli = (ws, args) => { try { return execFileSync(process.execPath, [CLI, ...args], { cwd: os.tmpdir(), env: { ...process.env, FACTORY_WORKSPACE: ws }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return String(e.stdout || '') + String(e.stderr || ''); } };

// two recording worlds: "Customer Number" is a term name in one and a subdomain example in the other
function workspace() {
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'id-'));
  write(ws, 'workspace.json', { schema_name: 'factory-workspace', schema_version: '1', layout: 2 });
  for (const [rec, ent] of [['rec-a', { from: 'x1', to: 'Customer Number', asset: 'term:customer-number', field: 'name' }], ['rec-b', { from: 'x2', to: 'Customer Number', asset: 'subdomain:contact', field: 'examples' }]]) {
    write(ws, 'library/worlds/' + rec + '/world.json', { schema_name: 'business-world', schema_version: '1', recording: rec, product: 'cdgc', industry: 'insurance', organization: 'Example', terms: ['Example'],
      entities: [ent, { from: 'y', to: 'Human Resources', asset: 'domain:hr', field: 'name' }], elements: [], keep: [] });
    write(ws, 'library/references/guides/g-' + rec + '/_internal/source.json', { recording: rec, maps: [{ file: 'private-map.json', private: true }] });
    write(ws, 'library/references/guides/g-' + rec + '/_internal/private-map.json', { entities: [{ from: 'A Real Person', to: 'Jordan Lee' }] });
  }
  return ws;
}

test('identity: a value is identified by product, world, asset and field; one text can carry two identities', () => {
  const ws = workspace();
  const r = inWs(ws, 'const m = ID.ofReferences(["guide-reference:g-rec-a", "guide-reference:g-rec-b"]); return { cn: m.get("Customer Number").map(i => i.asset + " " + i.field), hr: m.get("Human Resources").length, p: m.get("Jordan Lee").map(i => i.asset) };');
  assert.deepStrictEqual(r.cn, ['term:customer-number name', 'subdomain:contact examples']);
  assert.strictEqual(r.hr, 2, 'without tenant evidence (no recordings here), the same asset id in two worlds stays two identities');
  assert.deepStrictEqual(r.p, ['placeholder:person/jordan-lee', 'placeholder:person/jordan-lee'], 'privacy placeholders are identified by the placeholder, never by the real name (two worlds, no tenant evidence: two identities)');
});

test('identity: same() needs the same product, asset and field, in the same world or the same DECLARED scope; a shared host is not enough', () => {
  const ws = workspace();
  const r = inWs(ws, `const a = { product: 'cdgc', tenant_host: 'h1', scope: null, world: 'w1', asset: 'domain:hr', field: 'name' };
    return [ID.same(a, { ...a }), ID.same(a, { ...a, world: 'w2' }), ID.same(a, { ...a, world: 'w2', tenant_host: 'h2' }),
      ID.same({ ...a, scope: 'org-1' }, { ...a, world: 'w2', scope: 'org-1' }), ID.same({ ...a, scope: 'org-1' }, { ...a, world: 'w2', scope: 'org-2' }),
      ID.same(a, { ...a, field: 'description' }), ID.same(a, { ...a, product: 'mdm' }), ID.same(a, null)];`);
  assert.deepStrictEqual(r, [true, false, false, true, false, false, false, false], 'one world, or one declared organization scope; the same host in two worlds stays two identities');
});

test('identity: a declared organization scope joins two recording worlds; without it they stay isolated', () => {
  const ws = workspace();
  const q = 'const m = ID.ofReferences(["guide-reference:g-rec-a", "guide-reference:g-rec-b"]); return { hr: m.get("Human Resources").length, p: m.get("Jordan Lee").length, scope: ID.scopeOf("rec-a"), other: ID.sameScope("rec-a") };';
  const before = inWs(ws, q);
  write(ws, 'library/organizations.json', { schema_name: 'organizations', schema_version: '1', scopes: [{ id: 'org-1', recordings: ['rec-a', 'rec-b'], statement: 'test', at: '2026-12-09' }] });
  const after = inWs(ws, q);
  assert.deepStrictEqual(before, { hr: 2, p: 2, scope: null, other: [] });
  assert.deepStrictEqual(after, { hr: 1, p: 1, scope: 'org-1', other: ['rec-b'] });
});

test('identity: customer world v2 reuses a translation only for the same identity; same text, another asset is not known', () => {
  const ws = workspace();
  const r = inWs(ws, `const ids = ID.ofReferences(["guide-reference:g-rec-a", "guide-reference:g-rec-b"]), term = ids.get("Customer Number")[0], sub = ids.get("Customer Number")[1];
    const r1 = WD.recordCustomer("acme", [{ value: "Customer Number", to: "Member ID", identities: [term] }], "guide-1");
    const r2 = WD.recordCustomer("acme", [{ value: "Customer Number", to: "Member ID", identities: [term] }], "guide-2");
    const r3 = WD.recordCustomer("acme", [{ value: "Customer Number", to: "Account Ref", identities: [term] }], "guide-3");
    const cw = WD.customer("acme"), kTerm = WD.known(cw, "Customer Number", [term]), kSub = WD.known(cw, "Customer Number", [sub]);
    return { r1: r1.added, r2: r2.added, r3: r3.overrides.length, v: cw.schema_version, n: cw.entries.length, kTerm: kTerm.entry && kTerm.entry.to, kSub: [kSub.entry, kSub.other.length] };`);
  assert.deepStrictEqual([r.r1, r.r2, r.r3, r.v, r.n], [1, 0, 1, '2', 1], 'added once, never duplicated; a different translation is an override, never a change');
  assert.strictEqual(r.kTerm, 'Member ID');
  assert.deepStrictEqual(r.kSub, [null, 1], 'the subdomain example with the same text is not the term name');
});

test('identity: workspace migrate upgrades a v1 customer world (dry run first, v1 kept), resolving identities from the guide pins', () => {
  const ws = workspace();
  write(ws, 'experiences/acme/profile/world.json', { schema_name: 'customer-world', schema_version: '1', customer: 'acme', values: {
    'Customer Number': { to: 'Member ID', guide: 'o1', at: '2026-12-01' }, 'Jordan Lee': { to: 'Omar Saleh', asset: 'person:omar', type: 'person', guide: 'o1', at: '2026-12-01' }, 'Unknown Text': { to: 'Something', guide: 'o1', at: '2026-12-01' } } });
  write(ws, 'experiences/acme/guides/o1/_internal/compose/pins.json', { pins: [{ reference: 'guide-reference:g-rec-a', revision: 'r' }, { reference: 'guide-reference:g-rec-b', revision: 'r' }] });
  const dry = cli(ws, ['workspace', 'migrate']);
  assert.match(dry, /3 translation\(s\) → 5 entr\(ies\); 2 with identity, 1 without/); assert.match(dry, /Customer Number \(term:customer-number name; subdomain:contact examples\)/);
  assert.match(cli(ws, ['doctor']), /customer world acme: v1/);
  cli(ws, ['workspace', 'migrate', '--apply']);
  const w = JSON.parse(fs.readFileSync(path.join(ws, 'experiences', 'acme', 'profile', 'world.json'), 'utf8'));
  assert.strictEqual(w.schema_version, '2'); assert.strictEqual(w.entries.length, 5);
  assert.deepStrictEqual(w.entries.filter(e => e.value === 'Jordan Lee').map(e => [e.to, e.identity.asset, e.identity.world, e.customer_asset]),
    [['Omar Saleh', 'placeholder:person/jordan-lee', 'rec-a', 'person:omar'], ['Omar Saleh', 'placeholder:person/jordan-lee', 'rec-b', 'person:omar']]);
  assert.strictEqual(w.entries.find(e => e.value === 'Unknown Text').identity, null, 'no evidence: identity null, stated explicitly');
  assert.ok(fs.existsSync(path.join(ws, '_migration', 'acme.world.v1.json')), 'the v1 file is kept');
  assert.doesNotMatch(cli(ws, ['doctor']), /customer world acme: v1/);
});

test('identity: `recording organization` records a declared scope with the user statement; one scope per recording; a shared host is never used', () => {
  const ws = workspace();
  const none = cli(ws, ['recording', 'organization']);
  assert.match(none, /No organization scope declared/);
  assert.match(cli(ws, ['recording', 'organization', 'org-1', '--recordings', 'rec-a']), /usage/, 'a statement is required');
  assert.match(cli(ws, ['recording', 'organization', 'org-1', '--recordings', 'rec-a,nope', '--statement', 'same tenant account']), /no recording nope/);
  assert.match(cli(ws, ['recording', 'organization', 'org-1', '--recordings', 'rec-a,rec-b', '--statement', 'Both captured in our own sandbox org']), /Organization scope org-1: rec-a, rec-b/);
  assert.match(cli(ws, ['recording', 'organization', 'org-2', '--recordings', 'rec-b', '--statement', 'x']), /one organization scope only/);
  const f = JSON.parse(fs.readFileSync(path.join(ws, 'library', 'organizations.json'), 'utf8'));
  assert.deepStrictEqual(f.scopes.map(s => [s.id, s.recordings, s.statement]), [['org-1', ['rec-a', 'rec-b'], 'Both captured in our own sandbox org']]);
});

test('identity: a customer world of an unknown major version is refused, never read as an older one; minor versions and unknown fields are kept', () => {
  const ws = workspace();
  write(ws, 'experiences/acme/profile/world.json', { schema_name: 'customer-world', schema_version: '3', customer: 'acme', entries: [] });
  assert.match(inWs(ws, 'try { WD.customer("acme"); return "read"; } catch (e) { return e.message; }'), /newer than this engine/);
  write(ws, 'experiences/acme/profile/world.json', { schema_name: 'customer-world', schema_version: '2.1', customer: 'acme', entries: [], extension: { x: 1 } });
  assert.deepStrictEqual(inWs(ws, 'const w = WD.customer("acme"); return [w.v1 || false, w.extension];'), [false, { x: 1 }]);
});
