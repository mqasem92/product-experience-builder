#!/usr/bin/env node
'use strict';
/*
 * Runs the update that the new version brings (docs/contracts/update.md): takes factory/update/ out of the fetched new version into a
 * temporary folder and runs its update.js against this installation, so an update is always applied by the updater of the version being
 * installed. Node.js built-ins and Git only, and it does not fetch: the caller has fetched (factory.js update does).
 *
 * An installation without the update command (from before safe updates) runs it straight from the fetched version, in the installation folder:
 *     git fetch origin
 *     git show origin/main:factory/update/bootstrap.js | node -
 * Arguments after it are passed on (--apply --to <commit> --approve <code> --statement "...", --prefer new|mine, --undo, --json). With --to, the updater
 * and the version installed are taken from exactly that commit (the one the user approved), even if the remote moved on since the plan.
 */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');

function git(root, a, buffer) {
  const r = spawnSync('git', ['-C', root, ...a], { encoding: buffer ? 'buffer' : 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  return r.status === 0 ? r.stdout : null;
}

function run(argv, again) {
  const top = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  if (!top) { console.error('ERROR: run this in the Product Experience Builder folder (a Git clone). Without Git, update by installing it again (docs/user/INSTALL.md).'); return 1; }
  const root = path.resolve(top.trim()), def = (git(root, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD']) || 'origin/main').trim();
  const at = argv.indexOf('--to'), to = at >= 0 ? argv[at + 1] : null;
  if (to && !/^[0-9a-f]{40}$/.test(to)) { console.error('ERROR: --to needs the full commit id the plan printed'); return 1; }
  const ref = to || 'refs/remotes/' + def, files = (git(root, ['ls-tree', '-r', '-z', '--name-only', ref, '--', 'factory/update/']) || '').split('\0').filter(f => f.endsWith('.js'));
  if (!files.includes('factory/update/update.js')) { console.error('ERROR: the fetched version (' + def + ') has no updater. Fetch first (git fetch origin), or ask the maintainer.'); return 1; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'peb-update-'));
  try {
    for (const f of files) fs.writeFileSync(path.join(tmp, path.basename(f)), git(root, ['cat-file', 'blob', ref + ':' + f], true));
    const r = spawnSync(process.execPath, [path.join(tmp, 'update.js'), '--installation', root, '--ref', ref, '--again', again, ...argv.filter((a, i) => at < 0 || (i !== at && i !== at + 1))], { stdio: 'inherit', cwd: root });
    return r.status == null ? 1 : r.status;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (require.main === module || process.argv[1] === '-') process.exitCode = run(process.argv.slice(2), process.argv[1] === '-' ? 'git show origin/main:factory/update/bootstrap.js | node -' : 'node factory/factory.js update');
module.exports = { run };
