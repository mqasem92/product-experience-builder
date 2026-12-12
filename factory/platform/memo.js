'use strict';
/**
 * Product Experience Builder — content-addressed memo of derived results (W1 E3). Generic: no demo or guide logic.
 *
 * A result is stored under a key made of everything it depends on: its inputs (file contents, data) and the
 * engine fingerprint (the code its component can use: platform/layers.js). Any change to an input or to that code gives a new
 * key, so a stale result is never served; the cost of that safety is a recomputation after a code change.
 * Results live in .cache/memo/<kind>/ (derived data: tidy --clear-cache removes them; the next run recomputes).
 *
 *   engine()                 fingerprint of the running component's engine scope (see engine() below; once per process)
 *   fileHash(file)           sha256 of a file's bytes (memoized in-process by path, size and modification time)
 *   key(...parts)            sha256 of the parts (strings, objects, file hashes) + engine()
 *   get(kind, key) / put(kind, key, value)   JSON results; get() returns undefined when absent or unreadable
 *   sha(s)                   sha256 of a string or buffer
 *   has(kind, key)           whether a result is stored (without reading it)
 *   get/put with a raw id instead of key(): a pure result of that id alone (e.g. a file's bytes → the hash of its
 *                            decompressed screen), stored without the engine fingerprint (it cannot depend on the code)
 * Telemetry: memo.<kind>.hit / memo.<kind>.miss (factory/platform/metrics.js).
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const M = require('./metrics.js');
const PATHS = require('./paths.js'), FACTORY = PATHS.engine('factory');
const DIR = PATHS.cache('memo');
const raw = s => crypto.createHash('sha256').update(s).digest('hex');

const sha = raw;

// Per-component fingerprint (Phase 2A): the component is the top-level folder of the running script (factory.js and
// unknown scripts: the whole engine). It covers that folder, every lower layer and the schemas (platform/layers.js), so
// a change in another domain or a higher layer keeps its results valid. Code, schemas, templates and styles count
// (.js .json .css .html); standards (.md), tests do not.
const LAYERS = require('./layers.js');
const component = () => { const m = require.main && require.main.filename; if (!m) return 'cli'; const r = path.relative(FACTORY, m).split(path.sep).join('/'); return r.startsWith('..') ? 'cli' : LAYERS.folderOf(r); };
let ENGINE = null;
function engine() {
  if (ENGINE) return ENGINE;
  const comp = component(), sc = LAYERS.scope(comp), top = sc ? new Set([...sc, 'schema']) : null;
  const files = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (d === FACTORY && (['node_modules', 'test'].includes(e.name) || (top && !top.has(e.name)))) continue; walk(p); }
    else if (/\.(js|json|css|html)$/.test(e.name) && !(d === FACTORY && top)) files.push(p);
  } };
  walk(FACTORY);
  const h = crypto.createHash('sha256').update('component:' + (sc ? comp : 'engine') + '\0');
  for (const f of files) h.update(path.relative(FACTORY, f).split(path.sep).join('/') + '\0').update(fs.readFileSync(f)).update('\0');
  return (ENGINE = h.digest('hex'));
}

const fh = new Map();
function fileHash(file) {
  const st = fs.statSync(file), id = file + '|' + st.size + '|' + st.mtimeMs, c = fh.get(id);
  if (c) return c;
  const h = raw(fs.readFileSync(file)); fh.set(id, h); return h;
}

const key = (...parts) => raw(JSON.stringify(parts) + '|' + engine());
// an id with a character a file name cannot hold everywhere (a colon on Windows) is stored under its hash
const nameOf = k => (/^[\w-]+$/.test(k) ? k : raw(k));
const fileOf = (kind, id, k = nameOf(id)) => path.join(DIR, kind, k.slice(0, 2), k + '.json');
function get(kind, k) {
  try { const v = JSON.parse(fs.readFileSync(fileOf(kind, k), 'utf8')); M.count('memo.' + kind + '.hit'); return v; }
  catch { M.count('memo.' + kind + '.miss'); return undefined; }
}
const has = (kind, k) => fs.existsSync(fileOf(kind, k));   // without reading it
function put(kind, k, value) {
  try { const f = fileOf(kind, k); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(value)); fs.renameSync(f + '.tmp', f); } catch {}
}

module.exports = { engine, fileHash, key, get, put, has, sha, DIR };
