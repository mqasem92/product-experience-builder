#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder — Guide composition, C2: composed guide build (deterministic part).
 * The interactive-guide path, independent of the customer demo workflow (docs/history/GUIDE-COMPOSITION-PLAN.md).
 *
 *   node factory/guides/build-composed.js <guide output folder> [--check]
 *
 * Needs an approved plan (request.json) with its pins (pins.json, guide compose pack) and the AI's composition text
 * (_internal/compose/composition.json, factory/standards/guides/COMPOSITION.md 6). Each pinned Guide Reference is validated by the
 * same code as its own build (build-guide.js prepare, read-only: pinned evidence, story, learner layer). Its chapters,
 * learner steps, recorded interactions, learning content and sample values are reused unchanged. Each reference's own
 * opening and completion are replaced by the guide's introduction, a transition card before every later task and one
 * completion summary. Guide, task and chapter titles follow factory/standards/shared/WRITING.md (Title Case); the composition may
 * restate a task or chapter title only with the reference's own words (casing, concision, no repeated product name). Writes <guide>/guide.html (standalone, offline) and _internal/compose/build.json. With --check:
 * validation only, nothing written. A collection (request.json mode "collection") needs no composition text: its guides stay independent
 * on one page, each with its own opening and completion, opened with #guide=<id>. Guide References and recordings are never written.
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), L = require('../library/library.js'), COMPOSE = require('./compose.js'), WR = require('../content/writing.js');
const { prepare } = require('./build-guide.js'), M = require('../platform/metrics.js'), CX = require('./context.js');
const PACK = require('../platform/pack.js'), REACH = require('../capture/reach.js'), B = { ...require('../runtime/player/core.js'), ...require('../runtime/inputs.js') }, { assembleDemo } = require('../runtime/player/assemble.js');

const die = m => { console.error('ERROR: ' + m); process.exit(1); };
const { readJSON } = require('../platform/util.js');
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const plain = s => String(s || '').replace(/\*\*/g, '');

// ---- composition.json: the AI's connecting text (introduction, transitions, completion); everything else is reused ----
function checkComposition(c, seq) {
  const E = [];
  if (!c) return ['no readable _internal/compose/composition.json (write it: factory/standards/guides/COMPOSITION.md 6)'];
  if (c.schema_name !== 'guide-composition' || c.schema_version !== '2') E.push('schema_name must be "guide-composition", schema_version "2" (COMPOSITION.md 6)');
  const t = String(c.title || '').trim();
  if (c.product != null && (typeof c.product !== 'string' || c.product.length > 60)) E.push('product: optional, the product name as the guide shows it (at most 60 characters)');
  if (!t || t.length > 80) E.push('title: required, at most 80 characters');
  else if (WR.titleCase(t).length) E.push('title "' + t + '": Title Case (WRITING.md): ' + WR.titleCase(t).join(', '));
  const tk = c.tasks || [];
  if (!Array.isArray(tk) || tk.length !== seq.length || tk.some((x, k) => String(x.reference || '').replace(/\/$/, '') !== seq[k])) E.push('tasks: one per task, in guide order, with "reference": ' + JSON.stringify(seq) + ', "title" and "chapters"');
  for (const [k, x] of [c.intro && c.intro.lead, c.done && c.done.lead, ...(c.transitions || []).map(x => x.text)].entries()) if (x && WR.sentenceCase(x) === 'starts with a lowercase letter') E.push('text ' + (k + 1) + ': sentence case: start with a capital letter');
  const lead = c.intro && c.intro.lead;
  if (words(lead) < 8 || words(lead) > 45 || WR.sentenceCount(lead) > 2) E.push('intro.lead: one or two short sentences, 8–45 words, on the learning value (WRITING.md "Summaries"; no task list)');
  const pre = (c.intro && c.intro.prerequisites) || [];
  if (!Array.isArray(pre) || !pre.length || pre.length > 6 || pre.some(p => !String(p).trim())) E.push('intro.prerequisites: 1–6 consolidated items (the prerequisites the guide itself does not teach)');
  const tr = c.transitions || [], want = seq.slice(1);
  if (!Array.isArray(tr) || tr.length !== want.length || tr.some((x, k) => String(x.to || '').replace(/\/$/, '') !== want[k])) E.push('transitions: one per task after the first, in guide order, with "to": ' + JSON.stringify(want));
  else tr.forEach((x, k) => { if (words(x.text) < 6 || words(x.text) > 40 || WR.sentenceCount(x.text) > 2) E.push('transitions[' + k + '].text: one or two short sentences, 6–40 words (what the next task adds and why)'); });
  const d = c.done || {};
  if (!String(d.title || '').trim() || String(d.title).length > 60 || words(d.title) > 7) E.push('done.title: required, short (at most about 6 words)');
  if (words(d.lead) < 6 || words(d.lead) > 40 || WR.sentenceCount(d.lead) > 2) E.push('done.lead: one or two short sentences, 6–40 words (the capabilities acquired, not the steps)');
  for (const [k, x] of [c.intro && c.intro.lead, d.title, d.lead, ...(c.transitions || []).map(x => x.text), ...((c.intro && c.intro.prerequisites) || []), ...(d.next || [])].entries()) if (x && WR.MAKING.test(x)) E.push('text "' + String(x).slice(0, 60) + '…": do not narrate how the guide was made (recordings, references, examples kept apart, composition)');
  if (!Array.isArray(d.next) || !d.next.length || d.next.length > 5 || d.next.some(x => !String(x).trim())) E.push('done.next: 1–5 next steps');
  return E;
}

