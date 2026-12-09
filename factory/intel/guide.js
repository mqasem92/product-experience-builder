#!/usr/bin/env node
'use strict';
/**
 * INFA Demo Factory — Guide intelligence (G2, deterministic part; the AI part is factory/intel/GUIDING.md)
 *
 * Shared by `factory.js guide brief` (authoring) and factory/build-guide.js (build and validation):
 *   loadSource   the Guide Reference's source.json: guide recording, step range, maps
 *   screens      the task's screens sliced from the recording (never copied into the guide), with the maps applied:
 *                stage "source" = private maps only (what the evidence and the author see: recorded values, no
 *                private data), stage "final" = every map (the learner's screens: the guide's sample values)
 *   evidence     the extractor's evidence of the source screens, reused by fingerprint (dependency protection)
 *   signals      generic, evidence-backed signals per visit: the recorded interaction, the meaningful control and
 *                region around it (intel/anchors.js), entered values, dialogs, navigation, open lists and their
 *                options, selections without a recorded click, loading states; plus group candidates
 *   brief        the compact authoring brief for the AI (outline first, details per visit; no full evidence dump)
 *   validate     the learner layer (guide.json) against the evidence, the signals and the learner's screens:
 *                coverage of every recorded interaction and entered value, inferred actions, grouping, redundancy,
 *                content and configuration consistency, target accuracy, learner text rules
 * No product-specific rules: everything is derived from the recording's own screens.
 *
 *   node factory/intel/guide.js brief --guide references/guides/<id> [--update-source]
 */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const PATHS = require('../paths.js'), T = require('../customer/text.js'), A = require('./anchors.js'), CM = require('./common.js'), R = require('../capture/render.js'), MEMO = require('../memo.js');

