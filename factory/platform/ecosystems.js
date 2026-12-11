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
 *   brandOf(captures)  the brand of the ecosystem that most of these recorded screens come from (by the web address of
 *                      each, `hosts` in the registry), ready to embed in a page:
 *                      { id, title, accent, logo (data URI or null), height, ground, accents: [{ id, title, accent }] }, or null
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
const hostOf = u => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
const ofHost = h => list().find(e => (e.hosts || []).some(x => h === x || h.endsWith('.' + x))) || null;
const MIME = { '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
function brandOf(captures) {
  const n = new Map();
  for (const c of captures || []) { const e = ofHost(hostOf(c.original_url)); if (e && e.brand) n.set(e, (n.get(e) || 0) + 1); }
  const e = [...n].sort((a, b) => b[1] - a[1])[0]?.[0];   // a tie: the one recorded first
  if (!e) return null;
  const b = e.brand, f = b.logo && PATHS.engine(...b.logo.split('/')), mime = f && MIME[path.extname(f).toLowerCase()];
  let logo = null; if (mime && fs.existsSync(f)) logo = 'data:' + mime + ';base64,' + fs.readFileSync(f).toString('base64');
  else if (f) console.warn('WARN: the logo of ' + e.title + ' was not found or is not SVG, WebP or PNG: ' + b.logo);
  return { id: e.id, title: e.title, accent: b.accent, logo, height: b.logo_height || 44, ground: b.ground || 'none',
    accents: list().filter(x => x.brand).map(x => ({ id: x.id, title: x.title, accent: x.brand.accent })) };
}
module.exports = { list, brandOf, ofProduct, nameWords, engines, engineOf };
