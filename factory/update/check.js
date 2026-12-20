'use strict';
/**
 * The update check (docs/contracts/update.md): fetches the default branch without any prompt, compares the changelogs and caches the result in
 * .update-state.json. Started in the background by notice.js at most once every 24 hours (one at a time: a lock file), or in the
 * foreground by factory.js update --check. Silent when offline: the error is cached, nothing is shown. Node.js built-ins and Git only.
 *
 *   node check.js [--installation <dir>]     background run: no output
 *   check(root, { ms }) → state             the new state (also written)
 */
const fs = require('fs'), path = require('path');
const { git, fetch } = require('./git.js'), V = require('./versions.js');

const LOCK = root => path.join(root, '.update-check.lock');
const STALE_MS = 60000, FETCH_MS = +process.env.PEB_UPDATE_FETCH_MS || 15000;

function lock(root) {
  try { const fd = fs.openSync(LOCK(root), 'wx'); fs.writeSync(fd, String(process.pid)); fs.closeSync(fd); return true; }
  catch { try { if (Date.now() - fs.statSync(LOCK(root)).mtimeMs > STALE_MS) { fs.rmSync(LOCK(root), { force: true }); return lock(root); } } catch { /* removed meanwhile */ } return false; }
}
const unlock = root => fs.rmSync(LOCK(root), { force: true });
const changes = (root, rev) => { const r = rev ? git(root, ['cat-file', 'blob', rev + ':CHANGES.md'], { ok: true }) : null; return rev ? (r.status === 0 ? r.stdout : '') : (fs.existsSync(path.join(root, 'CHANGES.md')) ? fs.readFileSync(path.join(root, 'CHANGES.md'), 'utf8') : ''); };

async function check(root, o = {}) {
  const prev = V.readState(root), B = V.branches(root), now = new Date().toISOString();
  const s = { ...prev, checked_at: now, branch: B.branch, default: B.default, local: V.entries(changes(root))[0] || null };
  if (B.branch !== B.default) { V.writeState(root, { ...s, ok: true, skipped: 'not on ' + B.default, new_entries: [], behind: 0 }); return V.readState(root); }
  const f = await fetch(root, B.default, o.ms || FETCH_MS);
  if (!f.ok) { V.writeState(root, { ...s, ok: false, error: f.error }); return V.readState(root); }
  const ref = 'refs/remotes/origin/' + B.default, behind = +git(root, ['rev-list', '--count', 'HEAD..' + ref]).trim(), remote = changes(root, ref);
  const fresh = behind ? V.newer(changes(root), remote) : [];
  V.writeState(root, { ...s, ok: true, error: null, skipped: null, behind, latest: V.entries(remote)[0] || null, new_entries: fresh.map(e => ({ version: e.version, title: e.title, action: e.action })) });
  return V.readState(root);
}

async function background(root) {
  if (!lock(root)) return;
  const stop = setTimeout(() => { unlock(root); process.exit(0); }, 20000); stop.unref();   // the whole check ends within 20 s
  try { await check(root); } catch { /* silent: the next session tries again */ } finally { clearTimeout(stop); unlock(root); }
}

if (require.main === module) { const i = process.argv.indexOf('--installation'); background(path.resolve(i > 0 ? process.argv[i + 1] : path.join(__dirname, '..', '..'))); }
module.exports = { check, lock, unlock, LOCK };
