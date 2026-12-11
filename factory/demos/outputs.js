#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder: experience demo management and refinement (Phase 2B), the demo counterpart of
 * guides/outputs.js on the same lifecycle (library/revisions.js). A demo (experiences/<context>/demos/<demo>/) owns:
 *   _internal/customer/{request,pin,customer-story,content-map}.json   request, pinned references, story, content
 *   _internal/customer/guides.json                                     the interactive guides it offers (guides.js), if any
 *   edits/<demo>.edits.json                                            saved step edits (refine, look, Studio), if any
 * Every successful build records them as a revision in _internal/history/rNNN/. References are never changed.
 *
 *   list ["<words>"] [--json] · show <dir> [--json] · history <dir>
 *   rollback <dir> --to rNNN                            restore a revision and rebuild (a failure changes nothing)
 *   refine <dir> --request "…"                          work copies of the story and the content map, and a brief
 *   refine <dir> --apply [--check] | --discard          validate (and build) the work copies; the previous revision stays in history
 *   review <dir>                                        pictures of what differs from the approved reference (review.js)
 *   archive <dir> · restore <archived dir>              the whole demo → archive/<date>/…, and back
 */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const PATHS = require('../platform/paths.js'), REV = require('../library/revisions.js'), { readJSON } = require('../platform/util.js');

const subdirs = d => fs.existsSync(d) ? fs.readdirSync(d).filter(n => !/^[._]/.test(n) && fs.statSync(path.join(d, n)).isDirectory()).sort() : [];
const C_ = '_internal/customer/', SOURCE = ['customer-story.json', 'content-map.json'].map(f => C_ + f);
const editsRel = dir => 'edits/' + path.basename(dir) + '.edits.json';
const artifacts = dir => [C_ + 'request.json', C_ + 'pin.json', C_ + 'guides.json', ...SOURCE, editsRel(dir)].filter(f => fs.existsSync(path.join(dir, f)));
const histDir = dir => PATHS.internal(dir, 'history'), R_ = dir => PATHS.internal(dir, 'refine');
const history = dir => REV.history(histDir(dir));
const record = (dir, info) => artifacts(dir).length ? REV.record(dir, histDir(dir), artifacts(dir), info) : { id: null, recorded: false };
// a demo built before Phase 2B has no revision yet: its current state becomes r001 before the first change
const baseline = dir => { if (!history(dir).length && fs.existsSync(path.join(dir, 'demo.html'))) record(dir, { reason: 'state before the first managed change' }); };
const build = (dir, args) => execFileSync(process.execPath, ['--max-old-space-size=12288', path.join(__dirname, 'customize.js'), 'build', '--output', dir, ...args], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).toString();
const messageOf = e => ((e.stdout || '') + (e.stderr || '')).toString().trim().split('\n').slice(-30).join('\n');

