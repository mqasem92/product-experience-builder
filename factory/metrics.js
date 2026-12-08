'use strict';
/**
 * INFA Demo Factory — lightweight run telemetry (W1). Local only; nothing leaves the computer.
 *
 * One JSON line per event in .metrics/runs.jsonl (workspace data, not versioned, not cleared by tidy --clear-cache):
 *   run   every factory.js command: command, target, flags, duration, exit code (start() in factory.js)
 *   part  phase timings and counters of a script the command ran (phase(), time(), count(); any Factory script)
 *   ai    a subagent's usage, recorded by the main session from its completion data (factory.js metrics note …)
 * factory.js metrics [--since YYYY-MM-DD] [--last N] summarizes it: time per command, failures, repeated checks of
 * the same target, render cache use, the slowest phases and AI usage.
 *
 * Usage in a script:  const M = require('./metrics.js');  M.phase('evidence', ms) · await M.time('validate', fn) · M.count('render.cached', n)
 * Recording never throws and never changes a command's result.
 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const FILE = path.join(ROOT, '.metrics', 'runs.jsonl');
const RUN = () => process.env.FACTORY_RUN || null;
let acc = null, hooked = false, runRec = null;

const append = o => { try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.appendFileSync(FILE, JSON.stringify(o) + '\n'); } catch {} };
const script = () => path.relative(path.join(ROOT, 'factory'), process.argv[1] || '').split(path.sep).join('/');
function part() {
  if (!acc) {
    acc = { phases: {}, counts: {} };
    if (!hooked) { hooked = true; process.on('exit', flush); }
  }
  return acc;
}
function flush(code) {
  if (acc && (Object.keys(acc.phases).length || Object.keys(acc.counts).length)) {
    const ph = Object.fromEntries(Object.entries(acc.phases).map(([k, v]) => [k, Math.round(v)]));
    append({ type: 'part', run: RUN(), at: new Date().toISOString(), script: script(), phases: ph, counts: acc.counts, exit: code });
    acc = null;
  }
  if (runRec) { append({ ...runRec, ms: Date.now() - runRec.t0, exit: code, t0: undefined }); runRec = null; }
}

const phase = (name, ms) => { const a = part(); a.phases[name] = (a.phases[name] || 0) + ms; };
const count = (name, n = 1) => { if (!n) return; const a = part(); a.counts[name] = (a.counts[name] || 0) + n; };
// time(name, fn): runs fn (sync or async) and adds its duration to the phase
function time(name, fn) {
  const t = Date.now(), done = () => phase(name, Date.now() - t);
  let r; try { r = fn(); } catch (e) { done(); throw e; }
  if (r && typeof r.then === 'function') return r.finally(done);
  done(); return r;
}

// factory.js: one record per command; child scripts inherit the run id (FACTORY_RUN) for their parts
function start(cmd, pos, opt) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  process.env.FACTORY_RUN = id;
  const subs = { guide: pos[0] === 'compose' ? 2 : 1, customer: 1, capture: 1, refine: 0 }, n = subs[cmd] || 0;
  const flags = Object.entries(opt).filter(([k, v]) => v === true).map(([k]) => '--' + k);
  runRec = { type: 'run', id, at: new Date().toISOString(), t0: Date.now(), cmd: [cmd, ...pos.slice(0, n)].join(' ') + (flags.length ? ' ' + flags.join(' ') : ''), target: pos.slice(n).join(' ') || null };
  if (!hooked) { hooked = true; process.on('exit', flush); }
}

function note(o) {
  const rec = { type: 'ai', at: new Date().toISOString(), agent: o.agent || 'subagent', purpose: o.purpose || null, model: o.model || null,
    tokens: +o.tokens || 0, seconds: +o.seconds || 0, tool_uses: +o['tool-uses'] || null };
  if (!rec.tokens && !rec.seconds) throw new Error('metrics note needs --tokens and/or --seconds (from the subagent\'s completion data)');
  append(rec); return rec;
}

function read() { try { return fs.readFileSync(FILE, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } }
const sec = ms => ms >= 60000 ? (ms / 60000).toFixed(1) + ' min' : (ms / 1000).toFixed(1) + ' s';

function summary({ since, last } = {}) {
  let all = read();
  if (since) all = all.filter(r => r.at >= since);
  const runs0 = all.filter(r => r.type === 'run'), keep = last ? new Set(runs0.slice(-last).map(r => r.id)) : null;
  if (keep) all = all.filter(r => r.type === 'ai' ? r.at >= (runs0.slice(-last)[0] || {}).at : keep.has(r.type === 'run' ? r.id : r.run));
  const runs = all.filter(r => r.type === 'run'), parts = all.filter(r => r.type === 'part'), ai = all.filter(r => r.type === 'ai');
  if (!runs.length && !ai.length) return 'No telemetry recorded' + (since ? ' since ' + since : '') + ' (.metrics/runs.jsonl).';
  const o = ['Telemetry' + (since ? ' since ' + since : '') + (last ? ' (last ' + last + ' commands)' : '') + ': ' + runs.length + ' commands, ' + sec(runs.reduce((s, r) => s + (r.ms || 0), 0)) + ' in total', ''];
  const by = {};
  for (const r of runs) { const b = by[r.cmd] = by[r.cmd] || { n: 0, fail: 0, ms: 0, max: 0 }; b.n++; b.fail += r.exit ? 1 : 0; b.ms += r.ms || 0; b.max = Math.max(b.max, r.ms || 0); }
  o.push('| command | runs | failed | total | average | slowest |', '|---|---|---|---|---|---|');
  for (const [k, b] of Object.entries(by).sort((a, b) => b[1].ms - a[1].ms)) o.push('| ' + k + ' | ' + b.n + ' | ' + b.fail + ' | ' + sec(b.ms) + ' | ' + sec(b.ms / b.n) + ' | ' + sec(b.max) + ' |');
  // the same check repeated on the same target: iterations (including the subagents' own checks)
  const rep = {};
  for (const r of runs.filter(r => r.target && /check|apply|build/.test(r.cmd))) { const k = r.cmd + ' ' + r.target, x = rep[k] = rep[k] || { n: 0, fail: 0 }; x.n++; x.fail += r.exit ? 1 : 0; }
  const reps = Object.entries(rep).filter(([, x]) => x.n > 1).sort((a, b) => b[1].n - a[1].n);
  if (reps.length) o.push('', 'Repeated on the same target: ' + reps.slice(0, 8).map(([k, x]) => k + ' ×' + x.n + (x.fail ? ' (' + x.fail + ' failed)' : '')).join(' · '));
  const cnt = {}, ph = {};
  for (const p of parts) { for (const [k, v] of Object.entries(p.counts || {})) cnt[k] = (cnt[k] || 0) + v; for (const [k, v] of Object.entries(p.phases || {})) { const n = p.script + ' · ' + k; ph[n] = (ph[n] || 0) + v; } }
  if (cnt['render.rendered'] != null || cnt['render.cached'] != null) { const r = cnt['render.rendered'] || 0, c = cnt['render.cached'] || 0; o.push('', 'Render cache: ' + c + ' cached, ' + r + ' rendered (' + (r + c ? Math.round(100 * c / (r + c)) : 0) + '% reused)'); }
  const other = Object.entries(cnt).filter(([k]) => !k.startsWith('render.'));
  if (other.length) o.push('Counters: ' + other.map(([k, v]) => k + ' ' + v).join(' · '));
  const top = Object.entries(ph).sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (top.length) o.push('', 'Slowest phases: ' + top.map(([k, v]) => k + ' ' + sec(v)).join(' · '));
  if (ai.length) {
    const t = ai.reduce((s, r) => s + r.tokens, 0), s = ai.reduce((x, r) => x + r.seconds, 0);
    o.push('', 'AI subagents: ' + ai.length + ' · ' + Math.round(t / 1000) + 'k tokens · ' + sec(s * 1000) + ' (sum; parallel runs overlap)');
    for (const r of ai.slice(-8)) o.push('- ' + r.at.slice(0, 16).replace('T', ' ') + ' ' + r.agent + (r.purpose ? ' (' + r.purpose + ')' : '') + ': ' + Math.round(r.tokens / 1000) + 'k tokens, ' + sec(r.seconds * 1000));
  }
  o.push('', 'Not recorded: main-session tokens (see the session\'s own usage view).');
  return o.join('\n');
}

module.exports = { phase, time, count, start, note, summary, read, FILE };
