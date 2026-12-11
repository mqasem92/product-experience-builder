#!/usr/bin/env node
'use strict';

/**
 * Product Experience Builder — Experience demo intelligence (M06, Phase 2B; deterministic part)
 *
 *   library                      summary of every Reference Demo in references/demos/ (knowledge, story, size) for selection
 *   pack  --output <demo-dir>    pins the reference named in <demo-dir>/_internal/customer/request.json and writes
 *                                the AI's personalization pack (pack.md): request, customer facts, reference
 *                                knowledge, current storyline, transitions, visible content inventory
 *   (AI)                         writes customer-story.json + content-map.json next to the pack
 *                                (factory/standards/demos/CUSTOMER-DEMO.md)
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
for (let i = 0; i < rest.length; i++) { const a = rest[i]; if (['--no-build', '--force', '--check', '--brief'].includes(a)) args[a.slice(2)] = true; else if (a.startsWith('--')) args[a.slice(2)] = rest[++i]; }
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
const shownTexts = R => R.parts.flatMap(P => { const pd = PATHS.internal(P.dir, 'previews'), bm = T.baselineMap(P.dir); return fs.readdirSync(pd).filter(f => f.endsWith('.html')).map(f => ({ node: f.slice(0, -5), texts: BCX.textsOf(path.join(pd, f), bm) })); });
// screen numbers, consecutive ones as a range: S1-S4,S7
function spans(nums) {
  const l = [...nums].sort((a, b) => a - b), out = [];
  for (let i = 0, j; i < l.length; i = j + 1) { j = i; while (l[j + 1] === l[j] + 1) j++; out.push('S' + l[i] + (j > i ? '-S' + l[j] : '')); }
  return out.join(',');
}
// the references' screens, packed: [{ f, node, page, head, html }]
const screenFiles = R => R.parts.flatMap(P => { const d = PATHS.internal(P.dir, 'previews'); return fs.readdirSync(d).map(f => ({ f, node: f.replace(/\.html$/, ''), ...T.readPacked(path.join(d, f)) })); });

// The content map applied to every screen: the one personalization, for the build and for the author's quick check (no image rules there)
function personalizeScreens(files, map, { imageRules = [], inPlaceOnly = new Set() } = {}) {
  const hits = [], problems = [], emptied = [], clearedImages = [], entered = new Map(), screens = [];
  for (const x of files) {
    const { node } = x, im = T.emptyImages(x.html, imageRules.filter(r => !r.screens || r.screens.includes(node)), inPlaceOnly.has(node) ? { inPlace: true, reason: 'the empty state would move content under sticky product UI on this screen' } : {});
    im.emptied.forEach(e => emptied.push({ ...e, node })); im.cleared.forEach(e => clearedImages.push({ ...e, node }));
    const r = T.personalize(im.html, T.compile(map, node), node);
    r.hits.forEach(h => hits.push({ ...h, node })); problems.push(...r.problems);
    const before = T.entered(x.html), after = T.entered(r.html);   // search queries, filters, form fields
    before.forEach((e, i) => { const a = after[i]?.value ?? e.value, k = e.kind + '|' + e.field + '|' + e.value + '|' + a, row = entered.get(k) || { ...e, after: a, files: new Set() }; row.files.add(x.f); row.screens = row.files.size; entered.set(k, row); });
    screens.push({ ...x, html: r.html });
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
// the author's view of a content map: what it replaces and what it leaves, without a build
const demoOrder = flat => [...new Set(flat.map(s => s.node))];
function writeCheck(file, look, map, order) {
  const L = BCX.leftovers(map, look.screens), S = n => (order.includes(n) ? 'S' + (order.indexOf(n) + 1) : 'outside'), at = nodes => { const l = [...new Set(nodes.map(S))]; return l.length > 6 ? l.length + ' screens' : l.join(', '); };
  const done = new Map(); for (const h of look.hits) { const k = h.before + '" → "' + h.after; (done.get(k) || done.set(k, []).get(k)).push(h.node); }
  const sec = (t, l, none) => ['', '## ' + t + ' (' + l.length + ')', '', ...(l.length ? l.map(x => '- ' + x) : ['- ' + none])];
  fs.writeFileSync(file, ['# What the screens will show', '', 'Written by `customer build --check`: the content map applied to every captured screen, hidden text included. S numbers as in pack.md.',
    ...sec('Names that are still there', L.names.map(x => '"' + x.text + '" · ' + at(x.nodes)), 'none'),
    ...sec('Left as captured, with a source term', L.terms.map(x => '"' + x.text + '" · ' + at(x.nodes)), (map.source_terms || []).length ? 'none' : 'not checked (no `source_terms` in the content map)'),
    ...sec('Entered values', [...look.entered.values()].filter(r => /\p{L}/u.test(r.value)).map(r => (/@/.test(r.value) ? 'an e-mail address' : '"' + r.value + '"') + (r.after !== r.value ? ' → "' + r.after + '"' : ' (unchanged)') + ' · ' + r.screens + ' screen(s)'), 'none'),
    ...sec('Replaced', [...done].sort((a, b) => b[1].length - a[1].length).map(([k, n]) => '"' + k + '" · ' + at(n)), 'nothing')].join('\n') + '\n');
  return L;
}

const authoringFrom = () => fs.readFileSync(PATHS.engine('factory', 'standards', 'demos', 'CUSTOMER-DEMO.md'), 'utf8').split('\n').findIndex(l => l.startsWith('## Authoring')) + 1;
// the pictures of a reference's steps (review.js): kept in the cache, made here when they are missing, while the pack is written
const picturesOf = P => PATHS.cache('review', path.basename(P.dir));
const pictures = R => Promise.all(R.parts.filter(P => fs.existsSync(path.join(P.dir, 'demo.html')) && !fs.existsSync(path.join(picturesOf(P), 'steps.md'))).map(P => new Promise(done =>
  execFile(process.execPath, [path.join(__dirname, 'review.js'), '--input', P.dir], e => { if (e) console.warn('No pictures of ' + path.basename(P.dir) + ': ' + String(e.message).slice(0, 200)); done(); }))));
async function pack() {
  const { out, cdir, request, refDirs, customer, experience } = demoPaths();
  const R = combine(refDirs.map(d => loadReference(d, null)));
  checkSelection(request, refDirs, d => R.parts.find(P => P.dir === d)?.edits?.revision || 0, 'pack');
  { const PR = require('../library/products.js'), misplaced = PR.place(out, PR.ofReferences(refDirs.map(d => PATHS.store(d)))); if (misplaced) die('this demo folder: ' + misplaced); }
  { const bad = G.requestProblems(request, request.references || [request.reference]); if (bad.length) die('request.json:\n- ' + bad.join('\n- ')); }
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
    '- **Look** before planning at the pictures of the reference’s steps: ' + R.parts.map(P => '`' + rel(picturesOf(P)).split(path.sep).join('/') + '/steps-NN.jpg`').join(', ') + ' in the workspace folder (two steps each: sheet 01 = steps 1 and 2).',
    '- **Check:** `--check` applies the content map to every screen and writes `check.md`: every replacement, what keeps a source term, and the replaced names that are still anywhere, hidden text included.',
    '- **How `content-map.json` is applied:** to every captured screen (also those outside the storyline), to visible and hidden text and to tooltips, alternative texts, placeholders and field values.',
    '  - `from` is case-sensitive, spelled as in this pack. `words` matches whole words inside any text; `exact` only a whole text (and its cut-off form, and after "Close", "Remove", "Edit" …). The longest match wins.',
    '  - A label marked "not a single text node" is several texts side by side: map its parts.',
    '  - The reference’s titles and narration get the same replacements, except entries limited to `screens`.',
    '  - `to` cannot be empty, and an `elements` entry needs an element with exactly one text.',
    '  - Length: a name or value up to 1.4 times the original (or 12 characters more); a description up to 1.4 times, at least 180 characters; a text the recording types, at most 60 characters (a longer one is not typed live).', '',
    '## Request', '', '```json', JSON.stringify(request, null, 1), '```', ''];
  { const M_ = { standard: ['Keep the complete reference journey: every step, in order, with the reference\'s clicks.', 'Write only what is new: `opening`, `closing`' + (R.multi ? ', `bridges`' : '') + ' and the content map. Adapt the words or the highlight of a step where it serves the personalization or the storytelling style (`steps`, CUSTOMER-DEMO-66); the others stay as they are.'],
      executive: ['Business outcomes, trust and decisions: fewer, richer steps (CUSTOMER-DEMO-28).'], business: ['Capabilities in daily work, for business users and stewards (CUSTOMER-DEMO-29).'], technical: ['How it works: rules, relationships and configuration, in depth (CUSTOMER-DEMO-30).'] };
    md.push('## Mode: ' + request.mode, '', ...M_[request.mode].map(x => '- ' + x), ...(request.mode === 'standard' ? [] : ['- Decide the point for this audience first, then the highlight and the words, then what to keep. A capability\'s listed audiences inform the choice; they never filter it.']),
      ...request.needs.map(n => '- Need: ' + n.need + ' — ' + Object.entries(n.coverage).map(([r, l]) => r + ': ' + l).join(', ') + (n.note ? ' (' + n.note + ')' : '')), ''); }
  md.push('## Context: ' + experience.type + ' "' + experience.name + '"', '', ...(experience.customer ? [] : ['- No customer: address the audience as ' + ({ industry: 'an organization of this industry', 'use-case': 'any organization with this need', product: 'anyone who evaluates the product' })[experience.type] + '. Never name or invent a customer; a fictional organization name is fine where the screens need one.']));
  if (customer) {
    md.push('- ' + customer.name + [customer.industry, customer.region, customer.researched_at && 'researched ' + customer.researched_at].filter(Boolean).map(x => ' · ' + x).join(''));
    for (const f of customer.facts || []) md.push('- Fact: ' + f.fact + ' (' + (f.source || 'no source') + ')');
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
      md.push('', '### Personalization opportunities (from the reference analysis)');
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
  md.push('', '## Reference storyline (current; use these step ids in `from`)', '');
  for (const c of R.eff.structure.chapters) {
    if (R.multi && c === R.parts.find(P => P.eff.structure.chapters[0] === c)?.eff.structure.chapters[0]) md.push('', '### — Reference `' + pins[R.parts.findIndex(P => P.eff.structure.chapters[0] === c)].reference + '` —');
    md.push('### ' + c.title);
    for (const id of c.step_ids) {
      const i = steps.findIndex(s => s.id === id), s = steps[i], nx = R.partOf.get(steps[i + 1]?.id) === R.partOf.get(id) ? steps[i + 1] : null;
      const b = (s.beacons || []).map(x => '#' + x.selector?.nv_id + ' ' + label(s.node_key, x.selector?.nv_id)).join(', ');
      md.push('- ' + (i + 1) + ' `' + id + '` ' + s.appearance + ' S' + (scr.indexOf(s.node_key) + 1) + ' "' + s.title + '"' + (s.selector?.nv_id ? ' · explains #' + s.selector.nv_id + ' ' + label(s.node_key, s.selector.nv_id) + (s.selector.with ? ' with #' + s.selector.with.join(', #') : '') : '') +
        (b ? ' · beacon ' + b : '') + (nx && nx.node_key !== s.node_key ? ' · → S' + (scr.indexOf(nx.node_key) + 1) : '') + ' — ' + C.stepParas(s).join(' '));
    }
  }
  md.push('', '## Screen changes with navigation candidates (for `navigate`)', '');
  // only moves between storyline screens can be used by `navigate`; recorded moves via screens no step uses are left out
  for (const t of R.evidence.transitions.filter(t => scr.includes(t.from) && scr.includes(t.to))) md.push('- S' + (scr.indexOf(t.from) + 1) + ' → S' + (scr.indexOf(t.to) + 1) + ': ' + (t.candidates.map(c => '#' + c.id + ' ' + c.kind + ' "' + c.label + '" (' + c.confidence + ')').join('; ') || 'none'));
  // Visible content inventory: what a viewer can read, with how often it occurs in the captured DOM
  console.log('Scanning captured content …');
  const dom = new Map();
  for (const n of scr) { const f = previewOf(R, n); if (!fs.existsSync(f)) continue; for (const s of T.strings(T.readPacked(f).html)) { const e = dom.get(s.text) || { count: 0, screens: [] }; e.count += s.count; e.screens.push(scr.indexOf(n) + 1); dom.set(s.text, e); } }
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
  md.push('', '## Visible content inventory', '', 'Visible label · kinds · screens where visible (S = storyline screen; "outside the storyline" = captured screens no step uses, available in the Studio) · occurrences in the captured DOM (all screens). Controls (button/tab/nav) are product UI unless they name customer content. Labels made of several texts that are all listed on their own (e.g. a table header row, a facet name with its count) are not repeated.', '');
  // A composite label (no single text node) is redundant when it splits into texts that are all listed here
  // on the same screens; its parts carry the exact spellings and the build matches words inside any text.
  const partsListed = (t, e) => {
    const w = t.replace(/\u200b/g, '').split(' '), ok = [true];
    for (let j = 1; j <= w.length; j++) { ok[j] = false; for (let i = 0; i < j && !ok[j]; i++) { const p = w.slice(i, j).join(' '); ok[j] = ok[i] && (!/\p{L}/u.test(p) || (p !== t && dom.has(p) && vis.has(p) && [...e.screens].every(n => vis.get(p).screens.has(n)))); } }
    return ok[w.length];
  };
  let composite = 0;
  for (const [t, e] of [...vis].sort((a, b) => b[1].screens.size - a[1].screens.size || a[0].localeCompare(b[0]))) {
    const d = dom.get(t);
    if (covered(t)) continue;
    if (!d && partsListed(t, e)) { composite++; continue; }
    md.push('- "' + (t.length > 100 ? t.slice(0, 100) + '…' : t) + '" · ' + [...e.kinds].join('/') + ' · ' + [...(e.screens.size ? [spans(e.screens)] : []), ...(e.outside.size ? [e.outside.size + ' screen(s) outside the storyline'] : [])].join(' + ') + ' · ' + (d ? d.count + '×' : 'not a single text node'));
  }
  if (composite) console.log('Inventory: ' + composite + ' composite label(s) left out (every part is listed on its own)');
  // Long texts (descriptions, definitions) once and in full: the lists above and below shorten them, an entity needs the exact spelling
  const long = new Map();
  for (const n of scr) { const f = previewOf(R, n); if (!fs.existsSync(f)) continue; for (const s of T.strings(T.readPacked(f).html, 4000)) if (s.text.length > 85 && !/[{}<>]|https?:/.test(s.text) && !covered(s.text)) { const e = long.get(s.text) || new Set(); e.add(scr.indexOf(n) + 1); long.set(s.text, e); } }
  if (long.size) md.push('', '## Long texts in full (exact spelling for `from`)', '', ...[...long].slice(0, 80).map(([t, s]) => '- "' + t + '" · ' + spans(s)));
  // Entered and selected values (search queries, filters, form fields): not in the visible inventory, but shown on screen
  const ent = new Map();
  for (const n of scr) { const f = previewOf(R, n); if (!fs.existsSync(f)) continue; for (const e of T.entered(T.readPacked(f).html)) { const v = /@/.test(e.value) ? '[e-mail address: replaced automatically]' : e.value; const k = e.kind + '\u0000' + v + '\u0000' + e.field; const x = ent.get(k) || { ...e, value: v, screens: new Set() }; x.screens.add(scr.indexOf(n) + 1); ent.set(k, x); } }
  md.push('', '## Entered and selected values (search queries, filters, form fields)', '', 'Values typed or selected in the captured state. A search query or filter must match the personalized results it produced: map it (usually `exact`, in the case typed) together with the content. Product settings (search type, zoom, page number) stay.', '',
    ...([...ent.values()].map(e => '- ' + e.kind + ' "' + e.value + '"' + (e.field ? ' in "' + e.field + '"' : '') + ' · ' + spans(e.screens)) || []), ...(ent.size ? [] : ['- none']));
  // Text present in the DOM of most screens but never visible in the captured state (account menus, org names): easy to miss
  const hidden = [...dom].filter(([t, e]) => !vis.has(t) && !covered(t) && e.screens.length >= Math.max(2, Math.ceil(scr.length / 2))).sort((a, b) => b[1].screens.length - a[1].screens.length).slice(0, 80);
  // Hidden text shaped like a person or organization name (e.g. the capturing account, owners in collapsed panels)
  const NAME = /^\p{Lu}[\p{Ll}'-]+( \p{Lu}[\p{Ll}'-]+){1,2}$/u;
  const names = [...dom].filter(([t, e]) => !vis.has(t) && !covered(t) && e.screens.length >= 2 && NAME.test(t)).slice(0, 120);
  // Complete discovery: content reachable by scrolling (below the fold, scrollable panels) and data images
  console.log('Discovering content below the fold …');
  const vpOf = new Map(R.parts.flatMap(P => readJSON(PATHS.internal(P.dir, 'captures-manifest.json')).captures.map(c => [c.node_key, c.viewport])));
  const found = await D.reference(scr.filter(n => fs.existsSync(previewOf(R, n))).map(n => ({ node: n, file: previewOf(R, n), viewport: vpOf.get(n) })));
  md.push('', '## Content below the fold or in scrollable areas', '', 'Reachable by scrolling, so part of the demo, but not in the visible inventory. Personalize it like visible content (PERSONALIZATION.md).', '');
  for (const [n, r] of found) {
    const seen = new Set(), list = r.texts.filter(x => x.state === 'scroll' && !vis.has(x.text) && !covered(x.text) && !seen.has(x.text) && seen.add(x.text));
    if (list.length) md.push('- S' + (scr.indexOf(n) + 1) + ': ' + list.slice(0, 150).map(x => '"' + (x.text.length > 120 ? x.text.slice(0, 120) + '…' : x.text) + '"').join(' · ') + (list.length > 150 ? ' · … ' + (list.length - 150) + ' more' : ''));
  }
  const imgs = new Map();
  for (const [n, r] of found) for (const im of r.images) { const k = im.alt || '(no alt) #' + im.id; const e = imgs.get(k) || { screens: new Set(), size: im.w + 'x' + im.h, state: im.state }; e.screens.add(scr.indexOf(n) + 1); imgs.set(k, e); }
  md.push('', '## Data images (photos and pictures in the captured data)', '', 'Icons and badges are product UI and are not listed. An image that does not fit the scenario can switch to the product\'s empty image state (content-map `images`).', '',
    ...(imgs.size ? [...imgs].map(([k, e]) => '- "' + k + '" · ' + e.size + ' · ' + spans(e.screens)) : ['- none']));
  md.push('', '## Hidden text that may name people or organizations', '', 'Not visible in the captured state but present in the DOM (menus, collapsed panels, tooltips). Map every real-looking person or organization name to a fictional one; ignore product labels.', '', names.map(([t, e]) => '"' + t + '" (' + e.screens.length + ' screens)').join(' · '));
  const named = new Set(names.map(([t]) => t));
  md.push('', '## Recurring hidden text (in the DOM of most screens, not visible in the captured state)', '', 'Mostly product menus; check for names, organizations or e-mail addresses and map them too. Names listed in the previous section are not repeated.', '', ...hidden.filter(([t]) => !named.has(t)).map(([t, e]) => '- "' + (t.length > 100 ? t.slice(0, 100) + '…' : t) + '" · ' + e.screens.length + ' screens · ' + e.count + '×'));
  fs.mkdirSync(cdir, { recursive: true });
  fs.writeFileSync(path.join(cdir, 'pack.md'), md.join('\n') + '\n');
  await shots;
  shownTexts(R);   // ready for the author's quick checks
  if (fresh) fs.writeFileSync(mapFile, JSON.stringify({ schema_name: 'content-map', schema_version: '1', ...start }, null, 1) + '\n');
  fs.writeFileSync(path.join(cdir, 'pin.json'), JSON.stringify(R.multi ? pins : pin, null, 2) + '\n');
  console.log('Pack: ' + rel(path.join(cdir, 'pack.md')) + ' (' + Math.round(Buffer.byteLength(md.join('\n')) / 1024) + ' KB) · ' + pins.map(p => 'reference ' + p.reference + ' pinned at edits revision ' + p.edits_revision).join(' · '));
  console.log('Next: write customer-story.json and content-map.json there (factory/standards/demos/CUSTOMER-DEMO.md), then: node factory/factory.js customer build ' + PATHS.store(out) + ' --check');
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
  const written = readJSON(path.join(cdir, 'customer-story.json')), mode = request.mode || null;
  if (mode && !G.MODES.includes(mode)) die('request.json: "mode" must be one of ' + G.MODES.join(', '));
  written.style = written.style || request.style; if (written.style === 'persona' && !written.persona && request.persona) written.persona = request.persona;   // what the brief settled
  const complete = G.expand(written, mode, R), story = complete.story;   // Standard: the whole reference journey
  const map = readJSON(path.join(cdir, 'content-map.json'));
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
  const found = G.findings(R), shown = new Set(flat.map(s => s.node));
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
    for (const r of [BCX.lint(map), BCX.continuity(map, !!R.multi)]) { r.errors.forEach(m => err('content: ' + m)); r.warnings.forEach(m => warn('content: ' + m)); }
    BCX.conflicts(map, experience.world, recs).forEach(m => warn('content: ' + m)); }
  { const seen = new Set(); for (const c of story.chapters || []) { if (c.id && seen.has(c.id)) err('chapter id ' + c.id + ' is used twice'); seen.add(c.id); if (!c.id) warn('chapter "' + c.title + '" has no id'); }
    for (const m of require('../knowledge/concepts.js').unknown([...new Set((story.chapters || []).flatMap(c => c.concepts || []))])) err('chapter concepts: ' + m); }
  // ---- content map against the reference captures ----
  const ents = map.entities || [];
  ents.forEach((e, i) => { if (!e.from || typeof e.to !== 'string' || !e.to) err('content-map entity ' + (i + 1) + ': from and to are required'); if (e.from === e.to) warn('entity "' + e.from + '" maps to itself'); });
  for (const e of ents) for (const o of ents) if (e !== o && o.match !== 'exact' && e.to.includes(o.from) && !e.from.includes(o.from)) warn('entity "' + e.from + '" → "' + e.to + '" contains "' + o.from + '" (only one pass is made: it stays as written)');
  // narration and titles must use the customer's names, not the replaced reference names
  for (const [k, s] of flat.entries()) for (const e of ents) {
    if (e.screens || e.match === 'exact' || e.keep_in_narration) continue;
    const re = new RegExp('(?<![\\p{L}\\p{N}_])' + e.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_])', 'u');
    if (re.test(s.title + ' ' + (s.narration || []).join(' '))) err('step ' + (k + 1) + ' (' + s.id + '): narration or title still says "' + e.from + '" (the screen now shows "' + e.to + '")');
  }
  if (story.style === 'persona' && story.persona?.name) {
    for (const n of C.personaNotes(flat.map(s => ({ type: s.type, title: s.title, paras: s.narration })), story.persona.name)) warn(n);
  }
  if (!/illustrative|sample|synthetic|fictional/i.test((flat[0].narration || []).join(' '))) warn('the first step does not say that the data is illustrative');
  const minutes = Math.round(steps.reduce((a, x) => a + seconds(x.appearance, x.beacons.length), 0) / 60), moves = G.moves(steps), runs = G.silentRuns(steps);
  if (mode && request.duration_minutes && Math.abs(minutes - request.duration_minutes) > Math.max(2, request.duration_minutes * 0.25)) warn('about ' + minutes + ' min, but ' + request.duration_minutes + ' min were requested' + (mode === 'standard' ? ' (Standard keeps the complete journey: tell the user)' : ''));
  if (errors.length) return reject(errors, warnings);
  if (args.check) {
    // fast check: story, navigation, composition and content-map rules, and whether the screens show each name; nothing is rendered; only check.md is written
    const key = MEMO.key('unmatched', map.entities || [], pins.map(p => [p.reference, p.previews || p]), R.parts.map(P => T.baselineMap(P.dir))), was = MEMO.get('unmatched', key), miss = was || BCX.unmatched(map, shownTexts(R)); if (!was) MEMO.put('unmatched', key, miss);
    for (const x of miss) warn('content: no screen shows "' + x.from.slice(0, 80) + '"' + (x.near ? ': the screen writes "' + x.near.slice(0, 120) + '" (copy it exactly)' : x.away ? ' among the screens this entry names' : ': remove or correct it'));
    const look = personalizeScreens(screenFiles(R), map);
    look.problems.forEach(p => warn('content: ' + p)); enteredEcho(look.entered, ents).forEach(warn);
    const seen = writeCheck(path.join(cdir, 'check.md'), look, map, demoOrder(flat));
    for (const x of seen.names) warn('content: "' + x.text.slice(0, 80) + '" still names someone the content map replaces (hidden text counts; ' + x.nodes.length + ' screen(s))');
    console.log('Check passed: ' + steps.length + ' steps · ' + (story.chapters || []).length + ' chapters · ≈' + Math.round(steps.reduce((a, x) => a + seconds(x.appearance, x.beacons.length), 0) / 60) + ' min · beacons ' + nav.kept + ' kept, ' + nav.dropped.length + ' replaced by Next' + ' · ' + moves.filter(m => m.click).length + ' of ' + moves.length + ' screen changes with a click' +
      (warnings.length ? '\nWarnings (' + warnings.length + '):\n  - ' + warnings.join('\n  - ') : '\nWarnings: none') +
      '\nWhat the screens will show (replaced, left as captured): ' + rel(path.join(cdir, 'check.md')) + '\nNot checked here (needs the full build): pictures and layout.');
    return;
  }
  lap('validation');

  // ---- write the independent customer demo ----
  const oi = PATHS.internal(out);
  fs.mkdirSync(path.join(oi, 'previews'), { recursive: true });
  fs.mkdirSync(path.join(oi, 'intelligence'), { recursive: true });
  console.log('Personalizing captured content …');
  const files = screenFiles(R);
  const imageRules = (map.images || []).filter(r => r && r.state === 'empty' && (r.alt || r.id));
  if ((map.images || []).length !== imageRules.length) warn('content-map images: each entry needs "state": "empty" and "alt" or "id" (others ignored)');
  // an empty state that slides content under sticky or fixed product UI (positions frozen in the capture) is
  // not used on that screen: its pictures are cleared in place instead (same boxes, unchanged layout)
  const viewportOf = n => caps.captures.find(c => c.node_key === n)?.viewport;
  const pending = [];
  if (imageRules.length) for (const x of files) {
    const im = T.emptyImages(x.html, imageRules.filter(r => !r.screens || r.screens.includes(x.node)));
    if (im.emptied.length) pending.push({ node: x.node, before: STORE.expand(x.head + x.html), after: STORE.expand(x.head + im.html), viewport: viewportOf(x.node) });
  }
  if (pending.length) console.log('Checking empty image states against sticky product UI …');
  const inPlaceOnly = await D.layoutGuard(pending);
  lap('image guard');
  const made = personalizeScreens(files, map, { imageRules, inPlaceOnly }), { hits, problems, emptied, clearedImages } = made;
  const fresh = path.join(oi, 'previews.new'); fs.rmSync(fresh, { recursive: true, force: true }); fs.mkdirSync(fresh, { recursive: true });
  for (const x of made.screens) T.writeCapture(path.join(fresh, x.f), x.page, x.head + x.html);
  imageRules.forEach(r => { if (![...emptied, ...clearedImages].some(x => (r.alt && x.alt === r.alt) || (r.id && x.id === String(r.id).replace(/^#/, '')))) problems.push('image "' + (r.alt || '#' + r.id) + '" was not found (only <img> pictures can be emptied or cleared)'); });
  (map.elements || []).forEach(e => { if (!hits.some(h => h.element === String(e.id).replace(/^#/, '') && h.node === e.node_key)) problems.push('element #' + e.id + ' on ' + e.node_key + ' was not changed'); });
  if (problems.length) warn(...problems.map(p => 'content: ' + p));
  lap('personalization');
  // product controls changed? (a hit whose element is a button/tab/nav item with exactly that label)
  const controlHits = hits.filter(h => { const it = h.id && C.itemOn(R.screens.get(h.node), h.id); return it && /^(button|tab|nav|input)$/.test(it.kind) && it.label.trim() === h.before; });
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
    generated: { by: 'factory/demos/customize.js', kind: experience.customer ? 'customer' : experience.type, customer: experience.customer ? customer?.name || request.customer_name || null : null, ...(experience.customer ? {} : { experience: { type: experience.type, name: experience.name } }), ...(R.multi ? { references: pins } : { reference: pin }), story_fingerprint: storyHash, audience, style: story.style, ...(mode ? { mode } : {}) },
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
  const seenOn = await RENDER.render(demoNodes.map(n => ({ id: D.idOf(shotOf(n)), html: () => T.readCapture(shotOf(n)).html, viewport: viewportOf(n),
    scans: { inventory: [X.inventory, X.recordedIds(flow, n)], scan: [D.scan] } })), { progress: true, stats: shared });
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
  const shownImages = [];
  for (const [n, r] of reach) for (const im of r.images) shownImages.push({ node: n, ...im });   // cleared images are hidden, so not listed here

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
    ...(hits.some(h => h.email) ? ['', 'E-mail addresses replaced with "' + (map.email || 'demo.user@example.com') + '": ' + hits.filter(h => h.email).length] : []),
    '', '## Reference names that remain on the demo screens (visible or reachable by scrolling)', '', ...(remaining.length ? remaining.map(r => '- ' + S(r.node) + ' #' + r.id + ' (' + r.state + ', ' + r.scope + ') "' + r.label + '" (' + r.entity + ')') : ['- none']),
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
    // the context's world: new names only, never a silent change (shared with the guides of the same context)
    const ps = experience.world && PATHS.kindOf(out) ? BCX.pairs(map, hits, n => recordingOf(R.parts[R.nodePart.get(n) ?? 0])) : [];
    if (ps.length) { const w = require('../content/world.js').recordCustomer(experience.world, ps, PATHS.store(out)); if (w.added) console.log('Context world ' + experience.world + ': ' + w.added + ' name(s) added'); }
    if (experience.world && PATHS.kindOf(out)) for (const [rec, m] of BCX.used(map, hits, n => recordingOf(R.parts[R.nodePart.get(n) ?? 0]), [...emptied, ...clearedImages])) { const w = WORLD.recordScreens(experience.world, rec, m); if (w.added) console.log('Context world ' + experience.world + ': ' + w.added + ' replacement(s) of ' + rec + ' kept for its next demo'); }
    try { require('../library/manifest.js').write(out); } catch (e) { console.warn('manifest.json not written: ' + e.message); }
  }
  console.log('Timing: ' + laps.join(' · ') + ' · total ' + Math.round((Date.now() - t0) / 1000) + 's');
}

// adopt: the user's decision that one demo's mapping is the context's own. Only the context's world is written; no demo changes.
function adopt() {
  const { out, cdir, refDirs, experience } = demoPaths(); if (!experience.world) die('this demo has no context whose world could keep the mapping');
  const R = combine(refDirs.map(d => loadReference(d, null))), map = readJSON(path.join(cdir, 'content-map.json')), hits = readJSON(path.join(cdir, 'replacements.json'), 'the replacements of a built demo (build it first)');
  const rec = n => recordingOf(R.parts[R.nodePart.get(n) ?? 0]), bad = [BCX.lint(map), BCX.continuity(map, !!R.multi)].flatMap(x => x.errors); if (bad.length) die('the content map is not consistent:\n- ' + bad.join('\n- '));
  const e = WORLD.recordCustomer(experience.world, BCX.pairs(map, hits, rec), PATHS.store(out), { adopt: true }); let added = 0, changed = 0;
  for (const [r, m] of BCX.used(map, hits, rec)) { const w = WORLD.recordScreens(experience.world, r, m, { adopt: true }); added += w.added; changed += w.changed; }
  console.log('Context world ' + experience.world + ': identified names ' + e.added + ' added, ' + e.changed + ' changed · screen content ' + added + ' added, ' + changed + ' changed (from ' + PATHS.store(out) + ')');
}

function reject(errors, warnings) {
  console.error('Story rejected (' + errors.length + '):\n  - ' + errors.join('\n  - ') + (warnings.length ? '\nWarnings:\n  - ' + warnings.join('\n  - ') : ''));
  process.exit(1);
}

const fail = e => die(e && e.message || String(e));
if (cmd === 'library') library();
else if (cmd === 'pack') pack().catch(fail);
else if (cmd === 'build') build().catch(fail);
else if (cmd === 'adopt') try { adopt(); } catch (e) { fail(e); }
else die('usage: customize.js library | pack --output <demo-dir> | build --output <demo-dir> [--no-build]');
