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
const M = require('../platform/metrics.js');

const DIR = require('../platform/paths.js').cache('render');
const RENDER_VERSION = '2';   // page preparation below (load, fonts, unnest, settle time)
const SETTLE_MS = 250;
const MEMO = require('../platform/memo.js'), sha = MEMO.sha;

const { launch } = require('../platform/browser.js');
const ST = require('../platform/store.js');

// A packed screen (a store skeleton, platform/store.js: it starts with HEAD) is loaded with its pictures and fonts served by
// address from the screen store, instead of inlined in a page of tens of millions of characters (PERF-2 for rendering);
// stylesheets and all other content are put back as captured, so the page lays out the same. Other screens load as given.
const SERVED = /^data:(?:image\/|font\/|application\/(?:font|x-font|vnd\.ms-fontobject))/i, BASE = 'http://capture.local/', FILES = BASE + '~/';
function served(html) {
  if (!ST.isSkeleton(html)) return { html, files: null };
  const files = new Map(), TK = /\u0000([A-Za-z0-9_-]{16})\u0000/g;
  const put = h => { const p = ST.part(h); if (SERVED.test(p.slice(0, 48))) { files.set(h, p); return FILES + h; } return p.replace(TK, (m, h2) => put(h2)); };
  // the capture's own policy allows embedded pictures and fonts only: it allows the same files at their served address
  const csp = s => s.replace(/(<meta\b[^>]*Content-Security-Policy[^>]*\bcontent=")([^"]*)/i, (m, a, c) => a + c.replace(/\b(img-src|font-src)\b/g, '$1 ' + FILES));
  return { html: csp(html.slice(4).replace(TK, (m, h) => put(h))), files };
}
// the page's own requests: the page itself and its served files; everything else is blocked (offline)
function fulfill(r, page, files) {
  const u = r.request().url();
  if (u === BASE) return r.fulfill({ status: 200, contentType: 'text/html', body: page });
  const d = files && u.startsWith(FILES) && files.get(u.slice(FILES.length));
  if (d) { const c = d.indexOf(','); return r.fulfill({ status: 200, contentType: d.slice(5, d.indexOf(';')), body: Buffer.from(d.slice(c + 1), 'base64') }); }
  return r.abort();
}
// load a screen in a page: the shared preparation of every render (load, fonts, unnest, settle)
async function load(page, screenHtml) {
  const { html, files } = served(screenHtml);
  await page.route('**/*', r => fulfill(r, html, files));
  await page.goto(BASE, { waitUntil: 'load' }).catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready.then(() => 0)).catch(() => {});   // served fonts: laid out with them
  await page.evaluate(NESTING.unnest).catch(() => {});   // elements the HTML parser cannot nest
  await page.waitForTimeout(SETTLE_MS);
}

const PREP = sha(RENDER_VERSION + SETTLE_MS + NESTING.unnest.toString() + load.toString() + (process.env.CHROME || 'playwright-default'));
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

// jobs: [{ html | html: () => string, id?, viewport, scans: { name: [fn, arg?] }, after? }] → [{ name: result }] (same order)
//   after(page): optional work on the loaded page once every scan of its screen has run (a picture, …); its result is
//   out[i].after and is not cached here (the caller keeps it). Jobs of the same content and viewport share one page load.
// opts.progress: write a dot per rendered page; opts.stats: { rendered, cached } counters (added to)
async function render(jobs, opts = {}) {
  const stats = opts.stats || {};
  stats.rendered = stats.rendered || 0; stats.cached = stats.cached || 0;
  const out = jobs.map(() => ({}));
  const todo = [];
  jobs.forEach((j, i) => {
    const vp = j.viewport || { width: 1728, height: 929 }, missing = [], hh = contentHash(j);
    for (const [name, [fn, arg]] of Object.entries(j.scans || {})) {
      const k = keyOf(hh, vp, fn, arg), v = read(k);
      if (v !== undefined) { out[i][name] = v; stats.cached++; } else missing.push({ name, fn, arg, k });
    }
    if (missing.length || j.after) todo.push({ i, j, vp, missing, at: hh + '|' + vp.width + 'x' + vp.height });   // F1: HTML read when its page is loaded (not all at once)
  });
  M.count('render.cached', out.reduce((s, o) => s + Object.keys(o).length, 0));
  if (!todo.length) return out;
  // one page load per screen: the jobs of one content and viewport are done together (their scans first, then the after steps)
  const loads = [...todo.reduce((m, t) => m.set(t.at, [...(m.get(t.at) || []), t]), new Map()).values()];
  const browser = await launch();
  // F1: a small pool of pages in parallel (each page its own context; results and the cache are per page, so the order of
  // completion does not matter). FACTORY_RENDER_JOBS overrides the default (half the CPUs, at most 6).
  const JOBS = Math.max(1, Math.min(loads.length, +process.env.FACTORY_RENDER_JOBS || Math.min(6, Math.floor(os.cpus().length / 2) || 1)));
  let next = 0;
  const one = async group => {
      const first = group[0], html = htmlOf(first.j); group.forEach(t => { t.j.htmlNow = null; });
      const ctx = await browser.newContext({ viewport: { width: first.vp.width, height: first.vp.height }, javaScriptEnabled: true });
      const page = await ctx.newPage();
      await load(page, html);
      for (const t of group) for (const m of t.missing) {
        let v = null, ok = true;
        try { v = await page.evaluate(m.fn, m.arg === undefined ? null : m.arg); } catch (e) { ok = false; if (!opts.tolerant) throw e; }
        out[t.i][m.name] = v; if (ok) write(m.k, v); stats.rendered++;   // a failed scan is never cached
      }
      for (const t of group) if (t.j.after) out[t.i].after = await t.j.after(page);
      await ctx.close();
      if (opts.progress) process.stdout.write('.');
  };
  try {
    await Promise.all(Array.from({ length: JOBS }, async () => { while (next < loads.length) await one(loads[next++]); }));
  } finally { await browser.close(); if (opts.progress) process.stdout.write('\n'); M.count('render.rendered', todo.reduce((s, t) => s + t.missing.length, 0)); M.count('render.loads', loads.length); }
  return out;
}

module.exports = { render, load, served, CACHE_DIR: DIR };
