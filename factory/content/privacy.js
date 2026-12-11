'use strict';
/**
 * Product Experience Builder: privacy sanitization, shared by Demos and Guides (docs/contracts/recording.md "Privacy").
 * A private map (private-map.json: content-map entities, recorded value → placeholder) is applied to a copy of the recorded
 * screens, visible and hidden, before the evidence and the AI see them. Recordings are never changed.
 *
 *   uncovered(ev, P) / facts(ev) / formsOf(name) …   person-like values in person contexts (guide task discovery)
 *   detect(ev, files, opts)      the recorder's own environment: signed-in person, login e-mail, organization, internal hostnames → map entities
 *   hidden(html, ents)           the map's replacements in hidden data-* attributes
 *   mapOf(dir)                   a recording's or reference's private map, or null
 *   sanitized(recDir)            a Demo recording's sanitized copy in the cache (the recording itself when it has no map)
 *   survivors(dir)               how many built screens still hold a mapped private value, and which (check.js)
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const PATHS = require('../platform/paths.js'), T = require('./text.js'), { readJSON, sha256 } = require('../platform/util.js');
const words = s => String(s || '').split(/\s+/).filter(Boolean);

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
  const F = facts(ev), out = new Map(), keep = new Set((P.keep || []).map(k => (k && k.text) || k));   // the map's keep list: reviewed texts that are not people
  const add = (l, shape, si, ctx, id) => { const e = out.get(l) || { label: l, shape, steps: [], where: [] }; for (const st of stepsOf(ev, si)) if (!e.steps.includes(st)) e.steps.push(st); e.where.push(ctx + ' #' + id); out.set(l, e); };
  // forms of every person already mapped (or found below): one mapped form makes the others (initials, user name, short name) visible wherever they appear
  const derived = new Map(), derive = n => { for (const [sh, v] of formsOf(n)) derived.set(sh + ':' + (sh === 'user name' ? v.toLowerCase() : v), sh); };
  for (const e of P.ents) if (SHAPES[2][1].test(e.from)) derive(e.from);
  const scan = pass => ev.screens.forEach((s, si) => {
    const picker = s.items.some(i => i.region === 'table' && /user name|e-?mail/i.test(i.label || '') && words(i.label).length > 1);
    const heads = new Set(s.items.filter(i => (i.label || '').includes(' | ')).flatMap(i => i.label.split(' | ').map(z => z.trim())));   // column headers
    const colHeads = new Set(s.items.filter(i => i.region === 'table' && i.kind === 'button').map(i => (i.label || '').trim()));
    for (const i of s.items) { const l = (i.label || '').trim(); if (!l || keep.has(l) || P.clean(l) !== l) continue;   // kept on purpose, or replaced already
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
const POOL = [['Alex Rivera', 'arivera', 'AR'], ['Morgan Chen', 'mchen', 'MC'], ['Riley Patel', 'rpatel', 'RP'], ['Casey Nguyen', 'cnguyen', 'CN'], ['Drew Moreno', 'dmoreno', 'DM'], ['Quinn Foster', 'qfoster', 'QF']];

// ---- the recorder's own environment (automatic) ----
// Only what identifies who recorded and where: never a person or value that merely appears in the business data. Evidence:
//   organization / person   the label of the signed-in user's menu (facts: header, right side, on at least half of the screens)
//   login e-mail            an e-mail address on at least half of the screens (the user panel, usually hidden), or one that belongs to that person
//   person, user name       a name on at least half of the screens whose user-name form is the login's; that user name
//   internal hostname       a bare machine name or private address in the text (not a link, an e-mail domain, or a host of the recorded product itself)
// opts: known (entities whose replacements are reused), keep (texts never replaced), hosts (hosts the pages were recorded from),
//   notes (what the recording's author wrote on marks)
const MAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi;
const HOST = /(?<![\w.@/:-])(?:(?:[a-z0-9-]+\.){2,}(?:com|net|org|io|cloud|[a-z]{2})|(?:[a-z0-9-]+\.)+(?:local|internal|corp|lan|intranet)|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})(?![\w-]|\.\w)/g;
const site = h => h.toLowerCase().split('.').slice(-2).join('.');
function detect(ev, files, { known = [], keep = [], hosts = [], notes = [] } = {}) {
  const on = new Map(), machines = new Set(), own = new Set(hosts.map(site));
  for (const f of files) {
    const seen = new Set();
    for (const { text } of T.strings(T.readCapture(f).html, 4000)) {
      seen.add(text); for (const m of text.match(MAIL) || []) seen.add(m);
      for (const h of text.match(HOST) || []) if (!/^www\./.test(h) && !own.has(site(h))) machines.add(h);
    }
    for (const s of seen) on.set(s, (on.get(s) || 0) + 1);
  }
  for (const t of notes) for (const h of String(t).match(HOST) || []) if (!/^www./.test(h) && !own.has(site(h))) machines.add(h);
  const most = s => (on.get(s) || 0) >= files.length * .5, userNames = n => formsOf(n).filter(([k]) => k === 'user name').map(([, v]) => v), localOf = m => m.split('@')[0].toLowerCase();
  const person = SHAPES.find(([n]) => n === 'person name')[1], menu = [...facts(ev).person].filter(([l, a]) => person.test(l) && a.some(x => x.ctx === 'user menu')).map(([l]) => l);
  const mails = [...on.keys()].filter(s => new RegExp('^' + MAIL.source + '$', 'i').test(s)), logins = mails.filter(m => most(m) || menu.some(l => userNames(l).includes(localOf(m))));
  const people = [...on.keys()].filter(s => person.test(s) && (most(s) || menu.includes(s)) && logins.some(m => userNames(s).includes(localOf(m))));
  // one person can have several recorded forms ("Pat Doe" and the menu's "Pat Doe SubOrg"): the shortest is the person, the rest name the organization
  const who = people.filter(p => !people.some(q => q !== p && p.includes(q))), orgs = [...new Set([...menu, ...people])].filter(l => !who.includes(l));
  const out = new Map(), was = new Map(known.map(e => [e.from, e.to])), used = new Set(known.map(e => e.to)), no = new Set(keep.map(k => (k && k.text) || k));
  const add = (from, kind, to) => { if (!no.has(from) && !out.has(from)) out.set(from, { from, to: was.get(from) || to, match: 'words', kind }); };
  orgs.forEach((o, i) => add(o, 'organization', 'Demo Organization' + (i ? ' ' + (i + 1) : '')));
  const pick = () => { const p = POOL.find(x => !x.some(v => used.has(v))) || ['Person ' + (used.size + 1), 'user' + (used.size + 1)]; p.forEach(v => used.add(v)); return p; };
  for (const p of who.length ? who : logins.length ? [null] : []) {
    const set = pick(), name = (p && was.get(p)) || set[0]; if (p) add(p, 'person', name);
    for (const m of logins.filter(m => !p || who.length === 1 || userNames(p).includes(localOf(m)))) {
      add(m, 'e-mail', name.toLowerCase().replace(/[^\p{L}]+/gu, '.') + '@example.com');
      const u = m.split('@')[0]; if (u.length >= 5 && on.has(u)) add(u, 'user name', set[1]);
    }
  }
  [...machines].forEach((h, i) => add(h, 'hostname', 'server-' + (i + 1) + '.example.com'));
  return [...out.values()];
}

// private data can also sit in hidden test attributes (data-testid, …): same replacements, data-* values only
function hidden(html, entities) {
  const ents = (entities || []).filter(e => e.match !== 'exact').sort((a, b) => b.from.length - a.from.length);
  return html.replace(/(\sdata-(?!capture-id)[\w-]+=")([^"]*)"/g, (x, a, v) => { let w = v; for (const e of ents) if (w.includes(e.from)) w = w.split(e.from).join(e.to); return a + w + '"'; });
}

const mapOf = dir => readJSON(PATHS.internal(dir, 'private-map.json'));
// A Demo recording's sanitized copy: flow, inventory and screens with its private map applied (derived data in the cache,
// rewritten when the recording, the map or this code changes). The evidence, the author's pictures and the Reference Demo use it.
function sanitized(recDir) {
  const map = mapOf(recDir), I = PATHS.internal(recDir), src = path.join(I, 'previews');
  if (!map || !(map.entities || []).length || !fs.existsSync(src)) return recDir;
  const out = PATHS.cache('clean-recordings', path.basename(recDir)), O = PATHS.internal(out), files = fs.readdirSync(src).filter(f => f.endsWith('.html'));
  const code = [__filename, require.resolve('./text.js')].map(f => fs.readFileSync(f)), json = ['flow.json', 'captures-manifest.json'];
  const stamp = sha256([JSON.stringify(map), ...code, ...json.map(f => fs.readFileSync(path.join(I, f))), ...files.map(f => f + sha256(fs.readFileSync(path.join(src, f))))].join('\n')), sf = path.join(O, 'stamp');
  if (fs.existsSync(sf) && fs.readFileSync(sf, 'utf8') === stamp) return out;
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(O, 'previews'), { recursive: true });
  const ents = [...map.entities].sort((a, b) => b.from.length - a.from.length), plain = s => ents.reduce((r, e) => (e.match === 'exact' ? (r === e.from ? e.to : r) : r.split(e.from).join(e.to)), s);
  for (const f of json) fs.writeFileSync(path.join(O, f), JSON.stringify(JSON.parse(fs.readFileSync(path.join(I, f), 'utf8')), (k, v) => (typeof v === 'string' && !/(^|_)(id|key|fingerprint|sha\d*)$/.test(k) ? plain(v) : v), 1));
  // targeted: only the map's own values; other e-mail addresses are captured data and stay (AUTHORING-21)
  for (const f of files) { const c = T.readCapture(path.join(src, f)), n = f.slice(0, -5); T.writeCapture(path.join(O, 'previews', f), c.page, hidden(T.personalize(c.html, T.compile({ ...map, email: false }, n), n).html, map.entities)); }
  if (fs.existsSync(path.join(recDir, 'chapters.json'))) fs.copyFileSync(path.join(recDir, 'chapters.json'), path.join(out, 'chapters.json'));
  fs.copyFileSync(path.join(I, 'private-map.json'), path.join(O, 'private-map.json')); fs.writeFileSync(sf, stamp);
  return out;
}

// What a built demo or guide must not show: the private values of its own map and of the references it was made from
function survivors(dir) {
  const from = [dir], pins = (readJSON(PATHS.internal(dir, 'compose', 'pins.json')) || {}).pins || [];
  for (const p of pins) if (p.reference) from.push(PATHS.resolveStored(p.reference));   // a composed guide: its references' maps
  const vals = [...new Set(from.flatMap(d => ((mapOf(d) || {}).entities || []).filter(e => e.match !== 'exact' && e.from !== e.to && e.from.length > 4).map(e => e.from)))];
  if (!vals.length) return [];
  const re = new RegExp(vals.sort((a, b) => b.length - a.length).map(T.bounded).join('|'), 'u'), out = [];
  for (const f of ['demo.html', 'guide.html', 'studio.html'].map(f => path.join(dir, f)).filter(f => fs.existsSync(f))) {
    let n = 0; const kinds = new Set();
    for (const q of fs.readFileSync(f, 'utf8').split(/["'`]/)) {
      let s = q; if (q.startsWith('H4sI')) { try { s = zlib.gunzipSync(Buffer.from(q, 'base64')).toString('utf8'); } catch { continue; } }
      const m = re.exec(s); if (m) { n++; kinds.add(m[0][0] + '… (' + m[0].length + ' characters)'); }
    }
    if (n) out.push(path.basename(f) + ': private data still in ' + n + ' part(s): ' + [...kinds].join(', '));
  }
  return out;
}

module.exports = { SHAPES, PERSON_COL, UI_WORDS, personShaped, facts, isProduct, stepsOf, formsOf, uncovered, POOL, detect, hidden, mapOf, sanitized, survivors };
