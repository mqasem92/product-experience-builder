'use strict';
/**
 * Product ecosystems (docs/contracts/ecosystems.md): which products belong to which ecosystem, the words product names
 * carry that do not identify a product, the official sources, and the optional Knowledge Engine of an ecosystem (its
 * installation folder and MCP server). Engine data in knowledge/ecosystems.json; nothing in the engine names a vendor.
 *
 *   list()             the ecosystems
 *   ofProduct(p)       the ecosystem of a product id ("cdgc"), or null
 *   nameWords()        words that never identify a product (vendor, deployment, platform), all ecosystems
 *   engines()          [{ ecosystem, dir (absolute), rel, mcp_server }] of the ecosystems with a Knowledge Engine
 *   engineOf(p)        the Knowledge Engine of a product's ecosystem, else the only one installed, else null
 */
const fs = require('fs'), path = require('path'), PATHS = require('./paths.js');
let memo = null;
function list() {
  if (memo) return memo;
  const f = PATHS.engine('knowledge', 'ecosystems.json');
  let d = null; try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { d = null; }
  if (d && String(d.schema_version).split('.')[0] !== '1') throw new Error(f + ': ecosystems schema v' + d.schema_version + ' is newer than this engine');
  return memo = (d && Array.isArray(d.ecosystems) ? d.ecosystems : []);
}
const ofProduct = p => list().find(e => (e.products || []).includes(String(p || '').toLowerCase())) || null;
const nameWords = () => [...new Set(list().flatMap(e => e.product_name_words || []).map(w => String(w).toLowerCase()))];
const engines = () => list().filter(e => e.knowledge_engine && e.knowledge_engine.dir).map(e => ({ ecosystem: e.id, rel: e.knowledge_engine.dir, dir: PATHS.engine(...e.knowledge_engine.dir.split('/')), mcp_server: e.knowledge_engine.mcp_server || null }));
function engineOf(product) { const e = ofProduct(product), all = engines(); return (e && all.find(x => x.ecosystem === e.id)) || (all.length === 1 ? all[0] : null); }
module.exports = { list, ofProduct, nameWords, engines, engineOf };
