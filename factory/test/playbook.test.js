'use strict';
// Implementation Playbooks (factory/playbooks/, docs/contracts/playbook.md): the plan's resolved scope and its input validation
// (PLAYBOOK-10), the skeleton, the content validation and the build. The synthetic FieldFlow playbook (fixtures/playbooks/fieldflow/)
// covers mandatory, conditional, optional and not-applicable tasks; the generated scale fixture covers 40 tasks in 8 phases.
// The template's behaviour in the browser (navigation, progress, persistence) is checked by factory.js check (runtime/check.js).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const PLAN = require('../playbooks/plan.js'), SK = require('../playbooks/skeleton.js'), B = require('../playbooks/build.js');

const FIX = path.join(__dirname, 'fixtures', 'playbooks', 'fieldflow'), MROOT = path.join(__dirname, 'fixtures', 'methodologies');
const MFILE = path.join(MROOT, 'fieldflow', 'fieldflow-service-rollout.md');
const FACTORY = path.join(__dirname, '..', 'factory.js');
const has = (list, re) => list.some(x => re.test(x));
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));

// a copy of the fixture in a temporary folder; change(request, playbook) edits it; methodology(text) replaces the methodology
function copy({ request, playbook, methodology } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-')), I = path.join(dir, '_internal', 'playbook');
  fs.mkdirSync(I, { recursive: true });
  const q = read(path.join(FIX, '_internal', 'playbook', 'request.json')), pb = read(path.join(FIX, '_internal', 'playbook', 'playbook.json'));
  q.methodology_root = MROOT;
  if (methodology) { const m = path.join(dir, 'm', 'fieldflow'); fs.mkdirSync(m, { recursive: true }); fs.writeFileSync(path.join(m, 'fieldflow-service-rollout.md'), methodology(fs.readFileSync(MFILE, 'utf8'))); q.methodology_root = path.join(dir, 'm'); }
  if (request) request(q);
  if (playbook) playbook(pb);
  fs.writeFileSync(path.join(I, 'request.json'), JSON.stringify(q));
  fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify(pb));
  return dir;
}

test('playbook plan: the scope resolves every task; the conditional phase and its tasks are out of scope', () => {
  const s = PLAN.resolveScope(copy());
  assert.deepStrictEqual(s.E, []); assert.deepStrictEqual(s.W, []);
  assert.deepStrictEqual(s.tasks, { 'FF-T01': 'required', 'FF-T02': 'optional', 'FF-T03': 'required', 'FF-T04': 'required', 'FF-T05': 'required', 'FF-T06': 'required',
    'FF-T07': 'not-applicable', 'FF-T08': 'not-applicable', 'FF-T09': 'required', 'FF-T10': 'required' });
  assert.deepStrictEqual(s.phases, { 'FF-P1': true, 'FF-P2': true, 'FF-P3': false, 'FF-P4': true });
  // MOBILE false: the conditional task and the task that follows it (a task reference) leave the scope together
  const off = PLAN.resolveScope(copy({ request: q => { q.scope.MOBILE = false; } }));
  assert.deepStrictEqual(off.E, []);
  assert.strictEqual(off.tasks['FF-T05'], 'not-applicable'); assert.strictEqual(off.tasks['FF-T06'], 'not-applicable');
  // an optional task stays in the playbook in every scope
  assert.strictEqual(off.tasks['FF-T02'], 'optional');
});

test('playbook plan: the plan is refused when it is incomplete or pins another version', () => {
  assert.ok(has(PLAN.resolveScope(copy({ request: q => { delete q.scope.ERP; } })).E, /no decision .* "ERP"/));
  assert.ok(has(PLAN.resolveScope(copy({ request: q => { q.methodology = 'fieldflow-service-rollout@2.0'; } })).E, /installed version is 1\.0/));
  assert.ok(has(PLAN.resolveScope(copy({ request: q => { q.methodology = 'no-such@1.0'; } })).E, /not installed/));
  assert.ok(has(PLAN.resolveScope(copy({ request: q => { q.scope.EXTRA = true; } })).W, /"EXTRA" is not a condition/));
  assert.ok(has(PLAN.resolveScope(path.join(os.tmpdir(), 'pb-none-' + process.pid)).E, /no plan/));
});

