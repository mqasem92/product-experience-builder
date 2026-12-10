'use strict';
/**
 * Factory CLI: engine-recorded approvals (Phase 2A-2). The AI asks the user; the engine records the answer, with the
 * exact items and revisions it verified at that moment, so an approval can never name a plan the engine did not see.
 *
 * approve <folder> --statement "<the user's words>" [--json]
 *   - a guide output plan (<folder>/_internal/compose/request.json): approval { approved, on, references, revisions,
 *     statement } for exactly the current, valid sequence (COMPOSITION.md 4); the plan must be valid apart from its approval
 *   - a customer demo request (<folder>/_internal/customer/request.json): selection { approved, approved_on,
 *     references, revisions (edits revisions), mode (when the request names one), note, statement }; with several references also composition_approved
 *     (one question approves both, CUSTOMER-DEMO.md 3a)
 * The statement is required: the user's answer in their words. Nothing is written when the check fails.
 */
const { fs, path, PATHS, ROOT, rel, die, pos, opt, readJSON, today } = require('./common.js');

const write = (f, j) => fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');

function approvePlan(dir, file, statement) {
  const COMPOSE = require('../guides/compose.js');
  const v = COMPOSE.validate(dir), other = v.E.filter(e => !/^approval:/.test(e));
  if (other.length) die('the plan is not valid, nothing recorded (factory.js guide compose check ' + rel(dir) + '):\n- ' + other.join('\n- '));
  const references = v.seq.map(s => s.x?.path).filter(Boolean), revisions = Object.fromEntries(v.seq.filter(s => s.x).map(s => [s.x.path, s.x.revision]));
  const changes = COMPOSE.planChanges(v), before = fs.readFileSync(file, 'utf8'), q = JSON.parse(before);
  q.approval = { approved: true, on: today(), references, revisions, statement, recorded_by: 'factory.js approve' };
  write(file, q);
  const after = COMPOSE.validate(dir);
  if (!after.approved || after.E.length) { fs.writeFileSync(file, before); die('the recorded approval did not validate; request.json restored:\n- ' + after.E.join('\n- ')); }
  return { kind: 'guide plan', file: rel(file), approval: q.approval, changes, next: 'factory.js guide compose pack ' + PATHS.store(dir) };
}

function approveSelection(dir, file, statement) {
  const q = readJSON(file) || die('cannot read ' + rel(file));
  if (q.reference && q.references) die('request.json: use "reference" (one) or "references" (composition), not both');
  const list = q.references || (q.reference ? [q.reference] : die('request.json: "reference" or "references" missing: record the selection in the request first'));
  if (q.references && (!Array.isArray(list) || list.length < 2)) die('request.json: "references" needs two or more references');
  const { editsFileOf } = require('../runtime/inputs.js'), revisions = {};
  for (const r of list) {
    const d = PATHS.resolveStored(r);
    if (!fs.existsSync(PATHS.internal(d, 'flow.json'))) die('reference ' + r + ' not found (no ' + rel(PATHS.internal(d, 'flow.json')) + ')');
    revisions[r] = (readJSON(editsFileOf(d)) || {}).revision || 0;
  }
  const { MODES } = require('../demos/generation.js');
  if (q.mode !== undefined && !MODES.includes(q.mode)) die('request.json: "mode" must be one of ' + MODES.join(', '));
  q.selection = { approved: true, approved_on: today(), references: list, revisions, ...(q.mode ? { mode: q.mode } : {}), note: (q.selection && q.selection.note) || statement, statement, recorded_by: 'factory.js approve' };
  if (q.references) q.composition_approved = true;
  write(file, q);
  return { kind: 'demo selection', file: rel(file), approval: q.selection, composition_approved: !!q.references, next: 'factory.js customer pack ' + PATHS.store(dir) };
}

function approve() {
  const dir = pos[0] ? PATHS.isId(pos[0]) ? PATHS.resolveStored(pos[0]) : path.resolve(pos[0]) : null, statement = typeof opt.statement === 'string' ? opt.statement.trim() : '';
  if (!dir || !statement) die('usage: factory.js approve <folder> --statement "<the user\'s answer, in their words>" [--json]   (a guide output plan or a demo request)');
  const plan = PATHS.internal(dir, 'compose', 'request.json'), sel = PATHS.internal(dir, 'customer', 'request.json');
  const r = fs.existsSync(plan) ? approvePlan(dir, plan, statement) : fs.existsSync(sel) ? approveSelection(dir, sel, statement)
    : die('nothing to approve in ' + rel(dir) + ': no ' + rel(plan) + ' or ' + rel(sel));
  if (opt.json) { console.log(JSON.stringify({ ok: true, ...r }, null, 2)); return; }
  console.log('Approved (' + r.kind + ') on ' + (r.approval.on || r.approval.approved_on) + ': ' + r.approval.references.join(' → '));
  console.log('Revisions: ' + JSON.stringify(r.approval.revisions) + (r.composition_approved ? '\nComposition approved (one question approves both).' : ''));
  if (r.changes && r.changes.length) console.log(r.changes.join('\n'));
  console.log('Recorded in ' + r.file + '. Next: ' + r.next);
}

module.exports = { commands: { approve } };
