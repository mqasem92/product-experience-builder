'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Implementation methodologies (factory/knowledge/methodology.js, factory/standards/playbooks/METHODOLOGY.md): the Markdown is the single
// source of truth; discovery, parsing, the consistency check, scope resolution and the CLI. A synthetic methodology of a fictional,
// non-Informatica product (fixtures/methodologies/fieldflow/) proves that a new product's methodology needs data only, no engine change.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const M = require('../knowledge/methodology.js'), ECO = require('../platform/ecosystems.js');

const FIX = path.join(__dirname, 'fixtures', 'methodologies'), FILE = path.join(FIX, 'fieldflow', 'fieldflow-service-rollout.md');
const TEXT = fs.readFileSync(FILE, 'utf8'), RESEARCH = fs.readFileSync(FILE.replace(/\.md$/, '.research.md'), 'utf8');
// the fictional product, registered as a private application of the test workspace: data only
const REGISTRY = { get: id => id === 'fieldflow' ? { id } : ECO.get(id), ofProduct: p => /^fieldflow-/.test(p) ? { id: 'fieldflow' } : ECO.ofProduct(p) };
const checkText = (text, opts = {}) => M.check(M.parse(text, FILE), { registry: REGISTRY, research: RESEARCH, ...opts });
const swap = (a, b) => { assert.ok(TEXT.includes(a), 'fixture text: ' + a); return TEXT.replace(a, b); };
const has = (list, re) => list.some(x => re.test(x));

test('methodology: the synthetic non-Informatica methodology parses and passes without errors or warnings', () => {
  const m = M.parse(TEXT, FILE), r = checkText(TEXT);
  assert.deepStrictEqual(r.E, []); assert.deepStrictEqual(r.W, []);
  assert.strictEqual(m.meta.id, 'fieldflow-service-rollout'); assert.deepStrictEqual(m.meta.products, ['fieldflow-scheduling', 'fieldflow-mobile']);
  assert.deepStrictEqual(m.order, ['FF-P1', 'FF-P2', 'FF-P3', 'FF-P4']);
  assert.strictEqual(m.phases['FF-P3'].condition, '`ERP`'); assert.deepStrictEqual([...m.conditions.keys()], ['MOBILE', 'ERP']);
  assert.strictEqual(Object.keys(m.tasks).length, 10);
  assert.deepStrictEqual(m.tasks['FF-T04'].inputs, [{ id: 'FF-D01', ifAvailable: false }, { id: 'FF-D02', ifAvailable: true }]);
  assert.deepStrictEqual(m.tasks['FF-T04'].activities.map(a => a.optional), [false, false, true]);
  assert.deepStrictEqual(m.tasks['FF-T03'].touchpoints, ['Create a User', 'Assign a Role']);
  assert.strictEqual(m.tasks['FF-T10'].deliverables[0].final, true);
  assert.strictEqual(M.logicalId(m), 'methodology:fieldflow-service-rollout@1.0');
});

test('methodology: the installed methodologies pass the check (warnings are for the maintainer and SMEs)', () => {
  const all = M.list();
  assert.ok(all.length >= 2, 'the installation holds the methodologies (knowledge/methodologies/)');
  for (const x of all) {
    assert.ok(x.research, x.id + ': research file');
    const r = M.check(M.load(x.file), { registry: ECO, research: fs.readFileSync(x.research, 'utf8'), file: x.file });
    assert.deepStrictEqual(r.E, [], x.id);
  }
});

test('methodology: every rule the check owns refuses its violation', () => {
  const cases = [
    [swap('FF-D01, FF-D02 (if available).', 'FF-D01, FF-D02.'), /FF-T04 \(mandatory\) needs FF-D02 from FF-T02 \(optional\)/],
    [swap('Inputs: FF-D04, FF-D05 (if available), FF-D08 (if available).', 'Inputs: FF-D04, FF-D05 (if available), FF-D08.'), /FF-T09 .* FF-D08 from FF-T08 \(mandatory, conditional phase\)/],
    [swap('FF-D05, FF-D06 (if produced)', 'FF-D05, FF-D06'), /FF-P2 exit criteria require FF-D05 from the conditional FF-T05/],
    [swap('FF-D10 live', 'FF-D10 live; FF-D08 working'), /FF-P4 exit criteria require FF-D08/],
    [swap('Deliverables: FF-D09 validation record.', 'Deliverables: FF-D08 validation record.'), /FF-D08: produced by FF-T08 and FF-T09/],
    [swap('Inputs: FF-D09.', 'Inputs: FF-D09, FF-D11.'), /FF-T10: input FF-D11 has no producer/],
    [swap('Inputs: FF-D07.', 'Inputs: FF-D07.\nAfter: FF-T09'), /dependency cycle|later phase/],
    [swap('- Defects fixed or accepted. [PRACTICE]', '- Defects fixed or accepted.'), /FF-T09: activity without a basis marker/],
    [swap('- Service types and regions in scope. [PRACTICE]\n- Technician groups and their skills. [PRACTICE]\n- Success measures for the rollout. [SME]',
      '- Optional: service types. [PRACTICE]\n- Optional: technician groups. [PRACTICE]\n- Optional: success measures. [SME]'), /FF-T01: every activity is optional/],
    [swap('Condition: `MOBILE`', 'Condition: `TABLETS`'), /FF-T05: condition TABLETS is not defined/],
    [swap('Condition: `MOBILE`\n', ''), /FF-T05: a conditional task without Condition/],
    [swap('status: draft', 'status: approved'), /approved without approved_by and approved_on/],
    [swap('status: draft', 'status: final'), /status "final"/],
    [swap('version: 1.0', 'version: 1'), /version "1"/],
    [swap('products: [fieldflow-scheduling, fieldflow-mobile]', 'products: [fieldflow-scheduling, cdgc]'), /product cdgc is not a registered service of fieldflow/],
    [swap('id: fieldflow-service-rollout', 'id: fieldflow-rollout'), /the file is fieldflow-service-rollout\.md but the id is fieldflow-rollout/],
    [swap('1. Which success measures matter most for a first rollout? (FF-T01)', 'None.'), /\[SME\] markers but no questions/],
    [swap('## 5. Adaptation', '## 8. Adaptation'), /section 5 missing/],
  ];
  for (const [text, re] of cases) { const r = checkText(text); assert.ok(has(r.E, re), re + '\n' + r.E.join('\n')); }
  assert.ok(has(checkText(TEXT, { research: null }).W, /no research file/));
  assert.ok(has(checkText(TEXT, { research: RESEARCH + '\n## FF-T42\n' }).W, /unknown tasks: FF-T42/));
  const approved = swap('approved_by:\napproved_on:', 'approved_by: two service SMEs\napproved_on: 2026-12-18').replace('status: draft', 'status: approved');
  assert.deepStrictEqual(checkText(approved).E, [], 'an approval recorded by the maintainer is valid');
});

