'use strict';
require('./env.js');   // a temporary workspace also when this file runs alone (node --test <file>)
// Implementation Playbook creation (P4; factory/standards/playbooks/CREATION.md, docs/contracts/playbook.md sections 7 and 8):
// the workspace place and logical id, the creation context and customer-name refusal (page, decoded practice guide, id, folder),
// the shared scenario, the quality checks, parallel parts and their merge, the lifecycle (revisions, refinement with material and
// editorial changes, rollback, archive, restore) and approval. Uses the synthetic FieldFlow playbook in a temporary workspace.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const PATHS = require('../platform/paths.js'), B = require('../playbooks/build.js'), Q = require('../playbooks/quality.js'), SC = require('../playbooks/scenario.js');
const PARTS = require('../playbooks/parts.js'), OUT = require('../playbooks/outputs.js'), PLAN = require('../playbooks/plan.js'), PK = require('../playbooks/pack.js');

const FIX = path.join(__dirname, 'fixtures', 'playbooks', 'fieldflow'), MROOT = path.join(__dirname, 'fixtures', 'methodologies'), PRACTICE = path.join(__dirname, 'fixtures', 'playbooks', 'practice-guide');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const has = (list, re) => list.some(x => re.test(x));
let n = 0;
// a FieldFlow playbook output in the test workspace: experiences/<ctx>/fieldflow/playbooks/<name>/
function output({ ctx = 'general', request, playbook } = {}) {
  const dir = path.join(PATHS.playbookHome(ctx, 'fieldflow'), 'ff-' + (++n)), I = path.join(dir, '_internal', 'playbook');
  fs.mkdirSync(I, { recursive: true });
  const q = read(path.join(FIX, '_internal', 'playbook', 'request.json')), pb = read(path.join(FIX, '_internal', 'playbook', 'playbook.json'));
  q.methodology_root = MROOT; q.practice = PRACTICE; q.id = pb.id = 'ff-rollout-' + n;
  if (request) request(q); if (playbook) playbook(pb);
  fs.writeFileSync(path.join(I, 'request.json'), JSON.stringify(q, null, 2));
  fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify(pb, null, 2));
  return dir;
}
const scenario = extra => ({ schema_name: 'playbook-scenario', schema_version: '1', organization: { name: 'Harbourline Utilities', kind: 'Regional water utility (fictional)', summary: 'Field service.' },
  basis: [{ text: 'A regional water utility', basis: 'synthetic' }], people: [{ id: 'priya', name: 'Priya Nair', role: 'Service operations lead' }],
  landscape: [{ id: 'erp', name: 'Harbourline ERP', technology: 'SAP S/4HANA', hosting: 'on-premises', role: 'work orders' }],
  records: [{ id: 't-work-order', type: 'table', name: 'WORK_ORDER_HDR', of: 'erp' }], contracts: { 'FF-D01': { summary: 'The service scope.' } },
  environment: [{ id: 'tech-role', what: 'The technician role', created_by: 'FF-T04' }], ...(extra || {}) });

test('playbook outputs: a workspace place and a logical id that round-trips', () => {
  const dir = output();
  const id = PATHS.idOf(dir);
  assert.match(id, /^playbook-output:general\/ff-\d+$/);
  assert.strictEqual(PATHS.resolveId(id), dir);
  assert.strictEqual(PATHS.legacyPath(id), 'outputs/playbooks/' + id.split(':')[1]);
  assert.ok(PATHS.playbookOwners().some(o => o.dir === path.dirname(dir)));
});

test('playbook creation: the methodology status is stated, product work cites sources, a critical product gap stops the build', () => {
  const ok = output();
  assert.deepStrictEqual(B.check(ok).E, []);
  assert.ok(has(B.check(output({ playbook: pb => { pb.subtitle = 'No status here.'; } })).E, /methodology is draft; the subtitle says so/));
  assert.ok(has(B.check(output({ playbook: pb => { pb.tasks['FF-T05'].sources = []; } })).E, /FF-T05: product or technical steps without sources/));
  const gap = output({ playbook: pb => { pb.tasks['FF-T05']._gaps = [{ about: 'How to enable offline sync', kind: 'product', critical: true, tried: ['knowledge search "offline"'] }]; } });
  assert.ok(has(B.check(gap).E, /unresolved critical product-knowledge gap/));
  const soft = output({ playbook: pb => { pb.tasks['FF-T05']._gaps = [{ about: 'The customer\'s device fleet', kind: 'customer', critical: false }]; } });
  const c = B.check(soft); assert.deepStrictEqual(c.E, []); assert.strictEqual(c.gaps.length, 1);
  assert.ok(has(B.check(output({ playbook: pb => { pb.tasks['FF-T05']._gaps = [{ about: 'x', kind: 'product' }]; } })).E, /says what was searched/));
});

