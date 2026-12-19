'use strict';
/**
 * Implementation Playbook: guided practice (docs/contracts/playbook.md section 5; PLAYBOOK-5, PLAYBOOK-12 to PLAYBOOK-15).
 *
 *   load(scope)                       the plan's practice guide: { dir, html, index, E } or null when the plan names none
 *   check(pb, scope, src)             { E, W, coverage }   every step's practice link against the practice guide's index
 *   page(pb, src, pack)               what the built page needs: { data (window.PLAYBOOK_PRACTICE), practiceHtml, payload }
 *   coverageText(coverage)            the author's coverage report (generation and validation; never shown to the learner)
 *
 * The practice guide is an ordinary guide output: one collection of independent guides (factory.js guide compose, mode
 * "collection"), built by the guide engine, which also writes its index (_internal/compose/collection.json). The playbook
 * reads that built output as data and never calls guide code. It copies the page with a small bridge (practice-bridge.js)
 * that reports the learner's place and completion to the playbook; the guide output itself is never changed.
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const PATHS = require('../platform/paths.js');

const THEME = path.join(__dirname, '..', 'runtime', 'themes', 'playbook');
const PACKAGES = ['single', 'folder'];
const FOLDER = 'practice', FILE = 'practice.html', MARK = 'peb-practice-bridge';
const str = v => typeof v === 'string' && v.trim().length > 0;
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const sentences = s => (String(s || '').match(/[.!?](\s|$)/g) || []).length;

// the plan names the practice guide: a logical id (guide-output:<context>/<guide>) or a folder relative to request.json
function load(scope) {
  const q = scope.request || {}, ref = q.practice;
  if (ref == null) return null;
  if (!str(ref)) return { E: ['request.json: "practice" must name the practice guide output (a logical id or a folder)'] };
  const dir = PATHS.isId(ref) ? PATHS.resolveStored(ref) : path.resolve(path.dirname(scope.file || '.'), ref);
  const html = path.join(dir, 'guide.html'), ix = path.join(dir, '_internal', 'compose', 'collection.json');
  if (!fs.existsSync(html)) return { E: ['practice: ' + ref + ' has no guide.html (build it: factory.js guide compose build <folder>)'] };
  if (!fs.existsSync(ix)) return { E: ['practice: ' + ref + ' has no collection index (_internal/compose/collection.json): the practice guide is a collection (request "mode": "collection"); rebuild it with factory.js guide compose build'] };
  let index; try { index = JSON.parse(fs.readFileSync(ix, 'utf8')); } catch (e) { return { E: ['practice: collection.json: ' + e.message] }; }
  if (index.schema_name !== 'guide-collection-index' || !Array.isArray(index.guides)) return { E: ['practice: collection.json is not a guide collection index'] };
  return { ref, dir, html, index, E: [] };
}

// the scenario's words a practice link is compared with: the task's deliverables and the step (its text and repeat values)
function scenarioText(pb, t, s) {
  const all = []; const walk = v => { if (typeof v === 'string') all.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk((t.deliverables || []).map(d => (pb.deliverables || {})[d])); walk(s);
  return all.join('\n').toLowerCase();
}

function check(pb, scope, src) {
  const E = [], W = [], byId = new Map(((src && src.index && src.index.guides) || []).map(g => [g.id, g]));
  const links = [], productSteps = [];
  for (const [tid, t] of Object.entries(pb.tasks || {})) {
    for (const s of t.steps || []) {
      if (s.kind === 'product') productSteps.push(s.id);
      const x = s.practice; if (x == null) continue;
      const w = s.id + '.practice';
      if (!src) { E.push(w + ': the plan names no practice guide (request.json "practice")'); continue; }
      if (typeof x !== 'object' || Array.isArray(x)) { E.push(w + ': must be { guide, why } (contract section 3)'); continue; }
      const g = byId.get(x.guide);
      if (!g) { E.push(w + ': "' + x.guide + '" is not a guide of the practice guide (' + [...byId.keys()].join(', ') + ')'); continue; }
      if (!str(x.why) || words(x.why) > 45 || sentences(x.why) > 2) E.push(w + '.why: one or two sentences, at most 45 words: what the learner rehearses and how it prepares this step (PLAYBOOK-12)');
      if (x.chapter != null && !(Number.isInteger(x.chapter) && x.chapter >= 1 && x.chapter <= g.chapters.length)) E.push(w + '.chapter: a chapter of "' + g.title + '", 1 to ' + g.chapters.length);
      else if (x.chapter != null && !(g.chapters[x.chapter - 1] || {}).at) E.push(w + '.chapter: chapter ' + x.chapter + ' of "' + g.title + '" has no learner step to open');
      if (!g.chapters.length || !g.chapters[0].at) E.push(w + ': "' + g.title + '" has no learner step to open');
      for (const k of Object.keys(x)) if (!['guide', 'why', 'chapter', 'note'].includes(k)) W.push(w + ': unknown field "' + k + '"');
      // the simulation's own values (absent from the scenario) need a note, unless the step's worked values cover them
      const hay = scenarioText(pb, t, s), absent = (g.examples || []).filter(v => String(v).trim().length > 1 && !hay.includes(String(v).toLowerCase().trim()));
      if (absent.length && !(Array.isArray(x.note) ? x.note.some(str) : str(x.note))) W.push(w + ': the simulation uses values the scenario does not (' + absent.slice(0, 3).map(v => '"' + v + '"').join(', ') + (absent.length > 3 ? ', …' : '') + '); say what differs in practice.note');
      if (s.kind !== 'product') W.push(w + ': a practice link on a ' + s.kind + ' step; practice rehearses work in the product');
      if (!t.applicable) E.push(w + ': the task is not applicable in this scope');
      links.push({ task: tid, step: s.id, guide: g.id, title: g.title });
    }
  }
  const used = new Set(links.map(l => l.guide));
  if (src) for (const g of byId.values()) if (!used.has(g.id)) W.push('practice: "' + g.title + '" (' + g.id + ') is in the practice guide but no step links it (it only adds size; remove it from the collection)');
  if (src && !links.length) W.push('practice: the plan names a practice guide but no step links it');
  const linked = new Set(links.map(l => l.step));
  const tasks = Object.entries(pb.tasks || {}).filter(([, t]) => t.applicable).map(([id, t]) => ({ id, title: t.title,
    touchpoints: ((scope.m && scope.m.tasks[id]) || {}).touchpoints || [],
    practice: links.filter(l => l.task === id).map(l => ({ step: l.step, guide: l.guide, title: l.title })),
    without: (t.steps || []).filter(s => s.kind === 'product' && !linked.has(s.id)).map(s => s.id) }));
  return { E, W, coverage: { source: src ? src.ref : null, guides: used.size, links: links.length, productSteps: productSteps.length, linkedProductSteps: productSteps.filter(s => linked.has(s)).length, tasks } };
}

function coverageText(c) {
  if (!c) return '';
  const o = ['Practice  ' + (c.source ? c.links + ' links to ' + c.guides + ' guides (' + c.source + ') · ' : 'no practice guide · ') + c.linkedProductSteps + ' of ' + c.productSteps + ' product steps with practice'];
  for (const t of c.tasks) {
    o.push('  ' + t.id + ' ' + t.title + (t.practice.length ? ': ' + t.practice.map(p => p.step.split('.').pop() + ' → ' + p.title).join('; ') : ': written guidance only'));
    if (t.touchpoints.length) o.push('    touchpoints: ' + t.touchpoints.join('; '));
    if (t.practice.length && t.without.length) o.push('    product steps without practice: ' + t.without.join(', '));
  }
  return o.join('\n');
}

// the practice page as the playbook ships it: the guide output's page with the bridge before </body>
function practiceHtml(src) {
  // the guide's source identifier names its workspace folder (a customer-inspired playbook's customer): the shipped page drops it
  const html = fs.readFileSync(src.html, 'utf8').replace(/<meta name="demo-source"[^>]*>\n?/, ''), bridge = fs.readFileSync(path.join(THEME, 'practice-bridge.js'), 'utf8');
  const at = html.lastIndexOf('</body>'), tag = '<script id="' + MARK + '">' + bridge.replace(/<\/script/gi, '<\\/script') + '</script>';
  return at < 0 ? html + tag : html.slice(0, at) + tag + html.slice(at);
}

function page(pb, src, pack) {
  if (!src) return { data: null };
  const used = new Set(); for (const t of Object.values(pb.tasks || {})) for (const s of t.steps || []) if (s.practice && s.practice.guide) used.add(s.practice.guide);
  const guides = {};
  for (const g of src.index.guides) if (used.has(g.id)) guides[g.id] = { title: g.title, minutes: g.minutes, steps: g.steps, goal: g.goal, outcome: g.outcome, chapters: g.chapters, examples: g.examples };
  const html = practiceHtml(src);
  const data = { package: pack, src: pack === 'folder' ? FOLDER + '/' + FILE : null, guides };
  // single file: the practice page travels inside the playbook, compressed, and is opened from memory on first use
  const payload = pack === 'single' ? zlib.gzipSync(Buffer.from(html, 'utf8'), { level: 9 }).toString('base64') : null;
  return { data, practiceHtml: html, payload };
}

module.exports = { load, check, page, coverageText, PACKAGES, FOLDER, FILE, MARK };
