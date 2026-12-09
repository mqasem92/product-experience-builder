'use strict';
const PATHS = require('../platform/paths.js');
/**
 * Product Experience Builder: the normalized recording (capture layer). The contract between capture providers and everything
 * downstream (docs/contracts/recording.md). Provider-independent: a recording folder recordings/<kind>/<id>/ holds
 *   _internal/captures-manifest.json   provider (adapter), sources, captured pages, assets, optional provenance
 *   _internal/flow.json                ordered steps; each step shows one captured page (node_key)
 *   _internal/previews/<node>.html     self-contained offline page per captured page (DATA: gzip+base64 HTML, or a
 *                                      packed skeleton of the screen store)
 *
 *   validate(dir)      { E: [errors], W: [warnings] } against the contract
 *   captureUrls(dir)   [{ u: URL, title }] of the captured pages (captures-manifest.json original_url)
 *   tenantOf(dir)      the host most captured pages were served from (compared only; never printed or stored)
 */
const fs = require('fs'), path = require('path');

const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return { __error: e.message }; } };

function validate(dir) {
  const E = [], W = [], I = PATHS.internal(dir);
  const m = read(path.join(I, 'captures-manifest.json')), flow = read(path.join(I, 'flow.json'));
  if (m.__error) E.push('captures-manifest.json: ' + m.__error);
  else {
    if (m.schema_name !== 'captures-manifest' || m.schema_version !== '1') E.push('captures-manifest.json: schema captures-manifest v1 expected');
    if (!m.adapter) E.push('captures-manifest.json: adapter (the capture provider) missing');
    if (!m.source_fingerprint) E.push('captures-manifest.json: source_fingerprint missing');
    if (!Array.isArray(m.captures) || !m.captures.length) E.push('captures-manifest.json: no captures');
    else for (const c of m.captures) if (!c.node_key || !c.viewport || !c.viewport.width) E.push('captures-manifest.json: capture ' + (c.id || '?') + ' without node_key or viewport');
    if (m.provenance && !(typeof m.provenance.authorization === 'string' && m.provenance.authorization.trim())) E.push('captures-manifest.json: provenance without an authorization statement');
    if (!m.provenance) W.push('no provenance.authorization: the authorization statement was not recorded at import');
  }
  if (flow.__error) E.push('flow.json: ' + flow.__error);
  else if (!Array.isArray(flow.steps) || !flow.steps.length) E.push('flow.json: no steps');
  else if (!m.__error && Array.isArray(m.captures)) {
    const nodes = new Set(m.captures.map(c => c.node_key)), ids = new Set();
    flow.steps.forEach((s, i) => {
      if (!s.id || ids.has(s.id)) E.push('flow.json: step ' + (i + 1) + ' has no unique id'); ids.add(s.id);
      if (s.node_key && !nodes.has(s.node_key)) E.push('flow.json: step ' + (i + 1) + ' shows ' + s.node_key + ', which is not a captured page');
    });
    const used = [...new Set(flow.steps.map(s => s.node_key).filter(Boolean))];
    if (fs.existsSync(path.join(dir, 'ARCHIVED.json'))) W.push('archived: its screens are in the recording archive (factory.js recording restore)');
    else for (const n of used) {
      const f = path.join(I, 'previews', n + '.html');
      if (!fs.existsSync(f)) { E.push('previews/' + n + '.html missing'); continue; }
      if (!/const DATA = "[^"]+"/.test(fs.readFileSync(f, 'utf8'))) E.push('previews/' + n + '.html has no screen DATA');
    }
  }
  return { E, W };
}

function captureUrls(dir) {
  const f = PATHS.internal(dir, 'captures-manifest.json');
  let m = null;
  if (fs.existsSync(f)) { try { m = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('cannot read ' + f + ': ' + e.message); } }
  return ((m && m.captures) || []).map(c => { try { return { u: new URL(c.original_url), title: c.source_name || '' }; } catch (e) { return null; } }).filter(Boolean);
}
function tenantOf(dir) {
  const n = new Map(); for (const { u } of captureUrls(dir)) n.set(u.host, (n.get(u.host) || 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1])[0]; return top ? top[0] : null;
}

module.exports = { validate, captureUrls, tenantOf };
