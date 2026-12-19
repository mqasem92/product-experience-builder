'use strict';
/**
 * Implementation Playbook: the shared scenario (docs/contracts/playbook.md section 7; factory/standards/playbooks/CREATION.md).
 * _internal/playbook/scenario.json (schema `playbook-scenario` v1) is decided by one mind before parallel authors start: the
 * worked example's organization, people, technology landscape, named records (systems, schemas, tables, domains, terms …),
 * deliverable contracts (the key values a deliverable fixes, so that later phases can use them before it is written), the
 * scenario's decisions, the environment ledger (every platform object the journey needs and the task that creates it) and the
 * connector-specific knowledge queries. It is author-facing: never shown in the page.
 *
 *   load(dir)                     the scenario object, or null when the playbook has none
 *   check(sc, scope, ctx)         { E, W }: structure, ids, references to tasks and deliverables, customer names (ctx.forms)
 *   names(sc)                     every name the scenario fixes: [{ name, id, type }]
 *   fileOf(dir)
 */
const fs = require('fs'), path = require('path');
const INSPIRED = require('../content/inspired.js');

const fileOf = dir => path.join(dir, '_internal', 'playbook', 'scenario.json');
const str = v => typeof v === 'string' && v.trim().length > 0;
const ID = /^[a-z0-9][a-z0-9-]*$/;
const BASIS = ['sourced', 'told', 'assumed', 'synthetic'];
const HOSTING = ['on-premises', 'cloud', 'saas', 'hybrid'];

function load(dir) {
  const f = fileOf(dir);
  if (!fs.existsSync(f)) return null;
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

function names(sc) {
  const out = [];
  const add = (name, id, type) => { if (str(name)) out.push({ name: String(name).trim(), id, type }); };
  for (const l of sc.landscape || []) { add(l.name, l.id, 'system'); for (const a of l.aliases || []) add(a, l.id, 'system'); }
  for (const r of sc.records || []) { add(r.name, r.id, r.type); for (const a of r.aliases || []) add(a, r.id, r.type); }
  for (const p of sc.people || []) add(p.name, p.id, 'person');
  return out;
}

// every string of a value (keys starting with "_" included: the scenario is internal, but customer names never belong in it)
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(x => strings(x, out)); else if (v && typeof v === 'object') Object.values(v).forEach(x => strings(x, out)); return out; };

// The access model (optional): who holds which user role through which group, what each stakeholder role needs and covers, and
// every stakeholder assignment the playbook makes. Parallel authors cannot see each other's assignments: one model, checked here.
//   access: { groups: [{ name, role, members: [person id] }], stakeholder_roles: [{ name, user_role, asset_types: [...] }],
//             assignments: [{ asset, type, role: <stakeholder role>, person: <person id>, task? }] }
function access(sc, ids) {
  const a = sc.access; if (a == null) return [];
  const E = [], people = new Set((sc.people || []).map(p => p.id));
  if (!Array.isArray(a.groups) || !Array.isArray(a.stakeholder_roles) || !Array.isArray(a.assignments)) return ['scenario.access: groups, stakeholder_roles and assignments (lists)'];
  const held = new Map();   // person → user roles held through groups
  for (const g of a.groups) {
    if (!str(g.name) || !str(g.role) || !Array.isArray(g.members)) { E.push('scenario.access.groups: every group has name, role and members'); continue; }
    for (const m of g.members) { if (!people.has(m)) E.push('scenario.access.groups ' + g.name + ': member ' + m + ' is not a person of the scenario'); else (held.get(m) || held.set(m, new Set()).get(m)).add(g.role); }
  }
  const roles = new Map();
  for (const r of a.stakeholder_roles) { if (!str(r.name) || !str(r.user_role) || !Array.isArray(r.asset_types)) E.push('scenario.access.stakeholder_roles: every role has name, user_role and asset_types'); else roles.set(r.name, r); }
  for (const x of a.assignments) {
    const at = 'scenario.access.assignments ' + (x.asset || '?') + ' (' + (x.role || '?') + ')';
    const r = roles.get(x.role);
    if (!str(x.asset) || !str(x.type)) { E.push(at + ': asset and type'); continue; }
    if (!r) { E.push(at + ': ' + x.role + ' is not a stakeholder role of the access model'); continue; }
    if (!r.asset_types.includes(x.type)) E.push(at + ': the stakeholder role ' + r.name + ' does not cover the asset type ' + x.type + ' (add it to its asset_types)');
    if (!people.has(x.person)) E.push(at + ': ' + x.person + ' is not a person of the scenario');
    else if (!(held.get(x.person) || new Set()).has(r.user_role)) E.push(at + ': ' + x.person + ' does not hold the user role ' + r.user_role + ' behind ' + r.name + ' (put them in a group with that role, or name someone who holds it)');
  }
  return E;
}

