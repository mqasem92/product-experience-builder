#!/usr/bin/env node
'use strict';
/**
 * Product Experience Builder — Task discovery and catalog (G3, deterministic part; the AI part is factory/standards/guides/TASKS.md)
 *
 * A guide recording is a long walkthrough of several tasks. This module finds the generic task-boundary signals in the
 * recording's evidence (no rendering, no product-specific strings), prints a compact outline for the AI, validates the
 * catalog the AI writes, and resolves a task (by id or in natural language) for `factory.js guide new`.
 *
 * Catalog folder: recordings/guides/<id>/_internal/catalog/ (discovery material only, never playable)
 *   evidence/        the extractor's evidence of the whole recording (blind; reused by its own fingerprint check)
 *   private-map.json people and organizations on the recorded screens; applied to everything this tool prints
 *   catalog.json     written by the AI (TASKS.md), validated and stamped by --apply
 *   catalog.md       readable list (generated)
 *   (product concepts: references/knowledge/<product>/concepts.json; business world: references/worlds/<id>/world.json)
 *
 *   node factory/guides/tasks.js --recording <id>                    outline, signals, candidate segments
 *   node factory/guides/tasks.js --recording <id> --steps 8-11       detail of those recorded steps only
 *   node factory/guides/tasks.js --recording <id> --private-check [--fix]   private-data check of every screen (people, user names, initials, e-mail, leaks, product labels);
 *        only the recorder's environment and people in operational places (content/privacy.js classify, L-192); --fix maps them and gives
 *        a new map its privacy level (factory.js recording privacy sets it by the user's decision)
 *   node factory/guides/tasks.js --recording <id> --apply            validate catalog.json, write catalog.md, stamp revision
 *   node factory/guides/tasks.js --list [<words>]                    tasks and subtasks of every catalog (ranked by words)
 *
 * Steps are 1-based recorded steps (as in a guide's source.json "steps"); evidence visits are step − 1.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const PATHS = require('../platform/paths.js'), T = require('../content/text.js'), REC = require('../capture/recording.js');
const LK = require('../evidence/lookup.js');
const PV = require('../content/privacy.js'), { SHAPES, PERSON_COL, UI_WORDS, personShaped, facts, isProduct, stepsOf, formsOf, uncovered, POOL } = PV;   // private-data detection (shared with Demos)

const sha = require('../platform/util.js').sha256;
const readJSON = require('../platform/util.js').loadJSON;
const rel = p => path.relative(PATHS.ROOT, p);
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

const { recDirOf, catDirOf, guideRecordings, loadCatalog } = require('../library/catalog.js');   // catalog reading (library layer)

const revisionOf = (cat, source_fingerprint) => sha(JSON.stringify({ recording: cat.recording, source_fingerprint, tasks: cat.tasks, subtasks: cat.subtasks || [], unassigned: cat.unassigned || [] })).slice(0, 12);

// ---- evidence (the extractor's own fingerprint check decides whether anything is re-rendered) ----
function ensureEvidence(id) {
  const rec = recDirOf(id), EV = path.join(catDirOf(id), 'evidence');
  if (!fs.existsSync(PATHS.internal(rec, 'flow.json'))) throw new Error('no guide recording ' + id + ' (' + (guideRecordings().join(', ') || 'none') + ')');
  fs.mkdirSync(EV, { recursive: true });
  const seed = PATHS.internal(rec, 'guide-analysis');   // an earlier extraction of the same recording is only a cache
  if (!fs.existsSync(path.join(EV, 'evidence.json'))) for (const f of ['evidence.json', 'evidence.md']) if (fs.existsSync(path.join(seed, f))) fs.copyFileSync(path.join(seed, f), path.join(EV, f));
  try { execFileSync(process.execPath, [path.join(__dirname, '..', 'evidence', 'extract.js'), '--input', rec, '--output', EV, '--blind'], { stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { throw new Error('evidence extraction failed: ' + ((e.stderr || e.stdout || e.message) + '').trim()); }
  return readJSON(path.join(EV, 'evidence.json'));
}

// ---- private data: the recording's own map, applied to everything printed ----
const mapFile = id => path.join(catDirOf(id), 'private-map.json');
function privacy(id) {
  const f = mapFile(id), map = fs.existsSync(f) ? readJSON(f) : null;
  const ents = map ? (map.entities || []) : [];
  const clean = s => s == null ? s : T.personalizeText(String(s), { entities: ents }).replace(EMAIL, '[email]');
  const names = ents.map(e => e.from).filter(s => s && s.length > 2);
  const leaks = text => names.filter(n => new RegExp('(?<![\\p{L}\\p{N}_])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_])', 'iu').test(text)).concat(text.match(EMAIL) || []);
  return { map, ents, keep: (map && map.keep) || [], clean, leaks, exists: !!map };
}

// ---- per-step signals (generic) ----
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const famOf = p => p.replace(UUID, ':id').replace(/\/[0-9a-f]{16,}(?=\/|$)/gi, '/:id').replace(/\/new-[a-z0-9]+/gi, '/new-*');
const objOf = p => { const m = p.match(/^(.*?(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\/[0-9a-f]{16,}))(\/.*)?$/i); return m ? { obj: m[1], view: (m[2] || '/').replace(/^\//, '') } : null; };
const words = s => String(s || '').split(/\s+/).filter(Boolean);

function analyze(ev, pv) {
  const N = ev.recorded_sequence.length, scr = k => ev.screens.find(s => s.node_key === ev.recorded_sequence[k].node_key);
  const steps = [];
  for (let k = 0; k < N; k++) {
    const s = scr(k), t = ev.transitions[k], rc = t && t.candidates.find(c => c.evidence.includes('recorded-anchor'));
    // persistent-text keys: the last three words of long header/navigation labels, each with the rest of its label (a breadcrumb is a location, not a state)
    const marks = new Map(), labels = new Set();
    for (const i of s.items) if (/^(header|nav)$/.test(i.region || '') && /^(heading|link|text)$/.test(i.kind)) {
      const w = words(i.label).map(z => z.toLowerCase()); labels.add(w.join(' '));
      if (w.length >= 4 && w.length <= 12) { const key = w.slice(-3).join(' '); marks.set(key, [...(marks.get(key) || []), w.slice(0, -3).join(' ')]); }
    }
    steps.push({ step: k + 1, name: s.name || '', url: s.url_path, fam: famOf(s.url_path), o: objOf(s.url_path), dialog: s.dialog || null, crumb: (s.breadcrumb || []).slice(-1)[0] || '', target: rc ? rc.label : '', marks, labels, tags: [] });
  }
  // start screen: the first screen's URL, revisited after something else
  for (const x of steps) { const p = steps[x.step - 2]; if (x.step === 1) x.tags.push('start'); else if (x.url === steps[0].url && p.url !== x.url) x.tags.push('start (return)'); }
  for (const x of steps) { const p = steps[x.step - 2]; if (!p) continue;
    if (x.fam !== p.fam) x.tags.push('url ' + p.fam + ' → ' + x.fam);
    if (x.o && p.o && x.o.obj === p.o.obj && x.o.view !== p.o.view) x.tags.push('tab ' + p.o.view + ' → ' + x.o.view);
    if (x.dialog !== p.dialog) { if (x.dialog) x.tags.push('dialog opens: ' + x.dialog); if (p.dialog) x.tags.push('dialog closes: ' + p.dialog); } }
  // dialog runs (subtask candidates; the step before the run holds the click that opens it)
  const dialogs = []; let d = null;
  for (const x of steps) { if (x.dialog && (!d || d.title !== x.dialog)) { if (d) dialogs.push(d); d = { title: x.dialog, from: x.step, to: x.step }; } else if (x.dialog && d) d.to = x.step; else if (!x.dialog && d) { dialogs.push(d); d = null; } }
  if (d) dialogs.push(d);
  // persistent markers: text on ≥3 consecutive steps that is not on most of the recording, then disappears
  const all = new Set(steps.flatMap(x => [...x.marks.keys()])), markers = [];
  for (const key of all) {
    const on = steps.map(x => x.marks.has(key)); let k = 0;
    // page chrome hidden by every dialog (a header title under a modal) is not a progress state: it comes back each time a dialog closes
    if (on.filter((v, i) => v && i > 0 && !on[i - 1] && steps[i - 1].dialog && !steps[i].dialog).length >= 2) continue;
    while (k < N) { if (!on[k]) { k++; continue; } let j = k; while (j + 1 < N && on[j + 1]) j++;
      // a progress state is text that an element gains and loses: the rest of its label shows on its own where the text is
      // absent (the name of an opened object or a list counter is content, not a state)
      const rest = new Set(); for (let i = k; i <= j; i++) for (const r of steps[i].marks.get(key)) if (r) rest.add(r);
      const state = steps.some((x, i) => !on[i] && [...rest].some(r => x.labels.has(r)));
      if (state && j - k + 1 >= 3 && on.filter(Boolean).length <= N * 0.6) markers.push({ text: key, from: k + 1, to: j + 1, gone: j + 2 <= N ? j + 2 : null });
      k = j + 1; }
  }
  markers.sort((a, b) => a.from - b.from);
  for (const m of markers) { steps[m.from - 1].tags.push('marker appears: "…' + m.text + '"'); if (m.gone) steps[m.gone - 1].tags.push('marker gone: "…' + m.text + '"'); }
  // candidate segments: split where the recording returns to its start screen
  const cuts = steps.filter(x => x.tags.includes('start (return)')).map(x => x.step), segs = [];
  let from = 1; for (const c of [...cuts, N + 1]) { if (c > from) segs.push([from, c - 1]); from = c; }
  return { N, steps, dialogs, markers, segments: segs };
}

// post-map check: raw mapped values still visible after the map is applied, e-mail addresses, and product labels that the map treats as people
function audit(ev, P, F = facts(ev)) {
  const leaks = [], mails = [], native = [];
  ev.screens.forEach((s, si) => {
    const strs = [...s.items.map(i => ['items', i.label, i.region + '/' + i.kind + ' #' + i.id]), ...(s.breadcrumb || []).map(z => ['breadcrumb', z, 'breadcrumb']), ['name', s.name, 'screen name'], ['dialog', s.dialog, 'dialog title']];
    for (const [, v, ctx] of strs) { if (!v) continue; const c = P.clean(String(v)), t = String(v);
      if ((String(v).match(EMAIL) || []).length) mails.push({ si, ctx });
      if (P.leaks(c).length || P.ents.some(e => e.match === 'exact' && e.from && c.trim().toLowerCase() === e.from.toLowerCase())) leaks.push({ si, ctx }); void t; }
  });
  for (const e of P.ents) if (e.from && !F.person.has(e.from) && isProduct(e.from, F, true) && !(SHAPES.find(z => z[0] === 'initials')[1].test(e.from))) native.push(e);
  return { leaks, mails, native };
}
// the tenant and captured page URLs of a recording (factory/capture/recording.js); the tenant is only compared, never printed or stored
const captureUrls = id => REC.captureUrls(recDirOf(id)), tenantOf = id => REC.tenantOf(recDirOf(id));
// the other guide recordings of the same DECLARED organization scope (content/identity.js; organizations.json). A shared
// application host is no evidence of one organization: without a declaration no recording shares replacements; skipped = how many were left out
function sameOrganization(id) {
  const ID = require('../content/identity.js'), all = guideRecordings().filter(r => r !== id), scope = ID.scopeOf(id);
  const same = scope ? ID.sameScope(id).filter(r => all.includes(r)) : [];
  return { same, skipped: all.length - same.length, known: !!scope };
}
// product hints for the catalog author: deterministic, no tenant host
function productHints(id, ev, P, F) {
  const cnt = (arr) => { const m = new Map(); for (const x of arr) if (x) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  const caps = captureUrls(id), N = ev.screens.length, q = z => '"' + P.clean(z) + '"';
  const titleSegs = new Set(caps.flatMap(c => c.title.split(/\s+[|–—-]\s+/).map(z => z.trim())));   // a header button counts when its label is also a page-title segment
  const hdr = new Map(); for (const sc of ev.screens) for (const l of new Set(sc.items.filter(i => i.region === 'header' && /^(heading|button|link)$/.test(i.kind) && (i.kind === 'heading' || titleSegs.has(i.label.trim())) && (i.label || '').trim() && words(i.label).length <= 6 && !(i.rect && i.rect.x >= ((sc.viewport && sc.viewport.width) || 1440) * 0.6 && personShaped(i.label.trim()))).map(i => i.label.trim()))) hdr.set(l, (hdr.get(l) || 0) + 1);
  const heads = [...hdr].filter(([l, c]) => c >= N * 0.5 && !F.person.has(l) && !UI_WORDS.test(l) && /^\p{Lu}/u.test(l) && words(l).length >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const titles = caps.map(c => c.title.split(/\s+[|–—-]\s+/).map(z => z.trim()).filter(Boolean)), first = cnt(titles.map(t => t[0])).slice(0, 3), last = cnt(titles.map(t => t.length > 1 ? t[t.length - 1] : '')).filter(([, c]) => c >= 2).slice(0, 3);
  const segs = cnt(caps.map(c => c.u.pathname.split('/').filter(Boolean)[0])).slice(0, 6);
  const own = new Set(require('../library/products.js').services(id)), known = PATHS.conceptProducts().filter(p => own.has(p));   // this recording's services only
  return { header: heads.map(([l, c]) => q(l) + ' (' + c + ' screens)'), first: first.map(([l, c]) => q(l) + ' (' + c + ')'), last: last.map(([l, c]) => q(l) + ' (' + c + ')'), paths: segs.map(([l, c]) => '/' + l + ' (' + c + ')'), hosts: new Set(caps.map(c => c.u.host)).size, known };
}
function fixMap(id, found, P) {
  const used = new Set(P.ents.map(e => e.to)), ents = [...P.ents];
  const pick = () => { const p = POOL.find(z => !z.some(v => used.has(v))) || ['Person ' + (used.size + 1), 'user' + (used.size + 1), 'U' + (used.size + 1)]; p.forEach(v => used.add(v)); return p; };
  // A person already replaced in another guide recording of the same DECLARED organization keeps that replacement: one person, one placeholder.
  // Another or undeclared organization never shares replacements (the same string can be another person there), even on a shared host.
  const tn = sameOrganization(id); if (tn.skipped) console.log('Note: ' + tn.skipped + ' other guide recording(s) not reused (' + (tn.known ? 'another organization scope' : 'no organization scope declared for this recording: factory.js recording organization') + ').');
  const other = new Map(); for (const r of tn.same) { const f = mapFile(r); if (fs.existsSync(f)) for (const e of (readJSON(f).entities || [])) if (!other.has(e.from)) other.set(e.from, e.to); }
  const add = (f, to, match) => { const t = other.get(f.label) || to; used.add(t); ents.push({ from: f.label, to: t, match }); };
  const left = new Set(found);
  // one person appears as full name, user name (initial + surname) and initials: they get one replacement set
  for (const n of found.filter(f => f.shape === 'person name')) {
    const parts = n.label.toLowerCase().replace(/[^\p{L} ]/gu, '').split(' ').filter(Boolean), set = pick();
    const user = found.find(f => f.shape === 'user name' && left.has(f) && parts.length > 1 && f.label.toLowerCase().replace(/[^\p{L}]/gu, '') === parts[0][0] + parts[parts.length - 1].replace(/[^\p{L}]/gu, ''));
    const init = found.find(f => f.shape === 'initials' && left.has(f) && f.label === parts.map(z => z[0]).join('').toUpperCase().slice(0, 2));
    add(n, set[0], 'words'); left.delete(n);
    if (user) { add(user, set[1], 'words'); left.delete(user); }
    if (init) { add(init, set[2], 'exact'); left.delete(init); }
  }
  for (const f of left) { const set = pick(); add(f, f.shape === 'initials' ? set[2] : f.shape === 'user name' ? set[1] : set[0], f.shape === 'initials' ? 'exact' : 'words'); }
  fs.mkdirSync(catDirOf(id), { recursive: true });
  fs.writeFileSync(mapFile(id), JSON.stringify({ ...(P.map || {}), entities: ents }, null, 2) + '\n');
  return ents.length - P.ents.length;
}


// ---- printing (always through the private map) ----
const q = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const flowSteps = id => (readJSON(PATHS.internal(recDirOf(id), 'flow.json')).steps || []);
function outline(id, ev, P, A) {
  const H = productHints(id, ev, P, facts(ev));
  const L = ['# Task outline: ' + id + ' (' + A.N + ' recorded steps; private data replaced by catalog/private-map.json)', '',
    'Steps are 1-based recorded steps. "target" is the control the recording clicked on that screen. Read `--steps a-b` only where a boundary, action or completion state is uncertain.', '',
    '| step | screen · dialog | URL family | breadcrumb | target | signals |', '|---|---|---|---|---|---|'];
  for (const x of A.steps) L.push('| ' + x.step + ' | ' + q(P.clean(x.name), 26) + (x.dialog ? ' · ' + P.clean(x.dialog) : '') + ' | ' + x.fam + ' | ' + q(P.clean(x.crumb), 24) + ' | ' + q(P.clean(x.target), 28) + ' | ' + P.clean(x.tags.join('; ')) + ' |');
  L.push('', '## Signals', '');
  L.push('- Returns to the start screen: ' + (A.steps.filter(x => x.tags.includes('start (return)')).map(x => x.step).join(', ') || 'none'));
  L.push('- Dialog runs (subtask candidates; the step before a run holds the click that opens it): ' + (A.dialogs.map(d => '"' + P.clean(d.title) + '" ' + d.from + '–' + d.to).join(', ') || 'none'));
  L.push('- URL family changes: ' + (A.steps.filter(x => x.tags.some(t => t.startsWith('url '))).map(x => x.step + ' (' + x.tags.find(t => t.startsWith('url ')).slice(4) + ')').join('; ') || 'none'));
  L.push('- Tab changes on one object (review candidates): ' + (A.steps.filter(x => x.tags.some(t => t.startsWith('tab '))).map(x => x.step + ' (' + x.tags.find(t => t.startsWith('tab ')).slice(4) + ')').join('; ') || 'none'));
  L.push('- Persistent markers: ' + (A.markers.map(m => '"…' + P.clean(m.text) + '" steps ' + m.from + '–' + m.to + (m.gone ? ', gone at ' + m.gone : '')).join('; ') || 'none'));
  const marked = flowSteps(id).map((s, k) => (s.marks || []).length ? '- step ' + (k + 1) + ': ' + s.marks.map(m => LK.markText(m, P.clean)).join('; ') : '').filter(Boolean);
  if (marked.length) L.push('', '## What the recording\'s author marked (TASKS-24)', '', ...marked);
  L.push('', '## Candidate segments (split only at returns to the start screen; a segment may hold several tasks)', '', ...A.segments.map(s => '- steps ' + s[0] + '–' + s[1]));
  L.push('', '## Product hints (set the product from these; ask the user only when they are ambiguous)', '',
    '- Header product labels (service switcher / app title, on most screens): ' + (H.header.join(', ') || 'none'),
    '- Page-title first segment: ' + (H.first.join(', ') || 'none') + '; repeated last segment: ' + (H.last.join(', ') || 'none'),
    '- URL path segments (product areas of the captured pages; ' + H.hosts + ' host(s), tenant host not shown): ' + (H.paths.join(', ') || 'none'),
    '- Product concepts already retained (references/knowledge/<product>/): ' + (H.known.join(', ') || 'none'),
    '- ' + require('../platform/knowledge.js').scope(recDirOf(id), require('../library/products.js').of(recDirOf(id))));
  return L.join('\n');
}
function detail(ev, P, A, a, b) {
  const L = ['# Evidence detail: steps ' + a + '–' + b + ' (private data replaced)', ''];
  for (let n = a; n <= b; n++) {
    const x = A.steps[n - 1], s = ev.screens.find(z => z.node_key === ev.recorded_sequence[n - 1].node_key), t = ev.transitions[n - 1];
    L.push('## Step ' + n + ' · ' + P.clean(x.name) + ' · ' + x.url.replace(UUID, ':id') + (x.dialog ? ' · dialog "' + P.clean(x.dialog) + '"' : '') + (x.crumb ? ' · breadcrumb ' + P.clean((s.breadcrumb || []).join(' / ')) : ''));
    if (x.tags.length) L.push('- Signals: ' + P.clean(x.tags.join('; ')));
    if (t) L.push('- Recorded interaction → next screen: ' + (t.candidates.filter(c => c.evidence.includes('recorded-anchor')).map(c => '#' + c.id + ' ' + c.kind + ' "' + P.clean(c.label) + '"').join(', ') || 'none recorded') + (t.same_url ? ' (same URL)' : ' (URL changes)'));
    const items = s.items.filter(i => i.label && /^(heading|text|value|button|input|tab|link|nav|select|checkbox)$/.test(i.kind) && /^(main|dialog|table|tabs)$/.test(i.region || '') && i.label.length <= 90);
    const seen = new Set(), keep = items.filter(i => { const k = i.kind + i.label; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40);
    L.push('- On screen: ' + keep.map(i => i.kind + ' "' + P.clean(i.label) + '"').join(' · '), '');
  }
  return L.join('\n');
}

// ---- validation of catalog.json ----
function validate(id, cat, ev, P, A) {
  const errs = [], E = m => errs.push(m), N = A.N;
  if (cat.schema_name !== 'task-catalog') E('schema_name must be "task-catalog"');
  if (cat.recording !== id) E('recording must be "' + id + '"');
  const tasks = cat.tasks || [], subs = cat.subtasks || [], ids = new Set();
  if (!tasks.length) E('no tasks');
  const inb = r => Array.isArray(r) && r.length === 2 && Number.isInteger(r[0]) && Number.isInteger(r[1]) && r[0] >= 1 && r[1] >= r[0] && r[1] <= N;
  let prev = null;
  for (const t of tasks) {
    const w = 'task ' + t.id;
    if (!t.id || ids.has(t.id)) E(w + ': id missing or duplicated'); ids.add(t.id);
    for (const f of ['title', 'goal']) if (!t[f] || !String(t[f]).trim()) E(w + ': ' + f + ' missing');
    if (!inb(t.steps)) { E(w + ': steps must be [from, to] within 1–' + N); continue; }
    if (prev && (t.steps[0] < prev.steps[0] || (t.steps[0] === prev.steps[0] && t.steps[1] < prev.steps[1]))) E(w + ': tasks must be ordered by steps (' + prev.id + ' comes first)');
    prev = t;
    const c = t.completion || {};
    if (c.step !== t.steps[1]) E(w + ': completion.step must be the last step of the task (' + t.steps[1] + ')');
    else {
      const x = A.steps[c.step - 1], s = ev.screens.find(z => z.node_key === ev.recorded_sequence[c.step - 1].node_key);
      const texts = [...s.items.map(i => P.clean(i.label || '')), ...(s.breadcrumb || []).map(P.clean), P.clean(s.name || '')].map(z => z.toLowerCase());
      if (!c.state || !String(c.state).trim()) E(w + ': completion.state missing');
      if (!Array.isArray(c.shows) || !c.shows.length) E(w + ': completion.shows needs at least one text visible on the completion screen');
      else for (const sh of c.shows) if (!texts.some(z => z.includes(String(sh).toLowerCase()))) E(w + ': the completion screen (step ' + c.step + ') does not show "' + sh + '"');
      // a marker that is part of the completion screen's breadcrumb is the opened object's location, not a progress state
      const crumb = (s.breadcrumb || []).map(z => String(z).toLowerCase());
      for (const m of A.markers) if (m.from > t.steps[0] && m.from < c.step && c.step <= m.to && !crumb.some(z => z.includes(String(m.text).toLowerCase()))) E(w + ': a progress marker that appeared during the task ("…' + m.text + '", steps ' + m.from + '–' + m.to + ') is still active on the completion screen (step ' + c.step + '): the task ends later, or the marker is not a progress state');
      void x;
    }
    for (const r of t.requires || []) if (!tasks.some(o => o.id === r)) E(w + ': requires unknown task ' + r);
    for (const o of t.overlaps || []) if (!tasks.some(z => z.id === o)) E(w + ': overlaps unknown task ' + o);
  }
  const covers = new Map();   // step → task ids
  for (const t of tasks) if (inb(t.steps)) for (let k = t.steps[0]; k <= t.steps[1]; k++) covers.set(k, [...(covers.get(k) || []), t.id]);
  const declared = (a, b) => { const A1 = tasks.find(z => z.id === a), B1 = tasks.find(z => z.id === b); return (A1 && (A1.overlaps || []).includes(b)) || (B1 && (B1.overlaps || []).includes(a)); };
  const bad = new Set();
  for (const [k, list] of covers) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (!declared(list[i], list[j])) bad.add(list[i] + '/' + list[j] + ' (step ' + k + ')');
  for (const b of bad) E('undeclared overlap ' + b + ': list it in the task\'s "overlaps"');
  const un = cat.unassigned || [];
  for (const u of un) { if (!inb(u.steps)) E('unassigned ' + JSON.stringify(u.steps) + ': not within 1–' + N); else if (!u.reason) E('unassigned ' + u.steps.join('–') + ': a reason is required'); }
  const gaps = []; for (let k = 1; k <= N; k++) if (!covers.has(k) && !un.some(u => inb(u.steps) && k >= u.steps[0] && k <= u.steps[1])) gaps.push(k);
  if (gaps.length) E('steps not in any task or "unassigned": ' + gaps.join(', '));
  const sid = new Set();
  for (const s of subs) {
    const w = 'subtask ' + s.id;
    if (!s.id || sid.has(s.id) || ids.has(s.id)) E(w + ': id missing or not unique'); sid.add(s.id);
    for (const f of ['title', 'goal']) if (!s[f] || !String(s[f]).trim()) E(w + ': ' + f + ' missing');
    if (!(s.occurrences || []).length) E(w + ': occurrences missing');
    for (const o of s.occurrences || []) { const t = tasks.find(z => z.id === o.task);
      if (!t) E(w + ': occurrence in unknown task ' + o.task); else if (!inb(o.steps)) E(w + ': occurrence steps ' + JSON.stringify(o.steps) + ' not within 1–' + N); else if (o.steps[0] < t.steps[0] || o.steps[1] > t.steps[1]) E(w + ': occurrence ' + o.steps.join('–') + ' lies outside its task ' + t.id + ' (' + t.steps.join('–') + ')'); }
  }
  const text = JSON.stringify({ ...cat, source_fingerprint: undefined, evidence_fingerprint: undefined });
  const leaks = P.leaks(text); if (leaks.length) E('private data in the catalog text: ' + [...new Set(leaks)].map(z => '"' + z[0] + '…"').join(', ') + ' (never name people or organizations)');
  return errs;
}
function writeMd(id, cat, flowTitle) {
  const L = ['# Task catalog: ' + id, '', 'Recording ' + id + (flowTitle ? ' ("' + flowTitle + '")' : '') + ' · ' + cat.tasks.length + ' tasks, ' + (cat.subtasks || []).length + ' shared subtasks · revision `' + cat.revision + '` · source `' + String(cat.source_fingerprint).slice(0, 12) + '`', '',
    'Discovery material only (never playable). Create a guide: `factory.js guide new <id> --task "<words>"`.', '', '## Tasks', '', '| id | task | steps | requires | completion state |', '|---|---|---|---|---|'];
  for (const t of cat.tasks) L.push('| ' + t.id + ' | ' + t.title + ' | ' + t.steps.join('–') + ' | ' + ((t.requires || []).join(', ') || '—') + ' | ' + t.completion.state + ' |');
  L.push('', ...cat.tasks.flatMap(t => ['### ' + t.id + ' · ' + t.title, '', t.goal, ...(t.prerequisites || []).length ? ['', 'Prerequisites: ' + t.prerequisites.join('; ')] : [], '']));
  if ((cat.subtasks || []).length) { L.push('## Shared subtasks', ''); for (const s of cat.subtasks) L.push('- **' + s.title + '** (`' + s.id + '`): ' + s.goal + ' Steps: ' + s.occurrences.map(o => o.task + ' ' + o.steps.join('–')).join('; ')); L.push(''); }
  if ((cat.unassigned || []).length) L.push('## Not part of a task', '', ...cat.unassigned.map(u => '- steps ' + u.steps.join('–') + ': ' + u.reason), '');
  fs.writeFileSync(path.join(catDirOf(id), 'catalog.md'), L.join('\n'));
}

// ---- selecting a task: ids or natural language, across every catalog ----
const STOP = new Set(['a', 'an', 'the', 'for', 'to', 'of', 'in', 'on', 'and', 'how', 'guide', 'guides', 'make', 'build', 'create', 'new', 'task', 'show', 'me', 'my', 'with', 'from', 'about', 'please', 'want', 'need', 'step', 'steps', 'interactive']);
const stem = w => w.toLowerCase().replace(/(ing|ed|es|s)$/, '');
const toks = s => (String(s).toLowerCase().match(/[a-z0-9]+/g) || []);
function entries(recId) {
  const out = [];
  for (const id of recId ? [recId] : guideRecordings()) { const c = loadCatalog(id); if (!c) continue;
    for (const t of c.catalog.tasks) out.push({ recording: id, kind: 'task', id: t.id, title: t.title, goal: t.goal, steps: t.steps, stale: c.stale, why: c.why, revision: c.catalog.revision, text: t.title + ' ' + t.goal });
    for (const s of c.catalog.subtasks || []) for (const [n, o] of s.occurrences.entries()) out.push({ recording: id, kind: 'subtask', id: s.id + (s.occurrences.length > 1 ? '@' + o.task + (s.occurrences.filter(z => z.task === o.task).length > 1 ? '#' + (n + 1) : '') : ''), title: s.title + ' (in ' + o.task + ')', goal: s.goal, steps: o.steps, stale: c.stale, why: c.why, revision: c.catalog.revision, text: s.title + ' ' + s.goal }); }
  return out;
}
function find(words, recId) {
  const all = entries(recId), w = String(words || '').trim();
  const exact = all.filter(e => e.id.toLowerCase() === w.toLowerCase());
  if (exact.length) return exact;
  const q = toks(w).filter(z => !STOP.has(z)).map(stem);
  if (!q.length) return all.map(e => ({ ...e, score: 0 }));
  return all.map(e => { const ts = new Set(toks(e.title + ' ' + e.goal).map(stem)), tt = new Set(toks(e.title).map(stem)); return { ...e, score: q.filter(z => ts.has(z)).length + q.filter(z => tt.has(z)).length * 0.5 }; })
    .filter(e => e.score >= q.length * 0.5).sort((a, b) => b.score - a.score);
}
const label = e => (e.kind === 'task' ? e.id + ' ' : '') + e.title + ' · ' + e.recording + ' steps ' + e.steps.join('–') + (e.stale ? ' · STALE' : '');

module.exports = { analyze, loadCatalog, catDirOf, guideRecordings, entries, find, label, revisionOf, uncovered, facts, fixMap, formsOf, tenantOf, sameOrganization, productHints, captureUrls };

// ---- CLI ----
if (require.main === module) (() => {
  const a = process.argv.slice(2), has = k => a.includes('--' + k), val = k => a.includes('--' + k) ? a[a.indexOf('--' + k) + 1] : null;
  const die = m => { console.error('ERROR: ' + m); process.exit(1); };
  try {
    if (has('list')) { const w = val('list') && !val('list').startsWith('--') ? val('list') : '', r = find(w, val('recording'));
      if (!entries(val('recording')).length) die('no task catalog yet: factory.js guide discover <recording> (guide recordings: ' + (guideRecordings().join(', ') || 'none') + ')');
      console.log(r.length ? r.map(label).map(s => '- ' + s).join('\n') : 'No task matches "' + w + '". All: ' + entries(val('recording')).map(label).join(' | ')); return; }
    const id = val('recording') || die('usage: tasks.js --recording <id> [--steps a-b | --private-check [--fix] | --apply]   |   --list [<words>]');
    const M = require('../platform/metrics.js');
    const ev = M.time('evidence check', () => ensureEvidence(id));
    let P = privacy(id); const A = M.time('signals', () => analyze(ev, P));
    if (has('private-check')) {
      if (!P.exists && !has('fix')) die('no catalog/private-map.json yet: run with --private-check --fix (or copy a map of this recording)');
      const F = facts(ev), classify = () => M.time('privacy classify', () => PV.classify(ev, P, F));   // one evidence pass for the facts, reused
      let C = classify();
      const save = map => { P.map = map; fs.mkdirSync(catDirOf(id), { recursive: true }); fs.writeFileSync(mapFile(id), JSON.stringify(map, null, 2) + '\n'); };
      if (has('fix')) {   // the recorder's own environment (login e-mail, organization, internal hostnames), then the people in operational places
        const prev = PATHS.internal(recDirOf(id), 'previews'), fresh = !P.exists;
        const env = !fs.existsSync(prev) ? [] : M.time('recorder detect', () => PV.detect(ev, fs.readdirSync(prev).filter(z => z.endsWith('.html')).map(z => path.join(prev, z)), { known: P.ents, keep: P.keep, hosts: captureUrls(id).map(c => c.u.host) }))
          .filter(e => !P.ents.some(x => x.from === e.from) && !C.found.some(x => x.label === e.from));
        if (env.length) { P.ents.push(...env); save({ ...(P.map || {}), entities: P.ents }); console.log('Added automatically: ' + env.map(e => e.kind + ' → "' + e.to + '"').join(', ')); }
        // a new map gets its privacy level (a map written before L-192 keeps its behaviour until the user sets one)
        if (fresh) { const pr = PV.initialPrivacy(id, P.ents, PV.exposure(ev, P, F)); save({ ...(P.map || {}), entities: P.ents, privacy: pr }); console.log('Privacy level: ' + pr.level + ' (' + pr.why + ')'); }
        if (env.length || fresh) { P = privacy(id); C = classify(); }
        if (C.found.length) { console.log('Added ' + fixMap(id, C.found, P) + ' map entries with synthetic replacements (people in operational places): ' + rel(mapFile(id))); P = privacy(id); C = classify(); }
      }
      const level = PV.levelOf(P.map), ex = PV.exposure(ev, P, F), escalate = ex.n >= PV.EXPOSURE_MIN && level && level !== 'extended' && P.map.privacy.source !== 'user';
      if (escalate && has('fix')) { save({ ...P.map, privacy: { ...P.map.privacy, level: 'extended', source: 'exposure', why: ex.n + ' addresses at the recorder\'s own domain outside operational places', at: new Date().toISOString().slice(0, 10) } }); P = privacy(id); C = classify();
        if (C.found.length) { fixMap(id, C.found, P); P = privacy(id); C = classify(); } }
      const au = M.time('privacy audit', () => audit(ev, P, F)), where = l => [...new Set(l.map(x => 'step ' + stepsOf(ev, x.si).slice(0, 4).join('/') + ' ' + x.ctx))].slice(0, 6).join('; ');
      const lv = PV.levelOf(P.map), mask = x => x.form + ', ' + x.label.length + ' chars, starting "' + x.label[0] + '…"' + (x.header ? ', column "' + P.clean(x.header) + '"' : '') + ' (' + P.clean(x.why) + (x.steps.length ? '; steps ' + x.steps.slice(0, 6).join(',') : '') + ')';
      console.log('Private-data check: ' + C.found.length + ' person value(s) in operational places not covered; ' + C.conflicts.length + ' keep-list conflict(s); ' + au.leaks.length + ' mapped value(s) still visible after the map; ' + au.mails.length + ' e-mail address(es) in the evidence text (masked as [email] in everything printed); ' + au.native.length + ' product label(s) mapped as people; map ' + P.ents.length + ' entries' + (P.keep.length ? ', ' + P.keep.length + ' keep entr' + (P.keep.length === 1 ? 'y' : 'ies') : '') + '.');
      console.log('- Privacy level: ' + (lv ? lv + ' (' + (P.map.privacy.source || 'set') + ')' : 'none: a map written before L-192 (behaves as before; factory.js recording privacy ' + id + ' <level> sets one)') + ' · business e-mail addresses: ' + (lv === 'trusted' ? 'kept' : lv ? 'replaced by synthetic ones of the same pattern' : 'as before') + (ex.domains && lv ? ' · the recorder\'s e-mail domain(s): ' + ex.domains + ', always replaced' : ''));
      if (ex.n >= PV.EXPOSURE_MIN && PV.levelOf(P.map) !== 'extended') console.log('- Possible real people: ' + ex.n + ' address(es) at the recorder\'s own domain outside operational places. ' + (P.map && P.map.privacy && P.map.privacy.source === 'user' ? 'Kept at the level the user set.' : 'Run --fix (extended protection), or ask the user once and record the answer: factory.js recording privacy ' + id + ' trusted|extended --statement "<their words>"'));
      { const mine = new Map(P.ents.map(e => [e.from, e.to])), diff = new Set();
        for (const r of sameOrganization(id).same) { const f = mapFile(r); if (fs.existsSync(f)) for (const e of (readJSON(f).entities || [])) if (mine.has(e.from) && mine.get(e.from) !== e.to) diff.add(mine.get(e.from) + ' (here) vs ' + e.to + ' (' + r + ')'); }
        if (diff.size) console.log('- The same recorded value has another replacement in another recording (one person, one placeholder): ' + [...diff].join('; ')); }
      if (C.found.length) console.log('- Not covered (--fix maps them): ' + C.found.slice(0, 12).map(mask).join('; '));
      if (C.conflicts.length) console.log('- Keep-list conflicts (remove the keep item, or the map entry): ' + C.conflicts.slice(0, 12).map(mask).join('; '));
      if (au.leaks.length) console.log('- Mapped value still visible after the map (counts, locations only): ' + au.leaks.length + ' at ' + where(au.leaks));
      if (au.native.length) console.log('- Product label(s) mapped as people (--fix never adds these; remove the map entries by hand): ' + au.native.map(e => e.from.length + ' chars, starts "' + e.from[0] + '…"').join('; '));
      if (C.unmatched) console.log('- Keep text(s) that match no text on the screens (exact text; a typo protects nothing): ' + C.unmatched);
      if (C.found.length || C.conflicts.length || au.leaks.length || au.native.length || (ex.n >= PV.EXPOSURE_MIN && PV.levelOf(P.map) && PV.levelOf(P.map) !== 'extended' && P.map.privacy.source !== 'user')) process.exitCode = 1;
      else console.log('Private data: the recorder and the people in operational places are covered; no leak, no product label mapped as a person.');
      return; }
    if (!P.exists) die('no catalog/private-map.json: nothing is printed until recorded people and organizations are covered. Run: --private-check --fix (or copy a map of this recording into ' + rel(catDirOf(id)) + ')');
    const un = M.time('privacy gate', () => uncovered(ev, P));
    if (un.length) die(un.length + ' private value(s) not covered or in conflict with the keep list: run --private-check (--fix maps the people in operational places) first (steps ' + [...new Set(un.flatMap(x => x.steps))].join(', ') + ')');
    if (has('apply')) {
      const f = path.join(catDirOf(id), 'catalog.json'); if (!fs.existsSync(f)) die('write ' + rel(f) + ' first (factory/standards/guides/TASKS.md)');
      const cat = readJSON(f), errs = validate(id, cat, ev, P, A);
      if (errs.length) die('catalog.json:\n- ' + errs.join('\n- '));
      const flow = readJSON(PATHS.internal(recDirOf(id), 'flow.json'));
      cat.source_fingerprint = flow.source_fingerprint; cat.evidence_fingerprint = ev.evidence_fingerprint; cat.revision = revisionOf(cat, flow.source_fingerprint);
      fs.writeFileSync(f, JSON.stringify(cat, null, 2) + '\n'); writeMd(id, cat, flow.title);
      console.log('Catalog valid: ' + cat.tasks.length + ' tasks, ' + (cat.subtasks || []).length + ' shared subtasks, ' + (cat.unassigned || []).length + ' unassigned range(s) · revision ' + cat.revision + ' · ' + rel(path.join(catDirOf(id), 'catalog.md')));
      return; }
    if (val('steps')) { const m = String(val('steps')).match(/^(\d+)(?:-(\d+))?$/); if (!m) die('--steps a-b'); const s1 = +m[1], s2 = +(m[2] || m[1]); if (s1 < 1 || s2 < s1 || s2 > A.N) die('steps outside 1–' + A.N); console.log(detail(ev, P, A, s1, s2)); return; }
    console.log(M.time('outline', () => outline(id, ev, P, A)));
  } catch (e) { die(e.message); }
})();