const status = dir => PATHS.within(dir, () => statusOf(dir));
function statusOf(dir) {
  const q = readJSON(path.join(dir, C_ + 'request.json')) || {}, flow = readJSON(PATHS.internal(dir, 'flow.json')), pin = [].concat(readJSON(path.join(dir, C_ + 'pin.json')) || []);
  const ch = (readJSON(path.join(dir, 'chapters.json')) || {}).chapters || [], ed = readJSON(path.join(dir, editsRel(dir))), h = history(dir), k = PATHS.kindOf(dir) || {};
  const now = h.length ? REV.hash(dir, artifacts(dir)) : null, last = h[h.length - 1];
  const x = q.experience || { type: 'customer', name: q.customer_name || k.owner };
  const refs = pin.map(p => {
    const d = PATHS.resolveStored(p.reference), f = readJSON(PATHS.internal(d, 'flow.json')), e = readJSON(path.join(d, editsRel(d)));
    return { reference: PATHS.keyOf(p.reference), revision: 'edits r' + (p.edits_revision || 0), current: !f ? 'missing' : f.id !== p.flow_id || (f.source_fingerprint || null) !== p.source_fingerprint ? 'regenerated since' : ((e && e.revision) || 0) !== p.edits_revision ? 'newer edits (r' + e.revision + ')' : 'current' };
  });
  return { path: PATHS.store(dir), title: flow ? flow.title : null, context: k.owner || null, experience: { type: x.type, name: x.name }, audience: q.audience || 'unknown', mode: q.mode || null, steps: flow ? flow.steps.length : 0, chapters: ch.map(c => c.title), references: refs,
    edits_revision: ed ? ed.revision : 0, revision: last ? last.id : null, revisions: h.length, pending: fs.existsSync(path.join(R_(dir), 'base.json')),
    state: !fs.existsSync(path.join(dir, 'demo.html')) ? 'not built' : last && last.artifacts !== now ? 'changed since ' + last.id : 'built' };
}
const outputs = () => PATHS.owners('demos').flatMap(({ dir }) => subdirs(dir).map(d => path.join(dir, d))).filter(d => fs.existsSync(path.join(d, C_ + 'request.json'))).map(status);
function find(list, words) {
  const w = String(words || '').toLowerCase().split(/\s+/).filter(Boolean);
  return !w.length ? list : list.filter(s => { const t = [s.path, s.title, s.experience.name, s.experience.type, ...s.chapters, ...s.references.map(r => r.reference)].join(' ').toLowerCase(); return w.every(x => t.includes(x)); });
}
const line = s => '- ' + s.path + ' · ' + (s.title || '(no title)') + ' · ' + s.experience.type + ' ' + s.experience.name + ' · ' + s.steps + ' steps · ' + s.state + (s.revision ? ' · ' + s.revision : '') + (s.pending ? ' · refinement pending' : '');
const show = s => [line(s).slice(2), 'Mode: ' + (s.mode || 'none (made before the modes)') + ' · audience: ' + s.audience, 'Chapters: ' + s.chapters.join(' → '), 'References: ' + s.references.map(r => r.reference + ' @ ' + r.revision + ' (' + r.current + ')').join(', '), 'Saved step edits: ' + (s.edits_revision ? 'revision ' + s.edits_revision : 'none'), 'Revisions: ' + s.revisions].join('\n');

// restore a revision's artifacts. Saved edits come back as a new edits revision (one number never names two states)
function rollback(dir, to) {
  if (!REV.hasRevision(histDir(dir), to)) throw new Error('no revision ' + to + ' (demo output history ' + PATHS.store(dir) + ')');
  const ef = path.join(dir, editsRel(dir)), cur = readJSON(ef), h = path.join(dir, 'edits', 'history');
  const top = Math.max((cur && cur.revision) || 0, ...(fs.existsSync(h) ? fs.readdirSync(h) : []).map(f => +(f.match(/\.edits\.r(\d+)\.json$/) || [0, 0])[1]));
  if (cur) { const hf = path.join(h, path.basename(dir) + '.edits.r' + cur.revision + '.json'); if (!fs.existsSync(hf)) { fs.mkdirSync(h, { recursive: true }); fs.copyFileSync(ef, hf); } }
  const want = REV.restoreRevision(dir, histDir(dir), artifacts(dir), to);
  let e = readJSON(ef);
  if (!e && cur) e = { ...cur, structure: null, added: {}, steps: {}, appearance: null };   // the revision had no step edits: an empty edits revision keeps the numbering
  if (e && JSON.stringify(e) !== JSON.stringify(cur)) { e.revision = top + 1; e.saved_at = new Date().toISOString(); fs.writeFileSync(ef, JSON.stringify(e, null, 2) + '\n'); }
  return want;
}

