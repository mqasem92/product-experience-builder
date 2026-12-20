'use strict';
require('./env.js');
// Safe updates (docs/contracts/update.md): concept and registry merges, the update plan and its application on temporary Git installations
// (a bare origin, a maintainer clone, a user installation), undo, older installations, the background check and the session notice.
// Isolated: temporary folders only; the real repository is never touched.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const MERGE = require('../update/merge.js'), { insertService } = require('../update/registry.js'), V = require('../update/versions.js');
const SRC = path.join(__dirname, '..', 'update');

const sh = (cwd, ...a) => { const r = spawnSync('git', a, { cwd, encoding: 'utf8' }); if (r.status !== 0) throw new Error('git ' + a.join(' ') + ': ' + r.stderr); return r.stdout.trim(); };
const write = (root, files) => { for (const [p, t] of Object.entries(files)) { const f = path.join(root, p); if (t === null) { fs.rmSync(f, { force: true }); continue; } fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); } };
const read = (root, p) => fs.readFileSync(path.join(root, p), 'utf8');
const ENV = { ...process.env, FACTORY_WORKSPACE: '' };
const concept = (id, x = {}) => ({ id, name: id.toUpperCase(), definition: 'd1', ...x });
const doc = (cs, k = 3) => JSON.stringify({ schema_name: 'product-concepts', schema_version: '1', product: 'cdgc', knowledge: { knowledge_base: 'informatica', version: k }, concepts: cs }, null, 2) + '\n';
const REG = '{ "schema_name": "ecosystems", "schema_version": "1",\n  "ecosystems": [\n  { "id": "informatica", "title": "Informatica", "products": [\n    { "id": "cdgc", "title": "Data Governance and Catalog" },\n    { "id": "cdi", "title": "Data Integration" }\n  ] }\n] }\n';
const changes = (...e) => '# What\'s new\n\n' + e.map(([v, t, a]) => '## ' + v + ': ' + t + '\n- something\n\nAction needed: ' + (a || 'none') + '.\n\n').join('') + '## Earlier\nnothing\n';
const ENGINE = Array.from({ length: 12 }, (_, i) => 'line ' + (i + 1)).join('\n') + '\n';

// a bare origin, the maintainer's clone (seed) and a user's installation (inst)
const made = []; test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
function fixture(withUpdater = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'peb-upd-')); made.push(dir); const origin = path.join(dir, 'origin.git'), seed = path.join(dir, 'seed'), inst = path.join(dir, 'inst');
  sh(dir, 'init', '-q', '--bare', '-b', 'main', origin); sh(dir, 'init', '-q', '-b', 'main', seed);
  for (const r of [seed]) { sh(r, 'config', 'user.email', 't@example.com'); sh(r, 'config', 'user.name', 'T'); sh(r, 'config', 'core.autocrlf', 'false'); }
  write(seed, { 'CHANGES.md': changes(['2026-12-20', 'First']), 'knowledge/products/cdgc/concepts.json': doc([concept('a'), concept('b')]), 'knowledge/ecosystems.json': REG,
    'factory/engine.js': ENGINE, 'factory/other.js': 'other\n', 'workspace/inbox/README.md': 'inbox\n', '.gitignore': '/workspace/**\n!/workspace/\n!/workspace/inbox/\n!/workspace/inbox/README.md\n/.update-state.json\n/.update-check.lock\n' });
  if (withUpdater) for (const f of fs.readdirSync(SRC)) write(seed, { ['factory/update/' + f]: fs.readFileSync(path.join(SRC, f), 'utf8') });
  sh(seed, 'add', '-A'); sh(seed, 'commit', '-qm', 'v1'); sh(seed, 'remote', 'add', 'origin', origin); sh(seed, 'push', '-q', '-u', 'origin', 'main');
  sh(dir, 'clone', '-q', origin, inst); sh(inst, 'config', 'user.email', 'u@example.com'); sh(inst, 'config', 'user.name', 'U'); sh(inst, 'config', 'core.autocrlf', 'false');
  const publish = (files, msg = 'next') => { write(seed, files); sh(seed, 'add', '-A'); sh(seed, 'commit', '-qm', msg); sh(seed, 'push', '-q', 'origin', 'main'); };
  return { dir, origin, seed, inst, publish };
}
// the update as a user runs it: fetch, then the new version's updater (bootstrap from the installation, or from the fetched version)
function update(inst, args = [], o = {}) {
  if (!o.noFetch) sh(inst, 'fetch', '-q', 'origin');
  const r = o.stdin ? spawnSync(process.execPath, ['-', ...args], { cwd: inst, env: ENV, encoding: 'utf8', input: sh(inst, 'show', 'origin/main:factory/update/bootstrap.js') })
    : spawnSync(process.execPath, [path.join(inst, 'factory', 'update', 'bootstrap.js'), ...args], { cwd: inst, env: ENV, encoding: 'utf8' });
  let json = null; try { json = JSON.parse(r.stdout); } catch { /* text */ }
  return { code: r.status, out: r.stdout + r.stderr, json };
}
const plan = inst => update(inst, ['--json']).json;
const apply = (inst, code, more = []) => update(inst, ['--json', '--apply', '--approve', code, '--statement', 'yes, update', ...more], { noFetch: true });

