'use strict';
/**
 * Implementation Playbook: content quality checks beyond structure (factory/standards/playbooks/PLAYBOOK.md sections 7 and 8).
 * They catch what a reviewer would otherwise have to find by reading: they never prove quality (the review does that).
 *
 *   review(pb, scope, { scenario, forms, tasks })   { E, W, gaps }   tasks: only these task ids (a part's check)
 *   gapsOf(pb)                                       [{ task, about, kind, critical, tried, note }] the authors' knowledge gaps
 *   limitsOf(pb, inScope?)                           [{ at, text }] product limitations stated to the learner (PRODUCT-DOCS-22): the review
 *                                                    verifies each against a positive source; missing evidence is not a limitation
 *   fingerprint(task)                                the task's material fingerprint (what a learner configures; contract section 4)
 *
 * Errors (they stop the build):
 *   - a methodology that is not approved and a subtitle that does not say so (METHODOLOGY-3, PLAYBOOK-23)
 *   - a subtitle that names another methodology version than the one the playbook is built from
 *   - a task with product or technical steps and no sources (PLAYBOOK-4)
 *   - an unresolved critical gap in product knowledge (PLAYBOOK-25): a beginner could not complete the task
 *   - the customer's name in what the learner receives (customer-inspired playbooks, CREATION.md)
 *   - with a scenario: a prerequisite that names an environment object created later, without its own setup or what to ask for
 *   - with a scenario: a "done" criterion that names the scenario's people or organization (PLAYBOOK-38)
 * Warnings (for the author and the review), with a scenario only (playbooks made by the creation workflow):
 *   - a "done" criterion with a scenario identifier or a time (PLAYBOOK-38)
 *   - with one organization in the scenario: a done item, prerequisite or deliverable that assumes a second one (PLAYBOOK-36)
 *   - an action over 40 words or one that chains two actions ("…, then …"; PLAYBOOK-37)
 *   - unconditional text that names what only a conditional step (applies) introduces, in that task or a later one (PLAYBOOK-39)
 *   - product steps that name no place, control or value; technical tasks without troubleshooting; durations without a reason
 *   - deflections ("contact your administrator") that may hide missing product knowledge (PLAYBOOK-25)
 *   - a command described in words instead of given whole; an undeclared UPPER_CASE placeholder in a command (PLAYBOOK-42)
 *   - a title, lead, check, prerequisite or done item that names one option of a declared choice outside its path (PLAYBOOK-41)
 *   - identifiers that nearly match a scenario name (CUSTOMER_MASTR for CUSTOMER_MASTER), so parallel authors stay consistent
 *   - the learning hierarchy and progressive disclosure (PLAYBOOK-44 to -49): a task without an introduction or one that restates
 *     its title, an objective that is not a sentence, a step without an activity, a configuration or setup step without its place,
 *     a long lead or a long text before the first action, a long note, a service written as an option, and an internal identifier
 *     (CDGC-T16) in what the learner reads. Word counts only point at places to review: the editorial review decides.
 */
const crypto = require('crypto');
const INSPIRED = require('../content/inspired.js'), SC = require('./scenario.js'), S = require('./steps.js');

