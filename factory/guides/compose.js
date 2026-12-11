#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder — Guide composition, C1: request, selection and coverage (deterministic part).
 * The interactive-guide path, independent of the customer demo workflow (docs/history/GUIDE-COMPOSITION-PLAN.md). It uses only
 * shared infrastructure (paths, the Reference Library) and guide code (task catalogs, guide sources and evidence).
 *
 *   list [--json]   the composition view of every Guide Reference: task, chapters and learner steps, prerequisites,
 *                   where it starts and ends (application, from the recorded page titles), its relations to other
 *                   references (catalog requires / "(Tn)" prerequisites; entry tasks that end where it starts; learner
 *                   prerequisites that name what another reference teaches) and catalog tasks without a guide
 *   check <dir>     validates <dir>/_internal/compose/request.json (the AI's plan, factory/standards/guides/COMPOSITION.md) and
 *                   prints the plan for the user's single approval; writes nothing
 *   pack <dir>      approved plan only: verifies each reference (validated revision, sources unchanged, pinned evidence
 *                   reproducible here), then writes _internal/compose/pins.json and pack.md (the authoring input of C2/C3).
 *                   A reference that cannot be verified is refused, never re-pinned. Also writes the C3 context pack.
 *   context <dir>   approved and pinned plan: (re)writes _internal/context/context-pack.md, the input of the guide's
 *                   business context (factory/guides/context.js, COMPOSITION.md 7); pins unchanged
 *
 * Output folders: experiences/<context>/<product>/guides/<guide>/ (a guide of several products: cross-product). A customer guide lives in the customer's context
 * (its slug, next to the customer's profile); a guide without a customer names its own context (a use case, product
 * overview or learning objective).
 */
const fs = require('fs'), path = require('path'), os = require('os');
const PATHS = require('../platform/paths.js'), L = require('../library/library.js'), TK = require('./tasks.js'), WR = require('../content/writing.js'), M = require('../platform/metrics.js');
const REASONS = ['covered', 'unnecessary', 'excluded'];   // why a foundational reference is left out (COMPOSITION.md 3)

const { readJSON } = require('../platform/util.js');
const die = m => { console.error('ERROR: ' + m); process.exit(1); };
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const GENERAL = 'general';
const plain = s => String(s || '').replace(/\*\*/g, '');

// ---- the composition view of one Guide Reference ----
// F1: the recording's catalog when it is available; otherwise the task snapshot the reference keeps (recording.json)
function catalogTask(src, I) {
  const c = TK.loadCatalog(src.recording);
  if (!c) { const r = I && readJSON(path.join(I, 'recording.json')); return r && r.task ? { task: r.task, catalog: { catalog: { revision: r.task.catalog_revision } } } : { task: null, catalog: null }; }
  const id = src.catalog?.task, [a, b] = src.steps || [];
  const task = c.catalog.tasks.find(t => id ? t.id === id : t.steps[0] === a && t.steps[1] === b) || null;   // unpinned guides: same step range
  return { task, catalog: c };
}
// the application a task starts and ends in: the first part of the recorded page title of its first and last screen
function where2(I, rec) {
  const flow = readJSON(path.join(I, 'flow.json')), man = (readJSON(path.join(I, 'recording.json')) || {}).manifest || readJSON(PATHS.internal(PATHS.recordings('guides', rec || ''), 'captures-manifest.json'));
  if (!flow || !man || !flow.steps.length) return { starts: null, ends: null };
  const app = k => String((man.captures.find(c => c.node_key === k) || {}).source_name || '').split(' | ')[0].trim() || null;
  return { starts: app(flow.steps[0].node_key), ends: app(flow.steps[flow.steps.length - 1].node_key) };
}
function info(e) {
  const dir = PATHS.resolveStored(e.path), I = PATHS.internal(dir);
  const src = readJSON(path.join(I, 'source.json')) || {}, g = readJSON(path.join(I, 'guide.json')) || {}, story = readJSON(path.join(I, 'story.json')) || {};
  const role = id => g.steps?.[id]?.role || 'action';
  const chapters = (story.chapters || []).map(c => ({ title: c.title, steps: c.steps.map(s => ({ id: s.id, role: role(s.id), title: s.title, text: plain((s.narration || [])[0] || '') })) }));
  const learner = chapters.flatMap(c => c.steps).filter(s => /action|review/.test(s.role));
  const { task, catalog } = catalogTask(src, I);
  return { id: e.id, path: e.path, title: e.title, state: e.state, revision: e.revision, superseded_by: e.superseded_by || null,
    summary: e.summary, products: e.products, capabilities: e.capabilities, also_known_as: e.also_known_as || [],
    product: g.task?.product || '', goal: g.task?.goal || '', minutes: g.task?.minutes || null, prerequisites: g.task?.prerequisites || [],
    outcome: g.task?.outcome || '', achieved: g.task?.achieved || [], next: g.task?.next || [],
    chapters, learner_steps: learner.length, actions: learner.filter(s => s.role === 'action').length, groups: (g.groups || []).map(x => x.title),
    choices: (g.content_choices || []).map(c => ({ field: c.field, recorded: c.recorded, chosen: c.chosen, kind: c.kind })),
    recording: src.recording, steps: src.steps, evidence_fingerprint: src.evidence_fingerprint || null, ...where2(I, src.recording),
    task: task ? { id: task.id, title: task.title, requires: task.requires || [], prerequisites: task.prerequisites || [], catalog_revision: catalog.catalog.revision, pinned: !!src.catalog } : null };
}
function guides() { return L.entries('guides').map(info); }

// relations between references (COMPOSITION.md 3), product-neutral:
//   requires / prerequisite  the catalog of the same recording (requires, "(Tn)" in a prerequisite)
//   entry                    a reference that starts in one application and ends in the one this task starts in
//   mentioned                a learner prerequisite names what another reference teaches (title words, product name aside)
function relations(all) {
  const byTask = (rec, tid) => all.find(x => x.recording === rec && x.task?.id === tid) || null;
  for (const x of all) {
    const rel = [];
    if (x.task) {
      for (const t of x.task.requires) rel.push({ task: t, how: 'requires', by: byTask(x.recording, t) });
      for (const p of x.task.prerequisites) for (const m of p.matchAll(/\(\s*(T\d+)\s*\)/g)) if (!rel.some(r => r.task === m[1])) rel.push({ task: m[1], how: 'prerequisite', text: p, by: byTask(x.recording, m[1]) });
    }
    for (const z of all) if (z !== x && z.starts && z.ends && z.starts !== z.ends && z.ends === x.starts && !rel.some(r => r.by === z))
      rel.push({ task: z.task ? z.task.id : null, how: 'entry', text: 'starts in "' + z.starts + '" and ends in "' + z.ends + '", where this task starts', by: z });
    for (const p of x.prerequisites) for (const z of all) {
      if (z === x || rel.some(r => r.by === z)) continue;
      const prod = new Set(WR.stems(z.product)), t = WR.stems(z.title).filter(w => !prod.has(w)), have = new Set(WR.stems(p)), hit = t.filter(w => have.has(w)).length;
      if (hit >= 2 && hit / t.length >= 2 / 3) rel.push({ task: z.task ? z.task.id : null, how: 'mentioned', text: p, by: z });
    }
    x.relations = rel.map(r => ({ task: r.task, how: r.how, text: r.text || null, reference: r.by ? r.by.path : null, title: r.by ? r.by.title : (TK.loadCatalog(x.recording)?.catalog.tasks.find(t => t.id === r.task)?.title || r.task) }));
  }
  return all;
}
// catalog tasks that no Guide Reference teaches (candidates for `guide new`, not composable)
function gaps(all) {
  const out = [];
  for (const rec of TK.guideRecordings()) { const c = TK.loadCatalog(rec); if (!c) continue;
    for (const t of c.catalog.tasks) if (!all.some(x => x.recording === rec && x.task?.id === t.id)) out.push({ recording: rec, task: t.id, title: t.title, goal: t.goal, steps: t.steps }); }
  return out;
}

function list() {
  const pi = process.argv.indexOf('--product'), id = pi < 0 ? null : process.argv[pi + 1], PR = require('../library/products.js');
  const only = id && new Set(L.entries('guides').filter(e => PR.has(e.platforms, id)).map(e => e.path));
  const every = relations(guides()), all = only ? every.filter(x => only.has(x.path)) : every, gp = gaps(every).filter(g => !only || PR.has(PR.ofSteps(g.recording, g.steps), id));
  if (process.argv.includes('--json')) { console.log(JSON.stringify({ guides: all, catalog_tasks_without_guide: gp }, null, 1)); return; }
  const o = ['# Guide References for composition (' + all.length + ')', '', 'Select by meaning (factory/standards/guides/COMPOSITION.md). Only `validated`, not superseded references can be used.', ''];
  for (const x of all) {
    o.push('## `' + x.path + '` · ' + x.state + ' · revision ' + x.revision + (x.superseded_by ? ' · superseded by ' + x.superseded_by : ''));
    o.push('- **' + x.title + '** · ' + x.product + (x.minutes ? ' · ≈' + x.minutes + ' min' : '') + ' · ' + x.learner_steps + ' learner steps (' + x.actions + ' actions) in ' + x.chapters.length + ' chapters');
    if (x.goal) o.push('- Goal: ' + x.goal);
    if (x.summary) o.push('- Summary: ' + x.summary);
    if (x.capabilities.length) o.push('- Capabilities: ' + x.capabilities.join('; '));
    if (x.also_known_as.length) o.push('- Also known as: ' + x.also_known_as.join(', '));
    o.push('- Chapters: ' + x.chapters.map(c => c.title).join(' → '));
    if (x.prerequisites.length) o.push('- Learner prerequisites: ' + x.prerequisites.join('; '));
    if (x.outcome) o.push('- Outcome: ' + x.outcome);
    if (x.starts) o.push('- Starts in: ' + x.starts + ' · ends in: ' + x.ends + (x.starts !== x.ends ? ' (entry task)' : ''));
    o.push('- Source: recording `' + x.recording + '` steps ' + (x.steps || []).join('–') + (x.task ? ', catalog task ' + x.task.id + ' "' + x.task.title + '"' : ', no catalog task'));
    for (const r of x.relations) o.push(/requires|prerequisite/.test(r.how) ? '- Catalog relation (' + r.how + '): ' + r.task + ' ' + r.title + ' → ' + (r.reference ? '`' + r.reference + '`' : 'no Guide Reference')
      : r.how === 'entry' ? '- Foundational (entry): `' + r.reference + '` ' + r.text : '- Possible prerequisite (mentioned): "' + r.text + '" → `' + r.reference + '` (judge by meaning)');
    o.push('');
  }
  o.push('## Catalog tasks without a Guide Reference (' + gp.length + '; not composable, candidates for `guide new`)');
  for (const t of gp) o.push('- ' + t.recording + ' ' + t.task + ': ' + t.title + ' (steps ' + t.steps.join('–') + ')');
  console.log(o.join('\n'));
}

// ---- the plan ----
function where(dir) {   // a guide output folder of the workspace's layout (platform/paths.js)
  const k = PATHS.kindOf(dir);
  return k && k.stage === 'outputs' && k.kind === 'guides' && k.owner && k.id && PATHS.outputs('guides', k.owner, k.id) === path.resolve(dir) ? { owner: k.owner, slug: k.id } : null;
}
function validate(dir) {
  const E = [], W = [], I = [];
  const at = where(dir);
  if (!at) die('the guide folder must be a guide output: ' + PATHS.outputHint('guides') + ' (got ' + dir + ')');
  const file = PATHS.internal(dir, 'compose', 'request.json'), q = readJSON(file);
  if (!q) die('no readable ' + PATHS.store(file) + ' (write the plan first: factory/standards/guides/COMPOSITION.md section 4)');
  if (q.schema_name !== 'guide-request' || q.schema_version !== '1') E.push('schema_name must be "guide-request", schema_version "1"');
  if (!KEBAB.test(at.slug)) E.push('guide folder name "' + at.slug + '" must be kebab-case');
  if (!String(q.request || '').trim()) E.push('request: the user\'s words are required');
  if (!String(q.objective || '').trim()) W.push('objective: one sentence on what the learner can do afterwards helps the next phases');
  // GLC intent (factory/standards/shared/INTENT.md): optional business area, stated assumptions, proposed separate deliverables
  if (q.business_area != null && (typeof q.business_area !== 'string' || !q.business_area.trim() || q.business_area.length > 80)) E.push('business_area: optional, the business area or department in the user\'s words (at most 80 characters)');
  if (q.assumptions != null && (!Array.isArray(q.assumptions) || q.assumptions.some(x => typeof x !== 'string' || !x.trim()))) E.push('assumptions: optional list of what the plan assumes because the user did not say it (shown for approval)');
  for (const [k, s] of (Array.isArray(q.separate) ? q.separate : []).entries()) if (!String(s.title || '').trim() || !String(s.why || '').trim()) E.push('separate[' + k + ']: a proposed separate deliverable needs "title" and "why" (INTENT.md 5)');
  for (const k of ['audience', 'experience', 'duration']) if (q[k] != null) E.push(k + ': guides do not ask for or use ' + k + ' (INTENT.md 3; the duration is estimated)');
  const cust = q.customer || null;
  if (cust) {
    if (!cust.name || !KEBAB.test(cust.slug || '') || cust.slug === GENERAL) E.push('customer: { "name", "slug" } with a kebab-case slug other than "general"');
    else if (at.owner !== cust.slug) E.push('a guide for ' + cust.name + ' belongs in its context ' + PATHS.relPath(dir).replace('/' + at.owner + '/', '/' + cust.slug + '/'));
  } else if (PATHS.LAYOUT === 1 ? at.owner !== GENERAL : PATHS.customerSlugs().includes(at.owner)) E.push(PATHS.LAYOUT === 1 ? 'a generic guide belongs in ' + PATHS.relPath(PATHS.outputs('guides', GENERAL, at.slug)) + ' (or name the customer)'
    : 'the context ' + at.owner + ' belongs to a customer (it holds a customer profile): name the customer, or choose another context for a guide without a customer');

  const all = relations(guides()), byPath = new Map(all.map(x => [x.path, x]));
  const ref = (p, what) => { const x = byPath.get(String(p || '').replace(/\\/g, '/').replace(/\/$/, '')); if (!x) { E.push(what + ': ' + p + ' is not a Guide Reference (guide compose list)'); return null; }
    if (x.state !== 'validated') E.push(what + ': ' + x.path + ' is ' + x.state + ', not validated');
    if (x.superseded_by) E.push(what + ': ' + x.path + ' is superseded by ' + x.superseded_by);
    return x; };
  // collection: independent guides on one page (the guides a demo offers), each with its own opening and completion: no journey joins them
  const collection = q.mode === 'collection';
  if (q.mode != null && !collection) E.push('mode: optional, "collection" (independent guides on one page; COMPOSITION.md 9)');
  if (collection && !String(q.title || '').trim()) E.push('title: a collection needs a title');
  const req = Array.isArray(q.requested) ? q.requested : [];
  if (!req.length) E.push('requested: list each requested task (or the tasks chosen for the objective)');
  for (const [k, r] of req.entries()) {
    const w = 'requested[' + k + '] "' + (r.ask || '') + '"';
    if (!String(r.ask || '').trim()) E.push(w + ': ask is required');
    if (!['covered', 'partial', 'missing'].includes(r.coverage)) E.push(w + ': coverage must be covered, partial or missing');
    if (r.coverage === 'missing') { if (r.reference) E.push(w + ': a missing task has no reference'); if (!String(r.note || '').trim()) E.push(w + ': say why it is missing (note)'); }
    else if (r.coverage) { ref(r.reference, w); if (r.coverage === 'partial' && !String(r.note || '').trim()) E.push(w + ': say what differs (note)'); }
  }
  const pre = Array.isArray(q.prerequisites) ? q.prerequisites : [];
  for (const [k, p] of pre.entries()) { const w = 'prerequisites[' + k + '] "' + (p.need || '') + '"'; if (!String(p.need || '').trim()) E.push(w + ': need is required'); if (p.reference) ref(p.reference, w); if (p.include && !p.reference) E.push(w + ': only a Guide Reference can be included');
    if (p.reference && !p.include && !REASONS.includes(p.reason)) E.push(w + ': a Guide Reference left out needs "reason": covered, unnecessary or excluded (the user said so), and "why"');
    if (p.reference && !p.include && !String(p.why || '').trim()) E.push(w + ': say why it is left out (why)'); }
  const seq = (Array.isArray(q.sequence) ? q.sequence : []).map((s, k) => ({ ...s, x: ref(s.reference, 'sequence[' + (k + 1) + ']') }));
  const sp = seq.map(s => s.x?.path).filter(Boolean);
  if (new Set(sp).size !== sp.length) E.push('sequence: a reference appears twice');
  const must = [...req.filter(r => r.coverage !== 'missing' && r.reference).map(r => r.reference), ...pre.filter(p => p.include && p.reference).map(p => p.reference)].map(p => byPath.get(String(p).replace(/\/$/, ''))?.path).filter(Boolean);
  for (const p of new Set(must)) if (!sp.includes(p)) E.push('sequence: ' + p + ' is requested or an included prerequisite but not in the sequence');
  for (const p of sp) if (!must.includes(p)) E.push('sequence: ' + p + ' is neither a requested task nor an included prerequisite');
  if (!req.some(r => r.coverage !== 'missing')) W.push('no requested task is covered: there is nothing to compose yet');
  // foundational references (catalog prerequisites, entry tasks): included by default, or left out with a reason;
  // prerequisites come first; a "mentioned" relation is a hint to judge by meaning
  const norm = p => String(p || '').replace(/\\/g, '/').replace(/\/$/, ''), asked = new Set();
  for (const [k, s] of seq.entries()) for (const r of s.x?.relations || []) {
    const what = r.how === 'entry' ? 'entry task' : r.how === 'mentioned' ? 'learner prerequisite "' + r.text + '"' : 'catalog ' + r.how + ' ' + r.task;
    if (!r.reference) { I.push(s.x.path + ': ' + what + ' "' + r.title + '" has no Guide Reference (learner prerequisite)'); continue; }
    const j = sp.indexOf(r.reference);
    if (!collection && j > k && r.how !== 'mentioned') W.push('order: ' + s.x.path + ' has ' + what + ' ' + r.reference + ', which comes later');
    if (collection || j >= 0 || pre.some(p => norm(p.reference) === r.reference) || asked.has(r.reference)) continue;
    asked.add(r.reference);
    if (r.how === 'mentioned') I.push('possible prerequisite: ' + s.x.path + ' needs ' + what + ', which ' + r.reference + ' may teach: decide by meaning');
    else E.push('foundational: ' + s.x.path + ' has ' + what + ' ' + r.reference + ' ("' + r.title + '"): include it (the default), or list it in prerequisites with include false, a reason (covered, unnecessary, excluded) and why');
  }
  const PR = require('../library/products.js'), platforms = new Map(all.map(x => [x.path, PR.of(PATHS.resolveStored(x.path))]));
  const misplaced = PR.place(dir, PR.ofReferences(seq.filter(s => s.x).map(s => s.x.path))); if (misplaced) E.push('this guide folder: ' + misplaced);
  // GLC: tasks of several products form one guide only where they relate (INTENT.md 5): otherwise propose separate guides
  // product names as recorded vary ("Informatica Data Governance and Catalog", "Cloud Data Governance and Catalog (CDGC)"):
  // compared within their own platform, without its vendor, deployment and abbreviation words (product_name_words of the registry)
  const pkey = x => { const at = ((x && platforms.get(x.path)) || []).map(p => p.id), NW = require('../platform/ecosystems.js').nameWords(at).map(w => w.replace(/[^a-z0-9]/g, '')).filter(Boolean); return at.join('+') + '|' + pname(x && x.product, NW); };
  const pname = (p, NW) => String(p || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(NW.length ? new RegExp('\\b(' + NW.join('|') + ')\\b', 'g') : /$^/g, ' ').replace(/\s+/g, ' ').trim();
  const prods = [...new Map(seq.filter(s => s.x && s.x.product).map(s => [pkey(s.x), s.x.product])).values()];
  if (prods.length > 1 && !collection) { const related = seq.some(s => (s.x?.relations || []).some(r => r.reference && sp.includes(r.reference) && pkey(byPath.get(r.reference)) !== pkey(s.x)));
    (related ? I : W).push('the tasks span ' + prods.length + ' products (' + prods.join(', ') + ')' + (related ? ', joined by task relations' : ' with no relation between them: one guide only if they form one learning journey; otherwise propose separate guides ("separate", INTENT.md 5)')); }
  // missing coverage: recorded tasks without a Guide Reference that may cover it (candidates for guide new, shown in the plan)
  for (const r of req.filter(r => r.coverage === 'missing')) { const c = L.candidates(r.ask).slice(0, 3); if (c.length) r._candidates = c; }
  const recs = [...new Set(seq.map(s => s.x?.recording).filter(Boolean))];
  if (recs.length > 1 && !collection) I.push('the tasks come from ' + recs.length + ' recordings (' + recs.join(', ') + '): no captured navigation joins them, so the guide joins them with explanatory transitions only');
  const single = !collection && seq.length === 1 && !cust && !String(q.instructions || '').trim();
  if (single) I.push('one unchanged reference: use ' + seq[0].x?.path + '/guide.html directly; no guide needs to be generated (pack refuses)');
  if (fs.existsSync(path.join(dir, 'guide.html'))) W.push('this folder already holds a guide.html: a new plan would replace it in C2');

  // approval: the user's answer, for exactly this sequence and these revisions
  const ap = q.approval;
  let approved = false;
  if (ap) {
    if (ap.approved !== true || !/^\d{4}-\d{2}-\d{2}$/.test(ap.on || '')) E.push('approval: { "approved": true, "on": "YYYY-MM-DD", … } after the user\'s answer, or null');
    else if (JSON.stringify((ap.references || []).map(p => String(p).replace(/\/$/, ''))) !== JSON.stringify(sp)) E.push('approval: its references differ from the sequence (ask again for the changed plan)');
    else { const stale = seq.filter(s => s.x && ap.revisions?.[s.x.path] !== s.x.revision); if (stale.length) E.push('approval: revisions differ for ' + stale.map(s => s.x.path + ' (now ' + s.x.revision + ')').join(', ') + ': the reference changed since the approval'); else approved = true; }
  }
  return { q, at, cust, req, pre, seq, recs, single, collection, approved, E, W, I, file };
}
function view(v) {
  const { q, at, cust, req, pre, seq } = v, o = [];
  o.push('Guide plan: ' + PATHS.relPath(PATHS.outputs('guides', at.owner, at.slug)), 'Request: "' + q.request + '"');
  if (q.objective) o.push('Objective: ' + q.objective);
  o.push('Kind: ' + (cust ? 'customer guide for ' + cust.name : 'generic guide (one shared sample business context)') + (v.collection ? ', a collection of independent guides' : ''));
  if (q.business_area) o.push('Business area: ' + q.business_area);
  if (q.instructions) o.push('Instructions: ' + q.instructions);
  if ((q.assumptions || []).length) { o.push('Assumptions (the request did not say; change any of them):'); for (const x of q.assumptions) o.push('  - ' + x); }
  o.push('', 'Requested tasks:');
  for (const r of req) { const x = v.seq.find(s => s.x && s.x.path === String(r.reference || '').replace(/\/$/, ''))?.x;
    o.push('  ' + ({ covered: '[covered]', partial: '[partial]', missing: '[missing]' }[r.coverage] || '[?]') + ' ' + r.ask + (x ? ' → ' + x.title + ' (' + x.id + ')' : '') + (r.note ? ' — ' + r.note : '')); }
  o.push('', 'Guide sequence (each task keeps its own chapters):');
  let min = 0;
  for (const [k, s] of seq.entries()) { if (!s.x) { o.push('  ' + (k + 1) + '. ' + s.reference + ' (unknown)'); continue; } min += s.x.minutes || 0;
    o.push('  ' + (k + 1) + '. ' + s.x.title + ' · ' + s.x.learner_steps + ' learner steps · ' + s.x.chapters.length + ' chapters · ≈' + (s.x.minutes || '?') + ' min · revision ' + s.x.revision + (s.why ? '\n     why: ' + s.why : ''));
    o.push('     chapters: ' + s.x.chapters.map(c => c.title).join(' → ')); }
  if (seq.length) o.push('  Estimated time (automatic, from the references): ≈' + min + ' min across ' + seq.length + ' task(s), ' + v.recs.length + ' recording(s)');
  if (pre.length) { o.push('', 'Prerequisites:'); for (const p of pre) o.push('  - ' + p.need + (p.reference ? ' (' + p.reference + ')' : '') + ': ' + (p.reference ? (p.include ? 'included' : 'not included') : 'learner prerequisite') + (p.why ? ' — ' + p.why : '')); }
  const lp = [...new Set(seq.flatMap(s => s.x?.prerequisites || []))];
  if (lp.length) { o.push('', 'Learner prerequisites from the references:'); for (const p of lp) o.push('  - ' + p); }
  const miss = req.filter(r => r.coverage === 'missing');
  o.push('', 'Missing coverage: ' + (miss.length ? '' : 'none'));
  for (const r of miss) { o.push('  - ' + r.ask + ': ' + r.note); for (const c of r._candidates || []) o.push('    recorded, no Guide Reference yet: ' + c.recording + ' ' + c.task + ' "' + c.title + '" (factory.js guide new --task "' + c.title + '")'); }
  if ((q.separate || []).length) { o.push('', 'Proposed separate deliverables (not in this guide):'); for (const s of q.separate) o.push('  - ' + s.title + ': ' + s.why); }
  if (q.context) o.push('', 'Proposed shared business context: ' + q.context);
  o.push(...planChanges(v));
  o.push('', 'Approval: ' + (v.approved ? 'approved on ' + q.approval.on : q.approval ? 'invalid (see errors)' : 'pending (ask the user once)'));
  return o.join('\n');
}
// GLC: what changed since the approved plan (an update of an existing guide): the user approves exactly these changes
function planChanges(v) {
  const ap = v.q.approval; if (!ap || !Array.isArray(ap.references)) return [];
  const was = ap.references.map(p => String(p).replace(/\/$/, '')), now = v.seq.map(s => s.x ? s.x.path : String(s.reference)), o = [];
  for (const p of now) if (!was.includes(p)) o.push('  + added: ' + p);
  for (const p of was) if (!now.includes(p)) o.push('  - removed: ' + p);
  const common = now.filter(p => was.includes(p));
  if (JSON.stringify(common) !== JSON.stringify(was.filter(p => now.includes(p)))) o.push('  ~ order: ' + was.map(p => p.split('/').pop()).join(' → ') + '  ⇒  ' + now.map(p => p.split('/').pop()).join(' → '));
  for (const s of v.seq) if (s.x && was.includes(s.x.path) && ap.revisions && ap.revisions[s.x.path] && ap.revisions[s.x.path] !== s.x.revision) o.push('  ~ revision: ' + s.x.path + ' ' + ap.revisions[s.x.path] + ' → ' + s.x.revision + ' (the reference changed: review it, then approve)');
  return o.length ? ['', 'Changes since the plan approved on ' + ap.on + ' (approve these explicitly):', ...o] : [];
}
function report(v) {
  if (v.I.length) console.log('\nNotes:\n- ' + v.I.join('\n- '));
  if (v.W.length) console.log('\nWarnings:\n- ' + v.W.join('\n- '));
  if (v.E.length) { console.log('\nErrors:\n- ' + v.E.join('\n- ')); return false; }
  return true;
}
function check(dir) {
  const v = validate(dir);
  console.log(view(v));
  const ok = report(v);
  if (ok && !v.approved) console.log('\nRevisions for the approval: ' + JSON.stringify(Object.fromEntries(v.seq.filter(s => s.x).map(s => [s.x.path, s.x.revision]))));
  console.log(ok ? '\nPlan valid' + (v.approved ? ' and approved: next, factory.js guide compose pack ' + PATHS.store(dir) : ': present it and ask the user once (COMPOSITION.md 4).') : '\nPlan not valid: nothing written.');
  if (!ok) process.exit(1);
}

// ---- the context pack (C3) for an approved, pinned plan: no re-verification; pins unchanged ----
function contextPack(dir) {
  const v = validate(dir);
  if (!report(v)) die('the plan is not valid (factory.js guide compose check ' + PATHS.store(dir) + ')');
  if (!v.approved || !fs.existsSync(PATHS.internal(dir, 'compose', 'pins.json'))) die('approve and pack the plan first (factory.js guide compose pack ' + PATHS.store(dir) + ')');
  console.log('Context pack: ' + PATHS.store(require('./context.js').pack(v, dir, process.argv.includes('--all'))) + '\nNext: write _internal/context/context.json (COMPOSITION.md 7), then factory.js guide compose build ' + PATHS.store(dir) + ' --check.');
}

// ---- pins and the authoring pack (approved plans only) ----
function verify(x) {
  const G = require('./guide.js');
  const ctx = G.loadSource(PATHS.resolveStored(x.path), { write: false });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'compose-'));
  try {
    const src = G.screens(ctx, path.join(tmp, 'src'), 'source'), E = G.evidence(ctx, tmp, src.dir);
    const ok = !E.fresh && ctx.src.evidence_fingerprint === E.ev.evidence_fingerprint;
    return { ok, why: ok ? '' : 'its sources do not reproduce the pinned evidence (' + E.ev.evidence_fingerprint + ' ≠ ' + ctx.src.evidence_fingerprint + '): check with factory.js guide build ' + x.id + ' --check', recording_fingerprint: ctx.recFlow.source_fingerprint || null };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
function pack(dir) {
  const v = validate(dir);
  if (!report(v)) die('the plan is not valid (factory.js guide compose check ' + PATHS.store(dir) + ')');
  if (!v.approved) die('the plan is not approved: present it (guide compose check) and record the user\'s approval first');
  if (v.single) die('one unchanged reference: use ' + v.seq[0].x.path + '/guide.html directly; nothing to generate');
  const pins = [], old = ((readJSON(PATHS.internal(dir, 'compose', 'pins.json')) || {}).pins || []);
  for (const s of v.seq) {
    // GLC: an update keeps the pin of a reference unchanged since it was pinned (same revision and evidence); the build
    // validates every task again in any case
    const keep = old.find(p => p.reference === s.x.path && p.revision === s.x.revision && p.evidence_fingerprint === s.x.evidence_fingerprint);
    if (keep) { console.log('Keeping ' + s.x.path + ' (unchanged since pinned: revision ' + keep.revision + ')'); pins.push(keep); continue; }
    process.stdout.write('Verifying ' + s.x.path + ' … ');
    const r = M.time('reference verification', () => verify(s.x));
    if (!r.ok) { console.log('refused'); die(s.x.path + ': ' + r.why + '. Nothing was pinned; the reference is unchanged.'); }
    console.log('sources unchanged, evidence ' + s.x.evidence_fingerprint);
    pins.push({ reference: s.x.path, revision: s.x.revision, evidence_fingerprint: s.x.evidence_fingerprint, recording: s.x.recording, recording_fingerprint: r.recording_fingerprint, steps: s.x.steps, task: s.x.task ? s.x.task.id : null });
  }
  const C = PATHS.internal(dir, 'compose');
  // GLC: unchanged pins leave pins.json as it is (the guide's artifacts, and so its revision, do not change)
  if (JSON.stringify(pins) !== JSON.stringify(old)) fs.writeFileSync(path.join(C, 'pins.json'), JSON.stringify({ schema_name: 'guide-pins', schema_version: '1', pinned_at: new Date().toISOString(), pins }, null, 2) + '\n');
  fs.writeFileSync(path.join(C, 'pack.md'), packText(v, dir));
  const cp = require('./context.js').pack(v, dir);
  console.log('Pinned ' + pins.length + ' reference(s): ' + PATHS.store(path.join(C, 'pins.json')) + '\nAuthoring pack: ' + PATHS.store(path.join(C, 'pack.md')) + '\nContext pack: ' + PATHS.store(cp) + '\nNext: write _internal/compose/composition.json (COMPOSITION.md 6) and, for a customer, several recording worlds or tasks that build on each other (context-pack.md says), _internal/context/context.json (COMPOSITION.md 7); then factory.js guide compose build <this folder> --check.');
}
function packText(v, dir) {
  const { q, cust, seq } = v, o = ['# Guide authoring pack', '', 'Input for the composed guide (C2) and its contextualization (C3). Plan: `request.json`; pins: `pins.json`. Reference files are read, never changed.', ''];
  o.push('## Request', '- Words: "' + q.request + '"', '- Objective: ' + (q.objective || '—'), '- Customer: ' + (cust ? cust.name + ' (`' + PATHS.relPath(PATHS.customers(cust.slug)) + '/`)' : 'none (generic guide: one shared sample business context)'), '- Instructions: ' + (q.instructions || '—'));
  if (q.context) o.push('- Proposed shared business context: ' + q.context);
  o.push('- ' + require('../platform/knowledge.js').scope(dir, require('../library/products.js').ofReferences(seq.map(s => s.x.path))));
  if (cust) { const cd = PATHS.customers(cust.slug), fl = fs.existsSync(cd) ? fs.readdirSync(cd).filter(f => !f.startsWith('.')) : []; o.push('- Customer research: ' + (fl.length ? fl.map(f => '`' + PATHS.relPath(path.join(cd, f)) + '`').join(', ') : 'none yet (researched in C3)')); }
  const miss = v.req.filter(r => r.coverage === 'missing'), part = v.req.filter(r => r.coverage === 'partial');
  o.push('', '## Coverage', ...v.req.map(r => '- [' + r.coverage + '] ' + r.ask + (r.reference ? ' → `' + r.reference + '`' : '') + (r.note ? ': ' + r.note : '')));
  if (miss.length || part.length) o.push('', 'Report the missing and partial coverage in the guide\'s report; never imply the guide teaches it.');
  const excl = v.pre.filter(p => !p.include);
  if (excl.length) o.push('', 'Prerequisites not included: ' + excl.map(p => p.need + (p.reference ? ' (`' + p.reference + '`)' : '')).join('; '));
  o.push('', '## Tasks in guide order');
  for (const [k, s] of seq.entries()) {
    const x = s.x, I = PATHS.internal(PATHS.resolveStored(x.path));
    o.push('', '### ' + (k + 1) + '. ' + x.title + ' (`' + x.path + '`)', '- Recording `' + x.recording + '` steps ' + x.steps.join('–') + ' · revision ' + x.revision + ' · evidence ' + x.evidence_fingerprint + (s.why ? ' · why here: ' + s.why : ''));
    o.push('- Goal: ' + x.goal, '- Outcome: ' + x.outcome, '- Learner prerequisites: ' + (x.prerequisites.join('; ') || '—'));
    if (x.achieved.length) o.push('- Achieved: ' + x.achieved.map(plain).join('; '));
    if (x.next.length) o.push('- Next (as written for the standalone guide): ' + x.next.join('; '));
    o.push('', 'Chapters and learner steps (kept as they are):');
    for (const c of x.chapters) { o.push('- **' + c.title + '**'); for (const st of c.steps) if (st.role !== 'transition') o.push('  - [' + st.role + '] ' + st.title + (st.text ? ': ' + st.text : '')); }
    if (x.choices.length) { o.push('', 'Content choices (recorded → chosen):'); for (const c of x.choices) o.push('- ' + c.field + ' (' + c.kind + '): "' + c.recorded + '" → "' + c.chosen + '"'); }
    const cm = readJSON(path.join(I, 'content-map.json'));
    const ents = (cm?.entities || []).filter(e => e.to !== undefined);
    if (ents.length) { o.push('', 'Sample world on its screens (' + ents.length + ' entries):'); for (const e of ents.slice(0, 40)) o.push('- "' + e.from + '" → "' + e.to + '"' + (e.asset ? ' [' + e.asset + ']' : '')); if (ents.length > 40) o.push('- … ' + (ents.length - 40) + ' more in `' + x.path + '/_internal/content-map.json`'); }
    o.push('', 'Knowledge: products ' + (x.products.join('; ') || '—') + '; capabilities ' + (x.capabilities.join('; ') || '—') + '. Sources: `' + x.path + '/_internal/product-docs.md`, `knowledge.json`.');
  }
  // across tasks: what the separate recordings share, and what they cannot show
  o.push('', '## Across tasks');
  o.push('- Recordings: ' + v.recs.join(', ') + (v.recs.length > 1 ? '. Each was recorded on its own: no captured navigation joins them, so tasks are joined by explanatory transitions only.' : '.'));
  const vals = new Map();
  for (const s of seq) { const cm = readJSON(PATHS.internal(PATHS.resolveStored(s.x.path), 'content-map.json'));
    for (const e of cm?.entities || []) { const key = e.asset || String(e.to || '').trim(); if (!key) continue; if (!vals.has(key)) vals.set(key, new Set()); vals.get(key).add(s.x.id); } }
  const shared = [...vals].filter(([, ids]) => ids.size > 1);
  o.push('- Sample values or asset identities already shared by several tasks: ' + (shared.length ? shared.map(([k, ids]) => '"' + k + '" (' + [...ids].join(', ') + ')').join('; ') : 'none'));
  o.push('- A relationship between tasks (for example a term under the domain created earlier) may be shown only where the later task\'s screens hold that value consistently; otherwise the transitions must not claim it.');
  return o.join('\n') + '\n';
}

// Screens of task t (segment s) joined to those of the tasks before it. One recorded screen that two tasks personalize differently is two
// screens: a later task never changes what an earlier one shows. Returns the key of a screen in the joined guide.
function mergeScreens(captures, viewports, s, t) {
  const key = {};
  for (const k of s.ctx.nodes) if (s.inp.captureData[k]) {
    const n = captures[k] && captures[k] !== s.inp.captureData[k] ? k + '-g' + (t + 1) : k;
    key[k] = n; captures[n] = s.inp.captureData[k]; viewports[n] = s.inp.captureViewports[k];
  }
  return k => key[k] || k;
}
module.exports = { mergeScreens, where, validate, report, planChanges };   // used by the composed guide build (build-composed.js)
if (require.main === module) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'list') list();
  else if (cmd === 'check' && arg) check(path.resolve(arg));
  else if (cmd === 'pack' && arg) pack(path.resolve(arg));
  else if (cmd === 'context' && arg) contextPack(path.resolve(arg));
  else die('usage: compose.js list [--json] | check <guide folder> | pack <guide folder> | context <guide folder> [--all]');
}
