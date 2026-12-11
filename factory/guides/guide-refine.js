#!/usr/bin/env node
'use strict';
const PATHS = require('../platform/paths.js');
/**
 * Product Experience Builder — safe natural-language refinement of a Guide Reference (G3.1c)
 *
 *   node factory/guides/guide-refine.js prepare --guide references/guides/<id> --request "<the user's words>" [--steps a,b | a..b]
 *   node factory/guides/guide-refine.js apply   --guide references/guides/<id>
 *   node factory/guides/guide-refine.js discard --guide references/guides/<id>
 *
 * prepare  copies the guide's editable files (story.json, guide.json, knowledge.json, content-map.json) into
 *          _internal/refine/work/ and writes request.md. The AI edits ONLY the work copies (factory/standards/guides/GUIDING.md,
 *          "Refinement"); the validated guide is not touched. request.md is the targeted brief (W1 E4): a one-line index of
 *          every step (id, visit, chapter, title) and, for --steps (ids, or a range "first..last" in story order), each
 *          step's current story and guide entries, its current warnings and the evidence command for its visits, so the
 *          AI reads only what the request touches.
 * apply    (--check: validate only, warnings shown, nothing promoted) builds and validates a temporary copy of the guide with the work files (the normal `build-guide.js`).
 *          Only if that succeeds is the previous revision's files archived in _internal/history/<n>/ and the new
 *          files and guide.html promoted. On any failure nothing changes: the last validated guide stays in place and the
 *          work copies stay for correction. The Reference Library follows the validated revision (source.json "validated").
 */
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const LIB = require('../library/library.js');

const a = process.argv.slice(2), cmd = a[0], val = k => a[a.indexOf('--' + k) + 1];
const die = m => { console.error('ERROR: ' + m); process.exit(1); };
if (!['prepare', 'apply', 'discard'].includes(cmd) || !a.includes('--guide')) die('usage: guide-refine.js prepare|apply|discard --guide references/guides/<id> [--request "…"]');
const dir = path.resolve(val('guide')), I = PATHS.internal(dir), R = path.join(I, 'refine'), W = path.join(R, 'work');
const EDIT = ['story.json', 'guide.json', 'knowledge.json', 'content-map.json'];
const rel = p => path.relative(process.cwd(), p);
if (!fs.existsSync(path.join(I, 'source.json'))) die('not a Guide Reference: ' + rel(dir));

if (cmd === 'discard') { fs.rmSync(R, { recursive: true, force: true }); console.log('Discarded the pending refinement of ' + path.basename(dir) + '.'); process.exit(0); }

if (cmd === 'prepare') {
  const request = val('request');
  if (!request || request.startsWith('--')) die('--request "<what to change, in the user\'s words>" is required');
  if (fs.existsSync(R)) die('a refinement is already pending (' + rel(R) + '): apply it, or discard it with guide refine ' + path.basename(dir) + ' --discard');
  const base = LIB.guideRevision(dir), req = brief(path.basename(dir), base, request, a.includes('--steps') ? val('steps') : null);   // before anything is written: a wrong --steps changes nothing
  fs.mkdirSync(W, { recursive: true });
  for (const f of EDIT) if (fs.existsSync(path.join(I, f))) fs.copyFileSync(path.join(I, f), path.join(W, f));
  fs.writeFileSync(path.join(R, 'request.md'), req);
  fs.writeFileSync(path.join(R, 'base.json'), JSON.stringify({ revision: base, request, at: new Date().toISOString() }, null, 2) + '\n');
  console.log('Prepared ' + rel(R) + ' (base revision ' + base + '). Edit the files in ' + rel(W) + ', then apply.');
  process.exit(0);
}

