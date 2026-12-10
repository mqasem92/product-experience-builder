#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder — migration data bundle manifest (docs/MIGRATION.md). Plain Node.js, macOS and Windows.
 * It is not part of the Factory and has no effect on it.
 *
 *   node tools/migration/manifest.js create --out <manifest> [--memory <Claude project memory dir>] [--list <tar list>]
 *       Hashes every bundled file (SHA-256) and writes <manifest> in the standard sha256sum format
 *       ("<hash>  <path>", paths relative to the project root, "/" separators). With --memory, the memory files are
 *       listed as claude-memory/<file>. With --list, it also writes the tar input list (directories and files, for
 *       tar -n -T), so the archive holds exactly the manifest's files and the complete directory structure.
 *   node tools/migration/manifest.js verify --manifest <manifest> [--root <dir>]
 *       Checks every listed file under <root> (default: the project root): present, same size and same SHA-256.
 *       Exit code 1 if anything is missing or different. Files the manifest doesn't list are reported, not judged.
 *
 * Bundled: the workspace data below. Not bundled: .DS_Store, derived caches (.cache/guide-screens, .cache/render),
 * environments (.venv, node_modules), credentials, the Navattic profile and Claude session transcripts.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const INCLUDE = ['recordings', 'references', 'outputs', 'customers', 'archive', 'review', '.cache/pack',
  'tools/informatica-kb/index', 'tools/informatica-kb/models'];
const SKIP = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);
const MEMORY = 'claude-memory';

const args = {}; const [cmd] = process.argv.slice(2);
for (let i = 3; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) args[process.argv[i].slice(2)] = process.argv[++i];
const die = m => { console.error('ERROR: ' + m); process.exit(1); };
const posix = p => p.split(path.sep).join('/');

// all directories and files below dir (sorted, .DS_Store skipped); paths relative to base, "/" separators
function walk(base, rel, dirs, files) {
  const abs = path.join(base, rel);
  if (!fs.existsSync(abs)) die('missing: ' + abs);
  dirs.push(posix(rel));
  for (const e of fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    if (SKIP.has(e.name)) continue;
    const r = path.join(rel, e.name);
    if (e.isSymbolicLink()) die('symbolic link not supported: ' + r);
    if (e.isDirectory()) walk(base, r, dirs, files); else if (e.isFile()) files.push(posix(r));
  }
}
const hash = f => new Promise((res, rej) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('error', rej).on('data', d => h.update(d)).on('end', () => res(h.digest('hex'))); });
async function pool(items, n, fn) { let i = 0; const out = new Array(items.length); await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }
const mb = b => (b / 1048576).toFixed(1) + ' MB';

async function create() {
  if (!args.out) die('--out <manifest> is required');
  const dirs = [], files = [];
  for (const d of INCLUDE) walk(ROOT, d, dirs, files);
  const entries = files.map(f => ({ rel: f, abs: path.join(ROOT, f) }));
  const memDirs = [], memFiles = [];
  if (args.memory) { walk(path.resolve(args.memory), '', memDirs, memFiles); for (const f of memFiles) entries.push({ rel: MEMORY + '/' + f, abs: path.join(path.resolve(args.memory), f) }); }
  let bytes = 0, done = 0;
  const lines = await pool(entries, 8, async e => { const h = await hash(e.abs); bytes += fs.statSync(e.abs).size; if (++done % 1000 === 0) process.stdout.write('.'); return h + '  ' + e.rel; });
  fs.writeFileSync(args.out, lines.join('\n') + '\n');
  if (args.list) fs.writeFileSync(args.list, [...dirs, ...files].join('\n') + '\n');
  console.log('\nManifest: ' + entries.length + ' files (' + memFiles.length + ' memory), ' + dirs.length + ' folders, ' + mb(bytes) + ' → ' + args.out);
}

async function verify() {
  if (!args.manifest) die('--manifest <manifest> is required');
  const root = path.resolve(args.root || ROOT);
  const list = fs.readFileSync(args.manifest, 'utf8').split('\n').filter(Boolean).map(l => ({ h: l.slice(0, 64), rel: l.slice(66) }));
  const missing = [], changed = []; let bytes = 0, done = 0;
  await pool(list, 8, async e => {
    const abs = path.join(root, ...e.rel.split('/'));
    if (!fs.existsSync(abs)) missing.push(e.rel);
    else { bytes += fs.statSync(abs).size; if (await hash(abs) !== e.h) changed.push(e.rel); }
    if (++done % 1000 === 0) process.stdout.write('.');
  });
  const listed = new Set(list.map(e => e.rel)), extra = [];
  for (const d of [...INCLUDE, MEMORY]) if (fs.existsSync(path.join(root, d))) { const ds = [], fs_ = []; walk(root, d, ds, fs_); extra.push(...fs_.filter(f => !listed.has(f))); }
  console.log('\nVerified ' + list.length + ' files, ' + mb(bytes) + ' under ' + root + ': ' + (list.length - missing.length - changed.length) + ' identical, ' + missing.length + ' missing, ' + changed.length + ' different' + (extra.length ? ' · ' + extra.length + ' not in the manifest (e.g. ' + extra.slice(0, 3).join(', ') + ')' : ''));
  for (const f of missing.slice(0, 20)) console.log('  missing:   ' + f);
  for (const f of changed.slice(0, 20)) console.log('  different: ' + f);
  if (missing.length || changed.length) process.exit(1);
  console.log('OK: every file is present and byte-identical.');
}

if (cmd === 'create') create().catch(e => die(e.message));
else if (cmd === 'verify') verify().catch(e => die(e.message));
else die('usage: manifest.js create --out <manifest> [--memory <dir>] [--list <file>] | verify --manifest <manifest> [--root <dir>]');
