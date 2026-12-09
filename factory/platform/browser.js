'use strict';
/**
 * Product Experience Builder: the local browser for offline rendering and checks (platform layer).
 *
 *   loadPlaywright()   the project's pinned Playwright (package.json, npm ci), else an npx cache; PLAYWRIGHT_MODULE overrides
 *   launch()           a headless Chromium ($CHROME when set: factory.js sets it to the newest Playwright-installed one)
 *
 * The Capture Assistant (capture/navattic/assistant.js) opens its own persistent, visible profile and does not use launch().
 */
const fs = require('fs'), os = require('os'), path = require('path');

function loadPlaywright() {
  // the project's pinned devDependency (package.json, npm ci), else an npx cache: ~/.npm/_npx (macOS), %LOCALAPPDATA%\npm-cache\_npx (Windows)
  const tries = [process.env.PLAYWRIGHT_MODULE, 'playwright'];
  for (const npx of [path.join(os.homedir(), '.npm', '_npx'), ...(process.env.LOCALAPPDATA ? [path.join(process.env.LOCALAPPDATA, 'npm-cache', '_npx')] : [])])
    if (fs.existsSync(npx)) for (const d of fs.readdirSync(npx)) tries.push(path.join(npx, d, 'node_modules', 'playwright'));
  for (const t of tries.filter(Boolean)) { try { return require(t); } catch {} }
  throw new Error('Playwright is required for offline rendering (npm i -D playwright, or set PLAYWRIGHT_MODULE).');
}
const launch = () => loadPlaywright().chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

module.exports = { loadPlaywright, launch };