test('concepts: additions, changes and removals on either side merge by id and field; conflicts follow the choice', () => {
  const B = doc([concept('a'), concept('b'), concept('c'), concept('d'), concept('e'), concept('f', { native: ['x'] }), concept('g'), concept('h'), concept('i')]);
  const M = doc([concept('a'), concept('b', { definition: 'mine' }), concept('c'), concept('d'), concept('f', { native: ['x', 'y'] }), concept('g', { definition: 'g-mine' }),
    concept('h', { definition: 'h-mine' }), concept('loc'), concept('both'), concept('both2', { definition: 'mine' })], 4);
  const T = doc([concept('a'), concept('b'), concept('c', { definition: 'new' }), concept('e'), concept('f', { definition: 'f-new', native: ['x'] }), concept('g', { definition: 'g-new' }),
    concept('i', { definition: 'i-new' }), concept('both'), concept('both2', { definition: 'new' }), concept('up')], 5);
  const open = MERGE.concepts(B, M, T);
  assert.strictEqual(open.text, null); assert.strictEqual(open.open, 4);
  assert.deepStrictEqual(open.conflicts.map(c => [c.id, c.why]), [['g', 'changed here and in the new version'], ['i', 'removed here, changed in the new version'],
    ['both2', 'added here and in the new version, differently'], ['h', 'changed here, removed in the new version']]);
  const byId = r => new Map(JSON.parse(r.text).concepts.map(c => [c.id, c]));
  const n = MERGE.concepts(B, M, T, () => 'new'), N = byId(n);
  assert.strictEqual(N.get('b').definition, 'mine', 'changed only here: kept');
  assert.strictEqual(N.get('c').definition, 'new', 'changed only in the new version: taken');
  assert.ok(!N.has('d'), 'removed only in the new version: removed'); assert.ok(!N.has('e'), 'removed only here: stays removed');
  assert.deepStrictEqual([N.get('f').definition, N.get('f').native], ['f-new', ['x', 'y']], 'different fields of one concept combine');
  assert.ok(N.has('loc') && N.has('up') && N.has('both'), 'additions on both sides are kept');
  assert.deepStrictEqual([N.get('g').definition, N.get('i').definition, N.get('both2').definition, N.has('h')], ['g-new', 'i-new', 'new', false]);
  assert.strictEqual(JSON.parse(n.text).knowledge.version, 5, 'metadata changed on both sides: the new version');
  assert.deepStrictEqual(JSON.parse(n.text).concepts.map(c => c.id), ['a', 'b', 'c', 'f', 'g', 'i', 'both', 'both2', 'up', 'loc'], "the new version's order, then the additions made here");
  const m = byId(MERGE.concepts(B, M, T, () => 'mine'));
  assert.deepStrictEqual([m.get('g').definition, m.has('i'), m.get('both2').definition, m.get('h').definition], ['g-mine', false, 'mine', 'h-mine']);
  const one = byId(MERGE.concepts(B, M, T, id => id === 'g' ? 'mine' : 'new'));
  assert.deepStrictEqual([one.get('g').definition, one.get('both2').definition], ['g-mine', 'new'], 'a single item can be kept');
  assert.strictEqual(MERGE.concepts(B, B, T).text, T, 'nothing changed here: the new version, byte for byte');
  const fresh = MERGE.concepts(null, doc([concept('x')]), doc([concept('y')]));
  assert.deepStrictEqual(JSON.parse(fresh.text).concepts.map(c => c.id), ['y', 'x'], 'a concepts file made here and one in the new version merge');
});

