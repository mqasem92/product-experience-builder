'use strict';
/**
 * Implementation Playbook: the plan (request.json) and its resolved scope (docs/contracts/playbook.md section 2).
 *
 *   load(dir)              { file, request } or null
 *   resolveScope(dir)      { request, m (the methodology), tasks: { id: 'required'|'optional'|'not-applicable' },
 *                            phases: { id: true|false }, E, W }
 *
 * Resolved scope validation (PLAYBOOK-10, requirement R1): every input of a required task needs a producer that is required
 * in this scope, an "(if available)" marking, or an external source the plan names (request.external_sources). Anything else
 * is an error: the plan stops. The methodology check's scope warnings (METHODOLOGY-9) are what this settles for one scope.
 */
const fs = require('fs'), path = require('path');
const MD = require('../knowledge/methodology.js');

const fileOf = dir => path.join(dir, '_internal', 'playbook', 'request.json');
function load(dir) {
  const f = fileOf(dir);
  if (!fs.existsSync(f)) return null;
  return { file: f, request: JSON.parse(fs.readFileSync(f, 'utf8')) };
}
// the conditions a scope must decide: named conditions by name, conditions in words by their text; task references follow their task
const nameOf = c => { const x = /^`([A-Z][A-Z0-9_]*)`\.?$/.exec(String(c).trim()); return x ? x[1] : String(c).trim(); };
function conditionsOf(m) {
  const out = new Set();
  for (const c of [...Object.values(m.phases).map(p => p.condition), ...Object.values(m.tasks).map(t => t.condition)])
    if (c && !new RegExp('^' + m.meta.prefix + '-T\\d{2} applies\\.?$').test(String(c).trim())) out.add(nameOf(c));
  return [...out];
}

function resolveScope(dir) {
  const E = [], W = [], got = load(dir);
  if (!got) return { E: ['no plan: ' + fileOf(dir) + ' is missing'], W };
  const q = got.request;
  if (q.schema_name !== 'playbook-request' || String(q.schema_version) !== '1') E.push('request.json: schema must be playbook-request v1');
  const pin = /^([a-z0-9-]+)@(\d+\.\d+)$/.exec(q.methodology || '');
  if (!pin) return { request: q, E: E.concat('request.json: "methodology" must be <id>@<major.minor>'), W };
  const root = q.methodology_root ? path.resolve(path.dirname(got.file), q.methodology_root) : undefined;
  const m = MD.load(pin[1], root);
  if (!m) return { request: q, E: E.concat('methodology ' + pin[1] + ' is not installed (factory.js methodology list)'), W };
  if (m.meta.version !== pin[2]) E.push('the plan pins ' + pin[1] + '@' + pin[2] + ' but the installed version is ' + m.meta.version + ': update the plan');
  const scope = q.scope || {}, conds = conditionsOf(m);
  for (const c of conds) if (typeof scope[c] !== 'boolean') E.push('scope: no decision (true or false) for the condition "' + c + '"');
  for (const k of Object.keys(scope)) if (!conds.includes(k)) W.push('scope: "' + k + '" is not a condition of ' + m.meta.id);
  if (E.length) return { request: q, m, E, W };
  const r = MD.resolve(m, c => scope[nameOf(c)] === true);
  // PLAYBOOK-10: inputs of required tasks
  const producer = {}; for (const t of Object.values(m.tasks)) for (const d of t.deliverables) producer[d.id] = t.id;
  const ext = q.external_sources || {};
  for (const t of Object.values(m.tasks)) {
    if (r.tasks[t.id] !== 'required') continue;
    for (const i of t.inputs) {
      const p = producer[i.id];
      if (i.ifAvailable || (p && r.tasks[p] === 'required')) continue;
      if (typeof ext[i.id] === 'string' && ext[i.id].trim()) continue;
      E.push(t.id + ' is required in this scope but its input ' + i.id + ' comes from ' + (p ? p + ', which is ' + r.tasks[p] : 'no task') +
        ': name an external source for it in request.json external_sources, or change the scope (PLAYBOOK-10)');
    }
  }
  for (const k of Object.keys(ext)) if (!producer[k]) W.push('external_sources: ' + k + ' is not a deliverable of ' + m.meta.id);
  const phases = {}; for (const p of Object.values(m.phases)) phases[p.id] = !p.condition || scope[nameOf(p.condition)] === true;
  return { request: q, file: got.file, m, tasks: r.tasks, phases, E, W };
}

// an approval names the methodology, scope and practice it was given for (factory.js approve): what differs now, or null.
// Approvals recorded before these fields existed name nothing and are not judged.
function staleApproval(q) {
  const a = q.approval; if (!a || !a.approved) return null;
  const same = (x, y) => JSON.stringify(sorted(x)) === JSON.stringify(sorted(y));
  const out = [];
  if (a.methodology != null && a.methodology !== q.methodology) out.push('methodology ' + a.methodology + ', now ' + q.methodology);
  if (a.scope != null && !same(a.scope, q.scope || {})) out.push('its scope decisions changed');
  if (a.practice != null && !same(a.practice, q.practice)) out.push('its practice guides changed');
  return out.length ? out.join('; ') : null;
}
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;

module.exports = { load, resolveScope, conditionsOf, nameOf, fileOf, staleApproval };