(async () => {
  const a = process.argv.slice(2), check = a.includes('--check'), fast = a.includes('--fast'), arg = a.find(x => !x.startsWith('--'));
  if (!arg) die('usage: build-composed.js <guide output folder: ' + PATHS.outputHint('guides') + '> [--check [--fast]]');
  if (fast && !check) die('--fast is a check (--check --fast): a build always runs the full validation');
  const dir = path.resolve(arg), C = PATHS.internal(dir, 'compose');

  // 1. approved plan, its pins, and references unchanged since pinning
  const v = COMPOSE.validate(dir);
  if (v.E.length) die('the plan is not valid:\n- ' + v.E.join('\n- ') + '\n(factory.js guide compose check ' + PATHS.store(dir) + ')');
  if (!v.approved) die('the plan is not approved (COMPOSITION.md 4)');
  if (v.single) die('one unchanged reference: use ' + v.seq[0].x.path + '/guide.html directly; nothing to build');
  const seq = v.seq.map(s => s.x.path);
  const pins = readJSON(path.join(C, 'pins.json'));
  if (!pins || JSON.stringify((pins.pins || []).map(p => p.reference)) !== JSON.stringify(seq)) die('pins.json is missing or does not match the approved sequence: run factory.js guide compose pack ' + PATHS.store(dir));
  for (const p of pins.pins) {
    const now = L.guideRevision(PATHS.resolveStored(p.reference));
    if (now !== p.revision) die(p.reference + ' changed since it was pinned (revision ' + now + ' ≠ ' + p.revision + '). Nothing was built: review the change, ask the user to approve again, then guide compose pack.');
  }
  // GLC: the output's task edits (guides/outputs.js) must be written for the pinned revisions
  const OUT = require('./outputs.js'), eP = OUT.editProblems(dir, pins.pins);
  if (eP.length) die('task edits:\n- ' + eP.join('\n- '));
  const comp = v.collection ? null : readJSON(path.join(C, 'composition.json')), cE = v.collection ? [] : checkComposition(comp, seq);
  if (cE.length) die('composition.json:\n- ' + cE.join('\n- '));
  // C3: the guide's shared business context (COMPOSITION.md 7). A customer guide needs one; a generic guide without one
  // keeps its references' baseline worlds (one coherent recording world needs no context).
  const ctxJ = CX.load(dir), refs = v.seq.map(s => s.x);
  if (!ctxJ && v.cust) die('a customer guide needs its business context: write _internal/context/context.json (COMPOSITION.md 7; input: factory.js guide compose context ' + PATHS.store(dir) + ')');
  const cxW = [];
  // F1: recordings whose business worlds are one general world (same product and organization; world.js --check keeps
  // their shared values identical) need no context to be coherent
  const oneWorld = (() => { const W = v.recs.map(r => require('../content/world.js').load(r)); return W.every(w => w) && new Set(W.map(w => w.product + '|' + w.organization)).size === 1; })();
  if (!ctxJ && !v.collection && v.recs.length > 1 && !oneWorld) cxW.push('no guide context: the tasks keep the baseline worlds of ' + v.recs.length + ' recordings (write _internal/context/context.json for one coherent scenario; COMPOSITION.md 7)');
  if (ctxJ) { const r = CX.check(ctxJ, refs, v); if (r.E.length) die('context.json:\n- ' + r.E.join('\n- ') + (r.W.length ? '\nWarnings:\n- ' + r.W.join('\n- ') : '')); cxW.push(...r.W); }
  // C3 fast context tier: everything that needs no screens (schema, identities, business content, typed lengths,
  // private-data resemblance, the derived learner text, task leads) runs first, in seconds. Its errors stop here, before
  // the per-task screen validation. --check --fast stops after this tier (authoring iterations); a full --check and
  // every build always continue with the complete validation on the personalized screens.
  const derived = new Map();
  if (ctxJ) {
    const E = [], W = [], org = String(ctxJ.scenario.organization || '').toLowerCase().trim();
    for (const p of pins.pins) { const d = M.time('context derivation', () => OUT.overlay(dir, p.reference, ctxJ)); derived.set(p.reference, d);
      const t = M.time('context text check', () => CX.textCheck(ctxJ, { ref: p.reference, recording: p.recording, d }, v.cust)); E.push(...t.E); W.push(...t.W); }
    // GLC C: scenario continuity (duplicate display, the entity plan's links, text that claims a link)
    const k = M.time('context continuity check', () => CX.continuity(ctxJ, pins.pins.map(p => ({ ref: p.reference, d: derived.get(p.reference) })), comp, v.collection)); E.push(...k.E); W.push(...k.W);
    // the organization frames the scenario (decision 3); asset names stay in the steps
    // F1: the organization and its own names (organization assets, values the organization's name contains) may frame a lead
    const orgish = p => { const v = String(p.to).toLowerCase().trim(), a = (ctxJ.assets || []).find(x => x.id === p.asset); return v === org || (a && a.type === 'organization') || (v.length >= 4 && (org.includes(v) || v.includes(org))); };
    for (const t of ctxJ.tasks || []) { const hits = WR.sampleHits(t.lead, CX.pairs(ctxJ, t.reference).filter(p => !orgish(p)).map(p => p.to)); if (hits.length) W.push('tasks lead (' + t.reference + ') names sample values (' + hits.join(', ') + '): frame the scenario; examples stay in the steps'); }
    cxW.push(...W);
    if (E.length) die('guide context (fast tier; the screens were not validated yet):\n- ' + E.join('\n- ') + (cxW.length ? '\nWarnings:\n- ' + cxW.join('\n- ') : ''));
    if (fast) {
      if (cxW.length) console.log('Warnings:\n- ' + cxW.join('\n- '));
      console.log('Fast context check passed: ' + ctxJ.scenario.organization + ' · ' + (ctxJ.assets || []).length + ' assets · ' + [...derived.values()].reduce((k, d) => k + d.pairs.length, 0) + ' value bindings. Context level only: the personalized screens were not validated; run the full --check before delivery.');
      return;
    }
  } else if (!v.collection) {
    // tasks that build on each other need a shared context, generic or customer, one recording or several (COMPOSITION-34)
    const need = M.time('context need check', () => CX.needs({ assets: [] }, seq));
    if (need.length) die('the tasks of this guide build on each other: write _internal/context/context.json (COMPOSITION.md 7; input: factory.js guide compose context ' + PATHS.store(dir) + ')\n- ' + need.join('\n- '));
  }
  if (!ctxJ && fast) die('--fast checks a guide context: this guide has no _internal/context/context.json');
  if (!ctxJ) for (const p of pins.pins) { const d = OUT.overlay(dir, p.reference, null); if (d) derived.set(p.reference, d); }   // GLC: task edits without a context

  // 2. every reference validated as in its own build (read-only)
  // F1: tasks without a trusted stamp are validated first in parallel child processes (each writes its stamp; the pass
  // below reuses them and reports any error itself, so a failed child changes nothing but time)
  { const BG = require('./build-guide.js'), cold = pins.pins.filter(p => !BG.stamped(PATHS.resolveStored(p.reference), derived.get(p.reference) || null));
    if (cold.length > 1) {
      const N = Math.min(cold.length, +process.env.FACTORY_TASK_JOBS || 4), tw = Date.now(); let k = 0;
      console.log('Validating ' + cold.length + ' tasks in parallel (' + N + ' at a time) …');
      const one = p => new Promise(res => { const c = require('child_process').spawn(process.execPath, [path.join(__dirname, 'build-guide.js'), '--guide', PATHS.resolveStored(p.reference), '--check', ...(derived.has(p.reference) ? ['--context', dir] : [])], { stdio: 'ignore', env: { ...process.env, FACTORY_RENDER_JOBS: process.env.FACTORY_RENDER_JOBS || '3' } }); c.on('exit', res); c.on('error', res); });
      await Promise.all(Array.from({ length: N }, async () => { while (k < cold.length) await one(cold[k++]); }));
      M.phase('parallel task validation', Date.now() - tw);
    } }
  const segs = [];
  for (const p of pins.pins) {
    process.stdout.write('Validating ' + p.reference + ' … ');
    let r;
    const d = derived.get(p.reference) || null;
    try { r = await M.time('reference validation', () => prepare(PATHS.resolveStored(p.reference), { check: true, overlay: d }, () => {})); }
    catch (e) { console.log('refused'); die(p.reference + ': ' + (e.plain ? e.message : e.stack || e.message) + '\nNothing was built; the reference is unchanged.'); }
    if (r.ctx.src.evidence_fingerprint !== p.evidence_fingerprint) { console.log('refused'); die(p.reference + ': its evidence ' + r.ctx.src.evidence_fingerprint + ' differs from the pinned ' + p.evidence_fingerprint + '. Nothing was built.'); }
    const n = r.GD.steps.length;
    console.log('valid · ' + n + ' learner steps · ' + r.inp.chapters.length + ' chapters' + (r.reused ? ' (validation reused: unchanged since it passed)' : ''));
    segs.push({ ref: p.reference, recording: p.recording, d, ...r });
  }
  // C3 guide-level checks: one identity per asset across the tasks, no baseline value left on the learner screens or in
  // the learner text, every displayed baseline value bound, kept or part of the base world
  let cxRes = null;
  if (ctxJ) {
    const E = [], W = [];
    const b = CX.bindCheck(ctxJ, segs); E.push(...b.E); W.push(...b.W);
    // the text checks and task leads ran in the fast tier (their warnings are in cxW)
    for (const s of segs) { const a = M.time('context screen check', () => CX.screenCheck(ctxJ, s, v.cust)); s.shown = a.shown; E.push(...a.E); W.push(...a.W); }
    cxRes = { E, W: [...cxW, ...W] };
    if (E.length) die('guide context:\n- ' + E.join('\n- ') + (cxRes.W.length ? '\nWarnings:\n- ' + cxRes.W.join('\n- ') : ''));
    const n = segs.reduce((k, s) => k + s.d.pairs.length, 0), subs = segs.reduce((k, s) => k + s.d.subs.length, 0), rw = segs.reduce((k, s) => k + s.d.rewrites.length, 0);
    console.log('Context: ' + ctxJ.scenario.organization + ' · ' + (ctxJ.assets || []).length + ' assets · ' + n + ' value bindings across ' + segs.length + ' tasks · ' + subs + ' learner-text substitutions · ' + rw + ' rewrites (each task re-validated on its personalized screens)');
  }

  if (v.collection) return collection({ dir, C, v, segs, pins, ctxJ, cxRes, cxW, check, reason: a.includes('--reason') ? a[a.indexOf('--reason') + 1] : 'build', OUT });

  // 2b. titles the composition sets: Title Case, concise, one per chapter (WRITING.md). Intelligent rephrasing is allowed
  // (C2.3): a restated title is listed for the reviewer, who judges that the meaning and scope are kept.
  const tE = [], tW = [], tN = [], prodOf = s => (s.guide.task && s.guide.task.product) || '';
  segs.forEach((s, t) => {
    const x = comp.tasks[t], chs = s.inp.chapters, w = 'tasks[' + t + '] (' + s.ref + ')';
    const title = (orig, mine, what) => {
      if (!String(mine || '').trim()) { tE.push(w + ': ' + what + ' is required'); return; }
      const b = WR.titleCase(mine); if (b.length) tE.push(w + ': ' + what + ' "' + mine + '" must be Title Case: ' + b.join(', '));
      if (WR.newWords(mine, orig).length) tN.push('task ' + (t + 1) + ' ' + what + ': "' + orig + '" → "' + mine + '"');
      if (String(mine).split(/s+/).length > 7) tW.push(w + ': ' + what + ' "' + mine + '" is long (at most about 6 words)');
      if (WR.repeatsProduct(mine, prodOf(s))) tW.push(w + ': ' + what + ' "' + mine + '" repeats the product name');
    };
    title(s.story.title, x.title, 'title');
    if (!Array.isArray(x.chapters) || x.chapters.length !== chs.length) tE.push(w + ': chapters: ' + chs.length + ' titles, one per reference chapter: ' + JSON.stringify(chs.map(c => c.title)));
    else chs.forEach((c, j) => title(c.title, x.chapters[j], 'chapter ' + (j + 1)));
  });
  // C2.3: the guide teaches capabilities, not the scenarios: no sample values in its own text, and a guide title that
  // names the collective learning objective rather than stringing task titles together
  // F1: native product labels (an option such as the asset type "Data Set"; product concepts) are not sample content
  const nativeOf = s => { const WD = require('../content/world.js'); return require('../knowledge/concepts.js').native(WD.products(WD.load(s.recording))); };
  const kept = c => c.chosen === c.recorded || /\(kept\)\s*$/i.test(c.chosen || ''), samples = segs.flatMap(s => { const nat = nativeOf(s);
    // a kept option or setting (a security level, a role, a type) is configuration, not sample content
    return ((s.guide && s.guide.content_choices) || []).filter(c => !(kept(c) && /^(option|setting)$/.test(c.kind || '') && c.field && !/name|description|parent|asset|term|domain|system/i.test(c.field))).flatMap(c => [String(c.recorded || ''), kept(c) ? String(c.recorded) : String(c.chosen)]).filter(v => !nat.has(v.toLowerCase().replace(/\s+/g, ' ').trim())); });
  for (const [w, x] of [['title', comp.title], ['intro.lead', comp.intro.lead], ...comp.intro.prerequisites.map(p => ['intro.prerequisites', p]), ...(comp.transitions || []).map((x, k) => ['transitions[' + k + ']', x.text]), ['done.title', comp.done.title], ['done.lead', comp.done.lead], ...comp.done.next.map(x => ['done.next', x])]) {
    const h = WR.sampleHits(x, samples); if (h.length) tE.push(w + ' names sample content (' + h.map(v => '"' + v + '"').join(', ') + '): describe the capability; examples stay in the tasks');
  }
  if (segs.length > 1 && WR.concatenates(comp.title, segs.map((s, t) => comp.tasks[t].title))) tW.push('title "' + comp.title + '" strings task titles together: name the collective learning objective (WRITING.md "Guide titles")');
  if (words(comp.title) > 6) tW.push('title "' + comp.title + '" is long (at most about 6 words)');
  // a listed prerequisite is not something the guide teaches (warning)
  const own = s => new Set(WR.stems(prodOf(s))), key = (s, title) => WR.stems(title).filter(w => !own(s).has(w));
  for (const p of comp.intro.prerequisites) {
    if (/\b(permission|privilege|role|access|licen[cs]e|account)/i.test(p)) continue;   // access the learner must have: never taught here
    if (/\b(existing|already (exists?|created|available)|available in (the|your) (catalog|glossary|environment))\b/i.test(p)) continue;   // F1: an asset that must already exist (a task relates to it) is not what a task teaches
    const have = new Set(WR.stems(p));
    segs.forEach((s, t) => { const k = key(s, comp.tasks[t].title), hit = k.filter(w => have.has(w)).length; if (k.length && hit >= Math.min(2, k.length) && hit / k.length >= 2 / 3) tW.push('intro.prerequisites "' + p + '" may be what task ' + (t + 1) + ' "' + comp.tasks[t].title + '" teaches: list only what the learner must already have'); });
  }
  if (tE.length) die('composition.json:\n- ' + tE.join('\n- ') + (tW.length ? '\nWarnings:\n- ' + tW.join('\n- ') : ''));

  // 3. merge: flows and chapters end to end; learner steps, groups and screens per task, unchanged
  const flowSteps = [], chapters = [], groups = [], steps = [], tasks = [], captures = {}, viewports = {}, ids = new Set();
  segs.forEach((s, t) => {
    const off = flowSteps.length, gOff = groups.length, ch0 = chapters.length, T0 = s.guide.task || {};
    const screen = COMPOSE.mergeScreens(captures, viewports, s, t);
    for (const st of s.inp.flow.steps) {
      const c = { ...st, order: flowSteps.length, node_key: screen(st.node_key) };
      if (ids.has(c.id)) c.id = c.id + '-t' + (t + 1);
      ids.add(c.id); flowSteps.push(c);
    }
    s.inp.chapters.forEach((c, j) => chapters.push({ title: comp.tasks[t].chapters[j], start: c.start + off }));
    s.GD.groups.forEach(g => groups.push(g));
    const own = s.GD.steps, intro = own.find(x => x.kind === 'intro'), done = own.filter(x => x.kind === 'done').pop();
    if (!intro || !done) die(s.ref + ': its learner steps need an opening and a completion step');
    const introStory = s.v.learner.find(x => x.role === 'intro');
    tasks.push({
      title: comp.tasks[t].title, product: T0.product || '', goal: T0.goal || '', minutes: T0.minutes || 0, outcome: T0.outcome || '', achieved: T0.achieved || [],
      lead: ((ctxJ && (ctxJ.tasks || []).find(x => String(x.reference).replace(/\/$/, '') === s.ref)) || {}).lead || (introStory ? [].concat(introStory.s.narration || []).join(' ') : ''), transition: t ? comp.transitions[t - 1].text : '',
      chapters: [ch0, chapters.length - 1], reference: s.ref,
    });
    // the guide's introduction (task 1) or this task's transition card stands on the reference's opening screen
    steps.push({ i: intro.i + off, kind: t ? 'task' : 'intro', task: t, group: null, learn: '', click: null, anchor: null, focus: null });
    for (const x of own) if (x !== intro && x !== done) steps.push({ ...x, i: x.i + off, group: x.group == null ? null : x.group + gOff, task: t });
    if (t === segs.length - 1) steps.push({ i: done.i + off, kind: 'done', task: t, group: null, learn: '', click: null, anchor: null, focus: null });
  });
  const flow = { ...segs[0].inp.flow, id: 'composed-' + v.at.slug, title: comp.title, steps: flowSteps };
  const products = [...new Set(tasks.map(t => t.product).filter(Boolean))];
  const GD = {
    task: { product: String(comp.product || '').trim() || (products.length === 1 ? products[0] : ''), goal: '', minutes: tasks.reduce((n, t) => n + (t.minutes || 0), 0), prerequisites: comp.intro.prerequisites, outcome: '', achieved: [], next: comp.done.next },
    appearance: segs[0].GD.appearance || {}, groups, steps, tasks: tasks.map(({ reference, ...t }) => t),
    intro: { lead: comp.intro.lead }, done: { title: comp.done.title, lead: comp.done.lead },
  };
  const nLearn = steps.filter(x => !/intro|done|task/.test(x.kind)).length;
  console.log('Composed: ' + tasks.length + ' tasks · ' + chapters.length + ' chapters · ' + nLearn + ' learner steps (all kept) · ' + flowSteps.length + ' faithful steps · ' + Object.keys(captures).length + ' screens · ≈' + GD.task.minutes + ' min' +
    '\nTasks: ' + tasks.map((t, k) => (k + 1) + '. ' + t.title + ' (' + (t.chapters[1] - t.chapters[0] + 1) + ' chapters)').join(' → ') +
    (v.recs.length > 1 ? '\nRecordings: ' + v.recs.join(', ') + ' (joined by transition cards; no captured navigation between them is claimed)' : ''));
  if (tN.length) console.log('Restated titles (check that each keeps its meaning and scope):\n- ' + tN.join('\n- '));
  const allW = [...tW, ...(cxRes ? cxRes.W : cxW)];
  if (allW.length) console.log('Warnings:\n- ' + allW.join('\n- '));
  if (check) { console.log('Check passed (nothing written).'); return; }

  // 4. guide.html: the shared player, the Coach and the guide runtime, as for a Guide Reference
  const tw = Date.now();
  const packed = PACK.pack(require('../content/clean.js').deliverable(captures));
  const parts = guideParts('// ---- interactive guide (composed; learner layer only) ----\nconst GUIDE = ' + json(GD) + ';\n');
  const built = assembleDemo(parts, { title: comp.title, flow, chapters, captures: packed.captures, parts: packed.parts, uses: packed.uses, viewports,
    themes: B.loadThemes('guide'), defaultTheme: 'coach', appearance: {}, brand: brandOf(segs), source: { demoId: v.at.slug } });   // the guide's name only: its folder names a customer, whom a guide never shows (COMPOSITION-50)
  M.phase('assemble', Date.now() - tw);
  deliver({ dir, C, v, segs, pins, ctxJ, cxRes, OUT, reason: a.includes('--reason') ? a[a.indexOf('--reason') + 1] : 'build', built, tasks: tasks.length, chapters: chapters.length, nLearn });
})().catch(e => die(e.stack || e.message));

