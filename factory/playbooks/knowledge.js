'use strict';
/**
 * Implementation Playbook: methodology-scoped knowledge preparation (requirement R2; CREATION.md "Knowledge preparation").
 * Every task's product knowledge is fetched once, before authoring, from the Knowledge Bases of the methodology's own products
 * (never another product's), and cached: authors start from a short brief per task and search only for what it lacks.
 *
 *   queriesOf(m, taskId)            the task's questions from the methodology: its title, product touchpoints and documented activities
 *   bases(m)                        { ids, key } the installed Knowledge Bases of the methodology's products and their versions
 *   prepare(m, opts)                Promise<{ tasks: { id: { queries, passages } }, stats }>   opts: { tasks, extra: { id: [q] },
 *                                   forms (customer name forms, refused in a question), concurrency, onProgress }
 *   brief(task, got, max)           the Markdown brief of one task: its passages, deduplicated, best first, within max characters
 *
 * Cache: <workspace>/.cache/playbook-knowledge/<bases and versions>/<question hash>.json, one search result per question. A new
 * Knowledge Base version is a new folder; a changed methodology or scenario asks other questions, so other files. Results hold
 * only official documentation: questions never carry customer names (refused), so nothing of one generation leaks into another.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const PATHS = require('../platform/paths.js'), RT = require('../platform/knowledge.js'), INSPIRED = require('../content/inspired.js');

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const clean = s => String(s || '').replace(/\[(DOC|PRACTICE|SME)\]/g, '').replace(/`/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
const K = 4, MAX_TOKENS = 1500;

function queriesOf(m, id) {
  const t = m.tasks[id], out = [];
  const add = q => { q = clean(q).replace(/[.;:]+$/, ''); if (q.split(' ').length > 18) q = q.split(' ').slice(0, 18).join(' '); if (q.length > 8 && !out.some(o => o.toLowerCase() === q.toLowerCase())) out.push(q); };
  add(t.title);
  for (const tp of t.touchpoints || []) add(tp);
  for (const a of t.activities || []) if (a.markers.includes('DOC')) add(a.text);
  return out.slice(0, 6);
}

function bases(m) {
  const ids = RT.bases([{ id: m.meta.ecosystem, services: m.meta.products }]);
  const ver = id => { try { return JSON.parse(fs.readFileSync(path.join(RT.home(), id, 'current.json'), 'utf8')).version; } catch (e) { return '?'; } };
  return { ids, key: ids.map(id => id + '-v' + ver(id)).join('+') };
}

function search(q, ids) {
  return new Promise(resolve => {
    const args = ['run', '--quiet', '--no-sync', '--project', RT.DIR, 'kb', 'search', q, ...ids.flatMap(x => ['--in', x]), '-k', String(K), '--max-tokens', String(MAX_TOKENS), '--json'];
    const p = spawn('uv', args, { env: { ...process.env, KB_HOME: RT.home(), KB_MODEL: RT.MODEL } });
    let out = '', err = '';
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
    p.on('error', e => resolve({ error: e.message }));
    p.on('close', code => { if (code !== 0) return resolve({ error: err.trim() || 'exit ' + code }); try { resolve(JSON.parse(out)); } catch (e) { resolve({ error: 'unreadable result: ' + e.message }); } });
  });
}

async function prepare(m, opts = {}) {
  const t0 = Date.now(), { ids, key } = bases(m);
  if (!ids.length) return { tasks: {}, stats: { bases: [], queries: 0, cached: 0, fetched: 0, failed: 0, ms: 0 }, E: ['no Knowledge Base installed for ' + m.meta.products.join(', ') + ' (use the official documentation on the web; PRODUCT-DOCS-15)'] };
  if (!RT.ready()) return { tasks: {}, stats: {}, E: ['the knowledge runtime is not set up (factory.js setup)'] };
  const C = PATHS.cache('playbook-knowledge', key), forms = opts.forms || [], E = [];
  fs.mkdirSync(C, { recursive: true });
  const ids2 = opts.tasks || m.order.flatMap(p => m.phases[p].tasks), plan = {};
  for (const id of ids2) {
    const qs = [...queriesOf(m, id), ...((opts.extra || {})[id] || [])];
    plan[id] = qs.filter(q => { const hit = INSPIRED.find([{ where: id, text: q }], forms); if (hit.length) E.push(id + ': the question "' + q + '" names the customer; it was not asked (knowledge questions are about the product only)'); return !hit.length; });
  }
  const all = [...new Set(Object.values(plan).flat())], file = q => path.join(C, sha(q).slice(0, 24) + '.json');
  const todo = all.filter(q => !fs.existsSync(file(q))), stats = { bases: ids, queries: all.length, cached: all.length - todo.length, fetched: 0, failed: 0 };
  let next = 0;
  const worker = async () => { while (next < todo.length) { const q = todo[next++], r = await search(q, ids);
    if (r.error) { stats.failed++; E.push('search failed for "' + q + '": ' + r.error); continue; }
    fs.writeFileSync(file(q), JSON.stringify({ question: q, at: new Date().toISOString(), results: r.results }) + '\n'); stats.fetched++;
    if (opts.onProgress) opts.onProgress(stats.fetched + stats.failed, todo.length); } };
  await Promise.all(Array.from({ length: Math.min(opts.concurrency || 4, todo.length || 1) }, worker));
  const tasks = {};
  for (const [id, qs] of Object.entries(plan)) {
    const passages = [], seen = new Set();
    for (const q of qs) { let r; try { r = JSON.parse(fs.readFileSync(file(q), 'utf8')); } catch (e) { continue; }
      for (const kb of r.results || []) for (const p of kb.passages || []) { if (seen.has(p.reference)) continue; seen.add(p.reference); passages.push({ question: q, kb: kb.knowledge_base, version: kb.version, citation: p.citation, reference: p.reference, section: p.section, text: p.text, score: p.score }); } }
    tasks[id] = { queries: qs, passages };
  }
  stats.ms = Date.now() - t0;
  return { tasks, stats, E, key };
}

function brief(id, got, max = 18000) {
  const o = ['# Product knowledge for ' + id, '', 'Official documentation found for this task, before authoring (' + got.queries.length + ' questions: ' + got.queries.map(q => '"' + q + '"').join(', ') + ').',
    'Cite what you use in the task\'s sources (citation and reference). Search further only for what this does not cover: `node factory/factory.js knowledge search "<words>" --for methodology:<id>`; `knowledge read <reference> --for methodology:<id> --neighbors 1` gives more of a passage.', ''];
  let n = o.join('\n').length;
  for (const p of got.passages) {
    const block = '## ' + p.citation + ' · ' + p.reference + '\n' + (p.section ? '_' + p.section + '_\n' : '') + p.text.trim() + '\n';
    if (n + block.length > max) { o.push('(' + (got.passages.length - got.passages.indexOf(p)) + ' further passages left out for length; search for them when needed.)'); break; }
    o.push(block); n += block.length;
  }
  return o.join('\n');
}

module.exports = { queriesOf, bases, prepare, brief, search };
