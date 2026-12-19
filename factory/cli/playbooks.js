'use strict';
/**
 * Factory CLI: Implementation Playbooks (docs/contracts/playbook.md; factory/standards/playbooks/PLAYBOOK.md, CREATION.md).
 * A playbook folder holds the plan (_internal/playbook/request.json), the shared scenario (scenario.json) and the content
 * (playbook.json). <dir> is the folder or its logical id (playbook-output:<context>/<playbook>).
 *
 *   playbook new <context>/<name> --methodology <id> [--type general|industry|customer] [--product <ecosystem>]
 *                              a new playbook output with a plan to complete (every scope condition still undecided)
 *   playbook plan <dir>        the plan as the proposal needs it: the resolved scope, phases, required and optional work,
 *                              practice candidates and the knowledge each phase rests on (for the user's approval)
 *   playbook prepare <methodology> [--task <id>]…   fetch and cache every task's product knowledge (run it during discovery)
 *   playbook pack <dir>        approved plan and scenario: playbook.json, one part per phase, knowledge and author briefs
 *   playbook check <dir> [--part <phase>]   the whole playbook, or one author's part; exit code 1 on an error
 *   playbook merge <dir> [--replace]        put the parts into playbook.json (never deletes a part)
 *   playbook build <dir> [--package single|folder] [--check]   check, then write playbook.html (nothing is written when it fails)
 *   playbook uses <dir> "<words>"           the tasks whose content names these words (what a scenario change touches)
 *   playbook outputs ["<words>"] [--json]   every playbook output
 *   playbook output show|history <dir> · output rollback <dir> --to rNNN · output archive <dir> · output restore <archived dir>
 *   playbook output refine <dir> --request "…" [--task <id>]… [--scenario] · refine <dir> --apply [--check] · refine <dir> --discard
 *   check and build print the practice coverage and the knowledge gaps for the author (never shown to the learner, PLAYBOOK-5)
 */
const { fs, path, PATHS, die, pos, opt } = require('./common.js');
const PLAN = require('../playbooks/plan.js'), SK = require('../playbooks/skeleton.js'), B = require('../playbooks/build.js'), PR = require('../playbooks/practice.js');

const report = (E, W) => { for (const e of E) console.log('  ERROR ' + e); for (const w of W) console.log('  warn  ' + w); };
const dirOf = a => !a ? null : PATHS.isId(a) ? PATHS.resolveStored(a) : path.resolve(a);
// --task A --task B, or --task A B C: every value up to the next option (a value left out silently would narrow a refinement)
const many = k => process.argv.flatMap((x, i) => { if (x !== '--' + k) return []; const v = []; for (let j = i + 1; j < process.argv.length && !process.argv[j].startsWith('--'); j++) v.push(process.argv[j]); return v; });
const plain = e => { if (e && e.plain) die(e.message); throw e; };

function created(dir) {
  const [ctx, name] = String(pos[1] || '').split('/');
  if (!ctx || !name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(ctx) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) die('usage: playbook new <context>/<name> --methodology <id> (kebab-case context and name)');
  const MD = require('../knowledge/methodology.js'), m = typeof opt.methodology === 'string' ? MD.load(opt.methodology) : null;
  if (!m) die('--methodology <id>: an installed methodology (factory.js methodology list)');
  const product = typeof opt.product === 'string' ? opt.product : m.meta.ecosystem, home = PATHS.playbookHome(ctx, product), out = path.join(home, name);
  if (fs.existsSync(out) || fs.existsSync(PATHS.playbooks(ctx, name))) die(PATHS.store(fs.existsSync(out) ? out : PATHS.playbooks(ctx, name)) + ' exists; choose another name');
  const type = opt.type || 'general', scope = Object.fromEntries(PLAN.conditionsOf(m).map(c => [c, null]));
  const P = m.meta.prefix.toLowerCase(), id = (name.startsWith(P + '-') ? '' : P + '-') + name.replace(/-playbook$/, '') + '-' + Date.now().toString(36).slice(-4);
  const q = { schema_name: 'playbook-request', schema_version: '1', id, methodology: m.meta.id + '@' + m.meta.version, request: '', context: { type, ...(type !== 'general' ? { slug: ctx } : {}) },
    scope, external_sources: {}, package: 'single', approval: null };
  fs.mkdirSync(path.join(out, '_internal', 'playbook'), { recursive: true });
  fs.writeFileSync(path.join(out, '_internal', 'playbook', 'request.json'), JSON.stringify(q, null, 2) + '\n');
  console.log('Created ' + PATHS.store(out) + '\n  plan: ' + PATHS.relPath(path.join(out, '_internal', 'playbook', 'request.json')) + '\n  decide every scope condition (true or false), write the user\'s request, then: factory.js playbook plan ' + PATHS.store(out));
}

