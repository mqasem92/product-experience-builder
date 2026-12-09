#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder — Guide Output Management and Refinement (GLC; docs/history/GLC-PLAN.md)
 *
 * A guide output (experiences/<context>/guides/<guide>/) owns its editable artifacts; Guide References and shared customer
 * worlds are never changed by it:
 *   _internal/compose/request.json      the plan (approved by the user, pinned to reference revisions)
 *   _internal/compose/pins.json         the pinned references (guide compose pack)
 *   _internal/compose/composition.json  guide, task and chapter titles, introduction, transitions, completion
 *   _internal/context/context.json      the guide's business context (customer or shared sample world), optional
 *   _internal/tasks/<ref-id>/           task edits: story.json and/or guide.json replacing the reference's faithful
 *                                       story / learner layer for THIS output, edit.json { reference, base_revision }
 * Every successful build records the artifacts that produced it as a revision in _internal/history/rNNN/ (deduplicated).
 *
 *   list ["<words>"] [--json]         every guide output, searchable, with its status
 *   show <dir> [--json]               one guide output: plan, references, context, revisions (--json: with its history)
 *   show <dir>                        one output: plan, references (pinned vs current), context, task edits, revisions
 *   history <dir>                     its revisions
 *   rollback <dir> --to rNNN          restore that revision's artifacts (the caller rebuilds and validates)
 *   refine <dir> --request "…" [--task <n|ref-id>]… [--steps a..b]   prepare a refinement (work copies + brief)
 *   refine <dir> --apply [--check]    validate the work copies (full composed check); --apply promotes after a build
 *   refine <dir> --discard
 *   archive <dir>                     set the whole output aside: archive/<YYYY-MM-DD>/<its workspace path>/ (nothing is
 *                                     deleted or overwritten; refused while a refinement is pending); restore <archived dir> moves it back
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const PATHS = require('../platform/paths.js');

const { readJSON } = require('../platform/util.js');
const sha = require('../platform/util.js').sha256;
const norm = p => String(p || '').replace(/\\/g, '/').replace(/\/$/, '');
const refId = p => { const s = norm(p).replace(/@.*$/, ''); return (PATHS.isId(s) ? s.slice(s.indexOf(':') + 1) : s).split('/').pop(); };   // id or path → the reference's name
const subdirs = d => fs.existsSync(d) ? fs.readdirSync(d).filter(n => !n.startsWith('.') && fs.statSync(path.join(d, n)).isDirectory()).sort() : [];
const I_ = dir => PATHS.internal(dir);
const TASK_FILES = ['story.json', 'guide.json'];

// ---- task edits (an output's own story / learner layer for one task) ----
const tasksDir = dir => path.join(I_(dir), 'tasks');
function edits(dir, ref) {
  const T = path.join(tasksDir(dir), refId(ref)), meta = readJSON(path.join(T, 'edit.json'));
  if (!meta) return null;
  const story = readJSON(path.join(T, 'story.json')), guide = readJSON(path.join(T, 'guide.json'));
  if (!story && !guide) return null;
  return { reference: norm(meta.reference), base_revision: meta.base_revision, story, guide };
}
// the overlay a task is validated with in this output: its task edits under the guide context (context.js derive), or
// the task edits alone, or nothing (the reference unchanged)
function overlay(dir, ref, ctxJ) {
  const CX = require('./context.js'), e = edits(dir, ref);
  if (ctxJ) return CX.derive(ctxJ, norm(ref), e);
  if (!e) return null;
  const B = CX.baseline(norm(ref)), story = e.story || B.story, guide = e.guide || B.guide, map = { entities: [] };
  return { map, story, guide, key: sha(JSON.stringify({ map, story, guide })), translate: s => String(s), pairs: [], subs: [], rewrites: [], derived: [], baseline: B, edited: true };
}
// task edits must be written for the pinned reference revision
function editProblems(dir, pins) {
  const E = [], pinned = new Map((pins || []).map(p => [norm(p.reference), p]));
  for (const id of subdirs(tasksDir(dir))) {
    const m = readJSON(path.join(tasksDir(dir), id, 'edit.json'));
    if (!m) { E.push('tasks/' + id + ': edit.json missing ({ "reference", "base_revision" })'); continue; }
    const p = pinned.get(norm(m.reference));
    if (!p) E.push('tasks/' + id + ': ' + m.reference + ' is not a task of this guide (remove the task edit or add the task to the plan)');
    else if (p.revision !== m.base_revision) E.push('tasks/' + id + ': written for revision ' + m.base_revision + ' of ' + m.reference + ', pinned now at ' + p.revision + ': re-base the task edit on the new revision (guide output refine … --task ' + id + ') before building');
  }
  return E;
}