// ---- refinement in natural language: the demo's own story and content (its pinned reference stays) ----
function refinePrepare(dir, request) {
  if (!request) throw new Error('--request "<what to change, in the user\'s words>" is required');
  if (fs.existsSync(R_(dir))) throw new Error('a refinement is already pending (' + PATHS.store(R_(dir)) + '): apply it or discard it');
  const s = status(dir); if (s.state === 'not built') throw new Error('build the demo first (customer build ' + s.path + ')');
  baseline(dir);
  const W = path.join(R_(dir), 'work');
  for (const f of SOURCE) { fs.mkdirSync(path.dirname(path.join(W, f)), { recursive: true }); fs.copyFileSync(path.join(dir, f), path.join(W, f)); }
  fs.writeFileSync(path.join(R_(dir), 'base.json'), JSON.stringify({ artifacts: REV.hash(dir, artifacts(dir)), request, at: new Date().toISOString() }, null, 2) + '\n');
  // a Standard demo's story file holds only what is new: its complete journey is listed from the built demo
  const own = readJSON(path.join(dir, SOURCE[0])) || {}, L = require('../evidence/lookup.js'), flow = readJSON(PATHS.internal(dir, 'flow.json')) || { steps: [] }, ch = (readJSON(path.join(dir, 'chapters.json')) || {}).chapters || [];
  const story = own.chapters ? own : { chapters: ch.map((c, i) => ({ id: c.id, title: c.title, steps: flow.steps.slice(c.from_step - 1, ch[i + 1] ? ch[i + 1].from_step - 1 : undefined).map(s => ({ id: s.id, type: s.appearance, title: s.title, narration: L.stepParas(s) })) })) }; let n = 0;
  const standard = s.mode === 'standard' ? ['', 'This is a **Standard** demo: it keeps every reference step. Words and highlights (`opening`, `closing`, `bridges`, `steps` by reference step id; a highlight with `because`) and the content map can change. Shortening it or leaving out clicks means another mode, which the user approves first.'] : [];
  fs.writeFileSync(path.join(R_(dir), 'request.md'), ['# Demo refinement: ' + s.path, '', '- Request: ' + request, '- For: ' + s.experience.type + ' ' + s.experience.name + ' · audience ' + s.audience + ' · base ' + (history(dir).pop() || {}).id, '- ' + require('../platform/knowledge.js').scope(dir, require('../library/products.js').of(dir)), '',
    'Edit only `work/' + SOURCE[0] + '` (title, chapters, steps, narration, targets, omitted or restored beats) and `work/' + SOURCE[1] + '` (personalized content), following factory/standards/demos/CUSTOMER-DEMO.md, NARRATION.md and PERSONALIZATION.md. Change what the request asks and what it makes inconsistent, nothing else; keep step and chapter ids. Reference steps, screens, targets and content are in `' + PATHS.relPath(path.join(dir, C_ + 'pack.md')) + '`.',
    ...standard, ...(s.edits_revision ? ['', '**Saved step edits (revision ' + s.edits_revision + ') are applied on top** of the story: wording they set wins. Change those steps with `factory.js refine ' + path.basename(dir) + ' --steps …` instead.'] : []),
    '', 'Iterate `factory.js demo output refine ' + PATHS.relPath(dir) + ' --apply --check`, then `--apply`.', '', '## Steps', '',
    ...(story.chapters || []).flatMap(c => ['### ' + c.title + (c.id ? ' (`' + c.id + '`)' : ''), ...(c.steps || []).map(x => '- ' + (++n) + ' `' + x.id + '` ' + (x.type || '') + ' "' + (x.title || '') + '" — ' + (x.narration || []).join(' '))]), ''].join('\n'));
  return R_(dir);
}
function refineApply(dir, check) {
  const base = readJSON(path.join(R_(dir), 'base.json'));
  if (!base) throw new Error('nothing pending: demo output refine ' + PATHS.store(dir) + ' --request "…"');
  if (base.artifacts !== REV.hash(dir, artifacts(dir))) throw new Error('the demo changed since the refinement was prepared: discard it and prepare again');
  const W = path.join(R_(dir), 'work'), changed = REV.walk(W).filter(f => SOURCE.includes(f) && fs.readFileSync(path.join(W, f), 'utf8') !== fs.readFileSync(path.join(dir, f), 'utf8'));
  if (!changed.length) throw new Error('the work files are unchanged: nothing to apply');
  REV.swapIn(dir, R_(dir), changed);
  let out;
  try { out = build(dir, check ? ['--check'] : ['--reason', 'refinement: ' + String(base.request).slice(0, 80)]); }
  catch (e) { REV.restoreSwap(dir, R_(dir)); throw new Error(messageOf(e) + '\nThe refined demo did not validate: the last demo.html and its files are unchanged. Correct the work files and apply again.'); }
  if (check) REV.restoreSwap(dir, R_(dir)); else fs.rmSync(R_(dir), { recursive: true, force: true });
  return { check, out, changed };
}
const refineDiscard = dir => { REV.restoreSwap(dir, R_(dir)); fs.rmSync(R_(dir), { recursive: true, force: true }); };
function archiveOutput(dir, day) {
  const k = PATHS.kindOf(dir);
  if (!(k && k.stage === 'outputs' && k.kind === 'demos' && k.owner && k.id)) throw new Error(PATHS.store(dir) + ' is not an experience demo');
  return REV.archiveItem(dir, { pending: R_(dir), discard: 'demo output refine ' + PATHS.store(dir) + ' --discard', day });
}
const restoreOutput = dir => REV.restoreItem(dir, { what: 'demo output' });