function plan(dir) {
  const sc = PLAN.resolveScope(dir);
  report(sc.E, sc.W);
  if (sc.E.length) { console.log('FAILED the plan is not valid yet'); process.exitCode = 1; return; }
  const m = sc.m, q = sc.request, n = k => Object.values(sc.tasks).filter(x => x === k).length;
  const guides = require('../playbooks/pack.js').practiceGuides(sc);
  console.log('Plan  ' + m.meta.title + ' · methodology ' + m.meta.id + ' ' + m.meta.version + ' (' + m.meta.status + ') · context ' + ((q.context || {}).type || 'general'));
  console.log('      ' + n('required') + ' required tasks · ' + n('optional') + ' optional · ' + n('not-applicable') + ' not applicable · approval: ' + (q.approval && q.approval.approved ? (PLAN.staleApproval(q) ? 'outdated (' + PLAN.staleApproval(q) + '): approve again' : 'recorded ' + q.approval.on) : 'pending'));
  for (const pid of m.order) {
    const ph = m.phases[pid], ts = ph.tasks.map(t => ({ id: t, st: sc.tasks[t], m: m.tasks[t] }));
    console.log('\n' + pid + ' ' + ph.name + (sc.phases[pid] ? '' : ' (not applicable)') + ': ' + ts.filter(t => t.st === 'required').length + ' required, ' + ts.filter(t => t.st === 'optional').length + ' optional');
    for (const t of ts) console.log('  ' + t.id + ' ' + t.m.title + ' · ' + (t.st === 'not-applicable' ? 'not applicable' : t.st) + (t.m.touchpoints.length ? ' · touchpoints: ' + t.m.touchpoints.join('; ') : ''));
  }
  if (guides) console.log('\nPractice guides in the plan (' + guides.length + '): ' + guides.map(g => g.title).join('; '));
  const open = (m.questions || []).length; if (open) console.log('\nOpen SME questions in the methodology: ' + open + ' (their topics become recommendations, never product facts)');
}

async function prepare() {
  const MD = require('../knowledge/methodology.js'), KN = require('../playbooks/knowledge.js'), m = MD.load(pos[1] || '');
  if (!m) die('usage: playbook prepare <methodology id> [--task <id>]…');
  const tasks = many('task'), t0 = Date.now();
  const r = await KN.prepare(m, { tasks: tasks.length ? tasks : undefined, onProgress: (k, n) => { if (k % 20 === 0 || k === n) console.log('  ' + k + ' of ' + n + ' questions fetched'); } });
  report([], r.E || []);
  const s = r.stats || {};
  console.log('Knowledge  ' + Object.keys(r.tasks || {}).length + ' tasks · ' + s.queries + ' questions (' + s.cached + ' cached, ' + s.fetched + ' fetched, ' + (s.failed || 0) + ' failed) · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s · ' + (s.bases || []).join(', '));
  require('../platform/metrics.js').count('playbook.knowledge.fetched', s.fetched || 0); require('../platform/metrics.js').count('playbook.knowledge.cached', s.cached || 0);
}

