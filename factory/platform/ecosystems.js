'use strict';
/**
 * Product ecosystems (docs/contracts/ecosystems.md): which products belong to which ecosystem, the words product names
 * carry that do not identify a product, the official sources, and the optional Knowledge Bases of an ecosystem. Engine data in knowledge/ecosystems.json; nothing in the engine names a vendor.
 *
 * An ecosystem is what the user calls a product or platform; its "products" are its services or modules (optional; text id
 * or { id, title, names }). Private applications are registered in the workspace (library/ecosystems.json, same format),
 * never in the installation; the installation's entry wins when an id is in both.
 *
 *   list()             the ecosystems (each with products: [ids], services: [{ id, title, names }], local: true for the workspace's)
 *   get(id)            one ecosystem, or null
 *   ofProduct(p)       the ecosystem of a service id ("cdgc"), or of its own id, or null
 *   ofHost(h)          the ecosystem a web host belongs to, or null
 *   title(id, s?)      the display name of an ecosystem, or of its service s (the id itself when it has no name)
 *   register(entry)    adds an application to the workspace's registry (a known one: its new web addresses)
 *   registerService(ecosystem, { id, title })   adds a new service, confirmed by the user, to the registry that holds the ecosystem
 *                      (classify.js parse returns them); false when it is registered already
 *   nameWords(ids?)    words that never identify a product (vendor, deployment, platform), of these ecosystems (default: all)
 *   knowledgeBases(l)  ids of the Knowledge Bases of these products ([{ id, services }]): those the ecosystem names in `knowledge_bases` (an id, or
 *                      { id, services } for some of its services), else the one with its own id; never another ecosystem's, installed or not
 *   brandOfEcosystem(id)  the same brand object for one ecosystem (null without a brand)
 *   brandOf(captures)  the brand of the ecosystem that most of these recorded screens come from (by the web address of
 *                      each, `hosts` in the registry), ready to embed in a page:
 *                      { id, title, accent, logo (data URI or null), height, ground, accents: [{ id, title, accent }] }, or null
 */