module.exports = { artifacts, history, record, baseline, status, outputs, find, rollback, refinePrepare, refineApply, refineDiscard, archiveOutput, restoreOutput };

if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0], val = k => { const i = a.indexOf('--' + k); return i < 0 ? undefined : a[i + 1]; }, dirArg = a[1] && !a[1].startsWith('--') ? path.resolve(a[1]) : null;
  const die = m => { console.error('ERROR: ' + m); process.exit(1); };
  const need = () => { if (!dirArg || !fs.existsSync(path.join(dirArg, C_ + 'request.json'))) die('give an experience demo folder (' + PATHS.outputHint('demos') + '): factory.js demo outputs'); REV.restoreSwap(dirArg, R_(dirArg)); return dirArg; };
  try {
    if (cmd === 'list') { const l = find(outputs(), a.slice(1).filter(x => !x.startsWith('--')).join(' ')); console.log(a.includes('--json') ? JSON.stringify(l, null, 1) : l.length ? l.map(line).join('\n') : 'No experience demo matches.'); }
    else if (cmd === 'show') { const d = need(), s = status(d); console.log(a.includes('--json') ? JSON.stringify({ ...s, history: history(d) }, null, 1) : show(s)); }
    else if (cmd === 'history') { const h = history(need()); console.log(h.length ? h.map(x => x.id + ' · ' + (x.at || '') + ' · artifacts ' + x.artifacts + (x.reason ? ' · ' + x.reason : '')).join('\n') : 'No revision recorded yet (the next build or change records one).'); }
    else if (cmd === 'rollback') {
      const d = need(), to = val('to');
      try { REV.transact(d, () => artifacts(d), () => { rollback(d, to); const out = build(d, ['--reason', 'rollback to ' + to]); console.log('Restored ' + to + ' and rebuilt. ' + (out.match(/^Revision .*$/m) || [''])[0]); }); }
      catch (e) { if (e.stdout === undefined) throw e; die(messageOf(e) + '\nThe rollback did not validate (the reference may have changed since ' + to + '): the demo and its files are unchanged.'); }
    }
    else if (cmd === 'review') { const d = need(); if (!fs.existsSync(path.join(d, 'demo.html'))) die('build the demo first (customer build ' + PATHS.store(d) + ')'); execFileSync(process.execPath, ['--max-old-space-size=12288', path.join(__dirname, 'review.js'), '--input', d], { stdio: 'inherit' }); }
    else if (cmd === 'archive') { const r = archiveOutput(need()); console.log('Archived ' + r.from + ' → ' + r.to + ' (the whole demo, nothing deleted).\nRestore: factory.js demo output restore ' + r.to); }
    else if (cmd === 'restore') { const r = restoreOutput(dirArg && fs.existsSync(dirArg) ? dirArg : die('give the archived demo folder (archive/<date>/…)')); console.log('Restored ' + r.from + ' → ' + r.to + '.'); }
    else if (cmd === 'refine') {
      const d = need();
      if (a.includes('--discard')) { refineDiscard(d); console.log('Discarded the pending refinement.'); }
      else if (a.includes('--apply')) { const r = refineApply(d, a.includes('--check')); console.log(r.out.split('\n').filter(l => /^(Warnings|  - |Check passed|Revision|Demo written|Context world)/.test(l)).join('\n') + '\n' + (r.check ? 'Refinement check passed; nothing changed yet.' : 'Refined: ' + r.changed.map(f => path.basename(f)).join(', ') + '.')); }
      else { const r = refinePrepare(d, val('request')); console.log('Prepared ' + PATHS.relPath(r) + '. Next (AI): read request.md, edit the files in work/, then --apply --check, then --apply.'); }
    }
    else die('usage: outputs.js list ["<words>"] [--json] | show <dir> | history <dir> | rollback <dir> --to rNNN | refine <dir> --request "…" | refine <dir> --apply [--check] | --discard | review <dir> | archive <dir> | restore <archived dir>');
  } catch (e) { die(e.message); }
}
