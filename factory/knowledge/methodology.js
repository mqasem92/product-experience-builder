'use strict';
/**
 * Product Experience Builder: implementation methodologies (factory/standards/playbooks/METHODOLOGY.md).
 *
 * A methodology is editable Markdown, the single source of truth, in the installation only:
 *   knowledge/methodologies/<ecosystem>/<id>.md            the methodology (SME-governed: draft → in-review → approved)
 *   knowledge/methodologies/<ecosystem>/<id>.research.md   its supporting research (not approved, no status)
 * Read here, never copied into another format. Outside the engine fingerprint, like product concepts: a new or changed
 * methodology is data, never engine code. Nothing here names a product or an ecosystem.
 *
 *   list(root?)                every methodology file: [{ id, ecosystem, file, research }] (sorted by id)
 *   find(id, root?)            one of them, or null
 *   parse(text, file?)         the model: { meta, conditions, phases, order, tasks, retired, questions, words, problems }
 *                              retired: { tasks: { id: { title, line } }, deliverables: [id] } (METHODOLOGY-5: a removed task keeps
 *                              its id under a "#### <id> Title · retired" heading; its deliverables retire with it)
 *   load(id | file, root?)     parse() of a methodology by id or path
 *   check(model, opts?)        { E, W }: METHODOLOGY-1 to 9, 13 and 14, ids and markers. opts: { registry: ecosystems module,
 *                              research: text of the research file, file: path (id and ecosystem folder must match) }
 *   resolve(model, holds)      the journey for one scope: holds(condition text) → true|false for each conditional task or phase;
 *                              { tasks: { id: 'required'|'optional'|'not-applicable' }, E: [inputs that would break] } (PLAYBOOK-6, 7)
 *   scopes(model)              the scope simulation: all conditions true, all false, and each alone true or false; { E } lists
 *                              each required task that would lose an input. check() reports them as warnings: conditions written
 *                              in words may imply each other, which only the maintainer and SMEs can confirm
 *   logicalId(model)           "methodology:<id>@<version>" (what a playbook pins)
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js');

const ROOT = () => PATHS.methodologies();
const STATUS = ['draft', 'in-review', 'approved'];
const KINDS = { mandatory: 2, conditional: 1, optional: 0 };
const MARK = /\[(DOC|PRACTICE|SME)\]/;
const FIELDS = ['Objective', 'Condition', 'Inputs', 'After', 'Deliverables', 'Done when', 'Product touchpoints'];

function list(root = ROOT()) {
  if (!fs.existsSync(root)) return [];
  const out = [];
  for (const eco of fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()))
    for (const f of fs.readdirSync(path.join(root, eco.name)).filter(f => f.endsWith('.md') && !f.endsWith('.research.md'))) {
      const file = path.join(root, eco.name, f), research = file.replace(/\.md$/, '.research.md');
      out.push({ id: f.replace(/\.md$/, ''), ecosystem: eco.name, file, research: fs.existsSync(research) ? research : null });
    }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}
const find = (id, root) => list(root).find(m => m.id === id) || null;

// ---- parsing: the Markdown as written (METHODOLOGY-6); problems of form are kept for check() ----
function parse(text, file = null) {
  text = String(text).replace(/\r\n?/g, '\n');
  const lines = text.split('\n'), problems = [];
  const meta = {}, fm = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!fm) problems.push('front matter missing');
  else for (const l of fm[1].split('\n')) { const m = /^(\w+):\s*(.*)$/.exec(l); if (m) meta[m[1]] = m[2].trim(); }
  meta.products = String(meta.products || '').replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean);
  const P = /^[A-Z][A-Z0-9]*$/.test(meta.prefix || '') ? meta.prefix : '[A-Z][A-Z0-9]*';

  const sec = {}; let cur = null;
  lines.forEach((l, i) => { const m = /^## (\d+)\. /.exec(l); if (m) cur = +m[1]; if (cur) (sec[cur] = sec[cur] || []).push([l, i + 1]); });

  const conditions = new Map();   // section 1: - `NAME` text
  for (const [l] of sec[1] || []) { const m = /^\s*-\s+`([A-Z][A-Z0-9-]*)`\s+(\S.*)$/.exec(l); if (m) conditions.set(m[1], m[2].trim()); }

  const phases = {}, order = [];
  for (const [l] of sec[3] || []) {
    const m = new RegExp('^\\|\\s*(' + P + '-P\\d+)\\s*\\|([^|]*)\\|([^|]*)\\|([^|]*)\\|').exec(l);
    if (m) { phases[m[1]] = { id: m[1], name: m[2].trim(), purpose: m[3].trim(), exit: m[4].trim(), condition: null, tasks: [] }; order.push(m[1]); }
  }

  const tasks = {}, retired = { tasks: {}, deliverables: [] }; let phase = null, t = null, inAct = false;
  for (const [l, n] of sec[4] || []) {
    let m;
    if ((m = new RegExp('^### (' + P + '-P\\d+)\\b').exec(l))) { phase = m[1]; if (!phases[phase]) problems.push('line ' + n + ': phase ' + phase + ' is not in the section 3 table'); t = null; continue; }
    if ((m = new RegExp('^#### (' + P + '-T\\d{2}) (.+?)\\s*·\\s*(mandatory|conditional|optional)\\s*$').exec(l))) {
      if (tasks[m[1]]) problems.push('line ' + n + ': task ' + m[1] + ' is defined twice');
      t = tasks[m[1]] = { id: m[1], title: m[2].trim(), kind: m[3], phase, line: n, f: {}, activities: [] }; inAct = false;
      if (phases[phase]) phases[phase].tasks.push(m[1]);
      continue;
    }
    if ((m = new RegExp('^#### (' + P + '-T\\d{2}) (.+?)\\s*·\\s*retired\\s*$').exec(l))) {
      if (tasks[m[1]] || retired.tasks[m[1]]) problems.push('line ' + n + ': task ' + m[1] + ' is defined twice');
      retired.tasks[m[1]] = { id: m[1], title: m[2].trim(), line: n, f: {} }; t = null; inAct = false;
      const rt = retired.tasks[m[1]]; t = { f: rt.f, activities: [], retired: true };
      continue;
    }
    if (/^####/.test(l)) { problems.push('line ' + n + ': task heading not in the form "#### ' + (meta.prefix || '<PREFIX>') + '-Tnn Title · mandatory|conditional|optional"'); t = null; continue; }
    if (!t && phase && phases[phase] && (m = /^Condition:\s*(.+)$/.exec(l))) { phases[phase].condition = m[1].trim(); continue; }
    if (!t) continue;
    if ((m = new RegExp('^(' + FIELDS.join('|') + '):\\s*(.*)$').exec(l))) { t.f[m[1]] = m[2].trim(); inAct = false; continue; }
    if (/^Activities:/.test(l)) { inAct = true; continue; }
    if (inAct && (m = /^\s*-\s+(.*)$/.exec(l))) { const x = m[1].trim(), opt = /^Optional:\s*/i.test(x); t.activities.push({ text: x.replace(/^Optional:\s*/i, ''), optional: opt, markers: [...x.matchAll(/\[(DOC|PRACTICE|SME)\]/g)].map(k => k[1]) }); }
  }

  // structured fields
  const idsIn = (s, k) => [...String(s || '').matchAll(new RegExp(P + '-' + k + '\\d+', 'g'))].map(m => m[0]);
  for (const r of Object.values(retired.tasks)) { r.deliverables = idsIn(r.f.Deliverables, 'D'); retired.deliverables.push(...r.deliverables); delete r.f; }
  for (const x of Object.values(tasks)) {
    x.objective = x.f.Objective || null; x.condition = x.f.Condition || null; x.done = x.f['Done when'] || null;
    x.touchpoints = String(x.f['Product touchpoints'] || '').split(/;\s*/).map(s => s.trim().replace(/\.$/, '')).filter(Boolean);
    x.inputs = [...String(x.f.Inputs || '').matchAll(new RegExp('(' + P + '-D\\d{2})(\\s*\\(if available\\))?', 'g'))].map(m => ({ id: m[1], ifAvailable: !!m[2] }));
    x.after = idsIn(x.f.After, 'T');
    const fin = /\(final\)/.test(x.f.Deliverables || '');
    x.deliverables = idsIn(x.f.Deliverables, 'D').map(id => ({ id, final: fin }));
  }
  const questions = (sec[6] || []).filter(([l]) => /^\s*(\d+\.|-\s+\*\*Q\d+)/.test(l)).length;
  const words = text.replace(/^---[\s\S]*?---/, '').replace(new RegExp(P + '-[PTD]\\d+', 'g'), '').split(/\s+/).filter(w => /[A-Za-z]/.test(w) && !/^\[(DOC|PRACTICE|SME)\]/.test(w)).length;
  return { file, meta, sections: Object.keys(sec).map(Number), conditions, phases, order, tasks, retired, questions, words, problems, text };
}

