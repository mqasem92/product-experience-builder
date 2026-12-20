'use strict';
// The installation (install.ps1, install.sh; D-P37) and the knowledge server it prepares.
//  1. Both scripts and the documents that show them agree: repository, Node.js version, the published command, setup before Claude Code.
//  2. The product-knowledge server, started before any Knowledge Base exists (as after a fresh installation), finds one installed while it
//     runs and searches it in the same process: no restart during onboarding. Needs the knowledge runtime and one installed Knowledge Base
//     to link to (a link, nothing is copied or changed); skipped otherwise.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');
const ENGINE = path.resolve(__dirname, '..', '..'), read = f => fs.readFileSync(path.join(ENGINE, f), 'utf8');

test('install scripts: the same repository, Node.js version and order (setup before Claude Code) as the package and the documents', () => {
  const ps = read('install.ps1'), sh = read('install.sh'), major = /\d+/.exec(JSON.parse(read('package.json')).engines.node)[0];
  const repo = 'https://github.com/mqasem92/product-experience-builder.git';
  for (const [name, s, nodeRe] of [['install.ps1', ps, /\$NodeMajor = (\d+)/], ['install.sh', sh, /NODE_MAJOR=(\d+)/]]) {
    assert.ok(s.includes(repo), name + ': the repository');
    assert.strictEqual(nodeRe.exec(s)[1], major, name + ': the Node.js version of package.json');
    const setup = s.indexOf('factory/factory.js setup'), launch = s.lastIndexOf("claude 'Get started'");
    assert.ok(setup > 0 && launch > setup, name + ': setup runs completely before Claude Code starts with "Get started"');
    assert.match(s, /product-experience-builder/, name + ': the default folder');
    assert.ok(!s.includes('claude.ai/install') && /Test-Command claude|has claude/.test(s), name + ': Claude Code is a prerequisite: checked, never installed');
  }
  assert.ok(!/\r\n/.test(sh), 'install.sh has Unix line endings (bash)');
  const cmd = { ps: 'irm https://raw.githubusercontent.com/mqasem92/product-experience-builder/main/install.ps1 | iex', sh: 'curl -fsSL https://raw.githubusercontent.com/mqasem92/product-experience-builder/main/install.sh | bash' };
  for (const doc of ['README.md', 'docs/user/INSTALL.md']) {
    for (const c of Object.values(cmd)) assert.ok(read(doc).includes(c), doc + ' shows: ' + c);
    assert.ok(!read(doc).includes('claude.ai/install'), doc + ': Claude Code is a prerequisite, not an installation step');
  }
  assert.ok(ps.includes(cmd.ps.split(' | ')[0].replace('irm ', '')) && sh.includes(cmd.sh.split(' | ')[0].replace('curl -fsSL ', '')), 'each script names its own address');
});

test('knowledge server: started with no Knowledge Base, it finds one installed while it runs and searches it in the same process', { timeout: 120000 }, async t => {
  const RT = require('../platform/knowledge.js'), real = path.join(ENGINE, 'knowledge', 'bases'), first = RT.ready() && fs.existsSync(real) && fs.readdirSync(real).find(d => fs.existsSync(path.join(real, d, 'kb.json')));
  if (!first) return t.skip('needs the knowledge runtime and one installed Knowledge Base');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'peb-kbserver-')), rt = path.join(ENGINE, 'knowledge', 'runtime');
  const p = spawn('uv', ['run', '--quiet', '--no-sync', '--project', rt, 'python', '-P', '-m', 'knowledge_engine.interfaces.mcp'], { env: { ...process.env, KB_HOME: home, KB_MODEL: path.join(rt, 'model') } });
  let buf = ''; const waiting = {};
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); if (waiting[m.id]) { waiting[m.id](m); delete waiting[m.id]; } } catch { /* not a message */ } } });
  let id = 0; const ask = (method, params) => new Promise(r => { const n = ++id; waiting[n] = r; p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
  const text = m => (m.result && m.result.content || []).map(c => c.text).join(' ');
  const link = path.join(home, first);
  try {
    const init = await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    assert.match(init.result.instructions, /none yet/);
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    assert.match(text(await ask('tools/call', { name: 'list_knowledge_bases', arguments: {} })), /no knowledge bases yet/i);
    fs.symlinkSync(path.join(real, first), link, process.platform === 'win32' ? 'junction' : 'dir');   // installed while the server runs
    assert.match(text(await ask('tools/call', { name: 'list_knowledge_bases', arguments: {} })), new RegExp('^' + first + ':'));
    const s = text(await ask('tools/call', { name: 'search_knowledge', arguments: { query: 'getting started overview', knowledge_bases: [first] } }));
    assert.match(s, new RegExp('ref=' + first + ':'), 'search results from the Knowledge Base installed after the start');
  } finally {
    p.kill();
    fs.rmSync(link, { force: true });   // the link only, never what it points to
    fs.rmSync(home, { recursive: true, force: true });
  }
});
