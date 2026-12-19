'use strict';
/**
 * Implementation Playbook: the authoring pack (CREATION.md "Generation"). After the user's approval of the plan and once the
 * shared scenario is written, pack prepares everything parallel authors need, so that no author repeats another's work:
 *
 *   _internal/playbook/playbook.json        from the skeleton, with the scenario's title, subtitle, organization and cast (kept when it exists)
 *   _internal/playbook/parts/<phase>.json   one part per phase (parts.js; an existing part is kept)
 *   _internal/playbook/knowledge/<task>.md  the task's product knowledge (knowledge.js; cached across generations)
 *   _internal/playbook/briefs/<phase>.md    one author's brief: the phase's tasks as the methodology and its research state them,
 *                                           the deliverable contracts of its inputs, the practice guides, the files to write and check
 *   _internal/playbook/pack.json            what was prepared (counts, knowledge statistics)
 *
 *   pack(dir, { onProgress })   Promise<{ E, W, phases, knowledge, files }>
 *   sections(text, re)          { id: section text } of a Markdown file by its "### <id> …" headings
 *   uses(pb, words)             the tasks whose content names these words (for a scenario change: which tasks to re-author)
 */
const fs = require('fs'), path = require('path');
const PLAN = require('./plan.js'), SK = require('./skeleton.js'), SC = require('./scenario.js'), PARTS = require('./parts.js'), KN = require('./knowledge.js');
const CTX = require('./context.js'), PR = require('./practice.js'), PATHS = require('../platform/paths.js');

const I = dir => path.join(dir, '_internal', 'playbook');
const rel = f => path.relative(PATHS.ENGINE, f).split(path.sep).join('/');
// "### CDGC-T08 Title" … up to the next heading of the same or a higher level
function sections(text, prefix) {
  const out = {}, lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), re = new RegExp('^' + prefix + '-[TP][0-9]{2}$');
  let id = null, lvl = 0, buf = [];
  for (const l of lines) {
    const h = /^(#{2,4})\s+(\S+)/.exec(l);
    if (h && id && (h[1].length <= lvl || /-P[0-9]{2}$/.test(id))) { out[id] = buf.join('\n').trim(); id = null; }   // a phase: its introduction only
    if (h && !id && re.test(h[2])) { id = h[2]; lvl = h[1].length; buf = []; }
    if (id) buf.push(l);
  }
  if (id) out[id] = buf.join('\n').trim();
  return out;
}
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(x => strings(x, out)); else if (v && typeof v === 'object') Object.values(v).forEach(x => strings(x, out)); return out; };
function uses(pb, words) {
  const w = String(words || '').toLowerCase().trim(); if (!w) return [];
  const out = [];
  for (const [id, t] of Object.entries(pb.tasks || {})) {
    const own = strings(t).join('\n').toLowerCase(), dels = strings((t.deliverables || []).map(d => (pb.deliverables || {})[d])).join('\n').toLowerCase();
    const n = (own + '\n' + dels).split(w).length - 1;
    if (n) out.push({ task: id, title: t.title, mentions: n });
  }
  return out;
}

// the practice guides an author may link: the built collection's index, else the plan's sequence with the references' chapters
function practiceGuides(scope) {
  const q = scope.request || {}; if (!q.practice) return null;
  const src = PR.load(scope);
  if (src && !src.E.length) return src.index.guides.map(g => ({ id: g.id, title: g.title, chapters: g.chapters.map(c => c.title), examples: (g.examples || []).slice(0, 8) }));
  const dir = PATHS.isId(q.practice) ? PATHS.resolveStored(q.practice) : path.resolve(path.dirname(scope.file), q.practice);
  let r; try { r = JSON.parse(fs.readFileSync(path.join(dir, '_internal', 'compose', 'request.json'), 'utf8')); } catch (e) { return []; }
  return (r.sequence || []).map(s => { const d = PATHS.resolveStored(String(s.reference).replace(/@.*$/, '')); let st = {}; try { st = JSON.parse(fs.readFileSync(path.join(d, '_internal', 'story.json'), 'utf8')); } catch (e) { /* not found */ }
    return { id: path.basename(d), title: st.title || path.basename(d), chapters: (st.chapters || []).map(c => c.title), examples: [] }; });
}

