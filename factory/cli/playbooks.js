'use strict';
/**
 * Factory CLI: Implementation Playbooks (docs/contracts/playbook.md; factory/standards/playbooks/PLAYBOOK.md).
 * The playbook folder holds the plan (_internal/playbook/request.json) and the authored content (playbook.json).
 *
 *   playbook skeleton <dir>    write playbook.json from the plan and its methodology (never overwrites)
 *   playbook check <dir>       the plan's resolved scope (PLAYBOOK-10) and the content; exit code 1 on an error
 *   playbook build <dir> [--package single|folder]   check, then write playbook.html (nothing is written when the check fails);
 *                              with practice, single embeds the practice guide, folder writes practice/practice.html beside it
 *   check and build print the practice coverage for the author (never shown to the learner, PLAYBOOK-5)
 */
const { fs, path, die, pos, opt } = require('./common.js');
const PLAN = require('../playbooks/plan.js'), SK = require('../playbooks/skeleton.js'), B = require('../playbooks/build.js'), PR = require('../playbooks/practice.js');

const report = (E, W) => { for (const e of E) console.log('  ERROR ' + e); for (const w of W) console.log('  warn  ' + w); };
function playbook() {
  const sub = pos[0], dir = pos[1] && path.resolve(pos[1]);
  if (!['skeleton', 'check', 'build'].includes(sub) || !dir) die('usage: factory.js playbook skeleton|check|build <dir> [--package single|folder]');
  if (sub === 'skeleton') {
    const sc = PLAN.resolveScope(dir);
    if (sc.E.length) { report(sc.E, sc.W); die('the plan is not valid; no skeleton written'); }
    const f = path.join(dir, '_internal', 'playbook', 'playbook.json');
    if (fs.existsSync(f)) die(f + ' exists; nothing is overwritten');
    fs.writeFileSync(f, JSON.stringify(SK.build(sc), null, 2) + '\n');
    const n = Object.values(sc.tasks), c = k => n.filter(x => x === k).length;
    report([], sc.W);
    return console.log('Skeleton written: ' + f + '\n  ' + c('required') + ' required, ' + c('optional') + ' optional, ' + c('not-applicable') + ' not applicable in this scope');
  }
  const r = sub === 'check' ? B.check(dir) : B.build(dir, { package: opt.package });
  report(r.E, r.W);
  if (r.E.length) { console.log('FAILED ' + r.E.length + ' errors, ' + r.W.length + ' warnings'); process.exitCode = 1; return; }
  const s = r.stats;
  console.log('OK     ' + s.phases + ' phases · ' + s.tasks + ' tasks (' + s.applicable + ' in scope) · ' + s.steps + ' steps · ' + s.deliverables + ' deliverables · ' + r.W.length + ' warnings');
  if (r.coverage) console.log(PR.coverageText(r.coverage));
  if (sub === 'build') console.log('Built  ' + r.files.join(' + ') + ' (' + (r.bytes / 1024).toFixed(0) + ' KB' + (r.package ? ', practice ' + r.package + (r.package === 'single' ? ' file' : ' package') : '') + ', ' + r.ms + ' ms)');
}

module.exports = { commands: { playbook } };