test('playbook creation: the scenario is validated; with one, depth, deflection, consistency and the environment ledger are checked', () => {
  const dir = output(), I = path.join(dir, '_internal', 'playbook');
  fs.writeFileSync(path.join(I, 'scenario.json'), JSON.stringify(scenario()));
  let c = B.check(dir); assert.deepStrictEqual(c.E, [], c.E.join('\n'));
  assert.ok(has(c.W, /environment tech-role .*no prerequisite names it/));
  // a broken scenario stops the check
  fs.writeFileSync(path.join(I, 'scenario.json'), JSON.stringify(scenario({ landscape: [{ id: 'erp', name: 'X', technology: 'Y', hosting: 'moon', role: 'z' }] })));
  assert.ok(has(B.check(dir).E, /hosting is one of/));
  // deflection, near-miss identifiers, a prerequisite that names a later environment object without setup
  fs.writeFileSync(path.join(I, 'scenario.json'), JSON.stringify(scenario({ environment: [{ id: 'tech-role', what: 'The technician role', created_by: 'FF-T06' }] })));
  const pb = read(path.join(I, 'playbook.json'));
  pb.tasks['FF-T05'].steps[0].actions.push('If it fails, contact your administrator.', 'Read the table {val:WORK_ORDER_HDRS} first.');
  pb.tasks['FF-T05'].steps[0].prerequisites = [{ id: 'tech-role-ready', title: 'The technician role exists', check: 'You see it in Roles.', _env: 'tech-role' }];
  fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify(pb));
  c = B.check(dir);
  assert.ok(has(c.W, /FF-T05\.s1: "contact your administrator"/), c.W.join('\n'));
  assert.ok(has(c.W, /"WORK_ORDER_HDRS" nearly matches the scenario's "WORK_ORDER_HDR"/));
  // not near-misses: a column the scenario's own notes use, a filter on a scenario name, a short word one edit further away
  // nor the prefix of a name the scenario uses (WORK_ORDER_HDR_ in WORK_ORDER_HDR_LINES)
  pb.tasks['FF-T05'].steps[0].actions.push('Classify {val:WORK_ORDER_ID} and filter {val:WORK_ORDER_HDR/*}; grant {val:CONNECT}; match the prefix {val:WORK_ORDER_HDR_}.');
  const s2 = scenario({ environment: [{ id: 'tech-role', what: 'The technician role', created_by: 'FF-T06' }], records: [{ id: 't-work-order', type: 'table', name: 'WORK_ORDER_HDR', of: 'erp', note: 'WORK_ORDER_ID, STATUS, WORK_ORDER_HDR_LINES' }, { id: 't-contact', type: 'table', name: 'CONTACT', of: 'erp' }] });
  fs.writeFileSync(path.join(I, 'scenario.json'), JSON.stringify(s2)); fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify(pb));
  c = B.check(dir);
  assert.ok(!c.W.some(w => /"(WORK_ORDER_ID|WORK_ORDER_HDR\/\*|CONNECT|WORK_ORDER_HDR_)" nearly/.test(w)), c.W.join('\n'));

  assert.ok(has(c.W, /"WORK_ORDER_HDRS" nearly matches/));
  assert.ok(has(c.E, /prerequisite "tech-role-ready": The technician role comes from FF-T06, a later task/));
});

