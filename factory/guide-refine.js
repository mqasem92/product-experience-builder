#!/usr/bin/env node
'use strict';
/**
 * INFA Demo Factory — safe natural-language refinement of a Guide Reference (G3.1c)
 *
 *   node factory/guide-refine.js prepare --guide references/guides/<id> --request "<the user's words>"
 *   node factory/guide-refine.js apply   --guide references/guides/<id>
 *   node factory/guide-refine.js discard --guide references/guides/<id>
 *
 * prepare  copies the guide's editable files (story.json, guide.json, knowledge.json, content-map.json) into
 *          _internal/refine/work/ and writes request.md. The AI edits ONLY the work copies (factory/intel/GUIDING.md,
 *          "Refinement"); the validated guide is not touched.
 * apply    (--check: validate only, warnings shown, nothing promoted) builds and validates a temporary copy of the guide with the work files (the normal `build-guide.js`).
 *          Only if that succeeds is the previous revision's files archived in _internal/history/<n>/ and the new
 *          files and guide.html promoted. On any failure nothing changes: the last validated guide stays in place and the
 *          work copies stay for correction. The Reference Library follows the validated revision (source.json "validated").
 */
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const LIB = require('./library.js');

const a = process.argv.slice(2), cmd = a[0], val = k => a[a.indexOf('--' + k) + 1];
const die = m => { console.error('ERROR: ' + m); process.exit(1); };
if (!['prepare', 'apply', 'discard'].includes(cmd) || !a.includes('--guide')) die('usage: guide-refine.js prepare|apply|discard --guide references/guides/<id> [--request "…"]');
const dir = path.resolve(val('guide')), I = path.join(dir, '_internal'), R = path.join(I, 'refine'), W = path.join(R, 'work');
const EDIT = ['story.json', 'guide.json', 'knowledge.json', 'content-map.json'];
const rel = p => path.relative(process.cwd(), p);
if (!fs.existsSync(path.join(I, 'source.json'))) die('not a Guide Reference: ' + rel(dir));

if (cmd === 'discard') { fs.rmSync(R, { recursive: true, force: true }); console.log('Discarded the pending refinement of ' + path.basename(dir) + '.'); process.exit(0); }

if (cmd === 'prepare') {
  const request = val('request');
  if (!request || request.startsWith('--')) die('--request "<what to change, in the user\'s words>" is required');
  if (fs.existsSync(R)) die('a refinement is already pending (' + rel(R) + '): apply it, or discard it with guide refine ' + path.basename(dir) + ' --discard');
  const base = LIB.guideRevision(dir);
  fs.mkdirSync(W, { recursive: true });
  for (const f of EDIT) if (fs.existsSync(path.join(I, f))) fs.copyFileSync(path.join(I, f), path.join(W, f));
  fs.writeFileSync(path.join(R, 'request.md'), '# Refinement request: ' + path.basename(dir) + '\n\n- Base revision: ' + base + '\n- Request: ' + request + '\n\nEdit only the files in `work/`. Follow factory/intel/GUIDING.md ("Refinement"). Then: `factory.js guide refine ' + path.basename(dir) + ' --apply`.\n');
  fs.writeFileSync(path.join(R, 'base.json'), JSON.stringify({ revision: base, request, at: new Date().toISOString() }, null, 2) + '\n');
  console.log('Prepared ' + rel(R) + ' (base revision ' + base + '). Edit the files in ' + rel(W) + ', then apply.');
  process.exit(0);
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
for (const f of changed) fs.copyFileSync(path.join(W, f), path.join(T, '_internal', f));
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
for (const f of ['flow.json', 'chapters.json', 'report.md', 'source.json']) if (fs.existsSync(path.join(T, '_internal', f))) put(path.join(T, '_internal', f), path.join(I, f));
put(path.join(T, 'guide.html'), path.join(dir, 'guide.html'));
fs.rmSync(R, { recursive: true, force: true });
LIB.note(path.relative(path.resolve(__dirname, '..'), dir).split(path.sep).join('/'));
console.log('Refined ' + path.basename(dir) + ': revision ' + cur + ' → ' + LIB.guideRevision(dir) + ' (' + changed.join(', ') + '). Previous revision kept in ' + rel(H) + '.');