// ---- artifacts and revisions ----
function artifacts(dir) {
  const I = I_(dir), out = [];
  for (const f of ['compose/request.json', 'compose/pins.json', 'compose/composition.json', 'context/context.json']) if (fs.existsSync(path.join(I, f))) out.push(f);
  for (const id of subdirs(tasksDir(dir))) for (const f of ['edit.json', ...TASK_FILES]) if (fs.existsSync(path.join(tasksDir(dir), id, f))) out.push('tasks/' + id + '/' + f);
  return out;
}
// notation-independent: stored logical ids count as their layout 1 paths, so a workspace migration never marks an
// accepted output as changed (unmigrated files hash exactly as before; Phase 2A-4)
const artifactsHash = dir => sha(artifacts(dir).map(f => f + ':' + sha(PATHS.canonicalText(fs.readFileSync(path.join(I_(dir), f))))).join(';')).slice(0, 12);
const histDir = dir => path.join(I_(dir), 'history');
function history(dir) {
  return subdirs(histDir(dir)).filter(n => /^r\d{3}$/.test(n)).map(n => ({ id: n, ...(readJSON(path.join(histDir(dir), n, 'revision.json')) || {}) }));
}
// after a successful build: record the artifacts that produced it (a new revision only when they changed)
function record(dir, info) {
  const h = history(dir), hash = artifactsHash(dir), last = h[h.length - 1];
  if (last && last.artifacts === hash) return { id: last.id, hash, recorded: false };
  const id = 'r' + String(h.length + 1).padStart(3, '0'), H = path.join(histDir(dir), id);
  for (const f of artifacts(dir)) { fs.mkdirSync(path.dirname(path.join(H, f)), { recursive: true }); fs.copyFileSync(path.join(I_(dir), f), path.join(H, f)); }
  fs.writeFileSync(path.join(H, 'revision.json'), JSON.stringify({ artifacts: hash, at: new Date().toISOString(), ...info }, null, 2) + '\n');
  return { id, hash, recorded: true };
}
// restore a revision's artifacts (current ones not in it are removed); the caller rebuilds with full validation
function rollback(dir, to) {
  const H = path.join(histDir(dir), to);
  if (!/^r\d{3}$/.test(to || '') || !fs.existsSync(path.join(H, 'revision.json'))) throw new Error('no revision ' + to + ' (guide output history ' + PATHS.store(dir) + ')');
  const want = [];
  const walk = (d, pre) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = pre ? pre + '/' + e.name : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else if (r !== 'revision.json') want.push(r); } };
  walk(H, '');
  for (const f of artifacts(dir)) if (!want.includes(f)) fs.rmSync(path.join(I_(dir), f));
  for (const id of subdirs(tasksDir(dir))) if (!fs.readdirSync(path.join(tasksDir(dir), id)).length) fs.rmdirSync(path.join(tasksDir(dir), id));
  for (const f of want) { fs.mkdirSync(path.dirname(path.join(I_(dir), f)), { recursive: true }); fs.copyFileSync(path.join(H, f), path.join(I_(dir), f)); }
  return want;
}