// ---- shared by a composed guide and a collection: the page's parts, and what a validated build writes ----
function brandOf(segs) { return require('../platform/ecosystems.js').brandOf(segs.flatMap(s => s.ctx.recMan.captures.filter(c => s.ctx.nodes.includes(c.node_key)))); }
function json(x) { return JSON.stringify(x).replace(/</g, '\\u003c'); }
function guideParts(data, before = '') {
  return { css: B.CSS, controlsCss: '', playerJs: before + B.PLAYER_JS, controlsJs: '', stage: B.STAGE_HTML, extraJs: data +
    '// visibility and reveal model shared with the player and the evidence extractor (factory/capture/reach.js)\nconst GUIDE_REACH = (' + REACH.reachKit.toString() + ')();\n' + fs.readFileSync(path.join(__dirname, '..', 'runtime', 'player', 'guide-runtime.js'), 'utf8') };
}
function deliver({ dir, C, v, segs, pins, ctxJ, cxRes, OUT, reason, built, tasks, chapters, nLearn }) {
  const file = path.join(dir, 'guide.html');
  fs.writeFileSync(file, built.html);
  fs.writeFileSync(path.join(C, 'build.json'), JSON.stringify({ schema_name: 'guide-composed-build', schema_version: '1', built_at: new Date().toISOString(),
    references: pins.pins.map(p => ({ reference: p.reference, revision: p.revision, evidence_fingerprint: p.evidence_fingerprint })),
    context: ctxJ ? { organization: ctxJ.scenario.organization, assets: (ctxJ.assets || []).length, customer: ctxJ.customer || null, base: ctxJ.base || null } : null,
    tasks, chapters, learner_steps: nLearn, screens: built.screens, task_edits: pins.pins.filter(p => OUT.edits(dir, p.reference)).map(p => p.reference) }, null, 2) + '\n');
  // GLC: the artifacts that produced this validated build become a revision (deduplicated; rollback restores them)
  const rv = OUT.record(dir, { reason, references: pins.pins.map(p => p.reference + '@' + p.revision), learner_steps: nLearn, screens: built.screens });
  try { require('../library/manifest.js').write(dir); } catch (e) { console.warn('manifest.json not written: ' + e.message); }   // Phase 2A-4: item manifest
  console.log('Revision ' + rv.id + (rv.recorded ? ' recorded' : ' (artifacts unchanged)') + ': ' + PATHS.store(PATHS.internal(dir, 'history', rv.id)));
  // F1: a validated customer guide adds its new translations to the customer world (never changes existing ones);
  // GLC C: global values only (task_values belong to this guide's tasks)
  if (ctxJ && ctxJ.customer) {
    const WD = require('../content/world.js'), IDS = require('../content/identity.js').ofReferences(pins.pins.map(p => p.reference));   // 2A-5: keyed by business identity
    const r = WD.recordCustomer(ctxJ.customer, CX.worldValues(ctxJ).map(p => ({ ...p, identities: IDS.get(p.value) || [] })), v.at.slug);
    cxRes.customerWorld = r;
    console.log('Customer world ' + PATHS.relPath(PATHS.customers(ctxJ.customer, 'world.json')) + ': ' + r.added + ' new translation(s)' + (r.overrides.length ? '; ' + r.overrides.length + ' value(s) differ in this guide (kept here, shared world unchanged): ' + r.overrides.slice(0, 5).map(o => '"' + o.value.slice(0, 40) + '" → "' + o.guide.slice(0, 40) + '" (shared "' + o.shared.slice(0, 40) + '")').join('; ') : ''));
  }
  if (ctxJ) { fs.writeFileSync(path.join(CX.dirOf(dir), 'report.md'), CX.reportText(ctxJ, v, segs, cxRes)); console.log('Context report: ' + PATHS.store(path.join(CX.dirOf(dir), 'report.md'))); }
  console.log('Guide written: ' + PATHS.store(file) + ' (' + built.screens + ' screens, ' + (Buffer.byteLength(built.html) / 1e6).toFixed(1) + ' MB)');
}