async function pack(dir) {
  const r = await require('../playbooks/pack.js').pack(dir, { onProgress: (k, n) => { if (k % 20 === 0 || k === n) console.log('  knowledge: ' + k + ' of ' + n + ' new questions'); } });
  report(r.E, r.W);
  if (r.E.length) { console.log('FAILED nothing packed'); process.exitCode = 1; return; }
  const s = r.knowledge || {};
  console.log('Packed ' + r.phases.length + ' phases (' + (r.parts.length ? 'parts written: ' + r.parts.join(', ') : 'existing parts kept') + ') · knowledge: ' + s.queries + ' questions, ' + s.cached + ' cached, ' + s.fetched + ' fetched · briefs: ' + r.files.length);
  for (const f of r.files) console.log('  ' + f);
}

function output() {
  const OUT = require('../playbooks/outputs.js'), act = pos[1], dir = dirOf(pos[2]);
  const need = () => { if (!dir || !fs.existsSync(path.join(dir, '_internal', 'playbook', 'request.json'))) die('give a playbook output (folder or playbook-output:<context>/<playbook>): factory.js playbook outputs'); OUT.restoreSwap(dir); return dir; };
  const rebuild = (d, o) => B.build(d, o);
  try {
    if (act === 'show') { const d = need(); console.log(opt.json ? JSON.stringify({ ...OUT.status(d), history: OUT.history(d) }, null, 1) : OUT.show(d)); }
    else if (act === 'history') { const h = OUT.history(need()); console.log(h.length ? h.map(x => x.id + ' · ' + (x.at || '') + ' · ' + x.artifacts + (x.reason ? ' · ' + x.reason : '')).join('\n') : 'No revision recorded yet.'); }
    else if (act === 'rollback') { const d = need(); if (!opt.to) die('--to rNNN'); const r = OUT.rollback(d, opt.to, rebuild); console.log('Restored ' + opt.to + ' (' + r.files.length + ' files) and rebuilt: revision ' + ((r.build.revision || {}).id || '?') + '.'); }
    else if (act === 'archive') { const r = OUT.archive(need()); console.log('Archived ' + r.from + ' → ' + r.to + ' (the whole output; nothing deleted). Restore: factory.js playbook output restore ' + r.to); }
    else if (act === 'restore') { if (!dir || !fs.existsSync(dir)) die('give the archived playbook folder (archive/<date>/…)'); const r = OUT.restore(dir); console.log('Restored ' + r.from + ' → ' + r.to + '.'); }
    else if (act === 'refine') {
      const d = need();
      if (opt.discard) { OUT.refineDiscard(d); console.log('Discarded the pending refinement.'); }
      else if (opt.apply) {
        const r = OUT.refineApply(d, !!opt.check, rebuild), c = r.report;
        if (r.warnings) report([], r.warnings);
        console.log((r.check ? 'Refinement check passed; nothing promoted.' : 'Refinement applied: revision ' + ((r.build.revision || {}).id || '?') + '.') +
          '\n  material changes (learners who completed these tasks are asked to review them): ' + (c.material.join(', ') || 'none') + '\n  editorial changes: ' + (c.editorial.join(', ') || 'none'));
      } else { const r = OUT.refinePrepare(d, opt.request, many('task'), { scenario: !!opt.scenario }); console.log('Prepared ' + PATHS.relPath(path.join(d, '_internal', 'refine')) + ' (tasks in scope: ' + (r.tasks.join(', ') || 'none') + '). Edit the files in ' + PATHS.relPath(r.work) + ', then --apply --check, then --apply.'); }
    } else die('usage: playbook output show|history|rollback|archive|restore|refine <dir> …');
  } catch (e) { plain(e); }
}

