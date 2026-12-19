'use strict';
/**
 * Implementation Playbook outputs: lifecycle and refinement (docs/contracts/playbook.md section 8; CREATION.md "Refinement").
 * A playbook output (experiences/<context>/<product>/playbooks/<playbook>/) owns its editable artifacts, in _internal/playbook/:
 * request.json (the approved plan), scenario.json (the shared scenario) and playbook.json (the content). Each successful build of a
 * workspace output records them as a revision in _internal/history/rNNN/ (library/revisions.js, shared with guides and demos).
 *
 *   list(words)                    every playbook output, with its status (searchable)
 *   status(dir) · show(dir)        one output: context, methodology, revision, state, sizes, practice, pending refinement
 *   artifacts(dir) · record(dir, info) · history(dir)
 *   rollback(dir, to, build)       restore a revision's artifacts and rebuild with full validation; a failed build changes nothing
 *   archive(dir) · restore(dir)    the whole output → archive/<date>/… and back
 *   refinePrepare(dir, request, tasks, { scenario })   work copies: work/playbook.json, work/scenario.json, work/tasks/<task>.json
 *                                  (one file per task in scope, so several authors can re-author tasks at once) and brief.md
 *   refineApply(dir, check, build) merge the task files into the work copy, refuse changes outside the tasks in scope, swap in,
 *                                  build (check: then restore), record; returns the change report
 *   changes(before, after)         per task: material (what a learner configured changed: progress is flagged for review) or editorial
 *   refineDiscard(dir)
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), REV = require('../library/revisions.js'), Q = require('./quality.js');

const I = dir => path.join(dir, '_internal');
const P_ = dir => path.join(I(dir), 'playbook');
const FILES = ['playbook/request.json', 'playbook/scenario.json', 'playbook/playbook.json'];
const readJ = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const isOutput = dir => !!PATHS.playbookOf(dir);

const artifacts = dir => FILES.filter(f => fs.existsSync(path.join(I(dir), f)));
const histDir = dir => path.join(I(dir), 'history');
const history = dir => REV.history(histDir(dir));
const record = (dir, info) => REV.record(I(dir), histDir(dir), artifacts(dir), info);

function status(dir) {
  const q = readJ(path.join(P_(dir), 'request.json')) || {}, pb = readJ(path.join(P_(dir), 'playbook.json')) || {}, b = readJ(path.join(P_(dir), 'build.json'));
  const h = history(dir), built = fs.existsSync(path.join(dir, 'playbook.html')), hash = artifacts(dir).length ? REV.hash(I(dir), artifacts(dir)) : null;
  const state = !built ? 'not built' : !h.length ? 'built (no revision recorded)' : h[h.length - 1].artifacts === hash ? 'validated' : 'changed since the last build';
  const at = PATHS.playbookOf(dir) || {};
  return { path: PATHS.store(dir), context: at.owner || null, id: path.basename(dir), title: pb.title || q.id || path.basename(dir), methodology: q.methodology || null,
    context_type: (q.context || {}).type || null, approved: !!(q.approval && q.approval.approved), approved_on: q.approval ? q.approval.on : null,
    state, revision: h.length ? h[h.length - 1].id : null, revisions: h.length, built_at: b ? b.built_at : null, page_kb: b && b.page ? Math.round(b.page / 1024) : null,
    total_kb: b ? Math.round(b.bytes / 1024) : null, package: b ? b.package : null, stats: b ? b.stats : null, gaps: b && b.gaps ? b.gaps.length : 0,
    pending_refinement: fs.existsSync(path.join(R_(dir), 'base.json')) };
}
function list(words) {
  const out = [];
  for (const o of PATHS.playbookOwners()) for (const d of fs.readdirSync(o.dir)) { const dir = path.join(o.dir, d); if (fs.existsSync(path.join(P_(dir), 'request.json'))) out.push(status(dir)); }
  const w = String(words || '').toLowerCase().split(/\s+/).filter(Boolean);
  return w.length ? out.filter(s => w.every(x => [s.title, s.path, s.methodology].join(' ').toLowerCase().includes(x))) : out;
}
function show(dir) {
  const s = status(dir), o = ['# ' + s.title, '', '- Output: `' + s.path + '` · ' + s.state + (s.revision ? ' · ' + s.revision : ''), '- Methodology: ' + s.methodology + ' · context: ' + (s.context_type || 'general'),
    '- Plan approval: ' + (s.approved ? 'approved on ' + s.approved_on : 'pending'), '- Built: ' + (s.built_at || 'never') + (s.page_kb != null ? ' · page ' + s.page_kb + ' KB, with practice ' + s.total_kb + ' KB (' + (s.package || 'no practice') + ')' : '')];
  if (s.stats) o.push('- Content: ' + s.stats.phases + ' phases · ' + s.stats.applicable + ' tasks in scope · ' + s.stats.steps + ' steps · ' + s.stats.deliverables + ' deliverables');
  if (s.gaps) o.push('- Knowledge gaps recorded by the authors: ' + s.gaps + ' (build.json)');
  if (s.pending_refinement) o.push('- A refinement is pending (playbook output refine ' + s.path + ' --apply | --discard)');
  o.push('', 'Revisions: ' + (s.revisions ? history(dir).map(h => h.id + ' ' + (h.at || '').slice(0, 16) + (h.reason ? ' ' + h.reason : '')).join('; ') : 'none yet (the next successful build records one)'));
  return o.join('\n');
}

function rollback(dir, to, build) {
  if (!REV.hasRevision(histDir(dir), to)) throw new Error('no revision ' + to + ' (playbook output history ' + PATHS.store(dir) + ')');
  return REV.transact(I(dir), () => artifacts(dir), () => {
    const files = REV.restoreRevision(I(dir), histDir(dir), artifacts(dir), to);
    const r = build(dir, { reason: 'rollback to ' + to });
    if (r.E.length) throw Object.assign(new Error('the rollback did not validate (the methodology or the practice guide may have changed since ' + to + '): the playbook is unchanged.\n- ' + r.E.slice(0, 12).join('\n- ')), { plain: true });
    return { files, build: r };
  });
}

const archive = (dir, day) => { if (!isOutput(dir)) throw new Error(PATHS.store(dir) + ' is not a playbook output'); return REV.archiveItem(dir, { pending: R_(dir), discard: 'playbook output refine ' + PATHS.store(dir) + ' --discard', day }); };
// back to the place the archive mirrors (archive/<date>/<its workspace path>), under its own name; nothing is overwritten
function restore(dir) {
  const meta = readJ(path.join(I(dir), 'archived.json')), r = path.relative(PATHS.ROOT, path.resolve(dir)).split(path.sep);
  if (!meta || r[0] !== 'archive' || r.length < 4) throw new Error(PATHS.relPath(dir) + ' is not an archived playbook output (archive/<date>/…/playbooks/<playbook>)');
  const t = path.join(PATHS.ROOT, ...r.slice(2, -1), String(meta.from).split('/').pop());
  if (fs.existsSync(t)) throw new Error(meta.from + ' exists again: nothing was restored (nothing is overwritten); archive or rename it first');
  fs.rmSync(path.join(I(dir), 'archived.json'));
  fs.mkdirSync(path.dirname(t), { recursive: true }); fs.renameSync(dir, t);
  return { from: PATHS.relPath(dir), to: PATHS.store(t) };
}

// ---- refinement ----
const R_ = dir => path.join(I(dir), 'refine'), W_ = dir => path.join(R_(dir), 'work');
function changes(before, after) {
  const out = { material: [], editorial: [], added: [], removed: [] };
  for (const [id, t] of Object.entries(after.tasks || {})) {
    const b = (before.tasks || {})[id];
    if (!b) { out.added.push(id); continue; }
    if (JSON.stringify(b) === JSON.stringify(t)) {
      const dl = ids => JSON.stringify((ids || []).map(d => (before.deliverables || {})[d])), da = JSON.stringify((t.deliverables || []).map(d => (after.deliverables || {})[d]));
      if (dl(b.deliverables) !== da) out.editorial.push(id);
      continue;
    }
    if (!t.applicable && !b.applicable) { out.editorial.push(id); continue; }
    if (b.applicable !== t.applicable) { out.material.push(id); continue; }
    (Q.fingerprint(b) !== Q.fingerprint(t) ? out.material : out.editorial).push(id);
  }
  for (const id of Object.keys(before.tasks || {})) if (!(after.tasks || {})[id]) out.removed.push(id);
  return out;
}
// names a scenario change removed (short string values no longer anywhere in the scenario) that a task outside the scope still uses:
// a rename in the scenario reaches every task that names it, not only the tasks the request named
function stale(before, after, work, scope) {
  const leaves = (x, out = new Set()) => { if (typeof x === 'string') { const v = x.trim(); if (v.length >= 4 && v.length <= 60 && /\p{L}/u.test(v)) out.add(v); } else if (x && typeof x === 'object') for (const v of Object.values(x)) leaves(v, out); return out; };
  const now = JSON.stringify(after), gone = [...leaves(before)].filter(v => !now.includes(JSON.stringify(v).slice(1, -1)));
  const out = [];
  for (const [id, t] of Object.entries(work.tasks || {})) {
    if (scope.includes(id) || !t.applicable) continue;
    const text = JSON.stringify([t, (t.deliverables || []).map(d => (work.deliverables || {})[d])]), hit = gone.filter(v => text.includes(JSON.stringify(v).slice(1, -1)));
    if (hit.length) out.push(id + ' still names ' + hit.slice(0, 4).map(v => '"' + v + '"').join(', ') + (hit.length > 4 ? ' and ' + (hit.length - 4) + ' more' : '') + ', which the scenario no longer has: add it to the refinement (--task ' + id + ')');
  }
  return out;
}
function refinePrepare(dir, request, tasks, opts = {}) {
  if (!request) throw new Error('--request "<what to change, in the user\'s words>" is required');
  if (fs.existsSync(R_(dir))) throw new Error('a refinement is already pending (' + PATHS.store(R_(dir)) + '): apply it or discard it');
  if (!fs.existsSync(path.join(dir, 'playbook.html'))) throw new Error('build the playbook first');
  const pb = readJ(path.join(P_(dir), 'playbook.json')), W = W_(dir);
  for (const t of tasks) if (!pb.tasks[t]) throw new Error('--task ' + t + ': not a task of this playbook');
  if (!tasks.length && !opts.scenario) throw new Error('name the tasks to change (--task <id>, as many as needed; playbook uses <dir> "<words>" finds them) or --scenario');
  fs.mkdirSync(path.join(W, 'playbook', 'tasks'), { recursive: true });
  for (const f of ['playbook/playbook.json', 'playbook/scenario.json']) if (fs.existsSync(path.join(I(dir), f))) fs.copyFileSync(path.join(I(dir), f), path.join(W, f));
  for (const t of tasks) fs.writeFileSync(path.join(W, 'playbook', 'tasks', t + '.json'), JSON.stringify({ task: pb.tasks[t], deliverables: Object.fromEntries((pb.tasks[t].deliverables || []).map(d => [d, pb.deliverables[d]])) }, null, 2) + '\n');
  fs.writeFileSync(path.join(R_(dir), 'base.json'), JSON.stringify({ artifacts: REV.hash(I(dir), artifacts(dir)), request, tasks, scenario: !!opts.scenario, at: new Date().toISOString() }, null, 2) + '\n');
  const o = ['# Playbook refinement: ' + PATHS.store(dir), '', '- Request: ' + request, '- Base revision: ' + (status(dir).revision || 'unrecorded'),
    '- Tasks in scope: ' + (tasks.join(', ') || 'none') + (opts.scenario ? '; the scenario may change (work/playbook/scenario.json)' : ''), '',
    'Edit only the files in `' + PATHS.relPath(W) + '`: `playbook/tasks/<task>.json` for the tasks in scope (one author per file when several work at once)' + (opts.scenario ? ', and `playbook/scenario.json`' : '') + '. Other tasks and playbook.json stay as they are; the apply refuses changes outside the scope.',
    'Follow factory/standards/playbooks/PLAYBOOK.md (sections 7 and 8) and CREATION.md "Refinement". Keep step ids stable: add steps at the end of a task, never renumber.',
    'When a change alters what the learner configures but not its markup (a value said in words), add `"_material": "<one line: what changed>"` to the task, so learners who completed it are asked to review it.',
    'Iterate `node factory/factory.js playbook output refine ' + PATHS.store(dir) + ' --apply --check`, then `--apply`.'];
  fs.writeFileSync(path.join(R_(dir), 'brief.md'), o.join('\n') + '\n');
  return { work: W, tasks };
}
function refineApply(dir, check, build) {
  const base = readJ(path.join(R_(dir), 'base.json'));
  if (!base) throw new Error('nothing pending: playbook output refine ' + PATHS.store(dir) + ' --request "…" --task <id>');
  if (base.artifacts !== REV.hash(I(dir), artifacts(dir))) throw new Error('the playbook changed since the refinement was prepared: discard it and prepare again');
  const W = W_(dir), wf = path.join(W, 'playbook', 'playbook.json'), before = readJ(path.join(P_(dir), 'playbook.json')), work = readJ(wf);
  // outside the tasks in scope, the work copy equals the playbook (an earlier --apply --check leaves the merged tasks in it)
  const outside = x => JSON.stringify({ ...x, tasks: { ...x.tasks, ...Object.fromEntries(base.tasks.map(t => [t, null])) },
    deliverables: { ...x.deliverables, ...Object.fromEntries(base.tasks.flatMap(t => (before.tasks[t].deliverables || []).map(d => [d, null]))) } });
  if (outside(work) !== outside(before)) throw new Error('work/playbook/playbook.json was edited outside the tasks in scope: change tasks only through work/playbook/tasks/<task>.json');
  for (const t of base.tasks) {
    const x = readJ(path.join(W, 'playbook', 'tasks', t + '.json'));
    if (!x || !x.task) throw new Error('work/playbook/tasks/' + t + '.json: { task, deliverables } missing or unreadable');
    if (x.task.id !== t) throw new Error('work/playbook/tasks/' + t + '.json holds ' + x.task.id);
    work.tasks[t] = x.task;
    for (const [d, v] of Object.entries(x.deliverables || {})) { if (!(before.tasks[t].deliverables || []).includes(d)) throw new Error(t + ': ' + d + ' is not its deliverable'); work.deliverables[d] = v; }
  }
  const sw = path.join(W, 'playbook', 'scenario.json'), scenarioChanged = fs.existsSync(sw) && fs.readFileSync(sw, 'utf8') !== (fs.existsSync(path.join(P_(dir), 'scenario.json')) ? fs.readFileSync(path.join(P_(dir), 'scenario.json'), 'utf8') : '');
  if (scenarioChanged && !base.scenario) throw new Error('work/playbook/scenario.json changed, but the refinement was prepared without --scenario');
  const report = changes(before, work);
  if (scenarioChanged) report.stale = stale(readJ(path.join(P_(dir), 'scenario.json')) || {}, readJ(sw) || {}, work, base.tasks);
  if (!report.material.length && !report.editorial.length && !scenarioChanged) throw new Error('the work files are unchanged: nothing to apply');
  fs.writeFileSync(wf, JSON.stringify(work, null, 2) + '\n');
  const changed = ['playbook/playbook.json', ...(scenarioChanged ? ['playbook/scenario.json'] : [])];
  REV.swapIn(I(dir), R_(dir), changed);
  let r;
  try { r = build(dir, { check, reason: 'refinement: ' + String(base.request).slice(0, 80) }); }
  catch (e) { REV.restoreSwap(I(dir), R_(dir)); throw e; }
  if (r.E.length || check) {
    REV.restoreSwap(I(dir), R_(dir));
    if (r.E.length) { const err = new Error(r.E.slice(0, 20).join('\n') + '\nThe refined playbook did not validate: the last validated playbook is unchanged. Correct the files in ' + PATHS.relPath(W) + ' and apply again.'); err.plain = true; throw err; }
    return { check: true, report, warnings: [...r.W, ...(report.stale || [])] };
  }
  fs.rmSync(R_(dir), { recursive: true, force: true });
  return { check: false, report, build: r, warnings: report.stale && report.stale.length ? report.stale : null };
}
function refineDiscard(dir) { REV.restoreSwap(I(dir), R_(dir)); fs.rmSync(R_(dir), { recursive: true, force: true }); }
const restoreSwap = dir => REV.restoreSwap(I(dir), R_(dir));

module.exports = { stale, artifacts, history, record, status, list, show, rollback, archive, restore, refinePrepare, refineApply, refineDiscard, restoreSwap, changes, isOutput };