function load(idOrFile, root) {
  const f = fs.existsSync(String(idOrFile)) ? String(idOrFile) : (find(idOrFile, root) || {}).file;
  if (!f) return null;
  return parse(fs.readFileSync(f, 'utf8'), f);
}

// ---- check ----
function check(m, { registry = null, research = null, file = m.file } = {}) {
  const E = [...m.problems], W = [], { meta, phases, order, tasks } = m, ids = Object.keys(tasks);
  for (const k of ['id', 'title', 'ecosystem', 'prefix', 'version', 'status']) if (!meta[k]) E.push('front matter: ' + k + ' missing');
  if (!meta.products.length) E.push('front matter: products missing (METHODOLOGY-2)');
  if (meta.prefix && !/^[A-Z][A-Z0-9]*$/.test(meta.prefix)) E.push('front matter: prefix "' + meta.prefix + '" (capital letters and digits)');
  if (meta.version && !/^\d+\.\d+$/.test(meta.version)) E.push('front matter: version "' + meta.version + '" (major.minor, METHODOLOGY-4)');
  if (meta.status && !STATUS.includes(meta.status)) E.push('front matter: status "' + meta.status + '" (draft, in-review or approved; METHODOLOGY-3)');
  if (meta.status === 'approved' && (!meta.approved_by || !/^\d{4}-\d{2}-\d{2}$/.test(meta.approved_on || ''))) E.push('approved without approved_by and approved_on (YYYY-MM-DD): only SMEs approve, and the maintainer records it (METHODOLOGY-3)');
  if (meta.status && meta.status !== 'approved' && (meta.approved_by || meta.approved_on)) W.push('approved_by/approved_on are set, but the status is ' + meta.status);
  if (file) {
    const base = path.basename(file).replace(/\.md$/, ''), eco = path.basename(path.dirname(file));
    if (meta.id && base !== meta.id) E.push('the file is ' + base + '.md but the id is ' + meta.id + ' (METHODOLOGY-1)');
    if (meta.ecosystem && eco !== meta.ecosystem) E.push('the file is in ' + eco + '/ but the ecosystem is ' + meta.ecosystem + ' (METHODOLOGY-1)');
  }
  if (registry && meta.ecosystem) {
    if (!registry.get(meta.ecosystem)) E.push('ecosystem ' + meta.ecosystem + ' is not registered (knowledge/ecosystems.json)');
    else for (const p of meta.products) { const e = registry.ofProduct(p); if (!e || e.id !== meta.ecosystem) E.push('product ' + p + ' is not a registered service of ' + meta.ecosystem + ' (METHODOLOGY-2)'); }
  }
  for (const n of [1, 2, 3, 4, 5, 6, 7]) if (!m.sections.includes(n)) E.push('section ' + n + ' missing');
  if (!order.length) E.push('section 3: no phase rows');
  if (!ids.length) E.push('section 4: no tasks');

  const named = c => [...String(c || '').matchAll(/`([A-Z][A-Z0-9-]*)`/g)].map(x => x[1]);
  for (const p of order) for (const c of named(phases[p].condition)) if (!m.conditions.has(c)) E.push(p + ': condition ' + c + ' is not defined in section 1 (METHODOLOGY-13)');

  const producer = {}, finals = new Set();
  for (const t of Object.values(tasks)) {
    for (const k of ['Objective', 'Inputs', 'Deliverables', 'Done when']) if (!t.f[k]) E.push(t.id + ': ' + k + ' missing (METHODOLOGY-6)');
    if (t.kind === 'conditional' && !t.condition) E.push(t.id + ': a conditional task without Condition (METHODOLOGY-6)');
    if (t.kind !== 'conditional' && t.condition) W.push(t.id + ': Condition on a ' + t.kind + ' task');
    for (const c of named(t.condition)) if (!m.conditions.has(c)) E.push(t.id + ': condition ' + c + ' is not defined in section 1 (METHODOLOGY-13)');
    if (t.activities.length < 3 || t.activities.length > 5) W.push(t.id + ': ' + t.activities.length + ' activities (3 to 5 expected)');
    for (const a of t.activities) if (!a.markers.length) E.push(t.id + ': activity without a basis marker (METHODOLOGY-7): ' + a.text.slice(0, 70));
    if (t.activities.length && t.activities.every(a => a.optional)) E.push(t.id + ': every activity is optional; at least one is not (METHODOLOGY-14)');
    if (t.done && !MARK.test(t.done)) E.push(t.id + ': Done when without a basis marker (METHODOLOGY-7)');
    if (t.done && /\boptional\b/i.test(t.done)) W.push(t.id + ': Done when mentions optional work; it never depends on an optional activity (METHODOLOGY-14)');
    if (!t.deliverables.length) E.push(t.id + ': no deliverable id (METHODOLOGY-6)');
    for (const d of t.deliverables) { if (producer[d.id]) E.push(d.id + ': produced by ' + producer[d.id] + ' and ' + t.id + ' (METHODOLOGY-9)'); producer[d.id] = t.id; if (d.final) finals.add(d.id); }
    if (!t.phase) E.push(t.id + ': outside a phase');
  }
  const pIndex = id => order.indexOf(tasks[id] ? tasks[id].phase : id);
  const condPhase = id => !!(phases[tasks[id].phase] || {}).condition;
  // a task's strength as another task sees it: a task of a conditional phase is at most conditional outside its phase
  const eff = (id, from) => Math.min(KINDS[tasks[id].kind], condPhase(id) && tasks[from].phase !== tasks[id].phase ? 1 : 2);

  const consumed = new Set(), deps = {};
  for (const t of Object.values(tasks)) {
    deps[t.id] = new Set();
    for (const i of t.inputs) {
      consumed.add(i.id);
      const p = producer[i.id];
      if (!p) { E.push(t.id + ': input ' + i.id + ' has no producer (METHODOLOGY-9)'); continue; }
      if (p === t.id) { E.push(t.id + ': consumes its own deliverable ' + i.id); continue; }
      deps[t.id].add(p);
      if (pIndex(p) > pIndex(t.id)) E.push(t.id + ': input ' + i.id + ' comes from a later phase (' + p + ')');
      if (eff(p, t.id) < eff(t.id, p) && !i.ifAvailable) E.push(t.id + ' (' + t.kind + ') needs ' + i.id + ' from ' + p + ' (' + tasks[p].kind + (condPhase(p) ? ', conditional phase' : '') + ') without "(if available)": skipping ' + p + ' or its not applying would break it (METHODOLOGY-9)');
    }
    for (const a of t.after) {
      if (!tasks[a]) E.push(t.id + ': After names unknown ' + a);
      else { deps[t.id].add(a); if (KINDS[tasks[a].kind] < KINDS[t.kind]) W.push(t.id + ': ordered after the ' + tasks[a].kind + ' ' + a + '; harmless when it is skipped, but check the intent'); }
    }
  }
  for (const d of Object.keys(producer)) if (!consumed.has(d) && !finals.has(d)) W.push(d + ' (' + producer[d] + '): never used and not marked (final)');
  // retired ids are never reused, and nothing still needs a retired deliverable (METHODOLOGY-5)
  const rt = m.retired || { tasks: {}, deliverables: [] };
  for (const d of rt.deliverables) { if (producer[d]) E.push(d + ': retired, but ' + producer[d] + ' produces it (ids are never reused; METHODOLOGY-5)'); }
  for (const t of Object.values(tasks)) for (const i of t.inputs) if (rt.deliverables.includes(i.id)) E.push(t.id + ': input ' + i.id + ' is retired (METHODOLOGY-5)');
  for (const t of Object.values(tasks)) for (const a of t.after) if (rt.tasks[a]) E.push(t.id + ': After names the retired task ' + a + ' (METHODOLOGY-5)');
  for (const pid of order) for (const x of String(phases[pid].exit).matchAll(new RegExp(meta.prefix + '-D\\d{2}', 'g'))) if (rt.deliverables.includes(x[0])) E.push(pid + ' exit criteria name the retired ' + x[0] + ' (METHODOLOGY-5)');

  const state = {};
  const visit = (id, trail) => { if (state[id] === 1) { E.push('dependency cycle: ' + [...trail, id].join(' → ') + ' (METHODOLOGY-9)'); return; } if (state[id]) return; state[id] = 1; for (const d of deps[id] || []) visit(d, [...trail, id]); state[id] = 2; };
  ids.forEach(id => visit(id, []));

  for (const pid of order) {
    for (const seg of phases[pid].exit.split(';')) {
      const ifp = /\(if produced\)/.test(seg);
      for (const x of seg.matchAll(new RegExp(meta.prefix + '-D\\d{2}', 'g'))) {
        const p = producer[x[0]];
        if (!p) E.push(pid + ' exit criteria: ' + x[0] + ' has no producer');
        else if (!ifp && (tasks[p].kind !== 'mandatory' || (condPhase(p) && tasks[p].phase !== pid))) E.push(pid + ' exit criteria require ' + x[0] + ' from the ' + tasks[p].kind + ' ' + p + ': mark it "(if produced)" (METHODOLOGY-9)');
      }
    }
    if (!phases[pid].tasks.length) E.push(pid + ': no tasks');
    else if (!phases[pid].condition && !phases[pid].tasks.some(id => tasks[id].kind === 'mandatory')) W.push(pid + ': no mandatory task (when the whole phase depends on scope, give it a Condition: line; METHODOLOGY-13)');
  }
  const sme = (m.text.match(/\[SME\]/g) || []).length;
  if (sme && !m.questions) E.push(sme + ' [SME] markers but no questions in section 6 (METHODOLOGY-7)');
  if (!E.length) W.push(...scopes(m).E);   // verbal conditions may imply each other: the maintainer and SMEs confirm

  if (research == null) W.push('no research file ' + (meta.id || '<id>') + '.research.md (METHODOLOGY-1)');
  else { const unknown = [...new Set([...String(research).matchAll(new RegExp('\\b' + meta.prefix + '-T\\d{2}\\b', 'g'))].map(x => x[0]))].filter(x => !tasks[x] && !(m.retired && m.retired.tasks[x])); if (unknown.length) W.push('the research file names unknown tasks: ' + unknown.join(', ')); }
  return { E, W };
}

