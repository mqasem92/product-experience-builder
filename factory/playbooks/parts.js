'use strict';
/**
 * Implementation Playbook: parallel authoring in parts (docs/contracts/playbook.md section 7; CREATION.md).
 * Authors working at the same time never write the same file: each writes _internal/playbook/parts/<phase id>.json
 * ({ schema_name: 'playbook-part', schema_version: '1', phase, tasks: { <task id>: task }, deliverables: { <id>: deliverable } }),
 * the tasks of one phase and the deliverables they produce. playbook.json stays the single content the build reads; merge puts the
 * parts into it. Nothing here deletes a part, and merge never replaces authored content without being told to.
 *
 *   init(dir, scope, pb)         write a part per phase from the skeleton (an existing part is kept) → [written phase ids]
 *   read(dir, phase)             the part, or null
 *   withPart(pb, part)           a copy of pb with the part's tasks and deliverables in place
 *   check(dir, phase, opts)      { E, W } of one part: its own structure, then the content checks of its tasks only
 *   merge(dir, { replace })      { merged: [phase], tasks, restamped, E }: every part into playbook.json (refused when a task would replace
 *                                authored content that differs, unless replace)
 */
const fs = require('fs'), path = require('path');
const SK = require('./skeleton.js');

const DIR = dir => path.join(dir, '_internal', 'playbook', 'parts');
const fileOf = (dir, phase) => path.join(DIR(dir), phase + '.json');
const readJ = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const scenarioOf = dir => { const f = path.join(dir, '_internal', 'playbook', 'scenario.json'); return fs.existsSync(f) ? readJ(f) : null; };

function read(dir, phase) { const f = fileOf(dir, phase); return fs.existsSync(f) ? readJ(f) : null; }
const phases = dir => fs.existsSync(DIR(dir)) ? fs.readdirSync(DIR(dir)).filter(f => /\.json$/.test(f)).map(f => f.replace(/\.json$/, '')).sort() : [];

function init(dir, scope, pb) {
  const want = SK.build(scope), out = [];
  fs.mkdirSync(DIR(dir), { recursive: true });
  for (const ph of want.phases) {
    const f = fileOf(dir, ph.id); if (fs.existsSync(f)) continue;
    const tasks = {}, dels = {};
    for (const id of ph.tasks) { tasks[id] = (pb && pb.tasks && pb.tasks[id]) || want.tasks[id]; for (const d of want.tasks[id].deliverables) dels[d] = (pb && pb.deliverables && pb.deliverables[d]) || want.deliverables[d]; }
    fs.writeFileSync(f, JSON.stringify({ schema_name: 'playbook-part', schema_version: '1', phase: ph.id, tasks, deliverables: dels }, null, 2) + '\n');
    out.push(ph.id);
  }
  return out;
}

function structure(part, phase, scope) {
  const E = [], ph = scope.m.phases[phase];
  if (!part || part.schema_name !== 'playbook-part' || String(part.schema_version) !== '1') return ['part ' + phase + ': schema must be playbook-part v1'];
  if (part.phase !== phase) E.push('part ' + phase + ': "phase" is ' + part.phase);
  const own = new Set(ph.tasks), dels = new Set(ph.tasks.flatMap(t => scope.m.tasks[t].deliverables.map(d => d.id)));
  for (const id of Object.keys(part.tasks || {})) if (!own.has(id)) E.push('part ' + phase + ': ' + id + ' is not a task of this phase (each author writes only its own phase)');
  for (const id of own) if (!(part.tasks || {})[id]) E.push('part ' + phase + ': ' + id + ' is missing');
  for (const id of Object.keys(part.deliverables || {})) if (!dels.has(id)) E.push('part ' + phase + ': ' + id + ' is not a deliverable of this phase\'s tasks');
  return E;
}

function withPart(pb, part) {
  const x = JSON.parse(JSON.stringify(pb));
  Object.assign(x.tasks, part.tasks || {}); Object.assign(x.deliverables, part.deliverables || {});
  return x;
}

