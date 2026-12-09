'use strict';
// Shared offline rendering of captures with a content-addressed result cache.
//
// Several steps analyse the same rendered capture (evidence extraction, content discovery, the image layout
// guard). render() loads each capture once, runs every requested scan on that one page load and stores each
// result in .cache/render/ under a key made of everything the result depends on: the capture HTML, the viewport,
// the scan's own source code and argument, the shared page preparation (unnest) and the browser. Unchanged
// content is never rendered again; any change to the content or to the scan logic produces a new key, so stale
// results are never used. The cache holds derived data only: deleting .cache/ is always safe.

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const NESTING = require('./nesting.js');
const M = require('../metrics.js');

const ROOT = path.resolve(__dirname, '..', '..');
const DIR = path.join(ROOT, '.cache', 'render');
const RENDER_VERSION = '1';   // page preparation below (load, unnest, settle time)
const SETTLE_MS = 250;
const MEMO = require('../memo.js'), sha = MEMO.sha;

function loadPlaywright() {
  // the project's pinned devDependency (package.json, npm ci), else an npx cache: ~/.npm/_npx (macOS), %LOCALAPPDATA%\npm-cache\_npx (Windows)
  const tries = [process.env.PLAYWRIGHT_MODULE, 'playwright'];
  for (const npx of [path.join(os.homedir(), '.npm', '_npx'), ...(process.env.LOCALAPPDATA ? [path.join(process.env.LOCALAPPDATA, 'npm-cache', '_npx')] : [])])
    if (fs.existsSync(npx)) for (const d of fs.readdirSync(npx)) tries.push(path.join(npx, d, 'node_modules', 'playwright'));
  for (const t of tries.filter(Boolean)) { try { return require(t); } catch {} }
  throw new Error('Playwright is required for offline rendering (npm i -D playwright, or set PLAYWRIGHT_MODULE).');
}

const PREP = sha(RENDER_VERSION + SETTLE_MS + NESTING.unnest.toString() + (process.env.CHROME || 'playwright-default'));
const keyOf = (hh, vp, fn, arg) => sha(PREP + '|' + vp.width + 'x' + vp.height + '|' + sha(fn.toString()) + '|' + JSON.stringify(arg === undefined ? null : arg) + '|' + hh);
// A job may name its content (id: e.g. the hash of a screen file) and give html as a function: the hash of the HTML is then
// remembered per id (a pure function of the file), so a cache hit neither decompresses nor hashes the screen (W1 E3).
const htmlOf = j => typeof j.html === 'function' ? (j.htmlNow = j.htmlNow || j.html()) : j.html;
function contentHash(j) {
  if (!j.id) return sha(htmlOf(j));
  let h = MEMO.get('content-sha', j.id);
  if (!h) { h = sha(htmlOf(j)); MEMO.put('content-sha', j.id, h); if (typeof j.html === 'function') j.htmlNow = null; }   // lazy pages are read again when loaded: memory stays bounded
  return h;
}
const read = k => { try { return JSON.parse(fs.readFileSync(path.join(DIR, k.slice(0, 2), k + '.json'), 'utf8')); } catch { return undefined; } };
const write = (k, v) => { const d = path.join(DIR, k.slice(0, 2)); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, k + '.json'), JSON.stringify(v)); };

// jobs: [{ html | html: () => string, id?, viewport, scans: { name: [fn, arg?] } }] → [{ name: result }] (same order)
// opts.progress: write a dot per rendered page; opts.stats: { rendered, cached } counters (added to)
async function render(jobs, opts = {}) {
  const stats = opts.stats || {};
  stats.rendered = stats.rendered || 0; stats.cached = stats.cached || 0;
  const out = jobs.map(() => ({}));
  const todo = [];
  jobs.forEach((j, i) => {
    const vp = j.viewport || { width: 1728, height: 929 }, missing = [], hh = contentHash(j);
    for (const [name, [fn, arg]] of Object.entries(j.scans)) {
      const k = keyOf(hh, vp, fn, arg), v = read(k);
      if (v !== undefined) { out[i][name] = v; stats.cached++; } else missing.push({ name, fn, arg, k });
    }
    if (missing.length) todo.push({ i, j, vp, missing });   // F1: HTML read when its page is loaded (not all at once)
  });
  M.count('render.cached', out.reduce((s, o) => s + Object.keys(o).length, 0));
  if (!todo.length) return out;
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  // F1: a small pool of pages in parallel (each page its own context; results and the cache are per page, so the order of
  // completion does not matter). FACTORY_RENDER_JOBS overrides the default (half the CPUs, at most 6).
  const JOBS = Math.max(1, Math.min(todo.length, +process.env.FACTORY_RENDER_JOBS || Math.min(6, Math.floor(os.cpus().length / 2) || 1)));
  let next = 0;
  const one = async t => {
      const html = htmlOf(t.j); t.j.htmlNow = null;
      const ctx = await browser.newContext({ viewport: { width: t.vp.width, height: t.vp.height }, javaScriptEnabled: true });
      const page = await ctx.newPage();
      await page.route('**/*', r => (r.request().url() === 'http://capture.local/' ? r.fulfill({ status: 200, contentType: 'text/html', body: html }) : r.abort()));
      await page.goto('http://capture.local/', { waitUntil: 'load' }).catch(() => {});
      await page.evaluate(NESTING.unnest).catch(() => {});   // elements the HTML parser cannot nest
      await page.waitForTimeout(SETTLE_MS);
      for (const m of t.missing) {
        let v = null, ok = true;
        try { v = await page.evaluate(m.fn, m.arg === undefined ? null : m.arg); } catch (e) { ok = false; if (!opts.tolerant) throw e; }
        out[t.i][m.name] = v; if (ok) write(m.k, v); stats.rendered++;   // a failed scan is never cached
      }
      await ctx.close();
      if (opts.progress) process.stdout.write('.');
  };
  try {
    await Promise.all(Array.from({ length: JOBS }, async () => { while (next < todo.length) await one(todo[next++]); }));
  } finally { await browser.close(); if (opts.progress) process.stdout.write('\n'); M.count('render.rendered', todo.reduce((s, t) => s + t.missing.length, 0)); }
  return out;
}

module.exports = { render, loadPlaywright, CACHE_DIR: DIR };
