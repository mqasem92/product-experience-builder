'use strict';
// The product registry (knowledge/ecosystems.json) is laid out by hand, one service per line. insertService adds one service as one
// line and verifies the result by parsing it; a layout it does not recognise is rewritten with the same content. Used when a service is
// registered on import (factory/platform/ecosystems.js) and when an update keeps the services registered here (merge.js). Built-ins only.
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
  return JSON.stringify(expected, null, 1) + '\n';
}
module.exports = { insertService };
