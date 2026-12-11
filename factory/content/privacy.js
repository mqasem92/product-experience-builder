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
//   person (avatar)         a person's name given as the label of an element whose own text is its initials ("Pat D" / "PD"), on at
//                           least half of the screens, that is the login's or sits in a person area (created by, owner …): the signed-in
//                           person of products that show the user only as an avatar (L-89); its initials are replaced too
//   person (no login)       a name in the user menu that is also a person area's value, a person area's name that begins the menu's label,
//                           and the name a greeting addresses (a first name: the one known full name it begins; otherwise the greeting itself)
//   internal hostname       a bare machine name or private address in the text (not a link, an e-mail domain, or a host of the recorded product itself),
//                           and the host of a link that carries the login's user name (a personal repository, a profile page)
// Text only: the screens are read packed (stylesheets and embedded files are never searched). The user menu needs the layout
// (facts(ev)); ev may be the evidence of a sample of the screens (evidence/extract.js sample): a menu label must then also be in the text
// of at least half of all screens, as the menu rule asks of the full evidence.
// opts: known (entities whose replacements are reused), keep (texts never replaced), hosts (hosts the pages were recorded from),
//   notes (what the recording's author wrote on marks)
const MAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi;
const HOST = /(?<![\w.@/:-])(?:(?:[a-z0-9-]+\.){2,}(?:com|net|org|io|cloud|[a-z]{2})|(?:[a-z0-9-]+\.)+(?:local|internal|corp|lan|intranet)|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})(?![\w-]|\.\w)/g;
const site = h => h.toLowerCase().split('.').slice(-2).join('.');
const LABEL_ATTR = /^(aria-label|title|alt)$/;
// a greeting that addresses the signed-in user by name ("Welcome back, Pat Doe", "Hi Pat"); "Welcome" alone needs a comma ("Welcome Data Center" is a title)
const GREET = /^(?:(?:[Ww]elcome back|[Hh]ello|[Hh]i|[Hh]ey|[Gg]ood (?:morning|afternoon|evening))[,!]?\s+|[Ww]elcome,\s*)(\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}.'’-]*){0,2})\s*[!.]?$/u;
// a login of an abbreviated name: "Pat D" → pd…, patd… (the surname written out in the login)
const abbreviatedLogin = (name, local) => { const p = String(name).replace(/[^\p{L} ]/gu, '').split(' ').filter(Boolean), l = (p[p.length - 1] || '').toLowerCase(); local = local.toLowerCase();
  return p.length >= 2 && l.length <= 2 && local.length >= 5 && [p[0][0], p[0]].some(f => local.startsWith(f.toLowerCase() + l)); };