test('registry: services registered here are added to the new version as one line each; a service the new version registers keeps its entry', () => {
  const mine = insertService(REG, 'informatica', { id: 'cdq', title: 'Data Quality' }), theirs = insertService(REG, 'informatica', { id: 'mdm', title: 'MDM' });
  const r = MERGE.registry(REG, mine, theirs);
  assert.strictEqual(r.text, insertService(theirs, 'informatica', { id: 'cdq', title: 'Data Quality' })); assert.deepStrictEqual(r.kept, ['informatica:cdq']);
  assert.strictEqual(r.text.split('\n').length, theirs.split('\n').length + 1, 'one added line');
  const both = MERGE.registry(REG, mine, insertService(REG, 'informatica', { id: 'cdq', title: 'Cloud Data Quality' }));
  assert.deepStrictEqual([both.kept, both.taken], [[], ['informatica:cdq']]); assert.match(both.text, /Cloud Data Quality/);
  assert.strictEqual(MERGE.registry(REG, REG.replace('Data Integration', 'DI'), theirs), null, 'another change here: merged as text');
});

test('update: a fast-forward keeps the workspace and untouched local changes, merges concepts and registered services, archives the files it changed', () => {
  const F = fixture();
  F.publish({ 'CHANGES.md': changes(['2026-12-22', 'Faster guides', 'rebuild your guides'], ['2026-12-20', 'First']), 'factory/engine.js': ENGINE.replace('line 12', 'line twelve'),
    'knowledge/products/cdgc/concepts.json': doc([concept('a', { definition: 'better' }), concept('b')]), 'knowledge/ecosystems.json': insertService(REG, 'informatica', { id: 'mdm', title: 'MDM' }) });
  write(F.inst, { 'workspace/library/mine.txt': 'my content', 'factory/other.js': 'other, changed here\n', 'knowledge/products/cdgc/concepts.json': doc([concept('a'), concept('b'), concept('mine')]),
    'knowledge/ecosystems.json': insertService(REG, 'informatica', { id: 'cdq', title: 'Data Quality' }) });
  const P = plan(F.inst);
  assert.deepStrictEqual(P.entries.map(e => [e.version, e.action]), [['2026-12-22', 'rebuild your guides.']]);
  assert.deepStrictEqual(P.items.map(i => [i.path, i.action]).sort(), [['factory/other.js', 'keep'], ['knowledge/ecosystems.json', 'registry'], ['knowledge/products/cdgc/concepts.json', 'concepts']]);
  assert.strictEqual(P.open, 0); assert.ok(P.fast_forward);
  assert.match(update(F.inst, [], { noFetch: true }).out, /Nothing has been changed[\s\S]*--apply --to [0-9a-f]{40} --approve/);
  const R = apply(F.inst, P.code);
  assert.strictEqual(R.code, 0, R.out); assert.ok(R.json.applied);
  assert.strictEqual(sh(F.inst, 'rev-parse', 'HEAD'), sh(F.seed, 'rev-parse', 'HEAD'));
  assert.strictEqual(read(F.inst, 'workspace/library/mine.txt'), 'my content'); assert.strictEqual(read(F.inst, 'factory/other.js'), 'other, changed here\n');
  assert.match(read(F.inst, 'factory/engine.js'), /line twelve/);
  const C = JSON.parse(read(F.inst, 'knowledge/products/cdgc/concepts.json')).concepts; assert.deepStrictEqual(C.map(c => c.id), ['a', 'b', 'mine']); assert.strictEqual(C[0].definition, 'better');
  assert.match(read(F.inst, 'knowledge/ecosystems.json'), /"mdm"[\s\S]*"cdq"/);
  const J = R.json.journal, rec = JSON.parse(fs.readFileSync(path.join(J, 'update.json'), 'utf8'));
  assert.ok(J.startsWith(path.join(F.inst, 'workspace', 'archive', 'updates'))); assert.strictEqual(rec.status, 'done');
  assert.match(fs.readFileSync(path.join(J, 'before', 'knowledge/products/cdgc/concepts.json'), 'utf8'), /"mine"/); assert.ok(fs.existsSync(path.join(J, 'local-changes.patch')));
  assert.deepStrictEqual(sh(F.inst, 'status', '--porcelain').split(/\r?\n/).map(l => l.trim()).sort(), ['M factory/other.js', 'M knowledge/ecosystems.json', 'M knowledge/products/cdgc/concepts.json'], 'only the local changes remain, as changes');
  assert.match(update(F.inst).out, /Up to date: version 2026-12-22/);
});