const str = v => typeof v === 'string' && v.trim().length > 0;
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(x => strings(x, out)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'sources' && !k.startsWith('_')) strings(x, out); return out; };
const GAP_KINDS = ['product', 'customer'];
const STATUS_WORDS = { draft: /\bdraft\b/i, 'in-review': /\b(in review|under review|being reviewed)\b/i };
// a deflection: sends the learner elsewhere for what the step should teach (customer-specific asks name what to ask for)
const DEFLECT = /\b(contact|ask|consult|check with|reach out to|work with)\b[^.;]{0,40}\b(administrator|admin|support|vendor|documentation|docs|help desk|expert)\b|\brefer to the (product )?documentation\b|\bsee the (product )?documentation\b/i;
const PLACE = /\{(nav|btn|field|opt):/;

// the material content of a task: what the learner configures or decides (values, places, controls, items, prerequisites,
// applicability questions) and an author's explicit `_material` note; wording, reasons and tips are editorial
function fingerprint(t) {
  const marks = s => [...String(s || '').matchAll(/\{(app|nav|btn|field|val|opt):([^{}]+)\}/g)].map(m => m[1] + ':' + m[2].trim());
  const steps = (t.steps || []).map(s => ({ id: s.id, kind: s.kind, optional: !!s.optional,
    m: [s.instruction, ...(s.actions || []).map(S.actText), ...S.verifyList(s.verify)].flatMap(marks),
    c: (s.actions || []).some(S.isCommand) ? (s.actions || []).filter(S.isCommand).map(a => a.cmd) : undefined,   // absent for text-only steps: their fingerprint is unchanged
    repeat: s.repeat ? { key: s.repeat.key || 'name', items: (s.repeat.items || []).map(it => Object.fromEntries(Object.entries(it).filter(([k]) => !k.startsWith('_')))) } : null,
    pre: (s.prerequisites || []).map(p => p.id), applies: s.applies ? s.applies.question : null, decision: s.decision ? [s.decision.question, s.decision.choice] : null }));
  const pre = (t.prerequisites || []).map(p => p.id);
  return crypto.createHash('sha256').update(JSON.stringify({ steps, pre, material: t._material || null })).digest('hex').slice(0, 10);
}

function gapsOf(pb) {
  const out = [];
  for (const [id, t] of Object.entries(pb.tasks || {})) for (const g of t._gaps || []) out.push({ task: id, ...g });
  return out;
}

// edit distance (identifiers are short): near-misses of a scenario name
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
const ident = s => /[A-Za-z0-9]_[A-Za-z0-9]|[A-Za-z0-9]\.[A-Za-z]|^[A-Z0-9]{3,}$/.test(s);   // CUSTOMER_MASTER, CORE.ACCOUNTS, CRMDB
const norm = s => s.toLowerCase().replace(/[\s_\-.]+/g, '');

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = s => new RegExp('(^|[^A-Za-z0-9_])' + esc(s) + '(?![A-Za-z0-9_])');
const doneText = d => typeof d === 'string' ? d : (d && d.text) || '';
// a scenario name distinctive enough to be the example's own value: an identifier (NGB_DW, inventory.site) or a name with an
// acronym (NGB Customer PII); plain business words (Customer, Site) are also product concepts and never flagged
const distinctive = n => n.length >= 4 && (ident(n) || (/\s/.test(n) && n.split(/\s+/).some(w => /^[A-Z0-9]{2,}$/.test(w) && !/^\d+$/.test(w))));

// PLAYBOOK-38: "Your task is done when" is the learner's; the scenario's people and organization never appear in it
function doneCriteria(pb, sc, inScope) {
  const E = [], W = [];
  const people = (sc.people || []).map(p => String(p.name || '').trim()).filter(n => n.length >= 3);
  const org = String((sc.organization || {}).name || '').trim(), first = org.split(/\s+/)[0] || '';
  const orgs = [org, first.length >= 5 ? first : null].filter(Boolean);
  const values = SC.names(sc).map(n => n.name).filter(n => distinctive(n) && !people.includes(n));
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    (t.done || []).forEach((d, i) => {
      const x = doneText(d), at = id + '.done[' + (i + 1) + ']';
      const who = people.find(n => word(n).test(x)), o = orgs.find(n => word(n).test(x));
      if (who || o) E.push(at + ': names ' + (who ? 'the scenario\'s ' + who : 'the scenario\'s organization (' + o + ')') + ': "Your task is done when" is the learner\'s; use roles and plan terms ("each assigned tester", "the accountable owner"); the scenario\'s names belong in the instructions and the worked example (PLAYBOOK-38)');
      const v = values.find(n => word(n).test(x)), tm = /\b([01]?\d|2[0-3]):[0-5]\d\b/.exec(x);
      if (!who && !o && (v || tm)) W.push(at + ': "' + (v || tm[0]) + '" is the scenario\'s example value; a learner\'s criterion is transferable ("the approved schedule", "the restricted asset group") unless it is a product constant or marked as an example (PLAYBOOK-38)');
    });
  }
  return { E, W };
}

