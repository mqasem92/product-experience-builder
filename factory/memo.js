'use strict';
/**
 * INFA Demo Factory — content-addressed memo of derived results (W1 E3). Generic: no demo or guide logic.
 *
 * A result is stored under a key made of everything it depends on: its inputs (file contents, data) and the
 * engine fingerprint (every Factory code and schema file). Any change to an input or to any Factory code gives a new
 * key, so a stale result is never served; the cost of that safety is a recomputation after a code change.
 * Results live in .cache/memo/<kind>/ (derived data: tidy --clear-cache removes them; the next run recomputes).
 *
 *   engine()                 fingerprint of factory/**\/*.js and *.json (computed once per process)
 *   fileHash(file)           sha256 of a file's bytes (memoized in-process by path, size and modification time)
 *   key(...parts)            sha256 of the parts (strings, objects, file hashes) + engine()
 *   get(kind, key) / put(kind, key, value)   JSON results; get() returns undefined when absent or unreadable
 *   sha(s)                   sha256 of a string or buffer
 *   get/put with a raw id instead of key(): a pure result of that id alone (e.g. a file's bytes → the hash of its
 *                            decompressed screen), stored without the engine fingerprint (it cannot depend on the code)
 * Telemetry: memo.<kind>.hit / memo.<kind>.miss (factory/metrics.js).
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const M = require('./metrics.js');
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, '.cache', 'memo');
const raw = s => crypto.createHash('sha256').update(s).digest('hex');

const sha = raw;

let ENGINE = null;
function engine() {
  if (ENGINE) return ENGINE;
  const files = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'asset-library', 'test'].includes(e.name) || d !== __dirname) walk(p); }   // GLC: tests and fixtures are not runtime
    else if (/\.(js|json)$/.test(e.name)) files.push(p);
  } };
  walk(__dirname);
  const h = crypto.createHash('sha256');
  for (const f of files) h.update(path.relative(__dirname, f).split(path.sep).join('/') + '\0').update(fs.readFileSync(f)).update('\0');
  return (ENGINE = h.digest('hex'));
}

const fh = new Map();
function fileHash(file) {
  const st = fs.statSync(file), id = file + '|' + st.size + '|' + st.mtimeMs, c = fh.get(id);
  if (c) return c;
  const h = raw(fs.readFileSync(file)); fh.set(id, h); return h;
}

const key = (...parts) => raw(JSON.stringify(parts) + '|' + engine());
const fileOf = (kind, k) => path.join(DIR, kind, k.slice(0, 2), k + '.json');
function get(kind, k) {
  try { const v = JSON.parse(fs.readFileSync(fileOf(kind, k), 'utf8')); M.count('memo.' + kind + '.hit'); return v; }
  catch { M.count('memo.' + kind + '.miss'); return undefined; }
}
function put(kind, k, value) {
  try { const f = fileOf(kind, k); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(value)); fs.renameSync(f + '.tmp', f); } catch {}
}

module.exports = { engine, fileHash, key, get, put, sha, DIR };