// ---- status ----
function outputs() {
  const out = [];
  for (const { dir } of PATHS.owners('guides')) for (const slug of subdirs(dir)) if (fs.existsSync(PATHS.internal(path.join(dir, slug), 'compose', 'request.json'))) out.push(status(path.join(dir, slug)));
  return out;
}
function status(dir) {
  const L = require('../library/library.js'), I = I_(dir), q = readJSON(path.join(I, 'compose', 'request.json')) || {}, pins = (readJSON(path.join(I, 'compose', 'pins.json')) || {}).pins || [];
  const comp = readJSON(path.join(I, 'compose', 'composition.json')), ctx = readJSON(path.join(I, 'context', 'context.json')), build = readJSON(path.join(I, 'compose', 'build.json'));
  const refs = pins.map(p => { const d = PATHS.resolveStored(p.reference), now = fs.existsSync(PATHS.internal(d, 'source.json')) ? L.guideRevision(d) : null, e = L.entries('guides').find(x => x.path === norm(p.reference));
    return { reference: norm(p.reference), pinned: p.revision, current: now, state: !now ? 'missing' : e && e.superseded_by ? 'superseded by ' + e.superseded_by : now === p.revision ? 'current' : 'changed (re-approval needed)', edited: !!edits(dir, p.reference) }; });
  const h = history(dir), hash = artifactsHash(dir), built = fs.existsSync(path.join(dir, 'guide.html'));
  const st = !built ? 'not built' : !h.length ? (build ? 'built (no revision recorded yet)' : 'built') : h[h.length - 1].artifacts === hash ? 'validated' : 'changed since the last build';
  return { path: PATHS.store(dir), owner: path.basename(path.dirname(dir)), slug: path.basename(dir), title: (comp && comp.title) || q.objective || path.basename(dir), request: q.request || '',
    customer: q.customer ? q.customer.name : null, approved: !!(q.approval && q.approval.approved), approved_on: q.approval ? q.approval.on : null,
    references: refs, context: ctx ? { organization: ctx.scenario && ctx.scenario.organization, assets: (ctx.assets || []).length } : null,
    state: st, revision: h.length ? h[h.length - 1].id : null, revisions: h.length, built_at: build ? build.built_at : null,
    pending_refinement: fs.existsSync(path.join(I, 'refine', 'base.json')), attention: refs.filter(r => r.state !== 'current').map(r => r.reference + ': ' + r.state) };
}
function find(list, words) {
  const WR = require('../content/writing.js'), w = WR.stems(words || '');
  if (!w.length) return list;
  return list.map(o => { const have = new Set(WR.stems([o.title, o.slug, o.owner, o.customer, o.request, ...o.references.map(r => r.reference)].join(' ').replace(/[-/_]/g, ' '))); return { o, n: w.filter(t => have.has(t)).length }; })
    .filter(x => x.n).sort((a, b) => b.n - a.n).map(x => x.o);
}
function render(list) {
  if (!list.length) return 'No guide output found.';
  const o = ['# Guide outputs (' + list.length + ')', ''];
  for (const s of list) {
    o.push('## `' + s.path + '` · ' + s.state + (s.revision ? ' · ' + s.revision : ''), '- ' + s.title + ' · ' + (s.customer ? 'customer ' + s.customer : 'generic') + (s.context ? ' · context ' + s.context.organization + ' (' + s.context.assets + ' assets)' : ''));
    o.push('- References: ' + s.references.map(r => refId(r.reference) + (r.state === 'current' ? '' : ' [' + r.state + ']') + (r.edited ? ' (task edits)' : '')).join(' → '));
    if (s.pending_refinement) o.push('- A refinement is pending (guide output refine ' + s.path + ' --apply | --discard)');
    o.push('');
  }
  return o.join('\n');
}
function show(dir) {
  const s = status(dir), o = [render([s]).split('\n').slice(2).join('\n').trim(), ''];
  o.push('Request: "' + s.request + '"', 'Plan approval: ' + (s.approved ? 'approved on ' + s.approved_on : 'pending'), 'Built: ' + (s.built_at || 'never'));
  o.push('', 'References (pinned → current):'); for (const r of s.references) o.push('- ' + r.reference + ': ' + r.pinned + ' → ' + (r.current || 'missing') + ' · ' + r.state + (r.edited ? ' · task edits in _internal/tasks/' + refId(r.reference) : ''));
  o.push('', 'Revisions: ' + (s.revisions ? history(dir).map(h => h.id + ' ' + (h.at || '').slice(0, 16) + (h.reason ? ' ' + h.reason : '')).join('; ') : 'none recorded yet (the next successful build records one)'));
  if (s.attention.length) o.push('', 'Needs attention:', ...s.attention.map(a => '- ' + a), 'A changed or superseded reference needs the user\'s approval of the new revision (guide compose check shows the plan change), then guide compose pack.');
  return o.join('\n');
}