async function playbook() {
  const sub = pos[0];
  if (sub === 'new') return created();
  if (sub === 'prepare') return prepare();
  if (sub === 'outputs') { const l = require('../playbooks/outputs.js').list(pos.slice(1).join(' ')); if (opt.json) return console.log(JSON.stringify(l, null, 1)); if (!l.length) return console.log('No playbook output found.');
    for (const s of l) console.log('- `' + s.path + '` · ' + s.state + (s.revision ? ' · ' + s.revision : '') + '\n  ' + s.title + ' · ' + (s.context_type || 'general') + ' · ' + s.methodology + (s.page_kb != null ? ' · ' + s.page_kb + ' KB' : '')); return; }
  if (sub === 'output') return output();
  const dir = dirOf(pos[1]);
  if (!['skeleton', 'plan', 'pack', 'check', 'merge', 'build', 'uses'].includes(sub) || !dir) die('usage: factory.js playbook new|plan|prepare|pack|check|merge|build|uses|outputs|output … (factory/cli/playbooks.js)');
  if (sub === 'plan') return plan(dir);
  if (sub === 'pack') return pack(dir);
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
  if (sub === 'merge') {
    const sc = PLAN.resolveScope(dir); if (sc.E.length) { report(sc.E, sc.W); die('the plan is not valid'); }
    const r = require('../playbooks/parts.js').merge(dir, sc, { replace: !!opt.replace });
    report(r.E, []); if (r.E.length) { console.log('FAILED nothing merged'); process.exitCode = 1; return; }
    console.log('Merged ' + r.merged.length + ' parts (' + r.tasks.length + ' tasks) into playbook.json; the parts are kept.');
    if (r.restamped.length) console.log('Methodology fields updated from the plan (' + r.restamped.length + '): ' + r.restamped.slice(0, 12).join(', ') + (r.restamped.length > 12 ? ', …' : ''));
    return;
  }
  if (sub === 'uses') {
    const pb = JSON.parse(fs.readFileSync(path.join(dir, '_internal', 'playbook', 'playbook.json'), 'utf8')), u = require('../playbooks/pack.js').uses(pb, pos.slice(2).join(' '));
    return console.log(u.length ? u.map(x => x.task + ' ' + x.title + ' (' + x.mentions + ')').join('\n') : 'No task names "' + pos.slice(2).join(' ') + '".');
  }
  if (sub === 'check' && opt.part) {
    const r = B.checkPart(dir, opt.part); report(r.E, r.W);
    if (r.E.length) { console.log('FAILED part ' + opt.part + ': ' + r.E.length + ' errors, ' + r.W.length + ' warnings'); process.exitCode = 1; return; }
    return console.log('OK     part ' + opt.part + ' · ' + r.W.length + ' warnings');
  }
  const r = sub === 'check' ? B.check(dir) : B.build(dir, { package: opt.package, check: !!opt.check });
  report(r.E, r.W);
  if (r.E.length) { console.log('FAILED ' + r.E.length + ' errors, ' + r.W.length + ' warnings'); process.exitCode = 1; return; }
  const s = r.stats;
  console.log('OK     ' + s.phases + ' phases · ' + s.tasks + ' tasks (' + s.applicable + ' in scope) · ' + s.steps + ' steps · ' + s.deliverables + ' deliverables · ' + r.W.length + ' warnings');
  if (r.gaps && r.gaps.length) { console.log('Knowledge gaps recorded by the authors (' + r.gaps.length + '):'); for (const g of r.gaps) console.log('  ' + g.task + ' [' + g.kind + (g.critical ? ', critical' : '') + '] ' + g.about); }
  if (r.limits && r.limits.length) { console.log('Product limitations stated to the learner (' + r.limits.length + '): the review confirms each with a positive source, or rewrites it as a test (PRODUCT-DOCS-22):'); for (const x of r.limits) console.log('  ' + x.at + ': ' + x.text); }
  if (r.coverage) console.log(PR.coverageText(r.coverage));
  if (sub === 'build' && !r.checked) console.log('Built  ' + r.files.join(' + ') + ' (' + (r.bytes / 1024).toFixed(0) + ' KB; page ' + (r.page / 1024).toFixed(0) + ' KB' + (r.package ? ', practice ' + r.package + (r.package === 'single' ? ' file' : ' package') : '') + ', ' + r.ms + ' ms)' + (r.revision ? ' · revision ' + r.revision.id + (r.revision.recorded ? ' recorded' : ' (unchanged)') : ''));
  if (r.checked) console.log('Check passed (page ' + (r.page / 1024).toFixed(0) + ' KB); nothing written.');
}

module.exports = { commands: { playbook } };
