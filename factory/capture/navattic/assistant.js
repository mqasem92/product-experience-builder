'use strict';
/**
 * Navattic Capture Assistant: optional, independent component of the Demo Factory. It turns an authorized Navattic
 * flow (editor URL) into one complete HAR in the format the Factory importer reads. It does not use the importer,
 * the Knowledge Engine, authoring or the player; `factory.js capture` validates its output and places it in inbox/.
 * Proven as a standalone POC (~/claude/navattic-capture-poc, 2026-12-07), integrated without changing its method.
 *
 * Security and terms:
 *   - Credentials are never seen or stored. You log in yourself in a normal browser window that is not under
 *     automation (Google sign-in works there). The session lives in a private profile outside every project
 *     (~/.demo-factory/navattic-profile, mode 700 on macOS), and its cookies are encrypted like a normal Chrome
 *     profile: with the macOS Keychain, or on Windows with DPAPI for the Windows account (%USERPROFILE% is private to
 *     the user). The capture run does not use Playwright's mock keychain. The profile is never copied between computers.
 *   - The automated window never shows a login page: without a valid session the run stops.
 *   - Read-only: it opens the editor page you give it only to read the flow and the captures inventory that the
 *     editor loads, then closes it. No clicks, edits, saves or publishes. Screen snapshots and assets are public CDN
 *     files, fetched like the Navattic player does, without cookies, 4 at a time with pauses and retries.
 *   - The HAR holds only the flow, the inventory, the snapshots and their assets. No cookies, headers, tokens,
 *     account or analytics data; e-mail addresses in the API responses are replaced.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const VERSION = '1.0';
const PROFILE = path.join(os.homedir(), '.demo-factory', 'navattic-profile');
const URL_RE = /^https:\/\/app\.navattic\.com\/[^?#]+\/product-demos\/[a-z0-9]+[^#]*[?&]flow_id=[a-z0-9]+/i;
// Playwright defaults that would store cookies with a fixed, publicly known key instead of the Keychain
const MOCK_KEYCHAIN = ['--use-mock-keychain', '--password-store=basic'];
const NV_STATIC = /https:\/\/(?:c|app)\.navattic\.com\/nv_static\/[A-Za-z0-9_.\-\/%]+/g;
const TEXTY = /json|css|svg|text|javascript|xml/;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// quitting the browser completely (macOS keeps it running after its last window closes; Windows does not)
const QUIT = process.platform === 'win32' ? 'close all of its windows' : 'quit it with Cmd+Q';

const hasSession = () => ['Network/Cookies', 'Cookies'].some(f => fs.existsSync(path.join(PROFILE, 'Default', f)));

// A normal browser window (no automation): log in to Navattic, open the demo once, then quit the browser (QUIT).
function login(chrome) {
  fs.mkdirSync(path.dirname(PROFILE), { recursive: true, mode: 0o700 });
  fs.mkdirSync(PROFILE, { recursive: true, mode: 0o700 });
  fs.chmodSync(path.dirname(PROFILE), 0o700); fs.chmodSync(PROFILE, 0o700);
  return new Promise(resolve => {
    const p = spawn(chrome, ['--user-data-dir=' + PROFILE, '--no-first-run', '--no-default-browser-check', 'https://app.navattic.com/'], { stdio: 'ignore' });
    p.on('exit', () => resolve());
  });
}

function entry(method, url, mime, buf, postData) {
  const texty = TEXTY.test(mime);
  return {
    startedDateTime: new Date().toISOString(), time: 0,
    request: { method, url, httpVersion: 'HTTP/1.1', headers: [], queryString: [], cookies: [], headersSize: -1, bodySize: -1, ...(postData ? { postData: { mimeType: 'application/json', text: postData } } : {}) },
    response: { status: 200, statusText: 'OK', httpVersion: 'HTTP/1.1', headers: [{ name: 'content-type', value: mime }], cookies: [],
      content: { size: buf.length, mimeType: mime, text: texty ? buf.toString('utf8') : buf.toString('base64'), ...(texty ? {} : { encoding: 'base64' }) }, redirectURL: '', headersSize: -1, bodySize: buf.length },
    cache: {}, timings: { send: 0, wait: 0, receive: 0 },
  };
}

// → { har (file), report }. Throws with a plain-language message on any failure (nothing is written then).
async function capture({ url, id, outDir, playwright, chrome, headless, log = console.log }) {
  if (!URL_RE.test(url || '')) throw new Error('give the Navattic editor URL of the flow: https://app.navattic.com/<workspace>/product-demos/<id>?flow_id=<flow>');
  if (!hasSession()) throw new Error('no Navattic session yet: run "factory.js capture login" first');
  const t0 = Date.now(), lap = m => log('[' + ((Date.now() - t0) / 1000).toFixed(1) + 's] ' + m);
  const api = {};   // operationName → { url, postData, body }
  let ctx;
  try {
    ctx = await playwright.chromium.launchPersistentContext(PROFILE, { executablePath: chrome, headless: !!headless, viewport: null, serviceWorkers: 'block', ignoreDefaultArgs: MOCK_KEYCHAIN });
  } catch (e) {
    throw new Error(/ProcessSingleton|SingletonLock|already in use|user data directory/i.test(e.message) ? 'the login browser is still open: ' + QUIT + ', then run again' : 'cannot start the capture browser: ' + e.message.split('\n')[0]);
  }
  let flow, caps;
  try {
    const page = ctx.pages()[0] || await ctx.newPage();
    page.on('response', async r => {
      try {
        if (r.request().method() !== 'POST' || !/^https:\/\/app\.navattic\.com\/api$/.test(r.url().split('?')[0]) || r.status() !== 200) return;
        const op = (() => { try { return JSON.parse(r.request().postData() || '{}').operationName || ''; } catch { return ''; } })();
        if (/^(ProjectFlowsWithDocuments|GetCaptures|GetProject)$/.test(op) && !api[op]) api[op] = { url: r.url(), postData: r.request().postData(), body: await r.body() };
      } catch {}
    });
    lap('opening the flow editor (read only) …');
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const deadline = Date.now() + 2 * 60 * 1000;
    while (!(api.ProjectFlowsWithDocuments && api.GetCaptures)) {
      // never log in inside this automated window: stop instead
      if (!/product-demos/.test(page.url())) throw new Error('not logged in to Navattic (or the session expired): run "factory.js capture login", log in, quit the browser (' + QUIT + '), then run again');
      if (Date.now() > deadline) throw new Error('the flow did not load within 2 minutes: check that your account has access to this demo');
      await page.waitForTimeout(2000);
    }
    flow = JSON.parse(api.ProjectFlowsWithDocuments.body.toString('utf8'));
    caps = JSON.parse(api.GetCaptures.body.toString('utf8'));
  } finally { await ctx.close().catch(() => {}); }   // the editor is not used any further
  const flows = flow?.data?.projectFlowsWithDocuments?.flows || [];
  const f0 = flows.find(f => url.includes(f.id)) || null;
  if (!f0) throw new Error('the flow of this URL was not found in the demo (check flow_id)');
  const steps = f0.editVersion?.doc?.steps || [];
  if (!steps.length) throw new Error('the flow has no steps');
  const nodeKeys = [...new Set((JSON.stringify(f0) + JSON.stringify(caps)).match(/nk_[a-z0-9]{20,}/g) || [])];
  lap('flow "' + (f0.name || '?') + '": ' + steps.length + ' steps · ' + nodeKeys.length + ' screens');

  // Snapshots and assets: public CDN files, no cookies, paced like the player, with retries
  const rq = await playwright.request.newContext({ extraHTTPHeaders: { origin: 'https://app.navattic.com', referer: 'https://app.navattic.com/' } });
  const get = async list => {
    const out = [], q = list.slice();
    const worker = async () => { while (q.length) { const u = q.shift(); let res = null;
      for (let a = 0; a < 3 && !res; a++) { try { const r = await rq.get(u, { timeout: 60000 }); if (r.ok()) res = { u, ok: true, mime: (r.headers()['content-type'] || 'application/octet-stream').split(';')[0], buf: await r.body() }; else if (r.status() < 500) res = { u, ok: false, status: r.status() }; } catch {} }
      out.push(res || { u, ok: false }); await new Promise(s => setTimeout(s, 50)); } };
    await Promise.all([1, 2, 3, 4].map(worker)); return out;
  };
  let sres, ares = [];
  const seen = new Set();
  try {
    sres = await get(nodeKeys.map(k => 'https://c.navattic.com/api/' + k));
    const failed = sres.filter(x => !x.ok);
    if (failed.length) throw new Error(failed.length + ' of ' + sres.length + ' screen snapshots could not be downloaded; run again later');
    lap('screens: ' + sres.length + '/' + sres.length + ' snapshots');
    // assets referenced by the snapshots, then by fetched stylesheets and SVG (fonts, sprites). No size limit: the
    // build stores shared assets once per demo (factory/platform/pack.js).
    let texts = sres.map(x => x.buf.toString('utf8'));
    for (let round = 1; round <= 4; round++) {
      const want = [...new Set(texts.flatMap(t => t.replace(/\\\//g, '/').match(NV_STATIC) || []))].filter(u => !seen.has(u));
      if (!want.length) break;
      want.forEach(u => seen.add(u));
      const got = await get(want);
      ares.push(...got);
      texts = got.filter(x => x.ok && TEXTY.test(x.mime)).map(x => x.buf.toString('utf8'));
      lap('assets round ' + round + ': ' + got.filter(x => x.ok).length + '/' + want.length);
    }
  } finally { await rq.dispose().catch(() => {}); }
  const failedAssets = ares.filter(x => !x.ok).map(x => ({ url: x.u, status: x.status || null }));

  // HAR: only these entries, sanitized (no cookies or headers; account e-mail addresses replaced)
  const redact = b => Buffer.from(b.toString('utf8').replace(EMAIL, 'redacted@example.com'));
  const entries = [
    ...['GetProject', 'GetCaptures', 'ProjectFlowsWithDocuments'].filter(op => api[op]).map(op => entry('POST', api[op].url, 'application/graphql-response+json', redact(api[op].body), api[op].postData.replace(EMAIL, 'redacted@example.com'))),
    ...sres.map(x => entry('GET', x.u, x.mime, x.buf)),
    ...ares.filter(x => x.ok).map(x => entry('GET', x.u, x.mime, x.buf)),
  ];
  const report = {
    tool: 'demo-factory capture-assistant ' + VERSION, id, captured_at: new Date().toISOString(), flow: f0.name || null, steps: steps.length,
    screens: nodeKeys.length, assets_referenced: seen.size, assets_missing: failedAssets, seconds: Math.round((Date.now() - t0) / 1000),
  };
  fs.mkdirSync(outDir, { recursive: true });
  const har = path.join(outDir, id + '.har');
  fs.writeFileSync(har, JSON.stringify({ log: { version: '1.2', creator: { name: 'demo-factory-capture-assistant', version: VERSION }, comment: JSON.stringify(report),
    pages: [{ id: 'page_1', title: 'Navattic flow ' + f0.id, startedDateTime: new Date(t0).toISOString(), pageTimings: {} }], entries } }));
  lap('HAR written: ' + (fs.statSync(har).size / 1048576).toFixed(1) + ' MB · ' + entries.length + ' entries, all with their content');
  return { har, report };
}

// Sanitization check of a written HAR (independent of how it was made): what must never be in a capture
function audit(harFile) {
  const log = JSON.parse(fs.readFileSync(harFile, 'utf8')).log, problems = [];
  for (const e of log.entries || []) {
    if ((e.request.cookies || []).length || (e.response.cookies || []).length) problems.push('cookies in ' + e.request.url);
    if ((e.request.headers || []).length) problems.push('request headers in ' + e.request.url);
    if ((e.response.headers || []).some(h => !/^content-type$/i.test(h.name))) problems.push('response headers in ' + e.request.url);
    if (!/^https:\/\/(app|c)\.navattic\.com\//.test(e.request.url)) problems.push('unexpected address ' + e.request.url.slice(0, 80));
    const t = (e.request.postData?.text || '') + (/json/.test(e.response.content?.mimeType || '') ? e.response.content.text || '' : '');
    if (/"(access_?token|refresh_?token|id_?token|authorization|password)"\s*:/i.test(t)) problems.push('credential field in ' + e.request.url);
    // account data comes only from the Navattic API (POST); screen snapshots show the recorded product as it was
    const mails = e.request.method === 'POST' ? (t.match(EMAIL) || []).filter(m => m !== 'redacted@example.com') : [];
    if (mails.length) problems.push(mails.length + ' e-mail address(es) in ' + e.request.url);
  }
  return problems;
}

module.exports = { login, capture, audit, hasSession, PROFILE, URL_RE, VERSION };