// PLAYBOOK-43: what the learner must have or do (a prerequisite, a task objective, a step title) holds for the learner's own
// organization; the scenario's people and organization appear there only marked as the example ("In the example, …",
// "(Priya Raman in the example)", "for example …")
const unexample = s => String(s || '').replace(/(^|[.;]\s+)[^.;:]{0,60}\bexample:[^]*?(?=\.(\s|$)|$)/gi, '$1').replace(/\([^()]*\bexample\b[^()]*\)/gi, ' ').replace(/(^|[.;:]\s+)(in|for) (the )?([A-Z][\w'’-]* ){0,3}example\b[^.;]*/gi, '$1').replace(/\be\.g\.[^.;)]*/gi, ' ');
function requirementNames(pb, sc, inScope) {
  const W = [];
  const people = (sc.people || []).map(p => String(p.name || '').trim()).filter(n => n.length >= 3);
  const org = String((sc.organization || {}).name || '').trim(), first = org.split(/\s+/)[0] || '';
  const orgs = [org, first.length >= 5 ? first : null].filter(Boolean);
  const look = (text, where) => {
    const x = unexample(S.unpath(text)), who = people.find(n => word(n).test(x)), o = orgs.find(n => word(n).test(x));
    if (who || o) W.push(where + ': names ' + (who ? 'the scenario\'s ' + who : 'the scenario\'s organization (' + o + ')') + ' as a requirement; name the role or the earlier task, and mark the scenario\'s value as the example ("In the example, …") (PLAYBOOK-43)');
  };
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    look(t.objective, id + ' objective'); look(t.where, id + ' where');
    for (const p of t.prerequisites || []) { look(p.title, id + ' prerequisite "' + p.id + '" title'); look(p.check, id + ' prerequisite "' + p.id + '" check'); }
    for (const st of t.steps || []) { look(st.title, st.id + ' title'); look(st.short, st.id + ' short'); if (st.applies) look(st.applies.question, st.id + ' decision question'); }
  }
  return W;
}

// PLAYBOOK-37: another task's step is named by its title; "T08, step 5" breaks silently when steps move or split. A note on a
// repeat step that names some of the items, without "items", shows with every item (contract: notes per repeat item)
function references(pb, inScope) {
  const W = [], ids = Object.keys(pb.tasks || {});
  const ref = ids.length ? new RegExp('\\b(' + ids.map(esc).join('|') + ')\\b,?\\s*(\\(\\s*)?(step|action)s?\\s+\\d', 'i') : null;
  const texts = st => [st.instruction, ...(st.actions || []).map(S.actText), ...S.verifyList(st.verify), st.why, st.tip, ...(st.troubleshoot || []).flatMap(x => [x.problem, x.fix])];
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    for (const st of t.steps || []) {
      if (ref) for (const x of texts(st)) { const m = ref.exec(String(x || '')); if (m && m[1] !== id) { W.push(st.id + ': "' + m[0].trim() + '…" names another task\'s step by number; name it by its title (numbers change when steps move; PLAYBOOK-37)'); break; } }
      const rp = st.repeat; if (!rp || !Array.isArray(rp.items) || rp.items.length < 3) continue;
      const k = rp.key || 'name', keys = rp.items.map(it => String(it[k] || '')).filter(v => v.length >= 3);
      (st.troubleshoot || []).forEach((tr, i) => {
        if (tr.items) return;
        const x = [tr.problem, tr.fix].join(' '), hit = keys.filter(v => x.includes(v));
        if (hit.length && hit.length < keys.length) W.push(st.id + ' troubleshoot ' + (i + 1) + ' ("' + String(tr.problem).split(/\s+/).slice(0, 6).join(' ') + ' …"): names ' + hit.join(', ') + ' but shows with every item; give it "items" (notes per repeat item)');
      });
    }
  }
  return W;
}

// PRODUCT-DOCS-22: a limitation stated to the learner ("not supported", "only supports", "not documented" as a verdict) needs a
// positive source. Not a warning (a documented limitation is right): a list for the technical-accuracy review (CREATION-12).
// UI symptoms ("X is not offered", "not listed") are troubleshooting, not product claims, and stay out.
const LIMIT = /\b(is|are|was|were) not supported\b|\b(does|do|did) not support\b|\b(isn't|aren't|doesn't|don't) support(ed)?\b|\bunsupported\b|\bnot (yet )?(generally )?available (for|in|on|with)\b|\bonly supports?\b|\bsupports? only\b|\b(un|not |no )documented\b|\bpreview (feature|only)\b|\bis a preview\b|\b(the )?(documentation|guides?|sources?) (does|do|did) not (say|state|establish|name|describe|document)\b/i;
function limitsOf(pb, inScope = () => true) {
  const out = [], seen = new Set();
  const visit = (v, at) => {
    if (typeof v === 'string') { for (const s of v.split(/(?<=[.!?])\s+|\n+/)) { const t = S.unpath(s).trim().replace(/^\?[a-z][a-z0-9_-]*:\s*/i, ''); if (LIMIT.test(t) && !seen.has(at + t)) { seen.add(at + t); out.push({ at, text: t.length > 200 ? t.slice(0, 197) + '…' : t }); } } }
    else if (Array.isArray(v)) v.forEach(x => visit(x, at));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!k.startsWith('_') && k !== 'sources' && k !== 'id') visit(x, k === 'steps' ? at : (v.id && /\.s\d+$/.test(v.id) ? v.id : at));
  };
  for (const [id, t] of Object.entries(pb.tasks || {})) if (t.applicable && inScope(id)) for (const [k, x] of Object.entries(t)) if (!k.startsWith('_') && k !== 'sources') visit(x, id);
  // the example deliverables are read by the learner too
  for (const [id, d] of Object.entries(pb.deliverables || {})) { const t = d && (pb.tasks || {})[d.task]; if (t && t.applicable && inScope(d.task)) for (const [k, x] of Object.entries(d)) if (!k.startsWith('_')) visit(x, id); }
  return out;
}

