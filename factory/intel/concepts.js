'use strict';
/**
 * INFA Demo Factory — shared product concepts (F1; factory/intel/PRODUCT-DOCS.md 5).
 *
 * Product understanding retained from the Knowledge Base (the authority for official product facts) and other cited
 * sources, once per product, reused by world preparation, reference authoring, validation and guide composition:
 *
 *   references/knowledge/<product>/concepts.json   (written by the AI, checked here)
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
 *   native(product)      Set of normalised native labels (validators: never treated as business content)
 *   check(product)       { E, W }: schema, ids, sources, staleness against the installed Knowledge Base
 *   brief(product, ids?) compact text for an authoring brief (definitions without sources)
 *   kbGeneration()       the installed index generation (null when the Knowledge Engine is not installed)
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../paths.js');
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const file = product => PATHS.knowledge(product, 'concepts.json');
const memo = new Map();
function load(product) {
  if (!product) return null;
  const f = file(product); if (!fs.existsSync(f)) return null;
  const st = fs.statSync(f).mtimeMs; if (memo.has(f) && memo.get(f).st === st) return memo.get(f).c;
  let c = null; try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { c = { unreadable: e.message, concepts: [] }; }
  memo.set(f, { st, c }); return c;
}
function kbGeneration() {
  try { return JSON.parse(fs.readFileSync(path.join(PATHS.ROOT, 'tools', 'informatica-kb', 'manifest.json'), 'utf8')).index.generation || null; } catch (e) { return null; }
}
function native(product) {
  const c = load(product), s = new Set();
  for (const x of (c && c.concepts) || []) for (const l of [x.name, ...(x.native || [])]) if (l) s.add(norm(l));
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
  const g = kbGeneration(), used = c.knowledge && c.knowledge.generation;
  if (g && used && g > used) W.push('product concepts of ' + product + ' were checked against Knowledge Base generation ' + used + '; generation ' + g + ' is installed: review them when the product changed (PRODUCT-DOCS.md 5)');
  return { E, W };
}
function brief(product, ids) {
  const c = load(product); if (!c) return [];
  const xs = (c.concepts || []).filter(x => !ids || ids.includes(x.id));
  return xs.map(x => '- **' + x.name + '** (' + x.kind + ', `' + x.id + '`): ' + x.definition + (x.fields && x.fields.length ? ' Fields: ' + x.fields.join(', ') + '.' : '') + (x.relations && x.relations.length ? ' Relations: ' + x.relations.map(r => r.label + ' ' + r.to).join('; ') + '.' : ''));
}
module.exports = { load, file, native, check, brief, kbGeneration };
