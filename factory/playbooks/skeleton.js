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
  const out = {}, re = new RegExp('(' + prefix + '-D\\d{2})\\s+([^,;.(]+)', 'g');
  for (const x of String(text || '').matchAll(re)) { const t = x[2].trim(); out[x[1]] = t.charAt(0).toUpperCase() + t.slice(1); }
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
    return (m.conditions.has(n) ? m.conditions.get(n) : clean(c)).replace(/\.$/, '');
  };
  // deliverable ids read as their names in the learner's text (exit criteria, Done when)
  const names = {}; for (const t of Object.values(m.tasks)) Object.assign(names, titles(t.f.Deliverables, P));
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

module.exports = { build, titles, external };
