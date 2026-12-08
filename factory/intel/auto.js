#!/usr/bin/env node
'use strict';
/**
 * INFA Demo Factory — automatic Guide Reference planning (G3.1c, deterministic part)
 *
 * After a guide recording is imported and its Task Catalog is written, every meaningful task becomes a Guide Reference
 * without asking. This module decides, per task, what is safe to do automatically and what needs a decision:
 *   covered   a Guide Reference already pins the task (or has exactly its steps)
 *   decided   a durable decision exists (catalog/decisions.json): skip, keep-both or replace
 *   candidate possible duplicate: a Guide Reference with overlapping steps in this recording, or similar title/capabilities
 *   ready     nothing in the way: generate it
 * Candidates are only candidates. The AI judges them (distinct task or real duplicate); only a real, uncertain conflict goes
 * to the user. Whatever is decided is recorded in decisions.json next to the Task Catalog, including "no reference created".
 *
 *   node factory/intel/auto.js plan <recording> [--json]
 *   node factory/intel/auto.js decide <recording> <task> --skip|--keep-both|--replace <guide-id> [--note "…"] [--by user|ai]
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../paths.js'), TK = require('./tasks.js');

const readJSON = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const decFile = rec => path.join(TK.catDirOf(rec), 'decisions.json');
const STOP = new Set(['a', 'an', 'the', 'in', 'on', 'of', 'to', 'for', 'and', 'by', 'with', 'under', 'from', 'how', 'create', 'new', 'guide']);
const stem = w => w.replace(/(ing|ed|es|s)$/, '');
const toks = s => new Set((String(s).toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w)).map(stem));
const overlap = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) >= 1;   // more than the one boundary screen two tasks may share

function decisions(rec) { return (readJSON(decFile(rec))?.decisions) || []; }
const confirmation = rec => readJSON(decFile(rec))?.confirmed || null;
// the Task Discovery Review is confirmed only for the catalog revision the user saw
const isConfirmed = (rec, c = TK.loadCatalog(rec)) => !!(c && confirmation(rec)?.revision === c.catalog.revision);
function confirm(rec, by) {
  const c = TK.loadCatalog(rec);
  if (!c) throw new Error('no Task Catalog for ' + rec + ' (factory.js guide discover ' + rec + ')');
  if (c.stale) throw new Error('the Task Catalog of ' + rec + ' is stale: ' + c.why);
  const file = decFile(rec), cur = readJSON(file) || { schema_name: 'task-decisions', schema_version: '1', recording: rec, decisions: [] };
  cur.confirmed = { revision: c.catalog.revision, by: by === 'user' || !by ? 'user' : by, on: new Date().toISOString().slice(0, 10) };
  fs.writeFileSync(file, JSON.stringify(cur, null, 2) + '\n');
  return cur.confirmed;
}

function guides() {
  const base = PATHS.references('guides');
  return (fs.existsSync(base) ? fs.readdirSync(base) : []).map(id => {
    const I = path.join(base, id, '_internal'), src = readJSON(path.join(I, 'source.json'));
    if (!src) return null;
    const k = readJSON(path.join(I, 'knowledge.json')), flow = readJSON(path.join(I, 'flow.json'));
    return { id, recording: src.recording, steps: src.steps, task: src.catalog?.task || null, title: flow?.title || id, caps: (k?.capabilities || []).map(c => c.name), supersedes: src.supersedes || null };
  }).filter(Boolean);
}

// state of one catalog task against the library and the recorded decisions
function assess(rec, t, G = guides(), D = decisions(rec)) {
  const own = G.filter(g => g.recording === rec);
  const covered = own.find(g => g.task === t.id || (g.steps[0] === t.steps[0] && g.steps[1] === t.steps[1]));
  if (covered) return { task: t.id, status: 'covered', by: covered.id };
  const d = D.find(x => x.task === t.id && x.steps[0] === t.steps[0] && x.steps[1] === t.steps[1]);
  const candidates = [];
  for (const g of G) {
    if (g.recording === rec && overlap(g.steps, t.steps)) candidates.push({ guide: g.id, why: 'earlier version from this recording (steps ' + g.steps.join('–') + ' overlap)', recommend: 'replace' });
    else {
      const a = toks(t.title), b = toks(g.title + ' ' + g.caps.join(' '));
      const hit = [...a].filter(w => b.has(w)).length;
      if (a.size && hit / a.size >= 0.6) candidates.push({ guide: g.id, why: 'similar title or capabilities (' + [...a].filter(w => b.has(w)).join(', ') + ')', recommend: 'judge: generate / skip / keep both / replace' });
    }
  }
  if (d) return { task: t.id, status: 'decided', decision: d.decision, note: d.note, by: d.decided_by, replaces: d.replaces || null, candidates };
  return candidates.length ? { task: t.id, status: 'candidate', candidates } : { task: t.id, status: 'ready' };
}

function plan(rec) {
  const c = TK.loadCatalog(rec);
  if (!c) throw new Error('no Task Catalog for ' + rec + ' (factory.js guide discover ' + rec + ')');
  if (c.stale) throw new Error('the Task Catalog of ' + rec + ' is stale: ' + c.why);
  const G = guides(), D = decisions(rec);
  return { recording: rec, revision: c.catalog.revision, tasks: c.catalog.tasks.map(t => ({ ...assess(rec, t, G, D), title: t.title, goal: t.goal, steps: t.steps })) };
}

function decide(rec, taskId, kind, opts) {
  const c = TK.loadCatalog(rec), t = c?.catalog.tasks.find(x => x.id === taskId);
  if (!t) throw new Error('no task ' + taskId + ' in the Task Catalog of ' + rec);
  if (kind === 'replace' && !guides().some(g => g.id === opts.replaces)) throw new Error('--replace needs the id of an existing Guide Reference');
  // skipping or replacing something that may duplicate an existing reference is the user's decision, never the AI's
  const cand = assess(rec, t).candidates || [];
  if (cand.length && kind !== 'keep-both' && opts.by !== 'user') throw new Error('task ' + taskId + ' may duplicate ' + cand.map(x => x.guide).join(', ') + ': ask the user, then record their answer with --by user (the AI may record --keep-both when the goals are clearly distinct)');
  const file = decFile(rec), keep = readJSON(file)?.confirmed, all = decisions(rec).filter(x => x.task !== taskId);
  all.push({ task: taskId, steps: t.steps, title: t.title, decision: kind, ...(kind === 'replace' ? { replaces: opts.replaces } : {}), note: opts.note || '', candidates: assess(rec, t).candidates || [], decided_by: opts.by === 'user' ? 'user' : 'ai', on: new Date().toISOString().slice(0, 10) });
  fs.writeFileSync(file, JSON.stringify({ schema_name: 'task-decisions', schema_version: '1', recording: rec, ...(keep ? { confirmed: keep } : {}), decisions: all }, null, 2) + '\n');
}

// guide new asks this before creating anything: refuses a covered task and a task whose duplicates are not decided yet
function gate(rec, task) {
  if (!isConfirmed(rec)) return 'the Task Discovery Review of ' + rec + ' is not confirmed for the current Task Catalog revision (' + (TK.loadCatalog(rec)?.catalog.revision || 'none') + (confirmation(rec) ? '; it was confirmed for ' + confirmation(rec).revision : '') + '). Show the user the consolidated plan (' + path.relative(PATHS.ROOT, planFile(rec)) + ': factory.js guide plan ' + rec + '), apply their feedback, then confirm: factory.js guide plan ' + rec + ' --confirm';
  const a = assess(rec, task);
  if (a.status === 'covered') return 'task ' + task.id + ' is already covered by the Guide Reference ' + a.by + ' (nothing is overwritten; refine it with guide refine, or give a different task)';
  if (a.status === 'candidate') return 'task ' + task.id + ' may duplicate: ' + a.candidates.map(x => x.guide + ' (' + x.why + ')').join('; ') + '. Judge it, then record the decision: factory.js guide decide ' + rec + ' ' + task.id + ' --keep-both | --skip | --replace <guide-id> (ask the user only when the AI cannot tell)';
  if (a.status === 'decided' && a.decision === 'skip') return 'task ' + task.id + ' was decided as "skip" (' + (a.note || 'no note') + '); to create it anyway: factory.js guide decide ' + rec + ' ' + task.id + ' --keep-both --by user';
  return null;
}

const planFile = rec => path.join(TK.catDirOf(rec), 'plan.md');
// catalog/plan.md (derived, internal): the one consolidated plan the user reviews before any guide is generated
function planMarkdown(rec) {
  const p = plan(rec), c = TK.loadCatalog(rec).catalog, conf = confirmation(rec), sub = new Map((c.subtasks || []).map(x => [x.id, x]));
  const L = ['# Task Discovery Review: ' + rec, '', 'Task Catalog revision `' + p.revision + '` · ' + (isConfirmed(rec) ? 'CONFIRMED by ' + conf.by + ' on ' + conf.on : 'not confirmed yet (factory.js guide plan ' + rec + ' --confirm)') + ' · derived file, regenerated by `guide plan`.', ''];
  const act = { covered: 'covered (nothing to generate)', ready: 'generate', candidate: 'judge before generating', decided: null };
  for (const t of p.tasks) {
    const ct = c.tasks.find(x => x.id === t.task), ids = [...(ct.requires || []), ...[...sub.values()].filter(x => (x.occurrences || []).some(o => o.task === t.task)).map(x => x.id)];
    const reused = [...new Set(ids)].map(i => sub.get(i) ? i + ' ' + sub.get(i).title : i + ' ' + (c.tasks.find(x => x.id === i)?.title || ''));
    L.push('## ' + t.task + ' ' + t.title, '', '- Learning objective: ' + (t.goal || ''), '- Steps: ' + t.steps.join('–'), '- Prerequisites: ' + ((ct.prerequisites || []).join('; ') || 'none'),
      '- Proposed chapters: ' + (ct.chapters ? ct.chapters.map(x => x.title || x).join(' / ') : reused.length ? 'not in the catalog; proposed by authoring. Reuses: ' + reused.join('; ') : 'not in the catalog; proposed by authoring'),
      '- Status: ' + t.status + (t.status === 'covered' ? ' by ' + t.by : t.status === 'decided' ? ' ' + t.decision + (t.replaces ? ' ' + t.replaces : '') + ' (' + t.by + ')' + (t.note ? ': ' + t.note : '') : ''));
    if (t.candidates?.length) { L.push('- Duplicate or earlier-version candidates:'); t.candidates.forEach(x => L.push('  - ' + x.guide + ': ' + x.why + ' → recommended: ' + (x.recommend || 'judge'))); }
    L.push('- Proposed action: ' + (t.status === 'decided' ? t.decision : t.candidates?.some(x => x.recommend === 'replace') ? 'replace (earlier version)' : act[t.status]), '');
  }
  L.push('## Unassigned steps', '', ...((c.unassigned || []).length ? c.unassigned.map(u => '- ' + u.steps.join('–') + ': ' + u.reason) : ['- none']), '');
  fs.writeFileSync(planFile(rec), L.join('\n'));
  return planFile(rec);
}

module.exports = { confirm, isConfirmed, planMarkdown, plan, assess, decide, gate, decisions, guides };

if (require.main === module) {
  const a = process.argv.slice(2), val = k => a.includes('--' + k) ? a[a.indexOf('--' + k) + 1] : null, has = k => a.includes('--' + k);
  const die = m => { console.error('ERROR: ' + m); process.exit(1); };
  try {
    if (a[0] === 'plan' && a[1]) {
      if (has('confirm')) { const k = confirm(a[1], val('by')); planMarkdown(a[1]); return console.log('Confirmed: ' + a[1] + ' catalog revision ' + k.revision + ' by ' + k.by + ' on ' + k.on + '. Guides can now be created (factory.js guide new --task …).'); }
      const p = plan(a[1]), pf = planMarkdown(a[1]);
      if (has('json')) return console.log(JSON.stringify(p, null, 2));
      const by = s => p.tasks.filter(t => t.status === s);
      console.log('# Plan for ' + p.recording + ' (Task Catalog revision ' + p.revision + ')');
      for (const t of p.tasks) console.log('- ' + t.task + ' ' + t.title + ' (steps ' + t.steps.join('–') + '): ' + t.status +
        (t.status === 'covered' ? ' by ' + t.by : t.status === 'decided' ? ' ' + t.decision + (t.replaces ? ' ' + t.replaces : '') + ' (' + t.by + ')' + (t.note ? ': ' + t.note : '') : t.status === 'candidate' ? ': ' + t.candidates.map(c => c.guide + ' – ' + c.why).join('; ') : ''));
      console.log('\nConsolidated plan written: ' + path.relative(PATHS.ROOT, pf) + (isConfirmed(a[1]) ? ' (confirmed)' : ' (NOT confirmed: factory.js guide plan ' + a[1] + ' --confirm)'));
      console.log('\nGenerate now: ' + (p.tasks.filter(t => t.status === 'ready' || (t.status === 'decided' && t.decision !== 'skip')).map(t => t.task).join(', ') || 'nothing') + '. To judge (duplicate candidates): ' + (by('candidate').map(t => t.task).join(', ') || 'none') + '.');
    } else if (a[0] === 'decide' && a[1] && a[2]) {
      const kind = has('skip') ? 'skip' : has('keep-both') ? 'keep-both' : has('replace') ? 'replace' : die('decide <recording> <task> --skip | --keep-both | --replace <guide-id> [--note "…"] [--by user]');
      decide(a[1], a[2], kind, { replaces: val('replace'), note: val('note'), by: val('by') });
      console.log('Recorded: ' + a[2] + ' → ' + kind + (kind === 'replace' ? ' ' + val('replace') : '') + ' (' + path.relative(PATHS.ROOT, decFile(a[1])) + ')');
    } else die('usage: auto.js plan <recording> [--json] | decide <recording> <task> --skip|--keep-both|--replace <guide-id> [--note "…"] [--by user]');
  } catch (e) { die(e.message); }
}
