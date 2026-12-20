#!/usr/bin/env node
'use strict';

/**
 * Product Experience Builder — Experience demo intelligence (M06, Phase 2B; deterministic part)
 *
 *   library                      summary of every Reference Demo in references/demos/ (knowledge, story, size) for selection
 *   pack  --output <demo-dir>    pins the reference named in <demo-dir>/_internal/customer/request.json and writes
 *                                the AI's personalization pack (pack.md): request, customer facts, reference
 *                                knowledge, current storyline, transitions; the screens' texts go to _internal/customer/pack/
 *                                (screens/S<n>.md per screen, shared.md for texts on many screens; demos/packfiles.js)
 *   (AI)                         writes customer-story.json + content-map.json next to the pack
 *                                (factory/standards/demos/CUSTOMER-DEMO.md)
 *   find  --output <demo-dir> --words "<words>" [--shown]   where the reference's screens say these words: screen, capture id, text and
 *                                what the content map makes of it (customer find)
 *   build --output <demo-dir>    validates story and content map against the pinned reference, writes the
 *                                independent customer demo (own personalized captures, flow, chapters, evidence,
 *                                knowledge, report), builds demo.html and records the revision
 *                                (outputs.js); the Studio is built only on request (factory.js studio)
 *
 * A demo is made for a customer, an industry, a business use case or a product (experience.js), in the mode the user approved
 * (request.json "mode": standard, executive, business or technical; the rules are in generation.js).
 *
 * Cross-reference composition (only after the user approved the composition plan): request.json lists
 * "references": [ … ] (two or more, in story order) and "composition_approved": true. Each reference is pinned;
 * the story uses one sequential segment per reference, joined by a new MODAL bridge step at every product switch.
 * All screens of the selected references are copied. A single "reference" works exactly as before.
 *
 * The customer demo never reads the reference after build: rebuilding it (build-demo.js / Studio) uses only its
 * own folder. `build` again (after changing the story or map) re-reads the pinned reference revision and stops
 * if the reference changed since it was pinned.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile, execFileSync } = require('child_process');
const B = { ...require('../runtime/player/core.js'), ...require('../runtime/inputs.js') };
const E = require('../runtime/edits.js');
const C = require('../evidence/lookup.js');
const T = require('../content/text.js');
const D = require('./discover.js');
const RENDER = require('../capture/render.js');
const { areas } = require('./review.js');
const X = require('../evidence/extract.js');
const PATHS = require('../platform/paths.js');
const WORLD = require('../content/world.js'), G = require('./generation.js'), XP = require('./experience.js'), BCX = require('./content.js'), STORE = require('../platform/store.js'), MEMO = require('../platform/memo.js'), M = require('../platform/metrics.js');

const ROOT = PATHS.ROOT;
const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) { const a = rest[i]; if (['--no-build', '--force', '--check', '--brief', '--shown', '--without-world'].includes(a)) args[a.slice(2)] = true; else if (a.startsWith('--')) args[a.slice(2)] = rest[++i]; }
const die = m => { console.error('ERROR:', m); process.exit(1); };
const sha = require('../platform/util.js').sha256;
const rel = p => path.relative(process.cwd(), p) || '.';
const readJSON = (f, what) => { try { return require('../platform/util.js').loadJSON(f, what); } catch (e) { die(e.message); } };
const words = paras => C.wordCount(paras);
// Presenter time per step (NARRATION.md): concise narration, the presenter talks around it
const seconds = (type, beacons) => C.stepSeconds(type, beacons);


// ---------------------------------------------------------------------------------------------------
// The reference as it is now (or at its pinned revision): flow + edits, evidence, knowledge
function loadReference(refDir, pin) {
  const { flow, chapters, captureNames } = B.loadInputs(refDir, null, { screens: false });
  const ef = B.editsFileOf(refDir);
  let edits = fs.existsSync(ef) ? readJSON(ef) : null;
  if (pin) {
    if ((flow.source_fingerprint || null) !== pin.source_fingerprint || flow.id !== pin.flow_id) die('the reference ' + rel(refDir) + ' was regenerated since this customer demo was pinned (flow ' + pin.flow_id + '); create a new customer demo from it instead');
    if ((edits?.revision || 0) !== pin.edits_revision) {
      const h = path.join(refDir, 'edits', 'history', path.basename(refDir) + '.edits.r' + pin.edits_revision + '.json');
      if (pin.edits_revision && !fs.existsSync(h)) die('pinned reference edits revision ' + pin.edits_revision + ' is no longer available (' + rel(h) + ')');
      edits = pin.edits_revision ? readJSON(h) : null;
    }
    if (edits && sha(JSON.stringify(edits)) !== pin.edits_sha) die('the pinned reference edits revision ' + pin.edits_revision + ' differs from the one used before');
  }
  const eff = E.apply(flow, chapters, edits);
  const intel = PATHS.internal(refDir, 'intelligence');
  if (!fs.existsSync(path.join(intel, 'evidence.json'))) {
    console.log('Reference has no screen evidence yet: extracting it once (offline) …');
    execFileSync(process.execPath, [PATHS.engine('factory', 'evidence', 'extract.js'), '--input', refDir, '--output', intel], { stdio: ['ignore', 'inherit', 'inherit'] });
  }
  const evidence = readJSON(path.join(intel, 'evidence.json'));
  const kf = path.join(intel, 'reference-knowledge.json');
  const knowledge = fs.existsSync(kf) ? readJSON(kf) : null;
  return { dir: refDir, flow, eff, edits, evidence, knowledge, captureNames, screens: new Map(evidence.screens.map(s => [s.node_key, s])) };
}
// Several references → one combined view (steps in reference order, merged screens and transitions); one → itself
function combine(parts) {
  if (parts.length === 1) return Object.assign(parts[0], { parts, partOf: new Map(parts[0].eff.flow.steps.map(s => [s.id, 0])), nodePart: new Map([...parts[0].screens.keys()].map(n => [n, 0])) });
  const partOf = new Map(), nodePart = new Map();
  parts.forEach((p, i) => {
    for (const s of p.eff.flow.steps) { if (partOf.has(s.id)) die('step id ' + s.id + ' occurs in two references: they cannot be composed'); partOf.set(s.id, i); }
    for (const c of readJSON(PATHS.internal(p.dir, 'captures-manifest.json')).captures) { if (nodePart.has(c.node_key)) die('screen ' + c.node_key + ' occurs in ' + rel(parts[nodePart.get(c.node_key)].dir) + ' and ' + rel(p.dir) + ' (same recording?): they cannot be composed'); nodePart.set(c.node_key, i); }
  });
  return {
    multi: true, parts, partOf, nodePart, dir: parts[0].dir, flow: parts[0].flow, edits: null, knowledge: null,
    eff: { flow: { steps: parts.flatMap(p => p.eff.flow.steps) }, structure: { chapters: parts.flatMap(p => p.eff.structure.chapters) } },
    evidence: { transitions: parts.flatMap(p => p.evidence.transitions), screens: parts.flatMap(p => p.evidence.screens) },
    captureNames: Object.assign({}, ...parts.map(p => p.captureNames)), screens: new Map(parts.flatMap(p => [...p.screens])),
  };
}
const pinOf = R => ({ reference: PATHS.store(R.dir), flow_id: R.flow.id, source_fingerprint: R.flow.source_fingerprint || null, edits_revision: R.edits?.revision || 0, edits_sha: R.edits ? sha(JSON.stringify(R.edits)) : null, previews: previewsHash(R.dir), screens: screensHash(R.dir), evidence_fingerprint: R.evidence.evidence_fingerprint, pinned_at: new Date().toISOString() });
const previewsHash = dir => { const d = PATHS.internal(dir, 'previews'); const h = crypto.createHash('sha256'); for (const f of fs.readdirSync(d).sort()) h.update(f + ':' + fs.statSync(path.join(d, f)).size + ';'); return h.digest('hex').slice(0, 24); };

// the content of the reference's screens, independent of how they are stored (packing a reference never breaks a pin)
function screensHash(dir) {
  const d = PATHS.internal(dir, 'previews'), h = crypto.createHash('sha256');
  for (const f of fs.readdirSync(d).filter(x => x.endsWith('.html')).sort()) { const p = path.join(d, f), k = MEMO.fileHash(p); let c = MEMO.get('screen-content', k); if (!c) { c = STORE.contentHash(p); MEMO.put('screen-content', k, c); } h.update(f + ':' + c + ';'); }
  return h.digest('hex').slice(0, 24);
}
const samePreviews = (dir, pin) => pin.screens ? pin.screens === screensHash(dir) : pin.previews === previewsHash(dir);   // pins before Phase 2B: file names and sizes
// the recording a reference was made from (the business world of its recorded values)
const recordingOf = P => P.flow.generated?.from_reference || P.flow.generated?.source_flow_id || null;
// the business worlds of the references' recordings (content/world.js, kind "demo"): what the customer map translates by identity
const worldsOf = R => [...new Set(R.parts.map(recordingOf).filter(Boolean))].map(rec => ({ rec, world: WORLD.load(rec) })).filter(x => x.world && x.world.kind === 'demo');
// the demo's content map: content-map.json, then the parts written side by side (content-map.d/*.json, e.g. one per prose author); the first entry for a text wins
function loadMap(cdir) {
  const f = path.join(cdir, 'content-map.json'), d = path.join(cdir, 'content-map.d'), map = fs.existsSync(f) ? readJSON(f) : { schema_name: 'content-map', schema_version: '1', email: false, entities: [] };   // new maps: business addresses stay (L-192)
  if (fs.existsSync(d)) for (const x of fs.readdirSync(d).filter(n => n.endsWith('.json')).sort()) { const m = readJSON(path.join(d, x));
    for (const k of ['entities', 'elements', 'images', 'keep', 'source_terms']) if (Array.isArray(m[k])) map[k] = [...(map[k] || []), ...m[k]]; }
  return map;
}
// the pages of each asset of the business world: the screens whose title ("Product | <name> | <tab>") or a heading names it. An authored
// { asset, from } entry (one record's configured value) applies there only (content.js expand).
function pagesOf(R, worlds) {
  const names = new Map(); for (const x of worlds) for (const e of x.world.entities) if (e.field === 'name' && e.asset && e.from.length >= 3) names.set(e.from.trim(), e.asset);
  const pages = new Map();
  for (const [n, sc] of R.screens) for (const s of new Set([...String(sc?.name || '').split(' | '), ...(sc?.headings || [])].map(x => String(x).trim()))) { const a = names.get(s); if (a) (pages.get(a) || pages.set(a, []).get(a)).push(n); }
  return pages;
}
const adapts = request => !!(request && request.frame && request.frame.approach === 'adapt');
const expandOpts = (R, request, worlds) => ({ pages: pagesOf(R, worlds), adapt: adapts(request) });
// the part of the pack that owns each world text (pack/parts/index.json: ref → part number), so a part author sees its own refusals
const partIndex = cdir => { const f = path.join(cdir, 'pack', 'parts', 'index.json'); return fs.existsSync(f) ? readJSON(f) : null; };
const mapFiles = cdir => [path.join(cdir, 'content-map.json'), ...(fs.existsSync(path.join(cdir, 'content-map.d')) ? fs.readdirSync(path.join(cdir, 'content-map.d')).filter(n => n.endsWith('.json')).map(n => path.join(cdir, 'content-map.d', n)) : [])].filter(f => fs.existsSync(f));

// ---------------------------------------------------------------------------------------------------
// library [--brief] [--only a,b]: --brief gives a shortlist view (no scenario, chapters or content), --only the full
// entries of the named references (for the comparison). Both reuse the stored reference knowledge; nothing is analysed.
function library() {
  const P = require('../library/products.js'), L = require('../library/library.js'), ids = PATHS.ids('references', 'demos');
  let shown = L.entries('demos'); if (args.product) try { shown = L.ofProduct(shown, args.product); } catch (e) { die(e.message); }
  const platforms = new Map(shown.map(e => [e.id, e.platforms]));
  const only = args.only ? new Set(String(args.only).split(',').map(s => s.trim().replace(/^references\/(demos\/)?/, ''))) : null;
  const md = ['# Reference library' + (args.brief ? ' · shortlist view (full entries: library --only <id>,<id>)' : ''), ''];
  for (const id of ids.filter(x => platforms.has(x))) {
    const dir = PATHS.references('demos', id);
    if (!fs.existsSync(PATHS.internal(dir, 'flow.json'))) continue;
    if (only && !only.has(id)) continue;
    const { flow, chapters } = B.loadInputs(dir, null, { screens: false });
    const ef = B.editsFileOf(dir), edits = fs.existsSync(ef) ? readJSON(ef) : null;
    const eff = E.apply(flow, chapters, edits);
    const kf = PATHS.internal(dir, 'intelligence', 'reference-knowledge.json');
    const k = fs.existsSync(kf) ? readJSON(kf) : null;
    const mins = Math.round(eff.flow.steps.reduce((a, s) => a + seconds(s.appearance, (s.beacons || []).length), 0) / 60);
    md.push('## `' + PATHS.store(dir) + '`' + (k ? '' : ' — no reference knowledge (original capture; generate an AI reference with M05.1 first)'),
      '- ' + (eff.flow.title || '') + ' · ' + eff.flow.steps.length + ' steps · ' + new Set(eff.flow.steps.map(s => s.node_key)).size + ' screens · ' + eff.structure.chapters.length + ' chapters · ≈' + mins + ' min in full' + (edits ? ' · edits revision ' + edits.revision : ''));
    if (k) {
      const ids = new Set(eff.flow.steps.map(s => s.id)), src = flow.generated?.source_flow_id;
      const depth = c => src ? (c.steps || []).filter(x => ids.has('gs-' + sha(src + ':' + x).slice(0, 20))).length : null;
      const caps = '- Capabilities (role in the story, steps): ' + (k.capabilities || []).map(c => c.name + ' (' + [c.role, depth(c)].filter(x => x !== null && x !== undefined).join(', ') + ')').join('; ');
      if (k.storyline?.question) md.push('- Answers: ' + k.storyline.question);
      md.push('- Products: ' + (k.products || []).map(p => p.name).join('; ') + (platforms.get(id).length ? ' · ' + P.label(platforms.get(id)) : ''));
      if (args.brief) md.push(caps);
      else md.push('- Scenario: ' + (k.scenario?.title || '') + ' — ' + (k.scenario?.summary || ''),
        '- Personas in the scenario: ' + (k.scenario?.personas || []).join('; '), caps,
        '- Chapters: ' + eff.structure.chapters.map(c => c.title).join(' → '),
        ...(k.capabilities || []).map(c => '  - ' + c.name + (c.role ? ' [' + c.role + ']' : '') + ' · matters to ' + ((c.audiences || []).join(', ') || 'anyone') + ': ' + (c.why_it_matters || c.what || '')),
        '- Personalizable content: ' + (k.personalization_opportunities || []).map(p => p.kind + ' "' + p.label + '"').join(', '));
    }
    const flowOf = o => { const f = PATHS.internal(PATHS.references('demos', o), 'flow.json'); return fs.existsSync(f) ? readJSON(f) : null; };
    const same = ids.filter(o => o !== id && flowOf(o)?.generated?.source_flow_id === flow.generated?.source_flow_id && flow.generated?.source_flow_id);
    if (same.length) md.push('- Same recording as: ' + same.map(o => '`' + PATHS.store(PATHS.references('demos', o)) + '`').join(', ') + ' (alternative versions of one journey; never composed together)');
    md.push('');
  }
  console.log(md.join('\n'));
}

// ---------------------------------------------------------------------------------------------------
function demoPaths() {
  if (!args.output) die('--output <demo-dir> is required (e.g. ' + PATHS.outputHint('demos') + ')');
  const out = path.resolve(args.output);
  const cdir = PATHS.internal(out, 'customer');
  const request = readJSON(path.join(cdir, 'request.json'), 'the demo request (' + rel(path.join(cdir, 'request.json')) + ', written during discovery)');
  if (request.reference && request.references) die('request.json: use "reference" (one) or "references" (composition), not both');
  const list = request.references || [request.reference || die('request.json: "reference" missing')];
  if (request.references && (!Array.isArray(list) || list.length < 2)) die('request.json: "references" needs two or more references (use "reference" for one)');
  if (request.references && request.composition_approved !== true) die('request.json: composing several references needs the user\'s explicit approval of the composition plan ("composition_approved": true)');
  const refDirs = list.map(r => PATHS.resolveStored(r));
  if (new Set(refDirs).size !== refDirs.length) die('request.json: a reference is listed twice');
  for (const refDir of refDirs) if (out.startsWith(refDir + path.sep) || out === refDir) die('the customer demo must be outside its reference');
  const refDir = refDirs[0];
  let experience; try { experience = XP.of(request, out); } catch (e) { die(e.message); }
  const customer = experience.file && fs.existsSync(experience.file) ? readJSON(experience.file) : null;   // what is known about the context
  return { out, cdir, request, refDir, refDirs, customer, experience };
}
// The user's approval of the reference selection (CUSTOMER-DEMO.md 3), recorded in request.json "selection":
// { "approved": true, "approved_on": "YYYY-MM-DD", "references": [...], "revisions": { "<reference>": <edits revision> }, ... }.
// Generation (pack) needs it and must use exactly the approved references, in that order, at the approved revisions.
// Demos created before this rule have no "selection"; their builds keep working (they are never packed again).
function checkSelection(request, refDirs, revisionOf, when) {
  const s = request.selection;
  if (!s) { if (when === 'pack') die('request.json: the reference selection has not been approved. Present the comparison and recommendation (CUSTOMER-DEMO.md 3), ask the user, then record "selection": { "approved": true, … }'); return; }
  if (s.approved !== true) die('request.json: "selection.approved" must be true (the user\'s explicit approval)');
  if ((s.mode || null) !== (request.mode || null)) die('request.json: the mode "' + (request.mode || 'none') + '" differs from the approved one ("' + (s.mode || 'none') + '"): ask the user, then record the answer with factory.js approve');
  const approved = (s.references || []).map(r => PATHS.resolveStored(r));
  if (approved.length !== refDirs.length || approved.some((d, i) => d !== refDirs[i])) die('request.json: the reference(s) to use (' + refDirs.map(rel).join(', ') + ') differ from the approved selection (' + (s.references || []).join(', ') + '); ask the user again');
  for (const d of refDirs) {
    const key = Object.keys(s.revisions || {}).find(k => PATHS.resolveStored(k) === d);
    if (key === undefined) die('request.json: "selection.revisions" has no approved revision for ' + rel(d));
    const now = revisionOf(d);
    if (now !== s.revisions[key]) die('the reference ' + rel(d) + (when === 'pack' ? ' is at' : ' was pinned at') + ' edits revision ' + now + ', but revision ' + s.revisions[key] + ' was approved; show the user what changed and ask again');
  }
}
// screen file and viewport across the references of a demo
const previewOf = (R, n) => PATHS.internal(R.parts[R.nodePart.get(n) ?? 0].dir, 'previews', n + '.html');

// every text of the references' screens, as the content map meets it
// (with the strings that decide which entities can change a screen, and the screen's identity for the per-screen memos)
const bmId = bm => (bm ? sha(JSON.stringify(bm)).slice(0, 16) : '');
const shownTexts = R => R.parts.flatMap(P => { const pd = PATHS.internal(P.dir, 'previews'), bm = T.baselineMap(P.dir); return fs.readdirSync(pd).filter(f => f.endsWith('.html')).map(f => { const file = path.join(pd, f), st = BCX.stringsOf(file, bm); return { node: f.slice(0, -5), texts: st.texts, all: st.all, key: MEMO.fileHash(file) + ':' + bmId(bm) }; }); });
// screen numbers, consecutive ones as a range: S1-S4,S7
function spans(nums) {
  const l = [...nums].sort((a, b) => a - b), out = [];
  for (let i = 0, j; i < l.length; i = j + 1) { j = i; while (l[j + 1] === l[j] + 1) j++; out.push('S' + l[i] + (j > i ? '-S' + l[j] : '')); }
  return out.join(',');
}
// the references' screens, packed: [{ f, node, page, head, html }]
const screenRefs = R => R.parts.flatMap(P => { const d = PATHS.internal(P.dir, 'previews'), bm = T.baselineMap(P.dir); return fs.readdirSync(d).filter(f => f.endsWith('.html')).map(f => ({ f, node: f.replace(/\.html$/, ''), file: path.join(d, f), bm })); });
const screenFiles = R => screenRefs(R).map(x => ({ ...x, ...T.readPacked(x.file) }));

// what a screen's personalization depends on: its content and the entities that can change it (content.js)
const lookKey = (x, map, pl) => MEMO.key('screen-look', MEMO.fileHash(x.file), bmId(x.bm), x.node, BCX.lookParts(map, x.node, BCX.stringsOf(x.file, x.bm)), pl.full ? pl.full.source : null, pl.part ? pl.part.source : null, pl.terms ? pl.terms.source : null);
// Personalizes the screens of the quick check that are not remembered yet, side by side in worker threads (look-worker.js); personalizeScreens finds them remembered
async function warmLooks(refs, map) {
  const pl = BCX.plan(map), miss = refs.map(x => ({ x, k: lookKey(x, map, pl) })).filter(m => !MEMO.has('screen-look', m.k));
  const n = Math.min(Math.max(1, (require('os').availableParallelism?.() || require('os').cpus().length) - 1), 8, miss.length);
  if (miss.length < 4 || n < 2) return;
  const { Worker } = require('worker_threads'), key = new Map(miss.map(m => [m.x.f, m.k]));
  await Promise.all(Array.from({ length: n }, (_, i) => new Promise(done => {
    const items = miss.filter((m, j) => j % n === i).map(m => ({ file: m.x.file, node: m.x.node, f: m.x.f }));
    const w = new Worker(path.join(__dirname, 'look-worker.js'), { workerData: { map, scan: pl.full ? [pl.full.source, pl.full.flags] : null, items } });
    w.once('message', rows => { for (const r of rows) MEMO.put('screen-look', key.get(r.f), r.c); done(); }); w.once('error', done); w.once('exit', done);   // a worker that fails leaves its screens to the main thread
  })));
}
// The content map applied to every screen: the one personalization, for the build and for the author's quick check (no image rules there).
// files: screenFiles(R); with opts.memo (the quick check) screenRefs(R): each screen's result (hits, problems, entered values, the texts it
// shows) is remembered by the screen's content and by the entities that can change it, so an unchanged screen is neither read nor walked again.
function personalizeScreens(files, map, { imageRules = [], inPlaceOnly = new Set(), memo = false } = {}) {
  const hits = [], problems = [], emptied = [], clearedImages = [], entered = new Map(), screens = [], pl = BCX.plan(map);
  for (const x0 of files) {
    const { node } = x0; let c = null, k = null;
    if (memo) { k = lookKey(x0, map, pl); c = MEMO.get('screen-look', k); }
    let x = x0;
    if (!c) {
      if (x.html === undefined) x = { ...x0, ...T.readPacked(x0.file) };
      const im = T.emptyImages(x.html, imageRules.filter(r => !r.screens || r.screens.includes(node)), inPlaceOnly.has(node) ? { inPlace: true, reason: 'the empty state would move content under sticky product UI on this screen' } : {});
      im.emptied.forEach(e => emptied.push({ ...e, node })); im.cleared.forEach(e => clearedImages.push({ ...e, node }));
      const r = T.personalize(im.html, T.compile(map, node), node, { collect: true, scan: pl.full });
      const before = T.entered(x.html), after = T.entered(r.html);   // search queries, filters, form fields
      c = { hits: memo ? BCX.distinctHits(r.hits) : r.hits, problems: r.problems, entered: before.map((e, i) => ({ ...e, after: after[i]?.value ?? e.value })), finals: BCX.keepFinals(r.finals, pl), match: r.match, ...(memo ? {} : { html: r.html }) };
      if (k) MEMO.put('screen-look', k, c);
    }
    c.hits.forEach(h => hits.push({ ...h, node })); problems.push(...c.problems);
    for (const e of c.entered) { const key = e.kind + '|' + e.field + '|' + e.value + '|' + e.after, row = entered.get(key) || { kind: e.kind, value: e.value, field: e.field, id: e.id, after: e.after, files: new Set() }; row.files.add(x0.f); row.screens = row.files.size; entered.set(key, row); }
    screens.push({ f: x0.f, node, page: x.page, head: x.head, html: c.html, finals: c.finals, match: c.match });
  }
  return { hits, problems, emptied, clearedImages, entered, screens };
}
// entered values that stay although the content they match was personalized
function enteredEcho(rows, ents) {
  const out = [], wordsOf = v => v.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2);
  for (const r of rows.values()) {
    if (r.after !== r.value || /@/.test(r.value) || !/\p{L}/u.test(r.value)) continue;   // a page number or a zoom level is a product setting
    const echo = ents.find(e => e.from !== e.to && wordsOf(r.value).some(w => wordsOf(e.from).includes(w)));
    if (echo) out.push(r.kind + ' "' + r.value + '"' + (r.field ? ' in "' + r.field + '"' : '') + ' on ' + r.screens + ' screen(s) is unchanged, but the content it matches was personalized ("' + echo.from + '" → "' + echo.to + '"): map it so the query fits the results');
  }
  return out;
}
// A word-level replacement must never reach the product's own text (L-140): renaming the record "Product" must not change "Product 360" or "Data Product Summary".
// The test is the role of the element and who owns the text (content/native.js productText), not a word: a UI element of the evidence (or a native label of the
// product's concepts) that no record of the business world owns is the product's. A label the product lets the customer configure is declared class "configured".
function productTextErrors(hits, R, worlds, configured) {
  const N = require('../content/native.js'), products = [...new Set(worlds.flatMap(x => WORLD.products(x.world)))], native = require('../knowledge/concepts.js').native(products),
    z = t => N.norm(String(t).replace(/[\u200b-\u200d\u2060\ufeff]/g, '')), owned = new Set(worlds.flatMap(x => x.world.entities.map(e => z(e.from)))), seen = new Map();
  for (const h of hits) {
    if (!h.entity || h.element || !h.id || configured.has(h.entity) || z(h.entity).startsWith(z(String(h.before).replace(/…$/, '')))) continue;   // an entry that is the whole text (its recorded before may be cut) owns it; a word inside a longer text does not
    const it = C.itemOn(R.screens.get(h.node), h.id);
    if (!N.productText(z(h.before), it, { owned, native })) continue;
    const k = h.entity + '\u0000' + h.before, x = seen.get(k) || seen.set(k, { ...h, kind: it ? it.kind : 'native label', nodes: new Set() }).get(k);
    x.nodes.add(h.node);
  }
  return [...seen.values()].map(x => 'content: the entry "' + x.entity + '" also changes the product\'s own text "' + x.before.slice(0, 70) + '" (' + x.kind + ', ' + x.nodes.size + ' screen(s)), which no record of the business world owns: scope the entry to its record (asset and field, match exact), or, when the product lets the customer configure that label, declare it class "configured" with its basis');
}
// the author's view of a content map: what it replaces and what it leaves, without a build
const demoOrder = flat => [...new Set(flat.map(s => s.node))];
// Texts on the shown screens that still hold a source term or a raw entity, one line per element/record (capture id), S numbers as in pack.md
const worldTexts = items => { const m = new Map(); for (const x of items) { const k = (x.id || '?') + '\u0000' + x.text, e = m.get(k) || { ...x, nodes: new Set() }; e.nodes.add(x.node); m.set(k, e); } return [...m.values()]; };   // the same text of the same element on several screens counts once
const worldLines = (items, no) => {
  const by = new Map(), at = nodes => { const l = [...nodes].map(no).sort((p, q) => parseInt(p.slice(1) || 1e9) - parseInt(q.slice(1) || 1e9)); return l.length > 4 ? l.slice(0, 3).join(', ') + ' and ' + (l.length - 3) + ' more' : l.join(', '); };
  for (const x of worldTexts(items)) (by.get(x.id || '?') || by.set(x.id || '?', []).get(x.id || '?')).push(x);
  return [...by].map(([id, l]) => ({ first: Math.min(...l.flatMap(x => [...x.nodes].map(n => parseInt(no(n).slice(1)) || 1e9))), line: '#' + id + ': ' + l.map(x => '"' + x.text + '" [' + [...(x.terms.length ? ['source term: ' + x.terms.join(', ')] : []), ...(x.raw ? ['raw HTML entity'] : [])].join('; ') + '] · ' + at(x.nodes)).join(' | ') }))
    .sort((p, q) => p.first - q.first).map(x => x.line);
};
const worldWarning = (n, file) => n + ' texts on shown screens still use source-world terms (see ' + file + '): review, adapt what belongs to the customer\'s world';
const gateLine = (bw, u) => bw.no(u.node) + ' ' + u.ref + (u.asset ? ' (' + u.asset + ' · ' + u.field + ')' : u.field ? ' (' + u.field + ')' : '') + (bw.ownerOf && bw.ownerOf(u) ? ' · part ' + bw.ownerOf(u) : '') + ' "' + u.text.replace(/\s+/g, ' ').slice(0, 140) + '"' + (u.after ? ' (derived: "' + u.after.replace(/\s+/g, ' ').slice(0, 140) + '")' : '');
const configLines = map => BCX.configured(map).adapted.map(e => '"' + e.from + '" → "' + e.to + '" · basis: ' + e.basis);
// how much of the recorded inventory keeps its recorded names on the shown screens, by record type (3 records or more): the industry
// portfolio's measure, for the main session, the reviewer and the summary (L-136) → [{ type, all, kept: [names] }], most records first
function recordNames(W, screens, untouched) {
  const shown = new Set(screens.flatMap(s => s.all || [])), keptNames = new Set(untouched.filter(u => u.field === 'name').map(u => u.text)), by = new Map();
  for (const w of W || []) { if (w.field !== 'name' || !w.asset || !shown.has(w.from)) continue; const t = String(w.asset).split(':')[0], o = by.get(t) || by.set(t, { type: t, assets: new Set(), kept: new Set() }).get(t);
    o.assets.add(w.asset); if (keptNames.has(w.from)) o.kept.add(w.from); }
  return [...by.values()].filter(o => o.assets.size >= 3).sort((a, b) => b.assets.size - a.assets.size).map(o => ({ type: o.type, all: o.assets.size, kept: [...o.kept] }));
}
function writeCheck(file, look, map, order, world = { items: [], no: () => 'S?' }, bw = null) {
  const L = BCX.leftovers(map, look.screens), S = n => (order.includes(n) ? 'S' + (order.indexOf(n) + 1) : 'outside'), at = nodes => { const l = [...new Set(nodes.map(S))]; return l.length > 6 ? l.length + ' screens' : l.join(', '); };
  const done = new Map(); for (const h of look.hits) { const k = h.before + '" → "' + h.after; const d = done.get(k) || done.set(k, { nodes: [], n: 0 }).get(k); d.nodes.push(h.node); d.n += h.n || 1; }   // h.n: occurrences of a remembered hit
  const sec = (t, l, none) => ['', '## ' + t + ' (' + l.length + ')', '', ...(l.length ? l.map(x => '- ' + x) : ['- ' + none])];
  fs.writeFileSync(file, ['# What the screens will show', '', 'Written by `customer build --check`: the content map applied to every captured screen, hidden text included. S numbers: the first two sections use the pack\'s (pack/screens/S<n>.md); every other section numbers the screens in the demo\'s own order ("outside" = no step shows it).',
    ...['', '## On shown screens: texts still in the source world (' + worldTexts(world.items).length + ')', '', 'Texts of the screens the story shows (silent steps included) that still hold a `source_terms` term or a raw HTML entity ("&amp;"), by element (#capture id). S numbers as in pack.md. A review aid: adapt what belongs to the customer\'s world, keep what is product or genuinely shared.', '',
      ...(world.items.length ? worldLines(world.items, world.no).map(x => '- ' + x) : ['- none' + ((map.source_terms || []).length ? '' : ' (no `source_terms` in the content map: only raw HTML entities are looked for)')])],
    ...(bw ? sec('Must follow the customer\'s world: texts that carry the source world, left as captured', bw.untouched.filter(u => u.flagged).map(u => gateLine(bw, u) + ' [' + u.flagged.join(', ') + ']'), 'none') : []),
    ...(bw ? (l => sec('For review: world texts left as captured without a source term (context-neutral content may stay)', l.length > 200 ? [...l.slice(0, 200), '… ' + (l.length - 200) + ' more'] : l, 'none'))(bw.untouched.filter(u => !u.flagged).map(u => gateLine(bw, u))) : []),
    ...(bw ? sec('Lists out of name order after renaming', bw.lists.map(l => bw.no(l.node) + ' ' + l.type + ': ' + l.names.map(x => '"' + x + '"').join(', ')), 'none') : []),
    ...(bw && bw.names ? sec('Record names kept as recorded, by type (the industry portfolio decides them: CUSTOMER-DEMO-86)', bw.names.map(x => x.type + ': ' + x.kept.length + ' of ' + x.all + (x.kept.length ? ' (' + x.kept.slice(0, 12).map(n => '"' + n + '"').join(', ') + (x.kept.length > 12 ? ', …' : '') + ')' : '')), 'none') : []),
    ...sec('Configuration adapted', configLines(map), 'none'),
    ...sec('Names that are still there', L.names.map(x => '"' + x.text + '" · ' + at(x.nodes)), 'none'),
    ...sec('Left as captured, with a source term', L.terms.map(x => '"' + x.text + '" · ' + at(x.nodes)), (map.source_terms || []).length ? 'none' : 'not checked (no `source_terms` in the content map)'),
    ...sec('Entered values', [...look.entered.values()].filter(r => /\p{L}/u.test(r.value)).map(r => (/@/.test(r.value) ? 'an e-mail address' : '"' + r.value + '"') + (r.after !== r.value ? ' → "' + r.after + '"' : ' (unchanged)') + ' · ' + r.screens + ' screen(s)'), 'none'),
    ...sec('Replaced', [...done].sort((a, b) => b[1].n - a[1].n).map(([k, d]) => '"' + k + '" · ' + at(d.nodes)), 'nothing')].join('\n') + '\n');
  return L;
}

const authoringFrom = () => fs.readFileSync(PATHS.engine('factory', 'standards', 'demos', 'CUSTOMER-DEMO.md'), 'utf8').split('\n').findIndex(l => l.startsWith('## Authoring')) + 1;
// the pictures of a reference's steps (review.js): kept in the cache, made here when they are missing, while the pack is written
const picturesOf = P => PATHS.cache('review', path.basename(P.dir));
const pictures = R => Promise.all(R.parts.filter(P => fs.existsSync(path.join(P.dir, 'demo.html')) && !fs.existsSync(path.join(picturesOf(P), 'steps.md'))).map(P => new Promise(done =>
  execFile(process.execPath, [path.join(__dirname, 'review.js'), '--input', P.dir], e => { if (e) console.warn('No pictures of ' + path.basename(P.dir) + ': ' + String(e.message).slice(0, 200)); done(); }))));
// The business world in the pack, owned by records: pack/parts/U<k>.md gives each part author whole records (every text of a record that a
// screen shows, short and long, hidden and scrolled included), the shown texts that glue a record's name to more words, and, in one part, the
// configuration that carries the source world with the labels and values beside it. pack/world.md is the index (names, parts) for the story
// author; pack/parts/index.json says which part owns each text (the build names it). Derived forms (technical names, composite texts) are the engine's.
const PART_BYTES = 30000, PART_MAX = 5;
function writeWorldPack(R, scr, pdir, worlds, request) {
  const W = worlds.flatMap(x => x.world.entities.map(e => ({ ...e, rec: x.rec })));
  const flag = BCX.flagger(worlds, adapts(request)), derived = w => (w.technical && w.of) || w.parts, flagF = BCX.flagger(worlds, adapts(request), { family: true });
  const shownAll = shownTexts(R), at = new Map(), worldText = new Set(W.map(w => w.from));
  for (const s of shownAll) for (const t of s.all) if (worldText.has(t)) (at.get(t) || at.set(t, []).get(t)).push(s.node);
  const S = n => (scr.includes(n) ? scr.indexOf(n) + 1 : null), where = t => { const l = [...new Set(at.get(t) || [])], n = l.map(S).filter(Boolean); return (n.length ? spans(n) : '') + (l.some(x => !S(x)) ? (n.length ? ' + ' : '') + 'outside the storyline' : ''); };
  const records = new Map();   // asset → { asset, type, name, texts: [world entries a screen shows], glued: [shown texts], bytes }
  for (const w of W) { if (!at.has(w.from) || (w.technical && w.of) || (w.parts && !flag(w.from).length)) continue; const a = w.asset || '(no asset)';   // a composite only when it carries the source world
    const r = records.get(a) || records.set(a, { asset: a, type: w.type || a.split(':')[0], name: null, texts: [], glued: [], bytes: 0 }).get(a);
    r.texts.push(w); r.bytes += w.from.length; if (w.field === 'name' && !r.name) r.name = w.from; }
  // a shown text that is not in the world but starts with a record's name glued to more words (a heading run together with a summary): exact, whole
  const nameOf = [...records.values()].filter(r => r.name && r.name.length >= 4).sort((a, b) => b.name.length - a.name.length), glued = new Map();
  for (const s of shownAll) for (const t of s.all) { if (worldText.has(t) || glued.has(t) || t.length > 4000) continue;
    const r = nameOf.find(x => t.startsWith(x.name) && /^\p{Lu}|^\p{N}/u.test(t.slice(x.name.length))) || (flagF(t).length ? nameOf.find(x => x.name.length >= 8 && t.length > x.name.length && t.includes(x.name)) : null);
    if (r) { glued.set(t, r.asset); (at.get(t) || at.set(t, []).get(t)).push(s.node); } }
  for (const [t, a] of glued) { const r = records.get(a); r.glued.push(t); r.bytes += t.length; }
  // the configuration that carries the source world, with the labels and values on the same screens (a group is adapted together)
  const cfg = BCX.configTexts(worlds), cfgAt = new Map(); for (const s of shownAll) { const all = new Set(s.all); for (const c of cfg) if (all.has(c.from)) (cfgAt.get(c.from) || cfgAt.set(c.from, new Set()).get(c.from)).add(s.node); }
  const must = cfg.filter(c => cfgAt.has(c.from) && flag(c.from).length), mustScreens = new Set(must.flatMap(c => [...cfgAt.get(c.from)]));
  const beside = cfg.filter(c => cfgAt.has(c.from) && !flag(c.from).length && [...cfgAt.get(c.from)].some(n => mustScreens.has(n)));
  for (const c of [...must, ...beside]) at.set(c.from, [...cfgAt.get(c.from)]);
  // related records stay with one author: a record whose name builds on another record's name (its model, its registry, its data set)
  const root = new Map(), find = a => { while (root.has(a) && root.get(a) !== a) a = root.get(a); return a; };
  const base = nameOf.filter(r => r.name.length >= 8 && /\s/.test(r.name.trim()));
  for (const r of nameOf) { const b = base.find(x => x !== r && x.name.length < r.name.length && r.name.startsWith(x.name + ' ')); if (b) root.set(find(r.asset), find(b.asset)); }
  const clusters = new Map(); for (const r of records.values()) { const c = find(r.asset); (clusters.get(c) || clusters.set(c, []).get(c)).push(r); }
  // balanced parts: the configuration first, then the groups of records, heaviest first, onto the lightest part
  const groups = [...clusters.values()].map(l => ({ l: l.sort((a, b) => b.bytes - a.bytes), bytes: l.reduce((n, r) => n + r.bytes, 0) })).sort((a, b) => b.bytes - a.bytes);
  const recs = groups.flatMap(g => g.l), cfgBytes = [...must, ...beside].reduce((n, c) => n + c.from.length, 0);
  const total = recs.reduce((n, r) => n + r.bytes, 0) + cfgBytes, k = Math.max(1, Math.min(PART_MAX, Math.ceil(total / PART_BYTES)));
  const parts = Array.from({ length: k }, (_, i) => ({ no: i + 1, recs: [], cfg: i === 0 && cfgBytes > 0, bytes: i === 0 ? cfgBytes : 0 }));
  for (const g of groups) { const p = parts.reduce((a, c) => c.bytes < a.bytes ? c : a); for (const r of g.l) { p.recs.push(r); r.part = p.no; } p.bytes += g.bytes; }
  const index = {}; for (const r of recs) { for (const w of r.texts) index[WORLD.refOf(w.from)] = r.part; for (const t of r.glued) index[WORLD.refOf(t)] = r.part; }
  for (const w of W) if (derived(w) && !index[WORLD.refOf(w.from)]) { const r = records.get(w.of || w.asset); if (r) index[WORLD.refOf(w.from)] = r.part; }   // a derived form follows its record
  for (const c of [...must, ...beside]) index[WORLD.refOf(c.from)] = 1;
  // every other text of the storyline screens that carries the source world has one owner too (the build checks it like a world text): a kept
  // text of any class (a frame section label "Why this EU AI Act category."), a label of the frame's family ("EU Market Status"). It goes to the
  // part of a record shown on the same screen, else to part 1.
  const recAt = new Map(); for (const r of recs) for (const t of [...r.texts.map(w => w.from), ...r.glued]) for (const n of at.get(t) || []) if (!recAt.has(n)) recAt.set(n, r.part);
  const others = new Map(), worldFrom = new Set(W.map(w => w.from));
  for (const s of shownAll) { if (!S(s.node)) continue; for (const t of s.all) { if (worldFrom.has(t) || index[WORLD.refOf(t)] || t.length > 4000 || !flagF(t).length) continue;
    const o = others.get(t) || others.set(t, { text: t, part: recAt.get(s.node) || 1 }).get(t); (at.get(t) || at.set(t, []).get(t)).push(s.node); } }
  for (const o of others.values()) { index[WORLD.refOf(o.text)] = o.part; parts[o.part - 1].bytes += o.text.length; }
  // a record's own configured values (on its own pages): listed with the record, so a data finding about it reaches its author
  const pages = pagesOf(R, worlds), cfgOwn = new Map();
  for (const r of recs) { const p = new Set(pages.get(r.asset) || []); if (!p.size) continue; const l = cfg.filter(c => !flag(c.from).length && [...(cfgAt.get(c.from) || [])].some(n => p.has(n) && S(n))).map(c => c.from); if (l.length) cfgOwn.set(r.asset, [...new Set(l)].slice(0, 40)); }
  const unowned = W.filter(w => !derived(w) && at.has(w.from) && flagF(w.from).length && !index[WORLD.refOf(w.from)]).length;
  const pd = path.join(pdir, 'parts'); fs.rmSync(path.join(pdir, 'prose'), { recursive: true, force: true }); fs.rmSync(pd, { recursive: true, force: true }); fs.mkdirSync(pd, { recursive: true });
  fs.writeFileSync(path.join(pd, 'index.json'), JSON.stringify(index) + '\n');
  const fixed = Array.isArray(request && request.names) ? request.names.filter(n => n && n.from && n.to) : [];
  const shared = sharedNames(worlds, parts, fixed);
  // the industry portfolio (CUSTOMER-DEMO-86): the records the brief renames; the other brief names (terms, stems, labels) are listed in each part
  const recNames = new Set(recs.map(r => r.name).filter(Boolean)), renamedTo = new Map(fixed.filter(n => recNames.has(n.from)).map(n => [n.from, n.to])), otherFixed = fixed.filter(n => !recNames.has(n.from));
  // a record's profile for the portfolio: what the recording classifies it as (its first reasoning or classification text), so a name keeps its kind
  const profileOf = r => { const t = r.texts.find(w => /^(reasoning|classification-rationale|ai-reasoning)$/.test(w.field || '')); return t ? t.from.replace(/\s+/g, ' ').slice(0, 110) : ''; };
  const q = t => JSON.stringify(t.replace(/\s+/g, ' ')), qx = t => JSON.stringify(t),   // qx: as recorded (a from entry copies it exactly, line breaks included)
    fl = t => { const f = flag(t), raw = t.match(/&(?:#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/i); return (f.length ? ' **[source: ' + f.join(', ') + ']**' : '') + (raw ? ' **[recorded with the code "' + raw[0] + '": write "' + T.decode(raw[0]) + '"]**' : ''); };
  const head = worlds.map(x => '`' + x.rec + '`: organization "' + x.world.organization + '", industry ' + x.world.industry + '; tell-tale terms ' + (x.world.terms || []).join(', ') + (adapts(request) && (x.world.frame_terms || []).length ? '; frame terms (the approved frame adapts them) ' + x.world.frame_terms.join(', ') : ''));
  for (const p of parts) fs.writeFileSync(path.join(pd, 'U' + p.no + '.md'), ['# Business world · part ' + p.no + ' of ' + k + ': ' + p.recs.length + ' records' + (p.cfg ? ' and the configuration' : '') + ' (' + Math.round(p.bytes / 1024) + ' KB)', '',
    'Recorded world: ' + head.join(' · ') + '. S: the screens that show a text (hidden and scrolled ones included). **[source: …]** marks the terms that carry the source world (the build refuses them left as captured).', '',
    '## How to write (CUSTOMER-DEMO-86, CUSTOMER-DEMO-87, PERSONALIZATION-15)', '',
    '- Write `_internal/customer/content-map.d/U' + p.no + '.json`: `{ "entities": [ … ] }`, nothing else. You write the texts of your records; the shared decisions are the main session\'s, in the brief (the industry portfolio, request `names`, already in `content-map.json`): record names, identifier stems, people and frame labels. Never choose another name for a record or a shared term; the engine carries every new name into every text, the derived forms and the story.' + (otherFixed.length ? ' Shared names and labels: ' + otherFixed.map(n => q(n.from) + ' → ' + q(n.to)).join('; ') + '.' : ''),
    '- **Records whole.** For each record, every text that describes the recorded world gets the planned industry\'s version, by ref: `{ "ref": "<ref>", "to": "…" }` (or `{ "asset", "field", "to" }` for every text of that field). A record the brief renames (marked **→**) is written for its new name: purpose, description, goals, benefits, data, people, figures and evidence; the build refuses the texts that say what it is (description, purpose, summary…) left as captured. One record reads as one coherent thing and agrees with the story.',
    '- **The planned industry, not only the source terms.** A business text of the recorded industry (its customers, products, channels, processes) is rewritten even without a [source] mark. Only what fits the planned industry as written gets no entry: neutral statuses, generic control wording shared by many records, product and technology terms.',
    '- **Glued texts** (a record\'s name run together with more words): `{ "from": "<the exact text>", "to": "…" }`, consistent with the record\'s own texts.',
    ...(p.cfg ? ['- **Configuration** (labels, groups and option values the organization defined): give each one marked [source] a customer-appropriate equivalent, `{ "from": "<exact text>", "to": "…", "class": "configured", "basis": "<what documents it: the product concept or the recorded setting>" }`; adapt a marked label\'s neighbours too when the group would no longer make sense, and re-read every value a relabelled field shows on the records (a value must not keep the old frame\'s wording or obligations, nor relabel them as the new frame\'s); one record\'s own configured value is `{ "asset", "from", "to", "class": "configured", "basis" }`. Product-defined values stay.'] : []),
    ...(shared.length ? ['- **Shared names the brief has not decided yet:** ' + shared.map(x => q(x.name)).join(', ') + '. Keep each as recorded and say so in your summary (the main session decides them).'] : []),
    '- Same kind and length as the recorded text; figures of the same scale; nothing real about the customer invented. Validate once at the end: `node factory/factory.js customer build <demo> --check --part ' + p.no + '` (it lists what of yours still carries the source world, and renamed records not yet written whole).', '',
    ...p.recs.flatMap(r => ['## `' + r.asset + '`' + (r.name ? ' · ' + q(r.name) : '') + (r.name && renamedTo.has(r.name) ? ' **→ ' + q(renamedTo.get(r.name)) + '** (renamed in the brief: write the record whole)' : ''), '',
      ...r.texts.map(w => '- ' + (w.field || '?') + (w.parts ? ' (composite: the engine writes it from this record\'s translated texts; write it whole only if a source term stays)' : '') + ' `' + WORLD.refOf(w.from) + '` · ' + (where(w.from) || '-') + ' · ' + q(w.from) + fl(w.from)),
      ...r.glued.map(t => '- glued (exact) · ' + where(t) + ' · ' + qx(t) + fl(t)),
      ...(cfgOwn.has(r.asset) ? ['- configured on its own page (change one only where the record needs it: `{ "from": "<exact>", "to": "…", "asset": "' + r.asset + '", "class": "configured", "basis": "…" }`; it applies on this record\'s pages only): ' + cfgOwn.get(r.asset).map(qx).join(', ')] : []), '']),
    ...(l => l.length ? ['## Other texts on these screens that carry the source world (' + l.length + ')', '', 'Kept texts, labels of the source frame and summaries that are not a record\'s own: translate by ref (`{ "ref": "<ref>", "to": "…" }`) or keep one on purpose. The build checks them like the texts above.', '',
      ...l.map(o => '- `' + WORLD.refOf(o.text) + '` · ' + where(o.text) + ' · ' + qx(o.text) + ' **[source: ' + flagF(o.text).join(', ') + ']**'), ''] : [])([...others.values()].filter(o => o.part === p.no)),
    ...(p.cfg ? ['## Configuration that carries the source world (' + must.length + ')', '', ...must.map(c => '- ' + where(c.from) + ' · ' + qx(c.from) + fl(c.from)), '',
      '## Other configuration on the same screens (' + beside.length + ')', '', 'Fits as written unless a marked label\'s group needs it (a value of a renamed label, a list that names the source frame): ' + beside.map(c => qx(c.from)).join(', '), ''] : [])].join('\n') + '\n');
  // the index: the main session plans the industry portfolio from it (record names by type, where they are shown, their profile), the story author reads it
  const md = ['# Business world of the reference: records and their parts', '', ...head.map(h => '- ' + h), '',
    'The industry portfolio (CUSTOMER-DEMO-86) is planned from this index: each record\'s new name goes in request `names`, keeping its kind and profile (risk, stage, the decisions it supports); records shown on many screens first. **→** marks the names the brief has decided. Each record is written whole by the author of its part (`pack/parts/U<k>.md`).', ''];
  const byType = new Map(); for (const r of recs) (byType.get(r.type) || byType.set(r.type, []).get(r.type)).push(r);
  const nScreens = r => r.name ? new Set((at.get(r.name) || []).filter(S)).size : 0;
  for (const [t, l] of byType) md.push('## ' + t + ' (' + l.length + ')', '', ...l.map(r => '- `' + r.asset + '` ' + (r.name ? q(r.name) : '') + (r.name && renamedTo.has(r.name) ? ' **→ ' + q(renamedTo.get(r.name)) + '**' : '') + ' · part ' + r.part + ' · ' + (r.name ? (where(r.name) || '-') + ' (' + nScreens(r) + ' screens)' : '') + (profileOf(r) ? ' · profile: ' + q(profileOf(r)) : '')), '');
  fs.writeFileSync(path.join(pdir, 'world.md'), md.join('\n') + '\n');
  const texts = recs.reduce((n, r) => n + r.texts.length + r.glued.length, 0);
  return { records: recs.length, texts, others: others.size, unowned, configuration: must.length + beside.length, parts: k, shared, portfolio: renamedTo.size, named: recNames.size, howTo: ['## Business world (prepared with the reference): how this demo is written', '',
    '- The recorded world is inventoried once: ' + recs.length + ' records with ' + texts + ' shown texts and ' + (must.length + beside.length) + ' configuration texts, in ' + k + ' part(s) of about the same size (`pack/parts/U1.md` … `U' + k + '.md`); `pack/world.md` is the index. You do not search the screens for texts.',
    '- **The industry portfolio** (the brief\'s shared decisions, request `names`: ' + renamedTo.size + ' of ' + recNames.size + ' record names, and the shared terms, stems, people and frame labels) is already in `content-map.json`; the story author and every part author use it. The engine carries each new name into every translated text, the derived forms and the story.',
    '- **Parts** (one author each, side by side, while the story is written): `content-map.d/U<k>.json`, the texts of its records, written for the planned industry.',
    '- **What must change**: a text that carries the source world (its tell-tale terms; the frame terms when the approved frame adapts), and the own texts of a record the brief renames, are written or kept on purpose (`"keep": [{ "ref", "reason" }]`); the build refuses one left as captured. Texts that fit the planned industry as written stay without a reason; `--check` lists them for review in check.md, with the record names kept as recorded by type.',
    '- Entries with `from` still work and win over the world (a text the world does not list, an element, an image).'] };
}
// Names that several parts would each translate on their own (L-133): a tell-tale term of the recorded world, a word built on one
// ("RetailCo", "retail_demo") and an identifier stem that several records share ("enriched_sales_…"), in the texts of two parts or
// more and not fixed in the brief. They belong in request "names" before the part authors start. → [{ name, parts: [k], kind }]
function sharedNames(worlds, parts, fixed) {
  const terms = [...new Set(worlds.flatMap(x => x.world.terms || []))].filter(t => t && t.length >= 3), lc = t => t.toLowerCase();
  const termRe = terms.map(t => [t, new RegExp('(?<![\\p{L}\\p{N}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'iu')]);
  const isFixed = n => fixed.some(f => lc(f.from) === lc(n) || (n.length >= 6 && lc(f.from).includes(lc(n))) || lc(n).startsWith(lc(f.from)));
  const seen = new Map(), add = (name, kind, p, a) => { const o = seen.get(name) || seen.set(name, { name, kind, parts: new Set(), assets: new Set() }).get(name); o.parts.add(p); o.assets.add(a); };
  for (const p of parts) for (const r of p.recs) for (const t of [...r.texts.map(w => w.from), ...r.glued]) {
    for (const [term, re] of termRe) if (re.test(t)) add(term, 'term', p.no, r.asset);
    for (const [w] of t.matchAll(/[\p{L}\p{N}]+(?:[_.-][\p{L}\p{N}]+)*/gu)) {
      const seg = w.split('.')[0], stem = seg.includes('_') ? seg.split('_').slice(0, 2).join('_') : seg, low = lc(stem);
      const term = terms.find(x => low.includes(lc(x)) && low !== lc(x) && !/^(e?s|ers?|ing)$/.test(low.replace(lc(x), '')));
      if (term) add(stem, 'built on "' + term + '"', p.no, r.asset);
      else if (/^[a-z][a-z0-9]*_[a-z][a-z0-9]*_/.test(seg)) add(stem, 'identifier stem', p.no, r.asset);
    }
  }
  return [...seen.values()].filter(o => o.parts.size > 1 && (o.kind !== 'identifier stem' || o.assets.size >= 3) && !isFixed(o.name)).map(o => ({ name: o.name, kind: o.kind, parts: [...o.parts].sort() }));
}
// the names fixed in the brief (request "names": [{ "from": "<recorded name>", "to": "…" }]), by identity when the world names that text
function briefNames(request, worlds) {
  const l = Array.isArray(request && request.names) ? request.names.filter(n => n && n.from && n.to) : [];
  // "naming" (business | technical | code; BUSINESS-CONTENT-14) travels with the name: an identifier stem is declared technical
  return l.map(n => { const w = worlds.flatMap(x => x.world.entities).find(e => e.field === 'name' && e.asset && e.from === n.from), k = n.naming ? { naming: n.naming } : {}; return w ? { asset: w.asset, field: 'name', to: n.to, brief: true, ...k } : { from: n.from, to: n.to, brief: true, ...k }; });
}
// complete discovery of the storyline screens (content below the fold, scrollable panels, data images): one cached render per screen
function discoverScreens(R, scr) {
  const vpOf = new Map(R.parts.flatMap(P => readJSON(PATHS.internal(P.dir, 'captures-manifest.json')).captures.map(c => [c.node_key, c.viewport])));
  return D.reference(scr.filter(n => fs.existsSync(previewOf(R, n))).map(n => ({ node: n, file: previewOf(R, n), viewport: vpOf.get(n) })));
}
// prepare --reference <dir>: what every customer demo of a reference derives from the reference alone, made once and kept in the cache
// (.cache/render, .cache/memo, .cache/review): the discovery renders, the pictures of its steps, each screen's texts and content hash and its
// business world's texts. A demo's pack then finds them ready (L-133). Read-only for the reference; safe to run again (cached work is skipped).
async function prepare() {
  const t0 = Date.now(), refDir = path.resolve(args.reference || die('--reference <reference dir> is required'));
  const R = combine([loadReference(refDir, null)]), scr = [...new Set(R.eff.flow.steps.map(s => s.node_key))];
  const shots = pictures(R);
  await discoverScreens(R, scr);
  shownTexts(R); screensHash(refDir);
  const worlds = worldsOf(R); for (const w of worlds) WORLD.check(w.rec);
  await shots;
  console.log('Prepared for customer demos: ' + PATHS.store(refDir) + ' · ' + scr.length + ' screens' + (worlds.length ? ' · business world ' + worlds.map(w => w.rec).join(', ') : ' · no business world yet') + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
async function pack() {
  const { out, cdir, request, refDirs, customer, experience } = demoPaths();
  const R = combine(refDirs.map(d => loadReference(d, null)));
  checkSelection(request, refDirs, d => R.parts.find(P => P.dir === d)?.edits?.revision || 0, 'pack');
  { const PR = require('../library/products.js'), misplaced = PR.place(out, PR.ofReferences(refDirs.map(d => PATHS.store(d)))); if (misplaced) die('this demo folder: ' + misplaced); }
  { const bad = G.requestProblems(request, request.references || [request.reference]); if (bad.length) die('request.json:\n- ' + bad.join('\n- ')); }
  // the business world of each recording: prepared once in the reference lifecycle; without it the author would rediscover the recorded world (L-122)
  const worlds = worldsOf(R), noWorld = [...new Set(R.parts.map(recordingOf).filter(Boolean))].filter(r => !worlds.some(w => w.rec === r));
  if (noWorld.length && !args['without-world']) die('the business world of ' + noWorld.join(', ') + ' is not prepared. Prepare it once (factory/standards/shared/SAMPLE-CONTENT.md, demo recordings): node factory/content/world.js --recording ' + noWorld[0] + ', then --check. It travels with the reference in bundles. Only to continue without it (slower, nothing reused): customer pack … --without-world');
  for (const w of worlds) { const c = WORLD.check(w.rec); if (c.E.length) die('the business world of ' + w.rec + ' does not pass its check (node factory/content/world.js --recording ' + w.rec + ' --check):\n- ' + c.E.slice(0, 8).join('\n- ')); }
  XP.ensureProfile(experience);
  const shots = pictures(R);
  const pins = R.parts.map(pinOf), pin = pins[0];
  const steps = R.eff.flow.steps;
  const scr = [...new Set(steps.map(s => s.node_key))];
  const sname = n => R.screens.get(n)?.name || R.captureNames[n] || n;
  const label = (n, id) => { const it = C.itemOn(R.screens.get(n), id); return it ? it.kind + ' "' + it.label + '"' : '(element not in the evidence)'; };
  const md = ['# Experience personalization pack', '',
    'Follow factory/standards/demos/CUSTOMER-DEMO.md (Authoring). Write `customer-story.json` and `content-map.json` in this folder, then run `node factory/factory.js customer build ' + PATHS.store(out) + ' --check`.', '',
    '## How to work', '',
    '- **Read** CUSTOMER-DEMO.md from line ' + authoringFrom() + ' ("Authoring"), NARRATION.md and PERSONALIZATION.md; with this pack that is everything the task needs.',
    '- **Plan first, then read what the plan keeps:** decide which steps and screens the story keeps (and the silent paths it needs), then read `_internal/customer/pack/shared.md` and only the files `_internal/customer/pack/screens/S<n>.md` of those screens (S as in the Screens list). Standard mode keeps every screen: read all of them. Detailed evidence stays on demand: `factory.js evidence`, and `factory.js customer find <demo> "<words>"` shows where a text is, its capture id and what the content map makes of it.',
    '- **Look** before planning at the pictures of the reference’s steps: ' + R.parts.map(P => '`' + rel(picturesOf(P)).split(path.sep).join('/') + '/steps-NN.jpg`').join(', ') + ' in the workspace folder (two steps each: sheet 01 = steps 1 and 2).',
    '- **Check:** `--check` applies the content map to every screen and writes `check.md`: every replacement, what keeps a source term, and the replaced names that are still anywhere, hidden text included.',
    '- **How `content-map.json` is applied:** to every captured screen (also those outside the storyline), to visible and hidden text and to tooltips, alternative texts, placeholders and field values.',
    '  - `from` is case-sensitive, spelled as in this pack. `words` matches whole words inside any text; `exact` only a whole text (and its cut-off form, and after "Close", "Remove", "Edit" …). The longest match wins.',
    '  - A label marked "not a single text node" is several texts side by side: map its parts.',
    '  - The reference’s titles and narration get the same replacements, except entries limited to `screens`.',
    '  - `to` cannot be empty, and an `elements` entry with `to` needs an element with exactly one text. An element with several text nodes takes `texts: ["…", …]` instead of `to`: one text per non-blank text node, in document order (the screen files list them); the count must match.',
    '  - Length: a name or value up to 1.4 times the original (or 12 characters more); a description up to 1.4 times, at least 180 characters; a text the recording types, at most 60 characters (a longer one is not typed live).', '',
    '## Request', '', '```json', JSON.stringify(request, null, 1), '```', ''];
  { const M_ = { standard: ['Keep the complete reference journey: every step, in order, with the reference\'s clicks.', 'Write only what is new: `opening`, `closing`' + (R.multi ? ', `bridges`' : '') + ' and the content map. Adapt the words or the highlight of a step where it serves the personalization or the storytelling style (`steps`, CUSTOMER-DEMO-66); the others stay as they are.'],
      executive: ['Business outcomes, trust and decisions: fewer, richer steps (CUSTOMER-DEMO-28).'], business: ['Capabilities in daily work, for business users and stewards (CUSTOMER-DEMO-29).'], technical: ['How it works: rules, relationships and configuration, in depth (CUSTOMER-DEMO-30).'] };
    md.push('## Mode: ' + request.mode, '', ...M_[request.mode].map(x => '- ' + x), ...(request.mode === 'standard' ? [] : ['- Decide the point for this audience first, then the highlight and the words, then what to keep. A capability\'s listed audiences inform the choice; they never filter it.']),
      ...request.needs.map(n => '- Need: ' + n.need + ' — ' + Object.entries(n.coverage).map(([r, l]) => r + ': ' + l).join(', ') + (n.note ? ' (' + n.note + ')' : '')), ''); }
  md.push('## Context: ' + experience.type + ' "' + experience.name + '"', '', ...(experience.customer ? [] : ['- No customer: address the audience as ' + ({ industry: 'an organization of this industry', 'use-case': 'any organization with this need', product: 'anyone who evaluates the product' })[experience.type] + '. Never name or invent a customer; a fictional organization name is fine where the screens need one.']));
  if (request.frame && typeof request.frame === 'object') md.push('- Frame (the request\'s own, optional): ' + JSON.stringify(request.frame));
  if (customer) {
    md.push('- **Customer-inspired, never customer-represented (CUSTOMER-DEMO-88).** Use this research to choose relevant, realistic scenarios. The demo never shows the name of the customer (the build refuses it), its facts, statistics or claims, or anything that implies its real systems, people, policies, practices or compliance status. Describe the organization by its kind' + (customer.industry ? ' (an organization in ' + customer.industry.toLowerCase() + ')' : '') + ', name records by what they are, and give a persona a first name only, introduced as hypothetical. The template shows the illustrative disclaimer.',
      '- Background, never shown: ' + customer.name + [customer.industry, customer.region, customer.researched_at && 'researched ' + customer.researched_at].filter(Boolean).map(x => ' · ' + x).join(''));
    for (const f of customer.facts || []) md.push('- Background fact (never shown): ' + f.fact);
    for (const a of customer.assumptions || []) md.push('- Assumption: ' + a);
    if (customer.notes) md.push('- Notes: ' + customer.notes);
  } else md.push('- No researched context: use only the request.');
  // the context's world: names already used in this context's other experiences (guides and demos alike)
  const recs = [...new Set(R.parts.map(recordingOf).filter(Boolean))], kw = BCX.known(experience.world, recs);
  if (kw.reuse.length) md.push('', '## Names this context already uses for these screens (reuse them)', '', ...kw.reuse.slice(0, 120).map(e => '- "' + e.value + '" → "' + e.to + '" (' + e.identity.asset + (e.identity.field ? ' · ' + e.identity.field : '') + ')'));
  if (kw.vocabulary.length) md.push('', '## Other names of this context (from its other experiences)', '', 'Stay consistent with them. The same text in another recording is not the same business thing: reuse a name only where the meaning is the same.', '', ...[...new Set(kw.vocabulary.map(e => '"' + e.to + '"' + (e.identity ? ' (' + e.identity.asset + ')' : '')))].slice(0, 60).map(x => '- ' + x));
  { const other = WORLD.names(experience.world, recs); if (other.length) md.push('', '## People and data this context\'s other demos show (stay consistent)', '', ...other.slice(0, 60).map(x => '- ' + x.kind + ': "' + x.to + '"')); }
  // the context's own mapping of these screens: the content map starts from it, and the lists below leave out what it covers
  const start = WORLD.screenMap(experience.world, recs), mapFile = path.join(cdir, 'content-map.json'), fresh = !fs.existsSync(mapFile) && start.entities.length > 0;
  const own = fs.existsSync(mapFile) ? readJSON(mapFile) : start, coveredBy = { entities: (own.entities || []).filter(e => e && e.from && e.to !== undefined && !e.screens) };
  const covered = t => coveredBy.entities.length > 0 && (T.personalizeText(t, coveredBy) !== t || coveredBy.entities.some(e => e.from === t));
  if (start.entities.length) md.push('', '## Content map: ' + (fresh ? 'already started' : 'kept as it is'), '', '- ' + (fresh ? '`content-map.json` holds the ' + start.entities.length + ' names and values' + (start.elements.length ? ' and ' + start.elements.length + ' element texts' : '') + ' this context already uses on these screens. Keep them; add what the story still needs and change one only when it is wrong.' : 'This folder already has a content map.') + ' Content it covers is not listed below.');
  // shared product concepts behind the references' chapters and capabilities (PRODUCT-DOCS.md 5)
  md.push('', require('../platform/knowledge.js').scope(out, require('../library/products.js').ofReferences(pins.map(p => p.reference))));
  const CN = require('../knowledge/concepts.js'), byProduct = new Map();
  for (const P of R.parts) for (const c of [...(P.knowledge?.chapters || []), ...(P.knowledge?.capabilities || [])].flatMap(x => x.concepts || [])) { const i = c.indexOf('/'); if (i > 0) byProduct.set(c.slice(0, i), new Set([...(byProduct.get(c.slice(0, i)) || []), c.slice(i + 1)])); }
  if (byProduct.size) { md.push('', '## Product concepts (shared, cited; `<product>/<id>` in chapter `concepts`)', ''); for (const [p, ids] of byProduct) md.push('### ' + p, ...CN.brief(p, [...ids])); }
  if (R.multi) md.push('', '## Composition (approved by the user)', '',
    '- References in story order: ' + pins.map((p, i) => (i + 1) + ' `' + p.reference + '`').join(' · ') + '. Screens S1… are numbered across all of them.',
    '- One sequential segment per reference, in this order. Select the journeys and capabilities that serve the request; omit whole beats only.',
    '- Every product switch starts with a new MODAL bridge step (screen of a neighbouring step). Narration may connect the stories, but never claims a click, integration or data flow between the products that the screens do not show.',
    '- One persona, one set of personalized names and one terminology across all segments (one content map for all screens).');
  R.parts.forEach((P, pi) => {
    const k = P.knowledge, p = pins[pi];
    md.push('', '## Reference `' + p.reference + '` (pinned: flow ' + p.flow_id + ', edits revision ' + p.edits_revision + ')', '');
    if (k) {
      md.push('- Scenario: ' + k.scenario?.title + ' — ' + k.scenario?.summary, '- Business problem: ' + (k.scenario?.business_problem || ''), '- Outcome: ' + (k.scenario?.outcome || ''),
        '- Products: ' + (k.products || []).map(p => p.name + ' (' + p.role_in_journey + ')').join('; '), '- Business value: ' + (k.business_value || []).join(' · '),
        ...(k.storyline?.question ? ['- The question it answers: ' + k.storyline.question, ...(k.storyline.chapters || []).map(c => '  - ' + c.id + ': ' + c.question + ' → ' + c.conclusion)] : []),
        ...(fs.existsSync(PATHS.internal(P.dir, 'intelligence', 'product-docs.md')) ? ['- Product knowledge already found: `' + PATHS.relPath(PATHS.internal(P.dir, 'intelligence', 'product-docs.md')) + '`'] : []), '', '### Capabilities');
      // depth: the capability's steps still in the current storyline (generated references: gs-<hash of source flow + story step id>)
      const src = P.flow.generated?.source_flow_id, ids = new Set(P.eff.flow.steps.map(s => s.id));
      for (const c of k.capabilities || []) {
        const st = src ? (c.steps || []).map(x => 'gs-' + sha(src + ':' + x).slice(0, 20)).filter(x => ids.has(x)) : [];
        const depth = R.multi && st.length ? ' (' + st.length + ' steps, ≈' + Math.max(1, Math.round(P.eff.flow.steps.filter(s => st.includes(s.id)).reduce((a, s) => a + seconds(s.appearance, (s.beacons || []).length), 0) / 60)) + ' min)' : '';
        md.push('- `' + (R.multi ? (pi + 1) + '/' : '') + c.id + '` **' + c.name + '**' + (c.role ? ' [' + c.role + (c.because ? ': ' + c.because : '') + ']' : '') + ((c.audiences || []).length ? ' · matters most to ' + c.audiences.join(', ') : '') + depth + ': ' + c.what + ' Why: ' + c.why_it_matters + ' Value: ' + c.value);
      }
      if ((k.author_intent || []).length) md.push('', '### What the recording\'s author marked (CUSTOMER-DEMO-82)', '', ...k.author_intent.map(a => '- ' + (scr.includes(a.node_key) ? 'S' + (scr.indexOf(a.node_key) + 1) : 'a screen outside the storyline') + ': ' + a.marks.map(m => C.markText(m)).join('; ') + (a.intent ? ' → in the reference: ' + a.intent : '')));
      md.push('', '### Personalization opportunities (the reference\'s own world and dependencies: guidance, the customer brief decides)');
      for (const p of k.personalization_opportunities || []) md.push('- ' + p.kind + ' "' + p.label + '": ' + (p.note || '') + ' — at ' + (p.where || []).map(w => (scr.includes(w.node_key) ? 'S' + (scr.indexOf(w.node_key) + 1) : 'a screen outside the storyline') + ' #' + w.id).join(', '));
    } else md.push('- No reference knowledge: rely on the storyline and screens.');
  });
  const kOf = n => R.parts[R.nodePart.get(n) ?? 0].knowledge;
  md.push('', '## Screens', '', ...scr.map((n, i) => '- S' + (i + 1) + ' `' + n + '` ' + sname(n) + (kOf(n)?.screens?.find(x => x.node_key === n)?.purpose ? ' — ' + kOf(n).screens.find(x => x.node_key === n).purpose : '')));
  { const list = G.findings(R);   // what the reference found wrong in its sample data: corrected, avoided or kept in this demo
    if (list.length) md.push('', '## Data findings of the reference (decide each `proposed` one in `data`)', '', ...list.map(f => '- ' + f.id + ' ' + f.kind + ' [' + f.status + '] ' + (f.nodes.map(n => scr.includes(n) ? 'S' + (scr.indexOf(n) + 1) : 'not shown').join(', ') || 'no screen named') + ': ' + f.found + (f.proposal ? ' → ' + f.proposal : ''))); }
  if (request.mode !== 'standard') {   // the same screen can make another point for another audience
    md.push('', '## What each screen can show (points, and the areas a highlight can use)', '', 'The share is of the recorded screen. Any other element of the evidence works too (`factory.js evidence`).', '');
    for (const [i, n] of scr.entries()) {
      const P = R.parts[R.nodePart.get(n) ?? 0], seq = P.evidence.recorded_sequence || [], pts = (P.knowledge?.visits || []).filter(v => seq[v.visit]?.node_key === n && v.point && v.treatment === 'explain').map(v => v.point), ar = pts.length || !P.knowledge?.visits ? areas(R.screens.get(n)) : [];   // a screen the reference only passes through: see the evidence
      if (pts.length || ar.length) md.push('- S' + (i + 1) + (pts.length ? ' · ' + pts.join(' / ') : '') + (ar.length ? ' · areas: ' + ar.map(a => '#' + a.id + ' ' + a.kind + (a.label ? ' "' + a.label + '"' : '') + ' ' + a.pct + '%').join(', ') : ''));
    }
  }
  // the story's narration follows the customer's world too: the steps whose recorded narration names the recorded world are marked (the check refuses them as written)
  const sayW = worlds.length ? BCX.flagger(worlds.map(x => ({ ...x, world: { ...x.world, terms: (x.world.terms || []).filter(t => /^\p{Lu}/u.test(t)) } })), adapts(request), { asWritten: true }) : () => [];
  const briefFrom = { entities: briefNames(request, worlds).filter(e => e.from) };   // a frame label the brief renames is renamed in the recorded narration too
  const marks = s => { const l = sayW(T.personalizeText(s.title + ' ' + C.stepParas(s).join(' '), briefFrom)); return l.length ? ' **[rewrite: names ' + [...new Set(l)].map(x => '"' + x + '"').join(', ') + ']**' : ''; };
  md.push('', '## Reference storyline (current; use these step ids in `from`)', '', 'A step marked **[rewrite: …]** names the recorded world or the frame the brief replaces in its title or narration: tell it in the customer\'s world (the check refuses it as written). Record names need no rewrite: the engine gives the narration each record\'s new name.', '');
  for (const c of R.eff.structure.chapters) {
    if (R.multi && c === R.parts.find(P => P.eff.structure.chapters[0] === c)?.eff.structure.chapters[0]) md.push('', '### — Reference `' + pins[R.parts.findIndex(P => P.eff.structure.chapters[0] === c)].reference + '` —');
    md.push('### ' + c.title);
    for (const id of c.step_ids) {
      const i = steps.findIndex(s => s.id === id), s = steps[i], nx = R.partOf.get(steps[i + 1]?.id) === R.partOf.get(id) ? steps[i + 1] : null;
      const b = (s.beacons || []).map(x => '#' + x.selector?.nv_id + ' ' + label(s.node_key, x.selector?.nv_id)).join(', ');
      md.push('- ' + (i + 1) + ' `' + id + '` ' + s.appearance + ' S' + (scr.indexOf(s.node_key) + 1) + ' "' + s.title + '"' + (s.selector?.nv_id ? ' · explains #' + s.selector.nv_id + ' ' + label(s.node_key, s.selector.nv_id) + (s.selector.with ? ' with #' + s.selector.with.join(', #') : '') : '') +
        (b ? ' · beacon ' + b : '') + (nx && nx.node_key !== s.node_key ? ' · → S' + (scr.indexOf(nx.node_key) + 1) : '') + ' — ' + C.stepParas(s).join(' ') + marks(s));
    }
  }
  md.push('', '## Screen changes with navigation candidates (for `navigate`)', '');
  // only moves between storyline screens can be used by `navigate`; recorded moves via screens no step uses are left out
  for (const t of R.evidence.transitions.filter(t => scr.includes(t.from) && scr.includes(t.to))) md.push('- S' + (scr.indexOf(t.from) + 1) + ' → S' + (scr.indexOf(t.to) + 1) + ': ' + (t.candidates.map(c => '#' + c.id + ' ' + c.kind + ' "' + c.label + '" (' + c.confidence + ')').join('; ') || 'none'));
  // What a viewer can read, screen by screen (one pass over each screen's captured DOM). The texts go to pack/screens/S<n>.md and pack/shared.md;
  // the evidence labels name each element's kind. The lists that stay in this file need the same scan (below).
  console.log('Scanning captured content …');
  const dom = new Map(), seen = new Map();   // dom: text → { count, screens }; seen: node → { strs, nodes, range: id → [first, end) of its text nodes }
  const vis = new Map();
  R.evidence.screens.forEach(sc => sc.items.forEach(it => {
    if (!/^(heading|text|value|link|table|section|chart|element|button|tab|nav)$/.test(it.kind)) return;
    // the evidence labels are raw: show them as the baseline (cleaned) screens do, so the pack lists the names the customer map must target
    const bm = T.baselineMap(R.parts[R.nodePart.get(sc.node_key) ?? 0].dir);
    const lab = bm ? T.personalizeText(it.label || '', { entities: (bm.entities || []).filter(e => !e.screens || e.screens.includes(sc.node_key)).map(e => ({ ...e, screens: undefined })) }) : (it.label || '');
    const t = lab.replace(/\s+/g, ' ').trim(); if (t.length < 2 || !/\p{L}/u.test(t)) return;
    // screens are numbered by the storyline; captured screens no step uses (kept for the Studio) are counted apart
    const e = vis.get(t) || { kinds: new Set(), screens: new Set(), outside: new Set() }; e.kinds.add(it.kind);
    if (scr.includes(sc.node_key)) e.screens.add(scr.indexOf(sc.node_key) + 1); else e.outside.add(sc.node_key); vis.set(t, e);
  }));
  const ent = new Map();   // entered and selected values (search queries, filters, form fields)
  for (const n of scr) {
    const f = previewOf(R, n); if (!fs.existsSync(f)) continue;
    const html = T.readPacked(f).html, no = scr.indexOf(n) + 1, strs = T.strings(html, 4000), nodes = [], range = new Map();
    for (const s of strs) if (s.text.length <= 160) { const e = dom.get(s.text) || { count: 0, screens: [] }; e.count += s.count; e.screens.push(no); dom.set(s.text, e); }
    for (const e of T.entered(html)) { const v = /@/.test(e.value) ? '[e-mail address: replaced automatically]' : e.value; const k = e.kind + '\u0000' + v + '\u0000' + e.field; const x = ent.get(k) || { ...e, value: v, screens: new Set() }; x.screens.add(no); ent.set(k, x); }
    T.walk(html, (t, c) => { const k = nodes.push(t.trim()) - 1; for (const id of c.ids) { const r = range.get(id); if (r) r[1] = k + 1; else range.set(id, [k, k + 1]); } });   // the text nodes under an element are one run in document order
    seen.set(n, { strs, nodes, range });
  }
  // Text present in the DOM of most screens but never visible in the captured state (account menus, org names): easy to miss
  const hidden = [...dom].filter(([t, e]) => !vis.has(t) && !covered(t) && e.screens.length >= Math.max(2, Math.ceil(scr.length / 2))).sort((a, b) => b[1].screens.length - a[1].screens.length).slice(0, 80);
  // Hidden text shaped like a person or organization name (e.g. the capturing account, owners in collapsed panels)
  const NAME = /^\p{Lu}[\p{Ll}'-]+( \p{Lu}[\p{Ll}'-]+){1,2}$/u;
  const names = [...dom].filter(([t, e]) => !vis.has(t) && !covered(t) && e.screens.length >= 2 && NAME.test(t)).slice(0, 120);
  // Complete discovery: content reachable by scrolling (below the fold, scrollable panels) and data images
  console.log('Discovering content below the fold …');
  const found = await discoverScreens(R, scr);
  // A composite label (no single text node) is redundant when it splits into texts that are all listed on its screen
  const partsListed = (t, no) => {
    const w = t.replace(/​/g, '').split(' '), ok = [true];
    for (let j = 1; j <= w.length; j++) { ok[j] = false; for (let i = 0; i < j && !ok[j]; i++) { const p = w.slice(i, j).join(' '); ok[j] = ok[i] && (!/\p{L}/u.test(p) || (p !== t && dom.has(p) && vis.has(p) && vis.get(p).screens.has(no))); } }
    return ok[w.length];
  };
  const PF = require('./packfiles.js'), sdata = [];
  for (const [i, n] of scr.entries()) {
    const no = i + 1, sc = seen.get(n); if (!sc) continue;
    const E = new Map(), have = new Set(), stateOf = new Map(), kindOf = id => (id && C.itemOn(R.screens.get(n), id)?.kind) || '', labels = {}, seq = {};
    const put = (id, text, state, kind) => {
      const t = PF.norm(text).slice(0, 4000); if (t.length < 2) return;
      const k = (id || '') + '\u0000' + t, e = E.get(k); have.add(t);
      if (e) { if (e.state !== 'visible' && state === 'visible') e.state = state; return; }
      E.set(k, { id: id || null, text: t, state, kind: kind || kindOf(id), long: t.length > 85 && !/[{}<>]|https?:/.test(t) });
    };
    for (const x of found.get(n)?.texts || []) { const t = PF.norm(x.text); if (stateOf.get(t) !== 'visible') stateOf.set(t, x.state); if (!covered(x.text)) put(x.id, x.text, x.state); }
    for (const it of R.screens.get(n)?.items || []) {   // the evidence labels: the kind of each element, and the composite labels no text node carries
      if (!/^(heading|text|value|link|table|section|chart|element|button|tab|nav)$/.test(it.kind)) continue;
      const bm = T.baselineMap(R.parts[R.nodePart.get(n) ?? 0].dir), lab = bm ? T.personalizeText(it.label || '', { entities: (bm.entities || []).filter(e => !e.screens || e.screens.includes(n)).map(e => ({ ...e, screens: undefined })) }) : (it.label || '');
      const t = PF.norm(lab); if (t.length < 2 || !/\p{L}/u.test(t) || covered(t)) continue;
      if (it.id) labels[it.id] = { kind: it.kind, label: t };
      if (dom.has(t) ? !have.has(t) : !partsListed(t, no)) put(it.id, t, 'visible', it.kind);
    }
    for (const s of sc.strs) if (s.text.length > 85 && !/[{}<>]|https?:/.test(s.text) && !covered(s.text) && !have.has(s.text)) put([...s.ids][0], s.text, stateOf.get(s.text) || 'hidden');   // long texts in full, hidden ones too
    const entries = [...E.values()];
    // only the innermost elements with several text nodes (at most 12): a container's texts are listed under their own elements
    const cand = [...new Set(entries.map(e => e.id).filter(Boolean))].map(id => [id, sc.range.get(id)]).filter(([, r]) => r && r[1] - r[0] > 1 && r[1] - r[0] <= 12);
    for (const [id, r] of cand) if (!cand.some(([o, q]) => o !== id && q[0] >= r[0] && q[1] <= r[1] && (q[1] - q[0] < r[1] - r[0]))) seq[id] = sc.nodes.slice(r[0], r[1]).map(x => ({ text: x, state: stateOf.get(PF.norm(x)) || 'hidden' }));
    sdata.push({ no, node: n, name: sname(n), purpose: kOf(n)?.screens?.find(x => x.node_key === n)?.purpose || '', entries, labels, seq });
  }
  const lay = PF.layout(sdata), pdir = path.join(cdir, 'pack');
  fs.rmSync(path.join(pdir, 'screens'), { recursive: true, force: true }); fs.mkdirSync(path.join(pdir, 'screens'), { recursive: true });   // the folder itself stays (it may be somebody's working folder)
  for (const s of sdata) fs.writeFileSync(path.join(pdir, 'screens', 'S' + s.no + '.md'), PF.screenMd(s, lay.rest.get(s.no), s.entries.length - lay.rest.get(s.no).length));
  fs.writeFileSync(path.join(pdir, 'shared.md'), PF.sharedMd(lay.shared, scr.length, CN.native([...byProduct.keys()])));
  const tWP = Date.now(), WP = worlds.length ? writeWorldPack(R, scr, pdir, worlds, request) : null; if (WP) M.phase('world pack', Date.now() - tWP);
  const kb = f => Math.round(fs.statSync(f).size / 1024);
  md.push('', '## Screen texts (in files, not here)', '', 'What each screen shows, by element: `_internal/customer/pack/screens/S<n>.md` (S as in the Screens list above); the ' + lay.shared.length + ' texts that recur on ' + PF.SHARED_MIN + ' or more screens are listed once in `_internal/customer/pack/shared.md` (' + kb(path.join(pdir, 'shared.md')) + ' KB). Reading plan: decide first which steps and screens the story keeps (silent paths too), then read shared.md and only those screens\' files (Standard keeps every screen: read all).', '',
    ...sdata.map(s => '- S' + s.no + ' (' + lay.rest.get(s.no).length + ' texts here, ' + (s.entries.length - lay.rest.get(s.no).length) + ' in shared.md): `screens/S' + s.no + '.md`'));
  const imgs = new Map();
  for (const [n, r] of found) for (const im of r.images) { const k = im.alt || '(no alt) #' + im.id; const e = imgs.get(k) || { screens: new Set(), size: im.w + 'x' + im.h, state: im.state }; e.screens.add(scr.indexOf(n) + 1); imgs.set(k, e); }
  md.push('', '## Entered and selected values (search queries, filters, form fields)', '', 'Values typed or selected in the captured state. A search query or filter must match the personalized results it produced: map it (usually `exact`, in the case typed) together with the content. Product settings (search type, zoom, page number) stay.', '',
    ...([...ent.values()].map(e => '- ' + e.kind + ' "' + e.value + '"' + (e.field ? ' in "' + e.field + '"' : '') + ' · ' + spans(e.screens)) || []), ...(ent.size ? [] : ['- none']));
  md.push('', '## Data images (photos and pictures in the captured data)', '', 'Icons and badges are product UI and are not listed. An image that does not fit the scenario can switch to the product\'s empty image state (content-map `images`).', '',
    ...(imgs.size ? [...imgs].map(([k, e]) => '- "' + k + '" · ' + e.size + ' · ' + spans(e.screens)) : ['- none']));
  md.push('', '## Hidden text that may name people or organizations', '', 'Not visible in the captured state but present in the DOM (menus, collapsed panels, tooltips). Map every real-looking person or organization name to a fictional one; ignore product labels.', '', names.map(([t, e]) => '"' + t + '" (' + e.screens.length + ' screens)').join(' · '));
  const named = new Set(names.map(([t]) => t));
  md.push('', '## Recurring hidden text (in the DOM of most screens, not visible in the captured state)', '', 'Mostly product menus; check for names, organizations or e-mail addresses and map them too. Names listed in the previous section are not repeated.', '', ...hidden.filter(([t]) => !named.has(t)).map(([t, e]) => '- "' + (t.length > 100 ? t.slice(0, 100) + '…' : t) + '" · ' + e.screens.length + ' screens · ' + e.count + '×'));
  if (WP) md.splice(md.indexOf('## Request'), 0, ...WP.howTo, '');
  fs.mkdirSync(cdir, { recursive: true });
  fs.writeFileSync(path.join(cdir, 'pack.md'), md.join('\n') + '\n');
  await shots;
  shownTexts(R);   // ready for the author's quick checks
  { // the content map starts from the context's own mapping and the names fixed in the brief; an existing map is extended, never rewritten
    const seed = briefNames(request, worlds), m = fs.existsSync(mapFile) ? readJSON(mapFile) : fresh || seed.length ? { schema_name: 'content-map', schema_version: '1', email: false, ...start } : null;
    // the brief owns its names: pack again adds, changes and removes them (the earlier name is kept in "was": the engine carries the new one into
    // the texts already written, and the check refuses the story that still says the earlier one); entries the authors wrote stay as they are
    if (m) { m.entities = m.entities || []; const same = (x, e) => e.asset ? x.asset === e.asset && x.field === e.field && !x.ref && !x.from : x.from === e.from && !x.asset;
      const add = [], changed = [], removed = []; let classed = 0;   // classed: brief names whose naming class changed (BUSINESS-CONTENT-14)
      for (const e of seed) { const x = m.entities.find(y => same(y, e)); if (!x) add.push(e); else if (x.brief && x.to !== e.to) { changed.push('"' + x.to + '" → "' + e.to + '"'); x.was = [...new Set([...(x.was || []), x.to])].filter(w => w !== e.to); x.to = e.to; }
        if (x && x.brief && (x.naming || null) !== (e.naming || null)) { if (e.naming) x.naming = e.naming; else delete x.naming; classed++; } }
      m.entities = m.entities.filter(x => { const gone = x && x.brief && !seed.some(e => same(x, e)); if (gone) removed.push('"' + x.to + '"'); return !gone; });
      m.entities.push(...add);
      if (fresh || add.length || changed.length || removed.length || classed || !fs.existsSync(mapFile)) fs.writeFileSync(mapFile, JSON.stringify(m, null, 1) + '\n');
      if (add.length) console.log('Names from the brief: ' + add.length + ' added to content-map.json');
      if (changed.length) console.log('Names from the brief changed (' + changed.length + '): ' + changed.join(', ') + '. Texts already written follow the new names; the check refuses a story that still says an earlier one.');
      if (removed.length) console.log('Names no longer in the brief, removed from content-map.json: ' + removed.join(', ')); } }
  fs.writeFileSync(path.join(cdir, 'pin.json'), JSON.stringify(R.multi ? pins : pin, null, 2) + '\n');
  console.log('Pack: ' + rel(path.join(cdir, 'pack.md')) + ' (' + Math.round(Buffer.byteLength(md.join('\n')) / 1024) + ' KB) · ' + pins.map(p => 'reference ' + p.reference + ' pinned at edits revision ' + p.edits_revision).join(' · '));
  if (WP) console.log('Business world: ' + WP.records + ' records, ' + WP.texts + ' shown texts, ' + WP.configuration + ' configuration texts and ' + WP.others + ' other texts that carry the source world, in ' + WP.parts + ' part(s); texts that carry the source world without an owner: ' + WP.unowned);
  if (WP) console.log('Industry portfolio: ' + WP.portfolio + ' of ' + WP.named + ' record names decided in the brief (request "names"; pack/world.md is the index to plan from, CUSTOMER-DEMO-86)');
  if (WP && WP.shared.length) console.log('Shared names the portfolio has not decided yet (' + WP.shared.length + '): ' + WP.shared.map(x => '"' + x.name + '" (' + x.kind + '; parts ' + x.parts.join(',') + ')').join(', ') +
    '\n  Before the authors start: decide each in request.json "names" and run pack again (it reuses everything: seconds). Otherwise the parts keep them as recorded.');
  if (WP) {   // the author briefs, ready to give (the customer-demo skill starts them side by side)
    const d = PATHS.store(out);
    console.log('Authors (start together, factory-author, Opus):\n  - story: "Follow factory/standards/demos/CUSTOMER-DEMO.md for the demo ' + d + ' and its approved brief (_internal/customer/request.json): write customer-story.json from _internal/customer/pack.md and the screen files, with the names of content-map.json; write no content map."' +
      Array.from({ length: WP.parts }, (_, i) => '\n  - part ' + (i + 1) + ': "Follow _internal/customer/pack/parts/U' + (i + 1) + '.md, CUSTOMER-DEMO-86 and 87 and factory/standards/demos/PERSONALIZATION.md for the demo ' + d + ' and its approved brief (_internal/customer/request.json): write _internal/customer/content-map.d/U' + (i + 1) + '.json; validate once with node factory/factory.js customer build ' + d + ' --check --part ' + (i + 1) + '; write nothing else."').join(''));
  }
  console.log('Next: write customer-story.json and content-map.json there (factory/standards/demos/CUSTOMER-DEMO.md), then: node factory/factory.js customer build ' + PATHS.store(out) + ' --check');
}

// ---------------------------------------------------------------------------------------------------
// The screens the story uses (silent steps included), from customer-story.json the way the build reads it; null while there is no story yet
function shownNodes(R, request, cdir) {
  const f = path.join(cdir, 'customer-story.json'); if (!fs.existsSync(f)) return null;
  try {
    const story = G.expand(readJSON(f), request.mode || null, R).story, ref = new Map(R.eff.flow.steps.map(s => [s.id, s]));
    return new Set((story.chapters || []).flatMap(c => c.steps || []).map(s => (s.from ? ref.get(s.from)?.node_key : s.screen)).filter(Boolean));
  } catch { return null; }
}
// every text of the reference's screens with what the content map makes of it: [{ no, node, id, where, text, after }] (S numbers as in the pack)
function screenRows(R, map, only) {
  const scr = [...new Set(R.eff.flow.steps.map(s => s.node_key))], rows = [], enc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  for (const x of screenRefs(R)) {
    if (only && !only(x.node)) continue;
    const cm = T.compile(map, x.node), seen = new Set(), no = scr.indexOf(x.node);
    for (const [text, id, where] of BCX.nodesOf(x.file, x.bm)) {
      const k = id + '\u0000' + text + '\u0000' + where; if (seen.has(k)) continue; seen.add(k);
      let a; rows.push({ no: no < 0 ? 1e9 : no + 1, node: x.node, id, where, text, get after() { if (a === undefined) { const r = T.personalize('<p' + (id ? ' data-capture-id="' + id + '"' : '') + '>' + enc(text) + '</p>', cm, x.node).html; a = T.decode(r.replace(/^<p[^>]*>|<\/p>$/g, '')); } return a; } });
    }
  }
  return { rows, scr };
}
const screenNo = (s, scr) => { const n = parseInt(String(s || '').replace(/^S/i, ''), 10); return n >= 1 && n <= scr.length ? scr[n - 1] : null; };
// customer fix <dir> <corrections.json>: a reviewer's (or author's) corrections, applied together where each belongs, then one check (CUSTOMER-DEMO-70).
//   [{ "text": "<as the screen shows it now, or as recorded>", "to": "<what it should show>", "screen"?: "S12" }, { "ref": "<ref>", "to": "…" },
//    { "keep": "<text or ref>", "reason": "…", "screen"? }]
// The text is found on the reference's screens (S narrows it); the entry that makes it is changed in the file that holds it; without one, a new
// entry goes to the part that owns the text (pack/parts/index.json) or to content-map.json. Ambiguous or unknown texts are reported, not guessed.
function fix() {
  const { out, cdir, request, refDirs } = demoPaths(), list = readJSON(path.resolve(args.file || ''), 'the corrections file');
  if (!Array.isArray(list) || !list.length) die('customer fix <demo> <corrections.json>: a list of { "text" | "ref", "to" } or { "keep", "reason" }');
  const R = combine(refDirs.map(d => loadReference(d, null))), worlds = worldsOf(R), map = BCX.expand(loadMap(cdir), worlds, expandOpts(R, request, worlds)).map;
  const { rows, scr } = screenRows(R, map), norm = t => String(t).replace(/\s+/g, ' ').trim(), W = worlds.flatMap(x => x.world.entities);
  const files = new Map(mapFiles(cdir).map(f => [f, readJSON(f)])), owners = partIndex(cdir) || {}, touched = new Set(), report = [];
  const fileFor = ref => { const k = owners[ref]; if (!k) return path.join(cdir, 'content-map.json'); const f = path.join(cdir, 'content-map.d', 'U' + k + '.json'); if (!files.has(f)) { fs.mkdirSync(path.dirname(f), { recursive: true }); files.set(f, { entities: [] }); } return f; };
  if (!files.has(path.join(cdir, 'content-map.json'))) files.set(path.join(cdir, 'content-map.json'), { schema_name: 'content-map', schema_version: '1', email: false, entities: [] });
  for (const [i, c] of list.entries()) {
    const label = '#' + (i + 1), want = c.keep !== undefined ? c.keep : c.ref !== undefined ? c.ref : c.text, node = c.screen ? screenNo(c.screen, scr) : null;
    if (c.screen && !node) { report.push(label + ': no screen ' + c.screen); continue; }
    if (want === undefined || (c.keep === undefined && typeof c.to !== 'string')) { report.push(label + ': needs "text" (or "ref") and "to", or "keep" and "reason"'); continue; }
    const w = norm(want), mine = rows.filter(r => !node || r.node === node);
    let hits = mine.filter(r => WORLD.refOf(r.text) === String(want).replace(/^@/, '') || norm(r.text) === w);
    if (!hits.length) hits = mine.filter(r => norm(r.after) === w);
    const recorded = [...new Set(hits.map(r => r.text))];
    if (!recorded.length) { report.push(label + ': "' + w.slice(0, 70) + '" is on no screen' + (node ? ' ' + c.screen : '') + ' (customer find shows the texts)'); continue; }
    if (recorded.length > 1) { report.push(label + ': "' + w.slice(0, 70) + '" is ' + recorded.length + ' different texts (' + [...new Set(hits.map(r => 'S' + r.no))].slice(0, 6).join(', ') + '): give "screen" or the recorded text'); continue; }
    const t = recorded[0], ref = WORLD.refOf(t), inWorld = W.find(e => e.from === t), on = [...new Set(hits.map(r => r.node))];
    // a short text on several screens ("High") changes everywhere only when asked: a value usually belongs to one record's screen
    if (c.keep === undefined && !node && !c.everywhere && on.length > 1 && t.trim().split(/\s+/).length <= 2 && !(inWorld && inWorld.field === 'name')) { report.push(label + ': "' + t + '" is on ' + on.length + ' screens (' + [...new Set(hits.map(r => 'S' + r.no))].slice(0, 6).join(', ') + '): give "screen", or "everywhere": true'); continue; }
    if (c.keep !== undefined) { const f = fileFor(ref), m = files.get(f); m.keep = [...(m.keep || []).filter(k => k.ref !== ref), { ref, reason: String(c.reason || 'kept on purpose') }]; touched.add(f); report.push(label + ': kept ' + ref + ' "' + t.slice(0, 60) + '" (' + rel(f) + ')'); continue; }
    // the entry that makes this text: by ref or by the whole text, else the record field it belongs to (a name is the record's one name)
    let at = null;
    for (const [f, m] of files) { const e = (m.entities || []).find(e => e && (String(e.ref || '').replace(/^@/, '') === ref || e.from === t)); if (e) { at = { f, e }; break; } }
    if (!at && inWorld && inWorld.asset && inWorld.field === 'name') for (const [f, m] of files) { const e = (m.entities || []).find(e => e && e.asset === inWorld.asset && e.field === 'name' && !e.ref && !e.from); if (e) { at = { f, e }; break; } }
    if (at) { const was = at.e.to; at.e.to = c.to; touched.add(at.f); report.push(label + ': "' + String(was).slice(0, 50) + '" → "' + c.to.slice(0, 60) + '" (' + rel(at.f) + ')'); continue; }
    // a correction named on one screen applies there (the text may mean something else elsewhere); a "from" entry carries the scope and wins over the world
    const scoped = node && !c.everywhere, f = fileFor(ref), e = inWorld && !scoped ? { ref, to: c.to } : { from: t, to: c.to, ...(t.length > 60 ? { match: 'exact' } : {}), ...(scoped ? { screens: [node] } : {}) };
    files.get(f).entities = [...(files.get(f).entities || []), e]; touched.add(f); report.push(label + ': new entry ' + (inWorld ? ref : '"' + t.slice(0, 50) + '"') + ' → "' + c.to.slice(0, 60) + '" (' + rel(f) + ')');
  }
  for (const f of touched) fs.writeFileSync(f, JSON.stringify(files.get(f), null, 1) + '\n');
  console.log(report.map(x => '- ' + x).join('\n'));
  const open = report.filter(x => / is on no screen| different texts| needs | no screen | screens \(S/.test(x)).length;
  console.log((list.length - open) + ' of ' + list.length + ' applied in ' + touched.size + ' file(s)' + (open ? '; ' + open + ' not applied (above)' : '') + '. Checking the whole demo once …');
  if (touched.size) try { execFileSync(process.execPath, [__filename, 'build', '--output', out, '--check'], { stdio: 'inherit' }); } catch { process.exitCode = 1; }   // the check has said what remains
}
// customer find <dir> "<words>" [--shown] [--screen S<n>]: where the reference's screens say these words (all of them, any case), and what the content map makes of each text
function find() {
  const { out, cdir, request, refDirs } = demoPaths(), words = String(args.words || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length && !args.screen) die('usage: factory.js customer find <demo> "<words>" [--shown] [--screen S<n>]');
  const R = combine(refDirs.map(d => loadReference(d, null))), scr = [...new Set(R.eff.flow.steps.map(s => s.node_key))];
  const mapFile = path.join(cdir, 'content-map.json'), map = (() => { const ws = worldsOf(R); return BCX.expand(loadMap(cdir), ws, expandOpts(R, request, ws)).map; })(), shown = shownNodes(R, request, cdir);
  if (args.shown && !shown) die('--shown needs customer-story.json (the story decides which screens are shown)');
  const rows = [], enc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  for (const x of screenRefs(R)) {
    if (args.shown && !shown.has(x.node)) continue;
    if (args.screen && x.node !== screenNo(args.screen, scr)) continue;
    const cm = T.compile(map, x.node), seen = new Set();
    for (const [text, id, where] of BCX.nodesOf(x.file, x.bm)) {
      const low = text.toLowerCase(); if (!words.every(w => low.includes(w))) continue;
      const k = id + '\u0000' + text + '\u0000' + where; if (seen.has(k)) continue; seen.add(k);
      const r = T.personalize('<p' + (id ? ' data-capture-id="' + id + '"' : '') + '>' + enc(text) + '</p>', cm, x.node).html, after = T.decode(r.replace(/^<p[^>]*>|<\/p>$/g, '')), no = scr.indexOf(x.node);
      rows.push({ no: no < 0 ? 1e9 : no + 1, node: x.node, id, where, text, after, shown: shown ? shown.has(x.node) : null });
    }
  }
  rows.sort((a, b) => a.no - b.no);
  console.log(rows.length + ' text(s)' + (words.length ? ' with "' + words.join(' ') + '"' : '') + (args.screen ? ' on ' + args.screen : '') + ' on ' + new Set(rows.map(r => r.node)).size + ' screen(s)' + (args.shown ? ' shown by the story' : '') + (fs.existsSync(mapFile) ? '' : ' (no content-map.json yet: nothing is replaced)') + (shown ? '' : ' (no customer-story.json yet: shown/not shown unknown)'));
  for (const r of rows.slice(0, 300)) console.log('- ' + (r.no < 1e9 ? 'S' + r.no : 'outside the storyline') + ' `' + r.node + '` #' + (r.id || '?') + (r.where ? ' (' + r.where + ')' : '') + ' · "' + r.text + '"' + (r.after !== r.text ? ' → "' + r.after + '"' : ' (unchanged)') + (r.shown === null ? '' : r.shown ? ' · shown' : ' · not shown'));
  if (rows.length > 300) console.log('… ' + (rows.length - 300) + ' more: narrow the words');
}

// ---------------------------------------------------------------------------------------------------
async function build() {
  const t0 = Date.now(), laps = [], lap = name => { const ms = Date.now() - (laps.t || t0); laps.push(name + ' ' + (ms / 1000).toFixed(1) + 's'); M.phase(name, ms); laps.t = Date.now(); };
  const { out, cdir, request, refDirs, customer, experience } = demoPaths();
  const pinFile = readJSON(path.join(cdir, 'pin.json'), 'pin.json (run pack first)');
  const pins = Array.isArray(pinFile) ? pinFile : [pinFile], pin = pins[0];
  if (pins.length !== refDirs.length || pins.some((p, i) => PATHS.resolveStored(p.reference) !== refDirs[i])) die('request.json references differ from the pinned ones (run pack again)');
  checkSelection(request, refDirs, d => pins.find(p => PATHS.resolveStored(p.reference) === d).edits_revision, 'build');
  const R = combine(refDirs.map((d, i) => loadReference(d, pins[i])));
  R.parts.forEach((P, i) => { if (!samePreviews(P.dir, pins[i])) die('the reference captures of ' + pins[i].reference + ' changed since this customer demo was pinned'); });
  lap('load');
  const written = readJSON(path.join(cdir, 'customer-story.json')), mode = request.mode || null;
  if (mode && !G.MODES.includes(mode)) die('request.json: "mode" must be one of ' + G.MODES.join(', '));
  written.style = written.style || request.style; if (written.style === 'persona' && !written.persona && request.persona) written.persona = request.persona;   // what the brief settled
  const complete = G.expand(written, mode, R), story = complete.story;   // Standard: the whole reference journey
  if (!mapFiles(cdir).length) die('content-map.json is missing (' + rel(path.join(cdir, 'content-map.json')) + ')');
  const worlds = worldsOf(R), XW = BCX.expand(loadMap(cdir), worlds, expandOpts(R, request, worlds)), map = XW.map;   // a world-backed map names identities and refs; expanded here into ordinary entities
  for (const e of map.entities || []) e.except = (e.except || []).map(x => String(x).replace(/^#/, ''));
  const ref = R.eff.flow.steps, refIdx = new Map(ref.map((s, i) => [s.id, i]));
  const errors = [], warnings = [], err = m => errors.push(m), warn = m => warnings.push(m);
  complete.errors.forEach(err);
  const audience = request.audience && request.audience !== 'unknown' ? request.audience : G.AUDIENCE[mode] || 'unknown';
  if (story.schema_name !== 'customer-story') err('customer-story.json: schema_name must be customer-story');
  if (!Object.hasOwn(G.STYLES, story.style)) err('story.style must be one of ' + Object.keys(G.STYLES).join(', '));
  if (!story.scenario?.summary) warn('story.scenario missing: the customer knowledge falls back to the reference scenario');
  if (story.style === 'persona') { const p = story.persona || {}; for (const f of ['name', 'role', 'objective', 'challenge', 'outcome']) if (!p[f]) err('persona.' + f + ' missing'); }

  // ---- steps ----
  const flat = [];
  (story.chapters || []).forEach((c, ci) => { if (!c.title) err('chapter ' + (ci + 1) + ' has no title'); if (!(c.steps || []).length) err('chapter "' + c.title + '" has no steps'); (c.steps || []).forEach(s => flat.push({ ...s, chapter: ci })); });
  if (!flat.length) die('story has no steps');
  // a record's new name reaches the story too, as it reaches every translated text: the story author writes while the parts rename records side by
  // side (and Standard keeps the recorded narration), so a recorded record name in a title or narration takes the name its owner chose
  { const named = (map.entities || []).filter(e => e && e.asset && e.field === 'name' && e.from && e.to && e.from !== e.to && e.from.length >= 4 && !e.screens && !e.to.includes(e.from)).sort((a, b) => b.from.length - a.from.length);
    if (named.length) { const re = new RegExp(named.map(e => T.bounded(e.from)).join('|'), 'gu'), to = new Map(named.map(e => [e.from, e.to])), carry = t => typeof t === 'string' ? t.replace(re, m => to.get(m) || m) : t;
      for (const s of flat) { s.title = carry(s.title); if (Array.isArray(s.narration)) s.narration = s.narration.map(carry); } } }
  const ids = new Set(); let last = -1;
  flat.forEach((s, k) => {
    const where = 'step ' + (k + 1) + ' (' + s.id + ')';
    if (!s.id || ids.has(s.id)) err(where + ': id missing or duplicated'); ids.add(s.id);
    if (s.from) {
      if (!refIdx.has(s.from)) { err(where + ': from "' + s.from + '" is not a step of the reference'); return; }
      const i = refIdx.get(s.from);
      if (i <= last) err(where + ': reference steps must keep their order (' + s.from + ' comes before an earlier step)');
      last = Math.max(last, i);
      s.node = ref[i].node_key; s.base = ref[i];
    } else {
      if (!s.screen) { err(where + ': a new step needs "screen" (node_key of an adjacent step\'s screen)'); return; }
      s.node = s.screen;
    }
    if (!R.screens.has(s.node)) err(where + ': screen ' + s.node + ' has no evidence');
    s.type = s.type || s.base?.appearance || 'TOOLTIP';
    if (!['MODAL', 'TOOLTIP', 'INVISIBLE'].includes(s.type)) err(where + ': type must be MODAL, TOOLTIP or INVISIBLE');
    if (s.base) G.inherit(s, s.base, map);   // words the story does not change come from the reference
    const asApproved = s.base && !s.own.title && !s.own.narration;
    if (!s.title) err(where + ': title missing'); else if (s.title.length > 70) warn(where + ': title longer than 70 characters');
    const w = words(s.narration);
    if (s.type !== 'INVISIBLE' && !w) err(where + ': narration missing');
    if (!asApproved) for (const n of C.narrationNotes({ type: s.type, title: s.title, paras: s.narration })) warn(where + ': ' + n);   // NARRATION.md guidelines
    else for (const e of map.entities || []) if (e.match === 'exact' && e.from && /\p{L}{3}/u.test(e.from) && (!e.screens || e.screens.includes(s.node)) && new RegExp(T.bounded(e.from), 'u').test((s.narration || []).join(' '))) warn(where + ': the reference\'s words name "' + e.from + '", which this screen no longer shows: reword the step');
    if (C.EMAIL.test((s.narration || []).join(' ') + s.title)) err(where + ': contains an e-mail address');
  });
  // new steps only on the screen of a neighbour (no invented routes)
  flat.forEach((s, k) => { if (!s.from && s.node && ![flat[k - 1]?.node, flat[k + 1]?.node].includes(s.node)) err('step ' + (k + 1) + ' (' + s.id + '): a new step must use the screen of the step before or after it'); });
  const kept = new Set(flat.filter(s => s.from).map(s => s.from));
  const omitted = ref.filter(s => !kept.has(s.id));
  if (R.multi) {
    // one sequential segment per reference (order enforced above), each used, each switch opened by a new MODAL bridge
    R.parts.forEach((P, i) => { if (!flat.some(s => s.from && R.partOf.get(s.from) === i)) err('reference ' + pins[i].reference + ' contributes no step: remove it from "references"'); });
    let prev = null;
    flat.forEach((s, k) => {
      if (!s.from) return;
      const part = R.partOf.get(s.from);
      if (prev && part !== prev.part && !(s.bridge && s.type === 'MODAL') && !flat.slice(prev.k + 1, k).some(x => !x.from && x.type === 'MODAL')) err('step ' + (k + 1) + ' (' + s.id + '): the switch from ' + pins[prev.part].reference + ' to ' + pins[part].reference + ' needs a new MODAL bridge step before it');
      prev = { part, k };
    });
  }
  // a stated focus is a request for a selection; with nothing stated, nothing is left out
  if (!mode && audience === 'unknown' && !request.duration_minutes && !(request.focus || []).some(x => String(x).trim()) && omitted.length) err('audience and duration are unknown: keep every reference step (' + omitted.length + ' omitted). Unknown means no automatic simplification.');
  const found = G.findings(R), shown = new Set(flat.map(s => s.node)), scrAll = [...new Set(ref.map(s => s.node_key))];   // shown: the screens the story uses; scrAll: the pack's S numbers
  if (mode) {
    G.planProblems(story, mode, R).forEach(err); G.findingProblems(story, found, shown).forEach(err);
    if (!R.multi) flat.forEach((s, k) => { if (s.type === 'MODAL' && k && k < flat.length - 1) warn('step ' + (k + 1) + ' (' + s.id + '): a message inside the demo interrupts it (NARRATION-3: only the introduction and the summary)'); });
  }
  if (errors.length) return reject(errors, warnings);

  // ---- targets and navigation ----
  const trans = R.evidence.transitions;
  // the demo's identity: kept once it exists (its step ids and Studio edits derive from it), so moving the folder never
  // changes it (Phase 2A-4); a new demo derives it from its logical id (layout 2) or its workspace path (layout 1, as before)
  const prevFlow = require('../platform/util.js').readJSON(PATHS.internal(out, 'flow.json'));   // null when new
  const DI = require('./identity.js'), flowId = DI.flowId(prevFlow, PATHS.store(out));
  const sid = s => DI.stepId(flowId, s.id);
  const manifests = R.parts.map(P => readJSON(PATHS.internal(P.dir, 'captures-manifest.json')));
  const caps = R.multi ? { ...manifests[0], source_fingerprint: sha(manifests.map(m => m.source_fingerprint).join()), source_files: manifests.flatMap(m => m.source_files || []), composed_from: pins.map(p => p.reference), captures: manifests.flatMap(m => m.captures) } : manifests[0];
  const capId = new Map(caps.captures.map(c => [c.node_key, c.id]));
  const nav = { kept: 0, dropped: [], added: 0, recovered: 0, jumps: [] };
  // the kept reference steps on both sides of a screen change, and the recorded clicks that still connect them
  const around = k => {
    let a = k, b = k + 1; while (a >= 0 && flat[a].node === flat[k].node && !flat[a].from) a--; while (b < flat.length && flat[b].node === flat[k + 1].node && !flat[b].from) b++;
    const i = a >= 0 && flat[a].node === flat[k].node ? refIdx.get(flat[a].from) : undefined, j = b < flat.length && flat[b].node === flat[k + 1].node ? refIdx.get(flat[b].from) : undefined;
    return i === undefined || j === undefined || i >= j || R.partOf.get(ref[i].id) !== R.partOf.get(ref[j].id) ? null : { i, j, ways: G.routes(R, ref, i, j), path: G.path(ref, i, j) };
  };
  const steps = flat.map((s, k) => {
    const where = 'step ' + (k + 1) + ' (' + s.id + ')', sc = R.screens.get(s.node), next = flat[k + 1];
    const base = s.base ? E.clone(s.base) : { capture_id: capId.get(s.node) || 'cap-' + s.node, node_key: s.node, selector: null, beacons: [], settings: { backdrop: false }, patches: [] };
    let selector = base.selector;
    if ('explain' in s) { const ex = C.targets(s.explain), its = ex.map(id => C.itemOn(sc, id) || (err(where + ': explanation target #' + id + ' is not on screen ' + s.node), null)).filter(Boolean); if (!ex.length) selector = null; else if (its.length) selector = C.selectorFor(sc, its[0], its.slice(1)); }
    if (s.type === 'MODAL') selector = null;
    if (s.type === 'TOOLTIP' && !selector) warn(where + ': tooltip without explanation target (a card without a highlight)');
    let beacons = [];
    const link = next && next.node !== s.node ? around(k) : null, ways = link ? link.ways : [];
    if ('navigate' in s) {
      const nv = C.bare(s.navigate);
      if (nv !== null) {
        const t = next && trans.find(x => x.from === s.node && x.to === next.node);
        const it = C.itemOn(sc, nv);
        if (!next || next.node === s.node) err(where + ': navigate only where the next step shows another screen');
        else if (!t && !ways.some(w => w.id === nv)) err(where + ': the reference never moves from ' + s.node + ' to ' + next.node + ' (no recorded route)');
        else if (!it || !((t && t.candidates.some(c => c.id === nv)) || ways.some(w => w.id === nv))) err(where + ': #' + nv + ' is not a navigation candidate for that screen change');
        else { beacons = [{ id: 'cb-' + sha(flowId + ':' + s.id).slice(0, 16), selector: C.selectorFor(sc, it), actions: [{ type: 'next' }], show_highlight: false, hide_beacon: false, ...(C.beaconPosition(sc, it) !== 'center' ? { beacon_position: C.beaconPosition(sc, it) } : {}) }]; nav.added++; }
      }
    } else if (s.base) {
      // a recorded beacon stays only where it still leads to the screen it led to in the reference
      const i = refIdx.get(s.from), dest = R.partOf.get(ref[i + 1]?.id) === R.partOf.get(s.from) ? ref[i + 1]?.node_key : null;   // never across references
      for (const b of s.base.beacons || []) {
        const okAction = (b.actions || [{ type: 'next' }]).every(a => a.type === 'next');
        if (okAction && next && next.node === dest) { beacons.push({ ...E.clone(b), id: 'cb-' + sha(flowId + ':' + s.id + ':' + b.id).slice(0, 16) }); nav.kept++; }
        else nav.dropped.push('step ' + (k + 1) + ' "' + s.title + '": #' + b.selector?.nv_id + (okAction ? ' led to ' + (R.screens.get(dest)?.name || dest) + ', the demo continues on ' + (next ? R.screens.get(next.node)?.name : 'the end') : ' (action ' + b.actions?.[0]?.type + ')') + ' → Next');
      }
      // a lead-in whose recorded click went into an omitted beat has lost its purpose (orphaned step)
      const nx = ref[i + 1];
      if (!mode && (s.base.beacons || []).length && !beacons.length && nx && R.partOf.get(nx.id) === R.partOf.get(s.from) && !kept.has(nx.id)) warn(where + ': its recorded click led into the omitted step "' + nx.title + '" — omit this lead-in too, or make sure it stands on its own (no reference to where it led)');
    }
    if (!beacons.length && !('navigate' in s)) { const w = ways.find(x => x.same); if (w) { beacons = [{ ...E.clone(w.beacon), id: 'cb-' + sha(flowId + ':' + s.id + ':' + w.id).slice(0, 16) }]; nav.recovered++; } }   // the click of a left-out step on this very screen
    if (link && !beacons.length) {
      const asReference = !ref.slice(link.i, link.j).some(x => (x.beacons || []).length);
      nav.jumps.push('step ' + (k + 1) + ' "' + s.title + '" → ' + (R.screens.get(next.node)?.name || next.node) + (asReference ? ' (the reference has no click here either)' : s.jump ? ': ' + s.jump : ''));
      if (mode && !asReference && (!s.jump || ways.length || link.path.length)) warn(where + ': Next jumps to the next screen.' + (ways.length ? ' ' + ways.map(w => '#' + w.id).join(', ') + ' is on this screen and led there in the reference (check the picture, then set "navigate").' : '') + (link.path.length ? ' Otherwise keep the route as silent steps (' + link.path.join(', ') + '),' : ' Otherwise') + ' leave out this lead-in too, or say why the jump works ("jump") and bridge it in the next explanation');
    }
    if (s.type === 'INVISIBLE' && !beacons.length) err(where + ': INVISIBLE needs a navigation beacon');
    return { id: sid(s), order: k, capture_id: base.capture_id, node_key: s.node, title: s.title, appearance: s.type,
      narration: [{ language: 'en', content: JSON.stringify(C.tiptapDoc(s.narration)) }], selector, beacons,
      settings: { ...(base.settings || {}), backdrop: 'spotlight' in s ? !!s.spotlight && !!selector : !!base.settings?.backdrop && !!selector }, patches: [] };
  });

  // two consecutive steps on the same element must each make their own point (keep what distinguished them, or merge)
  steps.forEach((x, k) => { const p = steps[k - 1]; if (p && x.selector && p.selector && x.node_key === p.node_key && x.selector.nv_id === p.selector.nv_id && String(x.selector.with || '') === String(p.selector.with || '')) warn('steps ' + k + ' and ' + (k + 1) + ' explain the same element: give each its own point (as in the reference) or merge them'); });

  // ---- business content (BUSINESS-CONTENT.md), continuity and the context's world ----
  { const recs = [...new Set(R.parts.map(recordingOf).filter(Boolean))];
    for (const r of [BCX.lint(map, { products: [...new Set(worlds.flatMap(x => WORLD.products(x.world)))] }), BCX.continuity(map, !!R.multi)]) { r.errors.forEach(m => err('content: ' + m)); r.warnings.forEach(m => warn('content: ' + m)); }
    BCX.conflicts(map, experience.world, recs).forEach(m => warn('content: ' + m)); }
  { const seen = new Set(); for (const c of story.chapters || []) { if (c.id && seen.has(c.id)) err('chapter id ' + c.id + ' is used twice'); seen.add(c.id); if (!c.id) warn('chapter "' + c.title + '" has no id'); }
    for (const m of require('../knowledge/concepts.js').unknown([...new Set((story.chapters || []).flatMap(c => c.concepts || []))])) err('chapter concepts: ' + m); }
  // ---- content map against the reference captures ----
  const ents = map.entities || [];
  ents.forEach((e, i) => { if (!e.from || typeof e.to !== 'string' || !e.to) err('content-map entity ' + (i + 1) + ': from and to are required'); if (e.from === e.to) warn('entity "' + e.from + '" maps to itself'); });
  // data-image decisions (PERSONALIZATION-9, L-140): an entry that cannot apply is an error, not a notice among many
  T.imageRuleErrors(map.images).forEach(err);
  for (const e of BCX.configured(map).noBasis) warn('content: entity "' + e.from.slice(0, 60) + '" is class "configured" but has no "basis": cite what documents the configuration it adapts (the product documentation, the recorded setting)');
  for (const e of ents) for (const o of ents) if (e !== o && o.match !== 'exact' && e.to.includes(o.from) && !e.from.includes(o.from)) warn('entity "' + e.from + '" → "' + e.to + '" contains "' + o.from + '" (only one pass is made: it stays as written)');
  // narration and titles must use the customer's names, not the replaced reference names
  for (const [k, s] of flat.entries()) for (const e of ents) {
    if (e.screens || e.match === 'exact' || e.keep_in_narration) continue;
    const re = new RegExp('(?<![\\p{L}\\p{N}_])' + e.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_])', 'u');
    if (re.test(s.title + ' ' + (s.narration || []).join(' '))) err('step ' + (k + 1) + ' (' + s.id + '): narration or title still says "' + e.from + '" (the screen now shows "' + e.to + '")');
  }
  // the story speaks of the customer's world too: no name the brief has since changed, no organization or brand of the recorded world, and no
  // term of the source frame when the approved frame replaces it (the industry's common words may stay: the customer may share them)
  { const was = [...new Set(loadMap(cdir).entities.filter(e => e && e.brief && Array.isArray(e.was)).flatMap(e => e.was).filter(Boolean))];
    const proper = worlds.map(x => ({ ...x, world: { ...x.world, terms: (x.world.terms || []).filter(t => /^\p{Lu}/u.test(t)) } })), say = BCX.flagger(proper, adapts(request), { asWritten: true });
    const wasRe = was.map(w => [w, new RegExp(T.bounded(w), 'u')]);
    for (const [k, s] of flat.entries()) { const t = s.title + ' ' + (s.narration || []).join(' '), old = wasRe.filter(([, re]) => re.test(t)).map(([w]) => w), src = say(t);
      if (old.length) err('step ' + (k + 1) + ' (' + s.id + '): narration or title still says the earlier name ' + old.map(w => '"' + w + '"').join(', ') + ' (the brief changed it)');
      if (src.length) err('step ' + (k + 1) + ' (' + s.id + '): narration or title names the recorded world (' + src.map(w => '"' + w + '"').join(', ') + '): speak of the customer\'s world (CUSTOMER-DEMO-87)'); } }
  if (story.style === 'persona' && story.persona?.name) {
    for (const n of C.personaNotes(flat.map(s => ({ type: s.type, title: s.title, paras: s.narration })), story.persona.name)) warn(n);
  }
  const minutes = Math.round(steps.reduce((a, x) => a + seconds(x.appearance, x.beacons.length), 0) / 60), moves = G.moves(steps), runs = G.silentRuns(steps);
  if (mode && request.duration_minutes && Math.abs(minutes - request.duration_minutes) > Math.max(2, request.duration_minutes * 0.25)) warn('about ' + minutes + ' min, but ' + request.duration_minutes + ' min were requested' + (mode === 'standard' ? ' (Standard keeps the complete journey: tell the user)' : ''));
  // ---- the business world: what carries the source world on a shown screen (hidden and scrolled content included) follows the customer's world ----
  // A world text or a configured text with a tell-tale term (or, when the approved frame adapts, a frame term) is translated or kept on purpose; other
  // world texts left as captured are listed for review: context-neutral content may stay without a reason (CUSTOMER-DEMO-87).
  for (const m of XW.notes) (args.check ? warn : err)(m);
  for (const m of XW.refused || []) err(m);
  const nodesAt = n => fs.existsSync(previewOf(R, n)) ? BCX.nodesOf(previewOf(R, n), T.baselineMap(R.parts[R.nodePart.get(n) ?? 0].dir)) : [];
  // left as captured: the frame's family counts too ("EU Market Status"); a translation: the tell-tale and frame terms themselves
  const baseW = XW.world.length ? [...XW.world, ...BCX.configTexts(worlds)] : [], flag = BCX.flagger(worlds, adapts(request), { family: true }), flagTo = BCX.flagger(worlds, adapts(request));
  const shownSt = baseW.length ? shownTexts(R).filter(x => shown.has(x.node)).map(x => ({ ...x, nodes: nodesAt(x.node) })) : [];
  // the records the brief renames (the industry portfolio, CUSTOMER-DEMO-86) are written whole: their own texts left as captured are refused (L-136)
  const renamed = new Set(briefNames(request, worlds).filter(e => e.asset).map(e => e.asset));
  const gateW = baseW.length ? [...baseW, ...BCX.flaggedOthers(baseW, shownSt, flag)] : [], untouched = BCX.gate(map, gateW, shownSt, { flag, flagTo, renamed });
  const must = untouched.filter(u => u.flagged), owners = partIndex(cdir), ownerOf = u => owners ? owners[u.ref] || null : null;
  const lists = BCX.sortOrder(map, XW.world, shownSt), nameStats = recordNames(XW.world, shownSt, untouched);
  // the review list leaves out what the gate already lists by part (each finding once: the reviewer reads one list, not two)
  const mustTexts = new Set(must.flatMap(u => [u.text, u.after].filter(Boolean).map(t => t.replace(/\s+/g, ' ').trim().slice(0, 160)))), notMust = x => !mustTexts.has(String(x.text).replace(/…$/, '').trim().slice(0, 160)) && !mustTexts.has(String(x.text).trim());
  const Sno = n => (scrAll.includes(n) ? 'S' + (scrAll.indexOf(n) + 1) : 'outside');
  if (must.length) (XW.worldBacked && !args.check ? err : warn)('content: ' + must.length + ' text(s) on shown screens still carry the source world, left as captured or translated but still naming it (hidden and scrolled ones count): translate them, or keep one on purpose ("keep" with a reason); e.g. ' + must.slice(0, 5).map(u => Sno(u.node) + ' ' + u.ref + ' "' + u.text.slice(0, 50) + '" [' + u.flagged.join(', ') + ']' + (ownerOf(u) ? ' (part ' + ownerOf(u) + ')' : '')).join(', ') + ' (all in check.md)');
  for (const l of lists) warn('content: ' + Sno(l.node) + ' lists ' + l.type + ' names in name order; renamed, ' + l.names.slice(0, 3).map(x => '"' + x + '"').join(', ') + ' break the order: choose names that keep it');
  // customer-inspired, never customer-represented (CUSTOMER-DEMO-88): no text the authors write shows the customer's name
  if (experience.customer) {
    const IN = require('../content/inspired.js'), forms = IN.names({ name: customer?.name || experience.name, aliases: customer?.aliases, slug: experience.world, extra: [request.customer_name] });
    const texts = (o, where, keys) => (typeof o === 'string' ? [{ where, text: o }] : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => keys && !Array.isArray(o) && typeof v === 'string' && !keys.includes(k) ? [] : texts(v, where + (Array.isArray(o) ? '[' + k + ']' : '.' + k), keys)) : []);
    const hits = IN.find([...texts(story, 'customer-story.json'), ...texts(map.entities || [], 'content map', ['to']), ...texts(map.elements || [], 'content map', ['to', 'texts'])], forms);
    if (hits.length) err('content: ' + hits.length + ' text(s) show the customer\'s name (CUSTOMER-DEMO-88: describe the organization by its kind, and name records by what they are): ' + hits.slice(0, 8).map(h => h.where + ' "' + h.text + '"').join('; '));
  }
  if (story.style === 'persona' && story.persona?.name && /\s/.test(story.persona.name.trim())) warn('persona "' + story.persona.name + '": a first name only, introduced as a hypothetical character (CUSTOMER-DEMO-26)');
  if (errors.length) return reject(errors, warnings);
  lap('story');
  if (args.check) {
    // fast check: story, navigation, composition and content-map rules, and whether the screens show each name; nothing is rendered; only check.md is written
    const miss = BCX.unmatched(map, shownTexts(R));   // each screen's answer is remembered by the entities that can change it (content.js)
    lap('unmatched');
    for (const x of miss) warn('content: no screen shows "' + x.from.slice(0, 80) + '"' + (x.near ? ': the screen writes "' + x.near.slice(0, 120) + '" (copy it exactly)' : x.away ? ' among the screens this entry names' : ': remove or correct it'));
    // a part author's check (--part k): the map's rules, the texts no screen shows and the part's texts still in the source world. Applying the
    // map to every screen (element problems, entered values, check.md) is the whole demo's: the check without --part, once all parts are in.
    // Side by side, each part would otherwise personalize the same screens again (L-133).
    let seen = { names: [] };
    if (!args.part) {
      await warmLooks(screenRefs(R), map);
      const look = personalizeScreens(screenRefs(R), map, { memo: true }); lap('personalize');
      look.problems.forEach(p => warn('content: ' + p)); enteredEcho(look.entered, ents).forEach(warn);
      { const pt = productTextErrors(look.hits, R, worlds, new Set(BCX.configured(map).adapted.map(e => e.from))); if (pt.length) return reject(pt, warnings); }
      const world = { items: BCX.sourceWorld(map, look.screens.filter(x => shown.has(x.node))).filter(notMust), no: n => (scrAll.includes(n) ? 'S' + (scrAll.indexOf(n) + 1) : 'outside') };
      if (world.items.length) warn(worldWarning(worldTexts(world.items).length, 'check.md'));
      seen = writeCheck(path.join(cdir, 'check.md'), look, map, demoOrder(flat), world, { untouched, lists, no: Sno, ownerOf, names: nameStats });
      if (nameStats.length) console.log('Record names kept as recorded: ' + nameStats.map(x => x.type + ' ' + x.kept.length + ' of ' + x.all).join(' · ') + ' (check.md)');
    }
    if (args.part) { const mine = must.filter(u => String(ownerOf(u)) === String(args.part)); console.log('Part ' + args.part + ': ' + mine.length + ' text(s) of yours still carry the source world' + (mine.length ? ':\n' + mine.map(u => '  - ' + u.ref + ' "' + u.text.replace(/\s+/g, ' ').slice(0, 120) + '"' + (u.after ? ' (derived: "' + u.after.replace(/\s+/g, ' ').slice(0, 120) + '"; write it with { "ref", "to" })' : '') + ' [' + u.flagged.join(', ') + ']').join('\n') : '')); }
    lap('leftovers');
    for (const x of seen.names) warn('content: "' + x.text.slice(0, 80) + '" still names someone the content map replaces (hidden text counts; ' + x.nodes.length + ' screen(s))');
    console.log('Check passed: ' + steps.length + ' steps · ' + (story.chapters || []).length + ' chapters · ≈' + Math.round(steps.reduce((a, x) => a + seconds(x.appearance, x.beacons.length), 0) / 60) + ' min · beacons ' + nav.kept + ' kept, ' + nav.dropped.length + ' replaced by Next' + ' · ' + moves.filter(m => m.click).length + ' of ' + moves.length + ' screen changes with a click' +
      (warnings.length ? '\nWarnings (' + warnings.length + '):\n  - ' + warnings.join('\n  - ') : '\nWarnings: none') +
      (args.part ? '\nPart check: the map applied to every screen, and check.md, come with the check without --part once all parts are written' : '\nWhat the screens will show (replaced, left as captured): ' + rel(path.join(cdir, 'check.md'))) + '\nNot checked here (needs the full build): pictures and layout.\nTiming: ' + laps.join(' · ') + ' · total ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
    return;
  }
  lap('validation');

  // ---- write the independent customer demo ----
  const oi = PATHS.internal(out);
  fs.mkdirSync(path.join(oi, 'previews'), { recursive: true });
  fs.mkdirSync(path.join(oi, 'intelligence'), { recursive: true });
  console.log('Personalizing captured content …');
  const files = screenFiles(R);
  const imageRules = (map.images || []).filter(r => r && r.state === 'empty' && (r.alt || r.id));   // entries of another shape are refused above
  // an empty state that slides content under sticky or fixed product UI (positions frozen in the capture) is
  // not used on that screen: its pictures are cleared in place instead (same boxes, unchanged layout)
  const viewportOf = n => caps.captures.find(c => c.node_key === n)?.viewport;
  const pending = [];
  if (imageRules.length) for (const x of files) {
    const im = T.emptyImages(x.html, imageRules.filter(r => !r.screens || r.screens.includes(x.node)));
    if (im.emptied.length) pending.push({ node: x.node, before: x.head + x.html, after: x.head + im.html, viewport: viewportOf(x.node) });
  }
  if (pending.length) console.log('Checking empty image states against sticky product UI …');
  const inPlaceOnly = await D.layoutGuard(pending);
  lap('image guard');
  const made = personalizeScreens(files, map, { imageRules, inPlaceOnly }), { hits, problems, emptied, clearedImages } = made;
  { const pt = productTextErrors(hits, R, worlds, new Set(BCX.configured(map).adapted.map(e => e.from))); if (pt.length) return reject(pt, warnings); }
  const fresh = path.join(oi, 'previews.new'); fs.rmSync(fresh, { recursive: true, force: true }); fs.mkdirSync(fresh, { recursive: true });
  for (const x of made.screens) T.writeCapture(path.join(fresh, x.f), x.page, x.head + x.html);
  { const miss = imageRules.filter(r => ![...emptied, ...clearedImages].some(x => (r.alt && x.alt === r.alt) || (r.id && x.id === String(r.id).replace(/^#/, '')))).map(r => 'content-map image "' + (r.alt || '#' + r.id) + '"' + (r.screens ? ' on ' + r.screens.join(', ') : '') + ' matched no picture (only <img> pictures can be emptied; use the alt text or id as recorded, see "Data images" in pack.md)');
    if (miss.length) { fs.rmSync(fresh, { recursive: true, force: true }); return reject(miss, warnings); } }
  (map.elements || []).forEach(e => { if (!hits.some(h => h.element === String(e.id).replace(/^#/, '') && h.node === e.node_key)) problems.push('element #' + e.id + ' on ' + e.node_key + ' was not changed'); });
  if (problems.length) warn(...problems.map(p => 'content: ' + p));
  lap('personalization');
  // product controls changed? (a hit whose element is a button/tab/nav item with exactly that label)
  const configuredFrom = new Set(BCX.configured(map).adapted.map(e => e.from)), controlHits = hits.filter(h => !configuredFrom.has(h.entity) && (() => { const it = h.id && C.itemOn(R.screens.get(h.node), h.id); return it && /^(button|tab|nav|input)$/.test(it.kind) && it.label.trim() === h.before; })());
  const controlCount = new Set(controlHits.map(h => h.node + h.id)).size;
  const enteredRows = made.entered; enteredEcho(enteredRows, ents).forEach(warn);
  if (R.multi) fs.writeFileSync(path.join(oi, 'captures-manifest.json'), JSON.stringify(caps, null, 1));
  else fs.copyFileSync(PATHS.internal(R.dir, 'captures-manifest.json'), path.join(oi, 'captures-manifest.json'));
  // what changed against the approved reference, step by step: the review looks at nothing else (review.js)
  const touched = new Set([...hits, ...emptied, ...clearedImages].map(h => h.node));
  const changes = flat.map((s, k) => ({ id: steps[k].id, step: k + 1, ...G.label(s, steps[k], touched.has(s.node)) })), count = c => changes.filter(x => x.change === c).length;
  fs.writeFileSync(path.join(cdir, 'changes.json'), JSON.stringify({ schema_name: 'demo-changes', schema_version: '1', mode, steps: changes }, null, 1) + '\n');
  const storyHash = sha(JSON.stringify(story) + JSON.stringify(map)).slice(0, 16);
  const flow = {
    schema_version: R.flow.schema_version, schema_name: R.flow.schema_name, id: flowId, title: story.title || R.flow.title,
    source_fingerprint: sha(flowId + (R.multi ? JSON.stringify(pins.map(p => ({ ...p, pinned_at: undefined }))) : JSON.stringify({ ...pin, pinned_at: undefined })) + steps.map(x => x.id).join()).slice(0, 32),   // the structure Studio edits rely on: content fixes keep saved edits valid
    settings: R.flow.settings,
    generated: { by: 'factory/demos/customize.js', kind: experience.customer ? 'customer' : experience.type, ...(experience.customer ? {} : { experience: { type: experience.type, name: experience.name } }), ...(R.multi ? { references: pins } : { reference: pin }), story_fingerprint: storyHash, audience, style: story.style, ...(mode ? { mode } : {}) },
    steps,
  };
  fs.writeFileSync(path.join(oi, 'flow.json'), JSON.stringify(flow, null, 1));
  const chapterStarts = []; let n = 0;
  (story.chapters || []).forEach(c => { chapterStarts.push({ ...(c.id ? { id: c.id } : {}), title: c.title, from_step: n + 1, ...(c.product ? { product: c.product } : {}), ...((c.concepts || []).length ? { concepts: c.concepts } : {}) }); n += c.steps.length; });
  fs.writeFileSync(path.join(out, 'chapters.json'), JSON.stringify({ note: 'Generated from _internal/customer/customer-story.json. from_step is 1-based.', chapters: chapterStarts }, null, 2));

  // the demo's screens as its own packed store (verified), before anything reads them; it stays independent of the reference
  { const p = STORE.packPreviews(oi, fresh); fs.rmSync(fresh, { recursive: true, force: true }); console.log('Screens: ' + p.screens + ' packed (' + p.parts + ' shared parts)'); }
  lap('packing');
  // evidence of the personalized screens (for the Studio's AI refinement and the consistency check)
  // one render per personalized screen for both the evidence and the content check (cached by content)
  const demoNodes = [...new Set(steps.map(s => s.node_key))];
  const shared = {}, shotOf = n => path.join(oi, 'previews', n + '.html');
  console.log('Checking all reachable content of the demo screens …');   // every text a viewer can see or reach by scrolling
  const seenOn = await RENDER.render(demoNodes.map(n => ({ id: 'packed:' + D.idOf(shotOf(n)), html: () => D.packedOf(shotOf(n), false), viewport: viewportOf(n),
    scans: { inventory: [X.inventory, X.scanArg(flow, n)], scan: [D.scan] } })), { progress: true, stats: shared });   // the evidence's own scan (extract.js): its renders below are cache hits
  const reach = new Map(demoNodes.map((n, i) => [n, seenOn[i].scan]));
  console.log('Rendered ' + shared.rendered / 2 + ' screen(s), ' + shared.cached / 2 + ' unchanged (cached)');
  lap('rendering');
  console.log('Extracting evidence of the personalized screens …');
  execFileSync(process.execPath, [PATHS.engine('factory', 'evidence', 'extract.js'), '--input', out, '--output', path.join(oi, 'intelligence'), '--force'], { stdio: ['ignore', 'ignore', 'inherit'] });
  lap('evidence');
  const S = n => 'S' + (demoNodes.indexOf(n) + 1) + ' ' + (R.screens.get(n)?.name || n).split('|').slice(-1)[0].trim();
  const wordRe = w => new RegExp(T.bounded(String(w)), 'iu');
  const remaining = [], sourceLeft = new Map(), terms = (map.source_terms || []).filter(Boolean).map(t => [t, wordRe(t)]);
  for (const [n, r] of reach) for (const x of r.texts) {
    for (const e of ents) {
      const own = e.to && e.to.includes(e.from) ? x.text.split(e.to).join('') : x.text;   // the replacement itself may contain the original name
      const hit = e.match === 'exact' ? x.text === e.from : new RegExp(wordRe(e.from).source, 'u').test(own);
      if (hit && !(e.except || []).includes(x.id)) remaining.push({ node: n, id: x.id, state: x.state, label: x.text.slice(0, 80), entity: e.from, scope: !e.screens || e.screens.includes(n) ? 'in scope' : 'outside the entity\'s screens' });
    }
    const t = terms.filter(([, re]) => re.test(x.text)).map(([w]) => w);
    if (t.length) { const k = n + '\u0000' + x.text; if (!sourceLeft.has(k)) sourceLeft.set(k, { node: n, text: x.text.slice(0, 100), state: x.state, terms: t }); }
  }
  // the early signal of check.md, here on what the rendered screens show: source-world terms and raw HTML entities, by element
  const world = { items: BCX.sourceWorld(map, [...reach].map(([n, r]) => ({ node: n, finals: r.texts.map(x => [x.text, x.id]) }))).filter(notMust), no: n => (scrAll.includes(n) ? 'S' + (scrAll.indexOf(n) + 1) : 'outside') };
  if (world.items.length) warn(worldWarning(worldTexts(world.items).length, 'report.md'));
  const shownImages = [];
  for (const [n, r] of reach) for (const im of r.images) shownImages.push({ node: n, ...im });   // cleared images are hidden, so not listed here
  // a picture that shows a record of the source world cannot be adapted by words: blank it or keep it on purpose (PERSONALIZATION-9, L-140). It shows a record when
  // its recorded alternative text is a text of the world's records, or is the record's own identity (the slug of its asset id), or is the title of the record the page shows, or is a recorded file name (data; the
  // product's icons carry labels). Decided by the content map ("keep" with a reason); nothing is guessed from the picture itself.
  { const N = require('../content/native.js'), z = t => N.norm(String(t || '').replace(/[\u200b-\u200d\u2060\ufeff]/g, '')), slug = t => z(t).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''),
      texts = new Set(), ids = new Set(), kept = (map.images || []).filter(r => r && r.state === 'keep'), FILE = /\.(jpe?g|png|gif|webp|svg)$/i;
    for (const x of worlds) for (const e of x.world.entities) if (e.asset) { texts.add(z(e.from)); ids.add(slug(String(e.asset).split(':').slice(1).join(':'))); }
    for (const e of map.entities || []) if (e.asset && e.to) texts.add(z(e.to));   // the record's names the content map wrote (the shown alternative text is personalized)
    const recorded = im => (C.itemOn(R.screens.get(im.node), im.id) || {}).label || im.alt || '';
    // the title of the record the page shows: a heading, section or text of the page that holds the picture's alternative text. A page whose pictures each match their own
    // heading (four or more different ones) is a collection of the product's tiles, not a record.
    const titleMatch = new Map(), titledAlts = n => titleMatch.get(n) || titleMatch.set(n, new Set(shownImages.filter(i => i.node === n && i.alt && ((R.screens.get(n) || {}).items || []).some(it => /^(heading|section|text)$/.test(it.kind || '') && [it.label, T.personalizeText(it.label || '', map)].some(l => z(l).includes(z(i.alt))))).map(i => z(i.alt)))).get(n);
    const titled = im => titledAlts(im.node).has(z(im.alt)) && titledAlts(im.node).size < 4;
    const shows = im => { const a = recorded(im); return !!a && (texts.has(z(a)) || ids.has(slug(a)) || FILE.test(a.trim()) || titled(im)); };
    const decided = im => kept.some(r => (r.id && String(r.id).replace(/^#/, '') === String(im.id)) || (r.alt && [recorded(im), im.alt].some(a => z(a) === z(r.alt))));
    const open = shownImages.filter(im => shows(im) && !decided(im)), names = [...new Set(open.map(im => recorded(im) || im.alt))];
    if (names.length) return reject(names.map(a => 'data image "' + a.slice(0, 80) + '" (' + [...new Set(open.filter(im => (recorded(im) || im.alt) === a).map(im => S(im.node)))].slice(0, 4).join(', ') + ') shows a record of the source world: blank it ({ "alt": "<its alt text, recorded or as shown>", "state": "empty" }) or keep it on purpose ({ "alt": "<its alt text>", "state": "keep", "reason": "…" }) in the content map'), warnings); }

  // reusable customer knowledge (same shape as reference knowledge, personalized consistently)
  const pk = v => (typeof v === 'string' ? T.personalizeText(v, map) : Array.isArray(v) ? v.map(pk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, pk(b)])) : v);
  const rks = R.parts.map(P => P.knowledge || {}), rk = rks[0];
  const stepOf = new Map(flat.map(s => [s.from, sid(s)]));
  const knowledge = {
    schema_name: 'customer-knowledge', schema_version: '1', demo_id: flowId,
    experience: { type: experience.type, name: experience.name },
    customer: !experience.customer ? null : customer ? { name: customer.name, industry: customer.industry, region: customer.region, website: customer.website, researched_at: customer.researched_at, facts: customer.facts, assumptions: customer.assumptions } : { name: request.customer_name || null },
    request, ...(mode ? { mode, plan: story.plan || null, data: story.data || {} } : {}), style: story.style, persona: story.persona || null, ...(R.multi ? { references: pins } : { reference: pin }),
    scenario: story.scenario || pk(rk.scenario) || null, products: rks.flatMap(k => k.products || []), business_value: story.business_value || pk(rk.business_value) || [],
    capabilities: [],
    screens: pk(rks.flatMap(k => k.screens || [])),
    synthetic_content: { note: 'Illustrative sample content created for this demo; not the customer\'s actual data.', entities: ents.map(e => ({ from: e.from, to: e.to, kind: e.kind || null, screens: e.screens || 'all' })), elements: map.elements || [] },
    omitted_reference_steps: omitted.map(s => ({ id: s.id, title: s.title })),
    ...(rks.some(k => (k.author_intent || []).length) ? { author_intent: pk(rks.flatMap(k => k.author_intent || [])) } : {}),
    personalization_opportunities: pk(rks.flatMap(k => k.personalization_opportunities || [])),
  };
  // capability ↔ customer steps: generated references derive step ids from their story step ids (generate.js)
  R.parts.forEach((P, pi) => {
    const srcFlow = P.flow.generated?.source_flow_id;
    for (const c0 of rks[pi].capabilities || []) { const c = pk(c0); c.customer_steps = srcFlow ? (c0.steps || []).map(x => stepOf.get('gs-' + sha(srcFlow + ':' + x).slice(0, 20))).filter(Boolean) : []; delete c.steps; knowledge.capabilities.push(c); }
  });
  fs.writeFileSync(path.join(oi, 'intelligence', 'customer-knowledge.json'), JSON.stringify(knowledge, null, 1));

  // ---- report ----
  const named = BCX.leftovers(map, made.screens).names;
  if (named.length) warn('content: ' + named.length + ' text(s) still name someone the content map replaces, hidden text included (report)');
  const per = new Map();
  for (const h of hits) { if (h.email) continue; const k = h.entity ? 'entity "' + h.entity + '" → "' + ents.find(e => e.from === h.entity).to + '"' : 'element #' + h.element + ' (' + h.node + ')'; const v = per.get(k) || { n: 0, screens: new Set() }; v.n++; v.screens.add(h.node); per.set(k, v); }
  const notFound = ents.filter(e => !hits.some(h => h.entity === e.from));
  const secs = steps.reduce((a, s) => a + seconds(s.appearance, s.beacons.length), 0);
  const visits = s => s.reduce((a, x, i) => (i && x.node_key === s[i - 1].node_key ? a : a.concat(x.node_key)), []);
  const refVisits = visits(ref), custVisits = visits(steps);
  const report = [
    '# Experience demo report — ' + (customer?.name || experience.name), '',
    '- Demo: `' + flowId + '` · ' + rel(out) + ' · ' + steps.length + ' steps · ' + chapterStarts.length + ' chapters · ≈' + Math.round(secs / 60) + ' min (requested: ' + (request.duration_minutes ? request.duration_minutes + ' min' : 'not specified') + ')',
    ...(mode ? ['- Mode: ' + mode] : []),
    '- Audience: ' + audience + ' · style: ' + story.style + (story.persona ? ' · persona: ' + story.persona.name + ', ' + story.persona.role : ''),
    ...pins.map(p => '- Reference: `' + p.reference + '` (flow ' + p.flow_id + ', edits revision ' + p.edits_revision + ', pinned ' + p.pinned_at + '); captures copied and personalized; the reference is not used again'),
    '- Reference steps kept ' + kept.size + ' of ' + ref.length + ' · new steps ' + flat.filter(s => !s.from).length + ' · screen visits ' + custVisits.length + ' of ' + refVisits.length,
    '- Navigation beacons: ' + nav.kept + ' recorded kept, ' + nav.added + ' set by the story, ' + nav.recovered + ' recovered from left-out steps, ' + nav.dropped.length + ' replaced by Next',
    '- Continuity: ' + moves.filter(m => m.click).length + ' of ' + moves.length + ' screen changes with a click · ' + (runs.length ? runs.length + ' silent path(s), longest ' + Math.max(...runs) + ' click(s)' : 'no silent clicks'),
    '- Against the reference: ' + count('unchanged') + ' steps unchanged, ' + count('personalized') + ' personalized, ' + count('adapted') + ' adapted',
    '- Content: ' + hits.length + ' replacements · ' + ents.length + ' entities · ' + (map.elements || []).length + ' element texts · ' + notFound.length + ' entities not found · ' + remaining.length + ' reference names remain · ' + controlCount + ' controls renamed (review: content names in trees/links are expected)',
    '- Discovery: ' + [...reach.values()].reduce((a, r) => a + r.texts.length, 0) + ' reachable texts checked on ' + reach.size + ' screens (' + [...reach.values()].reduce((a, r) => a + r.texts.filter(x => x.state === 'scroll').length, 0) + ' below the fold or in scrollable areas) · ' + (terms.length ? sourceLeft.size + ' with industry-specific terms kept' : 'no source_terms') + ' · images: ' + emptied.length + ' set to the empty state, ' + clearedImages.length + ' cleared in place, ' + shownImages.length + ' data images shown',
    ...(R.multi ? ['', '## Composition (one segment per reference)', '', ...R.parts.map((P, i) => { const own = P.eff.flow.steps, k2 = own.filter(s => kept.has(s.id)).length, first = flat.findIndex(s => s.from && R.partOf.get(s.from) === i); return '- ' + (i + 1) + ' `' + pins[i].reference + '`: ' + k2 + ' of ' + own.length + ' steps kept · starts at demo step ' + (first + 1) + (i ? ' (after the bridge "' + [...flat.slice(0, first)].reverse().find(x => !x.from && x.type === 'MODAL')?.title + '")' : ''); })] : []),
    '', '## Omitted reference steps', '', ...(omitted.length ? omitted.map(s => '- ' + (refIdx.get(s.id) + 1) + ' "' + s.title + '"') : ['- none']),
    ...(mode ? ['', '## Needs and coverage', '', ...(request.needs || []).map(n => '- ' + n.need + ': ' + Object.entries(n.coverage || {}).map(([r, l]) => r + ' ' + l).join(', ')),
      ...(mode === 'standard' ? [] : ['', '## Plan', '', '- Question: ' + (story.plan?.need || ''), ...(story.plan?.capabilities || []).map(x => '- ' + x.capability + ': ' + x.treatment + (x.point ? ' — ' + x.point : '') + (x.because ? ' (' + x.because + ')' : ''))]),
      '', '## Data findings of the reference', '', ...(found.length ? found.map(f => '- ' + f.id + ' ' + f.kind + ': ' + (story.data?.[f.id] ? story.data[f.id].action + (story.data[f.id].note ? ' (' + story.data[f.id].note + ')' : '') : f.status + ' in the reference') + ' — ' + f.found) : ['- none']),
      '', '## Jumps (Next without a click)', '', ...(nav.jumps.length ? nav.jumps.map(j => '- ' + j) : ['- none'])] : []),
    '', '## Navigation replaced by Next', '', ...(nav.dropped.length ? nav.dropped.map(d => '- ' + d) : ['- none']),
    '', '## Content personalization', '', ...[...per].map(([k, v]) => '- ' + k + ': ' + v.n + ' × on ' + v.screens.size + ' screen(s)'),
    ...(notFound.length ? ['', 'Not found in the captures:', ...notFound.map(e => '- "' + e.from + '"')] : []),
    '', '## Entered and selected values (search queries, filters, form fields)', '', ...(enteredRows.size ? [...enteredRows.values()].map(r => '- ' + r.kind + (r.field ? ' "' + r.field + '"' : '') + ': "' + (/@/.test(r.value) ? '[e-mail address]' : r.value) + '"' + (r.after !== r.value ? ' → "' + r.after + '"' : ' (unchanged)') + ' · ' + r.screens + ' screen(s)') : ['- none']),
    ...(hits.some(h => h.email) ? ['', 'E-mail addresses replaced with "' + (typeof map.email === 'string' ? map.email : T.LEGACY_EMAIL) + '": ' + hits.filter(h => h.email).length] : []),
    '', '## Reference names that remain on the demo screens (visible or reachable by scrolling)', '', ...(remaining.length ? remaining.map(r => '- ' + S(r.node) + ' #' + r.id + ' (' + r.state + ', ' + r.scope + ') "' + r.label + '" (' + r.entity + ')') : ['- none']),
    '', '## On shown screens: texts still in the source world (' + worldTexts(world.items).length + ')', '', 'Texts of the demo screens that still hold a `source_terms` term or a raw HTML entity, by element (#capture id). S numbers as in pack.md. A review aid, not an error.', '', ...(world.items.length ? worldLines(world.items, world.no).map(x => '- ' + x) : ['- none']),
    '', '## Configuration adapted (' + configLines(map).length + ')', '', ...(configLines(map).length ? configLines(map).map(x => '- ' + x) : ['- none']),
    '', '## Remaining industry-specific content (kept as captured; content-map `source_terms`)', '', ...(!terms.length ? ['- not checked (no source_terms in the content map)'] : sourceLeft.size ? [...sourceLeft.values()].map(v => '- ' + S(v.node) + ' (' + v.state + ') "' + v.text + '" [' + v.terms.join(', ') + ']') : ['- none']),
    '', '## Data images', '', ...emptied.map(x => '- ' + S(x.node) + ' "' + x.alt + '": product empty image state (container ' + x.container + ' removed, as the product shows a record without an image)'),
    ...clearedImages.map(x => '- ' + S(x.node) + ' "' + x.alt + '": picture cleared in place, layout kept (' + x.reason + ')'),
    ...shownImages.map(x => '- ' + S(x.node) + ' "' + (x.alt || '(no alt)') + '" ' + x.w + 'x' + x.h + ' (' + x.state + '): shown as captured'),
    ...(!emptied.length && !clearedImages.length && !shownImages.length ? ['- none'] : []),
    '', '## Replaced names still in a screen (hidden text included)', '', ...(named.length ? named.map(x => '- "' + x.text + '" · ' + x.nodes.length + ' screen(s)') : ['- none']),
    '', '## Product controls touched (review)', '', ...(controlHits.length ? [...new Map(controlHits.map(h => [h.node + h.id, h]))].map(([, h]) => '- ' + (R.screens.get(h.node)?.name || h.node) + ' #' + h.id + ' "' + h.before + '" → "' + h.after + '"') : ['- none']),
    '', '## Warnings', '', ...(warnings.length ? warnings.map(w => '- ' + w) : ['- none']),
    '', '## Limitations', '', '- Text drawn inside images or canvas charts is not changed; captured layout is kept (very different text lengths may truncate or wrap).', '- All personalized content is illustrative sample data (see customer-knowledge.json → synthetic_content).', '',
  ];
  fs.writeFileSync(path.join(cdir, 'report.md'), report.join('\n'));
  fs.writeFileSync(path.join(cdir, 'replacements.json'), JSON.stringify(hits, null, 0));
  console.log(report.slice(2, 8 + pins.length).join('\n'));
  if (warnings.length) console.log('Warnings: ' + warnings.length + ' (see ' + rel(path.join(cdir, 'report.md')) + ')');
  if (fs.existsSync(B.editsFileOf(out))) console.log('Note: this demo has Studio edits (revision ' + readJSON(B.editsFileOf(out)).revision + '); they are applied on top (stable step ids).');
  if (!args['no-build']) {
    const run = s => execFileSync(process.execPath, [path.join(__dirname, s), '--input', out], { stdio: ['ignore', 'pipe', 'inherit'] }).toString().split('\n').filter(l => /written|Size/i.test(l)).join(' · ');
    console.log(run('build-demo.js'));
    lap('demo');
    const OUT = require('./outputs.js'), rec = OUT.record(out, { reason: args.reason || 'build' });
    console.log('Revision ' + rec.id + (rec.recorded ? ' recorded' : ' (unchanged)'));
    // the context's world: new names, and this demo's own earlier entries follow its latest build (a review correction; L-133); another
    // experience's entry never changes silently (shared with the guides and demos of the same context)
    const ps = experience.world && PATHS.kindOf(out) ? BCX.pairs(map, hits, n => recordingOf(R.parts[R.nodePart.get(n) ?? 0])) : [];
    if (ps.length) { const w = require('../content/world.js').recordCustomer(experience.world, ps, PATHS.store(out), { prune: true }); if (w.added || w.changed || w.removed) console.log('Context world ' + experience.world + ': ' + w.added + ' name(s) added' + (w.changed ? ', ' + w.changed + ' of this demo updated' : '') + (w.removed ? ', ' + w.removed + ' of this demo\'s earlier name(s) no longer used, removed' : '')); }
    if (experience.world && PATHS.kindOf(out)) for (const [rec, m] of BCX.used(map, hits, n => recordingOf(R.parts[R.nodePart.get(n) ?? 0]), [...emptied, ...clearedImages])) { const w = WORLD.recordScreens(experience.world, rec, m, { demo: PATHS.store(out), prune: true }); if (w.added || w.changed || w.removed) console.log('Context world ' + experience.world + ': ' + w.added + ' replacement(s) of ' + rec + ' kept for its next demo' + (w.changed ? ', ' + w.changed + ' of this demo updated' : '') + (w.removed ? ', ' + w.removed + ' of this demo\'s earlier replacement(s) no longer used, removed' : '')); }
    try { require('../library/manifest.js').write(out); } catch (e) { console.warn('manifest.json not written: ' + e.message); }
  }
  console.log('Timing: ' + laps.join(' · ') + ' · total ' + Math.round((Date.now() - t0) / 1000) + 's');
}

// adopt: the user's decision that one demo's mapping is the context's own. Only the context's world is written; no demo changes.
function adopt() {
  const { out, cdir, request, refDirs, experience } = demoPaths(); if (!experience.world) die('this demo has no context whose world could keep the mapping');
  const R = combine(refDirs.map(d => loadReference(d, null))), worlds = worldsOf(R), map = BCX.expand(loadMap(cdir), worlds, expandOpts(R, request, worlds)).map, hits = readJSON(path.join(cdir, 'replacements.json'), 'the replacements of a built demo (build it first)');
  const rec = n => recordingOf(R.parts[R.nodePart.get(n) ?? 0]), bad = [BCX.lint(map, { products: [...new Set(worlds.flatMap(x => WORLD.products(x.world)))] }), BCX.continuity(map, !!R.multi)].flatMap(x => x.errors); if (bad.length) die('the content map is not consistent:\n- ' + bad.join('\n- '));
  const e = WORLD.recordCustomer(experience.world, BCX.pairs(map, hits, rec), PATHS.store(out), { adopt: true }); let added = 0, changed = 0;
  for (const [r, m] of BCX.used(map, hits, rec)) { const w = WORLD.recordScreens(experience.world, r, m, { adopt: true, demo: PATHS.store(out) }); added += w.added; changed += w.changed; }
  console.log('Context world ' + experience.world + ': identified names ' + e.added + ' added, ' + e.changed + ' changed · screen content ' + added + ' added, ' + changed + ' changed (from ' + PATHS.store(out) + ')');
}

function reject(errors, warnings) {
  console.error('Story rejected (' + errors.length + '):\n  - ' + errors.join('\n  - ') + (warnings.length ? '\nWarnings:\n  - ' + warnings.join('\n  - ') : ''));
  process.exit(1);
}

const fail = e => die(e && e.message || String(e));
if (cmd === 'library') library();
else if (cmd === 'pack') pack().catch(fail);
else if (cmd === 'prepare') prepare().catch(fail);
else if (cmd === 'build') build().catch(fail);
else if (cmd === 'adopt') try { adopt(); } catch (e) { fail(e); }
else if (cmd === 'find') try { find(); } catch (e) { fail(e); }
else if (cmd === 'fix') try { fix(); } catch (e) { fail(e); }
else die('usage: customize.js library | prepare --reference <reference-dir> | pack --output <demo-dir> | build --output <demo-dir> [--no-build] | find --output <demo-dir> --words "<words>" [--shown]');
