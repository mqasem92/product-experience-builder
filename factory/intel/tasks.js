#!/usr/bin/env node
'use strict';
/**
 * INFA Demo Factory — Task discovery and catalog (G3, deterministic part; the AI part is factory/intel/TASKS.md)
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
 *   node factory/intel/tasks.js --recording <id>                    outline, signals, candidate segments
 *   node factory/intel/tasks.js --recording <id> --steps 8-11       detail of those recorded steps only
 *   node factory/intel/tasks.js --recording <id> --private-check [--fix]   private-data check of every screen (people, user names, initials, e-mail, leaks, product labels)
 *   node factory/intel/tasks.js --recording <id> --apply            validate catalog.json, write catalog.md, stamp revision
 *   node factory/intel/tasks.js --list [<words>]                    tasks and subtasks of every catalog (ranked by words)
 *
 * Steps are 1-based recorded steps (as in a guide's source.json "steps"); evidence visits are step − 1.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const PATHS = require('../paths.js'), T = require('../customer/text.js');

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const readJSON = (f, what) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('cannot read ' + (what || path.relative(PATHS.ROOT, f)) + ': ' + e.message); } };
const rel = p => path.relative(PATHS.ROOT, p);
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

const recDirOf = id => PATHS.recordings('guides', id);
const catDirOf = id => path.join(recDirOf(id), '_internal', 'catalog');
const guideRecordings = () => fs.existsSync(PATHS.recordings('guides')) ? fs.readdirSync(PATHS.recordings('guides')).filter(d => fs.existsSync(path.join(PATHS.recordings('guides', d), '_internal', 'flow.json'))) : [];

// ---- catalog state: fresh unless the recording changed after it was made ----
function loadCatalog(id) {
  const f = path.join(catDirOf(id), 'catalog.json');
  if (!fs.existsSync(f)) return null;
  const catalog = readJSON(f), flow = readJSON(path.join(recDirOf(id), '_internal', 'flow.json'));
  const stale = !!catalog.source_fingerprint && catalog.source_fingerprint !== flow.source_fingerprint;
  return { id, catalog, stale, why: stale ? 'the recording changed (' + String(flow.source_fingerprint).slice(0, 8) + ' ≠ ' + String(catalog.source_fingerprint).slice(0, 8) + '); run: factory.js guide discover ' + id : '' };
}
const revisionOf = (cat, source_fingerprint) => sha(JSON.stringify({ recording: cat.recording, source_fingerprint, tasks: cat.tasks, subtasks: cat.subtasks || [], unassigned: cat.unassigned || [] })).slice(0, 12);

// ---- evidence (the extractor's own fingerprint check decides whether anything is re-rendered) ----
function ensureEvidence(id) {
  const rec = recDirOf(id), EV = path.join(catDirOf(id), 'evidence');
  if (!fs.existsSync(path.join(rec, '_internal', 'flow.json'))) throw new Error('no guide recording ' + id + ' (' + (guideRecordings().join(', ') || 'none') + ')');
  fs.mkdirSync(EV, { recursive: true });
  const seed = path.join(rec, '_internal', 'guide-analysis');   // an earlier extraction of the same recording is only a cache
  if (!fs.existsSync(path.join(EV, 'evidence.json'))) for (const f of ['evidence.json', 'evidence.md']) if (fs.existsSync(path.join(seed, f))) fs.copyFileSync(path.join(seed, f), path.join(EV, f));
  try { execFileSync(process.execPath, [path.join(__dirname, 'extract.js'), '--input', rec, '--output', EV, '--blind'], { stdio: ['ignore', 'pipe', 'pipe'] }); }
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
  return { map, ents, clean, leaks, exists: !!map };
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
    const marks = new Set();   // persistent-text keys: the last three words of long header/navigation labels (a breadcrumb is a location, not a state)
    for (const i of s.items) if (/^(header|nav)$/.test(i.region || '') && /^(heading|link|text)$/.test(i.kind) && words(i.label).length >= 4 && words(i.label).length <= 12) marks.add(words(i.label).slice(-3).join(' ').toLowerCase());
    steps.push({ step: k + 1, name: s.name || '', url: s.url_path, fam: famOf(s.url_path), o: objOf(s.url_path), dialog: s.dialog || null, crumb: (s.breadcrumb || []).slice(-1)[0] || '', target: rc ? rc.label : '', marks, tags: [] });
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
  const all = new Set(steps.flatMap(x => [...x.marks])), markers = [];
  for (const key of all) {
    const on = steps.map(x => x.marks.has(key)); let k = 0;
    // page chrome hidden by every dialog (a header title under a modal) is not a progress state: it comes back each time a dialog closes
    if (on.filter((v, i) => v && i > 0 && !on[i - 1] && steps[i - 1].dialog && !steps[i].dialog).length >= 2) continue;
    while (k < N) { if (!on[k]) { k++; continue; } let j = k; while (j + 1 < N && on[j + 1]) j++;
      if (j - k + 1 >= 3 && on.filter(Boolean).length <= N * 0.6) markers.push({ text: key, from: k + 1, to: j + 1, gone: j + 2 <= N ? j + 2 : null });
      k = j + 1; }
  }
  markers.sort((a, b) => a.from - b.from);
  for (const m of markers) { steps[m.from - 1].tags.push('marker appears: "…' + m.text + '"'); if (m.gone) steps[m.gone - 1].tags.push('marker gone: "…' + m.text + '"'); }
  // candidate segments: split where the recording returns to its start screen
  const cuts = steps.filter(x => x.tags.includes('start (return)')).map(x => x.step), segs = [];
  let from = 1; for (const c of [...cuts, N + 1]) { if (c > from) segs.push([from, c - 1]); from = c; }
  return { N, steps, dialogs, markers, segments: segs };
}

// ---- private-data coverage: person-like values in person contexts that the map doesn't replace ----
// Contexts (deterministic): table cells under a person column (user name, e-mail, owner, steward, created/modified by …),
// the header user menu, the cells of a picker table, and avatar initials of a known person.
// Product labels are protected and can never be mapped as people (see isProduct).
const SHAPES = [['user name', /^[a-z][a-z0-9._-]{4,}$/], ['initials', /^[A-Z]{2}$/], ['person name', /^\p{Lu}[\p{L}'’-]+( \p{Lu}[\p{L}.'’-]*)+$/u]];
const PERSON_COL = /^(user ?names?|e-?mails?( address)?|full names?|first names?|last names?|(created|modified|updated|last modified|last updated|approved|requested|reviewed|assigned)( by| to)?|owned by|managed by|owners?|stewards?|stakeholders?|contacts?|authors?|approvers?|reviewers?|requesters?|members?|users?|assignees?)$|\b(owner|steward)s?$/i;
const UI_WORDS = /^(log ?(out|in)|sign ?(in|out|up)|settings?|help|profile|my profile|preferences|account|my account|about|support|feedback|notifications?|home|search|cancel|save|close|ok|apply|next|back|done|submit|delete|edit|create|new|add|remove|export|import|upload|download|refresh|filter|sort|view|open|select|reset|clear|yes|no|more|menu|admin|administrator|documentation|release notes|switch .*|user menu)$/i;
const ctl = i => /^(button|tab|link|nav|heading)$/.test(i.kind);
// a value outside a table sits in a person area when the nearest label above it (same column) or to its left (same row) is a person label
// (stakeholder, owner, steward, assignee, created by …). A sibling in a list (same kind and left edge: menu options) is no label.
function inPersonArea(s, i) {
  if (!i.rect || /^(table|header)$/.test(i.region || '')) return false;
  const r = i.rect, lab = z => (z.label || '').trim();
  const above = s.items.filter(z => z !== i && z.rect && z.region === i.region && /^(heading|text|element)$/.test(z.kind) && !(z.kind === i.kind && z.rect.x === r.x) && lab(z) && lab(z).length <= 40 && z.rect.y + z.rect.h <= r.y + 2 && r.y - (z.rect.y + z.rect.h) <= 40 && z.rect.x - 5 <= r.x && z.rect.x + z.rect.w + 5 >= r.x)
    .sort((a, b) => b.rect.y - a.rect.y);
  if (above.length && PERSON_COL.test(lab(above[0]))) return true;   // the label directly above (a nearer non-label item means the value belongs to something else)
  return s.items.some(z => z !== i && z.rect && z.region === i.region && /^(heading|text|element)$/.test(z.kind) && PERSON_COL.test(lab(z)) && Math.abs(z.rect.y - r.y) < 12 && z.rect.x + z.rect.w <= r.x + 5 && r.x - (z.rect.x + z.rect.w) < 120);
}
const personShaped = l => !UI_WORDS.test(l) && !PERSON_COL.test(l) && SHAPES.some(([n, re]) => n !== 'initials' && re.test(l));
// facts about the recording: labels that are product chrome, and labels seen in a person context
function facts(ev) {
  const prod = new Set(), chrome = new Set(), ctrlScreens = new Map(), person = new Map(), area = new Map();   // person: label → [{screen, item}]
  ev.screens.forEach((s, si) => {
    const W = (s.viewport && s.viewport.width) || 1440, heads = s.items.filter(i => i.region === 'table' && i.kind === 'button' && i.rect && PERSON_COL.test((i.label || '').trim()));
    const mark = (i, why) => { const l = (i.label || '').trim(); if (!l) return; if (!person.has(l)) person.set(l, []); person.get(l).push({ si, id: i.id, ctx: why }); };
    for (const i of s.items) { const l = (i.label || '').trim(); if (!l) continue;
      if ((i.kind === 'button' && i.region === 'table') || /^(breadcrumb|header)$/.test(i.region || '')) chrome.add(l);   // column headers, breadcrumb and header labels (a person in the header user menu is a person context)
      if (i.kind === 'tab' || i.kind === 'heading' || i.region === 'breadcrumb' || (i.region === 'table' && i.kind === 'button' && i.rect && /^(name|asset name|description|type|status|date|created|modified|updated|actions?)$/i.test(l))) prod.add(l);
      if (/^(button|tab|link|nav)$/.test(i.kind) && i.region !== 'header') { if (!ctrlScreens.has(l)) ctrlScreens.set(l, new Set()); ctrlScreens.get(l).add(si); }
      if (i.region === 'table' && /^(text|button|value|link)$/.test(i.kind) && i.rect) { const cx = i.rect.x + i.rect.w / 2; if (heads.some(h => cx >= h.rect.x - 40 && cx <= h.rect.x + h.rect.w + 40 && i.rect.y >= h.rect.y + h.rect.h)) mark(i, 'person column'); }
      if (/^(text|button|link)$/.test(i.kind) && l.length <= 60 && personShaped(l) && inPersonArea(s, i)) { const k = si + '#' + i.id; area.set(k, true); }
      if (i.region === 'header' && i.kind === 'text' && i.rect && i.rect.x >= W * 0.6 && !UI_WORDS.test(l) && SHAPES.some(([n, re]) => n !== 'initials' && re.test(l))) mark(i, 'user menu'); }
  });
  const nS = ev.screens.length, menu = new Map();   // the header user menu is persistent: it is on at least half of the screens
  for (const [l, a] of person) { const hs = new Set(a.filter(x => x.ctx === 'user menu').map(x => x.si)); if (hs.size) menu.set(l, hs.size); }
  for (const [l, n] of menu) if (n < nS * 0.5) { const keep = person.get(l).filter(x => x.ctx !== 'user menu'); if (keep.length) person.set(l, keep); else person.delete(l); }
  return { prod, chrome, ctrlScreens, person, area };
}
// a product label (strict: only what the evidence proves; otherwise also a control label repeated across screens): UI verb, ALL-CAPS word(s), tab/heading/breadcrumb/column header, or a control label repeated across screens that is never seen as a person
function isProduct(l, F, strict) {
  l = String(l || '').trim(); if (!l) return true;
  if (F.person.has(l)) return false;
  if (UI_WORDS.test(l) || (l === l.toUpperCase() && /\p{L}{3}/u.test(l))) return true;
  return F.prod.has(l) || (!strict && F.ctrlScreens.has(l) && F.ctrlScreens.get(l).size >= 3);
}
const stepsOf = (ev, si) => ev.recorded_sequence.map((r, k) => r.node_key === ev.screens[si].node_key ? k + 1 : 0).filter(Boolean);
const initialsOf = n => n.replace(/[^\p{L} ]/gu, '').split(' ').filter(Boolean).map(z => z[0]).join('').toUpperCase().slice(0, 2);
// the other forms of one person, derived from a full name: for each pair of its words (consecutive, and first + last) initials,
// user names (initial + surname, first name + initial, dotted) and short names ("First L.", "First L")
function formsOf(name) {
  const parts = String(name).replace(/[^\p{L} ]/gu, '').split(' ').filter(Boolean), out = [];
  if (parts.length < 2) return out;
  const pairs = parts.slice(1).map((b, k) => [parts[k], b]); if (parts.length > 2) pairs.push([parts[0], parts[parts.length - 1]]);
  out.push(['initials', initialsOf(name)]);
  for (const [x, y] of pairs) out.push(['initials', (x[0] + y[0]).toUpperCase()], ['user name', (x[0] + y).toLowerCase()], ['user name', (x + y[0]).toLowerCase()], ['user name', (x + '.' + y).toLowerCase()], ['user name', (x + y).toLowerCase()], ['person name', x + ' ' + y[0] + '.'], ['person name', x + ' ' + y[0]]);
  return out;
}
function uncovered(ev, P) {
  const F = facts(ev), out = new Map();
  const add = (l, shape, si, ctx, id) => { const e = out.get(l) || { label: l, shape, steps: [], where: [] }; for (const st of stepsOf(ev, si)) if (!e.steps.includes(st)) e.steps.push(st); e.where.push(ctx + ' #' + id); out.set(l, e); };
  // forms of every person already mapped (or found below): one mapped form makes the others (initials, user name, short name) visible wherever they appear
  const derived = new Map(), derive = n => { for (const [sh, v] of formsOf(n)) derived.set(sh + ':' + (sh === 'user name' ? v.toLowerCase() : v), sh); };
  for (const e of P.ents) if (SHAPES[2][1].test(e.from)) derive(e.from);
  const scan = pass => ev.screens.forEach((s, si) => {
    const picker = s.items.some(i => i.region === 'table' && /user name|e-?mail/i.test(i.label || '') && words(i.label).length > 1);
    const heads = new Set(s.items.filter(i => (i.label || '').includes(' | ')).flatMap(i => i.label.split(' | ').map(z => z.trim())));   // column headers
    const colHeads = new Set(s.items.filter(i => i.region === 'table' && i.kind === 'button').map(i => (i.label || '').trim()));
    for (const i of s.items) { const l = (i.label || '').trim(); if (!l || P.clean(l) !== l) continue;   // replaced already
      const ctx = F.person.get(l) && F.person.get(l).find(x => x.si === si && x.id === i.id);
      const inPicker = picker && i.region === 'table' && /^(text|button|value|link)$/.test(i.kind) && !heads.has(l) && !colHeads.has(l) && s.items.some(z => z.label === l && /^(text|value)$/.test(z.kind));
      const sh = SHAPES.find(([, re]) => re.test(l));
      if (!sh) continue;
      const inArea = F.area.has(si + '#' + i.id);
      if (pass === 1) {
        if (!(ctx || inPicker || inArea)) continue;
        if (sh[0] === 'initials') continue;   // avatar initials: second pass (known after the names are)
        if (!ctx && F.chrome.has(l)) continue;   // product chrome (column header, breadcrumb, header label)
        if (isProduct(l, F)) continue;   // never a product label (a control label repeated across screens is chrome)
        add(l, sh[0], si, i.region + '/' + i.kind, i.id); if (sh[0] === 'person name') derive(l); continue; }
      // second pass: a derived form of a known person, wherever the evidence shows it (avatar initials sit in the header and tables too: no chrome exception)
      if (!/^(text|button|link|value)$/.test(i.kind)) continue;
      if (!derived.has(sh[0] + ':' + (sh[0] === 'user name' ? l.toLowerCase() : l))) continue;
      if (sh[0] === 'initials' ? F.prod.has(l) && !F.chrome.has(l) : PERSON_COL.test(l) || isProduct(l, F, true)) continue;
      add(l, sh[0], si, i.region + '/' + i.kind, i.id); }
  });
  scan(1); scan(2);
  return [...out.values()];
}
// post-map check: raw mapped values still visible after the map is applied, e-mail addresses, and product labels that the map treats as people
function audit(ev, P) {
  const F = facts(ev), leaks = [], mails = [], native = [];
  ev.screens.forEach((s, si) => {
    const strs = [...s.items.map(i => ['items', i.label, i.region + '/' + i.kind + ' #' + i.id]), ...(s.breadcrumb || []).map(z => ['breadcrumb', z, 'breadcrumb']), ['name', s.name, 'screen name'], ['dialog', s.dialog, 'dialog title']];
    for (const [, v, ctx] of strs) { if (!v) continue; const c = P.clean(String(v)), t = String(v);
      if ((String(v).match(EMAIL) || []).length) mails.push({ si, ctx });
      if (P.leaks(c).length || P.ents.some(e => e.match === 'exact' && e.from && c.trim().toLowerCase() === e.from.toLowerCase())) leaks.push({ si, ctx }); void t; }
  });
  for (const e of P.ents) if (e.from && !F.person.has(e.from) && isProduct(e.from, F, true) && !(SHAPES.find(z => z[0] === 'initials')[1].test(e.from))) native.push(e);
  return { leaks, mails, native };
}
// e-mail addresses in the raw captures (text and user-visible attributes): the pipeline masks them as [email]
function rawEmails(id) {
  const dir = path.join(recDirOf(id), '_internal', 'captures'); let n = 0;
  if (!fs.existsSync(dir)) return 0;
  const walk = (x, skip) => { if (x.type === 3 && !skip) n += (x.text.match(EMAIL) || []).length;
    if (x.type === 2) { const sk = /^(script|style)$/.test(x.tag); for (const k of ['title', 'aria-label', 'alt', 'placeholder', 'value']) if (x.attrs && x.attrs[k]) n += (String(x.attrs[k]).match(EMAIL) || []).length; (x.children || []).forEach(c => walk(c, sk)); } else (x.children || []).forEach(c => walk(c, skip)); };
  for (const f of fs.readdirSync(dir).filter(z => z.endsWith('.json'))) { try { walk(readJSON(path.join(dir, f)).dom, false); } catch (e) { /* unreadable capture: skipped */ } }
  return n;
}
// the tenant of a recording: the host most of its captured pages were served from (captures-manifest original_url). Only compared, never printed or stored.
function captureUrls(id) {
  const m = fs.existsSync(path.join(recDirOf(id), '_internal', 'captures-manifest.json')) ? readJSON(path.join(recDirOf(id), '_internal', 'captures-manifest.json')) : null;
  return ((m && m.captures) || []).map(c => { try { return { u: new URL(c.original_url), title: c.source_name || '' }; } catch (e) { return null; } }).filter(Boolean);
}
function tenantOf(id) {
  const n = new Map(); for (const { u } of captureUrls(id)) n.set(u.host, (n.get(u.host) || 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1])[0]; return top ? top[0] : null;
}
// the other guide recordings of the same tenant (an unknown or different tenant never shares replacements); skipped = how many were left out
function sameTenant(id) {
  const mine = tenantOf(id), all = guideRecordings().filter(r => r !== id), same = mine ? all.filter(r => tenantOf(r) === mine) : [];
  return { same, skipped: all.length - same.length, known: !!mine };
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
  let known = []; try { known = fs.readdirSync(PATHS.knowledge()).filter(d => fs.existsSync(PATHS.knowledge(d, 'concepts.json'))); } catch (e) { /* no knowledge folder yet */ }
  return { header: heads.map(([l, c]) => q(l) + ' (' + c + ' screens)'), first: first.map(([l, c]) => q(l) + ' (' + c + ')'), last: last.map(([l, c]) => q(l) + ' (' + c + ')'), paths: segs.map(([l, c]) => '/' + l + ' (' + c + ')'), hosts: new Set(caps.map(c => c.u.host)).size, known };
}
const POOL = [['Alex Rivera', 'arivera', 'AR'], ['Morgan Chen', 'mchen', 'MC'], ['Riley Patel', 'rpatel', 'RP'], ['Casey Nguyen', 'cnguyen', 'CN'], ['Drew Moreno', 'dmoreno', 'DM'], ['Quinn Foster', 'qfoster', 'QF']];
function fixMap(id, found, P) {
  const used = new Set(P.ents.map(e => e.to)), ents = [...P.ents];
  const pick = () => { const p = POOL.find(z => !z.some(v => used.has(v))) || ['Person ' + (used.size + 1), 'user' + (used.size + 1), 'U' + (used.size + 1)]; p.forEach(v => used.add(v)); return p; };
  // F1: a person already replaced in another guide recording of the SAME tenant (host of its captured pages) keeps that replacement: one person, one placeholder.
  // A different or unknown tenant never shares replacements (the same string can be another person there).
  const tn = sameTenant(id); if (tn.skipped) console.log('Note: ' + tn.skipped + ' other guide recording(s) not reused (' + (tn.known ? 'different or unknown tenant' : 'the tenant of this recording is unknown') + ').');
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
  L.push('', '## Candidate segments (split only at returns to the start screen; a segment may hold several tasks)', '', ...A.segments.map(s => '- steps ' + s[0] + '–' + s[1]));
  L.push('', '## Product hints (set the product from these; ask the user only when they are ambiguous)', '',
    '- Header product labels (service switcher / app title, on most screens): ' + (H.header.join(', ') || 'none'),
    '- Page-title first segment: ' + (H.first.join(', ') || 'none') + '; repeated last segment: ' + (H.last.join(', ') || 'none'),
    '- URL path segments (product areas of the captured pages; ' + H.hosts + ' host(s), tenant host not shown): ' + (H.paths.join(', ') || 'none'),
    '- Product concepts already retained (references/knowledge/<product>/): ' + (H.known.join(', ') || 'none'));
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

module.exports = { loadCatalog, catDirOf, guideRecordings, entries, find, label, revisionOf, uncovered, facts, fixMap, formsOf, tenantOf, sameTenant, productHints, captureUrls };

// ---- CLI ----
if (require.main === module) (() => {
  const a = process.argv.slice(2), has = k => a.includes('--' + k), val = k => a.includes('--' + k) ? a[a.indexOf('--' + k) + 1] : null;
  const die = m => { console.error('ERROR: ' + m); process.exit(1); };
  try {
    if (has('list')) { const w = val('list') && !val('list').startsWith('--') ? val('list') : '', r = find(w, val('recording'));
      if (!entries(val('recording')).length) die('no task catalog yet: factory.js guide discover <recording> (guide recordings: ' + (guideRecordings().join(', ') || 'none') + ')');
      console.log(r.length ? r.map(label).map(s => '- ' + s).join('\n') : 'No task matches "' + w + '". All: ' + entries(val('recording')).map(label).join(' | ')); return; }
    const id = val('recording') || die('usage: tasks.js --recording <id> [--steps a-b | --private-check [--fix] | --apply]   |   --list [<words>]');
    const ev = ensureEvidence(id), P = privacy(id), A = analyze(ev, P);
    if (has('private-check')) {
      const found = uncovered(ev, P);
      if (!P.exists && !has('fix')) die('no catalog/private-map.json yet: run with --private-check --fix (or copy a map of this recording)');
      const au = audit(ev, P), raw = rawEmails(id), where = l => [...new Set(l.map(x => 'step ' + stepsOf(ev, x.si).slice(0, 4).join('/') + ' ' + x.ctx))].slice(0, 6).join('; ');
      console.log('Private-data check: ' + found.length + ' uncovered person value(s); ' + au.leaks.length + ' mapped value(s) still visible after the map; ' + au.mails.length + ' e-mail address(es) in the evidence text; ' + au.native.length + ' product label(s) mapped as people; e-mail addresses in the raw captures: ' + raw + ' (masked as [email] by the pipeline); map ' + P.ents.length + ' entries.');
      { const mine = new Map(P.ents.map(e => [e.from, e.to])), diff = new Set();
        for (const r of sameTenant(id).same) { const f = mapFile(r); if (fs.existsSync(f)) for (const e of (readJSON(f).entities || [])) if (mine.has(e.from) && mine.get(e.from) !== e.to) diff.add(mine.get(e.from) + ' (here) vs ' + e.to + ' (' + r + ')'); }
        if (diff.size) console.log('- The same recorded value has another replacement in another recording (one person, one placeholder): ' + [...diff].join('; ')); }
      if (au.leaks.length) console.log('- Mapped value still visible after the map (counts, locations only): ' + au.leaks.length + ' at ' + where(au.leaks));
      if (au.mails.length) console.log('- E-mail address in the evidence text: ' + au.mails.length + ' at ' + where(au.mails));
      if (au.native.length) console.log('- Product label(s) mapped as people (--fix never adds these; remove the map entries by hand): ' + au.native.map(e => e.from.length + ' chars, starts "' + e.from[0] + '…"').join('; '));
      if (found.length) console.log('- Uncovered (shown masked): ' + found.map(f => f.shape + ' "' + f.label[0] + '…" (' + f.label.length + ' chars, steps ' + f.steps.slice(0, 6).join(',') + '; ' + [...new Set(f.where.map(w => w.replace(/ #\d+$/, '')))].join(', ') + ')').join('; '));
      if (found.length && has('fix')) { const n = fixMap(id, found, P); console.log('Added ' + n + ' map entries with synthetic replacements (person-like values only): ' + rel(mapFile(id)) + '. Run --private-check again.'); }
      else if (found.length) console.log('Run with --fix to add synthetic replacements (nothing was printed unmasked).');
      if (found.length || au.leaks.length || au.mails.length || au.native.length) process.exitCode = 1; else console.log('Private data: no uncovered value, no leak, no product label mapped as a person.');
      return; }
    if (!P.exists) die('no catalog/private-map.json: nothing is printed until recorded people and organizations are covered. Run: --private-check --fix (or copy a map of this recording into ' + rel(catDirOf(id)) + ')');
    const un = uncovered(ev, P);
    if (un.length) die(un.length + ' person value(s) are not covered by the private map: run --private-check --fix first (steps ' + [...new Set(un.flatMap(x => x.steps))].join(', ') + ')');
    if (has('apply')) {
      const f = path.join(catDirOf(id), 'catalog.json'); if (!fs.existsSync(f)) die('write ' + rel(f) + ' first (factory/intel/TASKS.md)');
      const cat = readJSON(f), errs = validate(id, cat, ev, P, A);
      if (errs.length) die('catalog.json:\n- ' + errs.join('\n- '));
      const flow = readJSON(path.join(recDirOf(id), '_internal', 'flow.json'));
      cat.source_fingerprint = flow.source_fingerprint; cat.evidence_fingerprint = ev.evidence_fingerprint; cat.revision = revisionOf(cat, flow.source_fingerprint);
      fs.writeFileSync(f, JSON.stringify(cat, null, 2) + '\n'); writeMd(id, cat, flow.title);
      console.log('Catalog valid: ' + cat.tasks.length + ' tasks, ' + (cat.subtasks || []).length + ' shared subtasks, ' + (cat.unassigned || []).length + ' unassigned range(s) · revision ' + cat.revision + ' · ' + rel(path.join(catDirOf(id), 'catalog.md')));
      return; }
    if (val('steps')) { const m = String(val('steps')).match(/^(\d+)(?:-(\d+))?$/); if (!m) die('--steps a-b'); const s1 = +m[1], s2 = +(m[2] || m[1]); if (s1 < 1 || s2 < s1 || s2 > A.N) die('steps outside 1–' + A.N); console.log(detail(ev, P, A, s1, s2)); return; }
    console.log(outline(id, ev, P, A));
  } catch (e) { die(e.message); }
})();