test('methodology: scope resolution; optional is optional to execute, never left out; a skipped or inapplicable task never breaks the required journey', () => {
  const m = M.parse(TEXT, FILE);
  const none = M.resolve(m, () => false), all = M.resolve(m, () => true);
  assert.deepStrictEqual(none.E, []); assert.deepStrictEqual(all.E, []);
  assert.strictEqual(none.tasks['FF-T02'], 'optional', 'optional tasks stay in the playbook in every scope (PLAYBOOK-6)');
  assert.strictEqual(all.tasks['FF-T02'], 'optional');
  for (const t of ['FF-T05', 'FF-T06', 'FF-T07', 'FF-T08']) assert.strictEqual(none.tasks[t], 'not-applicable', t);
  assert.strictEqual(all.tasks['FF-T07'], 'required', 'a mandatory task of a conditional phase is required when the phase applies');
  assert.strictEqual(M.resolve(m, c => c === '`MOBILE`').tasks['FF-T06'], 'required', 'a condition that names a task follows that task');
  assert.deepStrictEqual(Object.entries(none.tasks).filter(([, s]) => s === 'required').map(([t]) => t), ['FF-T01', 'FF-T03', 'FF-T04', 'FF-T09', 'FF-T10']);
  // a conditional consumer whose own condition is independent of its producer's: a warning to confirm the implication
  const r = checkText(swap('Condition: FF-T05 applies.', 'Condition: forms replace paper on site.'));
  assert.deepStrictEqual(r.E, []); assert.ok(has(r.W, /FF-T06 needs FF-D05 from FF-T05, which does not apply/));
});

test('methodology: discovery reads <root>/<ecosystem>/<id>.md, never the research files; the installation is the default root', () => {
  const found = M.list(FIX);
  assert.deepStrictEqual(found.map(x => [x.id, x.ecosystem, !!x.research]), [['fieldflow-service-rollout', 'fieldflow', true]]);
  assert.strictEqual(M.find('fieldflow-service-rollout', FIX).file, FILE);
  assert.strictEqual(M.find('nothing-here', FIX), null);
  assert.ok(M.ROOT().endsWith(path.join('knowledge', 'methodologies')));
  assert.ok(M.list().every(x => x.file.startsWith(M.ROOT())), 'methodologies live in the installation only (METHODOLOGY-1)');
});

test('methodology: the CLI lists, shows and checks; the fictional product needs only its registration', () => {
  const run = (...a) => { try { return { code: 0, out: execFileSync(process.execPath, [path.join(__dirname, '..', 'factory.js'), 'methodology', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; } catch (e) { return { code: e.status, out: String(e.stdout) + String(e.stderr) }; } };
  const l = JSON.parse(run('list', '--json').out);
  assert.ok(l.some(x => x.id === 'informatica-cdgc' && x.status === 'draft' && x.logical_id.startsWith('methodology:informatica-cdgc@')));
  const s = JSON.parse(run('show', 'informatica-cdgc', '--json').out);
  assert.strictEqual(s.phases.reduce((n, p) => n + p.tasks.length, 0), s.tasks);
  assert.strictEqual(run('check').code, 0);
  assert.notStrictEqual(run('check', FILE).code, 0, 'an unregistered product is refused');
  ECO.register({ id: 'fieldflow', title: 'FieldFlow', products: ['fieldflow-scheduling', 'fieldflow-mobile'], hosts: [] });   // the test workspace's private registry
  const ok = run('check', FILE);
  assert.strictEqual(ok.code, 0, ok.out); assert.match(ok.out, /OK +fieldflow-service-rollout 1\.0 \(draft\) .* 0 errors, 0 warnings/);
  assert.notStrictEqual(run('show', 'nothing-here').code, 0);
});