test('update: overlapping changes need a decision; nothing changes without it; the new version or yours, and undo restores everything', () => {
  const F = fixture();
  F.publish({ 'CHANGES.md': changes(['2026-12-22', 'Fix']), 'factory/engine.js': ENGINE.replace('line 1\n', 'line one (new)\n') });
  write(F.inst, { 'factory/engine.js': ENGINE.replace('line 1\n', 'line one (mine)\n') });
  const head = sh(F.inst, 'rev-parse', 'HEAD'), P = plan(F.inst);
  assert.strictEqual(P.open, 1); assert.deepStrictEqual(P.items.map(i => [i.action, i.why]), [['conflict', 'changed here and in the new version at the same place']]);
  const no = apply(F.inst, P.code); assert.notStrictEqual(no.code, 0); assert.match(no.out, /decision/);
  assert.strictEqual(sh(F.inst, 'rev-parse', 'HEAD'), head); assert.match(read(F.inst, 'factory/engine.js'), /mine/);
  const P2 = update(F.inst, ['--json', '--prefer', 'new'], { noFetch: true }).json, R = apply(F.inst, P2.code, ['--prefer', 'new']);
  assert.strictEqual(R.code, 0, R.out); assert.match(read(F.inst, 'factory/engine.js'), /line one \(new\)/);
  assert.match(fs.readFileSync(path.join(R.json.journal, 'before', 'factory/engine.js'), 'utf8'), /mine/, 'yours is kept in the archive');
  const U = update(F.inst, ['--undo'], { noFetch: true }); assert.strictEqual(U.code, 0, U.out);
  assert.strictEqual(sh(F.inst, 'rev-parse', 'HEAD'), head); assert.match(read(F.inst, 'factory/engine.js'), /line one \(mine\)/);
  const P3 = update(F.inst, ['--json', '--prefer', 'mine'], { noFetch: true }).json; assert.strictEqual(apply(F.inst, P3.code, ['--prefer', 'mine']).code, 0);
  assert.strictEqual(sh(F.inst, 'rev-parse', 'HEAD'), sh(F.seed, 'rev-parse', 'HEAD')); assert.match(read(F.inst, 'factory/engine.js'), /line one \(mine\)/, 'kept yours, as a local change');
});

test('update: non-overlapping edits combine, a file at a path the new version adds is set aside, a changed plan is refused', () => {
  const F = fixture();
  F.publish({ 'factory/engine.js': ENGINE.replace('line 12', 'line twelve'), 'factory/added.js': 'from upstream\n' });
  write(F.inst, { 'factory/engine.js': ENGINE.replace('line 1\n', 'line one (mine)\n'), 'factory/added.js': 'my own file\n' });
  const P = plan(F.inst); assert.deepStrictEqual(P.items.map(i => [i.path, i.action]).sort(), [['factory/added.js', 'aside'], ['factory/engine.js', 'merged']]);
  write(F.inst, { 'factory/other.js': 'changed after the plan\n' });
  const stale = apply(F.inst, P.code); assert.match(stale.out, /plan changed/); assert.match(read(F.inst, 'factory/added.js'), /my own/);
  const R = apply(F.inst, plan(F.inst).code); assert.strictEqual(R.code, 0, R.out);
  assert.match(read(F.inst, 'factory/engine.js'), /line one \(mine\)[\s\S]*line twelve/); assert.strictEqual(read(F.inst, 'factory/added.js'), 'from upstream\n');
  assert.strictEqual(fs.readFileSync(path.join(R.json.journal, 'before', 'factory/added.js'), 'utf8'), 'my own file\n');
});

