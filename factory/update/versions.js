'use strict';
/**
 * Versions and the update state (docs/contracts/update.md). Node.js built-ins only.
 *
 *   entries(text)              the dated entries of a CHANGES.md, newest first: [{ version, title, action, body }] (action: null for "none")
 *   newer(local, remote)       the entries of the remote CHANGES.md that this installation does not have yet
 *   branches(root)             { branch, default }: the current branch (null when detached) and the remote's default branch
 *   readState(root) / writeState(root, s)   the cached result of the last check, <installation>/.update-state.json (machine-local, ignored by Git)
 *   repository(root)           { expected, actual, ok }: origin against the repository the installed version declares (package.json "repository" at HEAD);
 *                              ok when they are the same repository (https or SSH, with or without .git), or when the installed version declares none
 *   workspace(root)            the workspace folder (FACTORY_WORKSPACE, factory.local.json, else workspace/), for the update archive
 */
const fs = require('fs'), path = require('path');
const { git } = require('./git.js');

function entries(text) {
  const parts = String(text || '').split(/^(?=## )/m).slice(1), out = [];
  for (const p of parts) {
    const m = /^## (\d{4}-\d{2}-\d{2}(?:\.\d+)?)\b[:\s-]*(.*)$/m.exec(p); if (!m) continue;
    const body = p.slice(m[0].length).trim(), a = /^Action needed:\s*(.+)$/mi.exec(body);
    out.push({ version: m[1], title: m[2].trim(), action: a && !/^none\b/i.test(a[1].trim()) ? a[1].trim() : null, body });
  }
  return out;
}
const key = e => e ? e.version + ' ' + e.title : null;
function newer(localText, remoteText) {
  const L = entries(localText), R = entries(remoteText); if (!L.length) return R;
  const i = R.findIndex(e => key(e) === key(L[0]));
  return i < 0 ? R.filter(e => e.version > L[0].version) : R.slice(0, i);
}

function branches(root) {
  const cur = git(root, ['symbolic-ref', '--quiet', '--short', 'HEAD'], { ok: true }), def = git(root, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'], { ok: true });
  return { branch: cur.status === 0 ? cur.stdout.trim() : null, default: def.status === 0 ? def.stdout.trim().replace(/^origin\//, '') : 'main' };
}

// one form for every way to write a repository address: host/owner/name (https, ssh://, git@host:owner/name, with or without .git)
const repoId = u => String(u || '').trim().toLowerCase().replace(/^git\+/, '').replace(/^[a-z]+:\/\//, '').replace(/^[^@/]+@/, '').replace(/:(?!\d)/, '/').replace(/\.git$/, '').replace(/\/+$/, '');
function repository(root) {
  let expected = null; const r = git(root, ['cat-file', 'blob', 'HEAD:package.json'], { ok: true });
  if (r.status === 0) try { const x = JSON.parse(r.stdout).repository; expected = typeof x === 'string' ? x : x && x.url; } catch { /* none declared */ }
  const a = git(root, ['remote', 'get-url', 'origin'], { ok: true }), actual = a.status === 0 ? a.stdout.trim() : null;
  return { expected, actual, ok: !!actual && (!expected || repoId(expected) === repoId(actual)) };
}

const STATE = root => path.join(root, '.update-state.json');
function readState(root) { try { return JSON.parse(fs.readFileSync(STATE(root), 'utf8')); } catch { return {}; } }
function writeState(root, s) { const f = STATE(root), t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, JSON.stringify(s, null, 2) + '\n'); fs.renameSync(t, f); }

function workspace(root) {
  let w = process.env.FACTORY_WORKSPACE;
  if (!w) try { w = JSON.parse(fs.readFileSync(path.join(root, 'factory.local.json'), 'utf8')).workspace; } catch { /* the default */ }
  w = w ? path.resolve(root, w) : path.join(root, 'workspace');
  return fs.existsSync(w) ? w : root;   // an installation from before the workspace folder keeps its archive/ in the installation folder (ignored by Git)
}

module.exports = { entries, newer, key, branches, repository, repoId, readState, writeState, STATE, workspace };
