'use strict';
/**
 * Product Experience Builder — shared cache manager (F1; solution-wide, no demo or guide logic).
 *
 * Everything under .cache/ is derived, rebuildable data: deleting any file or the whole folder is always safe (the next
 * run recomputes it). Authoritative data never lives here: recordings, references and their screen stores, business
 * worlds, product concepts, customer profiles and worlds, evidence and outputs are elsewhere.
 *
 * Cache types (each consumer tolerates a missing entry):
 *   guide-screens  personalized guide screens (packed skeletons) and their occurrence memos   guides/guide.js screens()
 *   pack           packed deliverable entries and content-addressed parts                     platform/pack.js, platform/store.js
 *   render         per-screen scan results of one page load (evidence inventory, discovery)   capture/render.js
 *   memo           memoized validation stamps, evidence and signals, display strings          memo.js
 *
 * Budgets: per type, in MB; defaults below, overridden in .cache-settings.json at the workspace root
 * ({ "budgets": { "guide-screens": 2000 } }; outside .cache/ so clearing the cache keeps them). enforce() removes the
 * least recently used files of a type over budget (consumers refresh a file's time on use: touch()).
 * Active operations: begin() registers the running process; enforce() never removes files used since the oldest active
 * operation started, so a concurrent build keeps what it is using (it would recompute anything else anyway).
 *
 *   report()            [{ type, bytes, files, budget }]
 *   enforce(types?)     { removed, freed } (also run by factory.js after every command)
 *   clear(types?)       remove the given types (all when omitted)
 *   begin()             register this process as an active operation; returns end()
 *   touch(file)         mark a cache file as used now
 */
const fs = require('fs'), path = require('path');
const ROOT = require('./paths.js').WORKSPACE;
const DIR = process.env.FACTORY_CACHE_DIR || path.join(ROOT, '.cache'), ACTIVE = path.join(DIR, '.active');
const SETTINGS = process.env.FACTORY_CACHE_SETTINGS || path.join(ROOT, '.cache-settings.json');   // overrides: tests
// defaults measured after F1 (docs/history/VALIDATION-BASELINE.md "F1"); 0 = no limit
// MB; set from F1 measurements (all 7 references, 3 guides and a demo: guide-screens 53, pack 48, render 11, memo 6 MB)
// with about 10–20× headroom for a larger library; raise per type in .cache-settings.json (F1 closure)
const DEFAULTS = { 'guide-screens': 1000, pack: 600, render: 250, memo: 150 };
const TYPES = Object.keys(DEFAULTS);

function budgets() {
  let s = {}; try { s = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')).budgets || {}; } catch (e) { /* no settings: defaults */ }
  return Object.fromEntries(TYPES.map(t => [t, Number.isFinite(+s[t]) ? +s[t] : DEFAULTS[t]]));
}
function files(type) {
  const out = [], st = [path.join(DIR, type)];
  while (st.length) { const p = st.pop(); let ents; try { ents = fs.readdirSync(p, { withFileTypes: true }); } catch (e) { continue; }
    for (const e of ents) { const f = path.join(p, e.name); if (e.isDirectory()) st.push(f); else { try { const s = fs.statSync(f); out.push({ f, size: s.size, t: s.mtimeMs }); } catch (x) { /* removed meanwhile */ } } } }
  return out;
}
function report() {
  const B = budgets();
  const extra = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(d => !TYPES.includes(d) && !d.startsWith('.')) : [];
  return [...TYPES, ...extra].map(type => { const F = files(type); return { type, bytes: F.reduce((a, x) => a + x.size, 0), files: F.length, budget: B[type] == null ? null : B[type] }; });
}
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
function activeSince() {
  let min = Infinity;
  try { for (const f of fs.readdirSync(ACTIVE)) { const p = path.join(ACTIVE, f);
    try { const a = JSON.parse(fs.readFileSync(p, 'utf8')); if (a.pid !== process.pid && alive(a.pid)) min = Math.min(min, a.at); else if (a.pid !== process.pid) fs.rmSync(p, { force: true }); } catch (e) { fs.rmSync(p, { force: true }); } } } catch (e) { /* none */ }
  return min;
}
function enforce(types = TYPES) {
  const B = budgets(), guard = activeSince() - 60e3;   // a minute of margin before the oldest active operation
  let removed = 0, freed = 0;
  for (const type of types) {
    const limit = B[type]; if (!limit) continue;
    const F = files(type).sort((a, b) => a.t - b.t); let total = F.reduce((a, x) => a + x.size, 0);
    for (const x of F) { if (total <= limit * 1048576) break; if (x.t >= guard) break;
      try { fs.rmSync(x.f, { force: true }); total -= x.size; freed += x.size; removed++; } catch (e) { /* in use: skipped */ } }
  }
  return { removed, freed };
}
function clear(types) {
  const list = types && types.length ? types : fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(d => d !== '.active') : [];
  for (const t of list) fs.rmSync(path.join(DIR, t), { recursive: true, force: true });
  return list;
}
function begin() {
  fs.mkdirSync(ACTIVE, { recursive: true });
  const f = path.join(ACTIVE, process.pid + '.json');
  fs.writeFileSync(f, JSON.stringify({ pid: process.pid, at: Date.now() }));
  const end = () => fs.rmSync(f, { force: true });
  process.on('exit', end);
  return end;
}
function touch(file) { const now = new Date(); try { fs.utimesSync(file, now, now); } catch (e) { /* gone: the consumer recomputes */ } }

module.exports = { DIR, TYPES, DEFAULTS, budgets, report, enforce, clear, begin, touch };
