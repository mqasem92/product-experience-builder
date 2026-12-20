'use strict';
const PATHS = require('../platform/paths.js');
// Captured-content personalization (M06): scoped text replacement in serialized capture HTML.
// Only text nodes and a few text attributes change; markup, styles, scripts, capture ids, classes and
// product controls stay as captured. Matching is by whole words (or whole text for "exact"), longest
// entity first, never inside <style>/<script>, and every occurrence is reported for review.

const fs = require('fs');
const zlib = require('zlib');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'param']);
const RAW = new Set(['style', 'script']);
// every attribute that holds displayed or announced text (tooltips, field values, option labels, accessible names)
const TEXT_ATTRS = ['title', 'aria-label', 'placeholder', 'alt', 'value', 'label', 'aria-valuetext', 'aria-placeholder'];
const TOKEN = /<!--[\s\S]*?-->|<![^>]*>|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|[^<]+|</g;

const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|#39);/gi, (m, e) => {
  const k = e.toLowerCase();
  if (k[0] === '#') return String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[k];
});
const encText = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const encAttr = s => encText(s).replace(/"/g, '&quot;');
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, EMAILS = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const esc = require('../platform/util.js').reEscape;
// whole-word pattern of a value: a boundary only on a side where the value starts or ends with a letter or digit, so a
// value ending in punctuation still matches in run-together text ("requirements.Customer … growth.Effective"; F1)
const WORDCH = /[\p{L}\p{N}_]/u;
// the product's own action labels around an asset name (tabs, chips, buttons), and technical names (F1)
const UI_VERB = /^((?:Close|Remove|Delete|Open|Edit|Expand|Collapse|Select|Deselect|Clear|View) )(.+)$/;
const TECHNAME = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$|^[A-Z][A-Z0-9]{3,}$/;
// a long value shown truncated by the product (a description in a list or card: "One row per … from DW_BENEF"): the
// display is the value's start, at least 24 characters, optionally with an ellipsis (F1)
const TRUNC_MIN = 24, LONG = 40;
const truncCore = t => t.replace(/\s*(…|\.\.\.)$/, '');
const truncOf = (v, t) => v.length >= LONG && t !== v && truncCore(t).length >= TRUNC_MIN && truncCore(t).length < v.length && v.startsWith(truncCore(t));
// the start of a translated long value: as long as the shown start; when the shown start ends a sentence ("… assistants."), the same
// number of whole sentences of the translation (a translated sentence is rarely as long as the original)
const SENT = /[.!?](?=\s|$|\p{Lu})/gu;
function truncTo(to, k) {
  if (/[.!?]$/.test(k)) { const n = (k.match(SENT) || []).length; let m, i = 0; SENT.lastIndex = 0; while ((m = SENT.exec(to))) if (++i === n) return to.slice(0, m.index + 1); }
  return to.slice(0, k.length).trimEnd();
}
const bounded = s => (WORDCH.test(s[0]) ? '(?<![\\p{L}\\p{N}_])' : '') + esc(s) + (WORDCH.test(s[s.length - 1]) ? '(?![\\p{L}\\p{N}_])' : '');

// Capture preview file <-> HTML
// a skeleton preview (packed screen store, factory/platform/store.js) is expanded: callers always get the recorded HTML
function readCapture(file) { return require('../platform/store.js').readScreen(file); }
function writeCapture(file, page, html) {
  const data = zlib.gzipSync(Buffer.from(html, 'utf8'), { level: 9 }).toString('base64');
  fs.writeFileSync(file, page.replace(/const DATA = "[^"]+"/, () => 'const DATA = "' + data + '"'));
}

// The same screen with its stylesheets and embedded files left packed (about 18 times smaller): { page, head, html }. Every text function
// here gives the same result on it, because they never read or change what is packed. Write it back as head + html (writeCapture).
// baseline: a reference's baseline content is applied, as readBaseline does
function readPacked(file, { baseline = true } = {}) {
  const ST = require('../platform/store.js'), path = require('path'), s = ST.skeletonOf(file), head = ST.isSkeleton(s.html) ? ST.HEAD : '', html = s.html.slice(head.length);
  ST.forPreviews(path.dirname(file));
  return { page: s.page, head, html: baseline ? baselineHtml(baselineMap(path.dirname(path.dirname(path.dirname(file)))), html, path.basename(file, '.html')) : html };
}

// Walk the HTML: onText(text, ctx) and onAttr(name, value, ctx) may return a replacement string.
// ctx.id = nearest enclosing data-capture-id; ctx.ids = all enclosing capture ids (innermost last).
function walk(html, onText, onAttr) {
  const out = [], stack = [];
  let lower = null; const lc = () => lower || (lower = html.toLowerCase());   // once per walk, not per raw tag
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(html))) {
    const tok = m[0];
    if (m[2]) {                                   // start tag
      const tag = m[2].toLowerCase();
      let attrs = m[3] || '';
      const idm = attrs.match(/\sdata-capture-id="([^"]*)"/);
      const ids = stack.map(s => s.id).filter(Boolean);
      const ctx = { id: idm ? idm[1] : ids[ids.length - 1] || null, ids: idm ? [...ids, idm[1]] : ids, tag, own: !!idm };
      if (onAttr) attrs = attrs.replace(/(\s)([\w:-]+)="([^"]*)"/g, (a, sp, name, val) => {
        if (!TEXT_ATTRS.includes(name.toLowerCase())) return a;
        const r = onAttr(name.toLowerCase(), decode(val), ctx);
        return r === undefined || r === null ? a : sp + name + '="' + encAttr(r) + '"';
      });
      out.push('<' + m[2] + attrs + '>');
      if (RAW.has(tag)) {                          // copy raw content verbatim
        const end = lc().indexOf('</' + tag, TOKEN.lastIndex);
        const stop = end < 0 ? html.length : end;
        out.push(html.slice(TOKEN.lastIndex, stop));
        TOKEN.lastIndex = stop;
        continue;
      }
      if (!VOID.has(tag) && !/\/\s*$/.test(attrs)) stack.push({ tag, id: idm ? idm[1] : null });
    } else if (m[1]) {                            // end tag
      const tag = m[1].toLowerCase();
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
      out.push(tok);
    } else if (tok[0] !== '<' && onText) {        // text
      const ids = stack.map(s => s.id).filter(Boolean);
      const t = decode(tok);
      const r = /\S/.test(t) ? onText(t, { id: ids[ids.length - 1] || null, ids, tag: stack[stack.length - 1]?.tag }) : undefined;
      out.push(r === undefined || r === null ? tok : encText(r));
    } else out.push(tok);
  }
  return out.join('');
}

