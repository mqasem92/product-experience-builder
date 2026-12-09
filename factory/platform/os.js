'use strict';
/**
 * Product Experience Builder — the few operating-system differences (macOS and native Windows). Everything else is
 * plain Node.js and works the same on both. macOS behavior is unchanged.
 *
 *   tar()              the system tar: macOS bsdtar, or Windows' own %SystemRoot%\System32\tar.exe (bsdtar, reads
 *                      .zip and .tar.gz). On Windows, Claude Code runs commands in Git Bash, whose GNU tar misreads
 *                      C:\ paths as remote hosts, so the Windows binary is called by its full path.
 *   chrome()           the newest Playwright-installed Chromium ($CHROME overrides)
 *   QUIT_BROWSER       how to quit the browser completely
 *   SESSION_PROTECTION how the operating system protects the Capture Assistant's browser cookies
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const IS_WIN = process.platform === 'win32';

const tar = () => IS_WIN ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';

// Playwright's browser folder: ~/Library/Caches/ms-playwright (macOS), %LOCALAPPDATA%\ms-playwright (Windows)
function chrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const base = IS_WIN ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'ms-playwright')
    : path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright');
  const dirs = fs.existsSync(base) ? fs.readdirSync(base).filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => b.split('-')[1] - a.split('-')[1]) : [];
  const exes = IS_WIN ? [['chrome-win64', 'chrome.exe'], ['chrome-win', 'chrome.exe']]
    : ['chrome-mac-arm64', 'chrome-mac', 'chrome-mac-x64'].map(s => [s, 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing']);
  for (const d of dirs) for (const e of exes) { const p = path.join(base, d, ...e); if (fs.existsSync(p)) return p; }
  return undefined;
}

const QUIT_BROWSER = IS_WIN ? 'close all of its windows' : 'quit it with Cmd+Q (closing the window is not enough)';
const SESSION_PROTECTION = IS_WIN ? 'cookies encrypted by the browser with Windows DPAPI for your Windows account' : 'cookies encrypted with the macOS Keychain';

module.exports = { IS_WIN, tar, chrome, QUIT_BROWSER, SESSION_PROTECTION };