const SCREENS_VERSION = '3';   // the screen derivation below (stages, maps, private data attributes)
// The text engine (customer/text.js) is part of the learner-screen key (finalScreenKey, by its source), but kept out of
// the source-stage key: re-deriving identical source screens can still change their gzip bytes (another zlib), and the
// evidence fingerprint hashes those bytes, so a pinned guide would stop without any content change.
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const readJSON = (f, what) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('cannot read ' + (what || path.relative(process.cwd(), f)) + ': ' + e.message); } };
const run = (script, a) => { try { return execFileSync(process.execPath, [path.join(__dirname, '..', script), ...a], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(); } catch (e) { throw new Error(((e.stdout || '') + (e.stderr || '')).toString().trim()); } };
const words = s => String(s || '').replace(/[*_`#>-]/g, ' ').split(/\s+/).filter(Boolean).length;
const plain = s => String(s || '').replace(/\*\*/g, '');
const bolds = s => [...String(s || '').matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1].trim());
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const area = b => b ? b.w * b.h : 0;
const inside = (a, b) => a && b && a.x <= b.x + 2 && a.y <= b.y + 2 && a.x + a.w >= b.x + b.w - 2 && a.y + a.h >= b.y + b.h - 2;
const count = (hay, needle) => needle ? hay.split(needle).length - 1 : 0;
const kept = c => c.chosen === c.recorded || /\(kept\)\s*$/i.test(c.chosen || '');
const chosenOf = c => kept(c) ? String(c.recorded) : String(c.chosen);
const partsOf = v => v.includes(', ') ? v.split(', ').map(s => s.trim()).filter(Boolean) : [v];
// C2.3: an illustrative value of the scenario, shown apart from the instruction (GUIDING.md 4a)
const examplesOf = g => (g.example == null ? [] : Array.isArray(g.example) ? g.example : [g.example]).map(e => String(e).trim());
const reads = x => norm(plain((x.s.narration || []).join(' ') + ' ' + examplesOf(x.g).join(' ')));
// the display formats of one date value: a field shows "12/01/2026", an overview "Dec 1, 2026" (same date)
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function dateForms(v) {
  const t = String(v).trim(), ds = [];
  let m;
  if ((m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) ds.push(+m[1] <= 12 ? [+m[3], +m[1], +m[2]] : [+m[3], +m[2], +m[1]]);   // month/day (day/month when the first part cannot be a month)
  else if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) ds.push([+m[1], +m[2], +m[3]]);
  else if ((m = t.match(/^([A-Z][a-z]{2,8})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/)) && MONTHS.some(x => x.startsWith(m[1].slice(0, 3)))) ds.push([+m[3], MONTHS.findIndex(x => x.startsWith(m[1].slice(0, 3))) + 1, +m[2]]);
  else if ((m = t.match(/^(\d{1,2}) ([A-Z][a-z]{2,8})\.? (\d{4})$/)) && MONTHS.some(x => x.startsWith(m[2].slice(0, 3)))) ds.push([+m[3], MONTHS.findIndex(x => x.startsWith(m[2].slice(0, 3))) + 1, +m[1]]);
  const p2 = n => String(n).padStart(2, '0'), out = new Set([t]);
  for (const [y, mo, d] of ds) { if (mo < 1 || mo > 12 || d < 1 || d > 31) continue; const M0 = MONTHS[mo - 1];
    [p2(mo) + '/' + p2(d) + '/' + y, mo + '/' + d + '/' + y, p2(d) + '/' + p2(mo) + '/' + y, p2(d) + '.' + p2(mo) + '.' + y, y + '-' + p2(mo) + '-' + p2(d),
      M0.slice(0, 3) + ' ' + d + ', ' + y, M0 + ' ' + d + ', ' + y, d + ' ' + M0.slice(0, 3) + ' ' + y, d + ' ' + M0 + ' ' + y].forEach(f => out.add(f)); }
  return [...out];
}

// ---- the Guide Reference's source ----
// A guide made from a task catalog pins { recording, revision, task, steps } (G3). It is checked on every brief and build:
// a catalog that is stale against its recording, a task that is gone or moved, or a changed step range stops the work
// with the difference; only --update-source accepts a moved task. A new catalog revision with the same task is a notice.
function checkCatalogPin(dir, src, opts) {
  const pin = src.catalog; if (!pin) return '';
  // F1: the catalog lives with the recording; a reference builds without it (archived recording): the pin is kept unchecked
  if (!fs.existsSync(path.join(PATHS.recordings('guides', pin.recording, '_internal'), 'catalog', 'catalog.json')) && fs.existsSync(path.join(dir, '_internal', 'recording.json')) && !opts.updateSource) return '';
  const TK = require('./tasks.js'), c = TK.loadCatalog(pin.recording), id = path.basename(dir), up = opts.updateSource;
  const stop = m => { const e = new Error('the guide\'s task catalog changed: ' + m); e.plain = true; throw e; };
  if (!c) stop('the catalog of ' + pin.recording + ' is missing (factory.js guide discover ' + pin.recording + '). Nothing was built.');
  if (c.stale) stop(c.why + '. Nothing was built.');
  const e = TK.entries(pin.recording).find(x => x.id === pin.task);
  if (!e) stop('task "' + pin.task + '" is no longer in the catalog of ' + pin.recording + '. Nothing was built; this guide keeps its own recorded range ' + src.steps.join('–') + '.');
  const same = e.steps[0] === pin.steps[0] && e.steps[1] === pin.steps[1] && src.steps[0] === pin.steps[0] && src.steps[1] === pin.steps[1];
  if (!same) {
    if (!up) stop('task "' + pin.task + '" is now steps ' + e.steps.join('–') + ' (pinned ' + pin.steps.join('–') + ', guide ' + src.steps.join('–') + '). Review the change, then run again with --update-source (the story and guide must be written for the new range).');
    src.steps = e.steps.slice();
  }
  const moved = !same || pin.revision !== e.revision;
  if (up && moved) { src.catalog = { recording: pin.recording, revision: e.revision, task: pin.task, steps: e.steps.slice() }; if (opts.write) fs.writeFileSync(path.join(dir, '_internal', 'source.json'), JSON.stringify(src, null, 2) + '\n'); return 'Catalog pin updated: task ' + pin.task + ', revision ' + e.revision + ', steps ' + e.steps.join('–') + '.'; }
  return pin.revision !== e.revision ? 'Notice: the catalog of ' + pin.recording + ' has a newer revision (' + e.revision + ', pinned ' + pin.revision + '); task "' + pin.task + '" is unchanged (steps ' + e.steps.join('–') + '). Run with --update-source to re-pin.' : '';
}

// opts: { updateSource, write }: --update-source accepts a moved catalog task; write = persist it (not for --check)
// F1 reference independence: a Guide Reference holds its recorded source itself:
//   _internal/recording.json  the recording's flow and capture manifest sliced to the task's steps (schema guide-recording)
//   _internal/screens/        packed screen store of those screens (factory/capture/store.js; lossless)
// Builds, checks and composition read only these. The recording is read to create or refresh them: when they are
// missing, when the task's steps changed, or with --update-source.
// the catalog task the reference teaches (composition relations work without the recording)
function catalogSnapshot(src) {
  try { const c = require('./tasks.js').loadCatalog(src.recording); if (!c) return null;
    const [a, b] = src.steps || [], id = src.catalog && src.catalog.task, t = c.catalog.tasks.find(x => id ? x.id === id : x.steps[0] === a && x.steps[1] === b);
    return t ? { id: t.id, title: t.title, goal: t.goal, steps: t.steps, requires: t.requires || [], prerequisites: t.prerequisites || [], catalog_revision: c.catalog.revision } : null; } catch (e) { return null; }
}
function materialize(I, src) {
  const recDir = PATHS.recordings('guides', src.recording, '_internal');
  if (!fs.existsSync(path.join(recDir, 'flow.json'))) throw new Error('the guide\'s recorded source is missing: no _internal/recording.json, and recordings/guides/' + src.recording + ' is not available (restore it: factory.js recording restore ' + src.recording + ')');
  const recFlow = readJSON(path.join(recDir, 'flow.json')), recMan = readJSON(path.join(recDir, 'captures-manifest.json'));
  const [from, to] = src.steps || [];
  if (!(from >= 1 && to >= from && to <= recFlow.steps.length)) throw new Error('source.json: steps [' + from + ', ' + to + '] outside the recording (1–' + recFlow.steps.length + ')');
  const steps = recFlow.steps.slice(from - 1, to), nodes = [...new Set(steps.map(s => s.node_key))];
  const SD = path.join(I, 'screens'); fs.rmSync(SD, { recursive: true, force: true });
  require('../capture/store.js').save(SD, nodes, { previews: path.join(recDir, 'previews') });
  const slice = { schema_name: 'guide-recording', schema_version: '1', recording: src.recording, steps: [from, to], total_steps: recFlow.steps.length,
    source_fingerprint: recFlow.source_fingerprint || null, task: catalogSnapshot(src), flow: { ...recFlow, steps }, manifest: { ...recMan, captures: recMan.captures.filter(c => nodes.includes(c.node_key)) } };
  fs.writeFileSync(path.join(I, 'recording.json'), JSON.stringify(slice));
  return slice;
}
function loadSource(dir, opts = {}) {
  const I = path.join(dir, '_internal'), src = readJSON(path.join(I, 'source.json'));
  if (src.schema_name !== 'guide-source') throw new Error('source.json: schema_name must be "guide-source"');
  const notice = checkCatalogPin(dir, src, opts);
  const RF = path.join(I, 'recording.json');
  let rec = fs.existsSync(RF) ? readJSON(RF) : null;
  const same = rec && rec.recording === src.recording && rec.steps[0] === (src.steps || [])[0] && rec.steps[1] === (src.steps || [])[1] && fs.existsSync(path.join(I, 'screens', 'screens.json'));
  if (!same || opts.updateSource && fs.existsSync(PATHS.recordings('guides', src.recording, '_internal', 'flow.json'))) rec = materialize(I, src);
  const [from, to] = rec.steps, steps = rec.flow.steps, recFlow = rec.flow, recMan = rec.manifest;
  // F1: the business world of the recording applies to every reference made from it: the first business (non-private)
  // map becomes world ⊕ reference (its own entries override the world's for the same recorded string; m.own keeps them)
  const maps = (src.maps || []).map(m => ({ ...m, map: fs.existsSync(path.join(I, m.file)) ? readJSON(path.join(I, m.file)) : null }));
  const WD = require('./world.js'), world = WD.load(src.recording), bm = maps.find(m => !m.private);
  if (world) { if (bm) { bm.own = bm.map || {}; bm.map = WD.effective(world, bm.own); } else maps.push({ file: 'world.json', world: true, own: {}, map: WD.effective(world, {}) }); }
  return { dir, I, src, notice, rec, world, storeDir: path.join(I, 'screens'), recFlow, recMan, from, to, steps, nodes: [...new Set(steps.map(s => s.node_key))], maps, flowId: recFlow.id + '-t' + (from - 1) + '-' + (to - 1) };
}
const privateNames = ctx => ctx.maps.filter(m => m.private && m.map).flatMap(m => (m.map.entities || []).map(e => e.from)).filter(s => s && s.length > 2);

// ---- the task's screens (temporary folder; derived screens cached by content in .cache/guide-screens/) ----
function screens(ctx, out, stage) {
  const use = ctx.maps.filter(m => stage === 'final' || m.private);
  const missing = use.filter(m => !m.map).map(m => m.file);
  if (missing.length) throw new Error('missing content map: ' + missing.join(', ') + ' (write it, or remove it from source.json "maps")');
  const S = path.join(out, '_internal'); fs.mkdirSync(path.join(S, 'previews'), { recursive: true });
  fs.writeFileSync(path.join(S, 'flow.json'), JSON.stringify({ ...ctx.recFlow, id: ctx.flowId, steps: ctx.steps.map((s, k) => ({ ...s, order: k })), sliced_from: { recording: ctx.src.recording, steps: [ctx.from, ctx.to] } }, null, 1));
  fs.writeFileSync(path.join(S, 'captures-manifest.json'), JSON.stringify({ ...ctx.recMan, captures: ctx.recMan.captures.filter(c => ctx.nodes.includes(c.node_key)) }, null, 1));
  const CACHE = PATHS.cache('guide-screens'), mapKey = sha(JSON.stringify(use.map(m => ({ file: m.file, private: !!m.private, map: m.map }))) + SCREENS_VERSION);   // source stage (the final stage keys per screen)
  fs.mkdirSync(CACHE, { recursive: true });
  const hits = {}, problems = [];
  const add = h => Object.entries(h).forEach(([k, v]) => { hits[k] = (hits[k] || 0) + v; });
  // F1: screens are personalized as packed skeletons (stylesheets and embedded images stay content-addressed parts of
  // the reference's screen store; personalization never reads or changes them) and written as skeleton previews whose
  // parts resolve through _internal/parts.json. Cached results are skeletons too (KB instead of MB per screen).
  const ST = require('../capture/store.js'), store = ST.open(ctx.storeDir), CA = require('../cache.js');
  ST.linkPreviews(path.join(S, 'previews'), [ctx.storeDir]);
  for (const n of ctx.nodes) {
    if (!store.has(n)) throw new Error('recorded screen missing from the reference\'s screen store: ' + n);
    const skel = store.skeleton(n), packed = ST.isSkeleton(skel), body = packed ? skel.slice(ST.HEAD.length) : skel;
    const sSha = store.sha(n), occ = stage === 'final' ? screenOccurs(use, n, () => body, path.join(CACHE, 'occurs-' + sha(sSha + TEXT_ENGINE) + '.json')) : null;
    const key = stage === 'final' ? finalScreenKey(use, n, sSha, occ) : sha(mapKey + sSha), cached = path.join(CACHE, key + '.html'), meta = path.join(CACHE, key + '.json');
    if (fs.existsSync(cached) && fs.existsSync(meta)) { CA.touch(cached); CA.touch(meta); }
    else {
      const own = {}, ownProblems = [];
      let html = body;
      for (const m of use) {
        // F1: compile only the entries that can occur on this screen (occurrence is necessary for any replacement; the
        // same test as the cache key), so a large world costs little per screen
        const mm = occ && !m.private ? { ...m.map, entities: (m.map.entities || []).filter(e => !e.from || occ(e.from)) } : m.map;
        const r = T.personalize(html, T.compile(mm, n), n);
        r.hits.forEach(h => { const k = m.private ? 'private data' : h.email ? '[e-mail]' : h.entity || '#' + h.element; own[k] = (own[k] || 0) + 1; });
        ownProblems.push(...r.problems); html = r.html;
        // private data can also sit in hidden test attributes (data-testid, …): same replacements, data-* values only
        if (m.private) { const ents = (m.map.entities || []).filter(e => e.match !== 'exact').sort((a, b) => b.from.length - a.from.length);
          html = html.replace(/(\sdata-(?!capture-id)[\w-]+=")([^"]*)"/g, (x, a, v) => { let w = v; for (const e of ents) if (w.includes(e.from)) w = w.split(e.from).join(e.to); return a + w + '"'; }); }
      }
      fs.writeFileSync(cached, store.file(n, ST.gz(packed ? ST.HEAD + html : html)));
      fs.writeFileSync(meta, JSON.stringify({ hits: own, problems: ownProblems }));
    }
    const c = readJSON(meta); add(c.hits); problems.push(...c.problems);
    fs.copyFileSync(cached, path.join(S, 'previews', n + '.html'));
  }
  return { dir: out, hits, problems };
}
// C3: a learner screen's cache key holds only what can change that screen:
// - the map entries that apply to it: an entity listing the screen; an entity without a screen list only when its text
//   can occur there (in the decoded screen, or in a replacement output of any map, since maps chain); its element
//   texts; the e-mail setting;
// - a private map's entities in full (its data-attribute replacement ignores screen lists);
// - the screen's bytes, the derivation version and the text engine's own source (any change to customer/text.js
//   re-derives every learner screen).
// Occurrence is a necessary condition for any replacement (exact or whole-word, on decoded text and attribute values),
// so leaving out an entry whose text occurs nowhere cannot change the result. Without an occurrence test every
// unscoped entry counts. The source stage keeps its whole-map key: its bytes feed the pinned evidence.
const TEXT_ENGINE = sha(fs.readFileSync(require.resolve('../customer/text.js'), 'utf8'));
// occurs(text): can this text occur on the screen? True when it is in a replacement output of any map (maps chain) or
// in the decoded screen. Screen results are memoized per screen bytes and text engine (memoFile), so the screen is only
// decoded for a text it has not been asked about before.
function screenOccurs(use, node, getHtml, memoFile) {
  const outs = [];
  for (const m of use) { const map = m.map || {}; if (map.email) outs.push(map.email);
    for (const e of map.entities || []) if (e.to !== undefined) outs.push(String(e.to));
    for (const e of map.elements || []) if (e.node_key === node) outs.push(String(e.to !== undefined ? e.to : ''), String(e.text || '')); }
  const out = outs.join(String.fromCharCode(10)), own = Object.prototype.hasOwnProperty;
  let memo = Object.create(null), dirty = false, text = null;
  if (memoFile && fs.existsSync(memoFile)) try { Object.assign(memo, JSON.parse(fs.readFileSync(memoFile, 'utf8'))); } catch (e) { memo = Object.create(null); }
  // a long value may be shown truncated (text.js truncOf): its first 24 characters are what must occur (F1)
  const occurs = from0 => {
    const long = from0.length >= 40, from = long ? from0.slice(0, 24) : from0, mk = long ? '~' + from : from;
    if (out.includes(from)) return true;
    if (own.call(memo, mk)) return memo[mk] === 1;
    if (text === null) { const h = getHtml(); text = T.decode(h) + String.fromCharCode(10) + h; }
    const r = text.includes(from); memo[mk] = r ? 1 : 0; dirty = true; return r;
  };
  occurs.save = () => { if (dirty && memoFile) { fs.writeFileSync(memoFile, JSON.stringify(memo)); dirty = false; } };
  return occurs;
}
function screenMapPart(m, node, occurs) {
  const map = m.map || {}, can = e => !occurs || !e.from || occurs(e.from);
  return { file: m.file, private: !!m.private, email: map.email || null,
    entities: m.private ? (map.entities || []) : (map.entities || []).filter(e => e.screens ? e.screens.includes(node) : can(e)),
    elements: (map.elements || []).filter(e => e.node_key === node) };
}
// occurs: screenOccurs(...) of this screen, or omitted (every unscoped entry counts)
const finalScreenKey = (use, node, screenSha, occurs) => { const k = sha('final|' + SCREENS_VERSION + '|' + TEXT_ENGINE + '|' + screenSha + '|' + JSON.stringify(use.map(m => screenMapPart(m, node, occurs)))); if (occurs && occurs.save) occurs.save(); return k; };
const screenHtml = (dir, node) => T.readCapture(path.join(dir, '_internal', 'previews', node + '.html')).html;

// identity of a screens folder (sliced flow, manifest and every screen file): the input of evidence and signals
function screensKey(dir) {
  const S = path.join(dir, '_internal'), P = path.join(S, 'previews');
  return MEMO.key('screens', ['flow.json', 'captures-manifest.json'].map(f => MEMO.fileHash(path.join(S, f))), fs.readdirSync(P).sort().map(f => [f, MEMO.fileHash(path.join(P, f))]));
}
// ---- evidence of the source screens: reused while its fingerprint matches ----
// W1 E3: extract.js (a child process that re-reads and re-hashes every screen) runs only when these source screens and
// this engine have not produced the pinned evidence before (memo: screens → the fingerprint extract.js arrived at).
function evidence(ctx, tmp, srcDir) {
  const EV = path.join(ctx.I, 'evidence'), probe = path.join(tmp, 'evidence');
  fs.mkdirSync(probe, { recursive: true });
  const pinned = fs.existsSync(path.join(EV, 'evidence.json'));
  if (pinned) for (const f of ['evidence.json', 'evidence.md']) if (fs.existsSync(path.join(EV, f))) fs.copyFileSync(path.join(EV, f), path.join(probe, f));
  const k = MEMO.key('guide-evidence', screensKey(srcDir), 'blind');
  if (pinned) {
    const ev = readJSON(path.join(probe, 'evidence.json')), m = MEMO.get('evidence', k);
    if (m && m.evidence_fingerprint === ev.evidence_fingerprint) return { ev, fresh: false, probe, EV, reused: true };
  }
  const out = run('intel/extract.js', ['--input', srcDir, '--output', probe, '--blind', '--content-id']);
  const ev = readJSON(path.join(probe, 'evidence.json'));
  MEMO.put('evidence', k, { evidence_fingerprint: ev.evidence_fingerprint });
  return { ev, fresh: !/up to date/.test(out), probe, EV };
}
// keep the new evidence as the guide's pinned evidence (first brief, or an explicit --update-source)
function pinEvidence(ctx, E) {
  fs.mkdirSync(E.EV, { recursive: true });
  for (const f of ['evidence.json', 'evidence.md']) if (fs.existsSync(path.join(E.probe, f))) fs.copyFileSync(path.join(E.probe, f), path.join(E.EV, f));
  ctx.src.evidence_fingerprint = E.ev.evidence_fingerprint;
  fs.writeFileSync(path.join(ctx.I, 'source.json'), JSON.stringify(ctx.src, null, 2) + '\n');
}

// ---- signals per visit (source screens) ----
// W1 E3: signals depend only on the source screens and the evidence: memoized (engine fingerprint in the key)
async function signals(ctx, ev, srcDir) {
  const k = MEMO.key('guide-signals', screensKey(srcDir), ev.evidence_fingerprint), m = MEMO.get('signals', k);
  if (m) return m;
  const r = await signalsNow(ctx, ev, srcDir);
  MEMO.put('signals', k, r);
  return JSON.parse(JSON.stringify(r));   // the same shape a memo hit returns
}
async function signalsNow(ctx, ev, srcDir) {
  const V = ev.recorded_sequence.length, scr = v => ev.screens.find(s => s.node_key === ev.recorded_sequence[v].node_key);
  const rec = v => (ctx.steps[v] && ctx.steps[v].selector && ctx.steps[v].selector.nv_id) ? String(ctx.steps[v].selector.nv_id) : null;
  const html = new Map(ctx.nodes.map(n => [n, screenHtml(srcDir, n)]));
  const jobs = [...Array(V).keys()].map(v => {
    const s = scr(v), t = ev.transitions[v];
    return { html: html.get(s.node_key), viewport: s.viewport, screen: true, text: true, ids: [rec(v), ...(t ? t.candidates.map(c => c.id) : []), ...T.entered(html.get(s.node_key)).map(e => e.id)].filter(Boolean) };   // field values: is each input rendered visibly?
  });
  const scans = await A.analyze(jobs);
  const out = [];
  for (let v = 0; v < V; v++) {
    const s = scr(v), nx = v + 1 < V ? scr(v + 1) : null, t = ev.transitions[v], r = rec(v), a = scans[v];
    const anc = r ? a.anchors[r] : null, sug = r ? A.suggest(anc) : null;
    const item = r && s.items.find(i => i.id === r);
    const cand = t ? t.candidates.find(c => c.evidence.includes('recorded-anchor')) : null;
    const entNow = T.entered(html.get(s.node_key)), entNext = nx ? T.entered(html.get(nx.node_key)) : [];
    // values the learner enters or chooses: changed fields of the same page after a recorded interaction (not page
    // numbers, not the defaults a newly opened form shows)
    // a search box counts only when the recorded interaction is on it (otherwise it is a restored earlier search);
    // a value still being typed counts as the value its field shows when typing ends on the same page
    const onField = e => e.id && [r, anc && anc.control && anc.control.id].includes(e.id);
    const typedEnd = e => { let val = e.value;
      for (let w = v + 2; w < V; w++) { const sw = scr(w); if (sw.url_path !== s.url_path) break; const f = T.entered(html.get(sw.node_key)).find(x => x.id === e.id && x.field === e.field); if (!f) break; if (f.value.length > val.length && f.value.startsWith(val)) val = f.value; else if (f.value !== val) break; }
      return val === e.value ? e : { ...e, value: val, typing: e.value }; };
    // learner input, not screen state (C2.3): the field was already on this screen (or the interaction is on it), its
    // value changed, and the value is visible on the rendered next screen. A field that first appears with a value
    // shows restored or default state (an earlier search, a prefilled form), and a hidden input is no evidence.
    const cur = html.get(s.node_key), attrOf = f => ['aria-label', 'placeholder', 'name'].some(a => cur.includes(a + '="' + f + '"'));
    const hadField = e => onField(e) || (e.id && cur.includes('data-capture-id="' + e.id + '"')) || (e.field && attrOf(e.field));
    const shownNext = e => { const an = e.id && scans[v + 1] && (scans[v + 1].anchors || {})[e.id]; return an ? !!(an.found && an.visible) : true; };
    const entered = !r || (nx && nx.url_path !== s.url_path) ? [] : entNext.filter(e => (e.kind !== 'search query' || onField(e)) && !/\bpage\b/i.test(e.field) && !entNow.some(x => x.field === e.field && x.value === e.value) && hadField(e) && shownNext(e)).map(typedEnd);
    const labels = new Set(s.items.map(i => i.label));
    const newText = nx ? nx.items.filter(i => /^(text|value)$/.test(i.kind) && !/^(header|nav)$/.test(i.region || '') && i.label && i.label.length >= 3 && i.label.length <= 160 && !labels.has(i.label)).map(i => i.label).slice(0, 4) : [];
    // selections without a recorded click: an element of the previous screen (same page) that became selected
    const pv = v ? scr(v - 1) : null, pa = v ? (scans[v - 1].anchors[rec(v - 1)] || {}) : {};
    const prevSel = new Set(v ? (scans[v - 1].selected || []).map(x => x.label) : []), prevLabels = new Set(pv ? pv.items.map(i => i.label) : []);
    const selectedNew = !pv || pv.url_path !== s.url_path ? [] : (a.selected || []).filter(x => x.label && prevLabels.has(x.label) && !prevSel.has(x.label) && x.id !== r && ![pa.label, pa.control && pa.control.label].includes(x.label));
    const dialog = { now: s.dialog || null, next: nx ? nx.dialog || null : null };
    // a preselected choice before a confirming interaction (Create, Select, OK): the screen shows an option as
    // selected and the recorded click confirms it. The default is not necessarily the task's choice, so the author
    // decides whether the learner selects it explicitly.
    const confirms = anc && (anc.tag === 'button' || anc.role === 'button') && nx && (nx.url_path !== s.url_path || dialog.next !== dialog.now);
    const itemOf = id => s.items.find(i => i.id === id) || {};
    // chosen by an earlier recorded interaction of this page (its label is part of the option), or a view tab
    const chosenBefore = x => out.slice(-4).some(o => o.url === s.url_path && o.recorded && o.recorded.label.length >= 3 && norm(x.label).includes(norm(o.recorded.label)));
    const preselected = !confirms ? [] : (a.selected || []).filter(x => x.id !== r && x.state.some(t => /^(selected|checked)$|class:.*(selected|checked)/.test(t)) &&
      !/^(header|nav|tabs)$/.test(itemOf(x.id).region || '') && itemOf(x.id).kind !== 'tab' && x.role !== 'tab' && ![pa.label, pa.control && pa.control.label].includes(x.label) && !chosenBefore(x)).map(x => ({ id: x.id, tag: x.tag, label: x.label, state: x.state }));
    // settled state: no recorded interaction, the same page and dialog state as the previous visit, the value entered
    // there now shown, and the previous visit's recorded control still visible. A typed value has no click, so the
    // recording attached the next click to the screen captured before the value appears: that interaction is shown here.
    // capture ids are renumbered per capture: the control is matched by kind, label and box (common.js twinOn)
    const pr = v ? out[v - 1] : null, pc = pr && pr.recorded ? CM.twinOn(scr(v - 1), (pr.suggest && pr.suggest.target) || pr.recorded.id, s) : null;
    const settled = !r && v < V - 1 && pr && pr.recorded && pr.entered.length && pr.url === s.url_path && pr.dialog.now === dialog.now && pr.dialog.next === dialog.now && pc
      ? { from: v - 1, recorded: pr.recorded.id, target: pc } : null;
    let hint = 'action', why = '';
    if (v === V - 1) { hint = 'result'; why = 'last screen of the task'; }
    else if (settled) { hint = 'settled'; why = 'no recorded interaction: shows the value entered on visit ' + (v - 1) + ' (' + pr.entered.map(e => e.field + ' = "' + e.value.slice(0, 40) + '"').join('; ') + ') with the control of its recorded interaction still on screen (#' + pc + ' here): put that learner action here, after the entry (GUIDING.md 1.3)'; }
    else if (!r) { hint = 'transition'; why = v && rec(v - 1) ? 'no recorded interaction: the screen is still loading after the interaction of visit ' + (v - 1) : 'no recorded interaction'; }
    else if (!anc || !anc.found || !(anc.visible || (anc.control && anc.control.visible))) { hint = 'transition'; why = 'the recorded element is not visible'; }
    else if (!anc.control && !anc.editable && !/^(input|textarea|select)$/.test(anc.tag) && !entered.length && item && /^(element|section|table|text|heading)$/.test(item.kind)) { hint = 'transition?'; why = 'the recorded element is not a control (' + item.kind + ' "' + (item.label || '').slice(0, 30) + '")'; }
    const inferred = [];
    if (!r && !(v && rec(v - 1)) && dialog.next && dialog.next !== dialog.now) inferred.push('the dialog "' + dialog.next + '" opens on the next screen without a recorded click');
    for (const x of selectedNew) inferred.push('"' + x.label + '" (#' + x.id + ') is selected on this screen without a recorded click');
    out.push({ visit: v, node: s.node_key, name: s.name, url: s.url_path, dialog, breadcrumb: s.breadcrumb, url_change: !!(nx && nx.url_path !== s.url_path),
      recorded: r ? { id: r, label: (anc && (anc.label || (anc.field && anc.field.label))) || (cand && cand.label) || '', kind: item ? item.kind : (anc ? anc.tag : null), candidate: cand ? cand.id : null } : null,
      anchor: anc, suggest: sug, entered, newText, selectedNew, preselected, hint, why, inferred, settled, sections: a.sections || [], text: a.text || '' });
  }
  // group candidates: runs of actions on one page, split by navigation; dialogs inside a run are subtasks
  const groups = []; let run0 = null;
  for (const x of out) {
    if (x.hint === 'action') { if (!run0) run0 = { from: x.visit, url: x.url }; run0.to = x.visit; }
    if (x.hint !== 'action' && x.hint !== 'transition?' || x.url_change) { if (run0 && run0.to > run0.from) groups.push(run0); run0 = null; }
  }
  if (run0 && run0.to > run0.from) groups.push(run0);
  const dialogs = []; let d0 = null;
  out.forEach(x => { if (x.dialog.now && (!d0 || d0.title !== x.dialog.now)) { if (d0) dialogs.push(d0); d0 = { title: x.dialog.now, from: x.visit, to: x.visit }; } else if (x.dialog.now && d0) d0.to = x.visit; else if (!x.dialog.now && d0) { dialogs.push(d0); d0 = null; } });
  if (d0) dialogs.push(d0);
  return { visits: out, runs: groups, dialogs };
}

// ---- the business world of the recording (references/worlds/<recording>/world.json; factory/intel/world.js) ----
const world = ctx => ctx.world || null;
// shared inputs of a reference build (validation stamp): its business world and its product's concepts
const sharedInputs = ctx => { const WD = require('./world.js'), C = require('./concepts.js'), w = ctx.world; return [WD.file(ctx.src.recording), ...(w && w.product ? [C.file(w.product)] : [])]; };
// visible strings (elements of text, not attributes) of one screen, whitespace-normalised
const scr0 = (ev, n) => ev.screens.find(s => s.node_key === n) || {};
const textStrings = html => T.strings(html).filter(e => e.kinds.has('text')).map(e => e.text);
// a screen file of a screens folder: its identity (bytes) and, memoized by it, its visible strings (W1 E3: the learner
// screens are content-addressed derived files, so an unchanged screen is never decompressed or walked again)
const screenFile = (dir, n) => path.join(dir, '_internal', 'previews', n + '.html');
function screenStrings(dir, n) {
  const k = MEMO.key('text-strings', MEMO.fileHash(screenFile(dir, n))), m = MEMO.get('text-strings', k);
  if (m) return m;
  const r = textStrings(screenHtml(dir, n)); MEMO.put('text-strings', k, r); return r;
}
// a label the evidence shows as a native control: tab, navigation, button outside tables, or a heading of header/navigation
// conservative: tabs, navigation, and buttons of tab/navigation regions that recur on three or more screens are always
// native (buttons elsewhere can be user, organization or asset names). A heading of the header or navigation region is
// native unless the recording world or a content choice classifies the same string as a recorded business value
// (`business`: normalised strings; e.g. the name of an open asset in the page header and its breadcrumb). The region
// alone does not make a recorded asset name a product label; tabs and navigation stay protected whatever the maps say.
const nativeLabels = (ev, business = new Set()) => {
  const set = new Set(), n = new Map(), heads = new Set();
  for (const sc of ev.screens) { const here = new Set(); for (const i of sc.items) if (i.label) {
    if (/^(tab|nav)$/.test(i.kind)) set.add(norm(i.label));
    else if (i.kind === 'heading' && /^(header|nav|tabs)$/.test(i.region || '')) heads.add(norm(i.label));
    else if (i.kind === 'button' && /^(tabs|nav)$/.test(i.region || '')) here.add(norm(i.label)); }
    for (const l of here) n.set(l, (n.get(l) || 0) + 1); }
  for (const [l, c] of n) if (c >= 3) set.add(l);
  for (const l of heads) if (!business.has(l)) set.add(l);
  return set; };
// recorded business values the world and the guide's choices name (they override the header-heading rule above)
const businessValues = (W0, guide) => new Set([...(W0 ? W0.entities.filter(e => norm(e.from) !== norm(e.to)).map(e => e.from) : []),
  ...((guide && guide.content_choices) || []).filter(c => !kept(c)).flatMap(c => partsOf(String(c.recorded || '')))].filter(s => s && String(s).length >= 3).map(norm));
// text without vowel/consonant structure: keyboard mash, placeholders ("nb", "hgjhgj", "aaaa")
const looksMash = t => /^[a-z]{2,}$/i.test(t) && t !== t.toUpperCase() && !(t.length <= 3 && /^[A-Z]/.test(t)) && (!/[aeiouy]/i.test(t) || /(.)\1{3,}/i.test(t) || /[^aeiouy]{6,}/i.test(t));

// ---- the authoring brief (AI input; compact) ----
function brief(ctx, ev, sig, srcDir) {
  const V = sig.visits, L = [];
  const box = b => b ? b.w + '×' + b.h + ' at ' + b.x + ',' + b.y : '';
  L.push('# Guide authoring brief: ' + path.basename(ctx.dir), '',
    'Recording `' + ctx.src.recording + '`, steps ' + ctx.from + '–' + ctx.to + ' → visits 0–' + (V.length - 1) + '. Evidence `' + ev.evidence_fingerprint + '` (blind: no recorded titles or narration).',
    'Screens show the **recorded values**; private data is already replaced (' + (privateNames(ctx).length ? 'never name a person or organization' : 'no private map') + '). Follow factory/intel/GUIDING.md.',
    'Detail of any visit: `factory/intel/guide.js` signals are below; the full item list per screen is in `' + path.relative(process.cwd(), path.join(ctx.I, 'evidence', 'evidence.md')) + '` (read only the visits you need).', '',
    '## Outline (one line per visit)', '', '| visit | screen · dialog | recorded interaction | hint | change to the next screen | node key |', '|---|---|---|---|---|---|');
  for (const x of V) L.push('| ' + x.visit + ' | ' + (x.name || '').slice(0, 30) + (x.dialog.now ? ' · ' + x.dialog.now : '') + ' | ' + (x.recorded ? '#' + x.recorded.id + ' ' + (x.recorded.kind || '') + ' "' + x.recorded.label.slice(0, 34) + '"' : '—') + ' | ' + x.hint + ' | ' +
    [x.url_change ? 'navigates' : '', x.dialog.next !== x.dialog.now ? (x.dialog.next ? 'opens "' + x.dialog.next + '"' : 'closes the dialog') : '', ...x.entered.map(e => e.field + ' = "' + e.value.slice(0, 40) + '"')].filter(Boolean).join('; ') + ' | ' + x.node + ' |');
  L.push('', '## Candidates (proposals only; you decide by learning objective)', '');
  for (const g of sig.runs) L.push('- Actions on one page without navigation: visits ' + g.from + '–' + g.to + ' (' + g.url + ')');
  for (const d of sig.dialogs) L.push('- Dialog "' + d.title + '": visits ' + d.from + '–' + d.to);
  for (const x of V.filter(x => x.hint === 'settled')) L.push('- Settled state: visit ' + x.visit + ' (' + x.why + ')');
  for (const x of V.filter(x => !/^(action|result|settled)$/.test(x.hint))) L.push('- Possible transition: visit ' + x.visit + ' (' + x.why + ')');
  for (const x of V) for (const i of x.inferred) L.push('- Possible missing action on visit ' + x.visit + ': ' + i);
  for (const x of V) for (const c of x.preselected) L.push('- Preselected choice on visit ' + x.visit + ': "' + c.label.slice(0, 60) + '" (#' + c.id + ') is selected before the confirming "' + x.recorded.label + '": if it is the task\'s choice, make it an explicit learner action (GUIDING.md 1.4)');
  const W0 = world(ctx);
  L.push('', '## Business world of the recording (applied automatically to this reference; never copy it)', '',
    'Every build applies `' + path.relative(process.cwd(), require('./world.js').file(ctx.src.recording)) + '`. Your content-map.json holds only this task\'s values (typed values, element texts, scoped entries); an entry for the same recorded string overrides the world. A string the world lacks is added to the world (SAMPLE-CONTENT.md), not to this reference.', '');
  if (!W0 || !(W0.entities.length || W0.keep.length)) L.push('- none: write the business world first (factory/intel/world.js --recording ' + ctx.src.recording + ')');
  else {
    for (const e of W0.entities.slice(0, 80)) L.push('- "' + String(e.from).slice(0, 70) + '" → "' + String(e.to).slice(0, 70) + '"' + (e.kind ? ' [' + e.kind + ']' : '') + (e.asset ? ' (' + e.asset + ')' : ''));
    if (W0.entities.length > 80) L.push('- … ' + (W0.entities.length - 80) + ' more entries in ' + path.relative(process.cwd(), W0.file));
    if (W0.keep.length) L.push('', 'Kept deliberately (keep list): ' + W0.keep.slice(0, 40).map(k => '"' + String(k.text).slice(0, 50) + '"' + (k.class ? ' [' + k.class + ']' : '')).join(', '));
  }
  // F1: shared product concepts (references/knowledge/<product>/concepts.json; PRODUCT-DOCS.md 5): reuse, look up only what is missing
  const CN = require('./concepts.js'), cl = W0 && W0.product ? CN.brief(W0.product) : [];
  L.push('', '## Product concepts (shared, cited; ' + (W0 && W0.product ? '`' + path.relative(process.cwd(), CN.file(W0.product)) + '`' : 'no product named by the world') + ')', '', ...(cl.length ? cl.slice(0, 40) : ['- none retained yet: add the concepts this task needs (PRODUCT-DOCS.md 5)']));
  if (srcDir) {
    // business content on these screens: visible strings not mapped by the world, not kept, not native controls; once, at its first screen
    // (keep lists count item by item, and the product concepts' native labels are product labels; F1)
    const mapped = (W0 ? W0.entities.map(e => norm(e.from)) : []), kept0 = (W0 ? W0.keep.flatMap(require('./world.js').keepTexts).map(norm) : []), nat = new Set([...nativeLabels(ev, businessValues(W0)), ...(W0 && W0.product ? CN.native(W0.product) : [])]), seen = new Set(), by = [];
    const nodes = [...new Set(V.map(x => x.node))], vis = n => V.filter(x => x.node === n).map(x => x.visit);
    const freq = new Map(); for (const n of nodes) for (const t of new Set(textStrings(screenHtml(srcDir, n)))) freq.set(t, (freq.get(t) || 0) + 1);
    for (const n of nodes) {
      const list = []; for (const t of textStrings(screenHtml(srcDir, n))) { const k = norm(t);
        if (seen.has(k) || nat.has(k) || mapped.some(m => k.includes(m)) || kept0.includes(k) || (nodes.length > 2 && freq.get(t) > nodes.length / 2) || t.length > 120) continue; seen.add(k); list.push(t); }
      if (list.length) by.push({ n, list });
    }
    L.push('', '## Business content on these screens (visible, not mapped by the world; assess every item, not only touched fields)', '');
    if (!by.length) L.push('- none');
    // compact: per screen the 20 most likely business values first (placeholder-looking text, names and phrases), the rest
    // summarised by group with counts; nothing is dropped silently
    const group = t => /^[\d\s.,:/%()+-]+$/.test(t) || /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}$/.test(t) ? 'numbers or dates'
      : /^[A-Z0-9_.:/#-]{3,}$/.test(t) || /_/.test(t) || /^[\w-]*\d[\w-]*$/.test(t) ? 'technical identifiers' : 'text';
    const rank = t => looksMash(t) ? 0 : group(t) !== 'text' ? 4 : /\s/.test(t) && /[a-z]/.test(t) ? 1 : 2;
    let left = 150;
    for (const b of by) {
      const sorted = b.list.map((t, k) => ({ t, k, r: rank(t) })).sort((p, q) => p.r - q.r || p.k - q.k).map(o => o.t);
      const part = left > 0 ? sorted.slice(0, Math.min(20, left)) : []; left -= part.length;
      const rest = sorted.slice(part.length), g = {}; for (const t of rest) g[group(t)] = (g[group(t)] || 0) + 1;
      const sum = rest.length ? (part.length ? ' | … +' : 'not listed (brief cap): ') + rest.length + ' (' + Object.entries(g).map(([k, n]) => n + ' ' + (k === 'text' ? 'other text' : k)).join(', ') + '; full list: evidence.md)' : '';
      L.push('- visit(s) ' + vis(b.n).join(',') + ' · ' + (scr0(ev, b.n).name || '').slice(0, 30) + ': ' + part.map(t => '"' + t.slice(0, 60) + '"').join(' | ') + sum); }
  }
  L.push('', '## Visits', '');
  for (const x of V) {
    L.push('### Visit ' + x.visit + ' · ' + (x.name || '') + ' · ' + x.url + (x.dialog.now ? ' · dialog "' + x.dialog.now + '"' : '') + (x.breadcrumb.length ? ' · breadcrumb ' + x.breadcrumb.join(' / ') : ''));
    if (x.recorded) {
      const a = x.anchor || {};
      L.push('- Recorded interaction: #' + x.recorded.id + ' <' + (a.tag || '?') + (a.role ? ' role=' + a.role : '') + '> "' + (a.label || '') + '" ' + box(a.box) + (a.state && a.state.length ? ' [' + a.state.join(', ') + ']' : ''));
      if (a.control) L.push('  - inside the control #' + a.control.id + ' <' + a.control.tag + '> "' + a.control.label + '" ' + box(a.control.box));
      if (a.field) L.push('  - field row #' + a.field.id + ' "' + a.field.label + '" ' + box(a.field.box));
      if (a.list) L.push('  - open list #' + a.list.id + ' (' + a.list.options.length + ' options): ' + a.list.options.map(o => '#' + o.id + ' "' + o.label + '"' + (o.id === (a.control || a).id ? ' (recorded)' : '') + (o.state.length ? ' [' + o.state.join(',') + ']' : '')).join(', '));
      if (x.suggest) L.push('  - suggested target #' + x.suggest.target + ', region #' + x.suggest.focus + (x.suggest.why ? ' (' + x.suggest.why + ')' : ''));
      if (a.chain && a.chain.length) L.push('  - enclosing components: ' + a.chain.slice(1, 5).map(c => '#' + c.id + ' <' + c.tag + '> ' + c.box.w + '×' + c.box.h + ' "' + c.text.slice(0, 40) + '"').join(' › '));
    } else L.push('- No recorded interaction.');
    if (x.hint !== 'action') L.push('- Hint: ' + x.hint + (x.why ? ' (' + x.why + ')' : ''));
    for (const e of x.entered) L.push('- Entered (seen on the next screen): ' + e.field + ' = "' + e.value + '"' + (e.typing ? ' (the next screen still shows it being typed: "' + e.typing + '")' : ''));
    if (x.newText.length) L.push('- New text on the next screen: ' + x.newText.map(t => '"' + t.slice(0, 90) + '"').join(', '));
    for (const i of x.inferred) L.push('- Possible missing action: ' + i);
    for (const c of x.preselected) L.push('- Preselected choice: #' + c.id + ' <' + c.tag + '> "' + c.label + '" [' + c.state.join(', ') + '] before the confirming #' + x.recorded.id);
    if (x.hint === 'result' || x.dialog.now === null && x.visit === V.length - 1) L.push('- Sections (review regions): ' + x.sections.map(s => '#' + s.id + ' "' + s.label + '" ' + s.box.w + '×' + s.box.h).join(', '));
    L.push('');
  }
  return L.join('\n');
}

// ---- what the learner sees on a screen (runs in the page; self-contained) ----
// every displayed string: text of visible elements, visible field values (or their placeholder), selected options and
// tooltips; hidden markup (display:none, visibility:hidden, aria-only names, data attributes) is not displayed. Per
// requested capture id also its tooltip, its own visible text, the nearest visible label and its pop-up semantics.
function displayScan(arg) {
  const out = [], seen = new Set(), names = {};
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0; };
  const cid = e => { for (let a = e; a; a = a.parentElement || (a.getRootNode && a.getRootNode().host) || null) if (a.getAttribute && a.getAttribute('data-capture-id')) return a.getAttribute('data-capture-id'); return null; };
  const clean = t => String(t || '').replace(/\s+/g, ' ').trim();
  const add = (t, k, e) => { t = clean(t); if (t.length < 2 || t.length > 300 || out.length > 6000) return; const key = k + '|' + cid(e) + '|' + t; if (seen.has(key)) return; seen.add(key); out.push({ t, k, id: cid(e) }); };
  const byId = new Map();
  (function walk(r) { for (const e of r.querySelectorAll('*')) {
    const id = e.getAttribute('data-capture-id'); if (id && !byId.has(id)) byId.set(id, e);
    if (e.shadowRoot) walk(e.shadowRoot);
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(e.tagName) || !vis(e)) continue;
    for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) add(n.textContent, 'text', e);
    if (/^(INPUT|TEXTAREA)$/.test(e.tagName) && !/^(hidden|password|checkbox|radio|submit|button|reset|range|color|file|image)$/i.test(e.type || '')) { if (e.value) add(e.value, 'value', e); else if (e.placeholder) add(e.placeholder, 'placeholder', e); }
    if (e.tagName === 'SELECT' && e.selectedOptions && e.selectedOptions[0]) add(e.selectedOptions[0].textContent, 'value', e);
    if (e.getAttribute('title')) add(e.getAttribute('title'), 'title', e);
  } })(document);
  for (const id of arg.ids || []) { const e = byId.get(String(id)); if (!e) continue;
    let near = '';
    for (let a = e.parentElement, k = 0; a && k < 3 && !near; a = a.parentElement, k++) { if (!vis(a)) continue; const t = clean(a.innerText).replace(clean(e.innerText), '').trim(); if (t && t.length <= 60) near = t; }
    names[id] = { title: clean(e.getAttribute('title') || (e.closest('[title]') || { getAttribute: () => '' }).getAttribute('title')), own: vis(e) ? clean(e.innerText).slice(0, 80) : '', near,
      popup: [e, e.parentElement, e.parentElement && e.parentElement.parentElement].some(p => p && ((p.getAttribute('aria-haspopup') && p.getAttribute('aria-haspopup') !== 'false') || p.hasAttribute('aria-expanded') || /^(combobox|listbox)$/.test(p.getAttribute('role') || '') || p.tagName === 'SELECT')) };   // the field or its toggle wrapper
  }
  return { strings: out, names };
}

// ---- validation of the learner layer ----
const ROLES = ['intro', 'action', 'review', 'transition', 'done'];
const CUSTOM_LABEL = /(^|[^a-z])cus([^a-z]|$)|custom/i, CUSTOM_QUALIFIER = /\b(custom|example|illustrative|differ|your organization|your environment)/i;
const PROCESS = /\b(recording|recorded|captured|capture|screenshot|this guide (selects|uses|chooses)[^.]*because)\b/i;
const INTERNAL = /\b(p\.\s?\d|id\s?\d{3,}|chunk|recorded action|recorded interaction|inferred|evidence|visit \d|capture id|#\d{2,})/i;
async function validate(ctx, { ev, sig, story, guide, flow, finalDir }) {
  const errs = [], warns = [], E = m => errs.push(m), W = m => warns.push(m);
  if (guide.schema_name !== 'guide') E('guide.json: schema_name must be "guide"');
  if (String(guide.schema_version) !== '2') E('guide.json: schema_version must be "2" (GUIDING.md)');
  if (guide.evidence_fingerprint !== ev.evidence_fingerprint) E('guide.json was written for other evidence (' + guide.evidence_fingerprint + ')');
  const sSteps = story.chapters.flatMap((c, ci) => c.steps.map(s => ({ ...s, ci, explain: CM.bare(s.explain) })));
  for (const k of Object.keys(guide.steps || {})) if (!sSteps.some(s => s.id === k)) E('guide.json: unknown step ' + k);
  const V = sig.visits, last = V.length - 1, nodeOf = v => V[v].node;
  const info = sSteps.map((s, i) => {
    const g = (guide.steps || {})[s.id] || {}, f = flow.steps[i];
    const role = g.role || (i === 0 && s.type === 'MODAL' ? 'intro' : i === sSteps.length - 1 && s.type === 'MODAL' ? 'done' : 'action');
    if (!ROLES.includes(role)) E(s.id + ': unknown role ' + role);
    const recorded = V[s.visit] && V[s.visit].recorded ? V[s.visit].recorded.id : null;
    const st = V[s.visit] && V[s.visit].settled, carried = st ? st.target : null;   // a settled visit shows the previous visit's interaction (its control on this screen)
    const click = role === 'action' ? (CM.bare(g.target) ? CM.bare(g.target) : g.no_click ? null : (V[s.visit] && V[s.visit].suggest && V[s.visit].suggest.target) || recorded || carried) : null;
    return { s, g, f, i, role, recorded, node: nodeOf(s.visit), click, focus: [CM.bare(g.focus) || (f.selector && f.selector.nv_id)].filter(Boolean).map(String) };
  });
  // measure on the learner's screens (final maps): targets, regions, labels, states and the visible text
  const want = new Map(), push = (n, id) => { if (id) (want.get(n) || want.set(n, new Set()).get(n)).add(String(id)); };
  for (const x of info) { push(x.node, x.click); x.focus.forEach(id => push(x.node, id)); push(x.node, x.s.explain); push(x.node, x.recorded); if (V[x.s.visit] && V[x.s.visit].settled) push(x.node, V[x.s.visit].settled.target); }
  for (const x of V) for (const e of x.entered) for (let w = Math.max(0, x.visit - 2); w <= x.visit; w++) push(nodeOf(w), e.id);   // entered fields: visible on the screens before the value appears (stale state)
  for (const x of V) for (const c of x.preselected || []) push(x.node, c.id);
  for (const c of guide.content_choices || []) { const x = info.find(y => y.s.id === c.step); if (x) { push(x.node, x.click); const L = (V[x.s.visit].anchor || {}).list; if (L) L.options.forEach(o => push(x.node, o.id)); } }
  const nodesAll = [...new Set(V.map(x => x.node))];
  const scr = n => ev.screens.find(s => s.node_key === n);
  // one render per screen: the anchor and text scans (as A.analyze) plus what the learner sees (displayScan)
  const idsOf = n => [...new Set([...(want.get(n) || [])].map(String))].sort();
  const fin = (await R.render(nodesAll.map(n => ({ html: () => screenHtml(finalDir, n), id: MEMO.fileHash(screenFile(finalDir, n)), viewport: scr(n).viewport,
    scans: { a: [A.anchorScan, { ids: idsOf(n), screen: true }], t: [A.textScan], d: [displayScan, { ids: idsOf(n) }] } })))).map(r => ({ ...r.a, text: r.t, display: r.d }));
  const M = new Map(nodesAll.map((n, k) => [n, fin[k]]));
  const an = (n, id) => (M.get(n).anchors || {})[id];
  const vpA = n => scr(n).viewport.width * scr(n).viewport.height;
  const related = (n, a, b) => { const A1 = an(n, a), B1 = an(n, b); if (!A1 || !B1 || !A1.found || !B1.found) return false;
    if (a === b || inside(A1.box, B1.box) || inside(B1.box, A1.box)) return true;
    if ((A1.control && A1.control.id === b) || (B1.control && B1.control.id === a)) return true;
    if ((A1.chain || []).slice(0, 3).some(c => c.id === b)) return true;   // e.g. the name cell of a chosen table row
    const L1 = B1.list || A1.list; return !!(L1 && L1.options.some(o => o.id === a || (A1.control && o.id === A1.control.id)) && L1.options.some(o => o.id === b || (B1.control && o.id === B1.control.id))); };

  // 1. targets and regions: on screen, visible, reachable, precise; instruction and target agree
  const values = new Set((guide.content_choices || []).flatMap(c => partsOf(chosenOf(c)).concat(partsOf(String(c.recorded || ''))).map(norm)));
  // F1: a native or configuration option kept as recorded (a role, a type, a service) is a product label the instruction
  // names exactly (GUIDING.md 5a), not sample content; business values (any value of the content maps) stay samples
  const bizVals = new Set(ctx.maps.filter(m => !m.private && m.map).flatMap(m => (m.map.entities || []).flatMap(e => [e.from, e.to])).filter(Boolean).map(norm));
  const nativeChoice = c => kept(c) && /^(option|setting)$/.test(c.kind || '') && !bizVals.has(norm(String(c.recorded || '')));
  const sampleChoices = (guide.content_choices || []).filter(c => !nativeChoice(c));
  const bizValsN = bizVals, personTo = ctx.maps.filter(m => m.private && m.map).flatMap(m => (m.map.entities || []).map(e => norm(String(e.to || '')))).filter(p => p.length >= 2);
  const natLabels = (() => { const w = ctx.world; try { return w && w.product ? require('./concepts.js').native(w.product) : new Set(); } catch (e) { return new Set(); } })();
  for (const x of info) {
    if (x.role !== 'transition' && x.s.explain) {   // the anchor of the step's explanation: on screen, visible, inside or related to the step's region
      const ea = an(x.node, x.s.explain);
      if (!ea || !ea.found || !ea.visible) E(x.s.id + ': explain anchor #' + x.s.explain + ' is not visible on visit ' + x.s.visit);
      else { const regs = [...x.focus, x.click, CM.bare(x.g.target)].filter(Boolean); if (regs.length && !regs.some(r => related(x.node, x.s.explain, r))) E(x.s.id + ': explain anchor #' + x.s.explain + ' is not inside or related to the step\'s region (' + regs.map(r => '#' + r).join(', ') + ')'); }
    }
    if (/^(transition|intro|done)$/.test(x.role)) continue;
    for (const id of x.focus) { const a = an(x.node, id); if (!a || !a.found || !a.visible) E(x.s.id + ': region #' + id + ' is not visible on visit ' + x.s.visit); else if (x.role === 'action' && area(a.box) > 0.7 * vpA(x.node)) W(x.s.id + ': region #' + id + ' covers most of the screen'); }
    if (x.role !== 'action') continue;
    if (!x.click) { W(x.s.id + ': no click target (the learner continues with Next)'); continue; }
    const a = an(x.node, x.click), it = scr(x.node).items.find(i => i.id === x.click);
    if (!a || !a.found || !a.visible) { E(x.s.id + ': click target #' + x.click + ' is not visible on visit ' + x.s.visit); continue; }
    if (it && it.kind === 'hidden') E(x.s.id + ': click target #' + x.click + ' is not reachable on visit ' + x.s.visit);
    if (area(a.box) > 0.25 * vpA(x.node)) E(x.s.id + ': click target #' + x.click + ' is too large to be a precise target (' + a.box.w + '×' + a.box.h + ')');
    const ra = V[x.s.visit].anchor || {}, shown = x.recorded && related(x.node, x.click, x.recorded) ? [ra.label] : [];   // the visible text inside the control counts too
    const rowText = [...(a.chain || []).slice(0, 4).map(c => c.text), ...(((a.list || (a.control && an(x.node, a.control.id) || {}).list || {}).options || []).filter(o => o.id === x.click || (a.control && o.id === a.control.id)).map(o => o.label))];   // the row/list option or sibling cells name a checkbox or picker row
    // what the learner can read on or next to the control: its tooltip, its visible text and the nearest visible label
    // (an icon button's accessible name is often hidden: "Add Stakeholders" next to the heading "Stakeholders (0)")
    const nm = (((M.get(x.node) || {}).display || {}).names || {}), seen0 = [x.click, a.control && a.control.id].flatMap(id => id && nm[id] ? [nm[id].title, nm[id].own, nm[id].near] : []).filter(t => t && t.length >= 3);
    const lab = [a.label, a.control && a.control.label, a.field && a.field.label, ...shown, ...rowText, ...seen0].filter(Boolean).map(norm);
    x.lab = lab;
    // F1: a control without a label of its own (a check box in a person's row, an unlabelled input in a table row) cannot
    // be named in bold; its row text is not its name (people are never named in learner text)
    x.unlabelled = (!a.label && !(a.control && a.control.label) && !(a.field && a.field.label) && !seen0.length) ||
      ((l2 => l2.length > 0 && l2.every(l => personTo.some(p => l.includes(p))))(lab.filter(l => !/^(select( all)?( rows?)?|check ?box|rows?|selection)$/.test(l))));   // the only names on offer are people (placeholders)
    const named = bolds(x.s.narration && x.s.narration.join(' ')).filter(b => !(!a.label && /^(check ?box|radio( button)?|toggle|switch|icon|row)$/.test(norm(b))) && !values.has(norm(b)) && !partsOf(b).every(p => values.has(norm(p))));
    // a native label naming the option chosen in a row whose own label is a business value ("is Regulating" in the row of
    // the term "Agent") names the control's value, not its row
    const rowBiz = lab.length > 0 && lab.some(l => bizValsN.has(l)), natNamed = named.every(b => natLabels.has(norm(b)));
    if (named.length && lab.length && !x.unlabelled && !(rowBiz && natNamed) && !named.some(b => lab.some(l => l.includes(norm(b)) || norm(b).includes(l)))) W(x.s.id + ': the instruction names ' + named.map(b => '"' + b + '"').join(', ') + ' but the target is labelled "' + (a.label || (a.field && a.field.label) || '') + '"');
  }
  // 2. coverage: every recorded interaction maps to exactly one learner action (or is incidental with a reason)
  const coverage = [];
  for (const x of V) {
    if (!x.recorded) continue;
    // the interaction is carried on its visit, or on the next visit when that is its settled state (GUIDING.md 1.3)
    const nxS = V[x.visit + 1] && V[x.visit + 1].settled, r = x.recorded.id, here = info.filter(y => y.s.visit === x.visit || (nxS && y.s.visit === x.visit + 1));
    const carry = here.filter(y => y.role === 'action' && y.click && related(y.node, y.click, y.s.visit === x.visit ? r : nxS.target));
    const inc = here.find(y => y.g.incidental);
    // the last screen's recorded interaction leads out of the task's step range: optional
    if (x.visit === last) { if (carry.length) coverage.push({ visit: x.visit, recorded: x.recorded, step: carry[0].s.id, how: 'optional (leads out of the task)' }); else coverage.push({ visit: x.visit, recorded: x.recorded, step: '—', how: 'not in the guide: it leads out of the task (next recording step outside the range)' }); continue; }
    if (carry.length === 1) coverage.push({ visit: x.visit, recorded: x.recorded, step: carry[0].s.id, how: carry[0].click === r ? 'recorded target' : 'meaningful control #' + carry[0].click });
    else if (carry.length > 1) E('visit ' + x.visit + ': the recorded interaction #' + r + ' "' + x.recorded.label + '" is carried by several learner actions (' + carry.map(y => y.s.id).join(', ') + ')');
    else if (inc) { if (String(inc.g.incidental).length < 8) E(inc.s.id + ': "incidental" needs a reason'); coverage.push({ visit: x.visit, recorded: x.recorded, step: inc.s.id, how: 'incidental: ' + inc.g.incidental }); }
    else E('visit ' + x.visit + ': the recorded interaction #' + r + ' "' + x.recorded.label + '" is not covered by a learner action (make it an action, or mark the step "incidental" with a reason)');
  }
  // entered values: each appears in the instruction of an action on that visit (the guide's chosen value counts)
  const choiceFor = v => (guide.content_choices || []).find(c => norm(c.recorded) === norm(v) || partsOf(String(c.recorded || '')).some(p => norm(p) === norm(v)));
  for (const x of V) for (const e of x.entered) {
    const want = choiceFor(e.value) ? chosenOf(choiceFor(e.value)) : e.value;
    const k0 = info.findIndex(y => y.s.visit <= x.visit && y.s.visit >= x.visit - 2 && y.role === 'action' && (partsOf(want).every(p => reads(y).includes(norm(p))) || reads(y).includes(norm(want))));
    if (k0 < 0) { E('visit ' + x.visit + ': the value entered in ' + (e.field || 'a field') + ' ("' + want + '") is not in an instruction or example on that visit'); continue; }
    // stale screen state: a later learner step still shown on a screen captured before the value appears (it is visible
    // from visit x + 1); an error when that next visit is the settled state the step belongs on
    const better = V[x.visit + 1] && V[x.visit + 1].settled;
    // the learner sees the field without the value: visible, and in the dialog state of the screen that shows it (a value
    // that appears as a dialog closes is the dialog's result, not a stale field)
    const shownIn = V[x.visit].dialog.next;
    for (const y of info.slice(k0 + 1)) if (/^(action|review)$/.test(y.role) && y.s.visit <= x.visit && V[y.s.visit].dialog.now === shownIn && e.id && (f0 => f0 && f0.found && f0.visible)(an(y.node, e.id)))
      (better ? E : W)(y.s.id + ': shown on visit ' + y.s.visit + ', captured before the value entered by ' + info[k0].s.id + ' (' + (e.field || 'a field') + ' = "' + want + '") appears' + (better ? '; visit ' + (x.visit + 1) + ' shows it (settled state): put this step there (GUIDING.md 1.3)' : ''));
  }
  // 3. inferred actions: a reason, a reachable target, and a visible effect on the recorded screens
  const inferred = [];
  for (const x of info.filter(y => y.role === 'action' && y.click)) {
    const carries = coverage.some(c => c.step === x.s.id);
    if (carries) { if (x.g.inferred) W(x.s.id + ': marked inferred but carries the recorded interaction'); continue; }
    if (!x.g.inferred || String(x.g.inferred).length < 8) { E(x.s.id + ': the click #' + x.click + ' is not a recorded interaction: mark it "inferred" with the reason, or use the recorded target'); continue; }
    const a = an(x.node, x.click), nx = x.s.visit < last ? V[x.s.visit + 1] : null;
    const label = norm(a && (a.label || (a.control && a.control.label)));
    const sameState = a && a.state && a.state.length;
    const listed = (V[x.s.visit].selectedNew || []).concat(nx ? nx.selectedNew || [] : []).some(s => norm(s.label) === label);
    const dialogEffect = nx && x.s.visit < last && V[x.s.visit].dialog.next && V[x.s.visit].dialog.next !== V[x.s.visit].dialog.now && label && label.split(/\W+/).some(w => w.length >= 4 && norm(V[x.s.visit].dialog.next).includes(w));
    const fieldEffect = (V[x.s.visit].entered || []).length > 0, routeEffect = V[x.s.visit].url_change;   // a changed field value or a route change between the recorded screens
    // new on the next screen: strings it shows that this screen does not (evidence items)
    const here0 = new Set(scr(x.node).items.map(i => norm(i.label))), freshItems = nx ? scr(nx.node).items.filter(i => i.label && !here0.has(norm(i.label))) : [];
    const dk = n => (((M.get(n) || {}).display || {}).strings || []).map(d => d.k + '|' + d.t), dHere = new Set(dk(x.node));   // displayed strings, by kind (a field value that is new counts)
    const fresh = [...freshItems, ...(nx ? dk(nx.node).filter(k => !dHere.has(k)).map(k => ({ label: k.slice(k.indexOf('|') + 1), kind: k.slice(0, k.indexOf('|')) })) : [])];
    // the chosen value appears: a field now shows the option, a view now shows the chosen month or period ("Dec" → "December 2027")
    const wordsOf = t => norm(t).split(/[^\p{L}\p{N}_]+/u).filter(Boolean), lw = wordsOf(label);
    const textEffect = label.length >= 3 && lw.length && fresh.some(i => { const fw = wordsOf(i.label); return lw.every(l => fw.some(w => w === l || (l.length >= 3 && w.startsWith(l)))); });
    // a list opens: the target has pop-up semantics (combobox, aria-haspopup/expanded, select) and the next screen's recorded choice is in a list new on it
    const nm = (((M.get(x.node) || {}).display || {}).names || {}), pop = [x.click, a && a.control && a.control.id].some(id => id && nm[id] && nm[id].popup);
    const nl = nx && nx.anchor && nx.anchor.list, listEffect = pop && (nl ? nl.options.filter(o => fresh.some(i => norm(i.label) === norm(o.label))).length >= 2 : freshItems.filter(i => /^(button|link|option)$/.test(i.kind)).length >= 2);
    if (!(sameState || listed || dialogEffect || fieldEffect || routeEffect || textEffect || listEffect)) E(x.s.id + ': inferred action on #' + x.click + ': its effect is not visible on the recorded screens (selected state, a changed field value, a route change, the dialog or list it opens, or its value shown on the next screen)');
    inferred.push({ step: x.s.id, visit: x.s.visit, target: x.click, label: a && a.label, reason: x.g.inferred });
  }
  // 4. transitions, redundancy, learner steps
  const learner = info.filter(x => x.role !== 'transition');
  for (const x of info.filter(y => y.role === 'transition')) if (x.s.type === 'MODAL') E(x.s.id + ': a transition cannot be a MODAL step');
  for (let k = 1; k < learner.length; k++) { const a = learner[k - 1], b = learner[k];
    if (a.s.visit === b.s.visit && a.role === b.role && ((a.click && a.click === b.click) || (a.role === 'review' && a.focus[0] && a.focus[0] === b.focus[0]))) E(b.s.id + ': repeats ' + a.s.id + ' (same screen, same target): redundant learner step'); }
  if (learner[0] && learner[0].role !== 'intro') W('the guide does not start with an intro step');
  if (learner.length && learner[learner.length - 1].role !== 'done') W('the guide does not end with a done step');
  // 5. groups: one learning objective, consecutive learner actions in recorded order, one chapter, ≤ 6
  const groups = guide.groups || [], groupOf = new Map(), ids = learner.map(x => x.s.id);
  groups.forEach((g, gi) => {
    const name = 'group ' + (g.id || gi);
    if (!g.title || !g.objective) E(name + ': title and objective are required');
    if (g.title && g.title.length > 42) W(name + ': title longer than 42 characters');
    const ks = (g.steps || []).map(id => ids.indexOf(id));
    if (ks.length < 2 || ks.some(k => k < 0)) E(name + ': needs at least two learner steps of this guide');
    else if (ks.some((k, j) => j && k !== ks[j - 1] + 1)) E(name + ': its steps must be consecutive learner steps in recorded order');
    if (ks.length > 6) E(name + ': more than 6 actions (split it by objective)');
    const xs = (g.steps || []).map(id => info.find(x => x.s.id === id)).filter(Boolean);
    if (new Set(xs.map(x => x.s.ci)).size > 1) E(name + ': spans several chapters');
    if (xs.some(x => x.role !== 'action')) E(name + ': only actions can be grouped');
    if (xs.some((x, j) => j && V[xs[j - 1].s.visit].url !== V[x.s.visit].url)) W(name + ': spans a page navigation');
    for (const x of xs) { if (groupOf.has(x.s.id)) E(x.s.id + ': in two groups'); groupOf.set(x.s.id, gi); }
  });
  // 6. content and configuration choices: instructions, the learner's screens and the result agree
  const choices = [], fields = new Set((guide.content_choices || []).map(c => c.field));
  const srcText = new Map(V.map(x => [x.node, x.text])), finText = n => (M.get(n) && M.get(n).text) || '';
  const reportedChoice = new Set(), W0c = world(ctx), escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // where a string is displayed on a learner screen (whole words, as the maps match)
  const shownAt = (n, p, exact) => { const re = new RegExp('(?<![\\p{L}\\p{N}_])' + escRe(p) + '(?![\\p{L}\\p{N}_])', 'u'); return (((M.get(n) || {}).display || {}).strings || []).filter(d => exact ? d.t === p : re.test(d.t)); };
  const where = hs => [...new Set(hs.flatMap(h => h.d).map(d => (d.k === 'value' ? 'field value' : d.k) + ' #' + d.id))].slice(0, 4).join(', ');
  // C2.3 evidence of the learner's own input or choice at a step: a value entered on its page around the step, the
  // field the step acts on, a label of the control or option it acts on, or new text its action produces. Screen
  // state that is merely shown (a restored search, a list item, a default) is not. No-click actions are not measured.
  const evidenced = (x, vals, field) => {
    if (x.role !== 'action' || !x.click) return true;
    const vs = vals.filter(Boolean).map(String), near = V.filter(y => Math.abs(y.visit - x.s.visit) <= 3 && y.url === V[x.s.visit].url);
    const same = (a, b) => norm(a).length >= 2 && (norm(a).includes(norm(b)) || norm(b).includes(norm(a)));
    if (near.some(y => (y.entered || []).some(e => vs.some(w => same(w, e.value) || partsOf(w).some(p => norm(e.value) === norm(p)) || (e.typing && norm(w).startsWith(norm(e.typing))))))) return true;
    if (field && (x.lab || []).some(l => l && norm(field).length >= 3 && (l === norm(field) || l.startsWith(norm(field))))) return true;
    if ((x.lab || []).some(l => l && vs.some(w => same(l, w)))) return true;
    return (V[x.s.visit].newText || []).some(t => vs.some(w => same(t, w)));
  };
  for (const c of guide.content_choices || []) {
    const name = 'content choice "' + c.field + '"';
    if (!c.field || c.recorded == null || !c.chosen || !c.why) { E(name + ': field, recorded, chosen and why are required'); continue; }
    const x = c.step ? info.find(y => y.s.id === c.step) : null;
    if (c.step && !x) { E(name + ': unknown step ' + c.step); continue; }
    const value = chosenOf(c), res = { field: c.field, recorded: c.recorded, chosen: value, kind: c.kind || 'value', checks: [] };
    if (x) { const t = reads(x);
      if (!partsOf(value).every(p => t.includes(norm(p)))) E(name + ': the instruction or example of ' + c.step + ' does not show "' + value + '"'); else res.checks.push(examplesOf(x.g).length ? 'example' : 'instruction');
      // C2.3: a linked choice is the step's own input or choice, evidenced on the screens: a value entered on its page
      // around the step, or a label of the control or option the step acts on. Screen state that is merely shown (a
      // restored search, a list item, a default) is display content: kind "display", no step.
      if (c.kind !== 'setting' && !evidenced(x, [String(c.recorded), value], c.field)) W(name + ': ' + c.step + ' does not enter or choose "' + c.recorded + '" on the screens (screen state, not the learner\'s input?): link it to the step that does, or make it display content (kind "display", no step) kept out of instructions and examples');
    }
    else if (c.kind !== 'display') W(name + ': no "step" (the instruction that enters or chooses it is not linked; display-only content has kind "display")');
    if (c.kind === 'display' && c.step) E(name + ': display content has no step');
    if (c.kind === 'display') { const dv = [String(c.recorded), value].filter(w => norm(w).length >= 4), hit = learner.find(y => dv.some(w => reads(y).includes(norm(w))));
      if (hit) W(name + ': display content "' + value + '" appears in the text of ' + hit.s.id + ' (incidental screen content is not taught)'); }
    if (c.kind && !['text', 'option', 'setting', 'display'].includes(c.kind)) E(name + ': kind must be text, option, setting or display');
    if (c.kind === 'setting' && x) { const a = an(x.node, x.click); if (!a || !a.found) E(name + ': the control of ' + c.step + ' is not on its screen'); else res.checks.push('control'); }
    if (c.kind === 'option') {
      const a = x && an(x.node, x.click), sa = x && V[x.s.visit].anchor, list0 = (a && a.list) || (sa && sa.list);
      // C3: the evidence lists the recorded option labels; a guide context shows them under their context names
      const list = list0 && ctx.overlay ? { ...list0, options: list0.options.map(o => ({ ...o, label: ctx.overlay.translate(o.label) })) } : list0;
      // an option row names its value exactly, first ("Data Steward (2)"), or as whole words after a state or an
      // avatar prefix ("Selected Data Set", "JL Jordan Lee"); the closest match wins
      const optOf = os => { const v0 = norm(value), w = new RegExp('(^|[^\\p{L}\\p{N}_])' + v0.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}\\p{N}_])', 'u');
        return os.find(o => norm(o.label) === v0) || os.find(o => norm(o.label).startsWith(v0 + ' ')) || os.filter(o => w.test(norm(o.label))).sort((p, q) => p.label.length - q.label.length)[0]; };
      // a lone option (a menu or role list with one entry is not detected as a list): the clicked element itself is the option
      const lone = !list || !optOf(list.options) ? [a, a && a.control].filter(Boolean).find(z => z.found !== false && z.visible !== false && (norm(z.label) === norm(value) || (optOf([{ id: z.id, label: z.label || '' }]) && /^(option|menuitem|menuitemradio|menuitemcheckbox|treeitem|row|gridcell|radio)$/.test(z.role || '')))) : null;
      if (lone) res.checks.push('offered option (single option)');
      else if (!list) E(name + ': no open list found on the screen of ' + c.step);
      else if (!optOf(list.options)) E(name + ': "' + value + '" is not an option of the recorded list (' + list.options.map(o => o.label).join(', ') + ')');
      else { const o = optOf(list.options); if (x.click !== o.id && !related(x.node, x.click, o.id)) E(name + ': the click target of ' + c.step + ' is not the "' + value + '" option (#' + o.id + ')'); else res.checks.push('offered option'); }
      if (!kept(c) && !/\S{3,}/.test(c.behavior || '')) E(name + ': a changed option needs "behavior": why the recorded screens stay valid for it (no other fields or dialogs appear)');
    }
    for (const d of c.depends_on || []) if (!fields.has(d)) E(name + ': depends on "' + d + '", which has no content choice (review dependent fields together)');
    const from = x ? x.s.visit + 1 : 0, later = V.filter(y => y.visit >= from);
    if (c.on_result !== false) {
      if (!partsOf(value).every(p => dateForms(p).some(f => finText(V[last].node).includes(f)))) E(name + ': "' + value + '" is not shown on the result screen'); else res.checks.push('result screen');
    }
    if (!kept(c) && String(c.recorded).length >= 3) {
      const gone = partsOf(String(c.recorded)).filter(p => !partsOf(value).some(q => norm(q) === norm(p)) && p.length >= 2);
      // F1: an occurrence inside the chosen value itself ("Agent" in "Travel Agent") is the new value, not a leftover
      const within = p => partsOf(value).filter(q => norm(q) !== norm(p) && norm(q).includes(norm(p))).sort((a, b) => b.length - a.length);
      const fin = (n, p) => within(p).reduce((s, q) => s.split(q).join(' '), finText(n)), fcount = (n, p) => count(fin(n, p), p);
      const stale = later.filter(y => gone.some(p => fcount(y.node, p) >= count(srcText.get(y.node) || '', p) && count(srcText.get(y.node) || '', p) > 0)).map(y => y.visit);
      // still displayed (visible text, a field value, a selected option or a tooltip), even where other occurrences were replaced
      const disp = later.map(y => ({ v: y.visit, d: gone.flatMap(p => shownAt(y.node, p).filter(d => count(within(p).reduce((s, q) => s.split(q).join(' '), d.t), p) > 0)) })).filter(h => h.d.length);
      // replaced somewhere: one of the screens shows it less often than recorded (the map is active for this value)
      const replaced = V.some(y => gone.some(p => fcount(y.node, p) < count(srcText.get(y.node) || '', p)));
      // a changed native option may stay visible as an option of its list: only its displayed field value is decisive
      const strict = c.kind !== 'option' || (W0c && W0c.entities.some(e => gone.some(p => norm(e.from) === norm(p)))) || /world/i.test(c.why || '');
      const hard = disp.filter(h => strict || h.d.some(d => d.k === 'value'));
      const all = [...new Set([...stale, ...disp.map(h => h.v)])].sort((a, b) => a - b);
      if (all.includes(last) && (stale.includes(last) || hard.some(h => h.v === last))) E(name + ': the recorded value "' + c.recorded + '" is still shown on the result screen (content-map.json)');
      else if (replaced && hard.length) { gone.forEach(p => reportedChoice.add(norm(p))); E(name + ': the recorded value "' + c.recorded + '" is still displayed on visit(s) ' + hard.map(h => h.v).join(', ') + ' (' + where(hard) + ') although it is replaced elsewhere: map every place it is shown (an entity, or the element\'s text or field value in content-map.json)'); }
      else if (all.length) W(name + ': the recorded value "' + c.recorded + '" still shows on visit(s) ' + all.join(', ') + (disp.length ? ' (' + where(disp) + ')' : '')); else res.checks.push('replaced on later screens');
    }
    choices.push(res);
  }
  // 6b. preselected choices: a default before a confirming click is made explicit, or deliberately left (warning)
  for (const x of V) for (const c of x.preselected || []) {
    const run0 = []; for (let v = x.visit; v >= 0 && (v === x.visit || (V[v].dialog.now ? V[v].dialog.now === x.dialog.now : !x.dialog.now && V[v].url === x.url)); v--) run0.push(v);   // the same dialog (or page) run up to the confirming click
    const explicit = info.some(y => y.role === 'action' && ((y.s.visit === x.visit && y.click && related(x.node, y.click, c.id)) ||
      (run0.includes(y.s.visit) && y.s.visit < x.visit && [y.click, y.s.explain, ...y.focus].some(id => id && String(id) === c.id)) ||   // chosen by an earlier learner action of the same run
      (y.s.visit === x.visit && String(y.g.why || '').length >= 8)));   // deliberately left, with the reason
    if (!explicit) W('visit ' + x.visit + ': "' + c.label.slice(0, 50) + '" (#' + c.id + ') is preselected before "' + x.recorded.label + '" but no learner step selects it (GUIDING.md 1.4)');
  }
  // 6c. learning content in step with the screen: its key terms are visible on the step's screen or in its instruction
  const stem = w => norm(w).replace(/(ies|es|s)$/, '');
  const onScreen = (nodes, extra, t) => nodes.some(n => stem(finText(n)).includes(stem(t))) || stem(extra).includes(stem(t));
  for (const x of info) if (x.g.learn) {
    const miss = bolds(x.g.learn).filter(t => t.length >= 3 && !onScreen([x.node], (x.s.narration || []).join(' ') + ' ' + x.s.title, t));
    if (miss.length) W(x.s.id + ': its learning content names ' + miss.map(t => '"' + t + '"').join(', ') + ', not visible on its screen (explain what the learner sees)');
  }
  // 6d. sample content: one identity per world asset on the learner screens (the world applies automatically, F1), native
  // labels never mapped (evidence and product concepts), placeholder-looking leftovers (hints)
  const W0 = world(ctx), CNn = require('./concepts.js').native(W0 && W0.product), nat0 = nativeLabels(ev, businessValues(W0, guide)), nat = new Set([...nat0, ...CNn]), visitsOf = n => V.filter(x => x.node === n).map(x => x.visit);
  for (const m of ctx.maps.filter(m => !m.private && m.map)) for (const e of (m.map.entities || [])) if (e.from && nat.has(norm(e.from)) && norm(e.from) !== norm(e.to)) E('content map ' + m.file + ': "' + e.from + '" is a native product label (shown as a control or heading), not sample content: remove the mapping');
  const keepSet = new Set((W0 ? W0.keep : []).map(k => norm(k.text)));
  if (W0) for (const e of W0.entities) {
    if (String(e.from).length < 3 || keepSet.has(norm(e.from)) || norm(e.from) === norm(e.to)) continue;
    const un = [], diff = [], disp = [];
    let replaced = false;
    for (const n of nodesAll) {
      if (e.screens && !e.screens.includes(n)) continue;
      if (!count(srcText.get(n) || '', e.from)) continue;
      const d = shownAt(n, e.from, e.match === 'exact');
      if (count(finText(n), e.from) < count(srcText.get(n) || '', e.from)) replaced = true;
      if (d.length) disp.push({ v: visitsOf(n), d });
      if (count(finText(n), e.from) >= count(srcText.get(n) || '', e.from)) un.push(...visitsOf(n)); else if (e.to && !finText(n).includes(e.to)) diff.push(...visitsOf(n));
    }
    // one identity per asset (SAMPLE-CONTENT.md): replaced on some of the guide's screens but still displayed on others
    const dv = [...new Set(disp.flatMap(h => h.v))].sort((a, b) => a - b);
    if (replaced && dv.length && !reportedChoice.has(norm(e.from))) E('sample content: "' + String(e.from).slice(0, 50) + '" (recording world: "' + String(e.to).slice(0, 50) + '") is replaced on some screens but still displayed on visit(s) ' + dv.join(', ') + ' (' + where(disp) + '): map every place it is shown (content-map.json)');
    else if ((un.length || dv.length) && !reportedChoice.has(norm(e.from))) W('sample content: "' + String(e.from).slice(0, 50) + '" (recording world: "' + String(e.to).slice(0, 50) + '") is still shown on visit(s) ' + [...new Set([...un, ...dv])].sort((a, b) => a - b).join(', ') + (dv.length ? ' (' + where(disp) + ')' : '') + ' (map it, or add it to the world\'s keep list)');
  }
  {
    const known = new Set([...(W0 ? W0.entities.flatMap(e => [e.from, e.to]) : []), ...ctx.maps.filter(m => !m.private && m.map).flatMap(m => (m.map.entities || []).flatMap(e => [e.from, e.to])), ...(W0 ? W0.keep.map(k => k.text) : [])].filter(Boolean).map(norm));
    const mash = new Map();
    for (const n of nodesAll) for (const t of screenStrings(finalDir, n)) if (looksMash(t) && !known.has(norm(t)) && !nat.has(norm(t))) (mash.get(t) || mash.set(t, new Set()).get(t)).add(...visitsOf(n).slice(0, 1));
    const list = [...mash].slice(0, 8);
    for (const [t, vs] of list) W('sample content hint: "' + t + '" is shown on visit ' + [...vs].slice(0, 6).join(', ') + ' and looks like a placeholder or keyboard input (neither mapped nor kept)');
    if (mash.size > 8) W('sample content hint: ' + (mash.size - 8) + ' more placeholder-looking strings');
  }
  // 7. learner text
  const T0 = guide.task || {}, privates = privateNames(ctx), texts = [T0.goal, T0.outcome, ...(T0.prerequisites || []), ...(T0.next || []), story.title, ...groups.map(g => g.title)];
  if (!T0.goal || !T0.outcome) E('guide.json task: goal and outcome are required');
  let learnWords = 0;
  for (const x of info) {
    const narr = (x.s.narration || []).join(' '), learn = x.g.learn;
    if (learn !== undefined && !String(learn).trim()) E(x.s.id + ': empty "learn" (leave it out instead)');
    if (learn) { learnWords += words(learn); if (words(learn) > 130) E(x.s.id + ': learning content over 130 words'); else if (words(learn) > 100) W(x.s.id + ': learning content over 100 words'); if ((String(learn).match(/(^|\n)\s*Tip:/g) || []).length > 1) E(x.s.id + ': more than one Tip'); }
    if (x.role === 'action') { if (words(narr) > 45) W(x.s.id + ': instruction over 45 words'); if (!/\*\*/.test(narr) && !x.unlabelled && !examplesOf(x.g).length && !(guide.content_choices || []).some(c => c.step === x.s.id)) W(x.s.id + ': the instruction names no control or value in bold (or give the example the learner chooses)'); }
    if (x.role !== 'transition' && x.s.title && x.s.title.length > 42) W(x.s.id + ': title longer than 42 characters');
    const t = [learn, x.s.title, narr].join(' ');
    if (x.role !== 'transition' && INTERNAL.test(t)) E(x.s.id + ': learner text exposes an internal reference or classification');
    texts.push(t);
    // configuration classification (GUIDING.md 5a): a label marked as custom must not read as standard product functionality
    const gl = groupOf.has(x.s.id) ? (groups[groupOf.get(x.s.id)] || {}).learn || '' : '';
    const custom = [...(narr + ' ' + (learn || '') + ' ' + (x.s.title || '')).matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1]).filter(b => CUSTOM_LABEL.test(b));
    if (custom.length && !CUSTOM_QUALIFIER.test(narr + ' ' + (learn || '') + ' ' + gl)) W(x.s.id + ': "' + custom[0] + '" looks like custom configuration but the text does not say so (explain once, at this step, that it is defined by the organization; GUIDING.md 5a)');
  }
  for (const g of groups) if (g.learn) { learnWords += words(g.learn); if (words(g.learn) > 100) W('group ' + g.id + ': learning content over 100 words'); if (INTERNAL.test(g.learn)) E('group ' + g.id + ': learning content exposes an internal reference'); texts.push(g.learn); }
  if (T0.achieved && (!Array.isArray(T0.achieved) || T0.achieved.length > 5)) E('guide.json task: achieved must be a list of at most 5 items');
  // C2.3 summaries teach the capability, not the scenario (WRITING.md "Summaries"): no sample values, concise,
  // achievements as 2–4 capabilities (warnings, so existing references keep building)
  {
    const WRx = require('./writing.js'), samples = [...sampleChoices.flatMap(c => [String(c.recorded || ''), chosenOf(c)]), ...V.flatMap(y => (y.entered || []).map(e => e.value))];
    const opening = info.find(x => x.role === 'intro'), closing = info.find(x => x.role === 'done'), say = x => x ? (x.s.narration || []).join(' ') : '';
    const sums = [['goal', T0.goal], ['outcome', T0.outcome], ...(T0.achieved || []).map(a => ['achieved', a]), ...(T0.next || []).map(a => ['next', a]), ...(T0.prerequisites || []).map(a => ['prerequisite', a]), ['opening', say(opening)], ['completion', say(closing)]];
    for (const [what, t] of sums) { const h = WRx.sampleHits(t, samples); if (h.length) W('summary: ' + what + ' names sample content (' + h.map(v => '"' + v + '"').join(', ') + '): describe the capability; examples belong in instructions and insights'); }
    for (const [what, t] of [['opening', say(opening)], ['completion', say(closing)], ['outcome', T0.outcome]]) if (t && (WRx.sentenceCount(t) > 2 || WRx.wordCount(t) > 45)) W('summary: ' + what + ' is long (one or two short sentences, at most about 45 words)');
    const ach = T0.achieved || [];
    if (ach.length && (ach.length < 2 || ach.length > 4)) W('summary: achieved has ' + ach.length + ' items (2–4 capabilities, consolidated)');
    for (const a of ach) if (WRx.wordCount(a) > 10) W('summary: achieved "' + String(a).slice(0, 50) + '…" is long (a capability in at most about 10 words)');
  }
  if (!T0.achieved || !T0.achieved.length) W('guide.json task: no "achieved" list for the completion screen');
  if (learnWords > 1500) W('learning content totals ' + learnWords + ' words (GUIDING.md: about 1,000–1,300)');
  const all = texts.filter(Boolean).join('\n');
  // the learner hears about the product, never about how the guide was made (GUIDING.md 5a)
  const process = [...texts, ...(T0.achieved || []), T0.outcome].filter(Boolean).map(String).filter(t => PROCESS.test(t));
  for (const t of process) E('learner text mentions the recording or the authoring process ("' + t.match(PROCESS)[0] + '"): teach the product instead (GUIDING.md 5a)');
  const exAll = learner.flatMap(x => examplesOf(x.g)).join(' | ');   // examples are learner text too (C2.3 gap, closed in C3)
  for (const p of privates) if (all.includes(p) || exAll.includes(p)) E('learner text contains private data replaced on the screens: "' + p + '"');
  for (const w of require('./writing.js').referenceWarnings(story, guide)) W(w);   // naming standard (WRITING.md): warnings
  // 8. semantic instruction (C2.3): every bold label of an instruction is classified from the evidence, not from the
  // wording: the control the learner acts on or checks (target), a sample value, or another native UI label. The Coach
  // renders this; examples are shown apart from the instruction.
  const nativeVals = new Set((guide.content_choices || []).filter(nativeChoice).map(c => norm(String(c.recorded))));
  const sample = new Set([...values, ...sampleChoices.map(c => norm(chosenOf(c)))].filter(v => !nativeVals.has(v)));
  // the exact spelling of the sample values: a native label differing only in case ("Name" vs the column NAME) is a label
  const rawSample = new Set(sampleChoices.flatMap(c => partsOf(chosenOf(c)).concat(partsOf(String(c.recorded || '')))));
  let asValue = 0;
  for (const x of learner) {
    const ex = examplesOf(x.g);
    if (x.g.example !== undefined) {
      if (x.role !== 'action') E(x.s.id + ': "example" belongs to an action step');
      if (!ex.length || ex.some(e => !e || e.length > 160)) E(x.s.id + ': "example" needs 1–160 characters per value');
      if (ex.some(e => e.includes('**'))) E(x.s.id + ': write the example without bold');
      // an example is the value this action enters or chooses (GUIDING.md 4a), never incidental screen content
      const own = (guide.content_choices || []).filter(c => c.step === x.s.id && c.kind !== 'display' && evidenced(x, [String(c.recorded), chosenOf(c)], c.field));
      for (const e of ex) if (e && !evidenced(x, [e]) && !own.some(c => partsOf(chosenOf(c)).some(p => norm(e).includes(norm(p))))) E(x.s.id + ': example "' + e + '" is not a value this action enters or chooses on the screens (incidental screen content is not an example)');
    }
    const labs = x.role === 'review' ? x.focus.flatMap(id => { const a = an(x.node, id) || {}; return [a.label, ...(a.chain || []).slice(0, 2).map(c => c.text)]; }).filter(Boolean).map(norm) : (x.lab || []);
    const b = bolds((x.s.narration || []).join(' ')), ui = { target: [], value: [], example: ex };
    for (const t of b) {
      const n = norm(t);
      if (!rawSample.has(t) && labs.some(l => l === n)) ui.target.push(t);
      else if (sample.has(n) || partsOf(t).every(p => sample.has(norm(p))) || ex.some(e => norm(e).includes(n))) ui.value.push(t);
      else if (labs.some(l => l && (l.includes(n) || n.includes(l)))) ui.target.push(t);
    }
    // no label matched the evidence: the last native label of an action (the control usually ends the sentence)
    const rest = b.filter(t => !ui.value.includes(t) && !ui.target.includes(t));
    if (!ui.target.length && rest.length && (x.role === 'review' || x.click)) ui.target.push(rest[rest.length - 1]);
    // one highlight per instruction: the control's own label, otherwise the last match ("On the Business Term node, click Expand")
    if (ui.target.length > 1) ui.target = [ui.target.find(t => norm(t) === labs[0]) || ui.target[ui.target.length - 1]];
    if (ui.value.length && x.role === 'action') asValue++;
    x.ui = ui;
  }
  if (asValue) W(asValue + ' instruction(s) write a sample value into the instruction: state what to provide and show the value as "example" (GUIDING.md 4a)');
  // raw bold (data level, W1; was a browser check): bold markers the conversion cannot apply would show as "**" in the
  // Coach. The learner sees the flow's narration text and the learning content (rendered from Markdown by the template).
  const plain = n => !n ? '' : Array.isArray(n) ? n.map(plain).join(' ') : typeof n.text === 'string' ? n.text : plain(n.content);
  for (const x of learner) {
    const f = flow.steps[x.i], said = plain((f && f.narration) || []);
    if (said.includes('**')) E(x.s.id + ': the instruction shows raw bold markers ("**"): write **label** with no space inside the markers');
    if (x.g.learn && (String(x.g.learn).match(/\*\*/g) || []).length % 2) E(x.s.id + ': learning content has an unmatched "**" bold marker');
  }
  (guide.groups || []).forEach((g, k) => { if (g.learn && (String(g.learn).match(/\*\*/g) || []).length % 2) E('group ' + (k + 1) + ' "' + (g.title || '') + '": learning content has an unmatched "**" bold marker'); });
  return { errs, warns, info, learner, groupOf, coverage, inferred, choices, learnWords };
}

// the build report (internal; reviewed by the user with the guide)
function report(ctx, ev, sig, v, story) {
  const L = ['# Guide build report: ' + path.basename(ctx.dir), '', 'Evidence `' + ev.evidence_fingerprint + '` · recording `' + ctx.src.recording + '` steps ' + ctx.from + '–' + ctx.to + ' · ' + new Date().toISOString().slice(0, 10), ''];
  const nAct = v.learner.filter(x => x.role === 'action').length, nRev = v.learner.filter(x => x.role === 'review').length;
  L.push('## Summary', '', '- ' + v.info.length + ' faithful steps over ' + sig.visits.length + ' visits → ' + v.learner.length + ' learner steps (' + nAct + ' actions, ' + nRev + ' reviews), ' + (v.info.length - v.learner.length) + ' transitions skipped, ' + (story.chapters || []).length + ' chapters, ' + v.groupOf.size + ' grouped actions in ' + new Set(v.groupOf.values()).size + ' groups',
    '- Recorded interactions: ' + v.coverage.filter(c => !/^incidental/.test(c.how)).length + ' mapped to learner actions, ' + v.coverage.filter(c => /^incidental/.test(c.how)).length + ' incidental · inferred actions: ' + v.inferred.length + ' · learning content: ' + v.learnWords + ' words', '');
  L.push('## Coverage of recorded interactions', '', '| visit | recorded | learner step | how |', '|---|---|---|---|');
  for (const c of v.coverage) L.push('| ' + c.visit + ' | #' + c.recorded.id + ' "' + c.recorded.label.slice(0, 40) + '" | ' + c.step + ' | ' + c.how + ' |');
  L.push('', '## Inferred actions (not recorded; review them)', '', ...(v.inferred.length ? v.inferred.map(i => '- ' + i.step + ' (visit ' + i.visit + '): #' + i.target + ' "' + (i.label || '') + '": ' + i.reason) : ['- none']));
  L.push('', '## Content and configuration choices', '', '| field | recorded | chosen | checks |', '|---|---|---|---|');
  for (const c of v.choices) L.push('| ' + c.field + ' | ' + String(c.recorded).slice(0, 50) + ' | ' + c.chosen.slice(0, 60) + ' | ' + c.kind + ': ' + c.checks.join(', ') + ' |');
  L.push('', '## Learner steps', '', '| # | step | role | visit | target | region |', '|---|---|---|---|---|---|');
  v.learner.forEach((x, k) => L.push('| ' + k + ' | ' + x.s.id + (v.groupOf.has(x.s.id) ? ' (group ' + (v.groupOf.get(x.s.id) + 1) + ')' : '') + ' | ' + x.role + ' | ' + x.s.visit + ' | ' + (x.click ? '#' + x.click : '') + ' | ' + x.focus.map(f => '#' + f).join(' ') + ' |'));
  if (v.warns.length) L.push('', '## Warnings', '', ...v.warns.map(w => '- ' + w));
  return L.join('\n') + '\n';
}

module.exports = { sharedInputs, finalScreenKey, screenOccurs, loadSource, screens, evidence, pinEvidence, signals, brief, validate, report, privateNames, SCREENS_VERSION };

// ---- CLI: brief ----
if (require.main === module) (async () => {
  const a = process.argv.slice(2), opt = k => a.includes('--' + k), val = k => a[a.indexOf('--' + k) + 1];
  if (a[0] !== 'brief' || !opt('guide')) { console.error('usage: guide.js brief --guide references/guides/<id> [--update-source]'); process.exit(1); }
  const ctx = loadSource(path.resolve(val('guide')), { updateSource: opt('update-source'), write: true });
  if (ctx.notice) console.log(ctx.notice);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-brief-'));
  process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
  const src = screens(ctx, path.join(tmp, 'src'), 'source');
  const E = evidence(ctx, tmp, src.dir);
  if (E.fresh || ctx.src.evidence_fingerprint !== E.ev.evidence_fingerprint) {
    if (ctx.src.evidence_fingerprint && !opt('update-source')) { console.error('ERROR: the guide\'s source changed (recording screens or private map): evidence ' + E.ev.evidence_fingerprint + ' ≠ ' + ctx.src.evidence_fingerprint + '. Review the change, then run again with --update-source (the story and guide must then be written for the new evidence).'); process.exit(1); }
    pinEvidence(ctx, E); console.log('Evidence pinned: ' + E.ev.evidence_fingerprint);
  }
  const sig = await signals(ctx, E.ev, src.dir);
  const AU = path.join(ctx.I, 'authoring'); fs.mkdirSync(AU, { recursive: true });
  fs.writeFileSync(path.join(AU, 'brief.md'), brief(ctx, E.ev, sig, src.dir));
  fs.writeFileSync(path.join(AU, 'signals.json'), JSON.stringify({ evidence_fingerprint: E.ev.evidence_fingerprint, ...sig, visits: sig.visits.map(({ text, ...x }) => x) }, null, 1));
  const S = sig.visits;
  console.log('Brief: ' + path.relative(process.cwd(), path.join(AU, 'brief.md')) + ' · ' + S.length + ' visits, ' + S.filter(x => x.recorded).length + ' recorded interactions, ' + S.filter(x => /transition/.test(x.hint)).length + ' possible transitions, ' + S.reduce((n, x) => n + x.inferred.length, 0) + ' possible missing actions, ' + S.reduce((n, x) => n + x.entered.length, 0) + ' entered values');
})().catch(e => { console.error('ERROR: ' + (e.plain ? e.message : e.stack || e.message)); process.exit(1); });
