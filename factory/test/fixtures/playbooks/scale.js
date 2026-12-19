'use strict';
// A synthetic scale fixture for the playbook runtime: 8 phases and 38 tasks of a fictional product, with every task kind,
// a phase that is out of scope, long and short titles (a third of them wrap in the sidebar), and filler content. Deterministic. Generated (not checked in) so that its size
// can change without a large file in the repository.
//   make(dir) → the playbook folder (dir/playbook), with its methodology under dir/methodologies
const fs = require('fs'), path = require('path');

const WORDS = ['inventory', 'owners', 'access', 'naming rules', 'environments', 'sources', 'review', 'approvals', 'reports', 'handover'];
const LONG = ['Agree the escalation path for exceptions that cross organizational boundaries and need several approvals',
  'Reconcile the naming conventions of every connected source with the agreed enterprise standard', 'Confirm ownership and stewardship for each shared reference area before go-live'];
function methodology() {
  const P = 'SC', phases = 8, tasks = [], rows = [];
  let lastMandatory = null, n = 0;
  for (let p = 1; p <= phases; p++) {
    const per = p >= 7 ? 4 : 5;
    const ph = { id: P + '-P' + p, cond: p === 6 ? 'GAMMA' : null, tasks: [] };
    for (let k = 1; k <= per; k++) {
      n++; const id = P + '-T' + String(n).padStart(2, '0'), d = P + '-D' + String(n).padStart(2, '0');
      const kind = ph.cond ? 'mandatory' : n % 5 === 0 ? 'optional' : n % 4 === 0 ? 'conditional' : 'mandatory';
      const title = n % 3 === 1 ? LONG[n % LONG.length] : (['Prepare', 'Define', 'Configure', 'Validate', 'Document'][k - 1] + ' the ' + WORDS[n % WORDS.length]);
      const t = { id, d, kind, title, cond: kind === 'conditional' ? (n % 8 === 0 ? 'BETA' : 'ALPHA') : null, input: lastMandatory };
      ph.tasks.push(t); tasks.push(t);
      if (kind === 'mandatory' && !ph.cond) lastMandatory = d;
    }
    rows.push(ph);
  }
  const exit = ph => ph.tasks.map(t => t.d + (t.kind === 'mandatory' ? '' : ' (if produced)')).join('; ');
  let md = '---\nid: scale-rollout\ntitle: Scale rollout\necosystem: scaleco\nproducts: [scaleco-suite]\nprefix: SC\nversion: 1.0\nstatus: draft\napproved_by:\napproved_on:\n---\n\n' +
    '# Scale rollout implementation methodology\n\nA synthetic scale fixture for engine tests. It describes no real product.\n\n## 1. Scope\nOutcome: the suite is live.\n\nProducts and services: Scaleco Suite.\n\n' +
    'Scope conditions:\n- `ALPHA` the first optional area is in scope\n- `BETA` the second optional area is in scope\n- `GAMMA` the extension phase is in scope\n\nOut of scope: nothing.\n\n## 2. Principles\n- Keep it simple.\n\n## 3. Phases\n| Id | Phase | Purpose | Exit criteria |\n|---|---|---|---|\n' +
    rows.map((ph, i) => '| ' + ph.id + ' | ' + ['Mobilize', 'Discover', 'Design', 'Build', 'Integrate', 'Extend', 'Validate', 'Operate'][i] + ' | phase ' + (i + 1) + ' purpose | ' + exit(ph) + ' |').join('\n') + '\n\n## 4. Tasks\n';
  for (const ph of rows) {
    md += '\n### ' + ph.id + ' ' + '\n' + (ph.cond ? 'Condition: `' + ph.cond + '`\n' : '');
    for (const t of ph.tasks) md += '\n#### ' + t.id + ' ' + t.title + ' · ' + t.kind + '\nObjective: ' + t.title.toLowerCase() + '.\n' + (t.cond ? 'Condition: `' + t.cond + '`\n' : '') +
      'Inputs: ' + (t.input || 'the project charter') + '.\nActivities:\n- First activity. [PRACTICE]\n- Second activity. [PRACTICE]\n- Third activity. [PRACTICE]\nDeliverables: ' + t.d + ' ' + WORDS[+t.id.slice(-2) % WORDS.length] + ' record.\nDone when: the record is reviewed. [PRACTICE]\n';
  }
  md += '\n## 5. Adaptation\nNone.\n\n## 6. Open questions for SME review\n\n## 7. Change log\n- 1.0 synthetic scale fixture\n';
  // phase headings need their names (the table gives them; the heading repeats the id)
  return md.replace(/### (SC-P\d) \n/g, (m, id) => '### ' + id + ' ' + ['Mobilize', 'Discover', 'Design', 'Build', 'Integrate', 'Extend', 'Validate', 'Operate'][+id.slice(4) - 1] + '\n');
}

function make(dir) {
  const mdir = path.join(dir, 'methodologies', 'scaleco'), pdir = path.join(dir, 'playbook'), I = path.join(pdir, '_internal', 'playbook');
  fs.mkdirSync(mdir, { recursive: true }); fs.mkdirSync(I, { recursive: true });
  fs.writeFileSync(path.join(mdir, 'scale-rollout.md'), methodology());
  fs.writeFileSync(path.join(mdir, 'scale-rollout.research.md'), '# Scale rollout: research\n\nSynthetic.\n');
  fs.writeFileSync(path.join(I, 'request.json'), JSON.stringify({ schema_name: 'playbook-request', schema_version: '1', id: 'scale-rollout',
    methodology: 'scale-rollout@1.0', methodology_root: path.join(dir, 'methodologies'), scope: { ALPHA: true, BETA: false, GAMMA: false } }, null, 2));
  const PLAN = require('../../../playbooks/plan.js'), SK = require('../../../playbooks/skeleton.js');
  const sc = PLAN.resolveScope(pdir); if (sc.E.length) throw new Error('scale fixture plan: ' + sc.E.join('; '));
  const pb = SK.build(sc);
  Object.assign(pb, { title: 'Scale rollout', subtitle: 'A synthetic playbook with 38 tasks in 8 phases, for navigation and performance tests, on a draft methodology.' });
  pb.scenario = { organization: { name: 'Example Org', kind: 'Fictional organization', summary: 'A fictional organization for tests.' }, problem: 'Many tasks.', goal: 'All of them navigable.',
    example_label: 'Example Org example', cast: [{ id: 'a', name: 'Alex Doe', role: 'Project lead' }] };
  for (const p of pb.phases) p.purpose = 'Everything ' + p.title.toLowerCase() + ' needs.';
  // deterministic, varied step titles (vendor-free)
  const STEPS = ['Agree the scope', 'Name the owners', 'Prepare the environment', 'Configure the settings', 'Import the sample data', 'Review the results',
    'Fix what the review found', 'Confirm with the owners', 'Record the decisions', 'Schedule the handover', 'Train the first users', 'Check the access rights', 'Publish the changes'];
  let i = 0;
  for (const t of Object.values(pb.tasks)) {
    if (t.kind !== 'mandatory') t.when = 'Needed when the area it covers is in scope; skip it otherwise.';
    if (!t.applicable) continue;
    const n = 2 + (i++ % 5), long = i % 7 === 0;
    t.where = 'In the product'; t.minutes = 30 + (i % 4) * 30; t.people = ['a']; t.sources = [{ title: 'Scale rollout guide (synthetic)', ref: 'chapter ' + i }]; t.scene = { person: 'a', text: 'Let us get this one right.' };
    t.steps = Array.from({ length: n }, (_, k) => ({ id: t.id + '.s' + (k + 1), title: STEPS[(i * 3 + k) % STEPS.length] + (long && k === 0 ? ', with every source owner who must agree before the change is made' : ''),
      kind: ['guidance', 'product', 'technical'][k % 3], optional: k === n - 1 && n > 3, instruction: (long ? 'A long instruction paragraph. '.repeat(30) : 'Do the step.'),
      actions: k % 2 ? ['First action.', 'Second action.'] : undefined, verify: 'It is done.' }));
    pb.deliverables[t.deliverables[0]].blocks = [{ type: 'list', title: 'Record', items: t.steps.map(s => ({ text: 'Result of ' + s.title.toLowerCase(), step: s.id })) },
      { type: 'table', title: 'Details', columns: ['Item', 'Value'], rows: t.steps.map(s => ({ cells: [s.id, 'value'], step: s.id })) }];
  }
  fs.writeFileSync(path.join(I, 'playbook.json'), JSON.stringify(pb, null, 2) + '\n');
  return pdir;
}

module.exports = { make, methodology };
if (require.main === module) console.log(make(path.resolve(process.argv[2] || 'scale-playbook')));
