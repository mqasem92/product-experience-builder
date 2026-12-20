'use strict';
/**
 * Git for the updater (docs/contracts/update.md). Node.js built-ins only, like everything in factory/update/: the update core runs
 * from a temporary copy taken out of the new version, so it can never depend on the rest of the engine.
 *
 *   git(root, args, o)        a local Git command, synchronous; throws on failure unless o.ok (then { status, stdout, stderr })
 *   fetch(root, branch, ms)   fetches origin/<branch> without any prompt (no terminal, no credential dialog, SSH in batch mode);
 *                             after ms the whole process tree is ended; resolves { ok, error }
 *   killTree(child)           ends a child process and everything it started (Windows: taskkill /T)
 */
const { spawn, spawnSync } = require('child_process');

const ENV = () => ({ ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND || 'ssh -o BatchMode=yes -o ConnectTimeout=10', LC_ALL: 'C' });

function git(root, args, o = {}) {
  const r = spawnSync('git', ['-C', root, ...args], { encoding: o.buffer ? 'buffer' : 'utf8', env: ENV(), input: o.input, timeout: o.timeout || 120000, windowsHide: true, maxBuffer: 512 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (o.ok) return r;
  if (r.status !== 0) { const e = new Error('git ' + args.join(' ') + ': ' + String(r.stderr || '').trim()); e.status = r.status; throw e; }
  return r.stdout;
}

function killTree(child) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else { try { process.kill(-child.pid, 'SIGKILL'); } catch { try { child.kill('SIGKILL'); } catch { /* already ended */ } } }
}

function fetch(root, branch, ms) {
  return new Promise(resolve => {
    let done = false; const end = r => { if (!done) { done = true; resolve(r); } };
    const c = spawn('git', ['-C', root, '-c', 'credential.interactive=never', 'fetch', '--quiet', '--no-tags', '--no-recurse-submodules', 'origin',
      '+refs/heads/' + branch + ':refs/remotes/origin/' + branch], { env: ENV(), stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true, detached: process.platform !== 'win32' });
    let err = ''; c.stderr.on('data', d => { err += d; });
    const t = setTimeout(() => { killTree(c); end({ ok: false, error: 'no answer within ' + Math.round(ms / 1000) + ' s' }); }, ms);
    c.on('error', e => { clearTimeout(t); end({ ok: false, error: e.message }); });
    c.on('close', code => { clearTimeout(t); end(code === 0 ? { ok: true } : { ok: false, error: err.trim().split('\n').pop() || 'git fetch failed' }); });
  });
}

module.exports = { git, fetch, killTree, ENV };
