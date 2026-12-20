'use strict';
/**
 * Product Experience Builder — the embedded knowledge retrieval runtime (docs/contracts/ecosystems.md): the only module that starts it.
 *
 *   knowledge/runtime/   a pinned copy of the Knowledge Engine and its locked dependencies; .venv/ and model/ come with factory.js setup
 *   knowledge/bases/     the installed Knowledge Bases, one folder each, from knowledge packages (*.kb.zip); never in Git
 *
 *   ready()              the runtime and its model are set up
 *   kb(args)             runs the runtime's `kb` command: { code, out, err }
 *   installed()          ids of the installed Knowledge Bases (no process is started)
 *   status()             [{ id, title, version, documents, healthy, problems, … }] ([] when the runtime is not set up)
 *   bases(products)      ids of the installed Knowledge Bases of these products ([{ id, services }], library/products.js)
 *   scope(dir, products) one line for a brief: how the author of this item searches, and nothing beyond its own products
 */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const PATHS = require('./paths.js'), ECO = require('./ecosystems.js');

// uv where its installers put it, when this process's PATH does not have it yet (installed during the same session: guided setup)
(function findUv() {
  const exe = process.platform === 'win32' ? 'uv.exe' : 'uv', P = process.env.PATH || process.env.Path || '', sep = path.delimiter, home = require('os').homedir();
  if (P.split(sep).some(d => d && fs.existsSync(path.join(d, exe)))) return;
  const at = [path.join(home, '.local', 'bin'), path.join(home, '.cargo', 'bin'), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'), '/opt/homebrew/bin', '/usr/local/bin']
    .find(d => d && fs.existsSync(path.join(d, exe)));
  if (at) process.env[process.env.PATH !== undefined ? 'PATH' : 'Path'] = at + sep + P;
})();

const DIR = PATHS.engine('knowledge', 'runtime'), MODEL = path.join(DIR, 'model');
const home = () => process.env.FACTORY_KNOWLEDGE_BASES || PATHS.engine('knowledge', 'bases');   // the variable: tests
const ready = () => fs.existsSync(path.join(DIR, '.venv', 'pyvenv.cfg')) && fs.existsSync(path.join(MODEL, 'model_quantized.onnx'));
function kb(args) {
  const r = spawnSync('uv', ['run', '--quiet', '--no-sync', '--project', DIR, 'kb', ...args], { encoding: 'utf8', maxBuffer: 1 << 27, env: { ...process.env, KB_HOME: home(), KB_MODEL: MODEL } });
  return { code: r.error ? 1 : r.status, out: r.stdout || '', err: (r.error ? 'uv could not be started: ' + r.error.message : r.stderr || '').trim() };
}
const installed = () => fs.existsSync(home()) ? fs.readdirSync(home()).filter(d => fs.existsSync(path.join(home(), d, 'kb.json'))).sort() : [];
function status() { if (!ready()) return []; try { return JSON.parse(kb(['status', '--json']).out); } catch (e) { return []; } }
const bases = products => { const have = installed(); return ECO.knowledgeBases(products).filter(id => have.includes(id)); };
function scope(dir, products) {
  const ids = ready() ? bases(products) : [];
  return ids.length ? 'Official documentation: `node factory/factory.js knowledge search "<words>" --for ' + (PATHS.idOf(dir) || PATHS.relPath(dir)) + '` (Knowledge Base: ' + ids.join(', ') + '; PRODUCT-DOCS-9)'
    : 'Official documentation: no Knowledge Base for these products; use the web and the other sources (PRODUCT-DOCS-15)';
}
module.exports = { DIR, MODEL, home, ready, kb, installed, status, bases, scope };
