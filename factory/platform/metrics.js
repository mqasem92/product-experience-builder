'use strict';
/**
 * Product Experience Builder — lightweight run telemetry (W1). Local only; nothing leaves the computer.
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
const PATHS = require('./paths.js'), ROOT = PATHS.ENGINE;
let FILE = path.join(PATHS.WORKSPACE, '.metrics', 'runs.jsonl');
// a command that moves the workspace (workspace migrate) records its own run in the new place
const retarget = workspace => { FILE = path.join(workspace, '.metrics', 'runs.jsonl'); };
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

function summary({ since, last, purpose } = {}) {
  let all = read();
  if (since) all = all.filter(r => r.at >= since);
  // --purpose: only the AI subagents whose description contains these words (an agent's description names its playbook or item)
  if (purpose) { const w = String(purpose).toLowerCase(); all = all.filter(r => r.type === 'ai' && String(r.purpose || '').toLowerCase().includes(w)); if (!all.length) return 'No AI subagent recorded whose purpose contains "' + purpose + '".'; }
  const runs0 = all.filter(r => r.type === 'run'), keep = last ? new Set(runs0.slice(-last).map(r => r.id)) : null;
  if (keep) all = all.filter(r => r.type === 'ai' ? r.at >= (runs0.slice(-last)[0] || {}).at : keep.has(r.type === 'run' ? r.id : r.run));
  const runs = all.filter(r => r.type === 'run'), parts = all.filter(r => r.type === 'part'), ai = [...new Map(all.filter(r => r.type === 'ai').map((r, i) => [r.agent_id || i, r])).values()];   // a subagent that stops again (resumed) is recorded again, cumulatively: its last line counts
  if (!runs.length && !ai.length) return 'No telemetry recorded' + (since ? ' since ' + since : '') + ' (.metrics/runs.jsonl).';
  const o = ['Telemetry' + (since ? ' since ' + since : '') + (last ? ' (last ' + last + ' commands)' : '') + ': ' + runs.length + ' commands, ' + sec(runs.reduce((s, r) => s + (r.ms || 0), 0)) + ' in total', ''];
  const by = {};
  for (const r of runs) { const b = by[r.cmd] = by[r.cmd] || { n: 0, fail: 0, ms: 0, max: 0 }; b.n++; b.fail += r.exit ? 1 : 0; b.ms += r.ms || 0; b.max = Math.max(b.max, r.ms || 0); }
  if (runs.length) o.push('| command | runs | failed | total | average | slowest |', '|---|---|---|---|---|---|');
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
    for (const r of ai.slice(-8)) o.push('- ' + r.at.slice(0, 16).replace('T', ' ') + ' ' + r.agent + (r.purpose ? ' (' + r.purpose + ')' : '') + ': ' + Math.round(r.tokens / 1000) + 'k tokens' + (r.context_tokens ? ' (' + r.requests + ' requests, last ' + Math.round(r.context_tokens / 1000) + 'k)' : '') + ', ' + sec(r.seconds * 1000) + (r.active_seconds != null && r.active_seconds < r.seconds ? ' (active ' + sec(r.active_seconds * 1000) + (r.cold_resumes ? ', ' + r.cold_resumes + ' cold resume(s)' : '') + ')' : ''));
  }
  // the rounds of resumed subagents: what each resume added to the cumulative line
  const rounds = all.filter(r => r.type === 'ai' && r.round);
  if (rounds.length) {
    o.push('', 'Resumed subagents, per round (n = 2 is the first resume):');
    for (const r of rounds.slice(-12)) { const x = r.round, u = x.usage || {}; o.push('- ' + r.at.slice(0, 16).replace('T', ' ') + ' ' + r.agent + (r.purpose ? ' (' + r.purpose + ')' : '') + ' round ' + x.n + ': +' + Math.round(x.tokens / 1000) + 'k tokens (in ' + Math.round(u.input / 1000) + 'k, out ' + Math.round(u.output / 1000) + 'k, cache read ' + Math.round(u.cache_read / 1000) + 'k, cache write ' + Math.round(u.cache_write / 1000) + 'k), ' + x.requests + ' requests, ' + sec(x.seconds * 1000) + (x.active_seconds < x.seconds ? ' (active ' + sec(x.active_seconds * 1000) + ')' : '')); }
  }
  o.push('', 'Not recorded: main-session tokens (see the session\'s own usage view).');
  return o.join('\n');
}

module.exports = { phase, time, count, start, note, summary, read, transcriptUsage, withRound, record, retarget, get FILE() { return FILE; } };

// Claude Code hook (W1 E4): .claude/settings.json runs `node factory/platform/metrics.js hook` when a subagent finishes
// (SubagentStop; the event's JSON arrives on stdin with agent_transcript_path). The subagent's own transcript holds the
// usage of each model request; one `ai` line records them (again, cumulatively, each time the subagent stops; the summary
// counts its last line): tokens = all tokens processed (input, cache writes, cache
// reads, output, summed over its requests), context_tokens = the size of its last request, the breakdown, tool uses,
// duration, model, type and description. Never blocks or fails the session.
function transcriptUsage(file) {
  const L = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const msgs = new Map(); let tools = 0, model = null;
  for (const x of L) if (x.type === 'assistant' && x.message) {
    msgs.set(x.message.id || msgs.size, x.message.usage || {}); model = x.message.model || model;
    tools += (x.message.content || []).filter(c => c && c.type === 'tool_use').length;
  }
  const u = { input: 0, output: 0, cache_read: 0, cache_write: 0 }; let last = 0;
  for (const m of msgs.values()) { u.input += m.input_tokens || 0; u.output += m.output_tokens || 0; u.cache_read += m.cache_read_input_tokens || 0; u.cache_write += m.cache_creation_input_tokens || 0;
    last = (m.input_tokens || 0) + (m.cache_read_input_tokens || 0) + (m.cache_creation_input_tokens || 0); }
  const ts = L.map(x => Date.parse(x.timestamp)).filter(Boolean).sort((a, b) => a - b);
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, '.meta.json'), 'utf8')); } catch {}
  // active time: the gaps between its own events, without the waits of a resumed subagent (a gap of more than 2 minutes);
  // a resume after more than 5 minutes finds its prompt cache expired and writes its whole context again (cold)
  const gaps = ts.slice(1).map((t, i) => t - ts[i]);
  return { type: 'ai', source: 'hook', at: new Date().toISOString(), agent_id: path.basename(file, '.jsonl'), agent: meta.agentType || 'subagent', purpose: meta.description || null, model,
    tokens: u.input + u.output + u.cache_read + u.cache_write, context_tokens: last, requests: msgs.size, usage: u, tool_uses: tools,
    seconds: ts.length ? Math.round((ts[ts.length - 1] - ts[0]) / 1000) : 0, active_seconds: Math.round(gaps.filter(g => g <= 120000).reduce((s, g) => s + g, 0) / 1000),
    resumes: gaps.filter(g => g > 120000).length, cold_resumes: gaps.filter(g => g > 300000).length };
}
// A resumed subagent's line is cumulative; its `round` is what this resume added: the usage, request and time deltas against
// the agent's previous line, and n (1 = the first run, 2 = the first resume, …). The first line of an agent has no round.
function withRound(rec, before) {
  const prev = before.filter(r => r.type === 'ai' && r.agent_id && r.agent_id === rec.agent_id);
  if (!prev.length) return rec;
  const p = prev[prev.length - 1], d = (a, b) => Math.max(0, (a || 0) - (b || 0)), u = rec.usage || {}, pu = p.usage || {};
  return { ...rec, round: { n: prev.length + 1, usage: { input: d(u.input, pu.input), output: d(u.output, pu.output), cache_read: d(u.cache_read, pu.cache_read), cache_write: d(u.cache_write, pu.cache_write) },
    tokens: d(rec.tokens, p.tokens), requests: d(rec.requests, p.requests), seconds: d(rec.seconds, p.seconds), active_seconds: d(rec.active_seconds, p.active_seconds) } };
}
function record(file) { append(withRound(transcriptUsage(file), read())); }
if (require.main === module && process.argv[2] === 'hook') {
  let s = ''; process.stdin.on('data', d => { s += d; }).on('end', () => {
    try { const h = JSON.parse(s); if (h.agent_transcript_path) record(h.agent_transcript_path); } catch {}
    process.exit(0);
  });
}