test('update: own commits merge when Git finds no conflict and are refused otherwise; another branch is refused', () => {
  const F = fixture(); F.publish({ 'factory/engine.js': ENGINE.replace('line 12', 'line twelve') });
  write(F.inst, { 'factory/other.js': 'committed here\n' }); sh(F.inst, 'commit', '-qam', 'mine');
  const P = plan(F.inst); assert.strictEqual(P.fast_forward, false);
  assert.strictEqual(apply(F.inst, P.code).code, 0); assert.match(read(F.inst, 'factory/engine.js'), /twelve/); assert.strictEqual(read(F.inst, 'factory/other.js'), 'committed here\n');
  const G = fixture(); G.publish({ 'factory/other.js': 'upstream\n' });
  write(G.inst, { 'factory/other.js': 'mine\n' }); sh(G.inst, 'commit', '-qam', 'mine'); const head = sh(G.inst, 'rev-parse', 'HEAD');
  const B = update(G.inst, ['--json']); assert.match(B.json.blocked, /own commits that conflict/); assert.strictEqual(sh(G.inst, 'rev-parse', 'HEAD'), head);
  sh(G.inst, 'checkout', '-q', '-b', 'work'); assert.match(update(G.inst, ['--json'], { noFetch: true }).json.blocked, /branch "work"/);
});

test('update: an older installation without the updater updates from the fetched version, its concept additions kept', () => {
  const F = fixture(false);
  F.publish(Object.fromEntries([['CHANGES.md', changes(['2026-12-22', 'Safe updates'], ['2026-12-20', 'First'])], ['knowledge/products/cdgc/concepts.json', doc([concept('a'), concept('b', { definition: 'better' })])],
    ...fs.readdirSync(SRC).map(f => ['factory/update/' + f, fs.readFileSync(path.join(SRC, f), 'utf8')])]));
  write(F.inst, { 'knowledge/products/cdgc/concepts.json': doc([concept('a'), concept('b'), concept('local')]) });
  assert.match(spawnSync('git', ['pull', '--ff-only'], { cwd: F.inst, encoding: 'utf8' }).stderr, /would be overwritten/, 'a plain pull refuses and changes nothing');
  const P = update(F.inst, ['--json'], { stdin: true }).json; assert.strictEqual(P.items[0].action, 'concepts');
  const R = update(F.inst, ['--json', '--apply', '--approve', P.code, '--statement', 'ok'], { stdin: true, noFetch: true }); assert.strictEqual(R.code, 0, R.out);
  const C = JSON.parse(read(F.inst, 'knowledge/products/cdgc/concepts.json')).concepts; assert.deepStrictEqual(C.map(c => [c.id, c.definition]), [['a', 'd1'], ['b', 'better'], ['local', 'd1']]);
  assert.ok(fs.existsSync(path.join(F.inst, 'factory', 'update', 'bootstrap.js')));
});

test('check and notice: cached, once per version, silent offline, one detached refresh, no process left after a timeout', async () => {
  const CHECK = require('../update/check.js'), notice = root => spawnSync(process.execPath, [path.join(SRC, 'notice.js')], { env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: 'utf8' });
  const F = fixture(); F.publish({ 'CHANGES.md': changes(['2026-12-22', 'Faster guides'], ['2026-12-20', 'First']) });
  let s = await CHECK.check(F.inst, { ms: 10000 }); assert.deepStrictEqual([s.ok, s.behind, s.new_entries.map(e => e.version)], [true, 1, ['2026-12-22']]);
  const t0 = Date.now(), a = notice(F.inst), ms = Date.now() - t0;
  assert.match(a.stdout, /newer version is available, 2026-12-22 "Faster guides"[\s\S]*COMMUNICATION-22/); assert.ok(ms < 1500, 'the notice took ' + ms + ' ms');
  assert.strictEqual(notice(F.inst).stdout, '', 'the same version is not mentioned twice');
  sh(F.inst, 'remote', 'set-url', 'origin', path.join(F.dir, 'nowhere.git'));
  s = await CHECK.check(F.inst, { ms: 10000 }); assert.strictEqual(s.ok, false); assert.strictEqual(notice(F.inst).stdout, '', 'offline: silent');
  // a stale check starts one detached refresh, which writes the state and removes its lock
  sh(F.inst, 'remote', 'set-url', 'origin', F.origin); F.publish({ 'CHANGES.md': changes(['2026-12-23', 'More'], ['2026-12-22', 'Faster guides'], ['2026-12-20', 'First']) });
  V.writeState(F.inst, { ...V.readState(F.inst), checked_at: '2026-01-01T00:00:00Z' });
  notice(F.inst); notice(F.inst);
  for (let i = 0; i < 100 && V.readState(F.inst).checked_at.startsWith('2026-01-01'); i++) await new Promise(r => setTimeout(r, 100));
  for (let i = 0; i < 50 && fs.existsSync(CHECK.LOCK(F.inst)); i++) await new Promise(r => setTimeout(r, 100));
  assert.deepStrictEqual(V.readState(F.inst).new_entries.map(e => e.version), ['2026-12-23', '2026-12-22']); assert.ok(!fs.existsSync(CHECK.LOCK(F.inst)));
  assert.ok(CHECK.lock(F.inst) && !CHECK.lock(F.inst), 'one check at a time'); CHECK.unlock(F.inst);
  // a remote that never answers: the fetch is ended with everything it started
  const hang = path.join(F.dir, 'hang.js'), pidf = path.join(F.dir, 'hang.pid');
  fs.writeFileSync(hang, "require('fs').writeFileSync(" + JSON.stringify(pidf) + ", String(process.pid)); setTimeout(() => {}, 60000);");
  sh(F.inst, 'config', 'protocol.ext.allow', 'always'); sh(F.inst, 'remote', 'set-url', 'origin', 'ext::node ' + hang.replace(/\\/g, '/'));
  const t1 = Date.now(); s = await CHECK.check(F.inst, { ms: 1500 }); const took = Date.now() - t1;
  assert.strictEqual(s.ok, false); assert.match(s.error, /no answer/); assert.ok(took < 6000, 'took ' + took);
  for (let i = 0; i < 20 && !fs.existsSync(pidf); i++) await new Promise(r => setTimeout(r, 100));
  const pid = +fs.readFileSync(pidf, 'utf8'); await new Promise(r => setTimeout(r, 500));
  assert.throws(() => process.kill(pid, 0), 'the stalled transport process was ended');
});

