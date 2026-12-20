'use strict';
/**
 * Product Experience Builder: which products (or platforms) and services a recording shows (docs/contracts/ecosystems.md).
 * Detected from the recorded web addresses and page titles, confirmed by the user, and kept once, with the recording:
 *
 *   <recording>/_internal/classification.json
 *     { schema_name: "product-classification", schema_version: "1", products: [{ id, services: [] }], confirmed_at }
 *
 * Product ids are ecosystem ids of the registry (platform/ecosystems.js); services are optional, metadata only. Everything made
 * from the recording derives its products from this file and its own screens (library/library.js productsOf).
 *
 *   detect(captures)          { products: [{ id, title, screens, services: [{ id, title, screens }] }], unknown: [{ n, name, id, screens, hosts }] }
 *                             captures: [{ original_url, source_name }]. unknown: applications no registry knows (hosts: never printed)
 *   ofPackage(file)           detect() of a .pxcap package, without importing it
 *   describe(d)               the detection as text, with the --products value that confirms it
 *   parse(text, d)            --products "informatica:cdgc,data-marketplace; acme-portal=Acme Portal" → { products, register: [entry] }; throws on a
 *                             product that is neither registered nor named. "@2" after a name: the second unknown application of the detection.
 *                             A service the registry lacks needs its name ("informatica:data-quality=Data Quality"): returned in
 *                             `services` [{ ecosystem, id, title }] for ECO.registerService on the confirmation; without a name it is refused
 *   read(dir) · write(dir, products)    a recording's classification (null without one)
 *   of(products, captures)    the part of a classification these screens show
 *   folder(products)          the library folder: the product, or "cross-product"
 *   label(products)           "Informatica (Data Marketplace, Data Governance and Catalog)"
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), ECO = require('../platform/ecosystems.js');
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, RESERVED = [PATHS.CROSS, 'recordings', 'references', 'worlds', 'concepts', 'profile', 'demos', 'guides', 'retained', 'incoming'];
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(), kebab = s => norm(s).normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const segments = t => String(t || '').split(/\s*\|\s*|\s+[–—-]\s+/).map(x => x.trim()).filter(Boolean);
const tally = l => { const m = new Map(); for (const x of l) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };

// the services a page may name itself after (parts of its title), among those of its own ecosystem only (names are unique there): each with the
// place of its part, 0 the first, 1 the last, 2 inside, and the part's index
function servicesOf(e, name) {
  const seg = segments(name).map(norm), out = [];
  for (const s of e.services) {
    const i = Math.min(...[s.title, ...s.names].map(n => seg.indexOf(norm(n))).filter(x => x >= 0));
    if (i !== Infinity) out.push({ id: s.id, place: i === 0 ? 0 : i === seg.length - 1 ? 1 : 2, i });
  }
  return out;
}
function detect(captures) {
  const by = new Map(), other = new Map();
  for (const c of captures || []) {
    const h = ECO.hostOf(c.original_url), e = ECO.ofHost(h);
    if (e) { const x = by.get(e) || { screens: 0, services: [], pages: [] }; x.screens++; x.pages.push({ h, c: servicesOf(e, c.source_name) }); by.set(e, x); }
    else { const x = other.get(h) || { screens: 0, titles: [] }; x.screens++; x.titles.push(...new Set(segments(c.source_name))); other.set(h, x); }
  }
  // a title part can also be a user's asset ("… | Sales Orders | Data Quality"). A page that names one service shows where its web address puts the
  // service's name (first part, last part or inside); a page that names several takes the one at that place, else the first, the last, inside.
  // Only the titles decide: neither how often a service appears nor the order of the registry.
  for (const x of by.values()) {
    const place = new Map();
    for (const p of x.pages) if (p.c.length === 1) { const v = place.get(p.h) || [0, 0, 0]; v[p.c[0].place]++; place.set(p.h, v); }
    x.services = x.pages.filter(p => p.c.length).map(p => { const v = place.get(p.h) || [0, 0, 0]; return p.c.slice().sort((a, b) => v[b.place] - v[a.place] || a.place - b.place || a.i - b.i)[0].id; });
  }
  const products = [...by].sort((a, b) => b[1].screens - a[1].screens).map(([e, x]) => ({ id: e.id, title: e.title, screens: x.screens, services: tally(x.services).map(([id, screens]) => ({ id, title: ECO.title(e.id, id), screens })) }));
  // an unknown application: named by the part its page titles share most
  const named = new Map();
  for (const [h, x] of other) { const name = (tally(x.titles)[0] || [''])[0], k = kebab(name) || '?' + h, y = named.get(k) || { name, id: kebab(name) || null, screens: 0, hosts: [] }; y.screens += x.screens; if (h) y.hosts.push(h); named.set(k, y); }
  return { products, unknown: [...named.values()].sort((a, b) => b.screens - a.screens).map((x, i) => ({ n: i + 1, ...x })) };
}
function ofPackage(file) {
  const p = require('./pxcap/package.js').open(file);
  return detect(p.visits.map(v => ({ original_url: (v.page && v.page.url) || '', source_name: (v.page && v.page.title) || '' })));
}
function describe(d) {
  const L = d.products.map(p => p.title + ': ' + p.screens + ' screen(s)' + (p.services.length ? ', of these ' + p.services.map(s => s.title + ' ' + s.screens).join(', ') : ', no service recognized'));
  for (const u of d.unknown) L.push('Unknown application ' + u.n + ': ' + (u.name ? '"' + u.name + '"' : 'no name in its page titles') + ', ' + u.screens + ' screen(s) (leave out a sign-in page)');
  const v = [...d.products.map(p => p.id + (p.services.length ? ':' + p.services.map(s => s.id).join(',') : '')), ...d.unknown.map(u => (u.id || 'the-id') + '=' + (u.name || 'The Name') + (u.n > 1 ? '@' + u.n : ''))];
  return { lines: L, value: v.join('; ') };
}
function parse(text, d) {
  const products = [], register = [], services_new = [];
  for (const part of String(text || '').split(';').map(x => x.trim()).filter(Boolean)) {
    const m = /^([^:=]+?)\s*(?:=\s*([^:@]+?)\s*(?:@\s*(\d+))?)?\s*(?::\s*(.*))?$/.exec(part); if (!m) throw new Error('--products: "' + part + '" is not <product>[:<service>,…] or <new id>=<Name>');
    const id = m[1].trim(), e = ECO.get(id), named = (m[4] || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const s = /^([^=]+?)\s*(?:=\s*(.+))?$/.exec(x); return { id: s[1].trim(), title: s[2] ? s[2].trim() : '' }; });
    const services = named.map(s => s.id);
    for (const x of [id, ...services]) if (!ID.test(x)) throw new Error('--products: "' + x + '": ids are lowercase words joined by hyphens');
    if (new Set(services).size !== services.length) throw new Error('--products: a service of ' + id + ' is named twice');
    // a service the registry does not know yet: registered on this confirmation when the user named it (<service>=<Name>), else refused
    if (e) for (const s of named.filter(x => !e.products.includes(x.id))) {
      const other = ECO.get(s.id) || ECO.ofProduct(s.id);
      if (other) throw new Error('--products: "' + s.id + '" is already ' + (other.id === s.id ? 'a product' : 'a service of ' + other.id) + ': choose another id');
      if (!s.title) throw new Error('--products: ' + s.id + ' is not a registered service of ' + e.title + ' (' + (e.products.join(', ') || 'none registered') + '): when the user confirms it is a new service, give its name, ' + id + ':' + s.id + '=<Name>');
      services_new.push({ ecosystem: id, id: s.id, title: s.title });
    }
    if (RESERVED.includes(id)) throw new Error('--products: "' + id + '" is a folder name of the workspace: choose another id');
    if (products.some(p => p.id === id)) throw new Error('--products: ' + id + ' is named twice');
    if (!e) {
      const of = ECO.ofProduct(id); if (of) throw new Error('--products: ' + id + ' is a service of ' + of.id + ': write ' + of.id + ':' + id);
      if (!m[2]) throw new Error('--products: ' + id + ' is not registered (' + ECO.list().map(x => x.id).join(', ') + '): give its name, ' + id + '=<Name>');
      const u = d && d.unknown.find(x => x.n === +(m[3] || 1));
      register.push({ id, title: m[2], products: named.map(s => s.title ? s : s.id), hosts: u ? u.hosts : [] });
    }
    else if (e.local) { const u = d && d.unknown.find(x => x.n === +m[3] || x.id === id); if (u) register.push({ id, hosts: u.hosts }); }
    products.push({ id, services });
  }
  if (!products.length) throw new Error('--products: name at least one product or platform');
  return { products, register, services: services_new };
}
const file = dir => PATHS.internal(dir, 'classification.json');
function read(dir) { try { const j = JSON.parse(fs.readFileSync(file(dir), 'utf8')); return j.schema_name === 'product-classification' && Array.isArray(j.products) && j.products.length ? j.products : null; } catch { return null; } }
const write = (dir, products) => fs.writeFileSync(file(dir), JSON.stringify({ schema_name: 'product-classification', schema_version: '1', products, confirmed_at: new Date().toISOString().slice(0, 10) }, null, 1) + '\n');
// One product: all its screens are that product's. Several: those whose addresses the screens have. A service counts when a screen names it;
// one that no rule recognizes (registered without names, or never in a title) cannot be told apart, so it stays.
function of(products, captures) {
  if (!products || !products.length) return [];
  const d = detect(captures), on = new Set(d.products.map(p => p.id)), list = products.length === 1 ? products : products.filter(p => on.has(p.id));
  return (list.length ? list : products).map(p => {
    const e = ECO.get(p.id), seen = ((d.products.find(x => x.id === p.id) || {}).services || []).map(s => s.id), known = s => !!e && e.products.includes(s);
    const s = (p.services || []).filter(x => seen.includes(x) || !known(x) || !seen.length);
    return { id: p.id, services: s };
  });
}
const folder = products => products.length === 1 ? products[0].id : PATHS.CROSS;
const label = products => (products || []).map(p => ECO.title(p.id) + ((p.services || []).length ? ' (' + p.services.map(s => ECO.title(p.id, s)).join(', ') + ')' : '')).join(', ');
module.exports = { RESERVED, detect, ofPackage, describe, parse, file, read, write, of, folder, label };
