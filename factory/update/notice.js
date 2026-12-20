'use strict';
/**
 * Update notice (docs/contracts/update.md): the Claude Code SessionStart hook. Reads the cached check (no network here), starts one detached,
 * short-lived check when the last one is older than 24 hours, and, when a newer announced version is known and was not mentioned before,
 * prints one line of context so that Claude mentions it once, after the current request (COMMUNICATION.md). Each version is mentioned
 * once; factory.js update --check always shows everything. Node.js built-ins only; it never fails a session start.
 */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');

const DAY = 24 * 3600 * 1000;
function main(root) {
  let s = {}; try { s = JSON.parse(fs.readFileSync(path.join(root, '.update-state.json'), 'utf8')); } catch { /* never checked */ }
  if (!fs.existsSync(path.join(root, '.git'))) return;
  if (!s.checked_at || Date.now() - Date.parse(s.checked_at) > DAY) {
    const lock = path.join(root, '.update-check.lock'); let busy = false; try { busy = Date.now() - fs.statSync(lock).mtimeMs < 60000; } catch { /* free */ }
    if (!busy) spawn(process.execPath, [path.join(__dirname, 'check.js'), '--installation', root], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
  const latest = (s.new_entries || [])[0]; if (!s.ok || !latest) return;
  const key = latest.version + ' ' + latest.title; if (s.notified === key) return;
  let here = ''; try { here = (/^## (\d{4}-\d{2}-\d{2}(?:\.\d+)?)\b[:\s-]*(.*)$/m.exec(fs.readFileSync(path.join(root, 'CHANGES.md'), 'utf8')) || []).slice(1, 3).join(' ').trim(); } catch { /* none */ }
  if (here === key) return;   // updated since the check
  s.notified = key; try { const t = path.join(root, '.update-state.json.' + process.pid + '.tmp'); fs.writeFileSync(t, JSON.stringify(s, null, 2) + '\n'); fs.renameSync(t, path.join(root, '.update-state.json')); } catch { return; }
  const n = s.new_entries.length;
  process.stdout.write('Product Experience Builder: a newer version is available, ' + latest.version + ' "' + latest.title + '"' + (n > 1 ? ' (and ' + (n - 1) + ' earlier announced update' + (n > 2 ? 's' : '') + ')' : '') + '. This installation: ' + (here || 'older') + '. '
    + 'Mention it as COMMUNICATION-22 says (once, after the current request); updating is the skill maintain-installation. This version is not announced again.\n');
}
try { main(path.resolve(process.env.CLAUDE_PROJECT_DIR || path.join(__dirname, '..', '..'))); } catch { /* never block a session */ }
