'use strict';
/**
 * Product Experience Builder — shared product concepts (F1; factory/standards/shared/PRODUCT-DOCS.md 5).
 *
 * Product understanding retained from the Knowledge Base (the authority for official product facts) and other cited
 * sources, once per product, reused by world preparation, reference authoring, validation and guide composition:
 *
 *   knowledge/products/<product>/concepts.json   (in the installation, versioned with it, outside the engine fingerprint;
 *                                                written by the AI, checked here; an enrichment takes effect without a commit)
 *   { schema_name: "product-concepts", schema_version: "1", product: "cdgc", title: "Cloud Data Governance and Catalog",
 *     knowledge: { generation: <KB index generation used>, checked_at: "YYYY-MM-DD" },
 *     concepts: [ { id: "asset-type:business-term", name: "Business Term", kind: "asset-type|feature|role|attribute|relationship|term",
 *                   definition: "…", native: ["Business Term", "Business Terms"],   // product labels: never business content
 *                   fields: ["Name", "Description", …], relations: [{ to: "asset-type:domain", label: "is part of" }],
 *                   sources: [{ doc: "…pdf", page: 12, chunk: "7838" } | { url: "…", retrieved: "YYYY-MM-DD" }] } ] }
 *
 * The Knowledge Engine stays independent: this module only reads its installed manifest (generation) to report when
 * retained concepts were checked against an older index. Nothing here is specific to guides or demos.
 *
 *   load(product)        the concepts (null when absent)
 *   file(product)        its path
 *   native(product)      (also a list of products) Set of normalised native labels (validators: never treated as business content)
 *   check(product)       { E, W }: schema, ids, sources, staleness against the installed Knowledge Base, and no customer
 *                        data (the workspace's customer names, e-mail addresses): concepts are shared product knowledge
 *   brief(product, ids?) compact text for an authoring brief (definitions without sources)
 *   unknown(ids)         problems of product-qualified ids ("<product>/<concept id>")
 *   kbGeneration(product)  the installed index generation of a product's ecosystem (null without one)
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js');
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const file = product => PATHS.knowledge(product, 'concepts.json');
const each = p => [...new Set([].concat(p == null ? [] : p))];
const memo = new Map();
function load(product) {
  if (!product) return null;
  const f = file(product); if (!fs.existsSync(f)) return null;
  const st = fs.statSync(f).mtimeMs; if (memo.has(f) && memo.get(f).st === st) return memo.get(f).c;
  let c = null; try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { c = { unreadable: e.message, concepts: [] }; }
  memo.set(f, { st, c }); return c;
}
function kbGeneration(product) {
  try { return JSON.parse(fs.readFileSync(path.join((require('../platform/ecosystems.js').engineOf(product) || { dir: '-' }).dir, 'manifest.json'), 'utf8')).index.generation || null; } catch (e) { return null; }
}
function native(product) {
  const s = new Set();
  for (const p of each(product)) for (const x of (load(p) || {}).concepts || []) for (const l of [x.name, ...(x.native || [])]) if (l) s.add(norm(l));
  return s;
}
const KINDS = ['asset-type', 'feature', 'role', 'attribute', 'relationship', 'term'];
function check(product) {
  const E = [], W = [], c = load(product);
  if (!c) return { E: ['no product concepts for ' + product + ' (' + path.relative(PATHS.ROOT, file(product)) + ')'], W };
  if (c.unreadable) return { E: ['concepts.json: ' + c.unreadable], W };
  if (c.schema_name !== 'product-concepts') E.push('concepts.json: schema_name must be "product-concepts"');
  if (c.product !== product) E.push('concepts.json: product must be "' + product + '"');
  const ids = new Set();
  for (const x of c.concepts || []) {
    if (!/^[a-z][a-z-]*:[a-z0-9]+(-[a-z0-9]+)*$/.test(x.id || '')) E.push('concept id "' + x.id + '": use kind:name-in-kebab-case');
    if (ids.has(x.id)) E.push('concept ' + x.id + ': duplicate id'); ids.add(x.id);
    if (!KINDS.includes(x.kind)) E.push('concept ' + x.id + ': kind must be one of ' + KINDS.join(', '));
    else if ((x.id || '').split(':')[0] !== x.kind) E.push('concept ' + x.id + ': the id prefix must be its kind (' + x.kind + ')');
    if (!x.name || !x.definition) E.push('concept ' + x.id + ': name and definition are required');
    if (!(x.sources || []).length) E.push('concept ' + x.id + ': at least one source (Knowledge Base document and page, or URL and date)');
    for (const r of x.relations || []) if (r.to && !(c.concepts || []).some(y => y.id === r.to)) W.push('concept ' + x.id + ': relation to unknown concept ' + r.to);
  }
  // concepts are shared product knowledge: never a customer's name or a person's address (Phase 2A-4)
  const text = JSON.stringify(c.concepts || []), low = text.toLowerCase();
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) E.push('concepts.json contains an e-mail address: concepts hold product knowledge only');
  for (const slug of PATHS.customerSlugs()) {
    let name = null; try { name = JSON.parse(fs.readFileSync(PATHS.customers(slug, 'customer.json'), 'utf8')).name; } catch (e) { /* no profile */ }
    for (const n of [name, slug.replace(/-/g, ' ')].filter(x => x && x.length >= 4))
      if (new RegExp('\\b' + n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(low)) E.push('concepts.json names the customer "' + n + '": concepts hold product knowledge only (customer facts belong in the customer profile)');
  }
  const g = kbGeneration(product), used = c.knowledge && c.knowledge.generation;
  if (g && used && g > used) W.push('product concepts of ' + product + ' were checked against Knowledge Base generation ' + used + '; generation ' + g + ' is installed: review them when the product changed (PRODUCT-DOCS.md 5)');
  return { E, W };
}
function brief(product, ids) {
  if (Array.isArray(product)) return each(product).flatMap(p => brief(p, ids));
  const c = load(product); if (!c) return [];
  const xs = (c.concepts || []).filter(x => !ids || ids.includes(x.id));
  return xs.map(x => '- **' + x.name + '** (' + x.kind + ', `' + x.id + '`): ' + x.definition + (x.fields && x.fields.length ? ' Fields: ' + x.fields.join(', ') + '.' : '') + (x.relations && x.relations.length ? ' Relations: ' + x.relations.map(r => r.label + ' ' + r.to).join('; ') + '.' : ''));
}
// problems of product-qualified concept ids ("<product>/<concept id>"; empty when all exist)
function unknown(ids) {
  return (ids || []).flatMap(id => {
    const i = String(id).indexOf('/'), product = i > 0 ? id.slice(0, i) : null, c = product && load(product);
    return !product ? ['"' + id + '" needs its product ("<product>/<concept id>")'] : !c ? ['"' + id + '": no concepts for product ' + product]
      : !(c.concepts || []).some(x => x.id === id.slice(i + 1)) ? ['"' + id + '" is not a concept of ' + product] : [];
  });
}
module.exports = { unknown, load, file, native, check, brief, kbGeneration };
