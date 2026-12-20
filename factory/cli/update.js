'use strict';
/**
 * factory.js update (docs/contracts/update.md; skill maintain-installation): the Builder's own updates.
 *
 *   update [--json]                     fetches the new version and shows the update plan; nothing changes
 *   update --apply --to <commit> --approve <code> --statement "<the user's words>" [--prefer new|mine] [--mine "<item>,…"] [--no-setup]
 *                                       applies exactly the approved plan at exactly the approved commit (no new fetch)
 *   update --undo [--force]             back to the version before the last update; stops when work was done since (--force keeps it in the archive)
 *   update --check [--json]             is a newer version available? (fetch, compare the changelogs; marks it as mentioned)
 * The plan and the update are made by the new version's updater (factory/update/bootstrap.js).
 */
const path = require('path');
const PATHS = require('../platform/paths.js');
const { fetch } = require('../update/git.js'), V = require('../update/versions.js'), CHECK = require('../update/check.js'), BOOT = require('../update/bootstrap.js');

const ROOT = PATHS.ENGINE, argv = process.argv.slice(3), has = f => argv.includes(f);
const die = m => { console.error('ERROR: ' + m); process.exit(1); };
const OFFLINE = e => 'Could not reach the Builder\'s repository (' + e + '). Nothing was changed. If GitHub needs you to sign in again, run "git fetch" once in a terminal in this folder, then try again.';

async function update() {
  if (!require('fs').existsSync(path.join(ROOT, '.git'))) die('this installation is not a Git clone: install the new version as in docs/user/INSTALL.md');
  if (has('--check')) return check();
  const R = V.repository(ROOT);   // fetch and run nothing from a repository other than the one this version declares
  if (!R.ok) die('this installation fetches from ' + (R.actual || 'no repository') + ', not from the Builder\'s repository (' + R.expected + '). Nothing was changed; ask the maintainer.');
  if (!has('--apply') && !has('--undo')) {
    const B = V.branches(ROOT);
    if (B.branch === B.default) { const f = await fetch(ROOT, B.default, 60000); if (!f.ok) die(OFFLINE(f.error)); }
  }
  process.chdir(ROOT);
  process.exitCode = BOOT.run(argv, 'node factory/factory.js update');
}

async function check() {
  const s = await CHECK.check(ROOT, { ms: 20000 }), latest = (s.new_entries || [])[0];
  if (s.ok && latest) V.writeState(ROOT, { ...s, notified: V.key(latest) });   // shown now: the session notice does not repeat it
  if (has('--json')) return console.log(JSON.stringify(s, null, 2));
  if (!s.ok) return console.log('Could not check for updates (' + s.error + '). Nothing was changed; the check runs again at the next session.');
  if (s.skipped) return console.log('This installation is on the branch "' + s.branch + '"; updates are checked on "' + s.default + '".');
  const v = e => e ? e.version + ' (' + e.title + ')' : 'unknown';
  if (!s.behind) return console.log('Up to date: version ' + v(s.local) + '.');
  const L = [s.new_entries.length ? 'A newer version is available: ' + v(latest) + '. This installation: ' + v(s.local) + '.' : 'Improvements without an announcement are available (no new changelog entry). This installation: ' + v(s.local) + '.'];
  for (const e of s.new_entries) L.push('  ' + e.version + '  ' + e.title + (e.action ? '  [Action needed: ' + e.action + ']' : ''));
  L.push('To see what an update would change (nothing changes yet): node factory/factory.js update');
  console.log(L.join('\n'));
}

module.exports = { commands: { update: () => update().catch(e => die(e.message)) } };