test('playbook plan: every input of a required task has a required producer, "(if available)" or a named external source (PLAYBOOK-10)', () => {
  // the validation task needs the offline configuration without "(if available)": fine while MOBILE holds, refused without it
  const strict = t => t.replace('Inputs: FF-D04, FF-D05 (if available)', 'Inputs: FF-D04, FF-D05');
  assert.ok(fs.readFileSync(MFILE, 'utf8').includes('Inputs: FF-D04, FF-D05 (if available)'), 'fixture text');
  assert.deepStrictEqual(PLAN.resolveScope(copy({ methodology: strict })).E, []);
  const off = PLAN.resolveScope(copy({ methodology: strict, request: q => { q.scope.MOBILE = false; } }));
  assert.ok(has(off.E, /FF-T09 is required in this scope but its input FF-D05 comes from FF-T05, which is not-applicable/), off.E.join('\n'));
  // the plan can name where it comes from instead
  const ext = PLAN.resolveScope(copy({ methodology: strict, request: q => { q.scope.MOBILE = false; q.external_sources = { 'FF-D05': 'The existing device policy of the IT team.' }; } }));
  assert.deepStrictEqual(ext.E, []);
  assert.ok(has(PLAN.resolveScope(copy({ request: q => { q.external_sources = { 'FF-D99': 'x' }; } })).W, /FF-D99 is not a deliverable/));
});

test('playbook skeleton: methodology fields from the plan, authored fields empty, learner-readable conditions', () => {
  const pb = SK.build(PLAN.resolveScope(copy()));
  assert.strictEqual(pb.phases.length, 4); assert.strictEqual(pb.phases[2].applicable, false);
  assert.strictEqual(pb.phases[2].condition, 'work orders come from an ERP system');
  assert.strictEqual(pb.tasks['FF-T05'].condition, 'technicians work offline on mobile devices');
  assert.match(pb.tasks['FF-T06'].condition, /^when "Enable offline mobile work" is part of the implementation$/);
  assert.deepStrictEqual(pb.tasks['FF-T04'].inputs, [{ deliverable: 'FF-D01', if_available: false }, { deliverable: 'FF-D02', if_available: true }]);
  assert.deepStrictEqual(pb.tasks['FF-T01'].external, ['The service catalogue']);
  assert.strictEqual(pb.tasks['FF-T07'].applicable, false);
  assert.strictEqual(pb.deliverables['FF-D06'].final, true); assert.strictEqual(pb.deliverables['FF-D01'].title, 'Service scope');
  assert.doesNotMatch(pb.phases[1].exit, /FF-D\d/); assert.match(pb.phases[1].exit, /when part of the implementation/);
  for (const t of Object.values(pb.tasks)) { assert.strictEqual(t.when, ''); assert.deepStrictEqual(t.steps, []); }
});

test('playbook check: the FieldFlow content is valid; each rule refuses its violation', () => {
  const ok = B.check(copy());
  assert.deepStrictEqual(ok.E, []); assert.deepStrictEqual(ok.W, []);
  assert.deepStrictEqual(ok.stats, { phases: 4, tasks: 10, applicable: 8, steps: 24, deliverables: 10 });
  const cases = [
    [pb => { pb.tasks['FF-T03'].kind = 'optional'; }, /FF-T03\.kind: must be "mandatory"/],
    [pb => { pb.tasks['FF-T05'].inputs = []; }, /FF-T05\.inputs: must be/],
    [pb => { pb.tasks['FF-T02'].when = ''; }, /FF-T02: "when" is empty/],
    [pb => { pb.tasks['FF-T03'].steps[1].id = 'FF-T03.s9'; }, /FF-T03 step 2: id must be FF-T03\.s2/],
    [pb => { pb.tasks['FF-T03'].steps.splice(1); }, /FF-T03: 1 steps; an applicable task has 2 to 6/],
    [pb => { pb.tasks['FF-T03'].steps[0].kind = 'video'; }, /FF-T03\.s1: kind must be one of/],
    [pb => { pb.tasks['FF-T03'].steps[0].instruction = ' '; }, /FF-T03\.s1: instruction is empty/],
    [pb => { pb.tasks['FF-T03'].steps.forEach(s => { s.optional = true; }); }, /every step is optional/],
    [pb => { pb.tasks['FF-T07'].steps = [{ id: 'FF-T07.s1', title: 'x', kind: 'guidance', instruction: 'x' }]; }, /FF-T07: not applicable in this scope, so it has no steps/],
    [pb => { pb.tasks['FF-T03'].people = ['nobody']; }, /person nobody is not in the cast/],
    [pb => { pb.tasks['FF-T03'].done = []; }, /FF-T03: "done" needs/],
    [pb => { pb.deliverables['FF-D03'].blocks[0].rows[0].step = 'FF-T04.s1'; }, /FF-D03 block 1: step "FF-T04\.s1" is not a step of FF-T03/],
    [pb => { pb.deliverables['FF-D03'].blocks[0].rows[0].cells.pop(); }, /a row has 2 cells for 3 columns/],
    [pb => { pb.deliverables['FF-D03'].blocks = []; }, /FF-D03: no blocks/],
    [pb => { pb.deliverables['FF-D03'].blocks[0].type = 'chart'; }, /type must be one of/],
    [pb => { pb.deliverables['FF-D03'].final = true; }, /FF-D03: task and final must be FF-T03, false/],
    [pb => { pb.scenario.example_label = ''; }, /scenario\.example_label is empty/],
    [pb => { pb.methodology.version = '0.9'; }, /^methodology: must be/],
    [pb => { pb.phases.reverse(); }, /^phases: /],
    [pb => { delete pb.tasks['FF-T10']; }, /FF-T10: missing/],
    [pb => { pb.tasks['FF-T99'] = {}; }, /FF-T99: not a task of the methodology/],
  ];
  for (const [change, re] of cases) { const r = B.check(copy({ playbook: change })); assert.ok(has(r.E, re), re + ' not reported:\n' + r.E.join('\n')); }
  const w = B.check(copy({ playbook: pb => { pb.deliverables['FF-D05'].blocks[0].items.pop(); pb.tasks['FF-T03'].steps[0].tip = 'Use <b>bold</b>'; } }));
  assert.deepStrictEqual(w.E, []);
  assert.ok(has(w.W, /FF-T05\.s3: adds nothing/)); assert.ok(has(w.W, /FF-T03\.s1: contains HTML/));
});

