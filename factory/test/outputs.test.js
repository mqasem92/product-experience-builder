'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// GLC: guide output management and refinement (factory/guides/outputs.js), plan changes (compose.js) and ranked
// discovery (library.js), on temporary folders and fixed fixtures; no browser, no references changed. Run: npm test
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), os = require('os');
const OUT = require('../guides/outputs.js'), CX = require('../guides/context.js'), COMPOSE = require('../guides/compose.js'), L = require('../library/library.js');
const POLICY = 'factory/test/fixtures/guides/cdgc-create-policy';
const put = (dir, f, j) => { fs.mkdirSync(path.dirname(path.join(dir, '_internal', f)), { recursive: true }); fs.writeFileSync(path.join(dir, '_internal', f), typeof j === 'string' ? j : JSON.stringify(j)); };
const tmpOut = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'glc-out-')); put(d, 'compose/request.json', { request: 'r' }); put(d, 'compose/composition.json', { title: 'A' }); return d; };

test('revisions: a build records its artifacts once; rollback restores them and removes later task edits', () => {
  const d = tmpOut();
  try {
    const r1 = OUT.record(d, { reason: 'build' });
    assert.strictEqual(r1.id, 'r001'); assert.ok(r1.recorded);
    assert.strictEqual(OUT.record(d, { reason: 'build' }).recorded, false, 'unchanged artifacts: no new revision');
    put(d, 'compose/composition.json', { title: 'B' });
    put(d, 'tasks/x/edit.json', { reference: 'references/guides/x', base_revision: 'abc' }); put(d, 'tasks/x/guide.json', {});
    assert.strictEqual(OUT.record(d, { reason: 'refinement' }).id, 'r002');
    OUT.rollback(d, 'r001');
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(d, '_internal', 'compose', 'composition.json'), 'utf8')).title, 'A');
    assert.ok(!fs.existsSync(path.join(d, '_internal', 'tasks', 'x')), 'task edits made after r001 are removed');
    assert.deepStrictEqual(OUT.history(d).map(h => h.id), ['r001', 'r002'], 'history is kept; the rebuild records the restored state');
    assert.throws(() => OUT.rollback(d, 'r009'), /no revision/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('task edits: tied to the pinned revision and to a task of the guide', () => {
  const d = tmpOut();
  try {
    put(d, 'tasks/a/edit.json', { reference: 'references/guides/a', base_revision: 'old' }); put(d, 'tasks/a/guide.json', {});
    put(d, 'tasks/b/edit.json', { reference: 'references/guides/b', base_revision: 'r' }); put(d, 'tasks/b/story.json', {});
    const E = OUT.editProblems(d, [{ reference: 'references/guides/a', revision: 'new' }]);
    assert.ok(E.some(e => /re-base/.test(e)), 'a re-pinned reference needs its task edit re-based');
    assert.ok(E.some(e => /not a task of this guide/.test(e)));
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('overlay: the output\'s task edits replace the reference\'s learner layer, with or without a guide context', () => {
  const d = tmpOut();
  try {
    assert.strictEqual(OUT.overlay(d, POLICY, null), null, 'no context and no task edit: the reference unchanged');
    const before = fs.readFileSync(path.join(POLICY, '_internal', 'guide.json'), 'utf8'), g = JSON.parse(before);
    const step = Object.keys(g.steps).find(k => g.steps[k].learn);
    g.steps[step].learn = 'Edited for this guide only.';
    put(d, 'tasks/cdgc-create-policy/edit.json', { reference: POLICY, base_revision: 'x' }); put(d, 'tasks/cdgc-create-policy/guide.json', g);
    const o = OUT.overlay(d, POLICY, null);
    assert.strictEqual(o.guide.steps[step].learn, 'Edited for this guide only.');
    assert.ok(o.story && o.story.chapters, 'the reference\'s own story where the task edit has none');
    const c = { schema_name: 'guide-context', schema_version: '1', customer: null, base: null, scenario: { organization: 'Example', summary: 'A test.' }, assets: [], limits: [], keep: [], text: [], tasks: [] };
    assert.strictEqual(OUT.overlay(d, POLICY, c).guide.steps[step].learn, 'Edited for this guide only.', 'the context is derived on top of the task edits');
    assert.notStrictEqual(o.key, CX.derive(c, POLICY).key, 'the edit changes the validation key');
    assert.strictEqual(fs.readFileSync(path.join(POLICY, '_internal', 'guide.json'), 'utf8'), before, 'the reference is unchanged');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('refinement swap: an interrupted check is restored before the next command', () => {
  const d = tmpOut();
  try {
    const R = path.join(d, '_internal', 'refine');
    fs.mkdirSync(path.join(R, 'orig', 'compose'), { recursive: true });
    fs.copyFileSync(path.join(d, '_internal', 'compose', 'composition.json'), path.join(R, 'orig', 'compose', 'composition.json'));
    put(d, 'compose/composition.json', { title: 'work copy' }); put(d, 'tasks/z/guide.json', {});
    fs.writeFileSync(path.join(R, 'swap.json'), JSON.stringify({ files: ['compose/composition.json', 'tasks/z/guide.json'] }));
    assert.ok(OUT.restoreSwap(d));
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(d, '_internal', 'compose', 'composition.json'), 'utf8')).title, 'A');
    assert.ok(!fs.existsSync(path.join(d, '_internal', 'tasks', 'z')), 'a file that did not exist before is removed');
    assert.strictEqual(OUT.restoreSwap(d), false);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('plan changes: added, removed, reordered and re-revisioned references are listed for approval', () => {
  const x = (p, rev) => ({ x: { path: p, revision: rev } });
  const v = { q: { approval: { on: '2026-12-09', references: ['r/a', 'r/b', 'r/c'], revisions: { 'r/a': '1', 'r/b': '1', 'r/c': '1' } } }, seq: [x('r/b', '1'), x('r/a', '2'), x('r/d', '1')] };
  const o = COMPOSE.planChanges(v).join('\n');
  assert.match(o, /added: r\/d/); assert.match(o, /removed: r\/c/); assert.match(o, /order/); assert.match(o, /revision: r\/a 1 → 2/);
  assert.deepStrictEqual(COMPOSE.planChanges({ q: { approval: null }, seq: [] }), []);
});

test('discovery: ranked by word stems, so inflections and other wording still find a reference', () => {
  const list = [{ id: 'a', title: 'Create a Business Term in a Subdomain', products: [], capabilities: ['Glossary hierarchy'], summary: '' },
    { id: 'b', title: 'Create a Data Set', products: [], capabilities: ['Data elements'], summary: '' }];
  assert.deepStrictEqual(L.find(list, 'business terms').map(e => e.id), ['a']);
  assert.deepStrictEqual(L.find(list, 'subdomains and data sets').map(e => e.id).sort(), ['a', 'b']);
  assert.strictEqual(L.find(list, 'lineage').length, 0);
});

// ---- GLC closure: failed apply, rollback, re-base, archive (synthetic outputs only; a build of a synthetic output always fails) ----
const read = (d, f) => fs.readFileSync(path.join(d, '_internal', f), 'utf8');
const built = (d, rev) => { fs.writeFileSync(path.join(d, 'guide.html'), '<html>last validated</html>'); put(d, 'compose/pins.json', { pins: [{ reference: POLICY, revision: rev || 'rev-1' }] }); };
const snapshot = (d, skipHistory) => { const o = {}; const walk = (x, pre) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const r = pre ? pre + '/' + e.name : e.name; if (e.isDirectory()) { if (r !== '_internal/refine' && !(skipHistory && r === '_internal/history')) walk(path.join(x, e.name), r); } else o[r] = fs.readFileSync(path.join(x, e.name), 'utf8'); } }; walk(d, ''); return o; };

test('failing refine --apply: the last validated guide and every artifact stay unchanged, the refinement stays pending', () => {
  const d = tmpOut();
  try {
    built(d); OUT.record(d, { reason: 'build' });
    OUT.refinePrepare(d, 'rename it', [], null);
    put(d, 'refine/work/compose/composition.json', { title: 'refined' });
    const before = snapshot(d);
    assert.throws(() => OUT.refineApply(d, false), /did not validate: the last validated guide and its files are unchanged/);
    assert.deepStrictEqual(snapshot(d), before, 'guide.html, artifacts and history are byte-identical');
    assert.ok(fs.existsSync(path.join(d, '_internal', 'refine', 'base.json')), 'still pending: correct the work files and apply again');
    assert.ok(!fs.existsSync(path.join(d, '_internal', 'refine', 'swap.json')) && !fs.existsSync(path.join(d, '_internal', 'refine', 'orig')), 'the swap was restored');
    assert.throws(() => { fs.rmSync(path.join(d, '_internal', 'refine', 'work', 'compose'), { recursive: true }); OUT.refineApply(d, false); }, /nothing to apply|unchanged/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('rollback: restores the exact files of the revision, task edits included', () => {
  const d = tmpOut();
  try {
    put(d, 'tasks/x/edit.json', { reference: 'references/guides/x', base_revision: 'a' }); put(d, 'tasks/x/guide.json', { v: 1 });
    const r1 = OUT.record(d, {}), at1 = snapshot(d, true);
    put(d, 'tasks/x/guide.json', { v: 2 }); put(d, 'tasks/x/story.json', { s: 1 }); put(d, 'compose/composition.json', { title: 'changed' });
    assert.ok(OUT.record(d, {}).recorded);
    OUT.rollback(d, r1.id);
    assert.deepStrictEqual(snapshot(d, true), at1, 'files of r001 restored, later task files removed');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('re-base: a task edit written for an older revision, re-based without content change, counts as a change', () => {
  const d = tmpOut();
  try {
    const ID = 'cdgc-create-policy', g = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', POLICY, '_internal', 'guide.json'), 'utf8'));
    g.__edited = true;
    built(d, 'rev-new'); put(d, 'tasks/' + ID + '/edit.json', { reference: POLICY, base_revision: 'rev-old' }); put(d, 'tasks/' + ID + '/guide.json', g);
    OUT.record(d, {});
    OUT.refinePrepare(d, 're-base', [ID], null);
    const W = path.join(d, '_internal', 'refine', 'work', 'tasks', ID);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(W, 'edit.json'), 'utf8')).base_revision, 'rev-new', 'the prepared work copy is written for the pinned revision');
    // nothing but edit.json differs: it must be applied (the build then fails on the synthetic output, which is not "nothing to apply")
    assert.throws(() => OUT.refineApply(d, true), e => !/nothing to apply/.test(e.message) && /did not validate/.test(e.message));
    assert.strictEqual(JSON.parse(read(d, 'tasks/' + ID + '/edit.json')).base_revision, 'rev-old', 'restored after the failed build');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('refinement without any change still stops with "nothing to apply"', () => {
  const d = tmpOut();
  try { built(d); OUT.refinePrepare(d, 'noop', ['cdgc-create-policy'], null); assert.throws(() => OUT.refineApply(d, true), /nothing to apply/); }
  finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('archive: the whole output moves to archive/<date>/<its workspace path>, restore puts it back; refused while pending; nothing overwritten', () => {
  const PATHS = require('../platform/paths.js'), ROOT = PATHS.ROOT, owner = 'zz-test-' + process.pid, rel = p => path.relative(ROOT, p).split(path.sep).join('/'), day = '1999-01-01', AR = path.join(ROOT, 'archive', day), existed = fs.existsSync(AR);
  const mk = slug => { const d = PATHS.outputs('guides', owner, slug); put(d, 'compose/request.json', { request: 'r' }); put(d, 'compose/composition.json', { title: slug }); fs.writeFileSync(path.join(d, 'guide.html'), 'x'); return d; };
  try {
    const d = mk('g');
    built(d); OUT.refinePrepare(d, 'x', [], null);
    assert.throws(() => OUT.archiveOutput(d, day), /refinement is pending/);
    assert.ok(fs.existsSync(d), 'refused: untouched');
    OUT.refineDiscard(d);
    const a = OUT.archiveOutput(d, day), A = path.join(ROOT, a.to);
    assert.strictEqual(a.to, 'archive/' + day + '/' + rel(d));
    assert.ok(!fs.existsSync(d) && fs.existsSync(path.join(A, 'guide.html')) && fs.existsSync(path.join(A, '_internal', 'archived.json')));
    assert.ok(!OUT.outputs().some(o => o.slug === 'g' && o.owner === owner), 'no longer listed');
    const d2 = mk('g'), b = OUT.archiveOutput(d2, day);   // same name again: suffix, nothing overwritten
    assert.strictEqual(b.to, a.to + '-2'); assert.ok(fs.existsSync(path.join(ROOT, a.to, 'guide.html')));
    const d3 = mk('g');                                    // the original path is taken again: restore refuses
    assert.throws(() => OUT.restoreOutput(A), /exists again/); assert.ok(fs.existsSync(A));
    fs.rmSync(d3, { recursive: true });
    const r = OUT.restoreOutput(A);
    assert.strictEqual(r.to, PATHS.store(d)); assert.ok(fs.existsSync(path.join(d, 'guide.html')) && !fs.existsSync(A) && !fs.existsSync(path.join(d, '_internal', 'archived.json')));
    assert.throws(() => OUT.restoreOutput(d), /not an archived guide output/);
    assert.throws(() => OUT.archiveOutput(fs.mkdtempSync(path.join(os.tmpdir(), 'x-')), day), /not a guide output/);
  } finally { const od = path.dirname(PATHS.outputs('guides', owner, 'g')); fs.rmSync(od, { recursive: true, force: true }); if (PATHS.LAYOUT >= 2) fs.rmSync(path.join(ROOT, 'experiences', owner), { recursive: true, force: true }); fs.rmSync(path.join(AR, path.relative(ROOT, od)), { recursive: true, force: true }); if (PATHS.LAYOUT >= 2) fs.rmSync(path.join(AR, 'experiences', owner), { recursive: true, force: true }); if (!existed) fs.rmSync(AR, { recursive: true, force: true }); }
});