async function pack(dir, opts = {}) {
  const E = [], W = [], scope = PLAN.resolveScope(dir);
  if (scope.E.length) return { E: scope.E, W: scope.W || [] };
  const q = scope.request, m = scope.m;
  if (!(q.approval && q.approval.approved)) return { E: ['the plan is not approved: show it to the user and record the answer (factory.js approve ' + PATHS.store(dir) + ' --statement "…")'], W };
  const stale = PLAN.staleApproval(q);
  if (stale) return { E: ['the approval is for another plan (' + stale + '): show the changed plan to the user and record the answer again (factory.js approve ' + PATHS.store(dir) + ' --statement "…")'], W };
  const ctx = CTX.of(q), cc = CTX.check(q); if (cc.E.length) return { E: cc.E, W };
  const sc = SC.load(dir); if (!sc) return { E: ['no scenario: write ' + SC.fileOf(dir) + ' first (CREATION.md "The shared scenario")'], W };
  const sv = SC.check(sc, scope, { forms: ctx.forms }); if (sv.E.length) return { E: sv.E, W: sv.W };
  W.push(...sv.W);
  // playbook.json: the skeleton with the scenario's playbook-level text (an existing one is kept)
  const pf = path.join(I(dir), 'playbook.json');
  let pb;
  if (fs.existsSync(pf)) pb = JSON.parse(fs.readFileSync(pf, 'utf8'));
  else {
    pb = SK.build(scope);
    for (const k of ['title', 'subtitle', 'product']) if (sc[k]) pb[k] = sc[k];
    pb.scenario = { organization: { name: sc.organization.name, kind: sc.organization.kind, summary: sc.organization.summary }, problem: sc.problem || '', goal: sc.goal || '', example_label: sc.example_label || '',
      cast: SK.castOf(sc) };
    fs.writeFileSync(pf, JSON.stringify(pb, null, 2) + '\n');
  }
  const parts = PARTS.init(dir, scope, pb);
  // the scenario's implementation choices (PLAYBOOK-41), declared on the earliest task they affect (a part that already declares
  // a choice keeps the author's version)
  const CHS = Array.isArray(sc.choices) ? sc.choices : [];
  for (const pid of m.order) {
    const f = PARTS.fileOf(dir, pid); if (!fs.existsSync(f)) continue;
    const part = JSON.parse(fs.readFileSync(f, 'utf8')); let changed = false;
    for (const c of CHS) { const t = part.tasks && part.tasks[c.task]; if (!t || (t.choices || []).some(x => x.id === c.id)) continue;
      t.choices = [...(t.choices || []), { id: c.id, question: c.question, options: c.options, example: c.example, ...(c.why ? { why: c.why } : {}), ...(c.inherits ? { inherits: c.inherits } : {}), ...(c.when ? { when: c.when } : {}) }]; changed = true; }
    if (changed) fs.writeFileSync(f, JSON.stringify(part, null, 2) + '\n');
  }
  // knowledge: once per task, cached across generations
  const kn = await KN.prepare(m, { extra: sc.knowledge || {}, forms: ctx.forms, onProgress: opts.onProgress });
  if (kn.E && kn.E.length) W.push(...kn.E);
  const KD = path.join(I(dir), 'knowledge'); fs.mkdirSync(KD, { recursive: true });
  for (const [id, got] of Object.entries(kn.tasks || {})) if (scope.tasks[id] !== 'not-applicable') fs.writeFileSync(path.join(KD, id + '.md'), KN.brief(id, got));
  // briefs
  const MDT = sections(fs.readFileSync(m.file, 'utf8'), m.meta.prefix);
  const found = require('../knowledge/methodology.js').find(m.meta.id), RES = found && found.research ? sections(fs.readFileSync(found.research, 'utf8'), m.meta.prefix) : {};
  const producer = {}; for (const t of Object.values(m.tasks)) for (const d of t.deliverables) producer[d.id] = t.id;
  const guides = practiceGuides(scope), BD = path.join(I(dir), 'briefs'); fs.mkdirSync(BD, { recursive: true });
  // the practice guide's authoring pack holds the recorded steps of each guide: the exact labels of the product's create procedures
  const pdir = q.practice ? (PATHS.isId(q.practice) ? PATHS.resolveStored(q.practice) : path.resolve(path.dirname(scope.file), q.practice)) : null;
  const ppack = pdir && fs.existsSync(path.join(pdir, '_internal', 'compose', 'pack.md')) ? path.join(pdir, '_internal', 'compose', 'pack.md') : null;
  const files = [];
  for (const pid of m.order) {
    const ph = m.phases[pid], o = [];
    o.push('# Author brief: ' + pid + ' ' + ph.name, '',
      '- Playbook: `' + PATHS.store(dir) + '` (' + m.meta.id + ' ' + m.meta.version + ', ' + m.meta.status + '); context: ' + (ctx.type || 'general') + (ctx.type === 'customer' ? ' (customer-inspired: never name the customer)' : ''),
      '- Write only `' + rel(PARTS.fileOf(dir, pid)) + '` (its tasks and their deliverables). Never edit playbook.json, scenario.json or another phase\'s part.',
      '- Check: `node factory/factory.js playbook check ' + PATHS.store(dir) + ' --part ' + pid + '` until it reports no errors; resolve or justify each warning.',
      '- Standards: factory/standards/playbooks/PLAYBOOK.md (all of it, sections 7 and 8 are the authoring rules), docs/contracts/playbook.md section 3 (the fields), factory/standards/shared/PRODUCT-DOCS.md.',
      '- Every action executable from the page alone (PLAYBOOK-42): where, what, which values and where they come from, what must exist, how to verify, how to recover. Commands as command actions with every placeholder explained; secrets always placeholders. The scenario’s choices are examples, never requirements (PLAYBOOK-41, -43): list the environment assumptions each task rests on; follow the declared choices below with `?<choice>=<option>:` paths, complete for every option.',
      '- The learning experience (PLAYBOOK-44 to -51): every task opens with an `intro` (what it is, why, a short example, the result, when it may not apply: about 50 to 90 words, never the title again); every step has an `activity` and, for configuration and setup, a `place`; a lead of 15 to 35 words, then the actions; notes beside the actions they affect; background in titled `more` explanations (never a warning or a required parameter); design and assessment steps use a step table (`blocks`); `{ref:ID}` for every other task, step or deliverable (never a bare id); `{svc:}` for a service named inside another; offer reuse of what learners commonly already have (PLAYBOOK-51). Read both editorial perspectives of PLAYBOOK-33.',
      '- The shared scenario: `' + rel(SC.fileOf(dir)) + '` (read all of it). Use its names, values, people and decisions exactly; a value it lacks is yours to choose only when no other phase needs it, and you report it.' + ((SC.load(dir) || {}).access ? ' Its `access` is the one access model: assign stakeholders and grant permissions only as it says.' : ''),
      '- Product knowledge: `' + rel(KD) + '/<task>.md` per task (prepared). More: `node factory/factory.js knowledge search "<words>" --for methodology:' + m.meta.id + '`.',
      ...(ppack ? ['- Recorded product procedures: `' + rel(ppack) + '` holds the recorded steps of every practice guide, with the exact labels of pages, fields and buttons; use them for the create procedures they cover (recorded evidence is the source of truth for the screens it shows).'] : []), '');
    o.push('## Phase', '', 'Purpose: ' + ph.purpose, 'Exit criteria: ' + ph.exit + (ph.condition ? '\nCondition: ' + ph.condition : ''), '');
    for (const tid of ph.tasks) {
      const t = m.tasks[tid];
      o.push('## ' + tid + ' ' + t.title + ' (' + t.kind + ', ' + scope.tasks[tid] + ')', '');
      if (scope.tasks[tid] === 'not-applicable') { o.push('Not applicable in this scope: write title, objective and "when" only, no steps.', ''); continue; }
      o.push('### The methodology', '', MDT[tid] || '(not found)', '', '### Research (where to look; not approved)', '', RES[tid] || '(none)', '', '### Knowledge', '', '`' + rel(path.join(KD, tid + '.md')) + '`', '');
      const ins = t.inputs.map(i => i.id).filter(d => producer[d] && m.tasks[producer[d]].phase !== pid);
      if (ins.length) { o.push('### Inputs from other phases (their contracts: use these values)', ''); for (const d of ins) { const c = (sc.contracts || {})[d]; o.push('- ' + d + ' (from ' + producer[d] + '): ' + (c ? c.summary + (c.values ? ' Values: ' + c.values.join(', ') : '') : 'no contract in the scenario: keep to the scenario\'s records')); } o.push(''); }
      const own = t.deliverables.map(d => d.id).filter(d => (sc.contracts || {})[d]);
      if (own.length) { o.push('### Contracts this task must honour (other phases rely on them)', ''); for (const d of own) o.push('- ' + d + ': ' + sc.contracts[d].summary + (sc.contracts[d].values ? ' Values: ' + sc.contracts[d].values.join(', ') : '')); o.push(''); }
      const chHere = CHS.filter(c => c.task === tid), chBefore = CHS.filter(c => c.task !== tid && m.order.flatMap(p => m.phases[p].tasks).indexOf(c.task) < m.order.flatMap(p => m.phases[p].tasks).indexOf(tid));
      if (chHere.length || chBefore.length) { o.push('### Implementation choices (PLAYBOOK-41)', '', ...chHere.map(c => '- Declared on this task (already in your part): `' + c.id + '`: ' + c.question + ' Options: ' + c.options.map(x => x.id + ' (' + x.label + ')').join(', ') + '; the scenario uses ' + c.example + (c.inherits ? '; it follows `' + c.inherits + '` until the learner chooses' : '') + (c.when ? '; it applies only when ' + c.when : '') + '. Give every option a complete path and a `text` saying when it fits (the learner chooses in Before you start).'), ...chBefore.map(c => '- Declared earlier on ' + c.task + ': `' + c.id + '` (' + c.options.map(x => x.id).join(', ') + '). Where this task’s work differs by option, give each its path.'), ''); }
      const env = (sc.environment || []).filter(x => x.created_by === tid); if (env.length) { o.push('### Environment objects this task creates (later tasks name them as prerequisites)', '', ...env.map(x => '- `' + x.id + '`: ' + x.what), ''); }
    }
    if (guides) {
      o.push('## Practice guides (link only where a guide teaches exactly what the step does; PLAYBOOK-12, 13)', '');
      for (const g of guides) o.push('- `' + g.id + '` ' + g.title + ': chapters ' + g.chapters.map((c, i) => (i + 1) + ' ' + c).join('; ') + (g.examples.length ? '. Simulation values: ' + g.examples.join(', ') : ''));
      o.push('');
    }
    const f = path.join(BD, pid + '.md'); fs.writeFileSync(f, o.join('\n')); files.push(rel(f));
  }
  const summary = { packed_at: new Date().toISOString(), phases: m.order, parts_written: parts, knowledge: kn.stats || null, knowledge_key: kn.key || null, practice_guides: guides ? guides.length : 0 };
  fs.writeFileSync(path.join(I(dir), 'pack.json'), JSON.stringify(summary, null, 2) + '\n');
  return { E, W, phases: m.order, parts, knowledge: kn.stats, files };
}

module.exports = { pack, sections, uses, practiceGuides };
