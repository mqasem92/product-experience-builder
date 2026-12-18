'use strict';
/**
 * Factory CLI: implementation methodologies (factory/standards/playbooks/METHODOLOGY.md). Read-only: the Markdown files in the
 * installation (knowledge/methodologies/<ecosystem>/<id>.md) are the single source of truth; the maintainer edits them, SMEs approve them.
 *
 *   methodology [list] [--json]            every methodology: id, version, status, products, phases and tasks by kind
 *   methodology show <id> [--json]         its scope conditions, phases and tasks (kind, condition, inputs, deliverables)
 *   methodology check [<id>|<file>]…       METHODOLOGY-1 to 9, 13 and 14 for these (default: all); exit code 1 on an error
 */
const { fs, path, PATHS, die, pos, opt } = require('./common.js');
const M = require('../knowledge/methodology.js'), ECO = require('../platform/ecosystems.js');

const kinds = m => { const c = { mandatory: 0, conditional: 0, optional: 0 }; for (const t of Object.values(m.tasks)) c[t.kind]++; return c; };
const research = f => { const r = f.replace(/\.md$/, '.research.md'); return fs.existsSync(r) ? fs.readFileSync(r, 'utf8') : null; };
const where = f => path.relative(PATHS.ENGINE, f).split(path.sep).join('/');
function resolveArg(a) {
  if (fs.existsSync(a) && fs.statSync(a).isFile()) return path.resolve(a);
  const x = M.find(a); if (!x) die('no methodology "' + a + '". Installed: ' + (M.list().map(m => m.id).join(', ') || 'none') + ' (knowledge/methodologies/)');
  return x.file;
}
function summary(x) {
  const m = M.load(x.file), c = kinds(m);
  return { id: m.meta.id || x.id, title: m.meta.title, version: m.meta.version, status: m.meta.status, ecosystem: m.meta.ecosystem, products: m.meta.products,
    phases: m.order.length, tasks: Object.keys(m.tasks).length, ...c, questions: m.questions, words: m.words, file: where(x.file), research: x.research ? where(x.research) : null, logical_id: M.logicalId(m) };
}
function list() {
  const all = M.list().map(summary);
  if (opt.json) return console.log(JSON.stringify(all, null, 2));
  if (!all.length) return console.log('No methodologies installed (knowledge/methodologies/<ecosystem>/<id>.md).');
  for (const s of all) console.log(s.id + ' ' + s.version + ' (' + s.status + ') · ' + s.title + ' · ' + s.products.join(', ') + ' · ' + s.phases + ' phases · ' + s.tasks + ' tasks (' + s.mandatory + ' mandatory, ' + s.conditional + ' conditional, ' + s.optional + ' optional) · ' + s.questions + ' SME questions');
}
function show(id) {
  if (!id) die('usage: methodology show <id>');
  const m = M.load(resolveArg(id));
  const out = { ...summary({ id, file: m.file, research: m.file.replace(/\.md$/, '.research.md') }), conditions: Object.fromEntries(m.conditions),
    phases: m.order.map(p => ({ id: p, name: m.phases[p].name, condition: m.phases[p].condition, exit: m.phases[p].exit,
      tasks: m.phases[p].tasks.map(t => { const x = m.tasks[t]; return { id: t, title: x.title, kind: x.kind, condition: x.condition, inputs: x.inputs, deliverables: x.deliverables.map(d => d.id),
        optional_activities: x.activities.filter(a => a.optional).length, touchpoints: x.touchpoints }; }) })) };
  if (opt.json) return console.log(JSON.stringify(out, null, 2));
  console.log(out.title + ' · ' + out.logical_id + ' (' + out.status + ') · ' + out.file);
  for (const [k, v] of Object.entries(out.conditions)) console.log('  condition ' + k + ': ' + v);
  for (const p of out.phases) {
    console.log('\n' + p.id + ' ' + p.name + (p.condition ? '  [applies when: ' + p.condition + ']' : ''));
    for (const t of p.tasks) console.log('  ' + t.id + ' ' + t.title + ' · ' + t.kind + (t.condition ? ' (when: ' + t.condition + ')' : '') + (t.optional_activities ? ' · ' + t.optional_activities + ' optional activit' + (t.optional_activities > 1 ? 'ies' : 'y') : ''));
  }
}
function check(args) {
  const files = args.length ? args.map(resolveArg) : M.list().map(x => x.file);
  if (!files.length) return console.log('No methodologies installed.');
  let bad = 0;
  for (const f of files) {
    const m = M.load(f), r = M.check(m, { registry: ECO, research: research(f), file: f }), c = kinds(m);
    console.log((r.E.length ? 'FAILED ' : 'OK     ') + (m.meta.id || f) + ' ' + (m.meta.version || '?') + ' (' + (m.meta.status || '?') + ') · ' + m.order.length + ' phases · ' + Object.keys(m.tasks).length + ' tasks (' + c.mandatory + ' mandatory, ' + c.conditional + ' conditional, ' + c.optional + ' optional) · ' + m.questions + ' SME questions · ' + m.words + ' words · ' + r.E.length + ' errors, ' + r.W.length + ' warnings');
    for (const e of r.E) console.log('  ERROR   ' + e);
    for (const w of r.W) console.log('  warning ' + w);
    if (r.E.length) bad++;
  }
  if (bad) process.exitCode = 1;
}
function methodology() {
  const [what, ...args] = pos;
  if (!what || what === 'list') list(); else if (what === 'show') show(args[0]); else if (what === 'check') check(args);
  else die('usage: factory.js methodology [list] [--json] | methodology show <id> [--json] | methodology check [<id>|<file>]…');
}

module.exports = { commands: { methodology } };