test('playbook creation: completion criteria are the learner\'s (PLAYBOOK-38); later work never silently depends on a conditional step (PLAYBOOK-39); one outcome per fact (PLAYBOOK-40)', () => {
  const dir = output(), I = path.join(dir, '_internal', 'playbook');
  const sc = scenario({ people: [{ id: 'priya', name: 'Priya Nair', role: 'Service operations lead' }], records: [{ id: 't-work-order', type: 'table', name: 'WORK_ORDER_HDR', of: 'erp' }, { id: 'g-long', type: 'group', name: 'HU Long Distance Crews', of: 'erp' }] });
  fs.writeFileSync(path.join(I, 'scenario.json'), JSON.stringify(sc));
  const pb = read(path.join(I, 'playbook.json'));
  // a person, the organization, an identifier and a time in "done": an error for the names, a warning for the values
  pb.tasks['FF-T05'].done = ['Priya Nair has closed a job offline.', 'Harbourline Utilities runs the sync.', 'WORK_ORDER_HDR syncs at 03:00.', 'Each assigned technician has closed a job offline.'];
  // FF-T04.s3 is conditional (applies) and introduces the crew group; FF-T06 uses it unconditionally, FF-T07 only in its own conditional step
  pb.tasks['FF-T04'].steps[2].actions = [...(pb.tasks['FF-T04'].steps[2].actions || []), 'Create the group {val:HU Long Distance Crews}.'];
  pb.tasks['FF-T06'].steps[0].actions = [...(pb.tasks['FF-T06'].steps[0].actions || []), 'Assign {val:HU Long Distance Crews} to the route.'];
  fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify(pb));
  const c = B.check(dir);
  assert.ok(has(c.E, /FF-T05\.done\[1\]: names the scenario's Priya Nair/), c.E.join('\n'));
  assert.ok(has(c.E, /FF-T05\.done\[2\]: names the scenario's organization \(Harbourline Utilities\)/));
  assert.ok(has(c.W, /FF-T05\.done\[3\]: "WORK_ORDER_HDR" is the scenario's example value/), c.W.join('\n'));
  assert.ok(!c.E.concat(c.W).some(x => /FF-T05\.done\[4\]/.test(x)), 'a role-based criterion passes');
  assert.ok(has(c.W, /FF-T06\.s1: names "HU Long Distance Crews", which the conditional step FF-T04\.s3 creates/), c.W.join('\n'));
  // the same use inside a conditional step of its own is right
  const q = read(path.join(I, 'playbook.json'));
  q.tasks['FF-T06'].steps[0].actions.pop(); q.tasks['FF-T06'].steps[1].applies = { question: 'Did you create the long-distance crew group in FF-T04?', means: 'Assign it.', example: { answer: true, text: 'Harbourline did.' } };
  q.tasks['FF-T06'].steps[1].actions = [...(q.tasks['FF-T06'].steps[1].actions || []), 'Assign {val:HU Long Distance Crews} to the route.'];
  fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify(q));
  assert.ok(!B.check(dir).W.some(w => /PLAYBOOK-39/.test(w)), B.check(dir).W.join('\n'));
  // the outcomes ledger: one result per fact; a later change names what it replaces
  const plan = PLAN.resolveScope(dir);
  const outs = o => SC.check(scenario({ outcomes: o }), plan);
  assert.deepStrictEqual(outs([{ id: 'hop-erp', about: 'ERP to warehouse lineage', result: 'open condition', task: 'FF-T05' }, { id: 'hop-erp-2', about: 'ERP to warehouse lineage', result: 'proved', replaces: 'hop-erp' }]).W.filter(w => /outcomes/.test(w)), []);
  assert.ok(has(outs([{ id: 'a', about: 'ERP to warehouse lineage', result: 'open' }, { id: 'b', about: 'ERP to warehouse lineage', result: 'proved' }]).W, /already decided by a/));
  assert.ok(has(outs([{ id: 'a', about: 'x', result: 'y', replaces: 'zz' }]).E, /replaces zz, which is not an earlier outcome/));
  // one designated organization (PLAYBOOK-36) and one action per item (PLAYBOOK-37): warnings for the author
  const r = read(path.join(I, 'playbook.json'));
  r.tasks['FF-T05'].done = ['The change was tried in the sandbox organization first.'];
  r.tasks['FF-T05'].steps[0].actions = ['Open the job list, then filter it by crew.', 'Open ' + 'the job list '.repeat(14) + 'now.', 'Rename the schema SANDBOX_OLD.'];
  fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify(r));
  const w = B.check(dir).W;
  assert.ok(has(w, /FF-T05\.done\[1\]: "sandbox": the scenario has one designated organization/), w.join('\n'));
  assert.ok(has(w, /FF-T05\.s1 action 1 \("Open the job list, then filter …"\): "then" joins two actions/) && has(w, /FF-T05\.s1 action 2 \(".*"\): \d+ words/), w.join('\n'));
  assert.ok(!w.some(x => /FF-T05\.s1 action 3/.test(x)), 'an all-capitals identifier is not a sandbox');
});

test('playbook creation: implementation choices and paths (PLAYBOOK-41), command actions (PLAYBOOK-42), notes per repeat item', () => {
  const dir = output(), I = path.join(dir, '_internal', 'playbook'), P = path.join(I, 'playbook.json');
  fs.writeFileSync(path.join(I, 'scenario.json'), JSON.stringify(scenario()));
  const base = read(P), t = base.tasks['FF-T05'], s = t.steps[0], before = Q.fingerprint(t);
  t.choices = [...(t.choices || []), { id: 'agent-os', question: 'Which operating system will the agent run on?', options: [{ id: 'linux', label: 'Linux', text: 'Your servers run Linux.' }, { id: 'windows', label: 'Windows', text: 'Your servers run Windows.' }], example: 'linux' }];
  s.actions = [...s.actions, '?agent-os=linux: Sign in as {val:svcagent}.', { do: '?agent-os=linux: Start the agent.', cmd: './agent.sh startup INSTALL_TOKEN', where: 'Linux shell, as svcagent', params: [{ name: 'INSTALL_TOKEN', means: 'The install token. Keep it private.' }] }, '?agent-os=windows: Open {app:Services} and start the agent service.'];
  s.verify = ['The agent shows as running.', '?agent-os=linux: The status command reports {see:Up}.'];
  fs.writeFileSync(P, JSON.stringify(base));
  let r = B.check(dir);
  assert.deepStrictEqual(r.E, [], r.E.join('\n'));
  assert.ok(!r.W.some(w => /PLAYBOOK-4[12]/.test(w)), r.W.join('\n'));
  const cmdFp = Q.fingerprint(read(P).tasks['FF-T05']); assert.notStrictEqual(cmdFp, before, 'a command is material');
  const x = read(P); x.tasks['FF-T05'].steps[0].actions[4].cmd = './agent.sh start INSTALL_TOKEN'; assert.notStrictEqual(Q.fingerprint(x.tasks['FF-T05']), cmdFp, 'a changed command changes the fingerprint');
  assert.strictEqual(Q.fingerprint(read(path.join(FIX, '_internal', 'playbook', 'playbook.json')).tasks['FF-T05']), before, 'text-only steps keep their fingerprint');
  // errors: an unknown choice or option, a parameter missing from its command, a bad "when", items without a repeat, a path on the lead
  const bad = read(P), bs = bad.tasks['FF-T05'].steps[0];
  bs.actions.push('?db=oracle: Connect.', '?agent-os=mac: Open a terminal.', { do: 'Run it.', cmd: './x.sh', where: 'Linux shell', params: [{ name: 'GROUP_NAME', means: 'the group' }] });
  bs.troubleshoot = [{ problem: 'It fails.', fix: 'Retry.', when: 'agent-os' }, { problem: 'It fails.', fix: 'Retry.', items: ['North'] }];
  bs.instruction = '?agent-os=linux: Install it.';
  fs.writeFileSync(P, JSON.stringify(bad)); r = B.check(dir);
  for (const re of [/names no declared choice/, /"mac" is not an option of the choice agent-os/, /the parameter GROUP_NAME is not in the command/, /when is "<choice>=<option>"/, /items name repeat items; this step has no repeat/, /the lead paragraph holds for every path/])
    assert.ok(has(r.E, re), re + '\n' + r.E.join('\n'));
  // warnings: a command in prose, an undeclared placeholder, a title that names one option, an option with no line of its own
  const w = read(P); const ws = w.tasks['FF-T05'].steps[0];
  w.tasks['FF-T05'].choices = t.choices; ws.instruction = 'Install the agent.'; ws.troubleshoot = [];
  ws.actions = [ws.actions[0], 'Register it with `./agent.sh configure`, followed by your user name and the token.', { do: 'Run it.', cmd: './x.sh GROUP_NAME', where: 'Linux shell' }, '?agent-os=linux: Sign in.'];
  ws.verify = 'It runs.'; ws.title = 'Install the agent on Linux';
  fs.writeFileSync(P, JSON.stringify(w)); r = B.check(dir);
  assert.deepStrictEqual(r.E, [], r.E.join('\n'));
  for (const re of [/a command described in words/, /GROUP_NAME looks like a placeholder/, /FF-T05\.s1 title: names Linux outside its path/, /the Windows path of "agent-os" has no line of its own/])
    assert.ok(has(r.W, re), re + '\n' + r.W.join('\n'));
  // the example stays an example (PLAYBOOK-43): a prerequisite names the role, the scenario's person only marked as the example; an elided command
  const e = read(P), et = e.tasks['FF-T05'];
  et.prerequisites = [{ id: 'pq-a', title: 'Priya Nair can sign in', check: 'The lead can sign in.' }, { id: 'pq-b', title: 'The service lead can sign in', check: 'The lead signs in. In the example, Priya Nair. Harbourline example: Priya Nair (lead).' }];
  et.steps[0].actions = [...et.steps[0].actions, 'Generate the key with `openssl genrsa ...`.'];
  fs.writeFileSync(P, JSON.stringify(e)); r = B.check(dir);
  assert.ok(has(r.W, /FF-T05 prerequisite "pq-a" title: names the scenario's Priya Nair as a requirement/), r.W.join('\n'));
  assert.ok(!r.W.some(x => /"pq-b"/.test(x)), 'a value marked as the example is not a requirement');
  assert.ok(has(r.W, /an elided command/));
  // another task's step by number; a repeat note that names some items without "items"; "In the <org> example" is an example
  const q = read(P), qs = q.tasks['FF-T05'].steps[0], rs = q.tasks['FF-T04'].steps[1];
  qs.tip = 'Use the same crews as in FF-T04, step 2.';
  q.tasks['FF-T05'].prerequisites = [{ id: 'pq-c', title: 'The lead can sign in', check: 'The lead signs in. In the Harbourline example, Priya Nair.' }];
  rs.repeat.items.push({ ...rs.repeat.items[0], name: 'South-Ridge' });
  rs.troubleshoot = [{ problem: 'North-Coast has no jobs.', fix: 'Assign them.' }, { problem: 'A crew has no jobs.', fix: 'Assign them.', items: ['North-Valley'] }];
  fs.writeFileSync(P, JSON.stringify(q)); r = B.check(dir);
  assert.ok(has(r.W, /FF-T05\.s1: "FF-T04, step 2…" names another task's step by number/), r.W.join('\n'));
  assert.ok(has(r.W, /FF-T04\.s2 troubleshoot 1 .*names North-Coast but shows with every item/) && !has(r.W, /FF-T04\.s2 troubleshoot 2/), r.W.join('\n'));
  assert.ok(!r.W.some(x => /"pq-c"/.test(x)), '"In the <organization> example" marks the example');
  // the subtitle names the methodology version it is built from
  const v = read(P); v.subtitle = 'Based on the draft methodology, version 99.1.'; fs.writeFileSync(P, JSON.stringify(v));
  assert.ok(has(B.check(dir).E, /subtitle: names methodology version 99\.1/));
  // the scenario plans each choice on the earliest task it affects (pack declares it there)
  const scope = PLAN.resolveScope(output()), ch = c => SC.check(scenario({ choices: [c] }), scope).E;
  assert.deepStrictEqual(ch({ id: 'agent-os', question: 'Which OS?', options: [{ id: 'linux', label: 'Linux' }, { id: 'windows', label: 'Windows' }], example: 'linux', task: 'FF-T05' }), []);
  assert.ok(has(ch({ id: 'agent-os', question: 'Which OS?', options: [{ id: 'linux', label: 'Linux' }], example: 'mac', task: 'FF-T99' }), /two or more options/));
  assert.ok(has(ch({ id: 'agent-os', question: 'Which OS?', options: [{ id: 'linux', label: 'Linux' }, { id: 'windows', label: 'Windows' }], example: 'mac', task: 'FF-T99' }), /example is the id|earliest task/));
});

test('playbook creation: the scenario access model: a stakeholder holds the user role behind the stakeholder role, which covers the asset type', () => {
  const sc = require('../playbooks/plan.js').resolveScope(output());
  const acc = assignments => scenario({ people: [{ id: 'priya', name: 'Priya Nair', role: 'Lead' }, { id: 'omar', name: 'Omar Hale', role: 'Analyst' }], access: { groups: [{ name: 'Stewards', role: 'Steward Role', members: ['priya'] }, { name: 'Readers', role: 'Reader Role', members: ['omar'] }], stakeholder_roles: [{ name: 'Data Steward', user_role: 'Steward Role', asset_types: ['Business Term'] }], assignments } });
  assert.deepStrictEqual(SC.check(acc([{ asset: 'Work Order', type: 'Business Term', role: 'Data Steward', person: 'priya' }]), sc).E, []);
  const E = SC.check(acc([{ asset: 'Work Order', type: 'Business Term', role: 'Data Steward', person: 'omar' }, { asset: 'ERP', type: 'System', role: 'Data Steward', person: 'priya' }]), sc).E;
  assert.ok(has(E, /omar does not hold the user role Steward Role behind Data Steward/), E.join('\n'));
  assert.ok(has(E, /does not cover the asset type System/));
});

test('playbook creation: a customer-inspired playbook never names the customer (scenario, content, id, page, decoded practice guide)', t => {
  const prof = PATHS.customers('acme-ventures', 'customer.json');
  fs.mkdirSync(path.dirname(prof), { recursive: true });
  fs.writeFileSync(prof, JSON.stringify({ schema_name: 'customer-context', schema_version: '1', name: 'Acme Ventures', slug: 'acme-ventures', aliases: ['AcmeV'], facts: [], assumptions: [] }));
  const cust = q => { q.context = { type: 'customer', slug: 'acme-ventures' }; };
  const clean = output({ ctx: 'acme-ventures', request: cust });
  assert.deepStrictEqual(B.check(clean).E, []);
  assert.ok(has(B.check(output({ ctx: 'acme-ventures', request: cust, playbook: pb => { pb.tasks['FF-T05'].steps[0].instruction += ' As AcmeV does.'; } })).E, /FF-T05 names the customer \("AcmeV"/));
  assert.ok(has(B.check(output({ ctx: 'acme-ventures', request: q => { cust(q); q.id = 'acme-ventures-rollout'; }, playbook: pb => { pb.id = 'acme-ventures-rollout'; } })).E, /id "acme-ventures-rollout" names the customer/));
  const sdir = output({ ctx: 'acme-ventures', request: cust });
  fs.writeFileSync(path.join(sdir, '_internal', 'playbook', 'scenario.json'), JSON.stringify(scenario({ basis: [{ text: 'Acme Ventures runs field crews', basis: 'sourced', source: 'https://example.com' }] })));
  assert.ok(has(B.check(sdir).E, /scenario\.json names the customer/));
  // the practice guide: a copy that names the customer is refused in the built page (decoded) and nothing is written
  const pr = path.join(PATHS.ROOT, 'tmp-practice-' + n); fs.cpSync(PRACTICE, pr, { recursive: true });
  t.after(() => fs.rmSync(pr, { recursive: true, force: true }));   // the copy never outlives the test (L-169)
  fs.writeFileSync(path.join(pr, 'guide.html'), fs.readFileSync(path.join(pr, 'guide.html'), 'utf8').replace('</body>', '<p>Welcome, Acme Ventures team</p></body>'));
  const leak = output({ ctx: 'acme-ventures', request: q => { cust(q); q.practice = pr; } });
  const r = B.build(leak);
  assert.ok(has(r.E, /the practice guide names the customer/), r.E.join('\n'));
  assert.ok(!fs.existsSync(path.join(leak, 'playbook.html')));
  // the clean one builds, and its embedded practice guide decodes without the name
  const ok = B.build(clean); assert.deepStrictEqual(ok.E, []);
  const html = fs.readFileSync(path.join(clean, 'playbook.html'), 'utf8'), b64 = /id="pebpx"[^>]*>([^<]+)</.exec(html)[1];
  assert.doesNotMatch(html + zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8'), /acme/i);
});

test('playbook creation: authors write parts in parallel; merge never deletes a part or silently replaces authored content', () => {
  const dir = output(), sc = PLAN.resolveScope(dir), I = path.join(dir, '_internal', 'playbook');
  const full = read(path.join(I, 'playbook.json')), SK = require('../playbooks/skeleton.js');
  fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify({ ...SK.build(sc), title: full.title, subtitle: full.subtitle, scenario: full.scenario }));
  const written = PARTS.init(dir, sc, null);
  assert.deepStrictEqual(written, ['FF-P1', 'FF-P2', 'FF-P3', 'FF-P4']);
  assert.deepStrictEqual(PARTS.init(dir, sc, null), [], 'existing parts are kept');
  // an author fills its part from the authored fixture; the part check reports only its own phase
  const fill = ph => { const p = PARTS.read(dir, ph); for (const id of Object.keys(p.tasks)) p.tasks[id] = full.tasks[id]; for (const d of Object.keys(p.deliverables)) p.deliverables[d] = full.deliverables[d]; fs.writeFileSync(PARTS.fileOf(dir, ph), JSON.stringify(p)); };
  fill('FF-P2');
  assert.deepStrictEqual(B.checkPart(dir, 'FF-P2').E, []);
  assert.ok(B.checkPart(dir, 'FF-P1').E.length > 0 && B.checkPart(dir, 'FF-P1').E.every(e => /^FF-(T0[12]|D0[12])/.test(e)), B.checkPart(dir, 'FF-P1').E.join('\n'));
  // a part may not hold another phase's task
  const bad = PARTS.read(dir, 'FF-P4'); bad.tasks['FF-T01'] = full.tasks['FF-T01']; fs.writeFileSync(PARTS.fileOf(dir, 'FF-P4'), JSON.stringify(bad));
  assert.ok(has(B.checkPart(dir, 'FF-P4').E, /FF-T01 is not a task of this phase/));
  delete bad.tasks['FF-T01']; fs.writeFileSync(PARTS.fileOf(dir, 'FF-P4'), JSON.stringify(bad));
  for (const ph of ['FF-P1', 'FF-P3', 'FF-P4']) fill(ph);
  const m = PARTS.merge(dir, sc); assert.deepStrictEqual(m.E, []); assert.strictEqual(m.merged.length, 4);
  assert.deepStrictEqual(B.check(dir).E, []);
  assert.strictEqual(PARTS.phases(dir).length, 4, 'the parts stay');
  // a changed part does not replace merged content without --replace
  const p2 = PARTS.read(dir, 'FF-P2'); p2.tasks['FF-T05'].objective = 'Changed.'; fs.writeFileSync(PARTS.fileOf(dir, 'FF-P2'), JSON.stringify(p2));
  assert.ok(has(PARTS.merge(dir, sc).E, /FF-T05: playbook.json already holds other authored content/));
  assert.deepStrictEqual(PARTS.merge(dir, sc, { replace: true }).E, []);
  assert.strictEqual(read(path.join(I, 'playbook.json')).tasks['FF-T05'].objective, 'Changed.');
  // a later phase follows a choice its parallel author has just declared (not merged yet)
  const c2 = PARTS.read(dir, 'FF-P2'); c2.tasks['FF-T04'].choices = [{ id: 'agent-os', question: 'Which operating system?', options: [{ id: 'linux', label: 'Linux' }, { id: 'windows', label: 'Windows' }], example: 'linux' }]; fs.writeFileSync(PARTS.fileOf(dir, 'FF-P2'), JSON.stringify(c2));
  const c4 = PARTS.read(dir, 'FF-P4'), s9 = c4.tasks['FF-T09'].steps[0]; s9.actions = [...(s9.actions || []), '?agent-os=linux: Restart the agent.', '?agent-os=windows: Restart the agent service.']; fs.writeFileSync(PARTS.fileOf(dir, 'FF-P4'), JSON.stringify(c4));
  assert.ok(!B.checkPart(dir, 'FF-P4').E.some(e => /declared choice/.test(e)), B.checkPart(dir, 'FF-P4').E.join('\n'));
});

test('playbook lifecycle: revisions, material and editorial refinement, rollback, archive and restore', () => {
  const dir = output(), build = (d, o) => B.build(d, o);
  const r1 = B.build(dir); assert.deepStrictEqual(r1.E, []); assert.strictEqual(r1.revision.id, 'r001');
  assert.strictEqual(B.build(dir).revision.recorded, false, 'an unchanged build records nothing');
  const page = () => JSON.parse(/window\.PLAYBOOK=(\{.*?\});window\.PLAYBOOK_PRACTICE/s.exec(fs.readFileSync(path.join(dir, 'playbook.html'), 'utf8'))[1]);
  const fp1 = page().tasks['FF-T05'].fp; assert.match(fp1, /^[0-9a-f]{10}$/);
  // editorial: the wording of a reason changes, nothing the learner configures
  OUT.refinePrepare(dir, 'Explain why offline mode matters', ['FF-T05']);
  const tf = path.join(dir, '_internal', 'refine', 'work', 'playbook', 'tasks', 'FF-T05.json'), w = read(tf);
  w.task.steps[1].why = 'Lost devices are common in the field; keep their data small.'; fs.writeFileSync(tf, JSON.stringify(w));
  let a = OUT.refineApply(dir, true, build); assert.ok(a.check); assert.deepStrictEqual(a.report.editorial, ['FF-T05']); assert.deepStrictEqual(a.report.material, []);
  a = OUT.refineApply(dir, false, build); assert.strictEqual(a.build.revision.id, 'r002');
  assert.strictEqual(page().tasks['FF-T05'].fp, fp1, 'an editorial change keeps the fingerprint (learner progress stays)');
  // material: a configured value changes
  OUT.refinePrepare(dir, 'Offline mode for supervisors too', ['FF-T05']);
  const w2 = read(tf); w2.task.steps[0].actions[1] = 'Turn on {opt:Offline mode} for the role {val:supervisor}.'; fs.writeFileSync(tf, JSON.stringify(w2));
  a = OUT.refineApply(dir, false, build); assert.deepStrictEqual(a.report.material, ['FF-T05']); assert.notStrictEqual(page().tasks['FF-T05'].fp, fp1);
  // a change outside the tasks in scope is refused, and a failing refinement leaves the playbook unchanged
  OUT.refinePrepare(dir, 'Break it', ['FF-T05']);
  const w3 = read(tf); w3.task.steps = []; fs.writeFileSync(tf, JSON.stringify(w3));
  const before = fs.readFileSync(path.join(dir, '_internal', 'playbook', 'playbook.json'), 'utf8');
  assert.throws(() => OUT.refineApply(dir, false, build), /did not validate/);
  assert.strictEqual(fs.readFileSync(path.join(dir, '_internal', 'playbook', 'playbook.json'), 'utf8'), before);
  OUT.refineDiscard(dir);
  // rollback to r001 restores the first content and records it as a new revision (history is never rewritten)
  const rb = OUT.rollback(dir, 'r001', build); assert.strictEqual(rb.build.revision.id, 'r004');
  assert.strictEqual(page().tasks['FF-T05'].fp, fp1);
  assert.deepStrictEqual(OUT.history(dir).map(h => h.id), ['r001', 'r002', 'r003', 'r004']);
  assert.strictEqual(OUT.history(dir)[3].artifacts, OUT.history(dir)[0].artifacts);
  assert.strictEqual(OUT.status(dir).state, 'validated');
  // archive and restore move the whole output
  const ar = OUT.archive(dir, '2026-12-19'); assert.ok(!fs.existsSync(dir)); assert.match(ar.to, /^archive\/2026-12-19\//);
  const back = OUT.restore(path.join(PATHS.ROOT, ...ar.to.split('/'))); assert.ok(fs.existsSync(path.join(dir, 'playbook.html'))); assert.strictEqual(back.to, PATHS.idOf(dir));
});

test('playbook creation: the fingerprint follows what the learner configures, not the wording', () => {
  const t = read(path.join(FIX, '_internal', 'playbook', 'playbook.json')).tasks['FF-T05'], fp = Q.fingerprint(t), c = () => JSON.parse(JSON.stringify(t));
  const e = c(); e.steps[0].instruction = e.steps[0].instruction.replace('Enable offline mode for the technician role only. Dispatchers and supervisors work online.', 'Enable offline mode only for technicians; office staff stay online.'); e.scene.text = 'Other words.';
  assert.strictEqual(Q.fingerprint(e), fp);
  const m = c(); m.steps[0].actions[1] = m.steps[0].actions[1].replace('{val:technician}', '{val:field technician}'); assert.notStrictEqual(Q.fingerprint(m), fp);
  const x = c(); x._material = 'Three days became one week of jobs on the device.'; assert.notStrictEqual(Q.fingerprint(x), fp);
});

test('playbook creation: pack reads the methodology and research by task; uses finds the tasks that name a value', () => {
  const s = PK.sections('## 4. Tasks\n### X-P1 Phase\nintro\n#### X-T01 First · mandatory\nObjective: a.\n#### X-T02 Second · optional\nObjective: b.\n## 5. Other\n', 'X');
  assert.match(s['X-T01'], /^#### X-T01 First[\s\S]*Objective: a\.$/); assert.match(s['X-T02'], /Objective: b\.$/); assert.doesNotMatch(s['X-T02'], /Other/);
  const T = require('../playbooks/skeleton.js').titles;
  assert.deepStrictEqual(T('X-D01 users, user groups and roles, with a register; X-D02 charter: scope, owners (final).', 'X'), { 'X-D01': 'Users, user groups and roles, with a register', 'X-D02': 'Charter' });
  const pb = read(path.join(FIX, '_internal', 'playbook', 'playbook.json'));
  assert.deepStrictEqual(PK.uses(pb, 'technician').map(u => u.task).includes('FF-T05'), true);
});

test('playbook creation: approve records the plan with the user\'s words; pack refuses an unapproved plan', async () => {
  const dir = output(), f = path.join(dir, '_internal', 'playbook', 'request.json');
  const q = read(f); q.request = 'Create a FieldFlow implementation playbook'; fs.writeFileSync(f, JSON.stringify(q));
  const r = await PK.pack(dir); assert.ok(has(r.E, /the plan is not approved/));
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, '..', 'factory.js'), 'approve', dir, '--statement', 'Yes, generate it'], { stdio: 'pipe' });
  const a = read(f).approval; assert.strictEqual(a.approved, true); assert.strictEqual(a.statement, 'Yes, generate it'); assert.deepStrictEqual(a.scope, q.scope);
  const r2 = await PK.pack(dir); assert.ok(has(r2.E, /no scenario/));
  // a plan changed after its approval (another scope decision) is not approved any more: pack refuses until it is approved again
  const PLAN = require('../playbooks/plan.js'), q3 = read(f), k = Object.keys(q3.scope)[0];
  assert.strictEqual(PLAN.staleApproval(q3), null);
  q3.scope[k] = !q3.scope[k]; fs.writeFileSync(f, JSON.stringify(q3));
  assert.match(PLAN.staleApproval(q3), /scope decisions changed/);
  const r3 = await PK.pack(dir); assert.ok(has(r3.E, /the approval is for another plan/));
  assert.match(PLAN.staleApproval({ ...q3, scope: a.scope, methodology: 'x@9.9' }), /methodology .* now x@9\.9/);
  assert.strictEqual(PLAN.staleApproval({ approval: { approved: true, on: '2026-01-01' }, scope: {} }), null, 'an approval that names nothing is not judged');
});

test('playbook refinement: a name the scenario change removed is reported in the tasks outside the scope that still use it', () => {
  const O = require('../playbooks/outputs.js');
  const before = { records: [{ id: 'src', name: 'NGB_CoreBanking_Oracle', tech: 'Oracle Database 19c' }] };
  const after = { records: [{ id: 'src', name: 'NGB_CoreBanking_SQLServer', tech: 'Microsoft SQL Server 2022' }] };
  const work = { tasks: {
    T1: { applicable: true, steps: [{ instruction: 'Open NGB_CoreBanking_SQLServer.' }] },
    T2: { applicable: true, steps: [{ instruction: 'Profile NGB_CoreBanking_Oracle.' }] },
    T3: { applicable: false, steps: [{ instruction: 'NGB_CoreBanking_Oracle' }] },
    T4: { applicable: true, deliverables: ['D4'], steps: [] } }, deliverables: { D4: { text: 'Runs on Oracle Database 19c' } } };
  const w = O.stale(before, after, work, ['T1']);
  assert.strictEqual(w.length, 2);
  assert.match(w[0], /^T2 still names "NGB_CoreBanking_Oracle".*--task T2/); assert.match(w[1], /^T4 still names "Oracle Database 19c"/);
  assert.deepStrictEqual(O.stale(before, before, work, ['T1']), []);
});

test('playbook plan change: restamp copies only the methodology fields of the new skeleton; authored text stays', () => {
  const SK = require('../playbooks/skeleton.js');
  const want = { methodology: { id: 'm', version: '0.4' }, phases: [{ id: 'P1', applicable: true, condition: '', tasks: ['T1'] }],
    tasks: { T1: { id: 'T1', phase: 'P1', kind: 'mandatory', applicable: true, condition: '', inputs: [], deliverables: ['D1'] } }, deliverables: { D1: { task: 'T1', final: false } } };
  const pb = { methodology: { id: 'm', version: '0.3' }, phases: [{ id: 'P1', applicable: true, condition: '', tasks: ['T1'], title: 'Mine' }],
    tasks: { T1: { id: 'T1', phase: 'P1', kind: 'conditional', applicable: true, condition: 'x', inputs: [], deliverables: ['D1'], title: 'Authored', steps: [{ id: 'T1.s1' }] } },
    deliverables: { D1: { task: 'T1', final: false, title: 'Record' } } };
  assert.deepStrictEqual(SK.restamp(pb, want).sort(), ['T1.condition', 'T1.kind', 'methodology']);
  assert.strictEqual(pb.tasks.T1.title, 'Authored'); assert.strictEqual(pb.phases[0].title, 'Mine'); assert.strictEqual(pb.deliverables.D1.title, 'Record');
  assert.deepStrictEqual(SK.restamp(pb, want), [], 'a current playbook is left alone');
  // the cast is derived from the scenario's people (a person excluded with cast: false stays out)
  const p2 = { scenario: { cast: [{ id: 'a', name: 'A', role: 'r' }] } }, sc = { people: [{ id: 'a', name: 'A', role: 'r' }, { id: 'b', name: 'B', role: 's' }, { id: 'c', name: 'C', role: 't', cast: false }] };
  assert.strictEqual(SK.recast(p2, sc), true); assert.deepStrictEqual(p2.scenario.cast.map(x => x.id), ['a', 'b']);
  assert.strictEqual(SK.recast(p2, sc), false, 'a current cast is left alone');
});

test('playbook creation: the learning experience (PLAYBOOK-44 to -51): intro, activity, place, more, blocks, refs, services, inherited choices, what next', () => {
  const dir = output(), I = path.join(dir, '_internal', 'playbook'), P = path.join(I, 'playbook.json');
  fs.writeFileSync(path.join(I, 'scenario.json'), JSON.stringify(scenario()));
  const pb = read(P), t = pb.tasks['FF-T05'], s = t.steps[0];
  t.intro = 'The agent connects the field devices to the service platform.\n\nYou install it on a server you control, register it, and confirm it reports back.';
  t.more = [{ title: 'How the agent connects', text: 'It opens outbound connections only.' }];
  t.choices = [...(t.choices || []), { id: 'agent-os', question: 'Which operating system will the agent run on?', options: [{ id: 'linux', label: 'Linux', text: 'Your servers run Linux.' }, { id: 'windows', label: 'Windows', text: 'Your servers run Windows.' }], example: 'linux' },
    { id: 'relay-os', question: 'Which operating system do the relay machines run?', inherits: 'agent-os', options: [{ id: 'linux', label: 'Linux', text: 'Linux relays.' }, { id: 'windows', label: 'Windows', text: 'Windows relays.' }], example: 'linux' }];
  Object.assign(s, { activity: 'setup', place: ['?agent-os=linux: Agent server > Linux shell', '?agent-os=windows: Agent server > PowerShell'],
    more: [{ title: 'Why the agent needs its own user', text: 'A separate user limits what the agent can reach.' }],
    blocks: [{ type: 'table', title: 'Decisions', columns: ['Decision', 'Example'], rows: [['Server', 'ff-agent-01']] }, { type: 'list', items: ['The server exists.'] }] });
  s.actions = [...s.actions, '?agent-os=linux: Open the shell as {val:svcagent}.', '?relay-os=windows: Open PowerShell on each relay.', 'Enable {svc:Dispatch Service} on the agent, as planned in {ref:FF-T04.s2}.'];
  t.steps[1].when = 'agent-os=linux';
  pb.next = [{ title: 'Mobile scheduling', text: 'Plan crews from the mobile app once {ref:FF-T05} is done.', first: 'Review the crews of {ref:FF-D01|the service scope}.' }];
  fs.writeFileSync(P, JSON.stringify(pb));
  let r = B.check(dir);
  assert.deepStrictEqual(r.E, [], r.E.join('\n'));
  assert.ok(!r.W.some(w => /^FF-T05(\.s1)?: (no introduction|no activity)|FF-T05\.s1: a setup step without "place"|option a "text"/.test(w)), r.W.join('\n'));
  assert.ok(has(r.W, /FF-T01: no introduction/) && has(r.W, /FF-T01\.s1: no activity/), 'the editorial review names what is missing');
  // each rule refuses its violation
  const bad = read(P), bt = bad.tasks['FF-T05'], bs = bt.steps[0];
  bs.activity = 'build'; bs.place = ['Server > Shell', 'Server > PowerShell'];
  bs.more = [{ title: 'Learn more', text: 'x' }]; bs.blocks = [{ type: 'table', columns: ['Only'], rows: [['a', 'b']] }, { type: 'chart' }];
  bs.actions.push('See {ref:FF-T99.s1}.'); bt.choices[1].inherits = 'nothing'; bt.steps[2].when = 'agent-os=mac';
  bad.next = Array.from({ length: 7 }, () => ({ title: 'x', text: 'y', first: 'z' }));
  fs.writeFileSync(P, JSON.stringify(bad)); r = B.check(dir);
  for (const re of [/\.activity: one of assess, design, configure, setup, validate, operate/, /place: several places are one per path/, /the title says what the learner will learn/,
    /a table has two or more plain column names/, /a step block is/, /\{ref:FF-T99\.s1\} names no task, step or deliverable/, /inherits names another declared choice/,
    /"mac" is not an option of the choice agent-os/, /next: a list of at most six/])
    assert.ok(has(r.E, re), re + '\n' + r.E.join('\n'));
  // the learner never reads an internal id or a service written as an option
  const w = read(P); w.tasks['FF-T05'].steps[0].actions.push('Use the crews of FF-T04 and select {opt:Dispatch Service}.');
  fs.writeFileSync(P, JSON.stringify(w)); r = B.check(dir);
  assert.ok(has(r.W, /shows the internal identifier FF-T04/), r.W.join('\n'));
  assert.ok(has(r.W, /\{opt:Dispatch Service\} names a service/), r.W.join('\n'));
  // the scenario declares inherited and conditional choices consistently
  const scope = PLAN.resolveScope(output()), os = { id: 'agent-os', question: 'Which OS?', options: [{ id: 'linux', label: 'Linux' }, { id: 'windows', label: 'Windows' }], example: 'linux', task: 'FF-T05' };
  const ch = cs => SC.check(scenario({ choices: cs }), scope).E;
  assert.deepStrictEqual(ch([os, { ...os, id: 'relay-os', inherits: 'agent-os' }]), []);
  assert.ok(has(ch([os, { ...os, id: 'relay-os', inherits: 'relay-os' }]), /inherits names another choice/));
  assert.ok(has(ch([os, { ...os, id: 'relay-os', when: 'agent-os=mac' }]), /when is "<another choice>=<one of its options>"/));
});

test('playbook stabilization: two paths on one line, a guard left in the text, a choice declared after its first use, an objective too long for the subtitle', () => {
  const S = require('../playbooks/steps.js');
  const line = '?devices=company: ?agent-os=linux: Install the company image.';
  assert.deepStrictEqual(S.pathsOf(line), [{ choice: 'devices', option: 'company' }, { choice: 'agent-os', option: 'linux' }]);
  assert.strictEqual(S.unpath(line), 'Install the company image.');
  assert.deepStrictEqual(S.pathOf(line), { choice: 'devices', option: 'company' });
  const dir = output(), P = path.join(dir, '_internal', 'playbook', 'playbook.json');
  fs.writeFileSync(path.join(dir, '_internal', 'playbook', 'scenario.json'), JSON.stringify(scenario()));
  const pb = read(P), t = pb.tasks['FF-T05'];
  t.choices = [...(t.choices || []), { id: 'agent-os', question: 'Which operating system will the agent run on?', options: [{ id: 'linux', label: 'Linux', text: 'Your servers run Linux.' }, { id: 'windows', label: 'Windows', text: 'Your servers run Windows.' }], example: 'linux' }];
  t.steps[0].actions = [...t.steps[0].actions, line, '?devices=company: ?agent-os=windows: Install the company image with the installer.', '?devices=personal: Ask the technicians to install the app.'];
  fs.writeFileSync(P, JSON.stringify(pb));
  let r = B.check(dir);
  assert.deepStrictEqual(r.E, [], r.E.join('\n'));
  assert.ok(!has(r.W, /declares later|objective: \d+ characters/), r.W.join('\n'));
  const bad = read(P), bt = bad.tasks['FF-T05'];
  bad.tasks['FF-T04'].steps[0].actions = ['?devices=personal: Ask how many technicians use their own phones.', '?devices=company: Ask how many company phones the technicians carry.'];   // used before FF-T05 declares it
  bt.objective = 'Every field device of the first wave is enrolled, registered with the service platform, checked against the device policy, assigned to its technician and reported in the weekly device summary.';
  fs.writeFileSync(P, JSON.stringify(bad)); r = B.check(dir);
  assert.deepStrictEqual(r.E, [], r.E.join('\n'));
  assert.ok(has(r.W, /FF-T04: depends on the choice "devices", which FF-T05 declares later/), r.W.join('\n'));
  assert.ok(has(r.W, /FF-T05\.objective: \d+ characters; it is the subtitle/), r.W.join('\n'));
  // a guard inside the text would show as text: an error
  bt.steps[0].actions.push('Install it. ?agent-os=linux: Use the shell.');
  fs.writeFileSync(P, JSON.stringify(bad)); r = B.check(dir);
  assert.ok(has(r.E, /a guard \("\?agent-os=linux:"\) that is not at the start of the text shows as text/), r.E.join('\n'));
});

test('playbook accuracy: product limitations stated to the learner are listed for the review (PRODUCT-DOCS-22), UI symptoms and gap notes are not', () => {
  const pb = { tasks: {
    'X-T01': { applicable: true, steps: [{ id: 'X-T01.s1', instruction: 'Assign the connection. ?tool=tableau: Not documented: Databricks is not a Tableau lineage target. The catalog source is a preview feature.',
      troubleshoot: [{ problem: 'The agent is not offered in the list.', fix: 'Remove it from the other group.' }] }],
      sources: [{ title: 'Databricks is not supported here' }], _gaps: [{ about: 'x', kind: 'product', tried: ['y'], note: 'Profiling only supports Delta tables.' }] },
    'X-T02': { applicable: false, steps: [{ id: 'X-T02.s1', instruction: 'This is not supported.' }] } } };
  const L = Q.limitsOf(pb);
  assert.deepStrictEqual(L.map(x => x.at), ['X-T01.s1', 'X-T01.s1']);
  assert.ok(/^Not documented: Databricks/.test(L[0].text) && /preview feature/.test(L[1].text));
  assert.ok(L.every(x => !/\?tool=/.test(x.text)) && !L.some(x => /not offered|Delta/.test(x.text)));
  assert.strictEqual(Q.limitsOf(pb, id => id !== 'X-T01').length, 0);
});