// Distinct visible strings of one capture (for the AI's personalization pack)
function strings(html, max = 160) {
  const seen = new Map();
  const add = (s, kind, id) => { const t = s.replace(/\s+/g, ' ').trim(); if (t.length < 2 || t.length > max || !/[\p{L}]/u.test(t)) return; const e = seen.get(t) || { text: t, count: 0, kinds: new Set(), ids: new Set() }; e.count++; e.kinds.add(kind); if (id && e.ids.size < 4) e.ids.add(id); seen.set(t, e); };
  walk(html, (t, c) => { if (c.tag !== 'title') add(t, 'text', c.id); }, (n, v, c) => { add(v, n, c.id); });
  return [...seen.values()];
}

// Compile a content map for one screen. Entities: { from, to, match: "words"|"exact", screens?: [node_key], except?: [capture id] }.
// Element texts: { node_key, id, to } replace the single text of one captured element, or the value of a field
// (<input value>, a <textarea> or a custom element with a value attribute and no text). A tooltip or value attribute
// inside the element that shows the same original text is replaced with it (the same displayed value).
// { node_key, id, texts: ["…", …] } instead of "to": replaces the element's non-blank text nodes in document order, one for one
// (the count must equal the element's); only text values change, never structure, attributes or whitespace-only nodes.
function compile(map, node) {
  const ents = (map.entities || []).filter(e => e.from && e.to !== undefined && (!e.screens || e.screens.includes(node))).sort((a, b) => b.from.length - a.from.length);
  const exact = new Map(ents.filter(e => e.match === 'exact').map(e => [e.from, e]));
  const words = ents.filter(e => e.match !== 'exact');
  const re = words.length ? new RegExp(words.map(e => bounded(e.from)).join('|'), 'gu') : null;
  const byFrom = new Map(words.map(e => [e.from, e]));
  const longExact = new Map(); for (const e of exact.values()) if (e.from.length >= LONG) { const k = e.from.slice(0, TRUNC_MIN); (longExact.get(k) || longExact.set(k, []).get(k)).push(e); }
  const tech = [...exact.keys()].filter(f => TECHNAME.test(f));
  const techRe = tech.length ? new RegExp(tech.sort((a, b) => b.length - a.length).map(f => '(?<![\\p{L}\\p{N}_])' + esc(f) + '(?![\\p{L}\\p{N}_])').join('|'), 'gu') : null;
  const elements = new Map((map.elements || []).filter(e => e.node_key === node).map(e => [String(e.id).replace(/^#/, ''), e]));
  return { exact, re, byFrom, techRe, longExact, elements, email: emailOf(map) };
}
// The e-mail rule of a map (L-192):
//   a private map with a privacy level   per address (emailRule): the recorder's domains always, every business address in an unknown or
//                                        sensitive recording (cautious, extended); a trusted demo environment keeps its business addresses
//   email false                          none: only the map's own entries (new business maps are written so: business addresses stay)
//   email "<address>"                    every address becomes it
//   no field                             a map written before L-192: every address becomes demo.user@example.com, as it always did
//                                        (approved content keeps its screens and its bound values)
const LEGACY_EMAIL = 'demo.user@example.com';
const emailOf = map => map.privacy && map.privacy.level ? emailRule(map.privacy) : map.email === false ? null : map.email || LEGACY_EMAIL;
// reserved for documentation and tests (RFC 2606, RFC 6761): never anybody's address, always kept
const RESERVED_MAIL = /@(?:[\w-]+\.)*(?:example\.(?:com|org|net)|example|test|invalid|localhost)$/i;
function emailRule(p) {
  const doms = new Set((p.domains || []).map(d => String(d).toLowerCase())), all = p.level === 'cautious' || p.level === 'extended';
  return addr => { const d = addr.slice(addr.lastIndexOf('@') + 1).toLowerCase();
    return RESERVED_MAIL.test(addr) || !(all || doms.has(d) || [...doms].some(x => d.endsWith('.' + x))) ? addr : pseudoMail(addr, p.salt || ''); };
}
// A synthetic address of the same pattern: letters stay letters (case kept, pronounceable), digits stay digits, separators and the
// top-level domain stay. The same address always gives the same result (within one salt), different addresses differ, and every
// address of one domain shares one synthetic domain: distinct values, repeats, frequencies, patterns and lengths stay true.
function pseudoMail(addr, salt) {
  const at = addr.lastIndexOf('@'), local = addr.slice(0, at), dom = addr.slice(at + 1), dot = dom.lastIndexOf('.');
  return pseudoPart(local, salt + '|' + addr.toLowerCase()) + '@' + pseudoPart(dom.slice(0, dot), salt + '|@' + dom.toLowerCase()) + dom.slice(dot);
}
const CONS = 'bcdfghjklmnprstvz', VOW = 'aeiou';
function pseudoPart(s, seed) {
  let h = require('crypto').createHash('sha256').update(seed).digest(), k = 0, out = '', v = false;
  const next = () => { if (k >= h.length) { h = require('crypto').createHash('sha256').update(h).digest(); k = 0; } return h[k++]; };
  for (const ch of s) {
    if (/\p{L}/u.test(ch)) { const c = v ? VOW[next() % VOW.length] : CONS[next() % CONS.length]; v = !v; out += ch === ch.toUpperCase() && ch !== ch.toLowerCase() ? c.toUpperCase() : c; }
    else if (/\d/.test(ch)) { out += String(next() % 10); v = false; }
    else { out += ch; v = false; }
  }
  return out;
}

// Apply a compiled map to one capture's HTML. Returns { html, hits: [{entity|element, id, where, before, after}] , problems }
// opts.collect: also return finals, the distinct [text, capture id] of every text and attribute value as the personalized screen shows them;
// opts.scan: a RegExp looked for in the whole personalized HTML (attributes nobody sees included): match = its first match
function personalize(html, cm, node, opts = {}) {
  const hits = [], problems = [];
  // element texts: the element must hold exactly one non-blank text
  const elemTexts = new Map(), elemOrig = new Map(), elemValue = new Map(), seenIn = new Map();
  if (cm.elements.size) walk(html, (t, c) => { for (const id of c.ids) if (cm.elements.has(id)) { elemTexts.set(id, (elemTexts.get(id) || 0) + 1); elemOrig.set(id, t.trim()); } },
    (n, v, c) => { if (n === 'value' && c.own && cm.elements.has(c.id) && v.trim()) elemValue.set(c.id, v.trim()); });
  for (const [id] of cm.elements) if (!elemTexts.get(id) && elemValue.has(id)) { elemTexts.set(id, 1); elemOrig.set(id, elemValue.get(id)); elemValue.set(id, 'field'); }
  for (const [id, e] of cm.elements) {
    const n = elemTexts.get(id) || 0;
    if (e.texts !== undefined) {
      if (e.to !== undefined) problems.push('element #' + id + ' on ' + node + ': use "to" (one text) or "texts" (several), not both');
      else if (!Array.isArray(e.texts) || e.texts.some(x => typeof x !== 'string' || !x.trim())) problems.push('element #' + id + ' on ' + node + ': "texts" must be a list of non-empty texts');
      else if (n !== e.texts.length) problems.push('element #' + id + ' on ' + node + ': "texts" has ' + e.texts.length + ' entr' + (e.texts.length === 1 ? 'y' : 'ies') + ' but the element holds ' + n + ' non-blank text node(s); list one text per text node, in document order (customer find, the screen file of the pack)');
      continue;
    }
    if (n !== 1) problems.push('element #' + id + ' on ' + node + (n ? ' holds ' + n + ' separate texts (structured content): use entities instead' : ' not found or has no text'));
  }
  const doneElem = new Set();
  const swap = (t, c, where) => {
    const lead = t.match(/^\s*/)[0], trail = t.match(/\s*$/)[0], core = t.trim();
    const slot = new Map();   // position of this text among the non-blank texts of each several-text element around it
    if (where === 'text') for (const id of c.ids) if (cm.elements.get(id)?.texts !== undefined) { slot.set(id, seenIn.get(id) || 0); seenIn.set(id, (seenIn.get(id) || 0) + 1); }
    if (where === 'text') for (const id of c.ids.slice().reverse()) {
      const e = cm.elements.get(id);
      if (e && e.texts !== undefined) {
        if (e.to === undefined && Array.isArray(e.texts) && elemTexts.get(id) === e.texts.length && typeof e.texts[slot.get(id)] === 'string' && e.texts[slot.get(id)].trim()) { const to = e.texts[slot.get(id)].trim(); hits.push({ element: id, id: c.id, where, before: core, after: to }); return lead + to + trail; }
        continue;
      }
      if (e && elemTexts.get(id) === 1 && elemValue.get(id) !== 'field' && !doneElem.has(id)) { doneElem.add(id); hits.push({ element: id, id, where, before: core, after: e.to }); return lead + e.to + trail; }
    }
    // the same displayed value in an attribute of the element: its field value, or a tooltip repeating its text
    if (where !== 'text' && core) for (const id of c.ids.slice().reverse()) {
      const e = cm.elements.get(id);
      if (!e || e.texts !== undefined || elemTexts.get(id) !== 1 || core !== elemOrig.get(id)) continue;
      if (elemValue.get(id) === 'field' ? where === 'value' && c.own && c.id === id && !doneElem.has(id) && doneElem.add(id) : /^(title|value|aria-valuetext)$/.test(where)) { hits.push({ element: id, id, where, before: core, after: e.to }); return lead + e.to + trail; }
    }
    const ex = cm.exact.get(core);
    if (ex && !(ex.except || []).some(x => c.ids.includes(String(x)))) { hits.push({ entity: ex.from, id: c.id, where, before: core, after: ex.to }); return lead + ex.to + trail; }
    // F1: an exact value also behind a UI verb of the product's own labels ("Close Customers", "Remove Agent"), and a
    // technical name (DW_CLAIMS, CUSTOMERS) as a token of a technical string (a catalog path "…/GPTS/DW_CLAIMS~com…")
    if (core.length >= TRUNC_MIN) { const cands = cm.longExact.get(core.slice(0, TRUNC_MIN)) || [], et = cands.find(e => truncOf(e.from, core));
      if (et && !(et.except || []).some(x => c.ids.includes(String(x)))) { const k = truncCore(core), to = truncTo(et.to, k) + core.slice(k.length); hits.push({ entity: et.from, id: c.id, where, before: core.slice(0, 90), after: to.slice(0, 90) }); return lead + to + trail; } }
    const verb = core.match(UI_VERB), exv = verb && cm.exact.get(verb[2]);
    if (exv && !(exv.except || []).some(x => c.ids.includes(String(x)))) { hits.push({ entity: exv.from, id: c.id, where, before: core, after: verb[1] + exv.to }); return lead + verb[1] + exv.to + trail; }
    const used = []; let r = t;
    if (cm.re) r = t.replace(cm.re, (m0) => {
      const e = cm.byFrom.get(m0);
      if (!e || (e.except || []).some(x => c.ids.includes(String(x)))) return m0;
      used.push(e.from);
      return e.to;
    });
    // technical names as tokens of a technical string (a catalog path), after whole values and words: a sentence that
    // contains a table name is replaced as a whole first (F1)
    if (cm.techRe && /[/~:]/.test(r)) r = r.replace(cm.techRe, m0 => { const e = cm.exact.get(m0); if (!e || (e.except || []).some(x => c.ids.includes(String(x)))) return m0; used.push(e.from); return e.to; });
    if (!used.length) return undefined;
    const cut = v => (v.length > 90 ? v.slice(0, 90) + '…' : v);
    for (const f of used) hits.push({ entity: f, id: c.id, where, before: cut(core), after: cut(r.trim()) });
    return r;
  };
  // E-mail addresses (e.g. the capturing account in a login field) never reach a customer demo
  const mail = (t, c, where) => {
    const r = swap(t, c, where), v = r === undefined ? t : r;
    if (!cm.email || !EMAIL.test(v)) return r;
    const out = v.replace(EMAILS, m0 => { const to = typeof cm.email === 'function' ? cm.email(m0) : cm.email; if (to === m0) return m0; hits.push({ email: true, id: c.id, where, before: '[e-mail address]', after: typeof cm.email === 'function' ? '[synthetic address]' : to }); return to; });
    return out === v ? r : out;
  };
  const fin = opts.collect ? new Map() : null, note = (v, id) => { if (!/\S/.test(v)) return; const k = (id || '') + '\u0000' + v; if (!fin.has(k)) fin.set(k, [v, id || null]); };
  const out = walk(html, (t, c) => { const r = mail(t, c, 'text'); if (fin) note(r === undefined ? t : r, c.id); return r; }, (n, v, c) => { const r = mail(v, c, n); if (fin) note(r === undefined ? v : r, c.id); return r; });
  const m = opts.scan && opts.scan.exec(out);
  return { html: out, hits, problems, ...(fin ? { finals: [...fin.values()] } : {}), ...(opts.scan ? { match: m ? m[0] : null } : {}) };
}

// Plain-text replacement with the same rules (narration, knowledge, labels)
function personalizeText(s, map) {
  if (!s) return s;
  const cm = compile({ entities: (map.entities || []).filter(e => !e.screens) }, null);
  let t = cm.exact.get(String(s).trim()) ? cm.exact.get(String(s).trim()).to : String(s);
  return cm.re ? t.replace(cm.re, m0 => (cm.byFrom.get(m0) ? cm.byFrom.get(m0).to : m0)) : t;
}

// Values a user entered or selected in the captured state: search queries, form fields, selected options.
// They must stay consistent with the personalized results they produced.
const SKIP_TYPES = /^(hidden|password|checkbox|radio|submit|button|reset|range|color|file|image)$/i;
function entered(html) {
  const out = [];
  const attr = (tag, n) => { const m = tag.match(new RegExp('\\s' + n + '="([^"]*)"', 'i')); return m ? decode(m[1]) : null; };
  // a search box: named or described as a search (label, test id, placeholder "search terms", role searchbox)
  const searchy = (tag, field) => /search/i.test(field + ' ' + (attr(tag, 'data-testid') || '') + ' ' + (attr(tag, 'placeholder') || '') + ' ' + (attr(tag, 'role') || '')) && !/type|zoom|level/i.test(field);
  for (const m of html.matchAll(/<input\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const t = m[0], v = attr(t, 'value'), type = attr(t, 'type') || 'text';
    if (!v || !v.trim() || SKIP_TYPES.test(type)) continue;
    const field = attr(t, 'aria-label') || attr(t, 'placeholder') || attr(t, 'name') || '';
    out.push({ kind: searchy(t, field) ? 'search query' : 'input', value: v.trim(), field, id: attr(t, 'data-capture-id') });
  }
  for (const m of html.matchAll(/<textarea\b([^>]*)>([^<]*)<\/textarea>/gi)) if (decode(m[2]).trim()) { const field = attr(m[1], 'aria-label') || attr(m[1], 'placeholder') || ''; out.push({ kind: searchy(m[1], field) ? 'search query' : 'text area', value: decode(m[2]).trim(), field, id: attr(m[1], 'data-capture-id') }); }
  for (const m of html.matchAll(/<option\b([^>]*\sselected(?:="[^"]*")?[^>]*)>([^<]*)<\/option>/gi)) if (decode(m[2]).trim()) out.push({ kind: 'selected option', value: decode(m[2]).trim(), field: '', id: attr(m[1], 'data-capture-id') });
  return out;
}

// Data images that do not fit the customer scenario never get a substitute picture. Two product-safe states:
// 1. emptied: the product's own empty state, when the capture's stylesheet styles the page without the image's
//    container (`:not(:has(#header-image))`, `.x:empty`) and that container holds only the image: it is removed.
// 2. cleared: otherwise the picture is hidden in place (visibility:hidden on the <img>). Its box stays, so the
//    surrounding content and the layout do not move.
// rules: [{ alt?: original alt text, id?: capture id of the <img> }]. Returns { html, emptied, cleared }.
// opts.inPlace: never remove a container, clear every matched picture in place (opts.reason says why)
function emptyImages(html, rules, opts = {}) {
  const emptied = [], cleared = [];
  if (!rules || !rules.length) return { html, emptied, cleared };
  const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1].replace(/\u0000([A-Za-z0-9_-]{16})\u0000/g, (x, h) => require('../platform/parts.js').part(h))).join('\n');   // a packed screen's stylesheets are read too
  const tokens = new Set();
  for (const m of css.matchAll(/:not\(\s*:has\(([^()]*)\)\s*\)/g)) for (const t of m[1].matchAll(/[#.][\w-]+/g)) tokens.add(t[0]);
  for (const m of css.matchAll(/([#.][\w-]+):empty\b/g)) tokens.add(m[1]);
  const attr = (a, n) => { const m = a.match(new RegExp('\\s' + n + '="([^"]*)"', 'i')); return m ? decode(m[1]) : null; };
  const supported = a => { const id = attr(a, 'id'), cls = (attr(a, 'class') || '').split(/\s+/).filter(Boolean); return (id && tokens.has('#' + id)) || cls.some(c => tokens.has('.' + c)); };
  // hide the picture in place: same element, same box
  const clearTag = t => (/\sstyle="/i.test(t) ? t.replace(/(\sstyle=")([^"]*)"/i, (x, p, v) => p + v.replace(/;?\s*$/, '') + (v.trim() ? ';' : '') + 'visibility:hidden!important"') : t.replace(/^<img\b/i, '<img style="visibility:hidden!important"')).replace(/^<img\b/i, '<img aria-hidden="true" data-demo-image="cleared"');
  const edits = [], stack = [];
  let lower = null; const lc = () => lower || (lower = html.toLowerCase());   // once per call, not per raw tag
  const clear = (x, why) => { edits.push([x.s, x.e, clearTag(x.tok)]); cleared.push({ alt: x.alt, id: x.id, reason: why }); };
  let m, open = null;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(html))) {
    if (m[2]) {
      const tag = m[2].toLowerCase(), a = m[3] || '';
      if (RAW.has(tag)) { const end = lc().indexOf('</' + tag, TOKEN.lastIndex); TOKEN.lastIndex = end < 0 ? html.length : end; continue; }
      if (tag === 'img' && !open) {
        const alt = attr(a, 'alt') || '', cid = attr(a, 'data-capture-id');
        const rule = rules.find(r => (r.id && String(r.id).replace(/^#/, '') === cid) || (r.alt && r.alt === alt));
        if (rule) {
          const x = { s: m.index, e: m.index + m[0].length, tok: m[0], alt, id: cid };
          const box = !opts.inPlace && [...stack].reverse().slice(0, 4).find(s => supported(s.attrs));
          if (box) { open = box; box.cut = { ...x, container: attr(box.attrs, 'id') ? '#' + attr(box.attrs, 'id') : '.' + (attr(box.attrs, 'class') || '').split(/\s+/)[0] }; }
          else clear(x, opts.inPlace ? opts.reason : 'no empty state of the product for this image');
        }
      }
      if (!VOID.has(tag) && !/\/\s*$/.test(a)) stack.push({ tag, start: m.index, attrs: a });
    } else if (m[1]) {
      const tag = m[1].toLowerCase();
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === tag) {
        for (let j = stack.length - 1; j >= i; j--) if (stack[j].cut) {
          const c = stack[j].cut;
          const inner = html.slice(stack[j].start, TOKEN.lastIndex).replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, '');
          // the empty state removes only the image's own container, never other content with it
          if (/\S/.test(decode(inner))) clear(c, 'the product\'s empty-state container also holds other content');
          else { edits.push([stack[j].start, TOKEN.lastIndex, '']); emptied.push({ alt: c.alt, id: c.id, container: c.container }); }
          if (stack[j] === open) open = null;
        }
        stack.length = i; break;
      }
    }
  }
  let out = html;
  for (const [a, b, r] of edits.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + r + out.slice(b);
  return { html: out, emptied, cleared };
}

// Baseline content (optional): <reference>/_internal/content-map.json cleans or enriches the captured sample content.
// Same engine as customer personalization (optional "asset"/"keep" fields are ignored). No map: nothing changes.
function baselineMap(refDir) {
  const f = PATHS.internal(refDir, 'content-map.json');
  if (fs.existsSync(PATHS.internal(refDir, 'source.json'))) return null;   // a Guide Reference: its content-map is the guide's own, applied by the guide build
  try { return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; } catch (e) { throw new Error('baseline content-map.json is not valid JSON: ' + f); }
}
// targeted: a reference keeps its captured e-mail addresses except those its map names (a customer demo still replaces all)
const baselineHtml = (map, html, node) => map ? personalize(html, compile({ email: false, ...map }, node), node).html : html;
// readCapture of a reference preview with the baseline applied
function readBaseline(file) {
  const c = readCapture(file), path = require('path'), map = baselineMap(path.dirname(path.dirname(path.dirname(file))));
  return map ? { page: c.page, html: baselineHtml(map, c.html, path.basename(file, '.html')) } : c;
}

// The shape of the data-image decisions of a content map (content-map "images", PERSONALIZATION-9, L-140): an entry that can never apply is an error
// the author sees at once, not a notice among many. "empty" blanks the picture; "keep" shows it as captured and says why; "screens" is a non-empty list or absent.
function imageRuleErrors(images) {
  return (images || []).flatMap((r, i) => { const w = 'content-map images[' + (i + 1) + ']' + (r && (r.alt || r.id) ? ' (' + (r.alt || '#' + r.id) + ')' : ''), out = [];
    if (!r || (!r.alt && !r.id)) out.push(w + ': "alt" (the recorded alternative text) or "id" is required');
    else if (!/^(empty|keep)$/.test(r.state)) out.push(w + ': "state" is "empty" (blank the picture) or "keep" (show it as captured, with a "reason")');
    else if (r.state === 'keep' && !String(r.reason || '').trim()) out.push(w + ': a picture kept as captured needs a "reason" (why it fits the scenario)');
    if (r && r.screens !== undefined && (!Array.isArray(r.screens) || !r.screens.length)) out.push(w + ': "screens" lists the screens it applies to, or is left out for all (an empty list applies to none)');
    return out; });
}
// A keep entry (a string, or { text, … }) as every reader reads it (L-191): its whole text, and, when it is a typed list of short
// items ("mrn, patient_id; blood_type": items of at most 4 words, separated by commas, semicolons or line breaks, not a sentence),
// each item. One rule for the private map, business worlds, content maps and guide contexts. What an item may protect is the
// reader's decision: content readers keep it as recorded; the private-data check never lets a list item exempt a value that
// shows person evidence (content/privacy.js). → { text, items } or null
function keepEntry(k) {
  const t = String((k && typeof k === 'object' ? k.text : k) ?? '').trim(); if (!t) return null;
  const parts = t.split(/\s*[,;\n]\s*/).filter(Boolean);
  return { text: t, items: parts.length > 1 && !/[.!?]$/.test(t) && parts.every(p => p.split(/\s+/).length <= 4) ? parts : [] };
}
const keepTexts = k => { const e = keepEntry(k); return e ? [e.text, ...e.items] : []; };
module.exports = { TEXT_ATTRS, LEGACY_EMAIL, emailOf, emailRule, pseudoMail, keepEntry, keepTexts, imageRuleErrors, bounded, truncOf, truncCore, baselineMap, baselineHtml, readBaseline, readPacked, entered, readCapture, writeCapture, walk, strings, compile, personalize, personalizeText, decode, emptyImages };
