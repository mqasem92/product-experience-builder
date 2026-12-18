'use strict';
/**
 * Implementation Playbook: validation of playbook.json against its methodology and the contract (docs/contracts/playbook.md).
 *
 *   validate(pb, scope)   { E, W, stats }   scope: plan.js resolveScope() without errors
 *
 * Errors stop the build. The methodology fields must equal the skeleton the plan gives (they are never edited by hand);
 * the authored fields must be complete for every applicable task (PLAYBOOK-3, PLAYBOOK-6, PLAYBOOK-11).
 */
const SK = require('./skeleton.js');

const KINDS = ['guidance', 'product', 'technical'], BLOCKS = ['fields', 'table', 'list', 'text'];
const str = v => typeof v === 'string' && v.trim().length > 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function validate(pb, sc) {
  const E = [], W = [], want = SK.build(sc);
  if (!pb || pb.schema_name !== 'playbook' || String(pb.schema_version) !== '1') return { E: ['playbook.json: schema must be playbook v1'], W };
  if (pb.id !== want.id) E.push('id "' + pb.id + '" differs from the plan ("' + want.id + '")');
  if (!same(pb.methodology, want.methodology)) E.push('methodology: must be ' + JSON.stringify(want.methodology) + ' (from the installed methodology)');
  for (const k of ['title', 'subtitle']) if (!str(pb[k])) E.push(k + ' is empty');
  // scenario (PLAYBOOK-11: the example label names whose example the content is)
  const sn = pb.scenario || {}, cast = new Set();
  if (!str((sn.organization || {}).name)) E.push('scenario.organization.name is empty');
  for (const k of ['problem', 'goal', 'example_label']) if (!str(sn[k])) E.push('scenario.' + k + ' is empty');
  for (const c of sn.cast || []) { if (!str(c.id) || !str(c.name) || !str(c.role)) E.push('scenario.cast: every person needs id, name and role'); if (cast.has(c.id)) E.push('scenario.cast: ' + c.id + ' twice'); cast.add(c.id); }
  // methodology fields
  const pick = p => ({ id: p.id, applicable: p.applicable, condition: p.condition, tasks: p.tasks });
  if (!same((pb.phases || []).map(pick), want.phases.map(pick))) E.push('phases: ids, order, applicability, conditions or tasks differ from the methodology and the plan (rebuild the skeleton fields)');
  for (const p of pb.phases || []) { if (!str(p.title)) E.push(p.id + ': title is empty'); if (p.applicable && !str(p.purpose)) E.push(p.id + ': purpose is empty'); }
  const MF = ['id', 'phase', 'kind', 'applicable', 'condition', 'inputs', 'deliverables'];
  const tasks = pb.tasks || {}, dels = pb.deliverables || {}, steps = new Set();
  for (const id of Object.keys(tasks)) if (!want.tasks[id]) E.push(id + ': not a task of the methodology');
  let nSteps = 0, nApplicable = 0;
  for (const [id, w] of Object.entries(want.tasks)) {
    const t = tasks[id];
    if (!t) { E.push(id + ': missing'); continue; }
    for (const k of MF) if (!same(t[k], w[k])) E.push(id + '.' + k + ': must be ' + JSON.stringify(w[k]) + ' (methodology field)');
    if (!str(t.title)) E.push(id + ': title is empty');
    if (!str(t.objective)) E.push(id + ': objective is empty');
    if (t.kind !== 'mandatory' && !str(t.when)) E.push(id + ': "when" is empty: a ' + t.kind + ' task says when and why it is needed (PLAYBOOK-6)');
    if (!Array.isArray(t.external)) E.push(id + '.external: must be a list');
    if (!t.applicable) { if ((t.steps || []).length) E.push(id + ': not applicable in this scope, so it has no steps'); continue; }
    nApplicable++;
    for (const p of t.people || []) if (!cast.has(p)) E.push(id + ': person ' + p + ' is not in the cast');
    if (t.scene && t.scene.person && !cast.has(t.scene.person)) E.push(id + ': scene person ' + t.scene.person + ' is not in the cast');
    if (!Array.isArray(t.done) || !t.done.some(str)) E.push(id + ': "done" needs at least one observable condition');
    const st = t.steps || [];
    if (st.length < 2 || st.length > 6) E.push(id + ': ' + st.length + ' steps; an applicable task has 2 to 6 (PLAYBOOK-3)');
    if (st.length && st.every(s => s.optional)) E.push(id + ': every step is optional; at least one is not (METHODOLOGY-14)');
    st.forEach((s, i) => {
      nSteps++;
      const sid = id + '.s' + (i + 1);
      if (s.id !== sid) E.push(id + ' step ' + (i + 1) + ': id must be ' + sid);
      if (steps.has(s.id)) E.push(s.id + ': id twice'); steps.add(s.id);
      if (!str(s.title)) E.push(sid + ': title is empty');
      if (!KINDS.includes(s.kind)) E.push(sid + ': kind must be one of ' + KINDS.join(', '));
      if (!str(s.instruction)) E.push(sid + ': instruction is empty');
      for (const k of ['actions', 'alternatives', 'troubleshoot']) if (s[k] !== undefined && !Array.isArray(s[k])) E.push(sid + '.' + k + ': must be a list');
      for (const a of s.alternatives || []) if (!str(a.title) || !str(a.text)) E.push(sid + ': every alternative needs a title and a text');
      for (const x of s.troubleshoot || []) if (!str(x.problem) || !str(x.fix)) E.push(sid + ': every troubleshooting entry needs a problem and a fix');
      if (/<[a-z/][^>]*>/i.test(JSON.stringify(s))) W.push(sid + ': contains HTML; only **bold** and `code` are rendered, the rest shows as text');
    });
    if (!st.some(s => str(s.verify)) && !t.done.length) W.push(id + ': no step says how to verify the result (PLAYBOOK-3)');
  }
  // deliverables: typed blocks; every element names a step of its producing task
  for (const id of Object.keys(dels)) if (!want.deliverables[id]) E.push(id + ': not a deliverable of the methodology');
  for (const [id, w] of Object.entries(want.deliverables)) {
    const d = dels[id];
    if (!d) { E.push(id + ': deliverable missing'); continue; }
    if (d.task !== w.task || d.final !== w.final) E.push(id + ': task and final must be ' + w.task + ', ' + w.final + ' (methodology fields)');
    if (!str(d.title)) E.push(id + ': title is empty');
    const t = tasks[w.task]; if (!t || !t.applicable) continue;
    const own = new Set((t.steps || []).map(s => s.id)), used = new Set();
    if (!(d.blocks || []).length) { E.push(id + ': no blocks; an applicable task shows its outcome'); continue; }
    const el = (x, where) => { if (!own.has(x.step)) E.push(id + ' ' + where + ': step "' + x.step + '" is not a step of ' + w.task); else used.add(x.step); };
    d.blocks.forEach((b, bi) => {
      const where = 'block ' + (bi + 1);
      if (!BLOCKS.includes(b.type)) { E.push(id + ' ' + where + ': type must be one of ' + BLOCKS.join(', ')); return; }
      if (b.type === 'fields') for (const x of b.items || []) { if (!str(x.label)) E.push(id + ' ' + where + ': a field needs a label'); el(x, where); }
      if (b.type === 'list') for (const x of b.items || []) { if (!str(x.text)) E.push(id + ' ' + where + ': a list item needs text'); el(x, where); }
      if (b.type === 'text') { if (!str(b.text)) E.push(id + ' ' + where + ': text is empty'); el(b, where); }
      if (b.type === 'table') {
        const n = (b.columns || []).length; if (!n) E.push(id + ' ' + where + ': a table needs columns');
        for (const r of b.rows || []) { if ((r.cells || []).length !== n) E.push(id + ' ' + where + ': a row has ' + (r.cells || []).length + ' cells for ' + n + ' columns'); el(r, where); }
      }
      if (['fields', 'list', 'table'].includes(b.type) && !(b.items || b.rows || []).length) E.push(id + ' ' + where + ': empty');
    });
    for (const s of own) if (!used.has(s) && !Object.values(dels).some(o => o.task === w.task && o !== d && JSON.stringify(o.blocks).includes('"' + s + '"'))) W.push(s + ': adds nothing to ' + w.task + '\'s outcome (contract section 3)');
  }
  return { E, W, stats: { phases: (pb.phases || []).length, tasks: Object.keys(tasks).length, applicable: nApplicable, steps: nSteps, deliverables: Object.keys(dels).length } };
}

module.exports = { validate, KINDS, BLOCKS };
