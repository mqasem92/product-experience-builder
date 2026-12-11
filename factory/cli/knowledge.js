'use strict';
/**
 * Factory CLI: knowledge: the optional Knowledge Engine of a product ecosystem (an independent project; consumed, never
 * built here; its folder and MCP server are registered in knowledge/ecosystems.json, today the Informatica knowledge base
 * in knowledge/bases/informatica-kb/). Packages arrive in the workspace's inbox/knowledge/. A runtime bundle installs into that folder (uv sync --frozen, which
 * needs internet only the first time); an index update goes through the engine's own verified, atomic `rag apply-update`.
 * The Factory never copies the index itself. Successfully processed packages move to archive/<date>/knowledge/.
 */
const { fs, path, execFileSync, ROOT, OS, F, E, PATHS, rel, die, readJSON, archive } = require('./common.js');

const KE = require('../platform/ecosystems.js').engines()[0] || null, KB = KE && KE.dir, KB_REL = KE && KE.rel;   // optional: null when no ecosystem registers one
function rag(args, quiet) {
  return execFileSync('uv', ['run', '--quiet', '--frozen', '--directory', KB, 'rag', ...args], { cwd: ROOT, encoding: 'utf8', stdio: quiet ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'inherit', 'inherit'] });
}
function kbState() {
  const m = KE && readJSON(path.join(KB, 'manifest.json'));
  return m ? 'generation ' + m.index?.generation + ' · ' + m.index?.documents + ' documents · index of ' + String(m.index?.updated_at || '').slice(0, 10) + ' · engine ' + m.engine?.version : null;
}
function knowledge() {
  if (!KE) { console.log('Knowledge Engine: none registered in knowledge/ecosystems.json (optional).'); return; }
  const IN = PATHS.knowledgeInbox();
  fs.mkdirSync(IN, { recursive: true });
  try { execFileSync('uv', ['--version'], { stdio: 'ignore' }); } catch { die('uv is required for the Knowledge Engine (https://docs.astral.sh/uv/)'); }
  const pkgs = fs.readdirSync(IN).filter(f => !f.startsWith('.') && f !== 'README.md').sort();
  for (const name of pkgs) {
    const src = path.join(IN, name);
    let dir = src, tmp = null;
    if (/\.tar\.gz$|\.tgz$/.test(name)) {
      tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'kb-'));
      execFileSync(OS.tar(), ['-xzf', src, '-C', tmp]);
      const top = fs.readdirSync(tmp).filter(f => !f.startsWith('.'));
      dir = top.length === 1 && fs.statSync(path.join(tmp, top[0])).isDirectory() ? path.join(tmp, top[0]) : tmp;
    } else if (!fs.statSync(src).isDirectory()) { console.log('- ' + name + ': not a knowledge package (.tar.gz or folder), left in place'); continue; }
    const m = readJSON(path.join(dir, 'manifest.json'));
    if (!m || !/^docrag-bundle\//.test(m.format || '')) { console.log('- ' + name + ': no knowledge-package manifest, left in place'); continue; }
    try {
      if (m.kind === 'runtime-bundle') {
        const prev = fs.existsSync(KB) ? readJSON(path.join(KB, 'manifest.json')) : null;
        if (prev && (prev.index?.generation || 0) > (m.index?.generation || 0)) throw new Error('the installed index (generation ' + prev.index.generation + ') is newer than this bundle\'s (' + m.index?.generation + '); apply the matching index update after installing, or ask before downgrading');
        console.log('Installing the runtime bundle (engine ' + m.engine?.version + ', index generation ' + m.index?.generation + ') into ' + rel(KB) + ' …');
        const stage = KB + '.new';
        fs.rmSync(stage, { recursive: true, force: true });
        fs.mkdirSync(path.dirname(KB), { recursive: true });
        fs.cpSync(dir, stage, { recursive: true });
        if (fs.existsSync(KB)) {   // previous runtime kept in the archive (its .venv is a derived environment, recreated by uv)
          fs.rmSync(path.join(KB, '.venv'), { recursive: true, force: true });
          console.log('  previous runtime → ' + archive(KB, 'knowledge/previous-runtime'));
        }
        fs.renameSync(stage, KB);
        console.log('  installing the isolated Python environment (uv sync --frozen; internet only the first time) …');
        execFileSync('uv', ['sync', '--quiet', '--frozen', '--directory', KB], { stdio: 'inherit' });
      } else if (m.kind === 'index-update') {
        if (!fs.existsSync(KB)) throw new Error('install a runtime bundle first (an index update needs the engine)');
        console.log('Applying index update (generation ' + m.index?.generation + ') …');
        rag(['apply-update', dir]);
      } else throw new Error('unknown package kind "' + m.kind + '"');
      rag(['verify']);
      console.log('  verified; package → ' + archive(src, 'knowledge'));
    } catch (e) {
      // Windows locks files that are in use: the MCP server (a running Claude Code session) holds the engine's files
      const locked = OS.IS_WIN && /EPERM|EBUSY|EACCES/.test(String(e.code || e.message)) ? ' (Windows: files in use; quit Claude Code so the ' + (KE.mcp_server || 'Knowledge Engine') + ' MCP server stops, then run again)' : '';
      console.log('- ' + name + ': NOT installed: ' + (e.stderr || e.message).toString().trim().split('\n').slice(-3).join(' ') + locked + '. The package stays in inbox/knowledge/; the installed knowledge is unchanged.');
      process.exitCode = 1;
    } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  if (!fs.existsSync(KB)) { console.log('Knowledge Engine: not installed (optional). Put a runtime bundle into inbox/knowledge/ and run again.'); return; }
  let ok = true; try { rag(['verify'], true); } catch { ok = false; }
  console.log('Knowledge Engine: ' + kbState() + ' · ' + (ok ? 'verified' : 'VERIFY FAILED (run: uv run --frozen --directory ' + KB_REL + ' rag verify)'));
  if (!pkgs.length) console.log('No new packages in inbox/knowledge/.');
}

module.exports = { commands: { knowledge }, kbState };
