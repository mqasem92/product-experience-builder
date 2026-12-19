'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Engine-recorded approvals (factory/cli/approve.js). Works on temporary copies only; the real outputs are never written.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const PATHS = require('../platform/paths.js');
const CLI = path.join(__dirname, '..', 'factory.js');
const run = args => { try { return { code: 0, out: execFileSync(process.execPath, [CLI, ...args], { cwd: PATHS.ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; } };

test('approve: refuses without a statement and outside approvable folders', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'appr-'));
  assert.match(run(['approve', d]).out, /usage: factory\.js approve/);
  const r = run(['approve', d, '--statement', 'yes']); assert.notStrictEqual(r.code, 0); assert.match(r.out, /nothing to approve/);
});

test('approve: a customer demo selection records the references at their current edits revisions', () => {
  const id = PATHS.ids('references', 'demos').find(x => fs.existsSync(PATHS.internal(PATHS.references('demos', x), 'flow.json')));
  if (!id) return;   // no Reference Demo in this workspace
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'appr-')), f = PATHS.internal(d, 'customer', 'request.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ customer_name: 'Example Co', reference: 'references/demos/' + id, keep: { unknown: 'section' } }));
  const r = run(['approve', d, '--statement', 'Yes, use that one', '--json']);
  assert.strictEqual(r.code, 0, r.out);
  const q = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.strictEqual(q.selection.approved, true); assert.deepStrictEqual(q.selection.references, ['references/demos/' + id]);
  assert.strictEqual(typeof q.selection.revisions['references/demos/' + id], 'number');
  assert.strictEqual(q.selection.statement, 'Yes, use that one'); assert.deepStrictEqual(q.keep, { unknown: 'section' });   // other sections kept
  assert.strictEqual(q.composition_approved, undefined);
});

test('approve: a guide output plan gets exactly the verified sequence and revisions', () => {
  const src = PATHS.owners('guides').flatMap(o => fs.readdirSync(o.dir).map(g => path.join(o.dir, g)))
    .find(g => { const f = PATHS.internal(g, 'compose', 'request.json'); try { return JSON.parse(fs.readFileSync(f, 'utf8')).approval; } catch (e) { return false; } });
  if (!src) return;   // no approved guide plan in this workspace
  // a copy of the plan next to the original (validation resolves references from the workspace), removed afterwards
  const d = path.join(path.dirname(src), 'approve-test-' + process.pid), f = PATHS.internal(d, 'compose', 'request.json');
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    const q = JSON.parse(fs.readFileSync(PATHS.internal(src, 'compose', 'request.json'), 'utf8')), was = q.approval;
    q.approval = null; fs.writeFileSync(f, JSON.stringify(q, null, 2));
    const r = run(['approve', d, '--statement', 'Approved as planned', '--json']);
    assert.strictEqual(r.code, 0, r.out);
    const a = JSON.parse(fs.readFileSync(f, 'utf8')).approval;
    assert.deepStrictEqual(a.references, was.references.map(p => String(p).replace(/\/$/, '')));
    assert.strictEqual(a.statement, 'Approved as planned');
    assert.strictEqual(require('../guides/compose.js').validate(d).approved, true);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