test('playbook build: one offline page with the template and the data; nothing is written when the check fails', () => {
  const dir = copy(), r = B.build(dir);
  assert.deepStrictEqual(r.E, []);
  const html = fs.readFileSync(path.join(dir, 'playbook.html'), 'utf8');
  assert.match(html, /^<!DOCTYPE html>/); assert.match(html, /<title>FieldFlow service rollout<\/title>/);
  assert.match(html, /window\.PLAYBOOK=\{/); assert.match(html, /window\.PLAYBOOK_BRAND=null;/);   // a fictional ecosystem has no brand
  assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]+(src|href)=["']?(https?:)?\/\//i);     // offline: nothing loaded from the network
  assert.doesNotMatch(html.slice(html.indexOf('window.PLAYBOOK=')), /<\/script>(?![\s\S]*<script>)[\s\S]*window\.PLAYBOOK/);
  const report = read(path.join(dir, '_internal', 'playbook', 'build.json'));
  assert.strictEqual(report.methodology, 'fieldflow-service-rollout@1.0'); assert.strictEqual(report.stats.steps, 24);
  // a step text holding a closing script tag stays inside the data
  const t = copy({ playbook: pb => { pb.tasks['FF-T03'].steps[0].tip = '</script><script>alert(1)</script>'; } });
  assert.deepStrictEqual(B.build(t).E, []);
  const h = fs.readFileSync(path.join(t, 'playbook.html'), 'utf8');
  assert.strictEqual((h.match(/<script>/g) || []).length, 2);
  // a failing check writes nothing
  const bad = copy({ playbook: pb => { pb.title = ''; } });
  assert.ok(B.build(bad).E.length); assert.ok(!fs.existsSync(path.join(bad, 'playbook.html')));
});

test('playbook build: 40 tasks in 8 phases build quickly and stay small', () => {
  const dir = require('./fixtures/playbooks/scale.js').make(fs.mkdtempSync(path.join(os.tmpdir(), 'pb-scale-')));
  const r = B.build(dir);
  assert.deepStrictEqual(r.E, []);
  assert.deepStrictEqual([r.stats.phases, r.stats.tasks], [8, 40]);
  assert.ok(r.stats.applicable < 40, 'some tasks are out of scope');
  assert.ok(r.bytes < 2e6, 'main file under 2 MB: ' + r.bytes); assert.ok(r.ms < 3000, 'build time ' + r.ms + ' ms');
});

test('playbook CLI: skeleton never overwrites; check and build report and set the exit code', () => {
  const run = (...a) => { try { return { out: execFileSync(process.execPath, [FACTORY, ...a], { encoding: 'utf8', stdio: 'pipe' }), code: 0 }; } catch (e) { return { out: (e.stdout || '') + (e.stderr || ''), code: e.status }; } };
  const dir = copy();
  assert.match(run('playbook', 'skeleton', dir).out, /exists; nothing is overwritten/);
  fs.rmSync(path.join(dir, '_internal', 'playbook', 'playbook.json'));
  const sk = run('playbook', 'skeleton', dir);
  assert.strictEqual(sk.code, 0, sk.out); assert.match(sk.out, /7 required, 1 optional, 2 not applicable/);
  const ck = run('playbook', 'check', dir);
  assert.strictEqual(ck.code, 1); assert.match(ck.out, /FAILED/);   // the skeleton alone is not authored content
  const ok = copy(), b = run('playbook', 'build', ok);
  assert.strictEqual(b.code, 0, b.out); assert.match(b.out, /OK +4 phases · 10 tasks \(8 in scope\) · 24 steps/); assert.match(b.out, /Built /);
  assert.match(run('playbook', 'nothing').out, /usage: factory\.js playbook/);
});
