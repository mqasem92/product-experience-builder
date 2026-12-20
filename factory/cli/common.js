'use strict';
/**
 * Factory CLI: helpers shared by the command groups (factory/cli/*.js) and the parsed command line.
 * Child scripts are named relative to factory/ (node('guides/tasks.js', …)).
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PATHS = require('../platform/paths.js'), ROOT = PATHS.ROOT;
const OS = require('../platform/os.js');
const F = p => path.join(ROOT, p);            // a workspace path
const E = p => path.join(PATHS.ENGINE, p);    // an engine path (factory/…, knowledge/…, tools/…)
const rel = p => path.relative(ROOT, p) || '.';
const die = m => { console.error('ERROR: ' + m); process.exit(1); };
const [cmd, ...rest] = process.argv.slice(2);
const pos = [], opt = {};
// a folder may be named from the project or from the workspace: every command gets its full path
const whole = a => (/^(\.[\\/])?(workspace|library|experiences)[\\/]/.test(a) && [path.resolve(a), path.resolve(ROOT, a)].find(p => fs.existsSync(p))) || a;
rest.forEach((a, i) => { const p = whole(a); if (p !== a) rest[i] = process.argv[i + 3] = p; });
for (let i = 0; i < rest.length; i++) { const a = rest[i]; if (a.startsWith('--')) { const k = a.slice(2); if (['brief', 'demos', 'json', 'use', 'all', 'superseded', 'accept-dependents', 'skip', 'keep-both', 'discard', 'blind', 'generate', 'apply', 'force', 'missing', 'targets', 'focus', 'clear-cache', 'check', 'update-source', 'demo', 'guide', 'private-check', 'fix', 'confirm', 'compact', 'evict', 'clear', 'fast', 'with-source', 'review', 'undo', 'preview', 'keep', 'latest', 'pinned', 'shown', 'reviewed', 'delete', 'scenario', 'summary', 'offline', 'refresh', 'loaded'].includes(k)) opt[k] = true; else if (k === 'replace' && (i + 1 >= rest.length || rest[i + 1].startsWith('--'))) opt[k] = true; else opt[k] = rest[++i]; } else pos.push(a); }
// Screen evidence needs a local Chromium: use $CHROME, else the newest Playwright-installed one (macOS or Windows)
const chrome = OS.chrome;
const node = (script, args, quiet) => execFileSync(process.execPath, ['--max-old-space-size=12288', E('factory/' + script), ...args], { cwd: ROOT, env: { ...process.env, ...(chrome() ? { CHROME: chrome() } : {}) }, stdio: quiet ? ['ignore', 'pipe', 'inherit'] : 'inherit' });
const { readJSON } = require('../platform/util.js');
const today = () => new Date().toISOString().slice(0, 10);
const kebab = s => s.toLowerCase().replace(/\.pxcap$/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'recording';
const editsFileOf = dir => path.join(dir, 'edits', path.basename(dir) + '.edits.json');

// ---- every demo folder in the workspace ----
// (recordings of both kinds, Reference Demos, customer demos: everything with a demo.html; Guide References: guides())
const subdirs = d => fs.existsSync(d) ? fs.readdirSync(d).filter(x => !x.startsWith('.') && fs.statSync(path.join(d, x)).isDirectory()).sort() : [];
function demos() {
  const out = [];
  const add = (dir, kind) => { if (fs.existsSync(PATHS.internal(dir, 'flow.json'))) out.push({ dir, kind, name: rel(dir) }); };
  for (const [stage, kind] of [['recordings', 'demos'], ['recordings', 'guides'], ['references', 'demos']]) for (const d of PATHS.ids(stage, kind)) add(PATHS[stage](kind, d), PATHS.LABELS[stage + '/' + kind]);
  for (const { dir } of PATHS.owners('demos')) for (const d of subdirs(dir)) if (!d.startsWith('_')) add(path.join(dir, d), 'Experience demo');
  return out;
}
const guides = () => PATHS.ids('references', 'guides').filter(d => fs.existsSync(PATHS.internal(PATHS.references('guides', d), 'source.json')));
// a recording by id, of either kind (ids are unique across demos and guides)
function findRecording(id) {
  const k = PATHS.KINDS.find(k => fs.existsSync(PATHS.internal(PATHS.recordings(k, id), 'flow.json')));
  return k ? { kind: k, dir: PATHS.recordings(k, id) } : null;
}
const recordingIds = k => PATHS.ids('recordings', k).join(', ') || 'none';
// an id is taken when any recording, reference or waiting inbox item of either kind uses it
const taken = (id, except) => PATHS.KINDS.flatMap(k => [PATHS.recordings(k, id), PATHS.references(k, id), PATHS.inbox(k, id), PATHS.inbox(k, id + '.pxcap')]).find(p => p !== except && fs.existsSync(p));
function resolve(name) {
  const n = String(name || ''), all = demos(), q = (PATHS.isId(n) ? rel(PATHS.resolveStored(n)) : path.isAbsolute(n) ? rel(n) : n).toLowerCase().replace(/[\\/]+/g, path.sep).replace(/[\\/]$/, '');
  if (!q) die('which demo? e.g. ' + all.slice(0, 3).map(d => d.name).join(', '));
  const isRec = d => /recording/i.test(d.kind), pick = l => l.length > 1 && l.some(d => !isRec(d)) ? l.filter(d => !isRec(d)) : l;   // a bare name means the demo, not its recording
  const full = all.filter(d => d.name.toLowerCase() === q);
  const exact = full.length ? full : pick(all.filter(d => path.basename(d.dir).toLowerCase() === q));
  const hits = exact.length ? exact : pick(all.filter(d => d.name.toLowerCase().includes(q)));
  if (hits.length === 1) return hits[0];
  die((hits.length ? '"' + name + '" matches several demos: ' : 'no demo matches "' + name + '". Demos: ') + (hits.length ? hits : all).map(d => d.name).join(', '));
}
const guideRecording = dir => { const k = PATHS.kindOf(dir); return !!k && k.stage === 'recordings' && k.kind === 'guides'; };
function state(d) {
  const flow = readJSON(PATHS.internal(d.dir, 'flow.json')) || {};
  const ef = editsFileOf(d.dir), edits = fs.existsSync(ef) ? readJSON(ef) : null;
  const html = path.join(d.dir, 'demo.html');
  let built = null;
  if (fs.existsSync(html)) { const fd = fs.openSync(html, 'r'), b = Buffer.alloc(4096); fs.readSync(fd, b, 0, 4096, 0); fs.closeSync(fd); const m = b.toString().match(/name="demo-source" content="[^;"]*; ([^"]*)"/); built = m ? m[1] : 'unknown'; }
  const rev = edits?.revision || 0;
  const builtRev = built && /edits revision (\d+)/.test(built) ? +built.match(/edits revision (\d+)/)[1] : built === 'original' ? 0 : null;
  const isRec = PATHS.kindOf(d.dir)?.stage === 'recordings';
  const st = !fs.existsSync(html) ? (isRec ? 'playback not built' : 'not built') : builtRev === null ? 'built' : builtRev !== rev ? 'needs rebuild (saved revision ' + rev + ', demo.html has ' + builtRev + ')' : 'up to date';
  return { title: flow.title || '', steps: (flow.steps || []).length, id: flow.id, fingerprint: flow.source_fingerprint, edits, rev, st, html };
}

// ---- inbox items: what a file is, where it is found, and set-aside to archive/<date>/ (never deleted) ----
function classify(file) {
  if (/\.pxcap$/i.test(file)) return { type: 'recording' };
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) return fs.readdirSync(file).some(f => /\.pxcap$/i.test(f)) ? { type: 'recording', docs: docsIn(path.join(file, 'context')).length } : docsIn(file).length || docsIn(path.join(file, 'context')).length ? { type: 'context' } : { type: 'unknown' };
  if (/\.json$/i.test(file)) {
    const j = readJSON(file);
    if (j?.schema_name === 'demo-edits') return { type: 'edits', json: j };
    if (j?.schema_name === 'demo-appearance') return { type: 'look', json: j };
  }
  return { type: 'unknown' };
}
// supporting documents in a folder (optional context, see factory/evidence/docs.js)
const docsIn = d => fs.existsSync(d) && fs.statSync(d).isDirectory() ? fs.readdirSync(d).filter(f => !f.startsWith('.') && !/\.pxcap$/i.test(f) && fs.statSync(path.join(d, f)).isFile()) : [];
function archive(file, sub) {
  const dest = F('archive/' + today() + '/' + sub);
  fs.mkdirSync(dest, { recursive: true });
  let t = path.join(dest, path.basename(file)), n = 1;
  while (fs.existsSync(t)) t = path.join(dest, path.basename(file).replace(/(\.[^.]+)?$/, '-' + ++n + '$1'));
  fs.renameSync(file, t);
  return rel(t);
}
// an inbox name (inbox/demos/<f>, inbox/guides/<f>) or a path
function inboxFile(f) {
  if (fs.existsSync(f)) return path.resolve(f);
  const hits = PATHS.KINDS.map(k => PATHS.inbox(k, f)).filter(p => fs.existsSync(p));
  if (hits.length > 1) die(f + ' is in both inbox/demos/ and inbox/guides/: give the path');
  return hits[0] || die('not found: ' + f + ' (looked in inbox/demos/ and inbox/guides/)');
}

module.exports = { fs, path, execFileSync, PATHS, ROOT, OS, F, E, rel, die, cmd, rest, pos, opt, chrome, node, readJSON, today, kebab, editsFileOf, subdirs, demos, guides, findRecording, guideRecording, recordingIds, taken, resolve, state, classify, docsIn, archive, inboxFile };