// PLAYBOOK-36: with one designated organization in the scenario, what the learner must have or deliver never assumes a
// second one (a sandbox, a sub-organization). Explaining when more organizations would be needed stays allowed: only done
// items, prerequisites and deliverables are read, where a second organization would be required rather than discussed.
const SECOND_ORG = /\b[Ss]andbox(es)?\b|\b[Ss]ub-?organi[sz]ations?\b|\bsecond (\w+ )?organi[sz]ation\b/;   // not SANDBOX: an all-capitals word is an identifier (a schema)
function oneOrganization(pb, sc, inScope) {
  const W = [];
  if ((sc.records || []).filter(r => r.type === 'organization').length > 1) return W;
  const hit = (at, v) => { const x = strings(v).find(t => SECOND_ORG.test(t)); if (x) W.push(at + ': "' + x.match(SECOND_ORG)[0] + '": the scenario has one designated organization; required work and results never assume another (PLAYBOOK-36)'); };
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    (t.done || []).forEach((d, i) => hit(id + '.done[' + (i + 1) + ']', doneText(d)));
    for (const p of t.prerequisites || []) hit(id + ' prerequisite "' + p.id + '"', { t: p.title, c: p.check, s: p.setup });
    for (const st of t.steps || []) for (const p of st.prerequisites || []) hit(st.id + ' prerequisite "' + p.id + '"', { t: p.title, c: p.check, s: p.setup });
    for (const d of t.deliverables || []) if (pb.deliverables && pb.deliverables[d]) hit(d, pb.deliverables[d].blocks);
  }
  return W;
}

// PLAYBOOK-37: one action per item, in plain words. A long action or a chain ("…, then …") usually holds two actions or a
// value list that belongs in a table; a heuristic for the author, never a proof of readability.
const CHAIN = /[^.]\. Then |, then |; then |, and then /i;
function readability(pb, inScope) {
  const W = [];
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    for (const st of t.steps || []) (st.actions || []).forEach((a, i) => {
      const x = S.unpath(S.actText(a)), words = x.replace(/\{[a-z]+:([^}]*)\}/g, '$1').split(/\s+/).filter(Boolean).length;
      const at = st.id + ' action ' + (i + 1) + ' ("' + x.split(/\s+/).slice(0, 6).join(' ') + ' …")';   // quoted: a fixer finds it by text, not by counting
      if (words > 40) W.push(at + ': ' + words + ' words: one action per item; move value lists to a table or a tip (PLAYBOOK-37)');
      else if (CHAIN.test(x)) W.push(at + ': "then" joins two actions: split them (PLAYBOOK-37)');
    });
  }
  return W;
}

// PLAYBOOK-42: a command is given whole, not described. A text action that tells the learner to assemble a command from
// parts ("… followed by your user name, the token and the group") becomes a command action; a command action declares every
// placeholder it holds. Heuristics for the author, never a proof that a command is right.
const PROSE_CMD = /\bfollowed by\b|\bseparated by (a )?spaces?\b|\bwith the (options?|arguments?|parameters?|flags?|switch(es)?) `|\bappend(ing)? `|\badd(ing)? the (option|argument|parameter|flag) `/i;
function commands(pb, sc, inScope) {
  const W = [], known = new Set(sc ? SC.names(sc).map(n => n.name) : []);
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    for (const st of t.steps || []) (st.actions || []).forEach((a, i) => {
      const at = st.id + ' action ' + (i + 1);
      if (typeof a === 'string') {
        if (/`[^`]*(\.\.\.|…)[^`]*`/.test(a)) { W.push(at + ' ("' + S.unpath(a).split(/\s+/).slice(0, 6).join(' ') + ' …"): an elided command ("…" inside it); give the whole command as a command action (PLAYBOOK-42)'); return; }
        if (/`[^`]+`/.test(a) && PROSE_CMD.test(a)) W.push(at + ' ("' + S.unpath(a).split(/\s+/).slice(0, 6).join(' ') + ' …"): a command described in words; give the complete command as a command action { do, cmd, where, params } (PLAYBOOK-42)'); return; }
      if (!S.isCommand(a)) return;
      const declared = new Set((a.params || []).map(p => p && p.name));
      if (/(\.\.\.|…)/.test(String(a.cmd).replace(/\[[^\]]*\]/g, ''))) W.push(at + ': the command is elided ("…"); give it whole (PLAYBOOK-42)');
      // a command that declares its params has shown its placeholders: its other capitals are the language's own identifiers;
      // without params, a qualified name (SCHEMA.TABLE) or a function (NAME(…)) is still an identifier, not a placeholder
      const literal = tok => new RegExp('(\\.' + tok + '\\b|\\b' + tok + '\\s*[.(])').test(a.cmd);
      for (const tok of S.capsTokens(a.cmd)) if (!declared.size && !known.has(tok) && !literal(tok)) W.push(at + ': ' + tok + ' looks like a placeholder; explain it in params, or use the scenario\'s value (PLAYBOOK-42)');
    });
  }
  return W;
}