// the targeted refinement brief (W1 E4)
function brief(id, base, request, scope) {
  const story = JSON.parse(fs.readFileSync(path.join(I, 'story.json'), 'utf8')), guide = JSON.parse(fs.readFileSync(path.join(I, 'guide.json'), 'utf8'));
  const all = story.chapters.flatMap(c => c.steps.map(s => ({ ...s, chapter: c.title })));
  let pick = [];
  if (scope && !scope.startsWith('--')) {
    const r = scope.split('..'), at = x => all.findIndex(s => s.id === x.trim());
    if (r.length === 2) { const a0 = at(r[0]), b0 = at(r[1]); if (a0 < 0 || b0 < a0) die('--steps ' + scope + ': unknown step or wrong order (ids from story.json)'); pick = all.slice(a0, b0 + 1); }
    else { pick = scope.split(',').map(x => all[at(x)]); if (pick.some(s => !s)) die('--steps ' + scope + ': unknown step id (ids from story.json)'); }
  }
  const report = fs.existsSync(path.join(I, 'report.md')) ? fs.readFileSync(path.join(I, 'report.md'), 'utf8').split('\n') : [];
  const o = ['# Refinement request: ' + id, '', '- Base revision: ' + base, '- Request: ' + request, '- ' + require('../platform/knowledge.js').scope(dir, require('../library/products.js').of(dir)), '',
    'Edit only the files in `work/` (story.json, guide.json, knowledge.json, content-map.json), with targeted edits of the steps concerned. Follow factory/standards/guides/GUIDING.md ("Refinement"), reading only the sections the change needs. Iterate with `factory.js guide refine ' + id + ' --apply --check` (validation is incremental: seconds when the screens are unchanged), then `--apply`.', ''];
  if (pick.length) {
    const v = pick.map(s => s.visit).filter(x => x != null);
    o.push('## Steps in scope (' + pick.length + ')', '', 'Evidence of their screens: `factory.js evidence ' + id + ' --visits ' + Math.min(...v) + '-' + Math.max(...v) + '` (add `--find "<words>"` to locate a control).', '');
    for (const s of pick) {
      const warn = report.filter(l => l.startsWith('- ') && l.includes(s.id + ':'));
      o.push('### ' + s.id + ' · visit ' + s.visit + ' · ' + s.chapter, '- story: ' + JSON.stringify({ type: s.type, title: s.title, narration: s.narration, explain: s.explain, navigate: s.navigate }),
        '- guide: ' + JSON.stringify((guide.steps || {})[s.id] || {}), ...(warn.length ? ['- current warnings:', ...warn.map(w => '  ' + w)] : []), '');
    }
  }
  o.push('## All steps (index)', '', ...all.map(s => '- ' + s.id + ' · visit ' + s.visit + ' · ' + s.type + ' · ' + s.chapter + ': ' + s.title), '');
  return o.join('\n');
}

// apply
const basef = path.join(R, 'base.json');
if (!fs.existsSync(basef)) die('nothing pending: guide refine ' + path.basename(dir) + ' --request "…"');
const base = JSON.parse(fs.readFileSync(basef, 'utf8')), cur = LIB.guideRevision(dir);
if (base.revision !== cur) die('the guide changed since the refinement was prepared (revision ' + cur + ', prepared for ' + base.revision + '): discard it and prepare again');
const changed = EDIT.filter(f => fs.existsSync(path.join(W, f)) && (!fs.existsSync(path.join(I, f)) || fs.readFileSync(path.join(W, f), 'utf8') !== fs.readFileSync(path.join(I, f), 'utf8')));
if (!changed.length) die('the work files are unchanged: nothing to apply');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-refine-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
const T = path.join(tmp, path.basename(dir));
fs.cpSync(dir, T, { recursive: true, filter: s => !['refine', 'history', 'authoring'].includes(path.basename(s)) || path.dirname(s) !== I });
for (const f of changed) fs.copyFileSync(path.join(W, f), PATHS.internal(T, f));
let out = '';
try { out = execFileSync(process.execPath, [path.join(__dirname, 'build-guide.js'), '--guide', T], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(); }
catch (e) { console.error(((e.stdout || '') + (e.stderr || '')).toString().trim().split('\n').slice(-25).join('\n')); die('the refined guide did not validate: the last validated guide is unchanged. Correct the files in ' + rel(W) + ' and apply again.'); }

// --check: validate the work files (warnings shown) without promoting anything; iterate, then apply
if (a.includes('--check')) { const w = out.split('\n').filter(l => /^(Warnings:|- )/.test(l));
  console.log((w.length ? w.join('\n') + '\n' : '') + 'Check passed (nothing promoted).'); process.exit(0); }

// validated: archive the previous revision, then promote
const hist = path.join(I, 'history'); fs.mkdirSync(hist, { recursive: true });
const n = fs.readdirSync(hist).length + 1, H = path.join(hist, 'r' + String(n).padStart(3, '0') + '-' + cur);
fs.mkdirSync(H);
for (const f of [...EDIT, 'source.json']) if (fs.existsSync(path.join(I, f))) fs.copyFileSync(path.join(I, f), path.join(H, f));
fs.copyFileSync(path.join(R, 'request.md'), path.join(H, 'request.md'));
const put = (from, to) => { fs.copyFileSync(from, to + '.new'); fs.renameSync(to + '.new', to); };
for (const f of changed) put(path.join(W, f), path.join(I, f));
for (const f of ['flow.json', 'chapters.json', 'report.md', 'source.json']) if (fs.existsSync(PATHS.internal(T, f))) put(PATHS.internal(T, f), path.join(I, f));
put(path.join(T, 'guide.html'), path.join(dir, 'guide.html'));
fs.rmSync(R, { recursive: true, force: true });
LIB.note(path.relative(require('../platform/paths.js').ROOT, dir).split(path.sep).join('/'));
console.log('Refined ' + path.basename(dir) + ': revision ' + cur + ' → ' + LIB.guideRevision(dir) + ' (' + changed.join(', ') + '). Previous revision kept in ' + rel(H) + '.');