function check(sc, scope, ctx = {}) {
  const E = [], W = [];
  if (!sc || sc.schema_name !== 'playbook-scenario' || String(sc.schema_version) !== '1') return { E: ['scenario.json: schema must be playbook-scenario v1'], W };
  const m = scope.m, tasks = m ? m.tasks : {}, dels = new Set(); for (const t of Object.values(tasks)) for (const d of t.deliverables) dels.add(d.id);
  const app = id => scope.tasks && scope.tasks[id] && scope.tasks[id] !== 'not-applicable';
  const org = sc.organization || {};
  if (!str(org.name) || !str(org.kind) || !str(org.summary)) E.push('scenario.organization: name, kind and summary');
  if (!Array.isArray(sc.basis) || !sc.basis.length) E.push('scenario.basis: what the scenario rests on, each item { text, basis: ' + BASIS.join('|') + ', source? }');
  for (const b of sc.basis || []) {
    if (!str(b.text) || !BASIS.includes(b.basis)) E.push('scenario.basis: every item has text and basis (' + BASIS.join(', ') + ')');
    if (b.basis === 'sourced' && !str(b.source)) E.push('scenario.basis: "' + String(b.text).slice(0, 40) + '" is sourced but names no source');
  }
  const ids = new Set();
  const own = (x, where) => { if (!str(x.id) || !ID.test(x.id)) E.push(where + ': id "' + (x.id || '') + '" (lowercase words joined by -)'); else if (ids.has(x.id)) E.push(where + ': id ' + x.id + ' used twice'); else ids.add(x.id); };
  for (const l of sc.landscape || []) {
    own(l, 'scenario.landscape');
    if (!str(l.name) || !str(l.technology) || !str(l.role)) E.push('scenario.landscape ' + (l.id || '?') + ': name, technology and role');
    if (!HOSTING.includes(l.hosting)) E.push('scenario.landscape ' + (l.id || '?') + ': hosting is one of ' + HOSTING.join(', '));
  }
  if (!(sc.landscape || []).length) W.push('scenario.landscape: no systems; product tasks that connect to sources have nothing to name');
  for (const p of sc.people || []) { own(p, 'scenario.people'); if (!str(p.name) || !str(p.role)) E.push('scenario.people ' + (p.id || '?') + ': name and role'); }
  for (const r of sc.records || []) {
    own(r, 'scenario.records');
    if (!str(r.type) || !str(r.name)) E.push('scenario.records ' + (r.id || '?') + ': type and name');
    if (r.of != null && !(sc.landscape || []).concat(sc.records || []).some(x => x.id === r.of)) E.push('scenario.records ' + r.id + ': "of" names no record or system (' + r.of + ')');
    if (r.task != null && !tasks[r.task]) E.push('scenario.records ' + r.id + ': task ' + r.task + ' is not a task of the methodology');
  }
  // the same name for two different records: a consistency trap for parallel authors
  const seen = new Map();
  for (const n of names(sc)) { const k = n.name.toLowerCase(); if (seen.has(k) && seen.get(k) !== n.id) W.push('scenario: the name "' + n.name + '" is used by ' + seen.get(k) + ' and ' + n.id); else seen.set(k, n.id); }
  for (const [d, c] of Object.entries(sc.contracts || {})) {
    if (!dels.has(d)) E.push('scenario.contracts: ' + d + ' is not a deliverable of the methodology');
    if (!c || !str(c.summary)) E.push('scenario.contracts ' + d + ': summary (what the deliverable fixes, in a sentence)');
  }
  for (const d of sc.decisions || []) {
    if (!str(d.question) || !str(d.choice) || !str(d.why)) E.push('scenario.decisions: every decision has question, choice and why');
    if (d.task != null && !tasks[d.task]) E.push('scenario.decisions: task ' + d.task + ' is not a task of the methodology');
  }
  for (const x of sc.environment || []) {
    own(x, 'scenario.environment');
    if (!str(x.what)) E.push('scenario.environment ' + (x.id || '?') + ': "what" names the platform object');
    if (x.created_by !== 'outside' && !tasks[x.created_by]) E.push('scenario.environment ' + (x.id || '?') + ': created_by is a task of the methodology or "outside"');
    else if (x.created_by !== 'outside' && !app(x.created_by)) W.push('scenario.environment ' + x.id + ': created by ' + x.created_by + ', which is not part of this implementation');
    if (x.created_by === 'outside' && !str(x.who)) E.push('scenario.environment ' + x.id + ': an object from outside the playbook names "who" provides it');
  }
  // the implementation choices (PLAYBOOK-41): the learner's own alternatives, each declared by `playbook pack` on the earliest
  // task it affects; the scenario's option is the worked example
  if (sc.choices != null && !Array.isArray(sc.choices)) E.push('scenario.choices: a list of { id, question, options: [ { id, label } ], example, why, task }');
  const chIds = new Set();
  for (const c of Array.isArray(sc.choices) ? sc.choices : []) {
    const w = 'scenario.choices ' + ((c && c.id) || '?');
    if (!c || !/^[a-z][a-z0-9-]*$/i.test(c.id || '') || chIds.has(c.id)) { E.push(w + ': every choice has its own id (a word)'); continue; }
    chIds.add(c.id);
    if (!str(c.question)) E.push(w + ': question is empty');
    const op = Array.isArray(c.options) ? c.options : [];
    if (op.length < 2 || op.some(o => !o || !/^[a-z][a-z0-9-]*$/i.test(o.id || '') || !str(o.label))) E.push(w + ': two or more options, each { id, label }');
    if (!op.some(o => o && o.id === c.example)) E.push(w + ': example is the id of the scenario\'s option');
    if (!tasks[c.task]) E.push(w + ': task is the earliest task the choice affects (a task of the methodology)');
    else if (!app(c.task)) E.push(w + ': task ' + c.task + ' is not in this plan\'s scope');
  }
  // a choice that inherits another (an independent environment, usually the same) or applies only on another's option
  for (const c of Array.isArray(sc.choices) ? sc.choices : []) {
    if (!c || !chIds.has(c.id)) continue;
    const w = 'scenario.choices ' + c.id, other = id => (sc.choices || []).find(x => x && x.id === id);
    if (c.inherits != null && (!other(c.inherits) || c.inherits === c.id)) E.push(w + ': inherits names another choice of the scenario (PLAYBOOK-41)');
    if (c.when != null) { const m = /^([a-z][a-z0-9-]*)=([a-z][a-z0-9-]*)$/i.exec(String(c.when)); if (!m || !other(m[1]) || m[1] === c.id || !(other(m[1]).options || []).some(o => o && o.id === m[2])) E.push(w + ': when is "<another choice>=<one of its options>" (PLAYBOOK-41)'); }
  }
  // the outcomes ledger (PLAYBOOK-40): one worked-example result per fact; a later change replaces an earlier entry and says so
  const outs = new Set(), latest = new Map();   // about (lower case) → the id of its current result
  for (const o of sc.outcomes || []) {
    own(o, 'scenario.outcomes');
    if (!str(o.about) || !str(o.result)) E.push('scenario.outcomes ' + (o.id || '?') + ': "about" (the fact: an association, a lineage hop, a count…) and "result" (the worked example\'s outcome)');
    if (o.task != null && !tasks[o.task]) E.push('scenario.outcomes ' + o.id + ': task ' + o.task + ' is not a task of the methodology');
    if (o.replaces != null && !outs.has(o.replaces)) E.push('scenario.outcomes ' + o.id + ': replaces ' + o.replaces + ', which is not an earlier outcome');
    if (str(o.about)) {
      const k = o.about.trim().toLowerCase(), prev = latest.get(k);
      if (prev && o.replaces !== prev) W.push('scenario.outcomes ' + o.id + ': "' + o.about + '" is already decided by ' + prev + ': one result per fact; a later change names what it "replaces"');
      latest.set(k, o.id);
    }
    if (str(o.id)) outs.add(o.id);
  }
  E.push(...access(sc, ids));
  for (const [t, qs] of Object.entries(sc.knowledge || {})) {
    if (!tasks[t]) E.push('scenario.knowledge: ' + t + ' is not a task of the methodology');
    if (!Array.isArray(qs) || !qs.every(str)) E.push('scenario.knowledge ' + t + ': a list of search questions');
  }
  // customer-inspired: the customer's names never appear, not even in the internal scenario (it feeds every author)
  if (ctx.forms && ctx.forms.length) for (const h of INSPIRED.find(strings(sc).map(text => ({ where: 'scenario.json', text })), ctx.forms)) E.push('scenario.json names the customer ("' + h.name + '" in "' + h.text + '"): the playbook is customer-inspired, never customer-represented (CREATION.md)');
  return { E, W };
}

module.exports = { load, check, names, fileOf, strings, BASIS };