// ---- refinement of an output (work copies; references and shared customer worlds never change) ----
const R_ = dir => path.join(I_(dir), 'refine'), W_ = dir => path.join(R_(dir), 'work');
const OWN = ['compose/composition.json', 'context/context.json'];
function taskOf(dir, t) {
  const pins = ((readJSON(path.join(I_(dir), 'compose', 'pins.json')) || {}).pins || []);
  const p = /^\d+$/.test(t) ? pins[+t - 1] : pins.find(x => refId(x.reference) === t || norm(x.reference) === norm(t));
  if (!p) throw new Error('--task ' + t + ': not a task of this guide (tasks: ' + pins.map((x, k) => (k + 1) + ' ' + refId(x.reference)).join(', ') + ')');
  return p;
}
function refinePrepare(dir, request, tasks, steps) {
  if (!request) throw new Error('--request "<what to change, in the user\'s words>" is required');
  if (fs.existsSync(R_(dir))) throw new Error('a refinement is already pending (' + PATHS.store(R_(dir)) + '): apply it or discard it');
  const s = status(dir); if (s.state === 'not built') throw new Error('build the guide first (guide compose build ' + s.path + ')');
  const picks = tasks.map(t => taskOf(dir, t)), W = W_(dir);
  fs.mkdirSync(W, { recursive: true });
  for (const f of OWN) if (fs.existsSync(path.join(I_(dir), f))) { fs.mkdirSync(path.dirname(path.join(W, f)), { recursive: true }); fs.copyFileSync(path.join(I_(dir), f), path.join(W, f)); }
  for (const p of picks) {   // the task's current story and learner layer: its task edits, else the reference's own
    const id = refId(p.reference), T = path.join(W, 'tasks', id), e = edits(dir, p.reference), RI = PATHS.internal(PATHS.resolveStored(p.reference));
    fs.mkdirSync(T, { recursive: true });
    for (const f of TASK_FILES) { const src = e && e[f.replace('.json', '')] ? path.join(tasksDir(dir), id, f) : path.join(RI, f); fs.copyFileSync(src, path.join(T, f)); }
    fs.writeFileSync(path.join(T, 'edit.json'), JSON.stringify({ reference: norm(p.reference), base_revision: p.revision }, null, 2) + '\n');
  }
  fs.writeFileSync(path.join(R_(dir), 'base.json'), JSON.stringify({ artifacts: artifactsHash(dir), request, tasks: picks.map(p => norm(p.reference)), at: new Date().toISOString() }, null, 2) + '\n');
  fs.writeFileSync(path.join(R_(dir), 'request.md'), refineBrief(dir, request, picks, steps));
  return { work: W, tasks: picks.map(p => refId(p.reference)) };
}
function refineBrief(dir, request, picks, steps) {
  const s = status(dir), o = ['# Guide output refinement: ' + s.path, '', '- Request: ' + request, '- Base: ' + (s.revision || 'unrecorded') + ' (artifacts ' + artifactsHash(dir) + ')', '',
    'Edit only the files in `work/` (factory/standards/guides/GUIDING.md "Refinement"; COMPOSITION.md "Refining a guide output"): `compose/composition.json` (guide, task and chapter titles, introduction, transitions, completion), `context/context.json` (business context and personalization) and, for the tasks in scope, `tasks/<reference>/story.json` (faithful story: step narration, explanations, chapters) and `guide.json` (learner layer: instructions, targets, highlights, cursor, examples, learning insights). Never edit the Guide References or customers/. Task selection and order are a plan change (COMPOSITION.md "Updating a guide"), not a refinement.',
    'Iterate `factory.js guide output refine ' + s.path + ' --apply --check` (full composed validation, files restored afterwards), then `--apply` (validated build; the previous revision stays in history).', ''];
  o.push('## Tasks', ...s.references.map((r, k) => '- ' + (k + 1) + '. `' + r.reference + '`' + (picks.some(p => norm(p.reference) === r.reference) ? ' · in scope (work/tasks/' + refId(r.reference) + ')' : '') + (r.edited ? ' · has task edits' : '')), '');
  for (const p of picks) {
    const id = refId(p.reference), W = path.join(W_(dir), 'tasks', id), story = readJSON(path.join(W, 'story.json')) || { chapters: [] }, guide = readJSON(path.join(W, 'guide.json')) || {};
    const all = story.chapters.flatMap(c => c.steps.map(x => ({ ...x, chapter: c.title })));
    let pick = [];
    if (steps) { const r = String(steps).split('..'), at = x => all.findIndex(y => y.id === x.trim()); pick = r.length === 2 ? all.slice(Math.max(0, at(r[0])), at(r[1]) + 1) : String(steps).split(',').map(x => all[at(x)]).filter(Boolean); }
    o.push('## Task `' + id + '`', '');
    if (pick.length) {
      const v = pick.map(x => x.visit).filter(x => x != null);
      o.push('Steps in scope (' + pick.length + '); evidence: `factory.js evidence ' + id + ' --visits ' + Math.min(...v) + '-' + Math.max(...v) + '` (`--find "<words>"` locates a control).', '');
      for (const x of pick) o.push('### ' + x.id + ' · visit ' + x.visit + ' · ' + x.chapter, '- story: ' + JSON.stringify({ type: x.type, title: x.title, narration: x.narration, explain: x.explain }), '- guide: ' + JSON.stringify((guide.steps || {})[x.id] || {}), '');
    }
    o.push('Step index:', ...all.map(x => '- ' + x.id + ' · visit ' + x.visit + ' · ' + x.chapter + ': ' + x.title), '');
  }
  return o.join('\n');
}
// swap the work files in, run the composed build (check or full), restore on failure (always after a check)
function refineApply(dir, check) {
  const base = readJSON(path.join(R_(dir), 'base.json'));
  if (!base) throw new Error('nothing pending: guide output refine ' + PATHS.store(dir) + ' --request "…"');
  if (base.artifacts !== artifactsHash(dir)) throw new Error('the guide changed since the refinement was prepared: discard it and prepare again');
  const W = W_(dir), files = [], walk = (d, pre) => { if (fs.existsSync(d)) for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = pre ? pre + '/' + e.name : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else files.push(r); } };
  walk(W, '');
  const changed = files.filter(f => !fs.existsSync(path.join(I_(dir), f)) || fs.readFileSync(path.join(W, f), 'utf8') !== fs.readFileSync(path.join(I_(dir), f), 'utf8'));
  // a task whose story and guide equal the reference's own needs no task edit
  const same = f => { const m = f.match(/^tasks\/([^/]+)\/(story|guide)\.json$/); if (!m) return false; const ref = readJSON(path.join(W, 'tasks', m[1], 'edit.json')); return ref && fs.readFileSync(path.join(W, f), 'utf8') === fs.readFileSync(PATHS.internal(PATHS.resolveStored(ref.reference), m[2] + '.json'), 'utf8'); };
  // a re-base (edit.json of a task that already has task edits, now written for the newer pinned revision) is a real change even when the content is unchanged
  const rebase = f => /^tasks\/[^/]+\/edit\.json$/.test(f) && fs.existsSync(path.join(I_(dir), f)) && (readJSON(path.join(W, f)) || {}).base_revision !== (readJSON(path.join(I_(dir), f)) || {}).base_revision && TASK_FILES.some(t => fs.existsSync(path.join(I_(dir), path.dirname(f), t)));
  const real = changed.filter(f => /edit\.json$/.test(f) ? rebase(f) : !same(f));
  if (!real.length) throw new Error('the work files are unchanged: nothing to apply');
  const B = path.join(R_(dir), 'orig'), swapped = [];
  fs.writeFileSync(path.join(R_(dir), 'swap.json'), JSON.stringify({ files: changed }, null, 1));
  // a task file equal to the reference's own is not kept as a task edit (removed; the reference's file applies)
  for (const f of changed) { const cur = path.join(I_(dir), f); if (fs.existsSync(cur)) { fs.mkdirSync(path.dirname(path.join(B, f)), { recursive: true }); fs.copyFileSync(cur, path.join(B, f)); } swapped.push(f);
    if (same(f)) fs.rmSync(cur, { force: true }); else { fs.mkdirSync(path.dirname(cur), { recursive: true }); fs.copyFileSync(path.join(W, f), cur); } }
  for (const id of subdirs(tasksDir(dir))) if (!TASK_FILES.some(t => fs.existsSync(path.join(tasksDir(dir), id, t)))) { const e = 'tasks/' + id + '/edit.json'; if (!changed.includes(e) && fs.existsSync(path.join(I_(dir), e))) { fs.mkdirSync(path.dirname(path.join(B, e)), { recursive: true }); fs.copyFileSync(path.join(I_(dir), e), path.join(B, e)); changed.push(e); } fs.rmSync(path.join(tasksDir(dir), id), { recursive: true, force: true }); }
  fs.writeFileSync(path.join(R_(dir), 'swap.json'), JSON.stringify({ files: changed }, null, 1));
  const restore = () => restoreSwap(dir);
  let out = '';
  try { out = execFileSync(process.execPath, [path.join(__dirname, 'build-composed.js'), dir, ...(check ? ['--check'] : []), '--reason', 'refinement: ' + String(base.request).slice(0, 80)], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(); }
  catch (e) { restore(); const msg = ((e.stdout || '') + (e.stderr || '')).toString().trim().split('\n').slice(-30).join('\n'); const err = new Error(msg + '\nThe refined guide did not validate: the last validated guide and its files are unchanged. Correct the files in ' + PATHS.store(W) + ' and apply again.'); err.plain = true; throw err; }
  if (check) { restore(); return { check: true, out, changed: real }; }
  fs.rmSync(R_(dir), { recursive: true, force: true });   // promoted: the build recorded the new revision
  return { check: false, out, changed: real };
}
function restoreSwap(dir) {
  const sw = readJSON(path.join(R_(dir), 'swap.json')); if (!sw) return false;
  const B = path.join(R_(dir), 'orig');
  for (const f of sw.files) { const cur = path.join(I_(dir), f), o = path.join(B, f); if (fs.existsSync(o)) { fs.mkdirSync(path.dirname(cur), { recursive: true }); fs.copyFileSync(o, cur); } else fs.rmSync(cur, { force: true }); }
  for (const id of subdirs(tasksDir(dir))) if (!fs.readdirSync(path.join(tasksDir(dir), id)).length) fs.rmdirSync(path.join(tasksDir(dir), id));
  fs.rmSync(B, { recursive: true, force: true }); fs.rmSync(path.join(R_(dir), 'swap.json'), { force: true });
  return true;
}
// ---- archive and restore of a whole output (the customer world and the references are not touched) ----
const isoDay = () => new Date().toISOString().slice(0, 10);
function archiveOutput(dir, day) {
  const rel = PATHS.store(dir), k = PATHS.kindOf(dir), parts = k && k.stage === 'outputs' && k.kind === 'guides' && k.owner && k.id ? ['outputs', 'guides', k.owner, k.id] : [];
  if (!parts.length) throw new Error(rel + ' is not a guide output');
  if (fs.existsSync(path.join(R_(dir), 'base.json'))) throw new Error('a refinement is pending for ' + rel + ': discard it first (guide output refine ' + rel + ' --discard), then archive');
  const base = path.join(PATHS.ROOT, 'archive', day || isoDay(), path.relative(PATHS.ROOT, path.dirname(dir)));   // mirrors the workspace (layout 1: outputs/guides/<owner>; layout 2: customers/<owner>/guides or general/guides)
  let t = path.join(base, parts[3]), n = 1;
  while (fs.existsSync(t)) t = path.join(base, parts[3] + '-' + ++n);
  fs.writeFileSync(path.join(I_(dir), 'archived.json'), JSON.stringify({ from: rel, at: new Date().toISOString() }, null, 2) + '\n');
  fs.mkdirSync(base, { recursive: true });
  fs.renameSync(dir, t);
  const owner = path.dirname(dir); try { if (!fs.readdirSync(owner).length) fs.rmdirSync(owner); } catch {}
  return { from: rel, to: PATHS.store(t) };
}
function restoreOutput(dir) {
  const meta = readJSON(path.join(I_(dir), 'archived.json')), rel = PATHS.store(dir);
  if (!meta || !/^archive\//.test(rel)) throw new Error(rel + ' is not an archived guide output (archive/<date>/…/<guide>)');
  const t = PATHS.resolveStored(meta.from);
  if (fs.existsSync(t)) throw new Error(meta.from + ' exists again: nothing was restored (nothing is overwritten); archive or rename it first');
  fs.rmSync(path.join(I_(dir), 'archived.json'));
  fs.mkdirSync(path.dirname(t), { recursive: true });
  fs.renameSync(dir, t);
  return { from: rel, to: meta.from };
}
const refineDiscard = dir => { restoreSwap(dir); fs.rmSync(R_(dir), { recursive: true, force: true }); };

module.exports = { edits, overlay, editProblems, artifacts, artifactsHash, history, record, rollback, outputs, status, find, render, show, refinePrepare, refineApply, refineDiscard, restoreSwap, archiveOutput, restoreOutput };

if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0], val = k => a[a.indexOf('--' + k) + 1], dirArg = a[1] && !a[1].startsWith('--') ? path.resolve(a[1]) : null;
  const die = m => { console.error('ERROR: ' + m); process.exit(1); };
  const need = () => { if (!dirArg || !fs.existsSync(PATHS.internal(dirArg, 'compose', 'request.json'))) die('give a guide output folder (' + PATHS.outputHint('guides') + '): factory.js guide outputs'); restoreSwap(dirArg); return dirArg; };
  try {
    if (cmd === 'list') { const all = outputs(), words = a.slice(1).filter(x => !x.startsWith('--')).join(' '), l = find(all, words); console.log(a.includes('--json') ? JSON.stringify(l, null, 1) : render(l)); }
    else if (cmd === 'show') { const d = need(); console.log(a.includes('--json') ? JSON.stringify({ ...status(d), history: history(d) }, null, 1) : show(d)); }
    else if (cmd === 'history') { const d = need(), h = history(d); console.log(h.length ? h.map(x => x.id + ' · ' + (x.at || '') + ' · artifacts ' + x.artifacts + (x.reason ? ' · ' + x.reason : '')).join('\n') : 'No revision recorded yet.'); }
    else if (cmd === 'rollback') {   // restore, then rebuild with full validation; a failed build puts the previous files back
      const d = need(), keep = fs.mkdtempSync(path.join(require('os').tmpdir(), 'glc-rollback-')), cur = artifacts(d);
      for (const f of cur) { fs.mkdirSync(path.dirname(path.join(keep, f)), { recursive: true }); fs.copyFileSync(path.join(I_(d), f), path.join(keep, f)); }
      const f = rollback(d, val('to'));
      try { const out = execFileSync(process.execPath, [path.join(__dirname, 'build-composed.js'), d, '--reason', 'rollback to ' + val('to')], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
        console.log('Restored ' + val('to') + ' (' + f.length + ' files) and rebuilt:\n' + out.split('\n').filter(l => /^(Revision|Guide written)/.test(l)).join('\n')); }
      catch (e) { for (const x of artifacts(d)) fs.rmSync(path.join(I_(d), x)); for (const x of cur) { fs.mkdirSync(path.dirname(path.join(I_(d), x)), { recursive: true }); fs.copyFileSync(path.join(keep, x), path.join(I_(d), x)); }
        die(((e.stdout || '') + (e.stderr || '')).toString().trim().split('\n').slice(-12).join('\n') + '\nThe rollback did not validate (a reference may have changed since ' + val('to') + '): the guide and its files are unchanged.'); }
      finally { fs.rmSync(keep, { recursive: true, force: true }); }
    }
    else if (cmd === 'archive') { const r = archiveOutput(need()); console.log('Archived ' + r.from + ' → ' + r.to + ' (the whole output, nothing deleted). It no longer appears in guide outputs or library uses.\nRestore: factory.js guide output restore ' + r.to); }
    else if (cmd === 'restore') { const r = restoreOutput(dirArg && fs.existsSync(dirArg) ? dirArg : die('give the archived output folder (archive/<date>/…/<owner>/<guide>)')); console.log('Restored ' + r.from + ' → ' + r.to + '.'); }
    else if (cmd === 'refine') {
      const d = need();
      if (a.includes('--discard')) { refineDiscard(d); console.log('Discarded the pending refinement.'); }
      else if (a.includes('--apply')) { const r = refineApply(d, a.includes('--check')); const w = r.out.split('\n').filter(l => /^(Warnings:|Restated|- |Check passed|Guide written|Revision)/.test(l)); console.log(w.join('\n') + '\n' + (r.check ? 'Refinement check passed (' + r.changed.join(', ') + '); nothing promoted.' : 'Refinement applied (' + r.changed.join(', ') + ').')); }
      else { const tasks = a.flatMap((x, k) => x === '--task' ? [a[k + 1]] : []), r = refinePrepare(d, val('request'), tasks, a.includes('--steps') ? val('steps') : null); console.log('Prepared ' + PATHS.store(R_(d)) + (r.tasks.length ? ' (tasks in scope: ' + r.tasks.join(', ') + ')' : '') + '. Edit the files in ' + PATHS.store(r.work) + ', then --apply --check, then --apply.'); }
    }
    else die('usage: outputs.js list ["<words>"] [--json] | show <dir> | history <dir> | rollback <dir> --to rNNN | refine <dir> --request "…" [--task n]… [--steps a..b] | refine <dir> --apply [--check] | refine <dir> --discard | archive <dir> | restore <archived dir>');
  } catch (e) { die(e.message); }
}
