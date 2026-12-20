'use strict';
/**
 * Product Experience Builder: privacy sanitization, shared by Demos and Guides (docs/contracts/recording.md "Privacy").
 * A private map (private-map.json: content-map entities, recorded value → placeholder) is applied to a copy of the recorded
 * screens, visible and hidden, before the evidence and the AI see them. Recordings are never changed.
 *
 * Scope (L-192): who recorded and where, and real users where products show them as users. Business content (records, sample names
 * and addresses, profiling results, column names) is never inspected; a recording's privacy level (private map "privacy") decides
 * what happens to business e-mail addresses (content/text.js emailRule) and whether name and e-mail columns count as people.
 *   classify(ev, P) / uncovered(ev, P) / facts(ev) / formsOf(name) …   people in operational places (guide task discovery)
 *   levelOf(map) / protectedDomains(ents) / exposure(ev, P, F)   the privacy level, the recorder's e-mail domains, credible exposure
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
// operational person columns: where products show the users of the system (who created, changed, owns or reviews something; user
// accounts). Name, e-mail and contact columns are business content (customer records, contacts), unless the list shows users (classify).
const PERSON_COL = /^(user ?names?|(created|modified|updated|last modified|last updated|approved|requested|reviewed|assigned|submitted|changed)( by| to)?|owned by|managed by|owners?|stewards?|stakeholders?|authors?|approvers?|reviewers?|requesters?|members?|users?|assignees?|logins?|login (names?|ids?)|user ids?|principals?)$|\b(owner|steward)s?$/i;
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
const lab = z => String((z && z.label) || '').trim();
const center = r => [r.x + r.w / 2, r.y + r.h / 2];
const inRect = (a, r) => { const [cx, cy] = center(a); return cx >= r.x - 2 && cx <= r.x + r.w + 2 && cy >= r.y - 2 && cy <= r.y + r.h + 2; };
// how a value is written, printed instead of the value itself
const formOf = l => /_/.test(l) ? 'snake_case' : /^\p{Ll}+\p{Lu}/u.test(l) ? 'camelCase' : l === l.toLowerCase() ? (/\./.test(l) ? 'dotted lowercase' : 'lowercase') : l === l.toUpperCase() ? 'ALL CAPS' : 'Title Case';
const CAPS_NAME = /^\p{Lu}{2,}(?:[ '’-]\p{Lu}{2,}){1,2}$/u;   // an ALL-CAPS full name (AHMAD ALI) in an operational place
// identity columns: a list of accounts or people. They hold users only on a screen that shows users (classify), or in an extended recording
const IDENTITY_COL = /^(user ?names?|e-?mails?( address(es)?)?|full names?|first names?|last names?|(display |person )?names?|logins?|login (names?|ids?)|user ids?|principals?)$/i;
// account columns: a table with one lists the accounts of the system (user administration), so its name and e-mail columns hold users
const ACCOUNT_COL = /^(user ?names?|logins?|login (names?|ids?)|user ids?|principals?)$/i;
// a screen's tables (header texts from the evidence's table items, and their header cells), and loose header buttons; once per screen
const LAYOUT = new WeakMap();
function layoutOf(s) {
  let L = LAYOUT.get(s); if (L) return L;
  const cells = s.items.filter(i => i.region === 'table' && i.rect && lab(i));
  const tables = s.items.filter(i => i.kind === 'table' && i.rect && lab(i)).map(t => {
    const heads = lab(t).split(' | ').map(z => z.replace(/…$/, '').trim()).filter(Boolean), mine = cells.filter(i => inRect(i.rect, t.rect));
    return { heads, cells: new Set(mine), hs: heads.map(h => mine.filter(i => lab(i) === h).sort((x, y) => x.rect.y - y.rect.y)[0]).filter(Boolean) }; });
  const loose = cells.filter(i => i.kind === 'button' && (PERSON_COL.test(lab(i)) || IDENTITY_COL.test(lab(i))));
  const any = re => tables.some(t => t.heads.some(h => re.test(h))) || loose.some(z => re.test(lab(z)));
  L = { tables, loose, identity: any(IDENTITY_COL), accounts: any(ACCOUNT_COL), persons: any(PERSON_COL) || any(IDENTITY_COL) }; LAYOUT.set(s, L); return L;
}
// the column header of a value: its table's header cell over it; else a loose header button above it; else the nearest header label above it
function headerOf(s, i) {
  const r = i.rect; if (!r) return '';
  const [cx] = center(r), T = layoutOf(s).tables.find(t => t.cells.has(i)), above = z => z !== i && z.rect && z.rect.y + z.rect.h <= r.y + 2;
  const over = z => cx >= z.rect.x - 40 && cx <= z.rect.x + Math.max(z.rect.w, 120) + 40;
  if (T && T.hs.length) { const h = T.hs.filter(z => above(z) && over(z)).sort((x, y) => Math.abs(center(x.rect)[0] - cx) - Math.abs(center(y.rect)[0] - cx))[0]; return h ? lab(h) : ''; }
  if (i.region === 'table') { const h = layoutOf(s).loose.filter(z => above(z) && over(z)).sort((x, y) => y.rect.y - x.rect.y)[0]; if (h) return lab(h); }
  const near = s.items.filter(z => above(z) && z.region === i.region && /^(heading|text|button|element)$/.test(z.kind) && lab(z) && r.y - (z.rect.y + z.rect.h) <= 60 && over(z)).sort((x, y) => y.rect.y - x.rect.y)[0];
  return near && (PERSON_COL.test(lab(near)) || IDENTITY_COL.test(lab(near))) ? lab(near) : '';
}

// ---- the recording's privacy level (L-192) ----
//   trusted    an established demo environment: the recorder, their organization and e-mail domains, and users in operational places
//   cautious   an unknown environment (the default of a new map): as trusted, and every business e-mail address is replaced by a
//              synthetic one of the same pattern (content/text.js), since nobody has said the business data is synthetic
//   extended   real, production or sensitive data (the user said so, or exposure() found credible evidence): as cautious, and the
//              values of name and e-mail columns count as people everywhere
//   (none)     a map written before L-192: exactly as before (legacy)
// An explicit level of the recording outweighs one inherited from its declared organization scope (D-P4).
const LEVELS = ['trusted', 'cautious', 'extended'];
const levelOf = map => (map && map.privacy && LEVELS.includes(map.privacy.level)) ? map.privacy.level : null;
// the recorder's e-mail domains (from the login addresses the map replaces); a public mail service is nobody's organization
const PUBLIC_MAIL = /^(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|mac|aol|proton|protonmail|pm|gmx|web|mail|yandex|zoho|qq|163|126|naver|hey)\.[a-z.]{2,}$/i;
const protectedDomains = ents => [...new Set((ents || []).filter(e => e.kind === 'e-mail' && /@/.test(e.from)).map(e => e.from.slice(e.from.lastIndexOf('@') + 1).toLowerCase()))]
  .filter(d => !PUBLIC_MAIL.test(d) && !/(^|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/.test(d));
const MAIL1 = /^[A-Z0-9._%+-]+@([A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,})$/i;
// operational place of an item: the user menu or a person column (facts), a person area, or a person column header of its own
const operational = (s, si, i, F) => !!(F.person.get(lab(i)) || []).find(x => x.si === si && x.id === i.id) || F.area.has(si + '#' + i.id) || PERSON_COL.test(headerOf(s, i));
// credible exposure of real people: several distinct addresses at the recorder's own domains outside operational places (the recorder's
// colleagues in business data). Business vocabulary (customer, patient, employee, contact) is never evidence. → { n, domains }
function exposure(ev, P, F = facts(ev)) {
  const doms = new Set(protectedDomains(P.ents).concat(((P.map || {}).privacy || {}).domains || [])), seen = new Set();
  if (!doms.size) return { n: 0, domains: 0 };
  ev.screens.forEach((s, si) => { for (const i of s.items) { const m = MAIL1.exec(lab(i)); if (!m) continue; const d = m[1].toLowerCase();
    if ([...doms].some(x => d === x || d.endsWith('.' + x)) && !operational(s, si, i, F)) seen.add(lab(i).toLowerCase()); } });
  return { n: seen.size, domains: doms.size };
}
const EXPOSURE_MIN = 5;

// People in operational places that the map does not replace (L-192). → { found, conflicts, unmatched }
//   found       [{ label, shape, form, why, header, steps, where }]: --fix maps them (replacing a synthetic demo user costs nothing)
//   conflicts   [{ label, form, why, header, steps }]: an item of a typed keep list names a person here (an error: remove it from keep)
//               and entries both mapped and kept by whole text
//   unmatched   keep texts (a list's items, else the whole text) that match no text on the screens (a typo protects nothing)
// Operational places: the header user menu, a person column (created/modified by, owner, steward, assignee, login …), a person label
// next to the value, and the identity columns (name, e-mail, user name) of a list that shows users: one with an account column (user
// name, login, user id), or one that shows the recorder or an address at the recorder's domain. An extended recording counts every identity column. Forms of a known person (initials, user names,
// short names) count wherever they appear. Nothing else is inspected: business records, column names and data stay as recorded.
function classify(ev, P, F = facts(ev)) {
  const out = new Map(), conflicts = new Map(), level = levelOf(P.map), wide = level === 'extended';
  const entries = (P.keep || []).map(T.keepEntry).filter(Boolean), whole = new Set(entries.map(e => e.text)), listed = new Map();
  entries.forEach((e, k) => { for (const t of e.items) if (!whole.has(t) && !listed.has(t)) listed.set(t, k + 1); });
  const seen = entries.length ? new Set() : null;
  // the recorder's own forms and domains: a list that shows one of them is a list of users
  const own = new Set(P.ents.filter(e => /^(person|e-mail|user name|initials)$/.test(e.kind || '')).map(e => e.from)), doms = protectedDomains(P.ents).concat(((P.map || {}).privacy || {}).domains || []);
  const anchored = new Map(), anchor = (s, si) => { if (!anchored.has(si)) anchored.set(si, layoutOf(s).identity && (layoutOf(s).accounts || s.items.some(z => { const l = lab(z); if (own.has(l)) return true; const m = MAIL1.exec(l); return !!m && doms.some(d => m[1].toLowerCase() === d || m[1].toLowerCase().endsWith('.' + d)); }))); return anchored.get(si); };
  const add = (l, shape, si, where, why, header) => {
    const into = listed.has(l) ? conflicts : out, e = into.get(l) || { label: l, shape, form: formOf(l), why: listed.has(l) ? 'named by the typed keep entry ' + listed.get(l) + ', but ' + why : why, header, steps: [], where: [] };
    for (const st of stepsOf(ev, si)) if (!e.steps.includes(st)) e.steps.push(st); e.where.push(where); into.set(l, e); };
  const derived = new Map(), derive = n => { for (const [sh, v] of formsOf(n)) derived.set(sh + ':' + (sh === 'user name' ? v.toLowerCase() : v), sh); };
  for (const e of P.ents) if (SHAPES[2][1].test(e.from)) derive(e.from);
  const scan = pass => ev.screens.forEach((s, si) => {
    const heads = new Set(s.items.filter(i => i.kind === 'table').flatMap(i => lab(i).split(' | ').map(z => z.trim())));
    const colHeads = new Set(s.items.filter(i => i.region === 'table' && i.kind === 'button').map(lab));
    for (const i of s.items) { const l = lab(i); if (seen && pass === 1 && l) seen.add(l); if (!l || whole.has(l) || P.clean(l) !== l) continue;   // kept on purpose, or replaced already
      const where = i.region + '/' + i.kind + ' #' + i.id;
      if (pass === 2) {   // a form of a known person, wherever it appears (avatar initials sit in the header and tables too)
        const sh = SHAPES.find(([, re]) => re.test(l)); if (!sh || !/^(text|button|link|value)$/.test(i.kind)) continue;
        if (!derived.has(sh[0] + ':' + (sh[0] === 'user name' ? l.toLowerCase() : l))) continue;
        if (sh[0] === 'initials' ? F.prod.has(l) && !F.chrome.has(l) : PERSON_COL.test(l) || isProduct(l, F, true)) continue;
        add(l, sh[0], si, where, 'it is a form of a person already found or mapped', ''); continue; }
      const ctx = F.person.get(l) && F.person.get(l).find(x => x.si === si && x.id === i.id), inArea = F.area.has(si + '#' + i.id);
      const cell = i.region === 'table' && /^(text|button|value|link)$/.test(i.kind) && !heads.has(l) && !colHeads.has(l);
      if (!ctx && !inArea && !(cell && layoutOf(s).persons)) continue;   // cheap: only values a person place can hold (a screen without person or identity columns is skipped)
      let sh = SHAPES.find(([n, re]) => n !== 'initials' && re.test(l));
      const hdr = headerOf(s, i), opCol = PERSON_COL.test(hdr), idCol = IDENTITY_COL.test(hdr);
      if (!sh && CAPS_NAME.test(l) && !UI_WORDS.test(l) && (opCol || (ctx && !hdr))) sh = ['person name'];   // an ALL-CAPS full name, only in an operational place
      if (!sh) continue;
      // the value's own header is the precise evidence: under another column, a nearby person header (facts' band) is not the value's
      const other = !!hdr && !opCol;
      const why = ctx && ctx.ctx === 'user menu' ? 'it is the signed-in user menu' : opCol ? 'it is under the person column "' + hdr + '"' : ctx && !other ? 'it is under a person column'
        : inArea && !other ? 'it is next to a person label' : cell && idCol && (wide || anchor(s, si)) ? 'it is in the "' + hdr + '" column of a list ' + (wide ? '(extended privacy)' : 'that shows users')
        : cell && !hdr && !wide && anchor(s, si) && SHAPES[0][1].test(l) ? 'it is a user name in a list that shows users' : null;
      if (!why) continue;
      if (!ctx && !opCol && F.chrome.has(l)) continue;   // product chrome (column header, breadcrumb, header label)
      if (!CAPS_NAME.test(l) && isProduct(l, F)) continue;   // never a product label
      add(l, sh[0], si, where, why, hdr);
      if (sh[0] === 'person name') derive(l); }
  });
  scan(1); scan(2);
  for (const e of P.ents) if (e.from && e.from !== e.to && whole.has(e.from) && !conflicts.has(e.from)) conflicts.set(e.from, { label: e.from, form: formOf(e.from), why: 'mapped and also kept (keep list): decide which', header: '', steps: [], where: [] });
  return { found: [...out.values()], conflicts: [...conflicts.values()], unmatched: seen ? entries.flatMap(e => e.items.length ? e.items : [e.text]).filter(t => !seen.has(t)).length : 0 };
}
const uncovered = (ev, P, F) => { const C = classify(ev, P, F); return [...C.found, ...C.conflicts]; };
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
  const out = new Map(), was = new Map(known.map(e => [e.from, e.to])), used = new Set(known.map(e => e.to)), no = new Set(keep.map(T.keepEntry).filter(Boolean).map(k => k.text));   // whole texts only: an item of a typed list never exempts the recorder's identity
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
// (privacy: the map's privacy setting; its e-mail rule applies there too, L-192)
function hidden(html, entities, privacy) {
  const ents = (entities || []).filter(e => e.match !== 'exact').sort((a, b) => b.from.length - a.from.length), mail = privacy && privacy.level ? T.emailRule(privacy) : null;
  const out = html.replace(/(\sdata-(?!capture-id)[\w-]+=")([^"]*)"/g, (x, a, v) => { let w = v; for (const e of ents) if (w.includes(e.from)) w = w.split(e.from).join(e.to); return a + w + '"'; });
  // a privacy level reaches every attribute value nobody sees (an input's name, an id, a data value): the same address always becomes the
  // same synthetic address, so fields that belong together still do (capture ids are never addresses)
  // (displayed attributes are the text engine's: personalize() replaced them already; a second pass would replace a synthetic address again)
  return mail ? out.replace(/(\s([\w:.-]+)=")([^"]*@[^"]*)"/g, (x, a, n, v) => T.TEXT_ATTRS.includes(n.toLowerCase()) ? x : a + v.replace(MAIL, mail) + '"') : out;
}

const mapOf = dir => readJSON(PATHS.internal(dir, 'private-map.json'));
// A Demo recording's sanitized copy: flow, inventory and screens with its private map applied (derived data in the cache,
// rewritten when the recording, the map or this code changes). The evidence, the author's pictures and the Reference Demo use it.
function sanitized(recDir) {
  const map = mapOf(recDir), I = PATHS.internal(recDir), src = path.join(I, 'previews');
  if (!map || (!(map.entities || []).length && !levelOf(map)) || !fs.existsSync(src)) return recDir;
  const out = PATHS.cache('clean-recordings', path.basename(recDir)), O = PATHS.internal(out), files = fs.readdirSync(src).filter(f => f.endsWith('.html'));
  const code = [__filename, require.resolve('./text.js')].map(f => fs.readFileSync(f)), json = ['flow.json', 'captures-manifest.json'];
  const stamp = sha256([JSON.stringify(map), ...code, ...json.map(f => fs.readFileSync(path.join(I, f))), ...files.map(f => f + sha256(fs.readFileSync(path.join(src, f))))].join('\n')), sf = path.join(O, 'stamp');
  if (fs.existsSync(sf) && fs.readFileSync(sf, 'utf8') === stamp) return out;
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(O, 'previews'), { recursive: true });
  const mail = levelOf(map) ? T.emailRule(map.privacy) : null, ents = [...(map.entities || [])].sort((a, b) => b.from.length - a.from.length);
  const plain = s => { const r = ents.reduce((r, e) => (e.match === 'exact' ? (r === e.from ? e.to : r) : r.split(e.from).join(e.to)), s); return mail ? r.replace(MAIL, mail) : r; };
  for (const f of json) fs.writeFileSync(path.join(O, f), JSON.stringify(JSON.parse(fs.readFileSync(path.join(I, f), 'utf8')), (k, v) => (typeof v === 'string' && !/(^|_)(id|key|fingerprint|sha\d*)$/.test(k) ? plain(v) : v), 1));
  // targeted: only the map's own values; other e-mail addresses are captured data and stay (AUTHORING-21), unless the recording has a
  // privacy level (L-192: its e-mail rule applies, content/text.js). The screens stay packed
  // (T.readPacked, as customer demos do: stylesheets and embedded files are never personalized) and read their parts from the recording's store.
  for (const f of files) { const c = T.readPacked(path.join(src, f), { baseline: false }), n = f.slice(0, -5); T.writeCapture(path.join(O, 'previews', f), c.page, c.head + hidden(T.personalize(c.html, T.compile(levelOf(map) ? map : { ...map, email: false }, n), n).html, map.entities, map.privacy)); }
  const pj = readJSON(path.join(I, 'parts.json')); require('../platform/store.js').linkPreviews(path.join(O, 'previews'), [I, ...((pj && pj.dirs) || []).map(d => path.resolve(I, d))]);
  if (fs.existsSync(path.join(recDir, 'chapters.json'))) fs.copyFileSync(path.join(recDir, 'chapters.json'), path.join(out, 'chapters.json'));
  fs.copyFileSync(path.join(I, 'private-map.json'), path.join(O, 'private-map.json')); fs.writeFileSync(sf, stamp);
  return out;
}

// ---- setting a recording's privacy level (L-192) ----
// a recording's private map file (guide recordings: catalog/private-map.json; demo recordings: _internal/private-map.json)
const recordingMapFile = rec => { const g = PATHS.recordings('guides', rec); if (fs.existsSync(g)) return PATHS.internal(g, 'catalog', 'private-map.json'); const d = PATHS.recordings('demos', rec); return fs.existsSync(d) ? PATHS.internal(d, 'private-map.json') : null; };
const salt = () => require('crypto').randomBytes(8).toString('hex');
// The level of a new map, without a question: the level another recording of the same DECLARED organization scope holds by the user's
// decision (its salt too, so one address keeps one synthetic address across those recordings; D-P4: a shared host is no evidence);
// otherwise credible exposure → extended; otherwise cautious (an unknown environment: business e-mail addresses are replaced).
function initialPrivacy(rec, ents, ex) {
  const at = new Date().toISOString().slice(0, 10), ID = require('./identity.js');
  for (const r of ID.sameScope(rec)) { const f = recordingMapFile(r), m = f && readJSON(f); if (levelOf(m) && m.privacy.source === 'user' && !(ex && ex.n >= EXPOSURE_MIN && m.privacy.level !== 'extended'))
    return { level: m.privacy.level, source: 'scope', why: 'inherited from ' + r + ' (organization scope ' + ID.scopeOf(rec) + ')', salt: m.privacy.salt || salt(), at }; }
  if (ex && ex.n >= EXPOSURE_MIN) return { level: 'extended', source: 'exposure', why: ex.n + ' addresses at the recorder\'s own domain outside operational places', salt: salt(), at };
  return { level: 'cautious', source: 'default', why: 'an unknown environment: business e-mail addresses are replaced until the user says the data is synthetic', salt: salt(), at };
}
// The user's explicit decision for one recording (it outweighs an inherited level and the exposure signal). → the map written
function setLevel(rec, level, statement) {
  if (!LEVELS.includes(level)) throw new Error('privacy level: ' + LEVELS.join(' | '));
  if (!String(statement || '').trim()) throw new Error('--statement "<the user\'s words>" is required: the level is the user\'s decision');
  const f = recordingMapFile(rec); if (!f) throw new Error('no recording ' + rec);
  const m = readJSON(f) || { schema_name: 'content-map', schema_version: '1', entities: [] }, old = m.privacy || {};
  m.privacy = { level, source: 'user', statement: String(statement).trim(), salt: old.salt || salt(), at: new Date().toISOString().slice(0, 10) };
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(m, null, 2) + '\n');
  return { file: f, map: m };
}

// What a built demo or guide must not show: the private values of its own map and of the references it was made from
function survivors(dir) {
  const from = [dir], pins = (readJSON(PATHS.internal(dir, 'compose', 'pins.json')) || {}).pins || [];
  for (const p of pins) if (p.reference) from.push(PATHS.resolveStored(p.reference));   // a composed guide: its references' maps
  const vals = [...new Set(from.flatMap(d => ((mapOf(d) || {}).entities || []).filter(e => e.match !== 'exact' && e.from !== e.to && e.from.length > 4).map(e => e.from)))];
  // an address at the recorder's own e-mail domains (maps with a privacy level, L-192) is replaced on every screen: never in a built page
  const doms = [...new Set(from.flatMap(d => { const m = mapOf(d) || {}; return levelOf(m) ? [...protectedDomains(m.entities), ...((m.privacy || {}).domains || [])] : []; }))];
  if (!vals.length && !doms.length) return [];
  const domRe = d => '[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\\.)*' + d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9.-])';
  const re = new RegExp([...vals.sort((a, b) => b.length - a.length).map(T.bounded), ...doms.map(domRe)].join('|'), 'u'), out = [];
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

module.exports = { SHAPES, PERSON_COL, IDENTITY_COL, UI_WORDS, LEVELS, EXPOSURE_MIN, personShaped, facts, isProduct, stepsOf, formsOf, classify, uncovered, levelOf, protectedDomains, exposure, initialPrivacy, setLevel, recordingMapFile, POOL, detect, hidden, mapOf, sanitized, survivors };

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
