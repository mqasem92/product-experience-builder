'use strict';
/**
 * Implementation Playbook: validation of playbook.json (schema `playbook` v2) against its methodology and the contract
 * (docs/contracts/playbook.md section 3).
 *
 *   validate(pb, scope)   { E, W, stats }   scope: plan.js resolveScope() without errors
 *   markup(text)          the instruction-language problems of one text: [message]
 *
 * Errors stop the build. The methodology fields must equal the skeleton the plan gives (they are never edited by hand);
 * the authored fields must be complete for every applicable task (PLAYBOOK-3, PLAYBOOK-6, PLAYBOOK-11). The instruction
 * language (PLAYBOOK-16) is checked in every text of a step: known kinds, balanced braces, repeat values present.
 */
const SK = require('./skeleton.js'), S = require('./steps.js');

const KINDS = ['guidance', 'product', 'technical'], BLOCKS = ['fields', 'table', 'list', 'text', 'tree'];
const MARKS = ['app', 'svc', 'ref', 'nav', 'btn', 'field', 'val', 'opt', 'see', 'v'];
const STEP_KEYS = ['id', 'title', 'kind', 'optional', 'instruction', 'why', 'actions', 'alternatives', 'verify', 'troubleshoot', 'tip', 'practice',
  'repeat', 'prerequisites', 'applies', 'decision', 'short', 'activity', 'place', 'more', 'blocks', 'when'];
const TASK_KEYS = ['id', 'phase', 'title', 'kind', 'applicable', 'condition', 'inputs', 'external', 'deliverables', 'when', 'objective', 'where',
  'people', 'scene', 'steps', 'done', 'sources', 'minutes', 'prerequisites', 'choices', 'intro', 'more'];
const str = v => typeof v === 'string' && v.trim().length > 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const posInt = v => Number.isInteger(v) && v > 0;
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;

// the instruction language: {kind:text} tokens of known kinds, nothing else between braces, no stray brace
function markup(text) {
  const out = [], s = String(text == null ? '' : text);
  const rest = s.replace(/\{([a-z]+):([^{}]+)\}/g, (m, k) => { if (!MARKS.includes(k)) out.push('unknown kind {' + k + ':…} (one of ' + MARKS.join(', ') + ')'); return ''; });
  if (/[{}]/.test(rest)) out.push('unbalanced or empty braces in "' + s.slice(0, 60) + (s.length > 60 ? '…' : '') + '"');
  // a path or item guard is read only at the start of a paragraph or line (paths first, then one item guard); anywhere else it shows as text
  for (const p of s.split(/\n\s*\n/)) { const x = S.unpath(p.trim()).replace(/^\?[A-Za-z0-9_]+:\s*/, ''); const m = /\?[a-z][a-z0-9-]*=[a-z][a-z0-9-]*:|(?:^|\s)\?[A-Za-z0-9_]+:/i.exec(x); if (m) out.push('a guard ("' + m[0].trim() + '") that is not at the start of the text shows as text; paths come first, then one item guard (PLAYBOOK-41)'); }
  return out;
}
const vKeys = s => [...String(s || '').matchAll(/\{v:([^{}]+)\}/g)].map(m => m[1].trim());
const guardOf = s => { const m = /^\?([A-Za-z0-9_]+):/.exec(S.unpath(S.actText(s))); return m ? m[1] : null; };
// every string inside a value (for markup checks of structured fields)
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(x => strings(x, out)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'id' && !k.startsWith('_')) strings(x, out); return out; };
const tipOf = t => t == null ? null : typeof t === 'string' ? { text: t } : t;