// ---- a collection: independent guides on one page, sharing the player and every common screen part ----
function collection({ dir, C, v, segs, pins, ctxJ, cxRes, cxW, check, reason, OUT }) {
  const flowSteps = [], set = [], captures = {}, viewports = {};
  segs.forEach((s, t) => {
    const screen = COMPOSE.mergeScreens(captures, viewports, s, t);
    const from = flowSteps.length;
    for (const st of s.inp.flow.steps) flowSteps.push({ ...st, node_key: screen(st.node_key) });
    set.push({ id: s.ref.split(/[/:]/).pop(), title: s.story.title, flow: s.inp.flow.id, from, to: flowSteps.length, chapters: s.inp.chapters, guide: s.GD });
  });
  const nLearn = set.reduce((n, g) => n + g.guide.steps.filter(x => !/intro|done|task/.test(x.kind)).length, 0), nCh = set.reduce((n, g) => n + g.chapters.length, 0);
  console.log('Collection: ' + set.length + ' independent guides · ' + nLearn + ' learner steps · ' + Object.keys(captures).length + ' screens\n' + set.map(g => '- ' + g.id + ': ' + g.title).join('\n'));
  const W = cxRes ? cxRes.W : cxW; if (W.length) console.log('Warnings:\n- ' + W.join('\n- '));
  if (check) { console.log('Check passed (nothing written).'); return; }
  const tw = Date.now(), title = v.q.title.trim(), packed = PACK.pack(require('../content/clean.js').deliverable(captures));
  // the collection's index for a host page (an Implementation Playbook's Practice Mode): per guide its address, chapters
  // with the flow step each starts at (#guide=<id>&step=<flow step id>), learner steps and the example values it shows.
  // Data only; guide.html is unchanged by it.
  const page = x => /^(intro|task|done)$/.test(x.kind);
  fs.writeFileSync(path.join(C, 'collection.json'), JSON.stringify({ schema_name: 'guide-collection-index', schema_version: '1', title,
    guides: set.map((g, t) => { const F = segs[t].inp.flow.steps, L = g.guide.steps, T = g.guide.task || {};
      const first = (a, b) => L.find(x => !page(x) && x.i >= a && x.i < b);
      const steps = L.filter((x, k) => !page(x) && !(x.group != null && k > 0 && L[k - 1].group === x.group)).length;   // numbered as the guide numbers them
      return { id: g.id, reference: segs[t].ref, title: g.title, product: T.product || '', minutes: T.minutes || 0, goal: T.goal || '', outcome: T.outcome || '', achieved: T.achieved || [], steps,
        chapters: g.chapters.map((c, j) => { const nx = g.chapters[j + 1], x = first(c.start, nx ? nx.start : Infinity); return { title: c.title, at: x ? F[x.i].id : null }; }),
        examples: [...new Set(L.flatMap(x => (x.ui && x.ui.example) || []).map(v => String(v).trim()).filter(Boolean))] }; }) }, null, 2) + '\n');
  // before the player starts, the page becomes the one guide its address names (#guide=<id>); without one, the first, under a list of all
  const before = 'const GUIDE_SET = ' + json(set) + ';\nconst GUIDE_ASKED = GUIDE_SET.find(g => g.id === (/(?:^#|&)guide=([^&]*)/.exec(location.hash) || [])[1]), GUIDE_NOW = GUIDE_ASKED || GUIDE_SET[0];\n' +
    'FLOW.id = GUIDE_NOW.flow; FLOW.title = document.title = GUIDE_NOW.title; FLOW.steps = FLOW.steps.slice(GUIDE_NOW.from, GUIDE_NOW.to); CHAPTERS.splice(0, CHAPTERS.length, ...GUIDE_NOW.chapters);\n';
  const choose = () => {
    if (GUIDE_ASKED || GUIDE_SET.length < 2) return;
    const d = document.createElement('div'); d.id = 'guide-set';
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;overflow:auto;display:grid;place-content:center;gap:10px;padding:40px 20px;background:#f6f7f9;color:#1c2430;font:16px/1.45 system-ui,sans-serif';
    const h = document.createElement('h1'); h.textContent = DEMO_TITLE; h.style.cssText = 'margin:0 0 12px;font-size:26px;font-weight:600'; d.append(h);
    for (const g of GUIDE_SET) { const b = document.createElement('button'); b.textContent = g.title; b.style.cssText = 'font:inherit;text-align:start;padding:14px 20px;min-width:min(420px,80vw);border:1px solid #d5dae1;border-radius:12px;background:#fff;color:inherit;cursor:pointer'; b.onclick = () => { location.hash = 'guide=' + g.id; location.reload(); }; d.append(b); }
    document.body.append(d); d.querySelector('button').focus();
  };
  const parts = guideParts('// ---- interactive guides (a collection; learner layers only) ----\nconst GUIDE = GUIDE_NOW.guide;\nDemoPlayer.title = GUIDE_NOW.title;\n(' + choose.toString() + ')();\n', before);
  const built = assembleDemo(parts, { title, flow: { ...segs[0].inp.flow, id: 'collection-' + v.at.slug, title, steps: flowSteps }, chapters: set[0].chapters, captures: packed.captures, parts: packed.parts, uses: packed.uses, viewports,
    themes: B.loadThemes('guide'), defaultTheme: 'coach', appearance: {}, brand: brandOf(segs), source: { demoId: v.at.slug } });   // the guide's name only: its folder names a customer, whom a guide never shows (COMPOSITION-50)
  M.phase('assemble', Date.now() - tw);
  deliver({ dir, C, v, segs, pins, ctxJ, cxRes, OUT, reason, built, tasks: set.length, chapters: nCh, nLearn });
}