function detect(ev, files, { known = [], keep = [], hosts = [], notes = [] } = {}) {
  const on = new Map(), avatar = new Map(), machines = new Set(), own = new Set(hosts.map(site)), person = SHAPES[2][1];
  for (const f of files) {
    const seen = new Set(), texts = new Set(), labels = new Set();
    for (const { text, kinds } of T.strings(T.readPacked(f, { baseline: false }).html, 4000)) {
      seen.add(text); for (const m of text.match(MAIL) || []) seen.add(m);
      for (const h of text.match(HOST) || []) if (!/^www\./.test(h) && !own.has(site(h))) machines.add(h);
      if (kinds.has('text')) texts.add(text);
      if (text.length <= 60 && person.test(text) && [...kinds].some(k => LABEL_ATTR.test(k))) labels.add(text);
    }
    for (const l of labels) if (texts.has(initialsOf(l))) avatar.set(l, (avatar.get(l) || 0) + 1);   // an avatar: the label's own initials are its text
    for (const s of seen) on.set(s, (on.get(s) || 0) + 1);
  }
  for (const t of notes) for (const h of String(t).match(HOST) || []) if (!/^www./.test(h) && !own.has(site(h))) machines.add(h);
  const most = s => (on.get(s) || 0) >= files.length * .5, userNames = n => formsOf(n).filter(([k]) => k === 'user name').map(([, v]) => v), localOf = m => m.split('@')[0].toLowerCase();
  const F = facts(ev), sample = ev.screens.length < files.length;
  const menu = [...F.person].filter(([l, a]) => person.test(l) && a.some(x => x.ctx === 'user menu') && (!sample || most(l))).map(([l]) => l);
  const inArea = new Set([...F.person.keys(), ...ev.screens.flatMap((s, si) => s.items.filter(i => F.area.has(si + '#' + i.id)).map(i => (i.label || '').trim()))]);
  const avatars = [...avatar].filter(([l, n]) => n >= files.length * .5 && !UI_WORDS.test(l) && !isProduct(l, F, true)).map(([l]) => l);
  const mails = [...on.keys()].filter(s => new RegExp('^' + MAIL.source + '$', 'i').test(s));
  const logins = mails.filter(m => most(m) || menu.some(l => userNames(l).includes(localOf(m))) || avatars.some(l => userNames(l).includes(localOf(m)) || abbreviatedLogin(l, localOf(m))));
  const linked = l => logins.some(m => userNames(l).includes(localOf(m)) || abbreviatedLogin(l, localOf(m)));
  // one signed-in person: the avatar the login belongs to; without such a login, the avatars shown in person areas (other people
  // shown as avatars on many screens, a shared dashboard's owner, are business data and stay)
  const own_ = avatars.filter(linked), signedIn = own_.length ? own_ : avatars.filter(l => inArea.has(l));
  // without a login to confirm it (L-89): a name in the user menu that is also a value of a person area (created by, owner, a person column), a
  // person area's name that begins the menu's label ("Pat Doe" / "Pat Doe SubOrg"), and the name a greeting addresses ("Welcome back, Pat Doe")
  const areaNames = new Set([...[...F.person].filter(([, a]) => a.some(x => x.ctx !== 'user menu')).map(([l]) => l), ...ev.screens.flatMap((s, si) => s.items.filter(i => F.area.has(si + '#' + i.id)).map(i => (i.label || '').trim()))]);
  const named = l => person.test(l) && personShaped(l) && !isProduct(l, F, true);
  const menuPeople = menu.filter(l => named(l) && areaNames.has(l)), areaPeople = [...areaNames].filter(l => named(l) && menu.some(m => m !== l && m.startsWith(l + ' ')));
  const greetPeople = [], greetings = [];
  const greets = [...on.keys()].map(t => { const g = GREET.exec(t); return g && { text: t, name: g[1].replace(/\.$/, '') }; }).filter(g => g && !UI_WORDS.test(g.name) && !isProduct(g.name, F, true));
  for (const g of greets) if (g.name.includes(' ') && named(g.name)) greetPeople.push(g.name);
  for (const g of greets) if (!g.name.includes(' ')) {   // a first name: the one known full name it begins; the greeting is then replaced as a whole text
    const full = [...new Set([...areaNames, ...menu, ...greetPeople])].filter(l => named(l) && l.startsWith(g.name + ' '));
    if (full.length === 1) { greetPeople.push(full[0]); greetings.push({ ...g, full: full[0] }); } else if (!full.length && g.text.includes(',')) greetings.push(g); }   // "Welcome, Pat" (not "Hello World")
  const people = [...new Set([...on.keys()].filter(s => person.test(s) && (most(s) || menu.includes(s)) && logins.some(m => userNames(s).includes(localOf(m)))).concat(signedIn, menuPeople, areaPeople, greetPeople))];
  // one person can have several recorded forms ("Pat Doe" and the menu's "Pat Doe SubOrg"): the shortest is the person, the rest name the organization
  const who = people.filter(p => !people.some(q => q !== p && p.includes(q))), orgs = [...new Set([...menu, ...people])].filter(l => !who.includes(l));
  const out = new Map(), was = new Map(known.map(e => [e.from, e.to])), used = new Set(known.map(e => e.to)), no = new Set(keep.map(k => (k && k.text) || k));
  const add = (from, kind, to, match = 'words') => { if (!no.has(from) && !out.has(from)) out.set(from, { from, to: was.get(from) || to, match, kind }); };
  orgs.forEach((o, i) => add(o, 'organization', 'Demo Organization' + (i ? ' ' + (i + 1) : '')));
  const pick = () => { const p = POOL.find(x => !x.some(v => used.has(v))) || ['Person ' + (used.size + 1), 'user' + (used.size + 1)]; p.forEach(v => used.add(v)); return p; };
  for (const p of who.length ? who : logins.length ? [null] : []) {
    const set = pick(), name = (p && was.get(p)) || set[0]; if (p) add(p, 'person', name);
    if (p && avatars.includes(p)) add(initialsOf(p), 'initials', initialsOf(name), 'exact');   // the avatar's own text, never a word inside other text
    for (const m of logins.filter(m => !p || who.length === 1 || userNames(p).includes(localOf(m)) || abbreviatedLogin(p, localOf(m)))) {
      add(m, 'e-mail', name.toLowerCase().replace(/[^\p{L}]+/gu, '.') + '@example.com');
      const u = m.split('@')[0]; if (u.length < 5) continue;
      if (on.has(u)) add(u, 'user name', set[1]);
      // the user name inside a longer token of a link or path ("…/patdoe-tools/…"), and the host of such a link
      const re = new RegExp('[\\w.-]*' + u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\w.-]*', 'gi');
      for (const s of on.keys()) { if (s.length > 2000 || !s.toLowerCase().includes(u.toLowerCase()) || s === m) continue;
        for (const t of s.match(re) || []) if (t.includes('@') || new RegExp('^' + MAIL.source + '$', 'i').test(t)) continue;
          else if (t.toLowerCase() === u.toLowerCase()) add(t, 'user name', set[1]);   // the login itself as a word of a link or path ("…/patdoe/…")
          else add(t, 'user name', t.replace(new RegExp(u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), set[1]));
        const h = (s.match(/\bhttps?:\/\/([^/\s"'<>]+)/i) || [])[1]; if (h && !own.has(site(h)) && !/^www\./i.test(h)) machines.add(h.toLowerCase()); }
    }
  }
  // a greeting with a first name only, as a whole text: the first name of its person's replacement, or of a new one when no full name is known
  const lone = greetings.some(g => !g.full) && !who.length ? pick()[0].split(' ')[0] : null;
  for (const g of greetings) { const to = g.full ? ((out.get(g.full) || {}).to || '').split(' ')[0] : lone; if (to) add(g.text, 'greeting', g.text.replace(g.name, to), 'exact'); }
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
  // targeted: only the map's own values; other e-mail addresses are captured data and stay (AUTHORING-21). The screens stay packed
  // (T.readPacked, as customer demos do: stylesheets and embedded files are never personalized) and read their parts from the recording's store.
  for (const f of files) { const c = T.readPacked(path.join(src, f), { baseline: false }), n = f.slice(0, -5); T.writeCapture(path.join(O, 'previews', f), c.page, c.head + hidden(T.personalize(c.html, T.compile({ ...map, email: false }, n), n).html, map.entities)); }
  const pj = readJSON(path.join(I, 'parts.json')); require('../platform/store.js').linkPreviews(path.join(O, 'previews'), [I, ...((pj && pj.dirs) || []).map(d => path.resolve(I, d))]);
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

// node factory/content/privacy.js --detect <recording-dir> --evidence <sample.json> --out <file> [--options <json file>]: the recorder's environment
// as map entities; the sample is the inventory of a few screens (evidence/extract.js --sample: the user-menu rule needs their layout)
if (require.main === module) {
  const a = process.argv.slice(2), val = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a[i + 1]; }, M = require('../platform/metrics.js');
  try {
    const rec = path.resolve(val('detect')), prev = PATHS.internal(rec, 'previews'), opts = val('options') ? readJSON(path.resolve(val('options'))) : {};
    const ev = readJSON(path.resolve(val('evidence')));
    const ents = M.time('privacy detect', () => detect(ev, fs.readdirSync(prev).filter(x => x.endsWith('.html')).map(x => path.join(prev, x)), opts));
    fs.writeFileSync(path.resolve(val('out')), JSON.stringify(ents));
  } catch (e) { console.error('ERROR: ' + (e && e.message || e)); process.exit(1); }
}