function validate(pb, sc) {
  const E = [], W = [], want = SK.build(sc);
  if (!pb || pb.schema_name !== 'playbook' || String(pb.schema_version) !== '2') return { E: ['playbook.json: schema must be playbook v2 (contract section 3)'], W };
  if (pb.id !== want.id) E.push('id "' + pb.id + '" differs from the plan ("' + want.id + '")');
  if (!same(pb.methodology, want.methodology)) E.push('methodology: must be ' + JSON.stringify(want.methodology) + ' (from the installed methodology)');
  for (const k of ['title', 'subtitle']) if (!str(pb[k])) E.push(k + ' is empty');
  if (pb.product != null && (!str(pb.product) || /[{}]/.test(pb.product))) E.push('product: the product the playbook implements, in plain words (optional; shown above the title)');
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
  const tasks = pb.tasks || {}, dels = pb.deliverables || {}, steps = new Set(), prereqIds = new Set();
  for (const id of Object.keys(tasks)) if (!want.tasks[id]) E.push(id + ': not a task of the methodology');
  // the scenario's own words (deliverables of a task and its inputs) for the repeat consistency check
  const delText = ids => strings(ids.map(d => dels[d]).filter(Boolean)).join('\n').toLowerCase();

  // a prerequisite of a task or a step: a claim the learner can check, with what to do when it does not hold
  function prereq(p, where) {
    if (!p || typeof p !== 'object') { E.push(where + ': every prerequisite is an object'); return; }
    const w = where + ' prerequisite "' + (p.id || '?') + '"';
    if (!str(p.id) || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(p.id)) E.push(w + ': id must be a word (letters, digits, - or _)');
    else if (prereqIds.has(p.id)) E.push(w + ': id used twice in the playbook'); else prereqIds.add(p.id);
    if (!str(p.title)) E.push(w + ': title is empty'); else if (/[{}]/.test(p.title)) E.push(w + ': no instruction markup in a title');
    if (!str(p.check)) E.push(w + ': "check" says how the learner can tell it is in place');
    if (p.missing != null && p.setup != null) E.push(w + ': either "missing" (what to ask for) or "setup" (how to set it up), not both');
    for (const x of strings({ check: p.check, missing: p.missing, note: p.note })) for (const m of markup(x)) E.push(w + ': ' + m);
    if (p.setup != null) {
      const s = p.setup;
      if (!str(s.title)) E.push(w + '.setup: title is empty');
      if (!str(s.who)) E.push(w + '.setup: "who" names who can do it');
      if (!posInt(s.minutes)) E.push(w + '.setup: minutes must be a positive whole number');
      if (!Array.isArray(s.parts) || !s.parts.length) E.push(w + '.setup: parts are empty');
      for (const pt of s.parts || []) {
        if (!Array.isArray(pt.actions) || !pt.actions.some(str)) E.push(w + '.setup: every part has actions');
        if (s.parts.length > 1 && !str(pt.title)) E.push(w + '.setup: a setup in several parts names each part');
        if (pt.title && /[{}]/.test(pt.title)) E.push(w + '.setup: no instruction markup in a title');
        for (const x of strings({ a: pt.actions, c: pt.check, n: pt.note })) { for (const m of markup(x)) E.push(w + '.setup: ' + m); if (/\{v:/.test(x)) E.push(w + '.setup: {v:…} belongs to a repeated step'); }
      }
    }
  }

  // implementation choices (contract section 3): declared once by the task where the learner makes them; any later text of
  // the playbook may hold a path ("?choice=option:") or a note may follow one (when)
  const CH = S.choicesOf(pb), chSeen = new Set();
  for (const [id, t] of Object.entries(tasks)) {
    if (t.choices == null) continue;
    if (!Array.isArray(t.choices)) { E.push(id + '.choices: must be a list'); continue; }
    for (const c of t.choices) {
      const w = id + '.choices "' + ((c && c.id) || '?') + '"';
      if (!c || !/^[a-z][a-z0-9-]*$/i.test(c.id || '')) { E.push(w + ': id is a word (letters, digits, -)'); continue; }
      if (chSeen.has(c.id)) E.push(w + ': id used twice in the playbook'); chSeen.add(c.id);
      if (!str(c.question) || /[{}]/.test(c.question)) E.push(w + ': question is plain text (for example "Which operating system will the Secure Agent run on?")');
      const opts = Array.isArray(c.options) ? c.options : [];
      if (opts.length < 2) E.push(w + ': a choice has two or more options');
      const oid = new Set();
      for (const o of opts) { if (!o || !/^[a-z][a-z0-9-]*$/i.test(o.id || '') || !str(o.label) || /[{}]/.test(o.label)) E.push(w + ': every option has an id (a word) and a plain label'); else if (oid.has(o.id)) E.push(w + ': option ' + o.id + ' twice'); else oid.add(o.id); }
      if (!oid.has(c.example)) E.push(w + ': example is the id of the option the scenario uses');
      if (c.why != null && (!str(c.why) || /[{}]/.test(c.why))) E.push(w + ': why is plain text');
      for (const o of opts) if (o && o.text != null && (!str(o.text) || /[{}]/.test(o.text) || words(o.text) > 40)) E.push(w + ': option ' + o.id + ' text says when the option fits, in at most 40 plain words');
      if (opts.length && opts.some(o => o && o.text == null)) W.push(w + ': give every option a "text" that says when it fits (PLAYBOOK-41: the learner chooses in Before you start)');
    }
  }
  // the learner meets a choice first where it is declared: a task earlier in the plan that depends on it means the choice
  // belongs on that task (the earliest task whose work it changes)
  {
    const order = (pb.phases || []).flatMap(p => p.tasks || []), pos = id => order.indexOf(id);
    for (const id of order) {
      const t = tasks[id]; if (!t || !t.applicable) continue;
      const J = JSON.stringify({ i: t.intro, s: t.steps, p: t.prerequisites, m: t.more });
      const used = new Set([...J.matchAll(/\?([a-z][a-z0-9-]*)=[a-z][a-z0-9-]*:/gi)].map(m => m[1]).concat([...J.matchAll(/"when":"([a-z][a-z0-9-]*)=/gi)].map(m => m[1])));
      for (const cid of used) { const c = CH.get(cid); if (c && pos(c.task) > pos(id)) W.push(id + ': depends on the choice "' + cid + '", which ' + c.task + ' declares later; declare it on the earliest task whose work it changes, where the learner first makes it (PLAYBOOK-41)'); }
    }
  }
  // a choice that inherits another follows its pick until the learner chooses (an independent environment); one with "when"
  // applies only on another choice's option
  for (const [cid, { task, choice: c }] of CH) {
    const w = task + '.choices "' + cid + '"';
    if (c.inherits != null) { const p = CH.get(c.inherits); if (!p || c.inherits === cid) E.push(w + ': inherits names another declared choice'); else if (!(c.options || []).some(o => (p.choice.options || []).some(q => q.id === o.id))) E.push(w + ': inherits ' + c.inherits + ', but no option id is shared, so nothing can be inherited'); }
    if (c.when != null) { const m = S.WHEN.exec(String(c.when).trim()); const p = m && CH.get(m[1]); if (!m || !p || m[1] === cid || !(p.choice.options || []).some(o => o.id === m[2])) E.push(w + ': when is "<another choice>=<one of its options>"'); }
  }
  const pathOk = (p, where) => {
    const c = CH.get(p.choice);
    if (!c) { E.push(where + ': "?' + p.choice + '=' + p.option + ':" names no declared choice (a task\'s "choices")'); return false; }
    if (!(c.choice.options || []).some(o => o.id === p.option)) { E.push(where + ': "' + p.option + '" is not an option of the choice ' + p.choice); return false; }
    return true;
  };
  const whenOk = (x, where) => { if (x == null || x.when == null) return; const p = S.whenOf(x); if (!p) E.push(where + ': when is "<choice>=<option>"'); else pathOk(p, where); };
  // a step table or list (PLAYBOOK-45): a decision table, an access matrix, a checklist
  const blockOk = (b, where) => {
    if (!b || !['table', 'list'].includes(b.type)) { E.push(where + ': a step block is { type: "table", columns, rows } or { type: "list", items }'); return; }
    if (b.title != null && (!str(b.title) || /[{}]/.test(b.title))) E.push(where + ': title is plain text');
    if (b.type === 'table') {
      const n = (b.columns || []).length; if (n < 2 || !(b.columns || []).every(c => str(c) && !/[{}]/.test(c))) E.push(where + ': a table has two or more plain column names');
      if (!Array.isArray(b.rows) || !b.rows.length) E.push(where + ': a table has rows');
      for (const r of b.rows || []) { const cells = Array.isArray(r) ? r : (r && r.cells) || []; if (cells.length !== n) E.push(where + ': a row has ' + cells.length + ' cells for ' + n + ' columns'); for (const c of cells) for (const m of markup(c)) E.push(where + ': ' + m); }
    } else { if (!Array.isArray(b.items) || !b.items.length || !b.items.every(str)) E.push(where + ': a list has text items'); for (const x of b.items || []) for (const m of markup(x)) E.push(where + ': ' + m); }
  };
  // deeper explanations (PLAYBOOK-45): titled by what the learner learns; never the place for a warning the action needs
  const moreOk = (list, where) => {
    if (list == null) return;
    if (!Array.isArray(list)) { E.push(where + ': a list of { title, text }'); return; }
    list.forEach((m, k) => {
      const w = where + '[' + (k + 1) + ']';
      if (!m || !str(m.title) || /[{}]/.test(m.title) || !str(m.text)) { E.push(w + ': every explanation has a plain title and a text'); return; }
      if (/^(learn more|more|details|more information|background)\.?$/i.test(m.title.trim())) E.push(w + ': the title says what the learner will learn ("How access policies combine"), not "' + m.title + '"');
      for (const x of markup(m.text)) E.push(w + ': ' + x);
      whenOk(m, w); for (const b of m.blocks || []) blockOk(b, w + '.blocks');
    });
  };

  let nSteps = 0, nApplicable = 0;
  for (const [id, w] of Object.entries(want.tasks)) {
    const t = tasks[id];
    if (!t) { E.push(id + ': missing'); continue; }
    for (const k of MF) if (!same(t[k], w[k])) E.push(id + '.' + k + ': must be ' + JSON.stringify(w[k]) + ' (methodology field)');
    for (const k of Object.keys(t)) if (!TASK_KEYS.includes(k) && !k.startsWith('_')) W.push(id + ': unknown field "' + k + '"');
    if (!str(t.title)) E.push(id + ': title is empty');
    if (!str(t.objective)) E.push(id + ': objective is empty');
    if (t.intro != null && !str(t.intro)) E.push(id + '.intro: the task introduction is text (what, why, an example, the result, when it applies; PLAYBOOK-44)');
    for (const m of markup(t.intro)) E.push(id + '.intro: ' + m);
    moreOk(t.more, id + '.more');
    if (t.kind !== 'mandatory' && !str(t.when)) E.push(id + ': "when" is empty: a ' + t.kind + ' task says when and why it is needed (PLAYBOOK-6)');
    if (!Array.isArray(t.external)) E.push(id + '.external: must be a list');
    if (t.minutes != null && !posInt(t.minutes)) E.push(id + '.minutes: a positive whole number of minutes');
    if (!t.applicable) { if ((t.steps || []).length) E.push(id + ': not applicable in this scope, so it has no steps'); continue; }
    nApplicable++;
    for (const p of t.people || []) if (!cast.has(p)) E.push(id + ': person ' + p + ' is not in the cast');
    if (t.scene && t.scene.person && !cast.has(t.scene.person)) E.push(id + ': scene person ' + t.scene.person + ' is not in the cast');
    if (t.prerequisites != null && !Array.isArray(t.prerequisites)) E.push(id + '.prerequisites: must be a list');
    for (const p of t.prerequisites || []) prereq(p, id);
    const st = t.steps || [], own = new Map(st.map(s => [s.id, s]));
    if (st.length < 2 || st.length > 6) E.push(id + ': ' + st.length + ' steps; an applicable task has 2 to 6 (PLAYBOOK-3)');
    if (st.length && st.every(s => s.optional)) E.push(id + ': every step is optional; at least one is not (METHODOLOGY-14)');
    // done: observable conditions; one tied to a conditional step holds only when the learner's answer includes that step
    if (!Array.isArray(t.done) || !t.done.some(d => str(typeof d === 'string' ? d : d && d.text))) E.push(id + ': "done" needs at least one observable condition');
    for (const d of Array.isArray(t.done) ? t.done : []) if (d && typeof d === 'object') {
      if (!str(d.text)) E.push(id + '.done: every condition has text');
      if (!own.has(d.step) || !own.get(d.step).applies) E.push(id + '.done: "' + (d.text || '') .slice(0, 40) + '" is tied to ' + d.step + ', which is not a step of ' + id + ' with "applies"');
    } else if (!str(d)) E.push(id + '.done: an empty condition');
    if (t.done && t.done.length && t.done.every(d => d && typeof d === 'object')) E.push(id + '.done: at least one condition holds whatever the learner answers');
    const scene = t.scene || {};
    if (scene.at != null && !(posInt(scene.at) && st[0] && scene.at <= (st[0].actions || []).length)) E.push(id + '.scene.at: an action of the first step (1 to ' + ((st[0] && st[0].actions) || []).length + ')');
    const ctxText = delText([...(t.deliverables || []), ...(t.inputs || []).map(i => i.deliverable)]);
    st.forEach((s, i) => {
      nSteps++;
      const sid = id + '.s' + (i + 1), raw = Array.isArray(s.actions) ? s.actions : [], acts = raw.map(S.actText), verifies = S.verifyList(s.verify);
      // command actions: the complete command, where it runs, and every placeholder explained (PLAYBOOK-42)
      raw.forEach((a, k) => {
        if (typeof a === 'string') return;
        const w = sid + ' action ' + (k + 1);
        if (!S.isCommand(a)) { E.push(w + ': an action is text or a command action { do, cmd, where, params }'); return; }
        for (const x of Object.keys(a)) if (!['do', 'cmd', 'where', 'params'].includes(x) && !x.startsWith('_')) W.push(w + ': unknown field "' + x + '"');
        if (!str(a.do)) E.push(w + ': "do" says what the command does, in the instruction language');
        if (!str(a.cmd)) E.push(w + ': "cmd" is the complete command, exactly as typed');
        if (!str(a.where) || /[{}]/.test(a.where) || words(a.where) > 8) E.push(w + ': "where" names where it runs in at most eight plain words (for example "Linux shell, as infaagent")');
        if (a.params != null && !Array.isArray(a.params)) E.push(w + ': params must be a list');
        for (const p of Array.isArray(a.params) ? a.params : []) {
          if (!p || !str(p.name) || !str(p.means) || /[{}]/.test(p.means)) { E.push(w + ': every parameter has a name and a plain "means"'); continue; }
          if (str(a.cmd) && !a.cmd.includes(p.name)) E.push(w + ': the parameter ' + p.name + ' is not in the command');
        }
      });
      verifies.forEach((v, k) => { if (!str(v)) E.push(sid + '.verify' + (verifies.length > 1 ? '[' + (k + 1) + ']' : '') + ': empty'); });
      // implementation paths: every "?choice=option:" names a declared choice; an option with no line of its own, where another has, is a gap
      const lined = new Map();
      const scan = (x, where) => { for (const p of S.pathsOf(S.actText(x))) if (pathOk(p, where)) { if (!lined.has(p.choice)) lined.set(p.choice, new Set()); lined.get(p.choice).add(p.option); } };
      String(s.instruction || '').split(/\n\s*\n/).forEach((x, k) => { if (k === 0 && S.pathOf(x)) E.push(sid + ': the lead paragraph holds for every path (put a path on a later paragraph)'); else scan(x, sid + '.instruction'); });
      acts.forEach((a, k) => scan(a, sid + ' action ' + (k + 1)));
      verifies.forEach(v => scan(v, sid + '.verify'));
      for (const x of s.troubleshoot || []) whenOk(x, sid + '.troubleshoot');
      whenOk(tipOf(s.tip), sid + '.tip');
      for (const p of s.prerequisites || []) whenOk(p, sid + ' prerequisite "' + (p && p.id) + '"');
      for (const [c, got] of lined) for (const o of CH.get(c).choice.options) if (!got.has(o.id)) W.push(sid + ': the ' + o.label + ' path of "' + c + '" has no line of its own while another path has; a learner on ' + o.label + ' must be able to follow the step (PLAYBOOK-41)');
      if (s.id !== sid) E.push(id + ' step ' + (i + 1) + ': id must be ' + sid);
      if (s.activity != null && !S.ACTIVITIES.includes(s.activity)) E.push(sid + '.activity: one of ' + S.ACTIVITIES.join(', ') + ' (PLAYBOOK-46)');
      if (s.place != null) {
        const pl = Array.isArray(s.place) ? s.place : [s.place];
        if (!pl.length || !pl.every(str)) E.push(sid + '.place: where the work happens, as text or one line per path (PLAYBOOK-47)');
        pl.forEach(x => { for (const m of markup(x)) E.push(sid + '.place: ' + m); const p = S.pathOf(x); if (p) pathOk(p, sid + '.place'); else if (pl.length > 1) E.push(sid + '.place: several places are one per path ("?choice=option: …")'); if (S.unpath(x).split(/\s+>\s+/).some(seg => words(seg.replace(/\{[a-z]+:([^{}]+)\}/g, '$1')) > 6)) E.push(sid + '.place: each part of the place is at most six words ("Administrator > User Roles")'); });
      }
      moreOk(s.more, sid + '.more');
      if (s.blocks != null) { if (!Array.isArray(s.blocks)) E.push(sid + '.blocks: must be a list'); else s.blocks.forEach((b, k) => blockOk(b, sid + '.blocks[' + (k + 1) + ']')); }
      if (s.when != null) { whenOk(s, sid); if (!s.optional && !st.some(o => o !== s && !o.when && !o.optional)) E.push(sid + '.when: the task keeps at least one step on every path'); }
      if (steps.has(s.id)) E.push(s.id + ': id twice'); steps.add(s.id);
      for (const k of Object.keys(s)) if (!STEP_KEYS.includes(k) && !k.startsWith('_')) W.push(sid + ': unknown field "' + k + '"');
      if (!str(s.title)) E.push(sid + ': title is empty'); else if (/[{}]/.test(s.title)) E.push(sid + ': no instruction markup in a title');
      if (s.short != null && (!str(s.short) || /[{}]/.test(s.short) || words(s.short) > 6)) E.push(sid + '.short: the title in at most six plain words (the plan and the step bar use it)');
      if (!KINDS.includes(s.kind)) E.push(sid + ': kind must be one of ' + KINDS.join(', '));
      if (!str(s.instruction)) E.push(sid + ': instruction is empty');
      for (const k of ['actions', 'alternatives', 'troubleshoot', 'prerequisites']) if (s[k] !== undefined && !Array.isArray(s[k])) E.push(sid + '.' + k + ': must be a list');
      for (const a of s.alternatives || []) { if (!str(a.title) || !str(a.text)) E.push(sid + ': every alternative needs a title and a text'); else if (/[{}]/.test(a.title)) E.push(sid + ': no instruction markup in an alternative title'); }
      for (const x of s.troubleshoot || []) if (!str(x.problem) || !str(x.fix)) E.push(sid + ': every troubleshooting entry needs a problem and a fix');
      if (/<[a-z/][^>]*>/i.test(JSON.stringify(s))) W.push(sid + ': contains HTML; it shows as text (use the instruction language)');
      // the instruction language, in every text of the step (titles are plain)
      const texts = strings({ i: s.instruction, w: s.why, a: acts, v: s.verify, t: tipOf(s.tip) && tipOf(s.tip).text, x: s.troubleshoot, o: (s.alternatives || []).map(a => a.text), ap: s.applies, pr: s.practice && [s.practice.why, s.practice.note] });
      if (s.practice && s.practice.note != null) for (const x of [].concat(s.practice.note)) { const p = S.pathOf(x); if (p) pathOk(p, sid + '.practice.note'); }
      const bad = new Set(); for (const x of texts) for (const m of markup(x)) bad.add(m);
      for (const m of bad) E.push(sid + ': ' + m);
      for (const a of acts) { const b = /\*\*([^*]+)\*\*/.exec(a); if (b && (/[›>]/.test(b[1]) || (words(b[1]) <= 3 && /^[A-Z]/.test(b[1]) && b[1].split(/\s+/).every(x => /^[A-Z0-9]/.test(x))))) { W.push(sid + ': **' + b[1] + '** looks like a product control; write {btn:…}, {nav:…}, {field:…} or {opt:…} (PLAYBOOK-16)'); break; } }
      // anchors: an action number of this step
      const anchor = (at, what) => { if (at != null && !(posInt(at) && at <= acts.length)) E.push(sid + '.' + what + ': "at" is an action of this step (1 to ' + acts.length + ')'); };
      const tp = tipOf(s.tip); if (tp) { if (!str(tp.text)) E.push(sid + '.tip: text is empty'); anchor(tp.at, 'tip'); }
      (s.troubleshoot || []).forEach((x, k) => {
        anchor(x.at, 'troubleshoot[' + (k + 1) + ']');
        // items: the repeat items a note belongs to (by key value); shown only with those items
        if (x.items == null) return;
        const keys = s.repeat ? (s.repeat.items || []).map(it => it && it[s.repeat.key || 'name']) : null;
        if (!keys) E.push(sid + '.troubleshoot[' + (k + 1) + ']: items name repeat items; this step has no repeat');
        else if (!Array.isArray(x.items) || !x.items.length) E.push(sid + '.troubleshoot[' + (k + 1) + ']: items is a list of repeat item names');
        else for (const n of x.items) if (!keys.includes(n)) E.push(sid + '.troubleshoot[' + (k + 1) + ']: "' + n + '" is not an item of the repeat');
      });
      // repeat: the step's actions for each item, with that item's values
      const r = s.repeat;
      if (r != null) {
        const key = r.key || 'name', items = Array.isArray(r.items) ? r.items : [];
        if (!str(r.noun) || /[{}]/.test(r.noun)) E.push(sid + '.repeat: noun names one item in plain words (for example "domain")');
        if (!items.length) E.push(sid + '.repeat: items are empty');
        else if (items.length < 2) W.push(sid + '.repeat: one item; a repeat is for two or more');
        if (!acts.length) E.push(sid + '.repeat: a repeated step has actions');
        for (const k of Object.keys(r)) if (!['noun', 'from', 'key', 'items', 'order', 'sub', 'lead', 'done'].includes(k)) W.push(sid + '.repeat: unknown field "' + k + '"');
        for (const k of ['lead', 'done', 'sub', 'order', 'from']) if (r[k] != null && (!str(r[k]) || (k !== 'sub' && /[{}]/.test(r[k])))) E.push(sid + '.repeat.' + k + ': plain text');
        const seen = new Set();
        for (const it of items) {
          if (!it || typeof it !== 'object' || !str(it[key])) { E.push(sid + '.repeat: every item has "' + key + '"'); continue; }
          if (seen.has(it[key])) E.push(sid + '.repeat: "' + it[key] + '" twice'); seen.add(it[key]);
          if (ctxText && !ctxText.includes(String(it[key]).toLowerCase())) W.push(sid + '.repeat: "' + it[key] + '" is not in the task\'s deliverable or its inputs (keep the worked example consistent)');
          for (const a of [...acts, ...verifies].filter(str)) { const g = guardOf(a); if (g && !it[g]) continue; for (const k of vKeys(a)) if (it[k] == null || it[k] === '') E.push(sid + '.repeat: item "' + it[key] + '" has no "' + k + '" for {v:' + k + '}'); }
        }
      } else for (const x of [...acts, ...verifies, s.instruction].filter(str)) { if (vKeys(x).length) { E.push(sid + ': {v:…} values belong to a repeated step (repeat)'); break; } }
      for (const a of acts) if (guardOf(a) && !r) E.push(sid + ': a "?' + guardOf(a) + ':" action belongs to a repeated step');
      for (const p of s.prerequisites || []) prereq(p, sid);
      // a learner-answered applicability question: only the step's work and the criteria tied to it follow the answer (PLAYBOOK-8)
      if (s.applies != null) {
        const a = s.applies;
        if (!str(a.question)) E.push(sid + '.applies: question is empty'); else if (/[{}]/.test(a.question)) E.push(sid + '.applies: the question is plain text (it is a heading and the line of the answer); put a link in "unsure" or "means"');
        if (!str(a.means)) E.push(sid + '.applies: "means" says what Yes adds');
        if (a.label != null && (!str(a.label) || /[{}]/.test(a.label))) E.push(sid + '.applies.label: a short plain statement of what Yes means (shown with the answer)');
        if (!a.example || typeof a.example.answer !== 'boolean' || !str(a.example.text)) E.push(sid + '.applies: example is the scenario\'s answer { answer: true|false, text }');
        if (!st.some(o => o !== s && !o.optional && !o.applies)) E.push(sid + '.applies: the task keeps at least one step that always applies');
      }
      if (s.decision != null) whenOk(s.decision, sid + '.decision');
      for (const a of s.alternatives || []) { whenOk(a, sid + ' alternative "' + ((a && a.title) || '?') + '"'); if (a && a.when != null && s.decision != null) E.push(sid + ': an alternative of a decision takes no "when"; put "when" on the decision'); }
      if (s.decision != null) {
        const d = s.decision, n = (s.alternatives || []).length;
        if (!str(d.question)) E.push(sid + '.decision: question is empty');
        if (n < 2) E.push(sid + '.decision: a decision chooses among two or more alternatives');
        if (!(Number.isInteger(d.choice) && d.choice >= 1 && d.choice <= n)) E.push(sid + '.decision: choice is the number of the chosen alternative (1 to ' + n + ')');
        if (!cast.has(d.by)) E.push(sid + '.decision: "by" is a person of the cast');
      }
      if (s.practice && s.practice.note != null && ![].concat(s.practice.note).every(x => str(x) && words(S.unpath(x)) <= 30)) E.push(sid + '.practice.note: at most 30 words (or one line per path): what differs in the simulation');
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
      if (b.type === 'tree') {
        const ids = new Set(), items = b.items || [];
        for (const x of items) { if (!str(x.id) || ids.has(x.id)) E.push(id + ' ' + where + ': every tree item has its own id'); ids.add(x.id); if (!str(x.label)) E.push(id + ' ' + where + ': a tree item needs a label'); el(x, where);
          for (const a of x.attrs || []) { if (!str(a.label) || !str(a.value)) E.push(id + ' ' + where + ': an attribute needs a label and a value'); if (a.step != null) el(a, where); } }
        const par = new Map(items.map(x => [x.id, x.parent]));
        for (const x of items) {
          if (x.parent != null && !ids.has(x.parent)) E.push(id + ' ' + where + ': the parent "' + x.parent + '" of "' + x.id + '" is not an item of the tree');
          for (let p = x.parent, k = 0; p != null; p = par.get(p), k++) if (p === x.id || k > items.length) { E.push(id + ' ' + where + ': "' + x.id + '" is its own ancestor'); break; }
        }
      }
      if (['fields', 'list', 'table', 'tree'].includes(b.type) && !(b.items || b.rows || []).length) E.push(id + ' ' + where + ': empty');
    });
    for (const s of own) if (!used.has(s) && !Object.values(dels).some(o => o.task === w.task && o !== d && JSON.stringify(o.blocks).includes('"' + s + '"'))) W.push(s + ': adds nothing to ' + w.task + '\'s outcome (contract section 3)');
  }
  // cross-references (PLAYBOOK-48): every {ref:ID} names a task, a step or a deliverable of this playbook
  const refWhere = (x, where) => { for (const id of S.refsIn(x)) if (!S.refTarget(pb, id)) E.push(where + ': {ref:' + id + '} names no task, step or deliverable of this playbook'); };
  for (const [id, t] of Object.entries(tasks)) { refWhere(strings({ ...t, steps: undefined }).join('\n'), id); for (const s of t.steps || []) refWhere(strings(s).join('\n'), s.id || id); }
  for (const [id, d] of Object.entries(dels)) refWhere(strings(d).join('\n'), id);
  // What's next (PLAYBOOK-50): a few recommendations after the plan, never part of it
  if (pb.next != null) {
    if (!Array.isArray(pb.next) || pb.next.length > 6) E.push('next: a list of at most six recommendations');
    else pb.next.forEach((x, k) => {
      const w = 'next[' + (k + 1) + ']';
      if (!x || !str(x.title) || /[{}]/.test(x.title) || !str(x.text)) { E.push(w + ': title (plain) and text (what it is and why it may be valuable here)'); return; }
      if (!str(x.first)) E.push(w + ': "first" is a sensible first step');
      for (const m of markup(x.text + '\n' + (x.first || ''))) E.push(w + ': ' + m);
      refWhere(x.text + '\n' + (x.first || ''), w);
    });
  }
  // a decision explains itself through the deliverable: a text element tagged to its step
  for (const t of Object.values(tasks)) for (const s of (t.applicable && t.steps) || []) if (s.decision && !Object.values(dels).some(d => d.task === t.id && (d.blocks || []).some(b => b.type === 'text' && b.step === s.id)))
    W.push(s.id + '.decision: no text element of ' + t.id + '\'s deliverable is tagged to this step; it explains the scenario\'s decision');
  return { E, W, stats: { phases: (pb.phases || []).length, tasks: Object.keys(tasks).length, applicable: nApplicable, steps: nSteps, deliverables: Object.keys(dels).length } };
}

module.exports = { validate, markup, KINDS, BLOCKS, MARKS };
