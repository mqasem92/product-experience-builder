'use strict';
/**
 * Factory CLI: knowledge: the Knowledge Bases (official product documentation; optional). They are built and exported by an independent
 * project; here packages (<id>-v<N>.kb.zip) arrive in the workspace's inbox/knowledge/, and the embedded runtime checks, installs, updates
 * and rolls them back (platform/knowledge.js). A package it refuses stays in the inbox, and the version in use stays in use.
 *
 *   knowledge                                  installs what waits in the inbox, then shows what is installed
 *   knowledge rollback <id> [--to N]           an earlier installed version of one Knowledge Base
 *   knowledge search "<words>" --for <item> [--k N] [--max-tokens N] [--mode keyword] [--collection x] [--document x]
 *   knowledge read <reference> --for <item> [--neighbors N]
 *       for an author or reviewer: only the Knowledge Bases of the item's own products are searched. <item> is a workspace
 *       item (its id or folder) or methodology:<id> (an Implementation Playbook's methodology: the products its front matter
 *       names; requirement R2)
 */
const { fs, path, PATHS, rel, die, archive, pos, opt } = require('./common.js');
const RT = require('../platform/knowledge.js');

const waiting = () => fs.existsSync(PATHS.knowledgeInbox()) ? fs.readdirSync(PATHS.knowledgeInbox()).filter(f => !f.startsWith('.') && f !== 'README.md').sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : [];
function kbState() {
  if (!RT.installed().length) return null;
  if (!RT.ready()) return RT.installed().join(', ') + ' (the runtime is not set up: factory.js setup)';
  return RT.status().map(s => s.id + ' version ' + s.version + ' (' + s.documents + ' documents' + (s.healthy ? '' : '; PROBLEM: ' + s.problems.join('; ')) + ')').join(' · ') || null;
}
const needed = () => { if (!RT.ready()) die('the knowledge runtime is not set up (optional): run node factory/factory.js setup'); };

function install() {
  const list = waiting();
  if (list.length) needed();
  for (const name of list) {
    const src = PATHS.knowledgeInbox(name);
    if (!/\.kb\.zip$/i.test(name)) { console.log('- ' + name + ': not a knowledge package (<id>-v<N>.kb.zip), left in place'); continue; }
    const r = RT.kb(['install', src, '--json']);
    if (r.code !== 0) { console.error('- ' + name + ': NOT installed. ' + r.err + '\n  The package stays in ' + rel(PATHS.knowledgeInbox()) + '.'); process.exitCode = 1; continue; }
    const x = JSON.parse(r.out);
    console.log('- ' + name + ': ' + x.title + ' ' + (!x.changed ? 'version ' + x.version + ' is installed already' : 'is now at version ' + x.version + (x.previous ? ' (was ' + x.previous + '; back: knowledge rollback ' + x.id + ')' : '')) + '; package → ' + archive(src, 'knowledge'));
  }
  console.log('Knowledge Bases: ' + (kbState() || 'none installed (optional): `get knowledge <product>`, or a knowledge package in ' + rel(PATHS.knowledgeInbox())));
  if (RT.status().some(s => !s.healthy)) process.exitCode = 1;
}
function rollback(id) {
  needed();
  if (!RT.installed().includes(id)) die('which Knowledge Base? Installed: ' + (RT.installed().join(', ') || 'none'));
  const r = RT.kb(['rollback', id, ...(opt.to ? ['--to', opt.to] : [])]);
  if (r.code !== 0) die(r.err);
  console.log(r.out.trim());
}
// the Knowledge Bases of an item (a logical id, or a path in it): never another product's
function methodologyBases(f) {
  const MD = require('../knowledge/methodology.js'), id = f.slice('methodology:'.length).replace(/@.*$/, ''), m = MD.load(id);
  if (!m) die('--for ' + f + ': no installed methodology ' + id + ' (factory.js methodology list)');
  const ids = RT.bases([{ id: m.meta.ecosystem, services: m.meta.products }]);
  if (!ids.length) die('no Knowledge Base for the products of ' + id + ' (' + m.meta.products.join(', ') + ') installed: check the Hub on demand (skill marketplace, factory.js get --json); none published: use the web and the other sources (PRODUCT-DOCS-15)');
  return ids;
}
function itemBases() {
  const f = opt.for; if (!f || f === true) die('say what it is for: --for <a recording, reference, demo, guide or playbook, or methodology:<id>> (its id or folder)');
  if (/^methodology:/.test(f)) return methodologyBases(f);
  const id = PATHS.isId(f) ? f.replace(/[@#].*$/, '') : PATHS.idOf(path.resolve(f));
  let dir = null; try { dir = id && PATHS.resolveId(id); } catch (e) { /* not an item */ }
  if (!dir || !fs.existsSync(dir)) die('--for ' + f + ' is not a recording, reference, demo, guide or playbook of this workspace');
  // a playbook: the products of the methodology its plan pins (never another product's Knowledge Base)
  const plan = path.join(dir, '_internal', 'playbook', 'request.json');
  if (fs.existsSync(plan)) { const q = JSON.parse(fs.readFileSync(plan, 'utf8')); if (q.methodology) return methodologyBases('methodology:' + q.methodology); }
  const PR = require('../library/products.js'), products = PR.of(dir), ids = RT.bases(products);
  if (!ids.length) die('no Knowledge Base for ' + (products.length ? PR.label(products) : id) + ' installed: check the Hub on demand (skill marketplace, factory.js get --json); none published: use the web and the other sources (PRODUCT-DOCS-15)');
  return ids;
}
function ask(args) { needed(); const r = RT.kb(args); if (r.code !== 0) die(r.err); console.log(r.out.trim()); }
function search(words) {
  if (!words) die('usage: knowledge search "<words>" --for <item>');
  if (opt.in) die('the item decides which Knowledge Bases are searched (--for)');
  const ids = itemBases(), limit = String(opt['max-tokens'] || 1500 * Math.min(ids.length, 4));
  // at most four at once
  for (let i = 0; i < ids.length; i += 4) ask(['search', words, ...ids.slice(i, i + 4).flatMap(x => ['--in', x]), '-k', String(opt.k || 4), '--max-tokens', limit, ...['mode', 'collection', 'document'].flatMap(k => opt[k] ? ['--' + k, opt[k]] : [])]);
}
function read(ref) {
  const ids = itemBases(), id = String(ref || '').split(':')[0];
  if (!ids.includes(id)) die((ref || 'no reference') + ': not a passage of this item\'s Knowledge Bases (' + ids.join(', ') + ')');
  ask(['read', ref, '--neighbors', String(opt.neighbors || 0)]);
}
function knowledge() {
  const [what, x] = pos;
  if (!what) install(); else if (what === 'rollback') rollback(x); else if (what === 'search') search(x); else if (what === 'read') read(x);
  else die('usage: factory.js knowledge | knowledge rollback <id> [--to N] | knowledge search "<words>" --for <item> | knowledge read <reference> --for <item>');
}

module.exports = { commands: { knowledge }, kbState, waiting, install, methodologyBases };
