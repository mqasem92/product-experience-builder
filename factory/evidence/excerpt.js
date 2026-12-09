'use strict';
/**
 * Product Experience Builder — selective evidence retrieval (W1 E4). Generic: any evidence.md written by evidence/extract.js
 * (Demo References: _internal/intelligence/evidence.md; Guide References: _internal/evidence/evidence.md).
 *
 * An AI author reads the visits it works on instead of the whole file (up to ≈ 220 KB on long tasks):
 *   excerpt(file, { visits: [from, to], find })  →  markdown with
 *     - the recorded-sequence and transition lines of those visits,
 *     - the full item list of each screen those visits show (once per screen),
 *     - with find: only the transition and screen lines containing all of the words (case-insensitive), with their screen heading.
 *   CLI: node factory/evidence/excerpt.js <evidence.md> [--visits a-b] [--find "words"]   (factory.js evidence <target> …)
 * Without --visits and --find it prints the recorded sequence and the transitions only (the outline).
 */
const fs = require('fs');

function parse(text) {
  const sections = [], lines = text.split('\n');
  let cur = { head: '', lines: [] };
  for (const l of lines) { if (/^## /.test(l)) { sections.push(cur); cur = { head: l, lines: [] }; } else cur.lines.push(l); }
  sections.push(cur);
  const seq = sections.find(s => /^## Recorded sequence/.test(s.head)), tr = sections.find(s => /^## Transitions/.test(s.head));
  const screens = new Map(sections.filter(s => /^## Screen /.test(s.head)).map(s => [s.head.slice(10).trim(), s]));
  const visitNode = new Map();
  for (const l of (seq ? seq.lines : [])) { const m = l.match(/^- visit (\d+): (\S+)/); if (m) visitNode.set(+m[1], m[2]); }
  return { title: sections[0].lines.find(l => /^# /.test(l)) || '', seq, tr, screens, visitNode };
}

function excerpt(file, { visits, find } = {}) {
  const E = parse(fs.readFileSync(file, 'utf8')), out = [E.title + ' (excerpt)'];
  const words = find ? String(find).toLowerCase().split(/\s+/).filter(Boolean) : null, has = l => !words || words.every(w => l.toLowerCase().includes(w));
  const inRange = l => { if (!visits) return true; const m = l.match(/^- visit (\d+)/); return m && +m[1] >= visits[0] && +m[1] <= visits[1]; };
  if (E.seq) out.push('', E.seq.head, ...E.seq.lines.filter(l => l.startsWith('- ') && inRange(l)));
  if (E.tr) out.push('', E.tr.head, ...E.tr.lines.filter(l => l.startsWith('- ') && inRange(l) && has(l)));
  if (!visits && !find) return out.join('\n') + '\n';
  const nodes = visits ? [...new Set([...E.visitNode].filter(([v]) => v >= visits[0] && v <= visits[1]).map(([, n]) => n))] : [...E.screens.keys()];
  for (const n of nodes) {
    const s = E.screens.get(n); if (!s) continue;
    const used = [...E.visitNode].filter(([, x]) => x === n).map(([v]) => v);
    const body = words ? s.lines.filter(has) : s.lines;
    if (words && !body.length) continue;
    out.push('', s.head + ' (visits ' + used.join(', ') + ')', ...body);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

module.exports = { excerpt, parse };
if (require.main === module) {
  const a = process.argv.slice(2), val = k => a.includes('--' + k) ? a[a.indexOf('--' + k) + 1] : null;
  const file = a.find((x, i) => !x.startsWith('--') && !['--visits', '--find'].includes(a[i - 1]));
  if (!file || !fs.existsSync(file)) { console.error('usage: excerpt.js <evidence.md> [--visits a-b] [--find "words"]'); process.exit(1); }
  const v = val('visits'), m = v && v.match(/^(\d+)(?:-(\d+))?$/);
  if (v && !m) { console.error('--visits takes a visit number or a range, e.g. 12 or 12-15'); process.exit(1); }
  process.stdout.write(excerpt(file, { visits: m ? [+m[1], +(m[2] || m[1])] : null, find: val('find') }));
}