// PLAYBOOK-41: a declared implementation choice (Windows or Linux, password or key pair) is the learner's. A title, a check or
// a completion criterion that names one option outside its path makes the scenario's option a requirement for everyone.
function pathNeutral(pb, inScope) {
  const W = [], CH = [...S.choicesOf(pb).values()].map(({ choice }) => ({ id: choice.id, opts: (choice.options || []).map(o => ({ label: o.label, re: new RegExp('\\b' + String(o.label).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i') })) }));
  if (!CH.length) return W;
  const look = (text, where) => {
    if (!text || S.pathOf(text)) return;
    for (const c of CH) { const hit = c.opts.filter(o => o.re.test(text)); if (hit.length === 1) { W.push(where + ': names ' + hit[0].label + ' outside its path; it is one option of the choice "' + c.id + '" (write it for every option, or give it a "?' + c.id + '=…:" path; PLAYBOOK-41)'); return true; } }
  };
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    look(t.title, id + ' title'); look(t.objective, id + ' objective');
    for (const d of t.done || []) look(typeof d === 'string' ? d : d && d.text, id + ' done');
    for (const p of t.prerequisites || []) if (!p.when) { look(p.title, id + ' prerequisite "' + p.id + '"') || look(p.check, id + ' prerequisite "' + p.id + '"'); }
    for (const st of t.steps || []) {
      look(st.title, st.id + ' title'); look(st.short, st.id + ' short');
      look(String(st.instruction || '').split(/\n\s*\n/)[0], st.id + ' lead');
      for (const v of S.verifyList(st.verify)) look(v, st.id + ' verify');
      for (const p of st.prerequisites || []) if (!p.when) { look(p.title, st.id + ' prerequisite "' + p.id + '"') || look(p.check, st.id + ' prerequisite "' + p.id + '"'); }
    }
  }
  return W;
}

// PLAYBOOK-39: a later unconditional text that names something only a conditional step (applies) introduces
function conditionalUse(pb, sc, order, inScope) {
  const W = [], names = [...new Set(SC.names(sc).map(n => n.name).filter(distinctive))].map(n => ({ n, re: word(n) }));
  const learner = s => strings({ i: s.instruction, a: s.actions, v: s.verify, r: s.repeat && s.repeat.items, p: (s.prerequisites || []).map(p => [p.title, p.check]) }).join('\n');
  const tasks = order.map(id => [id, (pb.tasks || {})[id]]).filter(([, t]) => t && t.applicable), pos = new Map(tasks.map(([id], i) => [id, i]));
  // a name that a conditional step introduces is that step's work: no earlier task's unconditional text uses it (an earlier
  // step of the same task may plan it, as a policy step names the asset group the conditional step creates)
  const src = new Map(), before = new Set();
  for (const [, t] of tasks) {
    const always = [strings((t.prerequisites || []).map(p => [p.title, p.check])).join('\n'), ...(t.steps || []).filter(s => !s.applies).map(learner)].join('\n');
    for (const s of t.steps || []) if (s.applies) { const x = learner(s); for (const { n, re } of names) if (!src.has(n) && !before.has(n) && re.test(x)) src.set(n, s.id); }
    for (const { n, re } of names) if (re.test(always)) before.add(n);
  }
  const seen = new Set();
  for (const [id, t] of tasks) {
    if (!inScope(id)) continue;
    const tied = new Set((t.done || []).filter(d => d && typeof d === 'object').map(d => d.step));
    const places = [{ at: id + ' prerequisites', text: strings((t.prerequisites || []).map(p => [p.title, p.check])).join('\n') },
      ...(t.steps || []).filter(s => !s.applies).map(s => ({ at: s.id, text: learner(s) })),
      ...(t.done || []).map((d, i) => ({ at: id + '.done[' + (i + 1) + ']', text: doneText(d), cond: d && typeof d === 'object' && tied.has(d.step) }))];
    for (const p of places) for (const [n, from] of src) {
      if (p.cond || pos.get(from.replace(/\.s\d+$/, '')) > pos.get(id)) continue;   // tied to a conditional step, or an earlier (planning) task
      const re = names.find(x => x.n === n).re; if (!re.test(p.text)) continue;
      const k = n + '|' + p.at; if (seen.has(k)) continue; seen.add(k);
      const other = !inScope(from.replace(/\.s\d+$/, ''));   // a part's check: the conditional step is in another part
      W.push(p.at + ': names "' + n + '", which the conditional step ' + from + ' creates (applies): give this work its own applies question that refers back, or make it true for every answer (PLAYBOOK-39)' + (other ? '; ' + from + ' is in another part: if that part is being changed so the step always applies, this clears once it is merged' : ''));
    }
  }
  return W;
}

// the learning hierarchy and progressive disclosure (PLAYBOOK-44 to -49); counts in words of what the learner reads
const RAWID = /\b[A-Z][A-Z0-9]{1,9}-[PTDQ]\d{2}\b/;
const wc = s => String(s == null ? '' : s).replace(/\{[a-z]+:([^{}|]+)(?:\|([^{}]*))?\}/g, (m, a, b) => b || a).replace(/`[^`]*`/g, 'x').trim().split(/\s+/).filter(Boolean).length;
const parasOf = s => String(s == null ? '' : s).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
function editorial(pb, inScope) {
  const W = [], services = new Set(), content = s => new Set(String(s || '').toLowerCase().match(/[a-z]{4,}/g) || []);
  for (const x of strings(pb.tasks)) for (const m of x.matchAll(/\{(?:app|svc):([^{}]+)\}/g)) services.add(m[1].trim().toLowerCase());
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    if (!str(t.intro)) W.push(id + ': no introduction ("intro"): what the task is, why it matters, a short example, what the learner will have achieved and when it may not apply (PLAYBOOK-44)');
    else {
      const n = wc(t.intro), ti = content(t.title), first = content(parasOf(t.intro)[0]);
      if (n > 130) W.push(id + '.intro: ' + n + ' words; aim for 50 to 90 and move background into a titled explanation ("more"; PLAYBOOK-45)');
      if (n < 25 && [...ti].filter(w => first.has(w)).length >= Math.max(2, ti.size - 1)) W.push(id + '.intro: restates the title; say what the task is for, with an example and the result (PLAYBOOK-44)');
    }
    if (str(t.objective) && !(/^[A-Z0-9“"]/.test(t.objective.trim()) && /[.!?]$/.test(t.objective.trim()))) W.push(id + '.objective: a complete sentence; it is shown on its own in the outcome and the next-task line (METHODOLOGY-6)');
    if (str(t.objective) && t.objective.trim().length > 160) W.push(id + '.objective: ' + t.objective.trim().length + ' characters; it is the subtitle under the task title, at most two lines (about 160 characters): keep the result, move the detail to the introduction (PLAYBOOK-44)');
    for (const s of t.steps || []) {
      const sid = s.id;
      if (!s.activity) W.push(sid + ': no activity (assess, design, configure, setup, validate or operate; PLAYBOOK-46)');
      if (['configure', 'setup'].includes(s.activity) && s.place == null) W.push(sid + ': a ' + s.activity + ' step without "place", where the work happens ("Administrator > User Roles"; PLAYBOOK-47)');
      // what one learner reads: the shared paragraphs and those of one path (the longest), never two paths added together
      const ps = parasOf(s.instruction), lead = wc(ps[0]), byPath = new Map();
      for (const p of ps) { const k = S.pathsOf(p).map(x => x.choice + '=' + x.option).join('&'); byPath.set(k, (byPath.get(k) || 0) + wc(S.unpath(p))); }
      const before = (byPath.get('') || 0) + Math.max(0, ...[...byPath].filter(([k]) => k).map(([, n]) => n));
      if (lead > 45) W.push(sid + ': the lead is ' + lead + ' words; one or two sentences (15 to 35 words) on what this step achieves (PLAYBOOK-45)');
      if ((s.actions || []).length && before > 110) W.push(sid + ': ' + before + ' words before the first action; keep what the actions need and move background into a titled explanation ("more"; PLAYBOOK-45)');
      const tip = s.tip == null ? null : typeof s.tip === 'string' ? s.tip : s.tip.text;
      for (const x of [...(s.troubleshoot || []).map(n => n && n.fix), tip].filter(str)) if (wc(x) > 90) { W.push(sid + ': a note of ' + wc(x) + ' words; a note is 20 to 50 words, beside the action it affects; background goes into "more" (PLAYBOOK-45)'); break; }
      for (const a of (s.actions || []).map(S.actText)) { const m = [...a.matchAll(/\{opt:([^{}]+)\}/g)].find(x => services.has(x[1].trim().toLowerCase())); if (m) { W.push(sid + ': {opt:' + m[1] + '} names a service; write {svc:' + m[1] + '} (PLAYBOOK-49)'); break; } }
    }
  }
  // internal identifiers in what the learner reads (PLAYBOOK-48): {ref:ID} reads as the title and links to it
  const SKIP = new Set(['id', 'phase', 'inputs', 'deliverables', 'task', 'step', 'guide', 'kind', 'applicable', 'sources', 'example', 'inherits', 'key']);   // "items" of a note (repeat item keys) is skipped below; repeat items are read
  const walk = (v, where, out, k) => {
    if (typeof v === 'string') { if (k === 'when' && S.WHEN.test(v.trim())) return; const m = RAWID.exec(v.replace(/\{ref:[^{}]+\}/g, '')); if (m) out.push([where, m[0]]); }
    else if (Array.isArray(v)) v.forEach(x => walk(x, where, out, k));
    else if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) if (!SKIP.has(kk) && !kk.startsWith('_') && !(kk === 'items' && Array.isArray(x) && x.every(y => typeof y === 'string') && !v.type)) walk(x, where, out, kk);
  };
  const raw = (where, x) => W.push(where + ': shows the internal identifier ' + x + ' to the learner; write {ref:' + x + '}, which reads as its title and links to it (PLAYBOOK-48)');
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    const out = []; walk({ ...t, steps: undefined }, id, out); for (const s of t.steps || []) walk(s, s.id, out);
    const seen = new Set(); for (const [w, x] of out) if (!seen.has(w)) { seen.add(w); raw(w, x); }
  }
  for (const [id, d] of Object.entries(pb.deliverables || {})) { if (!inScope(d.task)) continue; const out = []; walk(d.blocks, id, out); if (out.length) W.push(id + ': shows the internal identifier ' + out[0][1] + ' in the deliverable; name it in words (PLAYBOOK-48)'); }
  if (!inScope.partial) { const out = []; walk({ scenario: pb.scenario, next: pb.next }, 'playbook', out); if (out.length) raw('playbook (scenario or next)', out[0][1]); }
  return W;
}

function review(pb, scope, opts = {}) {
  const E = [], W = [], sc = opts.scenario || null, forms = opts.forms || [], only = opts.tasks ? new Set(opts.tasks) : null;
  const m = scope.m, order = m ? m.order.flatMap(p => m.phases[p].tasks) : Object.keys(pb.tasks || {});
  const inScope = id => !only || only.has(id); inScope.partial = !!only;
  // METHODOLOGY-3: a methodology that is not approved says so where the learner reads it
  const st = (pb.methodology || {}).status;
  if (!only && st && st !== 'approved' && STATUS_WORDS[st] && !STATUS_WORDS[st].test([pb.title, pb.subtitle].join(' ')))
    E.push('subtitle: the methodology is ' + st + '; the subtitle says so in plain words (for example "Based on the draft … methodology, version ' + (pb.methodology || {}).version + '"; METHODOLOGY-3)');
  // a version the subtitle names is the methodology's version (a stale "version 0.3" after a re-approval misleads)
  const sv = /\bversion\s+(\d+(?:\.\d+)*)/i.exec(pb.subtitle || '');
  if (!only && sv && (pb.methodology || {}).version && sv[1] !== String(pb.methodology.version)) E.push('subtitle: names methodology version ' + sv[1] + '; the playbook is built from version ' + pb.methodology.version + ' (scenario.json subtitle)');
  W.push(...commands(pb, sc, inScope), ...pathNeutral(pb, inScope), ...(sc ? requirementNames(pb, sc, inScope) : []), ...references(pb, inScope), ...(sc ? editorial(pb, inScope) : []));
  const gaps = [];
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    if (!t.applicable || !inScope(id)) continue;
    const steps = t.steps || [], kinds = new Set(steps.map(s => s.kind));
    if ((kinds.has('product') || kinds.has('technical')) && !(Array.isArray(t.sources) && t.sources.some(x => str(x) || (x && (str(x.title) || str(x.citation) || str(x.ref)))))) E.push(id + ': product or technical steps without sources: cite the documentation the instructions rest on (PLAYBOOK-4)');
    for (const g of t._gaps || []) {
      if (!g || !str(g.about) || !GAP_KINDS.includes(g.kind)) { E.push(id + '._gaps: every gap has "about" and kind ' + GAP_KINDS.join(' or ')); continue; }
      if (g.kind === 'product' && !(Array.isArray(g.tried) && g.tried.some(str))) E.push(id + '._gaps: the product gap "' + g.about.slice(0, 50) + '" says what was searched ("tried"): the Knowledge Base first, then official documentation (PLAYBOOK-25)');
      if (g.kind === 'product' && g.critical === true) E.push(id + ': unresolved critical product-knowledge gap "' + g.about.slice(0, 80) + '": a beginner cannot complete the task; find the procedure or state the limitation in the review report (PLAYBOOK-25)');
      gaps.push({ task: id, ...g });
    }
    if (!sc) continue;
    // the creation workflow's depth and evidence warnings
    if (t.minutes != null && !str(t._minutes)) W.push(id + '.minutes: no "_minutes" reason (what the estimate counts: workshops, waiting, configuration; PLAYBOOK-20)');
    if (kinds.has('technical') && !steps.some(s => (s.troubleshoot || []).length)) W.push(id + ': technical work without troubleshooting: name the problems that commonly occur and their fixes (PLAYBOOK-3)');
    for (const s of steps) {
      if (s.kind === 'product' && !PLACE.test([s.instruction, ...(s.actions || []).map(S.actText)].join(' '))) W.push(s.id + ': a product step that names no place, button, field or option: a beginner cannot find the work (PLAYBOOK-22)');
      for (const x of strings({ i: s.instruction, a: s.actions, v: s.verify, t: s.troubleshoot })) if (DEFLECT.test(x)) { W.push(s.id + ': "' + x.match(DEFLECT)[0] + '": ask others only for what belongs to the organization (a server name, a credential, an approval), never for product knowledge the step should give (PLAYBOOK-25)'); break; }
    }
  }
  // the environment ledger: a prerequisite that names a platform object (_env) is created by an earlier task, or says how to get it
  if (sc) {
    const env = new Map((sc.environment || []).map(x => [x.id, x])), pos = id => order.indexOf(id), used = new Set();
    for (const [id, t] of Object.entries(pb.tasks || {})) {
      if (!t.applicable) continue;
      const pre = [...(t.prerequisites || []).map(p => ({ p, at: id })), ...(t.steps || []).flatMap(s => (s.prerequisites || []).map(p => ({ p, at: s.id })))];
      for (const { p, at } of pre) {
        if (p._env == null) continue;
        const x = env.get(p._env); used.add(p._env);
        if (!inScope(id)) continue;
        if (!x) { E.push(at + ' prerequisite "' + p.id + '": _env ' + p._env + ' is not in the scenario\'s environment'); continue; }
        const app = x.created_by !== 'outside' && scope.tasks && scope.tasks[x.created_by] !== 'not-applicable';
        const before = app && (x.created_by === id || pos(x.created_by) < pos(id));
        if (!before && p.setup == null && p.missing == null) E.push(at + ' prerequisite "' + p.id + '": ' + x.what + ' comes ' + (x.created_by === 'outside' ? 'from outside the playbook (' + x.who + ')' : 'from ' + x.created_by + (app ? ', a later task' : ', which is not part of this implementation')) + ': say what to ask for ("missing") or how to set it up ("setup")');
      }
    }
    if (!only) for (const x of sc.environment || []) if (!used.has(x.id)) W.push('scenario.environment ' + x.id + ' (' + x.what + '): no prerequisite names it (_env): a beginner may not know it must exist');
    const dc = doneCriteria(pb, sc, inScope); E.push(...dc.E); W.push(...dc.W);
    W.push(...oneOrganization(pb, sc, inScope), ...readability(pb, inScope));
    W.push(...conditionalUse(pb, sc, order, inScope));
    // identifiers that nearly match a scenario name
    // the scenario's names, and every identifier its own text uses (a column in a record note, a value in a contract) is exact
    const known = SC.names(sc).map(n => n.name), byNorm = new Map(known.map(n => [norm(n), n]));
    const exact = new Set([...known, ...SC.strings(sc).flatMap(t => t.match(/[A-Za-z0-9][A-Za-z0-9_.]*[A-Za-z0-9]/g) || []).filter(ident)]);
    const near = new Set();
    const look = (v, where) => {
      const s = String(v).trim(); if (!ident(s) || exact.has(s) || exact.has(s.replace(/[/.]?\*+$/, '')) || near.has(where + s)) return;   // NGB_DW_Loads/*: a filter on the name
      // one edit for short identifiers (CONNECT is not CONTACT), two from nine characters
      const n = byNorm.get(norm(s)) || (s.length >= 6 ? known.find(k => ident(k) && lev(k.toLowerCase(), s.toLowerCase()) <= (s.length >= 9 ? 2 : 1)) : null);
      // not a misspelling: a column echoing a business name (SITE_ID, Site ID), or the prefix of a name the scenario uses (site_register_)
      if (n && /_/.test(s) && /\s/.test(n)) return;
      if (n && /[_.-]$/.test(s) && [...exact].some(e => e.length > s.length && e.includes(s))) return;
      if (n && n !== s) { near.add(where + s); W.push(where + ': "' + s + '" nearly matches the scenario\'s "' + n + '": use the scenario\'s name (scenario.json)'); }
    };
    for (const [id, t] of Object.entries(pb.tasks || {})) {
      if (!t.applicable || !inScope(id)) continue;
      for (const s of t.steps || []) {
        for (const x of strings(s)) for (const mm of x.matchAll(/\{(?:val|field|opt|see):([^{}]+)\}/g)) for (const tok of mm[1].split(/[\s,;()]+/)) look(tok.replace(/[.:]$/, ''), s.id);
        for (const it of (s.repeat && s.repeat.items) || []) for (const v of Object.values(it)) if (typeof v === 'string') for (const tok of v.split(/[\s,;()]+/)) look(tok.replace(/[.:]$/, ''), s.id);
      }
      for (const d of t.deliverables || []) for (const x of strings((pb.deliverables || {})[d])) for (const tok of x.split(/[\s,;()]+/)) look(tok.replace(/[.:]$/, ''), d);
    }
  }
  // customer-inspired: the customer's names in the learner's content (the build also scans the finished page)
  if (forms.length) {
    const items = [{ where: 'title', text: pb.title }, { where: 'subtitle', text: pb.subtitle }, { where: 'id', text: pb.id }, { where: 'scenario', text: strings(pb.scenario).join('\n') }];
    for (const [id, t] of Object.entries(pb.tasks || {})) if (inScope(id)) items.push({ where: id, text: strings(t).join('\n') });
    for (const [id, d] of Object.entries(pb.deliverables || {})) if (!only || only.has(d.task)) items.push({ where: id, text: strings(d).join('\n') });
    for (const h of INSPIRED.find(items, forms)) E.push(h.where + ' names the customer ("' + h.name + '" in "' + h.text + '"): customer-inspired, never customer-represented (CREATION.md)');
  }
  return { E, W, gaps, limits: limitsOf(pb, inScope) };
}

module.exports = { review, gapsOf, limitsOf, fingerprint, DEFLECT };