const fs = require('fs'), path = require('path'), PATHS = require('./paths.js');
let memo = null;
function read(f) {
  if (!fs.existsSync(f)) return [];
  let d; try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('cannot read ' + f + ': ' + e.message); }
  if (String(d.schema_version).split('.')[0] !== '1') throw new Error(f + ': ecosystems schema v' + d.schema_version + ' is newer than this engine');
  return Array.isArray(d.ecosystems) ? d.ecosystems : [];
}
function list() {
  if (memo) return memo;
  const own = read(PATHS.engine('knowledge', 'ecosystems.json')), local = read(PATHS.ecosystems()).filter(e => !own.some(o => o.id === e.id)).map(e => ({ ...e, local: true }));
  return memo = [...own, ...local].map(e => {
    const services = (e.products || []).map(p => typeof p === 'string' ? { id: p, title: p, names: [] } : { id: p.id, title: p.title || p.id, names: p.names || [] });
    return { ...e, products: services.map(s => s.id), services };
  });
}
const get = id => list().find(e => e.id === id) || null;
function title(id, s) { const e = get(id), x = s && e && e.services.find(v => v.id === s); return s ? (x ? x.title : s) : e ? e.title : id; }
function register(entry) {
  const known = get(entry.id); if (known && !known.local) return;
  const f = PATHS.ecosystems(), all = read(f), mine = all.find(e => e.id === entry.id);
  if (mine) mine.hosts = [...new Set([...(mine.hosts || []), ...(entry.hosts || [])])]; else all.push(entry);
  const d = { schema_name: 'ecosystems', schema_version: '1', ecosystems: all };
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 1) + '\n'); memo = null;
}
// a new service of a registered ecosystem ({ id, title }), confirmed by the user on import or classification: written where the
// ecosystem is registered (the installation's registry or the workspace's). The installation's file is laid out by hand, one service
// per line, so the service is added as one line and the result is verified by parsing it (insertService).
function registerService(ecosystem, service) {
  const e = get(ecosystem); if (!e) throw new Error('no ecosystem ' + ecosystem);
  if (e.products.includes(service.id)) return false;
  const f = e.local ? PATHS.ecosystems() : PATHS.engine('knowledge', 'ecosystems.json');
  fs.writeFileSync(f, insertService(fs.readFileSync(f, 'utf8'), ecosystem, service)); memo = null;
  return true;
}
function insertService(text, ecosystem, service) {
  const d = JSON.parse(text), e = (d.ecosystems || []).find(x => x.id === ecosystem); if (!e) throw new Error('no ecosystem ' + ecosystem + ' in the registry');
  const entry = { id: service.id, title: service.title }, expected = JSON.parse(text); expected.ecosystems.find(x => x.id === ecosystem).products = [...(e.products || []), entry];
  const at = text.search(new RegExp('"id":\\s*"' + ecosystem.replace(/[-]/g, '\\-') + '"')), open = at < 0 ? -1 : text.indexOf('"products"', at);
  const bracket = open < 0 ? -1 : text.indexOf('[', open);
  if (bracket >= 0) {   // the closing bracket of this products list (no brackets occur inside its entries' strings in practice; verified below)
    let depth = 0, close = -1; for (let i = bracket; i < text.length; i++) { const c = text[i]; if (c === '[') depth++; else if (c === ']' && !--depth) { close = i; break; } }
    const body = text.slice(bracket + 1, close), line = /\n([ \t]*)\{/.exec(body), indent = line ? line[1] : '    ', json = JSON.stringify(entry).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, '{ ').replace(/\}$/, ' }');
    const last = body.replace(/\s+$/, ''), tail = body.slice(last.length);
    const out = text.slice(0, bracket + 1) + (last.trim() ? last + ',\n' + indent + json + tail : '\n' + indent + json + '\n' + indent.slice(1)) + text.slice(close);
    try { if (JSON.stringify(JSON.parse(out)) === JSON.stringify(expected)) return out; } catch { /* rewritten whole below */ }
  }
  return JSON.stringify(expected, null, 1) + '\n';   // a layout the line insertion does not recognise: the same content, rewritten
}
const ofProduct = p => list().find(e => e.products.includes(String(p || '').toLowerCase())) || get(String(p || '').toLowerCase());
const nameWords = ids => [...new Set(list().filter(e => !ids || ids.includes(e.id)).flatMap(e => e.product_name_words || []).map(w => String(w).toLowerCase()))];
function knowledgeBases(products) {
  return [...new Set((products || []).flatMap(p => {
    const e = get(p.id), mine = p.services || []; if (!e) return [];
    return (e.knowledge_bases || [e.id]).map(k => typeof k === 'string' ? { id: k } : k).filter(k => !k.services || !mine.length || k.services.some(s => mine.includes(s))).map(k => k.id);
  }))];
}
const hostOf = u => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
const ofHost = h => list().find(e => (e.hosts || []).some(x => h === x || h.endsWith('.' + x))) || null;
const MIME = { '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
function brandOf(captures) {
  const n = new Map();
  for (const c of captures || []) { const e = ofHost(hostOf(c.original_url)); if (e && e.brand) n.set(e, (n.get(e) || 0) + 1); }
  const e = [...n].sort((a, b) => b[1] - a[1])[0]?.[0];   // a tie: the one recorded first
  return brandOfEcosystem(e && e.id);
}
// the brand of one ecosystem, ready to embed (as brandOf), or null when it has none (an Implementation Playbook: its methodology's ecosystem)
function brandOfEcosystem(id) {
  const e = id ? get(id) : null;
  if (!e || !e.brand) return null;
  const b = e.brand, f = b.logo && PATHS.engine(...b.logo.split('/')), mime = f && MIME[path.extname(f).toLowerCase()];
  let logo = null; if (mime && fs.existsSync(f)) logo = 'data:' + mime + ';base64,' + fs.readFileSync(f).toString('base64');
  else if (f) console.warn('WARN: the logo of ' + e.title + ' was not found or is not SVG, WebP or PNG: ' + b.logo);
  return { id: e.id, title: e.title, accent: b.accent, logo, height: b.logo_height || 44, ground: b.ground || 'none',
    accents: list().filter(x => x.brand).map(x => ({ id: x.id, title: x.title, accent: x.brand.accent })) };
}
module.exports = { list, get, title, register, registerService, insertService, ofHost, hostOf, brandOf, brandOfEcosystem, ofProduct, nameWords, knowledgeBases };
