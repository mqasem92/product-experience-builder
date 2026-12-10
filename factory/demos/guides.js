'use strict';
/**
 * Product Experience Builder: the interactive guides a Presales Demo offers ("Explore How", docs/contracts/demo-experience.md).
 * The demo keeps the choice (which guide helps at which steps); the guides are ordinary built guide.html files, embedded whole, so they
 * stay independent and are never re-authored here.
 *
 *   _internal/customer/guides.json   { schema_name: 'demo-guides', schema_version: '1',
 *                                      guides: [{ page: '<folder of a built guide>', id?: '<guide of a collection>', steps: ['<demo step id>'], why }] }
 *
 *   load(demoDir, flow)   → null without the file, else { guides: [{ id, title, steps: [index], file, open }], files: [<guide.html>], warnings }
 *   embed(files)          → the HTML that keeps the guide pages inside demo.html (compressed; opened only when asked for)
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const PATHS = require('../platform/paths.js'), { readJSON, pageConstant: constant } = require('../platform/util.js');
const fileOf = dir => path.join(dir, '_internal', 'customer', 'guides.json');

function load(dir, flow) {
  const file = fileOf(dir); if (!fs.existsSync(file)) return null;
  const q = readJSON(file), E = [], warnings = [], files = [], guides = [], seen = new Set(), pages = new Map();
  if (!q || q.schema_name !== 'demo-guides' || q.schema_version !== '1' || !Array.isArray(q.guides)) throw new Error('guides.json must be a "demo-guides" file, schema_version "1", with "guides"');
  q.guides.forEach((g, k) => {
    const w = 'guides[' + k + ']', page = path.join(PATHS.resolveStored(String(g.page || '')), 'guide.html');
    if (!g.page || !fs.existsSync(page)) return E.push(w + ': no built guide in ' + (g.page || '(page is missing)') + ' (build the guide first)');
    if (!pages.has(page)) { const html = fs.readFileSync(page, 'utf8'); pages.set(page, { n: files.push(page) - 1, title: constant(html, 'DEMO_TITLE'), set: (constant(html, 'GUIDE_SET') || []).map(x => ({ id: x.id, title: x.title })) }); }
    const p = pages.get(page), one = p.set.find(x => x.id === g.id), id = g.id || path.basename(path.dirname(page));
    if (p.set.length && !one) return E.push(w + ': "' + (g.id || '') + '" is not a guide of ' + g.page + ' (' + p.set.map(x => x.id).join(', ') + ')');
    if (seen.has(id)) return E.push(w + ': ' + id + ' is listed twice (one guide, all its steps)'); seen.add(id);
    if (!String(g.why || '').trim()) E.push(w + ': "why" says what the demo shows that this guide teaches');
    const steps = [];
    for (const s of [...new Set(g.steps || [])]) { const i = flow.steps.findIndex(x => x.id === s); if (i >= 0) steps.push(i); else warnings.push('guides.json: step ' + s + ' of ' + id + ' is no longer in the demo'); }
    if (!steps.length) { warnings.push('guides.json: ' + id + ' is left out (none of its steps is in the demo)'); return; }
    guides.push({ id, title: one ? one.title : p.title, steps: steps.sort((a, b) => a - b), file: p.n, open: one ? 'guide=' + id : '' });
  });
  if (E.length) throw new Error('guides.json:\n- ' + E.join('\n- '));
  guides.sort((a, b) => a.steps[0] - b.steps[0]);
  const used = [...new Set(guides.map(g => g.file))];   // a page whose guides were all left out is not embedded
  return { guides: guides.map(g => ({ ...g, file: used.indexOf(g.file) })), files: used.map(n => files[n]), warnings };
}

const embed = files => files.map((f, n) => '<script type="text/plain" id="dx-guide-file-' + n + '">' + zlib.gzipSync(fs.readFileSync(f), { level: 9 }).toString('base64') + '</script>').join('\n');

module.exports = { load, embed };