// the messages of one phase: those that start with one of its task, step or deliverable ids
function ownMessages(list, ids) { const re = new RegExp('^(' + [...ids].map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(\\b|\\.)'); return list.filter(m => re.test(m)); }

// opts: { validate, review, practice } the checks to run (build.js passes them, so this module stays free of the build)
function check(dir, phase, scope, pb, opts) {
  const part = read(dir, phase); if (!part) return { E: ['no part ' + phase + ' (factory.js playbook pack)'], W: [] };
  if (!scope.m.phases[phase]) return { E: [phase + ' is not a phase of ' + scope.m.meta.id], W: [] };
  const S = structure(part, phase, scope); if (S.length) return { E: S, W: [] };
  const x = withPart(pb, part); SK.restamp(x, SK.build(scope)); SK.recast(x, scenarioOf(dir));   // a plan, methodology or scenario change: the derived fields
  // the implementation choices other parts declare now (PLAYBOOK-41): a later phase follows a choice its parallel author just made
  for (const ph of phases(dir)) { if (ph === phase) continue; const o = read(dir, ph); for (const [id, t] of Object.entries((o && o.tasks) || {})) if (x.tasks[id] && Array.isArray(t.choices)) x.tasks[id] = { ...x.tasks[id], choices: t.choices }; }
  const ids = new Set([...scope.m.phases[phase].tasks, ...Object.keys(part.deliverables || {})]);
  const v = opts.validate(x), q = opts.review(x, [...scope.m.phases[phase].tasks]), p = opts.practice ? opts.practice(x) : { E: [], W: [] };
  return { E: ownMessages([...v.E, ...q.E, ...p.E], ids), W: ownMessages([...v.W, ...q.W, ...p.W], ids) };
}

function merge(dir, scope, { replace = false } = {}) {
  const f = path.join(dir, '_internal', 'playbook', 'playbook.json'), pb = readJ(f), E = [], merged = [], tasks = [];
  const want = SK.build(scope), empty = id => JSON.stringify(pb.tasks[id]) === JSON.stringify(want.tasks[id]);
  for (const phase of phases(dir)) {
    const part = read(dir, phase);
    if (!scope.m.phases[phase]) { E.push('part ' + phase + ': not a phase of ' + scope.m.meta.id); continue; }
    const S = structure(part, phase, scope); if (S.length) { E.push(...S); continue; }
    for (const [id, t] of Object.entries(part.tasks)) {
      if (!replace && pb.tasks[id] && !empty(id) && JSON.stringify(pb.tasks[id]) !== JSON.stringify(t)) { E.push(id + ': playbook.json already holds other authored content for this task; merge --replace to take the part\'s'); continue; }
      tasks.push(id);
    }
    merged.push(phase);
  }
  if (E.length) return { E, merged: [], tasks: [] };
  for (const phase of merged) { const part = read(dir, phase); Object.assign(pb.tasks, part.tasks); Object.assign(pb.deliverables, part.deliverables); }
  // What's next (PLAYBOOK-50) is written by the cross-phase reviewer beside the parts: next.json, a list; merge copies it in
  const nf = path.join(dir, '_internal', 'playbook', 'next.json'); if (fs.existsSync(nf)) { const nx = readJ(nf); if (Array.isArray(nx)) pb.next = nx; else return { E: ['next.json: a list of { title, text, first }'], merged: [], tasks: [] }; }
  const restamped = SK.restamp(pb, want);   // after a plan or methodology change, the methodology fields follow the new skeleton
  if (SK.recast(pb, scenarioOf(dir))) restamped.push('scenario.cast');   // people added to the scenario later
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(pb, null, 2) + '\n'); fs.renameSync(tmp, f);
  return { E, merged, tasks, restamped };
}

module.exports = { init, read, phases, withPart, check, merge, fileOf, DIR };