test('the update core is self-contained: Node.js built-ins and its own folder only, so it runs from a copy taken out of the new version', () => {
  const builtin = new Set(require('module').builtinModules); let seen = 0;
  for (const f of fs.readdirSync(SRC)) for (const m of fs.readFileSync(path.join(SRC, f), 'utf8').matchAll(/require\('([^']+)'\)/g)) {
    seen++;
    assert.ok(builtin.has(m[1].replace(/^node:/, '')) || /^\.\/[a-z-]+\.js$/.test(m[1]), f + ' requires ' + m[1]);
  }
  assert.ok(seen > 10, 'the requires were read');
});

test('update: a file saved with other line endings (the Builder converts none, .gitattributes) is a decision, and keeping it keeps its exact bytes', () => {
  const F = fixture(); F.publish({ 'factory/engine.js': ENGINE.replace('line 12', 'line twelve') });
  const crlf = ENGINE.replace('line 1\n', 'line one (mine)\n').replace(/\n/g, '\r\n'); write(F.inst, { 'factory/engine.js': crlf });
  const P = update(F.inst, ['--json', '--prefer', 'mine']).json; assert.deepStrictEqual(P.items.map(i => [i.path, i.action, i.choice]), [['factory/engine.js', 'conflict', 'mine']]);
  assert.strictEqual(apply(F.inst, P.code, ['--prefer', 'mine']).code, 0);
  assert.strictEqual(read(F.inst, 'factory/engine.js'), crlf, 'byte for byte');
});