// ---- scope: the journey for one set of conditions (PLAYBOOK-6, 7) ----
// a condition that only names another task ("CDGC-T12 applies") is that task's applicability, not a condition of its own
const taskRef = (m, c) => { const x = new RegExp('^(' + m.meta.prefix + '-T\\d{2}) applies\\.?$').exec(String(c || '').trim()); return x && m.tasks[x[1]] ? x[1] : null; };
function resolve(m, holds) {
  const { tasks, phases } = m, out = {}, E = [], memo = {};
  const cond = c => taskRef(m, c) ? applies(taskRef(m, c)) : holds(c);
  function applies(id) {
    if (id in memo) return memo[id];
    memo[id] = false;   // a cycle of references never applies
    const t = tasks[id], ph = phases[t.phase] || {};
    return (memo[id] = (!ph.condition || cond(ph.condition)) && (t.kind !== 'conditional' || cond(t.condition)));
  }
  for (const t of Object.values(tasks)) out[t.id] = !applies(t.id) ? 'not-applicable' : t.kind === 'optional' ? 'optional' : 'required';
  const producer = {}; for (const t of Object.values(tasks)) for (const d of t.deliverables) producer[d.id] = t.id;
  for (const t of Object.values(tasks)) if (out[t.id] === 'required')
    for (const i of t.inputs) {
      const p = producer[i.id];
      if (p && out[p] !== 'required' && !i.ifAvailable) E.push(t.id + ' needs ' + i.id + ' from ' + p + ', which ' + (out[p] === 'optional' ? 'may be skipped' : 'does not apply in a scope where ' + t.id + ' applies') + ': confirm that the condition of ' + t.id + ' implies that of ' + p + ', or mark the input "(if available)" (METHODOLOGY-9)');
    }
  return { tasks: out, E };
}
function scopes(m) {
  const all = [...new Set([...Object.values(m.phases).map(p => p.condition), ...Object.values(m.tasks).map(t => t.condition)].filter(c => c && !taskRef(m, c)))];
  const E = new Set(), runs = [() => true, () => false, ...all.map(c => x => x !== c), ...all.map(c => x => x === c)];
  for (const holds of runs) for (const e of resolve(m, holds).E) E.add(e);
  return { E: [...E] };
}
const logicalId = m => 'methodology:' + m.meta.id + '@' + m.meta.version;

module.exports = { ROOT, list, find, parse, load, check, resolve, scopes, logicalId, STATUS, KINDS };
