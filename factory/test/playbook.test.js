'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Implementation Playbooks (factory/playbooks/, docs/contracts/playbook.md): the plan's resolved scope and its input validation
// (PLAYBOOK-10), the skeleton, the content validation and the build. The synthetic FieldFlow playbook (fixtures/playbooks/fieldflow/)
// covers mandatory, conditional, optional and not-applicable tasks; the generated scale fixture covers 38 tasks in 8 phases.
// The template's behaviour in the browser (navigation, progress, persistence) is checked by factory.js check (runtime/check.js).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const PLAN = require('../playbooks/plan.js'), SK = require('../playbooks/skeleton.js'), B = require('../playbooks/build.js'), PR = require('../playbooks/practice.js');
const PRACTICE = path.join(__dirname, 'fixtures', 'playbooks', 'practice-guide');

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
  if (q.practice) q.practice = path.resolve(path.join(FIX, '_internal', 'playbook'), q.practice);   // the fixture's practice guide, from the copy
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
  // schema v2 (contract section 3): the instruction language, prerequisites and their setup, applies, repeat, decisions, anchors, trees
  const S = (pb, id) => pb.tasks[id.split('.')[0]].steps.find(x => x.id === id);
  const v2 = [
    [pb => { pb.schema_version = '1'; }, /schema must be playbook v2/],
    [pb => { S(pb, 'FF-T03.s2').actions[0] = 'Open {menu:Admin}.'; }, /FF-T03\.s2: .*menu/],
    [pb => { S(pb, 'FF-T03.s2').actions[0] = 'Open {btn:Admin.'; }, /FF-T03\.s2: .*brace/i],
    [pb => { S(pb, 'FF-T03.s2').title = 'Create {btn:roles}'; }, /FF-T03\.s2: no instruction markup in a title/],
    [pb => { S(pb, 'FF-T03.s2').actions[0] = 'Enter {v:name}.'; }, /FF-T03\.s2: \{v:…\} values belong to a repeated step/],
    [pb => { S(pb, 'FF-T03.s2').actions[0] = '?area:Enter it.'; }, /belongs to a repeated step/],
    [pb => { S(pb, 'FF-T04.s2').repeat.items[1].name = 'North-Coast'; }, /repeat: "North-Coast" twice/],
    [pb => { delete S(pb, 'FF-T04.s2').repeat.items[1].groups; }, /item "North-Valley" has no "groups" for \{v:groups\}/],
    [pb => { S(pb, 'FF-T04.s2').repeat.noun = ''; }, /repeat: noun names one item/],
    [pb => { S(pb, 'FF-T04.s2').repeat.items = []; }, /repeat: items are empty/],
    [pb => { pb.tasks['FF-T03'].prerequisites[1].missing = 'Ask.'; }, /ff-signin.*either "missing".*or "setup"/],
    [pb => { pb.tasks['FF-T03'].prerequisites[1].setup.minutes = 0; }, /setup: minutes must be a positive whole number/],
    [pb => { pb.tasks['FF-T03'].prerequisites[1].setup.parts[1].title = ''; }, /setup in several parts names each part/],
    [pb => { pb.tasks['FF-T03'].prerequisites[1].setup.parts[0].actions = []; }, /setup: every part has actions/],
    [pb => { pb.tasks['FF-T03'].prerequisites[0].check = ''; }, /"check" says how the learner can tell/],
    [pb => { S(pb, 'FF-T04.s3').prerequisites[0].id = 'ff-admin'; }, /ff-admin.*id used twice/],
    [pb => { delete S(pb, 'FF-T04.s3').applies.example; }, /applies: example is the scenario's answer/],
    [pb => { S(pb, 'FF-T04.s3').applies.means = ''; }, /applies: "means" says what Yes adds/],
    [pb => { pb.tasks['FF-T04'].steps.forEach(x => { if (x.id !== 'FF-T04.s3') x.applies = S(pb, 'FF-T04.s3').applies; }); }, /keeps at least one step that always applies/],
    [pb => { pb.tasks['FF-T04'].done[pb.tasks['FF-T04'].done.length - 1].step = 'FF-T04.s2'; }, /FF-T04\.done: .*not a step of FF-T04 with "applies"/],
    [pb => { pb.tasks['FF-T04'].done = [{ text: 'x', step: 'FF-T04.s3' }]; }, /at least one condition holds whatever the learner answers/],
    [pb => { S(pb, 'FF-T01.s2').decision.choice = 0; }, /decision: choice is the number of the chosen alternative/],
    [pb => { S(pb, 'FF-T01.s2').decision.by = 'nobody'; }, /decision: "by" is a person of the cast/],
    [pb => { S(pb, 'FF-T01.s2').alternatives.splice(1); }, /decision: a decision chooses among two or more/],
    [pb => { S(pb, 'FF-T01.s1').tip.at = 9; }, /FF-T01\.s1\.tip: "at" is an action of this step/],
    [pb => { S(pb, 'FF-T03.s2').troubleshoot[0].at = 0; }, /troubleshoot.*"at" is an action/],
    [pb => { pb.tasks['FF-T01'].scene.at = 7; }, /FF-T01\.scene\.at: an action of the first step/],
    [pb => { pb.tasks['FF-T01'].minutes = 1.5; }, /FF-T01\.minutes: a positive whole number/],
    [pb => { S(pb, 'FF-T04.s2').practice.note = 'word '.repeat(31); }, /practice\.note: at most 30 words/],
    [pb => { pb.deliverables['FF-D04'].blocks[1].items[1].parent = 'nowhere'; }, /the parent "nowhere" of "nc" is not an item/],
    [pb => { pb.deliverables['FF-D04'].blocks[1].items[0].parent = 'nc'; }, /"north" is its own ancestor|"nc" is its own ancestor/],
    [pb => { pb.deliverables['FF-D04'].blocks[1].items[1].id = 'north'; }, /every tree item has its own id/],
  ];
  for (const [change, re] of v2) { const r = B.check(copy({ playbook: change })); assert.ok(has(r.E, re), re + ' not reported:\n' + r.E.join('\n')); }
  const wv = B.check(copy({ playbook: pb => { S(pb, 'FF-T03.s2').actions[1] = 'Click **New Role** to add it.'; delete S(pb, 'FF-T04.s2').practice.note; S(pb, 'FF-T04.s2').repeat.items[1].name = 'South-Hills'; } }));
  assert.deepStrictEqual(wv.E, []);
  assert.ok(has(wv.W, /\*\*New Role\*\* looks like a product control/), wv.W.join('\n'));
  assert.ok(has(wv.W, /simulation uses values the scenario does not/), wv.W.join('\n'));
  assert.ok(has(wv.W, /"South-Hills" is not in the task's deliverable/), wv.W.join('\n'));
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
  // the page carries the content without its internal fields (sources, "_"-prefixed notes)
  const src = copy({ playbook: pb => { pb.sources = ['internal://a']; pb.tasks['FF-T01']._note = 'author only'; pb.tasks['FF-T01'].steps[0].sources = ['x']; } });
  assert.deepStrictEqual(B.build(src).E, []);
  const hs = fs.readFileSync(path.join(src, 'playbook.html'), 'utf8'), data = /window\.PLAYBOOK=(\{.*?\});window\.PLAYBOOK_PRACTICE/.exec(hs)[1];
  assert.ok(!/"sources"|"_note"|internal:\/\/a|author only/.test(data), 'no sources or "_"-fields in the page');
  assert.deepStrictEqual(B.pageData({ a: 1, sources: [1], _x: 2, b: { _y: 3, c: [{ sources: 1, d: 4 }] } }), { a: 1, b: { c: [{ d: 4 }] } });
  const report = read(path.join(dir, '_internal', 'playbook', 'build.json'));
  assert.strictEqual(report.methodology, 'fieldflow-service-rollout@1.0'); assert.strictEqual(report.stats.steps, 24);
  // a step text holding a closing script tag stays inside the data
  const t = copy({ playbook: pb => { pb.tasks['FF-T03'].steps[0].tip = '</script><script>alert(1)</script>'; } });
  assert.deepStrictEqual(B.build(t).E, []);
  const h = fs.readFileSync(path.join(t, 'playbook.html'), 'utf8');
  assert.strictEqual((h.match(/<script>/g) || []).length, 4);   // the brand, the appearance (look.js, in <head>), the data, the runtime
  assert.ok(h.indexOf('window.PLAYBOOK_BRAND=') < h.indexOf('</head>') && h.indexOf('peb-playbook-look:') < h.indexOf('</head>'), 'the appearance applies before the first paint');
  // a failing check writes nothing
  const bad = copy({ playbook: pb => { pb.title = ''; } });
  assert.ok(B.build(bad).E.length); assert.ok(!fs.existsSync(path.join(bad, 'playbook.html')));
});

test('playbook build: 38 tasks in 8 phases build quickly and stay small', () => {
  const dir = require('./fixtures/playbooks/scale.js').make(fs.mkdtempSync(path.join(os.tmpdir(), 'pb-scale-')));
  const r = B.build(dir);
  assert.deepStrictEqual(r.E, []);
  assert.deepStrictEqual([r.stats.phases, r.stats.tasks], [8, 38]);
  assert.ok(r.stats.applicable < 38, 'some tasks are out of scope');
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

// ---- guided practice (contract section 5; PLAYBOOK-12 to PLAYBOOK-15) ----
test('playbook practice: links are checked against the practice guide; each rule refuses its violation', () => {
  const ok = B.check(copy());
  assert.deepStrictEqual(ok.E, []);
  assert.strictEqual(ok.coverage.links, 2); assert.strictEqual(ok.coverage.guides, 2);
  const t04 = ok.coverage.tasks.find(t => t.id === 'FF-T04');
  assert.deepStrictEqual(t04.practice.map(p => p.guide), ['ff-create-territory']); assert.deepStrictEqual(t04.without, ['FF-T04.s3']);
  assert.ok(t04.touchpoints.length > 0, 'the methodology touchpoints are part of the coverage');
  assert.match(PR.coverageText(ok.coverage), /2 of 5 product steps with practice/);
  const step = (pb, id) => Object.values(pb.tasks).flatMap(t => t.steps || []).find(x => x.id === id);
  const E = (change, req) => B.check(copy({ playbook: change, request: req })).E;
  assert.ok(has(E(pb => { step(pb, 'FF-T04.s2').practice.guide = 'no-such-guide'; }), /not a guide of the practice guide/));
  assert.ok(has(E(pb => { step(pb, 'FF-T04.s2').practice.why = ''; }), /why: one or two sentences/));
  assert.ok(has(E(pb => { step(pb, 'FF-T04.s2').practice.why = 'word '.repeat(50); }), /at most 45 words/));
  assert.ok(has(E(pb => { step(pb, 'FF-T04.s2').practice.chapter = 9; }), /chapter: a chapter of/));
  assert.deepStrictEqual(E(pb => { step(pb, 'FF-T04.s2').practice.chapter = 2; }), []);
  assert.ok(has(E(null, q => { delete q.practice; }), /the plan names no practice guide/));
  assert.ok(has(E(null, q => { q.practice = path.join(os.tmpdir(), 'no-such-practice'); }), /has no guide.html/));
  // warnings: a link on a step that is not a product step; a guide no step links
  const w = B.check(copy({ playbook: pb => { delete step(pb, 'FF-T03.s2').practice; step(pb, 'FF-T03.s1').practice = { guide: 'ff-assign-role', why: 'You rehearse it.' }; } }));
  assert.deepStrictEqual(w.E, []); assert.ok(has(w.W, /a practice link on a guidance step/));
  const u = B.check(copy({ playbook: pb => { delete step(pb, 'FF-T03.s2').practice; } }));
  assert.ok(has(u.W, /"Assign a Role" \(ff-assign-role\) is in the practice guide but no step links it/));
  // without a practice guide and without links: nothing about practice
  const none = B.check(copy({ request: q => { delete q.practice; }, playbook: pb => { for (const t of Object.values(pb.tasks)) for (const x of t.steps || []) delete x.practice; } }));
  assert.deepStrictEqual(none.E, []); assert.ok(!has(none.W, /practice/));
});

test('playbook practice: one file or a folder package; the guide output is never changed', () => {
  const before = fs.readFileSync(path.join(PRACTICE, 'guide.html'));
  const one = copy(), r1 = B.build(one);
  assert.deepStrictEqual(r1.E, []); assert.strictEqual(r1.package, 'single');
  const h1 = fs.readFileSync(path.join(one, 'playbook.html'), 'utf8');
  assert.match(h1, /<script type="application\/octet-stream" id="pebpx" data-encoding="gzip-base64">/);
  const payload = /id="pebpx"[^>]*>([^<]+)<\/script>/.exec(h1)[1], inner = require('zlib').gunzipSync(Buffer.from(payload, 'base64')).toString('utf8');
  assert.ok(inner.includes('id="' + PR.MARK + '"') && inner.includes('GuideRuntime'), 'the embedded practice page carries the bridge');
  const data = JSON.parse(/window\.PLAYBOOK_PRACTICE=(.*?);<\/script>/.exec(h1)[1]);
  assert.strictEqual(data.package, 'single'); assert.strictEqual(data.src, null); assert.deepStrictEqual(Object.keys(data.guides).sort(), ['ff-assign-role', 'ff-create-territory']);
  assert.ok(!fs.existsSync(path.join(one, 'practice')));
  const two = copy(), r2 = B.build(two, { package: 'folder' });
  assert.deepStrictEqual(r2.E, []); assert.strictEqual(r2.files.length, 2);
  const h2 = fs.readFileSync(path.join(two, 'playbook.html'), 'utf8'), pf = path.join(two, 'practice', 'practice.html');
  assert.ok(!h2.includes('id="pebpx"')); assert.match(h2, /"src":"practice\/practice.html"/);
  assert.ok(fs.readFileSync(pf, 'utf8').includes('id="' + PR.MARK + '"'));
  // a later single-file build removes the folder package's practice page it wrote
  assert.deepStrictEqual(B.build(two).E, []); assert.ok(!fs.existsSync(pf));
  assert.ok(has(B.build(two, { package: 'zip' }).E, /package: "zip"/));
  assert.ok(before.equals(fs.readFileSync(path.join(PRACTICE, 'guide.html'))), 'the practice guide output is unchanged');
  // no practice: no payload, PLAYBOOK_PRACTICE null
  const none = copy({ request: q => { delete q.practice; }, playbook: pb => { for (const t of Object.values(pb.tasks)) for (const x of t.steps || []) delete x.practice; } });
  assert.deepStrictEqual(B.build(none).E, []);
  const h3 = fs.readFileSync(path.join(none, 'playbook.html'), 'utf8'); assert.ok(h3.includes('window.PLAYBOOK_PRACTICE=null;') && !h3.includes('pebpx"'));
});

test('playbook practice: the bridge is the only practice code in the guide page and the template stays product-agnostic', () => {
  const bridge = fs.readFileSync(path.join(B.THEME, 'practice-bridge.js'), 'utf8');
  assert.ok(!/<\/script/i.test(bridge), 'the bridge never closes the script element it is embedded in');
  for (const f of ['theme.js', 'theme.css', 'practice-bridge.js']) assert.ok(!/informatica|cdgc|salesforce/i.test(fs.readFileSync(path.join(B.THEME, f), 'utf8')), f + ' names no vendor');
});