test('integrity: the approved commit is installed even when upstream moved on; another repository is refused; withdrawn history is refused', () => {
  const F = fixture(); F.publish({ 'factory/engine.js': ENGINE.replace('line 12', 'line twelve') });
  const P = plan(F.inst); F.publish({ 'factory/engine.js': ENGINE.replace('line 12', 'line twelve, later') }); sh(F.inst, 'fetch', '-q', 'origin');   // e.g. the daily check fetched meanwhile
  assert.match(apply(F.inst, P.code).out, /plan changed/, 'without the commit: refused, nothing changed');
  const R = update(F.inst, ['--json', '--apply', '--to', P.target, '--approve', P.code, '--statement', 'yes'], { noFetch: true }); assert.strictEqual(R.code, 0, R.out);
  assert.strictEqual(sh(F.inst, 'rev-parse', 'HEAD'), P.target, 'exactly the approved commit'); assert.match(read(F.inst, 'factory/engine.js'), /line twelve\n/);
  const G = fixture(); G.publish({ 'package.json': JSON.stringify({ repository: { type: 'git', url: G.origin } }) }); sh(G.inst, 'pull', '-q', '--ff-only');
  G.publish({ 'factory/engine.js': 'x\n' }); assert.strictEqual(plan(G.inst).blocked, null, 'the declared repository: allowed');
  sh(G.inst, 'remote', 'set-url', 'origin', path.join(G.dir, 'elsewhere.git')); fs.cpSync(G.origin, path.join(G.dir, 'elsewhere.git'), { recursive: true });
  const B = update(G.inst, ['--json']).json; assert.match(B.blocked, /not from the Builder's repository/);
  const H = fixture(); H.publish({ 'factory/engine.js': 'y\n' }); const Q = plan(H.inst);
  sh(H.seed, 'reset', '-q', '--hard', 'HEAD~1'); sh(H.seed, 'commit', '-q', '--allow-empty', '-m', 'rewritten'); sh(H.seed, 'push', '-q', '-f', 'origin', 'main'); sh(H.inst, 'fetch', '-q', 'origin');
  const W = update(H.inst, ['--json', '--apply', '--to', Q.target, '--approve', Q.code, '--statement', 'yes'], { noFetch: true });
  assert.match(W.out, /not part of the Builder's published history/); assert.notStrictEqual(sh(H.inst, 'rev-parse', 'HEAD'), Q.target);
});

test('undo safety: work done after the update stops the undo with nothing changed; --force keeps that work in the archive', () => {
  const F = fixture(); F.publish({ 'factory/engine.js': ENGINE.replace('line 12', 'line twelve'), 'knowledge/products/cdgc/concepts.json': doc([concept('a', { definition: 'new' }), concept('b')]) });
  write(F.inst, { 'knowledge/products/cdgc/concepts.json': doc([concept('a'), concept('b'), concept('mine')]) });
  const P = plan(F.inst), R = apply(F.inst, P.code); assert.strictEqual(R.code, 0, R.out); const head = sh(F.inst, 'rev-parse', 'HEAD');
  const later = read(F.inst, 'knowledge/products/cdgc/concepts.json').replace('"mine"', '"mine-edited-later"'); write(F.inst, { 'knowledge/products/cdgc/concepts.json': later, 'factory/engine.js': 'edited after the update\n' });
  const U = update(F.inst, ['--undo'], { noFetch: true });
  assert.notStrictEqual(U.code, 0); assert.match(U.out, /knowledge\/products\/cdgc\/concepts\.json[\s\S]*factory\/engine\.js[\s\S]*nothing was changed/);
  assert.strictEqual(sh(F.inst, 'rev-parse', 'HEAD'), head); assert.strictEqual(read(F.inst, 'knowledge/products/cdgc/concepts.json'), later); assert.strictEqual(read(F.inst, 'factory/engine.js'), 'edited after the update\n');
  const X = update(F.inst, ['--undo', '--force'], { noFetch: true }); assert.strictEqual(X.code, 0, X.out);
  assert.notStrictEqual(sh(F.inst, 'rev-parse', 'HEAD'), head); assert.match(read(F.inst, 'knowledge/products/cdgc/concepts.json'), /"mine"/);
  assert.strictEqual(fs.readFileSync(path.join(R.json.journal, 'after', 'knowledge/products/cdgc/concepts.json'), 'utf8'), later, 'the later work is kept');
  assert.strictEqual(fs.readFileSync(path.join(R.json.journal, 'after', 'factory/engine.js'), 'utf8'), 'edited after the update\n');
});

test('retention: the newest five update archives stay; older ones are removed after an update, and the plan says so', () => {
  const F = fixture(); let said = '';
  for (let n = 1; n <= 7; n++) {
    F.publish({ 'factory/engine.js': ENGINE.replace('line 12', 'line 12 v' + n) }); write(F.inst, { 'factory/other.js': 'mine ' + n + '\n', ['factory/added-' + n + '.js']: 'x' });
    F.publish({ ['factory/added-' + n + '.js']: 'upstream' });
    const P = plan(F.inst); if (n === 7) said = update(F.inst, [], { noFetch: true }).out;
    assert.strictEqual(apply(F.inst, P.code).code, 0);
    sh(F.inst, 'checkout', '-q', '--', '.');
  }
  const dir = path.join(F.inst, 'workspace', 'archive', 'updates'), left = fs.readdirSync(dir).sort();
  assert.strictEqual(left.length, 5); assert.match(said, /Older update archives removed afterwards \(the newest 5 stay\)/);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, left.at(-1), 'update.json'), 'utf8')).status, 'done', 'the newest, used by undo, stays');
});
