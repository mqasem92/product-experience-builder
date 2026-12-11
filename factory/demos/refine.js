#!/usr/bin/env node
'use strict';
const PATHS = require('../platform/paths.js');

/**
 * Product Experience Builder — AI refinement of an existing demo (M05.2, deterministic part)
 *
 * Works on any demo folder (reference or customer) from its latest saved edits file
 * (<demo>/edits/<id>.edits.json, written by the Studio's Save). Two steps around the AI:
 *
 *   brief  — writes a compact context for the requested steps/chapters: current storyline, the steps
 *            in scope with their screens, selected elements, neighbours, navigation evidence and the
 *            demo's knowledge → <demo>/_internal/intelligence/refinement/brief.{md,json}
 *            (extracts the screen evidence once if the demo has none yet)
 *   (AI)   — writes refinement.json next to the brief, following factory/standards/demos/REFINING.md
 *   apply  — validates the refinement against the brief's scope and the evidence, writes the next
 *            edits revision (previous one archived), checks nothing outside the scope changed,
 *            updates current-story.json / knowledge, rebuilds demo.html and studio.html
 *
 * Usage:
 *   node factory/demos/refine.js brief --input <demo> [--missing] [--steps 31,32|<step ids>] [--chapter <n|id>]
 *                                      [--targets] [--request "what the user asked"]
 *   node factory/demos/refine.js apply --input <demo> [--no-build]
 *
 * Default scope: --missing (steps without narration or with a placeholder title).
 * --targets allows explanation-target and navigation-beacon changes for the steps in scope.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const B = { ...require('../runtime/player/core.js'), ...require('../runtime/inputs.js') };
const E = require('../runtime/edits.js');
const C = require('../evidence/lookup.js');

const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (['--missing', '--targets', '--no-build'].includes(a)) args[a.slice(2)] = true;
  else if (a.startsWith('--')) args[a.slice(2)] = rest[++i];
}
const die = m => { console.error('ERROR:', m); process.exit(1); };
if (!['brief', 'apply'].includes(cmd) || !args.input) die('usage: refine.js brief|apply --input <demo> [options] (see header)');
const dir = path.resolve(args.input);
const slug = path.basename(dir);
const intelDir = PATHS.internal(dir, 'intelligence');
const refDir = path.join(intelDir, 'refinement');
const editsPath = B.editsFileOf(dir);
const rel = p => path.relative(process.cwd(), p);
const readJSON = (f, what) => { try { return require('../platform/util.js').loadJSON(f, what); } catch (e) { die(e.message); } };

// ---- the demo as it is now: original flow + latest saved edits file ----
const { flow, chapters, captureNames } = B.loadInputs(dir, null, { screens: false });
const saved = fs.existsSync(editsPath) ? readJSON(editsPath) : null;
if (saved) { const v = E.validate(saved, flow, chapters); if (!v.ok) die('edits file rejected: ' + v.errors.join('; ')); }
const edits = saved ? E.migrate(E.clone(saved), flow, chapters) : E.empty(flow);
const revision = edits.revision || 0;
const eff = E.apply(flow, chapters, edits);
const steps = eff.flow.steps;
const chapterOf = new Map(); eff.structure.chapters.forEach(c => c.step_ids.forEach(id => chapterOf.set(id, c)));
const origIds = new Set(flow.steps.map(s => s.id));
const origin = s => (edits.added?.[s.id] ? 'added in the Studio' : 'original') + (edits.steps?.[s.id] ? ' · edited: ' + Object.keys(edits.steps[s.id]).join(', ') : '');

// ---- evidence (analysed once per demo) and knowledge ----
function loadEvidence() {
  const f = path.join(intelDir, 'evidence.json');
  if (!fs.existsSync(f)) {
    console.log('No screen evidence for this demo yet: extracting it once (offline) …');
    execFileSync(process.execPath, [path.join(__dirname, '..', 'evidence', 'extract.js'), '--input', dir, '--output', intelDir], { stdio: ['ignore', 'inherit', 'inherit'] });
  }
  return readJSON(f);
}
const evidence = loadEvidence();
const screens = new Map(evidence.screens.map(s => [s.node_key, s]));
const knowFile = ['reference-knowledge.json', 'customer-knowledge.json'].map(f => path.join(intelDir, f)).find(f => fs.existsSync(f)) || path.join(intelDir, 'reference-knowledge.json');   // reference or customer demo
const knowledge = fs.existsSync(knowFile) ? readJSON(knowFile) : null;

const label = (node, id) => { const it = C.itemOn(screens.get(node), id); return it ? it.kind + ' "' + it.label + '"' : null; };
// A selected element that the evidence does not list (e.g. picked in the Studio): describe it by the listed items around it
function describeSelected(node, sel) {
  if (!sel?.nv_id) return 'none';
  const exact = label(node, sel.nv_id);
  if (exact) return '#' + sel.nv_id + ' ' + exact;
  const d = sel.dimensions, sc = screens.get(node);
  if (!d || !sc) return '#' + sel.nv_id + ' (not in the screen evidence)';
  const r = { x: d.left, y: d.top, w: d.width, h: d.height }, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const items = sc.items.filter(i => i.rect && !/^(missing|hidden)$/.test(i.kind));
  const around = items.filter(i => cx >= i.rect.x && cx <= i.rect.x + i.rect.w && cy >= i.rect.y && cy <= i.rect.y + i.rect.h).sort((a, b) => a.rect.w * a.rect.h - b.rect.w * b.rect.h).slice(0, 3);
  const inside = items.filter(i => i.rect.x >= r.x - 2 && i.rect.y >= r.y - 2 && i.rect.x + i.rect.w <= r.x + r.w + 2 && i.rect.y + i.rect.h <= r.y + r.h + 2).slice(0, 8);
  return '#' + sel.nv_id + ' (element picked in the Studio, ' + Math.round(r.w) + '×' + Math.round(r.h) + ' at ' + Math.round(r.x) + ',' + Math.round(r.y) + ')' +
    (inside.length ? '; contains: ' + inside.map(i => '#' + i.id + ' ' + i.kind + ' "' + i.label + '"').join(', ') : '') +
    (around.length ? '; inside: ' + around.map(i => '#' + i.id + ' ' + i.kind + ' "' + i.label + '"').join(', ') : '');
}
const transitionOf = k => {
  const a = steps[k], b = steps[k + 1];
  if (!b || a.node_key === b.node_key) return null;
  return evidence.transitions.find(t => t.from === a.node_key && t.to === b.node_key) || { from: a.node_key, to: b.node_key, candidates: [] };
};
const screenName = node => screens.get(node)?.name || captureNames[node] || node;
const missing = s => (s.appearance !== 'INVISIBLE' && !C.stepParas(s).length) || !s.title || /^new step$/i.test(s.title.trim());

if (cmd === 'brief') brief(); else apply();

// =====================================================================================================
function brief() {
  // ---- scope ----
  const scope = new Set(), scopeCh = new Set();
  const byRef = r => { const n = Number(r); return Number.isInteger(n) && n >= 1 && n <= steps.length ? steps[n - 1] : steps.find(s => s.id === r); };
  if (args.steps) for (const r of String(args.steps).split(',').map(x => x.trim()).filter(Boolean)) { const s = byRef(r); if (!s) die('no step ' + r + ' (use step numbers 1–' + steps.length + ' or step ids)'); scope.add(s.id); }
  if (args.chapter) {
    const n = Number(args.chapter), chs = eff.structure.chapters;
    const c = Number.isInteger(n) && n >= 1 && n <= chs.length ? chs[n - 1] : chs.find(x => x.id === args.chapter || x.title === args.chapter);
    if (!c) die('no chapter ' + args.chapter + ' (use 1–' + chs.length + ', a chapter id or title)');
    scopeCh.add(c.id); c.step_ids.forEach(id => scope.add(id));
  }
  if (args.missing || (!args.steps && !args.chapter)) steps.filter(missing).forEach(s => scope.add(s.id));
  if (!scope.size && !scopeCh.size) { console.log('Nothing to refine: every step has a title and narration (revision ' + revision + '). Use --steps or --chapter to choose steps.'); return; }

  // ---- brief ----
  const md = [];
  const num = id => steps.findIndex(s => s.id === id) + 1;
  md.push('# Refinement brief — ' + slug, '',
    'Follow factory/standards/demos/REFINING.md. Write `refinement.json` in this folder; then run `node factory/demos/refine.js apply --input ' + rel(dir) + '`.', '',
    '- Request: ' + (args.request || '(not given: complete what is missing)'),
    '- ' + require('../platform/knowledge.js').scope(dir, require('../library/products.js').of(dir)),
    '- Demo: `' + flow.id + '` · ' + steps.length + ' steps · ' + eff.structure.chapters.length + ' chapters',
    '- Based on: ' + (saved ? 'edits file ' + rel(editsPath) + ' · **revision ' + revision + '** (saved ' + (edits.saved_at || '?') + ')' : 'the original demo (no saved edits file)'),
    '- Edits saved only in a browser are not visible here (the Studio shows "browser only"): save them to the edits file first.',
    '- In scope: steps ' + [...scope].map(num).sort((a, b) => a - b).join(', ') + (scopeCh.size ? ' · chapter titles: ' + [...scopeCh].map(id => '"' + eff.structure.chapters.find(c => c.id === id).title + '"').join(', ') : '') +
      ' · targets (highlight / beacon) ' + (args.targets ? '**may** change' : 'stay unchanged'), '');
  if (knowledge) {
    md.push('## Demo knowledge', '', '- Scenario: ' + (knowledge.scenario?.title || '') + ' — ' + (knowledge.scenario?.summary || ''),
      '- Products: ' + (knowledge.products || []).map(p => p.name).join('; '),
      '- Business value: ' + (knowledge.business_value || []).join(' · '), '');
  } else md.push('## Demo knowledge', '', '- None recorded yet for this demo; rely on the screens and the storyline.', '');

  md.push('## Current storyline (all steps)', '');
  for (const c of eff.structure.chapters) {
    md.push('### ' + (eff.structure.chapters.indexOf(c) + 1) + '. ' + c.title + ' (`' + c.id + '`)' + (scopeCh.has(c.id) ? ' — **title in scope**' : ''));
    for (const id of c.step_ids) {
      const k = num(id) - 1, s = steps[k], paras = C.stepParas(s);
      md.push('- ' + (k + 1) + (scope.has(id) ? ' **[in scope]**' : '') + ' ' + s.appearance + ' "' + (s.title || '') + '" · ' + screenName(s.node_key) +
        (s.selector?.nv_id ? ' · explains #' + [s.selector.nv_id, ...(s.selector.with || [])].join(', #') : '') + ((s.beacons || []).length ? ' · beacon #' + s.beacons.map(b => b.selector?.nv_id).join(',#') : '') +
        ' — ' + (paras.length ? paras.join(' ') : '(no narration)'));
    }
  }

  md.push('', '## Steps in scope', '');
  const shown = new Set(), firstOn = new Map();
  for (const id of [...scope].sort((a, b) => num(a) - num(b))) {
    const k = num(id) - 1, s = steps[k], t = transitionOf(k);
    md.push('### Step ' + (k + 1) + ' · `' + id + '`', '',
      '- Chapter: ' + chapterOf.get(id).title + ' · type ' + s.appearance + ' · ' + origin(s),
      '- Screen: ' + screenName(s.node_key) + ' (`' + s.node_key + '`)',
      '- Title: ' + (s.title || '(none)'),
      '- Narration: ' + (C.stepParas(s).join(' / ') || '(none)'),
      '- Explanation target: ' + describeSelected(s.node_key, s.selector),
      '- Beacons: ' + ((s.beacons || []).map(b => describeSelected(s.node_key, b.selector) + ' · action ' + (b.actions?.[0]?.type || 'next')).join('; ') || 'none'),
      // neighbours by number and title: their full narration is in "Current storyline" above
      '- Before: ' + ([k - 2, k - 1].filter(i => i >= 0).map(i => (i + 1) + ' "' + steps[i].title + '"').join(' | ') || 'none (first step)'),
      '- After: ' + ([k + 1, k + 2].filter(i => i < steps.length).map(i => (i + 1) + ' "' + steps[i].title + '"').join(' | ') || 'none (last step)'),
      '- Next step ' + (t ? 'changes screen to ' + screenName(t.to) + '; navigation candidates: ' + (t.candidates.length ? t.candidates.map(c => '#' + c.id + ' ' + c.kind + ' "' + c.label + '" (' + c.confidence + ': ' + c.evidence.join('+') + ')').join('; ') : 'none (presenter uses Next)') : 'stays on this screen'));
    const ks = knowledge?.screens?.find(x => x.node_key === s.node_key);
    if (shown.has(s.node_key)) { md.push('- Screen context: as for step ' + firstOn.get(s.node_key) + ' (same screen)', ''); continue; }
    firstOn.set(s.node_key, k + 1);
    if (ks) md.push('- Screen purpose: ' + ks.purpose, '- Key content: ' + (ks.key_content || []).map(x => '#' + x.id + ' ' + x.label + ' — ' + x.meaning).join('; '));
    const caps = (knowledge?.capabilities || []).filter(c => (c.screens || []).includes(s.node_key));
    if (caps.length) md.push('- Capabilities on this screen: ' + caps.map(c => c.name + ' — ' + c.what + ' (value: ' + c.value + ')').join('; '));
    for (const a of (knowledge?.author_intent || []).filter(x => x.node_key === s.node_key)) md.push('- The recording\'s author marked: ' + a.marks.map(m => C.markText(m)).join('; ') + (a.intent ? ' → ' + a.intent : ''));
    md.push('');
    shown.add(s.node_key);
  }

  // Full screen evidence is copied only when targets may change (the AI then chooses capture ids). Otherwise the
  // selected elements are described above and every component stays one read away in evidence.md.
  const evFile = path.join(intelDir, 'evidence.md');
  const evMd = fs.existsSync(evFile) ? fs.readFileSync(evFile, 'utf8') : '';
  if (args.targets) {
    md.push('## Screen evidence (screens of the steps in scope)', '');
    for (const node of shown) {
      const m = evMd.match(new RegExp('^## Screen ' + node + '\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))', 'm'));
      md.push(m ? m[0].replace(/^## /, '### ').trim() : '### Screen ' + node + '\n\n(no evidence for this screen)', '');
    }
  } else {
    md.push('## Screen evidence', '', 'Targets stay unchanged, so the full component lists are not copied here. Every component of these screens, with its capture id, is in `' + rel(evFile) + '` under the headings below; read a section when you need more context than the selected element and its contents:', '',
      ...[...shown].map(n => '- `## Screen ' + n + '` (' + screenName(n) + ')'), '');
  }

  fs.mkdirSync(refDir, { recursive: true });
  const stale = path.join(refDir, 'refinement.json');
  if (fs.existsSync(stale)) fs.renameSync(stale, path.join(refDir, 'refinement.unapplied-' + Date.now() + '.json'));
  fs.writeFileSync(path.join(refDir, 'brief.md'), md.join('\n') + '\n');
  fs.writeFileSync(path.join(refDir, 'brief.json'), JSON.stringify({
    schema_name: 'refinement-brief', schema_version: '1', demo_id: flow.id, base_revision: revision, base_saved_at: edits.saved_at || null,
    evidence_fingerprint: evidence.evidence_fingerprint, request: args.request || null, created_at: new Date().toISOString(),
    scope: { steps: [...scope], chapters: [...scopeCh], targets: !!args.targets },
  }, null, 2) + '\n');
  console.log('Brief: ' + rel(path.join(refDir, 'brief.md')) + ' · revision ' + revision + ' · ' + scope.size + ' step(s)' + (scopeCh.size ? ' + ' + scopeCh.size + ' chapter title(s)' : '') + ' in scope' + (args.targets ? ' · targets may change' : ''));
  console.log('Next: write ' + rel(stale) + ' (factory/standards/demos/REFINING.md), then: node factory/demos/refine.js apply --input ' + rel(dir));
}

// =====================================================================================================
function apply() {
  const bf = readJSON(path.join(refDir, 'brief.json'), 'the brief (run refine.js brief first)');
  const patchFile = path.join(refDir, 'refinement.json');
  if (!fs.existsSync(patchFile)) die('no refinement.json in ' + rel(refDir) + ' (the AI writes it from brief.md)');
  const patch = readJSON(patchFile);
  if (bf.demo_id !== flow.id || patch.demo_id && patch.demo_id !== flow.id) die('the brief or refinement belongs to another demo');
  if (bf.base_revision !== revision || (bf.base_saved_at || null) !== (edits.saved_at || null)) die('the edits file changed since the brief (now revision ' + revision + ', brief revision ' + bf.base_revision + '): run refine.js brief again');
  if (patch.base_revision !== undefined && patch.base_revision !== revision) die('refinement.json was written for revision ' + patch.base_revision + ', the edits file has revision ' + revision);
  if (bf.evidence_fingerprint !== evidence.evidence_fingerprint) die('the screen evidence changed since the brief: run refine.js brief again');

  const errors = [], warnings = [];
  const inScope = new Set(bf.scope.steps), chScope = new Set(bf.scope.chapters);
  const next = E.clone(edits);
  next.steps = next.steps || {};
  const changed = [];
  for (const [id, p] of Object.entries(patch.steps || {})) {
    const k = steps.findIndex(s => s.id === id), s = steps[k];
    const where = 'step ' + (k + 1) + ' (' + id + ')';
    if (!s) { errors.push('unknown step ' + id); continue; }
    if (!inScope.has(id)) { errors.push(where + ' is not in the brief\'s scope'); continue; }
    const extra = Object.keys(p).filter(f => !['title', 'narration', 'explain', 'navigate', 'beacon_position'].includes(f));
    if (extra.length) errors.push(where + ': cannot change ' + extra.join(', '));
    const o = { ...(next.steps[id] || {}) };
    if ('title' in p) {
      if (!p.title || typeof p.title !== 'string') errors.push(where + ': empty title'); else if (p.title.length > 70) warnings.push(where + ': title longer than 70 characters');
      o.title = p.title;
    }
    if ('narration' in p) {
      const paras = (Array.isArray(p.narration) ? p.narration : [p.narration]).map(String).filter(x => x.trim());
      if (!paras.length && s.appearance !== 'INVISIBLE') errors.push(where + ': empty narration');
      for (const n of C.narrationNotes({ type: s.appearance, title: 'title' in p ? p.title : s.title, paras })) warnings.push(where + ': ' + n);   // NARRATION.md guidelines
      o.narration = C.tiptapDoc(paras);
    }
    if (C.EMAIL.test((p.title || '') + ' ' + [].concat(p.narration || []).join(' '))) errors.push(where + ': contains an e-mail address');
    const sc = screens.get(s.node_key);
    if ('explain' in p || 'navigate' in p || 'beacon_position' in p) {
      if (!bf.scope.targets) errors.push(where + ': highlights and beacons change only when requested (brief --targets)');
      else if (!sc) errors.push(where + ': no screen evidence for ' + s.node_key);
    }
    if (bf.scope.targets && sc && 'explain' in p) {
      const ex = C.targets(p.explain), its = ex.map(id => C.itemOn(sc, id) || (errors.push(where + ': explanation target #' + id + ' is not on screen ' + s.node_key), null)).filter(Boolean);
      if (!ex.length) { if (s.appearance === 'TOOLTIP') warnings.push(where + ': tooltip without explanation target (a card without a highlight)'); o.selector = null; }
      else if (its.length && s.appearance === 'MODAL') errors.push(where + ': a MODAL has no explanation target');
      else if (its.length) o.selector = C.selectorFor(sc, its[0], its.slice(1));
    }
    if (bf.scope.targets && sc && ('navigate' in p || 'beacon_position' in p)) {
      const nav = 'navigate' in p ? C.bare(p.navigate) : s.beacons?.[0]?.selector?.nv_id || null;
      if (nav === null) o.beacons = [];
      else {
        const it = C.itemOn(sc, nav);
        if (!it) errors.push(where + ': navigation target #' + nav + ' is not on screen ' + s.node_key);
        else {
          const t = transitionOf(k);
          if (!t) warnings.push(where + ': the next step stays on this screen (the beacon only advances the story)');
          else if (!t.candidates.some(c => c.id === String(nav))) warnings.push(where + ': #' + nav + ' has no recorded evidence for the move to ' + screenName(t.to));
          const pos = C.BEACON_PREF.includes(p.beacon_position) ? p.beacon_position : C.beaconPosition(sc, it);
          const b0 = s.beacons?.[0];
          const beacon = { ...(b0 || { id: E.uid('bc'), actions: [{ type: 'next' }], show_highlight: false, hide_beacon: false }), selector: C.selectorFor(sc, it) };
          delete beacon.beacon_position; if (pos !== 'center') beacon.beacon_position = pos;
          o.beacons = [beacon, ...(s.beacons || []).slice(1)];
        }
      }
    }
    next.steps[id] = o;
    changed.push(id);
  }
  const chChanged = [];
  if (Object.keys(patch.chapters || {}).length) {
    next.structure = next.structure ? next.structure : E.clone(eff.structure);
    for (const [cid, p] of Object.entries(patch.chapters)) {
      const c = next.structure.chapters.find(x => x.id === cid);
      if (!c) { errors.push('unknown chapter ' + cid); continue; }
      if (!chScope.has(cid)) { errors.push('chapter "' + c.title + '" is not in the brief\'s scope'); continue; }
      if (!p.title || p.title.length > 40) (p.title ? warnings : errors).push('chapter ' + cid + ': ' + (p.title ? 'title longer than 40 characters' : 'empty title'));
      c.title = p.title; chChanged.push(cid);
    }
  }
  if (errors.length) { console.error('Refinement rejected (' + errors.length + '):\n  - ' + errors.join('\n  - ') + (warnings.length ? '\nWarnings:\n  - ' + warnings.join('\n  - ') : '')); process.exit(1); }

  // ---- guard: only the requested steps and chapter titles differ ----
  const after = E.apply(flow, chapters, next);
  const strip = (s, id) => { const c = E.clone(s); if (changed.includes(id)) { delete c.title; delete c.narration; if (bf.scope.targets) { delete c.selector; delete c.beacons; } } return JSON.stringify(c); };
  const ids = a => a.structure.chapters.map(c => c.id + ':' + c.step_ids.join(',')).join('|');
  if (ids(after) !== ids(eff)) die('internal check: story order changed');
  after.flow.steps.forEach((s, i) => { if (strip(s, s.id) !== strip(steps[i], s.id)) die('internal check: step ' + (i + 1) + ' changed outside the request'); });
  eff.structure.chapters.forEach((c, i) => { if (c.title !== after.structure.chapters[i].title && !chChanged.includes(c.id)) die('internal check: chapter ' + c.title + ' changed'); });
  if (JSON.stringify(after.appearance) !== JSON.stringify(eff.appearance)) die('internal check: appearance changed');
  const actuallyChanged = after.flow.steps.filter((s, i) => JSON.stringify(s) !== JSON.stringify(steps[i])).map(s => s.id);

  // ---- write: archive the previous revision, then the next one ----
  if (saved) {
    const hist = path.join(dir, 'edits', 'history', slug + '.edits.r' + revision + '.json');
    if (!fs.existsSync(hist)) { fs.mkdirSync(path.dirname(hist), { recursive: true }); fs.copyFileSync(editsPath, hist); }
  }
  next.revision = revision + 1;
  next.saved_at = new Date().toISOString();
  fs.mkdirSync(path.dirname(editsPath), { recursive: true });
  fs.writeFileSync(editsPath, JSON.stringify(next, null, 2) + '\n');
  const logDir = path.join(refDir, 'log');
  fs.mkdirSync(logDir, { recursive: true });
  fs.writeFileSync(path.join(logDir, 'r' + next.revision + '.json'), JSON.stringify({ revision: next.revision, from_revision: revision, applied_at: next.saved_at, request: bf.request, scope: bf.scope, steps_changed: actuallyChanged, chapters_changed: chChanged, warnings, refinement: patch }, null, 2) + '\n');
  fs.unlinkSync(patchFile);

  // ---- keep the story and knowledge consistent with the refined demo ----
  const snapshot = {
    schema_name: 'current-story', schema_version: '1', demo_id: flow.id, edits_revision: next.revision, updated_at: next.saved_at,
    note: 'The demo as currently saved (original flow + edits). Regenerated by refine.js apply.',
    chapters: after.structure.chapters.map(c => ({ id: c.id, title: c.title, steps: c.step_ids.map(id => {
      const k = after.flow.steps.findIndex(s => s.id === id), s = after.flow.steps[k];
      return { id, number: k + 1, type: s.appearance, node_key: s.node_key, screen: screenName(s.node_key), title: s.title, narration: C.stepParas(s),
        explain: s.selector?.nv_id ? { id: String(s.selector.nv_id), label: label(s.node_key, s.selector.nv_id), ...(s.selector.with ? { with: s.selector.with } : {}) } : null,
        navigate: (s.beacons || []).map(b => ({ id: String(b.selector?.nv_id), label: label(s.node_key, b.selector?.nv_id) })),
        origin: origIds.has(id) ? 'original' : 'added' };
    }) })),
  };
  fs.writeFileSync(path.join(intelDir, 'current-story.json'), JSON.stringify(snapshot, null, 1) + '\n');
  if (knowledge) {
    for (const kc of patch.knowledge?.key_content || []) {
      const id = C.bare(kc.id);
      if (!screens.has(kc.node_key) || !C.itemOn(screens.get(kc.node_key), id)) { warnings.push('knowledge: #' + id + ' not on screen ' + kc.node_key + ' (skipped)'); continue; }
      let sc = knowledge.screens.find(x => x.node_key === kc.node_key);
      if (!sc) knowledge.screens.push(sc = { node_key: kc.node_key, purpose: '', key_content: [] });
      sc.key_content = (sc.key_content || []).filter(x => x.id !== id).concat([{ id, label: kc.label, meaning: kc.meaning }]);
    }
    knowledge.current_story = { file: 'current-story.json', edits_revision: next.revision };
    fs.writeFileSync(knowFile, JSON.stringify(knowledge, null, 1));
  }

  console.log('Refined: revision ' + revision + ' → ' + next.revision + ' · ' + actuallyChanged.length + ' step(s) changed: ' + actuallyChanged.map(id => after.flow.steps.findIndex(s => s.id === id) + 1).join(', ') + (chChanged.length ? ' · ' + chChanged.length + ' chapter title(s)' : '') + ' · nothing else changed');
  if (warnings.length) console.log('Warnings:\n  - ' + warnings.join('\n  - '));
  console.log('Edits file: ' + rel(editsPath) + (saved ? ' (previous: edits/history/' + slug + '.edits.r' + revision + '.json)' : ''));
  if (!args['no-build']) {
    const run = s => execFileSync(process.execPath, [path.join(__dirname, s), '--input', dir], { stdio: ['ignore', 'pipe', 'inherit'] }).toString().split('\n').filter(l => /written|Size/i.test(l)).join(' · ');
    console.log(run('build-demo.js'));
    if (fs.existsSync(path.join(dir, 'studio.html'))) console.log('studio.html still shows the earlier revision; factory.js studio ' + path.basename(dir) + ' rebuilds it when it is needed.');
  }
}
