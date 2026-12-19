'use strict';
/**
 * Implementation Playbook: the skeleton of playbook.json (docs/contracts/playbook.md section 3) from the plan's resolved scope.
 * Schema `playbook` v2. It writes the methodology fields (ids, phases, kinds, applicability, conditions, inputs, deliverable ids) and leaves every
 * authored field empty. Authors fill the authored fields; the methodology fields are checked against the methodology.
 *
 *   build(scope)   the skeleton object (scope: plan.js resolveScope() without errors)
 */
const { nameOf } = require('./plan.js');

const clean = s => String(s || '').replace(/\s*\[(DOC|PRACTICE|SME)\]/g, '').replace(/\s+/g, ' ').trim();
// "FF-D01 service scope, FF-D02 risks (final)." → { 'FF-D01': 'Service scope', … }
function titles(text, prefix) {
  // a title runs to the next deliverable id (a comma inside it stays: "users, user groups and user roles") and stops at a colon
  const out = {}, re = new RegExp('(' + prefix + '-D\\d{2})\\s+(.*?)(?=,?\\s*' + prefix + '-D\\d{2}|$)', 'g');
  for (const x of clean(text).matchAll(re)) {
    const t = x[2].split(':')[0].replace(/\(final\)/g, '').replace(/[\s,;.]+$/, '').trim();
    if (t) out[x[1]] = t.charAt(0).toUpperCase() + t.slice(1);
  }
  return out;
}
// the inputs a methodology states in words (anything left once the deliverable ids are removed), one per "; "
function external(text, prefix) {
  const s = clean(String(text || '').replace(new RegExp(prefix + '-D\\d{2}(\\s*\\(if available\\))?', 'g'), '')).replace(/^[\s,;.]+|[\s,;.]+$/g, '').replace(/\s*,\s*(,\s*)+/g, ', ');
  if (!s || /^(none|nothing)$/i.test(s)) return [];
  return s.split(/\s*;\s*/).map(x => x.replace(/^[\s,.]+|[\s,.]+$/g, '')).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1));
}

function build(sc) {
  const { m, request } = sc, P = m.meta.prefix;
  const ref = new RegExp('^(' + P + '-T\\d{2}) applies\\.?$');
  const label = c => {
    if (!c) return '';
    const n = nameOf(c), r = ref.exec(String(c).trim());
    if (r && m.tasks[r[1]]) return 'when "' + m.tasks[r[1]].title + '" is part of the implementation';
    return ids((m.conditions.has(n) ? m.conditions.get(n) : clean(c)).replace(/\.$/, ''));
  };
  // deliverable ids read as their names in the learner's text (exit criteria, Done when, conditions); task ids as their titles
  const names = {}; for (const t of Object.values(m.tasks)) Object.assign(names, titles(t.f.Deliverables, P));
  function ids(s) { return String(s).replace(new RegExp(P + '-D\\d{2}', 'g'), id => names[id] ? 'the ' + names[id].toLowerCase() : id).replace(new RegExp(P + '-T\\d{2}', 'g'), id => m.tasks[id] ? '"' + m.tasks[id].title + '"' : id); }
  const words = s => clean(s).replace(new RegExp(P + '-D\\d{2}', 'g'), id => names[id] ? names[id].toLowerCase() : id).replace(/\s*\(if produced\)/g, ' (when part of the implementation)').replace(/^./, c => c.toUpperCase());
  const pb = {
    schema_name: 'playbook', schema_version: '2', id: request.id, title: '', subtitle: '',
    methodology: { id: m.meta.id, version: m.meta.version, status: m.meta.status, title: m.meta.title },
    scenario: { organization: { name: '', kind: '', summary: '' }, problem: '', goal: '', example_label: '', cast: [] },
    phases: [], tasks: {}, deliverables: {} };
  for (const ph of Object.values(m.phases)) {
    pb.phases.push({ id: ph.id, title: ph.name, purpose: clean(ph.purpose), exit: words(ph.exit), applicable: sc.phases[ph.id], condition: label(ph.condition), tasks: ph.tasks.slice() });
    for (const id of ph.tasks) {
      const t = m.tasks[id], applicable = sc.tasks[id] !== 'not-applicable';
      pb.tasks[id] = { id, phase: ph.id, title: t.title, kind: t.kind, applicable, condition: label(t.condition),
        inputs: t.inputs.map(i => ({ deliverable: i.id, if_available: !!i.ifAvailable })), external: external(t.f.Inputs, P),
        deliverables: t.deliverables.map(d => d.id), when: '', objective: clean(t.objective), where: '', people: [], scene: { person: '', text: '' },
        steps: [], done: [words(t.done)].filter(Boolean), sources: [] };
      for (const d of t.deliverables) pb.deliverables[d.id] = { id: d.id, title: names[d.id] || d.id, task: id, final: !!d.final, blocks: [] };
    }
  }
  return pb;
}

// After a plan or methodology change (a new pinned version, a changed scope decision): copy the methodology fields of the
// new skeleton into authored content (pb: playbook.json, or a part with only some tasks). These fields are never authored,
// so nothing an author wrote changes. Returns what changed ("CDGC-T04.kind", "methodology"), [] when it was current.
const MF = ['id', 'phase', 'kind', 'applicable', 'condition', 'inputs', 'deliverables'];
function restamp(pb, want) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), out = [];
  if ('methodology' in pb && !same(pb.methodology, want.methodology)) { pb.methodology = want.methodology; out.push('methodology'); }
  if (Array.isArray(pb.phases)) for (const p of pb.phases) { const w = want.phases.find(x => x.id === p.id); if (!w) continue;
    for (const k of ['applicable', 'condition', 'tasks']) if (!same(p[k], w[k])) { p[k] = w[k]; out.push(p.id + '.' + k); } }
  for (const [id, t] of Object.entries(pb.tasks || {})) { const w = want.tasks[id]; if (!w) continue;
    for (const k of MF) if (!same(t[k], w[k])) { t[k] = w[k]; out.push(id + '.' + k); } }
  for (const [id, d] of Object.entries(pb.deliverables || {})) { const w = want.deliverables[id]; if (!w) continue;
    for (const k of ['task', 'final']) if (d[k] !== w[k]) { d[k] = w[k]; out.push(id + '.' + k); } }
  return out;
}

// the playbook's cast is derived from the scenario's people (never authored): kept current when people are added later
const castOf = sc => (sc.people || []).filter(p => p.cast !== false).map(p => ({ id: p.id, name: p.name, role: p.role }));
function recast(pb, sc) {
  if (!sc || !pb.scenario) return false;
  const want = castOf(sc); if (JSON.stringify(pb.scenario.cast || []) === JSON.stringify(want)) return false;
  pb.scenario.cast = want; return true;
}

module.exports = { build, titles, external, restamp, castOf, recast };
